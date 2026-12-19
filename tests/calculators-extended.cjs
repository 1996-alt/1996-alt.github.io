'use strict';
// Run with node tests/calculators-extended.cjs. Synthetic inputs only, no network or browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const env = vm.createContext({ window: require('./load-materials.cjs')({CALCS:[]},'data') });
for (const name of ['pro', 'lab']) {
  const file = path.join(__dirname, '..', 'assets', 'calculators-' + name + '.min.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), env, { filename: file });
}
const all = Object.fromEntries(env.window.CALCS.map(c => [c.id, c]));
const ids = ['solvmix', 'dwell', 'slit', 'order', 'residual', 'nip', 'rheology', 'dryfit', 'window', 'edgebead', 'aniloxmesh'];
assert.deepEqual(Object.keys(all), ids);
let calls = 0;
const defaults = id => Object.fromEntries(all[id].fields.map(f => [f.k, f.def]));
function run(id, changes = {}) {
  calls++;
  return all[id].calc(Object.freeze({ ...defaults(id), ...changes }));
}
function read(result, label, unit) {
  const row = result.rows.find(r => r.k === label && (unit === undefined || r.u === unit));
  assert.ok(row, label + ' ' + (unit || ''));
  return row.v;
}
function near(actual, expected, tol = 1e-8) {
  assert.ok(Math.abs(Number(actual) - expected) <= tol, actual + ' vs ' + expected);
}
for (const id of ids) {
  const result = run(id);
  assert.ok(result.formula && result.note && result.rows.length);
  assert.doesNotMatch(JSON.stringify(result), /NaN|Infinity|undefined|—/);
  const v = defaults(id);
  for (const f of all[id].fields) {
    if (f.when && !f.when(v)) continue;
    const bad = f.type === 'select' ? ['invalid'] : ['', NaN, Infinity, f.min - 1];
    if (f.max !== undefined) bad.push(f.max + 1);
    if (f.step === 1) bad.push(f.min + 0.5);
    for (const x of bad) assert.throws(() => run(id, { [f.k]: x }), id + '.' + f.k + '=' + x);
  }
}
const one = run('solvmix', { rows: 2, s1: 'ea', s2: 'ea', p3: NaN });
near(read(one, '混合液密度', 'g/cm³'), 0.9006);
near(read(one, '混合 LEL（Le Chatelier）', 'vol%'), 2);
near(read(one, '乙酸乙酯 EA 质量占比', '%'), 100);
const mixed = run('solvmix', { rows: '2', s1: 'tol', p1: 92.14, s2: 'ea', p2: 88.11 });
near(read(mixed, '混合 LEL（Le Chatelier）', 'vol%'), 2/(1/1.1+1/2),.0005);
near(read(mixed, 'LEL 质量浓度', 'g/m³'), (20/(1/1.1+1/2)) * (92.14 + 88.11) / (2 * 24.45), .005);
assert.throws(() => run('solvmix', { rows: 2, p1: 0, p2: 0 }));
assert.throws(() => run('solvmix', { rows: 2, s1: 'water', p2: 0 }));
const dwell = run('dwell', { speed: 36 });
near(read(dwell, '当前停留时间', 's'), 45);
near(read(dwell, '对应烘箱结构长度', 'm'), 30);
near(read(dwell, '当前面积产能', 'm²/h'), 2160);
assert.equal(read(dwell, '校核结论'), '满足');
assert.equal(read(run('dwell', { speed: 36.0001 }), '校核结论'), '需降速');
const slit = run('slit', { mother: 800, wa: 200, wb: 0, trim: 0, maxKnives: 0, share: 0 });
assert.equal(read(slit, '推荐排刀组合'), 'A×4');
assert.equal(read(slit, 'A 目标占比偏差'), '仅排 A');
assert.throws(() => run('slit', { mother: 10, trim: 5 }));
assert.throws(() => run('slit', { mother: 1e25, maxKnives: 0 }));
// Compare the bounded candidate search with a full enumeration on small rolls.
for (const wb of [6, 11, 18, 50]) for (const maxKnives of [0, 3, 5]) {
  for (const share of [0, 20, 33, 50, 63.5, 100]) for (const tol of [0, 10, 100]) {
    const input = { mother: 47, trim: 1, wa: 9, wb, maxKnives, share, tol };
    const result = run('slit', input);
    const options = [];
    for (let a = 0; a <= 5; a++) for (let b = 0; b <= 8; b++) {
      const used = 9 * a + wb * b;
      if (!used || used > 45 || (maxKnives && a + b > maxKnives)) continue;
      const err = Math.abs(900 * a / used - share);
      options.push({ used, count: a + b, penalty: err <= tol + 1e-9 ? 0 : err });
    }
    options.sort((a, b) => a.penalty - b.penalty || b.used - a.used || b.count - a.count);
    near(read(result, '成品占用宽度', 'mm'), options[0].used);
    near(read(result, '并行成品条数', '条'), options[0].count);
  }
}
const orderData = { width: 500, speed: 60, util: 50, daily: 3, setup: 1, wetCoat: 100, loss: 10, solid: 20, price: 1 };
const order = run('order', { ...orderData, orderArea: 1800, orderLength: NaN });
assert.deepEqual(order.rows, run('order', { ...orderData, mode: 'length', orderLength: 3600, orderArea: null }).rows);
near(read(order, '计划占用时间', 'h'), 3);
near(read(order, '跨生产日', '日'), 1);
near(read(order, '湿胶需求（含损耗）', 'kg'), 198);
near(read(order, '其中溶剂', 'kg'), 158.4);
const res = { wet: 100, solid: 50, ppm: 100000, width: 1000, speed: 10, airflow: 10000 };
const residual = run('residual', res);
near(read(residual, '理论残留量', 'g/m²'), 5);
near(read(residual, '理论去除率', '%'), 90);
near(read(residual, '溶剂输入速率', 'kg/h'), 30);
near(read(residual, '留膜溶剂速率', 'kg/h'), 3);
near(read(residual, '溶剂去除速率', 'kg/h'), 27);
near(read(residual, '排风 VOC 浓度', 'g/m³'), 2.7);
near(read(residual, '全部挥发排风浓度', 'g/m³'), 3);
const air13 = Math.ceil(30000 / (.13 * 20 * 88.1051 / 24.45));
for (const ppm of [0, 100000, 1000000]) {
  near(read(run('residual', { ...res, ppm }), '13% LFL 参考风量', 'm³/h'), air13);
}
assert.throws(() => run('residual', { ...res, solid: 80, ppm: 300000 }));
assert.throws(() => run('residual', { solvent: 'water' }));
const nip = run('nip', { count: 1, bore: 20, pressure: 1, eff: 100, rollWidth: 100, contact: 2, weightEffect: 'add', rollWeight: 10 });
const line = Math.PI + .980665;
near(read(nip, '平均接触压力', 'MPa'), line / 2, .00051);
near(read(nip, '线压力', 'N/mm'), line, .00051);
near(read(nip, '线压力', 'kN/m'), line, .00051);
near(read(nip, '线压力', 'kgf/cm'), line / .980665, .00051);
assert.throws(() => run('nip', { weightEffect: 'sub', rollWeight: 9999 }));
const rheo = { count: 2, g1: 100, e1: 100, g2: 1, e2: 1000, target: 4, process: 'slot' };
const fit = run('rheology', rheo);
near(read(fit, '流动指数 n'), 0.5);
near(read(fit, '稠度系数 K', 'Pa·sⁿ'), 1);
near(read(fit, '目标剪切下粘度', 'mPa·s'), 500);
near(read(fit, '高低剪切粘度比', '倍'), .1);
near(read(fit, '估算工艺剪切速率', 's⁻¹'), 2500);
assert.match(fit.note, /外推/);
near(read(run('rheology', { ...rheo, process: 'nip', slotGap: 0 }), '估算工艺剪切速率', 's⁻¹'), 10000);
assert.match(read(run('rheology', { ...rheo, e1: 1000 }), '拟合 R²（对数坐标）'), /不适用/);
assert.throws(() => run('rheology', { ...rheo, g2: 100 }));
assert.throws(() => run('rheology', { ...rheo, e1: 1 }));
const drying = run('dryfit', { target: 2100, length: 40, eff: 100 });
near(read(drying, '残留半衰时间', 's'), 20);
near(read(drying, '达到目标所需时间', 's'), 40);
near(read(drying, '当前烘箱允许最高线速', 'm/min'), 60);
assert.equal(read(drying, '当前校核结论'), '达标');
const atZero = run('dryfit', { target: 8400 });
near(read(atZero, '达到目标所需时间', 's'), 0);
assert.equal(read(atZero, '当前烘箱允许最高线速'), '模型无法限定');
assert.throws(() => run('dryfit', { count: 2, r1: 1, r2: 2 }));
assert.throws(() => run('dryfit', { count: 2, t1: 10, t2: 10 }));
assert.match(read(run('window', { vNow: 81 }), '对称允许线速波动'), /越界 1/);
assert.match(read(run('window', { hNow: 14 }), '对称允许湿膜波动'), /越界 1/);
assert.match(read(run('window', { vNow: 79 }), '当前窗口状态'), /控制带越界/);
assert.match(read(run('window', { vNow: 80, speedTol: 0 }), '当前窗口状态'), /贴边/);
near(read(run('window', { vNow: 50 }), '综合窗口裕度', '%'), 100);
assert.throws(() => run('window', { hMax: 15 }));
const edges = run('edgebead', { trim: 3.5 });
near(read(edges, '剩余超差宽度 / 单侧', 'mm'), 0);
near(read(edges, '距建议修边还差 / 单侧', 'mm'), .5);
near(read(edges, '订单边料面积', 'm²'), 700);
assert.match(read(edges, '边部质量评价'), /余量不足/);
near(read(run('edgebead', { edge: 18 }), '低于允许厚度', 'µm'), 1);
assert.throws(() => run('edgebead', { bead: 500 }));
const target = { basis: 'wet', wetT: 9, solid: 50, wetRho: 1, dryRho: 1.5, effMode: 'manual', eff: 50 };
const mesh = run('aniloxmesh', target);
near(read(mesh, '目标干膜厚度', 'µm'), 3);
near(read(mesh, '所需理论网穴容积', 'BCM'), 9 / 1.55 / .5, .005);
assert.deepEqual(mesh.rows, run('aniloxmesh', { ...target, basis: 'dry', dryT: 3 }).rows);
const fixed = run('aniloxmesh', { ...target, minLpi: 200, maxLpi: 200 });
near(read(fixed, '折算网线密度', '线/cm'), 200 / 2.54, .05);
near(read(fixed, '预计湿膜厚度', 'µm'), 9000 / (200 ** 1.25) * 1.55 * .5, .00051);
assert.throws(() => run('aniloxmesh', { minLpi: 111, maxLpi: 119 }));
for (const wetT of [2, 5, 10, 15, 17, 22]) {
  const mode = { ...target, wetT };
  const selected = Number(read(run('aniloxmesh', mode), '推荐网线数'));
  const error = x => Math.abs(9000 / x ** 1.25 * 1.55 * .5 - wetT);
  const candidates = [100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800];
  near(error(selected), Math.min(...candidates.map(error)));
}
console.log('PASS ' + ids.length + ' tools, ' + calls + ' calls including invalid inputs and 216 slit comparisons.');
