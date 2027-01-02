'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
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
assert.match(read('index.html'), /assets\/material-fill-v1715\.js/);
assert.match(read('index.html'), /assets\/material-expansion-v1715\.js/);
assert.ok(read('assets/version.min.js').includes(V.web));
assert.doesNotMatch(read('index.html'), /auth-gate/);
assert.equal(fs.existsSync(path.join(root, 'assets/auth-gate.js')), false);

const defWin = {};
vm.runInNewContext(read('assets/defects.min.js'), { window: defWin });
assert.equal(defWin.DEFECTS.cats.length, 32);
assert.equal(defWin.DEFECTS.meta.subs, 67);
assert.equal(defWin.DEFECTS.meta.causes, 308);
for (const cat of defWin.DEFECTS.cats) {
  assert.ok(Array.isArray(cat.refs) && cat.refs.length >= 2, cat.name);
  for (const ref of cat.refs) {
    assert.ok(ref.label && /^https:\/\//.test(ref.url), cat.name + ' ' + ref.url);
  }
}
assert.match(read('assets/app.min.js'), /def-refs/);
assert.match(read('assets/app.min.js'), /noopener noreferrer/);
assert.doesNotMatch(read('assets/app.min.js').slice(read('assets/app.min.js').indexOf('def-refs') - 200, read('assets/app.min.js').indexOf('def-refs') + 800), /innerHTML/);

const kbWin = {};
vm.runInNewContext(read('assets/knowledge.min.js'), { window: kbWin });
assert.equal(kbWin.KB.length, 121);
const byCat = {};
for (const e of kbWin.KB) {
  byCat[e.c] = (byCat[e.c] || 0) + 1;
  assert.ok(typeof e.r === 'string' && e.r.length >= 2, e.t);
}
assert.equal(byCat['同行口径'], 8);
assert.equal(byCat['锂电极片'], 12);
assert.equal(byCat['术语换算'], 12);
assert.equal(byCat['安全环保'], 13);
for (const t of ['锂电极片面密度的取样与横向剖面', '质量固含与体积固含不能直接互换', '涂布烘箱按 25% LEL 核算排风', '试产放行要先对齐的涂布窗口口径']) {
  const hit = kbWin.KB.find(e => e.t === t);
  assert.ok(hit && /https:\/\//.test(hit.r), t);
}

const find = q => rows.find(r => r.grade === q || r.name === q);
assert.equal(find('Acronal V 215 NA').rho, 1.01);
assert.equal(find('Acronal V 215').rho, undefined);
assert.equal(find('Desmodur L 75').rho, 1.17);
assert.equal(find('Desmodur L 75').visRange[0], 1200);
assert.equal(find('Desmodur L 75').visRange[1], 2000);
assert.equal(find('Desmodur H').rho, 1.05);
assert.equal(find('Desmodur I').rho, 1.06);
assert.equal(find('Desmodur W').rho, 1.07);
assert.equal(find('CYMEL 303 LF').rhoRange[0], 1.192);
assert.equal(find('CYMEL 303 LF').rhoRange[1], 1.202);
assert.equal(find('CYMEL 303 LF').rho, undefined);
assert.equal(find('VICRON® 10-20（美国西海岸）').rho, undefined);
assert.match(find('VICRON® 10-20（美国西海岸）').kv.find(([k]) => k === '松装密度')[1], /不是颗粒真密度/);
assert.equal(find('Dispercoll U 53').rho, undefined);
assert.match(find('Dispercoll U 53').kv.find(([k]) => k === '密度口径冲突')[1], /不写入单值/);
assert.equal(find('BYK-333 表面助剂').rho, 1.04);

const added = ['Acronal 4 D', 'Acronal V 212', 'Acronal 3749', 'SYL-OFF SL 160 Coating', 'SYL-OFF 7048 Crosslinker', 'SYL-OFF 4000 Catalyst', 'DEHESIVE 920', 'TEGO Glide 410', 'Laromer UA 8987', 'VICRON 15-15（美国西海岸）', 'VICRON 31-6（美国西海岸）', 'VICRON 45-3（美国西海岸）'];
assert.equal(added.length, 12);
const names = new Set();
for (const name of added) {
  const r = find(name);
  assert.ok(r, name);
  assert.ok(r.source && String(r.url).startsWith('https://') && r.use && r.limit && Array.isArray(r.kv) && r.kv.length, name);
  assert.ok(!names.has(r.name), r.name);
  names.add(r.name);
}
assert.equal(find('VICRON 15-15（美国西海岸）').rho, undefined);
assert.equal(find('DEHESIVE 920').rho, undefined);
assert.equal(find('SYL-OFF 7048 Crosslinker').vis, undefined);
assert.equal(find('Laromer UA 8987').rho, 1.1);
assert.equal(find('Laromer UA 8987').visRange[0], 4000);
assert.equal(find('Laromer UA 8987').visRange[1], 6000);
assert.equal(rows.filter(r => !added.includes(r.grade || r.name)).length, 805);

const update = JSON.parse(read('app-update-manifest.json'));
assert.equal(update.webVersion, V.web);
assert.equal(update.versionCode, V.code);
assert.equal(update.minNativeVersionCode, V.minCode);
assert.ok(update.files.some(item => item.path === 'assets/material-fill-v1715.js'));
assert.ok(update.files.some(item => item.path === 'assets/material-expansion-v1715.js'));
assert.ok(update.files.some(item => item.path === 'assets/knowledge.min.js'));
assert.ok(update.files.some(item => item.path === 'assets/defects.min.js'));

console.log(JSON.stringify({
  rows: rows.length,
  defectRefs: defWin.DEFECTS.cats.filter(c => c.refs && c.refs.length).length + '/32',
  kb: kbWin.KB.length,
  added: added.length
}));
console.log(V.tag + ' 资料补全、公开出处、热更新清单与默认泵速校验通过。');
