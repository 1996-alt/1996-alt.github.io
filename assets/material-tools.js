/* 只映射含义、单位与目标字段相同的值。工具中其余输入保留。 */
(() => {
  'use strict';
  const lib=window.MaterialLibrary;
  const {add,link}=lib;
  const byId=id=>document.getElementById(id);
  const field=k=>byId('calcField-'+k);
  const tools=Object.fromEntries(window.CALCS.map(c=>[c.id,c]));
  const pick=(r,k)=>r.props?.[k]?.[0]??r[k];
  const choices=[];
  function register(r,tool,label,values,info,key,channel){
    const c=tools[tool];
    const url=r.props?.[key]?.[3]||r.url;
    choices.push({r,tool,label,values,info,url,channel:channel||Object.keys(values)[0],title:c.name.split(' · ')[0]+' · '+label});
  }
  for(const r of [...lib.rows,...window.CHEM_PRODUCTS]){
    const put=(...args)=>register(r,...args);
    const prop=k=>r.props?.[k];
    const context=k=>prop(k)?.[1]||r.kv?.find(([t])=>t.includes(k==='rho'?'密度':'黏度'))?.[1]||'所列牌号';
    const rho=pick(r,'rho'),vis=pick(r,'vis'),mw=pick(r,'mw'),tg=pick(r,'tg'),solid=pick(r,'solid');
    const volumeInfo='密度 '+rho+' g/cm³ · '+context('rho');
    if(Number.isFinite(rho)&&rho>0){
      put('units','kg → L',{kind:'kg',rho},volumeInfo,'rho');
      put('units','L → kg',{kind:'liter',rho},volumeInfo,'rho');
    }
    if(Number.isFinite(mw)&&mw>0) put('units','g → mol',{kind:'mol',mw},'摩尔质量 '+mw+' g/mol','mw');
    if(Number.isFinite(vis)&&vis>0) put('units','黏度',{kind:'visc',val:vis},vis+' mPa·s · '+context('vis'),'vis');
    if(r.kind==='溶剂'){
      put('solvmix','组分 1',{s1:r.id},volumeInfo+'，相对挥发速率 '+r.rer,'rho');
      put('solvmix','组分 2',{s2:r.id},volumeInfo,'rho');
      put('solid','稀释剂密度',{rhoS:rho},volumeInfo,'rho');
      put('glue','挥发组分',{n2:r.name,c2:'vol',rv2:rho},volumeInfo+'。仅用于完全挥发的组分。','rho');
      put('glueuse','溶剂名称与系数',{gc2:'',gn2:r.name,gk2:'sol',gf2:0},'按完全挥发计，固含系数为 0。','rho');
      if(r.safety){
        put('oven','主导溶剂',{solv:r.id},r.lelNote,'lel');
        put('rto','LEL、摩尔质量与热值',{solv:String(window.SOLVENTS.indexOf(r)),customMode:'table',lhv:0},r.lelNote,'lel');
        put('residual','单一溶剂',{solvent:r.id},r.lelNote,'lel');
      }
      if(r.dry) put('drying','比热、汽化热与温度'+(r.dryLabel?'（'+r.dryLabel+'）':''),{preset:r.id,bp:r.bp,cp:r.cp,hv:r.hv},'液相比热按定值估算。'+r.props.hv[1],'hv');
    }
    if(Number.isFinite(tg)) for(const i of [1,2]) put('tg','单体 '+i,{['tg'+i]:tg},'均聚物 Tg '+tg+' ℃ · '+context('tg'),'tg');
    if(Number.isFinite(solid)&&solid>0){
      const title=(r.kv?.some(([k])=>k==='不挥发分')?'不挥发分近似质量固含 ':'质量固含 ')+solid+'%';
      const isAdd=r.kind==='助剂'||r.cat==='助剂',cure=!!r.ahew||!!r.nco;
      put('glue','物料固含',{n1:r.name,c1:isAdd?'add':'resin',s1:solid},title+'，干固体和挥发分密度需另填。','solid');
      put('glueuse','固含系数',{gc1:'',gn1:r.name,gk1:isAdd?'add':cure?'cure':'main',gf1:solid/100},title+'，对应系数 '+solid/100,'solid');
      if(!isAdd&&!cure&&solid<100) put('solid','原液固含',{c0:solid},title+'，请另核原液密度与目标固含。','solid');
      if(['丙烯酸酯 PSA','水性乳液','热熔胶'].includes(r.cat)){
        for(const id of ['coat','pump','anilox','slot','cost','order','aniloxmesh']){
          const f=tools[id].fields.find(f=>f.k==='solid');
          if(f&&solid<=(f.max??100)) put(id,'质量固含',{solid},title+'。仅当该供货液直接作为涂液时适用，其余参数需核对。','solid');
        }
      }
    }
    if(r.eew) put('epoxy','核对 EEW 范围',{basis:'eew',eew:''},'规格 '+r.eew.join('–')+' g/eq，请填入批次实测 EEW。',null,'basis');
    if(r.ahew) for(const h of window.HARDENERS.filter(x=>x.p===r)) put('epoxy',h.label+' 胺氢当量',{hardener:h.id,ahew:h.ahew},h.label+' · AHEW '+h.ahew+' g/eq');
    if(r.nco) put('units','NCO 当量',{kind:'nco',val:r.nco},'NCO '+r.nco+' wt%');
  }
  // 在同一工具中可选任意行，仅更新被指定的组分。
  function payload(c,n){
    if(!n) return {...c.values};
    return Object.fromEntries(Object.entries(c.values).map(([k,v])=>[k.replace(/\d+$/,String(n)),v]));
  }
  let api,host,notes,active=[],picker,line,mixNote;
  const rowTools=['solvmix','glue','glueuse'];
  function assign(c,fromCard){
    if(fromCard) api.open(c.tool);
    if(mixNote&&Object.keys(mixNote.values).some(k=>k in c.values)) mixNote=null;
    const multi=rowTools.includes(c.tool);
    const row=multi?(fromCard||!line?Number(Object.keys(c.values)[0].slice(-1)):Number(line.value)):0;
    if(multi&&Number(field('rows').value)<row) field('rows').value=String(row);
    const values=payload(c,row);
    if(['oven','rto','solvmix'].includes(c.tool)) values.heatMode='known';
    if(c.tool==='units'&&['kg','liter','mol'].includes(values.kind)&&!['kg','liter','mol'].includes(field('kind').value)) values.val=1;
    const channel=multi?String(row):c.channel;
    active=active.filter(a=>a.channel!==channel);
    const refs={...values};
    if(c.tool==='units'&&['kg','liter','mol'].includes(values.kind)) delete refs.val;
    active.push({c,values:refs,channel,row});
    api.apply(values);
    if(c.r.eew) field('eew').focus();
  }
  function transfer(m){
    const ingredients=new Map(m.parts), names=window.SOLVENTS.filter(s=>ingredients.has(s.cas)).map(s=>s.n+' '+ingredients.get(s.cas)+' 份').join('、');
    const out=[{tool:'solid',label:'带入稀释剂密度',values:{rhoS:m.rho},info:'混合密度 '+Number(m.rho.toPrecision(6))+' g/cm³，按体积相加。'}];
    if(m.combOnly&&m.mwComb>0&&m.lelMix>0){
      const parts=Object.fromEntries(window.SOLVENTS.filter(s=>s.safety).map((s,i)=>['mp'+i,ingredients.get(s.cas)||0]));
      out.push({tool:'oven',label:'带入烘箱排风',values:{solv:'mix',heatMode:m.model?'estimate':'known',...parts}});
      out.push({tool:'rto',label:'带入 RTO',values:{customMode:'custom',mw:m.mwComb,lel:m.lelMix,lhv:m.lhv||0},info:'按全部挥发假设估算气相组成。'+(m.model?'低位热值按质量加权，含模型估算，仅供筛算。':m.lhv?'低位热值按质量加权。':'组分热值不完整，未计算释热。')});
    }
    return out.map(x=>({...x,names}));
  }
  function resultLinks(parent,m){
    const bar=add(parent,'div',null,'mat-actions mat-transfer');
    for(const c of transfer(m)){
      const b=add(bar,'button',c.label);
      b.type='button';
      b.onclick=()=>{
        api.open(c.tool);
        mixNote=c.info?c:null;
        api.apply(c.values);
      };
    }
    if(!m.combOnly) add(parent,'p','混合液含水或缺少 LEL，暂不自动带入可燃蒸气排风与 RTO。','mat-warning');
    else add(parent,'p','仅带入混合物参数。排风与 RTO 的蒸发量、体积基准及对照比例请另核。','muted');
  }
  function actions(card,r){
    const list=choices.filter(c=>c.r===r);
    if(!list.length) return;
    const box=add(card,'div',null,'mat-actions');
    const select=add(box,'select');
    select.setAttribute('aria-label',r.name+' 的计算工具');
    const order=['solvmix','tg','epoxy','glue','drying','solid','oven','rto','residual','glueuse'];
    const rank=c=>order.includes(c.tool)?order.indexOf(c.tool):100;
    list.sort((a,b)=>rank(a)-rank(b));
    for(const c of list) add(select,'option',c.title);
    const b=add(box,'button','带入计算');
    b.type='button';
    b.onclick=()=>assign(list[select.selectedIndex],true);
  }
  function mount(calc){
    host=byId('materialLink'); host.replaceChildren();
    active=[]; line=picker=notes=mixNote=null;
    const list=choices.filter(c=>c.tool===calc.id&&!(calc.id==='epoxy'&&c.r.ahew));
    host.hidden=!list.length;
    if(host.hidden) return;
    const already=['oven','drying','rto','residual','solvmix'].includes(calc.id);
    if(!already){
      const bar=add(host,'div',null,'mat-actions');
      const filter=list.length>20?add(bar,'input'):null;
      picker=add(bar,'select'); picker.setAttribute('aria-label','从材料库选择');
      const records=[...new Set(list.map(c=>c.r))];
      function options(query){
        const matches=new Set(lib.find(query,records));
        picker.replaceChildren();
        const headline=add(picker,'option',matches.size?(query?'匹配 '+matches.size+' 种，请选择参数':'从材料库选择参数…'):'无匹配，请换关键词');
        headline.value='';
        picker.disabled=!matches.size;
        const sections=new Map();
        list.forEach((c,i)=>{
          if(!matches.has(c.r))return;
          if(!sections.has(c.label)){
            const group=add(picker,'optgroup');group.label=c.label;sections.set(c.label,group);
          }
          const name=c.r.kind==='原料'?c.r.name+' '+c.r.alias.split('/')[0].trim():c.r.n||c.r.name;
          add(sections.get(c.label),'option',name+' · '+c.label).value=String(i);
        });
        btn.disabled=true;
      }
      if(rowTools.includes(calc.id)){
        line=add(bar,'select');line.setAttribute('aria-label','写入物料行');
        for(const [n] of calc.fields.find(f=>f.k==='rows').options) add(line,'option','第 '+n+' 行').value=n;
      }
      const btn=add(bar,'button','带入');btn.type='button';btn.disabled=true;
      if(filter){
        filter.type='search';filter.placeholder='名称、缩写或 CAS';
        filter.setAttribute('aria-label','筛选可用材料');
        filter.oninput=()=>options(filter.value.trim());
      }
      options('');
      picker.onchange=()=>{
        btn.disabled=picker.selectedIndex===0;
        if(line&&picker.selectedIndex) line.value=Object.keys(list[Number(picker.value)].values)[0].slice(-1);
      };
      btn.onclick=()=>{if(picker.selectedIndex)assign(list[Number(picker.value)],false);};
    }
    notes=add(host,'div',null,'mat-notes');notes.setAttribute('aria-live','polite');
    if(['drying','epoxy'].includes(calc.id)){
      const key=calc.presets.key;
      const options=calc.presets.map;
      const controls=calc.id==='epoxy'?['ahew']:['bp','cp','hv'];
      for(const k of controls) field(k).addEventListener('input',()=>{
        if(options[field(key).value]?.[k]!==Number(field(k).value)){
          field(key).value='custom';
          reflect(calc,Object.fromEntries(calc.fields.map(f=>[f.k,field(f.k).value])));
        }
      });
    }
    if(['oven','rto','solvmix'].includes(calc.id)){
      for(const f of calc.fields.filter(f=>/^(solv|customMode|rows|s[1-5])$/.test(f.k))){
        field(f.k).addEventListener('input',()=>{field('heatMode').value='known';},true);
      }
    }
    if(calc.id==='rto') for(const k of ['solv','customMode']) field(k).addEventListener('input',()=>{
      if(field('lhv').value!=='0'){
        field('lhv').value='0';
        field('lhv').dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
  }
  function reflect(calc,v){
    if(!notes) return;
    notes.replaceChildren();
    if(mixNote&&!Object.entries(mixNote.values).every(([k,value])=>String(v[k])===String(value)))mixNote=null;
    if(mixNote)add(notes,'p',mixNote.names+'。'+mixNote.info,'mix-transfer-note');
    const seen=new Set();
    function note(r,info,url){
      const id=r.name+info;
      if(seen.has(id)) return;
      seen.add(id);
      const p=add(notes,'p');
      const b=add(p,'button',r.n||r.name); b.type='button'; b.onclick=()=>api.show(r);
      add(p,'span','　'+info+' ');
      if(url) link(p,'来源',url);
    }
    const solvent=id=>window.SOLVENTS.find(r=>r.id===id);
    function modelNote(s){
      if(!s?.props.lhvModel)return;
      const d=s.props.lhvModel;
      note(s,'尚无可核实的实测低位热值。模型估算 '+d[0]+' kJ/kg · '+(v.heatMode==='estimate'?'已启用，仅供筛算。':'未启用。选择允许估算后才计算释热。'),d[3]);
    }
    function showLel(s){
      if(!s) return;
      if(calc.id==='oven')modelNote(s);
      note(s,s.lelNote+' · '+s.mw+' g/mol',s.props.lel?.[3]);
    }
    if(calc.id==='solvmix') for(let i=1;i<=Number(v.rows);i++){
      const s=solvent(v['s'+i]);
      if(s&&Number(v['p'+i])>0) modelNote(s);
      if(s&&Number(v['p'+i])>0) note(s,s.rho+' g/cm³（'+s.props.rho[1]+'）· '+s.lelNote,s.props.lel?.[3]||s.props.rho[3]);
    }
    if(calc.id==='oven'){
      if(v.solv==='mix') window.SOLVENTS.filter(s=>s.safety).forEach((s,i)=>{if(+v['mp'+i]>0)showLel(s);});
      else showLel(solvent(v.solv));
    }
    if(calc.id==='residual')showLel(solvent(v.solvent));
    if(calc.id==='rto'&&v.customMode==='table'){
      const s=window.SOLVENTS[Number(v.solv)];
      showLel(s);
      if(s?.props.lhvModel&&Number(v.lhv)===0)modelNote(s);
      else if(s&&Number(v.lhv)===0)note(s,s.lhv?s.lhv+' kJ/kg · '+s.props.lhv[1]:'无可比低位热值，跳过释热功率。',s.props.lhv?.[3]);
    }
    if(calc.id==='drying'){
      const s=solvent(v.preset);
      if(s)note(s,(s.dryNote||'')+s.props.cp[1]+'。汽化热 '+s.props.hv[1]+'。',s.props.hv[3]);
    }
    if(calc.id==='epoxy'){
      const h=window.HARDENERS.find(h=>h.id===v.hardener);
      if(h)note(h.p,h.label+' · '+h.ahew+' g/eq',h.p.url);
    }
    if(calc.id==='units'&&v.kind==='nco') link(notes,'当量换算依据 · USDA','https://www.srs.fs.usda.gov/pubs/gtr/gtr_so104.pdf#page=90');
    active=active.filter(({c,values,row})=>(!row||row<=+v.rows)&&Object.entries(values).every(([k,value])=>(c.r.eew&&k==='eew')||String(v[k])===String(value)));
    for(const {c,row} of active){
      if(['oven','drying','rto','residual','solvmix'].includes(calc.id)||c.r.ahew&&calc.id==='epoxy')continue;
      let info=(row?'第 '+row+' 行 · ':calc.id==='tg'?c.label+' · ':'')+c.info;
      if(c.r.eew&&+v.eew>0&&(+v.eew<c.r.eew[0]||+v.eew>c.r.eew[1])) info+=' 当前输入超出所列规格。';
      note(c.r,info,c.url);
    }
    if(!picker&&!seen.size&&!mixNote) add(notes,'p','自定义输入，请核对来源、单位和测试条件。');
  }
  window.MaterialTools={choices,transfer,resultLinks,connect:x=>{api=x;},show:r=>api.show(r),actions,mount,reflect,payload};
})();
