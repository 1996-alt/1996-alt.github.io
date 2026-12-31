// V17.6.0 APP 运行环境自检、全量备份恢复与真机五项验收。延后挂载，避免拖慢冷启动。
(()=>{
  'use strict';
  if(typeof document==='undefined'||window.AppRuntime)return;
  const w=window,$=id=>document.getElementById(id);
  const BACKUP_APP='coating-assistant-full-backup';
  const ROLLBACK_KEY='coating.fullBackup.rollback';
  const QA_KEY='coating.deviceQa.v1';
  const skipKey=/access|password|secret|token/i;
  const caps=[
    ['附件本地存储',['readAttachment','writeAttachment','listAttachments']],
    ['选图 / 拍照',['pickImage']],
    ['SAF 文件导出',['exportFile']],
    ['系统返回手势',['handleBack','handleBackGesture']],
    ['更新检查',['checkAppUpdate','checkUpdateUrl','checkForUpdate']]
  ];
  const qaItems=[
    {id:'photo',title:'1. 选图 / 拍照',href:'index.html?view=projects',hint:'现场记录中选相册，再拍一张。预览可见，取消不写入。'},
    {id:'excel',title:'2. Excel 与工程导入导出',href:'index.html?view=calc&calc=pump',hint:'导入 .xlsx 批量计算，再导出结果与工程备份。'},
    {id:'offline',title:'3. 断网离线存储恢复',href:'index.html?view=admin',hint:'离线包就绪后开飞行模式，计算、材料和已存工程仍在。'},
    {id:'update',title:'4. version.json 联网检查更新',href:'index.html?view=admin',hint:'联网打开检查更新，只读取同源清单。'},
    {id:'back',title:'5. 系统返回手势',href:'index.html?view=projects',hint:'打开预览、侧栏或更多菜单后返回，先关闭页内层。'}
  ];
  const qaState={untested:'未测',pass:'通过',fail:'异常'};
  let notice='', noticeAt=0, noticeBad=false;
  function size(n){
    if(!Number.isFinite(n)||n<0)return '未知';
    const i=n>=1024**3?3:n>=1024**2?2:n>=1024?1:0;
    return +(n/1024**i).toFixed(2)+' '+['B','KB','MB','GB'][i];
  }
  function runtimeKind(){
    const engine=w.CoatingNativeBridge?.diagnostics?.();
    if(engine?.bridge||engine?.capacitor)return 'Android 原生 APP';
    if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return '独立 PWA';
    return '普通浏览器';
  }
  function capReady(engine,names){
    return names.some(name=>engine?.capabilities?.[name]);
  }
  async function swState(){
    if(!navigator.serviceWorker)return '当前环境无 Service Worker';
    try{
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg?.active?.state==='activated')return navigator.serviceWorker.controller?'已激活并接管页面':'已激活';
      if(reg?.installing)return '正在安装';
      if(reg?.waiting)return '已下载，等待切换';
      return '尚未激活';
    }catch{return '无法读取离线包状态';}
  }
  async function storageInfo(){
    let estimate={usage:0,quota:0};
    try{estimate=await navigator.storage?.estimate?.()||estimate;}catch{}
    let attach={usage:0,quota:0,free:0,source:'unknown'};
    try{attach=await w.CoatingNativeBridge?.quota?.()||attach;}catch{}
    let files=0;
    try{files=(await w.CoatingNativeBridge?.listAttachments?.(''))?.length||0;}catch{}
    return {estimate,attach,files};
  }
  function download(name,text){
    const blob=new Blob([text],{type:'application/json'});
    const go=async()=>{
      if(w.CoatingNativeBridge?.exportBlob){
        const result=await w.CoatingNativeBridge.exportBlob(blob,name,()=>{});
        if(result==='saved'||result==='cancelled')return result;
      }
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
      return 'requested';
    };
    return go();
  }
  function projectPrefix(){
    return w.ProjectModel?.prefix||'coating.project.v15.1.';
  }
  async function collectFullBackup(){
    const local={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||skipKey.test(key)||key===ROLLBACK_KEY)continue;
      local[key]=localStorage.getItem(key);
    }
    const projects=[];
    try{
      const rows=await w.ProjectStore?.all?.()||[];
      const latest=new Map();
      for(const row of rows){
        const prev=latest.get(row.id);
        if(!prev||row.rev>prev.rev)latest.set(row.id,row);
      }
      for(const row of latest.values()){
        try{
          const full=await w.ProjectStore.read(row.id,row.rev);
          projects.push({id:row.id,rev:row.rev,name:row.name,raw:full?.raw||null});
        }catch{projects.push({id:row.id,rev:row.rev,name:row.name,raw:null});}
      }
    }catch{}
    const prefix=projectPrefix();
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||!key.startsWith(prefix))continue;
      const id=key.slice(prefix.length);
      if(projects.some(p=>p.id===id))continue;
      try{
        const raw=localStorage.getItem(key),doc=JSON.parse(raw);
        projects.push({id,rev:doc?.meta?.rev||0,name:doc?.meta?.name||id,raw});
      }catch{}
    }
    return {
      app:BACKUP_APP,
      version:w.APP_VERSION?.v||'',
      exportedAt:new Date().toISOString(),
      runtime:runtimeKind(),
      localStorage:local,
      projects
    };
  }
  async function exportFullBackup(){
    const payload=await collectFullBackup();
    const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,'');
    await download('涂布工艺助手-全量工程备份-'+stamp+'.json',JSON.stringify(payload));
    return payload;
  }
  function parseBackup(text){
    let data;
    try{data=JSON.parse(text);}catch{throw Error('不是有效的 JSON，已拒绝导入，原数据未改动。');}
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error('备份结构无效，原数据未改动。');
    if(data.app!==BACKUP_APP)throw Error('不是本应用的全量工程备份，原数据未改动。');
    if(!data.localStorage||typeof data.localStorage!=='object'||Array.isArray(data.localStorage))
      throw Error('备份缺少本机记录，原数据未改动。');
    if(!Array.isArray(data.projects))throw Error('备份缺少工程列表，原数据未改动。');
    for(const [key,value] of Object.entries(data.localStorage)){
      if(typeof key!=='string'||typeof value!=='string')throw Error('本机记录格式无效，原数据未改动。');
    }
    for(const item of data.projects){
      if(!item||typeof item!=='object'||typeof item.id!=='string'||!item.id)
        throw Error('工程条目无效，原数据未改动。');
      if(item.raw!=null&&typeof item.raw!=='string')throw Error('工程内容无效，原数据未改动。');
      if(item.raw){
        try{
          const doc=w.ProjectModel?.decode?w.ProjectModel.decode(item.raw):JSON.parse(item.raw);
          if(doc?.meta?.id&&doc.meta.id!==item.id)throw Error('mismatch');
        }catch{throw Error('工程内容无法解析，原数据未改动。');}
      }
    }
    return data;
  }
  function previewBackup(data){
    return {
      exportedAt:data.exportedAt||'未标注时间',
      version:data.version||'未标注版本',
      localCount:Object.keys(data.localStorage).length,
      projectCount:data.projects.length
    };
  }
  async function writeProject(item,overwrite){
    if(!item.raw)return false;
    const key=projectPrefix()+item.id;
    if(!overwrite&&localStorage.getItem(key)!=null)return false;
    localStorage.setItem(key,item.raw);
    try{await w.ProjectStore?.sync?.(item.raw,item.id);}catch{}
    return true;
  }
  async function applyBackup(data,mode){
    const overwrite=mode==='overwrite';
    if(overwrite){
      const snap=await collectFullBackup();
      localStorage.setItem(ROLLBACK_KEY,JSON.stringify(snap));
      const keep=new Set();
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key&&(skipKey.test(key)||key===ROLLBACK_KEY))keep.add(key);
      }
      const remove=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key&&!keep.has(key))remove.push(key);
      }
      for(const key of remove)localStorage.removeItem(key);
    }
    let localWrote=0,projectWrote=0;
    for(const [key,value] of Object.entries(data.localStorage)){
      if(skipKey.test(key)||key===ROLLBACK_KEY)continue;
      if(!overwrite&&localStorage.getItem(key)!=null)continue;
      localStorage.setItem(key,value);localWrote++;
    }
    for(const item of data.projects){
      if(await writeProject(item,overwrite))projectWrote++;
    }
    return {localWrote,projectWrote,mode};
  }
  async function restoreRollback(){
    const raw=localStorage.getItem(ROLLBACK_KEY);
    if(!raw)throw Error('没有可撤销的覆盖快照。');
    const data=parseBackup(raw);
    localStorage.removeItem(ROLLBACK_KEY);
    return applyBackup(data,'overwrite');
  }
  function loadQa(){
    try{
      const data=JSON.parse(localStorage.getItem(QA_KEY)||'{}');
      return data&&typeof data==='object'?data:{};
    }catch{return {};}
  }
  function saveQa(data){
    localStorage.setItem(QA_KEY,JSON.stringify(data));
  }
  function qaProgress(data=loadQa()){
    return qaItems.filter(item=>data[item.id]?.status==='pass').length;
  }
  function qaReport(){
    const data=loadQa();
    const lines=['涂布工艺助手真机五项验收报告','版本 '+(w.APP_VERSION?.v||''),'进度 '+qaProgress(data)+'/5',''];
    for(const item of qaItems){
      const row=data[item.id]||{};
      lines.push(item.title+' · '+(qaState[row.status]||'未测'));
      if(row.note)lines.push('备注：'+row.note);
    }
    return lines.join('\n');
  }
  async function checkUpdate(){
    if(w.AppUpdater?.check)return w.AppUpdater.check(true);
    $('versionCheck')?.click();
    $('updateApp')?.click();
  }
  function setStatus(text,bad=false){
    notice=text; noticeAt=Date.now(); noticeBad=!!bad;
    const status=$('appRuntimeStatus');
    if(!status)return;
    status.textContent=text;
    status.classList.toggle('app-runtime-bad',!!bad);
  }
  function renderQa(){
    const host=$('deviceQaList');
    if(!host)return;
    const data=loadQa();
    $('deviceQaProgress').textContent=qaProgress(data)+'/5';
    host.replaceChildren();
    for(const item of qaItems){
      const row=data[item.id]||{status:'untested',note:''};
      const card=document.createElement('article');
      card.className='device-qa-item';
      card.dataset.qa=item.id;
      const head=document.createElement('div');
      head.className='device-qa-head';
      const title=document.createElement('strong');title.textContent=item.title;
      const go=document.createElement('a');
      go.href=item.href;go.textContent='去测试';go.className='device-qa-go';
      head.append(title,go);
      const hint=document.createElement('p');hint.textContent=item.hint;
      const bar=document.createElement('div');bar.className='device-qa-states';
      for(const [key,label] of Object.entries(qaState)){
        const btn=document.createElement('button');
        btn.type='button';btn.textContent=label;btn.dataset.state=key;
        if((row.status||'untested')===key)btn.setAttribute('aria-pressed','true');
        btn.onclick=()=>{
          const next=loadQa();
          next[item.id]={status:key,note:next[item.id]?.note||''};
          saveQa(next);renderQa();
        };
        bar.append(btn);
      }
      const note=document.createElement('textarea');
      note.rows=2;note.placeholder='备注（仅保存在本机）';note.value=row.note||'';
      note.setAttribute('aria-label',item.title+'备注');
      note.onchange=()=>{
        const next=loadQa();
        next[item.id]={status:next[item.id]?.status||'untested',note:note.value.slice(0,300)};
        saveQa(next);renderQa();
      };
      card.append(head,hint,bar,note);
      host.append(card);
    }
  }
  function ensurePanel(){
    let panel=$('appRuntimePanel');
    if(panel)return panel;
    const host=document.querySelector('#view-admin .install-card')||$('view-admin');
    if(!host)return null;
    panel=document.createElement('section');
    panel.id='appRuntimePanel';
    panel.className='card';
    panel.setAttribute('aria-labelledby','appRuntimeHeading');
    panel.innerHTML='<h2 id="appRuntimeHeading">APP 运行环境与存储自检</h2>'+
      '<p id="appRuntimeStatus" role="status">正在检测运行载体、桥接能力与本机存储…</p>'+
      '<div id="appRuntimeGrid"></div>'+
      '<table id="appRuntimeCaps" aria-label="原生能力清单"><thead><tr><th>能力</th><th>状态</th></tr></thead><tbody></tbody></table>'+
      '<div class="pl-bar">'+
      '<button type="button" id="appRuntimeRefresh">重新自检</button>'+
      '<button type="button" id="appRuntimeBackup">一键导出全量工程备份（JSON）</button>'+
      '<button type="button" id="appRuntimeImport">导入恢复全量备份（JSON）</button>'+
      '<button type="button" id="appRuntimeUpdate">立即检查版本更新</button>'+
      '<button type="button" id="appRuntimeRollback" hidden>撤销上次覆盖还原</button></div>'+
      '<input type="file" id="appRuntimeFile" accept="application/json,.json" hidden>'+
      '<div id="appRuntimePreview" hidden></div>'+
      '<p class="pl-muted">自检只读取本机状态，不上传工程、附件或口令。换机或安装新 APP 前请先导出备份。</p>'+
      '<details id="deviceQaPanel">'+
      '<summary>真机五项验收清单 · <b id="deviceQaProgress">0/5</b></summary>'+
      '<div id="deviceQaList"></div>'+
      '<div class="pl-bar"><button type="button" id="deviceQaCopy">一键复制真机验收报告</button></div>'+
      '</details>';
    host.after(panel);
    $('appRuntimeRefresh').onclick=()=>refresh();
    $('appRuntimeBackup').onclick=async()=>{
      try{
        const payload=await exportFullBackup();
        setStatus('已导出全量工程备份，含 '+payload.projects.length+' 个工程与 '+Object.keys(payload.localStorage).length+' 项本机记录。');
      }catch(e){setStatus('导出未完成：'+((e&&e.message)||'请重试'),true);}
    };
    $('appRuntimeImport').onclick=()=>$('appRuntimeFile').click();
    $('appRuntimeFile').onchange=async()=>{
      const file=$('appRuntimeFile').files&&$('appRuntimeFile').files[0];
      $('appRuntimeFile').value='';
      if(!file)return;
      try{
        const text=await file.text();
        const data=parseBackup(text);
        const preview=previewBackup(data);
        const box=$('appRuntimePreview');
        box.hidden=false;
        box.replaceChildren();
        const p=document.createElement('p');
        p.textContent='预览：时间 '+preview.exportedAt+' · 版本 '+preview.version+' · 本机记录 '+preview.localCount+' 项 · 工程 '+preview.projectCount+' 个';
        const bar=document.createElement('div');bar.className='pl-bar';
        const merge=document.createElement('button');merge.type='button';merge.id='appRuntimeMerge';merge.textContent='安全合并';
        const over=document.createElement('button');over.type='button';over.id='appRuntimeOverwrite';over.textContent='覆盖还原';
        const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';
        merge.onclick=async()=>{
          try{
            const result=await applyBackup(data,'merge');
            box.hidden=true;
            await refresh();
            setStatus('已安全合并 '+result.localWrote+' 项本机记录与 '+result.projectWrote+' 个工程。');
          }catch(e){setStatus((e&&e.message)||'合并失败，原数据未改动。',true);}
        };
        over.onclick=async()=>{
          try{
            const result=await applyBackup(data,'overwrite');
            box.hidden=true;
            await refresh();
            $('appRuntimeRollback').hidden=!localStorage.getItem(ROLLBACK_KEY);
            setStatus('已覆盖还原 '+result.localWrote+' 项本机记录与 '+result.projectWrote+' 个工程。覆盖前已生成可撤销快照。');
          }catch(e){setStatus((e&&e.message)||'覆盖失败，原数据未改动。',true);}
        };
        cancel.onclick=()=>{box.hidden=true;setStatus('已取消导入，原数据未改动。');};
        bar.append(merge,over,cancel);
        box.append(p,bar);
        setStatus('备份校验通过，请选择安全合并或覆盖还原。');
      }catch(e){
        $('appRuntimePreview').hidden=true;
        setStatus((e&&e.message)||'非法 JSON，已拒绝导入，原数据未改动。',true);
      }
    };
    $('appRuntimeUpdate').onclick=()=>checkUpdate();
    $('appRuntimeRollback').onclick=async()=>{
      try{
        await restoreRollback();
        await refresh();
        $('appRuntimeRollback').hidden=!localStorage.getItem(ROLLBACK_KEY);
        setStatus('已撤销上次覆盖还原，本机数据回到覆盖前快照。');
      }catch(e){setStatus((e&&e.message)||'撤销失败',true);}
    };
    $('deviceQaCopy').onclick=async()=>{
      const text=qaReport();
      try{await navigator.clipboard.writeText(text);setStatus('已复制真机验收报告。');}
      catch{
        const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();
        document.execCommand('copy');area.remove();setStatus('已复制真机验收报告。');
      }
    };
    renderQa();
    return panel;
  }
  async function refresh(){
    const panel=ensurePanel();
    if(!panel)return null;
    await w.CoatingNativeBridge?.ready?.();
    const engine=w.CoatingNativeBridge?.diagnostics?.()||{capabilities:{}};
    const info=await w.CoatingNativeBridge?.getRuntimeInfo?.()||{};
    const pack=await swState();
    const store=await storageInfo();
    const kind=runtimeKind();
    const version=w.APP_VERSION?.v||'';
    if(!(notice && Date.now()-noticeAt<5000)) setStatus(kind+' · '+version+' · 离线包 '+pack);
    else {
      const status=$('appRuntimeStatus');
      if(status){status.textContent=notice;status.classList.toggle('app-runtime-bad',noticeBad);}
    }
    const grid=$('appRuntimeGrid');
    grid.replaceChildren();
    const cells=[
      ['运行载体',kind],
      ['当前版本',version+(info.appVersion&&info.appVersion!==version?' · 宿主 '+info.appVersion:'')],
      ['版本码 / API',(info.versionCode||0)+' / '+(info.apiLevel||'网页')],
      ['桥接版本',String(info.bridgeVersion|| (engine.bridge?2:1))],
      ['离线包',pack],
      ['浏览器存储',size(store.estimate.usage)+' / '+size(store.estimate.quota)],
      ['附件容量',size(store.attach.usage)+' · '+store.files+' 个文件'],
      ['更新清单',await w.CoatingNativeBridge?.checkUpdateUrl?.()||'version.json']
    ];
    for(const [k,v] of cells){
      const box=document.createElement('div');
      const span=document.createElement('span');span.textContent=k;
      const strong=document.createElement('strong');strong.textContent=v;
      box.append(span,strong);grid.append(box);
    }
    const body=panel.querySelector('#appRuntimeCaps tbody');
    body.replaceChildren();
    for(const [label,names] of caps){
      const tr=document.createElement('tr');
      const a=document.createElement('td');a.textContent=label;
      const b=document.createElement('td');
      const ready=capReady(engine,names);
      b.textContent=ready?'原生已就绪':'网页自动降级';
      b.dataset.state=ready?'native':'web';
      tr.append(a,b);body.append(tr);
    }
    $('appRuntimeRollback').hidden=!localStorage.getItem(ROLLBACK_KEY);
    renderQa();
    return {kind,engine,info,pack,store};
  }
  function start(){
    const boot=()=>{ensurePanel();if(document.body?.dataset.view==='admin')refresh();};
    if('requestIdleCallback' in w)requestIdleCallback(boot,{timeout:1800});
    else setTimeout(boot,0);
    document.addEventListener('click',e=>{
      if(e.target.closest('[data-view="admin"],[data-key="admin"],#dataEntry'))setTimeout(refresh,0);
    });
    w.addEventListener('coating:update-state',()=>{if($('appRuntimePanel')&&document.body?.dataset.view==='admin')refresh();});
  }
  w.AppRuntime={refresh,runtimeKind,exportFullBackup,collectFullBackup,parseBackup,previewBackup,applyBackup,restoreRollback,qaReport,checkUpdate};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
