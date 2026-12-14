/* R1 离线增强核心（零依赖、零网络）。
   放在 assets/r1/ 子目录：minify.js 只扫描 assets 顶层，故不改变压缩产物计数 23。
   不向 window.CALCS 注册新工具，保留现有 33 项注册表原样。
   浏览器：window.R1；Node：module.exports。数据来源仅限随包 OFFLINE_DATA。 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.R1 = api;
    if (root.OFFLINE_DATA) api.attachData(root.OFFLINE_DATA);
  }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var api = {};
  var MISSING = '未提供';
  var data = null;
  api.MISSING = MISSING;
  api.attachData = function (d) { data = d || data; return data; };
  api.getData = function () { return data; };

  function num(x) { return typeof x === 'number' ? x : Number(x); }
  function finite(x) { return isFinite(num(x)); }
  function present(v) {
    return !(v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v)));
  }
  function orMissing(v) { return present(v) ? v : MISSING; }

  /* ---------- D2 · 湿膜/干膜/面密度闭环（A5）----------
     质量固含与体积固含分开计算，不混用。质量固含由输入给定；
     体积固含按 (干密度、湿密度) 单独换算，仅作参考。 */
  api.wetDry = function (input) {
    input = input || {};
    var wet = num(input.wetGsm);
    var ms = num(input.massSolid);
    var rhoL = input.liquidDensity === undefined ? 1.0 : num(input.liquidDensity);
    var rhoD = input.dryDensity === undefined ? 1.2 : num(input.dryDensity);
    if (!finite(wet) || wet <= 0) throw new Error('湿涂量必须为正数（g/m²）');
    if (!finite(ms) || ms <= 0 || ms > 1) throw new Error('质量固含须在 (0,1] 区间');
    if (!finite(rhoL) || rhoL <= 0 || !finite(rhoD) || rhoD <= 0) throw new Error('密度必须为正数');
    var dry = wet * ms;
    var wetFilmUm = wet / rhoL;
    var dryFilmUm = dry / rhoD;
    var volSolid = (ms / rhoD) / ((ms / rhoD) + ((1 - ms) / rhoL));
    return {
      status: '估算',
      wetGsm: wet,
      massSolid: ms,
      dryGsm: dry,
      wetFilmUm: wetFilmUm,
      dryFilmUm: dryFilmUm,
      volumeSolid: volSolid,
      formula: [
        '干涂量 = 湿涂量 × 质量固含 = ' + wet + ' × ' + ms + ' = ' + dry.toFixed(4) + ' g/m²',
        '湿膜厚度(µm) ≈ 湿涂量(g/m²) ÷ 湿涂料密度(g/cm³) = ' + wetFilmUm.toFixed(2),
        '干膜厚度(µm) ≈ 干涂量 ÷ 干膜密度 = ' + dryFilmUm.toFixed(2),
        '体积固含 = (C质量/ρ干) ÷ [(C质量/ρ干)+((1−C质量)/ρ湿)] = ' + volSolid.toFixed(4)
      ],
      note: '工程估算；质量固含与体积固含口径不同，禁止互相代替。放行按实测干膜与当批 CoA/SDS 复核。'
    };
  };

  /* ---------- 停留时间（A6）t = L / v ---------- */
  api.residence = function (input) {
    input = input || {};
    var L = num(input.lengthM);
    var v = num(input.speedMPerMin);
    var eff = input.efficiency === undefined ? 1 : num(input.efficiency);
    if (!finite(L) || L <= 0) throw new Error('有效长度必须为正数（m）');
    if (!finite(v) || v <= 0) throw new Error('线速必须为正数（m/min）');
    if (!finite(eff) || eff <= 0 || eff > 1) throw new Error('有效系数须在 (0,1] 区间');
    var t = (L / v) * 60 * eff;
    return {
      status: '估算',
      seconds: t,
      minutes: t / 60,
      formula: 't = L_eff ÷ v × 60 = (' + L + ' × ' + eff + ') ÷ ' + v + ' × 60 = ' + t.toFixed(3) + ' s',
      note: '仅按长度与线速计算停留时间；不能据此判定已干透，需残溶实测确认。'
    };
  };

  /* ---------- D2 · 混合溶剂 LEL（A7，Le Chatelier 近似）----------
     组分：{name, mass, density, lel, flammable}
     水（flammable=false）可参与混合密度，但不进入可燃分母。 */
  api.mixLEL = function (input) {
    input = input || {};
    var list = input.components || [];
    if (!Array.isArray(list) || list.length < 2) throw new Error('至少需要 2 个组分');
    var totalMass = 0, totalVol = 0, flamVol = 0, inv = 0, flamNames = [];
    list.forEach(function (c, i) {
      var m = num(c.mass), rho = num(c.density), lel = num(c.lel);
      if (!finite(m) || m < 0) throw new Error('第 ' + (i + 1) + ' 组分质量无效');
      if (!finite(rho) || rho <= 0) throw new Error('第 ' + (i + 1) + ' 组分密度无效');
      var v = m / rho;
      totalMass += m;
      totalVol += v;
      if (c.flammable !== false) {
        if (!finite(lel) || lel <= 0) throw new Error('第 ' + (i + 1) + ' 可燃组分 LEL 无效');
        flamVol += v;
        flamNames.push(c.name || ('组分' + (i + 1)));
      }
    });
    if (!(flamVol > 0)) throw new Error('没有可燃组分，无法计算 LEL');
    list.forEach(function (c) {
      if (c.flammable !== false) {
        inv += ((num(c.mass) / num(c.density)) / flamVol) / num(c.lel);
      }
    });
    var lelMix = 1 / inv;
    return {
      status: '估算',
      components: list.length,
      flammableComponents: flamNames.length,
      flammableNames: flamNames,
      mixedDensity: totalMass / totalVol,
      lelMixVolPct: lelMix,
      lel25VolPct: lelMix * 0.25,
      excludedFromDenominator: list.filter(function (c) { return c.flammable === false; }).map(function (c) { return c.name; }),
      formula: [
        '混合密度 ρ = Σm ÷ Σ(m/ρ) = ' + (totalMass / totalVol).toFixed(4) + ' g/cm³',
        'Le Chatelier：1/LEL混 = Σ(y_i/LEL_i)，y_i 为可燃组分体积分数（水已剔除）',
        '25% LEL = 0.25 × LEL混 = ' + (lelMix * 0.25).toFixed(4) + ' vol%'
      ],
      note: '仅作核算记录；以当批 SDS 的 LEL、现场实测与防爆设计复核，不代替安全设计。'
    };
  };

  /* ---------- 幂律流变拟合与边界拒绝（A8）---------- */
  api.powerLawFit = function (input) {
    input = input || {};
    var pts = input.points || [];
    if (!Array.isArray(pts) || pts.length < 2) {
      return { ok: false, error: '有效数据点少于 2 个，拒绝拟合' };
    }
    for (var i = 0; i < pts.length; i++) {
      var g = num(pts[i].shear), e = num(pts[i].viscosity);
      if (!finite(g) || g <= 0) return { ok: false, error: '第 ' + (i + 1) + ' 点剪切速率 ≤ 0，拒绝拟合' };
      if (!finite(e) || e <= 0) return { ok: false, error: '第 ' + (i + 1) + ' 点粘度 ≤ 0，拒绝拟合' };
    }
    var nPts = pts.length;
    var sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    pts.forEach(function (p) {
      var x = Math.log(num(p.shear)), y = Math.log(num(p.viscosity));
      sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y;
    });
    var den = nPts * sxx - sx * sx;
    if (!(Math.abs(den) > 1e-12)) return { ok: false, error: '剪切速率无变化，斜率异常，拒绝拟合' };
    var slope = (nPts * sxy - sx * sy) / den;
    var intercept = (sy - slope * sx) / nPts;
    var sst = syy - sy * sy / nPts;
    var ssr = syy - intercept * sy - slope * sxy;
    var r2 = sst > 0 ? (1 - ssr / sst) : 1;
    var out = {
      ok: true, status: '估算', points: nPts,
      K: Math.exp(intercept), nMinus1: slope,
      r2: r2,
      formula: 'η = K·γ̇^(n−1)；n−1 = ' + slope.toFixed(4) + '，K = ' + Math.exp(intercept).toFixed(4) + '，R² = ' + r2.toFixed(4),
      note: '同一温度、同一配方、同一测试历史条件下的趋势估算；点数不足或斜率异常时拒绝输出。'
    };
    if (input.targetShear !== undefined) {
      var tg = num(input.targetShear);
      if (finite(tg) && tg > 0) out.predictedViscosity = out.K * Math.pow(tg, slope);
    }
    return out;
  };

  /* ---------- D3 · 结构化化学品字段与导入校验（A9/A10）---------- */
  var SOLVENT_MAP = [
    ['cas', 'cas'], ['density', 'rho'], ['bp', 'bp'], ['flashPoint', 'fp'], ['lel', 'lel']
  ];
  function normalizeSolvent(s) {
    var card = {
      name: orMissing(s.n),
      family: orMissing(s.fam),
      cas: orMissing(s.cas),
      density: orMissing(s.rho),
      boilingPoint: orMissing(s.bp),
      flashPoint: orMissing(s.fp),
      lel: orMissing(s.lel),
      evaporation: orMissing(s.ev),
      use: orMissing(s.use)
    };
    card.meta = {
      source: '随包 OFFLINE_DATA（公开物性手册典型值）',
      sdsVersion: MISSING,
      sdsDate: MISSING,
      dataStatus: '估算/公开口径，待当批 SDS 复核',
      missingShownAs: MISSING
    };
    SOLVENT_MAP.forEach(function (pair) {
      if (card[pair[0]] === 0) card[pair[0]] = MISSING;
    });
    return card;
  }
  function normalizeArticle(a) {
    return {
      section: orMissing(a.sec),
      title: orMissing(a.t),
      keywords: Array.isArray(a.k) ? a.k.slice() : [MISSING],
      summary: orMissing(a.s),
      source: '随包 OFFLINE_DATA（化学品正文）',
      sdsVersion: MISSING,
      sdsDate: MISSING,
      dataStatus: '随包正文，未附 SDS 版本；以当批 SDS/CoA 为准'
    };
  }
  api.buildChemCards = function (payload) {
    var d = payload || data || {};
    if (!d || !d.chem) throw new Error('未提供 OFFLINE_DATA.chem');
    var solvents = d.chem.solvents || [];
    var articles = d.chem.articles || [];
    return {
      status: '估算',
      counts: { solvents: solvents.length, sections: (d.chem.sections || []).length, articles: articles.length },
      solvents: solvents.map(normalizeSolvent),
      articles: articles.map(normalizeArticle)
    };
  };
  api.findDuplicateCAS = function (rows) {
    var seen = {}, dups = [];
    (rows || []).forEach(function (r) {
      var cas = r && r.cas ? String(r.cas).trim() : '';
      if (!cas || cas === MISSING) return;
      if (seen[cas]) { if (dups.indexOf(cas) < 0) dups.push(cas); }
      else seen[cas] = true;
    });
    return dups;
  };
  api.importChem = function (payload) {
    var rows = Array.isArray(payload) ? payload : (payload && payload.solvents);
    if (!Array.isArray(rows)) return { ok: false, error: '导入结构无效：缺少 solvents 数组' };
    var dups = api.findDuplicateCAS(rows);
    if (dups.length) return { ok: false, error: '重复 CAS 导入被拒绝：' + dups.join(', ') };
    var missing = rows.filter(function (r) { return !r || !present(r.cas) || !present(r.n); });
    if (missing.length) return { ok: false, error: '必填字段缺失：' + missing.length + ' 行（n/cas）' };
    return { ok: true, accepted: rows.length };
  };

  /* ---------- D4 · 本地工艺记录（A11）----------
     存储适配器由调用方注入：{getItem(key), setItem(key, value)}。
     导入导出仅含业务字段，不含账号、令牌、云端地址。 */
  var RECORD_KEY = 'r1.processRecords.v1';
  function validateRecord(r) {
    var errors = [];
    ['product', 'formula', 'inputs', 'results', 'time'].forEach(function (k) {
      if (!r || !present(r[k])) errors.push(k);
    });
    if (r && r.inputs && typeof r.inputs !== 'object') errors.push('inputs 非对象');
    if (r && r.results && typeof r.results !== 'object') errors.push('results 非对象');
    return errors;
  }
  api.createStore = function (adapter) {
    if (!adapter || typeof adapter.getItem !== 'function' || typeof adapter.setItem !== 'function') {
      throw new Error('需要实现 getItem/setItem 的存储适配器');
    }
    function readAll() {
      var raw;
      try { raw = adapter.getItem(RECORD_KEY); } catch (e) { raw = null; }
      if (!raw) return [];
      try { var arr = JSON.parse(raw); return Array.isArray(arr) ? arr : []; }
      catch (e) { return []; }
    }
    function writeAll(arr) {
      adapter.setItem(RECORD_KEY, JSON.stringify(arr));
      return arr.slice();
    }
    var store = {
      create: function (input) {
        input = input || {};
        var rec = {
          id: 'R' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          product: orMissing(input.product),
          substrate: orMissing(input.substrate),
          glue: orMissing(input.glue),
          formula: orMissing(input.formula),
          batch: orMissing(input.batch),
          operator: orMissing(input.operator),
          date: orMissing(input.date),
          inputs: input.inputs && typeof input.inputs === 'object' ? input.inputs : {},
          results: input.results && typeof input.results === 'object' ? input.results : {},
          time: new Date().toISOString()
        };
        Object.keys(rec.results).forEach(function (k) {
          if (!rec.results[k] || !rec.results[k].status) {
            rec.results[k] = { value: rec.results[k], status: '估算' };
          }
        });
        var errs = validateRecord(rec);
        if (errs.length) throw new Error('记录缺少字段：' + errs.join(','));
        return rec;
      },
      save: function (rec) {
        var errs = validateRecord(rec);
        if (errs.length) throw new Error('记录缺少字段：' + errs.join(','));
        var all = readAll();
        all.push(rec);
        writeAll(all);
        return rec.id;
      },
      loadAll: readAll,
      exportJSON: function () {
        return JSON.stringify({
          schema: 'r1.process-record.v1',
          exportedAt: new Date().toISOString(),
          records: readAll()
        }, null, 2);
      },
      importJSON: function (text) {
        var obj;
        try { obj = JSON.parse(text); }
        catch (e) { throw new Error('JSON 解析失败：' + e.message); }
        var rows = Array.isArray(obj) ? obj : (obj && obj.records);
        if (!Array.isArray(rows)) throw new Error('导入结构无效：缺少 records 数组');
        for (var i = 0; i < rows.length; i++) {
          var errs = validateRecord(rows[i]);
          if (errs.length) throw new Error('第 ' + (i + 1) + ' 条记录字段无效：' + errs.join(','));
        }
        var merged = readAll();
        var ids = {};
        merged.forEach(function (r) { ids[r.id] = true; });
        var added = 0;
        rows.forEach(function (r) {
          if (!ids[r.id]) { merged.push(r); ids[r.id] = true; added++; }
        });
        writeAll(merged);
        return { accepted: rows.length, added: added, total: merged.length };
      }
    };
    return store;
  };
  api.RECORD_KEY = RECORD_KEY;
  api.validateRecord = validateRecord;
  api.version = '2026.11.20-r1-1';

  return api;
});
