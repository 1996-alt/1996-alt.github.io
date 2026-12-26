"""Fault-injected V16.8.0 save, report and handoff tests. Synthetic records only."""
from http.server import ThreadingHTTPServer
import json
import os
import threading
from access_helper import unlock
from browser_access import Local
from playwright.sync_api import sync_playwright, expect


def exercise(browser, url):
    c = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    p = c.new_page()
    p.set_default_timeout(12000)
    errors, downloads, dialogs = [], [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    p.on('response', lambda r: errors.append(r.status) if r.status >= 400 and 'favicon' not in r.url else None)
    p.on('download', lambda d: downloads.append(d.suggested_filename))

    def handle(dialog):
        dialogs.append(dialog.message)
        dialog.accept('TEST') if dialog.type == 'prompt' else dialog.accept()
    p.on('dialog', handle)

    def nav(page):
        p.evaluate("k=>document.querySelector('#sideNav [data-key='+k+']').click()", page)

    def hit(name, scope='.view.active'):
        p.locator(scope).get_by_role('button', name=name, exact=True).first.click()

    def block(fail=True):
        p.evaluate("""fail=>{
          window.failWrites=fail;
          navigator.locks.request('coating-attachments-update',()=>new Promise(r=>{window.resumeWrite=r;}));
        }""", fail)
        p.wait_for_function("!!window.resumeWrite")

    def release():
        p.evaluate("""async()=>{resumeWrite();delete window.resumeWrite;await Projects.flush();window.failWrites=false;}""")

    def stable():
        p.wait_for_function('Projects.live()&&!Projects.failed()&&!Projects.dirty()&&!Projects.saving()')
        p.evaluate('Projects.flush()')

    p.goto(url, timeout=70000)
    unlock(p)
    p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
    c.set_offline(True)
    nav('projects')
    p.get_by_label('新项目名称').fill('SAVE-01')
    hit('新建空白项目')
    p.wait_for_function("!!Projects.live()")
    nav('projects')
    p.evaluate("""async()=>{
      const P=Projects,M=ProjectModel,c=document.createElement('canvas');
      c.width=48;c.height=48;c.getContext('2d').fillRect(4,4,22,10);
      P.savePart('photos',[{id:M.id(),time:M.now(),jpeg:c.toDataURL('image/jpeg'),type:'条纹',
        trial:'',batch:'',location:'',note:'TEST'}]);
      await P.flush();
      window.recordKey=M.prefix+P.scope();
      window.readSaved=()=>JSON.parse(localStorage.getItem(recordKey));
      window.base=localStorage.getItem(recordKey);
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        if(window.failWrites&&this.name==='meta')throw new DOMException('Full','QuotaExceededError');
        return put.apply(this,args);
      };
    }""")
    stable()
    block()
    p.get_by_label('项目名称', exact=True).fill('SAVE-02')
    hit('返回临时工作区')
    p.wait_for_function('Projects.saving()')
    expect(p.locator('#dataStatus')).to_have_text('正在保存')
    expect(p.locator('#trialBanner')).to_contain_text('正在写入')
    assert p.evaluate("Projects.live().name==='SAVE-02'&&readSaved().meta.name==='SAVE-01'")
    release()
    assert p.evaluate("Projects.failed()&&Projects.dirty()&&base===localStorage.getItem(recordKey)")
    expect(p.locator('#dataStatus')).to_have_text('保存失败')
    hit('返回临时工作区')
    assert p.evaluate("!!Projects.live()")
    with p.expect_download() as d:
        hit('导出当前项目')
    assert '未存档' in d.value.suggested_filename
    assert json.loads(d.value.path().read_bytes())['meta']['name'] == 'SAVE-02'
    hit('保存项目')
    stable()
    assert p.evaluate("Projects.live().rev===readSaved().meta.rev&&readSaved().meta.name==='SAVE-02'")
    print('Slow write, failed index, guarded switch, rescue and retry passed')

    nav('analysis')
    hit('下载 PDF 报告')
    p.evaluate("""()=>{
      window.pdfLabels=[];
      const draw=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(text.includes('存档第'))pdfLabels.push(text);
        return draw.call(this,text,...args);
      };
    }""")
    block()
    p.evaluate("()=>{Projects.mark();}")
    hit('生成并下载', 'dialog[open]')
    p.wait_for_function('Projects.saving()')
    assert len(downloads) == 1
    release()
    expect(p.locator('dialog[open] [role=status]')).to_contain_text('无法生成')
    assert p.evaluate("Projects.failed()&&Projects.live().rev>readSaved().meta.rev&&!pdfLabels.length")
    hit('关闭', 'dialog[open]')
    hit('下载文本报告')
    hit('下载工程总结')
    assert len(downloads) == 1 and any('请先完成工程保存' in d for d in dialogs)
    hit('保存项目')
    stable()
    hit('下载 PDF 报告')
    with p.expect_download() as d:
        hit('生成并下载', 'dialog[open]')
    assert d.value.path().read_bytes().startswith(b'%PDF-')
    assert p.evaluate("pdfLabels.some(s=>s.includes('存档第 '+readSaved().meta.rev+' 版'))")
    hit('关闭', 'dialog[open]')
    print('PDF, text and summary held on failure, PDF persisted revision verified')

    nav('experiment')
    for key, value in dict(Batch='T-01', Speed=25, Flow=1500, Width=1200, Wet=50,
                           Gap=90, Dry=21, Defect=1).items():
        p.locator('#exp'+key).fill(str(value))
    hit('保存草稿')
    stable()
    block()
    hit('保存试验')
    p.wait_for_function('Projects.saving()')
    p.evaluate("document.querySelector('#expForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))")
    assert p.evaluate('Projects.data().trials.length') == 1
    release()
    expect(p.locator('#expMessage')).to_contain_text('已恢复输入')
    assert p.locator('#expBatch').input_value() == 'T-01'
    assert p.evaluate("!Projects.data().trials.length&&!readSaved().trials.length")
    hit('保存草稿')
    stable()
    hit('保存试验')
    stable()
    assert p.evaluate("readSaved().trials.length===1&&readSaved().trials[0].batch==='T-01'")
    print('Duplicate submit blocked and failed trial restored before retry')

    nav('projects')
    block(False)
    p.get_by_label('项目名称', exact=True).fill('SAVE-03')
    hit('返回临时工作区')
    p.wait_for_function('Projects.saving()')
    p.get_by_label('项目名称', exact=True).fill('SAVE-04')
    release()
    assert p.evaluate("!!Projects.live()")
    hit('保存项目')
    stable()
    assert p.evaluate("readSaved().meta.name==='SAVE-04'")
    expect(p.locator('[data-project-merge]')).to_be_hidden()
    stage = """async note=>{
      const id=Projects.scope(),A=AttachmentStore;
      const draft=JSON.parse(await A.hydrate(id));
      draft.photos[0].note=note;
      await A.persist(id,JSON.stringify(draft),{commit:false});
      return readSaved().meta.rev;
    }"""
    old = p.evaluate(stage, 'PENDING')
    hit('返回临时工作区')
    assert p.evaluate("!!Projects.live()&&readSaved().photos[0].note==='TEST'")
    hit('放弃附件副本')
    p.wait_for_function('!Projects.changing()&&!AttachmentStore.status(Projects.scope()).staged')
    assert p.evaluate("readSaved().meta.rev") == old
    assert p.evaluate("Projects.data().photos[0].note") == 'TEST'
    p.evaluate(stage, 'MERGED')
    hit('合并附件副本')
    p.wait_for_function("!Projects.changing()&&Projects.data().photos[0].note==='MERGED'")
    stable()
    assert p.evaluate("readSaved().meta.rev") == old + 1
    assert p.evaluate("readSaved().photos[0].note") == 'MERGED'
    assert p.evaluate("async()=>JSON.parse((await ProjectStore.read(Projects.scope(),readSaved().meta.rev)).raw).photos[0].note") == 'MERGED'
    print('Explicit staged copy discard and merge use distinct files and revision')

    nav('route')
    p.evaluate('()=>{window.print=()=>{window.printed=true}}')
    block()
    hit('计算并保存')
    p.wait_for_function('Projects.saving()')
    p.locator('#exportReport').click()
    release()
    expect(p.locator('#reportMessage')).to_contain_text('请先完成工程保存')
    p.locator('#printReport').click()
    assert not p.evaluate('!!window.printed') and len(downloads)==2
    nav('projects')
    hit('保存项目')
    stable()
    nav('route')
    with p.expect_download() as d:
        p.locator('#exportReport').click()
    data=json.loads(d.value.path().read_bytes())
    assert data['workbench']['run_id']==p.evaluate('readSaved().route.run_id')
    p.locator('#printReport').click()
    p.wait_for_function('window.printed===true')
    nav('projects')
    stable()
    print('Route download and printing held until the saved route matches the current project')
    other = c.new_page()
    other.goto(url, timeout=60000)
    other.wait_for_function('!!window.Projects')
    other.evaluate("""k=>{
      const d=JSON.parse(localStorage.getItem(k));d.meta.rev++;d.meta.name='OTHER';
      localStorage.setItem(k,JSON.stringify(d));
    }""", p.evaluate("recordKey"))
    p.wait_for_function("Projects.failed()")
    hit('返回临时工作区')
    assert p.evaluate("Projects.live().name==='SAVE-04'&&readSaved().meta.name==='OTHER'")
    hit('放弃本页修改并退出')
    p.wait_for_function('!Projects.live()')
    assert p.evaluate("readSaved().meta.name==='OTHER'&&readSaved().photos.length===1")
    assert not errors, errors
    print('Edit during switch, peer conflict and explicit discard retained committed data')
    c.close()


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(browser, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            browser.close()
            server.shutdown()
