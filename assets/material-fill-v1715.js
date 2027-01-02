/* V17.15.0 公开物性补全。只补可核实缺项，不改已有正确数值，区间保留上下限，冲突或缺温度的字段继续留空。 */
(() => {
  'use strict';
  const rows = window.MaterialLibrary?.rows;
  if (!rows) return;
  const find = (grade) => rows.find(r => r.grade === grade || r.name === grade);
  function addKv(r, key, val) {
    if (!r.kv) r.kv = [];
    if (!r.kv.some(([k]) => k === key)) r.kv.push([key, val]);
  }
  function addRef(r, title, url) {
    r.refs = r.refs || [];
    if (!r.refs.some(([, u]) => u === url)) r.refs.push([title, url]);
  }
  function setRho(r, rho, kv, url, title) {
    if (!r || Number.isFinite(r.rho) || (r.rhoRange && r.rhoRange.length)) return;
    r.rho = rho;
    addKv(r, '密度 / 比重', kv);
    addRef(r, title, url);
    r.fieldUrls = { ...(r.fieldUrls || {}), rho: url };
  }
  function setVis(r, vis, kv, url, title) {
    if (!r || Number.isFinite(r.vis) || (r.visRange && r.visRange.length)) return;
    r.vis = vis;
    addKv(r, '黏度补录', kv);
    addRef(r, title, url);
    r.fieldUrls = { ...(r.fieldUrls || {}), vis: url };
  }
  function setVisRange(r, low, high, kv, url, title) {
    if (!r || Number.isFinite(r.vis) || (r.visRange && r.visRange.length)) return;
    r.visRange = [low, high];
    addKv(r, '黏度补录', kv);
    addRef(r, title, url);
    r.fieldUrls = { ...(r.fieldUrls || {}), vis: url };
  }

  const v215na = 'https://download.basf.com/p1/8a80842e9eb17cd3019eb3767732004a/en/Acronal_V_215_na_Technical_Data_Sheet_English.pdf';
  setRho(find('Acronal V 215 NA'), 1.01, '约 1.01 g/cm³（TDS 未列温度；北美牌号，不能套到欧洲 Acronal V 215）', v215na, 'BASF · Acronal V 215 na TDS');

  const l75 = 'https://www.covestro.com/en/products/desmodur-l-75-00126748';
  setRho(find('Desmodur L 75'), 1.17, '约 1.17 g/ml（20 ℃，DIN EN ISO 2811-3）', l75, 'Covestro · Desmodur L 75 产品页');
  setVisRange(find('Desmodur L 75'), 1200, 2000, '1200–2000 mPa·s（23 ℃，ISO 3219；规格 1600 ± 400）', l75, 'Covestro · Desmodur L 75 产品页');

  const h = 'https://www.covestro.com/en/products/desmodur-h-00409340';
  setRho(find('Desmodur H'), 1.05, '约 1.05 g/ml（20 ℃，DIN EN ISO 2811）', h, 'Covestro · Desmodur H 产品页');
  setVis(find('Desmodur H'), 3, '约 3 mPa·s（25 ℃，DIN EN ISO 3219/A.3）', h, 'Covestro · Desmodur H 产品页');

  const iUrl = 'https://www.covestro.com/en/products/desmodur-i-00480770';
  setRho(find('Desmodur I'), 1.06, '约 1.06 g/ml（20 ℃，DIN EN ISO 2811）', iUrl, 'Covestro · Desmodur I 产品页');
  setVis(find('Desmodur I'), 10, '约 10 mPa·s（25 ℃，DIN EN ISO 3219/A.3）', iUrl, 'Covestro · Desmodur I 产品页');

  const wUrl = 'https://www.covestro.com/en/products/desmodur-w-05907551';
  setRho(find('Desmodur W'), 1.07, '约 1.07 g/ml（20 ℃，DIN EN ISO 2811）', wUrl, 'Covestro · Desmodur W 产品页');
  setVis(find('Desmodur W'), 30, '约 30 mPa·s（25 ℃，DIN EN ISO 3219/A.3）', wUrl, 'Covestro · Desmodur W 产品页');

  const cymel = find('CYMEL 303 LF');
  if (cymel && !Number.isFinite(cymel.rho) && !(cymel.rhoRange && cymel.rhoRange.length)) {
    cymel.rhoRange = [1.192, 1.202];
    addKv(cymel, '密度区间', '1.192–1.202 g/cm³（25 ℃）；不取中值');
    cymel.fieldUrls = { ...(cymel.fieldUrls || {}), rho: cymel.url };
  }

  const vicron = find('VICRON® 10-20（美国西海岸）');
  if (vicron) {
    addKv(vicron, '松装密度', '28 lb/ft³（TDS 典型值；不是颗粒真密度）');
    addKv(vicron, '振实密度', '68 lb/ft³（TDS 典型值；不是颗粒真密度）');
    addKv(vicron, '平均粒径 d50', '2.0 µm（Sedigraph）');
    vicron.limit = (vicron.limit || '') + ' 现行 TDS 列出松装与振实密度，未给出颗粒真密度，本库不把堆积密度写成 rho。';
  }

  const byk333 = find('BYK-333 表面助剂');
  if (byk333 && !Number.isFinite(byk333.rho) && byk333.props?.rho) {
    byk333.rho = byk333.props.rho[0];
    addKv(byk333, '密度', byk333.props.rho[0] + ' g/cm³（' + byk333.props.rho[1] + '）');
    byk333.fieldUrls = { ...(byk333.fieldUrls || {}), rho: byk333.props.rho[3] };
  }

  const u53 = find('Dispercoll U 53');
  if (u53 && !Number.isFinite(u53.rho)) {
    addKv(u53, '密度口径冲突', '现行产品页未列密度；SDS 写约 1.07 g/cm³（20 ℃），旧版产品资料另见约 1.1 g/cm³。本库不写入单值密度');
  }
})();
