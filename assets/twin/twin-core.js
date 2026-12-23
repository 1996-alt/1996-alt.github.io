/* 涂布产线数字孪生核心（纯计算、零依赖、零网络）。
   借鉴「电芯产线数字孪生与节拍优化系统」的指标层与三方案，改为涂布工序口径。
   浏览器: window.Twin；Node: module.exports。不注册 window.CALCS，不改任何现有文件。 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Twin = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var api = {};
  api.VERSION = '1.0.0';

  /* ---------- 基础工具 ---------- */
  function num(x) { return typeof x === 'number' ? x : Number(x); }
  function finite(x) { return isFinite(num(x)); }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
  function cloneStations(list) {
    return (list || []).map(function (s) {
      return {
        id: s.id, name: s.name, enName: s.enName || '',
        cycleTime: num(s.cycleTime), parallelCount: Math.max(1, Math.floor(num(s.parallelCount) || 1)),
        initialWip: Math.max(0, Math.floor(num(s.initialWip) || 0)),
        bufferCapacity: Math.max(1, Math.floor(num(s.bufferCapacity) || 12)),
        minCycleTime: num(s.minCycleTime) > 0 ? num(s.minCycleTime) : 5,
        maxCycleTime: num(s.maxCycleTime) > 5 ? num(s.maxCycleTime) : 120,
        ecrsLowerBound: num(s.ecrsLowerBound), ecrsUpperBound: num(s.ecrsUpperBound),
        accentColor: s.accentColor || '#38bdf8',
        processDescription: s.processDescription || '',
        transferableTaskNote: s.transferableTaskNote || '',
        equipmentNote: s.equipmentNote || ''
      };
    });
  }
  api.cloneStations = cloneStations;

  /* ---------- 默认涂布产线（放卷→涂布→干燥→收卷→分切）---------- */
  api.DEFAULT_STATIONS = [
    { id: 'unwind', index: 0, name: '放卷', enName: 'Unwind', cycleTime: 18, initialWip: 3, bufferCapacity: 12, parallelCount: 1, minCycleTime: 6, maxCycleTime: 60, ecrsLowerBound: 10, ecrsUpperBound: 40, accentColor: '#38bdf8', processDescription: '基材放卷、张力控制与来料扫码', transferableTaskNote: '可承接接带预备、首件目视初检', equipmentNote: '自动化程度高，过快会造成下游托盘积压' },
    { id: 'coating', index: 1, name: '涂布', enName: 'Coating', cycleTime: 30, initialWip: 4, bufferCapacity: 12, parallelCount: 1, minCycleTime: 12, maxCycleTime: 70, ecrsLowerBound: 18, ecrsUpperBound: 48, accentColor: '#22d3ee', processDescription: '模头涂布、湿涂量与面密度在线检测', transferableTaskNote: '换胶、清洗、称胶动作可拆分至上料协同', equipmentNote: '核心工艺工序，节拍受涂布速度与换卷影响' },
    { id: 'drying', index: 2, name: '干燥', enName: 'Drying', cycleTime: 72, initialWip: 8, bufferCapacity: 12, parallelCount: 1, minCycleTime: 30, maxCycleTime: 120, ecrsLowerBound: 40, ecrsUpperBound: 90, accentColor: '#f59e0b', processDescription: '多温区烘箱溶剂蒸发与残留溶剂控制', transferableTaskNote: '烘箱巡检与风量记录可外置，停留时间刚性不可压', equipmentNote: '全线核心瓶颈（72s），停留时间由烘箱长度与线速决定，增设并行烘箱成本高' },
    { id: 'rewind', index: 3, name: '收卷', enName: 'Rewind', cycleTime: 26, initialWip: 3, bufferCapacity: 12, parallelCount: 1, minCycleTime: 8, maxCycleTime: 70, ecrsLowerBound: 16, ecrsUpperBound: 45, accentColor: '#a78bfa', processDescription: '烘干后收卷、张力锥度控制与卷径管理', transferableTaskNote: '换卷纸管预备、标签粘贴可前移', equipmentNote: '受上游干燥满仓影响，长期待料' },
    { id: 'slitting', index: 4, name: '分切', enName: 'Slitting', cycleTime: 24, initialWip: 2, bufferCapacity: 12, parallelCount: 1, minCycleTime: 8, maxCycleTime: 60, ecrsLowerBound: 14, ecrsUpperBound: 42, accentColor: '#2dd4bf', processDescription: '成品分切、毛刺检查与分卷包装', transferableTaskNote: '可承接外观初检与成品分档', equipmentNote: '末端工序，等待上游下料' }
  ].map(function (s) { return cloneStations([s])[0]; });

  /* ---------- 指标层 ---------- */
  api.metrics = function (stations) {
    var t = cloneStations(stations);
    if (!t.length) throw new Error('工序列表为空');
    var totalCt = 0, totalEff = 0, totalOps = 0, totalWip = 0, maxEff = 0, eff = {};
    t.forEach(function (p) {
      var v = Math.max(1, Math.floor(p.parallelCount));
      var e = p.cycleTime / v;
      eff[p.id] = e;
      totalCt += p.cycleTime;
      totalEff += e;
      totalOps += v;
      totalWip += p.initialWip;
      if (e > maxEff) maxEff = e;
    });
    var bottlenecks = t.filter(function (p) { return Math.abs(eff[p.id] - maxEff) < 1e-6; });
    var uph = maxEff > 0 ? 3600 / maxEff : 0;
    var balance = maxEff > 0 ? (totalEff / (t.length * maxEff)) * 100 : 0;
    return {
      totalCycleTime: totalCt,
      totalEffectiveCycleTime: totalEff,
      maxEffectiveCycleTime: maxEff,
      bottleneckStationIds: bottlenecks.map(function (p) { return p.id; }),
      bottleneckNames: bottlenecks.map(function (p) { return p.name; }),
      theoreticalUph: uph,
      theoreticalShiftOutput8h: Math.floor(uph * 8),
      lineBalanceRatePct: balance,
      balanceLossPct: Math.max(0, 100 - balance),
      totalOperators: totalOps,
      uphPerOperator: totalOps > 0 ? uph / totalOps : 0,
      totalInitialWip: totalWip,
      effectiveCycleTimes: eff
    };
  };

  function gain(before, after) {
    var uphGain = before.theoreticalUph > 0 ? (after.theoreticalUph - before.theoreticalUph) / before.theoreticalUph * 100 : 0;
    return { uphGainPct: uphGain, lobGainPctPoints: after.lineBalanceRatePct - before.lineBalanceRatePct };
  }

  function diffActions(beforeList, afterList, noteFn) {
    return beforeList.map(function (p, i) {
      var q = afterList[i];
      return {
        stationId: p.id, stationName: p.name,
        oldCycleTime: p.cycleTime, newCycleTime: q.cycleTime,
        oldParallelCount: p.parallelCount, newParallelCount: q.parallelCount,
        oldEffectiveCt: p.cycleTime / Math.max(1, p.parallelCount),
        newEffectiveCt: q.cycleTime / Math.max(1, q.parallelCount),
        note: noteFn(p, q)
      };
    });
  }

  /* ---------- 方案一：ECRS 工时重分配（总工时守恒）---------- */
  api.planEcrs = function (stations) {
    var t = cloneStations(stations);
    var before = api.metrics(t);
    var n = t.length;
    var sumCt = t.reduce(function (a, p) { return a + p.cycleTime; }, 0);
    var lows = t.map(function (p) {
      return Math.min(p.cycleTime, Math.max(p.minCycleTime, p.ecrsLowerBound || p.minCycleTime));
    });
    var highs = t.map(function (p) {
      return Math.max(p.cycleTime, Math.min(p.maxCycleTime, p.ecrsUpperBound || p.maxCycleTime));
    });
    var lo = Math.min.apply(null, lows), hi = Math.max.apply(null, highs);
    for (var k = 0; k < 60; k++) {
      var mid = (lo + hi) / 2, s = 0;
      for (var j = 0; j < n; j++) s += clamp(mid, lows[j], highs[j]);
      if (s < sumCt) lo = mid; else hi = mid;
    }
    var target = (lo + hi) / 2;
    var ct = t.map(function (p, i) { return Math.round(clamp(target, lows[i], highs[i])); });
    var diff = sumCt - ct.reduce(function (a, v) { return a + v; }, 0);
    var guard = 0;
    while (diff !== 0 && guard < 200) {
      guard++;
      if (diff > 0) {
        var up = -1, upRoom = -1;
        for (var a = 0; a < n; a++) if (ct[a] < highs[a] && (highs[a] - ct[a]) > upRoom) { upRoom = highs[a] - ct[a]; up = a; }
        if (up < 0) break;
        ct[up]++; diff--;
      } else {
        var dn = -1, dnRoom = -1;
        for (var b = 0; b < n; b++) if (ct[b] > lows[b] && (ct[b] - lows[b]) > dnRoom) { dnRoom = ct[b] - lows[b]; dn = b; }
        if (dn < 0) break;
        ct[dn]--; diff++;
      }
    }
    var configs = t.map(function (p, i) {
      return Object.assign({}, p, { cycleTime: ct[i], parallelCount: 1, initialWip: Math.min(p.bufferCapacity, Math.max(2, Math.round(ct[i] / 10))) });
    });
    var after = api.metrics(configs);
    var actions = diffActions(t, configs, function (p, q) {
      var d = q.cycleTime - p.cycleTime;
      return d < 0 ? '剥离 ' + Math.abs(d) + 's 辅助动作（' + (p.transferableTaskNote || '可外置动作') + '）'
        : d > 0 ? '承接上游分流 +' + d + 's 辅助工步，消除待料空等'
          : '维持当前标准作业节拍，已处于均衡带';
    });
    var g = gain(before, after);
    return {
      id: 'ecrs-rebalance', title: '方案一 · ECRS 工时重分配', subtitle: '零新增设备 · 总工时守恒人机协同',
      strategy: 'ecrs', configs: configs, beforeMetrics: before, afterMetrics: after,
      uphGainPct: g.uphGainPct, lobGainPctPoints: g.lobGainPctPoints, actions: actions,
      feasible: true,
      summary: '总工时维持 ' + sumCt + 's，将涂布/干燥可剥离辅助作业重分配；瓶颈由 ' + before.maxEffectiveCycleTime.toFixed(1) + 's 降至 ' + after.maxEffectiveCycleTime.toFixed(1) + 's，平衡率升至 ' + after.lineBalanceRatePct.toFixed(1) + '%。干燥停留时间受设备刚性约束，压缩幅度受限。',
      note: '工程估算：工时重分配需现场动作分解与现场复核，不直接作为现场调参指令。'
    };
  };

  /* ---------- 方案二：瓶颈增机 ---------- */
  api.planParallel = function (stations, extra) {
    var t = cloneStations(stations);
    var budget = clamp(Math.floor(num(extra) || 1), 1, 8);
    var before = api.metrics(t);
    var configs = t.map(function (p) { return Object.assign({}, p); });
    var left = budget;
    while (left > 0) {
      var cand = -1, worst = -1;
      for (var d = 0; d < configs.length; d++) {
        if (configs[d].parallelCount >= 4) continue;
        var e = configs[d].cycleTime / configs[d].parallelCount;
        if (e > worst) { worst = e; cand = d; }
      }
      if (cand < 0) break;
      configs[cand].parallelCount++;
      left--;
    }
    var after = api.metrics(configs);
    var actions = diffActions(t, configs, function (p, q) {
      var dp = q.parallelCount - p.parallelCount;
      return dp > 0 ? '增配 +' + dp + ' 台并行工位（共 ' + q.parallelCount + ' 台），等效节拍由 ' + p.cycleTime + 's 降至 ' + (q.cycleTime / q.parallelCount).toFixed(1) + 's'
        : '维持单机位配置，产能裕度充足';
    });
    var g = gain(before, after);
    return {
      id: 'parallel-' + budget, title: '方案二 · 瓶颈并行增机 (+' + budget + ' 台)', subtitle: '不改变单机工艺节拍 · 突破刚性设备瓶颈',
      strategy: 'parallel', configs: configs, beforeMetrics: before, afterMetrics: after,
      uphGainPct: g.uphGainPct, lobGainPctPoints: g.lobGainPctPoints, actions: actions,
      feasible: true,
      summary: '不压缩单机干燥/涂布刚性时间，优先给瓶颈增配 ' + budget + ' 台并行工位，等效瓶颈降至 ' + after.maxEffectiveCycleTime.toFixed(1) + 's，理论产能 ' + after.theoreticalUph.toFixed(1) + ' 件/h。',
      note: '增机成本与场地/公辅配套需单独核算，见成本测算面板。'
    };
  };

  /* ---------- 方案三：目标产能反推 ---------- */
  api.planTarget = function (stations, targetUph) {
    var t = cloneStations(stations);
    var before = api.metrics(t);
    var goal = clamp(num(targetUph) || 60, 20, 600);
    var takt = 3600 / goal;
    var feasible = true;
    var configs = t.map(function (p) {
      var need = Math.ceil(p.cycleTime / takt);
      if (need > 3) {
        feasible = false;
        return Object.assign({}, p, { parallelCount: 3, cycleTime: Math.max(p.minCycleTime, Math.floor(takt * 3)) });
      }
      return Object.assign({}, p, { parallelCount: Math.max(1, need) });
    });
    var after = api.metrics(configs);
    var actions = diffActions(t, configs, function (p, q) {
      var v = q.cycleTime / q.parallelCount;
      var cur = p.cycleTime / p.parallelCount;
      if (q.parallelCount > p.parallelCount) return '当前 ' + cur.toFixed(1) + 's ＞ 目标节拍 ' + takt.toFixed(1) + 's，扩至 ' + q.parallelCount + ' 并行工位（等效 ' + v.toFixed(1) + 's）';
      if (v <= takt) return '当前 ' + cur.toFixed(1) + 's ≤ 目标节拍 ' + takt.toFixed(1) + 's，无需改造';
      return '需压缩单机节拍至 ' + q.cycleTime + 's（等效 ' + v.toFixed(1) + 's）';
    });
    var g = gain(before, after);
    return {
      id: 'target-' + Math.round(goal), title: '方案三 · 目标产能反推 (' + Math.round(goal) + ' 件/h)',
      subtitle: '目标 Takt Time = ' + takt.toFixed(1) + 's / 件',
      strategy: 'target', configs: configs, beforeMetrics: before, afterMetrics: after,
      uphGainPct: g.uphGainPct, lobGainPctPoints: g.lobGainPctPoints, actions: actions,
      feasible: feasible,
      summary: feasible
        ? '按目标 ' + Math.round(goal) + ' 件/h（节拍 ≤ ' + takt.toFixed(1) + 's）反推，共需 ' + after.totalOperators + ' 个工位，可达 ' + after.theoreticalUph.toFixed(1) + ' 件/h。'
        : '目标 ' + Math.round(goal) + ' 件/h 超出 3 并行 + 最低工艺节拍极限，给出最接近极限的配置（' + after.theoreticalUph.toFixed(1) + ' 件/h）。',
      note: '目标产能反推为线性估算，未考虑换型、良率与设备综合效率 OEE。'
    };
  };

  api.comparePlans = function (stations, opts) {
    opts = opts || {};
    return [api.planEcrs(stations), api.planParallel(stations, opts.extra || 2), api.planTarget(stations, opts.targetUph || 72)].map(function (p) {
      return {
        id: p.id, title: p.title, subtitle: p.subtitle, strategy: p.strategy, feasible: p.feasible,
        configs: p.configs, actions: p.actions, summary: p.summary, note: p.note,
        beforeMetrics: p.beforeMetrics, afterMetrics: p.afterMetrics,
        uphGainPct: p.uphGainPct, lobGainPctPoints: p.lobGainPctPoints
      };
    });
  };

  /* ---------- 离散事件仿真（DES）：按事件时钟推进，非逐秒轮询 ---------- */
  api.simulate = function (stations, opts) {
    opts = opts || {};
    var t = cloneStations(stations);
    if (!t.length) throw new Error('工序列表为空');
    var duration = clamp(num(opts.durationSec) || 3600, 60, 28800);
    var seed = Math.floor(num(opts.seed) || 20261121);
    var jitter = clamp(num(opts.jitter) || 0, 0, 0.5);
    var rng = (function (s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })(seed);
    var n = t.length;
    var now = 0, produced = 0;
    var state = t.map(function (p) {
      return {
        inService: false, produced: 0, busyTime: 0,
        waitParts: p.initialWip, blockedCount: 0, maxQueue: p.initialWip,
        idleTime: 0, lastChange: 0
      };
    });
    var events = [];
    function push(time, fn) { events.push({ t: time, fn: fn }); }
    function ct(i) {
      var base = t[i].cycleTime / Math.max(1, t[i].parallelCount);
      return base * (1 + (jitter ? (rng() * 2 - 1) * jitter : 0));
    }
    function markIdle(i) {
      var s = state[i];
      if (!s.inService) s.idleTime += now - s.lastChange;
      s.lastChange = now;
    }
    function start(i) {
      var s = state[i];
      if (s.inService || s.waitParts <= 0) { markIdle(i); return; }
      s.waitParts--;
      if (s.waitParts > s.maxQueue) s.maxQueue = s.waitParts;
      s.inService = true;
      s.lastChange = now;
      push(now + ct(i), (function (k) { return function () { release(k); }; })(i));
    }
    function release(i) {
      var s = state[i];
      s.busyTime += now - s.lastChange;
      s.produced++;
      s.inService = false;
      s.lastChange = now;
      if (i === n - 1) {
        produced++;
      } else {
        var dn = state[i + 1];
        dn.waitParts++;
        if (dn.waitParts > t[i + 1].bufferCapacity) s.blockedCount++;
        if (dn.waitParts > dn.maxQueue) dn.maxQueue = dn.waitParts;
        if (!dn.inService) push(now, (function (k) { return function () { start(k); }; })(i + 1));
      }
      if (i === 0) {
        // 第一工位原料无限：补一件，保证产出只受下游与自身节拍约束
        s.waitParts++;
      }
      if (s.waitParts > 0) push(now, (function (k) { return function () { start(k); }; })(i));
    }
    for (var i = 0; i < n; i++) push(0, (function (k) { return function () { start(k); }; })(i));
    while (events.length) {
      events.sort(function (a, b) { return a.t - b.t; });
      var ev = events.shift();
      if (ev.t > duration) break;
      now = ev.t;
      ev.fn();
    }
    var span = Math.max(1, now);
    var stats = state.map(function (s, i) {
      return {
        stationId: t[i].id, stationName: t[i].name,
        produced: s.produced,
        utilizationPct: clamp((s.busyTime / span) * 100, 0, 100),
        idlePct: clamp((s.idleTime / span) * 100, 0, 100),
        maxQueue: s.maxQueue, currentQueue: s.waitParts,
        blockedEvents: s.blockedCount
      };
    });
    return {
      durationSec: now, produced: produced,
      actualUph: now > 0 ? produced / now * 3600 : 0,
      simTimeSec: now, seed: seed, jitter: jitter,
      stationStats: stats,
      note: '离散事件仿真：单工位等效节拍=工时/并行数，先到先服务，第一工位原料无限；下游队列超缓冲容量记为一次阻塞事件。结果为仿真估计，非现场承诺。'
    };
  };

  /* ---------- 成本测算 ---------- */
  api.cost = function (stations, params) {
    params = params || {};
    var m = api.metrics(stations);
    function field(k,initial,min=0,max=Infinity){
      const value=params[k]===undefined?initial:params[k];
      if(value==null||String(value).trim()===''||!Number.isFinite(+value)||+value<min||+value>max)
        throw Error('请填写有效的费率、正数线速、幅宽、卷长及 1–24 小时的班次时长。费用可为零。');
      return +value;
    }
    const laborRate=field('laborRate',45),powerRate=field('powerRate',0.8);
    const machineKw=field('machineKw',12),wipCost=field('wipCost',3),overheadRate=field('overheadRate',20);
    const rollLengthM=field('rollLengthM',1000,Number.MIN_VALUE);
    const lineSpeed=field('lineSpeedMPerMin',30,Number.MIN_VALUE),widthM=field('widthM',1,Number.MIN_VALUE);
    const hours=field('hoursPerShift',8,1,24);
    const bySpeed=lineSpeed*60*hours/rollLengthM,byStation=m.theoreticalUph*hours;
    const output=Math.min(bySpeed,byStation);
    if(!Number.isFinite(output)||output<=0)throw Error('无法核算产出，请检查节拍与卷长。');
    var labor = m.totalOperators * laborRate * hours;
    var power = m.totalOperators * machineKw * powerRate * hours * 0.7;
    var wip = m.totalInitialWip * wipCost * hours;
    var overhead = overheadRate * hours;
    var total = labor + power + wip + overhead;
    const perUnit=total/output;
    if(![total,perUnit,perUnit/rollLengthM,perUnit/(rollLengthM*widthM),60/lineSpeed].every(Number.isFinite))throw Error('计算超出范围，请核对输入。');
    return {
      status: '估算', hours: hours, outputUnits: output,
      laborCost: labor, powerCost: power, wipCost: wip, overheadCost: overhead, totalCost: total,
      costPerUnit: perUnit,
      costPerMeter: perUnit / rollLengthM,
      costPerRoll: perUnit,
      costPerSquareMeter: perUnit / (rollLengthM * widthM),
      materialPerMeter: 60/lineSpeed,
      limit: bySpeed<byStation?'线速':'工位节拍',
      formula: [
        '按一件对应一卷，等效卷数取节拍产出和线速 × 班次分钟 ÷ 卷长的较小值',
        '人工 = 并行岗位数 × 工时单价 × 班次小时',
        '能耗 = 并行岗位数 × 单工位功率 × 电价 × 班次小时 × 负载系数0.7',
        'WIP 持有 = 初始在制品 × 单件持有成本 × 小时',
        '每卷成本 = 总成本 ÷ 等效卷数，元/米 = 每卷成本 ÷ 每卷米数'
      ],
      note: '未含胶料/基材/溶剂物料成本、折旧与良率损耗；不含税。用于相对比较，不作报价或财务结算依据。'
    };
  };

  /* ---------- 配置导入导出（不含任何账号、令牌、云端地址）---------- */
  api.exportConfig = function (stations, params) {
    return JSON.stringify({ version: api.VERSION, stations: cloneStations(stations), cost: params || {} }, null, 2);
  };
  api.importConfig = function (text) {
    var o = JSON.parse(text);
    if (!o || !Array.isArray(o.stations) || !o.stations.length) throw new Error('配置缺少 stations 数组');
    var ok = cloneStations(o.stations);
    if (ok.some(function (p) { return !finite(p.cycleTime) || p.cycleTime <= 0; })) throw new Error('节拍必须为大于 0 的数字');
    return { stations: ok, cost: o.cost || {} };
  };

  return api;
});
