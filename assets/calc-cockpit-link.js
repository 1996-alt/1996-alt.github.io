/* 六个计算工具 → 同源驾驶舱 → 独立试验草稿。工况仅在内存传递。 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var FROM_NAMES = {
    coat: '涂布量 · 膜厚换算',
    pump: '泵速 · 供液量',
    slot: '狭缝模头 · 流量与压降',
    slotwetpump: '狭缝泵速 · 湿膜厚度',
    tension: '张力 · 锥度 · 转矩',
    glueuse: '胶厚 · 每平米胶用量',
    comma: '逗号刮刀 / 线棒 · 间隙与膜厚核算',
    microgravure: '逆向微凹版 · 速比与转移校核'
  };

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    var t = $('toast');
    if (!t) {
      try { window.alert(msg); } catch (e) {}
      return;
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  function collect({id,v,raw,trial}) {
    // 驾驶舱统一用 mm、μm、g/cm³、mL/min、Pa·s、N。质量固含用百分数。
    const out={};
    if(id==='coat'){
      Object.assign(out,{solids:v.solid,wet_rho:v.rho,dry_rho:v.dryRho,dry:raw.dry,wet:trial.Wet});
    }else if(id==='pump'){
      Object.assign(out,{width:v.width,solids:v.solid,wet_rho:v.rho,pumpcc:v.disp,
        speed:trial.Speed,wet:trial.Wet,flow:trial.Flow,rpm:raw.rpm,gross:raw.gross});
    }else if(id==='slot'){
      Object.assign(out,{width:v.width,solids:v.solid,wet_rho:v.rho,visc:raw.viscosity,slot:1,
        speed:v.speed,flow:raw.net,wet:raw.wet});
    }else if(id==='slotwetpump'){
      Object.assign(out,{width:trial.Width,pumpcc:v.disp,slot:1,
        speed:trial.Speed,flow:trial.Flow,wet:trial.Wet,rpm:raw.rpm,coverage:v.coverage});
    }else if(id==='tension'){
      Object.assign(out,{width:v.width,web:v.thick,tens:raw.tension,speed:v.speed});
    }else if(id==='glueuse'){
      Object.assign(out,{dry:v.thick,solids:raw.solids,wet_rho:v.rhoWet,dry_rho:v.rhoDry,wet:raw.wet});
      if(v.width>0)out.width=v.width;
    }else if(id==='comma'){
      Object.assign(out,{solids:v.solid,wet_rho:v.rho,dry_rho:v.dryRho,dry:raw.dry,wet:raw.wet});
    }else if(id==='microgravure'){
      Object.assign(out,{solids:v.solid,wet_rho:v.rho,dry_rho:v.dryRho,dry:raw.dry,wet:raw.wet,visc:raw.visc,speed:v.speed});
    }
    if(!Object.keys(out).length||Object.values(out).some(x=>!Number.isFinite(x)||x<=0))
      throw Error('参数不足，请重新计算。');
    return out;
  }

  function switchToTwin() {
    var btn = document.querySelector('#sideNav [data-key=twin]') || $('twinEntry') || document.querySelector('#tabs button[data-view="twin"]') ||
      document.querySelector('#sideNav button[data-view="twin"]');
    if (btn) {
      btn.click();
      return true;
    }
    // 兜底：直接切换视图 class
    try {
      document.body.dataset.view = 'twin';
      document.querySelectorAll('#tabs button').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-view') === 'twin');
      });
      document.querySelectorAll('.view').forEach(function (s) {
        s.classList.toggle('active', s.id === 'view-twin');
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  const context=()=>JSON.stringify([window.Projects?.scope(),window.Desk.getContext(),window.ProcessLink.shared()]);
  let serial=0;
  function onBringClick(){
    try{
      const result=window.readCockpitCalculation();
      if(!result||!FROM_NAMES[result.id])throw Error('输入有误或已变更，请重新计算。');
      const data=collect(result),basis=context(),ref=JSON.stringify(result),token=++serial;
      const originalTrial=JSON.stringify(window.TrialStudio.capture());
      const source=FROM_NAMES[result.id],p=window.Projects;
      switchToTwin();
      const frame=$('t3dCockpit');
      if(!frame)throw Error('驾驶舱尚未就绪。');
      const current=()=>token===serial&&frame===$('t3dCockpit')&&!p?.changing()&&
        window.AccessGate?.unlocked!==false&&basis===context()&&JSON.stringify(window.readCockpitCalculation())===ref;
      function trial(output,inputs){
        if(!current())throw Error('来源或工程已变化，请从计算工具重新带入。');
        if(originalTrial!==JSON.stringify(window.TrialStudio.capture()))throw Error('试验草稿已变化，请返回核对后重新带入。');
        if(p?.failed())throw Error('请先处理工程保存异常。');
        const name='驾驶舱模拟 · '+source;
        const note='示例工况。按目标产能推算线速，净流量按连续涂布计算。请核对设备能力。';
        const calculation={name,tool:'cockpit',note,time:window.ProjectModel.now(),inputs,output};
        window.ProjectModel.fieldData({calculation});
        if(!window.TrialStudio.prefill(output,true,true,name,{calculation,note}))return;
        document.querySelector('#sideNav [data-key="experiment"]').click();
        window.FieldSession.focus();
      }
      function show(){
        if(!current()||document.body.dataset.view!=='twin')return;
        const open=frame.contentWindow?.previewCockpit;
        if(!open){toast('驾驶舱未加载完成，请检查离线包后重试。');return;}
        open({id:result.id,source,data,current,trial});
        frame.scrollIntoView({block:'start'});
      }
      if(frame.contentWindow?.previewCockpit)show();
      else frame.addEventListener('load',show,{once:true});
      frame.loading='eager';
    }catch(e){toast(e.message);}
  }

  function ensureButton() {
    var actions = document.querySelector('.calc-actions');
    if (!actions) return null;
    var btn = $('calcToCockpit');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'calcToCockpit';
    btn.type = 'button';
    btn.className = 'ghost';
    btn.textContent = '带入产线模拟';
    btn.hidden = true;
    btn.addEventListener('click', onBringClick);
    actions.appendChild(btn);
    return btn;
  }

  function syncButton() {
    var btn = ensureButton();
    if (!btn) return;
    const current=window.readCockpitCalculation?.();
    btn.hidden=!current||!FROM_NAMES[current.id];
  }

  function boot() {
    ensureButton();
    syncButton();
    var title = $('calcTitle');
    var result = $('calcResult');
    var nav = $('calcNav');
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { syncButton(); });
      if (title) mo.observe(title, { childList: true, characterData: true, subtree: true });
      if (result) mo.observe(result, { childList: true, subtree: true });
      if (nav) mo.observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } else {
      setInterval(syncButton, 800);
    }
    // 保留原有公开示例链接，旧参数由驾驶舱加载，本页不再重写含参数的 URL。
    const params=new URL(location.href).searchParams;
    if(!params.has('view')&&params.has('ck_from'))switchToTwin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
