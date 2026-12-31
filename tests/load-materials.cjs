'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function load(window={},part='all'){
  const env=vm.createContext({window});
  const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
  for(const match of read('index.html').matchAll(/<script defer src="(assets\/[^"?]+\.js)/g)){
    const file=match[1];
    if(file==='assets/r1/r1-core.js'&&part==='data')break;
    if(file==='assets/app.min.js')break;
    // Browser-only UI, storage and Web Crypto are exercised by browser_mobile.py.
    if(['assets/storage-panel.js','assets/access-gate.js','assets/auth-gate.js','assets/mobile-app.js','assets/mobile-pwa.js','assets/project-backup.js'].includes(file))continue;
    if(file.includes('/r1/')||file.includes('/slot/')||file.includes('/twin/')||/knowledge|peers|defects|xlsx|search|version/.test(file))continue;
    vm.runInContext(read(file),env,{filename:file});
    if(file==='assets/calculators.min.js'&&part==='core')break;
  }
  return window;
}
module.exports=load;
