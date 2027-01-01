"""V16 mobile checks. Fresh isolated profiles and synthetic project data only."""
from pathlib import Path
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect
import os, http.server, threading, secrets
os.chdir(Path(__file__).resolve().parents[1])
class Local(http.server.SimpleHTTPRequestHandler):
 phase=0
 def log_message(self,*args):pass
 def copyfile(self,source,outputfile):
  try:super().copyfile(source,outputfile)
  except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass  # interrupted SW install
 def do_GET(self):
  path=self.path.split('?')[0]
  if self.phase and path=='/sw.js':
   body=Path('sw.js').read_bytes().replace(b"const CACHE=PREFIX+'",b"const CACHE=PREFIX+'test-")
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(body)
  elif self.phase==1 and path=='/assets/mobile.css':
   self.send_response(200);self.end_headers();self.wfile.write(b'incomplete')
  else:super().do_GET()

def exercise(b,url,local):
 c=b.new_context(viewport=dict(width=375,height=812),has_touch=True,is_mobile=True)
 errors=[];outgoing=[]
 c.on('page',lambda p:p.on('pageerror',lambda e:errors.append(e.message)))
 c.on('request',lambda r:outgoing.append((r.method,r.url)))
 p=c.new_page();p.set_default_timeout(18000)
 L=p.locator
 p.on('dialog',lambda d:d.accept())
 p.goto(url,wait_until='domcontentloaded',timeout=70000)
 unlock(p)
 p.wait_for_function('navigator.serviceWorker.controller && document.querySelector("#packInfo.ready")',timeout=100000)
 assert p.evaluate('APP_VERSION.v').endswith('public-' + NAME)
 cache=p.evaluate('caches.keys()')
 assert len(cache)==1,cache
 dock=lambda k:p.evaluate('key=>document.querySelector("#sideNav [data-key=\\""+key+"\\"]").click()',k)
 hit=lambda n:p.get_by_role('button',name=n,exact=True).first.click()
 assert L('#mobileDock button').count()==5
 assert L('#pwaDock button').count()==5
 dock('admin')
 assert '离线包就绪' in L('#packInfo').inner_text()
 assert p.evaluate("document.querySelector('link[rel=manifest]').href").endswith('/manifest.webmanifest')
 session=c.new_cdp_session(p)
 session.send('Page.enable')
 manifest=session.send('Page.getAppManifest')
 assert not manifest['errors'],manifest['errors']
 info=session.send('Page.getInstallabilityErrors')['installabilityErrors']
 print('Manifest / browser installability',info)
 assert all(e['errorId']=='in-incognito' for e in info)
 p.evaluate("()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>Promise.resolve();e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)}")
 hit('安装到桌面');hit('查看安装步骤')
 assert L('#installGuide').evaluate('x=>x.open')
 c.set_offline(True)
 response=p.reload(wait_until='domcontentloaded')
 assert response.from_service_worker
 p.wait_for_selector('#packInfo.ready')
 assert '离线包就绪' in L('#packInfo').inner_text()
 assert p.evaluate("fetch('./sw.js',{cache:'no-store'}).then(()=>false).catch(()=>true)")
 dock('dashboard');p.wait_for_selector('#mobileStatus.ready')
 dock('chem');L('#chemQ').fill('108-88-3');expect(L('#chemCount')).to_contain_text('1 条')
 dock('calc');hit('切换计算工具');assert L('#calcNav button').count()==72
 L('#calcSearch').fill('配方综合计算')
 L('#calcNav button').first.click()
 assert not L('#calcNav').is_visible() and L('#calcField-w1').is_visible()
 L('#calcField-w1').fill('75')
 dock('dashboard');hit('记试验');assert L('#view-experiment').is_visible()
 dock('calc');assert L('#calcField-w1').input_value()=='75'
 dock('projects');L('[aria-label="新项目名称"]').fill('TEST-OFFLINE');hit('新建空白项目')
 dock('projects');hit('保存项目')
 hit('加密导出')
 secret=secrets.token_urlsafe(24)
 pw=p.get_by_label('备份口令')
 pw.fill(secret);p.get_by_label('重复口令').fill('a');hit('下载加密副本')
 expect(L('.lock-error')).to_contain_text('不一致')
 p.get_by_label('重复口令').fill(secret)
 with p.expect_download() as pending:hit('下载加密副本')
 data=pending.value.path().read_bytes()
 assert data.startswith(b'COAT-LOCK-1') and b'TEST-OFFLINE' not in data
 assert secret not in p.evaluate('JSON.stringify(localStorage)')
 count=lambda:p.evaluate('Object.keys(localStorage).filter(x=>x.startsWith("coating.project.v15.1.")).length')
 def restore(buf,phrase):
  L('#view-projects input[type=file]').set_input_files(dict(name='trial.coat',mimeType='application/octet-stream',buffer=buf))
  pw.fill(phrase);hit('解密并核对')
 for buf,phrase in [(data,'wrong'),(data[:-1]+bytes([data[-1]^1]),secret)]:
  restore(buf,phrase)
  expect(L('.lock-error')).to_contain_text('未写入')
  assert count()==1
  L('dialog.lockbox').get_by_text('取消').click()
 restore(data,secret)
 expect(L('#view-projects')).to_contain_text('已导入独立副本')
 assert count()==2
 p.goto(url+'index.html?view=projects')
 assert L('[data-project-card]').count()==2
 hit('打开项目');dock('dashboard');hit('看报告')
 with p.expect_download() as download:hit('下载工程总结')
 assert '工程总结' in download.value.path().read_text(encoding='utf-8-sig')
 for dest,sel in [('integrated.html#reportCard','#reportCard'),('index.html?view=calc&calc=glue','#calcField-w1'),('index.html?view=chem','#chemQ'),('charts/solvent-lel.html','body'),('twin/coating-line-cockpit.html','body')]:
  r=p.goto(url+dest,wait_until='load')
  assert r and r.ok and r.from_service_worker and L(sel).is_visible(),dest
 p.goto(url)
 assert count()==2
 assert all('TEST-OFFLINE' not in path and method=='GET' for method,path in outgoing)
 keys=p.evaluate('async()=> (await (await caches.open((await caches.keys())[0])).keys()).map(k=>k.url)')
 import re,json
 manifest=json.loads(re.search(r'const FILES=(\{[\s\S]+?\n\});',Path('sw.js').read_text(encoding='utf-8'))[1])
 assert set(keys)=={url+name for name in manifest} and url+'version.json' not in keys and all('?' not in k and k.startswith(url) for k in keys)
 for width in [320,375,430,768]:
  p.set_viewport_size(dict(width=width,height=800))
  for m in ['dashboard','chem','calc','projects','admin']:
   dock(m);assert p.evaluate('document.documentElement.scrollWidth')<=width,(width,m)
 print('Offline first launch, navigation, material lookup, calculator draft, project reload, encrypted recovery, report, subpages and 4 widths passed')
 if local:
  c.set_offline(False)
  p.evaluate('async()=>{const cache=await caches.open((await caches.keys())[0]);await cache.delete("./assets/app-180.png");window.dispatchEvent(new Event("pageshow"));}')
  expect(L('#packInfo')).to_contain_text('不完整',timeout=10000)
  L('#updateApp').click();expect(L('#packInfo')).to_contain_text('离线包就绪',timeout=30000)
  Local.phase=1
  p.evaluate("""async()=>{const r=await navigator.serviceWorker.ready;return new Promise((resolve,reject)=>{
   setTimeout(()=>reject(Error('interrupted update timed out')),40000);
   r.onupdatefound=()=>{const w=r.installing;w.onstatechange=()=>{if(w.state==='redundant')resolve(true);};};r.update().catch(reject);
  })}""")
  assert not p.evaluate('navigator.serviceWorker.ready.then(r=>!!r.waiting)')
  c.set_offline(True);p.goto(url);p.wait_for_selector('#mobileStatus.ready');assert count()==2
  Local.phase=2;c.set_offline(False)
  # The package is unchanged since the failed install. Retry without losing the open project.
  dock('admin');L('#updateApp').click()
  expect(L('#packInfo')).to_contain_text('新版已备好',timeout=50000)
  assert p.evaluate('navigator.serviceWorker.controller.state')=='activated'
  p.close()
  p=c.new_page();p.goto(url)
  p.wait_for_function("caches.keys().then(a=>a.length===1 && a[0].includes('-test-'))",timeout=25000)
  assert count()==2
  print('Missing-file repair, interrupted update, waiting, close/reopen upgrade and project retention passed')
 assert not errors,errors
 c.close()

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(b,'http://127.0.0.1:'+str(server.server_port)+'/',True)
  finally:b.close();server.shutdown()
