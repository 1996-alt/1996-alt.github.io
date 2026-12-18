/* 厂商物性按原有温度、压力和牌号展示，不参与安全计算的默认值选择。 */
(() => {
  'use strict';
  const aliases = {
    '甲苯':'TOL / Toluene', '二甲苯':'XYL / Xylene', '乙酸乙酯':'EA / 醋酸乙酯',
    '醋酸丁酯':'BA / nBA / 乙酸正丁酯', '丁酮 MEK':'2-丁酮 / 甲乙酮', '丙酮':'ACE / Acetone',
    '异丙醇 IPA':'2-丙醇 / Isopropanol', '乙醇':'EtOH', '甲醇':'MeOH',
    '正己烷':'n-Hexane', '环己酮':'Cyclohexanone', 'NMP':'N-甲基吡咯烷酮', '水':'H₂O'
  };
  const base = window.SOLVENT_PROPS.map(s => {
    if (s.n === '丙二醇甲醚醋酸酯') {
      return {kind:'溶剂',name:s.n,alias:'PMA / PGMEA / 丙二醇甲醚乙酸酯',cas:'108-65-6',
        properties:'20 ℃ 密度 0.967 g/cm³，25 ℃ 密度 0.963 g/cm³。760 mmHg 沸点 146 ℃，相对挥发速率 0.33（乙酸正丁酯为 1）。',
        use:'涂料用醚酯溶剂，可比较溶解性与挥发特性。',limit:'本站密度对照表采用 20 ℃ 数据。PM、PMA、DPMA 分别对应不同材料。',
        source:'Dow · DOWANOL™ PMA 技术数据表',url:'https://www.dow.com/documents/110/110-00588-01-dowanol-pma.pdf?iframe=true#page=1'};
    }
    const ref = window.SOLVENT_IDENTITY[s.n];
    return {kind:'溶剂', name:s.n,alias:aliases[s.n] || '', cas:ref.cas,
      properties:'原表密度 ' + s.rho + ' g/cm³（20 ℃），相对挥发速率 ' + s.ev + '（乙酸正丁酯为 1）。',
      use:'对照溶剂的密度和挥发特性。', limit:(s.n==='二甲苯'?'此处为混合异构体。':'')+'下方链接用于核对物质身份。旧表物性尚未逐项溯源，请按牌号与测试条件复核。',source:ref.source,url:ref.url};
  });
  const monomers = (window.CHEM_MONOMERS || []).map(m => ({
    kind:'原料', name:m.n, alias:m.en, cas:m.cas, properties:'原表密度 ' + m.rho + ' g/cm³，沸点 ' + m.bp,
    use:m.role,limit:'旧版索引，仅供辨识。请对照供应商最新资料。',source:m.src
  }));
  const films = window.CHEM_FILM_TYPES.map(m => ({
    kind:'膜材',name:m.t,alias:m.glue,cas:'',properties:m.build + '。典型厚度或依据为' + m.total + '。',
    use:m.use,limit:'结构与厚度仅供区分类型。请按具体产品资料核对适用条件。',source:'站内膜材分类'
  }));
  const rows = [...window.PUBLIC_MATERIALS, ...base, ...monomers, ...films];
  const norm = text => String(text || '').trim().toLowerCase().replace(/[\s-]+/g,'');
  function find(query) {
    const q = norm(query);
    if (!q) return rows;
    const direct = rows.filter(r => r.alias.split('/').some(a => norm(a) === q) || norm(r.name) === q || norm(r.cas) === q);
    if (direct.length) return direct;
    return rows.filter(r => [r.name,r.kind,r.alias,r.cas,r.use,r.source].some(t => norm(t).includes(q)));
  }
  const add = (parent, tag, value, cls) => {
    const e = document.createElement(tag);
    e.textContent = value;
    if (cls) e.className = cls;
    parent.appendChild(e);
    return e;
  };
  function render(S, rerender, renderTds, panel) {
    const $ = id => document.getElementById(id);
    const nav = $('chemNav');
    const categories = {all:'全部材料',solvent:'溶剂',additive:'助剂',resin:'树脂',raw:'原料',film:'膜材',__tds:'牌号 TDS'};
    const section = Object.hasOwn(categories, S.chemSec) ? S.chemSec : 'all';
    const subset = (list, key) => key === 'all' ? list : list.filter(m => m.kind === categories[key]);
    nav.replaceChildren();
    for (const [key,name] of Object.entries(categories)) {
      const btn = add(nav,'button','',key === section ? 'active' : '');
      btn.type='button';
      btn.setAttribute('aria-pressed', String(key === section));
      add(btn, 'span', name);
      add(btn, 'em', key === '__tds' ? window.CHEM_PRODUCTS.length : subset(rows,key).length);
      btn.onclick = () => {
        S.chemSec = key;
        S.chemQ = $('chemQ').value = '';
        rerender();
      };
    }
    $('chemQ').placeholder = section === '__tds' ? '查牌号、厂商或用途' : '名称、CAS、缩写或用途';
    if (section === '__tds') { renderTds(panel); return; }
    $('chemTitle').textContent = '溶剂与材料';
    $('chemDesc').textContent = '物性为对应牌号和测试条件下的参考值。仅有部分物性的材料只供查询。';
    const hits = subset(find(S.chemQ), section);
    $('chemCount').textContent = '匹配 ' + hits.length + ' 条';
    const grid = add(panel,'div','', 'mat-grid');
    for (const r of hits) {
      const card = add(grid,'article','','mat-item');
      add(card,'small',r.kind + (r.cas ? '　CAS ' + r.cas : ''));
      add(card,'h3',r.name);
      add(card,'p',r.alias,'mat-alias');
      add(card,'p',r.properties,'mat-data');
      add(card,'p',r.use);
      add(card,'p',r.limit,'mat-limit');
      if (r.url) {
        const link = add(card,'a',r.source + ' ↗');
        link.href = r.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.referrerPolicy = 'no-referrer';
      } else add(card, 'small', r.source);
    }
    if (!hits.length) add(grid, 'p', '没有匹配项。请切换到全部材料或牌号 TDS，或改用通用名称。', 'muted');
  }
  window.MaterialLibrary = { rows, find, render };
})();
