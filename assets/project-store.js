// 同步工作副本继续供各模块使用。IndexedDB 按工程编号和修订号保存可校验的独立版本。
window.ProjectStore=(()=>{
  'use strict';
  const M=window.ProjectModel,prefix=M.prefix,limit=5,dbName='coating-projects',table='revisions',media='attachments';
  const bytes=x=>new Blob([x]).size;
  const key=id=>prefix+id;
  const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
  const conflict=()=>Error('版本已变化，请刷新清单后核对。');
  const invalid=()=>Error('工程记录校验失败，原件未修改。');
  let opening,chain=Promise.resolve(),failure='',pending=0;
  const issues=new Map();
  function message(e){
    if(e?.name==='QuotaExceededError')return '数据库空间不足，未完成备份。请加密导出并检查容量。';
    return e instanceof Error&&e.name==='Error'?e.message:'本机数据库不可用，请检查浏览器存储权限。仍可在工程页单独导出。';
  }
  function database(){
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName,2);
      let blocked=false;
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains(table))db.createObjectStore(table,{keyPath:['id','rev']});
        if(!db.objectStoreNames.contains(media))db.createObjectStore(media,{keyPath:['id','hash']});
      };
      request.onsuccess=()=>{
        const db=request.result;
        if(blocked){db.close();return;}
        db.onversionchange=()=>{db.close();opening=null;};
        db.onclose=()=>{opening=null;};
        resolve(db);
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>{blocked=true;reject(Error('数据库升级受阻，请关闭其他应用窗口后重试。'));};
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function transaction(mode,work){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction([table,media],mode),store=tx.objectStore(table);
      let result,reason;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(reason||tx.error);
      function guard(fn){
        return ()=>{
          try{fn();}catch(e){reason=e;tx.abort();}
        };
      }
      const get=(request,cb)=>{request.onsuccess=guard(()=>cb(request.result));};
      guard(()=>work(store,get,x=>{result=x;}))();
    });
  }
  // 工作副本及迁移包仍可独立打开。数据库仅在同一工程内共享不可变的照片正文。
  const photos=d=>[...d.photos||[],...d.retainedPhotos||[]];
  const mediaRange=id=>IDBKeyRange.bound([id,''],[id,'\uffff']);
  const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
  async function split(row){
    const d=JSON.parse(row.raw),items=photos(d),files=new Map();
    if(!items.length)return {row,files};
    if(!crypto.subtle)throw Error('当前环境不支持附件校验，工程仍在工作区，请导出备份。');
    for(const p of items){
      if(!p.jpeg.startsWith('data:image/jpeg;base64,'))throw invalid();
      const jpeg=p.jpeg,hash=await digest(jpeg);
      files.set(hash,{id:row.id,hash,jpeg});
      p.jpeg=hash;
    }
    const raw=JSON.stringify(d);
    return {row:{...row,raw,refs:[...files.keys()],sizes:[...files.values()].map(f=>f.jpeg.length),bodyBytes:bytes(raw)},files};
  }
  function join(row,files){
    if(!row?.refs)return row;
    if(!Array.isArray(row.refs)||!row.refs.length||row.refs.some(hash=>typeof hash!=='string'||!/^[0-9a-f]{64}$/.test(hash)))throw invalid();
    const d=JSON.parse(row.raw),map=new Map(files.map(f=>[f.hash,f.jpeg]));
    for(const p of photos(d)){
      if(!row.refs.includes(p.jpeg)||!map.has(p.jpeg))throw Error('备份附件缺失，请保留工作副本并重新核对。');
      p.jpeg=map.get(p.jpeg);
    }
    return {...row,raw:JSON.stringify(d)};
  }
  function collect(s,get,id,keep,files){
    const a=s.transaction.objectStore(media),used=new Set(keep.flatMap(r=>r.refs||[]));
    for(const file of files.values())get(a.get([id,file.hash]),old=>{
      if(!old||old.jpeg!==file.jpeg)a.put(file);
    });
    get(a.getAllKeys(mediaRange(id)),keys=>{
      for(const k of keys)if(!used.has(k[1]))a.delete(k);
    });
  }
  function comparable(raw){
    const d=JSON.parse(raw);
    for(const p of photos(d)){
      if(p.jpeg.startsWith('att:'))p.jpeg=p.sha256;
      delete p.thumb;delete p.mime;delete p.attachmentId;delete p.sha256;delete p.bytes;
    }
    return JSON.stringify(d);
  }
  const equivalent=(a,b)=>a===b||!!(a&&b&&comparable(a)===comparable(b));
  // 列表核对引用与摘要，避免一次还原所有历史版本。仅在导出、恢复时取原图核验。
  const all=(working=new Map())=>transaction('readonly',(s,get,end)=>{
    const items=[],known=new Set(),a=s.transaction.objectStore(media);
    let saved='',available=new Set();
    get(s.openCursor(),cursor=>{
      if(!cursor)return end(items);
      const {raw,refs,sizes,...item}=cursor.value;
      const finish=()=>{
        let matched=false;
        const live=working.get(item.id),hashes=new Set(refs||[]);
        const missing=[...hashes].some(h=>!available.has(h));
        if(!missing&&live?.rev===item.rev)try{matched=equivalent(live.raw,raw);}catch{}
        const result={...item,matched,missing,legacyPhotos:!refs&&typeof raw==='string'&&raw.includes('data:image/jpeg;base64,'),
          attachments:hashes.size,unique:0,stored:item.bodyBytes??item.bytes};
        items.push(result);
        const add=n=>{result.unique+=n;result.stored+=n;};
        for(const [i,h] of (refs||[]).entries())if(available.has(h)&&!known.has(h)){
          known.add(h);
          if(Number.isSafeInteger(sizes?.[i]))add(sizes[i]);
          else get(a.get([item.id,h]),old=>add(old?.jpeg.length||0));
        }
        cursor.continue();
      };
      if(!refs||saved===item.id)return finish();
      known.clear();saved=item.id;
      get(a.getAllKeys(mediaRange(item.id)),keys=>{available=new Set(keys.map(k=>k[1]));finish();});
    });
  });
  async function fetchRow(id,rev){
    const data=await transaction('readonly',(s,get,end)=>get(s.get([id,rev]),row=>{
      if(!row?.refs)return end({row,files:[]});
      const files=[],a=s.transaction.objectStore(media);
      let left=row.refs.length;
      if(!left)return end({row,files});
      for(const hash of row.refs)get(a.get([id,hash]),f=>{
        if(!f)throw Error('附件缺失，请保留原件并重新核对。');
        files.push(f);
        if(!--left)end({row,files});
      });
    }));
    for(const file of data.files)if(await digest(file.jpeg)!==file.hash)throw Error('附件校验失败，未覆盖原工程。');
    return join(data.row,data.files);
  }
  function verify(raw,id,rev){
    const doc=M.decode(raw);
    if(doc.meta.id!==id||doc.meta.rev!==rev)throw invalid();
    return doc;
  }
  function entry(raw,meta,pin=false){
    const {id,rev,name,stage,updated}=meta;
    return {id,rev,name,stage,updated,pin,raw,bytes:bytes(raw),at:M.now()};
  }
  async function put(raw,id,manual){
    const rev=JSON.parse(raw).meta.rev;
    const doc=verify(raw,id,rev);
    const {row,files}=await split(entry(raw,doc.meta,manual));
    if(join(row,[...files.values()]).raw!==raw)throw invalid();
    let current=localStorage.getItem(key(id));
    if(current!==raw&&window.AttachmentStore){
      try{if(await AttachmentStore.hydrate(id)===raw)current=raw;}catch{}
    }
    return transaction('readwrite',(s,get,end)=>get(s.getAll(range(id)),rows=>{
      // 排队期间工作副本可能被其他窗口更新、移走或删除。
      if(current!==raw){if(manual)throw conflict();return end(false);}
      const prior=rows.at(-1);
      if(prior&&(prior.rev>rev||prior.rev===rev&&!equivalent(prior.raw,prior.refs?row.raw:raw)))throw conflict();
      if(prior?.rev===rev){
        if(files.size||manual&&!prior.pin){
          s.put({...row,pin:manual||prior.pin,at:prior.at});
          collect(s,get,id,[...rows.slice(0,-1),row],files);
        }
        return end(true);
      }
      s.add(row);
      const auto=rows.filter(x=>!x.pin);
      if(!manual)auto.push(row);
      const expired=new Set(auto.slice(0,-limit));
      for(const item of expired)s.delete([id,item.rev]);
      if(files.size||rows.some(r=>r.refs))collect(s,get,id,[...rows.filter(r=>!expired.has(r)),row],files);
      end(true);
    }));
  }
  function notify(){
    const msg=failure||issues.values().next().value;
    for(const item of document.querySelectorAll('[data-lot-backup]')){
      item.textContent=msg?'备份待核':pending?'备份中…':'已存本机';
      item.title=msg||'本机工程';
      item.classList.toggle('lot-alert',!!msg);
    }
    for(const item of document.querySelectorAll('[data-db-status]')){
      item.textContent=msg|| (pending?'正在备份…':'管理备份与迁移');
      item.classList.toggle('ax-error',!!msg);
    }
  }
  function sync(raw,id,manual=false,writing=null){
    pending++;notify();
    const task=chain.then(async()=>{if(writing)await writing;return put(raw,id,manual);}).then(ok=>{
      if(ok)issues.delete(id);
      return ok;
    }).catch(e=>{issues.set(id,message(e));return false;}).finally(()=>{pending--;notify();});
    chain=task;
    return task;
  }
  function inventory(){
    const working=new Map(),old=[],broken=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const source=[prefix,M.legacy,M.previous].find(p=>k?.startsWith(p));
      if(!source)continue;
      const raw=localStorage.getItem(k);
      try{
        const m=JSON.parse(raw).meta;
        M.validateMeta(m);
        if(source+m.id!==k)throw invalid();
        const item={...m,bytes:bytes(raw),source};
        Object.defineProperty(item,'raw',{value:raw,enumerable:false});
        if(source===prefix)working.set(m.id,item);
        else old.push(item);
      }catch{broken.push(bytes(raw));}
    }
    return {working,old,broken};
  }
  async function scan(){
    try{
      const {working}=inventory();
      const latestById=new Map((await all(working)).map(item=>[item.id,item]));
      for(const id of issues.keys())if(!working.has(id))issues.delete(id);
      for(const item of working.values()){
        const latest=latestById.get(item.id);
        if(latest?.matched){issues.delete(item.id);continue;}
        const raw=window.AttachmentStore?await AttachmentStore.hydrate(item.id):item.raw;
        await sync(raw,item.id);
      }
      failure='';
    }catch(e){failure=message(e);}
    notify();
  }
  async function read(id,rev){
    const row=await fetchRow(id,rev);
    if(!row)throw conflict();
    verify(row.raw,id,rev);
    return row;
  }
  async function park(id,rev){
    if(window.Projects.scope()===id)throw Error('请在工程项目中先返回临时工作区。');
    const entry=await read(id,rev);
    const base=localStorage.getItem(key(id));
    const current=window.AttachmentStore?await AttachmentStore.hydrate(id):base;
    return transaction('readonly',(s,get)=>get(s.openCursor(range(id),'prev'),cursor=>{
      if(cursor?.value.rev!==rev||!equivalent(current,entry.raw)||localStorage.getItem(key(id))!==base||window.Projects.scope()===id)throw conflict();
      localStorage.removeItem(key(id));
    })).then(()=>window.AttachmentStore?.dropWorking(id));
  }
  async function resume(id,rev){
    const entry=await read(id,rev);
    await transaction('readonly',(s,get)=>get(s.openCursor(range(id),'prev'),cursor=>{
      if(cursor?.value.rev!==rev||localStorage.getItem(key(id))!=null||window.Projects.scope()===id)throw conflict();
    }));
    if(window.AttachmentStore&&photos(JSON.parse(entry.raw)).length)
      return AttachmentStore.persist(id,entry.raw,{base:null});
    if(localStorage.getItem(key(id))!=null)throw conflict();
    try{localStorage.setItem(key(id),entry.raw);}
    catch{throw Error('工作区空间不足或不可写，数据库中的工程仍保留。');}

  }
  // 旧版按工程转换。所有正文、修订清单和清理在同一事务中提交。
  async function compact(id){
    await chain;
    const rows=await transaction('readonly',(s,get,end)=>get(s.getAll(range(id)),end));
    const next=[],files=new Map();
    for(const original of rows){
      if(original.refs){await read(id,original.rev);next.push(original);continue;}
      verify(original.raw,id,original.rev);
      const part=await split(original);
      if(join(part.row,[...part.files.values()]).raw!==original.raw)throw invalid();
      for(const [k,v] of part.files)files.set(k,v);
      next.push(part.row);
    }
    return transaction('readwrite',(s,get)=>get(s.getAll(range(id)),live=>{
      if(live.length!==rows.length||live.some((r,i)=>r.rev!==rows[i].rev||r.pin!==rows[i].pin||r.raw!==rows[i].raw))throw conflict();
      for(const row of next)s.put(row);
      collect(s,get,id,next,files);
    }));
  }
  async function remove(id,rev){
    await chain;
    return transaction('readwrite',(s,get)=>get(s.getAll(range(id)),rows=>{
      if(localStorage.getItem(key(id))!=null||rows.at(-1)?.rev!==rev||window.Projects.scope()===id)throw conflict();
      if(M.locked(rows.at(-1)))throw Error('已归档或中止的项目保留只读版本。');
      s.delete(range(id));s.transaction.objectStore(media).delete(mediaRange(id));
    }));
  }
  function prune(id,rev,head){
    return transaction('readwrite',(s,get)=>get(s.getAll(range(id)),rows=>{
      if(rows.at(-1)?.rev!==head||rev===head||!rows.some(r=>r.rev===rev))throw conflict();
      s.delete([id,rev]);collect(s,get,id,rows.filter(r=>r.rev!==rev),new Map());
    }));
  }
  function duplicate(raw,label){
    const doc=M.decode(raw),m=doc.meta,time=M.now();
    doc.meta={...m,id:M.id(),originId:m.id,rev:1,created:time,updated:time,name:m.name.slice(0,44)+' · '+label,
      events:[...(m.events||[]),{time,action:label+'副本',stage:m.stage}]};
    const encoded=window.AttachmentStore?AttachmentStore.portable(M.encode(doc)):M.encode(doc);
    verify(encoded,doc.meta.id,1);
    return entry(encoded,doc.meta);
  }
  async function insert(rows){
    const parts=[];
    for(const row of rows){verify(row.raw,row.id,row.rev);parts.push(await split(row));}
    return transaction('readwrite',s=>{
      for(const {row,files} of parts){
        if(localStorage.getItem(key(row.id))!=null)throw conflict();
        s.add(row);
        for(const v of files.values())s.transaction.objectStore(media).add(v);
      }
    });
  }
  async function restore(id,rev){
    const row=await read(id,rev);
    const copy=duplicate(row.raw,'恢复');
    await insert([copy]);return copy;
  }
  const bundleType='coating-move/1';
  function bundle(rows){
    if(!rows.length)throw Error('请先选择工程。');
    for(const row of rows){
      verify(row.raw,row.id,row.rev);
      if(row.bytes>6*1024*1024)throw Error('单项目过大，请分开处理。');
    }
    const raw=JSON.stringify({type:bundleType,created:M.now(),projects:rows.map(row=>row.raw)});
    if(bytes(raw)>24*1024*1024)throw Error('迁移包超过 24 MB，请分批选择。');
    return raw;
  }
  function preview(raw){
    const data=JSON.parse(raw);
    const items=data?.type===bundleType?data.projects:[raw];
    if(!Array.isArray(items)||!items.length)throw invalid();
    const ids=new Set();
    const copies=items.map(item=>{
      if(typeof item!=='string'||bytes(item)>6*1024*1024)throw invalid();
      const copy=duplicate(item,'迁移');
      const origin=JSON.parse(copy.raw).meta.originId;
      if(ids.has(origin))throw Error('迁移包中工程编号重复，未导入。');
      ids.add(origin);return copy;
    });
    return copies;
  }
  return {equivalent,compact,scan,sync,all,read,inventory,park,resume,prune,remove,restore,preview,bundle,insert,notify,
    message,limit,flush:()=>chain,status:()=>failure||issues.values().next().value||''};
})();
