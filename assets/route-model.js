/* 公开站路线模型。仅保留最近一次快照，试验自行保存当时的估算。 */
(function (root) {
  'use strict';
  const KEY = 'coating-integrated-workbench-v1';
  const CONTEXT = 'coating-context-v1';
  const TRIALS = 'coating_exp_trials';
  const choices = {
    product: ['胶带/保护膜', '锂电隔膜/极片', '光学膜', '其他'],
    substrate: ['PET', 'PI', '铜箔', '铝箔', '离型纸'],
    coating: ['溶剂型', '水性', '无溶剂', 'UV']
  };
  const fields = {
    target_m2_month: ['目标产能', 'm²/月', 234420],
    width_m: ['有效幅宽', 'm', 1.2],
    planned_hours: ['月计划工时', 'h', 720, 744],
    uptime_pct: ['开机率', '%', 85, 100],
    wet_thickness_um: ['湿膜厚度', 'μm', 20],
    density_kg_l: ['湿胶密度', 'kg/L', 1]
  };
  function sameContext(a, b) {
    return !!a && !!b && Object.keys(choices).every(k => a[k] === b[k]);
  }
  function validContext(c) {
    return !!c && Object.keys(choices).every(k => choices[k].includes(c[k]));
  }
  function calculate(inputs) {
    for (const [key, [label, , , max]] of Object.entries(fields)) {
      const v = inputs[key];
      if (!Number.isFinite(v) || v <= 0 || (max && v > max)) {
        const err = new Error(label + (max ? '应大于 0 且不超过 ' + max : '应为大于 0 的数值'));
        err.field = key;
        throw err;
      }
    }
    const hours = inputs.planned_hours * inputs.uptime_pct / 100;
    const speed = inputs.target_m2_month / hours / 60 / inputs.width_m;
    // 每平方米、每微米湿膜对应 1 mL 湿胶。
    const volume = speed * inputs.width_m * inputs.wet_thickness_um;
    const results = {
      required_speed_m_min: speed,
      wet_flow_ml_min: volume,
      wet_flow_l_h: volume * 0.06,
      wet_flow_kg_h: volume * 0.06 * inputs.density_kg_l
    };
    if (![...Object.values(results), inputs.width_m * 1000].every(n => n > 0 && Number.isFinite(n))) {
      throw new Error('参数超出可计算范围，请检查单位和数值');
    }
    return results;
  }
  function load() {
    try {
      if(root.Projects?.live())return {snapshot:root.Projects.data().route};
      const raw = localStorage.getItem(KEY);
      if (!raw) return { snapshot: null };
      const s = JSON.parse(raw);
      if (!validContext(s.context) || typeof s.context.route !== 'string' ||
          !s.context.route.trim() || !Number.isFinite(Date.parse(s.generated_at))) throw new Error();
      // 12 月 17 日以前的快照固定按 720 h、1 kg/L 估算，不自动覆盖原记录。
      const inputs = { planned_hours: 720, density_kg_l: 1, ...s.inputs };
      const results = calculate(inputs);
      const id = s.run_id || 'legacy-' + Date.parse(s.generated_at);
      if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)) throw new Error();
      return { snapshot: {
        inputs:Object.fromEntries(Object.keys(fields).map(k=>[k,inputs[k]])), results,
        context:{product:s.context.product,substrate:s.context.substrate,coating:s.context.coating,route:s.context.route},
        example:s.example===true,generated_at:s.generated_at, run_id:id, formula_version:s.formula_version || 'CAP-1'
      } };
    } catch (_) {
      return { snapshot: null, error: '暂时无法读取本机快照。请先在设置中备份或还原记录。' };
    }
  }
  const read = () => load().snapshot;
  function context() {
    try {
      const c = JSON.parse(localStorage.getItem(CONTEXT));
      if (validContext(c)) return c;
    } catch (_) { /* 可继续使用页面内的输入 */ }
    const saved = read();
    return Object.fromEntries(Object.entries(choices).map(([k, list]) => [k, saved ? saved.context[k] : list[0]]));
  }
  function saveContext(c) {
    try {
      localStorage.setItem(CONTEXT, JSON.stringify(c));
      return true;
    } catch (_) { return false; }
  }
  function save(snapshot) {
    if(root.Projects?.live())return root.Projects.savePart('route',snapshot);
    if (load().error) throw new Error('原快照暂时无法读取，已停止覆盖。请先备份。');
    try {
      localStorage.setItem(KEY, JSON.stringify(snapshot));
    } catch (_) { throw new Error('本机保存失败。请检查浏览器存储权限和剩余空间。'); }
  }
  function trialRows(){
    return root.Projects?.data()?.trials??JSON.parse(localStorage.getItem(TRIALS)||'[]');
  }
  function linkedTrials(id) {
    const rows = trialRows();
    if (!Array.isArray(rows)) throw new Error('无法读取试验');
    return rows.filter(row => row && row.run_id === id);
  }
  const api = { trialRows,KEY, CONTEXT, TRIALS, choices, fields, validContext, sameContext, context, saveContext, calculate, load, read, save, linkedTrials };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CoatingRoute = api;
})(globalThis);
