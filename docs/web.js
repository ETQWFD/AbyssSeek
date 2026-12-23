/* AbyssSeek 网页版 — 登录、扫码授权、26 语言、字体、头像与云端同步 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = {
    session: 'abyss_web_session_v1',
    seen: 'abyss_web_agreement_seen_v1',
    theme: 'abyss_web_theme_v1',
    lang: 'abyss_web_lang_v1',
    fontFollow: 'abyss_web_font_follow_v1',
    fontScale: 'abyss_web_font_scale_v1',
    oldFont: 'abyss_web_font_v1'
  };
  var CLOUD_PASS = 'AbyssSeek-WebVault-v1|YuanSuo|2026';
  var CFG = { owner: 'ETQWFD', repo: 'AbyssSeek-Cloud', branch: 'main', token: '' };
  var QR_TTL = 120000;
  var APP_VERSION = '1.3.5';
  var GH_OWNER = 'ETQWFD', GH_REPO = 'AbyssSeek', GH_WORKFLOW = 'gh-login.yml';
  var W10_SPINNER_SVG = '<svg class="w10-spinner" viewBox="0 0 48 48" aria-hidden="true"><g class="w10-dots"><circle cx="24" cy="6.2" r="3.3" opacity="1"/><circle cx="39.4" cy="15.1" r="3" opacity=".78"/><circle cx="39.4" cy="32.9" r="2.65" opacity=".58"/><circle cx="24" cy="41.8" r="2.3" opacity=".4"/><circle cx="8.6" cy="32.9" r="1.95" opacity=".26"/><circle cx="8.6" cy="15.1" r="1.6" opacity=".14"/></g></svg>';
  var FALLBACK_CODES = ['zh-CN','zh-Hant','en-US','ja','ko','es','fr','de','it','pt-BR','ru','uk','pl','nl','tr','ar','fa','he','hi','bn','th','vi','id','ms','az','ka'];
  var FALLBACK_NAMES = ['中文(简体中文)','中文(繁體中文)','English','日本語','한국어','español','français','Deutsch','italiano','português (Brasil)','русский','українська','polski','Nederlands','Türkçe','العربية','فارسی','עברית','हिन्दी','বাংলা','ไทย','Tiếng Việt','Indonesia','Melayu','azərbaycan','ქართული'];

  var state = {
    view: 'welcome',
    account: null,
    chatData: { email: '', updatedAt: 0, convs: [], deleted: [] },
    currentId: null,
    sending: false,
    pendingImage: '',
    qr: null,
    gh: null,
    pullPromise: null,
    pullAgain: false,
    pullRetry: 0,
    pullRetryTimer: 0,
    syncStatus: 'idle',
    syncing: false,
    syncAgain: false,
    syncTimer: 0,
    modalDismissible: false,
    modalReturn: false,
    avatarDataUrl: '',
    loginBusy: false,
    lastSessionCheckAt: 0,
    sessionTouchAt: 0,
    twoFactorEnabled: false
  };

  /* ================================================================
   *  国际化（26 种语言，由 tools/gen_web_i18n.py 生成）
   * ================================================================ */
  var I18N = window.__AS_I18N__ || { codes: FALLBACK_CODES.slice(), names: FALLBACK_NAMES.slice(), dict: { 'zh-CN': {} } };
  var currentLang = 'zh-CN';
  function langPref() {
    try { return localStorage.getItem(LS.lang) || 'system'; } catch (e) { return 'system'; }
  }
  function resolveLang() {
    var pref = langPref();
    if (pref && pref !== 'system' && I18N.dict && I18N.dict[pref]) return pref;
    var nav = String(navigator.language || 'zh-CN');
    if (I18N.dict && I18N.dict[nav]) return nav;
    var lower = nav.toLowerCase();
    var i;
    for (i = 0; i < I18N.codes.length; i++) {
      if (I18N.codes[i].toLowerCase() === lower) return I18N.codes[i];
    }
    var base = lower.split('-')[0];
    if (base === 'zh') return /hant|tw|hk|mo/.test(lower) ? 'zh-Hant' : 'zh-CN';
    if (base === 'pt') return 'pt-BR';
    if (base === 'en') return 'en-US';
    for (i = 0; i < I18N.codes.length; i++) {
      if (I18N.codes[i].toLowerCase().split('-')[0] === base) return I18N.codes[i];
    }
    return 'zh-CN';
  }
  function t(key) {
    var d = I18N.dict && I18N.dict[currentLang];
    if (d && Object.prototype.hasOwnProperty.call(d, key) && d[key]) return d[key];
    var zh = I18N.dict && I18N.dict['zh-CN'];
    if (zh && zh[key]) return zh[key];
    return key;
  }
  function langName(code) {
    var idx = I18N.codes.indexOf(code);
    return idx >= 0 ? I18N.names[idx] : code;
  }
  function formatDate(ts) {
    try { return new Date(ts).toLocaleString(currentLang || 'zh-CN', { hour12: false }); }
    catch (e) { return new Date(ts).toLocaleString('zh-CN', { hour12: false }); }
  }
  function applyI18n() {
    currentLang = resolveLang();
    var rtl = currentLang === 'ar' || currentLang === 'fa' || currentLang === 'he';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.title = 'AbyssSeek ' + t('网页版');
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); });
    var sb = $('#settingsBtn'); if (sb) sb.setAttribute('title', t('设置'));
    var ab = $('#attachBtn'); if (ab) ab.setAttribute('title', t('选择图片'));
    var pi = $('#imgPreview img'); if (pi) pi.setAttribute('alt', t('图片'));
    var qrTop = $('#qrRefreshTop'); if (qrTop) qrTop.setAttribute('title', t('重新扫码'));
    updateSyncState(state.syncStatus);
    if (state.view === 'app' && state.account) {
      updateSidebarUser();
      updateNoticeBanner();
      renderConvList();
      renderChatArea();
      updateComposerState();
    } else if (state.view === 'qr' && state.qr && state.qr.doc) {
      applyQrDoc(state.qr, state.qr.approvedDoc || state.qr.doc);
    }
  }

  /* ================================================================
   *  基础工具
   * ================================================================ */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function withTimeout(p, ms, fallback) {
    return new Promise(function (resolve) {
      var done = false;
      var tm = setTimeout(function () { if (!done) { done = true; resolve(fallback); } }, ms);
      Promise.resolve(p).then(function (v) { if (!done) { done = true; clearTimeout(tm); resolve(v); } },
        function () { if (!done) { done = true; clearTimeout(tm); resolve(fallback); } });
    });
  }
  function toast(msg, ms) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }
  var loadingCount = 0;
  function showLoading(text) {
    loadingCount++;
    $('#loadingText').textContent = text || t('正在加载...');
    $('#loadingOverlay').classList.remove('hidden');
  }
  function hideLoading(force) {
    loadingCount = force ? 0 : Math.max(0, loadingCount - 1);
    if (loadingCount === 0) $('#loadingOverlay').classList.add('hidden');
  }
  function setLoadingText(text) { $('#loadingText').textContent = text; }

  /* ================================================================
   *  GitHub 云端数据（与手机 App 共用的私有数据仓库）
   * ================================================================ */
  function CloudError(msg, status, code) {
    this.name = 'CloudError';
    this.message = msg || '云端请求失败';
    this.status = status || 0;
    this.code = code || 0;
  }
  CloudError.prototype = Object.create(Error.prototype);
  CloudError.prototype.constructor = CloudError;

  function cloudReady() { return !!(CFG.owner && CFG.repo && CFG.token); }
  function encodePath(path) {
    return String(path).split('/').map(encodeURIComponent).join('/');
  }
  function bytesToB64(bytes) {
    var s = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
    }
    return btoa(s);
  }
  function b64ToBytes(b64) {
    var bin = atob(String(b64).replace(/\s+/g, ''));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function utf8B64Decode(b64) { return new TextDecoder('utf-8').decode(b64ToBytes(b64)); }
  function utf8B64Encode(text) { return bytesToB64(new TextEncoder().encode(text)); }

  /** Retries the sealed cloud script if the Pages CDN briefly returns 5xx. */
  function ensureSealedScript() {
    return new Promise(function (resolve) {
      if (window.__AS_CLOUD_SEALED__) { resolve(); return; }
      var tries = 0;
      function attempt() {
        if (window.__AS_CLOUD_SEALED__) { resolve(); return; }
        if (tries >= 8) { resolve(); return; }
        tries++;
        var s = document.createElement('script');
        s.src = 'cloud-web.js?v=1306&retry=' + tries + '-' + Date.now();
        s.async = true;
        s.onload = function () {
          if (window.__AS_CLOUD_SEALED__) resolve();
          else setTimeout(attempt, 500);
        };
        s.onerror = function () {
          if (s.parentNode) s.parentNode.removeChild(s);
          setTimeout(attempt, 500 + tries * 180);
        };
        document.head.appendChild(s);
      }
      attempt();
    });
  }
  /** Retries the 26-language bundle if the static host briefly returns 5xx. */
  function ensureI18nScript() {
    return new Promise(function (resolve) {
      function done() {
        if (window.__AS_I18N__ && window.__AS_I18N__.codes && window.__AS_I18N__.codes.length > 1) {
          I18N = window.__AS_I18N__;
          resolve(true);
          return true;
        }
        return false;
      }
      if (done()) return;
      var tries = 0;
      function attempt() {
        if (done()) return;
        if (tries >= 8) { resolve(false); return; }
        tries++;
        var s = document.createElement('script');
        s.src = 'web/i18n.js?v=1306&retry=' + tries + '-' + Date.now();
        s.async = true;
        s.onload = function () { if (!done()) setTimeout(attempt, 400); };
        s.onerror = function () {
          if (s.parentNode) s.parentNode.removeChild(s);
          setTimeout(attempt, 500 + tries * 180);
        };
        document.head.appendChild(s);
      }
      attempt();
    });
  }
  /** Retries the local QR renderer bundle if the static host briefly returns 5xx. */
  function ensureQrcodeLib() {
    return new Promise(function (resolve) {
      if (typeof window.qrcode === 'function') { resolve(true); return; }
      var tries = 0;
      function attempt() {
        if (typeof window.qrcode === 'function') { resolve(true); return; }
        if (tries >= 8) { resolve(false); return; }
        tries++;
        var s = document.createElement('script');
        s.src = 'web/vendor/qrcode.min.js?v=1306&retry=' + tries + '-' + Date.now();
        s.async = true;
        s.onload = function () {
          if (typeof window.qrcode === 'function') resolve(true);
          else setTimeout(attempt, 400);
        };
        s.onerror = function () {
          if (s.parentNode) s.parentNode.removeChild(s);
          setTimeout(attempt, 500 + tries * 180);
        };
        document.head.appendChild(s);
      }
      attempt();
    });
  }
  /** Retries the brand logo if the static host briefly returns 5xx. */
  function ensureLogoLoaded() {
    $$('img.brand-logo, #welcomeHero img, .side-brand img').forEach(function (img) {
      img.addEventListener('error', function () {
        var n = Number(img.getAttribute('data-logo-retry') || '0');
        if (n >= 3) return;
        img.setAttribute('data-logo-retry', String(n + 1));
        setTimeout(function () { img.src = 'assets/logo.png?v=1306&r=' + Date.now(); }, 650 * (n + 1));
      });
    });
  }

  /** Decrypts the sealed cloud credential (AES-256-GCM + PBKDF2-SHA256) with WebCrypto. */
  async function unsealCloudConfig() {
    if (CFG.token && CFG.token.length > 0) return;
    var s = window.__AS_CLOUD_SEALED__;
    if (!s || !s.ct || !s.iv || !s.salt) return;
    if (!window.crypto || !window.crypto.subtle) return;
    try {
      var enc = new TextEncoder();
      var baseKey = await crypto.subtle.importKey('raw', enc.encode(CLOUD_PASS), 'PBKDF2', false, ['deriveKey']);
      var aes = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64ToBytes(s.salt), iterations: Number(s.iter) || 150000, hash: 'SHA-256' },
        baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      var plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b64ToBytes(s.iv), tagLength: 128 },
        aes, b64ToBytes(s.ct));
      var obj = JSON.parse(new TextDecoder().decode(plain));
      if (obj && obj.token) {
        CFG = {
          owner: obj.owner || 'ETQWFD',
          repo: obj.repo || 'AbyssSeek-Cloud',
          branch: obj.branch || 'main',
          token: obj.token
        };
      }
    } catch (e) {
      // Decryption failure falls back to the connection dialog.
    }
  }

  async function cloudGet(path) {
    if (!cloudReady()) throw new CloudError('云端服务未配置，请检查 cloud-web.js', 0, 0);
    var url = 'https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' +
      encodeURIComponent(CFG.repo) + '/contents/' + encodePath(path) +
      '?ref=' + encodeURIComponent(CFG.branch || 'main') + '&_=' + Date.now();
    var res;
    try {
      res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'Authorization': 'Bearer ' + CFG.token,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        }
      });
    } catch (e) {
      throw new CloudError(t('网络请求失败：') + (e && e.message ? e.message : '无法连接'), 0, 0);
    }
    if (res.status === 404) return null;
    var body = await res.text();
    if (!res.ok) {
      var msg = 'HTTP ' + res.status;
      try { var j = JSON.parse(body); if (j.message) msg = j.message; } catch (ignored) {}
      throw new CloudError(msg, res.status, res.status);
    }
    var o = JSON.parse(body);
    var contentB64 = o.content || '';
    var text = '';
    if (contentB64) text = utf8B64Decode(contentB64);
    return { text: text, sha: o.sha || '', contentB64: contentB64, obj: null };
  }
  async function cloudList(path) {
    if (!cloudReady()) throw new CloudError('云端服务未配置，请检查 cloud-web.js', 0, 0);
    var url = 'https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' +
      encodeURIComponent(CFG.repo) + '/contents/' + encodePath(path) +
      '?ref=' + encodeURIComponent(CFG.branch || 'main') + '&_=' + Date.now();
    var res;
    try {
      res = await fetch(url, {
        method: 'GET', cache: 'no-store',
        headers: {
          'Authorization': 'Bearer ' + CFG.token,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        }
      });
    } catch (e) {
      throw new CloudError(t('网络请求失败：') + (e && e.message ? e.message : '无法连接'), 0, 0);
    }
    if (res.status === 404) return [];
    var body = await res.text();
    if (!res.ok) {
      var msg = 'HTTP ' + res.status;
      try { var j = JSON.parse(body); if (j.message) msg = j.message; } catch (ignored) {}
      throw new CloudError(msg, res.status, res.status);
    }
    var arr = JSON.parse(body);
    return Array.isArray(arr) ? arr : [];
  }

  async function cloudPutB64(path, b64content, message, sha) {
    if (!cloudReady()) throw new CloudError('云端服务未配置，请检查 cloud-web.js', 0, 0);
    var url = 'https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' +
      encodeURIComponent(CFG.repo) + '/contents/' + encodePath(path);
    var body = {
      message: message || 'update ' + path,
      content: b64content,
      branch: CFG.branch || 'main'
    };
    if (sha) body.sha = sha;
    var res;
    try {
      res = await fetch(url, {
        method: 'PUT',
        headers: {
          'Authorization': 'Bearer ' + CFG.token,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json; charset=utf-8',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: JSON.stringify(body)
      });
    } catch (e) {
      throw new CloudError(t('网络请求失败：') + (e && e.message ? e.message : '无法连接'), 0, 0);
    }
    var resp = await res.text();
    if (!res.ok) {
      var msg = 'HTTP ' + res.status;
      try { var j = JSON.parse(resp); if (j.message) msg = j.message; } catch (ignored) {}
      throw new CloudError(msg, res.status, res.status);
    }
    var out = JSON.parse(resp);
    return { sha: (out.content && out.content.sha) || '' };
  }
  async function cloudPut(path, text, message, sha) {
    return cloudPutB64(path, utf8B64Encode(text), message, sha);
  }
  async function cloudDelete(path, message, sha) {
    if (!cloudReady() || !sha) return false;
    var url = 'https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' +
      encodeURIComponent(CFG.repo) + '/contents/' + encodePath(path);
    try {
      var res = await fetch(url, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer ' + CFG.token,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json; charset=utf-8',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: JSON.stringify({ message: message || ('delete ' + path), sha: sha, branch: CFG.branch || 'main' })
      });
      return res.ok;
    } catch (e) { return false; }
  }

  /** Read-modify-write a JSON file in the cloud with conflict retries. */
  async function cloudUpdateJson(path, mutate, message) {
    for (var i = 0; i < 4; i++) {
      var d = await cloudGet(path);
      var obj = null;
      if (d && d.text && d.text.trim()) {
        try { obj = JSON.parse(d.text); } catch (e) { obj = null; }
      }
      var next = mutate(obj);
      if (next === undefined) return null;
      try {
        return await cloudPut(path, JSON.stringify(next, null, 2) + '\n', message || ('update ' + path), d ? d.sha : null);
      } catch (e) {
        if (e && (e.status === 409 || e.status === 422)) { await sleep(280 * (i + 1)); continue; }
        throw e;
      }
    }
    throw new CloudError('HTTP 409', 409, 409);
  }

  /** Updates both users/<email>/profile.json and accounts.json with shared fields. */
  async function updateAccountAndProfile(email, profileFields, accountFields, message) {
    await cloudUpdateJson('users/' + email + '/profile.json', function (p) {
      if (!p || typeof p !== 'object') p = {};
      if (!p.email) p.email = email;
      if (!p.createdAt) p.createdAt = Date.now();
      Object.keys(profileFields || {}).forEach(function (k) { p[k] = profileFields[k]; });
      p.updatedAt = Date.now();
      return p;
    }, (message || 'update profile') + ' profile');
    await cloudUpdateJson('accounts.json', function (arr) {
      if (!Array.isArray(arr)) arr = [];
      var a = findAccount(arr, normalizeEmail(email));
      if (a) {
        Object.keys(accountFields || {}).forEach(function (k) { a[k] = accountFields[k]; });
        a.updatedAt = Date.now();
      }
      return arr;
    }, (message || 'update profile') + ' account');
  }

  /* ================================================================
   *  加密 / 哈希 / 账号
   * ================================================================ */
  function hex(bytes) {
    return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function hexToBytes(s) {
    var out = new Uint8Array(s.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }
  function randomHex(n) {
    var b = new Uint8Array(n || 16);
    crypto.getRandomValues(b);
    return hex(b);
  }
  async function sha256Hex(str) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return hex(new Uint8Array(buf));
  }
  async function pbkdf2Hex(password, saltHex, iterations) {
    var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: iterations || 12000,
      hash: 'SHA-1'
    }, key, 256);
    return hex(new Uint8Array(bits));
  }
  /* ---------- TOTP (RFC 6238, HMAC-SHA1, 30s, 6 digits) + Base32 ---------- */
  var B32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function base32Encode(bytes) {
    var bits = 0, value = 0, out = '';
    for (var i = 0; i < bytes.length; i++) {
      value = (value << 8) | (bytes[i] & 0xff);
      bits += 8;
      while (bits >= 5) {
        out += B32_ALPHABET.charAt((value >>> (bits - 5)) & 31);
        bits -= 5;
      }
    }
    if (bits > 0) out += B32_ALPHABET.charAt((value << (5 - bits)) & 31);
    return out;
  }
  function base32Decode(str) {
    var clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    var out = new Uint8Array(Math.floor(clean.length * 5 / 8));
    var bits = 0, value = 0, idx = 0;
    for (var i = 0; i < clean.length; i++) {
      var v = B32_ALPHABET.indexOf(clean.charAt(i));
      if (v < 0) continue;
      value = (value << 5) | v;
      bits += 5;
      if (bits >= 8) {
        out[idx++] = (value >>> (bits - 8)) & 0xff;
        bits -= 8;
      }
    }
    return out;
  }
  function generateTotpSecret() {
    var b = new Uint8Array(20);
    crypto.getRandomValues(b);
    return base32Encode(b);
  }
  async function totpCodeForCounter(secret, counter) {
    var key = base32Decode(secret);
    if (!key.length || !crypto.subtle) return '';
    var k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    var buf = new ArrayBuffer(8);
    var view = new DataView(buf);
    view.setUint32(0, Math.floor(counter / 4294967296));
    view.setUint32(4, counter >>> 0);
    var sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, buf));
    var off = sig[sig.length - 1] & 0x0f;
    var bin = ((sig[off] & 0x7f) << 24) | ((sig[off + 1] & 0xff) << 16) |
      ((sig[off + 2] & 0xff) << 8) | (sig[off + 3] & 0xff);
    return String(bin % 1000000).padStart(6, '0');
  }
  function constantTimeEqual(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  async function verifyTotp(secret, code) {
    var clean = String(code || '').replace(/[^0-9]/g, '');
    if (clean.length !== 6 || !secret) return false;
    var counter = Math.floor(Date.now() / 30000);
    for (var i = -1; i <= 1; i++) {
      try {
        var expect = await totpCodeForCounter(secret, counter + i);
        if (constantTimeEqual(expect, clean)) return true;
      } catch (e) {}
    }
    return false;
  }

  function normalizeEmail(s) { return String(s || '').trim().toLowerCase(); }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
  function nicknameFromEmail(e) { return String(e || '').split('@')[0] || '用户'; }

  async function readAccounts() {
    var d = await cloudGet('accounts.json');
    if (!d || !d.text || !d.text.trim()) return [];
    try { return JSON.parse(d.text); } catch (e) { return []; }
  }
  function findAccount(arr, email) {
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && String(arr[i].email || '').toLowerCase() === email) return arr[i];
    }
    return null;
  }
  function accountBlocked(acc) {
    if (!acc) return t('账号不存在');
    var st = acc.status || 'active';
    if (st === 'cancelled') return t('该账号已注销，无法登录');
    if (st === 'pending_delete' && acc.cancelAt > 0 && Date.now() >= acc.cancelAt) return t('该账号已注销，无法登录');
    return '';
  }
  function sessionFromAccount(acc, method) {
    return {
      email: acc.email,
      nickname: acc.nickname || nicknameFromEmail(acc.email),
      qq: acc.qq || '',
      avatarUrl: acc.avatarUrl || '',
      status: acc.status || 'active',
      cancelAt: acc.cancelAt || 0,
      method: method || 'email',
      github: acc.github || '',
      loginAt: Date.now()
    };
  }
  function saveSessionLocal() {
    if (!state.account) return;
    try { localStorage.setItem(LS.session, JSON.stringify(state.account)); } catch (e) {}
  }

  /* ================================================================
   *  登录会话：设备记录、远程退出校验
   * ================================================================ */
  async function registerWebSession(session, hints) {
    if (!session || !session.email || !cloudReady()) return session;
    var email = normalizeEmail(session.email);
    var candidate = session.sid || ('w_' + randomHex(16));
    var geo = (hints && hints.geo) || null;
    if (!geo || !geo.ip) geo = await fetchGeoInfo();
    var dev = (hints && hints.dev) || detectWebDevice();
    var now = Date.now();
    var doc = {
      id: candidate,
      sid: candidate,
      email: email,
      kind: 'web',
      client: 'web',
      platform: dev.platform,
      deviceName: dev.deviceName,
      deviceModel: '',
      browser: dev.browser,
      appName: 'AbyssSeek 网页版',
      os: dev.os,
      ip: geo.ip || '',
      region: geo.region || geo.location || '',
      location: geo.location || geo.region || '',
      ua: dev.ua || navigator.userAgent,
      createdAt: now,
      lastSeen: now,
      status: 'active',
      revoked: false,
      revokedAt: 0,
      revokedBy: ''
    };
    var path = 'users/' + email + '/sessions/' + candidate + '.json';
    for (var attempt = 0; attempt < 4; attempt++) {
      try {
        var existing = null;
        if (attempt > 0) {
          try { existing = await cloudGet(path); } catch (ignored) { existing = null; }
        }
        await cloudPut(path, JSON.stringify(doc, null, 2) + '\n', 'create web session ' + candidate,
          existing ? existing.sha : null);
        session.sid = candidate;
        session.createdAt = now;
        state.sessionTouchAt = now;
        return session;
      } catch (e) {
        if (e && (e.status === 409 || e.status === 422)) { await sleep(260 * (attempt + 1)); continue; }
        break;
      }
    }
    return session;
  }
  async function touchWebSession(force) {
    var acc = state.account;
    if (!acc || !acc.sid || !cloudReady()) return;
    var now = Date.now();
    if (!force && now - (state.sessionTouchAt || 0) < 5 * 60 * 1000) return;
    state.sessionTouchAt = now;
    var email = normalizeEmail(acc.email);
    var sid = acc.sid;
    try {
      await cloudUpdateJson('users/' + email + '/sessions/' + sid + '.json', function (s) {
        if (!s || typeof s !== 'object') return undefined;
        if (s.revoked || s.status === 'revoked') return undefined;
        if (s.email && normalizeEmail(s.email) !== email) return undefined;
        s.lastSeen = now;
        return s;
      }, 'touch web session ' + sid);
    } catch (e) {}
  }
  async function validateWebSession(force) {
    var acc = state.account;
    if (!acc || !cloudReady()) return true;
    if (!acc.sid) {
      try {
        await registerWebSession(acc);
        if (state.account && normalizeEmail(state.account.email) === normalizeEmail(acc.email)) saveSessionLocal();
      } catch (e) {}
      return true;
    }
    var now = Date.now();
    if (!force && now - (state.lastSessionCheckAt || 0) < 20000) return true;
    state.lastSessionCheckAt = now;
    var email = normalizeEmail(acc.email);
    var sid = acc.sid;
    try {
      var d = await cloudGet('users/' + email + '/sessions/' + sid + '.json');
      if (!state.account || normalizeEmail(state.account.email) !== email) return true;
      if (!d || !d.text) {
        forceSessionLogout(t('此设备已被退出登录，请重新登录'));
        return false;
      }
      var doc = JSON.parse(d.text);
      if (doc.revoked || doc.status === 'revoked' ||
          (doc.email && normalizeEmail(doc.email) !== email)) {
        forceSessionLogout(t('此设备已被退出登录，请重新登录'));
        return false;
      }
      touchWebSession(false);
      return true;
    } catch (e) {
      return true;
    }
  }
  function forceSessionLogout(msg) {
    if (!state.account) return;
    stopQrLogin(false);
    stopGithubLogin(false);
    logoutLocal();
    toast(msg || t('此设备已被退出登录，请重新登录'));
  }
  async function revokeWebSessionById(email, sid, by) {
    if (!email || !sid) return false;
    try {
      var done = false;
      await cloudUpdateJson('users/' + normalizeEmail(email) + '/sessions/' + sid + '.json',
        function (s) {
          if (!s || s.revoked || s.status === 'revoked') return undefined;
          s.revoked = true;
          s.status = 'revoked';
          s.revokedAt = Date.now();
          s.revokedBy = by || 'self';
          done = true;
          return s;
        }, 'revoke web session ' + sid);
      return done;
    } catch (e) { return false; }
  }
  async function listAccountSessions(email) {
    var target = normalizeEmail(email);
    var items = await cloudList('users/' + target + '/sessions');
    var files = items.filter(function (it) {
      return it && it.type === 'file' && /\.json$/i.test(it.name || '');
    });
    var rows = await Promise.all(files.map(async function (it) {
      try {
        var d = await cloudGet(it.path);
        if (!d || !d.text) return null;
        var o = JSON.parse(d.text);
        if (o.email && normalizeEmail(o.email) !== target) return null;
        o._id = String(it.name).replace(/\.json$/i, '');
        o._path = it.path;
        return o;
      } catch (e) { return null; }
    }));
    return rows.filter(function (o) { return o && !o.revoked && o.status !== 'revoked'; });
  }

  /* ================================================================
   *  UI 视图切换
   * ================================================================ */
  function showView(name) {
    state.view = name;
    document.body.dataset.view = name;
    ['welcome', 'email', 'qr', 'app'].forEach(function (v) {
      var el = $('#view-' + v);
      if (el) el.classList.toggle('hidden', v !== name);
    });
    window.scrollTo(0, 0);
  }
  function ensureAgreed() {
    if (!cloudReady()) { showCloudUnavailable(); return false; }
    var box = $('#agreeBox');
    if (box && box.checked) return true;
    var line = $('.agree-line');
    if (line) {
      line.classList.remove('shake');
      void line.offsetWidth;
      line.classList.add('shake');
    }
    toast(t('需要同意协议后才能登录'));
    return false;
  }

  function updateSyncState(mode, text) {
    state.syncStatus = mode || 'idle';
    var el = $('#syncState');
    if (!el) return;
    var label = text || '';
    if (!label) {
      if (mode === 'syncing') label = t('正在同步云端对话…');
      else if (mode === 'synced') label = t('云端已同步');
      else if (mode === 'error') label = t('同步失败');
    }
    el.dataset.sync = state.syncStatus;
    el.textContent = label;
    el.title = (mode === 'error') ? (label + ' · ' + t('点击重试')) : label;
    el.classList.toggle('hidden', !label);
  }

  /* ================================================================
   *  头像显示
   * ================================================================ */
  function qlogoUrl(qq) {
    return qq ? ('https://q1.qlogo.cn/g?b=qq&nk=' + encodeURIComponent(String(qq)) + '&s=640') : '';
  }
  function avatarUrlFor(acc) {
    if (!acc) return '';
    if (acc.qq) return qlogoUrl(acc.qq);
    if (acc.avatarUrl) return acc.avatarUrl;
    return state.avatarDataUrl || '';
  }
  function initialOf(acc) {
    var nick = (acc && (acc.nickname || nicknameFromEmail(acc.email))) || 'A';
    return (nick.trim().charAt(0) || 'A').toUpperCase();
  }
  function avatarInner(acc, initial) {
    var url = avatarUrlFor(acc);
    var img = url ? '<img src="' + esc(url) + '" alt="" onerror="this.style.display=\'none\'">' : '';
    return '<span class="avatar-fallback">' + esc(initial || 'A') + '</span>' + img;
  }

  /* ================================================================
   *  弹窗
   * ================================================================ */
  function openModal(html, opts) {
    opts = opts || {};
    var root = $('#modalRoot');
    root.innerHTML = html;
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    state.modalDismissible = opts.dismissible !== false;
    state.modalReturn = !!opts.returnToSettings;
    root.onclick = function (e) {
      if (e.target === root && state.modalDismissible) dismissModal();
    };
    $$('[data-close-modal]', root).forEach(function (b) {
      b.addEventListener('click', dismissModal);
    });
    return root;
  }
  function closeModal() {
    var root = $('#modalRoot');
    if (!root) return;
    root.classList.add('hidden');
    root.innerHTML = '';
    root.onclick = null;
    state.modalReturn = false;
  }
  /** 关闭设置项子弹窗时回到设置页，而不是直接落回对话页。 */
  function dismissModal() {
    var backToSettings = state.modalReturn && !!state.account;
    closeModal();
    if (backToSettings) openSettings();
  }

  /* ================================================================
   *  云端连接（由加密配置自动完成；加载失败时只提示重试）
   * ================================================================ */
  function showCloudUnavailable() {
    if (cloudReady()) return;
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(t('云端账号服务暂不可用')) + '</div>' +
        '<div class="modal-body"><p>' + esc(t('网络异常，请检查你的网络状况')) + '</p></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="cloud-reload">' + esc(t('确认')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: false }
    );
    $('[data-act="cloud-reload"]').addEventListener('click', function () { location.reload(); });
  }
  function confirmDialog(opts) {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(opts.title) + '</div>' +
        '<div class="modal-body">' + (opts.bodyHtml || '') + '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="cancel">' + esc(opts.cancelText || t('取消')) + '</button>' +
          '<button type="button" class="' + (opts.danger ? 'danger' : '') + '" data-act="ok">' + esc(opts.okText || t('确定')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!opts.returnToSettings }
    );
    $('[data-act="cancel"]').addEventListener('click', function () {
      if (state.modalReturn) dismissModal(); else closeModal();
    });
    $('[data-act="ok"]').addEventListener('click', function () {
      closeModal();
      if (opts.onOk) opts.onOk();
    });
  }
  function infoDialog(title, bodyHtml, okText) {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(title) + '</div>' +
        '<div class="modal-body">' + bodyHtml + '</div>' +
        '<div class="modal-actions"><button type="button" style="border-left:none" data-close-modal>' + esc(okText || t('确定')) + '</button></div>' +
      '</div>'
    );
  }

  var ICON = {
    globe: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c-3.5 2.4-3.5 14.8 0 17.2M12 3.4c3.5 2.4 3.5 14.8 0 17.2"/></svg>',
    contrast: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.7"/><path d="M12 3.3v17.4"/></svg>',
    text: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5.2 6.4h13.6M12 6.4v11.2M9.2 17.6h5.6"/></svg>',
    person: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 20c.6-3.8 3.6-5.6 7.2-5.6s6.6 1.8 7.2 5.6"/></svg>',
    storage: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><ellipse cx="12" cy="6.6" rx="8" ry="2.6"/><path d="M4 6.6v10.8c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6V6.6M4 12c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.7"/><path d="M12 10.8v5.6M12 7.6h.01"/></svg>',
    file: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 3.6h7.2l4.4 4.4v12.4H6.4z"/><path d="M13.6 3.6v4.4H18M8.6 13h6.8M8.6 16.6h4.8"/></svg>',
    help: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.7"/><path d="M9.7 9.5c.2-1.3 1.2-2.1 2.4-2.1 1.4 0 2.4.9 2.4 2.1 0 1.6-2.4 1.8-2.4 3.6M12 16.6h.01"/></svg>',
    logout: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4.6H5.6a1 1 0 0 0-1 1v12.8a1 1 0 0 0 1 1H10M14.4 8.2l3.8 3.8-3.8 3.8M8.6 12h9.2"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    scan: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 8V5.4A1.4 1.4 0 0 1 5.4 4H8M16 4h2.6A1.4 1.4 0 0 1 20 5.4V8M20 16v2.6a1.4 1.4 0 0 1-1.4 1.4H16M8 20H5.4A1.4 1.4 0 0 1 4 18.6V16"/><rect x="7.5" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="13" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="7.5" y="13" width="3.5" height="3.5" rx=".6"/></svg>',
    sync: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.3"/><path d="M19.4 4.4v4.2h-4.2"/></svg>',
    update: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7.6 8.4L12 4l4.4 4.4M4.6 20h14.8"/></svg>',
    image: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.4"/><circle cx="8.8" cy="9.6" r="1.5"/><path d="M4.4 17l4.8-4.4 3.4 3 2.6-2.3 4.4 4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="6.4" y="2.8" width="11.2" height="18.4" rx="2.4"/><path d="M10.4 18.2h3.2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.2l7.2 2.6v5.4c0 4.4-3 7.4-7.2 9.6-4.2-2.2-7.2-5.2-7.2-9.6V5.8z"/><path d="M9 12.2l2.2 2.2 4-4"/></svg>',
    github: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.5.1.7-.2.7-.5v-1.9c-2.7.6-3.3-1.1-3.3-1.1-.4-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.8.8.1-.6.3-1.1.6-1.3-2.2-.3-4.5-1.1-4.5-4.8 0-1.1.4-1.9 1-2.6-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 4.9 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.5 1 2.6 0 3.7-2.3 4.5-4.5 4.8.4.3.7.9.7 1.8v2.7c0 .3.2.6.7.5A9.8 9.8 0 0 0 12 2.2z"/></svg>'
  };

  function choiceDialog(opts) {
    var rows = opts.options.map(function (o, i) {
      return '<button type="button" class="choice-row" data-idx="' + i + '" data-value="' + esc(o.value) + '">' +
        '<span class="radio-mark' + (o.value === opts.current ? ' on' : '') + '"></span>' +
        '<span>' + esc(o.label) + '</span></button>';
    }).join('');
    var iconHtml = opts.icon ? '<div class="choice-head">' + (ICON[opts.icon] || '') + '<div class="choice-title">' + esc(opts.title) + '</div></div>' : '<div class="choice-head"><div class="choice-title">' + esc(opts.title) + '</div></div>';
    openModal(
      '<div class="choice-card">' + iconHtml + '<div class="choice-divider"></div>' +
        '<div class="choice-list">' + rows + '</div>' +
        '<div class="choice-divider"></div>' +
        '<button type="button" class="choice-confirm" data-choice-ok>' + esc(t('确认')) + '</button>' +
      '</div>',
      { dismissible: true, returnToSettings: !!opts.returnToSettings }
    );
    var selected = opts.current;
    var list = $('.choice-list');
    if (list) {
      var active = $('.radio-mark.on', list);
      if (active && active.parentNode && active.parentNode.scrollIntoView) {
        try { active.parentNode.scrollIntoView({ block: 'center' }); } catch (e) {}
      }
    }
    $$('.choice-row').forEach(function (row) {
      row.addEventListener('click', function () {
        selected = row.dataset.value;
        $$('.choice-row').forEach(function (r) { $('.radio-mark', r).classList.toggle('on', r === row); });
      });
    });
    $('[data-choice-ok]').addEventListener('click', function () {
      closeModal();
      if (opts.onConfirm) opts.onConfirm(selected);
    });
  }

  /* ================================================================
   *  主题 / 字体大小（跟随系统 / 80%–140% 滑块）
   * ================================================================ */
  function applyTheme(pref) {
    var mode = pref || localStorage.getItem(LS.theme) || 'system';
    var dark = mode === 'dark' || (mode === 'system' && !window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b0c10' : '#f4f6fb');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }
  function themeLabel(pref) {
    return pref === 'light' ? t('浅色') : (pref === 'dark' ? t('深色') : t('系统'));
  }
  function initFontPrefs() {
    try {
      if (localStorage.getItem(LS.fontFollow) == null && localStorage.getItem(LS.fontScale) == null && localStorage.getItem(LS.oldFont)) {
        var old = localStorage.getItem(LS.oldFont);
        var map = { '13.5': 0.9, '15': 1, '17': 1.13, '19': 1.27 };
        localStorage.setItem(LS.fontFollow, '0');
        localStorage.setItem(LS.fontScale, String(map[String(old)] || 1));
        localStorage.removeItem(LS.oldFont);
      }
    } catch (e) {}
  }
  function fontFollow() {
    try {
      var v = localStorage.getItem(LS.fontFollow);
      if (v == null) return true;
      return v === '1';
    } catch (e) { return true; }
  }
  function fontScale() {
    var v = 1;
    try { v = Number(localStorage.getItem(LS.fontScale)) || 1; } catch (e) { v = 1; }
    if (v < 0.8) v = 0.8;
    if (v > 1.4) v = 1.4;
    return v;
  }
  function setFontPrefs(follow, scale) {
    try {
      localStorage.setItem(LS.fontFollow, follow ? '1' : '0');
      localStorage.setItem(LS.fontScale, String(scale));
    } catch (e) {}
  }
  function effectiveScale(follow, scale) {
    return follow ? 1 : scale;
  }
  function applyFont(follow, scale) {
    var f = follow == null ? fontFollow() : follow;
    var s = scale == null ? fontScale() : scale;
    var eff = effectiveScale(f, s);
    document.documentElement.style.setProperty('--font-scale', String(eff));
    document.documentElement.style.setProperty('--chat-font', (15 * eff).toFixed(1) + 'px');
  }
  function fontSizeLabel() {
    if (fontFollow()) return t('跟随系统');
    var s = fontScale();
    return Math.abs(s - 1) < 0.001 ? t('标准') : (Math.round(s * 100) + '%');
  }

  /* ================================================================
   *  登录页交互
   * ================================================================ */
  function bindWelcome() {
    $('#btnGithub').addEventListener('click', function () {
      if (!ensureAgreed()) return;
      startGithubLogin();
    });
    $('#btnEmail').addEventListener('click', function () {
      if (!ensureAgreed()) return;
      $('#emailError').textContent = '';
      showView('email');
      setTimeout(function () { $('#emailInput').focus(); }, 80);
    });
    $('#btnQr').addEventListener('click', function () {
      if (!ensureAgreed()) return;
      showView('qr');
      startQrLogin();
    });
    $$('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (state.view === 'qr') {
          stopQrLogin(true);
          try { history.replaceState(null, '', location.pathname + location.search); } catch (ignored) {}
        }
        if (state.view === 'email') clearEmailForm();
        showView('welcome');
      });
    });
    var refreshQr = function () {
      stopQrLogin(true);
      startQrLogin();
    };
    if ($('#qrRefreshBtn')) $('#qrRefreshBtn').addEventListener('click', refreshQr);
    if ($('#qrRefreshTop')) $('#qrRefreshTop').addEventListener('click', refreshQr);
    $('#eyeBtn').addEventListener('click', function () {
      var p = $('#passInput');
      p.type = p.type === 'password' ? 'text' : 'password';
    });
    $$('#domainPills button').forEach(function (b) {
      b.addEventListener('click', function () {
        var inp = $('#emailInput');
        var v = inp.value.trim();
        var at = v.indexOf('@');
        if (at >= 0) v = v.slice(0, at);
        inp.value = (v || '') + '@' + b.dataset.domain;
        $('#passInput').focus();
      });
    });
    $('#emailForm').addEventListener('submit', function (e) {
      e.preventDefault();
      doEmailLogin();
    });
    var box = $('#agreeBox');
    if (box && localStorage.getItem(LS.seen) !== '1') {
      box.checked = false;
      setTimeout(function () {
        if (cloudReady() && state.view === 'welcome' && localStorage.getItem(LS.seen) !== '1') showAgreementDialog();
      }, 350);
    }
  }
  function showAgreementDialog() {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(t('用户协议及隐私政策')) + '</div>' +
        '<div class="modal-body">' +
          '<p>' + esc(t('需要同意协议后才能登录')) + '：' +
            '<a href="terms.html" target="_blank" rel="noopener">' + esc(t('用户协议')) + '</a> ' +
            esc(t('与')) + ' <a href="privacy.html" target="_blank" rel="noopener">' + esc(t('隐私政策')) + '</a>' +
          '</p>' +
          '<p>' + esc(t('与手机 App 共用同一个账号和云端对话')) + '。</p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="disagree">' + esc(t('拒绝')) + '</button>' +
          '<button type="button" data-act="agree">' + esc(t('同意')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: false }
    );
    $('[data-act="disagree"]').addEventListener('click', function () {
      var box = $('#agreeBox');
      if (box) box.checked = false;
      closeModal();
      toast(t('需要同意协议后才能登录'));
    });
    $('[data-act="agree"]').addEventListener('click', function () {
      localStorage.setItem(LS.seen, '1');
      var box = $('#agreeBox');
      if (box) box.checked = true;
      closeModal();
    });
  }
  function clearEmailForm() {
    $('#emailError').textContent = '';
    $('#passInput').value = '';
  }

  async function doEmailLogin() {
    if (state.loginBusy) return;
    var email = normalizeEmail($('#emailInput').value);
    var password = $('#passInput').value;
    var errEl = $('#emailError');
    errEl.textContent = '';
    if (!validEmail(email)) { errEl.textContent = t('请输入正确的邮箱地址'); return; }
    if (password.length < 6) { errEl.textContent = t('密码至少需要 6 位'); return; }
    if (!cloudReady()) { errEl.textContent = t('云端账号服务暂不可用'); return; }
    state.loginBusy = true;
    var btn = $('#emailSubmit');
    btn.disabled = true;
    btn.textContent = t('登录中…');
    showLoading(t('登录中…'));
    try {
      var arr = await readAccounts();
      var acc = findAccount(arr, email);
      var blocked = accountBlocked(acc);
      if (blocked) throw new Error(blocked);
      var hash = await pbkdf2Hex(password, acc.salt || '', acc.iter || 12000);
      if (String(hash).toLowerCase() !== String(acc.hash || '').toLowerCase()) throw new Error(t('邮箱或密码不正确'));
      if (acc.twoFactorEnabled && acc.totpSecret) {
        hideLoading(true);
        state.loginBusy = false;
        btn.disabled = false;
        btn.textContent = t('登录');
        showEmailTwoFactorDialog(email, acc);
        return;
      }
      var session = sessionFromAccount(acc, 'email');
      hideLoading(true);
      state.loginBusy = false;
      btn.disabled = false;
      btn.textContent = t('登录');
      clearEmailForm();
      enterApp(session);
      toast(t('登录') + ' · ' + session.nickname);
    } catch (e) {
      hideLoading(true);
      state.loginBusy = false;
      btn.disabled = false;
      btn.textContent = t('登录');
      errEl.textContent = (e && e.name === 'CloudError') ? (t('云端服务连接失败：') + e.message) : (e.message || t('登录失败'));
    }
  }


  function showEmailTwoFactorDialog(email, acc) {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(t('双重验证')) + '</div>' +
        '<div class="modal-body">' +
          '<p class="tfa-hint">' + esc(t('请输入验证器中的 6 位验证码')) + '</p>' +
          '<input id="emailTwoFaInput" class="field tfa-input" type="tel" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="' + esc(t('6 位验证码')) + '">' +
          '<div id="emailTwoFaError" class="form-error" role="alert"></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" data-act="verify-2fa">' + esc(t('验证')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true }
    );
    var input = $('#emailTwoFaInput');
    var err = $('#emailTwoFaError');
    var okBtn = $('[data-act="verify-2fa"]');
    if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 80);
    async function submit() {
      var code = (input && input.value || '').replace(/[^0-9]/g, '');
      err.textContent = '';
      if (code.length !== 6) { err.textContent = t('请输入 6 位双重验证码'); return; }
      okBtn.disabled = true;
      okBtn.textContent = t('正在验证…');
      try {
        var ok = await verifyTotp(acc.totpSecret, code);
        if (!ok) {
          err.textContent = t('双重验证码不正确');
          okBtn.disabled = false;
          okBtn.textContent = t('验证');
          if (input) { input.value = ''; input.focus(); }
          return;
        }
        var session = sessionFromAccount(acc, 'email');
        closeModal();
        clearEmailForm();
        enterApp(session);
        toast(t('登录') + ' · ' + session.nickname);
      } catch (e) {
        err.textContent = t('验证失败，请重试');
        okBtn.disabled = false;
        okBtn.textContent = t('验证');
      }
    }
    okBtn.addEventListener('click', submit);
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
  }

  /* ================================================================
   *  GitHub 登录（GitHub 设备授权流 + Actions 中继，无需手动配置令牌）
   * ================================================================ */
  function ghDismiss() {
    var wasBind = !!(state.gh && state.gh.mode === 'bind') || !!state.ghReturnSettings;
    if (wasBind) state.ghReturnSettings = false;
    stopGithubLogin(true);
    closeModal();
    if (wasBind && state.account) openSettings();
  }
  function stopGithubLogin(deleteRemote) {
    var g = state.gh;
    if (!g) { state.loginBusy = false; return; }
    g.alive = false;
    clearTimeout(g.pollTimer);
    clearInterval(g.tickTimer);
    state.gh = null;
    state.loginBusy = false;
    if (deleteRemote && g.sid && g.sha) {
      var sid = g.sid, sha = g.sha;
      setTimeout(function () { cloudDelete('ghlogins/' + sid + '.json', 'cleanup github login session', sha); }, 30);
    }
  }
  var GH_ICON_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="currentColor"><path d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.5.1.7-.2.7-.5v-1.9c-2.7.6-3.3-1.1-3.3-1.1-.4-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.8.8.1-.6.3-1.1.6-1.3-2.2-.3-4.5-1.1-4.5-4.8 0-1.1.4-1.9 1-2.6-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 4.9 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.5 1 2.6 0 3.7-2.3 4.5-4.5 4.8.4.3.7.9.7 1.8v2.7c0 .3.2.6.7.5A9.8 9.8 0 0 0 12 2.2z"/></svg>';
  function findGithubAccount(arr, gh) {
    var id = String((gh && gh.id) == null ? '' : gh.id);
    var login = String((gh && gh.login) || '').toLowerCase();
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i];
      if (!a) continue;
      if (id && a.githubId != null && String(a.githubId) === id) return a;
      if (login && String(a.github || '').toLowerCase() === login) return a;
    }
    return null;
  }
  async function syncGithubProfileFields(email, gh) {
    var path = 'users/' + email + '/profile.json';
    try {
      var d = await cloudGet(path);
      var o = (d && d.text) ? JSON.parse(d.text) : { email: email, createdAt: Date.now() };
      o.github = gh.login;
      o.githubId = String(gh.id || '');
      o.githubName = gh.name || '';
      o.githubAvatar = gh.avatarUrl || '';
      o.updatedAt = Date.now();
      await cloudPut(path, JSON.stringify(o, null, 2) + '\n', 'sync github profile ' + email, d ? d.sha : null);
    } catch (ignored) {}
  }
  async function bindGithubToCurrentAccount(gh) {
    if (!gh || !gh.login) throw new Error(t('登录失败'));
    if (!state.account) throw new Error(t('账号不存在，请重新登录'));
    var email = normalizeEmail(state.account.email);
    var lastErr = null;
    for (var attempt = 0; attempt < 5; attempt++) {
      try {
        var d = await cloudGet('accounts.json');
        var arr = [];
        if (d && d.text && d.text.trim()) {
          try { arr = JSON.parse(d.text); } catch (ignored) { arr = []; }
        }
        if (!Array.isArray(arr)) arr = [];
        var acc = findAccount(arr, email);
        if (!acc) throw new Error(t('账号不存在，请重新登录'));
        var blocked = accountBlocked(acc);
        if (blocked) throw new Error(blocked);
        var existing = findGithubAccount(arr, gh);
        if (existing && normalizeEmail(existing.email) !== email) {
          throw new Error(t('该 GitHub 账号已绑定其他 AbyssSeek 账号'));
        }
        acc.github = gh.login;
        acc.githubId = String(gh.id || '');
        acc.githubName = gh.name || '';
        acc.githubAvatar = gh.avatarUrl || '';
        acc.updatedAt = Date.now();
        await cloudPut('accounts.json', JSON.stringify(arr, null, 2) + '\n', 'bind github ' + email, d ? d.sha : null);
        await syncGithubProfileFields(email, gh);
        return acc;
      } catch (e) {
        lastErr = e;
        if (e && (e.status === 409 || e.status === 422)) { await sleep(280 * (attempt + 1)); continue; }
        throw e;
      }
    }
    throw lastErr || new Error(t('绑定失败，请重试'));
  }

  async function unbindGithubFromCurrentAccount() {
    if (!state.account) throw new Error(t('账号不存在，请重新登录'));
    var email = normalizeEmail(state.account.email);
    var lastErr = null;
    for (var attempt = 0; attempt < 5; attempt++) {
      try {
        var d = await cloudGet('accounts.json');
        var arr = [];
        if (d && d.text && d.text.trim()) {
          try { arr = JSON.parse(d.text); } catch (ignored) { arr = []; }
        }
        if (!Array.isArray(arr)) arr = [];
        var acc = findAccount(arr, email);
        if (!acc) throw new Error(t('账号不存在，请重新登录'));
        acc.github = '';
        acc.githubId = '';
        acc.githubName = '';
        acc.githubAvatar = '';
        acc.updatedAt = Date.now();
        await cloudPut('accounts.json', JSON.stringify(arr, null, 2) + '\n', 'unbind github ' + email, d ? d.sha : null);
        try {
          var pd = await cloudGet('users/' + email + '/profile.json');
          var po = (pd && pd.text) ? JSON.parse(pd.text) : null;
          if (po) {
            po.github = ''; po.githubId = ''; po.githubName = ''; po.githubAvatar = '';
            po.updatedAt = Date.now();
            await cloudPut('users/' + email + '/profile.json', JSON.stringify(po, null, 2) + '\n', 'unbind github profile ' + email, pd ? pd.sha : null);
          }
        } catch (ignored) {}
        return;
      } catch (e) {
        lastErr = e;
        if (e && (e.status === 409 || e.status === 422)) { await sleep(280 * (attempt + 1)); continue; }
        throw e;
      }
    }
    throw lastErr || new Error(t('操作失败，请重试'));
  }

  async function registerOrBindGithubAccount(gh, email, password) {
    if (!gh || !gh.login) throw new Error(t('登录失败'));
    var lastErr = null;
    for (var attempt = 0; attempt < 5; attempt++) {
      try {
        var d = await cloudGet('accounts.json');
        var arr = [];
        if (d && d.text && d.text.trim()) {
          try { arr = JSON.parse(d.text); } catch (ignored) { arr = []; }
        }
        if (!Array.isArray(arr)) arr = [];
        var now = Date.now();
        var bound = findGithubAccount(arr, gh);
        if (bound) {
          var bBlocked = accountBlocked(bound);
          if (bBlocked) throw new Error(bBlocked);
          return bound;
        }
        var acc = findAccount(arr, email);
        if (acc) {
          var blocked = accountBlocked(acc);
          if (blocked) throw new Error(blocked);
          var boundId = String(acc.githubId == null ? '' : acc.githubId);
          var boundLogin = String(acc.github || '');
          var isMine = (boundId && gh.id && boundId === String(gh.id)) ||
            (!boundId && boundLogin && boundLogin.toLowerCase() === String(gh.login).toLowerCase());
          if (!isMine && (boundId || boundLogin)) throw new Error(t('该邮箱已绑定其他 GitHub 账号'));
          if (!acc.salt || !acc.hash) throw new Error(t('该邮箱已注册，请输入该账号的原密码进行绑定'));
          var accHash = await pbkdf2Hex(password, acc.salt, acc.iter || 12000);
          if (String(accHash).toLowerCase() !== String(acc.hash || '').toLowerCase()) {
            throw new Error(t('该邮箱已注册，请输入该账号的原密码进行绑定'));
          }
          acc.github = gh.login;
          acc.githubId = String(gh.id || '');
          acc.githubName = gh.name || '';
          acc.githubAvatar = gh.avatarUrl || '';
          acc.updatedAt = now;
          await cloudPut('accounts.json', JSON.stringify(arr, null, 2) + '\n', 'bind github ' + email, d ? d.sha : null);
          await syncGithubProfileFields(email, gh);
          return acc;
        }
        var salt = randomHex(16);
        var hash = await pbkdf2Hex(password, salt, 12000);
        var nick = (gh.name && gh.name.trim()) ? gh.name.trim() : (gh.login || nicknameFromEmail(email));
        if (nick.length > 60) nick = nick.slice(0, 60);
        var fresh = {
          email: email,
          salt: salt,
          hash: hash,
          iter: 12000,
          createdAt: now,
          updatedAt: now,
          status: 'active',
          qq: '',
          nickname: nick,
          deviceId: 'web-' + randomHex(8),
          github: gh.login,
          githubId: String(gh.id || ''),
          githubName: gh.name || '',
          githubAvatar: gh.avatarUrl || ''
        };
        arr.push(fresh);
        await cloudPut('accounts.json', JSON.stringify(arr, null, 2) + '\n', 'register github ' + email, d ? d.sha : null);
        try {
          await cloudPut('users/' + email + '/profile.json', JSON.stringify({
            email: email, nickname: nick, qq: '', avatarUrl: '', status: 'active', createdAt: now, updatedAt: now,
            github: gh.login, githubId: String(gh.id || ''), githubName: gh.name || '', githubAvatar: gh.avatarUrl || ''
          }, null, 2) + '\n', 'create github profile ' + email, null);
        } catch (ignored) {}
        try {
          await cloudPut('users/' + email + '/chats.json', JSON.stringify({
            email: email, updatedAt: now, convs: [], deleted: []
          }, null, 2) + '\n', 'create github chats ' + email, null);
        } catch (ignored) {}
        return fresh;
      } catch (e) {
        lastErr = e;
        if (e && (e.status === 409 || e.status === 422)) { await sleep(280 * (attempt + 1)); continue; }
        throw e;
      }
    }
    throw lastErr || new Error(t('注册失败，请重试'));
  }
  function renderGithubDialog(kind, data) {
    data = data || {};
    var ghMode = data.mode === 'bind' ? 'bind' : 'login';
    var ghTitle = ghMode === 'bind' ? t('绑定 GitHub') : t('GitHub 登录');
    var body = '';
    var closeX = '<button type="button" class="modal-close-x" id="ghClose" aria-label="' + esc(t('关闭')) + '">×</button>';
    if (kind === 'loading' || kind === 'verifying') {
      body = '<div class="gh-head">' +
          '<div class="gh-badge">' + GH_ICON_SVG + '</div>' +
          '<div class="gh-title">' + esc(ghTitle) + '</div>' +
        '</div>' +
        '<div class="gh-status">' + esc(kind === 'verifying' ? (ghMode === 'bind' ? t('正在绑定 GitHub…') : t('正在校验 GitHub 授权…')) : t('正在连接 GitHub…')) + '</div>' +
        W10_SPINNER_SVG.replace('class="w10-spinner"', 'class="w10-spinner gh-spinner"') +
        '<div class="gh-actions"><button type="button" class="btn btn-ghost" id="ghCancel">' + esc(t('取消')) + '</button></div>';
    } else if (kind === 'code') {
      var code = data.userCode || '';
      body = '<div class="gh-head">' +
          '<div class="gh-badge">' + GH_ICON_SVG + '</div>' +
          '<div class="gh-title">' + esc(ghTitle) + '</div>' +
          '<div class="gh-status">' + esc(t('在 GitHub 输入下面的授权码')) + '</div>' +
        '</div>' +
        '<div class="gh-code-box"><div class="gh-code" id="ghCode">' + esc(code) + '</div></div>' +
        '<div class="gh-hint">' + esc(t('等待你在 GitHub 上确认授权…')) + '<br><span id="ghExpire"></span></div>' +
        '<div class="gh-actions">' +
          '<button type="button" class="btn btn-primary" id="ghOpen">' + esc(t('打开 GitHub 授权页')) + '</button>' +
          '<div class="row2"><button type="button" class="btn btn-ghost" id="ghCopy">' + esc(t('复制授权码')) + '</button>' +
          '<button type="button" class="btn btn-ghost" id="ghCancel">' + esc(t('取消')) + '</button></div>' +
        '</div>';
    } else if (kind === 'register') {
      var gh = data.gh || {};
      body = '<div class="gh-head">' +
          '<div class="gh-badge">' + GH_ICON_SVG + '</div>' +
          '<div class="gh-title">' + esc(t('注册 AbyssSeek 账号')) + '</div>' +
          '<div class="gh-status">GitHub <strong>@' + esc(gh.login || '') + '</strong> · ' + esc(t('尚未绑定 AbyssSeek 账号')) + '</div>' +
        '</div>' +
        '<div class="gh-register-form" id="ghRegForm">' +
          '<label class="field-label" for="ghRegEmail">' + esc(t('邮箱')) + '</label>' +
          '<input id="ghRegEmail" class="field" type="email" inputmode="email" autocomplete="username" value="' + esc(gh.email || '') + '" placeholder="' + esc(t('邮箱')) + '">' +
          '<label class="field-label" for="ghRegPass">' + esc(t('设置登录密码（至少 6 位，之后可用邮箱登录）')) + '</label>' +
          '<input id="ghRegPass" class="field" type="password" autocomplete="new-password" placeholder="' + esc(t('密码')) + '">' +
          '<div class="gh-register-hint">' + esc(t('注册后可直接用该邮箱和密码登录；已有账号请输入原邮箱和密码绑定 GitHub。')) + '</div>' +
          '<div id="ghRegError" class="gh-register-error" role="alert"></div>' +
          '<div class="gh-actions">' +
            '<button type="button" class="btn btn-primary" id="ghRegSubmit">' + esc(t('注册并登录')) + '</button>' +
            '<button type="button" class="btn btn-ghost" id="ghCancel">' + esc(t('取消')) + '</button>' +
          '</div>' +
        '</div>';
    } else {
      body = '<div class="gh-head">' +
          '<div class="gh-badge">' + GH_ICON_SVG + '</div>' +
          '<div class="gh-title">' + esc(ghTitle) + '</div>' +
        '</div>' +
        '<div class="gh-error">' + esc(data.message || t('登录失败')) + '</div>' +
        '<div class="gh-actions">' +
          '<button type="button" class="btn btn-primary" id="ghRetry">' + esc(t('重新开始')) + '</button>' +
          '<button type="button" class="btn btn-ghost" id="ghClose">' + esc(t('关闭')) + '</button>' +
        '</div>';
    }
    var root = openModal('<div class="modal-card gh-card rel">' + closeX + body + '</div>', { dismissible: false });
    root.onclick = function (e) { if (e.target === root) ghDismiss(); };
    $$('#ghClose').forEach(function (b) { b.addEventListener('click', ghDismiss); });
    var cancelBtn = $('#ghCancel');
    if (cancelBtn) cancelBtn.addEventListener('click', ghDismiss);
    var retryBtn = $('#ghRetry');
    if (retryBtn) retryBtn.addEventListener('click', function () { startGithubLogin(ghMode); });
    var emailBtn = $('#ghUseEmail');
    if (emailBtn) emailBtn.addEventListener('click', function () { ghDismiss(); showView('email'); setTimeout(function () { $('#emailInput').focus(); }, 80); });
    var openBtn = $('#ghOpen');
    if (openBtn) openBtn.addEventListener('click', function () {
      var url = (data.verificationUri || 'https://github.com/login/device');
      var sep = url.indexOf('?') >= 0 ? '&' : '?';
      if (data.userCode) url += sep + 'user_code=' + encodeURIComponent(data.userCode);
      window.open(url, '_blank', 'noopener,noreferrer');
    });
    var copyBtn = $('#ghCopy');
    if (copyBtn) copyBtn.addEventListener('click', function () { copyText(data.userCode || '', t('已复制')); });
    if (kind === 'register') {
      var emailInput = $('#ghRegEmail');
      var passInput = $('#ghRegPass');
      var errEl = $('#ghRegError');
      var submitBtn = $('#ghRegSubmit');
      var busy = false;
      var submitRegister = async function () {
        if (busy) return;
        var email = normalizeEmail(emailInput ? emailInput.value : '');
        var password = passInput ? passInput.value : '';
        errEl.textContent = '';
        if (!validEmail(email)) { errEl.textContent = t('请输入正确的邮箱地址'); return; }
        if (password.length < 6) { errEl.textContent = t('密码至少需要 6 位'); return; }
        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = t('正在注册…');
        try {
          var acc = await registerOrBindGithubAccount(data.gh || {}, email, password);
          var blocked = accountBlocked(acc);
          if (blocked) throw new Error(blocked);
          if (acc.twoFactorEnabled && acc.totpSecret) {
            showGithubTwoFactorDialog(acc, acc.github || (data.gh && data.gh.login) || '');
            return;
          }
          var session = sessionFromAccount(acc, 'github');
          session.github = String(acc.github || (data.gh && data.gh.login) || '');
          closeModal();
          enterApp(session);
          toast(t('GitHub 登录成功') + ' · ' + session.nickname);
        } catch (e) {
          errEl.textContent = (e && e.name === 'CloudError') ? (t('云端服务连接失败：') + e.message) : ((e && e.message) ? e.message : t('注册失败，请重试'));
          busy = false;
          submitBtn.disabled = false;
          submitBtn.textContent = t('注册并登录');
        }
      };
      if (submitBtn) submitBtn.addEventListener('click', submitRegister);
      if (passInput) passInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitRegister(); } });
      if (emailInput && !emailInput.value) setTimeout(function () { try { emailInput.focus(); } catch (e) {} }, 80);
    }
    if (kind === 'code') updateGhExpire(data);
  }
  function updateGhExpire(data) {
    var el = $('#ghExpire');
    if (!el || !data || !data.expiresAt) return;
    var left = Math.max(0, Number(data.expiresAt) - Date.now());
    var sec = Math.ceil(left / 1000);
    var mm = String(Math.floor(sec / 60)).padStart(2, '0');
    var ss = String(sec % 60).padStart(2, '0');
    el.textContent = mm + ':' + ss;
  }
  async function startGithubLogin(mode) {
    mode = mode === 'bind' ? 'bind' : 'login';
    if (state.loginBusy) return;
    if (!cloudReady()) { showCloudUnavailable(); return; }
    stopGithubLogin(true);
    state.loginBusy = true;
    state.ghReturnSettings = mode === 'bind';
    var g = { alive: true, mode: mode, sid: randomHex(16), sha: '', doc: null, lastStatus: '', polling: false, handled: false, pollTimer: 0, tickTimer: 0, startedAt: Date.now() };
    state.gh = g;
    renderGithubDialog('loading', { mode: mode });
    try {
      var res = await fetch('https://api.github.com/repos/' + GH_OWNER + '/' + GH_REPO + '/actions/workflows/' + GH_WORKFLOW + '/dispatches', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + CFG.token,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json; charset=utf-8',
          'X-GitHub-Api-Version': '2022-11-28'
        },
        body: JSON.stringify({ ref: 'main', inputs: { sid: g.sid } })
      });
      if (res.status !== 204) {
        var msg = 'HTTP ' + res.status;
        try { var j = await res.json(); if (j && j.message) msg = j.message; } catch (ignored) {}
        throw new Error(msg);
      }
      if (!g.alive || state.gh !== g) return;
      g.pollTimer = setTimeout(function () { pollGithubLogin(g); }, 900);
      g.tickTimer = setInterval(function () { if (g.doc) updateGhExpire(g.doc); }, 500);
    } catch (e) {
      if (!g.alive) return;
      stopGithubLogin(true);
      renderGithubDialog('error', { message: t('无法启动 GitHub 登录：') + ((e && e.message) || t('网络错误')), mode: g.mode });
    }
  }
  async function pollGithubLogin(g) {
    if (!g || !g.alive || state.gh !== g || g.polling) return;
    g.polling = true;
    try {
      var d = await cloudGet('ghlogins/' + g.sid + '.json');
      if (!g.alive || state.gh !== g) return;
      if (!d || !d.text) {
        if (Date.now() - (g.startedAt || 0) > 60000) {
          clearTimeout(g.pollTimer); clearInterval(g.tickTimer);
          stopGithubLogin(false);
          renderGithubDialog('error', { message: t('无法启动 GitHub 登录：GitHub Actions 无响应'), mode: g.mode });
        }
        return;
      }
      var obj;
      try { obj = JSON.parse(d.text); } catch (ignored) { return; }
      g.doc = obj;
      g.sha = d.sha || g.sha;
      var st = obj.status || 'pending';
      if (st === 'pending') {
        if (obj.userCode) {
          if (g.lastStatus !== 'code') {
            g.lastStatus = 'code';
            renderGithubDialog('code', { userCode: obj.userCode, verificationUri: obj.verificationUri, expiresAt: obj.expiresAt, mode: g.mode });
          } else {
            updateGhExpire(obj);
          }
        }
        if (obj.expiresAt && Date.now() > Number(obj.expiresAt)) {
          clearTimeout(g.pollTimer); clearInterval(g.tickTimer);
          stopGithubLogin(false);
          renderGithubDialog('error', { message: t('GitHub 授权已过期，请重试'), mode: g.mode });
        }
      } else if (st === 'scanned') {
        if (g.lastStatus !== 'code') { g.lastStatus = 'code'; renderGithubDialog('code', { userCode: obj.userCode, verificationUri: obj.verificationUri, expiresAt: obj.expiresAt, mode: g.mode }); }
      } else if (st === 'authorized') {
        if (g.handled) return;
        g.handled = true;
        clearTimeout(g.pollTimer); clearInterval(g.tickTimer);
        if (g.lastStatus !== 'verifying') { g.lastStatus = 'verifying'; renderGithubDialog('verifying', { mode: g.mode }); }
        await finishGithubLogin(g, obj);
        return;
      } else if (st === 'denied' || st === 'expired' || st === 'error') {
        clearTimeout(g.pollTimer); clearInterval(g.tickTimer);
        stopGithubLogin(false);
        var errMsg = st === 'denied' ? t('GitHub 授权已取消') : (st === 'expired' ? t('GitHub 授权已过期，请重试') : (obj.message || t('网络错误')));
        renderGithubDialog('error', { message: errMsg, mode: g.mode });
        return;
      }
    } catch (e) {
      // 偶发网络错误不打断，继续等待下一次
    } finally {
      g.polling = false;
      if (g.alive && state.gh === g && !g.handled) {
        g.pollTimer = setTimeout(function () { pollGithubLogin(g); }, 1500);
      }
    }
  }
  function showGithubTwoFactorDialog(acc, ghLogin) {
    var email = normalizeEmail(acc.email || '');
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(t('双重验证')) + '</div>' +
        '<div class="modal-body">' +
          '<p class="tfa-hint">' + esc(t('请输入验证器中的 6 位验证码')) + '</p>' +
          '<input id="ghTwoFaInput" class="field tfa-input" type="tel" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="' + esc(t('6 位验证码')) + '">' +
          '<div id="ghTwoFaError" class="form-error" role="alert"></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" data-act="verify-gh-2fa">' + esc(t('验证')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true }
    );
    var input = $('#ghTwoFaInput');
    var err = $('#ghTwoFaError');
    var okBtn = $('[data-act="verify-gh-2fa"]');
    if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 80);
    async function submit() {
      var code = (input && input.value || '').replace(/[^0-9]/g, '');
      err.textContent = '';
      if (code.length !== 6) { err.textContent = t('请输入 6 位双重验证码'); return; }
      okBtn.disabled = true;
      okBtn.textContent = t('正在验证…');
      try {
        var ok = await verifyTotp(acc.totpSecret, code);
        if (!ok) {
          err.textContent = t('双重验证码不正确');
          okBtn.disabled = false;
          okBtn.textContent = t('验证');
          if (input) { input.value = ''; input.focus(); }
          return;
        }
        var session = sessionFromAccount(acc, 'github');
        session.github = String(acc.github || ghLogin || '');
        closeModal();
        enterApp(session);
        toast(t('GitHub 登录成功') + ' · ' + session.nickname);
      } catch (e) {
        err.textContent = t('验证失败，请重试');
        okBtn.disabled = false;
        okBtn.textContent = t('验证');
      }
    }
    okBtn.addEventListener('click', submit);
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
  }
  function openGithubBoundDialog(login) {
    if (!state.account) return;
    openModal(
      '<div class="modal-card gh-card gh-bind-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="gh-head">' +
          '<div class="gh-badge">' + GH_ICON_SVG + '</div>' +
          '<div class="gh-title">' + esc(t('GitHub 绑定')) + '</div>' +
          '<div class="gh-account-pill">@' + esc(login) + '</div>' +
        '</div>' +
        '<div class="gh-bind-note">' + esc(t('已绑定 GitHub 账号，可直接用该账号登录 AbyssSeek。')) + '</div>' +
        '<div class="gh-bind-email">' + esc(state.account.email || '') + '</div>' +
        '<div class="gh-actions">' +
          '<button type="button" class="btn btn-primary" data-close-modal>' + esc(t('完成')) + '</button>' +
          '<button type="button" class="btn btn-ghost gh-unbind-btn" id="ghUnbindBtn">' + esc(t('解除绑定')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: true }
    );
    var btn = $('#ghUnbindBtn');
    if (btn) btn.addEventListener('click', async function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = t('正在解除绑定…');
      try {
        await unbindGithubFromCurrentAccount();
        state.account.github = '';
        state.account.githubId = '';
        state.account.githubName = '';
        state.account.githubAvatar = '';
        saveSessionLocal();
        toast(t('已解除 GitHub 绑定'));
        openSettings();
      } catch (e) {
        toast((e && e.message) ? e.message : t('操作失败，请重试'));
        btn.disabled = false;
        btn.textContent = t('解除绑定');
      }
    });
  }

  async function finishGithubLogin(g, obj) {
    var login = String(obj.login || '').trim();
    try {
      if (!login) throw new Error(t('登录失败'));
      var gh = {
        id: obj.githubId == null ? '' : String(obj.githubId),
        login: login,
        name: String(obj.name || ''),
        email: normalizeEmail(obj.email || ''),
        avatarUrl: String(obj.avatarUrl || '')
      };
      if (g && g.mode === 'bind') {
        if (g.sid && g.sha) {
          var bsid = g.sid, bsha = g.sha;
          setTimeout(function () { cloudDelete('ghlogins/' + bsid + '.json', 'cleanup github login session', bsha); }, 30);
        }
        stopGithubLogin(false);
        state.loginBusy = false;
        var bound = await bindGithubToCurrentAccount(gh);
        state.account.github = bound.github || gh.login;
        state.account.githubId = String(bound.githubId || gh.id || '');
        state.account.githubName = bound.githubName || gh.name || '';
        state.account.githubAvatar = bound.githubAvatar || gh.avatarUrl || '';
        saveSessionLocal();
        state.ghReturnSettings = false;
        closeModal();
        toast(t('GitHub 绑定成功') + ' · @' + (bound.github || gh.login));
        openSettings();
        return;
      }
      var arr = await readAccounts();
      var acc = findGithubAccount(arr, gh);
      if (!acc) {
        if (g && g.sid && g.sha) {
          var sid = g.sid, sha = g.sha;
          setTimeout(function () { cloudDelete('ghlogins/' + sid + '.json', 'cleanup github login session', sha); }, 30);
        }
        stopGithubLogin(false);
        state.loginBusy = false;
        renderGithubDialog('register', { gh: gh });
        return;
      }
      var blocked = accountBlocked(acc);
      if (blocked) throw new Error(blocked);
      if (g && g.sid && g.sha) {
        var sid2 = g.sid, sha2 = g.sha;
        setTimeout(function () { cloudDelete('ghlogins/' + sid2 + '.json', 'cleanup github login session', sha2); }, 30);
      }
      stopGithubLogin(false);
      state.loginBusy = false;
      if (acc.twoFactorEnabled && acc.totpSecret) {
        showGithubTwoFactorDialog(acc, acc.github || login);
        return;
      }
      var session = sessionFromAccount(acc, 'github');
      session.github = String(acc.github || login);
      closeModal();
      enterApp(session);
      toast(t('GitHub 登录成功') + ' · ' + session.nickname);
    } catch (e) {
      var failMode = g && g.mode === 'bind' ? 'bind' : 'login';
      stopGithubLogin(true);
      renderGithubDialog('error', { message: (e && e.message) ? e.message : (failMode === 'bind' ? t('绑定失败，请重试') : t('登录失败')), mode: failMode });
    }
  }

  /* ================================================================
   *  扫码登录（网页端）
   * ================================================================ */
  function detectDevice() {
    var ua = navigator.userAgent || '';
    var os = t('未知设备');
    if (/HarmonyOS/i.test(ua)) os = 'HarmonyOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    var br = 'Browser';
    var m;
    if ((m = ua.match(/Edg\/(\d+)/))) br = 'Edge ' + m[1];
    else if ((m = ua.match(/OPR\/(\d+)/))) br = 'Opera ' + m[1];
    else if ((m = ua.match(/Chrome\/(\d+)/))) br = 'Chrome ' + m[1];
    else if ((m = ua.match(/Firefox\/(\d+)/))) br = 'Firefox ' + m[1];
    else if ((m = ua.match(/Version\/(\d+).*Safari/))) br = 'Safari ' + m[1];
    var mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    return os + ' · ' + br + ' · ' + (mobile ? 'Mobile' : 'Desktop');
  }
  function detectWebDevice() {
    var ua = navigator.userAgent || '';
    var os = t('未知设备');
    var osFull = '';
    var m;
    if (/HarmonyOS/i.test(ua)) os = 'HarmonyOS';
    else if (/Android/i.test(ua)) {
      os = 'Android';
      if ((m = ua.match(/Android\s+([0-9.]+)/))) osFull = 'Android ' + m[1];
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      os = 'iOS';
      if ((m = ua.match(/OS (\d+[_.\d]*) like Mac OS X/))) osFull = 'iOS ' + m[1].replace(/_/g, '.');
    } else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    var br = 'Browser';
    var bv = '';
    if ((m = ua.match(/Edg\/(\d+)/))) { br = 'Edge'; bv = m[1]; }
    else if ((m = ua.match(/OPR\/(\d+)/))) { br = 'Opera'; bv = m[1]; }
    else if ((m = ua.match(/Chrome\/(\d+)/))) { br = 'Chrome'; bv = m[1]; }
    else if ((m = ua.match(/Firefox\/(\d+)/))) { br = 'Firefox'; bv = m[1]; }
    else if ((m = ua.match(/Version\/(\d+).*Safari/))) { br = 'Safari'; bv = m[1]; }
    var browser = br + (bv ? ' ' + bv : '');
    var mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    var osLabel = osFull || os;
    return {
      platform: os,
      os: osLabel,
      browser: browser,
      deviceName: browser + ' · ' + osLabel,
      client: 'web',
      mobile: mobile,
      ua: ua
    };
  }
  function joinRegionParts(parts) {
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = String(parts[i] == null ? '' : parts[i]).trim();
      if (!p) continue;
      var dup = false;
      for (var j = 0; j < out.length; j++) {
        if (out[j] === p || out[j].indexOf(p) >= 0 || p.indexOf(out[j]) >= 0) { dup = true; break; }
      }
      if (!dup) out.push(p);
    }
    return out.join(' · ');
  }
  async function fetchGeoInfo() {
    var result = { ip: '', region: '', location: '' };
    try {
      var r = await Promise.race([
        fetch('https://ipwho.is/?lang=zh-CN', { cache: 'no-store' }),
        new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 4200); })
      ]);
      if (r && r.ok) {
        var j = await r.json();
        if (j && j.success !== false && j.ip) {
          result.ip = String(j.ip || '');
          result.region = joinRegionParts([j.country, j.region, j.city]);
          result.location = result.region;
        }
      }
    } catch (e) {}
    if (!result.ip) {
      var ip = await fetchIP();
      if (ip && ip !== t('未知 IP')) result.ip = ip;
    }
    return result;
  }
  async function fetchIP() {
    function withTimeout(p, ms) {
      return new Promise(function (resolve, reject) {
        var done = false;
        var tm = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
        p.then(function (v) { if (!done) { done = true; clearTimeout(tm); resolve(v); } },
               function (e) { if (!done) { done = true; clearTimeout(tm); reject(e); } });
      });
    }
    function okIP(s) {
      s = String(s || '').trim();
      if (/^[0-9a-fA-F:.]{3,45}$/.test(s) && s.indexOf('.') >= 0 || /^[0-9a-fA-F:]{4,45}$/.test(s)) return s;
      throw new Error('bad ip');
    }
    var jobs = [
      withTimeout(fetch('https://ipv4.icanhazip.com', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(okIP), 3500),
      withTimeout(fetch('https://api.ip.sb/ip', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(okIP), 3500),
      withTimeout(fetch('https://ipinfo.io/ip', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(okIP), 3500)
    ];
    try {
      if (typeof Promise.any === 'function') return await Promise.any(jobs);
      return await new Promise(function (resolve, reject) {
        var n = 0;
        jobs.forEach(function (j) { j.then(resolve, function () { if (++n === jobs.length) reject(new Error('all failed')); }); });
      });
    } catch (e) { return t('未知 IP'); }
  }

  function stopQrLogin(deleteRemote) {
    var qr = state.qr;
    if (!qr) return;
    qr.alive = false;
    clearInterval(qr.pollTimer);
    clearInterval(qr.tickTimer);
    clearTimeout(qr.spinTimer);
    clearTimeout(qr.checkTimer);
    if (deleteRemote && qr.sid && qr.sha && qr.doc && qr.doc.status !== 'approved') {
      var ds = qr.sha, dsid = qr.sid;
      setTimeout(function () { cloudDelete('qrsessions/' + dsid + '.json', 'cancel web login session', ds); }, 30);
    }
    state.qr = null;
  }

  function setQrCard(stateName, title, sub) {
    var card = $('#qrCard');
    if (!card) return;
    card.dataset.state = stateName;
    var loading = $('#qrLoading');
    if (loading) loading.classList.toggle('hidden', stateName !== 'loading');
    var tt = $('#qrTitle'), ss = $('#qrSub'), cd = $('#qrCountdown'), retry = $('#qrRefreshBtn');
    if (title != null && tt) tt.textContent = title;
    if (sub != null && ss) ss.textContent = sub;
    var showRetry = stateName === 'rejected' || stateName === 'expired' || stateName === 'error';
    if (retry) retry.classList.toggle('hidden', !showRetry);
    if (cd) cd.classList.toggle('hidden', stateName === 'scanned' || stateName === 'approved' || stateName === 'rejected' || stateName === 'expired' || stateName === 'error' || stateName === 'loading');
  }

  function renderQrSvg(text) {
    var box = $('#qrCanvas');
    if (!box) return;
    try {
      var qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 1, scalable: true });
    } catch (e) {
      box.innerHTML = '<div style="color:#333;font-size:12px;padding:10px;text-align:center">' + esc(t('登录失败')) + '</div>';
    }
  }

  function updateQrCountdown() {
    var qr = state.qr;
    if (!qr || !qr.doc) return;
    if (qr.doc.status === 'scanned' || qr.doc.status === 'approved' || qr.doc.status === 'rejected') return;
    var left = Math.max(0, qr.doc.expiresAt - Date.now());
    var sec = Math.ceil(left / 1000);
    var mm = String(Math.floor(sec / 60)).padStart(2, '0');
    var ss = String(sec % 60).padStart(2, '0');
    var cd = $('#qrCountdown');
    if (cd) cd.textContent = mm + ':' + ss;
    if (left <= 0 && (qr.doc.status === 'pending' || !qr.doc.status)) {
      qr.doc.status = 'expired';
      setQrCard('expired', t('二维码已过期'), t('重新扫码'));
      clearInterval(qr.pollTimer);
      clearInterval(qr.tickTimer);
    }
  }

  function enterQrScanned(qr, doc) {
    if (!qr || !qr.alive) return;
    if (qr.phase) {
      if (qr.phase === 'check' && doc && doc.status === 'approved' && !qr.approvedDoc) {
        qr.approvedDoc = doc;
        setQrCard('approved', t('已同意登录'), t('正在进入…'));
        clearTimeout(qr.checkTimer);
        qr.checkTimer = setTimeout(function () { completeApprovedQr(qr); }, 600);
      }
      return;
    }
    qr.phase = 'spin';
    qr.transitionStartedAt = Date.now();
    if (qr.tickTimer) { clearInterval(qr.tickTimer); qr.tickTimer = 0; }
    var cd = $('#qrCountdown');
    if (cd) { cd.classList.add('hidden'); cd.textContent = ''; }
    var qrCanvas = $('#qrCanvas');
    if (qrCanvas) qrCanvas.innerHTML = '';
    var card = $('#qrCard');
    if (card) card.classList.remove('show-check');
    setQrCard('scanned', t('已扫码'), t('等待在手机上同意登录…'));
    qr.spinTimer = setTimeout(function () { showQrCheck(qr); }, 1000);
  }

  function showQrCheck(qr) {
    if (!qr || !qr.alive || qr.phase !== 'spin') return;
    qr.phase = 'check';
    qr.checkShownAt = Date.now();
    var card = $('#qrCard');
    if (card) card.classList.add('show-check');
    if (qr.approvedDoc) {
      setQrCard('approved', t('已同意登录'), t('正在进入…'));
      clearTimeout(qr.checkTimer);
      qr.checkTimer = setTimeout(function () { completeApprovedQr(qr); }, 760);
    } else {
      setQrCard('scanned', t('已扫码'), t('等待在手机上同意登录…'));
    }
  }

  function completeApprovedQr(qr) {
    if (!qr || !qr.alive || qr.completing) return;
    var doc = qr.approvedDoc || qr.doc;
    if (!doc || doc.status !== 'approved') return;
    qr.completing = true;
    qr.phase = 'done';
    clearInterval(qr.pollTimer);
    clearInterval(qr.tickTimer);
    clearTimeout(qr.spinTimer);
    clearTimeout(qr.checkTimer);
    finishQrLogin(qr, doc);
  }

  async function startQrLogin(presetSid, presetKey) {
    stopQrLogin(false);
    if (state.view !== 'qr') showView('qr');
    var hasQrLib = await ensureQrcodeLib();
    if (!hasQrLib) {
      setQrCard('error', t('登录失败'), t('网络异常，请检查你的网络状况'));
      var retryBtn = $('#qrRefreshBtn'); if (retryBtn) retryBtn.classList.remove('hidden');
      return;
    }
    if (state.view !== 'qr') return;
    var qr = {
      alive: true, sid: '', key: '', doc: null, sha: '', polling: false, handled: false,
      pollTimer: 0, tickTimer: 0, spinTimer: 0, checkTimer: 0,
      phase: '', approvedDoc: null, completing: false, transitionStartedAt: 0, checkShownAt: 0,
      geo: null, dev: null
    };
    state.qr = qr;
    var card = $('#qrCard'); if (card) card.classList.remove('show-check');
    setQrCard('loading', t('使用手机 App 扫一扫'), t('打开 AbyssSeek → 设置 → 扫一扫'));
    var cd = $('#qrCountdown'); if (cd) cd.classList.add('hidden');
    var retry = $('#qrRefreshBtn'); if (retry) retry.classList.add('hidden');
    $('#qrCanvas').innerHTML = '';
    try {
      var sid = presetSid, key = presetKey, doc, sha = '';
      var dev = detectWebDevice();
      if (sid && key) {
        var existing = await cloudGet('qrsessions/' + sid + '.json');
        if (!qr.alive) return;
        if (!existing) throw new Error(t('二维码无效或已过期'));
        doc = JSON.parse(existing.text);
        if (doc.keyHash !== await sha256Hex(key)) throw new Error(t('二维码无效或已过期'));
        sha = existing.sha;
        qr.geo = { ip: doc.ip || '', region: doc.region || doc.location || '', location: doc.location || doc.region || '' };
        qr.dev = {
          platform: doc.platform || dev.platform,
          os: doc.os || dev.os,
          browser: doc.browser || dev.browser,
          deviceName: doc.deviceName || doc.device || dev.deviceName,
          ua: doc.ua || dev.ua
        };
      } else {
        sid = randomHex(16);
        key = randomHex(16);
        var geo = await fetchGeoInfo();
        if (!qr.alive) return;
        var now = Date.now();
        var keyHash = await sha256Hex(key);
        var deviceText = dev.deviceName + (dev.mobile ? ' · Mobile' : ' · Desktop');
        doc = {
          sid: sid,
          keyHash: keyHash,
          device: deviceText,
          deviceName: dev.deviceName,
          browser: dev.browser,
          os: dev.os,
          platform: dev.platform,
          region: geo.region || geo.location || '',
          location: geo.location || geo.region || '',
          ip: geo.ip || '',
          ua: navigator.userAgent,
          createdAt: now,
          expiresAt: now + QR_TTL,
          status: 'pending',
          site: 'AbyssSeek web'
        };
        qr.geo = geo;
        qr.dev = dev;
        var put = await cloudPut('qrsessions/' + sid + '.json', JSON.stringify(doc, null, 2) + '\n', 'create web login qr session', null);
        sha = put.sha;
      }
      if (!qr.alive) return;
      qr.sid = sid; qr.key = key; qr.doc = doc; qr.sha = sha;
      var qrUrl = location.origin + location.pathname + '#qrlogin/' + sid + '/' + key;
      renderQrSvg(qrUrl);
      try { history.replaceState(null, '', location.pathname + location.search + '#qrlogin/' + sid + '/' + key); } catch (ignored) {}
      applyQrDoc(qr, doc);
      if (qr.completing || qr.handled || doc.status === 'rejected' || doc.status === 'expired') return;
      if (doc.status !== 'scanned' && doc.status !== 'approved') {
        if (Date.now() > doc.expiresAt) {
          setQrCard('expired', t('二维码已过期'), t('重新扫码'));
          return;
        }
        qr.tickTimer = setInterval(updateQrCountdown, 500);
        updateQrCountdown();
      }
      qr.pollTimer = setInterval(function () { pollQr(qr); }, 500);
    } catch (e) {
      if (!qr.alive) return;
      setQrCard('error', t('登录失败'), (e && e.message) ? e.message : t('网络异常，请检查你的网络状况'));
    }
  }

  async function pollQr(qr) {
    if (!qr || !qr.alive || qr.polling || qr.completing) return;
    qr.polling = true;
    try {
      var d = await cloudGet('qrsessions/' + qr.sid + '.json');
      if (!qr.alive || state.qr !== qr) return;
      if (!d) {
        setQrCard('error', t('二维码已过期'), t('重新扫码'));
        clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
        return;
      }
      var obj = JSON.parse(d.text);
      if (obj.keyHash !== qr.doc.keyHash) return;
      if (!qr.approvedDoc) qr.doc = obj;
      qr.sha = d.sha;
      applyQrDoc(qr, obj);
    } catch (e) {
      // 轮询偶发网络错误不打断，继续等待下一次
    } finally {
      qr.polling = false;
    }
  }

  function applyQrDoc(qr, doc) {
    if (!qr || !qr.alive) return;
    var st = doc.status || 'pending';
    if (st === 'scanned') {
      enterQrScanned(qr, doc);
      if (qr.phase === 'check') {
        setQrCard('scanned', t('已扫码'), t('等待在手机上同意登录…'));
      }
    } else if (st === 'rejected') {
      clearTimeout(qr.spinTimer); clearTimeout(qr.checkTimer);
      var rc = $('#qrCard'); if (rc) rc.classList.remove('show-check');
      setQrCard('rejected', t('已拒绝本次登录'), t('重新扫码'));
      clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
    } else if (st === 'approved') {
      if (qr.completing) return;
      if (!qr.approvedDoc) qr.approvedDoc = doc;
      if (!qr.phase) {
        enterQrScanned(qr, doc);
      } else if (qr.phase === 'spin') {
        // 转圈结束后会自动切到绿色对勾，再进入应用
      } else if (qr.phase === 'check') {
        setQrCard('approved', t('已同意登录'), t('正在进入…'));
        var leftCheck = Math.max(520, 760 - (Date.now() - (qr.checkShownAt || 0)));
        clearTimeout(qr.checkTimer);
        qr.checkTimer = setTimeout(function () { completeApprovedQr(qr); }, leftCheck);
      }
      var cd2 = $('#qrCountdown'); if (cd2) cd2.classList.add('hidden');
      if (qr.tickTimer) { clearInterval(qr.tickTimer); qr.tickTimer = 0; }
    } else if (st === 'expired' || Date.now() > doc.expiresAt) {
      clearTimeout(qr.spinTimer); clearTimeout(qr.checkTimer);
      var ec = $('#qrCard'); if (ec) ec.classList.remove('show-check');
      setQrCard('expired', t('二维码已过期'), t('重新扫码'));
      clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
    } else {
      if (!qr.phase && $('#qrCard').dataset.state !== 'waiting') {
        setQrCard('waiting', t('使用手机 App 扫一扫'), t('打开 AbyssSeek → 设置 → 扫一扫'));
      }
    }
  }

  async function finishQrLogin(qr, doc) {
    try {
      var email = normalizeEmail(doc.email || doc.approvedEmail || '');
      if (!email) throw new Error(t('登录失败'));
      var arr = await readAccounts();
      var acc = findAccount(arr, email);
      var blocked = accountBlocked(acc);
      if (blocked) throw new Error(blocked);
      var session = sessionFromAccount(acc, 'qr');
      var hints = {
        geo: qr.geo || { ip: doc.ip || '', region: doc.region || doc.location || '', location: doc.location || doc.region || '' },
        dev: qr.dev || detectWebDevice()
      };
      try { await registerWebSession(session, hints); } catch (ignored) {}
      if (state.qr === qr) {
        if (qr.sha) cloudDelete('qrsessions/' + qr.sid + '.json', 'cleanup web login session', qr.sha);
        qr.alive = false;
        state.qr = null;
      }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (ignored) {}
      enterApp(session);
      toast(t('已同意登录'));
    } catch (e) {
      var card = $('#qrCard'); if (card) card.classList.remove('show-check');
      setQrCard('error', t('登录失败'), (e && e.message) ? e.message : t('重新扫码'));
    }
  }

  /* ================================================================
   *  聊天数据与云端同步
   * ================================================================ */
  function normMsg(m) {
    m = m || {};
    return {
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: typeof m.text === 'string' ? m.text : (m.text == null ? '' : String(m.text)),
      reason: typeof m.reason === 'string' ? m.reason : (m.reason == null ? '' : String(m.reason)),
      img: typeof m.img === 'string' ? m.img : '',
      ts: Number(m.ts) || 0,
      stopped: !!m.stopped,
      thinkSec: Number(m.thinkSec) || 0
    };
  }
  function normConv(c) {
    c = c || {};
    return {
      id: String(c.id || Date.now() + Math.random().toString(36).slice(2, 6)),
      title: c.title == null || c.title === '' ? '新对话' : String(c.title),
      updated: Number(c.updated) || 0,
      msgs: Array.isArray(c.msgs) ? c.msgs.map(normMsg) : []
    };
  }
  function normalizeChatData(raw) {
    var o = raw;
    if (typeof raw === 'string') {
      try { o = JSON.parse(raw); } catch (e) { o = null; }
    }
    if (Array.isArray(o)) o = { convs: o };
    if (!o || typeof o !== 'object') o = {};
    var convs = [];
    if (Array.isArray(o.convs)) {
      o.convs.forEach(function (c) { if (c && c.id) convs.push(normConv(c)); });
    }
    var deleted = [];
    if (Array.isArray(o.deleted)) {
      o.deleted.forEach(function (d) {
        if (d && d.id) deleted.push({ id: String(d.id), at: Number(d.at) || 0 });
      });
    }
    return { email: o.email || '', updatedAt: Number(o.updatedAt) || 0, convs: convs, deleted: deleted };
  }
  function mergeChatData(localRaw, remoteRaw) {
    var a = normalizeChatData(localRaw);
    var b = normalizeChatData(remoteRaw);
    var map = {};
    function take(arr) {
      arr.forEach(function (c) {
        var ex = map[c.id];
        if (!ex || c.updated > ex.updated) map[c.id] = normConv(c);
      });
    }
    take(a.convs); take(b.convs);
    var tomb = {};
    a.deleted.concat(b.deleted).forEach(function (d) {
      if (!tomb[d.id] || d.at > tomb[d.id]) tomb[d.id] = d.at;
    });
    var convs = [];
    Object.keys(map).forEach(function (id) {
      var c = map[id];
      if (tomb[id] && tomb[id] >= c.updated) return;
      convs.push(c);
    });
    var dels = Object.keys(tomb).map(function (id) { return { id: id, at: tomb[id] }; });
    return { email: a.email || b.email || '', updatedAt: Date.now(), convs: convs, deleted: dels };
  }
  function canonicalChats(raw) {
    var d = normalizeChatData(raw);
    var convs = d.convs.slice().sort(function (x, y) { return x.id.localeCompare(y.id); }).map(function (c) {
      return { id: c.id, title: c.title, updated: c.updated, msgs: c.msgs.map(function (m) {
        return { role: m.role, text: m.text, reason: m.reason, img: m.img, ts: m.ts, stopped: !!m.stopped, thinkSec: m.thinkSec || 0 };
      }) };
    });
    var dels = d.deleted.slice().sort(function (x, y) { return x.id.localeCompare(y.id); });
    return JSON.stringify({ convs: convs, deleted: dels });
  }

  /* ---------- IndexedDB 本地缓存（替代 5MB localStorage 配额） ---------- */
  var DB_NAME = 'abyss_web_db_v1';
  var DB_STORE = 'chats';
  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { resolve(null); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
  }
  function idbGetChats(email) {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(DB_STORE, 'readonly');
          var req = tx.objectStore(DB_STORE).get(email);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }
  function idbSetChats(email, data) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(DB_STORE, 'readwrite');
          tx.objectStore(DB_STORE).put(data, email);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }
  function idbDeleteChats(email) {
    return openDb().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(email);
      } catch (e) {}
    }).catch(function () {});
  }
  function legacyChatKey(email) { return 'abyss_web_chats_v1_' + email; }
  function cleanupLegacyStorage() {
    try {
      var drop = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        if (k.indexOf('abyss_web_api_v1_') === 0 || k === 'abyss_web_cloud_v1') drop.push(k);
      }
      drop.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  /** Loads IndexedDB cache, migrating old localStorage conversations on first use. */
  async function loadLocalChats(email) {
    cleanupLegacyStorage();
    var raw = await idbGetChats(email);
    var legacy = null;
    try { legacy = localStorage.getItem(legacyChatKey(email)); } catch (e) {}
    if (legacy) {
      try { localStorage.removeItem(legacyChatKey(email)); } catch (e) {}
      if (!raw) raw = legacy;
      else {
        var merged = mergeChatData(raw, legacy);
        merged.email = email;
        raw = JSON.stringify(merged);
      }
      await idbSetChats(email, raw);
    }
    return raw;
  }
  function saveLocalChats() {
    if (!state.account) return;
    state.chatData.email = state.account.email;
    var email = state.account.email;
    idbSetChats(email, JSON.stringify(state.chatData)).then(function (ok) {
      if (!ok) toast(t('网络异常，请检查你的网络状况'));
    });
  }
  function currentConv() {
    if (!state.currentId) return null;
    for (var i = 0; i < state.chatData.convs.length; i++) {
      if (state.chatData.convs[i].id === state.currentId) return state.chatData.convs[i];
    }
    return null;
  }
  function convTitle(c) {
    var s = c && c.title ? String(c.title) : '';
    if (!s || s === '新对话' || s === '开启新对话') return t('新对话');
    return s;
  }

  function currentIdKey(email) { return 'abyss_web_current_v1_' + email; }
  function saveCurrentId() {
    if (!state.account) return;
    try { localStorage.setItem(currentIdKey(state.account.email), state.currentId || ''); } catch (e) {}
  }
  function readSavedCurrentId(email) {
    try {
      var v = localStorage.getItem(currentIdKey(email));
      return v === null ? null : v;
    } catch (e) { return null; }
  }

  function scheduleSync(delay) {
    if (!state.account) return;
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(function () { syncCloudChats(); }, delay == null ? 900 : delay);
  }
  async function pullCloudChats(rethrow) {
    if (!state.account) return;
    if (state.pullPromise) { state.pullAgain = true; return state.pullPromise; }
    var email = state.account.email;
    var task = (async function () {
      try {
        if (!(await validateWebSession(false))) return;
        if (!state.account || state.account.email !== email) return;
        updateSyncState('syncing');
        var d = await cloudGet('users/' + email + '/chats.json');
        if (!state.account || state.account.email !== email) return;
        var remote = d ? normalizeChatData(d.text) : null;
        var merged = mergeChatData(state.chatData, remote);
        merged.email = email;
        var changed = canonicalChats(merged) !== canonicalChats(state.chatData);
        state.chatData = merged;
        if (!currentConv() && state.chatData.convs.length) {
          if (state.autoSelectOnPull || state.currentId) {
            state.currentId = sortedConvs()[0].id;
            saveCurrentId();
          }
        }
        if (state.chatData.convs.length) state.autoSelectOnPull = false;
        if (changed) saveLocalChats();
        renderConvList();
        if (!state.sending) renderChatArea();
        if (!d || canonicalChats(merged) !== canonicalChats(remote)) scheduleSync(60);
        state.pullRetry = 0;
        updateSyncState('synced');
        touchWebSession(false);
      } catch (e) {
        if (state.account && state.account.email === email) {
          state.pullRetry = (state.pullRetry || 0) + 1;
          updateSyncState('error');
          clearTimeout(state.pullRetryTimer);
          if (state.pullRetry <= 4) {
            state.pullRetryTimer = setTimeout(function () {
              if (state.account && state.account.email === email) pullCloudChats();
            }, 1500 * state.pullRetry);
          }
        }
        if (rethrow) throw e;
      }
    })();
    state.pullPromise = task;
    try { await task; }
    finally {
      if (state.pullPromise === task) state.pullPromise = null;
      if (state.pullAgain) {
        state.pullAgain = false;
        if (state.account) setTimeout(function () { if (state.account) pullCloudChats(); }, 120);
      }
    }
  }
  async function syncCloudChats(rethrow) {
    if (!state.account) return;
    if (state.syncing) { state.syncAgain = true; return; }
    if (!(await validateWebSession(false))) return;
    if (!state.account) return;
    state.syncing = true;
    var email = state.account.email;
    try {
      var path = 'users/' + email + '/chats.json';
      for (var i = 0; i < 5; i++) {
        var d = await cloudGet(path);
        if (!state.account || state.account.email !== email) return;
        var remote = d ? normalizeChatData(d.text) : null;
        var merged = mergeChatData(state.chatData, remote);
        merged.email = email;
        if (canonicalChats(merged) !== canonicalChats(state.chatData)) {
          state.chatData = merged;
          saveLocalChats();
          renderConvList();
          if (!state.sending) renderChatArea();
        }
        if (d && canonicalChats(merged) === canonicalChats(remote)) break;
        var text = JSON.stringify({ email: email, updatedAt: Date.now(), convs: merged.convs, deleted: merged.deleted }) + '\n';
        try {
          await cloudPut(path, text, 'sync web chats ' + email, d ? d.sha : null);
          break;
        } catch (e) {
          if (e && (e.status === 409 || e.status === 422)) {
            await sleep(320 * (i + 1));
            continue;
          }
          throw e;
        }
      }
      updateSyncState('synced');
    } catch (e) {
      updateSyncState('error');
      if (rethrow) throw e;
    } finally {
      state.syncing = false;
      if (state.syncAgain) { state.syncAgain = false; scheduleSync(250); }
    }
  }

  /* ================================================================
   *  进入主界面 / 会话与头像
   * ================================================================ */
  async function enterApp(session) {
    state.account = session;
    var storedCurrent = readSavedCurrentId(session.email);
    state.currentId = storedCurrent || null;
    state.autoSelectOnPull = storedCurrent === null;
    state.sending = false;
    state.pendingImage = '';
    state.avatarDataUrl = '';
    state.pullAgain = false;
    state.pullRetry = 0;
    state.syncStatus = 'syncing';
    clearTimeout(state.syncTimer);
    clearTimeout(state.pullRetryTimer);
    if (!session.sid) {
      try { await registerWebSession(session); } catch (e) {}
      if (!state.account || state.account !== session) return;
    }
    saveSessionLocal();
    var localRaw = null;
    try { localRaw = await withTimeout(loadLocalChats(session.email), 2200, null); } catch (e) { localRaw = null; }
    if (!state.account || state.account.email !== session.email) return;
    state.chatData = normalizeChatData(localRaw);
    state.chatData.email = session.email;
    if (state.autoSelectOnPull && state.chatData.convs.length) {
      state.currentId = sortedConvs()[0].id;
      saveCurrentId();
    } else if (state.currentId && !currentConv() && state.chatData.convs.length) {
      state.currentId = sortedConvs()[0].id;
      saveCurrentId();
    }
    closeModal();
    closeDrawer();
    updateSidebarUser();
    updateNoticeBanner();
    updateComposerState();
    renderConvList();
    renderChatArea();
    showView('app');
    updateSyncState('syncing');
    pullCloudChats();
    loadCloudAvatar();
    verifyStoredSession(session);
  }
  async function loadCloudAvatar() {
    if (!state.account) return;
    var email = state.account.email;
    if (state.account.qq || state.account.avatarUrl || state.avatarDataUrl) { updateSidebarUser(); return; }
    try {
      var d = await cloudGet('users/' + email + '/avatar.png');
      if (!state.account || state.account.email !== email) return;
      if (d && d.contentB64) {
        state.avatarDataUrl = 'data:image/png;base64,' + d.contentB64;
        if (state.account.qq || state.account.avatarUrl) state.avatarDataUrl = '';
        updateSidebarUser();
      }
    } catch (e) {}
  }
  async function verifyStoredSession(session) {
    try {
      var arr = await readAccounts();
      var acc = findAccount(arr, normalizeEmail(session.email));
      var blocked = accountBlocked(acc);
      if (!state.account || state.account.email !== session.email) return;
      if (blocked) {
        logoutLocal();
        toast(blocked);
        return;
      }
      if (session.sid) {
        if (!(await validateWebSession(true))) return;
      }
      var prof = null;
      try {
        var pd = await cloudGet('users/' + normalizeEmail(session.email) + '/profile.json');
        if (pd && pd.text) prof = JSON.parse(pd.text);
      } catch (e) { prof = null; }
      if (!state.account || state.account.email !== session.email) return;
      var fresh = sessionFromAccount(acc, session.method || 'email');
      if (prof) {
        if (prof.nickname) fresh.nickname = prof.nickname;
        if (prof.qq != null) fresh.qq = acc.qq || prof.qq;
        if (prof.avatarUrl) fresh.avatarUrl = prof.avatarUrl;
        if (prof.github) fresh.github = prof.github;
      }
      if (acc.github) fresh.github = acc.github;
      fresh.loginAt = session.loginAt || Date.now();
      fresh.sid = (state.account && state.account.sid) || session.sid || '';
      fresh.createdAt = (state.account && state.account.createdAt) || session.createdAt || Date.now();
      fresh.twoFactorEnabled = !!(acc.twoFactorEnabled && acc.totpSecret);
      state.twoFactorEnabled = fresh.twoFactorEnabled;
      if (!fresh.sid) {
        try { await registerWebSession(fresh); } catch (e) {}
      }
      if (!state.account || state.account.email !== session.email) return;
      state.account = fresh;
      saveSessionLocal();
      updateSidebarUser();
      updateNoticeBanner();
      if (fresh.qq || fresh.avatarUrl) { state.avatarDataUrl = ''; }
      else if (!state.avatarDataUrl) loadCloudAvatar();
    } catch (e) {
      // 网络不可用时继续使用本地会话
    }
  }
  function updateSidebarUser() {
    if (!state.account) return;
    var nick = state.account.nickname || nicknameFromEmail(state.account.email);
    var initial = initialOf(state.account);
    $('#sideName').textContent = nick;
    $('#sideEmail').textContent = state.account.email;
    var av = $('#sideAvatar');
    if (av) av.innerHTML = avatarInner(state.account, initial);
  }
  function updateNoticeBanner() {
    var b = $('#noticeBanner');
    if (!state.account || state.account.status !== 'pending_delete') {
      b.classList.add('hidden'); b.textContent = ''; return;
    }
    var d = state.account.cancelAt > 0 ? new Date(state.account.cancelAt) : null;
    var when = d ? (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')) : '';
    b.textContent = t('账号注销申请中，将于 ') + (when ? when : '');
    b.classList.remove('hidden');
  }
  function logoutLocal() {
    stopQrLogin(false);
    stopGithubLogin(false);
    clearTimeout(state.syncTimer);
    clearTimeout(state.pullRetryTimer);
    state.pullAgain = false;
    state.pullRetry = 0;
    updateSyncState('idle');
    state.account = null;
    state.currentId = null;
    state.autoSelectOnPull = false;
    state.chatData = { email: '', updatedAt: 0, convs: [], deleted: [] };
    state.sending = false;
    state.pendingImage = '';
    state.qr = null;
    state.avatarDataUrl = '';
    state.lastSessionCheckAt = 0;
    state.sessionTouchAt = 0;
    state.twoFactorEnabled = false;
    try { localStorage.removeItem(LS.session); } catch (e) {}
    closeModal();
    closeDrawer();
    showView('welcome');
  }
  function logoutFlow() {
    confirmDialog({
      title: t('确认退出登录？'),
      bodyHtml: '<p style="text-align:center">' + esc(t('退出登录后，你可以随时重新登录。')) + '</p>',
      cancelText: t('取消'),
      okText: t('退出登录'),
      danger: true,
      onOk: function () {
        stopQrLogin(false);
        var oldEmail = state.account ? normalizeEmail(state.account.email) : '';
        var oldSid = state.account ? state.account.sid : '';
        logoutLocal();
        toast(t('退出登录'));
        if (oldEmail && oldSid) {
          revokeWebSessionById(oldEmail, oldSid, 'self').catch(function () {});
        }
      }
    });
  }

  /* ================================================================
   *  侧栏 / 对话列表
   * ================================================================ */
  function openDrawer() { $('#view-app').classList.add('drawer-open'); }
  function closeDrawer() { $('#view-app').classList.remove('drawer-open'); }

  function sortedConvs() {
    return state.chatData.convs.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
  }
  function renderConvList() {
    var list = $('#convList');
    var convs = sortedConvs();
    if (!convs.length) {
      list.innerHTML = '<div class="conv-empty">' + esc(t('暂无历史对话')) + '</div>';
      return;
    }
    list.innerHTML = convs.map(function (c) {
      return '<div class="conv-item' + (c.id === state.currentId ? ' active' : '') + '" data-conv="' + esc(c.id) + '">' +
        '<span class="ctitle">' + esc(convTitle(c)) + '</span>' +
        '<button type="button" class="cdel" data-del-conv="' + esc(c.id) + '" aria-label="' + esc(t('删除')) + '">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.6 7h14.8M9.2 7V4.8h5.6V7M6.6 7l.8 12.8a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.4 7"/></svg>' +
        '</button></div>';
    }).join('');
  }
  function startNewChat() {
    state.currentId = null;
    state.autoSelectOnPull = false;
    saveCurrentId();
    renderConvList();
    renderChatArea();
    closeDrawer();
    $('#inputBox').focus();
  }
  function openConv(id) {
    state.currentId = id;
    state.autoSelectOnPull = false;
    saveCurrentId();
    renderConvList();
    renderChatArea();
    closeDrawer();
  }
  function deleteConv(id) {
    var target = null;
    for (var i = 0; i < state.chatData.convs.length; i++) if (state.chatData.convs[i].id === id) target = state.chatData.convs[i];
    if (!target) return;
    confirmDialog({
      title: t('删除该对话'),
      bodyHtml: '<p style="text-align:center">' + esc(t('删除后，该对话将不可恢复')) + '</p>',
      cancelText: t('取消'),
      okText: t('删除'),
      danger: true,
      onOk: function () {
        state.chatData.convs = state.chatData.convs.filter(function (c) { return c.id !== id; });
        state.chatData.deleted.push({ id: id, at: Date.now() });
        if (state.currentId === id) { state.currentId = null; saveCurrentId(); }
        saveLocalChats();
        renderConvList();
        renderChatArea();
        scheduleSync(120);
        toast(t('删除成功'));
      }
    });
  }

  /* ================================================================
   *  Markdown 渲染与消息列表
   * ================================================================ */
  function inlineMd(s) {
    s = esc(s);
    s = s.replace(/`([^`\n]+)`/g, '<code class="inline">$1</code>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  }
  function mdToHtml(src) {
    var text = String(src == null ? '' : src).replace(/\r\n/g, '\n');
    if (!text) return '';
    var blocks = [];
    text = text.replace(/```([^\n`]*)\n([\s\S]*?)```/g, function (m, lang, code) {
      var l = (lang || t('代码')).trim() || t('代码');
      var idx = blocks.length;
      blocks.push('<pre class="code"><div class="code-head"><span>' + esc(l) + '</span>' +
        '<button type="button" data-copy-code>' + esc(t('复制')) + '</button></div><code>' +
        esc(code.replace(/\n$/, '')) + '</code></pre>');
      return '\u0000CODE' + idx + '\u0000';
    });
    var lines = text.split('\n');
    var html = '';
    var para = [];
    var listType = null;
    function flushPara() {
      if (para.length) { html += '<p>' + para.map(inlineMd).join('<br>') + '</p>'; para = []; }
    }
    function closeList() {
      if (listType) { html += '</' + listType + '>'; listType = null; }
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var mCode = line.match(/^\u0000CODE(\d+)\u0000$/);
      if (mCode) { flushPara(); closeList(); html += blocks[Number(mCode[1])] || ''; continue; }
      if (/^\s*$/.test(line)) { flushPara(); closeList(); continue; }
      var mHead = line.match(/^(#{1,3})\s+(.*)$/);
      if (mHead) {
        flushPara(); closeList();
        var h = mHead[1].length;
        html += '<h' + h + '>' + inlineMd(mHead[2]) + '</h' + h + '>'; continue;
      }
      if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flushPara(); closeList(); html += '<hr>'; continue; }
      var mUl = line.match(/^\s*[-*+]\s+(.*)$/);
      if (mUl) {
        flushPara();
        if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
        html += '<li>' + inlineMd(mUl[1]) + '</li>'; continue;
      }
      var mOl = line.match(/^\s*\d+\.\s+(.*)$/);
      if (mOl) {
        flushPara();
        if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
        html += '<li>' + inlineMd(mOl[1]) + '</li>'; continue;
      }
      var mQ = line.match(/^\s*>\s?(.*)$/);
      if (mQ) {
        flushPara(); closeList();
        html += '<blockquote>' + inlineMd(mQ[1]) + '</blockquote>'; continue;
      }
      closeList();
      para.push(line);
    }
    flushPara(); closeList();
    return blocks.length ? html.replace(/\u0000CODE(\d+)\u0000/g, function (m, n) { return blocks[Number(n)] || ''; }) : html;
  }

  function iconCopy() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.4" y="8.4" width="10.8" height="10.8" rx="1.4"/><path d="M5.8 15.6H5a1.2 1.2 0 0 1-1.2-1.2V5a1.2 1.2 0 0 1 1.2-1.2h9.4A1.2 1.2 0 0 1 15.6 5v.8"/></svg>'; }
  function iconEdit() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5l4.1-.9L19 8.2a1.8 1.8 0 0 0 0-2.5l-.7-.7a1.8 1.8 0 0 0-2.5 0L5.4 15.4l-.9 4.1z"/><path d="M13.8 7.1l3.1 3.1"/></svg>'; }
  function iconRegen() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.3"/><path d="M19.4 4.4v4.2h-4.2"/></svg>'; }
  function iconLike() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.4 10.8v9.6M4.6 10.8h2.8v9.6H4.6zM7.4 10.8l3.5-6.3c.5-.9 1.9-.8 2.4.2.3.6.4 1.3.2 2l-.7 3.3h5.1a1.8 1.8 0 0 1 1.8 2.2l-1 5.5a2.2 2.2 0 0 1-2.2 1.8H7.4"/></svg>'; }
  function iconDislike() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16.6 13.2V3.6M19.4 13.2h-2.8V3.6h2.8zM16.6 13.2l-3.5 6.3c-.5.9-1.9.8-2.4-.2-.3-.6-.4-1.3-.2-2l.7-3.3H6.1a1.8 1.8 0 0 1-1.8-2.2l1-5.5a2.2 2.2 0 0 1 2.2-1.8h9.1"/></svg>'; }
  function iconShare() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/></svg>'; }

  function conversationShareText(conv) {
    if (!conv || !conv.msgs || !conv.msgs.length) return '';
    var lines = ['AbyssSeek'];
    if (conv.title && conv.title !== t('新对话')) lines.push(conv.title);
    lines.push('');
    for (var i = 0; i < conv.msgs.length; i++) {
      var m = conv.msgs[i];
      var txt = String(m.text || '').trim();
      if (!txt) continue;
      lines.push(m.role === 'user' ? ('› ' + txt) : ('AbyssSeek: ' + txt));
      lines.push('');
    }
    return lines.join('\n').trim();
  }
  function openShareDialog(text) {
    var raw = String(text || '').trim();
    if (!raw) return;
    var payload = raw + '\n\n— AbyssSeek';
    openModal(
      '<div class="modal-card rel share-card">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('分享')) + '</div>' +
        '<div class="modal-body"><div class="share-preview">' + esc(payload) + '</div></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('关闭')) + '</button>' +
          '<button type="button" data-act="share-copy">' + esc(t('复制')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true }
    );
    $('[data-act="share-copy"]').addEventListener('click', function () { copyText(payload, t('已复制')); });
  }
  function shareText(text) {
    var raw = String(text || '').trim();
    if (!raw) return;
    var payload = raw + '\n\n— AbyssSeek';
    if (navigator.share) {
      try {
        navigator.share({ title: 'AbyssSeek', text: payload }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          openShareDialog(raw);
        });
        return;
      } catch (e) {}
    }
    openShareDialog(raw);
  }

  function renderChatArea() {
    var conv = currentConv();
    var hero = $('#welcomeHero');
    var box = $('#messages');
    $('#chatTitle').textContent = conv ? convTitle(conv) : t('新对话');
    var shareChatBtn = $('#shareChatBtn');
    if (!conv || !conv.msgs.length) {
      hero.classList.remove('hidden');
      box.innerHTML = '';
      if (shareChatBtn) shareChatBtn.classList.add('hidden');
      return;
    }
    hero.classList.add('hidden');
    if (shareChatBtn) shareChatBtn.classList.remove('hidden');
    var lastIdx = conv.msgs.length - 1;
    var html = '';
    for (var i = 0; i < conv.msgs.length; i++) {
      var m = conv.msgs[i];
      if (m.role === 'user') {
        var uActions = '<div class="msg-actions user-actions">' +
          (m.text ? '<button type="button" class="act-btn" data-copy-msg="' + i + '" aria-label="' + esc(t('复制')) + '" title="' + esc(t('复制')) + '">' + iconCopy() + '<span>' + esc(t('复制')) + '</span></button>' : '') +
          '<button type="button" class="act-btn" data-edit-msg="' + i + '" aria-label="' + esc(t('修改')) + '" title="' + esc(t('修改')) + '">' + iconEdit() + '<span>' + esc(t('修改')) + '</span></button>' +
          '</div>';
        html += '<div class="msg user"><div class="msg-body"><div class="bubble">' +
          (m.img ? '<img class="msg-img" alt="' + esc(t('图片')) + '" src="' + esc(m.img) + '">' : '') +
          esc(m.text || '') + '</div>' + uActions + '</div></div>';
      } else {
        var bodyHtml = '';
        if (m.reason) {
          var secs = m.thinkSec > 0 ? m.thinkSec : 1;
          var summary = t('已思考（用时 {count} 秒）').replace('{count}', String(secs));
          bodyHtml += '<details class="think"><summary>' + esc(summary) + '</summary><div class="think-body">' + esc(m.reason) + '</div></details>';
        }
        if (m.text) {
          bodyHtml += '<div class="md">' + (m.error ? '<div class="msg-error">' + esc(m.text) + '</div>' : mdToHtml(m.text)) + '</div>';
        }
        var actions = '<div class="msg-actions">' +
          (m.text ? '<button type="button" class="act-btn" data-copy-msg="' + i + '" aria-label="' + esc(t('复制')) + '" title="' + esc(t('复制')) + '">' + iconCopy() + '<span>' + esc(t('复制')) + '</span></button>' : '') +
          (i === lastIdx ? '<button type="button" class="act-btn" data-regen-msg="' + i + '" aria-label="' + esc(t('重新生成')) + '" title="' + esc(t('重新生成')) + '">' + iconRegen() + '<span>' + esc(t('重新生成')) + '</span></button>' : '') +
          (i === lastIdx ? '<button type="button" class="act-btn icon-only" data-like-msg="' + i + '" aria-label="like" title="like">' + iconLike() + '</button>' +
            '<button type="button" class="act-btn icon-only" data-dislike-msg="' + i + '" aria-label="dislike" title="dislike">' + iconDislike() + '</button>' : '') +
          (m.text ? '<button type="button" class="act-btn" data-share-msg="' + i + '" aria-label="' + esc(t('分享')) + '" title="' + esc(t('分享')) + '">' + iconShare() + '<span>' + esc(t('分享')) + '</span></button>' : '') +
          '</div>';
        html += '<div class="msg assistant"><img class="assistant-avatar" src="assets/logo.png" alt=""><div class="msg-body">' + bodyHtml + actions + '</div></div>';
      }
    }
    box.innerHTML = html;
    scrollToBottom();
  }
  function scrollToBottom() {
    var sc = $('#chatScroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  /* ================================================================
   *  输入框与固定等待回复（无模型 API 配置）
   * ================================================================ */
  function waitingReply() {
    return t('等待开发者把模型开发出来后，接上之后进行使用，请敬请期待');
  }
  function autoGrowInput() {
    var el = $('#inputBox');
    el.style.height = 'auto';
    el.style.height = Math.min(180, Math.max(28, el.scrollHeight)) + 'px';
  }
  function updateComposerState() {
    var btn = $('#sendBtn');
    if (!btn) return;
    btn.classList.remove('stop');
    btn.setAttribute('aria-label', t('发送'));
    btn.removeAttribute('data-i18n-aria');
    var has = $('#inputBox').value.trim().length > 0 || !!state.pendingImage;
    btn.classList.toggle('disabled', !has);
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  }
  function handleSend() { sendMessage(); }
  function sendMessage() {
    var input = $('#inputBox');
    var text = input.value.trim();
    if (!text && !state.pendingImage) return;
    var now = Date.now();
    var conv = currentConv();
    if (!conv) {
      conv = normConv({ id: String(now) + Math.random().toString(36).slice(2, 6), title: '', updated: now, msgs: [] });
      state.chatData.convs.push(conv);
      state.currentId = conv.id;
      state.autoSelectOnPull = false;
      saveCurrentId();
    }
    var um = normMsg({ role: 'user', text: text, img: state.pendingImage || '', ts: now });
    conv.msgs.push(um);
    if (!conv.title || conv.title === '新对话' || conv.title === '开启新对话') {
      var label = text || t('图片');
      conv.title = label.length > 18 ? label.slice(0, 18) + '…' : label;
    }
    var am = normMsg({ role: 'assistant', text: waitingReply(), ts: now + 1 });
    conv.msgs.push(am);
    conv.updated = now + 1;
    input.value = '';
    autoGrowInput();
    state.pendingImage = '';
    hideImgPreview();
    saveLocalChats();
    renderConvList();
    renderChatArea();
    scrollToBottom();
    scheduleSync(320);
  }
  function regenerateMessage(idx) {
    var conv = currentConv();
    if (!conv) return;
    if (idx !== conv.msgs.length - 1) return;
    var last = conv.msgs[conv.msgs.length - 1];
    if (!last || last.role !== 'assistant') return;
    last.text = waitingReply();
    last.reason = '';
    last.img = '';
    last.stopped = false;
    last.thinkSec = 0;
    last.error = false;
    last.ts = Date.now();
    conv.updated = last.ts;
    saveLocalChats();
    renderChatArea();
    scheduleSync(320);
  }
  function editUserMessage(idx) {
    var conv = currentConv();
    if (!conv || !conv.msgs[idx] || conv.msgs[idx].role !== 'user') return;
    var m = conv.msgs[idx];
    var original = m.text || '';
    var html = '<div class="modal-card rel edit-msg-modal">' +
      '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
      '<div class="modal-title">' + esc(t('修改消息')) + '</div>' +
      '<div class="modal-body">' +
        '<textarea id="editMsgInput" class="field edit-msg-input" rows="4" maxlength="8000" placeholder="' + esc(t('请输入消息内容')) + '">' + esc(original) + '</textarea>' +
        '<div class="edit-msg-hint">' + esc(t('修改后将重新生成回复，并同步到其他设备。')) + '</div>' +
        '<div id="editMsgError" class="gh-register-error" role="alert"></div>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
        '<button type="button" class="primary" id="editMsgSave">' + esc(t('保存修改')) + '</button>' +
      '</div>' +
    '</div>';
    openModal(html, { dismissible: true });
    var ta = $('#editMsgInput');
    var err = $('#editMsgError');
    var saveBtn = $('#editMsgSave');
    var doSave = function () {
      var nextText = ta ? ta.value.trim() : '';
      if (!nextText && !m.img) {
        if (err) err.textContent = t('消息内容不能为空');
        if (ta) ta.focus();
        return;
      }
      if (nextText === original) { closeModal(); return; }
      var now = Date.now();
      var oldLabel = original || t('图片');
      var oldTitle = oldLabel.length > 18 ? oldLabel.slice(0, 18) + '…' : oldLabel;
      m.text = nextText;
      m.ts = now;
      if (idx === 0 && (!conv.title || conv.title === oldTitle || conv.title === t('新对话') || conv.title === t('开启新对话'))) {
        var label = nextText || t('图片');
        conv.title = label.length > 18 ? label.slice(0, 18) + '…' : label;
      }
      // 修改消息等价于在原位置重新发送：保留此条用户消息并截断其后的旧回复，再追加新的回复占位。
      conv.msgs = conv.msgs.slice(0, idx + 1);
      conv.msgs.push(normMsg({ role: 'assistant', text: waitingReply(), ts: now + 1 }));
      conv.updated = now + 1;
      closeModal();
      saveLocalChats();
      renderConvList();
      renderChatArea();
      scrollToBottom();
      scheduleSync(320);
      toast(t('修改成功'));
    };
    if (saveBtn) saveBtn.addEventListener('click', doSave);
    if (ta) {
      try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (ignored) {}
      ta.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); doSave(); }
      });
      ta.addEventListener('input', function () { if (err) err.textContent = ''; });
    }
  }
  function hideImgPreview() {
    state.pendingImage = '';
    var p = $('#imgPreview');
    if (p) p.classList.add('hidden');
    var f = $('#fileInput');
    if (f) f.value = '';
    updateComposerState();
  }
  function compressImageFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error(t('无法读取这张图片，请选择其他图片'))); return; }
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error(t('图片加载失败'))); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error(t('图片加载失败'))); };
        img.onload = function () {
          var max = 1280;
          var w = img.width, h = img.height;
          if (w > max || h > max) {
            var r = Math.min(max / w, max / h);
            w = Math.round(w * r); h = Math.round(h * r);
          }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(cv.toDataURL('image/jpeg', 0.86));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ================================================================
   *  头像获取 / 上传（QQ 头像或默认头像）
   * ================================================================ */
  async function fetchQqAvatarBytes(qq) {
    var target = 'q1.qlogo.cn/g?b=qq&nk=' + qq + '&s=640';
    var url = 'https://images.weserv.nl/?url=' + encodeURIComponent(target);
    var res;
    try { res = await fetch(url, { cache: 'no-store' }); }
    catch (e) { throw new Error(t('未能获取该 QQ 号的头像，请检查 QQ 号')); }
    if (!res.ok) throw new Error(t('未能获取该 QQ 号的头像，请检查 QQ 号'));
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct && ct.indexOf('image/') < 0) throw new Error(t('未能获取该 QQ 号的头像，请检查 QQ 号'));
    var buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 500) throw new Error(t('未能获取该 QQ 号的头像，请检查 QQ 号'));
    return new Uint8Array(buf);
  }
  function defaultAvatarBytes(initial) {
    return new Promise(function (resolve) {
      var cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      var ctx = cv.getContext('2d');
      var g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#3a57e8');
      g.addColorStop(1, '#7a90ff');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 118px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((initial || 'A').toUpperCase(), 128, 136);
      cv.toBlob(function (blob) {
        if (!blob) { resolve(new Uint8Array(0)); return; }
        blob.arrayBuffer().then(function (b) { resolve(new Uint8Array(b)); }, function () { resolve(new Uint8Array(0)); });
      }, 'image/png');
    });
  }
  async function cloudPutAvatarBytes(email, bytes) {
    var path = 'users/' + email + '/avatar.png';
    for (var i = 0; i < 4; i++) {
      var d = await cloudGet(path);
      try {
        return await cloudPutB64(path, bytesToB64(bytes), 'update avatar ' + email, d ? d.sha : null);
      } catch (e) {
        if (e && (e.status === 409 || e.status === 422)) { await sleep(280 * (i + 1)); continue; }
        throw e;
      }
    }
    throw new CloudError('HTTP 409', 409, 409);
  }
  async function saveAvatarChange(qqValue) {
    if (!state.account) throw new Error(t('登录已失效'));
    var email = state.account.email;
    var qq = String(qqValue || '').trim();
    var bytes, avatarUrl = '';
    if (qq) {
      bytes = await fetchQqAvatarBytes(qq);
      avatarUrl = qlogoUrl(qq);
    } else {
      bytes = await defaultAvatarBytes(initialOf(state.account));
      if (!bytes || bytes.length < 100) throw new Error(t('头像更新失败：'));
    }
    await cloudPutAvatarBytes(email, bytes);
    await updateAccountAndProfile(email, { qq: qq, avatarUrl: avatarUrl }, { qq: qq }, 'update avatar ' + email);
    if (!state.account || state.account.email !== email) return;
    state.account.qq = qq;
    state.account.avatarUrl = avatarUrl;
    state.avatarDataUrl = qq ? '' : ('data:image/png;base64,' + bytesToB64(bytes));
    saveSessionLocal();
    updateSidebarUser();
  }
  function openAvatarDialog(fromSettings) {
    if (!state.account) return;
    closeModal();
    var initial = initialOf(state.account);
    var curQq = state.account.qq || '';
    var hasAvatar = !!(state.account.qq || state.account.avatarUrl || state.avatarDataUrl);
    var preview = avatarUrlFor(state.account) || '';
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('设置头像')) + '</div>' +
        '<div class="modal-body">' +
          '<div class="avatar-edit-wrap">' +
            '<div class="avatar avatar-lg" id="avatarPreview">' + avatarInner(state.account, initial) + '</div>' +
          '</div>' +
          '<p class="avatar-desc">' + esc(t('输入 QQ 号自动获取头像，不填将使用默认头像')) + '</p>' +
          '<div class="config-field"><span class="field-label">' + esc(t('QQ 号')) + '</span>' +
            '<input id="avatarQqInput" class="field" type="tel" inputmode="numeric" autocomplete="off" placeholder="' + esc(t('QQ 号')) + '" value="' + esc(curQq) + '"></div>' +
          '<div id="avatarError" class="form-error" role="alert"></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          (hasAvatar ? '<button type="button" class="plain danger" data-act="remove-avatar">' + esc(t('移除头像')) + '</button>' : '') +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" data-act="save-avatar">' + esc(t('保存')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    var input = $('#avatarQqInput');
    var err = $('#avatarError');
    function updatePreview() {
      var q = (input.value || '').trim();
      var box = $('#avatarPreview');
      if (!box) return;
      if (/^[1-9]\d{4,11}$/.test(q)) {
        box.innerHTML = '<span class="avatar-fallback">' + esc(initial) + '</span><img src="' + esc(qlogoUrl(q)) + '" alt="" onerror="this.style.display=\'none\'">';
      } else {
        box.innerHTML = avatarInner(state.account, initial);
      }
    }
    input.addEventListener('input', updatePreview);
    var saveBtn = $('[data-act="save-avatar"]');
    async function performSave(q) {
      saveBtn.disabled = true;
      err.textContent = '';
      try {
        await saveAvatarChange(q);
        closeModal();
        toast(t('头像已更新'));
        openSettings();
      } catch (e) {
        var msg = (e && e.message) ? e.message : '';
        if (msg.indexOf(t('头像更新失败：')) === 0 || msg === t('未能获取该 QQ 号的头像，请检查 QQ 号') || msg === t('请输入正确的 QQ 号')) {
          err.textContent = msg;
        } else {
          err.textContent = t('头像更新失败：') + msg;
        }
        saveBtn.disabled = false;
      }
    }
    saveBtn.addEventListener('click', function () {
      var q = (input.value || '').trim();
      if (q && !/^[1-9]\d{4,11}$/.test(q)) { err.textContent = t('请输入正确的 QQ 号'); return; }
      performSave(q);
    });
    var removeBtn = $('[data-act="remove-avatar"]');
    if (removeBtn) removeBtn.addEventListener('click', function () {
      if (input) input.value = '';
      performSave('');
    });
    setTimeout(function () { if (input) input.focus(); }, 80);
  }

  /* ================================================================
   *  设置与账户弹窗
   * ================================================================ */
  function openSettings() {
    if (!state.account) return;
    closeDrawer();
    var nick = state.account.nickname || nicknameFromEmail(state.account.email);
    var initial = initialOf(state.account);
    var theme = localStorage.getItem(LS.theme) || 'system';
    var lp = langPref();
    var langLabel = (!lp || lp === 'system') ? t('系统') : langName(resolveLang());
    var html =
      '<div class="modal-card settings-card rel">' +
        '<div class="settings-header">' +
          '<span style="width:38px"></span>' +
          '<div class="settings-title">' + esc(t('设置')) + '</div>' +
          '<button type="button" class="icon-btn" data-close-modal aria-label="' + esc(t('关闭')) + '">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="settings-scroll">' +
          '<div class="settings-profile">' +
            '<button type="button" class="avatar avatar-btn" data-set="avatar" aria-label="' + esc(t('更换头像')) + '" title="' + esc(t('更换头像')) + '">' + avatarInner(state.account, initial) + '</button>' +
            '<div class="user-meta"><div class="user-name">' + esc(nick) + '</div><div class="user-email">' + esc(state.account.email) + '</div></div>' +
            '<button type="button" class="link-btn profile-edit" data-set="avatar">' + esc(t('更换头像')) + '</button>' +
          '</div>' +
          '<div class="settings-section">' + esc(t('账户')) + '</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="account">' + ICON.person + '<span class="slabel">' + esc(t('账号管理')) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="github">' + ICON.github + '<span class="slabel">' + esc(t('GitHub 绑定')) + '</span><span class="sval" id="ghBindVal">' + esc(state.account.github ? '@' + state.account.github : t('未绑定')) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="twofa">' + ICON.shield + '<span class="slabel">' + esc(t('双重验证')) + '</span><span class="sval" id="twoFaVal">' + esc(state.twoFactorEnabled ? t('已开启') : t('未开启')) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="avatar">' + ICON.image + '<span class="slabel">' + esc(t('QQ 头像')) + '</span><span class="sval">' + esc(state.account.qq || t('默认头像')) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="data">' + ICON.storage + '<span class="slabel">' + esc(t('数据管理')) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="sync">' + ICON.sync + '<span class="slabel">' + esc(t('云端同步')) + '</span>' + ICON.chev + '</button>' +
          '</div>' +
          '<div class="settings-section">' + esc(t('应用')) + '</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="language">' + ICON.globe + '<span class="slabel">' + esc(t('语言')) + '</span><span class="sval">' + esc(langLabel) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="theme">' + ICON.contrast + '<span class="slabel">' + esc(t('外观')) + '</span><span class="sval">' + esc(themeLabel(theme)) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="font">' + ICON.text + '<span class="slabel">' + esc(t('字体大小')) + '</span><span class="sval">' + esc(fontSizeLabel()) + '</span>' + ICON.chev + '</button>' +
          '</div>' +
          '<div class="settings-section">' + esc(t('关于')) + '</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="about">' + ICON.info + '<span class="slabel">' + esc(t('关于')) + ' AbyssSeek</span><span class="sval">' + APP_VERSION + ' ' + esc(t('网页版')) + '</span>' + ICON.chev + '</button>' +
            '<a class="srow" href="terms.html" target="_blank" rel="noopener">' + ICON.file + '<span class="slabel">' + esc(t('服务协议')) + '</span>' + ICON.chev + '</a>' +
            '<a class="srow" href="privacy.html" target="_blank" rel="noopener">' + ICON.file + '<span class="slabel">' + esc(t('隐私政策')) + '</span>' + ICON.chev + '</a>' +
            '<a class="srow" href="help.html" target="_blank" rel="noopener">' + ICON.help + '<span class="slabel">' + esc(t('帮助与反馈')) + '</span>' + ICON.chev + '</a>' +
          '</div>' +
          '<div class="settings-group" style="margin-top:18px">' +
            '<button type="button" class="srow danger" data-set="logout">' + ICON.logout + '<span class="slabel">' + esc(t('退出登录')) + '</span></button>' +
          '</div>' +
          '<div style="text-align:center;color:var(--faint);font-size:11.5px;line-height:1.85;padding:22px 0 8px">' +
            esc(t('AbyssSeek · 渊索团队')) + '<br>' + esc(t('内容由 AI 生成，请仔细甄别')) + '<br>© 2026 AbyssSeek' +
          '</div>' +
        '</div>' +
      '</div>';
    var root = openModal(html, { dismissible: true });
    refreshTwoFactorBadge();
    $$('[data-set]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var which = b.dataset.set;
        if (which === 'account') { closeModal(); openAccountDialog(true); }
        else if (which === 'github') { closeModal(); if (state.account.github) openGithubBoundDialog(state.account.github); else startGithubLogin('bind'); }
        else if (which === 'twofa') { closeModal(); openTwoFactorDialog(true); }
        else if (which === 'avatar') { closeModal(); openAvatarDialog(true); }
        else if (which === 'data') { closeModal(); openDataDialog(true); }
        else if (which === 'sync') syncNow();
        else if (which === 'language') openLanguageDialog(true);
        else if (which === 'theme') openThemeDialog(true);
        else if (which === 'font') openFontDialog(true);
        else if (which === 'about') { closeModal(); openAboutDialog(true); }
        else if (which === 'logout') { closeModal(); logoutFlow(); }
      });
    });
  }
  async function refreshTwoFactorBadge() {
    if (!state.account) return;
    try {
      var arr = await readAccounts();
      var acc = findAccount(arr, normalizeEmail(state.account.email));
      if (!acc) return;
      state.twoFactorEnabled = !!(acc.twoFactorEnabled && acc.totpSecret);
      var el = $('#twoFaVal');
      if (el) el.textContent = state.twoFactorEnabled ? t('已开启') : t('未开启');
      state.account.github = acc.github || '';
      state.account.githubId = acc.githubId || '';
      state.account.githubName = acc.githubName || '';
      state.account.githubAvatar = acc.githubAvatar || '';
      var ghEl = $('#ghBindVal');
      if (ghEl) ghEl.textContent = state.account.github ? '@' + state.account.github : t('未绑定');
    } catch (e) {}
  }

  async function openTwoFactorDialog(fromSettings) {
    if (!state.account) return;
    showLoading(t('正在加载...'));
    try {
      var arr = await readAccounts();
      var acc = findAccount(arr, normalizeEmail(state.account.email));
      if (!acc) throw new Error(t('账号不存在'));
      var enabled = !!(acc.twoFactorEnabled && acc.totpSecret);
      state.twoFactorEnabled = enabled;
      hideLoading(true);
      if (enabled) showTwoFactorEnabledDialog(fromSettings, acc.totpSecret || '');
      else showTwoFactorSetupDialog(fromSettings, generateTotpSecret());
    } catch (e) {
      hideLoading(true);
      toast(t('云端服务连接失败：') + ((e && e.message) || t('网络错误')));
      if (fromSettings) openSettings();
    }
  }

  function showTwoFactorSetupDialog(fromSettings, secret) {
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('开启双重验证')) + '</div>' +
        '<div class="modal-body">' +
          '<p class="tfa-hint">' + esc(t('在验证器 App 中手动输入以下 Base32 密钥，然后点击“确认已复制”')) + '</p>' +
          '<div class="tfa-secret" id="tfaSecret">' + esc(secret) + '</div>' +
          '<div class="tfa-copy-row"><button type="button" class="link-btn" id="tfaCopyBtn">' + esc(t('复制密钥')) + '</button></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" id="tfaCopiedBtn">' + esc(t('确认已复制')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    $('#tfaCopyBtn').addEventListener('click', function () { copyText(secret, t('已复制')); });
    $('#tfaCopiedBtn').addEventListener('click', function () {
      closeModal();
      showTwoFactorCodeDialog(fromSettings, secret, false);
    });
  }

  function showTwoFactorEnabledDialog(fromSettings, secret) {
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('双重验证')) + '</div>' +
        '<div class="modal-body">' +
          '<p class="tfa-hint">' + esc(t('双重验证已开启，登录时需要输入验证器中的 6 位验证码')) + '</p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" class="danger" id="tfaDisableBtn">' + esc(t('关闭双重验证')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    $('#tfaDisableBtn').addEventListener('click', function () {
      closeModal();
      showTwoFactorCodeDialog(fromSettings, secret, true);
    });
  }

  function showTwoFactorCodeDialog(fromSettings, secret, forDisable) {
    var title = forDisable ? t('关闭双重验证') : t('双重验证');
    var hint = forDisable ? t('请输入验证器中的 6 位验证码以关闭双重验证') : t('请输入验证器生成的 6 位验证码');
    var okLabel = forDisable ? t('关闭双重验证') : t('确认');
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(title) + '</div>' +
        '<div class="modal-body">' +
          '<p class="tfa-hint">' + esc(hint) + '</p>' +
          '<input id="tfaCodeInput" class="field tfa-input" type="tel" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="' + esc(t('6 位验证码')) + '">' +
          '<div id="tfaCodeError" class="form-error" role="alert"></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" id="tfaCodeConfirm">' + esc(okLabel) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    var input = $('#tfaCodeInput');
    var err = $('#tfaCodeError');
    var btn = $('#tfaCodeConfirm');
    if (input) setTimeout(function () { try { input.focus(); } catch (e) {} }, 80);
    async function submit() {
      var code = (input && input.value || '').replace(/[^0-9]/g, '');
      err.textContent = '';
      if (code.length !== 6) { err.textContent = t('请输入 6 位双重验证码'); return; }
      btn.disabled = true;
      var oldText = btn.textContent;
      btn.textContent = t('正在验证…');
      try {
        var ok = await verifyTotp(secret, code);
        if (!ok) {
          err.textContent = t('双重验证码不正确');
          btn.disabled = false;
          btn.textContent = oldText;
          if (input) { input.value = ''; input.focus(); }
          return;
        }
        var email = normalizeEmail(state.account.email);
        var now = Date.now();
        await cloudUpdateJson('accounts.json', function (arr) {
          if (!Array.isArray(arr)) arr = [];
          var a = findAccount(arr, email);
          if (!a) throw new Error(t('账号不存在'));
          if (forDisable) {
            a.totpSecret = '';
            a.twoFactorEnabled = false;
            a.totpDisabledAt = now;
          } else {
            a.totpSecret = secret;
            a.twoFactorEnabled = true;
            a.totpEnabledAt = now;
          }
          a.updatedAt = now;
          return arr;
        }, (forDisable ? 'disable 2fa ' : 'enable 2fa ') + email);
        await cloudUpdateJson('users/' + email + '/profile.json', function (p) {
          if (!p || typeof p !== 'object') p = {};
          p.email = email;
          p.twoFactorEnabled = !forDisable;
          if (forDisable) p.totpDisabledAt = now; else p.totpEnabledAt = now;
          p.updatedAt = now;
          return p;
        }, (forDisable ? 'disable 2fa ' : 'enable 2fa ') + email);
        state.twoFactorEnabled = !forDisable;
        if (state.account) state.account.twoFactorEnabled = !forDisable;
        closeModal();
        toast(forDisable ? t('双重验证已关闭') : t('双重验证已开启'));
        openSettings();
      } catch (e) {
        err.textContent = t('云端服务连接失败：') + ((e && e.message) || t('网络错误'));
        btn.disabled = false;
        btn.textContent = oldText;
      }
    }
    btn.addEventListener('click', submit);
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
  }

  async function syncNow() {
    closeModal();
    toast(t('同步中…'));
    try {
      await pullCloudChats(true);
      await syncCloudChats(true);
      updateSyncState('synced');
      toast(t('已同步云端对话'));
    } catch (e) { updateSyncState('error'); toast(t('同步失败：') + ((e && e.message) || t('网络错误'))); }
  }
  function openLanguageDialog(fromSettings) {
    var cur = langPref();
    closeModal();
    function showLanguageChoice() {
      var codes = (I18N.codes && I18N.codes.length > 1) ? I18N.codes.slice() : FALLBACK_CODES.slice();
      var names = (I18N.names && I18N.names.length === codes.length) ? I18N.names : FALLBACK_NAMES;
      var opts = [{ label: t('系统'), value: 'system' }];
      for (var i = 0; i < codes.length; i++) opts.push({ label: names[i], value: codes[i] });
      choiceDialog({
        title: t('语言'), icon: 'globe',
        options: opts,
        current: cur,
        returnToSettings: !!fromSettings,
        onConfirm: function (val) {
          localStorage.setItem(LS.lang, val || 'system');
          applyI18n();
          toast(t('设置已保存'));
          openSettings();
        }
      });
    }
    if (!I18N.dict || !I18N.dict['en-US'] || !I18N.dict['ja']) {
      ensureI18nScript().then(function (ok) {
        if (ok) { applyI18n(); }
        showLanguageChoice();
      });
    } else {
      showLanguageChoice();
    }
  }
  function openThemeDialog(fromSettings) {
    var cur = localStorage.getItem(LS.theme) || 'system';
    closeModal();
    choiceDialog({
      title: t('外观'), icon: 'contrast',
      options: [{ label: t('系统'), value: 'system' }, { label: t('浅色'), value: 'light' }, { label: t('深色'), value: 'dark' }],
      current: cur,
      returnToSettings: !!fromSettings,
      onConfirm: function (val) {
        localStorage.setItem(LS.theme, val);
        applyTheme(val);
        toast(t('设置已保存'));
        openSettings();
      }
    });
  }
  function openFontDialog(fromSettings) {
    closeModal();
    var origFollow = fontFollow();
    var origScale = fontScale();
    var dFollow = origFollow;
    var dScale = origScale;
    if (!dFollow && Math.abs(dScale - 1) < 0.001) { /* standard */ }
    openModal(
      '<div class="modal-card rel font-sheet">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('字体大小')) + '</div>' +
        '<div class="modal-body font-page">' +
          '<div class="font-preview-chip">' + esc(t('预览文字大小')) + '</div>' +
          '<div class="font-preview" id="fontPreviewBox">' +
            '<div class="font-preview-line" id="fontPreviewLine1">' + esc(t('你可以拖动滑块来调整字体大小。')) + '</div>' +
            '<div class="font-preview-line" id="fontPreviewLine2">' + esc(t('等待开发者把模型开发出来后，接上之后进行使用，请敬请期待')) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="font-panel">' +
          '<label class="font-switch-row"><span>' + esc(t('跟随系统')) + '</span>' +
            '<input type="checkbox" id="fontFollowChk" class="font-switch" ' + (dFollow ? 'checked' : '') + '>' +
            '<span class="switch-ui" aria-hidden="true"></span></label>' +
          '<div class="font-ticks-label"><span class="a-small">A</span><span class="std">' + esc(t('标准')) + '</span><span class="a-big">A</span></div>' +
          '<div id="fontSliderWrap" class="font-slider-wrap' + (dFollow ? ' disabled' : '') + '">' +
            '<input type="range" id="fontSlider" min="0.8" max="1.4" step="0.1" value="' + dScale + '"' + (dFollow ? ' disabled' : '') + '>' +
            '<div class="font-ticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
          '</div>' +
          '<div class="font-scale-readout"><span id="fontSizeName"></span><span id="fontSizePct"></span></div>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" style="border-left:none" data-act="font-done">' + esc(t('确认')) + '</button></div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    var chk = $('#fontFollowChk');
    var slider = $('#fontSlider');
    var wrap = $('#fontSliderWrap');
    var nameEl = $('#fontSizeName');
    var pctEl = $('#fontSizePct');
    var previewBox = $('#fontPreviewBox');
    var stdEl = $('.font-ticks-label .std');
    function refreshFontUi() {
      var eff = effectiveScale(dFollow, dScale);
      if (chk) chk.checked = dFollow;
      if (slider) { slider.disabled = dFollow; slider.value = String(dScale); }
      if (wrap) wrap.classList.toggle('disabled', dFollow);
      if (previewBox) previewBox.style.fontSize = (15 * eff).toFixed(1) + 'px';
      if (pctEl) pctEl.textContent = Math.round(eff * 100) + '%';
      if (nameEl) nameEl.textContent = dFollow ? t('跟随系统') : (Math.abs(dScale - 1) < 0.001 ? t('标准') : '');
      if (stdEl) stdEl.classList.toggle('on', !dFollow && Math.abs(dScale - 1) < 0.001);
      var ticks = $$('.font-ticks i', wrap || document);
      var idx = Math.round((dScale - 0.8) / 0.1);
      ticks.forEach(function (el, i) { el.classList.toggle('on', i === idx); });
    }
    function commitFont() {
      setFontPrefs(dFollow, dScale);
      applyFont(dFollow, dScale);
      if (!state.sending) renderChatArea();
      refreshFontUi();
    }
    chk.addEventListener('change', function () {
      dFollow = !!chk.checked;
      commitFont();
    });
    slider.addEventListener('input', function () {
      dFollow = false;
      dScale = Math.min(1.4, Math.max(0.8, Math.round((Number(slider.value) || 1) * 10) / 10));
      refreshFontUi();
    });
    slider.addEventListener('change', function () {
      dFollow = false;
      dScale = Math.min(1.4, Math.max(0.8, Math.round((Number(slider.value) || 1) * 10) / 10));
      commitFont();
    });
    refreshFontUi();
    $('[data-act="font-done"]').addEventListener('click', function () {
      commitFont();
      dismissModal();
    });
  }
  function openDataDialog(fromSettings) {
    if (!state.account) return;
    var convCount = state.chatData.convs.length;
    var msgCount = 0;
    state.chatData.convs.forEach(function (c) { msgCount += (c.msgs || []).length; });
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('数据管理')) + '</div>' +
        '<div class="modal-body">' +
          '<div class="account-row"><span>' + esc(t('历史对话')) + '</span><span>' + convCount + '</span></div>' +
          '<div class="account-row"><span>' + esc(t('发消息')) + '</span><span>' + msgCount + '</span></div>' +
          '<p style="margin-top:14px;color:var(--faint);font-size:12.5px">' + esc(t('与手机 App 共用同一个账号和云端对话')) + '。</p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain danger" data-act="clear-all">' + esc(t('删除所有历史对话')) + '</button>' +
          '<button type="button" data-close-modal>' + esc(t('关闭')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    $('[data-act="clear-all"]').addEventListener('click', function () {
      var keep = !!state.modalReturn;
      closeModal();
      confirmDialog({
        returnToSettings: keep,
        title: t('删除所有历史对话'),
        bodyHtml: '<p style="text-align:center">' + esc(t('删除后，所有对话都将被清空且无法找回')) + '</p>',
        cancelText: t('取消'),
        okText: t('删除'),
        danger: true,
        onOk: function () {
          var now = Date.now();
          state.chatData.convs.forEach(function (c) { state.chatData.deleted.push({ id: c.id, at: now }); });
          state.chatData.convs = [];
          state.currentId = null;
          saveLocalChats();
          renderConvList();
          renderChatArea();
          scheduleSync(100);
          toast(t('删除成功'));
          if (keep) openSettings();
        }
      });
    });
  }
  function openAccountDialog(fromSettings) {
    if (!state.account) return;
    var s = state.account;
    var st = s.status || 'active';
    var statusHtml = st === 'pending_delete'
      ? '<span class="status-warn">' + esc(t('账号注销申请中，将于 ') + (s.cancelAt > 0 ? formatDate(s.cancelAt) : '')) + '</span>'
      : (st === 'cancelled' ? '<span class="status-bad">' + esc(t('该账号已注销，无法登录')) + '</span>' : '<span class="status-good">' + esc(t('正常')) + '</span>');
    var when = s.loginAt ? formatDate(s.loginAt) : '—';
    var method = s.method === 'qr' ? t('手机 App 扫码登录') : (s.method === 'github' ? t('GitHub 登录') : t('邮箱 + 密码登录'));
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="' + esc(t('关闭')) + '">×</button>' +
        '<div class="modal-title">' + esc(t('账号管理')) + '</div>' +
        '<div class="modal-body">' +
          '<div class="account-row"><span>' + esc(t('邮箱')) + '</span><span>' + esc(s.email) + '</span></div>' +
          '<div class="account-row"><span>' + esc(t('昵称')) + '</span><span>' + esc(s.nickname || nicknameFromEmail(s.email)) +
            ' <button type="button" class="inline-edit-btn" data-act="edit-nick">' + esc(t('修改')) + '</button></span></div>' +
          (s.github ? '<div class="account-row"><span>GitHub</span><span>@' + esc(s.github) + '</span></div>' : '') +
          '<div class="account-row"><span>' + esc(t('账号状态')) + '</span>' + statusHtml + '</div>' +
          '<div class="account-row"><span>' + esc(t('本次登录方式')) + '</span><span>' + esc(method) + '</span></div>' +
          '<div class="account-row"><span>' + esc(t('登录时间')) + '</span><span>' + esc(when) + '</span></div>' +
          '<p style="font-size:12px;color:var(--faint);margin-top:14px">' + esc(t('可使用手机 App 账号登录，也可以用手机 App「设置 → 扫一扫」扫码登录')) + '</p>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" data-close-modal>' + esc(t('关闭')) + '</button><button type="button" class="danger" data-act="logout">' + esc(t('退出登录')) + '</button></div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    $('[data-act="logout"]').addEventListener('click', function () { closeModal(); logoutFlow(); });
    $('[data-act="edit-nick"]').addEventListener('click', function () { closeModal(); openNicknameDialog(true); });
  }
  function openNicknameDialog(fromSettings) {
    if (!state.account) return;
    var cur = state.account.nickname || nicknameFromEmail(state.account.email);
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(t('昵称')) + '</div>' +
        '<div class="modal-body">' +
          '<div class="config-field"><span class="field-label">' + esc(t('昵称')) + '</span>' +
            '<input id="nickInput" class="field" type="text" maxlength="24" value="' + esc(cur) + '"></div>' +
          '<div id="nickError" class="form-error" role="alert"></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-close-modal>' + esc(t('取消')) + '</button>' +
          '<button type="button" data-act="save-nick">' + esc(t('保存')) + '</button>' +
        '</div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
    var btn = $('[data-act="save-nick"]');
    btn.addEventListener('click', async function () {
      var val = ($('#nickInput').value || '').trim();
      var err = $('#nickError');
      if (!val) { err.textContent = t('昵称'); return; }
      btn.disabled = true;
      err.textContent = '';
      var email = state.account.email;
      try {
        await updateAccountAndProfile(email, { nickname: val }, { nickname: val }, 'update nickname ' + email);
        if (!state.account || state.account.email !== email) return;
        state.account.nickname = val;
        saveSessionLocal();
        updateSidebarUser();
        closeModal();
        toast(t('设置已保存'));
        openAccountDialog(true);
      } catch (e) {
        err.textContent = t('云端服务连接失败：') + ((e && e.message) || t('网络错误'));
        btn.disabled = false;
      }
    });
    setTimeout(function () { var i = $('#nickInput'); if (i) { i.focus(); i.select(); } }, 80);
  }
  function openAboutDialog(fromSettings) {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-body">' +
          '<div class="about-center">' +
            '<img src="assets/logo.png" alt="AbyssSeek">' +
            '<h3>AbyssSeek ' + esc(t('网页版')) + '</h3>' +
            '<p>' + esc(t('版本信息')) + ' ' + APP_VERSION + ' · ' + esc(t('AbyssSeek · 渊索团队')) + '</p>' +
            '<p style="margin-top:10px">' + esc(t('与手机 App 共用同一个账号和云端对话')) + '。<br>' + esc(t('等待开发者把模型开发出来后，接上之后进行使用，请敬请期待')) + '</p>' +
            '<p style="margin-top:10px;color:var(--faint)">' + esc(t('探索未至之境')) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" style="border-left:none" data-close-modal>' + esc(t('确定')) + '</button></div>' +
      '</div>',
      { dismissible: true, returnToSettings: !!fromSettings }
    );
  }

  /* ================================================================
   *  事件绑定与初始化
   * ================================================================ */
  function bindAppEvents() {
    $('#newChatBtn').addEventListener('click', startNewChat);
    $('#menuBtn').addEventListener('click', openDrawer);
    $('#sideClose').addEventListener('click', closeDrawer);
    $('#drawerScrim').addEventListener('click', closeDrawer);
    $('#settingsBtn').addEventListener('click', function (e) { e.stopPropagation(); openSettings(); });
    $('#userChip').addEventListener('click', openSettings);
    var shareChatBtn = $('#shareChatBtn');
    if (shareChatBtn) shareChatBtn.addEventListener('click', function () {
      var conv = currentConv();
      if (!conv || !conv.msgs.length) return;
      shareText(conversationShareText(conv));
    });
    var syncEl = $('#syncState');
    if (syncEl) syncEl.addEventListener('click', function () { if (state.account) syncNow(); });
    $('#userChip').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSettings(); } });

    $('#convList').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-conv]');
      if (del) { e.stopPropagation(); deleteConv(del.dataset.delConv); return; }
      var item = e.target.closest('[data-conv]');
      if (item) openConv(item.dataset.conv);
    });

    $('#thinkChip').addEventListener('click', function () { this.classList.toggle('active'); });
    $('#searchChip').addEventListener('click', function () { this.classList.toggle('active'); });
    $('#inputBox').addEventListener('input', function () {
      autoGrowInput();
      updateComposerState();
    });
    $('#inputBox').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        handleSend();
      }
    });
    $('#sendBtn').addEventListener('click', handleSend);
    $$('.suggest-grid button').forEach(function (b) {
      b.addEventListener('click', function () {
        $('#inputBox').value = (b.textContent || '').trim();
        autoGrowInput();
        updateComposerState();
        $('#inputBox').focus();
        sendMessage();
      });
    });
    $('#attachBtn').addEventListener('click', function () { $('#fileInput').click(); });
    $('#fileInput').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (f.size > 12 * 1024 * 1024) {
        toast(t('单个文件大小超过限制（{size}MB），请调整后重试').replace('{size}', '12'));
        this.value = '';
        return;
      }
      var self = this;
      compressImageFile(f).then(function (dataUrl) {
        state.pendingImage = dataUrl;
        $('#imgPreview img').src = dataUrl;
        $('#imgPreview').classList.remove('hidden');
        updateComposerState();
      }).catch(function (err) {
        toast(err.message || t('图片加载失败'));
        self.value = '';
      });
    });
    $('#imgRemove').addEventListener('click', hideImgPreview);

    $('#messages').addEventListener('click', function (e) {
      var copyCode = e.target.closest('[data-copy-code]');
      if (copyCode) {
        var pre = copyCode.closest('pre.code');
        var code = pre ? $('code', pre) : null;
        if (code) copyText(code.textContent || '', t('已复制'));
        return;
      }
      var copyMsg = e.target.closest('[data-copy-msg]');
      if (copyMsg) {
        var conv = currentConv();
        var idx = Number(copyMsg.dataset.copyMsg);
        if (conv && conv.msgs[idx]) copyText(conv.msgs[idx].text || '', t('已复制'));
        return;
      }
      var editMsg = e.target.closest('[data-edit-msg]');
      if (editMsg) { editUserMessage(Number(editMsg.dataset.editMsg)); return; }
      var regen = e.target.closest('[data-regen-msg]');
      if (regen) { regenerateMessage(Number(regen.dataset.regenMsg)); return; }
      var shareMsg = e.target.closest('[data-share-msg]');
      if (shareMsg) {
        var sconv = currentConv();
        var sidx = Number(shareMsg.dataset.shareMsg);
        if (sconv && sconv.msgs[sidx]) shareText(sconv.msgs[sidx].text || '');
        return;
      }
      var like = e.target.closest('[data-like-msg], [data-dislike-msg]');
      if (like) {
        var all = $$('.act-btn.liked', $('#messages'));
        all.forEach(function (x) { x.classList.remove('liked'); });
        if (like.classList.contains('liked')) like.classList.remove('liked');
        else like.classList.add('liked');
      }
    });
  }
  function copyText(text, okMsg) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg || t('已复制')); }, fallback);
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast(okMsg || t('已复制'));
      } catch (e) { toast(t('复制失败，请长按或选中文本后复制')); }
    }
  }

  function bindGlobalEvents() {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if ((localStorage.getItem(LS.theme) || 'system') === 'system') applyTheme('system');
    });
    window.addEventListener('focus', function () { if (state.account && cloudReady()) pullCloudChats(); });
    window.addEventListener('online', function () { if (state.account && cloudReady()) pullCloudChats(); });
    window.addEventListener('pageshow', function () { if (state.account && cloudReady()) pullCloudChats(); });
    window.addEventListener('hashchange', function () {
      var m = location.hash.match(/^#qrlogin\/([a-f0-9]{16,64})\/([a-f0-9]{16,128})$/);
      if (m && !state.account) {
        if (state.view !== 'qr') showView('qr');
        startQrLogin(m[1], m[2]);
      }
    });
  }

  async function init() {
    ensureLogoLoaded();
    await Promise.all([ensureSealedScript(), ensureI18nScript(), ensureQrcodeLib()]);
    await unsealCloudConfig();
    initFontPrefs();
    applyTheme(localStorage.getItem(LS.theme) || 'system');
    applyFont();
    applyI18n();
    bindWelcome();
    bindAppEvents();
    bindGlobalEvents();
    // Official-site hero input hands off to /chat/?prompt=...; keep it ready in the composer.
    try {
      var qPrompt = new URLSearchParams(location.search).get('prompt');
      if (qPrompt) {
        var qInput = $('#inputBox');
        if (qInput && !qInput.value.trim()) {
          qInput.value = qPrompt.slice(0, 4000);
          autoGrowInput();
          updateComposerState();
        }
        try { history.replaceState(null, '', location.pathname + location.hash); } catch (ignored2) {}
      }
    } catch (ignored3) {}
    document.documentElement.setAttribute('data-as-ready', '1');

    // Keep conversations in step with the phone while the page stays open.
    setInterval(function () {
      if (state.account && document.visibilityState !== 'hidden') pullCloudChats();
    }, 8000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.account && cloudReady()) pullCloudChats();
    });

    if (!cloudReady()) {
      showView('welcome');
      setTimeout(showCloudUnavailable, 180);
      return;
    }

    var hashMatch = location.hash.match(/^#qrlogin\/([a-f0-9]{16,64})\/([a-f0-9]{16,128})$/);
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem(LS.session) || 'null'); } catch (e) {}
    if (stored && stored.email) {
      enterApp(stored);
      return;
    }
    showView('welcome');
    if (hashMatch) {
      showView('qr');
      startQrLogin(hashMatch[1], hashMatch[2]);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
