'use strict';
// 热固化产线反推与 UV 能量转化：互逆一致性、升温段扣除、耐温和波段预警。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
assert.equal(w.CALCS.length, 72);
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
assert.ok(tools.thermline && tools.uvline && tools.rollcure);
assert.equal(tools.pump.calc(Object.fromEntries(tools.pump.fields.map(f => [f.k, f.def]))).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.equal(w.MaterialLibrary.rows.length, 800);

const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const run = (id, patch = {}) => tools[id].calc({ ...defaults(id), ...patch });
const read = (result, label) => {
  const row = result.rows.find(r => r.k === label);
  assert.ok(row, label);
  return row.v;
};
const num = (result, label) => Number(read(result, label));

const thermal = run('thermline');
assert.doesNotMatch(JSON.stringify(thermal), /NaN|Infinity|undefined/);
const vMax = num(thermal, '方向 A · 最大允许线速 vmax');
const tReqC = num(thermal, '方向 B · 所需最低烘箱温度 Treq');
assert.ok(vMax > 0 && Number.isFinite(tReqC));
const back = run('thermline', { vTarget: vMax, tLine: 110 });
assert.ok(Math.abs(num(back, '方向 B · 所需最低烘箱温度 Treq') - 110) < 0.05, '正反推应互逆');
const slowerRamp = run('thermline', { fRamp: 30 });
assert.ok(num(slowerRamp, '方向 A · 最大允许线速 vmax') < vMax, '升温段占比增大后线速上限应下降');
assert.ok(Math.abs(num(thermal, '有效烘箱长度 Leff') - 30 * 0.85) < 1e-9);
const hot = run('thermline', { vTarget: 150, sub: 'pet' });
assert.ok(num(hot, '方向 B · 所需最低烘箱温度 Treq') > 150);
assert.match(hot.note, /耐温/);
const partial = run('thermline', { tLine: 70, vTarget: 40 });
assert.ok(num(partial, '当前设定在线等效固化度 αline') < 90);
assert.match(partial.note, /热固化 · 卷材二次熟化时间窗口/);

const uv = run('uvline');
assert.doesNotMatch(JSON.stringify(uv), /NaN|Infinity|undefined/);
const dReq = num(uv, '产线所需目标能量密度 Dreq');
assert.equal(dReq, 480);
const uvMax = num(uv, '当前配置最大允许线速 vmax');
const pReq = num(uv, '目标线速所需功率开度 Preq');
const uvBack = run('uvline', { power: Math.min(100, pReq), vTarget: 20 });
if (pReq <= 100) {
  assert.ok(Math.abs(num(uvBack, '当前配置最大允许线速 vmax') - 20) < 0.05, '能量-线速-功率应互逆');
}
const short = run('uvline', { vTarget: 60, nLamp: 1, power: 50 });
assert.ok(num(short, '目标线速所需功率开度 Preq') > 100);
assert.ok(Number(read(short, '当前功率下最少开灯组数 Nmin')) > 1);
assert.match(short.note, /能量不足/);
const mismatch = run('uvline', { lampLab: 'hg365', lampLine: 'led395' });
assert.match(mismatch.note, /波段不同/);
assert.match(uv.note, /无需卷材二次熟化/);

for (const id of ['thermline', 'uvline']) {
  const v = defaults(id);
  const result = run(id);
  assert.ok(result.formula && result.note && result.rows.length, id);
  for (const f of tools[id].fields) {
    if (f.type === 'select') {
      assert.throws(() => run(id, { [f.k]: 'invalid_option' }), id + '.' + f.k);
      continue;
    }
    assert.throws(() => run(id, { [f.k]: NaN }), id + '.' + f.k);
    if (f.min !== undefined) assert.throws(() => run(id, { [f.k]: f.min - 1 }), id + '.' + f.k);
    if (f.max !== undefined) assert.throws(() => run(id, { [f.k]: f.max + 1 }), id + '.' + f.k);
  }
}

console.log('thermline 默认: Leff=' + read(thermal, '有效烘箱长度 Leff') + ' m  vmax=' + vMax + ' m/min  Treq=' + tReqC + ' °C  αline=' + read(thermal, '当前设定在线等效固化度 αline') + '%');
console.log('uvline 默认: Dreq=' + dReq + '  vmax=' + uvMax + ' m/min  Dactual=' + read(uv, '目标线速下实际能量密度 Dactual') + '  Preq=' + pReq + '%  Nmin=' + read(uv, '当前功率下最少开灯组数 Nmin'));
console.log('thermline / uvline 自验证通过');
