/* 厂商典型值按来源分列。Tg 仅指均聚物，助剂有效成分不自动换成质量固含。 */
(() => {
  'use strict';
  const ref=(name,url)=>(v,c)=>[v,c,name,url];
  const basf=p=>ref('BASF · Specialty Monomers，第 '+p+' 页','https://www.basf.com/dam/jcr%3A5297fdea-481c-3ec7-9b21-c3981e4a463a/basf/www/kr/documents/ko/product/Brochure%20of%20BASF%20Specialty%20Monomers.pdf#page='+p);
  const ba=basf(4),bm=basf(5);
  const latest=ref('BASF · Acrylic and Methacrylic Monomers','https://chemicals.basf.com/dam/jcr%3A34c077e8-3ba6-3a47-8f53-8d78ad2230f6/Acrylic_and_Methacrylic_Monomers_from_BASF.pdf');
  const ev=p=>ref('Evonik · VISIOMER™，第 '+p+' 页','https://products.evonik.com/assets/32/23/VISIOMER_brochure_EN_EN_243223.pdf#page='+p);
  const e=ev(10);
  const sigma=(id,region='US')=>ref('Sigma-Aldrich · '+id,'https://www.sigmaaldrich.com/'+region+'/en/product/aldrich/'+id);
  const mono='单体',poly='均聚物参考值，Fox 估算用',other='其他手册值，仅供对照',bp='手册未注明压力',atm='1013 hPa';
  function monomer(n,en,cas,role,limit,props){
    window.CHEM_MONOMERS.push({n,en,cas,role,limit,props});
  }
  monomer('丙烯酸异丁酯','iBA / Isobutyl acrylate','106-63-8','丙烯酸胶及涂层中用于调节柔韧性。','请区分甲基丙烯酸异丁酯和丙烯酸异冰片酯。',{
    mw:ba(128.2,mono),tg:ba(-24,poly),mp:ba(-61,'熔点'),bp:ba(138,bp),vp:ba(.96,'25 ℃，9.6 mbar'),rho:sigma('436305')(.89,'25 ℃')
  });
  const tba=ref('BASF · TBA 技术表','https://chemicals.basf.com/dam/jcr%3A9bc9c138-f6be-3bb5-8a35-36650970eb49/TI_2020_TBA.pdf#page=1');
  monomer('丙烯酸叔丁酯','tBA / tert-Butyl acrylate','1663-39-4','用于调节丙烯酸树脂的硬度和玻璃化温度。','不同手册的 Tg 有差异，计算采用 BASF 丙烯酸单体总表。',{
    mw:ba(128.2,mono),tg:latest(50,poly),tgAlt:ba(44,other),rho:tba(.883,'20 ℃'),bp:tba(119,'约值，'+bp),mp:tba(-69,'约值'),vis:tba(.9,'20 ℃'),vp:tba(2,'23.4 ℃，20 mbar')
  });
  monomer('丙烯酸羟丙酯','HPA / Hydroxypropyl acrylate','25584-83-2','含羟基丙烯酸单体，供交联型树脂选材。','异构体混合物，密度按所列商品。羟值另核牌号。',{
    mw:ba(130.1,mono),tg:ba(-7,poly),mp:ba(-23,'熔点'),bp:ba(199,bp),vp:ba(.001,'20 ℃，0.01 mbar'),rho:sigma('370932')(1.044,'25 ℃，异构体混合物')
  });
  monomer('甲基丙烯酸叔丁酯','tBMA / tert-Butyl methacrylate','585-07-9','高 Tg 甲基丙烯酸单体，用于提高树脂硬度。','不同手册的 Tg 有差异，计算采用 BASF 丙烯酸单体总表。',{
    mw:bm(142.2,mono),tg:latest(107,poly),tgAlt:bm(117,other),mp:bm(-48,'熔点'),bp:bm(136,bp),vp:bm(.77,'19 ℃，7.7 mbar'),rho:sigma('463353','AT')(.875,'25 ℃')
  });
  monomer('甲基丙烯酸羟丙酯','HPMA / Hydroxypropyl methacrylate','27813-02-1','用于含羟基丙烯酸树脂和涂层。','热数据按 VISIOMER HPMA 97/98，密度另取所列异构体混合物。',{
    mw:ev(9)(144.2,mono),bp:ev(9)(209,atm),tg:ev(9)(73,poly),rho:sigma('268542')(1.066,'25 ℃，异构体混合物')
  });
  const ch=ref('Evonik · VISIOMER™ c-HMA','https://products.evonik.com/assets/51/29/VISIOMER_c_HMA_EN_EN_245129.pdf#page=2');
  monomer('甲基丙烯酸环己酯','CHMA / c-HMA / Cyclohexyl methacrylate','101-43-9','环状单体，供疏水性和硬度比较。','计算采用 Evonik 均聚物 Tg。密度和黏度的温度不同。',{
    mw:e(168.2,mono),tg:e(110,poly),tgAlt:bm(105,other),bp:ch(210,atm),rho:ch(.961,'23.5 ℃，DIN 51757'),vp:ch(.022,'20 ℃，0.22 hPa'),vis:ch(1.9,'20 ℃'),fp:ch(82,'闭杯')
  });
  const ib=ref('Evonik · VISIOMER™ Terra IBOMA','https://products.evonik.com/assets/52/07/VISIOMER_Terra_IBOMA_EN_EN_245207.pdf#page=2');
  monomer('甲基丙烯酸异冰片酯','IBOMA / Isobornyl methacrylate','7534-94-3','高 Tg 环状单体，可用于硬度和耐热性比较。','与丙烯酸异冰片酯 IBOA 分开取值。',{
    mw:e(222.3,mono),tg:e(150,poly),rho:ib(.983,'20 ℃，DIN 51757'),vis:ib(8.5,'20 ℃'),bp:ib(258,atm),mp:ib(-94,'熔融范围参考值'),fp:ib(114,'闭杯，ASTM D93')
  });
  const bz=sigma('409448','GB');
  monomer('甲基丙烯酸苄酯','BNMA / BzMA / Benzyl methacrylate','2495-37-6','芳香族单体，供丙烯酸涂层树脂选材。','Tg 为均聚物参考值，共聚物需结合实际组成核验。',{
    mw:bz(176.21,mono),rho:bz(1.04,'25 ℃'),tg:e(54,poly),bp:e(243,atm)
  });
  const gma=ref('三菱化学 · GMA','https://www.m-chemical.co.jp/en/products/departments/mcc/spma/product/1216646_88837.html');
  const mgc=ref('三菱瓦斯化学 · GMA','https://alb_www.mgc.co.jp/eng/products/nc/glycidyl-methacrylateallyl.html');
  monomer('甲基丙烯酸缩水甘油酯','GMA / Glycidyl methacrylate','106-91-2','带环氧基团的反应性单体，供官能化树脂选材。','不能将单体摩尔质量当作配制树脂的环氧当量。',{
    mw:gma(142.16,mono),tg:gma(46,poly),bp:gma(189,atm),rho:sigma('779342')(1.075,'20 ℃'),vis:mgc(2.14,'25 ℃，原表 cP'),fp:mgc(97,'克利夫兰开杯'),mp:mgc(-65,'凝固点')
  });
  const va=ref('Celanese · VAM','https://www.celanese.com/en/products/vinyl-acetate');
  const vam=ref('Celanese · VAM 物性表','https://www.celanese.com/-/media/Intermediate-Chemistry/Files/Product-Handling-Guides/Safe_Handling_Guide-Vinyl_Acetate.pdf#page=53');
  monomer('乙酸乙烯酯','VAM / VAc / 醋酸乙烯酯 / Vinyl acetate','108-05-4','乳液胶黏剂及涂层用乙烯基单体。','均聚物 PVAc 的 Tg 与分子量有关，不能直接代表 EVA。',{
    mw:vam(86.09,mono),rho:va(.932,'20 ℃'),bp:va(72.7,atm),vp:va(11.3,'20 ℃，113 hPa'),vis:vam(.43,'20 ℃，原表 cP'),fp:vam(-8,'Tag 闭杯'),
    tg:ref('PubMed Central · PVAc 综述','https://pmc.ncbi.nlm.nih.gov/articles/PMC10675057/')(30,'PVAc 约值，受分子量影响')
  });
  const byk=(name,id)=>ref('BYK · '+name+' TDS','https://www.byk.com/en/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D='+id+'#page=1');
  const b333=byk('BYK-333',77285),b180=byk('DISPERBYK-180',772);
  function additive(grade,type,alias,use,props,page){
    const [,cond,source,url]=props.rho;
    window.PUBLIC_MATERIALS.push({kind:'助剂',name:grade+' '+type,alias:grade+' / '+alias,cas:'',use,
      limit:'仅适用于所列商品。有效成分不能直接视为质量固含。',props,
      properties:'商品密度 '+props.rho[0]+' g/cm³（'+cond+'）',source:page?'BYK · '+grade:source,url:page||url});
  }
  additive('BYK-333','表面助剂','聚醚改性聚二甲基硅氧烷 / 有机硅流平剂','用于改善底材润湿和流平。',{
    rho:b333(1.04,'20 ℃'),active:b333(100,'商品典型值'),fp:b333('>101','原表未注明方法')
  });
  additive('DISPERBYK-180','无溶剂润湿分散剂','BYK-180 / 无机颜料分散剂','用于二氧化钛等无机颜料的润湿分散。',{
    rho:b180(1.08,'20 ℃'),active:b180(100,'商品典型值'),acid:b180(94,'商品典型值'),amine:b180(94,'商品典型值')
  });
  additive('BYK-028','水性消泡剂','有机硅消泡剂','用于水性高光乳液涂料及胶黏剂。',{
    rho:ref('BYK · BYK-028 SDS §9','https://www.byk.com/zh/service/regulatory-affairs/ghs-sds?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=16297#page=4')(1.045,'20 ℃，振动 U 形管')
  },'https://www.byk.com/en/products/additive-guide?ai%5Baction%5D=detail+&ai%5Bd_prodid%5D=2525');
  additive('DISPERBYK-110','润湿分散剂','BYK-110 / 无机颜料分散剂','用于溶剂型体系中二氧化钛等无机颜料的润湿分散。',{
    rho:ref('BYK · DISPERBYK-110 SDS §9','https://www.byk.com/de/service/regulatory-affairs/ghs-sdb?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=23711#page=9')(1.025,'20 ℃，振动 U 形管'),
    nv:ref('BYK · DISPERBYK-110 TDS','https://www.byk.com/en/products/additive-guide/disperbyk-110?ai%5Bb_action%5D=download&ai%5Bmedia_id%5D=596')(52,'10 min，150 ℃，典型值'),
    acid:ref('BYK · DISPERBYK-110 TDS','https://www.byk.com/en/products/additive-guide/disperbyk-110?ai%5Bb_action%5D=download&ai%5Bmedia_id%5D=596')(53,'典型值'),
    fp:ref('BYK · DISPERBYK-110 TDS','https://www.byk.com/en/products/additive-guide/disperbyk-110?ai%5Bb_action%5D=download&ai%5Bmedia_id%5D=596')(42,'杯型未注明')
  },'https://www.byk.com/en/products/additive-guide/disperbyk-110');
})();
