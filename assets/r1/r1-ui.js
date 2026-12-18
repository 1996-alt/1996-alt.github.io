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
    '<div class="r1-grid">',
    '<label>组分1 名称<input id="m1n" value="乙酸乙酯"></label>',
    '<label>质量份<input id="m1m" type="number" value="50"></label>',
    '<label>密度 g/cm³<input id="m1r" type="number" step="0.001" value="0.9"></label>',
    '<label>摩尔质量 g/mol<input id="m1mw" type="number" step="any" value="88.11"></label>',
    '<label>LEL vol%<input id="m1l" type="number" step="0.1" value="2"></label>',
    '<label>组分2 名称<input id="m2n" value="甲苯"></label>',
    '<label>质量份<input id="m2m" type="number" value="30"></label>',
    '<label>密度 g/cm³<input id="m2r" type="number" step="0.001" value="0.867"></label>',
    '<label>摩尔质量 g/mol<input id="m2mw" type="number" step="any" value="92.14"></label>',
    '<label>LEL vol%<input id="m2l" type="number" step="0.1" value="1.1"></label>',
    '<label>组分3 名称<input id="m3n" value="水"></label>',
    '<label>质量份<input id="m3m" type="number" value="20"></label>',
    '<label>密度 g/cm³<input id="m3r" type="number" step="0.001" value="1"></label>',
    '<label>可燃？<select id="m3f"><option value="no">否（水）</option><option value="yes">是</option></select></label>',
    '<label hidden id="m3Molar">摩尔质量 g/mol<input id="m3mw" type="number" step="any" disabled></label>',
    '<label hidden id="m3Limit">LEL vol%<input id="m3l" type="number" step="any" disabled></label>',
    '</div><p class="r1-sub">质量份按全部挥发折算可燃蒸气摩尔分数。组分名称仅作标签，更换物质时请同时更新物性。<a rel="noreferrer" target="_blank" href="https://www.energy.gov/documents/doe-hdbk-1224-2024pdf#page=126">查阅计算依据</a></p><button class="r1-run" id="mixRun">计算混合 LEL</button><div class="r1-out" id="mixOut"></div></div>',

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
  function thirdFields() {
    var inert = $('m3f').value === 'no';
    $('m3Molar').hidden = $('m3Limit').hidden = $('m3mw').disabled = $('m3l').disabled = inert;
    $('m3n').readOnly = inert;
    if (inert) { $('m3n').value = '水'; $('m3r').value = '1'; }
    else if ($('m3n').value === '水') { $('m3n').value = $('m3r').value = $('m3mw').value = $('m3l').value = ''; }
  }
  $('m3f').addEventListener('change',thirdFields);
  thirdFields();
  host.addEventListener('input', function(e) {
    const pane = e.target.closest('.r1-pane');
    if (!pane || pane.id === 'p-rec') return;
    const result = pane.querySelector('.r1-out');
    if (result) result.textContent = '';
    if (/^m[12]n$/.test(e.target.id)) {
      const k=e.target.id.slice(0,2);
      ['r','mw','l'].forEach(suffix => $(k+suffix).value = '');
    }
  });
  $('mixRun').addEventListener('click', function () {
    try {
      var comps = [
        { name: $('m1n').value, mass: num('m1m'), density: num('m1r'), mw: num('m1mw'), lel: num('m1l'), flammable: true },
        { name: $('m2n').value, mass: num('m2m'), density: num('m2r'), mw: num('m2mw'), lel: num('m2l'), flammable: true },
        { name: $('m3n').value, mass: num('m3m'), density: num('m3r'), mw: num('m3mw'), lel: 0, flammable: $('m3f').value === 'no' ? false : true }
      ];
      if (comps[2].flammable) comps[2].lel = num('m3l');
      var r = R1.mixLEL({ components: comps });
      out('mixOut', '混合密度 = ' + r.mixedDensity.toFixed(4) + ' g/cm³\n混合 LEL = ' + r.lelMixVolPct.toFixed(4) + ' vol%\n25% LEL = ' + r.lel25VolPct.toFixed(4) + ' vol%\n可燃组分 = ' + r.flammableNames.join(' + ') + '\n剔除可燃分母 = ' + (r.excludedFromDenominator.join(',') || '无') + '\n' + r.note);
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
      getItem: function (k) { return localStorage.getItem(k); },
      setItem: function (k, v) { localStorage.setItem(k, v); }
    };
  }
  var store = R1.createStore(lsAdapter());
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
