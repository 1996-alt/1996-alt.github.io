'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')(), P=w.ProcessLink;
const tools=Object.fromEntries(w.CALCS.map(c=>[c.id,c]));
const defaults=id=>Object.fromEntries(tools[id].fields.map(f=>[f.k,f.def]));
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
const g={basis:'film',width:1200,speed:25,amount:50,rho:1.08,dryRho:1.35,solid:40,visc:125,length:20,target:20,mix:[['ea',1]]};
for(const [basis,amount] of [['film',50],['dry',21.6],['wet',54]]){
  const d=P.derive({...g,basis,amount});
  for(const [k,v] of Object.entries({film:50,wet:54,dry:21.6,dryFilm:16,flow:1.5,rate:1.62,mass:58.32}))close(d[k],v);
}
for(const change of [{speed:0},{solid:101},{amount:-1},{basis:'x'},{width:Infinity},{rho:1e308}])assert.throws(()=>P.derive({...g,...change}));
assert.equal(P.derive({...g,dryRho:''}).dryFilm,undefined);
assert.equal(P.derive({...g,rho:''}).mass,undefined);
assert.equal(P.derive({...g,solid:100}).mass,0);
const patch=(id,change={})=>P.propose(id,{...g,...change},defaults(id)).patch;
for(const id of Object.keys(P.maps)){
  const calc=tools[id],v=defaults(id);
  if(id==='uvlight')v.mode='exposure';
  const p=P.propose(id,g,v).patch;
  assert.ok(Object.keys(p).length,id);
  for(const [key,x] of Object.entries(p)){
    const f=calc.fields.find(f=>f.k===key);
    assert.ok(f&&(!f.when||f.when({...v,...p})),id+' '+key);
    if(f.options)assert.ok(f.options.some(([k])=>k===x));
    else assert.ok(Number.isFinite(x));
  }
  assert.ok(calc.calc({...v,...p}).rows.length);
}
close(patch('slotwetpump').width,1.2);
close(patch('rheology').flow,1500);
close(patch('pump').coat,21.6);
close(patch('coat').wet,50);
close(patch('order').wetCoat,54);
close(patch('drying').mass,58.32);
assert.equal(patch('slot',{origin:'示例',rho:'',visc:''}).rho,'');
assert.equal(patch('slot',{origin:'示例',rho:'',visc:''}).visc,'');
assert.equal(patch('watercoat',{range:[38,42]}).high,42);
const mixed={mix:[['water',2],['ea',3]]};
for(const id of ['drying','residual'])assert.equal(Object.keys(patch(id,mixed)).length,0);
const run=p=>tools.capacity.calc({...defaults('capacity'),...p});
const a=run({});
close(a.mass,58.32);close(a.waterMass,58.32);
close(a.power,.0162*(4.1842*75+2257));close(a.sec,48);
const b=run({kw1:10,kw2:100});
assert.ok(b.zones[0].margin<0&&b.zones[1].margin>0);
close(b.limit,25*10/(a.power/2));
assert.equal(b.bottleneck,'1 区净功率');
close(run({target:100}).limit,12);
close(run({zones:'1',kw1:0}).limit,0);
close(run({zones:'1',extra:10}).power,a.power+5);
const mix=run(patch('capacity',mixed));
close(mix.waterMass,58.32*.4);
close(mix.power,a.power*.4+.0162*.6*(1.9175*(77.1-25)+363));
const four=run({zones:'4',share1:0,share2:50,share3:10});
close(four.zones[3].share,40);
assert.equal(four.zones[0].limit,null);
for(const s of w.SOLVENTS.filter(s=>s.dry)){
  const single=run(patch('capacity',{mix:[[s.id,1]]}));
  close(single.power,.0162*(s.cp*(s.bp-25)+s.hv));
  assert.equal(single.sources[0],s);
}
for(const x of [{s1:'x'},{zones:'0'},{solid:100},{width:0},{wet:NaN},{parts:'2',s2:'water'},{tin:105},{zones:'3',share1:80,share2:30},{parts:'2',p2:0},{kw1:-1},{speed:1e308}])assert.throws(()=>run(x));
const rows=w.MaterialLibrary.rows;
const screen=q=>P.screen(rows,q).hits;
assert.equal(screen({}).length,805);
assert.ok(screen({goal:'压敏胶',water:'水性压敏胶',minSolid:45,maxSolid:60}).length>0);
assert.ok(screen({tool:'pump'}).every(h=>w.MaterialTools.choices.some(c=>c.tool==='pump'&&c.r===h.r)));
assert.throws(()=>screen({minVis:1000,maxVis:99}));
const sample=[{massRange:[45,55]},{solid:52},{nv:51}];
const q={minSolid:50,maxSolid:54,strict:'full'};
assert.equal(P.screen(sample,q).hits.length,1);
const hits=P.screen(sample,{...q,strict:'overlap'});
assert.equal(hits.hits.length,2);assert.equal(hits.missing,1);
assert.equal(hits.hits[0].r,sample[1]);
assert.ok(tools.dryfit.calc(defaults('dryfit')).requiredTime>81);
console.log('通过三种涂布量口径、'+Object.keys(P.maps).length+' 个工具映射、材料区间筛选、'+w.SOLVENTS.length+' 种溶剂和分区热量与停留时间校核。');
