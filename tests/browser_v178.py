"""V17.8 coatselect deep link, SVG window, transfer preview and OTA manifest. Synthetic data only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, os, threading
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


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')


def exercise(browser, url, width, height):
    ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=width <= 390, is_mobile=width <= 390)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + 'index.html?view=calc&calc=coatselect', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.CALC_GUIDES && window.CoatSelectNav')
    assert page.evaluate('APP_VERSION.v').endswith('public-17.12.0')
    expect(page.locator('#calcTitle')).to_have_text('涂布方式智能选型')
    expect(page.locator('#calcResult')).to_contain_text('1500.00')
    expect(page.locator('#calcResult')).to_contain_text('54.00')
    expect(page.locator('#calcResult')).to_contain_text('狭缝挤出')
    svg = page.locator('.cs-chart svg')
    expect(svg).to_be_visible()
    assert svg.locator('rect').count() >= 9
    assert svg.locator('circle').count() >= 1
    page.locator('#calcField-mode').select_option('wet')
    page.locator('#calcField-hw').fill('6')
    page.locator('#calcField-visc').fill('12')
    page.locator('#calcField-speed').fill('35')
    page.locator('#calcField-solid').fill('20')
    page.locator('#calcField-substrate').select_option('thin_film')
    expect(page.locator('#calcResult')).to_contain_text('微凹版', timeout=8000)
    page.locator('#calcField-mode').select_option('dry')
    page.locator('#calcField-hd').fill('20')
    page.locator('#calcField-solid').fill('40')
    page.locator('#calcField-visc').fill('300')
    page.locator('#calcField-speed').fill('30')
    page.locator('#calcField-substrate').select_option('film')
    expect(page.locator('#calcResult')).to_contain_text('狭缝挤出', timeout=8000)
    page.get_by_role('button', name='带入首选专用计算器').click()
    expect(page.locator('#csPreview')).to_be_visible()
    expect(page.locator('#csPreview')).to_contain_text('预览带入')
    expect(page.locator('#csPreview')).to_contain_text('wet = 50')
    page.locator('#csConfirmTransfer').click()
    page.wait_for_function("document.querySelector('#calcTitle') && document.querySelector('#calcTitle').textContent.includes('狭缝泵速')")
    expect(page.locator('#calcField-wet')).to_have_value('50')
    expect(page.locator('#csReturnBar')).to_be_visible()
    page.locator('#csBackSelect').click()
    page.wait_for_function("document.querySelector('#calcTitle') && document.querySelector('#calcTitle').textContent.includes('涂布方式智能选型')")
    page.locator('.calc-guide-jump').click()
    expect(page.locator('#calcGuide')).to_contain_text('涂布方式智能选型')
    expect(page.locator('#calcGuide')).to_contain_text('舒适区')
    expect(page.locator('#calcGuide')).to_contain_text('试涂')
    no_overflow(page)
    assert not errors, errors
    ctx.close()


def check_manifest():
    doc = json.loads(Path('app-update-manifest.json').read_text(encoding='utf8'))
    assert doc['versionCode'] == 171200
    assert doc['minNativeVersionCode'] == 170700
    assert doc['webVersion'] == '2027.01.01-public-17.12.0'
    assert any('口令' in line or '授权' in line for line in doc['changelog'])
    assert any(item['path'] == 'assets/calculators-coatselect.js' for item in doc['files'])
    assert any(item['path'] == 'assets/material-fill-v1711.js' for item in doc['files'])


def main():
    check_manifest()
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
            exercise(browser, url, 1440, 900)
            exercise(browser, url, 390, 844)
            browser.close()
    finally:
        server.shutdown()
    print('V17.10.0 涂布方式智能选型深链、SVG、预览带入、使用说明与热更新清单通过。')


if __name__ == '__main__':
    main()
