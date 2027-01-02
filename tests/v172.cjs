'use strict';
const V = require('./version-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const w=require('./load-materials.cjs')();
const store=new Map();
w.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i],get length(){return store.size;}};
w.APP_VERSION={v:V.web};
w.setTimeout=setTimeout;w.requestAnimationFrame=fn=>setTimeout(fn,0);
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','assets/calc-xlsx.js'),'utf8'),{window:w,setTimeout,console});

const tools=Object.fromEntries(w.CALCS.map(c=>[c.id,c]));
const defaults=id=>Object.fromEntries(tools[id].fields.map(f=>[f.k,f.def]));
const run=(id,v)=>tools[id].calc({...defaults(id),...v});
const row=(id,k,v)=>run(id,v).rows.find(r=>r.k===k);
const close=(x,y,eps=1e-6)=>assert.ok(Math.abs(Number(x)-y)<=eps,x+' ≠ '+y);

assert.equal(w.CALCS.length,72);
assert.equal(w.MaterialLibrary.rows.length,817);
assert.equal(w.SOLVENTS.slice(0,40).map(s=>s.id).join(','),'tol,xyl,ea,bac,mek,ace,ipa,etoh,meoh,hex,cyc,pma,nmp,water,s107982,s34590948,s5131668,s29911282,s111762,s112345,s2807309,s6881943,s106365,s590012,s88917220,s770354,s763699,npa,s71363,s78831,s71238,s108101,s110190,s142825,s109999,s68122,s57556,s1569013,s29911271,s25498491');
assert.equal(tools.pump.calc(defaults('pump')).rows.find(r=>r.k==='泵转速 n').v,'111.1');
for(const id of ['slotwetpump','rollcure','thermline','uvline']){
  const data=tools[id].calc(defaults(id));
  assert.ok(data.rows.length,id);
}

const cyrene=w.SOLVENTS.find(s=>s.cas==='53716-82-8');
const methf=w.SOLVENTS.find(s=>s.cas==='96-47-9');
const emc=w.SOLVENTS.find(s=>s.cas==='623-53-0');
assert.match(cyrene.props.bp[1],/1007 hPa/);
assert.match(methf.props.bp[1],/1013 hPa/);
assert.match(emc.props.fp[1],/1013 hPa/);
assert.doesNotMatch(cyrene.props.bp[1],/^1\.007 hPa/);
assert.doesNotMatch(methf.props.bp[1],/^1\.013 hPa/);
assert.doesNotMatch(emc.props.fp[1],/^1\.013 hPa/);

const densMissing=['616-38-6','105-58-8','78-59-1','123-91-1','108-87-2','110-82-7','109-66-0','108-21-4','105-46-4','107-31-3','67-68-5','127-19-5','100-51-6','108-90-7','98-08-8'];
for(const cas of densMissing){
  const s=w.SOLVENTS.find(x=>x.cas===cas);
  assert.ok(s.props.rho[1]&&!/温度未单列|SDS 未单列温度$/.test(s.props.rho[1]),cas+' '+s.props.rho[1]);
}
assert.match(w.SOLVENTS.find(s=>s.cas==='108-32-7').props.fp[1],/闭杯/);
assert.match(w.SOLVENTS.find(s=>s.cas==='97-64-3').props.fp[1],/Setaflash/);
assert.match(w.SOLVENTS.find(s=>s.id==='xyl').props.fp[1],/方法未列明|杯型未注明/);
assert.ok(w.SOLVENTS.find(s=>s.cas==='110-82-7').props.vp);
assert.ok(w.SOLVENTS.find(s=>s.cas==='110-82-7').props.vis);
assert.ok(w.SOLVENTS.find(s=>s.cas==='110-82-7').props.lhv);
assert.equal(w.SOLVENTS.find(s=>s.cas==='6881-94-3').props.vp[0], 0.0067);
assert.equal(w.SOLVENTS.find(s=>s.cas==='2687-91-4').props.vp[0], 0.024);
assert.equal(w.SOLVENTS.find(s=>s.cas==='106-36-5').props.vis[0], 0.7);
assert.equal(w.SOLVENTS.find(s=>s.cas==='105-58-8').props.vis[0], 0.837);
assert.equal(w.MaterialLibrary.find('DISPERBYK-110')[0].props.nv[0], 52);
assert.equal(w.MaterialLibrary.find('DISPERBYK-110')[0].props.acid[0], 53);

