'use strict';
// 文档同步守卫：README 只保留最新版摘要，历史版本在 docs/CHANGELOG.md，且首条与 version.json 一致。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const V = require('./version-source.cjs');
const root = path.join(__dirname, '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const changelog = fs.readFileSync(path.join(root, 'docs/CHANGELOG.md'), 'utf8');

const verHead = re => [...re].filter(l => /^## \d{4}\.\d{2}\.\d{2} V/.test(l));
const rVers = verHead(readme.split('\n'));
const cVers = verHead(changelog.split('\n'));
assert.equal(rVers.length, 1, 'README 应只保留最新一版发布说明');
assert.ok(rVers[0].includes(V.tag), 'README 最新版本号与 version.json 不一致：' + rVers[0]);
assert.ok(cVers.length >= 40, '变更日志历史条目丢失');
assert.ok(cVers[0].includes(V.tag), 'CHANGELOG 首条与 version.json 不一致：' + cVers[0]);
assert.ok(readme.includes('[变更日志](docs/CHANGELOG.md)'), 'README 缺少变更日志链接');
assert.ok(changelog.includes('[返回 README](../README.md)'), 'CHANGELOG 缺少返回链接');
for (const t of ['水性涂布和材料对比', '本地运行', '热物性及计算依据']) {
  assert.ok(readme.includes('## ' + t), 'README 缺少使用说明段落：' + t);
}
console.log('README 与 docs/CHANGELOG.md 同步通过：README ' + readme.split('\n').length + ' 行，变更日志 ' + cVers.length + ' 个版本条目。');
