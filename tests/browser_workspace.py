"""Scheme A workspace UI checks. Local HTTP, synthetic data, light and dark."""
from pathlib import Path
from access_helper import unlock
from playwright.sync_api import sync_playwright
import http.server, threading, os, json

os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def attach(page, bag):
    page.on('pageerror', lambda e: bag['page'].append(str(e)))
    page.on('console', lambda m: bag['console'].append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: bag['http'].append((r.status, r.url)) if r.status >= 400 and 'favicon' not in r.url else None)

def theme_of(page):
    return page.evaluate("document.documentElement.getAttribute('data-theme')")

def exercise(browser, base):
    results = {}
    views = ['dashboard', 'projects', 'calc', 'chem', 'twin', 'experiment', 'admin', 'defect']

    for name, size, mobile in [('desktop', {'width': 1440, 'height': 900}, False), ('mobile', {'width': 390, 'height': 844}, True)]:
        for mode in ['light', 'dark']:
            bag = {'page': [], 'console': [], 'http': []}
            context = browser.new_context(viewport=size, has_touch=mobile, is_mobile=mobile)
            page = context.new_page()
            attach(page, bag)
            page.set_default_timeout(25000)
            page.goto(base + 'index.html', wait_until='domcontentloaded')
            unlock(page)
            page.evaluate("mode => localStorage.setItem('coating_theme_mode', mode)", mode)
            page.reload(wait_until='domcontentloaded')
            page.wait_for_selector('#sideNav')
            page.wait_for_selector('#wsNewTask', state='attached')
            page.wait_for_selector('#wsNewTaskMobile', state='attached')
            assert theme_of(page) == mode, (name, mode, theme_of(page))
            assert page.locator('#rail').count() == 1
            assert page.locator('#wsPageTitle').inner_text()
            cta = page.locator('#wsNewTaskMobile' if mobile else '#wsNewTask')
            assert cta.is_visible(), (name, mode, 'cta')
            if not mobile:
                assert page.locator('#rail').is_visible()
                assert page.evaluate("getComputedStyle(document.getElementById('pwaDock')).display") == 'none'
            else:
                assert page.locator('#pwaDock').is_visible()
            page.wait_for_selector('#wsKpi article')
            assert page.locator('#wsKpi article').count() == 4
            assert page.locator('#wsHome').count() == 1
            icons = page.evaluate('''() => [...document.querySelectorAll('#sideNav svg')].every(s => s.getAttribute('stroke-width')==='1.75' || getComputedStyle(s).strokeWidth)''')
            assert icons
            bg = page.evaluate("getComputedStyle(document.body).backgroundColor")
            results[f'{name}_{mode}_home'] = {'theme': mode, 'bg': bg, 'title': page.locator('#wsPageTitle').inner_text()}

            page.locator('#wsTheme').click()
            flipped = 'light' if mode == 'dark' else 'dark'
            assert theme_of(page) == flipped
            page.reload(wait_until='domcontentloaded')
            page.wait_for_selector('#wsPageTitle')
            assert theme_of(page) == flipped
            assert page.evaluate("localStorage.getItem('coating_theme_mode')") == flipped
            page.locator('#wsTheme').click()
            assert theme_of(page) == mode

            cta.click()
            page.wait_for_selector('#wsTaskSheet.open')
            assert page.locator('#wsTaskSheet [data-task]').count() == 4
            page.keyboard.press('Escape')

            for view in views:
                page.evaluate("key => document.querySelector('#sideNav [data-key=\"'+key+'\"]').click()", view)
                page.wait_for_function("v => document.body.dataset.view===v", arg=view)
                assert page.locator('#wsPageTitle').inner_text()
                overflow = page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2')
                assert overflow, (name, mode, view, page.evaluate('({sw:document.documentElement.scrollWidth,iw:innerWidth})'))

            page.evaluate("document.querySelector('#sideNav [data-key=kb]').click()")
            page.fill('#q', '___no_such_public_record___')
            page.click('#searchBtn')
            page.wait_for_timeout(200)
            empty = page.locator('.kb-empty, .ui-state')
            if empty.count():
                assert empty.first.is_visible()

            page.evaluate("document.querySelector('#sideNav [data-key=admin]').click()")
            page.wait_for_selector('#wsAdminTheme')
            page.evaluate("WorkspaceUI.showBusy(true)")
            assert page.locator('#wsBusy.show').count() == 1
            page.evaluate("WorkspaceUI.showBusy(false)")
            page.evaluate("WorkspaceUI.showError(document.getElementById('view-admin'), '合成出错态，仅用于界面核对。')")
            assert page.locator('#view-admin .ui-state.is-error').count() >= 1

            page.goto(base + 'twin/coating-line-cockpit.html', wait_until='domcontentloaded')
            page.wait_for_selector('#wsCockpitTheme')
            assert theme_of(page) == mode
            page.goto(base + 'integrated.html', wait_until='domcontentloaded')
            page.wait_for_selector('#sideNav')
            assert theme_of(page) in ('light', 'dark')

            fatal_console = [t for t in bag['console'] if t and 'favicon' not in t.lower()]
            assert not bag['page'], bag['page']
            assert not fatal_console, fatal_console
            assert not bag['http'], bag['http']
            results[f'{name}_{mode}_views'] = 'ok'
            context.close()

    # iframe theme sync
    context = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = context.new_page()
    page.goto(base + 'index.html', wait_until='domcontentloaded')
    unlock(page)
    page.evaluate("localStorage.setItem('coating_theme_mode', 'dark')")
    bag = {'page': [], 'console': [], 'http': []}
    attach(page, bag)
    page.goto(base + 'index.html?view=twin', wait_until='domcontentloaded')
    page.wait_for_selector('#t3dCockpit')
    frame = page.frame_locator('#t3dCockpit')
    page.wait_for_timeout(800)
    synced = page.evaluate('''() => {
      const f = document.getElementById('t3dCockpit');
      try { return f.contentDocument.documentElement.getAttribute('data-theme'); } catch (e) { return 'blocked'; }
    }''')
    assert synced in ('dark', 'blocked'), synced
    results['cockpit_sync'] = synced
    assert not bag['page'], bag['page']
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
