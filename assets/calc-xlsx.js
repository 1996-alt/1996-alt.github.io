// 计算表交换当前工具的字段和值。默认模板仍为每列一组、最多三组；导入兼容宽表多列与长表多行，单次最多 200 组。
// 模板按 window.CALCS 字段生成，覆盖 rollcure、thermline、uvline 在内的全部计算工具。
window.CalcExcel=(()=>{
  'use strict';
  const w=window,X=w.XlsxLite,keys=['C','D','E'],tag='涂布工艺助手 · 参数表 1';
  const MAX_GROUPS=200,CHUNK=12,STORE='coating.batch.v17.';
  const text=x=>String(x??'').trim();
  const visible=(f,v)=>!f.when||f.when(v);
  const widths=[36,16,21,21,21,48,19];
  const percent=f=>/%/.test(f.unit||'');
  const fractional=f=>f.unit==='0.13 表示 13%';
  const label=(f,x)=>f.type==='select'?f.options.find(o=>String(o[0])===String(x))?.[1]??x:x;
  const colName=n=>(X&&X.colName)?X.colName(n):(()=>{let s='',k=n+1;while(k>0){const m=(k-1)%26;s=String.fromCharCode(65+m)+s;k=Math.floor((k-1)/26);}return s;})();
  const cellRef=(c,r)=>colName(c)+r;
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
  function issue(sheet,row,col,group,field,reason,level='fail'){
    return {sheet,row,col,cell:cellRef(col,row),group,field,reason,level,
      where:sheet+' · '+cellRef(col,row)+' · 第 '+row+' 行第 '+(col+1)+' 列'};
  }
  function run(calc,column,index,importing,meta={}){
    const v={},cells={},sheet=meta.sheet||'参数录入';
    const fail=(i,msg,level)=>{
      const row=meta.rowOf?meta.rowOf(i):i+4;
      const col=meta.colOf?meta.colOf(i):index+2;
      const err=Error((importing?cellRef(col,row)+' · ':'')+calc.fields[i].label+'，'+msg);
      err.issue=issue(sheet,row,col,meta.group||('第 '+(index+1)+' 组'),calc.fields[i].label,msg,level||'fail');
      throw err;
    };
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
    let data;
    try{data=calc.calc({...v});}
    catch(e){
      const msg=e.message||'计算失败';
      const err=Error(msg);err.issue=issue(sheet,meta.rowOf?meta.rowOf(0):4,meta.colOf?meta.colOf(0):index+2,meta.group||('第 '+(index+1)+' 组'),'计算',/\/\s*0|除以\s*0|除零/.test(msg)?'除零或逻辑冲突：'+msg:msg);
      throw err;
    }
    if(data?.err||!Array.isArray(data?.rows)){
      const msg=data?.err||'请核对输入条件';
      const err=Error(msg);err.issue=issue(sheet,meta.rowOf?meta.rowOf(0):4,meta.colOf?meta.colOf(0):index+2,meta.group||('第 '+(index+1)+' 组'),'计算',/除|零|冲突/.test(msg)?msg:'逻辑冲突：'+msg);
      throw err;
    }
    return {v,cells,data,ignored,index,name:meta.group||('第 '+(index+1)+' 组'),sheet};
  }
  function guide(f){
    if(!f.when)return '';
    const key=f.k;
    if(/^([a-z]+)\d+$/.test(key)&&/第\s*\d+\s*(行|组分)/.test(f.label))return '按启用行数及模式填写';
    return '按模式填写，可先导出当前参数';
  }
  function template(calc,v){
    const rows=[[calc.name,'工具',calc.id,tag,'',w.APP_VERSION.v,'字段标识'],
      ['浅蓝区按列填写，最多三组','每列一组','选项用下拉或原文','按模式填有效行','其余留空','仅填数值或文本，保留原表头、单位和行序。百分数按单位填写。大批量可用宽表多列或长表多行，最多 '+MAX_GROUPS+' 组。','请勿改动'],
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
  function groupCols(header){
    const cols=[];
    for(let c=2;c<(header||[]).length;c++){
      const h=text(header[c]);
      if(/^第\s*\d+\s*组$/.test(h)||/^组\s*\d+$/.test(h))cols.push(c);
      else if(h==='填写说明'||h==='参数键')break;
      else if(h&&cols.length)break;
    }
    return cols;
  }
  function detect(calc,grid,sheetName){
    if(!grid?.length)return {kind:'empty'};
    const head=grid[0]||[],row3=grid[2]||[];
    if(head[3]===tag&&head[2]===calc.id){
      const cols=groupCols(row3);
      const keyCol=row3.findIndex(x=>text(x)==='参数键');
      if(row3[6]==='参数键'&&keys.every((_,i)=>row3[i+2]==='第 '+(i+1)+' 组')&&cols.length<=3)
        return {kind:'classic',cols:[2,3,4],keyCol:6,sheet:sheetName};
      if(cols.length)return {kind:'wide',cols,keyCol:keyCol>=0?keyCol:cols.at(-1)+1,sheet:sheetName};
    }
    const headerRow=grid.findIndex(r=>r&&r.some(x=>text(x)==='组名'||calc.fields.some(f=>text(x)===f.k||text(x)===f.label)));
    if(headerRow>=0){
      const header=grid[headerRow].map(text);
      const map=calc.fields.map(f=>{
        const byKey=header.findIndex(x=>x===f.k);
        const byLabel=header.findIndex(x=>x===f.label);
        return byKey>=0?byKey:byLabel;
      });
      if(map.filter(i=>i>=0).length>=Math.max(1,Math.ceil(calc.fields.filter(f=>!f.when).length*0.6)))
        return {kind:'long',headerRow,map,nameCol:Math.max(0,header.findIndex(x=>x==='组名'||x==='分组')),sheet:sheetName};
    }
    return {kind:'unknown'};
  }
  function inspectClassic(calc,grid,sheet){
    if(grid[0]?.[3]!==tag||grid[0]?.[2]!==calc.id)throw Error('请选择「'+calc.name+'」的参数模板。');
    if(grid[2]?.[6]!=='参数键'||keys.some((_,i)=>grid[2]?.[i+2]!=='第 '+(i+1)+' 组'))throw Error('表头已变化，请重新下载本工具模板。');
    const alias=f=>f.k==='solid'&&calc.id==='coat'?['质量固含（wt%）','固含量 C']: [f.label];
    for(const [i,f] of calc.fields.entries()){
      const r=grid[i+3];
      if(!r){
        grid[i+3]=[f.label,f.unit||'',String(f.def??''),String(f.def??''),String(f.def??''),'',f.k];
        continue;
      }
      if(r[6]!==f.k||!alias(f).includes(text(r[0]))||text(r[1])!==text(f.unit||''))
        throw Error('第 '+(i+4)+' 行参数或单位不符，请使用当前模板。');
    }
    if(grid.some((r,i)=>r.slice(7).some(text)||i>=calc.fields.length+3&&r.slice(1).some(text)))
      throw Error('仅支持 C、D、E 三个参数列，请移除额外数据。');
    return inspectWide(calc,grid,{kind:'classic',cols:[2,3,4],keyCol:6,sheet},true);
  }
  function inspectWide(calc,grid,fmt,classic){
    const issues=[],pending=[];
    if(!classic){
      if(grid[0]?.[3]!==tag||grid[0]?.[2]!==calc.id)throw Error('请选择「'+calc.name+'」的参数模板。');
      for(const [i,f] of calc.fields.entries()){
        const r=grid[i+3];
        const key=fmt.keyCol>=0?r?.[fmt.keyCol]:f.k;
        const labels=f.k==='solid'&&calc.id==='coat'?['质量固含（wt%）','固含量 C']:[f.label];
        if(!r){grid[i+3]=[f.label,f.unit||'',...fmt.cols.map(()=>String(f.def??'')),f.k]; continue;}
        if(text(key)!==f.k||!labels.includes(text(r[0]))||text(r[1])!==text(f.unit||''))
          throw Error('第 '+(i+4)+' 行参数或单位不符，请使用当前模板。');
      }
    }
    if(fmt.cols.length>MAX_GROUPS)throw Error('单次最多 '+MAX_GROUPS+' 组，请拆分后再导入。');
    fmt.cols.forEach((col,index)=>{
      const column=calc.fields.map((_,j)=>grid[j+3]?.[col]);
      if(!column.some(x=>text(x)))return;
      const group=text(grid[2]?.[col])||('第 '+(index+1)+' 组');
      pending.push({column,index,group,col,sheet:fmt.sheet,rowOf:i=>i+4,colOf:()=>col});
    });
    return {issues,pending,format:fmt.kind,sheet:fmt.sheet};
  }
  function inspectLong(calc,grid,fmt){
    const issues=[],pending=[];
    for(let r=fmt.headerRow+1;r<grid.length;r++){
      const row=grid[r]||[];
      if(!row.some(x=>text(x)))continue;
      const column=calc.fields.map((f,i)=>fmt.map[i]>=0?row[fmt.map[i]]:'');
      if(!column.some(x=>text(x)))continue;
      const group=text(row[fmt.nameCol])||('第 '+(pending.length+1)+' 组');
      pending.push({column,index:pending.length,group,col:fmt.map.find(i=>i>=0)||1,sheet:fmt.sheet,rowOf:()=>r+1,colOf:i=>(fmt.map[i]>=0?fmt.map[i]:1),longRow:r+1});
    }
    if(pending.length>MAX_GROUPS)throw Error('单次最多 '+MAX_GROUPS+' 组，请拆分后再导入。');
    return {issues,pending,format:'long',sheet:fmt.sheet};
  }
  function inspectSheets(calc,sheets){
    const reports=[],pending=[];
    for(const item of sheets){
      const grid=item.grid||item,sheet=item.name||'参数录入';
      const fmt=detect(calc,grid,sheet);
      if(fmt.kind==='empty')continue;
      if(fmt.kind==='unknown'){
        if(sheets.length===1)throw Error('请选择「'+calc.name+'」的参数模板。');
        continue;
      }
      const part=fmt.kind==='classic'?inspectClassic(calc,grid,sheet):fmt.kind==='wide'?inspectWide(calc,grid,fmt,false):inspectLong(calc,grid,fmt);
      reports.push(part);pending.push(...part.pending);
    }
    if(!pending.length)throw Error('模板为空，请在浅蓝区至少填写一组。');
    if(pending.length>MAX_GROUPS)throw Error('单次最多 '+MAX_GROUPS+' 组，请拆分后再导入。');
    return {pending,format:reports[0]?.format||'classic',reports};
  }
  function validatePending(calc,pending){
    const groups=[],issues=[];
    for(const item of pending){
      try{
        const g=run(calc,item.column,item.index,true,{sheet:item.sheet,group:item.group,rowOf:item.rowOf,colOf:item.colOf});
        groups.push(g);
      }catch(e){
        issues.push(e.issue||issue(item.sheet,item.rowOf(0),item.colOf(0),item.group,'',e.message));
      }
    }
    return {groups,issues};
  }
  function parseGrid(calc,grid){
    const pack=inspectClassic(calc,grid,'参数录入');
    const {groups,issues}=validatePending(calc,pack.pending);
    if(issues.length){
      const first=issues[0];
      throw Error(first.group+' · '+(first.cell?first.cell+' · ':'')+(first.field?first.field+'，':'')+first.reason);
    }
    if(!groups.length)throw Error('模板为空，请在浅蓝区至少填写一组。');
    return groups;
  }
  function numeric(v){
    const s=text(v);
    return /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(+s)?+s:null;
  }
  function quantile(sorted,q){
    if(!sorted.length)return NaN;
    const pos=(sorted.length-1)*q,lo=Math.floor(pos),hi=Math.ceil(pos);
    return lo===hi?sorted[lo]:sorted[lo]+(sorted[hi]-sorted[lo])*(pos-lo);
  }
  function summarize(groups){
    const metrics=new Map();
    groups.forEach((g,gi)=>{
      for(const r of g.data.rows){
        const n=numeric(r.v);if(n==null)continue;
        const key=r.k+'\t'+(r.u||'');
        if(!metrics.has(key))metrics.set(key,{k:r.k,u:r.u||'',values:[]});
        metrics.get(key).values.push({n,group:g.name||('第 '+(g.index+1)+' 组'),index:gi,hi:!!r.hi});
      }
    });
    const rows=[];
    for(const m of metrics.values()){
      const xs=m.values.map(x=>x.n),n=xs.length;
      const mean=xs.reduce((s,x)=>s+x,0)/n;
      const sd=n>1?Math.sqrt(xs.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)):0;
      const min=Math.min(...xs),max=Math.max(...xs),range=max-min;
      const sorted=[...xs].sort((a,b)=>a-b),q1=quantile(sorted,.25),q3=quantile(sorted,.75),iqr=q3-q1;
      const outliers=m.values.filter(x=>{
        const z=sd>0&&Math.abs(x.n-mean)>2*sd;
        const iq=iqr>0&&(x.n<q1-1.5*iqr||x.n>q3+1.5*iqr);
        return z||iq;
      }).map(x=>({...x,reason:sd>0&&Math.abs(x.n-mean)>2*sd?'偏离均值超过 2 倍标准差':'超出 IQR 范围'}));
      rows.push({k:m.k,u:m.u,n,mean,sd,min,max,range,q1,q3,values:m.values,outliers,hi:m.values.some(v=>v.hi)});
    }
    rows.sort((a,b)=>Number(b.hi)-Number(a.hi)||a.k.localeCompare(b.k,'zh-CN'));
    return rows;
  }
  function stampUtc8(){
    return new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})+' UTC+8';
  }
  function exportMeta(extra={}){
    const projectId=w.Projects?.scope?.()||'draft';
    const projectName=w.Projects?.live?.()?.name||'临时工作区草稿';
    const lineage=w.LineageTracker?.load?.();
    const source=(lineage?.entities||[]).slice(0,3).map(x=>[x.entityType,x.sourceLabel||x.entityId,x.sourceVersion||x.version].filter(Boolean).join('/')).join('；')||'未记录';
    return [
      ['导出时间',stampUtc8()],
      ['站点版本号',w.APP_VERSION?.v||''],
      ['当前工程名',projectName],
      ['工程 ID',projectId],
      ['来源配方/材料版本',source],
      ['导入源文件名',extra.fileName||lastFileName||'未导入文件'],
      ['是否中途取消',extra.cancelled||lastCancelled?'是':'否']
    ];
  }
  let lastFileName='', lastCancelled=false;
  function reportRows(calc,summary){
    const rows=[['工作表','单元格','行号','列号','组名','字段名','级别','原因']];
    for(const x of summary.issues||[])rows.push([x.sheet,x.cell,x.row,x.col+1,x.group,x.field,x.level==='warn'?'警告':'失败',x.reason]);
    if(rows.length===1)rows.push(['—','—','—','—','—','—','通过','全部组通过校验']);
    rows.unshift([calc.name,'校验报告',w.APP_VERSION.v,'总组数',summary.total,'通过',summary.pass,'警告',summary.warn,'失败',summary.fail]);
    rows.unshift(...exportMeta(summary));
    return rows;
  }
  function statsRows(calc,stats){
    const rows=[...exportMeta(),[calc.name,'批量汇总与异常统计',w.APP_VERSION.v],
      ['指标','单位','有效样本数 n','均值 Mean','标准差 SD','最小值 Min','最大值 Max','极差 Range','异常组']];
    for(const s of stats)rows.push([s.k,s.u,s.n,round(s.mean),round(s.sd),round(s.min),round(s.max),round(s.range),s.outliers.map(o=>o.group+'='+round(o.n)).join('；')||'无']);
    rows.push([]);
    rows.push(['异常值清单','组名','指标','数值','判定']);
    for(const s of stats)for(const o of s.outliers)rows.push([s.k,o.group,s.k,round(o.n),o.reason]);
    return rows;
  }
  const round=x=>Number.isFinite(x)?Number(x.toPrecision(8)):x;
  function results(calc,groups,extra){
    const rows=[...exportMeta(extra||{}),[calc.name,'计算结果',w.APP_VERSION.v],['导出时间',stampUtc8(),'按工具显示精度','仅含有效参数','请核对单位'],
      ['结果项目','单位',...groups.map(g=>g.name||('第 '+(g.index+1)+' 组'))]];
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
    rows.push(['输入参数','单位',...groups.map(g=>g.name||('第 '+(g.index+1)+' 组'))]);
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
    const detail={sheetName:'计算结果',rows,styled:true,widths:[38,18,...groups.map(()=>34)],headerRows};
    if(!extra)return X.write(rows,{sheetName:'计算结果',styled:true,widths:[38,18,34,34,34],headerRows});
    const book=[{...detail}];
    if(extra.stats)book.push({sheetName:'批量汇总与异常统计',rows:statsRows(calc,extra.stats),styled:true,headerRows:[1,8,9]});
    if(extra.report)book.push({sheetName:'校验报告',rows:reportRows(calc,{...extra.report,fileName:extra.fileName,cancelled:extra.cancelled}),styled:true,headerRows:[1,8,9]});
    return X.writeBook?X.writeBook(book):X.write(rows,{sheetName:'计算结果',styled:true,widths:[38,18,34,34,34],headerRows});
  }
  function scopeId(){return w.Projects?.scope?.()||'draft';}
  function storeKey(calcId,projectId=scopeId()){return STORE+projectId+'.'+calcId;}
  const storage=()=>w.localStorage||globalThis.localStorage;
  function loadBatch(calcId,projectId=scopeId()){
    try{return JSON.parse(storage().getItem(storeKey(calcId,projectId))||'null');}catch{return null;}
  }
  function saveBatch(calcId,payload,projectId=scopeId()){
    const body={...payload,projectId,calcId,version:w.APP_VERSION?.v,savedAt:new Date().toISOString(),
      projectName:w.Projects?.live?.()?.name||'临时工作区草稿'};
    try{storage().setItem(storeKey(calcId,projectId),JSON.stringify(body));}catch(e){}
    w.LineageTracker?.recordCalc?.(calcId,body);
    return body;
  }
  function clearBatch(calcId,projectId=scopeId()){
    try{storage().removeItem(storeKey(calcId,projectId));}catch{}
  }
  function historyList(calcId,projectId=scopeId()){
    const current=loadBatch(calcId,projectId);
    return current?.history|| (current?[current]:[]);
  }
  async function runChunks(calc,pending,hooks={}){
    const groups=[],issues=[],total=pending.length,started=Date.now();
    const chunk=hooks.chunk||CHUNK;
    for(let i=0;i<pending.length;i+=chunk){
      if(hooks.cancelled?.())return {groups,issues,cancelled:true,elapsed:Date.now()-started,done:groups.length+issues.length,total};
      const slice=pending.slice(i,i+chunk);
      for(const item of slice){
        try{groups.push(run(calc,item.column,item.index,true,{sheet:item.sheet,group:item.group,rowOf:item.rowOf,colOf:item.colOf}));}
        catch(e){issues.push(e.issue||issue(item.sheet,item.rowOf(0),item.colOf(0),item.group,'',e.message));}
      }
      const done=Math.min(total,i+slice.length),elapsed=Date.now()-started;
      hooks.onProgress?.({done,total,elapsed,eta:done?Math.round(elapsed/done*(total-done)):0,groups:groups.length,fail:issues.length});
      if(i+chunk<pending.length)await new Promise(r=>(w.requestAnimationFrame||setTimeout)(()=>setTimeout(r,0),0));
    }
    return {groups,issues,cancelled:false,elapsed:Date.now()-started,done:total,total};
  }
  function svgChart(stats,metricKey,theme){
    const s=stats.find(x=>x.k+'\t'+x.u===metricKey)||stats[0];
    if(!s)return '';
    const dark=theme==='dark',W=640,H=220,pad=36;
    const xs=s.values,n=xs.length,min=s.min,max=s.max,span=max-min||1;
    const x=i=>pad+(n<=1? (W-2*pad)/2 : i*(W-2*pad)/(n-1));
    const y=v=>H-pad-(v-min)/span*(H-2*pad);
    const bandTop=y(s.max),bandBot=y(s.min),meanY=y(s.mean);
    const outlier=new Set(s.outliers.map(o=>o.index));
    const ink=dark?'#e5e7eb':'#1f2937',muted=dark?'#94a3b8':'#64748b',band=dark?'#1e3a5f':'#dbeafe',mean=dark?'#93c5fd':'#2563eb';
    const bars=xs.map((p,i)=>{
      const bh=Math.max(2,(p.n-min)/span*(H-2*pad));
      const bx=pad+i*Math.max(4,(W-2*pad)/Math.max(n,1))-3;
      return '<rect x="'+bx+'" y="'+(H-pad-bh)+'" width="6" height="'+bh+'" fill="'+(outlier.has(p.index)?'#dc2626':(dark?'#60a5fa':'#3b82f6'))+'" opacity="0.85"/>';
    }).join('');
    const dots=xs.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p.n)+'" r="'+(outlier.has(p.index)?5:3.5)+'" fill="'+(outlier.has(p.index)?'#dc2626':ink)+'"/>').join('');
    return '<svg class="batch-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+s.k+' 分布图">'+
      '<rect x="'+pad+'" y="'+bandTop+'" width="'+(W-2*pad)+'" height="'+Math.max(1,bandBot-bandTop)+'" fill="'+band+'" opacity="0.55"/>'+
      '<line x1="'+pad+'" x2="'+(W-pad)+'" y1="'+meanY+'" y2="'+meanY+'" stroke="'+mean+'" stroke-dasharray="5 4"/>'+
      bars+dots+
      '<text x="'+pad+'" y="16" fill="'+ink+'" font-size="12">'+s.k+(s.u?' / '+s.u:'')+' · n='+s.n+' · 均值 '+round(s.mean)+'</text>'+
      '<text x="'+(W-pad)+'" y="'+(H-8)+'" fill="'+muted+'" font-size="11" text-anchor="end">红点为异常值</text></svg>';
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
    const hint=build(sub,'span','每列一组，默认模板 3 组 · 导入最多 200 组 · 本机处理');
    const group=build(sub,'select',null,'excelGroup');group.hidden=true;group.setAttribute('aria-label','查看导入组');
    const undo=build(sub,'button','撤回导入','excelUndo');undo.hidden=true;
    const msg=build(box,'div',null,'excelMessage');msg.setAttribute('role','status');
    const progress=build(box,'div',null,'excelProgress');progress.hidden=true;
    const bar=build(progress,'div');bar.className='excel-progress-bar';
    const fill=build(bar,'i');
    const progText=build(progress,'span',null,'excelProgressText');
    const cancel=build(progress,'button','取消计算','excelCancel');
    const report=build(box,'section',null,'excelReport');report.hidden=true;
    const summary=build(box,'section',null,'excelSummary');summary.hidden=true;
    const linked=build(box,'div',null,'excelLinked');linked.hidden=true;
    let groups=null,original=null,expected='',writing=false,reading=false,lastInspect=null,cancelFlag=false,stats=null,reportState=null;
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
    function paintReport(state){
      report.hidden=false;report.replaceChildren();
      const head=build(report,'div');head.className='excel-report-head';
      build(head,'strong','批量数据校验报告');
      const counts=build(head,'p');
      counts.textContent='总组数 '+state.total+' · 通过 '+state.pass+' · 警告 '+state.warn+' · 失败 '+state.fail;
      const table=build(report,'table');
      const hr=build(build(table,'thead'),'tr');
      ['工作表','单元格','行/列','组名','字段','原因'].forEach(h=>build(hr,'th',h));
      const tb=build(table,'tbody');
      for(const x of state.issues){
        const tr=build(tb,'tr');
        [x.sheet,x.cell,'第 '+x.row+' 行第 '+(x.col+1)+' 列',x.group,x.field,x.reason].forEach(v=>build(tr,'td',String(v??'')));
      }
      if(!state.issues.length)build(tb,'tr').append(Object.assign(document.createElement('td'),{colSpan:6,textContent:'全部组通过校验'}));
      const actions=build(report,'div');actions.className='excel-bar';
      const exp=build(actions,'button','导出校验报告','excelExportReport');
      exp.onclick=()=>download('校验报告');
      if(state.pass){
        const only=build(actions,'button','仅运行通过的有效组','excelRunValid');
        only.onclick=()=>applyGroups(state.groups,state);
      }
    }
    function paintSummary(){
      if(!groups?.length){summary.hidden=true;return;}
      stats=summarize(groups);
      summary.hidden=false;summary.replaceChildren();
      build(summary,'strong','批量汇总统计');
      const pick=build(summary,'select',null,'excelMetric');
      pick.setAttribute('aria-label','切换对比指标');
      stats.forEach((s,i)=>{const o=build(pick,'option',s.k+(s.u?' / '+s.u:''));o.value=s.k+'\t'+s.u;if(i===0)o.selected=true;});
      const chart=build(summary,'div',null,'excelChart');
      const draw=()=>{chart.innerHTML=svgChart(stats,pick.value,document.documentElement.dataset.theme);};
      pick.onchange=draw;draw();
      const table=build(summary,'table');
      const hr=build(build(table,'thead'),'tr');
      ['指标','n','均值','标准差','最小','最大','极差','异常'].forEach(h=>build(hr,'th',h));
      const tb=build(table,'tbody');
      for(const s of stats){
        const tr=build(tb,'tr');
        [s.k,s.n,round(s.mean),round(s.sd),round(s.min),round(s.max),round(s.range),s.outliers.map(o=>o.group).join('、')||'无']
          .forEach((v,i)=>{const td=build(tr,'td',String(v));if(i===7&&s.outliers.length)td.className='excel-outlier';});
      }
    }
    function paintLinked(saved){
      if(!saved){linked.hidden=true;return;}
      linked.hidden=false;linked.replaceChildren();
      const name=saved.projectName||'临时工作区草稿';
      build(linked,'span','已关联 '+name+' · '+new Date(saved.savedAt||saved.time||Date.now()).toLocaleString('zh-CN')+' · '+saved.groups.length+' 组 · '+(saved.version||w.APP_VERSION.v));
      if(!w.Projects?.live?.())build(linked,'span',' 当前为临时工作区草稿，建议建档后长期保留。');
      const hist=build(linked,'button','查看历史批次','excelHistory');
      hist.onclick=()=>{
        const list=historyList(calc.id);
        tell(list.length?'历史批次 '+list.length+' 次 · 最近 '+list[0].groups.length+' 组':'尚无历史批次。');
      };
      const refill=build(linked,'button','回填当前组','excelRefill');
      refill.onclick=()=>{
        const pack=(groups||saved.groups||[]).map((g,i)=>({...g,index:g.index??i,data:g.data||{rows:g.rows||[]},cells:g.cells||{}}));
        if(!pack.length)return;
        groups=pack;
        group.replaceChildren();
        for(const [i,g] of groups.entries())build(group,'option',g.name||('第 '+(g.index+1)+' 组')).value=String(i);
        group.hidden=groups.length<2;undo.hidden=false;hint.hidden=true;
        original=original||api.capture();
        select(+group.value||0);
      };
      const drop=build(linked,'button','清除关联结果','excelUnbind');
      drop.onclick=()=>{clearBatch(calc.id);linked.hidden=true;summary.hidden=true;tell('已清除本工具的批量结果关联。');};
    }
    function persist(state){
      const prev=loadBatch(calc.id);
      const history=[{time:new Date().toISOString(),groups:groups.map(g=>({index:g.index,name:g.name,cells:g.cells,rows:g.data.rows.map(r=>({k:r.k,v:r.v,u:r.u,hi:r.hi}))}))},...(prev?.history||[])].slice(0,8);
      const saved=saveBatch(calc.id,{groups:groups.map(g=>({index:g.index,name:g.name,v:g.v,cells:g.cells,data:{rows:g.data.rows,formula:g.data.formula,note:g.data.note}})),
        stats,report:state||reportState,history,time:new Date().toISOString()});
      paintLinked(saved);
    }
    function restore(){
      const saved=loadBatch(calc.id);
      if(!saved?.groups?.length)return;
      const restored=saved.groups.map((g,i)=>({...g,index:g.index??i,data:g.data||{rows:g.rows||[]},ignored:0,cells:g.cells||{}}));
      stats=saved.stats||summarize(restored);
      const keep=groups;groups=restored;paintSummary();groups=keep;
      paintLinked(saved);
    }
    async function download(kind){
      if(!valid())return;
      refresh();
      const before=sig(),current=api.capture().values;
      try{
        if(kind==='结果'&&(pending()||document.querySelector('#calcResult .result-err')))throw Error('请先修正表单中的输入。');
        let data;
        if(kind==='校验报告')data=X.write(reportRows(calc,{...(reportState||{total:0,pass:0,warn:0,fail:0,issues:[]}),fileName:lastFileName,cancelled:lastCancelled}),{sheetName:'校验报告',styled:true,headerRows:[1,2,8]});
        else if(kind==='结果')data=results(calc,groups||[run(calc,calc.fields.map(f=>current[f.k]),0,false)],groups?.length?{stats:stats||summarize(groups),report:reportState,fileName:lastFileName,cancelled:lastCancelled}:{fileName:lastFileName,cancelled:lastCancelled});
        else data=template(calc,kind==='空白模板'?null:api.read());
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
      const ignored=groups.reduce((s,g)=>s+(g.ignored||0),0);
      tell('已生成 '+groups.length+' 组结果 · '+first.k+' '+first.v+' '+(first.u||'')+
        (ignored?' · 按模式忽略 '+ignored+' 个未启用参数。':'')+
        (groups.length>1?' 仅当前组随工程保存，切换工具前可导出全部结果。':''));
    }
    function applyGroups(ok,state){
      if(!ok.length){tell('未导入 · 没有可通过的有效组。原输入保留。',true);return;}
      original=original||api.capture();groups=ok;reportState=state;
      group.replaceChildren();
      for(const [i,g] of groups.entries())build(group,'option',g.name||('第 '+(g.index+1)+' 组')).value=String(i);
      group.hidden=groups.length<2;undo.hidden=false;hint.hidden=true;
      select(0);paintSummary();persist(state);
    }
    group.onchange=()=>{refresh();if(groups)select(+group.value);};
    undo.onclick=()=>{refresh();if(original){write(original);reset();tell('已恢复导入前的输入和联动状态。');}};
    cancel.onclick=()=>{cancelFlag=true;};
    file.onchange=async()=>{
      const f=file.files[0];file.value='';
      if(!f||!valid()||reading)return;
      lastFileName=f.name; lastCancelled=false;
      const before=sig();
      reading=load.disabled=true;cancelFlag=false;tell('正在本机校验…');
      progress.hidden=true;report.hidden=true;
      try{
        if(!/\.xlsx$/i.test(f.name)||f.size>8*1024*1024)throw Error('请使用不超过 8 MiB 的 .xlsx 模板。');
        const buf=await f.arrayBuffer();
        let sheets;
        try{sheets=await X.read(buf,{strict:true,batch:true,sheets:true});}
        catch(e){
          const grid=await X.read(buf,{strict:true});
          sheets=[{name:'参数录入',grid}];
        }
        if(!Array.isArray(sheets))sheets=[{name:'参数录入',grid:sheets}];
        const inspected=inspectSheets(calc,sheets);
        lastInspect=inspected;
        const classic=inspected.format==='classic'&&inspected.pending.length<=3;
        if(!classic){
          progress.hidden=false;fill.style.width='0%';progText.textContent='准备计算 '+inspected.pending.length+' 组';
        }
        const ran=classic?validatePending(calc,inspected.pending):await runChunks(calc,inspected.pending,{
          cancelled:()=>cancelFlag,
          onProgress:p=>{
            fill.style.width=Math.round(p.done/p.total*100)+'%';
            progText.textContent='已完成 '+p.done+' / '+p.total+' 组 · 耗时 '+Math.round(p.elapsed/100)/10+' s · 预计剩余 '+Math.round(p.eta/100)/10+' s';
          }
        });
        progress.hidden=true;
        if(!valid()||before!==sig())throw Error('页面或参数已变化，请重新选择文件。');
        const state={total:inspected.pending.length,pass:ran.groups.length,warn:0,fail:ran.issues.length,issues:ran.issues,groups:ran.groups};
        reportState=state;
        if(ran.cancelled){
          lastCancelled=true;
          paintReport(state);
          if(ran.groups.length)applyGroups(ran.groups,state);
          tell('已取消计算 · 保留已完成 '+ran.groups.length+' 组。',true);
          return;
        }
        lastCancelled=false;
        if(ran.issues.length){
          paintReport(state);
          const first=ran.issues[0];
          throw Error((classic?(first.group+' · '):'')+(first.cell?first.cell+' · ':'')+(first.field?first.field+'，':'')+first.reason);
        }
        original=api.capture();
        applyGroups(ran.groups,state);
        paintReport(state);report.hidden=classic;
      }catch(e){tell('未导入 · '+e.message+' 原输入保留。',true);}
      finally{reading=load.disabled=false;progress.hidden=true;}
    };
    restore();
  }
  const engine={MAX_GROUPS,CHUNK,detect,inspectSheets,inspectClassic,validatePending,parseGrid,run,runChunks,summarize,svgChart,results,template,loadBatch,saveBatch,clearBatch,historyList,reportRows,statsRows,cellRef};
  return {mount,refresh:()=>active?.(),engine};
})();
