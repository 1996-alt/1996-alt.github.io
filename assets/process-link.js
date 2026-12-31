// 共用工况仅存于当前页面。先预览再写入，保留未涉及的工具字段。
(() => {
  'use strict';
  const w=window, {rows,add,link}=w.MaterialLibrary;
  const liquids=w.SOLVENTS.filter(s=>s.dry);
  const lookup=id=>liquids.find(s=>s.id===id);
  const tools=Object.fromEntries(w.CALCS.map(t=>[t.id,t]));
  const byId=id=>document.getElementById(id);
  const feeds=new Map(w.MaterialTools.choices.filter(c=>c.tool==='pump').map(c=>[c.r,c.values]));
  const pretty=x=>Number(x.toPrecision(9));
  const present=x=>x!==''&&x!=null;
  function derive(g){
    const out={yieldRate:w.OrderModel.rate(g.yieldRate)};
    for(const [k,label] of specs){
      if(!present(g[k]))continue;
      const x=Number(g[k]);
      if(['price','loss'].includes(k)){
        if(!Number.isFinite(x)||x<0||k==='loss'&&x>100)throw Error('请核对'+label+'的范围。');
      }else if(!Number.isFinite(x)||x<=0||k==='solid'&&x>100)throw Error('请核对'+label+'，需为正数'+(k==='solid'?'且不超过 100%':''));
      out[k]=x;
    }
    const {width,speed,rho,solid,dryRho,amount}=out;
    if(g.basis==='dry')out.dry=amount;
    else if(g.basis==='wet')out.wet=amount;
    else if(g.basis==='film')out.film=amount;
    else throw Error('请选择涂布量口径');
    if(amount){
      if(out.film&&rho)out.wet=amount*rho;
      if(out.dry&&solid)out.wet=amount*100/solid;
      if(out.wet&&solid)out.dry=out.wet*solid/100;
      if(out.wet&&rho)out.film=out.wet/rho;
      if(out.dry&&dryRho)out.dryFilm=out.dry/dryRho;
      if(width&&speed){
        const area=width*speed/1000;
        if(out.film)out.flow=area*out.film/1000;
        if(out.wet)out.rate=area*out.wet/1000;
        if(out.wet&&solid)out.mass=out.rate*(1-solid/100)*60;
      }
    }
    for(const x of Object.values(out))if(present(x)&&!Number.isFinite(x))throw Error('换算超出范围，请核对单位。');
    if(out.area)out.order=w.OrderModel.calculate(out);
    return out;
  }
  const specs=[['width','有效涂宽','mm'],['speed','线速','m/min'],['amount','涂布量',''],['solid','质量固含','%'],
    ['rho','湿液密度','g/cm³'],['dryRho','干膜表观密度','g/cm³'],['visc','工况黏度','mPa·s'],['length','烘箱结构长度','m'],['target','最低停留','s'],['area','订单合格面积','m²'],['yieldRate','面积良率','%'],['price','湿料单价','元/kg'],['loss','额外备料加成','%']];
  const common={width:'width',speed:'speed'}, liquid={rho:'rho',solid:'solid'}, pump={...common,...liquid,coat:'dry'};
  const maps={
    pump,vhb:common,slot:{...pump,visc:'visc'},coat:{...liquid,wet:'film',dry:'dry',dryRho:'dryRho'},
    slotwetpump:{width:'widthM',wet:'film',speed:'speed'},anilox:liquid,
    aniloxmesh:{wetT:'film',dryT:'dryFilm',wetRho:'rho',dryRho:'dryRho',solid:'solid',visc:'visc'},
    solid:{c0:'solid',rho0:'rho'},watercoat:{...common,wet:'wet',dry:'dry',low:'low',high:'high'},
    cost:{...common,area:'area',yieldRate:'yieldRate',solid:'solid',dry:'dry',price:'price',loss:'loss'},order:{...common,yieldRate:'yieldRate',wetCoat:'wet',solid:'solid',price:'price',loss:'loss',orderArea:'area'},
    capacity:{...common,wet:'wet',solid:'solid',target:'target'},drying:{mass:'mass'},
    dwell:{...common,length:'length',target:'target'},dryfit:{speed:'speed',length:'length'},
    residual:{...common,wet:'wet',solid:'solid'},roller:common,tension:common,
    rheology:{flow:'flowML',slotW:'width'},window:{vNow:'speed',hNow:'film',width:'width'},
    glue:{yieldRate:'yieldRate',twet:'film',rdry:'dryRho',dry:'dry',area:'area',loss:'loss'},glueuse:{width:'width',loss:'loss',rhoWet:'rho',rhoDry:'dryRho',thick:'dryFilm'},
    uvlight:{speed:'speed'},edgebead:{center:'dryFilm'},
    splice:{width0:'width'}
  };
  function propose(id,g,current={}){
    const t=tools[id],d=derive(g),patch={},warn=[];
    const mix=g.mix||[],single=mix.length===1?lookup(mix[0][0]):null;
    if(d.flow)d.flowML=d.flow*1000;
    if(d.width)d.widthM=d.width/1000;
    if(d.solid)d.low=d.high=d.solid;
    if(g.range)[d.low,d.high]=g.range;
    if(id==='window'&&g.reverseKey)Object.assign(patch,w.AnalysisDesk.limits(g)||{});
    if(id==='order'){
      if(d.area)patch.mode='area';
      patch.pricing=d.price!=null?'on':'off';
      if(patch.pricing==='off'&&d.area)patch.price='';
      if(patch.pricing==='off')warn.push('未填湿料单价，仅计算用量与时间。');
    }
    if(id==='glue'&&d.area)patch.plan='area';
    if(id==='glueuse'&&d.order?.length)patch.length=d.order.length;
    if(id==='coat'&&d.dry&&(!d.film||g.basis==='dry'))patch.mode='toT';
    else if(id==='coat'&&d.film)patch.mode='toM';
    if(id==='watercoat'&&(d.dry||d.wet))patch.mode=d.wet&&g.basis!=='dry'?'wet':'dry';
    if(id==='aniloxmesh'&&(d.film||d.dryFilm))patch.basis=d.film&&g.basis!=='dry'||!d.dryFilm?'wet':'dry';
    if(id==='solvmix'){
      if(mix.length<2||mix.length>5)return {patch,warn:['混合溶剂需要完整的 2–5 种挥发组分。']};
      patch.rows=String(mix.length);
      patch.heatMode='known';
      mix.forEach(([id,p],i)=>{patch['s'+(i+1)]=id;patch['p'+(i+1)]=p;});
    }
    if(id==='capacity'&&mix.length){
      patch.parts=String(mix.length);
      mix.forEach(([key,p],i)=>{patch['s'+(i+1)]=key;if(mix.length>1)patch['p'+(i+1)]=p;});
    }
    if(id==='capacity'&&!mix.length)warn.push('未指定挥发组分，请核对工具中的组分和质量份。');
    if(id==='drying'||id==='residual'){
      if(!single||id==='residual'&&!t.fields.find(f=>f.k==='solvent').options.some(([k])=>k===single.id))
        return {patch:{},warn:['仅支持符合本工具要求的单一挥发组分。混合物请用分区热负荷。']};
      if(id==='drying')Object.assign(patch,{preset:single.id,cp:single.cp,bp:single.bp,hv:single.hv});
      else patch.solvent=single.id;
    }
    if(id==='uvlight'&&current.mode!=='exposure')warn.push('切换至曝光模式可带入线速。');
    for(const [k,key] of Object.entries(maps[id]||{})){
      const f=t.fields.find(x=>x.k===k);
      if(f.when&&!f.when({...current,...patch}))continue;
      if(present(d[key]))patch[k]=d[key];
      else if(id==='cost'&&key==='area')patch[k]=0;
      else if(['order','cost','glue'].includes(id)&&d.area&&['price','loss','solid','dry','wet','speed','width'].includes(key)){
        patch[k]='';warn.push(f.label+' 未填写，清除旧值。');
      }
      else if(g.origin&&['price','rho','dryRho','visc','solid','dryFilm','wet','dry','film','mass','flowML'].includes(key)){
        patch[k]='';
        warn.push(f.label+' 缺值，应用后需补填。');
      }else warn.push(f.label+' 未同步。');
    }
    for(const f of t.fields)if(f.k in patch&&typeof patch[f.k]==='number'&&(patch[f.k]<f.min||patch[f.k]>f.max)){
      warn.push(f.label+' 超出该工具范围，请复核。');
      patch[f.k]='';
    }
    return {patch,warn};
  }
  const range=(r,k)=>{
    const bounds=k==='solid'?r.massRange:r.visRange;
    if(bounds&&bounds.length===2&&bounds.every(Number.isFinite))return bounds;
    const x=r[k]??r.props?.[k]?.[0];
    return Number.isFinite(x)?[x,x]:null;
  };
  const purposes={'压敏胶':/压敏|PSA/i,'标签':/标签|label/i,'胶带':/胶带|tape/i,'包装':/包装|packaging/i,'底材润湿与防缩孔':/(底材|基材)润湿|防缩孔|润湿.*流平|流平.*润湿/,'润湿':/润湿/,'分散':/分散剂|分散颜料/,'消泡':/消泡|脱泡/,'流平':/流平/,'增稠':/增稠|流变/,'耐水':/耐水|防水/,'耐候':/耐候|户外/,'光固化':/光固化|UV|光引发/i};
  function screen(list,q){
    const out=[],unknown=[];
    const bands=[['solid',q.minSolid,q.maxSolid,100,'固含'],['vis',q.minVis,q.maxVis,Infinity,'黏度']];
    for(const [,a,b,max,title] of bands){
      if([a,b].some(x=>present(x)&&(!Number.isFinite(+x)||+x<0||+x>max))||present(a)&&present(b)&&+a>+b)throw Error('请核对'+title+'上下限。');
    }
    for(const r of list){
      if(q.kind&&r.kind!==q.kind||q.water&&r.water!==q.water||q.tool&&!w.MaterialTools.choices.some(c=>c.r===r&&c.tool===q.tool))continue;
      const evidence=[r.use,r.cat,r.water,r.alias,r.name,...(r.kv||[]).map(pair=>pair.join(' '))].filter(Boolean);
      const reason=[];
      if(q.goal){
        const hit=evidence.find(x=>purposes[q.goal].test(x)&&
          !(q.goal==='包装'&&/包装规格|形态及包装|供货包装|包装形式|纸袋|包装桶|kg\s*[/／]/i.test(x)));
        if(!hit)continue;
        reason.push('用途命中「'+hit+'」');
      }
      if(q.text){
        const hit=evidence.find(x=>x.toLowerCase().includes(q.text.toLowerCase()));
        if(!hit)continue;
        reason.push('资料命中「'+hit+'」');
      }
      let score=0,missing=false,fail=false;
      for(const [k,a,b,,title] of bands){
        if(!present(a)&&!present(b))continue;
        const span=range(r,k);
        if(!span){missing=true;continue;}
        const [lo,hi]=span,min=present(a)?+a:0,max=present(b)?+b:Infinity;
        if(hi<min||lo>max){fail=true;break;}
        const inside=lo>=min&&hi<=max;
        if(!inside&&q.strict==='full'){fail=true;break;}
        score+=inside?2:1;
        reason.push(title+' '+(lo===hi?lo:lo+'–'+hi)+(k==='solid'?'%':' mPa·s')+(inside?' 符合':' 部分重叠'));
      }
      if(fail)continue;
      if(missing){unknown.push(r);continue;}
      out.push({r,score,reason});
    }
    return {hits:out.sort((a,b)=>b.score-a.score),missing:unknown.length};
  }
  function button(parent,text,fn,cls=''){
    const b=add(parent,'button',text,cls);
    b.type='button';b.onclick=fn;
    return b;
  }
  function control(host,label,value,options,type='number'){
    const box=add(host,'label',label);
    const input=add(box,options?'select':'input');
    input.setAttribute('aria-label',label.trim());
    if(options)for(const [key,title] of options)add(input,'option',title).value=key;
    else {input.type=type;if(type==='number'){input.step='any';input.min=0;input.inputMode='decimal';}}
    input.value=value??'';
    return input;
  }
  const all=(items,label)=>[['',label],...items.map(x=>[x,x])];
  let global={basis:'film'},api,active,selection={};
  function filters(host,pool,render){
    const form=add(host,'form',null,'pl-box');
    const grid=add(form,'div',null,'pl-grid');
    const q=selection,controls={
      kind:control(grid,'材料类型',q.kind,all([...new Set(rows.map(r=>r.kind))],'全部类型')),
      water:control(grid,'水性分类',q.water,all(['水性树脂','水性压敏胶','水性助剂'],'不限体系')),
      goal:control(grid,'用途与性能',q.goal,all(Object.keys(purposes),'不限用途')),
      text:control(grid,'基材或工艺关键词',q.text,null,'text'),
      minSolid:control(grid,'固含下限 %',q.minSolid),maxSolid:control(grid,'固含上限 %',q.maxSolid),
      minVis:control(grid,'黏度下限 mPa·s',q.minVis),maxVis:control(grid,'黏度上限 mPa·s',q.maxVis),
      strict:control(grid,'规格区间',q.strict,[['full','完全符合'],['overlap','允许部分重叠']]),
      tool:control(grid,'可直接带入',q.tool,[['','不限计算工具'],...[...new Set(w.MaterialTools.choices.map(c=>c.tool))].map(k=>[k,tools[k].name])])
    };
    controls.text.placeholder='如 PET、纸、凹版';
    const bar=add(form,'div',null,'pl-bar');
    button(bar,'筛选材料',null,'pl-primary').type='submit';
    button(bar,'清空条件',()=>{selection={};render();});
    button(bar,'按全局固含与黏度找候选',()=>{
      if(!global.solid&&!global.visc){edit({},'先填写全局质量固含或工况黏度，再按全局参数筛选。');return;}
      for(const [k,v] of [['Solid',global.solid],['Vis',global.visc]]){
        controls['min'+k].value=controls['max'+k].value=v||'';
      }
      controls.strict.value='overlap';form.requestSubmit();
    });
    form.onsubmit=e=>{
      e.preventDefault();
      selection=Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.value.trim()]));
      render();
    };
    try{
      const {hits,missing}=screen(pool,q);
      add(form,'p','已排除 '+missing+' 条缺少所筛物性的记录。先列完全符合项。用途按资料文字匹配，黏度需核对温度、方法和供货状态。','pl-muted');
      return new Map(hits.map(({r,reason})=>[r,reason.join(' · ')]));
    }catch(e){add(form,'p',e.message,'mat-warning');return new Map();}
  }
  function summary(g){
    const d=derive(g);
    return [['width',' mm'],['speed',' m/min'],['solid','% 固含'],['film',' µm 湿膜'],['wet',' g/m² 湿'],['dry',' g/m² 干'],['dryFilm',' µm 干膜'],['flow',' L/min'],['rate',' kg/min'],['mass',' kg/h 脱除']]
      .filter(([k])=>present(d[k])).map(([k,u])=>pretty(d[k])+u).join(' · ');
  }
  function orderSummary(g){
    const d=derive(g),o=d.order;
    if(!o)return '';
    return ['合格 '+pretty(o.good)+' m² ÷ '+o.yieldRate+'% = 毛涂布 '+pretty(o.gross)+' m²',
      ...[['hours','纯运行',' h'],['net','净用料',' kg'],['total','备料',' kg'],['material','原料费',' 元']].filter(([k])=>present(o[k])).map(([k,l,u])=>l+' '+pretty(o[k])+u)].join(' · ');
  }
  function mixName(mix){
    return (mix||[]).map(([id,p])=>lookup(id).n+(mix.length===1?'':' '+pretty(p)+' 份')).join('、');
  }
  function source(host,g){
    if(g.origin){
      const p=add(host,'p','参考来源 · '+g.origin+' ');
      if(g.refs?.length){
        const details=add(host,'details');
        add(details,'summary','查看所用材料来源');
        for(const [title,url] of g.refs)link(add(details,'div'),title,url);
      }
      if(g.url)link(p,'公开资料',g.url);
      if(g.range)add(p,'span','　原规格 '+g.range.join('–')+'%，区间计算沿用该范围。');
    }
    if(g.mix?.length)add(host,'p','挥发组分 · '+mixName(g.mix));
  }
  const linked=id=>maps[id]||id==='solvmix'&&global.mix?.length>=2;
  function headers(){
    w.Desk?.reflect();
    for(const [key,calc] of [['processContext',false],['processLink',true]]){
      const host=byId(key);host.replaceChildren();
      const row=add(host,'div',null,'pl-bar');
      button(row,'全局参数',()=>edit(),'pl-primary');
      if(calc&&active&&linked(active.id))button(row,'预览带入',()=>preview());
      if(!calc||!active||active.id!=='glue')button(row,'配方综合计算',()=>go('glue'));
      if(calc)button(row,'智能选型',()=>api.select());
      if(!calc||!active||active.id!=='window')button(row,'工艺窗口',()=>go('window'));
      button(row,'缺陷诊断',()=>api.diagnose());
      if(!calc||!active||active.id!=='capacity')button(row,'干燥能力',()=>go('capacity'));
      const text=[global.trialDemo?'含示例参数':'',global.origin,summary(global),mixName(global.mix),orderSummary(global),present(global.price)?global.price+' 元/kg':'',present(global.loss)?'备料加成 '+global.loss+'%':''].filter(Boolean).join(' · ');
      add(host,'div',text?'共享参考 · '+text+(calc&&active&&linked(active.id)?(['order','glue','cost'].includes(active.id)&&global.area?'。请核对下方订单同步状态。':'。预览并应用后才更新工具。'):''):(w.Projects?.live()?'当前工程还未设置共享工况。':'临时工况，刷新前请先建档。'),'pl-muted');
    }
  }
  function modal(title){
    const dlg=add(document.body,'dialog',null,'pl-dialog');
    dlg.onclose=()=>dlg.remove();
    const bar=add(dlg,'div',null,'pl-bar');
    add(bar,'strong',title);
    button(bar,'关闭',()=>dlg.close());
    return dlg;
  }
  function go(id){
    api.open(id);
    if(linked(id)&&Object.keys(global).length>1)preview();
  }
  function readCurrent(){
    return Object.fromEntries(active.fields.map(f=>[f.k,byId('calcField-'+f.k).value]));
  }
  function fromTool(){
    const v=readCurrent(),patch={};
    if(active.id==='order'&&v.pricing==='off')patch.price='';
    if(active.id==='order'&&v.mode==='length'&&+v.width>0&&+v.orderLength>0)patch.area=v.orderLength*v.width/1000;
    for(const [key,k] of Object.entries(maps[active.id]||{})){
      const f=active.fields.find(x=>x.k===key);
      if(!v[key]||f.when&&!f.when(v))continue;
      if(['area','target'].includes(k)&&+v[key]===0)continue;
      if(k==='widthM')patch.width=+v[key]*1000;
      if(['film','wet','dry'].includes(k)){
        const original=derive(global)[k];
        if(original==null||Math.abs(+v[key]-original)>1e-10*Math.max(1,original))Object.assign(patch,{basis:k,amount:v[key]});
      }
      if(specs.some(([name])=>name===k))patch[k]=v[key];
    }
    return patch;
  }
  function edit(changes={},note=''){
    let draft={yieldRate:100,...global,...changes};
    if(global.trialDemo)draft.trialDemo=true;
    if(!draft.trialDemo)delete draft.trialDemo;
    if(changes.origin&&!changes.refs)delete draft.refs;
    if(changes.origin&&!changes.recipeKey)delete draft.recipeKey;
    if(changes.origin&&!changes.planKey)delete draft.planKey;
    if(changes.origin&&!changes.formulaId)delete draft.formulaId;
    if(changes.origin&&!changes.reverseKey){delete draft.reverseKey;}
    const dlg=modal('全局参数');
    add(dlg,'p',(w.Projects?.live()?'保存到本机项目。':'临时工作区，建档后保留。')+'按单面连续涂布估算。合格面积 ÷ 良率得到毛面积，良率默认 100%。备料加成仅计采购量，时间利用率仅计排产。','pl-muted');
    if(note)add(dlg,'p',note,'mat-warning');
    if(draft.trialDemo)add(dlg,'p','含示例参数。录入实际工况前请先清空共享参数。','mat-warning');
    source(dlg,draft);
    if(draft.origin)add(dlg,'p','来源用于追溯初始数据。修改后以输入值为准。','pl-muted');
    const grid=add(dlg,'div',null,'pl-grid'),fields={};
    fields.basis=control(grid,'涂布量口径',draft.basis,[['film','湿膜厚度 µm'],['wet','湿涂量 g/m²'],['dry','干涂量 g/m²']]);
    for(const [k,label,u] of specs)fields[k]=control(grid,label+' '+u,draft[k]);
    const options=[['','暂不指定'],...liquids.map(s=>[s.id,s.n])];
    if(draft.mix?.length>1)options.unshift(['mix','沿用混合溶剂']);
    const solv=control(grid,'挥发组分',draft.mix?.length>1?'mix':draft.mix?.[0]?.[0],options);
    const info=add(dlg,'p',null,'pl-info');info.setAttribute('aria-live','polite');
    const diff=add(dlg,'p','','mat-warning');
    const bar=add(dlg,'div',null,'pl-bar');
    function collect(){
      const next={...draft};
      for(const [key,input] of Object.entries(fields)){
        if(!input.validity.valid)throw Error('请核对输入数值。');
        if(input.value)next[key]=input.value;
        else delete next[key];
      }
      if(solv.value!=='mix'){
        if(solv.value)next.mix=[[solv.value,1]];
        else delete next.mix;
      }
      if(next.range&&next.solid&&(+next.solid<next.range[0]||+next.solid>next.range[1]))delete next.range;
      if(!next.yieldRate)throw Error('请填写面积良率，未计废品时填 100。');
      derive(next);
      return next;
    }
    function update(){
      try{
        const g=collect(),d=derive(g);
        const before=derive(global);
        const orderChanges=specs.filter(([k])=>['area','yieldRate','price','loss'].includes(k)&&d[k]!==before[k]);
        diff.hidden=!orderChanges.length;
        diff.textContent=orderChanges.length?'订单变更 · '+orderChanges.map(([k,name,u])=>name+' '+(before[k]??'未填')+' → '+(d[k]??'未填')+' '+u).join('　'):'';

        info.textContent=(draft.range&&!g.range?'已超出原规格，区间不再带入。':'')+([summary(g),orderSummary(g)].filter(Boolean).join(' · ')||'可从材料库或计算工具读取数值。')+
          (d.amount&&!d.wet?'　请补充湿液密度或质量固含以计算湿涂量。':'')+
          (d.wet&&!d.solid?'　请补充质量固含。':'');
      }catch(e){diff.hidden=true;info.textContent=e.message;}
    }
    function save(action){
      try{
        const next=collect();
        w.AnalysisDesk.changing(global,next);
        global=next;
        api.syncOrder(next);
        w.AnalysisDesk.applied(global);
      }catch(e){info.textContent=e.message;return;}
      dlg.close();headers();api.refresh();document.dispatchEvent(new Event('global-updated'));if(action)action();
    }
    grid.oninput=update;
    fields.basis.onchange=()=>{fields.amount.value='';update();};
    button(bar,'保存参数',()=>save(),'pl-primary');
    if(document.body.dataset.view==='calc'&&maps[active.id]){
      button(bar,'保存并预览',()=>save(preview));
      if(!note&&Object.keys(fromTool()).length)button(bar,'读取当前工具',()=>{
        const p=fromTool();
        if(active.id==='glue'&&w.CoatingFlow.read('glue')?.data.recipe?.example){
          draft.trialDemo=true;add(dlg,'p','已读取示例配方条件，仅供演示。','mat-warning');
        }
        for(const [k,x] of Object.entries(p))fields[k].value=x;
        update();
      });
    }
    button(bar,'清空共享参数',()=>{const empty={basis:'film'};w.AnalysisDesk.changing(global,empty);global=empty;api.syncOrder(empty);w.AnalysisDesk.applied(global);dlg.close();headers();api.refresh();document.dispatchEvent(new Event('global-updated'));});
    const links=add(dlg,'div',null,'pl-bar');
    add(links,'span','保存并打开');
    for(const [id,label] of [['glue','配方'],['window','工艺窗口'],['cost','成本'],['coat','湿干膜'],['pump','供液'],['watercoat','固含波动'],['solvmix','混合溶剂'],['capacity','干燥能力'],['dryfit','残留拟合'],['dwell','停留校核'],['order','订单']])
      button(links,label,()=>save(()=>go(id)));
    button(links,'目标反推',()=>save(()=>api.view('reverse')));
    update();dlg.showModal();
  }
  function recipeUsage(r){
    const dlg=modal('带入每平米用量 · 核对物料行');
    add(dlg,'p','将覆盖目标工具当前参与计算的物料行，使用当前质量分数和计入比例。未传入的工况请另核。','mat-warning');
    const values={rows:String(r.list.length),rhoWet:r.rho||'',rhoDry:r.rd||'',thick:r.rho&&r.rd?r.tw*r.rho*r.S/r.rd:''};
    if(r.loss!=null)values.loss=r.loss;
    if(+global.width>0){
      values.width=+global.width;
      if(r.area)values.length=(r.gross??r.area)*1000/values.width;
    }
    if(r.area&&!values.width){values.width='';values.length='';}
    const list=add(dlg,'div',null,'pl-preview');
    r.list.forEach((x,j)=>{
      const i=j+1;
      values['gc'+i]='';
      values['gn'+i]=x.name;
      values['gk'+i]=({resin:'main',vol:'sol',solid:'fill',add:'add'})[x.cat]||'other';
      values['gf'+i]=x.f;
      values['gr'+i]=x.w*1000;
      add(list,'div',i+' · '+x.name+'　'+pretty(x.w*1000)+' g × '+pretty(x.f));
    });
    for(const f of tools.glueuse.fields)if(f.k in values&&!/^g/.test(f.k))add(list,'div',f.label+'　'+(values[f.k]===''?'待填':pretty(Number(values[f.k])))+' '+(f.unit||''));
    const bar=add(dlg,'div',null,'pl-bar');
    button(bar,'确认带入用量计算',()=>{dlg.close();api.open('glueuse');w.MaterialTools.mount(active);api.apply(values);},'pl-primary');
  }
  function preview(){
    if(Object.keys(global).length===1){edit();return;}
    const dlg=modal('预览带入 · '+active.name),v=readCurrent();
    const {patch,warn}=propose(active.id,global,v);
    let confirmMix;
    if(active.id==='capacity'&&!global.mix?.length){
      add(dlg,'p','当前工具保留 '+Array.from({length:+v.parts},(_,i)=>lookup(v['s'+(i+1)]).n).join('、')+'。请先确认挥发组成。','mat-warning');
      const label=add(dlg,'label',null,'pl-confirm');
      confirmMix=add(label,'input');confirmMix.type='checkbox';
      label.append('我已核对当前工具的组分与质量份');
    }
    source(dlg,global);
    if(global.trialDemo)add(dlg,'p','含示例参数，仅供试算。','mat-warning');
    if(global.area&&['order','glue','cost'].includes(active.id))add(dlg,'p',orderSummary(global),'pl-info');
    const list=add(dlg,'div',null,'pl-preview');
    const changed=active.fields.filter(f=>f.k in patch&&String(patch[f.k])!==v[f.k]);
    for(const f of changed){
      const display=x=>f.options?.find(([k])=>k===String(x))?.[1]||String(x)||'空';
      const row=add(list,'div');
      add(row,'span',f.label+' '+(f.unit||''));
      add(row,'b',display(v[f.k])+' → '+display(patch[f.k]));
    }
    if(!changed.length)add(dlg,'p',Object.keys(patch).length?'已同步，无差异。':'暂无可带入的参数。');
    if(warn.length)add(dlg,'p',warn.join(' '),'mat-warning');
    add(dlg,'p','其余字段保留原值，可能含工具算例，请逐项核对。','pl-muted');
    const bar=add(dlg,'div',null,'pl-bar');
    const track=['order','cost','glue'].includes(active.id)&&!!global.area;
    if(track)add(dlg,'p','应用后订单字段跟随全局参数。手动改动这些字段会暂停跟随，保留独立试算。','pl-muted');
    if(changed.length||track){
      const apply=button(bar,'应用到当前工具',()=>{
      dlg.close();api.apply(patch,track);byId('calcForm').scrollIntoView({block:'nearest'});
      },'pl-primary');
      if(confirmMix){
        apply.disabled=true;
        confirmMix.onchange=()=>{apply.disabled=!confirmMix.checked;};
      }
    }
    button(bar,'编辑全局参数',()=>{dlg.close();edit();});
    dlg.showModal();
  }
  function pick(host,r){
    if(lookup(r.id)&&r.kind==='溶剂'){
      button(host,'设为挥发组分',()=>edit({mix:[[r.id,1]]},'仅在挥发分为该单一组分时采用。'),'pl-pick');
    }else if(feeds.has(r)||r.kind==='树脂'&&r.massRange){
      const f=feeds.get(r)||{};
      button(host,'用作涂液',()=>edit({origin:r.name,url:r.url,range:r.massRange,solid:f.solid||'',rho:f.rho||'',dryRho:'',visc:'',mix:[],target:'',price:''},
        '仅适用于供货液直接涂布。已在草稿中清除未确认的物性、挥发组成与最低停留时间。'+(r.massRange&&!f.solid?'仅有固含范围，请填批次实测值。':'')),'pl-pick');
    }
  }
  function results(host,data){
    if(data.sources&&data.zones){
      const box=add(host,'div',null,'pl-box');
      add(box,'strong','分区净功率使用率');
      for(const z of data.zones){
        const ratio=z.kw?z.load/z.kw:null;
        const row=add(box,'div',null,'pl-zone');
        add(row,'span',z.i+' 区');
        const track=add(row,'div');
        const fill=add(track,'div',null,z.margin<0?'pl-over':'');
        fill.style.width=(ratio==null?(z.load?100:0):Math.min(100,100*ratio))+'%';
        add(row,'span',ratio==null?(z.load?'无供热':'—'):pretty(ratio*100)+'%');
      }
      for(const s of data.sources){
        const p=add(box,'p',s.n+' · '+(s.dryNote||'')+' ');
        for(const [k,label,x,unit] of [['cp','比热',s.cp,' kJ/(kg·K)'],['bpThermal','参考沸点',s.bp,' ℃'],['hv','汽化热',s.hv,' kJ/kg']]){
          const prop=s.props[k]||s.props.bpPure||s.props.bp;
          link(p,label+' '+x+unit+'（'+prop[1]+'）',prop[3]);
        }
      }
      link(box,'热量计算依据 · OpenStax','https://openstax.org/books/physics/pages/11-3-phase-change-and-latent-heat');
    }
    if(data.batch?.solid>0)button(host,'将批次值用于全局参数',()=>edit({origin:'批次计算值',url:'',range:null,solid:data.batch.solid,rho:data.batch.rho,dryRho:'',visc:'',mix:[],target:'',price:''},'仅当不挥发分可近似实际质量固含时使用。请核对样品和试验条件。'),'pl-pick');
    if(data.mixture){
      const mix=data.mixture.parts.filter(([,p])=>p>0).map(([cas,p])=>[liquids.find(s=>s.cas===cas)?.id,p]);
      if(mix.length&&mix.length<=5&&mix.every(([id])=>id))button(host,'将混合组分用于干燥分析',()=>edit({mix},'请确认质量份与涂液实际挥发组分一致。保存后可打开干燥能力。'),'pl-pick');
    }
    if(data.requiredTime>0)button(host,'将达标时间用于干燥分析',()=>edit({target:data.requiredTime},'只适用于同一工况和残留基准。先核对拟合质量与外推范围。'),'pl-pick');
  }
  w.ProcessLink={selection:()=>selection,swapSelection:next=>{const old=selection;selection=next||{};return old;},orderSummary,setShared:g=>{global=g;headers();},edit,go,summary,recipeUsage,shared:()=>global,selectGoal:goal=>{selection={goal,kind:'助剂'};api.select();},derive,propose,screen,maps,pick,results,filters,connect:x=>{api=x;},mount:t=>{active=t;headers();}};
})();
