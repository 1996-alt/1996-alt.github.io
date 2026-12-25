// 工作副本附件独立存储。主工程、各工作副本互不共享可写附件记录。
window.AttachmentStore=(()=>{
  'use strict';
  const w=window,M=()=>w.ProjectModel,Adapter=()=>w.CoatingStorageAdapter;
  const dbName='coating-attachments',store='files',metaStore='meta';
  const migrateKey='coating.foundation.v',wcPrefix='coating.wc.';
  const jpegOk=v=>typeof v==='string'&&v.length<=230000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v);
  const attOk=v=>typeof v==='string'&&/^att:[0-9a-f-]{36}$/.test(v);
  const photos=d=>[...(d?.photos||[]),...(d?.retainedPhotos||[])];
  const now=()=>new Date().toISOString();
  const uid=()=>crypto.randomUUID();
  let opening,chain=Promise.resolve(),readyPromise,migrated=false;
  const cache=new Map(),working=new Map(),pending=new Map();
  function enqueue(work){
    const task=chain.then(work,work);chain=task.catch(()=>{});return task;
  }
  function database(){
    if(!w.indexedDB)return Promise.reject(Error('附件库不可用'));
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName,1);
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
        if(!db.objectStoreNames.contains(metaStore))db.createObjectStore(metaStore,{keyPath:'key'});
      };
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>{db.close();opening=null;};
        resolve(db);
      };
      request.onerror=()=>reject(request.error);
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function tx(mode,work){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const t=db.transaction([store,metaStore],mode);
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
  function wcId(projectId){
    if(working.has(projectId))return working.get(projectId);
    let id='';
    try{id=sessionStorage.getItem(wcPrefix+projectId)||'';}catch{}
    if(!/^[0-9a-f-]{36}$/.test(id))id=uid();
    working.set(projectId,id);
    try{sessionStorage.setItem(wcPrefix+projectId,id);}catch{}
    return id;
  }
  async function listBy(index,value){
    return tx('readonly',(t,get,end)=>get(t.objectStore(store).index(index).getAll(value),end));
  }
  async function get(id){
    if(!id)return null;
    return tx('readonly',(t,get,end)=>get(t.objectStore(store).get(id),end));
  }
  async function putRecord(row){
    const adapter=Adapter();
    if(adapter){
      const path=adapter.path(row.scope,row.scope==='working-copy'?row.workingCopyId:row.projectId,row.id);
      try{await adapter.writeAttachment(path,{mime:row.mime,data:row.jpeg,sha256:row.sha256,size:row.size});}catch{}
    }
    return tx('readwrite',t=>{t.objectStore(store).put(row);});
  }
  async function removeRecord(row){
    const adapter=Adapter();
    if(adapter){
      const path=adapter.path(row.scope,row.scope==='working-copy'?row.workingCopyId:row.projectId,row.id);
      try{await adapter.deleteAttachment(path);}catch{}
    }
    return tx('readwrite',t=>{t.objectStore(store).delete(row.id);});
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
  async function writePhoto(doc,photo,scope,workingCopyId,sourceAttachmentId=''){
    const jpeg=photo.jpeg;
    if(!jpegOk(jpeg))throw Error('照片数据格式无效。');
    const sha256=await digest(jpeg);
    const row={
      id:uid(),projectId:doc.meta.id,scope,workingCopyId:scope==='working-copy'?workingCopyId:'',
      sourceAttachmentId:sourceAttachmentId||photo.attachmentId||'',photoId:photo.id,
      sha256,size:jpeg.length,mime:'image/jpeg',kind:kindOf(doc,photo),
      jpeg,thumb:await makeThumb(jpeg),createdAt:photo.time||now(),updatedAt:now(),
      owner:ownerKey(scope,doc.meta.id,workingCopyId)
    };
    await putRecord(row);
    return row;
  }
  function stripPhoto(photo,row){
    const next={...photo,jpeg:'att:'+row.id,attachmentId:row.id,sha256:row.sha256,bytes:row.size,mime:row.mime};
    return next;
  }
  async function isolate(raw,scope='working-copy'){
    const doc=typeof raw==='string'?JSON.parse(raw):JSON.parse(JSON.stringify(raw));
    const projectId=doc.meta.id,workingCopyId=scope==='working-copy'?wcId(projectId):'';
    const existing=await listBy(scope==='working-copy'?'workingCopyId':'projectId',scope==='working-copy'?workingCopyId:projectId);
    const byPhoto=new Map(existing.filter(r=>r.scope===scope).map(r=>[r.photoId,r]));
    const keep=new Set();
    for(const photo of photos(doc)){
      let jpeg=photo.jpeg,source='';
      if(attOk(jpeg)){
        const old=await get(jpeg.slice(4));
        if(!old)throw Error('附件缺失，请保留原件并重新核对。');
        jpeg=old.jpeg;source=old.id;
        if(old.scope===scope&&(scope!=='working-copy'||old.workingCopyId===workingCopyId)&&old.jpeg===jpeg){
          keep.add(old.id);photo.jpeg='att:'+old.id;photo.attachmentId=old.id;photo.sha256=old.sha256;photo.bytes=old.size;photo.mime=old.mime;
          continue;
        }
      }else if(!jpegOk(jpeg)&&photo.attachmentId){
        const old=await get(photo.attachmentId);
        if(old){jpeg=old.jpeg;source=old.id;}
      }
      const prior=byPhoto.get(photo.id);
      if(prior&&prior.jpeg===jpeg){
        keep.add(prior.id);
        Object.assign(photo,stripPhoto(photo,prior));
        continue;
      }
      const row=await writePhoto({...doc,photos:doc.photos,retainedPhotos:doc.retainedPhotos}, {...photo,jpeg}, scope, workingCopyId, source||prior?.id||'');
      keep.add(row.id);
      Object.assign(photo,stripPhoto(photo,row));
    }
    for(const row of existing)if(row.scope===scope&&!keep.has(row.id))await removeRecord(row);
    return doc;
  }
  async function hydrateDoc(doc){
    if(!doc)return doc;
    for(const photo of photos(doc)){
      if(jpegOk(photo.jpeg))continue;
      const id=attOk(photo.jpeg)?photo.jpeg.slice(4):photo.attachmentId;
      let row=id?await get(id):null;
      if(!row?.jpeg&&photo.id&&doc.meta?.id){
        const projectRows=await listBy('projectId',doc.meta.id);
        row=projectRows.find(r=>r.scope==='project'&&r.photoId===photo.id)||null;
      }
      if(!row?.jpeg)throw Error('附件缺失，请保留工作副本并重新核对。');
      photo.jpeg=row.jpeg;photo.attachmentId=row.id;photo.sha256=row.sha256;photo.bytes=row.size;photo.mime=row.mime;photo.thumb=row.thumb||photo.thumb;
    }
    return doc;
  }
  function storedRaw(id){
    const prefix=M().prefix;
    return localStorage.getItem(prefix+id);
  }
  async function hydrate(id){
    const raw=storedRaw(id);
    if(!raw)throw Error('未找到项目。');
    if(cache.has(id)){
      try{
        const cached=JSON.parse(cache.get(id)),live=JSON.parse(raw);
        if(live?.meta?.rev===cached?.meta?.rev)return cache.get(id);
      }catch{}
      cache.delete(id);
    }
    const doc=JSON.parse(raw);
    if(photos(doc).some(p=>attOk(p.jpeg)||p.attachmentId&&!jpegOk(p.jpeg)))await hydrateDoc(doc);
    const encoded=M().encode(M().decode(JSON.stringify(doc)));
    cache.set(id,encoded);
    return encoded;
  }
  function readCached(id){
    return cache.get(id)||null;
  }
  async function persist(id,hydratedRaw,{commit=true}={}){
    return enqueue(async()=>{
      const Model=M();
      const canonical=M().encode(M().decode(hydratedRaw));
      cache.set(id,canonical);
      hydratedRaw=canonical;
      try{localStorage.setItem(Model.prefix+id,hydratedRaw);}catch{}
      if(!w.indexedDB)return hydratedRaw;
      try{
        const isolated=await isolate(hydratedRaw,'working-copy');
        if(commit)await isolate(hydratedRaw,'project');
        const stored=JSON.stringify(isolated);
        try{localStorage.setItem(Model.prefix+id,stored);}
        catch{localStorage.setItem(Model.prefix+id,hydratedRaw);throw Error('本机空间不足或禁止存储，请立即导出当前项目。');}
        pending.delete(id);
        w.dispatchEvent(new CustomEvent('attachment-changed',{detail:{id}}));
        return stored;
      }catch(e){
        try{localStorage.setItem(Model.prefix+id,hydratedRaw);}catch{}
        return hydratedRaw;
      }
    });
  }
  async function fork(id){
    return enqueue(async()=>{
      const raw=await hydrate(id);
      wcId(id);
      if(!w.indexedDB){cache.set(id,raw);return raw;}
      await isolate(raw,'project');
      const isolated=await isolate(raw,'working-copy');
      localStorage.setItem(M().prefix+id,JSON.stringify(isolated));
      cache.set(id,raw);
      return raw;
    });
  }
  async function commit(id){
    const raw=cache.get(id)||await hydrate(id);
    return persist(id,raw,{commit:true});
  }
  async function discard(id){
    return enqueue(async()=>{
      const copy=wcId(id);
      const rows=await listBy('workingCopyId',copy);
      for(const row of rows)await removeRecord(row);
      cache.delete(id);
      const projectRows=await listBy('projectId',id);
      const photosProject=projectRows.filter(r=>r.scope==='project');
      try{sessionStorage.removeItem(wcPrefix+id);}catch{}
      working.delete(id);
      const raw=storedRaw(id);
      if(raw){
        const doc=JSON.parse(raw);
        await hydrateDoc(doc);
        const hydrated=JSON.stringify(doc);
        cache.set(id,hydrated);
        const isolated=await isolate(hydrated,'working-copy');
        localStorage.setItem(M().prefix+id,JSON.stringify(isolated));
      }
      w.dispatchEvent(new CustomEvent('attachment-changed',{detail:{id,discard:true}}));
      return photosProject.length;
    });
  }
  async function dropWorking(id){
    const copy=working.get(id)||sessionStorage.getItem(wcPrefix+id);
    if(!copy)return;
    const rows=await listBy('workingCopyId',copy);
    for(const row of rows)await removeRecord(row);
    working.delete(id);cache.delete(id);
    try{sessionStorage.removeItem(wcPrefix+id);}catch{}
  }
  async function cloneProject(sourceId,targetId,hydratedRaw){
    return enqueue(async()=>{
      const doc=M().decode(hydratedRaw);
      doc.meta={...doc.meta,id:targetId};
      cache.set(targetId,M().encode(doc));
      await persistUnlocked(targetId,M().encode(doc));
    });
  }
  async function persistUnlocked(id,hydratedRaw){
    const Model=M();
    cache.set(id,hydratedRaw);
    if(!w.indexedDB){localStorage.setItem(Model.prefix+id,hydratedRaw);return;}
    const isolated=await isolate(hydratedRaw,'working-copy');
    await isolate(hydratedRaw,'project');
    localStorage.setItem(Model.prefix+id,JSON.stringify(isolated));
  }
  function needsHydration(raw){
    return typeof raw==='string'&&(raw.includes('"att:')||raw.includes('"attachmentId"'))&&!raw.includes('data:image/jpeg;base64,');
  }
  async function decodeStored(raw,id){
    if(!raw)throw Error('未找到项目。');
    if(id&&cache.has(id)&&!needsHydration(cache.get(id)))return M().decode(cache.get(id));
    if(needsHydration(raw)||photos(JSON.parse(raw)).some(p=>attOk(p.jpeg))){
      const doc=JSON.parse(raw);await hydrateDoc(doc);
      const encoded=M().encode(M().decode(JSON.stringify(doc)));
      if(id)cache.set(id,encoded);
      return M().decode(encoded);
    }
    return M().decode(raw);
  }
  async function migrateOne(key,raw){
    const doc=JSON.parse(raw);
    if(!doc?.meta?.id)return false;
    const id=doc.meta.id;
    if(!photos(doc).length){
      cache.set(id,raw);return false;
    }
    if(photos(doc).every(p=>attOk(p.jpeg))){
      await hydrateDoc(doc);
      cache.set(id,JSON.stringify(doc));
      return false;
    }
    if(!photos(doc).some(p=>jpegOk(p.jpeg)))return false;
    cache.set(id,raw);
    await persistUnlocked(id,raw);
    return true;
  }
  async function migrate(){
    await Adapter()?.ready?.();
    if(!w.indexedDB){migrated=true;return {changed:0};}
    await database().catch(()=>null);
    let changed=0;
    const keys=[];
    for(let i=0;i<localStorage.length;i++)keys.push(localStorage.key(i));
    for(const key of keys){
      if(!key)continue;
      const Model=M();
      if(![Model.prefix,Model.legacy,Model.previous].some(p=>key.startsWith(p)))continue;
      const raw=localStorage.getItem(key);
      try{if(await migrateOne(key,raw))changed++;}catch{}
    }
    try{localStorage.setItem(migrateKey,String(1644));}catch{}
    migrated=true;
    return {changed};
  }
  async function ready(){
    if(readyPromise)return readyPromise;
    readyPromise=migrate();
    return readyPromise;
  }
  function flush(){return chain;}
  async function thumb(photo){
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
  function referencedIds(doc){
    const ids=new Set();
    for(const p of photos(doc)){
      if(p.attachmentId)ids.add(p.attachmentId);
      if(attOk(p.jpeg))ids.add(p.jpeg.slice(4));
    }
    return ids;
  }
  async function allRecords(){
    try{return await tx('readonly',(t,get,end)=>get(t.objectStore(store).getAll(),end));}
    catch{return [];}
  }
  async function collectRefs(){
    const refs=new Set(),Model=M();
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||![Model.prefix,Model.legacy,Model.previous].some(p=>key.startsWith(p)))continue;
      try{
        const doc=JSON.parse(localStorage.getItem(key));
        for(const id of referencedIds(doc))refs.add(id);
        if(doc.meta?.id&&cache.has(doc.meta.id))for(const id of referencedIds(JSON.parse(cache.get(doc.meta.id))))refs.add(id);
      }catch{}
    }
    try{
      const backups=await w.ProjectStore?.all?.()||[];
      for(const row of backups){
        try{
          const entry=await w.ProjectStore.read(row.id,row.rev);
          const doc=JSON.parse(entry.raw);
          for(const p of photos(doc))if(p.attachmentId)refs.add(p.attachmentId);
        }catch{}
      }
    }catch{}
    return refs;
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
  async function orphans(){
    await ready();
    const refs=await collectRefs();
    const rows=await allRecords();
    return rows.filter(r=>!refs.has(r.id));
  }
  async function cleanupOrphans(){
    const list=await orphans();
    for(const row of list)await removeRecord(row);
    w.dispatchEvent(new CustomEvent('attachment-changed',{detail:{cleanup:list.length}}));
    return list.length;
  }
  async function cleanupDiscarded(){
    await ready();
    const live=new Set([...working.values()]);
    try{
      for(let i=0;i<sessionStorage.length;i++){
        const key=sessionStorage.key(i);
        if(key?.startsWith(wcPrefix))live.add(sessionStorage.getItem(key));
      }
    }catch{}
    const rows=await allRecords();
    let n=0;
    for(const row of rows)if(row.scope==='working-copy'&&!live.has(row.workingCopyId)){await removeRecord(row);n++;}
    return n;
  }
  async function inspectLarge(limit=120000){
    const rows=await allRecords();
    return rows.filter(r=>(r.size||0)>=limit).sort((a,b)=>b.size-a.size).map(r=>({id:r.id,projectId:r.projectId,scope:r.scope,kind:r.kind,size:r.size,photoId:r.photoId}));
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
    const next={...row,jpeg,size:jpeg.length,sha256:await digest(jpeg),thumb:await makeThumb(jpeg),updatedAt:now(),sourceAttachmentId:row.id};
    await putRecord(next);
    if(cache.has(row.projectId)){
      const doc=JSON.parse(cache.get(row.projectId));
      for(const p of photos(doc))if(p.attachmentId===row.id||p.id===row.photoId){p.jpeg=jpeg;p.bytes=jpeg.length;p.sha256=next.sha256;}
      cache.set(row.projectId,JSON.stringify(doc));
    }
    w.dispatchEvent(new CustomEvent('attachment-changed',{detail:{id:row.projectId,compress:true}}));
    return {id,before:row.size,after:jpeg.length,replaced:true};
  }
  async function inspectOwnership(id){
    const rows=(await allRecords()).filter(r=>r.projectId===id);
    return rows.map(({jpeg,thumb,...meta})=>meta);
  }
  w.AttachmentStore={
    ready,flush,migrate,hydrate,decodeStored,persist,fork,commit,discard,dropWorking,cloneProject,
    readCached,needsHydration,thumb,blob,stats,orphans,cleanupOrphans,cleanupDiscarded,inspectLarge,compress,
    inspectOwnership,wcId,jpegOk,attOk,photos,cache
  };
  return w.AttachmentStore;
})();
