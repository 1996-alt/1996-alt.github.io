/* 完全离线单机版启动层：在权限模块之后、应用主体之前加载。
   本版不需要任何云端身份：本机自带全部内容，权限只用于界面可达性，
   不涉及服务端数据边界（线上 R4 模型不受影响，因为这份代码只存在于离线目录）。 */
(function () {
  'use strict';
  var D = window.OFFLINE_DATA;
  if (!D || !D.enabled) return;
  var A = window.AccessService;
  if (!A) return;

  /* 与线上管理员视角一致：10 个页签全部可达；只有真正会写云端的服务端动作被拦。
     离线版的云端读返回空集、云端写给出提示，不会伪装成线上数据。 */
  var OFFLINE_PERMS = ['kb', 'defect', 'peer', 'calc', 'chart', 'chem', 'sop',
    'permView', 'localData', 'feedback', 'ai', 'edit'];
  A.PERMS.offline = OFFLINE_PERMS;

  var st = A.state;
  st.phase = 'ok';
  st.reason = '';
  st.user = { name: '本机离线版' };
  st.uid = 'offline-local';
  st.isAdmin = true;
  st.hasAdmin = true;
  st.localMode = false;
  st.publicMode = false;
  st.previewOnly = false;
  st.refused = false;
  st.status = 'none';

  A.roleKey = function () { return 'offline'; };
  A.roleLabel = function () { return '本机离线版 · 全部内置内容'; };
  A.can = function (k) { return OFFLINE_PERMS.indexOf(k) >= 0; };
  A.restore = function () { return Promise.resolve(); };
  A.refresh = function () { return Promise.resolve(); };
  A.signOut = function () { return Promise.resolve(); };
  A.onChange = function () {};
  A.publicMode = function () { return false; };
  A.forceCloud = function () { return false; };
  A.displayName = function () { return '本机离线版'; };
  /* 离线版没有云端会话，任何标着「云端管理员」的动作都直接拒绝。 */
  A.setWantAdmin = function () { return false; };
  A.wantAdmin = function () { return false; };
  A.hasCallback = function () { return false; };

  document.body.classList.add('is-offline-build');
})();
