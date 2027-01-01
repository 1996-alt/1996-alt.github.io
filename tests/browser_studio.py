"""V16.4.4 offline field workflows with synthetic data only."""
from browser_field import Local, sample
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import os, threading, http.server
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect
from pypdf import PdfReader
import cv2, numpy as np

def exercise(b,url):
 c=b.new_context(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True)
 p=c.new_page();p.set_default_timeout(9000)
 errors=[];requests=[]
 p.on('pageerror',lambda e:errors.append(e.message))
 p.on('dialog',lambda d:d.accept())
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
 new('STUDIO-01')
 top='dialog[open]:last-of-type'
 def tap(name):hit(name,top)
 def leave():
  n=L('dialog[open]').count()
  tap('关闭');expect(L('dialog[open]')).to_have_count(n-1)
 def fit():
  assert L(top).evaluate('x=>x.scrollWidth<=x.clientWidth+1')
 nav('chem');L('#chemQ').fill('108-88-3')
 hit('自定义标签','#chemPanel')
 L(top+' input').nth(0).fill('CT-TEST-ALPHA')
 L(top+' input').nth(1).fill('TEST-ALIAS')
 L(top+' input').nth(2).fill('LOT-023')
 tap('保存标签')
 expect(L(top+' [role=status]')).to_contain_text('已保存')
 with p.expect_download() as link:L(top+' a[download]').click()
 data=link.value.path().read_bytes()
 matrix=cv2.imdecode(np.frombuffer(data,dtype=np.uint8),cv2.IMREAD_COLOR)
 assert cv2.QRCodeDetector().detectAndDecode(matrix)[0]=='CT-TEST-ALPHA'
 fit();leave();hit('工程标签')
 L('dialog input').fill('023');expect(L('dialog .scan-results')).to_contain_text('TEST-ALIAS')
 tap('编辑标签');expect(L(top+' canvas')).to_be_visible();leave();leave()
 hit('扫码查料')
 L('dialog input[type=file]:not([capture])').set_input_files(dict(name='label.png',mimeType='image/png',buffer=data))
 expect(L('dialog .scan-results')).to_contain_text('LOT-023')
 tap('查物性与计算');hit('带入计算','#chemPanel')
 assert L('#view-calc').is_visible()
 print('Label export, QR payload, search, offline scan and calculation passed')
 nav('experiment')
 def fill(data):
  for k,v in data.items():L('#exp'+k).fill(str(v))
 fill(dict(Speed=25,Flow=1500,Width=1200,Wet=50,Batch='OLD',Gap=70,Dry=17,Defect=1,Note='CLEAR'))
 L('#expStatus').select_option('stable')
 hit('试验模板');L(top+' input').fill('SET-01');tap('保存当前工况')
 expect(L(top+' [role=status]')).to_contain_text('已保存');fit();leave()
 fill(dict(Speed=30));hit('试验模板');tap('套用模板')
 assert L('#expSpeed').input_value()=='25' and L('#expStatus').input_value()=='retest'
 assert all(not L('#exp'+k).input_value() for k in ['Batch','Dry','Gap','Defect','Note'])
 expect(L('#fieldFast')).to_contain_text('1500 mL/min')
 def record(i):
  fill(dict(Batch='CHECK-'+str(i),Gap=80,Dry=20+i,Defect=i/5))
  hit('保存试验');hit('为本批拍照')
  L('dialog input[capture]').set_input_files(sample())
  L('.photo-editor select').first.select_option(index=1);tap('保存照片')
  expect(L('.photo-grid')).to_contain_text('CHECK-'+str(i))
 record(1)
 src=p.evaluate('Projects.data().photos[0].jpeg')
 tap('标注');cv=L('.mark-paper')
 expect(cv).to_be_visible()
 for i in range(4):
  L(top+' select').first.select_option(index=i)
  cv.scroll_into_view_if_needed()
  pos=cv.bounding_box();x,y=pos['x'],pos['y']
  if i==3:p.touchscreen.tap(x+55,y+50)
  else:
   p.mouse.move(x+20+i*24,y+20);p.mouse.down();p.mouse.move(x+130+i*15,y+106,steps=4);p.mouse.up()
 tap('撤销');tap('重做');expect(L(top+' small')).to_have_text('4 / 24')
 L(top+' textarea').fill('PHOTO-ONLY');fit();tap('保存标注')
 assert p.evaluate('Projects.data().photos[0].jpeg')==src
 tap('查看大图');tap('查看原图');assert L(top+' img').get_attribute('src')==src
 leave();leave()
 record(2);tap('缺陷对比');tap('交换 A / B')
 expect(L(top+' table')).to_contain_text('+0.2')
 for width in [320,390,768,1366]:
  p.set_viewport_size(dict(width=width,height=800));fit()
 p.set_viewport_size(dict(width=375,height=812))
 L(top+' textarea').fill('PAIR-ONLY');tap('保存对比');leave()
 record(3);leave()
 nav('projects');hit('保存项目')
 with p.expect_download() as d:hit('导出当前项目')
 raw=d.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate('''s=>{
  const r=ProjectStore.preview(s)[0],d=ProjectModel.decode(r.raw);
  return d.photos.length===3&&d.photoPair.note==='PAIR-ONLY'&&d.photos[2].marks.length===4&&
  d.fieldTemplates[0].values.Flow===1500&&d.materialCodes[0].alias==='TEST-ALIAS';
 }''',raw)
 assert p.evaluate('''s=>[x=>x.photos[2].marks[0].x=-3,x=>x.fieldTemplates[0].values.Speed=0,
    x=>x.photoPair.a=x.photoPair.b,x=>x.materialCodes[0].alias='a'.repeat(49)].every(change=>{
   const d=JSON.parse(s);change(d);
   try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}
 })''',raw)
 p.reload();hit('打开项目');hit('缺陷照片')
 tap('缺陷对比');expect(L(top+' textarea')).to_have_value('PAIR-ONLY')
 leave();leave()
 print('Templates, batch reset, touch and pointer marks, compare, restore and malformed imports passed')
 nav('analysis')
 def report(selection,brief=False):
  hit('下载 PDF 报告')
  assert not L(top+' input[type=checkbox]').is_checked()
  L(top+' input:not([type=checkbox])').fill('现场试验对比')
  if brief:L(top+' select').first.select_option('brief')
  if selection:
   L(top+' input[type=checkbox]').check()
   L(top+' select').last.select_option(selection)
  fit()
  with p.expect_download() as out:tap('生成并下载')
  pdf=PdfReader(out.value.path(),strict=True)
  pages=[page.images[0].image for page in pdf.pages]
  assert all(im.size==(1240,1754) for im in pages)
  if selection=='pair':
   img=np.array(pages[-1].convert('RGB'),dtype=np.int32)
   red=(img[:,:,0]>190)&(img[:,:,1]<125)
   assert red[:700,:620].sum()>300 and red[:700,620:].sum()<30
  leave();return len(pages)
 n=report(None);assert report('pair')==n+1 and report('all')>=n+1
 # Exercise repeated table headers and compact reports without any real field data.
 p.evaluate('''()=>{
   const d=Projects.data(),t=d.trials[0];
   const more=Array.from({length:75},(_,i)=>({...t,uid:crypto.randomUUID(),batch:'ROW-'+i}));
   Projects.savePart('trials',[...d.trials,...more]);
 }''')
 full=report(None);brief=report(None,True)
 assert full>=brief+2,(full,brief)
 print('Long table and brief PDF pages',full,brief)
 nav('projects');hit('缺陷照片 · 3')
 L('.photo-grid article').nth(1).get_by_role('button',name='移除照片').click()
 assert not p.evaluate('Projects.data().photoPair')
 leave()
 new('STUDIO-02')
 assert p.evaluate('!Projects.data().fieldTemplates?.length&&!Projects.data().materialCodes?.length&&!Projects.data().photos?.length')
 assert not errors,errors
 assert all(m=='GET' and not any(x in u for x in ['CHECK-','LOT-023','TEST-ALIAS','CT-TEST','PAIR-ONLY','PHOTO-ONLY','SET-01']) for m,u in requests)
 print('PDF opt-in scopes and rendered marks, removal, isolation and network checks passed')
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
