// 复用工艺分析页的控件、工况分组和报告布局。
window.createDecisionViews=function(ui){
  'use strict';
  const w=window,M=w.ProjectModel,D=w.DecisionModel,P=w.ProcessLink,C=w.CoatingFlow;
  const {add,txt,err,bar,button,go,panel,input,grid,controls,values,stats,table,files,fmt,space,run,context,render,metrics,api}=ui;
  const pages={optimize:'配方成本优化',sensitivity:'工艺敏感性分析',history:'历史试验对比',trend:'质量趋势预测'};
  const trialPage=()=>document.querySelector('#sideNav [data-key="experiment"]').click();
  function costSummary(host,x){
    const {plan,basis:b,res}=x;
    txt(host,plan.name+(plan.example?'（含示例）':'')+' · '+b.area+' m² 合格 · 良率 '+b.yieldRate+'% · '+b.dry+' g/m² · 备料加成 '+b.loss+'% · 固含范围 '+res.low+'–'+res.high+'%');
    stats(host,[['原方案原料费',res.before.cost,'元'],['约束内最低成本',res.after.cost,'元'],[res.save<0?'增加成本':'可节约',Math.abs(res.save),'元'],['优化后每平米',res.after.perArea,'元/m²']]);
    txt(host,'质量固含 '+fmt(res.before.solid)+' → '+fmt(res.after.solid)+'%　·　备料 '+fmt(res.before.total)+' → '+fmt(res.after.total)+' kg　·　理论脱除 '+fmt(res.before.mass)+' → '+fmt(res.after.mass)+' kg。');
    if(res.changed)err(host,'配比已变，请重新测量湿液和干膜密度，核对黏度、相容性、反应比例与使用性能。');
    else txt(host,'在所填范围内未找到成本更低的配比。');
  }
  function optimize(host){
    const state=space(),plans=state.plans;
    const nav=bar(host);
    button(nav,'配方综合计算',()=>api().open('glue'),true);
    button(nav,'选取材料',()=>api().select());
    button(nav,'方案对比',()=>go('compare'));
    button(nav,'多目标配方优化',()=>go('multi'));
    if(!plans.length){txt(panel(host,'先加入一份配方'),'从材料库带入原料或打开配方综合计算，在结果中点「加入方案对比」。单价可在本页补填。');return;}
    const box=panel(host,'订单与配比约束');
    const plan=plans.find(x=>x.id===state.optId)||plans[0],r=plan.recipe;
    const pick=input(grid(box),'参考方案',plan.id,'select',plans.map(x=>[x.id,x.name]));
    pick.onchange=()=>{state.optId=+pick.value;state.optimized=null;render('optimize');};
    const shares=D.shares(r),initial=state.basis||{},saved=plan.opt;
    const f=controls(box,[['area','合格面积 m²'],['yieldRate','面积良率 %'],['dry','目标干涂量 g/m²'],['loss','备料加成 %'],['min','最低固含 %'],['max','最高固含 %']],saved||{...initial,min:r.S*100,max:r.S*100});
    if(state.optPending)err(box,'订单条件已更新，请重新计算最低成本。');
    txt(box,'各行按湿料质量占比约束。上下限相同即锁定，默认保持原配方和固含。单价须采用同一到货口径，空白不计作零。');
    const lines=r.list.map((x,i)=>{
      const row=add(box,'div',null,'dx-line');
      add(row,'strong',(i+1)+'　'+x.name+' · 原占比 '+fmt(shares[i])+'% · 留膜 '+fmt(100*x.f)+'%');
      return controls(row,[['price','单价 元/kg'],['min','占比下限 %'],['max','占比上限 %']],saved?.lines[i]||{price:x.price,min:shares[i],max:shares[i]});
    });
    files(box,plan.sources);
    const buttons=bar(box),out=add(host,'div');
    function clear(){
      plan.opt={...values(f),lines:lines.map(values)};
      state.optimized=null;out.replaceChildren();
    }
    function solve(){
      clear();
      try{
        if([f,...lines].some(m=>Object.values(m).some(c=>!c.validity.valid)))throw Error('请检查数值。');
        const {area,dry,loss,yieldRate}=plan.opt,basis={area,dry,loss,yieldRate};
        const res=D.optimize(r,basis,plan.opt);
        state.optPending=false;state.optimized={res,basis,plan};
        const result=panel(out,'同一干涂量下的原料成本');
        costSummary(result,state.optimized);
        table(result,['物料','原占比 %','建议占比 %','建议备料 kg','原料费 元','节约 元'],r.list.map((x,i)=>{
          const kg=res.after.total*res.next[i]/100;
          return [x.name,res.orig[i],res.next[i],kg,kg*res.prices[i],(res.before.total*res.orig[i]/100-kg)*res.prices[i]];
        }));
        txt(result,'按各行到货价与留膜比例求连续配比的最低原料成本，不含能耗、起订量、包装取整或质量成本。未设置的性能和反应约束不参与优化。');
        const row=bar(result);
        const name=plan.name+' · 成本试算'+(plan.example?'（含示例）':'');
        button(row,'预览写入全局参数',()=>P.edit({...C.recipePatch(res.recipe),trialDemo:plan.example,origin:name,refs:plan.sources},'仅带入优化后的质量口径。配比改变后需重新确认物性。'),true);
        button(row,'另存为对比方案',()=>{
          if(plans.length>=4){err(result,'已满四份，请先在方案对比中移除不需要的快照。');return;}
          const id=state.next++;
          const title='成本试算 '+id;
          if(plans.some(p=>p.name===title)){err(result,'方案代号重复，请再试一次。');return;}
          plans.push({id,name:title,recipe:res.recipe,sources:plan.sources,example:plan.example,parent:plan.id,time:w.ProjectModel.now()});w.Projects.life.changed();
          state.basis={...state.basis,...basis};state.comparison=null;go('compare');
        });
        txt(result,'保存全局参数后，可从「工艺敏感性分析」查看原料成本对各输入的响应。');
      }catch(e){err(out,e.message);}
    }
    box.oninput=e=>{if(e.target!==pick)clear();};
    button(buttons,'计算最低成本',solve,true);
    button(buttons,'读取对比条件',()=>{for(const k of ['dry','area','yieldRate','loss'])f[k].value=state.basis?.[k]??'';clear();});
    button(buttons,'读取全局订单',()=>{const g=P.derive(P.shared());for(const k of ['dry','area','yieldRate','loss'])f[k].value=g[k]??'';clear();});
    button(buttons,'锁回原配比',()=>{lines.forEach((x,i)=>x.min.value=x.max.value=shares[i]);f.min.value=f.max.value=r.S*100;clear();});
    if(state.optimized?.plan===plan)solve();
  }
  const outputs={dry:'干涂量 g/m²',film:'湿膜 µm',dryFilm:'干膜 µm',flow:'净供液 L/min',mass:'理论脱除 kg/h',cost:'原料成本 元/m²',power:'总需热 kW',margin:'干燥线速余量 m/min'};
  function sensSummary(h,s){
    const {items,name,base,pct,basis,thermal}=s;
    txt(h,'固定'+basis+'口径，每次只改变一个输入 ±'+pct+'%。'+(thermal?'沿用匹配的烘区和挥发组成。':'未叠加干燥能力。'));
    stats(h,[['基准 · '+name,base],['影响最大的可算因素',items[0]?.size>0?items[0].label:'无可见变化'],['最大绝对变化',items[0]?.size??null]]);
    if(items[0]?.size>0){
      const bars=add(h,'div',null,'dx-bars');
      for(const x of items.filter(x=>x.size>0)){
        const row=add(bars,'div');add(row,'span',x.label);
        const meter=add(row,'i');meter.style.width=x.size/items[0].size*100+'%';
        add(row,'b',fmt(x.size));
      }
    }
  }
  function sensitivity(host){
    const session=run(),g=P.shared(),box=panel(host,'单因素变化对结果的影响');
    const d=P.derive(g);
    const defaultMetric=d.flow?'flow':d.price!=null&&d.loss!=null?'cost':'dry';
    const f=controls(box,[['metric','观察指标','select',Object.entries(outputs)],['pct','相对变化 ±%']],session.sensDraft||{metric:defaultMetric,pct:5});
    const actions=bar(box);
    button(actions,'工艺参数反推',()=>go('reverse'));
    button(actions,'分区干燥能力',()=>P.go('capacity'));
    button(actions,'核对供液',()=>P.go('pump'));
    button(actions,'核对原料成本',()=>P.go('cost'));
    const out=add(host,'div');
    function draw(){
      out.replaceChildren();session.sens=null;session.sensDraft=values(f);
      try{
        const cap=C.read('capacity')?.v;
        const z=D.sensitivity(g,f.pct.value,cap),k=f.metric.value,base=z.base[k];
        const basis=({film:'湿膜 µm',dry:'干涂量 g/m²',wet:'湿涂量 g/m²'})[g.basis];
        if(base==null&&['flow','film','mass'].includes(k))throw Error(({flow:'净供液需要涂宽、线速和湿液密度。',mass:'理论脱除需要涂宽和线速。',film:'湿膜需要湿液密度。'})[k]);
        if(base==null)throw Error(k==='cost'?'请补充湿料单价和备料加成，零加成请填 0。':k==='dryFilm'?'请填写干膜表观密度。':'请在全局参数中确认挥发组成，并带入分区干燥能力完成校核。');
        const units={amount:basis,speed:'线速 m/min',width:'涂宽 mm',price:'湿料单价 元/kg',rho:'湿液密度 g/cm³',dryRho:'干膜密度 g/cm³',loss:'备料加成 %',solid:'质量固含 %'};
        const items=z.rows.map(x=>{
          const a=x.down.result?.[k],b=x.up.result?.[k];
          const delta=[a,b].filter(t=>t!=null).map(t=>Math.abs(t-base));
          return {...x,a,b,label:units[x.k],size:delta.length?Math.max(...delta):null};
        }).sort((a,b)=>b.size-a.size);
        session.sens={costKey:k==='cost'?w.Engineering.costKey(g):null,items,base,pct:z.pct,name:outputs[k],basis,thermal:z.thermal,cap:z.thermal&&['margin','power'].includes(k)?cap:null};
        const result=panel(out,'影响排序');
        sensSummary(result,session.sens);
        table(result,['因素','原值','降低后输入','输出 ↓','升高后输入','输出 ↑','最大绝对变化'],items.map(x=>[x.label,x.center,x.down.x,x.a,x.up.x,x.b,x.size]));
        for(const x of items)for(const side of [x.down,x.up])if(side.error)err(result,x.label+' = '+fmt(side.x)+'　'+side.error);
        txt(result,'箭头表示输入的变化方向。按可算侧的最大绝对差排序，零值无相对扰动。结果仅表示当前模型的局部响应，未计多因素交互或实际联动。');
        if(k==='margin')txt(result,'线速余量 = 模型上限 − 当前线速。负值表示所选约束不足。');
      }catch(e){err(out,e.message);}
    }
    box.oninput=draw;draw();
  }
  const status={stable:'稳定',unstable:'失稳',retest:'待复测'};
  function readTrials(){
    let rows;
    try{rows=w.CoatingRoute.trialRows();}
    catch{throw Error('无法读取本机试验，请检查浏览器存储和备份。未修改原记录。');}
    return D.trials(rows,context(),w.CoatingRoute);
  }
  function chooseHistory(data,opt){
    const raw=w.CoatingRoute.trialRows();
    return data[opt.scope].filter(x=>(!opt.grade||w.SelectionModel.gradeKey(raw[x.index])===opt.grade)&&(!opt.process||M.processKey(raw[x.index])===opt.process)&&
      (!opt.mode||(x.mode||(x.repeatOf?'old':'first'))===opt.mode)&&
      (!opt.lot||raw[x.index]?.field?.materials?.some(m=>m.lot===opt.lot.trim()))&&(!opt.root||M.rootId(x)===opt.root)&&(!opt.batch||x.batch.toLowerCase().includes(opt.batch.trim().toLowerCase()))&&
      (!opt.formula||String(x.formulaId||'none')===opt.formula)&&(!opt.task||opt.task===x.taskId)&&(!opt.route||x.route===opt.route)&&(!opt.status||x.status===opt.status));
  }
  function historySummary(h,r){
    const {a,b}=r;
    const diff=b.defect-a.defect;
    stats(h,[['线速差',b.speed-a.speed,'m/min'],['干涂量差',b.dry-a.dry,'g/m²'],['缺陷率差',diff,'个百分点']]);
    if(a.formulaId||b.formulaId)txt(h,'配方 A '+(a.formulaId?'F'+a.formulaId:'未绑定')+' · B '+(b.formulaId?'F'+b.formulaId:'未绑定'));
    txt(h,'按 B − A 比较。'+(a.route!==b.route?'两次试验路线不同。':'')+'未控制的条件可能同时变化，差值不能说明因果。');
  }
  function historyPage(host){
    const state=space();
    w.Projects.designList(host);
    const box=panel(host,'本机试验 · 选择两次记录');
    const nav=bar(box);
    button(nav,'记录试验',trialPage,true);
    button(nav,'设计试验 DOE',()=>go('doe'));
    button(nav,'试验结果评价',()=>go('evaluate'));
    button(nav,'重新读取',()=>render('history'));
    button(nav,'质量趋势预测',()=>go('trend'));
    let data;
    try{data=readTrials();}catch(e){err(box,e.message);return;}
    const opt=state.filter||{scope:'matched',batch:'',route:'',status:''};
    txt(box,'当前产品条件 '+data.matched.length+' 条 · 示例 '+data.examples.length+' 条 · 未标条件 '+data.legacy.length+' 条 · 其他条件 '+data.other+' 条 · 跳过异常 '+data.invalid+' 条。仅本机读取，未标条件的记录单列。');
    const routes=[...new Set(data[opt.scope].map(x=>x.route).filter(Boolean))];
    const f=controls(box,[['scope','记录范围','select',[['matched','当前产品条件'],['legacy','未标条件的旧记录'],['examples','同条件示例']]],['route','工艺路线','select',[['','全部路线'],...routes.map(x=>[x,x])]],['status','试验判定','select',[['','全部判定'],...Object.entries(status)]],['batch','批次包含','text']],opt);
    if(w.Projects.live()){
      const more=grid(box);
      const raw=w.CoatingRoute.trialRows(),groups=new Map();
      for(const row of data[opt.scope]){
        const t=raw[row.index],key=M.processKey(t);
        if(!groups.has(key))groups.set(key,{t,n:0});
        groups.get(key).n++;
      }
      const options=[['','全部工况']];
      for(const [key,{t,n}] of groups)options.push([key,[n+' 次',t.formulaId?'F'+t.formulaId:'未绑定',t.route,'间隙 '+t.gap+' μm',t.speed+' m/min',t.width+' mm','湿厚 '+t.wet+' μm',t.flow+' mL/min'].filter(Boolean).join(' · ')]);
      f.process=input(more,'按相同工况',opt.process||'','select',options);
      const grades=new Map();
      for(const row of data[opt.scope]){
        const t=raw[row.index];
        grades.set(w.SelectionModel.gradeKey(t),w.SelectionModel.gradeLabel(t)||'未记录现场用料');
      }
      if(grades.size>1||opt.grade)f.grade=input(more,'按用料牌号和编码',opt.grade||'','select',[['','全部用料'],...grades]);
      f.mode=input(more,'按试次类型',opt.mode||'','select',[['','全部类型'],['first','首试'],...Object.entries(M.modes),['old','历史复测']]);
      f.lot=input(more,'原料批号精确匹配',opt.lot||'','text');
      f.formula=input(more,'按配方版本',opt.formula||'','select',[['','全部版本'],['none','未绑定'],...w.ProjectModel.retain(state).map(v=>[v.id,'F'+v.id+' · '+v.name])]);
      f.task=input(more,'按试验计划',opt.task||'','select',[['','全部计划'],...(state.tasks||[]).map(t=>[t.id,t.title])]);
    }
    const list=add(host,'div');
    function draw(){
      list.replaceChildren();state.hist=null;
      const cfg=state.filter=values(f);
      if(opt.root){
        cfg.root=opt.root;
        button(bar(list),'取消批次限定',()=>{delete cfg.root;render('history');});
      }
      const rows=chooseHistory(data,cfg);
      if(cfg.process||cfg.grade||cfg.lot||cfg.mode){
        const other=chooseHistory(data,{...cfg,process:'',grade:'',mode:'',lot:''}).length-rows.length;
        txt(list,'已选 '+rows.length+' 次 · 因工况、用料或类型排除 '+other+' 次。未记录的物性条件请人工核对。');
      }
      const legacy=cfg.scope!=='matched';
      if(legacy)err(list,'旧记录或示例仅供人工对照，不进入报告、全局参数或趋势。');
      if(!rows.length){txt(panel(list,'没有符合条件的记录'),'可调整筛选，或在「试验优化」保存实测数据。历史试验只保存在原浏览器中。');return;}
      const groups=M.lots(rows);
      const info=panel(list,groups.size+' 批 / '+rows.length+' 条 · 按保存时间排列');
      stats(info,[['稳定记录',rows.filter(x=>x.status==='stable').length,'次'],['按批平均缺陷率',M.average(rows,'defect'),'%'],['按试次平均缺陷率',rows.reduce((a,x)=>a+x.defect,0)/rows.length,'%'],['最低缺陷率',Math.min(...rows.map(x=>x.defect)),'%']]);
      txt(info,'按批先求筛选范围内各批的试次均值，再对各批等权平均。按试次每条等权，均未按产量加权。');
      const originals=w.CoatingRoute.trialRows();
      if(new Set(rows.flatMap(r=>(originals[r.index]?.field?.materials||[]).map(m=>m.lot).filter(Boolean))).size>1)
        txt(info,'涉及多个原料批号，比较前请核对用料。');
      if([...groups.values()].some(g=>new Set(g.map(r=>M.processKey(originals[r.index]))).size>1))err(info,'含同批不同工况，汇总仅供回顾，请分组核对。');
      if(!legacy){
        const tools=bar(info),field=input(grid(info),'按试验顺序分析','defect','select',[['defect','缺陷率 %'],['dry','干涂量 g/m²'],['wet','湿膜 µm']]);
        const mode=input(grid(info),'趋势口径',opt.root?'within':'lots','select',[['lots','跨批次 · 每批一个均值'],['within','同批时序 · 每次一个点']]);
        button(tools,'用筛选结果查看趋势',()=>{
          const s=run(),k=field.value;
          let next;
          try{next=sequence(rows,k,mode.value);}catch(e){err(info,e.message);return;}
          if(s.tuning)delete s.tuning.trials;
          s.series={...next,filter:{...cfg},k};
          s.trendSource='trials';s.forecast=null;go('trend');
        });
      }
      if(rows.length<2){txt(info,'再保存一条记录即可比较。');return;}
      const options=rows.map((x,i)=>[i,x.batch+' · '+(x.uid?x.uid.slice(0,6)+' · ':'')+(x.repeatOf?(M.modes[x.mode]||'复测')+' · ':'')+new Date(x.time).toLocaleString('zh-CN')+' · '+(x.route||'未关联')]);
      const indices=(id,fallback)=>{const i=rows.findIndex(x=>x.index===id);return i<0?fallback:i;};
      const sel=controls(info,[['a','基准 A','select',options],['b','对照 B','select',options]],{a:indices(state.first,rows.length-2),b:indices(state.second,rows.length-1)});
      const result=add(info,'div');
      function diff(){
        result.replaceChildren();state.hist=null;
        const a=rows[+sel.a.value],b=rows[+sel.b.value];
        if(a===b){err(result,'请选两条不同记录。');return;}
        state.first=a.index;state.second=b.index;
        const rec={a,b};
        if(!legacy)state.hist=rec;
        historySummary(result,rec);
        const d=P.derive(P.shared()),global={speed:d.speed,width:d.width,flow:d.flow==null?null:d.flow*1000,wet:d.film,dry:d.dry};
        table(result,['指标','基准 A','对照 B','B − A','当前全局'],[...Object.entries(D.dimensions).map(([k,label])=>[label,a[k],b[k],b[k]-a[k],global[k]]),['判定',status[a.status]||'未知',status[b.status]||'未知','—','—']]);
        if(!legacy){
          const act=bar(result);
          if(w.Projects.live())for(const [id,v] of [['A',a],['B',b]])if(v.uid)button(act,'查看批次 '+id,()=>w.BatchBook.open(null,'',v.uid));
          for(const [id,v] of [['A',a],['B',b]])button(act,'预览带入 '+id,()=>P.edit({origin:'本机试验 '+id,url:'',width:v.width,speed:v.speed,basis:'film',amount:v.wet,range:null,rho:'',solid:'',dryRho:'',visc:'',mix:[],target:'',length:''},'带入实测涂宽、线速和湿膜，保留本单面积、良率、加成和单价。请重新核对单价并补充密度、固含与烘区条件。'));
        }
      }
      sel.a.onchange=sel.b.onchange=diff;diff();
    }
    f.scope.onchange=()=>{state.filter={scope:f.scope.value};state.first=state.second=null;state.hist=null;render('history');};
    for(const k of ['route','status','batch','formula','task','process','grade','mode','lot'])if(f[k])f[k].oninput=()=>{state.first=state.second=null;draw();};
    draw();
  }
  function sequence(rows,k,mode){
    const within=mode==='within',groups=M.lots(rows),n=within?rows.length:groups.size;
    if(within&&groups.size!==1)throw Error('同批时序仅限一个批次，请筛选批次或从批次详情进入。');
    if(n<12||n>2000)throw Error((within?'同批时序需 12–2000 次，当前 ':'跨批趋势需 12–2000 个独立批次，当前 ')+n+(within?' 次':' 批')+'。');
    const raw=w.CoatingRoute.trialRows();
    for(const group of groups.values())if(group.some(t=>!M.sameMaterials(raw[group[0].index],raw[t.index])))
      throw Error('同批用料不一致，请核对历史试次后重新筛选。');
    if(new Set(rows.map(t=>w.SelectionModel.gradeKey(raw[t.index]))).size>1)
      throw Error('材料牌号、编码或记录完整性不同，请按相同用料筛选后查看趋势。');
    const keys=rows.map(t=>M.processKey(raw[t.index]));
    if(new Set(keys).size!==1)throw Error('配方、路线或工况不同，请按相同条件筛选。');
    const ids=rows.map(t=>t.uid||t.time),roots=rows.map(t=>t.repeatOf||t.uid||t.index);
    const x=within?rows.map(t=>t[k]):[...groups.values()].map(g=>g.reduce((a,t)=>a+t[k],0)/g.length);
    return {mode,ids,roots,x,label:(within?'同批时序 · ':'跨批均值 · ')+D.dimensions[k]};
  }
  function stillMatches(rows,series){
    const current=chooseHistory(rows,series.filter);
    if(!series.mode)return false;
    try{
      const next=sequence(current,series.k,series.mode);
      return ['ids','roots','x'].every(k=>JSON.stringify(next[k])===JSON.stringify(series[k]));
    }catch{return false;}
  }
  const methodUrl='https://otexts.com/fpp3/toolbox.html';
  function forecastSummary(h,r){
    const {data:d,label,n,last,low,high}=r;
    txt(h,label+' · '+(r.trial?'历史试验，按筛选后的记录顺序':'当前工况读数，按采样顺序')+' · 共 '+n+' 点');
    if(r.demo)err(h,'含演示数据，仅供验算。');
    stats(h,[['回测选用',d.winner.name],['近期线性斜率 / 步',d.slope],['平均绝对误差',d.winner.mae],['下一点估计',d.points[0]]]);
    const impossible=y=>r.trial&&(y<0||r.k==='defect'&&y>100);
    const mark=y=>impossible(y)?'超出物理范围':low!=null&&y<low?'低于下限':high!=null&&y>high?'高于上限':low==null&&high==null?'无规格':'点估计在规格内';
    txt(h,'最近读数 '+fmt(last)+' · 规格下限 '+(low==null?'未设':fmt(low))+' · 上限 '+(high==null?'未设':fmt(high)));
    table(h,['预测序号','点估计','相对末值变化','同跨度回测 MAE','规格对照'],d.points.map((x,i)=>[n+i+1,x,x-last,d.winner.errors[i],mark(x)]));
    if(d.points.some(impossible))err(h,'外推结果超出指标的物理范围，已保留原始估计供识别模型失效，请勿采用。');
    if(d.points.some(x=>mark(x).includes('于')))err(h,'有预测点越过规格，请复核近期实测变化。');
    if(r.issue)err(h,'原序列有控制图异常，趋势外推可能失真。');
    if(d.count<10)err(h,'回测起点不足 10 个，模型选择易受单点影响。');
    txt(h,'按最近最多 '+d.used+' 个点拟合，使用 '+d.count+' 个滚动起点回测。MAE 为历史平均绝对误差，不是预测区间。仅供短期观察，不能判定未来合格。');
    files(h,[['预测方法与滚动回测 · OTexts',methodUrl]]);
  }
  function trend(host){
    const s=run(),box=panel(host,'按顺序预测后续 1–3 点');
    const actions=bar(box);
    button(actions,'输入质量数据',()=>go('quality'),true);
    button(actions,'从历史试验筛选',()=>go('history'));
    const sources=new Map();
    for(const [key,sample] of s.samples||[]){
      const q=sample.quality;
      if(q&&!q.design&&!w.Projects.invalid(sample))sources.set(key,{label:key==='other'?q.input.title:metrics[key],x:q.result.x,low:q.result.low,high:q.result.high,issue:!!(q.result.signals.length||q.result.jumps.length),demo:q.demo});
    }
    if(s.series){
      try{if(stillMatches(readTrials(),s.series))sources.set('trials',{...s.series,trial:true});else throw Error();}
      catch{err(box,'试验记录已变更或无法读取，请重新筛选。');}
    }
    s.forecast=null;
    if(!sources.size){txt(box,'先在质量数据分析中完成一次分析，或从本机历史试验带入至少 12 条记录。');return;}
    const selected=sources.has(s.trendSource)?s.trendSource:sources.keys().next().value;
    const pick=input(grid(box),'数据来源',selected,'select',[...sources].map(([k,v])=>[k,(v.trial?'试验 · ':'质量 · ')+v.label+'（'+v.x.length+' 点）']));
    pick.onchange=()=>{s.trendSource=pick.value;render('trend');};
    const source=sources.get(selected);
    const f=controls(box,[['steps','预测步数'],['size','近期窗口 6–60 点'],['low','规格下限'],['high','规格上限']],s.tuning?.[selected]||{steps:3,size:12,low:source.low,high:source.high});
    txt(box,'请使用采样间隔相近、工况一致的连续读数。跨批按各批首条入选记录排序，同批按试次排序。预测步长不代表日历时间。');
    const out=add(host,'div');
    function draw(){
      out.replaceChildren();s.forecast=null;
      s.tuning??={};s.tuning[selected]=values(f);
      try{
        const {steps,size,low,high}=values(f);
        if(Object.values(f).some(x=>!x.validity.valid)||low&&high&&+low>=+high)throw Error('请核对窗口、步数与规格上下限。');
        const data=D.forecast(source.x,steps,size);
        const h=panel(out,'短期趋势');
        s.forecast={...source,sample:selected,data,low:low===''?null:+low,high:high===''?null:+high,n:source.x.length,last:source.x.at(-1)};
        const past=source.x.slice(-24);
        ui.chart(h,[...past,...data.points],[[ '末值',past.at(-1),'#087661']],new Set(data.points.map((_,i)=>source.x.length+i+1)),'最近实测与后续估计 · 红点为预测点',source.x.length-past.length+1);
        forecastSummary(h,s.forecast);
        table(h,['候选方法','滚动回测 MAE','结果'],data.scores.map(v=>[v.name,v.mae,v===data.winner?'选用':'—']));
        txt(h,'每个回测起点仅用此前数据，按所选步数的平均绝对误差择优。斜率单独取近期线性拟合，不代表选用模型一定延续该变化。');
        button(bar(h),'返回质量分析',()=>go('quality'));
      }catch(e){err(out,e.message);}
    }
    box.oninput=e=>{if(e.target!==pick)draw();};draw();
  }
  function report(article){
    const st=space(),s=run(),x=st.optimized;
    if(x&&st.plans.includes(x.plan))costSummary(panel(article,'成本优化 · 独立订单试算'),x);
    if(w.Engineering.validSens(s))sensSummary(panel(article,'敏感性 · 当前工况试算'),s.sens);
    else if(s.sens)err(panel(article,'敏感性'),'价格、良率或干燥条件已更改，请重新打开敏感性分析。');
    if(st.hist||s.forecast?.trial){
      try{
        const data=readTrials();
        if(st.hist&&[st.hist.a,st.hist.b].every(v=>data.matched.some(x=>x.index===v.index&&JSON.stringify(v)===JSON.stringify(x))))
          historySummary(panel(article,'历史试验对比 · 同产品条件 · 已省略批次代号'),st.hist);
        if(s.forecast?.trial){
          if(stillMatches(data,s.forecast))forecastSummary(panel(article,'质量趋势 · 历史试验'),s.forecast);
          else err(panel(article,'质量趋势 · 历史试验'),'来源或统计口径已变化，请重新筛选。');
        }
      }catch{txt(article,'本机试验暂不可读，已跳过对应分析。');}
    }
    if(w.Projects.validForecast(s))forecastSummary(panel(article,'质量趋势 · 当前工况'),s.forecast);
  }
  return {pages,views:{optimize,sensitivity,history:historyPage,trend},report};
};
