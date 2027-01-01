// 全站在线口令门禁。口令只发往认证服务，不写入本仓库，也不在前端校验明文。
(() => {
  'use strict';
  const API_BASE = 'https://coating-passcode.apps.grok.bot';
  const DEVICE_KEY = 'coating.auth.deviceId';
  const SESSION_KEY = 'coating.auth.session';
  const DEFAULT_GRACE_HOURS = 24;
  const FETCH_MS = 12000;
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const embedded = window.top !== window;
  function parentGate() {
    if (!embedded) return null;
    try {
      if (parent.location.origin !== location.origin) return { unlocked: false };
      return parent.AccessGate || null;
    } catch {
      return { unlocked: false };
    }
  }
  let host = parentGate();

  const MESSAGES = {
    invalid: '口令无效',
    revoked: '口令已停用',
    disabled: '口令已停用',
    expired: '口令已过期',
    max_devices: '已达最大设备数上限',
    device_limit: '已达最大设备数上限',
    unbound: '本机授权已解除，请重新验证口令',
    network: '网络连接失败',
    grace: '离线时长已超过授权宽限期，请联网重新验证口令',
    offline: '当前离线，联网后将自动复验授权'
  };

  function readStore(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function writeStore(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }
  function deviceId() {
    let id = readStore(DEVICE_KEY);
    if (!id) {
      id = uuid();
      writeStore(DEVICE_KEY, id);
    }
    return id;
  }
  function nativeApp() {
    return !!(window.CoatingAndroidBridge && typeof window.CoatingAndroidBridge === 'object');
  }
  function platform() {
    return nativeApp() ? 'android-app' : 'web';
  }
  function deviceLabel() {
    const ua = navigator.userAgent || '';
    const mobile = /Mobi|Android|iPhone|iPad/i.test(ua);
    const kind = nativeApp() ? 'Android APP' : mobile ? 'Mobile Web' : 'Desktop Web';
    let browser = 'Browser';
    if (/Edg\//.test(ua)) browser = 'Edge';
    else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) browser = 'Chrome';
    else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = 'Safari';
    else if (/Firefox\//.test(ua)) browser = 'Firefox';
    return kind + ' · ' + browser;
  }
  function normalizeCode(value) {
    return String(value || '').replace(/\s+/g, '').toUpperCase();
  }
  function readSession() {
    try {
      const raw = readStore(SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return data && data.sessionToken ? data : null;
    } catch { return null; }
  }
  function writeSession(data) {
    return writeStore(SESSION_KEY, data ? JSON.stringify(data) : null);
  }
  function graceHours(session) {
    const hours = Number(session?.offlineGraceHours);
    return Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_GRACE_HOURS;
  }
  function lastVerifiedMs(session) {
    const stamp = session?.lastVerifiedAt;
    if (typeof stamp === 'number' && Number.isFinite(stamp)) return stamp;
    const parsed = Date.parse(stamp);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  function withinGrace(session) {
    if (!session) return false;
    const last = lastVerifiedMs(session);
    if (!last) return false;
    return Date.now() - last <= graceHours(session) * 3600000;
  }
  function expiredLocally(session) {
    if (!session?.expiresAt) return false;
    const at = Date.parse(session.expiresAt);
    return Number.isFinite(at) && at <= Date.now();
  }
  function reasonOf(payload, status) {
    const raw = String(payload?.reason || payload?.error || payload?.code || payload?.status || '').toLowerCase();
    if (MESSAGES[raw]) return raw;
    if (raw.includes('revok') || raw.includes('disable') || raw.includes('停用')) return 'revoked';
    if (raw.includes('expir') || raw.includes('过期')) return 'expired';
    if (raw.includes('device') || raw.includes('limit') || raw.includes('上限')) return 'max_devices';
    if (raw.includes('unbound') || raw.includes('unbind')) return 'unbound';
    if (raw.includes('invalid') || status === 401 || status === 403) return 'invalid';
    return '';
  }
  function messageOf(payload, status, fallback) {
    const reason = reasonOf(payload, status);
    if (payload?.message && /[\u4e00-\u9fff]/.test(payload.message)) return payload.message;
    if (reason && MESSAGES[reason]) return MESSAGES[reason];
    return fallback || MESSAGES.network;
  }
  async function api(path, body) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_MS);
    try {
      const response = await fetch(API_BASE + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
        mode: 'cors',
        signal: ctrl.signal
      });
      let payload = {};
      try { payload = await response.json(); } catch { payload = {}; }
      return { ok: response.ok, status: response.status, payload };
    } catch {
      return { ok: false, status: 0, payload: { error: 'network' }, network: true };
    } finally {
      clearTimeout(timer);
    }
  }
  function affirmative(payload) {
    if (!payload || typeof payload !== 'object') return false;
    if (payload.ok === false) return false;
    if (payload.ok === true) return true;
    return payload.sessionToken != null || payload.codeId != null || payload.label != null
      || payload.expiresAt !== undefined || payload.usedDevices !== undefined || payload.maxDevices !== undefined;
  }
  function snapshot(payload, previous) {
    const now = Date.now();
    return {
      sessionToken: payload.sessionToken || previous?.sessionToken,
      codeId: payload.codeId ?? previous?.codeId ?? '',
      label: payload.label ?? previous?.label ?? '',
      expiresAt: payload.expiresAt === undefined ? (previous?.expiresAt ?? null) : payload.expiresAt,
      maxDevices: payload.maxDevices ?? previous?.maxDevices ?? 0,
      usedDevices: payload.usedDevices ?? previous?.usedDevices ?? 0,
      offlineGraceHours: payload.offlineGraceHours ?? previous?.offlineGraceHours ?? DEFAULT_GRACE_HOURS,
      lastVerifiedAt: now
    };
  }

  let session = embedded ? null : readSession();
  let unlocked = embedded ? !!(host && host.unlocked) : !!(session && withinGrace(session) && !expiredLocally(session));
  let busy = false;
  let ready = false;
  let offlineNote = false;
  let lockMessage = '';
  window.AccessGate = Object.freeze({
    get unlocked() { return unlocked; },
    get session() { return session; }
  });
  window.AuthGate = window.AccessGate;
  if (unlocked) root.removeAttribute('data-access-locked');

  function setOpen(next) {
    if (unlocked === next) {
      paint();
      return;
    }
    unlocked = next;
    root.toggleAttribute('data-access-locked', !next);
    if (ready) paint();
    document.dispatchEvent(new Event(next ? 'coating:unlocked' : 'coating:locked'));
  }
  function lock(message, keepSession) {
    if (embedded) {
      setOpen(false);
      return;
    }
    if (!keepSession) {
      session = null;
      writeSession(null);
    } else {
      session = readSession() || session;
    }
    offlineNote = false;
    lockMessage = message || lockMessage || '';
    if (unlocked) setOpen(false);
    else if (ready) paint();
  }
  function unlock(nextSession, note) {
    if (embedded) {
      setOpen(true);
      return;
    }
    session = nextSession;
    writeSession(nextSession);
    offlineNote = !!note;
    lockMessage = '';
    setOpen(true);
  }
  function formatUtc8(value) {
    if (value == null || value === '') return '永久有效';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '永久有效';
    return date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) + ' UTC+8';
  }
  function formatVerified(sessionData) {
    const ms = lastVerifiedMs(sessionData);
    return ms ? formatUtc8(ms) : '尚未复验';
  }

  async function login(code) {
    if (embedded) return { ok: false, message: MESSAGES.invalid };
    const result = await api('/api/auth/login', {
      code: normalizeCode(code),
      deviceId: deviceId(),
      deviceLabel: deviceLabel(),
      platform: platform()
    });
    if (result.network) return { ok: false, message: MESSAGES.network };
    if (result.ok && (result.payload.ok !== false) && result.payload.sessionToken) {
      unlock(snapshot(result.payload), false);
      return { ok: true };
    }
    return { ok: false, message: messageOf(result.payload, result.status, MESSAGES.invalid) };
  }

  async function verify(options) {
    if (embedded) {
      host = parentGate();
      setOpen(!!(host && host.unlocked));
      return !!(host && host.unlocked);
    }
    const current = readSession();
    if (!current) {
      if (!embedded) lock(lockMessage);
      return false;
    }
    if (!navigator.onLine) {
      if (withinGrace(current) && !expiredLocally(current)) {
        unlock(current, true);
        return true;
      }
      lock(expiredLocally(current) ? MESSAGES.expired : MESSAGES.grace, true);
      return false;
    }
    const result = await api('/api/auth/verify', {
      sessionToken: current.sessionToken,
      deviceId: deviceId()
    });
    if (result.network || result.status === 0) {
      if (withinGrace(current) && !expiredLocally(current)) {
        unlock(current, true);
        return true;
      }
      lock(expiredLocally(current) ? MESSAGES.expired : MESSAGES.grace, true);
      return false;
    }
    if (result.status === 401 || result.payload.ok === false) {
      lock(messageOf(result.payload, result.status, MESSAGES.invalid));
      return false;
    }
    if (result.ok && affirmative(result.payload)) {
      unlock(snapshot(result.payload, current), false);
      return true;
    }
    if (result.ok) {
      lock(MESSAGES.invalid);
      return false;
    }
    if (options?.keepOnError && withinGrace(current)) {
      unlock(current, true);
      return true;
    }
    lock(messageOf(result.payload, result.status, MESSAGES.network));
    return false;
  }

  async function logout() {
    if (embedded) return;
    const current = readSession();
    if (current) {
      await api('/api/auth/logout', {
        sessionToken: current.sessionToken,
        deviceId: deviceId(),
        releaseDevice: true
      });
    }
    lock('');
  }

  function paintBanner() {
    let banner = byId('authOfflineBanner');
    if (!unlocked || !offlineNote) {
      banner?.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'authOfflineBanner';
      banner.setAttribute('role', 'status');
      document.body.prepend(banner);
    }
    banner.textContent = MESSAGES.offline;
  }

  function paintGate() {
    const current = byId('accessGate');
    if (unlocked) {
      current?.remove();
      return;
    }
    if (embedded) {
      current?.remove();
      return;
    }
    if (current) {
      if (byId('accessHint') && lockMessage) byId('accessHint').textContent = lockMessage;
      return;
    }
    const box = document.createElement('div');
    box.id = 'accessGate';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'accessTitle');
    box.innerHTML = `<form class="auth-card" id="accessForm">
      <div class="access-brand"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><rect width="44" height="44" rx="12" fill="#2563eb"/><g fill="none" stroke="white" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="m9 16 13-7 13 7-13 7zM9 22l13 7 13-7M9 28l13 7 13-7"/></g></svg>涂布工艺助手</div>
      <h1 id="accessTitle">涂布工艺助手 · 口令登录</h1>
      <p class="auth-lead">请输入管理员发放的授权口令后进入工作台。</p>
      <label for="accessPassword">授权口令</label>
      <input type="text" id="accessPassword" name="code" inputmode="text" autocomplete="one-time-code" spellcheck="false" maxlength="64" placeholder="CT-XXXX-XXXX-XXXX" aria-describedby="accessHint">
      <button type="submit" id="accessSubmit">验证并进入</button>
      <div id="accessHint" role="status" aria-live="polite"></div>
      <button type="button" class="auth-update" id="accessUpdate" hidden>检查更新</button>
      <small>口令由管理员发放。验证通过后，本机可在授权宽限期内离线使用。</small>
    </form>`;
    const input = box.querySelector('#accessPassword');
    input.addEventListener('input', () => {
      const start = input.selectionStart;
      input.value = normalizeCode(input.value);
      try { input.setSelectionRange(start, start); } catch {}
    });
    box.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      const hint = byId('accessHint');
      const submit = byId('accessSubmit');
      const code = normalizeCode(input.value);
      input.value = code;
      if (!code) {
        hint.textContent = '请输入授权口令';
        return;
      }
      busy = true;
      submit.disabled = true;
      hint.textContent = '正在验证…';
      const result = await login(code);
      busy = false;
      submit.disabled = false;
      if (!result.ok) hint.textContent = result.message;
    });
    document.body.append(box);
    if (lockMessage) byId('accessHint').textContent = lockMessage;
    wireUpdateButton();
    input.focus();
  }

  function wireUpdateButton() {
    const button = byId('accessUpdate');
    if (!button) return;
    const native = nativeApp() && typeof window.CoatingAndroidBridge.checkForUpdate === 'function';
    if (!native && !window.OtaUpdateUi) {
      button.hidden = !nativeApp();
    }
    if (!nativeApp()) {
      button.hidden = true;
      return;
    }
    button.hidden = false;
    button.onclick = () => {
      const hint = byId('accessHint');
      hint.textContent = '正在检查更新…';
      const previous = window.__onCoatingUpdateEvent;
      window.__onCoatingUpdateEvent = payload => {
        try { previous && previous(payload); } catch {}
        try {
          const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
          if (data?.type === 'checked') {
            hint.textContent = data.updateAvailable ? '发现新版本，请更新后重新打开。' : '当前已是最新版本。';
            if (data.updateAvailable && typeof window.CoatingAndroidBridge.downloadAndApplyUpdate === 'function') {
              window.CoatingAndroidBridge.downloadAndApplyUpdate();
            }
          } else if (data?.type === 'error') {
            hint.textContent = '检查更新失败，请联网后重试。';
          } else if (data?.type === 'applied') {
            hint.textContent = '更新已应用，正在重新载入。';
          }
        } catch {}
      };
      try { window.CoatingAndroidBridge.checkForUpdate(); }
      catch { hint.textContent = '检查更新失败，请稍后重试。'; }
    };
  }

  function paintStatus() {
    const view = byId('view-admin');
    if (!view) return;
    let card = byId('authStatusCard');
    if (!unlocked) {
      card?.remove();
      return;
    }
    if (!card) {
      card = document.createElement('section');
      card.id = 'authStatusCard';
      card.className = 'card';
      card.setAttribute('aria-labelledby', 'authStatusHeading');
      view.prepend(card);
    } else if (card.parentNode !== view || view.firstElementChild !== card) {
      view.prepend(card);
    }
    const current = session || readSession() || {};
    card.innerHTML = `<h2 id="authStatusHeading">授权口令状态</h2>
      <dl>
        <dt>授权备注</dt><dd id="authLabel">${escapeHtml(current.label || '未填写')}</dd>
        <dt>到期时间</dt><dd id="authExpiry">${escapeHtml(formatUtc8(current.expiresAt))}</dd>
        <dt>已绑定设备</dt><dd id="authDevices">${escapeHtml(String(current.usedDevices ?? 0))} / ${escapeHtml(String(current.maxDevices ?? 0))}</dd>
        <dt>上次复验</dt><dd id="authVerified">${escapeHtml(formatVerified(current))}</dd>
      </dl>
      <p id="authOfflineHint">${offlineNote ? MESSAGES.offline : '授权状态以认证服务复验结果为准。'}</p>
      <div class="pl-bar">
        <button type="button" id="authRecheck">立即复验</button>
        <button type="button" id="authLogout">退出登录（并释放本机设备名额）</button>
      </div>
      <p id="authStatusHint" role="status"></p>`;
    byId('authRecheck').onclick = async () => {
      byId('authStatusHint').textContent = '正在复验授权…';
      const ok = await verify();
      if (ok && byId('authStatusHint')) byId('authStatusHint').textContent = offlineNote ? MESSAGES.offline : '授权有效。';
    };
    byId('authLogout').onclick = async () => {
      byId('authStatusHint').textContent = '正在退出并释放本机设备名额…';
      await logout();
    };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function paintLockButton() {
    if (host) return;
    const anchor = byId('wsTheme') || byId('wsCockpitTheme');
    if (!anchor || byId('accessLock')) return;
    const button = document.createElement('button');
    button.className = 'ws-icon-btn';
    button.id = 'accessLock';
    button.type = 'button';
    button.title = '退出登录';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg class="ui-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><span>退出</span>';
    button.onclick = () => logout();
    if (root.classList.contains('cockpit-page')) {
      const bar = byId('ct_views')?.parentNode;
      if (bar) { bar.append(anchor, button); return; }
    }
    anchor.after(button);
  }

  function paint() {
    paintGate();
    paintBanner();
    paintStatus();
    paintLockButton();
  }

  function mount() {
    ready = true;
    if (!embedded) {
      window.CoatingNativeBridge?.onLifecycle?.(event => {
        if (event.type === 'lifecycle' && event.state === 'resume') verify({ keepOnError: true });
      });
    }
    if (!embedded && session && !unlocked) {
      if (expiredLocally(session)) lockMessage = MESSAGES.expired;
      else if (!withinGrace(session)) lockMessage = MESSAGES.grace;
    }
    paint();
    if (embedded) {
      host = parentGate();
      setOpen(!!(host && host.unlocked));
      return;
    }
    if (session) verify({ keepOnError: true });
  }

  if (embedded) {
    const sync = () => {
      host = parentGate();
      setOpen(!!(host && host.unlocked));
    };
    const bind = () => {
      try {
        const source = parent.document;
        for (const name of ['coating:locked', 'coating:unlocked']) source.addEventListener(name, sync);
      } catch {}
    };
    bind();
    window.addEventListener('pageshow', () => { bind(); sync(); });
    const wait = () => {
      host = parentGate();
      if (host && host.unlocked !== undefined) sync();
      else setTimeout(wait, 40);
    };
    wait();
  } else {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && readSession()) verify({ keepOnError: true });
    });
    window.addEventListener('online', () => { if (readSession()) verify({ keepOnError: true }); });
    window.addEventListener('offline', () => {
      const current = readSession();
      if (current && withinGrace(current) && unlocked) {
        offlineNote = true;
        paintBanner();
        paintStatus();
      }
    });
    window.addEventListener('storage', event => {
      if (event.key === SESSION_KEY) {
        session = readSession();
        if (session && withinGrace(session) && !expiredLocally(session)) setOpen(true);
        else if (!session) lock(lockMessage);
        else lock(expiredLocally(session) ? MESSAGES.expired : MESSAGES.grace, true);
      }
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted && readSession()) verify({ keepOnError: true });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
