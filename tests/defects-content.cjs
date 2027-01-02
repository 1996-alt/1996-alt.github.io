'use strict';
// 缺陷宝典结构回归：锁定分类/子类/原因规模、根因计数口径与跳转索引有效性。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'assets/defects.min.js'), 'utf8'), { window: win });
const D = win.DEFECTS;

assert.equal(D.meta.cats, 32);
assert.equal(D.meta.subs, 67);
assert.equal(D.meta.causes, 308);
assert.equal(D.meta.fixes, 308);
assert.equal(D.cats.length, D.meta.cats);

const TOOLS = new Set();
const ROOTS = new Set(D.roots.map(r => r.name));
assert.equal(ROOTS.size, D.roots.length, '根因名称重复');
const catIds = new Set(), subIds = new Set();
const causes = new Set();
let totalSubs = 0, totalCauses = 0;
for (const c of D.cats) {
  assert.ok(!catIds.has(c.id), '分类 id 重复：' + c.id);
  catIds.add(c.id);
  assert.ok(c.name && c.brief && c.quick, '分类字段缺失：' + c.name);
  assert.ok(Array.isArray(c.refs) && c.refs.length >= 2, '缺少公开参考出处：' + c.name);
  for (const ref of c.refs) {
    assert.ok(ref && ref.label && /^https:\/\//.test(ref.url), '参考出处无效：' + c.name);
  }
  for (const s of c.subs) {
    assert.ok(!subIds.has(s.id), '子类 id 重复：' + s.id);
    subIds.add(s.id);
    assert.ok(Array.isArray(s.d) && s.d.length >= 1, '缺陷现象不足：' + s.n);
    assert.ok(Array.isArray(s.p) && s.p.length > 0, '无原因与处置：' + s.n);
    assert.ok(Array.isArray(s.rt) && s.rt.length > 0, '无根因归类：' + s.n);
    for (const t of s.tools || []) TOOLS.add(t);
    for (const r of s.rt) assert.ok(ROOTS.has(r), '未知根因归类：' + s.n + ' → ' + r);
    for (const [cause, fix] of s.p) {
      assert.ok(cause && fix, '原因或处置为空：' + s.n);
      assert.ok(!causes.has(c.name + '|' + s.n + '|' + cause), '原因重复：' + c.name + ' › ' + s.n + ' › ' + cause);
      causes.add(c.name + '|' + s.n + '|' + cause);
      totalCauses++;
    }
    totalSubs++;
  }
}
assert.equal(totalSubs, D.meta.subs);
assert.equal(totalCauses, D.meta.causes);
assert.equal(D.roots.reduce((n, r) => n + r.n, 0), totalCauses, '根因计数合计与原因总数不一致');

// hit 是页面的快捷跳转索引（三元组必须真实存在，条数不得超过根因计数）
for (const r of D.roots) {
  assert.ok(r.n >= 0 && Array.isArray(r.hit), '根因字段缺失：' + r.name);
  assert.ok(r.hit.length <= r.n, '根因索引超出计数：' + r.name);
  for (const h of r.hit) assert.ok(causes.has(h.join('|')), '无效的跳转索引：' + r.name + ' → ' + h.join('|'));
}
for (const cat of ['附着力不良', '起皱', '白化', '残溶与异味', '端面不齐', '分切毛刺']) {
  assert.ok(D.cats.some(c => c.name === cat), '缺少本轮新增缺陷大类：' + cat);
}
console.log('缺陷宝典 ' + D.meta.cats + ' 类 / ' + D.meta.subs + ' 子类 / ' + D.meta.causes + ' 条原因与根因索引校验通过。');
