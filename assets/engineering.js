// 公开版工程分析。只接收页面传入的数值，不接触文件或网络。
(()=>{
  'use strict';
  const w=window,P=w.ProcessLink,C=w.CoatingFlow,D=w.DecisionModel,M=w.AnalysisModel;
  const tools=Object.fromEntries(w.CALCS.map(x=>[x.id,x]));
  const filled=x=>x!=null&&String(x).trim()!=='';
  function check(ok,msg){if(!ok)throw Error(msg);}
  const pos=Number.MIN_VALUE;
  function num(x,label,min=0,max=Infinity,int=false){
    const v=Number(x);
    check(filled(x)&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v)),'请核对'+label+'及其范围。');
    return v;
  }
  const finite=o=>{check(Object.values(o).every(x=>typeof x!=='number'||Number.isFinite(x)),'数值超出范围，请检查单位。');return o;};
  const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
  function matched(g){
    const d=P.derive(g),cap=C.read('capacity'),env=C.read('window')?.data.envelope;
    return {cap:cap&&C.compatible(d,g,cap.v)&&same(d.speed,cap.v.speed)?cap:null,
      env:env&&same(d.width,env.v.width)&&same(d.speed,env.v.vNow)&&same(d.film,env.v.hNow)?env:null};
  }
  function energy(g,v,cap){
    const d=P.derive(g);
    check(d.speed&&d.width&&d.wet&&d.area&&d.loss!=null&&d.price!=null,'请在全局参数补齐涂宽、线速、湿涂量换算条件、订单面积、单价和备料加成。');
    const yieldRate=w.OrderModel.rate(g.yieldRate??v.yieldRate);
    if(g.yieldRate!=null&&v.yieldRate!=null)check(yieldRate===Number(v.yieldRate),'良率与全局订单不一致，请重新读取。');
    const {gross:area,hours,net,total,material}=w.OrderModel.calculate({...d,yieldRate});
    const base=area*num(v.base,'基材及其他按面积成本');
    const operation=hours*num(v.hour,'非能源小时费用')+num(v.fixed,'每单固定费用');
    const electric=num(v.electric,'电价'),start=num(v.start,'开机额外用电');
    let power,gas=0,gasCost=0,margin=null;
    if(v.mode==='thermal'){
      check(cap&&C.compatible(d,g,cap.v)&&same(d.speed,cap.v.speed),'请先将相同工况与挥发组成带入分区干燥能力，核对分区及热耗。');
      power=cap.data.power/(num(v.eff,'电热系统总效率',pos,100)/100)+num(v.aux,'其他用电功率');
      margin=cap.data.limit-d.speed;
    }else{
      check(v.mode==='meter','请选择能耗依据。');
      power=num(v.kw,'产线平均有功功率');
      gas=num(v.gas,'用气流量')*hours+num(v.startGas,'开机额外用气');
      if(gas>0)gasCost=gas*num(v.gasPrice,'气价');
    }
    const kwh=power*hours+start,elecCost=kwh*electric,energyCost=elecCost+gasCost;
    const sum=material+base+operation+energyCost;
    check(hours>0&&area>0&&total>0,'面积或工时超出计算范围。');
    return finite({area,hours,net,total,material,base,operation,gas,gasCost,power,kwh,elecCost,energyCost,sum,
      per:sum/d.area,kwhPer:kwh/d.area,energyPer:energyCost/d.area,gasPer:gas/d.area,good:d.area,margin});
  }
  const factors={speed:'线速 m/min',film:'湿膜 µm',solid:'质量固含 %',width:'有效涂宽 mm',gap:'间隙 µm'};
  const responses={defect:'缺陷率 %',dry:'干涂量 g/m²',wet:'湿膜 µm',peel:'剥离力 N/25 mm',visc:'黏度 mPa·s'};
  function design(g,v,env,cap){
    const d=P.derive(g);
    check(d.speed&&d.film&&d.width&&d.rho&&d.solid,'请先补齐全局线速、湿膜换算条件、涂宽、湿液密度和质量固含。');
    check(v.factors.length>=2&&v.factors.length<=4,'请选择 2–4 个不同因素。');
    check(Object.hasOwn(responses,v.response),'请选择响应指标。');
    const seen=new Set();
    const axes=v.factors.map(({k,low,high})=>{
      check(Object.hasOwn(factors,k)&&!seen.has(k),'试验因素无效或重复。');
      seen.add(k);
      const a=num(low,factors[k]+'低水平',pos),b=num(high,factors[k]+'高水平',pos,k==='solid'?100:Infinity);
      check(b>a,'高水平必须大于低水平。');
      return {k,a,b};
    });
    check(!(seen.has('film')&&v.response==='wet'),'湿膜已作为因素，请更换响应指标。');
    const reps=num(v.reps,'角点重复次数',1,3,true),centers=num(v.centers,'中心点数',0,5,true);
    check([0,3,5].includes(centers),'中心点数可选 0、3 或 5。');
    let seed=num(v.seed,'随机种子',1,2147483646,true);
    const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
    const codes=[];
    for(let i=0;i<reps*2**axes.length;i++)codes.push(axes.map((_,j)=>(i>>j)&1?1:-1));
    for(let i=codes.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[codes[j],codes[i]]=[codes[i],codes[j]];}
    const n=codes.length+centers;
    for(let i=0;i<centers;i++)codes.splice(Math.round(i*(n-1)/(centers-1)),0,axes.map(()=>0));
    const rows=codes.map((code,i)=>{
      const x={speed:d.speed,film:d.film,width:d.width,solid:d.solid,gap:env?.v.gap};
      axes.forEach(({k,a,b},j)=>x[k]=code[j]===1?b:code[j]===-1?a:a+(b-a)/2);
      const calc=P.derive({...x,basis:'film',amount:x.film,rho:d.rho}),flags=[];
      let top=x.film,fast=x.speed;
      if(env){
        try{
          const e=tools.window.calc({...env.v,width:x.width,vNow:x.speed,hNow:x.film,gap:x.gap}).envelope;
          flags.push(...e.flags);top=e.hi;fast=e.speedBandHi;
        }catch{flags.push('窗口无法校核');}
      }
      if(cap&&x.solid<100){
        try{
          const heat=tools.capacity.calc({...cap.v,width:x.width,speed:fast,solid:x.solid,wet:top*d.rho});
          if(heat.limit<fast-1e-8)flags.push('干燥约束不足');
        }catch{flags.push('干燥无法校核');}
      }else if(cap)flags.push('无挥发分，另核固化');
      return {code,x,id:'D'+String(i+1).padStart(2,'0'),flow:calc.flow,dry:calc.dry,flags};
    });
    return {example:!!g.trialDemo,axes,rows,reps,centers,response:v.response,seed:+v.seed,env,cap};
  }
  function effects(plan,values){
    const {rows,axes,response}=plan;
    check(values.length===rows.length,'响应数量须与试验行数相同。');
    const y=values.map((x,i)=>num(x,rows[i].id+' 的实测响应',0,response==='defect'?100:Infinity));
    const mean=a=>a.reduce((s,v)=>s+v/a.length,0);
    const mid=[],corners=[];
    rows.forEach((r,i)=>r.code[0]?corners.push(i):mid.push(y[i]));
    const terms=[];
    for(let m=1;m<2**axes.length;m++){
      const idx=axes.map((_,j)=>j).filter(j=>(m>>j)&1);
      if(idx.length>2)continue;
      const plus=[],minus=[];
      for(const i of corners)(idx.reduce((s,j)=>s*rows[i].code[j],1)>0?plus:minus).push(y[i]);
      terms.push(finite({name:idx.map(j=>factors[axes[j].k].split(' ')[0]).join(' × '),value:mean(plus)-mean(minus)}));
    }
    terms.sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
    const tol=64*Number.EPSILON*Math.max(1,...y.map(Math.abs)),top=Math.abs(terms[0].value);
    const leaders=top<=tol?[]:terms.filter(x=>top-Math.abs(x.value)<=tol).map(x=>x.name);
    const conclusion=leaders.length?(leaders.length>1?'并列最大效应项 · ':'最大效应项 · ')+leaders.join('、'):'未观察到可区分效应';
    return finite({terms,leaders,conclusion,curve:mid.length?mean(mid)-mean(corners.map(i=>y[i])):null});
  }
  function importTrials(plan,records,prefix){
    check(prefix.trim()&&['defect','dry','wet'].includes(plan.response),'请输入批次前缀，并选择历史记录包含的指标。');
    check(!plan.axes.some(a=>a.k==='solid'),'历史记录不含实测固含，请逐项核对并填写。');
    return plan.rows.map(r=>{
      const found=records.filter(t=>t.batch===prefix.trim()+'-'+r.id);
      check(found.length===1,r.id+' 未找到唯一匹配批次。');
      const t=found[0];
      for(const k of ['speed','film','width','gap'])if(r.x[k]!=null&&!(k==='film'&&plan.response==='wet'))check(same(t[k==='film'?'wet':k],r.x[k]),r.id+' 的'+factors[k]+'与记录不同，请手动核对。');
      return t[plan.response];
    });
  }
  // 沿各固含截面求最低成本，再与现有快照一起按多个目标筛选。
  function candidates(plan){
    check(plan?.opt,'请先在成本优化中填写配比边界与报价。');
    const v=plan.opt,items=[],seen=new Set();
    function insert(res){
      const key=res.next.map(a=>a.toFixed(9)).join('|');
      if(seen.has(key))return;
      seen.add(key);items.push({id:'auto'+items.length,name:'候选 '+(items.length+1),recipe:res.recipe,example:plan.example,sources:plan.sources,shares:res.next});
    }
    const basis={dry:v.dry,area:v.area,yieldRate:v.yieldRate,loss:v.loss};
    insert(D.optimize(plan.recipe,basis,v));
    const lo=+v.min,hi=+v.max;
    // 两行留膜比例相同时沿占比区间采样，保留不同的成本与需热组合。
    if(plan.recipe.list.length===2&&plan.recipe.list[0].f===plan.recipe.list[1].f){
      const [a,b]=v.lines;
      const left=Math.max(+a.min,100-b.max),right=Math.min(+a.max,100-b.min);
      if(right>left)for(let i=0;i<=20;i++){
        const share=left+(right-left)*i/20;
        insert(D.optimize(plan.recipe,basis,{...v,lines:[{...a,min:share,max:share},b]}));
      }
      return items;
    }
    if(hi>lo)for(let i=0;i<=20;i++){
      const s=lo+(hi-lo)*i/20;
      try{insert(D.optimize(plan.recipe,basis,{...v,min:s,max:s}));}
      catch(e){if(!e.message.includes('没有可行交集'))throw e;}
    }
    return items;
  }
  const goals={cost:'原料总成本 元',mass:'理论脱除 kg',dist:'固含偏差 百分点',power:'挥发需热 kW',visc:'黏度偏差 mPa·s'};
  function rank(items,basis,v){
    check(items.length,'请先加入对比方案。');
    const keys=Object.keys(goals).filter(k=>num(v[k],goals[k]+'权重',0,100)>0);
    check(keys.length>=2,'至少给两个目标设置正权重。');
    const target=keys.includes('dist')?num(v.target,'固含目标',pos,100):null;
    const viscosity=keys.includes('visc')?num(v.visTarget,'黏度目标',pos):null;
    const maxHeat=filled(v.maxHeat)?num(v.maxHeat,'挥发需热上限'):null;
    const limit=filled(v.capCost)?num(v.capCost,'原料费上限'):null;
    const excluded=[],ok=[];
    for(const item of items){
      const out=M.compare(item.recipe,basis),vis=v.measured[item.id];
      const fields={cost:out.cost,mass:out.mass,power:out.power,dist:target==null?null:Math.abs(out.solid-target),
        visc:viscosity==null||!filled(vis)?null:Math.abs(num(vis,'实测黏度',pos)-viscosity)};
      const reason=keys.filter(k=>fields[k]==null).map(k=>goals[k]+'缺数据');
      if(limit!=null&&(out.cost==null||out.cost>limit))reason.push(out.cost==null?'原料缺价':'原料费超限');
      if(maxHeat!=null&&(out.power==null||out.power>maxHeat))reason.push(out.power==null?'组分或工况不全':'需热超限');
      if(reason.length)excluded.push({item,reason:reason.join('、')});
      else ok.push({item,out,fields});
    }
    const ranges=keys.map(k=>{const a=ok.map(x=>x.fields[k]);return {k,lo:Math.min(...a),hi:Math.max(...a)};});
    const total=keys.reduce((s,k)=>s+Number(v[k]),0);
    for(const row of ok){
      row.score=100*ranges.reduce((s,{k,lo,hi})=>s+v[k]*(hi===lo?1:(hi-row.fields[k])/(hi-lo)),0)/total;
      row.front=!ok.some(x=>keys.every(k=>x.fields[k]<=row.fields[k])&&keys.some(k=>x.fields[k]<row.fields[k]));
    }
    return {ok:ok.sort((a,b)=>b.score-a.score||Number(b.front)-Number(a.front)),excluded,keys,basis,settings:v};
  }
  // 仅比较当前模式下生效的输入，忽略隐藏行和重新创建的对象引用。
  function sameInput(id,a,b){
    if(!a||!b)return !a&&!b;
    return tools[id].fields.every(f=>{
      const left=!f.when||!!f.when(a),right=!f.when||!!f.when(b);
      return left===right&&(!left||String(a[f.k])===String(b[f.k]));
    });
  }
  function costKey(g){
    const d=P.derive(g);
    return JSON.stringify([d.price,d.loss,d.yieldRate]);
  }
  function validSens(s){
    return !!s.sens&&(!s.sens.costKey||s.sens.costKey===costKey(P.shared()))&&(!s.sens.cap||sameInput('capacity',s.sens.cap,C.read('capacity')?.v));
  }
  function sameChecks(p,env,cap){
    return sameInput('window',p.env?.v,env?.v)&&sameInput('capacity',p.cap?.v,cap?.v);
  }
  w.Engineering={costKey,sameInput,sameChecks,validSens,matched,energy,factors,responses,design,effects,importTrials,candidates,rank,goals};
})();
