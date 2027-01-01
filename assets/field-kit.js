/* V17.13.0 现场工具：本机私有材料、工况预设、计算单 PNG。纯离线，动态文本一律 textContent。 */
(() => {
  'use strict';
  const MAT_STORE = 'coating.local.materials.v1713';
  const PRESET_STORE = 'coating.calc.presets.v1713';
  const ONLINE_STORE = 'coating.online.custom.v1712';
  const KINDS = ['溶剂', '树脂', '助剂', '固化剂', '填料', '颜料', '膜材', '其他'];
  const PREFERRED = ['coat', 'slotwetpump', 'coatselect', 'drying', 'oven', 'solvmix', 'pump', 'slot', 'solid', 'units', 'anilox', 'aniloxmesh'];
  const RHO_KEYS = ['rho', 'rho0', 'wetRho', 'rhoW', 'rhoWet'];
  const SOLID_KEYS = ['solid', 'c0'];
  const VISC_KEYS = ['visc'];
  const BP_KEYS = ['bp'];
  const MW_KEYS = ['mw'];
  const FP_KEYS = ['fp'];
  let lastPng = '';
  let lastPngName = '';
  let loadedPreset = '';

  const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id));
  function add(host, tag, text, cls) {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    host.appendChild(e);
    return e;
  }
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.tid);
    toast.tid = setTimeout(() => el.classList.remove('show'), 2400);
  }
  function clip(text, n) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function utc8Parts(d = new Date()) {
    const shifted = new Date(d.getTime() + 8 * 3600 * 1000);
    const iso = shifted.toISOString();
    return {
      stamp: iso.slice(0, 10).replace(/-/g, '') + '-' + iso.slice(11, 16).replace(':', ''),
      label: iso.slice(0, 10) + ' ' + iso.slice(11, 16) + ' UTC+8'
    };
  }
  function parseNum(value) {
    if (value == null || value === '') return undefined;
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    const m = String(value).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    if (!m) return undefined;
    const n = Number(m[0]);
    return Number.isFinite(n) ? n : undefined;
  }
  function ls() {
    try { if (typeof window !== 'undefined' && window.localStorage) return window.localStorage; } catch {}
    try { if (typeof localStorage !== 'undefined') return localStorage; } catch {}
    return null;
  }
  function readJson(key, fallback) {
    try {
      const raw = ls()?.getItem(key);
      if (!raw) return fallback;
      const data = JSON.parse(raw);
      return data == null ? fallback : data;
    } catch {
      return fallback;
    }
  }
  function writeJson(key, value) {
    try {
      const store = ls();
      if (!store) return false;
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function readMaterials() {
    const list = readJson(MAT_STORE, []);
    return Array.isArray(list) ? list.filter(x => x && x.id && x.name) : [];
  }
  function writeMaterials(list) {
    return writeJson(MAT_STORE, list.slice(0, 300));
  }
  function kvOf(item) {
    const kv = [];
    const push = (k, v, unit) => {
      if (v == null || v === '') return;
      kv.push([k, unit ? v + ' ' + unit : String(v)]);
    };
    push('分类', item.kind);
    push('牌号或厂家', item.grade);
    push('CAS', item.cas);
    push('质量固含', item.solid, 'wt%');
    push('密度', item.rho, 'g/cm³（颗粒/液体密度，非松装密度）');
    push('黏度', item.visc, 'mPa·s');
    push('沸点', item.bp, '℃');
    push('闪点', item.fp, '℃');
    push('分子量', item.mw, 'g/mol');
    if (item.note) kv.push(['备注/批次实测', String(item.note)]);
    return kv;
  }
  function toLocalRow(item) {
    const kv = kvOf(item);
    return {
      id: item.id,
      kind: item.kind || '其他',
      name: String(item.name),
      alias: String(item.grade || ''),
      cas: String(item.cas || ''),
      mfr: String(item.grade || '本机私有录入'),
      cat: item.kind || '其他',
      grade: String(item.grade || ''),
      use: '本机手工录入，仅保存在当前设备。',
      limit: '本机私有录入 · 仅保存在当前设备，绝不上传。计算前请按当批 SDS / TDS 与实测复核。密度按颗粒/液体密度填写，勿与松装密度混用。',
      properties: kv.slice(0, 3).map(([k, v]) => k + ' ' + v).join(' · '),
      kv,
      source: '本机私有录入',
      customLocal: true,
      rho: parseNum(item.rho),
      solid: parseNum(item.solid),
      visc: parseNum(item.visc),
      vis: parseNum(item.visc),
      bp: parseNum(item.bp),
      fp: parseNum(item.fp),
      mw: parseNum(item.mw),
      note: String(item.note || '')
    };
  }
  function customRows() {
    return readMaterials().map(toLocalRow);
  }
  function refreshChem() {
    const q = $('chemQ');
    if (q) q.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function saveMaterial(item) {
    const name = String(item.name || '').trim();
    if (!name) return { ok: false, error: '请填写材料名称。' };
    const kind = KINDS.includes(item.kind) ? item.kind : '其他';
    const rec = {
      id: item.id || ('local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)),
      name,
      kind,
      grade: String(item.grade || '').trim(),
      cas: String(item.cas || '').trim(),
      solid: item.solid === '' || item.solid == null ? '' : String(item.solid).trim(),
      rho: item.rho === '' || item.rho == null ? '' : String(item.rho).trim(),
      visc: item.visc === '' || item.visc == null ? '' : String(item.visc).trim(),
      bp: item.bp === '' || item.bp == null ? '' : String(item.bp).trim(),
      fp: item.fp === '' || item.fp == null ? '' : String(item.fp).trim(),
      mw: item.mw === '' || item.mw == null ? '' : String(item.mw).trim(),
      note: String(item.note || '').trim(),
      tag: '本机私有录入',
      savedAt: Date.now()
    };
    const list = readMaterials().filter(x => x.id !== rec.id);
    list.unshift(rec);
    if (!writeMaterials(list)) return { ok: false, error: '本机存储写入失败。' };
    return { ok: true, rec };
  }
  function removeMaterial(id) {
    writeMaterials(readMaterials().filter(x => x.id !== id));
    refreshChem();
  }
  function findLocal(id) {
    return readMaterials().find(x => x.id === id) || null;
  }

  function kvLookup(r, names) {
    const rows = Array.isArray(r?.kv) ? r.kv : [];
    for (const [k, v] of rows) {
      if (names.some(n => String(k).includes(n))) {
        const n = parseNum(v);
        if (n != null) return n;
      }
    }
    return undefined;
  }
  function extractProps(r) {
    const rho = parseNum(r?.rho) ?? kvLookup(r, ['密度', '比重']);
    const solid = parseNum(r?.solid) ?? parseNum(r?.nv) ?? kvLookup(r, ['固含', '不挥发']);
    const visc = parseNum(r?.visc) ?? parseNum(r?.vis) ?? kvLookup(r, ['黏度', '粘度']);
    const bp = parseNum(r?.bp) ?? kvLookup(r, ['沸点']);
    const fp = parseNum(r?.fp) ?? kvLookup(r, ['闪点']);
    const mw = parseNum(r?.mw) ?? kvLookup(r, ['分子量', '摩尔质量']);
    return { rho, solid, visc, bp, fp, mw };
  }
  function tools() {
    return Object.fromEntries((window.CALCS || []).map(c => [c.id, c]));
  }
  function fieldOf(calc, keys) {
    return (calc?.fields || []).find(f => keys.includes(f.k));
  }
  function mapValues(calc, props, material) {
    const values = {};
    const put = (keys, num, transform) => {
      if (num == null) return;
      const f = fieldOf(calc, keys);
      if (!f) return;
      let v = transform ? transform(num, f) : num;
      if (v == null || v === '') return;
      if (f.min != null && Number(v) < f.min) return;
      if (f.max != null && Number(v) > f.max) return;
      values[f.k] = v;
    };
    put(RHO_KEYS, props.rho);
    if (material?.kind === '溶剂') put(['rhoS'], props.rho);
    put(SOLID_KEYS, props.solid, (n, f) => {
      if (f.max != null && f.max <= 1 && n > 1) return n / 100;
      return n;
    });
    put(VISC_KEYS, props.visc);
    put(BP_KEYS, props.bp);
    put(MW_KEYS, props.mw);
    put(FP_KEYS, props.fp);
    return values;
  }
  function candidateTools(material) {
    const props = extractProps(material);
    const all = window.CALCS || [];
    const ranked = [];
    for (const id of PREFERRED) {
      const calc = all.find(c => c.id === id);
      if (!calc) continue;
      const values = mapValues(calc, props, material);
      ranked.push({ calc, values, usable: Object.keys(values).length > 0 });
    }
    for (const calc of all) {
      if (PREFERRED.includes(calc.id)) continue;
      const values = mapValues(calc, props, material);
      if (Object.keys(values).length) ranked.push({ calc, values, usable: true });
    }
    return { props, ranked };
  }
  function currentFieldMap(calc) {
    const form = $('calcForm');
    const out = {};
    if (!form || !calc) return out;
    for (const f of calc.fields) {
      const el = form.querySelector('[data-key="' + f.k + '"]');
      if (el) out[f.k] = el.value;
    }
    return out;
  }
  function applyMapped(calcId, values, material) {
    const api = window.CoatingLinkApi;
    const calc = tools()[calcId];
    if (!calc) return;
    if (api?.open) api.open(calcId);
    const before = currentFieldMap(calc);
    const patch = {};
    for (const [k, v] of Object.entries(values)) {
      if (v === '' || v == null) continue;
      patch[k] = v;
    }
    if (api?.apply) api.apply(patch);
    else {
      const form = $('calcForm');
      for (const [k, v] of Object.entries(patch)) {
        const el = form?.querySelector('[data-key="' + k + '"]');
        if (el) el.value = v;
      }
      form?.querySelector('[data-key]')?.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const after = currentFieldMap(calc);
    const updated = Object.keys(patch).map(k => {
      const f = calc.fields.find(x => x.k === k);
      return (f?.label || k) + '＝' + after[k];
    });
    const retained = calc.fields.filter(f => !(f.k in patch) && before[f.k] != null && String(before[f.k]) !== '')
      .map(f => f.label + '＝' + before[f.k]);
    const missing = ['rho', 'solid', 'visc', 'bp', 'fp', 'mw'].filter(k => extractProps(material)[k] == null);
    showTransferNote(material, updated, retained, missing);
    toast('已带入「' + (material.name || '') + '」可解析物性');
  }
  function showTransferNote(material, updated, retained, missing) {
    const host = $('materialLink');
    if (!host) return;
    host.hidden = false;
    let notes = host.querySelector('.mat-notes');
    if (!notes) {
      notes = add(host, 'div', null, 'mat-notes');
      notes.setAttribute('aria-live', 'polite');
    }
    const box = add(notes, 'div', null, 'field-kit-transfer');
    add(box, 'p', (material.customLocal ? '本机私有录入' : material.customOnline ? '本机联网收藏' : '自定义材料') + ' · ' + material.name, 'mat-transfer-updated');
    add(box, 'p', '本次更新字段：' + (updated.join('；') || '无') + '。', 'mat-transfer-updated');
    add(box, 'p', '仍保留用户原值的字段：' + (retained.slice(0, 12).join('；') || '无') + (retained.length > 12 ? ' 等' : '') + '。缺失物性未按 0 覆盖。', 'mat-transfer-keep');
    if (missing.length) add(box, 'p', '未解析到的物性：' + missing.join('、') + '，对应输入保持原值。', 'muted');
  }
  function openImportDialog(material) {
    closeDialog();
    const { props, ranked } = candidateTools(material);
    const dlg = add(document.body, 'dialog', null, 'field-kit-dialog');
    dlg.id = 'fieldKitImportDialog';
    dlg.addEventListener('close', () => dlg.remove());
    add(dlg, 'strong', '带入计算器 · ' + material.name);
    add(dlg, 'p', '仅写入已填或可解析的数值物性。缺失字段留空，不按 0 覆盖当前输入。', 'muted');
    const bits = [];
    if (props.rho != null) bits.push('密度 ' + props.rho + ' g/cm³');
    if (props.solid != null) bits.push('固含 ' + props.solid + ' wt%');
    if (props.visc != null) bits.push('黏度 ' + props.visc + ' mPa·s');
    if (props.bp != null) bits.push('沸点 ' + props.bp + ' ℃');
    if (props.fp != null) bits.push('闪点 ' + props.fp + ' ℃');
    if (props.mw != null) bits.push('分子量 ' + props.mw + ' g/mol');
    add(dlg, 'p', bits.length ? '可带入：' + bits.join(' · ') : '当前没有可解析的数值物性，带入后各字段将保持原值。', 'field-kit-props');
    const usable = ranked.filter(x => x.usable);
    const select = add(add(dlg, 'label', '目标计算器'), 'select');
    select.id = 'fieldKitImportTool';
    select.setAttribute('aria-label', '选择目标计算器');
    const list = usable.length ? usable : ranked.slice(0, 8);
    for (const item of list) {
      const opt = add(select, 'option', item.calc.name.split(' · ')[0] + (item.usable ? '' : ' · 无匹配字段'));
      opt.value = item.calc.id;
    }
    const bar = add(dlg, 'div', null, 'field-kit-bar');
    const ok = add(bar, 'button', '确认带入', 'field-kit-primary');
    ok.type = 'button';
    ok.id = 'fieldKitImportConfirm';
    ok.onclick = () => {
      const chosen = list.find(x => x.calc.id === select.value) || list[0];
      dlg.close();
      if (chosen) applyMapped(chosen.calc.id, chosen.values, material);
    };
    const cancel = add(bar, 'button', '取消');
    cancel.type = 'button';
    cancel.onclick = () => dlg.close();
    dlg.showModal();
  }

  function closeDialog() {
    document.querySelectorAll('dialog.field-kit-dialog[open]').forEach(d => d.close());
  }
  function fieldInput(form, key, label, type, value, hint) {
    const wrap = add(form, 'label', null, 'field-kit-field');
    add(wrap, 'span', label);
    const input = add(wrap, type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input');
    input.name = key;
    input.id = 'fieldKit-' + key;
    if (type === 'select') {
      for (const k of KINDS) add(input, 'option', k).value = k;
      input.value = KINDS.includes(value) ? value : '其他';
    } else {
      if (type !== 'textarea') input.type = type || 'text';
      input.value = value == null ? '' : String(value);
      if (type === 'number') {
        input.step = 'any';
        input.inputMode = 'decimal';
      }
    }
    if (hint) add(wrap, 'small', hint);
    return input;
  }
  function openMaterialForm(existing) {
    closeDialog();
    const dlg = add(document.body, 'dialog', null, 'field-kit-dialog');
    dlg.id = 'fieldKitMaterialDialog';
    dlg.addEventListener('close', () => dlg.remove());
    add(dlg, 'strong', existing ? '编辑本机材料' : '录入本机材料');
    add(dlg, 'p', '仅保存在当前设备，绝不上传。密度请填颗粒密度或液体密度，不要填松装密度。', 'mat-warning');
    const form = add(dlg, 'form', null, 'field-kit-form');
    form.id = 'fieldKitMaterialForm';
    fieldInput(form, 'name', '材料名称（必填）', 'text', existing?.name || '');
    fieldInput(form, 'kind', '分类', 'select', existing?.kind || '树脂');
    fieldInput(form, 'grade', '牌号或厂家', 'text', existing?.grade || '');
    fieldInput(form, 'cas', 'CAS 号', 'text', existing?.cas || '');
    fieldInput(form, 'solid', '质量固含（wt%）', 'number', existing?.solid || '');
    fieldInput(form, 'rho', '密度（g/cm³）', 'number', existing?.rho || '', '颗粒密度或液体密度，勿填松装密度');
    fieldInput(form, 'visc', '黏度（mPa·s）', 'number', existing?.visc || '');
    fieldInput(form, 'bp', '沸点（℃）', 'number', existing?.bp || '');
    fieldInput(form, 'fp', '闪点（℃）', 'number', existing?.fp || '');
    fieldInput(form, 'mw', '分子量（g/mol）', 'number', existing?.mw || '');
    fieldInput(form, 'note', '备注 / 批次实测说明', 'textarea', existing?.note || '');
    const err = add(form, 'p', '', 'field-kit-error');
    err.id = 'fieldKitMaterialError';
    const bar = add(form, 'div', null, 'field-kit-bar');
    const save = add(bar, 'button', existing ? '保存修改' : '保存到本机', 'field-kit-primary');
    save.type = 'submit';
    save.id = 'fieldKitMaterialSave';
    const cancel = add(bar, 'button', '取消');
    cancel.type = 'button';
    cancel.onclick = () => dlg.close();
    form.addEventListener('submit', e => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      if (existing?.id) data.id = existing.id;
      const result = saveMaterial(data);
      if (!result.ok) {
        err.textContent = result.error;
        return;
      }
      dlg.close();
      toast(existing ? '已更新本机私有材料' : '已保存本机私有材料');
      const q = $('chemQ');
      if (q) {
        q.value = result.rec.name;
        refreshChem();
      }
    });
    dlg.showModal();
    $('fieldKit-name')?.focus();
  }

  function decorateCard(card, r) {
    if (!card || !r || card.querySelector('.field-kit-card-actions')) return;
    if (!(r.customLocal || r.customOnline)) return;
    const box = add(card, 'div', null, 'mat-actions field-kit-card-actions');
    const bring = add(box, 'button', '带入计算器');
    bring.type = 'button';
    bring.onclick = () => openImportDialog(r);
    if (r.customLocal) {
      const edit = add(box, 'button', '编辑本机材料');
      edit.type = 'button';
      edit.onclick = () => openMaterialForm(findLocal(r.id) || r);
      const del = add(box, 'button', '删除本机材料');
      del.type = 'button';
      del.onclick = () => {
        if (!window.confirm('删除本机私有材料「' + r.name + '」？此操作仅影响当前设备。')) return;
        removeMaterial(r.id);
        toast('已删除本机私有材料');
      };
    }
  }
  function afterChemRender(panel) {
    if (typeof document === 'undefined') return;
    ensureAddButton();
    const host = panel || $('chemPanel');
    if (!host) return;
    host.querySelectorAll('.mat-item').forEach(card => {
      const name = card.querySelector('h3')?.textContent || '';
      const local = customRows().find(r => r.name === name && card.textContent.includes('本机私有录入'));
      if (local) {
        decorateCard(card, local);
        return;
      }
      const online = (window.OnlineSearch?.customRows?.() || []).find(r => r.name === name && card.textContent.includes('本机联网收藏'));
      if (online) decorateCard(card, online);
    });
  }
  function ensureAddButton() {
    const bar = document.querySelector('.chem-search-actions');
    if (!bar) return;
    let btn = $('fieldKitAddBtn');
    if (!btn) {
      btn = add(bar, 'button', '+ 录入本机材料');
      btn.type = 'button';
      btn.id = 'fieldKitAddBtn';
      const online = $('chemOnlineBtn');
      if (online) bar.insertBefore(btn, online);
    }
    if (btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => openMaterialForm(null));
  }

  function readPresets() {
    const data = readJson(PRESET_STORE, { calc: {}, process: [] });
    if (!data || typeof data !== 'object') return { calc: {}, process: [] };
    if (!data.calc || typeof data.calc !== 'object') data.calc = {};
    if (!Array.isArray(data.process)) data.process = [];
    return data;
  }
  function writePresets(data) {
    return writeJson(PRESET_STORE, data);
  }
  function currentCalc() {
    const id = (document.querySelector('#calcNav button.active') || {}).dataset?.calcId
      || new URL(location.href).searchParams.get('calc');
    return (window.CALCS || []).find(c => c.id === id) || (window.CALCS || [])[0];
  }
  function readCalcValues(calc) {
    return currentFieldMap(calc);
  }
  function applyCalcValues(calc, values) {
    const api = window.CoatingLinkApi;
    if (api?.open && currentCalc()?.id !== calc.id) api.open(calc.id);
    if (api?.apply) api.apply(values);
    else {
      const form = $('calcForm');
      for (const [k, v] of Object.entries(values || {})) {
        const el = form?.querySelector('[data-key="' + k + '"]');
        if (el) el.value = v;
      }
      form?.querySelector('[data-key]')?.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  function savePreset(name, scope) {
    const title = String(name || '').trim();
    if (!title) return { ok: false, error: '请填写预设名称。' };
    const data = readPresets();
    const rec = {
      id: 'preset-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      name: title,
      savedAt: Date.now()
    };
    if (scope === 'process') {
      rec.values = { ...(window.ProcessLink?.shared?.() || {}) };
      data.process = [rec].concat(data.process.filter(x => x.name !== title)).slice(0, 40);
    } else {
      const calc = currentCalc();
      if (!calc) return { ok: false, error: '当前没有打开的计算器。' };
      rec.calcId = calc.id;
      rec.values = readCalcValues(calc);
      const list = Array.isArray(data.calc[calc.id]) ? data.calc[calc.id] : [];
      data.calc[calc.id] = [rec].concat(list.filter(x => x.name !== title)).slice(0, 40);
    }
    if (!writePresets(data)) return { ok: false, error: '本机存储写入失败。' };
    return { ok: true, rec };
  }
  function loadPreset(id, scope) {
    const data = readPresets();
    if (scope === 'process') {
      const rec = data.process.find(x => x.id === id);
      if (!rec) return false;
      window.ProcessLink?.setShared?.(rec.values || {});
      loadedPreset = rec.name;
      paintPresetHint();
      toast('已载入共享工况预设「' + rec.name + '」');
      return true;
    }
    const calc = currentCalc();
    const rec = (data.calc[calc?.id] || []).find(x => x.id === id);
    if (!rec || !calc) return false;
    applyCalcValues(calc, rec.values || {});
    loadedPreset = rec.name;
    paintPresetHint();
    toast('已载入工况预设「' + rec.name + '」');
    return true;
  }
  function renamePreset(id, scope, name) {
    const title = String(name || '').trim();
    if (!title) return false;
    const data = readPresets();
    const list = scope === 'process' ? data.process : (data.calc[currentCalc()?.id] || []);
    const rec = list.find(x => x.id === id);
    if (!rec) return false;
    rec.name = title;
    writePresets(data);
    return true;
  }
  function deletePreset(id, scope) {
    const data = readPresets();
    if (scope === 'process') data.process = data.process.filter(x => x.id !== id);
    else {
      const calcId = currentCalc()?.id;
      if (calcId) data.calc[calcId] = (data.calc[calcId] || []).filter(x => x.id !== id);
    }
    writePresets(data);
  }
  function paintPresetHint() {
    const hint = $('fieldKitPresetHint');
    if (!hint) return;
    hint.hidden = !loadedPreset;
    hint.textContent = loadedPreset ? '已载入预设：' + loadedPreset : '';
  }
  function renderPresetList(host) {
    host.replaceChildren();
    const calc = currentCalc();
    const data = readPresets();
    const groups = [
      ['当前工具 · ' + (calc?.name.split(' · ')[0] || ''), data.calc[calc?.id] || [], 'calc'],
      ['全局共享工况', data.process || [], 'process']
    ];
    for (const [title, list, scope] of groups) {
      add(host, 'h4', title);
      if (!list.length) {
        add(host, 'p', '暂无预设。', 'muted');
        continue;
      }
      for (const rec of list) {
        const row = add(host, 'div', null, 'field-kit-preset-row');
        add(row, 'strong', rec.name);
        const load = add(row, 'button', '载入');
        load.type = 'button';
        load.onclick = () => {
          if (loadPreset(rec.id, scope)) closeDialog();
        };
        const rename = add(row, 'button', '重命名');
        rename.type = 'button';
        rename.onclick = () => {
          const next = window.prompt('新的预设名称', rec.name);
          if (next == null) return;
          if (renamePreset(rec.id, scope, next)) {
            toast('已重命名预设');
            renderPresetList(host);
          }
        };
        const del = add(row, 'button', '删除');
        del.type = 'button';
        del.onclick = () => {
          deletePreset(rec.id, scope);
          toast('已删除预设');
          renderPresetList(host);
        };
      }
    }
  }
  function openPresetPanel() {
    closeDialog();
    const dlg = add(document.body, 'dialog', null, 'field-kit-dialog');
    dlg.id = 'fieldKitPresetDialog';
    dlg.addEventListener('close', () => dlg.remove());
    add(dlg, 'strong', '工况预设');
    add(dlg, 'p', '仅保存在当前设备，绝不上传。可保存当前计算器输入，或全局共享工况。', 'muted');
    const form = add(dlg, 'form', null, 'field-kit-form');
    const name = fieldInput(form, 'presetName', '预设名称', 'text', '');
    name.id = 'fieldKitPresetName';
    const scope = add(add(form, 'label', '保存范围'), 'select');
    scope.id = 'fieldKitPresetScope';
    add(scope, 'option', '当前计算器输入').value = 'calc';
    add(scope, 'option', '全局共享工况').value = 'process';
    const bar = add(form, 'div', null, 'field-kit-bar');
    const save = add(bar, 'button', '保存当前工况', 'field-kit-primary');
    save.type = 'submit';
    save.id = 'fieldKitPresetSave';
    form.addEventListener('submit', e => {
      e.preventDefault();
      const result = savePreset(name.value, scope.value);
      if (!result.ok) {
        toast(result.error);
        return;
      }
      toast('已保存工况预设「' + result.rec.name + '」');
      renderPresetList(list);
    });
    const list = add(dlg, 'div', null, 'field-kit-preset-list');
    list.id = 'fieldKitPresetList';
    renderPresetList(list);
    const close = add(dlg, 'button', '关闭');
    close.type = 'button';
    close.onclick = () => dlg.close();
    dlg.showModal();
    name.focus();
  }
  function ensurePresetBar() {
    const main = document.querySelector('#view-calc .calc-main');
    if (!main) return;
    let bar = $('fieldKitPresetBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'fieldKitPresetBar';
      bar.className = 'field-kit-preset-bar';
      const btn = add(bar, 'button', '工况预设');
      btn.type = 'button';
      btn.id = 'fieldKitPresetBtn';
      btn.addEventListener('click', openPresetPanel);
      const hint = add(bar, 'span', '', 'field-kit-preset-hint');
      hint.id = 'fieldKitPresetHint';
      hint.hidden = true;
      const anchor = $('processLink') || $('calcFavStrip') || main.querySelector('.calc-head');
      if (anchor && anchor.parentNode === main) anchor.insertAdjacentElement('afterend', bar);
      else main.insertBefore(bar, $('calcForm'));
    }
    paintPresetHint();
  }

  function wrapLines(ctx, text, maxWidth) {
    const src = String(text || '');
    const lines = [];
    let line = '';
    for (const ch of src) {
      const next = line + ch;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }
  function collectSheet() {
    const calc = currentCalc();
    const form = $('calcForm');
    const inputs = [];
    if (calc && form) {
      for (const f of calc.fields) {
        const el = form.querySelector('[data-key="' + f.k + '"]');
        const wrap = el?.closest('.field');
        if (!el || wrap?.classList.contains('hidden') || wrap?.hidden) continue;
        const unit = f.unit || '';
        let value = el.value;
        if (el.tagName === 'SELECT') value = el.options[el.selectedIndex]?.textContent || el.value;
        inputs.push({ label: f.label, value: String(value), unit });
      }
    }
    const results = [];
    document.querySelectorAll('#calcResult .result-row').forEach(row => {
      results.push({
        k: row.querySelector('.k')?.textContent || '',
        v: row.querySelector('.v')?.childNodes[0]?.textContent || row.querySelector('.v')?.textContent || '',
        u: row.querySelector('.u')?.textContent || '',
        hi: row.classList.contains('hi')
      });
    });
    return {
      calc,
      inputs,
      results,
      formula: $('calcFormula')?.textContent || '',
      note: $('calcNote')?.textContent || '',
      err: document.querySelector('#calcResult .result-err')?.textContent || ''
    };
  }
  function drawSheet() {
    const sheet = collectSheet();
    const dpr = 2;
    const width = 900;
    const pad = 36;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = (size, bold) => {
      ctx.font = (bold ? '700 ' : '400 ') + size + 'px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
    };
    font(16, false);
    const blocks = [];
    const pushWrap = (text, size, bold, color, gap) => {
      font(size, bold);
      for (const line of wrapLines(ctx, text, width - pad * 2)) blocks.push({ line, size, bold, color, gap: gap || 6 });
    };
    const time = utc8Parts();
    pushWrap('涂布工艺助手 · 工程计算单', 26, true, '#0f3d73', 10);
    pushWrap((sheet.calc?.name || '计算工具') + '  ·  ' + ((window.APP_VERSION && window.APP_VERSION.v) || 'V17.14.0'), 16, false, '#234', 6);
    pushWrap('生成时间（北京时间）' + time.label, 14, false, '#456', 16);
    pushWrap('输入参数', 18, true, '#0f3d73', 8);
    if (!sheet.inputs.length) pushWrap('当前没有可见输入字段。', 14, false, '#456', 6);
    for (const row of sheet.inputs) pushWrap(row.label + '：' + row.value + (row.unit ? ' ' + row.unit : ''), 14, false, '#1b2b3a', 4);
    blocks.push({ gap: 12 });
    pushWrap('核心计算结果', 18, true, '#0f3d73', 8);
    if (sheet.err) pushWrap(sheet.err, 15, true, '#9b1c1c', 6);
    if (!sheet.results.length && !sheet.err) pushWrap('暂无计算结果。', 14, false, '#456', 6);
    for (const row of sheet.results) {
      pushWrap((row.hi ? '★ ' : '') + row.k + '：' + String(row.v).trim() + (row.u ? ' ' + row.u : ''), row.hi ? 16 : 14, !!row.hi, row.hi ? '#0b4ea2' : '#1b2b3a', 5);
    }
    blocks.push({ gap: 12 });
    pushWrap('公式 / 口径与工程提醒', 18, true, '#0f3d73', 8);
    if (sheet.formula) pushWrap(sheet.formula, 13, false, '#334', 5);
    if (sheet.note) pushWrap(sheet.note, 13, false, '#334', 5);
    pushWrap('本计算单由本机离线生成，仅供工程估算。安全、排放和放行结论须依据现场检测、当批 SDS 与批准文件复核。', 12, false, '#567', 4);

    let height = pad;
    for (const b of blocks) height += (b.line ? b.size + (b.gap || 6) : (b.gap || 8));
    height += pad;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#f7fbff';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1760a7';
    ctx.fillRect(0, 0, width, 10);
    let y = pad + 8;
    for (const b of blocks) {
      if (!b.line) {
        y += b.gap || 8;
        continue;
      }
      font(b.size, b.bold);
      ctx.fillStyle = b.color;
      ctx.fillText(b.line, pad, y + b.size);
      y += b.size + (b.gap || 6);
    }
    const dataUrl = canvas.toDataURL('image/png');
    lastPng = dataUrl;
    lastPngName = 'coating-calc-' + (sheet.calc?.id || 'tool') + '-' + time.stamp + '.png';
    return { canvas, dataUrl, name: lastPngName, width: canvas.width, height: canvas.height };
  }
  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(',');
    const bin = atob(parts[1] || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'image/png' });
  }
  function showPngPreview(dataUrl, name, reason) {
    closeDialog();
    const dlg = add(document.body, 'dialog', null, 'field-kit-dialog field-kit-png-dialog');
    dlg.id = 'fieldKitPngDialog';
    dlg.addEventListener('close', () => dlg.remove());
    add(dlg, 'strong', '计算单 PNG');
    add(dlg, 'p', reason || '若未能自动下载，请长按图片保存到相册或文件。', 'muted');
    const img = add(dlg, 'img');
    img.id = 'fieldKitPngPreview';
    img.alt = name;
    img.src = dataUrl;
    const bar = add(dlg, 'div', null, 'field-kit-bar');
    const again = add(bar, 'button', '再次尝试下载', 'field-kit-primary');
    again.type = 'button';
    again.onclick = () => triggerDownload(dataUrl, name, true);
    const close = add(bar, 'button', '关闭');
    close.type = 'button';
    close.onclick = () => dlg.close();
    dlg.showModal();
  }
  async function triggerDownload(dataUrl, name, fromPreview) {
    const blob = dataUrlToBlob(dataUrl);
    try {
      if (window.CoatingNativeBridge?.exportBlob) {
        const result = await window.CoatingNativeBridge.exportBlob(blob, name, () => {});
        if (result === 'saved' || result === 'cancelled') return result;
      }
    } catch {}
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      if (!fromPreview) toast('已生成计算单 PNG');
      return 'requested';
    } catch {
      try {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return 'dataurl';
      } catch {
        showPngPreview(dataUrl, name, '当前环境无法直接下载，请长按图片保存。');
        return 'preview';
      }
    }
  }
  async function exportPng() {
    try {
      const drawn = drawSheet();
      if (!drawn.dataUrl || !drawn.dataUrl.startsWith('data:image/png;base64,') || drawn.dataUrl.length < 100) {
        showPngPreview(drawn.dataUrl || '', drawn.name, '计算单图片生成异常，请重试或截屏保存。');
        return drawn;
      }
      const result = await triggerDownload(drawn.dataUrl, drawn.name, false);
      const android = /Android|wv|Version\/[\d.]+.*Chrome\/[.0-9]* Mobile/i.test(navigator.userAgent) || !!window.CoatingAndroidBridge;
      if (android || result === 'preview') showPngPreview(drawn.dataUrl, drawn.name);
      return drawn;
    } catch (e) {
      toast('导出计算单失败：' + ((e && e.message) || '未知错误'));
      showPngPreview(lastPng, lastPngName || 'coating-calc.png', '导出未完成，请长按图片保存，避免结果丢失。');
      return null;
    }
  }
  function ensurePngButton() {
    const head = document.querySelector('#calcResult .result-head');
    if (!head) return;
    let btn = $('calcExportPng');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'calcExportPng';
      btn.className = 'calc-export-png';
      btn.textContent = '导出计算单 PNG';
      btn.addEventListener('click', () => { exportPng(); });
    }
    const copy = $('calcCopySummary');
    if (copy && copy.nextSibling !== btn) copy.insertAdjacentElement('afterend', btn);
    else if (!btn.parentNode) head.appendChild(btn);
  }

  function backupKeys() {
    return [MAT_STORE, PRESET_STORE, ONLINE_STORE];
  }
  function mountCalc() {
    if (typeof document === 'undefined') return;
    ensurePresetBar();
    ensurePngButton();
  }
  function boot() {
    if (typeof document === 'undefined') return;
    ensureAddButton();
    mountCalc();
    const chem = $('chemPanel');
    if (chem && window.MutationObserver) {
      new MutationObserver(() => afterChemRender(chem)).observe(chem, { childList: true });
    }
    const result = $('calcResult');
    if (result && window.MutationObserver) {
      new MutationObserver(() => ensurePngButton()).observe(result, { childList: true });
    }
    const title = $('calcTitle');
    if (title && window.MutationObserver) {
      new MutationObserver(() => mountCalc()).observe(title, { childList: true, characterData: true, subtree: true });
    }
    document.addEventListener('click', e => {
      if (e.target.closest('[data-view="chem"],[data-key="chem"],#chemOnlineBtn')) setTimeout(ensureAddButton, 0);
      if (e.target.closest('[data-view="calc"],[data-key="calc"],#calcNav')) setTimeout(mountCalc, 0);
    });
  }

  window.FieldKit = {
    MAT_STORE,
    PRESET_STORE,
    ONLINE_STORE,
    customRows,
    extractProps,
    candidateTools,
    saveMaterial,
    removeMaterial,
    decorateCard,
    afterChemRender,
    openMaterialForm,
    openImportDialog,
    savePreset,
    loadPreset,
    exportPng,
    drawSheet,
    backupKeys,
    lastPng: () => lastPng,
    lastPngName: () => lastPngName,
    mountCalc
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