const lib=fs.readFileSync(path.join(__dirname,'..','assets/material-library.js'),'utf8');
assert.match(lib,/单值/);
assert.match(lib,/范围/);
assert.match(lib,/典型值/);
assert.match(lib,/现场实测/);
assert.match(lib,/商品液 \/ 制剂/);
assert.match(lib,/纯物质/);
assert.match(lib,/此处为颗粒\/材料真密度，松装、振实或压实密度不能替代颗粒密度用于体积固含\/配方计算/);
const toolsSrc=fs.readFileSync(path.join(__dirname,'..','assets/material-tools.js'),'utf8');
assert.match(toolsSrc,/本次更新字段/);
assert.match(toolsSrc,/仍保留用户原值的字段/);

assert.equal(tools.coat.fields.find(f=>f.k==='solid').label,'质量固含（wt%）');
const coat=run('coat');
close(coat.rows.find(r=>r.k==='干涂布量 M'&&r.u==='g/m²').v,21.6);
close(coat.rows.find(r=>r.k==='干膜厚度（按 ρd）').v,16);
assert.equal(coat.rows.find(r=>r.k==='涂布面数').v,'单面');
assert.equal(coat.rows.find(r=>r.k==='体积固含（vol%）').v,'未提供溶剂密度，暂不换算');
const coat2=run('coat',{rhoS:0.87,sides:'2',coatLoss:10,shrink:5});
assert.ok(Number(coat2.rows.find(r=>r.k==='体积固含（vol%）').v)>0);
assert.equal(coat2.rows.find(r=>r.k==='涂布面数').v,'双面');
assert.ok(Number(coat2.rows.find(r=>r.k==='湿涂料用量').v)>Number(coat.rows.find(r=>r.k==='湿涂料用量').v));

const dry=run('drying');
assert.ok(dry.rows.find(r=>r.k==='① 溶剂汽化热'));
assert.ok(dry.rows.find(r=>r.k==='② 基材与湿膜升温热'));
assert.ok(dry.rows.find(r=>r.k==='③ 排风新风加热与设备散热损失'));
assert.ok(dry.rows.find(r=>r.k==='总热负荷（含损失）'));
assert.ok(dry.rows.find(r=>r.k==='工程估算下限（−15%）'));
assert.ok(dry.rows.find(r=>r.k==='假设条件清单'));
const dry0=tools.drying.calc({...defaults('drying'),mass:0,web:100,webCp:1,webDt:36,loss:0});
close(dry0.rows.find(r=>r.k==='总热负荷（含损失）').v,1);
const dryLink=run('drying',{ovenLen:30,lineSpeed:60,exhaustQ:8000,zoneN:'3',tz1:80,tz2:90,tz3:100});
assert.ok(dryLink.rows.find(r=>r.k==='联动停留时间'));
assert.ok(dryLink.rows.find(r=>r.k==='分区均温'));
assert.ok(dryLink.rows.find(r=>r.k==='干燥瓶颈核对'));

assert.match(run('solvmix').note,/理想蒸气混合/);
assert.match(run('solvmix').note,/25% LEL/);
assert.match(run('oven').note,/共沸/);
assert.match(run('rto').note,/选择性挥发/);
assert.match(run('dwell').note,/联动核对/);

const cost=run('cost');
assert.equal(cost.rows.find(r=>r.k==='单位能耗成本').v,'0.0000');
assert.equal(cost.rows.find(r=>r.k==='缺项提示').v,'无');
const costMiss=run('cost',{price:0});
assert.match(String(costMiss.rows.find(r=>r.k==='缺项提示').v),/湿胶单价/);
assert.match(String(costMiss.rows.find(r=>r.k==='胶料与能耗合计').v),/缺项/);
const costE=run('cost',{energyM2:0.2});
assert.ok(Number(costE.rows.find(r=>r.k==='胶料与能耗合计').v)>Number(cost.rows.find(r=>r.k==='胶料成本').v));

const E=w.CalcExcel.engine;
const groups=[{index:0,name:'第 1 组',v:defaults('pump'),data:tools.pump.calc(defaults('pump'))}];
const report=E.reportRows(tools.pump,{total:1,pass:1,warn:0,fail:0,issues:[],fileName:'demo.xlsx',cancelled:true});
const stats=E.statsRows(tools.pump,E.summarize(groups));
for(const rows of [report,stats]){
  const flat=rows.map(r=>r.join('|')).join('\n');
  assert.match(flat,/导出时间/);
  assert.match(flat,/UTC\+8/);
  assert.match(flat,/站点版本号/);
  assert.match(flat,/当前工程名/);
  assert.match(flat,/工程 ID/);
  assert.match(flat,/来源配方\/材料版本/);
  assert.match(flat,/导入源文件名/);
  assert.match(flat,/是否中途取消/);
}
assert.match(report.map(r=>r.join('|')).join('\n'),/demo\.xlsx/);
assert.match(report.map(r=>r.join('|')).join('\n'),/是否中途取消\|是/);

console.log('V17.2.0 材料口径、六类计算工具缺项与零回归校验通过。');
