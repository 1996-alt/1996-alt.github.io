// 热量衡算采用各组分质量份。按分区净功率核对，不能替代传质或排风校核。
(() => {
  'use strict';
  const liquids=window.SOLVENTS.filter(s=>s.dry);
  const liquid=id=>liquids.find(s=>s.id===id);
  const num=(k,label,unit,def,min=0,max,when)=>({k,label,unit,def,min,max,when});
  const count=(k,label,n,def)=>({k,label,type:'select',def:String(def),options:Array.from({length:n},(_,i)=>[String(i+1),String(i+1)])});
  const fields=[
    num('width','有效涂宽','mm',1200,1),num('speed','线速','m/min',25,.001),
    num('wet','湿涂量','g/m²',54,.001),num('solid','质量固含','%',40,0,100),
    num('tin','进料温度','℃',25,-273.15),num('extra','基材与干膜升温热耗','kJ/m²',0),
    num('target','最低总停留时间 · 0 跳过','s',0),count('parts','挥发组分数',5,1)
  ];
  for(let i=1;i<=5;i++){
    const when=v=>i<=+v.parts;
    fields.push({k:'s'+i,label:'挥发组分 '+i,type:'select',options:liquids.map(s=>[s.id,s.n]),def:['water','ea','ipa','bac','tol'][i-1],when},
      num('p'+i,'组分 '+i+' 质量份','份',i===1?100:10,.000001,undefined,v=>+v.parts>1&&when(v)));
  }
  fields.push(count('zones','烘箱分区数',4,2));
  for(let i=1;i<=4;i++){
    const when=v=>i<=+v.zones;
    fields.push(num('len'+i,i+' 区有效长度','m',10,.001,undefined,when),
      num('kw'+i,i+' 区可用净功率','kW',25,0,undefined,when));
    if(i<4)fields.push(num('share'+i,i+' 区热负荷占比','%',i===1?50:20,0,100,v=>i<+v.zones));
  }
  function check(ok,msg){if(!ok)throw Error(msg);}
  const fmt=x=>Number(x.toPrecision(7));
  function calc(v){
    for(const f of fields){
      if(f.when&&!f.when(v))continue;
      const x=v[f.k];
      check(f.options?f.options.some(([k])=>k===String(x)):Number.isFinite(x)&&x>=f.min&&(f.max==null||x<=f.max),'请核对「'+f.label+'」');
    }
    check(v.solid<100,'质量固含 100% 时没有挥发负荷，请单独核算基材升温或固化。');
    const area=v.width/1000*v.speed/60, kg=v.wet/1000*(1-v.solid/100), mass=kg*area*3600;
    let sum=0,specific=0,water=0;
    const sources=[];
    for(let i=1;i<=+v.parts;i++){
      const s=liquid(v['s'+i]), p=+v.parts===1?1:v['p'+i];
      check(!sources.includes(s),'同一挥发组分请合并质量份。');
      check(v.tin<=s.bp&&v.tin>-273.15,'请核对进料温度，不能高于 '+s.n+' 的参考沸点。');
      sources.push(s);
      specific+=p*(s.cp*(s.bp-v.tin)+s.hv);
      if(s.id==='water')water+=p;
      sum+=p;
    }
    const energy=kg*specific/sum+v.extra, power=energy*area;
    let taken=0,length=0,available=0;
    const zones=[];
    for(let i=1;i<=+v.zones;i++){
      const share=i===+v.zones?Math.max(0,100-taken):v['share'+i];
      taken+=share;
      check(taken<=100+1e-9,'前面各区热负荷占比之和超过 100%。');
      const kw=v['kw'+i],len=v['len'+i],load=power*share/100;
      length+=len;
      available+=kw;
      zones.push({i,share,kw,load,margin:kw-load,sec:len*60/v.speed,limit:share>0?v.speed*kw/load:null});
    }
    const sec=length*60/v.speed, limits=zones.filter(z=>z.limit!=null).map(z=>[z.i+' 区净功率',z.limit]);
    if(v.target>0)limits.push(['总停留时间',length*60/v.target]);
    const [bottleneck,limit]=limits.sort((a,b)=>a[1]-b[1])[0];
    const rows=[];
    function show(k,x,u='',hi=false){
      check(typeof x==='string'||Number.isFinite(x),'计算超出范围，请检查输入。');
      rows.push({k,v:typeof x==='number'?fmt(x):x,u,hi});
    }
    show('当前线速校核',limit+1e-9<v.speed?'能力不足':'满足已选约束','',true);
    show('先到限制',bottleneck,'',true);
    show('模型线速上限',limit,'m/min',true);
    show('总需热功率',power,'kW',true);
    show('合计净余量',available-power,'kW');
    show('有效停留时间',sec,'s');
    if(v.target)show('停留余量',sec-v.target,'s');
    show('单位面积热耗',energy,'kJ/m²');
    show('理论脱除量',mass,'kg/h');
    show('其中水',mass*(water/sum),'kg/h');
    show('其中有机组分',mass*((sum-water)/sum),'kg/h');
    for(const z of zones){
      show(z.i+' 区需热 · '+fmt(z.share)+'%',z.load,'kW');
      show(z.i+' 区净余量',z.margin,'kW',z.margin<0);
      show(z.i+' 区停留',z.sec,'s');
      if(z.limit!=null)show(z.i+' 区功率限速',z.limit,'m/min');
    }
    return {rows,sources,zones,limit,bottleneck,sec,power,mass,waterMass:mass*water/sum,
      formula:'面积流量 = 涂宽(m) × 线速 ÷ 60。单位面积热耗 = 湿涂量(kg/m²) × 挥发分数 × Σ质量分数ᵢ[cpᵢ × (参考沸点ᵢ − 进料温度) + 汽化热ᵢ] + 基材与干膜升温热耗。分区需热 = 面积流量 × 单位面积热耗 × 占比。各区功率限速 = 线速 × 净功率 ÷ 需热。停留限速 = 60 × 总有效长度 ÷ 最低停留秒数。取各限制最小值。',
      note:'单面连续，挥发分完全脱除。末区承担剩余热负荷，分配比例需按实测校准。各区净功率已扣除散热和排风等损失，余量不能跨区抵消。'+(v.target?'':'未校核最低停留时间。')+(v.extra?'':'未计基材与干膜升温。')+'按单组分参考物性加权，未计相互作用、传质和残留。结果仅供热量筛算，不能判断排风安全、实际干透或允许生产线速。'}
  }
  window.CALCS.push({id:'capacity',name:'干燥能力 · 分区热负荷',sign:'Δ',group:'干燥排风',isNew:true,
    keywords:'干燥能力 烘箱 瓶颈 水分 混合溶剂 分区功率 线速',
    desc:'先核对挥发组分与各区净功率。末区自动分配剩余热负荷。初始值是算例，可从全局参数或混合溶剂带入。',fields,calc});
})();
