// 厂商公开胺氢当量（g/eq）。示例仅代表指定牌号的供货态。
(() => {
  const source = 'Huntsman · Essential Building Blocks 选型手册第 4 页（B&M Chemie 载录）';
  const url = 'https://bm-chemie.com/?ind=1741163307183&wpdmdl=48140#page=4';
  window.AMINE_REFS = {
    eda:{rho:0.9,vis:2,
      grade:'Huntsman EDA（乙二胺）', source, url, ahew:{EDA:15},
      kv:[['胺氢当量','约 15 g/eq'],['密度','0.90 g/cm³（20 ℃）'],['黏度','2 mPa·s（20 ℃）']],
      limit:'原厂手册给出近似值，仅适用于该 EDA，不能代表其水溶液或改性胺。'
    },
    deta:{rho:0.95,vis:7,
      grade:'Huntsman DETA（二乙烯三胺）', source, url, ahew:{DETA:21},
      kv:[['胺氢当量','约 21 g/eq'],['密度','0.95 g/cm³（20 ℃）'],['黏度','7 mPa·s（20 ℃）']],
      limit:'采用原厂手册的近似值。其他纯度、稀释或加成产品的当量须另核。'
    },
    teta:{rho:0.98,vis:14,
      grade:'Huntsman TETA（三乙烯四胺）', source, url, ahew:{TETA:24},
      kv:[['胺氢当量','约 24 g/eq'],['密度','0.98 g/cm³（20 ℃）'],['黏度','14 mPa·s（20 ℃）']],
      limit:'仅对应手册所列工业级 TETA 典型值，不可按纯单体分子量替代商品的实测当量。'
    },
    mxda:{
      grade:'三菱瓦斯化学 MXDA（间苯二甲胺）', source:'MGC · MXDA 产品资料第 2 页',
      url:'https://www.mgc.co.jp/products/ac/pdf/mxda_l.pdf#page=2', ahew:{MXDA:34},
      kv:[['胺氢当量','34.0 g/eq'],['凝固点','14.1 ℃'],['黏度','6.8 mPa·s（25 ℃）']],
      limit:'适用于 MGC 的 MXDA 原料。改性 MXDA 产品与混合固化剂应按其各自当量。'
    },
    polyamide:{solid:100,
      grade:'Evonik ANCAMIDE® 351A（反应型聚酰胺）', source:'Evonik · ANCAMIDE 351A 技术数据表第 1 页',
      url:'https://products.evonik.com/assets/em/ea/Ancamide_351A_EMEA_TDS_EN_EN_TDS_PV_52041325_en_GB_EMEA.pdf#page=1', ahew:{POLYAMIDE:100},
      kv:[['胺氢当量','100 g/eq（Wt/{H}）'],['固含','100%（供货态）'],['胺值','370 ± 20 mg KOH/g'],['黏度','10,000–20,000 mPa·s（25 ℃，Brookfield RVTD，4 号转子）']],
      limit:'仅代表 351A 原液，不能作为全类聚酰胺的默认当量。胺值和胺氢当量不能直接互换。'
    }
  };
})();
