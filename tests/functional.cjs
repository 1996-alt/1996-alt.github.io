'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {find}=w.MaterialLibrary;
const {choices,batchTargets}=w.MaterialTools;
const tool=id=>w.CALCS.find(c=>c.id===id);
const run=(id,fields)=>tool(id).calc({...Object.fromEntries(tool(id).fields.map(f=>[f.k,f.def])),...fields});
function get(q,id,basis){
  const r=find(q)[0];
  return choices.find(c=>c.r===r&&c.tool===id&&(!basis||c.values.basis===basis)).values;
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' vs '+y);
const number=(id,fields,index=0)=>+run(id,fields).rows[index].v;
assert.equal(find('颜料').length,64);
assert.equal(find('颜料').filter(r=>find('填料').includes(r)).length,8);
assert.equal(find('功能性助剂').length,25);
assert.equal(find('填料').filter(r=>r.series).length,26);
assert.equal(find('PB 15:4')[0].name,'MONOLITE Blue 515400');
assert.equal(find('铁黑')[0].name,'Golchha Iron Oxide G330');
for(const p of find('颜料')){
  assert.equal(get(p.name,'pvc').rho1,p.rho??'');
  if(!p.rho)assert.ok(!choices.some(c=>c.r===p&&['glue','units'].includes(c.tool)));
}
const dry=get('ETERAC 7085','batch');
for(const k of ['wet','dry','vol'])assert.equal(dry[k],'');
assert.throws(()=>run('batch',dry));
const sample=run('batch',{wet:108,dry:43.2,vol:100,mode:'on',vis:1750});
close(sample.batch.solid,40);
close(sample.batch.rho,1.08);
close(+sample.rows[2].v,1.75);
const targets=batchTargets(sample.batch);
assert.equal(targets.length,8);
assert.equal(batchTargets({rho:1,solid:100}).some(t=>t.tool==='solid'),false);
for(const t of targets){
  for(const k of Object.keys(t.values))assert.ok(tool(t.tool).fields.some(f=>f.k===k));
  assert.equal(t.values.visc,undefined);
  if('dryRho' in t.values)assert.equal(t.values.dryRho,'');
  assert.ok(run(t.tool,{...t.values,...('dryRho' in t.values?{dryRho:1.35}:{})}).rows.length);
}
const coat={...targets.find(t=>t.tool==='coat').values,wet:50,mode:'toM',dryRho:1.35};
close(number('coat',coat,1),21.6);
close(number('coat',coat,3),16);
close(number('coat',coat,4),32);
assert.equal(get('TO125','acid').av,'');
assert.equal(get('TO125','units').rho,'');
assert.equal(find('TO125')[0].acid,undefined);
close(number('acid',{av:0}),0);
close(number('acid',{...get('FORAL 105-E','acid'),mass:250},1),3.5);
close(number('acid',get('DISPERBYK-190','acid')),1000);
close(number('oil',{...get('MONOLITE Blue 515100','oil'),mass:200}),90);
close(number('oil',{...get('PRINTEX XE2 B','oil'),mass:10}),42);
assert.equal(run('oil',get('PRINTEX XE2 B','oil')).rows[0].u,'mL');
assert.equal(run('oil',get('HEUCOPHOS ZPA','oil')).rows[0].u,'g');
close(number('oil',get('TREMICA','oil')),31);
close(number('oil',get('TREMICA','oil'),1),35.5);
close(number('bounds',get('Golchha Iron Oxide 225','bounds'),1),.98);
close(number('bounds',get('Tinuvin 400','bounds')),1/1.06);
close(number('bounds',get('Irganox 1076','bounds')),122);
close(get('Tinuvin 123-DW ECO','glueuse').gf1,.54);
close(get('Tinuvin 123-DW ECO','component','active').pct,30);
close(get('Tinuvin 477-DW ECO','component','solid').pct,40);
close(get('Tinuvin 477-DW ECO','component','active').pct,20);
close(get('BYK-UV 3535','pu').ohNo,245);
close(get('BYK-306','glueuse').gf1,.125);
assert.ok(!choices.some(c=>c.r.name==='Tinuvin 400'&&c.tool==='glue'));
for(const [id,bad] of [
  ['oil',[{low:0},{high:0},{high:19},{basis:'x'},{mass:Infinity}]],
  ['acid',[{av:''},{av:-1},{av:NaN},{mass:0}]],
  ['batch',[{wet:0},{vol:0},{dry:-1},{wet:15,dry:20},{mode:'on',vis:''},{mode:'on',vis:0}]],
  ['bounds',[{basis:'oxide',high:101,low:50}]]
])for(const v of bad)assert.throws(()=>run(id,v));
console.log('批次物性跨 8 项计算、空值保护、零酸值、吸油口径、颜料密度、助剂含量与系列边界通过。');
