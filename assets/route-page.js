(() => {
  'use strict';
  const M = window.CoatingRoute, desk = window.Desk;
  const $ = id => document.getElementById(id);
  const fields = Object.keys(M.fields);
  const outputs = {
    required_speed_m_min: ['需求线速','m/min'],
    wet_flow_ml_min: ['体积流量','mL/min'],
    wet_flow_l_h: ['每小时用量','L/h'],
    wet_flow_kg_h: ['质量流量','kg/h']
  };
  const fmt = n => Math.abs(n) < .0001 && n !== 0 ? n.toExponential(3) : n.toLocaleString('zh-CN', {maximumFractionDigits:4});
  const text = (parent, tag, value, cls) => {
    const node = document.createElement(tag);
    node.textContent = value;
    if (cls) node.className = cls;
    parent.appendChild(node);
    return node;
  };
  const context = () => ({...desk.getContext(), route:$('route').value.trim()});
  const inputs = () => Object.fromEntries(fields.map(key => [key, $(key).valueAsNumber]));
  const current = snap => snap && !!snap.example===demo && M.sameContext(snap.context, context()) && snap.context.route === context().route &&
    fields.every(key => snap.inputs[key] === $(key).valueAsNumber);
  let latest = M.read();
  let report = null;
  const drafts=new Map(),P=window.ProcessLink;
  const project=()=>window.Projects.scope()||JSON.stringify(desk.getContext());
  let currentProject=project(),demo=false;
  window.RouteStudio={capture:()=>({demo,route:$('route').value,values:fields.map(k=>$(k).value)})};
  function remember(){
    if(currentProject.startsWith('{'))drafts.set(currentProject,window.RouteStudio.capture());
  }
  function restoreProject(){
    const next=project();
    if(next===currentProject)return;
    remember();currentProject=next;
    latest=M.read();
    const draft=window.Projects.data()?.state.routeDraft||drafts.get(next);
    if(draft){
      $('route').value=draft.route;demo=draft.demo;
      fields.forEach((k,i)=>$(k).value=draft.values[i]);
    }else if(latest&&M.sameContext(latest.context,desk.getContext()))fill(latest);
    else{
      demo=false;$('route').value='ROUTE-001';
      fields.forEach(k=>$(k).value=M.fields[k][2]);
    }
  }
  for (const [key, [label, unit, defaultValue, max]] of Object.entries(M.fields)) {
    const field = text($('routeInputs'), 'label', label);
    text(field, 'span', unit);
    const input = document.createElement('input');
    Object.assign(input, {id:key, type:'number', inputMode:'decimal', step:'any', required:true, value:defaultValue});
    input.setAttribute('aria-label', label);
    if (max) input.max = max;
    field.appendChild(input);
  }
  function fill(snap) {
    demo=!!snap.example;
    $('route').value = snap.context.route;
    fields.forEach(key => $(key).value = snap.inputs[key]);
  }
  function renderResults(results) {
    $('liveValues').replaceChildren();
    for (const [k, [label, unit]] of Object.entries(outputs)) {
      const row = text($('liveValues'), 'div', '');
      text(row, 'span', label);
      text(row, 'strong', results ? fmt(results[k]) : '—');
      text(row, 'small', unit);
    }
  }
  function renderReport(snapshot) {
    const parent = $('reportBody');
    const trials = M.linkedTrials(snapshot.run_id).filter(r=>M.sameContext(r.context||r.plan?.context,snapshot.context));
    if(snapshot.example)text(parent,'p','含示例参数，仅供演示。');
    const when = new Date(snapshot.generated_at).toLocaleString('zh-CN', {hour12:false});
    const c = snapshot.context;
    text(parent, 'h3', [c.route, c.product, c.substrate, c.coating].join(' · '));
    text(parent, 'p', '估算时间 ' + when + '　' + snapshot.formula_version, 'route-note');
    const details = text(parent, 'dl', '', 'report-stats');
    for (const [key, [label,unit]] of Object.entries({...M.fields, ...outputs})) {
      const item = text(details, 'div', '');
      text(item,'dt',label);
      text(item,'dd', fmt(snapshot.inputs[key] ?? snapshot.results[key]) + ' ' + unit);
    }
    text(parent, 'h3', '关联试验（' + trials.length + '）');
    if (!trials.length) text(parent, 'p', '还没有关联试验。从上方带入参数并保存试验后，此处会列出对应批次。', 'route-note');
    const names = {stable:'稳定',unstable:'失稳',retest:'待复测'};
    for (const r of trials.slice().reverse()) {
      const entry = text(parent, 'article', '', 'trial-entry');
      text(entry, 'b', r.batch + ' · ' + (names[r.status] || '待确认'));
      text(entry, 'small', '  ' + new Date(r.time).toLocaleString('zh-CN', {hour12:false}));
      text(entry, 'p', '线速 ' + r.speed + ' m/min　流量 ' + r.flow + ' mL/min　幅宽 ' + r.width + ' mm　间隙 ' +
        r.gap + ' μm　湿厚 ' + r.wet + ' μm　干面密度 ' + r.dry + ' g/m²　缺陷率 ' + r.defect + '%');
      if (r.note) text(entry, 'p', r.note);
    }
    report = {
      workbench:snapshot, trials, quality_source:'index.html?view=experiment',
      defect_source:'index.html?view=defect', disclaimer:'仅用于工程估算和试验复盘，现场应用前须复核。'
    };
  }
  function refresh() {
    const {snapshot, error} = M.load();
    const superseded = snapshot?.run_id !== latest?.run_id;
    const ready = current(snapshot) && !superseded;
    $('calcError').textContent = '';
    $('estimate').querySelectorAll('[aria-invalid]').forEach(n => n.removeAttribute('aria-invalid'));
    $('route').removeAttribute('aria-invalid');
    $('toTrial').disabled = !ready;
    $('savedActions').hidden = !snapshot;
    $('restore').hidden = !!ready;
    $('reportBody').replaceChildren();
    report = null;
    let estimate;
    try { estimate = M.calculate(inputs()); } catch (_) { estimate = null; }
    renderResults(estimate);
    $('nextAction').textContent = ready ? '已保存。可将四项估算值带入试验，按实际情况调整。' :
      !estimate ? '请检查生产条件。' : '当前为预览值。计算并保存后可带入试验。';
    let message = error || (superseded ? '本机快照已在另一页面变更，请恢复条件或重新计算。' :
      snapshot ? '条件已变更。重新计算或恢复保存的条件后可查看报告。' : '计算并保存后，将生成包含生产条件和估算结果的报告。');
    if (ready) {
      try { renderReport(snapshot); message = ''; }
      catch (_) { message = '试验记录无法读取，已暂停导出。请检查本机数据。'; }
    }
    $('reportMessage').textContent = message;
    $('exportReport').disabled = $('printReport').disabled = !report;
    const d=P.derive(P.shared());
    $('routeHint').textContent=(demo?'含示例工况，仅供演示。':'')+'路线独立试算。'+(d.width||d.film||d.rho?'可带入全局值 · '+[d.width&&d.width+' mm',d.film&&fmt(d.film)+' µm',d.rho&&d.rho+' kg/L'].filter(Boolean).join(' · '):'尚无可带入的全局参数。');
    if(document.body.dataset.view==='route'&&!window.Projects.live())desk.status(error?'存储异常':ready?'路线已保存':'路线待保存',!ready);
  }
  function calculate(e) {
    e.preventDefault();
    refresh();
    try {
      const c = context();
      if (!c.route) throw Object.assign(new Error('请填写工艺路线编号'), {field:'route'});
      const values = inputs();
      const results = M.calculate(values);
      const saved=M.read();
      if (!current(latest) || latest?.run_id !== saved?.run_id) {
        if(saved&&!M.sameContext(saved.context,c)&&!confirm('本机仅保存最近一条路线。替换 '+[saved.context.product,saved.context.substrate,saved.context.coating,saved.context.route].join(' · ')+' 的快照？已关联的试验保留。'))return;
        const snapshot = {
          run_id: crypto.randomUUID(), formula_version:'CAP-2', context:c, inputs:values,
          results, example:demo, generated_at:new Date().toISOString(),
          note:'按月计划工时与开机率折算，不含额外换型损失和不良品。'
        };
        M.save(snapshot);
        latest = snapshot;
      }
      M.saveContext(desk.getContext());
      window.AnalysisDesk.routeChanged(false);
      refresh();
    } catch (err) {
      $('calcError').textContent = err.message;
      if (err.field) {
        $(err.field).setAttribute('aria-invalid','true');
        $(err.field).focus();
      }
    }
  }
  $('estimate').onsubmit = calculate;
  function changed(){
    window.AnalysisDesk.routeChanged(!current(M.read()));
    refresh();
  }
  $('estimate').oninput = $('route').oninput = changed;
  document.addEventListener('desk-context',()=>{restoreProject();refresh();});
  document.addEventListener('route-open',refresh);
  document.addEventListener('global-updated',refresh);
  $('routeTools').onclick=()=>document.querySelector('#sideNav [data-key="calc"]').click();
  $('pullProcess').onclick=()=>{
    const g=P.shared(),d=P.derive(g);
    const changes=[['width_m',d.width/1000],['wet_thickness_um',d.film],['density_kg_l',d.rho]].filter(([,x])=>x>0);
    if(!changes.length){P.edit();return;}
    if(!confirm(changes.map(([k,v])=>M.fields[k][0]+' '+$(k).value+' → '+fmt(v)+' '+M.fields[k][1]).join('\n')+'\n仅更新所列字段，月产能和工时不变。'))return;
    for(const [k,v] of changes)$(k).value=v;
    demo=!!g.trialDemo||demo&&changes.length<3;changed();
  };
  $('pushRoute').onclick=()=>{
    try{
      const v=inputs(),r=M.calculate(v);
      P.edit({width:v.width_m*1000,speed:r.required_speed_m_min,basis:'film',amount:v.wet_thickness_um,rho:v.density_kg_l,trialDemo:demo||undefined},'带入路线估算线速、幅宽、湿膜和湿液密度。月目标不替代订单面积，请核对配方及其他保留值。');
    }catch(e){$('calcError').textContent=e.message;}
  };
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', event => {
    if (event.key === M.KEY || event.key === M.TRIALS) refresh();
  });
  $('restore').onclick = () => {
    latest = M.read();
    if (latest) {
      if(!M.sameContext(latest.context,desk.getContext())&&!confirm('切换至已存路线的产品条件 '+[latest.context.product,latest.context.substrate,latest.context.coating].join(' · ')+'？'))return;
      desk.setContext(latest.context);
      document.dispatchEvent(new Event('desk-context'));
      fill(latest);
      window.AnalysisDesk.routeChanged(false);
      M.saveContext(desk.getContext());
    }
    refresh();
  };
  $('clearDraft').onclick = () => {
    const s = M.read();
    if (!s || !confirm('移除最近的路线快照 '+[s.context.product,s.context.substrate,s.context.coating,s.context.route].join(' · ')+'？试验历史将保留，当前报告将不可用。')) return;
    try { if(window.Projects.live())window.Projects.savePart('route',null);else localStorage.removeItem(M.KEY); latest = null; refresh(); }
    catch (_) { $('reportMessage').textContent = '移除失败，请检查浏览器存储权限。'; }
  };
  $('toTrial').onclick = () => {
    refresh();
    if (!$('toTrial').disabled) window.TrialStudio.open(latest);
  };
  async function readyReport(){
    try {
      const saved=await window.Projects.ensureSaved();
      window.Projects.verifySaved(saved);
      refresh();
      return !!report && document.body.dataset.view==='route';
    } catch(e) {
      $('reportMessage').textContent='请先完成工程保存。'+e.message;
      return false;
    }
  }
  $('printReport').onclick = async () => { if (await readyReport()) window.print(); };
  $('exportReport').onclick = async () => {
    if (!await readyReport()) return;
    const a = document.createElement('a');
    const blob = new Blob([JSON.stringify({...report, exported_at:new Date().toISOString()}, null, 2)], {type:'application/json'});
    a.href = URL.createObjectURL(blob);
    a.download = 'coating-report-' + latest.run_id.slice(0,8) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  if (latest&&M.sameContext(latest.context,desk.getContext())) fill(latest);
  refresh();
})();
