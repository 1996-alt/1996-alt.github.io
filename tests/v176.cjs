'use strict';
const V = require('./version-source.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const w = require('./load-materials.cjs')();
const tools = Object.fromEntries(w.CALCS.map(c => [c.id, c]));
const defaults = id => Object.fromEntries(tools[id].fields.map(f => [f.k, f.def]));
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

assert.equal(w.CALCS.length, 72);
assert.equal(w.MaterialLibrary.rows.length, 805);
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r => r.k === '泵转速 n').v, '111.1');

const gradle = read('android-app/app/build.gradle.kts');
assert.match(gradle, /compileSdk = 36/);
assert.match(gradle, /targetSdk = 36/);
assert.match(gradle, new RegExp('versionCode = ' + V.minCode));
assert.match(gradle, /versionName = "17.7.0"/);
assert.match(read('android-app/build.gradle.kts'), /8\.7\.3/);
assert.match(read('android-app/build.gradle.kts'), /2\.0\.21/);
assert.match(read('.github/workflows/android-build.yml'), /gradle-version: "8.9"/);
assert.match(read('.github/workflows/android-build.yml'), new RegExp('versionCode: ' + V.minCode));

const required = [
  'android-app/app/src/main/res/drawable/ic_launcher_background.xml',
  'android-app/app/src/main/res/drawable/ic_launcher_foreground.xml',
  'android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
  'android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
  'android-app/app/src/main/res/values/strings.xml',
  'android-app/app/src/main/res/values/colors.xml',
  'android-app/app/src/main/res/values/themes.xml',
  'android-app/app/src/main/res/values-night/themes.xml',
  'android-app/app/src/main/res/xml/file_paths.xml'
];
for (const file of required) assert.ok(fs.existsSync(path.join(root, file)), file);

const xmlCheck = spawnSync('python3', ['-c', `
import pathlib, sys, xml.etree.ElementTree as ET
root = pathlib.Path(sys.argv[1])
files = [
  "android-app/app/src/main/AndroidManifest.xml",
  "android-app/app/src/main/res/drawable/ic_launcher_background.xml",
  "android-app/app/src/main/res/drawable/ic_launcher_foreground.xml",
  "android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
  "android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",
  "android-app/app/src/main/res/values/strings.xml",
  "android-app/app/src/main/res/values/colors.xml",
  "android-app/app/src/main/res/values/themes.xml",
  "android-app/app/src/main/res/values-night/themes.xml",
  "android-app/app/src/main/res/xml/file_paths.xml",
]
for rel in files:
    ET.parse(root / rel)
manifest = ET.parse(root / "android-app/app/src/main/AndroidManifest.xml")
refs = []
for el in manifest.iter():
    for value in el.attrib.values():
        if value.startswith("@") and not value.startswith("@android:"):
            refs.append(value)
need = {
    "@mipmap/ic_launcher": "android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "@mipmap/ic_launcher_round": "android-app/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml",
    "@string/app_name": "android-app/app/src/main/res/values/strings.xml",
    "@style/Theme.Coating": "android-app/app/src/main/res/values/themes.xml",
    "@xml/file_paths": "android-app/app/src/main/res/xml/file_paths.xml",
}
for ref in refs:
    if ref not in need:
        raise SystemExit("unmapped manifest ref " + ref)
    if not (root / need[ref]).exists():
        raise SystemExit("missing " + ref)
print("xml-ok", len(refs))
`, root], { encoding: 'utf8' });
assert.equal(xmlCheck.status, 0, xmlCheck.stderr || xmlCheck.stdout);

const themes = read('android-app/app/src/main/res/values/themes.xml');
const night = read('android-app/app/src/main/res/values-night/themes.xml');
assert.match(themes, /Theme\.AppCompat\.DayNight\.NoActionBar/);
assert.match(night, /Theme\.AppCompat\.DayNight\.NoActionBar/);
assert.match(read('android-app/app/src/main/AndroidManifest.xml'), /@mipmap\/ic_launcher/);

const main = read('android-app/app/src/main/java/io/github/coating/MainActivity.kt');
for (const name of ['WebViewAssetLoader', 'OnBackPressedCallback', 'AppCompatActivity', 'FileProvider', 'JavascriptInterface']) {
  assert.match(main, new RegExp(name));
}
assert.match(main, new RegExp('CODE = ' + V.minCode));
assert.match(main, /fun getRuntimeInfo/);
assert.match(main, /fun checkUpdateUrl/);
assert.match(main, /fun handleBackGesture/);

const runtime = read('assets/app-runtime.js');
assert.match(runtime, /导入恢复全量备份（JSON）/);
assert.match(runtime, /安全合并/);
assert.match(runtime, /覆盖还原/);
assert.match(runtime, /真机五项验收清单/);
assert.match(runtime, /一键复制真机验收报告/);

const store = { data: {} };
const sandbox = {
  window: {},
  document: {
    readyState: 'complete',
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
    createElement() { return { style: {}, append() {}, setAttribute() {} }; },
    body: { dataset: {} }
  },
  localStorage: {
    getItem(k) { return store.data[k] ?? null; },
    setItem(k, v) { store.data[k] = String(v); },
    removeItem(k) { delete store.data[k]; },
    key(i) { return Object.keys(store.data)[i] ?? null; },
    get length() { return Object.keys(store.data).length; }
  },
  navigator: {},
  matchMedia() { return { matches: false }; },
  location: { href: 'https://example.org/' },
  URL,
  setTimeout,
  console,
  addEventListener() {}
};
sandbox.window = sandbox;
sandbox.APP_VERSION = { v: V.web };
vm.runInNewContext(runtime, sandbox);
assert.throws(() => sandbox.AppRuntime.parseBackup('{'), /JSON/);
assert.throws(() => sandbox.AppRuntime.parseBackup('{"app":"other"}'), /全量工程备份/);
const good = sandbox.AppRuntime.parseBackup(JSON.stringify({
  app: 'coating-assistant-full-backup',
  version: V.web,
  exportedAt: '2026-12-31T00:00:00.000Z',
  localStorage: { wb_favs: 'pump' },
  projects: []
}));
const preview = sandbox.AppRuntime.previewBackup(good);
assert.equal(preview.localCount, 1);
assert.equal(preview.projectCount, 0);
assert.equal(preview.version, V.web);

const sw = read('sw.js');
assert.doesNotMatch(sw, /android-app/);
assert.doesNotMatch(sw, /\.github/);
assert.doesNotMatch(sw, /scripts\//);
assert.ok(read('assets/version.min.js').includes(V.web));
assert.ok(read('index.html').includes(V.tag));

console.log('V17.7.0 安卓资源引用、备份校验与默认结果校验通过。');
