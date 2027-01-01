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
 def change(k,value):L('#calcField-'+k).fill(str(value))
 def goBack():hit('返回试验','body');expect(L('#view-experiment')).to_be_visible()
 def expectSaved():
  p.wait_for_function("Projects.live()&&!Projects.dirty()&&!Projects.failed()")
 # Independent drafts never cross the active product or get copied to a new project.
 nav('experiment');setfields(Batch='TAB-ONLY',Speed=19)
 p.reload();assert v('Batch')=='TAB-ONLY'
 new('FIELD-164')
 hit('记试验');assert not v('Batch')
 for w in (320,375,390,412,768):
  p.set_viewport_size(dict(width=w,height=812))
  p.evaluate('FieldSession.focus()')
  assert p.evaluate('''()=>{const a=expSave.getBoundingClientRect(),dock=document.getElementById("pwaDock")||mobileDock,b=dock.getBoundingClientRect();
   return document.documentElement.scrollWidth<=innerWidth&&a.top>0&&a.bottom<=b.top&&a.height>=44}'''),w
 p.set_viewport_size(dict(width=375,height=812))
 setfields(Batch='LOCAL-164',Speed=30,Flow=1800,Width=1200,Wet=50,Dry=21.6,Gap=90,Defect=0.9,Note='NOTE-164')
 L('#expStatus').select_option('stable')
 hit('保存草稿');expectSaved()
 p.reload();assert v('Batch')=='LOCAL-164' and v('Note')=='NOTE-164'
 assert p.evaluate("Projects.live().name==='FIELD-164'")
 print('Four phone widths, tablet, tab restore, project reload and workspace isolation passed')
 hit('查材料');L('#chemQ').fill('108-88-3')
 hit('自定义标签','#chemPanel')
 L('dialog input').first.fill('CT164-TEST')
 L('dialog input').last.fill('LOT-164')
 dlg('保存标签');expect(L('dialog [role=status]')).to_contain_text('已保存');dlg('关闭')
 hit('扫码查料');L('dialog input:not([type=file])').fill('CT164-TEST')
 dlg('查询材料');dlg('加入本次试验')
 expect(L('#trialBack')).to_contain_text('用料 1')
 hit('带入计算','#chemPanel');goBack()
 assert v('Note')=='NOTE-164' and v('Defect')=='0.9'
 expect(L('.trial-mats')).to_contain_text('LOT-164')
 hit('湿膜泵速');hit('读取试验工况')
 assert L('#calcField-speed').input_value()=='30' and L('#calcField-width').input_value()=='1.2'
 change('coverage',80)
 expect(p.get_by_role('button',name='核对并带回试验',exact=True)).to_be_disabled()
 change('coverage',100);change('speed',25)
 accept[0]=False;hit('核对并带回试验');accept[0]=True
 assert L('#view-calc').is_visible() and v('Dry')=='21.6'
 hit('核对并带回试验');expect(L('#view-experiment')).to_be_visible()
 assert v('Flow')=='1500' and v('Speed')=='25' and v('Batch')=='LOCAL-164'
 assert v('Status')=='retest' and not any(v(k) for k in ['Gap','Dry','Defect','Note'])
 expectSaved();p.reload();hit('撤回带入')
 assert v('Dry')=='21.6' and v('Speed')=='30' and v('Status')=='stable'
 hit('供液计算')
 for k,value in dict(width=1200,speed=25,rho=1.08,solid=40,coat=21.6,waste=20).items():change(k,value)
 hit('核对并带回试验');expect(L('#view-experiment')).to_be_visible();assert v('Flow')=='1500' and v('Wet')=='50'
 setfields(Gap=86,Dry=21.6,Defect=0.2)
 hit('保存试验');expect(L('#expMessage')).to_contain_text('LOCAL-164')
 assert p.evaluate("Projects.data().trials[0].field.materials[0].lot==='LOT-164' && !TrialStudio.field().materials")
 hit('用料与来源');expect(L('dialog')).to_contain_text('LOT-164')
 assert p.evaluate("Projects.data().trials[0].field.calculation.output.Flow===1500")
 L('dialog summary').filter(has_text='计算来源').click()
 expect(L('dialog')).to_contain_text('带入 1500');dlg('关闭')
 print('Material snapshot, calculation round-trip, cancel, net vs gross flow, restore and commit passed')
 setfields(Batch='NEXT',Dry=25,Defect=1,Gap=79,Note='NEXT-NOTE')
 hit('沿用上批工况')
 assert not any(v(k) for k in ['Batch','Dry','Defect','Gap','Note'])
 hit('撤回带入');assert v('Batch')=='NEXT'
 hit('查材料');p.go_back();expect(L('#view-experiment')).to_be_visible()
 assert v('Batch')=='NEXT'
 hit('查材料');p.reload()
 assert v('Batch')=='NEXT' and L('#view-experiment').is_visible()
 nav('projects');hit('保存项目');p.reload()
 nav('dashboard');hit('继续试验草稿');assert v('Batch')=='NEXT'
 nav('projects')
 with p.expect_download() as out:hit('导出当前项目')
 raw=out.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate('''s=>{const d=ProjectModel.decode(ProjectStore.preview(s)[0].raw);
  return d.state.trialDraft.values.includes('NEXT-NOTE')&&d.trials[0].field.materials[0].lot==='LOT-164';}''',raw)
 assert p.evaluate('''s=>{const d=JSON.parse(s);d.trials[0].field.materials[0].lot='A'.repeat(49);
  try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}}''',raw)
 nav('experiment')
 p.evaluate('''()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
  if(k.startsWith(ProjectModel.prefix))throw new DOMException('QuotaExceededError');return set.call(this,k,v);}}''')
 hit('保存试验')
 assert v('Batch')=='NEXT' and v('Dry')=='25' and p.evaluate("Projects.data().trials.length===1 && Projects.failed()")
 print('History restore, module reload, recent project, export migration, invalid data and quota rollback passed')
 assert not errors,errors
 assert all(m=='GET' and not any(x in u for x in ['LOCAL-164','LOT-164','FIELD-164','CT164-TEST','NEXT-NOTE','TAB-ONLY']) for m,u in requests)
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
