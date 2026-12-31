/* 公开工程估算：涂布方式智能选型。窗口取自 Cohen & Gutoff、Schweizer & Kistler 及厂商公开选型资料，不含内部配方或产线参数。 */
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

  function need(ok, msg) { if (!ok) throw new Error(msg); }
  function finiteAll(values) {
    if (values.some(x => !Number.isFinite(x))) throw new Error('计算超出数值范围，请核对输入值和单位。');
  }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function H(u) {
    const t = clamp(u, 0, 1);
    return t * t * (3 - 2 * t);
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

  // 对数四元组 [L0, C0, C1, L1]：舒适区中心 100、边缘 90、边界 90→55、超限 1 个数量级归 0。
  function windowScore(x, quad) {
    if (!(x > 0) || !quad || quad.length !== 4) return 0;
    const L0 = quad[0], C0 = quad[1], C1 = quad[2], L1 = quad[3];
    if (!(L0 > 0 && C0 > L0 && C1 >= C0 && L1 > C1)) return 0;
    const lx = Math.log10(x);
    const l0 = Math.log10(L0), c0 = Math.log10(C0), c1 = Math.log10(C1), l1 = Math.log10(L1);
    const mid = 0.5 * (c0 + c1);
    if (lx >= c0 && lx <= c1) {
      const half = lx <= mid ? Math.max(mid - c0, 1e-12) : Math.max(c1 - mid, 1e-12);
      return 100 - 10 * H(Math.abs(lx - mid) / half);
    }
    if (lx >= l0 && lx < c0) return 90 - 35 * H((c0 - lx) / Math.max(c0 - l0, 1e-12));
    if (lx > c1 && lx <= l1) return 90 - 35 * H((lx - c1) / Math.max(l1 - c1, 1e-12));
    if (lx < l0) return 55 * (1 - H(Math.min(1, (l0 - lx) / 1)));
    return 55 * (1 - H(Math.min(1, (lx - l1) / 1)));
  }

  const METHODS = [
    {
      id: 'slot', name: '狭缝挤出（Slot-Die）', short: '狭缝挤出',
      visc: [0.8, 8, 4000, 80000], wet: [1, 6, 180, 600], speed: [0.4, 4, 120, 450],
      precision: 1.5, open: false, hotmeltOnly: false, hotmeltOk: true,
      rheology: { newtonian: 92, shear_thinning: 96, thixotropic: 88, yield: 84, viscoelastic: 90, filled: 86 },
      substrate: { film: 96, thin_film: 90, paper: 82, foil: 94, fabric: 70, rough: 68 },
      target: 'slotwetpump', color: '#2563EB'
    },
    {
      id: 'microgravure', name: '微凹版（Micro-Gravure）', short: '微凹版',
      visc: [0.6, 1, 80, 200], wet: [0.8, 1.5, 16, 25], speed: [1, 8, 80, 160],
      precision: 2.5, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 98, shear_thinning: 80, thixotropic: 62, yield: 40, viscoelastic: 48, filled: 42 },
      substrate: { film: 92, thin_film: 99, paper: 72, foil: 82, fabric: 55, rough: 48 },
      target: 'microgravure', color: '#0F766E'
    },
    {
      id: 'gravure', name: '直接/逆转凹版（Gravure）', short: '凹版',
      visc: [1, 8, 400, 1200], wet: [2, 5, 28, 60], speed: [8, 25, 220, 500],
      precision: 3.5, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 94, shear_thinning: 80, thixotropic: 64, yield: 42, viscoelastic: 50, filled: 48 },
      substrate: { film: 92, thin_film: 78, paper: 90, foil: 86, fabric: 62, rough: 70 },
      target: 'anilox', color: '#7C3AED'
    },
    {
      id: 'comma', name: '逗号刮刀（Comma / Knife-over-Roll）', short: '逗号刮刀',
      visc: [250, 800, 18000, 60000], wet: [22, 40, 280, 550], speed: [0.4, 3, 35, 90],
      precision: 4, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 80, shear_thinning: 94, thixotropic: 92, yield: 90, viscoelastic: 78, filled: 93 },
      substrate: { film: 84, thin_film: 58, paper: 80, foil: 82, fabric: 88, rough: 86 },
      target: 'comma', color: '#C2410C'
    },
    {
      id: 'mayer', name: '线棒 / 迈耶棒（Mayer Rod）', short: '线棒',
      visc: [0.8, 4, 250, 900], wet: [5, 10, 40, 80], speed: [0.5, 4, 40, 110],
      precision: 5, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 94, shear_thinning: 76, thixotropic: 60, yield: 45, viscoelastic: 50, filled: 55 },
      substrate: { film: 86, thin_film: 74, paper: 88, foil: 80, fabric: 70, rough: 78 },
      target: 'comma', color: '#0369A1'
    },
    {
      id: 'revroll', name: '逆转辊（Reverse Roll）', short: '逆转辊',
      visc: [80, 250, 12000, 50000], wet: [15, 30, 220, 450], speed: [3, 10, 90, 220],
      precision: 2.5, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 86, shear_thinning: 92, thixotropic: 88, yield: 80, viscoelastic: 82, filled: 84 },
      substrate: { film: 90, thin_film: 70, paper: 78, foil: 92, fabric: 68, rough: 72 },
      target: 'revroll', color: '#BE185D'
    },
    {
      id: 'airknife', name: '气刀（Air Knife）', short: '气刀',
      visc: [0.8, 1, 80, 400], wet: [6, 10, 28, 55], speed: [8, 20, 140, 320],
      precision: 8, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 92, shear_thinning: 70, thixotropic: 55, yield: 38, viscoelastic: 40, filled: 50 },
      substrate: { film: 62, thin_film: 50, paper: 96, foil: 58, fabric: 90, rough: 97 },
      target: 'coat', color: '#4B5563'
    },
    {
      id: 'hotmelt', name: '热熔狭缝/辊涂（Hot-Melt Slot / Roll）', short: '热熔涂布',
      visc: [600, 1500, 40000, 120000], wet: [8, 15, 180, 400], speed: [2, 8, 80, 250],
      precision: 3, open: false, hotmeltOnly: true, hotmeltOk: true,
      rheology: { newtonian: 88, shear_thinning: 90, thixotropic: 84, yield: 80, viscoelastic: 86, filled: 82 },
      substrate: { film: 90, thin_film: 78, paper: 86, foil: 88, fabric: 80, rough: 76 },
      target: 'slotwetpump', color: '#B45309'
    },
    {
      id: 'kiss', name: '转移辊 / 吻涂（Transfer / Kiss Roll）', short: '吻涂',
      visc: [1, 8, 400, 1800], wet: [6, 12, 45, 90], speed: [2, 8, 60, 160],
      precision: 6, open: true, hotmeltOnly: false, hotmeltOk: false,
      rheology: { newtonian: 90, shear_thinning: 80, thixotropic: 68, yield: 50, viscoelastic: 55, filled: 58 },
      substrate: { film: 88, thin_film: 96, paper: 80, foil: 76, fabric: 84, rough: 74 },
      target: 'coat', color: '#15803D'
    }
  ];

  const WEIGHTS = {
    balanced: { visc: 30, wet: 30, speed: 20, precision: 10, rheology: 5, substrate: 5 },
    precision: { visc: 25, wet: 25, speed: 15, precision: 25, rheology: 5, substrate: 5 },
    speed: { visc: 25, wet: 25, speed: 30, precision: 10, rheology: 5, substrate: 5 }
  };

  function convert(v) {
    const hotmelt = v.hotmelt === 'yes';
    const solid = hotmelt ? 100 : v.solid;
    const C = solid / 100;
    need(C > 0 && C <= 1, '固含量须在 0.1–100 wt% 之间。');
    need(v.rhoW > 0 && v.rhoD > 0, '湿胶密度和干膜密度必须大于 0。');
    let hd, hw, Wd, Ww;
    if (v.mode === 'wet') {
      hw = v.hw;
      Ww = hw * v.rhoW;
      Wd = Ww * C;
      hd = Wd / v.rhoD;
    } else {
      hd = v.hd;
      Wd = hd * v.rhoD;
      Ww = Wd / C;
      hw = Ww / v.rhoW;
    }
    const evap = Math.max(0, Ww - Wd);
    const widthM = v.width / 1000;
    const Q = hw * widthM * v.speed;
    const E = evap * widthM * v.speed * 60 / 1000;
    finiteAll([hd, hw, Wd, Ww, evap, Q, E, solid]);
    need(hw > 0 && hd > 0, '换算后的干膜和湿膜厚度必须大于 0。');
    return { hd, hw, Wd, Ww, evap, Q, E, solid, hotmelt, widthM };
  }

  function precisionScore(method, tol) {
    if (tol === 'any' || tol == null || tol === '') return null;
    const t = Number(tol);
    if (!(t > 0)) return null;
    if (method.precision <= t + 1e-12) return 100;
    const ratio = method.precision / t;
    return clamp(100 - 45 * Math.log2(ratio), 0, 100);
  }

  function rheologyScore(method, rheology) {
    if (!rheology || rheology === 'any') return null;
    const table = method.rheology || {};
    return table[rheology] != null ? table[rheology] : 60;
  }

  function substrateScore(method, substrate) {
    const table = method.substrate || {};
    return table[substrate] != null ? table[substrate] : 70;
  }

  function activeWeights(pref, tol, rheology) {
    const base = Object.assign({}, WEIGHTS[pref] || WEIGHTS.balanced);
    if (tol === 'any') delete base.precision;
    if (!rheology || rheology === 'any') delete base.rheology;
    const sum = Object.values(base).reduce((a, b) => a + b, 0);
    const out = {};
    Object.keys(base).forEach(k => { out[k] = base[k] / sum; });
    return out;
  }

  function hardReasons(method, ctx) {
    const reasons = [];
    if (ctx.hotmelt && !method.hotmeltOk) reasons.push('100% 固含热熔体系与溶剂型涂布方式互斥');
    if (!ctx.hotmelt && method.hotmeltOnly) reasons.push('非热熔体系不适用热熔涂布');
    if (ctx.closed && method.open) reasons.push('强制密闭供液，排除敞开式涂布');
    if (ctx.visc < method.visc[0] || ctx.visc > method.visc[3]) reasons.push('工况粘度超出该方法公开极限窗口');
    if (ctx.hw < method.wet[0] || ctx.hw > method.wet[3]) reasons.push('湿膜厚度超出该方法公开极限窗口');
    if (ctx.speed < method.speed[0] || ctx.speed > method.speed[3]) reasons.push('目标线速超出该方法公开极限窗口');
    if (ctx.tol !== 'any' && Number(ctx.tol) > 0 && method.precision > Number(ctx.tol) * 2.5) {
      reasons.push('该方法公开精度能力达不到允许膜厚偏差');
    }
    return reasons;
  }

  function gradeOf(score, hard) {
    if (hard || score < 60) return '不建议 / 不适用';
    if (score >= 80) return '推荐';
    return '有条件可用';
  }

  function collectRisks(ctx, ranked) {
    const risks = [];
    if (ctx.speed >= 80 && ctx.visc <= 40) risks.push('高线速低粘度：注意空气夹带、肋纹与漏液预警');
    if (ctx.E >= 40) risks.push('理论蒸发量较高，请校核烘箱干燥负荷与排风');
    if (ctx.hw <= 8 && ctx.substrate === 'thin_film') risks.push('超薄湿膜叠加低张力基材，优先低剪切、防刮伤方式');
    if (ctx.visc >= 8000 && ctx.speed >= 60) risks.push('高粘高速：模头压降、刮刀负荷与温升需要单独校核');
    if (ctx.closed && ranked.filter(x => !x.hard).length <= 2) risks.push('密闭供液后可选方式很少，请确认供液与排气方案');
    if (ctx.hotmelt) risks.push('热熔体系无溶剂蒸发，干燥蒸发核算不适用');
    if (ctx.rheology === 'filled' && ctx.hw <= 15) risks.push('含填料且湿膜较薄，网穴堵塞与条纹风险升高');
    if (ctx.substrate === 'rough' || ctx.substrate === 'paper') risks.push('粗糙或多孔基材需评估仿形涂布与渗吸');
    const top = ranked.find(x => !x.hard);
    if (top && top.score < 80) risks.push('当前工况没有高匹配推荐，建议放宽约束或安排试涂');
    return risks;
  }

  function scoreMethods(v, conv) {
    const ctx = {
      visc: v.visc, hw: conv.hw, speed: v.speed, tol: v.tol, rheology: v.rheology,
      substrate: v.substrate, closed: v.closedReq === 'yes', hotmelt: conv.hotmelt,
      E: conv.E
    };
    const weights = activeWeights(v.pref, v.tol, v.rheology);
    const ranked = METHODS.map(method => {
      const parts = {
        visc: windowScore(ctx.visc, method.visc),
        wet: windowScore(ctx.hw, method.wet),
        speed: windowScore(ctx.speed, method.speed),
        precision: precisionScore(method, v.tol),
        rheology: rheologyScore(method, v.rheology),
        substrate: substrateScore(method, v.substrate)
      };
      let score = 0;
      Object.keys(weights).forEach(k => {
        const p = parts[k];
        score += weights[k] * (p == null ? 0 : p);
      });
      const reasons = hardReasons(method, ctx);
      const hard = reasons.length > 0;
      if (hard) score = Math.min(score, 39);
      score = clamp(score, 0, 100);
      return {
        id: method.id, name: method.name, short: method.short, target: method.target,
        color: method.color, visc: method.visc, wet: method.wet, speedWin: method.speed,
        precision: method.precision, open: method.open, score, parts, reasons, hard,
        grade: gradeOf(score, hard)
      };
    });
    ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'zh'));
    return { ranked, weights, risks: collectRisks(ctx, ranked), ctx };
  }

  function rankingText(ranked) {
    return ranked.map((item, i) => (i + 1) + '.' + item.short + ' ' + F(item.score, 1)).join('；');
  }

  const coatselect = {
    id: 'coatselect',
    name: '涂布方式智能选型',
    group: '涂布头',
    sign: '◎',
    isNew: true,
    keywords: 'coatselect 涂布方式 选型 狭缝 微凹 凹版 逗号刮刀 线棒 逆转辊 气刀 热熔 吻涂 工艺窗口',
    desc: '按干膜或湿膜、粘度、线速和工艺约束，对 9 类公开工业涂布方式做平滑加权评分，并给出工艺窗口落点。结果仅供选型初筛，须试涂确认。',
    fields: [
      sel('mode', '输入模式', 'dry', [['dry', '按干膜厚度'], ['wet', '按湿膜厚度']]),
      num('hd', '干膜厚度 hd', 'μm', 20, 0.05, 5000, { when: v => v.mode !== 'wet' }),
      num('hw', '湿膜厚度 hw', 'μm', 50, 0.05, 8000, { when: v => v.mode === 'wet' }),
      num('solid', '固含量', 'wt%', 40, 0.1, 100),
      num('rhoW', '湿胶密度 ρw', 'g/cm³', 1.00, 0.2, 3),
      num('rhoD', '干膜密度 ρd', 'g/cm³', 1.00, 0.2, 3),
      num('visc', '工况粘度 μ', 'mPa·s', 300, 0.1, 200000),
      num('speed', '目标线速 V', 'm/min', 30, 0.1, 800),
      num('width', '涂布幅宽 W', 'mm', 1000, 10, 5000),
      sel('tol', '允许膜厚偏差', 'any', [['any', '不限'], ['1', '±1%'], ['2', '±2%'], ['3', '±3%'], ['5', '±5%'], ['10', '±10%']]),
      sel('rheology', '流变类型', 'any', [['any', '未指定'], ['newtonian', '牛顿'], ['shear_thinning', '剪切变稀'], ['thixotropic', '触变'], ['yield', '屈服应力'], ['viscoelastic', '黏弹'], ['filled', '含填料']]),
      sel('substrate', '基材类型', 'film', [['film', '常规塑料膜'], ['thin_film', '薄或低张力膜'], ['paper', '纸或纸板'], ['foil', '金属箔'], ['fabric', '织物或无纺布'], ['rough', '粗糙表面']]),
      sel('closedReq', '挥发密闭供液要求', 'no', [['no', '否'], ['yes', '是，易挥发或环保要求密闭']]),
      sel('hotmelt', '100% 固含热熔体系', 'no', [['no', '否'], ['yes', '是']]),
      sel('pref', '选型偏好', 'balanced', [['balanced', '均衡'], ['precision', '优先精度'], ['speed', '优先线速']])
    ],
    calc(v) {
      checked(coatselect, v);
      const conv = convert(v);
      const scored = scoreMethods(v, conv);
      const ranked = scored.ranked;
      const usable = ranked.filter(x => !x.hard);
      const best = usable[0] || ranked[0];
      finiteAll([best.score]);
      const notes = [];
      if (conv.hotmelt && v.solid < 99.5) notes.push('已按 100% 固含热熔体系换算，蒸发量按 0 计。');
      if (best.hard) notes.push('当前约束下没有完全适用的方式，请放宽密闭、热熔或膜厚偏差后再评估。');
      notes.push('评分采用对数窗口与 Hermite 平滑阶跃，舒适区中心 100、边缘 90、边界降至 55、超限一个数量级归 0。');
      notes.push('窗口取自公开涂布工程文献与厂商公开选型资料，只作初筛，不能代替试涂和设备能力确认。');
      if (scored.risks.length) notes.push(scored.risks.join('。') + '。');
      return {
        rows: [
          R('首选涂布方式', best.name, '', true),
          R('首选匹配分', F(best.score, 1), '分', true),
          R('湿膜厚度 hw', F(conv.hw, 2), 'μm', true),
          R('干膜厚度 hd', F(conv.hd, 2), 'μm', true),
          R('湿涂布量 Ww', F(conv.Ww, 2), 'g/m²'),
          R('干涂布量 Wd', F(conv.Wd, 2), 'g/m²', true),
          R('单位面积挥发量', F(conv.evap, 2), 'g/m²'),
          R('净供液流量 Q', F(conv.Q, 2), 'mL/min', true),
          R('理论蒸发量 E', F(conv.E, 2), 'kg/h', true),
          R('九类方式排名', rankingText(ranked), '')
        ],
        formula: 'Wd = hd · ρd，Ww = Wd / (固含/100)，hw = Ww / ρw\n单位面积挥发量 = Ww − Wd\nQ(mL/min) = hw(μm) · W(m) · V(m/min)\nE(kg/h) = 挥发量(g/m²) · W(m) · V(m/min) · 60 / 1000\n窗口分：对数坐标 + H(u)=u²(3−2u)；综合分按偏好权重归一化',
        note: notes.join(''),
        coatselect: {
          conv, ranked, risks: scored.risks, weights: scored.weights,
          visc: v.visc, hw: conv.hw, hd: conv.hd, solid: conv.solid,
          hotmelt: conv.hotmelt, closed: v.closedReq === 'yes',
          width: v.width, speed: v.speed, rhoW: v.rhoW, rhoD: v.rhoD,
          mode: v.mode, pref: v.pref
        }
      };
    },
    renderDetails(box, data) {
      const pack = data.coatselect;
      if (!pack || typeof document === 'undefined') return;
      ensureStyle();
      const wrap = document.createElement('div');
      wrap.className = 'cs-panel';
      wrap.appendChild(riskBlock(pack));
      wrap.appendChild(chartBlock(pack));
      wrap.appendChild(rankBlock(pack));
      wrap.appendChild(transferBlock(pack));
      box.appendChild(wrap);
      restoreReturnBar();
    }
  };

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('cs-style')) return;
    const s = document.createElement('style');
    s.id = 'cs-style';
    s.textContent = [
      '.cs-panel{margin-top:14px;display:grid;gap:12px}',
      '.cs-risk,.cs-card,.cs-chart,.cs-transfer,.cs-preview,.cs-return{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:10px 12px}',
      '.cs-risk h3,.cs-card h3,.cs-chart h3,.cs-transfer h3{margin:0 0 8px;font-size:14px;color:var(--ink)}',
      '.cs-risk ul,.cs-rank{margin:0;padding:0;list-style:none;display:grid;gap:8px}',
      '.cs-risk li{font-size:13px;line-height:1.5;color:var(--ink2)}',
      '.cs-chart svg{display:block;width:100%;height:auto}',
      '.cs-legend{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:12px;color:var(--ink2)}',
      '.cs-legend span{display:inline-flex;align-items:center;gap:6px}',
      '.cs-swatch{width:10px;height:10px;border-radius:2px;display:inline-block}',
      '.cs-item{border:1px solid var(--line);border-radius:10px;padding:8px 10px;display:grid;gap:4px}',
      '.cs-item.is-top{border-color:var(--accent,#2563EB);background:var(--accent-soft,#eff6ff)}',
      '.cs-item.is-hard{opacity:.78}',
      '.cs-item-head{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13.5px}',
      '.cs-grade{font-size:12px;color:var(--ink2)}',
      '.cs-meta,.cs-reason{font-size:12px;line-height:1.45;color:var(--ink2)}',
      '.cs-actions,.cs-transfer-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '.cs-btn{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:6px 10px;font-size:13px;cursor:pointer}',
      '.cs-btn[disabled]{opacity:.5;cursor:not-allowed}',
      '.cs-btn.cs-primary{background:var(--accent,#2563EB);color:#fff;border-color:transparent}',
      '.cs-preview{display:grid;gap:8px}',
      '.cs-preview[hidden],.cs-return[hidden]{display:none!important}',
      '.cs-preview pre{margin:0;white-space:pre-wrap;font-size:12.5px;line-height:1.5;color:var(--ink)}',
      '.cs-return{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}',
      '@media (max-width:720px){.cs-item-head{flex-direction:column}.cs-chart{padding:8px 6px}}'
    ].join('');
    document.head.appendChild(s);
  }

  function riskBlock(pack) {
    const card = document.createElement('div');
    card.className = 'cs-risk';
    const h = document.createElement('h3');
    h.textContent = '工程风险提示';
    card.appendChild(h);
    const ul = document.createElement('ul');
    const items = pack.risks.length ? pack.risks : ['当前工况未触发额外工程风险标签，仍须按设备能力试涂确认。'];
    items.forEach(text => {
      const li = document.createElement('li');
      li.textContent = text;
      ul.appendChild(li);
    });
    card.appendChild(ul);
    return card;
  }

  function svgEl(name, attrs) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.keys(attrs || {}).forEach(k => n.setAttribute(k, attrs[k]));
    return n;
  }

  function chartBlock(pack) {
    const card = document.createElement('div');
    card.className = 'cs-chart';
    const h = document.createElement('h3');
    h.textContent = '工艺窗口落点图（对数粘度 × 对数湿膜）';
    card.appendChild(h);
    card.appendChild(drawChart(pack));
    const legend = document.createElement('div');
    legend.className = 'cs-legend';
    pack.ranked.slice(0, 3).forEach((item, i) => {
      const span = document.createElement('span');
      const sw = document.createElement('i');
      sw.className = 'cs-swatch';
      sw.style.background = item.color;
      span.appendChild(sw);
      span.appendChild(document.createTextNode((i + 1) + '. ' + item.short));
      legend.appendChild(span);
    });
    const mark = document.createElement('span');
    mark.textContent = '圆点为当前工况';
    legend.appendChild(mark);
    card.appendChild(legend);
    return card;
  }

  function drawChart(pack) {
    const W = 640, H = 360, L = 52, R = 16, T = 16, B = 42;
    const x0 = 0.5, x1 = 120000, y0 = 0.6, y1 = 800;
    const xOf = v => L + (Math.log10(clamp(v, x0, x1)) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0)) * (W - L - R);
    const yOf = v => T + (1 - (Math.log10(clamp(v, y0, y1)) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0))) * (H - T - B);
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': '涂布工艺窗口落点图' });
    svg.appendChild(svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' }));
    [1, 10, 100, 1000, 10000, 100000].forEach(v => {
      const x = xOf(v);
      svg.appendChild(svgEl('line', { x1: x, y1: T, x2: x, y2: H - B, stroke: 'currentColor', 'stroke-opacity': '0.12' }));
      const t = svgEl('text', { x: x, y: H - 18, 'text-anchor': 'middle', 'font-size': '11', fill: 'currentColor' });
      t.textContent = String(v);
      svg.appendChild(t);
    });
    [1, 10, 100, 500].forEach(v => {
      const y = yOf(v);
      svg.appendChild(svgEl('line', { x1: L, y1: y, x2: W - R, y2: y, stroke: 'currentColor', 'stroke-opacity': '0.12' }));
      const t = svgEl('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', 'font-size': '11', fill: 'currentColor' });
      t.textContent = String(v);
      svg.appendChild(t);
    });
    const xlab = svgEl('text', { x: (L + W - R) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': '12', fill: 'currentColor' });
    xlab.textContent = '粘度 / mPa·s';
    svg.appendChild(xlab);
    const ylab = svgEl('text', { x: 14, y: (T + H - B) / 2, 'text-anchor': 'middle', 'font-size': '12', fill: 'currentColor', transform: 'rotate(-90 14 ' + ((T + H - B) / 2) + ')' });
    ylab.textContent = '湿膜 / μm';
    svg.appendChild(ylab);
    const topIds = new Set(pack.ranked.slice(0, 3).map(x => x.id));
    pack.ranked.forEach(item => {
      const x = xOf(item.visc[0]), y = yOf(item.wet[3]);
      const w = Math.max(2, xOf(item.visc[3]) - x);
      const h = Math.max(2, yOf(item.wet[0]) - y);
      svg.appendChild(svgEl('rect', {
        x, y, width: w, height: h,
        fill: item.color,
        'fill-opacity': topIds.has(item.id) ? '0.22' : '0.08',
        stroke: item.color,
        'stroke-opacity': topIds.has(item.id) ? '0.95' : '0.35',
        'stroke-width': topIds.has(item.id) ? '2' : '1'
      }));
    });
    const cx = xOf(pack.visc), cy = yOf(pack.hw);
    svg.appendChild(svgEl('circle', { cx, cy, r: 7, fill: '#111827', stroke: '#fff', 'stroke-width': '2' }));
    svg.appendChild(svgEl('circle', { cx, cy, r: 12, fill: 'none', stroke: '#111827', 'stroke-width': '1.4' }));
    return svg;
  }

  function rankBlock(pack) {
    const card = document.createElement('div');
    card.className = 'cs-card';
    const h = document.createElement('h3');
    h.textContent = '九类涂布方式评分';
    card.appendChild(h);
    const list = document.createElement('div');
    list.className = 'cs-rank';
    pack.ranked.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'cs-item' + (i === 0 && !item.hard ? ' is-top' : '') + (item.hard ? ' is-hard' : '');
      const head = document.createElement('div');
      head.className = 'cs-item-head';
      const name = document.createElement('strong');
      name.textContent = (i + 1) + '. ' + item.name;
      const score = document.createElement('span');
      score.textContent = F(item.score, 1) + ' 分';
      head.appendChild(name);
      head.appendChild(score);
      row.appendChild(head);
      const grade = document.createElement('div');
      grade.className = 'cs-grade';
      grade.textContent = item.grade + (item.hard ? ' · 已归入不适用' : '');
      row.appendChild(grade);
      const meta = document.createElement('div');
      meta.className = 'cs-meta';
      meta.textContent = '粘度窗 ' + item.visc[0] + '–' + item.visc[3] + ' mPa·s · 湿膜窗 ' + item.wet[0] + '–' + item.wet[3] + ' μm · 公开精度约 ±' + item.precision + '%';
      row.appendChild(meta);
      if (item.reasons.length) {
        const reason = document.createElement('div');
        reason.className = 'cs-reason';
        reason.textContent = item.reasons.join('；');
        row.appendChild(reason);
      }
      list.appendChild(row);
    });
    card.appendChild(list);
    return card;
  }

  function planTransfer(target, pack) {
    const conv = pack.conv;
    if (target === 'slotwetpump') {
      return { id: 'slotwetpump', title: '狭缝泵速 · 湿膜厚度', values: { wet: round(conv.hw, 2), width: round(pack.width / 1000, 4), speed: pack.speed } };
    }
    if (target === 'microgravure') {
      return { id: 'microgravure', title: '逆向微凹版 · 速比与转移校核', values: { speed: pack.speed, solid: conv.solid, rho: pack.rhoW, dryRho: pack.rhoD, visc: pack.visc } };
    }
    if (target === 'anilox') {
      return { id: 'anilox', title: '网纹辊 · 凹版转移量', values: { rho: pack.rhoW, solid: conv.solid } };
    }
    if (target === 'comma') {
      return { id: 'comma', title: '逗号刮刀 / 线棒 · 间隙与膜厚核算', values: { solid: conv.solid, rho: pack.rhoW, dryRho: pack.rhoD, dryTarget: round(conv.hd, 2), gap: round(conv.hw / 0.55, 2) } };
    }
    if (target === 'revroll') {
      return { id: 'revroll', title: '逆转辊 / 五辊无溶剂复合涂布量', values: { speed: pack.speed, solid: conv.solid, rho: pack.rhoW, dryRho: pack.rhoD } };
    }
    if (target === 'coat') {
      return { id: 'coat', title: '涂布量 · 膜厚换算', values: { mode: 'toM', wet: round(conv.hw, 2), rho: pack.rhoW, solid: conv.solid, dryRho: pack.rhoD } };
    }
    if (target === 'drying') {
      return { id: 'drying', title: '烘箱热负荷 · 热风量', values: { mass: round(conv.E, 2) } };
    }
    return null;
  }

  function round(x, d) {
    const p = Math.pow(10, d);
    return Math.round(x * p) / p;
  }

  function transferBlock(pack) {
    const card = document.createElement('div');
    card.className = 'cs-transfer';
    const h = document.createElement('h3');
    h.textContent = '带入已有计算器';
    card.appendChild(h);
    const hint = document.createElement('p');
    hint.className = 'cs-meta';
    hint.textContent = '先预览将写入的字段，确认后才会跳转。可随时返回选型页。';
    card.appendChild(hint);
    const row = document.createElement('div');
    row.className = 'cs-transfer-row';
    const best = pack.ranked.find(x => !x.hard) || pack.ranked[0];
    const buttons = [
      [best.target, '带入首选专用计算器'],
      ['coat', '带入涂布量换算'],
      ['drying', '带入干燥蒸发']
    ];
    buttons.forEach(([target, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cs-btn';
      btn.textContent = label;
      const plan = planTransfer(target, pack);
      if (target === 'drying' && (pack.hotmelt || pack.solid >= 99.5)) {
        btn.disabled = true;
        btn.title = '热熔或 100% 固含无溶剂蒸发，干燥蒸发核算不适用';
      }
      btn.addEventListener('click', () => showPreview(card, plan, pack));
      row.appendChild(btn);
    });
    card.appendChild(row);
    const preview = document.createElement('div');
    preview.className = 'cs-preview';
    preview.hidden = true;
    preview.id = 'csPreview';
    card.appendChild(preview);
    if (pack.hotmelt || pack.solid >= 99.5) {
      const note = document.createElement('p');
      note.className = 'cs-reason';
      note.textContent = '热熔或 100% 固含体系没有溶剂蒸发，干燥蒸发按钮已禁用。';
      card.appendChild(note);
    }
    return card;
  }

  function showPreview(card, plan, pack) {
    const preview = card.querySelector('#csPreview') || card.querySelector('.cs-preview');
    if (!plan) return;
    preview.hidden = false;
    preview.textContent = '';
    const title = document.createElement('strong');
    title.textContent = '预览带入：' + plan.title;
    preview.appendChild(title);
    const pre = document.createElement('pre');
    pre.textContent = Object.keys(plan.values).map(k => k + ' = ' + plan.values[k]).join('\n');
    preview.appendChild(pre);
    const actions = document.createElement('div');
    actions.className = 'cs-actions';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'cs-btn cs-primary';
    ok.id = 'csConfirmTransfer';
    ok.textContent = '确认写入并打开';
    ok.addEventListener('click', () => {
      window.CoatSelectNav.transfer(plan.id, plan.values, { from: 'coatselect', pack });
    });
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'cs-btn';
    cancel.textContent = '取消';
    cancel.addEventListener('click', () => { preview.hidden = true; preview.textContent = ''; });
    actions.appendChild(ok);
    actions.appendChild(cancel);
    preview.appendChild(actions);
  }

  function restoreReturnBar() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('calcResult');
    if (!host) return;
    let bar = document.getElementById('csReturnBar');
    const active = window.CoatSelectNav && window.CoatSelectNav._fromSelect;
    if (!active) {
      if (bar) bar.hidden = true;
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'csReturnBar';
      bar.className = 'cs-return';
      const text = document.createElement('span');
      text.textContent = '参数已从涂布方式智能选型带入。';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'cs-btn';
      back.id = 'csBackSelect';
      back.textContent = '返回选型页';
      back.addEventListener('click', () => {
        window.CoatSelectNav._fromSelect = false;
        if (window.CoatSelectNav.open) window.CoatSelectNav.open('coatselect');
      });
      bar.appendChild(text);
      bar.appendChild(back);
    }
    bar.hidden = false;
    if (bar.parentNode !== host) host.appendChild(bar);
  }

  const nav = window.CoatSelectNav || {};
  nav.planTransfer = planTransfer;
  nav.transfer = function (id, values) {
    nav._fromSelect = true;
    nav._pending = { id, values: Object.assign({}, values) };
    if (typeof nav.open === 'function') nav.open(id);
    const apply = () => {
      if (typeof nav.apply === 'function') nav.apply(values);
      restoreReturnBar();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(apply);
    else apply();
  };
  nav.back = function () {
    nav._fromSelect = false;
    if (typeof nav.open === 'function') nav.open('coatselect');
  };
  nav.afterResult = function () {
    if (nav._fromSelect) restoreReturnBar();
    else {
      const bar = typeof document !== 'undefined' ? document.getElementById('csReturnBar') : null;
      if (bar) bar.hidden = true;
    }
  };
  window.CoatSelectNav = nav;
  window.CoatSelect = { METHODS, windowScore, H, convert, coatselect };

  if (!window.CALCS) window.CALCS = [];
  window.CALCS.push(coatselect);
  const preferred = ['材料', '涂布头', '干燥排风', '卷绕', '安全环保', '产线', '化学品', '锂电', '工具'];
  const groups = preferred.filter(g => window.CALCS.some(c => c.group === g));
  window.CALCS.forEach(c => { if (groups.indexOf(c.group) < 0) groups.push(c.group); });
  window.CALC_GROUPS = groups;
})();
