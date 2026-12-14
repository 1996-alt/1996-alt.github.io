/* 完全离线单机版增强层：零依赖、无网络、只增不删。
   加载顺序：所有原有脚本之后。不修改任何既有 id / class / 事件绑定。 */
(function () {
  'use strict';
  var D = window.OFFLINE_DATA;
  if (!D || !D.enabled) return;
  if (window.__offlineEnhanceReady) return;
  window.__offlineEnhanceReady = true;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function editable(n) {
    if (!n || !n.tagName) return false;
    var t = n.tagName.toLowerCase();
    return t === 'input' || t === 'textarea' || t === 'select' || n.isContentEditable;
  }
  function debounce(fn, ms) {
    var timer = null;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    };
  }

  /* ---------- 1. 页签名去重 + 补动态视图入口 ---------- */
  function fixTabs() {
    var tabs = $('#tabs');
    if (!tabs) return;
    var seen = Object.create(null);
    $$('button[data-view]', tabs).forEach(function (b) {
      var v = b.getAttribute('data-view');
      if (!v) return;
      if (seen[v]) { b.remove(); return; }   /* r1desk 静态 + 动态会重复，保留第一个 */
      seen[v] = true;
      tabs.setAttribute('role', 'tablist');
      b.setAttribute('role', 'tab');
      b.setAttribute('type', 'button');
      var view = document.getElementById('view-' + v);
      if (view) b.setAttribute('aria-controls', 'view-' + v);
    });
    ['twin', 'slot'].forEach(function (v) {
      var view = document.getElementById('view-' + v);
      if (!view || view.innerHTML.length < 500 || seen[v]) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-view', v);
      b.setAttribute('role', 'tab');
      b.textContent = v === 'twin' ? '数字孪生' : '狭缝涂布';
      tabs.appendChild(b);
      seen[v] = true;
    });
    syncActiveTab();
  }
  function syncActiveTab() {
    var v = document.body.getAttribute('data-view') || 'kb';
    $$('#tabs button[data-view]').forEach(function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && b.scrollIntoView) {
        try { b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); }
        catch (e) { /* 老浏览器忽略 */ }
      }
    });
  }

  /* ---------- 2. 无障碍属性补齐（含动态生成的节点） ---------- */
  function fixA11y(root) {
    var scope = root || document;
    $$('button', scope).forEach(function (b) {
      if (b.form) return;                    /* 表单内按钮保持默认 submit 语义 */
      if (!b.hasAttribute('type')) b.setAttribute('type', 'button');
    });
    $$('input,select,textarea', scope).forEach(function (n) {
      if (n.hasAttribute('aria-label') || n.hasAttribute('aria-labelledby')) return;
      var ctx = n.closest('.field,.fld,.calc-field,.row') || n.parentElement;
      var inlineLabel = ctx && ctx.querySelector ? ctx.querySelector('label') : null;
      var prev = n.previousElementSibling;
      var text = (n.labels && n.labels[0] && n.labels[0].textContent.trim()) ||
        (inlineLabel && inlineLabel.textContent.trim()) ||
        (prev && prev.textContent && prev.textContent.trim()) ||
        n.getAttribute('placeholder') || n.getAttribute('title') ||
        n.getAttribute('data-key') || n.id || n.name || '参数输入';
      n.setAttribute('aria-label', String(text).slice(0, 80));
    });
  }

  /* ---------- 3. 快捷键：/ 聚焦当前视图搜索，Esc 优先交给弹窗 ---------- */
  var SEARCH_OF = {
    kb: 'q', chem: 'chemQ', defect: 'defQ', peer: 'peerQ',
    calc: 'calcSearch', sop: 'sopProduct', ai: 'aiTopic', feedback: 'fbTitle'
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !editable(e.target)) {
      var id = SEARCH_OF[document.body.getAttribute('data-view')] || 'q';
      var n = document.getElementById(id) || document.getElementById('q');
      if (n) {
        e.preventDefault(); e.stopPropagation();
        n.focus(); if (n.select) n.select();
      }
      return;
    }
    if (e.key === 'Escape' && editable(e.target)) {
      var dlg = $('#sopDlg'), mask = $('#installMask');
      if ((dlg && !dlg.hidden) || (mask && !mask.hidden)) return; /* 让原弹窗逻辑先处理 */
      e.target.value = '';
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, true);

  /* ---------- 4. 图表页 file:// 兜底链接 ---------- */
  (function chartFallback() {
    var card = $('#view-chart .chart-card');
    if (!card || $('#chartOpenLink')) return;
    var a = document.createElement('a');
    a.id = 'chartOpenLink';
    a.className = 'chart-open-link';
    a.href = 'charts/solvent-lel.html';
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = '单独打开图表（本机 file:// 下 iframe 受限时可用） →';
    card.appendChild(a);
  })();

  /* ---------- 5. 本机数据备份 / 还原 ---------- */
  function stamp() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }
  function setMsg(box, text) { if (box) box.textContent = text; }
  function exportBackup(msg) {
    try {
      var data = {
        app: 'coating-assistant-offline',
        version: (window.APP_VERSION && window.APP_VERSION.v) || '',
        exportedAt: new Date().toISOString(),
        localStorage: {}
      };
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k === null) continue;
        data.localStorage[k] = localStorage.getItem(k);
      }
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '涂布工艺助手-本机备份-' + stamp() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      setMsg(msg, '已导出 ' + Object.keys(data.localStorage).length + ' 项本机设置。');
    } catch (e) {
      setMsg(msg, '导出失败：' + ((e && e.message) || '未知错误'));
    }
  }
  function importBackup(file, msg) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) { setMsg(msg, '请选择 .json 备份文件'); return; }
    file.text().then(function (text) {
      var obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || !obj.localStorage || typeof obj.localStorage !== 'object') {
        throw new Error('不是有效的备份文件');
      }
      var keys = Object.keys(obj.localStorage).filter(function (k) {
        return k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
      });
      if (!keys.length) throw new Error('备份里没有可还原的数据');
      if (!window.confirm('将用备份覆盖本机 ' + keys.length + ' 项设置并刷新页面。继续？')) return;
      keys.forEach(function (k) {
        var v = obj.localStorage[k];
        localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      });
      setMsg(msg, '已还原 ' + keys.length + ' 项，正在刷新…');
      setTimeout(function () { location.reload(); }, 700);
    }).catch(function (e) {
      setMsg(msg, '还原失败：' + ((e && e.message) || '文件无法解析'));
    });
  }
  function buildTools() {
    if ($('.offline-tools')) return;
    var box = document.createElement('div');
    box.className = 'offline-tools';

    var top = document.createElement('button');
    top.type = 'button'; top.textContent = '↑ 顶部';
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

    var print = document.createElement('button');
    print.type = 'button'; print.textContent = '🖨 打印本页';
    print.addEventListener('click', function () { window.print(); });

    var details = document.createElement('details');
    var summary = document.createElement('summary');
    summary.textContent = '本机数据备份 / 还原';
    details.appendChild(summary);

    var note = document.createElement('p');
    note.textContent = '导出本机设置、筛选与工艺记录（localStorage）。本机导入的 SOP 原件存在浏览器 IndexedDB，不在本备份内，请自行保留原文件。';
    details.appendChild(note);

    var row = document.createElement('div');
    row.className = 'ot-row';
    var btnExport = document.createElement('button');
    btnExport.type = 'button'; btnExport.textContent = '导出备份';
    var label = document.createElement('label');
    label.textContent = '导入备份';
    var file = document.createElement('input');
    file.type = 'file'; file.accept = '.json,application/json';
    label.appendChild(file);
    row.appendChild(btnExport); row.appendChild(label);
    details.appendChild(row);

    var msg = document.createElement('div');
    msg.className = 'ot-msg';
    details.appendChild(msg);

    btnExport.addEventListener('click', function () { exportBackup(msg); });
    file.addEventListener('change', function () { importBackup(file.files && file.files[0], msg); file.value = ''; });

    box.appendChild(top); box.appendChild(print); box.appendChild(details);
    document.body.appendChild(box);
  }

  /* ---------- 6. 试验优化工作台：记录 → 涂布窗口 → 方案对比 ---------- */
  function buildExperimentStudio() {
    if ($('#expEntry')) return;
    var tabs = $('#tabs'), main = document.querySelector('main.wrap');
    if (!tabs || !main) return;
    var entry = document.createElement('button');
    entry.id = 'expEntry'; entry.type = 'button'; entry.setAttribute('data-view', 'experiment');
    entry.textContent = '试验优化'; entry.title = '记录试验、查看涂布窗口、比较工艺方案';
    tabs.insertBefore(entry, $('#r1Entry'));
    var view = document.createElement('section');
    view.className = 'view'; view.id = 'view-experiment';
    view.innerHTML = '<div class="exp-head"><div><span class="eyebrow">COATING DESK · TRIAL LOOP</span><h2>试验优化工作台</h2><p>把线速、流量、湿厚和干面密度连成可复用的工艺记录。</p></div><div class="exp-badge">离线保存 · 可导出 CSV</div></div>' +
      '<div class="exp-grid"><form class="exp-card" id="expForm"><h3>记录一次试验</h3><div class="exp-fields">' +
      field('expBatch','批次','例如：浆料 A-2026-11') + field('expSpeed','线速','m/min', 'number', '10') + field('expFlow','流量','mL/min', 'number', '300') +
      field('expWidth','有效宽度','mm', 'number', '300') + field('expGap','涂布间隙','μm', 'number', '100') + field('expWet','湿厚','μm', 'number', '100') +
      field('expDry','干面密度','g/m²', 'number', '75') + field('expDefect','缺陷率','%', 'number', '0') +
      '</div><label class="exp-label">判定<select id="expStatus"><option value="stable">稳定</option><option value="unstable">失稳</option><option value="retest">待复测</option></select></label><label class="exp-label">备注<textarea id="expNote" rows="2" placeholder="记录液桥、横向轮廓、烘箱条件或缺陷位置"></textarea></label><div class="exp-actions"><button class="primary" type="submit">保存试验</button><button class="ghost" type="button" id="expExport">导出 CSV</button><button class="ghost" type="button" id="expClear">清空记录</button></div></form>' +
      '<div class="exp-card"><h3>涂布窗口</h3><p class="muted">以线速为横轴、湿厚为纵轴。绿色为稳定点，橙色为待复测，红色为失稳。</p><canvas id="expChart" width="640" height="300"></canvas><div id="expStats" class="exp-stats"></div></div>' +
      '<div class="exp-card exp-wide"><div class="exp-card-head"><h3>历史试验</h3><span id="expCount" class="muted"></span></div><div class="table-wrap"><table class="exp-table"><thead><tr><th>时间</th><th>批次</th><th>线速</th><th>流量</th><th>湿厚</th><th>干面密度</th><th>缺陷率</th><th>判定</th></tr></thead><tbody id="expRows"></tbody></table></div></div>' +
      '<div class="exp-card exp-wide"><h3>方案对比</h3><p class="muted">从稳定试验中选出低缺陷、高产能的候选方案。</p><div id="expCompare" class="exp-compare"></div></div></div>';
    main.appendChild(view);
    function field(id, label, unit, type, value) { return '<label class="exp-label"><span>' + label + (unit && unit !== 'number' ? ' <em>' + unit + '</em>' : '') + '</span><input id="' + id + '" type="' + (type || 'text') + '"' + (value ? ' value="' + value + '"' : '') + ' required></label>'; }
    var records = [];
    try { records = JSON.parse(localStorage.getItem('coating_exp_trials') || '[]'); } catch (e) { records = []; }
    function save() { localStorage.setItem('coating_exp_trials', JSON.stringify(records)); render(); }
    function val(id) { return document.getElementById(id).value; }
    function render() {
      var rows = $('#expRows'); rows.textContent = '';
      records.slice().reverse().forEach(function (r) { var tr = document.createElement('tr'); [r.time.slice(5,16),r.batch,r.speed,r.flow,r.wet,r.dry,r.defect,r.status === 'stable' ? '稳定' : r.status === 'unstable' ? '失稳' : '待复测'].forEach(function (x) { var td=document.createElement('td'); td.textContent=x; tr.appendChild(td); }); rows.appendChild(tr); });
      $('#expCount').textContent = records.length + ' 条记录';
      drawChart(); renderCompare();
    }
    function drawChart() {
      var c=$('#expChart'), ctx=c.getContext('2d'), w=c.width, h=c.height; ctx.clearRect(0,0,w,h); ctx.fillStyle='#f7fbf7'; ctx.fillRect(0,0,w,h); ctx.strokeStyle='#cbded3'; ctx.lineWidth=1;
      var maxS=Math.max(20, ...records.map(function(r){return r.speed;})), maxW=Math.max(200, ...records.map(function(r){return r.wet;}));
      for(var i=0;i<6;i++){var x=42+i*(w-62)/5,y=h-30-i*(h-52)/5;ctx.beginPath();ctx.moveTo(x,20);ctx.lineTo(x,h-30);ctx.moveTo(42,y);ctx.lineTo(w-20,y);ctx.stroke();ctx.fillStyle='#658075';ctx.font='11px sans-serif';ctx.fillText((maxS*i/5).toFixed(0),x-8,h-12);ctx.fillText((maxW*(5-i)/5).toFixed(0),6,y+4);}
      records.forEach(function(r){var x=42+r.speed/maxS*(w-62),y=h-30-r.wet/maxW*(h-52);ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle=r.status==='stable'?'#2d8a68':r.status==='unstable'?'#d05b55':'#d39235';ctx.fill();});
    }
    function renderCompare(){var box=$('#expCompare');box.textContent='';var stable=records.filter(function(r){return r.status==='stable';}).sort(function(a,b){return a.defect-b.defect || b.speed-a.speed;}).slice(0,3);if(!stable.length){box.textContent='保存稳定试验后，这里会自动生成候选方案。';return;} stable.forEach(function(r,i){var d=document.createElement('div');d.className='exp-plan';d.innerHTML='<b>方案 '+(i+1)+'</b><span>'+r.batch+'</span><span>'+r.speed+' m/min · '+r.wet+' μm</span><strong>缺陷率 '+r.defect+'%</strong>';box.appendChild(d);});}
    $('#expForm').addEventListener('submit', function(e){e.preventDefault();records.push({time:new Date().toISOString(),batch:val('expBatch'),speed:+val('expSpeed'),flow:+val('expFlow'),width:+val('expWidth'),gap:+val('expGap'),wet:+val('expWet'),dry:+val('expDry'),defect:+val('expDefect'),status:val('expStatus'),note:val('expNote')});save();this.reset();});
    $('#expExport').addEventListener('click',function(){var csv='时间,批次,线速,流量,有效宽度,间隙,湿厚,干面密度,缺陷率,判定,备注\n'+records.map(function(r){return [r.time,r.batch,r.speed,r.flow,r.width,r.gap,r.wet,r.dry,r.defect,r.status,r.note].map(function(x){return '"'+String(x).replace(/"/g,'""')+'"';}).join(',');}).join('\n');var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='涂布试验记录.csv';a.click();});
    $('#expClear').addEventListener('click',function(){if(records.length && window.confirm('清空全部本机试验记录？')){records=[];save();}});
    entry.addEventListener('click',function(){document.body.dataset.view='experiment';$$('.view').forEach(function(s){s.classList.toggle('active',s===view);});$$('#tabs button').forEach(function(b){b.classList.toggle('active',b===entry);});render();});
    render();
  }

  /* ---------- 7. 化工原料检验标准：离线查询原始 SOP 数据 ---------- */
  function buildInspectionStandards() {
    if ($('#inspectionEntry')) return;
    var pack = window.RAW_MATERIAL_STANDARDS;
    var tabs = $('#tabs'), main = document.querySelector('main.wrap');
    if (!pack || !tabs || !main) return;
    var rows = pack.rows || [], headers = pack.headers || [];
    if (!rows.length) {
      var entry0 = document.createElement('button');
      entry0.id = 'inspectionEntry'; entry0.type = 'button'; entry0.setAttribute('data-view', 'inspection');
      entry0.textContent = '化工检验'; entry0.title = '化工原料检验标准转写未随公开版提供';
      tabs.insertBefore(entry0, $('#r1Entry'));
      var view0 = document.createElement('section');
      view0.className = 'view'; view0.id = 'view-inspection';
      view0.innerHTML = '<div class="insp-head"><div><span class="eyebrow">MATERIAL CONTROL</span><h2>化工原料检验标准</h2><p>化工原料检验标准转写未随公开版提供。</p></div><div class="insp-badge">公开版 · 未收录</div></div><div class="insp-card"><p class="insp-note">化工原料检验标准转写未随公开版提供。正式判定仍以本厂批准文件为准。</p></div>';
      main.appendChild(view0);
      entry0.addEventListener('click', function () {
        document.body.dataset.view = 'inspection';
        $$('.view').forEach(function (s) { s.classList.toggle('active', s === view0); });
        $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b === entry0); });
      });
      return;
    }
    var entry = document.createElement('button');
    entry.id = 'inspectionEntry'; entry.type = 'button'; entry.setAttribute('data-view', 'inspection');
    entry.textContent = '化工检验'; entry.title = '查询化工原料检验标准';
    tabs.insertBefore(entry, $('#r1Entry'));
    var view = document.createElement('section');
    view.className = 'view'; view.id = 'view-inspection';
    view.innerHTML = '<div class="insp-head"><div><span class="eyebrow">MATERIAL CONTROL · SOP LIBRARY</span><h2>化工原料检验标准</h2><p>按物料代码、外观或检验字段快速查询本机标准。</p></div><div class="insp-badge">' + pack.source + ' · ' + pack.version + '</div></div>' +
      '<div class="insp-card"><div class="insp-toolbar"><input id="inspQ" type="search" placeholder="搜索物料代码或标准内容"><select id="inspField"><option value="all">全部字段</option></select><span id="inspCount" class="muted"></span></div><p class="insp-note">已导入源表原始内容。原 SOP 表头为空的列显示为「原表未命名列 / 原表空白列」，不编造列名；末尾全空列已隐藏。数据仅用于本机查询和工艺记录参考，正式判定以批准文件为准。</p><div class="table-wrap"><table class="insp-table"><thead id="inspHead"></thead><tbody id="inspRows"></tbody></table></div><button id="inspMore" class="ghost" type="button">继续显示</button></div>';
    main.appendChild(view);
    function headerLabel(h, i) {
      var t = String(h || '').replace(/\s+/g, ' ').trim();
      if (t) return t;
      var nonempty = 0;
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][i] || '').trim()) nonempty++;
      }
      if (!nonempty) return '（原表空白列·无数据）';
      return '（原表未命名列）';
    }
    var displayIdx = [];
    headers.forEach(function (h, i) {
      var nonempty = 0;
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][i] || '').trim()) nonempty++;
      }
      // 末尾全空列不进入默认表头；中间未命名列仍保留，避免错位
      if (!String(h || '').trim() && !nonempty && i >= 19) return;
      displayIdx.push(i);
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = headerLabel(h, i);
      $('#inspField').appendChild(o);
    });
    var visibleIdx = displayIdx.filter(function (i) {
      return String(headers[i] || '').trim() || i === 0;
    }).slice(0, 8);
    if (visibleIdx.length < 8) {
      displayIdx.forEach(function (i) {
        if (visibleIdx.indexOf(i) < 0 && visibleIdx.length < 8) visibleIdx.push(i);
      });
    }
    var limit = 60;
    function match() {
      var q = ($('#inspQ').value || '').toLowerCase().trim(), field = $('#inspField').value;
      return rows.filter(function (r) { var text = field === 'all' ? r.join(' ') : (r[+field] || ''); return !q || String(text).toLowerCase().indexOf(q) >= 0; });
    }
    function render() {
      var found = match(), head = $('#inspHead'), body = $('#inspRows'); head.textContent = ''; body.textContent = '';
      var hr = document.createElement('tr');
      visibleIdx.forEach(function (i) {
        var th = document.createElement('th');
        th.textContent = headerLabel(headers[i], i);
        th.title = String(headers[i] || '原 SOP 表头为空，列名未在源文件中给出');
        hr.appendChild(th);
      });
      head.appendChild(hr);
      found.slice(0, limit).forEach(function (r) {
        var tr = document.createElement('tr');
        visibleIdx.forEach(function (i) {
          var td = document.createElement('td');
          td.textContent = r[i] || '';
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      $('#inspCount').textContent = '匹配 ' + found.length + ' 条，当前显示 ' + Math.min(limit, found.length) + ' 条';
      $('#inspMore').hidden = limit >= found.length;
    }
    $('#inspQ').addEventListener('input', function () { limit = 60; render(); });
    $('#inspField').addEventListener('change', function () { limit = 60; render(); });
    $('#inspMore').addEventListener('click', function () { limit += 60; render(); });
    entry.addEventListener('click', function () { document.body.dataset.view = 'inspection'; $$('.view').forEach(function (s) { s.classList.toggle('active', s === view); }); $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b === entry); }); render(); });
    render();
  }


  /* ---------- 8. 修订版口径说明与云端提示（只标注，不改数值 / 不改 SOP 原件） ---------- */
  function ensureNoticeStyle() {
    if ($('#revNoticeStyle')) return;
    var st = document.createElement('style');
    st.id = 'revNoticeStyle';
    st.textContent = [
      '.rev-note{margin:12px 0 16px;padding:12px 14px;border-radius:12px;border:1px solid #f0d899;background:#fff8e8;color:#6b5214;font-size:12.5px;line-height:1.65}',
      '.rev-note b{color:#5a4310}',
      '.rev-note.warn{border-color:#e2b3b0;background:#fff1f0;color:#7a3030}',
      '.rev-note.info{border-color:#b7d7cf;background:#eef8f4;color:#1f5c4f}',
      '.rev-note ul{margin:6px 0 0 1.1em;padding:0}',
      '.rev-note li{margin:3px 0}',
      '.rev-banner{display:block;margin:0 0 14px;padding:10px 14px;border-radius:10px;background:#e7f4ef;border:1px solid #b9d9cf;color:#1a5c4d;font-size:12.5px;line-height:1.6}',
      '#photoHero,#photoDefect,#photoChem{display:block!important}',
      '.photo-missing b.rev-miss{color:#9a3412}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function noteBox(html, cls) {
    var d = document.createElement('div');
    d.className = 'rev-note' + (cls ? ' ' + cls : '');
    d.innerHTML = html;
    return d;
  }
  function onceChild(parent, id, node) {
    if (!parent || $( '#' + id, parent) || document.getElementById(id)) return;
    node.id = id;
    parent.insertBefore(node, parent.firstChild);
  }
  function injectRevisionNotices() {
    ensureNoticeStyle();
    var main = document.querySelector('main.wrap');
    if (main && !document.getElementById('revLocalBanner')) {
      var ban = document.createElement('div');
      ban.id = 'revLocalBanner';
      ban.className = 'rev-banner';
      ban.innerHTML = '<b>修订版</b> · 基于 2026.11.11-offline-1。已修正显示问题，并标注口径差异，未改计算数值。原件未随公开版提供；化学品库正文未随公开版提供；化工原料检验标准转写未随公开版提供。安全与放行结论仍以本厂批准文件、当批 SDS 与属地规范为准。';
      main.insertBefore(ban, main.firstChild);
    }

    var calc = document.getElementById('view-calc');
    if (calc) onceChild(calc, 'revCalcNote', noteBox(
      '<b>安全口径并存说明（未改计算数值）</b><ul>' +
      '<li><b>烘箱排风</b>工具按现场《烘箱排风计算》口径：默认 <b>13% LFL</b>，标况摩尔体积常用 22.4 L/mol。</li>' +
      '<li><b>RTO</b>工具与参数图表按规范常见控制线：默认 <b>25% LEL</b>（如 HJ 1093—2020 进气低于 25% LEL），质量浓度折算常用 25 ℃ / 24.45 L/mol。</li>' +
      '<li>两套口径不要混用。正式设计与联锁设定以属地规范、当批 SDS 与现场 LEL 在线检测为准。</li></ul>'
    ));

    var chart = document.getElementById('view-chart');
    if (chart) onceChild(chart, 'revChartNote', noteBox(
      '<b>参数图表 · 25% LEL</b>：本页溶剂允许浓度图按 <b>25% LEL</b> 比较。同站「烘箱排风」计算器默认是 <b>13% LFL</b>。此处不改图中数值，只提示口径不同；正式取值以本厂批准文件为准。'
    ));

    var twin = document.getElementById('view-twin');
    if (twin) onceChild(twin, 'revTwinNote', noteBox(
      '<b>产线孪生口径不一致（只标注，未改模型）</b><ul>' +
      '<li>本页节拍孪生默认瓶颈在 <b>干燥</b>（工序节拍表）。</li>' +
      '<li>内嵌「完整工艺驾驶舱」在数据不足时可能报告瓶颈在 <b>供胶/配胶</b>，且涂布方式按 <b>10# 线逗号刮刀</b>条件书建模。</li>' +
      '<li>「狭缝涂布」模块另以狭缝参考模型为主，并写明真实产线对照为 <b>双辊</b>；SOP 原件文件名是 <b>九龙8号线</b>，模块文案曾写「18号线」——公开版不附 SOP 原件，请以本厂批准文件为准。</li>' +
      '<li>三套模型用途不同，不可直接对拍结论。现场调参以对应线别的批准条件书为准。</li></ul>',
      'warn'
    ));

    var slot = document.getElementById('view-slot');
    if (slot) onceChild(slot, 'revSlotNote', noteBox(
      '<b>狭缝模块来源标注</b>：公开版不附 SOP 原件；模块对照文案为 SFT400SG 九龙8号线。模块内若仍出现「18号线」字样，视为历史文案，不以之改写 SOP。真实产线为双辊对照，狭缝为公开资料参考模型，二者不可混用。',
      'info'
    ));

    var sop = document.getElementById('view-sop');
    if (sop) onceChild(sop, 'revSopNote', noteBox(
      '<b>SOP 原件内部口径差异（原件未改）</b><ul>' +
      '<li><b>异常线速下限</b>：10#线注意事项写「不能低于 7 m/min，低于 5 m/min 有影响性能风险」；6号线写「不能低于 5 m/min」；2号线写「不能低于 5 m/min」。</li>' +
      '<li><b>测厚基准</b>：2号线写「以 PET 厚度为基准增加干胶厚度基准」；10#线与 6号线写「以干胶厚度为标准」。</li>' +
      '<li><b>RQ083 溶解时间</b>：独立《RQ083溶解液配制条件书》写溶解 8 H（并注一般 8–12）；2号线文件内附胶配制步骤写溶解 12 H。</li>' +
      '<li>以上均保留原件原文。执行时以该线别 / 该产品现行批准版本为准，本站不擅自统一。</li></ul>',
      'warn'
    ));

    ['view-ai', 'view-feedback', 'view-edit'].forEach(function (id) {
      var v = document.getElementById(id);
      if (!v) return;
      onceChild(v, 'revCloud-' + id, noteBox(
        '<b>云端功能在本机修订版不可用</b>：AI 更新、意见需求入库、在线编辑保存都依赖线上云服务。本副本不连接云端，也不会假装已连接。请使用本机已内置的资料检索、计算、SOP 原件与本地试验记录；若需云端协作，请回到正式线上站点并登录管理员账号。',
        'info'
      ));
    });
  }

  // Patch cloud status chips to plain language when offline
  function clarifyCloudCopy() {
    $$('.cloud-empty, .ai-empty, .muted, .sop-state, .card p').forEach(function (n) {
      if (!n || !n.textContent) return;
      var t = n.textContent;
      if (/云服务未连接|云端组件未就绪|云服务 SDK 未加载/.test(t) && !n.dataset.revCloud) {
        n.dataset.revCloud = '1';
        // keep original, append readable gloss if short
        if (t.length < 80) n.textContent = t + '（本机修订版不连接云端，属预期状态）';
      }
    });
  }

  /* ---------- 初始化 + 动态节点观察 ---------- */
  fixTabs();
  fixA11y();
  buildTools();
  buildExperimentStudio();
  buildInspectionStandards();
  injectRevisionNotices();
  clarifyCloudCopy();

  var refresh = debounce(function () { fixTabs(); fixA11y(); injectRevisionNotices(); clarifyCloudCopy(); }, 300);
  var observer = new MutationObserver(refresh);
  observer.observe(document.body, { childList: true, subtree: true });
  new MutationObserver(syncActiveTab).observe(document.body, {
    attributes: true, attributeFilter: ['data-view']
  });
})();
