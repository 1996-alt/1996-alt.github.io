// 三层狭缝供胶。虚构示例，泵速均指泵轴转速。
(()=>{
  'use strict';
  const names=['上层','芯层','下层'];
  const reverse=v=>v.mode==='reverse';
  const direct=v=>v.mode==='direct';
  const cured=v=>reverse(v)&&v.basis==='cured';
  const fields=[
    {k:'mode',label:'计算方式',type:'select',def:'reverse',options:[
      ['reverse','厚度算泵速'],['pump','泵速算湿厚'],['direct','实测流量算湿厚']
    ]},
    {k:'basis',label:'目标厚度类型',type:'select',def:'cured',when:reverse,
      options:[['cured','固化后厚度'],['wet','涂布湿厚']]},
    {k:'width',label:'有效涂宽',unit:'mm',def:800,min:0.001},
    {k:'speed',label:'线速',unit:'m/min',def:5,min:0.001}
  ];
  for(const [i,name] of names.entries()){
    const add=(prefix,label,unit,def,min,when)=>fields.push({k:prefix+i,label:name+label,unit,def,min,when});
    add('h','目标厚度','μm',i===1?240:40,0,reverse);
    add('r','厚度保留率','%',100,0.000001,cured);
    add('n','泵轴转速','转/分',80,0,v=>v.mode==='pump');
    add('a','实测流量','L/min',i===1?0.96:0.16,0,direct);
    add('d','泵排量','mL/转',i===1?12:2,0.000001,v=>!direct(v));
    add('c','泵修正','%',100,0.000001,v=>!direct(v));
    add('g','出胶开口','μm',i===1?300:120,0.001);
  }
  const defaults=Object.fromEntries(fields.map(f=>[f.k,String(f.def)]));
  const display=(x,places=2)=>x!==0&&Math.abs(x)<10**(-places)?x.toPrecision(3):String(+x.toFixed(places));
  function calc(v){
    for(const f of fields){
      if(f.when&&!f.when(v))continue;
      const x=v[f.k];
      if(f.options?!f.options.some(([k])=>x===k):!Number.isFinite(x)||x<f.min)
        throw Error('请核对'+f.label+'的数值或单位。');
    }
    const area=v.width*v.speed;
    const layers=names.map((name,i)=>{
      const trans=direct(v)?null:v['d'+i]*(v['c'+i]/100);
      let flow,wet,rpm=null;
      if(reverse(v)){
        wet=v['h'+i]/(cured(v)?v['r'+i]/100:1);
        flow=wet*area/1e6;
        rpm=flow*1000/trans;
      }else{
        if(direct(v))flow=v['a'+i];
        else {rpm=v['n'+i];flow=rpm*trans/1000;}
        wet=flow*1e6/area;
      }
      const velocity=flow*1e6/v.width/v['g'+i];
      if(![area,wet,flow,velocity,rpm??0,trans??1].every(Number.isFinite))throw Error(name+'数值超出计算范围。');
      return {name,rpm,wet,flow,velocity};
    });
    const sum=key=>layers.reduce((total,layer)=>total+layer[key],0);
    const totalWet=sum('wet'),totalFlow=sum('flow');
    if(!Number.isFinite(totalWet+totalFlow))throw Error('总量超出计算范围。');
    const rows=[];
    const add=(k,x,u,hi=false,p=2)=>rows.push({k,v:display(x,p),u,hi});
    if(!direct(v))for(const layer of layers)add(layer.name+'泵速',layer.rpm,'转/分',reverse(v));
    for(const layer of layers)add(layer.name+'湿厚',layer.wet,'μm',!reverse(v));
    add('总湿厚',totalWet,'μm',true);
    add('合计流量',totalFlow,'L/min',true,4);
    for(const layer of layers){
      add(layer.name+'流量',layer.flow,'L/min',false,4);
      add(layer.name+'缝内均速',layer.velocity,'m/min',false,3);
    }
    const formula=[
      cured(v)?'湿厚 = 固化后厚度 ÷ (厚度保留率 / 100)':'',
      reverse(v)?'流量 (L/min) = 湿厚 (μm) × 涂宽 (mm) × 线速 (m/min) ÷ 1,000,000':'湿厚 (μm) = 流量 (L/min) × 1,000,000 ÷ 涂宽 (mm) ÷ 线速 (m/min)',
      direct(v)?'':reverse(v)?'泵速 (转/分) = 流量 × 1000 ÷ 排量 (mL/转) ÷ (泵修正 / 100)':'流量 (L/min) = 泵速 × 排量 (mL/转) × (泵修正 / 100) ÷ 1000',
      '缝内均速 (m/min) = 流量 × 1,000,000 ÷ 涂宽 (mm) ÷ 出胶开口 (μm)'
    ].filter(Boolean).join('\n');
    const note=(cured(v)?'保留率 = 固化后厚度 ÷ 湿厚 × 100%，膨胀时可超过 100%。':'')+
      (!direct(v)&&names.some((_,i)=>v['c'+i]>100)?'泵修正高于 100%，请核对标定条件。':'')+
      '假设三层等宽，各路稳态、独立供胶，无额外分流或回流。缝内均速不代表层间速度。示例仅供试算，实际转速需核对泵的工作范围和出胶量。';
    return {layers,totalFlow,totalWet,rows,formula,note,speed:v.speed};
  }
  function node(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  function mountForm(form){
    const wrap=node('div','vhb-work');
    const book=node('div','vhb-book');
    const field=k=>form.querySelector('[data-key="'+k+'"]').closest('.field');
    const basics=node('div','vhb-basics');
    basics.append(...['mode','basis','width','speed'].map(field));
    const panels=node('div','vhb-panels');
    names.forEach((name,i)=>{
      const panel=node('section','vhb-layer');
      panel.append(node('h3','',name));
      for(const prefix of ['h','r','n','a','d','c','g']){
        const line=field(prefix+i);
        const label=line.querySelector('label');
        line.querySelector('[data-key]').setAttribute('aria-label',name+' '+label.textContent.slice(name.length));
        label.firstChild.nodeValue=label.firstChild.nodeValue.slice(name.length);
        panel.append(line);
      }
      panels.append(panel);
    });
    wrap.append(book,basics,panels,node('p','vhb-tip','保留率为固化后厚度与湿厚之比，填 100 表示等厚。泵排量单位为 mL/转（cc/转），若已用实测每转出胶量，泵修正填 100。出胶开口为各路净缝高。'));
    form.append(wrap);
    window.VhbRecipes.mount(book,form,defaults);
  }
  function renderDetails(box,data){
    const withPump=data.layers[0].rpm!==null;
    const panel=node('div','vhb-variants');
    panel.append(node('h3','',withPump?'保持湿厚时的泵速对照':'保持湿厚时的流量对照'));
    panel.append(node('p','vhb-tip',withPump?'三路泵速单位为转/分。按排量与修正系数不变估算。':'各路流量单位为 L/min。'));
    const table=node('table');
    const head=table.createTHead().insertRow();
    ['线速 m/min',...names,'合计 L/min'].forEach(x=>head.append(node('th','',x)));
    const body=table.createTBody();
    for(const factor of [0.8,0.9,1,1.1,1.2]){
      const tr=body.insertRow();
      if(factor===1)tr.className='vhb-current';
      tr.append(node('th','',display(data.speed*factor,3)));
      data.layers.forEach(l=>{
        const cell=tr.insertCell();
        cell.textContent=display((withPump?l.rpm:l.flow)*factor,withPump?2:4);
        if(withPump)cell.append(node('small','',display(l.flow*factor,4)+' L/min'));
      });
      tr.insertCell().textContent=display(data.totalFlow*factor,4);
    }
    panel.append(table);box.append(panel);
  }
  const list=window.CALCS;
  const index=list.findIndex(c=>c.id==='pump');
  list.splice(index===-1?list.length:index+1,0,{
    id:'vhb',name:'VHB 三层供胶 · 泵速与厚度',group:'涂布头',sign:'3L',isNew:true,
    desc:'三层狭缝共挤，按厚度反算泵速，或从泵速、实测流量核对湿厚。初值为虚构示例，请勿输入涉密数据。',
    keywords:'三层共挤 三层狭缝 涂布 泡棉 UV 压敏胶 计量泵 泵速反算 流量 排量 固化 配方',
    fields,calc,mountForm,renderDetails
  });
})();
