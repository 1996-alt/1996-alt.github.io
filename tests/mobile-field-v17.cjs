'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const V = require('./version-source.cjs');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

const field = read('assets/mobile-field.js');
assert.match(field, /FieldUndo/);
assert.match(field, /FieldDraft/);
assert.match(field, /w\.FieldUndo = FieldUndo/);
assert.match(field, /w\.FieldDraft = FieldDraft/);
assert.match(field, /已执行操作/);
assert.match(field, /发现上次未保存草稿/);
assert.match(field, /新建任务\/试制/);
assert.match(field, /扫料查材/);
assert.match(field, /Excel 批量导入/);

const native = read('assets/coating-native.js');
for (const name of ['readAttachment', 'writeAttachment', 'deleteAttachment', 'listAttachments', 'quota',
  'pickImage', 'exportFile', 'shareFile', 'importFile', 'handleBack', 'onBack', 'checkAppUpdate']) {
  assert.match(native, new RegExp(name));
}

const required = [
  'android-app/settings.gradle.kts',
  'android-app/build.gradle.kts',
  'android-app/gradle.properties',
  'android-app/.gitignore',
  'android-app/app/build.gradle.kts',
  'android-app/app/src/main/AndroidManifest.xml',
  'android-app/app/src/main/java/io/github/coating/MainActivity.kt',
  'android-app/app/src/main/res/xml/file_paths.xml',
  'android-app/app/proguard-rules.pro',
  'android-app/RELEASE_SIGNING.md',
  'android-app/BRIDGE_SPEC.md',
  'android-app/DEVICE_QA_AND_DISTRIBUTION.md'
];
for (const file of required) assert.ok(fs.existsSync(path.join(root, file)), file);

const gradle = read('android-app/app/build.gradle.kts');
assert.match(gradle, /compileSdk = 36/);
assert.match(gradle, /targetSdk = 36/);
assert.match(gradle, /minSdk = 26/);
assert.match(gradle, new RegExp('versionCode = ' + V.minCode));
assert.match(gradle, /versionName = "17.7.0"/);
assert.match(gradle, /COATING_STORE_PASSWORD/);
assert.doesNotMatch(gradle, /storePassword = "[^"]+"/);

const manifest = read('android-app/app/src/main/AndroidManifest.xml');
assert.match(manifest, /enableOnBackInvokedCallback="true"/);
assert.match(manifest, /FileProvider/);
assert.match(manifest, /hardwareAccelerated="true"/);

const ignore = read('android-app/.gitignore');
assert.match(ignore, /\*\.jks/);
assert.match(ignore, /\*\.keystore/);
assert.match(ignore, /keystore\.properties/);

const main = read('android-app/app/src/main/java/io/github/coating/MainActivity.kt');
assert.match(main, /CoatingAndroidBridge/);
assert.match(main, /onShowFileChooser/);
assert.match(main, /OnBackPressedCallback/);
assert.match(main, /version\.json/);
assert.match(main, /WebViewAssetLoader/);

const sw = read('sw.js');
assert.match(sw, /assets\/mobile-field\.js/);
assert.match(sw, /assets\/mobile-field\.css/);
assert.doesNotMatch(sw, /android-app/);

const html = read('index.html');
assert.match(html, /assets\/mobile-field\.js/);
assert.match(html, /assets\/mobile-field\.css/);

console.log('mobile-field-v17: undo/draft hooks, native bridge contract and Android API 36 skeleton passed');
