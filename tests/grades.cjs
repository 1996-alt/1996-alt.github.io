'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {rows,find}=w.MaterialLibrary;
const {choices,payload}=w.MaterialTools;
const get=id=>w.CALCS.find(t=>t.id===id);
function value(id,fields,label){
  const t=get(id);
  const defaults=Object.fromEntries(t.fields.map(f=>[f.k,f.def]));
  const r=t.calc({...defaults,...fields});
  return Number(r.rows.find(x=>x.k===label).v);
}
const close=(actual,expected,tol=1e-6)=>assert.ok(Math.abs(actual-expected)<tol,actual+' vs '+expected);
function pick(q,tool,key){
  const r=find(q)[0];
  return payload(choices.find(c=>c.r===r&&c.tool===tool&&(!key||key in c.values)));
}
const additions=w.CHEM_PRODUCTS.filter(p=>String(p.id).startsWith('coat-'));
assert.equal(additions.length,544);
assert.equal(new Set(w.CHEM_PRODUCTS.map(p=>p.id)).size,610);
assert.equal(new Set(w.HARDENERS.map(h=>h.id)).size,15);
assert.equal(new Set(rows.map(p=>p.name)).size,673);
for(const [name,total,added] of [['树脂',162,141],['填料',75,70],['颜料',64,56],['固化剂',26,11],['助剂',115,99]]){
  assert.equal(find(name).length,total);
  assert.equal(additions.filter(p=>p.kind===name).length,added);
}
assert.equal(w.CHEM_PRODUCTS.filter(p=>p.grade).reduce((n,p)=>n+p.kv.length,0),2114);
for(const p of additions){
  assert.equal(find(p.name)[0],p);
  assert.ok(rows.includes(p));
  const opts=choices.filter(c=>c.r===p);
  assert.ok(opts.length>0,p.grade);
  assert.equal(new Set(opts.map(c=>c.title)).size,opts.length);
  for(const [k,v] of p.kv)assert.ok(k&&v&&!/undefined|NaN/.test(v));
  for(const url of [p.url,...(p.refs||[]).map(([k,u])=>u)]){
    const ref=new URL(url);
    assert.equal(ref.protocol,'https:');
    assert.match(ref.hostname,/\.(covestro|basf|huntsman|evonik|arkema|byk|sokenchem|synthomer|chemours|3m|huberadvancedmaterials|heubach|golchhapigments|hpfminerals|artiencegroup|dow|lubrizol)\.com$|^(?:(?:www\.)?igmresins|orioncarbons)\.com$|^www\.(yschem\.co\.jp|hoffmann-mineral\.de)$/);
  }
}
assert.equal(find('NCO').length,8);
assert.equal(find('OH').length,13);
assert.equal(find('EEW').length,13);
assert.equal(find('AHEW').length,14);
assert.equal(find('GY250')[0].name,'ARALDITE GY 250');
assert.equal(find('BYK-411')[0].name,'RHEOBYK-411');
assert.equal(find('HT100')[0].vis,undefined);
assert.equal(pick('HT100','pu').nco,'');
assert.equal(pick('A-187','units').mw,236.34);
assert.equal(pick('MTHPA','units').mw,166.17);
assert.equal(find('PZ-28')[0].rho,undefined);
assert.ok(!choices.some(c=>c.r.grade&&c.tool==='tg'));
const pu=(fields,k='固化剂理论质量')=>value('pu',fields,k);
// 同一合成算例的四种口径。羟基当量 1000，NCO 当量 200。
for(const a of [{basis:'wet',oh:1.7},{basis:'dry',oh:3.4,solids:50},{basis:'wetNo',ohNo:56.1},{basis:'dryNo',ohNo:112.2,solids:50}]){
  close(pu({...a,mass:10,nco:21,ratio:1.1}),2.2);
  close(pu(a,'供货态羟基当量'),1000);
  close(pu(a,'供货态 NCO 当量'),200);
}
for(const [q,oh] of [['670 BA',3.5],['650 MPA',5.3],['651 MPA',5.5],['680 BA',2.2],['Bayhydrol A 145',1.485],['Archsol 8563',1.9],['SYNOCURE 862 X 60 MY',.93]]){
  const a=pick(q,'pu');
  close(pu(a,'供货态 OH'),oh);
  for(const r of find('NCO').filter(r=>r.nco)){
    const b=pick(r.name,'pu');
    close(pu({...a,...b}),42*oh/(17*b.nco));
    assert.deepEqual({...a,...b},{...b,...a});
  }
}
for(const bad of [{oh:0},{basis:'bad'},{nco:0},{nco:101},{mass:-1},{ratio:0},{mass:NaN},{basis:'dry',solids:0},{basis:'dryNo',ohNo:Infinity},{basis:'dryNo',solids:101}])assert.throws(()=>pu(bad));
for(const [q,active,nv] of [['BYK-346',52,45],['BYK-420',52,0],['BYK-1616',0,24],['BYK-348',100,0],['BYK-190',0,40]]){
  const r=find(q)[0],opts=choices.filter(c=>c.tool==='component'&&c.r===r);
  for(const [basis,pct] of [['active',active],['nv',nv]]){
    const option=opts.find(c=>c.values.basis===basis);
    if(!pct){assert.equal(option,undefined);continue;}
    assert.equal(option.values.pct,pct);
    close(value('component',{...option.values,feed:2},basis==='nv'?'不挥发分质量':'有效成分质量'),pct/50);
    close(value('component',{...option.values,direction:'reverse',need:pct/50},'供货质量'),2);
  }
}
for(const bad of [{pct:0},{pct:101},{basis:'x'},{direction:'x'},{feed:NaN},{direction:'reverse',need:0}])assert.throws(()=>value('component',bad,'供货质量'));
close(pick('BYK-346','glue').s1,45);
close(pick('BYK-346','glueuse').gf1,.45);
assert.equal(pick('N75BA','glueuse').gk1,'cure');
assert.equal(pick('N75BA','glue').c1,'other');
for(const name of ['BYK-190','BYK-420']){
  const r=find(name)[0];
  assert.ok(!choices.some(c=>c.r===r&&c.tool==='glue'));
}
close(pick('Joncryl 74-A','pump').rho,1.03);
close(pick('Joncryl 74-A','aniloxmesh').wetRho,1.03);
close(value('solid',pick('Joncryl 74-A','solid'),'原液体积'),97.09);
assert.equal(pick('GY250','epoxy').eew,'');
close(value('epoxy',{...pick('ARADUR 42','epoxy'),basis:'eew',eew:200},'固化剂 phr'),21);
console.log('544 个扩展材料条目及来源、49 组 OH/NCO 交叉核算、含量正反算、环氧当量和带入边界通过。');
