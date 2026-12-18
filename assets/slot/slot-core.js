/* 狭缝涂布公开演示模型。 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Slot = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var api = {};
  api.VERSION = '2.0.0';
  api.SOURCE_NOTE = '演示模型，全部参数为自拟算例，仅用于比较计算结果。';

  function num(x) { return typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x) : NaN; }
  function finite(x) { return isFinite(num(x)); }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }

  /* ---------- 模块色板（清新低饱和） ---------- */
  api.MODULE_COLORS = {
    glue: '#7EC8E3', feed: '#A8E6CF', coat: '#FFD3B6', dry: '#C9B6E4',
    uv: '#FFE0A3', wind: '#FFAAA5', slit: '#B5EAD7', qc: '#D4A5A5'
  };

  /* ---------- 仿生链 8 节点：每节点=器官 + 反射弧(感知→决策→执行→反馈) ---------- */
  // 无量纲的演示偏差仅用于测试状态显示，不代表设备参数或质量标准。
  api.ORGANS = [
    ['glue','配胶','均匀性'], ['feed','供胶','流量'], ['coat','涂布','湿厚'], ['dry','干燥','停留时间'],
    ['uv','固化','能量'], ['wind','收卷','卷径'], ['slit','分切','幅宽'], ['qc','检验','面密度']
  ].map(function (a) {
    return { id:a[0], name:a[1], organ:a[2], color:api.MODULE_COLORS[a[0]],
      desc:'相对自设目标的偏差示例，仅用于演示状态变化。', inputs:[a[2]], feedback:'请使用自身试验数据另行评估。',
      params:[{id:'deviation', label:'相对偏差', value:0, min:-10, max:10, spec:'±10（自拟）', unit:'%', source:'演示'}] };
  });

  api.SLOT_MODEL = {
    status: '参考模型（公开资料，非本产线实测）',
    equations: [
      '湿膜厚度 t_wet = Q / (W × U)',
      '干膜厚度 t_dry = t_wet × 湿液密度 × 质量固含 / 干膜表观密度',
      '面密度 S = t_wet × ρ_浆料 × 固含',
      '毛细管数 Ca = μU / σ（无缺陷窗口约 0.001~1）',
      '无量纲间隙 G* = G / t_wet（演示范围 1–10）',
      '剪切速率 γ ≈ U / H'
    ],
    // 参考模型输入单位：流量 mL/min，幅宽 m，线速 m/min，固含 0~1，
    // 密度 g/cm³，黏度 mPa·s(cps)，表面张力 mN/m，间隙 μm。
    defaults: { flow: 1500, width: 1.2, speed: 25, solid: 0.4, density: 1.08, dryDensity: 1.35, viscosity: 150, sigma: 30, gap: 150 },
    units: {
      flow: 'mL/min', width: 'm', speed: 'm/min', solid: '质量固含(0-1)',
      density: 'g/cm³', dryDensity: 'g/cm³', viscosity: 'mPa·s', sigma: 'mN/m', gap: 'μm'
    },
    ranges: {
      dieLipGapMm: '0.1-0.5（硬化膜常用0.15-0.25）',
      coatGapMm: '0.15-0.40；Gap=(3~10)×湿膜厚；高速稳定80-150μm',
      speedMPerMin: '硬化膜典型5-30',
      viscosityMPas: '50-5000（硬化膜200-1500）',
      surfaceEnergy: 'PET电晕后42-48 mN/m；浆料28-35 mN/m'
    },
    defects: [
      { name: 'TD横向条纹', cause: '间隙偏小 + 车速偏高，弯月面受压震荡', action: '放大涂布间隙/降速/查唇口异物' },
      { name: '固定位置纵向条纹', cause: '模唇划伤、结料、局部堵塞或局部间隙异常', action: '对照湿膜与干膜位置，查模唇清洁度、局部间隙与垫片端部' },
      { name: '周期性横纹', cause: '泵脉动、辊转频或张力波动', action: 'f=U/节距，与泵/辊转频对照；同步记录流量、线速与脉动' },
      { name: '缩边', cause: '涂布间隙偏大 + 黏度偏低，弯月面横向收缩', action: '收紧间隙/查上游真空/核对表面张力与湿厚比' },
      { name: '气泡针孔', cause: '脱泡不良（随机均匀分布）或夹气（集中边缘）', action: '前者查脱泡与管路密封，后者查速度-真空匹配与接触线' },
      { name: '滴液', cause: '流量过大或速度过低，上游溢液', action: '抬高模头/降流量/提速度' },
      { name: '断条', cause: '速度过高，下游弯月面无法维持', action: '降低模头/降速/加流量' },
      { name: '厚边', cause: '边缘表面张力驱动迁移，真空不足', action: '先查上游真空再查表面张力、垫片端部与边部约束' },
      { name: '边缘增厚 / 缩边轮廓', cause: '垫片端部、润湿、间隙与湿厚比不匹配', action: '测湿/干横向轮廓，分别调内部垫片与涂布间隙' },
      { name: '干裂 / 附着下降 / 面密度不符', cause: '干燥条件、固含、迁移或压实历史异常', action: '对照烘箱前后样品，检查各区温度风量、停留时间与固含' }
    ]
  };

  /* ---------- 狭缝产线数字孪生（R5）：参数进 → 节拍/瓶颈/能量/报警出 ---------- */
  api.LINE_NOTE = '示例输入仅用于计算演示。质量固含按湿液中固体的质量分数填写，干膜密度采用表观密度。';

  api.SHIMS = [
    { id: 's50', label: '50 μm · 薄层低面密度', value: 50 },
    { id: 's75', label: '75 μm · 薄层常规', value: 75 },
    { id: 's100', label: '100 μm · 通用', value: 100 },
    { id: 's125', label: '125 μm · 中厚层', value: 125 },
    { id: 's150', label: '150 μm · 厚层/高黏', value: 150 },
    { id: 's200', label: '200 μm · 高面密度', value: 200 },
    { id: 's250', label: '250 μm · 厚涂参考', value: 250 },
    { id: 's300', label: '300 μm · 厚涂参考', value: 300 },
    { id: 's400', label: '400 μm · 与 400 μm 湿膜匹配', value: 400 },
    { id: 's450', label: '450 μm · 400 μm 湿膜留余量', value: 450 }
  ];

  /* 小试涂布窗口记录模板（来自新增资料库，离线展示，不联网） */
  api.TRIAL_TEMPLATE = {
    title: '狭缝涂布窗口 · 小试记录模板',
    columns: ['试验号', '浆料/基材批次', '线速 m/min', '流量 mL/min', '有效宽度 mm', '涂布间隙 μm',
      '入口压力 kPa', '上游真空 kPa', '湿厚 μm', '干面密度 g/m²', '缺陷及位置', '判定'],
    rows: [
      ['1', '', '', '', '', '', '', '', '', '', '', '稳定/失稳/待复测'],
      ['2', '', '', '', '', '', '', '', '', '', '', '稳定/失稳/待复测'],
      ['3', '', '', '', '', '', '', '', '', '', '', '稳定/失稳/待复测']
    ],
    note: '固定浆料批次、基材与模头结构；以线速和目标湿厚为坐标，每个点按目标湿厚重算流量。待工况稳定后同步记录液桥、横向湿膜、干膜与压力趋势，复测边界点。'
  };
  api.REFERENCES = [
    { title: '操作窗口综述（Ding / Liu / Harris 2016）', tag: '间隙 · 真空 · 低流量极限' },
    { title: '低流量极限（Carvalho / Kheshgi 2000）', tag: '最小可涂湿厚' },
    { title: '锂电极片涂布窗口实验', tag: '稳定区与缺陷边界' },
    { title: '锂电极片边缘轮廓控制', tag: '间隙 · 湿厚 · 边缘' },
    { title: '锂电极片双层狭缝涂布', tag: '分层配方与性能' },
    { title: 'Jaiser 等：干燥固化与黏结剂迁移', tag: '湿膜缺陷 vs 烘干缺陷' },
    { title: '钙钛矿：面向规模化的狭缝涂布', tag: '连续化案例' },
    { title: '参数化 3D 打印模头', tag: '开源硬件结构参考' },
    { title: 'ChemLab-Assets · Slot-Die Coater V2', tag: '设备资产参考' },
    { title: '锂电极片制造 · 狭缝涂布专章', tag: '幅宽 · 面密度 · 线速' }
  ];

  api.LINE = {
    mode: 'slot',
    status: '狭缝涂布主模型 · 公开演示',
    defaults: {
      widthM: 1.2, speedMPerMin: 25, wetThicknessUm: 50, metersPerRoll: 1000,
      coreDiaMm: 76, maxRollDiaMm: 600, tapeThicknessUm: 100,
      shimUm: 150, coatGapUm: 150, pumpRpm: 75, pumpDispMlRev: 20, pumpK: 1, correctionGMin: 0,
      vacuumKpa: 5, vacuumMinKpa: 3, diePressureKpa: 20, diePressureMaxKpa: 50, pulsePct: 3, pulseMaxPct: 5,
      glueDensityGml: 1.08, dryDensityGcm3: 1.35, solid: 0.4, coatLengthRatio: 1,
      uvRefEnergy: 1000, uvRefSpeed: 25, uvTargetEnergy: 900, uvTempC: 30, uvTempMaxC: 60,
      dryingLengthM: 30, dryingResidenceMin: 1,
      unwindMax: 40, coatMax: 35, windMax: 40, slitMax: 30,
      gstarMin: 1, gstarMax: 10, pumpTolPct: 8, thicknessTolPct: 5
    },
    units: {
      widthM: 'm', speedMPerMin: 'm/min', wetThicknessUm: 'μm', metersPerRoll: 'm',
      coreDiaMm: 'mm', maxRollDiaMm: 'mm', tapeThicknessUm: 'μm', shimUm: 'μm', coatGapUm: 'μm',
      pumpRpm: 'rpm', pumpDispMlRev: 'mL/rev', pumpK: '—', correctionGMin: 'g/min',
      vacuumKpa: 'kPa', vacuumMinKpa: 'kPa', diePressureKpa: 'kPa', diePressureMaxKpa: 'kPa', pulsePct: '%', pulseMaxPct: '%',
      glueDensityGml: 'g/mL', dryDensityGcm3: 'g/cm³', solid: '—', coatLengthRatio: '—',
      uvRefEnergy: 'mJ/cm²', uvRefSpeed: 'm/min', uvTargetEnergy: 'mJ/cm²',
      uvTempC: '℃', uvTempMaxC: '℃', dryingLengthM: 'm', dryingResidenceMin: 'min',
      unwindMax: 'm/min', coatMax: 'm/min', windMax: 'm/min', slitMax: 'm/min',
      gstarMin: '—', gstarMax: '—', pumpTolPct: '%', thicknessTolPct: '%'
    },
    sources: { solid:'质量分数，大于 0 且不超过 1', coatLengthRatio:'实际涂覆长度占比，大于 0 且不超过 1',
      dryDensityGcm3:'干膜表观密度', glueDensityGml:'湿液密度', uvRefEnergy:'模拟值，使用前须标定' },
    formulas: [
      '干面密度 = 湿膜厚度 × 胶水密度 × 固含（t[μm] × ρ[g/mL] = g/m²）',
      '需求流量 Q_req = 湿膜厚度 × 幅宽 × 线速 × 涂长比（mL/min）',
      '需求泵速 n_req = (湿膜厚度 × 胶水密度 × 幅宽 × 线速 × 涂长比 − 修正量) ÷ (k × 泵排量 × 胶水密度)',
      '实际湿膜 t_actual = 实际平均流量 ÷ (幅宽 × 线速 × 涂长比)，实际平均流量 = 泵速 × 泵排量 × k + 修正量 ÷ 湿液密度',
      '内部狭缝/垫片开口与模唇到基材的涂布间隙是两个独立尺寸；G* = 涂布间隙 ÷ 实际湿膜',
      'G* 窗口 1~10 反推线速上下限；周期性横纹频率 f = U / 节距，与泵/辊转频对照',
      'UV 剂量 E(U) = 参考能量 × 参考线速 ÷ 当前线速；能量上限速度 = 参考能量 × 参考线速 ÷ 目标能量',
      '卷径 D = √(卷芯² + 4 × 米数 × 卷材厚度 / π)；最大米数 = π × (最大卷径² − 卷芯²) ÷ (4 × 卷材厚度)',
      '瓶颈 = 能力最小的工序；平衡率 = Σ(60/能力) ÷ (工序数 × 60/瓶颈能力)'
    ]
  };

  api.LINE_LABELS = {
    widthM: '涂布幅宽', speedMPerMin: '线速', wetThicknessUm: '目标湿膜厚度', metersPerRoll: '每卷米数',
    coreDiaMm: '卷芯直径', maxRollDiaMm: '最大卷径限制', tapeThicknessUm: '卷材总厚度',
    shimUm: '内部狭缝/垫片开口', coatGapUm: '模唇到基材涂布间隙',
    pumpRpm: '泵速设定', pumpDispMlRev: '泵排量', pumpK: '泵效率系数',
    correctionGMin: '修正量 c', glueDensityGml: '胶水密度', dryDensityGcm3: '干膜密度',
    vacuumKpa: '上游真空度', vacuumMinKpa: '真空下限', diePressureKpa: '模头入口压力',
    diePressureMaxKpa: '入口压力上限', pulsePct: '供胶脉动', pulseMaxPct: '脉动上限',
    solid: '质量固含', coatLengthRatio: '涂长比 α',
    uvRefEnergy: 'UV参考能量', uvRefSpeed: '参考线速', uvTargetEnergy: 'UV目标能量',
    uvTempC: 'UV实测温度', uvTempMaxC: 'UV温度上限', dryingLengthM: '烘箱有效长度',
    dryingResidenceMin: '干燥停留时间', unwindMax: '放卷能力上限', coatMax: '涂头能力上限',
    windMax: '收卷能力上限', slitMax: '分切能力上限', gstarMin: 'G*下限', gstarMax: 'G*上限',
    pumpTolPct: '泵速报警带', thicknessTolPct: '膜厚报警带'
  };

  api.lineCalculate = function (p) {
    p = p || {};
    var d = api.LINE.defaults;
    var v = {};
    Object.keys(d).forEach(function (k) { v[k] = num(p[k] !== undefined ? p[k] : d[k]); });
    var keys = Object.keys(v);
    if (!keys.every(function (k) { return finite(v[k]); })) throw new Error('产线参数必须为有限数字');
    ['widthM', 'speedMPerMin', 'wetThicknessUm', 'metersPerRoll', 'coreDiaMm', 'maxRollDiaMm',
      'tapeThicknessUm', 'shimUm', 'coatGapUm', 'pumpRpm', 'pumpDispMlRev', 'pumpK', 'glueDensityGml',
      'dryDensityGcm3', 'uvRefEnergy', 'uvRefSpeed', 'uvTargetEnergy', 'uvTempMaxC',
      'dryingLengthM', 'dryingResidenceMin', 'gstarMax'].forEach(function (k) {
        if (v[k] <= 0) throw new Error(k + ' 必须为正数');
      });
    if (v.solid <= 0 || v.solid > 1) throw new Error('固含须在 (0,1] 区间');
    if (v.coreDiaMm >= v.maxRollDiaMm) throw new Error('卷芯直径必须小于最大卷径');

    var W = v.widthM, U = v.speedMPerMin, twet = v.wetThicknessUm;
    var perRevG = v.pumpK * v.pumpDispMlRev * v.glueDensityGml; // g/rev
    if (!(v.coatLengthRatio > 0 && v.coatLengthRatio <= 1)) throw new Error('涂长比应大于 0 且不超过 1');
    if (v.gstarMin <= 0 || v.gstarMin >= v.gstarMax) throw new Error('请检查间隙比范围');
    if (v.pumpK > 1 || Math.min(v.unwindMax,v.coatMax,v.windMax,v.slitMax) <= 0) throw new Error('请检查泵效率和工序能力');
    if (Math.min(v.vacuumKpa,v.vacuumMinKpa,v.diePressureKpa,v.pulsePct,v.pulseMaxPct,v.pumpTolPct,v.thicknessTolPct) < 0 || v.diePressureMaxKpa <= 0) throw new Error('请检查压力、真空度与偏差范围');
    var flowActual = (v.pumpRpm * perRevG + v.correctionGMin) / v.glueDensityGml;      // mL/min
    var flowNeed = twet * W * U * v.coatLengthRatio;             // mL/min（t[μm]×W[m]×U[m/min]）
    var nReq = (flowNeed * v.glueDensityGml - v.correctionGMin) / perRevG;
    if (!(flowActual > 0 && nReq > 0)) throw new Error('修正量导致流量或目标泵速无效');
    var nReqSafe = nReq;
    var twetActual = flowActual / (W * U * v.coatLengthRatio);
    var dryGsm = twetActual * v.glueDensityGml * v.solid;
    var dryUm = dryGsm / v.dryDensityGcm3;
    if (![flowActual,flowNeed,twetActual,dryGsm,dryUm,nReq].every(x => x > 0 && Number.isFinite(x))) throw new Error('超出可计算范围');
    var pumpDev = nReqSafe > 0 ? (v.pumpRpm - nReqSafe) / nReqSafe * 100 : 0;
    var thickDev = (twetActual - twet) / twet * 100;
    // G* 用「模唇到基材的涂布间隙」，不能用内部狭缝/垫片开口替代。
    var gstar = v.coatGapUm / twetActual;
    var gSpeedMin = v.gstarMin * flowActual / (v.coatGapUm * W * v.coatLengthRatio);
    var gSpeedMax = v.gstarMax * flowActual / (v.coatGapUm * W * v.coatLengthRatio);

    var uvDose = v.uvRefEnergy * v.uvRefSpeed / U;
    var uvMaxSpeed = v.uvRefEnergy * v.uvRefSpeed / v.uvTargetEnergy;
    var pumpCap = (v.pumpRpm * perRevG + v.correctionGMin) /
      (twet * v.glueDensityGml * W * v.coatLengthRatio);
    var dryCap = v.dryingLengthM / v.dryingResidenceMin;
    var coreM = v.coreDiaMm / 1000, maxM = v.maxRollDiaMm / 1000, tapeM = v.tapeThicknessUm / 1000000;
    var rollDiaMm = Math.sqrt(coreM * coreM + 4 * v.metersPerRoll * tapeM / Math.PI) * 1000;
    var maxMeters = Math.PI * (maxM * maxM - coreM * coreM) / (4 * tapeM);

    var stations = [
      { id: 'unwind', name: '放卷', capacity: v.unwindMax, source: '工程能力输入' },
      { id: 'pump', name: '供胶泵送', capacity: pumpCap, source: '泵速公式反推' },
      { id: 'coat', name: '狭缝涂布', capacity: Math.min(v.coatMax, gSpeedMax), source: 'G*窗口 + 涂头能力' },
      { id: 'dry', name: '干燥', capacity: dryCap, source: '烘箱长度 ÷ 停留时间' },
      { id: 'uv', name: 'UV固化', capacity: uvMaxSpeed, source: '参考能量 × 参考线速 ÷ 目标能量' },
      { id: 'wind', name: '收卷', capacity: v.windMax, source: '工程能力输入' },
      { id: 'slit', name: '分切', capacity: v.slitMax, source: '工程能力输入' }
    ];
    stations.forEach(function (s) { s.cycleSecPerM = 60 / Math.max(0.001, s.capacity); });
    var bottleneck = stations.reduce(function (a, b) { return b.cycleSecPerM > a.cycleSecPerM ? b : a; }, stations[0]);
    var sumCycle = stations.reduce(function (a, s) { return a + s.cycleSecPerM; }, 0);
    var balance = sumCycle / (stations.length * bottleneck.cycleSecPerM) * 100;
    var metersPerHour = Math.min(bottleneck.capacity, 1e9) * 60;
    var shift8h = metersPerHour * 8;
    var rolls8h = shift8h / Math.max(1, v.metersPerRoll);

    var alarms = [];
    function alarm(code, level, title, detail, limit) {
      alarms.push({ code: code, level: level, title: title, detail: detail, limit: limit });
    }
    if (v.pumpRpm < nReqSafe * (1 - v.pumpTolPct / 100)) {
      alarm('pumpLow', 'alert', '泵速不足', '实际 ' + v.pumpRpm.toFixed(1) + ' rpm，需求 ' + nReqSafe.toFixed(1) + ' rpm，湿膜会偏薄。', '≥ ' + (nReqSafe * (1 - v.pumpTolPct / 100)).toFixed(1) + ' rpm');
    } else if (v.pumpRpm > nReqSafe * (1 + v.pumpTolPct / 100)) {
      alarm('pumpHigh', 'alert', '泵速偏高', '实际 ' + v.pumpRpm.toFixed(1) + ' rpm，需求 ' + nReqSafe.toFixed(1) + ' rpm，湿膜会偏厚/溢胶风险。', '≤ ' + (nReqSafe * (1 + v.pumpTolPct / 100)).toFixed(1) + ' rpm');
    } else if (Math.abs(pumpDev) > v.pumpTolPct / 2) {
      alarm('pumpWarn', 'warn', '泵速偏离中心', '与需求泵速偏差 ' + pumpDev.toFixed(1) + '%，继续关注膜厚。', '±' + (v.pumpTolPct / 2).toFixed(1) + '%');
    }
    if (Math.abs(thickDev) > v.thicknessTolPct) {
      alarm('thickness', 'alert', '湿膜厚度偏差', '实际 ' + twetActual.toFixed(1) + ' μm，目标 ' + twet.toFixed(1) + ' μm。', '±' + v.thicknessTolPct + '%');
    }
    if (gstar < v.gstarMin || gstar > v.gstarMax) {
      alarm('gstar', 'alert', 'G* 越出窗口', '当前 G*=' + gstar.toFixed(2) + '，先判断是否条纹/缩边再调涂布间隙或线速。', v.gstarMin + '~' + v.gstarMax);
    } else if (U < gSpeedMin || U > gSpeedMax) {
      alarm('gstarEdge', 'warn', 'G* 接近边界', '线速 ' + U.toFixed(2) + ' m/min；当前涂布间隙下建议 ' + gSpeedMin.toFixed(2) + '~' + gSpeedMax.toFixed(2) + ' m/min。', gSpeedMin.toFixed(2) + '~' + gSpeedMax.toFixed(2) + ' m/min');
    }
    if (!api.SHIMS.some(function (s) { return s.value === v.shimUm; })) {
      alarm('shim', 'warn', '垫片规格未建档', '当前内部狭缝 ' + v.shimUm + ' μm 不在候选清单，须另行核实后使用。', '50/75/100/125/150/200/250/300/400/450 μm');
    }
    if (v.vacuumKpa < v.vacuumMinKpa) {
      alarm('vacuum', 'alert', '上游真空不足', '当前真空度 ' + v.vacuumKpa.toFixed(1) + ' kPa，低于下限；接触线易卷气。', '≥ ' + v.vacuumMinKpa.toFixed(1) + ' kPa');
    }
    if (v.diePressureKpa > v.diePressureMaxKpa) {
      alarm('pressure', 'alert', '模头入口压力超限', '当前入口压力 ' + v.diePressureKpa.toFixed(1) + ' kPa，超过上限。', '≤ ' + v.diePressureMaxKpa.toFixed(1) + ' kPa');
    }
    if (v.pulsePct > v.pulseMaxPct) {
      alarm('pulse', 'warn', '供胶脉动偏高', '当前脉动 ' + v.pulsePct.toFixed(1) + '%，周期性横纹风险上升；用 f=U/节距核对泵/辊转频。', '≤ ' + v.pulseMaxPct.toFixed(1) + '%');
    }
    if (uvDose < v.uvTargetEnergy) {
      alarm('uvLow', 'alert', 'UV 能量不足', '当前线速折算剂量 ' + uvDose.toFixed(0) + ' mJ/cm²，低于目标 ' + v.uvTargetEnergy + '，需降速/增能量。', '≥ ' + v.uvTargetEnergy + ' mJ/cm²');
    }
    if (v.uvTempC > v.uvTempMaxC) {
      alarm('uvTemp', 'alert', 'UV 温度超限', '实测/设定 ' + v.uvTempC.toFixed(1) + ' ℃，超过热损伤参考阈值。', '≤ ' + v.uvTempMaxC.toFixed(0) + ' ℃');
    }
    if (rollDiaMm > v.maxRollDiaMm || v.metersPerRoll > maxMeters) {
      alarm('roll', 'alert', '收卷卷径超限', '当前卷径 ' + rollDiaMm.toFixed(0) + ' mm / 米数 ' + v.metersPerRoll.toFixed(0) + ' m，需提前换卷。', '≤ ' + v.maxRollDiaMm.toFixed(0) + ' mm / ' + maxMeters.toFixed(0) + ' m');
    } else if (rollDiaMm > v.maxRollDiaMm * 0.95) {
      alarm('rollWarn', 'warn', '卷径接近上限', '当前卷径已达上限的 ' + (rollDiaMm / v.maxRollDiaMm * 100).toFixed(1) + '%。', '≤ 95%');
    }

    var level = alarms.some(function (a) { return a.level === 'alert'; }) ? '异常' :
      (alarms.length ? '预警' : '正常');
    var sentParams = Object.keys(d).map(function (k) {
      var lv = 'ok';
      alarms.forEach(function (a) {
        if (a.code === 'pumpLow' || a.code === 'pumpHigh' || a.code === 'pumpWarn') { if (k === 'pumpRpm') lv = a.level; }
        if (a.code === 'thickness' && k === 'wetThicknessUm') lv = a.level;
        if (a.code === 'gstar' || a.code === 'gstarEdge') { if (k === 'coatGapUm') lv = a.level; }
        if (a.code === 'shim' && k === 'shimUm') lv = 'warn';
        if (a.code === 'vacuum' && /^vacuum/.test(k)) lv = a.level;
        if (a.code === 'pressure' && /^diePressure/.test(k)) lv = a.level;
        if (a.code === 'pulse' && /^pulse/.test(k)) lv = a.level;
        if ((a.code === 'uvLow' || a.code === 'uvTemp') && /^uv/.test(k)) lv = a.level;
        if ((a.code === 'roll' || a.code === 'rollWarn') && /^(metersPerRoll|maxRollDiaMm|coreDiaMm|tapeThicknessUm)$/.test(k)) lv = a.level;
      });
      return {
        key: k, label: api.LINE_LABELS[k] || k, value: v[k], unit: api.LINE.units[k] || '—',
        limit: api.LINE.sources[k] || '工程输入', level: lv, source: api.LINE.sources[k] || '工程输入'
      };
    });

    return {
      status: '估算', mode: api.LINE.mode, note: api.LINE_NOTE,
      inputs: v, formulas: api.LINE.formulas,
      pump: {
        requiredRpm: nReqSafe, actualRpm: v.pumpRpm, deviationPct: pumpDev,
        flowNeedMlMin: flowNeed, flowActualMlMin: flowActual, perRevG: perRevG,
        targetWetUm: twet, actualWetUm: twetActual, deviationThickPct: thickDev,
        dryGsm: dryGsm, dryUm: dryUm
      },
      roll: {
        diameterMm: rollDiaMm, maxDiameterMm: v.maxRollDiaMm,
        maxMeters: maxMeters, metersPerRoll: v.metersPerRoll,
        pass: rollDiaMm <= v.maxRollDiaMm,
        formula: 'D=√(卷芯²+4×米数×卷材厚度/π)'
      },
      energy: {
        dose: uvDose, target: v.uvTargetEnergy, pass: uvDose >= v.uvTargetEnergy,
        maxSpeedMPerMin: uvMaxSpeed, refEnergy: v.uvRefEnergy, refSpeed: v.uvRefSpeed,
        temperatureC: v.uvTempC, temperatureMaxC: v.uvTempMaxC,
        formula: 'E(U)=E_ref×v_ref/U；E_ref=' + v.uvRefEnergy + ' mJ/cm² @ ' + v.uvRefSpeed + ' m/min'
      },
      gap: {
        shimUm: v.shimUm, coatGapUm: v.coatGapUm, gstar: gstar,
        speedMin: gSpeedMin, speedMax: gSpeedMax, window: v.gstarMin + '~' + v.gstarMax,
        note: '内部狭缝/垫片开口与模唇到基材的涂布间隙是两个独立尺寸；G* 使用涂布间隙。'
      },
      stations: stations, bottleneck: bottleneck,
      balanceRatePct: balance, metersPerHour: metersPerHour,
      shift8hMeters: shift8h, rollsPer8h: rolls8h,
      alarms: alarms, level: level, sentParams: sentParams
    };
  };

  api.slotCalculate = function (p) {
    p = p || {};
    var Q = num(p.flow), W = num(p.width), U = num(p.speed);
    var solid = num(p.solid), rho = num(p.density), mu = num(p.viscosity), sig = num(p.sigma), gap = num(p.gap);
    if (![Q, W, U, solid, rho, mu, sig, gap].every(finite)) throw new Error('所有参数必须为有限数字');
    if (Q <= 0 || W <= 0 || U <= 0) throw new Error('流量/宽度/速度必须为正数');
    if (solid <= 0 || solid > 1) throw new Error('固含须在 (0,1] 区间');
    if (rho <= 0 || mu <= 0 || sig <= 0 || gap <= 0) throw new Error('密度/黏度/表面张力/间隙必须为正数');
    // 单位换算：Q[mL/min→mm³/s], W[m→mm], U[m/min→mm/s], t_wet[mm→μm]
    var Qm3s = Q * 1000 / 60;
    var Wmm = W * 1000;
    var Ums = U * 1000 / 60;
    var twetMm = Qm3s / (Wmm * Ums);
    var twetUm = twetMm * 1000;
    var dryDensity = num(p.dryDensity);
    if (!finite(dryDensity) || dryDensity <= 0) throw new Error('请输入干膜表观密度');
    var tdryUm = twetUm * rho * solid / dryDensity;
    var areaLoading = twetUm * rho * solid; // t[μm] × ρ[g/cm³] × 固含 = g/m²
    var ca = (mu / 1000) * (U / 60) / (sig / 1000); // mPa·s→Pa·s, mN/m→N/m
    var gstar = gap / twetUm;
    var shear = (U / 60) / (gap / 1000000); // m/s ÷ m = s⁻¹
    if (![twetUm,tdryUm,areaLoading,ca,gstar,shear].every(x => x > 0 && Number.isFinite(x))) throw new Error('超出可计算范围');
    var inWindow = ca >= 0.001 && ca <= 1 && gstar >= 1 && gstar <= 10;
    return {
      status: '估算',
      twetUm: twetUm, tdryUm: tdryUm, areaLoading: areaLoading,
      capillaryNumber: ca, gapRatio: gstar, shearRate: shear, inWindow: inWindow,
      windowNote: inWindow ? '工作点落在参考涂布窗口内（Ca 0.001~1、G* 1~10）。' : '工作点可能越出参考窗口，需按缺陷表排查。',
      formula: [
        't_wet = Q/(W×U) = ' + Q + ' mL/min ÷ (' + W + ' m × ' + U + ' m/min) ≈ ' + twetUm.toFixed(2) + ' μm',
        't_dry = t_wet × 湿液密度 × 质量固含 / 干膜表观密度 ≈ ' + tdryUm.toFixed(2) + ' μm；面密度 ≈ ' + areaLoading.toFixed(2) + ' g/m²',
        'Ca = μU/σ ≈ ' + ca.toFixed(4) + '（μ=mPa·s, σ=mN/m）；G* = ' + gstar.toFixed(2)
      ],
      note: api.SOURCE_NOTE + ' 狭缝公式仅作参考建模，本产线为双辊涂布，不可直接套用。'
    };
  };

  /* ---------- 仿生链健康诊断：参数偏离规格 → 器官状态 ---------- */
  api.health = function (states) {
    states = states || {};
    return api.ORGANS.map(function (o) {
      var bad = [], warn = [], total = 0;
      o.params.forEach(function (p) {
        if (p.check === 'text') return;
        var v = num(states[o.id + '.' + p.id] !== undefined ? states[o.id + '.' + p.id] : p.value);
        if (!finite(v)) return;
        total++;
        if (v < p.min || v > p.max) bad.push({ param: p.label, value: v, spec: p.spec, unit: p.unit });
        else {
          // 预警只标记“贴近边界但仍合规”的点；恰好等于规格边界视为合规，避免把
          // 1 档灯箱、100 目滤网这类精确规格误报成预警。
          var span = p.max - p.min;
          var band = span * 0.02;
          var nearLow = span > 0 && v > p.min && v <= p.min + band;
          var nearHigh = span > 0 && v < p.max && v >= p.max - band;
          if (nearLow || nearHigh) warn.push({ param: p.label, value: v, spec: p.spec, unit: p.unit });
        }
      });
      var score = total > 0 ? Math.max(0, 100 - bad.length * 30 - warn.length * 10) : 100;
      var level = bad.length > 0 ? 'alert' : (warn.length > 0 ? 'warn' : 'ok');
      var label = level === 'alert' ? '异常' : (level === 'warn' ? '预警' : '健康');
      return { id: o.id, name: o.name, organ: o.organ, color: o.color, score: score, level: level, label: label, bad: bad, warn: warn, total: total };
    });
  };

  api.overall = function (states) {
    var hs = api.health(states);
    var avg = hs.reduce(function (a, h) { return a + h.score; }, 0) / hs.length;
    return {
      score: avg,
      level: avg >= 85 ? '健康' : (avg >= 65 ? '预警' : '异常'),
      organs: hs,
      note: '仿生链健康度由各工序参数是否落在规格内计算；仅作工程辅助，判定以实测与现场复核为准。'
    };
  };

  /* ---------- 配置导入导出 ---------- */
  api.exportConfig = function (states, calc, line) {
    return JSON.stringify({
      version: api.VERSION,
      sourceNote: api.SOURCE_NOTE,
      states: states || {},
      calc: calc || null,
      line: line || null
    }, null, 2);
  };
  api.importConfig = function (text) {
    var o = JSON.parse(text);
    if (!o || o.version !== api.VERSION) throw new Error('此文件与当前质量固含模型版本不同，无法直接导入');
    if (!o || typeof o.states !== 'object' || o.states === null) throw new Error('配置缺少 states 对象');
    return { states: o.states, calc: o.calc || null, line: o.line || null };
  };

  return api;
});
