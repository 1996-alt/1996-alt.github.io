// 工程现场记录。标注使用照片相对坐标，原有 JPEG 始终只读。
window.FieldStudio=(()=>{
  'use strict';
  const w=window,P=w.Projects,M=w.ProjectModel,lib=w.MaterialLibrary;
  const {add,button,dialog,input,bar,info,save,decoder,parse}=w.FieldTools;
  const pick=(p,title,items)=>{
    const s=input(p,title,'select');
    for(const [k,v] of items)add(s,'option',v).value=k;
    return s;
  };
  const pair=p=>add(p,'div',null,'field-pair');
  const stamp=x=>new Date(x).toLocaleString('zh-CN',{hour12:false});
  function project(){
    if(P.live()&&!M.locked(P.live()))return P.data();
    const d=dialog('请先打开工程');
    info(d,'标签和试验模板按工程分别保存。请打开可编辑项目，或将当前工作区建档。');
    button(bar(d),'工程项目',()=>{d.close();w.AnalysisDesk.open('projects');},true);d.showModal();
  }
  const colors={red:'#ff354e',gold:'#ffe23b',blue:'#20e0ff'};
  function paint(cv,img,marks){
    const c=cv.getContext('2d'),W=cv.width,H=cv.height,unit=Math.max(.7,Math.min(W,H)/145);
    c.drawImage(img,0,0,W,H);
    c.lineCap=c.lineJoin='round';
    marks.forEach((m,i)=>{
      const x=m.x*W,y=m.y*H,u=m.u*W,v=m.v*H;
      c.beginPath();
      if(m.tool==='point')c.arc(x,y,unit*6,0,Math.PI*2);
      if(m.tool==='rect')c.rect(x,y,u-x,v-y);
      if(m.tool==='circle')c.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,Math.PI*2);
      if(m.tool==='arrow'){
        c.moveTo(x,y);c.lineTo(u,v);
        const a=Math.atan2(v-y,u-x),len=Math.min(unit*8,Math.hypot(v-y,u-x)*.5);
        for(const r of [a+.5,a-.5]){c.moveTo(u,v);c.lineTo(u-len*Math.cos(r),v-len*Math.sin(r));}
      }
      c.strokeStyle='#112232';c.lineWidth=unit*1.65;c.stroke();
      c.strokeStyle=colors[m.color];c.lineWidth=unit;c.stroke();
      if(m.tool==='point'){
        c.fillStyle=colors[m.color];c.fill();c.fillStyle='#101f33';c.font='bold '+unit*7+'px sans-serif';
        c.textAlign='center';c.textBaseline='middle';c.fillText(i+1,x,y);
      }
    });
  }
  async function jpeg(p){
    const src=p.jpeg?.startsWith('data:image/')?p.jpeg:await w.AttachmentStore?.blob(p);
    if(!src?.startsWith('data:image/'))throw Error('照片不可用。');
    return src;
  }
  async function render(p){
    const img=new Image();img.src=await jpeg(p);await img.decode();
    if(!p.marks?.length)return img;
    const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;
    paint(cv,img,p.marks);return cv;
  }
  const activeImage=new WeakMap();
  async function show(img,p){
    const token={};
    activeImage.set(img,token);
    img.alt=p.type;
    try{
      const src=await jpeg(p);
      if(!img.isConnected||activeImage.get(img)!==token)return;
      img.src=src;
      if(!p.marks?.length||img.dataset.raw)return;
      const cv=await render({...p,jpeg:src});
      if(img.isConnected&&activeImage.get(img)===token&&!img.dataset.raw)img.src=cv.toDataURL('image/jpeg',.94);
    }catch{if(activeImage.get(img)===token)img.alt='照片或标注读取失败，请核对附件。';}
  }
  function view(p){
    const d=dialog(p.type),img=add(d,'img');show(img,p);
    const tools=bar(d);
    if(p.marks?.length){
      const original=button(tools,'查看原图',()=>{
        const raw=original.textContent==='查看原图';
        if(raw)img.dataset.raw='1';else delete img.dataset.raw;
        show(img,p);
        original.textContent=raw?'显示标注':'查看原图';
      });
    }
    info(d,['标注 V'+(p.version||1),p.batch,p.location,p.note].filter(Boolean).join(' · '));d.showModal();
  }
  async function annotate(doc,p,refresh){
    const d=dialog('照片标注'),row=pair(d);
    const tool=pick(row,'工具',[['arrow','箭头'],['circle','椭圆'],['rect','矩形'],['point','序号点']]);
    const color=pick(row,'颜色',[['red','红色'],['gold','黄色'],['blue','青色']]);
    const hint=info(d,'拖动绘制，序号点轻触添加。标注可撤销，原图不变。');
    const cv=add(d,'canvas',null,'mark-paper'),tools=bar(d);
    const marks=[...(p.marks||[])],redo=[];
    const note=input(d,'现场说明','textarea',240);note.value=p.note;
    const key='coating.mark.tab.'+doc.meta.id+'.'+p.id;
    const basis=JSON.stringify([p.time,p.marks||[],p.note]);
    let done=false;
    try{
      const saved=JSON.parse(sessionStorage.getItem(key));
      if(saved?.basis===basis&&Array.isArray(saved.marks)&&typeof saved.note==='string'){
        M.checkField({photos:[{...p,marks:saved.marks,note:saved.note}]});
        marks.splice(0,marks.length,...saved.marks);note.value=saved.note;
        hint.textContent='已恢复上次未保存的标注，确认后点「保存标注」。';
      }
    }catch{}
    const changed=()=>note.value!==p.note||JSON.stringify(marks)!==JSON.stringify(p.marks||[]);
    function draft(){
      if(done)return;
      try{
        if(changed())sessionStorage.setItem(key,JSON.stringify({basis,marks,note:note.value}));
        else sessionStorage.removeItem(key);
      }catch{hint.textContent='无法在此标签页暂存，请及时保存标注。';}
    }
    function finish(){done=true;try{sessionStorage.removeItem(key);}catch{}}
    note.oninput=draft;
    const protect=e=>{
      if(changed()&&!confirm('标注或说明尚未保存，确认放弃本次修改？'))e.preventDefault();
      else finish();
    };
    d.addEventListener('cancel',protect);
    d.querySelector('header button').onclick=e=>{protect(e);if(!e.defaultPrevented)d.close();};
    const img=new Image();d.showModal();
    try{img.src=await jpeg(p);await img.decode();}catch{hint.textContent='无法读取照片。';return;}
    if(!d.open)return;
    cv.width=img.naturalWidth;cv.height=img.naturalHeight;
    cv.style.maxWidth='min(100%,'+(48*cv.width/cv.height)+'dvh)';
    let id=null,stroke;
    const undo=button(tools,'撤销',()=>{if(marks.length)redo.push(marks.pop());draw();});
    const again=button(tools,'重做',()=>{if(redo.length)marks.push(redo.pop());draw();});
    button(tools,'清空标注',()=>{while(marks.length)redo.push(marks.pop());draw();});
    const count=add(tools,'small');
    function draw(){
      paint(cv,img,stroke?[...marks,stroke]:marks);
      if(!stroke)draft();
      count.textContent=marks.length+' / 24';undo.disabled=!marks.length;again.disabled=!redo.length;
    }
    function point(e){
      const r=cv.getBoundingClientRect(),clamp=x=>Math.min(1,Math.max(0,x));
      return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];
    }
    cv.onpointerdown=e=>{
      if(id!==null||e.button!==0||marks.length>=24)return;
      id=e.pointerId;cv.setPointerCapture(id);
      const [x,y]=point(e);stroke={tool:tool.value,color:color.value,x,y,u:x,v:y};draw();
    };
    cv.onpointermove=e=>{if(e.pointerId===id){[stroke.u,stroke.v]=point(e);draw();}};
    cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===id){id=null;stroke=null;draw();}};
    cv.onpointerup=e=>{
      if(e.pointerId!==id)return;
      [stroke.u,stroke.v]=point(e);
      const a=Math.abs(stroke.x-stroke.u),b=Math.abs(stroke.y-stroke.v);
      if(stroke.tool==='point'||(stroke.tool==='arrow'?Math.hypot(a,b):Math.min(a,b))>.005){
        marks.push(stroke);redo.length=0;
      }
      id=null;stroke=null;draw();
    };
    draw();
    button(bar(d),'保存标注',()=>{
      try{
        if(!doc.photos.includes(p))throw Error('照片已变更，请重新打开。');
        if(changed()){
          if((p.versions?.length||0)>=100)throw Error('本图已达 100 次修改，请先导出工程并另存新图。');
          const versions=[...p.versions||[],{marks:p.marks||[],note:p.note,edited:p.edited||p.time}];
          save(doc,'photos',doc.photos.map(x=>x===p?{...p,marks,note:note.value.trim(),edited:M.now(),versions,version:versions.length+1}:x));
        }
        finish();d.close();refresh();
      }catch(e){alert(e.message);}
    },true);
  }

  const fields=[['线速 m/min','speed'],['供液 mL/min','flow'],['幅宽 mm','width'],['湿厚 μm','wet'],['间隙 μm','gap'],['干面密度 g/m²','dry'],['缺陷率 %','defect']];
  function difference(doc,photos){
    const [a,b]=photos.map(p=>doc.trials.find(t=>t.uid===p.trial));
    if(!photos.every(p=>p.trial)||!a||!b)return {warning:'缺少关联试验，仅比较照片。'};
    if(a.uid===b.uid)return {warning:'两张照片来自同一试验，仅比较照片。'};
    if(a.example||b.example||a.plan?.example||b.plan?.example)return {warning:'含示例记录，不比较实测差值。'};
    const different=!w.CoatingRoute.sameContext(a.context,b.context)||a.formulaId!==b.formulaId||
      a.recipeKey!==b.recipeKey||a.run_id!==b.run_id||a.taskId!==b.taskId;
    const warning=(different?'产品条件、配方、路线或计划不同。':'')+'差值为 B − A，缺陷率差用百分点表示，仅供对照。';
    return {warning,rows:fields.map(([label,key])=>{
      const x=a[key],y=b[key],n=y-x;
      return [label,x??'—',y??'—',[x,y,n].every(Number.isFinite)?(n>0?'+':'')+Number(n.toPrecision(6)):'—'];
    })};
  }
  function table(host,cols,rows){
    const t=add(host,'table',null,'studio-table');
    for(const [i,row] of [cols,...rows].entries()){
      const tr=add(t,'tr');for(const x of row)add(tr,i?'td':'th',x);
    }
  }
  function compare(doc,archive,trial,refresh,chosen){
    const d=dialog('缺陷对比'),items=doc.photos,old=chosen||doc.photoPair;
    const choices=items.map((p,i)=>[p.id,(i+1)+' · '+p.type+' · '+(w.BatchBook.photoLabel(doc,p)||p.location||stamp(p.time))]);
    const row=pair(d),a=pick(row,'A 基准',choices),b=pick(row,'B 对照',choices);
    const focus=trial&&items.find(x=>x.trial===trial);
    const saved=old&&(!focus||items.some(p=>p.trial===trial&&[old.a,old.b].includes(p.id)));
    a.value=saved?old.a:focus?.id||items[1].id;
    b.value=old&&a.value===old.a?old.b:items.find(p=>p.id!==a.value).id;
    const tools=bar(d),area=add(d,'div');
    const title=input(d,'对比名称','input',48);title.value=old?.title||'';title.readOnly=archive;
    const note=input(d,'对比结论（可保存多组）','textarea',240);note.readOnly=archive;
    const drafts=new Map(old?[[old.a+old.b,old.note]]:[]);
    if(w.FieldSession.stale(doc,old))info(d,'原结论为历史参考，来源已变更。请核对证据后重新保存。');
    const draftKey='coating.pair.1643.'+doc.meta.id+'.'+(trial||'all')+'.'+(chosen?.id||'new');
    const basis=JSON.stringify([old?.id,old?.time,items.map(p=>[p.id,p.version||1])]);
    const status=info(d,'');
    let dirty=false;
    if(!archive)try{
      const prior=JSON.parse(sessionStorage.getItem(draftKey));
      if(prior?.basis===basis&&items.some(p=>p.id===prior.a)&&items.some(p=>p.id===prior.b)){
        a.value=prior.a;b.value=prior.b;title.value=prior.title;
        drafts.set(prior.a+prior.b,prior.note);dirty=true;status.textContent='已恢复本标签页的对比草稿。';
      }else if(prior)status.textContent='来源已更新，未自动带入旧草稿。';
    }catch{}
    function remember(){
      if(archive)return;
      dirty=true;
      try{
        sessionStorage.setItem(draftKey,JSON.stringify({basis,a:a.value,b:b.value,title:title.value,note:note.value}));
        status.textContent='本标签页已暂存，保存对比后写入工程。';
      }catch{status.textContent='暂存失败，请及时保存。';}
    }
    function forget(){dirty=false;try{sessionStorage.removeItem(draftKey);}catch{}}
    const leave=()=>!dirty||confirm('对比尚未保存到工程，退出后仅在本标签页尝试恢复。确认退出？');
    d.addEventListener('cancel',e=>{if(!leave())e.preventDefault();});
    d.querySelector('header button').onclick=()=>{if(leave())d.close();};
    note.oninput=title.oninput=remember;
    let key;
    function draw(){
      if(key)drafts.set(key,note.value);
      key=a.value+b.value;note.value=drafts.get(key)||'';area.replaceChildren();
      const pictures=[a.value,b.value].map(id=>items.find(p=>p.id===id));
      if(old&&key===old.a+old.b)info(area,'已保存的对比 · 照片标注及实测值按当前工程显示，请复核结论。');
      if(a.value===b.value){info(area,'请选择两张不同的照片。');return;}
      const grid=pair(area);
      for(const [i,p] of pictures.entries()){
        const cell=add(grid,'div'),img=add(cell,'img',null,'compare-photo');
        show(img,p);button(bar(cell),(i?'B':'A')+' 放大',()=>view(p));
        info(cell,[p.type,w.BatchBook.photoLabel(doc,p),p.location,stamp(p.time),p.note].filter(Boolean).join(' · '));
      }
      const diff=difference(doc,pictures);info(area,diff.warning);
      if(diff.rows)table(area,['工艺参数','A','B','差值'],diff.rows);
    }
    a.onchange=b.onchange=()=>{draw();remember();};
    button(tools,'交换 A / B',()=>{[a.value,b.value]=[b.value,a.value];draw();remember();});
    if(!archive){
      const actions=bar(d);
      function store(revise){
        if(a.value===b.value)return alert('请选择两张不同的照片。');
        if(revise&&!confirm('确认已核对当前证据并更新这组对比？'))return;
        const current={id:revise&&old?.id||M.id(),time:M.now(),title:title.value.trim(),a:a.value,b:b.value,note:note.value.trim()};
        try{save(doc,'photoPair',{previous:revise?old:null,current});forget();d.close();refresh();}
        catch(e){alert(e.message);}
      }
      button(actions,'保存对比',()=>store(false),true);
      button(actions,'放弃对比草稿',()=>{if(confirm('放弃本次未保存的对比？')){forget();d.close();}});
      if(old)button(actions,'更新此组',()=>store(true));
      if(old)info(d,'保存对比会新建一组。更新此组会替换所选记录。');
    }
    draw();d.showModal();
  }

  async function labelImage(host,item){
    host.replaceChildren();
    const z=await decoder();
    const m=new z.QRCodeWriter().encode(item.code,z.BarcodeFormat.QR_CODE,1,1,new Map());
    const cv=add(host,'canvas',null,'label-print');
    cv.width=1000;cv.height=480;
    const c=cv.getContext('2d'),n=m.getWidth(),s=Math.floor(464/n),o=(480-n*s)/2;
    c.fillStyle='#fff';c.fillRect(0,0,1000,480);
    c.fillStyle='#000';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m.get(x,y))c.fillRect(Math.floor(o)+s*x,Math.floor(o)+s*y,s,s);
    c.fillStyle='#155ea4';c.font='bold 34px sans-serif';c.fillText(item.kind,490,70,480);
    c.fillStyle='#152f47';
    for(const [i,t] of [item.alias||item.name,item.alias?item.name:'',item.lot&&'批号 '+item.lot,item.code].entries()){
      c.font=i?'34px sans-serif':'bold 48px sans-serif';c.fillText(t||'',490,166+i*82,480);
    }
    const link=add(host,'a','下载标签 PNG','field-link');
    link.href=cv.toDataURL();link.download='材料标签-'+item.code+'.png';
  }
  function label(r,old,refresh){
    const doc=project();if(!doc)return;
    const d=dialog(old?'编辑标签':'自定义标签');
    add(d,'strong',r.kind+' · '+r.name);
    const code=input(d,'物料码（3–64 位字母、数字、点、短横线或下划线）');
    code.value=old?.code||'CT-'+M.id().slice(0,8).toUpperCase();code.readOnly=!!old;
    const row=pair(d),alias=input(row,'自定义简称','input',48),lot=input(row,'批号','input',48);
    alias.value=old?.alias||'';lot.value=old?.lot||'';
    info(d,'二维码仅含物料码，需在同一工程中查询。图片印有名称、简称及批号，请妥善保管。');
    const controls=bar(d),message=info(d,''),preview=add(d,'div');
    message.setAttribute('role','status');
    let saved=old;
    async function display(item){
      const host=add(preview,'div');
      try{await labelImage(host,item);}catch{message.textContent='标签已保存，二维码暂时不可用，可手动查询物料码。';}
    }
    for(const field of [code,alias,lot])field.oninput=()=>{preview.replaceChildren();message.textContent='修改后请重新保存。';};
    button(controls,'保存标签',()=>{
      try{
        const key=code.value.trim(),items=doc.materialCodes||[];
        if(!/^[A-Za-z0-9._-]{3,64}$/.test(key)||!/[a-z0-9]/i.test(key)||parse(key)!==key)throw Error('请使用可识别的单一物料码，避免包含 CAS。');
        if(!saved&&(/^\d{2,7}-\d\d-\d$/.test(key)||lib.find(key).length))throw Error('与公开库查询词重合，请更换编码。');
        if(!saved&&items.some(x=>x.code.toLowerCase()===key.toLowerCase()))throw Error('工程中已有该物料码，请从工程标签编辑。');
        const item={code:key,name:r.name,kind:r.kind,alias:alias.value.trim(),lot:lot.value.trim()};
        if(!saved&&items.length>=200)throw Error('已达工程上限 200 个编码。');
        save(doc,'materialCodes',[item,...items.filter(x=>x.code!==key)]);
        code.value=key;code.readOnly=true;saved=item;
        message.textContent='已保存到 '+doc.meta.name+'，可扫码或按简称查询。';
        preview.replaceChildren();display(item);refresh?.(key);
      }catch(e){message.textContent=e.message;}
    },true);
    d.showModal();if(saved)display(saved);
  }
  function labels(){
    const doc=project();if(!doc)return;
    const d=dialog('工程标签'),q=input(d,'查简称、材料、批号或物料码'),list=add(d,'div',null,'scan-results');
    function draw(){
      list.replaceChildren();
      for(const c of doc.materialCodes||[]){
        const desc=[c.alias,c.name,c.code,c.lot].filter(Boolean).join(' · ');
        if(!desc.toLowerCase().includes(q.value.trim().toLowerCase()))continue;
        const card=add(list,'article');add(card,'strong',desc);
        const tools=bar(card);button(tools,'编辑标签',()=>label(c,c,draw));
        button(tools,'追溯用料',()=>{d.close();w.BatchBook.open(null,c);});
        button(tools,'查物性与计算',()=>{d.close();w.FieldLookup.material(c.name);},true);
        button(tools,'解除关联',()=>{
          if(confirm('解除后已打印的标签在本工程中将失效，确认解除？')){
            try{save(doc,'materialCodes',doc.materialCodes.filter(x=>x.code!==c.code));draw();}catch(e){alert(e.message);}
          }
        });
      }
      if(!list.children.length)info(list,'没有匹配标签。可在材料卡片点「自定义标签」创建。');
    }
    q.oninput=draw;draw();d.showModal();
  }
  function templates(applied){
    const doc=project();if(!doc)return;
    const d=dialog('现场试验模板'),exp=k=>document.getElementById('exp'+k);
    const keys=['Speed','Flow','Width','Wet'],list=()=>doc.fieldTemplates||[];
    const scope=()=>{
      const g=w.ProcessLink.shared();
      return {formula:String(g.formulaId??''),recipe:g.recipeKey||'',task:exp('Task').value,context:w.Desk.getContext()};
    };
    const values=()=>Object.fromEntries(keys.map(k=>[k,exp(k).valueAsNumber]));
    info(d,doc.meta.name+' · 仅保存四项工况，批次和实测结果需每次重新录入。先带入全局工况或手动填写。');
    if((w.TrialStudio.example()||w.TrialStudio.field().demo)&&!w.TrialStudio.capture().plan){
      info(d,'当前输入含示例，保存后仍为示例。退出时将清空所有试验输入，请另行填写实测值。');
      button(bar(d),'退出示例并清空输入',()=>{
        if(!confirm('清空当前试验草稿并退出示例？全局工况需单独核对。'))return;
        w.TrialStudio.restore(null);w.FieldSession.changed();d.close();applied(null);
      });
    }
    const name=input(d,'模板名称','input',40),actions=bar(d),msg=info(d,''),body=add(d,'div');
    msg.setAttribute('role','status');
    function draw(selected){
      body.replaceChildren();
      if(!list().length){info(body,'尚未保存模板。');return;}
      const select=pick(body,'工程模板',list().map(t=>[t.name,t.name+(t.demo?' · 示例':'')]));
      if(selected)select.value=selected;
      const details=add(body,'div');
      function preview(){
        const t=list()[select.selectedIndex],s=scope(),now=values();
        details.replaceChildren();
        info(details,[stamp(t.time),t.formula?'F'+t.formula:'未绑定配方版本',t.task?'指定计划':'独立试验',t.demo?'示例':''].filter(Boolean).join(' · '));
        table(details,['工艺参数','当前','模板'],keys.map((k,i)=>[fields[i][0],Number.isFinite(now[k])?now[k]:'—',t.values[k]]));
        const wrong=!w.CoatingRoute.sameContext(s.context,t.context)||s.recipe!==t.recipe||s.formula!==t.formula||s.task!==t.task;
        if(wrong)info(details,'产品条件、配方版本或试验计划不一致，请先切回对应条件。');
        const tools=bar(details);
        button(tools,'套用模板',()=>{
          try{
            if(wrong||P.data()!==doc)throw Error('请核对工程条件。');
            if(!w.TrialStudio.prefill(t.values,t.demo,true,'模板 · '+t.name))return;
            d.close();applied(t);
          }catch(e){alert(e.message);}
        },true).disabled=wrong;
        button(tools,'删除模板',()=>{
          if(!confirm('删除模板「'+t.name+'」？已保存的试验不受影响。'))return;
          try{save(doc,'fieldTemplates',list().filter(x=>x!==t));draw();msg.textContent='已删除模板。';}
          catch(e){msg.textContent=e.message;}
        });
      }
      select.onchange=preview;preview();
    }
    button(actions,'保存当前工况',()=>{
      try{
        const draft=w.TrialStudio.capture(),demo=!!(draft.exampleInput||draft.field.demo||w.ProcessLink.shared().trialDemo);
        const t={...scope(),name:name.value.trim(),time:M.now(),values:values(),demo};
        if(!t.name)throw Error('请填写模板名称。');
        if(!keys.every(k=>Number.isFinite(t.values[k])&&t.values[k]>0))throw Error('请先填写四项大于零的工况参数。');
        if(draft.plan)throw Error('请先解除路线关联，避免把估算路线保存为独立模板。');
        if(demo&&t.task)throw Error('示例不能用于正式计划。');
        const rest=list().filter(x=>x.name!==t.name);
        if(rest.length>=40)throw Error('最多保存 40 个模板。');
        if(rest.length!==list().length&&!confirm('替换同名模板？'))return;
        save(doc,'fieldTemplates',[t,...rest]);draw(t.name);msg.textContent='已保存模板。';name.value='';
      }catch(e){msg.textContent=e.message;}
    },true);
    draw();d.showModal();
  }
  return {show,view,render,annotate,compare,difference,label,labels,templates};
})();
