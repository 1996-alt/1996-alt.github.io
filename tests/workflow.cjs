'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')(),P=w.ProcessLink,M=w.AnalysisModel,D=w.DecisionModel,E=w.Engineering,C=w.CoatingFlow;
const R=require('../assets/route-model.js');
const tools=Object.fromEntries(w.CALCS.map(x=>[x.id,x]));
const defaults=id=>Object.fromEntries(tools[id].fields.map(x=>[x.k,x.def]));
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' vs '+y);
const g={width:1200,speed:25,solid:40,rho:1.08,dryRho:1.35,basis:'film',amount:50,price:10,loss:5,mix:[['water',1]],area:1800};
const context={product:'光学膜',substrate:'PET',coating:'水性'};
const energy={mode:'meter',kw:45,electric:.8,start:0,gas:0,startGas:0,base:0,hour:0,fixed:0};
function calc(id,global,extra={}){
  const v=defaults(id);
  return tools[id].calc({...v,...P.propose(id,global,v).patch,...extra});
}
for(const yieldRate of [100,90,87.65])for(const loss of [0,5,17])for(const price of [0,10,12.34]){
  const input={...g,yieldRate,loss,price};
  const gross=1800/(yieldRate/100),net=gross*54/1000,total=net*(1+loss/100),cost=total*price;
  const d=P.derive(input),o=calc('order',input,{util:50,setup:0}).order,e=E.energy(input,energy);
  const r=calc('glue',input,{pricing:'on',price1:price,price2:price}).recipe;
  const m=M.compare(r,d);
  for(const x of [o,d.order,e,r,m]){
    close(x.gross??x.area,gross);close(x.net,net);close(x.total,total);
  }
  for(const x of [o.material,e.material,d.order.material,m.cost])close(x,cost);
  close(o.hours,gross/1800);close(e.hours,o.hours);
  close(D.sensitivity(input,5).base.cost,cost/1800);
  close(Number(calc('cost',input).rows.find(x=>x.k==='订单原料总成本').v),Number(cost.toFixed(2)));
  close(C.recipePatch(r).yieldRate,yieldRate);
  assert.equal(C.recipePatch(r).trialDemo,true);
  assert.equal(M.key(context,g),M.key(context,input));
}
assert.equal(P.derive(g).yieldRate,100);
assert.equal(calc('order',{...g,price:''}).order.material,undefined);
assert.throws(()=>E.energy({...g,price:''},energy));
for(const yieldRate of [0,101,'',null,Infinity,-.1])assert.throws(()=>P.derive({...g,yieldRate}));
assert.throws(()=>E.energy({...g,yieldRate:90},{...energy,yieldRate:100}));
for(const change of [{speed:24},{recipeKey:'other'},{trialDemo:true},{mix:[['ea',1]]}])
  assert.notEqual(M.key(context,g),M.key(context,{...g,...change}));
assert.notEqual(M.key(context,g),M.key({...context,substrate:'PI'},g));
const v={...defaults('capacity'),...P.propose('capacity',g).patch};
const cap={v,data:tools.capacity.calc(v)};
const f={factors:[{k:'speed',low:24,high:26},{k:'film',low:45,high:55}],reps:1,seed:37,centers:3,response:'dry'};
const p=E.design({...g,trialDemo:true},f,null,cap);
assert.equal(p.example,true);
assert.equal(E.effects(p,Array(7).fill(1)).leaders.length,0);
assert.equal(E.effects(p,p.rows.map(({code:[a,b]})=>10+a+b)).leaders.length,2);
assert.ok(E.sameChecks(p,null,{v:{...v}}));
assert.ok(!E.sameChecks(p,null,{v:{...v,tin:24}}));
assert.ok(!E.sameChecks(p,null,null));
const trial={context,batch:'TEST',speed:25,wet:50,dry:21.6,defect:1,width:1200,gap:100,flow:1500,time:'2026-01-01T00:00:00Z'};
const rows=D.trials([trial,{...trial,context:{...context,substrate:'PI'}},{...trial,example:true},{...trial,context:null}],context,R);
assert.equal(rows.matched.length,1);assert.equal(rows.other,1);assert.equal(rows.examples.length,1);assert.equal(rows.legacy.length,1);
// 两行等留膜比例的虚构对照。低价端超过需热上限，另一端通过。
const pair=tools.glue.calc({...defaults('glue'),rows:'2',densityMode:'mass',identify:'on',c1:'resin',c2:'resin',s1:50,s2:50,w1:50,w2:50,species1:'ea',species2:'water'}).recipe;
const basis={dry:21.6,area:1000,yieldRate:100,loss:0,width:1200,speed:25,tin:25};
const opt={...basis,min:50,max:50,lines:[{price:15,min:10,max:90},{price:10,min:10,max:90}]};
const pool=E.candidates({recipe:pair,opt});
const ranked=E.rank(pool,basis,{cost:50,power:50,dist:0,visc:0,mass:0,maxHeat:10,measured:{}});
assert.equal(pool.length,21);
assert.ok(ranked.ok.length>0&&ranked.excluded.length>0);
close(ranked.ok.find(x=>x.item.shares[0]===90).out.cost,626.4);
assert.ok(ranked.ok.every(x=>x.out.power<=10));
console.log('27 组订单跨模块对账、空值与边界、试验隔离、示例、DOE 零效应与并列、有效输入复核通过。');
