#!/usr/bin/env node
// Copy the public offline pack into the Android assets tree. Never commit the generated www/ copy.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const EXCLUDE = ['android-app/', 'tests/', 'docs/', '.github/', 'scripts/', 'node_modules/', '.git/'];
const ALLOWED = /^(?:(?:assets|twin|charts)\/[a-z0-9.\/-]+\.(?:js|css|html|png|svg|webmanifest)|(?:integrated|index)\.html|app\.webmanifest|manifest\.webmanifest)$/;
const SCHEMA_VERSION = 1;
// 版本清单以 version.json 为唯一源，避免发版时两处手改漂移。
const RELEASE = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const WEB_VERSION = RELEASE.webVersion;
const VERSION_CODE = RELEASE.androidVersionCode;
const MIN_NATIVE_VERSION_CODE = RELEASE.minNativeVersionCode;
const RELEASE_DATE = RELEASE.releaseDate;
const BASE_URL = 'https://1996-alt.github.io/';
const APK_URL = 'https://github.com/1996-alt/1996-alt.github.io/actions/workflows/android-build.yml';
const CHANGELOG = [
  '缺陷宝典 32 大类补齐公开文献与 ASTM / ISO 测试标准出处，界面以安全 DOM 展示可新开页的参考链接。',
  '按现行公开 TDS / SDS / 产品页，补全高频树脂与固化剂仍缺且可核实的密度、黏度区间，冲突或缺项继续留空。',
  '新增 12 条有公开来源的压敏胶、有机硅离型、UV 树脂和碳酸钙填料牌号，填料严格区分松装 / 振实密度与颗粒真密度。',
  '知识库偏薄的同行口径、锂电极片、术语换算、安全环保四类合计新增 16 条带公开出处的现场速查。',
  '已安装 V17.7.0 APK 的用户可在 APP 内热更新到本版。原有 72 项计算器默认结果、既有材料 id 和前 40 种溶剂顺序保持不变。'
];

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : '';
}

function hash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function fileBytes(rel) {
  return fs.readFileSync(path.join(root, rel));
}

function readPack() {
  const src = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const files = JSON.parse(src.match(/const FILES=(\{[\s\S]+?\n\});/)[1]);
  const release = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  return { files, release };
}

function excluded(rel) {
  return EXCLUDE.some(prefix => rel === prefix.slice(0, -1) || rel.startsWith(prefix));
}

function collect() {
  const { files, release } = readPack();
  const list = Object.keys(files).sort();
  assert.ok(list.includes('index.html'), 'offline pack must include index.html');
  for (const rel of list) {
    assert.equal(excluded(rel), false, rel + ' is excluded from the Android pack');
    assert.match(rel, ALLOWED);
    assert.equal(rel.includes('..'), false);
    assert.ok(fs.existsSync(path.join(root, rel)), rel + ' missing');
  }
  for (const extra of ['sw.js']) {
    if (!list.includes(extra) && fs.existsSync(path.join(root, extra))) list.push(extra);
  }
  list.sort();
  assert.equal(list.includes('app-update-manifest.json'), false);
  return { list, release, expected: Object.keys(files).length };
}

