// 只读当前页面的计算结果。更换共享工况或输入报错时丢弃旧证据。
(() => {
  'use strict';
  const w=window,{add,link}=w.MaterialLibrary;
  const tools=Object.fromEntries(w.CALCS.map(t=>[t.id,t]));
  const fmt=x=>Number(x.toPrecision(6));
  const same=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=1e-7*Math.max(1,Math.abs(x),Math.abs(y));
  let cache=new Map();
  const process=()=>w.ProcessLink;
  function note(id,v,data){
    cache.delete(id);
    if(id==='capacity'&&w.Desk)w.AnalysisDesk?.capacityStatus(!!data);
    if(data&&['window','capacity','glue'].includes(id))cache.set(id,{v,data});
  }
  function button(parent,title,fn){
    const b=add(parent,'button',title);
    b.type='button';b.onclick=fn;
    return b;
  }
  function recipePatch(r){
    const area=r.plan==='area';
    const recipeKey=JSON.stringify(r.list.map(x=>[x.name,x.cat,x.w,x.f,x.species]));
    return {recipeKey,trialDemo:!!r.example||r.list.some(x=>x.name.startsWith('示例')),origin:'配方综合计算 · 当前投料口径',url:'',range:null,solid:r.S*100,rho:r.rho||'',dryRho:r.rd||'',
      mix:r.mix,visc:'',target:'',basis:area?'dry':'film',amount:area?r.dry:r.tw||'',
      price:r.price??'',...(area?{area:r.area,yieldRate:r.yieldRate??100,loss:r.loss}:{})};
  }
  function compatible(d,g,v,recalculateWet=false){
    if(d.target!=null&&!same(d.target,v.target))return false;
    if(!same(d.width,v.width)||!same(d.solid,v.solid)||(!recalculateWet&&!same(d.wet,v.wet)))return false;
    const mix=g.mix||[];
    if(!mix.length||mix.length!==+v.parts)return false;
    const total=mix.reduce((s,x)=>s+x[1],0);
    let sum=0;
    for(let i=1;i<=+v.parts;i++)sum+=+v.parts===1?1:v['p'+i];
    return mix.every(([id,p])=>{
      for(let i=1;i<=+v.parts;i++)if(v['s'+i]===id)return same(p/total,(+v.parts===1?1:v['p'+i])/sum);
      return false;
    });
  }
  function joint(e,g,v){
    const d=process().derive(g);
    if(!v||!compatible(d,g,v)||!same(e.v.hNow,d.film)||!same(e.v.width,d.width)||!same(e.v.vNow,d.speed))return null;
    // 保留烘区、进料和基材数据，以湿膜波动上限重算热负荷，再扣除线速正偏差。
    const check=tools.capacity.calc({...v,wet:e.hi*d.rho,speed:d.speed});
    const limit=check.limit/(1+e.v.speedTol/100);
    const top=Math.min(limit,e.allowedHi);
    return {top,limit,ok:e.feasible&&top>=e.allowedLo-1e-9,within:!e.flags.length&&d.speed<=top+1e-9,bottleneck:check.bottleneck};
  }
  function chart(host,e){
    const {v}=e,box=add(host,'div',null,'pl-box');
    host.insertBefore(box,host.querySelector('.result-grid'));
    add(box,'strong','工艺窗口 · 线速与湿膜');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 500 250');svg.setAttribute('role','img');
    svg.setAttribute('aria-label','横轴线速，纵轴湿膜。'+(e.flags.join('、')||'当前波动带满足约束'));
    box.appendChild(svg);
    function draw(tag,attrs,text){
      const node=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,val] of Object.entries(attrs))node.setAttribute(k,val);
      if(text!=null)node.textContent=text;
      svg.appendChild(node);
    }
    const xMax=Math.max(v.vMax,e.speedBandHi),yMax=Math.max(v.hMax,e.hi);
    const x=z=>52+392*(z/xMax),y=z=>211-170*(z/yMax);
    const rect=(a,b,c,d,attrs)=>draw('rect',{x:x(a),y:y(d),width:x(b)-x(a),height:y(c)-y(d),...attrs});
    for(let i=0;i<=4;i++){
      const a=xMax*(i/4),b=yMax*(i/4);
      draw('path',{d:'M52 '+y(b)+' H444 M'+x(a)+' 41 V211',stroke:'#d9e1e9',fill:'none'});
      draw('text',{x:x(a),y:230,'text-anchor':'middle'},Number(a.toPrecision(4)));
      draw('text',{x:46,y:y(b)+4,'text-anchor':'end'},Number(b.toPrecision(4)));
    }
    draw('text',{x:10,y:20},'湿膜 µm');
    draw('text',{x:440,y:248,'text-anchor':'end'},'线速 m/min');
    rect(v.vMin,v.vMax,v.hMin,v.hMax,{fill:'#bce1e2','fill-opacity':.45,stroke:'#137973'});
    if(v.feed==='on'){
      const left=Math.max(v.vMin,v.qMin*1e6/v.width/v.hMax),right=Math.min(v.vMax,v.qMax*1e6/v.width/v.hMin);
      if(left<right){
        const a=[],b=[];
        for(let i=0;i<=120;i++){
          const z=left+(right-left)*(i/120),f=1e6/v.width/z;
          a.push(x(z)+','+y(Math.min(v.hMax,v.qMax*f)));
          b.unshift(x(z)+','+y(Math.max(v.hMin,v.qMin*f)));
        }
        draw('polygon',{points:a.concat(b).join(' '),fill:'#128584','fill-opacity':.55});
      }
    }
    const color=e.flags.length?'#bc421e':'#1859a4';
    rect(e.speedBandLo,e.speedBandHi,e.lo,e.hi,{stroke:color,fill:'none','stroke-width':2,'stroke-dasharray':'4 2'});
    draw('circle',{cx:x(v.vNow),cy:y(v.hNow),r:5,fill:color,stroke:'white'});
    add(box,'p','浅色矩形为试机范围。'+(v.feed==='on'?'深色为与净供液范围的交集。':'')+'圆点为当前设定，虚线为波动范围。','pl-muted');
    link(box,'预定量涂布原理 · Ossila','https://www.ossila.com/pages/slot-die-coating-theory');
    const cap=cache.get('capacity')?.v;
    const g=process().shared();
    let both;
    try{both=joint(e,g,cap);}catch{both=null;}
    if(both){
      const wrap=add(box,'details');
      add(wrap,'summary','叠加上次干燥分析 · 请先核对烘区条件');
      add(wrap,'p','按湿膜上限 '+fmt(e.hi)+' µm 重算。'+Array.from({length:+cap.zones},(_,i)=>(i+1)+' 区 '+cap['kw'+(i+1)]+' kW').join('、')+'。最低总停留 '+cap.target+' s。');
      add(wrap,'p',both.ok?'联合设定线速 '+fmt(e.allowedLo)+'–'+fmt(both.top)+' m/min。'+(both.within?'当前波动带在范围内。':'当前波动带越界。'):'联合约束无交集。','pl-info');
      add(wrap,'p','干燥限制来自'+both.bottleneck+'，仅供筛算。未校核安全、残留或实际干透。');
    }else add(box,'p','未叠加干燥限制。请保存全局涂宽、线速、固含、涂布量、湿密度及组分，然后在干燥能力和工艺窗口依次应用同一工况。','pl-muted');
  }
  const toolMap={c1:['roller','tension'],c2:['window','glue'],c3:['roll'],c4:['nip','tension'],c5:['tension','roll'],c6:['tension'],c7:['capacity','rheology'],c8:['pump','window'],c9:['capacity','dryfit'],c10:['slit'],c11:['glue'],c12:['window','pump','edgebead'],c13:['rheology','window','wetting'],c14:['wetting','rheology'],c15:['wetting','window'],c16:['window','pump'],c17:['coat'],c18:['tension','capacity'],c19:['tension'],c20:['peel'],c21:['bleed']};
  const words={'条道':'竖纹 拉丝 刀口','条纹':'横纹 竖纹 斜纹','厚薄':'厚度不均 胶厚','皱纹':'褶皱 折痕','鱼眼':'缩孔','凹坑':'缩孔 麻点','起泡':'气泡','泡点':'气泡','颗粒':'晶点 杂质','脱层':'分层','跑偏':'对边不齐 收卷不齐','粘连':'反粘','卷边':'卷曲 翘曲'};
  const normalize=x=>String(x||'').toLowerCase().replace(/粘度/g,'黏度').replace(/\s/g,'');
  function rank(cats,{text='',stage='',shape=''}){
    const terms=[...new Set(text.trim().split(/[\s，、,；]+/).filter(Boolean))].slice(0,10);
    const list=[];
    for(const c of cats)for(const s of c.subs){
      const title=normalize(s.n),desc=normalize(s.d.join(' ')),tags=normalize([...c.tag,...s.rt].join(' '));
      let score=0;
      const why=[],causes=s.p.map(([cause])=>({cause,hits:0}));
      for(const term of terms){
        const t=normalize(term),direct=title.includes(t),inCat=normalize(c.name).includes(t);
        const alias=Object.keys(words).find(k=>t.includes(k)&&words[k].split(' ').some(z=>title.includes(z)));
        const symptom=desc.includes(t),fragment=title.length>=2&&t.includes(title);
        let causeHit=false;
        for(const a of causes)if(normalize(a.cause).includes(t)){a.hits++;causeHit=true;}
        const reason=direct||fragment?'名称':symptom?'现象':alias?'近义词':inCat?'大类':causeHit?'原因线索':'';
        if(reason){score+=direct||fragment?10:symptom?7:alias?6:inCat?4:2;why.push(reason+'「'+term+'」');}
      }
      if(terms.length&&!score)continue;
      if(shape){
        const match=shape.split('|').some(x=>title.includes(x)||desc.includes(x));
        if(!match&&!terms.length)continue;
        if(match){score+=5;why.push('形态吻合');}
      }
      if(stage){
        for(const a of causes)if(a.cause.includes(stage))a.hits++;
        if(tags.includes(stage)||s.p.some(([a])=>a.includes(stage))||s.n.includes(stage)){score+=s.n.includes(stage)?6:3;why.push('关联环节「'+stage+'」');}
        else if(!terms.length&&!shape)continue;
      }
      if(score)list.push({s,c,score,why,causes:causes.sort((a,b)=>b.hits-a.hits)});
    }
    return list.sort((a,b)=>b.score-a.score);
  }
  function evidence(g){
    const d=process().derive(g),items=[];
    const e=cache.get('window')?.data.envelope;
    if(e&&same(d.speed,e.v.vNow)&&same(d.width,e.v.width)&&same(d.film,e.v.hNow))
      items.push('工艺窗口 · '+(e.flags.join('、')||'当前波动带满足所选约束'));
    const recipe=cache.get('glue')?.data.recipe;
    if(recipe&&g.recipeKey===recipePatch(recipe).recipeKey&&same(d.solid,recipe.S*100)&&(!d.rho||same(d.rho,recipe.rho))){
      items.push('配方 · '+recipe.list.length+' 行，质量固含 '+fmt(recipe.S*100)+'%'+(recipe.unknown?'，挥发组分尚有未确认项':''));
    }
    const cap=cache.get('capacity');
    if(cap&&compatible(d,g,cap.v)&&same(d.speed,cap.v.speed))
      items.push('干燥能力 · 总需热功率 '+fmt(cap.data.power)+' kW · 估算上限 '+fmt(cap.data.limit)+' m/min · '+(cap.data.limit<d.speed?'已选约束不足，限制来自'+cap.data.bottleneck:'满足已选约束，仍须核对残留'));
    return items;
  }
  let last=null;
  function diagnose(host,api){
    const form=add(host,'form',null,'pl-box');
    const grid=add(form,'div',null,'pl-grid');
    function filter(label,k,options){
      const box=add(grid,'label',label),input=add(box,options?'select':'input');
      input.setAttribute('aria-label',label);
      if(options){
        add(input,'option','不限').value='';
        for(const option of options)add(input,'option',option.split('|')[0]).value=option;
      }else{input.placeholder='如 气泡、横纹、鱼眼';input.maxLength=100;}
      input.value=last?.[k]||'';
      return input;
    }
    const text=filter('现象关键词','text');
    const shape=filter('表面形态','shape',['点状|麻点|晶点|泡点|无胶点|透光点','线状|划伤|拉丝|竖纹|横纹|线性','厚薄不均|厚度不均|胶厚','凹坑|缩孔|麻点','褶皱|折痕|印痕','气泡','橘皮','滑移|不齐|落层','分层|反粘','翘曲|卷曲']);
    const stage=filter('首次发现环节','stage',[...new Set(w.DEFECTS.cats.flatMap(c=>c.tag))]);
    const bar=add(form,'div',null,'pl-bar');
    button(bar,'质量异常追溯',()=>w.AnalysisDesk.open('trace'));
    const start=button(bar,'分析可能原因',null);start.className='pl-primary';start.type='submit';
    button(bar,'清空条件',()=>{w.AnalysisDesk.diagnosis([]);last=null;host.replaceChildren();diagnose(host,api);});
    button(bar,'全局参数',()=>process().edit());
    const out=add(host,'div');out.setAttribute('aria-live','polite');
    function draw(){
      out.replaceChildren();
      const g=process().shared(),checks=evidence(g);
      const context=add(out,'div',null,'pl-box');
      add(context,'strong','工况交叉核对');
      add(context,'p',[g.origin,process().summary(g)].filter(Boolean).join(' · ')||'未设置全局工况。');
      for(const s of checks)add(context,'p',s,'pl-info');
      add(context,'p','仅显示本页已算且与共享参数一致的记录，含未修改的示例边界。工况提示不参与缺陷定性。','pl-muted');
      const nav=add(context,'div',null,'pl-bar');
      for(const [id,title] of [['glue','配方综合计算'],['window','工艺窗口'],['capacity','干燥能力']])button(nav,title,()=>process().go(id));
      if(!last||!Object.values(last).some(Boolean)){add(out,'p','至少填写一个条件。多个关键词可用空格分隔。');return;}
      const hits=rank(w.DEFECTS.cats,last);
      add(out,'p',hits.length?'匹配 '+hits.length+' 种表现，按线索吻合度列出前 '+Math.min(5,hits.length)+' 项。候选原因需现场验证。':'未匹配到现象，请换用简短关键词，或只选形态和环节。');
      for(const {c,s,why,causes} of hits.slice(0,5)){
        const card=add(out,'article',null,'pl-box');
        add(card,'strong',s.n===c.name?s.n:s.n+' · '+c.name);
        add(card,'p',why.join(' · '),'pl-info');
        add(card,'p','对照现象　'+s.d.join('，'));
        add(card,'b','待核实的可能原因');
        const ul=add(card,'ul');
        for(const x of causes.slice(0,3))add(ul,'li',x.cause);
        const actions=add(card,'div',null,'pl-bar');
        button(actions,'查看原条目',()=>api.detail(c.id,s.n));
        for(const id of (toolMap[c.id]||[]))button(actions,tools[id].name.split(' · ')[0],()=>process().go(id));
        const goal=({c7:'消泡',c13:'流平',c14:'润湿',c15:'润湿'})[c.id];
        if(goal)button(actions,goal==='润湿'?'查底材润湿助剂':'查'+goal+'助剂',()=>process().selectGoal(goal==='润湿'?'底材润湿与防缩孔':goal));
        if(['c7','c13','c14','c15'].includes(c.id)){
          const file=c.id==='c7'?'defoamers-and-air-release-agents/selection-criteria-and-test-methods':c.id==='c15'?'surface-additives/preventing-cratering':'surface-additives/surface-defects';
          link(add(card,'p'),'相关机理 · BYK','https://www.byk.com/en/service/ebooks/'+file);
        }
      }
    }
    form.onsubmit=e=>{e.preventDefault();last={text:text.value.trim(),stage:stage.value,shape:shape.value};w.AnalysisDesk.diagnosis(rank(w.DEFECTS.cats,last).slice(0,3).map(x=>x.s.n));draw();};
    draw();
    return draw;
  }
  function show(host,data,api){
    if(!data.recipe&&!data.envelope&&!data.zones)return;
    const bar=add(host,'div',null,'pl-bar');
    host.prepend(bar);
    if(data.recipe&&data.recipe.S>0){
      const r=data.recipe;
      const refs=w.MaterialTools.snapshot().active.filter(a=>a.c.tool==='glue'&&r.list.some(x=>x.i===a.row&&x.name===a.c.r.name)).map(a=>[a.c.r.name,a.c.url]);
      w.AnalysisDesk.recipeButton(bar,r,refs);
      button(bar,'将配方用于全局参数',()=>process().edit({...recipePatch(r),refs},
        '按原投料比例，未采用补加结果。'+(r.mode==='phase'?'湿密度由各相体积加和估算。':'')+(r.unknown?'含未确认的挥发分，未带入溶剂。':'')+'请核对留膜比例、密度和单价。'));
      button(bar,'核对每平米用量',()=>process().recipeUsage(r));
    }
    if(data.envelope){
      button(bar,'按目标干膜反推',()=>api.view('reverse'));
      chart(host,data.envelope);
    }
    if(data.envelope)button(bar,'核对干燥能力',()=>process().go('capacity'));
    else if(data.zones)button(bar,'查看工艺窗口',()=>process().go('window'));
    if(data.zones)button(bar,'能耗与综合成本',()=>api.view('energy'));
    if(data.envelope)button(bar,'试验设计 DOE',()=>api.view('doe'));
    button(bar,'按现象诊断',()=>api.diagnose());
  }
  w.CoatingFlow={lookup:text=>{last={text,shape:'',stage:''};w.AnalysisDesk.diagnosis(rank(w.DEFECTS.cats,last).slice(0,3).map(x=>x.s.n));},stash:()=>({cache,last}),restore:s=>{cache=s?.cache||new Map();last=s?.last||null;},read:id=>cache.get(id),rank,recipePatch,compatible,joint,evidence,diagnose,note,show,clear:()=>cache.clear()};
})();
