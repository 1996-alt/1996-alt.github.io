/* 仅做公开物性和当量核算。各工具均使用输入值，不含生产配方。 */
(() => {
  'use strict';
  const field=(k,label,unit,def,max,when)=>({k,label,unit,def,min:0,max,when});
  const sel=(k,label,options)=>({k,label,type:'select',options,def:options[0][0]});
  const row=(k,x,u,hi=false)=>{
    if(!Number.isFinite(x))throw new Error('结果超出可计算范围，请检查输入单位。');
    return {k,v:Number(x.toPrecision(7)),u,hi};
  };
  function checked(c,v){
    for(const f of c.fields){
      if(f.when&&!f.when(v))continue;
      const x=v[f.k];
      if(f.type==='select'){
        if(!f.options.some(([key])=>key===x))throw new Error('请选择'+f.label);
      }else if(f.min<0){
        if(!Number.isFinite(x)||x<=f.min)throw new Error('请核对'+f.label+'，应高于绝对零度。');
      }else if(!Number.isFinite(x)||(f.zero?x<0:x<=0)||(f.max!=null&&x>f.max)){
        throw new Error(f.label+(f.zero?'须为非负数':'须大于 0')+(f.max==null?'':'，且不超过 '+f.max)+'。');
      }
    }
  }
  const pu={
    id:'pu',group:'化学品',sign:'OH',name:'聚氨酯当量 · NCO / OH',
    keywords:'聚酯多元醇 羟基树脂 异氰酸酯 PU 双组分 固化剂 羟值 配比',
    desc:'从材料库分别带入树脂和固化剂。初始数字仅为算例，按干基标注的 OH 才需要乘树脂固含。',
    refs:[['Arkema · 当量与干基换算','https://coatingresins.arkema.com/assets/arkema/TDS_SYNOCURE%C2%AE%20862%20X%2060%20MY_MDM-18004-00-WW_en_WW.pdf#page=2'],['POLYMEG · 羟值换算','https://www.dollmar.com/wp-content/uploads/2022/09/Brochure-Polymeg.pdf#page=23']],
    fields:[
      sel('basis','羟基数据口径',[['wet','供货态 OH 质量百分数'],['dry','固体树脂 OH 质量百分数'],['wetNo','供货态羟值'],['dryNo','固体树脂羟值']]),
      field('oh','羟基含量 OH','wt%',1.7,100,v=>['wet','dry'].includes(v.basis)),
      field('ohNo','羟值','mg KOH/g',56.1,3300,v=>v.basis.endsWith('No')),
      field('solids','树脂供货态质量固含','%',50,100,v=>v.basis.startsWith('dry')),
      field('nco','固化剂供货态 NCO','wt%',21,100),
      field('ratio','当量比 NCO / OH（1 表示等当量）','倍',1),
      field('mass','树脂供货液质量','kg',1)
    ],
    calc(v){
      checked(pu,v);
      const fraction=v.basis.startsWith('dry')?v.solids/100:1;
      const eqOH=(v.basis.endsWith('No')?56100/v.ohNo:1700/v.oh)/fraction;
      const eqNCO=4200/v.nco;
      const ratio=v.ratio*eqNCO/eqOH,hard=v.mass*ratio;
      return {
        rows:[row('固化剂理论质量',hard,'kg',true),row('每 100 份供货树脂的固化剂',100*ratio,'质量份',true),row('两组分总质量',v.mass+hard,'kg'),
          row('供货态 OH',1700/eqOH,'wt%'),row('供货态羟基当量',eqOH,'g/eq'),row('供货态 NCO 当量',eqNCO,'g/eq')],
        formula:'羟基当量 = (1700 / OH% 或 56100 / 羟值) ÷ 基准系数。按固体计时系数为固含分数，按供货态计时为 1。NCO 当量 = 4200 / NCO%。固化剂质量 = 树脂供货质量 × NCO 当量 ÷ 羟基当量 × 当量比。',
        note:'仅核算指定 OH 与游离 NCO 的理论当量。未计水分、其他活泼氢及副反应，不适用于封闭型异氰酸酯。水性体系只供名义当量比较。选项不代表相容性或实际用量建议。'
      };
    }
  };
  const component={
    id:'component',group:'化学品',sign:'%',name:'助剂换算 · 有效成分与不挥发分',
    keywords:'活性物 有效含量 原液 质量固含 固形物 含量折算 助剂用量',
    desc:'按供货质量计算指定成分的质量，也可由目标成分质量反算。选用厂商明确给出的含量口径。',
    fields:[
      sel('basis','质量分数口径',[['active','有效成分'],['nv','不挥发分'],['solid','质量固含']]),
      sel('direction','换算方向',[['forward','由供货质量计算'],['reverse','由目标成分质量反算']]),
      field('pct','对应含量','wt%',50,100),
      field('feed','供货质量','kg',1,undefined,v=>v.direction==='forward'),
      field('need','目标成分质量','kg',.5,undefined,v=>v.direction==='reverse')
    ],
    calc(v){
      checked(component,v);
      const f=v.pct/100,feed=v.direction==='forward'?v.feed:v.need/f;
      const label={active:'有效成分',nv:'不挥发分',solid:'固体'}[v.basis];
      return {rows:[row('供货质量',feed,'kg',v.direction==='reverse'),row(label+'质量',feed*f,'kg',v.direction==='forward'),row(label+'质量折算',feed*f*1000,'g')],
        formula:'指定成分质量 = 供货质量 × 含量 ÷ 100。反算时用目标质量除以该质量分数。',
        note:'有效成分、指定条件下的不挥发分与实际干膜留存量可能不同。余量不能据此归为 VOC。切换口径需重新核对含量，未设置添加比例。'};
    }
  };
  const bounds={
    id:'bounds',group:'化学品',sign:'±',name:'规格区间换算 · 上下限',
    keywords:'黏度 粘度 密度 软化点 氮丙啶 当量 区间 换算',
    desc:'从材料库带入规格上下限，按所选单位换算。质量换体积、含量换当量时，上限和下限的对应关系颠倒。',
    fields:[
      sel('basis','输入指标和单位',[['vis','动力黏度 · mPa·s 或 cP'],['rho','密度 · g/cm³'],['group','官能团含量 · meq/g'],['soft','树脂软化点 · ℃'],['melt','熔程 · ℃'],['oxide','氧化物质量分数 · %'],['fraction','质量固含 · %']]),
      field('low','下限','见指标',100),field('high','上限','见指标',300),
      field('mass','物料质量','kg',1,undefined,v=>['rho','oxide','fraction'].includes(v.basis))
    ],
    calc(v){
      checked(bounds,v);
      const {basis,low:a,high:b,mass:m}=v;
      if(a>b)throw new Error('下限不能超过上限。');
      const rows=[];
      function pair(label,l,h,u){rows.push(row(label+'下限',l,u,true),row(label+'上限',h,u,true));}
      if(basis==='vis'){pair('动力黏度',a/1000,b/1000,'Pa·s');pair('黏度',a/100,b/100,'P');}
      if(basis==='rho')pair('体积',m/b,m/a,'L');
      if(basis==='group')pair('官能团当量',1000/b,1000/a,'g/eq');
      if(basis==='fraction'){
        if(b>100)throw new Error('质量固含不能超过 100%。');
        pair('固体质量',m*a/100,m*b/100,'kg');
      }
      if(basis==='oxide'){
        if(b>100)throw new Error('氧化物质量分数不能超过 100%。');
        pair('氧化物质量',m*a/100,m*b/100,'kg');
      }
      if(basis==='soft'||basis==='melt'){pair(basis==='soft'?'软化点':'熔程',a*1.8+32,b*1.8+32,'℉');pair('绝对温度',a+273.15,b+273.15,'K');}
      return {rows,formula:{vis:'1 Pa·s = 1000 mPa·s = 1000 cP = 10 P',rho:'体积（L）= 质量（kg）÷ 密度（g/cm³）',group:'当量（g/eq）= 1000 ÷ 含量（meq/g）',fraction:'固体质量 = 商品质量 × 质量固含 ÷ 100',oxide:'氧化物质量 = 样品质量 × 氧化物质量分数',melt:'℉ = ℃ × 1.8 + 32，K = ℃ + 273.15',soft:'℉ = ℃ × 1.8 + 32，K = ℃ + 273.15'}[basis],
        note:'仅换算给定条件下的区间。切换指标后请重新选择材料或输入上下限。官能团当量不能直接作为胺氢当量，软化点不能用作加工温度。'};
    }
  };
  const pvc={
    id:'pvc',group:'化学品',sign:'PVC',name:'颜填料体积浓度 · PVC',
    keywords:'颜料 颜基比 填料 干膜 PVC 颗粒体积',
    desc:'按干膜中颜填料与成膜物的体积估算。使用干基质量及颗粒密度，粘结料按干膜密度计算。初始数字仅为算例。',
    refs:[['Evonik · 颜料体积浓度定义','https://products.evonik.com/assets/69/44/Technical_background_Hydrophobing_agents_EN_196944.pdf#page=7']],
    fields:[sel('rows','颜填料种数',[['1','一种'],['2','两种']]),
      field('mass1','颜填料 1 干重','kg',1),field('rho1','颜填料 1 颗粒密度','g/cm³',2.5),
      field('mass2','颜填料 2 干重','kg',1,null,v=>v.rows==='2'),field('rho2','颜填料 2 颗粒密度','g/cm³',4,null,v=>v.rows==='2'),
      field('binder','粘结料干重','kg',2),field('dryRho','干粘结料密度','g/cm³',1.1)],
    calc(v){
      checked(pvc,v);
      const a=v.mass1/v.rho1,b=v.rows==='2'?v.mass2/v.rho2:0,resin=v.binder/v.dryRho,total=a+b+resin;
      return {rows:[row('颜填料体积浓度',100*(a+b)/total,'%',true),row('颜填料体积',a+b,'L'),row('粘结料体积',resin,'L'),row('理论干膜总体积',total,'L')],
        formula:'PVC = 100% × Σ(颜填料干重 ÷ 颗粒密度) ÷ (颜填料体积 + 干粘结料体积)',
        note:'假设体积可加，不计颗粒间孔隙与收缩。不得填入松装、振实或压实密度。此结果不能用于判断临界颜料体积浓度。'};
    }
  };
  const tack={
    id:'tack',group:'化学品',sign:'phr',name:'增粘树脂干基换算 · 质量份',
    keywords:'压敏胶 增黏树脂 质量份 干基 phr 胶量 袋数',
    desc:'以基础聚合物干重为 100 份，正反算增粘树脂干重和质量份。默认数字仅供验算，实际配比由用户提供。',
    fields:[sel('mode','计算方向',[['mass','树脂干重 → 质量份'],['phr','质量份 → 树脂干重']]),
      field('base','基础胶供货质量','kg',10),field('basePct','基础聚合物质量分数','%',50,100),
      field('mass','增粘树脂干重','kg',1,undefined,v=>v.mode==='mass'),field('phr','每百份干聚合物用量','phr',20,undefined,v=>v.mode==='phr'),
      sel('pkg','折算包装',[['off','不折算'],['bag','按包装质量折算']]),
      field('pack','每袋净重','kg',20,null,v=>v.pkg==='bag'),field('pct','袋装树脂实测固含','%',100,100,v=>v.pkg==='bag')],
    calc(v){
      checked(tack,v);
      const base=v.base*v.basePct/100,mass=v.mode==='mass'?v.mass:base*v.phr/100;
      const rows=[row('基础聚合物干重',base,'kg'),row('增粘树脂干重',mass,'kg',v.mode==='phr'),row('增粘树脂质量份',100*mass/base,'phr',v.mode==='mass'),row('两者干基中增粘树脂占比',100*mass/(base+mass),'%')];
      if(v.pkg==='bag')rows.push(row('树脂供货质量',100*mass/v.pct,'kg'),row('折合袋数',100*mass/v.pct/v.pack,'袋'));
      return {rows,formula:'质量份 = 100 × 树脂干重 ÷ 基础聚合物干重。折合袋数 = 树脂干重 ÷ 袋装固含分数 ÷ 每袋净重。',
        note:'若基础胶含其他不挥发组分，需扣除后再填聚合物质量分数。包装质量与实测固含需分别核实。'};
    }
  };
  const absorption={
    id:'oil',group:'化学品',sign:'OAN',name:'吸油量换算 · 颜料与填料',
    keywords:'颜料 炭黑 填料 吸油值 试验用油 OAN',
    desc:'按干粉样品质量等比例换算试验吸油量。单值时上下限填相同数字。质量和体积口径分别计算。',
    refs:[['ISO 787-5 · 颜填料吸油量定义','https://www.iso.org/obp/ui?_escaped_fragment_=iso%3Astd%3Aiso%3A787%3A-5%3Aed-2%3Av1%3Aen'],['Orion · 炭黑 OAN 单位及方法','https://orioncarbons.com/wp-content/uploads/2023/04/16_03_23_td_0112_farbrusstabelle_emea_web_1.pdf#page=4']],
    fields:[sel('basis','原表口径',[['mass','质量 · g/100 g'],['vol','体积 · mL/100 g']]),
      field('low','吸油值下限','见口径',20),field('high','吸油值上限','见口径',20),field('mass','干粉样品质量','g',50)],
    calc(v){
      checked(absorption,v);
      if(v.low>v.high)throw new Error('吸油值下限不能大于上限。');
      const unit=v.basis==='vol'?'mL':'g';
      const rows=v.low===v.high?[row('试验吸油量',v.mass*v.low/100,unit,true)]:
        [row('试验吸油量下限',v.mass*v.low/100,unit,true),row('试验吸油量上限',v.mass*v.high/100,unit,true)];
      return {rows,formula:'试验吸油量 = 干粉质量（g）× 每 100 g 的吸油值 ÷ 100',
        note:'仅在原试验口径下成立。不同试验用油与方法之间不可直接比较。此数值不代表树脂、溶剂或分散剂的实际用量。'};
    }
  };
  const acidity={
    id:'acid',group:'化学品',sign:'AV',name:'酸值换算 · KOH 当量',
    keywords:'树脂 酸值 酸价 mg KOH/g 酸当量',
    desc:'按标注酸值的同一质量基准折算等效 KOH 质量。若酸值按干基报告，只输入样品的干基质量。',
    refs:[['Metrohm · 酸值与质量基准','https://www.metrohm.com/en/applications/application-notes/aa-t-001-100/an-t-164.html']],
    fields:[{...field('av','酸值','mg KOH/g',10),zero:true},field('mass','对应样品质量','g',100)],
    calc(v){
      checked(acidity,v);
      const mg=v.av*v.mass;
      return {rows:[row('等效 KOH 质量',mg,'mg',true),row('等效 KOH 质量折算',mg/1000,'g')],
        formula:'等效 KOH 质量（mg）= 酸值（mg KOH/g）× 同基准样品质量（g）',
        note:'按输入值折算，仅用于酸值对照。报告零值受检测限影响，不能据此确定实际中和剂用量。'};
    }
  };
  const batch={
    id:'batch',group:'化学品',sign:'NV',name:'批次物性换算 · 固含与密度',
    keywords:'压敏胶 质量固含 不挥发分 实测 批次 湿重 干重 粘度 黏度',
    desc:'净重均须扣除容器。液体按同份样品称量，固态树脂使用同温度下已测的实体体积。初始数字仅为算例。',
    refs:[['ISO 3251 · 不挥发分','https://www.iso.org/standard/73848.html'],['ISO 2555 · 表观黏度','https://www.iso.org/standard/70023.html'],['ISO 1183-1 · 非泡沫塑料密度方法','https://www.iso.org/standard/85977.html']],
    fields:[sel('sample','样品与项目',[['liquid','原液 · 不挥发分与密度'],['resin','固态树脂 · 实体密度']]),
      field('wet','初始净重','g',100,undefined,v=>v.sample==='liquid'),field('dry','干燥后净重','g',40,undefined,v=>v.sample==='liquid'),
      field('vol','初始体积','mL',100,undefined,v=>v.sample==='liquid'),
      {...sel('mode','补充实测动力黏度',[['off','未测'],['on','已测，换算单位']]),when:v=>v.sample==='liquid'},
      field('vis','动力黏度','mPa·s','',undefined,v=>v.sample==='liquid'&&v.mode==='on'),
      field('net','树脂净重','g',10,undefined,v=>v.sample==='resin'),
      field('volume','实测实体体积（排除粒间空隙）','cm³',10,undefined,v=>v.sample==='resin'),
      {k:'temperature',label:'体积测量温度',unit:'℃',def:25,min:-273.15,when:v=>v.sample==='resin'}],
    calc(v){
      checked(batch,v);
      if(v.sample==='resin'){
        const rho=v.net/v.volume;
        return {rows:[row('实体密度',rho,'g/cm³',true),row('测量温度',v.temperature,'℃')],measured:{rho,temp:v.temperature},
          formula:'树脂实体密度 = 树脂净重 ÷ 实体体积。',
          note:'不适用颗粒堆积体积、包装容积或溶液体积。结果属于当前样品，不能代表厂家规格。'};
      }
      if(v.dry>v.wet)throw new Error('干燥后净重超过初始净重，请核对称量及试验适用性。');
      const solid=v.dry/v.wet*100,rho=v.wet/v.vol;
      const rows=[row('不挥发分',solid,'%',true),row('样品密度',rho,'g/cm³',true)];
      if(v.mode==='on')rows.push(row('动力黏度',v.vis/1000,'Pa·s'));
      return {rows,batch:{solid,rho},formula:'不挥发分 = 干燥后净重 ÷ 初始净重 × 100%。密度 = 初始净重 ÷ 初始体积。',
        note:'请核实温度、干燥终点与试验方法。仅当不挥发分可近似实际质量固含时才带入。湿液密度不能作为干膜密度。实测数据仅用于当前页面。'};
    }
  };
  const uvlight={
    id:'uvlight',group:'化学品',sign:'UV',name:'UV 光子能量 · 曝光剂量与线速',
    keywords:'紫外 辐照度 光引发剂 波长 能量密度 固化 LED 光谱',
    desc:'材料吸收峰只用于单光子能量换算。计算曝光时，请填写工件表面同一波段的平均辐照度，不能用灯的电功率或峰值替代。',
    refs:[['NIST · 光子能量换算','https://physics.nist.gov/cuu/pdf/factors_2022.pdf#page=2'],['Dymax · 辐照度与剂量','https://dymax.com/content/download/7766/file/3a0bd9a80b46b6b5512bd4b5c7278c8a.pdf#page=21']],
    fields:[sel('mode','计算项目',[['peak','波长 → 单光子能量'],['exposure','线速 → 入射剂量'],['reverse','目标入射剂量 → 线速']]),
      field('nm','真空波长','nm',365,undefined,v=>v.mode==='peak'),
      field('irr','平均辐照度','mW/cm²',100,undefined,v=>v.mode!=='peak'),
      field('lengthMM','沿走带方向有效照射长度','mm',100,undefined,v=>v.mode!=='peak'),
      field('speed','线速','m/min',12,undefined,v=>v.mode==='exposure'),
      field('dose','目标入射剂量','mJ/cm²',50,undefined,v=>v.mode==='reverse')],
    calc(v){
      checked(uvlight,v);
      if(v.mode==='peak'){
        const ev=1239.841984/v.nm;
        return {rows:[row('单光子能量',ev,'eV',true),row('每摩尔光子能量',ev*96.48533212,'kJ/mol')],
          formula:'E = hc / λ，波长以 nm 计时 E ≈ 1239.842 / λ eV。',
          note:'吸收峰不能直接确定光源匹配度或固化深度。请另核对光源发射谱、材料吸收谱及膜厚。'};
      }
      const forward=v.mode==='exposure';
      const t=forward?0.06*v.lengthMM/v.speed:v.dose/v.irr;
      return {rows:[forward?row('入射剂量',t*v.irr,'mJ/cm²',true):row('对应线速',0.06*v.lengthMM/t,'m/min',true),row('照射时长',t,'s')],
        formula:'照射时长（s）= 0.06 × 长度（mm）÷ 线速（m/min）。剂量 = 平均辐照度 × 时长。',
        note:'仅适用于匀速单次通过。结果为表面入射量，未扣反射和透射，不能据此判定已固化。'};
    }
  };
  const uveq={
    id:'uveq',group:'化学品',sign:'C=C',name:'UV 双键当量 · 活性稀释剂',
    keywords:'光固化 官能度 分子量 丙烯酸酯 单体 双键浓度',
    desc:'按同一牌号的标称摩尔质量与每分子可聚合双键数估算。输入该组分净质量，排除溶剂及其他组分。',
    fields:[field('mw','标称摩尔质量','g/mol',226),field('func','双键官能度','个/分子',2),field('mass','组分净质量','g',100)],
    calc(v){
      checked(uveq,v);
      const eq=v.mw/v.func;
      return {rows:[row('标称双键当量',eq,'g/eq',true),row('双键物质的量',v.mass/eq,'mol',true),row('单位质量双键量',1000/eq,'mmol/g')],
        formula:'双键当量 = 标称摩尔质量 ÷ 双键官能度。双键物质的量 = 净质量 ÷ 双键当量。',
        note:'只统计名义可聚合双键。商品可能含同系物或杂质，结果不能代替实测双键值、转化率或交联密度。'};
    }
  };
  const uvblend={
    id:'uvblend',group:'化学品',sign:'wt',name:'UV 预混拆分 · 已含组分与余量',
    keywords:'光引发剂 复配 UV树脂 预稀释 活性稀释剂 质量分数',
    desc:'按供货态商品中已含组分的质量百分比拆分。若原表只标百分比，请先核实按质量计。示例数字仅用于演算。',
    fields:[sel('mode','已知质量',[['total','商品总质量'],['part','其中指定组分质量']]),
      field('pct','指定组分质量分数','wt%',20,100),field('mass','已知质量','g',100)],
    calc(v){
      checked(uvblend,v);
      const forward=v.mode==='total',total=forward?v.mass:v.mass*100/v.pct,part=forward?v.mass*(v.pct/100):v.mass;
      return {rows:[row('商品总质量',total,'g',!forward),row('其中指定组分',part,'g',forward),row('其余组分合计',total*(1-v.pct/100),'g')],
        formula:'指定组分质量 = 商品总质量 × 质量分数。其余组分合计 = 商品总质量 − 指定组分质量。',
        note:'组分已包含在商品内，不要重复计入。余量未必全是纯树脂，预混比例不能用作固含、挥发分或推荐添加比例。'};
    }
  };
  const wetting={
    id:'wetting',group:'化学品',sign:'θ',name:'润湿与黏附功 · 接触角',
    keywords:'表面张力 润湿 附着力 黏附功 粘附功 杨杜普雷 Young Dupré',
    desc:'使用同温度下同一液体在目标基材上的平衡接触角。带入供货态液体后需另填接触角，不能套用混合配方测值。',
    refs:[['Biolin Scientific · Young–Dupré 方程','https://www.biolinscientific.com/blog/work-of-adhesion-what-is-it-and-how-to-measure-it']],
    fields:[field('gamma','液气表面张力','mN/m',35),{...field('theta','平衡接触角（液相侧）','°',60,180),zero:true}],
    calc(v){
      checked(wetting,v);
      const w=v.gamma*(1+Math.cos(v.theta*Math.PI/180));
      return {rows:[row('理想黏附功',w,'mJ/m²',true)],
        formula:'Young–Dupré 方程 W = γ × (1 + cos θ)，角度按度输入。1 mN/m = 1 mJ/m²。',
        note:'适用于平滑、均匀、无反应的理想表面与平衡液滴。0° 为边界值，完全铺展不能据此确定实际黏附功。结果不能代替剥离强度。'};
    }
  };
  const watercoat={
    id:'watercoat',group:'化学品',sign:'%w',name:'水性涂布量 · 固含上下限',
    keywords:'乳液 压敏胶 水性树脂 涂布量 干重 湿重 干胶量 湿胶量 固含波动 不挥发分',
    desc:'根据固含波动估算干、湿涂布量区间和单位时间用量。只有标称值时上下限相同。默认工况仅为算例。',
    fields:[
      sel('mode','已知条件',[['dry','目标干涂量 → 所需湿涂量'],['wet','实际湿涂量 → 预计干涂量']]),
      field('low','质量固含下限','%',49,100),field('high','质量固含上限','%',51,100),
      field('dry','目标干涂量','g/m²',20,undefined,v=>v.mode==='dry'),
      field('wet','实际湿涂量','g/m²',40,undefined,v=>v.mode==='wet'),
      field('width','有效涂宽','mm',1200),field('speed','线速','m/min',25)],
    calc(v){
      checked(watercoat,v);
      if(v.high<v.low)throw new Error('固含下限不能超过上限。');
      const a=v.low/100,b=v.high/100,area=v.width/1000*v.speed;
      const rev=v.mode==='dry',wet=rev?[v.dry/b,v.dry/a]:[v.wet,v.wet],dry=rev?[v.dry,v.dry]:[v.wet*a,v.wet*b];
      const loss=rev?wet.map(x=>x-v.dry):[v.wet-dry[1],v.wet-dry[0]];
      const rows=[];
      function pair(label,[l,h],unit,hi=false){
        if(l===h)rows.push(row(label,l,unit,hi));
        else rows.push(row(label+'下限',l,unit,hi),row(label+'上限',h,unit,hi));
      }
      pair(rev?'湿涂量':'干涂量',rev?wet:dry,'g/m²',true);
      pair('湿液净用量',wet.map(x=>x*area/1000),'kg/min');
      pair('理论脱除量',loss.map(x=>x*area*60/1000),'kg/h');
      return {rows,formula:'干涂量 = 湿涂量 × 质量固含分数。给定干涂量时，固含越高，所需湿涂量越低。每分钟面积 = 有效涂宽（m）× 线速。',
        note:'按单面连续无损失计算。要求固体全部留膜，挥发分全部脱除。脱除量包括水和其他挥发物，不能当作 VOC 或纯水蒸发量。'};
    }
  };
  const mfft={
    id:'mfft',group:'化学品',sign:'ΔT',name:'最低成膜温度 · 温差核对',
    keywords:'水性树脂 MFFT 乳液 成膜窗口 温度 基材',
    desc:'将成膜阶段实测的最低湿膜温度与同一分散体的最低成膜温度对照。不要填写烘箱空气设定温度。',
    refs:[['ISO 2115 · 聚合物分散体最低成膜温度','https://www.iso.org/standard/6910.html']],
    fields:[['low','最低成膜温度下限',19],['high','最低成膜温度上限',21],['actual','实测最低湿膜温度',25]]
      .map(([k,label,def])=>({k,label,def,unit:'℃',min:-273.15})),
    calc(v){
      checked(mfft,v);
      if(v.high<v.low)throw new Error('最低成膜温度下限不能超过上限。');
      const lo=v.actual-v.high,hi=v.actual-v.low;
      return {rows:lo===hi?[row('成膜温差',lo,'℃',true)]:[row('成膜温差下限',lo,'℃',true),row('成膜温差上限',hi,'℃',true)],
        formula:'成膜温差 = 实测最低湿膜温度 − MFFT。温差下限对应最高 MFFT。',
        note:(hi<0?'低于所列成膜温度范围。':lo<=0?'处在或接触成膜温度范围。':'高于所列成膜温度范围。')+
          '只比较温度，不能据此判定成膜合格。加入助剂或混合乳液后应核对成品 MFFT。'};
    }
  };
  window.CALCS.push(pu,component,bounds,pvc,tack,absorption,acidity,batch,uvlight,uveq,uvblend,wetting,watercoat,mfft);
})();
