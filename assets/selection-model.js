// 按资料证据筛选。只保存目标和选择标识，不把推荐结果当成实测值。
(()=>{
  'use strict';
  const w=window,P=w.ProcessLink,A=w.AnalysisModel,M=w.ProjectModel;
  const goals=['压敏胶','标签','胶带','耐水','包装','光固化','保护膜','热熔胶','聚氨酯','环氧','增粘'];
  const functions=['润湿','消泡','分散','流平','增稠','附着','光引发剂','活性稀释剂','填料','颜料'];
  const key=r=>JSON.stringify([r.kind,r.name,r.url]);
  const registry=new Map(w.MaterialLibrary.rows.filter(r=>/^https:\/\//i.test(r.url)).map(r=>[key(r),r]));
  const glue=new Map(w.MaterialTools.choices.filter(c=>c.tool==='glue').map(c=>[c.r,c]));
  const single=r=>glue.get(r)?.values.s1;
  const evidence=r=>[r.use,r.cat,r.water,...(r.kv||[]).filter(([k])=>/^(适用基材|类型|应用|用途|特征|体系|适用体系)$/.test(k)).map(x=>x[1])].filter(Boolean);
  function system(r,c){
    const text=evidence(r).join(' ');
    if(c==='水性')return !!r.water||/水性|水分散|水基|水乳/.test(text);
    if(c==='UV')return /光固化|辐射固化|UV|光引发/i.test(text);
    if(c==='无溶剂')return /无溶剂|热熔/.test(text);
    if(c==='溶剂型')return /溶剂型|溶剂性|溶液型/.test(text)&&!/无溶剂/.test(text);
    return false;
  }
  const present=x=>x!=null&&String(x).trim()!=='';
  function number(x,name,min,max=Infinity){
    if(!present(x)||!Number.isFinite(+x)||+x<min||+x>max)throw Error('请核对'+name+'及单位。');
    return +x;
  }
  function find(q,ctx,role){
    const main=role==='base',goal=main?q.goal:q.aid;
    if(!(main?goals:functions).includes(goal))throw Error('请重新选择用途。');
    const pool=[...registry.values()].filter(r=>main?['树脂','UV 树脂'].includes(r.kind):['填料','颜料','光引发剂','活性稀释剂'].includes(goal)?r.kind===goal:r.kind==='助剂');
    const list=[],needle=q.keyword?.trim().toLowerCase();
    const target=main&&present(q.solid)?number(q.solid,'主材供货固含',0,100):null;
    const tol=target!=null?number(q.band,'固含允差',0,100):0;
    const max=main&&present(q.vis)?number(q.vis,'黏度上限',Number.MIN_VALUE):null;
    let missing=0,unknown=0;
    const special={'保护膜':/保护膜|保护用|可剥离/,'增粘':/增[粘黏]/,'光固化':/光固化|UV|光引发|辐射固化/i,'压敏胶':/压敏|PSA/i,'增稠':/增稠|流变/,'分散':/分散剂|分散颜料/,'消泡':/消泡|脱泡/};
    const re=special[goal]||new RegExp(goal);
    for(const r of pool){
      const proof=evidence(r).find(v=>re.test(v)&&!(goal==='包装'&&/纸袋|包装规格|包装桶|包装形式/.test(v)))||(goal===r.kind?r.kind:'');
      if(!proof)continue;
      const text=[r.name,r.alias,r.mfr,...evidence(r)].join(' ').toLowerCase();
      if(main&&needle&&!text.includes(needle))continue;
      const fit=system(r,ctx.coating);
      if(!fit&&q.scope!=='all'){unknown++;continue;}
      const reasons=[proof],c=glue.get(r);
      let score=fit?8:0;
      const sub=ctx.substrate.toLowerCase();
      const mentioned=/^[a-z]+$/.test(sub)?evidence(r).join(' ').toLowerCase().split(/[^a-z]+/).includes(sub):sub&&evidence(r).join(' ').includes(sub);
      if(mentioned){reasons.push('资料提及 '+ctx.substrate);score+=2;}
      if(target!=null){
        const span=r.massRange||[single(r)??r.solid,single(r)??r.solid];
        if(!span.every(Number.isFinite)){missing++;continue;}
        if(span[0]<target-tol||span[1]>target+tol)continue;
        reasons.push('供货固含符合');score++;
      }
      if(max!=null){
        const span=r.visRange||[r.vis??r.props?.vis?.[0]];
        if(!span.every(Number.isFinite)){missing++;continue;}
        if(Math.max(...span)>max)continue;
        reasons.push('黏度数值符合');score++;
      }
      if(c)score++;
      list.push({r,fit,c,reasons,score,id:key(r)});
    }
    list.sort((a,b)=>b.score-a.score||a.r.name.localeCompare(b.r.name,'zh'));
    return {list,missing,unknown};
  }
  function restoreRefs(version){
    const active=[];
    for(const {i:row,name} of version.recipe.list){
      const c=w.MaterialTools.choices.find(x=>x.tool==='glue'&&x.r.name===name&&
        version.sources.some(([n,url])=>n===name&&url===x.url)&&
        Object.entries(w.MaterialTools.payload(x,row)).every(([k,v])=>String(v)===version.inputs[k]));
      if(c)active.push({c,row,channel:String(row),values:w.MaterialTools.payload(c,row)});
    }
    return {active};
  }
  function prepare(items){
    if(!items.length)throw Error('请先选择主材。');
    const v={...w.CALCS.find(t=>t.id==='glue').presets.map.blank,rows:String(items.length),twet:'',rdry:''},active=[];
    const seen=new Set();
    for(const [j,{id,kg}] of items.entries()){
      const r=registry.get(id),c=glue.get(r),row=j+1;
      if(!c||seen.has(r))throw Error('所选材料缺少可直接用于配方计算的数据，或材料重复。');
      seen.add(r);
      const values=w.MaterialTools.payload(c,row);
      Object.assign(v,values,{['w'+row]:number(kg,'第 '+row+' 行投料量',Number.MIN_VALUE)});
      active.push({c,row,channel:String(row),values});
    }
    const recipe=w.CALCS.find(t=>t.id==='glue').calc(v).recipe;
    if(!recipe||!Number.isFinite(recipe.total)||!(recipe.S>0&&recipe.S<=1))throw Error('请核对固含和投料量的范围。');
    return {v,refs:{active},recipe};
  }
  // 只解两种供货液的质量平衡，不假设材料配伍或允许的添加量。
  function balance(items,total,target){
    if(items.length!==2)throw Error('需要两种有可用固含数据的材料。');
    const {recipe}=prepare(items.map(t=>({...t,kg:1})));
    const [a,b]=recipe.list.map(t=>t.f*100);
    const mass=number(total,'总投料',Number.MIN_VALUE);
    const goal=number(target,'目标混合固含',0,100);
    if(Math.abs(a-b)<1e-10)throw Error('两者固含相同，不能据此反算质量比。');
    const f=(goal-b)/(a-b);
    if(!(f>0&&f<1))throw Error('目标须在两种材料的标称固含之间，且两者均有投料。');
    return [mass*f,mass*(1-f)];
  }
  // 复验按材料身份分层。同一牌号的来料批号单独列示，不改变同批复测的严格判定。
  const gradeKey=t=>JSON.stringify((t.field?.materials||[]).map(m=>
    JSON.stringify([m.kind,m.name,m.cas||'',m.code||''])).sort());
  const gradeLabel=t=>(t.field?.materials||[]).map(m=>m.name+(m.code?' ['+m.code+']':'')).join('、');
  function judge(records,versions,rows,q,g,checks=new Map()){
    if(!['manual','global'].includes(q.auto)||!['all','current'].includes(q.scope))throw Error('请重新选择评价范围。');
    if(g.trialDemo)throw Error('示例工况不生成正式试验推荐。');
    if(q.scope==='current'&&!g.formulaId)throw Error('请先采用一个配方版本，或选择本项目全部版本。');
    const d=P.derive(g),dry=q.auto==='manual'?number(q.dry,'评价干涂量',Number.MIN_VALUE):d.dry;
    if(!dry)throw Error('请设置全局干涂量或填写独立评价目标。');
    const tol=number(q.tol,'干涂量允差',0),max=number(q.max,'缺陷率上限',0,100);
    const min=number(q.min,'验证批次数',2,999);
    if(!Number.isInteger(min))throw Error('验证批次数应为整数。');
    const cost=present(q.cost)?number(q.cost,'原料成本上限',0):null;
    const speed=present(q.speed)?number(q.speed,'线速下限',0):0;
    const groups=new Map(),prices=new Map(),seen=new Map();
    const pending=rows.filter(b=>b.trialRef&&b.issues.some(M.unresolved)).map(b=>b.trialRef);
    const batches=M.lots(records),changed=new Set();
    for(const [key,lot] of batches)if(lot.some(t=>M.repeatKind(lot[0],t)!=='sample'))changed.add(key);
    let other=0,demo=0;
    for(const t of records){
      const v=versions.find(v=>v.id===t.formulaId);
      if(t.example||t.plan?.example||v?.example||v?.recipe.example){demo++;continue;}
      if(q.scope==='current'&&(!g.formulaId||g.formulaId!==t.formulaId)){other++;continue;}
      if(q.route&&q.route!==t.route){other++;continue;}
      const identity=JSON.stringify([M.processKey(t),gradeKey(t)]);
      if(!prices.has(v?.id)){
        const per=v&&v.recipe.price!=null&&d.loss!=null?
          A.compare(v.recipe,{area:d.area||1,yieldRate:d.yieldRate,loss:d.loss,dry}).perArea:null;
        prices.set(v?.id,per);
      }
      if(!groups.has(identity))groups.set(identity,{materials:gradeLabel(t),id:t.formulaId,route:t.route||'',speed:t.speed,width:t.width,wet:t.wet,gap:t.gap,flow:t.flow,
        per:prices.get(v?.id),issues:new Set(),batches:new Set(),records:[],worst:0,error:0,stable:0});
      const group=groups.get(identity),flags=group.issues;
      const name=t.batch.trim(),key=M.rootId(t)||t,lot=batches.get(key),last=lot.at(-1),review=checks.get(key);
      if(!v||!t.recipeKey||w.CoatingFlow.recipePatch(v.recipe).recipeKey!==t.recipeKey)flags.add('配方未核实');
      if(seen.has(name)&&seen.get(name).key!==key){
        flags.add('同名独立批待核');seen.get(name).group.issues.add('同名独立批待核');
      }
      seen.set(name,{key,group});group.batches.add(key);group.records.push(t);
      if(review?.issues.length)flags.add('关联异常未关闭');
      if(review?.gaps?.length)flags.add('整改证据缺失');
      if(review?.points.length)flags.add('测点待核');
      if(review?.rechecks?.length)flags.add('单次工况待核');
      if(review?.decision?.result==='stop')flags.add('已终止');
      if(changed.has(key))flags.add('同批条件有变');
      if(t===last){
        if(t.status==='stable')group.stable++;
        else flags.add(t.status==='unstable'?'有失稳':'待复测');
      }else if(t.status==='unstable')flags.add('曾失稳');
      const deviation=Math.abs(t.dry-dry);
      group.error=Math.max(group.error,deviation);group.worst=Math.max(group.worst,t.defect);
      if(deviation>tol+1e-10)flags.add('干涂量超差');
      if(t.defect>max)flags.add('缺陷超限');
      if(t.speed<speed)flags.add('线速不足');
      if(cost!=null&&(group.per==null||group.per>cost))flags.add(group.per==null?'成本未核':'成本超限');
      if(pending.some(r=>r.uid?r.uid===t.uid:r.batch===t.batch&&r.time===t.time))flags.add('关联异常未关闭');
    }
    const all=[...groups.values()];
    for(const group of all){
      group.n=group.batches.size;
      group.mean=M.average(group.records,'defect');
      if(group.n<min)group.issues.add('样本不足');
      group.pass=!group.issues.size;
    }
    all.sort((a,b)=>Number(b.pass)-Number(a.pass)||a.worst-b.worst||a.error-b.error||b.speed-a.speed);
    return {all,dry,tol,max,speed,cost,min,demo,other,passed:all.filter(t=>t.pass)};
  }
  function orderValid(v,d){
    return !present(v.hours)||(+v.good===d.area&&+v.yieldRate===d.yieldRate);
  }
  function validReverse(s,g){
    const rec=s.reverse||s.adopted;
    if(!rec)return null;
    if(s.reverseEdited&&!s.reverse)return null;
    const d=P.derive(g);
    if(!orderValid(rec.v,d))return null;
    if(rec===s.adopted&&rec.v.oven&&(+rec.v.oven!==d.length||+rec.v.seconds!==d.target))return null;
    if(rec.cap){
      const c=w.CoatingFlow.read('capacity')?.v;
      if(s.capacityInvalid)return null;
      if(c&&!w.Engineering.sameInput('capacity',rec.cap,c))return null;
      if(!c&&!s.adopted)return null;
    }
    return rec;
  }
  w.SelectionModel={gradeKey,gradeLabel,registry,goals,functions,find,restoreRefs,prepare,balance,judge,validReverse,orderValid};
})();
