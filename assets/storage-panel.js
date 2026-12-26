window.StoragePanel=(()=>{
  'use strict';
  const w=window,S=w.ProjectStore,M=w.ProjectModel,$=id=>document.getElementById(id);
  let panel,notice,contents,filter='',generation=0,working=false,focus='',selected=new Set(),launch=false;
  const add=(p,tag,text,style)=>{
    const e=document.createElement(tag);
    if(text!=null)e.textContent=text;
    if(style)e.className=style;
    p.append(e);return e;
  };
  const row=p=>add(p,'div',null,'db-actions');
  const date=x=>new Date(x).toLocaleString('zh-CN',{hour12:false});
  function size(n){
    if(!Number.isFinite(n))return '未知';
    const i=n>=1024**3?3:n>=1024**2?2:n>=1024?1:0;
    return +(n/1024**i).toFixed(2)+' '+['B','KB','MB','GB'][i];
  }
  // 状态条仅绑定工程编号，不把照片写入 DOM。
  function paintAttachmentState(el){
    const doc=w.Projects?.data(),id=doc?.meta?.id;
    el.hidden=!id||id!==el.dataset.attachmentProject;
    if(el.hidden)return;
    const s=w.AttachmentStore?.status?.(id);
    const n=(doc.photos?.length||0)+(doc.retainedPhotos?.length||0);
    const warning=!!(s?.error||w.Projects.failed());
    const msg=warning?'未完成保存，请保留本页并导出备份':el.dataset.editing?'预览中，取消不会改动主工程':
      s?.pending?'正在写入…':s?.staged?'待合并至主工程':s?.isolated?'独立存储 · 已合并':n?'待核对独立存储状态':'与主工程分开保存';
    const label='工作副本附件 · '+n+' 张 · '+msg;
    if(el.textContent!==label)el.textContent=label;
    el.classList.toggle('db-warning',warning);
    el.title=s?.error||'含整改留存照片。保存完成后合并至主工程，工作副本与主工程各自保留独立附件。';
  }
  function showAttachmentState(host,doc){
    let el=host.querySelector(':scope > .attachment-state');
    if(!el){el=add(host,'div',null,'attachment-state');el.setAttribute('aria-live','polite');}
    el.dataset.attachmentProject=doc?.meta?.id||'';
    paintAttachmentState(el);return el;
  }
  w.addEventListener('attachment-changed',e=>{
    for(const el of document.querySelectorAll('.attachment-state')){
      if(!e.detail?.id||el.dataset.attachmentProject===e.detail.id)paintAttachmentState(el);
    }
  });
  function button(p,text,fn,style){
    const b=add(p,'button',text,style);b.type='button';
    b.onclick=async()=>{
      if(working)return;
      working=true;b.disabled=true;
      try{await fn();}
      catch(e){say(S.message(e),true,true);}
      finally{working=false;b.disabled=false;}
    };
    return b;
  }
  function say(text,bad=false,scroll=false){
    notice.textContent=text;notice.classList.toggle('db-warning',bad);
    if(scroll)notice.scrollIntoView({block:'center'});
  }
  const isAdmin=()=>document.body.dataset.view==='admin';
  function open(id=''){
    focus=id;filter='';selected.clear();launch=true;
    if(isAdmin())refresh();
    else $('sideNav').querySelector('[data-key=admin]').click();
  }
  async function pin(id){
    const saved=id===w.Projects.scope()?await w.Projects.ensureSaved({verifyFiles:true}):null;
    const raw=w.AttachmentStore?await w.AttachmentStore.hydrate(id):localStorage.getItem(M.prefix+id);
    if(saved)w.Projects.verifySaved(saved);
    if(!await S.sync(raw,id,true))throw Error(S.status()||'保留失败，请核对项目。');
    return JSON.parse(raw).meta.rev;
  }
  function summaryCard(p,k,val,note){
    const box=add(p,'div');add(box,'span',k);add(box,'strong',val);add(box,'small',note);
  }
  function confirmDialog(title,lines,action){
    return new Promise(resolve=>{
      const dlg=add(document.body,'dialog',null,'pl-dialog storage-dialog');
      dlg.setAttribute('aria-label',title);
      add(dlg,'h3',title);
      for(const line of lines)add(dlg,'p',line);
      const actions=row(dlg);
      for(const text of ['取消',action]){
        const b=add(actions,'button',text,text===action?'db-main':'');b.type='button';b.onclick=()=>dlg.close(text);
      }
      const lock=()=>dlg.close('取消');
      document.addEventListener('coating:locked',lock);
      dlg.onclose=()=>{document.removeEventListener('coating:locked',lock);dlg.remove();resolve(dlg.returnValue===action);};dlg.showModal();
    });
  }
  async function importFile(file){
    if(!file||working)return;
    working=true;
    try{
      const raw=await w.ProjectBackup.read(file,true);
      if(raw==null||w.AccessGate?.unlocked===false)return;
      say('将在内存中试恢复，核对工程、照片和关联…');
      const trial=await S.dryRun(raw);
      if(w.AccessGate?.unlocked===false)return;
      const lines=trial.rows.map((copy,i)=>describe(copy.name,trial.checks[i]));
      lines.unshift('只读试恢复通过 · '+trial.projects+' 个工程 · '+trial.rows.length+' 个修订。未写入本机。确认后将创建新工程编号，保留来源版号和关联，不覆盖原件。',
        trial.modern?'已核对工程内容与逐图 SHA-256 摘要。':'旧文件未提供逐图摘要，已在本机计算并核对重建前后内容。');
      if(trial.total>1)lines.unshift('独立分包 '+trial.part+' / '+trial.total+'。仅恢复此包的记录，其他包应逐包导入。');
      if(trial.checks.some(x=>x.gaps))lines.push('存在历史关联缺口，请保留原件，导入后复核。');
      if(!await confirmDialog('确认迁移工程',lines,'导入数据库')){
        say('试恢复结束，未写入任何工程。');return;
      }
      await S.insert(trial.rows);
      focus=trial.rows[0].id;filter='';selected.clear();
      await refresh('已迁移 '+trial.projects+' 项，共 '+trial.rows.length+' 个修订。请选择「放回工作区」继续使用。');
    }catch(e){say('未导入。'+(e instanceof SyntaxError?'文件格式无效。':S.message(e)),true,true);}
    finally{working=false;}
  }
  function describe(name,c){
    return name+' · 第 '+c.rev+' 版'+(c.pin?'（固定）':'')+' · 配方 '+c.versions+' 版 · '+c.lots+' 批 / '+c.trials+
      ' 次 · DOE '+c.points+' 点（关联 '+c.links+'） · 异常 '+c.signals+' 项 · 照片 '+c.hashes.length+
      ' 张（含留存 '+c.retained+'） · 整改图引用 '+c.evidence+' 条 · 关联缺口 '+c.gaps+' 项';
  }
  async function exportSelected(groups,withPinned,capacity){
    if(!selected.size)throw Error('请先勾选要迁移的工程。');
    const rows=[],ids=[...selected];
    const saved=selected.has(w.Projects.scope())?await w.Projects.ensureSaved({verifyFiles:true}):null;
    await S.flush();
    const latest=new Map((await S.all()).map(r=>[r.id,r.rev]));
    for(const id of ids){
      const group=groups.get(id),head=group?.at(-1);
      if(!head)throw Error('请选择已备份的工程。');
      if(latest.get(id)!==head.rev)throw Error('版本已变，请重新核对后再迁移。');
      const r=await S.read(id,head.rev);
      const source=localStorage.getItem(M.prefix+id);
      if(source!=null&&!S.equivalent(await w.AttachmentStore.hydrate(id),r.raw))
        throw Error('工作区有更新，请先刷新并核对最新备份。');
      rows.push(head);
      if(withPinned)rows.push(...group.filter(x=>x.pin&&x.rev!==head.rev).reverse());
    }
    const verify=()=>{
      if(w.AccessGate?.unlocked===false)throw Error('操作已取消。');
      if(saved)w.Projects.verifySaved(saved);
    };
    const plan=await S.transferPlan(rows,capacity),total=plan.parts.length;
    verify();
    const lines=[ids.length+' 个工程，'+rows.length+' 个修订。'+(withPinned?'包含最新备份与固定版本。':'仅包含最新备份。')+
      '不含独立记录、未保存的修改及未选中的历史版本。'];
    if(total>1)lines.push('按容量分为 '+total+' 包，逐包设置口令并下载。每包可独立导入。同一工程若跨包，导入后分为独立副本。');
    plan.parts.forEach((part,i)=>{
      lines.push('第 '+(i+1)+' / '+total+' 包 · 约 '+size(part.bytes));
      for(const {check,name} of part.items)lines.push(describe(name,check));
    });
    if(!await confirmDialog('导出加密迁移包',lines,'设置迁移口令'))return;
    let count=0;
    try{
      for(const [index,part] of plan.parts.entries()){
        const raw=await S.buildPart(plan,index);
        verify();
        const suffix=total>1?'-'+plan.transfer.slice(0,8)+'-'+(index+1)+'-of-'+total:'';
        const result=await w.ProjectBackup.download(raw,true,false,{verify,suffix,transfer:plan.transfer,rows:part.items.map(x=>x.check),part:index+1,total,
          detail:'第 '+(index+1)+' / '+total+' 包 · '+part.items.length+' 个修订。请逐包保管文件和口令。'});
        if(!result)break;
        count++;
      }
    }finally{
      refreshReceipts();
      say('已发起导出 '+count+' / '+total+' 包。请确认文件已保存，并在目标设备试恢复。',count!==total);
    }
  }
  function refreshReceipts(){
    const receipts=S.receipts();
    for(const line of document.querySelectorAll('[data-db-export]')){
      const id=line.dataset.dbExport,r=receipts.find(x=>!id||x.id===id);
      line.textContent=r?'最近加密导出 · '+date(r.at)+' · '+(id?'第 '+r.rev+' 版'+(r.count>1?'等 '+r.count+' 版':'')+' · ':'')+
        (r.total>1?'分包 '+r.part+' / '+r.total+' · ':'')+(r.result==='saved'?'系统已保存':'已请求下载')+
        '，未验证异机恢复。':'本机尚无加密导出记录。';
    }
  }
  function diagnostics(box,engine){
    const lookup={'web-idb':'Web IndexedDB','android-bridge':'Android Native Bridge',capacitor:'Capacitor',memory:'内存回退'};
    const caps=engine.capabilities||{};
    const labels={readAttachment:'读取附件',writeAttachment:'保存附件',deleteAttachment:'删除附件',listAttachments:'列出附件',
      quota:'查询容量',pickImage:'拍照选图',exportFile:'导出文件',shareFile:'分享文件',requestPermission:'权限请求',onLifecycle:'应用生命周期',
      checkAppUpdate:'检查应用更新',applyWebUpdate:'更新网页资源',openApkUpdate:'打开安装包'};
    const available=Object.keys(labels).filter(k=>caps[k]).length;
    add(box,'p','存储引擎 · '+(lookup[engine.engine]||'未知')+(engine.native?' · '+engine.detail:''));
    if(engine.native){
      const m=engine.mirror||{};
      const label={verified:'最近一次已读回核对',pending:'正在写入',fallback:'最近一次原生写入或核对失败'};
      add(box,'p','附件主存储 · Web IndexedDB。原生镜像 · '+(label[m.last]||'本页尚未验证')+
        (m.failed?'。本页有 '+m.failed+' 次镜像未确认，请保留网页数据并另存加密备份。':''),m.failed?'db-warning':'');
    }
    const details=add(box,'details',null,'db-capabilities');
    add(details,'summary','原生能力矩阵 · 已检测到 '+available+' / '+Object.keys(labels).length+' 项');
    add(details,'p','仅检测宿主接口，不请求设备权限。网页功能仍按浏览器能力提供。');
    const grid=add(details,'dl');
    for(const [k,name] of Object.entries(labels)){
      const item=add(grid,'div');
      add(item,'dt',name);
      add(item,'dd',caps[k]?'已接入':'未接入',caps[k]?'db-supported':'');
    }
    add(details,'p','浏览器 · '+[['IndexedDB',engine.indexedDB],['文件系统',engine.opfs],['容量估算',engine.estimate]]
      .map(([k,on])=>k+(on?' 可用':' 未检测到')).join(' · '));
  }
  function resources(parent,title,items,render){
    if(!items.length)return;
    const details=add(parent,'details',null,'db-resources');
    add(details,'summary',title+' · '+items.length);
    const list=add(details,'div');
    let start=0;
    const next=button(row(details),'继续显示'+title,append);
    function append(){
      const end=Math.min(items.length,start+12);
      for(;start<end;start++)add(list,'p',render(items[start]));
      next.hidden=end>=items.length;
    }
    details.ontoggle=()=>{if(details.open&&!start)append();};
  }
  async function compressLarge(){
    const a=w.AttachmentStore;
    await w.Projects.flush();
    const choices=(await a.inspectLarge()).filter(x=>x.eligible);
    if(!choices.length){
      await refresh('请打开含大型普通照片的工程并确认已备份。整改、标注和对比引用的照片受保护。');return;
    }
    const doc=w.Projects.data(),rev=doc?.meta.rev;
    const selected=await new Promise(resolve=>{
      const d=add(document.body,'dialog',null,'pl-dialog storage-dialog');
      d.setAttribute('aria-label','压缩大型附件');
      add(d,'h3','压缩大型附件');
      add(d,'p','仅处理当前工程的工作副本。选择照片可预估大小，确认后将作为新修订保存。');
      const actions=row(d);
      for(const item of choices){
        const p=doc?.photos?.find(x=>x.id===item.photoId);
        if(!p)continue;
        const label=[p.type,date(p.time),size(item.size),item.photoId.slice(0,6)].join(' · ');
        const b=add(actions,'button',label);b.type='button';b.onclick=()=>d.close(item.id);
      }
      const cancel=add(row(d),'button','取消');cancel.type='button';cancel.onclick=()=>d.close();
      d.onclose=()=>{d.remove();resolve(choices.find(x=>x.id===d.returnValue));};
      d.showModal();
    });
    if(!selected||doc!==w.Projects.data())return;
    const {before,after}=await a.compress(selected.id);
    if(after>=before){await refresh('压缩不会节省容量，已保留原图。');return;}
    if(!await confirmDialog('确认压缩照片',[doc.meta.name+' · '+size(before)+' → '+size(after)+'，预计减少 '+size(before-after)+'。',
      '有损压缩会改变此照片的清晰度。历史备份不变，建议先加密导出。'],'确认压缩并替换'))return;
    if(doc!==w.Projects.data()||rev!==doc.meta.rev)throw Error('工程已变更，请重新选择照片。');
    await w.Projects.flush();
    const out=await a.compress(selected.id,{replace:true});
    await refresh(out.replaced?'已压缩 1 项，附件编码长度减少 '+size(out.before-out.after)+'。':'压缩不会节省容量，已保留原图。');
  }
  async function refresh(info=''){
    const stamp=++generation;
    if(!panel)return;
    try{
      try{await w.Projects.ensureSaved();}
      catch{info='当前项目有未保存内容。以下为已保存的版本，请先回工程页核对。';}
      await w.AttachmentStore?.ready?.();
      await w.AttachmentStore?.flush?.();
      await S.flush();
      const inv=S.inventory(),items=[...inv.working.values()];
      const groups=new Map();
      let estimates={},rows=[],fault='';
      try{estimates=await navigator.storage?.estimate?.()||{};}catch{}
      try{rows=await S.all(inv.working);}catch(e){fault=S.message(e);}
      if(stamp!==generation)return;
      for(const r of rows){
        if(!groups.has(r.id))groups.set(r.id,[]);
        groups.get(r.id).push(r);
      }
      const bytes=xs=>xs.reduce((n,x)=>n+(x.stored??x.bytes),0);
      const lag=items.filter(m=>!groups.get(m.id)?.at(-1)?.matched);
      const dbOnly=[...groups].filter(([id])=>!inv.working.has(id)).length;
      const warnings=[];
      if(fault||S.status())warnings.push(fault||S.status());
      if(rows.some(r=>r.missing))warnings.push('有历史修订缺少附件，请保留工作副本并核对备份。');
      if(lag.length)warnings.push(lag.length+' 个工作区工程尚未备份，请点「重新核对」。');
      if(inv.broken.length)warnings.push(inv.broken.length+' 条异常记录已跳过，原件未改。');
      if(inv.old.length)warnings.push(inv.old.length+' 个 V14 或 V15.0 原件待复制升级，请从工程列表操作。');
      if(w.Projects.failed())warnings.push(info);
      const {usage,quota}=estimates;
      const ratio=Number.isFinite(usage)&&quota>0?usage/quota:null;
      if(ratio>=.8)warnings.push('站点存储已用八成以上，建议导出后清理不需要的历史版本。');
      if(bytes(items)>4*1024*1024)warnings.push('工作区工程已超过 4 MB，建议移出暂不用的工程。');
      say([info&&!w.Projects.failed()?info:'',...warnings].filter(Boolean).join(' ')||(!groups.size?'建档后自动备份，工程只存本机。':'当前工作区工程已核对。最近备份 '+date(rows.map(r=>r.at).sort().at(-1))),!!warnings.length);
      contents.replaceChildren();
      const stats=add(contents,'div',null,'db-stats');
      summaryCard(stats,'工作区',items.length+' 项',size(bytes(items)));
      summaryCard(stats,'仅在数据库',dbOnly+' 项','共 '+groups.size+' 个工程');
      summaryCard(stats,'全部备份',rows.length+' 版',size(bytes(rows)));
      const recovery=add(contents,'section',null,'db-recovery');
      const active=w.Projects.scope(),head=groups.get(active)?.at(-1),live=inv.working.get(active);
      add(recovery,'strong',active?'当前工程 · '+(live?'存档第 '+live.rev+' 版':'未存档')+
        (head?' · 最新备份第 '+head.rev+' 版'+(head.matched?'':'（待核）'):' · 暂无备份'):'工程恢复与迁移');
      add(recovery,'p').dataset.dbExport=active;
      refreshReceipts();
      const saved=rows.reduce((n,r)=>n+r.bytes,0)-bytes(rows);
      add(contents,'p','独立附件 · '+size(rows.reduce((n,r)=>n+r.unique,0))+' · 修订共享节省约 '+size(Math.max(0,saved))+'（按编码长度估算）');
      const store=add(contents,'details',null,'db-size');
      add(store,'summary',ratio==null?'查看容量说明':'站点约用 '+size(usage)+' / '+size(quota)+' · '+(ratio*100).toFixed(1)+'%');
      if(ratio!=null){
        const meter=add(store,'progress');meter.max=1;meter.value=Math.min(1,ratio);meter.setAttribute('aria-label','站点占用估计');
      }
      add(store,'p','工作副本照片与主工程分开存放。导出包仍含完整照片。数据库备份按工程保存修订附件。可用「整理历史附件」转换旧备份，空间不足将自动回退。旧版原件另占 '+size(bytes(inv.old))+'。浏览器站点估计含离线资源，不代表工作区剩余空间。工作区有单独的容量限制。');
      add(store,'p','保存后自动保留最近 '+S.limit+' 个版本，手动保留的版本不参与轮换。工作区与备份都在同一设备，未加密。清理站点数据前请另存迁移包。');
      const media=w.AttachmentStore?await w.AttachmentStore.stats():null;
      if(stamp!==generation)return;
      if(media){
        const box=add(contents,'details',null,'db-size');box.open=true;
        add(box,'summary','附件容量 · '+media.count+' 项 · '+size(media.total));
        const engine=media.engine||{};
        const q=media.quota||{};
        const fraction=q.quota>0?q.usage/q.quota:null;
        const load=Math.max(fraction??-1,ratio??-1);
        const health=load<0?'无法估算':load>=.95?'紧张，请先导出备份再清理':load>=.8?'预警，请尽快整理':load>=.6?'请留意后续照片占用':'正常';
        add(box,'p','容量健康 · '+health,'db-health'+(load>=.8?' db-warning':''));
        if(q.source==='native'&&ratio!=null)add(box,'p','站点估计 · 已用 '+(ratio*100).toFixed(1)+'% · '+size(usage)+' / '+size(quota));
        if(load>=.6&&load<.8)add(box,'p','容量已用六成以上，建议检查大型附件。');
        if(fraction!=null){
          add(box,'p',(q.source==='native'?'原生容量':'站点估计')+' · 已用 '+(fraction*100).toFixed(1)+'% · '+size(q.usage)+' / '+size(q.quota)+' · 剩余 '+size(q.free));
          const meter=add(box,'progress');meter.max=1;meter.value=Math.min(1,load);
          meter.setAttribute('aria-label','本机存储使用率最高的区域');
        }
        diagnostics(box,engine);
        add(box,'p','主工程 '+size(media.projectBytes)+' · 工作副本 '+size(media.workingBytes));
        const kinds=media.byKind||{};
        add(box,'p','分类 · 缺陷 '+size(kinds.defect||0)+' · 整改证据 '+size(kinds.evidence||0)+' · 标注 '+size(kinds.annotation||0)+' · 现场 '+size(kinds.field||0));
        resources(box,'工程占用',media.byProject.sort((a,b)=>b.bytes-a.bytes),item=>{
          const name=inv.working.get(item.id)?.name||groups.get(item.id)?.at(-1)?.name||item.id.slice(0,8);
          return name+' · '+item.count+' 项 · '+size(item.bytes)+' · 主工程 '+size(item.project)+' · 工作副本 '+size(item.working);
        });
        resources(box,'副本占用',media.byCopy.sort((a,b)=>b.bytes-a.bytes),item=>'工作副本 '+item.id.slice(0,8)+' · '+item.count+' 项 · '+size(item.bytes));
        const tools=row(box);
        button(tools,'扫描孤立附件',async()=>{
          const list=await w.AttachmentStore.orphans();
          await refresh(list.length?'发现 '+list.length+' 项未引用附件，可清理。':'未引用附件 0 项，无需清理。');
        });
        button(tools,'清理孤立附件',async()=>{
          const list=await w.AttachmentStore.orphans();
          if(!list.length){await refresh('未发现孤立附件。');return;}
          if(!await confirmDialog('清理孤立附件',['将删除 '+list.length+' 项未被任何工程、工作副本或备份引用的附件。主工程证据不会因此改写。'],'确认清理'))return;
          const n=await w.AttachmentStore.cleanupOrphans();
          await refresh('已清理 '+n+' 项孤立附件。');
        });
        button(tools,'清理已放弃的工作副本缓存',async()=>{
          if(!await confirmDialog('清理已放弃的工作副本缓存',['请先保存并关闭其他编辑窗口。仅清理已放弃且没有被引用的副本缓存。'],'确认清理'))return;
          const n=await w.AttachmentStore.cleanupDiscarded();
          await refresh(n?'已清理 '+n+' 项工作副本缓存。':'没有可清理的工作副本缓存。');
        });
        button(tools,'检查大型附件',async()=>{
          const list=await w.AttachmentStore.inspectLarge();
          await refresh(list.length?'大型附件 '+list.length+' 项，最大 '+size(list[0].size)+'。当前工程可压缩 '+list.filter(x=>x.eligible).length+' 项。':'没有超过阈值的大型附件。');
        });
        button(tools,'压缩大型附件',compressLarge);
      }
      const options=row(contents);
      button(options,'重新核对',async()=>{await S.scan();await refresh();});
      button(options,'导入迁移包',()=>file.click());
      const file=add(contents,'input');file.type='file';file.hidden=true;file.accept='.coatpack,.coat,.json,application/json,application/octet-stream';
      file.onchange=()=>{const f=file.files[0];file.value='';importFile(f);};
      button(options,'工程列表',()=>$('sideNav').querySelector('[data-key=projects]').click());
      add(contents,'p','导入前将先在内存中试恢复，可取消。支持加密迁移包（24 MiB 内）和单项 .coat、.json（6 MiB 内）。独立记录请另做常规备份。');
      if(focus&&!groups.has(focus))focus='';
      if(!groups.size){if(launch||info)panel.scrollIntoView({block:'start'});launch=false;return;}
      const search=add(contents,'input');search.type='search';search.placeholder='按项目名称或编号查找';search.value=filter;search.setAttribute('aria-label','检索数据库工程');
      const select=row(contents);
      for(const id of selected)if(!groups.has(id))selected.delete(id);
      const all=button(select,'选择当前结果',()=>{for(const x of visible())selected.add(x.id);draw();});
      button(select,'清空选择',()=>{selected.clear();draw();});
      const range=add(contents,'div',null,'db-move');
      const label=add(range,'label'),pins=add(label,'input');
      pins.type='checkbox';label.append('同时导出手动保留的固定版本');
      const cap=add(range,'label','分包上限 '),capacity=add(cap,'select');
      for(const n of [24,12,6])add(capacity,'option',n+' MiB').value=n;
      const send=button(select,'',()=>exportSelected(groups,pins.checked,Number(capacity.value)),'db-main');
      const list=add(contents,'div',null,'db-list');
      const count=()=>{send.textContent='加密迁移 '+selected.size+' 项';send.disabled=!selected.size;};
      const visible=()=>[...groups.values()].map(a=>a.at(-1)).filter(r=>(r.name+' '+r.id).toLowerCase().includes(filter.trim().toLowerCase())).sort((a,b)=>b.at.localeCompare(a.at));
      function draw(){
        list.replaceChildren();count();
        const hits=visible();all.disabled=!hits.length;
        if(!hits.length)add(list,'p','没有符合条件的工程。');
        const target=hits.findIndex(x=>x.id===focus);
        let offset=0;
        function append(){
          const end=Math.min(hits.length,offset+20);
          for(;offset<end;offset++)cardFor(hits[offset]);
          if(end<hits.length){
            const tools=row(list);
            button(tools,'继续加载数据库工程 · '+end+' / '+hits.length,()=>{tools.remove();append();refreshReceipts();});
          }
        }
        if(target>=20)hits.unshift(...hits.splice(target,1));
        append();refreshReceipts();
      }
      function cardFor(item){
        const {id,rev}=item,group=groups.get(id),current=inv.working.get(id);
        const card=add(list,'section',null,'db-item');
        const label=add(card,'label');
        const check=add(label,'input');check.type='checkbox';check.checked=selected.has(id);
        check.onchange=()=>{if(check.checked)selected.add(id);else selected.delete(id);count();};
        add(label,'strong',item.name);
        add(label,'span',!current?'仅数据库':item.matched?'已备份':'待核对');
        add(card,'p',id.slice(0,8)+' · '+item.stage+' · '+group.length+' 版 · '+size(bytes(group)));
        add(card,'p',(current?'存档第 '+current.rev+' 版 · ':'')+'最新备份第 '+rev+' 版 · 固定 '+group.filter(r=>r.pin).length+' 版');
        add(card,'p').dataset.dbExport=id;
        const tools=row(card);
        if(group.some(r=>r.legacyPhotos))button(tools,'整理历史附件',async()=>{
          if(!confirm('核验并整理该工程的历史照片？工作副本不变，建议先导出加密备份。'))return;
          await S.compact(id);await refresh('历史附件整理与校验完成。');
        });
        const history=add(card,'details');
        add(history,'summary','版本历史 · '+date(item.at));
        history.open=focus===id;
        if(current){
          button(tools,'保留最新',async()=>{
            const n=await pin(id);await refresh('已保留第 '+n+' 版，不参与自动轮换。');
          });
          if(w.Projects.scope()!==id&&item.matched)button(tools,'移出工作区',async()=>{
            if(!confirm('已备份「'+item.name+'」。移出后暂不参与工作区待办和计算。请关闭其他编辑窗口，之后可放回原编号。'))return;
            await S.park(id,rev);await refresh('已移出工作区，数据库保留全部备份。');
          });
        }else{
          button(tools,'放回工作区',async()=>{await S.resume(id,rev);await refresh('已放回工作区，请从工程列表查看。');},'db-main');
          if(!M.locked(item))button(tools,'删除整组备份',async()=>{
            if(!await confirmDialog('永久删除备份',['「'+item.name+'」仅在数据库中。删除全部 '+group.length+' 版后无法恢复，请先另存加密文件。'],'确认永久删除'))return;
            await S.remove(id,rev);await refresh('已移除该工程的全部数据库版本。');
          },'db-danger');
        }
        let cursor=group.length;
        function appendRevisions(){
          const stop=Math.max(0,cursor-12);
          while(cursor>stop)revision(group[--cursor]);
          if(cursor>0){
            const tools=row(history);
            button(tools,'继续显示较早修订',()=>{tools.remove();appendRevisions();});
          }
        }
        function revision(r){
          const line=add(history,'div',null,'db-version');
          add(line,'strong','第 '+r.rev+' 版 · '+(r.pin?'手动保留':'自动')+' · '+size(r.bytes)+(r.missing?' · 附件缺失':r.attachments?' · 独立附件 '+r.attachments:''));
          add(line,'p',r.name+' · '+date(r.at));
          const actions=row(line);
          button(actions,'恢复副本',async()=>{
            if(!confirm('恢复「'+r.name+'」第 '+r.rev+' 版为新工程？不会覆盖任何现有记录。'))return;
            const copy=await S.restore(id,r.rev);
            focus=copy.id;filter='';await refresh('已恢复为独立副本，可放回工作区。');
          });
          button(actions,'加密导出此版',async()=>w.ProjectBackup.download((await S.read(id,r.rev)).raw));
          if(r.rev!==rev)button(actions,'删除此版',async()=>{
            if(!confirm('删除「'+r.name+'」第 '+r.rev+' 版备份？此操作不可撤销。'))return;
            await S.prune(id,r.rev,rev);focus=id;await refresh('已清理所选历史版本。');
          },'db-danger');
        }
        if(history.open)appendRevisions();
        history.ontoggle=()=>{if(history.open&&cursor===group.length)appendRevisions();};
        if(focus===id&&!info)card.scrollIntoView({block:'start'});
      }
      search.oninput=()=>{filter=search.value;focus='';draw();};draw();
      if(info||!focus&&launch)panel.scrollIntoView({block:'start'});
      launch=false;focus='';
    }catch(e){say(S.message(e),true);}
  }
  function initialize(){
    panel=$('storageCenter');
    const title=add(panel,'h2','工程数据管理');
    title.id='dbTitle';
    notice=add(panel,'p','正在核对本机备份…','db-status');notice.setAttribute('role','status');
    contents=add(panel,'div');
    $('dataEntry').onclick=()=>open();
    window.addEventListener('coating:backup-changed',()=>{if(isAdmin())refreshReceipts();});
    const first=S.scan();
    const show=async()=>{await first;if(isAdmin())refresh();};
    new MutationObserver(show).observe(document.body,{attributes:true,attributeFilter:['data-view']});
    show();
    window.addEventListener('storage',e=>{
      if(isAdmin()&&(!e.key||e.key.startsWith(M.prefix)))say('其他窗口更新了工程，请重新核对。',true);
    });
  }
  return {initialize,open,busy:()=>working,showAttachmentState,pin:async id=>{
    try{const n=await pin(id);alert('已保留第 '+n+' 版，可在备份历史中恢复。');}
    catch(e){alert(S.message(e));}
  }};
})();
