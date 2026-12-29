/* 公开商品卡。专利样品、系列选型值和牌号数据分别标识。 */
window.extendFunctionalMaterials=function(list,add){
  'use strict';
  const old=id=>list.find(p=>p.id===id);
  // 原钛白粉保留填料入口，同时纳入颜料筛选；不复制记录。
  for(const p of list)if(p.id===52||p.grade?.startsWith('Ti-Pure '))p.pigment=true;
  const ys=old(41),eter=old(4);
  ys.refs.push(['WO2019031227A1 · 样品酸值 0','https://patents.google.com/patent/WO2019031227A1/en'],['JP4325951B2 · 样品酸值 2','https://patents.google.com/patent/JP4325951B2/en']);
  ys.kv.push(['酸值（专利样品）','0 mg KOH/g（WO2019031227A1）和 2 mg KOH/g（JP4325951B2）'],['树脂密度','厂家目录未给实体密度。需注明温度和质量对应的实体体积']);
  ys.limit='两份专利的样品酸值不同，不能视为厂家规格或连续区间。酸值和密度请手填批次实测值。密度须用注明温度的树脂实体密度，不能用颗粒堆积密度或溶解度参数。适用体系为 TO 系列资料。';
  ys.manualAcid=true;
  eter.refs.push(['长兴材料 · 日文目录','https://www.eternal-group.com/JP/ProductPage?AttributeID=ATT2023060700046&CategoryID=PC2023060200001'],['长兴材料 · 繁体目录','https://www.eternal-group.com/ProductPage?AttributeID=ATT2023060700046&CategoryID=PC2023060200001']);
  eter.limit='长兴各语种产品目录均未列 7085 固含、密度及黏度。请按批次实测，记录固含测试条件、密度温度及黏度的温度、转子和转速，勿沿用 7055 或 70256T 数据。';
  eter.kv.push(['固含 / 密度 / 黏度','厂家目录仅列 PVC 胶带应用与可移性，三项待批次实测']);
  for(const p of [ys,eter])p.pts=[p.limit];
  for(const [grade,acid] of [['Foral 85-E',7],['FORAL 105-E',14],['Pentalyn H-E',15],['STAYBELITE Ester 10-E',8]])
    list.find(p=>p.grade===grade).acid=acid;
  for(const [id,oil] of [[49,19],[52,18],[53,31]])old(id).oil=[oil,oil];
  for(const [name,oil] of [['SpaceRite S-11',28],['SILLITIN V 85',45],['SILLITIN Z 86',55],['Silfit Z 91',55]])
    list.find(p=>p.grade===name).oil=[oil,oil];
  const additive=(grade,mfr,url,use,kv,data,limit)=>add('助剂','功能性助剂',grade,mfr,url,use,kv,
    limit||'典型数据只适用于所列商品。有效成分、不挥发分和固含量需按各自口径使用。',{
      ...data,...(mfr==='BYK'?{refs:[['BYK · 产品页与技术资料','https://www.byk.com/en/products/additive-guide/'+grade.toLowerCase().replaceAll(' ','-')]]}:{})
    });
  const density=rho=>['密度',rho+' g/cm³（20 ℃）'];
  for(const [code,url,use,vis,low,high] of [
    ['5151','https://download.basf.com/p1/8a80832f9e97424a019ead7d30950138/en/Tinuvin_5151#page=1','苯并三唑紫外线吸收剂与受阻胺复配光稳定剂',2800,1.08,1.12],
    ['384-2','https://download.basf.com/p1/8a80824f99704a54019971b239c3066f/en/Tinuvin_384-2#page=1','苯并三唑紫外线吸收剂 UVA',3000,1.05,1.09],
    ['400','https://download.basf.com/p1/8a8084939e974562019ead6f49f40093/en/Tinuvin_400#page=1','三嗪紫外线吸收剂 UVA',7400,1.04,1.06],
    ['123','https://download.basf.com/p1/8a808146997049ef019971bfadfe0535/en/Tinuvin_123_Technical_Data_Sheet_North_America_English.pdf?view=#page=1','受阻胺光稳定剂 HALS',6300,.96,1.00],
    ['1130','https://download.basf.com/p1/8a8082d576243e27017632ec87521eb2/en/30080322_TDS_Technical_Data_Sheet_English.pdf?view=#page=1','苯并三唑紫外线吸收剂 UVA',8300,1.15,1.19]
  ]){
    const kv=[['密度',low.toFixed(2)+'–'+high.toFixed(2)+' g/cm³（20 ℃，DIN 51757）'],
      ['动力黏度','约 '+vis+' mPa·s（20 ℃，DIN 53018/53019）'],['功能',use]];
    if(code==='400')kv.push(['有效成分','85%（丙二醇甲醚溶液）']);
    if(code==='384-2')kv.push(['溶剂','含 5% 丙二醇甲醚醋酸酯']);
    additive('Tinuvin '+code,'BASF',url,use,kv,{vis,rhoRange:[low,high],...(code==='400'?{active:85}:{})},
      '按本表所列版本的典型数据换算。密度区间仅用于体积估算。'+(code==='123'?'采用 2024 年 10 月表，旧表黏度不同，须核实供货版本。':''));
  }
  for(const [code,url,use,active,solid,rho,vis,cond] of [
    ['123-DW ECO','https://download.basf.com/p1/8a808273805016450180bdbf10f155d3/en/Tinuvin%C2%AE_123-DW_ECO_Technical_Data_Sheet_English.pdf?view=#page=1','水性受阻胺光稳定剂 HALS',30,54,1.02,41,'20 ℃，DIN 53019'],
    ['477-DW ECO','https://download.basf.com/p1/8a80824f99704a54019971b23d1a0677/en/Tinuvin_477-DW_ECO#page=1','水性三嗪紫外线吸收剂 UVA',20,40,1.0558,6.957,'20 ℃，100 s⁻¹，DIN 53019'],
    ['477-DW (N)','https://download.basf.com/p1/8a8082d576243e27017632f07e811ec1/en/30661158_TDS#page=1','水性三嗪紫外线吸收剂 UVA',20,40,1.05,50,'25 ℃']
  ])additive('Tinuvin '+code,'BASF',url,use,[['有效成分','约 '+active+'%'],['固含量','约 '+solid+'%'],density(rho),['动力黏度','约 '+vis+' mPa·s（'+cond+'）'],['pH','6–9.5']],{solid,active,rho,vis});
  additive('Tinuvin 5070','BASF','https://download.basf.com/p1/8a80824f99704a54019971b23fcb067d/en/Tinuvin_5070#page=1','紫外线吸收剂和受阻胺复配光稳定剂 HALS',
    [density(.98),['动力黏度','1010 cP（22 ℃）'],['形态','无溶剂液体']],{rho:.98,vis:1010});
  additive('Tinuvin 292','BASF','https://download.basf.com/p1/8a8082d576243e27017632edda951eb7/en/30094960_TDS_Technical_Data_Sheet_English.pdf#page=1','受阻胺光稳定剂 HALS',
    [['动力黏度','400 cP（20 ℃）'],['形态','微黄色液体'],['组成','两种受阻胺组分']],{vis:400});
  for(const [code,url,rho,a,b] of [['1010','https://download.basf.com/p1/8a80824f99704a54019971b1917a04ed/en/Irganox_1010#page=1',1.15,110,125],['1076','https://download.basf.com/p1/8a808273805016450180bdbb2d0255b5/en/Irganox%C2%AE_1076_Technical_Data_Sheet_English.pdf?view=#page=2',1.02,50,55]])
    additive('Irganox '+code,'BASF',url,'受阻酚抗氧剂',[density(rho),['熔程',a+'–'+b+' ℃'],['功能','抗氧化稳定']],{rho,meltRange:[a,b],dryAdd:true});
  for(const [grade,url,use,rho,nv,min,extra] of [
    ['BYK-310','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3449#page=1','耐热有机硅表面助剂',.91,25,10,['溶剂','二甲苯']],
    ['BYK-306','https://www.byk.com/zh/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3057#page=1','有机硅润湿流平剂',.93,12.5,30,['闪点','25 ℃（方法未列）']],
    ['BYK-3550','https://www.byk.com/zh/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=4632#page=1','降低表面张力的表面助剂',1.01,52,10,['溶剂','丙二醇甲醚醋酸酯']],
    ['DISPERBYK-2055','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=408#page=1','颜料共研磨用润湿分散剂',1.10,100,10,['胺值','40 mg KOH/g']],
    ['DISPERBYK-2000','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=140#page=1','颜料润湿分散剂',1.02,40,20,['胺值','4 mg KOH/g']],
    ['DISPERBYK-2015 BF','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=22660#page=1','水性润湿分散剂',1.06,40,10,['用途','无树脂色浆']]
  ])additive(grade,'BYK',url,use,[density(rho),['不挥发分',nv+'%（150 ℃，'+min+' min）'],extra],{rho,nv});
  additive('BYK-UV 3535','BYK','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=5611#page=1','辐射固化体系用可交联流平剂',
    [density(1.11),['有效成分','100%'],['羟值','245 mg KOH/g'],['折射率','1.477（条件未列）']],{rho:1.11,active:100,ohNumber:245});
  for(const [code,url,use,nv,melt,cond] of [
    ['531','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=1364#page=1','改性聚乙烯蜡乳液',45,130,true],
    ['8058','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=79717#page=1','水性涂料及油墨用高密度聚乙烯蜡乳液',35,140,true],
    ['2650','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=1181#page=1','热转印色带用巴西棕榈蜡乳液',30,85,false],
    ['497','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=1549#page=1','防粘连与疏水用石蜡乳液',50,60,false]
  ]){
    const kv=[['不挥发分',nv+'%（'+(cond?'125 ℃，60 min':'条件未列')+'）'],['蜡相熔点',melt+' ℃'],['载体','水']];
    if(code==='2650')kv.push(['黏度','<15 mPa·s（23 ℃）']);
    additive('AQUACER '+code,'BYK',url,use,kv,{nv,waxTemp:melt},'熔点针对蜡相，不用于推断乳液使用温度。不挥发分仅作质量估算。');
  }
  for(const [code,url,use,rho,d50,d90,heat] of [
    ['1003','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=55738#page=1','微粉多糖消光和纹理助剂',1.5,13,19,['分解温度','200 ℃']],
    ['1053','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=79497#page=1','耐磨抗刮滑爽蜡粉，费托蜡与棕榈蜡复配',.95,6,10,['熔点','115 ℃']]
  ])additive('CERAFLOUR '+code,'BYK',url,use,[density(rho),['粒径 D50 / D90',d50+' / '+d90+' μm'],heat],{rho,dryAdd:true,...(code==='1053'?{waxTemp:115}:{})});
  const pigment=(grade,mfr,url,use,kv,data,limit)=>add('颜料','颜料',grade,mfr,url,use,kv,limit||
    '按原厂典型值估算。吸油量用于试验对照，不能代替实际树脂需求或分散剂用量。',data);
  const heubach=(grade,url,use,rho,oil,extra,iso=false)=>pigment(grade,'Heubach',url,use,
    [['颗粒密度',rho+' g/cm³（'+(iso?'ISO 787-10，':'')+'温度未列）'],
      ['吸油量',oil+' g/100 g'+(iso?'（ISO 787-5）':'（手册值）')],...extra],{rho,oil:[oil,oil]});
  for(const [grade,url,use,rho,oil,area] of [
    ['Blue 515100','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_7cbed990791152d169e0b9c1dd7f52ac.pdf#page=1','酞菁蓝 PB 15:1 · α 型铜酞菁',1.5,45,62.3],
    ['Blue 515400','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_17cfcd9227edc7f423ea88a6de98543b.pdf#page=1','酞菁蓝 PB 15:4 · β 型铜酞菁',1.5,45,40],
    ['Green 600734','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_5d542252996f9f9b5c8ba268550ae699.pdf#page=1','酞菁绿 PG 7 · 氯化铜酞菁',2.1,38,47],
    ['Red 325402','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_de781c15c812521728b14a4ae243e9c0.pdf#page=1','DPP 红 PR 254',1.6,54,19],
    ['Red 325401','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_c4a7215bdc314687ec4a27570d48c661.pdf#page=1','DPP 红 PR 254',1.5,40,23],
    ['Yellow 107407','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_0afcbfea3b0ba03e08adfa5d5786cc7b.pdf#page=1','单偶氮黄 PY 74',1.4,56,14]
  ])heubach('MONOLITE '+grade,url,use,rho,oil,[['比表面积',area+' m²/g（DIN ISO 66132）'],['色索引及类型',use]],true);
  heubach('HEUCODUR Blue 2R','https://admin.heubach.com/wp-content/uploads/2022/08/heubach_f99ec045a3c0e4368db8c0f91f9106d7.pdf#page=1','钴蓝 · 铝酸钴尖晶石',4.1,39,[['色索引','PB 28']],true);
  heubach('Zinc Phosphate ZP 10','https://admin.heubach.com/wp-content/uploads/2022/08/Tds-ac_zp10-01_02-EU.pdf#page=1','磷酸锌防锈颜料',3.3,20,[['平均粒径','2.0–3.5 μm（ISO 13319）']],true);
  for(const [code,rho,oil,area] of [
    ['Yellow 588 N',3.5,14,6.1],['Yellow 594',2.8,18,6],['Yellow 595 N',2,26,6.3],
    ['Yellow 597 N',2.9,21,6],['Yellow 622 N',3.1,19,6.6],['Yellow 623',3.2,21,5.1],
    ['Orange 640 N',2.6,18,2.7],['Red 642',2.3,19,8.7],['Red 645 N',3,18,6.4],['Red 655 N',2.7,20,9]
  ])heubach('TICO '+code,'https://admin.heubach.com/wp-content/uploads/2023/02/Coatings_TICO_Broschuere_web_02-23.pdf#page=5','工业涂料用'+({Yellow:'黄',Orange:'橙',Red:'红'}[code.split(' ')[0]])+'色颜料',rho,oil,[['比表面积',area+' m²/g']]);
  for(const [code,use,rho,oil,ph,d] of [
    ['ZPA','磷酸锌铝',2.8,40,'5.5–6.5'],['ZPO','有机改性碱式磷酸锌',3.6,20,'6.5–7.5'],
    ['ZMP','碱式钼磷酸锌',3.5,25,'5.5–7.5'],['CMP','改性钙磷酸盐',2.8,45,'5.5–7.5','≤3.0'],
    ['ZAPP','多聚磷酸锌铝',2.8,35,'5.5–6.5'],['SAPP','多聚磷酸锶铝',2.8,40,'4.5–6.0'],
    ['SRPP','改性多聚磷酸锶铝',2.8,40,'4.0–6.0'],['CAPP','钙铝多聚磷酸盐硅酸盐',2.6,35,'6.0–9.0','2.5–4.0']
  ])heubach('HEUCOPHOS '+code,code.length===3?'https://admin.heubach.com/wp-content/uploads/2023/04/Heubach-Br-HEUCOPHOS-HEUCOSIL%E2%84%A2-HEUCORIN-HEUCOFLASH%E2%84%A2-Anticorrosives-from-the-experts-042023-ACO6001EN_MR.pdf#page=10':'https://admin.heubach.com/wp-content/uploads/2023/04/Heubach-Br-HEUCOPHOS-HEUCOSIL%E2%84%A2-HEUCORIN-HEUCOFLASH%E2%84%A2-Anticorrosives-from-the-experts-042023-ACO6001EN_MR.pdf#page=12',use+'防锈颜料',rho,oil,
    [['平均粒径',(d||'2.0–3.5')+' μm'],['pH',ph]]);
  for(const [name,oil,ph,area,nm,conductive] of [
    ['COLOUR BLACK FW 200',160,2.5,550,13],['COLOUR BLACK FW 1',150,3.5,320,13],
    ['COLOUR BLACK FW 18',140,4.5,260,15],['SPECIAL BLACK 4',115,3,180,25],['PRINTEX U',115,4.5,92,25],
    ['PRINTEX V',115,4.5,92,25],['PRINTEX 95',52,9.5,250,15],['PRINTEX 3',128,9.5,80,27],
    ['PRINTEX 25',45,9,48,47],['PRINTEX A',121,9,43,41],['PRINTEX G',104,9,35,51],
    ['SPECIAL BLACK 100',100,3.3,35,51],['LAMP BLACK 101',135,8,29,95],
    ['PRINTEX HV',115,9,125,20,true],['PRINTEX MV',121,8.5,41,41,true],['PRINTEX L',120,9,150,23,true],
    ['HIBLACK 40B2',150,8,112,23,true],['PRINTEX kappa 10',145,9,74,30,true],
    ['PRINTEX kappa 20',175,9,230,19,true],['PRINTEX kappa 70',170,7.3,245,19,true],['PRINTEX XE2 B',420,7.8,1000,30,true]
  ])pigment(name,'Orion','https://orioncarbons.com/wp-content/uploads/2023/04/16_03_23_td_0112_farbrusstabelle_emea_web_1.pdf#page=4',conductive?'导电炭黑':'色素炭黑',
    [['吸油值 OAN',oil+' mL/100 g（参照 ASTM D2414）'],['BET 比表面积',area+' m²/g（参照 ASTM D6556）'],
      ['平均原生粒径',nm+' nm（TGZ3）'],['pH',ph+'（参照 ISO 787-9）'],
      ['比重范围','1.7–1.9 g/cm³（Orion 特种炭黑通栏，非单牌号真密度）']],{oil:[oil,oil],volumeOil:true},
    '物性来自聚合物用炭黑选型表。涂料分散性和导电性须实测。OAN 为体积指标，原生粒径不代表团聚尺寸。通栏比重是范围，不能当作单牌号颗粒真密度带入体积固含。');
  for(const [code,color,ci,oxide,content,ph,tap,abs] of [
    ['825','黄','77492','Fe₂O₃','86–88','4.5–6.5','0.3–0.5','50–60'],
    ['925','黄','77492','Fe₂O₃','86–88','4.5–6.5','0.3–0.5','50–60'],
    ['120','红','77491','Fe₂O₃','96–98','4.5–6.5','0.4–0.6','40–50'],
    ['301','红','77491','Fe₂O₃','96–98','4.5–6.5','0.4–0.6','40–50'],
    ['225','红','77491','Fe₂O₃','96–98','4.5–6.5','0.4–0.6','30–40'],
    ['PG','红','77491','Fe₂O₃','96–98','4.5–6.5','0.4–0.6','30–40'],
    ['610','棕','77491/77492/77499','Fe₂O₃','90–92','4.5–7.0','0.6–0.8','30–40'],
    ['841','棕','77491/77492/77499','Fe₂O₃','94–96','4.5–7.0','0.8–1.0','15–25'],
    ['G330','黑','77499','Fe₃O₄','90–92','5.0–8.0','0.9–1.1','15–25']
  ])pigment('Golchha Iron Oxide '+code,'Golchha Pigments','https://www.golchhapigments.com/specs.pdf#page=1','合成氧化铁'+color+' · 铁'+color+' CI '+ci,
    [[oxide+' 含量',content+'%'],['水萃取液 pH',ph],['振实密度',tap+' g/cm³'],['吸油量',abs+'%（原表单位）']],
    {oxideRange:content.split('–').map(Number),oxide},
    '振实密度不用于 PVC 计算。吸油量按原表百分数保留，未说明试验方法。氧化物含量不代表色浆固含。');
  const fill=(grade,url,use,d50,d97,oil)=>add('填料','填料',grade,'Hoffmann Mineral',url,use,
    [['材料密度','2.6 g/cm³（温度未列）'],['粒径 D50 / D97',d50+' / '+d97+' μm'],['吸油量',oil+' g/100 g']],
    '牌号典型数据。表面改性牌号在具体体系的相容性需另核。',{rho:2.6,oil:[oil,oil]});
  fill('SILLITIN N 85','https://www.hoffmann-mineral.de/asset/download/de/dokumente/industriebezogene-dokumente/farben-lacke/technische-merkblaetter/sillitin-puriss/sillitin-n-85-n-85-puriss-tmb-farben-und-lacke.pdf#page=1','硅质土 · 二氧化硅与高岭石复合填料',3.5,17,45);
  fill('AKTISIL MAM','https://www.hoffmann-mineral.de/asset/download/de/dokumente/industriebezogene-dokumente/elastomere/technische-merkblaetter/aktisil/aktisil-mam-tmb-elastomere.pdf#page=1','甲基丙烯酸官能化硅质土',5,18,45);
  fill('AKTISIL VM 56','https://www.hoffmann-mineral.de/asset/download/de/dokumente/industriebezogene-dokumente/elastomere/technische-merkblaetter/aktisil/aktisil-vm-56-tmb-elastomere.pdf#page=1','乙烯基改性硅质土',2.4,12,45);
  // HPF 目录最后一页为系列表，范围只代表所列产品族。
  const hpf='https://www.hpfminerals.com/de/broschueren/produktuebersicht/2-produktuebersicht/file#page=30';
  for(const [brand,material,d50,rho,mohs,ph,oil] of [
    ['MILLISIL','石英粉','16–90',2.65,7,7,'14–21'],['SIKRON','超细石英粉','2–11',2.65,7,7,'23–28'],
    ['SILBOND','硅烷处理石英粉','3–40',2.65,7,'7–9','11–26'],
    ['SIKRON','方石英粉','2.5–29',2.35,6.5,8.5,'25–34'],['SILMIKRON','超细方石英粉',.5,2.35,6.5,8.5,'34'],
    ['SILBOND','硅烷处理方石英粉','2.5–33',2.35,6.5,8.5,'21–27'],
    ['AMOSIL','熔融石英粉','4–37',2.2,6,6,'15–27'],['SILMIKRON','超细熔融石英粉',.5,2.2,6,8,'34'],
    ['SILBOND','硅烷处理熔融石英粉','4–28',2.2,6,'6.5–9','17–27'],
    ['BRUCAFIL','硅烷处理球形熔融石英粉','4–39',2.2,6,6],
    ['TREMIN 283','低长径比硅灰石','2.5–15',2.85,4.5,10,'23–27'],['TREMIN 939','高长径比硅灰石','17–99',2.85,4.5,10,'31–50'],
    ['AKPure gloss / silk 等','高岭土','0.5–7',2.6,2,'5–7','46–56'],
    ['AKPure matt / supermatt 等','煅烧高岭土','1–1.3',2.6,7,7,'48–60'],
    ['TREMICA','改性白云母粉','3–7',2.85,2.5,9.5,'62–71'],['TREFIL','改性金云母粉','30–50',2.8,'2–2.5',9.5],
    ['MICROSPAR 等','长石粉','0.5–30',2.6,6,10,'33–53'],['TREMINEX','改性霞石正长岩粉','2–32',2.6,6,10,'13–27'],
    ['TREFIL','无水硫酸钙',3,3,3,9,'19'],['CALATEM / CRISCAL / MIKHART','碳酸钙','1–400',2.7,3,9,'18'],
    ['SEPASIL EK','硅烷处理白刚玉 氧化铝','3–45',4,9,8.5],['HYDRAFIL','改性氢氧化铝','0.8–106',2.4,3,8,'15–31'],
    ['TIKRON','改性滑石粉',2,2.8,1,9,'73'],['SILATHERM','导热填料','2–31',3.65,5,6,'25'],
    ['SILATHERM Plus','导热填料','6–118',4,9,9,'94–99'],['SILATHERM Ultra','导热填料','3–20',2.3,1,null]
  ]){
    const kv=[['材料密度',rho+' g/cm³（温度未列）'],['系列 D50',d50+' μm'],['莫氏硬度',String(mohs)]];
    if(ph)kv.push(['pH',String(ph)]);
    if(oil)kv.push(['吸油量',oil+' g/100 g']);
    const [low,high=low]=oil?oil.split('–').map(Number):[];
    add('填料','填料系列',brand+' · '+material,'HPF Minerals',hpf,material+'系列选型参考',kv,
      '系列汇总值，D50 区间覆盖不同规格。计算仅供初筛，需按实际子牌号复核。',
      {series:true,rho,oil:oil?[low,high]:null,refs:[['HPF · 目录下载页','https://www.hpfminerals.com/de/broschueren/produktuebersicht']]});
  }
};
