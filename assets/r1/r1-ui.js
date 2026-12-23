/* R1 离线工作台 UI 绑定（零依赖、零网络）。
   自包含区块 #r1Workbench，不注册到 window.CALCS，不改 app.js 页签逻辑。
   仅使用本地 window.R1 与 localStorage，不产生任何外部请求。 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var R1 = window.R1;
  if (!R1) return;

  var STYLE = [
    '#r1Workbench{font-family:system-ui,"Microsoft YaHei",sans-serif;max-width:1080px;margin:24px auto;padding:18px;border:1px solid #d8e3e0;border-radius:12px;background:#fbfdfc}',
    '#r1Workbench h2{margin:0 0 6px;font-size:20px;color:#0f5c52}',
    '#r1Workbench .r1-sub{color:#5b6b66;font-size:13px;margin:0 0 14px}',
    '#r1Workbench .r1-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}',
    '#r1Workbench .r1-tab{padding:6px 12px;border:1px solid #c7d8d3;border-radius:18px;background:#fff;cursor:pointer;font-size:13px;color:#234}',
    '#r1Workbench .r1-tab.on{background:#0f6c62;color:#fff;border-color:#0f6c62}',
    '#r1Workbench .r1-pane{display:none}',
    '#r1Workbench .r1-pane.on{display:block}',
    '#r1Workbench .r1-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:10px}',
    '#r1Workbench .r1-mix{min-width:0;padding:10px;margin:0 0 12px;border:1px solid #cfdfda;border-radius:10px}',
    '#r1Workbench .r1-mix legend{color:#155c54;font-size:13px;font-weight:600}',
    '#r1Workbench .r1-mix .r1-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,144px),1fr))}',
    '#r1Workbench .r1-mix :is(label,input,select){min-width:0}',
    '#r1Workbench .r1-mix [hidden]{display:none}',
    '#r1Workbench .r1-mix .r1-sub{margin:0;line-height:1.6;overflow-wrap:anywhere}',
    '#r1Workbench label{display:flex;flex-direction:column;font-size:12px;color:#456;gap:4px}',
    '#r1Workbench input,#r1Workbench textarea,#r1Workbench select{border:1px solid #cbd8d4;border-radius:6px;padding:6px;font-size:13px;background:#fff;color:#123}',
    '#r1Workbench textarea{width:100%;min-height:64px;font-family:ui-monospace,Consolas,monospace}',
    '#r1Workbench button.r1-run{padding:7px 16px;border:0;border-radius:6px;background:#0f6c62;color:#fff;cursor:pointer;font-size:13px}',
    '#r1Workbench .r1-out{margin-top:10px;padding:10px;background:#eef6f3;border-radius:8px;font-size:13px;color:#134;white-space:pre-wrap;word-break:break-word}',
    '#r1Workbench .r1-out.err{background:#fff1f0;color:#a11}',
    '#r1Workbench table{width:100%;border-collapse:collapse;font-size:12px}',
    '#r1Workbench th,#r1Workbench td{border:1px solid #d7e2de;padding:5px 7px;text-align:left}',
    '#r1Workbench th{background:#eaf3f0;color:#145}'
  ].join('\n');

  var host = document.getElementById('view-r1desk') || document.getElementById('r1Workbench');
  if (!host) return;
  var style = document.createElement('style');
  style.textContent = STYLE.replaceAll('#r1Workbench', '#' + host.id);
  document.head.appendChild(style);

  function mixRow(index, mass) {
    const k = 'm' + index;
    const mode = index === 3
      ? '<label>组分类别<select id="m3f"><option value="yes">可燃溶剂</option><option value="no">水</option></select></label>'
      : '';
    return '<fieldset class="r1-mix"><legend>组分 ' + index + '</legend><div class="r1-grid">' +
      '<label>溶剂库<select id="' + k + 's"><option value="">手动填写</option></select></label>' +
      mode +
      '<label>名称<input id="' + k + 'n"></label>' +
      '<label>质量份<input id="' + k + 'm" type="number" min="0" step="any" value="' + mass + '"></label>' +
      '<label>密度 g/cm³<input id="' + k + 'r" type="number" min="0" step="any"></label>' +
      '<label id="' + k + 'Molar">摩尔质量 g/mol<input id="' + k + 'mw" type="number" min="0" step="any"></label>' +
      '<label id="' + k + 'Limit">LEL vol%<input id="' + k + 'l" type="number" min="0" max="100" step="any"></label>' +
      '</div><div class="r1-sub" aria-live="polite" id="' + k + 'Info"></div></fieldset>';
  }

  host.innerHTML = [
    '<h2>工艺换算与记录</h2>',
    '<p class="r1-sub">数据全部在本机计算与保存；计算结果为估算，安全与放行以当批 SDS / CoA / 现场实测为准。</p>',
    '<div class="r1-tabs">',
    '<button class="r1-tab on" data-r1p="p-wd">湿干转换</button>',
    '<button class="r1-tab" data-r1p="p-res">停留时间</button>',
    '<button class="r1-tab" data-r1p="p-mix">混合溶剂 LEL</button>',
    '<button class="r1-tab" data-r1p="p-rheo">流变拟合</button>',
    '<button class="r1-tab" data-r1p="p-chem">溶剂检索与校验</button>',
    '<button class="r1-tab" data-r1p="p-rec">工艺记录</button>',
    '</div>',
    '<div class="r1-pane on" id="p-wd">',
    '<div class="r1-grid">',
    '<label>湿涂量 g/m²<input id="wdWet" type="number" value="54"></label>',
    '<label>质量固含 0~1<input id="wdSolid" type="number" step="0.01" value="0.4"></label>',
    '<label>湿涂料密度 g/cm³<input id="wdRhoL" type="number" step="0.01" value="1.08"></label>',
    '<label>干膜密度 g/cm³<input id="wdRhoD" type="number" step="0.01" value="1.35"></label>',
    '</div><button class="r1-run" id="wdRun">计算干涂量与膜厚</button><div class="r1-out" id="wdOut"></div></div>',

    '<div class="r1-pane" id="p-res">',
    '<div class="r1-grid">',
    '<label>有效长度 m<input id="resL" type="number" value="30"></label>',
    '<label>线速 m/min<input id="resV" type="number" value="60"></label>',
    '<label>有效系数 0~1<input id="resE" type="number" step="0.01" value="1"></label>',
    '</div><button class="r1-run" id="resRun">计算停留时间</button><div class="r1-out" id="resOut"></div></div>',

    '<div class="r1-pane" id="p-mix">',
    mixRow(1, 50), mixRow(2, 30), mixRow(3, 20),
    '<p class="r1-sub">按质量份和全部挥发假设估算，液体体积按可加近似。不同温度下的 LEL 不可直接用于同一工况判定。质量份填 0 可排除本行。<a rel="noreferrer" target="_blank" href="https://www.energy.gov/documents/doe-hdbk-1224-2024pdf#page=126">查阅计算依据</a></p><button class="r1-run" id="mixRun">计算混合 LEL</button><div class="r1-out" id="mixOut"></div></div>',

    '<div class="r1-pane" id="p-rheo">',
    '<div class="r1-grid">',
    '<label>点数<input id="rhN" type="number" value="4"></label>',
    '<label>目标剪切 1/s<input id="rhT" type="number" value="500"></label>',
    '</div><p class="r1-sub">输入 JSON：[{"shear":1,"viscosity":3000}, ...]</p>',
    '<textarea id="rhData">[{"shear":1,"viscosity":3000},{"shear":10,"viscosity":1100},{"shear":100,"viscosity":420},{"shear":1000,"viscosity":180}]</textarea>',
    '<button class="r1-run" id="rhRun">拟合幂律</button><div class="r1-out" id="rhOut"></div></div>',

    '<div class="r1-pane" id="p-chem">',
    '<div class="r1-grid">',
    '<label>检索词<input id="r1ChemQ" placeholder="CAS / 名称 / 用途"></label>',
    '</div><button class="r1-run" id="chemBuild">查询溶剂</button>',
    '<div class="r1-out" id="chemOut"></div>',
    '<div id="chemTable"></div>',
    '<p class="r1-sub">检查 CAS 格式、校验位与重复项，仅校验，不写入材料库。示例 {"solvents":[{"n":"水","cas":"7732-18-5"}]}</p>',
    '<textarea id="chemImport"></textarea>',
    '<button class="r1-run" id="chemImportRun">校验导入</button><div class="r1-out" id="chemImportOut"></div></div>',

    '<div class="r1-pane" id="p-rec">',
    '<div class="r1-grid">',
    '<label>产品<input id="rcProd" value="示例产品A"></label>',
    '<label>基材<input id="rcSub" value="PET"></label>',
    '<label>胶系<input id="rcGlue" value="丙烯酸酯"></label>',
    '<label>配方编号<input id="rcForm" value="DEMO-A"></label>',
    '<label>批号<input id="rcBatch"></label>',
    '<label>操作者<input id="rcOp"></label>',
    '</div>',
    '<label>输入 JSON<input id="rcInputs" type="text" value="{&quot;targetWetGsm&quot;:100}"></label>',
    '<label>结果 JSON<input id="rcResults" type="text" value="{&quot;dryGsm&quot;:40}"></label>',
    '<button class="r1-run" id="rcSave">保存记录</button>',
    '<button class="r1-run" id="rcReload">刷新/重新载入</button>',
    '<button class="r1-run" id="rcExport">导出 JSON</button>',
    '<label>导入 JSON<textarea id="rcImport"></textarea></label>',
    '<button class="r1-run" id="rcImportRun">导入 JSON</button>',
    '<div class="r1-out" id="rcOut"></div><div id="rcList"></div>'
  ].join('');

  function $(id) { return document.getElementById(id); }
  function out(id, text, bad) {
    var e = $(id); if (!e) return;
    e.textContent = text;
    e.className = 'r1-out' + (bad ? ' err' : '');
  }
  function num(id) { return $(id).value.trim() ? Number($(id).value) : NaN; }
  function json(id, fallback) {
    try { return JSON.parse($(id).value); }
    catch (e) { throw new Error('内容不是有效的 JSON，请核对括号与引号。'); }
  }

  var tabs = host.querySelectorAll('.r1-tab');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) { x.classList.remove('on'); });
      host.querySelectorAll('.r1-pane').forEach(function (p) { p.classList.remove('on'); });
      b.classList.add('on');
      var pane = $(b.getAttribute('data-r1p'));
      if (pane) pane.classList.add('on');
    });
  });

  $('wdRun').addEventListener('click', function () {
    try {
      var r = R1.wetDry({ wetGsm: num('wdWet'), massSolid: num('wdSolid'), liquidDensity: num('wdRhoL'), dryDensity: num('wdRhoD') });
      out('wdOut', '干涂量 = ' + r.dryGsm.toFixed(3) + ' g/m²\n湿膜厚度 = ' + r.wetFilmUm.toFixed(2) + ' µm\n干膜厚度 = ' + r.dryFilmUm.toFixed(2) + ' µm\n等效体积固含 = ' + (100*r.volumeSolid).toFixed(2) + ' %\n' + r.note);
    } catch (e) { out('wdOut', '错误：' + e.message, true); }
  });
  $('resRun').addEventListener('click', function () {
    try {
      var r = R1.residence({ lengthM: num('resL'), speedMPerMin: num('resV'), efficiency: num('resE') });
      out('resOut', r.formula + '\n' + r.note);
    } catch (e) { out('resOut', '错误：' + e.message, true); }
  });
  function bindMixSolvents() {
    const solvents = Array.isArray(window.SOLVENTS) ? window.SOLVENTS : [];
    ['ea', 'tol', 'water'].forEach(function (initial, index) {
      const k = 'm' + (index + 1);
      const select = $(k + 's'), info = $(k + 'Info');
      const options = solvents.filter(s => s.id === 'water' ? index === 2 : s.safety);
      for (const s of options) {
        const item = document.createElement('option');
        item.value = s.id;
        item.textContent = s.name + (s.cas ? ' · ' + s.cas : '');
        select.appendChild(item);
      }
      function clearProperties() {
        for (const key of ['r', 'mw', 'l']) $(k + key).value = '';
      }
      function choose(id) {
        const s = options.find(v => v.id === id);
        const water = index === 2 && id === 'water';
        out('mixOut', '');
        select.value = s ? s.id : '';
        clearProperties();
        $(k + 'n').value = s ? s.name : water ? '水' : '';
        if (index === 2) {
          $('m3f').value = water ? 'no' : 'yes';
          $('m3n').readOnly = water;
          $('m3Molar').hidden = $('m3Limit').hidden = water;
          $('m3mw').disabled = $('m3l').disabled = water;
        }
        if (!s) {
          info.textContent = water ? '水只计入混合密度，请核实并填写密度。' : '请按当批 SDS 核实各项物性。';
          return;
        }
        const positive = x => Number.isFinite(x) && x > 0 ? x : '';
        $(k + 'r').value = positive(s.rho);
        $(k + 'mw').value = positive(s.mw);
        $(k + 'l').value = water ? '' : positive(s.lel);
        const rho = positive(s.rho) ? '密度 ' + s.rho + ' g/cm³（' + (s.props?.rho?.[1] || '温度未注明') + '）' : '缺少密度，请手填';
        info.textContent = [s.lelNote, rho, water ? '摩尔质量 ' + s.mw + ' g/mol，水只参与密度估算' : ''].filter(Boolean).join(' · ');
        const ref = s.props?.[water ? 'rho' : 'lel'];
        if (ref && /^https:\/\//.test(ref[3])) {
          const link = document.createElement('a');
          link.href = ref[3];
          link.textContent = ' ' + ref[2];
          link.target = '_blank';
          link.rel = 'noreferrer';
          info.appendChild(link);
        }
      }
      select.addEventListener('change', () => choose(select.value));
      if (index === 2) $('m3f').addEventListener('change', function () {
        choose(this.value === 'no' ? 'water' : '');
      });
      for (const key of ['n', 'r', 'mw', 'l']) {
        $(k + key).addEventListener('input', function () {
          select.value = '';
          if (key === 'n') clearProperties();
          info.textContent = index === 2 && $('m3f').value === 'no'
            ? '水的密度已手动修改，水只参与密度估算。'
            : '手动数据，请按同一物质和适用条件核对密度、摩尔质量和 LEL。';
          out('mixOut', '');
        });
      }
      choose(initial);
    });
  }
  if (document.readyState !== 'complete' && !window.SOLVENTS?.some(s => s.safety)) {
    document.addEventListener('DOMContentLoaded', bindMixSolvents, {once: true});
  } else {
    bindMixSolvents();
  }
  host.addEventListener('input', function(e) {
    const pane = e.target.closest('.r1-pane');
    if (!pane || pane.id === 'p-rec') return;
    const result = pane.querySelector('.r1-out');
    if (result) result.textContent = '';
  });
  $('mixRun').addEventListener('click', function () {
    try {
      var comps = [
        { name: $('m1n').value, mass: num('m1m'), density: num('m1r'), mw: num('m1mw'), lel: num('m1l'), flammable: true },
        { name: $('m2n').value, mass: num('m2m'), density: num('m2r'), mw: num('m2mw'), lel: num('m2l'), flammable: true },
        { name: $('m3n').value, mass: num('m3m'), density: num('m3r'), mw: num('m3mw'), lel: 0, flammable: $('m3f').value === 'no' ? false : true }
      ];
      if (comps[2].flammable) comps[2].lel = num('m3l');
      comps.forEach(function (c, i) {
        if (c.mass > 0 && !c.name.trim()) throw new Error('请填写组分 ' + (i + 1) + ' 的名称');
      });
      var r = R1.mixLEL({ components: comps });
      out('mixOut', '混合密度 = ' + r.mixedDensity.toFixed(4) + ' g/cm³\n混合 LEL = ' + r.lelMixVolPct.toFixed(4) + ' vol%\n25% LEL = ' + r.lel25VolPct.toFixed(4) + ' vol%\n可燃组分 = ' + r.flammableNames.join(' + ') + '\n未计入可燃蒸气的组分 = ' + (r.excludedFromDenominator.join(',') || '无') + '\n' + r.note);
    } catch (e) { out('mixOut', '错误：' + e.message, true); }
  });
  $('rhRun').addEventListener('click', function () {
    try {
      var pts = json('rhData');
      var r = R1.powerLawFit({ points: pts, targetShear: num('rhT') });
      if (!r.ok) { out('rhOut', '错误：' + r.error, true); return; }
      out('rhOut', r.formula + '\n目标剪切粘度 = ' + (r.predictedViscosity === undefined ? '—' : r.predictedViscosity.toFixed(2)) + ' mPa·s\n' + r.note);
    } catch (e) { out('rhOut', '错误：' + e.message, true); }
  });

  $('chemBuild').addEventListener('click', function () {
    var rows = window.MaterialLibrary.find($('r1ChemQ').value).filter(c => c.kind === '溶剂');
    out('chemOut', '匹配 ' + rows.length + ' 种溶剂。详细来源与适用限制见「溶剂与材料」。');
    var table = document.createElement('table');
    function row(items) {
      var tr = table.insertRow();
      items.forEach(value => { tr.insertCell().textContent = value || '—'; });
    }
    row(['名称', 'CAS', '物性与条件']);
    rows.forEach(c => row([c.name, c.cas, c.properties]));
    $('chemTable').replaceChildren(table);
  });
  $('chemImportRun').addEventListener('click', function () {
    try {
      var r = R1.importChem(json('chemImport'));
      out('chemImportOut', r.ok ? ('校验通过，接受 ' + r.accepted + ' 条') : ('拒绝：' + r.error), !r.ok);
    } catch (e) { out('chemImportOut', '错误：' + e.message, true); }
  });

  function lsAdapter() {
    return {
      getItem: function (k) { return window.Projects?.live()?window.Projects.data().processRecords||'[]':localStorage.getItem(k); },
      setItem: function (k, v) { if(window.Projects?.live())window.Projects.savePart('processRecords',v);else localStorage.setItem(k, v); }
    };
  }
  var store = R1.createStore(lsAdapter());
  const fields=Array.from(host.querySelectorAll('input[id],select[id],#rhData'));
  const capture=()=>Object.fromEntries(fields.map(el=>[el.id,el.value]));
  window.R1Project={capture,apply(d){
    if(![d.wet,d.solid,d.rho,d.dryRho].every(v=>Number.isFinite(v)&&v>0))
      return alert('请先补齐湿涂量、质量固含、湿液和干膜密度。');
    if(!confirm('湿干转换 · 湿涂量 '+d.wet+' g/m²，质量固含 '+d.solid+'%，湿液 / 干膜密度 '+d.rho+' / '+d.dryRho+' g/cm³。确认带入？'))return;
    $('wdWet').value=d.wet;$('wdSolid').value=d.solid/100;
    $('wdRhoL').value=d.rho;$('wdRhoD').value=d.dryRho;
    host.querySelector('[data-r1p="p-wd"]').click();$('wdRun').click();window.Projects.mark();
  }};
  let scope='',standalone,defaults;
  if(document.readyState==='complete')defaults=capture();
  else document.addEventListener('DOMContentLoaded',()=>{defaults=capture();},{once:true});
  for(const event of ['input','change'])host.addEventListener(event,()=>window.Projects?.mark());
  document.addEventListener('desk-context',()=>{
    const next=window.Projects?.scope()||'';
    if(scope===next)return;
    if(!scope)standalone=capture();
    scope=next;
    const c=window.Desk.getContext();
    const x=scope?window.Projects.data().state.conversion:standalone;
    const values={...defaults,rcProd:c.product,rcSub:c.substrate,rcGlue:c.coating,rcForm:'',rcInputs:'{}',rcResults:'{}',...x};
    for(const key of ['m1s','m2s','m3s']){
      $(key).value=key==='m3s'&&values.m3f==='no'?'water':values[key]||'';$(key).dispatchEvent(new Event('change'));
    }
    for(const el of fields)el.value=values[el.id]??'';
    for(const el of host.querySelectorAll('.r1-out'))el.replaceChildren();
    $('chemTable').replaceChildren();
    for(const el of host.querySelectorAll('#rcImport,#chemImport'))el.value='';
    renderRecords();
  });
  function renderRecords() {
    const parent=$('rcList');
    let all;
    try { all=store.loadAll(); }
    catch (e) { parent.textContent=e.message; return 0; }
    parent.textContent='本机已保存 ' + all.length + ' 条工艺记录';
    if(all.length) {
      const table = document.createElement('table');
      const addRow = cells => {
        const tr=table.insertRow();
        for(const value of cells) tr.insertCell().textContent=String(value ?? '');
      };
      addRow(['时间','产品','配方','批号','操作者']);
      for (const r of all) addRow([r.time,r.product,r.formula,r.batch,r.operator]);
      parent.appendChild(table);
    }
    return all.length;
  }
  renderRecords();
  $('rcSave').addEventListener('click', function () {
    try {
      var rec = store.create({
        product: $('rcProd').value, substrate: $('rcSub').value, glue: $('rcGlue').value,
        formula: $('rcForm').value, batch: $('rcBatch').value, operator: $('rcOp').value,
        inputs: json('rcInputs'), results: json('rcResults')
      });
      store.save(rec);
      out('rcOut', '已保存：' + rec.id + '，当前共 ' + renderRecords() + ' 条');
    } catch (e) { out('rcOut', '错误：' + e.message, true); }
  });
  $('rcReload').addEventListener('click', function () {
    store = R1.createStore(lsAdapter());
    out('rcOut', '重新载入完成，恢复 ' + renderRecords() + ' 条记录');
  });
  $('rcExport').addEventListener('click', function () {
    let text;
    try { text = store.exportJSON(); } catch (e) { out('rcOut',e.message,true); return; }
    $('rcImport').value = text;
    out('rcOut', '已导出到下方文本框（' + text.length + ' 字符），可复制保存为本地 JSON 文件');
  });
  $('rcImportRun').addEventListener('click', function () {
    try {
      var r = store.importJSON($('rcImport').value);
      out('rcOut', '导入成功：接受 ' + r.accepted + ' 条，新增 ' + r.added + ' 条，当前共 ' + renderRecords() + ' 条');
    } catch (e) { out('rcOut', '错误：' + e.message, true); }
  });

  /* 入口按钮：只切页签，不触碰 switchView 的受限页逻辑；工作台对所有身份可见。 */
  function ensureEntry() {
    var tabs = document.getElementById('tabs');
    if (!tabs || document.getElementById('r1Entry')) return;
    var b = document.createElement('button');
    b.id = 'r1Entry';
    b.type = 'button';
    b.setAttribute('data-view', 'r1desk');
    b.textContent = '工艺工作台';
    tabs.appendChild(b);
  }
  ensureEntry();
})();
