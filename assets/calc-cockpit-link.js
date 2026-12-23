/* P1: 计算器 → 涂布线驾驶舱参数联动（仅 6 项精确映射；零依赖、零网络） */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var FROM_NAMES = {
    coat: '涂布量 · 膜厚换算',
    pump: '泵速 · 供液量',
    slot: '狭缝模头 · 流量与压降',
    slotwetpump: '狭缝泵速 · 湿膜厚度',
    tension: '张力 · 锥度 · 转矩',
    glueuse: '胶厚 · 每平米胶用量'
  };

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    var t = $('toast');
    if (!t) {
      try { window.alert(msg); } catch (e) {}
      return;
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._tm);
    toast._tm = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  function fieldNum(k) {
    var el = document.querySelector('#calcForm [data-key="' + k + '"]');
    if (!el) return NaN;
    var n = Number(el.value);
    return n;
  }

  function resultNum(label) {
    var rows = document.querySelectorAll('#calcResult .result-row');
    for (var i = 0; i < rows.length; i++) {
      var k = rows[i].querySelector('.k');
      var v = rows[i].querySelector('.v');
      if (!k || !v || k.textContent !== label) continue;
      var text = '';
      for (var n = v.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) text += n.textContent;
      }
      var m = String(text).replace(/,/g, '').match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      return m ? Number(m[0]) : NaN;
    }
    return NaN;
  }

  function hasCalcError() {
    return !!document.querySelector('#calcResult .result-err');
  }

  function currentCalcId() {
    var titleEl = $('calcTitle');
    var title = titleEl ? String(titleEl.textContent || '').trim() : '';
    if (!title || !window.CALCS || !window.CALCS.length) return '';
    for (var i = 0; i < window.CALCS.length; i++) {
      if (window.CALCS[i].name === title) return window.CALCS[i].id;
    }
    // 兜底：侧栏 active 按钮文案
    var active = document.querySelector('#calcNav button.active');
    if (active) {
      var t = active.textContent.replace(/新增/g, '').trim();
      for (var j = 0; j < window.CALCS.length; j++) {
        if (window.CALCS[j].name === t || t.indexOf(window.CALCS[j].name) >= 0) return window.CALCS[j].id;
      }
    }
    try {
      var id = new URL(location.href).searchParams.get('calc');
      if (id && FROM_NAMES[id]) return id;
    } catch (e) {}
    return '';
  }

  function collect(id) {
    var out = { ck_from: id };
    if (id === 'coat') {
      out.ck_solids = fieldNum('solid');
      out.ck_wet_rho = fieldNum('rho');
      out.ck_dry_rho = fieldNum('dryRho');
      out.ck_dry = (document.querySelector('#calcForm [data-key="mode"]').value === 'toT' ? fieldNum('dry') :
          fieldNum('wet') * out.ck_wet_rho * out.ck_solids / 100) / out.ck_dry_rho;
    } else if (id === 'pump') {
      out.ck_width = fieldNum('width');
      out.ck_solids = fieldNum('solid');
      out.ck_pumpcc = fieldNum('disp');
    } else if (id === 'slot') {
      out.ck_width = fieldNum('width');
      out.ck_solids = fieldNum('solid');
      out.ck_visc = fieldNum('visc') / 1000;
      out.ck_slot = 1;
    } else if (id === 'slotwetpump') {
      out.ck_width = fieldNum('width') * 1000;
      out.ck_pumpcc = fieldNum('disp');
      out.ck_slot = 1;
    } else if (id === 'tension') {
      out.ck_width = fieldNum('width');
      out.ck_web = fieldNum('thick');
      out.ck_tens = resultNum('初始总张力 T₀');
    } else if (id === 'glueuse') {
      out.ck_dry = fieldNum('thick');
      out.ck_solids = resultNum('胶液固含量 S');
      out.ck_wet_rho = fieldNum('rhoWet');
      out.ck_dry_rho = fieldNum('rhoDry');
      if (fieldNum('width') > 0) out.ck_width = fieldNum('width');
    } else {
      return null;
    }
    return out;
  }

  function toQuery(params) {
    var parts = [];
    Object.keys(params).forEach(function (k) {
      var v = params[k];
      if (v === undefined || v === null) return;
      if (typeof v === 'number' && !isFinite(v)) return;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
    });
    return parts.join('&');
  }

  function setCockpitQuery(qs) {
    if (window.TwinCockpitLink && typeof window.TwinCockpitLink.setParams === 'function') {
      return window.TwinCockpitLink.setParams(qs);
    }
    var iframe = $('t3dCockpit');
    if (!iframe) return false;
    var base = 'twin/coating-line-cockpit.html?v=1223a'+(window.Projects?.live()?'&temporary=1':'');
    var next = qs ? (base + '#' + String(qs).replace(/^\?/, '')) : base;
    var cur = '';
    try { cur = iframe.getAttribute('src') || iframe.src || ''; } catch (e) {}
    var curPath = String(cur);
    var same = (curPath === next) || curPath.endsWith('/' + next) || curPath.endsWith(next);
    if (same) return true;
    iframe.src = next;
    return true;
  }

  function switchToTwin() {
    var btn = $('twinEntry') || document.querySelector('#tabs button[data-view="twin"]') ||
      document.querySelector('#sideNav button[data-view="twin"]');
    if (btn) {
      btn.click();
      return true;
    }
    // 兜底：直接切换视图 class
    try {
      document.body.dataset.view = 'twin';
      document.querySelectorAll('#tabs button').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-view') === 'twin');
      });
      document.querySelectorAll('.view').forEach(function (s) {
        s.classList.toggle('active', s.id === 'view-twin');
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function applyParamsToCockpit(params) {
    if (Object.values(params).some(v => typeof v === 'number' && !Number.isFinite(v))) {
      toast('无法完整读取结果，请先检查换算参数');
      return;
    }
    var qs = toQuery(params);
    if (!qs) return;
    switchToTwin();
    var tries = 0;
    function attempt() {
      if (setCockpitQuery(qs)) {
        const frame = $('t3dCockpit');
        if (frame) {
          frame.loading = 'eager';
          frame.scrollIntoView({block:'start'});
        }
        history.replaceState(null, '', '?view=twin');
        return;
      }
      tries += 1;
      if (tries < 60) setTimeout(attempt, 50);
    }
    attempt();
  }

  function onBringClick() {
    var id = currentCalcId();
    if (!FROM_NAMES[id]) return;
    if (hasCalcError()) {
      toast('当前输入有误，无法带入产线模拟');
      return;
    }
    var params = collect(id);
    if (!params) return;
    applyParamsToCockpit(params);
  }

  function ensureButton() {
    var actions = document.querySelector('.calc-actions');
    if (!actions) return null;
    var btn = $('calcToCockpit');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'calcToCockpit';
    btn.type = 'button';
    btn.className = 'ghost';
    btn.textContent = '带入产线模拟';
    btn.hidden = true;
    btn.addEventListener('click', onBringClick);
    actions.appendChild(btn);
    return btn;
  }

  function syncButton() {
    var btn = ensureButton();
    if (!btn) return;
    var id = currentCalcId();
    btn.hidden = !FROM_NAMES[id];
  }

  function readCkParamsFromLocation() {
    var out = {};
    var any = false;
    try {
      var sp = new URL(location.href).searchParams;
      sp.forEach(function (v, k) {
        if (k.indexOf('ck_') === 0) {
          out[k] = v;
          any = true;
        }
      });
    } catch (e) {}
    return any ? out : null;
  }

  function handleDeepLink() {
    var params = readCkParamsFromLocation();
    if (!params) return;
    var view = '';
    try { view = new URL(location.href).searchParams.get('view') || ''; } catch (e) {}
    if (view && view !== 'twin') return;
    switchToTwin();
    applyParamsToCockpit(params);
  }

  function boot() {
    ensureButton();
    syncButton();
    var title = $('calcTitle');
    var result = $('calcResult');
    var nav = $('calcNav');
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { syncButton(); });
      if (title) mo.observe(title, { childList: true, characterData: true, subtree: true });
      if (result) mo.observe(result, { childList: true, subtree: true });
      if (nav) mo.observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } else {
      setInterval(syncButton, 800);
    }
    // 深链：等 twin 页签与 iframe 就绪
    setTimeout(handleDeepLink, 0);

  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
