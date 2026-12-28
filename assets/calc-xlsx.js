// 计算表只交换当前工具的字段和值。分组是本页临时对比，存档只记录表单中选中的一组。
// 模板按 window.CALCS 字段生成，覆盖 rollcure、thermline、uvline 在内的全部计算工具。
window.CalcExcel=(()=>{
  'use strict';
  const w=window,X=w.XlsxLite,keys=['C','D','E'],tag='涂布工艺助手 · 参数表 1';
  const text=x=>String(x??'').trim();
  const visible=(f,v)=>!f.when||f.when(v);
  const widths=[36,16,21,21,21,48,19];
  const percent=f=>/%/.test(f.unit||'');
  const fractional=f=>f.unit==='0.13 表示 13%';
  const label=(f,x)=>f.type==='select'?f.options.find(o=>String(o[0])===String(x))?.[1]??x:x;
  function number(f,x){
    const s=text(x),pct=s.endsWith('%')||s.endsWith('％');
    const value=pct?s.slice(0,-1).trim():s;
    if(pct&&!percent(f))throw Error('单位不是百分数');
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value))throw Error('请填有效数字');
    const n=Number(value)/(pct&&fractional(f)?100:1);
    if(!Number.isFinite(n)||n===0&&/[1-9]/.test(value.split(/[eE]/)[0]))throw Error('数值超出范围');
    return n;
  }
  function parse(f,x){
    const s=text(x);
    if(f.type==='text'){
      if(s.length>300||/[\r\n]/.test(s))throw Error('请填写不超过 300 字的单行文本');
      return s;
    }
    if(f.type==='textarea'){
      if(s.length>4000)throw Error('请填写不超过 4000 字的文本');
      return s;
    }
    if(f.type==='select'){
      const options=f.options.filter(([k,v])=>s===String(k)||s===text(v));
      if(options.length!==1)throw Error('请按模板选择或填写对应选项');
      return String(options[0][0]);
    }
    return number(f,x);
  }
  function run(calc,column,index,importing){
    const v={},cells={},fail=(i,msg)=>{throw Error((importing?keys[index]+(i+4)+' · ':'')+calc.fields[i].label+'，'+msg);};
    const missing=[];
    calc.fields.forEach((f,i)=>{
      const blank=!text(column[i]);
      missing[i]=blank;
      if(blank){
        v[f.k]=f.type?'':NaN;
        return;
      }
      try{v[f.k]=parse(f,column[i]);}catch(e){fail(i,e.message);}
    });
    // 分支选择按本列输入求值。未启用的分支不继承上次使用的牌号或参数。
    const enabled=calc.fields.map(f=>visible(f,v));
    let ignored=0;
    calc.fields.forEach((f,i)=>{
      const k=f.k;
      if(!enabled[i]){
        if(!missing[i]&&importing)ignored++;
        if(importing)v[k]=f.type==='select'?String(f.def):(f.type==='text'||f.type==='textarea')?'':NaN;
      }else{
        if(missing[i]&&f.type!=='text'&&!f.options?.some(([key])=>key===''))fail(i,'请填写'+(f.unit?'（'+f.unit+'）':''));
        if(!f.type){
          if(f.min!=null&&v[k]<f.min)fail(i,'不能小于 '+f.min);
          if(f.max!=null&&v[k]>f.max)fail(i,'不能大于 '+f.max);
        }
      }
      cells[k]=Number.isNaN(v[k])?'':String(v[k]);
    });
    calc.fields.forEach((f,i)=>{
      if(visible(f,v)!==enabled[i])fail(i,'条件冲突，请清空未启用的输入');
    });
    const data=calc.calc({...v});
    if(data?.err||!Array.isArray(data?.rows))throw Error(data?.err||'请核对输入条件');
    return {v,cells,data,ignored,index};
  }
  function guide(f){
    if(!f.when)return '';
    // 仅展示已知的条件，复杂联动仍以网页启用状态为准。
    const key=f.k;
    if(/^([a-z]+)\d+$/.test(key)&&/第\s*\d+\s*(行|组分)/.test(f.label))return '按启用行数及模式填写';
    return '按模式填写，可先导出当前参数';
  }
  function template(calc,v){
    const rows=[[calc.name,'工具',calc.id,tag,'',w.APP_VERSION.v,'字段标识'],
      ['浅蓝区按列填写，最多三组','每列一组','选项用下拉或原文','按模式填有效行','其余留空','仅填数值或文本，保留原表头、单位和行序。百分数按单位填写。','请勿改动'],
      ['输入参数','单位','第 1 组','第 2 组','第 3 组','填写说明','参数键']];
    const choices={},lists=new Map();
    calc.fields.forEach((f,i)=>{
      const hints=[];
      if(f.when)hints.push(guide(f));
      if(f.type==='select'){
        const options=f.options.map(o=>o[1]);
        const all=options.join(' / ');
        if(all.length<=100)hints.push(all);
        else{
          if(!lists.has(all))lists.set(all,{n:lists.size+1,options});
          hints.push('见表尾选项 '+lists.get(all).n);
        }
        for(const col of keys)choices[col+(i+4)]=options;
      }else if(f.type==='text')hints.push('单行文本，带前导零请用文本格式');
      else if(f.type==='textarea')hints.push('可粘贴逗号、空格或换行分隔的测点');
      else{
        if(f.min!=null)hints.push('≥ '+f.min);
        if(f.max!=null)hints.push('≤ '+f.max);
        if(percent(f))hints.push(fractional(f)?'填 0.13 或 13%':'填 40 或 40% 表示 40%');
      }
      let value=v&&visible(f,v)?label(f,v[f.k]):'';
      if(typeof value==='number'&&!Number.isFinite(value))value='';
      rows.push([f.label,f.unit||'',value,'','',hints.join('  '),f.k]);
    });
    const headerRows=[1,3],last=rows.length;
    for(const {n,options} of lists.values()){
      headerRows.push(rows.length+1);rows.push(['选项 '+n+' · 复制下方选项原文']);
      for(const x of options)rows.push([x]);
    }
    return X.write(rows,{sheetName:'参数录入',styled:true,widths,headerRows,inputRange:[4,last,3,5],choices});
  }
  function parseGrid(calc,grid){
    if(grid[0]?.[3]!==tag||grid[0]?.[2]!==calc.id)throw Error('请选择「'+calc.name+'」的参数模板。');
    if(grid[2]?.[6]!=='参数键'||keys.some((_,i)=>grid[2]?.[i+2]!=='第 '+(i+1)+' 组'))throw Error('表头已变化，请重新下载本工具模板。');
    for(const [i,f] of calc.fields.entries()){
      const r=grid[i+3];
      if(!r||r[6]!==f.k||text(r[0])!==text(f.label)||text(r[1])!==text(f.unit))
        throw Error('第 '+(i+4)+' 行参数或单位不符，请使用当前模板。');
    }
    if(grid.some((r,i)=>r.slice(7).some(text)||i>=calc.fields.length+3&&r.slice(1).some(text)))
      throw Error('仅支持 C、D、E 三个参数列，请移除额外数据。');
    const groups=[];
    for(const i of keys.keys()){
      const column=calc.fields.map((_,j)=>grid[j+3][i+2]);
      if(!column.some(x=>text(x)))continue;
      try{groups.push(run(calc,column,i,true));}
      catch(e){throw Error('第 '+(i+1)+' 组 · '+e.message);}
    }
    if(!groups.length)throw Error('模板为空，请在浅蓝区至少填写一组。');
    return groups;
  }
  function results(calc,groups){
    const rows=[[calc.name,'计算结果',w.APP_VERSION.v],['导出时间',new Date().toLocaleString('zh-CN'),'按工具显示精度','仅含有效参数','请核对单位'],
      ['结果项目','单位',...groups.map(g=>'第 '+(g.index+1)+' 组')]];
    const lines=new Map();
    groups.forEach((g,i)=>{
      const seen=new Map();
      for(const r of g.data.rows){
        const id=JSON.stringify([r.k,r.u||'']),n=(seen.get(id)||0)+1;
        seen.set(id,n);
        const key=id+n;
        if(!lines.has(key))lines.set(key,[r.k,r.u||'',...groups.map(()=>null)]);
        const val=text(r.v);
        lines.get(key)[2+i]=/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(val)&&Number.isFinite(+val)?Number(val):val;
      }
    });
    rows.push(...lines.values());
    const headerRows=[1,3,rows.length+1];
    rows.push(['输入参数','单位',...groups.map(g=>'第 '+(g.index+1)+' 组')]);
    for(const f of calc.fields){
      if(!groups.some(g=>visible(f,g.v)))continue;
      rows.push([f.label,f.unit||'',...groups.map(g=>visible(f,g.v)?label(f,g.v[f.k]):'')]);
    }
    headerRows.push(rows.length+1);rows.push(['计算说明','分组','内容']);
    for(const g of groups){
      const demo=g.v.preset==='demo'||g.data.recipe?.example||g.data.recipe?.list?.some(x=>x.name.startsWith('示例'))||w.ProcessLink.shared().trialDemo;
      if(demo)rows.push(['示例提示',g.index+1,'含示例条件，请复核后使用。']);
      for(const [title,value] of [['计算式',g.data.formula],['备注',g.data.note]]){
        if(!value)continue;
        for(const line of String(value).split(/\r?\n/))if(line)rows.push([title,g.index+1,line]);
      }
    }
    return X.write(rows,{sheetName:'计算结果',styled:true,widths:[38,18,34,34,34],headerRows});
  }
  let active;
  function mount(host,calc,api){
    const build=(parent,kind,title,id)=>{
      const e=document.createElement(kind);
      if(title)e.textContent=title;
      if(id)e.id=id;
      if(kind==='button')e.type='button';
      parent.append(e);return e;
    };
    const box=build(host,'section');box.className='excel-sheet';
    const main=build(box,'div');main.className='excel-bar';
    build(main,'strong','Excel');
    const blank=build(main,'button','空白模板','excelBlank');
    blank.title='下载本工具的空白 Excel 模板';
    const load=build(main,'button','导入计算','excelImport');
    const out=build(main,'button','导出结果','excelResults');
    const file=build(box,'input',null,'excelFile');file.type='file';file.accept='.xlsx';file.hidden=true;
    const sub=build(box,'div');sub.className='excel-sub';
    const filled=build(sub,'button','导出当前参数','excelFilled');
    filled.title='下载已填写当前有效参数的模板，便于修改或多组对照';
    const hint=build(sub,'span','每列一组，最多 3 组 · 本机处理');
    const group=build(sub,'select',null,'excelGroup');group.hidden=true;group.setAttribute('aria-label','查看导入组');
    const undo=build(sub,'button','撤回导入','excelUndo');undo.hidden=true;
    const msg=build(box,'div',null,'excelMessage');msg.setAttribute('role','status');
    let groups=null,original=null,expected='',writing=false,reading=false;
    const pending=()=>Array.from(document.querySelectorAll('#calcForm input')).some(el=>el.validity.badInput);
    const sig=()=>JSON.stringify(api.capture().values);
    const valid=()=>box.isConnected&&document.body.dataset.view==='calc'&&w.AccessGate?.unlocked!==false&&!w.Projects?.changing();
    const reset=()=>{
      groups=null;original=null;expected='';group.hidden=undo.hidden=true;hint.hidden=false;
    };
    function tell(t,bad=false){
      msg.textContent=t;msg.classList.toggle('bad',bad);
      const quick=document.querySelector('#calcResult .excel-save');
      if(quick)quick.textContent=groups?.length>1?'导出 '+groups.length+' 组 Excel 结果':'导出 Excel 结果';
    }
    function refresh(){
      if(writing||!groups)return;
      if(expected!==sig()){
        reset();tell('已切换为当前参数，导出仅含手改后的一组。');
      }
    }
    active=refresh;
    async function download(kind){
      if(!valid())return;
      refresh();
      const before=sig(),current=api.capture().values;
      try{
        if(kind==='结果'&&(pending()||document.querySelector('#calcResult .result-err')))throw Error('请先修正表单中的输入。');
        const data=kind==='结果'?results(calc,groups||[run(calc,calc.fields.map(f=>current[f.k]),0,false)]):
          template(calc,kind==='空白模板'?null:api.read());
        const filename=calc.name.replace(/[\\/:*?"<>|]/g,'-')+'-'+kind+'.xlsx';
        const blob=new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
        const check=()=>{if(!valid()||sig()!==before)throw Error('页面或输入已变动，请重试。');};
        const result=await w.CoatingNativeBridge.exportBlob(blob,filename,check);
        check();
        if(result==='web')api.download(filename,data);
        tell(result==='cancelled'?'已取消导出。':(result==='saved'?'已保存':'已请求下载')+' · '+filename);
      }catch(e){tell('未导出 · '+e.message,true);}
    }
    blank.onclick=()=>download('空白模板');
    filled.onclick=()=>download('当前参数');
    out.onclick=()=>download('结果');
    load.onclick=()=>file.click();
    function write(snapshot){
      writing=true;
      try{api.apply(snapshot);expected=sig();}finally{writing=false;}
    }
    function select(i){
      const choice=groups[i];
      write({values:choice.cells});
      group.value=String(i);
      const first=choice.data.rows.find(x=>x.hi)||choice.data.rows[0];
      const ignored=groups.reduce((s,g)=>s+g.ignored,0);
      tell('已生成 '+groups.length+' 组结果 · '+first.k+' '+first.v+' '+(first.u||'')+
        (ignored?' · 按模式忽略 '+ignored+' 个未启用参数。':'')+
        (groups.length>1?' 仅当前组随工程保存，切换工具前可导出全部结果。':''));
    }
    group.onchange=()=>{refresh();if(groups)select(+group.value);};
    undo.onclick=()=>{refresh();if(original){write(original);reset();tell('已恢复导入前的输入和联动状态。');}};
    file.onchange=async()=>{
      const f=file.files[0];file.value='';
      if(!f||!valid()||reading)return;
      const before=sig();
      reading=load.disabled=true;tell('正在本机校验…');
      try{
        if(!/\.xlsx$/i.test(f.name)||f.size>8*1024*1024)throw Error('请使用不超过 8 MiB 的 .xlsx 模板。');
        const grid=await X.read(await f.arrayBuffer(),{strict:true});
        const parsed=parseGrid(calc,grid);
        if(!valid()||before!==sig())throw Error('页面或参数已变化，请重新选择文件。');
        original=api.capture();groups=parsed;
        group.replaceChildren();
        for(const [i,g] of groups.entries())build(group,'option','第 '+(g.index+1)+' 组').value=String(i);
        group.hidden=groups.length<2;undo.hidden=false;hint.hidden=true;
        select(0);
      }catch(e){tell('未导入 · '+e.message+' 原输入保留。',true);}
      finally{reading=load.disabled=false;}
    };
  }
  return {mount,refresh:()=>active?.()};
})();
