'use strict';
// 资料库（内置知识库）结构回归：锁定字段口径与条目数量，避免后续补条目时漏字段、重标题或分类写错。
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const win = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'assets/knowledge.min.js'), 'utf8'), { window: win });
const { KB, KB_CATEGORIES } = win;

assert.ok(Array.isArray(KB) && Array.isArray(KB_CATEGORIES), 'KB/KB_CATEGORIES 未加载');
assert.equal(KB_CATEGORIES.length, 8);
assert.equal(KB.length, 121);

const titles = new Set();
const byCat = {};
for (const e of KB) {
  assert.ok(win.KB_CATEGORIES.includes(e.c) || e.c === '同行口径', '未知分类：' + e.c + ' ' + e.t);
  assert.ok(typeof e.t === 'string' && e.t.length >= 4 && !titles.has(e.t), '标题重复或过短：' + e.t);
  titles.add(e.t);
  assert.ok(Array.isArray(e.k) && e.k.length >= 3 && e.k.every(k => typeof k === 'string' && k.length), '关键词不足：' + e.t);
  assert.ok(typeof e.s === 'string' && e.s.length >= 15 && e.s.length <= 90, '摘要长度越界：' + e.t);
  assert.ok(typeof e.b === 'string' && e.b.length >= 80, '正文过短：' + e.t);
  assert.ok(typeof e.r === 'string' && e.r.length >= 2, '缺来源标注：' + e.t);
  byCat[e.c] = (byCat[e.c] || 0) + 1;
}
assert.equal(byCat['工艺方法'], 20);
assert.equal(byCat['材料涂料'], 17);
assert.equal(byCat['干燥排风'], 11);
assert.equal(byCat['张力卷绕'], 10);
assert.equal(byCat['质量缺陷'], 18);
assert.equal(byCat['安全环保'], 13);
assert.equal(byCat['锂电极片'], 12);
assert.equal(byCat['术语换算'], 12);
assert.equal(byCat['同行口径'], 8);
// 本轮补的重点条目要在库里
for (const t of [
  '狭缝模头的结构：腔体、垫片与模唇', '供料系统：泵、过滤与脱泡', '压敏胶（PSA）体系与增粘树脂',
  'UV 固化涂布与剂量控制', '爆筋与菊花纹', '常用测试标准与代号',
  '附着力不良与掉胶怎么判', '起皱与褶皱：按走向定来源', '白化、发白与雾化',
  '残溶超标与干燥不足', '端面不齐与望远镜卷', '分切毛刺与边部掉屑',
  '溶剂回收：冷凝与吸附', '废胶、废溶剂与含胶抹布处置', '黏度单位与测量条件',
  '表面张力与达因值单位', 'ppm、mg/m³ 与 vol% 浓度换算', '残溶检测与放行口径',
  '烘箱温度曲线的实测方法', '锂电浆料的固含、黏度与流变窗口', '极片压实密度与孔隙率',
  '增塑剂与软化油的迁移控制'
]) {
  assert.ok(titles.has(t), '缺少条目：' + t);
}
// 英文关键词可被检索命中（与 app.min.js 的检索口径一致：按关键词分词后子串匹配）
const hit = q => KB.filter(x => [x.t, (x.k || []).join(' '), x.c, x.s, x.b].join(' ').toLowerCase().includes(q.toLowerCase()));
for (const q of ['PSA', 'slot die', 'astm', 'oee', 'mfft']) assert.ok(hit(q).length > 0, '检索无结果：' + q);
console.log('内置资料 ' + KB.length + ' 条结构、分类与检索口径校验通过。');
