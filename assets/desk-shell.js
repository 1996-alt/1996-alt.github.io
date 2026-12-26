/* 两个入口共用左侧导航和产品条件，原有页面继续使用 #tabs 事件。 */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const model = window.CoatingRoute;
  let showingReport=false;
  const groups = [
    ['工作台', [
      ['dashboard','工艺驾驶舱','M3 19a10 10 0 1 1 18 0H3zM12 15l5-7M7 12h.1M12 7h.1'],
      ['projects','工程项目','M3 6h7l2 2h9v12H3zM3 6V4h7l2 2h8v2'],
      ['route', '路线估算', 'M3 5h7v6H3zM14 5h7v14h-7zM3 15h7v4H3z'],
      ['r1desk', '工艺换算与记录', 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M10 16v4']
    ]],
    ['资料', [
      ['kb', '资料检索', 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M16 16l5 5'],
      ['chem', '溶剂与材料', 'M9 3h6M10 3v6L4 19q0 2 2 2h12q2 0 2-2L14 9V3M8 14h8'],
      ['peer', '同行视角', 'M8 4a3 3 0 1 1 0 6 3 3 0 1 1 0-6M2 20v-2a6 5 0 0 1 12 0v2M15 4a3 3 0 0 1 0 6M17 13q5 1 5 7'],
    ]],
    ['计算', [
      ['calc', '计算工具', 'M5 3h14v18H5zM8 7h8M9 11h.5M14 11h.5M9 15h.5M14 15h.5M9 18h.5M14 18h.5'],
      ['selectmix','配方智能选型','M8 3h8M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8'],
      ['compare','配方方案对比','M4 4h6v16H4zM14 4h6v16h-6zM4 10h6M14 14h6'],
      ['optimize','配方成本优化','M12 3v18M17 7c0-4-10-4-10 1s10 2 10 8-10 5-10 1'],
      ['multi','多目标配方优化','M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l9-9m-5 1 4 0v4'],
      ['energy','能耗与综合成本','M14 2L4 14h7l-1 8 10-12h-7z'],
      ['reverse','工艺参数反推','M20 5H9a5 5 0 0 0 0 10h11M15 10l5 5-5 5'],
      ['sensitivity','工艺敏感性分析','M3 5h18M3 12h18M3 19h18M8 3v4m8 3v4m-6 3v4'],
      ['chart', '参数图表', 'M3 3v18h18M7 16l4-6 4 3 6-9']
    ]],
    ['质量', [
      ['quality','质量数据分析','M3 3v18h18M4 14l4-5 4 4 5-7 4 4'],
      ['trace','质量异常追溯','M12 3L2 21h20L12 3zM12 9v5m0 3v.1'],
      ['trend','质量趋势预测','M3 18l6-7 4 3 8-10M15 4h6v6'],
      ['doe','智能试验设计 DOE','M9 3h6m-5 0v7L4 20h16L14 10V3M8 14h8'],
      ['experiment', '试验优化', 'M7 3h10v4H7zM7 5H4v16h16V5h-3M8 14l3 3 5-6'],
      ['evaluate','试验结果评价','M4 3v17h17M7 13l4 3 8-10M15 6h4v4'],
      ['history','历史试验对比','M3 11a9 9 0 1 1 2 7M3 4v7h6m3-5v6l4 2'],
      ['defect', '缺陷宝典', 'M12 4 3 8v12l9-4 9 4V8zM12 4v12']
    ]],
    ['产线', [
      ['twin', '产线孪生', 'M3 21V4h4v9l7-4v4l7-4v12zM7 17h1m3 0h1m3 0h1'],
      ['slot', '狭缝涂布', 'M4 4h16v4l-6 4h-4L4 8zM12 12v3M3 17h18M6 20h12']
    ]],
    ['报告', [['analysis','工艺分析报告','M5 3h10l4 4v14H5zM9 16v-3m3 3V9m3 7v-5'],['report', '路线报告', 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h6']]],
    ['设置', [['admin', '本机数据与备份', 'M12 3C1 3 1 9 12 9S23 3 12 3M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0']]]
  ];
  const icon = d => '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="' + d + '"/></svg>';
  const href = key => 'index.html?view=' + key;
  const projects=window.Projects;
  const labels = {product:'当前产品', substrate:'基材', coating:'涂层体系'};
  byId('deskShell').innerHTML =
    '<aside id="rail" aria-label="工作区导航"><div class="desk-logo"><span>' + icon('M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5') +
    '</span><b>涂布工艺助手</b><button id="closeRail" aria-label="收起导航">×</button></div>' +
    '<nav id="sideNav" aria-label="功能分组">' + groups.map(([label, items]) =>
      '<section><h2>' + label + '</h2>' + items.map(([key, text, d]) =>
        '<a href="' + href(key) + '" data-key="' + key + '">' + icon(d) + text + '</a>').join('') + '</section>').join('') +
    '</nav><div class="rail-meta">公开版 · ' + window.APP_VERSION.date.replaceAll('-', '.') + '</div></aside>' +
    '<div id="shade" hidden></div><header class="context-bar"><div class="wrap context-inside">' +
    '<button id="openRail" aria-controls="rail" aria-expanded="false" aria-label="展开导航">' + icon('M3 5h18M3 12h18M3 19h18') + '</button>' +
    '<div class="context-fields">' + Object.entries(model.choices).map(([key, choices]) =>
      '<label><span>' + labels[key] + '</span><select id="' + key + '" aria-label="' + labels[key] + '">' +
      choices.map(x => '<option>' + x + '</option>').join('') + '</select></label>').join('') +
    '<div class="desk-state"><span>数据状态</span><strong id="dataStatus" role="button" tabindex="0" aria-label="查看数据状态">本机数据</strong></div></div></div></header>';

  // 复用原导航事件，切页时不重新加载工作区。
  const dock=document.createElement('nav');
  dock.id='mobileDock';dock.setAttribute('aria-label','移动工作台');
  const shortcuts=[
    ['dashboard','首页','M3 10l9-7 9 7v10h-6v-7H9v7H3z'],
    ['chem','材料库'],['calc','计算'],['projects','工程'],
    ['admin','我的','M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 6 0 0 1 16 0v2']
  ];
  for(const [key,title,d] of shortcuts){
    const target=byId('sideNav').querySelector('[data-key="'+key+'"]');
    const b=document.createElement('button');b.type='button';b.dataset.page=key;
    b.innerHTML=d?icon(d):target.querySelector('svg').outerHTML;
    b.append(title);
    b.onclick=()=>{
      if(document.body.dataset.view===key){window.scrollTo(0,0);return;}
      target.click();
    };
    dock.append(b);
  }
  byId('deskShell').append(dock);
  const rail = byId('rail'), open = byId('openRail'), shade = byId('shade');
  const small = matchMedia('(max-width: 850px)');
  function menu(value, focus = true) {
    const show = small.matches && value;
    rail.classList.toggle('revealed', show);
    rail.inert = small.matches && !show;
    shade.hidden = !show;
    open.setAttribute('aria-expanded', String(show));
    document.body.classList.toggle('menu-open', show);
    document.querySelectorAll('main,footer,.context-bar,#mobileDock,#pwaDock').forEach(el => el.inert = show);
    if (focus && small.matches) (show ? byId('closeRail') : open).focus({preventScroll:true});
  }
  open.onclick = () => menu(true);
  shade.onclick = byId('closeRail').onclick = () => menu(false);
  small.addEventListener('change', () => menu(false, false));
  document.addEventListener('keydown', e => {
    if (!shade.hidden && e.key === 'Escape') { e.preventDefault(); menu(false); }
  });
  menu(false, false);
  const keys = Object.keys(labels);
  function getContext() { return Object.fromEntries(keys.map(k => [k, byId(k).value])); }
  function setContext(c) { keys.forEach(k => { byId(k).value = c[k]; }); }
  function status(text, warning = false) {
    byId('dataStatus').textContent = text;
    byId('dataStatus').classList.toggle('pending', warning);
  }
  function reflect() {
    if(projects.live()){projects.status();return;}
    byId('dataStatus').title='';
    const { snapshot, error } = model.load();
    if (error) return status('存储异常', true);
    const matches = snapshot && model.sameContext(snapshot.context, getContext());
    const has=Object.keys(window.ProcessLink.shared()).length>1;
    status((matches?'路线已存':'路线未存')+' · '+(has?'工况暂存':'工况未填'),!matches||!has);
  }
  function showStatus(){
    const {add}=window.MaterialLibrary,dlg=add(document.body,'dialog',null,'pl-dialog');
    const {snapshot,error}=model.load();
    add(dlg,'strong','当前产品的数据状态');
    if(projects.live()){
      const m=projects.live();
      add(dlg,'p',m.name+' · '+m.stage+' · '+m.id.slice(0,8));
      const stored=JSON.parse(localStorage.getItem(ProjectModel.prefix+m.id))?.meta;
      if(stored)add(dlg,'p','本机存档 '+new Date(stored.updated).toLocaleString('zh-CN')+' · 第 '+stored.rev+' 版');
      const info=add(dlg,'p');info.dataset.projectStatus='';projects.status();
    }else add(dlg,'p','临时工作区。建档后自动保存当前工程。');
    add(dlg,'button','工程项目').onclick=()=>{dlg.close();window.AnalysisDesk.open('projects');};
    add(dlg,'p',error||(snapshot&&model.sameContext(snapshot.context,getContext())?'路线已保存 · '+new Date(snapshot.generated_at).toLocaleString('zh-CN'):'本机最近的路线快照不属于当前条件或尚未保存。'));
    try{
      const data=window.DecisionModel.trials(model.trialRows(),getContext(),model);
      add(dlg,'p','当前试验 '+data.matched.length+' 条'+(data.matched.length?' · 最近 '+new Date(data.matched.at(-1).time).toLocaleString('zh-CN'):''));
    }catch{add(dlg,'p','试验记录暂不可读。');}
    add(dlg,'button','关闭').onclick=()=>dlg.close();
    dlg.onclose=()=>dlg.remove();dlg.showModal();
  }
  byId('dataStatus').onclick=showStatus;
  byId('dataStatus').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();showStatus();}};
  setContext(model.context());
  reflect();
  keys.forEach(k => byId(k).addEventListener('change', async() => {
    if(projects.live()&&!await projects.leave(getContext())){
      if(projects.live())setContext(projects.live().context);
      return;
    }
    const saved = model.saveContext(getContext());
    reflect();
    document.dispatchEvent(new Event('desk-context'));
    if (!saved) status('未能保存', true);
  }));
  window.Desk = {getContext, setContext, status, reflect};
  function sync() {
    const current = document.body.dataset.view==='route'&&showingReport?'report':document.body.dataset.view;
    if(document.body.dataset.view!=='route')reflect();
    const owner=({kb:'chem',peer:'chem',route:'dashboard',report:'projects',r1desk:'dashboard',slot:'dashboard',twin:'dashboard'})[current]||
      (groups[2][1].some(([k])=>k===current)?'calc':shortcuts.some(([k])=>k===current)?current:'projects');
    for(const b of dock.children){
      if(b.dataset.page===owner)b.setAttribute('aria-current',current===owner?'page':'true');
      else b.removeAttribute('aria-current');
    }
    byId('sideNav').querySelectorAll('a').forEach(a => {
      if (a.dataset.key === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  function tab(key) {
    return Array.from(byId('tabs').querySelectorAll('button[data-view]')).find(b => b.dataset.view === key);
  }
  {
    window.AnalysisDesk.initialize();
    byId('openProjects').onclick=e=>{e.preventDefault();window.AnalysisDesk.open('projects');};
    new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['data-view']});
    const url = new URL(location.href);
    const hashView = /^#view-([a-z0-9]+)$/.exec(url.hash);
    const target = url.searchParams.get('view') || (hashView && hashView[1]) || (!url.search && !url.hash ? 'dashboard' : '');
    if(['route','report'].includes(target)){
      showingReport=target==='report';tab('route').click();
      if(showingReport)window.addEventListener('load',()=>byId('reportCard').scrollIntoView(),{once:true});
    }
    if (['experiment','slot','twin','r1desk',...Object.keys(window.AnalysisDesk.pages)].includes(target)) {
      const button = tab(target);
      if (button) button.click();
    }
    window.addEventListener('pageshow', e => {
      if (e.persisted&&!projects.live()) { setContext(model.context()); reflect(); document.dispatchEvent(new Event('desk-context')); }
    });
  }
  byId('sideNav').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const key = a.dataset.key;
    if (small.matches) menu(false);
    if(key==='route'||key==='report'){
      e.preventDefault();showingReport=key==='report';
      tab('route').click();history.replaceState(null,'',a.href);
      document.dispatchEvent(new Event('route-open'));sync();
      if(showingReport)byId('reportCard').scrollIntoView();else window.scrollTo(0,0);
      return;
    }
    const button = tab(key);
    if (!button) return;
    e.preventDefault();
    button.click();
    const next = new URL(a.href);
    const run = byId('expPlan')?.dataset.run;
    if (!projects.live() && key === 'experiment' && run && !byId('expPlan').hidden) next.searchParams.set('run', run);
    history.replaceState(null, '', next);
    window.scrollTo(0, 0);
  });
  window.addEventListener('hashchange', sync);
  sync();
})();
