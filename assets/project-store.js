// 同步工作副本继续供各模块使用。IndexedDB 按工程编号和修订号保存可校验的独立版本。
window.ProjectStore=(()=>{
  'use strict';
  const M=window.ProjectModel,prefix=M.prefix,limit=5,dbName='coating-projects',table='revisions';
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
      const request=indexedDB.open(dbName,1);
      request.onupgradeneeded=()=>request.result.createObjectStore(table,{keyPath:['id','rev']});
      request.onsuccess=()=>{
        const db=request.result;
        db.onversionchange=()=>{db.close();opening=null;};
        db.onclose=()=>{opening=null;};
        resolve(db);
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('数据库升级受阻，请关闭其他应用窗口后重试。'));
    }).catch(e=>{opening=null;throw e;});
    return opening;
  }
  async function transaction(mode,work){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(table,mode),store=tx.objectStore(table);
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
  // 逐条扫描，列表不保留历史配方、记录或完整 JSON。
  const all=(working=new Map())=>transaction('readonly',(s,get,end)=>{
    const items=[];
    get(s.openCursor(),cursor=>{
      if(!cursor)return end(items);
      const {raw,...item}=cursor.value;
      items.push({...item,matched:working.get(item.id)?.raw===raw});
      cursor.continue();
    });
  });
  const fetchRow=(id,rev)=>transaction('readonly',(s,get,end)=>get(s.get([id,rev]),end));
  function verify(raw,id,rev){
    const doc=M.decode(raw);
    if(doc.meta.id!==id||doc.meta.rev!==rev)throw invalid();
    return doc;
  }
  function entry(raw,meta,pin=false){
    const {id,rev,name,stage,updated}=meta;
    return {id,rev,name,stage,updated,pin,raw,bytes:bytes(raw),at:M.now()};
  }
  function put(raw,id,manual){
    const rev=JSON.parse(raw).meta.rev;
    const doc=verify(raw,id,rev);
    const row=entry(raw,doc.meta,manual);
    return transaction('readwrite',(s,get,end)=>get(s.getAll(range(id)),rows=>{
      // 排队期间工作副本可能被其他窗口更新、移走或删除。
      const current=localStorage.getItem(key(id));
      if(current!==raw){if(manual)throw conflict();return end(false);}
      const prior=rows.at(-1);
      if(prior&&(prior.rev>rev||prior.rev===rev&&prior.raw!==raw))throw conflict();
      if(prior?.rev===rev){
        if(manual&&!prior.pin)s.put({...prior,pin:true});
        return end(true);
      }
      s.add(row);
      const auto=rows.filter(x=>!x.pin);
      if(!manual)auto.push(row);
      for(const item of auto.slice(0,-limit))s.delete([id,item.rev]);
      end(true);
    }));
  }
  function notify(){
    const msg=failure||issues.values().next().value;
    for(const item of document.querySelectorAll('[data-db-status]')){
      item.textContent=msg|| (pending?'正在备份…':'管理备份与迁移');
      item.classList.toggle('ax-error',!!msg);
    }
  }
  function sync(raw,id,manual=false){
    pending++;notify();
    const task=chain.then(()=>put(raw,id,manual)).then(ok=>{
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
        const item={...m,bytes:bytes(raw),raw,source};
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
        await sync(item.raw,item.id);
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
    return transaction('readwrite',(s,get)=>get(s.openCursor(range(id),'prev'),cursor=>{
      const row=cursor?.value;
      if(!row||row.rev!==rev||localStorage.getItem(key(id))!==row.raw||window.Projects.scope()===id)throw conflict();
      verify(row.raw,id,rev);
      localStorage.removeItem(key(id));
    }));
  }
  function resume(id,rev){
    return transaction('readonly',(s,get)=>get(s.getAll(range(id)),rows=>{
      const row=rows.at(-1);
      if(!row||row.rev!==rev||localStorage.getItem(key(id))!=null||window.Projects.scope()===id)throw conflict();
      verify(row.raw,id,rev);
      try{localStorage.setItem(key(id),row.raw);}
      catch{throw Error('工作区空间不足或不可写，数据库中的工程仍保留。');}
    }));
  }
  async function remove(id,rev){
    await chain;
    return transaction('readwrite',(s,get)=>get(s.getAll(range(id)),rows=>{
      if(localStorage.getItem(key(id))!=null||rows.at(-1)?.rev!==rev||window.Projects.scope()===id)throw conflict();
      if(M.locked(rows.at(-1)))throw Error('已归档或中止的项目保留只读版本。');
      s.delete(range(id));
    }));
  }
  function prune(id,rev,head){
    return transaction('readwrite',(s,get)=>get(s.getAll(range(id)),rows=>{
      if(rows.at(-1)?.rev!==head||rev===head||!rows.some(r=>r.rev===rev))throw conflict();
      s.delete([id,rev]);
    }));
  }
  function duplicate(raw,label){
    const doc=M.decode(raw),m=doc.meta,time=M.now();
    doc.meta={...m,id:M.id(),originId:m.id,rev:1,created:time,updated:time,name:m.name.slice(0,44)+' · '+label,
      events:[...(m.events||[]),{time,action:label+'副本',stage:m.stage}]};
    const encoded=M.encode(doc);
    verify(encoded,doc.meta.id,1);
    return entry(encoded,doc.meta);
  }
  function insert(rows){
    return transaction('readwrite',s=>{
      for(const row of rows){
        if(localStorage.getItem(key(row.id))!=null)throw conflict();
        s.add(row);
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
  return {scan,sync,all,read,inventory,park,resume,prune,remove,restore,preview,bundle,insert,notify,
    message,limit,flush:()=>chain,status:()=>failure||issues.values().next().value||''};
})();
