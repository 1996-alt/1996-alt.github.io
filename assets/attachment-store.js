// 工作副本附件独立存储。主工程、各工作副本互不共享可写附件记录。
window.AttachmentStore=(()=>{
  'use strict';
  const w=window,M=()=>w.ProjectModel,Adapter=()=>w.CoatingStorageAdapter;
  const dbName='coating-attachments',store='files',metaStore='meta',catalog='catalog';
  const migrateKey='coating.foundation.v',wcPrefix='coating.wc.';
  const jpegOk=v=>typeof v==='string'&&v.length<=230000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v);
  const attOk=v=>typeof v==='string'&&/^att:[0-9a-f-]{36}$/.test(v);
  const photos=d=>[...(d?.photos||[]),...(d?.retainedPhotos||[])];
  const now=()=>new Date().toISOString();
  const uid=()=>crypto.randomUUID();
  let opening,chain=Promise.resolve(),readyPromise;
  const cache=new Map(),working=new Map(),pending=new Map(),states=new Map(),basis=new Map();
  const changed=detail=>w.dispatchEvent(new CustomEvent('attachment-changed',{detail}));
  function status(id){
    const s=states.get(id);
    return {id,error:s?.error||'',isolated:!!s?.isolated,staged:!!s?.staged,pending:pending.has(id),workingCopyId:working.get(id)||''};
  }
  const metadata=({jpeg,thumb,...rest})=>rest;
  const conflict=()=>Error('工程已在其他窗口变更，本次写入已取消。请保留本页并先导出。');
  const lock=fn=>navigator.locks?.request?navigator.locks.request('coating-attachments-update',fn):fn();
  function enqueue(work){
    const task=chain.then(()=>lock(work));chain=task.catch(()=>{});return task;
  }
  function database(){
    if(!w.indexedDB)return Promise.reject(Error('附件库不可用'));
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName,2);let blocked=false;
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains(store)){
          const files=db.createObjectStore(store,{keyPath:'id'});
          files.createIndex('projectId','projectId',{unique:false});
          files.createIndex('workingCopyId','workingCopyId',{unique:false});
          files.createIndex('scope','scope',{unique:false});
          files.createIndex('sha256','sha256',{unique:false});
          files.createIndex('kind','kind',{unique:false});
          files.createIndex('owner','owner',{unique:false});
        }
        // 目录单独存放，统计和清理不把原图、缩略图带进内存。
        const files=request.transaction.objectStore(store);
        const c=db.createObjectStore(catalog,{keyPath:'id'});
        c.createIndex('projectId','projectId');
        c.createIndex('workingCopyId','workingCopyId');
        c.createIndex('projectCopy',['projectId','workingCopyId']);
        files.createIndex('projectPhoto',['projectId','scope','photoId']);
        const cursor=files.openCursor();
        cursor.onsuccess=()=>{const p=cursor.result;if(p){c.put(metadata(p.value));p.continue();}};
        if(!db.objectStoreNames.contains(metaStore))db.createObjectStore(metaStore,{keyPath:'key'});
      };
      request.onsuccess=()=>{
        const db=request.result;
        if(blocked){db.close();return;}
        db.onclose=()=>{opening=null;};
        db.onversionchange=()=>{db.close();opening=null;};
        resolve(db);
      };
      request.onblocked=()=>{blocked=true;reject(Error('请关闭其他旧版窗口，重试附件升级。'));};
      request.onerror=()=>reject(request.error);
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function tx(mode,work){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const t=db.transaction([store,metaStore,catalog],mode);
      let result,reason;
      t.oncomplete=()=>resolve(result);
      t.onabort=()=>reject(reason||t.error);
      const guard=fn=>()=>{try{fn();}catch(e){reason=e;t.abort();}};
      const get=(req,cb)=>{req.onsuccess=guard(()=>cb(req.result));};
      guard(()=>work(t,get,v=>{result=v;}))();
    });
  }
  async function digest(text){
    if(!crypto.subtle)return '';
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
  }
  function kindOf(doc,photo){
    if(doc?.retainedPhotos?.some(p=>p.id===photo.id))return 'evidence';
    if(photo.marks?.length)return 'annotation';
    if(photo.trial)return 'defect';
    return 'field';
  }
  function ownerKey(scope,projectId,workingCopyId){
    return scope==='working-copy'?'wc:'+workingCopyId:'project:'+projectId;
  }
  // 页面持有的副本锁随文档关闭自动释放，其他标签只能清理已释放的副本。
  const leases=new Map(),leaseName=id=>'coating-copy-'+id;
  function wcId(projectId){
    if(working.has(projectId))return working.get(projectId);
    let id='';
    try{id=sessionStorage.getItem(wcPrefix+projectId)||'';}catch{}
    if(!/^[0-9a-f-]{36}$/.test(id))id=uid();
    if(navigator.locks?.request){
      let release;
      const held=new Promise(resolve=>{release=resolve;});
      leases.set(id,release);
      navigator.locks.request(leaseName(id),{mode:'shared'},()=>held).catch(()=>{});
    }
    working.set(projectId,id);
    try{sessionStorage.setItem(wcPrefix+projectId,id);}catch{}
    return id;
  }
  // 标签关闭后尽快释放锁。保留后退缓存中的页面和未完成写入的锁，避免误清理。
  w.addEventListener?.('pagehide',e=>{
    if(e.persisted)return;
    for(const [id,copy] of working)if(!pending.has(id)){
      leases.get(copy)?.();leases.delete(copy);
    }
  });
  async function listBy(index,value){
    return tx('readonly',(t,get,end)=>get(t.objectStore(catalog).index(index).getAll(value),end));
  }
  async function get(id){
    if(!id)return null;
    return tx('readonly',(t,get,end)=>get(t.objectStore(store).get(id),end));
  }
  function path(row){
    return Adapter().path(row.scope,row.workingCopyId||row.projectId,row.id);
  }
  async function insert(files){
    if(!files.length)return;
    await tx('readwrite',t=>{
      for(const r of files){
        t.objectStore(store).add(r);
        t.objectStore(catalog).add(metadata(r));
      }
    });
  }
  async function removeRows(rows){
    if(!rows.length)return;
    await tx('readwrite',t=>{
      for(const r of rows){
        t.objectStore(store).delete(r.id);
        t.objectStore(catalog).delete(r.id);
      }
    });
    if(Adapter())for(const row of rows)try{await Adapter().deleteAttachment(path(row));}catch{}
  }
  async function makeThumb(jpeg){
    if(!jpegOk(jpeg)||typeof document==='undefined')return '';
    try{
      const img=new Image();img.src=jpeg;await img.decode();
      const scale=Math.min(1,160/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*scale));
      c.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(img,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',.62);
    }catch{return '';}
  }
  function storedRaw(id){return localStorage.getItem(M().prefix+id);}
  const slot=id=>'wc:'+id+':'+wcId(id);
  const readSlot=id=>tx('readonly',(t,get,end)=>get(t.objectStore(metaStore).get(slot(id)),end));
  const writeSlot=(id,record)=>tx('readwrite',t=>{
    const s=t.objectStore(metaStore);
    if(record)s.put({...record,key:slot(id)});else s.delete(slot(id));
  });
  const refs=doc=>new Set(photos(doc).map(p=>p.jpeg?.slice(4)).filter(Boolean));
  // 导出和备份以 JPEG 为准。站点内的引用、摘要和缩略图不得进入可移植副本。
  function plain(p){
    delete p.attachmentId;delete p.thumb;delete p.bytes;delete p.mime;delete p.sha256;
    return p;
  }
  function portable(raw){
    const doc=JSON.parse(raw);
    for(const p of photos(doc)){
      if(!jpegOk(p.jpeg))throw Error('工程文件缺少完整照片。请在来源设备重新导出。');
      plain(p);
    }
    return JSON.stringify(doc);
  }
  function remember(id,raw,stored){
    // 只保留当前少量工程，切换和跨项目待办不会把整库照片留在内存。
    cache.delete(id);cache.set(id,raw);basis.set(id,stored);
    while(cache.size>2){const first=cache.keys().next().value;cache.delete(first);basis.delete(first);}
  }
  function needsHydration(raw){return typeof raw==='string'&&raw.includes('"att:');}
  async function hydrateDoc(doc){
    const rows=photos(doc);
    await Promise.all(rows.map(async p=>{
      if(jpegOk(p.jpeg)){plain(p);return;}
      if(!attOk(p.jpeg))throw Error('照片引用无效。');
      let row=await get(p.jpeg.slice(4));
      if(!row){
        // 旧版项目有时引用已释放的工作副本。仅允许同项目、同图、同摘要的主工程原件恢复。
        const index=await listBy('projectCopy',[doc.meta.id,'']);
        const match=index.find(r=>r.photoId===p.id&&p.sha256&&r.sha256===p.sha256);
        if(match)row=await get(match.id);
      }
      if(!row||row.projectId!==doc.meta.id||row.photoId!==p.id||!jpegOk(row.jpeg)||
        p.sha256&&p.sha256!==row.sha256||row.sha256&&crypto.subtle&&await digest(row.jpeg)!==row.sha256)
        throw Error('附件缺失、归属不符或校验失败，请保留原件并核对备份。');
      p.jpeg=row.jpeg;plain(p);
    }));
    return doc;
  }
  async function load(raw,id){
    if(!raw)throw Error('未找到项目。');
    const doc=JSON.parse(raw);
    if(doc.meta?.id!==id)throw conflict();
    await hydrateDoc(doc);
    const full=JSON.stringify(doc);
    M().decode(full);return full;
  }
  async function source(id){
    const main=storedRaw(id);
    if(!main)throw Error('未找到项目。');
    if(!w.indexedDB||!working.has(id)&&!states.has(id))return main;
    const draft=await readSlot(id);
    if(draft?.staged){
      if(draft.base!==main)throw conflict();
      return draft.raw;
    }
    return main;
  }
  async function hydrate(id){
    await flush();
    const raw=await source(id);
    if(cache.has(id)&&basis.get(id)===raw)return cache.get(id);
    const encoded=await load(raw,id);
    remember(id,encoded,raw);return encoded;
  }
  async function decodeStored(raw,id){
    if(!raw)throw Error('未找到项目。');
    return M().decode(await load(raw,id||JSON.parse(raw).meta.id));
  }
  async function plan(raw,copy,sourceRows,shared){
    const doc=JSON.parse(raw),projectId=doc.meta.id,scope=copy?'working-copy':'project';
    const previous=await listBy('projectCopy',[projectId,copy]);
    const prior=new Map(previous.map(r=>[r.photoId,r]));
    const rows=[],files=[];
    for(const p of photos(doc)){
      const jpeg=p.jpeg,kind=kindOf(doc,p),old=prior.get(p.id);
      if(!jpegOk(jpeg))throw Error('无法整理照片，请核对来源。');
      let hash=shared.get(p.id)?.sha256;
      if(hash==null)hash=await digest(jpeg);
      let row;
      if(old&&old.kind===kind&&old.sha256===hash&&(await get(old.id))?.jpeg===jpeg)row=old;
      if(!row){
        const thumb=shared.get(p.id)?.thumb??await makeThumb(jpeg);
        row={id:uid(),projectId,scope,workingCopyId:copy,photoId:p.id,kind,
          sourceAttachmentId:sourceRows?.find(x=>x.photoId===p.id)?.id||old?.id||'',
          sha256:hash,size:jpeg.length,mime:'image/jpeg',jpeg,thumb,createdAt:p.time||now(),
          updatedAt:now(),owner:ownerKey(scope,projectId,copy)};
        files.push(row);
      }
      shared.set(p.id,row);
      plain(p);
      Object.assign(p,{jpeg:'att:'+row.id,attachmentId:row.id,sha256:row.sha256,bytes:row.size,mime:row.mime});
      rows.push(row);
    }
    const keep=new Set(rows.map(r=>r.id));
    return {raw:JSON.stringify(doc),files,rows,expired:previous.filter(r=>!keep.has(r.id))};
  }
  // 新正文先写到互不重叠的编号。只有全部落盘并再次核对版本后才发布主工程索引。
  async function publish(id,raw,base,commit=true){
    if(storedRaw(id)!==base)throw conflict();
    const doc=M().decode(raw);
    if(doc.meta.id!==id)throw conflict();
    const full=portable(raw),old=await readSlot(id);
    if(old?.staged&&old.base!==base)throw conflict();
    const shared=new Map(),copy=await plan(full,wcId(id),null,shared);
    const project=commit?await plan(full,'',copy.rows,shared):null;
    const files=[...copy.files,...project?.files||[]];
    await insert(files);
    try{
      await writeSlot(id,{id,raw:copy.raw,staged:!commit,base:commit?null:base});
      if(storedRaw(id)!==base)throw conflict();
      if(commit&&base!==project.raw)localStorage.setItem(M().prefix+id,project.raw);
    }catch(e){
      // 写副本本身失败时旧记录依然有效，避免二次失败使新文件残留。
      try{await writeSlot(id,old);}
      finally{await removeRows(files);}
      throw e;
    }
    const stored=project?.raw||copy.raw;
    remember(id,full,stored);
    states.set(id,{isolated:true,staged:!commit,error:''});
    if(Adapter()?.diagnostics?.().native){
      // 只对已经成功写入附件库的文件建立镜像。一次失败后停止，避免大批等待。
      for(const row of files){
        await Adapter().mirrorAttachment(path(row),{mime:row.mime,data:row.jpeg,sha256:row.sha256,size:row.size});
        if(Adapter().diagnostics().mirror.last==='fallback')break;
      }
    }
    // 旧版可能仍用某个工作副本作为主引用。保留仍在用的编号。
    const keep=project?new Set():refs(JSON.parse(base));
    const expired=[...copy.expired,...project?.expired||[]].filter(r=>!keep.has(r.id));
    await removeRows(expired).catch(()=>{});
    return stored;
  }
  function persist(id,raw,{commit=true,base=storedRaw(id)}={}){
    const prev=pending.get(id);
    const job={raw,base,commit};
    const task=enqueue(async()=>{
      const expected=prev&&prev.commit?await prev.task:base;
      job.base=expected;
      if(!expected&&!commit)throw conflict();
      if(expected&&JSON.parse(expected).meta.rev>JSON.parse(raw).meta.rev)throw conflict();
      return publish(id,raw,expected,commit);
    });
    job.task=task;
    pending.set(id,job);changed({id});
    // 与任务同时结算状态。flush 返回时，最后一笔必须已有明确的成功或失败结果。
    const done=()=>{
      if(pending.get(id)===job)pending.delete(id);
      changed({id});
    };
    task.then(done,e=>{
      states.set(id,{...states.get(id),base:job.base,error:e.name==='QuotaExceededError'?'附件空间不足，请立即导出副本。':e.message});
      done();
    });
    return task;
  }
  const pendingMeta=id=>pending.has(id)?JSON.parse(pending.get(id).raw).meta:null;
  const pendingRaw=id=>pending.get(id)?.raw||null;
  const readCached=id=>cache.get(id)||null;
  async function fork(id){
    await ready();await flush();
    const main=storedRaw(id);
    if(!main)throw Error('未找到项目。');
    if(!needsHydration(main)&&!photos(JSON.parse(main)).length&&!states.get(id)?.staged)return main;
    return enqueue(async()=>{
      const draft=await readSlot(id);
      if(draft?.staged&&draft.base!==main)throw conflict();
      const full=await load(draft?.staged?draft.raw:main,id);
      await publish(id,full,main,!draft?.staged);
      changed({id});return full;
    });
  }
  async function commit(id){
    await flush();
    const base=storedRaw(id);
    const full=await hydrate(id);
    if(storedRaw(id)!==base)throw conflict();
    const doc=JSON.parse(full);
    const meta=JSON.parse(base)?.meta;
    if(!meta||M().locked(meta))throw conflict();
    if(states.get(id)?.staged&&doc.meta.rev===meta.rev){
      doc.meta.rev++;doc.meta.updated=now();
    }
    const raw=JSON.stringify(doc);
    const writing=persist(id,raw,{base});
    w.ProjectStore?.sync(raw,id,false,writing);
    return writing;
  }
  async function discard(id){
    return enqueue(async()=>{
      const main=storedRaw(id);
      if(!main)throw Error('未找到项目。');
      const full=await load(main,id);
      const prior=await readSlot(id);
      if(prior?.staged&&prior.base!==main)throw conflict();
      // 只重建工作副本，不重写或删除已提交的主附件。
      const result=await plan(full,wcId(id),null,new Map());
      await insert(result.files);
      try{
        if(storedRaw(id)!==main)throw conflict();
        await writeSlot(id,{id,raw:result.raw,staged:false,base:null});
      }catch(e){await removeRows(result.files);throw e;}
      const keep=refs(JSON.parse(main));
      await removeRows(result.expired.filter(r=>!keep.has(r.id))).catch(()=>{});
      remember(id,full,main);states.set(id,{isolated:true,staged:false,error:''});
      changed({id,discard:true});return photos(JSON.parse(full)).length;
    });
  }
  async function dropWorking(id){
    return enqueue(async()=>{
      const copy=wcId(id);
      const rows=await listBy('projectCopy',[id,copy]);
      const keep=refs(JSON.parse(storedRaw(id)));
      await writeSlot(id,null);
      await removeRows(rows.filter(r=>!keep.has(r.id)));
      leases.get(copy)?.();leases.delete(copy);
      working.delete(id);cache.delete(id);basis.delete(id);states.delete(id);
      try{sessionStorage.removeItem(wcPrefix+id);}catch{}
    });
  }
  async function cloneProject(sourceId,targetId,raw){
    const doc=M().decode(raw);
    if(doc.meta.id!==sourceId||sourceId===targetId||storedRaw(targetId))throw conflict();
    doc.meta={...doc.meta,id:targetId};
    return persist(targetId,M().encode(doc));
  }
  async function migrate(){
    await Adapter()?.ready?.();
    if(!w.indexedDB)return {changed:0};
    await database().catch(()=>null);
    let changed=0;
    const keys=[];
    for(let i=0;i<localStorage.length;i++)keys.push(localStorage.key(i));
    for(const key of keys){
      if(!key?.startsWith(M().prefix))continue;
      const raw=localStorage.getItem(key);
      if(!raw?.includes('data:image/jpeg;base64,'))continue;
      try{
        const id=key.slice(M().prefix.length);
        if(!photos(JSON.parse(raw)).length)continue;
        await persist(id,await load(raw,id),{base:raw});changed++;
      }catch{}
    }
    try{localStorage.setItem(migrateKey,String(1644));}catch{}
    return {changed};
  }
  function ready(){return readyPromise??=migrate();}
  function flush(){return chain;}
  async function thumb(photo){
    const doc=w.Projects?.data();
    if(doc&&photos(doc).includes(photo)&&jpegOk(photo?.jpeg)){
      const id=doc.meta.id;
      const rows=await listBy('projectCopy',[id,wcId(id)]);
      const file=rows.find(r=>r.photoId===photo.id);
      if(file){
        const row=await get(file.id);
        if(row?.jpeg===photo.jpeg&&row.thumb)return row.thumb;
      }
    }
    if(photo?.thumb)return photo.thumb;
    const id=photo?.attachmentId||(attOk(photo?.jpeg)?photo.jpeg.slice(4):'');
    if(id){
      const row=await get(id);
      if(row?.thumb)return row.thumb;
      if(row?.jpeg)return makeThumb(row.jpeg);
    }
    if(jpegOk(photo?.jpeg))return makeThumb(photo.jpeg);
    return photo?.jpeg||'';
  }
  async function blob(photo){
    if(jpegOk(photo?.jpeg))return photo.jpeg;
    const id=photo?.attachmentId||(attOk(photo?.jpeg)?photo.jpeg.slice(4):'');
    const row=id?await get(id):null;
    return row?.jpeg||'';
  }
  async function allRecords(){
    try{return await tx('readonly',(t,get,end)=>get(t.objectStore(catalog).getAll(),end));}
    catch{return [];}
  }
  async function collectRefs(){
    const keep=new Set(),Model=M(),legacy=new Set();
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||![Model.prefix,Model.legacy,Model.previous].some(p=>key.startsWith(p)))continue;
      try{
        const doc=JSON.parse(localStorage.getItem(key));
        for(const p of photos(doc))if(attOk(p.jpeg)){
          keep.add(p.jpeg.slice(4));
          // V16.4.4 以工作副本作主引用，清理前还须保护同源主图。
          legacy.add(doc.meta.id+':'+p.id+':'+p.sha256);
        }
      }catch{throw Error('项目记录异常，请先恢复或导出，再清理附件。');}
    }
    const active=navigator.locks?.query?new Set((await navigator.locks.query()).held.map(x=>x.name)):null;
    const stale=[];
    const slots=await tx('readonly',(t,get,end)=>get(t.objectStore(metaStore).getAll(),end));
    for(const entry of slots)if(entry.raw){
      const copy=entry.key.split(':').at(-1);
      const live=leases.has(copy)||!active||active.has(leaseName(copy));
      if((live||entry.staged)&&storedRaw(entry.id)){
        for(const id of refs(JSON.parse(entry.raw)))keep.add(id);
      }else stale.push(entry.key);
    }
    return {keep,legacy,stale};
  }
  async function stats(){
    await ready();
    const rows=await allRecords();
    const byProject=new Map(),byCopy=new Map(),byKind=new Map();
    let total=0,workingBytes=0,projectBytes=0;
    for(const row of rows){
      total+=row.size||0;
      if(row.scope==='working-copy')workingBytes+=row.size||0;else projectBytes+=row.size||0;
      const pk=row.projectId||'unknown';
      if(!byProject.has(pk))byProject.set(pk,{id:pk,bytes:0,count:0,working:0,project:0});
      const p=byProject.get(pk);p.bytes+=row.size||0;p.count++;p[row.scope==='working-copy'?'working':'project']+=row.size||0;
      if(row.workingCopyId){
        if(!byCopy.has(row.workingCopyId))byCopy.set(row.workingCopyId,{id:row.workingCopyId,projectId:row.projectId,bytes:0,count:0});
        const c=byCopy.get(row.workingCopyId);c.bytes+=row.size||0;c.count++;
      }
      const kind=row.kind||'field';
      byKind.set(kind,(byKind.get(kind)||0)+(row.size||0));
    }
    const quota=await Adapter()?.quota?.()||{usage:0,quota:0,free:0,source:'unknown'};
    return {total,workingBytes,projectBytes,count:rows.length,byProject:[...byProject.values()],byCopy:[...byCopy.values()],
      byKind:Object.fromEntries(byKind),quota,engine:Adapter()?.diagnostics?.()||{engine:'web-idb'}};
  }
  async function unused(prune=false){
    const rows=await allRecords();
    const {keep,legacy,stale}=await collectRefs();
    if(prune&&stale.length)await tx('readwrite',t=>{for(const k of stale)t.objectStore(metaStore).delete(k);});
    return rows.filter(r=>!keep.has(r.id)&&(r.scope!=='project'||!legacy.has(r.projectId+':'+r.photoId+':'+r.sha256)));
  }
  async function orphans(){
    await ready();await flush();
    return unused();
  }
  async function cleanup(discarded){
    await ready();
    return enqueue(async()=>{
      const rows=(await unused(true)).filter(r=>!discarded||r.scope==='working-copy');
      await removeRows(rows);
      changed({cleanup:rows.length});
      return rows.length;
    });
  }
  const cleanupOrphans=()=>cleanup(false),cleanupDiscarded=()=>cleanup(true);
  function editable(row){
    const P=w.Projects,doc=P?.data();
    if(!doc||doc.meta.id!==row.projectId||row.scope!=='working-copy'||row.workingCopyId!==working.get(row.projectId)||
       M().locked(doc.meta)||P.dirty()||P.failed()||status(row.projectId).staged||status(row.projectId).error)return null;
    const p=doc.photos?.find(p=>p.id===row.photoId);
    if(!p||p.marks?.length||p.versions?.length||M().pairs(doc).some(g=>g.a===p.id||g.b===p.id)||
      doc.state.batches?.some(b=>b.issues.some(i=>i.log.some(e=>e.photos?.includes(p.id)))))return null;
    return p;
  }
  async function inspectLarge(limit=120000){
    await flush();
    const rows=await allRecords();
    return rows.filter(r=>(r.size||0)>=limit).sort((a,b)=>b.size-a.size).map(r=>({
      id:r.id,projectId:r.projectId,scope:r.scope,kind:r.kind,size:r.size,photoId:r.photoId,eligible:!!editable(r)
    }));
  }
  async function compress(id,{quality=0.72,max=960,replace=false}={}){
    const row=await get(id);
    if(!row?.jpeg)throw Error('未找到附件。');
    const img=new Image();img.src=row.jpeg;await img.decode();
    const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*scale));
    c.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(img,0,0,c.width,c.height);
    let jpeg=c.toDataURL('image/jpeg',quality);
    if(jpeg.length>=row.jpeg.length)jpeg=row.jpeg;
    if(!replace)return {id,before:row.size,after:jpeg.length,jpeg,replaced:false};
    const P=w.Projects;
    await P.flush();
    const photo=editable(row),doc=P.data();
    if(!photo||photo.jpeg!==row.jpeg)throw Error('仅可压缩当前工程未被证据、对比和标注引用的工作副本照片。');
    if(jpeg===row.jpeg)return {id,before:row.size,after:row.size,replaced:false};
    const revision=doc.meta.rev;
    const backup=await w.ProjectStore.read(row.projectId,revision);
    if(backup.raw!==await hydrate(row.projectId)||doc.meta.rev!==revision||editable(row)!==photo)
      throw Error('请先保存工程并完成备份，再进行压缩。');
    const before=doc.photos;
    P.savePart('photos',before.map(p=>p===photo?plain({...p,jpeg}):p));
    await P.flush();
    if(status(row.projectId).error){
      if(P.data()===doc&&doc.meta.rev===revision+1)doc.photos=before;
      throw Error('压缩未完成，请保留本页重试。');
    }
    return {id,before:row.size,after:jpeg.length,replaced:true};
  }
  async function inspectOwnership(id){return listBy('projectId',id);}
  w.AttachmentStore={
    ready,flush,migrate,hydrate,decodeStored,persist,fork,commit,discard,dropWorking,cloneProject,
    status,canRetry:id=>states.get(id)?.base===storedRaw(id),pendingMeta,pendingRaw,portable,readCached,needsHydration,thumb,blob,stats,orphans,cleanupOrphans,cleanupDiscarded,inspectLarge,compress,
    inspectOwnership,wcId,jpegOk,attOk,photos,cache
  };
  return w.AttachmentStore;
})();
