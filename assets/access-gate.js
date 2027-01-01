// 本机入口遮罩：只挡界面，不加密页面内容，公开静态文件可直接下载。工程保密请使用加密导出。
(() => {
  'use strict';
  // 默认口令校验值：PBKDF2-HMAC-SHA256，随机盐。轮换口令时用 scripts/hash-password.cjs 重新生成。
  const DEFAULT = 'pbkdf2$sha256$310000$3c015a4ffd76b42a93648921c6b6b5fb$fe82cda6472bc5b0c1109be6f28cbb226d10461ea2933d615ffc9bf01a3f5c2a';
  const ITER = 310000, SALT_BYTES = 16, KEY_BYTES = 32;
  const root = document.documentElement, prefix = 'coating.access.v1.';
  const byId = id => document.getElementById(id);
  const embedded = window.parent !== window;
  let host;
  try {
    if (embedded && parent.location.origin === location.origin && window.frameElement?.id === 't3dCockpit')
      host = parent.AccessGate;
  } catch {}
  function get(key, session=false) {
    try { return window[session?'sessionStorage':'localStorage'].getItem(prefix+key); }
    catch { return null; }
  }
  function put(key, value, session=false) {
    try {
      const db=window[session?'sessionStorage':'localStorage'];
      if (value == null) db.removeItem(prefix+key);
      else db.setItem(prefix+key, value);
      return true;
    } catch { return false; }
  }
  const custom = () => get('custom');
  const expected = () => custom() || DEFAULT;
  const revision = () => expected().slice(-24)+'/'+(get('epoch')||'0');
  const grant = () => get('remember')===revision() || get('session',true)===revision();
  // 放行标记只是防误触：能改浏览器存储或执行脚本的人可以直接绕过，不要当作安全边界。
  // 共享设备可按需启用。跨页仅同步活动时间，不记录按键、输入和工程标识。
  const idleMs=()=>[5,15].includes(+get('idle'))?Number(get('idle'))*60000:0;
  let idleTimer,lastActivity=Number(get('activity'))||0;
  function expired(){
    const limit=idleMs(),last=Math.max(lastActivity,Number(get('activity'))||0);
    return !!limit&&(!last||Date.now()-last>=limit||last>Date.now()+1000);
  }
  let unlocked = host ? host.unlocked : grant()&&!expired();
  window.AccessGate = Object.freeze({get unlocked(){return unlocked;}});
  if (unlocked) root.removeAttribute('data-access-locked');

  // 非安全上下文无 SubtleCrypto 时，对 UTF-8 字节执行标准 SHA-256。
  function fallback(bytes) {
    const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const k = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const padded = new Uint8Array(Math.ceil((bytes.length+9)/64)*64);
    padded.set(bytes); padded[bytes.length]=128;
    const data=new DataView(padded.buffer), w=new Uint32Array(64);
    data.setUint32(padded.length-4,bytes.length*8);
    const r=(x,n)=>(x>>>n)|(x<<(32-n));
    for(let i=0;i<padded.length;i+=64){
      let [a,b,c,d,e,f,g,z]=h;
      for(let j=0;j<64;j++){
        if(j<16) w[j]=data.getUint32(i+j*4);
        else {
          const x=w[j-15],y=w[j-2];
          w[j]=w[j-16]+(r(x,7)^r(x,18)^(x>>>3))+w[j-7]+(r(y,17)^r(y,19)^(y>>>10));
        }
        const t=z+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+k[j]+w[j];
        const u=(r(a,2)^r(a,13)^r(a,22))+((a&b)^(a&c)^(b&c));
        z=g;g=f;f=e;e=(d+t)|0;d=c;c=b;b=a;a=(t+u)|0;
      }
      [a,b,c,d,e,f,g,z].forEach((x,j)=>h[j]+=x);
    }
    return Array.from(h,x=>x.toString(16).padStart(8,'0')).join('');
  }
  async function hash(text) {
    const bytes = new TextEncoder().encode(text);
    if (window.crypto?.subtle) {
      try {
        const buf=await crypto.subtle.digest('SHA-256',bytes);
        return Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
      } catch {}
    }
    return fallback(bytes);
  }
  const toHex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  function saltHex() {
    const salt = new Uint8Array(SALT_BYTES);
    crypto.getRandomValues(salt);
    return toHex(salt);
  }
  // PBKDF2 只能走 WebCrypto：纯 JS 跑 31 万轮会让解锁卡好几秒，非安全上下文直接提示。
  async function derive(password, salt, iterations) {
    if (!window.crypto?.subtle) throw new Error('当前页面不是 HTTPS 安全环境，无法校验该口令；请改用 HTTPS 打开本站。');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Uint8Array.from(salt.match(/../g), h => parseInt(h, 16)), iterations, hash: 'SHA-256' }, key, KEY_BYTES * 8);
    return toHex(new Uint8Array(bits));
  }
  async function newRecord(password) {
    // 无 WebCrypto 时不去降级存裸 SHA-256：直接说明原因，避免用户误以为新口令已生效。
    if (!window.crypto?.subtle) throw new Error('当前页面不是 HTTPS 安全环境，无法保存新口令；请改用 HTTPS 打开本站后再改。');
    const salt = saltHex();
    return 'pbkdf2$sha256$' + ITER + '$' + salt + '$' + await derive(password, salt, ITER);
  }
  // 旧版本存的是未加盐 SHA-256（64 位 hex），仍然认，避免已保存的本机口令失效。
  async function matches(password, stored) {
    const parts = String(stored || '').split('$');
    if (parts.length === 5 && parts[0] === 'pbkdf2' && parts[1] === 'sha256') {
      const iterations = Number(parts[2]);
      if (!Number.isSafeInteger(iterations) || iterations < 20000 || !/^[0-9a-f]{16,}$/i.test(parts[3]) || !/^[0-9a-f]{64}$/i.test(parts[4])) return false;
      return (await derive(password, parts[3], iterations)) === parts[4].toLowerCase();
    }
    return (await hash(password)) === stored;
  }
  let temporary=null, busy=false, timer, ready=false;
  function attempts() {
    try { return JSON.parse(get('attempts')) || temporary || {}; } catch { return temporary||{}; }
  }
  function note(record) {
    temporary=record;
    put('attempts',record?JSON.stringify(record):null);
    tick();
  }
  function tick(){
    clearTimeout(timer);
    const seconds=Math.max(0,Math.ceil(((attempts().until||0)-Date.now())/1000));
    const hint=byId('accessHint');
    if(hint && (seconds||hint.dataset.cooling)){
      hint.textContent=seconds?'连续输错 5 次，请在 '+seconds+' 秒后重试。':'可以重新输入口令。';
      hint.dataset.cooling=seconds?'yes':'';
    }
    if(byId('accessSubmit')) byId('accessSubmit').disabled=busy||!!seconds;
    if(seconds && hint) timer=setTimeout(tick,1000);
    return seconds;
  }
  async function verify(value, hint, success) {
    if (busy) return;
    if(tick()){hint.textContent='连续输错 5 次，请稍后重试。';return;}
    busy=true; tick();
    const basis=revision();
    try {
      const ok=await matches(value, expected());
      if (basis!==revision() || !hint.isConnected) return;
      if(!ok){
        const state=attempts(), count=(state.until?0:state.count||0)+1;
        hint.textContent='口令不正确，还可尝试 '+(5-count)+' 次。';
        note(count>=5?{until:Date.now()+30000}:{count});
        if(count>=5 && unlocked) lock();
        return;
      }
      note(null);
      await success();
    } catch(err) {
      hint.textContent=err && err.message ? err.message : '本机校验失败，请刷新后重试。';
    } finally {busy=false; tick();}
  }
  function armIdle(){
    clearTimeout(idleTimer);
    if(host||!unlocked||!idleMs())return;
    if(expired()){lock();return;}
    const last=Math.max(lastActivity,Number(get('activity'))||0);
    idleTimer=setTimeout(armIdle,Math.max(100,last+idleMs()-Date.now()));
  }
  function activity(){
    if(!unlocked||!idleMs())return;
    if(!host&&expired()){lock();return;}
    if(Date.now()-lastActivity<1000)return;
    lastActivity=Date.now();put('activity',lastActivity);
  }
  function preference(){
    const minutes=byId('accessIdle'),background=byId('accessBackground');
    if(minutes)minutes.value=String(idleMs()/60000);
    if(background)background.checked=get('background')==='1';
  }
  function lock(){
    put('remember',null);put('session',null,true);
    put('epoch',Date.now()+'-'+Math.random());
    setOpen(false);
  }
  function setOpen(next){
    if(unlocked===next) return;
    unlocked=next;
    root.toggleAttribute('data-access-locked',!next);
    if(ready) paint();
    armIdle();
    document.dispatchEvent(new Event(next?'coating:unlocked':'coating:locked'));
  }
  function paint(){
    const current=byId('accessGate');
    if(unlocked){
      current?.close(); current?.remove();
      clearTimeout(timer);
      const mode=byId('accessMode');
      if(mode)mode.textContent=(custom()?'本机自定义口令':'默认访问口令')+' · '+(get('remember')===revision()?'已记住本机':'仅本次会话');
      return;
    }
    byId('accessSettings')?.reset();
    for(const input of document.querySelectorAll('dialog:not(#accessGate) input[type=password]'))input.value='';
    if(host || current)return;
    const d=document.createElement('dialog');
    d.id='accessGate'; d.setAttribute('aria-labelledby','accessTitle');
    d.className='lockbox';
    d.innerHTML=`<form id="accessForm">
      <div class="access-brand"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect width="44" height="44" rx="12" fill="#2563eb"/><g fill="none" stroke="white" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="m9 16 13-7 13 7-13 7zM9 22l13 7 13-7M9 28l13 7 13-7"/></g></svg>涂布工艺助手</div>
      <h1 id="accessTitle">解锁工作台</h1>
      <label for="accessPassword">访问口令</label>
      <input type="password" id="accessPassword" autocomplete="current-password" required maxlength="256" placeholder="请输入访问口令" aria-describedby="accessHint">
      <div class="access-options"><label><input id="accessRemember" type="checkbox">记住本机</label><span>未勾选时仅本次会话有效</span></div>
      <button type="submit" id="accessSubmit">解锁</button>
      <div id="accessHint" role="status" aria-live="polite"></div>
      <small>口令只挡本机界面，不加密页面内容；公开资源仍可下载。</small>
    </form>`;
    d.addEventListener('cancel',e=>e.preventDefault());
    d.addEventListener('close',()=>{if(!unlocked&&d.isConnected&&!d.open)d.showModal();});
    d.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const input=byId('accessPassword'),remember=byId('accessRemember').checked;
      const value=input.value;input.value='';
      verify(value,byId('accessHint'),()=>{
        if(idleMs()){lastActivity=Date.now();put('activity',lastActivity);}
        if(remember && put('remember',revision()))put('session',null,true);
        else put('session',revision(),true);
        setOpen(true);
      });
    };
    document.body.append(d);
    d.showModal();tick();
  }
  function settings(card){
    const panel=document.createElement('section');
    panel.id='accessPanel';panel.className='card';
    panel.innerHTML=`<h2>本机遮罩（访问口令）与空闲锁定</h2><p id="accessMode"></p>
      <p>这是界面遮挡，不是内容加密：口令只限制本机页面访问，公开资源仍可下载，懂技术的人查看源码就能拿到内容。工程保密请使用加密导出或另加访问控制。</p>
      <div class="access-policy">
        <label>空闲自动锁定<select id="accessIdle"><option value="0">关闭</option><option value="5">5 分钟</option><option value="15">15 分钟</option></select></label>
        <label><input id="accessBackground" type="checkbox">切到后台时锁定所有本站页面</label>
        <small>共用设备建议开启。切换标签页或打开系统相册也可能触发后台锁定。</small>
        <span id="accessPolicyStatus" role="status"></span>
      </div>
      <button id="accessExit" type="button">锁定并退出</button>
      <details><summary>修改本机口令或恢复默认口令</summary>
        <form id="accessSettings">
          <label>当前口令<input id="accessCurrent" type="password" required maxlength="256" autocomplete="current-password"></label>
          <label>新口令<input id="accessNew" type="password" maxlength="256" autocomplete="new-password" placeholder="至少 8 个字符，建议用长短语"></label>
          <label>确认新口令<input id="accessConfirm" type="password" maxlength="256" autocomplete="new-password"></label>
          <div><button id="accessChange" type="submit">修改本机口令</button> <button id="accessReset" type="submit">恢复默认口令</button></div>
          <p>本机口令只存于当前浏览器，换设备或清站点数据即失效，不是全局改密；要全局更换需修改默认口令校验值并重新发布。变更后将锁定本浏览器的所有本站页面。恢复默认只需输入当前口令。</p>
          <p role="status" id="accessFeedback"></p>
        </form>
      </details>`;
    card.after(panel);
    byId('accessExit').onclick=lock;
    preference();
    byId('accessIdle').onchange=byId('accessBackground').onchange=e=>{
      if(!unlocked)return;
      const idle=e.target.id==='accessIdle';
      lastActivity=Date.now();
      const ok=idle?put('activity',lastActivity)&&put('idle',e.target.value):
        put('background',e.target.checked?'1':null);
      preference();armIdle();
      byId('accessPolicyStatus').textContent=ok?'已应用到本浏览器。':'无法保存，请检查浏览器存储权限。';
    };
    panel.querySelector('details').ontoggle=e=>{if(!e.target.open)byId('accessSettings').reset();};
    byId('accessSettings').onsubmit=e=>{
      e.preventDefault();
      const restore=e.submitter?.id==='accessReset',next=byId('accessNew').value.trim();
      const feedback=byId('accessFeedback');
      if(!restore && (next.length<8 || next!==byId('accessConfirm').value.trim())){
        feedback.textContent='新口令至少 8 个字符，两次输入须一致。';return;
      }
      const value=byId('accessCurrent').value;
      byId('accessCurrent').value='';
      verify(value,feedback,async()=>{
        const basis=revision(),digest=restore?null:await newRecord(next);
        if(!unlocked||revision()!==basis)return;
        if(!put('custom',digest)){feedback.textContent='本机存储不可用，口令未更改。';return;}
        feedback.textContent=restore?'已恢复默认口令。':'本机口令已更新。';
        lock();
      });
    };
  }
  function mount(){
    ready=true;
    if(!host)window.CoatingNativeBridge?.onLifecycle?.(e=>{
      if(e.type!=='lifecycle')return;
      if(e.state==='pause'&&unlocked&&get('background')==='1')lock();
      if(e.state==='resume')armIdle();
    });
    const admin=document.querySelector('#view-admin .install-card');
    if(admin)settings(admin);
    paint();
    if(host){
      const theme=byId('wsCockpitTheme');
      if(theme)byId('ct_views')?.parentNode.append(theme);
      return;
    }
    const anchor=byId('wsTheme')||byId('wsCockpitTheme');
    if(!anchor)return;
    const b=document.createElement('button');
    b.className='ws-icon-btn'; b.id='accessLock';b.type='button';
    b.title='锁定并退出';b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><span>锁定</span>';
    b.onclick=lock;
    if(root.classList.contains('cockpit-page')){
      const bar=byId('ct_views')?.parentNode;
      if(bar){bar.append(anchor,b);return;}
    }
    anchor.after(b);
  }
  for(const name of ['pointerdown','keydown','input','wheel','touchmove']){
    document.addEventListener(name,activity,{capture:true,passive:true});
  }
  if(host){
    // 只读父页面状态。单向通知，不发送凭证、不回发、不导航。
    const sync=()=>setOpen(host.unlocked);
    const source=parent.document;
    for(const name of ['coating:locked','coating:unlocked']){
      source.addEventListener(name,sync);
      window.addEventListener('pagehide',()=>source.removeEventListener(name,sync));
      window.addEventListener('pageshow',()=>{source.addEventListener(name,sync);sync();});
    }
  }else{
    if(grant()&&expired())lock();
    armIdle();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&unlocked&&get('background')==='1')lock();
      else armIdle();
    });
    window.addEventListener('storage',e=>{
      if(e.key===prefix+'idle'||e.key===prefix+'background'){preference();armIdle();return;}
      if(e.key===prefix+'activity'){lastActivity=Number(get('activity'))||0;return;}
      if(e.key===prefix+'attempts'){temporary=null;tick();}
      else if(e.key===null||['custom','epoch','remember'].includes(e.key?.slice(prefix.length)) && e.key.startsWith(prefix))
        setOpen(grant()&&!expired());
    });
    window.addEventListener('pageshow',e=>{if(e.persisted)setOpen(grant()&&!expired());});
  }
  // 装配在方案 A 顶栏生成之后。
  if(document.readyState==='complete') mount();
  else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
