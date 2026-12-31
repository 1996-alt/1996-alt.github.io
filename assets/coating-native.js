// 统一存储与原生能力适配层。浏览器默认走 IndexedDB；安卓宿主可注入桥接，失败时自动回退。
//
// 公开桥接约定（无账号、无云同步、不含业务数据）：
//   window.CoatingAndroidBridge 或 window.AndroidStorage
//   version: 1
//   readAttachment(path) -> Promise<string|{mime,data}>   data 为 JPEG data URL 或纯 base64
//   writeAttachment(path, payload) -> Promise<void>       payload: {mime,data,sha256,size}
//   deleteAttachment(path) -> Promise<void>
//   listAttachments(prefix) -> Promise<string[]>
//   quota() -> Promise<{usage,quota,free}>
//   pickImage({source:'camera'|'gallery'|'file'}) -> Promise<{mime,data}|null>
//   exportFile({name,mime,data}) -> Promise<void|boolean> data 为 base64 或 data URL
//   用户取消时返回 false，失败抛出异常。由宿主保存完成后回调，禁止默认分享。
//   shareFile({name,mime,data}) -> Promise<void>
//   requestPermission(name) -> Promise<boolean>
//   onLifecycle(handler) 可选，handler({state:'pause'|'resume'})
//   checkAppUpdate() -> Promise<{currentVersionCode,androidVersionCode,androidVersionName,updateAvailable}>
//   applyWebUpdate() -> Promise<boolean>    true 表示宿主已接管网页资源切换与重载
//   openApkUpdate() -> Promise<boolean>     仅由用户操作触发，true 表示已打开原生升级界面
//   importFile({accept}) -> Promise<{name,mime,size,data}|null>  data 为 data URL；取消返回 null
//   handleBack() -> Promise<boolean>       true 表示网页或宿主已消费返回手势
//   getRuntimeInfo() -> Promise<{appVersion,versionCode,apiLevel,bridgeVersion}>
//   checkUpdateUrl() -> Promise<string>    宿主预设的 HTTPS 更新清单地址
//   handleBackGesture() -> Promise<boolean> 宿主已接入系统返回手势契约
//
// 宿主可通过 JS 包装层把回调/JSON 转成上述 Promise 和对象，仅对受信任的应用页面注入。
// 存储须校验路径归属，禁止绝对路径、跨工程和目录穿越。写入应在原子落盘后才成功返回。
// 选图只传用户确认的照片，取消返回 null。导出仅接收净文件名，由系统选择保存位置。
// 更新接口不接收工程、口令、文件或下载地址。宿主从预设可信发布源读取 version.json，
// 比较已安装和清单版本码。APK 地址或摘要为空时不发行。下载前检查 HTTPS 来源，
// 安装前校验 apkSha256、包名和签名及版本码，必须由用户确认系统安装界面。
// 网页更新只切换已验证的静态包，保留 WebView 站点数据与附件，失败时沿用原包。
// 尚未接入更新通道时检查返回 null，操作返回 false。
//
// 路径隔离：
//   projects/{projectId}/attachments/{attachmentId}
//   working-copies/{workingCopyId}/attachments/{attachmentId}
//
// 同时识别 Capacitor：window.Capacitor.Plugins.Filesystem / Camera / Share。
// 任一原生调用失败时回退到网页 IndexedDB，不向页面抛出未捕获异常。
window.CoatingNativeBridge=(()=>{
  'use strict';
  const w=window;
  const listeners=new Set();
  const webName='coating-native-web';
  let opening,engine='web-idb',detail='网页 IndexedDB',native=null,readyPromise;
  const now=()=>new Date().toISOString();
  function emit(event){for(const fn of listeners)try{fn(event);}catch{}}
  function bridge(){
    const api=w.CoatingAndroidBridge||w.AndroidStorage;
    return api&&typeof api==='object'?api:null;
  }
  function capacitor(){
    const cap=w.Capacitor;
    if(!cap||typeof cap!=='object')return null;
    const plugins=cap.Plugins||{};
    if(plugins.Filesystem||plugins.Camera||typeof cap.isNativePlatform==='function'&&cap.isNativePlatform())return plugins;
    return null;
  }
  // 工作区以附件数据库为准，原生镜像必须单独读回核对，避免将回退写入误报为桥接成功。
  const mirror={last:'none',verified:0,failed:0};
  async function mirrorAttachment(path,payload){
    detect();
    if(!native)return;
    const target=native;
    const call=(name,...args)=>target.kind==='bridge'?target.api[name](...args):capacitorCall(name,args);
    let timer;
    mirror.last='pending';
    try{
      await Promise.race([(async()=>{
        if(await call('writeAttachment',path,payload)===false)throw Error();
        if(asData(await call('readAttachment',path))!==payload.data)throw Error();
      })(),new Promise((_,reject)=>{timer=setTimeout(reject,5000);})]);
      mirror.last='verified';mirror.verified++;
    }catch{
      mirror.last='fallback';mirror.failed++;
      emit({type:'fallback',name:'mirrorAttachment'});
    }finally{clearTimeout(timer);}
  }
  function detect(){
    const api=bridge(),plugins=capacitor();
    if(api&&(api.writeAttachment||api.readAttachment||api.quota)){
      engine='android-bridge';detail='安卓原生存储桥';native={kind:'bridge',api};return engine;
    }
    if(plugins){
      engine='capacitor';detail='Capacitor 原生插件';native={kind:'capacitor',plugins};return engine;
    }
    engine=w.indexedDB?'web-idb':'memory';
    detail=engine==='web-idb'?'网页 IndexedDB':'内存回退';
    native=null;return engine;
  }
  function database(){
    if(!w.indexedDB)return Promise.reject(Error('IndexedDB unavailable'));
    if(opening)return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(webName,1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        if(!db.objectStoreNames.contains('files'))db.createObjectStore('files',{keyPath:'path'});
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
  async function idb(mode,work){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('files',mode),store=tx.objectStore('files');
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
      Promise.resolve(work(store,v=>{result=v;})).catch(e=>{try{tx.abort();}catch{}reject(e);});
    });
  }
  const memory=new Map();
  async function webRead(path){
    if(!w.indexedDB)return memory.get(path)||null;
    return idb('readonly',(store,end)=>{
      const req=store.get(path);req.onsuccess=()=>end(req.result||null);
    });
  }
  async function webWrite(path,payload){
    const row={path,mime:payload.mime||'image/jpeg',data:payload.data,sha256:payload.sha256||'',size:payload.size||0,updatedAt:now()};
    if(!w.indexedDB){memory.set(path,row);return;}
    await idb('readwrite',store=>{store.put(row);});
  }
  async function webDelete(path){
    if(!w.indexedDB){memory.delete(path);return;}
    await idb('readwrite',store=>{store.delete(path);});
  }
  async function webList(prefix=''){
    if(!w.indexedDB)return [...memory.keys()].filter(k=>k.startsWith(prefix));
    return idb('readonly',(store,end)=>{
      const req=store.getAllKeys();req.onsuccess=()=>end((req.result||[]).filter(k=>String(k).startsWith(prefix)));
    });
  }
  function asData(value){
    if(!value)return '';
    if(typeof value==='string')return value.startsWith('data:')?value:'data:image/jpeg;base64,'+value;
    if(value.data)return asData(value.data);
    return '';
  }
  function unwrap(value){
    if(typeof value!=='string')return value;
    const text=value.trim();
    if(!text||(text[0]!=='{'&&text[0]!=='['))return value;
    try{return JSON.parse(text);}catch{return value;}
  }
  async function nativeCall(name,args,fallback){
    detect();
    try{
      if(native?.kind==='bridge'&&typeof native.api[name]==='function')return unwrap(await native.api[name](...args));
      if(native?.kind==='capacitor')return await capacitorCall(name,args);
    }catch(e){emit({type:'fallback',name,message:e.message});}
    return fallback();
  }
  async function capacitorCall(name,args){
    const plugins=native.plugins,fs=plugins.Filesystem,camera=plugins.Camera,share=plugins.Share;
    if(name==='readAttachment'&&fs?.readFile){
      const out=await fs.readFile({path:args[0],directory:'DATA'});
      return asData(out.data);
    }
    if(name==='writeAttachment'&&fs?.writeFile){
      const payload=args[1]||{};
      const data=String(payload.data||'').replace(/^data:[^;]+;base64,/,'');
      await fs.writeFile({path:args[0],data,directory:'DATA',recursive:true});
      return;
    }
    if(name==='deleteAttachment'&&fs?.deleteFile){
      await fs.deleteFile({path:args[0],directory:'DATA'});return;
    }
    if(name==='listAttachments'&&fs?.readdir){
      const out=await fs.readdir({path:args[0]||'',directory:'DATA'});
      return (out.files||[]).map(f=>typeof f==='string'?f:f.name);
    }
    if(name==='quota'){
      if(navigator.storage?.estimate){
        const {usage,quota}=await navigator.storage.estimate();
        return {usage,quota,free:quota-usage};
      }
      throw Error('quota unavailable');
    }
    if(name==='pickImage'&&camera?.getPhoto){
      const source=args[0]?.source==='gallery'?'PHOTOS':'CAMERA';
      const photo=await camera.getPhoto({resultType:'dataUrl',source,quality:82});
      return photo?.dataUrl?{mime:'image/jpeg',data:photo.dataUrl}:null;
    }
    if((name==='exportFile'||name==='shareFile')&&(share?.share||fs?.writeFile)){
      const file=args[0]||{};
      if(fs?.writeFile){
        const data=String(file.data||'').replace(/^data:[^;]+;base64,/,'');
        await fs.writeFile({path:'exports/'+file.name,data,directory:'CACHE',recursive:true});
      }
      if(share?.share)await share.share({title:file.name,url:file.name,dialogTitle:file.name});
      return;
    }
    if(name==='requestPermission')return true;
    throw Error('capacitor method missing');
  }
  async function readAttachment(path){
    return nativeCall('readAttachment',[path],async()=>{
      const row=await webRead(path);return row?row.data:null;
    }).then(asData);
  }
  async function writeAttachment(path,payload){
    const body=typeof payload==='string'?{mime:'image/jpeg',data:payload}:payload||{};
    return nativeCall('writeAttachment',[path,body],()=>webWrite(path,body));
  }
  async function deleteAttachment(path){
    return nativeCall('deleteAttachment',[path],()=>webDelete(path));
  }
  async function listAttachments(prefix=''){
    return nativeCall('listAttachments',[prefix],()=>webList(prefix));
  }
  async function quota(){
    detect();
    try{
      if(native?.kind==='bridge'&&typeof native.api.quota==='function'){
        const q=unwrap(await native.api.quota());
        if(q&&Number.isFinite(q.quota))return {usage:q.usage||0,quota:q.quota,free:q.free??(q.quota-(q.usage||0)),source:'native'};
      }
    }catch(e){emit({type:'fallback',name:'quota',message:e.message});}
    try{
      const est=await navigator.storage?.estimate?.()||{};
      return {usage:est.usage||0,quota:est.quota||0,free:(est.quota||0)-(est.usage||0),source:'browser'};
    }catch{return {usage:0,quota:0,free:0,source:'unknown'};}
  }
  async function pickImage(options={}){
    const api=bridge();
    if(typeof api?.pickImage==='function')return unwrap(await api.pickImage(options));
    if(capacitor()?.Camera?.getPhoto)return capacitorCall('pickImage',[options]);
    return null;
  }
  // 只交给支持系统保存对话框的宿主。缓存插件写入不等于用户已保存文件。
  async function exportBlob(blob,name,validate){
    const api=bridge();
    if(typeof api?.exportFile!=='function')return 'web';
    const encoded=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reader.onabort=()=>reject(Error('导出文件读取失败。'));
      reader.readAsDataURL(blob);
    });
    validate?.();
    if(w.AccessGate?.unlocked===false)throw Error('已锁定，已取消导出。');
    try{
      const saved=await api.exportFile({name,mime:blob.type,data:encoded});
      return saved===false?'cancelled':'saved';
    }catch{throw Error('系统保存未完成，请检查权限或空间。');}
  }
  async function exportFile(file){
    return nativeCall('exportFile',[file],async()=>{
      const a=document.createElement('a');
      const raw=asData(file.data);
      a.href=raw;a.download=file.name||'export.bin';a.click();
    });
  }
  async function shareFile(file){
    return nativeCall('shareFile',[file],async()=>exportFile(file));
  }
  async function requestPermission(name){
    return nativeCall('requestPermission',[name],async()=>true);
  }
  function onLifecycle(fn){
    listeners.add(fn);return ()=>listeners.delete(fn);
  }
  async function updateCall(name,fallback){
    const api=bridge();
    if(typeof api?.[name]!=='function')return fallback;
    let timer;
    try{
      const value=await Promise.race([api[name](),new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),10000);})]);
      if(name==='checkAppUpdate'){
        const result=typeof value==='string'?JSON.parse(value):value;
        return result&&typeof result==='object'?result:null;
      }
      return value===true;
    }catch(e){emit({type:'fallback',name,message:e?.message});return fallback;}
    finally{clearTimeout(timer);}
  }
  const checkAppUpdate=()=>updateCall('checkAppUpdate',null);
  const applyWebUpdate=()=>updateCall('applyWebUpdate',false);
  const openApkUpdate=()=>updateCall('openApkUpdate',false);
  async function getRuntimeInfo(){
    const api=bridge();
    if(typeof api?.getRuntimeInfo==='function'){
      try{
        const info=unwrap(await api.getRuntimeInfo());
        if(info&&typeof info==='object')return info;
      }catch(e){emit({type:'fallback',name:'getRuntimeInfo',message:e?.message});}
    }
    return {
      appVersion:(w.APP_VERSION&&w.APP_VERSION.v)||'',
      versionCode:0,
      apiLevel:0,
      bridgeVersion:1,
      runtime:native?'android-bridge':'web'
    };
  }
  async function checkUpdateUrl(){
    const api=bridge();
    if(typeof api?.checkUpdateUrl==='function'){
      try{
        const url=unwrap(await api.checkUpdateUrl());
        if(typeof url==='string'&&/^https:\/\//.test(url))return url;
      }catch(e){emit({type:'fallback',name:'checkUpdateUrl',message:e?.message});}
    }
    try{return new URL('version.json',location.href).href;}
    catch{return 'https://1996-alt.github.io/version.json';}
  }
  async function handleBackGesture(){
    const api=bridge();
    if(typeof api?.handleBackGesture==='function')return true;
    return typeof api?.handleBack==='function';
  }
  async function importFile(options={}){
    const api=bridge();
    if(typeof api?.importFile==='function'){
      try{return unwrap(await api.importFile(options))||null;}
      catch(e){emit({type:'fallback',name:'importFile',message:e?.message});}
    }
    if(typeof document==='undefined')return null;
    return new Promise(resolve=>{
      const input=document.createElement('input');
      input.type='file';input.accept=options.accept||'*/*';input.hidden=true;
      const finish=value=>{input.remove();resolve(value);};
      input.addEventListener('change',()=>{
        const file=input.files&&input.files[0];
        if(!file){finish(null);return;}
        const reader=new FileReader();
        reader.onload=()=>finish({name:file.name,mime:file.type||'application/octet-stream',size:file.size,data:reader.result});
        reader.onerror=()=>finish(null);
        reader.readAsDataURL(file);
      });
      input.addEventListener('cancel',()=>finish(null));
      document.body.append(input);input.click();
    });
  }
  const backHandlers=[];
  function onBack(fn){
    if(typeof fn!=='function')return ()=>{};
    backHandlers.push(fn);
    return ()=>{const i=backHandlers.indexOf(fn);if(i>=0)backHandlers.splice(i,1);};
  }
  async function handleBack(){
    for(const fn of backHandlers.slice()){
      try{if(await fn())return true;}catch{}
    }
    if(typeof document!=='undefined'){
      const dialog=document.querySelector('dialog[open]');
      if(dialog){dialog.close();return true;}
      const more=document.getElementById('pwaMore');
      if(more?.classList.contains('open')){
        more.classList.remove('open');
        document.querySelector('[data-pwa="more"]')?.setAttribute('aria-expanded','false');
        return true;
      }
      const shade=document.getElementById('shade');
      if(shade&&!shade.hidden){document.getElementById('closeRail')?.click();return true;}
    }
    const api=bridge();
    if(typeof api?.handleBack==='function'){
      try{return unwrap(await api.handleBack())===true;}catch(e){emit({type:'fallback',name:'handleBack',message:e?.message});}
    }
    return false;
  }
  function diagnostics(){
    detect();
    const api=bridge(),plugins=capacitor(),fs=plugins?.Filesystem;
    const cap={
      readAttachment:fs?.readFile,writeAttachment:fs?.writeFile,deleteAttachment:fs?.deleteFile,
      listAttachments:fs?.readdir,pickImage:plugins?.Camera?.getPhoto,
      exportFile:fs?.writeFile,shareFile:plugins?.Share?.share
    };
    const capabilities={};
    for(const name of ['readAttachment','writeAttachment','deleteAttachment','listAttachments','quota',
      'pickImage','exportFile','shareFile','requestPermission','onLifecycle','checkAppUpdate','applyWebUpdate','openApkUpdate',
      'importFile','handleBack','getRuntimeInfo','checkUpdateUrl','handleBackGesture']){
      capabilities[name]=typeof api?.[name]==='function'||(native?.kind==='capacitor'&&typeof cap[name]==='function');
    }
    return {engine,detail,native:!!native,bridge:!!api,capacitor:!!plugins,capabilities,mirror:{...mirror},
      indexedDB:!!w.indexedDB,opfs:!!navigator.storage?.getDirectory,estimate:!!navigator.storage?.estimate};
  }
  async function ready(){
    if(readyPromise)return readyPromise;
    readyPromise=(async()=>{
      detect();
      if(engine==='web-idb')try{await database();}catch{engine='memory';detail='内存回退';}
      const api=bridge();
      if(api?.onLifecycle)try{api.onLifecycle(event=>emit({type:'lifecycle',state:event?.state||event}));}catch{}
      document.addEventListener('visibilitychange',()=>emit({type:'lifecycle',state:document.hidden?'pause':'resume'}));
      return diagnostics();
    })();
    return readyPromise;
  }
  detect();
  w.CoatingStorageAdapter={
    ready,detect,diagnostics,readAttachment,writeAttachment,mirrorAttachment,deleteAttachment,listAttachments,
    quota,pickImage,exportFile,exportBlob,shareFile,requestPermission,onLifecycle,checkAppUpdate,applyWebUpdate,openApkUpdate,
    importFile,handleBack,onBack,getRuntimeInfo,checkUpdateUrl,handleBackGesture,
    path:(scope,owner,id)=>scope==='working-copy'?'working-copies/'+owner+'/attachments/'+id:'projects/'+owner+'/attachments/'+id
  };
  return w.CoatingStorageAdapter;
})();
