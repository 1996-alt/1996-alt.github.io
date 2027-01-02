"""Material library load, search, film specs, solvent transfer, theme and mobile layout."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from pathlib import Path
import os, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


def exercise(browser, url, width, mode):
    ctx = browser.new_context(viewport=dict(width=width, height=844 if width < 800 else 900), is_mobile=width < 800, has_touch=width < 800)
    page = ctx.new_page()
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append((r.url, r.status)) if r.status >= 400 and 'favicon' not in r.url else None)
    page.add_init_script(f"localStorage.setItem('coating_theme_mode','{mode}')")
    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    assert page.evaluate('document.documentElement.dataset.theme') == mode
    page.locator('#chemQ').fill('碳酸二甲酯')
    expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
    expect(page.locator('.mat-item h3')).to_contain_text('碳酸二甲酯')
    page.locator('#chemNav button', has_text='膜材').click()
    expect(page.locator('#chemCount')).to_contain_text('匹配 42 条')
    page.locator('#chemQ').fill('Kapton HN')
    expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
    page.locator('.mat-item details.mat-details summary').click()
    expect(page.locator('.mat-item')).to_contain_text('1.42')
    page.locator('#chemNav button', has_text='溶剂').click()
    page.locator('#chemQ').fill('碳酸二甲酯')
    expect(page.locator('.mat-item')).to_contain_text('碳酸二甲酯')
    page.locator('.mat-item').get_by_role('button', name='带入计算').click()
    page.goto(url + 'index.html?view=calc&calc=glue', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72')
    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
    page.locator('#chemNav button', has_text='溶剂').click()
    page.locator('#chemQ').fill('甲苯')
    expect(page.locator('.mat-item')).to_contain_text('设为挥发组分')
    page.locator('.mat-item').get_by_role('button', name='设为挥发组分').click()
    page.goto(url + 'index.html?view=calc&calc=oven', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72')
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            for width, mode in [(1440, 'light'), (1440, 'dark'), (390, 'light'), (390, 'dark')]:
                exercise(browser, url, width, mode)
            browser.close()
    finally:
        server.shutdown()
    print('材料库加载、搜索、分类、膜材规格、挥发组分入口、泵速默认值和深浅色/移动端布局通过。')


if __name__ == '__main__':
    main()
