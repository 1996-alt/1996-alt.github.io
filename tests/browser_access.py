"""Synthetic access tests. Optionally supply the deployed credential through the environment."""
from pathlib import Path
import os, hashlib, secrets, threading, http.server
from playwright.sync_api import sync_playwright, expect
from browser_workspace import Local as Static, attach

class Local(Static):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # A navigation or simulated disconnection may cancel pending static requests.
            pass

def exercise(browser, base):
    default = os.environ.get('COATING_TEST_PASSWORD')
    for width, height in [(1440,900),(390,844)]:
        for mode in ('light','dark'):
            c=browser.new_context(viewport=dict(width=width,height=height),has_touch=width==390,is_mobile=width==390)
            bag={'page':[],'console':[],'http':[]}
            requests=[]
            c.on('request',lambda r:requests.append((r.method,r.url)))
            p=c.new_page()
            attach(p,bag)
            p.set_default_timeout(12000)
            p.add_init_script("localStorage.setItem('coating_theme_mode','"+mode+"')")
            p.goto(base+'index.html?view=twin',timeout=60000)
            L=p.locator
            expect(L('#accessGate')).to_be_visible()
            p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=90000)
            expect(L('#wsPageTitle')).not_to_be_visible()
            p.keyboard.press('Escape')
            expect(L('#accessGate')).to_be_visible()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && document.documentElement.dataset.theme") == mode
            initial=default or secrets.token_urlsafe(18)
            if not default:
                p.evaluate("v=>localStorage.setItem('coating.access.v1.custom',v)", hashlib.sha256(initial.encode()).hexdigest())
            def enter(value,remember=False):
                L('#accessPassword').fill(value)
                L('#accessRemember').set_checked(remember)
                L('#accessSubmit').click()
            enter(secrets.token_urlsafe())
            expect(L('#accessHint')).to_contain_text('口令不正确')
            if mode=='light' and width==1440:
                for i in range(4):
                    enter(secrets.token_urlsafe())
                expect(L('#accessSubmit')).to_be_disabled()
                p.reload()
                expect(L('#accessSubmit')).to_be_disabled()
                p.evaluate("()=>{const now=Date.now; Date.now=()=>now()+31000;}")
                expect(L('#accessSubmit')).to_be_enabled()
            enter(initial)
            p.wait_for_function("AccessGate.unlocked")
            assert p.evaluate("!!sessionStorage.getItem('coating.access.v1.session')&&!localStorage.getItem('coating.access.v1.remember')")
            p.reload()
            expect(L('#accessGate')).to_have_count(0)
            p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=90000)
            L('#t3dCockpit').scroll_into_view_if_needed()
            frame="document.querySelector('#t3dCockpit').contentWindow"
            p.wait_for_function(frame+".AccessGate?.unlocked")
            assert p.evaluate(frame+".document.querySelector('#accessGate')===null")
            p.evaluate("""()=>{window.opened=0;const win=document.querySelector('#t3dCockpit').contentWindow;
                win.document.addEventListener('coating:unlocked',()=>opened++);}""")
            before=len(requests)
            p.evaluate("()=>{for(let i=0;i<50;i++)document.dispatchEvent(new Event('coating:unlocked'))}")
            p.wait_for_timeout(400)
            assert p.evaluate('opened')==0
            assert len(requests)==before,requests[before:]
            L('#accessLock').click()
            expect(L('#accessGate')).to_be_visible()
            assert not p.evaluate(frame+'.AccessGate.unlocked')
            q=c.new_page()
            attach(q,bag)
            q.goto(base+'twin/coating-line-cockpit.html')
            expect(q.locator('#accessGate')).to_be_visible()
            enter(initial,True)
            p.wait_for_function('AccessGate.unlocked')
            q.wait_for_function('AccessGate.unlocked')
            assert p.evaluate('opened')==1
            q.reload()
            expect(q.locator('#accessGate')).to_have_count(0)
            p.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
            L('#accessPanel summary').click()
            replacement='测'+secrets.token_urlsafe(55)
            L('#accessCurrent').fill(initial)
            L('#accessNew').fill(replacement);L('#accessConfirm').fill(replacement)
            L('#accessChange').click()
            expect(L('#accessGate')).to_be_visible()
            expect(q.locator('#accessGate')).to_be_visible()
            enter(initial)
            expect(L('#accessHint')).to_contain_text('口令不正确')
            enter(replacement)
            p.wait_for_function('AccessGate.unlocked')
            stored=p.evaluate("localStorage.getItem('coating.access.v1.custom')")
            assert stored.startswith('pbkdf2$sha256$310000$') and stored!=hashlib.sha256(replacement.encode()).hexdigest()
            L('#accessCurrent').fill(replacement);L('#accessReset').click()
            expect(L('#accessGate')).to_be_visible()
            assert p.evaluate("localStorage.getItem('coating.access.v1.custom')===null")
            if default:
                enter(default)
                L('#accessExit').click()
                expect(L('#accessGate')).to_be_visible()
            c.set_offline(True)
            p.goto(base+'integrated.html#reportCard')
            expect(L('#accessGate')).to_be_visible()
            if not default:
                p.evaluate("v=>localStorage.setItem('coating.access.v1.custom',v)", hashlib.sha256(initial.encode()).hexdigest())
            enter(initial)
            p.wait_for_url('**/index.html?view=report')
            expect(L('#reportCard')).to_be_visible()
            assert not any(bag.values()),bag
            assert all(m=='GET' and u.startswith(base) and initial not in u and replacement not in u for m,u in requests)
            c.close()
            print(width,mode,'gate, storage, password change, reset, iframe, offline, no console/page/HTTP errors')
    insecure(browser, base)

