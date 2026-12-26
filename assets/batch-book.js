// 批号是显示名。工程内只用首试和实际试次的稳定编号连接各模块。
window.BatchBook=(()=>{
  'use strict';
  const w=window,P=w.Projects,M=w.ProjectModel,F=w.FieldTools,T=w.TrialStudio;
  const {add,bar,button,info,dialog,input}=F,$=id=>document.getElementById(id);
  const stamp=v=>new Date(v).toLocaleString('zh-CN',{hour12:false});
  const id=t=>M.rootId(t)||t,usable=t=>!!t&&/^[0-9a-f-]{36}$/.test(t.uid)&&!!t.context;
  const find=(doc,uid)=>uid&&doc?.trials.find(t=>t.uid===uid);
  const stage=(doc,k)=>doc?.lotNotes?.find(n=>n.id===k)?.stage||'跟进中';
  const designs=doc=>[...doc.state.runs.values()].flatMap(s=>[s.doe,...s.pastDesigns||[]].filter(Boolean));
  const ranks=new WeakMap();
  function rank(rows,t){
    if(!t.repeatOf)return 1;
    if(!ranks.has(rows)){
      const counts=new Map(),order=new Map();
      for(const r of rows){
        const k=id(r),n=(counts.get(k)||0)+1;counts.set(k,n);order.set(r.uid,n);
      }
      ranks.set(rows,order);
    }
    return ranks.get(rows).get(t.uid)||1;
  }
  const label=(doc,t)=>t.batch+' · 第 '+rank(doc.trials,t)+' 次 · '+stamp(t.time)+' · '+t.uid.slice(0,6);
  const option=(el,k,name)=>add(el,'option',name).value=k;
  function source(b,issue,xs){
    const ref=b.pointRefs?.[issue.i-1];
    if(!ref)return b.trialRef?.uid;
    const point=xs.find(x=>x.id===b.design)?.points[issue.i-1];
    return point?.log[M.pointRevision(point,ref,issue.value)-1]?.trialId;
  }
  function index(doc){
    const groups=new Map(),byTrial=new Map(),xs=designs(doc);
    for(const t of doc.trials){
      if(!groups.has(id(t)))groups.set(id(t),{root:t,rows:[],issues:[],points:[]});
      const group=groups.get(id(t));group.rows.push(t);
      if(t.uid)byTrial.set(t.uid,group);
    }
    for(const x of xs)for(const p of x.points)p.log.forEach((m,i)=>{
      byTrial.get(m.trialId)?.points.push({x,p,m,rev:i+1});
    });
    for(const b of M.activeBatches(doc.state))for(const issue of b.issues){
      const uid=source(b,issue,xs);
      byTrial.get(uid)?.issues.push({b,issue,uid});
    }
    const checks=M.lotChecks(doc.state,doc.trials,doc);
    const pending=g=>g.issues.filter(a=>M.unresolved(a.issue)).length;
    for(const g of groups.values()){
      g.check=checks.get(g.root.uid);
      g.gaps=g.issues.filter(a=>M.missing(doc,a.issue));
      g.pending=(pending(g)||Number(!!g.check?.reason))+g.gaps.filter(a=>!M.unresolved(a.issue)).length;
      g.pending+=(g.check?.points.length||0)+(g.check?.rechecks.length||0);g.note=doc.lotNotes?.find(n=>n.id===g.root.uid);
      g.status=g.note?.stage||'跟进中';
      g.reopen=!!g.pending&&g.status==='结束';
      g.task=doc.state.tasks?.find(v=>v.id===g.root.taskId)?.title;
      g.materials=g.rows.flatMap(t=>t.field?.materials||[]);
      g.search=[g.root.batch,g.task,g.root.formulaId&&'F'+g.root.formulaId,g.check?.owner,g.note?.note,
        ...g.rows.map(t=>t.uid),...g.materials.flatMap(m=>[m.name,m.cas,m.lot,m.code,m.alias])].join(' ').toLowerCase();
    }
    return [...groups.values()].reverse().sort((a,b)=>Date.parse(b.rows.at(-1).time)-Date.parse(a.rows.at(-1).time));
  }
  function repeat(t,mode='sample',repair){
    const doc=P.data(),g=w.ProcessLink.shared();
    if(!doc||P.changing()||!find(doc,t.uid)||!usable(t)||t.example||t.plan?.example)return false;
    if(mode!=='change'&&stage(doc,id(t))!=='跟进中'){alert('请在批次管理中先恢复跟进。');return false;}
    if(g.trialDemo||mode!=='change'&&((g.formulaId??null)!==(t.formulaId??null)||(g.recipeKey||'')!==(t.recipeKey||'')||
      (t.run_id&&w.CoatingRoute.read()?.run_id!==t.run_id))){
      alert('请先切回本批的正式配方和路线，或另建独立批次。');return false;
    }
    const changed=mode==='change';
    if(!confirm(M.modes[mode]+' · '+t.batch+' · 第 '+rank(doc.trials,t)+' 次。'+
      (changed?'使用当前配方建立独立新批，清空批号、用料与实测。':'沿用该次工况和用料，清空实测结果。')+'将替换对应草稿，是否继续？'))return false;
    P.life.syncTasks();
    const el=$('expTask'),task=changed?'':t.taskId||'';el.value=task;
    if(el.value!==task){P.life.syncTasks();alert('计划已变更。');return false;}
    el.dispatchEvent(new Event('change'));
    const prev=T.capture(),field={originTrial:t.uid,mode,repair,source:M.modes[mode]+' · 参考第 '+rank(doc.trials,t)+' 次',materials:changed?[]:structuredClone(t.field?.materials||[])};
    if(!changed)field.repeatOf=id(t);
    delete prev.field.undo;
    if(!prev.plan)field.undo=prev;
    T.restore({plan:changed?null:t.plan||null,field,values:[changed?'':t.batch,t.speed,t.flow,t.width,'',t.wet,'','','retest',''].map(String)});
    w.FieldSession.changed();F.quick();return true;
  }
  const form=$('expForm'),classification=add(form,'div',null,'lot-mode');
  $('fieldFast').after(classification);
  const mode=input(classification,'操作类型','select'),why=input(classification,'变更原因','input',180);
  const delta=info(classification,'');
  why.placeholder='调参或换料时填写';
  mode.onchange=()=>{
    const f=T.field();f.mode=mode.value;
    if(f.source)f.source=f.source.replace(/原样复测|调参验证/,M.modes[f.mode]);
    w.FieldSession.changed();
  };
  why.oninput=()=>{T.field().why=why.value;P.mark();};
  function changes(t,r){
    const names=['线速 m/min','幅宽 mm','湿厚 μm','流量 mL/min','间隙 μm'];
    return M.settings.flatMap((k,i)=>Number.isFinite(r[k])&&t[k]!==r[k]?[names[i]+' '+t[k]+' → '+r[k]]:[]);
  }
  function badgePhrase(){
    const f=T.field(),doc=P.data(),src=find(doc,f.originTrial||f.repeatOf);
    if(!src)return '';
    const n=f.repeatOf?doc.trials.filter(t=>id(t)===f.repeatOf).length+1:1;
    return ' · 第 '+n+' 次 · '+(M.modes[f.mode]||'复测');
  }
  function classify(trial,f,records){
    const src=records.find(t=>t.uid===f.originTrial);
    if(f.repair&&!P.data().state.batches?.some(b=>b.id===f.repair.batch&&b.issues.some(i=>i.i===f.repair.i)))throw Error('异常已移除，请重新核对来源。');
    if(!src||src.example||trial.example||!P.live())throw Error('来源试验已变更，请重新发起。');
    const kind=M.repeatKind(src,trial),why=f.mode==='sample'?'':(f.why||'').trim();
    if(f.mode==='change'){
      if(trial.batch===src.batch||!trial.field?.materials?.length||kind!=='change')throw Error('换料须使用新批号，并核对、添加变更后的用料。');
    }else{
      if(!f.repeatOf||id(src)!==f.repeatOf||kind==='change')throw Error('原料或批号有变化，不能作为原批复测。请恢复用料或从批次详情选「换料新批」。');
      if(f.mode==='sample'&&kind==='adjust')throw Error('工况已变化，请核对差异，选择「调参验证」并说明原因。');
    }
    if(f.mode!=='sample'&&!why)throw Error('请填写变更原因。');
    Object.assign(trial,{originTrial:src.uid,mode:f.mode,why,repair:f.repair});
  }
  const exit=button(form.querySelector('.trial-strip'),'退出复测',()=>{
    if(!confirm('退出本次操作并恢复之前的草稿？没有旧草稿时将清空本次输入。'))return;
    T.restore(T.field().undo);w.FieldSession.changed();
  });
  function banner(){
    const f=T.field(),src=find(P.data(),f.originTrial||f.repeatOf);
    if(f.repeatOf&&src&&!f.originTrial){f.originTrial=src.uid;f.mode='sample';}
    exit.hidden=classification.hidden=!src;$('expBatch').readOnly=!!f.repeatOf;
    $('expSave').textContent=f.repair?'保存并返回整改':'保存试验';
    if(!src)return;
    const change=f.mode==='change';
    exit.textContent=change?'退出换料':'退出复测';
    if(mode.dataset.scope!==String(change)){
      mode.replaceChildren();mode.dataset.scope=String(change);
      for(const k of change?['change']:['sample','adjust'])option(mode,k,M.modes[k]);
    }
    mode.value=f.mode;mode.disabled=change;
    why.parentNode.hidden=f.mode==='sample';
    if(why.value!==(f.why||''))why.value=f.why||'';
    const actual=Object.fromEntries(M.settings.map(k=>[k,$('exp'+k[0].toUpperCase()+k.slice(1)).valueAsNumber]));
    const diff=changes(src,actual);
    delta.textContent=change?'原批 '+src.batch+' · 请填新批号并重新添加用料':!M.sameMaterials(src,{field:f})?'用料已变化，不能提交同批复测':diff.length?diff.join(' · '):'沿用原料，请核对本次实测条件';
  }
  let returning;
  function afterTrial(trial){
    if(!trial.repair)return;
    const b=M.activeBatches(P.data().state).find(b=>b.id===trial.repair.batch),issue=b?.issues.find(i=>i.i===trial.repair.i);
    if(!issue||!M.unresolved(issue)){
      alert('试验已保存。原异常已重判或已复核，请核对最新记录。');return;
    }
    returning={b,issue,uid:trial.uid};
    P.life.jumpIssue(b,issue.i,true);
    returning=null;
  }
  banner();
  function historyCell(cell,t){
    if(!P.live()||!t.uid)return;
    const b=button(cell,'第 '+rank(P.data().trials,t)+' 次',()=>open(null,'',t.uid));b.className='field-link';
  }
  let resume=null;
  const returnBar=add(document.body,'div',null,'field-actions lot-return');
  const goHome=()=>{
    const dest=resume;
    if(!dest||dest.doc!==P.data()||P.changing())return false;
    if(!P.save()){alert('请先保存当前工程并检查空间或版本。');return true;}
    resume=null;returnBar.hidden=true;
    open(null,dest.query,dest.uid,dest);return true;
  };
  returnBar.hidden=true;
  const back=button(returnBar,'返回原批次',goHome,true);
  button(returnBar,'收起',()=>{resume=null;reflect();});
  function reflect(){
    if(resume&&(resume.doc!==P.data()||!['quality','trace','history','trend','doe','evaluate','analysis'].includes(document.body.dataset.view)))resume=null;
    returnBar.hidden=!resume;document.body.classList.toggle('lot-journey',!!resume);
  }
  new MutationObserver(reflect).observe(document.body,{attributes:true,attributeFilter:['data-view']});
  document.addEventListener('desk-context',()=>{resume=null;reflect();});
  function handleBack(){
    const dlg=[...document.querySelectorAll('dialog[open]')].at(-1);
    return dlg?!!dlg.batchBack?.():goHome();
  }
  function open(archive=null,query='',uid='',dest=null){
    const doc=archive||P.data();
    if(!doc){alert('请先打开或新建工程。批次追溯只在所属工程内进行。');w.AnalysisDesk.open('projects');return;}
    resume=null;reflect();
    let exact=typeof query==='object'?query:null,scroll=dest?.scroll||0,limit=dest?.limit||20;
    const groups=index(doc),d=dialog(archive?'归档批次':'批次管理');
    d.classList.add('batch-book');
    const overview=info(d,doc.meta.name+' · '+groups.length+' 批 / '+doc.trials.length+' 次 · 复测不增加计划完成批数');
    const list=add(d,'div'),detail=add(d,'div');
    const strip=add(list,'div',null,'lot-strip');
    function counters(){
      strip.replaceChildren();
      const bucket=[['有待办',g=>g.pending],['待复测',g=>g.check?.reason==='待复测'],['待整改',g=>g.issues.some(a=>M.unresolved(a.issue))],['缺证据',g=>g.gaps.length]];
      for(const [title,fn] of bucket){
        const b=button(strip,title+' '+groups.filter(fn).length,()=>{
          filter.value=filter.value===title?'全部':title;filter.onchange();
        });
        b.setAttribute('aria-pressed',String(title===filter.value));
      }
    }
    d.addEventListener('close',()=>{
      if(!archive&&doc===P.data()&&document.body.dataset.view==='projects')w.AnalysisDesk.render('projects');
    });
    const rail=add(list,'div',null,'lot-rail');
    if(!archive){
      const actions=bar(rail);
      button(actions,'新批次快录',()=>{
        if(!confirm('开始新批次？将清空当前计划下的试验草稿，保留已保存记录。'))return;
        T.restore();w.FieldSession.changed();d.close();F.quick();
      },true);
      button(actions,'扫码追溯',()=>{d.close();F.scan();});
    }
    const fields=add(rail,'div',null,'lot-filters');
    const search=input(fields,'查批次与用料');search.type='search';search.placeholder='批号、物料码或跟进人';search.value=exact?'':query;
    const filter=input(fields,'批次状态','select');
    for(const v of ['全部','跟进中','暂停','结束','需重新跟进','有待办','待复测','待整改','缺证据'])option(filter,v,v);
    if(dest){filter.value=dest.status;search.value=dest.search;}
    function depart(t){
      if(!t?.uid||archive)return;
      resume={doc,uid:t.uid,status:filter.value,search:search.value,query:exact||search.value,scroll,limit,y:d.scrollTop};
      back.textContent='返回原批次 · 第 '+rank(doc.trials,t)+' 次';
      requestAnimationFrame(reflect);
    }
    const trace=add(list,'div',null,'lot-query');
    const count=info(list,''),cards=add(list,'div');
    const hit=m=>m.name===exact.name&&m.kind===exact.kind&&(!exact.code||m.code===exact.code)&&(!exact.lot||m.lot===exact.lot);
    const matchRow=t=>t.field?.materials?.some(hit);
    function showTrace(m){
      exact=m;search.value='';filter.value='全部';limit=20;render();d.scrollTop=0;
    }
    function render(){
      counters();overview.hidden=false;cards.replaceChildren();detail.hidden=true;list.hidden=false;
      trace.replaceChildren();
      if(exact){
        info(trace,[exact.lot?'精确追溯':'未指定原料批号 · 仅列候选',exact.name,exact.code,exact.lot].filter(Boolean).join(' · '));
        button(trace,'取消追溯限定',()=>{exact=null;render();});
      }
      const q=search.value.trim().toLowerCase(),matches=groups.filter(g=>(!exact||g.materials.some(hit))&&g.search.includes(q)&&
        (filter.value==='全部'||(filter.value==='有待办'?g.pending:filter.value==='待复测'?g.check?.reason==='待复测':
          filter.value==='缺证据'?g.gaps.length:filter.value==='需重新跟进'?g.reopen:
          filter.value==='待整改'?g.issues.some(a=>M.unresolved(a.issue)):g.status===filter.value)));
      count.textContent=matches.length?'匹配 '+matches.length+' 批':'没有匹配批次';
      let n=0;
      function page(){
        for(const g of matches.slice(n,limit)){
          const card=add(cards,'article',null,'lot-card'),t=g.root;
          add(card,'strong',t.batch+(t.example?' · 示例':'')+'　'+g.status);
          info(card,[g.task,t.formulaId&&'F'+t.formulaId,g.check?.owner||g.note?.owner,g.check?.due&&'到期 '+g.check.due,stamp(g.rows.at(-1).time),t.uid?.slice(0,6)].filter(Boolean).join(' · '));
          const lots=[...new Set(g.materials.map(x=>x.lot||x.code||x.name))];
          if(exact)info(card,'匹配试次 · '+g.rows.flatMap((t,i)=>matchRow(t)?['第 '+(i+1)+' 次']:[]).join('、'));
          else if(lots.length)info(card,'用料 · '+lots.slice(0,3).join('、')+(lots.length>3?' 等 '+lots.length+' 项':''));
          const latest=g.rows.at(-1);
          info(card,'最近 · '+latest.dry+' g/m² · 缺陷率 '+latest.defect+'%'+(g.check?.reason?' · '+g.check.reason:''));
          if(g.reopen)info(card,'结束后需重新跟进');
          info(card,g.rows.length+' 次 · DOE '+new Set(g.points.map(a=>a.p)).size+' 点 · 待办 '+g.pending);
          button(bar(card),'批次详情',()=>{scroll=d.scrollTop;show(g);},true);
        }
        n=limit;
        if(n<matches.length){const b=button(cards,'更多批次',()=>{b.remove();limit+=20;page();});}
      }
      page();
    }
    d.batchBack=()=>{
      if(!list.hidden)return false;
      render();d.scrollTop=scroll;return true;
    };
    d.addEventListener('cancel',e=>{if(d.batchBack())e.preventDefault();});
    const descendants=new Map();
    for(const group of groups)if(group.root.mode==='change'){
      const key=group.root.originTrial;
      if(!descendants.has(key))descendants.set(key,[]);
      descendants.get(key).push(group);
    }
    function show(g,focusId){
      overview.hidden=true;
      list.hidden=true;detail.hidden=false;detail.replaceChildren();d.scrollTop=0;
      const root=g.root;
      const top=bar(detail);
      button(top,'返回批次列表',d.batchBack);
      add(top,'small',doc.meta.name,'lot-project');
      if(!archive){add(top,'small','','lot-store').dataset.lotBackup='';w.ProjectStore.notify();}
      add(detail,'h3',root.batch+' · '+g.rows.length+' 次');
      info(detail,[g.task||'独立试验',root.formulaId&&'F'+root.formulaId,g.status,'待办 '+g.pending,root.uid?.slice(0,8)].filter(Boolean).join(' · '));
      const latest=g.rows.at(-1),hero=add(detail,'div',null,'lot-hero');
      for(const [label,value] of [['干涂量 g/m²',latest.dry],['缺陷率 %',latest.defect],['线速 m/min',latest.speed]]){
        const cell=add(hero,'div');add(cell,'small',label);add(cell,'strong',value);
      }
      const quick=bar(detail);quick.classList.add('lot-next');
      if(!archive&&usable(latest)&&!latest.example){
        const next=g.issues.find(a=>M.missing(doc,a.issue)||M.unresolved(a.issue));
        if(next)button(quick,M.missing(doc,next.issue)?'核对整改证据':'继续处理异常',()=>{
          depart(find(doc,next.uid));d.close();P.life.jumpIssue(next.b,next.issue.i,true);
        },true);
        else if(g.check?.reason&&g.status==='跟进中')button(quick,'复测最新试次',()=>{if(repeat(latest))d.close();},true);
        if(latest.uid)button(quick,'最新试次拍照',()=>F.photos(latest.uid,null,updatePhotos));
      }
      const who=g.check?.owner||g.note?.owner,when=g.check?.due||g.note?.due;
      if(who||when)info(detail,[who&&'跟进 '+who,when&&'到期 '+when,!g.note?.owner&&who&&'跟进人来自计划',!g.note?.due&&when&&'日期来自计划'].filter(Boolean).join(' · '));
      if(g.note?.note)info(detail,g.note.note);
      const check=g.check;
      if(check){
        if(check.reason)info(detail,'批次待办 · '+check.reason+'，请复测或记录处置依据。');
        if(check.points.length)info(detail,'测点待核 · '+check.points.join('、'));
        for(const b of check.rechecks){
          const t=find(doc,b.trialRef.uid);
          const title='第 '+rank(doc.trials,t)+' 次 · '+({dry:'干涂量',film:'湿膜',defect:'缺陷率'})[b.input.metric]+' · 工况待核';
          if(archive)info(detail,title);
          else button(bar(detail),title,()=>{depart(t);d.close();P.life.jumpIssue(b,1,true);});
        }
        for(const e of doc.state.lotDecisions||[])if(g.rows.some(t=>t.uid===e.uid))info(detail,stamp(e.time)+' · '+(e.result==='stop'?'终止验证':'人工核实')+' · '+e.note);
        if(!archive){
          const actions=bar(detail);
          button(actions,'本批历史与趋势',()=>{depart(latest);doc.state.filter={scope:'matched',root:root.uid};P.mark();d.close();w.AnalysisDesk.open('history');});
          if(check.reason&&!check.issues.length&&!check.points.length&&!check.gaps.length)button(actions,'记录处置',()=>{
            const pop=dialog('批次处置'),kind=input(pop,'处理方式','select');
            option(kind,'stop','终止验证 · 不作合格判定');
            if(check.last.repeatOf&&check.reason==='待复测'&&g.rows.some(t=>t!==check.last&&M.sameMaterials(t,check.last)))option(kind,'verified','已有复测 · 人工核实');
            const note=input(pop,'处置依据','textarea',180);
            info(pop,'保留原始判定。人工处理仅结束此项待办，不作为合格放行依据。');
            button(bar(pop),'确认处置',()=>{
              if(!note.value.trim())return alert('请填写处置依据。');
              const prev=doc.state.lotDecisions;
              doc.state.lotDecisions=[...prev||[],{uid:check.last.uid,result:kind.value,note:note.value.trim(),time:M.now()}];
              if(!P.save(true)){doc.state.lotDecisions=prev;return alert('未能保存处置，请检查项目状态。');}
              pop.close();Object.assign(g,index(doc).find(x=>x.root===root));show(g);
            },true);pop.showModal();
          });
        }
      }
      if(!archive&&usable(root)&&!root.example&&!root.plan?.example){
        const box=add(detail,'details',null,'lot-card');
        add(box,'summary','批次信息 · '+(g.note?.owner||'设置跟进人及状态'));
        const owner=input(box,'批次跟进人','input',32),due=input(box,'批次到期日'),status=input(box,'跟进状态','select'),note=input(box,'批次备注','textarea',240);
        for(const v of ['跟进中','暂停','结束'])option(status,v,v);
        due.type='date';due.value=g.note?.due||'';
        owner.value=g.note?.owner||'';note.value=g.note?.note||'';status.value=g.status;
        const draftKey='coating.lot.edit.1642.'+doc.meta.id+'.'+root.uid,basis=g.note?.time||'';
        const hint=info(box,'');
        try{
          const draft=JSON.parse(sessionStorage.getItem(draftKey));
          if(draft&&draft.basis===basis){
            due.value=draft.due||'';owner.value=draft.owner;note.value=draft.note;status.value=draft.stage;
            hint.textContent='已恢复本标签页草稿，请核对后保存。';box.open=true;
          }
        }catch{}
        box.oninput=()=>{
          try{
            sessionStorage.setItem(draftKey,JSON.stringify({basis,due:due.value,owner:owner.value,note:note.value,stage:status.value}));
            hint.textContent='本标签页已暂存，保存后写入工程。';
          }catch{hint.textContent='无法暂存，请及时保存。';}
        };
        const store=()=>{
          if(!due.validity.valid||due.value&&!/^\d{4}-\d\d-\d\d$/.test(due.value))return alert('请核对日期。');
          if(status.value==='结束'&&g.pending)return alert('本批仍有待办，请先核对试次、测点和整改记录。');
          const history=[...g.note?.history||[]];
          if(g.note){const {time,stage,owner,note,due}=g.note;history.push({time,stage,owner,note,due});}
          const entry={id:root.uid,due:due.value,history,owner:owner.value.trim(),note:note.value.trim(),stage:status.value,time:M.now()};
          try{F.save(doc,'lotNotes',[...(doc.lotNotes||[]).filter(n=>n.id!==root.uid),entry]);}
          catch(e){return alert(e.message);}
          try{sessionStorage.removeItem(draftKey);}catch{}
          Object.assign(g,index(doc).find(a=>a.root===root));show(g);
        };
        button(bar(box),'保存批次信息',store,true);
        if(g.reopen)button(bar(detail),'恢复跟进',()=>{
          if(confirm('该批次结束后出现待办，确认恢复跟进并保存当前批次信息？')){status.value='跟进中';store();}
        },true);
      }else info(detail,[g.note?.owner,!usable(root)&&'历史记录缺少唯一编号，仅供查阅'].filter(Boolean).join(' · '));
      if(g.note?.history?.length){
        const history=add(detail,'details',null,'lot-log');
        add(history,'summary','跟进历史 · '+g.note.history.length);
        for(const v of [...g.note.history].reverse())info(history,[stamp(v.time),v.stage,v.owner,v.due,v.note].filter(Boolean).join(' · '));
      }
      if(g.pending&&g.status==='结束')info(detail,'结束后出现待办，请恢复跟进，复核后再结束。');
      for(const b of M.activeBatches(doc.state).filter(b=>b.input.single&&!b.issues.length&&!g.check?.rechecks.includes(b)&&g.rows.some(t=>t.uid===b.trialRef.uid))){
        const s='第 '+rank(doc.trials,find(doc,b.trialRef.uid))+' 次 · '+({dry:'干涂量',film:'湿膜',defect:'缺陷率'})[b.input.metric]+' · 规格内';
        if(archive)info(detail,s);else button(bar(detail),s,()=>{depart(find(doc,b.trialRef.uid));d.close();P.life.jumpIssue(b,1,true);});
      }
      for(const {issue,b,uid} of g.issues){
        const s='第 '+rank(doc.trials,find(doc,uid))+' 次 · 异常 #'+issue.i+' · '+(issue.log.at(-1)?.status||'待处理')+(M.missing(doc,issue)?' · 证据缺失':'');
        if(archive)info(detail,s);else button(bar(detail),s,()=>{depart(find(doc,uid));d.close();P.life.jumpIssue(b,issue.i,true);});
      }
      function updatePhotos(){
        if(!d.open)return;
        const counts=new Map();
        for(const p of doc.photos||[])counts.set(p.trial,(counts.get(p.trial)||0)+1);
        for(const btn of detail.querySelectorAll('[data-photo-trial]'))btn.textContent='照片 '+(counts.get(btn.dataset.photoTrial)||0);
      }
      const byUid=new Map(doc.trials.map(t=>[t.uid,t])),byPoint=new Map();
      for(const point of g.points){
        const uid=point.m.trialId;
        if(!byPoint.has(uid))byPoint.set(uid,[]);
        byPoint.get(uid).push(point);
      }
      const compact=matchMedia('(max-width:850px)').matches;
      g.rows.slice().reverse().forEach((t,j)=>{
        const fold=j>0&&(g.rows.length>20||g.rows.length>3&&compact);
        const a=add(detail,fold?'details':'article',null,'lot-card'+(fold?' lot-compact':'')),n=g.rows.length-j,prev=g.rows[n-2];
        if(t.uid)a.dataset.trial=t.uid;
        if(fold)a.open=!!focusId&&focusId===t.uid;
        add(a,fold?'summary':'strong','第 '+n+' 次 · '+(M.modes[t.mode]||(t.repeatOf?'历史复测':'首试'))+' · '+(fold?t.dry+' g/m² · '+t.defect+'%':stamp(t.time)));
        if(fold&&!a.open&&g.rows.length>20){
          a.ontoggle=()=>{if(a.open){a.ontoggle=null;populate(a,t,prev,fold);}};
        }else populate(a,t,prev,fold);
      });
      function populate(a,t,prev,fold){
        if(fold)info(a,stamp(t.time));
        const src=t.originTrial&&byUid.get(t.originTrial);
        if(src)info(a,['来自 '+src.batch+' 第 '+rank(doc.trials,src)+' 次',...changes(src,t),t.why].filter(Boolean).join(' · '));
        if(src&&t.mode==='change')button(bar(a),'查看来源批',()=>show(groups.find(g=>g.root.uid===id(src))));
        for(const next of descendants.get(t.uid)||[])button(bar(a),'查看换料批 · '+next.root.batch,()=>show(next));
        if(exact&&matchRow(t))add(a,'strong','原料匹配','lot-hit');
        info(a,'干涂量 '+t.dry+' g/m² · 缺陷率 '+t.defect+'% · '+({stable:'稳定',unstable:'失稳',retest:'待复测'}[t.status]||t.status));
        if(prev){
          const delta=k=>Number((t[k]-prev[k]).toPrecision(6));
          info(a,'较上次 · 干涂量 '+delta('dry')+' g/m² · 缺陷率 '+delta('defect')+' 个百分点');
        }
        info(a,[t.speed+' m/min',t.width+' mm',t.flow+' mL/min','湿厚 '+t.wet+' μm','间隙 '+t.gap+' μm',t.note].filter(Boolean).join(' · '));
        w.FieldSession.calculation(a,t);
        if(!archive)w.FieldSession.materialReview(a,t.field?.materials||[],t.formulaId);
        for(const m of t.field?.materials||[]){
          const s=[m.name,m.alias,m.code,m.lot||'未记原料批号'].filter(Boolean).join(' · ');
          button(bar(a),s,()=>showTrace(m)).title='查找本工程使用记录';
          w.MaterialTrace.card(a,m);
        }
        for(const {x,p,m,rev} of byPoint.get(t.uid)||[]){
          const title='DOE '+x.id.slice(0,6)+' · '+p.id+' / 版本 '+rev+(rev===p.log.length?'':' · 历史');
          if(archive)info(a,title);else button(bar(a),title,()=>{depart(t);d.close();P.openSource(x.id,p.id);});
        }
        const actions=bar(a);
        if(!archive&&usable(t)&&!t.example&&!t.plan?.example){
          if(g.status==='跟进中')button(actions,'同批复测',()=>{if(repeat(t))d.close();},true);
          if(g.status==='跟进中')button(actions,'调参验证',()=>{if(repeat(t,'adjust'))d.close();});
          button(actions,'换料新批',()=>{if(repeat(t,'change'))d.close();});
          button(actions,'单次规格核对',()=>single(t,d,()=>depart(t)));
          button(actions,'与本次同工况',()=>{depart(t);doc.state.filter={scope:'matched',root:root.uid,process:M.processKey(t)};P.mark();d.close();w.AnalysisDesk.open('history');});
          button(actions,'关联质量分析',()=>{depart(t);d.close();quality(t);});
        }
        if(t.uid){
          const label=()=>'照片 '+(doc.photos||[]).filter(x=>x.trial===t.uid).length;
          const pic=button(actions,label(),()=>F.photos(t.uid,archive,updatePhotos));
          pic.dataset.photoTrial=t.uid;
        }
      }
    }
    let wait=0;search.oninput=()=>{clearTimeout(wait);wait=setTimeout(()=>{if(!detail.hidden)return;limit=20;render();d.scrollTop=0;},160);};
    filter.onchange=()=>{limit=20;render();d.scrollTop=0;};
    const target=uid&&groups.find(g=>g.rows.some(t=>t.uid===uid));
    if(target)show(target,uid);else render();
    d.showModal();
    if(target&&dest)d.scrollTop=dest.y;
    else if(target&&target.rows.at(-1).uid!==uid)[...detail.querySelectorAll('[data-trial]')].find(a=>a.dataset.trial===uid)?.scrollIntoView({block:'center'});
  }
  function single(t,parent,depart,metricKey){
    const doc=P.data(),d=dialog('单次规格核对');
    info(d,label(doc,t));
    add(d,'strong','按原试次核对 · '+t.speed+' m/min · '+t.width+' mm · '+t.wet+' μm'+(t.formulaId?' · F'+t.formulaId:''));
    const diff=M.trialDifference(t,w.ProcessLink.shared());
    if(diff)info(d,'实测 / 当前全局 · '+diff+'。核对不改动全局参数。');
    if(!t.process)info(d,'旧试次未记录辅助物性，仅使用原试次实测值。');
    const metric=input(d,'核对指标','select');
    for(const [k,title] of [['dry','干涂量 g/m²'],['film','湿膜厚度 μm'],['defect','缺陷率 %']])option(metric,k,title);
    const priorHint=add(d,'p','','ax-error');
    const reading=add(d,'strong'),row=add(d,'div',null,'field-pair');
    const low=input(row,'规格下限'),high=input(row,'规格上限');
    for(const f of [low,high]){f.type='number';f.step='any';f.inputMode='decimal';}
    const result=info(d,'');result.setAttribute('role','status');
    const current=()=>M.activeBatches(doc.state).find(b=>b.input.single&&b.trialRef.uid===t.uid&&b.input.metric===metric.value);
    const values=()=>({single:true,batch:t.batch,metric:metric.value,text:String(t[metric.value==='film'?'wet':metric.value]),low:low.value,high:high.value});
    const preview=()=>{
      if(low.validity.badInput||high.validity.badInput)throw Error('请核对输入。');
      const q=M.quality(values());
      result.textContent=q.out.length?'超规格，保存后进入异常追溯。':'规格内，仅代表该次读数。';
      return q;
    };
    function update(){try{preview();}catch(e){result.textContent=e.message;}}
    metric.onchange=()=>{
      const prior=current();
      const issue=prior&&M.singleIssue(prior,t);
      priorHint.hidden=!issue;
      priorHint.textContent=issue?issue+'。保存后生成新判定，原版保留。':'';
      reading.textContent='实测 '+values().text+' · '+metric.selectedOptions[0].textContent;
      low.value=prior?.input.low??'';high.value=prior?.input.high??'';update();
    };
    low.oninput=high.oninput=update;
    if(metricKey)metric.value=metricKey;
    metric.onchange();
    info(d,'读取本次实测，不生成连续样本。相同指标修改规格会保留历史版本。');
    button(bar(d),'保存核对',async()=>{
      if(d.inert||!d.open)return;
      try{
        if(P.data()!==doc||P.changing()||find(doc,t.uid)!==t)throw Error('工程或试次已切换，请重新核对。');
        const q=preview(),v=values(),prior=current(),s=doc.state;
        const issue=prior&&M.singleIssue(prior,t);
        if(prior&&!issue&&+prior.input.text===q.x[0]&&prior.input.low===v.low&&prior.input.high===v.high){
          depart();d.close();parent?.close();P.life.jumpIssue(prior,1,true);return;
        }
        if(prior&&!confirm((issue?'确认按原试次实测工况重新核对？':'确认按新规格重新核对？')+'将保留原判定及处理记录。'))return;
        const ref=w.DecisionModel.trials(doc.trials,doc.meta.context,w.CoatingRoute).matched.find(r=>r.uid===t.uid);
        if(!ref)throw Error('来源试次不匹配。');
        const g=M.trialCondition(t);
        if(g.recipeKey)ref.recipeKey=g.recipeKey;
        const b={id:M.id(),time:M.now(),input:v,trialRef:ref,g,singleSource:1,issues:M.signals(q)};
        const old=s.batches;
        M.revise(prior,b,q);s.batches=[b,...old||[]];
        d.inert=true;result.textContent='正在保存核对记录…';
        await P.commitQuality(()=>{
          if(s.batches[0]===b)s.batches=old;
          if(prior?.replacedBy===b.id)delete prior.replacedBy;
        });
        if(!d.open||P.data()!==doc||w.AccessGate?.unlocked===false)return;
        depart();d.close();parent?.close();P.life.jumpIssue(b,1,true);
      }catch(e){result.textContent=e.message;}
      finally{d.inert=false;}
    },true);
    d.showModal();
  }
  function recheck(b){
    const doc=P.data(),t=find(doc,b.trialRef?.uid);
    if(!t||b.replacedBy||!doc.state.batches.includes(b))return alert('来源或判定已变化，请刷新记录。');
    single(t,null,()=>{},b.input.metric);
  }
  function quality(t){
    w.AnalysisDesk.open('quality');
    const box=document.querySelector('.view.active'),pick=box.querySelector('[aria-label="测量指标"]');
    if(pick&&!['film','defect','dry'].includes(pick.value)){
      pick.value='dry';pick.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const select=box.querySelector('[aria-label="关联历史试验"]');
    const row=select&&[...select.options].find(o=>o.dataset.uid===t.uid);
    if(!row)return alert('当前指标已有设计或示例，或该试次与当前产品不符。请在质量页核对来源。');
    if(!row.selected){select.value=row.value;select.dispatchEvent(new Event('input',{bubbles:true}));}
    if(select.isConnected)select.scrollIntoView({block:'center'});
  }
  function pointSource(dlg,x,i,f,init,changed){
    const doc=P.data(),used=new Set(x.points.flatMap((p,j)=>i===j?[]:p.log.map(m=>m.trialId)));
    const rows=doc.trials.filter(t=>usable(t)&&t.batch.length<=60&&!used.has(t.uid)&&
      M.matchReading(x,{batch:t.batch,actual:{},value:t[x.plan.response]},t)).reverse();
    if(!rows.length)return null;
    const host=add(dlg,'div',null,'pl-grid');dlg.insertBefore(host,f.batch.closest('.pl-grid'));
    const select=input(host,'关联现场试次','select');
    add(host,'small','选择后将替换当前输入。固含及未记录的实测项须另填。');
    select.setAttribute('aria-label','关联现场试次');
    option(select,'','独立录入');
    for(const t of rows)option(select,t.uid,label(doc,t)+(M.modes[t.mode]?' · '+M.modes[t.mode]:''));
    select.value=rows.some(t=>t.uid===init?.trialId)?init.trialId:'';
    select.onchange=()=>{
      const t=find(doc,select.value);
      if(t){
        for(const [k,el] of Object.entries(f)){
          const key=k==='batch'?k:k==='value'?x.plan.response:M.trialMetric(k);
          el.value=key?t[key]??'':'';
        }
      }
      changed();
    };
    return select;
  }
  function verifyPoint(x,i,data,uid){
    if(x.points.some((p,j)=>j!==i&&p.log.some(m=>m.trialId===uid))||
      !M.matchReading(x,M.measurement(x,i,data),find(P.data(),uid)))throw Error('现场读数不符或试次已占用。请重新选择试次或改为独立录入。');
  }
  function trialLink(box,uid){
    const doc=P.data(),t=find(doc,uid);
    if(t)button(bar(box),label(doc,t),()=>open(null,'',uid));
    else info(box,'来源试验已清空，仅保留测点记录。');
  }
  function issueInfo(card,b,issue){
    const doc=P.data(),uid=source(b,issue,designs(doc));
    if(uid)trialLink(card,uid);
    for(const [i,e] of issue.log.entries()){
      if(e.evidence){
        const t=find(doc,e.evidence.uid);
        info(card,'记录 '+(i+1)+' · '+(M.modes[e.evidence.kind]||'历史复测')+' · 复测证据 '+(t?label(doc,t):e.evidence.batch+' · 来源已清空'));
      }
      if(!e.evidence&&e.value!=null)info(card,'记录 '+(i+1)+' · 手动复测值');
      if(e.photos?.length){
        if(e.comparison)info(card,'记录 '+(i+1)+' · '+e.comparison.title+' · '+(e.comparison.note||'未填结论')+'（提交时快照）');
        const row=bar(card);
        info(card,M.proof(doc,e));
        for(const [j,k] of e.photos.entries()){
          const v=e.photoVersions?.[j],p=M.picture(doc,k,v);
          if(p)button(row,'记录 '+(i+1)+' · '+p.type+(v?' · V'+v:''),()=>w.FieldStudio.view(p));
          else info(row,'历史照片已移除');
        }
        if(e.photoDisposition)info(card,'缺图处置 · '+stamp(e.photoDisposition.time)+' · '+e.photoDisposition.note);
        else if(!b.replacedBy&&M.proof(doc,e)==='证据缺失')button(bar(card),'记录缺图处置',()=>{
          const dlg=dialog('缺图处置'),note=input(dlg,'处置说明','textarea',200);
          info(dlg,'请记录缺失原因及替代依据。保留原复核结果与缺失标记，不补造原图。');
          button(bar(dlg),'保存处置',async()=>{
            if(!dlg.open||dlg.inert)return;
            if(!note.value.trim())return alert('请填写处置说明。');
            if(doc!==P.data()||!issue.log.includes(e)||b.replacedBy)return alert('记录已更新，请重新核对。');
            e.photoDisposition={time:M.now(),note:note.value.trim()};
            dlg.inert=true;
            try{
              await P.commitQuality(()=>{delete e.photoDisposition;});
              if(dlg.open&&P.data()===doc&&w.AccessGate?.unlocked!==false){dlg.close();P.life.jumpIssue(b,issue.i,true);}
            }catch(error){alert(error.message);}
            finally{dlg.inert=false;}
          },true);dlg.showModal();
        });
      }
    }
  }
  function evidence(card,b,issue,f){
    const doc=P.data(),t=find(doc,source(b,issue,designs(doc))),metric=b.input.metric;
    const key=({film:'wet',dry:'dry',defect:'defect'})[metric];
    const ref={batch:b.id,i:issue.i};
    let reading,pair;
    const box=add(card,'div',null,'pl-grid');
    if(key&&usable(t)&&!t.example){
      const rows=doc.trials.slice(doc.trials.indexOf(t)+1).filter(r=>id(t)===id(r)&&M.sameMaterials(t,r));
      const type=r=>M.modes[r.mode==='adjust'?'adjust':M.repeatKind(t,r)];
      reading=input(box,'复测证据','select');option(reading,'','手动填写复测值');
      for(const r of rows)option(reading,r.uid,type(r)+' · '+label(doc,r)+' · '+r[key]);
      const hint=info(card,'');
      const describe=()=>{
        const r=find(doc,reading.value);
        hint.textContent=r?type(r)+' · '+[...changes(t,r),r.why,'须人工核对后复核'].filter(Boolean).join(' · '):'手填值会标记为人工录入。';
      };
      const back=returning?.b===b&&returning.issue===issue&&rows.find(r=>r.uid===returning.uid);
      if(back){
        const prior=issue.draft;
        if(!prior?.retest||confirm('用刚保存的试次替换原复测草稿的读数？')){
          issue.draft={...prior,evidenceId:back.uid,retest:String(back[key])};P.mark();
        }
      }
      if(rows.some(r=>r.uid===issue.draft?.evidenceId)){
        reading.value=issue.draft.evidenceId;f.retest.value=find(doc,reading.value)[key];
      }
      describe();
      reading.onchange=()=>{
        describe();
        f.retest.value=find(doc,reading.value)?.[key]??'';f.retest.readOnly=!!reading.value;
        f.retest.dispatchEvent(new Event('input',{bubbles:true}));
      };
      f.retest.readOnly=!!reading.value;
      if(M.unresolved(issue)&&!b.replacedBy)button(bar(card),'发起同批复测',()=>repeat(t,'sample',ref));
    }
    const pairId=p=>p.id||p.a+p.b;
    const groups=M.pairs(doc).filter(p=>!w.FieldSession.stale(doc,p)&&[p.a,p.b].every(k=>{
      const pic=doc.photos.find(x=>x.id===k);
      return t?pic.trial&&id(find(doc,pic.trial))===id(t):!pic.trial&&!b.design&&!b.trialRef;
    }));
    if(groups.length){
      pair=input(box,'整改照片对比','select');option(pair,'','不附照片');
      for(const p of groups)option(pair,pairId(p),pairName(doc,p));
      pair.value=issue.draft?.pairKey||'';
      const preview=bar(card);
      function draw(){
        preview.replaceChildren();
        const group=groups.find(p=>pairId(p)===pair.value);
        if(group)[group.a,group.b].forEach((k,i)=>button(preview,i?'查看 B':'查看 A',()=>w.FieldStudio.view(doc.photos.find(x=>x.id===k))));
      }
      pair.onchange=draw;draw();
    }
    if(!reading&&!pair){box.remove();return;}
    const draft=card.oninput;
    card.oninput=()=>{draft();issue.draft.evidenceId=reading?.value||'';issue.draft.pairKey=pair?.value||'';};
    return ()=>{
      const extra={};
      if(reading?.value){
        const r=find(doc,reading.value);
        if(!r||r[key]!==f.retest.valueAsNumber||id(t)!==id(r)||!M.sameMaterials(t,r))throw Error('请重新核对复测试次。');
        const kind=r.mode==='adjust'?'adjust':M.repeatKind(t,r);
        if(kind==='adjust'&&!confirm('此项为调参验证，工况有变化。确认作为整改验证证据？'))throw Error('已取消，请重新核对证据。');
        extra.evidence={uid:r.uid,batch:r.batch,time:r.time,metric,kind};
      }
      const group=groups.find(p=>pairId(p)===pair?.value);
      if(group){
        if(!M.pairs(doc).includes(group)||w.FieldSession.stale(doc,group))throw Error('对比组已变化，请刷新追溯页后重新选择。');
        extra.photos=[group.a,group.b];
        extra.photoVersions=extra.photos.map(k=>M.picture(doc,k).version||1);
        extra.comparison={title:pairName(doc,group).slice(0,220),note:group.note};
      }
      return extra;
    };
  }
  function photoLabel(doc,p,t=find(doc,p.trial)){
    return t?t.batch+' · 第 '+rank(doc.trials,t)+' 次 · '+t.uid.slice(0,6):p.batch||'';
  }
  function pairName(doc,p){
    return p.title||[p.a,p.b].map(k=>doc.photos.find(v=>v.id===k)?.type).join(' → ')+(p.time?' · '+stamp(p.time):'');
  }
  function comparisons(host,doc,archive,draw){
    host.replaceChildren();
    M.pairs(doc).forEach((p,i)=>{
      const row=bar(host);
      button(row,(i+1)+' · '+pairName(doc,p)+(w.FieldSession.stale(doc,p)?' · 待复核':''),()=>w.FieldStudio.compare(doc,archive,'',draw,p));
      if(!archive)button(row,'移除此组',()=>{
        if(doc!==P.data()||!confirm('移除本组对比？照片和已附到整改记录的照片引用会保留。'))return;
        const keep=M.pairs(doc).filter(x=>x!==p),prev=doc.photoHistory;
        doc.photoHistory=keep.slice(1);
        try{P.savePart('photoPair',keep[0]||null);draw();}
        catch(e){doc.photoHistory=prev;alert(e.message);}
      });
    });
  }
  function summary(article,doc){
    const groups=index(doc).filter(g=>!g.root.example&&!g.root.plan?.example);
    if(!groups.length)return;
    const sum=fn=>groups.reduce((n,g)=>n+fn(g),0);
    add(article,'h3','批次追溯');
    const evidence=M.activeBatches(doc.state).filter(b=>!b.demo).flatMap(b=>b.issues.flatMap(i=>i.log.filter(e=>e.photos?.length)));
    if(evidence.length){
      const proof=new Map();
      for(const e of evidence){const k=M.proof(doc,e);proof.set(k,(proof.get(k)||0)+1);}
      add(article,'p','整改照片 · '+[...proof].map(([k,v])=>k+' '+v+' 项').join(' · '));
    }
    const rows=groups.flatMap(g=>g.rows);
    add(article,'p','缺陷率 · 按批次 '+Number(M.average(rows,'defect').toPrecision(6))+'% · 按试次 '+Number((rows.reduce((n,r)=>n+r.defect,0)/rows.length).toPrecision(6))+'% · 未按产量加权');
    add(article,'p','原样复测 '+rows.filter(r=>r.mode==='sample').length+' 次 · 调参验证 '+rows.filter(r=>r.mode==='adjust').length+' 次 · 换料新批 '+rows.filter(r=>r.mode==='change').length+' 批 · 历史未分类复测 '+rows.filter(r=>r.repeatOf&&!r.mode).length+' 次');
    const points=new Set(groups.flatMap(g=>g.points.map(a=>a.p)));
    const linked=[...points].filter(p=>p.log.at(-1)?.trialId&&!p.log.at(-1).detached).length;
    add(article,'p',groups.length+' 批 · 复测 '+sum(g=>g.rows.length-1)+' 次 · 有原料批号 '+sum(g=>+g.materials.some(m=>m.lot))+' 批 · 当前关联 DOE '+linked+' 点 · 批次待办 '+sum(g=>g.pending)+' 项');
  }
  function detach(){
    const doc=P.data(),undo=[];
    function set(o,k,value){
      const old=o[k];undo.push(()=>{if(old===undefined)delete o[k];else o[k]=old;});o[k]=value;
    }
    function clear(field){
      if(field)for(const k of ['repeatOf','originTrial','repair','mode','why'])if(field[k]!=null)set(field,k,undefined);
      if(field?.undo)clear(field.undo.field);
    }
    if(doc){
      set(doc,'lotNotes',[]);set(doc.state,'lotDecisions',[]);clear(T.field());
      for(const draft of doc.state.taskDrafts?.values()||[])clear(draft.field);
      for(const x of designs(doc))for(const p of x.points){
        if(p.draft?.trialId)set(p.draft,'trialId','');
        for(const m of p.log)if(m.trialId)set(m,'detached',true);
      }
      for(const b of doc.state.batches||[])if(b.input.single)set(b,'detached',true);
      for(const b of doc.state.batches||[])for(const issue of b.issues){
        if(issue.draft?.evidenceId){
          set(issue.draft,'evidenceId','');set(issue.draft,'retest','');
        }
        for(const e of issue.log)if(e.evidence)set(e.evidence,'detached',true);
      }
    }
    return ()=>{for(const fn of undo.reverse())fn();};
  }
  return {open,recheck,handleBack,rank,stage,badgePhrase,classify,afterTrial,photoLabel,repeat,banner,historyCell,pointSource,verifyPoint,trialLink,issueInfo,evidence,comparisons,pairName,summary,detach};
})();
