// The list in sw.js is reviewed manually. Never include untracked files or local data automatically.
'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const src=fs.readFileSync('sw.js','utf8');
const hash=raw=>crypto.createHash('sha256').update(raw).digest('hex');
const files=JSON.parse(src.match(/const FILES=(\{[\s\S]+?\n\});/)[1]);
const release=JSON.parse(fs.readFileSync('version.json','utf8'));
assert(!('version.json' in files),'The update manifest must never be precached');
assert(!('app-update-manifest.json' in files),'The OTA update manifest must never be precached');
for(const path of ['access-gate.js','access-gate.css','app-updater.js','app-updater.css','coating-native.js','calc-xlsx.js','xlsx-lite.min.js','lineage-tracker.js','material-trace.js','cockpit-compare.css','mobile-field.js','mobile-field.css']){
  assert(files['assets/'+path],path+' missing from offline package');
}
assert(!Object.keys(files).some(path=>path.startsWith('android-app')),'android-app must stay out of the offline package');
assert(!Object.keys(files).some(path=>path.startsWith('.github')),'.github must stay out of the offline package');
assert(!Object.keys(files).some(path=>path.startsWith('scripts')),'scripts must stay out of the offline package');
for(const path of ['app-runtime.js','app-runtime.css']){
  assert(files['assets/'+path],path+' missing from offline package');
}
const version=fs.readFileSync('assets/version.min.js','utf8');
assert(version.includes(release.webVersion)&&version.includes(release.buildDate));
assert(release.webVersion.endsWith('-public-'+release.versionName));
assert(Array.isArray(release.changelog)&&release.changelog.length);
assert.equal(typeof release.forceUpdate,'boolean');
assert.equal(typeof release.minSupportedVersion,'string');
assert(Number.isSafeInteger(release.androidVersionCode)&&release.androidVersionCode>=0);
assert.equal(typeof release.androidVersionName,'string');
if(release.apkUrl||release.apkSha256){
  assert(release.androidVersionCode&&release.androidVersionName&&/^https:\/\//.test(release.apkUrl));
  assert.match(release.apkSha256,/^[a-f0-9]{64}$/i);
}else assert(release.apkUrl===''&&release.apkSha256==='');
for(const path of Object.keys(files)){
  assert.match(path,/^(?:(?:assets|twin|charts)\/[a-z0-9.\/-]+\.(?:js|css|html|png|svg|webmanifest)|(?:integrated|index)\.html|app\.webmanifest|manifest\.webmanifest)$/);
  assert(!path.includes('..'));
  const data=fs.readFileSync(path);
  files[path]=hash(path.endsWith('.png')?data:data.toString('utf8').replace(/\r\n/g,'\n'));
}
for(const page of Object.keys(files).filter(x=>x.endsWith('.html'))){
  for(const m of fs.readFileSync(page,'utf8').matchAll(/<(?:script|img|link|iframe)\b[^>]*?\s(?:src|href)="([^"]+)"/gi)){
    if(!m[1].startsWith('data:'))assert.ok(files[new URL(m[1],'https://example.org/'+page).pathname.slice(1)],m[1]);
  }
}
for(const manifestName of ['app.webmanifest','manifest.webmanifest']){
  const app=JSON.parse(fs.readFileSync(manifestName));
  for(const icon of app.icons){
    const data=fs.readFileSync(icon.src);
    assert(files[icon.src]);
    if(icon.sizes!=='any')assert.equal(data.readUInt32BE(16)+'x'+data.readUInt32BE(20),icon.sizes);
  }
  assert.equal(app.display,'standalone');
  assert.equal(app.name,'涂布工艺助手');
  assert.equal(app.short_name,'涂布助手');
}
const table=JSON.stringify(files,null,2);
const built=src.replace(/const FILES=\{[\s\S]+?\n\};/,'const FILES='+table+';')
  .replace(/const CACHE=PREFIX\+'[^']+';/,"const CACHE=PREFIX+'"+hash(table).slice(0,20)+"';");
if(process.argv.includes('--write'))fs.writeFileSync('sw.js',built);
else assert.ok(src.replace(/\r\n/g,'\n')===built.replace(/\r\n/g,'\n'),'Offline pack changed. Run node tests/pack.cjs --write');
console.log('Public offline package checked:',Object.keys(files).length);
