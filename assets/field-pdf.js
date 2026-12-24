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
  function blocks(article){
    const items=[];
    function collect(e){
      if(e.hidden||e.matches('button,dialog,script,style,select,input,textarea,canvas,svg'))return;
      if(e.matches('tr')){
        items.push(['row',[...e.cells].map(x=>x.textContent.trim()).join('    |    ')]);return;
      }
      if(e.matches('.ax-stats')){
        for(const r of e.children)items.push(['metric',[...r.children].map(x=>x.textContent).join('   ')]);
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
      if(rows.length){
        items.push(['subtitle','序号   /   配方   /   线速 m/min   /   供液 mL/min   /   湿厚 μm   /   干面密度 g/m²   /   缺陷率 %']);
        rows.forEach((r,i)=>items.push(['row',[i+1,r.formulaId?'F'+r.formulaId:'未绑定',r.speed,r.flow,r.wet,r.dry,r.defect,({stable:'稳定',unstable:'失稳'})[r.status]||'待复测'].join('    |    ')]));
      }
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
      put('V16.2     ·     '+job.id,right-310,88,23,muted);
      c.fillStyle='#d7e5ef';c.fillRect(left,118,right-left,2);
      y=163;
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
      if(title){room(130);y+=14;}
      if(kind==='subtitle')room(90);
      for(const line of lines){
        room(step+4);
        if(['title','row','metric'].includes(kind)){
          c.fillStyle=title?'#e5f2fa':kind==='metric'?'#edf8f6':'#f3f6f9';c.fillRect(left,y-size-3,right-left,step);
        }
        put(line,left+12,y,size,color,bold||heading);y+=step;
      }
      y+=kind==='metric'||kind==='row'?4:11;
    }
    start();
    paragraph('heading','涂布工程分析报告');
    paragraph('subtitle',job.context);
    paragraph('text',job.label);
    paragraph('warning',job.photos.length?'含现场照片与批次信息，仅供授权人员使用。':'未附现场照片。报告含工况及分析结果，请核实后使用。');
    let n=0;
    for(const [k,v] of job.items){
      paragraph(k,v);
      if(++n%35===0)await new Promise(r=>setTimeout(r,0));
    }
    if(job.photos.length){
      end();start();paragraph('title','附录   /   缺陷照片');
      for(const [i,p] of job.photos.entries()){
        const img=new Image();img.src=p.jpeg;await img.decode();
        const ratio=Math.min((right-left)/img.width,440/img.height);
        const ww=img.width*ratio,hh=img.height*ratio;
        room(hh+200);
        paragraph('subtitle',(i+1)+'   '+p.type+'   '+p.location);
        paragraph('text',p.caption+'   ·   '+date(p.time));
        room(hh+30);c.drawImage(img,(width-ww)/2,y-12,ww,hh);y+=hh+20;
        if(p.note)paragraph('text',p.note);
      }
    }
    end();paper.width=paper.height=1;return build(images);
  }
  function open(){
    const doc=P.data(),d=dialog('下载 PDF 报告');
    const photos=doc?.photos||[];
    info(d,'按当前工程和产品条件重新汇总工况、成本、配方、试验、质量及待办。含示例或历史参考时请核实。');
    info(d,'A4 图像版 · 本机生成，文件未加密。需要可选中文字时请用原打印功能。');
    const label=add(d,'label',null,'pdf-check'),box=add(label,'input');box.type='checkbox';box.disabled=!photos.length;
    label.append('附上本工程全部缺陷照片（'+photos.length+' 张，包含批次、位置和说明）');
    const note=info(d,'');note.setAttribute('role','status');
    const go=button(bar(d),'生成并下载',async()=>{
      go.disabled=true;box.disabled=true;
      for(const a of d.querySelectorAll('a[download]'))a.remove();
      try{
        if(P.data()!==doc||document.body.dataset.view!=='analysis'||!P.save()||P.failed())throw Error('工程已切换或未保存，请重新核对。');
        w.AnalysisDesk.render('analysis');
        const article=document.querySelector('#view-analysis .ax-report');
        const meta=doc?.meta,job={
          time:date(Date.now()),id:meta?.id.slice(0,8)||'临时工作区',
          label:meta?'工程 '+meta.id.slice(0,8)+'    ·    '+meta.stage+'    ·    存档第 '+meta.rev+' 版':'临时工作区 · 请先建档以保留分析条件',
          context:Object.values(w.Desk.getContext()).join('    /    '),items:blocks(article),
          photos:box.checked?photos.map(p=>{
            const t=doc.trials.find(t=>t.uid===p.trial);
            return {...p,caption:p.trial?(p.batch||'批次')+(t?(t.example?' · 示例':'')+(t.formulaId?' · F'+t.formulaId:''):' · 试验已移除'):'工程照片'};
          }):[]
        };
        const blob=await create(job,n=>{note.textContent='已排版 '+n+' 页';});
        if(!d.open||P.data()!==doc)return;
        const a=add(d,'a');a.href=URL.createObjectURL(blob);a.download='工程分析-'+job.id+'-'+new Date().toISOString().slice(0,10)+'.pdf';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
        note.textContent+=' · 已生成文件。';a.textContent='再次保存 PDF';
      }catch(e){note.textContent='无法生成。'+e.message;}
      finally{go.disabled=false;box.disabled=!photos.length;}
    },true);
    d.showModal();
  }
  return {open};
})();
