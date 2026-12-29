"""V17.1 mobile field shortcuts, tables, photos, Excel, undo and drafts. Synthetic data only."""
from io import BytesIO
from http.server import ThreadingHTTPServer
from pathlib import Path
import os, threading
from openpyxl import Workbook
from playwright.sync_api import expect, sync_playwright
from access_helper import unlock
from browser_access import Local, attach

os.chdir(Path(__file__).resolve().parents[1])
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def workbook(calc, n=4, bad=None):
    wb = Workbook()
    ws = wb.active
    ws.title = '长表'
    keys = [f['k'] for f in calc['fields']]
    ws.append(['组名', *keys])
    defaults = {f['k']: f['def'] for f in calc['fields']}
    for i in range(n):
        row = ['G' + str(i + 1)]
        for k in keys:
            v = defaults[k]
            if bad and bad[0] == i and k == bad[1]:
                v = bad[2]
            row.append(v)
        ws.append(row)
    stream = BytesIO()
    wb.save(stream)
    return stream.getvalue()


def overlap(page, a, b):
    return page.evaluate("""([sa,sb])=>{
      const A=document.querySelector(sa), B=document.querySelector(sb);
      if(!A||!B||A.hidden||B.hidden) return false;
      const x=A.getBoundingClientRect(), y=B.getBoundingClientRect();
      return !(x.bottom<=y.top||x.top>=y.bottom||x.right<=y.left||x.left>=y.right);
    }""", [a, b])


def run(browser, url, theme):
    context = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = dict(page=[], console=[], http=[])
    attach(page, errors)
    page.on('dialog', lambda d: d.accept())
    page.add_init_script("localStorage.setItem('coating_theme_mode', '%s')" % theme)
    page.goto(url + 'index.html?view=calc&calc=pump', timeout=65000)
    unlock(page)
    page.wait_for_function("window.FieldUndo && window.FieldDraft && window.CALCS.length===71", timeout=90000)
    expect(page.locator('#calcResult')).to_contain_text('111.1')
    expect(page.locator('#fieldShortcuts')).to_be_visible()
    expect(page.locator('#pwaDock')).to_be_visible()
    assert page.locator('#fieldShortcuts button').count() == 6
    assert not overlap(page, '#fieldShortcuts', '#pwaDock')
    page.locator('#fieldShortcuts [data-field=scan]').click()
    expect(page.locator('#view-chem')).to_be_visible()
    page.locator('#fieldShortcuts [data-field=calc]').click()
    page.wait_for_function("document.body.dataset.view==='calc'")
    expect(page.locator('#calcResult')).to_contain_text('111.1')

    page.evaluate("document.querySelector('#sideNav [data-key=chem]').click()")
    page.wait_for_selector('#view-chem.view.active, #view-chem')
    page.wait_for_timeout(500)
    toggle = page.locator('#view-chem .field-table-toggle').first
    if not toggle.count():
        page.evaluate("""()=>{
          const host=document.querySelector('#chemPanel')||document.querySelector('#view-chem');
          const table=document.createElement('table');
          table.innerHTML='<thead><tr><th>名称</th><th>CAS</th><th>用途</th><th>来源</th></tr></thead><tbody><tr><td>示例溶剂</td><td>000-00-0</td><td>公开资料</td><td>手册</td></tr></tbody>';
          host.append(table);
        }""")
        page.wait_for_timeout(300)
        toggle = page.locator('#view-chem .field-table-toggle').first
    expect(toggle).to_be_visible()
    toggle.click()
    expect(page.locator('#view-chem .field-table-cards').first).to_be_visible()
    toggle.click()

    page.evaluate("""()=>{
      const d=document.createElement('dialog');
      d.className='pl-dialog field-dialog';
      d.innerHTML='<header><h2>现场照片</h2><button type="button">关闭</button></header><img alt="现场照片" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">';
      document.body.append(d); d.showModal();
      d.querySelector('button').onclick=()=>d.close();
    }""")
    page.wait_for_selector('dialog.field-photo-preview[open]')
    expect(page.locator('.field-photo-close')).to_be_visible()
    expect(page.locator('.field-photo-meta')).to_contain_text('现场照片')
    page.locator('.field-photo-close').click()

    page.goto(url + 'index.html?view=calc&calc=pump', timeout=65000)
    unlock(page)
    page.wait_for_function("window.CalcExcel && window.FieldUndo", timeout=90000)
    calc = page.evaluate("()=>{const c=CALCS.find(x=>x.id==='pump');return {fields:c.fields.map(f=>({k:f.k,def:f.def}))}}")
    page.locator('#excelFile').set_input_files(dict(name='BAD.xlsx', mimeType=MIME, buffer=workbook(calc, 4, (1, calc['fields'][0]['k'], 'xx'))))
    expect(page.locator('#excelReport')).to_be_visible()
    expect(page.locator('#excelReport')).to_contain_text('校验')
    assert page.evaluate("document.querySelector('#excelReport').scrollWidth <= innerWidth + 24")
    box = page.locator('#excelImport').bounding_box()
    assert box and box['width'] < 390

    field = page.locator('#calcForm input').first
    before = field.input_value()
    field.fill(str(float(before or 1) + 3) if before.replace('.', '', 1).isdigit() else '12')
    changed = field.input_value()
    page.locator('#calcReset').click()
    expect(page.locator('#fieldUndoBar')).to_be_visible()
    expect(page.locator('#fieldUndoBar')).to_contain_text('撤销')
    page.locator('#fieldUndoBtn').click()
    page.wait_for_timeout(200)
    assert page.locator('#calcForm input').first.input_value() == changed

    field = page.locator('#calcForm input').first
    field.fill(changed)
    page.evaluate("FieldDraft.save()")
    page.reload()
    unlock(page)
    page.wait_for_function("window.FieldDraft", timeout=90000)
    expect(page.locator('#fieldDraftBanner')).to_be_visible()
    expect(page.locator('#fieldDraftBanner')).to_contain_text('发现上次未保存草稿')
    page.locator('#fieldDraftRestore').click()
    page.wait_for_timeout(250)
    page.evaluate("document.querySelector('#sideNav [data-key=calc]').click()")
    assert page.locator('#calcForm input').first.input_value() == changed

    assert page.evaluate("document.documentElement.dataset.theme") == theme
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    assert page.evaluate("document.querySelectorAll('#pwaDock button').length") == 5
    assert not any(errors.values()), errors
    context.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = 'http://127.0.0.1:' + str(server.server_port) + '/'
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            for theme in ('light', 'dark'):
                run(browser, base, theme)
        finally:
            browser.close()
            server.shutdown()
    print('browser_mobile_v17: shortcuts, cards, photo preview, excel, undo, draft, themes passed')
