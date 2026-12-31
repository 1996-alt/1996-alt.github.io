// V17.5.0 APP 运行环境与存储自检。延后到管理页或空闲时挂载，避免拖慢冷启动。
(()=>{
  'use strict';
  if(typeof document==='undefined'||window.AppRuntime)return;
  const w=window,$=id=>document.getElementById(id);
  const caps=[
    ['附件本地存储',['readAttachment','writeAttachment','listAttachments']],
    ['选图 / 拍照',['pickImage']],
    ['SAF 文件导出',['exportFile']],
    ['系统返回手势',['handleBack','handleBackGesture']],
    ['更新检查',['checkAppUpdate','checkUpdateUrl']]
  ];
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
  async function exportFullBackup(){
    const skip=/access|password|secret|token/i;
    const local={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||skip.test(key))continue;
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
    const payload={
      app:'coating-assistant-full-backup',
      version:w.APP_VERSION?.v||'',
      exportedAt:new Date().toISOString(),
      runtime:runtimeKind(),
      localStorage:local,
      projects
    };
    const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,'');
    await download('涂布工艺助手-全量工程备份-'+stamp+'.json',JSON.stringify(payload));
    return payload;
  }
  async function checkUpdate(){
    if(w.AppUpdater?.check)return w.AppUpdater.check(true);
    $('versionCheck')?.click();
    $('updateApp')?.click();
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
      '<button type="button" id="appRuntimeUpdate">立即检查版本更新</button></div>'+
      '<p class="pl-muted">自检只读取本机状态，不上传工程、附件或口令。换机或安装新 APP 前请先导出备份。</p>';
    host.after(panel);
    $('appRuntimeRefresh').onclick=()=>refresh();
    $('appRuntimeBackup').onclick=async()=>{
      const status=$('appRuntimeStatus');
      try{
        const payload=await exportFullBackup();
        status.textContent='已导出全量工程备份，含 '+payload.projects.length+' 个工程与 '+Object.keys(payload.localStorage).length+' 项本机记录。';
      }catch(e){status.textContent='导出未完成：'+((e&&e.message)||'请重试');}
    };
    $('appRuntimeUpdate').onclick=()=>checkUpdate();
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
    $('appRuntimeStatus').textContent=kind+' · '+version+' · 离线包 '+pack;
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
  w.AppRuntime={refresh,runtimeKind,exportFullBackup,checkUpdate};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
