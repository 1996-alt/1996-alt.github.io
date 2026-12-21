/* 水性选型。按供货牌号记录，不以商品名推算未披露的性质。 */
window.extendWaterborne=function(list,add){
  'use strict';
  const psa='水性压敏胶',binder='水性树脂',aid='水性助剂';
  const basf=p=>'https://www.basf.com/dam/jcr%3Ab7ad4fde-2270-35e1-8a29-ebdb7ab8bba6/basf/www/us/documents/en/general-business-topics/dispersions/adhesives/2024_BASF_Adhesives_Brochure_8-5x11_DIGI.pdf#page=8'.replace('#page=8','#page='+p);
  const unspecified='温度及剪切条件未列';
  const format=x=>Array.isArray(x)?x.join('–'):String(x);
  // 旧卡复用原记录与原链接。用途为水性体系不意味着供货品只含水。
  const visBands={'RHOPLEX PR-33':[50,1000],'RS-366':[1000,7000],'Archsol 8563':[50,2500],'Dispercoll U 54':[40,600]};
  for(const p of [...list,...window.PUBLIC_MATERIALS]){
    if(p.kind==='树脂'){
      if(p.cat==='水性乳液'||/^(Dispercoll U |Bayhydrol A )/.test(p.grade))p.water=binder;
      if(p.cat?.includes('PSA')&&/^(Acronal |Butofan )/.test(p.grade))p.water=psa;
    }
    if(p.kind==='助剂'&&(p.name==='醇酯十二成膜助剂'||/水性/.test(p.use)||/^(BYK-024|TEGO® Foamex 810|ACRYSOL™ RM-8W|AQUACER )/.test(p.grade)))p.water=aid;
    if(visBands[p.name])p.visRange=visBands[p.name];
    if(p.name==='Joncryl 77')p.mfft=20;
    if(p.name==='RHOPLEX PR-33')p.mfft=6;
    if(p.name==='RS-366'){p.mfft=[3,7];p.massRange=[40,42];}
    if(p.name==='Archsol 8563')p.massRange=[49,51];
    if(p.name==='Dispercoll U 53')p.massRange=[39,41];
    if(p.name==='Bayhydrol A 145')p.massRange=[43,47];
    if(p.name==='Dispercoll U 54')p.massRange=[49,51];
    if(p.name==='Acronal A 245'){
      p.refs=[...(p.refs||[]),['BASF 北美手册 · A245',basf(8)]];
      p.kv.push(['北美手册对照','固含 53%，黏度 150 cP，pH 9.0。计算沿用主来源，先确认地区版本。']);
    }
  }
  function aqueous(water,cat,grade,mfr,url,use,pct,vis,ph,tg,extra={}){
    const isAdd=water===aid;
    const {nv,method,cond=unspecified,rho,temp,mfft,oh,acid,dryNo,active,extraKV=[],refs,range,warning}=extra;
    const data={water,feed:!isAdd,alias:grade.replace(/^(ORIBAIN |Bayhydrol |TEGO® |ACRYSOL™ |Joncryl |Acronal )/,'')};
    const kv=[];
    if(refs)data.refs=refs;
    if(pct){
      kv.push([nv?'不挥发分':'质量固含',format(pct)+'%'+(method?'（'+method+'）':'')]);
      if(Array.isArray(pct))data.massRange=pct;
      else data.solid=pct;
      if(range){data.massRange=range;kv.push(['含量范围',format(range)+'%']);}
    }
    if(active){
      data.active=active;
      kv.push(['有效成分',active+'%'+(grade==='ACRYSOL™ RM-998'?'（活性聚合物）':'')]);
    }
    if(vis){
      kv.push(['黏度',format(vis)+' mPa·s（'+cond+'）']);
      if(Array.isArray(vis))data.visRange=vis;
      else if(typeof vis==='number')data.vis=vis;
    }
    if(rho){data.rho=rho;kv.push(['供货态密度',rho+' g/cm³（'+(temp?temp+' ℃':'温度未列')+'）']);}
    if(ph!=null)kv.push(['pH',String(ph)]);
    if(mfft!=null){
      kv.push(['最低成膜温度 MFFT',format(mfft)+' ℃']);
      if(typeof mfft!=='string')data.mfft=mfft;
    }
    if(tg!=null)kv.push(['玻璃化温度 Tg',tg+' ℃']);
    if(oh){data.oh=oh;data.dryOH=true;kv.push(['干基 OH',oh+'%']);}
    if(dryNo){data.dryNo=dryNo;kv.push(['干基羟值',dryNo+' mg KOH/g']);}
    if(acid!=null){data.acid=acid;data.acidDry=!!dryNo;kv.push([dryNo?'干基酸值':'供货态酸值',acid+' mg KOH/g']);}
    if(grade==='SYNTHEBOND PS-R 300'){data.surface=38;data.surfaceTemp='原表温度未列';}
    kv.push(...extraKV);
    const note=(warning||'')+(isAdd?'适用于水性体系。有效成分、固含和最终留膜量须分别核对。':
      '仅供货态数据。成品黏度须按实际温度和剪切条件测定。')+(nv?'以不挥发分近似固含时须确认测试方法。':'');
    add(isAdd?'助剂':'树脂',cat,grade,mfr,url,use,kv,note,data);
  }
  // 北美手册第 8 页。列为 Tg（℃）、固含（%）、动力黏度（cP）、pH。
  for(const [name,tg,pct,vis,ph,use] of [
    ['Acronal NX 2160',-58,65,750,4,'宽应用温度范围'],
    ['Acronal 3760',-55,55,280,7,'通用纸标签'],
    ['Acronal 3727 NA',-55,55,280,7,'标签，耐水白'],
    ['Acronal A 145',-45,52,200,8.5,'低初粘，平稳剥离，耐增塑剂'],
    ['Acronal DS 3598 NA',-45,61,1300,8.5,'透明标签与低表面能基材'],
    ['Acronal V 215 NA',-43,69,1000,4.5,'永久粘贴，兼顾粘接与内聚'],
    ['Acronal 3633 NA',-35,60,200,7,'高涂布量特种胶带'],
    ['Acronal 3630',-35,60,150,7,'高初粘与剥离力特种胶带'],
    ['Acronal V 278 NA',-31,65,250,4.5,'高内聚，耐增塑剂'],
    ['Acronal NX 2278',-31,58,550,5.5,'薄膜用自交联型'],
    ['Acronal A 240 NA',-30,51,150,6,'耐增塑剂及化学品，可交联'],
    ['Butofan NS 166',-40,51,450,8.7,'通用型，机械稳定性'],
    ['Butofan NS 222',-26,51,300,8.7,'耐化学品与机械稳定性']
  ])aqueous(psa,'水性压敏胶 PSA',name,'BASF',basf(8),(name.startsWith('Butofan')?'丁苯':'丙烯酸')+'分散体 · '+use,pct,vis,ph,tg,{method:'北美选型手册典型值'});
  for(const [code,url,pct,vis,ph,tg,use] of [
    ['3713','https://dispersions-resins.basf.com/dam/jcr%3Aae4653d7-76df-37c3-b18d-f708ca34f7e4/Acronal%203713_TDS_30725956_EN.pdf#page=1',52,[15,80],'7.0–9.0',-45,'胶带与薄膜，室温自交联'],
    ['3795','https://dispersions-resins.basf.com/dam/jcr%3Ab864692e-659e-39c5-ab97-e8c98e3c2561/Acronal%203795_TDS_30715002_EN.pdf#page=1',55,[40,200],'2.1–3.0',-40,'低温粘接，兼顾初粘与内聚'],
    ['3635','https://dispersions-resins.basf.com/dam/jcr%3A76f15724-e9bf-3f10-afc8-996a0ad1b8c8/TDS_Acronal%203635.pdf#page=1',50,[20,70],'7.0–8.5',-40,'高内聚，耐增塑剂']
  ])aqueous(psa,'水性压敏胶 PSA','Acronal '+code,'BASF',url,'水性丙烯酸 · '+use,pct,vis,ph,tg,
    code==='3635'?{refs:[['北美手册典型值',basf(8)]]}:{method:'约值，DIN EN ISO 3251',cond:'23 ℃，250 s⁻¹，DIN EN ISO 3219'});
  const rvt='Brookfield RVT，20 rpm，23 ℃，DIN ISO 1652';
  for(const [code,url,pct,vis,ph,use,cond] of [
    ['4801','https://www.synthomer.com/Media/tds/PLEXTOL%20A%204801.pdf?revision=20251107#page=1',64,1500,8,'胶带及标签，高内聚'],
    ['276','https://www.synthomer.com/Media/tds/PLEXTOL%20A%20276.pdf?revision=20251125#page=1',65,250,5.3,'标签与特种胶带基料'],
    ['2861 S','https://www.synthomer.com/Media/tds/PLEXTOL%20A%202861%20S.pdf?revision=20250820#page=1',65,400,7.5,'水性压敏胶基料','Brookfield LVT，60 rpm，23 ℃，DIN ISO 1652'],
    ['4886','https://www.synthomer.com/Media/tds/PLEXTOL%20A%204886.pdf#page=1',68,900,5,'高固含水性压敏胶'],
    ['154','https://www.synthomer.com/Media/tds/PLEXTOL%20A%20154.pdf?revision=20251106#page=1',65,800,4,'高初粘压敏胶'],
    ['156','https://www.synthomer.com/Media/tds/PLEXTOL%20A%20156.pdf?revision=20251106#page=1',65,800,4.8,'水性压敏胶基料'],
    ['7703','https://www.synthomer.com/Media/tds/PLEXTOL%20A%207703.pdf#page=1',46,300,7.5,'丙烯酸压敏胶'],
    ['4064','https://www.synthomer.com/Media/tds/PLEXTOL%20A%204064.pdf?revision=20251022#page=1',56,500,7.25,'标签用胶']
  ])aqueous(psa,'水性压敏胶 PSA','PLEXTOL A '+code,'Synthomer',url,'丙烯酸乳液 · '+use,pct,vis,ph,null,{method:'DIN EN ISO 3251',cond:cond||rvt});
  for(const [code,url,pct,vis,ph,tg,use,cond,density] of [
    ['7742','https://www.synthomer.com/Media/tds/SYNTHEBOND%207742.pdf#page=1',45,450,8.5,null,'透明标签','RTV #3，20 rpm，温度未列',8.5],
    ['7700','https://www.synthomer.com/Media/tds/SYNTHEBOND%207700.pdf#page=1',52,700,7,-43,'透明标签','Brookfield RVT 3/20，温度未列',8.6],
    ['7650','https://www.synthomer.com/Media/tds/SYNTHEBOND%207650.pdf#page=1',56,1000,7,-34,'通用压敏胶','RTV #3，20 rpm，25 ℃'],
    ['L 4805','https://www.synthomer.com/Media/tds/SYNTHEBOND%20L%204805.pdf?revision=20200922#page=1',61,300,7,null,'压敏胶基料','Brookfield RVT，25 ℃，ISO 1652'],
    ['7656','https://www.synthomer.com/Media/tds/SYNTHEBOND%207656.pdf?revision=20200922#page=1',54,1500,8,-24,'可直接涂布','RTV #3/20，温度未列，ISO 2555',8.6],
    ['PS-R 300','https://www.synthomer.com/Media/tds/Synthebond%20PS-R%20300.pdf#page=1',60,350,7.5,-37,'可移除型','LVT #2，60 rpm，25 ℃']
  ])aqueous(psa,'水性压敏胶 PSA','SYNTHEBOND '+code,'Synthomer',url,'丙烯酸乳液 · '+use,pct,vis,ph,tg,
    {cond,extraKV:density?[['原表密度',density+' lb/gal（加仑制式未注明，不自动换算）']]:code==='PS-R 300'?[['表面张力','38 dyn/cm（温度未列）']]:[]});
  for(const [code,url,n,v,e,ph,rotor,rpm] of [
    [6495,'https://www.artiencegroup.com/ja/products/pdf/BPW_6495.pdf#page=1',60,15000,2000,7.7,4,12],[6681,'https://www.artiencegroup.com/ja/products/pdf/BPW_6681.pdf#page=1',60,4500,500,7.5,4,60],
    [6615,'https://www.artiencegroup.com/ja/products/pdf/BPW_6615.pdf#page=1',60,4500,500,7.5,4,60],[6541,'https://www.artiencegroup.com/ja/products/pdf/BPW_6541.pdf#page=1',61,2000,700,8.5,3,12],
    [6627,'https://www.artiencegroup.com/ja/products/pdf/BPW_6627.pdf#page=1',61,600,100,8,3,60],[6711,'https://www.artiencegroup.com/ja/products/pdf/BPW_6711.pdf#page=1',60.5,4500,500,7.5,4,60]
  ])aqueous(psa,'水性压敏胶 PSA','ORIBAIN BPW '+code,'ToyoChem',url,
    '单组分水性丙烯酸乳液'+(code===6627?' · 强粘标签，适用凹版与模头涂布':code===6495?' · 橡胶泡棉粘接':''),
    n,[v-e,v+e],ph+' ± 0.5',null,{nv:true,method:'标称值，±1 个百分点',range:[n-1,n+1],cond:'B 型 #'+rotor+'，'+rpm+' rpm，25 ℃'});
  // 乳液的 Tg、最低成膜温度、聚合物羟值为不同指标。
  const brook='25 ℃，Brookfield 2LV，60 rpm，30 s';
  for(const [code,url,n,rho,temp,vis,ph,tg,mfft,use,method,cond,extra] of [
    ['1907','https://download.basf.com/p1/8a80824f99704a54019971b1a1330513/en/Joncryl_1908#page=1',46,1.04,25,500,8.3,21,20,'复配用丙烯酸乳液','145 ℃，60 min',brook.replace('60 rpm','30 rpm')],
    ['1908','https://download.basf.com/p1/8a80824f99704a54019971b1a1330513/en/Joncryl_1908#page=1',48,1.04,20,500,8.3,98,100,'复配用硬质丙烯酸乳液','145 ℃，40 min',brook.replace('60 rpm','30 rpm')],
    ['1655','https://download.basf.com/p1/8a8083fb9ebb3333019ebc8309110052/en/Joncryl_1655#page=1',47.5,1.05,25,480,8.1,108,'>80','水性油墨与上光油','145 ℃','25 ℃'],
    ['540','https://download.basf.com/p1/8a80824f99704a54019971b1b8c10549/en/Joncryl_540_Technical_Data_Sheet_English.pdf?view=#page=1',44,1.04,20,[100,500],8.5,null,2.5,'羟基丙烯酸乳液，热固化工业涂层','145 ℃，2 g，40 min',brook,{dryNo:42,acid:49}],
    ['1540','https://download.basf.com/p1/8a80824f99704a54019971b19afb0505/en/Joncryl_1540#page=1',42.5,1.03,20,500,8.5,42,40,'羟基乳液，工业金属涂层','145 ℃，2 g，30 min',brook.replace('60 rpm','30 rpm'),{dryNo:56.9,acid:12.65}],
    ['1987','https://download.basf.com/p1/8a80824f99704a54019971b1a58e051d/en/Joncryl_1987#page=1',42,1.03,20,[100,900],'8.5（25 ± 1 ℃）',14,12,'柔性丙烯酸乳液','145 ℃，2 g，60 min',brook],
    ['541','https://download.basf.com/p1/8a80824f99704a54019971b1b995054b/en/Joncryl_541#page=1',45,1.04,25,100,8.3,null,[19,21],'自交联丙烯酸乳液','145 ℃，2 g，60 min',brook],
    ['1954','https://download.basf.com/p1/8a8084ac9ebb3c73019ebcb68f3d0065/en/Joncryl_1954#page=1',47,1.04,20,500,8.5,38,27,'工业涂层用丙烯酸乳液','145 ℃，2 g，60 min','Brookfield #2，30 rpm，30 s，温度未列'],
    ['95','https://download.basf.com/p1/8a80824f99704a54019971b1e46005ab/en/Joncryl_95#page=1',30,1.04,20,100,8,43,20,'超细粒径丙烯酸乳液','145 ℃，2 g，30 min',brook],
    ['538-A','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=11',45,1.04,25,200,9.3,64,65,'包装涂层、上光油，耐醇'],
    ['2153','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=11',49,1.05,25,700,8.4,75,60,'纸张与纸板用硬质乳液'],
    ['LMV 7050','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=11',47.5,1.06,25,950,7.3,98,80,'纸张油墨，快干与再溶解'],
    ['LMV 7031','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=10',47.5,1.04,25,1500,7.5,-9,-1,'柔印及凹印，耐水与附着'],
    ['1670','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=10',47,1.05,25,2000,7.6,-4,null,'印刷与包装用丙烯酸乳液'],
    ['1695','https://download.basf.com/p1/8a8083f79ed9824c019edc500eba0018/en/Printing_and_Packaging_-_Raw_Material_Selection_Guide#page=9',39.2,1.03,25,700,8.1,null,null,'印刷与包装用丙烯酸乳液']
  ])aqueous(binder,'水性乳液','Joncryl '+code,'BASF',url,use,n,vis,method&&code!=='1987'?ph+'（25 ℃）':ph,tg,
    {nv:true,method,cond:cond||'25 ℃',temp,rho,mfft,...extra,...(extra?{refs:[['BASF 干基羟值与酸值单位','https://www.basf.com/dam/jcr%3A45da02da-3a48-4134-bda5-56067e694e17/basf/www/us/documents/en/general-business-topics/dispersions/IndustrialCoatings/2025-Industrial-Coatings-Brochure.pdf#page=18']]}:{})});
  for(const [code,n,oh,tg,use] of [
    ['2698',52,1.5,-40,'柔软手感'],['2750',41,3.6,16,'高光面漆与底漆'],
    ['2755/1',35,3,60,'木器涂层，快干高硬度'],['2757',52,1.8,-39,'耐水解']
  ])aqueous(binder,'水性聚氨酯','Bayhydrol U '+code,'Covestro','https://solutions.covestro.com/-/media/covestro/solution-center/brands/downloads/imported/1557228814.pdf#page=12','PUD 水性聚氨酯多元醇 · '+use,n,null,null,tg,
    {nv:true,method:'约值',oh,warning:'干基羟基按不挥发分折算，仅作名义当量核算。'});
  for(const [code,n,mfft,tg,use] of [
    ['240',40,0,-50,'柔感涂层与增柔'],['340/1',40,0,-45,'高弹柔感涂层'],['650',50,0,-3,'底漆与增柔'],
    ['2305',50,0,-50,'弹性底漆'],['2558',37,24,-60,'耐磨硬质弹性涂层'],['2606',35,45,-45,'硬度与韧性'],
    ['2648',35,0,-45,'塑料基材增柔，TEA 中和'],['2648/1',35,0,-45,'塑料基材增柔，DMEA 中和'],
    ['2660/1',40,0,-35,'柔感与耐水解'],['2952/1',40,0,-40,'金属效果底色漆与底漆'],
    ['2864',59,0,-13,'高固含弹性涂层'],['2889',40,0,-40,'装饰性可剥离涂层'],['2891',40,17,-55,'高延伸建筑涂层'],['2894',60,0,-69,'薄层底漆']
  ])aqueous(binder,'水性聚氨酯','Bayhydrol UH '+code,'Covestro',['2864','2889','2891','2894'].includes(code)?'https://solutions.covestro.com/-/media/covestro/solution-center/brands/downloads/imported/1557228814.pdf#page=14':'https://solutions.covestro.com/-/media/covestro/solution-center/brands/downloads/imported/1557223920.pdf?hash=0CD07978757F5C608A3E5A68794BF48F&rev=8e6566e2fc7549d8ba2cdb599b89d940#page=13',
    'PUD 水性聚氨酯分散体 · '+use,n,null,null,tg,{nv:true,method:'约值',mfft});
  for(const [code,url,range,max,ph,method] of [
    ['2026C','https://media.lubrizol.com/-/media/Project/Lubrizol-Corporation/Lubrizol/Master-Site/Coatings/PDS/PDS_SCR2026C_CO_en.pdf#page=1',[38,42],500,'7–9'],['835','https://media.lubrizol.com/-/media/Project/Lubrizol-Corporation/Lubrizol/Master-Site/Coatings/PDS/PDS_SCR835_CO_en.pdf#page=1',[38,42],75,'7–9'],
    ['20898','https://media.lubrizol.com/-/media/Project/Lubrizol-Corporation/Lubrizol/Master-Site/Coatings/PDS/PDS_SCR20898_CO_en.pdf#page=1',[28,31],300,'7–9'],['861','https://media.lubrizol.com/-/media/Project/Lubrizol-Corporation/Lubrizol/Master-Site/Coatings/PDS/PDS_SCR861_CO_en.pdf#page=1',[38,42],1000,'7–9'],
    ['20899','https://media.lubrizol.com/-/media/Project/Lubrizol-Corporation/Lubrizol/Master-Site/Coatings/PDS/PDS_SCR20899_CO_en.pdf#page=1',[30,34],100,'7.5–9.5','烘箱，温度未列']
  ])aqueous(binder,'水性聚氨酯','Sancure '+code,'Lubrizol',url,'脂肪族水性聚氨酯 PUD',range,'≤'+max,ph,null,
    {method:method||'150 ℃ 烘箱',cond:'Brookfield，25 ℃',warning:'按规格范围核算，未给标称值，不取中点。'});
  for(const [grade,n,v,ph,tg,use] of [
    ['Acronal 4255',56,[100,500],7,-28,'丙烯酸薄膜复合，耐热湿'],
    ['Luphen D 207 E',45,[30,100],8,-48,'聚氨酯 PUD，较高初始强度'],
    ['Luphen D DS 3548',45,[10,70],8.5,-46,'聚氨酯 PUD，耐热复合'],
    ['Luphen D 259 U',40,[20,120],6.5,-45,'聚醚聚氨酯 PUD，膜对膜复合'],
    ['Epotal ECO 3702',40,40,8,-46,'聚氨酯 PUD，纸张与薄膜复合'],
    ['Epotal CF 430',40,85,8,-46,'聚氨酯 PUD，凹版与柔版'],
    ['Styronal NX 4222',50,[500,1500],7,-25,'羧基丁苯，箔材与镀金属膜湿复合'],
    ['Styronal ND 656',50,[50,350],7,18,'丁苯，提高复合胶内聚力'],
    ['Styronal ND 811',50,[50,200],7.5,63,'丁苯，改善刚性与韧性']
  ])aqueous(binder,'水性复合胶',grade,'BASF',basf(10),use,n,v,ph,tg,{method:'北美选型手册典型值'});
  // 活性物含量不写入质量固含或干膜留存系数。
  for(const [grade,use,chem,active,url,acid,ph] of [
    ["TEGO® Wet 270","底材润湿","聚醚硅氧烷",100,"https://products.evonik.com/assets/or/ld/Wet_270_TDS_EN_EN_TDS_PV_52006235_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 265","底材润湿","聚醚硅氧烷",100,"https://products.evonik.com/assets/or/ld/Wet_265_TDS_EN_EN_TDS_PV_52006339_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 290","底材润湿","聚醚硅氧烷",100,"https://products.evonik.com/assets/or/ld/Wet_290_TDS_EN_EN_TDS_PV_52053962_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 280","底材润湿","聚醚硅氧烷",100,"https://products.evonik.com/assets/or/ld/Wet_280_TDS_EN_EN_TDS_PV_52006349_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 288","底材润湿","聚醚硅氧烷",100,"https://products.evonik.com/assets/or/ld/Wet_288_TDS_EN_EN_TDS_PV_52057384_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 500","底材润湿","非离子表面活性剂",100,"https://products.evonik.com/assets/or/ld/Wet_500_TDS_EN_EN_TDS_PV_52003548_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 580","底材润湿","糖脂水溶液",50,"https://products.evonik.com/assets/or/ld/Wet_580_TDS_EN_EN_TDS_PV_52056171_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Wet 570","底材润湿","糖脂水溶液",45,"https://products.evonik.com/assets/or/ld/Wet_570_TDS_EN_EN_TDS_PV_52056170_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 825","消泡与脱气","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Foamex_825_TDS_EN_EN_TDS_PV_52003530_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 18","消泡与脱气","疏水有机聚合物，无硅",100,"https://products.evonik.com/assets/or/ld/Foamex_18_TDS_EN_EN_TDS_PV_52048400_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 16","消泡与脱气","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Foamex_16_TDS_EN_EN_TDS_PV_52056570_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 823","消泡与脱气","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Foamex_823_TDS_EN_EN_TDS_PV_52006601_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 11","消泡与脱气","聚醚硅氧烷类",15,"https://products.evonik.com/assets/or/ld/Foamex_11_TDS_EN_EN_TDS_PV_52051428_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 24","消泡与脱气","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Foamex_24_TDS_EN_EN_TDS_PV_52039745_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 1488","消泡与脱气","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Foamex_1488_TDS_EN_EN_TDS_PV_52003190_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 10","消泡与脱气","聚醚硅氧烷类",15,"https://products.evonik.com/assets/or/ld/Foamex_10_TDS_EN_EN_TDS_PV_52039742_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 30","消泡与脱气","有机改性聚硅氧烷乳液",20,"https://products.evonik.com/assets/or/ld/Foamex_30_TDS_EN_EN_TDS_PV_52039747_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 805 N","消泡与脱气","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Foamex_805_N_TDS_EN_EN_TDS_PV_52035128_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 8050","消泡与脱气","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Foamex_8050_TDS_EN_EN_TDS_PV_52006213_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Foamex 8053","消泡与脱气","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Foamex_8053_TDS_EN_EN_TDS_PV_52057096_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Airex 902 W","脱气与消泡","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Airex_902_W_TDS_EN_EN_TDS_PV_52006347_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Airex 902 W N","脱气与消泡","聚醚硅氧烷类",20,"https://products.evonik.com/assets/or/ld/Airex_902_W_N_TDS_EN_EN_TDS_PV_52039926_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Airex 901 W","脱气与消泡","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Airex_901_W_TDS_EN_EN_TDS_PV_52006215_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Airex 904 W","脱气与消泡","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Airex_904_W_TDS_EN_EN_TDS_PV_52012341_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Airex 904 W N","脱气与消泡","聚醚硅氧烷类",100,"https://products.evonik.com/assets/or/ld/Airex_904_W_N_TDS_EN_EN_TDS_PV_52039924_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 420","动态润湿","乙氧基化炔类表面活性剂",100,"https://products.evonik.com/assets/or/ld/SURFYNOL_420_TDS_EN_EN_TDS_PV_52041274_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 440","动态润湿","乙氧基化炔类表面活性剂",100,"https://products.evonik.com/assets/or/ld/SURFYNOL_440_TDS_EN_EN_TDS_PV_52041344_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 465","动态润湿","乙氧基化炔类表面活性剂",100,"https://products.evonik.com/assets/or/ld/SURFYNOL_465_TDS_EN_EN_TDS_PV_52041345_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 485","动态润湿","乙氧基化炔类表面活性剂",100,"https://products.evonik.com/assets/or/ld/SURFYNOL_485_TDS_EN_EN_TDS_PV_52041275_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 485 W","动态润湿","乙氧基化炔类表面活性剂",75,"https://products.evonik.com/assets/or/ld/SURFYNOL_485_W_TDS_EN_EN_TDS_PV_52042451_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 104 E","动态润湿","炔二醇，乙二醇载体",50,"https://products.evonik.com/assets/or/ld/SURFYNOL_104_E_TDS_EN_EN_TDS_PV_52041272_en_GB_WORLD.pdf#page=1"],
    ["SURFYNOL® 104 S","动态润湿","炔二醇粉体，另含 50% 二氧化硅",46,"https://products.evonik.com/assets/or/ld/SURFYNOL_104_S_TDS_EN_EN_TDS_PV_52042435_en_GB_WORLD.pdf#page=1"],
    ["TEGO® Dispers 755 W","润湿分散","共聚物水溶液",40,"https://products.evonik.com/assets/or/ld/Dispers_755_W_TDS_EN_EN_TDS_PV_52012078_en_GB_WORLD.pdf#page=1",15,6.5],
    ["TEGO® Dispers 760 W","润湿分散","表面活性物水溶液",35,"https://products.evonik.com/assets/or/ld/Dispers_760_W_TDS_EN_EN_TDS_PV_52006226_en_GB_WORLD.pdf#page=1",null,8.5],
    ["TEGO® Dispers 765 W","润湿分散","表面活性物水溶液",40,"https://products.evonik.com/assets/or/ld/Dispers_765_W_TDS_EN_EN_TDS_PV_52014712_en_GB_WORLD.pdf#page=1",10,6.5],
    ["TEGO® Dispers 750 W","润湿分散","共聚物水溶液",40,"https://products.evonik.com/assets/or/ld/Dispers_750_W_TDS_EN_EN_TDS_PV_52006890_en_GB_WORLD.pdf#page=1",15,6.5],
    ["TEGO® Dispers 747 W","润湿分散","共聚物水溶液",35,"https://products.evonik.com/assets/or/ld/Dispers_747_W_TDS_EN_EN_TDS_PV_52037751_en_GB_WORLD.pdf#page=1",2,null],
    ["TEGO® Dispers 752 W","钛白粉分散","共聚物水溶液",50,"https://products.evonik.com/assets/or/ld/Dispers_752_W_TDS_EN_EN_TDS_PV_52007104_en_GB_WORLD.pdf#page=1",20,7],
    ["TEGO® Dispers 745 W","润湿分散","有机改性聚丙烯酸酯",40,"https://products.evonik.com/assets/or/ld/Dispers_745_W_TDS_EN_EN_TDS_PV_52006214_en_GB_WORLD.pdf#page=1",10,8.5],
    ["TEGO® Dispers 761 W","润湿分散","表面活性物水溶液",40,"https://products.evonik.com/assets/or/ld/Dispers_761_W_TDS_EN_EN_TDS_PV_52031224_en_GB_WORLD.pdf#page=1",null,8.5],
    ["SURFYNOL® 104","动态润湿","炔二醇原品，兼具消泡作用",100,"https://products.evonik.com/assets/or/ld/SURFYNOL_104_TDS_EN_EN_TDS_PV_52041342_en_GB_WORLD.pdf#page=1"]
  ])aqueous(aid,'水性助剂',grade,'Evonik',url,use+' · '+chem,null,null,ph,null,{active,acid,warning:'原厂典型值。'});
  for(const [grade,url,rho,n,method,use] of [
    ['BYK-154','https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3565#page=1',1.16,42,'150 ℃，10 min','颜填料分散 · 聚丙烯酸铵盐水溶液'],
    ['BYK-1642','https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=42900#page=1',1,62,'105 ℃，60 min','涂料与印刷油墨消泡'],
    ['BYK-044','https://www.byk.com/de/service/downloads/technische-datenblaetter?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=4446#page=1',1.03,57,'150 ℃，10 min','印刷油墨和上光油消泡'],
    ['DISPERBYK-2098','https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=78507#page=1',1.11,90,'150 ℃，10 min','颜料浓缩浆润湿分散'],
    ['BYK-094','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=4399#page=1',1.03,null,null,'柔印和凹印油墨有机硅消泡'],
    ['BYK-1710','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=4263#page=1',0.92,null,null,'涂料与胶黏剂聚合物消泡']
  ])aqueous(aid,'水性助剂',grade,'BYK',url,use,n,null,null,null,{nv:true,rho,temp:20,method});
  for(const [grade,url,n,rho,ph,vis,cond,active] of [
    ['RM-895','https://www.dow.com/documents/883/883-00061-01-acrysol-rm-895-rheology-modifier.pdf?iframe=true#page=1',23.5,1.04,3.7,'<3600','Brookfield LV #3，30 rpm，25 ℃'],
    ['RM-998','https://www.dow.com/documents/884/884-00486-01-acrysol-rm998-nonionic-rheology-modifier-tds.pdf?iframe=true#page=1',25.2,1.05,2.7,'<3000','Brookfield，温度未列',20],
    ['TT-615','https://www.dow.com/documents/840/840-45801-01-acrysol-tt615-hase-rheology-modifier-tds.pdf?iframe=true#page=1',[29.5,30.5],1.06,'2.2–3.2','≤35','Brookfield LVT #1，60 rpm，温度未列'],
    ['DR-72','https://www.dow.com/documents/883/883-00588-01-acrysol-dr-72-thickener.pdf?iframe=true#page=1',30,1.05,4,'<20','Brookfield LV #1，60 rpm，25 ℃']
  ])aqueous(aid,'水性助剂','ACRYSOL™ '+grade,'Dow',url,'增稠与流变控制',n,vis,ph,null,{cond,active,rho});
  for(const [code,url,n,ph,use] of [
    ['731A','https://www.dow.com/en-us/pdp.tamol-731a-dispersant.242189z.html',25,10.4,'钠盐型共聚物分散剂'],['901','https://www.dow.com/en-us/pdp.tamol-901-dispersant.137304z.html',30,9.5,'铵盐型分散剂'],
    ['2011','https://www.dow.com/documents/884/884-00100-01-tamol-2011-dispersant-tds.pdf?iframe=true#page=1',27.5,9,'疏水共聚物分散剂']
  ])aqueous(aid,'水性助剂','TAMOL™ '+code,'Dow',url,use,n,code==='2011'?800:null,ph,null,code==='2011'?
    {cond:'Brookfield，温度未列',rho:1.0904,extraKV:[['密度原值','9.1 lb/美制加仑，换算为近似值']]}:{});
  for(const [grade,pct,use] of [
    ['Hydropalat WE 3475',75,'DOSS 润湿剂'],['Lumiten I-SC',58,'DOSS 润湿剂'],
    ['Hydropalat WE 3120',100,'低泡润湿剂'],['Hydropalat WE 3650',100,'低泡润湿剂，改性炔二醇'],
    ['Foamaster NO 2331',100,'天然油消泡剂'],['Rheovis PU 1251 EC',30,'中剪切增稠剂 HEUR'],
    ['Rheovis PU 1235 EC',25,'中剪切增稠剂 HEUR，含水和溶剂'],['Rheovis AS 1127 NA',40,'低剪切增稠剂，碱溶胀型']
  ])aqueous(aid,'水性助剂',grade,'BASF',basf(9),'压敏胶用'+use,pct,null,null,null,{method:'手册 Solids 栏'});
};
