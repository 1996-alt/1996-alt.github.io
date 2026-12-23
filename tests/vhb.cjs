'use strict';
// 虚构的非对称三层算例。每分钟涂布面积为 10 m²，便于独立核算各路流量。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const tool = w.CALCS.find(c => c.id === 'vhb');
assert.ok(tool, '首页未注册三层狭缝工具');
const defaults = Object.fromEntries(tool.fields.map(f => [f.k, f.def]));
assert.ok(tool.calc(defaults).rows.length, '默认示例应有结果');

const input = {
  ...defaults, mode:'reverse', basis:'wet', width:800, speed:12.5,
  h0:36, h1:144, h2:48, g0:90, g1:180, g2:96,
  r0:75, r1:90, r2:80, d0:6, d1:20, d2:12, c0:80, c1:90, c2:80,
  n0:75, n1:80, n2:50, a0:0.36, a1:1.44, a2:0.48
};
const cured = { ...input, basis:'cured', h0:27, h1:129.6, h2:38.4 };
const pump = { ...input, mode:'pump' };
const direct = { ...input, mode:'direct' };
function near(x, expected, key) {
  assert.ok(Number.isFinite(x) && Math.abs(x - expected) < 1e-8, key + '：' + x + ' ≠ ' + expected);
}
function check(v) {
  const out = tool.calc(v);
  assert.equal(out.layers.length, 3);
  assert.ok(out.rows.length && out.formula && out.note);
  near(out.totalFlow, 2.28, '总流量 L/min');
  near(out.totalWet, 228, '总湿厚 μm');
  out.layers.forEach((layer, i) => {
    near(layer.flow, [0.36, 1.44, 0.48][i], '第 ' + i + ' 路流量');
    near(layer.wet, [36, 144, 48][i], '第 ' + i + ' 路湿厚');
    near(layer.velocity, [5, 10, 6.25][i], '第 ' + i + ' 路缝内均速');
    if (v.mode === 'direct') assert.equal(layer.rpm, null);
    else near(layer.rpm, [75, 80, 50][i], '第 ' + i + ' 路转速');
  });
  return out;
}
const reverse = check(input);
check(cured);
check(pump);
check(direct);
// 用反算出的转速和实测流量回代，防止隐藏字段恰好与期望值一致。
const byRpm = { ...pump }, byFlow = { ...direct };
reverse.layers.forEach((layer, i) => {
  byRpm['n'+i] = layer.rpm;
  byFlow['a'+i] = layer.flow;
});
for (const v of [input, cured, byRpm, byFlow]) {
  const poisoned = { ...v };
  for (const f of tool.fields) if (f.when && !f.when(v)) poisoned[f.k] = NaN;
  check(poisoned);
}
check({ ...direct, h0:NaN, n1:NaN, d2:NaN, c0:NaN });
check({ ...pump, h0:NaN, a2:NaN });
check({ ...input, r0:NaN, a1:NaN, n2:NaN });
check({ ...cured, h1:180, r1:125 }); // 芯层固后膨胀，反算湿厚仍为 144 μm。
// 改变内部开口仅影响该路缝内均速，不能改变由厚度和线速确定的供量。
const wider = tool.calc({ ...input, g1:360 });
near(wider.layers[1].velocity, 5, '芯层开口加倍后的均速');
near(wider.layers[1].rpm, 80, '芯层泵速保持不变');
near(wider.totalFlow, 2.28, '总流量保持不变');
const slower = tool.calc({ ...input, speed:6.25 });
near(slower.totalFlow, 1.14, '保持湿厚时线速减半，流量减半');
near(slower.totalWet, 228, '目标总湿厚保持不变');
near(tool.calc({ ...byFlow, speed:6.25 }).totalWet, 456, '保持供量时线速减半，湿厚加倍');

for (const [v, key] of [[input,'h1'], [cured,'h1'], [pump,'n1'], [direct,'a1']]) {
  const out = tool.calc({ ...v, [key]:0 });
  near(out.layers[1].flow, 0, '停供层流量');
  near(out.layers[1].wet, 0, '停供层湿厚');
  near(out.totalFlow, 0.84, '停供芯层后的总流量');
  near(out.totalWet, 84, '停供芯层后的总湿厚');
}

for (const [v, keys] of [
  [input, ['width','speed','h0','h1','h2','d0','d1','d2','c0','c1','c2','g0','g1','g2']],
  [cured, ['r0','r1','r2']], [pump, ['n0','n1','n2']], [direct, ['a0','a1','a2']]
]) {
  for (const k of keys) {
    const invalid = /^[hna][0-2]$/.test(k) ? [-1, NaN, Infinity] : [0, -1, NaN, Infinity];
    for (const bad of invalid)
      assert.throws(() => tool.calc({ ...v, [k]:bad }), v.mode + ' 应拒绝非法值 ' + k + '=' + bad);
  }
}
assert.throws(() => tool.calc({ ...input, speed:Number.MAX_VALUE, width:Number.MAX_VALUE }));
assert.throws(() => tool.calc({ ...pump, n1:Number.MAX_VALUE, d1:Number.MAX_VALUE }));
assert.throws(() => tool.calc({ ...direct, a0:Number.MAX_VALUE, a1:Number.MAX_VALUE }));
assert.throws(() => tool.calc({ ...input, mode:'unknown' }));
assert.throws(() => tool.calc({ ...input, basis:'unknown' }));

const shared = { width:920, speed:18, basis:'film', amount:45, rho:1.08, solid:55, visc:850 };
for (const v of [input, cured, pump, direct]) {
  const { patch } = w.ProcessLink.propose('vhb', shared, v);
  assert.deepEqual({ ...patch }, { width:920, speed:18 });
}
console.log('三层狭缝工具通过湿厚和固后厚度反算、泵速与流量回代、隐藏项、输入边界和全局参数检查。');
