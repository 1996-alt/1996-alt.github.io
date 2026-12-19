// 各条记录仅对应所引产品或文献条件。未给出温度的参数不作温度外推。
window.SOLVENT_PHYSICAL = (() => {
  const source = {
    rho: ['LSU · Burdick & Jackson 密度表', 'https://macro.lsu.edu/HowTo/solvents/Density%20.htm'],
    vis: ['LSU · Burdick & Jackson 黏度表', 'https://macro.lsu.edu/howto/solvents/viscosity.htm'],
    st: ['LSU · Burdick & Jackson 表面张力表', 'https://macro.lsu.edu/HowTo/solvents/Surface%20Tension.htm'],
    eps: ['LSU · Burdick & Jackson 介电常数表', 'https://macro.lsu.edu/howto/solvents/Dielectric%20Constant%20.htm'],
    pma: ['Dow · DOWANOL™ PMA', 'https://www.dow.com/documents/110/110-00588-01-dowanol-pma.pdf'],
    east: ['Eastman · Solvent Selector Chart', 'https://www.eastman.com/content/dam/eastman/corporate/en/literature/c/coat17506.pdf#page=2'],
    alc: ['Industrial Solvents Handbook · 表 3', 'https://api.pageplace.de/preview/DT0400.9780203911334_A23567309/preview-9780203911334_A23567309.pdf#page=22'],
    wood: ['Elsevier · Wood Coatings 表 1', 'https://booksite.elsevier.com/samplechapters/9780444528407/04_Bulian_Ch_04.pdf#page=5'],
    xyl: ['Bax Chemicals · 混合二甲苯 SDS 第 9 节', 'https://scl-group.com/wp-content/uploads/2023/06/MIXED-XYLENE_GB-V.121.pdf#page=6'],
    xyld: ['Shell · Xylene S 技术资料', 'https://www.shell.com/content/dam/shell/assets/en/business-functions/product/chemical-product/documents/datasheet-aromaticsolventsxylenesolventafrica.pdf#page=1'],
    hsp: ['Concordia 大学 · Raisi 表 S3.2', 'https://spectrum.library.concordia.ca/id/eprint/993649/1/Raisi_PhD_S2024.pdf#page=162'],
    hipa: ['Wiley · Macromol. Mater. Eng. 表 1', 'https://doi.org/10.1002/mame.202200511'],
    kb2: ['Versatill SG65i · KB 对照表', 'https://www.electron.co.il/sites/default/files/2020-08/Versatill%20SG65i%20Israel.pdf#page=4'],
    epcy: ['北海道大学 · Matsuda', 'https://eprints.lib.hokudai.ac.jp/dspace/bitstream/2115/80055/1/Takahiro_MATSUDA.pdf#page=198'],
    eppm: ['ACS · Ind. Eng. Chem. Res. 表 6', 'https://pubs.acs.org/iecred/article/65/32/17402/5245320/Improved-Recovery-of-Propylene-Glycol-Monomethyl'],
    ipa: ['Shell · IPA S1111', 'https://www.shell.com/content/dam/shell/assets/en/business-functions/product/helix/documents/ipa-s1111-eu.pdf#page=1'],
    cyc2: ['UPC · Cyclohexanone 产品数据表', 'https://www.unionpetrochemical.com/wp-content/uploads/2022/01/UPC-PDS-Cyclohexanone_EN.pdf#page=1'],
    watev: ['California Air Resources Board · 涂料资料', 'https://ww2.arb.ca.gov/sites/default/files/barcu/regact/2013/cp2013/cp13isor.pdf#page=88'],
    hex: ['Airgas · n-Hexane SDS 第 9 节', 'https://www.airgas.com/msds/001060.pdf#page=6'],
    xkb: ['Solvent Recovery Handbook · 第 199 页', 'https://www.yumpu.com/en/document/view/34996199/solvent-recovery-han'],
  };
  const item = (value, condition, ref) => [value, condition, ...source[ref]];
  const at = (ref, value, t = 20) => item(value, t + ' ℃', ref);
  const rate = (v, ref = 'east', note = '') => item(v, '乙酸正丁酯 = 1' + note, ref);
  const total = (v, ref = 'east', note = '') =>
    item(v, (ref === 'hsp' ? 'Hildebrand' : 'Hansen') + ' 总参数，温度未注明' + note, ref);
  // 顺序为密度、动力黏度、表面张力、相对介电常数。温度逐项传入。
  const lsu = (rho, vis, st, eps, tv = 20, ts = 20, te = 20) => ({
    rho: at('rho', rho), vis: at('vis', vis, tv), st: at('st', st, ts), eps: at('eps', eps, te)
  });
  return {
    '108-88-3': {
      ...lsu(0.8669, 0.59, 28.53, 2.38, 20, 20, 25),
      ev: rate(2, 'wood'), hsp: total(18.2, 'hsp'), kb: item(105, '甲苯对照值', 'kb2')
    },
    '1330-20-7': {
      rho: at('xyl', 0.87), vis: at('xyl', 0.61),
      st: item(29, '20 ℃，Shell 牌号，Du Noüy 环法', 'xyld'),
      eps: at('xkb', 2.3), ev: rate(0.70, 'xyld', '，Shell 牌号，ASTM D3539'),
      hsp: total(18, 'hsp', '，二甲苯通用参考，异构体比例未注明'),
      kb: item(98, '混合异构体，随组成而变', 'xkb')
    },
    '141-78-6': {
      ...lsu(0.9006, 0.45, 23.75, 6.02, 20, 20, 25),
      ev: rate(4.1, 'east', '，聚氨酯级'), hsp: total(18.0, 'east', '，聚氨酯级')
    },
    '123-86-4': {
      ...lsu(0.8796, 0.74, 25.09, 5.01),
      ev: rate(1), hsp: total(17.4)
    },
    '78-93-3': {
      ...lsu(0.8049, 0.43, 24.0, 18.51, 20, 25),
      ev: rate(3.8), hsp: total(18.6)
    },
    '67-64-1': {
      ...lsu(0.7900, 0.36, 23.32, 20.7, 20, 20, 25),
      ev: rate(6.3), hsp: total(20.1)
    },
    '67-63-0': {
      ...lsu(0.7854, 2.4, 21.79, 19.92, 20, 15, 25),
      ev: rate(1.5, 'ipa', '，ASTM D3539'), hsp: total(23.6, 'hipa')
    },
    '64-17-5': {
      ...lsu(0.7892, 1.1, 22.32, 24.55, 25, 20, 25),
      ev: rate(1.6, 'alc'), hsp: total(26, 'hsp')
    },
    '67-56-1': {
      ...lsu(0.7913, 0.59, 22.55, 32.70, 20, 20, 25),
      ev: rate(2.1, 'alc'), hsp: total(29.6, 'hsp')
    },
    '110-54-3': {
      ...lsu(0.6594, 0.31, 17.91, 1.88, 20, 25, 25),
      ev: rate(6.82, 'hex'), hsp: total(14.9, 'hsp'), kb: item(27, '正己烷对照值', 'kb2')
    },
    '108-94-1': {
      rho: at('cyc2', 0.95), vis: at('cyc2', 2.2, 25), st: at('cyc2', 34),
      eps: at('epcy', 18.3), ev: rate(0.29, 'cyc2'), hsp: total(19.6, 'cyc2')
    },
    '108-65-6': {
      rho: at('pma', 0.967), vis: at('pma', 1.1, 25), st: at('pma', 26.9),
      eps: item(8.3, '25 ℃，0.1 MPa', 'eppm'), ev: rate(0.33, 'pma'),
      hsp: total(18.44, 'pma', '，由 16.1、6.1、6.6 三分量平方和开方')
    },
    '872-50-4': {
      rho: at('rho', 1.0304), vis: at('vis', 1.67, 25), st: at('east', 40.7, 25),
      eps: at('eps', 32.2, 25), ev: rate(0.04), hsp: total(22.9)
    },
    '7732-18-5': {
      ...lsu(0.9982, 1.0, 72.8, 80.1),
      ev: rate(0.30, 'watev', '，湿度未注明，仅作参考'), hsp: total(47.9, 'hsp')
    }
  };
})();
