"""V16.8.0 integrity, standby bundle, and multiwindow safeguards. Synthetic data only."""
import http.server, os, threading
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from playwright.sync_api import sync_playwright, expect
from browser_updates import Local, unlock


def exercise(browser, base):
    errors = []
    ctx = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)

    def page(path):
        p = ctx.new_page()
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 and 'favicon' not in r.url else None)
        p.on('dialog', lambda d: d.accept())
        p.goto(base + path, timeout=70000)
        unlock(p)
        p.wait_for_function("AppUpdater.state().ready && !AppUpdater.state().changing", timeout=95000)
        return p

    admin = page('index.html?view=admin')
    icon = 'assets/app-180.png'
    stored = """async ([path,test,corrupt])=>{
        const names=await caches.keys(),name=names.find(k=>k.includes('-test-')===test);
        const cache=await caches.open(name);
        if(corrupt)await cache.put(path,new Response(''));
        return (await (await cache.match(path)).blob()).size;
    }"""
    original = admin.evaluate(stored, [icon, False, False])
    assert original > 0
    ctx.set_offline(True)
    assert admin.evaluate(stored, [icon, False, True]) == 0
    admin.locator('#verifyPack').click()
    expect(admin.locator('#packInfo')).to_contain_text('不完整', timeout=25000)
    assert not admin.evaluate('AppUpdater.state().ready')
    ctx.set_offline(False)
    admin.locator('#versionCheck').click()
    expect(admin.locator('#integrityStatus')).to_contain_text('校验通过', timeout=45000)
    assert admin.evaluate(stored, [icon, False, False]) == original
    print('Offline same-key corruption detected and repaired on reconnect')
    twin = page('twin/coating-line-cockpit.html')
    field = twin.locator('[data-ctl="cap_num"]')
    field.fill('123456')
    field.blur()
    assert twin.evaluate("CockpitUpdateBlock()") == 'cockpit'
    Local.release = True
    admin.wait_for_timeout(650)
    admin.locator('#versionCheck').click()
    admin.wait_for_function('AppUpdater.state().waiting && !AppUpdater.state().changing', timeout=95000)

    def blocked(text):
        admin.evaluate('AppUpdater.apply(false)')
        expect(admin.locator('#updateStatus')).to_contain_text(text)
        admin.wait_for_function('!document.body.inert')
        assert admin.evaluate("AppUpdater.state().waiting && APP_VERSION.v.endsWith('" + NAME + "')")
        assert twin.evaluate("APP_VERSION.v.endsWith('" + NAME + "')")
        assert admin.evaluate("caches.keys().then(k=>k.length===2)")

    admin.evaluate("document.querySelector('#sideNav [data-key=route]').click()")
    admin.locator('#target_m2_month').fill('245000')
    blocked('临时工作区')
    admin.locator('#estimate button[type=submit]').click()
    assert not admin.evaluate('AnalysisDesk.unsavedTemporary()')
    expect(admin.locator('#discardTemporary')).to_have_count(0)
    admin.evaluate("document.querySelector('#sideNav [data-key=calc]').click()")
    admin.locator('#calcForm input[type=number]').first.fill('73')
    admin.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    blocked('临时工作区')
    admin.locator('#discardTemporary').click()
    expect(admin.locator('#discardTemporary')).to_have_count(0)
    blocked('驾驶舱')
    assert field.input_value() == '123456'
    twin.locator('#ct_btn_save').click()
    assert twin.evaluate("CockpitUpdateBlock()") == ''
    twin.evaluate("""()=>{const d=document.createElement('dialog');d.id='pendingDialog';
        document.body.append(d);d.showModal();}""")
    blocked('编辑')
    twin.evaluate("document.getElementById('pendingDialog').remove()")
    twin.add_init_script("""window.pauseUpdate=e=>{if(e.data?.type==='prepare-update')e.stopImmediatePropagation()};
        navigator.serviceWorker.addEventListener('message',pauseUpdate,true);""")
    twin.reload()
    twin.wait_for_function("AppUpdater.state().ready && !AppUpdater.state().changing", timeout=45000)
    blocked('未响应')
    twin.evaluate("navigator.serviceWorker.removeEventListener('message',pauseUpdate,true)")
    print('Independent cockpit edits, busy page and unresponsive tab postpone activation')
    temporary = page('twin/coating-line-cockpit.html?temporary=1')
    temporary.locator('[data-ctl="cap_num"]').fill('123987')
    temporary.locator('#ct_btn_save').click()
    blocked('临时驾驶舱')
    temporary.close()
    admin.evaluate("document.querySelector('#sideNav [data-key=twin]').click()")
    admin.locator('#t3dCockpit').scroll_into_view_if_needed()
    frame = admin.frame_locator('#t3dCockpit')
    embedded = frame.locator('[data-ctl="cap_num"]')
    embedded.fill('777777')
    admin.evaluate("AppUpdater.apply(false)")
    expect(admin.locator('#applyUpdate')).to_contain_text('驾驶舱')
    assert embedded.input_value() == '777777'
    frame.locator('#ct_btn_reset').click()
    admin.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    twin.reload()
    twin.wait_for_function('AppUpdater.state().ready', timeout=45000)
    twin.evaluate("navigator.serviceWorker.removeEventListener('message',pauseUpdate,true)")
    field.fill('123456')
    twin.locator('#ct_btn_save').click()
    admin.wait_for_function("AppUpdater.state().ready && AppUpdater.state().waiting", timeout=45000)
    print('Temporary and embedded cockpit changes block a reload')
    assert admin.evaluate(stored, [icon, True, True]) == 0
    ctx.set_offline(True)
    blocked('校验失败')
    assert admin.evaluate(stored, [icon, False, False]) == original
    ctx.set_offline(False)
    draft = page('index.html?view=experiment')
    draft.locator('#expBatch').fill('FIELD-QUICK-168')
    navigated = []
    for p in [admin, twin, draft]:
        p.on('framenavigated', lambda f: navigated.append(f.url) if f.parent_frame is None else None)
    with admin.expect_navigation(timeout=90000), twin.expect_navigation(timeout=90000), draft.expect_navigation(timeout=90000):
        admin.locator('#applyUpdate').click()
    for p in [admin, twin, draft]:
        p.wait_for_function("APP_VERSION.v.endsWith('99.0.0') && AppUpdater.state().ready", timeout=60000)
    assert field.input_value() == '123456'
    assert admin.evaluate(stored, [icon, True, False]) == original
    admin.wait_for_function('caches.keys().then(a=>a.length===1)', timeout=20000)
    assert admin.evaluate('CoatingRoute.read().inputs.target_m2_month') == 245000
    assert draft.locator('#expBatch').input_value() == 'FIELD-QUICK-168'
    assert len(navigated) == 3, navigated
    # Exercise the previous client's activation message. Missing core modules on
    # first boot must not cause the last usable bundle to be deleted.
    Local.release = False
    for tab in [twin, draft]:
        tab.close()
    admin.wait_for_timeout(750)
    admin.evaluate("AppUpdater.check(true)")
    admin.wait_for_function("AppUpdater.state().waiting && !AppUpdater.state().changing",timeout=90000)
    admin.add_init_script('''document.addEventListener('DOMContentLoaded',()=>{
      if(!sessionStorage.getItem("simulateInterruptedBoot")){
        sessionStorage.setItem("simulateInterruptedBoot","1");
        window.FieldSession=undefined;
      }
    },{once:true})''')
    admin.evaluate('''async()=>{const r=await navigator.serviceWorker.getRegistration();
        const done=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(true),{once:true}));
        r.waiting.postMessage('skip-waiting');return done;}''')
    admin.reload()
    admin.wait_for_function("AppUpdater.state().ready && !AppUpdater.state().changing",timeout=60000)
    assert admin.evaluate("!window.FieldSession && APP_VERSION.v.endsWith('" + NAME + "')")
    assert admin.evaluate("caches.keys().then(a=>a.length===2)")
    admin.reload()
    admin.wait_for_function("AppUpdater.state().ready && !AppUpdater.state().changing",timeout=60000)
    admin.wait_for_function("caches.keys().then(a=>a.length===1)")
    print('Previous activation message accepted, interrupted boot retained the last cache until successful restart')
    assert not errors, errors
    ctx.close()
    print('Damaged standby pack refused, verified repair, three tabs reload once and retain saved value and trial draft')


if __name__ == '__main__':
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(browser, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            browser.close()
            server.shutdown()
