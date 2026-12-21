/* IGM 7.1 与 Sartomer 各牌号公开表。空值不从邻近产品补推。 */
window.extendUV=function(list,add){
  'use strict';
  const guide8=page=>'https://www.igmresins.com/PDF/IGM_General_Product_Guide_8.pdf#page='+page;
  const igm=page=>'https://igmresins.com/PDF/IGM_General_Product_Guide_7_1.pdf#page='+page;
  function mixture(kv,part,pct){
    if(!part)return {};
    kv.push(['已含组分',part+(pct?' · '+pct+'%':' · 比例待核实')]);
    return pct?{part,partPct:pct}:{};
  }
  // 页码、牌号、CAS、摩尔质量、熔程或状态、吸收峰、类型、复配成分及含量
  const initiators=[
    [4,"819","162881-26-7",418.5,[127,133],[237,275,380],"BAPO 双酰基膦氧化物"],
    [4,"TPO","75980-60-8",348.4,[91,94],[275,379],"酰基膦氧化物"],
    [4,"TPO-L","84434-11-7",316.4,"",[230,275,370],"酰基次膦酸酯"],
    [4,"403","145052-34-2",490.5,[105,119],[300,350],"双酰基膦氧化物"],
    [4,"1173","7473-98-5",164.2,"",[244,330],"α-羟基酮"],
    [4,"184","947-19-3",204.3,[44,50],[243,331],"α-羟基酮"],
    [4,"127","474510-57-1",340.4,[82,90],[243,332],"α-羟基酮"],
    [4,"601","71868-15-0",342.4,"≥96",[275],"双官能 α-羟基酮"],
    [4,"2959","106797-53-9",224.3,[86,90],[274,330],"α-羟基酮"],
    [4,"379","119344-86-4",380.5,[88,93],[233,320],"α-氨基酮"],
    [4,"389","119312-76-4",364.3,[71,80],[333],"α-氨基酮"],
    [4,"819 DW","",null,"",[237,275,380],"BAPO 水分散体，有效成分 45%"],
    [4,"4265","",null,"",[239,275,379],"TPO 与 1173 复配","TPO",50],
    [4,"1700","",null,"",[244,300,350],"403 与 1173 复配","403",25],
    [4,"1870","",null,"≥97",[243,300,350],"403 与 184 复配","403",70],
    [4,"1000","",null,"",[280,325],"1173 与 184 复配","1173",80],
    [4,"2100","",null,"",[220,275,370],"819 与 TPO-L 复配"],
    [4,"2022","",null,"",[245,285,370],"1173、TPO-L 与 819 复配"],
    [4,"369","119313-12-1",366.5,[110,114],[232,323],"α-氨基酮"],
    [5,"907","71868-10-5",279.4,[73,76],[230,303],"α-氨基酮"],
    [5,"BDK","24650-42-8",256.3,[64,67],[252,325],"苯偶酰双甲醚 651"],
    [5,"DETX","82799-44-8",268.4,[71,74],[261,385],"二乙基硫杂蒽酮"],
    [5,"ITX","5495-84-1",254.3,[70,76],[255,384],"异丙基硫杂蒽酮"],
    [5,"MBF","15206-55-0",164.2,"",[255,325],"苯甲酰甲酸甲酯"],
    [5,"BP Flakes","119-61-9",182.2,[45,49],[251,333],"二苯甲酮"],
    [5,"4MBZ Flakes","134-84-9",196.3,[54,58],[245,330],"4-甲基二苯甲酮"],
    [5,"4PBZ","2128-93-0",258.3,[99,103],[285],"4-苯基二苯甲酮"],
    [5,"OMBB","606-28-0",240.3,[48,54],[253,282],"邻苯甲酰苯甲酸甲酯"],
    [5,"BMS","83846-85-9",304.4,[75,85],[252,325],"二苯甲酮类"],
    [5,"Esacure 3644","",null,[68,71],[325,375],"酮香豆素"],
    [5,"81","",null,"",[255,330],"二苯甲酮衍生物复配"],
    [5,"754","",null,"",[260,340],"芳香族乙醛酸酯复配"],
    [5,"500","",null,"",[248,338],"BP 与 184 复配","BP",50],
    [6,"1315","478556-66-0",412.49,[120,130],[330],"肟酯"],
    [6,"784","125051-32-3",534.4,[165,170],[398,470],"钛络合物"],
    [6,"EDB","10287-53-3",193.2,[62,68],[228,308],"胺类助引发剂"],
    [6,"EHA","21245-02-3",277.4,"",[312],"胺类助引发剂"],
    [6,"Esacure A 198","925246-00-0",413.5,[90,96],[315],"胺类助引发剂"],
    [5,"991","75005-95-7",414.5,"",[290],"联苯甲酰苯甲酸酯"],
    [5,"Esacure 563","2842046-85-7",390.1,"85",[365,395],"芳香族乙醛酸酯"],
    [5,"540","",null,"",[245],"复配型"],
    [6,"1314","253585-83-0",445.6,[42,45],[330],"肟酯"],
    [6,"1316","2307706-59-6",445.6,[100,120],[330],"肟酯"],
    [4,"Esacure 803","",null,"",[239,301,370],"双酰基膦氧化物类"],
    [4,"Esacure 805","",null,"",[237,302,371],"双酰基膦氧化物类"],
    [4,"2509","",null,"",[243,331],"α-羟基酮复配"],
    [4,"Esacure KIP 100 F","",null,"",[260],"低聚 α-羟基酮与羟基酮单体复配","低聚 α-羟基酮",70],
    [5,"Esacure TZM","",null,"",[320,260],"BP 与 4-甲基二苯甲酮复配","BP",50],
    [5,"Esacure TZT","",null,"",[250,330],"三甲基二苯甲酮和甲基二苯甲酮共熔混合物"],
    [6,"1312","1546704-29-3",353.4,[94,100],[355],"肟酯"]
  ];
  for(const [page,code,cas,mw,melt,peaks,desc,part,pct] of initiators){
    const grade=code.startsWith('Esacure')?code:'Omnirad '+code;
    const co=desc.includes('助引发剂'),active=code==='819 DW'?45:null;
    const kv=[['吸收峰 λmax',peaks.join(' / ')+' nm']];
    if(mw)kv.push(['摩尔质量',mw+' g/mol']);
    if(Array.isArray(melt))kv.push(['熔程',melt.join('–')+' ℃']);
    else kv.push(melt?['熔点',melt+' ℃']:['形态','室温液体']);
    if(active)kv.push(['有效成分',active+'%（分散体）']);
    if(['1173','184','907'].includes(code))kv.push(['目录标记',grade+' (D)']);
    const alias=[code,code==='819'?'BAPO':'',code==='BDK'?'651':'',code.includes('Flakes')?code.split(' ')[0]:''].filter(Boolean).join(' / ');
    const data={cas,alias,mw,peaks,active,pureCas:cas,...mixture(kv,part,pct)};
    if(Array.isArray(melt))data.meltRange=melt;
    add('光引发剂',co?'UV 助引发剂':'UV 光引发剂',grade,'IGM Resins',code==='4265'?igm(page):guide8(page),
      desc+' · '+(co?'用于协同引发，不能单独视为主引发剂。':'光固化体系光谱初筛。'),kv,
      'IGM '+(code==='4265'?'7.1':'8')+' 第 '+page+' 页。吸收峰随介质变化，不能据此指定灯源、用量或固化剂量。按用途核对当地法规和最新产品资料。',data);
  }
  function liquid(f,rho,vis,temp,ri,surface){
    const kv=[];
    if(f)kv.push(['标称官能度',String(f)]);
    if(rho)kv.push(['供货态密度',rho+' g/mL（25 ℃）']);
    if(vis)kv.push(['典型黏度',vis+' mPa·s（'+temp+' ℃）']);
    if(ri)kv.push(['折射率',ri+'（25 ℃）']);
    if(surface)kv.push(['表面张力',surface+' mN/m（20 ℃）']);
    return kv;
  }
  const caution='仅供货态典型值，黏度比较须核对温度及测法。不能直接代替混合涂液参数、干膜密度或留膜率。';
  // 牌号、化学类别、官能度、25 ℃ 密度及黏度、折射率、20 ℃ 表面张力、TDS、单体分子量与缩写或树脂预混信息
  const sartomer=[
    ["SR9003 B","丙氧基化（2）新戊二醇二丙烯酸酯",2,1.008,15,1.4464,32,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR9003%20B_MDM-11549-00-AM_en_WW.pdf#page=1",328,"PO2-NPGDA"],
    ["SR285","四氢呋喃丙烯酸酯",1,1.0731,6,1.4577,36.1,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR285_MDM-10442-00-AM_en_WW.pdf#page=1",156,"THFA"],
    ["SR256","2-(2-乙氧基乙氧基)乙基丙烯酸酯",1,1.016,6,1.4366,32,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR256_MDM-11066-00-AM_en_WW.pdf#page=1",188,"EOEOEA"],
    ["SR531","环三羟甲基丙烷缩甲醛丙烯酸酯",1,1.0932,15,1.462,33,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR531_MDM-11104-00-AM_en_WW.pdf#page=1",200,"CTFA"],
    ["SR339","苯氧乙基丙烯酸酯",1,1.1062,12,1.516,39,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR339_MDM-11477-00-AM_en_WW.pdf#page=1",192,"PHEA"],
    ["SR833 S","三环癸烷二甲醇二丙烯酸酯",2,1.1032,130,1.5,37.9,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_MonomerAcrylates_US/p/MDM-11110-00-AM/TDS_SR833%20S_MDM-11110-00-AM_en_WW.pdf#page=1",304,"TCDDA"],
    ["SR595","1,10-癸二醇二丙烯酸酯",2,0.9708,15,1.4573,33,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR595_MDM-11136-00-AM_en_WW.pdf#page=1",282,""],
    ["SR494","乙氧基化（4）季戊四醇四丙烯酸酯",4,1.1313,150,1.4711,38,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR494_MDM-11098-00-AM_en_WW.pdf#page=1",569,""],
    ["SR295","季戊四醇四丙烯酸酯",4,1.1825,342,1.4847,40,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR295_MDM-11070-00-AM_en_WW.pdf#page=1",352,"PETTA"],
    ["SR399","双季戊四醇六丙烯酸酯",5,1.1955,13600,1.4885,40,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR399_MDM-11089-00-AM_en_WW.pdf#page=1",525,"DPHA"],
    ["SR399 LV","低黏双季戊四醇五丙烯酸酯",5,1.1955,7000,1.4885,40,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR399%20LV_MDM-11091-00-AM_en_WW.pdf#page=1",525,""],
    ["SR355","双三羟甲基丙烷四丙烯酸酯",4,1.013,600,1.4758,36,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR355_MDM-11086-00-AM_en_WW.pdf#page=1",467,""],
    ["SR454","乙氧基化（3）三羟甲基丙烷三丙烯酸酯",3,1.1062,110,1.4689,40,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR454_MDM-11094-00-AM_en_WW.pdf#page=1",429,"TMP(3EO)TA"],
    ["SR350","三羟甲基丙烷三甲基丙烯酸酯",3,1.0641,44,1.4701,34,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR350_MDM-11081-00-AM_en_WW.pdf#page=1",338,"TMPTMA"],
    ["SR344","聚乙二醇（400）二丙烯酸酯",2,1.1203,57,1.4655,43,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR344_MDM-11074-00-AM_en_WW.pdf#page=1",508,"PEGDA 400"],
    ["SR610","聚乙二醇（600）二丙烯酸酯",2,1.1203,90,1.4676,44,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR610_MDM-11109-00-AM_en_WW.pdf#page=1",708,"PEGDA 600"],
    ["SR259","聚乙二醇（200）二丙烯酸酯",2,1.1253,25,1.4639,39,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR259_MDM-11067-00-AM_en_WW.pdf#page=1",308,"PEGDA 200"],
    ["SR335","丙烯酸月桂酯",1,0.8776,6,1.4416,30.3,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR335_MDM-11072-00-AM_en_WW.pdf#page=1",240,"LA"],
    ["SR213","1,4-丁二醇二丙烯酸酯",2,1.0571,8,1.4535,36,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR213_MDM-11447-00-AM_en_WW.pdf#page=1",198,"BDDA"],
    ["SR206","乙二醇二甲基丙烯酸酯",2,1.0521,6,1.4522,33,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR206_MDM-11053-00-AM_en_WW.pdf#page=1",198,"EGDMA"],
    ["SR205","三乙二醇二甲基丙烯酸酯",2,1.0731,11,1.458,37,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR205_MDM-11051-00-AM_en_WW.pdf#page=1",286,"TEGDMA"],
    ["SR268","四乙二醇二丙烯酸酯",2,1.1173,20,1.4621,40,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR268_MDM-10434-00-AM_en_WW.pdf#page=1",302,""],
    ["SR506","丙烯酸异冰片酯",1,0.9899,8,1.4738,32,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR506_MDM-11601-00-AM_en_WW.pdf#page=1",208,"IBOA"],
    ["SR238 B","1,6-己二醇二丙烯酸酯",2,1.023,8,1.4607,35,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR238%20B_MDM-11453-00-AM_en_WW.pdf#page=1",226,"HDDA"],
    ["SR351 H","三羟甲基丙烷三丙烯酸酯",3,1.105,106,1.4723,36,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR351%20H_MDM-11497-00-AM_en_WW.pdf#page=1",296,"TMPTA"],
    ["SR306 F","三丙二醇二丙烯酸酯",2,1.0411,15,1.4485,33,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR306%20F_MDM-10462-00-AM_en_WW.pdf#page=1",300,"TPGDA"],
    ["SR508","二丙二醇二丙烯酸酯",2,1.0551,10,1.4502,31.7,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR508_MDM-10557-00-AM_en_WW.pdf#page=1",242,"DPGDA"],
    ["SR9020","丙氧基化（3）甘油三丙烯酸酯",3,1.0922,95,1.4605,36,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR9020_MDM-11111-00-AM_en_WW.pdf#page=1",422,"GPTA"],
    ["SR9035","乙氧基化（15）三羟甲基丙烷三丙烯酸酯",3,1.1163,168,1.4695,42,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_MonomerAcrylates_US/p/MDM-11112-00-AM/TDS_SR9035_MDM-11112-00-AM_en_WW.pdf#page=1",945,""],
    ["SR492","丙氧基化（3）三羟甲基丙烷三丙烯酸酯",3,1.0531,90,1.459,34,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR492_MDM-11096-00-AM_en_WW.pdf#page=1",471,""],
    ["SR349","乙氧基化（3）双酚 A 二丙烯酸酯",2,1.1484,1600,1.5425,44,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR349_MDM-11079-00-AM_en_WW.pdf#page=1",469,""],
    ["SR368 D","异氰脲酸三（2-羟乙基）酯三丙烯酸酯",3,1.1614,330,1.4799,37,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_MonomerAcrylates_US/p/MDM-11506-00-AM/TDS_SR368%20D_MDM-11506-00-AM_en_WW.pdf#page=1",null,""],
    ["SR420","3,3,5-三甲基环己基丙烯酸酯",1,0.9327,6,1.4453,27.3,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR420_MDM-10524-00-AM_en_WW.pdf#page=1",195,""],
    ["SR9209 A","乙氧基化（2）新戊二醇二丙烯酸酯",2,1.0481,15,1.4533,35,"https://americas.sartomer.arkema.com/assets/arkema/TDS_SR9209%20A_MDM-11563-00-AM_en_WW.pdf#page=1",286,""],
    ["CN104A80Z","双酚 A 环氧丙烯酸酯",2,1.1684,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN104A80Z_MDM-11144-00-AM_en_WW.pdf#page=1","TPGDA",20],
    ["CN104D80","双酚 A 环氧丙烯酸酯",2,1.1734,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN104D80_MDM-11004-00-AM_en_WW.pdf#page=1","GPTA",20],
    ["CN104A75","双酚 A 环氧丙烯酸酯",2,1.1534,16000,1.526,36.4,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN104A75_MDM-11143-00-AM_en_WW.pdf#page=1","TPGDA",25],
    ["CN120A75","双酚 A 环氧丙烯酸酯",2,1.03,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN120A75_MDM-11157-00-AM_en_WW.pdf#page=1","TPGDA",25],
    ["CN120C80","双酚 A 环氧丙烯酸酯",2,1.1434,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN120C80_MDM-11163-00-AM_en_WW.pdf#page=1","TMPTA",20],
    ["CN120D80","双酚 A 环氧丙烯酸酯",2,1.1413,null,1.5359,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN120D80_MDM-11164-00-AM_en_WW.pdf#page=1","GPTA",20],
    ["CN9006","脂肪族聚氨酯丙烯酸酯",6,1.1935,null,1.493,37,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN9006_MDM-11225-00-AM_en_WW.pdf#page=1"],
    ["CN9010","脂肪族聚氨酯丙烯酸酯",null,1.2045,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN9010_MDM-11227-00-AM_en_WW.pdf#page=1"],
    ["CN996","脂肪族聚氨酯丙烯酸酯",2,1.019,null,1.492,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN996_MDM-11032-00-AM_en_WW.pdf#page=1"],
    ["CN991","聚酯型脂肪族聚氨酯丙烯酸酯",2,1.1072,8500,1.488,37.3,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_Urethane_US/p/MDM-11030-00-AM/TDS_CN991_MDM-11030-00-AM_en_WW.pdf#page=1"],
    ["CN2302","超支化聚酯丙烯酸酯","15+",1.1333,300,1.473,38,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN2302_MDM-10401-00-AM_en_WW.pdf#page=1"],
    ["CN2279","研磨用聚酯丙烯酸酯",2,1.03,370,1.465,31,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN2279_MDM-11188-00-AM_en_WW.pdf#page=1"],
    ["CN820","丙烯酸低聚物",2,1.0601,39000,1.481,33,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN820_MDM-10636-00-AM_en_WW.pdf#page=1"],
    ["CN131 B","芳香族单丙烯酸酯低聚物",1,1.1594,250,1.5247,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN131%20B_MDM-10470-00-AM_en_WW.pdf#page=1"],
    ["CN131","芳香族单丙烯酸酯低聚物",1,1.1594,210,1.525,null,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_Epoxy_US/p/MDM-11166-00-AM/TDS_CN131_MDM-11166-00-AM_en_WW.pdf#page=1"],
    ["CN966H90","脂肪族聚酯型聚氨酯丙烯酸酯",2,1.0842,null,1.472,36.6,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN966H90_MDM-11023-00-AM_en_WW.pdf#page=1","EOEOEA",10],
    ["CN970E60","芳香族聚醚型聚氨酯丙烯酸酯",3,1.1504,null,1.5095,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN970E60_MDM-13530-00-AM_en_WW.pdf#page=1","SR454",40],
    ["CN982B88","聚氨酯丙烯酸酯",2,1.1042,null,1.486,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN982B88_MDM-11279-00-AM_en_WW.pdf#page=1","HDDA",12],
    ["CN981B88","脂肪族聚氨酯丙烯酸酯",2,1.1062,null,null,null,"https://americas.sartomer.arkema.com/files/live/sites/shared_arkema/contents/pim-akeneo/f/sartomer_Urethane_US/p/MDM-11026-00-AM/TDS_CN981B88_MDM-11026-00-AM_en_WW.pdf#page=1","HDDA",12],
    ["CN985B88","脂肪族聚氨酯丙烯酸酯",2,1.1564,null,1.492,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN985B88_MDM-11281-00-AM_en_WW.pdf#page=1","HDDA",null],
    ["CN989","脂肪族聚氨酯丙烯酸酯",3,1.2015,null,1.49,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN989_MDM-11029-00-AM_en_WW.pdf#page=1"],
    ["CN975","芳香族聚氨酯丙烯酸酯",6,1.1825,null,1.4984,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN975_MDM-10731-00-AM_en_WW.pdf#page=1"],
    ["CN983","聚酯型聚氨酯丙烯酸酯",2,1.1323,null,1.493,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN983_MDM-11280-00-AM_en_WW.pdf#page=1"],
    ["CN9013","聚氨酯丙烯酸酯",null,1.1945,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN9013_MDM-11019-00-AM_en_WW.pdf#page=1"],
    ["CN550","胺改性聚醚丙烯酸酯",4,1.1273,2600,1.471,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN550_MDM-11016-00-AM_en_WW.pdf#page=1"],
    ["CN153","环氧及丙烯酸双反应低聚物",null,1.1634,null,null,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN153_MDM-11170-00-AM_en_WW.pdf#page=1"],
    ["CN118","酸改性环氧丙烯酸酯",2,1.1383,null,1.529,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN118_MDM-11151-00-AM_en_WW.pdf#page=1"],
    ["CN704","丙烯酸化聚酯附着力促进剂",2,1.1203,null,1.519,null,"https://americas.sartomer.arkema.com/assets/arkema/TDS_CN704_MDM-21401-00-AM_en_WW.pdf#page=1"]
  ];
  for(const [code,desc,f,rho,vis,ri,surface,url,a,b] of sartomer){
    const mono=code.startsWith('SR'),conflict=code==='SR399';
    const alias=mono&&b?code+' / '+b:code;
    const kv=liquid(f,rho,vis,25,ri,surface);
    const refs=[['Arkema 牌号索引','https://americas.sartomer.arkema.com/en/product-finders/alphabetic-search/?letter='+(mono?'s':'c')]];
    const data={alias,rho,vis,uvF:f,surface,refs};
    if(mono){
      if(a)kv.push(['标称分子量',a+' g/mol']);
      if(!conflict&&a&&f)data.uvMw=a;
    }else Object.assign(data,mixture(kv,a,b));
    add(mono?'活性稀释剂':'UV 树脂',mono?'UV 活性稀释剂':'UV 树脂与低聚物',code,'Arkema Sartomer',url,
      desc+(mono&&b?'（'+b+'）':!mono&&a?'，预混 '+a:'')+' · UV 光固化',kv,
      (conflict?'品名为六丙烯酸酯，TDS 表列官能度 5，暂停双键当量带入。':'')+caution,data);
  }
  // 牌号、类型、原表页码、标称官能度、黏度、测量温度、已含稀释剂和比例
  const oligomers=[
    ["PureOmer 3005","环氧大豆油丙烯酸酯 ESBOA",9,2,20000,25],
    ["Photomer 3016 (LT)","双酚 A 环氧二丙烯酸酯",9,2,5500,60],
    ["Photomer 3016-20G","双酚 A 环氧二丙烯酸酯",9,2,75000,25,"GPTA",20],
    ["Photomer 3016-20H (LT)","双酚 A 环氧二丙烯酸酯",9,2,8000,25,"HDDA",20],
    ["Photomer 3016-20R (LT)","双酚 A 环氧二丙烯酸酯",9,2,23000,25,"TPGDA",20],
    ["Photomer 3016-20T (LT)","双酚 A 环氧二丙烯酸酯",9,2,50000,25,"TMPTA",20],
    ["Photomer 3016-25G","双酚 A 环氧二丙烯酸酯",9,2,40000,25,"GPTA",25],
    ["Photomer 3016-25R (LT)","双酚 A 环氧二丙烯酸酯",9,2,15000,25,"TPGDA",25],
    ["Photomer 3016-25T (LT)","双酚 A 环氧二丙烯酸酯",9,2,45000,25,"TMPTA",25],
    ["Photomer 3016-40G","双酚 A 环氧二丙烯酸酯",9,2,1700,40,"GPTA",40],
    ["Photomer 3016-40R (LT)","双酚 A 环氧二丙烯酸酯",9,2,2000,25,"TPGDA",40],
    ["Photomer 3016-40T","双酚 A 环氧二丙烯酸酯",9,2,7500,25,"TMPTA",40],
    ["Photomer 3016-50W","双酚 A 环氧二丙烯酸酯",9,3,2400,25,"TMP(EO)TA",50],
    ["PureOmer 3026 (LT)","环氧二丙烯酸酯",9,2,6000,60],
    ["PureOmer 3026-20G (LT)","环氧二丙烯酸酯",9,2,85000,25,"GPTA",20],
    ["PureOmer 3026-40G","环氧二丙烯酸酯",9,2,9000,25,"GPTA",40],
    ["Photomer 3701","甲酚酚醛环氧丙烯酸酯",9,3,10000,25,"TMPTA",40],
    ["Photomer 5419","聚酯丙烯酸酯",10,4,400,25],
    ["Photomer 5425","聚酯丙烯酸酯",10,3,30000,25],
    ["Photomer 5429","聚酯丙烯酸酯",10,4,400,25],
    ["PureOmer 5433","聚酯丙烯酸酯",10,4,4500,60],
    ["Photomer 5439","聚酯丙烯酸酯",10,4,275,25],
    ["PureOmer 5437","聚酯丙烯酸酯",10,4,9500,25],
    ["Photomer 5442","聚酯丙烯酸酯",10,6,9500,25],
    ["PureOmer 5443","聚酯丙烯酸酯",10,6,32500,25],
    ["PureOmer 5450","脂肪酸改性聚酯丙烯酸酯",10,6,9500,25],
    ["Photomer 9145","不饱和聚酯低聚物",10,2,11000,25,"DPGDA"],
    ["PureOmer 5662","胺改性聚醚丙烯酸酯",10,4,3000,25],
    ["Photomer 5930","胺改性聚醚丙烯酸酯",10,4,500,25],
    ["Photomer 6008","脂肪族聚氨酯丙烯酸酯",11,3,16000,60],
    ["Photomer 6010","脂肪族聚氨酯丙烯酸酯",11,2,5800,60],
    ["Photomer 6019","脂肪族聚氨酯丙烯酸酯",11,3,3250,60],
    ["Photomer 6024","脂肪族聚氨酯丙烯酸酯",11,2,45000,25],
    ["Photomer 6184","脂肪族聚氨酯丙烯酸酯",11,3,58000,25],
    ["Photomer 6210","脂肪族聚氨酯丙烯酸酯",11,2,12000,25],
    ["Photomer 6215","脂肪族聚氨酯丙烯酸酯",11,2,20000,60],
    ["Photomer 6230","脂肪族聚氨酯丙烯酸酯",11,2,3500,60],
    ["Photomer 6630","脂肪族聚氨酯丙烯酸酯",11,2,65000,25],
    ["Photomer 6631","脂肪族聚氨酯丙烯酸酯",11,6,30000,25],
    ["Photomer 6633","脂肪族聚氨酯丙烯酸酯",11,6,10500,25],
    ["Photomer 6642","脂肪族聚氨酯丙烯酸酯",11,3,50000,25],
    ["Photomer 6643","脂肪族聚氨酯丙烯酸酯",11,2,50000,60],
    ["Photomer 6644","脂肪族聚氨酯丙烯酸酯",11,2,20000,25],
    ["Photomer 6645","脂肪族聚氨酯丙烯酸酯",11,2,35000,25],
    ["Photomer 6648","脂肪族聚氨酯丙烯酸酯",11,4,8000,25],
    ["Photomer 6692","脂肪族聚氨酯丙烯酸酯",11,6,5500,25],
    ["Photomer 6710","脂肪族聚氨酯丙烯酸酯",11,2,7500,25],
    ["Photomer 6718","脂肪族聚氨酯丙烯酸酯",11,3,16000,60],
    ["Photomer 6721","脂肪族聚氨酯丙烯酸酯",11,2,7500,25],
    ["Photomer 6891","脂肪族聚氨酯丙烯酸酯",12,2,8000,25],
    ["Photomer 6892","脂肪族聚氨酯丙烯酸酯",12,3,29500,25],
    ["Photomer 6577","芳香族聚氨酯丙烯酸酯",12,10,190000,25],
    ["Photomer 6578","芳香族聚氨酯丙烯酸酯",12,4,6000,23],
    ["Photomer 6579","芳香族聚氨酯丙烯酸酯",12,2,7500,25],
    ["Photomer 6720","芳香族聚氨酯丙烯酸酯",12,6,28500,25]
  ];
  for(const [grade,desc,page,f,vis,temp,part,pct] of oligomers){
    const kv=liquid(f,null,vis,temp);
    const data={alias:grade.replace(/ \(LT\)$/,''),vis,uvF:f,...mixture(kv,part,pct)};
    const conflict={'Photomer 5419':[700,25],'Photomer 6633':[105000,25],'Photomer 6648':[8000,60]}[grade];
    if(conflict){
      const web='https://igmresins.com/en/product/photomer_'+grade.split(' ')[1];
      delete data.vis;
      data.manualVis=true;
      data.refs=[['IGM 产品页',web],['IGM 8 版手册',guide8(page)]];
      data.visSources=[['产品页',...conflict,web],['8 版手册',grade==='Photomer 6633'?100500:vis,temp,guide8(page)],['7.1 版手册',vis,temp,igm(page)]];
      kv.pop();
      for(const [src,value,t] of data.visSources)kv.push([src+'黏度',value+' mPa·s（'+t+' ℃）']);
    }
    add('UV 树脂','UV 树脂与低聚物',grade,'IGM Resins',igm(page),
      desc+(part?'，预混 '+part:'')+' · UV 光固化',kv,(conflict?'各版数值或温度不一致。默认手填实测值，选择来源仅作单位换算，不能跨温度替换。':'')+'IGM 7.1 第 '+page+' 页。'+caution,data);
  }
};
