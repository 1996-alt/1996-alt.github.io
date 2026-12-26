"""V16.7 attachment isolation, rollback and data management. Synthetic images only."""
import os
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from access_helper import unlock
from browser_foundation import Local


def exercise(browser, url):
    context = browser.new_context(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    errors = []

    def launch():
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(url, timeout=70000)
        unlock(page)
        page.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
        page.evaluate('AttachmentStore.ready()')
        return page

    p = launch()
    p.locator('#openRail').click()
    p.locator('#sideNav [data-key=projects]').click()
    p.get_by_label('新项目名称').fill('TEST-ATTACHMENTS')
    p.get_by_role('button', name='新建空白项目', exact=True).click()
    p.wait_for_function('Projects.live()')
    project = p.evaluate('''async()=>{
      const P=Projects,A=AttachmentStore,M=ProjectModel,id=P.scope();
      const image=color=>{
        const c=document.createElement('canvas');c.width=c.height=32;
        const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,32,32);
        return c.toDataURL('image/jpeg',.75);
      };
      const jpeg=image('#dea'),alt=image('#aae');
      const photo={id:M.id(),time:M.now(),jpeg,type:'条道',trial:'',batch:'',location:'',note:'OLD'};
      P.savePart('photos',[photo]);await P.flush();
      const key=M.prefix+id,main=localStorage.getItem(key),raw=await A.hydrate(id);
      const assert=(ok,m)=>{if(!ok)throw Error(m)};
      const prep=async()=>{
        const doc=M.decode(raw);doc.photos[0].jpeg=alt;doc.photos[0].note='NEW';
        await A.persist(id,M.encode(doc),{commit:false});
      };
      const owned=async scope=>(await A.inspectOwnership(id)).filter(r=>r.scope===scope);
      assert(A.status(id).isolated&&!main.includes('data:image/'),'embedded photo in project');
      assert(!JSON.stringify(await ProjectStore.all()).includes('data:image/'),'embedded photo in list');
      const initial=(await owned('project'))[0];
      assert(initial.id===JSON.parse(main).photos[0].attachmentId,'project should only reference the main file');
      await prep();
      assert(A.status(id).staged&&localStorage.getItem(key)===main,'uncommitted edit reached main project');
      assert(JSON.parse(await A.hydrate(id)).photos[0].jpeg===alt,'copy did not update');
      await A.cleanupOrphans();await A.cleanupDiscarded();await A.discard(id);
      A.cache.delete(id);
      assert((await A.hydrate(id))===raw&&localStorage.getItem(key)===main,'discard did not restore original');
      assert((await owned('project'))[0].id===initial.id,'discard changed main attachment');
      await prep();
      const original=Storage.prototype.setItem;
      let rejected=false;
      try{
        Storage.prototype.setItem=function(k,v){
          if(k===key)throw new DOMException('Full','QuotaExceededError');
          return original.call(this,k,v);
        };
        await A.commit(id);
      }catch{rejected=true}finally{Storage.prototype.setItem=original;}
      assert(rejected&&localStorage.getItem(key)===main,'quota rollback');
      assert((await owned('project'))[0].id===initial.id,'failed save damaged main attachment');
      await A.commit(id);
      const after=localStorage.getItem(key),updated=JSON.parse(await A.hydrate(id)).photos[0];
      assert(after!==main&&updated.note==='NEW'&&updated.jpeg===alt,'merge');
      assert((await owned('project'))[0].id!==(await owned('working-copy'))[0].id,'shared entity');
      const forged=JSON.parse(after);forged.meta.id=M.id();
      let refused=false;
      try{await A.decodeStored(JSON.stringify(forged),forged.meta.id)}catch{refused=true}
      assert(refused,'cross-project image');
      let rejectedRef=false;
      try{ProjectStore.preview(after)}catch{rejectedRef=true}
      assert(rejectedRef,'import accepted local reference');
      return id;
    }''')
    print('Working copy, discard, quota rollback, merge, foreign attachment guard and thin lists passed')
    peer = launch()
    await_count = '''async id=>{
      const A=AttachmentStore;
      await A.cleanupDiscarded();await A.cleanupOrphans();
      return (await A.inspectOwnership(id)).filter(r=>r.scope==='working-copy').length;
    }'''
    assert peer.evaluate(await_count, project) == 1
    p.close()
    # Wait for the browser to finish closing the previous tab before collecting its copy.
    peer.wait_for_function('''async()=>{
      const live=(await navigator.locks.query()).held.some(x=>x.name.startsWith('coating-copy-'));
      window.freeChecks=live?0:(window.freeChecks||0)+1;
      return window.freeChecks>=2;
    }''', polling=100)
    assert peer.evaluate(await_count, project) == 0
    assert peer.evaluate('''async id=>{
      const A=AttachmentStore;
      const reloaded=JSON.parse(await A.fork(id));
      return reloaded.photos[0].note==='NEW'&&(await A.inspectOwnership(id)).length===2;
    }''', project)
    assert not errors, errors
    context.close()
    print('Two-tab safe cleanup, stale copy cleanup and re-open passed')


if __name__ == '__main__':
    ThreadingHTTPServer.request_queue_size = 96
    with ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(b, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            b.close()
            server.shutdown()
