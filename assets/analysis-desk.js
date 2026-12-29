(() => {
  'use strict';
  const w=window,P=w.ProcessLink,C=w.CoatingFlow,M=w.AnalysisModel,{add,link}=w.MaterialLibrary;
  const pages={projects:'工程项目',trace:'质量异常追溯',compare:'配方方案对比',reverse:'工艺参数反推',quality:'质量数据分析',analysis:'工艺分析报告'};
  const refs=[
    ['NIST · 单值控制图','https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc322.htm'],
    ['NIST · 过程能力','https://itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm'],
    ['Minitab · 整体绩效','https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/capability-analysis/how-to/capability-sixpack/normal-capability-sixpack/methods-and-formulas/overall-capability/']
  ];
  const byId=id=>document.getElementById(id);
  const context=()=>w.Desk.getContext();
  const spaces=new Map();
  const key=()=>M.key(context(),P.shared());
  const space=()=>{
    const id=w.Projects?.scope()||M.key(context(),{});
    if(!spaces.has(id))spaces.set(id,{plans:[],next:1,runs:new Map()});
    return spaces.get(id);
  };
  const run=()=>{
    const store=space().runs;
    if(!store.has(key()))store.set(key(),{condition:P.shared()});
    return store.get(key());
  };
  let api;
  const fmt=x=>x==null?'未计算':typeof x==='number'?String(Number(x.toPrecision(6))):String(x);
  const txt=(h,t)=>add(h,'p',t,'pl-muted');
  const err=(h,t)=>add(h,'p',t,'ax-error');
  const bar=h=>add(h,'div',null,'pl-bar');
  function button(h,t,fn,main=false){
    const b=add(h,'button',t,main?'pl-primary':'');
    b.type='button';b.onclick=fn;
    return b;
  }
  function go(id){api.view(id);}
  function panel(h,title){
    const p=add(h,'section',null,'ax-card');
    if(title)add(p,'h3',title);
    return p;
  }
  function input(h,name,value,type='number',options){
    const l=add(h,'label',name);
    const f=add(l,type==='select'||type==='textarea'?type:'input');
    if(options)for(const [id,t] of options)add(f,'option',t).value=id;
    if(f.tagName==='INPUT'){f.type=type;if(type==='number'){f.step='any';f.inputMode='decimal';}}
    f.value=value??'';f.autocomplete='off';f.setAttribute('aria-label',name);
    return f;
  }
  const grid=h=>add(h,'div',null,'pl-grid');
  function controls(h,defs,values){
    const g=grid(h);
    return Object.fromEntries(defs.map(([k,name,type,options])=>[k,input(g,name,values[k],type,options)]));
  }
  const values=fields=>Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,c.value]));
  function stats(h,rows){
    const row=add(h,'div',null,'ax-stats');
    for(const [label,val,unit] of rows){
      const box=add(row,'div');
      add(box,'span',label);add(box,'b',fmt(val)+(val!=null&&unit?' '+unit:''));
    }
  }
  function table(h,headers,rows){
    const scroll=add(h,'div',null,'ax-scroll'),t=add(scroll,'table');
    const tr=add(add(t,'thead'),'tr');
    for(const name of headers)add(tr,'th',name);
    const body=add(t,'tbody');
    for(const cells of rows){
      const row=add(body,'tr');
      cells.forEach((v,i)=>add(row,i?'td':'th',fmt(v)));
    }
    return t;
  }
  function files(host,list){
    for(const [label,url] of list||[])if(/^https:\/\//.test(url))link(add(host,'p'),label,url);
  }
  function recipeButton(host,recipe,sources){
    button(host,'加入方案对比',()=>{
      const state=space(),dlg=add(document.body,'dialog',null,'pl-dialog');
      dlg.onclose=()=>dlg.remove();
      add(dlg,'strong','保存当前配方快照');
      txt(dlg,w.Projects.live()?'保存在当前本机项目。请使用方案代号。':'临时对比区，刷新前请先建档。建议使用方案代号。');
      const name=input(grid(dlg),'方案代号','方案 '+state.next,'text');name.maxLength=30;
      const select=input(grid(dlg),'保存位置','new','select',[['new','新增方案'],...state.plans.map(p=>[String(p.id),'替换 '+p.name])]);
      select.onchange=()=>{name.value=state.plans.find(p=>String(p.id)===select.value)?.name||'方案 '+state.next;};
      const reason=input(grid(dlg),'版本说明','','text');reason.maxLength=120;
      const note=add(dlg,'p','','ax-error');
      const buttons=bar(dlg);
      button(buttons,'保存并对比',()=>{
        const title=name.value.trim(),i=state.plans.findIndex(p=>String(p.id)===select.value);
        if(!title||state.plans.some((p,j)=>j!==i&&p.name===title)){note.textContent='请填写未重复的代号。';return;}
        if(i<0&&state.plans.length>=4){note.textContent='最多四个方案，请选择替换位置。';return;}
        w.ProjectModel.retain(state);
        const record={name:title,id:state.next++,time:w.ProjectModel.now(),parent:state.plans[i]?.id,reason:reason.value.trim(),
          inputs:{...api.captureTools().get('glue').values},recipe,sources,example:recipe.example||recipe.list.some(x=>x.name.startsWith('示例'))};
        if(i<0)state.plans.push(record);else state.plans[i]=record;
        if(!state.basis)state.basis={yieldRate:recipe.yieldRate??P.derive(P.shared()).yieldRate,dry:recipe.dry??P.derive(P.shared()).dry??(recipe.tw&&recipe.rho?recipe.tw*recipe.rho*recipe.S:''),area:recipe.area??P.shared().area??1000,loss:recipe.loss??P.shared().loss??0,width:P.shared().width??'',speed:P.shared().speed??'',tin:25};
        w.Projects.life.changed();
        dlg.close();go('compare');
      },true);
      button(buttons,'取消',()=>dlg.close());
      dlg.showModal();
    });
  }
  const comparisonFields=[['dry','统一干涂量 g/m²'],['area','合格面积 m²'],['yieldRate','面积良率 %'],['loss','备料加成 %'],['width','涂宽 mm'],['speed','线速 m/min'],['tin','进料温度 ℃']];
  function compareTable(h,result){
    const {plans,basis,output}=result;
    txt(h,'统一干涂量 '+basis.dry+' g/m² · 合格 '+basis.area+' m² ÷ '+basis.yieldRate+'% = 毛涂布 '+fmt(output[0].gross)+' m² · 备料加成 '+basis.loss+'%'+(basis.width&&basis.speed?' · '+basis.width+' mm × '+basis.speed+' m/min · 进料 '+basis.tin+' ℃':''));
    const metrics=[['质量固含 %','solid'],['湿涂量 g/m²','wet'],['湿膜 µm','film'],['净用量 kg','net'],['含加成备料 kg','total'],['理论脱除 kg','mass'],['净供液 L/min','flow'],['理论脱除 kg/h','evap'],['挥发组分需热 kW','power'],['湿料单价 元/kg','price'],['原料成本 元/m²','perArea'],['原料总成本 元','cost']];
    const lines=metrics.map(([label,k])=>[label,...output.map(x=>x[k])]);
    lines.push(['相对首列成本差 元',...output.map(x=>x.cost==null||output[0].cost==null?null:x.cost-output[0].cost)]);
    table(h,['指标',...plans.map(x=>'F'+x.id+' · '+x.name+(x.example?'（含示例）':''))],lines);
    if(plans.length>1){
      const best=k=>output.every(x=>x[k]!=null)?plans.filter((_,i)=>output[i][k]===Math.min(...output.map(x=>x[k]))).map(x=>x.name).join('、'):'数据不全，暂不排名';
      add(h,'p','原料总成本最低　'+best('cost')+'　·　理论脱除量最少　'+best('mass'),'pl-info');
    }
    txt(h,'单面连续。备料加成仅计入备料和成本。需热按完全挥发估算，不含基材、干膜升温及损失。缺少价格、密度、工况或完整组分时，对应指标不计算。');
  }
  function compare(host){
    const state=space(),plans=state.plans;
    const actions=bar(host);
    button(actions,'打开配方综合计算',()=>api.open('glue'),true);
    button(actions,'配方智能选型',()=>go('selectmix'));
    button(actions,'选取材料',()=>api.select());
    button(actions,'配方成本优化',()=>go('optimize'));
    button(actions,'多目标配方优化',()=>go('multi'));
    w.Projects.life.versions(host);
    if(!plans.length){txt(panel(host,'先加入两份配方'),'在配方计算结果中点「加入方案对比」，修改投料或单价后再次加入。最多保留四份快照。');return;}
    const list=add(host,'div',null,'ax-plans');
    for(const p of plans){
      const box=panel(list,'F'+p.id+' · '+p.name),r=p.recipe;
      txt(box,(p.example?'含示例 · ':'')+r.list.length+' 行 · 质量固含 '+fmt(r.S*100)+'%');
      const more=add(box,'details');add(more,'summary','配比和来源');
      table(more,['物料','质量占比 %','留膜 %'],r.list.map(x=>[x.name,100*x.w/r.list.reduce((s,y)=>s+y.w,0),100*x.f]));
      files(more,p.sources);
      const row=bar(box);
      button(row,'采用方案',()=>{
        const b=state.comparison?.basis;
        const patch={...C.recipePatch(r),trialDemo:p.example,origin:'对比方案 · '+p.name+(p.example?'（含示例）':''),refs:p.sources,planKey:p.id,formulaId:p.id};
        if(b)Object.assign(patch,{basis:'dry',amount:b.dry,loss:b.loss,area:b.area,yieldRate:b.yieldRate,...(b.width&&b.speed?{width:b.width,speed:b.speed}:{})});
        P.edit(patch,'使用当前配比'+(b?'和统一比较条件':'和原方案条件')+'，请核对密度、单价和挥发组成。');
      });
      button(row,'优化成本',()=>{state.optId=p.id;go('optimize');});
      button(row,'移除',()=>{state.plans=plans.filter(x=>x!==p);w.Projects.life.changed();compareRefresh();});
    }
    const box=panel(host,'统一比较条件');
    const f=controls(box,comparisonFields,state.basis);
    txt(box,'方案按各行原料价计算。与全局订单一致的面积、良率、加成和干涂量随其更新，独立条件请点「读取全局条件」同步。');
    const buttons=bar(box),out=add(box,'div');
    function draw(){
      out.replaceChildren();state.basis=values(f);state.comparison=null;
      try{
        if(Object.values(f).some(x=>!x.validity.valid))throw Error('请核对输入。');
        const output=plans.map(p=>M.compare(p.recipe,state.basis));
        state.comparison={plans:[...plans],basis:state.basis,output};
        compareTable(out,state.comparison);
      }catch(e){err(out,e.message);}
    }
    box.oninput=draw;
    button(buttons,'读取全局条件',()=>{
      const d=P.derive(P.shared());
      for(const k of ['dry','area','yieldRate','loss','width','speed'])f[k].value=d[k]??'';
      draw();
    });
    button(buttons,'工艺参数反推',()=>go('reverse'));
    button(buttons,'查看工艺报告',()=>go('analysis'));
    draw();
  }
  function compareRefresh(){render('compare');}
  const reverseFields=[['thickness','目标干膜 µm'],['dryRho','干膜表观密度 g/cm³'],['solid','质量固含 %'],['rho','湿液密度 g/cm³'],['width','有效涂宽 mm'],['vMin','试机线速下限 m/min'],['vMax','试机线速上限 m/min'],['hMin','试机湿膜下限 µm'],['hMax','试机湿膜上限 µm'],['speedTol','线速波动 ±%'],['hTol','湿膜波动 ±µm'],['feed','净供液约束','select',[['off','不叠加'],['on','使用流量上下限']]],['qMin','下限 L/min'],['qMax','上限 L/min'],
    ['preferred','期望线速 m/min'],['hours','订单净运行上限 h'],['oven','有效烘程 m'],['seconds','最低停留时间 s']];
  function reverseSummary(out,x){
    const {data:d,v,cap}=x;
    stats(out,[['目标干膜',+v.thickness,'µm'],['所需湿膜',d.film,'µm'],['干涂量',d.dry,'g/m²'],['湿涂量',d.wet,'g/m²']]);
    if(cap)txt(out,'热量核算采用进料 '+cap.tin+' ℃、最低停留 '+cap.target+' s、各区净功率 '+Array.from({length:+cap.zones},(_,i)=>cap['kw'+(i+1)]).join(' / ')+' kW。');
    if(!d.ok){err(out,d.reason);return;}
    add(out,'p','可选设定线速 '+fmt(d.lo)+' – '+fmt(d.hi)+' m/min　·　上限受'+d.limit+'约束','pl-info');
    if(d.minimum!=null)txt(out,'按合格面积 '+v.good+' m²、良率 '+v.yieldRate+'% 和净运行 '+v.hours+' h，设定线速须 ≥ '+fmt(d.minimum)+' m/min。预计运行 '+fmt(d.hours)+' h，负偏差下 '+fmt(d.slowHours)+' h。');
    if(d.dwell!=null)txt(out,'有效烘程 '+v.oven+' m，要求 ≥ '+v.seconds+' s。波动下最短停留 '+fmt(d.stay)+' s，设定线速须 ≤ '+fmt(d.dwell)+' m/min。');
    if(d.preferred!=null)txt(out,'期望 '+fmt(d.preferred)+' m/min，'+(d.preferred===d.speed?'处于区间内。':'超出范围，按最近边界试算，边界一侧无额外余量。')+' 区间中点 '+fmt(d.center)+' m/min。');
    stats(out,[[d.preferred==null?'中点试算线速':'目标试算线速',d.speed,'m/min'],['净供液量',d.flow,'L/min'],['湿液用量',d.rate,'kg/min'],['理论脱除量',d.mass,'kg/h']]);
    txt(out,'波动所需流量 '+fmt(d.qLo)+'–'+fmt(d.qHi)+' L/min，干膜估计 '+fmt(d.lowDry)+'–'+fmt(d.highDry)+' µm。'+(cap?'已按湿膜上限重算各区热量。':'未叠加干燥约束。'));
    txt(out,'试机线速 '+v.vMin+'–'+v.vMax+' m/min，湿膜 '+v.hMin+'–'+v.hMax+' µm，波动 ±'+v.speedTol+'% 与 ±'+v.hTol+' µm。'+(v.feed==='on'?'净供液 '+v.qMin+'–'+v.qMax+' L/min。':'未限制净供液。'));
  }
  function reverse(host){
    const state=run(),g=P.shared(),d=P.derive(g);
    const box=panel(host,'由目标干膜反推涂布量和线速');
    txt(box,'按质量固含和两种密度换算。请填同一设备、材料和工况的实测稳定边界。中点用于试算，不代表最优或安全生产速度。');
    const shared={width:d.width,thickness:d.dryFilm,solid:d.solid,rho:d.rho,dryRho:d.dryRho};
    const fields=controls(box,reverseFields,state.reverseDraft||{...shared,speedTol:0,hTol:0,feed:'off'});
    for(const k of ['preferred','hours','oven','seconds'])fields[k].placeholder='可选';
    txt(box,'订单净运行上限按全局合格面积和良率折算，排除停机。有效烘程与最低停留须成对填写。期望线速留空时选区间中点。');
    txt(box,'订单 · '+(P.orderSummary(g)||'未填合格面积')+'　'+(g.formulaId?'配方 F'+g.formulaId:'未绑定配方'));
    if(state.adopted)txt(box,'下方沿用已写入的反推边界。若修改计算条件，请重新预览并保存。');
    const actions=bar(box);
    const fill=o=>{for(const [k,v] of Object.entries(o))if(fields[k])fields[k].value=v??'';};
    const option=add(box,'label',null,'pl-confirm'),heat=add(option,'input');heat.type='checkbox';
    option.append('叠加本页干燥能力分析');
    const desc=txt(box,'');
    const out=add(host,'section',null,'ax-card');
    function draw(){
      out.replaceChildren();
      const v=values(fields);
      if(v.hours){v.good=d.area;v.yieldRate=d.yieldRate;}
      state.reverseDraft=v;state.reverse=null;
      if(state.adopted)state.reverseEdited=Object.keys(fields).some(k=>String(state.adopted.v[k]??'')!==v[k])||!!state.adopted.cap!==heat.checked;
      for(const k of ['qMin','qMax'])fields[k].parentNode.hidden=v.feed!=='on';
      const cap=C.read('capacity')?.v||(!state.capacityInvalid&&state.adopted?.cap);
      const ready=cap&&C.compatible(d,g,cap,true)&&['solid','rho','width','dryRho'].every(k=>Number(v[k])===Number(d[k]));
      heat.disabled=!ready;
      desc.textContent=ready?'沿用干燥分析的挥发组成、进料温度、分区与净功率，请先核对。':'先将同一涂液、涂宽和挥发组成带入干燥能力，核实分区参数。';
      state.heat=heat.checked;
      if(!v.thickness||!v.width||!v.solid||!v.rho||!v.dryRho||!v.vMin||!v.vMax||!v.hMin||!v.hMax){
        txt(out,'请补齐目标干膜、物性、涂宽和试机边界，或加载虚构算例。');
        return;
      }
      try{
        if(heat.checked&&!ready){heat.disabled=false;throw Error('干燥数据不匹配，请重新核算或取消叠加。');}
        if(Object.values(fields).some(c=>!c.parentNode.hidden&&!c.validity.valid))throw Error('请核对输入。');
        if(v.hours&&!d.area)throw Error('请先在全局参数填写订单合格面积，或清空净运行上限。');
        const record={v,cap:heat.checked?cap:null,data:M.reverse(v,heat.checked?cap:null),demo:!!(state.demo||g.trialDemo)};
        state.reverse=record;
        if(record.demo)err(out,'含虚构算例条件，仅供演示。');
        reverseSummary(out,record);
        if(!record.data.ok)return;
        const b=bar(out),a=record.data;
        button(b,'预览写入全局参数',()=>{
          const changed=['solid','rho','dryRho'].some(k=>+v[k]!==d[k]);
          const patch={basis:'dry',amount:a.dry,solid:v.solid,width:v.width,rho:v.rho,dryRho:v.dryRho,speed:a.speed,reverseKey:++nextTrial};
          if(v.seconds){patch.target=v.seconds;patch.length=v.oven;}
          if(record.demo)patch.trialDemo=true;else delete patch.trialDemo;
          if(changed)Object.assign(patch,{origin:'反推输入',url:'',mix:[],price:'',visc:'',range:null,target:v.seconds||'',planKey:null});
          space().pending={id:patch.reverseKey,record};
          P.edit(patch,'试算线速 '+fmt(a.speed)+' m/min，保存后可预览带入供液、工艺窗口或干燥工具。'+(changed?'涂液物性已变，原挥发组成和单价已清除。':''));
        },true);
        button(b,'查看工艺报告',()=>go('analysis'));
      }catch(e){txt(out,'填写目标和边界后自动计算。');err(out,e.message);}
    }
    button(actions,'读取全局参数',()=>{fill(shared);draw();});
    button(actions,'读取线速与烘程',()=>{fill({preferred:d.speed,oven:d.length,seconds:d.target});draw();});
    button(actions,'读取工艺窗口',()=>{
      const v=C.read('window')?.v;
      if(!v){err(out,'尚无有效的窗口结果。请先打开工艺窗口核对边界。');return;}
      fill(v);draw();
    });
    button(actions,'打开工艺窗口',()=>P.go('window'));
    button(actions,'工艺敏感性分析',()=>go('sensitivity'));
    button(actions,'干燥能力',()=>P.go('capacity'));
    button(actions,'加载虚构算例',()=>{
      fill({hours:'',preferred:'',oven:'',seconds:'',thickness:16,dryRho:1.35,solid:40,rho:1.08,width:1200,vMin:20,vMax:60,hMin:40,hMax:60,hTol:2,speedTol:5,feed:'on',qMin:1,qMax:3});
      heat.checked=false;state.demo=true;draw();
    });
    button(actions,'清空反推',()=>{delete state.reverseDraft;delete state.adopted;state.demo=false;state.heat=false;state.reverse=null;render('reverse');});
    heat.checked=!!state.heat;
    box.oninput=draw;draw();
  }
  let nextTrial=0;
  const metrics={defect:'缺陷率 %',dryFilm:'干膜厚度 µm',film:'湿膜厚度 µm',dry:'干涂量 g/m²',wet:'湿涂量 g/m²',solid:'质量固含 %',visc:'黏度 mPa·s',peel:'剥离力 N/25 mm',other:'自定义指标'};
  function chart(host,sequence,limits,flags,title,start){
    const box=add(host,'div',null,'ax-plot');
    add(box,'strong',title);
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 700 206');svg.setAttribute('role','img');
    svg.setAttribute('aria-label',title+'，共 '+sequence.length+' 点，标记 '+flags.size+' 点');
    box.appendChild(svg);
    const domain=[...sequence,...limits.map(x=>x[1])],min=Math.min(...domain),max=Math.max(...domain);
    const span=max-min||1;
    const X=i=>sequence.length===1?365:78+i*602/(sequence.length-1),Y=y=>max===min?100:174-(y-min)/span*152;
    function draw(tag,attrs,t){
      const el=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      if(t!=null)el.textContent=t;svg.appendChild(el);
      return el;
    }
    for(const [,val,color] of limits)draw('line',{x1:78,y1:Y(val),x2:680,y2:Y(val),stroke:color,'stroke-dasharray':'6 4'});
    for(const y of new Set([min,max]))draw('text',{x:70,y:Y(y)+4,'text-anchor':'end'},Number(y.toPrecision(5)));
    draw('polyline',{points:sequence.map((y,i)=>X(i)+','+Y(y)).join(' '),fill:'none',stroke:'#1669ac','stroke-width':1.8});
    sequence.forEach((y,i)=>{
      const index=i+start;
      if(sequence.length>150&&!flags.has(index))return;
      const dot=draw('circle',{cx:X(i),cy:Y(y),r:flags.has(index)?4:2.5,fill:flags.has(index)?'#c53327':'#1669ac'});
      const tooltip=document.createElementNS(ns,'title');tooltip.textContent='#'+index+' · '+fmt(y);dot.appendChild(tooltip);
    });
    for(const i of new Set([0,Math.floor((sequence.length-1)/2),sequence.length-1]))draw('text',{x:X(i),y:199,'text-anchor':'middle'},'#'+(i+start));
    const labels=add(box,'div',null,'ax-labels');
    for(const [name,y,color] of limits)add(labels,'span',name+' '+fmt(y)).style.color=color;
  }
  function qualitySummary(h,record,issue){
    const {result:q,input:v,demo}=record;
    add(h,'h3',v.metric==='other'?v.title:metrics[v.metric]);
    if(demo)err(h,'含演示数据，不能用作实测结论。');
    if(record.batchId)txt(h,'追溯编号 '+record.batchId.slice(0,8));
    if(issue){
      err(h,'历史参考 · '+issue+'。已从当前工况、能力与趋势结论中排除。');
      txt(h,'原样本 '+q.n+' 个 · 原规格外 '+q.out.length+' 个。请在异常追溯中查看原始记录。');
      return;
    }
    if(record.design){
      txt(h,'DOE 逐点对照 · '+record.design.slice(0,8)+' · 各点工况不同，仅作规格检查。');
      stats(h,[['试验点',q.n],['最低',q.min],['最高',q.max],['超规格',q.low==null&&q.high==null?null:q.out.length]]);
      return;
    }
    stats(h,[['样本数',q.n],['均值',q.mean],['最小 / 最大',fmt(q.min)+' / '+fmt(q.max)],['规格外点数',q.low==null&&q.high==null?null:q.out.length],
      ['组内 σ',q.within],['整体 s',q.sd],['Cp / Cpk',fmt(q.cp)+' / '+fmt(q.cpk)],['Pp / Ppk',fmt(q.pp)+' / '+fmt(q.ppk)]]);
    if(q.low==null&&q.high==null)txt(h,'未设置规格，超规格计数不适用。');
    if(v.target!=='')txt(h,'目标 '+v.target+' · 均值偏差 '+fmt(q.mean-Number(v.target)));
    for(const t of q.warnings)err(h,t);
    const red='#b53226',blue='#1564a7',green='#087661';
    const marks=[['中心',q.mean,green],['下控制限',q.lcl,red],['上控制限',q.ucl,red]];
    if(q.low!=null)marks.push(['规格下限',q.low,blue]);
    if(q.high!=null)marks.push(['规格上限',q.high,blue]);
    chart(h,q.x,marks,new Set([...q.signals,...q.out]),'单值图 I · 红点为规格或控制限外读数',1);
    chart(h,q.mr,[['平均移动极差',q.mrMean,green],['上控制限',q.mrUcl,red],['下控制限',0,red]],new Set(q.jumps),'移动极差图 MR · 横轴为相邻两点中后一点的序号',2);
    const bad=[...new Set([...q.out,...q.signals,...q.jumps])].sort((a,b)=>a-b);
    add(h,'p',(q.low==null&&q.high==null?'未设规格':'规格外 '+q.out.length+' 点')+' · 单值越界 '+q.signals.length+' 点 · 极差越界 '+q.jumps.length+' 点','pl-info');
    if(bad.length){
      const rows=bad.map(i=>[i,q.x[i-1],q.mr[i-2]??'—',[q.out.includes(i)&&'超规格',q.signals.includes(i)&&'单值越界',q.jumps.includes(i)&&'极差越界'].filter(Boolean).join('、')]);
      table(h,['序号','读数','移动极差','信号'],rows.slice(0,12));
      if(rows.length>12&&h.closest('.ax-report'))txt(h,'此处列出前 12 点，完整明细见异常追溯。');
      else if(rows.length>12){const more=add(h,'details');add(more,'summary','其余 '+(rows.length-12)+' 个信号点');table(more,['序号','读数','移动极差','信号'],rows.slice(12));}
    }
    txt(h,'按时间顺序计算。组内 σ = 平均相邻绝对差 ÷ 1.128，单值限为均值 ±3σ，极差上限为平均极差 × 3.267。Cp 使用规格宽度 ÷ 6σ，Cpk 使用均值至最近规格限的有向距离 ÷ 3σ。Pp 和 Ppk 改用样本标准差。');
    txt(h,'控制限由本组数据估计，仅检查越限点。能力解释要求过程稳定、读数独立、分布近似正态。无信号不能证明过程受控。');
  }
  function quality(h){
    const session=run(),current=P.derive(P.shared());
    session.samples??=new Map();
    const metric=session.metric||'dryFilm';
    if(!session.samples.has(metric))session.samples.set(metric,{});
    const s=session.samples.get(metric);
    const box=panel(h,'按时间顺序粘贴单项测量值');
    const previous=[...space().runs.values()].filter(r=>r!==session&&[...r.samples?.values()||[]].some(a=>a.qdraft?.text));
    if(previous.length){
      const more=add(box,'details');add(more,'summary','其他工况的质量数据 · '+previous.length+' 组（仅查看）');
      for(const r of previous){
        const old=r.condition;
        add(more,'h4',[old.trialDemo?'示例':'',old.origin,P.summary(old)||'未填工况'].filter(Boolean).join(' · '));
        for(const [id,a] of r.samples)if(a.qdraft?.text){
          txt(more,(a.qdemo?'示例 · ':'')+(a.qdraft.title||metrics[id]));
          const field=input(more,'历史读数',a.qdraft.text,'textarea');field.readOnly=true;
          if(a.quality)qualitySummary(more,a.quality,w.Projects.sourceIssue(a,old)||a.quality.reference);
        }
      }
    }
    const f=controls(box,[['metric','测量指标','select',Object.entries(metrics)],['batch','测量批次','text'],['condition','测试条件','text'],['title','自定义名称与单位','text'],['low','规格下限 LSL'],['high','规格上限 USL'],['target','参考目标']],s.qdraft||{metric});
    f.title.maxLength=50;f.batch.maxLength=60;f.condition.maxLength=120;
    if(s.design){
      txt(box,'逐点响应仅作规格对照。空格和换行不改变来源，修订读数请回原设计。');
      f.batch.readOnly=f.condition.readOnly=true;
    }
    const origin=add(box,'p','','ax-error');
    function showOrigin(){
      let xs;
      if(s.design)try{xs=M.parse(s.qdraft.text);}catch{}
      const issue=w.Projects.sourceIssue(s,P.shared(),xs);
      origin.hidden=!issue;origin.textContent=issue?'历史参考 · '+issue+'。不可用于当前工况的能力与趋势。':'';
    }
    let linkTrial;
    if(!s.design&&!s.qdemo){
      try{
        const rows=w.DecisionModel.trials(w.CoatingRoute.trialRows(),context(),w.CoatingRoute).matched.reverse();
        if(rows.length||s.trialRef){
          const items=rows.filter(t=>!s.trialRef||JSON.stringify(t)!==JSON.stringify(s.trialRef));
          if(s.trialRef)items.unshift(s.trialRef);
          linkTrial=input(grid(box),'关联历史试验',s.trialRef?'0':'','select',[['','独立读数'],...items.map((t,i)=>[String(i),[t.batch,new Date(t.time).toLocaleString(),t.route,'#'+(t.index+1)].filter(Boolean).join(' · ')])]);
          items.forEach((t,i)=>{linkTrial.options[i+1].dataset.uid=t.uid||'';});
          linkTrial.oninput=event=>{
            if(f.text.value.trim()&&!confirm('更换试验来源将清空原始读数，已分析的历史记录保留。继续吗？')){
              event.stopPropagation();render('quality');return;
            }
            f.text.value='';
            s.trialRef=items[linkTrial.value];
            f.batch.value=s.trialRef?.batch||'';
          };
          txt(box,'关联记录按实测工况核对。条件不全或不一致时只保存为历史参考。切换来源前请确认读数归属。');
        }
      }catch{err(box,'不能读取试验记录，可独立分析。');}
    }
    f.text=input(box,'连续读数',s.qdraft?.text,'textarea');
    f.text.placeholder='一列数字，每行一个，或用空格、逗号分隔。不要粘贴表头或序号。';f.text.rows=5;
    const actions=bar(box),out=add(h,'div');
    button(actions,'质量异常追溯',()=>go('trace'));
    const invalidate=()=>{
      if(session.forecast?.sample===metric)session.forecast=null;
      if(session.tuning)delete session.tuning[metric];
    };
    const draft=()=>{
      invalidate();
      if(s.trialRef)f.batch.value=s.trialRef.batch;
      f.batch.readOnly=!!s.trialRef||!!s.design;
      s.qdraft=values(f);s.quality=null;showOrigin();out.replaceChildren();f.title.parentNode.hidden=f.metric.value!=='other';
    };
    function analyze(reuse=false){
      if(reuse!==true)draft();
      try{
        if(Object.values(f).some(c=>!c.validity.valid))throw Error('请核对数值。');
        if(f.metric.value==='other'&&!f.title.value.trim())throw Error('请填写自定义指标和单位。');
        const result=M.quality(s.qdraft);
        if(['defect','solid'].includes(metric)&&result.x.some(v=>v<0||v>100))throw Error('缺陷率和固含必须在 0–100% 之间。');
        if(metric!=='other'&&result.x.some(v=>v<0))throw Error('测量值不能为负数。');
        const issue=w.Projects.sourceIssue(s,P.shared(),result.x);
        if(s.design&&issue&&reuse!==true)throw Error(issue+'。请从原始响应对应的 DOE 设计重新带入。');
        if(s.design||issue){result.jumps=[];result.signals=[];}
        const archived=reuse===true&&s.quality&&space().batches?.find(b=>b.id===s.quality.batchId);
        if(!archived)s.quality={result,input:s.qdraft,demo:!!s.qdemo||!!P.shared().trialDemo,design:s.design,reference:issue||undefined};
        const batch=archived||w.Projects.captureQuality(s.quality,s);
        const card=panel(out);qualitySummary(card,s.quality,w.Projects.invalid(s));
        const b=bar(card);
        button(b,'查看工艺报告',()=>go('analysis'),true);
        button(b,'追溯本批次 · '+batch.issues.length+' 个异常点',()=>{space().traceId=batch.id;go('trace');});
        if(!s.design&&!w.Projects.invalid(s))button(b,'质量趋势预测',()=>{session.trendSource=metric;go('trend');});
        button(b,'查看缺陷诊断',()=>api.diagnose());
        const more=add(card,'details');add(more,'summary','统计依据');files(more,refs);
      }catch(e){err(out,e.message);}
    }
    button(actions,'分析数据',analyze,true);
    if(s.design)button(actions,'回到来源设计',()=>w.Projects.openSource(s.design));
    f.batch.readOnly=!!s.trialRef||!!s.design;
    showOrigin();
    button(actions,'读取全局目标',()=>{
      const x=current[f.metric.value];
      if(x==null){err(out,'当前全局参数没有对应指标。');return;}
      f.target.value=fmt(x);draft();
    });
    button(actions,'加载虚构数据',()=>{
      if(session.samples.get('dryFilm')?.qdraft?.text?.trim()&&!w.confirm('加载示例会替换本工况的干膜厚度读数和规格，继续吗？'))return;
      const text=Array.from({length:60},(_,i)=>i===41?16.8:Number((16+.14*Math.sin(i*5)+.05*Math.cos(i*3)).toFixed(3))).join(' ');
      if(session.forecast?.sample==='dryFilm')session.forecast=null;
      if(session.tuning)delete session.tuning.dryFilm;
      session.metric='dryFilm';
      session.samples.set('dryFilm',{qdemo:true,autoAnalyze:true,qdraft:{metric:'dryFilm',low:15.5,high:16.5,target:16,text}});
      render('quality');
    });
    button(actions,'清空数据',()=>{invalidate();delete s.qdraft;delete s.analysisId;s.fresh=true;delete s.trialRef;delete s.design;delete s.pointRefs;s.quality=null;s.qdemo=false;render('quality');});
    box.oninput=e=>{
      if(e.target===f.metric){session.metric=f.metric.value;render('quality');return;}
      draft();
    };
    txt(box,'各指标分开暂存，报告汇总已分析的指标。自定义指标限一项。每项 2–2000 个读数，单位须一致。可只填单侧规格。演示数据使用后请先清空再输入实测值。修改后需重新分析。');
    f.title.parentNode.hidden=f.metric.value!=='other';
    if(s.quality||s.autoAnalyze){delete s.autoAnalyze;analyze(!!s.quality);}
  }
  function report(host){
    const s=run(),state=space(),g=P.shared(),ctx=context(),d=P.derive(g);
    const actions=bar(host);
    button(actions,'下载 PDF 报告',()=>w.FieldPDF.open(),true).classList.add('field-pdf');
    const exportReport=async fn=>{
      try{
        const saved=await w.Projects.ensureSaved({verifyFiles:true});
        w.Projects.verifySaved(saved);
        if(!actions.isConnected||document.body.dataset.view!=='analysis')return;
        const run=()=>{render('analysis');fn(host.querySelector('.ax-report'));};
        if(w.LineageTracker?.guardExport)w.LineageTracker.guardExport(run);else run();
      }catch(e){alert('请先完成工程保存。'+e.message);}
    };
    button(actions,'打印 / 存为 PDF',()=>exportReport(()=>w.print()));
    w.Projects.reportTrace(host);
    const article=add(host,'article',null,'ax-report');
    button(actions,'下载文本报告',()=>exportReport(article=>{
      const blob=new Blob(['\ufeff'+article.innerText+'\n\n'+Array.from(article.querySelectorAll('a')).map(a=>a.textContent+' '+a.href).join('\n')],{type:'text/plain;charset=utf-8'});
      const a=add(actions,'a');a.href=URL.createObjectURL(blob);a.download='涂布工艺分析报告.txt';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }));
    button(actions,'刷新报告',()=>render('analysis'));
    w.Projects.issueExport(actions);
    const title=panel(article,'涂布工艺分析报告');
    if(w.Projects.live())txt(title,'工程编号 '+w.Projects.scope().slice(0,8)+' · '+w.Projects.live().stage);
    txt(title,Object.values(ctx).join(' · ')+'　'+new Date().toLocaleString('zh-CN')+'　'+w.APP_VERSION.v);
    txt(title,'本页分析快照，仅供工程核对。请核实示例参数。导出包括汇总及部分异常读数，请妥善保管。');
    const saved=w.SelectionModel.validReverse(s,g);
    selection.report(article,actions,engineering.validEnergy(),saved);
    const top=panel(article,'01　当前工况');
    if(d.order)txt(top,P.orderSummary(g));
    if(P.summary(g)||d.order){
      if(g.origin)add(top,'p',g.origin);
      if(g.trialDemo)err(top,'当前工况含示例参数，请勿用于生产。');
      stats(top,[['涂宽',d.width,'mm'],['线速',d.speed,'m/min'],['质量固含',d.solid,'%'],['湿液密度',d.rho,'g/cm³'],['干膜密度',d.dryRho,'g/cm³'],['干涂量',d.dry,'g/m²'],['湿膜',d.film,'µm'],['干膜',d.dryFilm,'µm'],['净供液',d.flow,'L/min'],['理论脱除',d.mass,'kg/h']]);
      if(g.mix?.length)txt(top,'挥发组分质量份　'+g.mix.map(([id,p])=>w.SOLVENTS.find(t=>t.id===id).n+' '+fmt(p)).join('、'));
      files(top,g.refs||(g.url?[[g.origin,g.url]]:[]));
    }else txt(top,'尚未保存全局工况。');
    const comp=panel(article,'02　同产品条件下的配方对比');
    if(state.comparison){
      if(!d.area||['area','yieldRate','loss','dry'].some(k=>d[k]==null||Math.abs(Number(state.comparison.basis[k])-d[k])>1e-10*Math.max(1,d[k])))err(comp,'此处采用独立比较条件，与全局订单不同。');
      compareTable(comp,state.comparison);
      if(g.planKey){
        const chosen=w.ProjectModel.retain(state).find(p=>p.id===g.planKey);
        txt(comp,chosen?'全局参数初始来源为 '+chosen.name+'。编辑后的工况请以上方记录为准。':'原参考方案已移除或替换。');
      }
    }else txt(comp,'尚无方案快照或比较条件不完整。');
    if(state.optPending||state.rankPending)err(comp,'全局订单已更新，请重新核算'+[state.optPending?'成本优化':'',state.rankPending?'多目标排序':''].filter(Boolean).join('和')+'。');
    const rec=panel(article,'03　目标反推与工况校核');
    if(saved){
      if(saved.demo)err(rec,'含虚构反推条件。');
      txt(rec,'独立反推试算 · 涂宽 '+saved.v.width+' mm · 固含 '+saved.v.solid+'% · 湿液 / 干膜密度 '+saved.v.rho+' / '+saved.v.dryRho+' g/cm³');
      reverseSummary(rec,saved);
    }else txt(rec,s.reverse||s.adopted?'反推条件已变更，请重新核算。':'未关联反推结果。');
    const items=C.evidence(g);
    for(const t of items)add(rec,'p',t,'pl-info');
    if(!items.length)txt(rec,'当前工况尚无匹配的窗口、配方或干燥校核记录。');
    if(s.diagnosis?.length)txt(rec,'缺陷检索候选　'+s.diagnosis.join('、')+'。仅作核对线索，未确定根因。');
    const qualityBox=panel(article,'04　质量数据');
    const results=[];
    for(const sample of s.samples?.values()||[]){
      if(!sample.quality){
        if(sample.qdraft?.text)err(qualityBox,'质量输入已更新，需重新分析。');
        continue;
      }
      const issue=w.Projects.invalid(sample);
      if(!issue)results.push(sample.quality);
      qualitySummary(qualityBox,sample.quality,issue);
    }
    if(!results.length)txt(qualityBox,'本工况尚无已分析样本。');
    if([...state.runs.values()].some(r=>r!==s&&[...r.samples?.values()||[]].some(x=>x.qdraft?.text)))txt(qualityBox,'其他工况读数单独保留，可在质量数据分析页查看。');
    decisions.report(article);
    engineering.report(article);
    w.Projects.report(article);
    const suggestions=panel(article,'05　核对事项');
    const notes=[];
    if(!d.rho||!d.dryRho)notes.push('请补齐密度后再核对膜厚换算。');
    if(!g.mix?.length&&d.solid<100)notes.push('挥发组成未确认，不推定溶剂种类。');
    if(saved&&!saved.data.ok)notes.push('反推无可行区间，请复核试机边界与供液能力。');
    if(results.some(x=>w.Projects.pendingCount(x)!==0&&x.result.out.length))notes.push('发现超规格数据，请复核对应读数及测量条件。');
    if(results.some(x=>w.Projects.pendingCount(x)!==0&&(x.result.signals.length||x.result.jumps.length)))notes.push('发现控制图异常，请按序号核对时间和工况变化。');
    if(!notes.length)notes.push('根据现场测量核验估算结果。未分析的项目不作结论。');
    notes.forEach(t=>add(suggestions,'p',t));
    if(results.length)files(suggestions,refs);
    txt(suggestions,'工艺范围、热量和统计指标均不能单独用于生产放行。');
  }
  function useCondition(g){
    changing(P.shared(),g);P.setShared(g);api.syncOrder(g);applied(g);
    document.dispatchEvent(new Event('global-updated'));
  }
  const install=(id,s)=>s?spaces.set(id,s):spaces.delete(id);
  const sharedUi={install,useCondition,add,txt,err,bar,button,go,panel,input,grid,controls,values,stats,table,files,fmt,space,run,context,render,metrics,chart,api:()=>api};
  w.Projects=w.createProjects(sharedUi);
  const decisions=w.createDecisionViews(sharedUi),engineering=w.createEngineeringViews(sharedUi);
  const selection=w.createSelectionViews(sharedUi);
  Object.assign(pages,decisions.pages,engineering.pages,selection.names);
  function render(id){
    if(!Object.hasOwn(pages,id))return;
    const host=byId('view-'+id);host.replaceChildren();
    const top=add(host,'div',null,'ax-top');add(top,'h2',pages[id]);
    const b=bar(top);
    button(b,'全局参数',()=>P.edit());
    if(id!=='dashboard')button(b,'工艺驾驶舱',()=>go('dashboard'));
    if(id!=='analysis')button(b,'工艺分析报告',()=>go('analysis'));
    if(w.Projects.live()||id==='dashboard')w.Projects.header(host);
    if(!w.Projects.live()&&id!=='projects')txt(host,'临时工作区 · 刷新前请在「工程项目」建档。独立保存的试验和路线保留在本机。');
    ({selectmix:selection.selectmix,evaluate:selection.evaluate,projects:w.Projects.projects,trace:w.Projects.trace,compare,reverse,quality,analysis:report,...decisions.views,...engineering.views})[id](host);
    w.LineageTracker?.decorate(host);
  }
  function applied(g){
    const pending=space().pending;
    if(!pending||g.reverseKey!==pending.id)return;
    const {data:a,v}=pending.record,d=P.derive(g);
    if(w.SelectionModel.orderValid(v,d)&&(!v.oven||+v.oven===d.length&&+v.seconds===d.target)&&
      [['rho',v.rho],['dryRho',v.dryRho],['width',v.width],['solid',v.solid],['speed',a.speed],['dry',a.dry]].every(([k,x])=>Math.abs(d[k]-x)<1e-8)&&(!pending.record.cap||C.compatible(d,g,pending.record.cap,true))){
      const s=run();
      s.reverse=null;s.reverseEdited=false;s.adopted=pending.record;s.reverseDraft={...v};s.demo=pending.record.demo;s.heat=!!pending.record.cap;
    }
    delete space().pending;
  }
  function changing(old,next){
    const state=space(),same=M.key(context(),old)===M.key(context(),next);
    if(!same){
      run().flow=C.stash();
      C.restore(state.runs.get(M.key(context(),next))?.flow);
    }
    // 比较区只跟随原先与全局订单相同的条件，保留独立试算。
    if(state.basis&&old.area){
      const before=P.derive(old),after=P.derive(next);
      const changed=['area','loss','yieldRate','dry','width','speed'].filter(k=>before[k]!==after[k]);
      const matches=(o,k)=>o[k]!==''&&Number.isFinite(before[k])&&Math.abs(Number(o[k])-before[k])<=1e-10*Math.max(1,before[k]);
      function align(o){
        if(!o||!changed.length||['area','loss','yieldRate','dry'].some(k=>!matches(o,k)))return false;
        let updated=false;
        for(const k of changed)if(k in o&&matches(o,k)){o[k]=after[k]??'';updated=true;}
        return updated;
      }
      if(align(state.basis)){
        state.comparison=null;
        try{
          if(state.plans.length)state.comparison={plans:[...state.plans],basis:state.basis,output:state.plans.map(p=>M.compare(p.recipe,state.basis))};
        }catch{ /* 缺失条件时保留输入，不沿用历史费用。 */ }
      }
      let stale=align(state.multiDraft);
      for(const plan of state.plans)if(align(plan.opt)){
        if(state.optimized?.plan===plan){state.optimized=null;state.optPending=true;}
        stale=true;
      }
      if(stale&&state.ranking){state.ranking=null;state.rankPending=true;}
    }
  }
  function initialize(){
    w.Projects.initialize();
    let current=space();
    // 临时工作区按产品条件分开跟踪。切去其他页、甚至打开工程，未建档的改动仍需保护。
    const pending=new Set(),filed=new WeakSet(),routes=new Set();
    let standaloneTrial=false,unfiledTool=false;
    const hasWork=()=>unfiledTool||routes.size>0||pending.size>0||Array.from(spaces.entries()).some(([id,x])=>
      id.startsWith('[')&&!filed.has(x)&&(x.plans.length||[...x.runs.values()].some(s=>
        s.doe||[...s.samples?.values()||[]].some(v=>v.qdraft?.text))));
    const clearForUpdate=()=>{
      for(const [id,x] of spaces)if(id.startsWith('['))filed.add(x);
      pending.clear();routes.clear();unfiledTool=false;
    };
    const resetPrompt=()=>{if(!hasWork())byId('discardTemporary')?.remove();};
    w.AnalysisDesk.temporaryFiled=s=>{pending.delete(s);filed.add(s);resetPrompt();};
    // 独立路线快照和工艺换算不随临时工作区建档，不得提前清除更新保护。
    w.AnalysisDesk.routeChanged=dirty=>{
      if(w.Projects.live())return;
      if(dirty)routes.add(current);else {routes.delete(current);resetPrompt();}
    };
    w.AnalysisDesk.unsavedTemporary=()=>{
      if(!hasWork()){byId('discardTemporary')?.remove();return false;}
      const panel=byId('versionPanel');
      if(panel&&!byId('discardTemporary')){
        const action=button(panel,'允许更新时放弃临时改动',()=>{
          if(!confirm('同意下次刷新时放弃本页各产品条件下未保存的临时计算、配方、路线和仿真输入？已存工程和独立试验不受影响。'))return;
          clearForUpdate();action.remove();
          byId('updateStatus').textContent='已确认放弃现有临时改动，请重新点击更新。';
        });
        action.id='discardTemporary';
      }
      return true;
    };
    const markTemporary=()=>{
      if(w.Projects.live())return;
      pending.add(current);
      filed.delete(current);
    };
    document.addEventListener('input',e=>{
      if(w.Projects.live())return;
      if(e.target.closest('#expForm'))standaloneTrial=true;
      else if(e.target.closest('#view-r1desk,#view-twin'))unfiledTool=true;
      else if(e.target.closest('#calcForm,.ax-view:not(#view-projects)'))markTemporary();
    });
    document.addEventListener('global-updated',markTemporary);
    w.addEventListener('beforeunload',e=>{
      if(w.Projects.live()){
        if(w.Projects.save()&&!w.Projects.saving()&&!w.Projects.failed()&&!w.AttachmentStore?.status(w.Projects.scope()).staged&&!hasWork())return;
      }else if(!hasWork()&&(!standaloneTrial||w.AppUpdater?.state().reloading))return;
      e.preventDefault();e.returnValue=true;
    });
    document.addEventListener('desk-context',()=>{
      const next=space();
      if(next===current)return;
      const from=current;
      from.g=P.shared();from.flow=C.stash();
      from.selection=P.swapSelection(next.selection);
      current=next;
      C.restore(next.flow);
      P.setShared(next.g||{basis:'film'});
      api.switchProject(from,next);
      render(document.body.dataset.view);
    });
  }
  w.AnalysisDesk={initialize,changing,pages,open:go,capacityStatus:valid=>{run().capacityInvalid=!valid;},diagnosis:items=>{run().diagnosis=items;},
    limits(g){
      if(!g.reverseKey||g!==P.shared())return null;
      const t=run().adopted;
      if(!t||!w.SelectionModel.validReverse(run(),g)||run().reverseEdited)return null;
      const {v}=t;
      const keys=['vMin','vMax','hMin','hMax','hTol','speedTol',...(v.feed==='on'?['qMin','qMax']:[])];
      return {feed:v.feed,...Object.fromEntries(keys.map(k=>[k,+v[k]]))};
    },render,recipeButton,applied,connect:x=>{api=x;}};
})();
