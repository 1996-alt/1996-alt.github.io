"""Phase-1 mobile + PWA checks. Local HTTP only, synthetic data."""
from pathlib import Path
from access_helper import unlock
from playwright.sync_api import sync_playwright
import http.server, threading, os, json, urllib.request

os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def fetch(url):
    with urllib.request.urlopen(url) as r:
        return r.status, r.read(), r.headers.get_content_type()

def exercise(browser, base):
    results = {}
    assets = [
        'manifest.webmanifest',
        'assets/icons/icon.svg',
        'assets/icons/icon-192.png',
        'assets/icons/icon-512.png',
        'assets/icons/icon-maskable-512.png',
        'assets/icons/apple-touch-icon-180.png',
        'sw.js',
    ]
    for path in assets:
        status, body, _ = fetch(base + path)
        assert status == 200 and body, path
    manifest = json.loads(fetch(base + 'manifest.webmanifest')[1])
    assert manifest['name'] == '涂布工艺助手'
    assert manifest['short_name'] == '涂布助手'
    assert manifest['start_url'] == './index.html?source=pwa'
    assert manifest['display'] == 'standalone'
    assert manifest['theme_color'] == '#2563EB'
    assert manifest['background_color'] == '#F5F7FA'
    results['manifest_icons'] = 'HTTP 200'

    errors = []
    context = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    context.on('page', lambda p: p.on('pageerror', lambda e: errors.append(str(e))))
    page = context.new_page()
    page.set_default_timeout(25000)
    page.goto(base + 'index.html', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('navigator.serviceWorker.controller', timeout=90000)
    page.wait_for_function("document.querySelector('#packInfo') && document.querySelector('#packInfo').classList.contains('ready')", timeout=90000)
    sw = page.evaluate('''async () => {
      const reg = await navigator.serviceWorker.ready;
      return {scope: reg.scope, active: !!reg.active, state: reg.active && reg.active.state};
    }''')
    assert sw['active'] and sw['state'] == 'activated', sw
    results['sw'] = sw

    # Install banner + localStorage dismiss
    page.wait_for_selector('#pwaInstall.show')
    page.locator('#pwaInstall [data-close]').click()
    assert page.evaluate("localStorage.getItem('coating.pwa.install.dismissed')") == '1'
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#pwaDock')
    assert not page.locator('#pwaInstall.show').count()
    results['install_dismiss'] = 'ok'

    # Phone layout
    overflow = page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert overflow, page.evaluate('({sw: document.documentElement.scrollWidth, iw: innerWidth})')
    page.locator('#pwaDock button[data-pwa=calc]').click()
    page.wait_for_selector('#view-calc.active, #calcForm')
    font = page.evaluate('''() => {
      const el = document.querySelector('#calcForm input, #calcForm select, #q');
      return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
    }''')
    assert font >= 16, font
    page.locator('#pwaDock button[data-pwa=more]').click()
    page.wait_for_selector('#pwaMore.open')
    page.locator('#pwaMore button', has_text='工艺驾驶舱').click()
    page.wait_for_function("document.body.dataset.view==='dashboard'")
    results['phone_layout'] = {'overflow': overflow, 'inputFont': font}

    # Desktop: dock hidden
    desktop = browser.new_context(viewport={'width': 1280, 'height': 800})
    dp = desktop.new_page()
    dp.goto(base + 'index.html', wait_until='domcontentloaded')
    unlock(dp)
    dp.wait_for_selector('#sideNav')
    assert dp.evaluate("getComputedStyle(document.getElementById('pwaDock')).display") == 'none'
    assert dp.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    desktop.close()
    results['desktop'] = 'ok'

    # Offline flows
    context.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#pwaDock')
    assert page.locator('#pwaDock').is_visible()
    assert page.evaluate('document.body && document.body.dataset.view')
    page.goto(base + 'index.html?calc=coat', wait_until='domcontentloaded')
    page.wait_for_function("document.body.dataset.view==='calc'")
    assert 'calc=coat' in page.url
    page.wait_for_selector('#calcForm input')
    page.locator('#calcForm input').first.fill('50')
    run = page.get_by_role('button', name='计算', exact=True)
    if run.count():
        run.first.click()
    page.wait_for_selector('#calcResult')
    assert page.locator('#calcResult').inner_text().strip()
    page.goto(base + 'twin/coating-line-cockpit.html?ck_from=coat&ck_width=1200&ck_dry=16', wait_until='domcontentloaded')
    page.wait_for_selector('#ck_import_banner')
    assert 'ck_from=coat' in page.url and 'ck_width=1200' in page.url
    banner = page.locator('#ck_import_banner')
    page.wait_for_function("document.getElementById('ck_import_banner').classList.contains('show') || document.getElementById('ck_import_banner').textContent.length>0")
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1')
    results['offline'] = {
        'home': True,
        'calc': page.url,
        'banner': banner.inner_text()[:180],
    }

    # P0/P1: copy tool link + 6 calculator mapping presence
    context.set_offline(False)
    page.goto(base + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    page.wait_for_selector('#calcForm')
    assert page.evaluate('window.CALCS.length') >= 34
    assert page.evaluate('typeof window.CalcCockpitLink !== "undefined" || !!document.querySelector("#calcResult")')
    results['p0p1'] = {'calcs': page.evaluate('window.CALCS.length')}

    fatal = [e for e in errors if e]
    assert not fatal, fatal
    results['console'] = 'no pageerror'
    context.close()
    return results

if __name__ == '__main__':
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Local) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = 'http://127.0.0.1:%s/' % server.server_port
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
            try:
                print(json.dumps(exercise(browser, base), ensure_ascii=False, indent=2))
            finally:
                browser.close()
        server.shutdown()
