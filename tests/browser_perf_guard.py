"""首屏性能守卫：锁定 4x CPU 节流下的冷启动耗时与脚本规模，防止后续扩充把首屏拖慢。"""
from http.server import ThreadingHTTPServer
from pathlib import Path
import os, threading, time
from playwright.sync_api import sync_playwright
from access_helper import unlock
from browser_access import Local, attach

os.chdir(Path(__file__).resolve().parents[1])
LIMITS = dict(dcl=5000, load=9000, ready=10000, scripts=110)


def run(browser, url):
    ctx = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page = ctx.new_page()
    errors = dict(page=[], console=[], http=[])
    attach(page, errors)
    session = ctx.new_cdp_session(page)
    session.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    t0 = time.perf_counter()
    page.goto(url + 'index.html', wait_until='domcontentloaded', timeout=90000)
    dcl = (time.perf_counter() - t0) * 1000
    page.wait_for_load_state('load', timeout=90000)
    load = (time.perf_counter() - t0) * 1000
    page.wait_for_function("document.querySelectorAll('#kbList > *').length > 0", timeout=60000)
    ready = (time.perf_counter() - t0) * 1000
    scripts = page.evaluate("performance.getEntriesByType('resource').filter(x=>x.initiatorType==='script').length")
    unlock(page)
    assert not errors['page'] and not errors['console'] and not errors['http'], errors
    ctx.close()
    return dict(dcl=round(dcl), load=round(load), ready=round(ready), scripts=scripts)


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = 'http://127.0.0.1:' + str(server.server_port) + '/'
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
        try:
            data = run(browser, url)
        finally:
            browser.close()
            server.shutdown()
    for k, v in data.items():
        assert v <= LIMITS[k], f'{k}={v} 超过守卫上限 {LIMITS[k]}'
    print('browser_perf_guard:', data, 'limits:', LIMITS)
