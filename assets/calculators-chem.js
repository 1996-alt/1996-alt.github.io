/* 仅做公开物性和当量核算。两个工具均使用输入值，不含生产配方。 */
(() => {
  'use strict';
  const field=(k,label,unit,def,max,when)=>({k,label,unit,def,min:0,max,when});
  const sel=(k,label,options)=>({k,label,type:'select',options,def:options[0][0]});
  const row=(k,x,u,hi=false)=>{
    if(!Number.isFinite(x))throw new Error('结果超出可计算范围，请检查输入单位。');
    return {k,v:Number(x.toPrecision(7)),u,hi};
  };
  function checked(c,v){
    for(const f of c.fields){
      if(f.when&&!f.when(v))continue;
      const x=v[f.k];
      if(f.type==='select'){
        if(!f.options.some(([key])=>key===x))throw new Error('请选择'+f.label);
      }else if(!Number.isFinite(x)||x<=0||(f.max!=null&&x>f.max)){
        throw new Error(f.label+'须大于 0'+(f.max==null?'':'，且不超过 '+f.max)+'。');
      }
    }
  }
  const pu={
    id:'pu',group:'化学品',sign:'OH',name:'聚氨酯当量 · NCO / OH',
    keywords:'聚酯多元醇 羟基树脂 异氰酸酯 PU 双组分 固化剂 羟值 配比',
    desc:'从材料库分别带入树脂和固化剂。初始数字仅为算例，按干基标注的 OH 才需要乘树脂固含。',
    refs:[['Arkema · 当量与干基换算','https://coatingresins.arkema.com/assets/arkema/TDS_SYNOCURE%C2%AE%20862%20X%2060%20MY_MDM-18004-00-WW_en_WW.pdf#page=2'],['POLYMEG · 羟值换算','https://www.dollmar.com/wp-content/uploads/2022/09/Brochure-Polymeg.pdf#page=23']],
    fields:[
      sel('basis','羟基数据口径',[['wet','供货态 OH 质量百分数'],['dry','固体树脂 OH 质量百分数'],['wetNo','供货态羟值'],['dryNo','固体树脂羟值']]),
      field('oh','羟基含量 OH','wt%',1.7,100,v=>['wet','dry'].includes(v.basis)),
      field('ohNo','羟值','mg KOH/g',56.1,3300,v=>v.basis.endsWith('No')),
      field('solids','树脂供货态质量固含','%',50,100,v=>v.basis.startsWith('dry')),
      field('nco','固化剂供货态 NCO','wt%',21,100),
      field('ratio','当量比 NCO / OH（1 表示等当量）','倍',1),
      field('mass','树脂供货液质量','kg',1)
    ],
    calc(v){
      checked(pu,v);
      const fraction=v.basis.startsWith('dry')?v.solids/100:1;
      const eqOH=(v.basis.endsWith('No')?56100/v.ohNo:1700/v.oh)/fraction;
      const eqNCO=4200/v.nco;
      const ratio=v.ratio*eqNCO/eqOH,hard=v.mass*ratio;
      return {
        rows:[row('固化剂理论质量',hard,'kg',true),row('每 100 份供货树脂的固化剂',100*ratio,'质量份',true),row('两组分总质量',v.mass+hard,'kg'),
          row('供货态 OH',1700/eqOH,'wt%'),row('供货态羟基当量',eqOH,'g/eq'),row('供货态 NCO 当量',eqNCO,'g/eq')],
        formula:'羟基当量 = (1700 / OH% 或 56100 / 羟值) ÷ 基准系数。按固体计时系数为固含分数，按供货态计时为 1。NCO 当量 = 4200 / NCO%。固化剂质量 = 树脂供货质量 × NCO 当量 ÷ 羟基当量 × 当量比。',
        note:'仅核算指定 OH 与游离 NCO 的理论当量。未计水分、其他活泼氢及副反应，不适用于封闭型异氰酸酯。水性体系只供名义当量比较。选项不代表相容性或实际用量建议。'
      };
    }
  };
  const component={
    id:'component',group:'化学品',sign:'%',name:'助剂换算 · 有效成分与不挥发分',
    keywords:'活性物 有效含量 原液 质量固含 固形物 含量折算 助剂用量',
    desc:'按供货质量计算指定成分的质量，也可由目标成分质量反算。选用厂商明确给出的含量口径。',
    fields:[
      sel('basis','质量分数口径',[['active','有效成分'],['nv','不挥发分'],['solid','质量固含']]),
      sel('direction','换算方向',[['forward','由供货质量计算'],['reverse','由目标成分质量反算']]),
      field('pct','对应含量','wt%',50,100),
      field('feed','供货质量','kg',1,undefined,v=>v.direction==='forward'),
      field('need','目标成分质量','kg',.5,undefined,v=>v.direction==='reverse')
    ],
    calc(v){
      checked(component,v);
      const f=v.pct/100,feed=v.direction==='forward'?v.feed:v.need/f;
      const label={active:'有效成分',nv:'不挥发分',solid:'固体'}[v.basis];
      return {rows:[row('供货质量',feed,'kg',v.direction==='reverse'),row(label+'质量',feed*f,'kg',v.direction==='forward'),row(label+'质量折算',feed*f*1000,'g')],
        formula:'指定成分质量 = 供货质量 × 含量 ÷ 100。反算时用目标质量除以该质量分数。',
        note:'有效成分、指定条件下的不挥发分与实际干膜留存量可能不同。余量不能据此归为 VOC。切换口径需重新核对含量，未设置添加比例。'};
    }
  };
  window.CALCS.push(pu,component);
})();
