(() => {
  'use strict';
  const fields = window.MATERIAL_FIELDS;
  const raw = window.CHEM_MONOMERS.map(m=>({
    kind:'原料',name:m.n,alias:(m.cas==='141-32-2'?'BA / ':'')+m.en,cas:m.cas,use:m.role,props:m.props,
    limit:m.limit,source:m.props.mw[2],url:m.props.mw[3]
  }));
  const films = window.FILM_REFS.map((m,i)=>({
    ...m,kind:'膜材',name:window.CHEM_FILM_TYPES[i].t,alias:m.grade,cas:'',properties:m.build+'。'+m.total+'。',
    kv:m.kv
  }));
  const indexed=window.CHEM_PRODUCTS.filter(r=>r.kind);
  for(const p of indexed){
    p.properties=p.kv.slice(0,3).map(([key,val])=>key+' '+val).join(' · ');
  }
  const rows = [...window.SOLVENTS,...window.PUBLIC_MATERIALS.filter(r=>r.kind!=='溶剂'),...raw,...films,...indexed];
  const extraRows=()=>[...(window.OnlineSearch?.customRows?.()||[]),...(window.FieldKit?.customRows?.()||[])];
  const catalog=(list)=>list||rows.concat(extraRows());
  const norm = t => String(t||'').toLowerCase().replace(/[\s\-‐‑–®™]/g,'');
  const waterSections={water:'水性材料',waterresin:'水性树脂',waterpsa:'水性压敏胶',wateradd:'水性助剂'};
  function waterRows(list,key){
    return list.filter(r=>key==='water'?!!r.water:r.water===waterSections[key]&&!!r.water);
  }
  function maker(r){
    const name=r.mfr||r.source?.split(' · ')[0]||'其他';
    return ({'巴斯夫':'BASF','陶氏':'Dow'})[name]||name;
  }
  function find(query,list) {
    list=catalog(list);
    const q=norm(query).replace(/增黏/g,'增粘').replace(/粘度/g,'黏度');
    if(!q) return list;
    const key=Object.keys(waterSections).find(k=>waterSections[k]===q);
    if(key)return waterRows(list,key);
    if(q==='颜料')return list.filter(r=>r.kind==='颜料'||r.pigment);
    const byKind=list.filter(r=>norm(r.kind)===q);
    if(byKind.length)return byKind;
    const direct=list.filter(r=>[r.name,r.cas,...(r.alias||'').split('/')].some(x=>norm(x)===q));
    if(direct.length) return direct;
    if(['ahew','eew','nco','oh','pu','pud'].includes(q))return list.filter(r=>r.tags?.toLowerCase().split(' ').includes(q));
    const matches=(r,t)=>[r.name,r.kind,r.alias,r.cas,r.water,r.tags,r.cat,r.grade,r.grade?null:r.legacy,r.mfr,maker(r),r.use,r.source,r.limit,r.dryLabel,r.heatAudit,...(r.kv||[]).map(a=>a[0]),...Object.values(r.props||{}).map(a=>a[2])].some(x=>norm(x).includes(t));
    const words=String(query).trim().split(/\s+/).map(x=>norm(x).replace(/增黏/g,'增粘').replace(/粘度/g,'黏度')).filter(Boolean);
    return list.filter(r=>matches(r,q)||words.length>1&&words.every(t=>matches(r,t)));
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
  function missingLabel(r,key){
    if(r.id==='water'&&['fp','lel','uel','ait','lhv'].includes(key)) return '不适用';
    if(key==='fp'&&r.kind==='溶剂'&&r.id==='water') return '不适用';
    return '未收录';
  }
  function missingGradeFields(r){
    const kvHas=re=>(r.kv||[]).some(([k,v])=>re.test(k)||re.test(String(v)));
    const out=[];
    if(!(Number.isFinite(r.rho)||(r.rhoRange&&r.rhoRange.length)||kvHas(/密度|比重/))) out.push(['密度 / 比重','未收录']);
    if(['树脂','UV 树脂','助剂','固化剂','活性稀释剂'].includes(r.kind)&&!(Number.isFinite(r.vis)||(r.visRange&&r.visRange.length)||kvHas(/黏度|粘度/))) out.push(['黏度','未收录']);
    if(['树脂','UV 树脂','助剂','固化剂'].includes(r.kind)&&!(Number.isFinite(r.solid)||Number.isFinite(r.nv)||kvHas(/固含|不挥发/))) out.push(['固含 / 不挥发分','未收录']);
    if(r.kind==='光引发剂'&&!(Number.isFinite(r.active)||kvHas(/有效成分|纯度|含量/))) out.push(['有效成分','未收录']);
    if((r.kind==='颜料'||r.pigment)&&!kvHas(/粒径|粒度|D50|d50/)) out.push(['粒径','未收录']);
    return out;
  }
  function caliber(value,cond){
    const text=String(cond||'')+' '+String(value??'');
    if(/现场实测|批次实测/.test(text)) return '现场实测';
    if(/典型/.test(text)) return '典型值';
    if((typeof value==='string'&&/[–\-~至]/.test(value))||/范围|区间|沸程/.test(text)) return '范围';
    return '单值';
  }
  function formKind(r){
    if(!['助剂','固化剂','树脂','光引发剂','UV 树脂'].includes(r.kind)) return '';
    const blob=[r.use,r.limit,r.cat,...(r.kv||[]).flat()].join(' ');
    const solid=Number.isFinite(r.solid)?r.solid:Number.isFinite(r.nv)?r.nv:null;
    if(r.dryAdd||solid===100||/纯物质|无溶剂液体|干粉|粉体/.test(blob)) return '纯物质';
    if((solid!=null&&solid<100)||/溶液|乳液|分散体|商品液|制剂|溶剂型|含水/.test(blob)) return '商品液 / 制剂';
    return '形态待核，勿默认按 100% 纯物质';
  }
  function decorate(card,r){
    const form=formKind(r);
    if(form){
      const p=add(card,'p',null,'mat-form');
      add(p,'strong',form);
      const bits=[];
      if(Number.isFinite(r.solid)) bits.push('质量固含 / 不挥发分 '+r.solid+'%');
      if(Number.isFinite(r.active)) bits.push('有效成分 '+r.active+'%');
      if(Number.isFinite(r.nv)&&r.nv!==r.solid) bits.push('不挥发分 '+r.nv+'%');
      if(bits.length) add(p,'span','　'+bits.join(' · '));
      else add(p,'span','　有效成分或固含未在公开资料中给出单值，带入计算前请核 TDS。');
    }
    if(r.kind==='颜料'||r.kind==='填料'||r.pigment){
      add(card,'p','此处为颗粒/材料真密度，松装、振实或压实密度不能替代颗粒密度用于体积固含/配方计算','mat-warning mat-density-note');
    }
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
        if(!data){
          if(!['rho','vis','vp','fp','lhv','bp','lel'].includes(key)) continue;
          const line=add(d,'div',null,'prop-line');
          add(line,'span',title);
          add(line,'b',missingLabel(r,key));
          add(line,'small',missingLabel(r,key)==='不适用'?'该项目对该物质不适用':'公开资料未收录，不按 0 计');
          continue;
        }
        const [v,cond,source,url]=data;
        const line=add(d,'div',null,'prop-line');
        add(line,'span',title);
        add(line,'b',v+' '+unit);
        add(line,'small',caliber(v,cond)+' · '+cond);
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
        add(dl,'dt',label);add(dl,'dd',caliber(value,label+' '+value)+' · '+value);
        const href=r.fieldUrls?.[label]||r.url;
        if(href) link(dl,r.source||'出处',href);
      }
      for(const [label,state] of missingGradeFields(r)){
        add(dl,'dt',label);add(dl,'dd',state+' · 不按 0 计');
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
  // 共用增量列表。选择对比时保留已展开页数，筛选条件变化时从首批开始。
  function pages(host,list,draw,S,key){
    const more=add(host,'button',null,'mat-more');
    more.type='button';
    let shown=0;
    const initial=S.listKey===key?S.listSize:36;
    function next(count){
      const end=Math.min(shown+count,list.length);
      for(;shown<end;shown++)draw(list[shown]);
      S.listKey=key; S.listSize=Math.max(36,shown);
      more.hidden=shown===list.length;
      more.textContent='再显示 '+Math.min(36,list.length-shown)+' 条 · 已显示 '+shown+' / '+list.length;
    }
    more.onclick=()=>next(36);
    next(initial);
    if (window.IntersectionObserver) {
      const io = new IntersectionObserver(entries => {
        if (!more.isConnected) { io.disconnect(); return; }
        if (entries.some(e => e.isIntersecting) && shown < list.length) next(36);
        if (shown >= list.length) io.disconnect();
      }, { root: null, rootMargin: '280px 0px', threshold: 0.01 });
      io.observe(more);
    }
  }
  function render(S,rerender,renderTds,panel,compare){
    const nav=$('chemNav');
    const categories={all:'全部材料',selector:'智能选型',solvent:'溶剂',raw:'原料',water:'水性材料',resin:'树脂',hardener:'固化剂',additive:'助剂',initiator:'光引发剂',diluent:'活性稀释剂',uvresin:'UV 树脂',pigment:'颜料',filler:'填料',film:'膜材',__tds:'牌号 TDS'};
    const water=Object.hasOwn(waterSections,S.chemSec);
    const section=water?'water':Object.hasOwn(categories,S.chemSec)?S.chemSec:'all';
    const subset=k=>k==='all'?catalog():k==='selector'?rows:k==='water'?waterRows(rows,k):catalog().filter(m=>m.kind===categories[k]||k==='pigment'&&m.pigment);
    nav.replaceChildren();
    for(const [key,title] of Object.entries(categories)){
      const b=add(nav,'button','',section===key?'active':'');
      b.type='button'; b.setAttribute('aria-pressed',String(key===section));
      add(b,'span',title); add(b,'em',key==='__tds'?window.CHEM_PRODUCTS.length:subset(key).length);
      b.onclick=()=>{
        S.chemSec=key; S.waterMfr=''; S.chemQ=$('chemQ').value='';
        history.replaceState(null,'','?view=chem&sec='+key);
        rerender();
      };
    }
    $('chemQ').placeholder=section==='__tds'?'牌号、厂商或 CAS':'名称、CAS、缩写或用途';
    if(section==='__tds'){ renderTds(panel); return; }
    $('chemTitle').textContent=section==='all'?'溶剂与材料':categories[section]+'库';
    $('chemDesc').textContent='展开物性查看每项出处，选择工具带入对应字段。商品数据仅适用于所列牌号。';
    let pool=subset(section);
    if(water){
      $('chemTitle').textContent=waterSections[S.chemSec];
      $('chemDesc').textContent='按适用体系筛选，包含水性配方可用的助剂。点击材料卡可查测试温度、含量口径和出处。';
      const bar=add(panel,'div',null,'water-filters');
      for(const [key,title] of Object.entries(waterSections)){
        const b=add(bar,'button',(key==='water'?'全部':title.replace('水性',''))+' '+waterRows(pool,key).length);
        b.type='button'; b.setAttribute('aria-pressed',String(S.chemSec===key));
        b.onclick=()=>{
          S.chemSec=key; S.waterMfr=''; S.chemQ=$('chemQ').value='';
          history.replaceState(null,'','?view=chem&sec='+key);
          rerender();
        };
      }
      pool=waterRows(pool,S.chemSec);
      const mfr=maker;
      const makers=[...new Set(pool.map(mfr))].sort();
      const filter=add(bar,'select'); filter.setAttribute('aria-label','筛选水性材料厂商');
      add(filter,'option','全部厂商').value='';
      for(const name of makers)add(filter,'option',name).value=name;
      filter.value=makers.includes(S.waterMfr)?S.waterMfr:'';
      filter.onchange=()=>{S.waterMfr=filter.value;rerender();};
      if(filter.value)pool=pool.filter(r=>mfr(r)===filter.value);
    }
    const selecting=section==='selector';
    let hits=find(S.chemQ,pool),reasons;
    if(selecting){
      $('chemTitle').textContent='智能选型';
      $('chemDesc').textContent='按公开资料初筛。可选最多四个牌号对比，展开物性复核条件。';
      reasons=window.ProcessLink.filters(panel,hits,rerender);
      hits=[...reasons.keys()];
    }
    if(water||selecting)compare.summary(panel);
    $('chemCount').textContent='匹配 '+hits.length+' 条';
    if(norm(S.chemQ)==='ba') add(panel,'p','BA 可能指乙酸正丁酯或丙烯酸正丁酯，请按 CAS 确认。','mat-warning');
    const grid=add(panel,'div','','mat-grid');
    pages(panel,hits,appendCard,S,JSON.stringify([S.chemSec,S.chemQ,S.waterMfr]));
    function appendCard(r){
      const card=add(grid,'article','','mat-item');
      add(card,'small',(r.pigment?'颜料 / 填料':r.kind)+(r.cas?'　CAS '+r.cas:''));
      add(card,'h3',r.name);
      if((water||selecting)&&r.grade&&r.kv)compare.pick(card,r);
      if(reasons?.get(r))add(card,'p',reasons.get(r),'pl-info');
      add(card,'p',r.kv?r.mfr+' · '+r.cat:r.alias,'mat-alias');
      decorate(card,r);
      if(!r.kv||hits.length!==1)add(card,'p',summary(r),'mat-data');
      if(r.use!==r.cat&&r.use!=='用于比较溶解、挥发与干燥特性。')add(card,'p',r.use);
      if(r.limit!=='同一物质的不同牌号和温度可能有差异。')add(card,'p',r.limit,'mat-limit');
      window.ProcessLink.pick(card,r);
      const tag=add(card,'button','自定义标签','field-link');
      tag.type='button';tag.onclick=()=>window.FieldStudio.label(r);
      const attach=add(card,'button','加入本次试验','field-link trial-attach');
      attach.type='button';attach.onclick=()=>window.FieldSession.attach(r);
      if(r.customOnline){
        add(card,'p','本机联网收藏 · 联网实时查询 · 未入官方离线库','mat-warning');
        const del=add(card,'button','删除本机收藏','field-link');
        del.type='button';del.onclick=()=>window.OnlineSearch.remove(r.id);
      }
      if(r.customLocal){
        add(card,'p','本机私有录入 · 仅保存在当前设备，绝不上传','mat-warning');
      }
      if(r.customOnline||r.customLocal) window.FieldKit?.decorateCard?.(card,r);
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
    window.OnlineSearch?.afterRender?.(panel,S,hits);
    window.FieldKit?.afterChemRender?.(panel);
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
            if(!d){td.textContent=missingLabel(s,k); continue;}
            link(td,(k==='lhv'&&s.props.lhvModel?'可选估算 ':'')+d[0],d[3]);
            add(td,'small',d[1]+(k==='lel'&&s.props.lelAlt?'，另见 '+s.props.lelAlt[2]+' '+s.props.lelAlt[0]:''));
          }
        }
      }
    }
    group.onchange=input.oninput=draw;
    draw();
  }
  window.MaterialLibrary={rows,find,waterRows,maker,pages,render,gradeLinks,tables,link,add};
})();
