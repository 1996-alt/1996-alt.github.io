/* 基础库。原始单位见解构变量。每个物性记录均保留数值、条件、来源和网址。 */
(() => {
  const data = [
    ['tol','108-88-3',78,92.1384,383.8,-95,4,3.8,1.1,7.1,480,157.09,33.18,383.8,3920,4],
    ['xyl','1330-20-7',null,106.165],
    ['ea','141-78-6',367,88.1051,350.2,-84,-4,10,2,12.8,427,168.94,31.94,350.3,2238.54,4],
    ['bac','123-86-4',399,116.1583,399,-78,22,1.2,1.2,7.6,420,225.11,36.28,399.2,3467,6],
    ['mek','78-93-3',179,72.1057,353,-86,-9,10.5,1.8,11.5,505,158.4,31.3,352.8,2444.2,4],
    ['ace','67-64-1',87,58.0791,329.3,-95,-18,24,2.2,13,465,125.45,29.1,329.3,1804.2,3],
    ['ipa','67-63-0',554,60.095,355.5,-90,11.7,4.4,2,12,456,154.75,39.85,355.4,2006.9,4],
    ['etoh','64-17-5',44,46.0684,351.5,-114,12,5.8,3.1,27.7,400,112.4,38.56,351.5,1367.6,3],
    ['meoh','67-56-1',57,32.0419,337.8,-98,9,12.9,6,50,440,79.5,35.21,337.7,725.7,2],
    ['hex','110-54-3',279,86.1754,341.9,-95,-22,17,1.1,7.5,225,195.52,28.85,341.9,4163,7],
    ['cyc','108-94-1',425,98.143,428,-32.1,44,0.5,1.1,9.4,420,177.2,45.13,428.8,3517.6,5],
    ['pma','108-65-6',800,132.1577,null,null,42,0.5,1.5,7],
    ['nmp','872-50-4',513,99.1311,475.2,-24.4,86,0.039,1.3,9.5,245,null,null,null,2988.05,4.5],
    ['water','7732-18-5',null,18.0153]
  ];
  const basic = {};
  for (const [id,cas,no,mw,boilK,mp,fp,vp,lel,uel,ait,cpJMol,hvKJMol,tempK,combKJMol,h2o] of data) {
    const nist = (v,c) => [v,c,'NIST Chemistry WebBook','https://webbook.nist.gov/cgi/cbook.cgi?ID=C'+cas.replace(/-/g,'')+'&Units=SI&Mask=6'];
    const p = {...window.SOLVENT_PHYSICAL[cas],mw:nist(mw,'按分子式')};
    if (boilK) p.bp=nist(+((boilK-273.15).toFixed(1)),'常压，原值 '+boilK+' K');
    if (no) {
      const num=String(no).padStart(4,'0');
      const card=(v,c)=>[v,c,'ILO / WHO · ICSC '+num,'https://www.inchem.org/documents/icsc/icsc/eics'+num+'.htm'];
      const cond='空气中'+({cyc:'，100 ℃',pma:'，200 ℃'}[id]||'，资料未注明温度');
      Object.assign(p,{fp:card(fp,'闭杯'),vp:card(vp,['tol','nmp'].includes(id)?'25 ℃':'20 ℃'),lel:card(lel,cond),uel:card(uel,cond)});
      if (mp!=null) p.mp=card(mp,'熔点');
      if (ait) p.ait=card(ait,'ICSC 自燃温度');
    }
    if (cpJMol) p.cp=nist(+(cpJMol/mw).toFixed(4),'液相 '+(id==='cyc'?300:298.15)+' K，按 '+cpJMol+' J/(mol·K) 换算');
    if (hvKJMol) p.hv=nist(Math.round(hvKJMol*1000/mw),tempK+' K，按 '+hvKJMol+' kJ/mol 换算');
    if (combKJMol) p.lhv=nist(Math.round((combKJMol-44.004*h2o)*1000/mw),'估算，标准液相燃烧焓绝对值 '+combKJMol+' kJ/mol，扣除 '+h2o+' × 44.004 kJ/mol 水汽化热');
    if (id==='bac') p.lelAlt=[1.7,'另一公开值，计算采用 ICSC 1.2，须核对适用依据','CDC / NIOSH','https://www.cdc.gov/niosh/npg/npgd0072.html'];
    if (id==='xyl') {
      const s=(v,c)=>[v,c,'混合二甲苯 SDS §9','https://scl-group.com/wp-content/uploads/2023/06/MIXED-XYLENE_GB-V.121.pdf#page=5'];
      Object.assign(p,{bp:s('137–143','沸程'),mp:s(-34,'熔点 / 凝固点'),fp:s(30,'方法未列明'),vp:s('0.67–0.82','20 ℃，原值 6.7–8.2 hPa'),lel:s(1.1,'混合异构体'),uel:s(7,'混合异构体')});
    }
    if (id==='xyl') {
      const h=(v,c)=>[v,c,'NCEES · PE Fire Protection Handbook','https://engproguides.com/pe-fir-handbook-1-2.pdf#page=202'];
      p.cp=h(1.72,'二甲苯类参考，未给温度和异构体比例');
      p.hvRef=h(343,'二甲苯类参考，未给温度和异构体比例');
      p.lhv=h(40820,'手册净燃烧热 40.82 MJ/kg，组成未指定，仅为类比估计');
    }
    if (id==='pma') {
      const d=(v,c)=>[v,c,'Dow · DOWANOL™ PMA','https://www.dow.com/documents/110/110-00588-01-dowanol-pma.pdf?iframe=true#page=1'];
      Object.assign(p,{lhv:d(23800,"Dow 预测净燃烧热，25 ℃，23.8 kJ/g"),bp:d(146,'760 mmHg'),mp:d(-66,'凝固点'),rhoAlt:d(0.963,'25 ℃，计算采用 20 ℃ 密度'),fpAlt:d(45.5,'Setaflash 闭杯，商品典型值'),cp:d(1.85,'液相 25 ℃'),hv:d(296,'常压沸点'),
        ait:[315,'商品级 PGMEA','Monument Chemical · SDS §9','https://monumentchemical.com/uploads/files/SDS/propylene-glycol-monomethyl-ether-acetate-108-65-6-en.pdf?v=1769036423027#page=5']});
    }
    if (id==='nmp') {
      const e=(v,c)=>[v,c,'Eastman · NMP','https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?pn=n-methyl-2-pyrrolidone-nmp&product=71103627'];
      p.cp=e(+(175/mw).toFixed(4),'液相 20 ℃，按 0.175 kJ/(mol·K) 换算');
      const o=(v,c)=>[v,c,'ORNL · NMP 热物性','https://info.ornl.gov/sites/publications/files/Pub44642.pdf#page=50'];
      p.bpPure=o(203.85,'热负荷配套沸点 477 K，另列 NIST 沸点');
      p.hv=o(+(44450/mw).toFixed(1),'477 K，按 44.45 kJ/mol 换算');
      p.hvRef=e(Math.round(54500/mw),'20 ℃，54.5 kJ/mol，不能代作沸点汽化热');
    }
    if (id==='water') {
      const w=(v,c,url)=>[v,c,'Engineering ToolBox','https://www.engineeringtoolbox.com/'+url+'.html'];
      Object.assign(p,{bp:nist(100,'常压，取整'),mp:nist(0,'常压，取整'),vp:w(2.3393,'20 ℃','water-vapor-saturation-pressure-d_599'),
        cp:[+(75.38/mw).toFixed(4),'液相 298 K，按 75.38 J/(mol·K) 换算','NIST · JANAF','https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Table=on&Type=JANAFL'],
        hv:w(2257,'100 ℃','saturated-steam-properties-d_101')});
    }
    basic[cas]={id,props:p};
  }
  window.SOLVENT_CORE=basic;
})();
