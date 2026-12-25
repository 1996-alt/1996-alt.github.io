(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  let promptEvent,registration,standalone,installing=false,ready=false,problem='',update='',changing=false;
  const display=matchMedia('(display-mode: standalone)');
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();promptEvent=e;draw();
  });
  window.addEventListener('appinstalled',()=>{promptEvent=null;installing=true;draw();});
  function draw(){
    standalone=display.matches||navigator.standalone===true;
    const offline=!navigator.onLine,waiting=registration?.waiting;
    $('appMode').textContent='V16.4.4 · '+(standalone?'桌面应用':installing?'已请求安装':'浏览器版');
    $('installApp').hidden=standalone||installing;
    $('installApp').textContent=promptEvent?'安装到桌面':'查看安装步骤';
    $('updateApp').disabled=offline||changing;
    const pack=ready?'离线包就绪':problem||'正在准备离线包…';
    const next=waiting&&registration.active?'新版已备好，请保存后关闭所有窗口再打开。':update;
    $('packInfo').textContent=[pack,offline?'设备报告无网络':'',next].filter(Boolean).join(' · ');
    $('packInfo').classList.toggle('ready',ready);
    const panel=$('mobileStatus');
    if(!panel)return;
    panel.classList.toggle('ready',ready);
    panel.classList.toggle('warn',!ready&&(offline||!!problem));
    panel.firstChild.textContent=waiting?'新版已备好':offline?(ready?'离线使用中':'无网络 · 离线包未就绪'):ready?pack:problem?'离线包未就绪':pack;
    panel.lastChild.textContent=standalone||installing||waiting?'应用管理 ›':'安装与备份 ›';
  }
  function home(){
    const h=$('view-dashboard'),hero=h?.querySelector('.eng-hero');
    if(!hero||h.querySelector('.phone-shortcuts'))return;
    const area=document.createElement('nav');area.className='phone-shortcuts';area.setAttribute('aria-label','现场常用');
    for(const [key,title] of [['experiment','记试验'],['quality','测质量'],['defect','查缺陷'],['analysis','看报告']]){
      const a=$('sideNav').querySelector('[data-key="'+key+'"]');
      const b=document.createElement('button');b.type='button';b.append(a.firstChild.cloneNode(true),title);b.onclick=()=>key==='experiment'?window.FieldTools.quick():a.click();area.append(b);
    }
    const status=document.createElement('button');status.id='mobileStatus';status.className='phone-state';status.type='button';
    status.append(document.createElement('span'),document.createElement('span'));
    status.onclick=()=>$('mobileDock').querySelector('[data-page=admin]').click();
    hero.before(area);hero.after(status);draw();
  }
  function controls(){
    const list=$('calcNav'),search=$('calcSearch'),button=document.createElement('button');
    button.className='tool-toggle';button.type='button';button.setAttribute('aria-controls','calcNav');
    list.before(button);
    const expand=open=>{
      button.setAttribute('aria-expanded',String(open));
      button.setAttribute('aria-label',open?'收起工具列表':'切换计算工具');
      button.textContent=open?'收起工具列表':'切换计算工具';
    };
    expand(false);
    button.onclick=()=>expand(button.getAttribute('aria-expanded')!=='true');
    search.addEventListener('input',()=>expand(true));
    search.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false);});
    list.addEventListener('click',e=>{
      if(e.target.closest('button')&&matchMedia('(max-width:850px)').matches){
        expand(false);search.blur();
      }
    },true);
    const chem=$('chemNav');
    new MutationObserver(()=>{
      if(!chem.clientWidth)return;
      const b=chem.querySelector('[aria-pressed=true]');
      if(b&&chem.scrollWidth>chem.clientWidth)chem.scrollLeft+=b.getBoundingClientRect().left-chem.getBoundingClientRect().left-12;
    }).observe(chem,{childList:true});
    const viewport=window.visualViewport;
    const keyboard=()=>document.body.classList.toggle('touch-keyboard',!!viewport&&innerHeight-viewport.height>115);
    viewport?.addEventListener('resize',keyboard);
    const dashboard=$('view-dashboard');
    new MutationObserver(home).observe(dashboard,{childList:true});home();
  }
  async function storage(ask=false){
    const storage=navigator.storage;
    try{
      const kept=await (ask?storage?.persist?.():storage?.persisted?.());
      $('keepStorage').hidden=!!kept||!storage?.persist;
      $('storeInfo').textContent=kept?'此浏览器已允许持久存储。':!storage?.persist?'此环境不支持申请持久存储，请定期导出。':ask?'浏览器暂未授权，请定期备份。':'当前使用普通浏览器存储。';
    }catch{$('storeInfo').textContent='无法确认存储权限，请定期导出。';}
  }
  function observe(worker){
    if(!worker)return;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='activated'||worker.state==='installed')update='';
      if(worker.state==='redundant'){problem='离线包准备失败，请联网重试';update=ready?'新版下载中断，已保留原版。':'';}
      if(worker.state==='activated')check();
      draw();
    });
  }
  async function check(){
    if(!registration?.active||registration.active.state!=='activated')return;
    const channel=new MessageChannel();
    const ok=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),6000);
      channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data===true);};
      registration.active.postMessage('check-pack',[channel.port2]);
    });
    channel.port1.close();
    ready=ok;problem=ok?'':'离线文件不完整，请联网后点检查更新';draw();
  }
  async function start(manual=false){
    if(changing)return;
    if(!window.isSecureContext||!navigator.serviceWorker){
      problem='当前环境不支持离线安装，请在系统浏览器通过 HTTPS 打开';draw();return;
    }
    changing=true;update=manual?'检查中…':'';draw();
    try{
      if(!registration||!registration.active&&!registration.installing&&!registration.waiting){
        const sw=navigator.serviceWorker;
        const previous=await sw.getRegistration('./');
        const own=previous?.active?.scriptURL===new URL('./sw.js',location.href).href;
        registration=own?previous:await sw.register('./sw.js',{scope:'./',updateViaCache:'none'});
        registration.onupdatefound=()=>{update=registration.active?'正在获取新版':'';observe(registration.installing);draw();};
        observe(registration.installing);
        navigator.serviceWorker.addEventListener('controllerchange',check);
        sw.ready.then(check);
        if(own&&navigator.onLine&&!manual)registration.update().catch(()=>{});
      }
      if(manual){
        await registration.update();await check();
        if(registration.active&&!ready&&!registration.installing&&!registration.waiting){
          update='正在修复离线包…';draw();
          const ch=new MessageChannel();
          await new Promise(resolve=>{
            const timer=setTimeout(resolve,45000);
            ch.port1.onmessage=()=>{clearTimeout(timer);resolve();};
            registration.active.postMessage('repair-pack',[ch.port2]);
          });
          ch.port1.close();await check();
        }
        update=registration.installing?'正在准备离线包':ready?'检查完成':'';
      }
    }catch{problem='离线包准备失败，请联网后重试';update='暂时无法检查更新';}
    finally{changing=false;draw();}
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('installApp').onclick=async()=>{
      if(promptEvent){
        const e=promptEvent;promptEvent=null;
        try{await e.prompt();if((await e.userChoice).outcome==='accepted')installing=true;}catch{$('installGuide').open=true;}
        draw();
      }else{$('installGuide').open=true;$('installGuide').scrollIntoView({block:'center'});}
    };
    $('keepStorage').onclick=()=>storage(true);$('updateApp').onclick=()=>start(true);
    display.addEventListener?.('change',draw);
    window.addEventListener('online',()=>{draw();if(!ready)start(true);});
    window.addEventListener('offline',draw);
    window.addEventListener('pageshow',()=>{if(registration)check();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&registration)check();});
    controls();storage();draw();start();
  });
})();