def insecure(browser, base):
    # 非安全上下文（无 WebCrypto）：旧版 64 位 SHA-256 本机口令仍可登录；新建 PBKDF2 口令与校验默认口令都要明确提示 HTTPS。
    c=browser.new_context(viewport=dict(width=1440,height=900))
    p=c.new_page()
    p.set_default_timeout(12000)
    p.add_init_script("Object.defineProperty(window.crypto, 'subtle', {value: undefined})")
    p.goto(base+'index.html?view=admin',timeout=60000)
    L=p.locator
    expect(L('#accessGate')).to_be_visible()
    legacy=secrets.token_urlsafe(18)
    legacy_hash=hashlib.sha256(legacy.encode()).hexdigest()
    p.evaluate("v=>localStorage.setItem('coating.access.v1.custom',v)", legacy_hash)
    L('#accessPassword').fill(legacy)
    L('#accessSubmit').click()
    p.wait_for_function('AccessGate.unlocked')
    L('#accessPanel summary').click()
    L('#accessCurrent').fill(legacy)
    newpw='N'+secrets.token_urlsafe(20)
    L('#accessNew').fill(newpw); L('#accessConfirm').fill(newpw)
    L('#accessChange').click()
    expect(L('#accessFeedback')).to_contain_text('HTTPS')
    assert p.evaluate("localStorage.getItem('coating.access.v1.custom')")==legacy_hash
    L('#accessLock').click()
    expect(L('#accessGate')).to_be_visible()
    L('#accessPassword').fill(legacy)
    L('#accessSubmit').click()
    p.wait_for_function('AccessGate.unlocked')
    p.evaluate("localStorage.removeItem('coating.access.v1.custom')")
    L('#accessLock').click()
    expect(L('#accessGate')).to_be_visible()
    L('#accessPassword').fill(legacy)
    L('#accessSubmit').click()
    expect(L('#accessHint')).to_contain_text('HTTPS')
    assert not p.evaluate('AccessGate.unlocked')
    c.close()
    print('insecure context: legacy local password accepted, PBKDF2 change and default check refused with HTTPS hint')

if __name__=='__main__':
    http.server.ThreadingHTTPServer.request_queue_size=96
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
        finally:b.close()
        server.shutdown()
