/* 方案 A 工作台交互：主题、新建任务、首页分组、空白/加载/出错态。不改业务数据。 */
(() => {
  'use strict';
  const KEY = 'coating_theme_mode';
  const $ = id => document.getElementById(id);
  const titles = {
    dashboard: '工艺驾驶舱', projects: '工程项目', calc: '计算工具', chem: '材料库',
    twin: '产线孪生', slot: '狭缝涂布', experiment: '现场快录', defect: '缺陷与整改',
    admin: '我的', kb: '资料检索', analysis: '工艺分析报告', route: '路线估算',
    r1desk: '工艺换算与记录', quality: '质量数据分析', trace: '质量异常追溯'
  };
  const icon = d => '<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  const I = {
    plus: 'M12 5v14M5 12h14',
    sun: 'M12 4V2m0 20v-2M4 12H2m20 0h-2M6.3 6.3 4.9 4.9m14.2 14.2-1.4-1.4M6.3 17.7 4.9 19.1M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M16 16l5 5',
    empty: 'M4 7h16v12H4zM8 7V5h8v2M9 12h6',
    alert: 'M12 3 2 21h20L12 3zM12 9v5m0 3v.1',
    retry: 'M3 12a9 9 0 1 0 3-6.7M3 4v6h6'
  };

  function storedTheme() {
    try {
      const v = localStorage.getItem(KEY);
      if (v === 'dark' || v === 'light') return v;
    } catch (e) {}
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(mode, persist) {
    const next = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0F141C' : '#2563EB');
    if (persist !== false) {
      try { localStorage.setItem(KEY, next); } catch (e) {}
    }
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      const label = next === 'dark' ? '切换到浅色模式' : '切换到深色模式';
      const html = icon(next === 'dark' ? I.sun : I.moon) + '<span>' + (next === 'dark' ? '浅色' : '深色') + '</span>';
      if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
      if (btn.innerHTML !== html) btn.innerHTML = html;
    });
    syncCockpit(next);
  }
  function syncCockpit(mode) {
    const frame = $('t3dCockpit');
    if (!frame) return;
    try { frame.contentWindow.postMessage({ type: 'coating-theme', mode: mode || storedTheme() }, location.origin); } catch (e) {}
  }
  function toggleTheme() { applyTheme(storedTheme() === 'dark' ? 'light' : 'dark'); }

  function currentView() { return document.body.dataset.view || 'dashboard'; }
  function pageTitle() {
    const view = currentView();
    return titles[view] || document.querySelector('#sideNav [aria-current] ')?.textContent?.trim() || '涂布工艺助手';
  }
  function refreshTitle() {
    const title = $('wsPageTitle');
    if (title) title.textContent = pageTitle();
    const crumb = $('wsCrumb');
    if (crumb) crumb.textContent = '涂布工艺助手 / ' + pageTitle();
  }

  function clickKey(key) {
    const a = document.querySelector('#sideNav [data-key="' + key + '"]');
    if (a) a.click();
  }
  function openProjectsCreate() {
    clickKey('projects');
    setTimeout(() => {
      const name = document.querySelector('[aria-label="新项目名称"]');
      if (name) { name.focus(); name.scrollIntoView({ block: 'center' }); }
    }, 80);
  }
  function runTask(kind) {
    closeSheet();
    if (kind === 'quick') {
      if (window.FieldTools && window.FieldTools.quick) window.FieldTools.quick();
      else clickKey('experiment');
      return;
    }
    if (kind === 'batch') {
      if (window.Projects && window.Projects.live && window.Projects.live() && window.BatchBook) window.BatchBook.open();
      else { clickKey('projects'); }
      return;
    }
    if (kind === 'project') { openProjectsCreate(); return; }
    if (kind === 'defect') {
      if (window.FieldTools && window.FieldTools.photos) window.FieldTools.photos();
      else clickKey('defect');
    }
  }
  function closeSheet() { const sheet = $('wsTaskSheet'); if (sheet) sheet.classList.remove('open'); }
  function openSheet() {
    let sheet = $('wsTaskSheet');
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.id = 'wsTaskSheet';
      sheet.innerHTML = '<div class="sheet" role="dialog" aria-label="新建任务"><h2>新建任务</h2>' +
        '<button type="button" data-task="quick">' + icon(I.plus) + '<span>新建现场快录<small>进入现有试验录入</small></span></button>' +
        '<button type="button" data-task="batch">' + icon('M4 6h16M4 12h10M4 18h7') + '<span>新建批次待办<small>打开批次管理</small></span></button>' +
        '<button type="button" data-task="project">' + icon('M3 6h7l2 2h9v12H3z') + '<span>新建工程项目<small>使用现有建档流程</small></span></button>' +
        '<button type="button" data-task="defect">' + icon('M4 7h16v12H4zM8 7V5h8v2') + '<span>新建缺陷整改<small>打开缺陷照片与证据</small></span></button></div>';
      sheet.addEventListener('click', e => {
        if (e.target === sheet) closeSheet();
        const btn = e.target.closest('[data-task]');
        if (btn) runTask(btn.dataset.task);
      });
      document.body.appendChild(sheet);
    }
    sheet.classList.add('open');
  }

  function themeButton(id) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'ws-icon-btn';
    b.dataset.themeToggle = '';
    b.onclick = toggleTheme;
    return b;
  }
  function ctaButton(id) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'ws-cta';
    b.innerHTML = icon(I.plus) + '<span>+ 新建任务</span>';
    b.onclick = openSheet;
    return b;
  }

  function enhanceShell() {
    const bar = document.querySelector('.context-bar .context-inside');
    if (!bar || $('wsPageTitle')) return;
    const top = document.createElement('div');
    top.className = 'ws-bar';
    top.innerHTML = '<div class="ws-title"><b id="wsPageTitle">工艺驾驶舱</b><span id="wsCrumb">涂布工艺助手</span></div>';
    const actions = document.createElement('div');
    actions.className = 'ws-actions';
    const search = document.createElement('button');
    search.type = 'button';
    search.id = 'wsSearch';
    search.className = 'ws-search-btn';
    search.innerHTML = icon(I.search) + '<span>搜索资料或工具</span>';
    search.onclick = () => {
      const view = currentView();
      const map = { kb: '#q', chem: '#chemQ', calc: '#calcSearch', defect: '#defQ', peer: '#peerQ', projects: '[aria-label="查找项目"]' };
      const el = document.querySelector(map[view] || '#q');
      if (el) { if (view !== 'kb' && !$('#q')) el.focus(); else { clickKey(view === 'calc' || view === 'chem' || view === 'projects' ? view : 'kb'); setTimeout(() => (document.querySelector(map[view] || '#q') || el).focus(), 40); } }
      else { clickKey('kb'); setTimeout(() => $('q') && $('q').focus(), 40); }
    };
    actions.append(search, themeButton('wsTheme'), ctaButton('wsNewTask'), ctaButton('wsNewTaskMobile'));
    top.append(actions);
    const open = $('openRail');
    if (open) open.after(top); else bar.prepend(top);
    refreshTitle();
    applyTheme(storedTheme(), false);
  }

  function enhanceAdmin() {
    const card = document.querySelector('#view-admin .install-card');
    if (!card || $('wsAdminTheme')) return;
    const row = document.createElement('div');
    row.id = 'wsAdminTheme';
    row.innerHTML = '<div><strong>外观</strong><p class="pl-muted">浅色 / 深色模式保存在本机，刷新后保持。</p></div>';
    row.append(themeButton('wsThemeAdmin'));
    card.append(row);
    applyTheme(storedTheme(), false);
  }

  let painting = false;
  function kpiValue(label, fallback) {
    const nodes = document.querySelectorAll('#view-dashboard .ax-stats > div');
    for (const n of nodes) {
      const t = (n.textContent || '').replace(/\s+/g, '');
      if (t.includes(label)) {
        const b = n.querySelector('b');
        return b ? b.textContent.trim() : fallback;
      }
    }
    return fallback;
  }
  function layoutHome() {
    const host = $('view-dashboard');
    if (!host || currentView() !== 'dashboard') return;
    if (!host.querySelector('.eng-hero') && !host.querySelector('.ax-card')) return;
    let kpi = $('wsKpi');
    if (!kpi) {
      kpi = document.createElement('div');
      kpi.id = 'wsKpi';
      const hero = host.querySelector('.eng-hero');
      if (hero) hero.after(kpi); else host.prepend(kpi);
    } else if (host.querySelector('.eng-hero') && host.querySelector('.eng-hero').nextElementSibling !== kpi) {
      host.querySelector('.eng-hero').after(kpi);
    }
    const pending = (host.textContent.match(/待处理异常[^\d]*(\d+)/) || [])[1] || '0';
    const trials = (host.textContent.match(/本机试验\s*(\d+)/) || [])[1] || '0';
    const kpiHtml =
      '<article><span>线速</span><b>' + kpiValue('线速', '—') + '</b><small>m/min</small></article>' +
      '<article><span>湿膜</span><b>' + kpiValue('湿膜', '—') + '</b><small>µm</small></article>' +
      '<article><span>干涂量</span><b>' + kpiValue('干涂量', '—') + '</b><small>g/m²</small></article>' +
      '<article><span>待办 / 试验</span><b>' + pending + ' / ' + trials + '</b><small>本机记录</small></article>';
    if (kpi.innerHTML !== kpiHtml) kpi.innerHTML = kpiHtml;

    let grid = $('wsHome');
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'wsHome';
      grid.innerHTML = '<div class="ws-col" id="wsHomeLeft"></div><div class="ws-col" id="wsHomeRight"></div>';
      host.append(grid);
    }
    const left = $('wsHomeLeft'), right = $('wsHomeRight');
    const keep = new Set(['wsKpi', 'wsHome', 'phone-shortcuts']);
    [...host.children].forEach(node => {
      if (keep.has(node.id) || node.classList.contains('phone-shortcuts') || node.classList.contains('eng-hero') || node.classList.contains('ax-top') || node.classList.contains('pj-strip') || node.id === 'mobileStatus' || node.id === 'wsKpi') return;
      const text = node.textContent || '';
      if (node.id === 'fieldHome' || node.classList.contains('eng-cards') || /工艺窗口|订单与能耗|配方|质量与试验|从哪里开始/.test(text)) right.append(node);
      else left.append(node);
    });
    if (!left.children.length) {
      const empty = document.createElement('div');
      empty.className = 'ui-state';
      empty.dataset.homeEmpty = '';
      empty.innerHTML = icon(I.empty) + '<strong>今日暂无待办</strong><p>打开工程或新建现场快录后，批次协同任务会显示在这里。</p>';
      const cta = ctaButton('wsHomeEmptyCta');
      empty.append(cta);
      left.append(empty);
    } else {
      left.querySelector('[data-home-empty]')?.remove();
    }
  }

  function stateCard(kind, title, message, actionLabel, action) {
    const box = document.createElement('div');
    box.className = 'ui-state' + (kind === 'error' ? ' is-error' : '');
    box.dataset.uiState = kind;
    box.innerHTML = icon(kind === 'error' ? I.alert : I.empty) + '<strong>' + title + '</strong><p>' + message + '</p>';
    if (actionLabel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ws-cta';
      b.textContent = actionLabel;
      b.onclick = action;
      box.append(b);
    }
    return box;
  }
  function upgradeEmpty() {
    document.querySelectorAll('.kb-empty, .calc-nav-empty').forEach(el => {
      if (el.dataset.uiReady) return;
      el.dataset.uiReady = '1';
      el.classList.add('ui-state');
      if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin', icon(I.empty));
    });
    document.querySelectorAll('#view-projects .ax-plans').forEach(cards => {
      if (cards.querySelector('[data-project-card], .ax-card')) {
        cards.querySelector('[data-ui-state]')?.remove();
        return;
      }
      if ((/没有符合条件/.test(cards.textContent || '') || !cards.querySelector('[data-project-card]')) && !cards.querySelector('[data-ui-state]')) {
        cards.append(stateCard('empty', '暂无工程项目', '还没有符合条件的本机项目。可以新建工程项目后开始记录。', '+ 新建任务', openSheet));
      }
    });
    document.querySelectorAll('.ax-error').forEach(el => {
      if (el.dataset.uiReady) return;
      el.dataset.uiReady = '1';
      el.classList.add('ui-state', 'is-error');
    });
  }

  function showBusy(on) {
    let busy = $('wsBusy');
    if (!busy) {
      busy = document.createElement('div');
      busy.id = 'wsBusy';
      busy.innerHTML = '<div class="ui-skeleton" role="status" aria-live="polite"><i></i><i></i><i></i><span class="pl-muted">正在读取本机数据…</span></div>';
      document.body.appendChild(busy);
    }
    busy.classList.toggle('show', !!on);
  }

  function enhanceCockpit() {
    if (!document.documentElement.classList.contains('cockpit-page')) return;
    if ($('wsCockpitTheme')) return;
    const b = themeButton('wsCockpitTheme');
    b.classList.add('ws-cockpit-theme');
    document.body.appendChild(b);
    applyTheme(storedTheme(), false);
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'coating-theme') return;
      applyTheme(e.data.mode, true);
    });
  }

  function bindFrame() {
    const frame = $('t3dCockpit');
    if (!frame || frame.dataset.themeBound) return;
    frame.dataset.themeBound = '1';
    frame.addEventListener('load', () => syncCockpit(storedTheme()));
  }

  function start() {
    applyTheme(storedTheme(), false);
    enhanceCockpit();
    enhanceShell();
    enhanceAdmin();
    layoutHome();
    upgradeEmpty();
    bindFrame();
    let queued = false;
    const refresh = () => {
      if (painting || queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (painting) return;
        painting = true;
        try {
          enhanceShell();
          enhanceAdmin();
          refreshTitle();
          layoutHome();
          upgradeEmpty();
          bindFrame();
        } finally { painting = false; }
      });
    };
    new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    const dash = $('view-dashboard');
    if (dash) new MutationObserver(refresh).observe(dash, { childList: true });
    const twin = $('view-twin');
    if (twin) new MutationObserver(refresh).observe(twin, { childList: true });
    const projects = $('view-projects');
    if (projects) new MutationObserver(refresh).observe(projects, { childList: true });
    const kb = $('kbList');
    if (kb) new MutationObserver(refresh).observe(kb, { childList: true });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
    document.addEventListener('click', e => {
      const open = e.target.closest('button, a');
      if (!open) return;
      const label = (open.textContent || '').trim();
      if (/打开项目|查看驾驶舱|检查更新|下载 PDF|生成/.test(label)) {
        showBusy(true);
        setTimeout(() => showBusy(false), 700);
      }
    }, true);
    window.WorkspaceUI = {
      theme: storedTheme,
      setTheme: applyTheme,
      toggleTheme,
      showBusy,
      showEmpty: (host, title, message) => host && host.append(stateCard('empty', title, message, '+ 新建任务', openSheet)),
      showError: (host, message) => host && host.append(stateCard('error', '暂时无法完成', message, '重新加载', () => location.reload())),
      openTasks: openSheet
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
