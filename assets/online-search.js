/* V17.12.0 联网全面搜索与在线公开物性直查。远端文本一律 textContent 渲染，不编造未返回的物性。 */
(() => {
  'use strict';
  const STORE = 'coating.online.custom.v1712';
  const TIMEOUT_MS = 10000;
  const CAS_RE = /\b\d{2,7}-\d{2}-\d\b/;
  const CJK_RE = /[\u3400-\u9fff]/;
  const PROP_HEADINGS = [
    ['沸点', /^(Boiling Point|沸点)$/i],
    ['闪点', /^(Flash Point|闪点)$/i],
    ['密度', /^(Density|密度|Relative Density)$/i],
    ['蒸气压', /^(Vapor Pressure|Vapour Pressure|蒸气压)$/i],
    ['黏度', /^(Viscosity|黏度|粘度)$/i],
    ['溶解性', /^(Solubility|溶解性|溶解度)$/i]
  ];
  let inflight = null;
  let seq = 0;
  let lastQuery = '';
  let lastRecord = null;

  const $ = id => (typeof document === 'undefined' ? null : document.getElementById(id));
  function add(host, tag, text, cls) {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    host.appendChild(e);
    return e;
  }
  function safeHttps(url) {
    try {
      const u = new URL(String(url || ''), 'https://invalid.invalid');
      if (u.protocol !== 'https:') return '';
      if (!u.hostname || u.hostname === 'invalid.invalid') return '';
      return u.href;
    } catch {
      return '';
    }
  }
  function link(host, text, url) {
    const href = safeHttps(url);
    if (!href) return null;
    const a = add(host, 'a', String(text || href) + ' ↗');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.referrerPolicy = 'no-referrer';
    return a;
  }
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.tid);
    toast.tid = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function clip(text, n) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function hasCjk(q) {
    return CJK_RE.test(String(q || ''));
  }
  function online() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function readStore() {
    try {
      const raw = globalThis.localStorage?.getItem(STORE);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(x => x && x.id && x.name) : [];
    } catch {
      return [];
    }
  }
  function writeStore(list) {
    try {
      globalThis.localStorage?.setItem(STORE, JSON.stringify(list.slice(0, 200)));
      return true;
    } catch {
      return false;
    }
  }
  function toRow(item) {
    const kv = Array.isArray(item.kv) ? item.kv.filter(x => Array.isArray(x) && x[0] && x[1] != null) : [];
    const url = safeHttps(item.url) || 'https://pubchem.ncbi.nlm.nih.gov/';
    return {
      id: item.id,
      kind: '本机联网收藏',
      name: String(item.name),
      alias: String(item.alias || item.en || ''),
      cas: String(item.cas || ''),
      mfr: '本机联网收藏',
      cat: '公开物性',
      use: '联网实时查询后保存到本机，未入官方离线库。',
      limit: '联网实时查询 · 未入官方离线库。物性以当时接口返回原文为准，计算前请复核当批 SDS / TDS。',
      properties: kv.slice(0, 3).map(([k, v]) => k + ' ' + v).join(' · '),
      kv,
      source: String(item.source || 'PubChem'),
      url,
      customOnline: true,
      rho: Number.isFinite(item.rho) ? item.rho : undefined,
      mw: Number.isFinite(item.mw) ? item.mw : undefined,
      bp: item.bp || undefined
    };
  }
  function customRows() {
    return readStore().map(toRow);
  }
  function remove(id) {
    const next = readStore().filter(x => x.id !== id);
    writeStore(next);
    if (typeof document !== 'undefined') {
      const q = $('chemQ');
      if (q) q.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function abortInflight() {
    if (inflight) {
      try { inflight.abort(); } catch {}
      inflight = null;
    }
  }
  async function getJson(url, signal) {
    const href = safeHttps(url);
    if (!href) throw new Error('blocked');
    const res = await fetch(href, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  function wikiSearchUrl(q) {
    return 'https://zh.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
      encodeURIComponent(q) + '&gsrlimit=1&prop=extracts|pageprops|langlinks&lllang=en&exintro=1&explaintext=1&exchars=480&format=json&origin=*';
  }
  function wikidataSearchUrl(q) {
    return 'https://www.wikidata.org/w/api.php?action=wbsearchentities&search=' +
      encodeURIComponent(q) + '&language=zh&uselang=zh&limit=3&format=json&origin=*';
  }
  function wikidataEntityUrl(id) {
    return 'https://www.wikidata.org/w/api.php?action=wbgetentities&ids=' +
      encodeURIComponent(id) + '&props=labels|claims|sitelinks&languages=zh|en&format=json&origin=*';
  }
  function pubchemPropUrl(q) {
    return 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/' + encodeURIComponent(q) +
      '/property/Title,MolecularFormula,MolecularWeight,IUPACName,CanonicalSMILES,InChIKey,XLogP/JSON';
  }
  function pubchemViewUrl(cid) {
    return 'https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/' + encodeURIComponent(cid) +
      '/JSON/?heading=Chemical+and+Physical+Properties';
  }
  function pubchemSynUrl(cid) {
    return 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/' + encodeURIComponent(cid) + '/synonyms/JSON';
  }
  function pubchemPage(cid) {
    return 'https://pubchem.ncbi.nlm.nih.gov/compound/' + encodeURIComponent(cid);
  }

  function firstPage(data) {
    const pages = data?.query?.pages;
    if (!pages) return null;
    return Object.values(pages).find(p => p && p.pageid && !p.missing) || null;
  }
  function claimText(claims, pid) {
    const list = claims?.[pid];
    if (!Array.isArray(list)) return '';
    for (const c of list) {
      const v = c?.mainsnak?.datavalue?.value;
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (v && typeof v.text === 'string' && v.text.trim()) return v.text.trim();
    }
    return '';
  }
  async function bridgeChinese(q, signal) {
    const out = { zh: q, en: '', cas: '', extract: '', wikiUrl: '', wikiTitle: '', source: '' };
    try {
      const wiki = await getJson(wikiSearchUrl(q), signal);
      const page = firstPage(wiki);
      if (page) {
        out.wikiTitle = page.title || q;
        out.extract = clip(page.extract || '', 480);
        out.wikiUrl = 'https://zh.wikipedia.org/wiki/' + encodeURIComponent(String(page.title || q).replace(/ /g, '_'));
        out.source = '中文维基百科';
        const en = (page.langlinks || []).find(x => x.lang === 'en');
        if (en?.['*']) out.en = en['*'];
        const casHit = CAS_RE.exec(page.extract || '');
        if (casHit) out.cas = casHit[0];
      }
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
    }
    try {
      const wd = await getJson(wikidataSearchUrl(q), signal);
      const hit = (wd?.search || [])[0];
      if (hit?.id) {
        const ent = await getJson(wikidataEntityUrl(hit.id), signal);
        const entity = ent?.entities?.[hit.id];
        if (entity) {
          out.zh = entity.labels?.zh?.value || hit.label || out.zh;
          out.en = out.en || entity.labels?.en?.value || hit.label || '';
          out.cas = out.cas || claimText(entity.claims, 'P231');
          if (!out.extract && hit.description) out.extract = clip(hit.description, 240);
          if (!out.wikiUrl && entity.sitelinks?.zhwiki?.title) {
            out.wikiTitle = entity.sitelinks.zhwiki.title;
            out.wikiUrl = 'https://zh.wikipedia.org/wiki/' + encodeURIComponent(entity.sitelinks.zhwiki.title.replace(/ /g, '_'));
            out.source = out.source || '中文维基百科';
          }
          if (!out.en && entity.sitelinks?.enwiki?.title) out.en = entity.sitelinks.enwiki.title;
          out.wikidataUrl = 'https://www.wikidata.org/wiki/' + encodeURIComponent(hit.id);
          out.source = out.source || 'Wikidata';
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
    }
    return out;
  }

  function collectStrings(node, bag) {
    if (node == null) return;
    if (typeof node === 'string') {
      const t = node.trim();
      if (t) bag.push(t);
      return;
    }
    if (Array.isArray(node)) {
      for (const x of node) collectStrings(x, bag);
      return;
    }
    if (typeof node !== 'object') {
      if (typeof node === 'number' && Number.isFinite(node)) bag.push(String(node));
      return;
    }
    if (node.StringWithMarkup) collectStrings(node.StringWithMarkup, bag);
    if (node.String != null) collectStrings(node.String, bag);
    if (node.Number != null) collectStrings(node.Number, bag);
    if (node.Value) collectStrings(node.Value, bag);
    if (node.Information) collectStrings(node.Information, bag);
  }
  function walkSections(section, found) {
    if (!section) return;
    const list = Array.isArray(section) ? section : [section];
    for (const sec of list) {
      const heading = String(sec?.TOCHeading || '');
      for (const [label, re] of PROP_HEADINGS) {
        if (re.test(heading) && !found[label]) {
          const bag = [];
          collectStrings(sec.Information, bag);
          const text = clip(bag.filter(Boolean).slice(0, 4).join('；'), 400);
          if (text) found[label] = text;
        }
      }
      if (sec?.Section) walkSections(sec.Section, found);
    }
  }
  function extractViewProps(data) {
    const found = {};
    walkSections(data?.Record?.Section, found);
    return found;
  }
  function casFromSynonyms(data) {
    const syn = data?.InformationList?.Information?.[0]?.Synonym || [];
    for (const s of syn) {
      const m = CAS_RE.exec(String(s || ''));
      if (m) return m[0];
    }
    return '';
  }
  function parseDensity(text) {
    const s = String(text || '');
    const m = s.match(/(-?\d+(?:\.\d+)?)\s*(g\s*\/\s*c(?:m3|m³)|g\/ml|kg\/m(?:3|³))?/i);
    if (!m) return null;
    let n = Number(m[1]);
    if (!Number.isFinite(n) || n <= 0) return null;
    const unit = (m[2] || '').toLowerCase();
    if (unit.includes('kg')) n = n / 1000;
    if (n < 0.05 || n > 30) return null;
    return n;
  }
  function parseMw(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  async function queryPubchem(q, signal) {
    let props;
    try {
      props = await getJson(pubchemPropUrl(q), signal);
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      return null;
    }
    const row = props?.PropertyTable?.Properties?.[0];
    if (!row?.CID) return null;
    const cid = row.CID;
    const [view, syn] = await Promise.all([
      getJson(pubchemViewUrl(cid), signal).catch(e => { if (e?.name === 'AbortError') throw e; return null; }),
      getJson(pubchemSynUrl(cid), signal).catch(e => { if (e?.name === 'AbortError') throw e; return null; })
    ]);
    const extracted = view ? extractViewProps(view) : {};
    const cas = casFromSynonyms(syn) || (CAS_RE.test(q) ? q : '');
    return {
      cid,
      title: row.Title || '',
      formula: row.MolecularFormula || '',
      mw: parseMw(row.MolecularWeight),
      mwText: row.MolecularWeight != null ? String(row.MolecularWeight) : '',
      iupac: row.IUPACName || '',
      smiles: row.CanonicalSMILES || '',
      inchikey: row.InChIKey || '',
      xlogp: row.XLogP != null ? String(row.XLogP) : '',
      cas,
      extracted,
      viewReturned: !!view,
      url: pubchemPage(cid)
    };
  }

  function missing(label) {
    return [label, '接口未返回'];
  }
  function buildRecord(query, bridge, chem) {
    const kv = [];
    const nameZh = bridge?.zh || (hasCjk(query) ? query : '');
    const nameEn = chem?.title || bridge?.en || '';
    const name = nameZh || nameEn || query;
    const cas = chem?.cas || bridge?.cas || (CAS_RE.test(query) ? query : '');
    if (nameZh) kv.push(['中文名', nameZh]);
    if (nameEn) kv.push(['英文名', nameEn]);
    kv.push(cas ? ['CAS', cas] : missing('CAS'));
    kv.push(chem?.formula ? ['分子式', chem.formula] : missing('分子式'));
    kv.push(chem?.mwText ? ['分子量', chem.mwText + ' g/mol'] : missing('分子量'));
    if (chem?.iupac) kv.push(['IUPAC 名', chem.iupac]);
    if (chem?.smiles) kv.push(['Canonical SMILES', chem.smiles]);
    if (chem?.inchikey) kv.push(['InChIKey', chem.inchikey]);
    if (chem?.xlogp) kv.push(['XLogP', chem.xlogp]);
    for (const [label] of PROP_HEADINGS) {
      const val = chem?.extracted?.[label];
      kv.push(val ? [label, val] : missing(label));
    }
    if (bridge?.extract) kv.push(['百科摘要', bridge.extract]);
    const rho = parseDensity(chem?.extracted?.['密度']);
    const bp = chem?.extracted?.['沸点'] || '';
    const id = 'online-' + (chem?.cid || cas || name).toString().replace(/[^\w.-]+/g, '_').slice(0, 80);
    return {
      id,
      query,
      name,
      alias: [nameEn, cas].filter(Boolean).join(' / '),
      en: nameEn,
      zh: nameZh,
      cas,
      kv,
      rho,
      mw: chem?.mw || null,
      bp,
      cid: chem?.cid || null,
      source: chem ? 'PubChem' : (bridge?.source || '公开接口'),
      url: chem?.url || bridge?.wikiUrl || 'https://pubchem.ncbi.nlm.nih.gov/',
      wikiUrl: bridge?.wikiUrl || '',
      wikidataUrl: bridge?.wikidataUrl || '',
      extract: bridge?.extract || '',
      foundChem: !!chem,
      foundBridge: !!(bridge && (bridge.en || bridge.cas || bridge.extract || bridge.wikiUrl))
    };
  }

  function externalLinks(q) {
    const query = String(q || '').trim();
    const pdf = query + ' (TDS OR SDS) filetype:pdf';
    return [
      ['公开 TDS / SDS（Bing）', 'https://www.bing.com/search?q=' + encodeURIComponent(pdf)],
      ['公开 TDS / SDS（百度）', 'https://www.baidu.com/s?wd=' + encodeURIComponent(query + ' TDS SDS')],
      ['公开 TDS / SDS（Google）', 'https://www.google.com/search?q=' + encodeURIComponent(pdf)],
      ['PubChem 化合物检索', 'https://pubchem.ncbi.nlm.nih.gov/#query=' + encodeURIComponent(query)],
      ['NIST Chemistry WebBook', 'https://webbook.nist.gov/cgi/cbook.cgi?Name=' + encodeURIComponent(query) + '&Units=SI'],
      ['ECHA 化学品安全', 'https://echa.europa.eu/search-for-chemicals?p_p_id=disssimplesearch_WAR_disssearchportlet&p_p_lifecycle=0&_disssimplesearch_WAR_disssearchportlet_searchOccurred=true&_disssimplesearch_WAR_disssearchportlet_sskeyword=' + encodeURIComponent(query)],
      ['GESTIS 化学品安全', 'https://gestis-database.dguv.de/search?query=' + encodeURIComponent(query)],
      ['SpecialChem 涂料与胶黏剂牌号库', 'https://www.specialchem.com/search?q=' + encodeURIComponent(query)]
    ];
  }
  function renderLinks(host, q) {
    const box = add(host, 'div', null, 'online-links');
    add(box, 'strong', '权威外链检索');
    const row = add(box, 'div', null, 'online-link-row');
    for (const [title, url] of externalLinks(q)) link(row, title, url);
    return box;
  }

  function panelHost() {
    return $('chemPanel');
  }
  function ensurePanel() {
    const host = panelHost();
    if (!host) return null;
    let box = $('onlineSearchPanel');
    if (!box) {
      box = document.createElement('div');
      box.id = 'onlineSearchPanel';
      box.className = 'online-panel';
      host.appendChild(box);
    } else if (box.parentNode !== host) {
      host.appendChild(box);
    }
    return box;
  }
  function clearPanel() {
    const box = $('onlineSearchPanel');
    if (box) box.replaceChildren();
  }

  function renderOffline(box, q) {
    box.replaceChildren();
    const card = add(box, 'article', null, 'online-card online-offline');
    add(card, 'strong', '当前处于断网离线模式，仅展示本地离线库；联网后可在线查询 PubChem 与公开 TDS');
    if (q) renderLinks(card, q);
  }
  function renderFallback(box, q) {
    const card = add(box, 'article', null, 'online-card online-fallback');
    add(card, 'strong', '本地 ' + ((window.MaterialLibrary && MaterialLibrary.rows && MaterialLibrary.rows.length) || 0) + ' 条离线库未找到『' + q + '』');
    add(card, 'p', '可立即联网查询 PubChem 公开物性，或打开权威外链检索商业牌号的公开 TDS / SDS。');
    const actions = add(card, 'div', null, 'online-actions');
    const go = add(actions, 'button', '立即联网全面搜索');
    go.type = 'button';
    go.id = 'onlineSearchNow';
    go.onclick = () => startSearch(q);
    renderLinks(card, q);
  }
  function propLine(host, label, value) {
    const line = add(host, 'div', null, 'prop-line');
    add(line, 'span', label);
    add(line, 'b', value || '接口未返回');
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('已复制物性');
    } catch {
      toast('复制失败，请手动选择文本');
    }
  }
  function renderRecord(box, rec) {
    box.replaceChildren();
    const card = add(box, 'article', null, 'online-card');
    card.id = 'onlineResultCard';
    add(card, 'span', '联网实时查询 · 未入官方离线库', 'online-tag');
    add(card, 'h3', rec.name);
    if (rec.en && rec.en !== rec.name) add(card, 'p', rec.en, 'mat-alias');
    const meta = add(card, 'p', null, 'mat-data');
    meta.textContent = [rec.cas ? 'CAS ' + rec.cas : 'CAS 接口未返回', rec.kv.find(x => x[0] === '分子式')?.[1] !== '接口未返回' ? '分子式 ' + rec.kv.find(x => x[0] === '分子式')[1] : '分子式 接口未返回', rec.mw ? '分子量 ' + rec.mw + ' g/mol' : '分子量 接口未返回'].join(' · ');
    if (rec.extract) add(card, 'p', rec.extract);
    const details = add(card, 'details', null, 'mat-details');
    details.open = true;
    add(details, 'summary', '在线公开物性（接口原文，未返回则留空标注）');
    for (const [label, value] of rec.kv) propLine(details, label, value);
    const files = add(card, 'div', null, 'mat-files');
    if (rec.cid) link(files, 'PubChem CID ' + rec.cid, rec.url);
    else link(files, rec.source || '公开来源', rec.url);
    if (rec.wikiUrl) link(files, '中文维基百科', rec.wikiUrl);
    if (rec.wikidataUrl) link(files, 'Wikidata', rec.wikidataUrl);
    const actions = add(card, 'div', null, 'online-actions');
    const save = add(actions, 'button', '保存到本机自定义材料');
    save.type = 'button';
    save.id = 'onlineSaveBtn';
    save.onclick = () => saveRecord(rec);
    if (rec.rho || rec.mw || rec.bp) {
      const copy = add(actions, 'button', '一键复制物性');
      copy.type = 'button';
      copy.id = 'onlineCopyBtn';
      copy.onclick = () => {
        const bits = [];
        if (rec.name) bits.push(rec.name);
        if (rec.cas) bits.push('CAS ' + rec.cas);
        if (rec.mw) bits.push('分子量 ' + rec.mw + ' g/mol');
        if (rec.rho) bits.push('密度 ' + rec.rho + ' g/cm³（由接口原文解析，请复核单位与温度）');
        if (rec.bp) bits.push('沸点 ' + rec.bp);
        copyText(bits.join('；'));
      };
    }
    if (!rec.foundChem) add(card, 'p', 'PubChem 未返回该词条的化合物记录。未收录的工业牌号请用下方权威外链检索公开 TDS / SDS。', 'mat-warning');
    renderLinks(card, rec.query);
  }
  function renderStatus(box, text) {
    const card = add(box, 'article', null, 'online-card');
    add(card, 'p', text);
  }

  function saveRecord(rec) {
    const list = readStore().filter(x => x.id !== rec.id);
    list.unshift({
      id: rec.id,
      name: rec.name,
      alias: rec.alias,
      en: rec.en,
      cas: rec.cas,
      kv: rec.kv,
      rho: rec.rho,
      mw: rec.mw,
      bp: rec.bp,
      source: rec.source,
      url: rec.url,
      savedAt: Date.now(),
      tag: '本机联网收藏'
    });
    if (!writeStore(list)) {
      toast('本机存储写入失败');
      return;
    }
    toast('已保存到本机自定义材料');
    const q = $('chemQ');
    if (q) {
      q.value = rec.name;
      q.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  async function startSearch(query) {
    const q = String(query || $('chemQ')?.value || '').trim();
    const box = ensurePanel();
    if (!box) return;
    if (!q) {
      box.replaceChildren();
      renderStatus(box, '请先输入名称、CAS 或牌号，再联网查库外资料。');
      return;
    }
    if (!online()) {
      lastQuery = q;
      renderOffline(box, q);
      return;
    }
    abortInflight();
    const my = ++seq;
    const ctrl = new AbortController();
    inflight = ctrl;
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    box.replaceChildren();
    renderStatus(box, '正在联网查询公开接口…');
    try {
      let bridge = null;
      let chem = null;
      if (hasCjk(q)) {
        bridge = await bridgeChinese(q, ctrl.signal);
        const next = bridge.cas || bridge.en || q;
        chem = await queryPubchem(next, ctrl.signal);
        if (!chem && next !== q) chem = await queryPubchem(q, ctrl.signal);
      } else {
        chem = await queryPubchem(q, ctrl.signal);
      }
      if (my !== seq) return;
      lastQuery = q;
      lastRecord = buildRecord(q, bridge, chem);
      renderRecord(box, lastRecord);
    } catch (e) {
      if (my !== seq) return;
      box.replaceChildren();
      if (e?.name === 'AbortError') renderStatus(box, '联网查询超时或已取消。可改用下方权威外链，或稍后重试。');
      else renderStatus(box, '联网查询未完成。可改用下方权威外链检索公开资料。');
      renderLinks(box, q);
    } finally {
      clearTimeout(timer);
      if (inflight === ctrl) inflight = null;
    }
  }

  function afterRender(panel, S, hits) {
    if (typeof document === 'undefined' || !panel) return;
    const q = String(S?.chemQ || '').trim();
    const box = document.createElement('div');
    box.id = 'onlineSearchPanel';
    box.className = 'online-panel';
    panel.appendChild(box);
    if (q && lastQuery && lastQuery !== q) lastRecord = null;
    if (!online() && q && Array.isArray(hits) && hits.length === 0) {
      renderOffline(box, q);
      renderFallback(box, q);
      return;
    }
    if (q && Array.isArray(hits) && hits.length === 0) renderFallback(box, q);
    if (lastRecord && lastQuery === q) renderRecord(box, lastRecord);
  }

  function startFromUi() {
    startSearch($('chemQ')?.value || '');
  }
  function boot() {
    const btn = $('chemOnlineBtn');
    if (btn) btn.addEventListener('click', startFromUi);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  window.OnlineSearch = { customRows, remove, afterRender, startSearch, saveRecord, STORE };
})();
