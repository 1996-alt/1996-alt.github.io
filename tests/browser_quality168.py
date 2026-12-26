"""Offline traceability checks. Synthetic trials and local test profiles only."""
import os, threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from access_helper import unlock


def exercise(browser, base):
    c = browser.new_context(viewport=dict(width=375, height=812), has_touch=True, is_mobile=True)
    p = c.new_page()
    p.set_default_timeout(16000)
    errors = dict(page=[], console=[], http=[])
    attach(p, errors)
    p.on('dialog', lambda d: d.accept())
    L = p.locator

    def nav(view):
        L('#openRail').click()
        L('#sideNav [data-key=' + view + ']').click()

    def hit(title, scope='.view.active'):
        L(scope).get_by_role('button', name=title, exact=True).first.click()

    def dlg(title):
        hit(title, 'dialog[open]:last-of-type')

    def stage(index):
        # Two synthetic formulas. Global line speed intentionally differs from entry speed.
        p.evaluate("""i=>{
          const s=Projects.data().state, recipe={list:[{name:'SIM-'+i,cat:'A',w:100,f:0.4}],S:0.4};
          s.next=i+1;(s.versions??=[]).push({id:i,name:'SIM-'+i,recipe,sources:[]});
          ProcessLink.edit({recipeKey:CoatingFlow.recipePatch(recipe).recipeKey,formulaId:i,
            speed:i===1?28:37,width:1200,amount:50,solid:i===1?40:55,rho:1.08,
            basis:'film',origin:'SIM',mix:[['water',1]]});
        }""", index)
        dlg('保存参数')
        assert p.evaluate('ProcessLink.shared().formulaId') == index

    def enter(name):
        if not L('#expSpeed').is_visible():
            hit('展开工况')
        for k, value in dict(Batch=name, Speed=25, Flow=1480, Width=1200, Wet=50,
                             Gap=90, Dry=26, Defect=1).items():
            L('#exp'+k).fill(str(value))
        L('#expStatus').select_option('stable')
        hit('保存试验')

    def check():
        return p.evaluate('ProjectModel.decode(ProjectModel.encode(Projects.data())).state.batches')

    def verify(limit):
        nav('projects')
        hit('批次管理')
        dlg('批次详情')
        dlg('单次规格核对')
        modal = L('dialog[open]').last
        expect(modal).to_contain_text('线速 25 / 37 m/min')
        modal.get_by_label('规格上限').fill(str(limit))
        dlg('保存核对')
        expect(L('#view-trace')).to_be_visible()

    p.goto(base, timeout=75000)
    unlock(p)
    p.wait_for_selector('#packInfo.ready', state='attached', timeout=100000)
    c.set_offline(True)
    p.reload()
    nav('projects')
    p.get_by_label('新项目名称').fill('SIM-QUALITY')
    hit('新建空白项目')
    nav('experiment')
    stage(1)
    enter('SIM-B')
    stage(2)
    verify(20)
    first = check()[0]
    g = first['g']
    assert (g['speed'], g['width'], g['flow'], g['amount'], g['gap']) == (25, 1200, 1480, 50, 90)
    assert (g['solid'], g['formulaId'], first['trialRef']['formulaId']) == (40, 1, 1)
    assert 'price' not in g and 'area' not in g
    assert p.evaluate("Projects.sourceIssue(Projects.data().state.batches[0])") == ''
    expect(L('#view-trace')).to_contain_text('查看配方 F1')
    assert p.evaluate('ProcessLink.shared().formulaId') == 2
    verify(20)
    assert len(check()) == 1
    verify(19)
    current, old = check()
    assert old['id'] == first['id'] == current['prior']
    assert current['g'] == old['g'] == g and current['edition'] == 2
    assert current['issues'][0]['eventId'] == old['issues'][0]['eventId']
    print('Offline single checks use actual trial speed, measured flow, F1 and original solids after switching to F2')

    # Simulate old records without auxiliary snapshots, including a quality check from a different condition.
    p.evaluate("""()=>{
      const d=Projects.data();
      delete d.trials[0].process;
      for(const b of d.state.batches){
        delete b.singleSource;delete b.trialRef.recipeKey;b.g={...ProcessLink.shared()};
      }
      ProjectModel.decode(ProjectModel.encode(d));Projects.save(true);
    }""")
    nav('projects')
    assert p.evaluate('Projects.summary().stale') == 1
    hit('复查质量数据')
    expect(L('#view-trace')).to_contain_text('旧判定工况有差异')
    expect(L('#view-trace')).to_contain_text('旧试次未记录辅助物性')
    expect(L('#view-trace')).to_contain_text('查看配方 F1')
    hit('按原试次重新核对')
    dlg('保存核对')
    current, prev, old = check()
    assert current['edition'] == 3 and current['prior'] == prev['id']
    assert int(prev['g']['speed']) == 37 and prev['g']['formulaId'] == 2
    assert current['g']['speed'] == 25 and current['g']['formulaId'] == 1
    assert 'solid' not in current['g'] and 'rho' not in current['g']
    assert p.evaluate('Projects.summary().stale') == 0
    assert p.evaluate("Projects.sourceIssue(Projects.data().state.batches[0])") == ''
    assert p.evaluate("""()=>{
      const d=JSON.parse(ProjectModel.encode(Projects.data()));d.state.batches[0].g.speed=999;
      try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}
    }""")
    # Force asynchronous attachment writes to fail before the main index is published.
    p.evaluate("""async()=>{
      const c=document.createElement('canvas'), M=ProjectModel;
      Projects.savePart('photos',[{id:M.id(),time:M.now(),jpeg:c.toDataURL('image/jpeg'),
        type:'条纹',location:'',note:'SIM',trial:'',batch:''}]);
      await Projects.flush();
      window.latest=()=>JSON.parse(localStorage.getItem(M.prefix+Projects.scope())).state.batches[0];
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        if(window.failQuality&&this.name==='meta')throw new DOMException('Full','QuotaExceededError');
        return put.apply(this,args);
      };
    }""")
    nav('projects')
    hit('批次管理')
    dlg('批次详情')
    dlg('单次规格核对')
    modal = L('dialog[open]').last
    modal.get_by_label('规格上限').fill('18')
    p.evaluate('window.failQuality=true')
    dlg('保存核对')
    expect(modal).to_contain_text('本次记录未存档')
    assert check()[0]['edition'] == p.evaluate('latest().edition') == 3
    p.evaluate('window.failQuality=false')
    dlg('保存核对')
    expect(L('#view-trace')).to_be_visible()
    assert check()[0]['edition'] == p.evaluate('latest().edition') == 4
    L('#view-trace [aria-label="处理或复核说明"]').first.fill('SIM-REVIEW')
    hit('保存项目')
    p.wait_for_function('!Projects.saving()&&!Projects.failed()&&!Projects.dirty()')
    p.evaluate('window.failQuality=true')
    hit('追加记录')
    expect(L('#view-trace')).to_contain_text('本次记录未存档')
    assert check()[0]['issues'][0]['log'] == p.evaluate('latest().issues[0].log') == []
    expect(L('#view-trace [aria-label="处理或复核说明"]').first).to_have_value('SIM-REVIEW')
    p.evaluate('window.failQuality=false')
    hit('追加记录')
    p.wait_for_function("!Projects.saving()&&latest().issues[0].log.length===1")
    assert len(check()[0]['issues'][0]['log']) == 1
    print('Attachment failure prevented false success, preserved the prior edition and review draft, retry wrote once')

    nav('analysis')
    expect(L('#view-analysis')).to_contain_text('旧判定工况有差异')
    nav('experiment')
    enter('SIM-C')
    p.wait_for_function('!Projects.saving()&&!Projects.failed()')
    assert p.evaluate('Projects.data().trials[1].process.formulaId') == 2
    assert p.evaluate('Projects.data().trials[0].formulaId') == 1
    hit('清空本项目试验')
    p.wait_for_function('!Projects.saving()&&!Projects.failed()')
    assert all(b['detached'] for b in check())
    assert p.evaluate("Projects.sourceIssue(Projects.data().state.batches[0])") == '原试次已清空'
    assert not any(errors.values()), errors
    print('Legacy review, unchanged-limit correction, preserved history, missing properties, detached records and import checks passed')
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
