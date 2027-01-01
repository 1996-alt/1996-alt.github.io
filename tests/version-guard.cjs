'use strict';
// 版本单一源守卫：tests/ 下不得再手写当前版本字面量，必须从 version-source 派生。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const V = require('./version-source.cjs');
const esc = V.esc;
const banned = [
  ['webVersion', V.web], ['versionName', V.name], ['tag', V.tag],
  ['androidVersionCode', String(V.code)], ['minNativeVersionCode', String(V.minCode)],
  ['releaseDate', V.date], ['cacheKey', V.cacheKey]
].map(([name, value]) => [name, new RegExp('(?<![\\w$])' + esc(value).replace(/ /g, '\\s+') + '(?![\\w$])')]);

for (const f of fs.readdirSync(__dirname).filter(x => x.endsWith('.cjs') && x !== 'version-source.cjs' && x !== 'version-guard.cjs')) {
  const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
  for (const [name, re] of banned) {
    assert.ok(!re.test(src), f + ' 仍硬编码当前版本 ' + name + '，应改用 version-source');
  }
}
console.log('版本单一源守卫通过：tests/ 无当前版本字面量，均从 version.json 派生。');
