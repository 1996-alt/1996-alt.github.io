'use strict';
const assert=require('node:assert/strict');
const w=require('./load-materials.cjs')({crypto:require('node:crypto').webcrypto,CoatingRoute:require('../assets/route-model.js')});
const M=w.ProjectModel,E=w.Engineering,A=w.AnalysisModel;
const context={product:'光学膜',substrate:'PET',coating:'水性'};
const g={basis:'film',width:1200,speed:25,solid:40,rho:1.08,dryRho:1.35,amount:50,mix:[['water',1]]};
const cfg={response:'defect',seed:14,reps:1,centers:3,factors:[{k:'speed',low:22,high:28},{k:'film',low:45,high:55}]};
const x=M.newDesign(E.design(g,cfg),cfg),key=A.key(context,g);
const input=i=>({...x.plan.rows[i].x,batch:'SAMPLE-'+i,value:i===2?0:1});
assert.equal(x.points.length,7);
assert.throws(()=>M.recordPoint(x,0,{...input(0),value:''}));
assert.throws(()=>M.recordPoint(x,0,{...input(0),value:101}));
assert.throws(()=>M.recordPoint(x,0,{...input(0),solid:101}));
const deviation={...input(0),speed:25.01};
M.recordPoint(x,0,deviation);
assert.equal(M.pointValues(x)[0],null);
assert.throws(()=>M.recordPoint(x,1,{...input(1),batch:deviation.batch}));
for(let i=1;i<7;i++)M.recordPoint(x,i,input(i));
assert.equal(x.result,null);
M.recordPoint(x,0,{...deviation,review:true,reason:'TEST'});
assert.ok(x.result&&M.pointValues(x)[2]===0);
const v={...cfg,response:'peel'},peel=M.newDesign(E.design(g,v),v);
assert.throws(()=>M.recordPoint(peel,0,input(0)),/测试条件/);
M.recordPoint(peel,0,{...input(0),test:'TEST'});
const qdata={metric:'defect',text:'1 1 1 1 1 1 1 1 1 1 12',low:0,high:5},q=A.quality(qdata);
const issues=M.signals(q),t=issues.at(-1);
assert.equal(t.flags.length,3);
assert.throws(()=>M.review(t,q,{action:'TEST',close:true}));
assert.throws(()=>M.review(t,q,{action:'TEST',retest:7,close:true}));
assert.throws(()=>M.review(t,q,{action:'TEST',retest:110},'defect'));
M.review(t,q,{action:'TEST',retest:7});
M.review(t,q,{action:'TEST',retest:0,close:true});
assert.equal(t.log[1].status,'已复核');
const meta={id:M.id(),created:M.now(),updated:M.now(),context,name:'TEST',line:'',stage:'立项',rev:1};
const c=w.MaterialTools.choices[0];
const state={g,next:1,plans:[],tools:{$map:[[c.tool,{values:{},refs:{active:[{c,values:{}}]}}]]},
  runs:{$map:[[key,{condition:g,doe:x,pastDesigns:[peel]}]]},batches:[{id:M.id(),time:M.now(),g,input:qdata,issues}]};
const data=M.encode({schema:M.schema,meta,state,trials:[],route:null});
const copy=M.decode(M.encode(M.decode(data)));
assert.equal(copy.state.tools.get(c.tool).refs.active[0].c,c);
assert.equal(copy.state.runs.get(key).doe.points[0].log.length,2);
assert.equal(copy.state.batches[0].issues[0].log[1].value,0);
assert.equal(copy.state.runs.get(key).doe.result.conclusion,x.result.conclusion);
for(const change of [
 a=>a.meta.context.substrate='PI',
 a=>a.state.g.refs=[['TEST','file:///test']],
 a=>a.state.runs.$map[0][1].doe.points[0].id='D00',
 a=>a.state.runs.$map[0][1].doe.points[1].log[0].batch=deviation.batch,
 a=>a.state.runs.$map[0][1].doe.config.seed=37,
 a=>a.state.batches[0].issues[0].log[1].value=8,
 a=>a.state.trialDraft={values:null},
 a=>a.schema='old',
 a=>a.trials.push({context:{...context,coating:'UV'}})
]){
 const a=JSON.parse(data);change(a);assert.throws(()=>M.decode(JSON.stringify(a)),String(change));
}
console.log('工程项目、DOE 批次与偏差、异常复核、材料引用和导入校验通过');
