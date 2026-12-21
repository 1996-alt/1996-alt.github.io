/* 仅追加到原清单末尾，保留旧 RTO 索引。每个数值均携带条件和公开出处。 */
(() => {
  'use strict';
  const source=(name,url)=>(x,condition)=>[x,condition,name,url];
  const nist=(cas,mask)=>source('NIST Chemistry WebBook','https://webbook.nist.gov/cgi/cbook.cgi?ID=C'+cas.replaceAll('-','')+'&Mask='+mask);
  const icsc=no=>source('ILO / WHO · ICSC '+no,'https://www.inchem.org/documents/icsc/icsc/eics'+no+'.htm');
  const air='空气中，未注明试验温度';
  const rate='乙酸正丁酯 = 1';
  function add(cas,name,alias,use,limit,props){
    window.SOLVENT_EXTENDED[cas]=props;
    window.EXTRA_SOLVENTS.push({kind:'溶剂',name,cas,alias,use,limit,source:props.rho[2],url:props.rho[3]});
  }
  function pure(cas,mw,cp,comb,w,bp,hv,temp,no,mp,fp,vp,ait,lel,uel){
    const c=nist(cas,2),v=nist(cas,4),i=icsc(no);
    const p={
      mw:c(mw,'摩尔质量'),mp:i(mp,'熔点'),fp:i(fp,'闭杯'),ait:i(ait,'自燃温度'),
      vp:i(vp,cas==='68-12-2'?'25 ℃':'20 ℃'),
      cp:c(+(cp/mw).toFixed(4),'液相 '+(cas==='57-55-6'?'298':'298.15')+' K，按 '+cp+' J/(mol·K) 换算'),
      lhv:c(Math.round((comb-w*44.004)*1000/mw),'25 ℃ 估算，标准液相燃烧焓绝对值 '+comb+' kJ/mol，扣除 '+w+' × 44.004 kJ/mol 水汽化热')
    };
    if(lel)Object.assign(p,{lel:i(lel,air),uel:i(uel,air)});
    if(bp)Object.assign(p,{bp:v(+(bp-273.15).toFixed(2),'常压，原值 '+bp+' K'),hv:v(+(hv*1000/mw).toFixed(1),temp+' K，按 '+hv+' kJ/mol 换算')});
    return p;
  }
  const merck=(name,id)=>source('Merck · '+id,'https://www.merckmillipore.com/INTL/en/product/'+name+'%2CMDA_CHEM-'+id);
  add('142-82-5','正庚烷','n-Heptane / nC7 / 庚烷','非极性烃类溶剂，供橡胶压敏胶和清洗溶剂选型比较。','限正庚烷。工业庚烷和溶剂油可能含其他烃类，需另核组成。',{
    ...pure('142-82-5',100.2019,224.64,4817,8,371.5,31.77,371.6,'0657',-90.7,-7,4.6,220,0.8,6.7),
    rho:icsc('0657')(0.68,'20 ℃，原表 0.68 g/mL'),
    vis:source('NIST · 正构烷烃推荐值，表 9','https://www.nist.gov/system/files/documents/srd/jpcrd468.pdf#page=9')(.389,'25 ℃，估计不确定度 0.4%'),
    ev:source('USA Lab · 正庚烷 SDS §9','https://help.usalab.com/knowledge-base/n-heptane-safety-data-sheet')(3.18,'乙酸丁酯 = 1，SDS 未列温度')
  });
  const thf=source('THF · Cole-Parmer 收录 SDS §9','https://pim-resources.coleparmer.com/sds/96564.pdf#page=2');
  add('109-99-9','四氢呋喃','THF / Tetrahydrofuran / 氧杂环戊烷','用于比较聚氨酯、PVC 等材料的溶解与快干特性。','可形成过氧化物。物性以所列来源为准，含水量、稳定剂和牌号需另核。',{
    ...pure('109-99-9',72.1057,124.1,2505.8,4,339,29.81,339.1,'0578',-108.5,-14.5,19.3,321,2,11.8),
    rho:merck('Tetrahydrofuran','108101')(.89,'20 ℃'),vis:thf(.55,'20 ℃，原表 cP'),ev:thf(8,rate)
  });
  const dmf=source('NOAA · CHRIS DMF §9','https://cameochemicals.noaa.gov/chris/DMF.pdf#page=1');
  const cdc=source('CDC / NIOSH · DMF','https://www.cdc.gov/niosh/npg/npgd0226.html');
  add('68-12-2','N,N-二甲基甲酰胺','DMF / DMFA / N,N-Dimethylformamide / 二甲基甲酰胺','极性非质子溶剂，供聚氨酯溶液及膜材料研究比较。','有生殖毒性风险，使用前核对 SDS 和适用限制。LEL 对应 100 ℃。相对挥发速率为汇编参考值。',{
    ...pure('68-12-2',73.0938,148.36,1941.6,3.5,null,null,null,'0457',-61,58,.49,440),
    rho:merck('NN-Dimethylformamide','103034')(.944,'25 ℃'),
    vis:source('EGT · DI1074','https://shop.egtchemie.ch/getfile/DI1074_TDS_EN.pdf#page=1')(.8,'20 ℃，GC 级'),
    ev:source('Stenutz · DMF 物性汇编','https://www.stenutz.eu/chem/solv6.php?name=N%2CN-dimethylformamide')(.2,'乙酸丁酯 = 1，筛选参考'),
    bp:dmf(153,'1 atm，§9.3'),hv:dmf(578,'1 atm 沸点，§9.12 的 5.78 × 10⁵ J/kg'),
    lel:cdc(2.2,'空气中 212 ℉（100 ℃）'),uel:cdc(15.2,'原表未单列上限温度')
  });
  const pg=source('Dow · A Guide to Glycols，第 7–8 页','https://www.dow.com/documents/117/117-01682-01-a-guide-to-glycols.pdf?iframe=true#page=7');
  const pgt=source('Dow · 工业级丙二醇技术表（存档）','https://www.kleenfix.com/wp-content/uploads/2021/12/PG-PDS.pdf#page=1');
  add('57-55-6','1,2-丙二醇','PG / MPG / Propylene glycol / 丙二醇','水性油墨与涂层中可作为保湿、调节开放时间的共溶剂。','吸湿且挥发慢。仅在确认完全挥发时使用挥发组分换算，实际残留需实测。',{
    ...pure('57-55-6',76.0944,189.9,1822.9,4,460,52,460,'0321',-59,101,.0106,420,2.6,12.6),
    rho:pg(1.032,'25 ℃'),ev:pg(.0157,rate),vis:pgt(48.6,'25 ℃，工业级'),st:pgt(36,'25 ℃，工业级'),
    hvRef:pgt(+(67000/76.0944).toFixed(1),'25 ℃，67 kJ/mol，仅作对照')
  });
  function ether(cas,name,abbr,en,use,url,archive,a){
    const [mw,bp,rho,rho20,ev,fp,vis,old,vp,cp,hv,net,lel]=a;
    const d=source('Dow · DOWANOL™ '+abbr,'https://www.dow.com/en-us/pdp.dowanol-'+url+'.html');
    const t=source(abbr==='TPM'?'WO2015155646A1 · Dow TPM 物性表':'Dow · '+abbr+' 技术表（存档）',archive);
    const p={mw:d(mw,'商品摩尔质量'),bp:d(bp,'760 mmHg'),rho:d(rho,'25 ℃'),rhoAlt:t(rho20,'20 ℃，计算采用现行产品页 25 ℃ 密度'),
      ev:d(ev,rate),fp:d(fp,'闭杯'),vis:d(vis,'25 ℃，现行产品页，原表 cP'),
      vp:d(+(vp*101.325/760).toPrecision(4),'20 ℃，原值 '+vp+' mmHg'),
      cp:t(cp,'液相 25 ℃，J/(g·℃) 与 kJ/(kg·K) 数值相同'),hv:t(hv,'常压沸点，原表 J/g'),
      lhv:t(Math.round(net*1000),'25 ℃，厂商预测净燃烧热 '+net+' kJ/g'),lel:t(lel,'空气中，25 ℃')};
    if(old)p.visAlt=t(old,'25 ℃，旧技术表。仅供对照，计算用现行产品页');
    let limit='热物性为商品典型值。水性体系需另核残留，不能据挥发指数直接预测干燥时间。';
    if(abbr==='DPnP'){
      p.lel=source('Dow · DPnP 技术表第 2 页（存档）',archive.replace('#page=1','#page=2'))(lel,'空气中，25 ℃');
      p.mp=d('<−75','凝固点');
    }
    if(abbr==='TPM'){
      p.mp=d(-78,'凝固点');
      p.lel=t(.7,air);
      p.uel=t(14.8,air);
      p.lelAlt=icsc('1751')(1.1,'空气中，ICSC 另列上限 7 vol%。计算采用所列商品参考值');
      limit='商品参考 LEL 0.7 vol%，ICSC 为 1.1 vol%。需用当前牌号 SDS 核实。高沸点溶剂可能残留。';
    }
    add(cas,name,abbr+' / '+en,use,limit,p);
  }
  ether('1569-01-3','丙二醇正丙醚','PnP','Propylene glycol n-propyl ether','水性涂层共溶剂，用于平衡水相相容性和挥发速度。','pnp-glycol-ether.40614z','https://www.yumpu.com/en/document/view/22221269/dowanol-pnp-hedinger',[118.2,149,.880,.885,.21,48,2.4,4.4,1.53,1.98,369,30,1.1]);
  ether('29911-27-1','二丙二醇正丙醚','DPnP','Dipropylene glycol n-propyl ether','水性涂层中用于成膜和开放时间比较。','dpnp-glycol-ether.41173z','https://yangpin.shop/file202308d594d3643ceb3385.pdf#page=1',[176.2,213,.916,.921,.014,88,3.9,11.4,.08,1.94,265,29.7,.68]);
  ether('25498-49-1','三丙二醇甲醚','TPM','Tripropylene glycol methyl ether','慢挥发共溶剂，用于流平与开放时间比较。','tpm-glycol-ether.115897z','https://patents.google.com/patent/WO2015155646A1/en',[206.3,243,.962,.966,.0026,121,5.5,null,.01,2.12,210,27.8,.7]);
})();
