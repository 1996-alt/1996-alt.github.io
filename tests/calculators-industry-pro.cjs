'use strict';
// 运行 node tests/calculators-industry-pro.cjs。只用公开算例，不操作浏览器或联网。
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const ids = ['airlub', 'wrinkle', 'rollerbend', 'inkvol', 'revroll', 'chillroll', 'irdry', 'permeability', 'calender', 'multilayer'];
assert.equal(w.CALCS.length, 71);
assert.equal(new Set(w.CALCS.map(c => c.id)).size, 71);
for (const id of ids) assert.ok(tools[id], id);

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
assert.equal(tools.comma.calc(Object.fromEntries(tools.comma.fields.map(f => [f.k, f.def]))).rows[0].v, '55.00');
assert.equal(tools.spc.calc(Object.fromEntries(tools.spc.fields.map(f => [f.k, f.def]))).rows[0].v, '10');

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
    assert.throws(() => run(id, { [f.k]: NaN }), id + '.' + f.k);
    if (f.min !== undefined) assert.throws(() => run(id, { [f.k]: f.min - 1 }), id + '.' + f.k);
    if (f.max !== undefined) assert.throws(() => run(id, { [f.k]: f.max + 1 }), id + '.' + f.k);
  }
}

const speed = 40 / 60, radius = 0.05, tension = 120;
const ha = 0.643 * radius * (12 * 1.81e-5 * speed / tension) ** (2 / 3) * 1e6;
const air = run('airlub');
near(read(air, 'Knox–Sweeney 气膜厚度 ha', 'μm'), ha, 0.001);
near(read(air, '气膜/粗糙度比 ha/Rq'), ha / 1.0, 0.001);
assert.equal(read(air, '打滑风险分级'), '高');
assert.ok(Number(read(air, '防打滑最大张力比 T2/T1')) > 1);

const wr = run('wrinkle');
near(read(wr, '卷材拉应变', '%'), 80 / (4000e6 * 25e-6) * 100, 1e-4);
near(read(wr, '低张力侧估算张力', 'N/m'), 73.333333, 0.01);
assert.equal(read(wr, '斜向折皱风险等级'), '低');
assert.equal(read(run('wrinkle', { mis: 3 }), '斜向折皱风险等级'), '高');

const dOut = 0.15, dIn = 0.12, len = 1.4;
const inertia = Math.PI / 64 * (dOut ** 4 - dIn ** 4);
const mass = 7850 * Math.PI / 4 * (dOut ** 2 - dIn ** 2) * len;
const bend = run('rollerbend');
near(read(bend, '截面惯性矩 I', 'cm⁴'), inertia * 1e8, 0.001);
near(read(bend, '辊筒估算质量', 'kg'), mass, 0.01);
near(read(bend, '长径比 L/D'), 1400 / 150, 0.01);
assert.ok(Number(read(bend, '总挠度', 'μm')) > Number(read(bend, '载荷挠度', 'μm')));
assert.throws(() => run('rollerbend', { wall: 80 }));

const ink = run('inkvol');
near(read(ink, '配胶总体积', 'L'), 5 / 1.05, 0.001);
near(read(ink, '有效可涂体积', 'L'), 5 / 1.05 - 0.8, 0.001);
near(read(ink, '供液流量', 'mL/min'), 40 * 0.5 * 15, 0.01);
near(read(ink, '当前配胶可涂有效长度', 'm'), (5 / 1.05 - 0.8) * 1000 / (40 * 0.5), 0.01);
assert.throws(() => run('inkvol', { mass: 0.5 }));

const rev = run('revroll');
near(read(rev, '计量后辊面湿膜', 'μm'), 80 / (1 + 0.5 * 0.3), 0.01);
near(read(rev, '理论湿膜厚度', 'μm'), 80 / (1 + 0.15) * 0.7 * 1.1, 0.01);
near(read(rev, '干涂布量', 'g/m²'), Number(read(rev, '理论湿膜厚度', 'μm')) * 1.05, 0.02);
assert.equal(read(rev, '回流/飞墨窗口'), '常用窗口内');
assert.match(run('revroll', { meterRatio: 1.0 }).note, /飞墨/);

