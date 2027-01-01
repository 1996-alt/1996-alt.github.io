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
 p.on('dialog',lambda d:d.accept('SYNTHETIC-STOP') if d.type=='prompt' else d.accept() if accept[0] else d.dismiss())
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
 def checkDoc():return p.evaluate('ProjectModel.decode(ProjectModel.encode(Projects.data())).trials.length')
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
  p.get_by_label('跟进状态').select_option(s);p.get_by_label('批次跟进人').fill('QA-TEST');p.get_by_label('批次到期日').fill('2026-01-01')
  dlg('保存批次信息')
 status('暂停');assert not L('dialog[open]').get_by_text('同批复测',exact=True).count()
 status('跟进中')
 L('dialog[open]').get_by_text('关联质量分析',exact=True).last.click()
 assert L('#view-quality [aria-label=关联历史试验] option:checked').get_attribute('data-uid')==ids[0]
 print('Lots, task counts, retests, photo groups, stage lock and quality navigation passed')
 hit('返回原批次 · 第 1 次','body')
 assert p.get_by_label('查批次与用料').input_value()=='LOT-X-1641'
 L('dialog[open]').get_by_text('关联质量分析',exact=True).last.click()
 L('#view-quality textarea').fill('21 22 21 22 26')
 L('#view-quality [aria-label="规格上限 USL"]').fill('23');hit('分析数据');hit('质量异常追溯')
 p.get_by_label('处理或复核说明').first.fill('RETEST')
 def select(name,value):L('#view-trace').get_by_label(name).first.select_option(value)
 nav('projects');p.get_by_label('待办筛选').select_option('lotDue')
 assert L('[data-project-card]').count()==1 and p.evaluate('Projects.summary().lotDue')==1,(L('[data-project-card]').count(),p.evaluate('Projects.summary()'))
 assert p.evaluate('''()=>{const d=Projects.data(),a=ProjectModel.agenda(d.state,d.trials,d);
   return a.length===1&&a[0].owner==='QA-TEST'&&a[0].due==='2026-01-01'}''')
 hit('批次管理');dlg('批次详情');status('结束')
 assert not p.evaluate("Projects.data().lotNotes.some(r=>r.stage==='结束')")
 dlg('关闭');nav('trace')
 select('复测证据',ids[1]);hit('复核完成')
 assert '超规格' in L('#view-trace').inner_text()
 select('复测证据',ids[2]);L('#view-trace').get_by_label('整改照片对比').first.select_option(index=1)
 hit('复核完成')
 check='Projects.data().state.batches[0].issues[0].log.at(-1)'
 assert p.evaluate(check+'.evidence.uid')==ids[2] and len(p.evaluate(check+'.photos'))==2
 assert p.evaluate(check+'.comparison.title')=='PAIR-B'
 assert p.evaluate(check+'.photoVersions')==[1,1]
 nav('projects');hit('批次管理');dlg('批次详情');dlg('照片 1')
 L('dialog input[capture]').set_input_files(sample())
 L('.photo-editor select').first.select_option(index=2);dlg('保存照片')
 expect(L('dialog .photo-grid article').nth(1)).to_be_visible();dlg('关闭')
 expect(L('.batch-book').get_by_role('button',name='照片 2',exact=True)).to_be_visible()
 dlg('关闭');hit('缺陷照片 · 3')
 dlg('缺陷对比');p.get_by_label('对比名称').fill('DRAFT-ONLY');p.keyboard.press('Escape')
 dlg('缺陷对比');assert p.get_by_label('对比名称').input_value()=='DRAFT-ONLY'
 dlg('放弃对比草稿')
 photo_id=p.evaluate(check+'.photos[0]')
 idx=p.evaluate('id=>Projects.data().photos.findIndex(t=>t.id===id)',photo_id)
 L('.photo-grid article').nth(idx).get_by_text('标注',exact=True).click()
 p.get_by_label('现场说明',exact=True).last.fill('CHANGED');dlg('保存标注')
 assert p.evaluate("id=>ProjectModel.picture(Projects.data(),id,1).note",photo_id)==''
 assert p.evaluate("id=>ProjectModel.picture(Projects.data(),id).version",photo_id)==2
 assert '已更新' in p.evaluate('ProjectModel.proof(Projects.data(),'+check+')')
 L('.photo-grid article').nth(idx).get_by_text('移除照片',exact=True).click();dlg('关闭')
 assert data('retainedPhotos.length')==1 and checkDoc()==3
 nav('trace')
 assert '原证据已留存' in screen() and p.evaluate("Projects.summary().actions")==0
 assert '已复核' in screen()
 print('Unified agenda, owner/date inheritance, return to filtered lot, count refresh, drafts, V1 evidence retained')
 nav('analysis');hit('下载 PDF 报告')
 assert not L('dialog input[type=checkbox]').is_checked()
 L('dialog input[type=checkbox]').check();L('dialog select').last.select_option('proof0')
 with p.expect_download(timeout=20000) as pdf:dlg('生成并下载')
 assert pdf.value.path().read_bytes().startswith(b'%PDF');dlg('关闭')
 nav('projects');hit('保存项目');expectSaved()
 with p.expect_download() as out:hit('导出当前项目')
 raw=out.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate('s=>ProjectStore.preview(s).length',raw)==1
 assert p.evaluate('''s=>{const d=JSON.parse(s);d.retainedPhotos[0].version=5;
  try{ProjectModel.decode(JSON.stringify(d));return false}catch{return true}}''',raw)
 p.evaluate('''async()=>{for(let i=0;i<6;i++){Projects.save(true);await Projects.flush()}}''')
 db=p.evaluate('''async()=>{
  await Projects.flush();
  const S=ProjectStore,id=Projects.scope(),d=Projects.data(),rows=(await S.all()).filter(x=>x.id===id);
  const files=new Set([...d.photos,...d.retainedPhotos].map(p=>p.jpeg)),last=rows.at(-1);
  const item=await S.read(id,last.rev);
  if(item.raw!==await AttachmentStore.hydrate(id))throw Error('roundtrip');
  const db=await new Promise(resolve=>{const r=indexedDB.open('coating-projects');r.onsuccess=()=>resolve(r.result)});
  const get=request=>new Promise(resolve=>{request.onsuccess=()=>resolve(request.result)});
  const tx=db.transaction(['attachments','revisions']),[media,revs]=await Promise.all([get(tx.objectStore('attachments').getAll()),get(tx.objectStore('revisions').getAll())]);
  const write=fn=>new Promise((resolve,reject)=>{
    const tx=db.transaction(['attachments','revisions'],'readwrite');
    tx.oncomplete=resolve;tx.onabort=reject;fn(tx.objectStore('attachments'),tx.objectStore('revisions'));
  });
  const f=media.find(f=>f.id===id);
  await write(a=>a.delete([id,f.hash]));
  let rejected=false;
  try{await S.read(id,last.rev)}catch{rejected=true}
  if(!rejected||await AttachmentStore.hydrate(id)!==item.raw)throw Error('missing');
  await S.scan();await S.read(id,last.rev);
  const legacy={...revs.at(-1),raw:item.raw};
  delete legacy.refs;delete legacy.bodyBytes;
  await write((a,r)=>r.put(legacy));
  const put=IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put=function(...args){if(this.name==='revisions')throw new DOMException('Full','QuotaExceededError');return put.apply(this,args)};
  let rollback=false;
  try{await S.compact(id)}catch{rollback=true}finally{IDBObjectStore.prototype.put=put}
  if(!rollback||(await S.read(id,last.rev)).raw!==item.raw)throw Error('rollback');
  db.close();
  const copy=await S.restore(id,last.rev);
  const restored=await S.read(copy.id,copy.rev);
  if(!ProjectModel.decode(restored.raw).retainedPhotos.length)throw Error('copy');
  await S.remove(copy.id,copy.rev);
  await S.compact(id);
  if((await S.read(id,last.rev)).raw!==item.raw)throw Error('compact');
  return [rows.length,media.filter(f=>f.id===id).length===files.size,revs.every(r=>!r.raw.includes('data:image/jpeg')),rows.every(x=>x.attachments>0&&!x.missing)];
 }''')
 assert db==[5,True,True,True],db
 print('Five revisions, one body per distinct photo, exported copy, isolated restore, cleanup and compaction passed')
 # A legacy project with a missing evidence photo must not silently pass archive.
 p.evaluate('''()=>{Projects.savePart('retainedPhotos',[])}''')
 assert checkDoc()==3 and p.evaluate("Projects.summary().proofDue===1&&Projects.summary().lotDue===1")
 nav('projects');hit('归档项目')
 assert '证据缺失' in L('dialog[open]').inner_text()
 dlg('核对证据');hit('记录缺图处置')
 p.get_by_label('处置说明',exact=True).fill('SYNTHETIC-CHECK');dlg('保存处置')
 expect(L('.view.active')).to_contain_text('缺图已说明')
 assert p.evaluate('!Projects.saving()&&!Projects.failed()&&Projects.summary().proofDue===0')
 assert checkDoc()==3
 print('Missing evidence, archive gate and separate disposition passed')
 nav('projects');hit('中止项目');hit('查看归档')
 L('dialog[open] summary').filter(has_text='分析 ').last.click()
 assert 'SYNTHETIC-CHECK' in L('dialog[open]').inner_text()
 L('dialog[open]').get_by_role('button',name='照片 2 · V1',exact=True).last.click()
 expect(L('dialog[open]').last.locator('img').first).to_be_visible()
 dlg('关闭');dlg('关闭')
 print('Read-only evidence version and missing photo note verified')
 new('LARGE-1643');nav('experiment')
 setfields(Batch='TEST-1643',Speed=25,Flow=1500,Width=1200,Wet=50,Gap=90,Dry=21,Defect=1)
 L('#expStatus').select_option('stable');hit('保存试验')
 p.evaluate('''()=>{const d=Projects.data(),a=d.trials[0];Projects.savePart('trials',[a,...Array.from({length:11},(_,i)=>({...a,repeatOf:a.uid,defect:i*.2,uid:crypto.randomUUID()})),{...a,uid:crypto.randomUUID(),gap:110,process:{...a.process,gap:110},mode:'adjust',repeatOf:a.uid,originTrial:a.uid,why:'CHECK'}])}''')
 assert checkDoc()==13
 assert p.evaluate("""()=>{
  const d=JSON.parse(ProjectModel.encode(Projects.data()));
  d.trials.at(-1).process.gap=90;
  try{ProjectModel.decode(JSON.stringify(d));return false;}catch(e){return /试次快照不一致/.test(e.message);}
 }""")
 nav('projects');hit('批次管理');dlg('批次详情')
 assert L('.lot-compact').count()==12 and L('.batch-book').evaluate('d=>d.scrollHeight')<2500
 print('13 readings at 375px',L('.batch-book').evaluate('d=>[d.scrollHeight,d.clientHeight]'))
 for width in [320,375,430,820,1280]:
  p.set_viewport_size(dict(width=width,height=812))
  assert L('.batch-book').evaluate('d=>d.scrollWidth<=d.clientWidth+1'),width
 p.set_viewport_size(dict(width=375,height=812))
 status('结束')
 L('.lot-compact summary').last.click()
 L('.batch-book').get_by_text('单次规格核对',exact=True).last.click()
 L('dialog[open]').last.get_by_label('规格上限').fill('20');dlg('保存核对')
 nav('projects');hit('批次管理')
 p.get_by_label('批次状态').select_option('需重新跟进');dlg('批次详情');dlg('恢复跟进')
 assert data('lotNotes[0].stage')=='跟进中' and data('lotNotes[0].history.length')==1
 dlg('本批历史与趋势')
 hit('用筛选结果查看趋势');assert '工况不同' in screen()
 p.get_by_label('按相同工况').select_option(index=1)
 assert '排除 1 次' in screen(),screen()[:500]
 hit('用筛选结果查看趋势');assert '共 12 点' in screen()
 assert p.evaluate('FieldSession.handleBack()')
 assert L('.batch-book').is_visible() and not errors,errors
 print('Reopen ended lot, compact mobile history, 12+1 process filter and back passed')
 assert all(m=='GET' and not any(x in u for x in ['LOT-X-1641','DEMO-BATCH','R-001','QA-TEST']) for m,u in requests)
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
