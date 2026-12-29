/* 手机现场操作：快捷入口、表格/照片/Excel 窄屏呈现、撤销栈与草稿保护。不改计算内核。 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__mobileFieldReady) return;
  window.__mobileFieldReady = true;

  var w = window, d = document;
  var DRAFT_KEY = 'coating.field.draft.v17';
  var VIEW_KEY = 'coating.field.tableView.v17';
  var UNDO_MS = 8000;
  var DRAFT_MS = 2500;
  var undoStack = [];
  var undoTimer = 0;
  var draftTimer = 0;
  var wrapping = false;
  var ticking = false;
  var lastSnap = '';
  var baseline = '';
  var userTouched = false;

  function $(id) { return d.getElementById(id); }
  function phone() { return matchMedia('(max-width: 768px)').matches; }
  function unlocked() { return !w.AccessGate || w.AccessGate.unlocked !== false; }
  function now() { return Date.now(); }

  function go(view, extra) {
    var side = d.querySelector('#sideNav [data-key="' + view + '"]');
    var tab = side || d.querySelector('#tabs button[data-view="' + view + '"]');
    if (tab) tab.click();
    if (extra) extra();
    w.scrollTo({ top: 0, behavior: 'auto' });
  }

  function waitFor(sel, fn) {
    var n = 0;
    (function tick() {
      var el = d.querySelector(sel);
      if (el) { fn(el); return; }
      if (++n < 40) setTimeout(tick, 80);
    })();
  }

  function shortcuts() {
    if ($('fieldShortcuts') || !$('deskShell')) return;
    var bar = d.createElement('nav');
    bar.id = 'fieldShortcuts';
    bar.setAttribute('aria-label', '现场快捷入口');
    var items = [
      ['task', '新建任务/试制', function () {
        var mobile = $('wsNewTaskMobile'), desk = $('wsNewTask');
        if (phone() && mobile) mobile.click();
        else if (desk) desk.click();
        else go('projects');
      }],
      ['scan', '扫料查材', function () { go('chem'); }],
      ['calc', '泵速/膜厚速算', function () {
        go('calc', function () {
          waitFor('#calcNav', function () {
            var btn = null;
            var all = d.querySelectorAll('#calcNav button');
            for (var i = 0; i < all.length; i++) {
              if (/泵速|pump/i.test(all[i].textContent + (all[i].dataset.id || ''))) { btn = all[i]; break; }
            }
            if (btn) btn.click();
            if (w.ProcessLink && w.ProcessLink.go) try { w.ProcessLink.go('pump'); } catch (e) {}
          });
        });
      }],
      ['excel', 'Excel 批量导入', function () {
        go('calc', function () {
          waitFor('#excelImport', function (el) { el.scrollIntoView({ block: 'center' }); el.focus(); });
        });
      }],
      ['field', '现场记录/照片', function () { go('experiment'); }],
      ['report', '报告导出', function () { go('analysis'); }]
    ];
    items.forEach(function (item) {
      var b = d.createElement('button');
      b.type = 'button';
      b.dataset.field = item[0];
      b.textContent = item[1];
      b.addEventListener('click', item[2]);
      bar.appendChild(b);
    });
    var host = d.querySelector('.context-bar') || $('deskShell');
    if (host && host.parentNode) host.parentNode.insertBefore(bar, host.nextSibling);
    else d.body.appendChild(bar);
    syncShortcuts();
  }

  function syncShortcuts() {
    var bar = $('fieldShortcuts');
    if (!bar) return;
    bar.hidden = !phone() || !unlocked();
  }

  function wrapTables(root) {
    if (wrapping) return;
    wrapping = true;
    try {
      var scope = root && root.querySelectorAll ? root : d;
      var tables = scope.querySelectorAll('table');
      for (var i = 0; i < tables.length; i++) enhanceTable(tables[i]);
    } finally { wrapping = false; }
  }

  function enhanceTable(table) {
    if (!table || table.closest('#fieldShortcuts,#fieldUndoBar,#fieldDraftBanner,.field-table-cards')) return;
    if (table.dataset.fieldTable === '1') {
      paintTableMode(table);
      return;
    }
    var parent = table.parentNode;
    if (!parent) return;
    var wide = table.scrollWidth > (parent.clientWidth || w.innerWidth) + 8 || table.querySelectorAll('th,td').length > 8;
    if (!phone() && !wide) return;
    if (table.closest('.field-table-shell')) {
      table.dataset.fieldTable = '1';
      paintTableMode(table);
      return;
    }
    var shell = d.createElement('div');
    shell.className = 'field-table-shell';
    var tools = d.createElement('div');
    tools.className = 'field-table-tools';
    var hint = d.createElement('span');
    hint.className = 'field-table-hint';
    hint.textContent = '左右滑动查看完整表格';
    var toggle = d.createElement('button');
    toggle.type = 'button';
    toggle.className = 'field-table-toggle';
    toggle.textContent = tableView() === 'card' ? '表格视图' : '卡片视图';
    toggle.addEventListener('click', function () {
      var next = tableView() === 'card' ? 'table' : 'card';
      try { localStorage.setItem(VIEW_KEY, next); } catch (e) {}
      wrapTables(d);
    });
    tools.appendChild(hint);
    tools.appendChild(toggle);
    parent.insertBefore(shell, table);
    shell.appendChild(tools);
    shell.appendChild(table);
    table.dataset.fieldTable = '1';
    paintTableMode(table);
    shell.addEventListener('scroll', function () {
      shell.classList.toggle('can-left', shell.scrollLeft > 4);
      shell.classList.toggle('can-right', shell.scrollLeft + shell.clientWidth < shell.scrollWidth - 4);
    });
    shell.classList.toggle('can-right', table.scrollWidth > shell.clientWidth + 4);
  }

  function tableView() {
    try { return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'table'; } catch (e) { return 'table'; }
  }

  function paintTableMode(table) {
    var shell = table.closest('.field-table-shell');
    if (!shell) return;
    var mode = phone() ? tableView() : 'table';
    shell.dataset.mode = mode;
    var toggle = shell.querySelector('.field-table-toggle');
    if (toggle) toggle.textContent = mode === 'card' ? '表格视图' : '卡片视图';
    var old = shell.querySelector('.field-table-cards');
    if (old) old.remove();
    if (mode !== 'card') { table.hidden = false; return; }
    table.hidden = true;
    var cards = d.createElement('div');
    cards.className = 'field-table-cards';
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    var rows = table.querySelectorAll('tbody tr');
    if (!rows.length) rows = table.querySelectorAll('tr');
    Array.prototype.forEach.call(rows, function (tr, idx) {
      if (tr.parentNode && tr.parentNode.tagName === 'THEAD') return;
      var cells = tr.children;
      if (!cells.length) return;
      var card = d.createElement('article');
      card.className = 'field-table-card';
      Array.prototype.forEach.call(cells, function (td, i) {
        var row = d.createElement('div');
        var k = d.createElement('span');
        k.textContent = heads[i] || ('列 ' + (i + 1));
        var v = d.createElement('b');
        v.textContent = td.textContent.trim();
        row.appendChild(k); row.appendChild(v); card.appendChild(row);
      });
      if (!card.childNodes.length) card.textContent = '第 ' + (idx + 1) + ' 行';
      cards.appendChild(card);
    });
    shell.appendChild(cards);
  }

  function enhancePhotos() {
    var grids = d.querySelectorAll('.photo-grid');
    for (var i = 0; i < grids.length; i++) grids[i].classList.add('field-photo-grid');
    var dialogs = d.querySelectorAll('dialog.field-dialog[open], dialog.pl-dialog[open]');
    for (var j = 0; j < dialogs.length; j++) enhancePreview(dialogs[j]);
  }

  function enhancePreview(dlg) {
    if (!dlg || dlg.dataset.fieldPreview === '1') return;
    var img = dlg.querySelector('img');
    if (!img) return;
    dlg.dataset.fieldPreview = '1';
    dlg.classList.add('field-photo-preview');
    var close = dlg.querySelector('header button');
    if (close) {
      close.classList.add('field-photo-close');
    }
    var meta = dlg.querySelector('.field-photo-meta');
    if (!meta) {
      meta = d.createElement('p');
      meta.className = 'field-photo-meta';
      dlg.appendChild(meta);
    }
    var name = (img.alt || dlg.getAttribute('aria-label') || '现场照片').trim();
    var src = img.currentSrc || img.src || '';
    var size = '';
    if (src.indexOf('data:') === 0) {
      var raw = src.split(',')[1] || '';
      var bytes = Math.round(raw.length * 0.75);
      size = bytes > 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(2) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
    }
    meta.textContent = name + (size ? ' · ' + size : '');
  }

  function cardsFromTable(table) {
    var wrap = d.createElement('div');
    wrap.className = 'field-excel-card-list';
    var heads = Array.prototype.map.call(table.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    Array.prototype.forEach.call(table.querySelectorAll('tbody tr'), function (tr) {
      var card = d.createElement('article');
      card.className = 'field-table-card';
      Array.prototype.forEach.call(tr.children, function (td, i) {
        var row = d.createElement('div');
        var k = d.createElement('span');
        k.textContent = heads[i] || ('列 ' + (i + 1));
        var v = d.createElement('b');
        v.textContent = td.textContent.trim();
        row.appendChild(k); row.appendChild(v); card.appendChild(row);
      });
      wrap.appendChild(card);
    });
    return wrap;
  }

  function enhanceExcel() {
    var report = $('excelReport');
    var summary = $('excelSummary');
    [report, summary].forEach(function (box) {
      if (!box || box.hidden) return;
      box.classList.add('field-excel-cards');
      var old = box.querySelector('.field-excel-card-list');
      if (old) old.remove();
      var table = box.querySelector('table');
      if (phone() && table) box.appendChild(cardsFromTable(table));
    });
    var progress = $('excelProgress');
    if (progress) progress.classList.add('field-excel-progress');
  }

  function snapshot() {
    var calc = {};
    d.querySelectorAll('#calcForm input, #calcForm select, #calcForm textarea').forEach(function (el) {
      if (el.id) calc[el.id] = el.value;
    });
    var exp = {};
    d.querySelectorAll('#expForm input, #expForm select, #expForm textarea').forEach(function (el) {
      if (el.id) exp[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    var store = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && (k.indexOf('coating.batch.v17.') === 0 || k.indexOf('coating.project.') === 0 || k === DRAFT_KEY)) {
          store[k] = localStorage.getItem(k);
        }
      }
    } catch (e) {}
    var project = null;
    try { if (w.Projects && w.Projects.live && w.Projects.live()) project = JSON.stringify(w.Projects.data()); } catch (e) {}
    return { calc: calc, exp: exp, store: store, project: project, view: d.body.getAttribute('data-view') || '' };
  }

  function restoreSnap(snap) {
    if (!snap) return;
    Object.keys(snap.store || {}).forEach(function (k) {
      try {
        if (snap.store[k] == null) localStorage.removeItem(k);
        else localStorage.setItem(k, snap.store[k]);
      } catch (e) {}
    });
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var key = localStorage.key(i);
        if (key && key.indexOf('coating.batch.v17.') === 0 && !(key in (snap.store || {}))) localStorage.removeItem(key);
      }
    } catch (e) {}
    if (snap.project && w.Projects && w.Projects.data) {
      try {
        var live = w.Projects.data();
        var parsed = JSON.parse(snap.project);
        if (live && parsed) {
          Object.keys(parsed).forEach(function (k) { live[k] = parsed[k]; });
        }
      } catch (e) {}
    }
    Object.keys(snap.calc || {}).forEach(function (id) {
      var el = $(id);
      if (el) { el.value = snap.calc[id]; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    Object.keys(snap.exp || {}).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!snap.exp[id];
      else el.value = snap.exp[id];
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    if ($('excelLinked') && w.CalcExcel) {
      try { w.dispatchEvent(new Event('hashchange')); } catch (e) {}
    }
  }

  function ensureUndoBar() {
    var bar = $('fieldUndoBar');
    if (bar) return bar;
    bar = d.createElement('div');
    bar.id = 'fieldUndoBar';
    bar.hidden = true;
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span id="fieldUndoText">已执行操作 · 撤销（8 秒）</span><button type="button" id="fieldUndoBtn">撤销</button>';
    d.body.appendChild(bar);
    $('fieldUndoBtn').addEventListener('click', function () { FieldUndo.undo(); });
    bar.addEventListener('click', function (e) {
      if (e.target.id !== 'fieldUndoBtn') FieldUndo.undo();
    });
    return bar;
  }

  var FieldUndo = {
    push: function (label, restore) {
      var item = { label: label || '已执行操作', restore: restore, at: now() };
      undoStack.push(item);
      var bar = ensureUndoBar();
      $('fieldUndoText').textContent = (label || '已执行操作') + ' · 撤销（8 秒）';
      bar.hidden = false;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(function () { bar.hidden = true; }, UNDO_MS);
      return item;
    },
    undo: function () {
      var item = undoStack.pop();
      var bar = $('fieldUndoBar');
      if (bar) bar.hidden = true;
      clearTimeout(undoTimer);
      if (item && typeof item.restore === 'function') item.restore();
      return !!item;
    },
    size: function () { return undoStack.length; },
    peek: function () { return undoStack[undoStack.length - 1] || null; }
  };

  function watchDestructive() {
    d.addEventListener('click', function (e) {
      if (!unlocked()) return;
      var btn = e.target.closest('button, [role="button"]');
      if (!btn || btn.id === 'fieldUndoBtn' || btn.closest('#fieldUndoBar,#fieldDraftBanner,#fieldShortcuts')) return;
      var text = (btn.textContent || btn.getAttribute('aria-label') || '').replace(/\s+/g, '');
      var hit = btn.id === 'calcReset' || btn.id === 'excelUnbind' || /清空|重置|删除|清除|丢弃/.test(text);
      if (!hit) return;
      var before = snapshot();
      var packed = JSON.stringify(before);
      setTimeout(function () {
        var after = JSON.stringify(snapshot());
        if (after === packed) return;
        FieldUndo.push('已执行操作', function () { restoreSnap(before); });
      }, 60);
    }, true);
  }

  function collectDraft() {
    var calc = {};
    d.querySelectorAll('#calcForm input, #calcForm select, #calcForm textarea').forEach(function (el) {
      if (!el.id) return;
      calc[el.id] = el.value;
    });
    var exp = {};
    d.querySelectorAll('#expForm input, #expForm select, #expForm textarea').forEach(function (el) {
      if (!el.id) return;
      exp[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    var packed = JSON.stringify(calc) + '|' + JSON.stringify(exp);
    if (!userTouched) baseline = packed;
    return { calc: calc, exp: exp, view: d.body.getAttribute('data-view') || '', savedAt: new Date().toISOString(), dirty: userTouched && packed !== baseline };
  }

  function saveDraft() {
    if (!unlocked()) return;
    var draft = collectDraft();
    if (!draft.dirty) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {}
  }

  function readDraft() {
    try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; }
  }

  function applyDraft(draft) {
    if (!draft) return;
    if (draft.view) go(draft.view);
    setTimeout(function () {
      Object.keys(draft.calc || {}).forEach(function (id) {
        var el = $(id);
        if (el) { el.value = draft.calc[id]; el.dispatchEvent(new Event('input', { bubbles: true })); }
      });
      Object.keys(draft.exp || {}).forEach(function (id) {
        var el = $(id);
        if (!el) return;
        if (el.type === 'checkbox') el.checked = !!draft.exp[id];
        else el.value = draft.exp[id];
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }, 120);
  }

  function discardDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    var bar = $('fieldDraftBanner');
    if (bar) bar.hidden = true;
  }

  function showDraftBanner(draft) {
    var bar = $('fieldDraftBanner');
    if (!bar) {
      bar = d.createElement('div');
      bar.id = 'fieldDraftBanner';
      bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>发现上次未保存草稿 · 一键恢复 / 丢弃</span><button type="button" id="fieldDraftRestore">一键恢复</button><button type="button" id="fieldDraftDiscard">丢弃</button>';
      var host = $('fieldShortcuts') || d.querySelector('.context-bar') || d.body;
      if (host.parentNode) host.parentNode.insertBefore(bar, host);
      else d.body.appendChild(bar);
      $('fieldDraftRestore').addEventListener('click', function () {
        applyDraft(readDraft());
        bar.hidden = true;
      });
      $('fieldDraftDiscard').addEventListener('click', discardDraft);
    }
    bar.hidden = !draft;
  }

  var FieldDraft = {
    key: DRAFT_KEY,
    save: saveDraft,
    load: readDraft,
    restore: function () { applyDraft(readDraft()); showDraftBanner(null); },
    discard: discardDraft,
    pending: function () { return !!readDraft(); }
  };

  function maybeOfferDraft() {
    if (!unlocked()) return;
    var draft = readDraft();
    if (!draft || !draft.dirty) return;
    var current = collectDraft();
    if (JSON.stringify(current.calc) === JSON.stringify(draft.calc) && JSON.stringify(current.exp) === JSON.stringify(draft.exp)) return;
    showDraftBanner(draft);
  }

  function tick() {
    if (ticking) return;
    ticking = true;
    try {
      shortcuts();
      syncShortcuts();
      wrapTables(d);
      enhancePhotos();
      enhanceExcel();
    } finally {
      setTimeout(function () { ticking = false; }, 0);
    }
  }

  function boot() {
    shortcuts();
    ensureUndoBar();
    watchDestructive();
    tick();
    maybeOfferDraft();
    draftTimer = setInterval(saveDraft, DRAFT_MS);
    d.addEventListener('input', function () { userTouched = true; clearTimeout(lastSnap); lastSnap = setTimeout(saveDraft, 400); }, true);
    w.addEventListener('resize', function () { syncShortcuts(); wrapTables(d); });
    d.addEventListener('toggle', function () { enhancePhotos(); }, true);
    var obs = new MutationObserver(function () { if (!ticking) tick(); });
    obs.observe(d.body, { childList: true, subtree: true });
    if (w.CoatingNativeBridge && w.CoatingNativeBridge.onBack) {
      w.CoatingNativeBridge.onBack(function () {
        var preview = d.querySelector('dialog.field-photo-preview[open]');
        if (preview) { preview.close(); return true; }
        var undo = $('fieldUndoBar');
        if (undo && !undo.hidden) { undo.hidden = true; return true; }
        var draft = $('fieldDraftBanner');
        if (draft && !draft.hidden) { return false; }
        return false;
      });
    }
  }

  w.FieldUndo = FieldUndo;
  w.FieldDraft = FieldDraft;
  w.MobileField = { refresh: tick, phone: phone, snapshot: snapshot, restore: restoreSnap };

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
  w.addEventListener('load', function () { setTimeout(function () { maybeOfferDraft(); tick(); }, 200); });
})();
