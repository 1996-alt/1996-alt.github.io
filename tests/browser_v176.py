"""V17.6 full backup restore loop and device QA panel. Synthetic data only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, os, tempfile, threading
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


def open_admin(page, url):
    page.goto(url + 'index.html?view=admin', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.AppRuntime')
    page.evaluate('AppRuntime.refresh()')
    page.wait_for_selector('#appRuntimePanel')


def write_json(payload):
    handle = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf8')
    handle.write(payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False))
    handle.close()
    return handle.name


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
    page.wait_for_function('window.CALCS && CALCS.length===72')
    assert page.evaluate('APP_VERSION.v').endswith('public-17.14.0')
    expect(page.locator('#calcResult')).to_contain_text('111.1')

    open_admin(page, url)
    expect(page.locator('#appRuntimeImport')).to_contain_text('导入恢复全量备份（JSON）')
    expect(page.locator('#deviceQaPanel')).to_contain_text('真机五项验收清单')
    expect(page.locator('#deviceQaProgress')).to_have_text('0/5')
    page.locator('#deviceQaPanel > summary').click()
    expect(page.locator('#deviceQaList')).to_contain_text('选图 / 拍照')
    expect(page.locator('#deviceQaList')).to_contain_text('系统返回手势')
    assert page.locator('#deviceQaList .device-qa-go').count() == 5
    page.locator('[data-qa="photo"] button[data-state="pass"]').click()
    expect(page.locator('#deviceQaProgress')).to_have_text('1/5')
    page.locator('[data-qa="photo"] textarea').fill('相册预览正常')
    page.locator('[data-qa="photo"] textarea').dispatch_event('change')
    page.reload(wait_until='domcontentloaded')
    unlock(page)
    page.evaluate('AppRuntime.refresh()')
    page.locator('#deviceQaPanel > summary').click()
    expect(page.locator('#deviceQaProgress')).to_have_text('1/5')
    expect(page.locator('[data-qa="photo"] textarea')).to_have_value('相册预览正常')
    page.locator('#deviceQaCopy').click()
    report = page.evaluate('AppRuntime.qaReport()')
    assert '1/5' in report and '选图 / 拍照' in report and '通过' in report

    page.evaluate("localStorage.setItem('wb_favs','pump'); localStorage.setItem('v176_keep','old')")
    bad = write_json('{not-json')
    page.locator('#appRuntimeFile').set_input_files(bad)
    expect(page.locator('#appRuntimeStatus')).to_contain_text('原数据未改动')
    assert page.evaluate("localStorage.getItem('wb_favs')") == 'pump'
    assert page.evaluate("localStorage.getItem('v176_keep')") == 'old'

    merge = write_json({
        'app': 'coating-assistant-full-backup',
        'version': '2027.01.01-public-17.14.0',
        'exportedAt': '2026-12-31T01:02:03.000Z',
        'localStorage': {'wb_favs': 'coat', 'v176_new': 'merged'},
        'projects': []
    })
    page.locator('#appRuntimeFile').set_input_files(merge)
    expect(page.locator('#appRuntimePreview')).to_contain_text('2026-12-31T01:02:03.000Z')
    expect(page.locator('#appRuntimePreview')).to_contain_text('2027.01.01-public-17.14.0')
    page.locator('#appRuntimeMerge').click()
    page.wait_for_function("localStorage.getItem('v176_new')==='merged'")
    expect(page.locator('#appRuntimeStatus')).to_contain_text('已安全合并')
    assert page.evaluate("localStorage.getItem('wb_favs')") == 'pump'
    assert page.evaluate("localStorage.getItem('v176_new')") == 'merged'
    assert page.evaluate("localStorage.getItem('v176_keep')") == 'old'

    over = write_json({
        'app': 'coating-assistant-full-backup',
        'version': '2027.01.01-public-17.14.0',
        'exportedAt': '2026-12-31T04:05:06.000Z',
        'localStorage': {'wb_favs': 'drying', 'v176_new': 'overwritten'},
        'projects': []
    })
    page.locator('#appRuntimeFile').set_input_files(over)
    expect(page.locator('#appRuntimePreview')).to_contain_text('工程 0 个')
    page.locator('#appRuntimeOverwrite').click()
    page.wait_for_function("localStorage.getItem('wb_favs')==='drying'")
    expect(page.locator('#appRuntimeStatus')).to_contain_text('已覆盖还原')
    assert page.evaluate("localStorage.getItem('wb_favs')") == 'drying'
    assert page.evaluate("localStorage.getItem('v176_keep')") is None
    expect(page.locator('#appRuntimeRollback')).to_be_visible()
    page.locator('#appRuntimeRollback').click()
    expect(page.locator('#appRuntimeStatus')).to_contain_text('已撤销上次覆盖还原')
    assert page.evaluate("localStorage.getItem('wb_favs')") == 'pump'
    assert page.evaluate("localStorage.getItem('v176_keep')") == 'old'

    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===805')
    expect(page.locator('#chemCount')).to_contain_text('805')
    no_overflow(page)
    assert not errors, errors
    ctx.close()
    for path in (bad, merge, over):
        os.unlink(path)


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
    print('V17.6 全量恢复闭环、真机验收面板与桌面/手机深浅色模式通过。')


if __name__ == '__main__':
    main()
