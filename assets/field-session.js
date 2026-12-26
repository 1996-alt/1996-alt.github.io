// 现场工作区只引用当前工程及草稿，不把工程内容放进网址或浏览器导航记录。
window.FieldSession=(()=>{
  'use strict';
  const w=window,P=w.Projects,T=w.TrialStudio,M=w.ProjectModel,F=w.FieldTools;
  const {add,button,dialog,info,bar}=F,$=id=>document.getElementById(id),exp=k=>$('exp'+k);
  const form=exp('Form'),fast=$('fieldFast'),screen=()=>document.body.dataset.view;
  const keys=['Speed','Flow','Width','Wet'],names=['线速 m/min','净流量 mL/min','幅宽 mm','湿厚 μm'];
  const small=matchMedia('(max-width:850px)'),task=()=>exp('Task').value;
  const workspace=()=>P.scope()||JSON.stringify(w.Desk.getContext());
  const field=T.field,values=()=>Object.fromEntries(keys.map(k=>[k,exp(k).valueAsNumber]));
  const valid=v=>Number.isFinite(v)&&v>0,fmt=n=>valid(n)?Number(n.toPrecision(10)):'未填';
  const lastKey='coating.field.recent.164',tempKey='coating.field.tab.164.';
  const meaningful=d=>Array.isArray(d?.values)&&d.values.some((v,i)=>v&&!(i===8&&v==='retest'))||d?.field?.materials?.length;
  const signature=()=>{
    const g=w.ProcessLink.shared();
    return JSON.stringify([g.formulaId,g.recipeKey,!!g.trialDemo,g.basis,...['speed','width','amount','solid','rho','dryRho'].map(k=>g[k])]);
  };
  const readings=()=>['Gap','Dry','Defect','Note'].some(k=>exp(k).value!=='')||exp('Status').value!=='retest';
  const different=()=>field().signature&&field().signature!==signature();
  const summary=()=>[P.live()?.name||'独立工作区',exp('Batch').value.trim()||'新批次'].join(' · ');
  const badge=add(form,'div',null,'trial-banner'),title=add(badge,'strong'),state=add(badge,'span');
  badge.id='trialBanner';fast.before(badge);
  const attachmentHint=add(form,'div');badge.after(attachmentHint);
  const tools=bar(form);tools.classList.add('trial-strip');fast.after(tools);
  const mats=add(form,'div',null,'trial-mats'),notice=add(form,'div',null,'trial-notice');
  tools.after(mats,notice);
  const toggle=button(tools,'收起工况',()=>fold(!form.classList.contains('fold-trial')));
  const material=button(tools,'用料',()=>listMaterials());
  const undo=button(tools,'撤回带入',()=>{
    const saved=field().undo;
    if(!saved||!confirm('恢复带入前的草稿？本次带入之后的输入会被替换。'))return;
    T.restore(saved);changed();focus();
  });
  const saveRow=exp('Save').parentElement;
  saveRow.classList.add('trial-submit');
  const draftButton=button(saveRow,'保存草稿',async()=>{
    if(!P.live()){persist(true);return;}
    draftButton.disabled=true;
    const doc=P.data();
    try{
      exp('Message').textContent='正在保存草稿…';
      const saved=await P.ensureSaved({force:true});P.verifySaved(saved);
      exp('Message').textContent='草稿已保存到本机工程。';
    }catch(e){if(doc===P.data())exp('Message').textContent='草稿保存未确认，请保留本页。'+e.message;}
    finally{draftButton.disabled=false;draw();}
  });
  saveRow.prepend(draftButton);
  const report=exp('Report');saveRow.after(report);report.classList.add('trial-route');
  for(const k of keys)exp(k).closest('label').classList.add('trial-condition');
  for(const k of ['Batch',...keys,'Gap','Dry','Defect'])exp(k).enterKeyHint='next';
  let storageIssue='',tabSaved=false,recent='',returnTo=null,priorView=screen(),sourceY=0;
  function status(){
    title.textContent=summary()+(w.BatchBook?.badgePhrase()||'');title.title=title.textContent;
    const error=P.live()?P.failed():!!storageIssue;
    const demo=T.example()||field().demo||w.ProcessLink.shared().trialDemo;
    state.textContent=(demo?'示例 · ':'')+(error?'未保存，请检查':P.live()?
      (P.saving()?'正在写入…':P.dirty()?'暂存中…':'已存本机'):tabSaved?'本标签页暂存':'独立草稿');
    state.classList.toggle('trial-error',error);
    attachmentHint.hidden=!P.live();
    if(!attachmentHint.hidden)w.StoragePanel.showAttachmentState(attachmentHint,P.data());
  }
  function fold(on){
    const good=keys.every(k=>valid(exp(k).valueAsNumber));
    const collapsed=!!on&&good&&small.matches;
    form.classList.toggle('fold-trial',collapsed);
    toggle.textContent=collapsed?'展开工况':'收起工况';
    toggle.disabled=!good;toggle.setAttribute('aria-expanded',String(!collapsed));
    if(collapsed)toggle.title=keys.map((k,i)=>names[i]+' '+exp(k).value).join(' / ');
  }
  function draw(){
    status();fold(form.classList.contains('fold-trial'));
    w.BatchBook?.banner();
    const list=field().materials||[];
    material.textContent='用料 '+list.length;
    undo.hidden=!field().undo;
    const text=[];
    if(form.classList.contains('fold-trial'))text.push(keys.map((k,i)=>exp(k).value+[' m/min',' mL/min',' mm',' μm'][i]).join(' · '));
    if(list.length)text.push('已选 '+list.map(x=>x.name+(x.lot?' / '+x.lot:'')).join('、'));
    mats.textContent=text.join('　');mats.hidden=!text.length;
    const staleMaterial=field().calculation?.materialKey&&!list.some(x=>w.MaterialTrace.key(x)===field().calculation.materialKey);
    const warning=staleMaterial?'实测来源已变化，请重新计算或撤回带入。':different()?'全局条件或配方已变更，请核对本批。':field().review?'本批输入有改动，提交前请复核。':'';
    notice.textContent=[warning,field().source&&'来源 · '+field().source,storageIssue].filter(Boolean).join(' ');
    notice.hidden=!notice.textContent;notice.classList.toggle('trial-error',!!(warning||storageIssue));
  }
  function focus(){
    fold(true);draw();badge.scrollIntoView({block:'start',behavior:'instant'});
  }
  function standalone(key){
    if(!key.startsWith('{'))return;
    try{
      const raw=sessionStorage.getItem(tempKey+key);if(!raw)return;
      const d=JSON.parse(raw);
      if(!Array.isArray(d.values)||d.values.length!==10||!d.values.every(x=>typeof x==='string'))return;
      M.fieldData(d.field);
      if(d.plan){
        const route=w.CoatingRoute.read();
        if(!route||d.plan.run_id!==route.run_id||!w.CoatingRoute.sameContext(route.context,JSON.parse(key)))return;
        d.plan=route;
      }
      return d;
    }catch{return;}
  }
  function storeTab(){
    if(P.live())return;
    try{
      const d=T.capture(),key=tempKey+workspace();
      if(meaningful(d))sessionStorage.setItem(key,JSON.stringify(d));else sessionStorage.removeItem(key);
      storageIssue='';tabSaved=!!meaningful(d);
    }catch{tabSaved=false;storageIssue='无法暂存，请先建档或检查可用空间。';}
  }
  function ensureDraft(){
    if(P.live())return;
    storeTab();
    if(storageIssue)throw Error(storageIssue);
  }
  function remember(){
    if(!P.live()||!meaningful(P.data().state.trialDraft))return;
    checkpoint();
    try{localStorage.setItem(lastKey,P.scope());}catch{}
  }
  function persist(manual=false){
    if(P.live())P.save();else storeTab();
    draw();
    if(manual){
      exp('Message').textContent=storageIssue?'草稿保存失败，请保留本页。':'草稿已暂存，关闭标签页前请保存为工程。';
    }
    return !(P.failed()||storageIssue);
  }
  function changed(){
    P.mark();if(!P.live())storeTab();
    F.clear();fold(true);draw();
  }
  function restored(){
    queueMicrotask(()=>{F.clear();fold(true);draw();});
  }
  function committed(){
    returnTo=null;exp('Batch').blur();
    if(!P.live())storeTab();
    fold(true);draw();
    requestAnimationFrame(()=>exp('Message').scrollIntoView({block:'center'}));
  }
  function next(f){
    const out={};
    if(f.source)out.source=f.repeatOf?'沿用上次工况':f.source;
    if(f.signature)out.signature=f.signature;
    if(f.demo)out.demo=true;
    return out;
  }
  function replace(source,demo,reset,proposed,options={}){
    const d=T.capture(),has=meaningful(d),same=!!options.same;
    if(demo&&task()){alert('示例不能带入正式试验计划，请先切换到独立试验。');return;}
    const diff=proposed?keys.map((k,i)=>names[i]+'　'+fmt(exp(k).valueAsNumber)+' → '+fmt(proposed[k])).join('\n'):'';
    const clear=reset?(same?'保留批号和已选用料。':'更换批次，清空批号和已选用料。')+'清空间隙、干面密度、缺陷率、判定和备注。':'';
    if(!confirm([source+(demo?'（示例）':''),diff,has&&clear,options.note,'确认带入并按现场情况复核？'].filter(Boolean).join('\n')))return;
    const out={source:String(source).slice(0,180),signature:signature(),demo:!!demo};
    if(options.calculation)out.calculation=options.calculation;
    if(same)for(const k of ['repeatOf','originTrial','mode','why','repair'])if(d.field[k])out[k]=d.field[k];
    if(same&&d.field.materials)out.materials=d.field.materials;
    if(has&&!d.plan){
      delete d.field.undo;out.undo=d;
    }
    return out;
  }
  function approve(trial,records){
    const f=field();
    if(P.failed()){alert('工程保存异常，请先保存草稿并处理版本或空间问题。');return false;}
    if((f.review||different())&&!confirm('工况、批次、用料或配方已变化。请确认实测数据属于当前条件，按当前配方保存？'))return false;
    if(f.calculation?.materialKey&&!f.materials?.some(x=>w.MaterialTrace.key(x)===f.calculation.materialKey)){
      alert('用于计算的原料批号或实测记录已变化，请重新计算或撤回带入。');return false;
    }
    if(f.repeatOf){
      if(w.BatchBook.stage(P.data(),f.repeatOf)!=='跟进中'){alert('该批次已暂停或结束，请先恢复跟进。');return false;}
      const root=records.find(t=>t.uid===f.repeatOf&&!t.repeatOf);
      if(!P.live()||!root||trial.example||!M.sameLot(root,trial))throw Error('复测批号、计划、配方或路线与原批不符。请核对或退出复测。');
      trial.repeatOf=root.uid;
    }
    if(!f.repeatOf&&!trial.taskId&&records.some(t=>t.batch===trial.batch&&w.CoatingRoute.sameContext(t.context,trial.context))&&
      !confirm('已有同名记录。确定作为独立新批保存？若为复测，请取消并从批次管理选择「同批复测」。'))return false;
    if(f.source||f.materials?.length){
      trial.field={source:f.source||'现场手填',materials:structuredClone(f.materials||[])};
      if(f.calculation)trial.field.calculation=structuredClone(f.calculation);
      M.fieldData(trial.field,false);
    }
    if(f.originTrial)w.BatchBook.classify(trial,f,records);
    return true;
  }
  function stale(doc,p=doc?.photoPair){
    if(!p)return false;
    return !!p.stale||[p.a,p.b].some(id=>{
      const pic=doc.photos.find(x=>x.id===id);
      return !pic||pic.trial&&!doc.trials.some(t=>t.uid===pic.trial);
    });
  }
  function input(e){
    const id=e.target.id;
    if(id==='expTask'||!id.startsWith('exp'))return;
    const f=field();
    if(w.ProcessLink.shared().trialDemo)f.demo=true;
    if(!f.signature)f.signature=signature();
    if(keys.some(k=>id==='exp'+k)||id==='expBatch'){
      if(readings())f.review=true;
      if(id!=='expBatch'&&f.source&&!f.source.startsWith('已手调'))f.source=('已手调 · '+f.source).slice(0,180);
    }
    if(!P.live())storeTab();
    draw();
  }
  form.addEventListener('input',input);
  form.addEventListener('invalid',()=>{fold(false);draw();},true);
  small.addEventListener('change',()=>{fold(false);draw();});
  exp('Task').addEventListener('change',()=>{returnTo=null;restored();});
  document.addEventListener('desk-context',()=>{
    returnTo=null;storageIssue='';tabSaved=!P.live()&&!!meaningful(T.capture());refreshBack();restored();
  });
  document.addEventListener('global-updated',draw);
  // 只在同一标签刷新且本机工程修订未变时自动续录。跨会话只显示恢复入口。
  const checkpointKey='coating.field.resume.164';
  function checkpoint(){
    try{
      if(P.saving())return;
      if(!P.live()||P.failed()||P.changing()||P.dirty()||!meaningful(T.capture())||
         !(screen()==='experiment'||returnTo&&['calc','chem'].includes(screen())))sessionStorage.removeItem(checkpointKey);
      else sessionStorage.setItem(checkpointKey,JSON.stringify({id:P.scope(),rev:P.live().rev}));
    }catch{}
  }
  async function recover(){
    try{
      const nav=performance.getEntriesByType('navigation')[0];
      if(nav?.type!=='reload'||!['experiment','chem','calc'].includes(screen())||P.live()||T.capture().plan)return false;
      const saved=JSON.parse(sessionStorage.getItem(checkpointKey));
      if(!saved||!/^[0-9a-f-]{36}$/.test(saved.id))return false;
      const d=JSON.parse(localStorage.getItem(M.prefix+saved.id));
      if(d?.meta?.rev!==saved.rev||d.meta.id!==saved.id||M.locked(d.meta)||!meaningful(d.state?.trialDraft))return false;
      await P.open(saved.id);F.quick();exp('Message').textContent='已恢复原工程试验草稿。';return true;
    }catch{return false;}
  }
  function backdrop(){
    if(!P.live())storeTab();
    else P.save();
    checkpoint();
  }
  w.addEventListener('pagehide',backdrop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)backdrop();});
  function resumeCard(){
    const host=$('view-dashboard'),hero=host.querySelector('.eng-hero');
    if(!hero)return;
    let id=P.scope();
    try{id=id||localStorage.getItem(lastKey);}catch{}
    let data=P.data();
    try{if(!data&&id)data=JSON.parse(localStorage.getItem(M.prefix+id));}catch{}
    const here=!!meaningful(T.capture());
    const hasProject=data&&data.meta?.id===id&&!M.locked(data.meta)&&meaningful(data.state?.trialDraft);
    const target=hasProject?id:here?P.scope():null;
    const token=target===null?'':JSON.stringify([target,here,P.scope(),data?.meta?.rev]);
    if(token===recent&&!!$('resumeField')===!!token)return;
    recent=token;$('resumeField')?.remove();if(!token)return;
    const card=bar(host);card.id='resumeField';hero.before(card);
    button(card,'继续试验草稿',async()=>{
      try{
        if(target&&target!==P.scope()){
          if(P.live())throw Error('工作区已变化，请从工程列表打开。');
          if(meaningful(T.capture()))storeTab();
          const doc=JSON.parse(localStorage.getItem(M.prefix+target));
          if(doc?.meta?.id!==target||doc.meta.rev!==data.meta.rev)throw Error('项目已更新，请从工程列表重新核对。');
          await P.open(target);
        }
        F.quick();
      }catch(e){alert(e.message);}
    },true);
    if(here&&target&&!P.live())button(card,'独立草稿',F.quick);
    add(card,'span',target?(P.live()?summary():'本机工程 · '+target.slice(0,8)):'独立工作区 · 本页');
  }

  function available(){
    return screen()==='experiment'||!!(returnTo&&returnTo.space===workspace()&&returnTo.task===task());
  }
  function describe(m){return [m.name,m.kind,m.cas,m.code,m.lot&&'批号 '+m.lot].filter(Boolean).join(' · ');}
  function inspect(t){
    const d=dialog('用料与来源');
    add(d,'strong',t.batch);info(d,t.field.source||'现场录入');
    for(const item of t.field.materials||[]){info(d,describe(item));w.MaterialTrace.card(d,item);}
    calculation(d,t);
    info(d,'记录的是提交时的用料信息，材料库后续更新不改写本次记录。');d.showModal();
  }
  function attach(r,mapping){
    if(!available()||P.changing()){alert('请从试验快录进入材料库。');return false;}
    if(mapping&&!P.data()?.materialCodes?.includes(mapping)){alert('工程标签已变化，请重新扫码。');return false;}
    const item={name:r.name,kind:r.kind,cas:String(r.cas||'').slice(0,100),code:mapping?.code||'',alias:(mapping?.alias||'').slice(0,48),lot:mapping?.lot||''};
    item.reference=w.MaterialTrace.snapshot(r);
    const f=field(),list=f.materials||[];
    if(list.length>=20){alert('本次试验最多关联 20 项用料。');return false;}
    if(list.some(x=>x.name===item.name&&x.kind===item.kind&&x.code===item.code&&x.lot===item.lot)){
      alert('该用料已在本次试验中。');return false;
    }
    if(!confirm(summary()+'\n'+describe(item)+'\n加入本次试验？只记录用料，不改写配方或计算参数。'))return false;
    if(readings())f.review=true;
    f.materials=[...list,item];f.signature??=signature();
    changed();persist();refreshBack();
    if(screen()==='experiment')focus();
    return true;
  }
  function calculation(host,t){
    const ref=t.field?.calculation;
    if(!ref)return;
    const box=add(host,'details',null,'lot-log');
    add(box,'summary','计算来源 · '+ref.name);
    info(box,new Date(ref.time).toLocaleString('zh-CN')+' · '+ref.note);
    for(const row of ref.inputs)info(box,row);
    for(const [i,k] of keys.entries()){
      const planned=ref.output[k],actual=t[k.toLowerCase()];
      if(valid(planned)&&valid(actual))info(box,names[i]+' · 带入 '+fmt(planned)+' / 记录 '+fmt(actual)+(planned!==actual?' · 已调整':''));
    }
  }
  function materialReview(host,materials,formulaId,refresh){
    const version=P.data()?.state.versions?.find(x=>x.id===formulaId);
    if(!version)return;
    const plan=new Set(version.recipe.list.map(x=>x.name)),actual=new Set(materials.map(x=>x.name));
    const report=add(host,'details',null,'lot-log');
    add(report,'summary','核对 F'+version.id+' 用料 · 同名 '+[...plan].filter(n=>actual.has(n)).length+' / '+plan.size);
    info(report,'核对来源、牌号及原料批号。配方投料不会自动写入试验。');
    const verified=new Set(version.inputs?w.SelectionModel.restoreRefs(version).active.map(a=>a.c):[]);
    for(const name of plan){
      const refs=[...verified].filter(c=>c.r.name===name);
      const matched=refs.length===1&&materials.some(x=>w.MaterialTrace.resolve(x)===refs[0].r&&
        x.reference?.fields.some(f=>f.url===refs[0].url));
      info(report,(matched?'牌号与来源相符 · ':actual.has(name)?'仅同名，核实来源 · ':'未登记 · ')+name);
      if(refresh&&refs.length===1&&!actual.has(name))button(bar(report),'登记 '+name,()=>{
        if(w.ProcessLink.shared().formulaId===formulaId&&attach(refs[0].r))refresh();
      });
    }
    for(const m of materials){
      if(!plan.has(m.name))info(report,'配方未列同名项 · '+m.name);
      if(!m.lot)info(report,'缺原料批号 · '+m.name);
    }
  }
  function listMaterials(){
    const d=dialog('本次试验用料'),list=add(d,'div',null,'scan-results');
    function render(){
      list.replaceChildren();
      const items=field().materials||[];
      const review=add(list,'div');
      materialReview(review,items,w.ProcessLink.shared().formulaId,render);
      if(!items.length)info(list,'扫码可带入工程物料码和批号，材料卡片可直接关联牌号。');
      for(const x of items){
        const a=add(list,'article');add(a,'strong',describe(x));
        const lot=F.input(a,'原料批号','input',48);lot.value=x.lot;
        lot.onchange=()=>{
          const next=lot.value.trim();
          if(items.some(y=>y!==x&&x.name===y.name&&x.kind===y.kind&&x.code===y.code&&y.lot===next)){
            lot.value=x.lot;alert('相同物料和批号已存在。');return;
          }
          if(next===x.lot)return;
          if(x.measured&&!confirm('换批后将清除本条草稿的实测值，已提交的记录保留。继续吗？')){lot.value=x.lot;return;}
          const measured=!!x.measured;
          delete x.measured;x.lot=lot.value=next;review.replaceChildren();materialReview(review,items,w.ProcessLink.shared().formulaId,render);a.querySelector('strong').textContent=describe(x);
          if(readings())field().review=true;
          changed();persist();
          if(measured)render();
        };
        w.MaterialTrace.card(a,x);
        const tools=bar(a);
        button(tools,x.measured?'修改实测':'登记实测',()=>w.MaterialTrace.edit(x,m=>{
          if(!field().materials?.includes(x)||P.changing())return false;
          if(m)x.measured=m;else delete x.measured;
          if(readings())field().review=true;
          changed();persist();render();return true;
        }),true);
        w.MaterialTrace.links(tools,x,()=>d.close());
        button(tools,'查物性与计算',()=>{d.close();w.FieldLookup.material(x.name);});
        button(tools,'移除',()=>{
          field().materials=items.filter(y=>y!==x);if(readings())field().review=true;changed();persist();render();
        });
      }
    }
    render();const actions=bar(d);
    button(actions,'扫码添加',()=>{d.close();F.scan();},true);
    button(actions,'去材料库',()=>{d.close();$('sideNav').querySelector('[data-key=chem]').click();});
    d.showModal();
  }
  // 材料与计算共用一次返回。地址里只保留公开页面路径。
  let journeyEntry=false,returnPending=false;
  function depart(){
    if(journeyEntry)return;
    try{
      const url=location.href;
      history.replaceState({fieldOrigin:true},'',location.pathname+'?view=experiment');
      history.pushState({fieldVisit:true},'',url);
      journeyEntry=true;
    }catch{/* 受限 WebView 使用页内按钮返回 */}
  }
  w.addEventListener('popstate',e=>{
    if(e.state?.fieldOrigin){
      journeyEntry=false;returnPending=false;
      if(returnTo&&available())goBack();
      else history.replaceState(null,'',location.pathname+'?view='+screen());
    }else if(e.state?.fieldVisit){
      history.replaceState(null,'',location.pathname+'?view='+screen());
    }
  });
  const back=bar(document.body);back.id='trialBack';back.hidden=true;
  button(back,'返回试验',goBack,true);
  const backText=add(back,'span');
  function refreshBack(){
    const active=['calc','chem'].includes(screen())&&available();
    back.hidden=!active;document.body.classList.toggle('trial-journey',active);
    if(active)backText.textContent=summary()+' · 用料 '+(field().materials?.length||0);
  }
  function goBack(){
    if(!available()||!returnTo){returnTo=null;refreshBack();return;}
    if(journeyEntry){
      if(returnPending)return;
      returnPending=true;
      history.back();
      // 某些嵌入式浏览器不响应历史后退。
      setTimeout(()=>{
        if(!returnPending)return;
        journeyEntry=false;returnPending=false;
        if(returnTo&&available())goBack();
      },650);
      return;
    }
    const dest=returnTo;
    if(!persist())alert('保存失败，输入仍保留在页面。请检查本机存储或工程版本。');
    returnTo=null;
    $('sideNav').querySelector('[data-key=experiment]').click();
    draw();refreshBack();
    requestAnimationFrame(()=>{
      if(dest.space!==workspace()||screen()!=='experiment')return;
      if(dest.fromForm)focus();else scrollTo(0,dest.y);
    });
  }
  function viewChanged(){
    const view=screen();
    if(priorView==='experiment'&&['calc','chem'].includes(view)){
      returnTo={space:workspace(),task:task(),y:sourceY,fromForm:sourceY<sourceEnd};
      depart();
      persist();
    }else if(!['calc','chem'].includes(view))returnTo=null;
    priorView=view;refreshBack();checkpoint();
    if(view==='experiment'){draw();requestAnimationFrame(()=>{if(screen()==='experiment')sourceY=scrollY;});}
    if(view==='dashboard')resumeCard();
  }
  let sourceEnd=Infinity;
  function position(){
    if(screen()!=='experiment')return;
    sourceY=scrollY;sourceEnd=form.getBoundingClientRect().bottom+scrollY;
  }
  w.addEventListener('scroll',position,{passive:true});
  document.addEventListener('click',position,true);
  new MutationObserver(viewChanged).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  new MutationObserver(()=>{if(screen()==='dashboard')resumeCard();}).observe($('view-dashboard'),{childList:true});
  // 仅使用本次通过校验的数值。与页面显示分离，避免格式化损失精度。
  function result(calc,v,data){
    if(!data.trialValues)return;
    const box=add($('calcResult'),'div',null,'trial-result');
    const flow=calc.id==='pump',film=calc.id==='coat',basis=signature();
    const measure=w.MaterialTools.snapshot().mixNote;
    const origin=measure?.materialKey?' '+measure.names+' · '+measure.info:'';
    const note=flow?'仅带入净涂布流量，已扣除回流余量。':film?'仅取湿膜厚度，净流量按试验幅宽和线速重算。':'仅支持连续涂布，涂长比须为 100%。';
    info(box,note+origin);
    const row=bar(box);
    button(row,'读取试验工况',()=>{
      if(!available()||!returnTo)return;
      const u=values(),links=film?{wet:u.Wet}:{width:flow?u.Width:u.Width/1000,speed:u.Speed};
      if(calc.id==='slotwetpump')links.wet=u.Wet;
      if(film&&v.mode!=='toM')return alert('请先选择「已知湿膜求干涂布量」。');
      const known=Object.entries(links).filter(([,n])=>valid(n));
      if(!known.length)return alert('请先在试验中填写适用的工况。');
      const preview=known.map(([k,n])=>{
        const f=calc.fields.find(x=>x.k===k);
        return f.label+' '+f.unit+'　'+fmt(v[k])+' → '+fmt(n);
      });
      if(!confirm(['读取本次试验条件？其他参数保留，请核实工具算例和单位。',...preview].join('\n')))return;
      for(const [k,n] of known)$('calcField-'+k).value=fmt(n);
      $('calcField-'+known[0][0]).dispatchEvent(new Event('input',{bubbles:true}));
    });
    const apply=button(row,'核对并带回试验',()=>{
      if(!available()||!returnTo||P.changing()||!box.isConnected)return;
      try{
        if(basis!==signature())throw Error('全局条件已变化，请重新核算。');
        if(T.capture().plan)throw Error('已关联路线，请返回试验先解除关联。');
        if(calc.fields.some(f=>{
          const el=$('calcField-'+f.k);
          return !el||!Object.is(v[f.k],['text','select'].includes(f.type)?el.value:el.valueAsNumber);
        }))throw Error('工具输入已变化，请重新计算。');
        if(origin&&!field().materials?.some(x=>w.MaterialTrace.key(x)===measure.materialKey&&
          w.MaterialTrace.supply(x).some(t=>t.tool===calc.id&&t.values.solid===v.solid&&t.values.rho===v.rho)))
          throw Error('本次试验的用料或实测记录已变化，请从用料重新带入。');
        const proposed={...values(),...data.trialValues};
        if(film)proposed.Flow=proposed.Width*proposed.Speed*proposed.Wet/1000;
        if(!keys.every(k=>valid(proposed[k])))throw Error('请先填写试验幅宽和线速，核对计算参数。');
        if(!T.prefill(proposed,T.example()||field().demo||w.ProcessLink.shared().trialDemo,true,
          calc.name,{same:true,calculation:{name:calc.name,tool:calc.id,time:M.now(),note:(note+origin).slice(0,300),...(origin?{materialKey:measure.materialKey}:{}),output:{...proposed},
            inputs:calc.fields.map(f=>[f.label,v[f.k],f.unit].filter(x=>x!=null).join(' '))},note:note+origin+' 请核对工具默认值与现场是否一致。'}))return;
        goBack();
      }catch(e){alert(e.message);}
    },true);
    apply.disabled=calc.id==='slotwetpump'&&v.coverage!==100;
  }
  // 原生端可先委托批次详情返回，再处理其他弹窗与现场跨页返回。
  function handleBack(){
    if(w.AccessGate?.unlocked===false)return true;
    if(w.Desk?.closeMenu?.()||w.BatchBook?.handleBack())return true;
    if(document.querySelector('dialog[open]'))return false;
    if(!available()||!returnTo)return false;
    goBack();return true;
  }
  const keyboardHeight=()=>{
    const vv=w.visualViewport;
    const shift=vv&&vv.scale===1&&form.contains(document.activeElement)?Math.max(0,innerHeight-vv.height-vv.offsetTop):0;
    form.style.setProperty('--trial-ime',Math.round(shift)+'px');
  };
  for(const event of ['resize','scroll'])w.visualViewport?.addEventListener(event,keyboardHeight);
  form.addEventListener('focusout',()=>requestAnimationFrame(keyboardHeight));
  form.addEventListener('focusin',e=>{
    keyboardHeight();
    if(e.target.matches('input,textarea,select'))setTimeout(()=>{
      if(document.activeElement!==e.target)return;
      const r=e.target.getBoundingClientRect();
      if(r.bottom>saveRow.getBoundingClientRect().top-6||r.top<badge.getBoundingClientRect().bottom)
        e.target.scrollIntoView({block:'center',behavior:'instant'});
    },240);
  });
  toggle.addEventListener('click',draw);
  const init=standalone(workspace());
  if(init&&!meaningful(T.capture())&&!T.capture().plan){
    tabSaved=true;T.restore(init);exp('Message').textContent='已恢复本标签页的独立草稿，请核对工况。';
  }
  draw();
  queueMicrotask(async()=>{await recover();viewChanged();});
  return {materialReview,calculation,available,focus,status,remember,ensureDraft,standalone,changed,restored,committed,approve,next,replace,attach,inspect,result,stale,handleBack};
})();
