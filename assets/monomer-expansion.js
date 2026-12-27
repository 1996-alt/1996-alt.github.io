/* 仅向 CHEM_MONOMERS 末尾追加。分子量取 PubChem；其余物性只写已核对的公开值。 */
(() => {
  'use strict';
  const pub=cas=>(v,c)=>[v,c,'PubChem PUG REST · CAS '+cas,'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/xref/RN/'+cas+'/property/MolecularWeight,Title/JSON'];
  const osha=(id,name)=> (v,c)=>[v,c,'OSHA · '+name,'https://www.osha.gov/chemicaldata/'+id];
  const mono='单体或前驱体，PubChem 分子量';
  function add(n,en,cas,role,limit,props){
    window.CHEM_MONOMERS.push({n,en,cas,role,limit,props});
  }
  add('N-乙烯基吡咯烷酮','NVP / N-Vinyl-2-pyrrolidone','88-12-0','水溶性乙烯基单体，供吡咯烷酮聚合物选材。','OSHA 页面把该物质写成白色粉末，与常见液态供货描述不一致，本卡不采用该页密度和沸点。',{
    mw:pub('88-12-0')(111.14,mono)
  });
  add('丙烯酰吗啉','ACMO / Acryloylmorpholine','5117-12-4','水溶性丙烯酰胺类单体，供 UV 和水性体系比较。','公开职业卫生库未给出可核对密度，缺项留空。',{
    mw:pub('5117-12-4')(141.17,mono)
  });
  add('丙烯酰胺','Acrylamide / 2-丙烯酰胺','79-06-1','水溶性乙烯基单体，供絮凝剂和水性聚合物比较。','固体。OSHA 比重未注明温度。',{
    mw:osha('686','丙烯酰胺')(71.1,'分子量'),
    rho:osha('686','丙烯酰胺')(1.12,'比重，温度未注明'),
    mp:osha('686','丙烯酰胺')(84.4,'原表 184 ℉')
  });
  add('双丙酮丙烯酰胺','DAAM / Diacetone acrylamide','2873-97-4','含酮羰基单体，供室温交联乳液比较。','公开职业卫生库未给出可核对密度，缺项留空。',{
    mw:pub('2873-97-4')(169.22,mono)
  });
  add('衣康酸','Itaconic acid / 亚甲基丁二酸','97-65-4','生物基不饱和二元酸，供水性树脂引入羧基。','固体酸，不按液体单体密度取值。',{
    mw:pub('97-65-4')(130.1,mono)
  });
  const mah=osha('81','马来酸酐');
  add('马来酸酐','Maleic anhydride / 顺丁烯二酸酐','108-31-6','不饱和酸酐，供不饱和聚酯和接枝改性。','PubChem 按 CAS 检索会同时返回琥珀酸酐，本卡分子量按 OSHA 的 98.06。',{
    mw:mah(98.06,'分子量'),rho:mah(1.43,'比重，原表 59 ℉'),
    bp:mah(202.2,'原表 396 ℉'),mp:mah(52.8,'原表 127 ℉'),fp:mah(103.3,'原表 218 ℉')
  });
  add('双酚 A','BPA / Bisphenol A','80-05-7','环氧和聚碳酸酯前驱体。','固体，不按液体单体使用。',{
    mw:pub('80-05-7')(228.29,mono)
  });
  add('六亚甲基二异氰酸酯','HDI / Hexamethylene diisocyanate','822-06-0','脂肪族二异氰酸酯单体，供聚氨酯预聚体比较。','与已收录的 HDI 三聚体牌号不是同一物质。',{
    mw:pub('822-06-0')(168.19,mono)
  });
  const ipdi=osha('369','异佛尔酮二异氰酸酯');
  add('异佛尔酮二异氰酸酯','IPDI / Isophorone diisocyanate','4098-71-9','脂环族二异氰酸酯，供耐候聚氨酯比较。','沸点在 OSHA 页未列出，缺项留空。',{
    mw:ipdi(222.3,'分子量'),rho:ipdi(1.06,'比重，温度未注明'),
    mp:ipdi(-60,'原表 -76 ℉'),fp:ipdi(155,'原表 311 ℉')
  });
  add('二苯基甲烷二异氰酸酯','MDI / 4,4′-MDI','101-68-8','芳香族二异氰酸酯，供聚氨酯硬段比较。','商品常为异构体混合物，本卡按 4,4′-MDI 的 CAS。',{
    mw:pub('101-68-8')(250.25,mono)
  });
  add('2,4-甲苯二异氰酸酯','2,4-TDI / Toluene-2,4-diisocyanate','584-84-9','芳香族二异氰酸酯单体。','PubChem 按 CAS 检索会同时返回 2,6-TDI，本卡按名称核对为 2,4-TDI。商品 TDI 常为异构体混合物。',{
    mw:pub('584-84-9')(174.16,mono)
  });
  add('聚四氢呋喃','PTMEG / Poly(tetramethylene ether) glycol','25190-06-1','聚醚多元醇，供聚氨酯软段比较。','聚合物分子量随牌号变化。PubChem 按该 CAS 会误配到小分子，本卡不写单一分子量。',{
    mw:['随牌号变化','聚合物，无单一摩尔质量','PubChem · PTMEG CAS 核对说明','https://pubchem.ncbi.nlm.nih.gov/#query=25190-06-1']
  });
  add('聚乙二醇','PEG / Polyethylene glycol','25322-68-3','聚醚多元醇，供亲水改性和聚氨酯比较。','聚合物分子量随牌号变化，本卡不写单一分子量。',{
    mw:['随牌号变化','聚合物，无单一摩尔质量','PubChem · PEG CAS 核对说明','https://pubchem.ncbi.nlm.nih.gov/#query=25322-68-3']
  });
  add('聚丙二醇','PPG / Polypropylene glycol','25322-69-4','聚醚多元醇，供聚氨酯软段比较。','聚合物分子量随牌号变化，本卡不写单一分子量。',{
    mw:['随牌号变化','聚合物，无单一摩尔质量','PubChem · PPG CAS 核对说明','https://pubchem.ncbi.nlm.nih.gov/#query=25322-69-4']
  });
  add('ε-己内酯','epsilon-Caprolactone / 6-己内酯','502-44-3','开环聚合单体，供聚己内酯多元醇比较。','与己内酰胺不是同一物质。',{
    mw:pub('502-44-3')(114.14,mono)
  });
  add('1,4-丁二醇','BDO / 1,4-Butanediol','110-63-4','扩链剂和聚酯多元醇原料。','吸湿。公开职业卫生库本次未摘到密度，缺项留空。',{
    mw:pub('110-63-4')(90.12,mono)
  });
  add('1,6-己二醇','HDO / 1,6-Hexanediol','629-11-8','聚酯和聚氨酯扩链原料。','固体或低熔点物料，批次熔点需另核。',{
    mw:pub('629-11-8')(118.17,mono)
  });
  add('新戊二醇','NPG / Neopentyl glycol','126-30-7','聚酯多元醇原料，供耐水解比较。','固体二元醇。',{
    mw:pub('126-30-7')(104.15,mono)
  });
  add('三羟甲基丙烷','TMP / Trimethylolpropane','77-99-6','三官能多元醇，供聚酯和聚氨酯交联比较。','固体。',{
    mw:pub('77-99-6')(134.17,mono)
  });
  const pe=osha('140','季戊四醇');
  add('季戊四醇','Pentaerythritol / PE','115-77-5','四官能多元醇，供醇酸和辐射固化原料比较。','固体，OSHA 记为升华。',{
    mw:pe(136.2,'分子量'),rho:pe(1.38,'比重，温度未注明')
  });
  add('乙烯基三甲氧基硅烷','VTMS / Vinyltrimethoxysilane','2768-02-7','乙烯基硅烷单体，供湿气交联比较。','PubChem 按 CAS 检索会同时返回乙烯基三乙氧基硅烷，本卡按名称核对分子量为 148.23。',{
    mw:pub('2768-02-7')(148.23,mono)
  });
  add('乙烯基三乙氧基硅烷','VTES / Vinyltriethoxysilane','78-08-0','乙烯基硅烷单体，供湿气交联比较。','与乙烯基三甲氧基硅烷不是同一物质。',{
    mw:pub('78-08-0')(190.31,mono)
  });
})();
