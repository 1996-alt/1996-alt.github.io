"""Offline photo limits, backup coalescing and synthetic capacity checks."""
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from browser_foundation import sample
from access_helper import unlock
import os, threading


def exercise(browser, url):
    c = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    p = c.new_page()
    p.set_default_timeout(16000)
    bag, requests = dict(page=[], console=[], http=[]), []
    attach(p, bag)
    p.on('dialog', lambda d: d.accept())
    p.on('request', lambda r: requests.append(r.url))
    L = p.locator

    def nav(view):
        p.evaluate("k=>document.querySelector('#sideNav [data-key='+k+']').click()", view)
        p.wait_for_function("k=>document.body.dataset.view===k", arg=view)

    def hit(title, host='.view.active'):
        L(host).get_by_role('button', name=title, exact=True).first.click()

    def modal(title):
        hit(title, 'dialog[open]:last-of-type')

    def stable():
        p.wait_for_function('Projects.live()&&!Projects.saving()&&!Projects.failed()&&!Projects.dirty()')

    p.goto(url, timeout=70000)
    unlock(p)
    p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
    c.set_offline(True)
    p.reload()
    nav('projects')
    p.get_by_label('新项目名称').fill('SIM-SPACE')
    hit('新建空白项目')
    stable()
    nav('dashboard')
    row=L('#wsBackup')
    expect(row).to_contain_text('已在本机备份')
    p.evaluate("""()=>{
      window.checks=0;
      const S=ProjectStore,status=S.recoveryStatus;
      S.recoveryStatus=id=>{checks++;return status(id)};
      window.free=1024**2;
      CoatingNativeBridge.quota=async()=>({free,quota:1024**3,source:'native'});
      for(let i=0;i<25;i++)dispatchEvent(new Event('coating:backup-changed'));
    }""")
    p.wait_for_function('checks>0')
    expect(row).to_contain_text('已在本机备份')
    p.evaluate('FieldTools.photos();void 0')
    cap=L('dialog .photo-capacity')
    expect(cap).to_contain_text('相册剩余 24 / 24 张')
    expect(cap).to_contain_text('1 MiB')
    expect(cap).to_contain_text('已在本机备份')
    assert p.evaluate('checks')==1
    p.evaluate("free=0;dispatchEvent(new Event('coating:backup-changed'))")
    expect(cap).to_contain_text('设备可用空间不足')
    for title in ['拍摄缺陷','选择照片']:
        expect(L('dialog').get_by_role('button',name=title,exact=True)).to_be_disabled()
    p.evaluate("CoatingNativeBridge.quota=async()=>{throw Error()};dispatchEvent(new Event('coating:backup-changed'))")
    expect(cap).to_contain_text('设备可用空间未知')
    expect(L('dialog').get_by_role('button',name='拍摄缺陷')).to_be_enabled()
    modal('关闭')
    p.evaluate("ProjectStore.recordExport([Projects.live()],'requested')")
    expect(row).to_contain_text('已请求下载')
    row.click()
    expect(L('#storageCenter')).to_be_visible()
    nav('dashboard')
    # Generate a full active album, then consume the remaining capacity with retained originals.
    p.evaluate("""()=>{
      const d=Projects.data(),M=ProjectModel,jpeg=document.createElement('canvas').toDataURL('image/jpeg');
      window.photo=()=>({id:M.id(),time:M.now(),jpeg,type:'条纹',note:'',location:''});
      d.photos=Array.from({length:24},photo);
      FieldTools.photos();
    }""")
    expect(cap).to_contain_text('已达 24 张')
    expect(L('dialog').get_by_role('button',name='拍摄缺陷')).to_be_disabled()
    modal('关闭')
    p.evaluate("""()=>{
      const d=Projects.data();
      d.photos=[];
      d.retainedPhotos=Array.from({length:8},()=>({...photo(),jpeg:'att:'+ProjectModel.id(),bytes:225000}));
      ProjectModel.checkField(d);
      FieldTools.photos();
    }""")
    expect(cap).to_contain_text('整改留存 8 张')
    expect(cap).to_contain_text('工程编码容量不足')
    expect(L('dialog').get_by_role('button',name='选择照片')).to_be_disabled()
    modal('关闭')
    p.evaluate("Projects.data().retainedPhotos[0].bytes-=2;FieldTools.photos();void 0")
    L('dialog input[capture]').set_input_files(sample())
    expect(L('dialog [role=status]')).to_contain_text('工程编码容量不足')
    assert p.evaluate('Projects.data().photos.length===0&&Projects.data().retainedPhotos.length===8')
    for width in (320,390,768,1440):
        p.set_viewport_size(dict(width=width,height=844))
        assert cap.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert not any('SIM-' in r for r in requests)
    assert not any(bag.values()),bag
    print('Offline photo limits, retained capacity, dashboard backup check and device quota passed')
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
