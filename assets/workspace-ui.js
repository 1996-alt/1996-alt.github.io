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
    if(crumb){
      const category=document.querySelector('#sideNav [aria-current]')?.closest('section')?.querySelector('h2');
      crumb.textContent='涂布工艺助手 / '+(category?.textContent||'工作台');
    }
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
    b.setAttribute('aria-label','新建任务');
    b.className = 'ws-cta';
    b.innerHTML = icon(I.plus) + '<span>新建任务</span>';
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
      if(map[view]&&el){el.focus();el.scrollIntoView({block:'center'});return;}
      clickKey('kb');
      requestAnimationFrame(()=>$('q')?.focus());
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

  // 首页与拍照窗口共享同一条核验结果。工作副本变更后不能沿用已备份的提示。
  let recoveryFrame = 0, recoveryKey = '', recoveryTicket = 0, recoveryResult;
  function queueRecovery(reset = false) {
    if (reset) recoveryKey = '';
    if (recoveryFrame) return;
    recoveryFrame = requestAnimationFrame(() => {
      recoveryFrame = 0;
      const p = window.Projects, meta = p?.live(), id = meta?.id;
      if (!id) { recoveryKey = ''; recoveryTicket++; return; }
      const nodes = () => [...document.querySelectorAll('[data-recovery-project]')].filter(n =>
        n.dataset.recoveryProject === id && (n.id !== 'wsBackup' || currentView() === 'dashboard'));
      if (!nodes().length) return;
      const pending = () => p.dirty() || p.saving() || p.failed() || window.AttachmentStore?.status(id).staged;
      function display(result) {
        const label = pending() ? '工作副本尚未存档，请核对保存进度' : result?.label || '正在核对本机备份…';
        for (const el of nodes()) {
          if (el.textContent !== label) el.textContent = label;
          el.classList.toggle('db-warning', !!pending() || !!result && !result.matched);
        }
      }
      const key = id + '/' + meta.rev + '/' + !!pending();
      if (key === recoveryKey) { display(recoveryResult); return; }
      const ticket = ++recoveryTicket;
      recoveryKey = key;
      recoveryResult = null;
      display(null);
      window.ProjectStore.recoveryStatus(id).catch(() => ({ label: '本机备份待核对' })).then(result => {
        if (ticket !== recoveryTicket || recoveryKey !== key || id !== p.scope() || p.live().rev !== meta.rev) return;
        recoveryResult = result;
        display(result);
      });
    });
  }
  function bindRecovery(el, id) {
    el.dataset.recoveryProject = id;
    queueRecovery();
  }
  function homeBackup(kpi) {
    const id = window.Projects?.scope();
    let row = $('wsBackup');
    if (!id) { row?.remove(); return; }
    if (!row) {
      row = document.createElement('button');
      row.id = 'wsBackup';
      row.type = 'button';
      row.title = '打开工程数据管理';
      row.onclick = () => window.StoragePanel.open();
      kpi.after(row);
    }
    bindRecovery(row, id);
  }

  let painting = false;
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
    const heading=host.querySelector('.ax-top h2');
    if(heading&&heading.textContent!=='工作概览')heading.textContent='工作概览';
    const tools=$('fieldHome');
    if(tools&&!tools.dataset.icons){
      tools.dataset.icons='1';
      const paths=['M4 5h16v16H4zM8 3v4m8-4v4M8 12h8m-8 4h4',
        'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
        'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M3 12h18',
        'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
        'M5 3h9l5 5v13H5zM14 3v5h5M9 13h6m-6 4h4'];
      [...tools.children].forEach((b,i)=>{if(paths[i])b.insertAdjacentHTML('afterbegin',icon(paths[i]));});
    }
    const source=host.querySelector('.eng-hero')?.dataset.metrics||'[]';
    if(kpi.dataset.values!==source){
      const [speed,film,dry,pending,trials]=JSON.parse(source);
      const fmt=n=>Number.isFinite(n)?String(Number(n.toPrecision(6))):'—';
      const items=[['线速',fmt(speed),'m/min'],['湿膜',fmt(film),'µm'],['干涂量',fmt(dry),'g/m²'],
        ['待处理异常 / 试验',fmt(pending)+' / '+fmt(trials),'当前工作区']];
      kpi.replaceChildren(...items.map(([label,value,unit])=>{
        const box=document.createElement('article');
        for(const [tag,text] of [['span',label],['b',value],['small',unit]]){
          const el=document.createElement(tag);el.textContent=text;box.append(el);
        }
        return box;
      }));
      kpi.lastElementChild.toggleAttribute('data-attention',pending>0);
      kpi.dataset.values=source;
    }

    homeBackup(kpi);
    let grid = $('wsHome');
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'wsHome';
      grid.innerHTML = '<div class="ws-col" id="wsHomeLeft"></div><div class="ws-col" id="wsHomeRight"></div>';
      host.append(grid);
    }
    const left = $('wsHomeLeft'), right = $('wsHomeRight');
    const keep=new Set(['wsKpi','wsBackup','wsHome','mobileStatus','resumeField','fieldHome']);
    // 完整宽度给流程卡片，项目工作区两栏承载进度与核对事项。
    for(const node of [...host.children]){
      if(keep.has(node.id)||node.matches('.phone-shortcuts,.eng-hero,.ax-top,.pj-strip'))continue;
      if(node.matches('.eng-cards')||node.querySelector('.eng-cards')){
        node.classList.add('ws-wide');grid.append(node);
      }else if(node.matches('.pl-muted')){
        node.classList.add('ws-footnote');grid.append(node);
      }else if(node.matches('.pm-board'))left.append(node);
      else right.append(node);
    }
    grid.classList.toggle('ws-single',!left.childElementCount||!right.childElementCount);
  }

  function stateCard(kind, title, message, actionLabel, action) {
    const box = document.createElement('div');
    box.className = 'ui-state' + (kind === 'error' ? ' is-error' : '');
    box.dataset.uiState = kind;
    box.innerHTML = icon(kind === 'error' ? I.alert : I.empty) + '<strong></strong><p></p>';
    box.querySelector('strong').textContent=title;
    box.querySelector('p').textContent=message;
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
    if (dash) {
      new MutationObserver(refresh).observe(dash, { childList: true });
      window.addEventListener('coating:backup-changed', () => queueRecovery(true));
      window.addEventListener('storage', e => {
        if (!e.key || e.key === 'coating.encrypted.exports.v1' ||
          e.key === window.ProjectModel?.prefix + window.Projects?.scope()) queueRecovery(true);
      });
      const status = $('dataStatus');
      if (status) new MutationObserver(() => queueRecovery()).observe(status, { childList: true });
    }
    const twin = $('view-twin');
    if (twin) new MutationObserver(refresh).observe(twin, { childList: true });
    const projects = $('view-projects');
    if (projects) new MutationObserver(refresh).observe(projects, { childList: true });
    const kb = $('kbList');
    if (kb) new MutationObserver(refresh).observe(kb, { childList: true });
    document.addEventListener('coating:locked',closeSheet);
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
      bindRecovery,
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
