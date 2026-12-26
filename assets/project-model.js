// 每个工程单独写入一个本机键。临时工作区沿用原有路线和试验存储。
(()=>{
  'use strict';
  const w=window,P=w.ProcessLink,A=w.AnalysisModel,E=w.Engineering;
  const legacy='coating.project.v14.',previous='coating.project.v15.',prefix='coating.project.v15.1.',schema='coating-project/15.1';
  const tools=new Map(w.CALCS.map(t=>[t.id,t]));
  const check=(ok,msg='项目数据格式无效，未修改原记录。')=>{if(!ok)throw Error(msg);};
  const id=()=>w.crypto.randomUUID();
  const now=()=>new Date().toISOString();
  const uid=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x);
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
  const nonempty=x=>typeof x==='string'&&x.trim().length>0;
  const stages=['立项','试验中','待复核','已完成','已归档','已中止'];
  const locked=m=>['已归档','已中止'].includes(m?.stage);
  const day=x=>!x||typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&date(x)&&new Date(x).toISOString().slice(0,10)===x;
  function validateMeta(m){
    check(typeof m.line==='string'&&m.line.length<=40&&uid(m.id)&&nonempty(m.name)&&m.name.length<=50&&stages.includes(m.stage)&&date(m.created)&&date(m.updated));
    check(day(m.due)&&(!m.owner||typeof m.owner==='string')&&(!m.goal||typeof m.goal==='string'));
    if(m.originId)check(uid(m.originId));
    if(m.events)check(Array.isArray(m.events)&&m.events.every(e=>date(e.time)&&nonempty(e.action)));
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
  // 读取历史设计时订单仍归当前工作区所有，空字段也不能从历史记录补入。
  function processOnly(current,historical){
    const next={...historical};
    for(const k of ['area','yieldRate','price','loss']){
      if(Object.hasOwn(current,k))next[k]=current[k];else delete next[k];
    }
    P.derive(next);return next;
  }
  function trialCheck(t,g,rows){
    if(!t)return '';
    const d=P.derive(g),errors=[],missing=[];
    const found=rows?.find(r=>t.uid?r.uid===t.uid:r.batch===t.batch&&r.time===t.time);
    if(!found||found.batch!==t.batch||found.time!==t.time||Object.keys(w.DecisionModel.dimensions).some(k=>found[k]!==t[k]))
      return '来源试验已变更或移除';
    for(const [k,label,val] of [['speed','线速',d.speed],['width','涂宽',d.width],['wet','湿膜',d.film],['dry','干涂量',d.dry],['flow','供液量',d.flow*1000]]){
      if(!Number.isFinite(val))missing.push(label);
      else if(Math.abs(t[k]-val)>1e-6*Math.max(1,Math.abs(val)))errors.push(label+'不一致');
    }
    if(g.formulaId!==found.formulaId)errors.push('配方快照未匹配');
    if(g.recipeKey!==found.recipeKey)errors.push('配方版本未匹配');
    else if(!g.recipeKey)missing.push('配方版本');
    if(g.trialDemo)errors.push('当前为示例工况');
    if(missing.length)errors.push(missing.join('、')+'未核实');
    return errors.join('，');
  }
  // 单次核对按试验实测值建档。仅在提交现场记录时读取辅助物性，不把订单或理论供液当作实测条件。
  const auxiliary=['solid','rho','dryRho','visc','length','target'];
  function trialCondition(t,recorded=t.process||{}){
    const g={basis:'film',amount:t.wet,speed:t.speed,width:t.width,gap:t.gap,flow:t.flow};
    if(t.formulaId!=null)g.formulaId=t.formulaId;
    if(t.recipeKey)g.recipeKey=t.recipeKey;
    for(const k of auxiliary)if(recorded[k]!=null&&recorded[k]!=='')g[k]=Number(recorded[k]);
    if(recorded.mix?.length)g.mix=recorded.mix.map(([id,n])=>[id,n]);
    return g;
  }
  function sameCondition(g,expected){
    return Object.keys(g).length===Object.keys(expected).length&&Object.keys(expected).every(k=>
      Object.hasOwn(g,k)&&(k==='mix'?JSON.stringify(g[k])===JSON.stringify(expected[k]):g[k]===expected[k]));
  }
  function trialDifference(t,g){
    const d=P.derive(g),diff=[];
    const compare=(name,actual,other,unit)=>{
      if(Number.isFinite(other)&&Math.abs(actual-other)>1e-6*Math.max(1,Math.abs(other)))
        diff.push(name+' '+actual+' / '+Number(other.toPrecision(8))+' '+unit);
    };
    compare('线速',t.speed,d.speed,'m/min');
    compare('幅宽',t.width,d.width,'mm');
    compare('湿膜',t.wet,d.film,'μm');
    if((t.formulaId??null)!==(g.formulaId??null)||(t.recipeKey||'')!==(g.recipeKey||''))diff.push('配方版本不同');
    if(g.trialDemo)diff.push('示例工况');
    return diff.join(' · ');
  }
  function singleIssue(b,t){
    if(!t)return '原试次已清空';
    const r=b.trialRef;
    if(t.uid!==r.uid||t.time!==r.time||t.batch!==r.batch||t.example||t.plan?.example||
      (t.formulaId??null)!==(r.formulaId??null)||(t.route||'')!==(r.route||'')||
      Object.keys(w.DecisionModel.dimensions).some(k=>t[k]!==r[k]))return '原试次与关联读数或条件不一致';
    if(b.singleSource===1){
      if(!sameCondition(b.g,trialCondition(t)))return '判定工况与试次快照不一致';
    }else{
      const diff=trialDifference(t,b.g);
      if(diff)return '旧判定工况有差异（实测 / 旧值） · '+diff;
    }
    return '';
  }
  const singleLabel=b=>b.input.single?b.trialRef:b.g;
  const special=plan=>['visc','peel'].includes(plan.response);
  const methodKey=m=>JSON.stringify([m.temp,String(m.test||'').normalize('NFKC').trim().replace(/\s+/g,' ')]);
  function methodIssue(x){
    if(!special(x.plan))return '';
    const rows=x.points.map(p=>p.log.at(-1)).filter(Boolean);
    if(rows.some(m=>!Number.isFinite(m.temp)))return '旧记录缺少独立测试温度，请逐点核实后再分析。';
    if(new Set(rows.map(methodKey)).size>1)return '测试条件不一致，已暂停合并分析。请核实温度与方法，条件不同请分组另建设计。';
    return '';
  }
  function pointResults(x){
    const ys=pointValues(x);
    return !methodIssue(x)&&ys.every(v=>v!=null)?E.effects(x.plan,ys):null;
  }
  function designIssue(x,refs,readings){
    if(!x||!Array.isArray(refs)||refs.length!==x.points.length)return '来源设计缺失或点号不匹配';
    if(x.points.some((p,i)=>{
      const m=p.log.at(-1),r=refs[i];
      return !m?.accepted||!r||p.id!==r.id||m.batch!==r.batch||m.time!==r.time||
        (r.rev!=null&&r.rev!==p.log.length)||m.value!==readings?.[i]||m.test!==r.test||m.temp!==r.temp||
        JSON.stringify(m.actual)!==JSON.stringify(r.actual);
    }))return '源试验已更新，请重新带入并分析';
    return methodIssue(x);
  }
  function newDesign(plan,config){
    return {id:id(),created:now(),plan,config,points:plan.rows.map(row=>({id:row.id,log:[]})),text:'',mode:'manual'};
  }
  const actualKeys=(plan,row)=>Object.keys(row.x).filter(k=>row.x[k]!=null&&!(k==='film'&&plan.response==='wet'));
  function measurement(design,index,data,restoring=false){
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
    let temp;
    if(special(design.plan)){
      check(nonempty(data.test),'黏度或剥离力需填写测试条件。');
      if(!restoring||data.temp!=null)temp=number('temp','测试温度 ℃',-273.15);
    }
    const reason=String(data.reason||'').trim();
    return {batch,actual,value,deviations,reason,temp,test:String(data.test||''),time:now(),
      accepted:!deviations.length||!!(data.review&&reason)};
  }
  const trialMetric=k=>({film:'wet',speed:'speed',width:'width',gap:'gap'})[k];
  function matchReading(x,m,t){
    if(!t||!t.uid||!!x.plan.example!==!!(t.example||t.plan?.example)||m.batch!==t.batch)return false;
    if(x.baseline&&((x.baseline.formulaId??null)!==(t.formulaId??null)||(x.baseline.recipeKey||'')!==(t.recipeKey||'')))return false;
    if(['dry','wet','defect'].includes(x.plan.response)&&m.value!==t[x.plan.response])return false;
    return Object.keys(m.actual).every(k=>!trialMetric(k)||m.actual[k]===t[trialMetric(k)]);
  }
  function pointValues(x){
    return x.points.map(p=>p.log.at(-1)).map(m=>m?.accepted?m.value:null);
  }
  function recordPoint(x,index,data){
    const m=measurement(x,index,data);
    x.points[index].log.push(m);
    const values=pointValues(x);
    x.mode='points';x.text=values.map(v=>v??'').join('\n');x.result=null;
    x.result=pointResults(x);
    return m;
  }
  // 单次实测只作限值对照，不形成连续样本、能力指数或趋势。
  function quality(input){
    if(!input.single)return A.quality(input);
    const percent=input.metric==='defect';
    check(input.single===true&&['dry','film','defect'].includes(input.metric));
    const numeric=raw=>{
      check(nonempty(raw)&&Number.isFinite(+raw)&&+raw>=0&&(!percent||+raw<=100),'请核对限值及单位。');
      return +raw;
    };
    const y=numeric(input.text),low=input.low===''?null:numeric(input.low),high=input.high===''?null:numeric(input.high);
    check(low!=null||high!=null,'请至少填写一侧规格。');
    check(low==null||high==null||low<high,'上限须大于下限。');
    const outside=low!=null&&y<low||high!=null&&y>high;
    return {x:[y],n:1,mean:y,low,high,out:outside?[1]:[],mr:[],signals:[],jumps:[]};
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
    check(day(data.due),'复测日期无效。');
    if(data.close)check(value!=null&&within!==false,'关闭前需要复测，超规格的复测不能关闭。');
    const status=data.close?'已复核':value==null?'待复测':'待复核';
    const event={action,defect,value,within,status,time:now(),cause:data.cause,owner:data.owner,due:data.due};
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
        const expected=measurement({...x,points:x.points.map(p=>({id:p.id,log:[]})),plan},i,{...m.actual,...m,review:m.accepted},true);
        check(expected.accepted===m.accepted&&expected.value===m.value&&expected.batch===m.batch);
        m.actual=expected.actual;m.temp=expected.temp;
        m.deviations=expected.deviations;
      }
    }
    if(special(plan)){
      if(x.manual)x.manual.result=null;
      if(x.mode==='manual')x.result=null;
    }else if(x.manual?.result)x.manual.result=E.effects(plan,A.parse(x.manual.text));
    if(x.mode==='points'){
      const ys=pointValues(x);x.text=ys.map(v=>v??'').join('\n');
      x.result=pointResults(x);
    }else if(x.result)x.result=E.effects(plan,A.parse(x.text));
  }
  function fieldData(f,undo=true){
    if(f==null)return;
    check(object(f));
    const text=(v,n)=>typeof v==='string'&&v.length<=n;
    if(f.materials!=null)check(Array.isArray(f.materials)&&f.materials.length<=20&&f.materials.every(x=>
      object(x)&&nonempty(x.name)&&text(x.name,240)&&text(x.kind,40)&&text(x.code,64)&&(x.alias==null||text(x.alias,48))&&text(x.lot,48)&&text(x.cas,100)),'试验用料记录无效。');
    for(const x of f.materials||[]){
      const ref=x.reference,m=x.measured;
      if(ref!=null)check(object(ref)&&text(ref.version,80)&&Array.isArray(ref.fields)&&ref.fields.length<=6&&ref.fields.every(r=>
        object(r)&&text(r.k,32)&&text(r.kind,24)&&text(r.label,80)&&text(r.value,320)&&text(r.condition,320)&&text(r.source,200)&&
        text(r.url,1200)&&(!r.url||safeUrl(r.url))),'物性摘录格式无效。');
      if(m!=null){
        const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
        check(object(m)&&x.lot.trim()&&date(m.time)&&text(m.method,100)&&[m.rho,m.solid,m.vis].some(Number.isFinite)&&
          (m.temp==null||range(m.temp,-100,500))&&(m.rho==null||range(m.rho,Number.MIN_VALUE,50))&&
          (m.solid==null||range(m.solid,0,100)&&['mass','volume','nv'].includes(m.basis))&&
          (m.vis==null||range(m.vis,Number.MIN_VALUE,1e10)&&['mPa·s','cP','mm²/s','s'].includes(m.unit)&&m.method.trim()),
          '本批实测物性或条件无效。');
      }
    }
    if(f.calculation!=null){
      const c=f.calculation;
      check(object(c)&&date(c.time)&&text(c.name,160)&&text(c.note,300)&&(c.materialKey==null||text(c.materialKey,3500))&&['pump','slotwetpump','coat','cockpit'].includes(c.tool)&&
        Array.isArray(c.inputs)&&c.inputs.length<=40&&c.inputs.every(x=>text(x,260))&&object(c.output)&&
        ['Speed','Flow','Width','Wet'].every(k=>Number.isFinite(c.output[k])&&c.output[k]>0),'计算快照格式无效。');
    }
    if(f.source!=null)check(text(f.source,180));
    if(f.signature!=null)check(text(f.signature,64000));
    if(f.demo!=null)check(typeof f.demo==='boolean');
    if(f.repeatOf!=null)check(uid(f.repeatOf));
    if(f.originTrial!=null)check(uid(f.originTrial)&&Object.hasOwn(modes,f.mode)&&text(f.why||'',180));
    if(f.repair!=null)check(object(f.repair)&&uid(f.repair.batch)&&Number.isInteger(f.repair.i)&&f.repair.i>0&&uid(f.originTrial));
    if(f.review!=null)check(typeof f.review==='boolean');
    if(f.undo!=null){
      const d=f.undo;
      check(undo&&object(d)&&!d.plan&&Array.isArray(d.values)&&d.values.length===10&&d.values.every(x=>typeof x==='string'));
      fieldData(d.field,false);
    }
  }
  // 首条试验的 uid 也是该批次的标识。旧工程同名记录不自动归并。
  const rootId=t=>t.repeatOf||t.uid;
  const sameLot=(a,b)=>a.batch===b.batch&&(a.taskId||'')===(b.taskId||'')&&
    (a.formulaId??null)===(b.formulaId??null)&&(a.recipeKey||'')===(b.recipeKey||'')&&
    (a.run_id||'')===(b.run_id||'')&&!!a.example===!!b.example&&w.CoatingRoute.sameContext(a.context,b.context);
  // 同批只能由显式引用建立，批号是供人查看的名称。
  const materialKey=m=>JSON.stringify([m.kind,m.name,m.cas||'',m.code||'',m.lot||'']);
  const materialSet=t=>JSON.stringify((t.field?.materials||[]).map(materialKey).sort());
  const sameMaterials=(a,b)=>materialSet(a)===materialSet(b);
  const settings=['speed','width','wet','flow','gap'];
  const processKey=t=>JSON.stringify([t.formulaId,t.recipeKey,t.route||'',...settings.map(k=>t[k])]);
  const repeatKind=(a,b)=>!sameMaterials(a,b)?'change':processKey(a)===processKey(b)?'sample':'adjust';
  const modes={sample:'原样复测',adjust:'调参验证',change:'换料新批'};
  function lots(rows){
    const map=new Map();
    for(const r of rows){
      const key=rootId(r)||r;
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(r);
    }
    return map;
  }
  function average(rows,key){
    const groups=[...lots(rows).values()];
    return groups.reduce((sum,g)=>sum+g.reduce((n,t)=>n+t[key],0)/g.length,0)/groups.length;
  }
  // 旧判定可能没有测点版本号。只接受唯一匹配的原始记录，不能默认指向首版或最新版。
  function pointRevision(point,ref,value){
    if(!point||!ref||point.id!==ref.id)return 0;
    const matches=m=>m?.accepted&&m.time===ref.time&&m.batch===ref.batch&&m.test===ref.test&&m.temp===ref.temp&&
      (value==null||m.value===value)&&JSON.stringify(m.actual)===JSON.stringify(ref.actual);
    if(ref.rev!=null)return Number.isInteger(ref.rev)&&matches(point.log[ref.rev-1])?ref.rev:0;
    const i=point.log.findIndex(matches);
    return i>=0&&point.log.findLastIndex(matches)===i?i+1:0;
  }
  function issueSource(b,issue,designs){
    const ref=b.pointRefs?.[issue.i-1];
    if(!ref)return b.trialRef?.uid;
    const point=designs.get(b.design)?.points[issue.i-1];
    return point?.log[pointRevision(point,ref,issue.value)-1]?.trialId;
  }
  function trialStats(records){
    const rows=records.filter(t=>!t.example&&!t.plan?.example),count=lots(rows).size;
    return {total:rows.length,batches:count,retests:rows.length-count,examples:records.length-rows.length};
  }
  // 照片正文不可变。整改固定引用当时的标注与说明版本。
  function picture(doc,key,revision){
    const p=doc?.photos?.find(t=>t.id===key)||doc?.retainedPhotos?.find(t=>t.id===key);
    if(!p||revision==null||revision===(p.version||1))return p;
    const old=p.versions?.[revision-1];
    return old&&{...p,...old,version:revision};
  }
  function proof(doc,e){
    if(!e.photos?.length)return '';
    if(e.photos.some((k,i)=>!picture(doc,k,e.photoVersions?.[i])))return e.photoDisposition?'缺图已说明':'证据缺失';
    if(!e.photoVersions)return '历史版本未记录';
    if(e.photos.some(k=>!doc.photos?.some(p=>p.id===k)))return '原证据已留存';
    return e.photos.some((k,i)=>picture(doc,k).version>e.photoVersions[i])?'原证据可查 · 当前图已更新':'证据完整';
  }
  const missing=(doc,issue)=>!!doc&&issue.log.some(e=>proof(doc,e)==='证据缺失');
  function lotChecks(s,trials,doc){
    const designs=new Map(),checks=new Map(),byTrial=new Map(),byId=new Map();
    for(const r of s.runs.values())for(const x of [r.doe,...r.pastDesigns||[]])if(x)designs.set(x.id,x);
    const decisions=new Map((s.lotDecisions||[]).map(d=>[d.uid,d]));
    for(const [k,rows] of lots(trials)){
      const last=rows.at(-1),decision=decisions.get(last.uid),root=rows[0];
      if(!uid(root.uid)||root.example||root.plan?.example)continue;
      const reason=decision?'':last.status==='retest'?'待复测':last.status==='unstable'?'失稳待处理':
        last.repeatOf&&repeatKind(root,last)==='change'?'历史换料待核':'';
      const note=doc?.lotNotes?.find(n=>n.id===k),task=s.tasks?.find(t=>t.id===root.taskId);
      const item={reason,decision,issues:[],gaps:[],rechecks:[],root,last,points:[],owner:note?.owner||task?.owner,due:note?.due||task?.due};
      checks.set(k,item);
      for(const t of rows){byTrial.set(t.uid,item);byId.set(t.uid,t);}
    }
    for(const x of designs.values())for(const pt of x.points){
      const m=pt.log.at(-1);
      const pending=new Set();
      if(m?.trialId&&(!m.accepted||pt.draft))pending.add(byTrial.get(m.trialId));
      if(pt.draft?.trialId)pending.add(byTrial.get(pt.draft.trialId));
      for(const group of pending)group?.points.push(pt.id);
    }
    for(const b of activeBatches(s)){
      if(b.input.single){
        const t=byId.get(b.trialRef.uid);
        if(t&&singleIssue(b,t))byTrial.get(t.uid).rechecks.push(b);
      }
      for(const issue of b.issues){
        const group=byTrial.get(issueSource(b,issue,designs));
        if(unresolved(issue))group?.issues.push(issue);
        if(missing(doc,issue))group?.gaps.push(issue);
      }
    }
    return checks;
  }
  const pairs=doc=>[doc?.photoPair,...(doc?.photoHistory||[])].filter(Boolean);
  function checkField(doc){
    const photos=doc.photos??[],codes=doc.materialCodes??[];
    check(Array.isArray(photos)&&photos.length<=24&&Array.isArray(codes)&&codes.length<=200);
    const seen=new Set();
    let total=0;
    const retained=doc.retainedPhotos??[];
    check(Array.isArray(retained)&&retained.length<=500,'留存照片数量过多，请备份后另建工程。');
    for(const p of [...photos,...retained]){
      check(object(p)&&uid(p.id)&&!seen.has(p.id)&&date(p.time)&&nonempty(p.type)&&p.type.length<=80&&
        typeof p.note==='string'&&p.note.length<=240&&typeof p.location==='string'&&p.location.length<=64&&
        (!p.trial||uid(p.trial))&&(!p.batch||typeof p.batch==='string'&&p.batch.length<=120)&&
        typeof p.jpeg==='string'&&(p.jpeg.length<=230000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.jpeg)||/^att:[0-9a-f-]{36}$/.test(p.jpeg)&&(!p.bytes||Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=230000)),'照片数据格式无效。');
      if(p.versions!=null||p.version!=null){
        check(Number.isSafeInteger(p.version)&&p.version>=1&&p.version<=101&&Array.isArray(p.versions)&&p.version===p.versions.length+1,'照片版本不连续。');
        for(const old of p.versions)check(object(old)&&Object.keys(old).every(k=>['note','marks','edited'].includes(k))&&
          typeof old.note==='string'&&old.note.length<=240&&date(old.edited)&&Array.isArray(old.marks),'历史照片说明无效。');
      }
      for(const marks of [p.marks,...(p.versions||[]).map(v=>v.marks)])if(marks!=null){
        check(Array.isArray(marks)&&marks.length<=24&&marks.every(m=>
          object(m)&&['rect','arrow','circle','point'].includes(m.tool)&&['red','gold','blue'].includes(m.color)&&
          [m.x,m.y,m.u,m.v].every(x=>Number.isFinite(x)&&x>=0&&x<=1)),'照片标注无效。');
      }
      seen.add(p.id);total+=/^att:/.test(p.jpeg)?(p.bytes||0):p.jpeg.length;
    }
    check(total<=1800000,'含整改留存图的照片总量超过工程限制。');
    for(const p of retained)seen.delete(p.id);
    check(doc.photoHistory==null||Array.isArray(doc.photoHistory)&&doc.photoHistory.length<=29&&doc.photoHistory.every(object));
    check(doc.photoPair==null||object(doc.photoPair));
    const pairIds=new Set();
    for(const pair of pairs(doc)){
      check(object(pair)&&seen.has(pair.a)&&seen.has(pair.b)&&pair.a!==pair.b&&
        typeof pair.note==='string'&&pair.note.length<=240&&(pair.stale==null||typeof pair.stale==='boolean')&&
        (pair.title==null||typeof pair.title==='string'&&pair.title.length<=48)&&
        (pair.id==null||uid(pair.id)&&date(pair.time))&&!pairIds.has(pair.id||pair.a+pair.b),'照片对比引用无效。');
      pairIds.add(pair.id||pair.a+pair.b);
    }
    const templates=doc.fieldTemplates??[],names=new Set();
    check(Array.isArray(templates)&&templates.length<=40);
    for(const t of templates){
      check(object(t)&&nonempty(t.name)&&t.name.length<=40&&!names.has(t.name)&&date(t.time)&&
        object(t.context)&&w.CoatingRoute.validContext(t.context)&&typeof t.demo==='boolean'&&
        typeof t.formula==='string'&&t.formula.length<=80&&typeof t.recipe==='string'&&t.recipe.length<=30000&&
        typeof t.task==='string'&&t.task.length<=80&&object(t.values)&&
        ['Speed','Flow','Width','Wet'].every(k=>Number.isFinite(t.values[k])&&t.values[k]>0),'试验模板数据无效。');
      names.add(t.name);
    }
    for(const c of codes){
      check(object(c)&&typeof c.code==='string'&&/^[0-9A-Za-z._-]{3,64}$/.test(c.code)&&!seen.has(c.code)&&nonempty(c.name)&&c.name.length<=240&&typeof c.kind==='string'&&c.kind.length<=40);
      for(const k of ['alias','lot'])check(c[k]==null||typeof c[k]==='string'&&c[k].length<=48,'标签内容无效。');
      seen.add(c.code);
    }
  }
  function decode(json){
    const doc=JSON.parse(json,revive);
    check(doc?.schema===schema||['coating-project/14','coating-project/15'].includes(doc?.schema),'仅支持有效的 V14 至 V16.4.4 工程项目文件。');
    doc.schema=schema;
    checkField(doc);
    if(doc.processRecords!=null){
      check(typeof doc.processRecords==='string');
      const rows=JSON.parse(doc.processRecords);
      check(Array.isArray(rows)&&rows.every(r=>object(r)&&!w.R1.validateRecord(r).length));
    }
    if(doc.state?.twin){
      const a=doc.state.twin.stations;
      check(Array.isArray(a)&&a.length>0&&a.every(x=>nonempty(x.id)&&nonempty(x.name)&&Number.isFinite(x.cycleTime)&&x.cycleTime>0));
      w.Twin.importConfig(JSON.stringify({stations:a}));
    }
    const {meta,state:s,trials,route}=doc;
    validateMeta(meta);condition(s.g);
    check(s.runs instanceof Map&&s.tools instanceof Map&&Array.isArray(s.plans)&&s.plans.length<=4);
    check(Number.isSafeInteger(s.next)&&s.next>0&&s.plans.every(p=>Number.isSafeInteger(p.id)&&p.id>0&&p.id<s.next));
    if(s.filter)check(['matched','legacy','examples'].includes(s.filter.scope));
    for(const d of [s.routeDraft,s.trialDraft])if(d)check(Array.isArray(d.values)&&d.values.every(x=>typeof x==='string'));
    if(s.routeDraft)check(s.routeDraft.values.length===Object.keys(w.CoatingRoute.fields).length&&typeof s.routeDraft.route==='string');
    if(s.trialDraft){check(s.trialDraft.values.length===10);fieldData(s.trialDraft.field);}
    if(s.batches)check(Array.isArray(s.batches));
    for(const v of [s.brief,s.criteria,s.basket?.balance])if(v!=null)
      check(object(v)&&Object.values(v).every(x=>typeof x==='string'));
    if(s.basket!=null){
      check(object(s.basket));
      for(const t of [s.basket.base,s.basket.aid])if(t!=null)
        check(object(t)&&nonempty(t.id)&&typeof t.kg==='string');
    }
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
    const versions=s.versions??=[];
    check(new Set(s.plans.map(v=>v.id)).size===s.plans.length);
    check(Array.isArray(versions)&&new Set(versions.map(v=>v.id)).size===versions.length);
    for(const v of versions)check(Number.isSafeInteger(v.id)&&v.id>0&&v.id<s.next&&(!v.time||date(v.time))&&
      (!v.parent||versions.some(x=>x.id===v.parent&&x.id<v.id))&&(!v.inputs||object(v.inputs)&&Object.values(v.inputs).every(x=>typeof x==='string')));
    for(const p of [...s.plans,...versions]){
      check(nonempty(p.name)&&Array.isArray(p.recipe.list)&&p.recipe.list.length>0&&p.recipe.list.length<=8&&sources(p.sources));
      A.compare(p.recipe,{dry:1,loss:0,area:1});
    }
    retain(s);
    for(const p of s.plans){
      const v=versions.find(v=>v.id===p.id);
      check(v.name===p.name&&JSON.stringify(v.recipe)===JSON.stringify(p.recipe),'配方快照不一致，请核对项目原件。');
    }
    const verifyFormula=record=>{
      if(record?.formulaId==null)return;
      const v=versions.find(v=>v.id===record.formulaId);
      check(v&&record.recipeKey===w.CoatingFlow.recipePatch(v.recipe).recipeKey,'配方版本或原料引用不匹配。');
    };
    verifyFormula(s.g);
    for(const t of trials){
      verifyFormula(t);fieldData(t.field,false);
      if(t.process!=null){
        condition(t.process);
        check(sameCondition(t.process,trialCondition(t)),'实测工况与试次快照不一致。');
      }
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
      condition(r.condition);verifyFormula(r.condition);check(key===A.key(meta.context,r.condition));
      for(const rec of [r.reverse,r.adopted])if(rec)rec.data=A.reverse(rec.v,rec.cap);
      if(r.series)check(r.series.filter?.scope==='matched'&&Array.isArray(r.series.x));
      if(r.sens)check(Array.isArray(r.sens.items));
      restoreFlow(r.flow);
      if(r.samples){
        check(r.samples instanceof Map);
        for(const [metric,sample] of r.samples)if(sample.quality){
          check(metric===sample.quality.input.metric&&sample.design===sample.quality.design&&JSON.stringify(sample.quality.input)===JSON.stringify(sample.qdraft));
          const q=A.quality(sample.quality.input);
          if(sample.design||sample.quality.reference){q.signals=[];q.jumps=[];}
          sample.analysisId??=sample.quality.batchId;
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
        if(x.baseline){condition(x.baseline);check(A.key(meta.context,x.baseline)===key);}
        if(x.route)restoreRoute(x.route);
        restoreDesign(x,r.condition);check(!designs.has(x.id));designs.set(x.id,{x,key});
      }
    }
    for(const a of s.batches||[]){
      check(uid(a.id)&&date(a.time)&&Array.isArray(a.issues));condition(a.g);verifyFormula(a.g);
      check(!!a.design===!!a.pointRefs);
      const q=quality(a.input);
      if(a.input.single)check(!a.design&&a.trialRef?.uid&&a.input.batch===a.trialRef.batch&&
        q.x[0]===a.trialRef[a.input.metric==='film'?'wet':a.input.metric],'单次核对的读数与来源不符。');
      const expected=signals(a.design||a.reference?{...q,signals:[],jumps:[]}:q);
      if(a.design){
        const d=designs.get(a.design);
        check(d&&d.key===A.key(meta.context,a.g)&&Array.isArray(a.pointRefs)&&a.pointRefs.length===q.n&&d.x.points.length===q.n);
        a.pointRefs.forEach((ref,i)=>{
          const point=d.x.points[i];
          const snapshot=point.log.find((m,j)=>(ref.rev==null||ref.rev===j+1)&&m.temp===ref.temp&&m.time===ref.time&&m.batch===ref.batch&&m.accepted&&m.value===q.x[i]);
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
    const tasks=s.tasks||[];
    check(Array.isArray(tasks)&&new Set(tasks.map(t=>t.id)).size===tasks.length);
    for(const t of tasks){
      check(uid(t.id)&&nonempty(t.title)&&day(t.due)&&date(t.created)&&Number.isSafeInteger(t.target)&&t.target>=1&&t.target<=9999);
      condition(t.g);verifyFormula(t.g);
      if(t.changes)check(Array.isArray(t.changes)&&t.changes.every(c=>date(c.time)&&day(c.due)&&Number.isSafeInteger(c.target)));
    }
    const validTask=id=>id===''||tasks.some(t=>t.id===id);
    if(s.taskSelection!=null)check(validTask(s.taskSelection));
    if(s.taskDrafts){
      check(s.taskDrafts instanceof Map);
      for(const [id,d] of s.taskDrafts){
        check(validTask(id)&&Array.isArray(d.values)&&d.values.length===10&&d.values.every(x=>typeof x==='string'));
        fieldData(d.field);if(d.plan)restoreRoute(d.plan);
      }
    }
    const trialMap=new Map(),designSources=new Map([...designs].map(([id,{x}])=>[id,x]));
    const qualityById=new Map((s.batches||[]).map(b=>[b.id,b]));
    function checkRepair(t){
      if(!t?.repair)return;
      const b=qualityById.get(t.repair.batch),issue=b?.issues.find(i=>i.i===t.repair.i);
      check(issue&&t.originTrial&&t.mode!=='change'&&issueSource(b,issue,designSources)===t.originTrial,'整改来源与原试次不一致。');
    }
    for(const t of trials){
      if(t.uid!=null)check(nonempty(t.uid)&&!trialMap.has(t.uid),'试验编号不唯一。');
      if(t.repeatOf!=null){
        const first=trialMap.get(t.repeatOf);
        check(uid(t.uid)&&uid(t.repeatOf)&&first&&!first.repeatOf&&!first.plan?.example&&!t.plan?.example&&!t.example&&sameLot(t,first),'复测批次引用不匹配。');
      }
      checkRepair(t);
      if(t.mode!=null)check(t.originTrial!=null,'复测缺少来源试次。');
      if(t.originTrial!=null){
        const src=trialMap.get(t.originTrial);
        check(uid(t.originTrial)&&src&&!src.example&&!t.example&&uid(t.uid)&&Object.hasOwn(modes,t.mode),'来源试次无效。');
        check(t.mode==='change'?(!t.repeatOf&&src.batch!==t.batch&&t.field?.materials?.length&&!sameMaterials(src,t)):
          (t.repeatOf===rootId(src)&&sameMaterials(src,t)&&(t.mode==='adjust'||repeatKind(src,t)==='sample')),'复测分类与现场条件不一致。');
        check(t.mode==='sample'||nonempty(t.why)&&t.why.length<=180,'缺少变更原因。');
      }
      if(t.uid)trialMap.set(t.uid,t);
    }
    function checkDraft(d,task){
      checkRepair(d?.field);
      if(d?.field?.originTrial)check(trialMap.has(d.field.originTrial)&&(d.field.mode==='change'?!d.field.repeatOf:d.field.repeatOf===rootId(trialMap.get(d.field.originTrial))));
      if(d?.field?.repeatOf){
        const root=trialMap.get(d.field.repeatOf);
        check(root&&!root.repeatOf&&!root.example&&root.batch===d.values[0]&&(root.taskId||'')===(task||''),'复测草稿与原批不一致。');
      }
      if(d?.field?.undo)checkDraft(d.field.undo,task);
    }
    checkDraft(s.trialDraft,s.taskSelection);
    for(const [task,d] of s.taskDrafts||[])checkDraft(d,task);
    for(const {x} of designs.values()){
      const used=new Map();
      for(const point of x.points)for(const m of point.log)if(m.trialId!=null){
        const t=trialMap.get(m.trialId);
        check(uid(m.trialId)&&(!used.has(m.trialId)||used.get(m.trialId)===point.id)&&
          (t?matchReading(x,m,t):m.detached===true),'DOE 试验来源与实测不一致。');
        used.set(m.trialId,point.id);
      }
    }
    for(const b of s.batches||[])if(b.input.single){
      const origin=trialMap.get(b.trialRef.uid);
      check(origin?!origin.example&&origin.batch===b.input.batch&&origin.time===b.trialRef.time&&
        origin[b.input.metric==='film'?'wet':b.input.metric]===+b.input.text:b.detached===true,'单次核对来源缺失。');
      if(b.singleSource!=null){
        check(b.singleSource===1&&(!origin||!singleIssue(b,origin))&&
          sameCondition(b.g,trialCondition(b.trialRef,b.g)),'单次核对工况与原试次不符。');
      }
    }
    for(const b of s.batches||[])for(const issue of b.issues)for(const e of issue.log){
      const src=issueSource(b,issue,designSources);
      const first=trialMap.get(src);
      if(e.evidence){
        const ev=e.evidence;
        check(object(ev)&&uid(ev.uid)&&date(ev.time)&&nonempty(ev.batch)&&typeof ev.metric==='string'&&
          ev.metric===b.input.metric&&['dry','film','defect'].includes(ev.metric)&&Number.isFinite(e.value),'复测证据无效。');
        const t=trialMap.get(ev.uid);
        check(t||ev.detached===true,'缺少复测来源。');
        if(t)check(first&&rootId(first)===rootId(t)&&trials.indexOf(t)>trials.indexOf(first),'复测来源不属于当前批次。');
        if(ev.kind!=null){
          check(['adjust','sample'].includes(ev.kind));
          if(t)check(sameMaterials(first,t)&&ev.kind===(t.mode==='adjust'?'adjust':repeatKind(first,t)),'整改证据分类不一致。');
        }
        if(t)check(!t.example&&ev.time===t.time&&ev.batch===t.batch&&e.value===t[ev.metric==='film'?'wet':ev.metric],'复测证据与读数不一致。');
      }
      if(e.photos!=null){
        check(Array.isArray(e.photos)&&e.photos.length===2&&e.photos.every(uid)&&e.photos[0]!==e.photos[1],'整改照片引用无效。');
        if(e.photoVersions!=null)check(Array.isArray(e.photoVersions)&&e.photoVersions.length===2&&
          e.photoVersions.every((v,i)=>Number.isSafeInteger(v)&&v>=1&&v<=101&&(!picture(doc,e.photos[i])||picture(doc,e.photos[i],v))),'复核照片版本不匹配。');
        if(e.photoDisposition!=null)check(nonempty(e.photoDisposition.note)&&e.photoDisposition.note.length<=200&&date(e.photoDisposition.time));
        for(const k of e.photos){
          const pic=picture(doc,k),row=trialMap.get(pic?.trial);
          if(pic&&first)check(row&&rootId(first)===rootId(row),'整改照片不属于本批次。');
          if(row)check(first,'整改照片缺少关联批次。');
        }
      }
      if(e.comparison)check(e.photos&&typeof e.comparison.title==='string'&&e.comparison.title.length<=220&&
        typeof e.comparison.note==='string'&&e.comparison.note.length<=240,'整改对比记录无效。');
    }
    if(s.lotDecisions!=null){
      check(Array.isArray(s.lotDecisions));
      for(const d of s.lotDecisions)check(object(d)&&uid(d.uid)&&trialMap.has(d.uid)&&date(d.time)&&
        ['verified','stop'].includes(d.result)&&nonempty(d.note)&&d.note.length<=180,'批次处理记录无效。');
    }
    const lotIds=new Set();
    check(doc.lotNotes==null||Array.isArray(doc.lotNotes));
    for(const v of doc.lotNotes||[]){
      const root=trialMap.get(v.id);
      check(object(v)&&root&&!root.repeatOf&&!lotIds.has(v.id)&&date(v.time)&&['跟进中','暂停','结束'].includes(v.stage)&&
        typeof v.note==='string'&&v.note.length<=240&&typeof v.owner==='string'&&v.owner.length<=32,'批次信息无效。');
      check(day(v.due)&&(!v.history||Array.isArray(v.history)&&v.history.every(z=>object(z)&&date(z.time)&&day(z.due)&&
        ['跟进中','暂停','结束'].includes(z.stage)&&typeof z.owner==='string'&&typeof z.note==='string')),'批次跟进记录不正确。');
      lotIds.add(v.id);
    }
    const taskBatches=new Set();
    for(const t of trials)if(t.taskId){
      const task=tasks.find(x=>x.id===t.taskId);
      check(task&&!t.example&&task.g.formulaId===t.formulaId&&task.g.recipeKey===t.recipeKey);
      const batchKey=JSON.stringify([t.taskId,t.batch]);
      check(t.repeatOf?taskBatches.has(batchKey):!taskBatches.has(batchKey));taskBatches.add(batchKey);
    }
    for(const {x} of designs.values())if(x.schedule)check(day(x.schedule.due));
    const batches=s.batches||[],byId=new Map(batches.map(b=>[b.id,b]));
    check(batches.length===byId.size);
    batches.forEach((b,i)=>{
      if(b.replacedBy)check(byId.get(b.replacedBy)?.prior===b.id&&batches.indexOf(byId.get(b.replacedBy))<i);
      if(b.prior)check(byId.get(b.prior)?.replacedBy===b.id&&batches.indexOf(byId.get(b.prior))>i);
      if(b.sampleId)check(uid(b.sampleId)&&Number.isSafeInteger(b.edition)&&b.edition>=1);
      if(b.prior){
        const prev=byId.get(b.prior);
        const one=!!b.input.single;
        const sameTrial=one&&prev.input.single&&b.trialRef.uid===prev.trialRef.uid&&b.trialRef.time===prev.trialRef.time;
        // 旧版可能把当时的全局参数写入判定。只允许同一试次在首次改用实测快照时修正工况。
        const corrected=sameTrial&&b.singleSource===1&&prev.singleSource==null;
        check(b.sampleId===(prev.sampleId||prev.id)&&b.edition===(prev.edition||1)+1&&
          b.input.metric===prev.input.metric&&b.design===prev.design&&one===!!prev.input.single&&(!one||sameTrial)&&
          (corrected||A.key(meta.context,b.g)===A.key(meta.context,prev.g)));
      }
      if(b.change){
        const prior=new Set((byId.get(b.prior)?.issues||[]).map(x=>x.i));
        const now=new Set(b.issues.map(x=>x.i));
        const expected={added:[...now].filter(i=>!prior.has(i)),continued:[...now].filter(i=>prior.has(i)),released:[...prior].filter(i=>!now.has(i))};
        check(Object.keys(expected).every(k=>JSON.stringify(expected[k])===JSON.stringify(b.change[k])));
      }
    });
    return doc;
  }
  // 比较区只放四份，版本历史不随槽位替换而丢失。
  function retain(s){
    s.versions??=[];
    for(const p of s.plans)if(!s.versions.some(v=>v.id===p.id)){
      const {id,name,recipe,sources,example,time,parent,reason,inputs}=p;
      s.versions.push({id,name,recipe,sources,example,time,parent,reason,inputs});
    }
    return s.versions;
  }
  function template(g){
    const out={basis:g.basis};
    for(const k of ['width','speed','solid','rho','dryRho','amount','visc','length','target','trialDemo'])
      if(g[k]!=null)out[k]=g[k];
    if(Object.keys(out).length>1)out.origin='模板工况 · 待核实';
    return out;
  }
  const activeBatches=s=>(s.batches||[]).filter(b=>!b.replacedBy);
  const unresolved=t=>t.log.at(-1)?.status!=='已复核';
  function revise(previous,b,q){
    b.sampleId=previous?.sampleId||previous?.id||b.id;
    b.edition=(previous?(previous.edition||1):0)+1;
    const prior=new Map((previous?.issues||[]).map(t=>[t.i,t]));
    const changes=b.change={added:[],continued:[],released:[]};
    for(const t of b.issues){
      const old=prior.get(t.i);
      t.eventId=old?.eventId||id();
      if(!old){changes.added.push(t.i);continue;}
      changes.continued.push(t.i);prior.delete(t.i);
      const same=t.value===old.value&&t.flags.join()===old.flags.join()&&
        JSON.stringify(previous.pointRefs?.[t.i-1])===JSON.stringify(b.pointRefs?.[t.i-1]);
      if(same){
        t.draft=old.draft;
        for(const entry of old.log){
          const value=entry.value;
          const within=value==null||q.low==null&&q.high==null?null:(q.low==null||value>=q.low)&&(q.high==null||value<=q.high);
          t.log.push({...entry,within,status:entry.status==='已复核'&&within===false?'待复核':entry.status});
        }
      }
    }
    changes.released=[...prior.keys()];
    if(previous){previous.replacedBy=b.id;b.prior=previous.id;}
  }
  // 一条对应一个未完计划、一份待重算输入或一个异常点。清单随原始记录重建，不持久化副本。
  function agenda(s,trials=[],doc){
    const groups=lotChecks(s,trials,doc),linked=new Map();
    for(const group of groups.values())for(const i of [...group.issues,...group.gaps])linked.set(i,group);
    const rows=[],designs=new Map(),changed=new Set(),counts=new Map();
    for(const t of trials)if(t.taskId&&!t.example&&!t.repeatOf)counts.set(t.taskId,(counts.get(t.taskId)||0)+1);
    for(const t of s.tasks||[]){
      const n=counts.get(t.id)||0;
      if(n<t.target)rows.push({kind:'task',id:t.id,title:t.title,owner:t.owner,due:t.due,g:t.g,
        note:n+' / '+t.target+' 批',remaining:t.target-n});
    }
    for(const [key,r] of s.runs)for(const x of [r.doe,...r.pastDesigns||[]])if(x){
      designs.set(x.id,{x,key});
      const draft=x.points.find(p=>p.draft),review=x.points.find(p=>p.log.length&&!p.log.at(-1).accepted);
      const open=x.points.filter(p=>!p.log.at(-1)?.accepted),problem=methodIssue(x);
      if(!draft&&!open.length&&!problem)continue;
      const pt=draft||review||open[0];
      rows.push({kind:'doe',id:x.id,title:'DOE '+x.id.slice(0,8),owner:x.schedule?.owner,due:x.schedule?.due,
        g:x.baseline||r.condition,demo:!!x.plan.example,point:pt?.id,
        note:[(x.points.length-open.length)+' / '+x.points.length+' 点',pt&&pt.id+(draft?' 草稿':review?' 偏差待核':' 待录'),problem&&'测试条件待核'].filter(Boolean).join(' · ')});
    }
    // 先核对现用批次。切换同一指标的输入框，不应让其他设计失去重算提醒。
    for(const b of activeBatches(s)){
      if(b.design&&!changed.has(b.design)){
        const link=designs.get(b.design);
        if(designIssue(link?.x,b.pointRefs,A.parse(b.input.text))){
          changed.add(b.design);
          rows.push({kind:'quality',id:b.id,title:'DOE '+b.design.slice(0,8),design:b.design,source:true,
            g:b.g,demo:!!b.demo,metric:b.input.metric,note:'源试验已更新，重新带入并分析'});
        }
      }
      for(const t of b.issues){
        const gap=missing(doc,t);
        if(!unresolved(t)&&!gap)continue;
        const last=t.log.at(-1),group=linked.get(t);
        rows.push({kind:unresolved(t)?'issue':'proof',gap,id:b.id,i:t.i,title:(group?.root.batch||b.input.batch||'批次 '+b.id.slice(0,8))+' · #'+t.i,
          g:singleLabel(b),owner:last?.owner||group?.owner,due:last?.due||group?.due,demo:!!b.demo,metric:b.input.metric,
          note:[last?.status||'待处理',gap&&'证据缺失',...t.flags,changed.has(b.design)&&'先重算'].filter(Boolean).join(' · ')});
      }
    }
    for(const [key,r] of s.runs)for(const [metric,a] of r.samples||[]){
      const link=designs.get(a.design);
      let source=false;
      if(a.design){
        let xs;
        try{xs=A.parse(a.qdraft?.text);}catch{}
        source=!!designIssue(link?.x,a.pointRefs,xs)||link?.key!==key;
        if(source&&changed.has(a.design))continue;
        if(!source&&changed.has(a.design)&&!a.quality){
          const i=rows.findIndex(t=>t.kind==='quality'&&t.design===a.design);
          if(i>=0)rows.splice(i,1);
        }
      }
      if(source||!a.quality&&a.qdraft?.text?.trim())rows.push({kind:'quality',id:key,metric,design:a.design,source,
        title:a.qdraft?.batch||'质量输入',demo:!!(r.condition.trialDemo||a.qdemo),g:r.condition,
        note:source?'来源不一致，重新带入':'输入已更改，待分析'});
    }
    const affected=[];
    for(const [id,item] of groups){
      if(item.reason||item.issues.length||item.points.length||item.gaps.length||item.rechecks.length)affected.push(id);
      for(const b of item.rechecks)rows.push({kind:'quality',single:true,id:b.id,g:b.trialRef,metric:b.input.metric,
        title:b.input.batch,owner:item.owner,due:item.due,note:'单次核对工况不一致，请按原试次复核'});
      if(item.reason&&!item.issues.length)
        rows.push({kind:'lot',id,title:item.root.batch+' · '+id.slice(0,6),note:item.reason,g:item.last,owner:item.owner,due:item.due});
    }
    Object.defineProperty(rows,'affected',{value:affected});
    const priority={issue:0,proof:0,lot:1,quality:2,doe:3,task:4};
    return rows.sort((a,b)=>(a.due||'9999-99-99').localeCompare(b.due||'9999-99-99')||priority[a.kind]-priority[b.kind]);
  }
  function progress(s,trials=[],rows,doc){
    rows??=agenda(s,trials,doc);
    const items=[...s.runs.values()].flatMap(r=>[r.doe,...r.pastDesigns||[]].filter(Boolean));
    const points=items.flatMap(x=>x.points),issues=activeBatches(s).flatMap(b=>b.issues);
    const remaining=rows.reduce((n,t)=>n+(t.remaining||0),0);
    return {due:rows.find(t=>t.due)?.due,designs:items.length,points:points.length,done:points.filter(p=>p.log.at(-1)?.accepted).length,
      review:points.filter(p=>p.log.length&&!p.log.at(-1).accepted).length,drafts:points.filter(p=>p.draft).length,
      blocked:items.filter(x=>methodIssue(x)).length,examples:items.filter(x=>x.plan.example).length,
      lotDue:rows.affected?.length??rows.filter(t=>t.kind==='lot').length,proofDue:rows.filter(t=>t.gap).length,remaining,pending:issues.filter(unresolved).length,signals:issues.length,
      stale:rows.filter(t=>t.kind==='quality').length,actions:rows.length,
      out:issues.filter(t=>t.flags.includes('超规格')).length};
  }
  w.ProjectModel={pointRevision,trialStats,trialCondition,trialDifference,singleIssue,singleLabel,picture,proof,missing,quality,lots,average,lotChecks,issueSource,settings,processKey,sameMaterials,modes,repeatKind,rootId,sameLot,pairs,matchReading,trialMetric,fieldData,checkField,schema,prefix,legacy,previous,locked,template,retain,activeBatches,unresolved,revise,agenda,progress,processOnly,trialCheck,special,methodIssue,pointResults,designIssue,stages,id,now,encode,decode,validateMeta,newDesign,actualKeys,measurement,recordPoint,pointValues,signals,review};
})();
