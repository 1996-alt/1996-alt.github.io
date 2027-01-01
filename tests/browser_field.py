"""Offline field checks. Requires Playwright, Pillow, OpenCV and pypdf. Synthetic input only."""
from pathlib import Path
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import base64, io, json, os, threading, http.server
import cv2
from PIL import Image,ImageDraw
from pypdf import PdfReader
from access_helper import unlock
from playwright.sync_api import sync_playwright,expect
os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass

def sample():
 img=Image.new('RGB',(1500,900),'#dae5e9')
 draw=ImageDraw.Draw(img)
 draw.line([(80,100),(1100,750)],fill='#35809a',width=12)
 exif=Image.Exif();exif[270]='REMOVE-TEST-EXIF'
 buf=io.BytesIO();img.save(buf,format='JPEG',exif=exif)
 return dict(name='test.jpg',mimeType='image/jpeg',buffer=buf.getvalue())

def qr():
 mat=cv2.QRCodeEncoder_create().encode('CAS:108-88-3')
 img=cv2.resize(cv2.copyMakeBorder(mat,5,5,5,5,cv2.BORDER_CONSTANT,value=255),None,fx=10,fy=10,interpolation=cv2.INTER_NEAREST)
 return dict(name='qr.png',mimeType='image/png',buffer=cv2.imencode('.png',img)[1].tobytes())

def barcode():
 # Code 128 C, data 00 01 02, checksum 10.
 parts=['211232','212222','222122','222221','221312','2331112']
 x=60;img=Image.new('L',(500,200),255);draw=ImageDraw.Draw(img)
 for i,n in enumerate(''.join(parts)):
  w=int(n)*4
  if not i%2:draw.rectangle([x,15,x+w-1,184],fill=0)
  x+=w
 buf=io.BytesIO();img.save(buf,format='PNG')
 return dict(name='code.png',mimeType='image/png',buffer=buf.getvalue())

