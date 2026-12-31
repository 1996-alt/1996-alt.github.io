'use strict';
// 独立算例与只读静态资源检查。所有记录均使用内存中的虚构数据。
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const close = (value,expected) => assert.ok(Math.abs(value - expected) < 1e-8, value + ' != ' + expected);
const M = require('../assets/route-model.js');
const R = require('../assets/r1/r1-core.js');
const S = require('../assets/slot/slot-core.js');
const T = require('../assets/twin/twin-core.js');
const data = new Map();
global.localStorage = { getItem: k => data.get(k) ?? null, setItem:(k,v)=>data.set(k,v) };
const inputs = {target_m2_month:900000,width_m:1.2,planned_hours:500,uptime_pct:100,wet_thickness_um:50,density_kg_l:1.08};
const r = M.calculate(inputs);
close(r.required_speed_m_min,25);
close(r.wet_flow_ml_min/1000,1.5);
close(r.wet_flow_kg_h/60,1.62);
close(r.wet_flow_l_h,90);
close(M.calculate({...inputs,uptime_pct:50}).required_speed_m_min,50);
for (const k of Object.keys(inputs)) for (const v of ['',0,-1,null,NaN,Infinity])
  assert.throws(()=>M.calculate({...inputs,[k]:v}));
for (const obj of [{uptime_pct:101},{planned_hours:745},{width_m:1e308}])
  assert.throws(()=>M.calculate({...inputs,...obj}));
const context = {...M.context(),route:'DEMO'};
const snap = {inputs,context,run_id:'test-1',generated_at:'2026-12-18T00:00:00Z',results:{}};
M.save(snap);
close(M.read().results.wet_flow_ml_min,1500);
data.set(M.TRIALS,JSON.stringify([{run_id:'test-1'}, {run_id:'test-2'}, {}]));
assert.equal(M.linkedTrials('test-1').length,1);
data.set(M.KEY,'{');
assert.ok(M.load().error);
assert.throws(()=>M.save(snap));
assert.equal(data.get(M.KEY),'{');
const film = {wetGsm:54,massSolid:0.4,liquidDensity:1.08,dryDensity:1.35};
const f=R.wetDry(film);
close(f.volumeSolid,.32);
close(f.dryGsm,21.6);
close(f.dryFilmUm,16);
close(f.wetFilmUm,50);
assert.throws(()=>R.wetDry({...film,massSolid:40}));
assert.throws(()=>R.wetDry({...film,dryDensity:0}));
close(R.residence({lengthM:20,speedMPerMin:25,efficiency:.75}).seconds,36);
const a={mass:88.11,mw:88.11,lel:2,density:.9};
const b={mass:92.14,mw:92.14,lel:1.1,density:.867};
const water={mass:20,density:1,flammable:false};
const lel=components=>R.mixLEL({components}).lelMixVolPct;
close(lel([a,b,water]),2/(1/2+1/1.1));
close(lel([a,b]),lel([a,{...b,density:1.1},water]));
close(lel([a,b,{mass:100,mw:100,lel:4,density:1}]),3/(1/2+1/1.1+1/4));
for (const bad of [{mw:0},{lel:''},{lel:101},{mass:-1},{density:0}])
  assert.throws(()=>lel([a,b,{...a,...bad}]));
assert.throws(()=>lel([water,water]));
assert.ok(R.importChem([{n:'水',cas:'7732-18-5'}]).ok);
assert.equal(R.importChem([{n:'水',cas:'7732-18-6'}]).ok,false);
assert.equal(R.importChem([{n:'水',cas:'7732-18-5'},{n:'重复',cas:'7732-18-5'}]).ok,false);
const store=R.createStore(global.localStorage);
const rec=store.create({product:'DEMO',formula:'DEMO',inputs:{},results:{}});
store.save(rec);
assert.equal(store.loadAll()[0].id,rec.id);
data.set('r1.processRecords.v1','INVALID');
assert.throws(()=>store.save(rec));
assert.equal(data.get('r1.processRecords.v1'),'INVALID');
const slot = S.slotCalculate(S.SLOT_MODEL.defaults);
close(slot.twetUm,50);
close(slot.tdryUm,16);
close(slot.areaLoading,21.6);
assert.throws(()=>S.slotCalculate({...S.SLOT_MODEL.defaults,dryDensity:''}));
const line=S.lineCalculate({}).pump;
close(line.flowActualMlMin,1500);
close(line.dryUm,16);
close(line.dryGsm,21.6);
close(S.lineCalculate({pumpRpm:37.5}).pump.dryUm,8);
close(S.lineCalculate({pumpK:.98,pumpDispMlRev:40}).pump.requiredRpm,1500/39.2);
assert.throws(()=>S.lineCalculate({pumpK:1.1}));
assert.throws(()=>S.lineCalculate({pumpRpm:''}));
const stations = T.DEFAULT_STATIONS;
const metrics=T.metrics(stations);
close(metrics.theoreticalUph,3600/metrics.maxEffectiveCycleTime);
assert.ok(T.cost(stations,{}).totalCost>=0);
const shift={lineSpeedMPerMin:25,rollLengthM:1000,widthM:1.2,hoursPerShift:8,laborRate:0,powerRate:0,wipCost:0,overheadRate:18};
const roll=T.cost(stations,shift);
close(roll.totalCost,144);close(roll.outputUnits,12);close(roll.costPerMeter,0.012);close(roll.costPerSquareMeter,0.01);
close(T.cost(stations,{...shift,lineSpeedMPerMin:12.5}).costPerMeter,0.024);
close(T.cost(stations,{...shift,rollLengthM:1}).outputUnits,T.metrics(stations).theoreticalUph*8);
for(const invalid of [{widthM:0},{laborRate:-1},{powerRate:''},{lineSpeedMPerMin:0},{hoursPerShift:25}])
  assert.throws(()=>T.cost(stations,invalid));
