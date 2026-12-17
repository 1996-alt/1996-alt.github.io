/* 仿生行为层（R3）：视觉生命体 + 行为自适应 + 数据拟人化。
   纯本地：不改 app.js 渲染函数与数据流，不发起任何网络请求。
   习惯数据仅存 localStorage（本机），不含账号/令牌/云端地址。 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var KEY = 'coating.bio.v1';
  var NS = 'http://www.w3.org/2000/svg';
  var doc = document;
  var root = doc.documentElement;
  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object' && o.visits && typeof o.visits === 'object') {
          return { visits: o.visits, lastView: o.lastView || 'kb', seq: Math.floor(o.seq) || 0 };
        }
      }
    } catch (e) { /* 本地存储不可用时静默降级为内存态 */ }
    return { visits: {}, lastView: 'kb', seq: 0 };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 存储配额满：不影响功能 */ }
  }

  /* ---------- 数据拟人化映射：生命体状态语言 ---------- */
  /* 每个器官配一枚本地线描图标（内联 SVG path，无外链、无图片请求） */
  var ICONS = {
    kb: 'M12 3a7 7 0 0 0-7 7c0 2.4 1.2 4.5 3 5.7V19h8v-3.3c1.8-1.2 3-3.3 3-5.7a7 7 0 0 0-7-7Zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',
    chem: 'M9 3h6M10 3v5L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-10V3M7 15h10',
    defect: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Zm-3 9 2 2 4-4',
    peer: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3 2.2-5 5-5s5 2 5 5m3-5c2.8 0 5 2 5 5',
    calc: 'M5 3h14v18H5zM8 7h8M8 11h2m4 0h2M8 15h2m4 0h2',
    chart: 'M3 20h18M6 16l4-5 4 3 5-8',
    ai: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l3 3m6 6 3 3M18 6l-3 3M9 15l-3 3',
    feedback: 'M4 5h16v11H9l-5 4V5Zm4 4h8M8 12h6',
    sop: 'M6 3c0 6 12 12 12 18M18 3C18 9 6 15 6 21M8 7h8M8 17h8',
    edit: 'M4 20h16M6 16l9-9 3 3-9 9H6v-3Z',
    admin: 'M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Zm0 6a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
    r1desk: 'M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10Z',
    twin: 'M4 12a8 8 0 0 1 13.7-5.7L20 8m0-5v5h-5M20 12a8 8 0 0 1-13.7 5.7L4 16m0 5v-5h5',
    slot: 'M4 7h16v10H4zM7 7v10M10 7v10M13 7v10M16 7v10M3 4h18M3 20h18',
    experiment: 'M4 5h16v4H4zm0 7h7v7H4zm9 0h7v7h-7z',
    inspection: 'M9 3h6v3H9zm-4 5h14v13H5zm4 3h6m-6 4h6'
  };
  function icon(v) {
    var d = ICONS[v] || ICONS.kb;
    return '<svg class="o-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" ' +
      'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  var VITALS = {
    kb:   { name: '记忆中枢', organ: '记忆', desc: '工艺知识存储与检索' },
    chem: { name: '分子库',   organ: '分子', desc: '化学品与溶剂物性' },
    defect:{ name: '免疫记忆', organ: '免疫', desc: '缺陷识别与处置经验' },
    peer: { name: '群体感知', organ: '感知', desc: '同行视角与外部情报' },
    calc: { name: '代谢中枢', organ: '代谢', desc: '工程计算与参数换算' },
    chart:{ name: '神经信号', organ: '信号', desc: '参数图谱与趋势' },
    ai:   { name: '突触生长', organ: '生长', desc: 'AI 更新与知识增量' },
    feedback:{ name: '反馈神经', organ: '反馈', desc: '意见与需求回路' },
    sop:  { name: '基因指令', organ: '基因', desc: 'SOP 作业工艺参数基准原件' },
    edit: { name: '编辑组织', organ: '编辑', desc: '在线编辑与内容维护' },
    admin:{ name: '身份识别', organ: '身份', desc: '权限说明与角色' },
    r1desk:{ name: '工艺心脏', organ: '心脏', desc: '湿干转换与工艺记录' },
    twin: { name: '循环系统', organ: '循环', desc: '产线节拍与瓶颈' },
    slot: { name: '狭缝链中枢', organ: '脊索', desc: '狭缝涂布数字孪生与整线仿生链' },
    experiment: { name: '试验回路', organ: '试验', desc: '试验记录与涂布窗口' },
    inspection: { name: '原料门禁', organ: '门禁', desc: '化工原料检验标准查询' }
  };
  /* 跨模块导航：把新增的狭缝链与既有模块互相打通，不新增页签、不改数据流 */
  var CROSS = {
    kb: { to: 'slot', label: '狭缝涂布仿生链' },
    defect: { to: 'slot', label: '狭缝涂布缺陷图谱' },
    calc: { to: 'slot', label: '狭缝湿膜 / Ca / G* 参考模型' },
    sop: { to: 'slot', label: '400SG 真线八器官映射' },
    twin: { to: 'slot', label: '狭缝涂布仿生链' },
    slot: { to: 'twin', label: '产线孪生节拍分析' }
  };
  var VIEW_LABEL = {};
  function buildLabels() {
    var tabs = doc.getElementById('tabs');
    if (!tabs) return;
    Array.prototype.forEach.call(tabs.querySelectorAll('button[data-view]'), function (b) {
      VIEW_LABEL[b.getAttribute('data-view')] = b.textContent.trim();
    });
  }

  /* 把指标翻译成生命体叙事（拟人化，不夸大、不替代工程判断） */
  function narrate(view) {
    var tips = [];
    var label = VIEW_LABEL[view] || view;
    var v = VITALS[view] || { organ: '组织', desc: label };
    var visits = state.visits[view] || 0;
    tips.push('<div class="bio-story">当前进入 <b>' + esc(v.name) + '</b>（' + esc(v.desc) + '）。' +
      '你已调用该器官 <b>' + visits + '</b> 次' + (visits >= 8 ? '，属于高频使用区。' : '。') + '</div>');
    // 产线孪生：把瓶颈拟人化为循环阻塞
    if (view === 'twin' && window.Twin) {
      try {
        var m = window.Twin.metrics(window.Twin.DEFAULT_STATIONS);
        var tone = m.lineBalanceRatePct < 60 ? 'warn' : '';
        tips.push('<div class="bio-story">循环系统体检：瓶颈在 <b>' + esc(m.bottleneckNames.join('、')) +
          '</b>，产线平衡率 <b>' + m.lineBalanceRatePct.toFixed(1) + '%</b>。' +
          (tone ? '循环存在明显阻塞，建议查看三方案对比。' : '循环相对顺畅，仍以现场实测为准。') + '</div>');
      } catch (e) { /* 核心模块未就绪时跳过拟人化 */ }
    }
    // 狭缝链：把整线参数状态拟人化为脊索健康度
    if (view === 'slot' && window.SlotUI && window.SlotUI.getOverall) {
      try {
        var chain = window.SlotUI.getOverall();
        var tones = chain.organs.filter(function (h) { return h.level !== 'ok'; });
        tips.push('<div class="bio-story">脊索贯通 <b>8 个器官</b>（配胶 → 供胶 → 涂布 → 干燥 → UV → 收卷 → 分切 → 检验），' +
          '链路健康度 <b>' + chain.score.toFixed(1) + '</b>，当前状态 <b>' + esc(chain.level) + '</b>。' +
          (tones.length ? '有 ' + tones.length + ' 个器官发出反馈：' + esc(tones.map(function (h) { return h.name; }).join('、')) + '。' : '反射弧均落在规格内，仍以现场实测为准。') + '</div>');
        var lr = window.SlotUI.getLineResult && window.SlotUI.getLineResult();
        if (lr) {
          tips.push('<div class="bio-story">产线体检：瓶颈在 <b>' + esc(lr.bottleneck.name) + '</b>（' +
            lr.bottleneck.capacity.toFixed(2) + ' m/min），平衡率 <b>' + lr.balanceRatePct.toFixed(1) + '%</b>；' +
            'UV 能量 <b>' + (lr.energy.pass ? '满足' : '不足') + '</b>，收卷卷径 <b>' + lr.roll.diameterMm.toFixed(0) + ' mm</b>。' +
            (lr.alarms.length ? '当前 ' + lr.alarms.length + ' 条报警：' + esc(lr.alarms.map(function (a) { return a.title; }).join('、')) + '。' : '各限制均在范围内。') + '</div>');
        }
      } catch (e) { /* 仿生链未就绪时跳过拟人化 */ }
    }
    if (CROSS[view]) {
      tips.push('<div class="bio-story">相关链路已就绪：<button type="button" class="bio-link" data-goto="' +
        esc(CROSS[view].to) + '">打开' + esc(CROSS[view].label) + ' →</button></div>');
    }
    return tips.join('');
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 1. 启用仿生主题 + 习惯学习 ---------- */
  function enableTheme() {
    root.setAttribute('data-bio', 'on');
    buildLabels();
    var tabs = doc.getElementById('tabs');
    if (!tabs) return;
    // 记录访问频次（点击时由事件委托捕获）
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-view]') : null;
      if (!b) return;
      var v = b.getAttribute('data-view');
      state.visits[v] = (state.visits[v] || 0) + 1;
      state.lastView = v;
      state.seq++;
      save();
      renderAdaptation();
      injectNarrative(v);
    }, true);
    // 叙事卡里的跨模块按钮：复用页签点击，保持权限与视图切换逻辑不变
    doc.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('.bio-link') : null;
      if (!link) return;
      var to = link.getAttribute('data-goto');
      var target = to ? tabs.querySelector('button[data-view="' + to + '"]') : null;
      if (target) target.click();
    });
    // 初始化高频标记
    renderAdaptation();
    // 初始页签也计入一次
    var initView = doc.body.dataset.view || 'kb';
    state.visits[initView] = (state.visits[initView] || 0) + 1;
    save();
  }

  /* 行为自适应：按使用频率给高频模块加叶芽标记，并把最常用模块靠前排列 */
  function renderAdaptation() {
    var tabs = doc.getElementById('tabs');
    if (!tabs) return;
    var btns = Array.prototype.slice.call(tabs.querySelectorAll('button[data-view]'));
    var threshold = 3;
    var max = 0;
    btns.forEach(function (b) {
      var n = state.visits[b.getAttribute('data-view')] || 0;
      if (n > max) max = n;
      b.classList.toggle('bio-freq', n >= threshold);
    });
    // 自适应排序：仅当排名真的变化时才重排，避免每次点击都动 DOM 造成视觉跳动
    var movable = btns.filter(function (b) { return !b.hidden && !b.classList.contains('admin-only'); });
    if (movable.length < 2) return;
    var desired = movable.slice().sort(function (a, b) {
      var na = state.visits[a.getAttribute('data-view')] || 0;
      var nb = state.visits[b.getAttribute('data-view')] || 0;
      if (nb !== na) return nb - na;
      return btns.indexOf(a) - btns.indexOf(b);
    });
    var currentOrder = movable.map(function (b) { return b.getAttribute('data-view'); }).join(',');
    if (desired.map(function (b) { return b.getAttribute('data-view'); }).join(',') === currentOrder) return;
    var anchor = desired[0];
    desired.forEach(function (b) { tabs.insertBefore(b, anchor); });
  }

  /* ---------- 2. 生命体驾驶舱：注入到 hero ---------- */
  function buildCockpit() {
    var heroMain = doc.querySelector('.hero-main');
    if (!heroMain || doc.getElementById('bioCockpit')) return;
    var tabs = doc.getElementById('tabs');
    if (!tabs) return;
    var wrap = doc.createElement('div');
    wrap.className = 'bio-cockpit';
    wrap.id = 'bioCockpit';
    wrap.setAttribute('aria-label', '器官导航：按使用习惯排列的常用模块');
    var btns = Array.prototype.slice.call(tabs.querySelectorAll('button[data-view]'));
    var seen = {};
    // 驾驶舱只展示「核心器官」：常用 + 主力模块，避免 13 个卡全堆首页太密
    var CORE = { kb: 1, calc: 1, defect: 1, sop: 1, r1desk: 1, twin: 1, slot: 1 };
    btns.forEach(function (b) {
      var v = b.getAttribute('data-view');
      if (!v || seen[v] || b.hidden) return;
      if (!CORE[v] && (state.visits[v] || 0) < 3) return;
      seen[v] = 1;
      var meta = VITALS[v] || { organ: '组织', desc: b.textContent.trim() };
      var visits = state.visits[v] || 0;
      var card = doc.createElement('div');
      card.className = 'bio-organ' + (visits >= 6 ? ' busy' : '');
      card.setAttribute('data-bio-target', v);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.innerHTML =
        '<span class="o-pulse"></span>' +
        '<div class="o-name">' + icon(v) + esc(meta.organ) + ' · ' + esc(b.textContent.trim()) + '</div>' +
        '<div class="o-meta">' + esc(meta.desc) + '</div>' +
        '<div class="o-bar" style="width:' + Math.min(100, visits * 8) + '%"></div>';
      function go() {
        var target = tabs.querySelector('button[data-view="' + v + '"]');
        if (target) target.click();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      }
      card.addEventListener('click', go);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
      wrap.appendChild(card);
    });
    heroMain.appendChild(wrap);
  }

  /* ---------- 3. 拟人化叙事：注入到当前视图顶部 ---------- */
  function injectNarrative(view) {
    var host = doc.getElementById('view-' + view);
    if (!host) return;
    var old = host.querySelector('.bio-narrative');
    if (old) old.parentNode.removeChild(old);
    var html = narrate(view);
    if (!html) return;
    var box = doc.createElement('div');
    box.className = 'bio-narrative';
    box.innerHTML = html;
    host.insertBefore(box, host.firstChild);
  }

  /* ---------- 4. 自适应提示（首次启用、发现高频模块时） ---------- */
  function tip(text) {
    var old = doc.querySelector('.bio-adapt-tip');
    if (old) old.parentNode.removeChild(old);
    var d = doc.createElement('div');
    d.className = 'bio-adapt-tip';
    d.setAttribute('role', 'status');
    d.textContent = text;
    doc.body.appendChild(d);
    window.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
  }

  /* ---------- 启动：等 DOM 就绪 ---------- */
  function boot() {
    enableTheme();
    buildCockpit();
    var v = doc.body.dataset.view || state.lastView || 'kb';
    injectNarrative(v);
    if (state.seq === 0) tip('仿生界面已启用：器官导航会随你的使用习惯自动调整');
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* 暴露只读诊断接口，便于自检，不提供写能力 */
  window.Bio = {
    version: '1.0.0',
    getVisits: function () { return JSON.parse(JSON.stringify(state.visits)); },
    getVital: function (v) { return VITALS[v] || null; },
    narrate: narrate
  };
})();
