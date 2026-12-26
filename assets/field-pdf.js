// 本机生成 A4 PDF，使用系统中文字体栅格化，避免安装字体或依赖外部服务。
window.FieldPDF=(()=>{
  'use strict';
  const w=window,P=w.Projects,{dialog,button,add,info,bar}=w.FieldTools;
  const width=1240,height=1754;
  const blue='#0b588e',ink='#17324c',muted='#4c667e';
  const date=x=>new Date(x).toLocaleString('zh-CN',{hour12:false});
  function build(images){
    const encoder=new TextEncoder(),parts=[],offsets=[0];
    let pos=0;
    function append(s){
      const bytes=typeof s==='string'?encoder.encode(s):s;
      pos+=bytes.length;parts.push(bytes);
    }
    function obj(n,body){
      offsets[n]=pos;append(n+' 0 obj\n'+body+'\nendobj\n');
    }
    append('%PDF-1.4\n%âãÏÓ\n');
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
    images.forEach((bytes,i)=>{
      const page=3+i*3,stream='q 595.28 0 0 841.89 0 0 cm /Art Do Q\n';
      obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Art '+(page+2)+' 0 R >> >> /Contents '+(page+1)+' 0 R >>');
      obj(page+1,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
      offsets[page+2]=pos;
      append((page+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');
      append(bytes);append('\nendstream\nendobj\n');
    });
    const end=pos;
    append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    for(const n of offsets.slice(1))append(String(n).padStart(10,'0')+' 00000 n \n');
    append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+end+'\n%%EOF\n');
    return new Blob(parts,{type:'application/pdf'});
  }
  function blocks(article,brief){
    const items=[];
    function collect(e){
      if(e.hidden||e.matches('button,dialog,script,style,select,input,textarea,canvas,svg'))return;
      if(e.matches('tr')){
        items.push(['row',[...e.cells].map(x=>x.textContent.trim()).join('    |    ')]);return;
      }
      if(e.matches('.ax-stats')){
        items.push(['metrics',[...e.children].map(r=>[...r.children].map(x=>x.textContent).join('  '))]);
        return;
      }
      if(e.matches('h2,h3,h4,summary,p,li,strong')||!e.children.length){
        const value=e.textContent.trim();
        if(value)items.push([e.matches('h2,h3')?'title':e.matches('h4,strong,summary')?'subtitle':e.matches('.ax-error')?'warning':'text',value]);
        for(const a of e.matches('a')?[e]:e.querySelectorAll('a'))if(a.protocol==='https:')items.push(['link',a.href]);
        return;
      }
      for(const node of e.childNodes){
        if(node.nodeType===1)collect(node);
        else if(node.textContent.trim())items.push(['text',node.textContent.trim()]);
      }
    }
    for(const el of [...article.children].slice(1))collect(el);
    const doc=P.data();
    if(doc){
      const data=w.DecisionModel.trials(doc.trials,w.Desk.getContext(),w.CoatingRoute);
      const rows=data.matched;
      items.push(['title','06　现场实测记录']);
      items.push(['text','本工程同产品条件下共 '+rows.length+' 条，示例 '+data.examples.length+' 条已排除。不同配方与路线分行列示，不合并评价。']);
      if(rows.length&&!brief){
        items.push(['trials',rows.map((r,i)=>[i+1,r.formulaId?'F'+r.formulaId:'未绑定',r.speed,r.flow,r.wet,r.dry,r.defect,({stable:'稳定',unstable:'失稳'})[r.status]||'待复测'])]);
      }else if(rows.length)items.push(['text','已按简版设置省略逐条实测明细。']);
      items.push(['text','工程照片 '+(doc.photos?.length||0)+' 张。照片与现场说明须另行勾选才会附入。']);
    }
    return items;
  }
  async function create(job,progress){
    const images=[],paper=document.createElement('canvas');
    paper.width=width;paper.height=height;
    const c=paper.getContext('2d'),left=78,right=width-left,bottom=height-122;
    let y;
    function font(size,bold=false){
      c.font=(bold?'600 ':'400 ')+size+'px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
    }
    function put(text,x,line,size,color,bold=false){
      font(size,bold);c.fillStyle=color;c.fillText(text,x,line);
    }
    function start(){
      c.fillStyle='#fff';c.fillRect(0,0,width,height);
      c.fillStyle=blue;c.fillRect(left,60,10,38);
      put('涂布工艺助手    /    工程分析',left+26,90,27,blue,true);
      put('V'+w.APP_VERSION.v.split('-').at(-1)+'     ·     '+job.id,right-310,88,23,muted);
      c.fillStyle='#d7e5ef';c.fillRect(left,118,right-left,2);
      y=183;
    }
    function end(){
      if(images.length>=120)throw Error('报告超出 120 页，请使用打印选项分段保存。');
      c.fillStyle='#d7e5ef';c.fillRect(left,bottom+23,right-left,2);
      put('工程核对用   ·   '+job.time+'   ·   请妥善保管',left,height-52,21,muted);
      put('第 '+(images.length+1)+' 页',right-115,height-51,22,blue,true);
      const base=paper.toDataURL('image/jpeg',.93).split(',')[1];
      const binary=atob(base),bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      images.push(bytes);progress(images.length);
    }
    function room(n){
      if(y+n<=bottom)return;
      end();start();
    }
    function wrap(value,size,bold,max){
      font(size,bold);
      const rows=[];
      for(const part of String(value).split(/\r?\n/)){
        let line='',len=0;
        for(const ch of part){
          const width=c.measureText(ch).width;
          if(len+width>max&&line){rows.push(line);line='';len=0;}
          len+=width;line+=ch;
        }
        if(line)rows.push(line);
      }
      return rows;
    }
    function paragraph(kind,value){
      const title=kind==='title',bold=title||kind==='subtitle',heading=kind==='heading';
      const size=heading?44:title?31:bold?26:kind==='link'?19:kind==='row'?22:24;
      const step=Math.ceil(size*1.52),color=kind==='warning'?'#a34a11':bold||heading?blue:kind==='link'?muted:ink;
      const lines=wrap(value,size,bold||heading,right-left-34);
      if(title){room(150);y+=14;}
      if(kind==='subtitle')room(90);
      for(const line of lines){
        room(step+4);
        if(['title','row'].includes(kind)){
          c.fillStyle=title?'#e5f2fa':'#f3f6f9';c.fillRect(left,y-size-3,right-left,step);
        }
        put(line,left+12,y,size,color,bold||heading);y+=step;
      }
      y+=kind==='row'?4:11;
    }
    function grid(rows,columns,weights){
      const widths=weights.map(n=>(right-left)*n/100);
      function row(data,header,index){
        const cells=data.map((v,i)=>wrap(v,21,header,widths[i]-14));
        const h=Math.max(...cells.map(x=>x.length),1)*31+14;
        if(y+h+(header?50:0)>bottom){
          end();start();
          if(!header)row(columns,true);
        }
        c.fillStyle=header?blue:index%2?'#f1f6fb':'#e9f3f4';
        c.fillRect(left,y-24,right-left,h-2);
        let x=left;
        cells.forEach((lines,i)=>{
          lines.forEach((line,j)=>put(line,x+7,y+5+j*31,21,header?'white':ink,header));
          x+=widths[i];
        });
        y+=h;
      }
      row(columns,true);rows.forEach((cells,i)=>row(cells,false,i));y+=16;
    }
    function metrics(data){
      const span=(right-left+12)/3;
      for(let i=0;i<data.length;i+=3){
        const cells=data.slice(i,i+3).map(x=>wrap(x,23,true,span-42));
        const h=Math.max(1,...cells.map(x=>x.length))*34+22;
        room(h);
        cells.forEach((lines,j)=>{
          const x=left+j*span;
          c.fillStyle='#edf7f6';c.fillRect(x,y-25,span-12,h-9);
          lines.forEach((line,k)=>put(line,x+13,y+6+34*k,23,'#125856',true));
        });
        y+=h;
      }
      y+=8;
    }
    start();
    paragraph('heading',job.title);
    paragraph('subtitle',job.context);
    paragraph('text',job.label);
    if(!job.external)paragraph('warning',job.photos.length?'含现场照片与批次信息，仅供授权人员使用。':'未附现场照片。报告含工况及分析结果，请核实后使用。');
    let n=0;
    for(const [k,v] of job.items){
      if(k==='trials')grid(v,['序号','配方','线速\nm/min','供液\nmL/min','湿厚\nμm','干面密度\ng/m²','缺陷率\n%','判定'],[8,13,13,15,12,15,12,12]);
      else if(k==='metrics')metrics(v);
      else paragraph(k,v);
      if(++n%35===0)await new Promise(r=>setTimeout(r,0));
    }
    if(job.photos.length){
      end();start();paragraph('title',job.pair?'附录   /   缺陷对比':'附录   /   缺陷照片');
      if(job.pair){
        const half=(right-left-24)/2;
        for(const [i,p] of job.photos.entries()){
          const img=await w.FieldStudio.render(p),x=left+i*(half+24),r=Math.min(half/img.width,380/img.height);
          c.fillStyle='#ecf2f8';c.fillRect(x,y,half,380);
          c.drawImage(img,x+(half-img.width*r)/2,y+(380-img.height*r)/2,img.width*r,img.height*r);
          put(i?'B    对照':'A    基准',x,y+418,26,blue,true);
        }
        y+=473;
        paragraph('text',job.diff.warning);
        if(job.diff.rows)grid(job.diff.rows,['工艺参数','A','B','差值'],[34,22,22,22]);
        if(job.pair.title)paragraph('subtitle',job.pair.title);
        if(job.pair.note)paragraph('subtitle','现场对比结论    '+job.pair.note);
        for(const [i,p] of job.photos.entries()){
          paragraph('subtitle',(i?'B   ':'A   ')+p.type+'    '+p.caption);
          paragraph('text',[date(p.time),p.location,p.note].filter(Boolean).join(' · '));
        }
      }else for(const [i,p] of job.photos.entries()){
        const img=await w.FieldStudio.render(p);
        const ratio=Math.min((right-left)/img.width,440/img.height);
        const ww=img.width*ratio,hh=img.height*ratio;
        const header=wrap((i+1)+'   '+p.type+'   '+p.location,26,true,right-left-34).length*40;
        const caption=wrap(p.caption+'   ·   '+date(p.time),24,false,right-left-34).length*37;
        room(hh+header+caption+90);
        paragraph('subtitle',(i+1)+'   '+p.type+'   '+p.location);
        paragraph('text',p.caption+'   ·   '+date(p.time));
        room(hh+30);c.drawImage(img,(width-ww)/2,y-12,ww,hh);y+=hh+20;
        if(p.note)paragraph('text',p.note);
      }
    }
    end();paper.width=paper.height=1;return build(images);
  }
  // 对外版只从已确保存档中读取计数。不要从完整报告正文或用户文本中做字符串删减。
  function externalSummary(doc){
    const M=w.ProjectModel,n=M.trialStats(doc.trials);
    const tests=[...doc.state.runs.values()].flatMap(r=>[r.doe,...r.pastDesigns||[]]).filter(x=>x&&!x.plan.example);
    const points=tests.flatMap(x=>x.points),done=points.filter(pt=>pt.log.at(-1)?.accepted&&!pt.draft);
    const records=M.activeBatches(doc.state).filter(b=>!b.demo),issues=records.flatMap(b=>b.issues);
    return [
      ['title','现场试验'],
      ['metrics',['正式试次  '+n.total,'独立批次  '+n.batches,'同批复测  '+n.retests]],
      ['title','试验设计'],
      ['metrics',['设计  '+tests.length,'计划点  '+points.length,'已核点  '+done.length]],
      ['title','质量记录'],
      ['metrics',['现行判定  '+records.length,'异常点  '+issues.length,'未关闭  '+issues.filter(M.unresolved).length]],
      ['text','不含示例与被替代的判定。点位修订和同批复测不增加独立批次。'],
      ['text','此摘要仅汇总记录数量，不提供过程能力或产品放行结论。']
    ];
  }
  function open(){
    const doc=P.data(),d=dialog('下载 PDF 报告');
    const photos=doc?.photos||[],M=w.ProjectModel,proofs=[];
    for(const b of doc?.state.batches||[])for(const issue of b.issues)for(const e of issue.log){
      if(!e.photoVersions||!e.photos||!e.comparison)continue;
      const frozen=e.photos.map((key,i)=>M.picture(doc,key,e.photoVersions[i]));
      if(frozen.every(Boolean))proofs.push({frozen,event:e,title:'整改快照 · '+(b.replacedBy?'历史 ':'')+'R'+(b.edition||1)+' · '+b.id.slice(0,8)+' #'+issue.i+' · A V'+e.photoVersions[0]+' / B V'+e.photoVersions[1]+' · '+date(e.time)});
    }
    const noImages=!photos.length&&!proofs.length;
    info(d,'按当前工程和产品条件重新汇总工况、成本、配方、试验、质量及待办。含示例或历史参考时请核实。');
    info(d,'A4 图像版 · 本机生成，文件未加密。需要可选中文字时请用原打印功能。');
    const title=w.FieldTools.input(d,'报告标题','input',48);title.value='涂布工程分析报告';
    const layout=w.FieldTools.input(d,'正文排版','select');
    add(layout,'option','完整分析及实测明细').value='full';
    add(layout,'option','分析简版 · 省略逐条实测表').value='brief';
    if(doc)add(layout,'option','对外摘要 · 仅计数').value='counts';
    const preview=add(d,'div');preview.hidden=true;
    const label=add(d,'label',null,'pdf-check'),box=add(label,'input');box.type='checkbox';box.disabled=noImages;
    label.append('附现场照片（含标注、批次、位置和说明）');
    const scope=w.FieldTools.input(d,'附录范围','select');
    const groups=w.ProjectModel.pairs(doc),valid=groups.filter(p=>!w.FieldSession.stale(doc,p));
    if(groups.length>valid.length)info(d,'对比来源已变更，历史结论已排除。请在缺陷照片中重新复核。');
    valid.forEach((p,i)=>add(scope,'option','A/B · '+w.BatchBook.pairName(doc,p)).value=i?'pair'+i:'pair');
    if(photos.length)add(scope,'option','本工程全部照片 · '+photos.length+' 张').value='all';
    proofs.forEach((record,i)=>add(scope,'option',record.title).value='proof'+i);
    if(proofs.length)info(d,'选择整改快照可附复核当时的照片、标注和对比结论。当前相册不含已移除的留存图。');
    if(doc&&P.summary().proofDue)info(d,'存在缺失的整改证据，报告将注明缺口。');
    scope.parentElement.hidden=true;
    if(!groups.length&&photos.length>1)info(d,'在「缺陷照片」中保存一组对比后，可仅附两张对比图及结论。');
    box.onchange=()=>{scope.parentElement.hidden=!box.checked;};
    function configure(){
      const external=layout.value==='counts';
      if(external)box.checked=false;
      title.disabled=external;title.parentElement.hidden=external;
      box.disabled=noImages||external;label.hidden=external;
      box.onchange();
      preview.hidden=!external;
      if(external){
        preview.replaceChildren();
        add(preview,'strong','对外摘要预览 · 固定标题与文件名');
        for(const [type,line] of externalSummary(doc))if(type==='metrics')info(preview,line.join(' · '));
        info(preview,'仅含数量、生成时间与应用版本。省略工程标识、产品、配方、成本、批号、备注和图片。');
      }
    }
    layout.onchange=()=>{
      for(const a of d.querySelectorAll('a[download]'))a.remove();
      note.textContent='';configure();
    };
    const note=info(d,'');note.setAttribute('role','status');
    const go=button(bar(d),'生成并下载',async()=>{
      go.disabled=box.disabled=title.disabled=scope.disabled=layout.disabled=true;
      for(const a of d.querySelectorAll('a[download]'))a.remove();
      try{
        if(P.data()!==doc||document.body.dataset.view!=='analysis')throw Error('工程已切换，请重新核对。');
        note.textContent='正在确认工程存档和附件…';
        const saved=await P.ensureSaved({verifyFiles:true});
        P.verifySaved(saved);
        if(!d.open||document.body.dataset.view!=='analysis')return;
        if(doc&&(doc.photos||[]).length!==photos.length||doc?.photos&&doc.photos!==photos)throw Error('照片已变更，请重新打开报告。');
        w.AnalysisDesk.render('analysis');
        const article=document.querySelector('#view-analysis .ax-report');
        const paired=box.checked&&scope.value.startsWith('pair');
        const pair=paired?valid[scope.selectedIndex]:null;
        if(paired&&(!w.ProjectModel.pairs(doc).includes(pair)||w.FieldSession.stale(doc,pair)))throw Error('请重新选择有效对比。');
        const proof=box.checked&&scope.value.startsWith('proof')?proofs[Number(scope.value.slice(5))]:null;
        const selected=proof?proof.frozen:paired?[pair.a,pair.b].map(id=>photos.find(p=>p.id===id)):photos;
        const external=layout.value==='counts';
        const meta=doc?.meta,job=external?{
          title:'涂布工程统计摘要',pair:null,photos:[],time:date(Date.now()),id:'统计摘要',
          context:'现场试验与质量记录',label:'对外摘要 · 仅计数',items:externalSummary(doc),external:true
        }:{
          title:title.value.trim()||'涂布工程分析报告',pair:proof?{title:proof.title+' · '+proof.event.comparison.title,note:proof.event.comparison.note}:paired?pair:null,
          diff:paired||proof?w.FieldStudio.difference(doc,selected):null,
          time:date(Date.now()),id:meta?.id.slice(0,8)||'临时工作区',
          label:meta?'工程 '+meta.id.slice(0,8)+'    ·    '+meta.stage+'    ·    存档第 '+meta.rev+' 版':'临时工作区 · 请先建档以保留分析条件',
          context:Object.values(w.Desk.getContext()).join('    /    '),items:blocks(article,layout.value==='brief'),
          photos:box.checked?selected.map(p=>{
            const t=doc.trials.find(t=>t.uid===p.trial);
            return {...p,caption:'V'+(p.version||1)+' · '+(p.trial?(w.BatchBook.photoLabel(doc,p)||'批次')+(t?(t.example?' · 示例':'')+(t.formulaId?' · F'+t.formulaId:''):' · 试验已移除'):'工程照片')};
          }):[]
        };
        const blob=await create(job,n=>{note.textContent='已排版 '+n+' 页';});
        if(!d.open||document.body.dataset.view!=='analysis')return;
        P.verifySaved(saved);
        const name=external?'涂布工程统计摘要.pdf':'工程分析-'+job.id+'-'+new Date().toISOString().slice(0,10)+'.pdf';
        const validate=()=>{
          if(!d.open||document.body.dataset.view!=='analysis')throw Error('报告已关闭。');
          P.verifySaved(saved);
        };
        const result=await w.CoatingNativeBridge.exportBlob(blob,name,validate);
        if(result!=='web'){
          note.textContent=result==='saved'?'已通过系统保存 PDF。':'已取消保存。';return;
        }
        validate();
        const a=add(d,'a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        note.textContent+=' · 已生成文件。';a.textContent='再次保存 PDF';
        a.onclick=e=>{try{P.verifySaved(saved);}catch(error){e.preventDefault();note.textContent='请重新生成。'+error.message;}};
      }catch(e){note.textContent='无法生成。'+e.message;}
      finally{go.disabled=scope.disabled=layout.disabled=false;configure();}
    },true);
    d.showModal();
  }
  return {open};
})();
