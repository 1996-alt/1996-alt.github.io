/* 涂布产线 3D 运行状态 + 单文件驾驶舱融合。零依赖、零网络、只增不删。
   依赖：twin-core.js（window.Twin）、twin-ui.js（已渲染 #view-twin）。 */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.Twin) return;
  var host = document.getElementById('view-twin');
  if (!host || document.getElementById('t3dPanel')) return;

  /* ---------- 面板结构 ---------- */
  var panel = document.createElement('div');
  panel.className = 'tw-panel t3d-panel';
  panel.id = 't3dPanel';
  panel.innerHTML = [
    '<h3><span class="tw-dot"></span>产线 3D 运行状态 <span class="tw-pill" id="t3dState">实时</span></h3>',
    '<div class="t3d-wrap">',
    '<div class="t3d-hud" id="t3dHud"></div>',
    '<div class="t3d-stage" id="t3dStage" data-view="iso"><div class="t3d-floor" id="t3dFloor">',
    '<div class="t3d-track"><div class="t3d-web"></div><div class="t3d-pkt" style="--delay:-1.2s"></div><div class="t3d-pkt" style="--delay:-3.8s"></div><div class="t3d-pkt" style="--delay:-5.1s"></div></div>',
    '</div></div>',
    '<div class="t3d-ctrl">',
    '<button class="tw-btn" id="t3dPlay" type="button">⏸ 暂停</button>',
    '<label class="tw-lb" style="width:auto;flex-direction:row;align-items:center">视角',
    '<select id="t3dView" style="width:82px"><option value="iso">等轴测</option><option value="top">俯视</option><option value="side">侧视</option></select></label>',
    '<label class="tw-lb" style="width:auto;flex-direction:row;align-items:center">速度 <input id="t3dSpeed" type="range" min="0.4" max="2.4" step="0.1" value="1"></label>',
    '<button class="tw-btn ghost" id="t3dSync" type="button">从参数表刷新</button>',
    '</div>',
    '<div class="t3d-legend"><span><i style="background:#22d3ee"></i>运行</span><span><i style="background:#f59e0b"></i>瓶颈</span><span><i style="background:#ef4444"></i>阻塞</span><span><i style="background:#475569"></i>待机</span></div>',
    '<div class="t3d-note">3D 为等轴测拓扑示意（CSS 3D），状态取自平台孪生参数表与 DES 仿真；下方驾驶舱为脱机单文件版完整工艺内核。两者都在本机计算，不联网。</div>',
    '<div class="t3d-bridge" id="t3dBridge">驾驶舱等待回传工况…</div>',
    '</div>'
  ].join('');
  host.appendChild(panel);

  function cockpitSrcWithParentCk() {
    var base = 'twin/coating-line-cockpit.html?v=1223a'+(window.Projects?.live()?'&temporary=1':'');
    try {
      var sp = new URL(location.href).searchParams;
      var parts = [];
      sp.forEach(function (v, k) {
        if (k.indexOf('ck_') === 0) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
      });
      return parts.length ? (base + '#' + parts.join('&')) : base;
    } catch (e) { return base; }
  }
  var cockpit = document.createElement('div');
  cockpit.className = 'tw-panel t3d-cockpit-panel';
  cockpit.innerHTML = [
    '<h3><span class="tw-dot"></span>工艺驾驶舱 <span class="tw-pill">演示模型</span></h3>',
    '<iframe id="t3dCockpit" src="' + cockpitSrcWithParentCk() + '" title="涂布产线数字孪生 · 完整工艺驾驶舱" loading="lazy" referrerpolicy="no-referrer"></iframe>'
  ].join('');
  host.appendChild(cockpit);

  window.TwinCockpitLink = {
    setParams: function (qs) {
      var frame = document.getElementById('t3dCockpit');
      if (!frame) return false;
      var base = 'twin/coating-line-cockpit.html?v=1223a'+(window.Projects?.live()?'&temporary=1':'');
      var q = qs ? String(qs).replace(/^\?/, '') : '';
      var next = q ? (base + '#' + q) : base;
      try {
        var cur = frame.getAttribute('src') || '';
        var curPath = cur;
        var same = (curPath === next) || curPath.endsWith('/' + next) || curPath.endsWith(next);
        if (same) return true;
        frame.src = next;
      } catch (e) {
        frame.src = next;
      }
      return true;
    }
  };

  function $(id) { return document.getElementById(id); }
  var stage = $('t3dStage'), floor = $('t3dFloor'), hud = $('t3dHud');
  var stations = Twin.cloneStations(Twin.DEFAULT_STATIONS);
  var nodes = {};
  var speed = 1, playing = true;
  var sim = null;

  /* ---------- 3D 工位（与平台工位同源） ---------- */
  stations.forEach(function (s, i) {
    var n = document.createElement('div');
    n.className = 't3d-st';
    n.style.setProperty('--x', (28 + i * 168) + 'px');
    n.setAttribute('data-id', s.id);
    n.innerHTML = [
      '<div class="t3d-face top"></div><div class="t3d-face front"></div><div class="t3d-face side"></div>',
      '<span class="t3d-nm">' + s.name + '</span><span class="t3d-stt">运行</span>',
      '<i class="t3d-roller r1"></i><i class="t3d-roller r2"></i>'
    ].join('');
    n.addEventListener('click', function () {
      var row = document.querySelectorAll('#twStBody tr')[i];
      if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.style.transition = 'background .3s'; row.style.background = 'rgba(34,211,238,.18)'; setTimeout(function () { row.style.background = ''; }, 1200); }
    });
    floor.appendChild(n);
    nodes[s.id] = n;
  });

  function syncFromTable() {
    var rows = document.querySelectorAll('#twStBody tr');
    if (!rows.length) return;
    var list = [];
    for (var i = 0; i < rows.length; i++) {
      var base = Twin.DEFAULT_STATIONS[i] || {};
      var row = rows[i], o = {};
      Object.keys(base).forEach(function (k) { o[k] = base[k]; });
      var ins = row.querySelectorAll('input[data-f]');
      for (var j = 0; j < ins.length; j++) {
        var f = ins[j].getAttribute('data-f');
        var v = Number(ins[j].value);
        if (isFinite(v)) o[f] = v;
      }
      list.push(o);
    }
    if (list.length) { stations = list; render(); }
  }

  function readSim() {
    var rows = document.querySelectorAll('#twSimBody tr');
    var out = {};
    for (var i = 0; i < rows.length; i++) {
      var c = rows[i].querySelectorAll('td');
      if (c.length < 6) continue;
      out[c[0].textContent.trim()] = {
        out: c[1].textContent.trim(), util: parseFloat(c[2].textContent),
        idle: parseFloat(c[3].textContent), queue: parseFloat(c[4].textContent),
        blocked: c[5].textContent.trim()
      };
    }
    sim = Object.keys(out).length ? out : null;
  }

  function render() {
    var m = Twin.metrics(stations);
    var bn = m.bottleneckStationIds || [];
    var factor = 2.6 / Math.max(0.5, speed);
    stage.style.setProperty('--flow-dur', (factor * 0.8).toFixed(2) + 's');
    stage.style.setProperty('--run-dur', (factor * 2.4).toFixed(2) + 's');
    stage.style.setProperty('--spin-dur', (factor * 0.55).toFixed(2) + 's');
    stations.forEach(function (s) {
      var n = nodes[s.id];
      if (!n) return;
      var d = sim && sim[s.name];
      var cls = 't3d-st';
      var txt = '运行';
      if (bn.indexOf(s.id) >= 0) { cls += ' bn'; txt = '瓶颈'; }
      if (d && (d.queue > 8 || (/[1-9]/.test(d.blocked)))) { cls += ' block'; txt = '阻塞'; }
      if (!playing) { cls += ' idle'; txt = '待机'; }
      n.className = cls;
      n.querySelector('.t3d-stt').textContent = txt + ' · ' + (m.effectiveCycleTimes[s.id] || 0).toFixed(0) + 's';
    });
    hud.innerHTML = [
      ['瓶颈工位', m.bottleneckNames.join(' / ').replace(/&/g,'&amp;').replace(/</g,'&lt;'), true],
      ['等效节拍', m.maxEffectiveCycleTime.toFixed(1) + ' s', false],
      ['理论产能', m.theoreticalUph.toFixed(1) + ' 件/h', false],
      ['产线平衡率', m.lineBalanceRatePct.toFixed(1) + ' %', false],
      ['初始 WIP', String(m.totalInitialWip), false]
    ].map(function (x) {
      return '<div class="' + (x[2] ? 'bn' : '') + '"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>';
    }).join('');
    $('t3dState').textContent = playing ? '运行中' : '已暂停';
  }

  $('t3dPlay').addEventListener('click', function () {
    playing = !playing;
    stage.classList.toggle('paused', !playing);
    $('t3dPlay').textContent = playing ? '⏸ 暂停' : '▶ 继续';
    render();
  });
  $('t3dView').addEventListener('change', function (e) { stage.setAttribute('data-view', e.target.value); });
  $('t3dSpeed').addEventListener('input', function (e) { speed = Number(e.target.value) || 1; render(); });
  $('t3dSync').addEventListener('click', function () { syncFromTable(); readSim(); render(); });

  var table = $('twStBody');
  if (table) table.addEventListener('input', syncFromTable);
  var simBody = $('twSimBody');
  if (simBody) {
    new MutationObserver(function () { readSim(); render(); })
      .observe(simBody, { childList: true, subtree: true, characterData: true });
  }
  new MutationObserver(function () { syncFromTable(); })
    .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });

  /* ---------- 与内嵌驾驶舱的工况联动（postMessage，仅本机 frame） ---------- */
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !d || d.type !== 'ct-twin-state') return;
    var f = $('t3dBridge');
    if (f) f.textContent = '驾驶舱回传：' + (d.line || '') + ' · ' + (d.metrics || '') +
      (d.status ? ' · ' + d.status : '');
  });
  var frame = $('t3dCockpit');
  function hello(){
    try{frame.contentWindow.postMessage({type:'ct-twin-hello'},location.origin);}catch{}
  }
  frame.addEventListener('load',hello);
  let scope='';
  document.addEventListener('desk-context',()=>{
    const next=window.Projects?.scope()||'';
    if(next===scope)return;
    scope=next;
    $('t3dBridge').textContent='';
    cockpit.querySelector('.tw-pill').textContent=scope?'临时模拟 · 切换项目或刷新会清空，请单独导出':'演示模型';
    const fresh=frame.cloneNode(false);
    fresh.src='twin/coating-line-cockpit.html?v=1223a'+(scope?'&temporary=1':'');
    fresh.addEventListener('load',hello);
    frame.replaceWith(fresh);frame=fresh;
  });

  syncFromTable();
  readSim();
  render();
})();
