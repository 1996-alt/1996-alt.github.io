"""Offline DOE, source revisions and report disclosure checks using generated data."""
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from access_helper import unlock
import os, threading


def exercise(browser, url):
    c = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    p = c.new_page()
    p.set_default_timeout(16000)
    bag, requests = dict(page=[], console=[], http=[]), []
    attach(p, bag)
    p.on('dialog', lambda d: d.accept())
    p.on('request', lambda r: requests.append(r.url))
    L = p.locator

    def nav(view):
        p.evaluate("k=>document.querySelector('#sideNav [data-key='+k+']').click()", view)
        p.wait_for_function("k=>document.body.dataset.view===k", arg=view)

    def hit(title, host='.view.active'):
        L(host).get_by_role('button', name=title, exact=True).first.click()

    def modal(title):
        hit(title, 'dialog[open]:last-of-type')

    def stable():
        p.wait_for_function('Projects.live()&&!Projects.saving()&&!Projects.failed()&&!Projects.dirty()')

    p.goto(url, timeout=70000)
    unlock(p)
    p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
    c.set_offline(True)
    p.reload()
    nav('projects')
    p.get_by_label('新项目名称').fill('SIM-TRACE')
    hit('新建空白项目')
    hit('全局参数')
    for k, v in [('有效涂宽',1200),('线速',25),('涂布量',50),('质量固含',40),('湿液密度',1.08)]:
        L('dialog input[aria-label^="'+k+'"]').first.fill(str(v))
    modal('保存参数')
    nav('doe')
    hit('按基准上下浮动 5%')
    hit('生成试验设计')
    stable()
    ids = p.evaluate("""async()=>{
      const M=ProjectModel,d=Projects.data(),s=d.state,x=[...s.runs.values()].find(r=>r.doe).doe;
      const a={uid:M.id(),time:M.now(),batch:'SIM-LOT',status:'stable',context:d.meta.context,
        width:1200,speed:27,gap:90,wet:50,dry:20,flow:1620,defect:8};
      const b={...a,uid:M.id(),repeatOf:a.uid,defect:1};
      const example={...a,uid:M.id(),example:true};
      d.trials=[a,b,example];
      const photo=t=>({id:M.id(),time:M.now(),trial:t.uid,batch:t.batch,version:1,versions:[],marks:[],
        jpeg:document.createElement('canvas').toDataURL('image/jpeg'),type:'条纹',location:'SIM-LOC',note:'SIM-PHOTO'});
      d.photos=[photo(a),photo(b)];
      d.photoPair={id:M.id(),time:M.now(),a:d.photos[0].id,b:d.photos[1].id,title:'SIM-PAIR',note:'SIM-NOTE'};
      window.recordTest=t=>{
        const m=M.recordPoint(x,0,{...x.plan.rows[0].x,speed:t.speed,batch:t.batch,value:t.defect,review:true,reason:'SIM-CHECK'});
        m.trialId=t.uid;
      };
      recordTest(a);
      for(let i=1;i<x.points.length;i++)M.recordPoint(x,i,{...x.plan.rows[i].x,batch:'SIM-'+i,value:2});
      M.decode(M.encode(d)); await Projects.ensureSaved({force:true}); AnalysisDesk.render('doe');
      return [a.uid,b.uid];
    }""")
    hit('带入质量分析')
    L('#view-quality [aria-label="规格上限 USL"]').fill('5')
    hit('分析数据')
    hit('质量异常追溯')
    L('#view-trace').get_by_label('复测证据').first.select_option(ids[1])
    L('#view-trace').get_by_label('整改照片对比').first.select_option(index=1)
    L('#view-trace').get_by_label('处理或复核说明').first.fill('SIM-FIX')
    hit('复核完成')
    expect(L('#view-trace')).to_contain_text('已复核')
    stable()
    p.evaluate("""async()=>{
      const M=ProjectModel,d=Projects.data(),pic=d.photos[0];
      pic.versions.push({note:pic.note,marks:[],edited:M.now()});pic.note='SIM-UPDATED';pic.version=2;
      recordTest(d.trials[1]);
      M.decode(M.encode(d));
      await Projects.ensureSaved({force:true});
    }""")
    nav('analysis')
    panel = L('.report-trace')
    expect(panel).to_contain_text('历史参考')
    expect(panel).to_contain_text('D01 · 测点 V1 / 2')
    expect(panel).to_contain_text('原试次 · 第 1 次')
    expect(panel).to_contain_text('复测试次 · 第 2 次')
    expect(panel).to_contain_text('当前图已更新')
    assert ['线速 m/min','25','27','+2'] in panel.locator('tbody tr').evaluate_all(
        'els=>els.map(tr=>[...tr.cells].map(td=>td.textContent))')
    expect(L('.ax-report')).to_contain_text('独立批次 1 批 · 同批复测 1 次 · 排除示例 1 次')
    for width in [320,390,768,1440]:
        p.set_viewport_size(dict(width=width,height=844))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    p.set_viewport_size(dict(width=390,height=844))
    hit('查看原试次','.report-trace')
    expect(L('.batch-book [data-trial="'+ids[0]+'"]')).to_be_visible()
    modal('关闭')
    hit('查看复测试次','.report-trace')
    expect(L('.batch-book [data-trial="'+ids[1]+'"]')).to_be_visible()
    modal('关闭')
    hit('证据 A · V1','.report-trace')
    expect(L('dialog[open]')).to_contain_text('SIM-PHOTO')
    expect(L('dialog[open]')).not_to_contain_text('SIM-UPDATED')
    modal('关闭')
    panel.get_by_label('追溯来源').select_option('doe')
    expect(panel).to_contain_text('D01 · 测点 V2 / 2')
    expect(panel).to_contain_text('原试次 · 第 2 次')
    panel.get_by_label('实测版本').select_option('1')
    expect(panel).to_contain_text('原试次 · 第 1 次')
    panel.get_by_label('追溯来源').select_option('quality')
    hit('查看判定 R1','.report-trace')
    expect(L('#view-trace')).to_contain_text('源试验已更新')
    assert p.evaluate("""()=>{
      const d=Projects.data(),b=d.state.batches[0],x=[...d.state.runs.values()].find(r=>r.doe).doe;
      const ref={...b.pointRefs[0]};delete ref.rev;
      const point=x.points[0],m=point.log[0];
      return ProjectModel.pointRevision(point,ref,m.value)===1&&
        !ProjectModel.pointRevision({...point,log:[m,{...m}]},ref,m.value);
    }""")
    print('Frozen DOE point version, deviation, original and retest links, evidence V1 and legacy source matching passed')

    nav('analysis')
    p.emulate_media(media='print')
    expect(panel).to_be_hidden()
    p.emulate_media(media='screen')
    with p.expect_download() as out:
        hit('下载文本报告')
    text=out.value.path().read_text(encoding='utf-8-sig')
    assert 'A V1 / B V1' in text and 'D01 / V1' in text and 'SIM-' not in text
    with p.expect_download() as out:
        hit('下载异常明细 CSV')
    csv=out.value.path().read_text(encoding='utf-8-sig')
    assert all(uid in csv for uid in ids) and 'A V1 / B V1' in csv and 'SIM-' not in csv
    hit('下载 PDF 报告')
    p.get_by_label('报告标题').fill('SIM-TITLE')
    L('dialog input[type=checkbox]').check()
    p.get_by_label('正文排版').select_option('counts')
    expect(L('dialog[open]')).to_contain_text('对外摘要预览')
    expect(L('dialog input[type=checkbox]')).to_be_disabled()
    assert not L('dialog input[type=checkbox]').is_checked()
    p.evaluate("""()=>{
      window.printed=[];const draw=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(t,...rest){printed.push(t);return draw.call(this,t,...rest)};
    }""")
    with p.expect_download() as out:
        modal('生成并下载')
    assert out.value.suggested_filename=='涂布工程统计摘要.pdf'
    assert out.value.path().read_bytes().startswith(b'%PDF-')
    text=p.evaluate("printed.join(' ')")
    assert '对外摘要' in text and 'SIM-' not in text and 'm/min' not in text
    assert p.evaluate("!printed.join(' ').includes(Projects.scope().slice(0,8))")
    assert not any('SIM-' in r for r in requests)
    assert not any(bag.values()),bag
    print('Batch de-duplication, print and text boundaries, versioned CSV and counts-only PDF passed')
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
