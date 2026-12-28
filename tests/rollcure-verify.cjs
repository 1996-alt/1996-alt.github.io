'use strict';
// 卷材热固化熟化窗口：Carslaw–Jaeger 解析解、片材极限与公开动力学工程算例。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const RC = w.RollCure;
assert.ok(RC && typeof RC.solveRollCure === 'function');
assert.equal(w.CALCS.length, 71);
assert.equal(new Set(w.CALCS.map(c => c.id)).size, 71);
const tool = w.CALCS.find(c => c.id === 'rollcure');
assert.ok(tool);
assert.equal(tool.name, '热固化 · 卷材二次熟化时间窗口');
assert.ok(!tool.fields.some(f => f.k === 'uvDose'));
assert.doesNotMatch(JSON.stringify(tool.fields) + tool.keywords, /UV 预固化|uvDose/);
assert.match(tool.desc, /专用于热固化体系收卷后的二次熟化/);
assert.ok(w.CALCS.find(c => c.id === 'thermline'));
assert.ok(w.CALCS.find(c => c.id === 'uvline'));
assert.equal(w.CALCS.filter(c => c.id === 'pump')[0].calc(Object.fromEntries(w.CALCS.find(c => c.id === 'pump').fields.map(f => [f.k, f.def]))).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.ok(w.CALCS.find(c => c.id === 'slotwetpump'));
assert.ok(w.CALCS.find(c => c.id === 'curing'));
assert.equal(w.MaterialLibrary.rows.length, 800);

const defaults = () => Object.fromEntries(tool.fields.map(f => [f.k, f.def]));
const run = (patch = {}) => tool.calc({ ...defaults(), ...patch });
const read = (result, label) => {
  const row = result.rows.find(r => r.k === label);
  assert.ok(row, label);
  return row.v;
};
const num = (result, label) => Number(read(result, label));

function besselJ(n, x) {
  let sum = 0;
  for (let k = 0; k < 60; k++) {
    let fact = 1, factn = 1;
    for (let i = 2; i <= k; i++) fact *= i;
    for (let i = 2; i <= k + n; i++) factn *= i;
    const term = ((k % 2) ? -1 : 1) * Math.pow(x / 2, 2 * k + n) / (fact * factn);
    sum += term;
    if (Math.abs(term) < 1e-18) break;
  }
  return sum;
}
const LAMBDA = [
  2.404825557695773, 5.520078110286311, 8.653727912911013, 11.791534439014281,
  14.930917708487785, 18.07106396791092, 21.21163662987926, 24.352471530749302,
  27.493479132040254, 30.63460646843198
];
function thetaCJ(Fo) {
  return LAMBDA.reduce((s, lam) => s + 2 / (lam * besselJ(1, lam)) * Math.exp(-lam * lam * Fo), 0);
}

const cj = [];
{
  const Ro = 0.1, Ri = 0.001, N = 51;
  const kr = 0.2, rho = 1200, cp = 1000;
  const alpha = kr / (rho * cp);
  const h = 1e6;
  assert.ok(Ri / Ro <= 0.01);
  for (const Fo of [0.15, 0.30, 0.50, 0.80]) {
    const tEnd = Fo * Ro * Ro / alpha;
    const out = RC.solveRadialProfile({
      Ri, Ro, N, kr, rho, cp, h, coreConv: false, hCore: 0,
      Tinit: 20, Toven: 100, tEnd, nStep: 800
    });
    const theta = (out.T[0] - 100) / (20 - 100);
    const ref = thetaCJ(Fo);
    const rel = Math.abs(theta - ref) / Math.abs(ref);
    cj.push({ Fo, theta, ref, rel });
    assert.ok(rel < 0.015, 'Carslaw Fo=' + Fo + ' rel=' + rel);
    assert.ok(Math.abs(out.T[N - 1] - 100) < 0.05, '大 Bi 外表面应接近环境温度');
  }
}

const sheet = RC.solveRollCure({
  Ri: 0.050, Ro: 0.0504, N: 25, kr: 80, rho: 1200, cp: 1000,
  h: 500, coreConv: false, Tinit: 50, Toven: 50, Tlab: 50, tLabS: 12 * 3600,
  alpha0: 0, alphaLab: 0, alphaTarget: 0.9, model: 'n', n: 1, Ea: 55, tMaxS: 48 * 3600
});
const sheetRel = Math.abs(sheet.tCore - sheet.tIso) / sheet.tIso;
assert.ok(sheetRel < 0.01, '片材极限偏差 ' + sheetRel);
assert.ok(Math.abs(sheet.lag) / sheet.tIso < 0.01, '片材极限滞后未收敛');

const base = run();
assert.doesNotMatch(JSON.stringify(base.rows), /NaN|Infinity|undefined/);
const tIso = num(base, '理想片材等温熟化时间 tiso');
const tOuter = num(base, '卷外层达标时刻 touter');
const tMid = num(base, '卷中层达标时刻 tmid');
const tCore = num(base, '卷芯内表面达标时刻 tcore');
const tCold = num(base, '最冷点（卷芯/内部冷点）达标时刻 tcold');
const lag = num(base, '最冷点热穿透滞后 Δtlag');
assert.equal(tCold, tCore);
assert.ok(tCold > tMid && tMid > tOuter && tOuter >= tIso - 1e-9, [tCold, tMid, tOuter, tIso].join(','));
assert.ok(tCold >= 8 && tCold <= 30, '最冷点穿透时间超出 8–30 h: ' + tCold);
assert.ok(num(base, '最冷点升温至 95% 温差 t95%') > num(base, '最冷点升温至 90% 温差 t90%'));
assert.match(base.note, /内部导热主导/);
assert.match(base.note, /不作为生产直接放行或跳过温场实测依据/);
assert.ok(base.rollcure.hist.length > 8);
for (let i = 1; i < base.rollcure.hist.length; i++) {
  assert.ok(base.rollcure.hist[i].Tcore + 1e-6 >= base.rollcure.hist[i - 1].Tcore, '卷芯升温应单调');
  assert.ok(base.rollcure.hist[i].Touter + 1e-6 >= base.rollcure.hist[i - 1].Touter - 0.05, '外层温度回落过大');
}

const bigger = run({ ro: 250 });
assert.ok(num(bigger, '最冷点热穿透滞后 Δtlag') > lag * 1.25, '增大卷径后滞后应显著增大');
const airy = run({ dAir: 8 });
assert.ok(num(airy, '最冷点热穿透滞后 Δtlag') > lag * 1.15, '增大气隙后滞后应显著增大');
const heated = run({ core: 'conv', hCore: 18 });
assert.ok(num(heated, '最冷点热穿透滞后 Δtlag') < lag * 0.7, '卷芯双向加热后滞后应显著缩短');
assert.ok(num(heated, '最冷点（卷芯/内部冷点）达标时刻 tcold') > num(heated, '卷外层达标时刻 touter'), '双向通热风时最冷点应慢于外层');
assert.ok(num(heated, '最冷点（卷芯/内部冷点）达标时刻 tcold') + 1e-9 >= num(heated, '卷芯内表面达标时刻 tcore'), '双向通热风时最冷点不得早于卷芯内表面');
assert.ok(num(heated, '最冷点（卷芯/内部冷点）达标时刻 tcold') > num(heated, '卷芯内表面达标时刻 tcore'), '双向通热风时内部冷点应慢于卷芯表面');
const uv = run({ alpha0: 40 });
assert.ok(num(uv, '窗口下限 tmin') < num(base, '窗口下限 tmin') * 0.95, '提高 α0 后 tmin 应缩短');

const kamal = run({ model: 'kamal' });
assert.equal(read(kamal, '窗口判定'), '窗口可行');
assert.ok(num(kamal, '最冷点（卷芯/内部冷点）达标时刻 tcold') > num(kamal, '卷中层达标时刻 tmid'));
assert.ok(num(kamal, 'Kamal 实验室标定比例') > 0);
assert.equal(RC.KAMAL_LIT.m, 0.16);
assert.equal(RC.KAMAL_LIT.n, 1.56);
assert.equal(RC.KAMAL_LIT.E2, 60);

const closed = run({ tMax: 10 });
assert.equal(read(closed, '窗口判定'), '窗口闭合');
assert.match(closed.note, /降低收卷外径/);

const liner0 = run({ dLiner: 0 });
const liner = run({ dLiner: 25, kLiner: 0.05 });
const kr0 = RC.effectiveKr(50, 0.15, 25, 0.20, 1.5, 0.026, 0, 0.15);
const krL = RC.effectiveKr(50, 0.15, 25, 0.20, 1.5, 0.026, 25, 0.05);
assert.ok(Math.abs(num(liner0, '有效径向导热系数 kr') - kr0) < 5e-5);
assert.ok(Math.abs(num(liner, '有效径向导热系数 kr') - krL) < 5e-5);
assert.ok(krL < kr0, '低导热离型膜串联后 kr 应下降');
assert.notEqual(RC.effectiveKr(50, 0.15, 25, 0.20, 1.5, 0.026, 25, 0.15), kr0);

const win0 = run({ dToven: 0 });
const winDT = run({ dToven: 3 });
assert.ok(num(winDT, '窗口下限 tmin') > num(win0, '窗口下限 tmin'), '冷点烘温应延长 tmin');
assert.ok(num(winDT, '窗口上限 tmax') < num(win0, '窗口上限 tmax'), '热点烘温应缩短 tmax');
assert.ok(num(winDT, '窗口宽度 W') < num(win0, '窗口宽度 W'), '±ΔT 应压缩窗口');

assert.throws(() => RC.solveRollCure({
  Ri: 0.045, Ro: 0.175, N: 41, dFilm: 50, kFilm: 0.15, dAdh: 25, kAdh: 0.2, dAir: 1.5, kAir: 0.026,
  rho: 1250, cp: 1200, h: 15, coreConv: false, Tinit: 25, Toven: 50, Tlab: 50, tLabS: 12 * 3600,
  alpha0: 0, alphaLab: 0, alphaTarget: 0.9, model: 'kamal', m: 0.16, nKamal: 1.56,
  A1: 0, A2: 4.6e5, E1: 2, E2: 60, tMaxS: 48 * 3600
}), /k1 = 0/);

const v = defaults();
for (const f of tool.fields) {
  if (f.when && !f.when(v)) continue;
  if (f.type === 'select') {
    assert.throws(() => run({ [f.k]: 'invalid_option' }), f.k);
    continue;
  }
  assert.throws(() => run({ [f.k]: NaN }), f.k);
  if (f.min !== undefined) assert.throws(() => run({ [f.k]: f.min - 1 }), f.k);
  if (f.max !== undefined) assert.throws(() => run({ [f.k]: f.max + 1 }), f.k);
}

console.log('Carslaw–Jaeger 对比:');
for (const row of cj) {
  console.log('  Fo=' + row.Fo.toFixed(2) + '  θ_num=' + row.theta.toFixed(6) + '  θ_ref=' + row.ref.toFixed(6) + '  rel=' + (row.rel * 100).toFixed(3) + '%');
}
console.log('片材极限: tiso=' + (sheet.tIso / 3600).toFixed(4) + ' h  tcore=' + (sheet.tCore / 3600).toFixed(4) + ' h  rel=' + (sheetRel * 100).toFixed(4) + '%  lag=' + (sheet.lag / 3600).toExponential(3) + ' h');
console.log('工程算例: tiso=' + tIso + '  touter=' + tOuter + '  tmid=' + tMid + '  tcore=' + tCore + '  tcold=' + tCold + '  lag=' + lag + ' h');
console.log('双向通热风: tcore=' + num(heated, '卷芯内表面达标时刻 tcore') + '  tcold=' + num(heated, '最冷点（卷芯/内部冷点）达标时刻 tcold') + '  touter=' + num(heated, '卷外层达标时刻 touter'));
console.log('离型膜 kr: 无膜=' + num(liner0, '有效径向导热系数 kr') + '  25μm/0.05=' + num(liner, '有效径向导热系数 kr'));
console.log('±ΔT 窗口: 基准 W=' + num(win0, '窗口宽度 W') + '  ΔT=3 W=' + num(winDT, '窗口宽度 W'));
console.log('rollcure 自验证通过');
