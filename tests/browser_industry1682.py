"""Open, calculate and search the 8 industry calculators in light/dark and mobile/desktop."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from pathlib import Path
import os
import threading

from playwright.sync_api import sync_playwright, expect

from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])

TOOLS = [
    ('comma', '预估湿膜厚度 hw', '55.00'),
    ('microgravure', '有效湿膜厚度 hw', '9.90'),
    ('corona', '当前瓦特密度 D', '83.33'),
    ('pipefilter', '过滤通量 J', '144.00'),
    ('curing', '加速倍率 K', '2.828'),
    ('splice', '有效产出长度 Lnet', '2870.0'),
    ('dewpoint', '挥发后膜面预估温度 Tfilm', '15.00'),
    ('spc', '有效样本数 n', '10'),
]
SEARCHES = ['刮刀', '微凹', '电晕', '压降', '过滤', '熟化', '损耗', '露点', '结露', '发白', 'Cpk', 'SPC']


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
    page.set_default_timeout(15000)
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
    page.locator('#calcGroupFilter').select_option('涂布头')
    assert page.locator('#calcNav button').count() >= 8
    page.locator('#calcGroupFilter').select_option('')
    for word in SEARCHES:
        page.locator('#calcSearch').fill(word)
        assert page.locator('#calcNav button').count() >= 1, word
    page.locator('#calcSearch').fill('')
    for tool, label, expected in TOOLS:
        page.goto(url + 'index.html?view=calc&calc=' + tool, wait_until='domcontentloaded')
        expect(page.locator('#calcTitle')).to_contain_text(page.evaluate(f"CALCS.find(c=>c.id==='{tool}').name.split(' · ')[0]"))
        row = page.locator('#calcResult .result-row').filter(has_text=label).first
        expect(row).to_be_visible()
        assert expected in row.inner_text(), (tool, label, row.inner_text())
        area = page.locator('#calcForm textarea[data-key]')
        if area.count():
            area.first.fill('not-a-number')
        else:
            page.locator('#calcForm input[type=number]').first.fill('')
        expect(page.locator('#calcResult .result-err')).to_be_visible()
        page.locator('#calcReset').click()
        expect(page.locator('#calcResult .result-row').first).to_be_visible()
    page.goto(url + 'index.html?view=calc&calc=spc')
    page.locator('#calcField-series').fill('20.1 19.8\n20.3, 20.0')
    expect(page.locator('#calcResult')).to_contain_text('有效样本数 n')
    expect(page.locator('#calcResult .result-row').filter(has_text='有效样本数 n')).to_contain_text('4')
    page.goto(url + 'index.html?view=calc&calc=pump')
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    page.goto(url + 'index.html?view=calc&calc=comma')
    expect(page.locator('#calcToCockpit')).to_be_visible()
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
    print('行业计算器在浅色/深色与桌面/手机下打开、计算、检索和非法输入处理通过。')


if __name__ == '__main__':
    main()
