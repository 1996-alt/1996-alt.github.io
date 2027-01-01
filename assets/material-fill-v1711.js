/* V17.11.0 公开物性补全。只补可核实缺项，不改已有正确数值，不把振实、堆积或区间写成单值真密度。 */
(() => {
  'use strict';
  const rows = window.MaterialLibrary?.rows;
  const solvents = window.SOLVENTS;
  if (!rows || !solvents) return;
  const find = (grade) => rows.find(r => r.grade === grade || r.name === grade);
  function addKv(r, key, val) {
    if (!r.kv) r.kv = [];
    if (!r.kv.some(([k]) => k === key)) r.kv.push([key, val]);
  }
  function addRef(r, title, url) {
    r.refs = r.refs || [];
    if (!r.refs.some(([, u]) => u === url)) r.refs.push([title, url]);
  }
  function addVis(cas, value, cond, source, url) {
    const s = solvents.find(x => x.cas === cas);
    if (!s || s.props.vis) return;
    s.props.vis = [value, cond, source, url];
  }

  // 动力黏度：只收录公开动力黏度，且温度明确。来源冲突的溶剂继续留空。
  addVis('123-91-1', 1.31, '20 ℃，动力黏度', 'ECHA RAC · 1,4-二氧六环职业接触限值附件', 'https://echa.europa.eu/documents/10162/073d44ca-5ad2-8128-fd15-8c74a4bdb126');
  addVis('96-47-9', 4, '25 ℃，动力黏度', 'Monument Chemical · 2-MethylTHF TDS', 'https://monumentchemical.com/uploads/files/TDS/2-methylthf-tds.pdf');

  // 气相二氧化硅：按各牌号现行 SDS 第 9 节密度，不沿用其他牌号的 2.2。
  const aerosil = [
    ['AEROSIL R 974', 2, 'https://msds.evonik.com/0000476579_99131602_1072_SDS_GHS_EN_V1.14.pdf'],
    ['AEROSIL R 106', 2, 'https://msds.evonik.com/0000521883_99131592_1072_SDS_GHS_EN_V2.4.pdf'],
    ['AEROSIL R 202', 2, 'https://msds.evonik.com/0000387546_99131593_1072_SDS_GHS_EN_V2.6.pdf'],
    ['AEROSIL R 805', 2.1, 'https://msds.evonik.com/0000509980_99131596_1072_SDS_GHS_EN_V1.14.pdf'],
    ['AEROSIL R 812', 2, 'https://msds.evonik.com/0000264147_99131597_1072_SDS_GB_EN_V2.12.pdf'],
    ['AEROSIL R 812 S', 2, 'https://msds.evonik.com/0000489435_99108632_1072_SDS_GHS_EN_V2.13.pdf'],
    ['AEROSIL R 816', 2.1, 'https://msds.evonik.com/0000488389_99131599_1072_SDS_US_EN_V2.0.pdf'],
    ['AEROSIL R 7200', 2, 'https://msds.evonik.com/0000475557_99116256_1072_SDS_GB_EN_V1.13.pdf'],
    ['AEROSIL R 8200', 2, 'https://msds.evonik.com/0000261310_99138432_1072_SDS_GB_EN_V1.12.pdf'],
    ['AEROSIL R 9200', 2, 'https://msds.evonik.com/0000288446_99138433_1072_SDS_GHS_EN_V1.7.pdf']
  ];
  for (const [grade, rho, url] of aerosil) {
    const r = find(grade);
    if (!r || Number.isFinite(r.rho)) continue;
    r.rho = rho;
    addKv(r, '颗粒密度', '约 ' + rho + ' g/cm³（20 ℃，SDS 第 9 节；不是振实密度）');
    addRef(r, 'Evonik · ' + grade + ' SDS', url);
    r.fieldUrls = { ...(r.fieldUrls || {}), rho: url };
  }

  const actilox = find('ACTILOX 200SM');
  if (actilox && !Number.isFinite(actilox.rho)) {
    const url = 'https://www.nabaltec.de/fileadmin/user_upload/03_produkte/03-3_boehmit/TDS_Boehmite_LIBS.pdf';
    actilox.rho = 3.0;
    addKv(actilox, '比重', '3.0 g/cm³（材料常数，温度未列；不是堆积密度）');
    addRef(actilox, 'Nabaltec · 勃姆石 LIBS 应用资料', url);
    actilox.fieldUrls = { ...(actilox.fieldUrls || {}), rho: url };
    actilox.limit = (actilox.limit || '') + ' 比重 3.0 来自厂商应用资料，堆积密度不能替代。';
  }

  const c65 = find('C-NERGY SUPER C65');
  if (c65 && !Number.isFinite(c65.rho)) {
    addKv(c65, '密度口径冲突', 'SDS 族范围 1.8–2.0 g/cm³（25 ℃），袋装密度 160 kg/m³，文献另见 1.60 g/cm³。本库不写入单值真密度');
  }
})();
