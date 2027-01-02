"""V17.2 material caliber labels, pigment density warning and calculator notes."""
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


def exercise(browser, url):
    ctx = browser.new_context(viewport=dict(width=1280, height=900))
    page = ctx.new_page()
    page.set_default_timeout(25000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    page.locator('#chemQ').fill('二氢左旋葡萄糖酮')
    expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
    page.locator('.mat-item details.mat-details summary').click()
    expect(page.locator('.mat-item')).to_contain_text('1007 hPa')
    expect(page.locator('.mat-item')).to_contain_text('单值')
    page.locator('#chemNav button', has_text='颜料').click()
    page.locator('#chemQ').fill('COLOUR BLACK FW 200')
    expect(page.locator('.mat-item')).to_contain_text('此处为颗粒/材料真密度，松装、振实或压实密度不能替代颗粒密度用于体积固含/配方计算')
    page.get_by_role('button', name='树脂 174').click()
    page.locator('#chemQ').fill('Joncryl 77')
    expect(page.locator('.mat-item')).to_contain_text('商品液 / 制剂')
    expect(page.locator('.mat-item')).to_contain_text('质量固含')
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72')
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    page.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcForm')).to_contain_text('质量固含（wt%）')
    expect(page.locator('#calcResult')).to_contain_text('21.6')
    expect(page.locator('#calcResult')).to_contain_text('体积固含')
    page.goto(url + 'index.html?view=calc&calc=drying', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('① 溶剂汽化热')
    expect(page.locator('#calcResult')).to_contain_text('工程估算下限')
    page.goto(url + 'index.html?view=calc&calc=solvmix', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('body')).to_contain_text('理想蒸气混合')
    page.goto(url + 'index.html?view=calc&calc=cost', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('单位能耗成本')
    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.locator('#chemQ').fill('碳酸二甲酯')
    expect(page.locator('.mat-item')).to_contain_text('碳酸二甲酯')
    page.locator('.mat-item').get_by_role('button', name='带入计算').click()
    page.wait_for_function("document.body.dataset.view==='calc'")
    expect(page.locator('#materialLink')).to_contain_text('本次更新字段')
    expect(page.locator('#materialLink')).to_contain_text('仍保留用户原值的字段')
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            exercise(browser, url)
            browser.close()
    finally:
        server.shutdown()
    print('V17.2 材料口径、颜填料真密度提示、计算缺项与带入保留提示通过。')


if __name__ == '__main__':
    main()
