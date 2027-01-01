'use strict';
// 缓存参数治理回归：本地静态资源只允许使用与 version.json 对应的单一 ?v= 版本键。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const expected = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).versionName.replace(/\./g, '');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const files = [...walk(root).filter(p => /\.(?:html|js|css)$/.test(p) && !p.includes(path.sep + '.git' + path.sep)
  && !p.includes(path.sep + 'node_modules' + path.sep) && !p.includes(path.sep + 'android-app' + path.sep)
  && !p.includes(path.sep + 'tests' + path.sep))];
// 匹配引号内的本地资源 URL（排除 http(s):// 外链）；只覆盖静态资源引用。
const re = /["']((?!(?:https?:)?\/\/)(?:assets|twin|charts|integrated|index)[^"']*)[?&]v=([A-Za-z0-9]+)/g;
const values = new Set();
let count = 0;
for (const p of files) {
  const rel = path.relative(root, p).replace(/\\/g, '/');
  for (const m of fs.readFileSync(p, 'utf8').matchAll(re)) {
    // 跳过文档里的外站 PDF 网址被截断写入的情况（本地资源路径不含协议）
    assert.ok(!m[1].includes('://'), '误匹配外链：' + rel + ' ' + m[1]);
    values.add(m[2]);
    count++;
  }
}
assert.ok(count > 0, '未扫描到任何版本参数');
assert.deepEqual([...values], [expected], '本地资源缓存参数不统一：' + [...values].join(', ') + '，应为 ' + expected);
console.log('本地资源缓存参数 ' + count + ' 处统一为 ?v=' + expected + '。');
