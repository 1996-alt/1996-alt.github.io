// 独立工程备份。口令仅用于当前对话框，不写入站点存储。
window.ProjectBackup=(()=>{
  'use strict';
  const head='COAT-LOCK-1\n',encoder=new TextEncoder(),prefix=encoder.encode(head);
  const limit=6*1024*1024;
  function requireCrypto(){
    if(!window.isSecureContext||!window.crypto?.subtle)throw Error('此环境不支持加密操作，请在系统浏览器通过 HTTPS 打开。');
  }
  async function key(password,salt,usage){
    const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,
      {name:'AES-GCM',length:256},false,[usage]);
  }
  const bundleLimit=24*1024*1024;
  async function seal(raw,password,batch=false,rescue=false,validate,suffix=''){
    const bytes=encoder.encode(raw);
    if(bytes.length>(batch?bundleLimit:limit))throw Error('文件超过大小限制。');
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:prefix},await key(password,salt,'encrypt'),bytes);
    validate();
    const blob=new Blob([prefix,salt,iv,ciphertext],{type:'application/octet-stream'});
    const name=(batch?'工程迁移-':rescue?'未存档副本-':'涂布工程-')+new Date().toISOString().slice(0,10)+suffix+(batch?'.coatpack':'.coat');
    const result=await window.CoatingNativeBridge.exportBlob(blob,name,validate);
    if(result==='saved')return 'saved';
    if(result==='cancelled')throw Error('取消保存');
    validate();
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return 'requested';
  }
  function request(operation,encode,detail=''){
    requireCrypto();
    const d=document.createElement('dialog');
    d.className='pl-dialog lockbox';
    const add=(p,tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;p.append(e);return e;};
    const title=add(d,'h2',encode?'加密导出工程':'解密工程副本');title.id='lockTitle';d.setAttribute('aria-labelledby',title.id);
    add(d,'p',encode?'请设置至少 12 个字符的独立口令。请另行保管，遗失无法恢复。仅加密导出的文件。':'仅在本设备解密，核对项目信息后导入新副本。');
    if(detail)add(d,'p',detail);
    const field=name=>{
      const input=add(add(d,'label',name),'input');
      input.type='password';input.autocomplete='off';input.maxLength=256;input.autocapitalize='off';input.spellcheck=false;return input;
    };
    const pass=field('备份口令'),confirm=encode?field('重复口令'):null;
    const note=add(d,'p');note.setAttribute('role','status');
    const bar=add(d,'div');bar.className='pl-bar';
    const cancel=add(bar,'button','取消'),ok=add(bar,'button',encode?'下载加密副本':'解密并核对');ok.className='primary';
    return new Promise(resolve=>{
      let result;
      const validate=()=>{
        if(!d.open||window.AccessGate?.unlocked===false)throw Error('操作已取消。');
      };
      const stop=()=>{pass.value='';if(confirm)confirm.value='';result=undefined;d.close();};
      document.addEventListener('coating:locked',stop);
      cancel.onclick=()=>d.close();
      d.oncancel=e=>{if(ok.disabled)e.preventDefault();};
      d.onclose=()=>{document.removeEventListener('coating:locked',stop);pass.value='';if(confirm)confirm.value='';d.remove();resolve(result);};
      ok.onclick=async()=>{
        note.className='lock-error';
        if(!pass.value||encode&&Array.from(pass.value.trim()).length<12){note.textContent=encode?'口令至少需要 12 个字符。':'请输入口令。';return;}
        if(confirm&&pass.value!==confirm.value){note.textContent='两次口令不一致。';return;}
        ok.disabled=cancel.disabled=true;note.className='';note.textContent='正在本机处理…';
        try{const data=await operation(pass.value,validate);validate();result=data;d.close();}
        catch(e){
          note.className='lock-error';
          note.textContent=!encode?'口令错误或文件损坏。未写入任何数据。':
            e.message==='取消保存'?'已取消保存，未导出加密副本。':'未能导出，请检查文件大小、权限和可用空间。';
        }
        finally{ok.disabled=cancel.disabled=false;}
      };
      d.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){e.preventDefault();ok.click();}};
      document.body.append(d);d.showModal();pass.focus();
    });
  }
  async function read(source,batch=false){
    if(source.size>(batch?bundleLimit:limit)+prefix.length+44)throw Error(batch?'文件超过 24 MB 限制。':'文件超过 6 MB 限制，请在数据管理中导入迁移包。');
    const bytes=new Uint8Array(await source.arrayBuffer());
    if(!prefix.every((v,i)=>bytes[i]===v)){
      if(bytes.length>limit||/\.coat(pack)?$/i.test(source.name))throw Error('无效的备份文件。');
      return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    }
    const start=prefix.length;
    if(bytes.length<=start+44)throw Error('加密文件不完整。');
    return request(async password=>{
      const iv=bytes.slice(start+16,start+28),salt=bytes.slice(start,start+16);
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:prefix},await key(password,salt,'decrypt'),bytes.slice(start+28));
      return new TextDecoder('utf-8',{fatal:true}).decode(data);
    },false);
  }
  async function download(raw,batch=false,rescue=false,options={}){
    const result=await request((password,validate)=>seal(raw,password,batch,rescue,()=>{
      validate();options.verify?.();
    },options.suffix),true,options.detail);
    if(result&&!rescue){
      const rows=options.rows||(batch?[]:[JSON.parse(raw).meta]);
      if(rows.length)window.ProjectStore.recordExport(rows,result,options.part,options.total,options.transfer);
    }
    return result;
  }
  return {read,download};
})();
