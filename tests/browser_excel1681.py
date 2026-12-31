"""Run python tests/browser_excel1681.py with Playwright and openpyxl. Only synthetic workbooks."""
from datetime import date
from http.server import ThreadingHTTPServer
from io import BytesIO
import math
import os
import threading
import time

from openpyxl import load_workbook
from playwright.sync_api import expect, sync_playwright

from access_helper import unlock
from browser_access import Local, attach


MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def sheet(blob):
    return load_workbook(BytesIO(blob)).worksheets[0]


def fields(ws):
    return {row[6].value: row for row in ws.iter_rows(min_row=4, max_col=7) if row[6].value}


def edit(blob, *groups):
    """Rewrite the browser download with an independent xlsx writer and compressed XML."""
    ws = sheet(blob)
    keys = fields(ws)
    for col, group in enumerate(groups, start=2):
        for k, v in group.items():
            cell = keys[k][col]
            if isinstance(v, tuple):
                cell.value, cell.number_format = v
            else:
                cell.value = v
    stream = BytesIO()
    ws.parent.save(stream)
    return stream.getvalue()


def same(a, b):
    if a == b or str(a) == str(b):
        return True
    try:
        return math.isclose(float(a), float(b), rel_tol=1e-10, abs_tol=1e-12)
    except (ValueError, TypeError):
        return False


def check_result(ws, label, unit, *values):
    candidates = [r for r in ws.values if r[0] == label and (r[1] or '') == unit]
    assert any(all(same(row[i], v) for i, v in enumerate(values, 2))
               and (len(row) <= len(values)+2 or row[len(values)+2] in (None, ''))
               for row in candidates), (label, unit, values, candidates)


