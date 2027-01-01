"""V16.4.4 offline field workflows with synthetic data only."""
from browser_field import Local, sample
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
 new('DEMO-BATCH-1641')
 hit('全局参数')
 for k,vv in [('有效涂宽',1200),('线速',25),('涂布量',50),('质量固含',40),('湿液密度',1.08),('干膜表观密度',1.35)]:
  L('dialog input[aria-label^="'+k+'"]').first.fill(str(vv))
 dlg('保存参数')
 nav('projects');hit('新建常规计划');p.get_by_label('计划代号').fill('PLAN-TEST');dlg('保存计划')
 hit('录入试验')
 hit('查材料');L('#chemQ').fill('108-88-3');hit('加入本次试验','#chemPanel');goBack()
 hit('用料 1');p.get_by_label('原料批号',exact=True).fill('LOT-X-1641');dlg('关闭')
 setfields(Batch='R-001',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=100,Dry=26,Defect=8)
 def photo():
  hit('为本批拍照');L('dialog input[capture]').set_input_files(sample())
  L('.photo-editor select').first.select_option(index=1);dlg('保存照片')
  expect(L('dialog .photo-grid article').first).to_be_visible();dlg('关闭')
 hit('保存试验');photo()
 for dry in [25,21.6]:
  hit('同批复测')
  assert v('Batch')=='R-001' and not any(v(k) for k in ['Dry','Gap','Note','Defect'])
  assert L('#expBatch').evaluate('x=>x.readOnly') and 'LOT-X-1641' in L('.trial-mats').inner_text()
  setfields(Gap=100,Dry=dry,Defect=1);L('#expStatus').select_option('stable');hit('保存试验')
 photo()
 ids=p.evaluate('Projects.data().trials.map(t=>t.uid)')
 assert len(set(ids))==3 and not L('#expBatch').evaluate('x=>x.readOnly')
 nav('projects');assert 'PLAN-TEST · 1 / 1' in L('.view.active').inner_text()
 hit('缺陷照片 · 2')
 for name in ['PAIR-A','PAIR-B']:
  dlg('缺陷对比');p.get_by_label('对比名称').fill(name);dlg('保存对比')
 assert '已保存 2 组' in L('dialog[open]').inner_text()
 dlg('关闭');hit('批次管理');p.get_by_label('查批次与用料').fill('LOT-X-1641')
 dlg('批次详情');assert '第 3 次' in L('.batch-book').inner_text()
 for width in [320,375,430,820,1280]:
  p.set_viewport_size(dict(width=width,height=812))
  assert L('.batch-book').evaluate('d=>d.scrollWidth<=d.clientWidth+1') and no_overflow(),width
 p.set_viewport_size(dict(width=375,height=812))
 def status(s):
  if not p.get_by_label('跟进状态').is_visible():L('.batch-book summary').filter(has_text='批次信息').click()
  p.get_by_label('跟进状态').select_option(s);p.get_by_label('批次跟进人').fill('QA-TEST')
  dlg('保存批次信息')
 status('暂停');assert not L('dialog[open]').get_by_text('同批复测',exact=True).count()
 status('跟进中')
 L('dialog[open]').get_by_text('关联质量分析',exact=True).last.click()
 assert L('#view-quality [aria-label=关联历史试验] option:checked').get_attribute('data-uid')==ids[0]
 print('Lots, task counts, retests, photo groups, stage lock and quality navigation passed')
 L('#view-quality textarea').fill('21 22 21 22 26')
 L('#view-quality [aria-label="规格上限 USL"]').fill('23');hit('分析数据');hit('质量异常追溯')
 p.get_by_label('处理或复核说明').first.fill('RETEST')
 def select(name,value):L('#view-trace').get_by_label(name).first.select_option(value)
 nav('projects');hit('批次管理');dlg('批次详情');status('结束')
 assert not p.evaluate("Projects.data().lotNotes.some(r=>r.stage==='结束')")
 dlg('关闭');nav('trace')
 select('复测证据',ids[1]);hit('复核完成')
 assert '超规格' in L('#view-trace').inner_text()
 select('复测证据',ids[2]);L('#view-trace').get_by_label('整改照片对比').first.select_option(index=1)
 hit('复核完成')
 check='Projects.data().state.batches[0].issues[0].log.at(-1)'
 assert p.evaluate(check+'.evidence.uid')==ids[2] and len(p.evaluate(check+'.photos'))==2
 assert p.evaluate(check+'.comparison.title')=='PAIR-B'
 p.get_by_label('处理或复核说明').first.fill('REOPEN');hit('重新跟进')
 assert p.evaluate(check+'.status')=='待复测'
 p.get_by_label('处理或复核说明').first.fill('CONFIRM');select('复测证据',ids[2])
 L('#view-trace').get_by_label('整改照片对比').first.select_option(index=2)
 p.evaluate('''()=>{window.prevSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
  if(k.startsWith(ProjectModel.prefix))throw new DOMException('QuotaExceededError');return prevSet.call(this,k,v);}}''')
 hit('复核完成')
 assert p.evaluate(check+'.status')=='待复测' and p.evaluate('Projects.failed()')
 p.evaluate('()=>{Storage.prototype.setItem=prevSet;}');hit('复核完成')
 assert p.evaluate(check+'.comparison.title')=='PAIR-A'
 nav('doe');hit('按基准上下浮动 5%');hit('生成试验设计');hit('录入 D01')
 L('dialog [aria-label=关联现场试次]').select_option(ids[0])
 assert p.get_by_label('试验批次',exact=True).first.input_value()=='R-001'
 response=L('dialog input[aria-label^="实测响应"]')
 original=response.input_value();assert original
 for item in L('dialog input[type=number]').all():
  if not item.input_value():item.fill('40')
 response.fill('10');dlg('保存实测')
 assert '现场读数不符' in L('dialog[open]').inner_text()
 response.fill(original)
 if L('dialog input[type=checkbox]').is_visible():
  p.get_by_label('偏差复核说明').fill('DEMO');L('dialog input[type=checkbox]').check()
 dlg('保存实测')
 expect(L('dialog[open]')).to_have_count(0)
 hit('录入 D02')
 assert ids[0] not in L('dialog [aria-label=关联现场试次] option').evaluate_all('o=>o.map(v=>v.value)')
 dlg('关闭')
 with p.expect_download() as points:hit('下载逐点记录 CSV')
 assert ids[0] in points.value.path().read_text(encoding='utf-8-sig')
 for n in range(2,8):
  hit('录入 D0'+str(n));dlg('已核对与计划一致')
  L('dialog [aria-label^="实测响应"]').fill('2');dlg('保存实测')
 hit('带入质量分析')
 L('#view-quality [aria-label="规格上限 USL"]').fill('5');hit('分析数据');hit('质量异常追溯')
 select('复测证据',ids[2]);p.get_by_label('处理或复核说明').first.fill('DOE-TEST')
 assert p.get_by_label('复测读数').first.input_value()=='1'
 hit('复核完成')
 assert p.evaluate(check+'.evidence.uid')==ids[2]
 nav('analysis')
 with p.expect_download() as issues:hit('下载异常明细 CSV')
 assert ids[2] in issues.value.path().read_text(encoding='utf-8-sig')
 nav('projects');hit('批次管理');dlg('批次详情')
 assert '已复核' in L('.batch-book').inner_text() and 'D01' in L('.batch-book').inner_text()
 status('结束');dlg('关闭')
 hit('工程 PDF')
 assert L('dialog option[value^=pair]').count()==2
 dlg('关闭');nav('projects')
 hit('保存项目');expectSaved()
 print('Quality gate, evidence, DOE field checks, unique source and reverse links passed')
 with p.expect_download() as out:hit('导出当前项目')
 raw=out.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate('''s=>{const d=ProjectModel.decode(s);
  return d.lotNotes[0].stage==='结束'&&ProjectModel.pairs(d).length===2&&d.trials[2].repeatOf===d.trials[0].uid;}''',raw)
 for edit in ["d.trials[1].repeatOf=d.trials[2].uid","d.trials[0].batch='OTHER'","d.trials[2].dry=23","d.photoHistory[0].id=d.photoPair.id","d.lotNotes[0].id=d.trials[1].uid"]:
  assert p.evaluate("s=>{const d=JSON.parse(s);"+edit+";try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}}",raw)
 p.reload();nav('projects');hit('打开项目');nav('experiment')
 assert p.evaluate('Projects.data().trials.length')==3
 hit('缺陷照片');dlg('移除此组');assert p.evaluate('Projects.data().photoPair.title')=='PAIR-A'
 assert p.evaluate('Projects.data().state.batches.find(b=>!b.design).issues[0].log[0].comparison.title')=='PAIR-B'
 dlg('关闭')
 L('#expTask').select_option('')
 setfields(Batch='R-001',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=100,Dry=20,Defect=1)
 hit('保存试验');hit('批次管理');assert '2 批 / 4 次' in L('.batch-book').inner_text();dlg('关闭')
 hit('清空本项目试验')
 assert p.evaluate('ProjectModel.decode(ProjectModel.encode(Projects.data())).trials.length===0')
 assert not errors,errors
 assert all(m=='GET' and not any(x in u for x in ['LOT-X-1641','DEMO-BATCH','R-001','QA-TEST']) for m,u in requests)
 print('Round trip, malformed links, same-name isolation, cleanup and no outgoing data passed')
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
