// 复用配方、窗口和烘区计算的原始数值，不读取页面上已舍入的结果。
(() => {
  'use strict';
  const w=window, tools=Object.fromEntries(w.CALCS.map(x=>[x.id,x]));
  function check(ok,message){if(!ok)throw Error(message);}
  const has=x=>x!=null&&String(x).trim()!=='';
  function number(x,name,min=-Infinity,max=Infinity){
    const val=Number(x);
    check(has(x)&&Number.isFinite(val)&&val>=min&&val<=max,'请核对'+name+'的数值与范围。');
    return val;
  }
  const positive=(x,k)=>number(x,k,Number.MIN_VALUE);
  function finite(obj){
    check(Object.values(obj).every(x=>typeof x!=='number'||Number.isFinite(x)),'换算超出数值范围。');
    return obj;
  }
  function compare(recipe,basis){
    const s=number(recipe.S,'质量固含分数',Number.MIN_VALUE,1);
    const dry=positive(basis.dry,'目标干涂量'),area=positive(basis.area,'面积'),loss=number(basis.loss,'备料加成',0,100);
    const wet=dry/s,{net,total,gross}=w.OrderModel.calculate({area,wet,loss,yieldRate:basis.yieldRate});
    const mass=net*(1-s),price=recipe.price==null?null:number(recipe.price,'湿料单价',0);
    const rate=has(basis.width)&&has(basis.speed)?positive(basis.width,'涂宽')/1000*positive(basis.speed,'线速'):null;
    let power=null;
    if(s===1)power=0;
    else if(recipe.mix?.length&&rate!=null){
      const params={width:+basis.width,speed:+basis.speed,solid:s*100,wet,tin:number(basis.tin,'进料温度'),extra:0,target:0,parts:String(recipe.mix.length),zones:'1',len1:1,kw1:0};
      recipe.mix.forEach(([id,p],i)=>{params['s'+(i+1)]=id;params['p'+(i+1)]=p;});
      try{power=tools.capacity.calc(params).power;}catch{power=null;}
    }
    return finite({gross,solid:s*100,wet,net,total,mass,price,cost:price==null?null:price*total,
      perArea:price==null?null:price*total/area,film:recipe.rho?wet/recipe.rho:null,
      flow:recipe.rho&&rate!=null?wet*rate/1000/recipe.rho:null,evap:rate==null?null:rate*wet*(1-s)*.06,power});
  }
  function reverse(input,cap){
    const v={...input};
    const names={width:'有效涂宽',solid:'质量固含',rho:'湿液密度',dryRho:'干膜表观密度',thickness:'目标干膜',vMin:'试机线速下限',vMax:'试机线速上限',hMin:'试机湿膜下限',hMax:'试机湿膜上限'};
    for(const k of Object.keys(names))v[k]=positive(v[k],names[k]);
    check(v.solid<=100,'质量固含不能超过 100%。');
    const dry=v.thickness*v.dryRho,wet=dry*100/v.solid,film=wet/v.rho;
    const env=tools.window.calc({...v,gap:1,vNow:v.vMin,hNow:film}).envelope;
    if(!env.feasible)return {ok:false,film,wet,dry,reason:env.flags.includes('湿膜波动越界')?'湿膜波动带超出试机边界。':'线速与供液范围在所填波动下无交集。'};
    let hi=env.allowedHi,lo=env.allowedLo,thermal=null,limit='试机与供液边界';
    if(cap){
      const z=tools.capacity.calc({...cap,width:v.width,solid:v.solid,speed:v.vMin,wet:env.hi*v.rho});
      thermal=z.limit/(1+Number(v.speedTol)/100);
      if(thermal<hi){hi=thermal;limit=z.bottleneck;}
      if(hi<lo)return {ok:false,film,wet,dry,thermal,reason:'干燥约束使可选线速无交集，限制来自'+limit+'。'};
    }
    // 停留按速度正偏差，工期按负偏差，运行时间不含停机和换卷。
    const tol=Number(v.speedTol)/100;
    let dwell=null,minimum=null,lower='试机与供液边界',gross=null;
    if(has(v.oven)||has(v.seconds)){
      dwell=positive(v.oven,'有效烘程')*60/positive(v.seconds,'最低停留时间')/(1+tol);
      if(dwell<hi){hi=dwell;limit='烘程与最低停留';}
    }
    if(has(v.hours)){
      gross=w.OrderModel.calculate({area:positive(v.good,'订单合格面积'),yieldRate:positive(v.yieldRate,'面积良率')}).gross;
      minimum=gross*1000/(v.width*60*positive(v.hours,'可用运行小时')*(1-tol));
      if(minimum>lo){lo=minimum;lower='订单净运行工时';}
    }
    const bounds=finite({lo,hi,dwell,minimum,thermal,limit,lower,gross});
    if(hi<lo)return {...bounds,ok:false,film,wet,dry,reason:lower+'要求至少 '+Number(lo.toPrecision(6))+' m/min，'+limit+'最多允许 '+Number(hi.toPrecision(6))+' m/min，无交集。'};
    const center=lo+(hi-lo)/2;
    const preferred=has(v.preferred)?positive(v.preferred,'期望线速'):null;
    const speed=preferred==null?center:Math.max(lo,Math.min(hi,preferred));
    const hours=gross?gross*1000/(v.width*speed*60):null;
    const stay=dwell==null?null:Number(v.oven)*60/(speed*(1+tol));
    const d=w.ProcessLink.derive({basis:'dry',amount:dry,dryRho:v.dryRho,width:v.width,speed,solid:v.solid,rho:v.rho});
    const point=tools.window.calc({...v,gap:1,vNow:speed,hNow:film}).envelope;
    check(!point.flags.length,'反算点未通过窗口校核，请检查输入精度。');
    return finite({...bounds,ok:true,center,preferred,speed,wet,film,dry,hours,stay,
      slowHours:hours==null?null:hours/(1-tol),flow:d.flow,rate:d.rate,mass:d.mass,
      qLo:point.qLo,qHi:point.qHi,lowDry:point.lo*v.rho*v.solid/100/v.dryRho,highDry:point.hi*v.rho*v.solid/100/v.dryRho});
  }
  function parse(text){
    const source=String(text??'').trim();
    check(source.length>0&&source.length<=80000,'请粘贴一列按时间排序的测量值。');
    const parts=source.replace(/\r\n?/g,'\n').split(/[，,;；\n\t]/);
    const out=[];
    for(const part of parts){
      check(part.trim(),'存在空单元格，请核对第 '+(out.length+1)+' 个读数。');
      for(const token of part.trim().split(/ +/)){
        check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(token)&&Number.isFinite(+token),'第 '+(out.length+1)+' 个读数无效，请只粘贴数字。');
        out.push(+token);
      }
    }
    check(out.length>=2&&out.length<=2000,'每次请输入 2–2000 个连续测量值。');
    return out;
  }
  function quality(input){
    const x=parse(input.text),n=x.length;
    const low=has(input.low)?number(input.low,'规格下限'):null,high=has(input.high)?number(input.high,'规格上限'):null;
    check(low==null||high==null||low<high,'规格上限必须大于下限。');
    let mean=0,m2=0;
    const mr=[];
    for(let i=0;i<n;i++){
      const delta=x[i]-mean;
      mean+=delta/(i+1);
      m2+=delta*(x[i]-mean);
      if(i)mr.push(Math.abs(x[i]-x[i-1]));
    }
    const sd=Math.sqrt(m2/(n-1)),mrMean=mr.reduce((a,b)=>a+b,0)/mr.length,within=mrMean/1.128;
    const lcl=mean-3*within,ucl=mean+3*within,mrUcl=mrMean*3.267;
    const out=[],signals=[],jumps=[];
    x.forEach((y,i)=>{
      if(low!=null&&y<low||high!=null&&y>high)out.push(i+1);
      if(y<lcl||y>ucl)signals.push(i+1);
      if(i&&mr[i-1]>mrUcl)jumps.push(i+1);
    });
    const spread=s=>s>0&&high!=null&&low!=null?(high-low)/(6*s):null;
    const side=s=>s>0&&(high!=null||low!=null)?Math.min(high==null?Infinity:high-mean,low==null?Infinity:mean-low)/(3*s):null;
    const warnings=[];
    if(n<50)warnings.push('少于 50 个读数，能力指数仅供初筛。');
    if(!within||!sd)warnings.push('未观察到有效波动，无法估计相应能力指数。');
    if(signals.length||jumps.length)warnings.push('存在控制图异常信号，请先查明波动原因。');
    if(low==null&&high==null)warnings.push('未输入规格，暂不判断超差或过程能力。');
    else if(low==null||high==null)warnings.push('单侧规格仅报告对应侧的能力和绩效。');
    return finite({x,n,mr,low,high,mean,sd,mrMean,within,lcl,ucl,mrUcl,min:Math.min(...x),max:Math.max(...x),
      cp:spread(within),cpk:side(within),pp:spread(sd),ppk:side(sd),out,signals,jumps,warnings});
  }
  // 工况键仅用于当前工作区与显式建档的本机项目，不写入网址。
  function key(c,g){
    const ignored=new Set(['refs','url','price','loss','area','yieldRate','reverseKey','planKey','range']);
    const signature=Object.keys(g).sort().filter(k=>has(g[k])&&!ignored.has(k)).map(k=>{
      const value=g[k];
      if(Array.isArray(value))return [k,value];
      return [k,String(typeof value!=='boolean'&&Number.isFinite(+value)?+value:value)];
    });
    return JSON.stringify([c.product,c.substrate,c.coating,signature]);
  }
  w.AnalysisModel={compare,reverse,quality,parse,key};
})();