class Calculator:
    def __init__(self, browser, url, mobile):
        self.mobile = mobile
        self.context = browser.new_context(
            viewport=dict(width=390, height=844) if mobile else dict(width=1440, height=900),
            has_touch=mobile, is_mobile=mobile, accept_downloads=True)
        p = self.p = self.context.new_page()
        p.set_default_timeout(9000)
        self.loc = p.locator
        self.errors = dict(page=[], console=[], http=[])
        attach(p, self.errors)
        p.on('dialog', lambda d: d.accept())
        p.add_init_script("localStorage.setItem('coating_theme_mode', '%s')" % ('dark' if mobile else 'light'))
        p.goto(url, timeout=65000)
        unlock(p)
        p.wait_for_function("AppUpdater.state().ready", timeout=90000)
        self.start = p.evaluate("ProcessLink.shared()")
        self.requests = []
        self.context.on('request', lambda r: self.requests.append((r.method, r.url)))
        if mobile:
            self.context.set_offline(True)
            p.reload()
            p.wait_for_function("window.AccessGate?.unlocked && !!window.ProcessLink && !navigator.onLine")

    def close(self):
        assert not any(self.errors.values()), self.errors
        assert all((method == 'GET' or 'coating-passcode.apps.grok.bot' in url) and not url.endswith('.xlsx') for method, url in self.requests), self.requests
        assert self.p.evaluate("ProcessLink.shared()") == self.start
        self.context.close()

    def open(self, tool):
        self.p.evaluate("key=>ProcessLink.go(key)", tool)
        # Dismiss only the global-parameter preview, without applying its proposed data.
        preview = self.loc('dialog.pl-dialog[open]')
        if preview.count():
            preview.get_by_role('button', name='关闭', exact=True).click()
        expect(self.loc('#calcTitle')).to_have_text(self.p.evaluate("k=>CALCS.find(c=>c.id===k).name", tool))
        panel = self.loc('#calcIo .excel-sheet')
        expect(panel).to_be_visible()
        expect(self.loc('#excelBlank')).to_be_visible()
        expect(self.loc('#excelFilled')).to_be_visible()
        if self.mobile:
            assert self.p.evaluate('document.documentElement.scrollWidth <= innerWidth')

    def download(self, button):
        # Headless Chromium can drop the download event from expect_download after repeated exports.
        bag = []
        grab = bag.append
        self.p.on('download', grab)
        try:
            control = self.loc(button)
            control.tap() if self.mobile else control.click()
            deadline = time.time() + 30
            while not bag and time.time() < deadline:
                self.p.wait_for_timeout(50)
            assert bag, '未收到下载 · ' + (self.loc('#excelMessage').inner_text() if self.loc('#excelMessage').count() else button)
            item = bag[0]
            assert item.suggested_filename.lower().endswith('.xlsx'), item.suggested_filename
            blob = item.path().read_bytes()
            item.delete()
            assert blob.startswith(b'PK')
            return blob
        finally:
            self.p.remove_listener('download', grab)

    def form(self):
        return self.p.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('#calcForm [data-key]')]
          .filter(e=>!e.closest('.field').classList.contains('hidden'))
          .map(e=>[e.dataset.key,e.type==='number'&&e.value!=='' ? Number(e.value) : e.value]))""")

    def results(self):
        return self.p.evaluate("""()=>[...document.querySelectorAll('#calcResult .result-grid .result-row')].map(r=>
          [r.querySelector('.k').textContent, r.querySelector('.u')?.textContent || '',
           r.querySelector('.v').firstChild.textContent])""")

    def upload(self, blob, valid=True):
        msg = self.loc('#excelMessage')
        previous = (self.form(), self.results()) if not valid else None
        # Each change event disables the import control synchronously until validation completes.
        self.loc('#excelFile').set_input_files(dict(name='TEST-INPUT.xlsx', mimeType=MIME, buffer=blob))
        expect(self.loc('#excelImport')).to_be_enabled()
        expect(msg).to_contain_text('已生成' if valid else '未导入')
        if not valid:
            assert previous == (self.form(), self.results()), msg.inner_text()
        else:
            assert self.results(), msg.inner_text()
        assert self.p.evaluate("ProcessLink.shared()") == self.start


def round_trip(app):
    tools = app.p.evaluate("CALCS.map(c=>({id:c.id,keys:c.fields.map(f=>f.k),legacy:!!c.io}))")
    assert len(tools) == len({t['id'] for t in tools}) == 72
    assert {t['id'] for t in tools if t['legacy']} == {'glue', 'glueuse', 'oven'}
    total = 0
    for t in tools:
        key = t['id']
        try:
            app.open(key)
            if t['legacy']:
                bar = app.loc('#calcIo .calc-io-bar')
                for label in ('导入 Excel 文件', '从剪贴板导入', '粘贴导入', '导出 Excel'):
                    expect(bar.get_by_role('button', name=label, exact=True)).to_have_count(1)
            before, rows = app.form(), app.results()
            assert rows, app.loc('#calcResult').inner_text()
            blob = app.download('#excelFilled')
            table = fields(sheet(blob))
            assert set(t['keys']) == set(table), (set(t['keys']) ^ set(table))
            app.upload(blob)
            expect(app.loc('#excelGroup')).to_be_hidden()
            assert before == app.form(), (before, app.form())
            assert rows == app.results()
            exported = sheet(app.download('#excelResults'))
            lines = list(exported.values)
            head = next(i for i, line in enumerate(lines) if line and line[0] == '结果项目')
            assert lines[head + 1 + len(rows)][0] == '输入参数'
            for i, (label, unit, value) in enumerate(rows, start=head + 1):
                line = lines[i]
                assert line[0] == label and (line[1] or '') == unit and same(line[2], value), (i, line, label, unit, value)
                assert all(x is None for x in line[3:])
            flat = '\n'.join('|'.join('' if x is None else str(x) for x in line) for line in lines[:head])
            for need in ('导出时间', 'UTC+8', '站点版本号', '当前工程名', '工程 ID', '来源配方/材料版本', '导入源文件名', '是否中途取消'):
                assert need in flat, need
            assert any(line[0] == '计算式' and line[2] for line in lines)
            assert any(line[0] == '备注' and line[2] for line in lines)
            if t['legacy']:
                assert any(line[0] == '示例提示' for line in lines)
                legacy_bag = []
                grab_legacy = legacy_bag.append
                app.p.on('download', grab_legacy)
                try:
                    bar.get_by_role('button', name='导出 Excel', exact=True).click()
                    deadline = time.time() + 30
                    while not legacy_bag and time.time() < deadline:
                        app.p.wait_for_timeout(50)
                    assert legacy_bag, '未收到旧版导出'
                    legacy = legacy_bag[0].path().read_bytes()
                    legacy_bag[0].delete()
                finally:
                    app.p.remove_listener('download', grab_legacy)
                assert sheet(legacy).max_row > 1
                app.loc('#calcIo > input[type=file]').set_input_files(
                    dict(name='TEST-LEGACY.xlsx', mimeType=MIME, buffer=legacy))
                expect(app.loc('#ioMsg')).to_contain_text('已导入')
            total += len(rows)
        except Exception as exc:
            raise AssertionError(f'{key} round trip: {exc}') from exc
    print('Desktop round trips:', len(tools), 'calculators,', total, 'output rows, 3 legacy toolbars')


def mobile_examples(app):
    app.open('pump')
    original = app.form()
    assert ['泵转速 n', 'rpm', '111.1'] in app.results()
    blank = app.download('#excelBlank')
    params = fields(sheet(blank))
    pump = dict(width=1200, speed=25, coat=21.6, rho=1.08, solid=(.4, '0.0%'), waste='20%', disp=10, eff=90)
    assert params['width'][0].row == 4 and params['width'][1].value == 'mm'
    assert set(params) == set(pump)
    for r in params.values():
        assert r[0].value and r[5].value and all(c.value in ('', None) for c in r[2:5])
    second = dict(pump, speed=40, solid=40, waste=0, eff=(.9, '0%'))
    data = edit(blank, pump, second)
    app.upload(data)
    assert app.form()['solid'] == 40 and app.form()['waste'] == 20
    assert ['泵转速 n', 'rpm', '200.0'] in app.results()
    group = app.loc('#excelGroup')
    expect(group).to_be_visible()
    expect(group.locator('option')).to_have_count(2)
    for selected, speed in [('1', 40), ('0', 25), ('1', 40)]:
        group.select_option(selected)
        assert app.form()['speed'] == speed
    out = sheet(app.download('#excelResults'))
    check_result(out, '涂布幅宽 W', 'mm', 1200, 1200)
    check_result(out, '线速度 V', 'm/min', 25, 40)
    check_result(out, '所需湿膜厚度', 'µm', 50, 50)
    check_result(out, '供液流量 Q', 'L/min', 1.8, 2.4)
    check_result(out, '泵转速 n', 'rpm', 200, 266.7)
    app.loc('#excelUndo').tap()
    assert app.form() == original
    expect(group).to_be_hidden()
    app.upload(data)
    group.select_option('1')
    app.loc('#calcField-speed').fill('50')
    expect(group).to_be_hidden()
    expect(app.loc('#excelMessage')).to_contain_text('已切换为当前参数')
    app.loc('#calcField-speed').blur()
    changed = sheet(app.download('#excelResults'))
    check_result(changed, '线速度 V', 'm/min', 50)
    check_result(changed, '泵转速 n', 'rpm', 333.3)
    # The first group is valid. A bad second group must invalidate the whole import.
    for wrong in (dict(width='=600*2'), dict(speed=None), dict(solid=110), dict(speed=date(2025, 1, 1))):
        app.upload(edit(data, {}, wrong), False)
    app.upload(blank, False)
    app.upload(b'invalid workbook', False)
    for ref, value in [('B4', 'm'), ('G4', 'speed'), ('H4', 88)]:
        ws = sheet(data)
        ws[ref] = value
        stream = BytesIO()
        ws.parent.save(stream)
        app.upload(stream.getvalue(), False)
    assert app.form()['speed'] == 50
    check_result(sheet(app.download('#excelResults')), '泵转速 n', 'rpm', 333.3)
    app.open('anilox')
    app.upload(data, False)
    blank = app.download('#excelBlank')
    first = dict(mode='用网穴容积 cm³/m²', vol=10, line=180, transfer='60%', rho=1.08, solid=40)
    second = dict(mode='bcm', bcm=8, line=200, transfer=(.5, '0%'), rho=1.1, solid=30)
    app.upload(edit(blank, first, second))
    assert app.form()['mode'] == 'vol' and 'bcm' not in app.form()
    group.select_option('1')
    assert app.form()['mode'] == 'bcm' and 'vol' not in app.form()
    out = sheet(app.download('#excelResults'))
    check_result(out, '湿膜厚度', 'µm', 6, 6.2)
    check_result(out, '干涂布量', 'g/m²', 2.59, 2.05)
    app.upload(edit(blank, first, second, dict(first, vol=20)))
    group.select_option('2')
    assert app.form()['vol'] == 20
    check_result(sheet(app.download('#excelResults')), '湿膜厚度', 'µm', 6, 6.2, 12)
    assert app.p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    app.open('pvc')
    app.loc('#calcField-rows').select_option('2')
    assert app.results()
    app.upload(app.download('#excelFilled'))
    check_result(sheet(app.download('#calcResult .excel-save')), '颜填料体积', 'L', 0.65)
    app.open('tack')
    app.loc('#calcField-pkg').select_option('bag')
    assert app.results()
    app.upload(app.download('#excelFilled'))
    check_result(sheet(app.download('#excelResults')), '折合袋数', '袋', 0.05)
    print('Offline mobile: real xlsx editing, percentages, grouped inputs, undo, invalidation, atomic rejection passed')


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = 'http://127.0.0.1:' + str(server.server_port) + '/'
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            for mobile, run in [(True, mobile_examples), (False, round_trip)]:
                app = Calculator(browser, base, mobile)
                run(app)
                app.close()
        finally:
            browser.close()
            server.shutdown()
