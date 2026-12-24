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
    return xs.find(x=>x.id===b.design)?.points[issue.i-1]?.log[(ref.rev||1)-1]?.trialId;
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
    const pending=g=>g.issues.filter(a=>M.unresolved(a.issue)).length;
    for(const g of groups.values()){
      g.pending=pending(g);g.note=doc.lotNotes?.find(n=>n.id===g.root.uid);
      g.status=g.note?.stage||'跟进中';
      g.task=doc.state.tasks?.find(v=>v.id===g.root.taskId)?.title;
      g.materials=g.rows.flatMap(t=>t.field?.materials||[]);
      g.search=[g.root.batch,g.task,g.root.formulaId&&'F'+g.root.formulaId,g.note?.owner,g.note?.note,
        ...g.rows.map(t=>t.uid),...g.materials.flatMap(m=>[m.name,m.cas,m.lot,m.code,m.alias])].join(' ').toLowerCase();
    }
    return [...groups.values()].reverse();
  }
  function repeat(t){
    const doc=P.data(),g=w.ProcessLink.shared();
    if(!doc||P.changing()||!find(doc,t.uid)||!usable(t)||t.example||t.plan?.example)return false;
    if(stage(doc,id(t))!=='跟进中'){alert('请在批次管理中先恢复跟进。');return false;}
    if(g.trialDemo||(g.formulaId??null)!==(t.formulaId??null)||(g.recipeKey||'')!==(t.recipeKey||'')||
      (t.run_id&&w.CoatingRoute.read()?.run_id!==t.run_id)){
      alert('请先切回本批的正式配方和路线，或另建独立批次。');return false;
    }
    if(!confirm('复测 '+t.batch+'？沿用该次工况和用料，清空实测结果。将替换对应计划下的草稿。'))return false;
    P.life.syncTasks();
    const el=$('expTask');el.value=t.taskId||'';
    if(el.value!==(t.taskId||'')){P.life.syncTasks();alert('计划已变更。');return false;}
    el.dispatchEvent(new Event('change'));
    const prev=T.capture(),field={repeatOf:id(t),source:'同批复测 · 参考第 '+rank(doc.trials,t)+' 次',materials:structuredClone(t.field?.materials||[])};
    delete prev.field.undo;
    if(!prev.plan)field.undo=prev;
    T.restore({plan:t.plan||null,field,values:[t.batch,t.speed,t.flow,t.width,'',t.wet,'','','retest',''].map(String)});
    w.FieldSession.changed();F.quick();return true;
  }
  const exit=button($('expForm').querySelector('.trial-strip'),'退出复测',()=>{
    if(!confirm('退出复测并恢复之前的草稿？没有旧草稿时将清空本次输入。'))return;
    T.restore(T.field().undo);w.FieldSession.changed();
  });
  function banner(){
    exit.hidden=!T.field().repeatOf;$('expBatch').readOnly=!exit.hidden;
  }
  banner();
  function historyCell(cell,t){
    if(!P.live()||!t.uid)return;
    const b=button(cell,'第 '+rank(P.data().trials,t)+' 次',()=>open(null,'',t.uid));b.className='field-link';
  }
  function open(archive=null,query='',uid=''){
    const doc=archive||P.data();
    if(!doc){alert('请先打开或新建工程。批次追溯只在所属工程内进行。');w.AnalysisDesk.open('projects');return;}
    const groups=index(doc),d=dialog(archive?'归档批次':'批次管理');
    d.classList.add('batch-book');
    info(d,doc.meta.name+' · '+groups.length+' 批 / '+doc.trials.length+' 次 · 复测不增加计划完成批数');
    const list=add(d,'div'),detail=add(d,'div');
    d.addEventListener('close',()=>{
      if(!archive&&doc===P.data()&&document.body.dataset.view==='projects')w.AnalysisDesk.render('projects');
    });
    const search=input(list,'查批次与用料');search.type='search';search.placeholder='批号、原料批号、物料码、牌号或跟进人';search.value=query;
    const filter=input(list,'批次状态','select');
    for(const v of ['全部','跟进中','暂停','结束','有待办'])option(filter,v,v);
    const count=info(list,''),cards=add(list,'div');
    if(!archive)button(bar(list),'新批次快录',()=>{
      if(!confirm('开始独立新批次？将清空当前计划下的试验草稿，保留已保存记录。'))return;
      T.restore();w.FieldSession.changed();d.close();F.quick();
    },true);
    function render(){
      cards.replaceChildren();detail.hidden=true;list.hidden=false;
      const q=search.value.trim().toLowerCase(),matches=groups.filter(g=>g.search.includes(q)&&
        (filter.value==='全部'||(filter.value==='有待办'?g.pending:g.status===filter.value)));
      count.textContent=matches.length?'匹配 '+matches.length+' 批':'没有匹配批次';
      let n=0;
      function page(){
        for(const g of matches.slice(n,n+20)){
          const card=add(cards,'article',null,'lot-card'),t=g.root;
          add(card,'strong',t.batch+(t.example?' · 示例':'')+'　'+g.status);
          info(card,[g.task,t.formulaId&&'F'+t.formulaId,g.note?.owner,stamp(t.time),t.uid?.slice(0,6)].filter(Boolean).join(' · '));
          const lots=[...new Set(g.materials.map(x=>x.lot||x.code||x.name))];
          if(lots.length)info(card,'用料 · '+lots.join('、'));
          info(card,g.rows.length+' 次 · DOE '+new Set(g.points.map(a=>a.p)).size+' 点 · 待办 '+g.pending);
          button(bar(card),'批次详情',()=>show(g),true);
        }
        n+=20;
        if(n<matches.length){const b=button(cards,'更多批次',()=>{b.remove();page();});}
      }
      page();
    }
    function show(g){
      list.hidden=true;detail.hidden=false;detail.replaceChildren();d.scrollTop=0;
      const root=g.root;
      button(bar(detail),'返回批次列表',()=>{render();d.scrollTop=0;});
      add(detail,'h3',root.batch+' · '+g.rows.length+' 次');
      info(detail,[g.task||'独立试验',root.formulaId&&'F'+root.formulaId,g.status,'待办 '+g.pending,root.uid?.slice(0,8)].filter(Boolean).join(' · '));
      if(g.note?.note)info(detail,g.note.note);
      if(!archive&&usable(root)&&!root.example&&!root.plan?.example){
        const box=add(detail,'details',null,'lot-card');
        add(box,'summary','批次信息 · '+(g.note?.owner||'设置跟进人及状态'));
        const owner=input(box,'批次跟进人','input',32),status=input(box,'跟进状态','select'),note=input(box,'批次备注','textarea',240);
        for(const v of ['跟进中','暂停','结束'])option(status,v,v);
        owner.value=g.note?.owner||'';note.value=g.note?.note||'';status.value=g.status;
        button(bar(box),'保存批次信息',()=>{
          if(status.value==='结束'&&g.pending)return alert('仍有未复核的关联异常，请先完成整改。');
          const entry={id:root.uid,owner:owner.value.trim(),note:note.value.trim(),stage:status.value,time:M.now()};
          try{F.save(doc,'lotNotes',[...(doc.lotNotes||[]).filter(n=>n.id!==root.uid),entry]);}
          catch(e){return alert(e.message);}
          g.note=entry;g.status=entry.stage;g.search=index(doc).find(a=>a.root===root).search;show(g);
        },true);
      }else info(detail,[g.note?.owner,!usable(root)&&'历史记录缺少唯一编号，仅供查阅'].filter(Boolean).join(' · '));
      if(g.pending&&g.status==='结束')info(detail,'结束后出现待办，请恢复跟进，复核后再结束。');
      for(const {issue,b,uid} of g.issues){
        const s='第 '+rank(doc.trials,find(doc,uid))+' 次 · 异常 #'+issue.i+' · '+(issue.log.at(-1)?.status||'待处理');
        if(archive)info(detail,s);else button(bar(detail),s,()=>{d.close();P.life.jumpIssue(b,issue.i,true);});
      }
      g.rows.slice().reverse().forEach((t,j)=>{
        const a=add(detail,'article',null,'lot-card'),n=g.rows.length-j,prev=g.rows[n-2];
        add(a,'strong','第 '+n+' 次 · '+stamp(t.time));
        info(a,'干涂量 '+t.dry+' g/m² · 缺陷率 '+t.defect+'% · '+({stable:'稳定',unstable:'失稳',retest:'待复测'}[t.status]||t.status));
        if(prev){
          const delta=k=>Number((t[k]-prev[k]).toPrecision(6));
          info(a,'较上次 · 干涂量 '+delta('dry')+' g/m² · 缺陷率 '+delta('defect')+' 个百分点');
        }
        info(a,[t.speed+' m/min',t.width+' mm',t.flow+' mL/min','湿厚 '+t.wet+' μm','间隙 '+t.gap+' μm',t.note].filter(Boolean).join(' · '));
        for(const m of t.field?.materials||[]){
          const s=[m.name,m.alias,m.code,m.lot||'未记原料批号'].filter(Boolean).join(' · ');
          button(bar(a),s,()=>{search.value=m.lot||m.code||m.name;filter.value='全部';render();d.scrollTop=0;}).title='查找本工程使用记录';
        }
        for(const {x,p,m,rev} of g.points.filter(a=>a.m.trialId===t.uid)){
          const title='DOE '+x.id.slice(0,6)+' · '+p.id+' / 版本 '+rev+(rev===p.log.length?'':' · 历史');
          if(archive)info(a,title);else button(bar(a),title,()=>{d.close();P.openSource(x.id,p.id);});
        }
        const actions=bar(a);
        if(!archive&&usable(t)&&!t.example&&!t.plan?.example){
          if(g.status==='跟进中')button(actions,'同批复测',()=>{if(repeat(t))d.close();},true);
          button(actions,'关联质量分析',()=>{d.close();quality(t);});
        }
        if(t.uid)button(actions,'照片 '+(doc.photos||[]).filter(x=>x.trial===t.uid).length,()=>F.photos(t.uid,archive));
      });
    }
    search.oninput=filter.onchange=render;
    const target=uid&&groups.find(g=>g.rows.some(t=>t.uid===uid));
    if(target)show(target);else render();
    d.showModal();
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
    for(const t of rows)option(select,t.uid,label(doc,t));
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
        info(card,'记录 '+(i+1)+' · 复测证据 '+(t?label(doc,t):e.evidence.batch+' · 来源已清空'));
      }
      if(e.photos?.length){
        if(e.comparison)info(card,'记录 '+(i+1)+' · '+e.comparison.title+' · '+(e.comparison.note||'未填结论')+'（提交时快照）');
        const row=bar(card);
        for(const k of e.photos){
          const p=doc.photos?.find(p=>p.id===k);
          if(p)button(row,'记录 '+(i+1)+' · '+p.type,()=>w.FieldStudio.view(p));else info(row,'历史照片已移除');
        }
      }
    }
  }
  function evidence(card,b,issue,f){
    const doc=P.data(),t=find(doc,source(b,issue,designs(doc))),metric=b.input.metric;
    const key=({film:'wet',dry:'dry',defect:'defect'})[metric];
    let reading,pair;
    const box=add(card,'div',null,'pl-grid');
    if(key&&usable(t)&&!t.example){
      const rows=doc.trials.slice(doc.trials.indexOf(t)+1).filter(r=>id(t)===id(r));
      reading=input(box,'复测证据','select');option(reading,'','手动填写复测值');
      for(const r of rows)option(reading,r.uid,label(doc,r)+' · '+r[key]);
      if(rows.some(r=>r.uid===issue.draft?.evidenceId)){
        reading.value=issue.draft.evidenceId;f.retest.value=find(doc,reading.value)[key];
      }
      reading.onchange=()=>{
        f.retest.value=find(doc,reading.value)?.[key]??'';f.retest.readOnly=!!reading.value;
        f.retest.dispatchEvent(new Event('input',{bubbles:true}));
      };
      f.retest.readOnly=!!reading.value;
      if(M.unresolved(issue)&&!b.replacedBy)button(bar(card),'发起同批复测',()=>repeat(t));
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
        if(!r||r[key]!==f.retest.valueAsNumber||id(t)!==id(r))throw Error('请重新核对复测试次。');
        extra.evidence={uid:r.uid,batch:r.batch,time:r.time,metric};
      }
      const group=groups.find(p=>pairId(p)===pair?.value);
      if(group){
        if(!M.pairs(doc).includes(group)||w.FieldSession.stale(doc,group))throw Error('对比组已变化，请刷新追溯页后重新选择。');
        extra.photos=[group.a,group.b];
        extra.comparison={title:pairName(doc,group).slice(0,220),note:group.note};
      }
      return extra;
    };
  }
  function photoLabel(doc,p){
    const t=find(doc,p.trial);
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
    add(article,'p',groups.length+' 批 · 复测 '+sum(g=>g.rows.length-1)+' 次 · 有原料批号 '+sum(g=>+g.materials.some(m=>m.lot))+' 批 · 已关联 DOE '+sum(g=>new Set(g.points.map(a=>a.p)).size)+' 点 · 待处理异常 '+sum(g=>g.pending)+' 项');
  }
  function detach(){
    const doc=P.data(),undo=[];
    function set(o,k,value){
      const old=o[k];undo.push(()=>{if(old===undefined)delete o[k];else o[k]=old;});o[k]=value;
    }
    function clear(field){
      if(field?.repeatOf)set(field,'repeatOf',undefined);
      if(field?.undo)clear(field.undo.field);
    }
    if(doc){
      set(doc,'lotNotes',[]);clear(T.field());
      for(const draft of doc.state.taskDrafts?.values()||[])clear(draft.field);
      for(const x of designs(doc))for(const p of x.points){
        if(p.draft?.trialId)set(p.draft,'trialId','');
        for(const m of p.log)if(m.trialId)set(m,'detached',true);
      }
      for(const b of doc.state.batches||[])for(const issue of b.issues){
        if(issue.draft?.evidenceId){
          set(issue.draft,'evidenceId','');set(issue.draft,'retest','');
        }
        for(const e of issue.log)if(e.evidence)set(e.evidence,'detached',true);
      }
    }
    return ()=>{for(const fn of undo.reverse())fn();};
  }
  return {open,rank,stage,photoLabel,repeat,banner,historyCell,pointSource,verifyPoint,trialLink,issueInfo,evidence,comparisons,pairName,summary,detach};
})();
