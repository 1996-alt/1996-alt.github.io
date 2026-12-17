/* 狭缝涂布仿生链 UI（原生 DOM，零依赖、零网络）。
   自包含 #view-slot；不注册 window.CALCS，不改 app.js 逻辑。
   真实产线为双辊，狭缝模型仅作公开资料参考，二者在界面上严格分栏。 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var Slot = window.Slot;
  if (!Slot) return;
  var host = document.getElementById('view-slot');
  if (!host) return;

  var KEY = 'coating.slot.v1';
  var saved = load();
  var states = cleanStates(saved && saved.states);
  var calc = mergeDefaults(saved && saved.calc);
  var line = mergeLine(saved && saved.line);
  var lineResult = null;
  var selected = findOrgan(saved && saved.selected) ? saved.selected : 'glue';

  function $(id) { return document.getElementById(id); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(v) { return isFinite(Number(v)); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      return (o && typeof o === 'object') ? o : null;
    } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ states: states, calc: calc, line: line, selected: selected })); }
    catch (e) { /* 隐私模式或配额满：不影响本机计算 */ }
  }
  function mergeDefaults(raw) {
    var out = clone(Slot.SLOT_MODEL.defaults);
    if (raw && typeof raw === 'object') {
      Object.keys(out).forEach(function (k) {
        if (raw[k] !== undefined && isNum(raw[k])) out[k] = Number(raw[k]);
      });
    }
    return out;
  }
  function mergeLine(raw) {
    var out = clone(Slot.LINE.defaults);
    if (raw && typeof raw === 'object') {
      Object.keys(out).forEach(function (k) {
        if (raw[k] !== undefined && isNum(raw[k])) out[k] = Number(raw[k]);
      });
    }
    return out;
  }
  function cleanStates(raw) {
    var out = {};
    Slot.ORGANS.forEach(function (o) {
      o.params.forEach(function (p) {
        var pid = o.id + '.' + p.id;
        var v = raw && raw[pid] !== undefined ? raw[pid] : p.value;
        out[pid] = p.check === 'text' ? String(v) : (isNum(v) ? Number(v) : p.value);
      });
    });
    return out;
  }
  function findOrgan(id) {
    for (var i = 0; i < Slot.ORGANS.length; i++) if (Slot.ORGANS[i].id === id) return Slot.ORGANS[i];
    return null;
  }
  function findParam(pid) {
    var dot = String(pid).indexOf('.');
    if (dot < 0) return null;
    var o = findOrgan(String(pid).slice(0, dot));
    if (!o) return null;
    var p = o.params.filter(function (x) { return x.id === String(pid).slice(dot + 1); })[0];
    return p ? { organ: o, param: p, pid: pid } : null;
  }
  // 与 slot-core.health() 的判定口径保持一致：越界异常、贴边预警、恰好边界仍合规。
  function paramStatus(p, value) {
    if (p.check === 'text') return { level: 'ok', label: '—' };
    var v = Number(value);
    if (!isFinite(v)) return { level: 'alert', label: '非法' };
    if (v < p.min || v > p.max) return { level: 'alert', label: '异常' };
    var span = p.max - p.min;
    var band = span * 0.02;
    if (span > 0 && ((v > p.min && v <= p.min + band) || (v < p.max && v >= p.max - band))) {
      return { level: 'warn', label: '预警' };
    }
    return { level: 'ok', label: '健康' };
  }

  /* ---------- 静态结构：所有用户输入都通过 textContent / value 写入，不拼进 innerHTML ---------- */
  host.innerHTML = [
    '<div class="sl-head"><div>',
    '<div class="sl-eyebrow">Slot Coating · Digital Twin · Bionic Chain</div>',
    '<h2>狭缝涂布 · 从配胶到分切的仿生数字孪生</h2>',
    '<p class="sl-sub">狭缝涂布为主模型：参数进去就能跑通瓶颈、产能、UV 能量、卷径与报警。把整条线看成一个生命体：配胶是消化、供胶是循环、涂布是成皮、干燥是呼吸、UV 是光合、收卷是肌肉、分切是骨骼、检验是免疫。借鉴电芯产线数字孪生的指标层与瓶颈逻辑，全部在本机计算。</p>',
    '</div><div class="sl-badge">SLOT · LOCAL · OFFLINE · v' + esc(Slot.VERSION) + '</div></div>',

    '<div class="sl-warning"><b>口径先行：</b>本模块已切换为狭缝涂布主模型。' + esc(Slot.LINE_NOTE) + ' 下方「仿生链器官参数」保留 400SG 真线工艺参数基准 / CP / PFMEA / 配胶工艺参数基准 / UV 指导书作为对照，双辊数据不可直接套到狭缝模头。</div>',

    '<div class="sl-kpis" id="slKpis"></div>',

    '<div class="sl-panel sl-twin-panel"><h3><span class="sl-dot"></span>狭缝产线数字孪生 · 参数跑通 <span class="sl-tag" id="slLineState"></span></h3>',
    '<div class="sl-kpis" id="slLineKpis"></div>',
    '<div class="sl-line-grid">',
    '<div class="sl-line-inputs"><h4>关键参数输入窗口</h4><div class="sl-fields" id="slLineFields"></div>',
    '<div class="sl-toolbar"><button class="sl-btn" id="slLineRun" type="button">重新运行产线仿真</button><button class="sl-btn ghost" id="slLineReset" type="button">恢复默认产线参数</button></div>',
    '<div class="sl-note">改动任意输入即自动重算。垫片是工程候选值，使用前必须按现场 SOP 确认；卷径上限、烘箱长度与设备能力上限为可改工程输入。</div></div>',
    '<div class="sl-line-out"><h4>仿真结论</h4><pre class="sl-out" id="slLineOut"></pre><div class="sl-metrics" id="slLineMetrics"></div></div>',
    '</div>',
    '<div class="sl-line-cols">',
    '<div><h4>工序能力 · 瓶颈定位</h4><div id="slStations"></div></div>',
    '<div><h4>报警清单 · 限制与处置</h4><div id="slAlarms"></div></div>',
    '</div>',
    '<h4 class="sl-subhead">所有发送参数与报警限制</h4>',
    '<div class="sl-param-wrap"><table><thead><tr><th>参数</th><th>当前值</th><th>单位</th><th>来源 / 限制</th><th>状态</th></tr></thead><tbody id="slSentBody"></tbody></table></div>',
    '<div class="sl-note" id="slLineNote"></div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>仿生链 · 八器官反射弧 <span class="sl-tag" id="slChainTag">点节点查看参数</span></h3>',
    '<div class="sl-chain" id="slChain" aria-label="从配胶到检验的八个仿生器官"></div>',
    '<div class="sl-chain-hint">节点颜色即器官颜色；状态由参数是否落在规格内计算，绿色健康 / 橙色预警 / 红色异常。</div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>器官反射弧 · <span id="slReflectTitle"></span> <span class="sl-tag" id="slReflectState"></span></h3>',
    '<div class="sl-reflect-grid">',
    '<div class="sl-reflect-side"><h4>器官隐喻</h4><p id="slReflectDesc"></p>',
    '<h4>感知输入</h4><div class="sl-inputs" id="slInputs"></div>',
    '<h4>反馈回路</h4><div class="sl-feedback" id="slFeedback"></div></div>',
    '<div class="sl-param-wrap"><table><thead><tr><th>参数</th><th>当前值</th><th>规格</th><th>单位</th><th>来源单元格</th><th>状态</th></tr></thead><tbody id="slParamBody"></tbody></table>',
    '<div class="sl-note">改动即时重算链路健康度，只存在这台电脑的浏览器里；导出配置可备份或迁移。</div></div>',
    '</div></div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>狭缝涂布参考模型 <span class="sl-tag">公开资料 · 非本产线实测</span></h3>',
    '<div class="sl-calc-grid"><div>',
    '<div class="sl-fields">' +
    '<label class="sl-field">流量 Q（mL/min）<input id="slFlow" type="number" step="any"></label>' +
    '<label class="sl-field">幅宽 W（m）<input id="slWidth" type="number" step="any"></label>' +
    '<label class="sl-field">线速 U（m/min）<input id="slSpeed" type="number" step="any"></label>' +
    '<label class="sl-field">体积固含 0~1<input id="slSolid" type="number" step="0.01"></label>' +
    '<label class="sl-field">浆料密度 ρ（g/cm³）<input id="slDensity" type="number" step="any"></label>' +
    '<label class="sl-field">黏度 μ（mPa·s）<input id="slViscosity" type="number" step="any"></label>' +
    '<label class="sl-field">表面张力 σ（mN/m）<input id="slSigma" type="number" step="any"></label>' +
    '<label class="sl-field">涂布间隙 G（μm）<input id="slGap" type="number" step="any"></label>',
    '</div><div class="sl-note">参考窗口：Ca ≈ 0.001~1；G* = G/t_wet &gt; 1~2；高速润湿稳定间隙 80~150 μm；量产常见间隙 100~300 μm。</div></div>',
    '<div><pre class="sl-out" id="slCalcOut"></pre><div class="sl-metrics" id="slCalcMetrics"></div></div>',
    '</div></div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>狭缝涂布缺陷图谱 · 快速归因</h3>',
    '<div style="overflow-x:auto"><table><thead><tr><th>缺陷</th><th>典型成因</th><th>优先动作</th></tr></thead><tbody id="slDefectBody"></tbody></table></div>',
    '<div class="sl-note">周期性横纹先按 f = U / 节距 换算频率，再与泵、辊转频和张力信号对照；现场仍须结合上游真空、表面张力、流变与在线膜厚复核。</div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>' + esc(Slot.TRIAL_TEMPLATE.title) + ' <span class="sl-tag">小试 · 涂布窗口</span></h3>',
    '<div class="sl-param-wrap"><table><thead><tr>' + Slot.TRIAL_TEMPLATE.columns.map(function (c) {
      return '<th>' + esc(c) + '</th>';
    }).join('') + '</tr></thead><tbody id="slTrialBody"></tbody></table></div>',
    '<div class="sl-note">' + esc(Slot.TRIAL_TEMPLATE.note) + '</div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>狭缝涂布资料索引 <span class="sl-tag">离线题录 · 不联网访问</span></h3>',
    '<div class="sl-ref-grid" id="slRefGrid"></div>',
    '<div class="sl-note">题录来自用户新增资料库；本离线版只保留标题与主题标签，不加载任何外部链接。需要原文时请按标题在外部检索。</div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>配置保存 / 恢复 <span class="sl-tag">仅本机 · 无账号与云端地址</span></h3>',
    '<div class="sl-toolbar"><button class="sl-btn" id="slExport" type="button">导出配置 JSON</button>',
    '<button class="sl-btn ghost" id="slImport" type="button">校验并导入</button>',
    '<button class="sl-btn ghost" id="slReset" type="button">恢复默认参数</button></div>',
    '<textarea class="sl-cfg" id="slCfg" spellcheck="false" placeholder="点导出生成配置；或粘贴配置后点导入"></textarea>',
    '<div class="sl-cfg-out" id="slCfgOut">配置含 8 个器官参数、狭缝参考模型与产线孪生参数，不含任何账号、令牌或云端地址。</div>',
    '</div>',

    '<div class="sl-panel"><h3><span class="sl-dot"></span>数据来源与质量备注</h3>',
    '<ul class="sl-source-list">' +
    '<li><b>真线参数：</b>公开版不附 SOP 原件。模块对照线别文案以「示例对照线」为准；历史文案若写「18号线」仅作提示，不以之改写任何原件。</li>',
    '<li><b>双辊而非狭缝：</b>资料中的双辊间隙显示值 M=360 / G=410 μm，规格 380±35 μm；这是真线口径，狭缝模头间隙不可直接套用。</li>',
    '<li><b>固含口径待现场确认：</b>4# 胶固含 6.5~7.5% 与 CP 中 10±5% 表述不一致，界面按来源原样保留，不做合并计算。</li>',
    '<li><b>膜厚管控环节不同：</b>胶厚 400±20 μm 与 400±40 μm 分别对应不同检验 / 管控环节，引用时请连同来源单元格一起看。</li>',
    '<li><b>PFMEA 措施后字段：</b>S/O/D/AP 大多空白，本模块不臆造风险等级，只显示工艺参数基准与 CP 已有规格。</li>',
    '<li><b>DWG 图纸：</b>示例对照线图纸仅作布局参考，未参与参数计算；本次参数源以工艺参数基准 / CP / PFMEA / 流程图为准。</li>',
    '</ul></div>'
  ].join('');

  /* ---------- 渲染 ---------- */
  function kpi(k, v, unit, d, level) {
    return '<div class="sl-kpi ' + esc(level || '') + '"><div class="k">' + esc(k) + '</div>' +
      '<div class="v">' + esc(v) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div>' +
      '<div class="d">' + esc(d) + '</div></div>';
  }
  function renderKpis() {
    var ov = Slot.overall(states);
    var bad = ov.organs.filter(function (h) { return h.level === 'alert'; }).length;
    var warn = ov.organs.filter(function (h) { return h.level === 'warn'; }).length;
    $('slKpis').innerHTML = [
      kpi('链路健康度', ov.score.toFixed(1), '/100', '八器官平均值', ov.level === '健康' ? 'ok' : (ov.level === '预警' ? 'warn' : 'alert')),
      kpi('链路状态', ov.level, '', bad + ' 个异常 · ' + warn + ' 个预警', ov.level === '健康' ? 'ok' : (ov.level === '预警' ? 'warn' : 'alert')),
      kpi('器官数量', String(Slot.ORGANS.length), '个', '每个均有反射弧四要素', 'ok'),
      kpi('模型口径', '狭缝涂布', '', '双辊工艺参数基准仅作对照', '')
    ].join('');
  }
  function renderChain() {
    var ov = Slot.overall(states);
    var map = {};
    ov.organs.forEach(function (h) { map[h.id] = h; });
    $('slChain').innerHTML = Slot.ORGANS.map(function (o) {
      var h = map[o.id] || { level: 'ok', label: '健康', score: 100 };
      return '<button type="button" class="sl-node' + (selected === o.id ? ' active' : '') + '"' +
        ' data-organ="' + esc(o.id) + '" style="--o:' + esc(o.color) + '"' +
        ' aria-label="' + esc(o.name + ' ' + o.organ + ' ' + h.label) + '">' +
        '<span class="sl-pulse"></span><span class="sl-organ">' + esc(o.organ) + '</span>' +
        '<b>' + esc(o.name) + '</b><span class="sl-state ' + esc(h.level) + '">' +
        esc(h.label) + ' · ' + h.score + '</span></button>';
    }).join('');
  }
  function renderReflect() {
    var o = findOrgan(selected);
    if (!o) return;
    var hs = Slot.health(states);
    var h = hs.filter(function (x) { return x.id === o.id; })[0] || { level: 'ok', label: '健康' };
    $('slReflectTitle').textContent = o.name + ' · ' + o.organ;
    $('slReflectState').textContent = h.label;
    $('slReflectState').style.color = h.level === 'alert' ? '#c55b62' : (h.level === 'warn' ? '#d99a3c' : '#4a9d7c');
    $('slReflectDesc').textContent = o.desc;
    $('slInputs').innerHTML = o.inputs.map(function (x) { return '<span class="sl-input-chip">' + esc(x) + '</span>'; }).join('');
    $('slFeedback').textContent = o.feedback;
    $('slParamBody').innerHTML = o.params.map(function (p) {
      var pid = o.id + '.' + p.id;
      var value = states[pid] !== undefined ? states[pid] : p.value;
      var st = paramStatus(p, value);
      var input = p.check === 'text'
        ? '<input type="text" data-pid="' + esc(pid) + '" value="' + esc(value) + '">'
        : '<input type="number" step="any" data-pid="' + esc(pid) + '" value="' + esc(value) + '">';
      return '<tr><td class="sl-param">' + esc(p.label) + '</td><td>' + input + '</td>' +
        '<td>' + esc(p.spec) + '</td><td>' + esc(p.unit) + '</td>' +
        '<td class="sl-src">' + esc(p.source) + '</td>' +
        '<td class="sl-lv ' + esc(st.level) + '" data-status-for="' + esc(pid) + '">' + esc(st.label) + '</td></tr>';
    }).join('');
  }
  function refreshStatus() {
    renderKpis();
    renderChain();
    var cells = $('slParamBody').querySelectorAll('[data-status-for]');
    Array.prototype.forEach.call(cells, function (td) {
      var info = findParam(td.getAttribute('data-status-for'));
      if (!info) return;
      var st = paramStatus(info.param, states[info.pid]);
      td.className = 'sl-lv ' + st.level;
      td.textContent = st.label;
    });
    var o = findOrgan(selected);
    var h = Slot.health(states).filter(function (x) { return x.id === selected; })[0];
    if (o && h) {
      $('slReflectState').textContent = h.label;
      $('slReflectState').style.color = h.level === 'alert' ? '#c55b62' : (h.level === 'warn' ? '#d99a3c' : '#4a9d7c');
    }
  }
  function renderCalcFields() {
    $('slFlow').value = calc.flow;
    $('slWidth').value = calc.width;
    $('slSpeed').value = calc.speed;
    $('slSolid').value = calc.solid;
    $('slDensity').value = calc.density;
    $('slViscosity').value = calc.viscosity;
    $('slSigma').value = calc.sigma;
    $('slGap').value = calc.gap;
  }
  function renderCalc() {
    var out = $('slCalcOut');
    try {
      var r = Slot.slotCalculate(calc);
      out.className = 'sl-out';
      out.textContent = [
        '湿膜厚度 t_wet  ' + r.twetUm.toFixed(2) + ' μm',
        '干膜厚度 t_dry  ' + r.tdryUm.toFixed(2) + ' μm',
        '面密度  S       ' + r.areaLoading.toFixed(2) + ' g/m²',
        '毛细管数 Ca     ' + r.capillaryNumber.toFixed(4),
        '无量纲间隙 G*   ' + r.gapRatio.toFixed(2),
        '剪切速率 γ      ' + r.shearRate.toFixed(1) + ' s⁻¹',
        '', r.windowNote, '', r.formula.join('\n'), '', r.note
      ].join('\n');
      $('slCalcMetrics').innerHTML = [
        '<div class="sl-metric"><b>' + r.twetUm.toFixed(1) + '</b><span>湿膜 μm</span></div>',
        '<div class="sl-metric"><b>' + r.tdryUm.toFixed(1) + '</b><span>干膜 μm</span></div>',
        '<div class="sl-metric"><b>' + r.capillaryNumber.toFixed(3) + '</b><span>Ca</span></div>',
        '<div class="sl-metric"><b>' + r.gapRatio.toFixed(2) + '</b><span>G*</span></div>'
      ].join('');
    } catch (err) {
      out.className = 'sl-out err';
      out.textContent = '计算失败：' + err.message;
      $('slCalcMetrics').innerHTML = '';
    }
  }
  /* ---------- R5 狭缝产线数字孪生 ---------- */
  var LINE_KEYS = Object.keys(Slot.LINE_LABELS);
  function lineLevel(level) { return level === '异常' ? 'alert' : (level === '预警' ? 'warn' : 'ok'); }
  function renderLineFields() {
    $('slLineFields').innerHTML = LINE_KEYS.map(function (k) {
      var label = Slot.LINE_LABELS[k];
      var unit = Slot.LINE.units[k] || '—';
      var hint = Slot.LINE.sources[k] || '工程输入';
      if (k === 'shimUm') {
        var known = Slot.SHIMS.some(function (s) { return s.value === line[k]; });
        var opts = (known ? '' : '<option value="' + esc(line[k]) + '" selected>自定义 ' + esc(line[k]) + ' μm（须按 SOP 确认）</option>') +
          Slot.SHIMS.map(function (s) {
            return '<option value="' + s.value + '"' + (s.value === line[k] ? ' selected' : '') + '>' + esc(s.label) + '</option>';
          }).join('');
        return '<label class="sl-field" title="' + esc(hint) + '">' + esc(label) + '（' + esc(unit) + '）' +
          '<select data-line="' + k + '">' + opts + '</select></label>';
      }
      var step = (k === 'solid' || k === 'pumpK' || k === 'coatLengthRatio') ? '0.001' : 'any';
      return '<label class="sl-field" title="' + esc(hint) + '">' + esc(label) + '（' + esc(unit) + '）' +
        '<input type="number" step="' + step + '" data-line="' + k + '" value="' + esc(line[k]) + '"></label>';
    }).join('');
  }
  function renderLine() {
    var r, out = $('slLineOut');
    try { r = Slot.lineCalculate(line); }
    catch (err) {
      out.className = 'sl-out err';
      out.textContent = '仿真失败：' + err.message;
      $('slLineKpis').innerHTML = '';
      $('slLineMetrics').innerHTML = '';
      $('slStations').innerHTML = '';
      $('slAlarms').innerHTML = '<div class="sl-alarm alert">' + esc(err.message) + '</div>';
      $('slSentBody').innerHTML = '';
      $('slLineState').textContent = '参数错误';
      $('slLineState').style.color = '#c55b62';
      return;
    }
    out.className = 'sl-out';
    var lv = lineLevel(r.level);
    $('slLineState').textContent = r.level + ' · ' + r.alarms.length + ' 条报警';
    $('slLineState').style.color = lv === 'alert' ? '#c55b62' : (lv === 'warn' ? '#d99a3c' : '#4a9d7c');

    $('slLineKpis').innerHTML = [
      kpi('瓶颈工序', r.bottleneck.name, '', r.bottleneck.capacity.toFixed(2) + ' m/min · ' + r.bottleneck.cycleSecPerM.toFixed(2) + ' s/m', lv),
      kpi('产线平衡率', r.balanceRatePct.toFixed(1), '%', '损失 ' + (100 - r.balanceRatePct).toFixed(1) + '%', r.balanceRatePct < 60 ? 'warn' : 'ok'),
      kpi('8h 理论产出', r.shift8hMeters.toFixed(0), 'm', r.rollsPer8h.toFixed(1) + ' 卷（按每卷米数）', 'ok'),
      kpi('UV 能量', r.energy.pass ? '满足' : '不足', '', r.energy.dose.toFixed(0) + ' / ' + r.energy.target.toFixed(0) + ' mJ/cm²', r.energy.pass ? 'ok' : 'alert'),
      kpi('收卷卷径', r.roll.diameterMm.toFixed(0), 'mm', '上限 ' + r.roll.maxDiameterMm.toFixed(0) + ' · 可卷 ' + r.roll.maxMeters.toFixed(0) + ' m', r.roll.pass ? 'ok' : 'alert')
    ].join('');

    out.textContent = [
      '瓶颈：' + r.bottleneck.name + '（' + r.bottleneck.capacity.toFixed(2) + ' m/min，' + r.bottleneck.cycleSecPerM.toFixed(2) + ' s/m）',
      '产能：' + r.metersPerHour.toFixed(1) + ' m/h；8h ' + r.shift8hMeters.toFixed(0) + ' m ≈ ' + r.rollsPer8h.toFixed(1) + ' 卷',
      '平衡率：' + r.balanceRatePct.toFixed(1) + '%',
      '',
      '【供胶 / 泵速】设定 ' + r.pump.actualRpm.toFixed(1) + ' rpm；需求 ' + r.pump.requiredRpm.toFixed(1) + ' rpm；偏差 ' + r.pump.deviationPct.toFixed(1) + '%',
      '实际流量 ' + r.pump.flowActualMlMin.toFixed(0) + ' mL/min；需求 ' + r.pump.flowNeedMlMin.toFixed(0) + ' mL/min；单转供给 ' + r.pump.perRevG.toFixed(1) + ' g/rev',
      '实际湿膜 ' + r.pump.actualWetUm.toFixed(1) + ' μm / 目标 ' + r.pump.targetWetUm.toFixed(1) + ' μm；干面密度 ' + r.pump.dryGsm.toFixed(1) + ' g/m²，干膜 ' + r.pump.dryUm.toFixed(1) + ' μm',
      '',
      '【狭缝几何】内部垫片/狭缝 ' + r.gap.shimUm.toFixed(0) + ' μm；模唇到基材涂布间隙 ' + r.gap.coatGapUm.toFixed(0) + ' μm（两者独立）',
      'G* = ' + r.gap.gstar.toFixed(2) + '（窗口 ' + r.gap.window + '）；当前涂布间隙建议线速 ' + r.gap.speedMin.toFixed(2) + '~' + r.gap.speedMax.toFixed(2) + ' m/min',
      '',
      '【UV 能量】' + r.energy.formula,
      '当前剂量 ' + r.energy.dose.toFixed(0) + ' mJ/cm² / 目标 ' + r.energy.target.toFixed(0) + ' → ' + (r.energy.pass ? '满足' : '不足，需降速或增能量'),
      '能量允许最高线速 ' + r.energy.maxSpeedMPerMin.toFixed(2) + ' m/min；温度 ' + r.energy.temperatureC.toFixed(1) + ' / 上限 ' + r.energy.temperatureMaxC.toFixed(0) + ' ℃',
      '',
      '【收卷】' + r.roll.formula,
      '当前 ' + r.roll.diameterMm.toFixed(0) + ' mm / ' + r.roll.metersPerRoll.toFixed(0) + ' m；上限 ' + r.roll.maxDiameterMm.toFixed(0) + ' mm / ' + r.roll.maxMeters.toFixed(0) + ' m → ' + (r.roll.pass ? '未超限' : '超限，提前换卷'),
      '',
      '【报警】' + (r.alarms.length ? r.alarms.map(function (a) { return a.title + '(' + a.level + ')'; }).join('、') : '无'),
      '',
      r.note
    ].join('\n');

    $('slLineMetrics').innerHTML = [
      '<div class="sl-metric"><b>' + r.bottleneck.capacity.toFixed(2) + '</b><span>瓶颈 m/min</span></div>',
      '<div class="sl-metric"><b>' + r.pump.requiredRpm.toFixed(1) + '</b><span>需求泵速 rpm</span></div>',
      '<div class="sl-metric"><b>' + r.energy.dose.toFixed(0) + '</b><span>UV 剂量 mJ/cm²</span></div>',
      '<div class="sl-metric"><b>' + r.roll.diameterMm.toFixed(0) + '</b><span>当前卷径 mm</span></div>'
    ].join('');

    $('slStations').innerHTML = '<div class="sl-param-wrap"><table><thead><tr><th>工序</th><th>器官</th><th>能力 m/min</th><th>节拍 s/m</th><th>状态</th><th>依据</th></tr></thead><tbody>' +
      r.stations.map(function (s) {
        var bn = s.id === r.bottleneck.id;
        return '<tr' + (bn ? ' class="sl-bn"' : '') + '><td class="sl-param">' + esc(s.name) + (bn ? ' ★' : '') + '</td><td>' + esc(s.organ) + '</td>' +
          '<td>' + s.capacity.toFixed(2) + '</td><td>' + s.cycleSecPerM.toFixed(2) + '</td>' +
          '<td class="sl-lv ' + (bn ? 'alert' : 'ok') + '">' + (bn ? '瓶颈' : '正常') + '</td><td class="sl-src">' + esc(s.source) + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    $('slAlarms').innerHTML = r.alarms.length
      ? r.alarms.map(function (a) {
          return '<div class="sl-alarm ' + (a.level === 'alert' ? 'alert' : 'warn') + '"><b>' + esc(a.title) + '</b> · ' +
            esc(a.detail) + '<br><span>限制：' + esc(a.limit) + '</span></div>';
        }).join('')
      : '<div class="sl-alarm ok">当前全部参数与能力限制均在范围内，无报警。</div>';

    $('slSentBody').innerHTML = r.sentParams.map(function (s) {
      return '<tr><td class="sl-param">' + esc(s.label) + '</td><td>' + esc(s.value) + '</td><td>' + esc(s.unit) + '</td>' +
        '<td class="sl-src">' + esc(s.source) + '</td><td class="sl-lv ' + esc(s.level) + '">' +
        (s.level === 'alert' ? '异常' : (s.level === 'warn' ? '预警' : '正常')) + '</td></tr>';
    }).join('');
    $('slLineNote').textContent = '公式口径：' + r.formulas.join(' ｜ ');
    lineResult = r;
  }

  function renderDefects() {
    $('slDefectBody').innerHTML = Slot.SLOT_MODEL.defects.map(function (d) {
      return '<tr><td class="sl-param">' + esc(d.name) + '</td><td>' + esc(d.cause) + '</td><td>' + esc(d.action) + '</td></tr>';
    }).join('');
  }
  function renderTrial() {
    $('slTrialBody').innerHTML = Slot.TRIAL_TEMPLATE.rows.map(function (row) {
      return '<tr>' + row.map(function (cell, i) {
        return '<td' + (i === 0 || i === row.length - 1 ? ' class="sl-param"' : '') + '>' + esc(cell) + '</td>';
      }).join('') + '</tr>';
    }).join('');
  }
  function renderReferences() {
    $('slRefGrid').innerHTML = Slot.REFERENCES.map(function (x, i) {
      return '<div class="sl-ref-item"><b>' + (i + 1) + '. ' + esc(x.title) + '</b><span>' + esc(x.tag) + '</span></div>';
    }).join('');
  }
  function setCfgOut(text, err) {
    var o = $('slCfgOut');
    o.textContent = text;
    o.style.color = err ? '#c55b62' : '';
  }
  function renderAll() {
    renderKpis();
    renderChain();
    renderReflect();
    renderCalcFields();
    renderCalc();
    renderLineFields();
    renderLine();
  }

  /* ---------- 事件 ---------- */
  $('slChain').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.sl-node') : null;
    if (!btn || !$('slChain').contains(btn)) return;
    selected = btn.getAttribute('data-organ');
    save();
    renderChain();
    renderReflect();
  });
  $('slParamBody').addEventListener('input', function (e) {
    var t = e.target;
    var pid = t.getAttribute && t.getAttribute('data-pid');
    if (!pid) return;
    var info = findParam(pid);
    if (!info) return;
    if (info.param.check === 'text') states[pid] = t.value;
    else {
      var n = Number(t.value);
      if (!isFinite(n)) return;
      states[pid] = n;
    }
    save();
    refreshStatus();
  });
  var calcMap = { slFlow: 'flow', slWidth: 'width', slSpeed: 'speed', slSolid: 'solid', slDensity: 'density', slViscosity: 'viscosity', slSigma: 'sigma', slGap: 'gap' };
  Object.keys(calcMap).forEach(function (id) {
    $(id).addEventListener('input', function (e) {
      var raw = e.target.value;
      if (raw === '' || !isNum(raw)) {
        var out = $('slCalcOut');
        out.className = 'sl-out err';
        out.textContent = '请输入有效数字。';
        return;
      }
      calc[calcMap[id]] = Number(raw);
      save();
      renderCalc();
    });
  });
  function onLineField(e) {
    var t = e.target;
    var k = t.getAttribute && t.getAttribute('data-line');
    if (!k) return;
    var n = Number(t.value);
    if (!isFinite(n)) return;
    line[k] = n;
    save();
    renderLine();
  }
  $('slLineFields').addEventListener('input', onLineField);
  $('slLineFields').addEventListener('change', onLineField);
  $('slLineRun').addEventListener('click', function () { renderLine(); });
  $('slLineReset').addEventListener('click', function () {
    line = mergeLine(null);
    save();
    renderLineFields();
    renderLine();
  });
  $('slExport').addEventListener('click', function () {
    $('slCfg').value = Slot.exportConfig(states, calc, line);
    setCfgOut('已导出到文本框，可复制保存为本地 JSON 文件。');
  });
  $('slImport').addEventListener('click', function () {
    try {
      var r = Slot.importConfig($('slCfg').value);
      states = cleanStates(r.states);
      if (r.calc) calc = mergeDefaults(r.calc);
      if (r.line) line = mergeLine(r.line);
      renderAll();
      setCfgOut('导入成功：8 个器官参数、参考模型与产线孪生参数已恢复。');
    } catch (err) { setCfgOut('导入失败：' + err.message, true); }
  });
  $('slReset').addEventListener('click', function () {
    states = cleanStates({});
    calc = mergeDefaults(null);
    line = mergeLine(null);
    selected = 'glue';
    $('slCfg').value = '';
    save();
    renderAll();
    setCfgOut('已恢复默认参数：8 个器官健康，狭缝参考模型与产线孪生回到默认工作点。');
  });

  /* 入口按钮：在 app.js 绑定页签事件之前注入，确保所有身份都能切换 */
  var tabs = document.getElementById('tabs');
  if (tabs && !document.getElementById('slotEntry')) {
    var b = document.createElement('button');
    b.id = 'slotEntry';
    b.type = 'button';
    b.setAttribute('data-view', 'slot');
    b.title = '狭缝涂布数字孪生：垫片/泵速/线速/厚度/米数/卷径/能量/瓶颈与报警';
    b.textContent = '狭缝涂布';
    tabs.appendChild(b);
  }

  /* 供 bio.js 拟人化叙事读取：只读快照，不提供写接口 */
  window.SlotUI = {
    version: '1.1.0',
    getStates: function () { return clone(states); },
    getOverall: function () { return Slot.overall(states); },
    getLine: function () { return clone(line); },
    getLineResult: function () { return lineResult; },
    getSelected: function () { return selected; }
  };

  renderDefects();
  renderTrial();
  renderReferences();
  renderAll();
})();
