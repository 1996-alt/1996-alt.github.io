'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const w = require('./load-materials.cjs')();
const document = {
  readyState: 'loading',
  addEventListener() {},
  getElementById() { return null; },
  querySelector() { return null; }
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'assets/calc-guides.js'), 'utf8'), {
  window: w, document, localStorage: { getItem() { return null; } }, matchMedia() { return { matches: false }; }
});

const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
assert.equal(w.CALCS.length, 72);
assert.equal(w.MaterialLibrary.rows.length, 805);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
for (const id of ['slotwetpump', 'rollcure', 'thermline', 'uvline', 'coat', 'drying', 'cost']) {
  const data = tools[id].calc(defaults(id));
  assert.ok(data.rows.length, id);
}

const guides = w.CALC_GUIDES;
assert.equal(Object.keys(guides).length, 72);
const texts = [];
for (const calc of w.CALCS) {
  const g = guides[calc.id];
  assert.ok(g, calc.id);
  for (const key of ['scene', 'fill', 'result', 'bound']) {
    assert.equal(typeof g[key], 'string', calc.id + ' ' + key);
    assert.ok(g[key].trim().length >= 24, calc.id + ' ' + key);
  }
  const text = [g.scene, g.fill, g.result, g.bound].join('\n');
  assert.ok(text.includes(calc.name) || text.length > 80, calc.id);
  texts.push(text);
}
assert.equal(new Set(texts).size, 72);

const roll = guides.rollcure;
assert.match(roll.fill, /半径/);
assert.match(roll.fill, /外径的一半/);
assert.match(roll.fill, /400/);
assert.match(roll.fill, /网格点数/);
assert.match(roll.fill, /41/);
assert.match(roll.fill, /51/);
assert.match(tools.rollcure.fields.find(f => f.k === 'ri').label, /外径一半/);
assert.match(tools.rollcure.fields.find(f => f.k === 'ro').label, /外径一半/);
assert.match(tools.rollcure.fields.find(f => f.k === 'nodes').label, /网格点数/);
assert.match(tools.rollcure.fields.find(f => f.k === 'nodes').label, /默认 41/);

assert.match(guides.thermline.scene + guides.thermline.result, /二次熟化|rollcure/);
assert.match(guides.uvline.scene, /二次熟化/);
assert.match(guides.uvline.fill + guides.uvline.bound, /氧阻聚/);
assert.match(guides.uvline.fill, /波段/);
assert.match(guides.coat.fill, /质量固含/);
assert.match(guides.coat.fill, /体积固含/);
assert.match(guides.glue.fill, /质量固含|固含/);
assert.match(guides.slotwetpump.fill, /cc\/rev|mL\/rev/);
assert.match(guides.slotwetpump.fill, /幅宽/);
assert.match(guides.pump.fill, /mL\/rev/);
assert.match(guides.pump.fill, /幅宽/);
assert.match(guides.drying.bound + guides.oven.fill, /LEL|LFL/);
assert.match(guides.rto.fill, /25/);
assert.match(guides.solvmix.fill + guides.solvmix.bound, /非共沸/);
assert.match(guides.cost.fill, /单价|固含/);
assert.match(guides.spc.fill, /USL|LSL|规格/);
assert.match(guides.airlub.fill, /粗糙度|气膜/);
assert.match(guides.wrinkle.fill, /平行/);
assert.match(guides.rollerbend.fill, /挠度|壁厚/);
assert.match(guides.calender.fill, /真密度|孔隙/);

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.match(html, /assets\/calc-guides\.js/);
assert.match(html, /assets\/calc-guides\.css/);
assert.ok(html.includes(V.tag));
const version = fs.readFileSync(path.join(__dirname, '..', 'assets/version.min.js'), 'utf8');
assert.ok(version.includes(V.web));
assert.ok(version.includes("note:'公开版 " + V.tag));
const app = fs.readFileSync(path.join(__dirname, '..', 'assets/app.min.js'), 'utf8');
assert.match(app, /slice\(0,5\)/);
assert.match(app, /recent\.slice\(0, 5\)/);
assert.match(app, /CalcGuides\?\.mount/);
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
assert.match(sw, /assets\/calc-guides\.js/);
assert.match(sw, /assets\/calc-guides\.css/);
assert.doesNotMatch(sw, /android-app/);

console.log('V17.7.0 使用说明 72/72、卷材半径提示与默认结果零回归校验通过。');
