// 沿用公开产品卡的 1 起始编号。数值针对所列牌号，区间及比重只供查阅。
window.GRADE_C = {
  31: {
    grade: 'Silquest A-174', source: 'Momentive · Silquest 硅烷物性表第 3 页',
    url: 'https://www.momentive.com/content/dam/momentive/en-us/products/marketing-documents/silquest/coatosil-silquest-phy-prop.pdf#page=3',
    kv: [['表观比重', '1.045（25/25 ℃）'], ['运动黏度', '2 mm²/s（25 ℃）'], ['闭杯闪点', '108 ℃（ASTM D93）'], ['沸点', '255 ℃（表中未列压力）']],
    limit: '仅限本牌号。表观比重无量纲，运动黏度也不能作为动力黏度直接代入。'
  },
  32: {
    grade: 'Kraton D1161 J', source: 'Kraton · D1161 J 产品数据表',
    url: 'https://kraton.com/wp-content/uploads/2024/06/KratonD1161J.pdf#page=1',
    kv: [['聚苯乙烯含量', '15 wt%（典型值，KM 03）'], ['熔体质量流动速率', '1.3–3.7 g/10 min（190 ℃，2.16 kg，ISO 1133）'], ['硬度', '邵氏 A 37（30 s，ISO 7619）'], ['比重', '0.92（ISO 2781）']],
    limit: '日本供应的线性 SIS。熔体流动速率为销售规格，硬度及比重为典型值，二嵌段含量待核。'
  },
  33: {
    grade: 'Kraton G1650 E', source: 'Kraton · G1650 E 产品数据表',
    url: 'https://kraton.com/wp-content/uploads/2024/06/KratonG1650E.pdf#page=1',
    kv: [['聚苯乙烯含量', '27.7–30.7 wt%（KM 03）'], ['溶液黏度', '1.0–1.9 Pa·s（甲苯中 20 wt%，25 ℃，KM 06）'], ['拉伸强度', '35 MPa（甲苯溶液流延膜，ISO 37）'], ['断裂伸长率', '500%（同类流延膜，ISO 37）']],
    limit: '欧洲供应的 SEBS 牌号。力学数据为流延膜典型值，不能推及 D 系列或配制后的胶层。'
  },
  34: {
    grade: 'Exxon Butyl 268', source: 'ExxonMobil · Butyl 268 产品数据表',
    url: 'https://www.exxonmobilchemical.com/en/chemicals/webapi/dps/v1/datasheets/150000104141/0/en#page=1',
    kv: [['门尼黏度', '51 MU（ML 1+8，125 ℃，改进 ASTM D1646）'], ['不饱和度', '1.70 mol%（厂商法）'], ['密度', '0.92 g/cm³（ASTM D297，未注明温度）']],
    limit: '普通丁基橡胶的典型值，不适用于卤化丁基或 268SLC。密度限原胶。'
  },
  35: {
    grade: 'DRI SVR 10', source: 'DRI · SVR 10 产品页，TCVN 3769:2016',
    url: 'https://dri.com.vn/svr-10-13414.html',
    kv: [['杂质', '≤ 0.08 wt%'], ['灰分', '≤ 0.60 wt%'], ['挥发分', '≤ 0.80 wt%'], ['塑性初值 P₀', '≥ 30'], ['塑性保持率 PRI', '≥ 50']],
    limit: '仅列 SVR 10 的标准限值，不能套用 SCR 5。该表未给门尼黏度限值。'
  },
  36: {
    grade: 'ELVAX 260', source: 'Dow · ELVAX 260 产品页',
    url: 'https://www.dow.com/en-us/pdp.elvax-260-ethylene-vinyl-acetate-copolymer.1892901z.html',
    kv: [['VA 含量', '28%'], ['熔体质量流动速率', '6 g/10 min（190 ℃，2.16 kg，ASTM D1238）'], ['熔点', '75 ℃（ASTM D3418）'], ['密度', '0.955 g/cm³（温度未注明）']],
    limit: 'EVA 树脂典型值。熔点与成品胶软化点应区分，树脂密度也不能代替熔融胶密度。'
  },
  37: {
    grade: 'VESTOPLAST 703', source: 'Evonik · VESTOPLAST 703 产品资料',
    url: 'https://products.evonik.com/assets/n_/us/VESTOPLAST_703_EN_TDS_GEN_52000321_en_US.pdf',
    kv: [['熔体黏度', '2700 mPa·s（190 ℃，DIN 53019）'], ['软化点', '124 ℃（DIN EN 1427）'], ['针入度', '12（单位 0.1 mm，DIN EN 1426）'], ['开放时间', '15 s（Evonik 法）']],
    limit: 'APAO 树脂典型值。开放时间取决于测定条件，不能直接确定成品胶的生产线速度。'
  },
  38: {
    grade: 'TECHNOMELT AS 3188', source: 'Henkel · AS 3188 德文技术资料',
    url: 'https://datasheets.tdx.henkel.com/TECHNOMELT-AS-3188-de_AT.pdf',
    kv: [['胶种', '单组分 EVA 热熔胶'], ['黏度', '850–1200 mPa·s（160 ℃，Brookfield）'], ['软化点', '100–110 ℃（环球法）'], ['开放时间', '短，原表未量化']],
    limit: '纸张和纸板包装用成品胶，不外推至同系列聚烯烃或聚酰胺胶。'
  },
  39: {
    grade: 'Rapidex 1008', source: 'H.B. Fuller · Rapidex 1008 技术资料',
    url: 'https://www.hbfuller.com/-/media/18bcded6784f4da092046a6571c44f00.pdf#page=1',
    kv: [['胶种', '单组分湿气固化 PUR 热熔胶'], ['固含量', '100%（供货状态）'], ['黏度', '26000 mPa·s（135 ℃，原表 275 ℉）'], ['开放时间', '60 s（典型值，条件未详列）']],
    solid: 100,
    limit: '仅按厂商声明带入供货固含。固化后的质量变化、收缩及膜密度须另行确认。'
  },
  40: {
    grade: 'Escorez 5300', source: 'ExxonMobil · Escorez 5300 产品数据表',
    url: 'https://www.exxonmobilchemical.com/en/chemicals/webapi/dps/v1/datasheets/150000000435/0/en#page=1',
    kv: [['软化点', '105 ℃（厂商法）'], ['熔体黏度', '1000 mPa·s（160 ℃，厂商法）'], ['玻璃化转变温度', '55 ℃'], ['数均分子量', '410 g/mol（厂商法）']],
    limit: '脂环族烃树脂典型值，仅代表 5300，不覆盖 1000 系列。'
  },
  41: {
    grade: 'YS Resin TO125', source: 'Yasuhara Chemical · 树脂目录',
    url: 'https://www.yschem.co.jp/english/products/resin/product_list/',
    kv: [['类型', '芳香族改性萜烯树脂'], ['软化点', '125 ± 5 ℃（日文目录，方法未列）'], ['色相', 'YI ≤40'], ['形态及包装', '珠状，20 kg 纸袋'], ['适用体系', 'EVA 热熔胶、合成橡胶胶黏剂']],
    limit: '适用体系来自 TO 系列介绍，软化点特指 TO125。目录未列酸值、密度或熔体黏度。YI 为黄度指数。'
  },
  42: {
    grade: 'Foral 85-E', source: 'Synthomer · Foral 85-E 技术资料',
    url: 'https://www.synthomer.com/Media/tds/FORAL%2085-E%20Ester%20of%20Hydrogenated%20Rosin.pdf#page=1',
    kv: [['软化点', '74 ℃（环球法，参照 ASTM E28）'], ['酸值', '7 mg KOH/g（参照 ASTM D465）'], ['色度', 'Gardner 3（甲苯中固含 50%，参照 ASTM D6166）'], ['熔体黏度', '340 mPa·s（140 ℃）'], ['树脂密度', '1.06 g/cm³（25 ℃）']],
    limit: '氢化松香酯的典型值，不可套用于歧化松香。25 ℃ 密度仅适用于树脂本体。'
  }
};
