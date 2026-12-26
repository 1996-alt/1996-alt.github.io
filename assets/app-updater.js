// 用户确认后，由待激活的 SW 向每个顶层页面申请切换许可。
(()=>{
  'use strict';
  if(typeof document==='undefined'||window.top!==window||window.AppUpdater)return;
  const w=window,$=id=>document.getElementById(id);
  const base=new URL('../',document.currentScript.src);
  const version=w.APP_VERSION,local=version.v.split('public-').pop();
  const sw=w.isSecureContext&&/^https?:$/.test(location.protocol)?navigator.serviceWorker:null;
  // 从旧版升级时，旧 SW 可能先返回新版 HTML 和旧版依赖。
  const native=w.CoatingNativeBridge;
  const observed=new WeakSet();
  let reg,starting,checking,verifying,manifest,android,busy=false;
  let ready=false,problem='',update='',note='',dismissed=false,switched=false;
  let lastCheck=0,lastManual=0,verifiedAt=0,hold,reloading=false;
  function mode(){
    const engine=native?.diagnostics();
    if(engine?.bridge||engine?.capacitor)return 'Android Native';
    return matchMedia('(display-mode: standalone)').matches||navigator.standalone?'PWA':'Web';
  }
  function newer(a,b){
    const numbers=value=>String(value||'').split('public-').pop().replace(/^v/i,'').split('.').map(Number);
    const x=numbers(a),y=numbers(b);
    if(!x.every(Number.isSafeInteger)||!y.every(Number.isSafeInteger))return false;
    for(let i=0;i<Math.max(x.length,y.length);i++){
      const diff=(x[i]||0)-(y[i]||0);
      if(diff)return diff>0;
    }
    return false;
  }
  const waiting=()=>!!(reg?.waiting&&reg.active);
  const webUpdate=()=>waiting()||switched||newer(manifest?.webVersion,local)||newer(manifest?.versionName,local)
    ||(manifest?.versionName===local&&manifest?.webVersion>version.v&&/^\d{4}\.\d\d\.\d\d-public-/.test(manifest.webVersion));
  const apkUpdate=()=>native?.diagnostics().capabilities?.openApkUpdate&&(
    android?.updateAvailable===true||Number.isSafeInteger(android?.currentVersionCode)&&
    (android.androidVersionCode>android.currentVersionCode||
      manifest?.androidVersionCode>android.currentVersionCode&&manifest.apkUrl&&manifest.apkSha256));
  const state=()=>({mode:mode(),waiting:waiting(),changing:!!checking||busy||!!hold,reloading,ready,problem,update});
  function layout(){
    const banner=document.createElement('div');
    banner.id='updateBanner';banner.hidden=true;banner.setAttribute('role','status');
    banner.innerHTML='<button type="button" id="applyUpdate">发现新版本，点击立即更新</button><button type="button" id="laterUpdate" aria-label="稍后更新">×</button>';
    document.body.prepend(banner);
    $('applyUpdate').onclick=()=>apply();
    $('laterUpdate').onclick=()=>{dismissed=true;draw();};
    const card=document.querySelector('#view-admin .install-card');
    if(!card)return;
    const panel=document.createElement('section');
    panel.id='versionPanel';panel.className='card';panel.setAttribute('aria-labelledby','versionHeading');
    panel.innerHTML='<h2 id="versionHeading">版本与联网更新</h2>'+
      '<div class="release-summary"><span>当前版本 <b id="currentVersion"></b></span><span>运行模式 <b id="runtimeMode"></b></span><span>网络状态 <b id="networkState"></b></span></div>'+
      '<p id="updateStatus" role="status"></p><p id="integrityStatus" class="pl-muted"></p><div class="pl-bar">'+
      '<button type="button" id="versionCheck" class="pl-primary">立即检查更新</button>'+
      '<button type="button" id="verifyPack">校验离线包</button>'+
      '<button type="button" id="forcePack">强制刷新离线缓存</button>'+
      '<button type="button" id="applyWeb" hidden>立即更新网页</button>'+
      '<button type="button" id="applyApk" hidden>打开安卓更新</button></div>'+
      '<details><summary>更新日志</summary><div id="releaseNotes"></div></details>'+
      '<p class="pl-muted">仅校验及修复公开文件，保留工程和附件。切换前会核对所有打开的工作台和驾驶舱。</p>';
    card.after(panel);
    $('updateApp').onclick=$('versionCheck').onclick=()=>check(true);
    $('forcePack').onclick=refreshCache;
    $('verifyPack').onclick=async()=>{note='';update='';await verify();};
    $('applyWeb').onclick=()=>apply(false);
    $('applyApk').onclick=()=>apply(true);
    $('currentVersion').textContent='V'+local+' · '+version.date;
    paintChanges();
  }
  function paintChanges(){
    const host=$('releaseNotes');
    if(!host)return;
    const lines=Array.isArray(manifest?.changelog)?manifest.changelog:[manifest?.changelog||version.note];
    const heading=document.createElement('strong');heading.textContent='V'+(manifest?.versionName||local);
    const list=document.createElement('ul');
    for(const text of lines.slice(0,15)){
      const li=document.createElement('li');li.textContent=String(text).slice(0,300);list.append(li);
    }
    host.replaceChildren(heading,list);
  }
  function draw(){
    const online=navigator.onLine,web=webUpdate(),apk=!!apkUpdate(),pending=web||apk;
    const force=web&&(manifest?.forceUpdate===true||newer(manifest?.minSupportedVersion,local));
    $('updateBanner').hidden=!pending||dismissed&&!force;
    $('laterUpdate').hidden=force;
    $('applyUpdate').disabled=busy;
    $('applyUpdate').textContent=busy?'正在处理，请稍候…':note&&pending?note+' · 点击重试':'发现新版本，点击立即更新';
    if($('versionPanel')){
      $('runtimeMode').textContent=mode();
      $('networkState').textContent=online?'在线':'离线';
      $('versionCheck').disabled=!!checking||busy||!online;
      $('forcePack').disabled=!!checking||busy||!online||!sw;
      $('verifyPack').disabled=!!checking||busy||!!verifying||!reg?.active;
      $('integrityStatus').textContent=verifying?'正在逐项校验离线文件…':ready?
        '离线文件校验通过 · '+new Date(verifiedAt).toLocaleTimeString('zh-CN'):problem||'准备离线文件中…';
      $('applyWeb').hidden=!web;
      $('applyApk').hidden=!apk;
      $('applyWeb').disabled=busy;
      $('applyApk').disabled=busy||!online;
      const available=web?waiting()||switched?'新版本已就绪':force?'需要更新到受支持的版本':'发现新版 V'+(manifest?.versionName||manifest?.webVersion):apk?'安卓应用有更新':'';
      $('updateStatus').textContent=note||(!online?'当前离线，继续使用本机版本。':update||available||problem||'已安装版本可离线使用。');
    }
    w.dispatchEvent(new Event('coating:update-state'));
  }
  async function message(worker,action,timeout){
    if(!worker)return false;
    const ch=new MessageChannel();
    try{
      return await new Promise(resolve=>{
        const timer=setTimeout(()=>resolve(false),timeout);
        ch.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);};
        worker.postMessage(action,[ch.port2]);
      });
    }catch{return false;}
    finally{ch.port1.close();}
  }
  function booted(){
    // 只有主工作台已加载核心功能时才允许回收上一份静态包。
    return !!($('calcForm')&&w.CALCS?.length&&w.AccessGate&&w.Projects?.ensureSaved&&
      w.ProjectStore&&w.AttachmentStore&&w.FieldSession);
  }
  async function verify(){
    if(verifying)return verifying;
    if(reg?.active?.state!=='activated'||hold||reloading)return;
    const worker=reg.active;
    verifying=message(worker,{action:'check-pack',version:booted()?version.v:''},20000).then(ok=>{
      if(worker!==reg.active)return;
      ready=ok===true;verifiedAt=ready?Date.now():0;
      problem=ready?'':'离线文件不完整或校验失败，请联网后点检查更新';
    }).finally(()=>{verifying=null;draw();});
    draw();
    return verifying;
  }
  function watch(worker){
    if(!worker||observed.has(worker))return;
    observed.add(worker);
    worker.addEventListener('statechange',()=>{
      if(worker.state==='redundant'){
        update=ready?'新版下载中断，已保留原版。':'';
        if(!ready)problem='离线包准备失败，请联网重试';
      }
      if(worker.state==='installed'||worker.state==='activated'){update='';dismissed=false;}
      if(worker.state==='activated')verify();
      draw();
    });
  }
  async function connect(){
    if(!sw){problem='当前环境不支持离线安装，请在系统浏览器通过 HTTPS 打开';draw();return;}
    if(reg||starting)return starting;
    starting=(async()=>{
      const script=new URL('sw.js',base).href;
      const previous=await sw.getRegistration(base.href);
      if(previous?.active?.scriptURL===script)reg=previous;
      else if(navigator.onLine)reg=await sw.register(script,{scope:base.href,updateViaCache:'none'});
      if(!reg)return;
      let controller=sw.controller;
      sw.addEventListener('controllerchange',()=>{
        if(controller&&sw.controller!==controller){switched=true;dismissed=false;}
        controller=sw.controller;
        if(hold&&controller===hold.worker){finishUpdate();return;}
        verify();draw();
      });
      reg.addEventListener('updatefound',()=>{
        update=reg.active?'正在获取新版':'';
        watch(reg.installing);draw();
      });
      watch(reg.installing);watch(reg.waiting);
      sw.ready.then(verify);await verify();draw();
    })().catch(()=>{problem='暂未连接离线服务，请联网后重试';draw();}).finally(()=>{starting=null;});
    return starting;
  }
  async function release(){
    if(!/^https?:$/.test(location.protocol))return false;
    const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),10000);
    try{
      const res=await fetch(new URL('version.json',base),{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ac.signal});
      if(!res.ok)return false;
      const data=await res.json();
      if(!data||typeof data.webVersion!=='string'||data.webVersion.length>80)return false;
      if(manifest?.webVersion!==data.webVersion)dismissed=false;
      manifest=data;paintChanges();return true;
    }catch{return false;}finally{clearTimeout(timer);}
  }
  async function updateWorker(manual){
    await connect();
    if(!reg||!navigator.onLine)return;
    // 手工检查恰逢自动下载时，等它结束。若先前下载中断，允许本次手工重试。
    const inProgress=reg.installing;
    if(inProgress&&manual){
      const ok=await until(inProgress,s=>s==='installed'||s==='activated',90000);
      if(ok||inProgress.state!=='redundant')return;
    }
    if(!reg.installing&&!reg.waiting&&(reg.active||manual))await reg.update().catch(()=>{});
    if(!manual||reg.installing)return;
    if(reg.waiting){
      update='正在校验新版…';draw();
      if(!await message(reg.waiting,'check-pack',20000)&&reg.waiting){
        if(!await message(reg.waiting,'repair-pack',90000))note='新版离线文件不完整，请联网重试';
      }
    }
    await verify();
    if(reg.active&&!ready){
      update='正在修复离线包…';draw();
      await message(reg.active,'repair-pack',60000);await verify();
    }
  }
  function check(manual=false){
    if(checking)return checking;
    const now=Date.now();
    if(busy||!navigator.onLine||now-(manual?lastManual:lastCheck)<(manual?600:240000))return Promise.resolve();
    lastCheck=now;
    if(manual){lastManual=now;dismissed=false;note='';update='正在检查…';}
    checking=Promise.all([release(),native?.checkAppUpdate?.(),updateWorker(manual)])
      .then(([ok,result])=>{
        android=result;
        if(manual)update=reg?.installing?'正在准备离线包':webUpdate()||apkUpdate()?'':ok?problem||'已是最新版本':'暂时无法联网核对，保留本机版本。';
      }).catch(()=>{if(manual)update='暂时无法检查更新，请稍后重试。';})
      .finally(()=>{checking=null;draw();});
    draw();return checking;
  }
  let refreshing=false;
  async function refreshCache(){
    if(busy||checking||hold||!navigator.onLine)return;
    refreshing=true;
    busy=true;note='';update='正在重新下载并校验公开离线文件…';draw();
    try{
      await connect();
      if(!reg?.active||reg.installing||reg.waiting){
        update=reg?.waiting?'请先切换到新版本。':'离线服务尚未就绪，请稍后重试。';return;
      }
      const done=await message(reg.active,'refresh-pack',120000);
      await verify();update=done&&ready?'离线缓存已刷新，工程数据已保留。':'刷新未完成，保留可用缓存。';
    }finally{refreshing=false;busy=false;draw();}
  }
  function until(worker,done,timeout){
    return new Promise(resolve=>{
      const finish=ok=>{clearTimeout(timer);worker.removeEventListener('statechange',change);resolve(ok);};
      const change=()=>{if(done(worker.state))finish(true);else if(worker.state==='redundant')finish(false);};
      const timer=setTimeout(()=>finish(false),timeout);
      worker.addEventListener('statechange',change);change();
    });
  }
  const blocked={
    timeout:'其他窗口未响应，请逐一核对后重试',
    busy:'请先完成各窗口的编辑或导入导出',
    locked:'请先解锁其他窗口并核对输入',
    cockpit:'驾驶舱有未保存输入，请先保存或重置',
    temporary:'临时驾驶舱请先导出快照并重置',
    workspace:'临时工作区有改动，请保存路线、建档或到「我的」确认放弃',
    conflict:'驾驶舱存档已变更，请核对其他窗口',
    project:'请先核对工程保存状态和版本',
    damaged:'新版离线包校验失败，请联网重试'
  };
  function reason(){
    if(w.AccessGate?.unlocked===false)return 'locked';
    if(refreshing||w.StoragePanel?.busy?.()||w.Projects?.changing?.()||
        document.querySelector('dialog[open], [aria-busy="true"]'))return 'busy';
    if(w.AnalysisDesk?.unsavedTemporary?.())return 'workspace';
    const frame=$('t3dCockpit')?.contentWindow;
    return w.CockpitUpdateBlock?.()||frame?.CockpitUpdateBlock?.()||'';
  }
  async function prepare(){
    const problem=reason();
    if(problem)return problem;
    const p=w.Projects;
    try{
      const snapshot=await p?.ensureSaved({verifyFiles:true});
      await w.FieldSession?.ensureDraft?.();
      await p?.flush();
      p?.verifySaved(snapshot);
      w.FieldSession?.remember();
      return reason();
    }catch{return 'project';}
  }
  // 通过检查的页面短暂冻结输入，防止第二页保存期间又产生新编辑。未获全票即释放。
  function releasePage(){
    if(!hold)return;
    clearTimeout(hold.timer);document.body.inert=hold.inert;hold=null;draw();
  }
  function reload(){
    if(reloading)return;
    reloading=true;location.reload();
  }
  async function finishUpdate(){
    if(!hold||hold.finishing||reloading)return;
    hold.finishing=true;
    const current=hold;
    const cause=await prepare();
    if(hold!==current)return;
    if(!cause){reload();return;}
    note='页面状态有变，请核对并保存';releasePage();
  }
  async function coordinate(e){
    const data=e.data;
    if(!data?.id||e.source?.scriptURL!==new URL('sw.js',base).href)return;
    if(data.type==='cancel-update'&&data.id===hold?.id){releasePage();return;}
    if(data.type!=='prepare-update'||!e.ports[0])return;
    const respond=reason=>e.ports[0].postMessage(reason||'ready');
    if(hold||reg?.waiting!==e.source){respond('busy');return;}
    const lock={worker:e.source,id:data.id,inert:document.body.inert};
    hold=lock;
    lock.timer=setTimeout(releasePage,15000);
    try{
      const cause=await prepare();
      if(hold!==lock)return;
      if(cause){releasePage();respond(cause);return;}
      document.body.inert=true;respond('');
    }catch{releasePage();respond('busy');}
  }
  async function apply(apk=!webUpdate()&&!!apkUpdate()){
    if(busy||hold||reloading)return;
    busy=true;note='';update='正在准备更新…';draw();
    try{
      await checking;
      if(!apk&&sw&&!switched&&!waiting()){
        await updateWorker(false);
        if(reg?.installing)await until(reg.installing,s=>s==='installed'||s==='activated',100000);
      }
      const cause=await prepare();
      if(cause){note=blocked[cause];return;}
      if(apk){
        if(!await native?.openApkUpdate?.())note='请联网后重试安卓更新';
        return;
      }
      if(await native?.applyWebUpdate?.())return;
      if(waiting()){
        const worker=reg.waiting;
        update='正在核对离线包与各窗口保存状态…';draw();
        let result=await message(worker,'activate-pack',35000);
        if(result==='damaged'&&navigator.onLine){
          update='正在修复新版离线文件…';draw();
          if(await message(worker,'repair-pack',90000))result=await message(worker,'activate-pack',35000);
        }
        if(result!==true){note=blocked[result]||'暂未切换，请核对其他窗口';return;}
        if(!await until(worker,s=>s==='activated',20000)){note='离线包未切换';return;}
        await finishUpdate();return;
      }else if(sw&&sw.controller&&!switched){note='新版离线包尚未就绪';return;}
      if(await prepare()){note='请先完成工程保存';return;}
      reload();
    }catch{note='暂未切换，请保存后重试';}
    finally{busy=false;update='';draw();}
  }
  w.AppUpdater={state,check,apply,refreshCache};
  function start(){
    // V16.6 会用旧缓存返回 mobile-pwa.js。禁用它的自动刷新，仍由用户确认切换。
    if(w.__mobilePwaReady&&typeof native?.checkAppUpdate!=='function'){
      try{sessionStorage.setItem('coating.pwa.update.reloaded','1');}catch{}
    }
    layout();draw();
    sw?.addEventListener('message',coordinate);
    connect();check();
    w.addEventListener('online',()=>{draw();check();});
    setInterval(()=>{if(!document.hidden)check();},30*60*1000);
    w.addEventListener('offline',()=>{lastCheck=0;draw();});
    w.addEventListener('pageshow',()=>{if(!reloading){verify();check();}});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){verify();check();}});
    matchMedia('(display-mode: standalone)').addEventListener?.('change',draw);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
