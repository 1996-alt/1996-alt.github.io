/* V17.10.0 公开物性补全。只补可核实缺项，不改已有正确数值，不把振实或堆积密度写成颗粒密度。 */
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
  function setRange(r, key, low, high) {
    if (!r[key + 'Range']) r[key + 'Range'] = [low, high];
  }

  // 已收录卡片上的公开区间，补成结构化范围，不取中值。
  const visRanges = [
    ['NPEL-128', 12000, 15000],
    ['jER 828', 12000, 15000],
    ['YD-128', 11500, 13500],
    ['GELR128', 11000, 15000],
    ['D.E.R. 331', 11000, 14000],
    ['Dispercoll U 53', 50, 600],
    ['甲基四氢苯酐 MTHPA', 50, 80],
    ['Bayhydrol A 145', 400, 1500],
    ['SYNOCURE 862 X 60 MY', 5500, 8000],
    ['ARALDITE GY 240', 7000, 9000],
    ['ARALDITE GY 250', 10000, 12000],
    ['ARALDITE GY 260', 12000, 16000],
    ['ARALDITE GY 281', 5000, 7000],
    ['ARALDITE GY 282', 3300, 4100],
    ['ARALDITE GY 285', 2000, 3000],
    ['ARADUR 42', 10, 20],
    ['ARADUR 43-1', 200, 400],
    ['ARADUR 46-1', 130, 230],
    ['ARADUR 46-2 S', 150, 250],
    ['ANCAMINE 2765', 800, 1550],
    ['Evonik ANCAMIDE® 351A（反应型聚酰胺）', 10000, 20000],
    ['EBECRYL 168', 900, 1900]
  ];
  for (const [grade, low, high] of visRanges) {
    const r = find(grade);
    if (r && !Number.isFinite(r.vis)) setRange(r, 'vis', low, high);
  }
  const yd = find('YD-128');
  if (yd && !Number.isFinite(yd.rho)) {
    yd.rho = 1.17;
    yd.fieldUrls = { ...(yd.fieldUrls || {}), rho: yd.url };
  }
  const kraton = find('Kraton G1657 M');
  if (kraton && !Number.isFinite(kraton.rho)) {
    kraton.rho = 0.90;
    kraton.fieldUrls = { ...(kraton.fieldUrls || {}), rho: kraton.url };
  }
  const bpo = find('过氧化苯甲酰');
  if (bpo && !Number.isFinite(bpo.rho)) {
    bpo.rho = 1.33;
    bpo.fieldUrls = { ...(bpo.fieldUrls || {}), rho: bpo.url };
  }
  const cymel = find('CYMEL 303 LF');
  if (cymel) setRange(cymel, 'rho', 1.192, 1.202);
  const solef = find('Solef 5130');
  if (solef) setRange(solef, 'rho', 1.75, 1.78);
  const pz = find('PZ-28');
  if (pz) setRange(pz, 'rho', 1.05, 1.09);

  // Sartomer 现行 TDS 补此前未收录的供货态黏度。
  const sarto = [
    ['CN104A80Z', 22500, 'https://americas.sartomer.arkema.com/assets/arkema/TDS_CN104A80Z_MDM-11144-00-AM_en_WW.pdf#page=1'],
    ['CN104D80', 1100, 'https://americas.sartomer.arkema.com/assets/arkema/TDS_CN104D80_MDM-11004-00-AM_en_WW.pdf#page=1'],
    ['CN120A75', 14700, 'https://americas.sartomer.arkema.com/assets/arkema/TDS_CN120A75_MDM-11157-00-AM_en_WW.pdf#page=1']
  ];
  for (const [grade, vis, url] of sarto) {
    const r = find(grade);
    if (!r || Number.isFinite(r.vis)) continue;
    r.vis = vis;
    addKv(r, '典型黏度', vis + ' mPa·s（25 ℃）');
    addRef(r, 'Arkema Sartomer · ' + grade + ' TDS', url);
    r.fieldUrls = { ...(r.fieldUrls || {}), vis: url };
  }

  // 钛白粉：TDS 给出 ISO 787-10 比重，振实密度仍单独保留。
  const r996 = rows.find(r => (r.grade || r.name || '').includes('R-996'));
  if (r996 && !Number.isFinite(r996.rho)) {
    r996.rho = 4.1;
    addKv(r996, '比重', '4.1 g/cm³（ISO 787-10，温度未列）');
    r996.limit = (r996.limit || '') + ' 比重按 ISO 787-10，可作颗粒密度参考；振实密度不能替代。';
    r996.fieldUrls = { ...(r996.fieldUrls || {}), rho: r996.url };
  }

  // 气相二氧化硅：SDS 密度是固体密度，不是振实密度。
  const aerosil = [
    ['AEROSIL® 200', 'https://msds.evonik.com/0000274014_99131584_1072_SDS_GB_EN_V1.28.pdf'],
    ['AEROSIL R 972', 'https://msds.evonik.com/0000378363_99108609_1072_SDS_GHS_EN_V1.20.pdf']
  ];
  for (const [grade, url] of aerosil) {
    const r = find(grade) || rows.find(x => (x.grade || x.name || '').replace('®', '') === grade.replace('®', ''));
    if (!r || Number.isFinite(r.rho)) continue;
    r.rho = 2.2;
    addKv(r, '颗粒密度', '约 2.2 g/cm³（20 ℃，SDS 第 9 节；不是振实密度）');
    addRef(r, 'Evonik · ' + grade + ' SDS', url);
    r.fieldUrls = { ...(r.fieldUrls || {}), rho: url };
  }

  const u2750 = find('Bayhydrol U 2750');
  if (u2750) {
    const url = 'https://solutions.covestro.com/en/products/bayhydrol/bayhydrol-u-2750_000000000081910139';
    if (!Number.isFinite(u2750.rho)) u2750.rho = 1.06;
    setRange(u2750, 'vis', 100, 1500);
    addKv(u2750, '密度', '约 1.06 g/ml（20 ℃，DIN EN ISO 2811）');
    addKv(u2750, '黏度', '100–1500 mPa·s（23 ℃，D = 40 s⁻¹，DIN 53019）');
    addKv(u2750, '酸值', '25.0–29.0 mg KOH/g（固体树脂，DIN EN ISO 2114）');
    addRef(u2750, 'Covestro · Bayhydrol U 2750 产品页', url);
    u2750.fieldUrls = { ...(u2750.fieldUrls || {}), rho: url, vis: url };
  }
  const uh650 = find('Bayhydrol UH 650');
  if (uh650) {
    const url = 'https://www.covestro.com/en/products/bayhydrol-uh-650-57821535';
    if (!Number.isFinite(uh650.rho)) uh650.rho = 1.1;
    addKv(uh650, '密度', '约 1.1 g/ml（20 ℃，DIN EN ISO 2811）');
    addKv(uh650, '黏度', '< 500 mPa·s（23 ℃，L2 / 30 rpm，DIN EN ISO 2555）');
    addRef(uh650, 'Covestro · Bayhydrol UH 650 产品页', url);
    uh650.fieldUrls = { ...(uh650.fieldUrls || {}), rho: url };
  }
  const uh240 = find('Bayhydrol UH 240');
  if (uh240) {
    addKv(uh240, '酸值', '约 0.5 mg KOH/g（DIN EN ISO 2114）');
    addKv(uh240, '密度口径冲突', '产品页约 1.1 g/ml（20 ℃），SDS 约 1.05 g/cm³（20 ℃），本库不写入单值');
    addKv(uh240, '黏度口径冲突', '产品页 < 150 mPa·s（23 ℃），SDS 动态黏度 < 70 mPa·s（23 ℃），本库不写入单值');
    addRef(uh240, 'Covestro · Bayhydrol UH 240 产品页', 'https://www.covestro.com/en/products/bayhydrol-uh-240-57821357');
  }
})();
