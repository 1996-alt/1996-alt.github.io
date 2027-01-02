'use strict';
const assert = require('node:assert/strict');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const tool = tools.coatselect;
const base = defaults('coatselect');
const run = patch => tool.calc({ ...base, ...patch });
const row = (data, k) => data.rows.find(r => r.k === k);

assert.equal(w.CALCS.length, 72);
assert.equal(w.CALCS[w.CALCS.length - 1].id, 'coatselect');
assert.equal(tool.name, '涂布方式智能选型');
assert.equal(tool.group, '涂布头');
assert.equal(tool.isNew, true);
assert.equal(w.MaterialLibrary.rows.length, 817);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.equal(tools.slotwetpump.calc(defaults('slotwetpump')).rows.find(r => r.k === '所需泵速 n_req').v, '75.00');

const dry = run({});
assert.equal(dry.rows.length, 10);
assert.equal(row(dry, '干膜厚度 hd').v, '20.00');
assert.equal(row(dry, '湿膜厚度 hw').v, '50.00');
assert.equal(row(dry, '干涂布量 Wd').v, '20.00');
assert.equal(row(dry, '湿涂布量 Ww').v, '50.00');
assert.equal(row(dry, '单位面积挥发量').v, '30.00');
assert.equal(row(dry, '净供液流量 Q').v, '1500.00');
assert.equal(row(dry, '理论蒸发量 E').v, '54.00');
assert.equal(row(dry, '湿膜厚度 hw').hi, true);
assert.equal(row(dry, '干膜厚度 hd').hi, true);
assert.equal(row(dry, '干涂布量 Wd').hi, true);
assert.match(row(dry, '九类方式排名').v, /狭缝挤出/);
assert.equal(dry.coatselect.ranked.length, 9);

const wet = run({ mode: 'wet', hw: 50 });
assert.equal(row(wet, '湿膜厚度 hw').v, '50.00');
assert.equal(row(wet, '干膜厚度 hd').v, '20.00');
assert.equal(row(wet, '净供液流量 Q').v, '1500.00');
assert.equal(row(wet, '理论蒸发量 E').v, '54.00');
assert.equal(wet.coatselect.ranked[0].id, dry.coatselect.ranked[0].id);

assert.equal(run({ mode: 'wet', hw: 6, visc: 12, speed: 35, solid: 20, substrate: 'thin_film' }).coatselect.ranked[0].id, 'microgravure');
assert.equal(run({ hd: 60, solid: 40, visc: 8000, speed: 15 }).coatselect.ranked[0].id, 'comma');
assert.equal(run({ hd: 20, visc: 200, speed: 30, tol: '1', closedReq: 'yes', pref: 'precision' }).coatselect.ranked[0].id, 'slot');
assert.equal(run({ hotmelt: 'yes', visc: 8000, hd: 50, solid: 100, speed: 20 }).coatselect.ranked[0].id, 'hotmelt');
assert.equal(run({ mode: 'wet', hw: 12, visc: 80, speed: 180, pref: 'speed' }).coatselect.ranked[0].id, 'gravure');

const closed = run({ closedReq: 'yes' });
assert.ok(closed.coatselect.ranked.filter(x => x.open).every(x => x.hard));
assert.equal(closed.coatselect.ranked.find(x => x.id === 'slot').hard, false);

const hot = run({ hotmelt: 'yes', solid: 40, visc: 8000, hd: 50 });
assert.equal(row(hot, '单位面积挥发量').v, '0.00');
assert.equal(row(hot, '理论蒸发量 E').v, '0.00');
assert.ok(hot.coatselect.ranked.filter(x => x.id !== 'hotmelt' && x.id !== 'slot').every(x => x.hard));

const H = w.CoatSelect.H;
assert.equal(H(0), 0);
assert.equal(H(1), 1);
assert.ok(Math.abs(H(0.5) - 0.5) < 1e-12);
const score = w.CoatSelect.windowScore;
assert.ok(score(100, [10, 50, 200, 400]) > score(50, [10, 50, 200, 400]));
assert.ok(score(50, [10, 50, 200, 400]) >= 89);
assert.ok(score(10, [10, 50, 200, 400]) <= 56);
assert.equal(score(1, [10, 50, 200, 400]), 0);

const near = run({ visc: 300 }).coatselect.ranked.find(x => x.id === 'slot').score;
const far = run({ visc: 20000 }).coatselect.ranked.find(x => x.id === 'slot').score;
const farther = run({ visc: 70000 }).coatselect.ranked.find(x => x.id === 'slot').score;
assert.ok(near >= far && far >= farther);

const unlimited = run({ tol: 'any', rheology: 'any' });
assert.equal(unlimited.coatselect.weights.precision, undefined);
assert.equal(unlimited.coatselect.weights.rheology, undefined);
const wsum = Object.values(unlimited.coatselect.weights).reduce((a, b) => a + b, 0);
assert.ok(Math.abs(wsum - 1) < 1e-12);

assert.equal(typeof document, 'undefined');
assert.equal(typeof tool.calc, 'function');
assert.throws(() => run({ solid: 0 }), /固含量/);
assert.throws(() => run({ visc: -1 }), /粘度/);

const plan = w.CoatSelectNav.planTransfer('slotwetpump', dry.coatselect);
assert.equal(plan.id, 'slotwetpump');
assert.equal(plan.values.wet, 50);
assert.equal(plan.values.width, 1);
assert.equal(w.CoatSelectNav.planTransfer('drying', hot.coatselect).values.mass, 0);

console.log('coatselect 干湿膜换算、九类匹配、硬约束、单调性与无 DOM 运行校验通过。');
