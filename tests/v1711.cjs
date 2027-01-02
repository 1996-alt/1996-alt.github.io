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
assert.equal(rows.length, 817);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
assert.equal(tools.slotwetpump.calc(defaults('slotwetpump')).rows.find(r => r.k === '所需泵速 n_req').v, '75.00');
assert.equal(w.SOLVENTS.slice(0, 40).map(s => s.id).join(','), 'tol,xyl,ea,bac,mek,ace,ipa,etoh,meoh,hex,cyc,pma,nmp,water,s107982,s34590948,s5131668,s29911282,s111762,s112345,s2807309,s6881943,s106365,s590012,s88917220,s770354,s763699,npa,s71363,s78831,s71238,s108101,s110190,s142825,s109999,s68122,s57556,s1569013,s29911271,s25498491');
assert.ok(read('index.html').includes(V.tag));
assert.ok(read('assets/version.min.js').includes(V.web));
assert.doesNotMatch(read('index.html'), /auth-gate/);
assert.equal(fs.existsSync(path.join(root, 'assets/auth-gate.js')), false);

const dioxane = w.SOLVENTS.find(s => s.cas === '123-91-1');
const methf = w.SOLVENTS.find(s => s.cas === '96-47-9');
assert.equal(dioxane.props.vis[0], 1.31);
assert.match(dioxane.props.vis[1], /20 ℃/);
assert.equal(methf.props.vis[0], 4);
assert.match(methf.props.vis[1], /25 ℃/);
assert.equal(w.SOLVENTS.find(s => s.cas === '108-87-2').props.vis, undefined);
assert.equal(w.SOLVENTS.find(s => s.cas === '105-46-4').props.vis, undefined);
assert.equal(w.SOLVENTS.find(s => s.cas === '98-08-8').props.vis, undefined);

const find = q => rows.find(r => r.grade === q || r.name === q);
assert.equal(find('AEROSIL R 974').rho, 2);
assert.equal(find('AEROSIL R 805').rho, 2.1);
assert.equal(find('AEROSIL R 976').rho, undefined);
assert.equal(find('ACTILOX 200SM').rho, 3);
assert.match(find('C-NERGY SUPER C65').kv.find(([k]) => k === '密度口径冲突')[1], /不写入单值/);
assert.equal(find('C-NERGY SUPER C65').rho, undefined);
assert.equal(find('DOWSIL 7657 Adhesive').solid, 56);
assert.equal(find('DOWSIL 7355 Adhesive').rho, undefined);
assert.equal(find('Kraton D1161 K').rho, 0.92);
assert.equal(find('Kraton D1102 E').rho, 0.94);
assert.equal(find('SYL-OFF 7682-000 Crosslinker').rho, 1);

const oven = tools.oven.calc(defaults('oven'));
assert.equal(oven.rows.find(r => r.k === '溶剂排量合计 S').v, '26.328');
assert.equal(defaults('oven').waterPct, 0);
const wet = tools.oven.calc({ ...defaults('oven'), waterPct: 50 });
assert.equal(wet.rows.find(r => r.k === '溶剂排量合计 S').v, '13.164');
assert.ok(w.ProcessLink.maps.oven == null);
assert.equal(w.ProcessLink.maps.splice.width0, 'width');
assert.match(read('assets/material-library.js'), /未收录/);
assert.match(read('assets/material-library.js'), /不适用/);

const solvents = rows.filter(r => r.kind === '溶剂');
console.log(JSON.stringify({
  solventVis: solvents.filter(s => s.props.vis).length + '/' + solvents.length,
  solventLhv: solvents.filter(s => s.props.lhv).length + '/' + solvents.length,
  aerosilRho: rows.filter(r => /AEROSIL/.test(r.grade || '') && Number.isFinite(r.rho)).length + '/' + rows.filter(r => /AEROSIL/.test(r.grade || '')).length,
  rows: rows.length
}));
console.log(V.tag + ' 物性补全、缺项口径、默认泵速与无口令门禁校验通过。');
