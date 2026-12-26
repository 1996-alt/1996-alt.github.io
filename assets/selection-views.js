window.createSelectionViews=function(ui){
  'use strict';
  const w=window,B=w.SelectionModel,P=w.ProcessLink,M=w.ProjectModel,E=w.Engineering;
  const {add,txt,err,bar,button,go,panel,controls,values,stats,table,files,fmt,space,run,context,api}=ui;
  const names={selectmix:'配方智能选型',evaluate:'试验结果评价'};
  const pairs=a=>a.map(x=>[x,x]);
  const formula=g=>g.formulaId?'F'+g.formulaId:'未绑定';
  function selectmix(host){
    const s=space(),ctx=context(),uv=ctx.coating==='UV';
    const box=panel(host,'按用途筛选材料');
    txt(box,[ctx.product,ctx.substrate,ctx.coating].join(' / ')+' · 根据公开用途、体系和数值范围初筛，按体系、基材关键词和可计算字段排序。');
    const q=s.brief||{goal:uv?'光固化':ctx.coating==='无溶剂'?'热熔胶':ctx.coating==='溶剂型'?'聚氨酯':'压敏胶',
      aid:uv?'光引发剂':ctx.coating==='无溶剂'?'':'润湿',scope:'match',band:'0'};
    const f=controls(box,[
      ['goal','主材用途','select',pairs(B.goals)],['aid','辅材功能','select',[['','不选辅材'],...pairs(B.functions)]],
      ['scope','体系证据','select',[['match','仅明确提及当前体系'],['all','含体系待核材料']]],
      ['keyword','主材关键词','text'],['solid','主材供货固含 %'],['band','固含允差 ±百分点'],['vis','供货黏度上限 mPa·s']
    ],q);
    f.keyword.placeholder='牌号、用途或基材';f.keyword.maxLength=100;
    txt(box,'数值条件只筛主材，规格范围须整体满足。请核对黏度的温度和剪切条件。用途匹配不代表配伍、附着力或成膜性能已验证。');
    const link=bar(box);
    button(link,'按当前基材筛选',()=>{f.keyword.value=ctx.substrate;refresh();});
    button(link,'打开材料库',()=>api().select());
    button(link,'方案对比',()=>go('compare'));
    button(link,'试验结果评价',()=>go('evaluate'));
    const cards=add(host,'div',null,'sel-columns'),draft=panel(host,'组合试算');
    const cached=s.basket??={};
    const usable=new Set();
    const preview=()=>{
      draft.replaceChildren();add(draft,'h3','组合试算');
      const items=[cached.base,cached.aid].filter(Boolean);
      if(!cached.base){txt(draft,'请先从上方选择主材。投料量由你填写，系统不会根据用途猜测比例。');return;}
      if(items.some(t=>!usable.has(t.id))){
        txt(draft,'所选材料缺少当前体系依据或直接计算数据。请改选有明确依据的材料。');return;
      }
      const form=controls(draft,items.map((t,i)=>['m'+i,(i?'辅材':'主材')+'投料 kg']),Object.fromEntries(items.map((t,i)=>['m'+i,t.kg])));
      if(items.length===2){
        const details=add(draft,'details');add(details,'summary','由目标混合固含反算两项投料');
        txt(details,'仅用于核对质量平衡。未验证添加量、有效物含量和相容性，计算比例不能用作推荐用量。');
        const b=controls(details,[['total','合计投料 kg'],['target','目标混合固含 %']],cached.balance||{});
        const note=txt(details,'');
        details.oninput=()=>{cached.balance=values(b);note.textContent='';};
        button(bar(details),'反算并填入试算区',()=>{
          try{
            const kg=B.balance(items,b.total.value,b.target.value);
            kg.forEach((x,i)=>form['m'+i].value=x);
            note.textContent='已按两项公开数据反算，请结合供货方限制另核。';compute();w.Projects.mark();
          }catch(e){note.textContent=e.message;}
        });
      }
      const result=add(draft,'div');
      const compute=()=>{
        result.replaceChildren();
        items.forEach((t,i)=>t.kg=form['m'+i].value);
        try{
          const {recipe:r,refs,v}=B.prepare(items);
          stats(result,[['理论质量固含',r.S*100,'%'],['总投料',r.total,'kg'],['计入不挥发分',r.total*r.S,'kg']]);
          txt(result,'仅按公开固含或注明的不挥发分试算。确认后替换配方计算草稿，保留已保存版本。密度、报价和挥发组成需另核。');
          button(bar(result),'写入配方综合计算',()=>{
            if(!confirm('用所选材料及投料量替换当前配方草稿？已有版本保留，草稿中的报价和物性设置会清除。'))return;
            api().restoreFormula(v,refs);w.Projects.mark();
          },true);
        }catch(e){txt(result,e.message);}
      };
      Object.values(form).forEach(el=>el.oninput=compute);compute();
    };
    function group(config,role){
      const main=role==='base',pool=B.find(config,ctx,role);
      const box=panel(cards,(main?'主材':'辅材')+' · '+pool.list.length+' 个候选');
      for(const t of pool.list)if(t.fit&&t.c)usable.add(t.id);
      const title=main?'主材候选':'辅材候选';
      if(pool.unknown||pool.missing)txt(box,'缺少体系证据 '+pool.unknown+' 个 · 缺少所需数值 '+pool.missing+' 个');
      if(!pool.list.length){delete cached[role];txt(box,'没有符合条件的候选。可放宽筛选，仍需人工核对体系。');return;}
      const pick=ui.input(ui.grid(box),title,'','select',[['','请选择材料'],...pool.list.map((t,i)=>[i,t.r.name+(t.fit?'':' · 体系待核')+(t.c?'':' · 查资料')])]);
      const index=pool.list.findIndex(t=>t.id===cached[role]?.id);
      if(index<0)delete cached[role];else pick.value=index;
      const detail=add(box,'div');
      function show(){
        detail.replaceChildren();
        if(pick.value===''){
          pool.list.slice(0,3).forEach((t,i)=>{
            const line=bar(detail);
            button(line,t.r.name,()=>{pick.value=i;pick.onchange();});
            add(line,'span',t.reasons[0],'pl-muted');
          });
          return;
        }
        const item=pool.list[+pick.value],{r,c}=item;
        add(detail,'strong',r.name);
        txt(detail,item.reasons.join(' · '));
        if(!item.fit)err(detail,'缺少当前体系的明确证据。仅供查阅，不能直接组配。');
        if(r.properties)txt(detail,r.properties);
        if(c)txt(detail,c.info);
        if(r.limit)txt(detail,r.limit);
        files(detail,[[r.source||'原始资料',r.url]]);
        button(bar(detail),'查看材料详情',()=>w.MaterialTools.show(r));
        if(!c&&item.fit)w.MaterialTools.actions(detail,r);
        if(!c)txt(detail,'无可直接写入的供货固含或干基数据，可到材料库核对适用工具。');
      }
      pick.onchange=()=>{
        const item=pick.value!==''&&pool.list[+pick.value];
        delete cached.balance;
        if(item)cached[role]={id:item.id,kg:''};else delete cached[role];
        show();preview();w.Projects.mark();
      };
      show();
    }
    function refresh(){
      cards.replaceChildren();draft.replaceChildren();usable.clear();
      const config=s.brief=values(f);
      try{
        if(Object.values(f).some(c=>!c.validity.valid))throw Error('请核对筛选范围。');
        group(config,'base');
        if(config.aid)group(config,'aid');else delete cached.aid;
        preview();
      }catch(e){err(draft,e.message);}
      w.Projects.mark();
    }
    for(const field of Object.values(f))field.oninput=refresh;
    refresh();
  }
  const defaults={auto:'global',scope:'all',min:2};
  function rating(q,s=space(),g=P.shared(),ctx=context(),records=w.CoatingRoute.trialRows()){
    const data=w.DecisionModel.trials(records,ctx,w.CoatingRoute),versions=M.retain(s);
    return B.judge(data.matched.map(t=>records[t.index]),versions,M.activeBatches(s),q,g,M.lotChecks(s,records,w.Projects.data()));
  }
  function summary(h,r){
    const best=r.passed[0];
    txt(h,'干涂量 '+fmt(r.dry)+' ± '+fmt(r.tol)+' g/m² · 缺陷率 ≤ '+fmt(r.max)+'% · 至少 '+r.min+' 批'+
      (r.speed?' · 线速 ≥ '+fmt(r.speed)+' m/min':'')+(r.cost!=null?' · 原料 ≤ '+fmt(r.cost)+' 元/m²':''));
    if(best)txt(h,best.materials?'优先组用料 · '+best.materials:'优先组未记录现场用料，请另行核对。');
    txt(h,'候选 '+r.passed.length+' / '+r.all.length+' 组。'+(best?'优先复验 F'+best.id+' · '+best.n+' 批 · '+best.speed+' m/min · 湿膜 '+best.wet+' µm · 最高缺陷率 '+fmt(best.worst)+'%。':'当前没有满足全部条件的组合。'));
  }
  function evaluate(host){
    const state=space(),g=P.shared(),d=P.derive(g);
    const h=panel(host,'常规试验 · 按实测条件分组');
    const a=bar(h);
    button(a,'录入试验',()=>document.querySelector('#sideNav [data-key=experiment]').click());
    button(a,'历史试验对比',()=>go('history'));
    button(a,'配方版本',()=>go('compare'));
    if(!w.Projects.live()){
      txt(h,'请先打开工程项目。正式评价按工程内配方版本和已提交的常规试验统计，临时记录仍可在历史页查看。');
      button(a,'打开工程项目',()=>go('projects'),true);return;
    }
    const f=controls(h,[
      ['scope','评价范围','select',[['all','本项目全部版本'],['current','仅当前配方版本']]],
      ['auto','干涂量依据','select',[['global','跟随全局干涂量'],['manual','指定统一目标']]],
      ['dry','独立目标 g/m²'],['tol','允许绝对偏差 g/m²'],['max','允许最高缺陷率 %'],['min','最少不同批次'],
      ['speed','最低线速 m/min'],['cost','原料成本上限 元/m²'],['route','指定路线代号','text']
    ],state.criteria||defaults);
    f.route.maxLength=100;
    if(g.trialDemo)err(h,'当前为示例工况，请清空共享参数并设置实际评价条件。');
    txt(h,'全局目标 '+(d.dry?fmt(d.dry)+' g/m²':'未填')+' · 线速、原料成本及路线可留空。原料成本按版本报价、统一目标、当前良率和加成计算，缺失值不按零元处理。');
    const out=add(host,'div');
    function draw(){
      f.dry.parentElement.hidden=f.auto.value!=='manual';
      const q=state.criteria=values(f);
      out.replaceChildren();
      const card=panel(out,'评价结果');
      try{
        if(Object.values(f).some(c=>!c.parentElement.hidden&&!c.validity.valid))throw Error('请核对目标范围。');
        const r=rating(q);
        summary(card,r);
        txt(card,'同一配方版本、路线、用料牌号与编码、涂宽、线速、湿膜、流量和间隙才合组。不同来料批号可对照，未记录用料的试验单列，请核对实际材料。按各批最高缺陷率、最大干涂量偏差从低到高、再按线速从高到低排列。合法复测只算一批，保留全部读数检查超限。同名独立批、同批条件变更和未关闭异常需复查。');
        txt(card,'范围外 '+r.other+' 条 · 示例及未标条件记录不参与。缺陷率先算批内均值，再按批次等权。');
        if(!r.all.length){txt(card,'暂无符合范围的正式记录。请核对路线、配方版本或补录试验。');return;}
        const list=add(card,'div',null,'pm-list');
        let n=0;
        const more=button(bar(card),'查看更多组合',append);
        function append(){
          for(const t of r.all.slice(n,n+10)){
            const row=add(list,'div',null,'pm-row'),left=add(row,'div');
            add(left,'strong',[t.id?'F'+t.id:'未绑定',t.route||'未关联路线',t.n+' 批',t.pass?'可复验':[...t.issues].join('、')].join(' · '),t.pass?'pj-tag':'pj-amber');
            txt(left,t.materials?'用料 · '+t.materials:'未记录现场用料，按配方与工况评价。');
            txt(left,t.width+' mm · '+t.speed+' m/min · 湿膜 '+t.wet+' µm · '+t.flow+' mL/min · 间隙 '+t.gap+' µm');
            txt(left,'缺陷率均值 '+fmt(t.mean)+'% / 最高 '+fmt(t.worst)+'% · 干涂量最大偏差 '+fmt(t.error)+' g/m² · 原料 '+(t.per==null?'未核价':fmt(t.per)+' 元/m²'));
            const detail=add(left,'details');add(detail,'summary','核对批次与读数');
            table(detail,['批次','来料批号','干涂量 g/m²','缺陷率 %','判定'],t.records.map(x=>[x.batch+(x.repeatOf?' · '+(M.modes[x.mode]||'复测'):''),(x.field?.materials||[]).map(m=>m.lot||'—').join('、')||'—',x.dry,x.defect,({stable:'稳定',unstable:'失稳'})[x.status]||'待复测']));
            if(t.pass)button(bar(row),'预览复验工况',()=>{
              const v=M.retain(state).find(x=>x.id===t.id);
              const patch=w.CoatingFlow.recipePatch(v.recipe);
              for(const k of ['area','loss','yieldRate'])delete patch[k];
              P.edit({...patch,formulaId:v.id,planKey:v.id,refs:v.sources,origin:'复验 F'+v.id,basis:'film',amount:t.wet,speed:t.speed,width:t.width},
                '按版本物性和报价带入实测涂宽、线速、湿膜。保留订单面积、良率和加成。间隙 '+t.gap+' µm 需独立核对，预测值与实测可能有偏差。');
            });
          }
          n+=10;more.hidden=n>=r.all.length;
        }
        append();
      }catch(e){err(card,e.message);}
    }
    h.oninput=draw;draw();
  }
  function report(article,actions,energy,reverse){
    const s=space(),g=P.shared(),m=w.Projects.live(),d=P.derive(g);
    if(!m)return;
    const h=panel(article,'工程总结 · '+m.id.slice(0,8));h.classList.add('eng-hero');
    const tr=w.Projects.data().trials,rows=M.agenda(s,tr,w.Projects.data()),p=M.progress(s,tr,rows);
    const active=M.retain(s).find(v=>v.id===g.formulaId);
    const counts=M.trialStats(tr);
    txt(h,[m.stage,formula(g),'配方 '+s.versions.length+' 版','已核 DOE '+p.done+'/'+p.points+' 点','常规试验 '+counts.total+' 条','独立批次 '+counts.batches+' 批','同批复测 '+counts.retests+' 次'].join(' · '));
    if(g.trialDemo)err(h,'当前为示例工况，仅供演示。');
    if(reverse?.demo&&!g.trialDemo)err(h,'反推含示例参数，仅供演示。');
    if(p.examples||s.batches?.some(b=>b.demo))txt(h,'进度包含标记的示例记录。');
    if(P.summary(g))txt(h,'当前工况 · '+P.summary(g));
    if(active)files(h,active.sources.filter(([name,url])=>w.MaterialTools.choices.some(c=>c.r.name===name&&c.url===url)));
    const selected=['base','aid'].map(k=>s.basket?.[k]).filter(Boolean);
    if(selected.length){
      const names=selected.map(t=>B.registry.get(t.id)?.name).filter(Boolean);
      if(names.length)txt(h,'选型草稿 · '+names.join(' / ')+'。未自动作为已验证配方。');
    }
    const a=add(h,'div',null,'sel-columns');
    const cost=add(a,'div'),tests=add(a,'div');
    add(cost,'strong','订单与工艺');
    txt(cost,d.order?P.orderSummary(g):'未设置订单。');
    if(energy)txt(cost,'综合成本 '+fmt(energy.r.per)+' 元/合格 m²，整单 '+fmt(energy.r.sum)+' 元。');
    if(reverse?.data.ok){
      const t=reverse.data;
      txt(cost,'反推试算 '+fmt(t.lo)+'–'+fmt(t.hi)+' m/min · 建议复核 '+fmt(t.speed)+' m/min、'+fmt(t.flow)+' L/min。上限受'+t.limit+'约束。'+(reverse.cap?'已考虑分区干燥。':'未叠加分区干燥。'));
      if(t.slowHours!=null)txt(cost,'工时上限 '+reverse.v.hours+' h，负偏差下需 '+fmt(t.slowHours)+' h。');
      if(t.stay!=null)txt(cost,'停留下限 '+reverse.v.seconds+' s，正偏差下 '+fmt(t.stay)+' s。');
    }else if(reverse)err(cost,reverse.data.reason);else txt(cost,'暂无有效反推结果。');
    add(tests,'strong','试验评价');
    let evaluated=false;
    if(s.criteria)try{
      const r=rating(s.criteria);
      txt(tests,(s.criteria.scope==='current'?'仅当前版本':'项目全部版本')+(s.criteria.route?' · 已限定路线':'')+' · '+(s.criteria.auto==='manual'?'独立目标':'全局目标'));
      summary(tests,r);evaluated=!!r.passed.length;
      if(r.passed.length)table(tests,['版本','最高缺陷率 %','最大偏差 g/m²','原料 元/m²'],r.passed.slice(0,3).map(x=>['F'+x.id+' · '+x.speed+' m/min',x.worst,x.error,x.per]));
      const flags=new Map();
      for(const group of r.all)for(const reason of group.issues)flags.set(reason,(flags.get(reason)||0)+1);
      if(flags.size)txt(tests,'待核组数 · '+[...flags].map(([k,v])=>k+' '+v).join('，'));
    }catch(e){txt(tests,'评价条件待补齐。'+e.message);}
    else txt(tests,'请在试验结果评价中设置质量目标。');
    txt(h,'质量追溯 · 未关闭 '+p.pending+' 点 · 待重算 '+p.stale+' 项 · 归档待办 '+p.actions+' 项');
    const todo=[];
    if(p.stale)todo.push('先重新分析 '+p.stale+' 项质量数据');
    if(p.lotDue)todo.push('跟进 '+p.lotDue+' 个批次');
    if(p.proofDue)todo.push('核对 '+p.proofDue+' 项缺图记录');
    if(p.pending)todo.push('复核 '+p.pending+' 个未关闭异常点');
    if(p.remaining)todo.push('完成 '+p.remaining+' 批常规试验');
    if(p.done<p.points||p.drafts||p.blocked)todo.push('核实 DOE 点位、草稿和测试条件');
    if(!s.criteria)todo.push('补充试验评价指标');
    else if(!evaluated)todo.push('核对评价条件并补充实测');
    if(!active)todo.push('确认配方版本');
    if(!E.matched(g).cap&&d.solid<100)todo.push('补做同工况干燥校核');
    txt(h,'下一步 · '+(todo.join('，')||'核对试验依据和项目目标后再归档')+'。评价仅供复验排序，不能代替放行判断。');
    const designs=[...s.runs.values()].flatMap(r=>[r.doe,...r.pastDesigns||[]].filter(Boolean));
    if(designs.length)table(h,['设计','版本','响应','已核点','效应核对'],designs.map(x=>{
      const n=M.pointValues(x).filter(v=>v!=null).length;
      const usable=n===x.points.length&&!x.points.some(p=>p.draft)&&!M.methodIssue(x);
      return [(x.plan.example?'示例 ':'')+x.id.slice(0,8),formula(x.baseline||{}),E.responses[x.plan.response],n+'/'+x.points.length,usable?M.pointResults(x).conclusion:'待逐点核实'];
    }));
    txt(h,'总结含当前工况、成本及所用材料来源，省略项目名称、人员、原始批号和处理备注。');
    button(actions,'下载工程总结',async()=>{
      try{
        const saved=await w.Projects.ensureSaved({verifyFiles:true});
        w.Projects.verifySaved(saved);
        if(!h.isConnected||m.id!==saved.id||document.body.dataset.view!=='analysis')return;
      }catch(e){alert('请先完成工程保存。'+e.message);return;}
      const lines=[w.APP_VERSION.v,new Date().toLocaleString('zh-CN'),Object.values(context()).join(' / '),h.innerText,...Array.from(h.querySelectorAll('a'),l=>l.href)];
      const a=add(actions,'a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));a.download='工程总结-'+m.id.slice(0,8)+'.txt';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    });
  }
  return {names,selectmix,evaluate,report};
};
