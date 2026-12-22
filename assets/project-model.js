// 每个工程单独写入一个本机键。临时工作区沿用原有路线和试验存储。
(()=>{
  'use strict';
  const w=window,P=w.ProcessLink,A=w.AnalysisModel,E=w.Engineering;
  const prefix='coating.project.v14.',schema='coating-project/14';
  const tools=new Map(w.CALCS.map(t=>[t.id,t]));
  const check=(ok,msg='项目数据格式无效，未修改原记录。')=>{if(!ok)throw Error(msg);};
  const id=()=>w.crypto.randomUUID();
  const now=()=>new Date().toISOString();
  const uid=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x);
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
  const nonempty=x=>typeof x==='string'&&x.trim().length>0;
  const stages=['立项','试验中','待复核','已完成','已归档'];
  function validateMeta(m){
    check(typeof m.line==='string'&&m.line.length<=40&&uid(m.id)&&nonempty(m.name)&&m.name.length<=50&&stages.includes(m.stage)&&date(m.created)&&date(m.updated));
    check(w.CoatingRoute.validContext(m.context)&&Number.isSafeInteger(m.rev)&&m.rev>0);
  }
  const safeUrl=v=>typeof v==='string'&&/^https:\/\/[^\s/]+(?:\/|$)/i.test(v);
  const sources=v=>Array.isArray(v)&&v.every(x=>Array.isArray(x)&&x.length===2&&safeUrl(x[1]));
  function condition(g){
    check(object(g));
    check(['film','dry','wet'].includes(g.basis));
    if(g.range)check(Array.isArray(g.range)&&g.range.length===2);
    P.derive(g);
    if(g.mix)check(Array.isArray(g.mix)&&g.mix.length<=5&&g.mix.every(([k,n])=>w.SOLVENTS.some(s=>s.id===k&&s.dry)&&Number.isFinite(n)&&n>0));
    if(g.refs)check(sources(g.refs));
    if(g.url)check(safeUrl(g.url));
  }
  function newDesign(plan,config){
    return {id:id(),created:now(),plan,config,points:plan.rows.map(row=>({id:row.id,log:[]})),text:'',mode:'manual'};
  }
  const actualKeys=(plan,row)=>Object.keys(row.x).filter(k=>row.x[k]!=null&&!(k==='film'&&plan.response==='wet'));
  function measurement(design,index,data){
    const row=design.plan.rows[index],response=design.plan.response;
    check(row&&design.points[index]?.id===row.id,'试验点不匹配。');
    const number=(k,label,min,max=Infinity)=>{
      const raw=data[k],x=Number(raw);
      check(raw!=null&&String(raw).trim()!==''&&Number.isFinite(x)&&x>=min&&x<=max,'请核对「'+label+'」。');
      return x;
    };
    const batch=String(data.batch||'').trim();
    check(batch&&batch.length<=60,'请填写试验批次。');
    check(!design.points.some((p,i)=>i!==index&&p.log.at(-1)?.batch===batch),'该批次已用于另一点，请使用唯一批次。');
    const actual={},deviations=[];
    for(const k of actualKeys(design.plan,row)){
      actual[k]=number(k,E.factors[k],Number.MIN_VALUE,k==='solid'?100:Infinity);
      const diff=actual[k]-row.x[k];
      if(Math.abs(diff)>1e-9*Math.max(1,row.x[k]))deviations.push({k,diff});
    }
    const value=number('value',E.responses[response],0,response==='defect'?100:Infinity);
    if(['visc','peel'].includes(response))check(nonempty(data.test),'黏度或剥离力需填写测试条件。');
    const reason=String(data.reason||'').trim();
    return {batch,actual,value,deviations,reason,test:String(data.test||''),time:now(),
      accepted:!deviations.length||!!(data.review&&reason)};
  }
  function pointValues(x){
    return x.points.map(p=>p.log.at(-1)).map(m=>m?.accepted?m.value:null);
  }
  function recordPoint(x,index,data){
    const m=measurement(x,index,data);
    x.points[index].log.push(m);
    const values=pointValues(x);
    x.mode='points';x.text=values.map(v=>v??'').join('\n');x.result=null;
    if(values.every(v=>v!=null))x.result=E.effects(x.plan,values);
    return m;
  }
  function signals(q){
    return [...new Set([...q.out,...q.signals,...q.jumps])].sort((a,b)=>a-b).map(i=>({
      i,value:q.x[i-1],flags:[q.out.includes(i)&&'超规格',q.signals.includes(i)&&'单值越界',q.jumps.includes(i)&&'极差越界'].filter(Boolean),log:[]
    }));
  }
  function review(issue,q,data,metric){
    const action=String(data.action||'').trim(),defect=String(data.defect||'').trim();
    check(action,'请填写处理或复核说明。');
    const raw=String(data.retest??'').trim(),value=raw===''?null:Number(raw);
    check(value==null||Number.isFinite(value),'复测读数无效。');
    if(value!=null&&metric&&metric!=='other'){
      check(value>=0&&(!['defect','solid'].includes(metric)||value<=100),'请核对复测读数及单位。');
    }
    const within=value==null||q.low==null&&q.high==null?null:(q.low==null||value>=q.low)&&(q.high==null||value<=q.high);
    if(data.close)check(value!=null&&within!==false,'关闭前需要复测，超规格的复测不能关闭。');
    const status=data.close?'已复核':value==null?'待复测':'待复核';
    const event={action,defect,value,within,status,time:now()};
    issue.log.push(event);return event;
  }
  function snapshot(k,x){
    if(x instanceof Map)return {$map:[...x]};
    if(k==='c'&&x?.r&&x.tool)return {$choice:[x.tool,x.r.name,x.label,x.url]};
    if(typeof x==='number'&&!Number.isFinite(x))return {$num:String(x)};
    return x;
  }
  function revive(k,x){
    check(!['__proto__','prototype','constructor'].includes(k));
    if(!object(x))return x;
    if(Object.hasOwn(x,'$map')){check(Array.isArray(x.$map));return new Map(x.$map);}
    if(Object.hasOwn(x,'$num')){check(['NaN','Infinity','-Infinity'].includes(x.$num));return Number(x.$num);}
    if(Object.hasOwn(x,'$choice')){
      const [tool,name,label,url]=x.$choice;
      const c=w.MaterialTools.choices.find(c=>c.tool===tool&&c.r.name===name&&c.label===label&&c.url===url);
      check(c,'资料版本不匹配，无法恢复材料引用。');return c;
    }
    return x;
  }
  function encode(doc){
    return JSON.stringify(doc,(k,x)=>{
      if(k==='cache'&&x instanceof Map)return {$map:[...x].map(([key,t])=>[key,{v:t.v}])};
      if(k==='energy'||k==='pending')return;
      if(k==='ranking'&&x?.settings)return {ids:x.ids,settings:x.settings,basis:x.basis,snapshot:x.snapshot,from:x.from?{id:x.from.id}:null};
      if(k==='comparison'&&x?.plans)return true;
      if(k==='optimized'&&x?.plan)return {plan:{id:x.plan.id},basis:x.basis};
      if(k==='quality'&&x?.input)return {...x,result:undefined};
      if(k==='cap'&&x?.v&&x.data)return {v:x.v};
      return snapshot(k,x);
    });
  }
  function restoreFlow(flow){
    if(!flow)return;
    if(flow.last)check(typeof flow.last.text==='string');
    check(flow.cache instanceof Map);
    for(const [name,t] of flow.cache){
      check(['window','capacity','glue'].includes(name)&&object(t.v));
      t.data=tools.get(name).calc(t.v);
    }
  }
  function restoreDesign(x,g){
    check(uid(x.id)&&date(x.created)&&Array.isArray(x.points)&&x.config);
    const {env,cap}=x.plan;
    if(cap)cap.data=tools.get('capacity').calc(cap.v);
    const plan=E.design(g,x.config,env?tools.get('window').calc(env.v).envelope:undefined,cap);
    check(plan.rows.length===x.points.length&&plan.response===x.plan.response&&plan.seed===x.plan.seed&&plan.reps===x.plan.reps&&plan.centers===x.plan.centers&&plan.example===x.plan.example,'试验设计版本或响应不匹配。');
    check(['points','manual'].includes(x.mode)&&typeof x.text==='string'&&x.plan.rows.length===plan.rows.length);
    const used=new Set();
    x.plan.rows.forEach((r,i)=>check(r.id===plan.rows[i].id&&Object.keys(E.factors).every(k=>r.x[k]===plan.rows[i].x[k]),'试验计划与归档条件不一致。'));
    x.plan=plan;
    for(const [i,p] of x.points.entries()){
      check(p.id===plan.rows[i].id&&Array.isArray(p.log));
      if(p.log.length){
        const batch=p.log.at(-1).batch;check(!used.has(batch));used.add(batch);
      }
      for(const m of p.log){
        check(date(m.time)&&object(m.actual));
        const expected=measurement({...x,points:x.points.map(p=>({id:p.id,log:[]})),plan},i,{...m.actual,...m,review:m.accepted});
        check(expected.accepted===m.accepted&&expected.value===m.value&&expected.batch===m.batch);
        m.actual=expected.actual;
        m.deviations=expected.deviations;
      }
    }
    if(x.manual?.result)x.manual.result=E.effects(plan,A.parse(x.manual.text));
    if(x.mode==='points'){
      const ys=pointValues(x);x.text=ys.map(v=>v??'').join('\n');
      x.result=ys.every(v=>v!=null)?E.effects(plan,ys):null;
    }else if(x.result)x.result=E.effects(plan,A.parse(x.text));
  }
  function decode(json){
    const doc=JSON.parse(json,revive);
    check(doc?.schema===schema,'只接受 V14 工程项目文件。');
    const {meta,state:s,trials,route}=doc;
    validateMeta(meta);condition(s.g);
    check(s.runs instanceof Map&&s.tools instanceof Map&&Array.isArray(s.plans)&&s.plans.length<=4);
    check(Number.isSafeInteger(s.next)&&s.next>0&&s.plans.every(p=>Number.isSafeInteger(p.id)&&p.id>0&&p.id<s.next));
    if(s.filter)check(['matched','legacy','examples'].includes(s.filter.scope));
    for(const d of [s.routeDraft,s.trialDraft])if(d)check(Array.isArray(d.values)&&d.values.every(x=>typeof x==='string'));
    if(s.routeDraft)check(s.routeDraft.values.length===Object.keys(w.CoatingRoute.fields).length&&typeof s.routeDraft.route==='string');
    if(s.trialDraft)check(s.trialDraft.values.length===10);
    if(s.batches)check(Array.isArray(s.batches));
    function restoreRoute(r){
      check(w.CoatingRoute.sameContext(r.context,meta.context)&&nonempty(r.context.route)&&date(r.generated_at)&&uid(r.run_id));
      r.results=w.CoatingRoute.calculate(r.inputs);
    }
    if(s.trialDraft?.plan)restoreRoute(s.trialDraft.plan);
    if(s.measured)check(s.measured instanceof Map);
    check(Array.isArray(trials)&&trials.every(t=>w.CoatingRoute.sameContext(t.context,meta.context)&&(!t.plan||w.CoatingRoute.sameContext(t.plan.context,meta.context))));
    check(!w.DecisionModel.trials(trials,meta.context,w.CoatingRoute).invalid);
    if(route)restoreRoute(route);
    for(const t of trials)if(t.plan){restoreRoute(t.plan);check(t.run_id===t.plan.run_id);}
    for(const [k,d] of s.tools){
      check(tools.has(k)&&object(d.values)&&Array.isArray(d.refs?.active));
      if(d.refs.mixNote)check(object(d.refs.mixNote.values));
      for(const a of d.refs.active)check(a.c?.tool===k&&w.MaterialTools.choices.includes(a.c)&&object(a.values));
    }
    restoreFlow(s.flow);
    for(const p of s.plans){
      check(nonempty(p.name)&&Array.isArray(p.recipe.list)&&p.recipe.list.length>0&&p.recipe.list.length<=8&&sources(p.sources));
      A.compare(p.recipe,{dry:1,loss:0,area:1});
    }
    if(s.comparison&&!s.plans.length)s.comparison=null;
    if(s.comparison)s.comparison={basis:s.basis,plans:s.plans,output:s.plans.map(p=>A.compare(p.recipe,s.basis))};
    if(s.optimized){
      const plan=s.plans.find(p=>p.id===s.optimized.plan.id);
      if(plan)s.optimized={plan,basis:s.optimized.basis,res:w.DecisionModel.optimize(plan.recipe,s.optimized.basis,plan.opt)};
      else s.optimized=null;
    }
    if(s.ranking){
      const {ids,from:prev,basis,settings,snapshot}=s.ranking;
      const from=prev?s.plans.find(p=>p.id===prev.id):null;
      s.ranking=null;
      if(ids===s.plans.map(p=>p.id).join()&&(!prev||from&&snapshot===JSON.stringify(from.opt))){
        const result=E.rank(from?E.candidates(from):s.plans,basis,settings);
        if(result.ok.length>=2)s.ranking={...result,from,ids,snapshot};
      }
      s.rankPending=!s.ranking;
    }
    const designs=new Map();
    for(const [key,r] of s.runs){
      condition(r.condition);check(key===A.key(meta.context,r.condition));
      for(const rec of [r.reverse,r.adopted])if(rec)rec.data=A.reverse(rec.v,rec.cap);
      if(r.series)check(r.series.filter?.scope==='matched'&&Array.isArray(r.series.x));
      if(r.sens)check(Array.isArray(r.sens.items));
      restoreFlow(r.flow);
      if(r.samples){
        check(r.samples instanceof Map);
        for(const [metric,sample] of r.samples)if(sample.quality){
          check(metric===sample.quality.input.metric&&sample.design===sample.quality.design&&JSON.stringify(sample.quality.input)===JSON.stringify(sample.qdraft));
          const q=A.quality(sample.quality.input);
          if(sample.design){q.signals=[];q.jumps=[];}
          sample.quality.result=q;
        }
      }
      if(r.forecast){
        const f=r.forecast,params=r.tuning?.[f.sample];
        const sample=r.samples?.get(f.sample);
        const series=f.trial?r.series?.x:sample?.quality?.result.x;
        check(params&&series&&!sample?.design&&JSON.stringify(series)===JSON.stringify(f.x));
        f.data=w.DecisionModel.forecast(series,params.steps,params.size);
        f.n=series.length;f.last=series.at(-1);
      }
      for(const x of [r.doe,...r.pastDesigns||[]])if(x){
        restoreDesign(x,r.condition);check(!designs.has(x.id));designs.set(x.id,{x,key});
      }
    }
    for(const a of s.batches||[]){
      check(uid(a.id)&&date(a.time)&&Array.isArray(a.issues));condition(a.g);
      check(!!a.design===!!a.pointRefs);
      const q=A.quality(a.input),expected=signals(a.design?{...q,signals:[],jumps:[]}:q);
      if(a.design){
        const d=designs.get(a.design);
        check(d&&d.key===A.key(meta.context,a.g)&&Array.isArray(a.pointRefs)&&a.pointRefs.length===q.n&&d.x.points.length===q.n);
        a.pointRefs.forEach((ref,i)=>{
          const point=d.x.points[i];
          const snapshot=point.log.find(m=>m.time===ref.time&&m.batch===ref.batch&&m.accepted&&m.value===q.x[i]);
          check(snapshot&&ref.id===point.id&&JSON.stringify(ref.actual)===JSON.stringify(snapshot.actual)&&snapshot.test===ref.test);
        });
      }
      check(expected.length===a.issues.length);
      a.issues.forEach((t,i)=>{
        check(t.i===expected[i].i&&Array.isArray(t.log));
        for(const e of t.log){
          const v=review({log:[]},q,{...e,retest:e.value,close:e.status==='已复核'},a.input.metric);
          check(date(e.time)&&v.status===e.status&&v.within===e.within&&v.value===e.value);
        }
        Object.assign(t,{value:expected[i].value,flags:expected[i].flags});
      });
    }
    return doc;
  }
  w.ProjectModel={schema,prefix,stages,id,now,encode,decode,validateMeta,newDesign,actualKeys,measurement,recordPoint,pointValues,signals,review};
})();
