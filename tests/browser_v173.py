"""V17.3 calculator guides, recent tools and result summary. Synthetic data only."""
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
      const card = document.querySelector('#calcGuide');
      if (!dock || !card || dock.hidden || getComputedStyle(dock).display === 'none') return true;
      const a = card.getBoundingClientRect(), b = dock.getBoundingClientRect();
      return a.bottom <= b.top + 2 || a.top >= b.bottom;
    }''')


def exercise(browser, url, width, height, theme):
    ctx = browser.new_context(
        viewport=dict(width=width, height=height),
        has_touch=width <= 390,
        is_mobile=width <= 390,
        permissions=['clipboard-read', 'clipboard-write'],
    )
    page = ctx.new_page()
    page.set_default_timeout(25000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('coating_theme_mode', '%s')" % theme)
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.CALC_GUIDES')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    assert page.evaluate('Object.keys(CALC_GUIDES).length') == 72
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    expect(page.locator('#calcGuide')).to_be_visible()
    expect(page.locator('#calcGuide')).to_contain_text('适用场景')
    expect(page.locator('#calcGuide')).to_contain_text('填写要点与易错提醒')
    expect(page.locator('#calcGuide')).to_contain_text('结果怎么看')
    expect(page.locator('#calcGuide')).to_contain_text('适用边界与现场建议')
    expect(page.locator('.calc-guide-jump')).to_contain_text('查看使用说明')
    if width >= 1440:
        assert page.locator('#calcGuide').evaluate('el => el.open') is True
        page.locator('#calcGuide > summary').click()
        assert page.locator('#calcGuide').evaluate('el => el.open') is False
        page.locator('.calc-guide-jump').click()
        assert page.locator('#calcGuide').evaluate('el => el.open') is True
    else:
        assert page.locator('#calcGuide').evaluate('el => el.open') is False
        page.locator('.calc-guide-jump').click()
        assert page.locator('#calcGuide').evaluate('el => el.open') is True
        page.locator('#calcGuide > summary').click()
        assert page.locator('#calcGuide').evaluate('el => el.open') is False
    expect(page.locator('#calcCopySummary')).to_contain_text('复制结果摘要')
    page.locator('#calcCopySummary').click()
    summary = page.evaluate('CalcGuides.summaryText()')
    assert '111.1' in summary and '泵速' in summary
    no_overflow(page)

    page.goto(url + 'index.html?view=calc&calc=rollcure', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcForm')).to_contain_text('外径一半')
    expect(page.locator('#calcForm')).to_contain_text('网格点数')
    expect(page.locator('#calcForm')).to_contain_text('默认 41')
    page.locator('.calc-guide-jump').click()
    expect(page.locator('#calcGuide')).to_contain_text('半径')
    expect(page.locator('#calcGuide')).to_contain_text('外径的一半')
    expect(page.locator('#calcGuide')).to_contain_text('400')
    expect(page.locator('#calcGuide')).to_contain_text('网格点数')
    no_overflow(page)

    page.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded')
    unlock(page)
    expect(page.locator('#calcResult')).to_contain_text('21.6')
    page.goto(url + 'index.html?view=calc&calc=thermline', wait_until='domcontentloaded')
    unlock(page)
    page.goto(url + 'index.html?view=calc&calc=uvline', wait_until='domcontentloaded')
    unlock(page)
    page.goto(url + 'index.html?view=calc&calc=drying', wait_until='domcontentloaded')
    unlock(page)
    page.goto(url + 'index.html?view=calc&calc=cost', wait_until='domcontentloaded')
    unlock(page)
    recent = page.evaluate("localStorage.getItem('wb_recent')")
    ids = [x for x in (recent or '').split(',') if x]
    assert 1 <= len(ids) <= 6
    assert ids[0] == 'cost'
    assert 'drying' in ids and 'uvline' in ids
    expect(page.locator('#calcRecentStrip')).to_contain_text('最近使用')
    strip_n = page.locator('#calcRecentStrip button').count()
    assert 2 <= strip_n <= 5
    if width >= 1440:
        expect(page.locator('#calcNav')).to_contain_text('最近使用')
        nav_recent = page.evaluate('''() => {
          const nav = document.querySelector('#calcNav');
          const heads = [...nav.querySelectorAll('h4')];
          const h = heads.find(x => x.textContent === '最近使用');
          if (!h) return 0;
          let n = 0, el = h.nextElementSibling;
          while (el && el.tagName !== 'H4') { if (el.tagName === 'BUTTON') n++; el = el.nextElementSibling; }
          return n;
        }''')
        assert nav_recent == min(5, len(ids))
    no_overflow(page)

    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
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
    print('V17.3 使用说明、最近使用、结果摘要与窄屏深色模式通过。')


if __name__ == '__main__':
    main()
