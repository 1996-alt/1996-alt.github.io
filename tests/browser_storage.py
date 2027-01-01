"""Synthetic IndexedDB, transfer and failure tests. No real profiles or data."""
from pathlib import Path
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import os, secrets, http.server, threading
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect
os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass

def exercise(browser,url,local=True):
 errors=[]
 def new(block=False):
  c=browser.new_context(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
  p=c.new_page()
  p.set_default_timeout(15000)
  p.on('pageerror',lambda e:errors.append(e.message))
  p.on('dialog',lambda d:d.accept())
  if block:p.add_init_script("Object.defineProperty(window,'indexedDB',{value:undefined})")
  p.goto(url,timeout=60000)
  unlock(p)
  p.wait_for_function("document.querySelector('#packInfo.ready')",timeout=90000)
  assert p.evaluate('APP_VERSION.v').endswith('public-' + NAME)
  return p
 p=new()
 def hit(name,scope=None):
  (scope or p).get_by_role('button',name=name,exact=True).first.click()
 def nav(key):p.evaluate('k=>document.querySelector("#sideNav [data-key=\\""+k+"\\"]").click()',key)
 def add(name):
  nav('projects');p.get_by_label('新项目名称').fill(name);hit('新建空白项目');nav('projects')
 def flush():p.evaluate('ProjectStore.flush()')
 def logs():return p.evaluate('ProjectStore.all().then(a=>a.map(x=>[x.id,x.name,x.rev,x.pin]))')
 def import_file(data,name='test.coatpack'):
  p.locator('#storageCenter input[type=file]').set_input_files(dict(name=name,mimeType='application/octet-stream',buffer=data))
 def wait(text):expect(p.locator('#storageCenter .db-status')).to_contain_text(text)
 def load_panel():nav('admin');hit('数据管理');p.locator('#storageCenter input[type=search]').wait_for()
 add('CHECK-ONE');hit('保留备份');flush()
 assert logs()[-1][3]
 for i in range(8):
  p.get_by_label('项目名称',exact=True).fill('CHECK-'+str(i));hit('保存项目');flush()
 rows=logs()
 assert len(rows)==6 and rows[0][3] and rows[-1][1]=='CHECK-7',rows
 hit('返回临时工作区')
 add('SECOND')
 hit('返回临时工作区');flush()
 load_panel()
 cards=p.locator('.db-item')
 expect(cards).to_have_count(2)
 card=cards.filter(has_text='CHECK-7')
 hit('移出工作区',card);wait('移出工作区')
 assert p.evaluate('ProjectStore.inventory().working.size')==1
 p.reload();expect(cards).to_have_count(2)
 hit('放回工作区',card);wait('放回工作区')
 assert p.evaluate('ProjectStore.inventory().working.size')==2
 card.locator('summary').click()
 hit('恢复副本',card.locator('.db-version').last);wait('独立副本')
 expect(cards).to_have_count(3)
 assert any(r[1]=='CHECK-ONE · 恢复' for r in logs())
 hit('删除整组备份',cards.filter(has_text='CHECK-ONE · 恢复'))
 hit('确认永久删除');wait('已移除')
 expect(cards).to_have_count(2)
 card.locator('summary').click()
 hit('删除此版',card);wait('已清理')
 assert len(logs())==6
 p.get_by_label('检索数据库工程').fill('SECOND');expect(cards).to_have_count(1)
 p.get_by_label('检索数据库工程').fill('')
 hit('选择当前结果');hit('加密迁移 2 项')
 hit('设置迁移口令')
 secret=secrets.token_urlsafe(20)
 p.get_by_label('备份口令').fill(secret);p.get_by_label('重复口令').fill(secret)
 with p.expect_download() as d:hit('下载加密副本')
 raw=d.value.path().read_bytes()
 assert d.value.suggested_filename.endswith('.coatpack') and b'SECOND' not in raw
 assert secret not in p.evaluate('JSON.stringify(localStorage)')
 assert p.evaluate('document.documentElement.scrollWidth')<=375
 p.context.close()
 print('Automatic retention, pinned version, history recovery, move out/back, cleanup and transfer export passed')
 p=new();nav('admin')
 p.context.set_offline(True)
 p.locator('#storageCenter input[type=file]').wait_for(state='attached')
 import_file(raw)
 p.get_by_label('备份口令').fill(secret);hit('解密并核对')
 hit('取消',p.locator('.storage-dialog'));assert logs()==[]
 import_file(raw);p.get_by_label('备份口令').fill(secret);hit('解密并核对');hit('导入数据库')
 wait('已迁移 2 项')
 copies=logs();assert len(copies)==2 and not {r[0] for r in rows}&{r[0] for r in copies}
 assert p.evaluate('ProjectStore.inventory().working.size')==0
 hit('放回工作区',p.locator('.db-item').filter(has_text='SECOND'));wait('已放回工作区')
 nav('projects');hit('打开项目');assert 'SECOND' in p.locator('.view.active').inner_text()
 nav('projects');hit('返回临时工作区');load_panel()
 assert p.evaluate("""async()=>{
  const [item]=await ProjectStore.all();
  const entry=await ProjectStore.read(item.id,item.rev),rows=ProjectStore.preview(entry.raw);
  const n=(await ProjectStore.all()).length;
  try{await ProjectStore.insert([...rows,...rows]);return false;}catch{}
  if((await ProjectStore.all()).length!==n)return false;
  try{ProjectStore.preview(JSON.stringify({type:'coating-move/1',projects:[entry.raw,'{}']}));return false;}catch{}
  return true;
 }""")
 p.context.close()
 print('Separate offline profile, cancel and confirm, fresh IDs, malformed bundle and atomic rollback passed')
 if local:
  p=new(True);add('NO-DB');hit('保存项目')
  load=p.locator('[data-db-status]');expect(load.first).to_contain_text('不可用')
  with p.expect_download() as d:hit('导出当前项目')
  assert b'NO-DB' in d.value.path().read_bytes()
  p.context.close()
  p=new()
  add('QUOTA');hit('保存项目');flush()
  original=logs()
  p.evaluate("""()=>{window.original=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(){throw new DOMException('Full','QuotaExceededError')}}""")
  p.get_by_label('项目名称',exact=True).fill('QUOTA-NEW');hit('保存项目');flush()
  expect(p.locator('[data-db-status]').first).to_contain_text('空间不足')
  assert logs()==original
  p.evaluate("()=>{IDBObjectStore.prototype.add=window.original}")
  load_panel();hit('重新核对');wait('已核对')
  assert logs()[-1][1]=='QUOTA-NEW'
  nav('projects');hit('返回临时工作区')
  assert p.evaluate("""async()=>{
   const S=ProjectStore,r=(await S.all()).at(-1);
   const k=ProjectModel.prefix+r.id;
   const old=JSON.parse(localStorage.getItem(k));old.meta.rev++;old.meta.name='RACE';
   localStorage.setItem(k,JSON.stringify(old));
   try{await S.park(r.id,r.rev);return false;}catch{}
   return JSON.parse(localStorage.getItem(k)).meta.name==='RACE';
  }""")
  p.context.close()
  print('Unavailable IndexedDB, simulated quota, backup retry and version guard passed')
 assert not errors,errors

if __name__=='__main__':
 http.server.ThreadingHTTPServer.request_queue_size=96
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
  try:exercise(browser,'http://127.0.0.1:'+str(server.server_port)+'/')
  finally:browser.close();server.shutdown()
