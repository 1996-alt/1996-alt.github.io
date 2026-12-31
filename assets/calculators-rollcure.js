/* 公开工程估算：卷材热固化熟化时间窗口。径向导热参考 Carslaw & Jaeger 与 JSME Kanda 等（2011）卷入空气层模型；Kamal–Sourour 默认参数取自 Hysol EA-9321 公开动力学（Int. J. Adhes. Adhes., 2015）。 */
(() => {
  'use strict';

  const R_GAS = 8.314462618;
  const K_AIR = 0.026;
  const FILM_K = { pet: 0.15, bopp: 0.125, pi: 0.20, al: 200 };
  const KAMAL_LIT = { m: 0.16, n: 1.56, A1: 6.6e-5, A2: 4.6e5, E1: 2.0, E2: 60 };

  const F = (x, d) => {
    if (!Number.isFinite(x)) throw new Error('计算超出数值范围，请核对输入值和单位。');
    const a = Math.abs(x);
    const digits = d === undefined ? 2 : d;
    const fixed = x.toFixed(digits);
    return a > 0 && (a >= 1e6 || Number(fixed) === 0) ? x.toExponential(4) : fixed;
  };
  const R = (k, v, u, hi) => ({ k, v, u: u || '', hi: !!hi });
  const num = (k, label, unit, def, min, max, extra) => Object.assign({ k, label, unit, def, min, max }, extra || {});
  const sel = (k, label, def, options, extra) => Object.assign({ k, label, type: 'select', def, options }, extra || {});

  function need(ok, msg) { if (!ok) throw new Error(msg); }
  function finiteAll(values) {
    if (values.some(x => !Number.isFinite(x))) throw new Error('计算超出数值范围，请核对输入值和单位。');
  }
  function checked(calc, v) {
    for (const f of calc.fields) {
      if (f.when && !f.when(v)) continue;
      if (f.type === 'select') {
        need(f.options.some(([key]) => key === String(v[f.k])), '请选择有效的「' + f.label + '」');
        continue;
      }
      const x = v[f.k];
      need(Number.isFinite(x), '请核对「' + f.label + '」的数值和范围');
      if (f.min != null) need(x >= f.min, '「' + f.label + '」不能小于 ' + f.min);
      if (f.max != null) need(x <= f.max, '「' + f.label + '」不能大于 ' + f.max);
    }
  }

  function kelvin(tC) {
    const t = tC + 273.15;
    need(t > 1, '温度必须高于绝对零度。');
    return t;
  }

  function effectiveKr(dFilm, kFilm, dAdh, kAdh, dAir, kAir, dLiner, kLiner) {
    const df = dFilm * 1e-6, da = dAdh * 1e-6, dg = dAir * 1e-6;
    const dl = (dLiner || 0) * 1e-6;
    const thick = df + da + dg + dl;
    need(thick > 0, '膜厚、干胶厚、气隙与离型膜厚度之和必须大于 0。');
    need(kFilm > 0 && kAdh > 0 && kAir > 0, '导热系数必须大于 0。');
    if (dl > 0) need(kLiner > 0, '离型膜导热系数必须大于 0。');
    let resist = df / kFilm + da / kAdh + dg / kAir;
    if (dl > 0) resist += dl / kLiner;
    return thick / resist;
  }

  function tdma(a, b, c, d) {
    const n = b.length;
    const cp = new Float64Array(n);
    const dp = new Float64Array(n);
    const x = new Float64Array(n);
    need(Math.abs(b[0]) > 0, '径向导热矩阵奇异。');
    cp[0] = c[0] / b[0];
    dp[0] = d[0] / b[0];
    for (let i = 1; i < n; i++) {
      const m = b[i] - a[i] * cp[i - 1];
      need(Math.abs(m) > 1e-30, '径向导热矩阵奇异。');
      cp[i] = i === n - 1 ? 0 : c[i] / m;
      dp[i] = (d[i] - a[i] * dp[i - 1]) / m;
    }
    x[n - 1] = dp[n - 1];
    for (let i = n - 2; i >= 0; i--) x[i] = dp[i] - cp[i] * x[i + 1];
    return x;
  }

  function buildMesh(Ri, Ro, N) {
    const dr = (Ro - Ri) / (N - 1);
    const r = new Float64Array(N);
    for (let i = 0; i < N; i++) r[i] = Ri + i * dr;
    const V = new Float64Array(N);
    V[0] = Math.PI * ((Ri + dr / 2) ** 2 - Ri ** 2);
    V[N - 1] = Math.PI * (Ro ** 2 - (Ro - dr / 2) ** 2);
    for (let i = 1; i < N - 1; i++) {
      V[i] = Math.PI * ((r[i] + dr / 2) ** 2 - (r[i] - dr / 2) ** 2);
    }
    return { dr, r, V };
  }

  function stepHeat(state, dt, theta) {
    const { N, G, C, Hout, Hin, Toven, Tcore } = state;
    const T = state.T;
    const a = state.a, b = state.b, c = state.c, d = state.d;
    for (let i = 0; i < N; i++) {
      const Ci = C[i] / dt;
      let diag = Ci;
      let rhs = Ci * T[i];
      a[i] = 0;
      c[i] = 0;
      if (i > 0) {
        diag += theta * G[i - 1];
        a[i] = -theta * G[i - 1];
        rhs += (1 - theta) * G[i - 1] * (T[i - 1] - T[i]);
      }
      if (i < N - 1) {
        diag += theta * G[i];
        c[i] = -theta * G[i];
        rhs += (1 - theta) * G[i] * (T[i + 1] - T[i]);
      }
      if (i === 0 && Hin > 0) {
        diag += theta * Hin;
        rhs += (1 - theta) * Hin * (Tcore - T[i]) + theta * Hin * Tcore;
      }
      if (i === N - 1) {
        diag += theta * Hout;
        rhs += (1 - theta) * Hout * (Toven - T[i]) + theta * Hout * Toven;
      }
      b[i] = diag;
      d[i] = rhs;
    }
    state.T = tdma(a, b, c, d);
  }

  function makeHeatState(p) {
    const N = p.N;
    const mesh = buildMesh(p.Ri, p.Ro, N);
    const G = new Float64Array(N - 1);
    for (let i = 0; i < N - 1; i++) G[i] = p.kr * 2 * Math.PI * (mesh.r[i] + mesh.dr / 2) / mesh.dr;
    const C = new Float64Array(N);
    for (let i = 0; i < N; i++) C[i] = p.rho * p.cp * mesh.V[i];
    return {
      N, G, C,
      Hout: p.h * 2 * Math.PI * p.Ro,
      Hin: p.coreConv ? p.hCore * 2 * Math.PI * p.Ri : 0,
      Toven: p.Toven, Tcore: p.TcoreAir == null ? p.Toven : p.TcoreAir,
      T: new Float64Array(N).fill(p.Tinit),
      a: new Float64Array(N), b: new Float64Array(N), c: new Float64Array(N), d: new Float64Array(N),
      r: mesh.r, dr: mesh.dr
    };
  }

  function nOrderIntegral(a0, a1, n) {
    need(a1 > a0 && a0 >= 0 && a1 < 0.9995, '转化率区间无效。');
    if (Math.abs(n - 1) < 1e-10) return Math.log((1 - a0) / (1 - a1));
    return (Math.pow(1 - a1, 1 - n) - Math.pow(1 - a0, 1 - n)) / (n - 1);
  }

  function arrhenius(A, EaJ, tC) {
    return A * Math.exp(-EaJ / (R_GAS * kelvin(tC)));
  }

  function kamalRate(alpha, tC, p) {
    const T = kelvin(tC);
    const k1 = p.A1 * Math.exp(-p.E1 * 1000 / (R_GAS * T));
    const k2 = p.A2 * Math.exp(-p.E2 * 1000 / (R_GAS * T));
    const a = Math.min(0.9994, Math.max(0, alpha));
    return p.scale * (k1 + k2 * Math.pow(Math.max(a, 1e-12), p.m)) * Math.pow(1 - a, p.n);
  }

  function nOrderRate(alpha, tC, p) {
    const a = Math.min(0.9994, Math.max(0, alpha));
    return arrhenius(p.A, p.EaJ, tC) * Math.pow(1 - a, p.n);
  }

  function rateOf(alpha, tC, kin) {
    return kin.model === 'kamal' ? kamalRate(alpha, tC, kin) : nOrderRate(alpha, tC, kin);
  }

  function rk4Alpha(alpha, tC0, tC1, dt, kin) {
    const f = (a, tc) => rateOf(a, tc, kin);
    const tm = 0.5 * (tC0 + tC1);
    const k1 = f(alpha, tC0);
    const k2 = f(alpha + 0.5 * dt * k1, tm);
    const k3 = f(alpha + 0.5 * dt * k2, tm);
    const k4 = f(alpha + dt * k3, tC1);
    let next = alpha + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    if (next > 0.9994) next = 0.9994;
    if (next < alpha) next = alpha;
    return next;
  }

  function isoTime(kin, tC, a0, aTarget) {
    if (aTarget <= a0) return 0;
    if (kin.model === 'n') {
      const k = arrhenius(kin.A, kin.EaJ, tC);
      need(k > 0, '反应速率无效。');
      return nOrderIntegral(a0, aTarget, kin.n) / k;
    }
    let a = a0, t = 0;
    const dt = 2;
    for (let i = 0; i < 2e6 && a < aTarget; i++) {
      const prev = a;
      a = rk4Alpha(a, tC, tC, dt, kin);
      t += dt;
      if (a >= aTarget) {
        const frac = (aTarget - prev) / Math.max(a - prev, 1e-15);
        return t - dt + frac * dt;
      }
    }
    throw new Error('等温熟化时间超出计算上限，请核对动力学参数。');
  }

  function calibrateN(Tlab, tLabS, a0, aTarget, EaJ, n) {
    const integ = nOrderIntegral(a0, aTarget, n);
    const kLab = integ / tLabS;
    const A = kLab / Math.exp(-EaJ / (R_GAS * kelvin(Tlab)));
    need(Number.isFinite(A) && A > 0, '无法由实验室数据反算指前因子。');
    return A;
  }

  function calibrateKamal(Tlab, tLabS, a0, aTarget, base) {
    const trial = Object.assign({ model: 'kamal', scale: 1 }, base);
    const tModel = isoTime(trial, Tlab, a0, aTarget);
    need(tModel > 0 && tLabS > 0, 'Kamal 模型标定时间无效。');
    return tModel / tLabS;
  }

  function interpTime(t0, t1, y0, y1, y) {
    if (y1 === y0) return t1;
    const f = (y - y0) / (y1 - y0);
    return t0 + Math.min(1, Math.max(0, f)) * (t1 - t0);
  }

  function solveRollCure(raw) {
    const p = Object.assign({
      N: 41, kAir: K_AIR, coreConv: false, hCore: 12, TcoreAir: null,
      model: 'n', n: 1, Ea: 55, m: KAMAL_LIT.m, nKamal: KAMAL_LIT.n,
      A1: KAMAL_LIT.A1, A2: KAMAL_LIT.A2, E1: KAMAL_LIT.E1, E2: KAMAL_LIT.E2,
      alpha0: 0, alphaLab: 0, alphaTarget: 0.9, tMaxS: null, tMaxLabS: null, tMaxRefC: null,
      dLiner: 0, kLiner: 0.15, EaDeg: 80, dToven: 0,
      sampleCount: 160
    }, raw);

    need(p.Ro > p.Ri && p.Ri > 0, '卷外半径必须大于卷芯半径。');
    need(Number.isInteger(p.N) && p.N >= 25, '径向节点数须为不小于 25 的整数。');
    const kr = p.kr != null ? p.kr : effectiveKr(p.dFilm, p.kFilm, p.dAdh, p.kAdh, p.dAir, p.kAir, p.dLiner, p.kLiner);
    const alphaTh = kr / (p.rho * p.cp);
    const Bi = p.h * (p.Ro - p.Ri) / kr;
    finiteAll([kr, alphaTh, Bi]);

    const a0 = p.alpha0, aLab = p.alphaLab == null ? 0 : p.alphaLab, aT = p.alphaTarget;
    need(aT > a0 && aT < 0.999 && a0 >= 0, '目标转化率须大于初始转化率且小于 99.9%。');
    need(aT > aLab && aLab >= 0, '目标转化率须大于实验室起始转化率。');
    const dToven = p.dToven || 0;
    need(dToven >= 0, '烘房温差裕度不能为负。');
    const TovenCold = p.Toven - dToven;
    const TovenHot = p.Toven + dToven;
    kelvin(TovenCold);
    kelvin(TovenHot);

    let kin;
    if (p.model === 'kamal') {
      need(!(p.A1 === 0 && (a0 === 0 || aLab === 0)), 'Kamal 模型在 k1 = 0 且初始转化率为 0 时无法起步，请给出非零 A1 或非零在线烘箱预固化度。');
      const base = { m: p.m, n: p.nKamal, A1: p.A1, A2: p.A2, E1: p.E1, E2: p.E2 };
      const scale = calibrateKamal(p.Tlab, p.tLabS, aLab, aT, base);
      kin = Object.assign({ model: 'kamal', scale }, base);
    } else {
      const A = calibrateN(p.Tlab, p.tLabS, aLab, aT, p.Ea * 1000, p.n);
      kin = { model: 'n', A, EaJ: p.Ea * 1000, n: p.n };
    }

    const tIso = isoTime(kin, TovenCold, a0, aT);
    const eaDeg = (p.EaDeg == null ? 80 : p.EaDeg) * 1000;
    let tMax = p.tMaxS;
    if (p.tMaxLabS != null) {
      tMax = p.tMaxLabS * Math.exp((eaDeg / R_GAS) * (1 / kelvin(TovenHot) - 1 / kelvin(p.tMaxRefC)));
    } else if (dToven > 0) {
      tMax = p.tMaxS * Math.exp((eaDeg / R_GAS) * (1 / kelvin(TovenHot) - 1 / kelvin(p.Toven)));
    }
    need(tMax > 0, '外层耐受上限时间必须大于 0。');

    const heat = makeHeatState({
      Ri: p.Ri, Ro: p.Ro, N: p.N, kr, rho: p.rho, cp: p.cp,
      h: p.h, coreConv: p.coreConv, hCore: p.hCore,
      Tinit: p.Tinit, Toven: TovenCold, TcoreAir: p.TcoreAir == null ? TovenCold : p.TcoreAir
    });

    const dTspan = TovenCold - p.Tinit;
    const thermalOn = Math.abs(dTspan) > 1e-9;
    const iCore = 0, iOuter = p.N - 1, iMid = Math.round((p.N - 1) / 2);
    const alpha = new Float64Array(p.N).fill(a0);

    const tauDiff = (heat.dr * heat.dr) / Math.max(alphaTh, 1e-16);
    const areaOut = 2 * Math.PI * p.Ro;
    const tauBc = heat.C[p.N - 1] / Math.max(p.h * areaOut, 1e-12);
    let dt = Math.min(30, Math.max(0.25, 0.35 * tauDiff), Math.max(0.25, 2.5 * tauBc));
    const tGuess = Math.max(tIso * 4, tMax * 1.15, thermalOn ? 1.1 * p.Ro * p.Ro / alphaTh : tIso, 3600);
    const tCap = Math.min(Math.max(tGuess, 8 * 3600), 240 * 3600);
    if (tCap / dt > 6000) dt = tCap / 6000;
    if (tCap / dt < 240) dt = tCap / 240;

    let t = 0, step = 0;
    let t90 = thermalOn ? null : 0, t95 = thermalOn ? null : 0;
    let tOuter = a0 >= aT ? 0 : null, tMid = a0 >= aT ? 0 : null, tCore = a0 >= aT ? 0 : null;
    let tCold = a0 >= aT ? 0 : null;
    let dAlphaMax = 0;
    let alphaOuterAtMin = a0, alphaColdAtMin = a0, iColdAtMin = iCore;
    const hist = [{
      t: 0, Tcore: p.Tinit, Tmid: p.Tinit, Touter: p.Tinit, Tcold: p.Tinit,
      aCore: a0, aMid: a0, aOuter: a0, aCold: a0
    }];
    const Tprev = new Float64Array(p.N);
    const aPrevAll = new Float64Array(p.N);

    const minRise = T => {
      if (!thermalOn) return 1;
      let m = (T[0] - p.Tinit) / dTspan;
      for (let i = 1; i < p.N; i++) m = Math.min(m, (T[i] - p.Tinit) / dTspan);
      return m;
    };
    const minAlpha = a => {
      let m = a[0], idx = 0;
      for (let i = 1; i < p.N; i++) if (a[i] < m) { m = a[i]; idx = i; }
      return { m, idx };
    };

    while (t < tCap) {
      Tprev.set(heat.T);
      aPrevAll.set(alpha);
      const aPrevCore = alpha[iCore], aPrevMid = alpha[iMid], aPrevOuter = alpha[iOuter];
      const coldPrev = minAlpha(alpha);
      const tPrev = t;
      const theta = step < 2 ? 1 : 0.5;
      stepHeat(heat, dt, theta);
      t += dt;
      step += 1;
      for (let i = 0; i < p.N; i++) alpha[i] = rk4Alpha(alpha[i], Tprev[i], heat.T[i], dt, kin);

      const coldNow = minAlpha(alpha);
      let aMax = alpha[0];
      for (let i = 1; i < p.N; i++) if (alpha[i] > aMax) aMax = alpha[i];
      dAlphaMax = Math.max(dAlphaMax, aMax - coldNow.m);

      const rise = minRise(heat.T);
      if (t90 == null && rise >= 0.90) t90 = interpTime(tPrev, t, minRise(Tprev), rise, 0.90);
      if (t95 == null && rise >= 0.95) t95 = interpTime(tPrev, t, minRise(Tprev), rise, 0.95);
      if (tOuter == null && alpha[iOuter] >= aT) tOuter = interpTime(tPrev, t, aPrevOuter, alpha[iOuter], aT);
      if (tMid == null && alpha[iMid] >= aT) tMid = interpTime(tPrev, t, aPrevMid, alpha[iMid], aT);
      if (tCore == null && alpha[iCore] >= aT) tCore = interpTime(tPrev, t, aPrevCore, alpha[iCore], aT);
      if (tCold == null && coldNow.m >= aT) {
        tCold = interpTime(tPrev, t, coldPrev.m, coldNow.m, aT);
        const frac = dt > 0 ? (tCold - tPrev) / dt : 1;
        alphaOuterAtMin = aPrevOuter + (alpha[iOuter] - aPrevOuter) * frac;
        alphaColdAtMin = coldPrev.m + (coldNow.m - coldPrev.m) * frac;
        iColdAtMin = coldNow.idx;
      }

      let iColdT = 0, tMinNode = heat.T[0];
      for (let i = 1; i < p.N; i++) if (heat.T[i] < tMinNode) { tMinNode = heat.T[i]; iColdT = i; }
      if (step === 1 || t >= tCap || (hist.length < p.sampleCount && (step % Math.max(1, Math.round((tCap / dt) / p.sampleCount)) === 0))) {
        hist.push({
          t, Tcore: heat.T[iCore], Tmid: heat.T[iMid], Touter: heat.T[iOuter], Tcold: heat.T[iColdT],
          aCore: alpha[iCore], aMid: alpha[iMid], aOuter: alpha[iOuter], aCold: coldNow.m
        });
      }

      const thermalDone = t95 != null;
      const cureDone = tCold != null;
      if (thermalDone && cureDone && t >= Math.max(tCold, tMax) * 1.02) break;
    }

    if (tCold == null) throw new Error('在计算时限内最冷点未达到目标转化率，请提高熟化温度、缩短卷厚或核对实验室基准。');
    if (tCore == null) tCore = tCold;
    if (tOuter == null) tOuter = tCold;
    if (tMid == null) tMid = tCold;
    if (t90 == null) t90 = tCap;
    if (t95 == null) t95 = tCap;

    const tMin = tCold;
    const width = tMax - tMin;
    let tRec = 1.15 * tMin;
    const recOver = tRec > tMax;
    if (recOver) tRec = tMax;
    const closed = tMin > tMax;
    const narrow = !closed && width < 0.15 * tMin;
    const lag = tCold - tIso;
    const dAlphaCold = alphaOuterAtMin - alphaColdAtMin;
    finiteAll([tIso, tOuter, tMid, tCore, tCold, lag, dAlphaMax, tMin, tMax, width, tRec, t90, t95, alphaOuterAtMin, dAlphaCold]);

    return {
      kr, alphaTh, Bi, t90, t95, kin, tIso, tOuter, tMid, tCore, tCold, lag, dAlphaMax, dAlphaCold,
      tMin, tMax, width, tRec, recOver, closed, narrow, alphaOuterAtMin, alphaColdAtMin, iColdAtMin,
      margin: tMax - tMin, hist, Toven: p.Toven, TovenCold, TovenHot, dToven, alphaTarget: aT, iMid, N: p.N
    };
  }

  function hours(sec) { return sec / 3600; }

  function filmK(v) {
    if (v.sub === 'custom') return v.kFilm;
    return FILM_K[v.sub];
  }

  function readModel(v) {
    const tLabS = (v.tUnit === 'min' ? v.tLab / 60 : v.tLab) * 3600;
    const a0 = v.alpha0 / 100;
    const aT = v.alphaT / 100;
    const raw = {
      Ri: v.ri / 1000,
      Ro: v.ro / 1000,
      N: v.nodes,
      dFilm: v.dFilm,
      kFilm: filmK(v),
      dAdh: v.dAdh,
      kAdh: v.kAdh,
      dAir: v.dAir,
      kAir: v.kAir,
      dLiner: v.dLiner,
      kLiner: v.dLiner > 0 ? v.kLiner : 0.15,
      rho: v.rho,
      cp: v.cp,
      h: v.h,
      coreConv: v.core === 'conv',
      hCore: v.core === 'conv' ? v.hCore : 0,
      Tinit: v.tInit,
      Toven: v.tOven,
      dToven: v.dToven,
      EaDeg: v.eaDeg,
      Tlab: v.tLabC,
      tLabS,
      alpha0: a0,
      alphaLab: v.alphaLab / 100,
      alphaTarget: aT,
      model: v.model,
      n: v.nOrder,
      Ea: v.ea,
      m: v.kamalM,
      nKamal: v.kamalN,
      A1: v.kamalA1,
      A2: v.kamalA2,
      E1: v.kamalE1,
      E2: v.kamalE2
    };
    if (v.tmaxMode === 'lab') {
      raw.tMaxLabS = v.tMaxLab * 3600;
      raw.tMaxRefC = v.tMaxRef;
    } else {
      raw.tMaxS = v.tMax * 3600;
    }
    return raw;
  }

  function warningsOf(s, v) {
    const notes = [];
    const actions = [];
    if (s.closed) {
      notes.push('窗口闭合：最冷点达标时间已超过外层耐受上限。');
      actions.push('降低收卷外径', '增大循环风速与对流系数 h', '开启卷芯双向通热风', '适度降低熟化室温度以放宽外层耐受窗口', '提高在线烘箱预固化度 α0');
    } else if (s.narrow) {
      notes.push('窗口过窄：可行宽度不足最冷点达标时间的 15%。');
      actions.push('降低收卷外径', '增大强风循环 h', '开启卷芯双向通热风', '适度降低熟化室温度', '提高在线烘箱预固化度 α0');
    }
    if (s.recOver) notes.push('1.15×tmin 已超过 tmax，建议设定时间被限制在上限。');
    if (v.dAir > 0 && s.kr < 0.08) notes.push('层间气隙使有效径向导热偏低，最冷点热穿透滞后会明显增大。');
    if (s.Bi < 0.2) notes.push('毕渥数较小，卷材整体升温受表面对流限制。');
    if (s.Bi > 5) notes.push('内部导热主导，继续提高循环风速收益有限，建议减卷径或开启卷芯通热风。');
    if (s.dAlphaCold > 0.15) notes.push('达标时刻内外层转化率差 Δα = αouter − αcold 大于 0.15，存在分层或头尾剥离力波动风险。');
    if (v.dToven > 0) notes.push('已按烘房冷点 Toven−ΔT 核算 tmin、按热点 Toven+ΔT 核算 tmax，温场不均匀会压缩可行窗口。');
    if (v.tOven >= 80) notes.push('熟化室温度较高，需同时核对外层黄变、溢胶和基材耐热。');
    notes.push('本模块采用 1D 宽幅中段假设，未计入固化放热，也未计入出室冷却阶段卷芯余热继续熟化。');
    notes.push('仅供工艺机理估算与试验窗口设计参考，不作为生产直接放行或跳过温场实测依据。');
    return { notes, actions };
  }

  const rollcure = {
    id: 'rollcure',
    name: '热固化 · 卷材二次熟化时间窗口',
    group: '干燥排风',
    sign: '◎',
    isNew: true,
    keywords: 'rollcure 卷材 二次熟化 热固化 时间窗口 径向 热穿透 卷芯 冷点 Kamal Arrhenius 熟化室 圆柱 导热 气隙 PET',
    desc: '专用于热固化体系收卷后的二次熟化。由实验室片材热固化温度与时间，结合圆柱卷径向热穿透、层间气隙、可选离型膜和全径向最冷点，给出二次熟化时间窗口。热固化实验室温度和时间到产线烘箱线速与温度，请使用「热固化 · 实验室→产线烘箱线速与温度设定」。UV 光固化请使用「UV 固化 · 实验室能量→产线线速与能量」工具。本模块为 1D 宽幅中段估算，未计入固化放热与出室余热继续熟化，仅供工艺机理估算与试验窗口设计参考，不作为生产直接放行或跳过温场实测依据。',
    fields: [
      num('ri', '卷芯外半径 Ri（外径一半）', 'mm', 45, 5, 400),
      num('ro', '收卷外半径 Ro（外径一半）', 'mm', 175, 10, 800),
      num('nodes', '径向节点数 N（网格点数，默认 41 不用自算）', '', 41, 25, 121, { step: 1 }),
      sel('sub', '基材导热预设', 'pet', [['pet', 'PET 0.15 W/(m·K)'], ['bopp', 'BOPP 0.125'], ['pi', 'PI 0.20'], ['al', '铝箔 200'], ['custom', '自定义']]),
      num('kFilm', '基材导热系数 kfilm', 'W/(m·K)', 0.15, 0.02, 400, { when: v => v.sub === 'custom' }),
      num('dFilm', '基材厚度 δfilm', 'μm', 50, 1, 500),
      num('dAdh', '干胶层厚度（μm）', 'μm', 25, 0, 300),
      num('kAdh', '干胶层导热系数 kadh', 'W/(m·K)', 0.20, 0.02, 5),
      num('dLiner', '离型膜/保护膜厚度', 'μm', 0, 0, 300),
      num('kLiner', '离型膜导热系数', 'W/(m·K)', 0.15, 0.02, 5, { when: v => v.dLiner > 0 }),
      num('dAir', '层间气隙等效厚度 δair', 'μm', 1.5, 0, 30),
      num('kAir', '空气导热系数 kair', 'W/(m·K)', 0.026, 0.01, 0.08),
      num('rho', '卷材综合密度 ρ', 'kg/m³', 1250, 200, 9000),
      num('cp', '综合比热容 cp', 'J/(kg·K)', 1200, 200, 4000),
      num('tInit', '入室初始温度 Tinit', '°C', 25, -20, 120),
      num('tOven', '熟化室温度 Toven', '°C', 50, 0, 180),
      num('dToven', '烘房冷热点温差裕度 ±ΔT', '°C', 0, 0, 15),
      num('h', '外表面对流系数 h', 'W/(m²·K)', 15, 1, 200),
      sel('core', '卷芯边界', 'adiabat', [['adiabat', '卷芯绝热（纸芯/塑料芯）'], ['conv', '卷芯双向通热风']]),
      num('hCore', '卷芯内表面对流系数 hcore', 'W/(m²·K)', 12, 1, 200, { when: v => v.core === 'conv' }),
      sel('model', '固化动力学模型', 'n', [['n', 'n 级 Arrhenius'], ['kamal', 'Kamal–Sourour 自催化']]),
      num('tLabC', '实验室基准温度 Tlab', '°C', 50, 0, 180),
      num('tLab', '实验室片材达标时间 tlab', '', 12, 0.01, 720),
      sel('tUnit', '实验室时间单位', 'h', [['h', '小时 h'], ['min', '分钟 min']]),
      num('alphaT', '目标转化率 αtarget', '%', 90, 5, 99.5),
      num('alphaLab', '实验室起始转化率', '%', 0, 0, 90),
      num('alpha0', '在线烘箱预固化度 α0（%，热固化进熟化室前）', '%', 0, 0, 90),
      num('ea', '表观活化能 Ea', 'kJ/mol', 55, 10, 200, { when: v => v.model === 'n' }),
      num('nOrder', '反应级数 n', '', 1.0, 0.5, 2.5, { when: v => v.model === 'n' }),
      num('kamalM', 'Kamal 指数 m', '', 0.16, 0.01, 2, { when: v => v.model === 'kamal' }),
      num('kamalN', 'Kamal 指数 n', '', 1.56, 0.2, 4, { when: v => v.model === 'kamal' }),
      num('kamalA1', 'Kamal 指前因子 A1', '1/s', 6.6e-5, 1e-12, 1e8, { when: v => v.model === 'kamal' }),
      num('kamalA2', 'Kamal 指前因子 A2', '1/s', 4.6e5, 1e-6, 1e12, { when: v => v.model === 'kamal' }),
      num('kamalE1', 'Kamal 活化能 E1', 'kJ/mol', 2.0, 0.1, 200, { when: v => v.model === 'kamal' }),
      num('kamalE2', 'Kamal 活化能 E2', 'kJ/mol', 60, 5, 200, { when: v => v.model === 'kamal' }),
      sel('tmaxMode', '外层耐受上限口径', 'oven', [['oven', '当前熟化室温度下的耐受时长'], ['lab', '基准温度耐受时长，按 Arrhenius 折算']]),
      num('tMax', '外层耐热/过熟化上限时间 tmax', 'h', 48, 0.05, 720, { when: v => v.tmaxMode === 'oven' }),
      num('tMaxLab', '基准温度下外层耐受时长', 'h', 48, 0.05, 720, { when: v => v.tmaxMode === 'lab' }),
      num('tMaxRef', '耐受时长对应基准温度', '°C', 50, 0, 180, { when: v => v.tmaxMode === 'lab' }),
      num('eaDeg', '外层耐热老化活化能 Ea_deg', 'kJ/mol', 80, 10, 250)
    ],
    calc(v) {
      checked(rollcure, v);
      need(Number.isInteger(v.nodes), '径向节点数须为整数。');
      need(v.ro > v.ri + 1, '收卷外半径须至少比卷芯半径大 1 mm。');
      need(v.alphaT > v.alpha0, '目标转化率须大于在线烘箱预固化度。');
      need(v.alphaT > v.alphaLab, '目标转化率须大于实验室起始转化率。');
      need(v.tOven - v.dToven > 0, '冷点烘温 Toven−ΔT 必须高于 0 °C。');
      const s = solveRollCure(readModel(v));
      const warn = warningsOf(s, v);
      const status = s.closed ? '窗口闭合' : (s.narrow ? '窗口过窄' : '窗口可行');
      const rows = [
        R('有效径向导热系数 kr', F(s.kr, 4), 'W/(m·K)', true),
        R('有效热扩散率 αth', F(s.alphaTh, 8), 'm²/s'),
        R('毕渥数 Bi', F(s.Bi, 3), ''),
        R('最冷点升温至 90% 温差 t90%', F(hours(s.t90), 2), 'h'),
        R('最冷点升温至 95% 温差 t95%', F(hours(s.t95), 2), 'h', true),
        R('理想片材等温熟化时间 tiso', F(hours(s.tIso), 2), 'h'),
        R('卷外层达标时刻 touter', F(hours(s.tOuter), 2), 'h'),
        R('卷中层达标时刻 tmid', F(hours(s.tMid), 2), 'h'),
        R('卷芯内表面达标时刻 tcore', F(hours(s.tCore), 2), 'h'),
        R('最冷点（卷芯/内部冷点）达标时刻 tcold', F(hours(s.tCold), 2), 'h', true),
        R('最冷点热穿透滞后 Δtlag', F(hours(s.lag), 2), 'h', true),
        R('同刻最大转化率差 Δαmax', F(s.dAlphaMax * 100, 2), '%'),
        R('达标时内外转化率差 Δα', F(s.dAlphaCold * 100, 2), '%'),
        R('窗口下限 tmin', F(hours(s.tMin), 2), 'h', true),
        R('窗口上限 tmax', F(hours(s.tMax), 2), 'h', true),
        R('窗口宽度 W', F(hours(s.width), 2), 'h', true),
        R('建议产线设定时间 trec', F(hours(s.tRec), 2), 'h', true),
        R('达标时外层转化率', F(s.alphaOuterAtMin * 100, 2), '%'),
        R('外层耐热余量', F(hours(s.margin), 2), 'h'),
        R('窗口判定', status, '', true)
      ];
      if (v.model === 'n') rows.splice(5, 0, R('反算指前因子 A', F(s.kin.A, 4), '1/s'));
      else rows.splice(5, 0, R('Kamal 实验室标定比例', F(s.kin.scale, 4), ''));
      const formula = [
        'kr： (δfilm+δadh+δliner+δair)/kr = δfilm/kfilm + δadh/kadh + δliner/kliner + δair/kair',
        'ρ cp ∂T/∂t = (1/r) ∂/∂r (r kr ∂T/∂r)',
        '外表面： −kr ∂T/∂r |Ro = h (T(Ro)−Toven)；卷芯绝热或内表面对流',
        'Bi = h (Ro−Ri)/kr ， αth = kr/(ρ cp)',
        v.model === 'n'
          ? 'dα/dt = A exp(−Ea/RT) (1−α)^n ；A 由实验室 (Tlab, tlab, αlab→αtarget) 反算，产线从 α0 起算'
          : 'dα/dt = (k1 + k2 α^m)(1−α)^n ；公开文献参数再按实验室达标时间标定比例',
        'tmin = tcold = 全径向最小转化率达标时刻；绝热芯时 tcold = tcore',
        'trec = 1.15 × tmin 且不超过 tmax ， W = tmax − tmin；ΔT>0 时 tmin 用 Toven−ΔT，tmax 用 Toven+ΔT 与 Ea_deg'
      ].join('\n');
      const note = warn.notes.concat(warn.actions.length ? ['可执行对策：' + warn.actions.join('；') + '。'] : []).join('');
      return {
        rows, formula, note,
        rollcure: {
          hist: s.hist, tMin: s.tMin, tMax: s.tMax, tIso: s.tIso, tCore: s.tCore, tCold: s.tCold,
          closed: s.closed, narrow: s.narrow, alphaTarget: s.alphaTarget, Toven: s.TovenCold,
          actions: warn.actions, status
        }
      };
    },
    renderDetails(box, data) {
      const pack = data.rollcure;
      if (!pack || typeof document === 'undefined') return;
      ensureStyle();
      const wrap = document.createElement('div');
      wrap.className = 'rollcure-panel';
      const banner = document.createElement('div');
      banner.className = 'rollcure-banner ' + (pack.closed ? 'is-closed' : pack.narrow ? 'is-narrow' : 'is-ok');
      banner.textContent = pack.closed
        ? '窗口闭合：最冷点（卷芯/内部冷点）达标时间超过外层耐受上限。' + (pack.actions.length ? ' 对策：' + pack.actions.join('；') + '。' : '')
        : pack.narrow
          ? '窗口过窄：可行宽度不足最冷点达标时间的 15%。' + (pack.actions.length ? ' 对策：' + pack.actions.join('；') + '。' : '')
          : '可行熟化时间窗口已标出。建议设定时间取 1.15×tmin，并核对外层耐热余量。';
      wrap.appendChild(banner);
      wrap.appendChild(chartBlock('径向温度穿透', '时间 / h', '温度 / °C', pack, 'temp'));
      wrap.appendChild(chartBlock('逐层固化转化率与时间窗口', '时间 / h', '转化率 / %', pack, 'alpha'));
      box.appendChild(wrap);
    }
  };

  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function ensureStyle() {
    if (document.getElementById('rollcure-style')) return;
    const s = document.createElement('style');
    s.id = 'rollcure-style';
    s.textContent = '.rollcure-panel{margin-top:14px;display:grid;gap:12px}'
      + '.rollcure-banner{border-radius:10px;padding:10px 12px;font-size:13.5px;line-height:1.55}'
      + '.rollcure-banner.is-ok{background:var(--accent-soft);color:var(--accent-d);border:1px solid var(--line)}'
      + '.rollcure-banner.is-narrow{background:var(--warn-soft,#fff5e5);color:var(--warn,#a05a00);border:1px solid var(--line)}'
      + '.rollcure-banner.is-closed{background:rgba(201,52,47,.12);color:var(--danger,#c9342f);border:1px solid var(--danger,#c9342f)}'
      + '.rollcure-chart{width:100%;overflow:hidden;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:8px 6px 4px}'
      + '.rollcure-chart h3{margin:4px 8px 0;font-size:14px;color:var(--ink)}'
      + '.rollcure-chart svg{display:block;width:100%;height:auto}'
      + '.rollcure-legend{display:flex;flex-wrap:wrap;gap:8px 14px;margin:0 8px 8px;font-size:12px;color:var(--ink2)}';
    document.head.appendChild(s);
  }

  function chartBlock(title, xlab, ylab, pack, kind) {
    const card = document.createElement('div');
    card.className = 'rollcure-chart';
    const h = document.createElement('h3');
    h.textContent = title;
    card.appendChild(h);
    card.appendChild(drawChart(pack, kind, xlab, ylab));
    const legend = document.createElement('div');
    legend.className = 'rollcure-legend';
    const items = kind === 'temp'
      ? [['#d97706', '外层'], ['#2563eb', '中层'], ['#0f766e', '卷芯'], ['#7c3aed', '最冷点（卷芯/内部冷点）'], ['#94a3b8', '熟化室设定']]
      : [['#d97706', '外层'], ['#2563eb', '中层'], ['#0f766e', '卷芯'], ['#7c3aed', '最冷点（卷芯/内部冷点）'], ['#64748b', '目标转化率'], [pack.closed ? '#dc2626' : '#16a34a', pack.closed ? '窗口闭合' : '可行窗口']];
    items.forEach(([color, label]) => {
      const span = document.createElement('span');
      span.innerHTML = '<i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:' + color + ';margin-right:5px"></i>' + label;
      legend.appendChild(span);
    });
    card.appendChild(legend);
    return card;
  }

  function drawChart(pack, kind, xlab, ylab) {
    const W = 640, H = 280, L = 52, Rp = 16, Tp = 16, B = 40;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', kind === 'temp' ? '径向温度穿透曲线' : '逐层固化转化率与时间窗口');
    const ink = cssVar('--ink', '#1b252c');
    const muted = cssVar('--muted', '#74838c');
    const line = cssVar('--line', '#e3e8ea');
    const hist = pack.hist;
    const tMaxH = Math.max(hours(hist[hist.length - 1].t), hours(pack.tMax), hours(pack.tMin), 0.1);
    let yMin, yMax;
    if (kind === 'temp') {
      yMin = Math.min(...hist.map(p => Math.min(p.Tcore, p.Tmid, p.Touter, p.Tcold, pack.Toven)));
      yMax = Math.max(...hist.map(p => Math.max(p.Tcore, p.Tmid, p.Touter, p.Tcold, pack.Toven)));
    } else {
      yMin = 0;
      yMax = 100;
    }
    if (yMax - yMin < 1e-6) { yMin -= 1; yMax += 1; }
    const xOf = tH => L + (W - L - Rp) * (tH / tMaxH);
    const yOf = y => Tp + (H - Tp - B) * (1 - (y - yMin) / (yMax - yMin));
    const ns = 'http://www.w3.org/2000/svg';
    const add = (name, attrs) => {
      const n = document.createElementNS(ns, name);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
      svg.appendChild(n);
      return n;
    };
    add('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' });
    if (kind === 'alpha') {
      const x1 = xOf(hours(pack.tMin)), x2 = xOf(Math.min(hours(pack.tMax), tMaxH));
      add('rect', {
        x: Math.min(x1, x2), y: Tp, width: Math.max(2, Math.abs(x2 - x1)), height: H - Tp - B,
        fill: pack.closed ? 'rgba(220,38,38,.16)' : 'rgba(22,163,74,.18)'
      });
    }
    for (let i = 0; i <= 4; i++) {
      const y = yMin + (yMax - yMin) * i / 4;
      const yy = yOf(y);
      add('line', { x1: L, y1: yy, x2: W - Rp, y2: yy, stroke: line, 'stroke-width': 1 });
      const tx = add('text', { x: L - 6, y: yy + 4, 'text-anchor': 'end', fill: muted, 'font-size': 11 });
      tx.textContent = kind === 'temp' ? y.toFixed(1) : y.toFixed(0);
    }
    for (let i = 0; i <= 4; i++) {
      const tH = tMaxH * i / 4;
      const xx = xOf(tH);
      add('line', { x1: xx, y1: Tp, x2: xx, y2: H - B, stroke: line, 'stroke-width': 1 });
      const tx = add('text', { x: xx, y: H - 18, 'text-anchor': 'middle', fill: muted, 'font-size': 11 });
      tx.textContent = tH.toFixed(1);
    }
    add('line', { x1: L, y1: Tp, x2: L, y2: H - B, stroke: ink, 'stroke-width': 1.2 });
    add('line', { x1: L, y1: H - B, x2: W - Rp, y2: H - B, stroke: ink, 'stroke-width': 1.2 });
    const xl = add('text', { x: (L + W - Rp) / 2, y: H - 4, 'text-anchor': 'middle', fill: muted, 'font-size': 11 });
    xl.textContent = xlab;
    const yl = add('text', { x: 14, y: H / 2, 'text-anchor': 'middle', fill: muted, 'font-size': 11, transform: 'rotate(-90 14 ' + (H / 2) + ')' });
    yl.textContent = ylab;

    const poly = (pts, color, dash) => {
      add('polyline', {
        fill: 'none', stroke: color, 'stroke-width': 2,
        'stroke-dasharray': dash || '',
        points: pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')
      });
    };
    if (kind === 'temp') {
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.Touter)]), '#d97706');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.Tmid)]), '#2563eb');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.Tcore)]), '#0f766e');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.Tcold)]), '#7c3aed', '4 3');
      poly([[xOf(0), yOf(pack.Toven)], [xOf(tMaxH), yOf(pack.Toven)]], '#94a3b8', '5 4');
    } else {
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.aOuter * 100)]), '#d97706');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.aMid * 100)]), '#2563eb');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.aCore * 100)]), '#0f766e');
      poly(hist.map(p => [xOf(hours(p.t)), yOf(p.aCold * 100)]), '#7c3aed', '4 3');
      const yt = yOf(pack.alphaTarget * 100);
      poly([[xOf(0), yt], [xOf(tMaxH), yt]], '#64748b', '5 4');
    }
    return svg;
  }

  function solveRadialProfile(opt) {
    const heat = makeHeatState(opt);
    const nStep = opt.nStep || 800;
    const dt = opt.tEnd / nStep;
    for (let s = 1; s <= nStep; s++) stepHeat(heat, dt, s <= 2 ? 1 : 0.5);
    return { r: heat.r, T: heat.T };
  }

  window.RollCure = {
    effectiveKr, solveRollCure, solveRadialProfile, KAMAL_LIT, FILM_K,
    nOrderIntegral, isoTime
  };

  const SUB_TEMP = { pet: 150, bopp: 110, pi: 250, other: null };

  function arrheniusFactor(eaKJ, tFromC, tToC) {
    return Math.exp((eaKJ * 1000 / R_GAS) * (1 / kelvin(tToC) - 1 / kelvin(tFromC)));
  }

  const thermline = {
    id: 'thermline',
    name: '热固化 · 实验室→产线烘箱线速与温度设定',
    group: '干燥排风',
    sign: '⇄',
    isNew: true,
    keywords: 'thermline 热固化 实验室 产线 烘箱 线速 温度设定 Arrhenius 停留时间 在线固化 二次熟化',
    desc: '把实验室烘箱片材热固化的温度和时间，按 Arrhenius 折算为涂布产线烘箱的线速设定和温度设定。热固化收卷后的卷材二次熟化请使用「热固化 · 卷材二次熟化时间窗口」。本工具只处理热固化在线烘箱，不用于 UV 光固化。',
    fields: [
      num('tLabC', '实验室烘箱温度 Tlab', '°C', 90, 20, 200),
      num('tLab', '实验室固化/烘干时间 tlab', '', 3, 0.05, 600),
      sel('tUnit', '实验室时间单位', 'min', [['min', '分钟 min'], ['s', '秒 s']]),
      num('ea', '表观活化能 Ea', 'kJ/mol', 55, 10, 200),
      num('loven', '烘箱有效总长 Loven', 'm', 30, 1, 200),
      num('fRamp', '升温滞后/无效段占比', '%', 15, 0, 60),
      num('safety', '安全工艺余量系数 S', '', 1.15, 1, 2),
      num('tLine', '产线烘箱温度设定 Tline', '°C', 110, 20, 220),
      num('vTarget', '目标产线线速 vtarget', 'm/min', 25, 0.5, 400),
      num('alphaT', '实验室达标转化率', '%', 90, 50, 99.5),
      sel('sub', '基材耐温口径', 'pet', [['pet', 'PET，常见上限 150 °C'], ['bopp', 'BOPP，常见上限 110 °C'], ['pi', 'PI，常见上限 250 °C'], ['other', '其他/未指定']])
    ],
    calc(v) {
      checked(thermline, v);
      const tLabMin = v.tUnit === 's' ? v.tLab / 60 : v.tLab;
      const Leff = v.loven * (1 - v.fRamp / 100);
      need(Leff > 0, '扣除升温段后的有效烘箱长度必须大于 0。');
      const factor = arrheniusFactor(v.ea, v.tLabC, v.tLine);
      const tReq = tLabMin * factor * v.safety;
      const vMax = Leff / tReq;
      const tDwell = Leff / vMax;
      const tEff = Leff / v.vTarget;
      const ratio = tEff / (tLabMin * v.safety);
      need(ratio > 0, '有效停留时间无效。');
      const tReqK = 1 / (1 / kelvin(v.tLabC) + (R_GAS / (v.ea * 1000)) * Math.log(ratio));
      const tReqC = tReqK - 273.15;
      const kRel = Math.exp((v.ea * 1000 / R_GAS) * (1 / kelvin(v.tLabC) - 1 / kelvin(v.tLine)));
      const aTarget = v.alphaT / 100;
      const alphaLine = 1 - Math.exp(Math.log(1 - aTarget) * (tEff / tLabMin) * kRel);
      finiteAll([tLabMin, Leff, factor, tReq, vMax, tDwell, tEff, tReqC, alphaLine]);
      const notes = [];
      notes.push('表观活化能常见区间：热固胶约 45–75 kJ/mol，水性体系约 40–70 kJ/mol，环氧约 50–80 kJ/mol，须用同配方实测复核。');
      if (alphaLine < 0.90) notes.push('在线烘箱仅完成部分固化，收卷后需进入「热固化 · 卷材二次熟化时间窗口」并可带入此预固化度 α0。');
      const limit = SUB_TEMP[v.sub];
      if (limit != null && tReqC > limit) notes.push('反推烘箱温度超过该基材常见耐温，建议降低目标线速，或保持较低烘箱温度并改走收卷后二次熟化。');
      if (limit != null && v.tLine > limit) notes.push('当前产线烘箱温度设定超过该基材常见耐温，请核对薄膜热变形。');
      notes.push('升温段按无效长度扣除。结果仅供工艺窗口估算，不能代替在线温度与固化度实测。');
      return {
        rows: [
          R('有效烘箱长度 Leff', F(Leff, 2), 'm', true),
          R('Arrhenius 时间倍率', F(factor, 4), ''),
          R('产线所需有效停留时间 treq', F(tReq, 3), 'min', true),
          R('方向 A · 最大允许线速 vmax', F(vMax, 2), 'm/min', true),
          R('方向 A · 实际总停留时间', F(v.loven / vMax, 3), 'min'),
          R('方向 B · 有效停留时间 teff', F(tEff, 3), 'min'),
          R('方向 B · 所需最低烘箱温度 Treq', F(tReqC, 2), '°C', true),
          R('当前设定在线等效固化度 αline', F(Math.max(0, Math.min(0.999, alphaLine)) * 100, 2), '%', true),
          R('建议带入二次熟化的 α0', F(Math.max(0, Math.min(0.999, alphaLine)) * 100, 2), '%')
        ],
        formula: 'Leff = Loven × (1 − framp)\ntreq = tlab × exp[(Ea/R)(1/Tline − 1/Tlab)] × S\nvmax = Leff / treq\n方向 B 由 teff = Leff / vtarget 反解 Treq\nαline 按 n=1 由实验室达标时间标定',
        note: notes.join('')
      };
    }
  };

  const uvline = {
    id: 'uvline',
    name: 'UV 固化 · 实验室能量→产线线速与能量',
    group: '干燥排风',
    sign: '☀',
    isNew: true,
    keywords: 'uvline UV 固化 实验室 能量密度 线速 灯组 功率 汞灯 LED 365 395 氧阻聚',
    desc: '把实验室 UV 固化达标能量密度转化为涂布流水线的线速、能量密度和灯组功率。UV 固化为在线瞬时固化，无需卷材二次熟化。热固化请使用热固化产线反推或卷材二次熟化工具。',
    fields: [
      num('dLab', '实验室达标能量密度 Dlab', 'mJ/cm²', 400, 10, 5000),
      num('iLab', '实验室峰值光强 Ilab', 'mW/cm²', 600, 10, 5000),
      sel('lampLab', '实验室灯型/波段', 'hg365', [['hg365', '汞灯 365 nm'], ['led365', 'LED 365 nm'], ['led395', 'LED 395 nm']]),
      num('nLamp', '产线开启 UV 灯组数 Nlamp', '组', 2, 1, 12, { step: 1 }),
      num('vCal', '标定线速 vcal', 'm/min', 10, 0.5, 200),
      num('dCal', '单灯 100% 功率标定能量密度 Dcal', 'mJ/cm²', 500, 10, 5000),
      num('power', '单灯当前功率开度 P', '%', 80, 1, 100),
      sel('lampLine', '产线灯型/波段', 'hg365', [['hg365', '汞灯 365 nm'], ['led365', 'LED 365 nm'], ['led395', 'LED 395 nm']]),
      num('safety', '工艺安全余量系数 S', '', 1.20, 1, 2),
      num('vTarget', '目标产线线速 vtarget', 'm/min', 20, 0.5, 400)
    ],
    calc(v) {
      checked(uvline, v);
      need(Number.isInteger(v.nLamp), '灯组数须为整数。');
      const dReq = v.dLab * v.safety;
      const vMax = v.nLamp * v.dCal * (v.power / 100) * v.vCal / dReq;
      const dActual = v.nLamp * v.dCal * (v.power / 100) * (v.vCal / v.vTarget);
      const achieve = dActual / dReq * 100;
      const pReq = dReq * v.vTarget / (v.nLamp * v.dCal * v.vCal) * 100;
      const nMin = Math.ceil(dReq * v.vTarget / (v.dCal * (v.power / 100) * v.vCal) - 1e-12);
      const iEst = v.iLab * (v.power / 100);
      finiteAll([dReq, vMax, dActual, achieve, pReq, nMin, iEst]);
      const notes = ['UV 固化为在线瞬时固化，无需卷材二次熟化。'];
      if (pReq > 100) notes.push('当前灯组数在目标线速下能量不足，需增加开灯组数至 ' + nMin + ' 或降速至 ' + F(vMax, 2) + ' m/min。');
      if (v.lampLab !== v.lampLine) notes.push('波段不同，能量值不可 1:1 直接等效，须复核光引发剂吸收光谱。');
      if (v.power < 40 || iEst < v.iLab) notes.push('警惕氧阻聚/表面发粘风险，优先提高单灯功率并减少开灯数或配合氮气保护。');
      if (dActual > 1200 || dReq > 1200) notes.push('总能量偏高，需关注薄膜热变形与冷却辊降温。');
      notes.push('标定能量按线速反比、功率开度和灯组数线性叠加。结果须用产线实测能量复核。');
      return {
        rows: [
          R('产线所需目标能量密度 Dreq', F(dReq, 1), 'mJ/cm²', true),
          R('当前配置最大允许线速 vmax', F(vMax, 2), 'm/min', true),
          R('目标线速下实际能量密度 Dactual', F(dActual, 1), 'mJ/cm²', true),
          R('能量达成率', F(achieve, 1), '%', true),
          R('目标线速所需功率开度 Preq', F(pReq, 1), '%', true),
          R('当前功率下最少开灯组数 Nmin', String(nMin), '组', true),
          R('按功率折算的估算光强', F(iEst, 1), 'mW/cm²')
        ],
        formula: 'Dreq = Dlab × S\nvmax = Nlamp × Dcal × (P%/100) × vcal / Dreq\nDactual = Nlamp × Dcal × (P%/100) × (vcal / vtarget)\nPreq% = Dreq × vtarget / (Nlamp × Dcal × vcal) × 100\nNmin = ceil(Dreq × vtarget / (Dcal × (P%/100) × vcal))',
        note: notes.join('')
      };
    }
  };

  if (!window.CALCS) window.CALCS = [];
  window.CALCS.push(rollcure, thermline, uvline);
  window.CureLine = { thermline, uvline };
  const preferred = ['材料', '涂布头', '干燥排风', '卷绕', '安全环保', '产线', '化学品', '锂电', '工具'];
  const groups = preferred.filter(g => window.CALCS.some(c => c.group === g));
  window.CALCS.forEach(c => { if (groups.indexOf(c.group) < 0) groups.push(c.group); });
  window.CALC_GROUPS = groups;
})();
