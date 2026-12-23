/* 涂布产线数字孪生 UI（原生 DOM + SVG，零依赖、零网络）。
   自包含 #view-twin 区块：不注册 window.CALCS，不改 app.js 页签逻辑，不发起任何请求。 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var Twin = window.Twin;
  if (!Twin) return;

  /* ---------- 科技风样式（深色驾驶舱，局部作用域，不影响全站浅色主题） ---------- */
  var STYLE = [
    '#view-twin{background:#070b14;color:#e2e8f0;border-radius:14px;padding:22px;margin:18px auto;max-width:1180px;font-family:system-ui,"Microsoft YaHei",sans-serif;box-shadow:0 8px 40px rgba(2,8,20,.35)}',
    '#view-twin *{box-sizing:border-box}',
    '#view-twin .tw-head{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:16px}',
    '#view-twin .tw-eyebrow{font-size:11px;letter-spacing:.18em;color:#22d3ee;text-transform:uppercase}',
    '#view-twin h2{margin:2px 0 0;font-size:22px;font-weight:650;color:#f1f5f9}',
    '#view-twin .tw-sub{font-size:12px;color:#94a3b8;margin-top:4px;max-width:760px;line-height:1.6}',
    '#view-twin .tw-badge{font-size:11px;color:#22d3ee;border:1px solid #164e63;background:#0c2530;padding:4px 10px;border-radius:999px;white-space:nowrap}',
    '#view-twin .tw-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px}',
    '#view-twin .tw-kpi{background:linear-gradient(145deg,#0f1724,#0b1220);border:1px solid #1e293b;border-radius:10px;padding:12px 14px;position:relative;overflow:hidden}',
    '#view-twin .tw-kpi:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#22d3ee}',
    '#view-twin .tw-kpi.warn:before{background:#f59e0b}',
    '#view-twin .tw-kpi .k{font-size:11px;color:#7c8ba1;letter-spacing:.05em}',
    '#view-twin .tw-kpi .v{font-size:26px;font-weight:700;color:#e6f6ff;margin-top:3px;line-height:1.1}',
    '#view-twin .tw-kpi .u{font-size:11px;color:#64748b;margin-left:4px;font-weight:400}',
    '#view-twin .tw-kpi .d{font-size:11px;color:#5eead4;margin-top:4px}',
    '#view-twin .tw-panel{background:#0b1220;border:1px solid #1e293b;border-radius:10px;padding:14px;margin-bottom:12px}',
    '#view-twin .tw-panel h3{margin:0 0 10px;font-size:14px;font-weight:600;color:#cbd5e1;display:flex;align-items:center;gap:8px}',
    '#view-twin .tw-panel h3 .tw-dot{width:7px;height:7px;border-radius:50%;background:#22d3ee;box-shadow:0 0 8px #22d3ee}',
    '#view-twin .tw-line{width:100%;height:auto;display:block;background:radial-gradient(ellipse at 50% 40%,#0e1a2b,#070b14)}',
    '#view-twin .tw-st-name{font-size:12px;fill:#e2e8f0;font-weight:600}',
    '#view-twin .tw-st-ct{font-size:10px;fill:#7dd3fc}',
    '#view-twin .tw-node-box{fill:#101d2e;stroke:#1e40af;stroke-width:1.5;rx:9}',
    '#view-twin .tw-node-box.bn{fill:#2a1608;stroke:#f59e0b;stroke-width:2;filter:drop-shadow(0 0 6px rgba(245,158,11,.5))}',
    '#view-twin .tw-link{stroke:#1e3a5f;stroke-width:2;fill:none;stroke-dasharray:4 4}',
    '#view-twin .tw-packet{fill:#22d3ee;opacity:.9}',
    '#view-twin .tw-packet.bn{fill:#fbbf24;filter:drop-shadow(0 0 4px #f59e0b)}',
    '#view-twin .tw-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}',
    '#view-twin button{cursor:pointer;font-family:inherit}',
    '#view-twin .tw-btn{background:#0e7490;color:#ecfeff;border:1px solid #0891b2;border-radius:7px;padding:7px 14px;font-size:12px;transition:.15s}',
    '#view-twin .tw-btn:hover{background:#0891b2}',
    '#view-twin .tw-btn.ghost{background:transparent;color:#94a3b8;border-color:#334155}',
    '#view-twin .tw-btn.ghost:hover{color:#e2e8f0;border-color:#475569}',
    '#view-twin table{width:100%;border-collapse:collapse;font-size:12px}',
    '#view-twin th{color:#64748b;font-weight:500;text-align:left;padding:6px 8px;border-bottom:1px solid #1e293b;white-space:nowrap}',
    '#view-twin td{padding:5px 8px;border-bottom:1px solid #111c2e;color:#cbd5e1;vertical-align:middle}',
    '#view-twin tr.bn td{background:rgba(245,158,11,.07)}',
    '#view-twin input,#view-twin select{background:#0a1524;border:1px solid #24344a;color:#e2e8f0;border-radius:5px;padding:4px 6px;font-size:12px;width:100%;min-width:52px;font-family:inherit}',
    '#view-twin input:focus,#view-twin select:focus{outline:none;border-color:#0891b2}',
    '#view-twin .tw-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}',
    '#view-twin .tw-plan{background:#0f1724;border:1px solid #1e293b;border-radius:9px;padding:12px;display:flex;flex-direction:column;gap:7px}',
    '#view-twin .tw-plan.best{border-color:#0f766e;box-shadow:inset 0 0 0 1px rgba(20,184,166,.15)}',
    '#view-twin .tw-plan .pt{font-size:13px;font-weight:600;color:#e2e8f0}',
    '#view-twin .tw-plan .ps{font-size:11px;color:#64748b}',
    '#view-twin .tw-plan .pm{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:#94a3b8}',
    '#view-twin .tw-plan .pm b{color:#5eead4;font-size:13px}',
    '#view-twin .tw-plan .pd{font-size:11px;color:#94a3b8;line-height:1.6;max-height:88px;overflow:auto}',
    '#view-twin .tw-plan .pa{list-style:none;margin:0;padding:0;font-size:11px;color:#7c8ba1;line-height:1.7;max-height:96px;overflow:auto}',
    '#view-twin .tw-plan .pa li:before{content:"· ";color:#22d3ee}',
    '#view-twin .tw-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:9px}',
    '#view-twin label.tw-lb{display:flex;flex-direction:column;gap:3px;font-size:11px;color:#7c8ba1}',
    '#view-twin .tw-out{font-size:12px;color:#a5f3fc;background:#082f49;border:1px solid #155e75;border-radius:7px;padding:9px;margin-top:9px;line-height:1.7;white-space:pre-wrap;word-break:break-all;max-height:220px;overflow:auto}',
    '#view-twin .tw-out.err{color:#fecaca;background:#3f1212;border-color:#7f1d1d}',
    '#view-twin .tw-note{font-size:11px;color:#64748b;line-height:1.7;margin-top:8px}',
    '#view-twin .tw-pill{display:inline-block;font-size:10px;padding:2px 7px;border-radius:999px;background:#0c4a6e;color:#a5f3fc;margin-left:6px}',
    '#view-twin textarea{width:100%;min-height:70px;background:#0a1524;border:1px solid #24344a;color:#94a3b8;border-radius:6px;padding:8px;font-size:11px;font-family:ui-monospace,Consolas,monospace;margin-top:6px}',
    '@media (max-width:640px){#view-twin{padding:14px}#view-twin .tw-kpi .v{font-size:20px}}'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);

  var host = document.getElementById('view-twin');
  if (!host) return;

  /* ---------- 静态结构（不含任何用户输入，避免注入） ---------- */
  host.innerHTML = [
    '<div class="tw-head"><div>',
    '<div class="tw-eyebrow">Coating Line · Digital Twin</div>',
    '<h2>涂布产线数字孪生 · 节拍与瓶颈分析</h2>',
    '<div class="tw-sub">放卷 → 涂布 → 干燥 → 收卷 → 分切。指标层与三方案借鉴电芯产线数字孪生系统，改为涂布工序口径；全部在本机计算，零网络。结果为工程估算，现场调参须经动作分解、安全复核。</div>',
    '</div><div class="tw-badge">LOCAL · OFFLINE · v' + Twin.VERSION + '</div></div>',

    '<div class="tw-kpis" id="twKpis"></div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>产线拓扑与实时流转 <span class="tw-pill" id="twSimBadge">待仿真</span></h3>',
    '<svg class="tw-line" id="twLine" viewBox="0 0 1060 190" preserveAspectRatio="xMidYMid meet" aria-label="涂布产线拓扑动画"></svg>',
    '<div class="tw-toolbar">',
    '<button class="tw-btn" id="twPlay">▶ 开始流转</button>',
    '<button class="tw-btn ghost" id="twStop">■ 暂停</button>',
    '<label class="tw-lb" style="width:auto;flex-direction:row;align-items:center">节拍波动 <input id="twJitter" type="number" min="0" max="0.5" step="0.05" value="0.1" style="width:64px"></label>',
    '<button class="tw-btn ghost" id="twSim">运行 DES 仿真</button>',
    '</div></div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>工序参数（改动即重算）</h3>',
    '<div style="overflow-x:auto"><table><thead><tr><th>工序</th><th>说明</th><th>节拍 s</th><th>并行台</th><th>初始WIP</th><th>缓冲上限</th><th>等效节拍 s</th><th>状态</th></tr></thead><tbody id="twStBody"></tbody></table></div>',
    '<div class="tw-note">等效节拍 = 节拍 ÷ 并行台数；瓶颈由最大等效节拍决定。干燥停留时间受烘箱长度与线速刚性约束，压缩需现场验证。</div>',
    '</div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>三种优化方案对比</h3>',
    '<div class="tw-plans" id="twPlans"></div>',
    '<div class="tw-toolbar"><button class="tw-btn ghost" id="twApplyBest">应用最优方案到参数表</button></div>',
    '</div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>离散事件仿真结果 <span class="tw-pill" id="twSimMeta">duration 3600s</span></h3>',
    '<div style="overflow-x:auto"><table><thead><tr><th>工序</th><th>仿真产出</th><th>利用率</th><th>空闲率</th><th>峰值队列</th><th>阻塞事件</th></tr></thead><tbody id="twSimBody"><tr><td colspan="6" style="color:#64748b">点上方「运行 DES 仿真」查看</td></tr></tbody></table></div>',
    '<div class="tw-note" id="twSimNote"></div></div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>加工成本估算（按一件一卷，未计良率和物料）</h3>',
    '<div class="tw-grid2">',
    '<label class="tw-lb">人工单价 元/h<input id="twLabor" type="number" value="45"></label>',
    '<label class="tw-lb">电价 元/kWh<input id="twPower" type="number" step="0.01" value="0.8"></label>',
    '<label class="tw-lb">单工位功率 kW<input id="twKw" type="number" value="12"></label>',
    '<label class="tw-lb">WIP 持有 元/件·h<input id="twWip" type="number" step="0.1" value="3"></label>',
    '<label class="tw-lb">管理公辅 元/h<input id="twOh" type="number" value="20"></label>',
    '<label class="tw-lb">每卷米数 m<input id="twRoll" type="number" value="1000"></label>',
    '<label class="tw-lb">线速 m/min<input id="twSpeed" type="number" value="30"></label>',
    '<label class="tw-lb">幅宽 m<input id="twWidth" type="number" step="0.01" value="1"></label>',
    '<label class="tw-lb">班次小时<input id="twHours" type="number" value="8"></label>',
    '</div>',
    '<div class="tw-toolbar"><button class="tw-btn" id="twCost">计算成本</button></div>',
    '<div class="tw-out" id="twCostOut">填好参数后点「计算成本」。</div>',
    '</div>',

    '<div class="tw-panel"><h3><span class="tw-dot"></span>配置保存 / 恢复（仅本机，不含账号与云端地址）</h3>',
    '<div class="tw-toolbar"><button class="tw-btn ghost" id="twExport">导出配置 JSON</button><button class="tw-btn ghost" id="twImport">校验并导入</button><button class="tw-btn ghost" id="twReset">恢复默认产线</button></div>',
    '<textarea id="twCfg" spellcheck="false" placeholder="点导出生成配置；或粘贴配置后点导入"></textarea>',
    '<div class="tw-out" id="twCfgOut">配置只含工序参数与成本参数，可跨设备复制。</div>',
    '</div>'
  ].join('');

  function $(id) { return document.getElementById(id); }
  var stations = Twin.cloneStations(Twin.DEFAULT_STATIONS);
  var plans = [];
  var simResult = null;
  var playing = false;
  var animId = 0;
  var animT = 0;
  var svg = $('twLine');
  var packets = [];
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 渲染：KPI ---------- */
  function renderKpis() {
    var m = Twin.metrics(stations);
    var best = plans.reduce(function (a, b) { return b.afterMetrics.theoreticalUph > (a ? a.afterMetrics.theoreticalUph : -1) ? b : a; }, null);
    var uphGain = best ? best.uphGainPct : 0;
    $('twKpis').innerHTML = [
      kpi('瓶颈工序', m.bottleneckNames.join(' / '), '', m.maxEffectiveCycleTime.toFixed(1) + 's/件', true),
      kpi('理论产能', m.theoreticalUph.toFixed(1), '件/h', '8h ' + m.theoreticalShiftOutput8h + ' 件', false),
      kpi('产线平衡率', m.lineBalanceRatePct.toFixed(1), '%', '损失 ' + m.balanceLossPct.toFixed(1) + '%', m.lineBalanceRatePct < 60),
      kpi('最优方案增益', (uphGain >= 0 ? '+' : '') + uphGain.toFixed(1), '%', best ? esc(best.title.replace(/^方案[一二三]\s*·\s*/, '')) : '—', false)
    ].join('');
  }
  function kpi(k, v, u, d, warn) {
    return '<div class="tw-kpi' + (warn ? ' warn' : '') + '"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '<span class="u">' + esc(u) + '</span></div><div class="d">' + esc(d) + '</div></div>';
  }

  /* ---------- 渲染：参数表 ---------- */
  function renderStations() {
    var m = Twin.metrics(stations);
    $('twStBody').innerHTML = stations.map(function (p, i) {
      var bn = m.bottleneckStationIds.indexOf(p.id) >= 0;
      return '<tr class="' + (bn ? 'bn' : '') + '">' +
        '<td><b>' + esc(p.name) + '</b><br><span style="color:#475569;font-size:10px">' + esc(p.enName) + '</span></td>' +
        '<td style="max-width:230px;color:#64748b;font-size:11px">' + esc(p.processDescription) + '</td>' +
        '<td><input data-f="cycleTime" data-i="' + i + '" type="number" min="1" value="' + p.cycleTime + '"></td>' +
        '<td><input data-f="parallelCount" data-i="' + i + '" type="number" min="1" max="4" value="' + p.parallelCount + '"></td>' +
        '<td><input data-f="initialWip" data-i="' + i + '" type="number" min="0" value="' + p.initialWip + '"></td>' +
        '<td><input data-f="bufferCapacity" data-i="' + i + '" type="number" min="1" value="' + p.bufferCapacity + '"></td>' +
        '<td style="color:#7dd3fc">' + m.effectiveCycleTimes[p.id].toFixed(1) + '</td>' +
        '<td>' + (bn ? '<span class="tw-pill" style="background:#78350f;color:#fde68a">瓶颈</span>' : '<span style="color:#475569">正常</span>') + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ---------- 渲染：拓扑 SVG + 流转点 ---------- */
  function renderTopology() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    packets = [];
    var m = Twin.metrics(stations);
    var n = stations.length;
    var x0 = 70, gap = (1060 - 140) / (n - 1), y = 92, w = 118, h = 56;
    // 连线
    for (var i = 0; i < n - 1; i++) {
      svg.appendChild(el('line', { x1: x0 + i * gap + w / 2, y1: y, x2: x0 + (i + 1) * gap - w / 2, y2: y, 'class': 'tw-link' }));
    }
    // 节点
    stations.forEach(function (p, i) {
      var bn = m.bottleneckStationIds.indexOf(p.id) >= 0;
      var x = x0 + i * gap - w / 2;
      svg.appendChild(el('rect', { x: x, y: y - h / 2, width: w, height: h, rx: 9, 'class': 'tw-node-box' + (bn ? ' bn' : '') }));
      var t1 = el('text', { x: x + w / 2, y: y - 4, 'text-anchor': 'middle', 'class': 'tw-st-name' });
      t1.textContent = p.name;
      svg.appendChild(t1);
      var t2 = el('text', { x: x + w / 2, y: y + 14, 'text-anchor': 'middle', 'class': 'tw-st-ct' });
      t2.textContent = m.effectiveCycleTimes[p.id].toFixed(1) + 's' + (p.parallelCount > 1 ? ' ×' + p.parallelCount : '');
      svg.appendChild(t2);
    });
    // 流转点：每段 3 个
    for (var s = 0; s < n - 1; s++) {
      var bnSeg = m.bottleneckStationIds.indexOf(stations[s].id) >= 0 || m.bottleneckStationIds.indexOf(stations[s + 1].id) >= 0;
      for (var k = 0; k < 3; k++) {
        var c = el('circle', { r: 4, cx: 0, cy: y, 'class': 'tw-packet' + (bnSeg ? ' bn' : '') });
        svg.appendChild(c);
        packets.push({ node: c, seg: s, phase: k / 3, speed: 1 / Math.max(1, m.effectiveCycleTimes[stations[s].id]), bn: bnSeg });
      }
    }
    // 图例
    var lg = el('text', { x: 20, y: 168, 'class': 'tw-st-ct' });
    lg.textContent = '● 流转料件　橙=瓶颈段　点「开始流转」观察节拍；运行 DES 看量化结果';
    svg.appendChild(lg);
  }

  function tick() {
    if (!playing) return;
    animT += 0.012;
    packets.forEach(function (p) {
      var x1 = 70 + p.seg * ((1060 - 140) / (stations.length - 1)) + 59;
      var x2 = 70 + (p.seg + 1) * ((1060 - 140) / (stations.length - 1)) - 59;
      var pos = (animT * p.speed * 26 + p.phase) % 1;
      p.node.setAttribute('cx', x1 + (x2 - x1) * pos);
      p.node.setAttribute('opacity', 0.35 + 0.6 * Math.sin(Math.PI * pos));
    });
    animId = requestAnimationFrame(tick);
  }

  /* ---------- 渲染：三方案 ---------- */
  function renderPlans() {
    var bestUpn = Math.max.apply(null, plans.map(function (p) { return p.afterMetrics.theoreticalUph; }));
    $('twPlans').innerHTML = plans.map(function (p, i) {
      var best = p.afterMetrics.theoreticalUph === bestUpn;
      return '<div class="tw-plan' + (best ? ' best' : '') + '">' +
        '<div class="pt">' + esc(p.title) + (best ? '<span class="tw-pill">推荐</span>' : '') + '</div>' +
        '<div class="ps">' + esc(p.subtitle || '') + '</div>' +
        '<div class="pm"><span>UPH <b>' + p.afterMetrics.theoreticalUph.toFixed(1) + '</b></span>' +
        '<span>增益 <b>' + (p.uphGainPct >= 0 ? '+' : '') + p.uphGainPct.toFixed(1) + '%</b></span>' +
        '<span>平衡率 <b>' + p.afterMetrics.lineBalanceRatePct.toFixed(1) + '%</b></span></div>' +
        '<div class="pd">' + esc(p.summary) + '</div>' +
        '<ul class="pa">' + p.actions.map(function (a) { return '<li>' + esc(a.stationName) + '：' + esc(a.note) + '</li>'; }).join('') + '</ul>' +
        '<div style="font-size:10px;color:#475569;margin-top:auto">' + esc(p.note) + '</div>' +
        '</div>';
    }).join('');
  }

  /* ---------- 计算与刷新 ---------- */
  function resetSim(){
    simResult=null;
    $('twSimBody').replaceChildren();
    $('twSimBadge').textContent='待仿真';
    $('twSimMeta').textContent='尚未运行';
    setOut('twSimNote','');
  }
  const keys=['Labor','Power','Kw','Wip','Oh','Roll','Speed','Width','Hours','Jitter'];
  const capture=()=>({stations:Twin.cloneStations(stations),values:Object.fromEntries(keys.map(k=>[k,$('tw'+k).value]))});
  const defaults=capture();
  let scope='',standalone;
  window.TwinProject={capture,apply(d){
    $('twWidth').value=d.width/1000;$('twSpeed').value=d.speed;
    setOut('twCostOut','已带入幅宽与线速，请重新计算加工成本。');
  }};
  for(const key of keys)$('tw'+key).addEventListener('input',()=>{
    if(key==='Jitter')resetSim();
    else setOut('twCostOut','参数已变更，请重新计算成本。');
    window.Projects?.mark();
  });
  document.addEventListener('desk-context',()=>{
    const next=window.Projects?.scope()||'';
    if(next===scope)return;
    if(!scope)standalone=capture();
    scope=next;
    const state=(scope?window.Projects.data().state.twin:standalone)||defaults;
    stations=Twin.importConfig(JSON.stringify({stations:state.stations})).stations;
    for(const k of keys)$('tw'+k).value=state.values?.[k]??defaults.values[k];
    $('twCfg').value='';setOut('twCfgOut','');recompute();
  });
  function recompute() {
    plans = Twin.comparePlans(stations, { extra: 2, targetUph: 72 });
    renderKpis();
    renderStations();
    renderTopology();
    renderPlans();
    resetSim();
    setOut('twCostOut','请按当前参数重新计算成本。');
    window.Projects?.mark();
  }

  function setOut(id, text, err) {
    var o = $(id);
    o.textContent = text;
    o.classList.toggle('err', !!err);
  }

  /* ---------- 事件 ---------- */
  $('twStBody').addEventListener('input', function (e) {
    var t = e.target;
    if (!t.dataset || t.dataset.i === undefined || t.dataset.f === undefined) return;
    var i = Number(t.dataset.i), f = t.dataset.f;
    var v = Number(t.value);
    if (!isFinite(v)) return;
    if (f === 'cycleTime') v = Math.max(1, v);
    if (f === 'parallelCount') v = clampInt(v, 1, 4);
    if (f === 'initialWip') v = Math.max(0, Math.floor(v));
    if (f === 'bufferCapacity') v = Math.max(1, Math.floor(v));
    stations[i][f] = v;
    recompute();
  });
  function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.floor(v))); }

  $('twPlay').addEventListener('click', function () {
    if (playing) return;
    playing = true;
    animT = 0;
    tick();
  });
  $('twStop').addEventListener('click', function () {
    playing = false;
    if (animId) cancelAnimationFrame(animId);
  });
  /* 切到别的页签时暂停动画循环，避免后台空转；切回不自动恢复，由用户显式点播放 */
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () {
      if (playing && document.body.dataset.view !== 'twin') {
        playing = false;
        if (animId) cancelAnimationFrame(animId);
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }
  $('twSim').addEventListener('click', function () {
    try {
      var jitter = Math.max(0, Math.min(0.5, Number($('twJitter').value) || 0));
      simResult = Twin.simulate(stations, { durationSec: 3600, jitter: jitter, seed: 20261121 });
      renderSim(simResult);
      $('twSimBadge').textContent = '仿真完成';
    } catch (err) { setOut('twSimNote', '仿真失败：' + err.message, true); }
  });
  function renderSim(r) {
    $('twSimMeta').textContent = 'duration ' + Math.round(r.durationSec) + 's · UPH ' + r.actualUph.toFixed(1);
    var bnIds = Twin.metrics(stations).bottleneckStationIds;
    $('twSimBody').innerHTML = r.stationStats.map(function (s) {
      var bn = bnIds.indexOf(s.stationId) >= 0;
      return '<tr class="' + (bn ? 'bn' : '') + '"><td>' + esc(s.stationName) + '</td><td>' + s.produced + '</td><td>' + s.utilizationPct.toFixed(1) + '%</td><td>' + s.idlePct.toFixed(1) + '%</td><td>' + s.maxQueue + '</td><td>' + s.blockedEvents + '</td></tr>';
    }).join('');
    $('twSimNote').textContent = '仿真产出 ' + r.produced + ' 件 / ' + Math.round(r.durationSec) + 's，折算 ' + r.actualUph.toFixed(1) + ' 件/h；seed ' + r.seed + '，波动 ' + (r.jitter * 100).toFixed(0) + '%。' + r.note;
  }

  $('twApplyBest').addEventListener('click', function () {
    var best = plans.reduce(function (a, b) { return b.afterMetrics.theoreticalUph > a.afterMetrics.theoreticalUph ? b : a; }, plans[0]);
    stations = Twin.cloneStations(best.configs);
    recompute();
    setOut('twCfgOut', '已应用：' + best.title + '。参数表与指标已更新，可继续微调或导出配置。');
  });
  $('twCost').addEventListener('click', function () {
    try {
      var params = {
        laborRate: $('twLabor').value, powerRate: $('twPower').value, machineKw: $('twKw').value,
        wipCost: $('twWip').value, overheadRate: $('twOh').value, rollLengthM: $('twRoll').value,
        lineSpeedMPerMin: $('twSpeed').value, widthM: $('twWidth').value, hoursPerShift: $('twHours').value
      };
      var c = Twin.cost(stations, params);
      setOut('twCostOut', [
        '等效产出 ' + c.outputUnits.toFixed(3) + ' 卷 · 受限于'+c.limit+' / ' + c.hours + 'h',
        '人工 ' + c.laborCost.toFixed(2) + ' + 能耗 ' + c.powerCost.toFixed(2) + ' + WIP ' + c.wipCost.toFixed(2) + ' + 公辅 ' + c.overheadCost.toFixed(2) + ' = ' + c.totalCost.toFixed(2) + ' 元',
        '元/米 ' + c.costPerMeter.toFixed(4) + ' | 元/㎡ ' + c.costPerSquareMeter.toFixed(4) + ' | 元/卷 ' + c.costPerRoll.toFixed(2),
        c.formula.join('\n'), c.note
      ].join('\n'));
    } catch (err) { setOut('twCostOut', '计算失败：' + err.message, true); }
  });
  $('twExport').addEventListener('click', function () {
    var params = { laborRate: $('twLabor').value, powerRate: $('twPower').value, machineKw: $('twKw').value, wipCost: $('twWip').value, overheadRate: $('twOh').value, rollLengthM: $('twRoll').value, lineSpeedMPerMin: $('twSpeed').value, widthM: $('twWidth').value, hoursPerShift: $('twHours').value };
    $('twCfg').value = Twin.exportConfig(stations, params);
    setOut('twCfgOut', '已导出到文本框，可复制保存为本地 JSON 文件。');
  });
  $('twImport').addEventListener('click', function () {
    try {
      var r = Twin.importConfig($('twCfg').value);
      if(!r.stations.every(x=>typeof x.id==='string'&&x.id.trim()&&typeof x.name==='string'&&x.name.trim()))throw Error('工位需具备编号与名称。');
      stations = r.stations;
      if (r.cost && typeof r.cost === 'object') {
        ['Labor', 'Power', 'Kw', 'Wip', 'Oh', 'Roll', 'Speed', 'Width', 'Hours'].forEach(function (k) {
          var key = { Labor: 'laborRate', Power: 'powerRate', Kw: 'machineKw', Wip: 'wipCost', Oh: 'overheadRate', Roll: 'rollLengthM', Speed: 'lineSpeedMPerMin', Width: 'widthM', Hours: 'hoursPerShift' }[k];
          if (r.cost[key] !== undefined) $('tw' + k).value = r.cost[key];
        });
      }
      recompute();
      setOut('twCfgOut', '导入成功：' + stations.length + ' 个工序。');
    } catch (err) { setOut('twCfgOut', '导入失败：' + err.message, true); }
  });
  $('twReset').addEventListener('click', function () {
    stations = Twin.cloneStations(Twin.DEFAULT_STATIONS);
    recompute();
    setOut('twCfgOut', '已恢复默认产线（放卷/涂布/干燥/收卷/分切）。');
  });

  /* 入口按钮：只对自建页签切换，不碰受限页逻辑，对所有身份可见 */
  var tabs = document.getElementById('tabs');
  if (tabs && !document.getElementById('twinEntry')) {
    var b = document.createElement('button');
    b.id = 'twinEntry';
    b.type = 'button';
    b.setAttribute('data-view', 'twin');
    b.title = '产线数字孪生：节拍、瓶颈、三方案优化与成本测算';
    b.textContent = '产线孪生';
    tabs.appendChild(b);
  }

  recompute();
})();
