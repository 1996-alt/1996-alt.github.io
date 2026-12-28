'use strict';
// 运行 node tests/calculators-industry.cjs。只用公开算例，不操作浏览器或联网。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const ids = ['comma', 'microgravure', 'corona', 'pipefilter', 'curing', 'splice', 'dewpoint', 'spc'];
assert.equal(w.CALCS.length, 69);
assert.equal(new Set(w.CALCS.map(c => c.id)).size, 69);
for (const id of ids) assert.ok(tools[id], id);
assert.equal(tools.pump.fields.find(f => f.k === 'width').def, 1000);

const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const run = (id, patch = {}) => tools[id].calc({ ...defaults(id), ...patch });
const read = (result, label, unit) => {
  const row = result.rows.find(r => r.k === label && (unit === undefined || r.u === unit));
  assert.ok(row, label + ' ' + (unit || ''));
  return row.v;
};
const near = (actual, expected, tol = 1e-8) => {
  assert.ok(Math.abs(Number(actual) - expected) <= tol, actual + ' ≠ ' + expected);
};

const pump = tools.pump.calc(Object.fromEntries(tools.pump.fields.map(f => [f.k, f.def])));
assert.equal(pump.rows.find(r => r.k === '泵转速 n').v, '111.1');
const coat = tools.coat.calc(Object.fromEntries(tools.coat.fields.map(f => [f.k, f.def])));
assert.equal(coat.rows.find(r => r.k === '干涂布量 M' && r.u === 'g/m²').v, '21.60');
const slotwet = tools.slotwetpump.calc(Object.fromEntries(tools.slotwetpump.fields.map(f => [f.k, f.def])));
assert.ok(slotwet.rows.length);

for (const id of ids) {
  const result = run(id);
  assert.ok(result.formula && result.note && result.rows.length, id);
  assert.doesNotMatch(JSON.stringify(result), /NaN|Infinity|undefined/);
  const v = defaults(id);
  for (const f of tools[id].fields) {
    if (f.when && !f.when(v)) continue;
    if (f.type === 'select') {
      assert.throws(() => run(id, { [f.k]: 'invalid_option' }), id + '.' + f.k);
      continue;
    }
    if (f.type === 'textarea' || f.type === 'text') {
      assert.throws(() => run(id, { [f.k]: '' }), id + '.' + f.k);
      continue;
    }
    assert.throws(() => run(id, { [f.k]: NaN }), id + '.' + f.k);
    if (f.min !== undefined) assert.throws(() => run(id, { [f.k]: f.min - 1 }), id + '.' + f.k);
    if (f.max !== undefined) assert.throws(() => run(id, { [f.k]: f.max + 1 }), id + '.' + f.k);
  }
}

const comma = run('comma');
near(read(comma, '预估湿膜厚度 hw', 'μm'), 55);
near(read(comma, '预估干膜厚度 hd', 'μm'), 55 * 0.4 * 1.02 / 1.15, 0.01);
near(read(comma, '干涂布量 Wd', 'g/m²'), 55 * 0.4 * 1.02, 0.01);
near(read(comma, '湿涂布量 Ww', 'g/m²'), 56.1, 0.01);
near(read(comma, '目标干膜所需间隙 Greq', 'μm'), 20 * 1.15 / (0.55 * 0.4 * 1.02), 0.01);
near(read(comma, '参考线棒号 Meyer Rod #'), 55 / 2.286, 0.05);
near(comma.cockpit.wet, 55, 1e-9);
near(comma.cockpit.dry, 55 * 0.4 * 1.02 / 1.15, 1e-9);

const micro = run('microgravure');
near(read(micro, '微凹版辊面线速 Vr', 'm/min'), 30);
near(read(micro, '有效湿膜厚度 hw', 'μm'), 12 * 0.55 * 1.5);
near(read(micro, '预估干膜厚度 hd', 'μm'), 9.9 * 0.25 * 0.98 / 1.12, 0.01);
near(read(micro, '毛细数 Ca'), (0.025) * (20 / 60) / 0.028, 1e-4);
assert.equal(read(micro, '速比判定'), '常用窗口内');
assert.match(run('microgravure', { ratio: 0.8 }).note, /漏涂/);
assert.match(run('microgravure', { ratio: 3 }).note, /速比高于/);
near(micro.cockpit.visc, 0.025);

const corona = run('corona');
near(read(corona, '当前瓦特密度 D', 'W·min/m²'), 2500 / (1 * 30 * 1), 0.01);
near(read(corona, '等效表面处理能量 E', 'J/m²'), (2500 / 30) * 60, 0.1);
near(read(corona, '提速后保持强度所需功率 P2,keep', 'kW'), 2.5 * 45 / 30, 0.001);
near(read(corona, '提速后达到目标密度最低功率 P2,target', 'kW'), 80 * 1 * 45 * 1 / 1000, 0.001);
near(read(run('corona', { sides: '2' }), '当前瓦特密度 D', 'W·min/m²'), 2500 / 60, 0.01);

