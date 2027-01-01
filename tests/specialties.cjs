'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {choices,payload}=w.MaterialTools;
const {find}=w.MaterialLibrary;
const tool=id=>w.CALCS.find(t=>t.id===id);
const defaults=id=>Object.fromEntries(tool(id).fields.map(f=>[f.k,f.def]));
const run=(id,v)=>tool(id).calc({...defaults(id),...v}).rows.map(r=>+r.v);
function pick(name,id,basis,row){
  const r=find(name)[0];
  const c=choices.find(c=>c.r===r&&c.tool===id&&(!basis||c.values.basis===basis));
  assert.ok(c,name+' / '+id);
  return payload(c,row);
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6*Math.max(Math.abs(y),1),x+' vs '+y);
const bounds=(name,basis,v)=>run('bounds',{...pick(name,'bounds',basis),...v});
assert.equal(find('填料').length,76);
assert.equal(find('增黏树脂').length,16);
assert.equal(find('64536-06-7')[0].name,'YS Resin TO125');
assert.equal(find('64265-57-2')[0].name,'PZ-28');
assert.equal(find('SK Dyne 1634').length,1);
for(const r of find('填料')){
  const density=pick(r.name,'pvc').rho1;
  assert.equal(density,r.rho||'');
  assert.equal(pick(r.name,'glueuse').gf1,1);
  if(!r.rho)assert.ok(!choices.some(c=>c.r===r&&['glue','units'].includes(c.tool)));
}
assert.equal(pick('AEROSIL 200','pvc').rho1,2.2);
assert.equal(pick('BILLIONS R-996','pvc').rho1,4.1);
assert.equal(pick('AEROSIL R 974','pvc').rho1,2);
assert.throws(()=>run('pvc',pick('AEROSIL R 976','pvc')));
assert.equal(pick('HT100','units').rho,1.16);
close(bounds('HT100','vis')[0],1.75);
close(bounds('HT100','vis')[1],3.25);
close(bounds('PZ-28','vis')[1],.3);
close(bounds('PZ-28','rho',{mass:10})[0],10/1.09);
close(bounds('PZ-28','rho',{mass:10})[1],10/1.05);
close(bounds('PZ-28','group')[0],1000/6.5);
close(bounds('PZ-28','group')[1],1000/5.4);
close(bounds('TO125','soft')[0],248);
close(bounds('TO125','soft')[1],266);
assert.equal(pick('ETERAC 7085','solid').c0,'');
assert.equal(pick('ETERAC 7085','solid').rho0,'');
assert.equal(choices.find(c=>c.r.id===4&&c.values.kind==='visc').values.val,'');
close(pick('SK Dyne 1273DT','glueuse').gf1,.435);
close(pick('SK Dyne 1273DT','units').val,8800);
close(pick('REGALREZ 1094','units').rho,.99);
assert.equal(choices.find(c=>c.r.grade==='REGALREZ 1094'&&c.values.kind==='visc').values.val,1000);
close(bounds('acResin A 204 UV','vis')[1],50);
close(bounds('Acronal V 215','vis')[0],.2);
close(pick('Acronal 4034','coat').rho,1.03);
close(pick('Acronal 4034','coat').dryRho,1.05);
assert.equal(pick('Acronal 4255 X','coat').rho,'');
close(pick('Acronal 4255 X','coat').dryRho,1.04);
const two={rows:'2',...pick('Ti-Pure R-960','pvc'),...pick('K20','pvc',null,2),...pick('Acronal 4034','pvc'),mass1:4,mass2:.20,binder:2.10};
close(run('pvc',two)[0],100*2.02/4.02);
close(run('pvc',{...two,rows:'1',rho2:NaN})[0],100*1.02/3.02);
const pack=pick('TO125','tack');
assert.throws(()=>run('tack',pack));
close(run('tack',{...pack,pct:95,base:190,basePct:50,mode:'phr',phr:20})[5],1);
close(run('tack',{...pick('SK Dyne 1131B','tack'),mass:1,base:10})[2],25);
for(const [id,bad] of [
  ['pvc',[{rho1:0},{rows:'2',mass2:-1},{binder:0},{dryRho:Infinity},{rows:'3'}]],
  ['bounds',[{low:0},{high:5},{basis:'rho',mass:-1},{low:NaN},{basis:'x'}]],
  ['tack',[{basePct:101},{mode:'phr',phr:-1},{pkg:'bag',pct:0},{mass:0}]]
])for(const v of bad)assert.throws(()=>run(id,v));
console.log('目标牌号、黏度单位、区间倒数、双填料体积、干湿密度及干基质量份测试通过。');
