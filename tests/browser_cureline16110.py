"""Search, open and calculate thermline, uvline and the refactored rollcure tool."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from pathlib import Path
import os
import threading

from playwright.sync_api import sync_playwright, expect

from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


def exercise(browser, url, width, mode):
    ctx = browser.new_context(
        viewport=dict(width=width, height=844 if width < 800 else 900),
        is_mobile=width < 800, has_touch=width < 800)
    page = ctx.new_page()
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append((r.url, r.status)) if r.status >= 400 and 'favicon' not in r.url else None)
    page.add_init_script(f"localStorage.setItem('coating_theme_mode','{mode}')")
    page.goto(url + 'index.html?view=calc', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && window.CALCS.length===72')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    assert page.evaluate('document.documentElement.dataset.theme') == mode
    if width < 800:
        page.get_by_role('button', name='切换计算工具').click()
    assert page.locator('#calcNav button').count() == 72
    for word in ['thermline', 'uvline', '二次熟化', '产线烘箱', '实验室能量']:
        page.locator('#calcSearch').fill(word)
        assert page.locator('#calcNav button').count() >= 1, word
    page.locator('#calcSearch').fill('')

    page.goto(url + 'index.html?view=calc&calc=rollcure', wait_until='domcontentloaded')
    expect(page.locator('#calcTitle')).to_contain_text('二次熟化')
    expect(page.locator('#calcDesc')).to_contain_text('专用于热固化体系收卷后的二次熟化')
    assert page.locator('#calcField-uvDose').count() == 0
    expect(page.locator('#calcField-alpha0')).to_be_visible()
    expect(page.locator('#calcResult')).to_contain_text('最冷点（卷芯/内部冷点）达标时刻 tcold')
    assert page.locator('#calcResult svg').count() == 2

    page.goto(url + 'index.html?view=calc&calc=thermline', wait_until='domcontentloaded')
    expect(page.locator('#calcTitle')).to_contain_text('产线烘箱')
    expect(page.locator('#calcResult')).to_contain_text('方向 A · 最大允许线速 vmax')
    expect(page.locator('#calcResult')).to_contain_text('方向 B · 所需最低烘箱温度 Treq')
    page.locator('#calcField-vTarget').fill('')
    expect(page.locator('#calcResult .result-err')).to_be_visible()
    page.locator('#calcReset').click()
    expect(page.locator('#calcResult .result-row').first).to_be_visible()

    page.goto(url + 'index.html?view=calc&calc=uvline', wait_until='domcontentloaded')
    expect(page.locator('#calcTitle')).to_contain_text('UV 固化')
    expect(page.locator('#calcResult')).to_contain_text('产线所需目标能量密度 Dreq')
    expect(page.locator('#calcNote')).to_contain_text('无需卷材二次熟化')
    page.locator('#calcField-lampLine').select_option('led395')
    expect(page.locator('#calcNote')).to_contain_text('波段不同')
    page.goto(url + 'index.html?view=calc&calc=pump')
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    assert page.evaluate('document.documentElement.scrollWidth') <= width + 1
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL') or None, headless=True)
            for width, mode in [(1440, 'light'), (1440, 'dark'), (390, 'light'), (390, 'dark')]:
                exercise(browser, url, width, mode)
            browser.close()
    finally:
        server.shutdown()
    print('热固化产线反推、UV 能量转化与二次熟化工具在浅色/深色与桌面/手机下通过。')


if __name__ == '__main__':
    main()
