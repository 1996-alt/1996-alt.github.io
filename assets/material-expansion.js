/* 仅向 CHEM_PRODUCTS 末尾追加。不改既有牌号，不写入内部代号。 */
(() => {
  'use strict';
  const list=window.CHEM_PRODUCTS;
  function add(p){
    list.push({
      cas:'',legacy:p.grade,type:p.cat,pts:[p.use,p.limit],alias:p.alias||p.grade,
      tags:p.tags||'',...p,name:p.grade
    });
  }
  const cov='https://www.covestro.com/media/2776/0aa8ae4f36e00cd306261d2cc348a07004322d697047638341dd4453c7eb104c.pdf';
  add({id:'exp-z4470ba',kind:'固化剂',cat:'聚氨酯固化剂',grade:'Desmodur Z 4470 BA',mfr:'Covestro',
    url:cov,source:'Covestro · CASE 产品索引',use:'IPDI 三聚体，供货固含 70%，溶剂为乙酸丁酯。',
    kv:[['化学基础','IPDI 三聚体'],['供货固含','70%'],['NCO','11.9%'],['当量','360 g/eq'],['黏度','600 mPa·s']],
    limit:'索引典型值。具体批次以当期 TDS 为准。',nco:11.9,solid:70});
  add({id:'exp-z4470sn',kind:'固化剂',cat:'聚氨酯固化剂',grade:'Desmodur Z 4470 SN',mfr:'Covestro',
    url:cov,source:'Covestro · CASE 产品索引',use:'IPDI 三聚体，供货固含 70%，溶剂为 SN 100。',
    kv:[['化学基础','IPDI 三聚体'],['供货固含','70%'],['NCO','11.9%'],['当量','360 g/eq'],['黏度','2000 mPa·s']],
    limit:'与 BA 稀释型的黏度不同，不能互换。',nco:11.9,solid:70});
  add({id:'exp-l75',kind:'固化剂',cat:'聚氨酯固化剂',grade:'Desmodur L 75',mfr:'Covestro',
    url:cov,source:'Covestro · CASE 产品索引',use:'TDI-TMP 加成物，供货固含 75%，溶剂为乙酸乙酯。',
    kv:[['化学基础','TDI'],['供货固含','75%'],['NCO','13.3%'],['当量','315 g/eq'],['黏度','1600 mPa·s']],
    limit:'芳香族固化剂，耐黄变要求高的体系需另选。',nco:13.3,solid:75});
  add({id:'exp-bl3175a',kind:'固化剂',cat:'聚氨酯固化剂',grade:'Desmodur BL 3175 A',mfr:'Covestro',
    url:cov,source:'Covestro · CASE 产品索引',use:'封闭型 HDI 固化剂，供货固含 75%，溶剂为 SN 100。',
    kv:[['化学基础','封闭 HDI'],['供货固含','75%'],['封闭 NCO','11.1%'],['当量','379 g/eq'],['黏度','3000 mPa·s']],
    limit:'封闭 NCO 不能直接按游离 NCO 配比。解封温度需按 TDS 复核。',solid:75});
  add({id:'exp-cymel303',kind:'固化剂',cat:'氨基树脂',grade:'CYMEL 303 LF',mfr:'allnex',
    url:'https://allnexproductseu.blob.core.windows.net/products/40/8759879B-0D11-4CE8-96B7-83781DCB9025/CYMEL-303-LF_EN_A4.pdf',
    source:'allnex · CYMEL 303 LF TDS',use:'高甲醚化三聚氰胺树脂，供烤漆交联。',
    kv:[['不挥发分','≥98%'],['黏度','3000–6000 mPa·s（23 ℃）'],['密度','1.192–1.202 g/cm³（25 ℃）'],['游离甲醛','<0.1%']],
    limit:'密度为区间，不取中值带入计算。',visRange:[3000,6000]});
  add({id:'exp-a1100',kind:'助剂',cat:'功能性助剂',grade:'Silquest A-1100',mfr:'Momentive',
    url:'https://www.momentive.com/content/dam/momentive/en-us/products/tds/silquest/silquest-a-1100.pdf',
    source:'Momentive · Silquest A-1100 TDS',use:'γ-氨丙基三乙氧基硅烷偶联剂。',
    kv:[['比重','0.9500（25/25 ℃）'],['沸点','220 ℃（760 mmHg）'],['折射率','1.420（25 ℃）'],['闪点','96 ℃（闭杯）']],
    limit:'遇水水解。与已收录的 A-187、A-174 不是同一牌号。',rho:0.95});
  add({id:'exp-tyzor',kind:'助剂',cat:'功能性助剂',grade:'Tyzor TPT',mfr:'Dorf Ketal',
    url:'https://www.chempoint.com/products/download?doctype=tds&grade=5226',
    source:'Dorf Ketal · Tyzor TPT TDS',use:'钛酸四异丙酯，用作酯交换催化剂和附着促进剂。',
    kv:[['分子量','284 g/mol'],['密度','约 0.95 g/mL（20 ℃）'],['黏度','约 3.5 mPa·s（20 ℃）'],['闪点','约 56 ℃']],
    limit:'极易水解。TDS 与 SDS 的闪点口径不同，使用前核对本批次。',rho:0.95,mw:284,vis:3.5});
  add({id:'exp-hsv900',kind:'树脂',cat:'锂电粘结剂',grade:'Kynar HSV 900',mfr:'Arkema',
    url:'https://hpp.arkema.com/assets/arkema/TDS_KYNAR%C2%AE%20HSV%20900%20POWDER_en_WW.pdf',
    source:'Arkema · Kynar HSV 900 TDS',use:'高分子量 PVDF 均聚物，用作锂电正极粘结剂。',
    kv:[['熔体黏度','50 kPo（230 ℃，100 s⁻¹）'],['熔点','165 ℃'],['密度','1.78 g/cm³（23 ℃）'],['D50','10 µm']],
    limit:'粉末典型值。溶液黏度取决于溶剂和固含。',rho:1.78});
  add({id:'exp-solef5130',kind:'树脂',cat:'锂电粘结剂',grade:'Solef 5130',mfr:'Syensqo',
    url:'https://hongrunplastics.com/public/uploads/images/20250612/Solvay%20PVDF%20Solef%205130.pdf',
    source:'Solvay · Solef 5130 公开数据表存档',use:'超高黏度 PVDF，用作锂电粘结剂。',
    kv:[['密度','1.75–1.78 g/cm³'],['熔点','160–168 ℃'],['Tg','-40 ℃'],['拉伸模量','1000–1500 MPa']],
    limit:'区间值不取中值。存档页需与当期厂商文件核对。'});
  add({id:'exp-g1657',kind:'树脂',cat:'橡胶类',grade:'Kraton G1657 M',mfr:'Kraton',
    url:'https://sds.kraton.com/product-sds/shared-files/94748/KratonG1657M.pdf',
    source:'Kraton · G1657 M 销售规格',use:'SEBS 线型三嵌段共聚物，苯乙烯含量约 13%。',
    kv:[['苯乙烯含量','12.3–14.3%'],['拉伸强度','3400 psi'],['硬度','47 Shore A'],['比重','0.90']],
    limit:'典型值来自甲苯流延膜或模压样品，不能直接当作胶层性能。'});
  add({id:'exp-actilox',kind:'填料',cat:'填料',grade:'ACTILOX 200SM',mfr:'Nabaltec',
    url:'https://www.lookpolymers.com/pdf/Nabaltec-ACTILOX-200SM-AlOOH-Boehmite.pdf',
    source:'Nabaltec · ACTILOX 200SM 公开数据表汇编',use:'勃姆石粉体，供陶瓷涂覆和阻燃填料比较。',
    kv:[['堆积密度','0.230 g/cc'],['中位粒径','0.35 µm'],['BET','18 m²/g'],['吸油值','36%']],
    limit:'汇编页需与厂商当期 TDS 核对。堆积密度不是真密度。'});
  const sr=(grade,chem,f,rho,vis,ri,st,mw,url)=>add({
    id:'exp-'+grade.toLowerCase().replace(/[^a-z0-9]+/g,''),kind:'活性稀释剂',cat:'UV 活性稀释剂',
    grade,mfr:'Arkema Sartomer',url,source:'Arkema Sartomer · '+grade+' TDS',
    use:chem+' · UV 光固化',
    kv:[['标称官能度',String(f)],['供货态密度',rho+' g/mL（25 ℃）'],['典型黏度',vis+' mPa·s（25 ℃）'],['折射率',ri+'（25 ℃）'],['表面张力',st+' mN/m（20 ℃）'],['标称分子量',mw+' g/mol']],
    limit:'仅供货态典型值。不能直接代替混合涂液参数。',
    rho,vis,uvF:f,surface:st,uvMw:mw
  });
  sr('SR247','新戊二醇二丙烯酸酯',2,1.034,10,1.4503,33,212,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR247_MDM-10415-00-AM_en_WW.pdf');
  sr('SR230','二乙二醇二丙烯酸酯',2,1.1193,12,1.459,38,214,'https://americas.sartomer.arkema.com/en/product-finders/product/f/sartomer_MonomerAcrylates_US/p/sr230/');
  sr('SR444','季戊四醇三丙烯酸酯为主的羟基丙烯酸酯',3,1.1654,520,1.4801,39,298,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR444_MDM-11092-00-AM_en_WW.pdf');
  add({id:'exp-eb168',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'EBECRYL 168',mfr:'allnex',
    url:'https://allnexproductseu.blob.core.windows.net/products/40/A10A8AED-ED5A-4504-852A-8E80625A29E6/EBECRYL-168_EN_A4.pdf',
    source:'allnex · EBECRYL 168 TDS',use:'酸性甲基丙烯酸酯附着促进剂，用于金属 UV/EB 涂层。',
    kv:[['酸值','250–330 mg KOH/g'],['黏度','900–1900 mPa·s（25 ℃，锥板）'],['密度','1.29 g/cm³（25 ℃）'],['理论官能度','约 1.5']],
    limit:'酸值和黏度为规格区间，不取中值。不能与 NVP 或碱性颜料直接并用。',rho:1.29});
  add({id:'exp-veea',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'VEEA',mfr:'Nippon Shokubai',
    url:'https://www.shokubai.co.jp/en/products/detail/hybrid_monomers/',
    source:'日本触媒 · VEEA 产品页',use:'2-(2-乙烯氧基乙氧基)乙基丙烯酸酯，兼具自由基和阳离子反应基团。',
    kv:[['CAS','86273-46-3'],['分子量','186.20 g/mol'],['比重','1.04 g/mL（15 ℃）'],['黏度','3.65 mPa·s']],
    limit:'产品页典型值。黏度温度未单列，不跨温度比较。',rho:1.04,mw:186.2});
  add({id:'exp-photomer4127',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'Photomer 4127',mfr:'IGM Resins',
    url:'https://www.igmresins.com/en/product/photomer_4127',
    source:'IGM · Photomer 4127 产品页',use:'丙氧基化新戊二醇二丙烯酸酯，用作 UV/EB 稀释单体。',
    kv:[['CAS','84170-74-1'],['官能度','2'],['黏度','15 mPa·s（25 ℃）']],
    limit:'产品页未列密度，缺项留空。与未丙氧基化的 NPGDA 不是同一物质。',vis:15,uvF:2});
  const pu=(id,grade,base,solid,nco,eq,vis,note)=>add({
    id,kind:'固化剂',cat:'聚氨酯固化剂',grade,mfr:'Covestro',url:cov,source:'Covestro · CASE 产品索引',
    use:base+' 交联剂。',kv:[['化学基础',base],['供货固含',solid+'%'],['NCO',nco+'%'],['当量',eq+' g/eq'],['黏度',vis+' mPa·s']],
    limit:note||'索引典型值。具体批次以当期 TDS 为准。',nco,solid
  });
  pu('exp-desmodurh','Desmodur H','HDI 单体',100,49.7,84,3,'单体 HDI，不是已收录的 HDI 三聚体牌号。');
  pu('exp-desmoduri','Desmodur I','IPDI 单体',100,37.5,112,10,'单体 IPDI，不是 IPDI 三聚体。');
  pu('exp-desmodurw','Desmodur W','H12MDI',100,31.8,132,30);
  pu('exp-n100a','Desmodur N 100A','HDI 缩二脲',100,22,191,10000);
  pu('exp-n3200a','Desmodur N 3200A','HDI 缩二脲',100,23,183,2500);
  pu('exp-n3400','Desmodur N 3400','HDI 低黏度交联剂',100,21.8,193,175);
  pu('exp-n3900','Desmodur ultra N 3900','HDI 低黏度交联剂',100,23.5,179,730);
  pu('exp-z4470mpax','Desmodur Z 4470 MPA/X','IPDI 三聚体',70,11.9,360,1500);
  pu('exp-l67ba','Desmodur L 67 BA','TDI',67,11.9,350,600);
  add({id:'exp-bpo',kind:'固化剂',cat:'过氧化物',grade:'过氧化苯甲酰',mfr:'通用物质',
    url:'https://www.osha.gov/chemicaldata/748',source:'OSHA · 过氧化苯甲酰',use:'自由基引发剂，供不饱和树脂固化比较。',
    kv:[['CAS','94-36-0'],['分子量','242.2'],['熔点','102.8 ℃（原表 217 ℉）'],['比重','1.33']],
    limit:'受热或污染可分解。商品常为含水或惰性载体稀释物，不能按纯品直接计量。'});
  add({id:'exp-dcp',kind:'固化剂',cat:'过氧化物',grade:'过氧化二异丙苯',mfr:'通用物质',
    url:'https://cameochemicals.noaa.gov/chemical/555',source:'NOAA CAMEO · 过氧化二异丙苯',use:'高温自由基交联剂。',
    kv:[['CAS','80-43-3'],['外观','白色粉末'],['UN 编号','3110']],
    limit:'CAMEO 未给出密度和半衰期，缺项留空。'});
  add({id:'exp-hhpa',kind:'固化剂',cat:'环氧固化剂',grade:'六氢苯酐',mfr:'通用物质',
    url:'https://www.osha.gov/chemicaldata/1026',source:'OSHA · 六氢苯酐',use:'脂环族酸酐，供环氧固化比较。',
    kv:[['CAS','85-42-7'],['分子量','154.17'],['沸点','296 ℃（原表 564.8 ℉）'],['熔点','32 ℃（原表 89.6 ℉）']],
    limit:'OSHA 页比重 5.3 与常见液体酸酐不符，本卡不采用该比重。与已收录的 MTHPA 不是同一物质。'});
  sr('SR484','辛基癸基丙烯酸酯',1,0.8826,4,1.4371,27.8,200,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR484_MDM-11095-00-AM_en_WW.pdf');
  sr('SR489 D','十三烷基丙烯酸酯',1,0.8836,7,1.4474,28.9,255,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR489%20D_MDM-11527-00-AM_en_WW.pdf');
  sr('SR395','异癸基丙烯酸酯',1,0.8836,5,1.4395,28.6,212,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR395_MDM-11088-00-AM_en_WW.pdf');
  sr('SR495 B','己内酯丙烯酸酯',1,1.1032,80,1.4637,43,344,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR495%20B_MDM-11099-00-AM_en_WW.pdf');
  sr('SR440','丙烯酸异辛酯',1,0.8826,5,1.4346,28,184,'https://americas.sartomer.arkema.com/assets/arkema/TDS_SR440_MDM-10529-00-AM_en_WW.pdf');
  add({id:'exp-acmo',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'Omnimer ACMO',mfr:'IGM Resins',
    url:'https://www.igmresins.com/en/product/omnimer_acmo',source:'IGM · Omnimer ACMO 产品页',
    use:'丙烯酰吗啉，低黏度单官能 UV 稀释单体。',
    kv:[['CAS','5117-12-4'],['黏度','14 mPa·s（25 ℃）']],
    limit:'产品页未列密度，缺项留空。与原料库中的丙烯酰吗啉条目分开，本卡按商品牌号。',vis:14});
  add({id:'exp-m284',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'MIRAMER M284',mfr:'Miwon / Rahn',
    url:'https://www.rahn-group.com/dam/jcr:79bac227-7cd3-4682-a568-42679c52b3de/lowres_182364_rahn_product-guide_en_usletter.6812bc667d67fb4393b63f8e343c5e79.pdf',
    source:'Rahn · Energy Curing Product Guide 2026',use:'聚乙二醇（300）二丙烯酸酯，用作 UV 活性稀释剂。',
    kv:[['官能度','2'],['黏度','50 mPa·s（25 ℃）'],['表面张力','41.6 mN/m'],['分子量','408 g/mol'],['折射率','1.466']],
    limit:'产品指南典型值。指南未列密度，缺项留空。与已收录的 PEGDA 200/400/600 不是同一牌号。',
    vis:50,uvF:2,surface:41.6,uvMw:408});
  add({id:'exp-vcl',kind:'活性稀释剂',cat:'UV 活性稀释剂',grade:'Omnimer VCL',mfr:'IGM Resins',
    url:'https://www.igmresins.com/en/product/omnimer_vcl',source:'IGM · Omnimer VCL 产品页',
    use:'N-乙烯基己内酰胺，用作 UV 活性稀释剂。',
    kv:[['CAS','2235-00-9'],['化学名称','N-乙烯基己内酰胺'],['分子量','139.19 g/mol']],
    limit:'产品页未列密度和黏度，缺项留空。分子量按 PubChem 对 CAS 2235-00-9 的记录。',
    mw:139.19});
  add({id:'exp-blanose',kind:'树脂',cat:'锂电粘结剂',grade:'Blanose CMC 7L',mfr:'Ashland',
    url:'https://www.ashland.com/industries/performance-specialties/adhesives-additives/blanose-cmc-7l-series',
    source:'Ashland · Blanose CMC 7L 产品页',use:'羧甲基纤维素钠，用作水性粘结剂和增稠剂。',
    kv:[['化学名称','羧甲基纤维素钠'],['干基纯度','≥99.5%']],
    limit:'产品页未列黏度牌号区间，具体黏度按供货规格复核。'});
  add({id:'exp-c65',kind:'颜料',cat:'颜料',grade:'C-NERGY SUPER C65',mfr:'Imerys',
    url:'https://www.lookpolymers.com/pdf/TIMCAL-C-NERGY-SUPER-C65-Carbon-Black-Additive.pdf',
    source:'TIMCAL / Imerys · C-NERGY SUPER C65 公开数据表汇编',use:'锂电导电炭黑。',
    kv:[['BET','62 m²/g'],['灰分','0.010%'],['铁含量','0.0020%']],
    limit:'汇编页需与厂商当期 TDS 核对。'});
  add({id:'exp-alacac',kind:'助剂',cat:'功能性助剂',grade:'乙酰丙酮铝',mfr:'Sigma-Aldrich',
    url:'https://www.sigmaaldrich.com/US/en/product/aldrich/945722',
    source:'Sigma-Aldrich · 乙酰丙酮铝产品页',use:'铝螯合物，供交联和催化比较。',
    kv:[['CAS','13963-57-0'],['分子量','324.31'],['熔点','190–193 ℃'],['沸点','315 ℃'],['密度','1.27 g/mL']],
    limit:'产品页文献值。商品纯度不同，批次需另核。',mw:324.31,rho:1.27});
  add({id:'exp-bm400b',kind:'树脂',cat:'锂电粘结剂',grade:'BM-400B',mfr:'Zeon',
    url:'https://eepower.com/new-industry-products/zeon-intros-bm-400b-lithium-ion-battery-binder/',
    source:'Zeon · BM-400B 公开产品介绍',use:'水性丁苯粘结剂，供锂电负极与 CMC 配合使用。',
    kv:[['供货形态','水性分散体'],['Tg','-5 ℃'],['热分解温度','>340 ℃（氮气）']],
    limit:'公开介绍未列固含和黏度，缺项留空。'});
  add({id:'exp-karstedt',kind:'助剂',cat:'功能性助剂',grade:'Karstedt 催化剂',mfr:'Sigma-Aldrich',
    url:'https://www.sigmaaldrich.com/SD/en/product/aldrich/479519',
    source:'Sigma-Aldrich · Karstedt 催化剂产品页',use:'铂(0)-二乙烯基四甲基二硅氧烷络合物，供硅氢加成比较。',
    kv:[['铂含量','约 2%，二甲苯溶液'],['分子量','381.48'],['密度','0.855 g/mL（25 ℃）'],['闪点','25 ℃（闭杯）']],
    limit:'所列密度和闪点对应约 2% 铂的二甲苯溶液，不是纯络合物。',rho:0.855});
  add({id:'exp-nma',kind:'固化剂',cat:'环氧固化剂',grade:'甲基纳迪克酸酐',mfr:'Dixie',
    url:'https://www.miller-stephenson.com/wp-content/uploads/sds/NMA.pdf',
    source:'Dixie · NMA SDS',use:'甲基纳迪克酸酐，供环氧固化比较。',
    kv:[['CAS','25134-21-8'],['含量','>97%'],['分子式','C10H10O3']],
    limit:'SDS 未列出密度和黏度，缺项留空。'});
  window.CHEM_PRODUCT_CATS=[...new Set(list.map(p=>p.cat))].map(cat=>({cat,n:list.filter(p=>p.cat===cat).length}));
  window.CHEM_PRODUCT_MFRS=[...new Set(list.map(p=>p.mfr))].sort().map(mfr=>({mfr,n:list.filter(p=>p.mfr===mfr).length}));
})();
