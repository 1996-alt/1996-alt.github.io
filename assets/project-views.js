// 工程项目在用户主动创建后才写入本机。项目编号不进入网址。
window.createProjects=function(ui){
  'use strict';
  const w=window,M=w.ProjectModel,P=w.ProcessLink,C=w.CoatingFlow,E=w.Engineering;
  const {add,txt,err,bar,button,go,panel,input,grid,controls,values,stats,table,fmt,space,run,context,render,metrics,api}=ui;
  const at=k=>document.getElementById(k);
  const date=v=>new Date(v).toLocaleString('zh-CN',{hour12:false});
  const key=id=>M.prefix+id;
  let current=null,timer,dirty=false,failure='',busy=false,notice='';
  const live=()=>current?.meta;
  const scope=()=>live()?.id||'';
  const heading=m=>m.name+' · '+m.id.slice(0,8);
  function status(){
    if(!current)return;
    w.Desk.status(failure?'保存失败':dirty?'项目待存':'项目已存',!!failure||dirty);
    at('dataStatus').title=heading(live())+' · '+(failure||date(live().updated));
    for(const el of document.querySelectorAll('[data-project-discard]'))el.hidden=!failure;
    for(const el of document.querySelectorAll('[data-project-status]')){
      el.textContent=failure||(dirty?'正在暂存…':'已存本机 · '+date(live().updated));
      el.classList.toggle('ax-error',!!failure);
    }
  }
  function state(){
    const s=space();
    s.g=P.shared();s.selection=P.selection();s.flow=C.stash();s.tools=api().captureTools();s.selectedTool=api().tool();
    if(current){
      s.trialDraft=w.TrialStudio?.capture();
      s.routeDraft=w.RouteStudio?.capture();
    }
    return s;
  }
  function write(doc){
    const {meta}=doc;
    const previous=localStorage.getItem(key(meta.id));
    if(previous===null?meta.rev!==0:JSON.parse(previous).meta.rev!==meta.rev)
      throw Error('其他窗口已修改或移除此项目。请先导出当前副本，避免覆盖。');
    const next={...meta,rev:meta.rev+1,updated:M.now()};
    M.validateMeta(next);
    const raw=M.encode({...doc,meta:next});
    try{localStorage.setItem(key(meta.id),raw);}
    catch{throw Error('本机空间不足或禁止存储，请立即导出当前项目。');}
    doc.meta=next;
  }
  function save(force=false){
    clearTimeout(timer);
    if(!current||busy||(!force&&!dirty))return true;
    try{
      current.state=state();write(current);dirty=false;failure='';status();return true;
    }catch(e){dirty=true;failure=e.message;status();return false;}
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
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(!k?.startsWith(M.prefix))continue;
      try{
        const m=JSON.parse(localStorage.getItem(k)).meta;
        M.validateMeta(m);
        if(k!==key(m.id))throw Error();
        items.push(m);
      }catch{items.push({error:true,id:k.slice(M.prefix.length)});}
    }
    return items.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
  }
  function activate(doc,c){
    if(!save())throw Error(failure);
    busy=true;
    try{
      current=doc;dirty=false;failure='';
      w.Desk.setContext(doc?doc.meta.context:c||context());
      if(doc)ui.install(doc.meta.id,doc.state);
      document.dispatchEvent(new Event('desk-context'));
      w.Desk.reflect();status();
    }finally{busy=false;}
  }
  function open(id){
    if(id===scope()){go('dashboard');return;}
    const doc=M.decode(localStorage.getItem(key(id)));if(doc.meta.id!==id)throw Error('项目编号不匹配。');
    activate(doc);go('dashboard');
  }
  function begin(name,line,stage,copy){
    if(!name.trim())throw Error('请填写项目名称或代号。');
    if(!save())throw Error(failure);
    const meta={id:M.id(),name:name.trim(),line:line.trim(),stage,created:M.now(),context:context(),rev:0};
    const s=copy?state():{next:1,plans:[],runs:new Map(),tools:new Map(),g:{basis:'film'}};
    // 不把未归属的历史试验、独立路线和历史筛选结果带到新工程。
    const raw=M.encode({schema:M.schema,meta:{...meta,rev:1,updated:meta.created},state:s,trials:[],route:null});
    const doc=M.decode(raw);
    delete doc.state.hist;delete doc.state.filter;delete doc.state.routeDraft;delete doc.state.trialDraft;
    for(const r of doc.state.runs.values()){
      delete r.series;if(r.forecast?.trial)r.forecast=null;
    }
    doc.meta.rev=0;write(doc);activate(doc);go('dashboard');
  }
  function download(raw){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    a.download='涂布工程-'+M.now().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  function exportDoc(id){
    const raw=id===scope()?M.encode({...current,state:state()}):localStorage.getItem(key(id));
    if(!raw)throw Error('未找到项目。');
    if(w.confirm('导出本机项目文件，可能包含配方、成本、试验、异常和备注。文件未加密，请妥善保管。'))download(raw);
  }
  function header(host){
    const row=add(host,'div',null,'pj-strip');
    button(row,live()?heading(live()):'工程项目 · 临时工作区',()=>go('projects'));
    if(live()){
      const msg=add(row,'span');msg.dataset.projectStatus='';status();
      button(row,'保存项目',()=>save(true));
    }else button(row,'建档并保存',()=>go('projects'));
  }
  function projects(host){
    const msg=add(host,'p',notice,'pl-muted');notice='';msg.setAttribute('role','status');
    const attempt=fn=>{try{fn();}catch(e){msg.textContent=e.message;msg.className='ax-error';msg.scrollIntoView({block:'center'});}};
    const currentMeta=live();
    if(currentMeta){
      const box=panel(host,'当前项目 · '+heading(currentMeta));box.classList.add('eng-hero');
      const s=space(),tr=summary();
      stats(box,[['配方方案',s.plans.length],['试验记录',current.trials.length],['DOE 设计',tr.designs],['待处理异常',tr.pending]]);
      const f=controls(box,[['name','项目名称','text'],['line','产线或设备代号','text'],['stage','项目阶段','select',M.stages.map(v=>[v,v])]],currentMeta);
      f.name.maxLength=50;f.line.maxLength=40;
      const actions=bar(box);
      button(actions,'更新项目信息',()=>attempt(()=>{
        if(!f.name.value.trim())throw Error('项目名称不能为空。');
        const old=current.meta;
        current.meta={...old,...values(f),name:f.name.value.trim()};
        if(!save(true)){current.meta=old;throw Error(failure);}
        notice='项目信息已更新。';render('projects');
      }),true);
      button(actions,'导出当前项目',()=>attempt(()=>exportDoc(scope())));
      button(actions,'返回临时工作区',()=>attempt(()=>{activate(null);render('projects');}));
      txt(box,'产品条件在建档时固定。切换顶部条件将退出项目并保留已存版本。项目阶段用于分类，归档项目仍可编辑。');
      const discard=button(actions,'放弃本页修改并退出',()=>{
        if(!confirm('放弃此页未保存的项目修改？建议先导出副本。'))return;
        dirty=false;activate(null);render('projects');
      });
      discard.dataset.projectDiscard='';discard.hidden=!failure;
    }
    const box=panel(host,'新建工程项目');
    txt(box,Object.values(context()).join(' · '));
    const f=controls(box,[['name','新项目名称','text'],['line','新项目产线代号','text'],['stage','初始阶段','select',M.stages.map(v=>[v,v])]],{stage:'立项'});
    f.name.maxLength=50;f.line.maxLength=40;f.name.placeholder='项目名称或代号';
    txt(box,'建档后，当前项目的工况、计算草稿、配方、路线、试验、DOE 和质量记录会自动保存到本浏览器。请使用代号和非涉密数据。清理站点数据前请先导出。');
    const actions=bar(box);
    if(!current)button(actions,'将当前工作区建档',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,true)),true);
    button(actions,'新建空白项目',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,false)),!!current);
    if(!current)txt(box,'建档复制当前产品条件的工况和分析。已有独立试验与路线仍在临时工作区。');
    const library=panel(host,'本机项目');
    txt(library,'刷新后从这里重新打开项目。导入仅接受可信的 V14 项目文件（不超过 6 MB），会创建副本。');
    const query=controls(library,[['q','查找项目','text'],['stage','阶段筛选','select',[['','全部阶段'],...M.stages.map(x=>[x,x])]]],{});
    query.q.placeholder='名称、编号、产线或基材';
    const file=add(library,'input');file.type='file';file.accept='.json,application/json';file.hidden=true;
    button(bar(library),'导入项目副本',()=>file.click());
    file.onchange=async()=>{
      const source=file.files[0];file.value='';if(!source)return;
      try{
        if(source.size>6*1024*1024)throw Error('文件过大，请选择不超过 6 MB 的单项目文件。');
        const doc=M.decode(await source.text());
        if(!file.isConnected)return;
        if(!w.confirm('导入「'+doc.meta.name+'」为新项目副本？不会覆盖现有项目。'))return;
        doc.meta={...doc.meta,id:M.id(),name:doc.meta.name.slice(0,45)+' · 副本',created:M.now(),rev:0};
        write(doc);notice='已导入独立副本，请从列表打开。';render('projects');
      }catch(e){err(library,'未导入。'+e.message);}
    };
    const cards=add(library,'div',null,'ax-plans');
    function draw(){
      cards.replaceChildren();
      attempt(()=>{
        const q=query.q.value.toLowerCase().trim(),stage=query.stage.value;
        for(const m of list()){
          if(m.error){err(cards,'一项本机数据格式异常，已跳过，原数据仍保留。');continue;}
          if(stage&&m.stage!==stage||q&&![m.name,m.id,m.line,...Object.values(m.context)].join(' ').toLowerCase().includes(q))continue;
          const c=panel(cards,heading(m));
          add(c,'strong',m.stage+(m.line?' · '+m.line:''),'pj-tag');
          txt(c,Object.values(m.context).join(' / '));txt(c,'更新于 '+date(m.updated));
          const b=bar(c);
          button(b,m.id===scope()?'查看驾驶舱':'打开项目',()=>attempt(()=>open(m.id)),true);
          button(b,'导出',()=>attempt(()=>exportDoc(m.id)));
          if(m.id!==scope())button(b,'删除',()=>attempt(()=>{
            if(!confirm('永久移除本机项目「'+heading(m)+'」及其试验、配方和异常记录？'))return;
            if(JSON.parse(localStorage.getItem(key(m.id))).meta.rev!==m.rev)throw Error('版本已变，请刷新列表。');
            localStorage.removeItem(key(m.id));ui.install(m.id,null);draw();
          }));
        }
        if(!cards.children.length)txt(cards,'没有符合条件的本机项目。');
      });
    }
    query.q.oninput=query.stage.onchange=draw;draw();
    if(!current&&cards.querySelector('.ax-card')){
      host.insertBefore(library,box);
      button(library.querySelector('.pl-bar'),'新建或建档',()=>{box.scrollIntoView({block:'start'});f.name.focus();},true);
    }
  }
  function initialize(){
    document.addEventListener('input',e=>{
      if(e.target.closest('#calcForm,.ax-view:not(#view-projects),#estimate,#expForm,#route,#view-defect'))mark();
    });
    document.addEventListener('click',e=>{
      const target=e.target.closest('button');
      if(!target||target.closest('.ax-top,.pj-strip')||target.closest('dialog')?.querySelector('[data-project-status]'))return;
      if(target.closest('.ax-view:not(#view-projects),#view-route,#view-chem,#view-defect,#view-experiment,#view-calc,dialog'))mark();
    },true);
    document.addEventListener('submit',e=>{
      if(e.target.closest('#view-chem,#view-defect,#view-experiment'))mark();
    },true);
    document.addEventListener('global-updated',mark);
    w.addEventListener('pagehide',()=>save());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    w.addEventListener('storage',e=>{
      if(current&&(e.key===key(scope())||e.key===null)){failure='此项目已在另一窗口变更，请导出当前副本后重新打开。';status();}
    });
  }
  function designs(){
    return [...space().runs.values()].flatMap(s=>[s.doe,...s.pastDesigns||[]].filter(Boolean).map(x=>({x,s})));
  }
  function summary(){
    const items=designs(),batches=space().batches||[];
    return {designs:items.length,points:items.reduce((n,{x})=>n+x.points.length,0),
      done:items.reduce((n,{x})=>n+M.pointValues(x).filter(v=>v!=null).length,0),
      pending:batches.reduce((n,b)=>n+b.issues.filter(t=>t.log.at(-1)?.status!=='已复核').length,0)};
  }
  function designList(h){
    const all=designs();if(!all.length)return;
    const box=panel(h,'DOE 试验档案 · '+all.length+' 份');
    txt(box,'计划点与实测记录单列，不进入稳定试验推荐。点号仅在同一设计内有效。');
    for(const {s,x} of all){
      const detail=add(box,'details');
      add(detail,'summary',(x.plan.example?'示例 · ':'')+x.id.slice(0,8)+' · '+E.responses[x.plan.response]+' · 已核 '+M.pointValues(x).filter(v=>v!=null).length+'/'+x.points.length);
      txt(detail,date(x.created)+' · '+P.summary(s.condition));
      const rows=x.points.map(p=>{const m=p.log.at(-1);return [p.id,m?.batch||'—',m?.value??'—',!m?'待录入':m.accepted?'已核':'偏差待核'];});
      table(detail,['点号','批次','响应','状态'],rows);
      if(x.result)txt(detail,x.result.conclusion);
      button(bar(detail),'打开该设计',()=>openDesign(s,x));
    }
  }
  function openDesign(s,x){
    if(s!==run()&&!confirm('切换到该设计对应的工况？当前工况和分析会保留。'))return;
    if(s.doe!==x){
      s.pastDesigns=s.pastDesigns.filter(t=>t!==x);if(s.doe)s.pastDesigns.push(s.doe);s.doe=x;
      s.doeDraft=x.config;
    }
    if(s!==run())ui.useCondition(s.condition);
    mark();go('doe');
  }
  function pointEditor(host,x,show){
    const p=x.plan,ys=M.pointValues(x),good=ys.filter(v=>v!=null).length;
    const row=add(host,'div',null,'pj-progress');
    add(row,'strong','设计 '+x.id.slice(0,8)+' · 已核 '+good+'/'+ys.length);
    const progress=add(row,'progress');progress.max=ys.length;progress.value=good;
    txt(host,'生成时自动按点建档。保存实测后回填响应，全部核对后自动计算效应。批量计算独立保留，不代替逐点核实。');
    const list=add(host,'div',null,'pj-points');
    const label=E.responses[p.response];
    p.rows.forEach((r,i)=>{
      const point=x.points[i],m=point.log.at(-1);
      const box=add(list,'article',null,'pj-point');
      const top=add(box,'div',null,'pj-between');
      add(top,'b',r.id+' · '+(r.code[0]?'角点':'中心'));
      add(top,'span',!m?'待录入':m.accepted?'已核对':'偏差待核',m?.accepted?'pj-tag':'pj-amber');
      txt(box,Object.entries(r.x).filter(([,v])=>v!=null).map(([k,v])=>E.factors[k].split(' ')[0]+' '+fmt(v)+' '+E.factors[k].split(' ')[1]).join(' · '));
      if(r.flags.length)err(box,r.flags.join('、'));
      if(m)txt(box,m.batch+' · '+label+' = '+fmt(m.value));
      const b=bar(box);
      button(b,(m?'复核 ':'录入 ')+r.id,()=>edit(i),!m);
    });
    function edit(i){
      const r=p.rows[i],point=x.points[i],m=point.log.at(-1),dlg=add(document.body,'dialog',null,'pl-dialog pj-editor');
      dlg.onclose=()=>dlg.remove();
      const top=bar(dlg);
      add(top,'strong','实测记录 · '+r.id+' / '+p.rows.length);
      button(top,'关闭',()=>dlg.close());
      if(p.example)err(dlg,'含示例参数，不计入实际试验推荐。');
      if(r.flags.length)err(dlg,r.flags.join('、'));
      const keys=M.actualKeys(p,r);
      txt(dlg,'计划值 · '+keys.map(k=>E.factors[k]+' '+fmt(r.x[k])).join(' · '));
      const init=point.draft||{batch:m?.batch||x.id.slice(0,8)+'-'+r.id,value:m?.value,test:m?.test,...m?.actual};
      const f=controls(dlg,[['batch','试验批次','text'],['value','实测响应 · '+label],...keys.map(k=>[k,'实测'+E.factors[k]]),['test','测试条件','text'],['reason','偏差复核说明','text']],init);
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
      const draft=()=>{point.draft=values(f);mark();update();};
      dlg.oninput=e=>{if(e.target!==cb&&e.target!==f.reason)cb.checked=false;draft();};
      const actions=bar(dlg);
      button(actions,'已核对与计划一致',()=>{
        if(keys.some(k=>f[k].value&&+f[k].value!==r.x[k])&&!confirm('用计划值替换已输入的实测工况？'))return;
        for(const k of keys)f[k].value=r.x[k];draft();
      });
      function store(next){
        try{
          if(Object.values(f).some(c=>c.validity.badInput))throw Error('请核对数字。');
          if(x.mode!=='points'&&x.text.trim()&&!confirm('切换为逐点响应？原批量结果将单独保留。'))return;
          if(x.mode!=='points'&&x.text.trim())x.manual={text:x.text,result:x.result};
          const result=M.recordPoint(x,i,{...values(f),review:cb.checked});
          delete point.draft;mark();dlg.close();show();
          if(next&&result.accepted){
            const k=x.points.findIndex((v,j)=>j>i&&!v.log.at(-1)?.accepted);
            if(k>=0)edit(k);
          }
        }catch(e){error.hidden=false;error.textContent=e.message;}
      }
      button(actions,'保存实测',()=>store(false),true);
      if(i+1<p.rows.length)button(actions,'保存并录下一点',()=>store(true));
      if(m){
        const log=add(dlg,'details');add(log,'summary','历次记录 · '+point.log.length);
        for(const v of point.log)txt(log,[date(v.time),v.batch,label+' '+v.value,...keys.map(k=>E.factors[k]+' '+v.actual[k]),v.test,v.reason,v.accepted?'已纳入':'待核'].filter(Boolean).join(' · '));
      }
      update();dlg.showModal();
    }
    const compare=bar(host);
    if(x.mode!=='points'&&x.points.some(p=>p.log.length))button(compare,'恢复逐点响应',()=>{
      x.manual={text:x.text,result:x.result};x.mode='points';x.text=ys.map(v=>v??'').join('\n');
      x.result=good===ys.length?E.effects(p,ys):null;show();mark();
    });
    if(x.mode==='points')button(compare,'切换到批量录入',()=>{
      x.mode='manual';x.text=x.manual?.text||'';x.result=x.manual?.result||null;show();mark();
    });
    if(x.result&&x.mode==='points')button(compare,'带入质量分析',()=>{
      const metric={dry:'dry',wet:'film',defect:'defect',visc:'visc',peel:'peel'}[p.response],s=run();
      s.samples??=new Map();
      if(s.samples.get(metric)?.qdraft?.text&&!confirm('替换当前指标输入？已建档的异常记录仍保留。'))return;
      s.metric=metric;s.samples.set(metric,{qdraft:{metric,batch:'DOE-'+x.id.slice(0,8),text:ys.join('\n')},design:x.id,
        pointRefs:x.points.map(p=>{const {batch,actual,test,time}=p.log.at(-1);return {id:p.id,batch,actual,test,time};}),qdemo:p.example});
      if(s.forecast?.sample===metric)s.forecast=null;
      mark();go('quality');
    });
  }
  function captureQuality(record,sample){
    const st=space(),v=record.input;
    st.batches??=[];
    const signature=JSON.stringify([v,sample.design,sample.pointRefs,sample.trialRef,w.AnalysisModel.key(context(),P.shared()),record.demo]);
    let batch=st.batches.find(a=>a.signature===signature);
    if(!batch){
      batch={id:M.id(),time:M.now(),g:P.shared(),input:v,signature,demo:record.demo,design:sample.design,
        pointRefs:sample.pointRefs,trialRef:sample.trialRef,issues:M.signals(record.result)};
      st.batches.unshift(batch);mark();
    }
    record.batchId=batch.id;return batch;
  }
  function batchName(b){
    return (b.demo?'示例 · ':'')+(b.input.batch||'测量 '+b.id.slice(0,8))+' · '+(b.input.metric==='other'?b.input.title:metrics[b.input.metric]);
  }
  function trace(host){
    const st=space(),all=st.batches||[];
    const box=panel(host,'质量批次与异常记录');
    const nav=bar(box);button(nav,'录入质量数据',()=>go('quality'),true);button(nav,'查看试验档案',()=>go('history'));
    if(!all.length){txt(box,'在质量数据分析中完成一次分析后，批次和异常点会自动进入这里。');return;}
    const pending=summary().pending;
    stats(box,[['分析批次',all.length],['待处理点',pending],['已复核点',all.reduce((n,b)=>n+b.issues.length,0)-pending]]);
    const filters=controls(box,[['batch','分析批次','select',all.map(b=>[b.id,batchName(b)+' · '+date(b.time)])],['scope','处理状态','select',[['all','全部异常'],['open','待处理'],['done','已复核']]]],{batch:st.traceId||all[0].id,scope:'all'});
    if(!filters.batch.value)filters.batch.value=all[0].id;
    const out=add(host,'div');
    function draw(){
      const batch=all.find(b=>b.id===filters.batch.value);
      st.traceId=batch.id;out.replaceChildren();
      const q=w.AnalysisModel.quality(batch.input);
      const head=panel(out,batchName(batch));
      txt(head,[date(batch.time),batch.g.origin,P.summary(batch.g)||'工况未填写',batch.input.condition].filter(Boolean).join(' · '));
      txt(head,'规格 '+(q.low??'不限')+' ～ '+(q.high??'不限')+' · 均值 '+fmt(q.mean)+' · 样本 '+q.n+' · 异常点 '+batch.issues.length);
      if(batch.design){
        err(head,'DOE 响应来自不同试验条件，仅作逐点规格对照，不能据此判定过程稳定或能力。');
        const linked=designs().find(d=>d.x.id===batch.design);
        if(linked){
          if(linked.x.points.some((p,i)=>p.log.at(-1)?.time!==batch.pointRefs[i].time))err(head,'有试验点在分析后更新，以下为原始快照。请回到设计重新带入并分析。');
          button(bar(head),'查看设计 '+batch.design.slice(0,8),()=>openDesign(linked.s,linked.x));
        }
      }
      if(batch.trialRef){
        const t=batch.trialRef;
        txt(head,['关联试验 '+t.batch,date(t.time),t.route,...Object.entries(w.DecisionModel.dimensions).map(([k,label])=>label+' '+fmt(t[k]))].filter(Boolean).join(' · '));
      }
      const source=add(head,'details');add(source,'summary','查看原始读数与批次');
      table(source,['序号','批次 / 点号','原始读数'],q.x.map((x,i)=>[i+1,batch.pointRefs?.[i]?batch.pointRefs[i].batch+' / '+batch.pointRefs[i].id:batch.input.batch||'—',x]));
      const issues=batch.issues.filter(t=>filters.scope.value==='all'||(t.log.at(-1)?.status==='已复核')===(filters.scope.value==='done'));
      if(!issues.length)txt(head,'当前筛选没有异常点。');
      let n=0;
      const more=button(bar(out),'继续显示',()=>append());
      const cards=add(out,'div');
      function append(){
        const end=Math.min(n+12,issues.length);
        for(;n<end;n++){
          const t=issues[n],last=t.log.at(-1),ref=batch.pointRefs?.[t.i-1];
          const card=panel(cards,'#'+t.i+' · '+fmt(t.value)+'　'+t.flags.join('、'));
          add(card,'b',last?.status||'待处理','pj-tag');
          if(ref)txt(card,['试验点 '+ref.id,'批次 '+ref.batch,date(ref.time),...Object.entries(ref.actual).map(([k,v])=>E.factors[k]+' '+fmt(v)),ref.test].filter(Boolean).join(' · '));
          if(!batch.design&&t.i>1)txt(card,'前一读数 '+fmt(q.x[t.i-2])+' · 移动极差 '+fmt(q.mr[t.i-2]));
          for(const e of t.log)txt(card,[date(e.time),e.defect,e.action,e.value==null?'未复测':'复测 '+fmt(e.value),e.within===true?'规格内':e.within===false?'超规格':'',e.status].filter(Boolean).join(' · '));
          const f=controls(card,[['defect','缺陷或现象','text'],['action','处理或复核说明','text'],['retest','复测读数']],t.draft||{defect:last?.defect||''});
          f.action.maxLength=300;f.defect.maxLength=80;
          card.oninput=()=>{t.draft=values(f);mark();};
          const actions=bar(card),msg=add(card,'div');
          function submit(close){
            msg.replaceChildren();
            try{
              if(f.retest.validity.badInput)throw Error('请核对复测值。');
              M.review(t,q,{...values(f),close},batch.input.metric);delete t.draft;mark();render('trace');
            }catch(e){err(msg,e.message);}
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
    filters.batch.onchange=filters.scope.onchange=draw;draw();
  }
  function report(article){
    const all=space().batches||[],s=summary();
    if(!all.length&&!s.designs)return;
    const h=panel(article,'项目追溯摘要 · 全部已分析工况');
    txt(h,'分析批次 '+all.length+' · 待处理异常 '+s.pending+' · DOE 设计 '+s.designs+' 份 · 已核试验点 '+s.done+'/'+s.points+'。含示例时单独标记。');
    for(const b of all){
      if(!b.issues.length)continue;
      txt(h,(b.demo?'示例 · ':'')+'记录 '+b.id.slice(0,8)+' · '+(b.input.metric==='other'?b.input.title:metrics[b.input.metric])+' · 异常 '+b.issues.length+' 点');
      table(h,['序号','试验点','读数','异常','最新复测','状态'],b.issues.map(t=>[t.i,b.pointRefs?.[t.i-1]?.id||'—',t.value,t.flags.join('、'),t.log.at(-1)?.value??'—',t.log.at(-1)?.status||'待处理']));
    }
    txt(h,'摘要省略批次、处理备注和实测条件。原始记录在异常追溯中查看。');
  }
  function leave(next){
    if(!current)return true;
    if(!confirm('切换条件会返回临时工作区，当前工程仍在本机项目列表。继续吗？'))return false;
    w.Desk.setContext(current.meta.context);
    if(!save())return false;
    current=null;dirty=false;failure='';w.Desk.setContext(next);return true;
  }
  return {live,scope,initialize,mark,save,leave,status,header,pointEditor,designList,summary,trace,captureQuality,report,projects,
    data:()=>current,savePart,failed:()=>!!failure,changing:()=>busy};
};
