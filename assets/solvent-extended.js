// 公开产品表中的典型值。各字段依次为数值、条件、资料名、网址。
// 密度优先取质量/体积（kg/L 与 g/cm³ 数值相同），不用相对密度替代。
// 沸程、初馏点、上限以字符串保留，不作为单值传给计算器。
(() => {
  const eastman = (id, title) => ['Eastman · ' + title + ' 技术数据表', 'https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=' + id];
  const monument = (title, path) => ['Monument Chemical · Poly-Solv ' + title + ' 技术数据表', 'https://monumentchemical.com/uploads/files/TDS/' + path];
  const dow = (title, path) => ['Dow · DOWANOL™ ' + title + ' 产品页', 'https://www.dow.com/en-us/pdp.dowanol-' + path + '.html'];
  const niosh = id => ['CDC/NIOSH · Pocket Guide ' + id, 'https://www.cdc.gov/niosh/npg/npgd' + id + '.html'];
  const field = (value, condition, src) => [value, condition, ...src];
  const sources = {
    '107-98-2': eastman(71000239, 'PM'),
    '34590-94-8': monument('DPM', 'poly-solv-dpm-tds.pdf?v=1770994334164'),
    '5131-66-8': monument('PnB', 'PnB%20-%20TDS.pdf?v=1710111108868'),
    '29911-28-2': monument('DPnB', 'poly-solv-dpnb-tds.pdf?v=1769803131761'),
    '111-76-2': eastman(71000130, 'EB'),
    '112-34-5': eastman(71000140, 'DB'),
    '2807-30-9': eastman(71000251, 'EP'),
    '6881-94-3': eastman(71000249, 'DP'),
    '106-36-5': eastman(71065273, 'n-Propyl Propionate'),
    '590-01-2': eastman(71016865, 'n-Butyl Propionate'),
    '88917-22-0': dow('DPMA', 'dpma-glycol-ether-acetate.9966z'),
    '770-35-4': dow('PPh', 'pph-glycol-ether.109673z'),
    '763-69-9': eastman(71066681, 'EEP'),
    '109-60-4': eastman(71001052, 'Propyl Acetate'),
    '71-36-3': eastman(71000115, 'n-Butanol'),
    '78-83-1': eastman(71000131, 'Isobutanol'),
    '71-23-8': eastman(71000121, 'n-Propanol'),
    '108-10-1': eastman(71001084, 'Methyl Isobutyl Ketone'),
    '110-19-0': eastman(71000132, 'Isobutyl Acetate')
  };
  const rows = {};
  function add(cas, {mw, rho, rt = 20, ev, bp, dist, fp, cup = 'Tag 闭杯', lel, vis, st, mp, hsp, vp}) {
    const src = sources[cas];
    const f = (v, c) => field(v, c, src);
    const temp = ([v, t]) => f(v, t + ' ℃');
    const data = rows[cas] = {
      mw: f(mw, '摩尔质量'),
      rho: f(rho, rt + ' ℃'),
      ev: f(ev, '乙酸正丁酯 = 1'),
      bp: f(bp, '760 mmHg，' + (dist || (typeof bp === 'string' ? '沸程' : '沸点'))),
      fp: f(fp, cup)
    };
    if (lel) data.lel = field(lel[0], lel[1], lel[2] || src);
    if (vis) data.vis = temp(vis);
    if (st) data.st = temp(st);
    if (mp != null) data.mp = f(mp, '凝固点');
    if (hsp) data.hsp = f(hsp, 'Hansen 总参数');
    if (vp) data.vp = f(Number((vp[0] * 101.325 / 760).toPrecision(4)), vp[1] + ' ℃，原值 ' + vp[0] + ' mmHg');
  }
  const range = '初馏点至干点';
  const closed = '闭杯';
  const seta = 'Setaflash 闭杯';
  const air = '空气中，未注明试验温度';
  add('107-98-2', {mw:90.1, rho:0.92, ev:0.7, bp:'121', dist:'仅初馏点', fp:33,
    lel:[1.6,'NIOSH 计算值',niosh('0536')], vis:[1.9,20], st:[28.3,25], mp:-95, hsp:20.4, vp:[8,20]});
  add('34590-94-8', {mw:148.2, rho:0.954, ev:0.03, bp:187, fp:78, cup:closed, lel:[1.1,air],
    vis:[3.9,20], mp:-83, vp:[0.36,25]});
  add('5131-66-8', {mw:132.2, rho:0.879, ev:0.09, bp:171, fp:68.9, cup:closed, lel:[1.1,air],
    vis:[3.9,25], st:[27,25], mp:-85, vp:[1.1,25]});
  add('29911-28-2', {mw:190.3, rho:0.91, ev:0.006, bp:230, fp:100, cup:closed, lel:[0.6,air],
    vis:[4.9,25], st:[28.4,25], mp:'<−75'});
  rows['29911-28-2'].vp = field('<0.00534', '20 ℃，原值 <0.04 mmHg', sources['29911-28-2']);
  add('111-76-2', {mw:118.17, rho:0.90, ev:0.09, bp:'169–172.5', dist:range, fp:62, lel:[1.1,'93 ℃'],
    vis:[3.3,20], st:[26.6,20], mp:-75, hsp:20.8, vp:[0.6,20]});
  add('112-34-5', {mw:162.23, rho:0.96, ev:0.003, bp:'230–235', dist:range, fp:111, cup:'Cleveland 开杯', lel:[0.85,'135 ℃'],
    vis:[4.7,25], st:[30,20], mp:-76, hsp:20.5, vp:[0.02,20]});
  add('2807-30-9', {mw:104.15, rho:0.91, ev:0.2, bp:'149.5–153', dist:range, fp:49, lel:[1.26,'69 ℃'],
    vis:[2.4,25], st:[27.9,25], hsp:22.7, vp:[1.3,20]});
  add('6881-94-3', {mw:148.2, rho:0.97, ev:0.01, bp:'210–220', dist:range, fp:93, lel:[0.85,'122 ℃'],
    vis:[4.1,25], st:[32.3,20], hsp:20.9});
  add('106-36-5', {mw:116.18, rho:0.88, ev:1.2, bp:'118.8–124', fp:22, cup:seta,
    lel:[1.3,air,['Fisher Scientific · N-Propyl Propionate SDS §9','https://www.fishersci.co.uk/store/msds?countryCode=GB&language=en&partNumber=11489137&productDescription%3DN-PROPYL+PROPIONATE%2C+99%25+1000ML=#page=6']],
    st:[24.7,20], mp:-76, hsp:17.4, vp:[10,20]});
  add('590-01-2', {mw:130.19, rho:0.87, ev:0.5, bp:'145–149', fp:36, cup:seta,
    lel:[1.19,'工业级，未注明试验温度',['Univar Solutions · Butyl Propionate','https://www.univarsolutions.com/butyl-propionate-3081060']],
    st:[25.3,20], mp:-75, hsp:17.7, vp:[3,20]});
  rows['590-01-2'].vis = field(0.8, '工业级，20 ℃', rows['590-01-2'].lel.slice(2));
  add('88917-22-0', {mw:190.2, rho:0.974, rt:25, ev:0.015, bp:209, fp:86, cup:closed,
    lel:[1.21,'工业级，未注明试验温度',['Univar Solutions · Glycol Ether DPM Acetate','https://www.univarsolutions.com/glycol-ether-dpm-acetate-3405910']],
    vis:[1.7,25], mp:-25, vp:[0.08,20]});
  add('770-35-4', {mw:152.2, rho:1.059, rt:25, ev:0.002, bp:243, fp:120, cup:closed,
    lel:[0.8,'公开汇编，温度未列，使用前核对供货 SDS',['South Coast AQMD · 2012 AQMP 环境报告表 4.4-2','https://www.aqmd.gov/docs/default-source/clean-air-plans/air-quality-management-plans/2012-air-quality-management-plan/final-2012-aqmp-%28february-2013%29/final-ceqa-eir/2012-program-environmental-impact-report-ch-4-4.pdf#page=12']],
    vis:[25.2,25], mp:11, vp:[0.01,20]});
  add('763-69-9', {mw:146.19, rho:0.95, ev:0.12, bp:'165–172', dist:range, fp:58, cup:seta, lel:[1.05,'88 ℃'],
    vis:[1.2,25], st:[27,23], mp:'<−50', hsp:18.7, vp:[1.5,25]});
  add('109-60-4', {mw:102.14, rho:0.89, ev:2.3, bp:'99–103', fp:13, lel:[1.7,'38 ℃'],
    vis:[0.6,20], st:[24.3,20], mp:-92, hsp:17.6, vp:[23,20]});
  add('71-36-3', {mw:74.12, rho:0.81, ev:0.5, bp:'116–119', fp:36, lel:[1.4,air,niosh('0076')],
    vis:[3,20], st:[24.6,20], mp:-89, hsp:23.2, vp:[5.5,20]});
  add('78-83-1', {mw:74.12, rho:0.80, ev:0.6, bp:'106–109', fp:29, lel:[1.7,'51 ℃'],
    vis:[4,20], st:[22.8,20], mp:-108, hsp:23.2, vp:[9,20]});
  add('71-23-8', {mw:60.1, rho:0.8, ev:1, bp:'96–98', fp:23, lel:[2.2,air,niosh('0533')],
    vis:[2,20], st:[23.8,20], mp:-127, hsp:24.6, vp:[14.5,20]});
  add('108-10-1', {mw:100.16, rho:0.80, ev:1.6, bp:'114–117', dist:range, fp:16, lel:[1.2,'200 ℉（约 93 ℃）',niosh('0326')],
    vis:[0.6,20], st:[23.6,20], mp:-84, hsp:17, vp:[15,20]});
  add('110-19-0', {mw:116.2, rho:0.87, ev:1.4, bp:'112–119', fp:20, lel:[1.3,'93 ℃'],
    vis:[0.7,20], st:[23.7,20], mp:-99, hsp:16.8, vp:[12.5,20]});
  window.SOLVENT_EXTENDED = rows;

  function solvent(cas, name, alias, use, limit) {
    const [source, url] = sources[cas];
    const {bp, rho, ev} = rows[cas];
    const properties = '760 mmHg 沸程 ' + bp[0] + ' ℃，20 ℃ 密度 ' + rho[0].toFixed(2) + ' g/cm³，相对挥发速率 ' + ev[0] + '（乙酸正丁酯为 1）。';
    return {kind:'溶剂', name, alias, cas, properties, use, limit, source, url};
  }
  window.EXTRA_SOLVENTS = [
    solvent('109-60-4','乙酸正丙酯','醋酸正丙酯 / nPA / n-Propyl Acetate','用作丙烯酸、醇酸和聚酯树脂涂料溶剂，可调节流平和挥发。','与丙酸正丙酯（106-36-5）的分子量、挥发速率不同。'),
    solvent('71-36-3','正丁醇','1-丁醇 / n-BuOH / n-Butanol','用于纤维素漆等体系，可改善流平、调节黏度。','与异丁醇是同分异构体，沸程和黏度不同。'),
    solvent('78-83-1','异丁醇','2-甲基-1-丙醇 / i-BuOH / Isobutanol','用于清漆和常温固化瓷漆，帮助调节黏度。','与正丁醇的挥发速率不同，替换时需另核相容性。'),
    solvent('71-23-8','正丙醇','1-丙醇 / n-PrOH / n-Propanol','用于柔印油墨和表面涂层。','与异丙醇（IPA）为不同异构体，不共用物性。'),
    solvent('108-10-1','甲基异丁基酮','MIBK / 4-甲基-2-戊酮 / Methyl Isobutyl Ketone','用于高固含涂层，可溶解多种丙烯酸、醇酸和环氧树脂。','爆炸下限对应 200 ℉，不得直接作为室温实测值。'),
    solvent('110-19-0','乙酸异丁酯','醋酸异丁酯 / iBuAc / Isobutyl Acetate','用于工业涂料、木器漆和油墨。','挥发速率基准为乙酸正丁酯，两者不能混用。')
  ];
})();