const ctx={};
const cockpit = read('twin/coating-line-cockpit.html');
const scripts = [...cockpit.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach(code=>new vm.Script(code));
vm.runInNewContext(scripts.slice(0,2).join('\n'),ctx);
for(const cfg of [ctx.CA_BASE,ctx.CA_SLOT]) {
  const m=ctx.CoatingKernel.solve(cfg);
  close(m.h_wet_um*m.phi_v, m.h_dry_um);
  close(m.flow_cc_min,m.h_wet_um*cfg.line.useful_width_mm/1000*m.v_required_m_min);
  assert.ok(m.stations.length>0 && m.stations.every(s=>s.v_max_m_min>0));
}
const checkLine=structuredClone(ctx.CA_BASE);
checkLine.line.useful_width_mm=checkLine.line.coating_width_mm=1200;
checkLine.calendar.uptime=checkLine.calendar.yield_rate=1;
checkLine.product.target_capacity_m2_per_month=1296000;
const linked=ctx.CoatingKernel.solve(checkLine);
close(linked.h_wet_um,50);
close(linked.h_dry_um,16);
close(linked.flow_cc_min,1500);
close(linked.phi_v,.32);
checkLine.material.solids_wt=1;
assert.ok(ctx.CoatingKernel.solve(checkLine).stations.every(x=>Number.isFinite(x.v_max_m_min)));
const env={window:require('./load-materials.cjs')()};
const w=env.window, lib=w.MaterialLibrary;
assert.equal(new Set(w.CALCS.map(t=>t.id)).size,72);
assert.equal(w.CHEM_PRODUCTS.length,653);
assert.equal(lib.rows.length,800);
const solvents=lib.rows.filter(item=>item.kind==='溶剂');
assert.equal(solvents.length,65);
assert.equal(new Set(solvents.map(m=>m.cas)).size,65);
assert.equal(w.SOLVENTS.slice(0,40).map(s=>s.id).join(','),'tol,xyl,ea,bac,mek,ace,ipa,etoh,meoh,hex,cyc,pma,nmp,water,s107982,s34590948,s5131668,s29911282,s111762,s112345,s2807309,s6881943,s106365,s590012,s88917220,s770354,s763699,npa,s71363,s78831,s71238,s108101,s110190,s142825,s109999,s68122,s57556,s1569013,s29911271,s25498491');
assert.equal(w.CHEM_FILM_TYPES.length,w.FILM_REFS.length);
for(const m of lib.rows.filter(r=>!['原料','膜材'].includes(r.kind))) {
  assert.ok(m.name && m.use && m.limit && m.properties && m.source && m.url.startsWith('https://'));
  if(m.kind==='溶剂') assert.ok(m.cas);
  if(!m.cas) continue;
  const digits=m.cas.replaceAll('-','').split('').reverse().map(Number);
  assert.equal(digits.slice(1).reduce((sum,d,i)=>sum+d*(i+1),0)%10,digits[0]);
  assert.equal(lib.find(m.cas)[0],m);
}
assert.equal(lib.find('pma')[0].cas,'108-65-6');
assert.equal(lib.find('88917220')[0].cas,'88917-22-0');
assert.ok(lib.find('EEP')[0].properties.includes('172'));
for(const file of ['index.html','integrated.html','twin/coating-line-cockpit.html','charts/solvent-lel.html']) {
  const html=read(file).replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi,'$1</script>');
  for (const m of html.matchAll(/<(?:script|img|link|iframe)\b[^>]*?\s(?:src|href)="([^"]+)"/gi)) {
    if(m[1].startsWith('data:')) continue;
    const target=path.resolve(root,path.dirname(file),m[1].split(/[?#]/)[0]);
    assert.ok(target.startsWith(root+path.sep) && fs.existsSync(target),m[1]);
  }
}
console.log('通过路线、试验关联、湿干膜、混合物、产线、驾驶舱、物质标识和页面资源校验。');
