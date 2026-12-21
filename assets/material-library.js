(() => {
  'use strict';
  const fields = window.MATERIAL_FIELDS;
  const raw = window.CHEM_MONOMERS.map(m=>({
    kind:'原料',name:m.n,alias:(m.cas==='141-32-2'?'BA / ':'')+m.en,cas:m.cas,use:m.role,props:m.props,
    limit:m.limit,source:m.props.mw[2],url:m.props.mw[3]
  }));
  const films = window.FILM_REFS.map((m,i)=>({
    ...m,kind:'膜材',name:window.CHEM_FILM_TYPES[i].t,alias:m.grade,cas:'',properties:m.build+'。'+m.total+'。'
  }));
  const indexed=window.CHEM_PRODUCTS.filter(r=>r.kind);
  for(const p of indexed){
    p.properties=p.kv.slice(0,3).map(([key,val])=>key+' '+val).join(' · ');
  }
  const rows = [...window.SOLVENTS,...window.PUBLIC_MATERIALS.filter(r=>r.kind!=='溶剂'),...raw,...films,...indexed];
  const norm = t => String(t||'').toLowerCase().replace(/[\s\-‐‑–®™]/g,'');
  function find(query,list=rows) {
    const q=norm(query).replace(/增黏/g,'增粘').replace(/粘度/g,'黏度');
    if(!q) return list;
    if(q==='颜料')return list.filter(r=>r.kind==='颜料'||r.pigment);
    const byKind=list.filter(r=>norm(r.kind)===q);
    if(byKind.length)return byKind;
    const direct=list.filter(r=>[r.name,r.cas,...(r.alias||'').split('/')].some(x=>norm(x)===q));
    if(direct.length) return direct;
    if(['ahew','eew','nco','oh','pu','pud'].includes(q))return list.filter(r=>r.tags?.toLowerCase().split(' ').includes(q));
    return list.filter(r=>[r.name,r.kind,r.alias,r.cas,r.tags,r.cat,r.grade,r.grade?null:r.legacy,r.mfr,r.use,r.source,r.limit,r.dryLabel,r.heatAudit,...(r.kv||[]).map(a=>a[0]),...Object.values(r.props||{}).map(a=>a[2])].some(x=>norm(x).includes(q)));
  }
  const $=id=>document.getElementById(id);
  function add(host,tag,t,cls){
    const e=document.createElement(tag);
    if(t!=null) e.textContent=t;
    if(cls) e.className=cls;
    host.appendChild(e);
    return e;
  }
  function link(host,text,url){
    const a=add(host,'a',text+' ↗');
    a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; a.referrerPolicy='no-referrer';
    return a;
  }
  function show(r){
    window.MaterialTools.show(r);
  }
  function gradeLinks(card,p){
    const files=add(card,'div','','mat-files');
    if(p.url) link(files,p.source,p.url);
    for(const [title,url] of p.refs||[])link(files,title,url);
    for(const cas of p.related||[]){
      const r=rows.find(x=>x.cas===cas);
      const b=add(files,'button',r.name+' · 物性与计算');
      b.type='button'; b.onclick=()=>show(r);
    }
    window.MaterialTools.actions(card,p);
  }
  function details(card,r,open){
    const d=add(card,'details',null,'mat-details');
    d.open=open;
    add(d,'summary','物性、条件与出处 · '+Object.keys(r.props).length+' 项');
    function fill(){
      if(d.childElementCount>1) return;
      if(r.kind==='溶剂'){
        const gaps=[];
        if(r.heatAudit)add(d,'p',r.heatAudit,'mat-limit');
        if(r.dryNote)gaps.push(r.dryNote.replace(/。$/,''));
        if(!r.dry)gaps.push('缺少可配套的单值沸点、液相比热或近沸点汽化热，未设干燥预设');
        if(r.props.lhvModel)gaps.push('低位热值仅有模型估算，烘箱排风、混合溶剂和 RTO 需主动选择允许估算');
        else if(!r.lhv&&r.id!=='water')gaps.push('无可靠低位热值，跳过释热估算');
        if(gaps.length)add(d,'p',gaps.join('。')+'。','mat-warning');
      }
      for(const [key,[title,unit]] of Object.entries(fields)){
        const data=r.props[key];
        if(!data) continue;
        const [v,cond,source,url]=data;
        const line=add(d,'div',null,'prop-line');
        add(line,'span',title);
        add(line,'b',v+' '+unit);
        add(line,'small',cond);
        link(line,source,url);
        for(const [title,ref] of r.heatRefs?.[key]||[]) link(line,title,ref);
        if(key==='lhv'&&cond.includes('44.004')) link(line,'NIST · 水的气液生成焓','https://webbook.nist.gov/cgi/cbook.cgi?Name=water&cTC=on&cTG=on');
      }
    }
    if(open) fill();
    d.ontoggle=()=>{if(d.open)fill();};
  }
  function specifications(card,r,open){
    const d=add(card,'details',null,'mat-details');
    d.open=open;
    add(d,'summary','牌号物性与出处 · '+r.kv.length+' 项');
    function fill(){
      if(d.childElementCount>1)return;
      const dl=add(d,'dl',null,'tds-kv');
      for(const [label,value] of r.kv){
        add(dl,'dt',label);add(dl,'dd',value);
      }
      const files=add(d,'div',null,'mat-files');
      link(files,r.source,r.url);
      for(const [title,url] of r.refs||[])link(files,title,url);
      const button=add(files,'button','查看 TDS 与对比');
      button.type='button';button.onclick=()=>show(r);
    }
    if(open)fill();
    d.ontoggle=()=>{if(d.open)fill();};
  }
  function summary(r){
    if(!r.props||!['原料','溶剂'].includes(r.kind)) return r.properties;
    return ['rho','bp','ev','tg','lel'].filter(k=>r.props[k]).map(k=>{
      const [v,c]=r.props[k];
      const title=k==='bp'?(typeof v==='string'?(c.includes('仅初馏')?'初馏点':'沸程'):'沸点'):fields[k][0];
      return title+' '+v+' '+fields[k][1]+(['ev','tg'].includes(k)||c===title?'':'（'+c+'）');
    }).join(' · ');
  }
  function render(S,rerender,renderTds,panel){
    const nav=$('chemNav');
    const categories={all:'全部材料',solvent:'溶剂',raw:'原料',resin:'树脂',hardener:'固化剂',additive:'助剂',initiator:'光引发剂',diluent:'活性稀释剂',uvresin:'UV 树脂',pigment:'颜料',filler:'填料',film:'膜材',__tds:'牌号 TDS'};
    const section=Object.hasOwn(categories,S.chemSec)?S.chemSec:'all';
    const subset=k=>k==='all'?rows:rows.filter(m=>m.kind===categories[k]||k==='pigment'&&m.pigment);
    nav.replaceChildren();
    for(const [key,title] of Object.entries(categories)){
      const b=add(nav,'button','',section===key?'active':'');
      b.type='button'; b.setAttribute('aria-pressed',String(key===section));
      add(b,'span',title); add(b,'em',key==='__tds'?window.CHEM_PRODUCTS.length:subset(key).length);
      b.onclick=()=>{
        S.chemSec=key; S.chemQ=$('chemQ').value='';
        history.replaceState(null,'','?view=chem&sec='+key);
        rerender();
      };
    }
    $('chemQ').placeholder=section==='__tds'?'牌号、厂商或 CAS':'名称、CAS、缩写或用途';
    if(section==='__tds'){ renderTds(panel); return; }
    $('chemTitle').textContent=section==='all'?'溶剂与材料':categories[section]+'库';
    $('chemDesc').textContent='展开物性查看每项出处，选择工具带入对应字段。商品数据仅适用于所列牌号。';
    const hits=find(S.chemQ,subset(section));
    $('chemCount').textContent='匹配 '+hits.length+' 条';
    if(norm(S.chemQ)==='ba') add(panel,'p','BA 可能指乙酸正丁酯或丙烯酸正丁酯，请按 CAS 确认。','mat-warning');
    const grid=add(panel,'div','','mat-grid');
    for(const r of hits){
      const card=add(grid,'article','','mat-item');
      add(card,'small',(r.pigment?'颜料 / 填料':r.kind)+(r.cas?'　CAS '+r.cas:''));
      add(card,'h3',r.name);
      add(card,'p',r.kv?r.mfr+' · '+r.cat:r.alias,'mat-alias');
      if(!r.kv||hits.length!==1)add(card,'p',summary(r),'mat-data');
      if(r.use!==r.cat&&r.use!=='用于比较溶解、挥发与干燥特性。')add(card,'p',r.use);
      if(r.limit!=='同一物质的不同牌号和温度可能有差异。')add(card,'p',r.limit,'mat-limit');
      if(hits.length===1) window.MaterialTools.actions(card,r);
      if(r.props) details(card,r,hits.length===1);
      if(r.kv)specifications(card,r,hits.length===1);
      else if(r.kind!=='溶剂'&&r.kind!=='原料') link(add(card,'div',null,'mat-files'),r.source,r.url);
      if(hits.length!==1)window.MaterialTools.actions(card,r);
    }
    if(!hits.length){
      add(grid,'p','没有匹配项，可换用通用名称或查找牌号。','muted');
      add(grid,'button','在牌号库中查找','ghost').onclick=()=>{S.chemSec='__tds'; S.tdsMfr=S.tdsCat='全部'; rerender();};
    }
  }
  function tables(){
    const sets={'常用物性':['rho','ev','bp','vis','st','mw'],'相容与相变':['hsp','eps','kb','mp','vp'],'燃烧特性':['fp','lel','uel','ait'],'干燥与热值':['cp','bpThermal','bpPure','hv','hvRef','lhv']};
    const bar=$('propMeta');
    const group=add(bar,'select'); group.setAttribute('aria-label','选择对照指标');
    Object.keys(sets).forEach(t=>add(group,'option',t));
    const input=add(bar,'input'); input.type='search'; input.placeholder='名称、缩写或 CAS'; input.setAttribute('aria-label','筛选对照表');
    const quantity=add(bar,'small');
    function draw(){
      const items=find(input.value,window.SOLVENTS);
      quantity.textContent=items.length+' 种';
      for(const key of ['propTable','solventTable']){
        const host=$(key);host.replaceChildren();
        const isGas=key==='solventTable';
        const cols=isGas?['mw','lel','mass','quarter']:sets[group.value];
        const table=add(host,'table',null,'mat-table');
        const tr=add(add(table,'thead'),'tr');
        add(tr,'th','溶剂');
        for(const k of cols) add(tr,'th',({mass:'LEL g/m³',quarter:'25% LEL g/m³'})[k]||fields[k].join(' '));
        const body=add(table,'tbody');
        for(const s of items){
          const row=add(body,'tr');
          add(add(row,'th'),'button',s.n).onclick=()=>show(s);
          for(const k of cols){
            const td=add(row,'td');
            if(['mass','quarter'].includes(k)){
              td.textContent=s.safety?((k==='mass'?1:0.25)*s.lel*s.mw/2.445).toFixed(2):'—';
              continue;
            }
            const d=k==='bpThermal'&&s.dry?(s.props.bpThermal||s.props.bpPure||s.props.bp):k==='lhv'?(s.props.lhv||s.props.lhvModel):s.props[k];
            if(!d){td.textContent=k==='lel'&&s.id==='water'?'不适用':'—'; continue;}
            link(td,(k==='lhv'&&s.props.lhvModel?'可选估算 ':'')+d[0],d[3]);
            add(td,'small',d[1]+(k==='lel'&&s.props.lelAlt?'，另见 '+s.props.lelAlt[2]+' '+s.props.lelAlt[0]:''));
          }
        }
      }
    }
    group.onchange=input.oninput=draw;
    draw();
  }
  window.MaterialLibrary={rows,find,render,gradeLinks,tables,link,add};
})();
