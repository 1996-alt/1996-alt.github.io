/* 追加膜材。CHEM_FILM_TYPES 与 FILM_REFS 按同一顺序追加，cas 留空。数值只摘公开 TDS / 产品页。 */
(() => {
  'use strict';
  const toyobo='https://cn.toyobo-global.com/seihin/film/package/list/type.html';
  const films=[
    {
      name:'PET / BOPET 基材', grade:'东洋纺 ESTEL / ESPET E5100',
      url:toyobo, source:'东洋纺 · 包装薄膜物性比较表',
      build:'双向拉伸聚酯薄膜', total:'代表厚度 12 µm', glue:'无胶层',
      use:'标签、复合、涂布和工业加工',
      kv:[['密度','1.4 g/cm³（JIS K 7112）'],['代表厚度','12 µm'],['熔点','264 ℃'],['雾度','2.3%（JIS K 7105）'],['拉伸弹性模量 MD/TD','3900 / 4000 MPa'],['热收缩率 MD/TD','1.4 / 0.2%（150 ℃，30 min）'],['透光相关雾度口径','代表值，不是验收规格']]
    },
    {
      name:'BOPP 基材', grade:'Cosmo PCT-(P/L)',
      url:'https://www.cosmofilms.com/public/uploads/TDS/tds-pct-2.html', source:'Cosmo Films · PCT-(P/L) TDS',
      build:'共挤双向拉伸聚丙烯，双面处理', total:'均厚 9、10、12、15、18 或 20 µm（±3%）', glue:'无胶层',
      use:'纸张和纸板覆膜',
      kv:[['密度','0.905 g/cc'],['厚度范围','9–20 µm'],['表面张力','最低 38 dyn/cm（ASTM D-2578）'],['雾度','1.2–2.0%'],['定量','8.14–18.1 g/m²']]
    },
    {
      name:'CPP 流延聚丙烯', grade:'PYLEN CT P1128',
      url:toyobo, source:'东洋纺 · 包装薄膜物性比较表',
      build:'流延聚丙烯薄膜', total:'代表厚度 25 µm', glue:'无胶层',
      use:'蒸煮和复合包装',
      kv:[['密度','0.9 g/cm³（JIS K 7112）'],['代表厚度','25 µm'],['熔点','138 ℃'],['雾度','2.8%'],['拉伸弹性模量 MD/TD','620 / 630 MPa'],['热收缩率 MD/TD','1.2 / 0.9%（120 ℃，5 min）']]
    },
    {
      name:'LDPE 薄膜', grade:'东洋纺低密度聚乙烯对照',
      url:toyobo, source:'东洋纺 · 包装薄膜物性比较表',
      build:'低密度聚乙烯薄膜', total:'代表厚度 25 µm', glue:'无胶层',
      use:'包装和复合',
      kv:[['密度','0.92–0.94 g/cm³（JIS K 7112）'],['代表厚度','25 µm'],['熔点','110 ℃'],['雾度','6–10%'],['拉伸弹性模量','500–1000 MPa']]
    },
    {
      name:'HDPE 薄膜', grade:'Eraclene FB 506',
      url:'https://versalis.eni.com/assets/documents/versalis/en/portfolio/polimeri-e-intermedi/polietilene/schede-tecniche/hdpe/Technical%20Data%20Sheet_ERACLENE_FB%20506_EN.pdf',
      source:'Versalis · Eraclene FB 506 TDS',
      build:'高密度聚乙烯吹膜树脂及代表薄膜', total:'代表薄膜厚度 25 µm', glue:'无胶层',
      use:'包装和离型基材',
      kv:[['树脂密度','0.939 g/cm³（ISO 1183）'],['熔点','127 ℃'],['代表薄膜厚度','25 µm'],['推荐厚度','10–50 µm']]
    },
    {
      name:'LLDPE 薄膜', grade:'PYLEN LIX L6102',
      url:toyobo, source:'东洋纺 · 包装薄膜物性比较表',
      build:'线性低密度聚乙烯薄膜', total:'代表厚度 60 µm', glue:'无胶层',
      use:'包装',
      kv:[['密度','0.92 g/cm³（JIS K 7112）'],['代表厚度','60 µm'],['熔点','120 ℃'],['雾度','6.5%'],['拉伸弹性模量 MD/TD','160 / 170 MPa'],['热收缩率 MD/TD','2.0 / -0.5%（90 ℃，30 min）']]
    },
    {
      name:'PI 聚酰亚胺薄膜', grade:'Kapton HN',
      url:'https://qcprecision.com/wp-content/uploads/2020/03/Kapton-HN-DS.pdf',
      source:'DuPont · Kapton HN 数据表（2019）',
      build:'全聚酰亚胺薄膜', total:'代表厚度 25 µm；系列含 12.7–125 µm', glue:'无胶层',
      use:'绝缘、高温胶带和柔性电路',
      kv:[['密度','1.42 g/cc（ASTM D-1505）'],['代表厚度','25 µm'],['拉伸模量','2.76 GPa（23 ℃，ASTM D-882）'],['折射率','1.70（钠 D 线）'],['线膨胀系数','20 ppm/℃（-14 至 38 ℃）'],['热收缩率','0.17%（150 ℃，30 min）'],['Tg','二次转变约 360–410 ℃']]
    },
    {
      name:'PEN 聚萘二甲酸乙二醇酯', grade:'Teonex Q51',
      url:'https://www.mueller-ahlhorn.com/wp-content/uploads/2024/02/Teonex-Q51-FI-14090-ENG.pdf',
      source:'Teijin · Teonex Q51 公开数据表',
      build:'双向拉伸 PEN 薄膜', total:'可供厚度 12–250 µm', glue:'无胶层',
      use:'高温尺寸稳定基材',
      kv:[['密度','1.36 g/cm³（JIS C-2151）'],['熔点','269 ℃（DSC）'],['厚度范围','12–250 µm'],['热收缩率 MD/TD','0.4 / 0.0%（150 ℃）'],['线膨胀系数','13×10⁻⁶ /℃']]
    },
    {
      name:'PC 聚碳酸酯薄膜', grade:'Makrofol DE 1-1',
      url:'https://www.curbellplastics.com/wp-content/uploads/2022/11/Covestro-Makrofol-DE-1-1-Data-Sheet.pdf',
      source:'Covestro · Makrofol DE 1-1',
      build:'聚碳酸酯挤出薄膜，双面光面', total:'代表厚度 125–1000 µm', glue:'无胶层',
      use:'铭板、开关和图形覆膜',
      kv:[['比重','1.20（ASTM D 792）'],['厚度范围','125–1000 µm']]
    },
    {
      name:'PMMA 薄膜', grade:'PLEXIGLAS Film 0F072',
      url:'https://www.plexiglas.de/files/plexiglas-content/pdf/technische-informationen/239-32-EN-PLEXIGLAS-Film-0F072.pdf',
      source:'POLYVANTIS · PLEXIGLAS Film 0F072',
      build:'聚甲基丙烯酸甲酯薄膜', total:'标准厚度 60 或 75 µm', glue:'无胶层',
      use:'光学和装饰',
      kv:[['密度','1.16 g/cm³（ISO 1183）'],['厚度范围','60–75 µm'],['Tg','107 ℃（DSC）'],['折射率','1.49'],['透光率','92%'],['雾度','2.6%'],['表面张力','50 mN/m']]
    },
    {
      name:'TAC 三醋酸纤维素薄膜', grade:'FUJIFILM TAC 支持体',
      url:'https://asset.fujifilm.com/master/jp/files/2023-07/a603dfb1b5291f7fd6ef2c4796c56343/sds-and-ais_aeg14014jp.pdf',
      source:'富士胶片 · TAC 制品环境安全信息',
      build:'三醋酸纤维素薄膜', total:'厚度随牌号变化', glue:'无胶层',
      use:'偏光片保护',
      kv:[['密度','1.3 g/cm³'],['材料','三醋酸纤维素（TAC）']]
    },
    {
      name:'COP 环烯烃聚合物薄膜', grade:'ZeonorFilm ZF14',
      url:'https://www.zeon.co.jp/en/business/enterprise/resin/pdf/200324583.pdf',
      source:'Zeon · ZeonorFilm 典型物性',
      build:'环烯烃聚合物光学膜', total:'代表厚度 100 µm；可供 50、100、188 µm', glue:'无胶层',
      use:'光学和阻隔',
      kv:[['比重','1.03（25 ℃）'],['Tg','140 ℃'],['折射率','1.534（590 nm）'],['透光率','91.5%'],['雾度','<0.1%'],['线膨胀系数','70 ppm/℃']]
    },
    {
      name:'COC 环烯烃共聚物薄膜', grade:'TOPAS 5013F-04',
      url:'https://topas.com/wp-content/uploads/2023/05/TDS_5013F-04_e_0.pdf',
      source:'TOPAS · 5013F-04 TDS',
      build:'环烯烃共聚物薄膜级树脂及流延膜', total:'试验膜厚 70 µm', glue:'无胶层',
      use:'光学和包装',
      kv:[['密度','1.02 g/cm³（1020 kg/m³，ISO 1183）'],['Tg','134 ℃'],['拉伸模量 MD/TD','2600 / 2500 MPa'],['雾度','<1%'],['代表膜厚','70 µm']]
    },
    {
      name:'PVC 薄膜', grade:'Mitsubishi HOSTAPHAN 对照 PVC 膜',
      url:'https://www.m-petfilm.de/wp-content/uploads/General-Data-Sheet_Brochure_Final.pdf',
      source:'Mitsubishi Polyester Film · 塑料薄膜对照表',
      build:'聚氯乙烯薄膜', total:'厚度随牌号变化', glue:'无胶层',
      use:'包装和标贴',
      kv:[['密度','1.4 g/cm³（ASTM D 1505，23 ℃）'],['吸水率','0.5%']]
    },
    {
      name:'PTFE 薄膜', grade:'Teflon PTFE 7A X 刮削膜用树脂',
      url:'https://www.chemours.com/en/-/media/files/teflon/teflon-ptfe-7a-x-product-info.pdf',
      source:'Chemours · Teflon PTFE 7A X',
      build:'聚四氟乙烯刮削薄膜用树脂', total:'拉伸性能按 0.13 mm 刮削带测定', glue:'无胶层',
      use:'耐化学和低摩擦',
      kv:[['标准比重','2.16（ASTM D4894）'],['代表刮削厚度','0.13 mm'],['拉伸强度','48.3 MPa'],['断裂伸长','375%']]
    },
    {
      name:'ETFE 薄膜', grade:'Norton ETFE Film',
      url:'https://welchfluorocarbon.com/wp-content/uploads/Norton-ETFE-Film-Data-Sheet.pdf',
      source:'Saint-Gobain · Norton ETFE Film',
      build:'乙烯-四氟乙烯共聚物薄膜', total:'厚度 0.0127–0.5 mm', glue:'无胶层',
      use:'耐候和绝缘',
      kv:[['比重','1.70–1.76（ASTM D-792）'],['厚度范围','12.7–500 µm'],['拉伸模量','965 MPa'],['熔点','250–270 ℃'],['透光率','>95%'],['折射率','1.40']]
    },
    {
      name:'PVDF 薄膜', grade:'Kynar PVDF Film 301-CUH-HC',
      url:'https://www.welchfluorocarbon.com/wp-content/uploads/Kynar-PVDF-Film-Data-Sheet.pdf',
      source:'Arkema · Kynar PVDF Film',
      build:'透明聚偏氟乙烯薄膜', total:'代表厚度 30 µm', glue:'无胶层',
      use:'耐候和电池相关基材',
      kv:[['比重','1.46（ISO 1183）'],['代表厚度','30 µm'],['定量','43.7 g/m²'],['透光率','95%（560 nm）'],['拉伸模量','1800 MPa']]
    },
    {
      name:'BOPA 尼龙膜', grade:'HARDEN N1100',
      url:toyobo, source:'东洋纺 · 包装薄膜物性比较表',
      build:'双向拉伸尼龙薄膜', total:'代表厚度 15 µm', glue:'无胶层',
      use:'阻隔包装',
      kv:[['密度','1.15 g/cm³（JIS K 7112）'],['代表厚度','15 µm'],['熔点','215 ℃'],['雾度','1.5%'],['拉伸弹性模量 MD/TD','1500 / 1000 MPa'],['热收缩率 MD/TD','0.8 / 0.9%（150 ℃，30 min）']]
    },
    {
      name:'铝箔', grade:'EN AW-1050A 软态铝箔',
      url:'https://www.aluxfoil.com/pdf/papel-de-aluminio.pdf',
      source:'Aluxfoil · EN AW-1050A TDS',
      build:'铝箔', total:'厚度 0.01–0.3 mm', glue:'无胶层',
      use:'阻隔复合',
      kv:[['密度','2.70 g/cm³'],['厚度范围','10–300 µm'],['熔程','646–657 ℃']]
    },
    {
      name:'压延铜箔', grade:'JX TPC 压延铜箔',
      url:'https://www.jx-nmm.com/english/products/copper_foil_and_alloy/rolled_copper_foil/',
      source:'JX Advanced Metals · Treated Rolled Copper Foil',
      build:'压延铜箔', total:'可供厚度约 9–150 µm', glue:'无胶层',
      use:'柔性电路',
      kv:[['厚度范围','9–150 µm'],['弹性模量','110 GPa（退火前，共振法）'],['退火前拉伸强度','440 MPa'],['电导率','100% IACS']]
    },
    {
      name:'电解铜箔', grade:'Furukawa NC-WS',
      url:'https://www.furukawaelectric.com/foil/en/product/lithum/nc-ws.html',
      source:'Furukawa Electric · NC-WS',
      build:'电解铜箔', total:'厚度 5–20 µm', glue:'无胶层',
      use:'锂电集流体和电路',
      kv:[['厚度范围','5–20 µm'],['6 µm 拉伸强度','320 MPa'],['5 µm 面密度','45 g/m²'],['10 µm 面密度','89 g/m²']]
    },
    {
      name:'涂碳铝箔', grade:'MTI 涂碳铝箔',
      url:'https://5.imimg.com/data5/SELLER/Doc/2023/6/316540909/NK/XL/NB/38556874/conductive-carbon-coated-aluminium-foil-for-battery-research.pdf',
      source:'MTI · 导电涂碳铝箔公开规格',
      build:'铝箔表面涂碳', total:'基材 16 µm，双面涂层后总厚 18 µm', glue:'导电碳涂层',
      use:'锂电正极集流体',
      kv:[['基材厚度','16 µm'],['总厚度','18 µm'],['涂层厚度','每面约 1 µm'],['涂层密度','0.4±0.1 g/m²'],['表面润湿张力','>50 dyn/cm'],['拉伸强度','≥160 MPa']]
    },
    {
      name:'涂碳铜箔', grade:'MTI CCCu-20',
      url:'https://mtixtl.com/en-euea/products/double-side-conductive-carbon-coated-copper-foil-for-battery-anode-substrate-180mm-280mm-width-x-11-um-thick-1-3-kg-roll-cccu-20',
      source:'MTI · 双面涂碳铜箔产品页',
      build:'铜箔表面涂碳', total:'基材 9 µm，双面涂层后总厚 11 µm', glue:'导电碳涂层',
      use:'锂电负极集流体',
      kv:[['基材厚度','9 µm'],['总厚度','11 µm'],['涂层厚度','每面约 1 µm'],['涂层密度','0.54 g/m²'],['铜纯度','>99.9%']]
    },
    {
      name:'格拉辛离型纸', grade:'Ahlstrom Acti-V Glassine',
      url:'https://www.ahlstrom.com/products/release-and-label-papers/acti-v-glassine-release-papers/',
      source:'Ahlstrom · Acti-V Glassine 产品页',
      build:'高紧度格拉辛纸', total:'定量 45–140 g/m²', glue:'可再涂硅油',
      use:'标签离型',
      kv:[['定量范围','45–140 g/m²'],['结构','超级压光格拉辛离型原纸']]
    },
    {
      name:'CCK 离型纸', grade:'Mondi CCK release liner',
      url:'https://www.mondigroup.com/globalassets/mondigroup.com/products--solutions/release-liner/factsheets/factsheet_releaseliner_labels_2026.pdf',
      source:'Mondi · Release Liner for Labels',
      build:'黏土涂布牛皮纸', total:'标签用定量 41–155 g/m²', glue:'可再涂硅油',
      use:'标签和胶带离型',
      kv:[['定量范围','41–155 g/m²'],['幅宽','20–2300 mm']]
    },
    {
      name:'PE 淋膜牛皮离型纸', grade:'Mondi PCK release liner',
      url:'https://www.mondigroup.com/globalassets/mondigroup.com/products--solutions/release-liner/factsheets/factsheet_releaseliner_labels_2026.pdf',
      source:'Mondi · Release Liner for Labels',
      build:'牛皮纸表面淋膜聚乙烯', total:'纸基 60–120 g/m²，PE 涂层 15–35 g/m²', glue:'可再涂硅油',
      use:'胶带和卫生材料离型',
      kv:[['纸基定量','60–120 g/m²'],['PE 涂层定量','15–35 g/m²']]
    },
    {
      name:'PET 离型原膜', grade:'Hostaphan RN',
      url:'https://www.m-petfilm.de/wp-content/uploads/RN_50-500e.pdf',
      source:'Mitsubishi Polyester Film · Hostaphan RN 50-500',
      build:'未涂离型层的双向拉伸聚酯原膜', total:'厚度 50–500 µm', glue:'无胶层',
      use:'离型膜基材',
      kv:[['密度','1.4 g/cm³（ASTM D 1505，23 ℃）'],['厚度范围','50–500 µm'],['50 µm 弹性模量 MD/TD','4200 / 4800 N/mm²'],['热收缩率 MD/TD','1.0 / 0.3%（150 ℃，15 min，50–190 µm）']]
    },
    {
      name:'硅油涂布 PET 离型膜', grade:'Hostaphan RNKS 2SLK',
      url:'https://www.m-petfilm.de/wp-content/uploads/RNKS-2SLK-30-36e.pdf',
      source:'Mitsubishi Polyester Film · Hostaphan RNKS 2SLK',
      build:'PET 表面涂布有机硅', total:'代表厚度 30 或 36 µm', glue:'有机硅离型层',
      use:'压敏胶和光学胶离型',
      kv:[['密度','1.4 g/cm³（ASTM D 1505，23 ℃）'],['厚度范围','30–36 µm'],['离型力','14 g/25 mm（tesa 7475，12 in/min）'],['弹性模量 MD/TD','4500 / 4900 N/mm²'],['热收缩率 MD/TD','1.3 / 0.2%（150 ℃，15 min）']]
    },
    {
      name:'氟素离型膜', grade:'Norgard 400282',
      url:'https://www.tapesolutions.saint-gobain.com/sites/hps-mac3-composites-tapesolutions/files/assetbank_media/Norgard-400282-Fluorosilicone-Release-Liner-TDS-267714.pdf',
      source:'Saint-Gobain · Norgard 400282 TDS',
      build:'50 µm 聚酯膜单面氟硅离型层', total:'厚度 50±5% µm', glue:'氟硅离型层',
      use:'有机硅胶离型',
      kv:[['比重','1.4 g/cm³'],['厚度','50±5% µm'],['离型力','15±10 g/in（3M 1280，FTM10）'],['热收缩率 MD','0.0–1.8%（150 ℃，30 min）']]
    },
    {
      name:'无硅离型膜', grade:'Toray Cerapeel PJ271',
      url:'https://www.films.toray/en/products/release/rel_02.html',
      source:'Toray · Cerapeel 非硅离型膜',
      build:'PET 表面非有机硅离型涂层', total:'厚度随牌号变化', glue:'非硅离型层',
      use:'对硅污染敏感的胶层',
      kv:[['离型力','0.4 N/50 mm（丙烯酸胶带，25 ℃，24 h）'],['表面自由能','23.0 mJ/m²']]
    },
    {
      name:'亚克力泡棉基材', grade:'3M VHB 4910',
      url:'https://multimedia.3m.com/mws/media/2369649O/3m-vhb-tape-specialty-tape-4910-technical-data-sheet.pdf',
      source:'3M · VHB Tape 4910 TDS',
      build:'实心丙烯酸泡棉，双面丙烯酸胶', total:'总厚 1.0 mm（±10%）', glue:'双面丙烯酸压敏胶',
      use:'结构粘接',
      kv:[['密度','960 kg/m³（ASTM D3574，含胶）'],['总厚度','1.0 mm'],['离型衬','PE 膜，0.13 mm']]
    },
    {
      name:'PE 泡棉基材', grade:'Plastazote LD29',
      url:'https://www.zotefoams.com/wp-content/uploads/2025/03/PIS-A008-Plastazote-LD29.pdf',
      source:'Zotefoams · Plastazote LD29',
      build:'交联闭孔聚乙烯泡棉', total:'厚度随供货片材变化', glue:'可复合压敏胶',
      use:'缓冲和密封',
      kv:[['表观密度','29 kg/m³（ISO 7214）'],['25% 压缩应力','61 kPa'],['拉伸强度','338 kPa'],['推荐最高使用温度','95 ℃']]
    },
    {
      name:'PU 泡棉基材', grade:'PORON 4701-30',
      url:'https://www.rogerscorp.com/-/media/project/rogerscorp/documents/elastomeric-material-solutions/poron/english/data-sheets/17-006-poron-4701-30-very-soft.pdf',
      source:'Rogers · PORON 4701-30',
      build:'聚氨酯泡棉', total:'厚度 0.79–12.7 mm，随密度档变化', glue:'可复合压敏胶',
      use:'缓冲和密封',
      kv:[['密度档','240 / 320 / 400 kg/m³（ASTM D3574）'],['厚度范围','0.79–12.7 mm'],['压缩永久变形','最大 10%（70 ℃）']]
    },
    {
      name:'PET 无纺布', grade:'Toray Axtar M2060-6S',
      url:'https://www.nonwovenfabric.toray/product-list/axtar.html',
      source:'东丽 · Axtar 聚酯纺粘无纺布',
      build:'聚酯长纤维无纺布', total:'代表定量 60 g/m²，厚度 0.23 mm', glue:'无胶层',
      use:'胶带和过滤基材',
      kv:[['定量','60 g/m²'],['厚度','0.23 mm'],['拉伸强力 MD/CD','320 / 160 N/5 cm'],['系列定量','20–260 g/m²']]
    },
    {
      name:'绵纸基材', grade:'Nippon Paper Papylia 双面胶带原纸',
      url:'https://global.papylia.com/products/specialty-paper/adhesive-tape-paper/',
      source:'日本制纸 Papylia · Adhesive Tape Paper',
      build:'薄页双面胶带原纸', total:'可薄至 6 g/m²、18 µm', glue:'可再涂胶',
      use:'双面胶带',
      kv:[['代表定量','6 g/m²'],['代表厚度','18 µm']]
    },
    {
      name:'光学 PET 保护膜', grade:'Nitto E-MASK RP207',
      url:'https://www.nitto.com/us/en/others/products/file/datasheet/NJ_RP207_EN.pdf',
      source:'Nitto · E-MASK RP207',
      build:'光学用 PET 表面保护膜，带丙烯酸胶', total:'标称厚度 0.059 mm，不含离型膜', glue:'丙烯酸压敏胶',
      use:'屏幕和光学膜保护',
      kv:[['标称厚度','0.059 mm'],['剥离力','0.11 N/25 mm（亚克力板，180°）'],['剥离静电','0.0 kV']]
    },
    {
      name:'聚烯烃隔膜', grade:'Celgard 2320',
      url:'https://www.celgard.com/storage/components/2320_com_data_2025-02.pdf',
      source:'Celgard · 2320 产品数据表',
      build:'PP/PE/PP 三层微孔膜', total:'厚度 20 µm', glue:'无胶层',
      use:'锂离子电池隔膜',
      kv:[['厚度','20 µm'],['孔隙率','39%'],['Gurley','530 s'],['TD 热收缩','0%（105 ℃，1 h）'],['MD 热收缩','1.5%（典型值）']]
    }
  ];
  for(const f of films){
    window.CHEM_FILM_TYPES.push({t:f.name});
    window.FILM_REFS.push({
      grade:f.grade, source:f.source, url:f.url, build:f.build, total:f.total, glue:f.glue, use:f.use,
      limit:'所列数值只对应公开资料中的代表牌号或分类说明，不能直接作为验收规格。',
      kv:f.kv
    });
  }
})();
