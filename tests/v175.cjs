'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

assert.equal(w.CALCS.length, 72);
assert.equal(w.MaterialLibrary.rows.length, 817);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');

const html = read('index.html');
assert.match(html, /viewport-fit=cover/);
assert.match(html, /assets\/app-runtime\.js/);
assert.match(html, /assets\/app-runtime\.css/);
assert.ok(html.includes(V.tag));
assert.ok(read('assets/version.min.js').includes(V.web));
assert.ok(read('assets/version.min.js').includes("note:'公开版 " + V.tag));

const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.theme_color, '#2563EB');
assert.deepEqual(manifest.shortcuts.map(s => s.name), ['计算工具', '材料库', '新建任务']);

const gradle = read('android-app/app/build.gradle.kts');
assert.match(gradle, /targetSdk = 36/);
assert.match(gradle, new RegExp('versionCode = ' + V.minCode));
assert.match(gradle, /versionName = "17.7.0"/);

const main = read('android-app/app/src/main/java/io/github/coating/MainActivity.kt');
assert.match(main, /WebViewAssetLoader/);
assert.match(main, /https:\/\/appassets\.androidplatform\.net\/assets\/www\/index\.html/);
assert.match(main, /fun getRuntimeInfo/);
assert.match(main, /fun checkUpdateUrl/);
assert.match(main, /fun handleBackGesture/);
assert.match(main, new RegExp('CODE = ' + V.minCode));

const spec = read('android-app/BRIDGE_SPEC.md');
assert.match(spec, /getRuntimeInfo/);
assert.match(spec, /checkUpdateUrl/);
assert.match(spec, /handleBackGesture/);

const ignore = read('android-app/.gitignore');
assert.match(ignore, /assets\/www/);

const workflow = read('.github/workflows/android-build.yml');
assert.match(workflow, /workflow_dispatch/);
assert.match(workflow, /build_type/);
assert.match(workflow, /assembleDebug/);
assert.match(workflow, /assembleRelease/);
assert.match(workflow, /bundleRelease/);
assert.match(workflow, /sync-android-assets\.cjs/);
assert.match(workflow, /COATING_STORE_PASSWORD/);
assert.doesNotMatch(workflow, /BEGIN (RSA |OPENSSH )?PRIVATE KEY/);
try {
  require('js-yaml');
} catch {}
const yamlOk = spawnSync('python3', ['-c', 'import yaml,sys; yaml.safe_load(open(sys.argv[1]))', path.join(root, '.github/workflows/android-build.yml')], { encoding: 'utf8' });
assert.equal(yamlOk.status, 0, yamlOk.stderr || yamlOk.stdout);

const sw = read('sw.js');
assert.match(sw, /assets\/app-runtime\.js/);
assert.match(sw, /assets\/app-runtime\.css/);
assert.doesNotMatch(sw, /android-app/);
assert.doesNotMatch(sw, /\.github/);
assert.doesNotMatch(sw, /scripts\//);

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'coating-v175-'));
const sync = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs'), '--out', out], { encoding: 'utf8' });
assert.equal(sync.status, 0, sync.stderr || sync.stdout);
const check = spawnSync(process.execPath, [path.join(root, 'scripts/sync-android-assets.cjs'), '--check'], { encoding: 'utf8' });
assert.equal(check.status, 0, check.stderr || check.stdout);
const packed = JSON.parse(sw.match(/const FILES=(\{[\s\S]+?\n\});/)[1]);
const manifestPath = path.join(out, 'www-manifest.json');
const wwwManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.equal(wwwManifest.webVersion, V.web);
assert.equal(wwwManifest.schemaVersion, 1);
assert.equal(wwwManifest.versionCode, V.code);
assert.equal(wwwManifest.minNativeVersionCode, V.minCode);
assert.equal(wwwManifest.releaseDate, V.date);
assert.ok(wwwManifest.fileCount >= Object.keys(packed).length);
assert.ok(fs.existsSync(path.join(out, 'www/index.html')));
assert.ok(!fs.existsSync(path.join(out, 'www/tests')));
assert.ok(!fs.existsSync(path.join(out, 'www/android-app')));
assert.ok(!fs.existsSync(path.join(out, 'www/scripts')));
assert.ok(!fs.existsSync(path.join(out, 'www/.github')));
const hashed = Object.fromEntries(wwwManifest.files.map(item => [item.path, item]));
for (const rel of Object.keys(packed)) {
  assert.ok(fs.existsSync(path.join(out, 'www', rel)), rel);
  assert.equal(typeof hashed[rel].sha256, 'string');
  assert.equal(hashed[rel].sha256.length, 64);
}
fs.rmSync(out, { recursive: true, force: true });

const runtime = read('assets/app-runtime.js');
assert.match(runtime, /APP 运行环境与存储自检/);
assert.match(runtime, /一键导出全量工程备份（JSON）/);
assert.match(runtime, /立即检查版本更新/);
assert.match(read('assets/coating-native.js'), /getRuntimeInfo/);

console.log('V17.7.0 同步脚本、云构建清单、清单快捷方式与默认结果校验通过。');
