"""Check web, offline and native update paths on an isolated synthetic site."""
from pathlib import Path
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import hashlib, http.server, json, os, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock
from browser_foundation import sample

os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
    release = False
    checks = []
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/version.json':
            self.checks.append((self.headers.get('Cache-Control'), self.headers.get('Referer')))
        if not self.release or path not in ('/version.json','/assets/version.min.js','/sw.js'):
            return super().do_GET()
        old = Path('assets/version.min.js').read_text(encoding='utf8').encode()
        new = old.replace(NAME.encode(), b'99.0.0')
        if path == '/version.json':
            doc = json.loads(Path('version.json').read_bytes())
            doc.update(webVersion='2027.01.01-public-99.0.0',versionName='99.0.0',changelog=['Synthetic update'])
            body = json.dumps(doc).encode()
        elif path == '/sw.js':
            digest = lambda data: hashlib.sha256(data).hexdigest().encode()
            body = Path('sw.js').read_bytes().replace(digest(old),digest(new)).replace(
                b"const CACHE=PREFIX+'",b"const CACHE=PREFIX+'test-")
        else:
            body = new
        self.send_response(200)
        self.send_header('Content-Type','application/json' if path.endswith('.json') else 'text/javascript')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def exercise(browser, url):
    errors = []
    def new(native=False):
        c=browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        p=c.new_page()
        p.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.on('response',lambda r: errors.append((r.status,r.url)) if r.status>=400 and 'favicon' not in r.url else None)
        p.on('dialog',lambda d: d.accept())
        if native:
            p.add_init_script("""window.calls=[];window.CoatingAndroidBridge={
                checkAppUpdate:async()=>{calls.push('check');return {currentVersionCode:2,androidVersionCode:3}},
                applyWebUpdate:async()=>{calls.push('web');return true},
                openApkUpdate:async()=>{calls.push('apk');return true}
            }""")
        p.goto(url+'index.html?view=admin',timeout=70000)
        unlock(p)
        p.wait_for_function("document.querySelector('#packInfo.ready')&&!AppUpdater.state().changing",timeout=95000)
        return p

    p=new()
    L=p.locator
    expect(L('#versionPanel')).to_be_visible()
    expect(L('#runtimeMode')).to_have_text('Web')
    expect(L('#networkState')).to_have_text('在线')
    expect(L('#updateBanner')).to_be_hidden()
    assert len(Local.checks)==1 and Local.checks[0][0] in ('no-cache','no-store') and not Local.checks[0][1], Local.checks
    assert not p.evaluate("caches.match('version.json').then(Boolean)")
    p.evaluate('Promise.all(Array.from({length:16},()=>AppUpdater.check(true)))')
    p.evaluate("()=>{for(let i=0;i<12;i++)dispatchEvent(new Event('online'))}")
    p.wait_for_timeout(120)
    assert len(Local.checks)==2,Local.checks
    p.evaluate("document.querySelector('#sideNav [data-key=projects]').click()")
    p.get_by_label('新项目名称').fill('UPDATE-TEST')
    p.get_by_role('button',name='新建空白项目').click()
    p.evaluate("document.querySelector('#sideNav [data-key=projects]').click()")
    p.get_by_role('button',name='缺陷照片 · 0',exact=True).click()
    L('dialog input[capture]').set_input_files(sample())
    L('.photo-editor select').first.select_option(index=1)
    L('dialog[open]').get_by_role('button',name='保存照片').click()
    L('dialog[open]').get_by_role('button',name='关闭',exact=True).click()
    p.get_by_role('button',name='保存项目',exact=True).first.click()
    p.evaluate('Projects.flush()')
    project=p.evaluate('Projects.scope()')
    photo=p.evaluate('Projects.data().photos[0].jpeg')
    assert project and photo.startswith('data:image/jpeg;base64,')
    p.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    p.evaluate("""async()=>{const c=await caches.open((await caches.keys())[0]);
        await c.put('assets/app-180.png',new Response('TEST'));}""")
    L('#forcePack').click()
    expect(L('#updateStatus')).to_contain_text('离线缓存已刷新',timeout=90000)
    assert p.evaluate("caches.match('assets/app-180.png').then(r=>r.blob()).then(b=>b.size)")>100
    print('No-store manifest, burst coalescing and verified refresh passed')
    Local.release=True
    L('#versionCheck').click()
    expect(L('#updateBanner')).to_be_visible(timeout=60000)
    expect(L('#releaseNotes')).to_contain_text('Synthetic update')
    assert p.evaluate("APP_VERSION.v.endsWith('" + NAME + "')")
    with p.expect_navigation(timeout=90000):
        L('#applyUpdate').click()
    p.wait_for_function("document.querySelector('#packInfo.ready')&&!AppUpdater.state().changing",timeout=90000)
    assert p.evaluate("APP_VERSION.v.endsWith('99.0.0')"),p.evaluate('APP_VERSION.v')
    expect(L('#updateBanner')).to_be_hidden()
    assert p.evaluate("AccessGate.unlocked")
    assert p.evaluate("caches.keys().then(keys=>keys.length===1&&keys[0].includes('-test-'))"),p.evaluate("caches.keys()")
    p.context.set_offline(True)
    p.add_init_script("Object.defineProperty(navigator,'standalone',{value:true,configurable:true})")
    p.reload()
    p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=45000)
    assert p.evaluate("APP_VERSION.v.endsWith('99.0.0')")
    assert p.evaluate("!navigator.onLine")
    expect(L('#networkState')).to_have_text('离线')
    expect(L('#runtimeMode')).to_have_text('PWA')
    p.evaluate("document.querySelector('#sideNav [data-key=projects]').click()")
    if not p.evaluate("Projects.scope()"):
        p.get_by_role('button',name='打开项目',exact=True).first.click()
    p.wait_for_function("Projects.scope()&&Projects.data().photos.length===1")
    assert p.evaluate('Projects.scope()')==project
    assert p.evaluate('Projects.data().photos[0].jpeg')==photo
    assert p.evaluate("ProjectStore.all().then(a=>a.some(r=>r.id===Projects.scope()))")
    p.context.close()
    print('New SW activation, offline reopen, project, backup and exact attachment retention passed')
    Local.release=False
    p=new(native=True)
    L=p.locator
    expect(L('#runtimeMode')).to_have_text('Android Native')
    expect(L('#applyApk')).to_be_visible()
    L('#applyApk').click()
    p.wait_for_function("calls.includes('apk')")
    p.evaluate("AppUpdater.apply(false)")
    assert p.evaluate('calls')==['check','apk','web'],p.evaluate('calls')
    assert p.evaluate("""()=>{const c=CoatingNativeBridge.diagnostics().capabilities;
        return c.checkAppUpdate&&c.openApkUpdate&&c.applyWebUpdate&&!c.writeAttachment}""")
    assert p.evaluate("""async()=>{CoatingAndroidBridge.checkAppUpdate=()=>{throw Error('TEST')};
        return await CoatingNativeBridge.checkAppUpdate()===null}""")
    p.context.close()
    assert not errors,errors
    print('Android Native detection, 3 update calls, fallback, no HTTP or page errors passed')


if __name__=='__main__':
    http.server.ThreadingHTTPServer.request_queue_size=96
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try: exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
        finally: b.close();server.shutdown()
