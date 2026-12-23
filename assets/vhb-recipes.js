// 三层供胶规格库。只保存输入，不保存结果、工程标识或其他工具的数据。
(() => {
  'use strict';
  const key = 'vhb.three-layer.recipes.v1';
  const layers = [0, 1, 2];
  const keys = ['width', 'speed', ...['h', 'n', 'd', 'c', 'r', 'a', 'g'].flatMap(s => layers.map(i => s + i))];
  const all = ['mode', 'basis', ...keys];
  const listeners = new WeakMap();
  const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const validName = n => typeof n === 'string' && n === n.trim() && n.length > 0 && n.length <= 64 && !/[\x00-\x1f\x7f]/.test(n);
  const minimum = k => /^(width|speed|g\d)$/.test(k) ? 0.001 : /^[dcr]/.test(k) ? 0.000001 : 0;
  const valid = (k,v) => typeof v === 'string' && (v === '' || (v.length <= 70 &&
    /^-?(?:\d+|\d*\.\d+)(?:[Ee][+-]?\d+)?$/.test(v) && Number.isFinite(+v) && +v >= minimum(k)));
  const params = read => ({
    mode: read('mode'), basis: read('basis'), values: Object.fromEntries(keys.map(k => [k, read(k)]))
  });
  const validMode = p => ['reverse','pump','direct'].includes(p.mode) && ['wet','cured'].includes(p.basis);
  const encode = recipes => JSON.stringify({ format:'VHB-3L', version:1, recipes }, null, 2);
  function decode(raw) {
    const doc = JSON.parse(raw);
    if (doc?.format !== 'VHB-3L' || doc.version !== 1 || !Array.isArray(doc.recipes)) throw Error('备份格式不符');
    const seen = new Set();
    return doc.recipes.map(item => {
      if (!validName(item?.name) || seen.has(item.name)) throw Error('名称无效或重复');
      seen.add(item.name);
      const p = item.params;
      if (!p?.values || !validMode(p) || !keys.every(k => valid(k,p.values[k]))) throw Error('配方参数无效');
      return {name:item.name, params:params(k => k === 'mode' || k === 'basis' ? p[k] : p.values[k])};
    });
  }
  function missing(p) {
    const groups = p.mode === 'direct' ? ['a'] : p.mode === 'pump' ? ['n','d','c'] :
      p.basis === 'cured' ? ['h','d','c','r'] : ['h','d','c'];
    return ['width','speed', ...['g',...groups].flatMap(s => layers.map(i => s+i))].some(k => p.values[k] === '');
  }
  function label(p) {
    const v = p.values;
    const title = p.mode === 'reverse' ? (p.basis === 'wet' ? '湿厚 ' : '成品 ') +
      layers.map(i => v['h'+i] || '—').join('/') + ' μm' : p.mode === 'pump' ? '泵速算湿厚' : '实测流量';
    return title + ' · ' + (v.width || '—') + ' mm · ' + (v.speed || '—') + ' m/min';
  }
  function merge(base, incoming) {
    const map = new Map(base.map(r => [r.name,r]));
    let added = 0, renamed = 0;
    for (const entry of incoming) {
      let name = entry.name, i = 1;
      while (map.has(name) && !equal(map.get(name).params,entry.params)) {
        const suffix = '（导入' + i++ + '）';
        name = entry.name.slice(0,64-suffix.length) + suffix;
      }
      if (map.has(name)) continue;
      map.set(name,{name,params:entry.params});
      added++;
      if (name !== entry.name) renamed++;
    }
    return {items:Array.from(map.values()),added,renamed};
  }

  // 存储不可用时，切换工具再返回也可导出本页暂存的配方。
  let temporary = null;
  function mount(host, form, defaults) {
    const field = k => form.querySelector('[data-key="' + k + '"]');
    const get = () => params(k => field(k).value);
    const initial = params(k => String(defaults?.[k] ?? field(k).value));
    host.innerHTML = `
      <section class="vhb-library" aria-labelledby="vhb-title">
        <div class="vhb-row">
          <strong id="vhb-title">三层供胶配方 <small id="vhb-count"></small></strong>
          <div class="vhb-row">
            <a id="vhb-cloud" href="https://vhb-private-recipes.jack-jack-8260.chatgpt.site/" target="_blank" rel="noopener noreferrer">个人云版 ↗</a>
            <button type="button" id="vhb-manage" aria-controls="vhb-extras" aria-expanded="false">管理与备份 ▾</button>
          </div>
        </div>
        <div class="vhb-entry">
          <label>调用配方<select id="vhb-recipes"></select></label>
          <label>配方名称<input id="vhb-recipeName" type="text" maxlength="64" autocomplete="off" placeholder="填写规格代号"></label>
          <button type="button" id="vhb-save" class="vhb-primary">保存配方</button>
        </div>
        <p id="vhb-status" role="status"></p>
        <p id="vhb-storageError" role="alert" hidden></p>
        <p>本页只保存在当前浏览器。个人云版仅限站主登录，电脑和手机须使用同一 ChatGPT 账号。</p>
        <p>迁移已有配方，请从“管理与备份”导出全部，再到云版导入。请只填写非涉密数据。</p>
        <div id="vhb-extras" hidden>
          <div class="vhb-row">
            <button type="button" id="vhb-resetRecipe">新建配方</button>
            <button type="button" id="vhb-backup">导出全部</button>
            <button type="button" id="vhb-restore">导入配方</button>
            <button type="button" id="vhb-remove" disabled>删除所选</button>
            <input id="vhb-backupFile" type="file" aria-label="选择配方备份文件" accept=".json,application/json" hidden>
          </div>
          <p>备份为未加密的配方库文件，兼容单文件版。导入时同名同内容自动跳过，同名不同内容改名保留。更换设备或清理浏览器数据前请先导出。</p>
        </div>
        <dialog id="vhb-confirmRecipe" aria-labelledby="vhb-question" aria-describedby="vhb-explain">
          <strong id="vhb-question"></strong><p id="vhb-explain"></p>
          <div class="vhb-row"><button type="button" id="vhb-cancel" autofocus>取消</button>
          <button type="button" class="vhb-primary" id="vhb-accept">确定</button></div>
        </dialog>
      </section>`;
    const style = document.createElement('style');
    style.textContent = `
      .vhb-library{min-width:0;box-sizing:border-box;padding:12px 14px;border:1px solid #d3e3f7;border-radius:12px;background:#f4f8ff;color:#18375b;line-height:1.55;overflow-wrap:anywhere;font-size:14px}
      .vhb-library [hidden]{display:none!important}
      .vhb-library .vhb-row{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
      .vhb-library > .vhb-row:first-child{justify-content:space-between}
      .vhb-library #vhb-cloud{display:inline-flex;align-items:center;box-sizing:border-box;padding:7px 10px;border:1px solid #a4c5ec;border-radius:7px;font-size:13px;font-weight:600;color:#11549f;background:#e7f1ff;text-decoration:none}
      .vhb-library #vhb-cloud:is(:hover,:focus-visible){text-decoration:underline;background:#d8eaff}
      .vhb-library small{font-weight:400;color:#526d8e;margin-left:5px}
      .vhb-library .vhb-entry{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;align-items:end;gap:8px;margin-top:7px}
      .vhb-library .vhb-entry label{display:block;min-width:0;margin:0;color:#385578;font-size:13px}
      .vhb-library .vhb-entry :is(select,input),.vhb-library button{box-sizing:border-box;background:#fff;color:#1b518b;border:1px solid #bed1eb;border-radius:7px;font:inherit;padding:7px 10px;min-width:0;max-width:100%;margin:0}
      .vhb-library .vhb-entry :is(select,input){height:38px;width:100%;display:block;margin:4px 0 0;text-align:left;text-overflow:ellipsis;font-size:15px}
      .vhb-library button{cursor:pointer;width:auto;font-size:13px;font-weight:600}
      .vhb-library button.vhb-primary{background:#165bb6;color:white;border-color:#165bb6;min-height:38px}
      .vhb-library button:hover:enabled{border-color:#2172cc;filter:brightness(.95)}
      .vhb-library button:disabled{opacity:.48;cursor:default}
      .vhb-library p{font-size:12px;color:#4b6584;margin:6px 0 0;line-height:1.55}
      .vhb-library #vhb-status{color:#124f97;font-size:13px}
      .vhb-library #vhb-status[data-warn=true],.vhb-library #vhb-storageError{color:#974015}
      .vhb-library #vhb-extras{border-top:1px solid #cfdef1;margin-top:10px;padding-top:10px}
      .vhb-library #vhb-remove{color:#a13227}
      .vhb-library dialog{background:white;color:#173652;box-sizing:border-box;border:none;border-radius:12px;width:min(92%,410px);padding:20px;margin:auto;overflow-wrap:anywhere}
      .vhb-library dialog::backdrop{background:#10294766}
      .vhb-library dialog p{white-space:pre-line;margin:12px 0 18px;font-size:14px}
      .vhb-library dialog .vhb-row{justify-content:flex-end}
      .vhb-library button.vhb-danger{background:#a13227;border-color:#a13227}
      @media(max-width:620px){.vhb-library{padding:10px}.vhb-library .vhb-entry{grid-template-columns:minmax(0,1fr) auto}.vhb-library .vhb-entry label:first-child{grid-column:1/-1}.vhb-library .vhb-entry :is(select,input){font-size:16px}}
    `;
    host.prepend(style);
    const root = host.querySelector('.vhb-library');
    const el = id => root.querySelector('#vhb-' + id);
    const current = () => host.contains(root) && form.contains(width);
    const width = field('width');
    let library = temporary || [], selected = '', baseline = initial;
    const find = name => library.find(r => r.name === name);
    const nameValue = () => el('recipeName').value.trim();
    const dirty = () => nameValue() !== selected || !equal(get(),baseline) || keys.some(k => field(k).validity.badInput);
    function tell(message, warn=false) {
      el('status').textContent = message;
      el('status').dataset.warn = String(warn);
    }
    function ask(title, explain, action, danger=false) {
      const box = el('confirmRecipe');
      if (box.open || !current()) return Promise.resolve(false);
      el('question').textContent = title;
      el('explain').textContent = explain;
      el('accept').textContent = action;
      el('accept').classList.toggle('vhb-danger',danger);
      box.returnValue = 'cancel';
      return new Promise(resolve => {
        el('cancel').onclick = () => box.close('cancel');
        el('accept').onclick = () => box.close('ok');
        box.onclose = () => resolve(current() && box.returnValue === 'ok');
        box.showModal();
      });
    }
    function controls() {
      el('save').textContent = selected ? (nameValue() === selected ? '更新配方' : '另存配方') : '保存配方';
      el('remove').disabled = !find(selected);
      el('backup').disabled = !library.length;
    }
    function list() {
      const select = el('recipes');
      select.replaceChildren(new Option(library.length ? '新建配方（初始值）' : '暂无配方，填写后保存',''));
      for (const item of library) {
        select.add(new Option(item.name + (missing(item.params) ? '（待补）' : '') + ' · ' + label(item.params),item.name));
      }
      select.value = find(selected) ? selected : '';
      el('count').textContent = (temporary ? '本页暂存 ' : '本机已存 ') + library.length + ' 份';
      controls();
    }
    function warnLocal() {
      temporary = library;
      el('storageError').hidden = false;
      el('storageError').textContent = '本机存储不可用或数据无法读取，原数据已保留。本页修改仅暂存，请在刷新或关闭前导出配方。';
    }
    function sync() {
      if (temporary) return;
      try {
        const raw = localStorage.getItem(key);
        const latest = raw === null ? [] : decode(raw);
        if (!equal(library,latest)) { library = latest; list(); }
      } catch { warnLocal(); list(); }
    }
    function write(items) {
      if (!temporary) {
        try {
          const raw = encode(items);
          localStorage.setItem(key,raw);
          if (localStorage.getItem(key) !== raw) throw Error('未能确认写入');
        } catch { warnLocal(); }
      }
      library = items;
      if (temporary) temporary = items;
    }
    function updateStatus() {
      controls();
      if (dirty()) tell('当前输入尚未存入配方库。' + (selected ? '更改名称即可另存。' : '填写名称后可保存。'),true);
      else if (selected) tell('正在使用「' + selected + '」 · ' + label(baseline));
      else tell('填写参数并命名后保存，下次可从列表调用。');
    }
    async function load(name) {
      el('recipes').value = find(selected) ? selected : '';
      if (dirty() && !await ask('放弃当前未保存的修改？',name ? '调用「'+name+'」会替换当前工具输入。' : '新建配方会恢复初始值。',name ? '继续调用' : '继续新建')) return;
      sync();
      const item = find(name);
      if (name && !item) return tell('该配方已不存在，请重新选择。',true);
      const p = item ? item.params : initial;
      const value = k => k === 'mode' || k === 'basis' ? p[k] : p.values[k];
      // 全部写入成功再通知主计算器，避免按混合参数计算或保存草稿。
      const prev = all.map(k => field(k).value);
      for (const k of all) field(k).value = value(k);
      if (all.some(k => field(k).value !== value(k))) {
        all.forEach((k,i) => { field(k).value = prev[i]; });
        return tell('配方与当前工具的字段不匹配，页面输入已保留。', true);
      }
      selected = name;
      el('recipeName').value = name;
      baseline = get();
      list();
      width.dispatchEvent(new Event('input',{bubbles:true}));
      if (item) tell('已调用「'+name+'」'+(missing(p) ? '，请补全缺少的参数。' : ' · '+label(p)),missing(p));
      else tell('已恢复初始值，可填写新配方。');
    }
    async function save() {
      const name = nameValue();
      if (!validName(name)) { tell('请填写有效配方名称，最多 64 个字符。',true); el('recipeName').focus(); return; }
      const p = get();
      if (!validMode(p)) return tell('请检查计算方式和厚度类型。',true);
      const bad = keys.find(k => field(k).validity.badInput || !valid(k,p.values[k]));
      if (bad) {
        const input = field(bad);
        const title = input.getAttribute('aria-label') || input.labels?.[0]?.textContent || '当前参数';
        tell('请检查「'+title+'」，最小值为 '+minimum(bad)+'。',true);
        input.focus(); return;
      }
      sync();
      const old = find(name);
      if (old && !equal(old.params,p)) {
        if (!await ask('更新同名配方？','「'+name+'」的原参数将被替换。\n原配方　'+label(old.params)+'\n新配方　'+label(p)+'\n如需保留原配方，请取消后改用新名称。','确认更新')) return;
        sync();
        if (!equal(old,find(name))) return tell('配方已在其他页面更改，请核对后保存。',true);
      }
      write([{name,params:p}, ...library.filter(r => r.name !== name)]);
      selected = name; baseline = p; el('recipeName').value = name;
      list();
      tell((temporary ? '已暂存' : old ? '已更新' : '已保存')+'「'+name+'」'+(missing(p) ? '。部分参数为空，已标记待补。' : ' · '+label(p)),!!temporary || missing(p));
    }
    async function removeSelected() {
      sync();
      const old = find(selected);
      if (!old || !await ask('删除「'+old.name+'」？','仅删除所选配方，保留当前工具输入。删除后可用备份恢复。','确认删除',true)) return;
      sync();
      if (!equal(old,find(selected))) return tell('配方已更改，请重新核对。',true);
      write(library.filter(r => r.name !== old.name));
      selected = ''; baseline = initial; list();
      tell('已从列表删除「'+old.name+'」，当前输入仍保留。');
    }
    function backup() {
      sync();
      if (!library.length) return tell('请先保存一份配方。',true);
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([encode(library)],{type:'application/json;charset=utf-8'}));
      link.href = url;
      link.download = 'VHB-配方-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.json';
      root.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url),30000);
      tell('已请求导出 '+library.length+' 份配方，请核对下载文件。'+(dirty() ? '未保存的修改不在备份中。' : ''),dirty());
    }
    async function restore(file) {
      if (!file) return;
      let incoming;
      try {
        if (file.size > 16*1024*1024) throw Error('文件过大');
        incoming = decode((await file.text()).replace(/^\uFEFF/,''));
      } catch { tell('请选择本工具导出的有效配方备份（不超过 16 MB）。原配方未变更。',true); return; }
      if (!current()) return;
      sync();
      const before = library;
      const {items,added,renamed} = merge(before,incoming);
      if (!added) return tell('没有新配方，重复配方已跳过。');
      if (!await ask('导入 '+added+' 份配方？','其中 '+renamed+' 份同名配方将自动改名，'+(incoming.length-added)+' 份重复配方将跳过。现有配方和当前输入均保留。','导入')) return;
      sync();
      if (!equal(before,library)) return tell('配方列表已更改，请重新导入。',true);
      write(items); list();
      tell((temporary ? '本页已暂存 ' : '已导入 ')+added+' 份，自动改名 '+renamed+' 份。请从列表中选择。',!!temporary);
    }
    el('save').onclick = save;
    el('recipeName').oninput = updateStatus;
    el('recipeName').onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); }
    };
    el('recipes').onfocus = sync;
    el('recipes').onchange = e => load(e.target.value);
    el('resetRecipe').onclick = () => load('');
    el('remove').onclick = removeSelected;
    el('manage').onclick = () => {
      const open = el('extras').hidden;
      el('extras').hidden = !open;
      el('manage').setAttribute('aria-expanded', String(open));
      el('manage').textContent = '管理与备份 '+(open ? '▴' : '▾');
    };
    el('backup').onclick = backup;
    el('restore').onclick = () => el('backupFile').click();
    el('backupFile').onchange = e => { const file = e.target.files[0]; e.target.value = ''; restore(file); };
    for (const type of ['input','change']) root.addEventListener(type,e => e.stopPropagation());
    // 计算表单节点可跨工具复用，重新挂载时清除旧监听。
    const old = listeners.get(form);
    if (old) form.removeEventListener('input',old);
    function onField(e) {
      if (!current()) { form.removeEventListener('input',onField); listeners.delete(form); return; }
      if (all.includes(e.target.dataset.key)) updateStatus();
    }
    listeners.set(form,onField);
    form.addEventListener('input',onField);
    if (temporary) warnLocal(); else sync();
    list(); updateStatus();
  }
  window.VhbRecipes = {mount};
})();
