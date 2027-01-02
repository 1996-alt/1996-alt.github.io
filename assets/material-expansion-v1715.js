/* V17.15.0 仅追加仍缺、且有 HTTPS 公开来源的专项牌号。不改既有牌号。 */
(() => {
  'use strict';
  const list = window.CHEM_PRODUCTS;
  if (!list) return;
  function add(p) {
    if (list.some(x => x.id === p.id || x.grade === p.grade || x.name === p.grade)) return;
    list.push({
      cas: '', legacy: p.grade, type: p.cat, pts: [p.use, p.limit], alias: p.alias || p.grade,
      tags: p.tags || '', ...p, name: p.grade
    });
  }

  add({
    id: 'exp-acronal4d', kind: '树脂', cat: '压敏胶 PSA', grade: 'Acronal 4 D', mfr: 'BASF',
    url: 'https://dispersions-resins.basf.com/dam/jcr:ba369996-55ea-3b56-a66e-6888a9de83fa/Acronal%204%20D_TDS_30040233_EN.pdf',
    source: 'BASF · Acronal 4 D TDS', use: '水性聚丙烯酸丁酯分散体，用于胶带和薄膜压敏胶。',
    kv: [['固含量', '约 50%（DIN EN ISO 3251）'], ['黏度', '15–40 mPa·s（DIN EN ISO 3219，温度与剪切速率未在 TDS 正文单列）'], ['pH', '6.0–7.0（DIN ISO 976）'], ['玻璃化温度', '−43 ℃'], ['膜吸水率', '约 13%（24 h）']],
    limit: 'TDS 未列密度，缺项留空。黏度区间不取中值。PSA 选型手册另写固含 49%，与 TDS 约 50% 并列备查，计算沿用 TDS。',
    solid: 50, visRange: [15, 40], water: '水性压敏胶'
  });
  add({
    id: 'exp-acronalv212', kind: '树脂', cat: '压敏胶 PSA', grade: 'Acronal V 212', mfr: 'BASF',
    url: 'https://dispersions-resins.basf.com/dam/jcr:90ac0543-99f8-3d1a-b6d0-83d9dfac40de/TDS_Acronal%20V%20212.pdf',
    source: 'BASF · Acronal V 212 TDS', use: '水性丙烯酸酯共聚物分散体，用于自粘制品压敏胶。',
    kv: [['固含量', '约 69%'], ['黏度', '约 300–1100 mPa·s（TDS 未列温度；选型手册写 23 ℃、100 s⁻¹）'], ['pH', '约 3.5–6'], ['玻璃化温度', '约 −40 ℃']],
    limit: 'TDS 未列密度。黏度区间不取中值。与 Acronal V 215 不是同一牌号。',
    solid: 69, visRange: [300, 1100], water: '水性压敏胶'
  });
  add({
    id: 'exp-acronal3749', kind: '树脂', cat: '压敏胶 PSA', grade: 'Acronal 3749', mfr: 'BASF',
    url: 'https://dispersions-resins.basf.com/dam/jcr:226092a9-aed1-3a7f-8b21-0fac7372516f/Acronal%203749_TDS_30702875_EN.pdf',
    source: 'BASF · Acronal 3749 TDS', use: '可加热交联的水性丙烯酸酯分散体，用于弱粘保护膜等压敏胶。',
    kv: [['固含量', '约 49.5%（DIN EN ISO 3251）'], ['黏度', '20–100 mPa·s（23 ℃，100 s⁻¹，DIN EN ISO 3219）'], ['pH', '2.8–3.8（DIN ISO 976）'], ['玻璃化温度', '−7 ℃']],
    limit: 'TDS 未列密度。混合前通常需把 pH 调到 6.0–7.5。黏度区间不取中值。',
    solid: 49.5, visRange: [20, 100], water: '水性压敏胶'
  });
  add({
    id: 'exp-syloffsl160', kind: '助剂', cat: '有机硅离型剂', grade: 'SYL-OFF SL 160 Coating', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.syl-off-sl-160-coating.04045758z.html',
    source: 'Dow · SYL-OFF SL 160 产品页', use: '无溶剂有机硅离型涂层基胶，铂金催化，用于标签和工业离型纸。',
    kv: [['活性含量', '100%'], ['密度', '0.97 g/cm³（产品页未列温度）'], ['动力黏度', '170 cP（产品页未列温度）']],
    limit: '产品页典型值。密度和黏度温度未列，不跨温度比较。需另配催化剂与交联剂。',
    rho: 0.97, vis: 170, active: 100, solid: 100
  });
  add({
    id: 'exp-syloff7048', kind: '助剂', cat: '有机硅离型剂', grade: 'SYL-OFF 7048 Crosslinker', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.syl-off-7048-crosslinker.01558439z.html',
    source: 'Dow · SYL-OFF 7048 产品页', use: '无溶剂有机硅交联剂，用于溶剂型和无溶剂离型涂层。',
    kv: [['活性含量', '100%'], ['比重', '0.997（25 ℃）'], ['运动黏度', '30 cSt（产品页未把运动黏度换成功力黏度）'], ['闪点', '66 ℃（闭杯）']],
    limit: '产品页给出的是运动黏度，本库不写入动力黏度 vis。',
    rho: 0.997, active: 100, solid: 100
  });
  add({
    id: 'exp-syloff4000', kind: '助剂', cat: '有机硅离型剂', grade: 'SYL-OFF 4000 Catalyst', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.syl-off-4000-catalyst.02377764z.html',
    source: 'Dow · SYL-OFF 4000 产品页', use: '铂金催化剂，用于 SYL-OFF 溶剂型和无溶剂离型体系。',
    kv: [['比重', '0.96（25 ℃）'], ['运动黏度', '400 cSt（产品页）'], ['闪点', '46 ℃（闭杯）']],
    limit: '产品页给出的是运动黏度，本库不写入动力黏度 vis。',
    rho: 0.96
  });
  add({
    id: 'exp-deghe920', kind: '助剂', cat: '有机硅离型剂', grade: 'DEHESIVE 920', mfr: 'Wacker',
    url: 'https://www.wacker.com/h/en-us/vinylpolymers/vinylpolymers/dehesive-920/p/000009781',
    source: 'Wacker · DEHESIVE 920 产品页', use: '无溶剂加成固化有机硅流体，与交联剂和铂催化剂组成离型涂层体系。',
    kv: [['供货形态', '无溶剂聚合物流体（产品页）'], ['固化化学', '加成固化'], ['配套', '交联剂、铂催化剂，必要时加 CRA 调节剂']],
    limit: '产品页未列出密度和黏度数值，缺项留空，不引用第三方转载表。',
    alias: 'DEHESIVE® 920 / 瓦克离型硅油'
  });
  add({
    id: 'exp-tegoglide410', kind: '助剂', cat: '功能性助剂', grade: 'TEGO Glide 410', mfr: 'Evonik',
    url: 'https://products.evonik.com/assets/or/ld/Glide_410_TDS_EN_EN_TDS_PV_52003521_en_GB_WORLD.pdf',
    source: 'Evonik · TEGO Glide 410 TDS', use: '聚醚硅氧烷流平与抗缩孔助剂，用于多种涂料和油墨。',
    kv: [['活性物含量', '100%'], ['外观', '清澈液体'], ['化学描述', '聚醚硅氧烷共聚物']],
    limit: '现行 TDS 未列密度和黏度。SDS 与旧版资料的黏度区间不一致，本库不写入黏度。',
    active: 100, solid: 100,
    refs: [['Evonik · TEGO Glide 410 SDS', 'https://msds.evonik.com/0000245440_99142217_1072_SDS_GB_EN_V1.4.pdf']]
  });
  add({
    id: 'exp-laromerua8987', kind: 'UV 树脂', cat: 'UV 树脂与低聚物', grade: 'Laromer UA 8987', mfr: 'BASF',
    url: 'https://download.basf.com/p1/8a80832f9e97424a019ea905a7480044/en/Laromer_UA_8987',
    source: 'BASF · Laromer UA 8987 TDS', use: '脂肪族聚氨酯丙烯酸酯，以 HDDA 配成溶液，用于耐候光固化涂层。',
    kv: [['化学组成', '脂肪族聚氨酯丙烯酸酯，70% 溶于己二醇二丙烯酸酯'], ['黏度', '4.0–6.0 Pa·s（23 ℃，D = 100 s⁻¹，DIN EN 12092）'], ['密度', '约 1.1 g/cm³（20 ℃）'], ['碘色值', '≤ 3（DIN EN 1557）']],
    limit: '70% 是树脂在活性稀释剂中的含量，不是烘干法不挥发分。黏度区间不取中值。',
    rho: 1.1, visRange: [4000, 6000],
    alias: 'Laromer® UA 8987 / Laromer LR 8987'
  });
  add({
    id: 'exp-vicron1515', kind: '填料', cat: '填料', grade: 'VICRON 15-15（美国西海岸）', mfr: 'Specialty Minerals',
    url: 'https://www.mineralstech.com/docs/default-source/specialty-minerals-documents/technical-data-sheets/vicron_-_west_coast_2026pdf.pdf#page=1',
    source: 'Minerals Technologies · VICRON West Coast TDS', use: '重质研磨碳酸钙，用于涂料、胶粘剂和塑料。',
    kv: [['平均粒径 d50', '3.5 µm（Sedigraph）'], ['顶切粒径 d98', '15 µm'], ['松装密度', '29 lb/ft³（不是颗粒真密度）'], ['振实密度', '71 lb/ft³（不是颗粒真密度）'], ['吸油量', '18 g/100 g'], ['碳酸钙含量', '98%']],
    limit: 'TDS 未列颗粒真密度。松装和振实密度不能带入体积固含计算。'
  });
  add({
    id: 'exp-vicron316', kind: '填料', cat: '填料', grade: 'VICRON 31-6（美国西海岸）', mfr: 'Specialty Minerals',
    url: 'https://www.mineralstech.com/docs/default-source/specialty-minerals-documents/technical-data-sheets/vicron_-_west_coast_2026pdf.pdf#page=1',
    source: 'Minerals Technologies · VICRON West Coast TDS', use: '较粗的重质研磨碳酸钙，用于涂料和密封胶。',
    kv: [['平均粒径 d50', '7.0 µm（Sedigraph）'], ['顶切粒径 d98', '30 µm'], ['松装密度', '36 lb/ft³（不是颗粒真密度）'], ['振实密度', '90 lb/ft³（不是颗粒真密度）'], ['吸油量', '16 g/100 g']],
    limit: 'TDS 未列颗粒真密度。不能把堆积密度写成 rho。'
  });
  add({
    id: 'exp-vicron453', kind: '填料', cat: '填料', grade: 'VICRON 45-3（美国西海岸）', mfr: 'Specialty Minerals',
    url: 'https://www.mineralstech.com/docs/default-source/specialty-minerals-documents/technical-data-sheets/vicron_-_west_coast_2026pdf.pdf#page=1',
    source: 'Minerals Technologies · VICRON West Coast TDS', use: '粗粒径重质研磨碳酸钙，用于涂料、屋面涂层和塑料。',
    kv: [['平均粒径 d50', '11.5 µm（Sedigraph）'], ['顶切粒径 d98', '45 µm'], ['松装密度', '43 lb/ft³（不是颗粒真密度）'], ['振实密度', '102 lb/ft³（不是颗粒真密度）'], ['吸油量', '14 g/100 g']],
    limit: 'TDS 未列颗粒真密度。与 10-20、15-15 不是同一粒径牌号。'
  });

  window.CHEM_PRODUCT_CATS = [...new Set(list.map(p => p.cat))].map(cat => ({ cat, n: list.filter(p => p.cat === cat).length }));
  window.CHEM_PRODUCT_MFRS = [...new Set(list.map(p => p.mfr))].sort().map(mfr => ({ mfr, n: list.filter(p => p.mfr === mfr).length }));
})();
