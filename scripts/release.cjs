#!/usr/bin/env node
// 发版单一入口：以 version.json 为准同步全部版本触点，再重生成离线包与清单。
'use strict';
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');

function args(argv) {
  const a = { date: new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), time: '12:00', dry: false };
  a.version = argv[0];
  for (let i = 1; i < argv.length; i++) {
    const k = argv[i], v = argv[++i];
    if (k === '--title') a.title = v;
    else if (k === '--summary') a.summary = v;
    else if (k === '--date') a.date = v;
    else if (k === '--time') a.time = v;
    else if (k === '--changelog-file') a.changelogFile = v;
    else if (k === '--dry-run') { a.dry = true; i--; }
    else throw new Error('未知参数：' + k);
  }
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(a.version || '');
  assert.ok(m, '用法：node scripts/release.cjs <x.y.z> --title "标题" --summary "摘要" [--date YYYY-MM-DD] [--time HH:MM] [--changelog-file F] [--dry-run]');
  assert.ok(a.title && a.summary, '必须提供 --title 与 --summary');
  assert.match(a.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(a.time, /^\d{2}:\d{2}$/);
  return a;
}

const a = args(process.argv.slice(2));
const cur = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const [major, minor, patch] = a.version.split('.').map(Number);
const code = major * 10000 + minor * 100 + patch;
const webVersion = a.date.replace(/-/g, '.') + '-public-' + a.version;
const cacheKey = a.version.replace(/\./g, '');
const oldKey = cur.versionName.replace(/\./g, '');
const oldVer = cur.versionName;
const oldWeb = cur.webVersion;
const dateCn = a.date.replace(/-/g, '.');
const releaseDate = a.date + ' ' + a.time + ' UTC+8';
const note = '公开版 V' + a.version + ' · ' + a.title;

const plan = [], cache = new Map();
const edit = (rel, fn) => {
  const p = path.join(root, rel);
  const before = cache.has(rel) ? cache.get(rel) : fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  const after = fn(before);
  cache.set(rel, after);
  if (!plan.some(x => x.rel === rel)) plan.push({ rel, p });
};
const replaceSection = (src, marker, title, summary) => {
  const re = new RegExp('(^' + marker + ')[^\\n]*\\n\\n[^\\n]*', 'm');
  assert.ok(re.test(src), '未找到发布段落：' + marker);
  return src.replace(re, (_, head) => head + ' ' + title + '\n\n' + summary);
};

edit('version.json', s => {
  const r = JSON.parse(s);
  r.webVersion = webVersion;
  r.versionName = a.version;
  r.buildDate = a.date;
  r.androidVersionCode = code;
  r.androidVersionName = a.version;
  r.releaseDate = releaseDate;
  if (a.changelogFile) r.changelog = fs.readFileSync(a.changelogFile, 'utf8').split('\n').map(x => x.trim()).filter(Boolean);
  return JSON.stringify(r, null, 2) + '\n';
});
edit('assets/version.min.js', s => s
  .replace("v:'" + oldWeb + "'", "v:'" + webVersion + "'")
  .replace("date:'" + cur.buildDate + "'", "date:'" + a.date + "'")
  .replace(/note:'[^']*'/, "note:'" + note + "'"));
edit('index.html', s => s.replace('id="appMode">V' + oldVer + ' · 公开版', 'id="appMode">V' + a.version + ' · 公开版'));
for (const rel of ['index.html', 'integrated.html', 'assets/field-tools.js', 'assets/twin/twin3d.js']) {
  edit(rel, s => s.replace(new RegExp('([?&]v=)' + oldKey + '\\b', 'g'), '$1' + cacheKey));
}
for (const rel of ['README.md', 'docs/CHANGELOG.md']) {
  edit(rel, s => replaceSection(s, '## \\d{4}\\.\\d{2}\\.\\d{2} V' + oldVer, dateCn + ' V' + a.version + ' ' + a.title, a.summary));
}

console.log('发版计划：' + oldVer + ' → ' + a.version + '（code ' + code + '，缓存键 ' + cacheKey + '，' + releaseDate + '）');
for (const x of plan) console.log('  ' + x.rel);
if (a.dry) process.exit(0);

for (const x of plan) fs.writeFileSync(x.p, cache.get(x.rel).replace(/\r\n/g, '\n'), 'utf8');
cp.execFileSync(process.execPath, [path.join(root, 'tests/pack.cjs'), '--write'], { cwd: root, stdio: 'inherit' });
cp.execFileSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs')], { cwd: root, stdio: 'inherit' });
for (const t of ['tests/version-guard.cjs', 'tests/readme-sync.cjs', 'tests/cache-bust.cjs', 'tests/pack.cjs']) {
  cp.execFileSync(process.execPath, [path.join(root, t)], { cwd: root, stdio: 'inherit' });
}
cp.execFileSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs'), '--check'], { cwd: root, stdio: 'inherit' });
console.log('发版同步完成。人工确认：version.json 的 changelog 与 README / docs/CHANGELOG.md 首条摘要。');
