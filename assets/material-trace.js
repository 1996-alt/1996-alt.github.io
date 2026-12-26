// 试验保留当时的公开资料摘录。只有本机材料库仍认可的地址才可点击。
window.MaterialTrace=(()=>{
  'use strict';
  const w=window,F=w.FieldTools,rows=w.MaterialLibrary.rows;
  const {add,bar,info,button,input,dialog}=F;
  const basis={mass:'质量固含',volume:'体积固含',nv:'不挥发分'};
  const units=['mPa·s','cP','mm²/s','s'];
  function resolve(item){
    const hits=rows.filter(r=>r.kind===item.kind&&r.name===item.name&&String(r.cas||'')===item.cas);
    return hits.length===1?hits[0]:null;
  }
  const sources=r=>new Set([r?.url,...Object.values(r?.fieldUrls||{}),...Object.values(r?.props||{}).map(p=>p[3])].filter(x=>/^https:\/\//i.test(x)));
  const types=[['rho',/密度|比重/],['solid',/固含|固体分/],['nv',/不挥发/],['vis',/黏度|粘度/],['active',/有效成分|活性物/]];
  const text=(s,n)=>String(s??'').slice(0,n);
  function snapshot(r){
    const fields=[];
    function put(k,label,value,condition='',source=r.source,url=r.url){
      const range=/\d\s*(?:[–—~～至]|-(?=\s*\d))\s*[-+]?\d/.test(value);
      fields.push({k,label:text(label,80),value:text(value,320),condition:text(condition,320),
        source:text(source,200),url:/^https:\/\/[^\s/]+(?:\/|$)/i.test(url)&&url.length<=1200?url:'',
        kind:range?'区间':/约|典型|典型值/.test(value)?'典型 / 约值':/[<>≤≥]/.test(value)?'限值':'资料值'});
    }
    const priority=['rho','solid','nv','vis','active','rhoAlt','visAlt','st','bp','mw','tg','acid','amine','ev'];
    for(const k of priority){
      const p=r.props?.[k],meta=w.MATERIAL_FIELDS[k];
      if(!p||!meta||p[0]==null)continue;
      put(k,meta[0],(Array.isArray(p[0])?p[0].join('–'):p[0])+' '+meta[1],p[1],p[2],p[3]);
      if(fields.length===6)break;
    }
    const kv=(r.kv||[]).map(([label,v])=>[types.find(([,re])=>re.test(label))?.[0]||'other',label,v]);
    for(const [k,label,v] of kv.sort((a,b)=>Number(a[0]==='other')-Number(b[0]==='other'))){
      if(fields.length>=6)break;
      put(k,label,v,'',r.source,r.fieldUrls?.[k]||r.url);
    }
    if(!fields.length)put('other','材料来源',r.grade||r.name);
    return {version:w.APP_VERSION.v,fields};
  }
  function warnings(x,m){
    const out=[];
    if(m.solid!=null&&m.basis&&m.basis!=='mass')out.push(basis[m.basis]+'不直接代入质量固含。');
    if(m.vis!=null&&['mm²/s','s'].includes(m.unit))out.push('运动黏度或流出秒数不能直接当作动力黏度。');
    if((m.rho!=null||m.vis!=null)&&m.temp==null)out.push('未记录测试温度，不能直接对照。');
    for(const f of x.reference?.fields||[]){
      if(!['vis','rho'].includes(f.k)||m[f.k]==null||m.temp==null)continue;
      const t=(f.condition+' '+f.value).match(/(-?\d+(?:\.\d+)?)\s*(?:℃|°\s*C)/);
      if(!t)out.push(f.label+'参考温度不明确，请核实原表。');
      else if(Number(t[1])!==m.temp)out.push(f.label+'温度不同（资料 '+t[1]+' ℃），不作等温比较。');
      if(f.kind==='区间')out.push(f.label+'只给出区间，不取中值。');
    }
    return out;
  }
  function card(host,x,open=false){
    const box=add(host,'details',null,'lot-log material-record');
    box.open=open;
    const m=x.measured,ref=x.reference;
    add(box,'summary',(ref?'物性与来源':'未保留物性快照')+(m?' · 本批实测':''));
    if(m){
      add(box,'strong','本批实测 · '+new Date(m.time).toLocaleString('zh-CN'));
      info(box,[m.temp!=null?m.temp+' ℃':'温度未记',m.solid!=null&&basis[m.basis]+' '+m.solid+'%',
        m.rho!=null&&'湿液密度 '+m.rho+' g/cm³',m.vis!=null&&'黏度 '+m.vis+' '+m.unit,m.method].filter(Boolean).join(' · '));
      for(const s of warnings(x,m))add(box,'p',s,'measure-warning');
    }
    if(!ref){info(box,'旧记录未留存当时的物性。请另查当前资料。');return;}
    info(box,'公开资料摘录 · '+ref.version+' · 仅供对照');
    const allowed=sources(resolve(x));
    for(const f of ref.fields){
      const part=add(box,'div',null,'ref-row');
      add(part,'b',f.label+' · '+f.kind);
      add(part,'span',[f.value,f.condition].filter(Boolean).join(' · '));
      const a=add(part,allowed.has(f.url)?'a':'small',f.source||'来源未列');
      if(a.tagName==='A'){a.href=f.url;a.target='_blank';a.rel='noopener noreferrer';}
    }
  }
  function edit(x,commit){
    if(!x.lot.trim())return alert('先填写原料批号，实测值只属于该批。');
    const d=dialog('登记本批实测'),old=x.measured||{};
    let dirty=false;
    const close=d.querySelector('header button');
    const dismiss=()=>{if(!dirty||confirm('放弃本次未保存的实测输入？'))d.close();};
    close.onclick=dismiss;
    d.oncancel=e=>{e.preventDefault();dismiss();};
    add(d,'strong',x.name+' · '+x.lot);
    info(d,'空项保留为未知。黏度需注明仪器或测试方法，供液计算另需实测温度、质量固含和湿液密度。');
    const grid=add(d,'div',null,'field-pair measure-inputs');
    const inputs={};
    function num(key,label,min,max){
      const el=inputs[key]=input(grid,label);
      el.type='number';el.step='any';el.min=min;el.max=max;el.inputMode='decimal';el.value=old[key]??'';
    }
    function select(key,label,entries){
      const el=input(grid,label,'select');
      for(const [k,v] of Object.entries(entries))add(el,'option',v).value=k;
      if(old[key])el.value=old[key];
      return el;
    }
    num('temp','测试温度 ℃',-100,500);
    num('rho','湿液密度 g/cm³',0,50);
    num('solid','实测含量 %',0,100);
    const type=select('basis','含量基准',{'':'请选择',...basis});
    num('vis','黏度或流出时间',0,1e10);
    const unit=select('unit','黏度或时间单位',Object.fromEntries(units.map(u=>[u,u])));
    const method=input(d,'仪器、转速或测试条件','input',100);method.value=old.method||'';
    const message=add(d,'p',null,'measure-warning');message.setAttribute('role','status');
    function read(){
      const m={time:w.ProjectModel.now(),method:method.value.trim()};
      for(const [k,el] of Object.entries(inputs))if(el.value!=='')m[k]=el.valueAsNumber;
      if(m.vis!=null)m.unit=unit.value;
      if(m.solid!=null)m.basis=type.value;
      return m;
    }
    d.oninput=()=>{dirty=true;message.textContent=warnings(x,read()).join(' ');};
    const actions=bar(d);
    button(actions,'保存实测',()=>{
      for(const el of Object.values(inputs))if(!el.reportValidity())return;
      const m=read();
      if(m.solid!=null&&!m.basis){message.textContent='请选择含量基准。';return;}
      if(m.vis!=null&&!m.method){message.textContent='请注明黏度或流出时间的测试方法。';return;}
      try{w.ProjectModel.fieldData({materials:[{...x,measured:m}]});}
      catch{message.textContent='至少填写一项物性，密度和黏度须大于零。';return;}
      if(commit(m))d.close();
    },true);
    if(x.measured)button(actions,'清除实测',()=>{if(confirm('从本次草稿移除实测记录？')&&commit(null))d.close();});
    d.showModal();
  }
  function choices(x){
    const r=resolve(x);
    return r?w.MaterialTools.choices.filter(c=>c.tool==='glue'&&c.r===r):[];
  }
  function key(x){return JSON.stringify([x.name,x.kind,x.cas,x.code,x.lot,x.measured?.time]);}
  function supply(x){
    const m=x.measured;
    if(!m||m.basis!=='mass'||!(m.solid>0&&m.rho>0)||m.temp==null||!x.lot.trim())return [];
    return w.MaterialTools.batchTargets(m).filter(t=>['pump','coat'].includes(t.tool)&&t.values.solid===m.solid&&t.values.rho===m.rho);
  }
  function links(parent,x,done){
    const c=choices(x);
    if(c.length===1)button(parent,'带入配方',()=>{
      if(!confirm('使用当前材料库的牌号资料打开配方选行？实测值和批号保留在试验中。\n'+c[0].info))return;
      done();w.MaterialTools.fromGrade(c[0]);
    });
    const targets=supply(x);
    for(const t of targets)button(parent,t.tool==='pump'?'实测 → 泵速':'实测 → 涂布量',()=>{
      const m=x.measured;
      const title='本批实测 · '+x.name+' · '+x.lot;
      const detail=m.temp+' ℃ · 质量固含 '+m.solid+'% · 湿液密度 '+m.rho+' g/cm³';
      if(!confirm(title+'\n'+detail+'\n仅适用于该批湿液直接涂布，不能用单一原料代表混合配方。确认覆盖工具中的固含、湿液密度并核对其他工况？'+('dryRho' in t.values?'原干膜密度将清空。':'')))return;
      done();w.MaterialTools.fromMeasurement(t,{names:title,info:detail,materialKey:key(x)});
    });
  }
  return {resolve,snapshot,card,edit,links,key,supply,choices};
})();
