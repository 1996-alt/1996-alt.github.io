'use strict';
// 运行 node tests/calculators-core.cjs。只用示例向量，不操作浏览器或联网。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/calculators.min.js'),'utf8'), {window});
const tools = new Map(window.CALCS.map(c => [c.id, c]));
assert.equal(tools.size, 23);
const baseline = id => Object.fromEntries(tools.get(id).fields.map(f => [f.k, f.def]));
const run = (id, v) => tools.get(id).calc({...baseline(id), ...v}).rows;
const result = (id, k, values, unit) => {
  const r = run(id,values).find(row => row.k === k && (!unit || row.u === unit));
  assert.ok(r, id + ' ' + k + ' ' + (unit || ''));
  return r.v;
};
let checks = 0;
const tested = new Set();
function expect(id, k, expected, v = {}, unit, tolerance = 1e-8) {
  const got = Number(result(id,k,v,unit));
  assert.ok(Math.abs(got - expected) <= tolerance, id + ' ' + k + ' ' + got + ' ≠ ' + expected);
  tested.add(id);
  checks++;
}
function reject(id, v) {
  assert.throws(() => run(id,v), undefined, id + ' 应拒绝越界或无效输入');
  checks++;
}
const roundTrip = (id,v) => {
  const {io} = tools.get(id);
  const output = io.exportGrid({...baseline(id),...v});
  return io.parseGrid(output.grid).values;
};
for (const [id,c] of tools) {
  assert.ok(run(id).length);
  const d = baseline(id);
  for (const f of c.fields) {
    if (f.type === 'text' || (f.when && !f.when(d))) continue;
    reject(id, {[f.k]:f.type === 'select' ? 'invalid_option' : NaN});
    if (f.min !== undefined) reject(id, {[f.k]:f.min - 1});
    if (f.max !== undefined) reject(id, {[f.k]:f.max + 1});
  }
}
for (const gap of [0,5,40]) {
  expect('roll','材料净重',67.5,{gap},'kg');
  expect('roll','材料体积',75,{gap},'L');
}
expect('roll','卷长 L',3000,{mode:'toL',diameter:Math.sqrt(76**2 + 4*3000*26.25/Math.PI)},'m');
reject('roll',{mode:'toL', diameter:76});
const film = {wet:50, rho:1.08, dryRho:1.35, solid:40};
expect('coat','湿涂料用量',54,film,'g/m²');
expect('coat','干涂布量 M',21.6,film,'g/m²');
expect('coat','干涂布量 M',2.16,film,'mg/cm²');
expect('coat','干膜厚度（按 ρd）',16,film,'µm');
expect('coat','等效体积固含（按干湿膜厚比）',32,film,'%');
expect('coat','湿膜厚度',50,{...film,mode:'toT',dry:21.6},'µm');
const line = {width:1200, speed:25, coat:21.6, rho:1.08, solid:40, waste:0};
expect('pump','供液流量 Q',1.5,line,'L/min');
expect('pump','净涂布质量流量',1.62,line,'kg/min');
expect('pump','供液流量 Q',1.8,{...line,waste:20},'L/min');
expect('pump','溶剂 / 稀释剂量',58.32,{...line,waste:20},'kg/h');
expect('pump','溶剂 / 稀释剂量',0,{...line,solid:100,waste:20},'kg/h');
expect('slot','供液流量 Q',1.5,line,'L/min');
expect('slot','狭缝压降 ΔP',3,{...line,gap: 200,lip: 9.6,visc:1000},'bar');
expect('slotwetpump','需求流量 Q',1500,{width:1.2,speed:25,wet:50},'mL/min（cc/min）');
expect('slotwetpump','所需泵速 n_req',38.27,{width:1.2,speed:25,wet:50,disp:40,eff:98},'rpm');
expect('airflow','风量 Q',3600,{mode:'toQ',shape:'rect',w:500,h:200,v:10},'m³/h');
expect('airflow','风速 v',10,{mode:'toV',shape:'rect',w:500,h:200,Q:3600},'m/s');
expect('airflow','动压 Pv',60,{mode:'toQ',v:10},'Pa');
expect('slotwetpump','所需泵速 n_req',75,{},'rpm');
expect('slotwetpump','需求流量 Q',750,{coverage:50},'mL/min（cc/min）');
const oven = {solv:'custom',basis:'amb',mw:100,lfl:0.01,pct:0.25,safety:1,rows:'1',ow1:1,ov1:10,og1:100,os1:0.5};
const rto = {customMode:'custom',mw:100,lel:1,limit:25,mass:30,exhaust:2934};
expect('oven','溶剂排量合计 S',30,oven,'kg/h');
expect('oven','安全排风量 Q0',2934,oven,'m³/h');
expect('oven','安全排风量 Q0',2688,{...oven,basis:'stp'},'Nm³/h');
expect('rto','控制线对应风量',2934,rto,'m³/h');
expect('rto','当前占 LEL 比例',25,rto,'%LEL');
assert.match(result('rto','判定',rto),/达到/);
assert.match(result('rto','VOC 释热功率',rto),/未提供/);
assert.match(result('oven','校核结论',{...oven,designQ:3000,safety:1.2}),/未达到/);
reject('rto',{solv:'13'});
for (const solv of ['mix','custom','ea']) {
  const v = {...oven,solv,safety:1.22,pct:0.135,designQ:3100,mp0:2};
  const restored = roundTrip('oven',v);
  for (const k of ['solv','safety','basis','pct','designQ']) assert.equal(restored[k],v[k]);
  assert.equal(result('oven','安全排风量 Q0',restored),result('oven','安全排风量 Q0',v));
}
expect('anilox','湿膜厚度',6,{mode:'vol',vol:10,transfer:60},'µm');
expect('anilox','网穴容积',1.55,{mode:'bcm',bcm:1},'cm³/m²');
expect('drying','总热负荷（含损失）',1,{mass:0,web:100,webCp:1,webDt:36,loss:0},'kW');
expect('tension','初始总张力 T₀',200,{},'N');
expect('tension','收卷转矩 M',42,{dNow:600},'N·m');
reject('tension',{dNow:75}); reject('tension',{dNow:601});
expect('roller','每日面积',61200,{},'m²/日');
expect('solid','需加稀释剂',0,{c1:45},'kg');
expect('solid','需加稀释剂',50,{},'kg');
reject('solid',{c1:60});
expect('voc','合计年排放',32.7,{},'t/a');
assert.equal(result('voc','与限值比较',{limit:45}),'等于输入限值');
expect('battery','按 N/P 需要的负极面密度',10,{np:1,areal:20,active:90,anActive:90,catCap:150,anCap:300},'mg/cm²');
expect('battery','按 N/P 需要的负极面密度',12,{np:1,areal:20,active:96,anActive:80,catCap:150,anCap:300},'mg/cm²');
expect('units','K',0,{kind:'temp',val:-273.15});
expect('units','℉',-40,{kind:'temp',val:-40});
expect('units','CFM',1,{kind:'flow',val:1.69901079552});
reject('units',{kind:'speed',val:-1});
expect('epoxy','固化剂 phr',20,{basis:'eew',eew:200,ahew:40});
expect('epoxy','固化剂 phr',20,{basis:'ev',ev:0.5,ahew:40});
expect('tg','共聚物 Tg',-54,{w1:100},'℃');
expect('tg','软单体 w₁',100,{mode:'inverse',target:-54},'%');
reject('tg',{mode:'inverse',target:120});
expect('bleed','加压后剩余流动时间',30,{tpress:50},'min');
assert.equal(result('bleed','相对溢胶指数',{tpress:50}),'不适用');
expect('peel','试样宽度上的实际力',9.807,{unit:'gf25',value:1000,width:25},'N');
expect('cost','每公斤干胶成本（含损耗）',55,{price:25,solid:50,loss:10});
expect('glue','反算 · 需补加',0,{rows:'1',target:50},'kg');
expect('glue','反算 · 需补加',25,{rows:'1',target:40,addType:'diluent'},'kg');
expect('glueuse','★ 每平米湿胶用量 W',54,{rows:'1',gr1:1,gf1:0.4,rhoDry:1.35,thick:16},'g/㎡');
reject('glueuse',{rows:'1',gr1:1,gf1:0});
const percent = tools.get('glueuse').io.parseGrid([['配比量','固含量系数'],[1,'1%'],[1,'60%']]);
assert.equal(percent.S,0.305);
assert.equal(roundTrip('glue',{}).rows,'2');
assert.equal(roundTrip('glueuse',{}).rows,'2');
assert.equal(tested.size,tools.size);
console.log('核心工具 '+tested.size+' 项，'+checks+' 个数值或边界校验通过。');
