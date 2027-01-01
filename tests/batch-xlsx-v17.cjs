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
const E=w.CalcExcel.engine,tools=Object.fromEntries(w.CALCS.map(c=>[c.id,c]));
assert.equal(w.CALCS.length,72);
assert.equal(w.MaterialLibrary.rows.length,805);
const pump=tools.pump;
const defaults=Object.fromEntries(pump.fields.map(f=>[f.k,f.def]));
assert.equal(pump.calc({...defaults}).rows.find(r=>r.k==='泵转速 n').v,'111.1');
for(const id of ['slotwetpump','rollcure','thermline','uvline']){
  const c=tools[id];assert.ok(c,id);
  const data=c.calc(Object.fromEntries(c.fields.map(f=>[f.k,f.def])));
  assert.ok(data.rows.length,id);
}

function classicGrid(groups){
  const rows=[[pump.name,'工具',pump.id,'涂布工艺助手 · 参数表 1','',w.APP_VERSION.v,'字段标识'],
    ['hint','','','','','',''],
    ['输入参数','单位','第 1 组','第 2 组','第 3 组','填写说明','参数键']];
  pump.fields.forEach(f=>{
    rows.push([f.label,f.unit||'',groups[0]?.[f.k]??'',groups[1]?.[f.k]??'',groups[2]?.[f.k]??'','',f.k]);
  });
  return rows;
}
function wideGrid(n){
  const header=['输入参数','单位',...Array.from({length:n},(_,i)=>'第 '+(i+1)+' 组'),'参数键'];
  const rows=[[pump.name,'工具',pump.id,'涂布工艺助手 · 参数表 1','',w.APP_VERSION.v,'字段标识'],['wide'],header];
  pump.fields.forEach(f=>{
    rows.push([f.label,f.unit||'',...Array.from({length:n},(_,i)=>f.k==='speed'?25+i:defaults[f.k]),f.k]);
  });
  return rows;
}
function longGrid(n,bad){
  const rows=[['组名',...pump.fields.map(f=>f.k)]];
  for(let i=0;i<n;i++){
    const row=['L'+(i+1),...pump.fields.map(f=>f.k==='speed'?20+i:defaults[f.k])];
    if(bad&&bad.i===i)row[pump.fields.findIndex(f=>f.k===bad.k)+1]=bad.v;
    rows.push(row);
  }
  return rows;
}

const classic=E.parseGrid(pump,classicGrid([defaults,{...defaults,speed:40}]));
assert.equal(classic.length,2);
assert.equal(classic[0].data.rows.find(r=>r.k==='泵转速 n').v,'111.1');

assert.throws(()=>E.parseGrid(pump,classicGrid([defaults,{...defaults,solid:110}])),/第 2 组/);
const badClassic=E.validatePending(pump,E.inspectClassic(pump,classicGrid([defaults,{...defaults,speed:''}]),'参数录入').pending);
assert.equal(badClassic.groups.length,1);
assert.equal(badClassic.issues.length,1);
assert.equal(badClassic.issues[0].sheet,'参数录入');
assert.equal(badClassic.issues[0].cell,'D5');
assert.match(badClassic.issues[0].reason,/请填写/);
assert.equal(badClassic.issues[0].group,'第 2 组');

const wide=E.inspectSheets(pump,[{name:'宽表',grid:wideGrid(12)}]);
assert.equal(wide.format,'wide');
assert.equal(wide.pending.length,12);
const wideRun=E.validatePending(pump,wide.pending);
assert.equal(wideRun.groups.length,12);
assert.equal(wideRun.issues.length,0);

const long=E.inspectSheets(pump,[{name:'长表',grid:longGrid(120,{i:7,k:'speed',v:'abc'})}]);
assert.equal(long.format,'long');
assert.equal(long.pending.length,120);
const longRun=E.validatePending(pump,long.pending);
assert.equal(longRun.groups.length,119);
assert.equal(longRun.issues.length,1);
assert.equal(longRun.issues[0].sheet,'长表');
assert.equal(longRun.issues[0].row,9);
assert.equal(longRun.issues[0].group,'L8');
assert.match(longRun.issues[0].reason,/有效数字|请填/);

(async()=>{
  const pending=E.inspectSheets(pump,[{name:'长表',grid:longGrid(120)}]).pending;
  let ticks=0,cancel=false;
  const ran=await E.runChunks(pump,pending,{chunk:12,cancelled:()=>cancel,onProgress:p=>{ticks++;if(p.done>=24)cancel=true;}});
  assert.equal(ran.cancelled,true);
  assert.ok(ran.groups.length>=24&&ran.groups.length<120);
  assert.ok(ticks>=2);

  const full=await E.runChunks(pump,pending,{chunk:15});
  assert.equal(full.cancelled,false);
  assert.equal(full.groups.length,120);
  const stats=E.summarize(full.groups);
  const rpm=stats.find(s=>s.k==='泵转速 n');
  assert.ok(rpm.n===120);
  const xs=full.groups.map(g=>Number(g.data.rows.find(r=>r.k==='泵转速 n').v));
  const mean=xs.reduce((s,x)=>s+x,0)/xs.length;
  const sd=Math.sqrt(xs.reduce((s,x)=>s+(x-mean)**2,0)/(xs.length-1));
  assert.ok(Math.abs(rpm.mean-mean)<1e-9);
  assert.ok(Math.abs(rpm.sd-sd)<1e-9);
  assert.equal(rpm.min,Math.min(...xs));
  assert.equal(rpm.max,Math.max(...xs));
  const spiked=full.groups.map((g,i)=>i===0?{...g,data:{...g.data,rows:g.data.rows.map(r=>r.k==='泵转速 n'?{...r,v:'9999'}:r)}}:g);
  const flagged=E.summarize(spiked).find(s=>s.k==='泵转速 n');
  assert.ok(flagged.outliers.some(o=>o.n===9999));
  const svg=E.svgChart(stats,'泵转速 n\trpm','light');
  assert.match(svg,/<svg/);
  assert.match(svg,/均值/);

  w.Projects={scope:()=>'',live:()=>null};
  E.saveBatch('pump',{groups:full.groups.map(g=>({index:g.index,name:g.name,cells:g.cells,data:g.data})),stats,time:new Date().toISOString()});
  const kept=E.loadBatch('pump');
  assert.equal(kept.groups.length,120);
  assert.equal(kept.calcId,'pump');
  w.Projects={scope:()=>'proj-2',live:()=>({name:'二号工程'})};
  assert.equal(E.loadBatch('pump'),null);
  E.saveBatch('pump',{groups:[{index:0,name:'第 1 组',cells:{},data:{rows:[]}}]});
  assert.equal(E.loadBatch('pump','proj-2').groups.length,1);
  assert.equal(E.loadBatch('pump','draft').groups.length,120);
  E.clearBatch('pump','proj-2');
  assert.equal(E.loadBatch('pump','proj-2'),null);

  const over=E.inspectSheets(pump,[{name:'宽表',grid:wideGrid(12)}]);
  assert.ok(over.pending.length<=E.MAX_GROUPS);
  assert.equal(E.MAX_GROUPS,200);
  console.log('batch-xlsx-v17: 120-group calc, cell-level report, cancel, stats, persistence passed');
})().catch(e=>{console.error(e);process.exit(1);});
