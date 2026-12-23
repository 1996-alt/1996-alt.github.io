'use strict';
// node tests/cockpit-check.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.resolve(__dirname, '../twin/coating-line-cockpit.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach(code => new vm.Script(code));
const context = {};
vm.runInNewContext(scripts.slice(0, 2).join('\n'), context);
const { CA_BASE: base, CA_SLOT: slot, CoatingKernel: K } = context;
function close(a, b, tolerance = 1e-8) {
  assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tolerance, a + ' ≠ ' + b);
}
const supply = r => r.stations.find(s => s.station.startsWith('供胶/'));
const oven = r => r.stations.find(s => s.station === '烘箱干燥');
const test = K.clone(base);
test.calendar.uptime = test.calendar.yield_rate = 1;
test.line.useful_width_mm = test.line.coating_width_mm = 1200;
test.product.target_capacity_m2_per_month = 1296000;
const nominal = K.solve(test);
close(nominal.v_required_m_min, 25);
close(nominal.phi_v, 0.32);
close(nominal.h_dry_um, 16);
close(nominal.h_wet_um, 50);
close(nominal.flow_cc_min, 1500);
close(supply(nominal).kg_per_m2, 0.054);
assert.ok(nominal.daily_actual_m2 < nominal.daily_target_m2);
close(nominal.daily_actual_m2, nominal.v_line_max_m_min * 1.2 * 1440);
close(nominal.daily_actual_m2 / nominal.daily_target_m2, 1 - nominal.capacity_loss_pct / 100);
const lowTarget = K.solve(base);
close(lowTarget.daily_actual_m2, lowTarget.daily_target_m2);

// 毛宽、净宽和良率各自变化，供料只受毛宽影响。
test.calendar.uptime = 0.75;
test.line.useful_width_mm = 1000;
test.supply = { kg_per_bucket: 15, cycle_h_per_bucket: 1, buckets: 1 };
const supplied = K.solve(test);
const maxFeed = 15 / (1.2 * 60 * 0.75 * 0.054);
close(supply(supplied).v_max_m_min, maxFeed);
assert.ok(supply(supplied).is_binding);
test.calendar.yield_rate = 0.6;
const fewerGood = K.solve(test);
close(supply(fewerGood).v_max_m_min, maxFeed);
close(fewerGood.daily_actual_m2, supplied.daily_actual_m2 * 0.6);
test.line.coating_width_mm = 1500;
close(supply(K.solve(test)).v_max_m_min, maxFeed * 1.2 / 1.5);
test.calendar.yield_rate = 0;
assert.throws(() => K.solve(test), /良率/);

// 曲线、反标和烘箱上限必须对同一线速使用同一单位、同一求解网格。
const profile = K.dryProfileAt(base, 60);
const length = base.oven.zones.reduce((n, z) => n + z.L_m, 0);
close(profile.reduce((n, z) => n + z.t_s, 0), length);
const fraction = K.residualFor(base, 60);
close(profile.at(-1).residual_ratio, fraction);
close(K.residualFor(base, oven(lowTarget).v_max_m_min), lowTarget.dry_detail.at(-1).residual_ratio);
assert.ok(lowTarget.dry_detail.at(-1).residual_ratio <= base.product.residual_target);
const never = K.clone(base);
never.material.D_ref = 1e-17;
const noSpeed = K.solve(never);
assert.equal(noSpeed.v_line_max_m_min, 0);
assert.equal(noSpeed.daily_actual_m2, 0);
assert.equal(noSpeed.capacity_loss_pct, 100);
assert.equal(noSpeed.dry_detail.length, 0);
assert.equal(oven(noSpeed).residence_s, null);
assert.equal(oven(noSpeed).recommendable, false);
assert.match(oven(noSpeed).infeasible_reason, /不可达/);

const allSolid = K.clone(base);
allSolid.material.solids_wt = 1;
assert.equal(K.dryProfileAt(allSolid, 60).length, 0);
assert.ok(K.solve(allSolid).stations.every(s => Number.isFinite(s.v_max_m_min)));
const rc = { v_m_min: 60, residual_pct: fraction * 100 };
const calibrated = K.applyUserInputs(base, { residual_calib: rc });
close(calibrated.material.D_ref, base.material.D_ref, 1e-18);
assert.equal(calibrated.provenance['material.D_ref'], 'predicted');
assert.equal(calibrated.user_inputs['D_eff 反标'].residual_pct, rc.residual_pct);
assert.throws(() => K.applyUserInputs(base, { residual_calib: rc, route: 'solvent_free' }), /无初始溶剂/);
assert.throws(() => K.applyUserInputs(base, { residual_calib: { v_m_min: 60 } }));
for (const [cfg, pct, speed = 60] of [[slot, 3], [allSolid, 3], [base, 0.01], [calibrated, 100], [base, 0.5, 120]]) {
  const before = JSON.stringify(cfg);
  const rejected = K.calibrateDRef(cfg, speed, pct / 100);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.D_ref, cfg.material.D_ref);
  assert.throws(() => K.applyCalibration(cfg, speed, pct));
  assert.throws(() => K.applyUserInputs(cfg, { residual_calib: { v_m_min: speed, residual_pct: pct } }));
  assert.equal(JSON.stringify(cfg), before);
}

// 在独立 VM 中调用真实按钮函数。仅提供内存中的控件和保存计数器。
const fields = { res_pct: { value: '100' }, res_v: { value: '60' } };
const elements = { ct_status: {}, ct_calib_note: {}, ct_controls: {
  querySelector(selector) { return fields[selector.split('"')[1]] || null; }
}};
let saves = 0;
context.document = {
  getElementById: id => elements[id],
  querySelectorAll: () => []
};
context.URLSearchParams=URLSearchParams;
context.location={search:''};
context.localStorage = { setItem() { saves++; } };
const uiCode = scripts[2].slice(0, scripts[2].lastIndexOf('function init()'));
vm.runInNewContext(uiCode + `
  globalThis.ui = { set(c){ CFG = c; }, get(){ return CFG; }, doCalib, commitAll };
})();`, context);
const isolated={...context,location:{search:'?temporary=1'}};
vm.runInNewContext(uiCode+'globalThis.scratch={safeSet,safeGet};})();',isolated);
isolated.scratch.safeSet('demo','123');
assert.equal(isolated.scratch.safeGet('demo'),'123');
assert.equal(saves,0);
const uiConfig = K.clone(calibrated);
context.ui.set(uiConfig);
const oldFit = JSON.stringify(uiConfig.user_inputs['D_eff 反标']);
assert.equal(context.ui.doCalib(false), false);
assert.match(elements.ct_status.textContent, /原扩散系数已保留/);
context.ui.commitAll();
assert.equal(saves, 0);
assert.equal(context.ui.get(), uiConfig);
assert.equal(uiConfig.material.D_ref, calibrated.material.D_ref);
assert.equal(uiConfig.provenance['material.D_ref'], 'predicted');
assert.equal(JSON.stringify(uiConfig.user_inputs['D_eff 反标']), oldFit);
console.log('驾驶舱回归通过，已校验供料、合格产量、残余比例、无解判定及反标保护。');
