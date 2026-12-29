/* V17.2.0 溶剂口径补齐。只改条件说明或补公开缺项，不改既有数值，不编造查不到的字段。 */
(() => {
  'use strict';
  const solvents = window.SOLVENTS;
  if (!solvents) return;
  const byCas = cas => solvents.find(s => s.cas === cas);
  const pub = cas => ['PubChem · CAS ' + cas, 'https://pubchem.ncbi.nlm.nih.gov/compound/' + cas];
  const nist = cas => ['NIST Chemistry WebBook', 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C' + cas.replace(/-/g, '') + '&Mask=2'];
  const ic = no => ['ILO / WHO · ICSC ' + no, 'https://www.inchem.org/documents/icsc/icsc/eics' + no + '.htm'];
  const niosh = id => ['CDC / NIOSH · Pocket Guide', 'https://www.cdc.gov/niosh/npg/npgd' + id + '.html'];
  const east = ['Eastman · Solvent Selector Chart', 'https://www.eastman.com/content/dam/eastman/corporate/en/literature/c/coat17506.pdf'];
  function setCond(cas, key, cond) {
    const s = byCas(cas);
    if (s?.props?.[key]) s.props[key][1] = cond;
  }
  function addProp(cas, key, tuple) {
    const s = byCas(cas);
    if (!s || s.props[key]) return;
    s.props[key] = tuple;
  }
  function refresh(s) {
    const val = k => Number.isFinite(s.props[k]?.[0]) ? s.props[k][0] : null;
    s.rho = val('rho');
    s.lhv = val('lhv');
    if (s.props.rho) {
      s.properties = '密度 ' + s.rho + ' g/cm³（' + s.props.rho[1] + '），' +
        (typeof s.props.bp?.[0] === 'string' ? '馏出温度 ' : '沸点 ') + (s.props.bp?.[0] ?? '') + ' ℃' +
        (s.rer != null ? '，相对挥发速率 ' + s.rer : '') + '。';
    }
  }
  function lhvFromNist(cas, combAbs, waterMol) {
    const s = byCas(cas);
    if (!s || s.props.lhv || !(s.mw > 0)) return;
    const value = Math.round((combAbs - 44.004 * waterMol) * 1000 / s.mw);
    s.props.lhv = [value, '估算，标准液相燃烧焓绝对值 ' + combAbs + ' kJ/mol，扣除 ' + waterMol + ' × 44.004 kJ/mol 水汽化热', ...nist(cas)];
  }

  // 密度温度：保留原数值，只补公开文献测试温度。
  setCond('616-38-6', 'rho', '相对密度，ICSC 未单列温度；CRC 1.0636 g/cm³（25 ℃）');
  setCond('105-58-8', 'rho', '20 ℃，相对密度；ICSC 0.98，CRC 0.9752（20 ℃）');
  setCond('78-59-1', 'rho', '20 ℃，相对密度；ICSC 0.92，CRC 0.9255（20 ℃）');
  setCond('123-91-1', 'rho', '20 ℃，相对密度；ICSC 1.03，CRC 1.0337 g/cm³（20 ℃）');
  setCond('108-87-2', 'rho', '20 ℃，比重；NIOSH 0.77，PubChem 列 0.77（20 ℃）');
  setCond('110-82-7', 'rho', '20 ℃，相对密度；ICSC 0.8，USCG 0.779（68 ℉）');
  setCond('109-66-0', 'rho', '20 ℃，相对密度；ICSC 0.63，CRC 0.6262 g/cm³（20 ℃）');
  setCond('108-21-4', 'rho', '20 ℃，相对密度；ICSC 0.88，USCG 0.874（68 ℉）');
  setCond('105-46-4', 'rho', '比重，NIOSH 未单列温度；CRC 0.8748 g/cm³（20 ℃）');
  setCond('107-31-3', 'rho', '20 ℃，相对密度；ICSC 0.97，USCG 0.977（68 ℉）');
  setCond('67-68-5', 'rho', '20 ℃，相对密度；ICSC 1.1，Merck Index 1.100（20 ℃/4 ℃）');
  setCond('127-19-5', 'rho', '20 ℃，相对密度；ICSC 0.94，USCG 0.943（68 ℉）');
  setCond('100-51-6', 'rho', '相对密度，ICSC 未单列温度；CRC 1.0419 g/cm³（24 ℃）');
  setCond('108-90-7', 'rho', '20 ℃，相对密度；ICSC 1.11，USCG 1.11（68 ℉）');
  setCond('98-08-8', 'rho', '密度，SDS 未单列温度；Merck Index 1.1886（20 ℃）');

  // 闪点方法：只写可核实来源，无法确认则保留杯型未注明。
  setCond('108-32-7', 'fp', 'Pensky-Martens 闭杯，Eastman 表 275 ℉，脚注 p');
  setCond('97-64-3', 'fp', 'Setaflash，Eastman 表 136 ℉，脚注 i');
  setCond('108-87-2', 'fp', '闭杯，原表 25 ℉；PubChem 列 Closed cup');
  setCond('105-46-4', 'fp', '闭杯，原表 62 ℉；PubChem 列 closed cup');
  setCond('107-31-3', 'fp', '闭杯，ICSC −19 ℃；PubChem 列 Closed Cup');
  setCond('98-08-8', 'fp', '杯型未注明，Thermo Fisher SDS 写 Method - No information available；PubChem 另列 12 ℃ CLOSED CUP');

  // 蒸气压，单位与材料库一致为 kPa。
  addProp('78-59-1', 'vp', [0.04, '20 ℃，原值 40 Pa', ...ic('0169')]);
  addProp('108-87-2', 'vp', [5.73, '25 ℃', ...pub('108-87-2')]);
  addProp('109-66-0', 'vp', [53.3, '18.5 ℃', ...ic('0534')]);
  addProp('96-47-9', 'vp', [12.97, '25 ℃，原值 97.3 mmHg', ...pub('96-47-9')]);
  addProp('112-07-2', 'vp', [0.031, '20 ℃，原值 31 Pa', ...pub('112-07-2')]);
  addProp('108-21-4', 'vp', [5.3, '17 ℃', ...pub('108-21-4')]);
  addProp('105-46-4', 'vp', [1.33, '20 ℃', ...pub('105-46-4')]);
  addProp('67-68-5', 'vp', [0.0594, '20 ℃，原值 59.4 Pa', ...pub('67-68-5')]);
  addProp('100-51-6', 'vp', [0.0132, '20 ℃，原值 13.2 Pa', ...pub('100-51-6')]);
  addProp('98-08-8', 'vp', [5.177, '25 ℃，原值 38.83 mmHg', ...pub('98-08-8')]);
  addProp('355-42-0', 'vp', [29.06, '25 ℃，原值 218 mmHg', ...pub('355-42-0')]);
  addProp('108-32-7', 'vp', [0.004, '20 ℃，原值 0.03 Torr', ...east]);
  addProp('97-64-3', 'vp', [0.213, '20 ℃，原值 1.60 Torr', ...east]);

  // 动力黏度，单位 mPa·s。仅收录公开动力黏度，运动黏度不擅自换算。
  addProp('616-38-6', 'vis', [0.664, '20 ℃', ...pub('616-38-6')]);
  addProp('108-32-7', 'vis', [1.92, '43.3 ℃，Eastman 表 1.92/43.3', ...east]);
  addProp('78-59-1', 'vis', [2.62, '20 ℃', ...pub('78-59-1')]);
  addProp('110-82-7', 'vis', [0.977, '20 ℃', ...pub('110-82-7')]);
  addProp('109-66-0', 'vis', [0.2224, '25 ℃', ...pub('109-66-0')]);
  addProp('108-21-4', 'vis', [0.49, '25 ℃', ...pub('108-21-4')]);
  addProp('107-31-3', 'vis', [0.325, '25 ℃', ...pub('107-31-3')]);
  addProp('67-68-5', 'vis', [2.47, '20 ℃', ...pub('67-68-5')]);
  addProp('127-19-5', 'vis', [0.92, '25 ℃', ...pub('127-19-5')]);
  addProp('100-51-6', 'vis', [5.474, '25 ℃', ...pub('100-51-6')]);
  addProp('108-90-7', 'vis', [0.806, '20 ℃', ...pub('108-90-7')]);
  addProp('96-48-0', 'vis', [1.75, '25 ℃', ...pub('96-48-0')]);
  addProp('355-42-0', 'vis', [0.979, '0 ℃，原值 9.79 mP', ...pub('355-42-0')]);
  addProp('97-64-3', 'vis', [2.8, '20 ℃，Eastman 表 2.8/20', ...east]);
  addProp('106-36-5', 'vis', [0.7, '20 ℃，Eastman 表 0.7/20', ...east]);
  addProp('105-58-8', 'vis', [0.837, '20 ℃', 'GESTIS · Diethyl carbonate', 'https://gestis.dguv.de/data?lang=en&name=023150']);
  addProp('6881-94-3', 'vp', [0.0067, '20 ℃，原值 0.05 mmHg', 'Eastman · DP Solvent 技术数据表', 'https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000249']);
  addProp('2687-91-4', 'vp', [0.024, '20 ℃，原表 0.18 torr', ...east]);

  // 低位热值：仅对 NIST 给出液相标准燃烧焓、且可用本站既有水汽化扣除法换算的 C/H/O（含 N）溶剂。
  lhvFromNist('105-58-8', 2715.17, 5);
  lhvFromNist('78-59-1', 5265.1, 7);
  lhvFromNist('123-91-1', 2362.23, 4);
  lhvFromNist('108-87-2', 4565.29, 7);
  lhvFromNist('110-82-7', 3930, 6);
  lhvFromNist('109-66-0', 3509.0, 6);
  lhvFromNist('108-21-4', 2869.8, 5);
  lhvFromNist('107-31-3', 972.61, 2);
  lhvFromNist('127-19-5', 2582.0, 4.5);
  lhvFromNist('100-51-6', 3743.0, 4);
  lhvFromNist('96-48-0', 2010.6, 3);
  lhvFromNist('108-32-7', 1818, 3);

  for (const s of solvents) refresh(s);
})();
