"""V17.11 material gap labels and default pump speed. Synthetic data only."""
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
            page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
            assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
            assert page.evaluate('typeof window.AuthGate') == 'undefined'
            page.locator('#chemQ').fill('1,4-二氧六环')
            expect(page.locator('#chemCount')).to_contain_text('匹配')
            card = page.locator('.mat-item').first
            card.locator('details.mat-details summary').first.click()
            expect(card).to_contain_text('1.31')
            page.locator('#chemQ').fill('甲基环己烷')
            expect(page.locator('#chemCount')).to_contain_text('匹配')
            card = page.locator('.mat-item').first
            card.locator('details.mat-details summary').first.click()
            expect(card).to_contain_text('未收录')
            page.locator('#chemQ').fill('DOWSIL 7657')
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            expect(page.locator('.mat-item').first).to_contain_text('56%')
            page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.CALCS && CALCS.length===72')
            expect(page.locator('#calcResult')).to_contain_text('111.1')
            page.goto(url + 'index.html?view=calc&calc=oven', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.CALCS && CALCS.length===72')
            expect(page.locator('#calcResult')).to_contain_text('26.328')
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
    print(TAG + ' 材料缺项标注、新增牌号、泵速与烘箱默认值通过。')


if __name__ == '__main__':
    main()
