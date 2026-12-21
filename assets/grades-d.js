// 按公开牌号卡顺序，从 1 开始。每组仅列一个有原厂资料的具体牌号。
// 质量固含与活性物含量分列。相对密度、堆积密度和范围值不自动代入。
window.GRADE_D = {
  43: {
    grade:'BYK-024', source:'BYK · BYK-024 新西兰版 SDS 第 9 节',
    url:'https://www.byk.com/de/service/regulatory-affairs/ghs-sdb?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=75399#page=4',
    kv:[['密度','1.0050 g/cm³（20 ℃，振荡 U 形管）'],['pH','7（1% 浓度，20 ℃）'],['闪点','>160 ℃（Pensky-Martens）']],
    rho:1.005, limit:'仅适用 BYK-024。pH 对应稀释试样，BYK-028 另查。'
  },
  44: {
    grade:'BYK-346', source:'BYK · BYK-346 技术数据表',
    url:'https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3791#page=1',
    kv:[['密度','1.00 g/cm³（20 ℃）'],['活性物','52%'],['不挥发分','45%（150 ℃，10 分钟）'],['溶剂','二丙二醇甲醚 48%']],
    rho:1, limit:'仅适用 BYK-346。低分子量聚醚在该试验中部分挥发，活性物和不挥发分需分开使用。'
  },
  45: {
    grade:'TEGO® Foamex 810', source:'Evonik · Foamex 810 技术数据表',
    url:'https://products.evonik.com/assets/or/ld/Foamex_810_TDS_EN_EN_TDS_PV_52003528_en_GB_WORLD.pdf#page=1',
    kv:[['活性物','100%'],['外观','透明至浑浊液体'],['组成','聚醚硅氧烷共聚物，含气相二氧化硅'],['供货形式','无溶剂型']],
    limit:'对应水性消泡剂 Foamex 810，不能代表 Wet 系列。活性物比例不能直接作质量固含。'
  },
  46: {
    grade:'ACRYSOL™ RM-8W', source:'Dow · RM-8W 流变改性剂产品页',
    url:'https://www.dow.com/en-us/pdp.acrysol-rm-8w-rheology-modifier.135444z.html',
    kv:[['固含','17.5%（供货态典型值）'],['pH','4–8'],['类型','非离子 HEUR'],['适用范围','水性体系，低至中剪切']],
    solid:17.5, limit:'仅适用 RM-8W，其他 RM 和 ASE 牌号的固含与流变作用不同。'
  },
  47: {
    grade:'PZ-28', source:'PolyAziridine · PZ-28 产品规格',
    url:'https://polyaziridine.com/products/pz-28/',
    kv:[['氮丙啶基含量','5.4–6.5 meq/g'],['官能度','2.8'],['密度','1.05–1.09 g/cm³（25 ℃）'],['黏度','100–300 mPa·s（25 ℃）'],['外观','浅琥珀色透明液体'],['EINECS','264-763-3']],
    limit:'PolyAziridine 产品页上限为 6.5，旧技术表为 6.6 meq/g。换算用产品页区间，实际以批次为准。未列固含，不能按纯品处理。'
  },
  48: {
    grade:'Eastman™ 515-2（40% 甲苯溶液）', source:'Eastman · Chlorinated Polyolefin 515-2 技术数据表',
    url:'https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?pn=&product=71000093',
    kv:[['固含','40%（甲苯溶液）'],['相对密度','0.96（25 ℃/25 ℃）'],['闪点','5 ℃（Tag 闭杯）'],['Gardner 色号','6']],
    solid:40, limit:'仅适用甲苯型 515-2。芳烃溶剂型 Advantis 515-2 40A 另列，不能共用相对密度。'
  },
  49: {
    grade:'VICRON® 10-20（美国西海岸）', source:'Minerals Technologies · VICRON West Coast 技术数据表',
    url:'https://www.mineralstech.com/docs/default-source/specialty-minerals-documents/technical-data-sheets/vicron_-_west_coast_2026pdf.pdf#page=1',
    kv:[['碳酸钙含量','98%'],['比表面积','4.3 m²/g'],['吸油量','19 g/100 g'],['水分','0.3%（110 ℃ 失重）']],
    limit:'仅适用美国 Lucerne Valley 产的重质研磨碳酸钙 10-20，不能代表轻质沉淀碳酸钙。'
  },
  50: {
    grade:'Jetfine® 1', source:'Imerys · Jetfine 1 涂料用滑石粉产品页',
    url:'https://www.imerys.com/product-ranges/jetfine-1',
    kv:[['中位粒径','1 μm'],['截断粒径','5 μm（top-cut）'],['形貌','片状']],
    limit:'仅适用该超细牌号。截断粒径不代表片径比，不能据此推算阻隔性能。'
  },
  51: {
    grade:'AEROSIL® 200', source:'Evonik · AEROSIL 200 技术数据表',
    url:'https://products.evonik.com/assets/or/ld/AEROSIL_200_TDS_EN_EN_TDS_PV_52043839_en_GB_WORLD.pdf#page=1',
    kv:[['BET 比表面积','175–225 m²/g'],['二氧化硅含量','>99.8%'],['干燥失重','<1.5%'],['振实密度','约 50 g/L']],
    limit:'仅适用亲水型 AEROSIL 200。振实密度不能用作颗粒真密度，其他厂商牌号另查。'
  },
  52: {
    grade:'BILLIONS™ R-996', source:'龙佰集团 · R-996 技术数据表',
    url:'https://www.lomonbillions.global/wp-content/uploads/2017/03/TDS-R-996-EN.pdf#page=1',
    kv:[['二氧化钛含量','95%（XRF）'],['包装时水分','≤0.5%（ISO 787-2）'],['吸油量','18 g/100 g（ISO 787-5）'],['振实密度','1.2 g/cm³（ISO 787-11）']],
    limit:'对应硫酸法金红石 R-996，不能代表 Ti-Pure R-902。振实密度不能代替颜料真密度。'
  },
  53: {
    grade:'SpaceRite® S-3', source:'Huber · SpaceRite S-3 技术数据表第 2 页',
    url:'https://www.huberadvancedmaterials.com/storages/datasheets/SpaceRite%20S-3%20Alumina%20Trihydrate%20Technical%20Data%20Sheet.pdf#page=2',
    kv:[['氢氧化铝含量','99.5%（差量法）'],['中位粒径','d50 1 μm（Sedigraph 5100）'],['材料密度','2.42 g/cm³（温度未列）'],['吸油量','31 g/100 g']],
    limit:'仅适用于氢氧化铝 S-3，不能代表氢氧化镁。材料密度仅供参考，松装和压实密度另列。'
  }
};
