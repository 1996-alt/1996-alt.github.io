// 本机工程的计划、配方版本与追溯。项目数据只通过项目存储层写入。
window.createLifecycle=function(ui,repo){
  'use strict';
  const {space,run,context,api,go,add,panel,grid,controls,values,input,txt,err,button,bar,table,stats,fmt,files,render}=ui;
  const {live,mark,trials,openDesign}=repo;
  const M=window.ProjectModel,P=window.ProcessLink,A=window.AnalysisModel,C=window.CoatingFlow;
  const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
  const overdue=due=>!!due&&due<today();
  const date=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'旧版未记录';
  const label=g=>g?.formulaId?'F'+g.formulaId:g?.recipeKey?'未定版':'未绑定';
  const designRows=s=>[...s.runs.values()].flatMap(r=>[r.doe,...r.pastDesigns||[]].filter(Boolean).map(x=>({r,x})));
  const count=(t,rows=trials())=>rows.filter(x=>x.taskId===t.id&&!x.example&&!x.repeatOf).length;
  function fold(host,title,open=false){
    const d=add(host,'details');add(d,'summary',title);d.open=open;return d;
  }
  function modal(title){
    const d=add(document.body,'dialog',null,'pl-dialog pm-detail');
    d.onclose=()=>d.remove();
    const row=bar(d);add(row,'strong',title);button(row,'关闭',()=>d.close());d.showModal();return d;
  }
  function changed(){
    const s=space();M.retain(s);
    s.comparison=null;s.ranking=null;s.optimized=null;
    mark();
  }
  function fromTemplate(s,c){
    const g=M.template(s.g),r=s.runs.get(A.key(c,s.g));
    const runs=new Map();
    const draft=r?.doe?.config||r?.doeDraft;
    if(draft?.factors)runs.set(A.key(c,g),{condition:g,doeDraft:{count:draft.count??draft.factors.length,
      seed:draft.seed,reps:draft.reps,centers:draft.centers,response:draft.response,
      factors:draft.factors.map(({k,low,high})=>({k,low,high}))}});
    const tasks=(s.tasks||[]).map((t,i)=>({id:M.id(),title:'常规试验 '+(i+1),target:t.target,created:M.now(),g:M.template(t.g)}));
    return {next:1,plans:[],runs,tools:new Map(),g,tasks};
  }
  function versions(host){
    const s=space(),list=M.retain(s).slice().sort((a,b)=>b.id-a.id);
    if(!list.length)return;
    const box=panel(host,'配方版本 · '+list.length+' 版');
    const options=list.map(v=>[v.id,'F'+v.id+' · '+v.name+(v.example?' · 示例':'')]);
    const f=controls(box,[['a','对照版本','select',options],['b','查看版本','select',options]],{a:list[1]?.id||list[0].id,b:list[0].id});
    const out=add(box,'div');
    function draw(){
      out.replaceChildren();
      const [a,b]=[f.a,f.b].map(el=>list.find(v=>v.id===+el.value));
      const x=a.recipe,y=b.recipe;
      txt(out,['F'+b.id,b.parent?'源自 F'+b.parent:'',date(b.time),b.reason].filter(Boolean).join(' · '));
      txt(out,'当前工况 '+label(P.shared())+' · 本版常规试验 '+trials().filter(t=>t.formulaId===b.id).length+' 条 · DOE '+designRows(s).filter(({x})=>x.baseline?.formulaId===b.id).length+' 份 · 质量分析 '+(s.batches||[]).filter(t=>M.singleLabel(t).formulaId===b.id).length+' 版');
      const diff=fold(out,'配比及价格差异',list.length>1);
      const rows=[['质量固含 %',100*x.S,100*y.S],['湿料单价 元/kg',x.price,y.price],['湿液密度 g/cm³',x.rho,y.rho],['干膜密度 g/cm³',x.rd,y.rd]];
      for(let i=0;i<Math.max(x.list.length,y.list.length);i++){
        const l=x.list[i],r=y.list[i];
        rows.push(['第 '+(i+1)+' 行',l?.name||'—',r?.name||'—'],['投料 kg',l?.w,r?.w],['质量占比 %',window.DecisionModel.shares(x)[i],window.DecisionModel.shares(y)[i]],['留膜 %',l?l.f*100:null,r?r.f*100:null],['到货价 元/kg',l?.price,r?.price]);
      }
      table(diff,['项目','F'+a.id,'F'+b.id,'变化'],rows.map(([n,v,z])=>[n,v,z,Number.isFinite(v)&&Number.isFinite(z)?z-v:v===z?'—':'有差异']));
      if(a.id!==b.id&&a.sources.length)files(fold(out,'对照版本资料 · F'+a.id),a.sources);
      files(out,b.sources);
      const buttons=bar(out);
      button(buttons,'预览采用此版',()=>{
        const patch=C.recipePatch(y);
        for(const k of ['area','yieldRate','loss'])delete patch[k];
        if(P.shared().amount){delete patch.amount;delete patch.basis;}
        P.edit({...patch,origin:'配方 F'+b.id+' · '+b.name,refs:b.sources,planKey:b.id,formulaId:b.id,trialDemo:!!b.example},
          '保留当前订单面积、良率与加成，湿料单价和物性读取本版。请核对缺项，原始试验仍在对应版本下。');
      },true);
      if(trials().some(t=>t.formulaId===b.id))button(buttons,'查看本版试验',()=>{
        s.filter={scope:'matched',formula:String(b.id)};go('history');
      });
      const uses=designRows(s).filter(({x})=>x.baseline?.formulaId===b.id);
      if(uses.length){
        const ref=fold(out,'关联试验设计 · '+uses.length);
        for(const {r,x} of uses)button(bar(ref),'查看 DOE '+x.id.slice(0,8),()=>openDesign(r,x));
      }
      if(b.inputs)button(buttons,'复制到配方草稿',()=>{
        if(!confirm('替换配方计算器的草稿与报价？已保存的版本和全局参数不变。'))return;
        api().restoreFormula(b.inputs,window.SelectionModel.restoreRefs(b));mark();
      });
      if(!s.plans.some(p=>p.id===b.id))button(buttons,'放回对比区',()=>{
        if(s.plans.length>=4){err(out,'请先从对比区移除一个方案，历史版本仍保留。');return;}
        s.plans.push({...b});changed();render('compare');
      });
    }
    f.a.onchange=f.b.onchange=draw;draw();
  }
  function schedule(host,x){
    if(!live())return;
    const d=fold(host,'试验安排 · '+(x.schedule?.owner||'未分派')+' · '+(x.schedule?.due||'未定日期'));
    const f=controls(d,[['owner','DOE 负责人代号','text'],['due','DOE 计划日期','date'],['goal','验证目标','text']],x.schedule||{});
    f.owner.maxLength=24;f.goal.maxLength=120;
    d.oninput=()=>{x.schedule=values(f);d.querySelector('summary').textContent='试验安排 · '+(x.schedule.owner||'未分派')+' · '+(x.schedule.due||'未定日期');mark();};
    txt(d,'配方版本 '+label(x.baseline)+' · '+(x.route?'路线 '+x.route.context.route:'没有关联路线'));
  }
  function activeIssues(){
    return M.activeBatches(space()).filter(b=>b.issues.some(M.unresolved));
  }
  const kinds={proof:'整改证据',lot:'批次跟进',task:'常规试验',doe:'DOE',issue:'质量异常',quality:'待重算'};
  const agenda=()=>M.agenda(space(),trials(),window.Projects.data());
  function follow(item){
    const s=space();
    if(item.single){
      const b=M.activeBatches(s).find(b=>b.id===item.id);
      if(!b)throw Error('判定已更新，请刷新待办。');
      jumpIssue(b,1,true);return;
    }
    if(item.kind==='lot'){window.BatchBook.open(null,'',item.id);return;}
    if(item.kind==='proof'){
      const b=M.activeBatches(s).find(b=>b.id===item.id);
      if(!b?.issues.some(t=>t.i===item.i&&M.missing(window.Projects.data(),t)))throw Error('证据已更新，请重新核对。');
      jumpIssue(b,item.i,true);return;
    }
    if(item.kind==='issue'){
      const b=M.activeBatches(s).find(b=>b.id===item.id);
      if(!b?.issues.some(t=>t.i===item.i&&M.unresolved(t)))throw Error('异常状态已更新，请刷新待办。');
      jumpIssue(b,item.i);return;
    }
    if(item.kind==='task'){
      const t=s.tasks.find(t=>t.id===item.id);
      if(!t)throw Error('未找到计划，请刷新待办。');
      startTask(t);return;
    }
    if(item.kind==='doe'||item.source){
      const link=designRows(s).find(({x})=>x.id===(item.design||item.id));
      if(link){openDesign(link.r,link.x,item.point);return;}
    }
    const r=s.runs.get(item.id);
    if(!r?.samples?.has(item.metric))throw Error('未找到对应读数，请重新检查项目。');
    if(r!==run()){
      if(!confirm('切换至此记录的工艺条件并保留订单面积、良率、单价与加成？'))return;
      ui.useCondition(M.processOnly(P.shared(),r.condition));
    }
    r.metric=item.metric;go('quality');
  }
  function checklist(d,docs,skipped,open,all){
    const now=today(),rows=[],owners=new Set();
    const projects=[['','全部工程']];
    for(const doc of docs){
      const {meta:m,state:s,trials:records}=doc;
      const tasks=M.agenda(s,records,doc);
      projects.push([m.id,m.name+' · '+m.id.slice(0,8)]);
      for(const t of tasks){
        const owner=String(t.owner||'').trim();
        if(owner)owners.add(owner);
        rows.push({m,t,owner,when:!t.due?'none':t.due<now?'late':t.due===now?'today':'later'});
      }
    }
    rows.sort((a,b)=>(a.t.due||'9999-99-99').localeCompare(b.t.due||'9999-99-99'));
    d.classList.add('pm-agenda');
    if(all)txt(d,'仅查看本机在办项目。旧版原件、归档和中止项目不参与。打开其他项目会切换工作区。');
    else txt(d,docs[0].meta.name+' · '+(rows.length?'以下事项完成后可归档。':'没有待处理项。归档前请核对结论及试验记录。'));
    if(skipped)err(d,skipped+' 个项目无法读取，已跳过，原件未改动。');
    if(!rows.length){if(all)txt(d,'可读取的项目暂无待办。');return;}
    const f=controls(d,[
      ...(all?[['project','所属工程','select',projects]]:[]),
      ['kind','工作类型','select',[['','全部工作'],...Object.entries(kinds)]],
      ['owner','跟进人员','select',[['','全部人员'],['-','未分派'],...[...owners].sort().map(v=>['@'+v,v])]],
      ['demo','记录类型','select',[['','含示例'],['real','排除示例'],['demo','仅示例']]],
      ['search','搜索待办','text']
    ],{});
    f.search.placeholder='批次、计划、点号';
    const tabs=bar(d),buttons=new Map(),result=txt(d,'');
    tabs.classList.add('pm-period');
    result.setAttribute('role','status');
    const list=add(d,'div',null,'pm-list');
    let period='',limit=10;
    for(const [k,v] of [['','全部'],['late','已逾期'],['today','今天到期'],['later','后续'],['none','未定日期']]){
      const b=button(tabs,v,()=>{period=k;reset();});b.dataset.label=v;buttons.set(k,b);
    }
    const more=button(bar(d),'显示更多待办',()=>{limit+=10;draw();});
    function reset(){limit=10;draw();}
    function draw(){
      for(const [k,b] of buttons){
        b.classList.toggle('pl-primary',k===period);
        b.setAttribute('aria-pressed',String(k===period));
      }
      list.replaceChildren();
      const q=f.search.value.trim().toLowerCase();
      const matches=rows.filter(({m,t,owner})=>
        (!f.project?.value||f.project.value===m.id)&&(!f.kind.value||f.kind.value===t.kind)&&
        (!f.owner.value||(owner?'@'+owner:'-')===f.owner.value)&&(!f.demo.value||!!t.demo===(f.demo.value==='demo'))&&
        (!q||[m.name,m.id,m.line,t.title,t.note,owner,label(t.g),ui.metrics[t.metric]].join(' ').toLowerCase().includes(q)));
      const found=matches.filter(r=>!period||r.when===period);
      for(const [k,b] of buttons)b.textContent=b.dataset.label+' '+(k?matches.filter(r=>r.when===k).length:matches.length);
      result.textContent='符合条件 '+found.length+' 项 · '+(found.length?'按计划、批次跟进、重算或异常点统计':'可调整筛选条件');
      for(const {m,t,owner,when} of found.slice(0,limit)){
        const box=add(list,'div',null,'pm-row');
        const left=add(box,'div');
        add(left,'strong',(t.demo?'示例 · ':'')+kinds[t.kind]+' · '+t.title);
        if(all)add(left,'div',m.name+' · '+m.id.slice(0,8),'pm-project');
        add(left,'div',[label(t.g),ui.metrics[t.metric],t.note].filter(Boolean).join(' · '));
        add(left,'span',(owner||'未分派')+' · '+(t.due||'未定日期')+(when==='late'?' · 已逾期':when==='today'?' · 今天到期':''),when==='late'?'pm-alert':'');
        const verb={proof:'核对证据',lot:'查看批次',task:'去录入',issue:'去复核',doe:'查看点位',quality:t.single?'核对条件':t.source?'去原设计':'去分析'}[t.kind];
        button(bar(box),verb,()=>open(m,t));
      }
      more.hidden=limit>=found.length;
    }
    for(const c of Object.values(f))c.oninput=reset;
    draw();
  }
  function resumePoint(r,x){
    const p=x.points.find(p=>p.draft)||x.points.find(p=>p.log.length&&!p.log.at(-1).accepted)||x.points.find(p=>!p.log.length);
    openDesign(r,x,p?.id);
  }
  let focusIssue;
  function takeFocus(){
    const item=focusIssue;focusIssue=null;return item;
  }
  function jumpIssue(b,i,all=false){
    focusIssue={id:b.id,i:i??agenda().find(t=>t.kind==='issue'&&t.id===b.id)?.i};
    space().traceId=b.id;space().showOpen=!all;go('trace');
  }
  function board(host,compact=false){
    const s=space(),rows=agenda(),p=M.progress(s,trials(),rows),m=live();
    const card=panel(host,compact?'下一步':'工程进度 · '+m.stage);
    card.classList.add('pm-board');
    const line=compact?add(card,'div',null,'pm-line'):card;
    if(compact)line.append(card.querySelector('h3'));
    const first=kind=>rows.find(t=>t.kind===kind);
    const issue=first('issue'),work=first('doe'),task=first('task'),check=p.stale;
    if(!compact)stats(card,[['已核试验点',p.done+' / '+p.points],['偏差待核',p.review],['常规计划剩余',p.remaining],['原始超规格',p.out],['待处理异常',p.pending],['待重算',check]]);
    const late=rows.filter(t=>overdue(t.due)).length;
    txt(line,[label(P.shared())+' · 配方 '+M.retain(s).length+' 版',m.owner,m.due?'计划 '+m.due:'',late?'逾期待办 '+late+' 项':'',p.drafts?'点位草稿 '+p.drafts:'',p.examples?'示例 DOE '+p.examples+' 份':''].filter(Boolean).join('　'));
    if(m.goal&&!compact)txt(card,m.goal);
    const a=bar(line);
    button(a,'归档检查 · '+rows.length,()=>repo.checklist(false),!!rows.length).dataset.checklist='';
    if(p.lotDue)button(a,'批次跟进 · '+p.lotDue,()=>window.BatchBook.open(null,'',rows.affected[0]));
    if(first('proof'))button(a,'核对证据',()=>follow(first('proof')));
    if(issue)button(a,'处理异常 · '+p.pending,()=>follow(issue));
    if(work)button(a,'继续 DOE · '+work.id.slice(0,8),()=>follow(work));
    if(task)button(a,'继续常规试验',()=>follow(task));
    if(check)button(a,'复查质量数据',()=>follow(first('quality')));
    button(a,'配方版本',()=>go('compare'));
    if(!compact)button(a,'管理试验计划',()=>{go('projects');document.getElementById('pmPlans')?.scrollIntoView();});
    if(compact)button(a,'查看计划',()=>document.getElementById('pmPlans').scrollIntoView());
    if(!rows.length&&!compact)txt(card,'暂无未完成的计划或异常。');
  }
  function startTask(t){
    if(A.key(context(),t.g)!==A.key(context(),P.shared())){
      if(!confirm('计划 '+t.title+' · '+label(t.g)+' · '+(P.summary(t.g)||'未设工况')+'。切换到此计划的工艺条件？将保留当前订单，请核对单价。'))return;
      ui.useCondition(M.processOnly(P.shared(),t.g));
    }
    selectTask(t.id);document.querySelector('#sideNav [data-key=experiment]').click();syncTasks();mark();
  }
  function selectTask(next){
    const s=space(),current=s.taskSelection||'';
    if(next===current)return;
    s.taskDrafts??=new Map();
    s.taskDrafts.set(current,window.TrialStudio.capture());
    window.TrialStudio.restore(s.taskDrafts.get(next));
    s.taskDrafts.delete(next);
    s.taskSelection=next;
    mark();
  }
  function syncTasks(){
    const el=document.getElementById('expTask');
    if(!el)return;
    el.parentElement.hidden=!live();el.replaceChildren();
    add(el,'option','独立试验').value='';
    if(!live()){el.onchange=null;document.getElementById('expTaskNote').textContent='';return;}
    const s=space();
    for(const t of s.tasks||[])add(el,'option',t.title+' · '+label(t.g)+' · '+count(t)+'/'+t.target).value=t.id;
    el.value=s.taskSelection||'';
    el.onchange=()=>{selectTask(el.value);taskNote();};
    taskNote();
  }
  function taskNote(){
    const h=document.getElementById('expTaskNote'),t=space().tasks?.find(t=>t.id===space().taskSelection);
    h.textContent=t?'计划工况 · '+(P.summary(t.g)||'未设定')+'。请独立填写实际测量值。':'';
  }
  function trialTask(){
    if(!live())return;
    const t=space().tasks?.find(t=>t.id===space().taskSelection);
    if(!t)return;
    if(P.shared().trialDemo)throw Error('请先退出示例工况，再记录正式计划。');
    if(t.g.formulaId!==P.shared().formulaId||t.g.recipeKey!==P.shared().recipeKey)throw Error('计划对应配方与当前版本不同，请核对或改为独立试验。');
    return t.id;
  }
  function plans(host){
    const s=space(),h=panel(host,'试验计划与进度');h.id='pmPlans';
    const a=bar(h);
    button(a,'新建常规计划',()=>{
      const d=modal('新建常规试验计划');
      const f=controls(d,[['title','计划代号','text'],['target','计划批次数'],['owner','执行人代号','text'],['due','截止日期','date']],{target:1,owner:live().owner,due:live().due});
      f.title.maxLength=50;f.owner.maxLength=24;
      txt(d,'绑定 '+label(P.shared())+' · '+(P.summary(P.shared())||'未设工况')+'。仅计入明确关联的正式试验，示例不计进度。');
      const msg=add(d,'p','','ax-error');
      button(bar(d),'保存计划',()=>{
        const v=values(f),n=Number(v.target);
        if(!v.title.trim()||!Number.isInteger(n)||n<1||n>9999||!f.due.validity.valid){msg.textContent='请填写计划代号、1–9999 的整数批次数并核对日期。';return;}
        if(P.shared().trialDemo){msg.textContent='当前为示例工况，请先清空共享参数再建立正式计划。';return;}
        s.tasks??=[];
        s.tasks.unshift({...v,id:M.id(),target:n,created:M.now(),g:{...P.shared()}});
        mark();d.close();render('projects');
      },true);
    },true);
    button(a,'设计 DOE',()=>go('doe'));button(a,'历史试验',()=>go('history'));button(a,'异常追溯',()=>go('trace'));
    const rows=add(h,'div',null,'pm-list');
    const row=(name,done,total,meta,action,text,extra='')=>{
      const box=add(rows,'div',null,'pm-row'),data=add(box,'div');
      add(data,'strong',name+' · '+done+' / '+total);
      const p=add(data,'progress');p.max=total;p.value=done;
      const late=done<total&&overdue(meta?.due);
      add(data,'span',[meta?.owner,meta?.due,meta?.goal,late?'已逾期':'',extra].filter(Boolean).join(' · '),late?'pm-alert':'');
      button(bar(box),text,action);
      return box;
    };
    for(const t of s.tasks||[]){
      const n=count(t);
      const box=row(t.title,n,t.target,t,()=>startTask(t),n>=t.target?'追加试验':'录入试验',label(t.g)+(n>=t.target?' · 已完成':''));
      if(n)button(box.querySelector('.pl-bar'),'查看记录',()=>{s.filter={scope:'matched',task:t.id};go('history');});
      button(box.querySelector('.pl-bar'),'调整计划',()=>{
        const dlg=modal(t.title);
        const f=controls(dlg,[['target','计划批次数'],['owner','执行人代号','text'],['due','截止日期','date']],t);
        const msg=add(dlg,'p','','ax-error');
        button(bar(dlg),'确认调整',()=>{
          const v=values(f),target=Number(v.target);
          if(!Number.isInteger(target)||target<1||target>9999||target<n||!f.due.validity.valid){msg.textContent='计划数须为 1–9999 的整数，且不小于已录批次数。';return;}
          (t.changes??=[]).push({target:t.target,owner:t.owner,due:t.due,time:M.now()});
          Object.assign(t,v,{target});mark();dlg.close();render('projects');
        });
        if(t.changes?.length)table(dlg,['变更时间','原批次数','原负责人','原日期'],t.changes.map(x=>[date(x.time),x.target,x.owner,x.due]));
      });
    }
    for(const {r,x} of designRows(s)){
      const n=M.pointValues(x).filter(v=>v!=null).length;
      row((x.plan.example?'示例 · ':'')+'DOE '+x.id.slice(0,8),n,x.points.length,x.schedule,()=>resumePoint(r,x),'查看与续录',
        [label(x.baseline),M.methodIssue(x),x.points.some(t=>t.draft)?'含草稿':''].filter(Boolean).join(' · '));
    }
    if(!rows.children.length)txt(h,'新建计划后，在试验记录中选择计划。DOE 生成后会自动列入进度。');
    for(const b of activeIssues()){
      const left=b.issues.filter(M.unresolved),event=left.map(t=>t.log.at(-1)).filter(Boolean).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
      const box=add(rows,'div',null,'pm-row');
      add(box,'strong',[b.demo?'示例':'','异常 '+b.id.slice(0,8),left.length+' 点待处理',label(M.singleLabel(b)),event?.owner,event?.due,overdue(event?.due)?'已逾期':''].filter(Boolean).join(' · '));
      button(bar(box),'进入复核',()=>jumpIssue(b));
    }
  }
  function timeline(host,m){
    const box=fold(host,'项目历程 · '+(m.events?.length||0)+' 条');
    if(m.originId)txt(box,'来源项目 '+m.originId.slice(0,8));
    table(box,['时间','事件','阶段','项目','负责人','计划完成','说明'],[...m.events||[]].reverse().map(e=>[date(e.time),e.action,e.stage,e.name,e.owner,e.due,e.reason]));
  }
  function overview(host,box,a,finish,copy){
    button(a,'复制为模板',copy);
    button(a,'归档项目',()=>finish('已归档'));
    button(a,'中止项目',()=>finish('已中止'));
    timeline(box,live());
    board(host,true);host.insertBefore(host.lastElementChild,box);plans(host);
  }
  function archive(doc){
    const {meta:m,state:s,trials:records}=doc;
    const h=modal('只读归档 · '+m.name),rows=M.agenda(s,records,doc),p=M.progress(s,records,rows);
    txt(h,[m.stage,m.line,m.owner,m.goal,m.endReason,date(m.updated)].filter(Boolean).join(' · '));
    txt(h,[label(s.g),P.summary(s.g),P.orderSummary(s.g)].filter(Boolean).join(' · '));
    stats(h,[['常规试验',records.length],['已核试验点',p.done+' / '+p.points],['待处理异常',p.pending]]);
    if(rows.length){
      const list=fold(h,'封存时未完事项 · '+rows.length+' 项');
      table(list,['类型','记录','进度','跟进人','到期日'],rows.map(t=>[(t.demo?'示例 · ':'')+kinds[t.kind],t.title,t.note,t.owner||'未分派',t.due||'未定']));
    }
    button(bar(h),'归档批次',()=>window.BatchBook.open(doc));
    const count=(doc.photos?.length||0)+(doc.retainedPhotos?.length||0);
    if(count)button(bar(h),'查看归档照片 · '+count,()=>window.FieldTools.photos('',doc));
    timeline(h,m);
    for(const v of M.retain(s)){
      const d=fold(h,'F'+v.id+' · '+v.name);
      txt(d,[date(v.time),v.reason].filter(Boolean).join(' · '));
      table(d,['原料','投料 kg','留膜 %','元/kg'],v.recipe.list.map(x=>[x.name,x.w,x.f*100,x.price]));files(d,v.sources);
    }
    if(records.length)table(fold(h,'常规试验'),['批次','配方','线速 m/min','湿厚 μm','缺陷率 %'],records.map(t=>[t.batch,label(t),t.speed,t.wet,t.defect]));
    for(const {x} of designRows(s)){
      const d=fold(h,'DOE '+x.id.slice(0,8)+' · '+label(x.baseline));
      table(d,['点号','版本','批次',window.Engineering.responses[x.plan.response],'状态'],x.points.flatMap(p=>p.log.map((e,i)=>[p.id,i+1,e.batch,e.value,e.accepted?'已核':'待核'])));
    }
    for(const b of s.batches||[]){
      const d=fold(h,'分析 '+b.id.slice(0,8)+' · R'+(b.edition||1)+(b.replacedBy?' · 历史':''));
      txt(d,'原始读数 '+b.input.text);
      if(b.input.single){
        const issue=M.singleIssue(b,records.find(t=>t.uid===b.trialRef.uid));
        txt(d,'关联试次 · '+label(b.trialRef)+' · '+b.trialRef.speed+' m/min · '+b.trialRef.width+' mm · '+b.trialRef.wet+' μm');
        if(issue)err(d,issue+'。仅供历史查阅。');
      }
      for(const t of b.issues){
        txt(d,'#'+t.i+' · '+t.value+' · '+t.flags.join('、')+' · '+(t.log.map(e=>[e.status,e.value,e.cause,e.action].join(' ')).join(' → ')||'待处理'));
        for(const e of t.log)if(e.photos?.length){
          txt(d,[e.status,M.proof(doc,e),e.photoDisposition?.note].filter(Boolean).join(' · '));
          const links=bar(d);
          e.photos.forEach((k,j)=>{
            const v=e.photoVersions?.[j],pic=M.picture(doc,k,v);
            if(pic)button(links,'照片 '+(j+1)+(v?' · V'+v:' · 现存版'),()=>window.FieldStudio.view(pic));
          });
        }
      }
    }
  }
  function batchInfo(h,b,open){
    if(live())window.StoragePanel.showAttachmentState(h,window.Projects.data());
    if(b.targets?.length){
      const d=fold(h,'参考目标变更 · '+b.targets.length+' 次');
      table(d,['时间','原目标','新目标'],b.targets.map(t=>[date(t.time),t.from||'未填',t.to||'未填']));
    }
    const c=b.change;
    const source=M.singleLabel(b);
    txt(h,'样本 '+(b.sampleId||b.id).slice(0,8)+' · 规格 R'+(b.edition||1)+' · '+label(source));
    if(c)txt(h,'新增 '+c.added.length+' · 持续 '+c.continued.length+' · 解除 '+c.released.length+(c.released.length?'（序号 '+c.released.join('、')+'）':''));
    if(source.formulaId){
      const v=M.retain(space()).find(v=>v.id===source.formulaId);
      if(v)button(bar(h),'查看配方 F'+v.id,()=>{
        go('compare');const field=document.querySelector('#view-compare [aria-label="查看版本"]');
        field.value=v.id;field.onchange();
      });
    }
    if(b.replacedBy)err(h,'此版已重判，仅供查阅。待办按最新版本统计。');
    if(b.prior||b.replacedBy){
      const a=bar(h);
      if(b.prior)button(a,'查看上一版',()=>open(b.prior));
      if(b.replacedBy)button(a,'查看后续版本',()=>open(b.replacedBy));
    }
  }
  function report(article){
    if(!live())return;
    const s=space(),todo=agenda(),p=M.progress(s,trials(),todo),h=panel(article,'工程进度与版本');
    const counts=M.trialStats(trials());
    txt(h,'当前配方 '+label(P.shared())+' · 版本数 '+M.retain(s).length+' · 计划剩余 '+p.remaining+' 批 · DOE 偏差待核 '+p.review+' 点 · 示例设计 '+p.examples+' 份');
    txt(h,'正式试验 '+counts.total+' 次 · 独立批次 '+counts.batches+' 批 · 同批复测 '+counts.retests+' 次 · 排除示例 '+counts.examples+' 次。DOE 测点版本不增加批次数。');
    txt(h,'有待办的批次 '+p.lotDue+' 批 · 待补证据 '+p.proofDue+' 项');
    txt(h,'当前原始超规格 '+p.out+' 点 · 未关闭异常 '+p.pending+' 点 · 待重算 '+p.stale+' 项。复核状态不代表产品放行。');
    const rows=(s.tasks||[]).map((t,i)=>['常规 '+(i+1),label(t.g),count(t),t.target]);
    for(const {x} of designRows(s))rows.push([(x.plan.example?'示例 ':'')+'DOE '+x.id.slice(0,8),label(x.baseline),M.pointValues(x).filter(y=>y!=null).length,x.points.length]);
    const late=todo.filter(t=>overdue(t.due));
    txt(h,'归档检查 · '+todo.length+' 项待办，其中已逾期 '+late.length+' 项，今天到期 '+todo.filter(t=>t.due===today()).length+' 项。每份未完计划计一项，异常按点统计。含示例 '+todo.filter(t=>t.demo).length+' 项。');
    if(rows.length)table(h,['计划','配方','已录或已核','计划数'],rows);
  }
  return {jumpIssue,checklist,follow,takeFocus,overview,versions,changed,schedule,board,batchInfo,fromTemplate,syncTasks,trialTask,overdue,archive,report};
};
