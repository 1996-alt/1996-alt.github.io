'use strict';
// 版本断言单一源：全部从 version.json 派生，发版只改 version.json 一处。
const fs = require('node:fs'), path = require('node:path');
const release = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
module.exports = {
  release,
  name: release.versionName,
  tag: 'V' + release.versionName,
  reTag: 'V' + esc(release.versionName),
  web: release.webVersion,
  reWeb: esc(release.webVersion),
  code: release.androidVersionCode,
  minCode: release.minNativeVersionCode,
  date: release.releaseDate,
  cacheKey: release.versionName.replace(/\./g, ''),
  esc
};
