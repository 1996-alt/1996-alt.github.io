'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {find}=w.MaterialLibrary;
const {choices}=w.MaterialTools;
const forGrade=(q,id)=>{const r=find(q)[0];return choices.filter(c=>c.r===r&&c.tool===id).map(c=>c.values);};
function run(id,overrides){
  const t=w.CALCS.find(c=>c.id===id);
  return t.calc({...Object.fromEntries(t.fields.map(f=>[f.k,f.def])),...overrides}).rows.map(r=>r.v);
}
function near(x,y){assert.ok(Math.abs(x-y)<1e-5,x+' ≠ '+y);}
const uv=['光引发剂','活性稀释剂','UV树脂'].flatMap((q,i)=>{
  const records=find(q);
  assert.equal(records.length,[50,34,83][i]);
  return records;
});
const links=choices.filter(c=>uv.includes(c.r));
assert.equal(links.length,491);
for(const r of uv){
  assert.equal(find(r.name)[0],r);
  const options=links.filter(c=>c.r===r);
  assert.ok(options.length>0);
  assert.ok(options.every(c=>['uvlight','units','bounds','component','uveq','uvblend','wetting'].includes(c.tool)));
  if(r.peaks){
    assert.equal(forGrade(r.name,'uvlight').length,r.peaks.length);
    for(const p of forGrade(r.name,'uvlight')){
      assert.equal(p.mode,'peak');
      assert.ok(r.peaks.includes(p.nm));
      near(run('uvlight',p)[0],1239.841984/p.nm);
    }
  }
  if(r.partPct){
    const {pct}=forGrade(r.name,'uvblend')[0];
    near(run('uvblend',{mass:100,pct})[1],pct);
    near(run('uvblend',{mode:'part',mass:pct,pct})[0],100);
  }
  if(r.uvMw)near(run('uveq',{...forGrade(r.name,'uveq')[0],mass:r.uvMw})[1],r.uvF);
  if(r.surface){
    const p=forGrade(r.name,'wetting')[0];
    assert.throws(()=>run('wetting',p));
    near(run('wetting',{...p,theta:90})[0],r.surface);
  }
}
assert.equal(find('HDDA')[0].name,'SR238 B');
assert.equal(forGrade('SR399','uveq').length,0);
assert.equal(forGrade('SR368 D','uveq').length,0);
assert.equal(forGrade('HDDA','uveq')[0].func,2);
near(run('uveq',{...forGrade('HDDA','uveq')[0],mass:226})[0],113);
assert.equal(forGrade('CN104A75','uvblend')[0].pct,25);
assert.equal(forGrade('CN985B88','uvblend').length,0);
assert.equal(forGrade('Omnirad 819 DW','component')[0].pct,45);
assert.equal(forGrade('Omnirad 819 DW','units').length,0);
assert.equal(forGrade('Omnirad 819','uvlight')[2].nm,380);
for(const q of ['Photomer 5419','Photomer 6633','Photomer 6648']){
  assert.equal(forGrade(q,'units')[0].val,'');
  assert.ok(find(q)[0].refs.length>=2);
}
for(const q of ['YS Resin TO125','ETERAC 7085'])assert.ok(forGrade(q,'units').every(p=>p.kind==='visc'?p.val==='':p.rho===''));
assert.equal(forGrade('ETERAC 7085','solid')[0].c0,'');
for(const [k,v] of Object.entries({irr:0,lengthMM:-1,speed:0}))assert.throws(()=>run('uvlight',{mode:'exposure',[k]:v}));
near(run('uvlight',{nm:0,mode:'exposure',irr:100,lengthMM:100,speed:12})[0],50);
near(run('uvlight',{mode:'reverse',irr:100,lengthMM:100,dose:50})[0],12);
near(run('wetting',{theta:0,gamma:35})[0],70);
near(run('wetting',{theta:180,gamma:35})[0],0);
for(const [id,p] of [['uvlight',{nm:0}],['uvlight',{mode:'reverse',dose:0}],['wetting',{theta:181}],['wetting',{gamma:0}],['uveq',{mw:0}],['uveq',{func:-2}],['uvblend',{pct:101}],['uvblend',{pct:0}]]){
  assert.throws(()=>run(id,p));
}
console.log('UV 167 条材料、491 项带入、光谱和曝光隔离、双键当量、预混正反算、润湿及冲突保护通过。');
