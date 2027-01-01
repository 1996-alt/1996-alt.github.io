"""V16.4.4 offline field workflows with synthetic data only."""
from browser_field import Local
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import os, threading, http.server
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect

def exercise(b,url):
 c=b.new_context(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True)
 p=c.new_page();p.set_default_timeout(9000)
 errors=[];requests=[]
 p.on('pageerror',lambda e:errors.append(e.message))
 accept=[True]
 p.on('dialog',lambda d:d.accept() if accept[0] else d.dismiss())
 p.on('request',lambda r:requests.append((r.method,r.url)))
 L=p.locator
 def hit(n,scope='.view.active'):L(scope).get_by_role('button',name=n,exact=True).first.click()
 def nav(k):L('#openRail').click();L('#sideNav [data-key='+k+']').click()
 def new(name):
  nav('projects');p.get_by_label('新项目名称').fill(name);hit('新建空白项目')
 p.goto(url,timeout=70000)
 unlock(p)
 p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=95000)
 assert p.evaluate('APP_VERSION.v').endswith('public-' + NAME)
 c.set_offline(True);p.reload()
 def dlg(n):hit(n,'dialog[open]:last-of-type')
 def v(k):return L('#exp'+k).input_value()
 def setfields(**kw):
  for k,value in kw.items():L('#exp'+k).fill(str(value))
 def no_overflow():return p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 def goBack():hit('返回试验','body');expect(L('#view-experiment')).to_be_visible()
 def expectSaved():
  p.wait_for_function("Projects.live()&&!Projects.dirty()&&!Projects.failed()")
 def screen():return L('.view.active').inner_text()
 def data(s):return p.evaluate('Projects.data().'+s)
 def check():return p.evaluate('ProjectModel.decode(ProjectModel.encode(Projects.data())).trials.length')
 def add_lot(lot):
  hit('查材料');L('#chemQ').fill('108-88-3');hit('加入本次试验','#chemPanel');goBack()
  change_lot(lot)
 def change_lot(lot):
  hit('用料 1');p.get_by_label('原料批号',exact=True).fill(lot);dlg('关闭')
 new('CHECK-1642')
 nav('experiment');add_lot('LOT-10')
 setfields(Batch='B-1642',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=90,Dry=21,Defect=1)
 hit('保存试验');hit('批次管理');dlg('批次详情')
 assert '待办 1' in L('.batch-book').inner_text()
 L('.batch-book summary').filter(has_text='批次信息').click();p.get_by_label('批次备注').fill('DRAFT-CHECK')
 dlg('返回批次列表');dlg('批次详情')
 assert p.get_by_label('批次备注').input_value()=='DRAFT-CHECK'
 p.get_by_label('跟进状态').select_option('结束');dlg('保存批次信息')
 assert not data('lotNotes?.length')
 p.get_by_label('跟进状态').select_option('跟进中');dlg('保存批次信息')
 dlg('关闭');nav('projects');hit('归档项目')
 assert '批次跟进' in L('dialog[open]').inner_text()
 dlg('查看批次');dlg('单次规格核对')
 L('dialog[open]').last.get_by_label('规格上限').fill('20');dlg('保存核对')
 assert '单次规格核对 · 超规格' in screen() and check()==1
 val_action='#view-trace [aria-label="处理或复核说明"]'
 L(val_action).fill('CHECK1');hit('发起同批复测')
 assert v('Batch')=='B-1642' and not v('Gap') and not v('Dry')
 change_lot('LOT-100')
 setfields(Gap=90,Dry=19,Defect=1)
 hit('保存并返回整改');assert data('trials.length')==1 and '原料或批号有变化' in L('#expMessage').inner_text()
 change_lot('LOT-10');setfields(Gap=100)
 hit('保存并返回整改');assert data('trials.length')==1 and '调参验证' in L('#expMessage').inner_text()
 p.get_by_label('操作类型').select_option('adjust')
 hit('保存并返回整改');assert data('trials.length')==1 and '变更原因' in L('#expMessage').inner_text()
 p.get_by_label('变更原因',exact=True).fill('GAP-CHECK')
 L('#expStatus').select_option('stable');hit('保存草稿');expectSaved();p.reload()
 assert p.get_by_label('操作类型').input_value()=='adjust' and v('Dry')=='19'
 hit('保存并返回整改');assert L(val_action).input_value()=='CHECK1'
 assert p.get_by_label('复测读数',exact=True).input_value()=='19'
 assert L('#view-trace').get_by_label('复测证据').first.input_value()==data('trials[1].uid')
 assert check()==2 and data('trials[1].mode')=='adjust'
 accept[0]=False;hit('复核完成');accept[0]=True
 assert not data('state.batches[0].issues[0].log.length')
 hit('复核完成')
 assert data('state.batches[0].issues[0].log[0].evidence.kind')=='adjust'
 assert check()==2
 print('Pending, archive gate, batch drafts, single reading, change guards, quality return and adjustment evidence passed')
 nav('projects');hit('批次管理');dlg('批次详情')
 L('.batch-book').get_by_text('单次规格核对',exact=True).last.click()
 L('dialog[open]').last.get_by_label('规格上限').fill('18');dlg('保存核对')
 assert '待复核' in screen() and data('state.batches.length')==2 and check()==2
 nav('projects');hit('批次管理');dlg('批次详情')
 L('.batch-book').get_by_text('换料新批',exact=True).last.click()
 assert v('Batch')=='' and L('#expTask').input_value()==''
 add_lot('LOT-100');setfields(Batch='B-1642X',Gap=90,Dry=22,Defect=7)
 p.get_by_label('变更原因',exact=True).fill('MATERIAL-CHECK');L('#expStatus').select_option('stable')
 hit('保存试验')
 assert check()==3 and data('trials[2].mode')=='change' and not data('trials[2].repeatOf')
 nav('history')
 assert '按批平均缺陷率\n4 %' in screen() and '按试次平均缺陷率\n3 %' in screen(),screen()[:430]
 nav('analysis');assert '按批次 4% · 按试次 3%' in screen()
 nav('projects');hit('批次管理')
 L('.batch-book').get_by_text('批次详情',exact=True).last.click()
 dlg('查看换料批 · B-1642X');dlg('查看来源批')
 L('.batch-book button').filter(has_text='LOT-10').first.click()
 assert '匹配 1 批' in L('.batch-book').inner_text() and 'LOT-100' not in L('.batch-book').inner_text()
 dlg('关闭')
 with p.expect_download() as out:hit('导出当前项目')
 raw=out.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate('s=>ProjectModel.decode(s).trials.length',raw)==3
 for edit in ["d.trials[2].repair=d.trials[1].repair","d.trials[2].field.materials=d.trials[0].field.materials","d.trials[1].mode='sample'","d.trials[1].field.materials[0].lot='INVALID'","d.trials[1].originTrial=d.trials[2].uid","d.state.batches[0].input.text='12'","d.state.batches[0].issues[0].log[0].evidence.kind='sample'"]:
  assert p.evaluate("s=>{const d=JSON.parse(s);"+edit+";try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}}",raw),edit
 print('Spec revision, lot split, exact material trace, separate means and invalid links passed')
 new('LARGE-1642');nav('experiment')
 setfields(Batch='DEMO-ROOT',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=90,Dry=21,Defect=1)
 L('#expStatus').select_option('stable');hit('保存试验')
 p.evaluate('''()=>{const a=Projects.data().trials[0];Projects.savePart('trials',[a,...Array.from({length:11},(_,i)=>({...a,repeatOf:a.uid,defect:i*.2,uid:crypto.randomUUID()}))])}''')
 assert check()==12
 nav('history');hit('用筛选结果查看趋势');assert '当前 1 批' in screen()
 L('[aria-label=趋势口径]').select_option('within');hit('用筛选结果查看趋势')
 assert '同批时序' in screen() and '共 12 点' in screen()
 nav('projects')
 p.evaluate('''()=>{const a=Projects.data().trials[0];Projects.savePart('trials',[...Projects.data().trials,...Array.from({length:99},(_,i)=>({...a,batch:'BULK-'+i,uid:crypto.randomUUID()}))])}''')
 assert check()==111
 hit('批次管理')
 for width in [320,375,430,820,1280]:
  p.set_viewport_size(dict(width=width,height=812))
  assert L('.batch-book').evaluate('d=>d.scrollWidth<=d.clientWidth+1') and L('.batch-book').get_by_text('新批次快录').bounding_box()['y']<340
 p.set_viewport_size(dict(width=375,height=812))
 dlg('更多批次');L('.batch-book').get_by_text('批次详情',exact=True).last.click();assert p.evaluate('FieldSession.handleBack()')
 assert L('.batch-book').evaluate('d=>d.scrollTop')>2000
 dlg('关闭');nav('history');hit('用筛选结果查看趋势')
 assert '跨批均值' in screen() and '共 100 点' in screen() and check()==111
 print('100 batches across five widths, mobile scroll restoration, separate trend modes and reload checks passed')
 new('DISPOSITION-1642');nav('experiment')
 setfields(Batch='STOP-1642',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=90,Dry=21,Defect=1)
 L('#expStatus').select_option('unstable');hit('保存试验');hit('批次管理')
 dlg('批次详情');p.keyboard.press('Escape')
 expect(L('.batch-book').get_by_text('新批次快录',exact=True)).to_be_visible()
 dlg('批次详情');dlg('记录处置');dlg('确认处置')
 assert not data('state.lotDecisions?.length')
 p.get_by_label('处置依据',exact=True).fill('STOP-CHECK');dlg('确认处置')
 assert check()==1 and data('state.lotDecisions[0].result')=='stop' and data('trials[0].status')=='unstable'
 assert '待办 0' in L('.batch-book').inner_text()
 dlg('关闭');assert p.evaluate('Projects.summary().lotDue')==0
 print('Cancel to list and disposition without changing the original judgment passed')
 assert not errors,errors
 assert all(m=='GET' and not any(x in u for x in ['CHECK-1642','LOT-10','B-1642','GAP-CHECK','DEMO-ROOT']) for m,u in requests)
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
