/* 第二批公开工程估算。公式与默认值仅用于现场试算，不含内部配方或产线参数。 */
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
  const AIR_MU = 1.81e-5;
  const WATER_CP = 4.186;
  const G_ACC = 9.80665;
  const R_GAS = 8.314462618;
  const M2_PER_100IN2 = 100 * 0.0254 * 0.0254;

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
      const x = v[f.k];
      need(Number.isFinite(x), '请核对「' + f.label + '」的数值和范围');
      if (f.min != null) need(x >= f.min, '「' + f.label + '」不能小于 ' + f.min);
      if (f.max != null) need(x <= f.max, '「' + f.label + '」不能大于 ' + f.max);
    }
  }
  function toUm(value, unit) {
    if (unit === 'mil') return value * 25.4;
    if (unit === 'gauge') return value * 0.254;
    return value;
  }

  const airlub = {
    id: 'airlub', name: '导辊气膜打滑与开槽设计', group: '卷绕', sign: '◌', isNew: true,
    keywords: 'airlub 气膜 打滑 导辊 开槽 Knox Sweeney 包角 粗糙度 张力比 air lubrication slip groove idler',
    desc: '按 Knox–Sweeney 公式估算卷材与导辊之间的气膜厚度，比较粗糙度并给出有效摩擦、防打滑张力比和开槽建议。',
    fields: [
      num('speed', '线速', 'm/min', 40, 0.1, 800),
      num('tension', '单幅张力', 'N/m', 120, 1, 2000),
      num('dia', '导辊直径', 'mm', 100, 10, 800),
      num('rq', '基材与辊面综合粗糙度 Rq', 'μm', 1.0, 0.05, 20),
      num('wrap', '包角', '°', 120, 5, 270),
      num('mu0', '静摩擦系数 μ0', '', 0.30, 0.02, 1.2)
    ],
    calc(v) {
      checked(airlub, v);
      const speed = v.speed / 60;
      const radius = v.dia / 2000;
      const haM = 0.643 * radius * Math.pow(12 * AIR_MU * speed / v.tension, 2 / 3);
      const ha = haM * 1e6;
      const ratio = ha / v.rq;
      const muEff = v.mu0 / (1 + ratio * ratio);
      const wrapRad = v.wrap * Math.PI / 180;
      const tmax = Math.exp(muEff * wrapRad);
      finiteAll([ha, ratio, muEff, tmax]);
      const grade = ratio < 1 ? '低' : ratio < 2.5 ? '中' : '高';
      const grooveW = Math.max(1.0, v.dia / 80);
      const grooveP = Math.max(8, v.dia / 8);
      const warns = [];
      if (grade === '高') warns.push('气膜厚度明显高于综合粗糙度，导辊接近空气轴承状态，打滑和跑偏风险高。');
      else if (grade === '中') warns.push('气膜与粗糙度相当，高速或低张力时牵引下降，建议复核包角和辊面粗糙度。');
      else warns.push('气膜尚未完全托起卷材，当前张力下牵引相对充足。');
      if (tmax < 1.15) warns.push('有效张力比偏低，驱动辊或制动辊可能无法传递所需张力差。');
      warns.push('气膜按空气黏度 1.81×10⁻⁵ Pa·s、自由转动导辊 Vr≈Vw 估算。开槽宽度与槽距为经验建议，需结合辊径和清洁要求复核。');
      return {
        rows: [
          R('Knox–Sweeney 气膜厚度 ha', F(ha, 3), 'μm', true),
          R('气膜/粗糙度比 ha/Rq', F(ratio, 3), '', true),
          R('有效摩擦系数 μeff', F(muEff, 4), ''),
          R('防打滑最大张力比 T2/T1', F(tmax, 3), '', true),
          R('打滑风险分级', grade, '', true),
          R('建议开槽宽度', F(grooveW, 2), 'mm'),
          R('建议槽距', F(grooveP, 1), 'mm'),
          R('建议槽型', ratio >= 1 ? '螺旋槽优先，低速可用直槽' : '可保持光辊或浅直槽', '')
        ],
        formula: 'ha = 0.643 · R · [12 μair · V / T]^(2/3)\nμair = 1.81×10⁻⁵ Pa·s，R 为辊半径，V 为 m/s，T 为 N/m\nμeff = μ0 / [1 + (ha/Rq)²]\nT2/T1 = exp(μeff · θ)，θ 为包角弧度',
        note: warns.join('')
      };
    }
  };

  const wrinkle = {
    id: 'wrinkle', name: '卷材起皱预测与辊平行度校核', group: '卷绕', sign: '〰', isNew: true,
    keywords: 'wrinkle 起皱 褶皱 平行度 偏斜 导辊 wrinkle misalignment PET BOPP PI 张力 弹性模量',
    desc: '由导辊不平行度、跨距和幅宽估算横向应变差与低张力侧张力，判断斜向折皱风险。弹性模量可按常见基材快捷填入。',
    presets: {
      key: 'mat',
      map: {
        pet: { eMod: 4000 },
        bopp: { eMod: 2200 },
        pi: { eMod: 3000 },
        pe: { eMod: 300 },
        alu: { eMod: 69000 },
        custom: {}
      }
    },
    fields: [
      sel('mat', '基材快捷参考', 'pet', [['pet', 'PET · E≈4000 MPa'], ['bopp', 'BOPP · E≈2200 MPa'], ['pi', 'PI · E≈3000 MPa'], ['pe', 'PE · E≈300 MPa'], ['alu', '铝箔 · E≈69000 MPa'], ['custom', '自定义弹性模量']]),
      sel('mode', '不平行度口径', 'slope', [['slope', '单位长度偏差 mm/m'], ['total', '跨距内总偏差 mm']]),
      num('mis', '导辊不平行度', 'mm/m 或 mm', 0.20, 0, 20),
      num('span', '跨距', 'm', 1.5, 0.1, 20),
      num('width', '幅宽', 'mm', 1000, 10, 5000),
      num('thick', '膜厚', 'μm', 25, 1, 2000),
      num('eMod', '基材弹性模量 E', 'MPa', 4000, 10, 250000),
      num('tension', '运行张力', 'N/m', 80, 1, 2000)
    ],
    calc(v) {
      checked(wrinkle, v);
      const slope = v.mode === 'slope' ? v.mis / 1000 : (v.mis / 1000) / v.span;
      const widthM = v.width / 1000;
      const dEps = widthM * slope / v.span;
      const et = v.eMod * 1e6 * (v.thick * 1e-6);
      const strain = v.tension / et * 100;
      const tau = (v.eMod / 2.6) * slope;
      const tLow = v.tension - 0.5 * et * dEps;
      const safety = (0.5 * et * dEps) > 0 ? v.tension / (0.5 * et * dEps) : 999;
      finiteAll([slope, dEps, et, strain, tau, tLow, safety]);
      const grade = tLow <= 0 || safety < 1.2 ? '高' : safety < 2.5 ? '中' : '低';
      const warns = [];
      if (grade === '高') warns.push('低张力侧接近或进入压缩，斜向折皱风险高，应先校正辊平行度或提高张力。');
      else if (grade === '中') warns.push('偏斜安全系数偏低，宽幅或薄膜更容易出现斜皱，建议复测辊端偏差。');
      else warns.push('当前平行度与张力组合下，斜向折皱风险较低。');
      if (strain > 0.4) warns.push('纵向拉应变偏高，薄膜可能进入明显弹性变形区。');
      warns.push('模型按小偏斜、线弹性薄膜估算。实际起皱还受辊面摩擦、展平辊和横向厚度差影响。');
      return {
        rows: [
          R('卷材拉应变', F(strain, 4), '%', true),
          R('横向剪应力估算', F(tau, 3), 'MPa'),
          R('边缘应变差', F(dEps * 100, 4), '%'),
          R('低张力侧估算张力', F(tLow, 2), 'N/m', true),
          R('起皱临界张力/偏斜安全系数', F(safety, 2), '', true),
          R('斜向折皱风险等级', grade, '', true),
          R('等效偏斜角', F(Math.atan(slope) * 180 / Math.PI, 4), '°')
        ],
        formula: '纵向应变 ε = T / (E · t)\n边缘应变差 Δε = 幅宽 · 斜率 / 跨距\n低张力侧张力 ≈ T − ½ · E · t · Δε\n安全系数 = T / (½ · E · t · Δε)\n剪应力估算 τ ≈ G · 斜率，G ≈ E / 2.6',
        note: warns.join('')
      };
    }
  };

  const MAT_ROLL = {
    steel: { e: 206, rho: 7850, name: '钢' },
    alu: { e: 70, rho: 2700, name: '铝' },
    cf: { e: 150, rho: 1600, name: '碳纤维' }
  };
  const rollerbend = {
    id: 'rollerbend', name: '辊筒挠度与压弯变形核算', group: '产线', sign: '⌒', isNew: true,
    keywords: 'rollerbend 挠度 辊筒 压弯 惯性矩 长径比 钢辊 铝辊 碳纤维 deflection roller bend stiffness',
    desc: '按空心圆筒截面估算惯性矩、质量和简支梁挠度，校核涂布或贴合辊的长径比与平整度。',
    presets: {
      key: 'mat',
      map: { steel: { eMod: 206 }, alu: { eMod: 70 }, cf: { eMod: 150 } }
    },
    fields: [
      num('len', '辊面长度 L', 'mm', 1400, 50, 8000),
      num('dia', '外径 D', 'mm', 150, 20, 1200),
      num('wall', '壁厚 t', 'mm', 15, 1, 200),
      sel('mat', '材质', 'steel', [['steel', '钢 · E=206 GPa'], ['alu', '铝 · E=70 GPa'], ['cf', '碳纤维 · E=150 GPa']]),
      num('eMod', '弹性模量 E', 'GPa', 206, 10, 400),
      num('load', '均布载荷', 'N/m', 200, 0, 20000),
      sel('weight', '是否计入自重', 'yes', [['yes', '计入自重'], ['no', '不计自重']])
    ],
    calc(v) {
      checked(rollerbend, v);
      need(v.wall * 2 < v.dia, '壁厚过大，内径必须大于 0。');
      const dOut = v.dia / 1000, dIn = (v.dia - 2 * v.wall) / 1000, len = v.len / 1000;
      const inertia = Math.PI / 64 * (dOut ** 4 - dIn ** 4);
      const rho = MAT_ROLL[v.mat].rho;
      const mass = rho * Math.PI / 4 * (dOut ** 2 - dIn ** 2) * len;
      const ePa = v.eMod * 1e9;
      const wSelf = mass * G_ACC / len;
      const defl = w => 5 * w * len ** 4 / (384 * ePa * inertia) * 1e6;
      const dSelf = v.weight === 'yes' ? defl(wSelf) : 0;
      const dLoad = defl(v.load);
      const dTot = dSelf + dLoad;
      const ld = v.len / v.dia;
      finiteAll([inertia, mass, dSelf, dLoad, dTot, ld]);
      const warns = [];
      if (dTot > 50) warns.push('总挠度超过 50 μm，涂布或贴合横向间隙可能明显不均。');
      else if (dTot > 25) warns.push('总挠度超过 25 μm，精密涂布建议复核辊径、壁厚或跨距。');
      if (ld > 12) warns.push('长径比偏大，辊筒更容易出现中部挠度。');
      if (v.wall < v.dia * 0.06) warns.push('壁厚相对外径偏薄，需同时核对局部压扁和临界转速。');
      warns.push('挠度按两端简支、均布载荷估算，未计轴头、轴承座变形和动态不平衡。');
      return {
        rows: [
          R('截面惯性矩 I', F(inertia * 1e8, 3), 'cm⁴', true),
          R('辊筒估算质量', F(mass, 2), 'kg'),
          R('自重挠度', F(dSelf, 2), 'μm'),
          R('载荷挠度', F(dLoad, 2), 'μm', true),
          R('总挠度', F(dTot, 2), 'μm', true),
          R('长径比 L/D', F(ld, 2), '', true),
          R('平整度校核', dTot > 50 ? '需加强刚度' : dTot > 25 ? '精密工况需复核' : '常见窗口内', '')
        ],
        formula: 'I = π/64 · (D⁴ − d⁴)\n简支均布载荷最大挠度 δ = 5 w L⁴ / (384 E I)\n自重线载荷 w = m g / L\n质量按所选材质密度估算：钢 7850、铝 2700、碳纤维 1600 kg/m³',
        note: warns.join('')
      };
    }
  };

  const inkvol = {
    id: 'inkvol', name: '试制配胶量与死体积涂布长度', group: '材料', sign: '▣', isNew: true,
    keywords: 'inkvol 配胶 死体积 试制 涂布长度 供液流量 管路 过滤 模头 trial batch dead volume',
    desc: '扣除管路、过滤和模头死体积后，估算当前配胶可涂长度、流量和达到目标米数所需的最低配胶量。',
    fields: [
      num('mass', '配胶总质量', 'kg', 5, 0.01, 5000),
      num('rho', '胶液密度', 'g/cm³', 1.05, 0.2, 3),
      num('dead', '管路+过滤+模头死体积', 'L', 0.8, 0, 200),
      num('wet', '目标湿膜厚', 'μm', 40, 0.1, 2000),
      num('width', '涂布幅宽', 'mm', 500, 10, 4000),
      num('speed', '线速', 'm/min', 15, 0.1, 400),
      num('target', '目标试制米数', 'm', 80, 0.1, 1e5)
    ],
    calc(v) {
      checked(inkvol, v);
      const vol = v.mass / v.rho;
      need(vol > v.dead, '配胶体积不足以充满死体积，请增加配胶量或减少死体积。');
      const usable = vol - v.dead;
      const widthM = v.width / 1000;
      const len = usable * 1000 / (v.wet * widthM);
      const flow = v.wet * widthM * v.speed;
      const minutes = usable * 1000 / flow;
      const needVol = v.dead + v.wet * widthM * v.target / 1000;
      const needMass = needVol * v.rho;
      const gap = v.mass - needMass;
      finiteAll([vol, usable, len, flow, minutes, needMass, gap]);
      const warns = [];
      if (gap < 0) warns.push('当前配胶量不足以覆盖死体积和目标米数，缺口约 ' + F(-gap, 3) + ' kg。');
      else warns.push('当前配胶相对目标米数余量约 ' + F(gap, 3) + ' kg。');
      if (v.dead / vol > 0.35) warns.push('死体积占比偏高，试制浪费大，可缩短管路或改用小腔体过滤器。');
      warns.push('长度按湿膜体积守恒估算，未计回流、刮边和清洗损耗。流量按连续满幅涂布计算。');
      return {
        rows: [
          R('配胶总体积', F(vol, 3), 'L', true),
          R('有效可涂体积', F(usable, 3), 'L', true),
          R('当前配胶可涂有效长度', F(len, 2), 'm', true),
          R('供液流量', F(flow, 2), 'mL/min', true),
          R('可涂时长', F(minutes, 2), 'min'),
          R('达到目标米数最低配胶量', F(needMass, 3), 'kg', true),
          R(gap >= 0 ? '配胶余量' : '配胶缺口', F(Math.abs(gap), 3), 'kg', true)
        ],
        formula: '体积(L) = 质量(kg) / 密度(g/cm³)\n有效体积 = 总体积 − 死体积\n可涂长度(m) = 有效体积(L) × 1000 / [湿膜(μm) × 幅宽(m)]\n流量(mL/min) = 湿膜(μm) × 幅宽(m) × 线速(m/min)',
        note: warns.join('')
      };
    }
  };

  const revroll = {
    id: 'revroll', name: '逆转辊 / 五辊无溶剂复合涂布量', group: '涂布头', sign: '↺', isNew: true,
    keywords: 'revroll 逆转辊 五辊 无溶剂 计量间隙 速比 剪切速率 reverse roll five roll solventless 飞墨',
    desc: '按计量间隙、逆转计量速比、涂布辊速比和转移系数估算湿膜、干涂布量，并校核计量间隙剪切与飞墨窗口。',
    fields: [
      num('speed', '线速', 'm/min', 20, 0.1, 400),
      num('coatRatio', '涂布辊速比', '', 1.10, 0.2, 3),
      num('meterRatio', '计量辊速比（逆转）', '', 0.30, 0.05, 1.5),
      num('gap', '计量间隙', 'μm', 80, 1, 800),
      num('k', '转移系数', '', 0.70, 0.1, 1.2),
      num('solid', '胶液固含', '%', 100, 1, 100),
      num('rho', '胶液密度', 'g/cm³', 1.05, 0.2, 3),
      num('dryRho', '干膜密度', 'g/cm³', 1.10, 0.2, 3)
    ],
    calc(v) {
      checked(revroll, v);
      const meterFilm = v.gap / (1 + 0.5 * v.meterRatio);
      const hw = meterFilm * v.k * v.coatRatio;
      const wd = hw * v.rho * v.solid / 100;
      const hd = wd / v.dryRho;
      const vCoat = v.speed * v.coatRatio / 60;
      const vRel = vCoat * (1 + v.meterRatio);
      const shear = vRel / (v.gap * 1e-6);
      finiteAll([meterFilm, hw, wd, hd, shear]);
      const warns = [];
      if (v.meterRatio < 0.15) warns.push('计量辊逆转速比偏低，刮余胶能力不足，湿膜可能偏厚。');
      if (v.meterRatio > 0.8) warns.push('计量辊逆转速比偏高，回流和飞墨风险上升。');
      if (shear > 2e5) warns.push('计量间隙剪切速率很高，无溶剂胶可能升温、拉丝或飞墨。');
      if (v.coatRatio > 1.4) warns.push('涂布辊速比偏高，转移过量时容易出现厚边或回流。');
      warns.push('湿膜按计量间隙、逆转刮薄、转移系数和涂布辊速比串联估算。实际转移须用刮样标定。');
      return {
        rows: [
          R('计量后辊面湿膜', F(meterFilm, 2), 'μm'),
          R('理论湿膜厚度', F(hw, 2), 'μm', true),
          R('干涂布量', F(wd, 2), 'g/m²', true),
          R('干膜厚度', F(hd, 2), 'μm', true),
          R('计量间隙剪切速率', F(shear, 0), 's⁻¹', true),
          R('涂布辊面线速', F(v.speed * v.coatRatio, 2), 'm/min'),
          R('回流/飞墨窗口', (v.meterRatio > 0.8 || shear > 2e5) ? '偏离常用窗口' : '常用窗口内', '')
        ],
        formula: '计量后辊面湿膜 = 间隙 / (1 + 0.5 × 计量辊速比)\n理论湿膜 = 计量后辊面湿膜 × 转移系数 × 涂布辊速比\n干涂布量 = 湿膜 × 密度 × 固含\n剪切速率 = 涂布辊与计量辊相对线速 / 间隙',
        note: warns.join('')
      };
    }
  };

  const chillroll = {
    id: 'chillroll', name: '冷却辊降温与冷冻水流量核算', group: '干燥排风', sign: '❄', isNew: true,
    keywords: 'chillroll chill 冷却辊 冷冻水 收卷温度 换热量 接触时间 chill roll cooling water 热粘连 结露',
    desc: '按膜材降温负荷估算换热量和冷冻水最小流量，并给出包角接触时间及收卷热粘连、结露提醒。',
    fields: [
      num('tin', '进辊膜温', '°C', 45, -10, 180),
      num('tout', '目标收卷膜温', '°C', 28, -10, 120),
      num('speed', '线速', 'm/min', 40, 0.1, 500),
      num('width', '幅宽', 'mm', 1000, 10, 4000),
      num('thick', '膜厚', 'μm', 25, 1, 2000),
      num('rho', '基材密度', 'g/cm³', 1.40, 0.2, 9),
      num('cp', '比热容', 'kJ/(kg·K)', 1.20, 0.2, 5),
      num('dTw', '冷却水进出水温差 ΔT', '°C', 4, 0.5, 20),
      num('dia', '冷却辊径', 'mm', 300, 50, 1500),
      num('wrap', '包角', '°', 180, 10, 330)
    ],
    calc(v) {
      checked(chillroll, v);
      need(v.tin > v.tout, '进辊膜温必须高于目标收卷膜温。');
      const massH = v.speed * (v.width / 1000) * v.thick * v.rho * 0.06;
      const qKw = massH / 3600 * v.cp * (v.tin - v.tout);
      const water = qKw / (WATER_CP * v.dTw) * 60;
      const arc = Math.PI * (v.dia / 1000) * v.wrap / 360;
      const contact = arc / (v.speed / 60);
      finiteAll([massH, qKw, water, contact]);
      const warns = [];
      if (v.tout > 35) warns.push('目标收卷膜温偏高，收卷后热粘连和收卷硬度变化风险上升。');
      if (v.tout < 18) warns.push('目标膜温接近常见车间露点附近，冷却辊和膜面结露风险升高。');
      if (contact < 0.4) warns.push('膜面接触时间偏短，实际出口膜温可能高于目标值。');
      if (v.dTw > 8) warns.push('冷却水温差偏大，辊面温度均匀性可能变差。');
      warns.push('换热按膜材显热全部由冷却水带走估算，未计辊筒蓄热、空气对流和接触热阻。');
      return {
        rows: [
          R('膜材质量流量', F(massH, 2), 'kg/h', true),
          R('所需换热量', F(qKw, 3), 'kW', true),
          R('冷冻水最小流量', F(water, 2), 'L/min', true),
          R('膜面接触时间', F(contact, 3), 's', true),
          R('接触弧长', F(arc, 3), 'm'),
          R('膜材降温幅度', F(v.tin - v.tout, 1), '°C')
        ],
        formula: '质量流量(kg/h) = 线速 × 幅宽(m) × 膜厚(μm) × 密度 × 0.06\n换热量(kW) = 质量流量/3600 × cp × ΔT膜\n水流量(L/min) = 换热量 / (4.186 × ΔT水) × 60\n接触时间 = 包角弧长 / 线速',
        note: warns.join('')
      };
    }
  };

  const irdry = {
    id: 'irdry', name: '红外（IR）预热功率与辐射密度', group: '干燥排风', sign: '☀', isNew: true,
    keywords: 'irdry 红外 IR 预热 辐射密度 驻留时间 温升 表皮结壳 infrared preheat power density',
    desc: '由灯管功率、照射面积和吸收效率估算辐射密度、驻留时间与理论膜面温升，并提示表皮结壳或过热。',
    fields: [
      num('lamps', '红外灯管数量', '支', 6, 1, 200, { step: 1 }),
      num('pLamp', '单管额定功率', 'kW', 1.2, 0.1, 20),
      num('width', '照射幅宽', 'mm', 1200, 10, 4000),
      num('length', '红外区长度', 'm', 1.0, 0.05, 20),
      num('eta', '综合热吸收效率', '%', 35, 5, 90),
      num('speed', '线速', 'm/min', 40, 0.1, 400),
      num('gsm', '膜材面密度', 'g/m²', 120, 1, 2000),
      num('cp', '比热容', 'kJ/(kg·K)', 1.40, 0.2, 5)
    ],
    calc(v) {
      checked(irdry, v);
      need(Number.isInteger(v.lamps), '灯管数量须为整数。');
      const power = v.lamps * v.pLamp;
      const area = (v.width / 1000) * v.length;
      const density = power / area;
      const dwell = v.length / (v.speed / 60);
      const energy = density * dwell * (v.eta / 100);
      const dT = energy / (v.gsm / 1000 * v.cp);
      finiteAll([power, density, dwell, energy, dT]);
      const warns = [];
      if (dT > 45) warns.push('理论膜面温升偏高，溶剂型湿膜容易表皮结壳，内部溶剂更难逸出。');
      if (density > 25) warns.push('表面辐射功率密度偏高，注意局部过热、基材收缩和灯管距离。');
      if (dwell < 1) warns.push('红外区驻留时间偏短，预热效果可能不足。');
      if (v.eta < 25) warns.push('综合吸收效率偏低，请核对波长匹配、反射罩和灯管老化。');
      warns.push('温升按吸收能量全部转化为膜材显热估算，未计蒸发潜热、对流散热和厚度方向温度梯度。');
      return {
        rows: [
          R('总装机功率', F(power, 2), 'kW', true),
          R('表面辐射功率密度', F(density, 2), 'kW/m²', true),
          R('驻留时间', F(dwell, 2), 's', true),
          R('有效吸收能量密度', F(energy, 2), 'kJ/m²', true),
          R('理论膜面温升', F(dT, 2), '°C', true),
          R('照射面积', F(area, 3), 'm²')
        ],
        formula: '总功率 = 灯管数量 × 单管功率\n辐射密度 = 总功率 / (幅宽 × 红外区长度)\n驻留时间 = 红外区长度 / 线速\n吸收能量 = 辐射密度 × 驻留时间 × 吸收效率\n温升 = 吸收能量 / (面密度 × 比热容)',
        note: warns.join('')
      };
    }
  };

  const permeability = {
    id: 'permeability', name: '水氧阻隔率（WVTR / OTR）换算', group: '工具', sign: '⇄', isNew: true,
    keywords: 'permeability WVTR OTR 阻隔 水蒸气 氧气 渗透 高阻隔 barrier permeability 单位换算',
    desc: '在公制与英制阻隔率单位之间换算，按膜厚给出渗透系数，并用活化能和湿度作目标温湿度近似折算。',
    fields: [
      sel('kind', '测试类型', 'wvtr', [['wvtr', 'WVTR 水蒸气'], ['otr', 'OTR 氧气']]),
      num('value', '实测阻隔率数值', '', 2.5, 1e-6, 1e6),
      sel('unit', '源单位', 'metric', [
        ['metric', '公制 · g 或 cm³ /(m²·day)'],
        ['inch', '英制 · g 或 cm³ /(100 in²·day)']
      ]),
      num('thick', '膜厚', 'μm', 12, 0.1, 2000),
      num('tTest', '实测温度', '°C', 38, -20, 80),
      num('rhTest', '实测湿度', '%RH', 90, 1, 100),
      num('tTarget', '目标折算温度', '°C', 23, -20, 80),
      num('rhTarget', '目标折算湿度', '%RH', 50, 1, 100),
      num('ea', '活化能 Ea', 'kJ/mol', 35, 5, 120)
    ],
    calc(v) {
      checked(permeability, v);
      need(v.tTest > -273.15 && v.tTarget > -273.15, '温度必须高于绝对零度。');
      const metric = v.unit === 'metric' ? v.value : v.value / M2_PER_100IN2;
      const inch = metric * M2_PER_100IN2;
      const perm = metric * v.thick;
      const rate25 = metric * v.thick / 25;
      const t1 = v.tTest + 273.15, t2 = v.tTarget + 273.15;
      const arr = Math.exp(-(v.ea * 1000 / R_GAS) * (1 / t2 - 1 / t1));
      const humid = v.kind === 'wvtr' ? v.rhTarget / v.rhTest : 1;
      const target = metric * arr * humid;
      finiteAll([metric, inch, perm, rate25, arr, humid, target]);
      const unitM = v.kind === 'wvtr' ? 'g/(m²·day)' : 'cm³/(m²·day·atm)';
      const unitI = v.kind === 'wvtr' ? 'g/(100 in²·day)' : 'cm³/(100 in²·day·atm)';
      const grade = v.kind === 'wvtr'
        ? (metric < 0.1 ? '高阻隔' : metric < 1 ? '中高阻隔' : metric < 10 ? '中等阻隔' : '普通阻隔')
        : (metric < 1 ? '高阻隔' : metric < 10 ? '中高阻隔' : metric < 100 ? '中等阻隔' : '普通阻隔');
      const warns = [];
      warns.push('温湿度折算是 Arrhenius 与湿度驱动力的近似，不能代替目标条件下的实测。');
      if (v.kind === 'otr') warns.push('氧气透过对湿度的敏感性通常弱于水蒸气，本次 OTR 折算未乘湿度比。');
      if (Math.abs(v.tTarget - v.tTest) > 20) warns.push('目标温度与实测温度相差较大，活化能取值对结果影响明显。');
      warns.push('高阻隔等级仅为数量级参考，比较时必须统一温度、湿度、膜厚和测试方法。');
      return {
        rows: [
          R('公制阻隔率', F(metric, 4), unitM, true),
          R('英制阻隔率', F(inch, 4), unitI, true),
          R('归一化渗透系数（×μm）', F(perm, 3), unitM + '·μm', true),
          R('折合 25 μm 阻隔率', F(rate25, 4), unitM),
          R('目标温湿度近似阻隔率', F(target, 4), unitM, true),
          R('温度加速因子', F(arr, 3), ''),
          R('高阻隔等级参考', grade, '', true)
        ],
        formula: '1 g/(100 in²·day) = 15.500155 g/(m²·day)，OTR 英制单位同此面积因子\n渗透系数 = 阻隔率 × 膜厚(μm)\n温度折算：rate2 = rate1 · exp[−Ea/R · (1/T2 − 1/T1)]\nWVTR 湿度折算再乘 RH目标 / RH实测',
        note: warns.join('')
      };
    }
  };

  const calender = {
    id: 'calender', name: '涂层辊压压实密度与孔隙率', group: '锂电', sign: '▤', isNew: true,
    keywords: 'calender 辊压 压实密度 孔隙率 反弹 极片 多孔膜 calender porosity density 锂电',
    desc: '由辊压前后总厚、箔材厚度和面密度计算涂层净厚、压实密度与孔隙率，并估计静置反弹后厚度。',
    fields: [
      sel('sides', '涂布面数', '1', [['1', '单面'], ['2', '双面']]),
      num('areal', '单面涂布面密度', 'g/m²', 180, 0.1, 2000),
      num('before', '辊压前总厚', 'μm', 180, 1, 5000),
      num('after', '辊压后实测总厚', 'μm', 130, 1, 5000),
      num('foil', '基材/箔材厚度', 'μm', 10, 0.5, 500),
      num('trueRho', '涂层真密度', 'g/cm³', 2.50, 0.2, 9),
      num('rebound', '静置反弹率', '%', 3, 0, 30)
    ],
    calc(v) {
      checked(calender, v);
      const sides = Number(v.sides);
      need(v.before > v.foil && v.after > v.foil, '总厚必须大于箔材厚度。');
      need(v.after <= v.before, '辊压后总厚不能大于辊压前总厚。');
      const netBefore = (v.before - v.foil) / sides;
      const netAfter = (v.after - v.foil) / sides;
      need(netAfter > 0, '辊压后涂层净厚必须大于 0。');
      const dens = v.areal / netAfter;
      const porosity = (1 - dens / v.trueRho) * 100;
      const compress = (netBefore - netAfter) / netBefore * 100;
      const reboundThk = v.after * (1 + v.rebound / 100);
      finiteAll([netBefore, netAfter, dens, porosity, compress, reboundThk]);
      const warns = [];
      if (porosity < 18) warns.push('孔隙率偏低，过压可能导致电解液浸润变差或涂层脆裂。');
      if (porosity > 55) warns.push('孔隙率偏高，压实不足，能量密度和导电网络可能不够。');
      if (compress > 35) warns.push('压缩比偏高，断带、掉粉和箔材延伸风险上升。');
      if (dens > v.trueRho) warns.push('压实密度高于真密度，请核对厚度、面密度和是否把箔材计入涂层。');
      warns.push('压实密度按单面面密度 / 单面净厚计算。双面时假设两面厚度均分。反弹按总厚比例估算。');
      return {
        rows: [
          R('压前涂层净厚', F(netBefore, 2), 'μm'),
          R('压后涂层净厚', F(netAfter, 2), 'μm', true),
          R('压实密度', F(dens, 3), 'g/cm³', true),
          R('理论孔隙率 φ', F(porosity, 2), '%', true),
          R('辊压压缩比', F(compress, 2), '%', true),
          R('反弹后预计厚度', F(reboundThk, 2), 'μm', true),
          R('过压/断带风险', (porosity < 18 || compress > 35) ? '偏高' : '常见窗口内', '')
        ],
        formula: '单面净厚 = (总厚 − 箔厚) / 面数\n压实密度(g/cm³) = 单面面密度(g/m²) / 压后净厚(μm)\n孔隙率 φ = 1 − 压实密度 / 真密度\n压缩比 = (压前净厚 − 压后净厚) / 压前净厚\n反弹后厚度 = 压后总厚 × (1 + 反弹率)',
        note: warns.join('')
      };
    }
  };

  const multilayer = {
    id: 'multilayer', name: '多层复合胶带 / 离型膜总厚与成品卷核算', group: '卷绕', sign: '☰', isNew: true,
    keywords: 'multilayer 多层 复合 胶带 离型膜 总厚 mil gauge 卷径 装箱 multilayer liner tape roll',
    desc: '把面材、胶层和离型层厚度与克重合成总厚和面密度，再估算成品卷外径、净重和整箱毛重。',
    fields: [
      sel('unit', '厚度单位', 'um', [['um', 'μm'], ['mil', 'mil'], ['gauge', 'gauge（0.01 mil）']]),
      num('faceH', '面材层厚度', '', 50, 0.1, 5000),
      num('faceG', '面材层克重', 'g/m²', 70, 0, 5000),
      num('adhH', '胶层厚度', '', 25, 0, 2000),
      num('adhG', '胶层克重', 'g/m²', 25, 0, 2000),
      num('linerH', '离型底纸/膜厚度', '', 50, 0, 5000),
      num('linerG', '离型底纸/膜克重', 'g/m²', 60, 0, 5000),
      num('core', '管芯外径', 'mm', 76, 10, 300),
      num('length', '目标卷长', 'm', 1000, 1, 1e5),
      num('width', '单卷幅宽', 'mm', 1000, 10, 3000),
      num('rolls', '每箱卷数', '卷', 4, 1, 50, { step: 1 }),
      num('tare', '纸箱皮重', 'kg', 0.8, 0, 20)
    ],
    calc(v) {
      checked(multilayer, v);
      need(Number.isInteger(v.rolls), '每箱卷数须为整数。');
      const face = toUm(v.faceH, v.unit);
      const adh = toUm(v.adhH, v.unit);
      const liner = toUm(v.linerH, v.unit);
      const totalUm = face + adh + liner;
      const totalMil = totalUm / 25.4;
      const gsm = v.faceG + v.adhG + v.linerG;
      need(totalUm > 0, '复合总厚度必须大于 0。');
      const od = Math.sqrt(v.core * v.core + 4 * v.length * totalUm / Math.PI);
      const area = v.length * v.width / 1000;
      const net = area * gsm / 1000;
      const carton = net * v.rolls + v.tare;
      finiteAll([totalUm, totalMil, gsm, od, area, net, carton]);
      const warns = [];
      if (od / v.core > 8) warns.push('卷径比偏大，注意管芯承压和收卷硬度。');
      if (gsm <= 0) warns.push('总面密度为 0，净重无法反映真实材料克重。');
      warns.push('卷径按无层间含气的几何厚度估算。gauge 按 0.01 mil = 0.254 μm 换算。整箱毛重 = 单卷净重 × 卷数 + 纸箱皮重。');
      return {
        rows: [
          R('复合总厚度', F(totalUm, 2), 'μm', true),
          R('复合总厚度', F(totalMil, 3), 'mil', true),
          R('总面密度', F(gsm, 2), 'g/m²', true),
          R('成品卷外径', F(od, 1), 'mm', true),
          R('单卷净面积', F(area, 2), 'm²'),
          R('单卷估算净重', F(net, 3), 'kg', true),
          R('整箱估算毛重', F(carton, 3), 'kg', true)
        ],
        formula: '1 mil = 25.4 μm，1 gauge = 0.254 μm\n总厚 = 面材 + 胶层 + 离型层\n卷外径 D = √(d0² + 4 L h / π)\n单卷净重 = 面积 × 总面密度 / 1000\n整箱毛重 = 单卷净重 × 每箱卷数 + 纸箱皮重',
        note: warns.join('')
      };
    }
  };

  const tools = [airlub, wrinkle, rollerbend, inkvol, revroll, chillroll, irdry, permeability, calender, multilayer];
  window.CALCS.push.apply(window.CALCS, tools);
  const preferred = ['材料', '涂布头', '干燥排风', '卷绕', '安全环保', '产线', '化学品', '锂电', '工具'];
  const groups = preferred.filter(g => window.CALCS.some(c => c.group === g));
  window.CALCS.forEach(c => { if (groups.indexOf(c.group) < 0) groups.push(c.group); });
  window.CALC_GROUPS = groups;
})();
