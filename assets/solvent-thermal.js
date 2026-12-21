/* 公开物性补充。热参数用于单独核算升温与完全汽化的能量，不改变物性表的商品馏程。 */
(() => {
  'use strict';
  const nist=(id,mask)=>'https://webbook.nist.gov/cgi/cbook.cgi?ID=C'+id+'&Mask='+mask;
  const phase='https://chemicals.readthedocs.io/chemicals.phase_change.html#chemicals.phase_change.';
  const joback='https://thermo.readthedocs.io/_modules/thermo/group_contribution/joback.html';
  const products=[['NIST · CO₂(g)',nist('124389',1)],['NIST · H₂O(g)',nist('7732185',1)]];
  const round=(x,d=1)=>Number(x.toFixed(d));
  // 298.15 K，液态燃料 → CO₂(g) + H₂O(g)。各焓为 kJ/mol，结果 kJ/kg。
  const net=(mw,c,w,hGas,vap)=>1000*(393.51*c+241.826*w+hGas-vap)/mw;

  function complete(r) {
    const p=r.props,mw=p.mw[0],cas=r.cas;
    const extra=r.heatRefs={};
    const tds=(x,n)=>[x,n,...p.mw.slice(2)];
    const web=(id,mask)=>['NIST Chemistry WebBook',nist(id,mask)];
    if(cas==='1330-20-7'){
      const who=['WHO · EHC 190 参考组成','https://inchem.org/documents/ehc/ehc/ehc190.htm'];
      // 质量分数、名称、CAS（省略连字符）、液相 Cp (J/mol/K)、汽化焓所对应的 K、汽化焓 (kJ/mol)。
      const a=[
        [.4,'间二甲苯','108383',181.550,412.3,35.66],
        [.2,'邻二甲苯','95476',187.653,417.6,36.24],
        [.2,'对二甲苯','106423',181.937,411.5,35.67],
        [.2,'乙苯','100414',185.572,409.3,35.57]
      ];
      const sum=f=>a.reduce((s,x)=>s+x[0]*f(x),0);
      // 等效温度使 Cp_eq*(T_eq - Tin) 等于四组分的加权显热，不作泡点或露点。
      const cp=sum(x=>x[3]), t=sum(x=>x[3]*x[4])/cp;
      p.cpRef=p.cp;
      p.cp=[round(cp/mw,4),'298.15 K，液相比热按示例质量分数加权',...who];
      p.bpThermal=[round(t-273.15,2),'显热等效温度 Σ(wᵢ Cpᵢ Tᵢ) / Σ(wᵢ Cpᵢ)，不表示实测沸点',...who];
      p.hv=[round(1000*sum(x=>x[5])/mw),'间、邻、对二甲苯和乙苯各自近沸点汽化热按 40/20/20/20 质量比加权',...who];
      extra.cp=a.map(x=>['NIST · '+x[1]+' '+x[3]+' J/(mol·K)',nist(x[2],2)]);
      extra.hv=a.map(x=>['NIST · '+x[1]+' '+x[5]+' kJ/mol @ '+x[4]+' K',nist(x[2],4)]);
      r.dryLabel='示例组成';
      r.dryNote='按间、邻、对二甲苯和乙苯质量比 40/20/20/20 估算，忽略混合热。温度仅用于折算显热，请核对批次组成。';
    }
    if(cas==='590-01-2'){
      const book=(x,c)=>[x,c,'洛克化工网 · 物化性质 3、18、19 项','https://m.lookchem.cn/692/'];
      p.bpThermal=book(145.5,'配套参考沸点，另列 NIST 419 ± 2 K');
      p.cp=book(1.92,'20 ℃ 定压，公开汇编值');
      p.hv=book(round(39570/mw),'沸点，39.57 kJ/mol，公开汇编值');
      extra.hv=[['ChemicalBook · 供货资料对照 303.9 J/g','https://www.chemicalbook.com/SupplyInfo_2265377.htm']];
      r.dryLabel='汇编参考';
      r.dryNote='比热与沸点汽化热来自二级汇编，未见原始量热记录。请用批次数据复核。';
    }
    if(cas==='110-19-0'){
      const chris=(x,c)=>[x,c,'NOAA / USCG · CHRIS §9','https://cameochemicals.noaa.gov/chris/IBA.pdf#page=1'];
      p.bpThermal=chris(117.3,'1 atm，§9.3');
      p.hv=chris(309,'1 atm 沸点，§9.12 的 3.09 × 10⁵ J/kg');
      extra.hv=[['CHRIS · §9.12 的温度定义','https://www.suttercountyfire.org/YSHMRT/CHRIS%20MANUAL%20CIM_16465_12C.pdf#page=1628']];
      r.dryNote='按 CHRIS §9.3 与 §9.12 配套取值。';
    }
    if(cas==='2807-30-9'){
      p.lhv=[28100,'25 ℃，厂商预测净燃烧热 28.1 kJ/g','Dow · Propyl CELLOSOLVE 110-00975（存档）','https://www.yumpu.com/en/document/view/22221279/propyl-cellosolvetm-solvent-the-dow-chemical-company'];
    }
    if(cas==='108-10-1'){
      p.lhv=[Math.round(net(mw,6,6,-291.2,40.65)),'25 ℃ 液态，按 [6 × (393.51 + 241.826) − 291.2 − 40.65] kJ/mol 换算。生成水为气态，采用标准汽化焓',...web('108101',1)];
      extra.lhv=[['NIST · 标准汽化焓',nist('108101',4)],...products];
    }
    if(cas==='6881-94-3'){
      p.bpPure=[212.85,'486 ± 5 K，纯物质近似',...web('6881943',4)];
      p.cp=tds(round(75.03*4.184/mw,4),'25 ℃，按 75.03 cal/(mol·K) 换算');
      p.hv=[round((48.52+(486-480)/20*(46.41-48.52))*1000/mw),'在 480 K 的 48.52 和 500 K 的 46.41 kJ/mol 之间线性插至 486 K，约 47.89 kJ/mol','Steele 等 · 1996 表 7，第 1263 页','https://doi.org/10.1021/je9601117'];
      r.dryLabel='插值';
      r.dryNote='按纯物质常压沸点及相邻温度的汽化焓插值。';
      p.vapStd=[65.7,'298.15 K，标准汽化焓，仅用于燃烧热换算',...web('6881943',4)];
      p.hGas=[round(68.29-76.45-6*20.64-2*132.22-208.04,2),'Joback 法，1 个甲基、6 个亚甲基、2 个醚基和 1 个醇羟基','Joback 基团贡献法 · 参数与公式',joback];
    }
    if(cas==='763-69-9'){
      const tb=439.15, tc=335.8+273.15, pc=26.8*1.01325;
      p.bpThermal=[166,'760 mmHg，保留其他来源的单点和商品馏程','Monument Chemical · EEP','https://monumentchemical.com/uploads/files/TDS/eep-tds.pdf?v=1777911424269#page=1'];
      extra.bpThermal=[['Merck · 166 ℃（1013 hPa）','https://www.merckmillipore.com/INTL/en/product/Ethyl-3-ethoxypropionate%2CMDA_CHEM-843946']];
      p.cp=tds(round(68.49*4.184/mw,4),'39 ℃，按 68.49 cal/(mol·K) 换算');
      p.hv=[round(1.093*8.314462618*tb*(Math.log(pc)-1.013)/(0.93-tb/tc)/mw),'166 ℃，Riedel 关联估算，临界温度 335.8 ℃，临界压力 26.8 atm 换为 27.1551 bar','Riedel 公式与单位',phase+'Riedel'];
      p.hvAlt=tds(round(10170*4.184/mw),'原值 10170 cal/mol，温度未列明，仅供对照');
      extra.hv=[['Eastman · 临界温度和压力',p.mw[3]]];
      r.dryLabel='模型估算';
      r.dryNote='按 166 ℃ 估算汽化热。厂商表的汽化热未注明温度，仅列作对照。';
      p.vapStd=[round(45.5*((tc-298.15)/(tc-327))**0.38,3),'Watson 法，从 327 K 的 45.5 kJ/mol 估至 298.15 K，临界温度 608.95 K','Watson 温度换算',phase+'Watson'];
      extra.vapStd=[['NIST · 327 K 汽化焓',nist('763699',4)],['Eastman · 临界温度',p.mw[3]]];
      p.hGas=[round(68.29-2*76.45-4*20.64-132.22-337.92,2),'Joback 法，2 个甲基、4 个亚甲基、1 个醚基和 1 个酯基','Joback 基团贡献法 · 参数与公式',joback];
    }
    if(p.hGas){
      const isDP=cas==='6881-94-3',w=isDP?8:7;
      p.combRef=tds(isDP?-962.9:-898.7,'原表未明确生成水状态，不作为低位热值带入');
      p.lhvModel=[Math.round(net(mw,7,w,p.hGas[0],p.vapStd[0])/100)*100,
        '仅供筛算，默认关闭。25 ℃ 液态，按 [7 × 393.51 + '+w+' × 241.826 + ('+p.hGas[0]+') − '+p.vapStd[0]+'] kJ/mol 换算，水为气态。','Joback 生成焓估算',joback];
      extra.lhvModel=products;
      r.heatAudit='公开核查 · 2026-12-21。'+(isDP
        ? 'Eastman 列出燃烧热，未说明生成水状态和量热方法。NIST 公开相变表给出汽化焓，尚无可核实的实测低位热值。'
        : 'Eastman 与 Monument 列出的燃烧热相同，均未说明生成水状态。INERIS 的 32 kJ/g 是火灾条件数据。未核实到可直接用于本表的实测低位热值。');
      extra.combRef=[['NIST · 仅核对相变数据',nist(isDP?'6881943':'763699',4)]];
      if(!isDP){
        p.fireHeat=[32,'火灾条件下的分类数据，涉及燃烧效率。未用于标准低位热值或释热计算','INERIS · NFPA 30B 数据表','https://www.ineris.fr/sites/default/files/contribution/Documents/aerosol.pdf#page=61'];
        extra.combRef.push(['Monument · 原表燃烧热',p.bpThermal[3]]);
      }
    }
  }
  function heat(s,mode){
    return s.lhv || (mode==='estimate'?s.props.lhvModel?.[0]:null) || null;
  }
  function selector(when){
    return {k:'heatMode',type:'select',label:'低位热值缺项处理',def:'known',when,
      options:[['known','跳过缺项，保留浓度计算'],['estimate','允许 DP / EEP 模型估算（仅供筛算）']]};
  }
  window.SolventThermal={complete,heat,selector};
})();
