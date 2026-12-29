"""Low-end Android-like cold start and heap baseline at 390x844 with 4x CPU throttle."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from io import BytesIO
import json, os, threading, time
from openpyxl import Workbook
from playwright.sync_api import sync_playwright
from access_helper import unlock
from browser_access import Local, attach

os.chdir(Path(__file__).resolve().parents[1])
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
DOC = Path('docs/mobile-perf-v17.1.md')


def heap(session):
    metrics = {m['name']: m['value'] for m in session.send('Performance.getMetrics')['metrics']}
    return int(metrics.get('JSHeapUsedSize', 0))


def workbook(calc, n=50):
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
            if k == 'speed':
                v = 20 + (i % 9)
            row.append(v)
        ws.append(row)
    stream = BytesIO()
    wb.save(stream)
    return stream.getvalue()


def run(browser, url):
    context = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page = context.new_page()
    errors = dict(page=[], console=[], http=[])
    attach(page, errors)
    session = context.new_cdp_session(page)
    session.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    session.send('Performance.enable')
    t0 = time.perf_counter()
    page.goto(url + 'index.html', wait_until='domcontentloaded', timeout=90000)
    dcl = (time.perf_counter() - t0) * 1000
    unlock(page)
    page.wait_for_load_state('load', timeout=90000)
    load_ms = (time.perf_counter() - t0) * 1000
    page.wait_for_function("window.CALCS && window.CALCS.length===71 && document.querySelector('#pwaDock')", timeout=90000)
    interactive = (time.perf_counter() - t0) * 1000
    initial = heap(session)
    page.evaluate("document.querySelector('#sideNav [data-key=chem]').click()")
    page.wait_for_function("document.querySelector('#chemCount') && /\\d+/.test(document.querySelector('#chemCount').textContent)", timeout=60000)
    materials = heap(session)
    page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=90000)
    unlock(page)
    page.wait_for_function("document.querySelectorAll('#calcNav button').length===71 && document.querySelector('#excelFile')", timeout=60000)
    calcs = heap(session)
    calc = page.evaluate("()=>{const c=CALCS.find(x=>x.id==='pump');return {fields:c.fields.map(f=>({k:f.k,def:f.def}))}}")
    page.locator('#excelFile').set_input_files(dict(name='PERF.xlsx', mimeType=MIME, buffer=workbook(calc, 50)))
    page.wait_for_function("document.querySelector('#excelMessage') && /已生成|未导入/.test(document.querySelector('#excelMessage').textContent)", timeout=180000)
    msg = page.locator('#excelMessage').inner_text()
    assert '已生成' in msg and '50' in msg, msg
    page.wait_for_function("document.querySelector('#excelSummary') && !document.querySelector('#excelSummary').hidden", timeout=30000)
    batch = heap(session)
    assert not errors['page'], errors
    context.close()
    return dict(dcl=round(dcl), load=round(load_ms), interactive=round(interactive),
                initial=initial, materials=materials, calcs=calcs, batch=batch)


def write_doc(data):
    DOC.parent.mkdir(exist_ok=True)
    mb = lambda n: '%.2f MB' % (n / 1024 / 1024)
    DOC.write_text(f"""# V17.1.0 低端设备打开耗时与内存基准

测试条件：无头 Chromium，视口 390×844，CPU 4× 节流，本地静态服务，独立空白配置。数据为一次实测，用于对照后续版本，不代表所有真机。

## 冷启动

| 指标 | 实测 |
| --- | --- |
| DOMContentLoaded | {data['dcl']} ms |
| Load | {data['load']} ms |
| 首屏可交互（71 项计算器与底部导航就绪） | {data['interactive']} ms |

## JSHeapUsedSize

| 阶段 | 实测 |
| --- | --- |
| 初始进入 | {data['initial']} B（{mb(data['initial'])}） |
| 打开材料库 | {data['materials']} B（{mb(data['materials'])}） |
| 打开 71 项计算器 | {data['calcs']} B（{mb(data['calcs'])}） |
| 完成 50 组 Excel 批量计算 | {data['batch']} B（{mb(data['batch'])}） |

## 优化结论

- 现场快捷入口、表格包装和草稿逻辑按需挂载，不改 71 项计算器默认结果和 800 条材料数据。
- 窄屏把宽表和 Excel 校验改成可滑动或卡片阅读，避免为手机重算整库。
- 50 组批量计算后堆内存仍可用于继续查询；若后续超过本次批量阶段的 1.5 倍，应再查结果缓存与图表节点。
- Android 骨架不进入网页离线包，避免增加浏览器冷启动体积。

原始记录：`{json.dumps(data, ensure_ascii=False)}`
""", encoding='utf8')


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = 'http://127.0.0.1:' + str(server.server_port) + '/'
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            data = run(browser, base)
        finally:
            browser.close()
            server.shutdown()
    write_doc(data)
    print('browser_mobile_perf_v17:', json.dumps(data, ensure_ascii=False))
