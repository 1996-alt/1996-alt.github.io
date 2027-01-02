'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));

assert.equal(w.CALCS.length, 72);
assert.equal(w.MaterialLibrary.rows.length, 817);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
for (const id of ['slotwetpump', 'rollcure', 'thermline', 'uvline', 'coat', 'drying', 'cost', 'window', 'curing', 'corona', 'chillroll', 'airlub', 'wrinkle', 'rollerbend', 'tension']) {
  const data = tools[id].calc(defaults(id));
  assert.ok(data.rows.length, id);
}

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.match(html, /assets\/calc-workflow\.js/);
assert.match(html, /assets\/calc-workflow\.css/);
assert.ok(html.includes(V.tag));
assert.ok(html.includes('assets/app.min.js?v=' + V.cacheKey));
const version = fs.readFileSync(path.join(__dirname, '..', 'assets/version.min.js'), 'utf8');
assert.ok(version.includes(V.web));
assert.match(fs.readFileSync(path.join(__dirname, '..', 'assets/calc-workflow.js'), 'utf8'), /星标收藏、工艺组合向导与调参 A\/B 对比/);
const app = fs.readFileSync(path.join(__dirname, '..', 'assets/app.min.js'), 'utf8');
assert.match(app, /requestIdleCallback/);
assert.match(app, /prefetchIdleViews/);
assert.match(app, /CalcWorkflow\?\.mount/);
assert.match(app, /dataset\.calcId/);
const lib = fs.readFileSync(path.join(__dirname, '..', 'assets/material-library.js'), 'utf8');
assert.match(lib, /IntersectionObserver/);
const flow = fs.readFileSync(path.join(__dirname, '..', 'assets/calc-workflow.js'), 'utf8');
assert.match(flow, /涂布上机首件/);
assert.match(flow, /热固化实验室→产线/);
assert.match(flow, /UV 固化上机核对/);
assert.match(flow, /卷材异常快速排查/);
assert.match(flow, /锁定为方案 A 对比/);
assert.match(flow, /wb_favs/);
const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
assert.match(sw, /assets\/calc-workflow\.js/);
assert.match(sw, /assets\/calc-workflow\.css/);
assert.doesNotMatch(sw, /android-app/);

const document = {
  readyState: 'complete',
  addEventListener() {},
  getElementById() { return null; },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return { appendChild() {}, setAttribute() {}, addEventListener() {}, classList: { toggle() {} }, dataset: {}, style: {} }; }
};
const sandbox = {
  window: w,
  document,
  localStorage: { store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = String(v); } },
  sessionStorage: { store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = String(v); } },
  location: { href: 'https://example.org/index.html?view=calc&calc=pump' },
  URL,
  MutationObserver: function () { this.observe = function () {}; }
};
vm.runInNewContext(flow, sandbox);
assert.equal(w.CalcWorkflow.flows.length, 4);
assert.equal(w.CalcWorkflow.flows[0].steps.map(s => s[0]).join(','), 'coat,slotwetpump,drying,window');
assert.equal(w.CalcWorkflow.flows[1].steps.map(s => s[0]).join(','), 'thermline,rollcure,curing');
assert.equal(w.CalcWorkflow.flows[2].steps.map(s => s[0]).join(','), 'uvline,corona,chillroll');
assert.equal(w.CalcWorkflow.flows[3].steps.map(s => s[0]).join(','), 'airlub,wrinkle,rollerbend,tension');

const pumpA = Number(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v);
const pumpB = Number(tools.pump.calc({ ...defaults('pump'), speed: 30 }).rows.find(r => r.k === '泵转速 n').v);
assert.ok(pumpB < pumpA);
assert.ok(Math.abs((pumpB - pumpA) - (pumpB - 111.1)) < 1e-9);

console.log('V17.7.0 收藏向导、A/B 对比、默认结果与离线包清单校验通过。');
