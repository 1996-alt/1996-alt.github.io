"""V17.4 favorites, process flows, A/B compare, desktop/mobile themes. Synthetic data only."""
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


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    assert page.evaluate('''() => {
      const dock = document.querySelector('#pwaDock');
      const panel = document.querySelector('#calcAbPanel');
      const bar = document.querySelector('#calcFlowBar');
      if (!dock || dock.hidden || getComputedStyle(dock).display === 'none') return true;
      const b = dock.getBoundingClientRect();
      for (const el of [panel, bar]) {
        if (!el || el.hidden) continue;
        const a = el.getBoundingClientRect();
        if (a.height < 2) continue;
        if (!(a.bottom <= b.top + 2 || a.top >= b.bottom || a.bottom < 0 || a.top > innerHeight)) {
          if (a.bottom > b.top + 2 && a.top < b.bottom && getComputedStyle(el).position === 'fixed') return false;
        }
      }
      return true;
    }''')


def exercise(browser, url, width, height, theme):
    ctx = browser.new_context(
        viewport=dict(width=width, height=height),
        has_touch=width <= 390,
        is_mobile=width <= 390,
    )
    page = ctx.new_page()
    page.set_default_timeout(25000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('coating_theme_mode', '%s')" % theme)
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.CalcWorkflow')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    expect(page.locator('#calcFlowBar')).to_contain_text('常用工艺流程')
    expect(page.locator('#calcFavStar')).to_be_visible()
    expect(page.locator('#calcLockA')).to_contain_text('锁定为方案 A 对比')
    assert page.locator('#calcNav button').count() == 72

    page.locator('#calcFavStar').click()
    page.wait_for_function("localStorage.getItem('wb_favs')==='pump'")
    expect(page.locator('#calcNav')).to_contain_text('我的收藏')
    expect(page.locator('#calcFavStrip')).to_contain_text('泵速')
    assert page.locator('#calcNav button').count() == 72
    page.reload(wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function("localStorage.getItem('wb_favs')==='pump'")
    expect(page.locator('#calcFavStar')).to_have_text('★')
    page.locator('#calcFavStar').click()
    page.wait_for_function("!localStorage.getItem('wb_favs')")
    expect(page.locator('#calcFavStar')).to_have_text('☆')

    page.locator('#calcFlowBar > summary').click()
    expect(page.locator('#calcFlowBar')).to_contain_text('涂布上机首件')
    page.locator('.calc-flow-name', has_text='涂布上机首件').click()
    expect(page.locator('#calcTitle')).to_contain_text('涂布量')
    page.locator('.calc-flow-chip', has_text='狭缝泵速').click()
    expect(page.locator('#calcTitle')).to_contain_text('狭缝')
    page.locator('.calc-flow-chip', has_text='干燥能力').click()
    expect(page.locator('#calcTitle')).to_contain_text('热负荷')
    page.locator('.calc-flow-chip', has_text='工艺窗口').click()
    expect(page.locator('#calcTitle')).to_contain_text('工艺窗口')
    page.locator('.calc-flow-name', has_text='热固化实验室→产线').click()
    expect(page.locator('#calcTitle')).to_contain_text('实验室')
    page.locator('.calc-flow-chip', has_text='卷材二次熟化').click()
    expect(page.locator('#calcTitle')).to_contain_text('二次熟化')
    page.locator('.calc-flow-name', has_text='UV 固化上机核对').click()
    expect(page.locator('#calcTitle')).to_contain_text('UV')
    page.locator('.calc-flow-chip', has_text='电晕处理').click()
    expect(page.locator('#calcTitle')).to_contain_text('电晕')
    page.locator('.calc-flow-name', has_text='卷材异常快速排查').click()
    expect(page.locator('#calcTitle')).to_contain_text('气膜')
    page.locator('.calc-flow-chip', has_text='张力与锥度').click()
    expect(page.locator('#calcTitle')).to_contain_text('张力')

    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    page.locator('#calcLockA').click()
    expect(page.locator('#calcAbPanel')).to_contain_text('方案 A vs 当前方案 B')
    page.locator('#calcField-speed').fill('30')
    page.locator('#calcField-speed').dispatch_event('input')
    page.wait_for_function('''() => {
      const row = [...document.querySelectorAll('#calcAbPanel .calc-ab-row')].find(r => (r.querySelector('.k')||{}).textContent==='泵转速 n');
      return row && row.querySelector('.delta') && row.querySelector('.delta').textContent !== '—' && row.querySelector('.delta').textContent !== '+0' && row.querySelector('.delta').textContent !== '0';
    }''')
    delta = page.evaluate('''() => {
      const row = [...document.querySelectorAll('#calcAbPanel .calc-ab-row')].find(r => (r.querySelector('.k')||{}).textContent==='泵转速 n');
      return {delta: row.querySelector('.delta').textContent, pct: row.querySelector('.pct').textContent, b: row.children[2].textContent};
    }''')
    now = page.evaluate('''() => {
      const row = [...document.querySelectorAll('#calcResult .result-row')].find(r => r.querySelector('.k').textContent==='泵转速 n');
      return Number(row.querySelector('.v').childNodes[0].textContent);
    }''')
    expect_delta = now - 111.1
    got = float(delta['delta'].replace('+', ''))
    assert abs(got - expect_delta) < 0.15, (delta, now, expect_delta)
    assert '%' in delta['pct']
    page.locator('#calcAbPanel button', has_text='还原方案 A 参数').click()
    expect(page.locator('#calcField-speed')).to_have_value('60')
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    page.locator('#calcField-speed').fill('45')
    page.locator('#calcField-speed').dispatch_event('input')
    page.locator('#calcAbPanel button', has_text='更新方案 A').click()
    page.locator('#calcAbPanel button', has_text='退出对比').click()
    expect(page.locator('#calcAbPanel')).to_be_hidden()

    page.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('21.6')
    page.locator('#calcLockA').click()
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcAbPanel')).to_be_hidden()
    page.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcAbPanel')).to_contain_text('方案 A vs 当前方案 B')

    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===805')
    expect(page.locator('#chemCount')).to_contain_text('805')
    page.locator('#chemQ').fill('碳酸二甲酯')
    expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
    no_overflow(page)
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            for width, height, theme in ((1440, 900, 'light'), (1440, 900, 'dark'), (390, 844, 'light'), (390, 844, 'dark')):
                exercise(browser, url, width, height, theme)
            browser.close()
    finally:
        server.shutdown()
    print('V17.4 收藏、工艺向导、A/B 对比与桌面/手机深浅色模式通过。')


if __name__ == '__main__':
    main()