const q = 600e-6 / 60, d = 0.012, mu = 0.8, rho = 1020;
const pipe = run('pipefilter');
near(read(pipe, '管内平均流速 v', 'm/s'), 4 * q / (Math.PI * d * d), 1e-4);
near(read(pipe, '管壁表观剪切速率', 's⁻¹'), 32 * q / (Math.PI * d ** 3), 0.01);
near(read(pipe, '雷诺数 Re'), rho * (4 * q / (Math.PI * d * d)) * d / mu, 0.01);
assert.equal(read(pipe, '流态判定'), '层流');
near(read(pipe, '沿程压降 ΔP', 'kPa'), 128 * mu * 8 * q / (Math.PI * d ** 4) / 1000, 0.01);
near(read(pipe, '沿程压降 ΔP', 'bar'), 128 * mu * 8 * q / (Math.PI * d ** 4) / 1e5, 1e-4);
near(read(pipe, '过滤通量 J', 'L/(m²·h)'), 144, 0.01);

const curing = run('curing');
near(read(curing, '加速倍率 K'), 2 ** 1.5, 0.001);
near(read(curing, '目标温度等效熟化时间 t2', 'h'), 48 / 2 ** 1.5, 0.01);
near(read(curing, '目标温度等效熟化时间', '天'), 48 / 2 ** 1.5 / 24, 0.001);
const tA = 45 + 273.15, ea = 8.314462618 * Math.log(2) / (1 / tA - 1 / (tA + 10)) / 1000;
near(read(curing, '对应表观活化能 Ea', 'kJ/mol'), ea, 0.02);
near(read(curing, '现场胶槽适用期 tpot,actual', 'h'), 8 / 2 ** 0.5, 0.01);
const curingEa = run('curing', { mode: 'ea', ea: 60 });
assert.ok(Number(read(curingEa, '等效温度系数 Q10')) > 1.5);

const splice = run('splice');
near(read(splice, '有效产出长度 Lnet', 'm'), 2870, 0.01);
near(read(splice, '净产出面积 Snet', 'm²'), 2870, 0.01);
near(read(splice, '母卷毛面积 S0', 'm²'), 3150, 0.01);
near(read(splice, '长度利用率', '%'), 2870 / 3000 * 100, 0.01);
near(read(splice, '幅宽/修边利用率', '%'), 1000 / 1050 * 100, 0.01);
near(read(splice, '综合面积收率', '%'), 2870 / 3150 * 100, 0.01);
near(read(splice, '修边损耗面积', 'm²'), 150, 0.01);
near(read(splice, '起停接头损耗面积', 'm²'), 130, 0.01);
near(read(splice, '单卷损耗折合成本', '元'), (3150 - 2870) * 6.5, 0.01);
assert.throws(() => run('splice', { widthNet: 1100 }));
near(read(run('splice', { start: 4000 }), '有效产出长度 Lnet', 'm'), 0);

const a = 17.625, b = 243.04, T = 23, RH = 55;
const gamma = Math.log(RH / 100) + a * T / (b + T);
const td = b * gamma / (a - gamma);
const dew = run('dewpoint');
near(read(dew, '空气露点温度 Td', '°C'), td, 0.01);
near(read(dew, '挥发后膜面预估温度 Tfilm', '°C'), 15, 0.01);
near(read(dew, '膜面距露点安全裕度', '°C'), 15 - td, 0.01);
near(read(dew, '冷却辊防结露裕度', '°C'), 16 - td, 0.01);
near(read(dew, '建议最低安全水温', '°C'), td + 3, 0.01);
assert.ok(['安全', '临界', '高风险'].includes(read(dew, '发白风险分级')));
assert.equal(read(run('dewpoint', { evap: 20 }), '发白风险分级'), '高风险');

const xs = [20.1, 19.8, 20.3, 20.0, 19.9, 20.2, 20.1, 19.7, 20.4, 20.0];
const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1));
const spc = run('spc');
assert.equal(read(spc, '有效样本数 n'), '10');
near(read(spc, '均值 x̄'), mean, 1e-4);
near(read(spc, '样本标准差 s'), sd, 1e-4);
near(read(spc, '极差 R'), 0.7, 1e-4);
near(read(spc, '过程能力 Cp'), (22 - 18) / (6 * sd), 0.001);
near(read(spc, '过程能力 Cpk'), Math.min((22 - mean) / (3 * sd), (mean - 18) / (3 * sd)), 0.001);
near(read(spc, '偏移度 Ca', '%'), (mean - 20) / 2 * 100, 0.01);
assert.ok(['优秀', '充足', '警戒', '不足'].includes(read(spc, '能力等级判定')));
const spaced = run('spc', { series: '20.1 19.8\n20.3,20.0；19.9' });
assert.equal(read(spaced, '有效样本数 n'), '5');
assert.throws(() => run('spc', { series: '20.1' }));
assert.throws(() => run('spc', { series: '20, abc, 21' }));
assert.throws(() => run('spc', { usl: 18, lsl: 22 }));

const keys = ['刮刀', '微凹', '电晕', '压降', '过滤', '熟化', '损耗', '露点', '结露', '发白', 'Cpk', 'SPC', 'comma', 'corona', 'dew'];
for (const key of keys) {
  const hit = w.CALCS.filter(c => [c.name, c.group, c.desc, c.keywords || ''].join(' ').toLowerCase().includes(key.toLowerCase()));
  assert.ok(hit.length, '关键词未命中: ' + key);
}

console.log('行业计算器默认值、边界和既有泵速默认结果校验通过。');
