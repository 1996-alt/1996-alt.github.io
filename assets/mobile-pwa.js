/* 手机快捷导航与安装引导。更新统一由 app-updater.js 管理。不改 app.min.js。 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof window.addEventListener !== 'function') return;
  if (window.__mobilePwaReady) return;
  window.__mobilePwaReady = true;

  var INSTALL_KEY = 'coating.pwa.install.dismissed';
  var promptEvent = null;

  function $(id) { return document.getElementById(id); }
  function isStandalone() {
    return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  }
  function isPhone() { return matchMedia('(max-width: 768px)').matches; }
  function reduceMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function scrollTopSmooth() {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  function icon(d) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  }

  function enhanceInputs(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll('input[type="number"]');
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].getAttribute('inputmode')) nodes[i].setAttribute('inputmode', 'decimal');
    }
  }

  function goView(view) {
    var side = document.querySelector('#sideNav [data-key="' + view + '"]');
    var tab = side || document.querySelector('#tabs button[data-view="' + view + '"]');
    if (tab) tab.click();
  }

  function currentView() {
    return document.body.getAttribute('data-view') || 'kb';
  }

  function closeMore() {
    var more = $('pwaMore');
    if (more) more.classList.remove('open');
    document.querySelector('[data-pwa="more"]')?.setAttribute('aria-expanded','false');
  }

  function syncDock() {
    var dock = $('pwaDock');
    if (!dock) return;
    var view = currentView();
    var primary = { kb: 1, defect: 1, calc: 1, r1desk: 1 };
    Array.prototype.forEach.call(dock.querySelectorAll('button'), function (b) {
      var key = b.getAttribute('data-pwa');
      var on = key === 'more' ? !primary[view] : key === view;
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }

  function buildDock() {
    if ($('pwaDock') || !$('tabs')) return;
    var dock = document.createElement('nav');
    dock.id = 'pwaDock';
    dock.setAttribute('aria-label', '手机快捷导航');
    var items = [
      ['kb', '资料检索', 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M16 16l5 5'],
      ['defect', '缺陷宝典', 'M12 4 3 8v12l9-4 9 4V8zM12 4v12'],
      ['calc', '计算工具', 'M5 3h14v18H5zM8 7h8M9 11h.5M14 11h.5M9 15h.5M14 15h.5'],
      ['r1desk', '工艺工作台', 'M4 6h16M4 12h16M4 18h16'],
      ['more', '更多', 'M5 12h.1M12 12h.1M19 12h.1']
    ];
    items.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-pwa', item[0]);
      b.setAttribute('aria-label', item[1]);
      b.setAttribute('title', item[1]);
      b.innerHTML = icon(item[2]) + '<span class="dock-label"><span>' + item[1] + '</span></span>';
      b.addEventListener('click', function () {
        if (item[0] === 'more') {
          var more = $('pwaMore');
          if (more) {
            const open=more.classList.toggle('open');
            b.setAttribute('aria-expanded',String(open));
            if(open) more.querySelector('button')?.focus();
          }
          return;
        }
        var same = currentView() === item[0];
        closeMore();
        if (same) {
          scrollTopSmooth();
          return;
        }
        goView(item[0]);
      });
      dock.appendChild(b);
    });
    document.body.appendChild(dock);

    var more = document.createElement('div');
    more.id = 'pwaMore';
    more.innerHTML = '<div class="sheet" role="dialog" aria-label="更多功能"><h2>更多</h2><div class="grid"></div></div>';
    more.addEventListener('click', function (e) {
      if (e.target === more) closeMore();
    });
    var grid = more.querySelector('.grid');
    var seen = {};
    document.querySelectorAll('#tabs button[data-view]').forEach(function (tab) {
      var view = tab.getAttribute('data-view');
      if (!view || seen[view] || tab.hidden) return;
      seen[view] = true;
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = (tab.textContent || view).trim();
      b.addEventListener('click', function () {
        closeMore();
        goView(view);
      });
      grid.appendChild(b);
    });
    document.body.appendChild(more);
    const moreButton=dock.querySelector('[data-pwa="more"]');
    moreButton.setAttribute('aria-controls','pwaMore');
    moreButton.setAttribute('aria-expanded','false');
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&more.classList.contains('open')){closeMore();moreButton.focus();}
    });
    document.addEventListener('coating:locked',closeMore);
    new MutationObserver(syncDock).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    document.querySelectorAll('#tabs button[data-view]').forEach(function (tab) {
      tab.addEventListener('click', function () { setTimeout(syncDock, 0); });
    });
    syncDock();
  }

  function installCopy() {
    var ua = navigator.userAgent || '';
    var iOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (iOS) return '点击分享 → 添加到主屏幕，即可全屏离线使用。';
    if (promptEvent) return '可将涂布助手安装到主屏幕，全屏离线使用。';
    return '用系统浏览器打开后，可通过菜单安装到主屏幕。';
  }

  function drawInstall() {
    var bar = $('pwaInstall');
    if (!bar) return;
    var dismissed = false;
    try { dismissed = localStorage.getItem(INSTALL_KEY) === '1'; } catch (e) {}
    var show = currentView()==='dashboard' && !isStandalone() && !dismissed && isPhone()
      && window.AppUpdater?.state()?.mode!=='Android Native';
    bar.classList.toggle('show', show);
    var text = bar.querySelector('p');
    if (text) text.textContent = installCopy();
    var action = bar.querySelector('[data-install]');
    if (action) action.hidden = !promptEvent;
  }

  function buildInstall() {
    if ($('pwaInstall')) return;
    var bar = document.createElement('div');
    bar.id = 'pwaInstall';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<p></p><button type="button" data-install>安装</button><button type="button" class="ghost" data-close aria-label="关闭安装提示">关闭</button>';
    bar.querySelector('[data-close]').onclick = function () {
      try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) {}
      drawInstall();
    };
    bar.querySelector('[data-install]').onclick = function () {
      if (!promptEvent) return;
      var ev = promptEvent;
      promptEvent = null;
      Promise.resolve(ev.prompt()).then(function () { return ev.userChoice; }).then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) {}
        }
        drawInstall();
      }).catch(drawInstall);
    };
    // 提示占用正常文档空间。切换到表单后移除，不覆盖固定提交栏。
    var home=$('view-dashboard');
    if(!home)return;
    home.after(bar);
    new MutationObserver(drawInstall).observe(document.body,{attributes:true,attributeFilter:['data-view']});
    window.addEventListener('coating:update-state',drawInstall);
    drawInstall();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    promptEvent = e;
    drawInstall();
  });
  window.addEventListener('appinstalled', function () {
    promptEvent = null;
    try { localStorage.setItem(INSTALL_KEY, '1'); } catch (e) {}
    drawInstall();
  });

  function start() {
    enhanceInputs(document);
    new MutationObserver(function (changes) {
      for (var change of changes) for (var node of change.addedNodes) {
        if (node.nodeType!==1) continue;
        if (node.matches('input[type="number"]:not([inputmode])')) node.setAttribute('inputmode','decimal');
        if (node.firstElementChild) enhanceInputs(node);
      }
    }).observe(document.body, { childList: true, subtree: true });
    if ($('tabs')) {
      buildDock();
      buildInstall();
    }
    matchMedia('(max-width: 768px)').addEventListener('change', drawInstall);
    matchMedia('(display-mode: standalone)').addEventListener('change', drawInstall);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