function rimraf(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

function buildManifest(list, release) {
  assert.equal(release.webVersion, WEB_VERSION);
  assert.equal(release.androidVersionCode, VERSION_CODE);
  const files = list.map(rel => {
    const data = fileBytes(rel);
    return { path: rel, sha256: hash(data), size: data.length };
  });
  files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const totalBytes = files.reduce((sum, item) => sum + item.size, 0);
  return {
    schemaVersion: SCHEMA_VERSION,
    webVersion: WEB_VERSION,
    versionCode: VERSION_CODE,
    minNativeVersionCode: MIN_NATIVE_VERSION_CODE,
    releaseDate: RELEASE_DATE,
    baseUrl: BASE_URL,
    apkUrl: APK_URL,
    changelog: CHANGELOG.slice(),
    fileCount: files.length,
    totalBytes,
    files
  };
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function copyInto(destRoot, list, manifest) {
  const www = path.join(destRoot, 'www');
  rimraf(www);
  fs.mkdirSync(www, { recursive: true });
  const byPath = Object.fromEntries(manifest.files.map(item => [item.path, item]));
  for (const rel of list) {
    const from = path.join(root, rel);
    const to = path.join(www, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    const copied = fs.readFileSync(to);
    assert.equal(hash(copied), byPath[rel].sha256, rel + ' copy mismatch');
    assert.equal(copied.length, byPath[rel].size, rel + ' size mismatch');
  }
  const manifestPath = path.join(destRoot, 'www-manifest.json');
  writeJson(manifestPath, manifest);
  return { www, manifestPath, manifest };
}

function verify(destRoot, list, expected, manifest) {
  const www = path.join(destRoot, 'www');
  const manifestPath = path.join(destRoot, 'www-manifest.json');
  assert.ok(fs.existsSync(path.join(www, 'index.html')), 'www/index.html missing');
  const written = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(written.schemaVersion, SCHEMA_VERSION);
  assert.equal(written.webVersion, WEB_VERSION);
  assert.equal(written.versionCode, VERSION_CODE);
  assert.equal(written.minNativeVersionCode, MIN_NATIVE_VERSION_CODE);
  assert.equal(written.releaseDate, RELEASE_DATE);
  assert.equal(written.baseUrl, BASE_URL);
  assert.equal(written.fileCount, list.length);
  assert.equal(written.files.length, list.length);
  assert.ok(written.fileCount >= expected);
  assert.equal(written.totalBytes, manifest.totalBytes);
  const paths = written.files.map(item => item.path);
  assert.deepEqual(paths, [...paths].sort());
  assert.equal(paths.includes('app-update-manifest.json'), false);
  for (const rel of list) {
    assert.equal(excluded(rel), false, rel);
    assert.ok(!rel.startsWith('tests/'));
    assert.ok(!rel.startsWith('android-app/'));
    assert.ok(!rel.startsWith('docs/'));
    assert.ok(!rel.startsWith('.github/'));
    assert.ok(!rel.startsWith('scripts/'));
    assert.ok(fs.existsSync(path.join(www, rel)), 'missing copied file ' + rel);
    const item = written.files.find(entry => entry.path === rel);
    assert.ok(item, rel);
    const data = fileBytes(rel);
    assert.equal(item.sha256, hash(data));
    assert.equal(item.size, data.length);
  }
  const walk = dir => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(www, full).replace(/\\/g, '/');
      if (fs.statSync(full).isDirectory()) walk(full);
      else {
        assert.equal(excluded(rel), false, 'copied excluded path ' + rel);
        assert.ok(!rel.startsWith('tests/'));
        assert.ok(!rel.includes('android-app'));
      }
    }
  };
  walk(www);
  return written;
}

function main() {
  const check = process.argv.includes('--check');
  const outFlag = argValue('--out');
  const { list, release, expected } = collect();
  const destRoot = outFlag
    ? path.resolve(outFlag)
    : check
      ? fs.mkdtempSync(path.join(os.tmpdir(), 'coating-android-www-'))
      : path.join(root, 'android-app/app/src/main/assets');
  fs.mkdirSync(destRoot, { recursive: true });
  const manifest = buildManifest(list, release);
  const { manifestPath } = copyInto(destRoot, list, manifest);
  verify(destRoot, list, expected, manifest);
  const updateManifestPath = outFlag || check
    ? path.join(destRoot, 'app-update-manifest.json')
    : path.join(root, 'app-update-manifest.json');
  writeJson(updateManifestPath, manifest);
  if (!outFlag && !check) {
    const committed = JSON.parse(fs.readFileSync(updateManifestPath, 'utf8'));
    assert.deepEqual(committed, manifest);
  }
  if (check && !outFlag) {
    const committedPath = path.join(root, 'app-update-manifest.json');
    assert.ok(fs.existsSync(committedPath), 'app-update-manifest.json missing; run node scripts/sync-android-assets.cjs');
    const committed = JSON.parse(fs.readFileSync(committedPath, 'utf8'));
    assert.deepEqual(committed, manifest);
  }
  const summary = {
    mode: check ? 'check' : 'sync',
    dest: destRoot,
    fileCount: manifest.fileCount,
    totalBytes: manifest.totalBytes,
    webVersion: manifest.webVersion,
    manifest: manifestPath,
    updateManifest: updateManifestPath
  };
  console.log(JSON.stringify(summary));
  if (check && !outFlag) rimraf(destRoot);
}

main();
