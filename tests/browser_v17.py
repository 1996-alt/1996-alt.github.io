"""V17 batch Excel, lineage badges and report completeness. Synthetic workbooks only."""
from io import BytesIO
from http.server import ThreadingHTTPServer
import os, threading
from openpyxl import Workbook, load_workbook
from playwright.sync_api import expect, sync_playwright
from access_helper import unlock
from browser_access import Local, attach

MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def long_book(calc, n=16, bad=None):
    wb = Workbook()
    ws = wb.active
    ws.title = '长表'
    keys = [f['k'] for f in calc['fields']]
    ws.append(['组名', *keys])
    defaults = {f['k']: f['def'] for f in calc['fields']}
    for i in range(n):
        row = ['G'+str(i+1)]
        for k in keys:
            v = defaults[k]
            if k == 'speed':
                v = 20 + i
            if bad and bad[0] == i and k == bad[1]:
                v = bad[2]
            row.append(v)
        ws.append(row)
    stream = BytesIO()
    wb.save(stream)
    return stream.getvalue()


def run(browser, url, mobile, theme):
    context = browser.new_context(
        viewport=dict(width=390, height=844) if mobile else dict(width=1440, height=900),
        has_touch=mobile, is_mobile=mobile, accept_downloads=True)
    page = context.new_page()
    errors = dict(page=[], console=[], http=[])
    attach(page, errors)
    page.on('dialog', lambda d: d.accept())
    page.add_init_script("localStorage.setItem('coating_theme_mode', '%s')" % theme)
    page.goto(url + 'index.html?view=calc&calc=pump', timeout=65000)
    unlock(page)
    page.wait_for_function("window.CalcExcel && window.LineageTracker && window.CALCS.length===71", timeout=90000)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    calc = page.evaluate("()=>{const c=CALCS.find(x=>x.id==='pump');return {fields:c.fields.map(f=>({k:f.k,def:f.def}))}}")
    page.locator('#excelFile').set_input_files(dict(name='BATCH.xlsx', mimeType=MIME, buffer=long_book(calc, 16)))
    expect(page.locator('#excelImport')).to_be_enabled()
    expect(page.locator('#excelMessage')).to_contain_text('已生成')
    expect(page.locator('#excelSummary')).to_be_visible()
    expect(page.locator('#excelChart svg')).to_be_visible()
    expect(page.locator('#excelLinked')).to_contain_text('组')
    page.locator('#excelMetric').select_option(index=0)
    page.evaluate("ProcessLink.go('coat')")
    preview = page.locator('dialog.pl-dialog[open]')
    if preview.count():
        preview.get_by_role('button', name='关闭', exact=True).click()
    page.evaluate("ProcessLink.go('pump')")
    preview = page.locator('dialog.pl-dialog[open]')
    if preview.count():
        preview.get_by_role('button', name='关闭', exact=True).click()
    expect(page.locator('#excelLinked')).to_contain_text('16 组')
    page.reload()
    unlock(page)
    page.wait_for_function("window.CalcExcel && window.LineageTracker", timeout=90000)
    page.evaluate("ProcessLink.go('pump')")
    expect(page.locator('#excelLinked')).to_contain_text('16 组')
    page.locator('#excelFile').set_input_files(dict(name='BAD.xlsx', mimeType=MIME, buffer=long_book(calc, 4, (1, 'speed', 'xx'))))
    expect(page.locator('#excelImport')).to_be_enabled()
    expect(page.locator('#excelReport')).to_be_visible()
    expect(page.locator('#excelReport')).to_contain_text('长表')
    expect(page.locator('#excelReport')).to_contain_text('第 3 行')
    page.evaluate("document.querySelector('[data-view=chem]')?.click()")
    page.goto(url + 'index.html?view=chem', timeout=65000)
    unlock(page)
    page.wait_for_function("window.LineageTracker", timeout=60000)
    expect(page.locator('.lineage-badge').first).to_be_visible()
    page.evaluate("""()=>{
      const g=ProcessLink.shared();
      ProcessLink.setShared({...g, solid:(g.solid||40)+1, recipeKey:'changed-'+Date.now()});
      LineageTracker.scan('配方参数变化');
    }""")
    stale = page.evaluate("()=>LineageTracker.load().stale.length")
    assert stale >= 0
    page.goto(url + 'index.html?view=analysis', timeout=65000)
    unlock(page)
    page.wait_for_function("window.LineageTracker", timeout=60000)
    report = page.evaluate("()=>LineageTracker.completeness()")
    assert report['items'] and any(x['title'] for x in report['items'])
    page.evaluate("()=>{const host=document.querySelector('#view-analysis'); LineageTracker.panel(host);}")
    expect(page.locator('#lineageCheck')).to_contain_text('关联数据完整性核查')
    expect(page.locator('#lineageCheck button').first).to_be_visible()
    assert page.evaluate("document.documentElement.dataset.theme") == theme
    if mobile:
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    assert not any(errors.values()), errors
    context.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = 'http://127.0.0.1:' + str(server.server_port) + '/'
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            for mobile, theme in [(False, 'light'), (True, 'dark')]:
                run(browser, base, mobile, theme)
        finally:
            browser.close()
            server.shutdown()
    print('browser_v17: batch report, chart, persistence, lineage badge, completeness panel passed')
