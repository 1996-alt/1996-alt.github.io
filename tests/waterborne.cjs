'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {find,waterRows,rows,maker}=w.MaterialLibrary;
const {choices}=w.MaterialTools;
const aqueous=find('水性材料');
assert.equal(aqueous.length,187);
assert.equal(new Set(aqueous).size,187);
for(const [q,k,n] of [['水性树脂','waterresin',58],['水性压敏胶','waterpsa',46],['水性助剂','wateradd',83]]){
  assert.equal(find(q).length,n);
  assert.deepEqual(find(q),waterRows(rows,k));
}
assert.equal(find('水性压敏胶 标签').some(p=>p.name==='ORIBAIN BPW 6627'),true);
assert.equal(maker(find('Joncryl 77')[0]),maker(find('Joncryl 540')[0]));
const byName=q=>find(q)[0];
const opts=(q,id)=>{const p=byName(q);return choices.filter(c=>c.r===p&&c.tool===id);};
const get=(q,id)=>opts(q,id)[0].values;
function run(id,v){
  const t=w.CALCS.find(t=>t.id===id);
  return t.calc({...Object.fromEntries(t.fields.map(f=>[f.k,f.def])),...v});
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-6*Math.max(Math.abs(b),1),a+' vs '+b);}
for(const r of aqueous){
  const links=choices.filter(c=>c.r===r);
  assert.ok(links.length,r.name);
  if(r.kind==='树脂'){
    assert.ok(links.some(c=>c.tool==='watercoat'));
    if(r.massRange&&!r.solid)assert.ok(!links.some(c=>['coat','pump','glue','solid'].includes(c.tool)));
    for(const c of links.filter(c=>['coat','slot','aniloxmesh'].includes(c.tool))){
      if(!r.rho)assert.equal(c.values[c.tool==='aniloxmesh'?'wetRho':'rho'],'');
      if(c.tool!=='coat')assert.equal(c.values.visc,'');
      if(!r.dryRho&&c.tool!=='slot')assert.equal(c.values.dryRho,'');
    }
  }else assert.ok(!links.some(c=>['watercoat','mfft'].includes(c.tool)));
  if(r.active&&!r.solid&&!r.nv)assert.ok(!links.some(c=>c.tool==='glue'));
  assert.ok(!links.some(c=>c.tool==='tg'));
}
assert.equal(choices.filter(c=>c.tool==='watercoat').length,104);
assert.equal(choices.filter(c=>c.tool==='mfft').length,29);
const range=get('Sancure 2026C','watercoat');
assert.deepEqual({...range},{low:38,high:42});
const dry=run('watercoat',{...range,dry:20});
near(dry.rows[0].v,20/.42);
near(dry.rows[1].v,20/.38);
const wet=run('watercoat',{...range,mode:'wet',wet:50,width:1200,speed:25});
assert.deepEqual(Array.from(wet.rows,r=>r.v),[19,21,1.5,52.2,55.8]);
assert.equal(run('watercoat',{mode:'wet',low:100,high:100}).rows.at(-1).v,0);
assert.deepEqual({...get('BPW 6711','watercoat')},{low:59.5,high:61.5});
assert.equal(get('BPW 6711','component').pct,60.5);
assert.equal(get('Bayhydrol U 2698','pu').oh,1.5);
assert.equal(get('Bayhydrol U 2698','pu').solids,52);
assert.equal(opts('Bayhydrol U 2698','mfft').length,0);
assert.equal(get('Joncryl 540','pu').basis,'dryNo');
assert.equal(get('Joncryl 540','acid').av,49);
assert.equal(get('TEGO Dispers 755 W','acid').av,15);
assert.equal(get('TEGO Wet 270','component').pct,100);
assert.equal(get('SURFYNOL 104 E','component').pct,50);
assert.equal(get('SURFYNOL 104 S','component').pct,46);
assert.equal(get('BYK-1642','component').basis,'nv');
assert.equal(get('TT-615','bounds').low,29.5);
const rm=opts('RM998','component');
assert.equal(rm.find(c=>c.values.basis==='active').values.pct,20);
assert.equal(rm.find(c=>c.values.basis==='solid').values.pct,25.2);
const m=get('RS-366','mfft');
assert.throws(()=>run('mfft',m));
assert.deepEqual(Array.from(run('mfft',{...m,actual:5}).rows,r=>r.v),[-2,2]);
assert.equal(run('mfft',{...get('Joncryl LMV 7031','mfft'),actual:0}).rows[0].v,1);
assert.equal(run('mfft',{...get('Bayhydrol UH 240','mfft'),actual:-3}).rows[0].v,-3);
assert.equal(opts('Joncryl 1655','mfft').length,0);
for(const p of [{low:0},{low:60,high:55},{high:101},{speed:0},{width:0},{dry:NaN},{mode:'wet',wet:-1}])assert.throws(()=>run('watercoat',p));
for(const p of [{low:60,high:55},{low:-273.15},{actual:NaN}])assert.throws(()=>run('mfft',p));
assert.throws(()=>run('bounds',{basis:'fraction',low:30,high:101}));
for(const [q,vals] of [['5419',[700,400,400]],['6633',[105000,100500,10500]],['6648',[8000,8000,8000]]]){
  const links=opts('Photomer '+q,'units');
  assert.equal(links[0].values.val,'');
  assert.equal(links.length,4);
  links.slice(1).forEach((c,i)=>{
    assert.equal(c.values.val,vals[i]);
    assert.ok(c.info.includes(q==='6648'&&i===0?'60 ℃':'25 ℃'));
    near(+run('units',c.values).rows[1].v,vals[i]/1000);
  });
}
const ys=get('YS Resin TO125','batch');
assert.throws(()=>run('batch',ys));
const sample=run('batch',{...ys,net:11,volume:10,temperature:20});
near(sample.measured.rho,1.1);
assert.equal(sample.batch,undefined);
assert.throws(()=>run('batch',{...ys,net:11,volume:0,temperature:20}));
assert.equal(get('ETERAC 7085','batch').wet,'');
assert.equal(get('ETERAC 7085','solid').rho0,'');
console.log('水性材料 187 条、固含区间、成膜温差、实测密度、3 个黏度来源对照及错误输入保护通过。');
