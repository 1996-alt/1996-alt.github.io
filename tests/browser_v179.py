"""V17.9 online passcode gate, calculator unlock, revoke, offline grace and OTA manifest."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, os, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock, install_auth_mock

os.chdir(Path(__file__).resolve().parents[1])


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')


def hidden_business(page):
    expect(page.locator('#accessGate')).to_be_visible()
    expect(page.locator('#accessTitle')).to_have_text('涂布工艺助手 · 口令登录')
    assert page.locator('#deskShell').evaluate("el => getComputedStyle(el).visibility") == 'hidden'
    assert page.locator('main.wrap').evaluate("el => getComputedStyle(el).visibility") == 'hidden'
    assert page.evaluate("document.documentElement.hasAttribute('data-access-locked')")


def open_page(browser, url, width=1280, height=800):
    ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=width <= 390, is_mobile=width <= 390)
    state = install_auth_mock(ctx)
    ctx._coating_auth_mocked = True
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + 'index.html', wait_until='domcontentloaded', timeout=70000)
    return ctx, page, state, errors


def check_calculators(page):
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.CALC_GUIDES && window.CoatSelectNav && window.MaterialLibrary && MaterialLibrary.rows.length===805')
    pump = page.evaluate("CALCS.find(c=>c.id==='pump').calc(Object.fromEntries(CALCS.find(c=>c.id==='pump').fields.map(f=>[f.k,f.def]))).rows.find(r=>r.k==='泵转速 n').v")
    slot = page.evaluate("CALCS.find(c=>c.id==='slotwetpump').calc(Object.fromEntries(CALCS.find(c=>c.id==='slotwetpump').fields.map(f=>[f.k,f.def]))).rows.find(r=>r.k==='所需泵速 n_req').v")
    assert pump == '111.1'
    assert slot == '75.00'
    page.goto(page.url.split('index.html')[0] + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    page.goto(page.url.split('index.html')[0] + 'index.html?view=calc&calc=coatselect', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcTitle')).to_have_text('涂布方式智能选型')
    expect(page.locator('#calcResult')).to_contain_text('狭缝挤出')


def exercise(browser, url):
    ctx, page, state, errors = open_page(browser, url)
    hidden_business(page)
    no_overflow(page)

    for mode, text in [('invalid', '口令无效'), ('max_devices', '已达最大设备数上限'), ('revoked', '口令已停用')]:
        state['mode'] = mode
        page.locator('#accessPassword').fill('CT-TEST-FAIL-0001')
        page.locator('#accessSubmit').click()
        expect(page.locator('#accessHint')).to_contain_text(text)
        hidden_business(page)

    state['mode'] = 'ok'
    page.locator('#accessPassword').fill('ct-test okay 0001')
    page.locator('#accessSubmit').click()
    page.wait_for_function('window.AccessGate?.unlocked')
    expect(page.locator('#accessGate')).to_have_count(0)
    check_calculators(page)
    page.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    page.wait_for_function("document.body.dataset.view==='admin'")
    expect(page.locator('#authStatusCard')).to_be_visible()
    expect(page.locator('#authLabel')).to_have_text('合成测试授权')
    expect(page.locator('#authExpiry')).to_have_text('永久有效')
    expect(page.locator('#authDevices')).to_have_text('1 / 3')
    assert not errors, errors
    ctx.close()

    ctx, page, state, errors = open_page(browser, url, 390, 844)
    hidden_business(page)
    unlock(page)
    state['mode'] = 'revoked'
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#accessGate')).to_be_visible()
    expect(page.locator('#accessHint')).to_contain_text('口令已停用')
    hidden_business(page)
    ctx.close()

    ctx, page, state, errors = open_page(browser, url)
    unlock(page)
    page.wait_for_function("document.querySelector('#packInfo.ready')", timeout=90000)
    page.evaluate("""() => {
      const session = JSON.parse(localStorage.getItem('coating.auth.session'));
      session.lastVerifiedAt = Date.now() - 2 * 3600000;
      localStorage.setItem('coating.auth.session', JSON.stringify(session));
    }""")
    state['mode'] = 'offline'
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function('window.AccessGate?.unlocked')
    expect(page.locator('#authOfflineBanner')).to_contain_text('当前离线，联网后将自动复验授权')
    page.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    expect(page.locator('#authOfflineHint')).to_contain_text('当前离线，联网后将自动复验授权')
    ctx.close()

    ctx, page, state, errors = open_page(browser, url)
    unlock(page)
    page.wait_for_function("document.querySelector('#packInfo.ready')", timeout=90000)
    page.evaluate("""() => {
      const session = JSON.parse(localStorage.getItem('coating.auth.session'));
      session.lastVerifiedAt = Date.now() - 25 * 3600000;
      localStorage.setItem('coating.auth.session', JSON.stringify(session));
    }""")
    state['mode'] = 'offline'
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#accessGate')).to_be_visible()
    expect(page.locator('#accessHint')).to_contain_text('离线时长已超过授权宽限期，请联网重新验证口令', timeout=15000)
    hidden_business(page)
    ctx.close()

    ctx, page, state, errors = open_page(browser, url)
    unlock(page)
    page.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
    page.locator('#authLogout').click()
    expect(page.locator('#accessGate')).to_be_visible()
    hidden_business(page)
    assert state['logout'] and state['logout'][-1].get('releaseDevice') is True
    assert page.evaluate("localStorage.getItem('coating.auth.session')") is None
    ctx.close()


def check_manifest():
    doc = json.loads(Path('app-update-manifest.json').read_text(encoding='utf8'))
    assert doc['versionCode'] == 171200
    assert doc['minNativeVersionCode'] == 170700
    assert doc['webVersion'] == '2027.01.01-public-17.12.0'
    assert any(item['path'] == 'assets/auth-gate.js' for item in doc['files'])
    source = Path('assets/auth-gate.js').read_text(encoding='utf8')
    assert 'coating-passcode.apps.grok.bot' in source
    assert 'backdoor' not in source.lower()


def main():
    check_manifest()
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
            exercise(browser, url)
            browser.close()
    finally:
        server.shutdown()
    print('V17.9.0 全站口令门禁、72 项计算器解锁、停用踢出、离线宽限与热更新清单通过。')


if __name__ == '__main__':
    main()
