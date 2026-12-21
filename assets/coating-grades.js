/* 每个牌号在材料检索和 TDS 比较中共用同一对象。实测区间不自动取中值。 */
(() => {
  'use strict';
  const puRef='https://solutions.covestro.com/-/media/covestro/solution-center/digital-event-space/digital-expo/polyols_aspartics_brochure_a4_en_digital.pdf#page=13';
  const guide=(page)=>'https://www.huntsman.com/docs/Documents/Coatings_and_Construction_Components_%28EU%29.pdf#page='+page;
  function extend(list){
    const d190=window.PUBLIC_MATERIALS.find(p=>p.name.includes('DISPERBYK-190'));
    const dProp=(v,c)=>[v,c,d190.source,d190.url];
    Object.assign(window.MATERIAL_FIELDS,{nv:['不挥发分','%']});
    Object.assign(d190.props,{nv:dProp(40,'厂商未列试验条件，仅用于不挥发分换算'),acid:dProp(10,'供货态'),amine:dProp(1,'供货态')});
    const existing=id=>list.find(p=>p.id===id);
    // 复核既有卡中尚未用于计算的单值。
    Object.assign(existing(5),{rho:1.05});
    Object.assign(existing(6),{rho:+(8.85*.45359237/3.785411784).toFixed(5)});
    existing(6).kv[3][1]+='，折合 '+existing(6).rho+' g/cm³';
    existing(7).solid=41;
    existing(7).limit='固含量按厂商标称 41% 初算，规格为 41 ± 1%。黏度仅列范围。与其他系列的对应关系未核实。';
    for(const [id,mw] of [[18,248.30],[19,84.08]]){
      existing(id).mw=mw;
      existing(id).kv.push(['摩尔质量',mw.toFixed(2)+' g/mol']);
      existing(id).limit+=' 仅用于纯物质的质量与摩尔换算，不从分子量推断固化当量。';
    }
    for(const [id,mw,cas,label,url] of [
      [20,166.17,'11070-44-3','EPA ChemView · 环状酸酐表','https://chemview.epa.gov/chemview/proxy?filename=HC11070443.pdf#page=7'],
      [30,236.34,'2530-83-8','Supelco · 50901','https://www.sigmaaldrich.com/US/en/product/supelco/50901'],
      [31,248.35,'2530-85-0','Supelco · 51822','https://www.sigmaaldrich.com/US/en/product/supelco/51822']
    ]){
      const p=existing(id);
      p.kv.push(['摩尔质量',mw+' g/mol（纯组分 CAS '+cas+'）']);
      p.pureCas=cas;p.mw=mw;p.refs=[[label,url]];p.fieldUrls={mw:url};
      p.limit+=' 摩尔换算仅限纯组分质量，商品需按实际纯度折算。';
    }
    existing(36).rho=.955;
    const ht=existing(23);
    const catalog='https://cdn.agilischemicals.com/wanhua-case/Wanhua-Chemical-Waterborne-Coatings-Brochure.pdf#page=16';
    const tds='https://video.ceultimate.com/100009_2012105017/TDS_WHPCS_0005_WANNATE_HT-100_EN.pdf#page=1';
    ht.refs=[['万华 · 涂料选型手册第 16 页（存档）',catalog],['万华 · PCS_0005 第 8 版（2023-11-27，存档）',tds]];
    ht.fieldUrls={solid:catalog,nco:tds,vis:tds,rho:tds};
    ht.rho=1.16;
    ht.visRange=[1750,3250];
    ht.solid=100;
    ht.ncoRange=[21.7,22.2];
    ht.limit='黏度采用万华第 8 版技术表，与选型手册 2500 ± 750 mPa·s 一致。产品网页单位和公差有差异，NCO 请用批次值。';
    ht.kv.push(['黏度','1750–3250 mPa·s（25 ℃）'],['密度','约 1.16 g/cm³（25 ℃）'],['质量固含','100%（手册）'],['NCO 含量','21.70–22.20%'],['当量','约 193 g/eq'],['色度','≤40 APHA'],['HDI 含量','≤0.2%']);
    existing(23).kv.push(['闪点','228 ℃（方法未列）'],['蒸气压','0.00246 Pa（20 ℃）']);
    Object.assign(existing(8),{solid:50,oh:3.8,dryOH:true});
    Object.assign(existing(22),{nco:21.8,rho:1.16,vis:2500});
    existing(22).kv[1]=['黏度','约 2500 mPa·s（25 ℃）'];
    existing(22).kv.push(['其他黏度','3000 ± 750 mPa·s（23 ℃）'],['密度','约 1.16 g/cm³（20 ℃）']);
    Object.assign(existing(25),{solid:40,feed:true});
    existing(25).kv[0][1]='供货态约 40%，规格 39–41%（1 g，125 ℃，60 min）';
    Object.assign(existing(44),{active:52,nv:45});
    Object.assign(existing(45),{active:100});
    const oldKinds={
      树脂:[1,2,4,5,6,7,8,9,10,11,12,13,14,15,25,36,37,40,41,42],
      固化剂:[16,17,18,19,20,22,23,24,26,47,'eda','deta','teta','mxda','polyamide'],
      助剂:[21,30,31,43,44,45,46,48]
    };
    for(const [kind,ids] of Object.entries(oldKinds))for(const id of ids){
      const p=existing(id);
      p.kind=kind;
      p.alias=({16:'D-230 / D-400',17:'IPDA / IPD',18:'DDS',19:'DICY',20:'MTHPA',21:'2E4MZ',22:'N3300',23:'HT100',24:'M20',26:'TPA100',30:'A187',31:'A174'}[id]||'');
      p.use=({21:'环氧促进剂',30:'环氧硅烷偶联剂',31:'甲基丙烯酰氧基硅烷偶联剂',43:'消泡剂',44:'水性润湿剂',45:'消泡剂',46:'流变增稠剂',47:'氮丙啶交联剂',48:'附着力促进剂',25:'水性聚氨酯分散体'}[id]||p.cat);
      if(p.pureCas)p.alias+=' / '+p.pureCas;
      p.pts=[p.limit];
    }
    function add(kind,cat,grade,mfr,url,use,kv,limit,data={}){
      const id='coat-'+grade.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+(data.series?encodeURIComponent(grade.split(' · ').pop()):'');
      list.push({id,kind,cat,grade,name:grade,mfr,cas:'',type:cat,legacy:grade,alias:grade.replace(/^(ARALDITE|Desmodur|Desmophen|Bayhydrol|Bayhydur|SYNOCURE|Dispercoll) /,''),
        url,source:mfr+' · '+grade+' 公开资料',use,kv,limit,pts:[use,limit],...data});
    }
    const resin=(...v)=>add('树脂',...v),cure=(...v)=>add('固化剂',...v);
    const co='Covestro';
    // 厂商的乳液 Tg 与 Fox 方程所用均聚物 Tg 分开。
    function jon(name,url,use,solid,cond,rho,temp,vis,visCond,ph,tg,mfft){
      const kv=[['不挥发分',solid+'%（'+cond+'）'],['密度',rho+' g/cm³（'+temp+'）'],['黏度',vis+' mPa·s（'+visCond+'）'],
        ['pH',ph],['玻璃化温度',tg+' ℃']];
      if(mfft)kv.push(['最低成膜温度',mfft+' ℃']);
      resin('水性乳液','Joncryl '+name,'BASF',url,use,kv,'不挥发分仅作质量固含近似。乳液 Tg 不带入均聚物计算，最低成膜温度不能代替干燥设定。',{solid,rho,vis:typeof vis==='number'?vis:undefined});
    }
    jon('74-A','https://download.basf.com/p1/8a80824f99704a54019971b1d0dd0581/en/Joncryl_74-A#page=1','柔软成膜丙烯酸乳液，用于水墨、上光油和包装涂层。',48.5,'145 ℃',1.03,'25 ℃',700,'25 ℃','8.2（25 ℃）',-16,'<5');
    jon('89','https://download.basf.com/p1/8a80824f99704a54019971b1d7640591/en/Joncryl_89#page=1','非成膜型丙烯酸乳液，用于上光油的光泽和抗粘连调节。',48,'条件未列',1.05,'温度未列',500,'温度未列','8.3',98,'>80');
    jon('MB 90','https://dispersions-resins.basf.com/dam/jcr%3A8d38e5cb-805a-3c47-875f-c65474b4ac52/basf/www/global/documents/en/newsletter-resins-and-additives/TDS_Joncryl_MB_90.pdf#page=1','非成膜型苯丙乳液，用于水性上光油和柔印、凹印油墨。',44,'条件未列',1.05,'25 ℃',260,'25 ℃，Brookfield','8.3',110,'>85');
    jon('1984','https://download.basf.com/p1/8a80824f99704a54019971b1a4a9051b/en/Joncryl_1984#page=1','硬质自交联丙烯酸乳液，用于工业涂层。',41,'约值，2 g，145 ℃，60 min',1.04,'20 ℃','≤250','25 ℃，Brookfield 2LV，60 rpm，30 s','约 7.8（25 ± 1 ℃）',78);
    resin('聚氨酯','Dispercoll U 54',co,'https://solutions.covestro.com/en/products/dispercoll/dispercoll-u-54_000000000004483103','阴离子水性聚氨酯分散体，用于热活化胶黏剂。',[
      ['固含量','约 50%，规格 49–51%（1 g，125 ℃，60 min）'],['黏度','40–600 mPa·s（23 ℃，LV2，30 rpm）']
    ],'供货态约值只用于初算。黏度区间不能代替工况实测。',{solid:50,feed:true});
    resin('羟基树脂','Bayhydrol A 145',co,'https://solutions.covestro.com/en/products/bayhydrol/bayhydrol-a-145_000000000086520362','水性羟基丙烯酸分散体，含助溶剂。',[
      ['不挥发分','约 45%，规格 43–47%（125 ℃，60 min，1 g）'],['羟基含量','约 3.3%（固体树脂计，计算值）'],['密度','约 1.06 g/cm³（20 ℃）'],
      ['黏度','400–1500 mPa·s（23 ℃，40 s⁻¹）'],['酸值','7–13 mg KOH/g'],['pH','7.2–8.2']
    ],'OH 以干基计。水性体系仅作名义官能团核算，水与异氰酸酯的副反应未计。',{solid:45,rho:1.06,oh:3.3,dryOH:true});
    resin('羟基树脂','SYNOCURE 862 X 60 MY','Arkema','https://coatingresins.arkema.com/assets/arkema/TDS_SYNOCURE%C2%AE%20862%20X%2060%20MY_MDM-18004-00-WW_en_WW.pdf#page=1','二甲苯溶液型羟基丙烯酸树脂，用于工业涂层。',[
      ['固含量','名义 60%（按第 2 页当量折算），规格 57–61%（125 ℃）'],['羟基含量','1.55%（固体树脂计）'],['羟基当量','约 1100 g/eq（干基），约 1833 g/eq（供货态）'],
      ['密度','1 g/cm³（25 ℃）'],['黏度','5500–8000 mPa·s（25 ℃）'],['酸值','5–8 mg KOH/g']
    ],'原表第 2 页区分干基和供货态。以 OH 百分数核算时与厂商取整的当量略有差异。',{solid:60,oh:1.55,dryOH:true,rho:1});
    function polyester(grade,url,solid,dev,oh,tol,rho,vis,spread,acid,eq,cond){
      resin('羟基树脂','Desmophen '+grade,co,url,'溶剂型聚酯多元醇，供双组分聚氨酯涂层选材。',[
        ['不挥发分',solid+' ± '+dev+'%（125 ℃，60 min，'+cond+'）'],['羟基含量',oh+' ± '+tol+'%（供货态，ISO 4629-2）'],
        ['羟基当量','约 '+eq+' g/eq（供货态）'],['密度','约 '+rho+' g/cm³（20 ℃）'],['黏度',vis+' ± '+spread+' mPa·s（23 ℃，ISO 3219）'],['酸值',acid+' mg KOH/g']
      ],'计算采用规格标称值。供货态 OH 已含溶剂影响，无需再乘固含。',{solid,oh,rho,vis,refs:[['Covestro · 供货态 OH 口径',puRef]]});
    }
    polyester('650 MPA','https://solutions.covestro.com/en/products/desmophen/desmophen-650-mpa_000000000000466344',64,2,5.3,.4,1.15,20000,3000,'≤3',320,'1 g 树脂及 1 mL TCP');
    polyester('651 MPA','https://solutions.covestro.com/en/products/desmophen/desmophen-651-mpa_000000000000466557',65,1,5.5,.4,1.11,14500,3500,'≤3',310,'1 g 树脂及 1 mL TCP');
    polyester('670 BA','https://solutions.covestro.com/en/products/desmophen/desmophen-670-ba_000000000000452580',80,1,3.5,.3,1.11,3000,400,'1.8 ± 1',485,'1 g');
    polyester('680 BA','https://solutions.covestro.com/en/products/desmophen/desmophen-680-ba_000000000004036484',70,1,2.2,.5,1.08,3000,500,'16 ± 3',770,'2 g 树脂及 2 mL 甲苯');
    for(const [no,family,lo,hi,vis,index] of [
      [240,'A',180,183,'7000–9000','5.45–5.56'],[250,'A',183,189,'10000–12000','5.30–5.45'],[260,'A',182,192,'12000–16000','5.20–5.49'],
      [281,'F',158,172,'5000–7000','5.80–6.30'],[282,'F',164,172,'3300–4100','5.80–6.10'],[285,'F',164,172,'2000–3000','5.80–6.10']
    ])resin('环氧树脂','ARALDITE GY '+no,'Huntsman',guide(family==='A'?17:19),'双酚 '+family+' 型环氧树脂，用于涂料和胶黏剂选材。',[
      ['环氧当量',lo+'–'+hi+' g/eq'],['环氧指数',index+' eq/kg'],['黏度',vis+' mPa·s（25 ℃）']
    ],'欧洲产品手册规格。仅提示 EEW 范围，批次值须按检验单填写。',{eew:[lo,hi]});
    function amine(grade,label,company,url,type,eq,vis,amineValue){
      cure('环氧固化剂',grade,company,url,type+'，用于环氧体系的当量核算。',[
        ['胺氢当量',eq+' g/eq'],['黏度',vis+' mPa·s（25 ℃）'],['胺值',amineValue+' mg KOH/g']
      ],'以厂商活泼氢当量初算。胺值不可直接当作 AHEW，理论当量比与厂商应用建议可能不同。',{ahew:{[label]:eq}});
    }
    for(const [no,type,eq,vis,av] of [
      ['21','脂肪族多胺',40,'<10','680–720'],['22','脂肪族多胺',34,'<8','810–830'],['42','脂环族多胺',42,'10–20','645–665'],
      ['43-1','脂环族多胺',115,'200–400','260–280'],['46-1','多胺加成物',95,'130–230','310–340'],['46-2 S','脂环族多胺',95,'150–250','295–325']
    ])amine('ARADUR '+no,'AR'+no.replace(' ',''),'Huntsman',guide(14),type,eq,vis,av);
    amine('ANCAMINE 2765','AC2765','Evonik','https://products.evonik.com/assets/em/ea/Ancamine_2765_EMEA_TDS_EN_EN_TDS_PV_52042420_en_GB_EMEA.pdf#page=1','脂肪胺加成物',44,'800–1550','820–980');
    function iso(grade,url,use,nco,spec,rho,vis,visText,data={},other=[]){
      cure('聚氨酯固化剂',grade,co,url,use,[
        ['NCO 含量',spec+'（供货态，ISO 11909）'],['密度','约 '+rho+' g/cm³（20 ℃）'],['黏度',visText+' mPa·s（ISO 3219）'],...other
      ],'按供货态 NCO 标称值估算当量，需用批次检验单复核。不得把非挥发分直接当成 NCO 含量。',{nco,rho,vis,...data});
    }
    iso('Desmodur N 3600','https://solutions.covestro.com/en/products/desmodur/desmodur-n-3600_000000000004454391','低黏度 HDI 三聚体，用于耐候聚氨酯涂层。',23,'23.0 ± 0.5%',1.16,1100,'25 ℃ 约 1100，23 ℃ 为 1200 ± 300',{},[['NCO 当量','约 183 g/eq']]);
    iso('Desmodur N 75 BA','https://solutions.covestro.com/fr/products/desmodur/desmodur-n-75-ba_000000000004132289','乙酸正丁酯型脂肪族聚异氰酸酯。',16.5,'标称 16.5%，规格 16.2–16.8%',1.07,160,'23 ℃ 约 160，规格 110–210',
      {solid:75,refs:[['Covestro · 标称 NCO 及黏度','https://solutions.covestro.com/-/media/covestro/solution-center/brochures/addigy-brochures/polyisocyanates-and-prepolymers.pdf?rev=701c827661e548fd86279444594e5bd2#page=13']]},[['不挥发分','约 75%，规格 74–76%（2.2 g，100 ℃，120 min）']]);
    iso('Bayhydur ultra 2655','https://solutions.covestro.com/en/products/bayhydur/bayhydur-ultra-2655_000000000086606909','水性双组分体系用亲水改性聚异氰酸酯。',20.8,'标称 20.8%，规格 20.3–21.3%',1.16,3500,'23 ℃ 为 3500 ± 1000',
      {refs:[['Covestro · 标称 NCO','https://solutions.covestro.com/-/media/covestro/solution-center/brochures/pdf/cov037-coatings--adhesives-north-america-product-index.pdf?hash=FC98E6CD7521ED09325AA7E242D92BAF&rev=f7f1626e56ec44d38e2966b9223a8daa#page=5']]},[['NCO 当量','约 202 g/eq']]);
    iso('Bayhydur ultra 3100','https://solutions.covestro.com/en/products/bayhydur/bayhydur-ultra-3100_000000000086223791','水性双组分体系用聚异氰酸酯。',17.4,'17.4 ± 0.5%',1.16,2500,'25 ℃ 约 2500，23 ℃ 为 2800 ± 800',{},[['NCO 当量','约 241 g/eq']]);
    function additive(grade,url,use,rho,active,nv,conditions,extra=[]){
      const kv=[['密度',rho+' g/cm³（20 ℃）']];
      if(active)kv.push(['活性物',active+'%（供货态）']);
      if(nv)kv.push(['不挥发分',nv+'%（'+conditions+'）']);
      add('助剂','助剂',grade,'BYK',url,use,[...kv,...extra],
        active?'活性物用于有效成分质量换算，不代表烘后留膜量。':'不挥发分仅对应标明的试验条件。用于估算固含时需核对实际干燥条件。',
        {rho,active,nv,alias:grade.replace(/^(DISPER|RHEO)/,'')});
    }
    additive('BYK-348','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=4125#page=1','水性体系有机硅润湿剂，改善底材润湿。',1.06,100);
    additive('BYK-307','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3280#page=1','有机硅表面助剂，用于润湿、滑爽及防缩孔。',1.03,100);
    additive('BYK-UV 3511','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=55594#page=1','辐射固化上光油用流平和润湿助剂。',1.03,100,null,null,[['折射率','1.435（20 ℃）']]);
    additive('DISPERBYK-161','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=630#page=1','溶剂型润湿分散剂，适用于炭黑和有机颜料。',1.02,null,30,'150 ℃，20 min',[['胺值','11 mg KOH/g'],['闪点','38 ℃（方法未列）']]);
    additive('BYK-077','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3348#page=1','溶剂型涂料用有机硅消泡剂，兼顾流平。',.89,null,52,'150 ℃，10 min',[['闪点','45 ℃（方法未列）']]);
    additive('BYK-1820','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=85225#page=1','水性、溶剂型和辐射固化体系用消泡剂。',.97,null,9,'150 ℃，10 min',[['闪点','45 ℃（方法未列）']]);
    additive('BYK-1616','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=36972#page=1','水性印刷油墨及涂料用有机硅消泡剂。',.99,null,24,'150 ℃，10 min',[['载体','水']]);
    additive('BYK-1724','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3025#page=1','水性涂层、上光油和分散型胶黏剂用消泡剂。',1.01,null,27,'105 ℃，60 min',[['载体','水']]);
    additive('BYK-070','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=2934#page=1','胶黏剂、密封胶用消泡和脱气助剂。',.89,null,9,'150 ℃，10 min',[['闪点','25 ℃（方法未列）']]);
    additive('RHEOBYK-420','https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=6200#page=1','水性体系用改性脲流变剂，防流挂和沉降。',1.12,52,null,null,[['载体','NMP'],['闪点','95 ℃（方法未列）']]);
    additive('RHEOBYK-411','https://www.byk.com/zh/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=6177#page=1','低极性溶剂型体系用触变、防沉和防流挂助剂。',1.05,25,null,null,[['载体','NMP'],['闪点','91 ℃（方法未列）']]);
    additive('RHEOBYK-425 TF','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=79778#page=1','水性体系用无有机锡流变助剂，调节罐内黏度。',1.04,50,null,null,[['载体','聚丙二醇'],['折射率','1.46（20 ℃）'],['闪点','>100 ℃（方法未列）']]);
    window.extendSpecialties(list,add);
    window.extendFunctionalMaterials(list,add);
    window.extendUV(list,add);
    window.extendWaterborne(list,add);
    for(const p of list.filter(p=>p.kind)){
      p.tags=[p.water,p.water&&p.use.includes('PUD')?'PUD 聚氨酯':null,p.dryNo?'OH 羟值':null,p.ahew?'AHEW 胺氢当量':null,p.eew?'EEW 环氧当量':null,p.nco||p.ncoRange?'NCO 异氰酸酯 PU':null,p.oh?'多元醇 OH 羟基树脂 PU':null,p.active?'有效成分':null,
        p.grade.startsWith('Dispercoll')?'PUD 聚氨酯':null, [22,23,26].includes(p.id)||p.cat==='聚氨酯固化剂'?'HDI':null,p.cat==='水性乳液'?'水性树脂':null].filter(Boolean).join(' ');
    }
  }
  window.extendCoatingGrades=extend;
})();
