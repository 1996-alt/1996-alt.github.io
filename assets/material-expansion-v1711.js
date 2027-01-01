/* V17.11.0 仅追加仍缺、且有 HTTPS 公开来源的专项牌号。不改既有牌号。 */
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
    id: 'exp-dowsil7657', kind: '树脂', cat: '有机硅压敏胶', grade: 'DOWSIL 7657 Adhesive', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.dowsil-7657-adhesive.02646731z.html',
    source: 'Dow · DOWSIL 7657 产品页', use: '溶剂型有机硅压敏胶，铂金固化，用于胶带、标签和转移膜。',
    kv: [['固化化学', '铂金'], ['不挥发分', '56%'], ['黏度', '22500 mPa·s']],
    limit: '产品页典型值，温度和方法未列。未列密度，缺项留空。',
    vis: 22500, solid: 56
  });
  add({
    id: 'exp-dowsil7355', kind: '树脂', cat: '有机硅压敏胶', grade: 'DOWSIL 7355 Adhesive', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.dowsil-7355-adhesive.03009556z.html',
    source: 'Dow · DOWSIL 7355 产品页', use: '溶剂型有机硅压敏胶，过氧化物固化，用于遮蔽、电镀和接头胶带。',
    kv: [['固化化学', '过氧化物'], ['不挥发分', '57%'], ['黏度', '20700 mPa·s'], ['闪点', '26 ℃（闭杯）']],
    limit: '产品页把比重写成 15000 to 45000，与黏度区间重叠，本库不写入密度。',
    vis: 20700, solid: 57
  });
  add({
    id: 'exp-syloff7682', kind: '助剂', cat: '有机硅离型剂', grade: 'SYL-OFF 7682-000 Crosslinker', mfr: 'Dow',
    url: 'https://www.dow.com/en-us/pdp.syl-off-7682-000-crosslinker.02189046z.html',
    source: 'Dow · SYL-OFF 7682-000 产品页', use: '100% 活性固体有机硅交联剂，用于离型涂层。',
    kv: [['活性含量', '100%'], ['动力黏度', '11 cP'], ['比重', '1（25 ℃）'], ['闪点', '90 ℃（闭杯）']],
    limit: '产品页典型值。黏度温度未列，不跨温度比较。',
    rho: 1, vis: 11, active: 100
  });
  add({
    id: 'exp-d1161k', kind: '树脂', cat: '橡胶类', grade: 'Kraton D1161 K', mfr: 'Kraton',
    url: 'https://kraton.com/wp-content/uploads/2024/06/KratonD1161K.pdf',
    source: 'Kraton · D1161 K TDS', use: 'SIS 线型三嵌段共聚物，聚苯乙烯含量约 15%。',
    kv: [['苯乙烯 / 橡胶比', '15/85'], ['二嵌段含量', '19%'], ['溶液黏度', '1200 cP（25% 甲苯，25 ℃）'], ['比重', '0.92（ASTM D792）'], ['硬度', '32 Shore A（10 s）']],
    limit: '溶液黏度不是熔体或涂布液黏度。典型值来自甲苯流延膜或模压样品。',
    rho: 0.92
  });
  add({
    id: 'exp-d1102e', kind: '树脂', cat: '橡胶类', grade: 'Kraton D1102 E', mfr: 'Kraton',
    url: 'https://kraton.com/wp-content/uploads/2024/06/KratonD1102E.pdf',
    source: 'Kraton · D1102 E TDS', use: 'SBS 线型嵌段共聚物，结合苯乙烯约 28.5%。',
    kv: [['聚苯乙烯含量', '26.9–29.9%'], ['溶液黏度', '1.0 Pa·s（KM06）'], ['比重', '0.94（ISO 2781）'], ['堆积密度', '0.4 kg/dm³（ASTM D1895 B）'], ['硬度', '63 Shore A（30 s）']],
    limit: '堆积密度不是真密度。溶液黏度不能直接当作涂布液黏度。',
    rho: 0.94
  });
  window.CHEM_PRODUCT_CATS = [...new Set(list.map(p => p.cat))].map(cat => ({ cat, n: list.filter(p => p.cat === cat).length }));
  window.CHEM_PRODUCT_MFRS = [...new Set(list.map(p => p.mfr))].sort().map(mfr => ({ mfr, n: list.filter(p => p.mfr === mfr).length }));
})();
