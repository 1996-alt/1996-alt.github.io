'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const w = require('./load-materials.cjs')();
const rows = w.MaterialLibrary.rows;
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

assert.equal(w.CALCS.length, 72);
assert.equal(rows.length, 805);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.equal(tools.slotwetpump.calc(defaults('slotwetpump')).rows.find(r => r.k === '所需泵速 n_req').v, '75.00');
assert.equal(w.SOLVENTS.slice(0, 40).map(s => s.id).join(','), 'tol,xyl,ea,bac,mek,ace,ipa,etoh,meoh,hex,cyc,pma,nmp,water,s107982,s34590948,s5131668,s29911282,s111762,s112345,s2807309,s6881943,s106365,s590012,s88917220,s770354,s763699,npa,s71363,s78831,s71238,s108101,s110190,s142825,s109999,s68122,s57556,s1569013,s29911271,s25498491');

assert.ok(read('index.html').includes(V.tag));
assert.match(read('index.html'), /assets\/material-fill-v1710\.js/);
assert.ok(read('assets/version.min.js').includes(V.web));
assert.doesNotMatch(read('index.html'), /auth-gate/);
assert.equal(fs.existsSync(path.join(root, 'assets/auth-gate.js')), false);

const find = q => rows.find(r => r.grade === q || r.name === q);
assert.equal(find('CN104A80Z').vis, 22500);
assert.match(find('CN104A80Z').kv.find(([k]) => k === '典型黏度')[1], /25 ℃/);
assert.equal(find('CN104D80').vis, 1100);
assert.equal(find('CN120A75').vis, 14700);
assert.equal(find('Bayhydrol U 2750').rho, 1.06);
assert.equal(find('Bayhydrol U 2750').visRange[0], 100);
assert.equal(find('Bayhydrol U 2750').visRange[1], 1500);
assert.equal(find('Bayhydrol UH 650').rho, 1.1);
assert.equal(find('Bayhydrol UH 240').rho, undefined);
assert.match(find('Bayhydrol UH 240').kv.find(([k]) => k === '密度口径冲突')[1], /1\.05/);
assert.equal(find('YD-128').rho, 1.17);
assert.equal(find('NPEL-128').visRange[0], 12000);
assert.equal(find('NPEL-128').visRange[1], 15000);
const r996 = rows.find(r => (r.grade || r.name || '').includes('R-996'));
assert.equal(r996.rho, 4.1);
assert.match(r996.kv.find(([k]) => k === '振实密度')[1], /1\.2/);
assert.equal(find('AEROSIL® 200').rho, 2.2);
assert.match(find('AEROSIL® 200').kv.find(([k]) => k === '振实密度')[1], /50 g\/L/);
assert.equal(find('AEROSIL R 972').rho, 2.2);

const solvents = rows.filter(r => r.kind === '溶剂');
assert.equal(solvents.length, 65);
assert.equal(solvents.filter(s => s.props.vp).length, 65);
assert.ok(solvents.filter(s => s.props.vis).length >= 60);
assert.equal(solvents.find(s => s.id === 'water').props.fp, undefined);

function cov(list, fn) { return list.filter(fn).length + '/' + list.length; }
const kvHas = (r, re) => (r.kv || []).some(([k, v]) => re.test(k) || re.test(String(v)));
const resins = rows.filter(r => r.kind === '树脂');
const uv = rows.filter(r => r.kind === 'UV 树脂');
const fill = rows.filter(r => r.kind === '填料');
console.log(JSON.stringify({
  solventVis: cov(solvents, s => s.props.vis),
  solventVp: cov(solvents, s => s.props.vp),
  solventLhv: cov(solvents, s => s.props.lhv),
  resinRho: cov(resins, r => Number.isFinite(r.rho) || kvHas(r, /密度|比重/)),
  resinVis: cov(resins, r => Number.isFinite(r.vis) || (r.visRange && r.visRange.length) || kvHas(r, /黏度|粘度/)),
  uvVis: cov(uv, r => Number.isFinite(r.vis) || kvHas(r, /黏度|粘度/)),
  fillerRho: cov(fill, r => Number.isFinite(r.rho) || kvHas(r, /真密度|颗粒密度|材料密度|相对密度|折算密度|比重/))
}));
console.log('V17.10.0 材料补全抽查、默认泵速与无口令门禁校验通过。');
