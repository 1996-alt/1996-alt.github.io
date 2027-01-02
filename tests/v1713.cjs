'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const w = require('./load-materials.cjs')();
const mem = new Map();
w.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: k => { mem.delete(k); }
};
const rows = w.MaterialLibrary.rows;
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

assert.equal(w.CALCS.length, 72);
assert.equal(rows.length, 817);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.equal(tools.slotwetpump.calc(defaults('slotwetpump')).rows.find(r => r.k === '所需泵速 n_req').v, '75.00');

assert.ok(read('index.html').includes(V.tag));
assert.match(read('index.html'), /assets\/field-kit\.js/);
assert.match(read('index.html'), /\+ 录入本机材料/);
assert.ok(read('assets/version.min.js').includes(V.web));
assert.doesNotMatch(read('index.html'), /auth-gate/);
assert.equal(fs.existsSync(path.join(root, 'assets/auth-gate.js')), false);

const kit = read('assets/field-kit.js');
assert.match(kit, /createElement/);
assert.match(kit, /textContent/);
assert.match(kit, /coating\.local\.materials\.v1713/);
assert.match(kit, /coating\.calc\.presets\.v1713/);
assert.match(kit, /本机私有录入/);
assert.match(kit, /仅保存在当前设备，绝不上传/);
assert.match(kit, /带入计算器/);
assert.match(kit, /导出计算单 PNG/);
assert.match(kit, /data:image\/png/);
assert.doesNotMatch(kit, /innerHTML/);
assert.match(read('assets/material-library.js'), /FieldKit/);
assert.match(read('assets/offline-enhance.js'), /coating\.local\.materials\.v1713/);
assert.match(read('assets/offline-enhance.js'), /coating\.calc\.presets\.v1713/);
assert.match(read('sw.js'), /assets\/field-kit\.js/);
assert.match(read('sw.js'), /assets\/field-kit\.css/);

assert.equal(typeof w.FieldKit.customRows, 'function');
assert.equal(w.FieldKit.customRows().length, 0);
assert.equal(w.MaterialLibrary.rows.length, 817);

const saved = w.FieldKit.saveMaterial({
  name: 'V1713NodeResin',
  kind: '树脂',
  solid: '42.5',
  rho: '1.12',
  visc: '850'
});
assert.equal(saved.ok, true);
assert.equal(w.FieldKit.customRows().length, 1);
assert.equal(w.MaterialLibrary.find('V1713NodeResin').length, 1);
const mapped = w.FieldKit.candidateTools(w.FieldKit.customRows()[0]);
assert.equal(mapped.props.rho, 1.12);
assert.equal(mapped.props.solid, 42.5);
assert.equal(mapped.props.bp, undefined);
const coat = mapped.ranked.find(x => x.calc.id === 'coat');
assert.equal(coat.values.rho, 1.12);
assert.equal(coat.values.solid, 42.5);
assert.equal('wet' in coat.values, false);
w.FieldKit.removeMaterial(saved.rec.id);
assert.equal(w.FieldKit.customRows().length, 0);

const update = JSON.parse(read('app-update-manifest.json'));
assert.equal(update.webVersion, V.web);
assert.equal(update.versionCode, V.code);
assert.equal(update.minNativeVersionCode, V.minCode);
assert.ok(update.files.some(item => item.path === 'assets/field-kit.js'));
assert.ok(update.files.some(item => item.path === 'assets/field-kit.css'));

console.log(V.tag + ' 本机材料、计算器映射、版本清单与默认泵速校验通过。');
