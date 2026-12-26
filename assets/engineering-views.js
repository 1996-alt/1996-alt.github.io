window.createEngineeringViews=function(ui){
  'use strict';
  const w=window,P=w.ProcessLink,C=w.CoatingFlow,E=w.Engineering,D=w.DecisionModel;
  const {add,txt,err,bar,button,go,panel,input,grid,controls,values,stats,table,files,fmt,space,run,context,render,metrics,api}=ui;
  const pages={dashboard:'工艺驾驶舱',doe:'智能试验设计 DOE',energy:'能耗与综合成本',multi:'多目标配方优化'};
  const jump=(host,key,label,main)=>button(host,label||pages[key],()=>go(key),main);
  const tool=(host,key,label)=>button(host,label,()=>P.go(key));
  const reportLink=h=>jump(h,'analysis','查看工艺报告');
  function historyRows(){
    let raw;
    try{raw=w.CoatingRoute.trialRows();}
    catch{throw Error('本机试验记录不可读。');}
    return D.trials(raw,context(),w.CoatingRoute).matched;
  }
  function baseline(h){
    const g=P.shared();
    txt(h,P.summary(g)||'全局工况尚未填写。可从配方或材料库带入，或点击「全局参数」录入。');
    if(g.trialDemo)err(h,'含虚构示例参数，仅供验算。');
    const a=bar(h);
    button(a,'选取材料',()=>api().select());
    button(a,'配方综合计算',()=>api().open('glue'));
    if(!P.summary(g)&&!g.area)button(a,'预览虚构工况',()=>P.edit({origin:'虚构工况',trialDemo:true,basis:'film',width:1200,speed:25,solid:40,rho:1.08,dryRho:1.35,amount:50,area:1800,price:10,loss:5,mix:[['water',1]],url:'',range:null,visc:'',length:'',target:''},'仅用于验证换算。保存后进入单独的示例工况。'));
    return a;
  }
  function validEnergy(){
    const s=run(),g=P.shared(),v=s.energyDraft;
    if(!v){
      s.energyError=[...space().runs.values()].some(other=>other!==s&&other.energyDraft)?'其他工况的能源输入已单独保留。请按当前工况重新核算。':'';
      return null;
    }
    const cap=E.matched(g).cap;
    try{
      if(s.energyInvalid)throw Error('能源输入有误，请修正后重算。');
      s.energy={r:E.energy(g,v,cap),v:{...v,yieldRate:P.derive(g).yieldRate},cap:v.mode==='thermal'?cap:null};
      s.energyError='';
      return s.energy;
    }catch(ex){s.energy=null;s.energyError=ex.message;return null;}
  }
  function energySummary(h,x){
    const {r,v}=x;
    txt(h,(v.mode==='thermal'?'电热估算，效率 '+v.eff+'%':'平均功率与用气流量核算')+' · 合格面积 '+fmt(r.good)+' m² · 良率 '+v.yieldRate+'% · 电价 '+v.electric+' 元/kWh');
    stats(h,[['每合格平方米',r.per,'元'],['订单总成本',r.sum,'元'],['单位电耗',r.kwhPer,'kWh/m²'],['每平方米能源费',r.energyPer,'元'],['用电量',r.kwh,'kWh'],['用气量',r.gas,'Nm³']]);
    table(h,['成本项','整单 元','合格品 元/m²','占比 %'],[['涂液',r.material],['基材及按面积费用',r.base],['电费',r.elecCost],['气费',r.gasCost],['工时及固定费用',r.operation]].map(([k,y])=>[k,y,y/r.good,r.sum?100*y/r.sum:'—']));
    txt(h,'毛涂布面积 '+fmt(r.area)+' m² · 运行 '+fmt(r.hours)+' h · 净用料 '+fmt(r.net)+' kg · 备料 '+fmt(r.total)+' kg · 平均用电功率 '+fmt(r.power)+' kW。');
    if(v.mode==='meter'&&r.gas)txt(h,'气价 '+v.gasPrice+' 元/Nm³ · 单位气耗 '+fmt(r.gasPer)+' Nm³/m²。');
    if(r.margin!=null&&r.margin<0)err(h,'当前线速超出分区干燥估算上限，成本仅为假设值。');
  }
  function energy(host){
    const g=P.shared(),d=P.derive(g),s=run(),{cap}=E.matched(g);
    const box=panel(host,'按合格品面积核算订单');
    const a=baseline(box);tool(a,'capacity','分区干燥能力');tool(a,'order','核对订单用量');
    stats(box,[['合格面积',d.area,'m²'],['面积良率',d.yieldRate,'%'],['毛涂布面积',d.order?.gross,'m²'],['湿料单价',d.price,'元/kg'],['备料加成',d.loss,'%'],['分区总需热',cap?.data.power,'kW']]);
    const f=controls(box,[['mode','能源依据','select',[['meter','平均电功率及气量'],['thermal','分区热耗推算电加热']]],['kw','产线平均有功功率 kW'],['eff','电热系统总效率 %'],['aux','其他用电功率 kW'],['electric','电价 元/kWh'],['start','开机额外用电 kWh'],['gas','平均用气 Nm³/h'],['startGas','开机额外用气 Nm³'],['gasPrice','气价 元/Nm³'],['base','基材等 元/毛 m²'],['hour','非能源费用 元/h'],['fixed','每单固定费用 元']],s.energyDraft||{mode:'meter',start:0,gas:0,startGas:0,base:0,hour:0,fixed:0,aux:0});
    txt(box,'面积和良率在「全局参数」修改。备料加成只增加涂液采购量，勿重复计入废品。运行功率不含开机额外消耗，未发生的费用填 0。电热模式仅用于全电加热，热耗与计量值不叠加。');
    const out=add(host,'div');
    function draw(){
      const v=s.energyDraft=values(f);s.energy=null;out.replaceChildren();
      const model=v.mode==='thermal';
      for(const k of ['kw','gas','gasPrice','startGas'])f[k].parentNode.hidden=model;
      for(const k of ['eff','aux'])f[k].parentNode.hidden=!model;
      try{
        s.energyInvalid=Object.values(f).some(x=>!x.parentNode.hidden&&!x.validity.valid);
        const x=validEnergy();
        if(!x)throw Error(s.energyError);
        const r=x.r;
        const card=panel(out,'能耗与成本构成');
        energySummary(card,s.energy);
        const row=bar(card);
        button(row,'设为本产品比较基准',()=>{space().baseCost={per:r.per,example:!!g.trialDemo,area:r.good};draw();});
        reportLink(row);
        delta(card,r);
      }catch(e){err(out,e.message);}
    }
    box.oninput=draw;draw();
  }
  function delta(h,r){
    const base=space().baseCost;
    if(!base)return;
    if(base.example!==!!P.shared().trialDemo){txt(h,'示例与实际工况分开，未比较基准。');return;}
    const diff=base.per-r.per;
    txt(h,(base.example?'示例基准':'本产品基准')+' '+fmt(base.per)+' 元/m²（'+fmt(base.area)+' m²）· 当前每平米'+(diff>=0?'降低 ':'增加 ')+fmt(Math.abs(diff))+' 元，按本单面积折算 '+fmt(Math.abs(diff)*r.good)+' 元。请核对产品规格、费用口径和订单规模。');
  }
  const doeRefs=[['NIST · 两水平全因子设计','https://www.itl.nist.gov/div898/handbook/pri/section3/pri3331.htm'],['NIST · 中心点','https://www.itl.nist.gov/div898/handbook/pri/section3/pri337.htm']];
  function doeSummary(h,x){
    const {plan:p,result:r}=x;
    txt(h,'设计编号 '+x.id.slice(0,8)+' · '+(x.mode==='points'?'逐点记录':'批量录入或计划阶段'));
    const problem=w.ProjectModel.methodIssue(x);
    if(problem)err(h,problem);
    if(p.example)err(h,'含示例工况，仅供演示。');
    const issues=p.rows.filter(t=>t.flags.length).length;
    txt(h,p.axes.map(a=>E.factors[a.k]+' '+fmt(a.a)+'–'+fmt(a.b)).join(' · '));
    txt(h,'共 '+p.rows.length+' 次 · 角点重复 '+p.reps+' 次 · 中心点 '+p.centers+' 次 · 随机种子 '+p.seed+' · 响应为'+E.responses[p.response]+'。');
    txt(h,(p.env?'已检查工艺窗口':'未校核工艺窗口')+' · '+(p.cap?'沿用同一挥发组成和烘区条件':'未校核分区干燥')+'。各组合暂用基准湿密度。');
    if(issues)err(h,issues+' 个组合有约束提示，须调整设计或复核。未自动剔除任何试验点。');
    if(r){
      add(h,'p',r.conclusion,'pl-info');
      table(h,['主效应与两因素交互','效应 · '+E.responses[p.response]],r.terms.map(t=>[t.name,t.value]));
      if(r.curve!=null)txt(h,'中心均值减角点均值 '+fmt(r.curve)+'，用于观察曲率线索。');
      txt(h,'效应按编码为正和负两组的响应均值之差计算。交互使用编码乘积。中心点不参与效应计算，未检验显著性。');
    }
  }
  function download(h,title,rows){
    button(h,title.includes('逐点记录')?'下载逐点记录 CSV':'下载试验表 CSV',async()=>{
      try{w.Projects.verifySaved(await w.Projects.ensureSaved());}
      catch(e){alert('请先保存工程。'+e.message);return;}
      if(!h.isConnected)return;
      const file=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
      const a=add(h,'a');a.download=title+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+file],{type:'text/csv;charset=utf-8'}));a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    });
  }
  function doe(host){
    const s=run(),g=P.shared(),d=P.derive(g),{env,cap}=E.matched(g);
    const box=panel(host,'两水平全因子试验');
    const links=baseline(box);tool(links,'window','工艺窗口');tool(links,'capacity','分区干燥能力');jump(links,'history','历史试验');
    const init=s.doeDraft||{count:2,response:'defect',reps:1,centers:3,seed:37};
    const f=controls(box,[['count','因素数','select',[2,3,4].map(x=>[x,x+' 个'])],['reps','每个角点重复 1–3 次'],['centers','中心点数','select',[[0,'无'],[3,'3 次'],[5,'5 次']]],['seed','随机种子（正整数）'],['response','实测响应','select',Object.entries(E.responses)]],init);
    const factors=['speed','film','solid','gap'].map((k,i)=>{
      const letter='ABCD'[i];
      const c=controls(box,[['k',letter+' 因素','select',Object.entries(E.factors)],['low',letter+' 低水平'],['high',letter+' 高水平']],init.factors?.[i]||{k});
      c.k.onchange=()=>{c.low.value=c.high.value='';draft();};return c;
    });
    const actions=bar(box),hint=add(box,'div'),out=add(host,'div');
    txt(box,'请使用已核实的试验边界。随机排列角点，中心点均匀分布。输出的是设计组合，不是设备指令。');
    files(box,doeRefs);
    const snapshot=()=>({...values(f),factors:factors.map(values)});
    function draft(){
      s.doeDraft=snapshot();
      factors.forEach((c,i)=>c.k.parentNode.parentNode.hidden=i>=+f.count.value);
      hint.replaceChildren();
      txt(hint,'预计 '+(2**Number(f.count.value)*Number(f.reps.value)+Number(f.centers.value))+' 次。'+(s.doe?'下方保留已生成的设计，重新生成后更新。':''));
    }
    box.oninput=draft;
    const recommend=()=>{
      const scores=s.sens?.items||[];
      const ranked=scores.filter(x=>x.size>0).map(x=>x.k==='amount'&&g.basis==='film'?'film':x.k).filter(k=>Object.hasOwn(E.factors,k));
      const keys=[...new Set([...ranked,'speed','film','solid','width'])].filter(k=>k!=='film'||f.response.value!=='wet');
      if(keys.length<+f.count.value)keys.push('gap');
      factors.slice(0,+f.count.value).forEach((c,i)=>{c.k.value=keys[i];c.low.value=c.high.value='';});
    };
    function around(){
      for(const c of factors.slice(0,+f.count.value)){
        const k=c.k.value,x=k==='gap'?env?.v.gap:d[k];
        if(x){c.low.value=fmt(x*.95);c.high.value=fmt(Math.min(k==='solid'?100:Infinity,x*1.05));}
      }
      draft();
    }
    button(actions,'按基准上下浮动 5%',around);
    if(E.validSens(s)){
      button(actions,'按敏感性选因素',()=>{recommend();around();txt(hint,'优先采用「'+s.sens.name+'」的可选影响因素，不足时依次补入线速、湿膜、固含、涂宽。范围按基准 ±5% 暂填，请核实。');});
    }else jump(actions,'sensitivity','查看敏感性');
    button(actions,'生成试验设计',()=>{
      draft();
      try{
        const v=snapshot();v.factors=v.factors.slice(0,+v.count);
        const plan=E.design(g,v,env,cap);
        if(s.doe){s.pastDesigns??=[];s.pastDesigns.unshift(s.doe);}
        s.doe=w.ProjectModel.newDesign(plan,v);s.doe.baseline={...g};
        if(w.Projects.live())s.doe.route=w.Projects.data().route;
        w.Projects.mark();show();
      }catch(e){err(hint,e.message);}
    },true);
    function show(){
      out.replaceChildren();const x=s.doe;if(!x)return;
      const p=x.plan,card=panel(out,'已生成的试验顺序');
      if(!E.sameChecks(p,env,cap))err(card,'已生成的设计仍保留当时的校核。窗口或干燥记录已变化，请重新核对。');
      const info=add(card,'div');doeSummary(info,x);
      const designKeys=[...new Set([...p.axes.map(a=>a.k),'speed','film','solid','width',...(p.env?['gap']:[])])];
      const labels=['编号','点型',...designKeys.map(k=>E.factors[k]),'净供液 L/min','理论干涂量 g/m²','校核提示'];
      const rows=p.rows.map(r=>[r.id,r.code[0]?'角点':'中心',...designKeys.map(k=>r.x[k]),r.flow,r.dry,r.flags.join('、')||'—']);
      w.Projects.pointEditor(card,x,show);
      const more=add(card,'details');add(more,'summary','展开计划全表与校核条件');
      table(more,labels,rows);
      const actions=bar(card);download(actions,(p.example?'示例 · ':'')+'DOE 试验计划',[[p.example?'示例 · 编号':'编号',...labels.slice(1),'实测 '+E.responses[p.response]],...rows.map(r=>[...r,''])]);
      if(x.points.some(t=>t.log.length)){
        download(actions,(p.example?'示例 · ':'')+'DOE 逐点记录 '+x.id.slice(0,8),[['设计编号','点号','记录版本','状态','测试温度 ℃','实测 '+E.responses[p.response],...designKeys.map(k=>'实测 '+E.factors[k]),'来源试验编号','来源状态'],
          ...x.points.flatMap(t=>t.log.map((m,i)=>[x.id,t.id,i+1,m.accepted?'已核对':'偏差待核',m.temp??'',m.value,...designKeys.map(k=>m.actual[k]??''),m.trialId?'T-'+m.trialId:'',m.detached?'历史来源已清空':m.trialId?'关联现场':'独立录入']))]);
      }
      if(x.mode==='points'){
        txt(card,'当前采用逐点实测，未核或偏差待核的点不参与计算。');
        reportLink(actions);return;
      }
      if(w.ProjectModel.special(p)){
        txt(card,'黏度与剥离力请逐点填写温度及测试方法。仅全部核对且条件一致时计算效应。');
        if(x.text){const old=input(card,'原批量数据 · 待核实',x.text,'textarea');old.readOnly=true;}
        reportLink(actions);return;
      }
      const y=input(card,'实测响应 · 按编号顺序每行一个',x.text,'textarea');y.rows=4;
      const prefix=input(grid(card),'本机批次前缀','','text');
      txt(card,'示例前缀 A 对应 A-D01、A-D02。仅读取同产品条件、编号唯一且试验参数匹配的记录。');
      const act=bar(card),msg=add(card,'div');
      const reset=()=>{x.mode='manual';x.text=y.value;x.result=null;info.replaceChildren();doeSummary(info,x);msg.replaceChildren();};
      y.oninput=reset;
      button(act,'读取本机试验',()=>{
        msg.replaceChildren();
        try{
          const result=E.importTrials(p,historyRows().filter(t=>t.formulaId===x.baseline?.formulaId),prefix.value);
          if(y.value.trim()&&!w.confirm('用匹配的试验记录替换本页响应吗？'))return;
          y.value=result.join('\n');reset();
        }catch(e){err(msg,e.message);}
      });
      button(act,'计算效应',()=>{
        reset();
        try{
          x.result=E.effects(p,w.AnalysisModel.parse(y.value));info.replaceChildren();doeSummary(info,x);
          txt(msg,x.result.conclusion+'。完整结果见上方。');
        }catch(e){err(msg,e.message);}
      },true);
      reportLink(act);
    }
    draft();show();
  }
  function validMulti(){
    const st=space(),r=st.ranking;
    return r&&r.ids===st.plans.map(p=>p.id).join()&&(!r.from||JSON.stringify(r.from.opt)===r.snapshot)?r:null;
  }
  function multiSummary(h,r){
    const b=r.basis;
    txt(h,'统一干涂量 '+b.dry+' g/m² · 合格 '+b.area+' m² · 良率 '+b.yieldRate+'% · 加成 '+b.loss+'% · '+r.ok.length+' 个入围，'+r.excluded.length+' 个排除。');
    txt(h,'目标权重　'+r.keys.map(k=>E.goals[k]+' × '+r.settings[k]).join(' · '));
    if(r.keys.includes('dist')||r.keys.includes('visc'))txt(h,[r.keys.includes('dist')?'固含目标 '+r.settings.target+'%':'',r.keys.includes('visc')?'黏度目标 '+r.settings.visTarget+' mPa·s':''].filter(Boolean).join(' · '));
    if(!r.ok.length){err(h,'当前候选未通过。请核查缺失物性与约束，或在配方对比中补入其他配比。采样未覆盖全部可行方案。');return;}
    if(r.ok.length<2){err(h,'仅一份候选通过，需至少两份才能排序。');return;}
    const top=r.ok[0];
    if(r.keys.includes('power')||r.settings.maxHeat)txt(h,'需热口径　'+b.width+' mm · '+b.speed+' m/min · 进料 '+b.tin+' ℃。');
    if(r.from)txt(h,'配方来源　'+r.from.name+' · 按边界采样筛选。');
    stats(h,[['综合得分最高',top.item.name],['相对评分',top.score,'/ 100'],['非劣候选',r.ok.filter(x=>x.front).length,'个'],['首选原料费',top.out.cost,'元']]);
    if(r.ok.some(x=>x.item.example))err(h,'含示例物料，仅供试算。');
    txt(h,'每项目标按入围方案的最大、最小值换算，越低越好，相同值给同分。非劣表示没有其他方案在所有目标上都不差且至少一项更优。评分只用于本轮候选。');
  }
  function multi(host){
    const st=space(),g=P.shared(),d=P.derive(g);
    const box=panel(host,'成本、脱除量与物性目标');
    const a=bar(box);jump(a,'compare','加入或查看方案');jump(a,'optimize','调整配比边界');button(a,'选取材料',()=>api().select());
    if(!st.plans.length){txt(box,'从配方综合计算加入方案。可对多份快照评分，也可从单份配方的上下限生成候选。');return;}
    if(st.rankPending)err(box,'订单条件已更新，请重新计算多目标排序。');
    const init=st.multiDraft||{...st.basis,source:st.plans.length===1&&st.plans[0].opt?st.plans[0].id:'plans',cost:50,mass:30,dist:20,power:0,visc:0,target:d.solid||st.plans[0].recipe.S*100,visTarget:d.visc};
    const pick=input(grid(box),'候选来源',init.source,'select',[['plans','已有方案快照'],...st.plans.map(p=>[p.id,p.name+' · 按边界生成'])]);
    if(!pick.value)pick.value='plans';
    const basis=controls(box,[['area','合格面积 m²'],['yieldRate','面积良率 %'],['dry','干涂量 g/m²'],['loss','备料加成 %'],['width','涂宽 mm'],['speed','线速 m/min'],['tin','进料温度 ℃']],init);
    const read=bar(box);
    button(read,'读取全局条件',()=>{for(const k of ['area','yieldRate','dry','loss','width','speed'])basis[k].value=d[k]??'';clear();});
    button(read,'读取方案对比条件',()=>{for(const k of Object.keys(basis))basis[k].value=st.basis?.[k]??'';clear();});
    add(box,'h3','相对权重 · 0–100，填 0 忽略');
    const prefs=controls(box,[['cost','原料费'],['mass','理论脱除量'],['dist','固含偏差'],['power','挥发需热'],['visc','黏度偏差'],['target','目标固含 %'],['visTarget','目标黏度 mPa·s'],['capCost','可选原料费上限 元'],['maxHeat','可选挥发需热上限 kW']],init);
    txt(box,'按同一订单比较。挥发需热使用统一线速和涂宽，不含基材升温与热损失。黏度只填同温度、同剪切条件的实测值。');
    const pool=add(host,'div'),result=add(host,'div');
    let candidates=[],fields={},origin=null,signature='';
    function save(){
      st.multiDraft={source:pick.value,sourceKey:JSON.stringify(st.plans.find(p=>p.id===+pick.value)?.opt),...values(basis),...values(prefs)};
      if(signature){st.measured??=new Map();st.measured.set(signature,values(fields));}
    }
    function clear(){save();st.ranking=null;result.replaceChildren();}
    function build(){
      pool.replaceChildren();fields={};candidates=[];signature='';
      origin=st.plans.find(x=>x.id===Number(pick.value));
      const card=panel(pool,origin?'按配比边界生成候选':'已有配方快照');
      try{
        if(origin){
          button(bar(card),'恢复该方案订单条件',()=>{inherit();clear();});
          txt(card,'使用所选配方在成本优化中填写的到货价和边界。两行留膜比例相同时按湿料占比取 21 个点。其余按固含等距取点并保留各点及全区间最低原料费方案。仅比较生成的候选，不保证覆盖全部折中配比。');
          candidates=E.candidates(origin);
        }else candidates=st.plans.slice();
        signature=JSON.stringify([pick.value,candidates.map(x=>x.id),origin?.opt]);
        const previous=st.measured?.get(signature)||{};
        const more=add(card,'details');add(more,'summary',candidates.length+' 个候选 · 展开核对单价、固含及输入实测黏度');
        more.open=+prefs.visc.value>0;
        const group=grid(more);
        candidates.forEach(x=>{
          fields[x.id]=input(group,x.name+' · '+fmt(x.recipe.S*100)+'% · '+(x.recipe.price==null?'缺价':fmt(x.recipe.price)+' 元/kg')+' · 黏度 mPa·s',previous[x.id]);
        });
        more.oninput=clear;
        if(origin&&candidates.length===1)txt(card,'只生成一份候选。请核对固含范围和各行占比上下限，或改用已有方案。');
        const a=bar(card);button(a,'计算多目标排序',solve,true);
        if(origin)button(a,'修改该方案边界',()=>{st.optId=origin.id;go('optimize');});
      }catch(e){err(card,e.message);button(bar(card),'完善该方案报价和边界',()=>{st.optId=origin?.id;go('optimize');});}
    }
    function solve(){
      clear();
      try{
        if([basis,prefs,fields].some(x=>Object.values(x).some(c=>!c.validity.valid)))throw Error('请检查输入。');
        const b=values(basis),measured=values(fields);
        const r=E.rank(candidates,b,{...values(prefs),measured});
        st.rankPending=false;
        const card=panel(result,'候选排序');
        multiSummary(card,r);
        if(r.excluded.length)table(card,['排除的候选','原因'],r.excluded.map(x=>[x.item.name,x.reason]));
        if(!r.ok.length){jump(bar(card),'compare','手动补充配方方案');return;}
        if(r.ok.length>=2)st.ranking={...r,from:origin,snapshot:JSON.stringify(origin?.opt),ids:st.plans.map(p=>p.id).join()};
        table(card,['候选','评分','非劣','原料费 元','固含 %','理论脱除 kg','挥发需热 kW','黏度 mPa·s'],r.ok.map(x=>[x.item.name,r.ok.length>=2?x.score:'—',x.front?'是':'否',x.out.cost,x.out.solid,x.out.mass,x.out.power,measured[x.item.id]||'—']));
        const sel=input(grid(card),'核对候选',r.ok[0].item.id,'select',r.ok.map(x=>[x.item.id,x.item.name]));
        const detail=add(card,'div');
        function show(){
          detail.replaceChildren();
          const {item:x,out}=r.ok.find(t=>String(t.item.id)===sel.value),recipe=x.recipe;
          const parts=D.shares(recipe);
          table(detail,['原料','湿料占比 %','备料 kg'],recipe.list.map((a,i)=>[a.name,parts[i],parts[i]*out.total/100]));
          files(detail,x.sources);
          const a=bar(detail);
          button(a,'预览写入全局参数',()=>P.edit({...C.recipePatch(recipe),basis:'dry',amount:b.dry,loss:b.loss,area:b.area,yieldRate:b.yieldRate,speed:b.speed||g.speed,width:b.width||g.width,visc:measured[x.id],trialDemo:x.example||!!(g.trialDemo&&(!b.width||!b.speed)),origin:'多目标 · '+(origin?origin.name+' · ':'')+x.name+(x.example?'（含示例）':''),refs:x.sources,planKey:origin?null:x.id,formulaId:origin?null:x.id},'请核对密度、黏度、反应比例、相容性及实际性能。'),true);
          if(origin)button(a,'另存为对比方案',()=>{
            if(st.plans.length>=4){err(detail,'对比区已满，请先移除不需要的快照。');return;}
            const id=st.next++;st.plans.push({...x,id,name:'多目标试算 '+id,parent:origin.id,time:w.ProjectModel.now()});w.Projects.life.changed();st.basis=b;st.comparison=null;go('compare');
          });
          jump(a,'energy');jump(a,'dashboard');
        }
        sel.onchange=show;show();
      }catch(e){err(result,e.message);}
    }
    box.oninput=e=>{if(e.target!==pick)clear();};
    function inherit(){
      const source=st.plans.find(p=>p.id===+pick.value)?.opt||st.basis;
      for(const k of ['area','yieldRate','dry','loss'])basis[k].value=source?.[k]??'';
    }
    pick.onchange=()=>{inherit();clear();build();};
    if(String(init.source)!==pick.value||JSON.stringify(st.plans.find(p=>p.id===+pick.value)?.opt)!==init.sourceKey)inherit();
    build();
    if(validMulti()&&candidates.length)solve();
  }
  function dashboard(host){
    const s=run(),st=space(),g=P.shared(),d=P.derive(g),e=validEnergy(),r=validMulti(),{cap,env}=E.matched(g);
    const hero=panel(host);hero.classList.add('eng-hero');
    add(hero,'strong',Object.values(context()).join('　/　'));
    add(hero,'h3',g.origin||'当前工况');
    const nav=baseline(hero);
    jump(nav,'selectmix','配方智能选型');jump(nav,'evaluate','试验结果评价');
    jump(nav,'compare','配方方案');jump(nav,'reverse','反推参数');
    if(P.summary(g))stats(hero,[['线速',d.speed,'m/min'],['湿膜',d.film,'µm'],['干涂量',d.dry,'g/m²'],['净供液',d.flow,'L/min'],['理论脱除',d.mass,'kg/h'],['合格品成本',e?.r.per,'元/m²']]);
    files(hero,g.refs||(g.url?[[g.origin,g.url]]:[]));
    const issues=[],project=w.Projects.summary();
    if(w.Projects.live())w.Projects.life.board(host);
    else if(project.designs||project.pending){
      const strip=panel(host,'工程进度');
      stats(strip,[['DOE 设计',project.designs],['已核试验点',project.done+' / '+project.points],['待处理异常',project.pending]]);
      const buttons=bar(strip);jump(buttons,'history','试验档案');jump(buttons,'trace','异常追溯');
    }
    if(st.optPending||st.rankPending)issues.push('订单已变，请复核配方成本优化和多目标排序。');
    if(s.sens&&!E.validSens(s))issues.push('敏感性分析条件已变，请重新打开核算。');
    if(s.doe&&!E.sameChecks(s.doe.plan,env,cap))issues.push('试验设计沿用生成时的校核，当前窗口或干燥条件不同。');
    if(!d.flow)issues.push('供液换算未完成，请补齐涂宽、线速与湿膜换算条件。');
    if(env?.flags.length)issues.push('窗口提示 · '+env.flags.join('、'));
    if(cap&&cap.data.limit<d.speed)issues.push('干燥约束不足 · '+cap.data.bottleneck);
    const records=[];
    for(const pair of s.samples||[]){
      const [k,sample]=pair;
      const issue=w.Projects.invalid(sample);
      if(issue)issues.push(metrics[k]+' · 历史参考 · '+issue);
      else if(sample.quality)records.push(pair);
      else if(sample.qdraft?.text)issues.push(metrics[k]+' · 输入已更新，请重新分析。');
    }
    if(s.doe&&w.ProjectModel.methodIssue(s.doe))issues.push(w.ProjectModel.methodIssue(s.doe));
    for(const [k,x] of records){
      const q=x.quality.result;
      const count=w.Projects.pendingCount(x.quality);
      if(count)issues.push((x.quality.demo?'示例 · ':'')+(k==='other'?x.quality.input.title:metrics[k])+' · 待处理 '+count+' 点，原始超规格 '+q.out.length+' 点');
    }
    if(w.Projects.validForecast(s)&&s.forecast.data.points.some(x=>s.forecast.low!=null&&x<s.forecast.low||s.forecast.high!=null&&x>s.forecast.high))issues.push('质量预测点越过所填规格，请核对实测走势。');
    if(s.doe?.plan.rows.some(x=>x.flags.length))issues.push('已生成的试验包含约束提示。');
    let trialCount;
    try{trialCount=historyRows().length;}catch{trialCount=null;}
    // 首页指标从同次计算的数值生成，避免从其他卡片提取同名文字或重复单位。
    hero.dataset.metrics=JSON.stringify([d.speed,d.film,d.dry,project.pending,trialCount]);
    if(!s.samples?.size&&!project.designs&&!project.pending&&!P.summary(g)&&!d.area&&!s.energyDraft&&!records.length&&!s.doe&&!st.plans.length&&trialCount===0&&!s.energyError){
      const start=panel(host,'从哪里开始');
      txt(start,'已有订单可先填全局参数。首次体验可预览虚构工况，保存后在同一页切换分析工具。');
      const options=add(start,'div',null,'eng-cards');
      for(const [k,title,description] of [['multi','比较配方','从材料库选料，在配方综合计算中建立方案，比较成本与物性。'],['energy','估算每平米成本','用订单良率、用电、用气和工时费用核算合格品成本。'],['doe','设计一组试验','选择试验因素与边界，生成可下载的试验表。'],['quality','检查质量数据','粘贴连续读数，定位超规格点并查看短期趋势。']]){
        const tile=panel(options,title);txt(tile,description);jump(bar(tile),k,pages[k]||'质量数据分析');
      }
      return;
    }
    const warn=panel(host,'待核对 · '+issues.length);
    for(const t of issues)err(warn,t);
    if(!issues.length)txt(warn,'已有数据暂无越界提示。尚未核算的项目不作判定。');
    if(E.validSens(s)&&s.sens.items[0]?.size>0)txt(warn,s.sens.name+' · 在 ±'+s.sens.pct+'% 扰动下，最大影响因素为 '+s.sens.items[0].label+'。');
    const cards=add(host,'div',null,'eng-cards');
    const windowCard=panel(cards,'工艺窗口与干燥');
    for(const x of C.evidence(g))txt(windowCard,x);
    if(!env)txt(windowCard,'暂无同工况窗口校核。');
    if(!cap)txt(windowCard,'暂无同工况干燥校核。');
    if(cap){
      stats(windowCard,[['线速余量',cap.data.limit-d.speed,'m/min'],['总需热',cap.data.power,'kW']]);
      table(windowCard,['烘区','需热 kW','净余量 kW'],cap.data.zones.map(z=>[z.i,z.load,z.margin]));
    }
    const a=bar(windowCard);tool(a,'window','工艺窗口');tool(a,'capacity','干燥能力');jump(a,'sensitivity','敏感性');
    const cost=panel(cards,'订单与能耗');
    if(d.order)txt(cost,P.orderSummary(g));
    if(e){
      stats(cost,[['订单成本',e.r.sum,'元'],['能源费',e.r.energyCost,'元'],['合格面积',e.r.good,'m²'],['单位电耗',e.r.kwhPer,'kWh/m²']]);
      delta(cost,e.r);
    }else if(s.energyError)err(cost,s.energyError);else txt(cost,'填写订单面积、良率和能源单价后查看单位成本。');
    jump(bar(cost),'energy','核算能耗与综合成本',true);
    const plans=panel(cards,'同产品配方 · '+st.plans.length+' 份');
    if(r)multiSummary(plans,r);else txt(plans,'从配方综合计算加入快照，核对各行报价与试验边界。');
    const b=bar(plans);jump(b,'optimize','成本优化');jump(b,'multi','多目标优化');
    const quality=panel(cards,'质量与试验');
    if(records.length)table(quality,['指标','样本数','均值','Cpk'],records.map(([k,x])=>[(x.quality.demo?'示例 · ':'')+(k==='other'?x.quality.input.title:metrics[k]),x.quality.result.n,x.quality.result.mean,x.quality.design?'多工况':x.quality.result.cpk]));
    else txt(quality,'暂无同工况质量数据。');
    if(trialCount===null)err(quality,'本机试验记录不可读。');else txt(quality,'同产品条件本机试验 '+trialCount+' 条。');
    if(w.Projects.validForecast(s))txt(quality,(s.forecast.demo?'示例 · ':'')+s.forecast.label+' · 下一点估计 '+fmt(s.forecast.data.points[0])+'，回测 MAE '+fmt(s.forecast.data.winner.mae)+'。');
    if(s.doe)txt(quality,'DOE 共 '+s.doe.plan.rows.length+' 次 · '+(s.doe.result?s.doe.result.conclusion:'待填实测响应'));
    const c=bar(quality);jump(c,'quality','质量分析');jump(c,'trend','趋势');jump(c,'doe','设计试验');jump(c,'history','历史对比');
    txt(host,'数据来自当前页面计算与本机记录。页面没有连接生产设备，也不会下发参数。');
  }
  function report(article){
    const s=run(),x=validEnergy(),r=validMulti();
    if(x){const h=panel(article,'能耗与综合成本 · 当前订单');energySummary(h,x);delta(h,x.r);}
    else if(s.energyError)err(panel(article,'能耗与综合成本 · 待核对'),s.energyError);
    if(r)multiSummary(panel(article,'多目标配方 · 独立比较条件'),r);
    if(s.doe){
      const h=panel(article,'DOE · 生成时的工况与约束');doeSummary(h,s.doe);
      if(s.doe.mode==='points')table(h,['点号','响应 · '+E.responses[s.doe.plan.response],'偏差','复核'],s.doe.points.map(p=>{
        const m=p.log.at(-1);
        return [p.id,m?.value??'—',m?.deviations.map(x=>E.factors[x.k]+' '+fmt(x.diff)).join('、')||'—',!m?'待录入':m.accepted?'已核':'待核'];
      }));
      const {cap,env}=E.matched(P.shared());
      if(!E.sameChecks(s.doe.plan,env,cap))err(h,'当前校核与生成时不同，请复核试验组合。');
    }
  }
  return {validEnergy,pages,views:{doe,energy,multi,dashboard},report};
};
