"""Offline, non-destructive recovery of synthetic revision sets, including near-limit photos."""
from http.server import ThreadingHTTPServer
import os
import secrets
import threading

from playwright.sync_api import sync_playwright, expect
from access_helper import unlock
from browser_access import Local


def exercise(browser, url):
    errors = []
    password = secrets.token_urlsafe(20)

    def new():
        c = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
        page = c.new_page()
        page.set_default_timeout(30000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: errors.append(r.status) if r.status >= 400 and 'favicon' not in r.url else None)
        page.goto(url, timeout=70000)
        unlock(page)
        page.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
        c.set_offline(True)
        page.reload()
        page.wait_for_function('!!window.ProjectStore')
        return page

    def nav(key):
        p.evaluate("k=>document.querySelector('#sideNav [data-key='+k+']').click()", key)

    def hit(name, scope=None):
        (scope or p).get_by_role('button', name=name, exact=True).first.click()

    def password_form():
        p.get_by_label('备份口令').fill(password)
        p.get_by_label('重复口令').fill(password)

    def db():
        return p.evaluate('ProjectStore.all().then(a=>a.map(x=>[x.id,x.rev,x.pin,x.attachments]))')

    p = new()
    nav('projects')
    p.get_by_label('新项目名称').fill('TEST-MOVE')
    hit('新建空白项目')
    p.wait_for_function('Projects.live()')
    origin = p.evaluate("""async()=>{
      const P=Projects,S=ProjectStore,M=ProjectModel,d=P.data();
      const t={uid:M.id(),time:M.now(),batch:'T',speed:25,width:1200,wet:50,flow:1500,
        dry:21.6,defect:1,gap:92,status:'stable',context:d.meta.context};
      d.trials=[t];
      const c=document.createElement('canvas');
      c.width=320;c.height=220;
      const ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height);
      let x=31;
      for(let i=0;i<img.data.length;i+=4){
        x=(x*16807)%2147483647;
        img.data.set([x&255,(x>>8)&255,(x>>16)&255,255],i);
      }
      ctx.putImageData(img,0,0);
      const jpeg=c.toDataURL('image/jpeg',.85);
      if(jpeg.length*24>1800000||jpeg.length*24<1100000)throw Error(String(jpeg.length));
      d.photos=Array.from({length:24},(_,i)=>({id:M.id(),time:M.now(),trial:t.uid,batch:t.batch,
        type:'条纹',location:'',note:'IMG'+i,jpeg}));
      for(let n=0;n<5;n++){
        d.photos[0].note='ITEM-'+n;
        await P.ensureSaved({force:true});
        await P.flush();
        if(n<4&&!await S.sync(await AttachmentStore.hydrate(P.scope()),P.scope(),true))throw Error(S.status());
      }
      const rows=(await S.all()).filter(x=>x.pin||x.rev===P.live().rev).reverse();
      const plan=await S.transferPlan(rows,6),part=await S.buildPart(plan,0);
      if(plan.parts.length!==2)throw Error('split');
      const parsed=JSON.parse(part);
      parsed.checks[0].hashes[0]='0'.repeat(64);
      let blocked=false;
      try{await S.dryRun(JSON.stringify(parsed));}catch{blocked=true;}
      if(!blocked)throw Error('missing hash check');
      const prior=await S.read(P.scope(),P.live().rev);
      const legacy=await S.dryRun(S.bundle([prior]));
      if(legacy.modern||legacy.checks[0].hashes.length!==24)throw Error('old bundle');
      return {id:P.scope(),rev:P.live().rev,size:jpeg.length*24,count:rows.length,hash:parsed.checks[0].hashes[1]};
    }""")
    assert origin['count'] == 5 and origin['size'] > 1550000
    nav('admin')
    panel = p.locator('#storageCenter')
    expect(panel.locator('.db-recovery')).to_contain_text('最新备份第')
    expect(panel.locator('.db-item')).to_have_count(1)
    hit('选择当前结果', panel)
    p.get_by_label('同时导出手动保留的固定版本').check()
    p.get_by_label('分包上限').select_option('6')
    hit('加密迁移 1 项', panel)
    expect(p.locator('.storage-dialog')).to_contain_text('分为 2 包')
    hit('设置迁移口令')
    packages = []
    for i in (1, 2):
        expect(p.locator('.lockbox')).to_contain_text('第 '+str(i)+' / 2 包')
        password_form()
        with p.expect_download() as d:
            hit('下载加密副本')
        data = d.value.path().read_bytes()
        assert len(data) <= 6 * 1024**2 and b'TEST-MOVE' not in data
        assert str(i)+'-of-2.coatpack' in d.value.suggested_filename
        packages.append(data)
    expect(panel.locator('.db-status')).to_contain_text('2 / 2')
    assert p.evaluate("ProjectStore.receipts()[0].result") == 'requested'
    assert p.evaluate("ProjectStore.receipts()[0].count===5&&ProjectStore.receipts()[0].rev===Projects.live().rev")
    assert password not in p.evaluate('JSON.stringify(localStorage)')
    receipt = p.evaluate("JSON.stringify(ProjectStore.receipts())")
    p.evaluate("""()=>{window.CoatingNativeBridge.exportBlob=async()=>'cancelled';}""")
    hit('加密迁移 1 项', panel)
    hit('设置迁移口令')
    password_form()
    hit('下载加密副本')
    expect(p.locator('.lockbox [role=status]')).to_contain_text('已取消')
    hit('取消', p.locator('.lockbox'))
    assert p.evaluate("JSON.stringify(ProjectStore.receipts())") == receipt
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.context.close()
    print('24 photos', origin['size'], 'encoded bytes, old package, digest, 5 revisions, 2 parts and native cancel passed')

    p = new()
    nav('admin')
    panel = p.locator('#storageCenter')
    loader = panel.locator('input[type=file]')

    def preview(data):
        loader.set_input_files(dict(name='test.coatpack', mimeType='application/octet-stream', buffer=data))
        p.get_by_label('备份口令').fill(password)
        hit('解密并核对')
        expect(p.locator('.storage-dialog')).to_contain_text('只读试恢复通过')
        expect(p.locator('.storage-dialog')).to_contain_text('关联缺口 0')
        expect(p.locator('.storage-dialog')).to_contain_text('照片 24')

    preview(packages[0])
    assert not db() and p.evaluate('ProjectStore.inventory().working.size===0')
    hit('取消', p.locator('.storage-dialog'))
    expect(panel.locator('.db-status')).to_contain_text('未写入')
    assert not db()
    for i, data in enumerate(packages):
        current = db()
        preview(data)
        assert current == db()
        hit('导入数据库')
        expect(panel.locator('.db-status')).to_contain_text('已迁移 1 项')
        expect(panel.locator('.db-item')).to_have_count(i+1)
    restored = db()
    assert len(restored) == 5 and sum(r[2] for r in restored) == 4, restored
    assert all(r[0] != origin['id'] and r[3] == 1 for r in restored)
    newest = max(restored, key=lambda r:r[1])
    assert newest[1] == origin['rev']
    # Use a reduced CPU budget to observe first offline resume on a fresh profile.
    cdp = p.context.new_cdp_session(p)
    cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
    cdp.send('Performance.enable')
    result = p.evaluate("""async ([id,rev])=>{
      const S=ProjectStore,row=await S.read(id,rev);
      const start=performance.now();
      await S.resume(id,rev);
      const elapsed=performance.now()-start;
      if(JSON.stringify(await S.all()).includes('data:image'))throw Error('photo body in list');
      const saved=await S.recoveryStatus(id);
      const r=await S.dryRun(row.raw),d=JSON.parse(await AttachmentStore.hydrate(id));
      if(!saved.matched||saved.export||d.photos.some(p=>p.trial!==d.trials[0].uid))throw Error('link');
      return {hash:r.checks[0].hashes[0],elapsed};
    }""", newest[:2])
    assert result['hash'] == origin['hash']
    metrics = {x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
    print('4x CPU throttle, resume ms',round(result['elapsed']),'JS heap MiB',round(metrics['JSHeapUsedSize']/1048576,1))
    cdp.send('Emulation.setCPUThrottlingRate',{'rate':1})
    before = db()
    preview(packages[0])
    hit('导入数据库')
    expect(panel.locator('.db-item')).to_have_count(3)
    assert all(item in db() for item in before)
    assert not errors, errors
    print('Fresh offline profile, read-only restore, cancel, same-project pins, match and no overwrites passed')
    p.context.close()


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
