"""V17.10 material fill spot checks. Synthetic data only."""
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


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL') or None)
            page = browser.new_page(viewport=dict(width=1280, height=900))
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===805')
            assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
            assert page.evaluate('typeof window.AuthGate') == 'undefined'
            page.locator('#chemQ').fill('CN104A80Z')
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            page.locator('.mat-item details.mat-details summary').click()
            card = page.locator('.mat-item')
            expect(card).to_contain_text('22500')
            expect(card).to_contain_text('25 ℃')
            page.locator('#chemQ').fill('R-996')
            expect(page.locator('#chemCount')).to_contain_text('匹配')
            expect(page.locator('.mat-item').first).to_contain_text('4.1')
            expect(page.locator('.mat-item').first).to_contain_text('振实密度')
            page.locator('#chemQ').fill('AEROSIL')
            expect(page.locator('#chemCount')).to_contain_text('匹配')
            item = page.locator('.mat-item', has_text='AEROSIL® 200')
            item.locator('details.mat-details summary').click()
            expect(item).to_contain_text('2.2')
            expect(item).to_contain_text('振实密度')
            expect(item).to_contain_text('颗粒密度')
            page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.CALCS && CALCS.length===72')
            expect(page.locator('#calcResult')).to_contain_text('111.1')
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
    print('V17.10.0 材料卡片抽查、泵速默认值与无全站口令门禁通过。')


if __name__ == '__main__':
    main()
