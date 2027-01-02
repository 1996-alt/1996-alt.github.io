"""V17.5 runtime self-check, safe-area, shortcuts, desktop/mobile themes. Synthetic data only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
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


BRIDGE = '''
window.CoatingAndroidBridge = {
  getRuntimeInfo(){ return JSON.stringify({appVersion:'17.7.0', versionCode:170700, apiLevel:36, bridgeVersion:2}); },
  checkUpdateUrl(){ return 'https://1996-alt.github.io/version.json'; },
  handleBackGesture(){ return true; },
  handleBack(){ return false; },
  readAttachment(){ return null; },
  writeAttachment(){},
  deleteAttachment(){},
  listAttachments(){ return '[]'; },
  quota(){ return JSON.stringify({usage:2048, quota:1048576, free:1046528}); },
  pickImage(){ return null; },
  exportFile(){ return true; },
  shareFile(){},
  importFile(){ return null; },
  requestPermission(){ return true; },
  checkAppUpdate(){ return JSON.stringify({currentVersionCode:170700, androidVersionCode:170700, androidVersionName:'17.7.0', updateAvailable:false}); },
  applyWebUpdate(){ return false; },
  openApkUpdate(){ return false; }
};
'''


def no_overflow(page):
    # 运行环境面板在 requestIdleCallback（最长约 1.8 秒）里创建，先等它落地再量宽度，避免偶发竞态。
    page.wait_for_function("!!document.querySelector('#appRuntimePanel')", timeout=5000)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    assert page.evaluate('''() => {
      const dock = document.querySelector('#pwaDock');
      const panel = document.querySelector('#appRuntimePanel');
      if (!panel) return false;
      const box = panel.getBoundingClientRect();
      if (box.width > innerWidth + 1) return false;
      if (!dock || dock.hidden || getComputedStyle(dock).display === 'none') return true;
      return true;
    }''')


def open_admin(page, url):
    page.goto(url + 'index.html?view=admin', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.AppRuntime')
    page.evaluate('AppRuntime.refresh()')
    page.wait_for_selector('#appRuntimePanel')
    page.wait_for_function("document.querySelector('#appRuntimeCaps tbody') && document.querySelector('#appRuntimeCaps tbody').children.length===5")


def exercise(browser, url, width, height, theme, native=False):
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
    if native:
        page.add_init_script(BRIDGE)
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    assert 'viewport-fit=cover' in page.evaluate("document.querySelector('meta[name=viewport]').content")
    manifest = page.evaluate("fetch('manifest.webmanifest').then(r=>r.json())")
    assert manifest['display'] == 'standalone'
    assert [s['name'] for s in manifest['shortcuts']] == ['计算工具', '材料库', '新建任务']

    open_admin(page, url)
    expect(page.locator('#appRuntimeHeading')).to_contain_text('APP 运行环境与存储自检')
    kind = page.locator('#appRuntimeGrid strong').first.inner_text()
    if native:
        assert kind == 'Android 原生 APP', kind
        states = page.locator('#appRuntimeCaps td:last-child').all_inner_texts()
        assert states == ['原生已就绪'] * 5, states
        expect(page.locator('#appRuntimeGrid')).to_contain_text('170700')
    else:
        assert kind in ('普通浏览器', '独立 PWA'), kind
        states = page.locator('#appRuntimeCaps td:last-child').all_inner_texts()
        assert states == ['网页自动降级'] * 5, states
    expect(page.locator('#appRuntimePanel')).to_contain_text('浏览器存储')
    expect(page.locator('#appRuntimeBackup')).to_contain_text('一键导出全量工程备份（JSON）')
    expect(page.locator('#appRuntimeUpdate')).to_contain_text('立即检查版本更新')
    no_overflow(page)

    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded')
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===817')
    expect(page.locator('#chemCount')).to_contain_text('817')
    no_overflow(page)
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            for width, height, theme in ((1440, 900, 'light'), (1440, 900, 'dark'), (390, 844, 'light'), (390, 844, 'dark')):
                exercise(browser, url, width, height, theme, native=False)
            exercise(browser, url, 390, 844, 'light', native=True)
            exercise(browser, url, 1440, 900, 'dark', native=True)
            browser.close()
    finally:
        server.shutdown()
    print('V17.5 运行环境自检、安全区、快捷方式与桌面/手机深浅色模式通过。')


if __name__ == '__main__':
    main()
