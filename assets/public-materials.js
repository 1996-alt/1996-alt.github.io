// 公开厂商技术资料中的典型物性。商品级混合物不指定单一 CAS 号。
window.PUBLIC_MATERIALS = [
  {
    "kind": "溶剂",
    "name": "丙二醇甲醚",
    "alias": "PM / PGME / Propylene glycol monomethyl ether",
    "cas": "107-98-2",
    "properties": "初馏点 121 ℃（760 mmHg），20 ℃ 黏度 1.9 mPa·s，与水完全混溶。",
    "use": "用于涂料和印刷油墨，可溶解多种丙烯酸、环氧及醇酸树脂。",
    "limit": "这里是醇醚 PM，不能套用醋酸酯 PMA 的物性。",
    "source": "Eastman · PM Solvent 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000239"
  },
  {
    "kind": "溶剂",
    "name": "二丙二醇甲醚",
    "alias": "DPM / 一缩二丙二醇单甲醚 / Dipropylene glycol monomethyl ether",
    "cas": "34590-94-8",
    "properties": "沸点 187 ℃（760 mmHg），20 ℃ 密度 0.954 kg/L，黏度 3.9 mPa·s。",
    "use": "用于印刷油墨及涂料，适合需要亲水性共溶剂的体系。",
    "limit": "20 ℃ 与水完全混溶，相对挥发速率仅 0.03（乙酸正丁酯为 1），快干场景需核实干燥表现。",
    "source": "Monument Chemical · Poly-Solv DPM 技术数据表",
    "url": "https://monumentchemical.com/uploads/files/TDS/poly-solv-dpm-tds.pdf?v=1770994334164"
  },
  {
    "kind": "溶剂",
    "name": "丙二醇正丁醚",
    "alias": "PnB / 丙二醇单丁醚 / Propylene glycol n-butyl ether",
    "cas": "5131-66-8",
    "properties": "沸点 171 ℃（760 mmHg），20 ℃ 密度 0.879 kg/L，相对挥发速率 0.09（乙酸正丁酯为 1）。",
    "use": "可作为印刷油墨、工业涂料的溶剂。",
    "limit": "20 ℃ 在水中的溶解度为 5.5%（质量分数），水性体系需关注相容性。",
    "source": "Monument Chemical · Poly-Solv PnB 技术数据表",
    "url": "https://monumentchemical.com/uploads/files/TDS/PnB%20-%20TDS.pdf?v=1710111108868"
  },
  {
    "kind": "溶剂",
    "name": "二丙二醇正丁醚",
    "alias": "DPnB / 二丙二醇单丁醚 / Dipropylene glycol n-butyl ether",
    "cas": "29911-28-2",
    "properties": "沸点 230 ℃（760 mmHg），25 ℃ 黏度 4.9 mPa·s，相对挥发速率 0.006（乙酸正丁酯为 1）。",
    "use": "用于涂料和印刷油墨，适合需要慢挥发溶剂的场景。",
    "limit": "20 ℃ 在水中的溶解度为 4.5%（质量分数），水性体系需同时考虑相容性和干燥时间。",
    "source": "Monument Chemical · Poly-Solv DPnB 技术数据表",
    "url": "https://monumentchemical.com/uploads/files/TDS/poly-solv-dpnb-tds.pdf?v=1769803131761"
  },
  {
    "kind": "溶剂",
    "name": "乙二醇单丁醚",
    "alias": "EB / EGBE / 2-丁氧基乙醇 / Ethylene glycol monobutyl ether",
    "cas": "111-76-2",
    "properties": "初馏点 169 ℃、干点 172.5 ℃（760 mmHg），相对挥发速率 0.09（乙酸正丁酯为 1）。",
    "use": "可用于醇酸、环氧树脂涂料及水性乳胶漆，帮助流平和成膜。",
    "limit": "与水完全混溶。用于要求快速表干的体系时，应考虑其延缓挥发的作用。",
    "source": "Eastman · EB Solvent 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000130"
  },
  {
    "kind": "溶剂",
    "name": "二乙二醇单丁醚",
    "alias": "DB / DEGBE / 二甘醇单丁醚 / Diethylene glycol monobutyl ether",
    "cas": "112-34-5",
    "properties": "初馏点 230 ℃、干点 235 ℃（760 mmHg），相对挥发速率 0.003（乙酸正丁酯为 1）。",
    "use": "用于烘烤型涂料的流平、乳胶漆成膜及控制印刷油墨干燥速度。",
    "limit": "会延长油墨干燥时间。用于溶剂敏感塑料时，需核实实际基材的耐受性。",
    "source": "Eastman · DB Solvent 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000140"
  },
  {
    "kind": "溶剂",
    "name": "乙二醇单丙醚",
    "alias": "EP / 乙二醇正丙醚 / Ethylene glycol monopropyl ether",
    "cas": "2807-30-9",
    "properties": "初馏点 149.5 ℃、干点 153 ℃（760 mmHg），25 ℃ 黏度 2.4 mPa·s。",
    "use": "适用于水性树脂体系的黏度调节，可用于对气味有要求的涂料。",
    "limit": "20 ℃ 与水完全混溶，相对挥发速率 0.2（乙酸正丁酯为 1）。所列黏度只对应溶剂本身。",
    "source": "Eastman · EP Solvent 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000251"
  },
  {
    "kind": "溶剂",
    "name": "二乙二醇单丙醚",
    "alias": "DP / 二甘醇单丙醚 / Diethylene glycol monopropyl ether",
    "cas": "6881-94-3",
    "properties": "初馏点 210 ℃、干点 220 ℃（760 mmHg），25 ℃ 黏度 4.1 mPa·s。",
    "use": "用于水性及溶剂型涂料，可帮助丙烯酸共聚物、环氧等树脂体系保持均匀。",
    "limit": "20 ℃ 与水完全混溶，相对挥发速率 0.01（乙酸正丁酯为 1）。选用时需考虑慢干影响。",
    "source": "Eastman · DP Solvent 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000249"
  },
  {
    "kind": "溶剂",
    "name": "丙酸正丙酯",
    "alias": "n-Propyl propionate / Propyl propanoate",
    "cas": "106-36-5",
    "properties": "沸程 118.8–124 ℃（760 mmHg），相对挥发速率 1.2（乙酸正丁酯为 1）。",
    "use": "用于高固含热固型涂料的树脂降黏，也可用于印刷油墨。",
    "limit": "物性对应厂商聚氨酯级产品，数据表未给出水中溶解度，水性应用需另查相容性。",
    "source": "Eastman · n-Propyl Propionate 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71065273"
  },
  {
    "kind": "溶剂",
    "name": "丙酸正丁酯",
    "alias": "n-Butyl propionate / Butyl propanoate",
    "cas": "590-01-2",
    "properties": "沸程 145–149 ℃（760 mmHg），相对挥发速率 0.5（乙酸正丁酯为 1）。",
    "use": "用于高固含丙烯酸树脂体系，或为清漆、常温固化磁漆提供流平时间。",
    "limit": "20 ℃ 在水中的溶解度为 0.4%（质量分数），与水的混溶性有限。",
    "source": "Eastman · n-Butyl Propionate 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71016865"
  },
  {
    "kind": "助剂",
    "name": "醇酯十二成膜助剂",
    "alias": "Texanol / 十二碳醇酯 / 2,2,4-三甲基-1,3-戊二醇单异丁酸酯 / Ester alcohol",
    "cas": "25265-77-4",
    "properties": "沸点 254 ℃（760 mmHg）。20 ℃ 密度 0.95 g/cm³，黏度 13.5 mPa·s。在水中的溶解度为 0.1%，水在本品中的溶解度为 3.0%（均为 20 ℃）。",
    "use": "帮助乳胶漆低温成膜，也可在卷材涂料中延缓挥发。",
    "limit": "与缔合型增稠剂并用可能增强增稠效果。厂商简介和物性表中 20 ℃ 蒸气压不同，暂不带入计算。",
    "source": "Eastman · Texanol Ester Alcohol 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148",
    "props": {
      "lel": [0.6, "公开汇编，温度未列，使用前核对供货 SDS", "South Coast AQMD · 2012 AQMP 环境报告表 4.4-2", "https://www.aqmd.gov/docs/default-source/clean-air-plans/air-quality-management-plans/2012-air-quality-management-plan/final-2012-aqmp-%28february-2013%29/final-ceqa-eir/2012-program-environmental-impact-report-ch-4-4.pdf#page=12"],
      "mw": [216.3, "摩尔质量", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "rho": [0.95, "20 ℃，质量/体积", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "vis": [13.5, "20 ℃", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "st": [28.9, "20 ℃", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "bp": [254, "760 mmHg", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "fp": [120, "Cleveland 开杯", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "ev": [0.002, "乙酸正丁酯 = 1", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "mp": [-50, "凝固点", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"],
      "hsp": [19, "Hansen 总参数", "Eastman · Texanol Ester Alcohol 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000148"]
    }
  },
  {
    "kind": "助剂",
    "name": "非氯型附着力促进剂 550-1",
    "alias": "AP 550-1 / Adhesion Promoter 550-1 / 二甲苯型",
    "cas": "",
    "properties": "二甲苯溶液，供货固体质量分数 25%，沸程 137–144 ℃（厂商未列压力），闭杯闪点 27 ℃。",
    "use": "用于聚丙烯（PP）和热塑性聚烯烃（TPO）基材，改善聚氨酯等涂层的附着。",
    "limit": "低温储存可能发生凝胶化。此处仅列二甲苯型，其他溶剂型需对应各自牌号。",
    "source": "Eastman · Adhesion Promoter 550-1 (25% in Xylene) 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045602",
    "props": {
      "solid": [25, "供货态，二甲苯型质量固含", "Eastman · Adhesion Promoter 550-1 (25% in Xylene) 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045602"],
      "bp": ["137–144", "沸程，压力未列", "Eastman · Adhesion Promoter 550-1 (25% in Xylene) 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045602"],
      "fp": [27, "Pensky-Martens 闭杯", "Eastman · Adhesion Promoter 550-1 (25% in Xylene) 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045602"]
    }
  },
  {
    "kind": "助剂",
    "name": "氯化聚烯烃附着力促进剂 515-2 40A",
    "alias": "Advantis 515-2 40A / CPO / Adhesion Promoter",
    "cas": "",
    "properties": "Aromatic 100 芳烃溶液，标称固含 40%，25 ℃/25 ℃ 溶液相对密度 0.944，Tag 闭杯闪点 41 ℃，Gardner 色号 7。",
    "use": "用于聚丙烯基材的印刷油墨、工业涂料和防护涂料，帮助透明涂膜附着。",
    "limit": "低温储存可能发生凝胶化。溶液相对密度与固体树脂相对密度（25 ℃/25 ℃ 为 1.04–1.09）均不能直接作质量密度。",
    "source": "Eastman · Advantis 515-2 40A 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71125916",
    "props": {
      "solid": [40, "供货态，Aromatic 100 型标称固含", "Eastman · Advantis 515-2 40A 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71125916"],
      "fp": [41, "Tag 闭杯", "Eastman · Advantis 515-2 40A 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71125916"]
    }
  },
  {
    "kind": "树脂",
    "name": "氯化聚烯烃树脂 730-1",
    "alias": "CP 730-1 / CPO / Chlorinated Polyolefin 730-1",
    "cas": "",
    "properties": "100% 固体颗粒，软化点高于 100 ℃，氯含量 20.5%–23.5%。原厂注明未单列条件的测试环境为 23 ℃、相对湿度 50%。",
    "use": "作为附着力底涂的树脂组分，帮助色漆和面漆附着在 PP、TPO 塑料上。",
    "limit": "几乎不溶于水。此处为固体级数据，不能沿用到同牌号的溶液级产品。",
    "source": "Eastman · Chlorinated Polyolefin 730-1 (100% Solids) 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045705",
    "props": {
      "solid": [100, "原厂标称 100% 固体级颗粒", "Eastman · Chlorinated Polyolefin 730-1 (100% Solids) 技术数据表", "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71045705"]
    }
  },
  {
    "kind": "溶剂",
    "name": "二丙二醇甲醚醋酸酯",
    "alias": "DPMA / Dipropylene glycol methyl ether acetate",
    "cas": "88917-22-0",
    "properties": "25 ℃ 液体密度 0.974 g/cm³，760 mmHg 沸点 209 ℃，相对挥发速率 0.015（乙酸正丁酯为 1）。",
    "use": "用于涂料、油墨和胶黏剂中的溶剂或助成膜组分。",
    "limit": "挥发较慢。不能按 PMA 的干燥条件估算残留。",
    "source": "Dow · DOWANOL™ DPMA 产品数据",
    "url": "https://www.dow.com/en-us/pdp.dowanol-dpma-glycol-ether-acetate.9966z.html"
  },
  {
    "kind": "溶剂",
    "name": "丙二醇苯醚",
    "alias": "PPh / Propylene glycol phenyl ether",
    "cas": "770-35-4",
    "properties": "25 ℃ 液体密度 1.059 g/cm³，760 mmHg 沸点 243 ℃，相对挥发速率 0.002（乙酸正丁酯为 1）。",
    "use": "工业涂层可评估其溶剂和助成膜作用。",
    "limit": "低挥发速率，需核实与实际树脂的相容性和涂膜残留。",
    "source": "Dow · DOWANOL™ PPh 产品数据",
    "url": "https://www.dow.com/en-us/pdp.dowanol-pph-glycol-ether.109673z.html"
  },
  {
    "kind": "溶剂",
    "name": "3-乙氧基丙酸乙酯",
    "alias": "EEP / Ethyl 3-ethoxypropionate",
    "cas": "763-69-9",
    "properties": "760 mmHg 初馏点 165 ℃、干点 172 ℃。相对挥发速率 0.12（乙酸正丁酯为 1）。",
    "use": "醚酯溶剂，可用于工业涂料的溶解与流平评估。",
    "limit": "馏程两端分别为初馏点和干点，不能当作单一纯物质沸点。",
    "source": "Eastman · EEP 技术数据表",
    "url": "https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681"
  },
  {
    "kind": "助剂",
    "name": "水性润湿分散剂 DISPERBYK-190",
    "alias": "BYK 190 / Wetting and dispersing additive",
    "cas": "",
    "properties": "聚醚改性苯乙烯马来酸酐共聚物水溶液，20 ℃ 密度 1.06 g/cm³，不挥发分 40%，酸值 10 mg KOH/g，胺值 1 mg KOH/g。",
    "use": "用于水性涂料、印刷油墨和胶黏剂的颜料分散，也可用于无树脂色浆。",
    "limit": "厂商标注 VOC 低于 1500 ppm。水是载体，不挥发分未列测定条件，不自动换作质量固含。",
    "source": "BYK · DISPERBYK-190 技术数据表",
    "url": "https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=432#page=1",
    "props": {
      "rho": [1.06, "20 ℃，供货液", "BYK · DISPERBYK-190 技术数据表", "https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=432#page=1"]
    }
  }
];
