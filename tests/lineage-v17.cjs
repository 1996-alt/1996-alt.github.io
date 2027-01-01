'use strict';
const V = require('./version-source.cjs');
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const store=new Map();
global.localStorage=w.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i],get length(){return store.size;}};
w.APP_VERSION={v:V.web};
const L=w.LineageTracker;
assert.ok(L);
const meta=L.stamp({entityType:'formula',entityId:'F1',version:2,sourceType:'formula',sourceId:'1',sourceLabel:'配方#1',sourceVersion:'v3',payload:{a:1}});
for(const k of ['entityType','entityId','version','sourceType','sourceId','sourceLabel','sourceVersion','updatedAt','contentHash'])
  assert.ok(k in meta,k);
assert.equal(L.hash({a:1}),L.hash({a:1}));
assert.notEqual(L.hash({a:1}),L.hash({a:2}));

let shared={basis:'film',width:1200,speed:25,solid:40,rho:1.08,dryRho:1.35,amount:50,formulaId:1,recipeKey:'rk-1',origin:'配方综合计算'};
w.ProcessLink={shared:()=>shared,setShared:g=>{shared=g;}};
const first=L.scan('初始');
assert.ok(first.fingerprints.material);
assert.ok(first.fingerprints.formula);
L.recordCalc('pump',{groups:[{name:'第 1 组'}],savedAt:new Date().toISOString()});
w.Projects={
  scope:()=>'draft',
  live:()=>null,
  data:()=>({meta:{name:'试样工程',rev:1,context:{product:'光学膜'}},state:{tools:new Map([['pump',{values:{speed:25}}]]),versions:[{id:1,recipe:{list:[{name:'树脂'}]}}],batches:[{id:'Q1',edition:1,input:{metric:'defect'}}]},
    trials:[{uid:'t1',batch:'A',formulaId:1,recipeKey:'rk-1',speed:25,wet:50,flow:1500}]})
};
L.recordCalc('pump',null);
const before=L.load();
assert.ok(before.entities.some(x=>x.entityType==='calc'||x.entityType==='batch'));

shared={basis:'film',width:1200,speed:25,solid:42,rho:1.08,dryRho:1.35,amount:50,formulaId:1,recipeKey:'rk-2',origin:'配方综合计算'};
const after=L.scan('配方参数变化');
assert.ok(after.stale.length, '配方变化后应标出下游记录');
assert.ok(after.stale.some(s=>['calc','batch','trial','quality'].includes(s.entityType)));
const hit=after.stale[0];
L.confirmReview(hit.entityType,hit.entityId);
assert.ok(!L.staleOf(hit.entityType,hit.entityId));

L.recordCalc('pump',{groups:[{name:'复算'}]});
assert.ok(!L.staleOf('batch','pump')&&!L.staleOf('calc','pump'));

const check=L.completeness();
assert.ok(Array.isArray(check.items)&&check.items.length>=6);
assert.ok(check.items.every(x=>'ok' in x&&x.title&&x.view));
assert.ok(check.items.some(x=>x.id==='formula'));
assert.ok(check.items.some(x=>x.id==='calc'));
assert.ok(check.items.some(x=>x.view==='calc'||x.view==='chem'||x.view==='projects'));

const pump=w.CALCS.find(c=>c.id==='pump');
assert.equal(pump.calc(Object.fromEntries(pump.fields.map(f=>[f.k,f.def]))).rows.find(r=>r.k==='泵转速 n').v,'111.1');
assert.equal(w.CALCS.length,72);
assert.equal(w.MaterialLibrary.rows.length,805);
for(const id of ['slotwetpump','rollcure','thermline','uvline'])assert.ok(w.CALCS.find(c=>c.id===id).calc(Object.fromEntries(w.CALCS.find(c=>c.id===id).fields.map(f=>[f.k,f.def]))).rows.length);
console.log('lineage-v17: version bump marks stale records, review clears flags, completeness lists missing items');
