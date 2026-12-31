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

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : '';
}

function hash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function fileBytes(rel) {
  const data = fs.readFileSync(path.join(root, rel));
  return rel.endsWith('.png') ? data : Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
}

function utc8Stamp(date = new Date()) {
  const shifted = new Date(date.getTime() + 8 * 3600 * 1000);
  return shifted.toISOString().replace('Z', '+08:00');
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
  return { list, release, expected: Object.keys(files).length };
}

function rimraf(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

function copyInto(destRoot, list, release) {
  const www = path.join(destRoot, 'www');
  rimraf(www);
  fs.mkdirSync(www, { recursive: true });
  const hashes = {};
  for (const rel of list) {
    const from = path.join(root, rel);
    const to = path.join(www, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    hashes[rel] = hash(fileBytes(rel));
    const copied = fs.readFileSync(to);
    const normalized = rel.endsWith('.png') ? copied : Buffer.from(copied.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    assert.equal(hash(normalized), hashes[rel], rel + ' copy mismatch');
  }
  const manifest = {
    webVersion: release.webVersion,
    versionName: release.versionName,
    androidVersionCode: release.androidVersionCode,
    androidVersionName: release.androidVersionName,
    syncedAt: utc8Stamp(),
    timezone: 'UTC+8',
    fileCount: list.length,
    files: hashes
  };
  const manifestPath = path.join(destRoot, 'www-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return { www, manifestPath, manifest };
}

function verify(destRoot, list, expected) {
  const www = path.join(destRoot, 'www');
  const manifestPath = path.join(destRoot, 'www-manifest.json');
  assert.ok(fs.existsSync(path.join(www, 'index.html')), 'www/index.html missing');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.timezone, 'UTC+8');
  assert.match(manifest.syncedAt, /\+08:00$/);
  assert.equal(manifest.fileCount, list.length);
  assert.equal(Object.keys(manifest.files).length, list.length);
  assert.ok(manifest.fileCount >= expected);
  for (const rel of list) {
    assert.equal(excluded(rel), false, rel);
    assert.ok(!rel.startsWith('tests/'));
    assert.ok(!rel.startsWith('android-app/'));
    assert.ok(!rel.startsWith('docs/'));
    assert.ok(!rel.startsWith('.github/'));
    assert.ok(!rel.startsWith('scripts/'));
    assert.ok(fs.existsSync(path.join(www, rel)), 'missing copied file ' + rel);
    assert.equal(manifest.files[rel], hash(fileBytes(rel)));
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
  return manifest;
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
  const { manifestPath, manifest } = copyInto(destRoot, list, release);
  verify(destRoot, list, expected);
  const summary = {
    mode: check ? 'check' : 'sync',
    dest: destRoot,
    fileCount: manifest.fileCount,
    webVersion: manifest.webVersion,
    manifest: manifestPath
  };
  console.log(JSON.stringify(summary));
  if (check && !outFlag) rimraf(destRoot);
}

main();
