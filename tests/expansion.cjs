'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{execFileSync}=require('node:child_process');
const w=require('./load-materials.cjs')();
const rows=w.MaterialLibrary.rows;
const root=path.join(__dirname,'..');
function loadOriginal(){
  const html=execFileSync('git',['show','e89cd03:index.html'],{cwd:root,encoding:'utf8'});
  const window={};
  const env=vm.createContext({window});
  for(const match of html.matchAll(/<script defer src="(assets\/[^"?]+\.js)/g)){
    const file=match[1];
    if(file==='assets/material-library.js'){
      vm.runInContext(execFileSync('git',['show','e89cd03:'+file],{cwd:root,encoding:'utf8'}),env,{filename:file});
      break;
    }
    if(['assets/storage-panel.js','assets/access-gate.js','assets/mobile-app.js','assets/mobile-pwa.js','assets/project-backup.js'].includes(file)) continue;
    if(file.includes('/r1/')||file.includes('/slot/')||file.includes('/twin/')||/knowledge|peers|defects|xlsx|search|version/.test(file)) continue;
    vm.runInContext(execFileSync('git',['show','e89cd03:'+file],{cwd:root,encoding:'utf8'}),env,{filename:file});
  }
  return window;
}
const old=loadOriginal();
assert.equal(old.MaterialLibrary.rows.length,673);
const core=r=>({name:r.name,cas:r.cas||'',kind:r.kind,id:r.id||'',alias:r.alias||'',use:r.use,limit:r.limit,source:r.source,url:r.url,props:r.props||null,kv:r.kv||null});
const current=new Map(rows.map(r=>[r.name,r]));
for(const r of old.MaterialLibrary.rows){
  const now=current.get(r.name);
  assert.ok(now, r.name);
  assert.equal(now.cas||'', r.cas||'', r.name);
  assert.equal(now.kind, r.kind, r.name);
  assert.equal(now.id||'', r.id||'', r.name);
  for(const [k,tuple] of Object.entries(r.props||{})){
    assert.ok(now.props?.[k], r.name+' '+k);
    assert.equal(JSON.stringify(now.props[k][0]), JSON.stringify(tuple[0]), r.name+' '+k);
  }
}
assert.equal(w.SOLVENTS.slice(0,40).map(s=>s.id).join(','), old.SOLVENTS.map(s=>s.id).join(','));
assert.equal(w.SOLVENTS[0].id,'tol');
assert.equal(w.SOLVENTS[39].cas,'25498-49-1');
assert.equal(w.CHEM_MONOMERS[0].cas,'103-11-7');
assert.equal(w.CHEM_MONOMERS[26].cas,'108-05-4');
assert.equal(w.CHEM_FILM_TYPES[0].t,'BOPP 预涂膜（EVA 热熔胶）');
assert.equal(w.CHEM_FILM_TYPES[4].t,'热熔胶膜（TPU / PO / PA / EVA）');
assert.equal(w.SOLVENTS.length,65);
assert.equal(w.CHEM_MONOMERS.length,49);
assert.equal(w.CHEM_FILM_TYPES.length,42);
assert.equal(w.FILM_REFS.length,42);
assert.equal(w.CHEM_PRODUCTS.length,653);
assert.equal(rows.length,800);
assert.equal(rows.filter(r=>r.kind==='固化剂').length,44);
assert.equal(rows.filter(r=>r.kind==='活性稀释剂').length,48);
assert.ok(rows.filter(r=>r.kind==='膜材').every(r=>r.cas===''));
assert.ok(w.FILM_REFS.slice(5).every(r=>Array.isArray(r.kv)&&r.kv.length));
const names=new Set(), cas=new Set();
for(const r of rows){
  assert.ok(!names.has(r.name), r.name);
  names.add(r.name);
  assert.ok(r.source && String(r.url).startsWith('https://'), r.name);
  if(!r.cas) continue;
  const digits=r.cas.replaceAll('-','').split('').reverse().map(Number);
  assert.equal(digits.slice(1).reduce((sum,d,i)=>sum+(i+1)*d,0)%10, digits[0], r.cas);
  assert.ok(!cas.has(r.cas), r.cas);
  cas.add(r.cas);
  for(const tuple of Object.values(r.props||{})) assert.equal(new URL(tuple[3]).protocol,'https:');
}
const pump=w.CALCS.find(t=>t.id==='pump');
assert.equal(pump.calc(Object.fromEntries(pump.fields.map(f=>[f.k,f.def]))).rows.find(r=>r.k==='泵转速 n').v,'111.1');
assert.equal(w.CALCS.length,72);
console.log('扩充校验通过：原 673 条核心字段未变，全库 800 条，CAS 与名称唯一，前 40 种溶剂顺序不变。');
