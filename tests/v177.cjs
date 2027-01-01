'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const hash = buf => crypto.createHash('sha256').update(buf).digest('hex');

assert.equal(w.CALCS.length, 72);
assert.equal(w.MaterialLibrary.rows.length, 805);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');
const slotDefaults = Object.fromEntries(tools.slotwetpump.fields.map(f => [f.k, f.def]));
assert.equal(tools.slotwetpump.calc(slotDefaults).rows.find(r => r.k === '所需泵速 n_req').v, '75.00');

assert.ok(read('index.html').includes(V.tag));
assert.ok(read('assets/version.min.js').includes(V.web));
assert.match(read('android-app/app/build.gradle.kts'), new RegExp('versionCode = ' + V.minCode));
assert.match(read('android-app/app/build.gradle.kts'), /versionName = "17.7.0"/);
assert.match(read('android-app/app/src/main/java/io/github/coating/MainActivity.kt'), new RegExp('CODE = ' + V.minCode));
assert.match(read('android-app/app/src/main/java/io/github/coating/MainActivity.kt'), /checkForUpdate/);
assert.match(read('android-app/app/src/main/java/io/github/coating/MainActivity.kt'), /downloadAndApplyUpdate/);
assert.match(read('android-app/app/src/main/java/io/github/coating/MainActivity.kt'), /rollbackOtaUpdate/);
assert.match(read('android-app/app/src/main/java/io/github/coating/MainActivity.kt'), /\/assets\/www\//);
assert.match(read('android-app/app/src/main/java/io/github/coating/OtaUpdateManager.kt'), /ota-www/);
assert.match(read('android-app/app/src/main/java/io/github/coating/OtaUpdateManager.kt'), /1996-alt.github.io/);
assert.match(read('android-app/BRIDGE_SPEC.md'), /getAppVersionInfo/);
assert.match(read('android-app/BRIDGE_SPEC.md'), /__onCoatingUpdateEvent/);
assert.match(read('assets/mobile-field.js'), /版本与在线更新/);
assert.match(read('assets/mobile-field.js'), /发现新版本/);
assert.match(read('assets/mobile-field.js'), /一键下载并应用更新/);
assert.match(read('assets/mobile-field.js'), /回退到内置版本/);
assert.match(read('sw.js'), /app-update-manifest\.json/);

const first = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs')], { encoding: 'utf8' });
assert.equal(first.status, 0, first.stderr || first.stdout);
const manifestA = read('app-update-manifest.json');
const second = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs')], { encoding: 'utf8' });
assert.equal(second.status, 0, second.stderr || second.stdout);
assert.equal(read('app-update-manifest.json'), manifestA);
const check = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs'), '--check'], { encoding: 'utf8' });
assert.equal(check.status, 0, check.stderr || check.stdout);

const update = JSON.parse(read('app-update-manifest.json'));
const bundled = JSON.parse(read('android-app/app/src/main/assets/www-manifest.json'));
assert.deepEqual(update, bundled);
assert.equal(update.schemaVersion, 1);
assert.equal(update.webVersion, V.web);
assert.equal(update.versionCode, V.code);
assert.equal(update.minNativeVersionCode, V.minCode);
assert.equal(update.releaseDate, V.date);
assert.equal(update.baseUrl, 'https://1996-alt.github.io/');
assert.equal(update.apkUrl, 'https://github.com/1996-alt/1996-alt.github.io/actions/workflows/android-build.yml');
assert.ok(Array.isArray(update.changelog) && update.changelog.length >= 4);
assert.equal(update.fileCount, update.files.length);
assert.equal(update.files.some(item => item.path === 'app-update-manifest.json'), false);
const paths = update.files.map(item => item.path);
assert.deepEqual(paths, [...paths].sort());
let total = 0;
for (const item of update.files) {
  const data = fs.readFileSync(path.join(root, item.path));
  assert.equal(item.sha256, hash(data), item.path);
  assert.equal(item.size, data.length, item.path);
  const copied = fs.readFileSync(path.join(root, 'android-app/app/src/main/assets/www', item.path));
  assert.equal(hash(copied), item.sha256, item.path + ' www copy');
  total += item.size;
}
assert.equal(update.totalBytes, total);

const scan = spawnSync('python3', ['-c', `
import os, re, sys
root = sys.argv[1]
parts = [
  "11"+"45", "FC"+"T-", "RQ"+"083", "SF"+"T", "TT"+"FT",
  "\\u4e5d\\u9f99", "\\u7b2c\\u4e00\\u8f66\\u95f4", "\\u7b2c\\u4e8c\\u8f66\\u95f4",
  "10"+"#\\u7ebf", "10\\s*\\u7ebf", "\\u6761\\u4ef6\\u4e66", "SO"+"P-20",
  "\\u5185\\u90e8\\u6587\\u4ef6", "\\u5728\\u7ebf\\u5168\\u91cf\\u7248", "33\\s*\\u9879"
]
pat = re.compile("|".join(parts))
hits = []
skip = {".git"}
for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = [d for d in dirnames if d not in skip and d != "node_modules"]
    for name in filenames:
        full = os.path.join(dirpath, name)
        rel = os.path.relpath(full, root).replace(os.sep, "/")
        if rel.startswith("android-app/app/src/main/assets/www/"):
            continue
        try:
            text = open(full, "r", encoding="utf-8").read()
        except Exception:
            continue
        for m in pat.finditer(text):
            hits.append(rel + ":" + m.group(0))
print("\\n".join(hits))
print("HITS", len(hits))
`, root], { encoding: 'utf8' });
assert.equal(scan.status, 0, scan.stderr || scan.stdout);
const hitLines = scan.stdout.trim().split('\n').filter(line => line && !line.startsWith('HITS '));
const allowed = hitLines.every(line => line.startsWith('assets/zxing-0.21.3.min.js:') || line.startsWith('assets/uv-materials.js:'));
assert.equal(allowed, true, scan.stdout);
const changed = [
  'app-update-manifest.json',
  'assets/mobile-field.js',
  'assets/mobile-field.css',
  'android-app/app/src/main/java/io/github/coating/OtaUpdateManager.kt',
  'android-app/app/src/main/java/io/github/coating/MainActivity.kt',
  'scripts/sync-android-assets.cjs'
];
for (const file of changed) {
  assert.equal(hitLines.some(line => line.startsWith(file + ':')), false, file);
}

const main = read('android-app/app/src/main/java/io/github/coating/MainActivity.kt');
const ota = read('android-app/app/src/main/java/io/github/coating/OtaUpdateManager.kt');
for (const token of ['HttpURLConnection', 'MessageDigest', 'JSONObject', 'Executors', 'filesDir', 'SHA-256', 'canonicalFile']) {
  assert.match(ota + main, new RegExp(token.replace('-', '\\-')));
}
assert.doesNotMatch(ota, /okhttp|retrofit|fuel/i);
assert.match(main, /clearCache\(true\)/);
assert.match(main, /webView.reload\(\)/);

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'coating-v177-'));
const isolated = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs'), '--out', out], { encoding: 'utf8' });
assert.equal(isolated.status, 0, isolated.stderr || isolated.stdout);
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'app-update-manifest.json'), 'utf8')), update);
fs.rmSync(out, { recursive: true, force: true });

console.log(JSON.stringify({
  fileCount: update.fileCount,
  totalBytes: update.totalBytes,
  webVersion: update.webVersion
}));
console.log('V17.7.0 热更新清单、SHA-256、幂等同步、默认结果与零脱敏命中校验通过。');
