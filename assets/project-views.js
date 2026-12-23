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
    return {...live(),name,line:metadata.line.trim(),stage:metadata.stage};
  }
  const scope=()=>live()?.id||'';
  const heading=m=>m.name+' · '+m.id.slice(0,8);
  const stageName=m=>m.stage+(m.line?' · '+m.line:'');
  function status(){
    if(!current)return;
    for(const el of document.querySelectorAll('[data-project-heading]'))el.textContent=heading(live());
    for(const el of document.querySelectorAll('[data-project-title]'))el.textContent='当前项目 · '+heading(live());
    for(const el of document.querySelectorAll('[data-project-card]')){
      if(el.dataset.projectCard!==scope())continue;
      el.querySelector('h3').textContent=heading(live());
      el.querySelector('.pj-tag').textContent=stageName(live());
    }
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
      s.slot=w.SlotUI?.capture();
      s.conversion=w.R1Project?.capture();
      s.twin=w.TwinProject?.capture();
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
      const doc={...current,meta:pendingMeta(),state:state()};
      write(doc);Object.assign(current,doc);metadata=null;dirty=false;failure='';status();return true;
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
      const old=k?.startsWith(M.legacy);
      if(!old&&!k?.startsWith(M.prefix))continue;
      try{
        const m=JSON.parse(localStorage.getItem(k)).meta;
        M.validateMeta(m);
        if(k!==(old?M.legacy:M.prefix)+m.id)throw Error();
        items.push({...m,old});
      }catch{items.push({error:true,id:k.slice(M.prefix.length)});}
    }
    return items.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
  }
  function activate(doc,c){
    if(!save())throw Error(failure);
    busy=true;
    try{
      current=doc;metadata=null;dirty=false;failure='';
      w.Desk.setContext(doc?doc.meta.context:c||context());
      if(doc)ui.install(doc.meta.id,doc.state);
      document.dispatchEvent(new Event('desk-context'));
      w.Desk.reflect();status();
    }finally{busy=false;}
  }
  function migrate(m){
    const doc=M.decode(localStorage.getItem(M.legacy+m.id));
    if(doc.meta.id!==m.id)throw Error('旧项目编号不匹配。');
    if(!confirm('将 V14 工程复制到 V15 并打开？旧项目将原样保留。'))return;
    if(!save())throw Error(failure);
    doc.meta={...doc.meta,id:M.id(),name:m.name.slice(0,44)+' · V15',rev:0};
    write(doc);activate(doc);go('dashboard');
  }
  function open(id){
    if(id===scope()){go('dashboard');return;}
    const doc=M.decode(localStorage.getItem(key(id)));if(doc.meta.id!==id)throw Error('项目编号不匹配。');
    activate(doc);go('dashboard');
  }
  function begin(name,line,stage,copy,initial){
    if(!name.trim())throw Error('请填写项目名称或代号。');
    if(!save())throw Error(failure);
    const meta={id:M.id(),name:name.trim(),line:line.trim(),stage,created:M.now(),context:context(),rev:0};
    const s=copy?state():{next:1,plans:[],runs:new Map(),tools:new Map(),g:initial||{basis:'film'}};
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
  function exportDoc(id,old=false){
    const raw=old?localStorage.getItem(M.legacy+id):id===scope()?M.encode({...current,meta:pendingMeta(),state:state()}):localStorage.getItem(key(id));
    if(!raw)throw Error('未找到项目。');
    if(w.confirm('导出本机项目文件，可能包含配方、成本、试验、异常和备注。文件未加密，请妥善保管。'))download(raw);
  }
  function header(host){
    const row=add(host,'div',null,'pj-strip');
    const title=button(row,live()?heading(live()):'工程项目 · 临时工作区',()=>go('projects'));
    if(live())title.dataset.projectHeading='';
    if(live()){
      const msg=add(row,'span');msg.dataset.projectStatus='';status();
      button(row,'保存项目',()=>{
        if(save(true)&&document.body.dataset.view==='projects'){notice='项目与草稿已保存。';render('projects');}
      },true);
    }else button(row,'建档并保存',()=>go('projects'));
  }
  function projects(host){
    const msg=add(host,'p',notice||'V15.0 · 本机项目。如有 V14 原件，请复制升级后再编辑。','pl-muted');notice='';msg.setAttribute('role','status');
    const attempt=fn=>{try{fn();}catch(e){msg.textContent=e.message;msg.className='ax-error';msg.scrollIntoView({block:'center'});}};
    const currentMeta=live();
    if(currentMeta){
      const box=panel(host,'当前项目 · '+heading(currentMeta));box.classList.add('eng-hero');box.querySelector('h3').dataset.projectTitle='';
      const s=space(),tr=summary();
      stats(box,[['配方方案',s.plans.length],['常规试验',current.trials.length],['工艺记录',JSON.parse(current.processRecords||'[]').length],['DOE 设计',tr.designs],['已核点 / 计划点',tr.done+' / '+tr.points],['待处理异常',tr.pending]]);
      const f=controls(box,[['name','项目名称','text'],['line','产线或设备代号','text'],['stage','项目阶段','select',M.stages.map(v=>[v,v])]],metadata||currentMeta);
      f.name.maxLength=50;f.line.maxLength=40;
      const actions=bar(box);
      for(const c of Object.values(f))c.oninput=()=>{
        metadata=values(f);mark();
        if(!metadata.name.trim()){failure='项目名称不能为空。';status();}
      };
      txt(box,'名称、产线、阶段和草稿一起保存。正式试验须另点提交。');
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
    txt(box,'建档后，当前项目的工况、计算草稿、配方、路线、试验、DOE、质量、工艺换算与记录、狭缝及孪生参数会自动保存到本浏览器。请使用代号和非涉密数据。清理站点数据前请先导出。');
    const actions=bar(box);
    if(!current)button(actions,'将当前工作区建档',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,true)),true);
    button(actions,'新建空白项目',()=>attempt(()=>begin(f.name.value,f.line.value,f.stage.value,false)),!!current);
    if(!current)txt(box,'建档复制当前产品条件的工况和分析。已有独立试验、路线、换算记录和仿真输入不自动复制。');
    const library=panel(host,'本机项目');
    txt(library,'刷新后从这里重新打开项目。旧项目可复制升级，原件保留。导入仅接受可信的 V14 或 V15 项目文件（不超过 6 MB），会创建副本。');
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
          if(!m.old)c.dataset.projectCard=m.id;
          add(c,'strong',(m.old?'V14 原件 · ':'')+stageName(m),'pj-tag');
          txt(c,Object.values(m.context).join(' / '));txt(c,'更新于 '+date(m.updated));
          const b=bar(c);
          if(m.old){
            button(b,'复制为 V15 并打开',()=>attempt(()=>migrate(m)),true);
            button(b,'导出原件',()=>attempt(()=>exportDoc(m.id,true)));continue;
          }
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
        button(b,'确认创建独立项目',()=>{
          try{
            const g={...x.baseline};delete g.planKey;delete g.reverseKey;
            begin(name.value,'',M.stages[0],false,g);dlg.close();
          }catch(e){note.textContent=e.message;}
        },true);
        dlg.showModal();
      });
    }
  }
  function openSource(id){
    const link=designs().find(d=>d.x.id===id);
    if(link)openDesign(link.s,link.x);
  }
  function openDesign(s,x){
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
      button(b,'仅应用工艺条件',()=>{dlg.close();ui.useCondition(next);openDesign(s,x);},true);
      table(dlg,['点号','响应','状态'],x.points.map(p=>{
        const m=p.log.at(-1);return [p.id,m?.value??'—',!m?'未录入':m.accepted?'已核':'待核'];
      }));
      dlg.showModal();return;
    }
    if(s.doe!==x){
      s.pastDesigns=s.pastDesigns.filter(t=>t!==x);if(s.doe)s.pastDesigns.push(s.doe);s.doe=x;
      s.doeDraft=x.config;
    }
    mark();go('doe');
  }
  function pointEditor(host,x,show){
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
        for(const v of point.log)txt(log,[date(v.time),v.batch,label+' '+v.value,...keys.map(k=>E.factors[k]+' '+v.actual[k]),v.temp!=null?v.temp+' ℃':'',v.test,v.reason,v.accepted?'已纳入':'待核'].filter(Boolean).join(' · '));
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
      const old=s.samples.get(metric),same=old?.design===x.id,prev=same?old.qdraft:null;
      if(old?.qdraft?.text&&!same&&!confirm('替换当前指标输入？已建档的异常记录仍保留。'))return;
      const limits={};
      if(prev&&(prev.low||prev.high||prev.target)&&confirm('原规格 '+(prev.low||'不限')+' ～ '+(prev.high||'不限')+'，目标 '+(prev.target||'未填')+'。确认仍适用并沿用？取消可留空。'))
        for(const k of ['low','high','target'])limits[k]=prev[k]??'';
      const first=x.points[0].log.at(-1);
      s.metric=metric;s.samples.set(metric,{qdraft:{...limits,metric,batch:'DOE-'+x.id.slice(0,8),text:ys.join('\n'),condition:M.special(p)?first.temp+' ℃ · '+first.test:''},design:x.id,
        pointRefs:x.points.map(p=>{const {batch,actual,test,time,temp}=p.log.at(-1);return {id:p.id,rev:p.log.length,batch,actual,test,temp,time};}),qdemo:p.example});
      if(s.forecast?.sample===metric)s.forecast=null;
      mark();go('quality');
    });
  }
  function sourceIssue(sample,g=P.shared(),readings){
    if(!sample)return '';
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
    return JSON.stringify([v.metric,v.batch||'',v.condition||'',v.title||'',spec('low'),spec('high'),w.AnalysisModel.parse(v.text),
      source.design,source.pointRefs,source.trialRef,w.AnalysisModel.key(context(),g),!!demo,!!source.reference]);
  }
  function captureQuality(record,sample){
    const st=space(),v=record.input;
    st.batches??=[];
    const source={design:sample.design,pointRefs:sample.pointRefs,trialRef:sample.trialRef,reference:record.reference};
    const key=signature(v,source,P.shared(),record.demo);
    let batch=st.batches.find(a=>a.signature===key||signature(a.input,a,a.g,a.demo)===key);
    if(!batch){
      batch={id:M.id(),time:M.now(),g:P.shared(),input:v,signature:key,demo:record.demo,...source,issues:M.signals(record.result)};
      st.batches.unshift(batch);mark();
    }
    record.batchId=batch.id;return batch;
  }
  function pendingCount(q){
    const b=space().batches?.find(t=>t.id===q.batchId);
    return b?b.issues.filter(t=>t.log.at(-1)?.status!=='已复核').length:null;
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
          const issue=sourceIssue(batch,batch.g,q.x);
          if(issue)err(head,issue+'。试验在分析后更新或条件未核实，以下为原始快照。');
          button(bar(head),'查看设计 '+batch.design.slice(0,8),()=>openDesign(linked.s,linked.x));
        }
      }
      if(!batch.design){
        const issue=sourceIssue(batch,batch.g)||batch.reference;
        if(issue)err(head,'历史参考 · '+issue+'。不纳入当前工况能力与趋势。');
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
          if(ref)txt(card,['试验点 '+ref.id,ref.rev?'版本 '+ref.rev:'',ref.temp!=null?ref.temp+' ℃':'','批次 '+ref.batch,date(ref.time),...Object.entries(ref.actual).map(([k,v])=>E.factors[k]+' '+fmt(v)),ref.test].filter(Boolean).join(' · '));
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
  function issueExport(actions){
    const all=space().batches||[];
    if(!all.some(b=>b.issues.length))return;
    button(actions,'下载异常明细 CSV',()=>{
      const rows=[['分析编号','示例','来源状态','指标','序号','试验点','版本','读数','异常信号','最近复测','状态']];
      for(const b of all){
        const issue=sourceIssue(b,b.g)||b.reference;
        for(const t of b.issues){
          const r=b.pointRefs?.[t.i-1],last=t.log.at(-1);
          rows.push(['ID-'+b.id,b.demo?'是':'否',issue?'历史参考':'归档快照',Object.hasOwn(metrics,b.input.metric)?metrics[b.input.metric]:'自定义',t.i,
            r?.id||'',r?.rev??'',t.value,t.flags.join('、'),last?.value??'',last?.status||'待处理']);
        }
      }
      const file=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
      const a=add(actions,'a');a.download='异常明细.csv';
      a.href=URL.createObjectURL(new Blob(['\ufeff'+file],{type:'text/csv;charset=utf-8'}));
      a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
  }
  function report(article){
    const all=space().batches||[],s=summary();
    if(!all.length&&!s.designs)return;
    const h=panel(article,'项目追溯摘要 · 全部已分析工况');
    txt(h,'分析批次 '+all.length+' · 待处理异常 '+s.pending+' · DOE 设计 '+s.designs+' 份 · 已核试验点 '+s.done+'/'+s.points+'。含示例时单独标记。');
    for(const b of all){
      const issue=sourceIssue(b,b.g,w.AnalysisModel.parse(b.input.text))||b.reference;
      if(issue)err(h,'历史快照 '+b.id.slice(0,8)+' · '+issue+'，不用于当前结论。');
      if(!b.issues.length)continue;
      txt(h,(b.demo?'示例 · ':'')+'记录 '+b.id.slice(0,8)+' · '+(b.input.metric==='other'?b.input.title:metrics[b.input.metric])+' · 异常 '+b.issues.length+' 点');
      if(b.issues.length>12)txt(h,'摘要列出前 12 点，其余详见异常追溯。');
      table(h,['序号','试验点','读数','异常','最新复测','状态'],b.issues.slice(0,12).map(t=>[t.i,b.pointRefs?.[t.i-1]?.id||'—',t.value,t.flags.join('、'),t.log.at(-1)?.value??'—',t.log.at(-1)?.status||'待处理']));
    }
    txt(h,'摘要省略批次、处理备注和实测条件。原始记录在异常追溯中查看。');
  }
  function leave(next){
    if(!current)return true;
    if(!confirm('切换条件会返回临时工作区，当前工程仍在本机项目列表。继续吗？'))return false;
    w.Desk.setContext(current.meta.context);
    if(!save())return false;
    current=null;metadata=null;dirty=false;failure='';w.Desk.setContext(next);return true;
  }
  return {live,scope,issueExport,initialize,openSource,sourceIssue,invalid,validForecast,pendingCount,mark,save,leave,status,header,pointEditor,designList,summary,trace,captureQuality,report,projects,
    data:()=>current,savePart,failed:()=>!!failure,changing:()=>busy};
};
