'use strict';
// 卷材热固化熟化窗口：Carslaw–Jaeger 解析解、片材极限与公开动力学工程算例。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const RC = w.RollCure;
assert.ok(RC && typeof RC.solveRollCure === 'function');
assert.equal(w.CALCS.length, 69);
assert.equal(new Set(w.CALCS.map(c => c.id)).size, 69);
const tool = w.CALCS.find(c => c.id === 'rollcure');
assert.ok(tool);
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
const tCore = num(base, '卷芯（冷点）达标时刻 tcore');
const lag = num(base, '卷芯热穿透滞后 Δtlag');
assert.ok(tCore > tMid && tMid > tOuter && tOuter >= tIso - 1e-9, [tCore, tMid, tOuter, tIso].join(','));
assert.ok(tCore >= 8 && tCore <= 30, '卷芯穿透时间超出 8–30 h: ' + tCore);
assert.ok(num(base, '卷芯升温至 95% 温差 t95%') > num(base, '卷芯升温至 90% 温差 t90%'));
assert.ok(base.rollcure.hist.length > 8);
for (let i = 1; i < base.rollcure.hist.length; i++) {
  assert.ok(base.rollcure.hist[i].Tcore + 1e-6 >= base.rollcure.hist[i - 1].Tcore, '卷芯升温应单调');
  assert.ok(base.rollcure.hist[i].Touter + 1e-6 >= base.rollcure.hist[i - 1].Touter - 0.05, '外层温度回落过大');
}

const bigger = run({ ro: 250 });
assert.ok(num(bigger, '卷芯热穿透滞后 Δtlag') > lag * 1.25, '增大卷径后滞后应显著增大');
const airy = run({ dAir: 8 });
assert.ok(num(airy, '卷芯热穿透滞后 Δtlag') > lag * 1.15, '增大气隙后滞后应显著增大');
const heated = run({ core: 'conv', hCore: 18 });
assert.ok(num(heated, '卷芯热穿透滞后 Δtlag') < lag * 0.5, '卷芯双向加热后滞后应显著缩短');
const uv = run({ alpha0: 40 });
assert.ok(num(uv, '窗口下限 tmin') < num(base, '窗口下限 tmin') * 0.95, '提高 α0 后 tmin 应缩短');

const kamal = run({ model: 'kamal' });
assert.equal(read(kamal, '窗口判定'), '窗口可行');
assert.ok(num(kamal, '卷芯（冷点）达标时刻 tcore') > num(kamal, '卷中层达标时刻 tmid'));
assert.ok(num(kamal, 'Kamal 实验室标定比例') > 0);
assert.equal(RC.KAMAL_LIT.m, 0.16);
assert.equal(RC.KAMAL_LIT.n, 1.56);
assert.equal(RC.KAMAL_LIT.E2, 60);

const closed = run({ tMax: 10 });
assert.equal(read(closed, '窗口判定'), '窗口闭合');
assert.match(closed.note, /降低收卷外径/);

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
console.log('工程算例: tiso=' + tIso + '  touter=' + tOuter + '  tmid=' + tMid + '  tcore=' + tCore + '  lag=' + lag + ' h');
console.log('rollcure 自验证通过');
