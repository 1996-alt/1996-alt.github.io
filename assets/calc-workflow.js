/* V17.4.0 星标收藏、工艺组合向导与调参 A/B 对比。不改公式与默认结果。 */
(function (w) {
  'use strict';

  const FAV_KEY = 'wb_favs';
  const AB_KEY = 'wb_ab_plans';
  const FLOW_KEY = 'wb_flow';
  const FLOWS = [
    {
      id: 'coat-start',
      name: '涂布上机首件',
      steps: [
        ['coat', '涂布量/膜厚'],
        ['slotwetpump', '狭缝泵速'],
        ['drying', '干燥能力'],
        ['window', '工艺窗口']
      ]
    },
    {
      id: 'therm-line',
      name: '热固化实验室→产线',
      steps: [
        ['thermline', '实验室→产线'],
        ['rollcure', '卷材二次熟化'],
        ['curing', '熟化室换算']
      ]
    },
    {
      id: 'uv-line',
      name: 'UV 固化上机核对',
      steps: [
        ['uvline', 'UV 线速与能量'],
        ['corona', '电晕处理'],
        ['chillroll', '冷却辊降温']
      ]
    },
    {
      id: 'web-fault',
      name: '卷材异常快速排查',
      steps: [
        ['airlub', '导辊气膜'],
        ['wrinkle', '卷材起皱'],
        ['rollerbend', '辊筒挠度'],
        ['tension', '张力与锥度']
      ]
    }
  ];

  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 隐私模式忽略 */ } }
  };

  function currentCalc() {
    const id = (document.querySelector('#calcNav button.active') || {}).dataset?.calcId
      || new URL(location.href).searchParams.get('calc');
    return (w.CALCS || []).find(c => c.id === id) || (w.CALCS || [])[0];
  }

  function favIds() {
    return store.get(FAV_KEY, '').split(',').filter(id => (w.CALCS || []).some(c => c.id === id));
  }

  function saveFavs(ids) {
    store.set(FAV_KEY, ids.join(','));
  }

  function isFav(id) {
    return favIds().includes(id);
  }

  function toggleFav(id) {
    if (!id) return;
    const ids = favIds();
    const next = ids.includes(id) ? ids.filter(x => x !== id) : [id].concat(ids);
    saveFavs(next);
    decorateNav();
    syncTitleStar();
    renderFavStrip();
  }

  function openCalc(id) {
    if (w.FieldLookup && typeof w.FieldLookup.openTool === 'function') {
      w.FieldLookup.openTool(id);
      return;
    }
    const btn = Array.from(document.querySelectorAll('#calcNav button')).find(b => b.dataset.calcId === id);
    if (btn) btn.click();
  }

  function starButton(id, on) {
    const star = el('span', 'calc-star' + (on ? ' on' : ''), on ? '★' : '☆');
    star.setAttribute('role', 'button');
    star.setAttribute('tabindex', '0');
    star.setAttribute('aria-label', on ? '取消收藏' : '收藏此工具');
    star.dataset.calcId = id;
    const fire = e => {
      e.preventDefault();
      e.stopPropagation();
      toggleFav(id);
    };
    star.addEventListener('click', fire);
    star.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') fire(e);
    });
    return star;
  }

  function decorateNav() {
    const nav = $('calcNav');
    if (!nav) return;
    nav.querySelectorAll('.calc-fav-block').forEach(n => n.remove());
    const favs = favIds();
    const q = (($('calcSearch') && $('calcSearch').value) || '').trim();
    const groupQ = ($('calcGroupFilter') && $('calcGroupFilter').value) || '';
    if (favs.length && !q && !groupQ) {
      const block = el('div', 'calc-fav-block');
      block.appendChild(el('h4', '', '我的收藏'));
      favs.forEach(id => {
        const tool = (w.CALCS || []).find(c => c.id === id);
        if (!tool) return;
        const item = el('div', 'calc-fav-item' + (currentCalc() && currentCalc().id === id ? ' active' : ''));
        item.setAttribute('role', 'link');
        item.tabIndex = 0;
        item.dataset.calcId = id;
        item.appendChild(starButton(id, true));
        item.appendChild(document.createTextNode(tool.name));
        const go = () => openCalc(id);
        item.addEventListener('click', e => {
          if (e.target.closest('.calc-star')) return;
          go();
        });
        item.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
        block.appendChild(item);
      });
      nav.insertBefore(block, nav.firstChild);
    }
    nav.querySelectorAll('button[data-calc-id]').forEach(btn => {
      const id = btn.dataset.calcId;
      let star = btn.querySelector('.calc-star');
      const on = isFav(id);
      if (!star) {
        star = starButton(id, on);
        btn.insertBefore(star, btn.firstChild);
      } else {
        star.classList.toggle('on', on);
        star.textContent = on ? '★' : '☆';
        star.setAttribute('aria-label', on ? '取消收藏' : '收藏此工具');
      }
    });
  }

  function syncTitleStar() {
    const head = document.querySelector('#view-calc .calc-head');
    const title = $('calcTitle');
    if (!head || !title) return;
    let star = $('calcFavStar');
    const calc = currentCalc();
    if (!star) {
      star = el('button', 'calc-fav-star', '☆');
      star.type = 'button';
      star.id = 'calcFavStar';
      star.addEventListener('click', () => toggleFav(currentCalc() && currentCalc().id));
      title.insertAdjacentElement('afterend', star);
    }
    const on = calc && isFav(calc.id);
    star.classList.toggle('on', !!on);
    star.textContent = on ? '★' : '☆';
    star.setAttribute('aria-label', on ? '取消收藏' : '收藏此工具');
    star.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function renderFavStrip() {
    const main = document.querySelector('#view-calc .calc-main');
    if (!main) return;
    let strip = $('calcFavStrip');
    if (!strip) {
      strip = el('div', 'calc-fav-strip');
      strip.id = 'calcFavStrip';
      const head = main.querySelector('.calc-head');
      if (head && head.nextSibling) main.insertBefore(strip, head.nextSibling);
      else main.appendChild(strip);
    }
    strip.textContent = '';
    const ids = favIds();
    if (!ids.length) { strip.hidden = true; return; }
    strip.hidden = false;
    strip.appendChild(el('span', 'lab', '我的收藏'));
    const calc = currentCalc();
    ids.forEach(id => {
      const tool = (w.CALCS || []).find(c => c.id === id);
      if (!tool) return;
      const b = el('button', calc && calc.id === id ? 'active' : '', tool.name);
      b.type = 'button';
      b.addEventListener('click', () => openCalc(id));
      strip.appendChild(b);
    });
  }

  function flowState() {
    try { return JSON.parse(sessionStorage.getItem(FLOW_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveFlow(state) {
    try { sessionStorage.setItem(FLOW_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function renderFlows() {
    const main = document.querySelector('#view-calc .calc-main');
    if (!main) return;
    let box = $('calcFlowBar');
    if (!box) {
      box = document.createElement('details');
      box.id = 'calcFlowBar';
      box.className = 'calc-flow-bar';
      main.insertBefore(box, main.firstChild);
    }
    const calc = currentCalc();
    const state = flowState() || {};
    box.textContent = '';
    const sum = document.createElement('summary');
    sum.appendChild(el('span', '', '常用工艺流程'));
    sum.appendChild(el('span', 'hint', box.open ? '可收起' : '展开 4 套组合'));
    box.appendChild(sum);
    const body = el('div', 'calc-flow-body');
    FLOWS.forEach(flow => {
      const row = el('div', 'calc-flow-row');
      const pick = el('button', 'calc-flow-name' + (state.id === flow.id ? ' active' : ''), flow.name);
      pick.type = 'button';
      pick.addEventListener('click', () => {
        saveFlow({ id: flow.id, step: 0 });
        openCalc(flow.steps[0][0]);
      });
      row.appendChild(pick);
      const chips = el('div', 'calc-flow-steps');
      flow.steps.forEach((step, i) => {
        const chip = el('button', 'calc-flow-chip', (i + 1) + ' ' + step[1]);
        chip.type = 'button';
        chip.dataset.calcId = step[0];
        const activeFlow = state.id === flow.id;
        if (activeFlow && calc && calc.id === step[0]) chip.classList.add('current');
        else if (activeFlow && state.step > i) chip.classList.add('done');
        chip.addEventListener('click', () => {
          saveFlow({ id: flow.id, step: i });
          openCalc(step[0]);
        });
        chips.appendChild(chip);
      });
      row.appendChild(chips);
      body.appendChild(row);
    });
    box.appendChild(body);
    box.ontoggle = () => {
      const hint = sum.querySelector('.hint');
      if (hint) hint.textContent = box.open ? '可收起' : '展开 4 套组合';
    };
    if (state.id) box.open = true;
  }

  function readPlans() {
    try { return JSON.parse(sessionStorage.getItem(AB_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writePlans(plans) {
    try { sessionStorage.setItem(AB_KEY, JSON.stringify(plans)); } catch (e) { /* ignore */ }
  }

  function parseNum(text) {
    const m = String(text || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/i);
    return m ? Number(m[0]) : null;
  }

  function readRows() {
    return Array.from(document.querySelectorAll('#calcResult .result-row')).map(r => {
      const k = (r.querySelector('.k') || {}).textContent || '';
      const vEl = r.querySelector('.v');
      const uEl = vEl && vEl.querySelector('.u');
      let v = vEl ? vEl.textContent : '';
      if (uEl) v = v.slice(0, v.length - uEl.textContent.length);
      v = v.trim();
      return { k: k, v: v, u: uEl ? uEl.textContent : '', n: parseNum(v) };
    }).filter(r => r.k);
  }

  function readValues() {
    const values = {};
    document.querySelectorAll('#calcForm [data-key]').forEach(input => {
      values[input.dataset.key] = input.value;
    });
    return values;
  }

  function fmt(n, digits) {
    if (!isFinite(n)) return '—';
    const t = Math.abs(n) >= 100 ? n.toFixed(1) : n.toFixed(digits);
    return String(Number(t));
  }

  function snapshotPlan() {
    const calc = currentCalc();
    if (!calc) return;
    const plans = readPlans();
    plans[calc.id] = { values: readValues(), rows: readRows(), name: calc.name };
    writePlans(plans);
    renderCompare();
  }

  function restorePlan() {
    const calc = currentCalc();
    const plan = calc && readPlans()[calc.id];
    if (!plan) return;
    Object.keys(plan.values || {}).forEach(k => {
      const input = document.querySelector('#calcForm [data-key="' + k + '"]');
      if (input) input.value = plan.values[k];
    });
    const first = document.querySelector('#calcForm [data-key]');
    if (first) first.dispatchEvent(new Event('input', { bubbles: true }));
    else if (typeof w.CalcWorkflow !== 'undefined') renderCompare();
  }

  function exitPlan() {
    const calc = currentCalc();
    if (!calc) return;
    const plans = readPlans();
    delete plans[calc.id];
    writePlans(plans);
    renderCompare();
  }

  function ensureAbButton() {
    const head = document.querySelector('#calcResult .result-head');
    if (!head) return;
    let btn = $('calcLockA');
    if (!btn) {
      btn = el('button', 'calc-lock-a', '锁定为方案 A 对比');
      btn.type = 'button';
      btn.id = 'calcLockA';
      btn.addEventListener('click', snapshotPlan);
    }
    const copy = $('calcCopySummary');
    if (copy && copy.nextSibling !== btn) copy.insertAdjacentElement('afterend', btn);
    else if (!btn.parentNode) head.appendChild(btn);
    const calc = currentCalc();
    const locked = !!(calc && readPlans()[calc.id]);
    btn.textContent = locked ? '已锁定方案 A' : '锁定为方案 A 对比';
    btn.classList.toggle('on', locked);
  }

  function renderCompare() {
    const result = $('calcResult');
    if (!result) return;
    let panel = $('calcAbPanel');
    if (!panel) {
      panel = el('div', 'calc-ab-panel');
      panel.id = 'calcAbPanel';
      result.insertAdjacentElement('afterend', panel);
    }
    const calc = currentCalc();
    const plan = calc && readPlans()[calc.id];
    panel.textContent = '';
    if (!plan) { panel.hidden = true; ensureAbButton(); return; }
    panel.hidden = false;
    const head = el('div', 'calc-ab-head');
    head.appendChild(el('strong', '', '方案 A vs 当前方案 B'));
    const actions = el('div', 'calc-ab-actions');
    [['更新方案 A', snapshotPlan], ['还原方案 A 参数', restorePlan], ['退出对比', exitPlan]].forEach(([label, fn]) => {
      const b = el('button', 'ghost', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      actions.appendChild(b);
    });
    head.appendChild(actions);
    panel.appendChild(head);
    const table = el('div', 'calc-ab-table');
    const hdr = el('div', 'calc-ab-row calc-ab-hdr');
    ['指标', '方案 A', '方案 B', 'Δ', '%'].forEach(t => hdr.appendChild(el('span', '', t)));
    table.appendChild(hdr);
    const now = readRows();
    const keys = [];
    plan.rows.forEach(r => { if (!keys.includes(r.k)) keys.push(r.k); });
    now.forEach(r => { if (!keys.includes(r.k)) keys.push(r.k); });
    keys.forEach(k => {
      const a = plan.rows.find(r => r.k === k) || { v: '—', n: null, u: '' };
      const b = now.find(r => r.k === k) || { v: '—', n: null, u: '' };
      const row = el('div', 'calc-ab-row');
      row.appendChild(el('span', 'k', k));
      row.appendChild(el('span', '', a.v + (a.u ? ' ' + a.u : '')));
      row.appendChild(el('span', '', b.v + (b.u ? ' ' + b.u : '')));
      let deltaText = '—', pctText = '—', dir = '';
      if (a.n != null && b.n != null && isFinite(a.n) && isFinite(b.n)) {
        const d = b.n - a.n;
        deltaText = (d > 0 ? '+' : '') + fmt(d, 3);
        if (a.n === 0) pctText = d === 0 ? '0%' : '—';
        else pctText = (d > 0 ? '+' : '') + fmt(d / Math.abs(a.n) * 100, 2) + '%';
        dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
      }
      const dEl = el('span', 'delta ' + dir, deltaText);
      const pEl = el('span', 'pct ' + dir, pctText);
      row.appendChild(dEl);
      row.appendChild(pEl);
      table.appendChild(row);
    });
    panel.appendChild(table);
    ensureAbButton();
  }

  function mount(calc) {
    decorateNav();
    syncTitleStar();
    renderFavStrip();
    renderFlows();
    renderCompare();
    if (calc) {
      const state = flowState();
      if (state && state.id) {
        const flow = FLOWS.find(f => f.id === state.id);
        if (flow) {
          const idx = flow.steps.findIndex(s => s[0] === calc.id);
          if (idx >= 0) saveFlow({ id: flow.id, step: idx });
        }
      }
    }
  }

  function afterResult() {
    ensureAbButton();
    renderCompare();
  }

  w.CalcWorkflow = {
    mount: mount,
    afterResult: afterResult,
    decorateNav: decorateNav,
    toggleFav: toggleFav,
    favIds: favIds,
    flows: FLOWS,
    snapshotPlan: snapshotPlan,
    restorePlan: restorePlan,
    exitPlan: exitPlan
  };

  function boot() {
    if (!$('view-calc')) return;
    mount(currentCalc());
    const result = $('calcResult');
    if (result && w.MutationObserver) {
      new MutationObserver(() => afterResult()).observe(result, { childList: true });
    }
    const title = $('calcTitle');
    if (title && w.MutationObserver) {
      new MutationObserver(() => mount(currentCalc())).observe(title, { childList: true, characterData: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
