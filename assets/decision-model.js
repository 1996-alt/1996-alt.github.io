// 只处理用户当前选择的配方、工况与样本，不访问浏览器存储。
(()=>{
  'use strict';
  const w=window,P=w.ProcessLink,M=w.AnalysisModel,C=w.CoatingFlow;
  const tools=Object.fromEntries(w.CALCS.map(t=>[t.id,t]));
  const sum=a=>a.reduce((x,y)=>x+y,0);
  function check(ok,msg){if(!ok)throw Error(msg);}
  function number(raw,label,min=0,max=Infinity){
    const v=Number(raw);
    check(raw!=null&&String(raw).trim()!==''&&Number.isFinite(v)&&v>=min&&v<=max,'请核对'+label+'的数值与范围。');
    return v;
  }
  const shares=r=>{const total=sum(r.list.map(x=>x.w));return r.list.map(x=>100*x.w/total);};
  // 固定干涂量时，原料成本正比于湿料单价 / 质量固含。
  // 在质量份额的有界多面体中枚举顶点。总和为 100%，固含碰界时最多两行自由。
  function optimize(r,basis,settings){
    const {list}=r,n=list.length,orig=shares(r),f=list.map(x=>x.f);
    check(n>=1&&n<=8&&settings.lines.length===n,'原料行数不匹配。');
    const lo=[],hi=[],p=[];
    settings.lines.forEach((row,i)=>{
      const name='第 '+(i+1)+' 行';
      lo.push(number(row.min,name+'下限',0,100));
      hi.push(number(row.max,name+'上限',lo[i],100));
      p.push(number(row.price,name+'到货单价'));
    });
    const low=number(settings.min,'最低固含',Number.MIN_VALUE,100),high=number(settings.max,'最高固含',low,100);
    const eps=1e-9,dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
    check(sum(lo)<=100+eps&&sum(hi)>=100-eps,'占比边界不能合计到 100%，请调整各行上下限。');
    let best=null;
    function take(x){
      if(x.some((v,i)=>!Number.isFinite(v)||v<lo[i]-eps||v>hi[i]+eps))return;
      const a=x.map((v,i)=>Math.min(hi[i],Math.max(lo[i],v)));
      const s=dot(a,f);
      if(s<low-eps||s>high+eps||s<=0||Math.abs(sum(a)-100)>eps)return;
      const value=dot(a,p)/s;
      if(!best||value<best.value-1e-12)best={a,value};
    }
    take(orig);
    function corners(i,x,free){
      if(i===n){
        const left=100-sum(x);
        if(!free.length){take(x);return;}
        const [j,k]=free;
        if(k==null){x[j]=left;take(x);x[j]=0;return;}
        if(f[j]===f[k])return;
        const held=dot(x,f);
        for(const s of new Set([low,high])){
          x[j]=(s-held-left*f[k])/(f[j]-f[k]);x[k]=left-x[j];take(x);
        }
        x[j]=x[k]=0;return;
      }
      x[i]=lo[i];corners(i+1,x,free);
      if(lo[i]!==hi[i]){
        x[i]=hi[i];corners(i+1,x,free);
        if(free.length<2){x[i]=0;corners(i+1,x,[...free,i]);}
      }
      x[i]=0;
    }
    corners(0,Array(n).fill(0),[]);
    check(best&&Number.isFinite(best.value),'固含与各行占比没有可行交集，请检查约束。');
    const changed=best.a.some((v,i)=>Math.abs(v-orig[i])>eps);
    if(!changed)best.a=orig;
    const before=M.compare({...r,price:dot(orig,p)/100},basis);
    const v={...Object.fromEntries(tools.glue.fields.map(x=>[x.k,x.def])),preset:'blank',rows:String(n),plan:'area',yieldRate:basis.yieldRate??100,area:+basis.area,dry:+basis.dry,loss:+basis.loss,pricing:'on',identify:'on',
      densityMode:changed?'mass':r.mode,measuredRho:r.rho,rdry:r.rd,twet:r.tw,target:r.S*100,addType:'ratio'};
    list.forEach((x,i)=>{
      const row={n:x.name,c:x.cat,w:best.a[i],s:x.f*100,r:x.f,price:p[i],species:x.species,rs:x.vs?x.ms/x.vs:1,rv:x.vv?x.mv/x.vv:1};
      for(const [k,value] of Object.entries(row))v[k+(i+1)]=value;
    });
    const recipe=tools.glue.calc(v).recipe,after=M.compare(recipe,basis);
    check(Math.abs(recipe.S*100-dot(best.a,f))<1e-7&&Number.isFinite(after.cost),'回算失败，请检查配方量级。');
    return {before,after,recipe,changed,save:before.cost-after.cost,orig,next:best.a,prices:p,low,high,basis};
  }
  const factors={amount:'涂布量',speed:'线速',width:'涂宽',solid:'质量固含',rho:'湿液密度',dryRho:'干膜密度',price:'湿料单价',loss:'备料加成'};
  function sensitivity(g,percent,cap){
    const pct=number(percent,'相对扰动幅度',0.01,50);
    const d=P.derive(g);
    check(d.amount&&d.solid&&d.wet,'请先填写全局涂布量和固含。按湿膜计算时还需填写湿液密度。');
    const thermal=d.speed&&cap&&C.compatible(d,g,cap,true);
    function evaluate(input){
      const a=P.derive(input);
      const cost=a.price!=null&&a.loss!=null?w.OrderModel.calculate({...a,area:1}).per:null;
      const heat=thermal&&a.solid<100?tools.capacity.calc({...cap,width:a.width,speed:a.speed,wet:a.wet,solid:a.solid}):null;
      const o={dry:a.dry,film:a.film??null,dryFilm:a.dryFilm??null,flow:a.flow??null,mass:a.mass??null,cost,power:heat?.power??null,margin:heat?heat.limit-a.speed:null};
      check(Object.values(o).every(x=>x==null||Number.isFinite(x)),'扰动值超出计算范围。');
      return o;
    }
    const base=evaluate(g);
    const rows=Object.keys(factors).filter(k=>d[k]>0).map(k=>{
      function at(sign){
        const x=d[k]*(1+sign*pct/100),input={...g,[k]:x};
        try{return {x,result:evaluate(input)};}catch(e){return {x,error:e.message};}
      }
      return {k,center:d[k],down:at(-1),up:at(1)};
    });
    return {pct,base,rows,thermal:!!thermal};
  }
  // 每一步都只用该时点以前的数据。按相同回测起点、相同预测跨度选择模型。
  function forecast(x,steps,windowSize){
    check(Array.isArray(x)&&x.length>=12&&x.length<=2000&&x.every(Number.isFinite),'趋势预测至少需要 12 个连续有效读数，最多 2000 个。');
    const h=number(steps,'预测步数',1,3),len=number(windowSize,'拟合窗口',6,60);
    check(Number.isInteger(h)&&Number.isInteger(len),'步数和窗口须为整数。');
    const fit=end=>{
      const y=x.slice(Math.max(0,end-len),end),n=y.length,m=(n-1)/2,mean=sum(y)/n;
      const slope=sum(y.map((v,i)=>(i-m)*(v-mean)))/(n*(n*n-1)/12);
      return {slope,values:Array.from({length:h},(_,j)=>[y[n-1],mean,mean+slope*(m+1+j)])};
    };
    const start=Math.max(6,x.length-h+1-24),count=x.length-h-start+1;
    const scores=['末值延续','窗口均值','线性趋势'].map(name=>({name,errors:Array(h).fill(0)}));
    for(let t=start;t<=x.length-h;t++){
      fit(t).values.forEach((values,j)=>values.forEach((v,k)=>{scores[k].errors[j]+=Math.abs(x[t+j]-v)/count;}));
    }
    const roundoff=Number.EPSILON*32*Math.max(...x.map(Math.abs));
    for(const s of scores){
      s.errors=s.errors.map(e=>e<=roundoff?0:e);
      s.mae=sum(s.errors)/h;
    }
    const k=scores.reduce((i,s,j)=>s.mae<scores[i].mae?j:i,0);
    const now=fit(x.length),points=now.values.map(a=>a[k]);
    check([...points,now.slope,...scores.map(s=>s.mae)].every(Number.isFinite),'样本数值超出预测范围。');
    return {scores,winner:scores[k],points,count,slope:now.slope,used:Math.min(len,x.length)};
  }
  const dimensions={speed:'线速 m/min',width:'有效宽度 mm',flow:'流量 mL/min',gap:'间隙 µm',wet:'湿膜 µm',dry:'干涂量 g/m²',defect:'缺陷率 %'};
  function trials(rows,context,route){
    check(Array.isArray(rows),'本机试验记录格式异常。');
    const matched=[],legacy=[],examples=[];
    let other=0,invalid=0;
    for(const [index,r] of rows.entries()){
      if(!r||!Number.isFinite(Date.parse(r.time))||typeof r.batch!=='string'||!r.batch.trim()||
        !Object.keys(dimensions).every(k=>Number.isFinite(r[k])&&(k==='defect'?r[k]>=0&&r[k]<=100:r[k]>0))){invalid++;continue;}
      const c=r.context||r.plan?.context;
      if(c&&(!route.validContext(c)||(r.plan?.context&&!route.sameContext(c,r.plan.context)))){invalid++;continue;}
      const v={index,...(r.uid?{uid:r.uid}:{}),...(r.formulaId?{formulaId:r.formulaId}:{}),...(r.taskId?{taskId:r.taskId}:{}),time:r.time,batch:r.batch,route:String(r.route||''),status:r.status};
      if(r.repeatOf)v.repeatOf=r.repeatOf;
      if(r.mode)v.mode=r.mode;
      for(const k of Object.keys(dimensions))v[k]=r[k];
      if(!c)legacy.push(v);
      else if(route.sameContext(c,context))(r.example||r.plan?.example?examples:matched).push(v);
      else other++;
    }
    for(const a of [matched,legacy,examples])a.sort((x,y)=>Date.parse(x.time)-Date.parse(y.time)||x.index-y.index);
    return {matched,legacy,other,invalid,examples};
  }
  w.DecisionModel={shares,optimize,sensitivity,factors,forecast,trials,dimensions};
})();