def exercise(b,url):
 c=b.new_context(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True)
 p=c.new_page();p.set_default_timeout(9000)
 errors=[];requests=[]
 p.on('pageerror',lambda e:errors.append(e.message))
 p.on('dialog',lambda d:d.accept())
 p.on('request',lambda r:requests.append((r.method,r.url)))
 L=p.locator
 def hit(n,scope='.view.active'):L(scope).get_by_role('button',name=n,exact=True).first.click()
 def dlg(n):hit(n,'dialog[open]')
 def nav(k):L('#openRail').click();L('#sideNav [data-key='+k+']').click()
 def close():dlg('关闭');p.wait_for_selector('dialog[open]',state='detached')
 def new(name):
  nav('projects');p.get_by_label('新项目名称').fill(name);hit('新建空白项目')
 def scanFile(f):L('dialog input[type=file]:not([capture])').set_input_files(f)
 def savePDF(photos):
  hit('下载 PDF 报告')
  check=L('dialog input[type=checkbox]')
  assert not check.is_checked()
  if photos:check.check()
  with p.expect_download() as out:dlg('生成并下载')
  pdf=PdfReader(out.value.path(),strict=True)
  for page in pdf.pages:
   assert len(page.images)==1 and page.images[0].image.size==(1240,1754)
   assert abs(float(page.mediabox.height)-841.89)<.1
  close()
  return len(pdf.pages)
 p.goto(url,timeout=70000)
 unlock(p)
 p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=95000)
 assert p.evaluate('APP_VERSION.v').endswith('public-' + NAME)
 c.set_offline(True);p.reload()
 new('FIELD-TEST1')
 hit('扫码查料');scanFile(qr())
 expect(L('dialog .scan-results')).to_contain_text('甲苯')
 dlg('查物性与计算')
 assert L('#chemQ').input_value()=='108-88-3' and L('#chemPanel .mat-item').count()==1
 hit('带入计算','#chemPanel');assert L('#view-calc').is_visible()
 nav('chem')
 hit('扫码查料')
 L('dialog input:not([type=file])').fill('https://example.invalid/')
 dlg('查询材料');expect(L('dialog [role=status]')).to_contain_text('未打开')
 scanFile(barcode())
 expect(L('dialog input:not([type=file])').first).to_have_value('000102')
 L('dialog .scan-results input').fill('108-88-3')
 dlg('关联 甲苯 · 溶剂')
 expect(L('dialog [role=status]')).to_contain_text('本工程关联')
 close()
 # The image stream simulates a camera without accessing a real sensor.
 qrdata=base64.b64encode(qr()['buffer']).decode()
 p.evaluate("""async s=>{
  const pic=new Image();pic.src='data:image/png;base64,'+s;await pic.decode();
  const cv=document.createElement('canvas');cv.width=cv.height=pic.width;
  navigator.mediaDevices.getUserMedia=async args=>{
   if(args.audio!==false)throw Error();
   const stream=cv.captureStream(10);
   window.testTrack=stream.getVideoTracks()[0];
   setTimeout(()=>cv.getContext('2d').drawImage(pic,0,0),100);return stream;
  }
 }""",qrdata)
 hit('扫码查料');dlg('开启相机')
 expect(L('dialog .scan-results')).to_contain_text('甲苯')
 assert p.evaluate('testTrack.readyState')=='ended'
 close()
 nav('dashboard');hit('全局参数')
 for k,v in [('有效涂宽 mm',1200),('线速 m/min',25),('涂布量',50),('质量固含 %',40),('湿液密度 g/cm³',1.08)]:
  L('dialog [aria-label="'+k+'"]').fill(str(v))
 dlg('保存参数');hit('记试验')
 hit('带入全局工况');assert L('#expFlow').input_value()=='1500'
 assert L('#expWidth').input_value()=='1200' and L('#expDry').input_value()==''
 expect(L('#fieldFast')).to_contain_text('1500 mL/min')
 for k,v in [('Batch','B-0001'),('Dry',21.6),('Gap',85),('Defect',0.4)]:L('#exp'+k).fill(str(v))
 L('#expStatus').select_option('stable');hit('保存试验')
 hit('为本批拍照')
 L('.field-dialog input[capture]').set_input_files(sample())
 L('.photo-editor select').first.select_option(index=1)
 L('.photo-editor input').fill('EDGE-X')
 L('.photo-editor textarea').fill('FIELD-NOTE')
 dlg('保存照片')
 expect(L('.photo-grid')).to_contain_text('B-0001')
 assert L('.field-dialog').evaluate('x=>x.scrollWidth<=x.clientWidth')
 close()
 hit('沿用上批工况')
 assert L('#expDry').input_value()==L('#expDefect').input_value()==L('#expGap').input_value()==''
 assert L('#expFlow').input_value()=='1500'
 assert not p.evaluate('Projects.data().trials[0].example')
 nav('projects');hit('保存项目')
 p.evaluate('ProjectStore.flush()')
 assert not p.evaluate('ProjectStore.status()')
 data=p.evaluate('Projects.data().photos[0]')
 assert data['trial']==p.evaluate('Projects.data().trials[0].uid')
 photo=Image.open(io.BytesIO(base64.b64decode(data['jpeg'].split(',')[1])))
 assert not photo.getexif() and max(photo.size)<=1280
 with p.expect_download() as d:hit('导出当前项目')
 raw=d.value.path().read_text(encoding='utf-8-sig')
 assert p.evaluate("s=>{const r=ProjectStore.preview(s)[0];const d=JSON.parse(r.raw);return d.photos.length===1&&d.photos[0].trial===d.trials[0].uid&&d.materialCodes[0].code==='000102'}",raw)
 assert p.evaluate("""s=>{const d=JSON.parse(s);d.photos[0].jpeg='bad';try{ProjectModel.decode(JSON.stringify(d));return false;}catch{return true;}}""",raw)
 p.reload();hit('打开项目');hit('缺陷照片')
 expect(L('.photo-grid')).to_contain_text('EDGE-X')
 dlg('查缺陷');assert L('#view-defect').is_visible()
 nav('quality');L('#view-quality [aria-label="关联历史试验"]').select_option('0')
 L('#view-quality textarea').fill('1 2 3 4 5 6')
 L('#view-quality [aria-label="规格上限 USL"]').fill('5')
 hit('分析数据');nav('trace');hit('关联缺陷照片')
 expect(L('.photo-grid')).to_contain_text('FIELD-NOTE')
 close()
 nav('analysis')
 n=savePDF(False);assert savePDF(True)>n
 print('QR, Code 128, camera stream and release, calculation, quick trial, photos, redaction, trace and PDF passed')
 new('FIELD-TEST2');hit('缺陷照片');expect(L('.photo-grid')).to_contain_text('尚无照片');close()
 hit('扫码查料');dlg('本工程编码');expect(L('dialog [role=status]')).to_contain_text('0 个');close()
 hit('记试验');hit('沿用上批工况')
 expect(L('#fieldFast')).to_contain_text('没有同条件')
 for width in [320,390,768,1366]:
  p.set_viewport_size(dict(width=width,height=800))
  assert p.evaluate('document.documentElement.scrollWidth')<=width
 assert not errors,errors
 assert all(method=='GET' and all(t not in link for t in ['FIELD-TEST','FIELD-NOTE','B-0001','000102','example.invalid']) for method,link in requests)
 print('Project isolation, four widths and request inspection passed')
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:b.close();server.shutdown()
