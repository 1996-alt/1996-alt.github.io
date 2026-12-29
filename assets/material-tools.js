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
  function register(r,tool,label,values,info,key,channel,sourceUrl){
    const c=tools[tool];
    // 切换水性牌号后，算例或上一种供货液的密度与工况黏度不属于新材料。
    if(r.water&&r.kind==='树脂'&&['coat','solid','slot','pump','anilox','aniloxmesh'].includes(tool)){
      for(const f of c.fields){
        if(['rho','rho0','wetRho','dryRho','visc'].includes(f.k)&&!(f.k in values))values[f.k]='';
      }
    }
    const url=sourceUrl||r.props?.[key]?.[3]||r.fieldUrls?.[key]||r.url;
    choices.push({r,tool,label,values,info,url,channel:channel||Object.keys(values)[0],title:c.name.split(' · ')[0]+' · '+label});
  }
  for(const r of new Set([...lib.rows,...window.CHEM_PRODUCTS])){
    const put=(...args)=>register(r,...args);
    const prop=k=>r.props?.[k];
    const context=k=>prop(k)?.[1]||r.kv?.find(([t])=>t.includes(k==='rho'?'密度':'黏度'))?.[1]||'所列牌号';
    const rho=pick(r,'rho'),vis=pick(r,'vis'),mw=pick(r,'mw'),tg=pick(r,'tg'),solid=pick(r,'solid');
    const activePct=pick(r,'active'),nv=pick(r,'nv');
    for(const nm of r.peaks||[]){
      put('uvlight','吸收峰 '+nm+' nm',{mode:'peak',nm},'目录吸收峰 '+nm+' nm，仅换算光子能量。不能直接作为灯源波长或曝光条件。');
    }
    if(r.mfft!=null){
      const [low,high]=Array.isArray(r.mfft)?r.mfft:[r.mfft,r.mfft];
      put('mfft','填实测膜温',{low,high,actual:''},'原表 MFFT '+(low===high?low:low+'–'+high)+' ℃。仅限本分散体。');
    }
    if(r.dryNo)put('pu','干基羟值',{basis:'dryNo',ohNo:r.dryNo,solids:solid},'干基羟值 '+r.dryNo+' mg KOH/g，以不挥发分 '+solid+'% 近似固含。仅作官能团换算，不能据此判断配伍或固化效果。',null,'polyol');
    if(r.massRange&&r.kind==='助剂')put('bounds','固含区间',{basis:'fraction',low:r.massRange[0],high:r.massRange[1]},'供货态质量固含区间，不能推断有效成分或留膜量。');
    if(r.surface)put('wetting','表面张力 · 填接触角',{gamma:r.surface,theta:''},'供货态 '+r.surface+' mN/m（'+(r.surfaceTemp||'20 ℃')+'）。请填写同温度、同一液体在目标基材上的平衡接触角。');
    if(r.uvMw&&r.uvF)put('uveq','标称双键当量',{mw:r.uvMw,func:r.uvF},'标称摩尔质量 '+r.uvMw+' g/mol，官能度 '+r.uvF+'。请填写该单体的净质量。');
    if(r.partPct)put('uvblend','已含 '+r.part,{pct:r.partPct},'已含 '+r.part+' '+r.partPct+'%，按质量口径拆分，须核实原表基准。');
    const volumeInfo=r.kv?(r.series?'系列密度 ':'密度 ')+context('rho'):'密度 '+rho+' g/cm³ · '+context('rho');
    if(Number.isFinite(rho)&&rho>0){
      put('units','kg → L',{kind:'kg',rho},volumeInfo,'rho');
      put('units','L → kg',{kind:'liter',rho},volumeInfo,'rho');
    }
    if(Number.isFinite(mw)&&mw>0) put('units','g → mol',{kind:'mol',mw},'摩尔质量 '+mw+' g/mol'+(r.pureCas?'，仅按纯组分质量计，需先折算纯度。':''),'mw');
    if(r.manualVis)put('units','填写黏度',{kind:'visc',val:''},r.limit);
    for(const [src,value,t,url] of r.visSources||[]){
      const label=src+' · '+value+' mPa·s（'+t+' ℃）';
      register(r,'units',label,{kind:'visc',val:value},label+'。按所选来源换算，不能跨温度使用或作为批次规格。',null,'kind',url);
    }
    if(Number.isFinite(vis)&&vis>0) put('units','黏度',{kind:'visc',val:vis},vis+' mPa·s · '+context('vis'),'vis');
    for(const [basis,key,label,unit] of [['vis','vis','黏度','mPa·s'],['rho','rho','密度','g/cm³'],['group','group','氮丙啶基含量','meq/g'],['soft','soft','软化点','℃'],['melt','melt','熔程','℃']]){
      const interval=r[key+'Range'];
      if(!interval)continue;
      const [low,high]=interval;
      const original=r.kv.find(([k])=>k.includes(label))?.[1];
      put('bounds',label,{basis,low,high},label+' '+low+'–'+high+' '+unit+'。原表 '+original+'。'+r.limit,key);
    }
    if(r.cat==='增粘树脂'&&rho>0)put('glue','干基树脂实体',{n1:r.name,c1:'solid',rs1:rho},volumeInfo+'。仅用于纯干树脂净重，溶液另计。');
    if(r.oxideRange)put('bounds',r.oxide+' 含量',{basis:'oxide',low:r.oxideRange[0],high:r.oxideRange[1]},r.oxide+' 含量 '+r.oxideRange.join('–')+'%，仅用于氧化物质量。');
    if(r.waxTemp)put('units','蜡相熔点',{kind:'temp',val:r.waxTemp},'蜡相熔点 '+r.waxTemp+' ℃，仅作温标换算。');
    if(r.ohNumber)put('pu','供货态羟值',{basis:'wetNo',ohNo:r.ohNumber},'羟值 '+r.ohNumber+' mg KOH/g，仅计本组分羟基当量。不能由此推断反应程度或推荐固化配比。',null,'polyol');
    if(r.dryAdd){
      put('glue','干基粉体',{n1:r.name,c1:'solid',rs1:rho},volumeInfo+'。仅限已扣除挥发物的干粉。');
      put('glueuse','干基助剂',{gc1:'',gn1:r.name,gk1:'add',gf1:1},'按干基净重全部留膜估算。');
    }
    if(r.oil){
      const [low,high]=r.oil;
      const label=r.volumeOil?'体积吸油值':'质量吸油量';
      const desc=r.kv.find(([k])=>k.startsWith('吸油'))[1];
      put('oil',label,{basis:r.volumeOil?'vol':'mass',low,high},desc+'。'+r.limit);
    }
    const acid=pick(r,'acid');
    if(Number.isFinite(acid))put('acid','酸值',{av:acid},acid+' mg KOH/g，'+(r.acidDry?'请输入干基质量。':r.water?'请输入供货态质量。':'按对应材料标注的质量基准。'),'acid');
    if(r.manualAcid)put('batch','实测树脂实体密度',{sample:'resin',net:'',volume:'',temperature:''},'输入固态树脂的实测净重、实体体积与温度。'+r.limit);
    if(r.manualAcid)put('acid','填写批次酸值',{av:''},r.limit);
    if(r.manualAcid||r.manualPsa){
      for(const [kind,label] of [['kg','kg → L'],['liter','L → kg']])
        put('units',label+' · 填密度',{kind,rho:''},'需填入对应温度下实测密度。'+r.limit);
    }
    if(r.manualPsa)put('batch','填写称量与体积',{sample:'liquid',wet:'',dry:'',vol:'',mode:'off'},r.limit+' 仅按本次输入计算。');
    if(r.soft)put('units','软化点',{kind:'temp',val:r.soft},'软化点 '+r.kv.find(([k])=>k==='软化点')[1]+'。仅作温标换算。');
    if(r.pack)put('tack','每袋净重',{pkg:'bag',pack:r.pack,pct:''},'每袋 '+r.pack+' kg。需填写实测固含，包装规格不代表树脂纯度。','pack');
    if(r.manualPsa){
      put('solid','填写批次固含与密度',{c0:'',rho0:''},'固含和密度均需实测。'+r.limit);
      put('units','填写批次黏度',{kind:'visc',val:''},'需填写实测动力黏度（mPa·s）。'+r.limit);
    }
    if(['填料','颜料'].includes(r.kind)){
      const dryLabel='干基'+r.kind;
      const valid=rho>0&&Number.isFinite(rho);
      put('pvc',valid?'颗粒密度':'填写颗粒密度',{rho1:valid?rho:''},valid?volumeInfo+'。'+r.limit:'未给出可用颗粒密度，请手填，勿用振实密度。');
      if(valid)put('glue',dryLabel,{n1:r.name,c1:'solid',rs1:rho},volumeInfo+'。仅计干粉质量，另扣水分。');
      put('glueuse',dryLabel,{gc1:'',gn1:r.name,gk1:'fill',gf1:1},'按干粉净重全部留膜，须先扣除水分和挥发分。');
    }
    if(r.dryRho)put('pvc','干粘结料密度',{dryRho:r.dryRho},'单独成膜的体积密度约 '+r.dryRho+' g/cm³。粘结料按干重计。');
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
    const nvLabel=r.kv?.find(([key])=>key==='不挥发分')?.[1]||prop('nv')?.[1];
    const nominal=solid??(r.nv&&nvLabel?r.nv:null);
    const title=(nvLabel?'不挥发分近似质量固含 ':'质量固含 ')+nominal+'%';
    if(r.water&&r.kind==='树脂'&&(r.massRange||nominal>0)){
      const [low,high]=r.massRange||[nominal,nominal];
      const basis=nvLabel?'以不挥发分近似质量固含，须确认试验口径。':'按质量固含计。';
      put('watercoat',low===high?'标称固含':'固含区间',{low,high},(low===high?low:low+'–'+high)+'%。'+basis+'仅适用于该供货液直接涂布。');
      if(!nominal)put('batch','填写实测值',{sample:'liquid',wet:'',dry:'',vol:'',mode:'off'},'无单一标称值，请填样品称量与体积。');
    }
    const isAdd=r.kind==='助剂',cure=r.kind==='固化剂';
    const feed=r.feed||['丙烯酸酯 PSA','水性乳液','热熔胶','羟基树脂'].includes(r.cat);
    const hasDensity=Number.isFinite(rho)&&rho>0;
    if(activePct>0)put('component','有效成分',{basis:'active',pct:activePct},'有效成分 '+activePct+'%，不等同于固含。','active','fraction');
    if(nv||nvLabel&&solid)put('component','不挥发分',{basis:'nv',pct:nv||solid},'不挥发分 '+(r.kv?nvLabel:nv+'% · '+nvLabel),'nv','fraction');
    else if(solid>0)put('component','质量固含',{basis:'solid',pct:solid},title,'solid','fraction');
    if(Number.isFinite(nominal)&&nominal>0){
      const original=nvLabel||r.kv?.find(([k])=>k.includes('固含'))?.[1];
      const details=title+(original&&original!==nominal+'%'?'，原表 '+original:'');
      put('glue','物料固含',{n1:r.name,c1:isAdd?'add':cure?'other':'resin',s1:nominal,...(r.dryRho?{rs1:r.dryRho}:{})},
        details+(r.dryRho?'。以单独成膜密度 '+r.dryRho+' g/cm³ 近似干相密度，挥发分密度另填。':'。干固体和挥发分密度需另填。'),'solid');
      put('glueuse','固含系数',{gc1:'',gn1:r.name,gk1:isAdd?'add':cure?'cure':'main',gf1:nominal/100},details+'，对应系数 '+nominal/100,'solid');
      if(!isAdd&&!cure&&nominal<100) put('solid',hasDensity?'原液固含与密度':'原液固含',{c0:nominal,...(hasDensity?{rho0:rho}:{})},details+(hasDensity?'。'+volumeInfo:'。请核对原液密度')+'。目标固含另核。','solid');
      if(r.cat?.includes('PSA'))put('tack','仅聚合物为不挥发分时',{basePct:nominal},details+'。仅当全部固体均为基础聚合物时使用，含其他固体时请改填净含量。','solid');
      if(feed){
        const single='。仅当供货液直接作为涂液时适用。干膜密度及工况黏度需另核。';
        for(const id of ['coat','pump','anilox','slot','cost','order','aniloxmesh']){
          const f=tools[id].fields.find(f=>f.k==='solid');
          const wetKey=id==='aniloxmesh'?'wetRho':'rho';
          const wet=hasDensity&&tools[id].fields.some(x=>x.k===wetKey);
          const dry=r.dryRho&&tools[id].fields.some(x=>x.k==='dryRho');
          const extra=dry?{dryRho:r.dryRho}:{};
          if(f&&nominal<=(f.max??100))put(id,dry?'固含与膜密度'+(wet?'、湿液密度':''):wet?'固含与湿液密度':'质量固含',{solid:nominal,...extra,...(wet?{[wetKey]:rho}:{})},details+(wet?'。'+volumeInfo:tools[id].fields.some(x=>x.k===wetKey)?'。未带入湿液密度，请另核':'')+(dry?'。膜密度约 '+r.dryRho+' g/cm³，仅限该分散体单独成膜':'')+single,'solid');
        }
        if(hasDensity)put('units','湿厚 → 面密度',{kind:'len',rho,solid:nominal},details+'。'+volumeInfo+single,'solid');
      }
    }
    if(r.oh){
      const basis=r.dryOH?'dry':'wet';
      put('pu','树脂 OH',{basis,oh:r.oh,...(r.dryOH?{solids:solid}:{})},
        (r.dryOH?'干基 OH '+r.oh+'%，'+(nvLabel?'不挥发分近似固含 ':'树脂固含 ')+solid+'%':'供货态 OH '+r.oh+'%，已含溶剂影响')+'。请核实另一组分的 NCO。',null,'polyol');
    }
    if(r.ncoRange)put('pu','核对批次 NCO',{nco:''},'NCO 规格 '+r.ncoRange.join('–')+'%，请填入批次检验值。','nco','isocyanate');
    if(r.nco)put('pu','固化剂 NCO',{nco:r.nco},'供货态 NCO '+r.nco+' wt%。请核实另一组分的 OH。',null,'isocyanate');
    if(r.eew) put('epoxy','核对 EEW 范围',{basis:'eew',eew:''},'规格 '+r.eew.join('–')+' g/eq，请填入批次实测 EEW。',null,'basis');
    if(r.ahew) for(const h of window.HARDENERS.filter(x=>x.p===r)) put('epoxy',h.label+' 胺氢当量',{hardener:h.id,ahew:h.ahew},h.label+' · AHEW '+h.ahew+' g/eq');
    if(r.nco) put('units','NCO 当量',{kind:'nco',val:r.nco},'NCO '+r.nco+' wt%');
  }
  // 在同一工具中可选任意行，仅更新被指定的组分。
  function payload(c,n){
    if(!n) return {...c.values};
    return Object.fromEntries(Object.entries(c.values).map(([k,v])=>[k.replace(/\d+$/,String(n)),v]));
  }
  let api,host,notes,active=[],picker,line,mixNote,transferNote;
  const rowTools=['solvmix','glue','glueuse','pvc'];
  function assign(c,fromCard,chosen){
    if(fromCard) api.open(c.tool);
    if(c.tool==='glue'&&!chosen){
      const dlg=add(document.body,'dialog',null,'pl-dialog');
      dlg.onclose=()=>dlg.remove();
      add(dlg,'strong','加入配方 · '+c.r.name);
      add(dlg,'p',c.info);
      const grid=add(dlg,'div',null,'pl-grid'),select=add(add(grid,'label','写入行'),'select');
      select.setAttribute('aria-label','选择配方行');
      const firstFree=Array.from({length:8},(_,i)=>i+1).find(i=>!field('n'+i).value&&!(+field('w'+i).value));
      for(let i=1;i<=8;i++)add(select,'option',i+' · '+(field('n'+i).value||'未命名')+' / '+(field('w'+i).value||0)+' kg').value=i;
      select.value=fromCard?String(firstFree||1):line.value;
      const amount=add(add(grid,'label','投料 kg'),'input');
      amount.type='number';amount.min=0;amount.step='any';amount.inputMode='decimal';
      function refresh(){amount.value=+field('w'+select.value).value||'';}
      select.onchange=refresh;refresh();
      const warn=add(dlg,'p','仅覆盖所选行。若保留示例物料，示例投料也会参与计算。更换物料将清除该行旧单价和未核实物性。','mat-warning');
      const plainDemo=Array.from({length:8},(_,j)=>j+1).every(i=>['n','w','s','c','r','rs','rv','price','species'].every(k=>String(tools.glue.presets.map.demo[k+i])===field(k+i).value));
      if(plainDemo&&fromCard){
        select.value=1;
        amount.value='';
      }
      const fresh=plainDemo?add(add(dlg,'label',null,'pl-confirm'),'input'):null;
      if(fresh){
        fresh.type='checkbox';fresh.checked=fromCard;
        fresh.parentElement.append('清除虚构示例行，从当前材料开始配方');
      }
      const bar=add(dlg,'div',null,'pl-bar');
      const ok=add(bar,'button','确认写入','pl-primary');
      ok.onclick=()=>{
        if(!(Number.isFinite(+amount.value)&&+amount.value>0)){warn.textContent='请填写大于零的投料质量。';return;}
        const i=Number(select.value);
        if(fresh?.checked){
          for(const [k,x] of Object.entries(tools.glue.presets.map.blank))if(/\d$/.test(k)||['preset','densityMode','measuredRho'].includes(k))field(k).value=x;
          field('rows').value=String(i);
        }
        field('w'+i).value=amount.value;
        dlg.close();assign(c,false,i);
      };
      add(bar,'button','取消').onclick=()=>dlg.close();
      dlg.showModal();
      return;
    }
    if(mixNote&&Object.keys(mixNote.values).some(k=>k in c.values)) mixNote=null;
    const multi=rowTools.includes(c.tool)&&!(c.tool==='pvc'&&'dryRho' in c.values);
    const row=chosen||(multi?(fromCard||!line?Number(Object.keys(c.values)[0].slice(-1)):Number(line.value)):0);
    if(multi&&Number(field('rows').value)<row) field('rows').value=String(row);
    const values=payload(c,row);
    if(c.tool==='glue'){
      // 替换物料后，旧物料单价、密度和挥发组成不再适用。
      const replacement=field('n'+row).value!==values['n'+row];
      if(replacement){
        field('price'+row).value='';
        field('species'+row).value=c.r.kind==='溶剂'?c.r.id:'';
        for(const key of ['rs','rv'])if(!(key+row in values))field(key+row).value='';
        field('measuredRho').value='';
        if(field('densityMode').value!=='mass'&&values['c'+row]!=='solid'&&values['c'+row]!=='vol')field('densityMode').value='mass';
      }
    }
    if(['oven','rto','solvmix'].includes(c.tool)) values.heatMode='known';
    if(c.tool==='units'&&['kg','liter','mol','len'].includes(values.kind)&&field('kind').value!==values.kind) values.val=1;
    if(!multi&&c.r.kind==='树脂'&&c.tool!=='units'&&c.tool!=='pvc'){
      const densityKey=({solid:'rho0',coat:'rho',pump:'rho',slot:'rho',anilox:'rho',aniloxmesh:'wetRho'})[c.tool];
      for(const k of [densityKey,...(['coat','aniloxmesh'].includes(c.tool)?['dryRho']:[])])
        if(k&&!(k in values)&&active.some(a=>k in a.values))field(k).value='';
    }
    const channel=multi?String(row):c.channel;
    active=active.filter(a=>a.channel!==channel);
    const refs={...values};
    if(c.r.water||c.tool==='batch')for(const k of Object.keys(refs))if(refs[k]==='')delete refs[k];
    if(c.tool==='wetting')delete refs.theta;
    if(c.r.manualVis&&values.val==='')delete refs.val;
    if(c.tool==='mfft')delete refs.actual;
    if(c.tool==='batch'){
      for(const k of ['wet','vol','dry','net','volume','temperature','vis'])field(k).value='';
      delete refs.mode;
    }
    if(c.tool==='units'&&['kg','liter','mol','len'].includes(values.kind)) delete refs.val;
    active.push({c,values:refs,channel,row});
    const before={};
    for(const f of tools[c.tool].fields){
      const el=field(f.k);
      if(el) before[f.k]=el.value;
    }
    const updated=Object.keys(values).filter(k=>field(k));
    const retained=tools[c.tool].fields.filter(f=>!(f.k in values)&&before[f.k]!=null&&String(before[f.k])!=='');
    transferNote={
      updated:updated.map(k=>(tools[c.tool].fields.find(f=>f.k===k)?.label||k)+'＝'+values[k]),
      retained:retained.map(f=>f.label+'＝'+before[f.k])
    };
    api.apply(values);
    const blank=Object.keys(values).find(k=>values[k]===''&&field(k)?.type==='number');
    if(blank)field(blank).focus();
    if(c.r.eew&&c.tool==='epoxy') field('eew').focus();
    if(c.r.ncoRange&&c.tool==='pu')field('nco').focus();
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
  function batchTargets({solid,rho}){
    const out=[];
    for(const id of ['coat','pump','solid','anilox','aniloxmesh','slot','cost','order']){
      if(id==='solid'&&solid===100)continue;
      const map=id==='solid'?{c0:solid,rho0:rho}:{solid,[id==='aniloxmesh'?'wetRho':'rho']:rho};
      const values=Object.fromEntries(Object.entries(map).filter(([k])=>tools[id].fields.some(f=>f.k===k)));
      if(!Object.entries(values).every(([k,x])=>{
        const f=tools[id].fields.find(f=>f.k===k);
        return Number.isFinite(x)&&x>0&&x>=(f.min??0)&&x<=(f.max??Infinity);
      }))continue;
      if(tools[id].fields.some(f=>f.k==='dryRho'))values.dryRho='';
      out.push({tool:id,values});
    }
    return out;
  }
  function densityLinks(parent,{rho,temp}){
    const bar=add(parent,'div',null,'mat-actions mat-transfer');
    for(const [kind,label] of [['kg','kg → L'],['liter','L → kg']]){
      const btn=add(bar,'button','换算实体体积 · '+label);
      btn.type='button';
      btn.onclick=()=>{
        api.open('units');
        mixNote={names:'实测树脂样品',info:temp+' ℃，实体密度 '+Number(rho.toPrecision(7))+' g/cm³。仅限实体质量与体积。',values:{kind,rho}};
        api.apply({kind,rho,val:1});
      };
    }
  }
  function batchLinks(parent,batch){
    const bar=add(parent,'div',null,'mat-actions mat-transfer');
    const targets=batchTargets(batch);
    if(!targets.length)add(bar,'p','当前数据超出目标计算工具的范围，请核实输入。','mat-warning');
    for(const t of targets){
      const btn=add(bar,'button','带入'+tools[t.tool].name.split(' · ')[0]);
      btn.type='button';
      btn.onclick=()=>{
        api.open(t.tool);
        const info='以本次不挥发分 '+Number(batch.solid.toPrecision(6))+'% 近似质量固含。'+
          (Object.keys(t.values).some(k=>/^(rho0?|wetRho)$/.test(k))?'湿液密度 '+Number(batch.rho.toPrecision(6))+' g/cm³。':'')+
          '其他工况请核实。';
        mixNote={names:'手填批次样品',info,values:Object.fromEntries(Object.entries(t.values).filter(([,v])=>v!==''))};
        if(field('visc'))field('visc').value='';
        api.apply(t.values);
      };
    }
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
    const order=['batch','uvlight','uveq','uvblend','wetting','solvmix','tg','epoxy','pu','bounds','component','oil','pvc','acid','glue','drying','solid','oven','rto','residual','glueuse'];
    const rank=c=>c.tool==='watercoat'?-2:c.tool==='mfft'?-1:c.tool==='pvc'&&c.values.rho1>0?2.5:order.includes(c.tool)?order.indexOf(c.tool):100;
    list.sort((a,b)=>rank(a)-rank(b));
    for(const c of list) add(select,'option',c.title);
    const b=add(box,'button','带入计算');
    b.type='button';
    b.onclick=()=>assign(list[select.selectedIndex],true);
  }
  function mount(calc,saved){
    host=byId('materialLink'); host.replaceChildren();
    active=saved?.active||[]; line=picker=notes=null; mixNote=saved?.mixNote||null; transferNote=saved?.transferNote||null;
    const list=choices.filter(c=>c.tool===calc.id&&!(calc.id==='epoxy'&&c.r.ahew));
    host.hidden=!list.length;
    if(host.hidden) return;
    const already=['oven','drying','rto','residual','solvmix'].includes(calc.id);
    if(!already){
      const bar=add(host,'div',null,'mat-actions');
      const filter=list.length>20||calc.id==='pu'?add(bar,'input'):null;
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
        if(line&&picker.selectedIndex){
          const key=Object.keys(list[Number(picker.value)].values)[0];
          line.disabled=calc.id==='pvc'&&key==='dryRho';
          if(!['pvc','glue'].includes(calc.id))line.value=key.slice(-1);
        }
      };
      btn.onclick=()=>{if(picker.selectedIndex)assign(list[Number(picker.value)],false);};
    }
    notes=add(host,'div',null,'mat-notes');notes.setAttribute('aria-live','polite');
    if(calc.refs){
      const links=add(host,'div',null,'mat-refs');
      for(const [title,url] of calc.refs)link(links,title,url);
    }
    if(['bounds','oil'].includes(calc.id)){
      field('basis').addEventListener('input',()=>{
        field('low').value=field('high').value='';
      },true);
    }
    if(calc.id==='component'){
      field('basis').addEventListener('input',()=>{field('pct').value='';},true);
    }
    if(calc.id==='pu'){
      field('basis').addEventListener('input',()=>{
        for(const k of ['oh','ohNo','solids'])field(k).value='';
      },true);
    }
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
    if(transferNote){
      add(notes,'p','本次更新字段：'+(transferNote.updated.join('；')||'无')+'。','mat-transfer-updated');
      add(notes,'p','仍保留用户原值的字段：'+(transferNote.retained.join('；')||'无')+'。未映射字段不会被静默覆盖。','mat-transfer-keep');
    }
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
    active=active.filter(({c,values,row})=>(!row||row<=+v.rows)&&Object.entries(values).every(([k,value])=>(value===''&&(c.r.manualPsa||c.r.manualAcid||c.tool==='pvc'||c.tool==='tack'))||(c.r.eew&&k==='eew')||(c.r.ncoRange&&k==='nco')||String(v[k])===String(value)));
    for(const {c,row} of active){
      if(['oven','drying','rto','residual','solvmix'].includes(calc.id)||c.r.ahew&&calc.id==='epoxy')continue;
      let info=(row?'第 '+row+' 行 · ':calc.id==='tg'?c.label+' · ':'')+c.info;
      if(c.tool==='epoxy'&&c.r.eew&&+v.eew>0&&(+v.eew<c.r.eew[0]||+v.eew>c.r.eew[1])) info+=' 当前输入超出所列规格。';
      if(c.tool==='pu'&&c.r.ncoRange&&+v.nco>0)info='NCO 手填 '+v.nco+'%，手册范围 '+c.r.ncoRange.join('–')+'%。'+
        (v.nco<c.r.ncoRange[0]||v.nco>c.r.ncoRange[1]?'超出手册范围，请复核。':'');
      note(c.r,info,c.url);
      if(c.r.refs?.length){const refs=add(notes,'div',null,'mat-files');for(const [title,url] of c.r.refs)link(refs,title,url);}
    }
    if(calc.id==='pu'){
      const missing=['polyol','isocyanate'].filter(ch=>!active.some(a=>a.channel===ch));
      if(missing.length)add(notes,'p',missing.map(ch=>ch==='polyol'?'树脂 OH':'固化剂 NCO').join('、')+' 当前为算例或手填值，请核对。','mat-warning');
    }
    if(!picker&&!seen.size&&!mixNote) add(notes,'p','自定义输入，请核对来源、单位和测试条件。');
  }
  function fromGrade(c){
    if(choices.includes(c)&&c.tool==='glue')assign(c,true);
  }
  function fromMeasurement(t,note){
    api.open(t.tool);
    active=active.filter(a=>!Object.keys(a.values).some(k=>k in t.values));
    mixNote={...note,values:{solid:t.values.solid,rho:t.values.rho}};
    api.apply(t.values);
  }
  window.MaterialTools={fromGrade,fromMeasurement,snapshot:()=>({active,mixNote,transferNote}),choices,transfer,batchTargets,batchLinks,densityLinks,resultLinks,connect:x=>{api=x;},show:r=>api.show(r),actions,mount,reflect,payload};
})();
