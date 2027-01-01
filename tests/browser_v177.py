"""V17.7 OTA banner, version card, mock native bridge and PWA check. Synthetic data only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from pathlib import Path
import json, os, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])


class Quiet(SimpleHTTPRequestHandler):
    serve_newer = False

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/app-update-manifest.json' and self.serve_newer:
            doc = json.loads(Path('app-update-manifest.json').read_text(encoding='utf8'))
            doc['webVersion'] = '2027.01.01-public-99.0.0'
            doc['versionCode'] = 990000
            doc['changelog'] = ['网页端发现新版本测试']
            body = json.dumps(doc, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


BRIDGE = '''
window.__otaMock = { source: 'bundled', applied: false, rolled: false, native: false };
window.CoatingAndroidBridge = {
  getRuntimeInfo(){ return JSON.stringify({appVersion:'17.7.0', versionCode:170700, apiLevel:36, bridgeVersion:3}); },
  getAppVersionInfo(){
    const ota = window.__otaMock.source === 'ota';
    return JSON.stringify({
      appVersionName: '17.7.0',
      appVersionCode: 170700,
      bundledWebVersion: '2026.12.31-public-17.7.0',
      bundledVersionCode: 170700,
      activeWebVersion: ota ? '2027.01.01-public-99.0.0' : 'CURRENT_WEB',
      activeVersionCode: ota ? 990000 : CURRENT_CODE,
      activeSource: ota ? 'ota' : 'bundled',
      canRollback: ota,
      manifestUrl: 'https://1996-alt.github.io/app-update-manifest.json'
    });
  },
  checkUpdateUrl(){ return 'https://1996-alt.github.io/version.json'; },
  handleBackGesture(){ return true; },
  handleBack(){ return false; },
  checkAppUpdate(){ return JSON.stringify({currentVersionCode:170700, androidVersionCode:170700, androidVersionName:'17.7.0', updateAvailable:false}); },
  applyWebUpdate(){ return false; },
  openApkUpdate(){ return true; },
  checkForUpdate(){
    const native = !!window.__otaMock.native;
    setTimeout(() => {
      window.__onCoatingUpdateEvent(JSON.stringify({
        type: 'checked',
        updateAvailable: !native,
        hasNativeUpdate: native,
        webVersion: native ? 'CURRENT_WEB' : '2027.01.01-public-99.0.0',
        versionCode: native ? CURRENT_CODE : 990000,
        minNativeVersionCode: native ? CURRENT_CODE : 170700,
        fileCount: 12,
        totalBytes: 34567,
        changelog: ['APP 内热更新测试', 'SHA-256 校验测试'],
        apkUrl: 'https://github.com/1996-alt/1996-alt.github.io/actions/workflows/android-build.yml',
        activeSource: window.__otaMock.source
      }));
    }, 20);
  },
  downloadAndApplyUpdate(){
    const emit = window.__onCoatingUpdateEvent;
    emit(JSON.stringify({type:'checking'}));
    emit(JSON.stringify({type:'downloading', done:1, total:2, downloadedCount:1, reusedCount:0, percent:50, currentFile:'index.html'}));
    emit(JSON.stringify({type:'downloading', done:2, total:2, downloadedCount:1, reusedCount:1, percent:100, currentFile:'sw.js'}));
    emit(JSON.stringify({type:'verifying', total:2}));
    window.__otaMock.source = 'ota';
    window.__otaMock.applied = true;
    emit(JSON.stringify({type:'applied', webVersion:'CURRENT_WEB', versionCode:CURRENT_CODE, downloadedCount:1, reusedCount:1, fileCount:2}));
  },
  rollbackOtaUpdate(){
    window.__otaMock.source = 'bundled';
    window.__otaMock.rolled = true;
    return true;
  }
};
'''.replace("'CURRENT_WEB'", "'" + WEB + "'").replace('CURRENT_CODE', str(CODE))


def open_admin(page, url):
    page.goto(url + 'index.html?view=admin', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.OtaUpdateUi')
    page.evaluate('OtaUpdateUi.paint()')
    page.wait_for_selector('#otaUpdateCard')


def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')


def exercise_web(browser, url, width, height):
    ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=width <= 390, is_mobile=width <= 390)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    open_admin(page, url)
    expect(page.locator('#otaUpdateHeading')).to_have_text('版本与在线更新')
    expect(page.locator('#otaCheckBtn')).to_have_text('检查更新')
    page.locator('#otaCheckBtn').click()
    expect(page.locator('#otaUpdateStatus')).to_contain_text('已是最新版本', timeout=15000)
    Quiet.serve_newer = True
    page.locator('#otaCheckBtn').click()
    expect(page.locator('#otaUpdateStatus')).to_contain_text('发现新版本', timeout=15000)
    expect(page.locator('#otaChangelog')).to_contain_text('网页端发现新版本测试')
    expect(page.locator('#otaReloadBtn')).to_be_visible()
    Quiet.serve_newer = False
    no_overflow(page)
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    assert page.evaluate("CALCS.find(c=>c.id==='pump').calc(Object.fromEntries(CALCS.find(c=>c.id==='pump').fields.map(f=>[f.k,f.def]))).rows.find(r=>r.k==='泵转速 n').v") == '111.1'
    assert not errors, errors
    ctx.close()


def exercise_native(browser, url):
    ctx = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(BRIDGE)
    open_admin(page, url)
    expect(page.locator('#otaSourceTag')).to_have_text('内置离线包')
    page.wait_for_selector('#otaUpdateBanner:not([hidden])', timeout=8000)
    expect(page.locator('#otaUpdateBannerText')).to_contain_text('发现新版本 V99.0.0')
    expect(page.locator('#otaBannerApply')).to_have_text('立即更新')
    expect(page.locator('#otaBannerLater')).to_have_text('稍后')
    page.locator('#otaBannerLater').click()
    expect(page.locator('#otaUpdateBanner')).to_be_hidden()
    page.locator('#otaCheckBtn').click()
    expect(page.locator('#otaChangelog')).to_contain_text('APP 内热更新测试', timeout=8000)
    expect(page.locator('#otaApplyBtn')).to_be_visible()
    page.locator('#otaApplyBtn').click()
    expect(page.locator('#otaProgressText')).to_contain_text('本地复用', timeout=8000)
    expect(page.locator('#otaUpdateStatus')).to_contain_text('更新已应用', timeout=8000)
    page.evaluate('OtaUpdateUi.paint()')
    expect(page.locator('#otaSourceTag')).to_have_text('在线热更新包')
    expect(page.locator('#otaRollbackBtn')).to_be_visible()
    page.locator('#otaRollbackBtn').click()
    assert page.evaluate('window.__otaMock.rolled') is True
    page.evaluate("window.__otaMock.native = true; window.__otaMock.source = 'bundled'")
    page.locator('#otaCheckBtn').click()
    expect(page.locator('#otaNativeHint')).to_contain_text('升级安装包', timeout=8000)
    expect(page.locator('#otaApkLink')).to_be_visible()
    expect(page.locator('#otaApkLink')).to_contain_text('前往下载新版 APK')
    no_overflow(page)
    assert not errors, errors
    ctx.close()


def main():
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            exercise_web(browser, url, 1440, 900)
            exercise_web(browser, url, 390, 844)
            exercise_native(browser, url)
            browser.close()
    finally:
        server.shutdown()
        Quiet.serve_newer = False
    print('V17.7.0 网页检查更新、模拟原生热更新横幅/进度/回退与壳升级提示通过。')


if __name__ == '__main__':
    main()