const chill = run('chillroll');
near(read(chill, '膜材质量流量', 'kg/h'), 40 * 1 * 25 * 1.4 * 0.06, 0.01);
near(read(chill, '所需换热量', 'kW'), 84 / 3600 * 1.2 * 17, 0.001);
near(read(chill, '冷冻水最小流量', 'L/min'), (84 / 3600 * 1.2 * 17) / (4.186 * 4) * 60, 0.01);
assert.throws(() => run('chillroll', { tout: 50 }));

const ir = run('irdry');
near(read(ir, '总装机功率', 'kW'), 7.2, 0.001);
near(read(ir, '表面辐射功率密度', 'kW/m²'), 6, 0.001);
near(read(ir, '驻留时间', 's'), 1.5, 0.001);
near(read(ir, '有效吸收能量密度', 'kJ/m²'), 3.15, 0.001);
near(read(ir, '理论膜面温升', '°C'), 18.75, 0.01);
assert.throws(() => run('irdry', { lamps: 6.5 }));

const perm = run('permeability');
near(read(perm, '公制阻隔率', 'g/(m²·day)'), 2.5, 1e-4);
near(read(perm, '英制阻隔率', 'g/(100 in²·day)'), 2.5 * 100 * 0.0254 * 0.0254, 1e-4);
near(read(perm, '归一化渗透系数（×μm）'), 30, 1e-3);
near(read(run('permeability', { unit: 'inch', value: 2.5 * 100 * 0.0254 * 0.0254 }), '公制阻隔率', 'g/(m²·day)'), 2.5, 1e-3);
assert.equal(read(perm, '高阻隔等级参考'), '中等阻隔');

const cal = run('calender');
near(read(cal, '压前涂层净厚', 'μm'), 170, 0.01);
near(read(cal, '压后涂层净厚', 'μm'), 120, 0.01);
near(read(cal, '压实密度', 'g/cm³'), 1.5, 0.001);
near(read(cal, '理论孔隙率 φ', '%'), 40, 0.01);
near(read(cal, '辊压压缩比', '%'), 50 / 170 * 100, 0.01);
near(read(cal, '反弹后预计厚度', 'μm'), 130 * 1.03, 0.01);
assert.throws(() => run('calender', { after: 200 }));
near(read(run('calender', { sides: '2', before: 250, after: 190, foil: 10 }), '压后涂层净厚', 'μm'), 90, 0.01);

const multi = run('multilayer');
near(read(multi, '复合总厚度', 'μm'), 125, 0.01);
near(read(multi, '复合总厚度', 'mil'), 125 / 25.4, 0.001);
near(read(multi, '总面密度', 'g/m²'), 155, 0.01);
near(read(multi, '成品卷外径', 'mm'), Math.sqrt(76 ** 2 + 4 * 1000 * 125 / Math.PI), 0.05);
near(read(multi, '单卷净面积', 'm²'), 1000, 0.01);
near(read(multi, '单卷估算净重', 'kg'), 155, 0.001);
near(read(multi, '整箱估算毛重', 'kg'), 620.8, 0.001);
near(read(run('multilayer', { unit: 'mil', faceH: 50 / 25.4, adhH: 25 / 25.4, linerH: 50 / 25.4 }), '复合总厚度', 'μm'), 125, 0.02);

const keys = ['气膜', '起皱', '挠度', '死体积', '逆转辊', '冷却辊', '红外', 'WVTR', 'OTR', '孔隙率', '多层', 'airlub', 'chill', 'calender'];
for (const key of keys) {
  const hit = w.CALCS.filter(c => [c.name, c.group, c.desc, c.keywords || ''].join(' ').toLowerCase().includes(key.toLowerCase()));
  assert.ok(hit.length, '关键词未命中: ' + key);
}

console.log('第二批行业计算器默认值、边界和既有默认结果校验通过。');
