/* 公开商品数据按牌号记录，区间与标称值分开。 */
window.extendSpecialties=function(list,add){
  'use strict';
  const old=id=>list.find(p=>p.id===id);
  const ys='https://www.yschem.co.jp/pdf/pdf_resin.pdf#page=2';
  Object.assign(old(4),{manualPsa:true,use:'PVC 胶带用可移除压敏胶',refs:[['长兴材料 · 英文目录','https://www.eternal-group.com/EN/ProductPage?AttributeID=ATT2023060700046&CategoryID=PC2023060200001']]});
  Object.assign(old(41),{cas:'64536-06-7',softRange:[120,130],pack:20,refs:[['安原化学 · 日文目录第 2 页',ys]],fieldUrls:{soft:ys,pack:ys}});
  Object.assign(old(47),{cas:'64265-57-2',groupRange:[5.4,6.5],rhoRange:[1.05,1.09],visRange:[100,300],
    refs:[['PolyAziridine · 旧版技术表（含量上限有差异）','https://polyaziridine.com/wp-content/uploads/2014/12/PZ-28-Spec-Sheet.pdf#page=1']]});
  old(40).soft=105;
  Object.assign(old(42),{rho:1.06,soft:74});
  for(const [i,use] of ['研磨碳酸钙','滑石粉','亲水气相二氧化硅 白炭黑','金红石钛白粉 二氧化钛','氢氧化铝 ATH'].entries()){
    Object.assign(old(49+i),{kind:'填料',alias:'',use});
  }
  old(53).rho=2.42;
  const psa=(grade,mfr,url,use,kv,limit,data)=>add('树脂','压敏胶 PSA',grade,mfr,url,use,kv,limit,{feed:true,...data});
  for(const [code,solid,v,tack] of [
    ['1131B',40,5.8,'中'],['1222H',44,12,'中'],['1223',40,3.5,'中'],['1234DT',44,7,'中'],
    ['1273DT',43.5,8.8,'强'],['1275DT',51,8,'强'],['1282DT',50,7,'中'],['1435',30,2.8,'中，遮蔽'],
    ['1439U',30,2.3,'微'],['1467S',60,4,'微'],['1473H',30,3,'弱'],['1495',30,3.5,'弱'],
    ['1501BS4',30,13,'弱'],['1633H',48,7.5,'中，包装胶带'],['2030U',15,5.5,'微']
  ])psa('SK Dyne '+code,'综研化学 Soken','https://www.sokenchem.com/jp/product/PSA/protection/','保护膜与可剥离压敏胶系列',
    [['不挥发分',solid+'%'],['黏度',v+' Pa·s（温度及剪切条件未列）'],['粘着力分级',tack]],
    '粘着力按厂家定性分级。以不挥发分近似质量固含，需核对干燥条件。',{solid,vis:v*1000});
  const guide='https://dispersions-resins.basf.com/dam/jcr%3A91f3e93b-8c47-3555-b5ff-e03378097ee2/basf/dispersions-resins/adhesives/BASF_PSG_Haftklebstoffe_RZ_Web.pdf#page=5';
  for(const [grade,solid,ph,a,b,temp,shear,tg,use] of [
    ['acResin A 204 UV',100,null,30,50,130,100,-34,'纸质标签，需增粘改性'],
    ['acResin A 250 UV',100,null,40,60,130,100,-39,'透明薄膜标签'],
    ['acResin UV 3532',100,null,22,29,110,100,-60,'可洗脱薄膜标签'],
    ['Acronal V 215',69,'3.5–6.0',200,1000,23,100,-43,'纸质标签，可搭配增粘分散体'],
    ['Acronal A 110',55,'6.5–8.0',20,200,23,250,-45,'可移除纸质标签'],
    ['Acronal V 115',67,'3.5–4.5',100,500,23,100,-58,'低温标签'],
    ['Acronal 3715',65,'3.5–5.0',100,500,23,100,-55,'低温潮湿表面'],
    ['Acronal A 225',60,'6.5–8.0',30,150,23,250,-45,'永久薄膜标签'],
    ['Acronal A 245',52,'6.0–9.0',20,150,23,250,-45,'可移除薄膜标签'],
    ['Acronal 3608',53,'6.5–7.5',30,150,23,250,-40,'耐水白薄膜标签'],
    ['Butofan LS 103',51,'7.0–8.0',100,300,23,100,-48,'压敏胶疏水改性']
  ]){
    const scale=ph?1:1000;
    const type=!ph?'UV 丙烯酸热熔胶':grade.startsWith('Butofan')?'丁苯分散体':'水性丙烯酸分散体';
    const cond=temp+' ℃，'+shear+' s⁻¹，'+(ph?'DIN EN ISO 3219':'ISO 6721-10');
    const kv=[['固含量','约 '+solid+'%'],['黏度',a+'–'+b+(ph?' mPa·s':' Pa·s')+'（'+cond+'）'],['玻璃化温度',tg+' ℃']];
    if(ph)kv.push(['pH',ph+'（DIN ISO 976）']);
    psa(grade,'BASF',guide,type+' · '+use,kv,'选型手册近似值。黏度须匹配温度和剪切条件，成品 Tg 不用于单体共聚计算。',{solid,visRange:[a*scale,b*scale]});
  }
  psa('Acronal 4034','BASF','https://download.basf.com/p1/8a80824f99704a54019971b0f9a9037f/en/Acronal_4034#page=1','水性丙烯酸分散体 · 标签与胶带',
    [['固含量','约 60%'],['分散体密度','约 1.03 g/cm³（温度未列）'],['黏度','100–350 cP（23 ℃，Brookfield RV 3 号，50 rpm）'],['pH','约 7.5'],['膜体积密度','约 1.05 g/cm³（温度未列）']],
    '膜密度只适用于该分散体单独成膜。数值为典型值。',{solid:60,rho:1.03,dryRho:1.05,visRange:[100,350]});
  psa('Acronal 4255 X','BASF','https://download.basf.com/p1/8a8083189eb17a8f019eb30f908c0042/en/Acronal_4255_X#page=1','水性丙烯酸分散体 · 胶带及薄膜复合',
    [['固含量','约 55.7%'],['黏度','约 250 cP（23 ℃，Brookfield RV 4 号，100 rpm）'],['膜体积密度','约 1.04 g/cm³（温度未列）'],['pH','约 6.7'],['膜 Tg','约 −28 ℃（DSC）']],
    '膜密度只适用于该分散体单独成膜。未给出湿液密度。',{solid:55.7,dryRho:1.04,vis:250});
  const tack=(grade,mfr,url,use,kv,limit,data)=>add('树脂','增粘树脂',grade,mfr,url,use,kv,limit,data);
  for(const t of [115,105,85])tack('YS Resin TO'+t,'Yasuhara Chemical',ys,'芳香族改性萜烯增粘树脂',
    [['软化点',t+' ± 5 ℃（方法未列）'],['色相','YI ≤40'],['形态及包装',(t===85?'珠状或块状':'珠状')+'，20 kg 纸袋']],
    '目录列出多个物质标识，不指定唯一 CAS。包装质量用于计袋，不能据此推定固含。',{softRange:[t-5,t+5],pack:20});
  for(const [grade,url,soft,rho,temp,v,mt,acid,tg] of [
    ['REGALITE R1100','https://www.synthomer.com/Media/tds/Regalite%20R1100%20Hydrocarbon%20Resin.pdf?revision=20220411#page=1',100,.99,25,500,160,null,50],
    ['Eastotac H-100W','https://www.synthomer.com/Media/tds/Eastotac%20H-100W%20Resin.pdf#page=1',100,1.04,null,200,190,null,49],
    ['FORAL 105-E','https://www.synthomer.com/Media/tds/FORAL%20105-E%20Ester%20of%20Hydrogenated%20Rosin.pdf#page=1',98,1.06,25,2000,140,14],
    ['Pentalyn H-E','https://www.synthomer.com/Media/tds/Pentalyn%20H-E%20Ester%20of%20Hydrogenated%20Rosin.pdf#page=1',101,1.07,25,2600,140,15],
    ['REGALITE S1100','https://www.synthomer.com/Media/tds/REGALITE%20S1100%20Hydrocarbon%20Resin.pdf?revision=20220411#page=1',97,.99,25,600,160,null,48],
    ['REGALREZ 1126','https://www.synthomer.com/Media/tds/REGALREZ%201126%20Hydrocarbon%20Resin.pdf?revision=20220411#page=1',124,.97,21,1000,180,null,69],
    ['REGALREZ 1094','https://www.synthomer.com/Media/tds/Regalrez%201094%20Hydrocarbon%20Resin.pdf#page=1',95,.99,21,1000,150,null,40],
    ['PICCOTAC 1095','https://www.synthomer.com/Media/tds/PICCOTAC%201095%20Hydrocarbon%20Resin.pdf?revision=20220411#page=1',95,.94,25,1000,160,null,43],
    ['PICCOTAC 1100','https://www.synthomer.com/Media/tds/PICCOTAC%201100%20Hydrocarbon%20Resin.pdf?revision=20220411#page=1',101,null,null,1000,170,null,46],
    ['STAYBELITE Ester 10-E','https://www.synthomer.com/Media/tds/STAYBELITE%20Ester%2010-E%20Ester%20of%20Hydrogenated%20Rosin.pdf?revision=20220411#page=1',76,1.07,25,330,140,8]
  ]){
    const east=grade.startsWith('Eastotac');
    const kv=[['软化点',soft+' ℃（参照 ASTM '+(east?'D6090':'E28')+'）'],
      ['熔体黏度',(v===1000?'10 P = 1000 mPa·s':v+' cP')+'（'+mt+' ℃'+(east?'，参照 ASTM D3236':'')+'）']];
    if(rho)kv.push(['树脂密度',rho+' g/cm³（'+(temp?temp+' ℃':'温度未列')+'）']);
    if(acid)kv.push(['酸值',acid+' mg KOH/g（参照 ASTM D465）']);
    if(tg)kv.push(['玻璃化温度',tg+' ℃（DSC，20 ℃/min）']);
    tack(grade,'Synthomer',url,acid?'氢化松香酯增粘树脂':'烃类增粘树脂',
      kv,'典型物性。树脂密度仅用于实体体积，不能推算装袋体积或熔体流量。软化点不代表加工温度。',{soft,rho,vis:v});
  }
  const fill=(...args)=>add('填料','填料',...args);
  for(const [grade,pct,sg,vol,d,oil,ph] of [
    ['R-706',93,4,.250,.36,13.9,8.2],['R-900',94,4,.250,.41,15.2,8.1],
    ['R-902+',93,4,.250,.405,16.2,7.9],['R-960',90,3.9,.255,.50,18.7,7.2],
    ['TS-6200',93,4,.250,.39,16,8],['TS-6300',82,3.7,.270,.53,37,9],['TS-6706',93,4,.250,.36,13.9,8.2]
  ])fill('Ti-Pure '+grade,'Chemours 科慕','https://www.chemours.com/en/-/media/files/tipure/tipure-coatings-grade-selection-guide.pdf#page=2','涂料用钛白粉 二氧化钛颜料',
    [['TiO₂ 含量','≥'+pct+' wt%'],['中位粒径',d+' μm（激光散射，HORIBA LA 300）'],
      ['折算密度','约 '+Number((1/vol).toPrecision(4))+' g/cm³（由 '+vol.toFixed(3)+' L/kg 取倒数，温度未列）'],
      ['相对密度',sg.toFixed(1)],['吸油量指标',oil+'（厂商法，亚麻油 AN 12）'],['pH',String(ph)]],
    '体积按厂家 Bulking Value 换算。吸油量采用原表指标，不能直接与 ASTM D281 比较。',{rho:1/vol});
  for(const [code,rho,d] of [
    ['K1',.125,65],['K15',.15,60],['K20',.20,60],['K25',.25,55],['K37',.37,45],['K46',.46,40],
    ['S15',.15,55],['S22',.22,35],['S32',.32,40],['S35',.35,40],['S38',.38,40],['S38HS',.38,40],
    ['S60',.60,30],['S60HS',.60,30],['iM16K',.46,20],['iM30K',.60,18]
  ])fill('3M Glass Bubbles '+code,'3M','https://multimedia.3m.com/mws/media/1028330O/3m-glass-bubbles-overview.pdf#page=11','轻质填料 空心玻璃微珠',
    [['颗粒真密度',rho+' g/cm³（典型值，温度未列）'],['体积中位粒径',d+' μm'],['形态','空心玻璃微珠']],
    '仅适用完整微珠，破碎后应重测。体积包含密闭空腔，不按玻璃壁材密度计算。',{rho,alias:code});
  fill('SpaceRite S-11','Huber','https://www.huberadvancedmaterials.com/storages/datasheets/SpaceRite%20S-11%20Alumina%20Trihydrate%20Technical%20Data%20Sheet.pdf#page=2','氢氧化铝 ATH 颜料增量填料',
    [['材料密度','2.42 g/cm³（温度未列）'],['中位粒径','0.31 μm（Horiba 5100）'],['氢氧化铝含量','99.6%（差量法）'],
      ['吸油量','28 g/100 g'],['松装密度','0.36 g/cm³'],['压实密度','0.49 g/cm³']],
    '计算仅采用材料密度。粉体含水量需按实测值单独扣除。',{rho:2.42});
  for(const [grade,url,d50,d97,bet,oil] of [
    ['SILLITIN V 85','https://www.hoffmann-mineral.de/asset/download/de/dokumente/industriebezogene-dokumente/farben-lacke/technische-merkblaetter/sillitin-puriss/sillitin-v-85-tmb-farben-und-lacke.pdf#page=1',5,18,10,45],['SILLITIN Z 86','https://www.hoffmann-mineral.de/asset/download/de/dokumente/industriebezogene-dokumente/farben-lacke/technische-merkblaetter/sillitin-puriss/sillitin-z-86-z-86-puriss-tmb-farben-und-lacke.pdf#page=1',2.1,9.5,13,55],
    ['Silfit Z 91','https://www.hoffmann-mineral.de/en/documents/industry-related-documents/paints-and-varnishes/presentations/interior-emulsion-paints/silfit-z-91-for-titanium-dioxide-extension-in-good-hiding-solvent-free-straight-acrylic-paints.pdf#page=7',2,10,8,55]
  ])fill(grade,'Hoffmann Mineral',url,grade.startsWith('SILLITIN')?'硅质土 · 二氧化硅与高岭石复合填料':'钛白粉增量填料',
    [['材料密度','2.6 g/cm³（温度未列）'],['粒径 D50 / D97',d50+' / '+d97+' μm'],['BET 比表面积',bet+' m²/g'],['吸油量',oil+' g/100 g']],
    '表中为对应牌号典型值，粒径和吸油量不能代替密度。',{rho:2.6});
  for(const [code,bet,loss,ph] of [
    ['972','90–130',.5,'3.6–5.5'],['974','150–190',.5,'3.4–5.0'],['976','225–275',1,'3.8–5.0'],
    ['104','125–175',1.5,'≥4.0'],['106','220–280',.5,'≥3.7'],['202','80–120',.5,'4.0–6.0'],
    ['805','125–175',.5,'3.5–5.5'],['812','230–290',.5,'5.5–8.0'],['812 S','195–245',.5,'5.5–9.0'],
    ['816','170–210',1,'4.0–5.5'],['7200','125–175',1.5,'4.0–6.0'],['8200','135–185',.5,'≥5.0'],
    ['9200','150–190',1.5,'3.0–5.0'],['711','125–175',1.5,'4.0–6.0']
  ])fill('AEROSIL R '+code,'Evonik 赢创','https://products.evonik.com/assets/46/24/AEROSIL_product_overview_EN_EN_244624.pdf#page=9','疏水气相二氧化硅 白炭黑',
    [['BET 比表面积',bet+' m²/g'],['干燥失重','≤'+loss+' wt%'],['pH',ph]],
    '系列选型表典型数据，测定条件需查对应规格。失重上限不能作为实测含水量，颗粒密度需另填。');
};
