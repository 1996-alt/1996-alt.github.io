// 现场工具共享工程和工况。扫码内容、照片不提交到站点。
window.FieldTools=(()=>{
  'use strict';
  const w=window,P=w.Projects,M=w.ProjectModel,lib=w.MaterialLibrary,$=id=>document.getElementById(id);
  function add(parent,tag,text,cls){
    const e=document.createElement(tag);
    if(text!=null)e.textContent=text;
    if(cls)e.className=cls;
    parent.append(e);return e;
  }
  const info=(p,t)=>add(p,'p',t,'field-note');
  const bar=p=>add(p,'div',null,'field-actions');
  function button(p,t,fn,main=false){
    const b=add(p,'button',t,main?'field-main':'');b.type='button';b.onclick=fn;return b;
  }
  function dialog(title){
    const d=add(document.body,'dialog',null,'pl-dialog field-dialog');
    d.setAttribute('aria-label',title);
    const head=add(d,'header');add(head,'h2',title);button(head,'关闭',()=>d.close());
    d.addEventListener('close',()=>d.remove());
    return d;
  }
  function input(p,label,tag='input',max=64){
    const el=add(add(p,'label',label),tag);
    if(tag!=='select'){el.maxLength=max;el.autocomplete='off';}
    return el;
  }
  function file(p,capture){
    const i=add(p,'input');i.type='file';i.hidden=true;i.accept='image/*';
    if(capture)i.setAttribute('capture','environment');
    return i;
  }
  function save(doc,key,items){
    if(P.changing()||doc!==P.data()||!P.live()||M.locked(doc.meta))throw Error('当前工程已变更，请重新打开。');
    const head=doc.photoPair,tail=doc.photoHistory;
    if(key==='photos'){
      const keep=M.pairs(doc).filter(p=>[p.a,p.b].every(id=>items.some(x=>x.id===id)))
        .map(p=>items.some(x=>[p.a,p.b].includes(x.id)&&!doc.photos.includes(x))?{...p,stale:true}:p);
      doc.photoPair=keep[0]||null;doc.photoHistory=keep.slice(1);
    }
    if(key==='photoPair'){
      const groups=M.pairs(doc).filter(x=>x!==items.previous);
      if(groups.length>=30)throw Error('最多保留 30 组，请先整理旧对比。');
      doc.photoHistory=groups;
      items=items.current;
    }
    try{M.checkField({...doc,[key]:items});P.savePart(key,items);}
    catch(e){doc.photoPair=head;doc.photoHistory=tail;throw e;}
  }
  function canvas(source,max){
    const width=source.videoWidth||source.naturalWidth||source.width,height=source.videoHeight||source.naturalHeight||source.height;
    if(!width||!height)throw Error('无法读取图像。');
    const c=document.createElement('canvas'),scale=Math.min(1,max/Math.max(width,height));
    c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0,c.width,c.height);
    return c;
  }
  async function fromFile(f,max){
    if(f.size>20*1024*1024)throw Error('请选择 20 MB 以内的图片。');
    if(!/^image\/(jpeg|jpg|webp|png|heic|heif|avif|bmp)$/i.test(f.type))throw Error('请使用手机可读取的照片或 PNG、JPEG 图片。');
    const image=new Image(),url=URL.createObjectURL(f);
    try{image.src=url;await image.decode();return canvas(image,max);}
    catch{throw Error('图片无法读取，请尝试 JPEG 或 PNG。');}
    finally{URL.revokeObjectURL(url);}
  }
  const types=w.DEFECTS.cats.flatMap(c=>c.subs.map(t=>({id:c.id,label:t.n})));
  function photos(trial='',archive=null,refresh){
    const doc=archive||P.data(),d=dialog(archive?'归档照片':'缺陷照片');
    if(!doc){
      info(d,'请先新建或打开工程，照片将随工程保存。');
      button(bar(d),'工程项目',()=>{d.close();w.AnalysisDesk.open('projects');},true);
      d.showModal();return;
    }
    const list=()=>doc.photos||[];
    const revision=doc.meta.rev;
    if(refresh)d.addEventListener('close',refresh);
    const state=archive?null:w.StoragePanel.showAttachmentState(d,doc);
    const capacity=add(d,'div',null,'photo-capacity');
    const stamp=add(capacity,'div'),space=add(capacity,'div');
    let free=null,checking=!archive,spaceTicket=0,spaceFrame=0,capture,choose;
    const room=()=>1800000-[...list(),...doc.retainedPhotos||[]].reduce((n,p)=>
      n+(p.jpeg.startsWith('att:')?p.bytes||0:p.jpeg.length),0);
    function limit(size=0){
      if(list().length>=24)return '已达 24 张，请先导出并整理。';
      if(room()<=0||size>room())return '工程编码容量不足，请先备份并整理照片。整改留存图仍计入容量。';
      if(free!==null&&(free<=0||size>free))return '设备可用空间不足，请先备份并释放空间。';
      return '';
    }
    function paintCapacity(){
      const remaining=room(),slots=Math.max(0,24-list().length),reason=limit();
      stamp.textContent=doc.meta.name+' · 相册剩余 '+slots+' / 24 张 · 编码剩余 '+Math.max(0,remaining).toLocaleString('zh-CN')+
        ' / 1,800,000 字符（含整改留存 '+(doc.retainedPhotos?.length||0)+' 张）';
      stamp.classList.toggle('db-warning',remaining<=360000||slots<=2);
      if(capture){
        capture.disabled=choose.disabled=checking||!!reason;
        warning.textContent=reason;
        warning.hidden=!reason;
      }
    }
    async function checkSpace(){
      const ticket=++spaceTicket;
      let q,timer;
      try{
        q=await Promise.race([w.CoatingNativeBridge?.quota(),new Promise(resolve=>{timer=setTimeout(resolve,1800);})]);
      }catch{}finally{clearTimeout(timer);}
      if(!d.isConnected||ticket!==spaceTicket)return;
      checking=false;
      free=q?.quota>0&&Number.isFinite(q.free)?Math.max(0,q.free):null;
      const units=free>=1024**3?3:free>=1024**2?2:free>=1024?1:0;
      space.textContent=free===null?'设备可用空间未知，请留意保存状态':
        '设备可用约 '+Number((free/1024**units).toFixed(2))+' '+['B','KiB','MiB','GiB'][units]+(q.source==='native'?' · 原生存储':' · 浏览器站点估算');
      space.classList.toggle('db-warning',free!==null&&free<1024**2);
      paintCapacity();
    }
    const warning=add(capacity,'div','','db-warning');warning.hidden=true;
    if(!archive){
      space.textContent='正在估算设备可用空间…';
      w.WorkspaceUI.bindRecovery(add(capacity,'div'),doc.meta.id);
      checkSpace();
      const updateSpace=()=>{
        if(!spaceFrame)spaceFrame=requestAnimationFrame(()=>{spaceFrame=0;checkSpace();});
      };
      w.addEventListener('coating:backup-changed',updateSpace);
      d.addEventListener('close',()=>{
        w.removeEventListener('coating:backup-changed',updateSpace);
        cancelAnimationFrame(spaceFrame);
      });
    }
    const gallery=add(d,'div',null,'photo-grid');
    const trialById=new Map(doc.trials.map(t=>[t.uid,t]));
    const trialLabel=p=>{
      const t=trialById.get(p.trial);
      return !p.trial?'工程记录':(w.BatchBook.photoLabel(doc,p,t)||'批次')+(t?(t.example?' · 示例':'')+(t.formulaId?' · F'+t.formulaId:''):' · 试验已移除');
    };
    const filter=input(d,'筛选照片','select');
    add(filter,'option','全部照片').value='';
    for(const t of doc.trials.slice().reverse().filter(x=>x.uid))add(filter,'option',w.BatchBook.photoLabel(doc,{trial:t.uid},t)+' · '+new Date(t.time).toLocaleString('zh-CN')+(t.example?' · 示例':'')).value=t.uid;
    filter.value=trial;
    if(!archive){
      const tools=bar(d);
      const camera=file(d,true),album=file(d,false);
      let selectedTrial;
      let pickerBusy=false;
      async function choosePhoto(picker){
        if(pickerBusy)return;
        paintCapacity();
        if(limit()||!checkpoint(doc))return;
        if(jpeg&&!confirm('当前预览尚未保存，要重新选择吗？'))return;
        selectedTrial=filter.value;
        const api=w.CoatingNativeBridge;
        if(!api?.diagnostics().capabilities.pickImage){picker.click();return;}
        const n=++seq;
        pickerBusy=true;
        try{
          const result=await api.pickImage({source:picker===camera?'camera':'gallery'});
          if(!result||!d.open||n!==seq||doc!==P.data())return;
          const data=result.data;
          if(typeof data!=='string'||data.length>28*1024*1024)throw Error();
          const encoded=data.replace(/^data:image\/[a-z]+;base64,/i,'');
          const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
          await loadImage(new Blob([bytes],{type:result.mime||'image/jpeg'}));
        }catch{
          if(d.open&&n===seq&&w.AccessGate?.unlocked!==false&&confirm('系统选图未完成，改用浏览器选择图片？'))picker.click();
        }finally{pickerBusy=false;}
      }
      capture=button(tools,'拍摄缺陷',()=>choosePhoto(camera),true);
      choose=button(tools,'选择照片',()=>choosePhoto(album));
      const form=add(d,'div',null,'photo-editor');form.hidden=true;
      const preview=add(form,'img');preview.alt='待保存照片';
      const fields=add(form,'div',null,'field-pair');
      const cat=input(fields,'缺陷类型','select');
      add(cat,'option','请选择').value='';
      for(const t of types)add(cat,'option',t.label).value=t.label;
      add(cat,'option','其他 / 待确认').value='待确认';
      const loc=input(fields,'发生位置');loc.placeholder='如操作侧，距边 30 mm';
      const batch=input(form,'关联试验','select');
      add(batch,'option','仅关联当前工程').value='';
      for(const option of [...filter.options].slice(1))batch.append(option.cloneNode(true));
      const note=input(form,'现场说明','textarea',240);
      const actions=bar(form);
      const message=info(d,'将压缩并移除原图元数据。每工程最多 24 张，编码后合计不超过 1.8 MB。照片随工程备份和迁移，请避开敏感信息。');
      message.setAttribute('role','status');
      let jpeg='',seq=0;
      const guard=()=>!jpeg||confirm('所选照片还未保存，确定放弃吗？');
      d.addEventListener('cancel',e=>{if(!guard())e.preventDefault();});
      d.querySelector('header button').onclick=()=>{if(guard())d.close();};
      const editing=on=>{state.dataset.editing=on?'1':'';w.StoragePanel.showAttachmentState(d,doc);};
      const reset=()=>{editing(false);seq++;jpeg='';preview.removeAttribute('src');form.hidden=true;note.value=loc.value=cat.value='';};
      camera.onchange=album.onchange=e=>{
        const f=e.target.files[0];e.target.value='';if(f)loadImage(f);
      };
      async function loadImage(f){
        const n=++seq,origin=selectedTrial??filter.value;selectedTrial=undefined;
        try{
          if(limit())throw Error(limit());
          const c=await fromFile(f,1280);
          if(n!==seq||!d.open)return;
          let data='';
          for(const [size,q] of [[1280,.8],[1024,.7],[800,.65],[640,.55]]){
            data=canvas(c,size).toDataURL('image/jpeg',q);
            if(data.length<=230000&&!limit(data.length))break;
          }
          if(data.length>230000)throw Error('压缩后文件仍过大，请换一张照片。');
          if(limit(data.length))throw Error(limit(data.length));
          jpeg=data;preview.src=data;form.hidden=false;editing(true);
          if(P.data()!==doc||origin&&!doc.trials.some(t=>t.uid===origin)){
            reset();message.textContent='来源试次已变更，未关联照片。请重新选择。';return;
          }
          batch.value=origin;message.textContent='预览约 '+Math.ceil(data.length/1024)+' KB。确认缺陷类型和关联批次后保存。';
        }catch(e){message.textContent=e.message;}
      }
      button(actions,'保存照片',()=>{
        try{
          if(!jpeg||!cat.value)throw Error('请先选照片并指定缺陷类型。');
          const linked=batch.value&&doc.trials.find(t=>t.uid===batch.value);
          if(batch.value&&!linked)throw Error('该试验已移除，请重新选择。');
          const item={id:M.id(),time:M.now(),jpeg,type:cat.value,trial:linked?.uid||'',batch:linked?linked.batch.slice(0,120):'',note:note.value.trim(),location:loc.value.trim()};
          if(limit(jpeg.length))throw Error(limit(jpeg.length));
          save(doc,'photos',[item,...list()]);filter.value=item.trial;
          reset();draw();message.textContent='已关联'+trialLabel(item)+'。保存进度见上方工作副本附件状态。';
        }catch(e){message.textContent=e.message;}
      },true);
      button(actions,'取消选择',()=>{reset();message.textContent='未保存本次选择。';});
      d.addEventListener('close',()=>{if(document.body.dataset.view==='projects')w.AnalysisDesk.render('projects');
        else if(doc===P.data()&&doc.meta.rev!==revision&&document.body.dataset.view==='trace')w.AnalysisDesk.render('trace');});
    }
    const compare=button(bar(d),'缺陷对比',()=>w.FieldStudio.compare(doc,!!archive,filter.value,draw));
    const pairState=info(d,''),history=add(d,'div');
    d.append(gallery);
    // 仅当缩略图靠近对话框可视区域时才读取附件。
    const waiting=new WeakMap();
    const reveal=async img=>{
      const photo=waiting.get(img);waiting.delete(img);
      if(!img.isConnected||!photo)return;
      try{
        const src=await w.AttachmentStore?.thumb(photo);
        if(!img.isConnected)return;
        if(src?.startsWith('data:image/'))img.src=src;
        else w.FieldStudio.show(img,photo);
      }catch{if(img.isConnected)w.FieldStudio.show(img,photo);}
    };
    const observer=w.IntersectionObserver&&new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        observer.unobserve(target);reveal(target);
      }
    },{root:d,rootMargin:'200px'});
    d.addEventListener('close',()=>observer?.disconnect());

    function draw(){
      if(state)w.StoragePanel.showAttachmentState(d,doc);
      pairState.hidden=!doc.photoPair;
      pairState.textContent='已保存 '+M.pairs(doc).length+' 组对比。复核有效的组可选入工程 PDF。';
      w.BatchBook.comparisons(history,doc,!!archive,draw);
      compare.disabled=list().length<2;
      compare.textContent=compare.disabled?'缺陷对比（需两张）':'缺陷对比';
      if(doc.retainedPhotos?.length){
        info(history,'整改留存 '+doc.retainedPhotos.length+' 张 · 不在当前相册，仍随工程备份并计入容量。');
        for(const p of doc.retainedPhotos)button(bar(history),'留存图 · '+trialLabel(p)+' · '+p.type,()=>w.FieldStudio.view(p));
      }
      observer?.disconnect();gallery.replaceChildren();
      paintCapacity();
      const visible=list().filter(x=>!filter.value||x.trial===filter.value);
      let rendered=0;
      function append(){
        const end=Math.min(visible.length,Math.max(12,Number(gallery.dataset.page)||12));
        for(;rendered<end;rendered++)cardFor(visible[rendered]);
        if(rendered<visible.length){
          const tools=bar(gallery);
          button(tools,'加载更多照片',()=>{tools.remove();gallery.dataset.page=String(rendered+12);append();});
        }
      }
      function cardFor(photo){
        const card=add(gallery,'article');
        const img=add(card,'img');img.loading='lazy';img.decoding='async';img.alt=photo.type;
        waiting.set(img,photo);
        if(observer)observer.observe(img);else reveal(img);
        add(card,'strong',[photo.type,photo.location].filter(Boolean).join(' · '));
        info(card,trialLabel(photo)+' · '+new Date(photo.time).toLocaleString('zh-CN'));
        if(photo.note)add(card,'p',photo.note);
        const tools=bar(card);
        button(tools,'查看大图',()=>w.FieldStudio.view(photo));
        if(photo.versions?.length){
          const versions=add(card,'details');
          add(versions,'summary','标注版本 · V'+photo.version);
          photo.versions.forEach((v,i)=>button(bar(versions),'查看 V'+(i+1)+' · '+new Date(v.edited).toLocaleString('zh-CN'),()=>w.FieldStudio.view(M.picture(doc,photo.id,i+1))));
        }
        if(archive)return;
        button(tools,'标注',()=>w.FieldStudio.annotate(doc,photo,draw),true);
        const type=types.find(t=>t.label===photo.type);
        if(type)button(tools,'查缺陷',()=>{d.close();w.FieldLookup.defect(type.id,type.label);});
        button(tools,'移除照片',()=>{
          const refs=(doc.state.batches||[]).flatMap(b=>b.issues.flatMap(i=>i.log.filter(e=>e.photos?.includes(photo.id)).map(()=>b.id.slice(0,6)+' #'+i.i)));
          const groups=M.pairs(doc).filter(g=>[g.a,g.b].includes(photo.id));
          if(!confirm(['从当前相册移除照片？',groups.length?'同时移除对比组 '+groups.map(g=>w.BatchBook.pairName(doc,g)).join('、'):'',
            refs.length?'整改引用 '+refs.join('、')+'。原图和标注版本将保留在工程中。':'历史备份及已导出文件不受影响。'].filter(Boolean).join('\n')))return;
          const prior=doc.retainedPhotos;
          if(refs.length)doc.retainedPhotos=[...prior||[],photo];
          try{save(doc,'photos',list().filter(x=>x.id!==photo.id));}
          catch(e){doc.retainedPhotos=prior;alert(e.message);return;}
          draw();
        });
      }
      append();
      if(!gallery.childElementCount)info(gallery,'此范围尚无照片。');
    }
    filter.onchange=()=>{gallery.dataset.page='12';draw();};draw();d.showModal();return d;
  }
  let library;
  function decoder(){
    if(w.ZXing)return Promise.resolve(w.ZXing);
    if(!library)library=new Promise((resolve,reject)=>{
      const script=add(document.head,'script');
      script.onload=()=>resolve(w.ZXing);
      script.onerror=()=>{library=null;reject(Error('扫码组件未就绪，请检查离线包或手动输入。'));};
      script.src='assets/zxing-0.21.3.min.js?v=17150';
    });
    return library;
  }
  function decode(z,c){
    const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.HTMLCanvasElementLuminanceSource(c)));
    try{return new z.MultiFormatReader().decode(bitmap).getText();}catch{return '';}
  }
  function parse(raw){
    const text=raw.trim();
    if(!text||text.length>1024)throw Error('请核对编码长度。');
    const cas=text.match(/(?:^|[^\d])(\d{2,7}-\d\d-\d)(?!\d)/);
    if(cas)return cas[1];
    if(/^[a-z][\w+.-]*:/i.test(text)&&!/^(cas|材料|牌号|grade|code):/i.test(text)){
      throw Error('此码含链接或外部指令，未打开。请使用 CAS、牌号或物料码。');
    }
    const query=text.replace(/^(?:CAS|材料|牌号|grade|code)\s*[:：]\s*/i,'').trim();
    if(!query||query.length>100||!/[a-z0-9\u3400-\u9fff]/i.test(query)||/[\x00-\x1f<>]/.test(query))throw Error('请使用单个 CAS、牌号或物料码。');
    return query;
  }
  function checkpoint(doc=P.data()){
    if(P.changing()||doc!==P.data()||P.failed()||!P.save()){
      alert('请先处理工程保存问题，再继续拍照或扫码。');return false;
    }
    w.FieldSession?.remember();return true;
  }
  function scan(){
    const doc=P.data(),d=dialog('材料扫码查询');
    info(d,'在本机识别二维码、Code 128 和商品条码。仅查本地材料库，不访问码内网址。');
    const controls=bar(d),video=add(d,'video');video.muted=true;video.playsInline=true;video.hidden=true;
    const upload=file(d,false),photo=file(d,true);
    const q=input(d,'CAS / 牌号 / 物料码','input',1024);
    const actions=bar(d),note=info(d,''),results=add(d,'div',null,'scan-results');
    note.setAttribute('role','status');
    let stream,timer,seq=0;
    function stop(){
      clearTimeout(timer);seq++;
      stream?.getTracks().forEach(t=>t.stop());stream=null;
      video.srcObject=null;video.hidden=true;stopBtn.hidden=true;live.disabled=false;
    }
    const live=button(controls,'开启相机',async()=>{
      if(!checkpoint(doc))return;
      stop();const tag=seq;live.disabled=true;stopBtn.hidden=false;
      try{
        const z=await decoder();
        if(tag!==seq||!d.open||w.AccessGate?.unlocked===false)return;
        const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
        if(tag!==seq||!d.open||document.hidden||w.AccessGate?.unlocked===false){s.getTracks().forEach(t=>t.stop());return;}
        stream=s;video.srcObject=s;video.hidden=false;await video.play();
        if(tag!==seq||!d.open)return;
        note.textContent='将完整标签置于画面中央，保持清晰。';
        const tick=()=>{
          if(!d.open||tag!==seq)return;
          if(video.readyState>=2){
            let text;try{text=decode(z,canvas(video,960));}catch{stop();note.textContent='相机画面无法读取，请选择标签图片。';return;}
            if(text){search(text);return;}
          }
          timer=setTimeout(tick,400);
        };
        tick();
      }catch{if(tag===seq){stop();note.textContent='相机不可用或未获授权，请选择标签图片或手动查询。';}}
    },true);
    const stopBtn=button(controls,'停止扫码',stop);stopBtn.hidden=true;
    button(controls,'拍摄标签',()=>{stop();if(checkpoint(doc))photo.click();});
    button(controls,'识别图片',()=>{stop();if(checkpoint(doc))upload.click();});
    photo.onchange=upload.onchange=async e=>{
      const f=e.target.files[0];e.target.value='';if(!f||w.AccessGate?.unlocked===false)return;
      stop();const tag=seq;
      try{
        const [z,c]=await Promise.all([decoder(),fromFile(f,1800)]);
        if(tag!==seq||!d.open||w.AccessGate?.unlocked===false)return;
        const raw=decode(z,c)||decode(z,canvas(c,900));
        if(!raw)throw Error('未读出条码，请对焦重拍或手动输入。');
        search(raw);
      }catch(e){if(tag===seq)note.textContent=e.message;}
    };
    const pause=()=>{
      const active=!!stream||live.disabled;
      stop();
      if(active)note.textContent='扫码已暂停，需要时请重新开启相机。';
    };
    const hide=()=>{if(document.hidden)pause();};
    const unlisten=w.CoatingNativeBridge?.onLifecycle?.(e=>{if(e.type==='lifecycle'&&e.state==='pause')pause();});
    document.addEventListener('coating:locked',pause);
    document.addEventListener('visibilitychange',hide);
    w.addEventListener('pagehide',stop);
    d.onclose=()=>{stop();unlisten?.();document.removeEventListener('coating:locked',pause);document.removeEventListener('visibilitychange',hide);w.removeEventListener('pagehide',stop);};
    const codes=()=>doc?.materialCodes||[];
    const lookup=()=>search(q.value);
    button(actions,'查询材料',lookup,true);
    q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();lookup();}};
    q.oninput=()=>{results.replaceChildren();note.textContent='';};
    if(doc)button(actions,'本工程编码',()=>{
      stop();results.replaceChildren();note.textContent=doc.meta.name+' · '+codes().length+' 个已关联编码';
      for(const c of codes()){
        const a=bar(results);
        button(a,'追溯用料',()=>{d.close();w.BatchBook.open(null,c);});
        button(a,[c.code,c.alias,c.name,c.lot].filter(Boolean).join(' · '),()=>search(c.code));
        button(a,'编辑标签',()=>w.FieldStudio.label(c,c,()=>search(c.code)));
        button(a,'解除关联',()=>{
          if(!confirm('解除本工程的这个编码关联？'))return;
          try{save(doc,'materialCodes',codes().filter(x=>x!==c));a.remove();note.textContent='已解除关联。';}catch(e){note.textContent=e.message;}
        });
      }
    });
    function search(raw){
      stop();results.replaceChildren();
      try{
        if(P.data()!==doc)throw Error('工程已切换，请重新扫码。');
        const code=parse(raw);q.value=code;
        const mapping=codes().find(x=>x.code===code);
        const tagged=codes().filter(x=>x.alias&&x.alias.toLowerCase()===code.toLowerCase());
        const hits=mapping?lib.rows.filter(r=>r.name===mapping.name&&r.kind===mapping.kind):lib.find(code);
        if(!mapping&&tagged.length){
          for(const x of tagged)button(results,[x.alias,x.code,x.lot,x.name].filter(Boolean).join(' · '),()=>search(x.code));
          if(!hits.length){note.textContent='匹配本工程标签，请核对物料码。';return;}
        }
        if(hits.length){
          note.textContent=(mapping?'本工程关联 · ':'')+'找到 '+hits.length+' 项，请核对牌号及来源后再计算。';
          for(const r of hits.slice(0,8)){
            const hit=add(results,'article');add(hit,'strong',r.name);
            info(hit,[r.kind,r.cas,r.mfr].filter(Boolean).join(' · '));
            if(mapping)info(hit,[mapping.alias,mapping.lot&&'批号 '+mapping.lot].filter(Boolean).join(' · '));
            w.MaterialTrace.card(hit,{...r,cas:String(r.cas||''),reference:w.MaterialTrace.snapshot(r)});
            if(doc)button(hit,'追溯用料',()=>{d.close();w.BatchBook.open(null,mapping||r);});
            if(w.FieldSession?.available())button(hit,'加入本次试验',()=>{if(w.FieldSession.attach(r,mapping))d.close();},true);
            if(doc)button(hit,mapping?'编辑标签':'自定义标签',()=>w.FieldStudio.label(r,mapping,c=>search(c)));
            button(hit,'查物性与计算',()=>{d.close();w.FieldLookup.material(r.cas||r.name);},true);
          }
          if(hits.length>8)button(results,'查看全部匹配',()=>{d.close();w.FieldLookup.material(code);});
          return;
        }
        note.textContent=mapping?'原牌号已不在库内，请核实关联。':'库内未找到直接匹配。可输入公开牌号或 CAS 查询。';
        if(mapping||!doc||!/^[A-Za-z0-9._-]{3,64}$/.test(code)||/^\d{2,7}-\d\d-\d$/.test(code))return;
        const field=input(results,'关联本工程的材料（按名称或 CAS 查找）','input',100);
        const list=add(results,'div');
        field.oninput=()=>{
          list.replaceChildren();
          if(!field.value.trim())return;
          for(const r of lib.find(field.value.trim()).slice(0,10)){
            button(list,'关联 '+r.name+' · '+r.kind,()=>{
              if(!confirm('仅在本工程中将 '+code+' 关联到 '+r.name+'？请先核实标签。'))return;
              try{
                save(doc,'materialCodes',[...codes().filter(c=>c.code!==code),{code,name:r.name,kind:r.kind}]);
                search(code);
              }catch(e){note.textContent=e.message;}
            });
          }
        };
      }catch(e){note.textContent=e.message;}
    }
    d.showModal();
  }
  function quick(){
    $('sideNav').querySelector('[data-key=experiment]').click();
    w.FieldSession?.focus();
  }
  const fast=add($('expForm'),'div',null,'field-fast');fast.id='fieldFast';
  $('expForm').querySelector('h3').after(fast);
  const actions=bar(fast),hint=info(fast,'');hint.setAttribute('role','status');
  const fieldKeys=['Speed','Flow','Width','Wet'];
  function fill(last){
    try{
      const g=w.ProcessLink.shared();
      let source='全局工况',data,example;
      if(last){
        const records=w.CoatingRoute.trialRows();
        const rows=w.DecisionModel.trials(records,w.Desk.getContext(),w.CoatingRoute);
        const t=rows.matched.map(x=>records[x.index]).reverse().find(x=>
          (x.formulaId||null)===(g.formulaId||null)&&(x.recipeKey||'')===(g.recipeKey||'')&&
          (x.taskId||'')===($('expTask').value||'')&&!x.run_id);
        if(!t)throw Error('没有同条件、同配方、同计划且未绑定路线的正式试验。');
        data={Speed:t.speed,Flow:t.flow,Width:t.width,Wet:t.wet};source='上批 '+t.batch;
      }else{
        const d=w.ProcessLink.derive(g);data={Speed:d.speed,Flow:d.flow*1000,Width:d.width,Wet:d.film};example=g.trialDemo;
      }
      if(!w.TrialStudio.prefill(data,example,true,source,{same:!last}))return;
      flow();
      hint.textContent=source+'已带入'+(example?'（示例）':'')+'，请核对四项参数并填写本次实测结果。';
      w.FieldSession.focus();
    }catch(e){hint.textContent=e.message;}
  }
  button(actions,'带入全局工况',()=>fill(false),true);
  button(actions,'沿用上批工况',()=>fill(true));
  button(actions,'试验模板',()=>w.FieldStudio.templates(t=>{clear();hint.textContent=t?'已套用 '+t.name+(t.demo?'（示例）':'')+'，请重新录入实测数据。':'已清空试验输入，请核对全局工况是否仍为示例。';$('expBatch').focus();}));
  button(actions,'全局参数',()=>w.ProcessLink.edit());
  button(actions,'供液计算',()=>w.ProcessLink.go('pump'));
  button(actions,'湿膜泵速',()=>w.FieldLookup.openTool('slotwetpump'));
  button(actions,'查材料',()=>$('sideNav').querySelector('[data-key=chem]').click());
  button(actions,'扫码用料',()=>scan());
  const check=info(fast,'');
  function flow(){
    const [s,f,b,h]=fieldKeys.map(k=>$('exp'+k).valueAsNumber);
    const target=b*s*h/1000;
    check.textContent=target>0&&Number.isFinite(target)?'单面连续理论供液 '+Number(target.toPrecision(6))+' mL/min'+
      (f>0?' · 输入偏差 '+((f/target-1)*100).toFixed(1)+'%':''):'按线速、有效宽度和湿厚核对理论供液量。';
  }
  $('expForm').addEventListener('input',flow);
  const next=bar($('expForm'));next.hidden=true;
  function clear(){next.replaceChildren();next.hidden=true;hint.textContent='';flow();}
  document.addEventListener('desk-context',clear);
  $('expTask').addEventListener('change',()=>queueMicrotask(clear));
  document.addEventListener('global-updated',clear);
  $('expEntry').addEventListener('click',flow);
  for(const id of ['expClear','expRefill','expUnlink'])$(id).addEventListener('click',clear);
  function saved(trial){
    clear();next.hidden=false;
    if(P.live()&&!trial.example)button(next,'同批复测',()=>w.BatchBook.repeat(trial));
    if(P.live())button(next,'为本批拍照',()=>photos(trial.uid),true);
    button(next,'连续录入',()=>{$('expBatch').focus();$('fieldFast').scrollIntoView({block:'start'});});
    button(next,'试验评价',()=>w.AnalysisDesk.open('evaluate'));
  }
  const chem=bar($('scanEntry'));button(chem,'扫码查料',()=>scan(),true);
  button(chem,'工程标签',()=>w.FieldStudio.labels());
  const defects=bar($('photoEntry'));button(defects,'拍照记录',()=>photos(),true);
  button(defects,'现场快录',quick);
  const top=bar($('view-experiment').querySelector('.exp-head'));
  button(top,'批次管理',()=>w.BatchBook.open());
  button(top,'缺陷照片',()=>photos());button(top,'扫码查料',()=>scan());
  function dashboard(){
    const host=$('view-dashboard'),hero=host.querySelector('.eng-hero');
    if(!hero||$('fieldHome'))return;
    const tools=bar(host);tools.id='fieldHome';hero.before(tools);
    button(tools,'现场快录',quick,true);button(tools,'缺陷照片',()=>photos());button(tools,'扫码查料',()=>scan());
    button(tools,'批次管理',()=>w.BatchBook.open());
    button(tools,'工程 PDF',()=>{w.AnalysisDesk.open('analysis');w.FieldPDF.open();});
  }
  new MutationObserver(dashboard).observe($('view-dashboard'),{childList:true});
  dashboard();clear();
  return {checkpoint,flow,clear,photos,scan,quick,saved,dialog,button,add,info,bar,save,input,decoder,parse};
})();
