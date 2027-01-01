'use strict';
// 关键单位与物性换算的回归测试：任何一条算错都会让整条计算链偏一个数量级。
// 结果行是界面显示的格式化字符串，比较时按显示精度给容差（tol）。
const assert = require('node:assert/strict');
const window = require('./load-materials.cjs')({}, 'all');
const tools = new Map(window.CALCS.map(c => [c.id, c]));
const base = id => Object.fromEntries(tools.get(id).fields.map(f => [f.k, f.def]));
const rowsOf = (id, v) => tools.get(id).calc({ ...base(id), ...v }).rows;
const val = (id, v, key) => Number(String(rowsOf(id, v).find(r => r.k === key).v).replace(/,/g, ''));
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} 与 ${b} 相差超过 ${tol}`);

// 1 BCM ≈ 1.55 cm³/m²（1 cm³/m² = 1 µm 湿膜），转移率 100% 时湿膜厚度 = 1.55 µm
close(val('anilox', { mode: 'bcm', bcm: 1, transfer: 100, solid: 100 }, '湿膜厚度'), 1.55, 0.006, 'anilox BCM');

// 1 mg/cm² = 10 g/m²；18 mg/cm²、压实 3.0 g/cm³ → 单面 60 µm
close(val('battery', { areal: 18, press: 3 }, '单面干涂布量'), 180, 0.06, 'battery gsm');
close(val('battery', { areal: 18, press: 3 }, '压实后单面涂层厚度'), 60, 0.06, 'battery thickness');

// 1 N/25mm = 40 N/m；1 lb/in = 175.13 N/m；1 gf/25mm = 0.3923 N/m
close(val('peel', { value: 1, unit: 'n25' }, 'N/m'), 40, 0.006, 'peel N/25mm');
close(val('peel', { value: 1, unit: 'lbin' }, 'N/m'), 175.13, 0.006, 'peel lb/in');
close(val('peel', { value: 1, unit: 'gf25' }, 'N/m'), 0.39, 0.006, 'peel gf/25mm');
close(val('peel', { value: 1, unit: 'n25', width: 25 }, '试样宽度上的实际力'), 1, 0.0006, 'peel force');

// 1 CFM = 1.699 m³/h；1 MPa = 145.04 psi；1 MPa = 10.197 kgf/cm²；1 mil = 25.4 µm
close(val('units', { kind: 'flow', val: 1.699 }, 'CFM'), 1.0, 0.006, 'CFM');
close(val('units', { kind: 'press', val: 1 }, 'psi'), 145.04, 0.006, 'psi');
close(val('units', { kind: 'press', val: 1 }, 'kgf/cm²'), 10.197, 0.0006, 'kgf/cm²');
close(val('units', { kind: 'len', val: 25.4 }, 'mil'), 1.0, 0.00006, 'mil');

// 甲苯 LEL 1.1 vol%、Mw 92.14 → 25 ℃ 下 LEL 质量浓度约 41.45 g/m³，25% 约 10.36 g/m³
const rto = rowsOf('rto', { customMode: 'custom', lel: 1.1, mw: 92.14, mass: 5, exhaust: 2000, limit: 25 });
close(Number(rto.find(r => r.k === 'LEL 质量浓度').v), 41.45, 0.006, 'LEL mass');
close(Number(rto.find(r => r.k === '控制线对应浓度').v), 10.36, 0.006, 'LEL 25%');

// 逗号刮刀：100 µm 间隙、转移系数 0.5 → 湿膜 50 µm；固含 40%、湿密度 1.1、干密度 1.2 → 干膜 18.33 µm
close(val('comma', { gap: 100, k: 0.5, solid: 40, rho: 1.1, dryRho: 1.2 }, '预估湿膜厚度 hw'), 50, 0.006, 'comma wet');
close(val('comma', { gap: 100, k: 0.5, solid: 40, rho: 1.1, dryRho: 1.2 }, '预估干膜厚度 hd'), 18.33, 0.006, 'comma dry');

// 幂律：两点 (10 s⁻¹, 1000 mPa·s)、(1000 s⁻¹, 200 mPa·s) → n = 1 + ln(0.2)/ln(100) ≈ 0.6505，K ≈ 2.237 Pa·sⁿ，100 s⁻¹ 时 η ≈ 447.2 mPa·s
const rhe = rowsOf('rheology', { count: 2, g1: 10, e1: 1000, g2: 1000, e2: 200, target: 100 });
const rheVal = k => Number(rhe.find(r => r.k === k).v);
close(rheVal('流动指数 n'), 0.651, 0.0006, 'power law n');
close(rheVal('稠度系数 K'), 2.237, 0.006, 'power law K');
close(rheVal('目标剪切下粘度'), 447.2, 0.06, 'power law eta');

// 卷径公式：d₀=76 mm、h=25 µm、含气 0%、L=3000 m → D = √(76² + 4·3000·25/π) ≈ 318.2 mm
close(val('roll', { core: 76, thick: 25, gap: 0, length: 3000, mode: 'toD' }, '收卷外径 D'), 318.2, 0.06, 'roll D');

console.log('关键换算常数、LEL、幂律与卷径公式回归通过。');
