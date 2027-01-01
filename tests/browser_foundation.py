"""V16.4.4 data foundation checks. Synthetic data only."""
from pathlib import Path
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
import io, os, threading, http.server, json, time
from PIL import Image, ImageDraw
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect

os.chdir(Path(__file__).resolve().parents[1])

class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def jpeg_bytes(color='#dae5e9'):
    img = Image.new('RGB', (640, 400), color)
    draw = ImageDraw.Draw(img)
    draw.rectangle([40, 40, 300, 220], outline='#245', width=6)
    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=80)
    return buf.getvalue()

def sample(color='#dae5e9'):
    return dict(name='test.jpg', mimeType='image/jpeg', buffer=jpeg_bytes(color))

JPEG = 'data:image/jpeg;base64,/9j/' + ('A' * 80)

def exercise(browser, url):
    errors, consoles, bad = [], [], []

    def new(bridge=False):
        c = browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        p = c.new_page()
        p.set_default_timeout(20000)
        p.on('pageerror', lambda e: errors.append(e.message))
        p.on('console', lambda m: consoles.append(m.text) if m.type == 'error' else None)
        p.on('response', lambda r: bad.append((r.status, r.url)) if r.status >= 400 and 'favicon' not in r.url else None)
        p.on('dialog', lambda d: d.accept())
        if bridge:
            p.add_init_script("""
              window.__native = {files:{}, usage:1200, quota:5000000};
              window.CoatingAndroidBridge = {
                version: 1,
                async readAttachment(path){ return window.__native.files[path] || null; },
                async writeAttachment(path, payload){ window.__native.files[path] = payload.data || payload; window.__native.usage += 10; },
                async deleteAttachment(path){ delete window.__native.files[path]; },
                async listAttachments(prefix){ return Object.keys(window.__native.files).filter(k => k.startsWith(prefix||'')); },
                async quota(){ return {usage: window.__native.usage, quota: window.__native.quota, free: window.__native.quota-window.__native.usage}; },
                async pickImage(){ return null; },
                async exportFile(){ window.__native.exported = true; },
                async shareFile(){ window.__native.shared = true; },
                async requestPermission(){ return true; }
              };
            """)
        p.goto(url, timeout=70000)
        unlock(p)
        p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
        assert p.evaluate('APP_VERSION.v').endswith('public-' + NAME)
        p.wait_for_function("window.AttachmentStore && window.CoatingStorageAdapter")
        p.evaluate('AttachmentStore.ready()')
        return p

    def hit(p, name, scope=None):
        (scope or p).get_by_role('button', name=name, exact=True).first.click()

    def nav(p, key):
        p.locator('#openRail').click()
        p.locator('#sideNav [data-key="'+key+'"]').click()

    def create(p, name):
        nav(p, 'projects')
        p.get_by_label('新项目名称').fill(name)
        hit(p, '新建空白项目')
        p.wait_for_function("Projects.live() && Projects.live().name === %s" % json.dumps(name))

    def add_photo(p, color='#dae5e9'):
        hit(p, '缺陷照片 · 0' if p.get_by_role('button', name='缺陷照片 · 0', exact=True).count() else '缺陷照片 · 1')
        # reopen with current count label
        return

    p = new()
    # calculator defaults
    p.goto(url + 'index.html?view=calc&calc=pump')
    p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
    expect(p.locator('#calcResult')).to_contain_text('111.1')
    p.goto(url + 'index.html?view=calc&calc=slotwetpump')
    p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
    expect(p.locator('#calcResult')).to_contain_text('75')
    expect(p.locator('#calcResult')).to_contain_text('1500')

    create(p, 'BASE-1644')
    nav(p, 'projects')
    hit(p, '缺陷照片 · 0')
    p.locator('dialog input[capture]').set_input_files(sample())
    p.locator('.photo-editor select').first.select_option(index=1)
    hit(p, '保存照片', p.locator('dialog[open]'))
    expect(p.locator('dialog .photo-grid article').first).to_be_visible()
    expect(p.locator('dialog .attachment-state').first).to_contain_text('工作副本附件')
    hit(p, '关闭', p.locator('dialog[open]'))
    p.evaluate('Projects.flush()')
    state = p.evaluate("""async () => {
      await AttachmentStore.flush();
      const id = Projects.scope();
      const raw = localStorage.getItem(ProjectModel.prefix + id);
      const rows = await AttachmentStore.inspectOwnership(id);
      return {id, stripped: !raw.includes('data:image/jpeg;base64,'), rows, photos: Projects.data().photos.length};
    }""")
    assert state['photos'] == 1 and state['stripped'], state
    scopes = {(r['scope'], r['photoId']) for r in state['rows']}
    assert any(s == 'project' for s, _ in scopes) and any(s == 'working-copy' for s, _ in scopes), state
    wc_ids = {r['id'] for r in state['rows'] if r['scope'] == 'working-copy'}
    pj_ids = {r['id'] for r in state['rows'] if r['scope'] == 'project'}
    assert wc_ids.isdisjoint(pj_ids), state

    # working-copy isolation: add another photo, then discard unsaved by rewriting from project copies
    before_main = p.evaluate("""async id => (await AttachmentStore.inspectOwnership(id)).filter(r => r.scope==='project').map(r => r.id+':'+r.sha256).sort()""", state['id'])
    nav(p, 'projects')
    hit(p, '缺陷照片 · 1')
    p.locator('dialog input[capture]').set_input_files(sample('#f3d6c8'))
    p.locator('.photo-editor select').first.select_option(index=1)
    hit(p, '保存照片', p.locator('dialog[open]'))
    hit(p, '关闭', p.locator('dialog[open]'))
    p.evaluate('Projects.flush()')
    after_add = p.evaluate("""async id => {
      await AttachmentStore.flush();
      const rows = await AttachmentStore.inspectOwnership(id);
      return {wc: rows.filter(r=>r.scope==='working-copy').length, project: rows.filter(r=>r.scope==='project').length, live: Projects.data().photos.length};
    }""", state['id'])
    assert after_add['live'] == 2 and after_add['wc'] >= 2, after_add

    # delete one photo in working copy and confirm main project hashes still independent until commit already happened on save.
    # Now simulate discard of working-copy extras by calling discard after restoring committed photo count through API.
    isolation = p.evaluate("""async id => {
      const before = (await AttachmentStore.inspectOwnership(id)).filter(r => r.scope==='project');
      await AttachmentStore.discard(id);
      const after = await AttachmentStore.inspectOwnership(id);
      const project = after.filter(r => r.scope==='project');
      const working = after.filter(r => r.scope==='working-copy');
      return {
        projectKept: before.every(b => project.some(p => p.sha256===b.sha256)),
        workingFresh: working.every(w => !before.some(b => b.id===w.id)),
        projectIds: project.map(r => r.id),
        workingIds: working.map(r => r.id)
      };
    }""", state['id'])
    assert isolation['projectKept'] and isolation['workingFresh'], isolation
    assert set(isolation['projectIds']).isdisjoint(isolation['workingIds'])

    # migration from inline V16.4.3-style payload
    migrated = p.evaluate("""async jpeg => {
      const source = ProjectModel.decode(await AttachmentStore.hydrate(Projects.scope()));
      const id = crypto.randomUUID();
      source.meta = {...source.meta, id, name:'LEGACY-PHOTO', rev: 1};
      source.photos = [{id: crypto.randomUUID(), time: new Date().toISOString(), jpeg, type:'条道', trial:'', batch:'', note:'', location:''}];
      const raw = ProjectModel.encode(source);
      localStorage.setItem(ProjectModel.prefix + id, raw);
      AttachmentStore.cache.delete(id);
      await AttachmentStore.migrate();
      const stored = localStorage.getItem(ProjectModel.prefix + id);
      const hydrated = await AttachmentStore.hydrate(id);
      const decoded = ProjectModel.decode(hydrated);
      return {stripped: stored.includes('att:') && !stored.includes('data:image/jpeg;base64,'), kept: decoded.photos[0].jpeg.startsWith('data:image/jpeg'), name: decoded.meta.name};
    }""", p.evaluate("""async () => {
      const c = document.createElement('canvas'); c.width=32; c.height=24;
      const x=c.getContext('2d'); x.fillStyle='#abc'; x.fillRect(0,0,32,24);
      return c.toDataURL('image/jpeg', .8);
    }"""))
    assert migrated['stripped'] and migrated['kept'] and migrated['name']=='LEGACY-PHOTO', migrated

    # large project seed
    perf = p.evaluate("""async () => {
      const id = Projects.scope();
      const doc = Projects.data();
      const t0 = performance.now();
      const context = Projects.live().context;
      for (let i=0;i<120;i++){
        doc.trials.push({uid: crypto.randomUUID(), time: new Date().toISOString(), batch: 'L-'+String(i).padStart(3,'0'),
          speed:25, width:1200, wet:50, flow:1500, dry:21.6, defect:1, gap:100, status:'stable', example:false, context});
      }
      Projects.savePart('trials', doc.trials);
      await Projects.flush();
      const t1 = performance.now();
      return {n: Projects.data().trials.length, ms: t1-t0, raw: localStorage.getItem(ProjectModel.prefix+id).length};
    }""")
    assert perf['n'] >= 120 and perf['ms'] < 8000, perf
    nav(p, 'history')
    expect(p.locator('.view.active')).to_contain_text('当前产品条件 120 条')
    nav(p, 'projects')
    p.get_by_label('查找项目').fill('BASE-1644')
    p.wait_for_timeout(250)
    expect(p.locator('[data-project-card]')).to_have_count(1)

    # capacity UI
    nav(p, 'admin')
    hit(p, '数据管理')
    expect(p.locator('#storageCenter')).to_contain_text('附件容量')
    expect(p.locator('#storageCenter')).to_contain_text('存储引擎')
    expect(p.locator('#storageCenter .db-health')).to_be_visible()
    expect(p.locator('#storageCenter .db-capabilities dd')).to_have_count(13)
    hit(p, '扫描孤立附件')
    expect(p.locator('#storageCenter .db-status')).to_contain_text('未引用附件')

    # backup round-trip of hydrated photos
    packed = p.evaluate("""async () => {
      const id = Projects.scope();
      const raw = await AttachmentStore.hydrate(id);
      const doc = ProjectModel.decode(raw);
      return {photos: doc.photos.length, jpeg: doc.photos[0].jpeg.startsWith('data:image/jpeg')};
    }""")
    assert packed['photos'] >= 1 and packed['jpeg'], packed
    p.context.close()
    print('Isolation, migration, large project, capacity UI and calculator defaults passed')

    # native bridge mode
    p = new(bridge=True)
    engine = p.evaluate('CoatingStorageAdapter.diagnostics()')
    assert engine['engine'] == 'android-bridge' and engine['native'], engine
    create(p, 'NATIVE-1644')
    nav(p, 'projects')
    hit(p, '缺陷照片 · 0')
    p.locator('dialog input[capture]').set_input_files(sample('#cde'))
    p.locator('.photo-editor select').first.select_option(index=1)
    hit(p, '保存照片', p.locator('dialog[open]'))
    hit(p, '关闭', p.locator('dialog[open]'))
    p.evaluate('Projects.flush()')
    native = p.evaluate("""async () => {
      await AttachmentStore.flush();
      const q = await CoatingStorageAdapter.quota();
      const keys = await CoatingStorageAdapter.listAttachments('');
      return {q, n: keys.length, files: Object.keys(window.__native.files).length};
    }""")
    assert native['q']['source'] == 'native' and native['files'] >= 1, native
    nav(p, 'admin'); hit(p, '数据管理')
    expect(p.locator('#storageCenter')).to_contain_text('安卓原生存储桥')
    p.context.close()
    print('Android native bridge read/write/quota path passed')

    consoles = [c for c in consoles if 'favicon' not in c]
    assert not errors, errors
    assert not consoles, consoles
    assert not bad, bad

if __name__ == '__main__':
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(browser, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            browser.close()
            server.shutdown()
