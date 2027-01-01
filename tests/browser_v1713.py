"""V17.13 local materials, calc presets, PNG sheet export and backup keys. Synthetic data only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME as VER_NAME, TAG, CODE, MIN_CODE
from pathlib import Path
import json, os, tempfile, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])

NAME = 'V1713本机树脂'
CAS = '1713-01-3'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


def check_manifest():
    doc = json.loads(Path('app-update-manifest.json').read_text(encoding='utf8'))
    assert doc['versionCode'] == CODE
    assert doc['minNativeVersionCode'] == MIN_CODE
    assert doc['webVersion'] == WEB
    assert any(item['path'] == 'assets/field-kit.js' for item in doc['files'])
    # 安卓离线包清单是生成物，仓库里不带；已同步时一并核对，未同步时只提示跳过。
    bundled_path = Path('android-app/app/src/main/assets/www-manifest.json')
    if bundled_path.exists():
        bundled = json.loads(bundled_path.read_text(encoding='utf8'))
        assert bundled['versionCode'] == CODE
        assert bundled['minNativeVersionCode'] == MIN_CODE
    else:
        print('提示：未找到安卓离线包清单，跳过内置包核对（可先运行 node scripts/sync-android-assets.cjs）')


def open_page(page, url, view):
    page.goto(url + 'index.html?view=' + view, wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.CALCS && CALCS.length===72 && window.FieldKit && window.MaterialLibrary')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + VER_NAME)
    assert page.evaluate('typeof window.AuthGate') == 'undefined'
    assert page.evaluate('MaterialLibrary.rows.length') == 805


def fill_material(page):
    page.locator('#fieldKitAddBtn').click()
    expect(page.locator('#fieldKitMaterialDialog')).to_be_visible()
    page.locator('#fieldKit-name').fill(NAME)
    page.locator('#fieldKit-kind').select_option('树脂')
    page.locator('#fieldKit-grade').fill('现场小试厂家')
    page.locator('#fieldKit-cas').fill(CAS)
    page.locator('#fieldKit-solid').fill('42.5')
    page.locator('#fieldKit-rho').fill('1.12')
    page.locator('#fieldKit-visc').fill('850')
    page.locator('#fieldKit-note').fill('批次实测，密度为液体密度')
    page.locator('#fieldKitMaterialSave').click()
    expect(page.locator('#toast')).to_contain_text('已保存本机私有材料')


def main():
    check_manifest()
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            ctx = browser.new_context(viewport=dict(width=1280, height=900), accept_downloads=True)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('dialog', lambda d: d.accept())
            open_page(page, url, 'chem')
            expect(page.locator('#fieldKitAddBtn')).to_be_visible()
            fill_material(page)
            page.reload(wait_until='domcontentloaded')
            unlock(page)
            page.wait_for_function('window.FieldKit && FieldKit.customRows().length===1')
            page.locator('#chemQ').fill(NAME)
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            card = page.locator('.mat-item').first
            expect(card).to_contain_text(NAME)
            expect(card).to_contain_text('本机私有录入')
            expect(card).to_contain_text('仅保存在当前设备，绝不上传')
            expect(card.get_by_role('button', name='带入计算器')).to_be_visible()

            page.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.FieldKit && document.querySelector("#calcField-rho")')
            wet_before = page.locator('#calcField-wet').input_value()
            dry_before = page.locator('#calcField-dryRho').input_value()
            page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.locator('#chemQ').fill(NAME)
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            page.locator('.mat-item').first.get_by_role('button', name='带入计算器').click()
            expect(page.locator('#fieldKitImportDialog')).to_be_visible()
            page.locator('#fieldKitImportTool').select_option('coat')
            page.locator('#fieldKitImportConfirm').click()
            page.wait_for_function('document.querySelector("#calcField-rho") && document.querySelector("#calcField-rho").value==="1.12"')
            assert page.locator('#calcField-solid').input_value() == '42.5'
            assert page.locator('#calcField-wet').input_value() == wet_before
            assert page.locator('#calcField-dryRho').input_value() == dry_before
            expect(page.locator('#materialLink')).to_contain_text('本次更新字段')
            expect(page.locator('#materialLink')).to_contain_text('仍保留用户原值的字段')
            expect(page.locator('#materialLink')).to_contain_text('缺失物性未按 0 覆盖')

            page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.locator('#chemQ').fill(NAME)
            page.locator('.mat-item').first.get_by_role('button', name='编辑本机材料').click()
            page.locator('#fieldKit-visc').fill('910')
            page.locator('#fieldKitMaterialSave').click()
            expect(page.locator('#toast')).to_contain_text('已更新本机私有材料')
            stored = page.evaluate('JSON.parse(localStorage.getItem(FieldKit.MAT_STORE))[0].visc')
            assert stored == '910'

            page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_selector('#fieldKitPresetBtn')
            expect(page.locator('#calcResult')).to_contain_text('111.1')
            page.locator('#calcField-speed').fill('48')
            page.locator('#calcField-speed').dispatch_event('input')
            page.locator('#fieldKitPresetBtn').click()
            page.locator('#fieldKitPresetName').fill('常规 PET 涂布参数')
            page.locator('#fieldKitPresetSave').click()
            expect(page.locator('#toast')).to_contain_text('已保存工况预设')
            page.locator('#fieldKitPresetDialog').get_by_role('button', name='关闭').click()
            page.locator('#calcField-speed').fill('12')
            page.locator('#calcField-speed').dispatch_event('input')
            page.locator('#fieldKitPresetBtn').click()
            page.locator('#fieldKitPresetList').get_by_role('button', name='载入').first.click()
            page.wait_for_function('document.querySelector("#calcField-speed").value==="48"')
            expect(page.locator('#fieldKitPresetHint')).to_contain_text('常规 PET 涂布参数')
            expect(page.locator('#fieldKitPresetDialog')).to_have_count(0)
            page.locator('#fieldKitPresetBtn').click()
            page.locator('#fieldKitPresetList').get_by_role('button', name='删除').first.click()
            expect(page.locator('#fieldKitPresetList')).to_contain_text('暂无预设')
            page.locator('#fieldKitPresetDialog').get_by_role('button', name='关闭').click()

            page.locator('#calcExportPng').wait_for()
            with page.expect_download(timeout=15000) as download_info:
                page.locator('#calcExportPng').click()
            download = download_info.value
            assert download.suggested_filename.startswith('coating-calc-pump-')
            assert download.suggested_filename.endswith('.png')
            png = page.evaluate('FieldKit.lastPng()')
            assert png.startswith('data:image/png;base64,')
            assert len(png) > 200
            size = page.evaluate('''() => {
              const img = new Image();
              img.src = FieldKit.lastPng();
              return new Promise(resolve => {
                img.onload = () => resolve([img.naturalWidth, img.naturalHeight]);
                img.onerror = () => resolve([0, 0]);
              });
            }''')
            assert size[0] >= 1600 and size[1] >= 800, size

            page.evaluate("""() => {
              FieldKit.savePreset('厚涂压敏胶基线', 'calc');
            }""")
            backup = page.evaluate('AppRuntime.collectFullBackup()')
            assert 'coating.local.materials.v1713' in backup['localStorage']
            assert 'coating.calc.presets.v1713' in backup['localStorage']
            assert NAME in backup['localStorage']['coating.local.materials.v1713']
            handle = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf8')
            handle.write(json.dumps(backup, ensure_ascii=False))
            handle.close()
            page.evaluate("""() => {
              localStorage.removeItem(FieldKit.MAT_STORE);
              localStorage.removeItem(FieldKit.PRESET_STORE);
            }""")
            assert page.evaluate('FieldKit.customRows().length') == 0
            page.goto(url + 'index.html?view=admin', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.AppRuntime')
            page.evaluate('AppRuntime.refresh()')
            page.locator('#appRuntimeFile').set_input_files(handle.name)
            expect(page.locator('#appRuntimePreview')).to_contain_text('本机记录')
            page.locator('#appRuntimeMerge').click()
            page.wait_for_function('localStorage.getItem("coating.local.materials.v1713") && localStorage.getItem("coating.local.materials.v1713").includes("V1713本机树脂")')
            page.wait_for_function('localStorage.getItem("coating.calc.presets.v1713") && localStorage.getItem("coating.calc.presets.v1713").includes("厚涂压敏胶基线")')
            os.unlink(handle.name)

            page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.locator('#chemQ').fill(NAME)
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            page.locator('.mat-item').first.get_by_role('button', name='删除本机材料').click()
            expect(page.locator('#chemCount')).to_contain_text('匹配 0 条')

            page.goto(url + 'index.html?view=calc&calc=slotwetpump', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            expect(page.locator('#calcResult')).to_contain_text('75.00')
            assert page.evaluate('MaterialLibrary.rows.length') == 805
            assert not errors, errors

            mobile = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
            mpage = mobile.new_page()
            mpage.on('pageerror', lambda e: errors.append(str(e)))
            open_page(mpage, url, 'chem')
            expect(mpage.locator('#fieldKitAddBtn')).to_be_visible()
            assert mpage.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            mpage.goto(url + 'index.html?view=calc&calc=coat', wait_until='domcontentloaded', timeout=70000)
            unlock(mpage)
            mpage.wait_for_selector('#fieldKitPresetBtn')
            mpage.wait_for_selector('#calcExportPng')
            assert mpage.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            mobile.close()
            ctx.close()
            browser.close()
    finally:
        server.shutdown()
    print(TAG + ' 本机材料录入带入、工况预设、计算单 PNG 与全量备份通过。')


if __name__ == '__main__':
    main()
