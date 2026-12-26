"""Touch targets, lock lifecycle and Android fallback on isolated synthetic profiles."""
import os, threading, secrets
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from access_helper import unlock


def exercise(browser, base):
    bag = dict(page=[], console=[], http=[])
    c = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    p = c.new_page()
    attach(p, bag)
    p.set_default_timeout(16000)
    p.on('dialog',lambda d:d.accept())
    L = p.locator
    def go(view):
        p.evaluate("v=>document.querySelector('#sideNav [data-key='+v+']').click()", view)
        p.wait_for_function('v=>document.body.dataset.view===v', arg=view)
    def hit(label, scope="body"):
        L(scope).get_by_role("button", name=label, exact=True).first.click()
    p.goto(base, timeout=75000)
    unlock(p)
    p.wait_for_selector('#packInfo.ready', state='attached', timeout=100000)
    expect(L('#pwaInstall')).to_be_visible()
    assert L('#pwaInstall').evaluate("el=>getComputedStyle(el).position==='static'")
    assert p.evaluate('openRail.getBoundingClientRect().top<wsPageTitle.getBoundingClientRect().bottom && wsPageTitle.getBoundingClientRect().top<openRail.getBoundingClientRect().bottom')
    go('projects')
    p.get_by_label('新项目名称').fill('TEST-FIELD')
    hit('新建空白项目')
    p.wait_for_function("Projects.live()")
    go('dashboard')
    hit('记试验')
    expect(L('#pwaInstall')).to_be_hidden()
    for width in [320, 360, 375, 390, 412, 768]:
        p.set_viewport_size(dict(width=width, height=844))
        p.evaluate("FieldSession.focus()")
        assert p.evaluate("""()=>[...document.querySelectorAll('.trial-submit button')].every(b=>{
            const r=b.getBoundingClientRect();
            return r.height>=44&&r.width>=44&&r.bottom<=pwaDock.getBoundingClientRect().top&&
              document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
        })"""), width
    for width,height in [(844,390),(390,844)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.evaluate("()=>{document.documentElement.style.fontSize='20px';FieldSession.focus()}")
        assert p.evaluate('''()=>[...document.querySelectorAll('.trial-submit button')].every(b=>{
            const r=b.getBoundingClientRect();
            return r.height>=44 && r.bottom<=innerHeight &&
                document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
        })'''),width
    p.evaluate("document.documentElement.style.fontSize=''")
    L('#expBatch').focus()
    p.evaluate('''()=>{Object.defineProperty(visualViewport,'height',{value:500,configurable:true});
       visualViewport.dispatchEvent(new Event('resize'));}''')
    expect(L('#pwaDock')).to_be_hidden()
    p.wait_for_function("expSave.getBoundingClientRect().bottom<=500 && expSave.getBoundingClientRect().top>=0")
    p.evaluate('''()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));}''')
    expect(L('#pwaDock')).to_be_visible()
    for name,value in dict(Batch='SIM',Speed=25,Width=1200,Flow=1500,Gap=90,Wet=50,Dry=21.6,Defect=0.2).items():
        L('#exp'+name).fill(str(value))
    p.evaluate("FieldSession.focus()")
    r=L('#expSave').bounding_box()
    for _ in range(2):
        p.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
    p.wait_for_function('Projects.data().trials.length===1&&!Projects.dirty()')
    p.evaluate('Projects.flush()')
    assert p.evaluate("JSON.parse(localStorage.getItem(ProjectModel.prefix+Projects.scope())).trials.length===1")
    go('dashboard')
    expect(L('#wsKpi article').last.locator('b')).to_have_text('0 / 1')
    go('chem')
    L('#pwaDock [data-pwa=calc]').tap()
    assert 'view=calc' in p.url and 'SIM' not in p.url
    print('Install hint, toolbar, six hit tests, double tap, trial count and tab destination passed')

    # Synthetic video, including a permission promise that completes after a lock.
    peer=c.new_page()
    attach(peer,bag)
    peer.goto(base+'index.html?view=admin')
    p.bring_to_front()
    go('experiment')
    p.evaluate("""()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=100;
      window.testStreams=[];
      navigator.mediaDevices.getUserMedia=()=>{
        const stream=canvas.captureStream(5);
        testStreams.push(stream);
        canvas.getContext('2d').fillRect(0,0,10,10);
        if(testStreams.length===1)return Promise.resolve(stream);
        return new Promise(resolve=>window.late=()=>resolve(stream));
      };
      FieldTools.scan();
    }""")
    hit('开启相机','dialog[open]')
    p.wait_for_function("document.querySelector('dialog video').srcObject")
    for i in [0,1]:
        if i:
            hit('开启相机','dialog[open]')
            p.wait_for_function("typeof window.late==='function'")
        peer.evaluate('accessLock.click()')
        p.wait_for_function('!AccessGate.unlocked')
        if i:
            p.evaluate('late()')
        p.wait_for_function("i=>testStreams[i].getTracks().every(t=>t.readyState==='ended')",arg=i)
        assert p.evaluate("!document.querySelector('dialog video').srcObject")
        unlock(peer)
        p.wait_for_function('AccessGate.unlocked')
        assert p.evaluate('testStreams.length')==i+1
    hit('关闭','dialog[open]')
    peer.close()
    go('admin')
    L('#accessIdle').select_option('5')
    p.evaluate("""()=>{const now=Date.now;Date.now=()=>now()+301000;
        document.dispatchEvent(new Event('visibilitychange'));}""")
    expect(L('#accessGate')).to_be_visible()
    unlock(p)
    L('#accessIdle').select_option('0')
    L('#accessBackground').check()
    p.evaluate("""()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;}""")
    expect(L('#accessGate')).to_be_visible()
    unlock(p)
    L('#accessBackground').uncheck()
    assert p.evaluate('Projects.data().trials.length===1')
    print('Live and late media tracks stopped, idle/background lock, safe resume passed')

    p.evaluate("""()=>{
      window.nativeCalls=[];
      window.CoatingAndroidBridge={
        pickImage:async({source})=>{
          nativeCalls.push(source);
          const c=document.createElement('canvas');c.width=c.height=48;
          return {mime:'image/jpeg',data:c.toDataURL('image/jpeg')};
        },
        writeAttachment:async()=>{throw Error('synthetic error')}
      };
      FieldTools.photos();
    }""")
    hit('选择照片','dialog[open]')
    L('.photo-editor select').first.select_option(index=1)
    hit('保存照片','dialog[open]')
    hit('关闭','dialog[open]')
    p.evaluate('Projects.flush()')
    assert p.evaluate("nativeCalls.join()==='gallery' && CoatingNativeBridge.diagnostics().mirror.failed>0")
    assert p.evaluate("async()=>JSON.parse(await AttachmentStore.hydrate(Projects.scope())).photos.length===1")
    go('admin')
    hit('数据管理')
    expect(L('#storageCenter')).to_contain_text('最近一次原生写入或核对失败')
    p.evaluate("""()=>{
      window.files=[];
      CoatingAndroidBridge.exportFile=async file=>{
        const bytes=atob(file.data.split(',')[1]);
        files.push([file.name,bytes.slice(0,10)]);return files.length>1;
      };
    }""")
    go('analysis')
    hit('下载 PDF 报告')
    hit('生成并下载','dialog[open]')
    expect(L('dialog[open] [role=status]')).to_contain_text('已取消保存')
    hit('生成并下载','dialog[open]')
    expect(L('dialog[open] [role=status]')).to_contain_text('已通过系统保存')
    hit('关闭','dialog[open]')
    go('projects')
    hit('加密导出','.view.active')
    p.get_by_label('备份口令').fill(secrets.token_urlsafe(24))
    p.evaluate('accessLock.click()')
    expect(L('#accessGate')).to_be_visible()
    expect(p.get_by_label('备份口令')).to_have_count(0)
    unlock(p)
    assert p.evaluate('files.length===2')
    hit('加密导出','.view.active')
    secret=secrets.token_urlsafe(24)
    p.get_by_label('备份口令').fill(secret)
    p.get_by_label('重复口令').fill(secret)
    hit('下载加密副本','dialog[open]')
    p.wait_for_function('files.length===3')
    assert p.evaluate("files[0][1].startsWith('%PDF') && files[2][1]==='COAT-LOCK-' && files[2][0].endsWith('.coat')")
    assert not any(bag.values()),bag
    print('Android image selection, failed mirror warning and web recovery passed')
    c.close()


if __name__=='__main__':
    ThreadingHTTPServer.request_queue_size=96
    with ThreadingHTTPServer(('127.0.0.1',0),Local) as s,sync_playwright() as pw:
        threading.Thread(target=s.serve_forever,daemon=True).start()
        b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try: exercise(b,'http://127.0.0.1:'+str(s.server_port)+'/')
        finally: b.close();s.shutdown()
