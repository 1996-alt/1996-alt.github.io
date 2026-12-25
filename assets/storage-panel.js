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
    const raw=w.AttachmentStore?await w.AttachmentStore.hydrate(id):localStorage.getItem(M.prefix+id);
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
      dlg.onclose=()=>{dlg.remove();resolve(dlg.returnValue===action);};dlg.showModal();
    });
  }
  async function importFile(file){
    if(!file||working)return;
    working=true;
    try{
      const raw=await w.ProjectBackup.read(file,true);
      if(raw==null)return;
      const copies=S.preview(raw);
      const lines=copies.map(c=>{
        const d=M.decode(c.raw),p=M.progress(d.state,d.trials,undefined,d);
        return [c.name,c.stage,size(c.bytes),M.lots(d.trials).size+' 批 / '+d.trials.length+' 次',p.points+' 个测点',
          '异常 '+p.signals,'照片 '+(d.photos?.length||0),'留存 '+(d.retainedPhotos?.length||0),'待补证据 '+p.proofDue].join(' · ');
      });
      lines.unshift('已校验 '+copies.length+' 项，将以新编号存入本机数据库，原件不变。需要编辑时再放回工作区。');
      if(!await confirmDialog('确认迁移工程',lines,'导入数据库'))return;
      await S.insert(copies);
      focus=copies[0].id;filter='';selected.clear();
      await refresh('已迁移 '+copies.length+' 项。请选择「放回工作区」继续使用。');
    }catch(e){say('未导入。'+(e instanceof SyntaxError?'文件格式无效。':S.message(e)),true,true);}
    finally{working=false;}
  }
  async function exportSelected(groups){
    if(!selected.size)throw Error('请先勾选要迁移的工程。');
    const rows=[];
    const latest=new Map((await S.all()).map(r=>[r.id,r.rev]));
    for(const id of selected){
      const head=groups.get(id)?.at(-1);
      if(!head)throw Error('请选择已备份的工程。');
      if(latest.get(id)!==head.rev)throw Error('版本已变，请重新核对后再迁移。');
      const r=await S.read(id,head.rev);
      const source=w.AttachmentStore?await w.AttachmentStore.hydrate(id).catch(()=>localStorage.getItem(M.prefix+id)):localStorage.getItem(M.prefix+id);
      if(source!=null&&source!==r.raw)throw Error('工作区有更新，请先刷新并核对最新备份。');
      rows.push(r);
    }
    const raw=S.bundle(rows);
    if(await confirmDialog('导出加密迁移包',['仅包含选中工程的最新版本，共 '+rows.length+' 项。历史备份和独立记录不随包迁移。',...rows.map(r=>r.name+' · 第 '+r.rev+' 版')],'设置迁移口令')){
      await w.ProjectBackup.download(raw,true);
    }
  }
  async function refresh(info=''){
    const stamp=++generation;
    if(!panel)return;
    try{
      if(!w.Projects.save()||w.Projects.failed())info='当前项目有未保存内容。以下为已保存的版本，请先回工程页核对。';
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
      if(media){
        const box=add(contents,'details',null,'db-size');box.open=true;
        add(box,'summary','附件容量 · '+media.count+' 项 · '+size(media.total));
        const engine=media.engine||{};
        add(box,'p','存储引擎 · '+(engine.detail||engine.engine||'网页 IndexedDB')+(engine.native?' · 已检测到原生接口':' · 浏览器模式'));
        const q=media.quota||{};
        if(q.quota){
          const used=q.usage||0,ratio=used/q.quota;
          add(box,'p',(q.source==='native'?'原生容量':'站点估计')+' · '+size(used)+' / '+size(q.quota)+' · 剩余 '+size(q.free));
          if(ratio>=.8)add(box,'p','附件或站点存储已用八成以上，建议导出后清理。','db-warning');
          else if(ratio>=.6)add(box,'p','存储已用六成以上，请留意后续照片。');
        }
        add(box,'p','主工程 '+size(media.projectBytes)+' · 工作副本 '+size(media.workingBytes));
        const kinds=media.byKind||{};
        add(box,'p','分类 · 缺陷 '+size(kinds.defect||0)+' · 整改证据 '+size(kinds.evidence||0)+' · 标注 '+size(kinds.annotation||0)+' · 现场 '+size(kinds.field||0));
        for(const item of media.byProject.slice(0,12)){
          const name=inv.working.get(item.id)?.name||groups.get(item.id)?.at(-1)?.name||item.id.slice(0,8);
          add(box,'p',name+' · '+item.count+' 项 · '+size(item.bytes)+' · 主工程 '+size(item.project)+' · 工作副本 '+size(item.working));
        }
        for(const item of media.byCopy.slice(0,8))add(box,'p','工作副本 '+item.id.slice(0,8)+' · '+item.count+' 项 · '+size(item.bytes));
        const tools=row(box);
        button(tools,'扫描孤立附件',async()=>{
          const list=await w.AttachmentStore.orphans();
          await refresh(list.length?'发现 '+list.length+' 项未引用附件，可清理。':'未发现孤立附件。');
        });
        button(tools,'清理孤立附件',async()=>{
          const list=await w.AttachmentStore.orphans();
          if(!list.length){await refresh('未发现孤立附件。');return;}
          if(!await confirmDialog('清理孤立附件',['将删除 '+list.length+' 项未被任何工程、工作副本或备份引用的附件。主工程证据不会因此改写。'],'确认清理'))return;
          const n=await w.AttachmentStore.cleanupOrphans();
          await refresh('已清理 '+n+' 项孤立附件。');
        });
        button(tools,'清理已放弃的工作副本缓存',async()=>{
          const n=await w.AttachmentStore.cleanupDiscarded();
          await refresh(n?'已清理 '+n+' 项工作副本缓存。':'没有可清理的工作副本缓存。');
        });
        button(tools,'检查大型附件',async()=>{
          const list=await w.AttachmentStore.inspectLarge();
          await refresh(list.length?'大型附件 '+list.length+' 项，最大 '+size(list[0].size)+'。可按项压缩。':'没有超过阈值的大型附件。');
        });
        button(tools,'压缩大型附件',async()=>{
          const list=await w.AttachmentStore.inspectLarge();
          if(!list.length){await refresh('没有需要压缩的大型附件。');return;}
          if(!await confirmDialog('压缩大型附件',['将重编码 '+list.length+' 项附件，保持比例与可读性。压缩后替换原记录，请先导出加密备份。'],'确认压缩并替换'))return;
          let saved=0;
          for(const item of list){
            const out=await w.AttachmentStore.compress(item.id,{replace:true});
            saved+=Math.max(0,out.before-out.after);
          }
          await refresh('已压缩 '+list.length+' 项，约节省 '+size(saved)+'。');
        });
      }
      const options=row(contents);
      button(options,'重新核对',async()=>{await S.scan();await refresh();});
      button(options,'导入迁移包',()=>file.click());
      const file=add(contents,'input');file.type='file';file.hidden=true;file.accept='.coatpack,.coat,.json,application/json,application/octet-stream';
      file.onchange=()=>{const f=file.files[0];file.value='';importFile(f);};
      button(options,'工程列表',()=>$('sideNav').querySelector('[data-key=projects]').click());
      add(contents,'p','迁移包只含所选工程的最新备份。支持加密迁移包（24 MB 内）和单项 .coat、.json（6 MB 内）。独立记录请另做常规备份。');
      if(focus&&!groups.has(focus))focus='';
      if(!groups.size){if(launch||info)panel.scrollIntoView({block:'start'});launch=false;return;}
      const search=add(contents,'input');search.type='search';search.placeholder='按项目名称或编号查找';search.value=filter;search.setAttribute('aria-label','检索数据库工程');
      const select=row(contents);
      for(const id of selected)if(!groups.has(id))selected.delete(id);
      const all=button(select,'选择当前结果',()=>{for(const x of visible())selected.add(x.id);draw();});
      button(select,'清空选择',()=>{selected.clear();draw();});
      const send=button(select,'',()=>exportSelected(groups),'db-main');
      const list=add(contents,'div',null,'db-list');
      const count=()=>{send.textContent='加密迁移 '+selected.size+' 项';send.disabled=!selected.size;};
      const visible=()=>[...groups.values()].map(a=>a.at(-1)).filter(r=>(r.name+' '+r.id).toLowerCase().includes(filter.trim().toLowerCase())).sort((a,b)=>b.at.localeCompare(a.at));
      function draw(){
        list.replaceChildren();count();
        const hits=visible();all.disabled=!hits.length;
        if(!hits.length)add(list,'p','没有符合条件的工程。');
        for(const item of hits){
          const {id,rev}=item,group=groups.get(id),current=inv.working.get(id);
          const card=add(list,'section',null,'db-item');
          const label=add(card,'label');
          const check=add(label,'input');check.type='checkbox';check.checked=selected.has(id);
          check.onchange=()=>{if(check.checked)selected.add(id);else selected.delete(id);count();};
          add(label,'strong',item.name);
          add(label,'span',!current?'仅数据库':item.matched?'已备份':'待核对');
          add(card,'p',id.slice(0,8)+' · '+item.stage+' · '+group.length+' 版 · '+size(bytes(group)));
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
          for(const r of group.slice().reverse()){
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
          if(focus===id&&!info)card.scrollIntoView({block:'start'});
        }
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
    const first=S.scan();
    const show=async()=>{await first;if(isAdmin())refresh();};
    new MutationObserver(show).observe(document.body,{attributes:true,attributeFilter:['data-view']});
    show();
    window.addEventListener('storage',e=>{
      if(isAdmin()&&(!e.key||e.key.startsWith(M.prefix)))say('其他窗口更新了工程，请重新核对。',true);
    });
  }
  return {initialize,open,pin:async id=>{
    try{const n=await pin(id);alert('已保留第 '+n+' 版，可在备份历史中恢复。');}
    catch(e){alert(S.message(e));}
  }};
})();
