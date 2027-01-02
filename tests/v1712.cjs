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
assert.match(read('index.html'), /assets\/online-search\.js/);
assert.match(read('index.html'), /联网查库外资料/);
assert.ok(read('assets/version.min.js').includes(V.web));
assert.doesNotMatch(read('index.html'), /auth-gate/);
assert.equal(fs.existsSync(path.join(root, 'assets/auth-gate.js')), false);

const online = read('assets/online-search.js');
assert.match(online, /createElement/);
assert.match(online, /textContent/);
assert.match(online, /noopener noreferrer/);
assert.match(online, /联网实时查询 · 未入官方离线库/);
assert.match(online, /接口未返回/);
assert.match(online, /pubchem\.ncbi\.nlm\.nih\.gov/);
assert.match(online, /zh\.wikipedia\.org/);
assert.match(online, /wikidata\.org/);
assert.doesNotMatch(online, /innerHTML/);
assert.doesNotMatch(online, /api[_-]?key/i);
assert.match(read('assets/material-library.js'), /OnlineSearch/);
assert.match(read('sw.js'), /assets\/online-search\.js/);

const update = JSON.parse(read('app-update-manifest.json'));
assert.equal(update.webVersion, V.web);
assert.equal(update.versionCode, V.code);
assert.equal(update.minNativeVersionCode, V.minCode);
assert.ok(update.files.some(item => item.path === 'assets/online-search.js'));

assert.equal(typeof w.OnlineSearch.customRows, 'function');
assert.equal(w.OnlineSearch.customRows().length, 0);
assert.equal(w.MaterialLibrary.find('V1712ZXQNOTFOUND').length, 0);

console.log(V.tag + ' 联网搜索脚本、版本清单、默认泵速与无口令门禁校验通过。');
