// 统一材料、配方、计算、试验、质量与报告的来源版本追溯。旧工程缺字段时按未记录处理，不改写原存档结构。
window.LineageTracker=(()=>{
  'use strict';
  const w=window,STORE='coating.lineage.v17.',REVIEW='coating.lineage.review.v17.';
  const now=()=>new Date().toISOString();
  const text=x=>String(x??'').trim();
  function hash(value){
    const s=typeof value==='string'?value:JSON.stringify(value);
    let h=2166136261;
    for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}
    return ('00000000'+(h>>>0).toString(16)).slice(-8);
  }
  function scope(){return w.Projects?.scope?.()||'draft';}
  function liveDoc(){return w.Projects?.data?.()||null;}
  function space(){
    try{return w.Projects?.live?.()?null:null;}catch{return null;}
  }
  const storage=()=>w.localStorage||globalThis.localStorage;
  function load(id=scope()){
    try{return JSON.parse(storage().getItem(STORE+id)||'null')||empty(id);}catch{return empty(id);}
  }
  function empty(id){return {projectId:id,entities:[],fingerprints:{},stale:[],updatedAt:now()};}
  function save(state){
    state.updatedAt=now();
    try{storage().setItem(STORE+state.projectId,JSON.stringify(state));}catch{}
    return state;
  }
  function stamp( partial ){
    const updatedAt=partial.updatedAt||now();
    const contentHash=partial.contentHash||hash([partial.entityType,partial.entityId,partial.version,partial.sourceId,partial.payload||'']);
    return {
      entityType:partial.entityType,entityId:String(partial.entityId),version:partial.version||1,
      sourceType:partial.sourceType||'',sourceId:partial.sourceId==null?'':String(partial.sourceId),
      sourceLabel:partial.sourceLabel||'',sourceVersion:partial.sourceVersion||'',
      updatedAt,contentHash
    };
  }
  function upsert(state,meta){
    const i=state.entities.findIndex(x=>x.entityType===meta.entityType&&x.entityId===meta.entityId);
    if(i>=0){
      const prev=state.entities[i];
      if(prev.contentHash!==meta.contentHash)meta.version=(Number(prev.version)||1)+1;
      else meta.version=prev.version;
      state.entities[i]=meta;
    }else state.entities.push(meta);
    return meta;
  }
  function currentMaterial(){
    const g=w.ProcessLink?.shared?.()||{};
    const refs=w.MaterialTools?.snapshot?.()||{};
    const payload={solid:g.solid,rho:g.rho,dryRho:g.dryRho,mix:g.mix||[],refs};
    return stamp({entityType:'material',entityId:'current',version:1,sourceType:'library',sourceId:g.origin||'shared',
      sourceLabel:g.origin||'当前材料与工况快照',sourceVersion:w.APP_VERSION?.v,payload,contentHash:hash(payload)});
  }
  function currentFormula(){
    const g=w.ProcessLink?.shared?.()||{};
    const versions=liveDoc()?.state?.versions||[];
    const found=versions.find(v=>v.id===g.formulaId);
    const payload={formulaId:g.formulaId||null,recipeKey:g.recipeKey||'',recipe:found?.recipe||null};
    return stamp({entityType:'formula',entityId:g.formulaId?'F'+g.formulaId:'unbound',version:found?versions.filter(v=>v.id<=found.id).length:1,
      sourceType:found?'formula':'condition',sourceId:g.formulaId||'',sourceLabel:found?('配方#'+found.id):'未绑定配方',
      sourceVersion:found?('v'+found.id):'',payload,contentHash:hash(payload)});
  }
  function collectDownstream(state){
    const doc=liveDoc(),g=w.ProcessLink?.shared?.()||{},items=[];
    const tools=doc?.state?.tools;
    if(tools instanceof Map){
      for(const [calcId,draft] of tools){
        items.push(stamp({entityType:'calc',entityId:calcId,sourceType:g.formulaId?'formula':'material',
          sourceId:g.formulaId||'current',sourceLabel:g.formulaId?('配方#'+g.formulaId):'材料快照',
          sourceVersion:g.recipeKey||'',payload:draft?.values||{},contentHash:hash(draft?.values||{})}));
      }
    }
    try{
      const ls=storage();
      for(let i=0;i<ls.length;i++){
        const k=ls.key(i);
        if(!k||!k.startsWith('coating.batch.v17.'+scope()+'.'))continue;
        const batch=JSON.parse(ls.getItem(k)||'null');
        if(!batch)continue;
        items.push(stamp({entityType:'batch',entityId:batch.calcId,sourceType:g.formulaId?'formula':'material',
          sourceId:g.formulaId||'current',sourceLabel:'Excel 批量 · '+batch.calcId,sourceVersion:batch.version||'',
          payload:{n:batch.groups?.length,time:batch.savedAt},contentHash:hash(batch.groups||[])}));
      }
    }catch{}
    for(const t of doc?.trials||[]){
      items.push(stamp({entityType:'trial',entityId:t.uid||t.batch,sourceType:t.formulaId?'formula':'trial',
        sourceId:t.formulaId||'',sourceLabel:t.formulaId?('配方#'+t.formulaId):'试验记录',
        sourceVersion:t.recipeKey||'',payload:{batch:t.batch,speed:t.speed,wet:t.wet},contentHash:hash([t.recipeKey,t.formulaId,t.speed,t.wet,t.flow])}));
    }
    const batches=doc?.state?.batches||[];
    for(const b of batches){
      items.push(stamp({entityType:'quality',entityId:b.id,sourceType:'quality',sourceId:b.sampleId||b.id,
        sourceLabel:'质量批次 '+b.id,sourceVersion:String(b.edition||1),payload:b.input||{},contentHash:hash(b.input||{})}));
    }
    items.push(stamp({entityType:'report',entityId:scope(),sourceType:'project',sourceId:scope(),
      sourceLabel:'工程报告',sourceVersion:String(doc?.meta?.rev||0),payload:{rev:doc?.meta?.rev},contentHash:hash([doc?.meta?.rev,g.recipeKey,g.formulaId])}));
    for(const meta of items)upsert(state,meta);
    return items;
  }
  function scan(reason){
    const id=scope(),state=load(id);
    const material=currentMaterial(),formula=currentFormula();
    const prevM=state.fingerprints.material,prevF=state.fingerprints.formula;
    upsert(state,material);upsert(state,formula);
    collectDownstream(state);
    const changed=[];
    if(prevM&&prevM!==material.contentHash)changed.push({kind:'material',from:prevM,to:material.contentHash,label:material.sourceLabel});
    if(prevF&&prevF!==formula.contentHash)changed.push({kind:'formula',from:prevF,to:formula.contentHash,label:formula.sourceLabel});
    state.fingerprints.material=material.contentHash;
    state.fingerprints.formula=formula.contentHash;
    if(changed.length){
      const reviewed=loadReview(id);
      for(const item of state.entities){
        if(!['calc','batch','trial','quality'].includes(item.entityType))continue;
        const key=item.entityType+':'+item.entityId;
        if(reviewed[key]&&reviewed[key]===material.contentHash+'|'+formula.contentHash)continue;
        const hit=changed[0];
        if(!state.stale.some(s=>s.key===key&&s.to===hit.to))
          state.stale.push({key,entityType:item.entityType,entityId:item.entityId,reason:reason||('上游'+ (hit.kind==='material'?'材料':'配方') +'已变更'),
            from:hit.from,to:hit.to,label:hit.label,at:now()});
      }
    }
    save(state);
    paint();
    return state;
  }
  function loadReview(id=scope()){
    try{return JSON.parse(storage().getItem(REVIEW+id)||'{}');}catch{return {};}
  }
  function confirmReview(entityType,entityId){
    const id=scope(),state=load(id),reviewed=loadReview(id);
    const key=entityType+':'+entityId;
    reviewed[key]=(state.fingerprints.material||'')+'|'+(state.fingerprints.formula||'');
    try{storage().setItem(REVIEW+id,JSON.stringify(reviewed));}catch{}
    state.stale=state.stale.filter(s=>s.key!==key);
    save(state);paint();
  }
  function staleOf(entityType,entityId){
    return load().stale.find(s=>s.entityType===entityType&&String(s.entityId)===String(entityId));
  }
  function recordCalc(calcId,batch){
    const state=load();
    const g=w.ProcessLink?.shared?.()||{};
    upsert(state,stamp({entityType:batch?'batch':'calc',entityId:calcId,sourceType:g.formulaId?'formula':'material',
      sourceId:g.formulaId||'current',sourceLabel:g.formulaId?('源自 配方#'+g.formulaId):'源自 当前材料快照',
      sourceVersion:g.recipeKey||currentMaterial().contentHash,payload:batch||{},contentHash:hash(batch||calcId)}));
    state.stale=state.stale.filter(s=>!(s.entityId===calcId&&(s.entityType==='calc'||s.entityType==='batch')));
    save(state);paint();
  }
  function badgeText(meta){
    if(!meta)return '';
    const src=meta.sourceLabel?(' · 源自 '+meta.sourceLabel+(meta.sourceVersion?' '+meta.sourceVersion:'')):'';
    return 'v'+meta.version+src;
  }
  function chain(entityType,entityId){
    const state=load();
    const current=state.entities.find(x=>x.entityType===entityType&&String(x.entityId)===String(entityId));
    const ups=state.entities.filter(x=>['material','formula'].includes(x.entityType));
    const downs=state.entities.filter(x=>current&&x.sourceId&&x.sourceId===current.entityId);
    return {upstream:ups,current,downstream:downs};
  }
  function completeness(){
    const doc=liveDoc(),g=w.ProcessLink?.shared?.()||{},state=scan('导出前核查');
    const items=[];
    const add=(id,ok,title,view,hint)=>items.push({id,ok,title,view,hint});
    add('meta',!!(doc?.meta?.name&&doc?.meta?.context), '工程基本信息与工况参数', 'projects', '请补全工程名称与产品条件');
    add('condition',['width','speed','solid','rho'].every(k=>g[k]!=null&&g[k]!==''), '工况参数完整', 'dashboard', '请补齐涂宽、线速、固含和密度');
    add('material',!!state.fingerprints.material, '材料来源版本齐备', 'chem', '请确认材料快照');
    add('formula',!!(g.formulaId||g.recipeKey), '配方来源版本齐备', 'compare', '请绑定配方版本');
    const stale=state.stale.filter(s=>['calc','batch'].includes(s.entityType));
    add('calc',!stale.length, '核心计算结果为最新', 'calc', stale.length?('有 '+stale.length+' 条过期结果待复算'):'');
    add('trial',!!(doc?.trials||[]).length, '试验记录齐全', 'evaluate', '请补充试验记录');
    const quality=(doc?.state?.batches||[]).length||[...(doc?.state?.runs||new Map()).values?.()||[]].some(r=>r.samples);
    add('quality',!!quality || !(doc?.trials||[]).length, '质量检验记录', 'quality', '请补充质量分析');
    return {ok:items.every(x=>x.ok),items,stale:state.stale};
  }
  function jump(view,highlight){
    if(view==='calc')w.ProcessLink?.go?.(w.Projects?.data?.()?.state?.selectedTool||'pump');
    else w.AnalysisDesk?.render?.(view);
    if(highlight){
      setTimeout(()=>{
        const el=document.querySelector(highlight)||document.querySelector('#view-'+view);
        el?.scrollIntoView({block:'center'});
        el?.classList.add('lineage-focus');
        setTimeout(()=>el?.classList.remove('lineage-focus'),2400);
      },80);
    }
  }
  function panel(host){
    const box=document.createElement('section');
    box.className='lineage-check ax-card';box.id='lineageCheck';
    const report=completeness();
    const h=document.createElement('h3');h.textContent='关联数据完整性核查';box.append(h);
    const list=document.createElement('ul');
    for(const item of report.items){
      const li=document.createElement('li');
      li.className=item.ok?'ok':'missing';
      li.textContent=(item.ok?'已齐备 · ':'缺失或过期 · ')+item.title+(item.hint?' · '+item.hint:'');
      if(!item.ok){
        const b=document.createElement('button');b.type='button';b.textContent=item.id==='calc'?'去复算':'直达补录';
        b.onclick=()=>jump(item.view,item.id==='calc'?'#calcForm':'#view-'+item.view);
        li.append(b);
      }
      list.append(li);
    }
    box.append(list);
    host.prepend(box);
    return report;
  }
  function guardExport(next){
    const report=completeness();
    if(report.ok)return next();
    const host=document.querySelector('#view-analysis')||document.body;
    panel(host);
    const go=confirm('关联数据仍有缺失或过期项。选择“确定”将带提示继续导出，选择“取消”可先补录或复算。');
    if(go)return next();
  }
  function decorate(root){
    if(typeof document==='undefined')return;
    root=root||document;
    const state=load();
    const material=state.entities.find(x=>x.entityType==='material');
    const formula=state.entities.find(x=>x.entityType==='formula');
    const calcHead=document.querySelector('#calcTitle');
    if(calcHead&&!calcHead.parentNode.querySelector('.lineage-badge')){
      const b=document.createElement('button');b.type='button';b.className='lineage-badge';
      const calcId=document.body.dataset.view==='calc'?(w.CALCS.find(c=>c.name===calcHead.textContent)?.id||''):'';
      const stale=staleOf('calc',calcId)||staleOf('batch',calcId);
      b.textContent=badgeText(formula||material)||'来源 · 版本';
      if(stale){b.classList.add('stale');b.textContent='上游已变更 · 建议复算/复核';}
      b.onclick=()=>showChain(calcId?'calc':'formula',calcId||formula?.entityId);
      calcHead.parentNode.append(b);
    }
    for(const card of root.querySelectorAll('.mat-item')){
      if(card.querySelector('.lineage-badge'))continue;
      const b=document.createElement('button');b.type='button';b.className='lineage-badge';
      b.textContent=badgeText(material)||'来源 · 版本';
      b.onclick=()=>showChain('material','current');
      card.append(b);
    }
    for(const card of root.querySelectorAll('.ax-card')){
      if(card.querySelector('.lineage-badge')||card.id==='lineageCheck')continue;
      const title=card.querySelector('h3')?.textContent||'';
      if(!/配方|试验|质量|报告|工程/.test(title))continue;
      const b=document.createElement('button');b.type='button';b.className='lineage-badge';
      const stale=state.stale[0];
      b.textContent=stale?'上游已变更 · 建议复算/复核':(badgeText(formula)||'来源 · 版本');
      if(stale)b.classList.add('stale');
      b.onclick=()=>showChain('formula',formula?.entityId);
      card.querySelector('h3')?.after(b);
    }
    for(const s of state.stale){
      const mark=document.createElement('div');
      mark.className='lineage-stale';
      mark.dataset.lineageStale=s.key;
      if(document.querySelector('[data-lineage-stale="'+s.key+'"]'))continue;
      mark.textContent='上游已变更 · 建议复算/复核 · 旧指纹 '+s.from+' → 当前 '+s.to;
      const go=document.createElement('button');go.type='button';go.textContent=s.entityType==='trial'||s.entityType==='quality'?'确认已复核':'一键跳转复算';
      go.onclick=()=>{
        if(s.entityType==='calc'||s.entityType==='batch'){w.ProcessLink?.go?.(s.entityId);confirmReview(s.entityType,s.entityId);}
        else confirmReview(s.entityType,s.entityId);
      };
      mark.append(go);
      (document.querySelector('#view-'+(document.body.dataset.view||'calc'))||document.body).prepend(mark);
    }
  }
  function showChain(entityType,entityId){
    const info=chain(entityType,entityId);
    const lines=['追溯链'];
    for(const u of info.upstream)lines.push('上游 · '+u.entityType+' '+badgeText(u));
    if(info.current)lines.push('当前 · '+info.current.entityType+' '+badgeText(info.current));
    for(const d of info.downstream)lines.push('下游 · '+d.entityType+' '+d.entityId);
    let box=document.getElementById('lineageChain');
    if(!box){box=document.createElement('dialog');box.id='lineageChain';document.body.append(box);}
    box.replaceChildren();
    const p=document.createElement('p');p.textContent=lines.join(' ｜ ');
    const close=document.createElement('button');close.type='button';close.textContent='关闭';close.onclick=()=>box.close();
    box.append(p,close);box.showModal();
  }
  function paint(){
    if(typeof document==='undefined')return;
    document.querySelectorAll('.lineage-badge,.lineage-stale').forEach(n=>n.remove());
    decorate();
  }
  function recordCalcSnapshot(calcId){recordCalc(calcId,null);}
  let booted=false;
  function boot(){
    if(booted)return;booted=true;
    scan('启动');
    document.addEventListener('global-updated',()=>scan('工况或配方已更新'));
    const wrap=()=>{
      if(!w.FieldPDF||w.FieldPDF.__lineage)return;
      const open=w.FieldPDF.open.bind(w.FieldPDF);
      w.FieldPDF.open=function(){return guardExport(open);};
      w.FieldPDF.__lineage=true;
    };
    wrap();setTimeout(wrap,500);
    const desc=Object.getOwnPropertyDescriptor(w,'AnalysisDesk');
    setInterval(()=>{if(document.body.dataset.view&&document.body.dataset.view!=='kb')decorate();},1200);
  }
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
  }
  return {stamp,hash,scan,recordCalc,recordCalcSnapshot,confirmReview,staleOf,completeness,guardExport,panel,decorate,chain,badgeText,load,boot,
    bumpFormula(next){scan('配方参数变化');return next;},
    bumpMaterial(next){scan('材料变化');return next;}};
})();
