(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  let promptEvent,standalone,installing=false;
  const display=matchMedia('(display-mode: standalone)');
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();promptEvent=e;draw();
  });
  window.addEventListener('appinstalled',()=>{promptEvent=null;installing=true;draw();});
  function draw(){
    standalone=display.matches||navigator.standalone===true;
    const offline=!navigator.onLine;
    const {waiting,ready,problem,update,changing,mode}=window.AppUpdater?.state()||{};
    $('appMode').textContent=(window.APP_VERSION?'V'+window.APP_VERSION.v.split('public-').pop():'涂布助手')+' · '+(mode==='Android Native'?mode:standalone?'桌面应用':installing?'已请求安装':'浏览器版');
    $('installApp').hidden=standalone||installing||mode==='Android Native';
    $('installApp').textContent=promptEvent?'安装到桌面':'查看安装步骤';
    $('updateApp').disabled=offline||changing;
    const pack=ready?'离线包就绪':problem||'正在准备离线包…';
    const next=waiting?'新版已备好，请保存后点顶部提示更新。':update;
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
  document.addEventListener('DOMContentLoaded',()=>{
    $('installApp').onclick=async()=>{
      if(promptEvent){
        const e=promptEvent;promptEvent=null;
        try{await e.prompt();if((await e.userChoice).outcome==='accepted')installing=true;}catch{$('installGuide').open=true;}
        draw();
      }else{$('installGuide').open=true;$('installGuide').scrollIntoView({block:'center'});}
    };
    $('keepStorage').onclick=()=>storage(true);
    display.addEventListener?.('change',draw);
    window.addEventListener('coating:update-state',draw);
    controls();storage();draw();
  });
})();
