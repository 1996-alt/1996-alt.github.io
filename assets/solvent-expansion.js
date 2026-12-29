/* 仅追加到 EXTRA_SOLVENTS 末尾。保留原 40 种溶剂顺序与 RTO 下标。缺项不写。 */
(() => {
  'use strict';
  const source=(name,url)=>(x,condition)=>[x,condition,name,url];
  const icsc=no=>source('ILO / WHO · ICSC '+no,'https://www.inchem.org/documents/icsc/icsc/eics'+no+'.htm');
  const niosh=id=>source('CDC / NIOSH · Pocket Guide','https://www.cdc.gov/niosh/npg/npgd'+id+'.html');
  const east=source('Eastman · Solvent Selector Chart','https://www.eastman.com/content/dam/eastman/corporate/en/literature/c/coat17506.pdf');
  const layne=source('AG Layne · 相对挥发速率表','https://www.aglayne.com/wp-content/uploads/2026/02/AGL_MIR_Value_CheatSheetwEvaporationRates.pdf');
  const jecs=source('Journal of The Electrochemical Society · 锂电电解液溶剂表','https://doi.org/10.1149/2.0171606jes');
  const ebac=source('Eastman · EB Acetate TDS','https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71001079');
  const pub=cas=>source('PubChem · CAS '+cas,'https://pubchem.ncbi.nlm.nih.gov/compound/'+cas);
  const air='空气中，未注明试验温度';
  const rate='乙酸正丁酯 = 1';
  function add(cas,name,alias,use,limit,props){
    window.SOLVENT_EXTENDED[cas]=props;
    window.EXTRA_SOLVENTS.push({kind:'溶剂',name,cas,alias,use,limit,source:props.rho[2],url:props.rho[3]});
  }
  add('2687-91-4','N-乙基吡咯烷酮','NEP / N-Ethyl-2-pyrrolidone / 1-乙基-2-吡咯烷酮','高沸点极性非质子溶剂，供电极浆料和树脂溶解比较。','有生殖毒性风险。物性按 Eastman 溶剂选择表，批次需另核 SDS。',{
    mw:east(113.16,'摩尔质量'),rho:east(1,'20 ℃，原表 kg/L'),ev:east(0.02,rate),
    bp:east(212.5,'760 mmHg'),fp:east(90.6,'TCC，原表 195 ℉'),vis:east(2.1,'20 ℃')
  });
  add('96-48-0','γ-丁内酯','GBL / gamma-Butyrolactone / 1,4-丁内酯','高沸点内酯溶剂，供锂电和涂层慢干体系比较。','吸湿。相对挥发速率取公开溶剂汇编，其余取 ICSC。',{
    mw:icsc('1020')(86.1,'摩尔质量'),rho:icsc('1020')(1.13,'20 ℃，相对密度'),
    bp:icsc('1020')(204,'沸点'),mp:icsc('1020')(-44,'熔点'),fp:icsc('1020')(98,'闭杯'),
    lel:icsc('1020')(1.4,air),uel:icsc('1020')(16,air),vp:icsc('1020')(0.15,'20 ℃'),
    ev:jecs(0.03,rate+'，原表 0.03–0.3，对照取下限')
  });
  add('616-38-6','碳酸二甲酯','DMC / Dimethyl carbonate / 碳酸甲酯','低毒碳酸酯溶剂，供锂电电解液和涂层快干比较。','闪点为开杯。相对挥发速率取 Eastman 表。',{
    mw:icsc('1080')(90.1,'摩尔质量'),rho:icsc('1080')(1.07,'相对密度，温度未单列'),
    bp:icsc('1080')(90,'沸点'),mp:icsc('1080')(3,'熔点'),fp:icsc('1080')(18,'开杯'),
    lel:icsc('1080')(4.2,air),uel:icsc('1080')(12.9,air),vp:icsc('1080')(7.4,'25 ℃'),
    ev:east(3.2,rate)
  });
  add('105-58-8','碳酸二乙酯','DEC / Diethyl carbonate / 碳酸乙酯','锂电电解液常用碳酸酯，供挥发和溶解比较。','相对挥发速率取公开溶剂汇编。',{
    mw:icsc('1022')(118.13,'摩尔质量'),rho:icsc('1022')(0.98,'相对密度，温度未单列'),
    bp:icsc('1022')(126,'沸点'),mp:icsc('1022')(-43,'熔点'),fp:icsc('1022')(25,'闭杯'),
    lel:icsc('1022')(1.4,air),uel:icsc('1022')(11,air),vp:icsc('1022')(1.1,'20 ℃'),
    ev:jecs(0.97,rate)
  });
  const emc=source('Carl Roth · 碳酸甲乙酯 SDS §9','https://www.carlroth.com/medias/SDB-220H-MT-EN.pdf');
  add('623-53-0','碳酸甲乙酯','EMC / Ethyl methyl carbonate','锂电电解液常用线性碳酸酯。','公开 SDS 未给出相对挥发速率，本条不参与依赖挥发速率的对照。',{
    mw:source('Carl Roth · 碳酸甲乙酯 SDS §3','https://www.carlroth.com/medias/SDB-220H-MT-EN.pdf')(104.1,'摩尔质量'),
    rho:emc(1.013,'20 ℃'),bp:emc(101,'992 hPa，ECHA'),mp:emc(-55,'熔点'),
    fp:emc(20.5,'1013 hPa（1.013 bar，常压），ECHA；Carl Roth SDS 原文写作 1.013 hPa，按常压更正；杯型未注明'),vp:emc(4.3,'25 ℃，原表 43 hPa'),vis:emc(0.7,'20 ℃')
  });
  add('108-32-7','碳酸丙烯酯','PC / Propylene carbonate / 碳酸亚丙酯','高沸点环状碳酸酯，供锂电和慢干涂层比较。','Eastman 表列相对挥发速率 <0.005。对照采用该上限，不能当作实测单值。',{
    mw:east(102.09,'摩尔质量'),rho:east(1.2,'20 ℃，原表 kg/L'),
    bp:east(242,'760 mmHg'),fp:east(135,'Pensky-Martens 闭杯，原表 275 ℉，脚注 p'),
    ev:east(0.005,rate+'，原表 <0.005，对照取上限')
  });
  add('97-64-3','乳酸乙酯','Ethyl lactate / 2-羟基丙酸乙酯','生物基酯类溶剂，供油墨和涂层开放时间比较。','密度和沸点取 Eastman 表。',{
    mw:east(118.13,'摩尔质量'),rho:east(1.03,'20 ℃，原表 kg/L'),
    bp:east(152,'760 mmHg'),fp:east(57.8,'Setaflash，原表 136 ℉，脚注 i'),
    ev:east(0.2,rate),vis:east(2.8,'20 ℃')
  });
  const cyr=source('Carl Roth · 二氢左旋葡萄糖酮 SDS §9','https://www.carlroth.com/medias/SDB-1E89-DE-EN.pdf');
  add('53716-82-8','二氢左旋葡萄糖酮','Cyrene / Dihydrolevoglucosenone','生物基偶极非质子溶剂，供 NMP 与 DMF 替代比较。','公开 SDS 未给出相对挥发速率和爆炸极限，缺项留空。',{
    mw:source('Carl Roth · 二氢左旋葡萄糖酮 SDS §3','https://www.carlroth.com/medias/SDB-1E89-DE-EN.pdf')(128.1,'摩尔质量'),
    rho:cyr(1.25,'20 ℃，ECHA'),bp:cyr(227,'1007 hPa（1.007 bar，常压），ECHA；Carl Roth SDS 原文写作 1.007 hPa，按常压更正'),fp:cyr(108,'闭杯，ECHA'),
    vis:cyr(14.5,'20 ℃'),vp:cyr(0.028,'25 ℃，原表 28 Pa')
  });
  add('78-59-1','异佛尔酮','Isophorone / 3,5,5-三甲基-2-环己烯-1-酮','高沸点酮类溶剂，供卷材涂料和油墨比较。','爆炸极限取 ICSC。',{
    mw:icsc('0169')(138.2,'摩尔质量'),rho:icsc('0169')(0.92,'相对密度，温度未单列'),
    bp:icsc('0169')(215,'沸点'),mp:icsc('0169')(-8,'熔点'),fp:icsc('0169')(84,'闭杯'),
    lel:icsc('0169')(0.8,air),uel:icsc('0169')(3.8,air),ev:east(0.02,rate)
  });
  add('123-91-1','1,4-二氧六环','1,4-Dioxane / 二噁烷 / 二氧六环','环醚溶剂，供树脂溶解比较。','可形成过氧化物。相对挥发速率取公开溶剂汇编。',{
    mw:icsc('0041')(88.1,'摩尔质量'),rho:icsc('0041')(1.03,'相对密度，温度未单列'),
    bp:icsc('0041')(101,'沸点'),mp:icsc('0041')(12,'熔点'),fp:icsc('0041')(12,'闭杯'),
    lel:icsc('0041')(2,air),uel:icsc('0041')(22,air),vp:icsc('0041')(3.9,'20 ℃')
  });
  add('108-87-2','甲基环己烷','Methylcyclohexane / 六氢甲苯','脂环烃溶剂，供橡胶压敏胶比较。','爆炸极限取 NIOSH。相对挥发速率取公开溶剂汇编。',{
    mw:niosh('0406')(98.2,'分子量'),rho:niosh('0406')(0.77,'比重，温度未单列'),
    bp:niosh('0406')(101.1,'原表 214 ℉'),fp:niosh('0406')(-3.9,'原表 25 ℉'),
    lel:niosh('0406')(1.2,air),uel:niosh('0406')(6.7,air)
  });
  add('110-82-7','环己烷','Cyclohexane / 六氢化苯','非极性脂环烃溶剂。','与环己酮不是同一物质。',{
    mw:icsc('0242')(84.2,'摩尔质量'),rho:icsc('0242')(0.8,'相对密度，温度未单列'),
    bp:icsc('0242')(81,'沸点'),mp:icsc('0242')(7,'熔点'),fp:icsc('0242')(-18,'闭杯'),
    lel:icsc('0242')(1.3,air),uel:icsc('0242')(8.4,air),vp:icsc('0242')(10.3,'20 ℃'),
    ev:layne(6,rate)
  });
  add('109-66-0','正戊烷','n-Pentane / 戊烷','低沸点烷烃，供快干和萃取比较。','沸点接近室温。分子量取 PubChem，其余取 ICSC。',{
    mw:source('PubChem PUG REST · 正戊烷','https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/xref/RN/109-66-0/property/MolecularWeight/JSON')(72.15,'PubChem 分子量'),rho:icsc('0534')(0.63,'相对密度，温度未单列'),
    bp:icsc('0534')(36,'沸点'),mp:icsc('0534')(-129,'熔点'),fp:icsc('0534')(-49,'闭杯'),
    lel:icsc('0534')(1.5,air),uel:icsc('0534')(7.8,air)
  });
  const methf=source('Merck · 2-甲基四氢呋喃 SDS §9','https://www.merckmillipore.com/Web-INTL-Site/en_US/-/USD/ShowDocument-File?Country=GB&DocumentId=845103_SDS_GB_EN.PDF&DocumentType=MSD&DocumentUID=698531&Language=EN&Origin=null&ProductSKU=MDA_CHEM-845103');
  add('96-47-9','2-甲基四氢呋喃','2-MeTHF / 2-Methyltetrahydrofuran','生物基醚类溶剂，供四氢呋喃替代比较。','可形成过氧化物。相对挥发速率取 International Furan Chemicals 产品数据表。',{
    mw:methf(86.13,'分子量'),rho:methf(0.855,'20 ℃'),bp:methf(78,'1013 hPa（1.013 bar，常压），ECHA；Merck SDS 原文写作 1.013 hPa，按常压更正'),
    fp:methf(-10,'闭杯'),lel:methf(1.2,air),uel:methf(5.7,air),
    ev:source('International Furan Chemicals · 2-MeTHF 数据表','https://www.furan.com/assets/uploads/2025/03/DSH-007-2-Methyltetrahydrofuran-v-008.pdf')(4.2,rate)
  });
  add('112-07-2','乙二醇单丁醚醋酸酯','BCA / EBA / 2-Butoxyethyl acetate / 丁基溶纤剂醋酸酯','高沸点酯醚溶剂，供烤漆流平比较。','与乙二醇单丁醚不是同一物质。爆炸极限取 NIOSH，并注明试验温度。',{
    mw:ebac(160.21,'摩尔质量'),rho:ebac(0.94,'20 ℃，原表 kg/L'),bp:ebac('186–194','760 mmHg，初馏点至干点'),
    fp:ebac(71,'Tag 闭杯'),ev:ebac(0.03,rate),vis:ebac(1.8,'20 ℃'),
    lel:ebac(0.88,'空气中 93 ℃'),uel:ebac(8.54,'空气中 135 ℃')
  });
  const dmm=source('Dow · PROGLYDE™ DMM 产品页','https://www.dow.com/en-us/pdp.proglyde-dmm-dipropylene-glycol-dimethyl-ether.26534z.html');
  add('111109-77-4','二丙二醇二甲醚','DMM / Proglyde DMM / Dipropylene glycol dimethyl ether','非质子二醇醚，供水性聚氨酯和清洗配方比较。','商品为异构体混合物，物性按 Dow 典型值。',{
    mw:dmm(162.2,'商品摩尔质量'),rho:dmm(0.899,'25 ℃'),bp:dmm(175,'760 mmHg'),
    fp:dmm(65,'闭杯'),ev:dmm(0.13,rate),vis:dmm(1,'25 ℃，原表 cP'),
    vp:dmm(0.073,'20 ℃，原表 0.55 mmHg')
  });
  add('108-21-4','醋酸异丙酯','Isopropyl acetate / 乙酸异丙酯 / IPAc','中等挥发酯类溶剂，供油墨和涂料比较。','爆炸下限取 ICSC。相对挥发速率取 Eastman 表。',{
    mw:icsc('0907')(102.1,'摩尔质量'),rho:icsc('0907')(0.88,'相对密度，温度未单列'),
    bp:icsc('0907')(89,'沸点'),mp:icsc('0907')(-73,'熔点'),fp:icsc('0907')(2,'闭杯'),
    lel:icsc('0907')(1.8,air),uel:icsc('0907')(7.8,air),
    ev:east(3.0,rate),rhoAlt:east(0.87,'20 ℃，原表 kg/L')
  });
  add('105-46-4','醋酸仲丁酯','sec-Butyl acetate / 乙酸仲丁酯','酯类溶剂，供与乙酸正丁酯、乙酸异丁酯比较。','与已收录的乙酸异丁酯不是同一物质。相对挥发速率取公开 SDS 汇编。',{
    mw:niosh('0073')(116.2,'分子量'),rho:niosh('0073')(0.86,'比重，温度未单列'),
    bp:niosh('0073')(112.2,'原表 234 ℉'),fp:niosh('0073')(16.7,'原表 62 ℉'),
    lel:niosh('0073')(1.7,air),uel:niosh('0073')(9.8,air),
    ev:source('Ionz · 乙酸仲丁酯 SDS §9','https://www.ionz.ca/Report/SDS_PDF/1876')(2.0,rate)
  });
  add('107-31-3','甲酸甲酯','Methyl formate / 蚁酸甲酯','低沸点酯类溶剂。','沸点接近室温。公开资料未给出相对挥发速率，缺项留空。',{
    mw:icsc('0664')(60.1,'摩尔质量'),rho:icsc('0664')(0.97,'相对密度，温度未单列'),
    bp:icsc('0664')(32,'沸点'),mp:icsc('0664')(-100,'熔点'),fp:icsc('0664')(-19,'闪点，杯型未注明'),
    lel:icsc('0664')(5,air),uel:icsc('0664')(23,air),vp:icsc('0664')(64,'20 ℃')
  });
  add('67-68-5','二甲基亚砜','DMSO / Dimethyl sulfoxide','高沸点极性非质子溶剂。','熔点接近室温。相对挥发速率取公开溶剂汇编。',{
    mw:icsc('0459')(78.1,'摩尔质量'),rho:icsc('0459')(1.1,'相对密度，温度未单列'),
    bp:icsc('0459')(189,'沸点'),mp:icsc('0459')(18.5,'熔点'),fp:icsc('0459')(87,'闭杯'),
    lel:icsc('0459')(2.6,air),uel:icsc('0459')(42,air)
  });
  add('127-19-5','N,N-二甲基乙酰胺','DMAC / DMAc / Dimethylacetamide','极性非质子溶剂，供聚氨酯和膜材料比较。','有生殖毒性风险。相对挥发速率取 Eastman 表，与部分汇编值不同。',{
    mw:icsc('0259')(87.1,'摩尔质量'),rho:icsc('0259')(0.94,'相对密度，温度未单列'),
    bp:icsc('0259')(165,'沸点'),mp:icsc('0259')(-20,'熔点'),fp:icsc('0259')(63,'闭杯'),
    lel:icsc('0259')(1.8,air),uel:icsc('0259')(11.5,air),vp:icsc('0259')(0.33,'20 ℃'),
    ev:east(0.69,rate),rhoAlt:east(0.94,'20 ℃，原表 kg/L')
  });
  add('100-51-6','苯甲醇','Benzyl alcohol / 苄醇','高沸点醇类溶剂和成膜助剂。','相对挥发速率取公开溶剂汇编。',{
    mw:icsc('0833')(108.1,'摩尔质量'),rho:icsc('0833')(1.04,'相对密度，温度未单列'),
    bp:icsc('0833')(205,'沸点'),mp:icsc('0833')(-15,'熔点'),fp:icsc('0833')(93,'闭杯'),
    lel:icsc('0833')(1.3,air),uel:icsc('0833')(13,air),
    ev:layne(0.007,rate)
  });
  add('108-90-7','氯苯','Chlorobenzene / 一氯代苯','芳香族溶剂。','相对挥发速率取公开溶剂汇编，其他行业表可能给出不同数量级，使用前核对本批次 SDS。',{
    mw:icsc('0642')(112.6,'摩尔质量'),rho:icsc('0642')(1.11,'相对密度，温度未单列'),
    bp:icsc('0642')(132,'沸点'),mp:icsc('0642')(-45,'熔点'),fp:icsc('0642')(27,'闭杯'),
    lel:icsc('0642')(1.3,air),uel:icsc('0642')(11,air),vp:icsc('0642')(1.17,'20 ℃'),
    ev:layne(0.4,rate)
  });
  const btf=source('Thermo Fisher · 三氟甲苯 SDS §9','https://www.fishersci.com/store/msds?countryCode=US&language=en&partNumber=AAB2134030&productDescription=BENZOTRIFLUORIDE%2B99%2525%2B250G&vendorId=VN00024248');
  add('98-08-8','三氟甲苯','Benzotrifluoride / 三氟甲基苯','含氟芳香族溶剂。','公开 SDS 未给出相对挥发速率，缺项留空。爆炸极限取 Merck 产品页。',{
    mw:btf(146.11,'分子量'),rho:btf(1.19,'密度，SDS 未单列温度'),
    bp:btf(102,'760 mmHg'),mp:btf(-29,'熔点'),fp:btf(12,'闪点'),
    lel:source('Merck · 三氟甲苯产品页','https://www.sigmaaldrich.com/US/en/product/mm/841554')(1.4,'爆炸极限，温度未单列'),
    uel:source('Merck · 三氟甲苯产品页','https://www.sigmaaldrich.com/US/en/product/mm/841554')(9.3,'爆炸极限，温度未单列')
  });
  add('355-42-0','全氟己烷','Perfluorohexane / Tetradecafluorohexane','全氟溶剂，供低表面张力体系比较。','通常不燃，公开资料未给出闪点、爆炸极限和相对挥发速率，缺项留空。',{
    mw:source('Sigma-Aldrich · 全氟己烷 SDS §3','https://www.chemblink.com/MSDSFiles/355-42-0Sigma-Aldrich.pdf')(338.04,'分子量'),
    rho:source('Sigma-Aldrich · 全氟己烷 SDS §9','https://www.chemblink.com/MSDSFiles/355-42-0Sigma-Aldrich.pdf')(1.669,'25 ℃'),
    bp:source('Sigma-Aldrich · 全氟己烷 SDS §9','https://www.chemblink.com/MSDSFiles/355-42-0Sigma-Aldrich.pdf')('58–60','沸程，文献值')
  });
})();
