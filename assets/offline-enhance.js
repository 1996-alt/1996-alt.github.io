/* 完全离线单机版增强层：零依赖、无网络、只增不删。
   加载顺序：所有原有脚本之后。不修改任何既有 id / class / 事件绑定。 */
(function () {
  'use strict';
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
    calc: 'calcSearch', r1desk: 'r1ChemQ'
  };
  document.addEventListener('keydown', function (e) {
    if (e.isComposing || document.querySelector('dialog[open]')) return;
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !editable(e.target)) {
      var id = SEARCH_OF[document.body.getAttribute('data-view')] || 'q';
      var n = document.getElementById(id) || document.getElementById('q');
      if (n) {
        e.preventDefault(); e.stopPropagation();
        n.focus(); if (n.select) n.select();
      }
      return;
    }
    if (e.key === 'Escape' && editable(e.target) && (e.target.type === 'search' || Object.values(SEARCH_OF).includes(e.target.id))) {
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
    a.textContent = '单独打开图表 →';
    card.appendChild(a);
  })();

  /* ---------- 5. 本机数据备份 / 还原 ---------- */
  function stamp() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }
  function setMsg(box, text) { if (box) box.textContent = text; }
  const ownedKeys = new Set([
    'wb_recent', 'tdsSel', 'r1.processRecords.v1', 'coating.slot.public.v2',
    'coating.online.custom.v1712', 'coating.local.materials.v1713', 'coating.calc.presets.v1713',
    CoatingRoute.KEY, CoatingRoute.CONTEXT, CoatingRoute.TRIALS
  ]);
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
        if (!ownedKeys.has(k)) continue;
        const value = localStorage.getItem(k);
        if (k === 'wb_recent') {
          data.localStorage[k] = value.split(',').filter(id=>window.CALCS.some(c=>c.id===id)).slice(0,6).join(',');
        } else if (k === 'tdsSel') {
          const selected = JSON.parse(value);
          data.localStorage[k] = JSON.stringify(selected.filter(id=>window.CHEM_PRODUCTS.some(p=>p.name===id||p.legacy===id)).slice(0,4));
        } else data.localStorage[k] = value;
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
      if (!obj || obj.app !== 'coating-assistant-offline' || !obj.localStorage || typeof obj.localStorage !== 'object') {
        throw new Error('不是有效的备份文件');
      }
      var keys = Object.keys(obj.localStorage).filter(function (k) {
        return ownedKeys.has(k) && typeof obj.localStorage[k] === 'string';
      });
      for (const key of keys) {
        if (key === 'wb_recent') {
          obj.localStorage[key] = obj.localStorage[key].split(',').filter(id=>window.CALCS.some(c=>c.id===id)).slice(0,6).join(',');
          continue;
        }
        const raw = JSON.parse(obj.localStorage[key]);
        if (!raw || typeof raw !== 'object') throw new Error('备份内容格式错误，已停止还原');
        if (key === 'tdsSel') obj.localStorage[key]=JSON.stringify(raw.filter(id=>window.CHEM_PRODUCTS.some(p=>p.name===id||p.legacy===id)).slice(0,4));
        if (key === 'r1.processRecords.v1' && (!Array.isArray(raw) || raw.some(r=>!r || typeof r.time!=='string'))) throw new Error('工艺记录格式有误');
        if (key === CoatingRoute.KEY) {
          if (!CoatingRoute.validContext(raw.context) || !raw.context.route?.trim() || !Number.isFinite(Date.parse(raw.generated_at))) throw new Error('备份中的路线无效');
          CoatingRoute.calculate({planned_hours:720,density_kg_l:1,...raw.inputs});
        }
        if (key === CoatingRoute.CONTEXT && !CoatingRoute.validContext(raw)) throw new Error('备份中的产品条件无效');
      }
      if (keys.includes(CoatingRoute.TRIALS)) {
        var trials = JSON.parse(obj.localStorage[CoatingRoute.TRIALS]);
        if (!Array.isArray(trials) || !trials.every(r => r && typeof r.time === 'string' &&
            typeof r.batch === 'string' && Number.isFinite(r.speed) && Number.isFinite(r.wet))) {
          throw new Error('备份中的试验记录格式不正确');
        }
      }
      if (!keys.length) throw new Error('备份里没有可还原的数据');
      if (!window.confirm('将用备份覆盖本机 ' + keys.length + ' 项设置并刷新页面。继续？')) return;
      const previous = keys.map(k=>[k,localStorage.getItem(k)]);
      try {
        keys.forEach(k=>localStorage.setItem(k,obj.localStorage[k]));
      } catch (e) {
        for (const [key,value] of previous.reverse()) {
          if (value===null) localStorage.removeItem(key);
          else localStorage.setItem(key,value);
        }
        throw e;
      }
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
    note.textContent = '备份包含最近路线、试验和工艺记录等本机数据。请妥善保管备份文件。';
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

    top.textContent = '返回顶部'; print.textContent = '打印本页';
    document.querySelector('footer').append(top, print);
    details.open = true;
    box.appendChild(details);
    $('#backupHome').appendChild(box);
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
    view.innerHTML = '<div class="exp-head"><div><h2>试验优化</h2><p>记录实际工况，比较线速、湿厚与缺陷率。</p></div><div class="exp-badge">本机记录 · 可导出 CSV</div></div>' +
      '<div class="exp-grid"><form class="exp-card" id="expForm"><h3>记录一次试验</h3>' +
      '<div id="expPlan" class="exp-plan" hidden><b id="expRoute"></b><span id="expPlanHint"></span>' +
      '<div class="exp-actions"><button class="ghost" type="button" id="expRefill">重新带入计算值</button><button class="ghost" type="button" id="expUnlink">取消关联</button></div></div>' +
      '<div class="exp-fields"><label class="exp-label">批次<input id="expBatch" placeholder="例如 A-01" required></label>' +
      field('expSpeed','线速','m/min') + field('expFlow','体积流量','mL/min') +
      field('expWidth','有效宽度','mm') + field('expGap','涂布间隙','μm') + field('expWet','湿厚','μm') +
      field('expDry','干面密度','g/m²') + field('expDefect','缺陷率','%') +
      '</div><label class="exp-label">判定<select id="expStatus"><option value="retest">待复测</option><option value="stable">稳定</option><option value="unstable">失稳</option></select></label>' +
      '<label class="exp-label">备注<textarea id="expNote" rows="2" placeholder="记录液桥、横向轮廓、烘箱条件或缺陷位置"></textarea></label>' +
      '<div class="exp-actions"><button class="primary" type="submit" id="expSave">保存试验</button><button type="button" class="ghost" id="expReport">查看路线报告</button></div>' +
      '<div id="expMessage" role="status" aria-live="polite"></div></form>' +
      '<div class="exp-card"><h3>涂布窗口</h3><p class="muted">横轴为线速 (m/min)，纵轴为湿厚 (μm)。绿色为稳定，橙色为待复测，红色为失稳。</p><canvas id="expChart" width="640" height="300" style="width:100%;height:auto"></canvas><div id="expStats" class="exp-stats"></div></div>' +
      '<div class="exp-card exp-wide"><div class="exp-card-head"><h3>历史试验</h3><span id="expCount" class="muted"></span></div><div class="table-wrap"><table class="exp-table"><thead><tr><th>本地时间</th><th>路线</th><th>批次</th><th>计划 / 配方</th><th>线速 (m/min)</th><th>流量 (mL/min)</th><th>湿厚 (μm)</th><th>干面密度 (g/m²)</th><th>缺陷率 (%)</th><th>判定</th></tr></thead><tbody id="expRows"></tbody></table></div>' +
      '<div class="exp-actions"><button class="ghost" type="button" id="expHistory">历史试验对比</button><button class="ghost" type="button" id="expExport">导出当前条件 CSV</button><button class="ghost" type="button" id="expAll">导出全部 CSV</button><button class="ghost" type="button" id="expClear">清空全部记录</button></div></div>' +
      '<div class="exp-card exp-wide"><h3>单次试验速览</h3><p class="muted">按缺陷率列出前三条稳定记录，未核对配方版本及重复性。按工程目标筛选请打开试验结果评价。</p><button type="button" class="ghost" id="expEvaluate">试验结果评价</button><div id="expCompare" class="exp-compare"></div></div></div>';
    main.appendChild(view);

    function field(id, label, unit) {
      return '<label class="exp-label"><span>' + label + ' <em>' + unit + '</em></span><input id="' + id +
        '" type="number" inputmode="decimal" step="any" min="0"' + (id === 'expDefect' ? ' max="100"' : '') + ' required></label>';
    }
    function message(text) { $('#expMessage').textContent = text; }
    function positive(value) { return Number.isFinite(value) && value > 0; }

    // 只有从本机匹配的计算记录显式跳转时才预填。切换页签不覆盖用户修改。
    var plan = null,exampleInput=false,field={};
    var params = new URLSearchParams(location.search);
    var run = params.get('view') === 'experiment' && params.get('run');
    function refill() {
      exampleInput=!!plan.example;
      $('#expSpeed').value = Number(plan.results.required_speed_m_min.toPrecision(9));
      $('#expFlow').value = Number(plan.results.wet_flow_ml_min.toPrecision(9));
      $('#expWidth').value = Number((plan.inputs.width_m * 1000).toPrecision(12));
      $('#expWet').value = plan.inputs.wet_thickness_um;
    }
    const drafts=new Map();
    const project=()=>window.Projects.scope()||JSON.stringify(window.Desk?Desk.getContext():CoatingRoute.context());
    let condition=project();
    const fields=$$('input,select,textarea',$('#expForm'));
    const taskBox=document.createElement('label');
    taskBox.className='exp-label';taskBox.id='expTaskBox';taskBox.hidden=true;
    taskBox.innerHTML='关联试验计划<select id="expTask"></select><span id="expTaskNote"></span>';
    $('#expForm .exp-fields').before(taskBox);
    function bind(p,copy){
      plan=p;
      $('#expPlan').hidden=!p;
      if(!p)return;
      $('#expPlan').dataset.run=p.run_id;
      $('#expRoute').textContent='已关联路线 '+p.context.route;
      $('#expPlanHint').textContent=(p.example?'含示例参数，记录不参与推荐。':'')+'线速、体积流量、有效宽度和湿厚来自估算，保存前请按实测值核对。';
      if(copy)refill();
    }
    function resetReadings(){
      for(const k of ['Batch','Gap','Dry','Defect','Note'])$('#exp'+k).value='';
      $('#expStatus').value='retest';
    }
    function restore(saved){
      fields.forEach((f,i)=>f.value=saved?saved.values[i]:f.id==='expStatus'?'retest':'');
      exampleInput=!!saved?.exampleInput;
      field=saved?.field?structuredClone(saved.field):{};
      bind(saved?.plan||null,false);
      message('已切换试验草稿。');
      window.FieldSession?.restored();
    }
    function routeInput(p){
      const next=window.FieldSession.replace('路线 · '+p.context.route,p.example,true,null,{route:true});
      if(!next)return false;
      resetReadings();field=next;bind(p,true);window.FieldSession.changed();return true;
    }
    window.TrialStudio={
      prefill(values,example,reset=true,source='工况',options={}){
        if(plan)throw Error('已有路线关联，请用「重新带入计算值」或先取消关联。');
        if(!['Speed','Flow','Width','Wet'].every(k=>positive(values[k])))throw Error('请先补齐线速、宽度、湿厚及流量。');
        const next=window.FieldSession.replace(source,example,reset,values,options);
        if(!next)return false;
        field=next;
        for(const k of ['Speed','Flow','Width','Wet'])$('#exp'+k).value=Number(values[k].toPrecision(10));
        if(reset){
          const batch=$('#expBatch').value;
          resetReadings();
          if(options.same)$('#expBatch').value=batch;
        }
        exampleInput=!!example;
        window.FieldSession.changed();return true;
      },
      field:()=>field,example:()=>exampleInput,
      capture:()=>({plan,exampleInput,field:structuredClone(field),values:fields.map(f=>f.value)}),restore,
      open(p){
        if(!CoatingRoute.sameContext(p.context,Desk.getContext()))return;
        if(!routeInput(p))return;
        document.querySelector('#sideNav [data-key="experiment"]').click();
      }
    };
    $('#expReport').onclick=()=>document.querySelector('#sideNav [data-key="report"]').click();
    if (run) {
      var p = window.CoatingRoute && window.CoatingRoute.read();
      if (p && p.run_id === run && CoatingRoute.sameContext(p.context, CoatingRoute.context()) && p.context && p.context.route && p.inputs && p.results &&
          positive(p.inputs.width_m * 1000) && positive(p.inputs.wet_thickness_um) &&
          positive(p.results.required_speed_m_min) && positive(p.results.wet_flow_ml_min)) {
        bind(p,true);
      } else {
        message('本机未找到匹配的计算记录。请返回工作台重新带入，或独立记录本次试验。');
      }
    }
    document.addEventListener('desk-context', function () {
      if(condition!==project()){
        if(condition.startsWith('{'))drafts.set(condition,window.TrialStudio.capture());
        condition=project();
        const saved=window.Projects.data()?.state.trialDraft||drafts.get(condition)||window.FieldSession?.standalone(condition);
        window.TrialStudio.restore(saved);
        message('已切换产品条件，仅显示当前条件的试验。');
        const url=new URL(location.href);url.searchParams.delete('run');
        if(!window.Projects.live()&&plan&&document.body.dataset.view==='experiment')url.searchParams.set('run',plan.run_id);
        history.replaceState(history.state,'',url);
      }
      refresh();
    });
    $('#expRefill').addEventListener('click', function () {
      if (!plan) return;
      if(field.repeatOf){message('复测已绑定原路线。请直接核对工况，或退出复测后再带入。');return;}
      if(!routeInput(plan))return;
      message('已重新带入四项估算值，请核对。');
    });
    $('#expUnlink').addEventListener('click', function () {
      if(field.repeatOf){message('同批复测需保持原路线，请先退出复测。');return;}
      if(exampleInput&&!confirm('解除示例关联将清空本次试验的工况、批次和实测值。继续吗？'))return;
      field={...field,source:'已解除路线',review:true};delete field.undo;
      if(exampleInput){resetReadings();field={};}
      plan = null;
      $('#expPlan').hidden = true;
      var url = new URL(location.href);
      url.searchParams.delete('run');
      history.replaceState(history.state, '', url);
      if(exampleInput){
        for(const id of ['#expSpeed','#expFlow','#expWidth','#expWet'])$(id).value='';
        exampleInput=false;
        message('取消示例关联时已清空四项估算参数，请录入实测值。');
      }else message('已取消关联。当前输入已保留，保存后将作为独立试验。');
      window.FieldSession.changed();
    });

    var key = 'coating_exp_trials', records = [], writable = false;
    function load() {
      try {
        var data=CoatingRoute.trialRows();
        if (!Array.isArray(data) || !data.every(function (r) {
          return r && typeof r.time === 'string' && typeof r.batch === 'string' &&
            Number.isFinite(r.speed) && Number.isFinite(r.wet);
        })) throw new Error('invalid records');
        records = data;
        writable = true;
      } catch (e) {
        writable = false;
        message('无法读取本机试验记录，已暂停保存和清空。请检查浏览器存储或备份原数据。');
      }
      $('#expClear').textContent=window.Projects.live()?'清空本项目试验':'清空独立试验';
      $('#expAll').textContent=window.Projects.live()?'导出本项目 CSV':'导出独立试验 CSV';
      $('.exp-badge',view).textContent=window.Projects.live()?'工程 · '+window.Projects.live().name:'独立试验 · 本机记录';
      $('#expSave').disabled = !writable;
      $('#expClear').disabled = !writable || !records.length;
      $('#expExport').disabled = !records.length;
      return writable;
    }
    function save(next) {
      try {
        if(window.Projects.live())window.Projects.savePart('trials',next);
        else localStorage.setItem(key, JSON.stringify(next));
      } catch (e) {
        message(window.Projects.live()?e.message:'未能写入本机。请检查浏览器存储空间和权限，当前输入已保留。');
        return false;
      }
      refresh();
      return true;
    }
    function append(parent, tag, text) {
      var node = document.createElement(tag);
      node.textContent = text == null ? '—' : text;
      parent.appendChild(node);return node;
    }
    function currentRows(){
      const data=DecisionModel.trials(records,window.Desk?Desk.getContext():CoatingRoute.context(),CoatingRoute);
      return data.matched.map(v=>records[v.index]);
    }
    function refresh() {
      window.Projects.life.syncTasks();
      if(!load())records=[];
      const selected=currentRows();
      $('#expExport').disabled=!selected.length;
      $('#expAll').disabled=!records.length;
      var rows = $('#expRows'); rows.textContent = '';
      const pageSize=Number(rows.dataset.page||40);
      rows.dataset.page=String(pageSize);
      selected.slice().reverse().slice(0,pageSize).forEach(function (r) {
        var tr = document.createElement('tr');
        var time = new Date(r.time);
        var label = isNaN(time.getTime()) ? r.time : time.toLocaleString('zh-CN', {hour12:false});
        [label, r.route || '未关联', r.batch, [window.Projects.data()?.state.tasks?.find(t=>t.id===r.taskId)?.title,r.formulaId?'F'+r.formulaId:''].filter(Boolean).join(' · ')||'—', r.speed, r.flow, r.wet, r.dry, r.defect,
          r.status === 'stable' ? '稳定' : r.status === 'unstable' ? '失稳' : '待复测'].forEach(function (x) {
          append(tr, 'td', x);
        });
        if(window.Projects.live()&&r.uid){
          window.BatchBook?.historyCell(tr.children[2],r);
          const b=document.createElement('button');b.type='button';b.className='field-link';
          b.textContent='照片';b.onclick=()=>window.FieldTools.photos(r.uid);tr.children[2].append(b);
        }
        if(r.field?.materials?.length||r.field?.source){
          const b=append(tr.children[2],'button','用料与来源');b.type='button';b.className='field-link';
          b.onclick=()=>window.FieldSession.inspect(r);
        }
        rows.appendChild(tr);
      });
      $('#expCount').textContent = '当前 '+selected.length+' 条 · 其他条件、示例或未纳入 '+(records.length-selected.length)+' 条';
      rows.parentNode.querySelectorAll('[data-more-trials]').forEach(n=>n.remove());
      if(selected.length>pageSize){
        const more=document.createElement('button');more.type='button';more.textContent='加载更多试验';more.dataset.moreTrials='';
        more.onclick=()=>{rows.dataset.page=String(pageSize+40);refresh();};
        rows.parentNode.appendChild(more);
      }
      $('#expStats').textContent = selected.length ? '共 ' + selected.length + ' 次试验，稳定 ' +
        selected.filter(function (r) { return r.status === 'stable'; }).length + ' 次' : '保存试验后可查看涂布窗口。';
      drawChart(selected); renderCompare(selected);
    }
    function drawChart(selected) {
      var c = $('#expChart'), ctx = c.getContext('2d'), w = c.width, h = c.height;
      if (!ctx) return;
      ctx.clearRect(0,0,w,h); ctx.fillStyle='#f7fbf7'; ctx.fillRect(0,0,w,h); ctx.strokeStyle='#cbded3'; ctx.lineWidth=1;
      var maxS = 20, maxW = 200;
      selected.forEach(function (r) { maxS = Math.max(maxS, r.speed); maxW = Math.max(maxW, r.wet); });
      for (var i = 0; i < 6; i++) {
        var x = 42 + i * (w-62) / 5, y = h-30-i*(h-52)/5;
        ctx.beginPath(); ctx.moveTo(x,20); ctx.lineTo(x,h-30); ctx.moveTo(42,y); ctx.lineTo(w-20,y); ctx.stroke();
        ctx.fillStyle='#658075'; ctx.font='11px sans-serif'; ctx.fillText((maxS*i/5).toFixed(0),x-8,h-12);
        ctx.fillText((maxW*i/5).toFixed(0),6,y+4);
      }
      selected.forEach(function (r) {
        var x = 42+r.speed/maxS*(w-62), y = h-30-r.wet/maxW*(h-52);
        ctx.beginPath(); ctx.arc(x,y,6,0,Math.PI*2);
        ctx.fillStyle = r.status === 'stable' ? '#2d8a68' : r.status === 'unstable' ? '#d05b55' : '#d39235';
        ctx.fill();
      });
    }
    function renderCompare(selected) {
      var box = $('#expCompare'); box.textContent = '';
      var stable = selected.filter(function (r) {
        return r.status === 'stable' && Number.isFinite(r.defect) && r.defect >= 0 && r.defect <= 100;
      }).sort(function (a,b) { return a.defect-b.defect || b.speed-a.speed; }).slice(0,3);
      if (!stable.length) { box.textContent = '保存稳定试验后，这里会自动生成候选方案。'; return; }
      stable.forEach(function (r,i) {
        var d = document.createElement('div'); d.className = 'exp-plan';
        append(d, 'b', '方案 ' + (i+1));
        append(d, 'span', (r.route ? r.route + ' · ' : '') + r.batch);
        append(d, 'span', r.speed + ' m/min · ' + r.wet + ' μm');
        append(d, 'strong', '缺陷率 ' + r.defect + '%');
        box.appendChild(d);
      });
    }

    let submitting=false;
    $('#expForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      if(submitting)return;
      let taskId;
      try{taskId=window.Projects.life.trialTask();}catch(e){message(e.message);return;}
      var trial = {
        taskId,formulaId:window.Projects.live()?window.ProcessLink.shared().formulaId:undefined,uid:crypto.randomUUID(),recipeKey:window.ProcessLink.shared().recipeKey,
        time: new Date().toISOString(), context: window.Desk.getContext(), batch: $('#expBatch').value.trim(),
        speed: $('#expSpeed').valueAsNumber, flow: $('#expFlow').valueAsNumber, width: $('#expWidth').valueAsNumber,
        gap: $('#expGap').valueAsNumber, wet: $('#expWet').valueAsNumber, dry: $('#expDry').valueAsNumber,
        defect: $('#expDefect').valueAsNumber, status: $('#expStatus').value, note: $('#expNote').value.trim()
      };
      if (!trial.batch) { message('请填写批次。'); $('#expBatch').focus(); return; }
      if (![trial.speed, trial.flow, trial.width, trial.gap, trial.wet, trial.dry].every(positive)) {
        message('线速、流量、宽度、间隙、湿厚和干面密度必须大于 0。'); return;
      }
      if (!Number.isFinite(trial.defect) || trial.defect < 0 || trial.defect > 100) {
        message('缺陷率应在 0% 到 100% 之间。'); return;
      }
      if (plan && (!CoatingRoute.sameContext(plan.context, window.Desk.getContext()) ||
        (CoatingRoute.read() || {}).run_id !== plan.run_id)) {
        message('原路线已变更。请重新带入最新估算或取消关联后保存。'); return;
      }
      if (plan) {
        trial.run_id = plan.run_id;
        trial.route = plan.context.route;
        trial.plan = plan;
        trial.example=!!plan.example;
      }
      if(window.ProcessLink.shared().trialDemo||exampleInput||field.demo)trial.example=true;
      if(taskId&&trial.example){message('示例不能作为正式计划的实测记录。');return;}
      if (!load())return;
      if(taskId&&!field.repeatOf&&records.some(r=>r.taskId===taskId&&r.batch===trial.batch)){message('此计划已有相同批次，请从批次管理点「同批复测」。');return;}
      try{
        if(!window.FieldSession.approve(trial,records))return;
        trial.process=window.ProjectModel.trialCondition(trial,window.ProcessLink.shared());
      }
      catch(e){message(e.message);return;}
      const previous=window.TrialStudio.capture(),prior=records,doc=window.Projects.data();
      resetReadings();
      field=window.FieldSession.next(field);
      if(!save(records.concat(trial))){
        const error=$('#expMessage').textContent;restore(previous);message(error);return;
      }
      if(doc&&window.Projects.saving()){
        const P=window.Projects,submitted=doc.trials,rev=doc.meta.rev;
        submitting=true;$('#expForm').inert=true;
        message('正在保存本次试验和附件…');
        try{
          await window.AttachmentStore.flush();
          if(P.data()!==doc)return;
          if(P.failed()||window.AttachmentStore.status(doc.meta.id).error){
            if(submitted===doc.trials&&rev===doc.meta.rev){
              doc.trials=prior;
              restore(previous);refresh();
              message('试验未存档，已恢复输入。请先重试保存草稿或导出副本。');
            }else message('未能确认保存，请保留本页并核对试验记录。');
            return;
          }
        }finally{submitting=false;$('#expForm').inert=false;}
      }
      window.Projects.life.syncTasks();
      window.FieldSession.committed();
      window.FieldTools?.saved(trial);
      window.BatchBook.afterTrial(trial);
      message((trial.example?'已保存示例，不参与正式评价 · ':'已保存批次 ') + trial.batch + (plan ? '，关联路线 ' + trial.route : '') + '。已保留四项工艺参数，方便继续记录。');
    });
    function csvCell(value) {
      var text = value == null ? '' : String(value);
      if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g,'""') + '"';
    }
    $('#expEvaluate').onclick=()=>window.AnalysisDesk.open('evaluate');
    $('#expHistory').onclick = function () { window.AnalysisDesk.open('history'); };
    $('#expExport').onclick=()=>exportCsv(false);
    $('#expAll').onclick=()=>exportCsv(true);
    async function exportCsv(all) {
      try{window.Projects.verifySaved(await window.Projects.ensureSaved());}
      catch(e){message('请先保存工程。'+e.message);return;}
      if(all&&!confirm('导出当前工作区全部试验和示例，包括批次和备注。请妥善保管，继续吗？'))return;
      if (!load() || !records.length) return;
      var csv = '时间 (UTC),产品,基材,涂层体系,示例,批次,线速 (m/min),流量 (mL/min),有效宽度 (mm),间隙 (μm),湿厚 (μm),干面密度 (g/m²),缺陷率 (%),判定,备注,路线,计算记录 ID,配方版本,计划编号,试验编号,批次编号,试次,操作类型,来源试次,变更原因\r\n' +
        (all?records:currentRows()).map(function (r) {
          const c=r.context||r.plan?.context||{};
          return [r.time,c.product,c.substrate,c.coating,r.example||r.plan?.example?'是':'',r.batch,r.speed,r.flow,r.width,r.gap,r.wet,r.dry,r.defect,r.status,r.note,r.route,r.run_id,r.formulaId?'F'+r.formulaId:'',r.taskId,r.uid,window.ProjectModel.rootId(r),window.BatchBook.rank(records,r),window.ProjectModel.modes[r.mode]||(r.repeatOf?'历史复测':'首试'),r.originTrial,r.why].map(csvCell).join(',');
        }).join('\r\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8'}));
      a.download = '涂布试验记录.csv'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }
    $('#expClear').addEventListener('click', function () {
      if (load() && records.length && window.confirm('清空当前工作区全部 ' + records.length + ' 条试验记录及批次信息？关联测点的来源将断开，照片及历史复核仍保留。此操作无法撤销。')) {
        const rollback=window.BatchBook.detach();
        if(save([])){
          delete field.repeatOf;
          window.FieldSession.changed();
          message('试验记录已清空。关联来源已标为历史记录。');
        }else rollback();
      }
    });
    window.addEventListener('storage',e=>{if(e.key===key)refresh();});
    entry.addEventListener('click', function () {
      document.body.dataset.view = 'experiment';
      $$('.view').forEach(function (s) { s.classList.toggle('active', s === view); });
      $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b === entry); });
      refresh();
    });
    refresh();
  }

  /* ---------- 初始化 + 动态节点观察 ---------- */
  fixTabs();
  fixA11y();
  buildTools();
  buildExperimentStudio();

  var refresh = debounce(function () { fixTabs(); fixA11y(); }, 300);
  var observer = new MutationObserver(refresh);
  observer.observe(document.body, { childList: true, subtree: true });
  new MutationObserver(syncActiveTab).observe(document.body, {
    attributes: true, attributeFilter: ['data-view']
  });
})();
