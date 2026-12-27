/* 公开工程估算。公式与默认值仅用于现场试算，不含内部配方或产线参数。 */
(() => {
  'use strict';
  const F = (x, d) => {
    if (!Number.isFinite(x)) throw new Error('计算超出数值范围，请核对输入值和单位。');
    const a = Math.abs(x);
    const digits = d === undefined ? 2 : d;
    const fixed = x.toFixed(digits);
    return a > 0 && (a >= 1e6 || Number(fixed) === 0) ? x.toExponential(4) : fixed;
  };
  const R = (k, v, u, hi) => ({ k, v, u: u || '', hi: !!hi });
  const num = (k, label, unit, def, min, max, extra) => Object.assign({ k, label, unit, def, min, max }, extra || {});
  const sel = (k, label, def, options, extra) => Object.assign({ k, label, type: 'select', def, options }, extra || {});
  const textField = (k, label, def, extra) => Object.assign({ k, label, type: 'textarea', def }, extra || {});

  function need(ok, msg) { if (!ok) throw new Error(msg); }
  function finiteAll(values) {
    if (values.some(x => !Number.isFinite(x))) throw new Error('计算超出数值范围，请核对输入值和单位。');
  }
  function checked(calc, v) {
    for (const f of calc.fields) {
      if (f.when && !f.when(v)) continue;
      if (f.type === 'select') {
        need(f.options.some(([key]) => key === String(v[f.k])), '请选择有效的「' + f.label + '」');
        continue;
      }
      if (f.type === 'text' || f.type === 'textarea') {
        need(typeof v[f.k] === 'string' && v[f.k].trim(), '请填写「' + f.label + '」');
        continue;
      }
      const x = v[f.k];
      need(Number.isFinite(x), '请核对「' + f.label + '」的数值和范围');
      if (f.min != null) need(x >= f.min, '「' + f.label + '」不能小于 ' + f.min);
      if (f.max != null) need(x <= f.max, '「' + f.label + '」不能大于 ' + f.max);
    }
  }

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
    return sign * y;
  }
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));

  function parseSeries(raw) {
    const tokens = String(raw || '').split(/[,，;；\s]+/).map(s => s.trim()).filter(Boolean);
    need(tokens.length >= 2, '至少需要 2 个有效测点才能计算样本标准差。');
    need(tokens.length <= 500, '测点数量请控制在 500 个以内。');
    const xs = tokens.map(t => {
      const n = Number(t);
      need(Number.isFinite(n), '测点「' + t + '」不是有效数字。');
      return n;
    });
    return xs;
  }

  const comma = {
    id: 'comma', name: '逗号刮刀 / 线棒 · 间隙与膜厚核算', group: '涂布头', sign: '⌒', isNew: true,
    keywords: '逗号刮刀 逗号刀 comma bar 线棒 Meyer Rod 间隙 膜厚 转移系数 湿膜 干膜 刮刀 涂布头 coating head',
    desc: '按设定间隙与转移系数估算湿膜、干膜和涂布量，并由目标干膜反算所需间隙。逗号刮刀转移系数常见约 0.45–0.65，须用实测标定。',
    fields: [
      num('gap', '设定间隙 G', 'μm', 100, 0.1, 2000),
      num('k', '转移系数 k', '0.3–1.0', 0.55, 0.3, 1),
      num('solid', '固含量', '%', 40, 0.1, 100),
      num('rho', '湿胶密度 ρw', 'g/cm³', 1.02, 0.01, 3),
      num('dryRho', '干膜密度 ρd', 'g/cm³', 1.15, 0.01, 3),
      num('dryTarget', '目标干膜厚度 hd,target', 'μm', 20, 0.01, 2000)
    ],
    calc(v) {
      checked(comma, v);
      const hw = v.gap * v.k;
      const hd = hw * (v.solid / 100) * (v.rho / v.dryRho);
      const wd = hd * v.dryRho;
      const ww = hw * v.rho;
      const greq = v.dryTarget * v.dryRho / (v.k * (v.solid / 100) * v.rho);
      const meyer = hw / 2.286;
      finiteAll([hw, hd, wd, ww, greq, meyer]);
      const notes = [];
      if (v.k < 0.45 || v.k > 0.65) notes.push('转移系数超出逗号刮刀常见窗口 0.45–0.65，请用刮样或测厚重新标定。');
      if (Math.abs(v.gap - greq) / greq > 0.08) notes.push('当前间隙与目标干膜反算间隙相差超过 8%，建议先改间隙再复核湿膜。');
      if (v.solid < 15) notes.push('固含量偏低，湿膜较厚时流平与干燥负荷会明显上升。');
      notes.push('线棒号按湿膜厚度 / 2.286 近似，仅供选型对照，不能代替厂家湿膜表。间隙增大或黏度升高时，实际转移系数通常下降。');
      return {
        cockpit: { dry: hd, wet: hw },
        rows: [
          R('预估湿膜厚度 hw', F(hw, 2), 'μm', true),
          R('预估干膜厚度 hd', F(hd, 2), 'μm', true),
          R('干涂布量 Wd', F(wd, 2), 'g/m²', true),
          R('湿涂布量 Ww', F(ww, 2), 'g/m²'),
          R('目标干膜所需间隙 Greq', F(greq, 2), 'μm', true),
          R('参考线棒号 Meyer Rod #', F(meyer, 1), ''),
          R('间隙相对目标偏差', F((v.gap - greq) / greq * 100, 1), '%')
        ],
        formula: 'hw = G · k\nhd = hw · (固含/100) · (ρw / ρd)\nWd = hd · ρd，Ww = hw · ρw\nGreq = hd,target · ρd / [k · (固含/100) · ρw]\nMeyer Rod # ≈ hw / 2.286',
        note: notes.join('')
      };
    }
  };

  const microgravure = {
    id: 'microgravure', name: '逆向微凹版 · 速比与转移校核', group: '涂布头', sign: '◍', isNew: true,
    keywords: '微凹 微凹版 逆向 microgravure reverse gravure 速比 网穴 转移率 毛细数 肋纹 ribbing 漏涂 涂布头',
    desc: '按逆向速比、网穴容积和转移率估算湿膜与干膜，并核算毛细数。速比、黏度和表面张力偏离窗口时提示肋纹或漏涂风险。',
    fields: [
      num('speed', '线速 Vw', 'm/min', 20, 0.1, 500),
      num('ratio', '微凹版速比 R = Vr / Vw', '', 1.5, 0.1, 5),
      num('cell', '网穴容积 Vcell', 'cm³/m²', 12, 0.1, 80),
      num('eta', '基础转移率 η', '%', 55, 1, 100),
      num('solid', '固含量', '%', 25, 0.1, 100),
      num('rho', '湿胶密度 ρw', 'g/cm³', 0.98, 0.01, 3),
      num('dryRho', '干膜密度 ρd', 'g/cm³', 1.12, 0.01, 3),
      num('visc', '胶液粘度 μ', 'mPa·s', 25, 0.1, 20000),
      num('sigma', '表面张力 σ', 'mN/m', 28, 10, 80)
    ],
    calc(v) {
      checked(microgravure, v);
      const vr = v.speed * v.ratio;
      const hw = v.cell * (v.eta / 100) * v.ratio;
      const hd = hw * (v.solid / 100) * (v.rho / v.dryRho);
      const wd = hd * v.dryRho;
      const mu = v.visc / 1000;
      const vw = v.speed / 60;
      const sigma = v.sigma / 1000;
      const ca = mu * vw / sigma;
      finiteAll([vr, hw, hd, wd, ca]);
      const warns = [];
      if (v.ratio < 1) warns.push('速比低于 1.0，逆向刮液不足，漏涂和横向厚薄差风险升高。');
      if (v.ratio > 2.8) warns.push('速比高于 2.8，辊面带液和飞溅风险升高，湿膜未必继续线性增加。');
      if (ca > 0.3) warns.push('毛细数偏高，弯月面不稳定，肋纹（Ribbing）风险上升。');
      if (ca < 0.01) warns.push('毛细数偏低，铺展与润湿可能不足，注意漏涂和缩孔。');
      if (v.eta < 35 || v.eta > 80) warns.push('转移率超出微凹常见窗口约 35%–80%，请用刮样复核。');
      warns.push('湿膜按网穴容积 × 转移率 × 速比估算。1 cm³/m² 对应 1 μm 几何湿膜。实际转移随刮刀压力、网纹和流变变化。');
      return {
        cockpit: { dry: hd, wet: hw, visc: mu },
        rows: [
          R('微凹版辊面线速 Vr', F(vr, 2), 'm/min', true),
          R('有效湿膜厚度 hw', F(hw, 2), 'μm', true),
          R('预估干膜厚度 hd', F(hd, 2), 'μm', true),
          R('干涂布量', F(wd, 2), 'g/m²'),
          R('毛细数 Ca', F(ca, 4), ''),
          R('湿涂布量', F(hw * v.rho, 2), 'g/m²'),
          R('速比判定', v.ratio < 1 || v.ratio > 2.8 ? '偏离常用窗口' : '常用窗口内', '')
        ],
        formula: 'Vr = Vw · R\nhw(μm) = Vcell(cm³/m²) · (η/100) · R\nhd = hw · (固含/100) · (ρw/ρd)\nCa = μ · Vw / σ，其中 μ 为 Pa·s，Vw 为 m/s，σ 为 N/m',
        note: warns.join('')
      };
    }
  };

  const corona = {
    id: 'corona', name: '电晕处理 · 瓦特密度与提速功率', group: '产线', sign: '⚡', isNew: true,
    keywords: '电晕 corona 瓦特密度 达因 表面处理 提速 功率 PET BOPP PE PI 前处理 process',
    desc: '由功率、幅宽、线速和处理面数计算瓦特密度与表面能量，并核算提速后保持处理强度或达到目标瓦特密度所需功率。',
    fields: [
      num('power', '电晕功率 P', 'kW', 2.5, 0.01, 200),
      num('width', '处理有效宽度 W', 'mm', 1000, 10, 5000),
      num('speed', '产线线速 V', 'm/min', 30, 0.1, 500),
      sel('sides', '处理面数', '1', [['1', '单面 = 1'], ['2', '双面 = 2']]),
      num('speed2', '目标提速线速 V2', 'm/min', 45, 0.1, 500),
      num('dTarget', '目标瓦特密度 Dtarget', 'W·min/m²', 80, 1, 500)
    ],
    calc(v) {
      checked(corona, v);
      const sides = Number(v.sides);
      const widthM = v.width / 1000;
      const dens = v.power * 1000 / (widthM * v.speed * sides);
      const energy = dens * 60;
      const pKeep = v.power * v.speed2 / v.speed;
      const pTarget = v.dTarget * widthM * v.speed2 * sides / 1000;
      finiteAll([dens, energy, pKeep, pTarget]);
      const windows = '公开经验窗口约：PET 40–80、BOPP 30–70、PE 50–100、PI 60–120 W·min/m²。实际达因还取决于电极间隙、湿度和存放时间。';
      const warns = [];
      if (dens < 25) warns.push('当前瓦特密度偏低，欠处理风险较高，附着力和印刷牢度可能不足。');
      else if (dens > 140) warns.push('当前瓦特密度偏高，过处理可能导致背面粘连、析出或薄膜脆化。');
      else warns.push('当前瓦特密度处于常见薄膜处理的中间区间，仍须用达因笔或接触角复核。');
      if (pKeep > v.power * 1.8) warns.push('提速后若保持当前处理强度，功率需求上升明显，请核对电源额定容量。');
      warns.push(windows);
      return {
        rows: [
          R('当前瓦特密度 D', F(dens, 2), 'W·min/m²', true),
          R('等效表面处理能量 E', F(energy, 1), 'J/m²', true),
          R('提速后保持强度所需功率 P2,keep', F(pKeep, 3), 'kW', true),
          R('提速后达到目标密度最低功率 P2,target', F(pTarget, 3), 'kW', true),
          R('相对目标瓦特密度', F(dens / v.dTarget * 100, 1), '%'),
          R('处理面积速率', F(widthM * v.speed * sides, 2), 'm²/min')
        ],
        formula: 'D = (P × 1000) / [(W/1000) × V × 面数]    单位 W·min/m²\nE = D × 60    单位 J/m²\nP2,keep = P × V2 / V\nP2,target = Dtarget × (W/1000) × V2 × 面数 / 1000',
        note: warns.join('')
      };
    }
  };

  const pipefilter = {
    id: 'pipefilter', name: '供液管道压降 · 剪切与过滤通量', group: '涂布头', sign: '⇉', isNew: true,
    keywords: '压降 过滤 通量 管道 剪切 雷诺数 层流 Hagen-Poiseuille 滤袋 供液 fluid supply 过滤器',
    desc: '按圆管层流公式估算平均流速、壁面剪切、雷诺数和沿程压降，并核算过滤通量。高黏供液时重点核对泵出口压力和滤芯面积。',
    fields: [
      num('flow', '供液流量 Q', 'mL/min', 600, 0.1, 1e6),
      num('dia', '管道内径 D', 'mm', 12, 0.5, 200),
      num('len', '管道总长 L', 'm', 8, 0.05, 200),
      num('visc', '胶液粘度 μ', 'mPa·s', 800, 0.1, 1e6),
      num('rho', '胶液密度 ρ', 'g/cm³', 1.02, 0.01, 3),
      num('area', '过滤面积 Af', 'm²', 0.25, 0.001, 50)
    ],
    calc(v) {
      checked(pipefilter, v);
      const q = v.flow * 1e-6 / 60;
      const d = v.dia / 1000;
      const mu = v.visc / 1000;
      const rho = v.rho * 1000;
      const vel = 4 * q / (Math.PI * d * d);
      const shear = 32 * q / (Math.PI * d * d * d);
      const re = rho * vel * d / mu;
      const dpPa = 128 * mu * v.len * q / (Math.PI * Math.pow(d, 4));
      const dpKPa = dpPa / 1000;
      const dpBar = dpPa / 1e5;
      const flux = (v.flow * 60 / 1000) / v.area;
      finiteAll([vel, shear, re, dpPa, flux]);
      const regime = re < 2300 ? '层流' : re < 4000 ? '过渡流' : '湍流';
      const warns = [];
      if (re >= 2300) warns.push('雷诺数已离开充分层流区，Hagen–Poiseuille 压降会偏低，需改用相应阻力公式。');
      if (dpBar > 2) warns.push('沿程压降超过 2 bar，供液泵和接头背压风险升高，可增大管径或缩短管路。');
      if (shear > 500) warns.push('管壁表观剪切较高，剪切变稀或凝胶体系的实际黏度可能低于设定值。');
      if (flux > 400) warns.push('过滤通量偏高，滤袋或滤芯压差上升快，建议加大过滤面积或降低流量。');
      else if (flux < 20) warns.push('过滤通量偏低，注意滤芯选型是否过大、是否存在死体积。');
      warns.push('压降按牛顿流体、等温、充分发展圆管层流计算，未计局部阻力、阀门和过滤器本身压差。');
      return {
        rows: [
          R('管内平均流速 v', F(vel, 4), 'm/s', true),
          R('管壁表观剪切速率', F(shear, 2), 's⁻¹', true),
          R('雷诺数 Re', F(re, 2), ''),
          R('流态判定', regime, '', true),
          R('沿程压降 ΔP', F(dpKPa, 3), 'kPa', true),
          R('沿程压降 ΔP', F(dpBar, 4), 'bar', true),
          R('过滤通量 J', F(flux, 2), 'L/(m²·h)', true)
        ],
        formula: 'v = 4Q / (π D²)\nγ̇w = 32Q / (π D³)\nRe = ρ v D / μ\nΔP = 128 μ L Q / (π D⁴)\nJ = (Q × 60 / 1000) / Af\nQ、D、L、μ、ρ 均先换算到 SI：m³/s、m、Pa·s、kg/m³',
        note: warns.join('')
      };
    }
  };

  const curing = {
    id: 'curing', name: '熟化室固化 · Arrhenius 温度-时间换算', group: '干燥排风', sign: '♨', isNew: true,
    keywords: '熟化 固化 curing Arrhenius Q10 活化能 适用期 胶槽温度 温度时间换算 drying',
    desc: '用温度系数 Q10 或活化能，把基准熟化温度和时间换算到目标温度，并估计胶槽温度下的适用期。高温缩短时间的同时要核对基材变形。',
    fields: [
      sel('mode', '温度系数口径', 'q10', [['q10', '温度系数 Q10'], ['ea', '活化能 Ea']]),
      num('t1', '基准熟化温度 T1', '°C', 45, -20, 180),
      num('time1', '基准熟化时间 t1', 'h', 48, 0.01, 720),
      num('t2', '目标熟化温度 T2', '°C', 60, -20, 180),
      num('q10', '温度系数 Q10', '', 2.0, 1.01, 5, { when: v => v.mode === 'q10' }),
      num('ea', '活化能 Ea', 'kJ/mol', 60, 5, 250, { when: v => v.mode === 'ea' }),
      num('pot', '胶液 25°C 参考适用期 tpot', 'h', 8, 0.05, 240),
      num('tank', '现场胶槽温度 Ttank', '°C', 30, -10, 80)
    ],
    calc(v) {
      checked(curing, v);
      const Rgas = 8.314462618;
      const kelvin = t => t + 273.15;
      need(kelvin(v.t1) > 0 && kelvin(v.t2) > 0 && kelvin(v.tank) > 0, '温度必须高于绝对零度。');
      let q10, ea;
      if (v.mode === 'ea') {
        ea = v.ea;
        const tA = kelvin(v.t1), tB = tA + 10;
        q10 = Math.exp((ea * 1000 / Rgas) * (1 / tA - 1 / tB));
      } else {
        q10 = v.q10;
        const tA = kelvin(v.t1), tB = tA + 10;
        ea = (Rgas * Math.log(q10) / (1 / tA - 1 / tB)) / 1000;
      }
      const k = Math.pow(q10, (v.t2 - v.t1) / 10);
      const t2 = v.time1 / k;
      const potActual = v.pot / Math.pow(q10, (v.tank - 25) / 10);
      finiteAll([q10, ea, k, t2, potActual]);
      const warns = [];
      if (q10 < 1.8 || q10 > 2.5) warns.push('Q10 超出常见 1.8–2.5 窗口，换算结果对温度更敏感，请用同配方实测复核。');
      if (v.t2 >= 80) warns.push('目标熟化温度较高，需兼顾基材热变形、残余应力和胶层内聚。');
      if (v.t2 < v.t1) warns.push('目标温度低于基准温度，等效时间会延长，请确认库存与交期。');
      if (potActual < 2) warns.push('胶槽温度下适用期不足 2 h，注意凝胶、拉丝和涂布条道。');
      if (v.tank > 40) warns.push('胶槽温度偏高，适用期缩短，循环量和回胶时间要一起缩短。');
      warns.push('Q10 与 Arrhenius 换算只描述温度对反应速率的近似影响，不能代替剥离力、凝胶率和残留单体检测。');
      return {
        rows: [
          R('加速倍率 K', F(k, 3), '', true),
          R('目标温度等效熟化时间 t2', F(t2, 2), 'h', true),
          R('目标温度等效熟化时间', F(t2 / 24, 3), '天', true),
          R('等效温度系数 Q10', F(q10, 3), ''),
          R('对应表观活化能 Ea', F(ea, 2), 'kJ/mol', true),
          R('现场胶槽适用期 tpot,actual', F(potActual, 2), 'h', true),
          R('相对基准时间变化', F((t2 / v.time1 - 1) * 100, 1), '%')
        ],
        formula: 'K = Q10 ^ ((T2 − T1) / 10)\nt2 = t1 / K\nQ10 与 Ea 互换：Q10 = exp[(Ea/R) · (1/T1 − 1/(T1+10))]，T 用开尔文\ntpot,actual = tpot / Q10 ^ ((Ttank − 25) / 10)',
        note: warns.join('')
      };
    }
  };

  const splice = {
    id: 'splice', name: '换卷接头 · 修边与收率损耗核算', group: '卷绕', sign: '✂', isNew: true,
    keywords: '换卷 接头 修边 收率 损耗 利用率 splice trim yield 母卷 起机 停机 生产成本 production',
    desc: '从母卷长度、幅宽、起停废料和接头次数核算净产出、长度/幅宽利用率和综合面积收率，并折算单卷损耗成本。',
    fields: [
      num('len0', '母卷原长 L0', 'm', 3000, 1, 1e6),
      num('width0', '母卷幅宽 W0', 'mm', 1050, 1, 5000),
      num('widthNet', '成品有效幅宽 Wnet', 'mm', 1000, 1, 5000),
      num('start', '起机+停机废料总长 Lstart', 'm', 80, 0, 1e5),
      num('splice', '单次换卷/接带废料 Lsplice', 'm', 25, 0, 1e4),
      num('nSplice', '接头次数 Nsplice', '次', 2, 0, 200, { step: 1 }),
      num('price', '单价/综合成本', '元/m²', 6.5, 0, 1e5)
    ],
    calc(v) {
      checked(splice, v);
      need(Number.isInteger(v.nSplice), '接头次数须为整数。');
      need(v.widthNet <= v.width0, '成品有效幅宽不能大于母卷幅宽。');
      const wasteLen = v.start + v.nSplice * v.splice;
      const lenNet = Math.max(0, v.len0 - wasteLen);
      const sNet = lenNet * v.widthNet / 1000;
      const s0 = v.len0 * v.width0 / 1000;
      const lenUtil = lenNet / v.len0 * 100;
      const widthUtil = v.widthNet / v.width0 * 100;
      const areaYield = s0 > 0 ? sNet / s0 * 100 : 0;
      const trimArea = v.len0 * (v.width0 - v.widthNet) / 1000;
      const spliceArea = Math.min(v.len0, wasteLen) * v.widthNet / 1000;
      const lossArea = Math.max(0, s0 - sNet);
      const lossCost = lossArea * v.price;
      finiteAll([lenNet, sNet, s0, lenUtil, widthUtil, areaYield, trimArea, spliceArea, lossArea, lossCost]);
      const warns = [];
      if (wasteLen >= v.len0) warns.push('起停与接头废料已达到或超过母卷原长，有效产出长度为 0。');
      if (areaYield < 85) warns.push('综合面积收率低于 85%，优先核对修边量和接头废料。');
      if (widthUtil < 90) warns.push('幅宽利用率低于 90%，修边损耗偏高。');
      if (v.nSplice >= 4) warns.push('接头次数较多，除长度损失外还要计入接头厚度和后续分切风险。');
      warns.push('净面积按有效幅宽 × 有效长度计算。修边按母卷全长计，起停接头按有效幅宽计。成本为综合单价估算。');
      return {
        rows: [
          R('有效产出长度 Lnet', F(lenNet, 1), 'm', true),
          R('净产出面积 Snet', F(sNet, 2), 'm²', true),
          R('母卷毛面积 S0', F(s0, 2), 'm²'),
          R('长度利用率', F(lenUtil, 2), '%', true),
          R('幅宽/修边利用率', F(widthUtil, 2), '%', true),
          R('综合面积收率', F(areaYield, 2), '%', true),
          R('修边损耗面积', F(trimArea, 2), 'm²'),
          R('起停接头损耗面积', F(spliceArea, 2), 'm²'),
          R('单卷损耗面积', F(lossArea, 2), 'm²'),
          R('单卷损耗折合成本', F(lossCost, 2), '元', true)
        ],
        formula: 'Lnet = max(0, L0 − Lstart − Nsplice · Lsplice)\nSnet = Lnet · Wnet / 1000，S0 = L0 · W0 / 1000\n长度利用率 = Lnet / L0，幅宽利用率 = Wnet / W0，综合面积收率 = Snet / S0\n修边损耗面积 = L0 · (W0 − Wnet) / 1000\n起停接头损耗面积 = min(L0, Lstart + Nsplice · Lsplice) · Wnet / 1000',
        note: warns.join('')
      };
    }
  };

  const dewpoint = {
    id: 'dewpoint', name: '涂布间露点 · 发白与结露预警', group: '干燥排风', sign: '💧', isNew: true,
    keywords: '露点 结露 发白 blushing 湿度 冷却辊 膜面降温 dew point 相对湿度 环境 environment',
    desc: '用 Magnus 公式计算露点和含湿量，比较挥发后膜面、冷却辊水温与露点的裕度，给出安全、临界或高风险分级。',
    fields: [
      num('temp', '车间环境温度 T', '°C', 23, -10, 60),
      num('rh', '相对湿度 RH', '%', 55, 1, 100),
      num('evap', '溶剂挥发膜面降温 ΔTevap', '°C', 8, 0, 40),
      num('chill', '冷却辊水温 Tchill', '°C', 16, -5, 40)
    ],
    calc(v) {
      checked(dewpoint, v);
      const a = 17.625, b = 243.04;
      const gamma = Math.log(v.rh / 100) + a * v.temp / (b + v.temp);
      const td = b * gamma / (a - gamma);
      const es = 0.61094 * Math.exp(a * v.temp / (v.temp + b));
      const ah = 216.7 * (v.rh / 100) * (es * 10) / (v.temp + 273.15);
      const tFilm = v.temp - v.evap;
      const filmMargin = tFilm - td;
      const chillMargin = v.chill - td;
      const safeChill = td + 3;
      finiteAll([td, es, ah, tFilm, filmMargin, chillMargin, safeChill]);
      const grade = m => m >= 3 ? '安全' : m >= 0 ? '临界' : '高风险';
      const filmGrade = grade(filmMargin);
      const chillGrade = grade(chillMargin);
      const warns = [];
      if (filmGrade !== '安全') warns.push('膜面距露点裕度不足，溶剂型湿膜发白（Blushing）风险升高，可降低湿度、提高室温或减少过快表干。');
      if (chillGrade !== '安全') warns.push('冷却辊水温接近或低于露点，辊面结露会带到基材背面或涂布面。建议水温不低于 ' + F(safeChill, 1) + ' °C。');
      if (v.rh >= 70) warns.push('相对湿度偏高，即使温度正常，露点也会明显抬升。');
      warns.push('露点按 Magnus 公式 a=17.625、b=243.04 计算。膜面降温取经验输入，不能代替红外测温。');
      return {
        rows: [
          R('空气露点温度 Td', F(td, 2), '°C', true),
          R('饱和水汽压', F(es, 3), 'kPa'),
          R('绝对含湿量', F(ah, 2), 'g/m³'),
          R('挥发后膜面预估温度 Tfilm', F(tFilm, 2), '°C', true),
          R('膜面距露点安全裕度', F(filmMargin, 2), '°C', true),
          R('冷却辊防结露裕度', F(chillMargin, 2), '°C', true),
          R('建议最低安全水温', F(safeChill, 2), '°C', true),
          R('发白风险分级', filmGrade, '', true),
          R('冷却辊结露分级', chillGrade, '', true)
        ],
        formula: 'γ = ln(RH/100) + 17.625·T / (243.04 + T)\nTd = 243.04·γ / (17.625 − γ)\n饱和水汽压 es(kPa) = 0.61094 · exp[17.625·T / (T + 243.04)]\n绝对含湿量(g/m³) ≈ 216.7 · (RH/100 · es_hPa) / (T + 273.15)\nTfilm = T − ΔTevap，安全水温建议 Td + 3 °C',
        note: warns.join('')
      };
    }
  };

  const SPC_DEFAULT = '20.1, 19.8, 20.3, 20.0, 19.9, 20.2, 20.1, 19.7, 20.4, 20.0';
  const spc = {
    id: 'spc', name: '膜厚 / 剥离力 SPC · Cp / Cpk 与均匀性', group: '工具', sign: 'σ', isNew: true,
    keywords: 'SPC Cpk Cp 过程能力 均匀性 标准差 膜厚 剥离力 PPM 控制图 quality 统计',
    desc: '粘贴逗号、空格或换行分隔的测点，计算均值、样本标准差、Cp/Cpk、偏移度和正态近似超规不良率。规格上下限须与目标值一起核对。',
    fields: [
      textField('series', '实测数据序列', SPC_DEFAULT),
      num('usl', '规格上限 USL', '', 22, -1e6, 1e6),
      num('lsl', '规格下限 LSL', '', 18, -1e6, 1e6),
      num('target', '目标值 Target', '', 20, -1e6, 1e6)
    ],
    calc(v) {
      checked(spc, v);
      need(v.usl > v.lsl, '规格上限必须大于规格下限。');
      need(v.target >= v.lsl && v.target <= v.usl, '目标值应落在规格上下限之间。');
      const xs = parseSeries(v.series);
      const n = xs.length;
      const mean = xs.reduce((s, x) => s + x, 0) / n;
      const variance = xs.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (n - 1);
      const sd = Math.sqrt(variance);
      const min = Math.min.apply(null, xs);
      const max = Math.max.apply(null, xs);
      const range = max - min;
      need(sd > 0, '样本标准差为 0，无法计算过程能力。');
      need(Math.abs(mean) > 0, '均值为 0，无法计算离散系数。');
      const cv = sd / Math.abs(mean) * 100;
      const rangePct = range / Math.abs(mean) * 100;
      const cp = (v.usl - v.lsl) / (6 * sd);
      const cpu = (v.usl - mean) / (3 * sd);
      const cpl = (mean - v.lsl) / (3 * sd);
      const cpk = Math.min(cpu, cpl);
      const ca = (mean - v.target) / ((v.usl - v.lsl) / 2) * 100;
      const ppm = (1 - Phi((v.usl - mean) / sd) + Phi((v.lsl - mean) / sd)) * 1e6;
      finiteAll([mean, sd, range, cv, rangePct, cp, cpu, cpl, cpk, ca, ppm]);
      const grade = cpk >= 1.67 ? '优秀' : cpk >= 1.33 ? '充足' : cpk >= 1 ? '警戒' : '不足';
      const warns = [];
      if (n < 30) warns.push('样本数少于 30，Cp/Cpk 仅作摸底，正式放行请按控制计划增加样本。');
      if (Math.abs(ca) > 25) warns.push('均值相对目标偏移较大，先校正中心再谈缩小波动。');
      if (cpk < 1) warns.push('Cpk 不足 1.0，过程能力不够，超规风险高。');
      else if (cpk < 1.33) warns.push('Cpk 处于 1.0–1.33 警戒区，建议加密抽检并追查横向或纵向漂移。');
      warns.push('不良率按正态分布近似。横向极差占比用极差/均值，适合快速看均匀性，不能代替分区 Cpk。');
      return {
        rows: [
          R('有效样本数 n', String(n), ''),
          R('均值 x̄', F(mean, 4), '', true),
          R('样本标准差 s', F(sd, 4), '', true),
          R('极差 R', F(range, 4), ''),
          R('离散系数 CV', F(cv, 2), '%'),
          R('横向极差占比 R/x̄', F(rangePct, 2), '%'),
          R('过程能力 Cp', F(cp, 3), '', true),
          R('上限能力 CPU', F(cpu, 3), ''),
          R('下限能力 CPL', F(cpl, 3), ''),
          R('过程能力 Cpk', F(cpk, 3), '', true),
          R('偏移度 Ca', F(ca, 2), '%'),
          R('预估超规不良率', F(ppm, 1), 'PPM', true),
          R('能力等级判定', grade, '', true)
        ],
        formula: 's = √[Σ(xi − x̄)² / (n − 1)]\nCp = (USL − LSL) / (6s)\nCPU = (USL − x̄) / (3s)，CPL = (x̄ − LSL) / (3s)，Cpk = min(CPU, CPL)\nCa% = (x̄ − Target) / [(USL − LSL)/2] × 100%\nPPM 按正态近似：Φ 为标准正态分布函数',
        note: warns.join('')
      };
    }
  };

  const tools = [comma, microgravure, corona, pipefilter, curing, splice, dewpoint, spc];
  window.CALCS.push.apply(window.CALCS, tools);
  const preferred = ['材料', '涂布头', '干燥排风', '卷绕', '安全环保', '产线', '化学品', '锂电', '工具'];
  const groups = preferred.filter(g => window.CALCS.some(c => c.group === g));
  window.CALCS.forEach(c => { if (groups.indexOf(c.group) < 0) groups.push(c.group); });
  window.CALC_GROUPS = groups;
})();
