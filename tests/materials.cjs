'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')();
const {rows,find}=w.MaterialLibrary;
const {choices,transfer,payload}=w.MaterialTools;
const tools=Object.fromEntries(w.CALCS.map(t=>[t.id,t]));
const defaults=id=>Object.fromEntries(tools[id].fields.map(f=>[f.k,f.def]));
const run=(id,v)=>tools[id].calc({...defaults(id),...v});
const result=(id,v,k)=>run(id,v).rows.find(row=>row.k===k).v;
const close=(x,y,eps=1e-7)=>assert.ok(Math.abs(Number(x)-y)<=eps,x+' ≠ '+y);
const secure=url=>assert.equal(new URL(url).protocol,'https:');
const unique=new Set();
let count=0;
for (const r of rows){
  if(r.cas){
    const digits=r.cas.replaceAll('-','').split('').reverse().map(Number);
    assert.equal(digits.slice(1).reduce((sum,d,i)=>sum+(i+1)*d,0)%10,digits[0],r.cas);
    assert.ok(!unique.has(r.cas));
    unique.add(r.cas);
    assert.equal(find(r.cas)[0],r);
  }
  assert.ok(r.limit&&r.name&&r.source&&r.use);
  secure(r.url);
  for (const [key,tuple] of Object.entries(r.props||{})){
    assert.ok(w.MATERIAL_FIELDS[key],key);
    const [value,condition,source,url]=tuple;
    assert.ok(tuple.length===4&&value!==null&&value!==''&&condition&&source,r.name+' '+key);
    assert.ok(typeof value==='string'||Number.isFinite(value));
    secure(url);
    ++count;
  }
}
assert.equal(rows.length,800);
assert.equal(count,1047);
assert.equal(find('BA').length,2);
assert.equal(find('PMA').length,1);
assert.equal(find('PM')[0].cas,'107-98-2');
assert.equal(find('DPMA')[0].rho,.974);
assert.equal(find('DPMA')[0].props.rho[1],'25 ℃');
assert.equal(find('PMA')[0].props.rhoAlt[0],.963);
assert.equal(find('EEP')[0].props.bp[0],'165–172');
assert.equal(find('EEP')[0].dry,true);
assert.equal(find('NMP')[0].hv,448.4);
assert.equal(find('NMP')[0].bp,203.85);
assert.equal(find('nBA',w.SOLVENTS)[0].lel,1.2);
assert.equal(find('nBA',w.SOLVENTS)[0].props.lelAlt[0],1.7);
assert.equal(w.SOLVENTS.filter(s=>s.dry).length,40);
assert.equal(w.SOLVENTS.filter(s=>s.safety).length,57);
assert.equal(w.SOLVENTS.filter(s=>s.lhv).length,37);
assert.equal(w.SOLVENTS.filter(s=>s.props.kb).length,3);
for(const s of w.SOLVENTS.slice(0,14)){
  for (const k of ['rho','ev','bp','vis','st','eps','vp','hsp','mw','mp','cp']) assert.ok(s.props[k],s.name+' '+k);
  if(s.id!=='water') for(const k of ['fp','lel','uel','lhv']) assert.ok(s.props[k]);
  assert.ok(s.props.hv||s.props.hvRef);
}
for (const p of w.CHEM_PRODUCTS){
  if(p.related) for(const cas of p.related)assert.ok(unique.has(cas));
  else {secure(p.url);assert.ok(p.kv.length&&p.limit&&p.source);}
  if(p.eew)assert.ok(p.kv.find(([k])=>k==='环氧当量')[1].includes(p.eew.join('–')));
}
assert.equal(w.CHEM_PRODUCTS.filter(r=>r.grade).length,645);
assert.equal(w.HARDENERS.length,15);
assert.equal(w.CHEM_MONOMERS.filter(r=>r.props.tg).length,26);
assert.ok(!choices.some(c=>c.r.cas==='112-55-0'&&c.tool==='tg'));
let links=0;
for(const c of choices){
  secure(c.url);
  const tool=tools[c.tool],v=payload(c);
  for(const [k,value] of Object.entries(v)){
    const f=tool.fields.find(f=>f.k===k);
    assert.ok(f,c.r.name+' '+c.tool+' '+k);
    if(f.type==='select')assert.ok(f.options.some(([option])=>String(option)===String(value)),k);
    if(f.when)assert.ok(f.when({...defaults(c.tool),...v}),c.tool+' '+k);
  }
  if(c.r.ncoRange&&c.tool==='pu'){
    assert.equal(v.nco,'');
    assert.throws(()=>run('pu',v));
    v.nco=c.r.ncoRange[0];
  }
  if(c.r.eew&&c.tool==='epoxy'){
    assert.equal(v.eew,'');
    assert.throws(()=>run(c.tool,v));
    v.eew=c.r.eew[0];
  }
  const blanks=Object.keys(v).filter(k=>v[k]===''&&tool.fields.find(f=>f.k===k).type!=='text');
  if(blanks.length){
    assert.throws(()=>run(c.tool,v));
    for(const k of blanks)v[k]=defaults(c.tool)[k];
  }
  if(c.tool==='solid'&&v.c0<30){
    assert.throws(()=>run(c.tool,v));
    v.c1=v.c0/2;
  }
  const output=run(c.tool,v);
  assert.ok(output.rows.length>0);
  assert.doesNotMatch(JSON.stringify(output.rows),/NaN|Infinity|undefined/);
  ++links;
}
for (const s of w.SOLVENTS){
  assert.ok(s.rho>0&&s.mw>0);
  if(s.props.ev) assert.ok(s.rer>0);
  else assert.equal(s.rer,null);
  const id=s.id;
  if(s.dry){
    const p=tools.drying.presets.map[id];
    assert.ok(Number.isFinite(p.bp)&&p.cp>0&&p.hv>0);
    const heat=result('drying',{...p,preset:id,mass:3600,web:0,loss:0,tin:20},'总热负荷（含损失）');
    close(heat,p.cp*(p.bp-20)+p.hv,.0051);
  }else assert.equal(tools.drying.presets.map[id],undefined);
  if(!s.safety)continue;
  const mass=s.lel*s.mw/2.445;
  const data=run('solvmix',{rows:'2',s1:id,p1:50,s2:id,p2:50});
  close(data.mixture.rho,s.rho);
  close(data.mixture.lelMix,s.lel);
  close(data.mixture.mwComb,s.mw);
  close(result('oven',{solv:id,basis:'amb'},'LEL 质量浓度'),mass,.0051);
  close(result('rto',{solv:String(w.SOLVENTS.indexOf(s))},'LEL 质量浓度'),mass,.0051);
  const res=run('residual',{solvent:id,wet:100,speed:10,width:1000,solid:50});
  assert.equal(+res.rows.find(x=>x.k==='25% LEL 参考风量').v,Math.ceil(30000/.25/mass));
}
const input={rows:'2',s1:'tol',s2:'ea',p1:92.1384,p2:88.1051};
const mix=run('solvmix',input).mixture;
close(mix.lelMix,2/(1/1.1+1/2));
close(mix.rho,(92.1384+88.1051)/(92.1384/.8669+88.1051/.9006));
const out=Object.fromEntries(transfer(mix).map(a=>[a.tool,a.values]));
close(out.solid.rhoS,mix.rho);
const v={...defaults('oven'),...out.oven,basis:'amb',pct:.25};
assert.equal(result('rto',out.rto,'LEL 质量浓度'),result('oven',v,'LEL 质量浓度'));
const {io}=tools.oven;
const sheet=io.exportGrid(v).grid;
const meta=sheet.find(row=>row[0]==='风量参数 v3');
meta[6]=JSON.stringify(JSON.parse(meta[6]).reverse());
const restored=io.parseGrid(sheet).values;
for(const k of Object.keys(out.oven))assert.equal(restored[k],v[k]);
meta.splice(0,meta.length,'风量参数 v2','amb',.25,1,'mix',0,1,2,3,4,5,0,6);
const old=io.parseGrid(sheet).values;
const valid=w.SOLVENTS.filter(s=>s.safety);
for(const [i,id] of ['ea','mek','npa','cyc','tol','bac'].entries()){
  assert.equal(old['mp'+valid.findIndex(s=>s.id===id)],i+1);
}
meta[11]=1;
assert.throws(()=>io.parseGrid(sheet));
const wetMix=run('solvmix',{...input,s2:'water'}).mixture;
assert.equal(transfer(wetMix).length,1);
assert.equal(transfer(wetMix)[0].tool,'solid');
assert.throws(()=>run('drying',{hv:0}));
assert.throws(()=>run('units',{kind:'nco',val:0}));
close(result('units',{kind:'kg',val:9.67,rho:.967},'体积'),10);
close(result('units',{kind:'liter',val:10,rho:.967},'质量'),9.67);
close(result('units',{kind:'mol',val:132.1577,mw:132.1577},'物质的量'),1);
close(result('units',{kind:'nco',val:21},'NCO 当量'),200);
close(result('epoxy',{basis:'eew',eew:190,ahew:60},'固化剂 phr'),31.58);
// 独立核算五组热负荷，保留原厂商品馏程。
const row=cas=>w.SOLVENTS.find(s=>s.cas===cas);
for (const [cas,bp,cp,hv,range] of [
  ['1330-20-7',139.47,1.7299,336.8,'137–143'],
  ['6881-94-3',212.85,2.1183,323.1,'210–220'],
  ['590-01-2',145.5,1.92,303.9,'145–149'],
  ['763-69-9',166,1.9602,299.2,'165–172'],
  ['110-19-0',117.3,2.0671,309,'112–119']
]){
  const r=row(cas);
  assert.equal(r.props.bp[0],range);
  const c=choices.find(c=>c.tool==='drying'&&c.r===r);
  const p=payload(c);
  assert.deepEqual([p.bp,p.cp,p.hv],[bp,cp,hv]);
  close(result('drying',{...p,tin:25,mass:100,web:0,loss:0},'总热负荷（含损失）'),(cp*(bp-25)+hv)/36,.0051);
}
for(const s of w.SOLVENTS)for(const [key,refs] of Object.entries(s.heatRefs)){
  assert.ok(s.props[key]);
  for(const [label,url] of refs){assert.ok(label);secure(url);}
}
const power='VOC 释热功率';
for(const [cas,h,model] of [['2807-30-9',28100,false],['108-10-1',34746,false],['6881-94-3',27100,true],['763-69-9',25700,true]]){
  const s=row(cas);
  const rto={solv:String(w.SOLVENTS.indexOf(s)),mass:36,lhv:0};
  const oven={solv:s.id,rows:'1',ow1:1,ov1:10,og1:100,os1:.4};
  const opt={heatMode:'estimate'};
  if(model){
    assert.equal(s.lhv,null);
    assert.equal(result('rto',rto,power),'未提供可比热值');
    assert.equal(result('oven',oven,'估算低位热负荷'),'缺少可比低位热值');
    assert.equal(result('rto',rto,'LEL 质量浓度'),result('rto',{...rto,...opt},'LEL 质量浓度'));
  }else close(result('rto',rto,power),h/100,.051);
  close(result('rto',{...rto,...opt},power),h/100,.051);
  close(result('oven',{...oven,...opt},'估算低位热负荷'),h/100,.0051);
  close(result('rto',{...rto,...opt,lhv:22000},power),220);
}
const dpEep={rows:'2',s1:row('6881-94-3').id,p1:25,s2:row('763-69-9').id,p2:75};
for(const mode of ['known','estimate']){
  const mix=run('solvmix',{...dpEep,heatMode:mode}).mixture;
  const auto=mode==='estimate';
  assert.equal(mix.lhv,auto?26050:null);
  const dst=Object.fromEntries(transfer(mix).map(a=>[a.tool,a.values]));
  assert.equal(dst.oven.heatMode,mode);
  assert.equal(dst.rto.lhv,auto?26050:0);
  assert.equal(result('rto',{...dst.rto,mass:36},power),auto?'260.5':'未提供可比热值');
  const op={...defaults('oven'),...dst.oven};
  const grid=io.exportGrid(op).grid;
  const again=io.parseGrid(grid).values;
  assert.equal(again.heatMode,mode);
  assert.equal(result('oven',again,'估算低位热负荷'),result('oven',op,'估算低位热负荷'));
  if(auto)close(result('oven',again,'采用低位热值'),26050);
}
assert.equal(run('solvmix',{...dpEep,s2:'water',heatMode:'estimate'}).mixture.lhv,null);
// 新增材料逐项核验预设、参考值和带入字段，不以有效成分推断固含。
function pick(q,id){
  const r=find(q)[0];
  return choices.filter(c=>c.r===r&&c.tool===id).map(c=>payload(c));
}
for(const [q,rho,bp,cp,hv,h] of [
  ['正庚烷',.68,98.35,2.2419,317.1,44560],['THF',.89,65.85,1.7211,413.4,32311],
  ['DMF',.944,153,2.0297,578,24456],['PG',1.032,186.85,2.4956,683.4,21643],
  ['PnP',.88,149,1.98,369,30000],['DPnP',.916,213,1.94,265,29700],['TPM',.962,243,2.12,210,27800]
]){
  const r=find(q)[0], [p]=pick(q,'drying');
  assert.deepEqual([r.rho,p.bp,p.cp,p.hv,r.lhv],[rho,bp,cp,hv,h]);
  close(result('rto',{...pick(q,'rto')[0],mass:36},power),h/100,.051);
  close(result('units',{...pick(q,'units')[1],val:10},'质量'),rho*10);
}
assert.equal(pick('正庚烷','units').at(-1).val,.389);
const unitRows=[...new Set(choices.filter(c=>c.tool==='units').map(c=>c.r))];
for(const q of ['106912','GMA','BYK-028','DPnP','DMF'])assert.equal(find(q,unitRows)[0],find(q)[0]);
assert.equal(find('不存在的牌号',unitRows).length,0);
assert.equal(pick('PnP','units').at(-1).val,2.4);
assert.equal(pick('DPnP','units').at(-1).val,3.9);
assert.equal(find('TPM')[0].props.lelAlt[0],1.1);
assert.equal(find('EEP')[0].props.fireHeat[0],32);
for(const [q,tg] of Object.entries({iBA:-24,tBA:50,HPA:-7,tBMA:107,HPMA:73,CHMA:110,IBOMA:150,BzMA:54,GMA:46,VAM:30})){
  const [a,b]=pick(q,'tg');
  assert.deepEqual([a.tg1,b.tg2],[tg,tg]);
  assert.ok(pick(q,'units').some(p=>p.kind==='mol'&&p.mw>0));
}
close(result('tg',{...pick('GMA','tg')[0],...pick('IBOMA','tg')[1],w1:50},'共聚物 Tg'),90.7);
for(const [grade,rho] of [['BYK-333',1.04],['DISPERBYK-180',1.08],['BYK-028',1.045],['DISPERBYK-110',1.025]]){
  const r=find(grade)[0];
  assert.equal(r.kind,'助剂');
  assert.equal(choices.filter(c=>c.r===r&&c.tool==='units').length,2);
  assert.ok(!choices.some(c=>c.r===r&&['glue','glueuse','solid'].includes(c.tool)));
  close(result('units',{...pick(grade,'units')[1],val:10},'质量'),rho*10);
}
assert.equal(links,4460);
assert.equal(new Set(choices.map(c=>c.tool)).size,32);
console.log('物性校验通过。'+count+' 个来源字段，'+links+' 个材料带入选项，32 项工具，混合跨页与新旧表往返通过。');
