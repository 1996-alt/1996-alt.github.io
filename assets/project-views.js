// 工程项目在用户主动创建后才写入本机。项目编号不进入网址。
window.createProjects=function(ui){
  'use strict';
  const w=window,M=w.ProjectModel,P=w.ProcessLink,C=w.CoatingFlow,E=w.Engineering;
  const {add,txt,err,bar,button,go,panel,input,grid,controls,values,stats,table,fmt,space,run,context,render,metrics,api}=ui;
  const at=k=>document.getElementById(k);
  const date=v=>new Date(v).toLocaleString('zh-CN',{hour12:false});
  const key=id=>M.prefix+id;
  let current=null,timer,dirty=false,failure='',busy=false,notice='';
  let metadata=null;
  const live=()=>current?.meta;
  function pendingMeta(){
    if(!metadata)return live();
    const name=metadata.name.trim();
    if(!name)throw Error('项目名称不能为空，请返回工程项目填写名称。');
    return {...live(),name,line:metadata.line.trim(),stage:metadata.stage,owner:metadata.owner.trim(),goal:metadata.goal.trim(),due:metadata.due};
  }
  const Q=w.createLifecycle(ui,{checklist,live:()=>live(),save:()=>save(true),mark:()=>mark(),
    trials:()=>current?.trials||[],openDesign:(s,x,id)=>openDesign(s,x,id),sourceIssue:(...args)=>sourceIssue(...args)});
  const scope=()=>live()?.id||'';
  const heading=m=>m.name+' · '+m.id.slice(0,8);
  const stageName=m=>m.stage+(m.line?' · '+m.line:'');
  const counts=c=>'配方 '+c.versions+' 版 · 已核 '+c.done+'/'+c.total+' · 剩余试验 '+c.left+' · 待处理异常 '+c.open+(c.lotDue?' · 批次跟进 '+c.lotDue:'')+(c.proofDue?' · 待补证据 '+c.proofDue:'')+(c.stale?' · 待重算 '+c.stale:'');
  const attachment=()=>scope()?w.AttachmentStore?.status(scope()):null;
  const saving=()=>!!attachment()?.pending;
  function status(){
    w.FieldSession?.status();
    if(!current)return;
    const writing=saving(),waiting=attachment()?.staged;
    for(const el of document.querySelectorAll('[data-project-heading]'))el.textContent=heading(live());
    for(const el of document.querySelectorAll('[data-project-title]'))el.textContent='当前项目 · '+heading(live());
    for(const el of document.querySelectorAll('[data-project-card]')){
      if(el.dataset.projectCard!==scope())continue;
      el.querySelector('h3').textContent=heading(live());
      el.querySelector('.pj-tag').textContent=stageName(live());
      const badge=el.querySelector('[data-project-counts]');
      if(badge&&live().counts)badge.textContent=counts(live().counts);
    }
    w.Desk.status(failure?'保存失败':writing?'正在保存':dirty||waiting?'项目待存':'项目已存',!!failure||dirty||writing||waiting);
    at('dataStatus').title=heading(live())+' · '+(failure||date(live().updated));
    for(const el of document.querySelectorAll('[data-project-discard]'))el.hidden=!failure;
    for(const el of document.querySelectorAll('[data-project-merge]'))el.hidden=!waiting;
    for(const el of document.querySelectorAll('[data-project-status]')){
      el.textContent=failure||(writing?'正在保存工程和附件…':dirty?'正在暂存…':waiting?'工作副本待合并':'本机已存 · 第 '+live().rev+' 版 · '+date(live().updated));
      el.classList.toggle('ax-error',!!failure);
    }
  }
  function state(){
    const s=space();M.retain(s);
    s.g=P.shared();s.selection=P.selection();s.flow=C.stash();s.tools=api().captureTools();s.selectedTool=api().tool();
    if(current){
      s.slot=w.SlotUI?.capture();
      s.conversion=w.R1Project?.capture();
      s.twin=w.TwinProject?.capture();
      s.trialDraft=w.TrialStudio?.capture();
      s.routeDraft=w.RouteStudio?.capture();
    }
    return s;
  }
  function projectCounts(doc,p=M.progress(doc.state,doc.trials,undefined,doc)){
    return {proofDue:p.proofDue,due:p.due,lotDue:p.lotDue,stale:p.stale,actions:p.actions,open:p.pending,left:p.points-p.done+p.remaining,
      done:p.done,total:p.points,versions:doc.state.versions?.length||0,summaryVersion:1680};
  }
  function write(doc){
    const {meta}=doc;
    const store=w.AttachmentStore,base=localStorage.getItem(key(meta.id));
    const before=store?.pendingMeta(meta.id)||JSON.parse(base)?.meta;
    if(!before?meta.rev!==0:before.rev!==meta.rev)
      throw Error('其他窗口已修改或移除此项目。请先导出当前副本，避免覆盖。');
    if(M.locked(before))throw Error('归档或中止的项目仅供查看。');
    const next={...meta,rev:meta.rev+1,updated:M.now(),events:[...(meta.events||[])]};
    if(!before||before.stage!==next.stage||before.name!==next.name||before.owner!==next.owner||before.line!==next.line||before.due!==next.due||before.goal!==next.goal){
      const action=!before?'建立项目':before.stage!==next.stage?before.stage+' → '+next.stage:'更新项目信息';
      next.events.push({time:next.updated,action,stage:next.stage,owner:next.owner,line:next.line,due:next.due,name:next.name,reason:next.endReason});
    }
    next.counts=projectCounts(doc);
    M.validateMeta(next);
    let raw=M.encode({...doc,meta:next});
    if(store&&(store.photos(doc).length||store.pendingMeta(meta.id)||base&&store.photos(JSON.parse(base)).length)){
      raw=store.portable(raw);
      // 同步检查工作区是否可写，附件落盘后才切换工程索引，主工程不接收内嵌图。
      if(base)try{localStorage.setItem(key(meta.id),base);}
      catch{throw Error('本机空间不足或禁止存储，请立即导出当前项目。');}
      const writing=store.persist(next.id,raw,{base});
      writing.catch(e=>{
        if(scope()===next.id&&live().rev===next.rev){
          failure=store.status(next.id).error||e.message;dirty=true;status();
        }
      });
      w.ProjectStore.sync(raw,next.id,false,writing);
    }else{
      try{localStorage.setItem(key(meta.id),raw);}
      catch{throw Error('本机空间不足或禁止存储，请立即导出当前项目。');}
      w.ProjectStore.sync(raw,next.id);
    }
    doc.meta=next;
  }
  async function loadDoc(id,old){
    if(old){
      const doc=M.decode(localStorage.getItem(old+id));
      if(doc.meta.id!==id)throw Error('旧项目编号不匹配。');
      return doc;
    }
    await w.AttachmentStore?.ready?.();
    const raw=w.AttachmentStore?await w.AttachmentStore.hydrate(id):localStorage.getItem(key(id));
    const doc=M.decode(raw);if(doc.meta.id!==id)throw Error('项目编号不匹配。');
    return doc;
  }
  function save(force=false){
    clearTimeout(timer);
    if(busy)return false;
    if(!current||(!force&&!dirty))return true;
    try{
      const meta={...pendingMeta()},store=w.AttachmentStore;
      if(store?.status(meta.id).staged)throw Error('附件有待合并的工作副本，请先完成合并或放弃。');
      if(store?.status(meta.id).error&&!store.status(meta.id).pending&&store.canRetry(meta.id))
        meta.rev=JSON.parse(localStorage.getItem(key(meta.id)))?.meta.rev||0;
      const doc={...current,meta,state:state()};
      write(doc);Object.assign(current,doc);metadata=null;dirty=false;failure='';status();w.FieldSession?.remember();return true;
    }catch(e){dirty=true;failure=e.message;status();return false;}
  }
  // save() 只提交写入请求。切换、归档、升级与正式导出必须等待索引和附件一起落盘。
  const stale=()=>Error('工程或版本已变化，请核对后重试。');
  function verifySaved(snapshot){
    if(current!==snapshot.doc||busy||w.AccessGate?.unlocked===false)throw stale();
    if(!current)return;
    const a=attachment();
    if(failure||a?.error)throw Error(failure||a.error);
    if(dirty||a?.pending||a?.staged||live().rev!==snapshot.rev)throw stale();
    const raw=localStorage.getItem(key(snapshot.id));
    if(!raw||raw!==snapshot.raw)throw stale();
  }
  async function ensureSaved({force=false,verifyFiles=false}={}){
    if(busy)throw stale();
    if(!current)return {doc:null};
    if(failure&&!force)throw Error(failure+' 请先保存项目或加密导出副本。');
    if(!save(force))throw Error(failure||'工程正在保存，请稍后重试。');
    const doc=current,{id,rev}=live();
    if(saving())await w.AttachmentStore.flush();
    const raw=localStorage.getItem(key(id)),snapshot={doc,id,rev,raw};
    verifySaved(snapshot);
    const m=JSON.parse(raw).meta;
    if(m.id!==id||m.rev!==rev||m.updated!==doc.meta.updated)throw stale();
    if(verifyFiles&&w.AttachmentStore?.needsHydration(raw)){
      const stored=await w.AttachmentStore.decodeStored(raw,id);
      const items=w.AttachmentStore.photos(stored),livePhotos=w.AttachmentStore.photos(doc);
      if(items.length!==livePhotos.length||items.some((p,i)=>p.id!==livePhotos[i].id||p.jpeg!==livePhotos[i].jpeg))throw stale();
      verifySaved(snapshot);
    }
    return snapshot;
  }
  // 单次规格核对和整改共用同一确认点。只有本次写入确实失败，才撤销本次判定或日志。
  let recording=false;
  async function commitQuality(undo){
    if(recording||busy||w.AccessGate?.unlocked===false){
      undo();throw Error('请等待当前工程操作完成后再试。');
    }
    if(!current)return;
    const doc=current;
    recording=true;
    try{
      if(!save(true)){
        undo();throw Error(failure||'本次记录未写入，请重试。');
      }
      const rev=live().rev;
      if(saving())await w.AttachmentStore.flush();
      if(current!==doc||live().rev!==rev)throw stale();
      const error=attachment()?.error;
      if(error){
        undo();live().counts=projectCounts(doc);status();
        throw Error('本次记录未存档，请核对后重试。'+error);
      }
      await written(doc);
    }finally{recording=false;}
  }
  async function written(doc){
    const {id,rev}=doc.meta;
    if(w.AttachmentStore?.status(id).pending)await w.AttachmentStore.flush();
    const a=w.AttachmentStore?.status(id);
    if(a?.error)throw Error(a.error);
    const m=JSON.parse(localStorage.getItem(key(id)))?.meta;
    if(a?.pending||a?.staged||m?.id!==id||m.rev!==rev||m.updated!==doc.meta.updated)throw stale();
  }
  function mark(){
    if(!current||busy)return;
    dirty=true;clearTimeout(timer);timer=setTimeout(()=>save(),450);status();
  }
  function savePart(k,v){
    const old=current[k];current[k]=v;
    if(!save(true)){current[k]=old;throw Error(failure);}
  }
  function list(){
    const items=[];
    if(current&&!localStorage.getItem(key(scope()))&&w.AttachmentStore?.pendingMeta(scope())){
      items.push({...live(),counts:projectCounts({...current,state:space()}),old:null});
    }
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const old=k?.startsWith(M.legacy)?M.legacy:k?.startsWith(M.previous)&&!k.startsWith(M.prefix)?M.previous:null;
      if(!old&&!k?.startsWith(M.prefix))continue;
      try{
        const m=!old&&w.AttachmentStore?.pendingMeta(k.slice(M.prefix.length))||JSON.parse(localStorage.getItem(k)).meta;
        M.validateMeta(m);
        if(k!==(old||M.prefix)+m.id)throw Error();
        if(!old&&current&&m.id===scope()&&m.rev===live().rev){
          // 用户可能在 450 ms 自动保存完成前切换到项目列表。
          m.counts=projectCounts({...current,state:space()});
        }else if(!old&&!M.locked(m)&&m.counts?.summaryVersion!==1680){
          // 首次打开旧工程前也可筛出新增的待重算状态，不回写原存档。
          try{
            const doc=M.decode(localStorage.getItem(k)),p=M.progress(doc.state,doc.trials,undefined,doc);
            m.counts=projectCounts(doc,p);
          }catch{}
        }
        items.push({...m,old});
      }catch{items.push({error:true,id:k.slice(M.prefix.length)});}
    }
    return items.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
  }
  function activate(doc,c){
    busy=true;
    try{
      if(M.locked(doc?.meta))throw Error('请从项目列表查看归档。');
      current=doc;metadata=null;dirty=false;failure='';
      w.Desk.setContext(doc?doc.meta.context:c||context());
      if(doc)ui.install(doc.meta.id,doc.state);
      document.dispatchEvent(new Event('desk-context'));
      w.Desk.reflect();status();
    }finally{busy=false;}
  }
  async function migrate(m){
    const doc=await loadDoc(m.id,m.old);
    if(!confirm('将旧工程复制到当前工作区（V16.4.4 数据格式）？原件将保留，已归档工程需从列表查看。'))return;
    const snapshot=await ensureSaved();
    doc.meta={...doc.meta,id:M.id(),name:m.name.slice(0,40)+' · V16.4.4',rev:0,originId:m.id};
    write(doc);await written(doc);verifySaved(snapshot);
    if(M.locked(doc.meta)){notice='旧归档已复制，使用「查看归档」查阅。';render('projects');return;}
    activate(doc);go('dashboard');
  }
  async function open(id){
    if(id===scope()){go('dashboard');return;}
    const snapshot=await ensureSaved();
    const raw=localStorage.getItem(key(id)),store=w.AttachmentStore;
    const needs=store&&(store.pendingMeta(id)||store.photos(JSON.parse(raw)).length);
    const doc=M.decode(needs?await store.fork(id):raw);
    if(doc.meta.id!==id)throw Error('项目编号不匹配。');
    verifySaved(snapshot);
    if(!store?.status(id).staged)await written(doc);
    verifySaved(snapshot);activate(doc);
    go(store?.status(id).staged?'projects':'dashboard');
  }
  async function begin(name,line,stage,copy,initial){
    if(M.locked({stage}))throw Error("不能以归档状态建项。");
    if(!name.trim())throw Error('请填写项目名称或代号。');
    const snapshot=await ensureSaved();verifySaved(snapshot);
    const meta={id:M.id(),name:name.trim(),line:line.trim(),stage,created:M.now(),context:context(),rev:0};
    const s=copy?state():{next:1,plans:[],runs:new Map(),tools:new Map(),g:initial||{basis:'film'}};
    // 不把未归属的历史试验、独立路线和历史筛选结果带到新工程。
    const raw=M.encode({schema:M.schema,meta:{...meta,rev:1,updated:meta.created},state:s,trials:[],route:null});
    const doc=M.decode(raw);
    delete doc.state.hist;delete doc.state.filter;delete doc.state.routeDraft;delete doc.state.trialDraft;delete doc.state.taskDrafts;delete doc.state.taskSelection;
    for(const r of doc.state.runs.values()){
      delete r.series;if(r.forecast?.trial)r.forecast=null;
    }
    doc.meta.rev=0;write(doc);
    if(copy)w.AnalysisDesk.temporaryFiled?.(s);
    activate(doc);go('dashboard');
  }
  async function checklist(all){
    try{
      const snapshot=await ensureSaved();verifySaved(snapshot);
      const docs=[];
      let skipped=0;
      for(const m of all?list():[live()]){
        if(m.error){skipped++;continue;}
        if(m.old||M.locked(m))continue;
        try{
          const raw=w.AttachmentStore?.pendingRaw(m.id)||localStorage.getItem(key(m.id));
          const doc=M.decode(raw);
          if(doc.meta.id!==m.id||doc.meta.rev!==m.rev)throw Error('项目已变更，请重新检查。');
          docs.push(doc);
        }catch(e){if(!all)throw e;skipped++;}
      }
      const d=add(document.body,'dialog',null,'pl-dialog pm-detail');
      d.setAttribute('aria-label',all?'跨项目待办':'归档检查');
      d.onclose=()=>d.remove();
      const row=bar(d);add(row,'strong',all?'跨项目待办':'归档检查');button(row,'关闭',()=>d.close());
      const message=add(d,'p','','ax-error');message.setAttribute('role','alert');
      Q.checklist(d,docs,skipped,async(m,t)=>{
        try{
          const raw=w.AttachmentStore?await w.AttachmentStore.fork(m.id):localStorage.getItem(key(m.id));
          const doc=M.decode(raw);
          if(doc.meta.rev!==m.rev||doc.meta.id!==m.id||M.locked(doc.meta))
            throw Error('项目已在其他窗口变更，请关闭待办后重新检查。');
          if(scope()!==m.id){
            if(!confirm('切换至「'+heading(m)+'」处理此项？当前工程会保存在本机。'))return;
            verifySaved(snapshot);activate(doc);go('dashboard');
          }else if(live().rev!==m.rev)throw Error('本页记录已变更，请关闭后重新检查。');
          d.close();Q.follow(t);
        }catch(e){
          if(!d.open){alert(e.message);return;}
          message.textContent=e.message+' 请关闭后重新检查。';d.scrollTop=0;
        }
      },all);
      d.showModal();
    }catch(e){alert('无法加载清单。'+e.message);}
  }
  async function finish(stage){
    const snapshot=await ensureSaved({force:true,verifyFiles:true});verifySaved(snapshot);
    const s=summary(),stale=s.stale,left=s.points-s.done+s.remaining;
    const detail='批次跟进 '+s.lotDue+' · 待补证据 '+s.proofDue+' · 未完成试验 '+left+' · 待核偏差 '+s.review+' · 点位草稿 '+s.drafts+' · 方法冲突 '+s.blocked+' · 待处理异常 '+s.pending+' · 待重算 '+stale;
    if(stage==='已归档'&&s.actions){
      checklist(false);
      throw Error(detail+'。请在归档检查中逐项处理，或选择中止并说明原因。');
    }
    const reason=prompt(detail+'。锁定后仅可查阅，继续需另建副本。请填写'+(stage==='已归档'?'归档结论':'中止原因')+'。');
    if(reason==null)return;
    if(!reason.trim())throw Error('请填写结论或原因。');
    const doc={...current,meta:{...live(),stage,endReason:reason.trim()}};
    M.decode(M.encode(doc));
    verifySaved(snapshot);
    const id=scope();
    write(doc);
    busy=true;
    const host=at('view-projects');
    host.inert=true;
    try{await written(doc);}
    catch(e){failure=e.message;status();throw e;}
    finally{busy=false;host.inert=false;}
    activate(null);ui.install(id,null);
    notice='项目'+stage+'，可查看归档或重新开启。';render('projects');
  }
  async function duplicate(m,template){
    const snapshot=await ensureSaved();
    const source=await loadDoc(m.id);verifySaved(snapshot);
    if(source.meta.id!==m.id)throw Error('项目编号不匹配。');
    const reason=template?'从模板建立':prompt('请填写重新开启原因。原归档保持只读，将生成独立续作副本。');
    if(reason==null)return;
    if(!reason.trim())throw Error('请填写重新开启原因。');
    const name=prompt(template?'只复制产品条件、产线、基础工况和试验计划结构。排除配方、单价、订单、批次、实测、人员和备注。请输入新项目名称。':'续作项目名称',m.name.slice(0,42)+(template?' · 新项目':' · 续作'));
    if(name==null)return;
    if(!name.trim()||name.trim().length>50)throw Error('请填写 1–50 字的名称。');
    const time=M.now(),meta={id:M.id(),originId:m.id,created:time,rev:0,name:name.trim(),line:m.line,context:m.context,
      stage:template?'立项':'试验中',...(template?{}:{owner:m.owner,goal:m.goal}),events:[...(template?[]:source.meta.events||[]),{time,action:template?'从模板建立':'重新开启',reason:reason.trim()}]};
    const doc=template?{schema:M.schema,trials:[],route:null,state:Q.fromTemplate(source.state,source.meta.context)}:source;
    doc.meta=meta;
    M.decode(M.encode({...doc,meta:{...meta,rev:1,updated:time}}));
    write(doc);await written(doc);verifySaved(snapshot);activate(doc);go('dashboard');
  }
  function download(raw,rescue=false){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    a.download=(rescue?'未存档副本-':'涂布工程-')+M.now().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  async function exportDoc(id,old=false,secure=false){
    let raw,rescue=false;
    if(!old&&id===scope()){
      const doc=current;
      try{
        const snapshot=await ensureSaved({verifyFiles:true});verifySaved(snapshot);
        raw=await w.AttachmentStore.hydrate(id);verifySaved(snapshot);
      }catch(e){
        if(current!==doc||w.AccessGate?.unlocked===false)throw e;
        if(!confirm('工程未能确认保存。仅导出本页未存档副本，原工程保持不变。建议使用加密导出。继续吗？'))return;
        rescue=true;
        raw=M.encode({...doc,meta:pendingMeta(),state:state()});
      }
    }else raw=old?localStorage.getItem(old+id):await w.AttachmentStore.hydrate(id);
    if(!raw)throw Error('未找到项目。');
    if(w.AccessGate?.unlocked===false)throw stale();
    if(secure)return w.ProjectBackup.download(raw,false,rescue);
    if(w.confirm('导出本机项目文件，可能包含配方、成本、试验、异常和备注。文件可能含现场照片和物料编码，未加密，请妥善保管。'))download(raw,rescue);
  }
  function header(host){
    const row=add(host,'div',null,'pj-strip');
    const title=button(row,live()?heading(live()):'工程项目 · 临时工作区',()=>go('projects'));
    if(live())title.dataset.projectHeading='';
    if(live()&&document.body.dataset.view==='projects')button(row,'工程总结',()=>go('analysis'));
    if(document.body.dataset.view==='dashboard')button(row,'跨项目待办',()=>checklist(true));
    if(live()){
      const msg=add(row,'span');msg.dataset.projectStatus='';status();
      button(row,'保存项目',async()=>{
        try{verifySaved(await ensureSaved({force:true}));}
        catch(e){if(!failure)alert(e.message);return;}
        if(document.body.dataset.view==='projects'){
          notice='项目与草稿已保存。';render('projects');
        }
      },true);
    }else button(row,'建档并保存',()=>go('projects'));
  }
  async function reconcile(host,merge){
    const id=scope(),store=w.AttachmentStore;
    if(!id||busy||saving()||!attachment()?.staged)throw stale();
    const warning=dirty?'此操作将重新载入工程，本页未保存输入不会合并，建议先导出副本。':'';
    if(!confirm(warning+(merge?'将独立工作副本保存为新版本？':'放弃独立工作副本，恢复主工程版本？')))return;
    busy=true;clearTimeout(timer);host.inert=true;
    let doc;
    try{
      if(merge)await store.commit(id);
      else await store.discard(id);
      doc=await loadDoc(id);
      await written(doc);
    }finally{busy=false;host.inert=false;}
    activate(doc);
    notice=merge?'工作副本已合并为新版本。':'已恢复主工程。';render('projects');
  }
  function projects(host){
    const msg=add(host,'p',notice||(current?'':'V16.8.1 · 本机项目。V15.1 至 V16.8.0 可直接打开，更早版本复制升级并保留原件。'),'pl-muted');notice='';msg.setAttribute('role','status');
    const attempt=fn=>{try{const r=fn();if(r&&typeof r.then==='function')r.catch(e=>{msg.textContent=e.message;msg.className='ax-error';msg.scrollIntoView({block:'center'});});}catch(e){msg.textContent=e.message;msg.className='ax-error';msg.scrollIntoView({block:'center'});}};
    const storage=bar(host);
    button(storage,'数据管理',()=>w.StoragePanel.open(scope()));
    const storageState=add(storage,'span',null,'pl-muted');storageState.dataset.dbStatus='';
    w.ProjectStore.notify();
    const currentMeta=live();
    if(currentMeta){
      const box=panel(host,'当前项目 · '+heading(currentMeta));box.classList.add('eng-hero');box.querySelector('h3').dataset.projectTitle='';
      w.StoragePanel?.showAttachmentState?.(box,current);
      const merge=bar(box);merge.dataset.projectMerge='';merge.hidden=!attachment()?.staged;
      button(merge,'合并附件副本',()=>attempt(()=>reconcile(host,true)),true);
      button(merge,'放弃附件副本',()=>attempt(()=>reconcile(host,false)));
      const field=bar(box);
      button(field,'批次管理',()=>w.BatchBook.open(),true);
      button(field,'现场快录',()=>w.FieldTools.quick());
      button(field,'缺陷照片 · '+(current.photos?.length||0),()=>w.FieldTools.photos());
      button(field,'扫码查料',()=>w.FieldTools.scan());
      button(field,'工程标签',()=>w.FieldStudio.labels());
      button(field,'工程 PDF',()=>{go('analysis');w.FieldPDF.open();});
      const s=space(),tr=summary();
      stats(box,[['配方方案',s.plans.length],['常规试验',current.trials.length],['工艺记录',JSON.parse(current.processRecords||'[]').length],['DOE 设计',tr.designs],['已核点 / 计划点',tr.done+' / '+tr.points],['待处理异常',tr.pending]]);
      const f=controls(box,[['name','项目名称','text'],['line','产线或设备代号','text'],['stage','项目阶段','select',M.stages.slice(0,4).map(v=>[v,v])],['owner','负责人代号','text'],['due','计划完成日期','date'],['goal','项目目标','text']],metadata||currentMeta);
      f.name.maxLength=50;f.line.maxLength=40;f.owner.maxLength=24;f.goal.maxLength=120;
      const actions=bar(box);
      for(const c of Object.values(f))c.oninput=()=>{
        metadata=values(f);mark();
        if(!metadata.name.trim()){failure='项目名称不能为空。';status();}
      };
      txt(box,'名称、产线、阶段和草稿一起保存。正式试验须另点提交。');
      button(actions,'保留备份',()=>attempt(async()=>{const saved=await ensureSaved({force:true});verifySaved(saved);await w.StoragePanel.pin(saved.id);}));
      button(actions,'加密导出',()=>attempt(()=>exportDoc(scope(),false,true)),true);
      button(actions,'导出当前项目',()=>attempt(()=>exportDoc(scope())));
      button(actions,'返回临时工作区',()=>attempt(async()=>{verifySaved(await ensureSaved());activate(null);render('projects');}));
      Q.overview(host,box,actions,mode=>attempt(()=>finish(mode)),()=>attempt(()=>duplicate(current.meta,true)));
      txt(box,'切换产品条件将返回临时工作区。归档和中止会锁定此版本，续作需另建副本。');
      const discard=button(actions,'放弃本页修改并退出',()=>attempt(async()=>{
        if(saving()||busy)throw Error('工程仍在保存，请稍后核对。');
        if(!confirm('放弃此页未保存的项目修改？建议先导出副本。'))return;
        const id=scope();
        busy=true;clearTimeout(timer);host.inert=true;
        try{
          if(w.AttachmentStore?.status(id).workingCopyId&&localStorage.getItem(key(id)))await w.AttachmentStore.discard(id);
        }finally{busy=false;host.inert=false;}
        activate(null);ui.install(id,null);render('projects');
      }));
      discard.dataset.projectDiscard='';discard.hidden=!failure;
    }
    const box=panel(host,'新建工程项目');
    txt(box,Object.values(context()).join(' · '));
    const f=controls(box,[['name','新项目名称','text'],['line','新项目产线代号','text'],['stage','初始阶段','select',M.stages.slice(0,4).map(v=>[v,v])]],{stage:'立项'});
    f.name.maxLength=50;f.line.maxLength=40;f.name.placeholder='项目名称或代号';
    txt(box,'建档后，当前项目的工况、计算草稿、配方、路线、试验、DOE、质量、工艺换算与记录、狭缝及孪生参数会自动保存到本浏览器。请使用代号和非涉密数据。清理站点数据前请先导出。');
    const actions=bar(box);
    if(!current)button(actions,'将当前工作区建档',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,true)),true);
    button(actions,'新建空白项目',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,false)),!!current);
    if(!current)txt(box,'建档复制当前产品条件的工况和分析。已有独立试验、路线、换算记录和仿真输入不自动复制。');
    const library=panel(host,'本机项目');
    txt(library,'刷新后从这里重新打开项目。旧项目可复制升级，原件保留。导入仅接受可信的 V14 至 V16.8.1 项目文件（.json 或加密的 .coat，不超过 6 MB），会创建副本。');
    const query=controls(library,[['q','查找项目','text'],['stage','阶段筛选','select',[['','全部阶段'],...M.stages.map(x=>[x,x])]],['todo','待办筛选','select',[['','全部项目'],['open','有待处理异常'],['lotDue','有批次待办'],['proofDue','有证据缺口'],['left','有未完成试验'],['stale','有待重算'],['late','已逾期']]]],{});
    query.q.placeholder='名称、编号、产线或基材';
    const file=add(library,'input');file.type='file';file.accept='.json,.coat,application/json,application/octet-stream';file.hidden=true;
    const management=bar(library);
    button(management,'跨项目待办',()=>checklist(true),true);
    button(management,'导入项目副本',()=>file.click());
    file.onchange=async()=>{
      const source=file.files[0];file.value='';if(!source)return;
      try{
        const raw=await w.ProjectBackup.read(source);
        if(raw==null)return;
        const doc=M.decode(w.AttachmentStore?w.AttachmentStore.portable(raw):raw);
        if(!file.isConnected)return;
        const p=M.progress(doc.state,doc.trials,undefined,doc);
        if(!w.confirm('导入「'+doc.meta.name+'」为独立副本？'+doc.meta.stage+' · 配方 '+doc.state.versions.length+' 版 · 常规试验 '+doc.trials.length+' 条 · DOE '+p.done+'/'+p.points+' · 待处理异常 '+p.pending+' 个 · '+Math.ceil(source.size/1024)+' KB。不会覆盖已有工程。'))return;
        doc.meta={...doc.meta,id:M.id(),originId:doc.meta.id,name:doc.meta.name.slice(0,45)+' · 副本',created:M.now(),rev:0};
        write(doc);await written(doc);notice='已导入独立副本，请从列表打开。';render('projects');
      }catch(e){err(library,'未导入。'+e.message);}
    };
    const cards=add(library,'div',null,'ax-plans');
    let page=20;
    function draw(){
      cards.replaceChildren();
      attempt(()=>{
        const q=query.q.value.toLowerCase().trim(),stage=query.stage.value;
        const hits=[];
        for(const m of list()){
          if(m.error){err(cards,'一项本机数据格式异常，已跳过，原数据仍保留。');continue;}
          if(stage&&m.stage!==stage||q&&![m.name,m.id,m.line,m.owner||'',...Object.values(m.context)].join(' ').toLowerCase().includes(q))continue;
          if(query.todo.value&&(M.locked(m)||m.old||!(query.todo.value==='late'?(Q.overdue(m.due)&&m.stage!=='已完成'||Q.overdue(m.counts?.due)):m.counts?.[query.todo.value])))continue;
          hits.push(m);
        }
        for(const m of hits.slice(0,page)){
          const c=panel(cards,heading(m));
          if(!m.old)c.dataset.projectCard=m.id;
          add(c,'strong',(m.old?(m.old===M.legacy?'V14':'V15.0')+' 原件 · ':'')+stageName(m),'pj-tag');
          txt(c,Object.values(m.context).join(' / '));txt(c,'更新于 '+date(m.updated));
          if(m.counts)txt(c,counts(m.counts)).dataset.projectCounts='';
          if(m.counts?.due)txt(c,'最近待办 '+m.counts.due+(Q.overdue(m.counts.due)?' · 已逾期':''));
          if(m.owner||m.due)txt(c,[m.owner,m.due,!M.locked(m)&&m.stage!=='已完成'&&Q.overdue(m.due)?'已逾期':''].filter(Boolean).join(' · '));
          const b=bar(c);
          if(m.id!==scope())button(b,'加密导出',()=>attempt(()=>exportDoc(m.id,m.old,true)));
          if(m.old){
            button(b,m.old===M.legacy?'复制为 V16 并打开':'复制升级到 V16.4.4',()=>attempt(()=>migrate(m)),true);
            button(b,'导出原件',()=>attempt(()=>exportDoc(m.id,m.old)));continue;
          }
          button(b,'备份历史',()=>w.StoragePanel.open(m.id));
          if(M.locked(m)){
            button(b,'查看归档',()=>attempt(async()=>Q.archive(await loadDoc(m.id))),true);
            button(b,'重新开启',()=>attempt(()=>duplicate(m,false)));
            button(b,'复制为模板',()=>attempt(()=>duplicate(m,true)));
            button(b,'导出',()=>attempt(()=>exportDoc(m.id)));continue;
          }
          button(b,m.id===scope()?'查看驾驶舱':'打开项目',()=>attempt(()=>open(m.id)),true);
          button(b,'导出',()=>attempt(()=>exportDoc(m.id)));
          if(m.id!==scope())button(b,'删除',()=>attempt(()=>{
            if(!confirm('删除工作区项目「'+heading(m)+'」及其关联记录？数据库中已完成的备份将保留，未备份的修改将丢失。若要安全移出，请改用「数据管理」。'))return;
            if(JSON.parse(localStorage.getItem(key(m.id))).meta.rev!==m.rev)throw Error('版本已变，请刷新列表。');
            localStorage.removeItem(key(m.id));w.AttachmentStore?.dropWorking(m.id);ui.install(m.id,null);draw();
          }));
        }
        if(hits.length>page)button(bar(cards),'加载更多项目',()=>{page+=20;draw();});
        if(!cards.children.length)txt(cards,'没有符合条件的本机项目。');
      });
    }
    const rerun=()=>{page=20;draw();};
    let searchTimer;
    query.q.oninput=()=>{clearTimeout(searchTimer);if(localStorage.length<80)rerun();else searchTimer=setTimeout(rerun,100);};
    query.stage.onchange=query.todo.onchange=rerun;draw();
    if(cards.querySelector('.ax-card')){
      host.insertBefore(library,box);
      button(library.querySelector('.pl-bar'),current?'新建项目':'新建或建档',()=>{box.scrollIntoView({block:'start'});f.name.focus();},true);
    }
  }
  function initialize(){
    document.addEventListener('DOMContentLoaded',()=>{Promise.resolve(w.AttachmentStore?.ready?.()).finally(()=>w.StoragePanel.initialize());},{once:true});
    for(const [key,tool] of [['slot',w.SlotUI],['twin',w.TwinProject],['r1desk',w.R1Project]]){
      const host=document.getElementById('view-'+key);
      if(!host||!tool)continue;
      const row=document.createElement('div');row.className='pj-strip';
      const refresh=()=>{
        row.replaceChildren();
        const badge=add(row,'strong',live()?heading(live()):'独立工作区');
        if(live()){
          badge.dataset.projectTitle='';
          const msg=add(row,'span');msg.dataset.projectStatus='';
        }
        if(live())button(row,'保存项目',()=>save(true));
        if(tool.apply)button(row,'预览全局工况',()=>{
          const d=P.derive(P.shared()),slot=key==='slot';
          if(key==='r1desk')return tool.apply(d);
          if(!d.width||!d.speed||slot&&!d.film)return alert('请先补齐全局幅宽、线速'+(slot?'和湿膜厚度或换算条件':'')+'。');
          const note=slot?'狭缝产线仿真':'孪生加工成本';
          if(confirm('仅更新'+note+'的幅宽 '+d.width/1000+' m、线速 '+d.speed+' m/min'+(slot?'、湿厚 '+d.film+' μm':'')+'。其他输入保留，确认带入？')){
            tool.apply(d);mark();
          }
        });
      };
      host.prepend(row);refresh();document.addEventListener('desk-context',refresh);
    }
    document.addEventListener('input',e=>{
      if(e.target.closest('.field-dialog,.lockbox'))return;
      if(e.target.closest('#calcForm,.ax-view:not(#view-projects),#estimate,#expForm,#route,#view-defect'))mark();
    });
    document.addEventListener('click',e=>{
      const target=e.target.closest('button');
      if(target?.closest('.excel-sheet,.field-dialog,.field-actions,.field-pdf,#exportReport,#printReport,#expExport,#expAll'))return;
      if(!target||target.closest('.ax-top,.pj-strip,.pm-agenda,[data-checklist],.lockbox,.storage-dialog,#view-analysis,#accessGate')||target.closest('dialog')?.querySelector('[data-project-status]'))return;
      if(target.closest('.ax-view:not(#view-projects),#view-route,#view-chem,#view-defect,#view-experiment,#view-calc,dialog'))mark();
    },true);
    document.addEventListener('submit',e=>{
      if(e.target.closest('#view-chem,#view-defect,#view-experiment'))mark();
    },true);
    document.addEventListener('global-updated',mark);
    w.addEventListener('pagehide',()=>save());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    w.addEventListener('attachment-changed',e=>{
      if(e.detail?.id===scope()){
        status();
        if(!saving()&&!dirty&&!failure&&!attachment()?.error)w.FieldSession?.remember();
      }
    });
    w.addEventListener('storage',e=>{
      if(current&&(e.key===key(scope())||e.key===null)){failure='此项目已在另一窗口变更，请导出当前副本后重新打开。';status();}
    });
  }
  function designs(){
    return [...space().runs.values()].flatMap(s=>[s.doe,...s.pastDesigns||[]].filter(Boolean).map(x=>({x,s})));
  }
  function summary(){
    return M.progress(space(),current?.trials,undefined,current);
  }
  function designList(h){
    const all=designs();if(!all.length)return;
    const box=panel(h,'DOE 试验档案 · '+all.length+' 份');
    txt(box,'计划点与实测记录单列，不进入稳定试验推荐。点号仅在同一设计内有效。');
    for(const {s,x} of all){
      const detail=add(box,'details');
      add(detail,'summary',(x.plan.example?'示例 · ':'')+x.id.slice(0,8)+' · '+E.responses[x.plan.response]+' · 已核 '+M.pointValues(x).filter(v=>v!=null).length+'/'+x.points.length);
      txt(detail,[date(x.created),x.baseline?.formulaId?'配方 F'+x.baseline.formulaId:'',x.schedule?.owner,x.schedule?.due,P.summary(s.condition)].filter(Boolean).join(' · '));
      const rows=x.points.map(p=>{const m=p.log.at(-1);return [p.id,m?.batch||'—',m?.value??'—',!m?'待录入':m.accepted?'已核':'偏差待核'];});
      table(detail,['点号','批次','响应','状态'],rows);
      if(x.result)txt(detail,x.result.conclusion);
      const actions=bar(detail);
      button(actions,'打开该设计',()=>openDesign(s,x));
      if(x.baseline?.area)button(actions,'复制历史订单为新项目',()=>{
        const dlg=add(document.body,'dialog',null,'pl-dialog');
        dlg.onclose=()=>dlg.remove();
        add(dlg,'strong','订单对比 · '+x.id.slice(0,8));
        const now=P.derive(P.shared()),then=P.derive(x.baseline);
        table(dlg,['字段','当前订单','设计时订单'],[['area','合格面积 m²'],['yieldRate','良率 %'],['price','元/kg'],['loss','备料加成 %'],['speed','线速 m/min']].map(([k,n])=>[n,now[k],then[k]]));
        txt(dlg,'新建独立工程，仅复制设计时的工况和订单。原项目、试验和质量记录保持不变。');
        const name=input(grid(dlg),'新项目名称','订单 '+x.id.slice(0,8),'text');name.maxLength=50;
        const note=add(dlg,'p','','ax-error'),b=bar(dlg);
        button(b,'取消',()=>dlg.close());
        button(b,'确认创建独立项目',async()=>{
          try{
            const g={...x.baseline};delete g.planKey;delete g.reverseKey;delete g.formulaId;
            await begin(name.value,'',M.stages[0],false,g);dlg.close();
          }catch(e){note.textContent=e.message;}
        },true);
        dlg.showModal();
      });
    }
  }
  function openSource(id,point){
    const link=designs().find(d=>d.x.id===id);
    if(link)openDesign(link.s,link.x,point);
  }
  let resume;
  function openDesign(s,x,id){
    if(s!==run()){
      const dlg=add(document.body,'dialog',null,'pl-dialog');
      dlg.onclose=()=>dlg.remove();
      add(dlg,'strong','历史设计 · 只读预览 · '+x.id.slice(0,8));
      txt(dlg,E.responses[x.plan.response]+' · '+date(x.created));
      txt(dlg,'当前工况 · '+(P.summary(P.shared())||'未设置'));
      txt(dlg,'历史工况 · '+P.summary(s.condition));
      const next=M.processOnly(P.shared(),s.condition);
      txt(dlg,'保留本单面积、良率、单价与加成。更换配方后请核对单价。');
      txt(dlg,'应用后 · '+(P.orderSummary(next)||'订单条件不完整'));
      const b=bar(dlg);button(b,'关闭',()=>dlg.close());
      button(b,'仅应用工艺条件',()=>{dlg.close();ui.useCondition(next);openDesign(s,x,id);},true);
      table(dlg,['点号','响应','状态'],x.points.map(p=>{
        const m=p.log.at(-1);return [p.id,m?.value??'—',!m?'未录入':m.accepted?'已核':'待核'];
      }));
      dlg.showModal();return;
    }
    if(s.doe!==x){
      s.pastDesigns=s.pastDesigns.filter(t=>t!==x);if(s.doe)s.pastDesigns.push(s.doe);s.doe=x;
      s.doeDraft=x.config;
    }
    resume=id;mark();go('doe');
  }
  function pointEditor(host,x,show){
    Q.schedule(host,x);
    const p=x.plan,ys=M.pointValues(x),good=ys.filter(v=>v!=null).length;
    const row=add(host,'div',null,'pj-progress');
    add(row,'strong','设计 '+x.id.slice(0,8)+' · 已核 '+good+'/'+ys.length);
    const progress=add(row,'progress');progress.max=ys.length;progress.value=good;
    txt(host,'生成时自动按点建档。保存实测后回填响应，全部核对后自动计算效应。批量计算独立保留，不代替逐点核实。');
    const shortcuts=bar(host);
    const nextIndex=x.points.findIndex(t=>t.draft||!t.log.at(-1)?.accepted);
    if(nextIndex>=0)button(shortcuts,'继续录入 · '+x.points[nextIndex].id,()=>edit(nextIndex),true);
    const select=input(shortcuts,'按点号打开',x.points[0].id,'select',x.points.map(t=>[t.id,t.id+(t.draft?' · 草稿':!t.log.length?' · 待录':t.log.at(-1).accepted?' · 已核':' · 待核')]));
    button(shortcuts,'打开试验点',()=>edit(select.selectedIndex));
    const list=add(host,'div',null,'pj-points');
    const filter=input(shortcuts,'点位筛选',x.points.length>12?'open':'all','select',[['all','全部点位'],['open','待录与待核'],['draft','有草稿'],['review','偏差待核'],['done','已核对']]);
    let shown=12;
    const morePoints=button(bar(host),'显示更多点位',()=>{shown+=12;filterPoints();});
    function filterPoints(){
      let count=0;
      Array.from(list.children).forEach((box,i)=>{
        const pt=x.points[i],m=pt.log.at(-1);
        const visible=({all:true,open:!m?.accepted||pt.draft,draft:pt.draft,review:m&&!m.accepted,done:m?.accepted})[filter.value];
        box.hidden=!visible||++count>shown;
      });
      morePoints.hidden=count<=shown;
    }
    filter.onchange=()=>{shown=12;filterPoints();};
    const label=E.responses[p.response];
    p.rows.forEach((r,i)=>{
      const point=x.points[i],m=point.log.at(-1);
      const box=add(list,'article',null,'pj-point');
      const top=add(box,'div',null,'pj-between');
      add(top,'b',r.id+' · '+(r.code[0]?'角点':'中心'));
      add(top,'span',!m?'待录入':m.accepted?'已核对':'偏差待核',m?.accepted?'pj-tag':'pj-amber');
      txt(box,Object.entries(r.x).filter(([,v])=>v!=null).map(([k,v])=>E.factors[k].split(' ')[0]+' '+fmt(v)+' '+E.factors[k].split(' ')[1]).join(' · '));
      if(r.flags.length)err(box,r.flags.join('、'));
      if(m)txt(box,'V'+point.log.length+' · '+m.batch+' · '+label+' = '+fmt(m.value));
      if(m?.deviations.length)txt(box,'实测 − 设计 · '+m.deviations.map(v=>E.factors[v.k]+' '+(v.diff>0?'+':'')+fmt(v.diff)).join(' · '));
      if(m?.trialId&&live())w.BatchBook.trialLink(box,m.trialId);
      const b=bar(box);
      button(b,(m?'复核 ':'录入 ')+r.id,()=>edit(i),!m);
    });
    filterPoints();
    if(resume){const i=x.points.findIndex(pt=>pt.id===resume);resume=null;if(i>=0)edit(i);}
    function edit(i){
      const r=p.rows[i],point=x.points[i],m=point.log.at(-1),dlg=add(document.body,'dialog',null,'pl-dialog pj-editor');
      dlg.onclose=()=>dlg.remove();
      const top=bar(dlg);
      add(top,'strong','实测记录 · '+r.id+' / '+p.rows.length);
      if(live()){const saveState=add(top,'span');saveState.dataset.projectStatus='';status();}
      button(top,'关闭',()=>dlg.close());
      if(p.example)err(dlg,'含示例参数，不计入实际试验推荐。');
      if(r.flags.length)err(dlg,r.flags.join('、'));
      const keys=M.actualKeys(p,r);
      txt(dlg,'计划值 · '+keys.map(k=>E.factors[k]+' '+fmt(r.x[k])).join(' · '));
      const init=point.draft||{batch:m?.batch||x.id.slice(0,8)+'-'+r.id,value:m?.value,test:m?.test,temp:m?.temp,...m?.actual};
      const f=controls(dlg,[['batch','试验批次','text'],['value','实测响应 · '+label],...keys.map(k=>[k,'实测'+E.factors[k]]),...(M.special(p)?[['temp','测试温度 ℃']]:[]),['test','测试条件','text'],['reason','偏差复核说明','text']],init);
      if(f.temp){
        txt(dlg,p.response==='visc'?'填写相同方法、转子和转速或剪切速率。':'填写相同基材、剥离角、速度和调湿条件。');
        f.test.placeholder='方法与条件，需逐点一致';
      }
      f.batch.maxLength=60;f.test.maxLength=100;f.reason.maxLength=200;
      const review=add(dlg,'label',null,'pl-confirm'),cb=add(review,'input');cb.type='checkbox';
      review.append('已核对偏差及其影响，允许纳入本次效应计算');
      const info=add(dlg,'p','','pl-info'),error=add(dlg,'p','','ax-error');error.hidden=true;
      function update(){
        error.hidden=true;
        const diffs=keys.filter(k=>f[k].value!==''&&Math.abs(+f[k].value-r.x[k])>1e-9*Math.max(1,r.x[k]));
        info.textContent=diffs.length?'实测减计划 · '+diffs.map(k=>E.factors[k]+' '+fmt(+f[k].value-r.x[k])).join(' · ')+'。未勾选并填写说明时暂不计入效应。':'请据实记录。仅在已逐项核对一致时使用计划值。';
        review.hidden=f.reason.parentNode.hidden=!diffs.length;
        if(!diffs.length)cb.checked=false;
      }
      const origin=live()?w.BatchBook.pointSource(dlg,x,i,f,point.draft||m,()=>{cb.checked=false;draft();}):null;
      const draft=()=>{point.draft={...values(f),trialId:origin?.value||''};mark();update();};
      dlg.oninput=e=>{if(e.target!==cb&&e.target!==f.reason)cb.checked=false;draft();};
      const actions=bar(dlg);
      button(actions,'已核对与计划一致',()=>{
        if(keys.some(k=>f[k].value&&+f[k].value!==r.x[k])&&!confirm('用计划值替换已输入的实测工况？'))return;
        for(const k of keys)f[k].value=r.x[k];draft();
      });
      async function store(next){
        if(dlg.inert||!dlg.open)return;
        try{
          if(Object.values(f).some(c=>c.validity.badInput))throw Error('请核对数字。');
          if(x.mode!=='points'&&x.text.trim()&&!confirm('切换为逐点响应？原批量结果将单独保留。'))return;
          const data={...values(f),review:cb.checked};
          if(origin?.value)w.BatchBook.verifyPoint(x,i,data,origin.value);
          const prior={mode:x.mode,text:x.text,result:x.result,draft:point.draft,manual:x.manual,length:point.log.length};
          function rollback(){
            point.log.length=prior.length;x.mode=prior.mode;x.text=prior.text;x.result=prior.result;point.draft=prior.draft;x.manual=prior.manual;
          }
          if(x.mode!=='points'&&x.text.trim())x.manual={text:x.text,result:x.result};
          let result;
          try{result=M.recordPoint(x,i,data);}catch(e){rollback();throw e;}
          if(origin?.value)result.trialId=origin.value;
          delete point.draft;
          dlg.inert=true;
          await commitQuality(rollback);
          if(!dlg.open||!host.isConnected||w.AccessGate?.unlocked===false)return;
          dlg.close();show();
          if(next&&result.accepted){
            const k=x.points.findIndex((v,j)=>j>i&&!v.log.at(-1)?.accepted);
            if(k>=0)edit(k);
          }
        }catch(e){error.hidden=false;error.textContent=e.message;}
        finally{dlg.inert=false;}
      }
      if(live())button(actions,'保存草稿',async()=>{
        if(dlg.inert||!dlg.open)return;
        draft();dlg.inert=true;
        try{
          verifySaved(await ensureSaved({force:true}));
          if(dlg.open&&host.isConnected){dlg.close();show();}
        }catch(e){error.hidden=false;error.textContent=e.message;}
        finally{dlg.inert=false;}
      });
      button(actions,'保存实测',()=>store(false),true);
      if(i+1<p.rows.length)button(actions,'保存并录下一点',()=>store(true));
      if(m){
        const log=add(dlg,'details');add(log,'summary','历次记录 · '+point.log.length);
        point.log.forEach((v,j)=>{
          txt(log,['V'+(j+1),date(v.time),v.batch,label+' '+v.value,...keys.map(k=>E.factors[k]+' '+v.actual[k]),v.temp!=null?v.temp+' ℃':'',v.test,v.reason,v.accepted?'已纳入':'待核'].filter(Boolean).join(' · '));
          if(v.trialId&&live())w.BatchBook.trialLink(log,v.trialId);
        });
      }
      update();dlg.showModal();
    }
    const compare=bar(host);
    if(x.mode!=='points'&&x.points.some(p=>p.log.length))button(compare,'恢复逐点响应',()=>{
      x.manual={text:x.text,result:x.result};x.mode='points';x.text=ys.map(v=>v??'').join('\n');
      x.result=M.pointResults(x);show();mark();
    });
    if(x.mode==='points'&&!M.special(p))button(compare,'切换到批量录入',()=>{
      x.mode='manual';x.text=x.manual?.text||'';x.result=x.manual?.result||null;show();mark();
    });
    if(x.result&&x.mode==='points')button(compare,'带入质量分析',()=>{
      const metric={dry:'dry',wet:'film',defect:'defect',visc:'visc',peel:'peel'}[p.response],s=run();
      s.samples??=new Map();
      const old=s.samples.get(metric),same=old?.design===x.id,prev=same?old.qdraft:M.activeBatches(space()).find(b=>b.design===x.id)?.input;
      if(old?.qdraft?.text&&!same&&!confirm('替换当前指标输入？已建档的异常记录仍保留。'))return;
      const limits={};
      if(prev&&(prev.low||prev.high||prev.target)&&confirm('原规格 '+(prev.low||'不限')+' ～ '+(prev.high||'不限')+'，目标 '+(prev.target||'未填')+'。确认仍适用并沿用？取消可留空。'))
        for(const k of ['low','high','target'])limits[k]=prev[k]??'';
      const first=x.points[0].log.at(-1);
      s.metric=metric;s.samples.set(metric,{qdraft:{...limits,metric,batch:'DOE-'+x.id.slice(0,8),text:ys.join('\n'),condition:M.special(p)?first.temp+' ℃ · '+first.test:''},design:x.id,analysisId:same?old.analysisId:null,
        pointRefs:x.points.map(p=>{const {batch,actual,test,time,temp}=p.log.at(-1);return {id:p.id,rev:p.log.length,batch,actual,test,temp,time};}),qdemo:p.example});
      if(s.forecast?.sample===metric)s.forecast=null;
      mark();go('quality');
    });
  }
  function sourceIssue(sample,g=P.shared(),readings){
    if(!sample)return '';
    if(sample.input?.single){
      const t=current?.trials.find(t=>t.uid===sample.trialRef?.uid);
      return M.singleIssue(sample,t);
    }
    if(sample.design){
      const link=designs().find(d=>d.x.id===sample.design);
      let values=readings||sample.quality?.result.x;
      if(!values)try{values=w.AnalysisModel.parse((sample.qdraft||sample.input).text);}catch{return '实测序列不完整';}
      const issue=M.designIssue(link?.x,sample.pointRefs,values);
      if(issue)return issue;
      if(w.AnalysisModel.key(context(),link.s.condition)!==w.AnalysisModel.key(context(),g))return '来源工况不同';
    }else if(sample.trialRef){
      try{return M.trialCheck(sample.trialRef,g,w.CoatingRoute.trialRows());}
      catch{return '来源试验暂不可读';}
    }else if(/^DOE-[a-f0-9]{8}$/i.test((sample.qdraft||sample.input)?.batch||'')){
      return '缺少试验点关联，请从原设计重新带入';
    }
    return '';
  }
  function invalid(sample){
    return sourceIssue(sample)||sample?.quality?.reference||'';
  }
  function validForecast(s){
    if(!s.forecast||s.forecast.trial)return false;
    const sample=s.samples?.get(s.forecast.sample);
    return sample?.quality&&!sample.design&&!invalid(sample)&&JSON.stringify(sample.quality.result.x)===JSON.stringify(s.forecast.x);
  }
  function signature(v,source,g,demo){
    // 参考目标不参与规格和控制限判异，单独修订目标不重复建待办。
    const spec=k=>v[k]==null||v[k]===''?null:Number(v[k]);
    return JSON.stringify([v.metric,v.batch||'',v.condition||'',v.title||'',spec('low'),spec('high'),v.single?[Number(v.text)]:w.AnalysisModel.parse(v.text),
      source.design,source.pointRefs,source.trialRef,w.AnalysisModel.key(context(),g),!!demo,!!source.reference]);
  }
  function captureQuality(record,sample){
    const st=space(),v=record.input;
    st.batches??=[];
    const source={design:sample.design,pointRefs:sample.pointRefs,trialRef:sample.trialRef,reference:record.reference};
    const key=signature(v,source,P.shared(),record.demo);
    const previous=st.batches.find(b=>!b.replacedBy&&b.id===sample.analysisId&&b.design===sample.design)||
      (sample.design&&st.batches.find(b=>!b.replacedBy&&b.design===sample.design));
    const same=previous&&previous.input.metric===v.metric&&!!previous.demo===!!record.demo&&
      previous.trialRef?.uid===sample.trialRef?.uid&&previous.trialRef?.time===sample.trialRef?.time&&
      (sample.design||['batch','condition','title'].every(k=>(previous.input[k]||'')===(v[k]||''))&&
        JSON.stringify(previous.input.single?[Number(previous.input.text)]:w.AnalysisModel.parse(previous.input.text))===JSON.stringify(record.result.x));
    let batch=(same?[previous]:st.batches).find(a=>!a.replacedBy&&(!sample.fresh||sample.design)&&
      (a.signature===key||signature(a.input,a,a.g,a.demo)===key));
    delete sample.fresh;
    if(!batch){
      batch={id:M.id(),time:M.now(),g:P.shared(),input:v,signature:key,demo:record.demo,...source,issues:M.signals(record.result)};
      M.revise(same?previous:null,batch,record.result);
      st.batches.unshift(batch);mark();
    }
    if(!batch.replacedBy&&String(batch.input.target??'')!==String(v.target??'')){
      (batch.targets??=[]).push({time:M.now(),from:batch.input.target,to:v.target});
      batch.input={...batch.input,target:v.target};mark();
    }
    st.traceId=sample.analysisId=record.batchId=batch.id;return batch;
  }
  function pendingCount(q){
    const b=space().batches?.find(t=>t.id===q.batchId);
    return b?b.issues.filter(t=>t.log.at(-1)?.status!=='已复核').length:null;
  }
  function batchName(b){
    return (b.input.single?'单次 · ':'')+(b.replacedBy?'历史 · ':'')+'R'+(b.edition||1)+' · '+(b.demo?'示例 · ':'')+(b.input.batch||'测量 '+b.id.slice(0,8))+' · '+(b.input.metric==='other'?b.input.title:metrics[b.input.metric]);
  }
  function trace(host){
    const st=space(),all=st.batches||[],focus=Q.takeFocus();
    const box=panel(host,'质量批次与异常记录');
    const nav=bar(box);button(nav,'录入质量数据',()=>go('quality'),true);button(nav,'查看试验档案',()=>go('history'));
    if(!all.length){txt(box,'在质量数据分析中完成一次分析后，批次和异常点会自动进入这里。');return;}
    const totals=summary(),pending=totals.pending;
    stats(box,[['分析批次',all.length],['待处理点',pending],['当前原始超差',totals.out],['已复核点',totals.signals-pending]]);
    const filters=controls(box,[['batch','分析批次','select',all.map(b=>[b.id,batchName(b)+' · '+date(b.time)])],['scope','处理状态','select',[['all','全部异常'],['open','待处理'],['done','已复核']]]],{batch:st.traceId||all[0].id,scope:'all'});
    if(!filters.batch.value)filters.batch.value=all[0].id;
    const out=add(host,'div');
    function draw(){
      const batch=all.find(b=>b.id===filters.batch.value);
      st.traceId=batch.id;out.replaceChildren();
      const q=M.quality(batch.input);
      const head=panel(out,batchName(batch));
      const singleTrial=batch.input.single&&current?.trials.find(t=>t.uid===batch.trialRef.uid);
      const recheck=singleTrial&&!batch.replacedBy&&M.singleIssue(batch,singleTrial);
      if(batch.input.single){
        txt(head,date(batch.time)+' · 单次规格核对 · '+(q.out.length?'超规格':'规格内')+' · 不计算过程能力或趋势');
        const diff=M.trialDifference(batch.trialRef,P.shared());
        if(diff)txt(head,'实测 / 当前全局 · '+diff+'。此记录按原试次查阅。');
        if(singleTrial&&!singleTrial.process)txt(head,'旧试次未记录辅助物性，仅使用原试次实测值。');
        if(singleTrial?.process){
          const g=singleTrial.process;
          const aux=[['solid','固含','%'],['rho','湿液密度','g/cm³'],['dryRho','干膜密度','g/cm³'],['visc','黏度','mPa·s'],['length','烘箱长度','m'],['target','最低停留','s']]
            .filter(([k])=>g[k]!=null).map(([k,label,u])=>label+' '+fmt(g[k])+' '+u);
          if(aux.length)txt(head,'录入时全局参数（参考） · '+aux.join(' · '));
        }
      }else txt(head,[date(batch.time),batch.g.origin,P.summary(batch.g)||'工况未填写',batch.input.condition].filter(Boolean).join(' · '));
      txt(head,'规格 '+(q.low??'不限')+' ～ '+(q.high??'不限')+' · 均值 '+fmt(q.mean)+' · 样本 '+q.n+' · 异常点 '+batch.issues.length);
      Q.batchInfo(head,batch,id=>{filters.batch.value=id;filters.scope.value='all';draw();});
      const staleDesign=batch.design&&sourceIssue(batch,batch.g,q.x);
      if(batch.design){
        err(head,'DOE 响应来自不同试验条件，仅作逐点规格对照，不能据此判定过程稳定或能力。');
        const linked=designs().find(d=>d.x.id===batch.design);
        if(linked){
          const issue=staleDesign;
          if(issue)err(head,issue+'。试验在分析后更新或条件未核实，以下为原始快照。');
          button(bar(head),'查看设计 '+batch.design.slice(0,8),()=>openDesign(linked.s,linked.x));
        }
      }
      if(!batch.design){
        const issue=sourceIssue(batch,batch.g)||batch.reference;
        if(issue)err(head,'历史参考 · '+issue+'。不纳入当前工况能力与趋势。');
        if(recheck)button(bar(head),'按原试次重新核对',()=>w.BatchBook.recheck(batch),true);
      }
      if(batch.trialRef){
        const t=batch.trialRef;
        if(live()&&t.uid)button(bar(head),'关联缺陷照片',()=>w.FieldTools.photos(t.uid));
        txt(head,['关联试验 '+t.batch,date(t.time),t.route,...Object.entries(w.DecisionModel.dimensions).map(([k,label])=>label+' '+fmt(t[k]))].filter(Boolean).join(' · '));
      }
      const source=add(head,'details');add(source,'summary','查看原始读数与批次');
      table(source,['序号','批次 / 点号','原始读数'],q.x.map((x,i)=>[i+1,batch.pointRefs?.[i]?batch.pointRefs[i].batch+' / '+batch.pointRefs[i].id:batch.input.batch||'—',x]));
      const issues=batch.issues.filter(t=>filters.scope.value==='all'||(t.log.at(-1)?.status==='已复核')===(filters.scope.value==='done'));
      const aim=focus?.id===batch.id?issues.findIndex(t=>t.i===focus.i):-1;
      if(aim>0)issues.unshift(...issues.splice(aim,1));
      if(!issues.length)txt(head,'当前筛选没有异常点。');
      let n=0;
      const more=button(bar(out),'继续显示',()=>append());
      const cards=add(out,'div');
      function append(){
        const end=Math.min(n+12,issues.length);
        for(;n<end;n++){
          const t=issues[n],last=t.log.at(-1),ref=batch.pointRefs?.[t.i-1];
          const card=panel(cards,'#'+t.i+' · '+fmt(t.value)+'　'+t.flags.join('、'));
          if(aim>=0&&!n){
            card.classList.add('pm-focus');card.tabIndex=-1;
            add(card,'strong',M.unresolved(t)?'当前待办 · 已置顶':'指定记录 · 已置顶','pj-tag');
            requestAnimationFrame(()=>{if(card.isConnected){card.focus({preventScroll:true});card.scrollIntoView({block:'start'});}});
          }
          add(card,'b',last?.status||'待处理',M.unresolved(t)?'pj-amber':'pj-tag');
          if(last&&M.unresolved(t)&&Q.overdue(last.due))err(card,'复测已逾期 · '+last.due);
          if(t.eventId)txt(card,'事件 '+t.eventId.slice(0,8));
          if(ref)txt(card,['试验点 '+ref.id,ref.rev?'版本 '+ref.rev:'',ref.temp!=null?ref.temp+' ℃':'','批次 '+ref.batch,date(ref.time),...Object.entries(ref.actual).map(([k,v])=>E.factors[k]+' '+fmt(v)),ref.test].filter(Boolean).join(' · '));
          if(!batch.design&&t.i>1)txt(card,'前一读数 '+fmt(q.x[t.i-2])+' · 移动极差 '+fmt(q.mr[t.i-2]));
          for(const e of t.log)txt(card,[date(e.time),e.defect,e.cause,e.owner,e.due,e.action,e.value==null?'未复测':'复测 '+fmt(e.value),e.within===true?'规格内':e.within===false?'超规格':e.value!=null?'无规格 · 未判定':'',e.status].filter(Boolean).join(' · '));
          if(live())w.BatchBook.issueInfo(card,batch,t);
          if(batch.replacedBy)continue;
          if(recheck){err(card,'请先按原试次重新核对，再办理复核。');continue;}
          if(staleDesign){err(card,'来源实测已变更。请先从原设计重新带入并分析，再办理复核。');continue;}
          const f=controls(card,[['defect','缺陷或现象','text'],['cause','确认原因','text'],['owner','跟进人代号','text'],['due','复测日期','date'],['action','处理或复核说明','text'],['retest','复测读数']],t.draft||{defect:last?.defect||'',cause:last?.cause||'',owner:last?.owner||'',due:last?.due||''});
          f.action.maxLength=300;f.defect.maxLength=80;
          card.oninput=()=>{t.draft=values(f);mark();};
          const evidence=live()?w.BatchBook.evidence(card,batch,t,f):null;
          const actions=bar(card),msg=add(card,'div');
          async function submit(close){
            if(card.inert||!card.isConnected)return;
            msg.replaceChildren();
            try{
              if(f.retest.validity.badInput)throw Error('请核对复测值。');
              const extra=evidence?.()||{},previous=t.draft;
              if(close&&q.low==null&&q.high==null&&!confirm('未设规格，仅记录人工复核，不作合格判定。确认继续？'))return;
              const event=M.review(t,q,{...values(f),close},batch.input.metric);
              Object.assign(event,extra);
              delete t.draft;
              card.inert=true;msg.textContent='正在保存复核记录…';
              await commitQuality(()=>{
                if(t.log.at(-1)===event)t.log.pop();
                t.draft??=previous;
              });
              if(card.isConnected&&document.body.dataset.view==='trace')render('trace');
            }catch(e){msg.replaceChildren();err(msg,e.message);}
            finally{card.inert=false;}
          }
          if(last?.status==='已复核'){
            button(actions,'重新跟进',()=>submit(false));continue;
          }
          button(actions,'追加记录',()=>submit(false),true);
          button(actions,'复核完成',()=>submit(true));
          button(actions,'按现象诊断',()=>{
            if(!f.defect.value.trim()){err(msg,'先填写缺陷或现象。');return;}
            C.lookup(f.defect.value.trim());api().diagnose();
          });
        }
        more.hidden=n>=issues.length;
      }
      append();
    }
    filters.batch.onchange=filters.scope.onchange=draw;
    if(st.showOpen){filters.scope.value='open';delete st.showOpen;}
    draw();
  }
  const photoVersion=e=>e.photoVersions?'A V'+e.photoVersions[0]+' / B V'+e.photoVersions[1]:'版本未记录';
  function issueExport(actions){
    const all=space().batches||[];
    if(!all.some(b=>b.issues.length))return;
    button(actions,'下载异常明细 CSV',async()=>{
      try{verifySaved(await ensureSaved());}catch(e){alert(e.message);return;}
      if(!actions.isConnected)return;
      const links=new Map(designs().map(({x})=>[x.id,x]));
      const rows=[['分析编号','样本编号','规格版本','事件编号','示例','来源状态','指标','序号','试验点','版本','读数','异常信号','最近复测','状态','复测试验编号','整改照片数','证据状态','来源试次编号','证据版本（按记录）']];
      for(const b of all){
        const issue=sourceIssue(b,b.g)||b.reference;
        for(const t of b.issues){
          const r=b.pointRefs?.[t.i-1],last=t.log.at(-1),uid=M.issueSource(b,t,links);
          const versions=t.log.flatMap((e,k)=>e.photos?.length?['#'+(k+1)+' '+photoVersion(e)]:[]);
          rows.push(['ID-'+b.id,'S-'+(b.sampleId||b.id),'R'+(b.edition||1),t.eventId?'E-'+t.eventId:'',b.demo?'是':'否',b.replacedBy?'已被重判':issue?'历史参考':'归档快照',Object.hasOwn(metrics,b.input.metric)?metrics[b.input.metric]:'自定义',t.i,
            r?.id||'',r?.rev??'',t.value,t.flags.join('、'),last?.value??'',last?.status||'待处理',last?.evidence?.uid?'T-'+last.evidence.uid:'',last?.photos?.length||0,[...new Set(t.log.map(e=>M.proof(current,e)).filter(Boolean))].join(' / '),uid?'T-'+uid:'',versions.join(' · ')]);
        }
      }
      const file=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
      const a=add(actions,'a');a.download='异常明细.csv';
      a.href=URL.createObjectURL(new Blob(['\ufeff'+file],{type:'text/csv;charset=utf-8'}));
      a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
  }
  // 交互区独立于导出正文。只沿工程内的编号和实际版本查找，不用批号猜测关联。
  function reportTrace(host){
    const doc=current;
    if(!doc)return;
    const all=space().batches||[],plans=designs().map(d=>d.x);
    const byDesign=new Map(plans.map(x=>[x.id,x]));
    const trials=doc.trials.filter(t=>t.uid&&!t.example&&!t.plan?.example);
    if(!all.length&&!plans.length&&!trials.length)return;
    const lookup=new Map(trials.map(t=>[t.uid,t]));
    const card=panel(host,'试验与证据追溯');card.classList.add('report-trace');
    const kinds=[];
    if(all.length)kinds.push(['quality','质量判定 · '+all.length+' 版']);
    if(plans.length)kinds.push(['doe','DOE 设计 · '+plans.length+' 份']);
    if(trials.length)kinds.push(['trial','正式试次 · '+trials.length+' 次']);
    const fields=grid(card),kind=input(fields,'追溯来源',kinds[0][0],'select',kinds);
    const pick=input(fields,'档案记录','','select',[]);
    const sub=add(card,'div'),out=add(card,'div');
    out.setAttribute('aria-live','polite');
    const valid=()=>current===doc&&card.isConnected&&document.body.dataset.view==='analysis'&&!busy&&w.AccessGate?.unlocked!==false;
    function link(parent,uid,name){
      const t=lookup.get(uid);
      if(!t){txt(parent,uid?'原试次已移除，保留历史读数。':'独立录入，未关联现场试次。');return;}
      const n=w.BatchBook.rank(doc.trials,t);
      txt(parent,[name+' · 第 '+n+' 次',n===1?(t.mode==='change'?'换料新批':'首试'):M.modes[t.mode]||'历史复测',
        t.formulaId?'F'+t.formulaId:'未绑定版本',t.speed+' m/min',t.wet+' μm',t.dry+' g/m²',t.defect+'% 缺陷率'].join(' · '));
      const field=t.field;
      if(field?.materials?.length||field?.calculation){
        const row=bar(parent);
        button(row,'用料与计算来源',()=>{if(valid()&&doc.trials.includes(t))w.FieldSession.inspect(t);});
      }
      button(bar(parent),'查看'+name,()=>{
        if(valid()&&doc.trials.includes(t))w.BatchBook.open(null,'',uid);
      },true);
    }
    function pointView(x,index,rev){
      const p=x.points[index],m=p.log[rev-1],r=x.plan.rows[index];
      if(!m){
        txt(out,p.log.length?'历史测点版本无法唯一确认，未替代为最新记录。':'本点尚未保存实测值。');
        return;
      }
      const label=E.responses[x.plan.response];
      txt(out,[p.id+' · 测点 V'+rev+' / '+p.log.length,label+' '+fmt(m.value),m.accepted?'已核对':'偏差待核',
        rev<p.log.length?'历史版本':'',p.draft?'另有草稿':''].filter(Boolean).join(' · '));
      table(out,['工艺参数','设计值','实测值','实测 − 设计'],M.actualKeys(x.plan,r).map(k=>{
        const delta=m.deviations.find(a=>a.k===k)?.diff||0;
        return [E.factors[k],r.x[k],m.actual[k],(delta>0?'+':'')+fmt(delta)];
      }));
      link(out,m.trialId,'原试次');
    }
    function eventView(parent,e){
      if(e.evidence)link(parent,e.evidence.uid,'复测试次');
      else if(e.value!=null)txt(parent,'复测值为手填，未关联现场试次。');
      if(!e.photos?.length)return;
      txt(parent,M.proof(doc,e));
      if(!e.photoVersions)return;
      const row=bar(parent);
      e.photos.forEach((id,i)=>{
        const rev=e.photoVersions[i],pic=M.picture(doc,id,rev);
        const title='证据 '+(i?'B':'A')+' · V'+rev;
        if(pic)button(row,title,()=>{
          if(valid()&&M.picture(doc,id,rev))w.FieldStudio.view(pic);
        });
        else txt(row,title+' 已缺失');
      });
    }
    function qualityView(b){
      const x=byDesign.get(b.design),readings=M.quality(b.input).x;
      const rows=b.pointRefs?b.pointRefs.map((r,i)=>[i+1,r.id+' · '+fmt(readings[i])]):b.issues.map(t=>[t.i,'#'+t.i+' · '+fmt(t.value)]);
      const form=grid(sub),first=b.issues[0]?.i||1;
      const select=rows.length?input(form,b.design?'判定测点':'异常读数',first,'select',rows):null;
      const log=add(form,'div');
      function draw(){
        out.replaceChildren();log.replaceChildren();
        const i=select?+select.value:first,t=b.issues.find(a=>a.i===i);
        const problem=sourceIssue(b,b.g,readings)||b.reference;
        const flag=b.replacedBy?'历史判定 · 已重判':problem?'历史参考 · 待核实':'当前判定';
        txt(out,flag+' · 规格 R'+(b.edition||1)+' · '+(metrics[b.input.metric]||'自定义指标')+' · '+(b.input.low||'不限')+' ～ '+(b.input.high||'不限'));
        if(problem)err(out,problem);
        if(x)pointView(x,i-1,M.pointRevision(x.points[i-1],b.pointRefs[i-1],readings[i-1]));
        else if(b.trialRef)link(out,b.trialRef.uid,'原试次');
        else txt(out,'独立读数，未关联现场试次。');
        if(t){
          txt(out,'#'+i+' · '+t.flags.join('、')+' · '+(t.log.at(-1)?.status||'待处理'));
          if(t.log.length){
            const entries=t.log.map((e,k)=>[k,'记录 '+(k+1)+' · '+e.status+(e.value!=null?' · '+fmt(e.value):'')]);
            const event=input(log,'整改记录',entries.length-1,'select',entries);
            const evidence=add(out,'div');
            event.onchange=()=>{evidence.replaceChildren();eventView(evidence,t.log[+event.value]);};
            event.onchange();
          }
        }else txt(out,'未记录异常信号。');
        button(bar(out),'查看判定 R'+(b.edition||1),()=>{if(valid())Q.jumpIssue(b,i,true);});
      }
      if(select)select.onchange=draw;
      draw();
    }
    function selectRecord(){
      sub.replaceChildren();out.replaceChildren();
      const n=+pick.value;
      if(kind.value==='quality'){qualityView(all[n]);return;}
      if(kind.value==='trial'){link(out,trials[n].uid,'原试次');return;}
      const x=plans[n],form=grid(sub);
      const point=input(form,'设计测点',0,'select',x.points.map((p,i)=>[i,p.id+' · '+p.log.length+' 个版本']));
      const history=add(form,'div');
      point.onchange=()=>{
        history.replaceChildren();
        const i=+point.value,p=x.points[i];
        const version=p.log.length?input(history,'实测版本',p.log.length,'select',p.log.map((m,j)=>[j+1,'V'+(j+1)+' · '+fmt(m.value)])):null;
        function draw(){
          out.replaceChildren();pointView(x,i,Number(version?.value)||0);
          button(bar(out),'查看设计点 '+p.id,()=>{if(valid())openSource(x.id,p.id);});
        }
        if(version)version.onchange=draw;
        draw();
      };
      point.onchange();
    }
    kind.onchange=()=>{
      pick.replaceChildren();
      const options=kind.value==='quality'?all.map(b=>(b.demo?'示例 · ':'')+(b.replacedBy?'历史 · ':'')+'R'+(b.edition||1)+' · '+(metrics[b.input.metric]||'自定义')+' · '+b.id.slice(0,8)):
        kind.value==='doe'?plans.map(x=>(x.plan.example?'示例 · ':'')+E.responses[x.plan.response]+' · '+x.id.slice(0,8)):
        trials.map(t=>t.uid.slice(0,8)+' · 第 '+w.BatchBook.rank(doc.trials,t)+' 次 · '+date(t.time));
      options.forEach((title,i)=>add(pick,'option',title).value=i);
      selectRecord();
    };
    pick.onchange=selectRecord;
    kind.onchange();
    txt(card,'本机查阅区不随报告导出。查看历史记录不会改写当前参数。');
  }
  function report(article){
    Q.report(article);
    if(current)w.BatchBook?.summary(article,current);
    const all=space().batches||[],s=summary();
    if(!all.length&&!s.designs)return;
    const h=panel(article,'项目追溯摘要 · 全部已分析工况');
    txt(h,'现行判定 '+M.activeBatches(space()).length+' 份 · 含历史共 '+all.length+' 版 · 待处理异常 '+s.pending+' · DOE 设计 '+s.designs+' 份 · 已核试验点 '+s.done+'/'+s.points+'。含示例时单独标记。');
    for(const b of all){
      const issue=sourceIssue(b,b.g,b.input.single?[Number(b.input.text)]:w.AnalysisModel.parse(b.input.text))||b.reference;
      if(b.change)txt(h,'分析 '+b.id.slice(0,8)+' · R'+b.edition+' · 新增 '+b.change.added.length+' · 持续 '+b.change.continued.length+' · 解除 '+b.change.released.length);
      if(b.replacedBy)txt(h,'历史 R'+(b.edition||1)+' · 已重判，以下记录不再计入当前待办。');
      if(issue)err(h,'历史快照 '+b.id.slice(0,8)+' · '+issue+'，不用于当前结论。');
      if(b.input.single)txt(h,'单次核对 · 试次 '+b.trialRef.uid.slice(0,8)+' · '+(b.trialRef.formulaId?'F'+b.trialRef.formulaId:'未绑定版本')+' · '+metrics[b.input.metric]+' · '+b.input.text+' · 规格 '+(b.input.low||'不限')+' ～ '+(b.input.high||'不限')+' · '+(b.issues.length?'原始超规格':'规格内'));
      if(!b.issues.length)continue;
      txt(h,(b.demo?'示例 · ':'')+'记录 '+b.id.slice(0,8)+' · '+(b.input.metric==='other'?b.input.title:metrics[b.input.metric])+' · 异常 '+b.issues.length+' 点');
      if(b.issues.length>12)txt(h,'摘要列出前 12 点，其余详见异常追溯。');
      table(h,['序号','试验点 / 版本','读数','异常','最新复测','状态','证据'],b.issues.slice(0,12).map(t=>{
        const r=b.pointRefs?.[t.i-1],last=t.log.at(-1);
        const proof=t.log.flatMap((e,k)=>e.photos?.length?['#'+(k+1)+' '+photoVersion(e)+' · '+M.proof(current,e)]:[]);
        return [t.i,r?r.id+(r.rev?' / V'+r.rev:''):'—',t.value,t.flags.join('、'),last?.value??'—',last?.status||'待处理',proof.join('、')||'—'];
      }));
    }
    txt(h,'摘要省略批次、处理备注和实测条件。原始记录在异常追溯中查看。');
  }
  async function leave(next){
    if(!current)return true;
    if(!confirm('切换条件会返回临时工作区，当前工程仍在本机项目列表。继续吗？'))return false;
    w.Desk.setContext(current.meta.context);
    try{verifySaved(await ensureSaved());}catch(e){alert(e.message);return false;}
    current=null;metadata=null;dirty=false;failure='';w.Desk.setContext(next);return true;
  }
  return {life:Q,live,scope,reportTrace,issueExport,initialize,openSource,sourceIssue,invalid,validForecast,pendingCount,mark,save,leave,status,header,pointEditor,designList,summary,trace,captureQuality,report,projects,
    open,ensureSaved,verifySaved,commitQuality,saving,dirty:()=>dirty,data:()=>current,savePart,failed:()=>!!failure,changing:()=>busy,
    flush:()=>Promise.all([w.AttachmentStore?.flush?.(),w.ProjectStore?.flush?.()])};
};
