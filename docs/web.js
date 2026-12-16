/* AbyssSeek 网页版 — 登录、扫码授权、聊天与云端同步 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LS = {
    session: 'abyss_web_session_v1',
    seen: 'abyss_web_agreement_seen_v1',
    theme: 'abyss_web_theme_v1',
    font: 'abyss_web_font_v1'
  };
  var CLOUD_LS = 'abyss_web_cloud_v1';
  var CLOUD_PASS = 'AbyssSeek-WebVault-v1|YuanSuo|2026';
  var CFG = { owner: 'ETQWFD', repo: 'AbyssSeek-Cloud', branch: 'main', token: '' };
  var hasLocalCloud = false;
  try {
    if (window.AbyssCloudConfig) {
      CFG.owner = window.AbyssCloudConfig.owner || CFG.owner;
      CFG.repo = window.AbyssCloudConfig.repo || CFG.repo;
      CFG.branch = window.AbyssCloudConfig.branch || CFG.branch;
      CFG.token = window.AbyssCloudConfig.token || '';
    }
    var localCloud = JSON.parse(localStorage.getItem(CLOUD_LS) || 'null');
    if (localCloud && localCloud.token) {
      CFG = {
        owner: localCloud.owner || CFG.owner,
        repo: localCloud.repo || CFG.repo,
        branch: localCloud.branch || CFG.branch,
        token: localCloud.token
      };
      hasLocalCloud = true;
    }
  } catch (ignoredCloud) {}
  var QR_TTL = 120000;
  var APP_VERSION = '1.1.0';

  var state = {
    view: 'welcome',
    account: null,
    chatData: { email: '', updatedAt: 0, convs: [], deleted: [] },
    currentId: null,
    sending: false,
    streamAbort: null,
    streamMsg: null,
    streamStart: 0,
    streamRenderTimer: 0,
    pendingImage: '',
    qr: null,
    syncing: false,
    syncAgain: false,
    syncTimer: 0,
    api: { base: '', key: '', model: 'abyssseek-chat' },
    modalDismissible: false
  };

  /* ================================================================
   *  基础工具
   * ================================================================ */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function toast(msg, ms) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, ms || 2200);
  }
  var loadingCount = 0;
  function showLoading(text) {
    loadingCount++;
    $('#loadingText').textContent = text || '加载中…';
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
        if (tries >= 4) { resolve(); return; }
        tries++;
        var s = document.createElement('script');
        s.src = 'cloud-web.js?v=1102&retry=' + tries + '-' + Date.now();
        s.async = true;
        s.onload = function () {
          if (window.__AS_CLOUD_SEALED__) resolve();
          else setTimeout(attempt, 500);
        };
        s.onerror = function () {
          if (s.parentNode) s.parentNode.removeChild(s);
          setTimeout(attempt, 700);
        };
        document.head.appendChild(s);
      }
      attempt();
    });
  }

  /** Decrypts the sealed cloud credential (AES-256-GCM + PBKDF2-SHA256) with WebCrypto. */
  async function unsealCloudConfig() {
    if (hasLocalCloud || (CFG.token && CFG.token.length > 0)) return;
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
      throw new CloudError('网络请求失败：' + (e && e.message ? e.message : '无法连接'), 0, 0);
    }
    if (res.status === 404) return null;
    var body = await res.text();
    if (!res.ok) {
      var msg = 'HTTP ' + res.status;
      try { var j = JSON.parse(body); if (j.message) msg = j.message; } catch (ignored) {}
      throw new CloudError(msg, res.status, res.status);
    }
    var o = JSON.parse(body);
    var text = '';
    if (o.content) text = utf8B64Decode(o.content);
    return { text: text, sha: o.sha || '', obj: null };
  }
  async function cloudPut(path, text, message, sha) {
    if (!cloudReady()) throw new CloudError('云端服务未配置，请检查 cloud-web.js', 0, 0);
    var url = 'https://api.github.com/repos/' + encodeURIComponent(CFG.owner) + '/' +
      encodeURIComponent(CFG.repo) + '/contents/' + encodePath(path);
    var body = {
      message: message || 'update ' + path,
      content: utf8B64Encode(text),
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
      throw new CloudError('网络请求失败：' + (e && e.message ? e.message : '无法连接'), 0, 0);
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
    if (!acc) return '该邮箱尚未注册，请先在手机 App 中注册';
    var st = acc.status || 'active';
    if (st === 'cancelled') return '该账号已注销，无法登录';
    if (st === 'pending_delete' && acc.cancelAt > 0 && Date.now() >= acc.cancelAt) return '该账号已注销，无法登录';
    return '';
  }
  function sessionFromAccount(acc, method) {
    return {
      email: acc.email,
      nickname: acc.nickname || nicknameFromEmail(acc.email),
      qq: acc.qq || '',
      status: acc.status || 'active',
      cancelAt: acc.cancelAt || 0,
      method: method || 'email',
      loginAt: Date.now()
    };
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
    if (!cloudReady()) { showCloudSetup(); return false; }
    var box = $('#agreeBox');
    if (box && box.checked) return true;
    var line = $('.agree-line');
    if (line) {
      line.classList.remove('shake');
      void line.offsetWidth;
      line.classList.add('shake');
    }
    toast('请先阅读并同意《用户协议》与《隐私政策》');
    return false;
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
    root.onclick = function (e) {
      if (e.target === root && state.modalDismissible) closeModal();
    };
    $$('[data-close-modal]', root).forEach(function (b) {
      b.addEventListener('click', closeModal);
    });
    return root;
  }
  function closeModal() {
    var root = $('#modalRoot');
    if (!root) return;
    root.classList.add('hidden');
    root.innerHTML = '';
    root.onclick = null;
  }

  /* ================================================================
   *  云端连接（私有 GitHub 数据仓访问令牌，只保存在本机浏览器）
   * ================================================================ */
  var cloudSetupOpen = false;
  function showCloudSetup() {
    if (cloudReady()) return;
    cloudSetupOpen = true;
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">连接 AbyssSeek 云端</div>' +
        '<div class="modal-body">' +
          '<p>网页版与手机 App 共用私有数据仓库中的账号与对话。公开网页不会保存仓库密钥，请粘贴一次<strong>仅授权数据仓库</strong>的 GitHub 细粒度访问令牌（Fine-grained PAT），它只保存在当前浏览器中。</p>' +
          '<div class="config-field"><span class="field-label">GitHub 访问令牌</span>' +
            '<input id="cloudTokenInput" class="field" type="password" autocomplete="off" placeholder="github_pat_…"></div>' +
          '<div id="cloudSetupError" class="form-error" role="alert"></div>' +
          '<div class="config-hint">获取方式：GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token，Repository access 仅选择 <strong>ETQWFD/AbyssSeek-Cloud</strong>，Repository permissions 仅将 <strong>Contents</strong> 设为 <strong>Read and write</strong>。请勿粘贴拥有其他仓库权限的令牌。</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="cloud-later">稍后设置</button>' +
          '<button type="button" data-act="cloud-save">验证并连接</button>' +
        '</div>' +
      '</div>',
      { dismissible: false }
    );
    $('[data-act="cloud-later"]').addEventListener('click', function () {
      cloudSetupOpen = false;
      closeModal();
    });
    $('[data-act="cloud-save"]').addEventListener('click', async function () {
      var btn = this;
      var err = $('#cloudSetupError');
      var tok = ($('#cloudTokenInput').value || '').trim();
      err.textContent = '';
      if (!tok) { err.textContent = '请输入 GitHub 访问令牌'; return; }
      if (!/^(github_pat_|ghp_|gho_|ghu_|ghs_)/.test(tok)) { err.textContent = '令牌格式不正确'; return; }
      btn.disabled = true;
      btn.textContent = '正在验证…';
      try {
        var owner = CFG.owner || 'ETQWFD', repo = CFG.repo || 'AbyssSeek-Cloud', branch = CFG.branch || 'main';
        var hdr = { 'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
        var r1 = await fetch('https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo), { headers: hdr, cache: 'no-store' });
        if (!r1.ok) throw new Error(r1.status === 401 ? '令牌无效或已过期' : r1.status === 404 ? '无法访问数据仓库，请确认令牌已授权 ETQWFD/AbyssSeek-Cloud' : '云端验证失败：HTTP ' + r1.status);
        var meta = await r1.json();
        if (!meta.permissions || !meta.permissions.pull) throw new Error('令牌没有该数据仓库的读取权限');
        if (!meta.permissions.push) throw new Error('令牌需要 Contents 读写权限，请将 Contents 设为 Read and write');
        var r2 = await fetch('https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents/accounts.json?ref=' + encodeURIComponent(branch) + '&_=' + Date.now(), { headers: hdr, cache: 'no-store' });
        if (!r2.ok) throw new Error('无法读取云端账号数据：HTTP ' + r2.status);
        localStorage.setItem(CLOUD_LS, JSON.stringify({ owner: owner, repo: repo, branch: branch, token: tok }));
        cloudSetupOpen = false;
        location.reload();
      } catch (e) {
        err.textContent = (e && e.message) ? e.message : '验证失败，请检查网络后重试';
        btn.disabled = false;
        btn.textContent = '验证并连接';
      }
    });
    setTimeout(function () { var i = $('#cloudTokenInput'); if (i) i.focus(); }, 80);
  }
  function confirmDialog(opts) {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-title">' + esc(opts.title) + '</div>' +
        '<div class="modal-body">' + (opts.bodyHtml || '') + '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="cancel">' + esc(opts.cancelText || '取消') + '</button>' +
          '<button type="button" class="' + (opts.danger ? 'danger' : '') + '" data-act="ok">' + esc(opts.okText || '确定') + '</button>' +
        '</div>' +
      '</div>'
    );
    $('[data-act="cancel"]').addEventListener('click', closeModal);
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
        '<div class="modal-actions"><button type="button" style="border-left:none" data-close-modal>' + esc(okText || '知道了') + '</button></div>' +
      '</div>'
    );
  }

  var ICON = {
    globe: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c-3.5 2.4-3.5 14.8 0 17.2M12 3.4c3.5 2.4 3.5 14.8 0 17.2"/></svg>',
    contrast: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.7"/><path d="M12 3.3v17.4"/></svg>',
    text: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5.2 6.4h13.6M12 6.4v11.2M9.2 17.6h5.6"/></svg>',
    person: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 20c.6-3.8 3.6-5.6 7.2-5.6s6.6 1.8 7.2 5.6"/></svg>',
    storage: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><ellipse cx="12" cy="6.6" rx="8" ry="2.6"/><path d="M4 6.6v10.8c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6V6.6M4 12c0 1.4 3.6 2.6 8 2.6s8-1.2 8-2.6"/></svg>',
    key: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="7.6" cy="15.4" r="3.4"/><path d="M10.2 13.2l8.4-8.4M15.2 8.2l2.6 2.6M17.6 5.8l2.2 2.2"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.7"/><path d="M12 10.8v5.6M12 7.6h.01"/></svg>',
    file: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 3.6h7.2l4.4 4.4v12.4H6.4z"/><path d="M13.6 3.6v4.4H18M8.6 13h6.8M8.6 16.6h4.8"/></svg>',
    help: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.7"/><path d="M9.7 9.5c.2-1.3 1.2-2.1 2.4-2.1 1.4 0 2.4.9 2.4 2.1 0 1.6-2.4 1.8-2.4 3.6M12 16.6h.01"/></svg>',
    logout: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4.6H5.6a1 1 0 0 0-1 1v12.8a1 1 0 0 0 1 1H10M14.4 8.2l3.8 3.8-3.8 3.8M8.6 12h9.2"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    scan: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 8V5.4A1.4 1.4 0 0 1 5.4 4H8M16 4h2.6A1.4 1.4 0 0 1 20 5.4V8M20 16v2.6a1.4 1.4 0 0 1-1.4 1.4H16M8 20H5.4A1.4 1.4 0 0 1 4 18.6V16"/><rect x="7.5" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="13" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="7.5" y="13" width="3.5" height="3.5" rx=".6"/></svg>',
    sync: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.3"/><path d="M19.4 4.4v4.2h-4.2"/></svg>'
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
        '<button type="button" class="choice-confirm" data-choice-ok>确认</button>' +
      '</div>',
      { dismissible: true }
    );
    var selected = opts.current;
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
   *  主题 / 字体
   * ================================================================ */
  function applyTheme(pref) {
    var mode = pref || localStorage.getItem(LS.theme) || 'system';
    var dark = mode === 'dark' || (mode === 'system' && !window.matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0e0e10' : '#f7f7f8');
  }
  function themeLabel(pref) {
    return pref === 'light' ? '浅色' : (pref === 'dark' ? '深色' : '系统');
  }
  function applyFont(val) {
    var px = Number(val) || 15;
    if (px < 12) px = 15;
    document.documentElement.style.setProperty('--chat-font', px + 'px');
  }
  function fontLabel(val) {
    var map = { '13.5': '小', '15': '标准', '17': '大', '19': '特大' };
    return map[String(val)] || '标准';
  }

  /* ================================================================
   *  登录页交互
   * ================================================================ */
  function bindWelcome() {
    $('#btnGithub').addEventListener('click', function () {
      if (!ensureAgreed()) return;
      infoDialog('GitHub 登录即将开放',
        '<p>GitHub 登录仍在等待审核，完成后即可使用。当前请先使用手机账号邮箱登录，或使用手机 App「扫一扫」扫码登录。</p>');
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
        '<div class="modal-title">用户协议与隐私政策</div>' +
        '<div class="modal-body">' +
          '<p>欢迎使用 AbyssSeek 网页版。请阅读并同意 <a href="terms.html" target="_blank" rel="noopener">《用户协议》</a> 与 <a href="privacy.html" target="_blank" rel="noopener">《隐私政策》</a>。</p>' +
          '<p>网页版与手机 App 共用同一个账号和云端对话数据。登录请求会在您的手机上显示当前登录设备与 IP，需由您在手机上确认授权。</p>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="disagree">不同意</button>' +
          '<button type="button" data-act="agree">同意并继续</button>' +
        '</div>' +
      '</div>',
      { dismissible: false }
    );
    $('[data-act="disagree"]').addEventListener('click', function () {
      var box = $('#agreeBox');
      if (box) box.checked = false;
      closeModal();
      toast('需要同意协议后才能登录');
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
    if (!validEmail(email)) { errEl.textContent = '请输入正确的邮箱地址'; return; }
    if (password.length < 6) { errEl.textContent = '密码至少需要 6 位'; return; }
    if (!cloudReady()) { errEl.textContent = '云端账号服务暂不可用'; return; }
    state.loginBusy = true;
    var btn = $('#emailSubmit');
    btn.disabled = true;
    showLoading('正在校验账号信息…');
    try {
      var arr = await readAccounts();
      var acc = findAccount(arr, email);
      var blocked = accountBlocked(acc);
      if (blocked) throw new Error(blocked);
      var hash = await pbkdf2Hex(password, acc.salt || '', acc.iter || 12000);
      if (String(hash).toLowerCase() !== String(acc.hash || '').toLowerCase()) throw new Error('邮箱或密码不正确');
      setLoadingText('登录成功，正在同步对话…');
      var session = sessionFromAccount(acc, 'email');
      hideLoading(true);
      state.loginBusy = false;
      btn.disabled = false;
      clearEmailForm();
      enterApp(session);
      toast('欢迎回来，' + session.nickname);
    } catch (e) {
      hideLoading(true);
      state.loginBusy = false;
      btn.disabled = false;
      errEl.textContent = (e && e.name === 'CloudError') ? ('云端服务连接失败：' + e.message) : (e.message || '登录失败');
    }
  }

  /* ================================================================
   *  扫码登录（网页端）
   * ================================================================ */
  function detectDevice() {
    var ua = navigator.userAgent || '';
    var os = '未知系统';
    if (/HarmonyOS/i.test(ua)) os = 'HarmonyOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    var br = '浏览器';
    var m;
    if ((m = ua.match(/Edg\/(\d+)/))) br = 'Edge ' + m[1];
    else if ((m = ua.match(/OPR\/(\d+)/))) br = 'Opera ' + m[1];
    else if ((m = ua.match(/Chrome\/(\d+)/))) br = 'Chrome ' + m[1];
    else if ((m = ua.match(/Firefox\/(\d+)/))) br = 'Firefox ' + m[1];
    else if ((m = ua.match(/Version\/(\d+).*Safari/))) br = 'Safari ' + m[1];
    var mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
    return os + ' · ' + br + ' · ' + (mobile ? '移动端' : '桌面端');
  }
  async function fetchIP() {
    function withTimeout(p, ms) {
      return new Promise(function (resolve, reject) {
        var done = false;
        var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
        p.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
               function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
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
    } catch (e) { return '未知 IP'; }
  }

  function stopQrLogin(deleteRemote) {
    var qr = state.qr;
    if (!qr) return;
    qr.alive = false;
    clearInterval(qr.pollTimer);
    clearInterval(qr.tickTimer);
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
    var t = $('#qrTitle'), s = $('#qrSub'), cd = $('#qrCountdown'), retry = $('#qrRefreshBtn');
    if (title != null) t.textContent = title;
    if (sub != null) s.textContent = sub;
    var showRetry = stateName === 'rejected' || stateName === 'expired' || stateName === 'error';
    if (retry) retry.classList.toggle('hidden', !showRetry);
    if (cd) cd.classList.toggle('hidden', stateName === 'approved' || stateName === 'rejected' || stateName === 'expired' || stateName === 'error' || stateName === 'loading');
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
      box.innerHTML = '<div style="color:#333;font-size:12px;padding:10px;text-align:center">二维码生成失败</div>';
    }
  }

  function updateQrCountdown() {
    var qr = state.qr;
    if (!qr || !qr.doc) return;
    if (qr.doc.status === 'approved' || qr.doc.status === 'rejected') return;
    var left = Math.max(0, qr.doc.expiresAt - Date.now());
    var sec = Math.ceil(left / 1000);
    var mm = String(Math.floor(sec / 60)).padStart(2, '0');
    var ss = String(sec % 60).padStart(2, '0');
    var cd = $('#qrCountdown');
    if (cd) cd.textContent = '二维码有效期 ' + mm + ':' + ss;
    if (left <= 0 && (qr.doc.status === 'pending' || !qr.doc.status)) {
      qr.doc.status = 'expired';
      setQrCard('expired', '二维码已过期', '请在手机上刷新二维码，或点击下方按钮重新生成');
      clearInterval(qr.pollTimer);
      clearInterval(qr.tickTimer);
    } else if (left <= 0 && qr.doc.status === 'scanned') {
      qr.doc.status = 'expired';
      setQrCard('expired', '二维码已过期', '请重新生成二维码后再扫码');
      clearInterval(qr.pollTimer);
      clearInterval(qr.tickTimer);
    }
  }

  async function startQrLogin(presetSid, presetKey) {
    stopQrLogin(false);
    if (state.view !== 'qr') showView('qr');
    var qr = { alive: true, sid: '', key: '', doc: null, sha: '', polling: false, handled: false, pollTimer: 0, tickTimer: 0 };
    state.qr = qr;
    setQrCard('loading', '正在生成二维码…', '请稍候');
    var cd = $('#qrCountdown'); if (cd) cd.classList.add('hidden');
    var retry = $('#qrRefreshBtn'); if (retry) retry.classList.add('hidden');
    $('#qrCanvas').innerHTML = '';
    try {
      var sid = presetSid, key = presetKey, doc, sha = '';
      if (sid && key) {
        var existing = await cloudGet('qrsessions/' + sid + '.json');
        if (!qr.alive) return;
        if (!existing) throw new Error('二维码已失效，请刷新后重试');
        doc = JSON.parse(existing.text);
        if (doc.keyHash !== await sha256Hex(key)) throw new Error('二维码无效');
        sha = existing.sha;
      } else {
        sid = randomHex(16);
        key = randomHex(16);
        var device = detectDevice();
        var ip = await fetchIP();
        if (!qr.alive) return;
        var now = Date.now();
        var keyHash = await sha256Hex(key);
        doc = {
          sid: sid,
          keyHash: keyHash,
          device: device,
          ip: ip,
          ua: navigator.userAgent,
          createdAt: now,
          expiresAt: now + QR_TTL,
          status: 'pending',
          site: 'AbyssSeek 网页版'
        };
        var put = await cloudPut('qrsessions/' + sid + '.json', JSON.stringify(doc, null, 2) + '\n', 'create web login qr session', null);
        sha = put.sha;
      }
      if (!qr.alive) return;
      qr.sid = sid; qr.key = key; qr.doc = doc; qr.sha = sha;
      var qrUrl = location.origin + location.pathname + '#qrlogin/' + sid + '/' + key;
      renderQrSvg(qrUrl);
      try { history.replaceState(null, '', location.pathname + location.search + '#qrlogin/' + sid + '/' + key); } catch (ignored) {}
      applyQrDoc(qr, doc);
      if (doc.status === 'approved') return;
      qr.tickTimer = setInterval(updateQrCountdown, 500);
      qr.pollTimer = setInterval(function () { pollQr(qr); }, 1500);
      updateQrCountdown();
    } catch (e) {
      if (!qr.alive) return;
      setQrCard('error', '二维码生成失败', (e && e.message) ? e.message : '请检查网络后重试');
    }
  }

  async function pollQr(qr) {
    if (!qr || !qr.alive || qr.polling || qr.handled) return;
    qr.polling = true;
    try {
      var d = await cloudGet('qrsessions/' + qr.sid + '.json');
      if (!qr.alive || state.qr !== qr) return;
      if (!d) {
        setQrCard('error', '二维码已失效', '请点击下方按钮刷新二维码');
        clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
        return;
      }
      var obj = JSON.parse(d.text);
      if (obj.keyHash !== qr.doc.keyHash) return;
      qr.doc = obj; qr.sha = d.sha;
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
      setQrCard('scanned', '已扫码', '等待在手机上同意登录…');
      var cd = $('#qrCountdown'); if (cd) cd.classList.remove('hidden');
    } else if (st === 'rejected') {
      setQrCard('rejected', '已取消登录', '你已在手机上拒绝本次登录，可刷新二维码重试');
      clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
    } else if (st === 'approved') {
      if (qr.handled) return;
      qr.handled = true;
      clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
      setQrCard('approved', '已确认登录', '已收到手机授权，正在进入 AbyssSeek…');
      var cd2 = $('#qrCountdown'); if (cd2) cd2.classList.add('hidden');
      finishQrLogin(qr, doc);
    } else if (st === 'expired' || Date.now() > doc.expiresAt) {
      setQrCard('expired', '二维码已过期', '请点击下方按钮重新生成二维码');
      clearInterval(qr.pollTimer); clearInterval(qr.tickTimer);
    } else {
      if ($('#qrCard').dataset.state !== 'waiting') {
        setQrCard('waiting', '使用手机 App 扫一扫', '打开 AbyssSeek → 设置 → 扫一扫');
      }
    }
  }

  async function finishQrLogin(qr, doc) {
    try {
      var email = normalizeEmail(doc.email || doc.approvedEmail || '');
      if (!email) throw new Error('授权信息不完整');
      var arr = await readAccounts();
      var acc = findAccount(arr, email);
      var blocked = accountBlocked(acc);
      if (blocked) throw new Error(blocked);
      var session = sessionFromAccount(acc, 'qr');
      await sleep(750);
      if (state.qr === qr) {
        if (qr.sha) cloudDelete('qrsessions/' + qr.sid + '.json', 'cleanup web login session', qr.sha);
        state.qr = null;
      }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (ignored) {}
      enterApp(session);
      toast('已通过手机确认登录');
    } catch (e) {
      setQrCard('error', '登录失败', (e && e.message) ? e.message : '请刷新二维码重试');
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
  function localChatKey(email) { return 'abyss_web_chats_v1_' + email; }
  function saveLocalChats() {
    if (!state.account) return;
    state.chatData.email = state.account.email;
    try {
      localStorage.setItem(localChatKey(state.account.email), JSON.stringify(state.chatData));
    } catch (e) {
      toast('本地存储空间不足，部分对话可能未保存');
    }
  }
  function currentConv() {
    if (!state.currentId) return null;
    for (var i = 0; i < state.chatData.convs.length; i++) {
      if (state.chatData.convs[i].id === state.currentId) return state.chatData.convs[i];
    }
    return null;
  }
  function apiKey(email) { return 'abyss_web_api_v1_' + email; }
  function loadApi(email) {
    var cfg = { base: '', key: '', model: 'abyssseek-chat' };
    try {
      var raw = localStorage.getItem(apiKey(email));
      if (raw) {
        var o = JSON.parse(raw);
        cfg.base = o.base || ''; cfg.key = o.key || ''; cfg.model = o.model || 'abyssseek-chat';
      }
    } catch (e) {}
    if (!cfg.model) cfg.model = 'abyssseek-chat';
    state.api = cfg;
  }
  function saveApi(cfg) {
    state.api = cfg;
    if (state.account) {
      try { localStorage.setItem(apiKey(state.account.email), JSON.stringify(cfg)); } catch (e) {}
    }
  }
  function configured() { return !!(state.api && state.api.base && state.api.base.trim()); }

  function scheduleSync(delay) {
    if (!state.account) return;
    clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(function () { syncCloudChats(); }, delay == null ? 900 : delay);
  }
  async function pullCloudChats() {
    if (!state.account) return;
    var email = state.account.email;
    try {
      var d = await cloudGet('users/' + email + '/chats.json');
      if (!state.account || state.account.email !== email) return;
      var remote = d ? normalizeChatData(d.text) : null;
      var merged = mergeChatData(state.chatData, remote);
      merged.email = email;
      var changed = canonicalChats(merged) !== canonicalChats(state.chatData);
      state.chatData = merged;
      if (changed) saveLocalChats();
      renderConvList();
      if (!state.sending) renderChatArea();
      if (!d || canonicalChats(merged) !== canonicalChats(remote)) scheduleSync(60);
    } catch (e) {
      // 离线时只用本地数据
    }
  }
  async function syncCloudChats() {
    if (!state.account) return;
    if (state.syncing) { state.syncAgain = true; return; }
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
    } catch (e) {
      // 离线或云端暂不可用：保留本地数据
    } finally {
      state.syncing = false;
      if (state.syncAgain) { state.syncAgain = false; scheduleSync(250); }
    }
  }

  /* ================================================================
   *  进入主界面
   * ================================================================ */
  function enterApp(session) {
    state.account = session;
    state.currentId = null;
    state.sending = false;
    state.pendingImage = '';
    clearTimeout(state.syncTimer);
    try { localStorage.setItem(LS.session, JSON.stringify(session)); } catch (e) {}
    loadApi(session.email);
    var localRaw = null;
    try { localRaw = localStorage.getItem(localChatKey(session.email)); } catch (e) {}
    state.chatData = normalizeChatData(localRaw);
    state.chatData.email = session.email;
    closeModal();
    closeDrawer();
    updateSidebarUser();
    updateNoticeBanner();
    updateComposerState();
    renderConvList();
    renderChatArea();
    showView('app');
    pullCloudChats();
    verifyStoredSession(session);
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
      var fresh = sessionFromAccount(acc, session.method || 'email');
      fresh.loginAt = session.loginAt || Date.now();
      state.account = fresh;
      try { localStorage.setItem(LS.session, JSON.stringify(fresh)); } catch (e) {}
      updateSidebarUser();
      updateNoticeBanner();
    } catch (e) {
      // 网络不可用时继续使用本地会话
    }
  }
  function updateSidebarUser() {
    if (!state.account) return;
    var nick = state.account.nickname || nicknameFromEmail(state.account.email);
    $('#sideName').textContent = nick;
    $('#sideEmail').textContent = state.account.email;
    $('#sideAvatar').textContent = (nick.trim().charAt(0) || state.account.email.charAt(0) || 'A').toUpperCase();
  }
  function updateNoticeBanner() {
    var b = $('#noticeBanner');
    if (!state.account || state.account.status !== 'pending_delete') {
      b.classList.add('hidden'); b.textContent = ''; return;
    }
    var d = state.account.cancelAt > 0 ? new Date(state.account.cancelAt) : null;
    var when = d ? (d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')) : '';
    b.textContent = '账号注销申请中' + (when ? '，将于 ' + when + ' 生效' : '') + '。如需撤销，请打开手机 App → 设置 → 账号管理 → 取消注销。';
    b.classList.remove('hidden');
  }
  function logoutLocal() {
    stopQrLogin(false);
    if (state.streamAbort) { try { state.streamAbort.abort(); } catch (e) {} }
    state.account = null;
    state.currentId = null;
    state.chats = null;
    state.chatData = { email: '', updatedAt: 0, convs: [], deleted: [] };
    state.sending = false;
    state.pendingImage = '';
    state.qr = null;
    try { localStorage.removeItem(LS.session); } catch (e) {}
    closeModal();
    closeDrawer();
    showView('welcome');
  }
  function logoutFlow() {
    confirmDialog({
      title: '确认退出登录？',
      bodyHtml: '<p style="text-align:center">退出登录后，你可以随时使用邮箱或扫码重新登录。</p>',
      cancelText: '取消',
      okText: '退出登录',
      danger: true,
      onOk: function () {
        stopQrLogin(false);
        logoutLocal();
        toast('已退出登录');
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
      list.innerHTML = '<div class="conv-empty">暂无历史对话</div>';
      return;
    }
    list.innerHTML = convs.map(function (c) {
      return '<div class="conv-item' + (c.id === state.currentId ? ' active' : '') + '" data-conv="' + esc(c.id) + '">' +
        '<span class="ctitle">' + esc(c.title || '新对话') + '</span>' +
        '<button type="button" class="cdel" data-del-conv="' + esc(c.id) + '" aria-label="删除对话">' +
          '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.6 7h14.8M9.2 7V4.8h5.6V7M6.6 7l.8 12.8a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.4 7"/></svg>' +
        '</button></div>';
    }).join('');
  }
  function startNewChat() {
    if (state.sending) { toast('请等待当前回复完成，或先点击停止'); return; }
    state.currentId = null;
    renderConvList();
    renderChatArea();
    closeDrawer();
    $('#inputBox').focus();
  }
  function openConv(id) {
    if (state.sending) { toast('请等待当前回复完成，或先点击停止'); return; }
    state.currentId = id;
    renderConvList();
    renderChatArea();
    closeDrawer();
  }
  function deleteConv(id) {
    var target = null;
    for (var i = 0; i < state.chatData.convs.length; i++) if (state.chatData.convs[i].id === id) target = state.chatData.convs[i];
    if (!target) return;
    confirmDialog({
      title: '删除对话？',
      bodyHtml: '<p style="text-align:center">删除后，该对话将从本机和云端同时移除，无法恢复。</p>',
      cancelText: '取消',
      okText: '删除',
      danger: true,
      onOk: function () {
        state.chatData.convs = state.chatData.convs.filter(function (c) { return c.id !== id; });
        state.chatData.deleted.push({ id: id, at: Date.now() });
        if (state.currentId === id) state.currentId = null;
        saveLocalChats();
        renderConvList();
        renderChatArea();
        scheduleSync(120);
        toast('对话已删除');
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
  function mdToHtml(src, streaming) {
    var text = String(src == null ? '' : src).replace(/\r\n/g, '\n');
    if (!text) return '';
    if (streaming) {
      var fences = (text.match(/```/g) || []).length;
      if (fences % 2 === 1) text += '\n```';
    }
    var blocks = [];
    text = text.replace(/```([^\n`]*)\n([\s\S]*?)```/g, function (m, lang, code) {
      var l = (lang || '代码').trim() || '代码';
      var idx = blocks.length;
      blocks.push('<pre class="code"><div class="code-head"><span>' + esc(l) + '</span>' +
        '<button type="button" data-copy-code>复制</button></div><code>' +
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
    return html;
  }

  function iconCopy() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8.4" y="8.4" width="10.8" height="10.8" rx="1.4"/><path d="M5.8 15.6H5a1.2 1.2 0 0 1-1.2-1.2V5a1.2 1.2 0 0 1 1.2-1.2h9.4A1.2 1.2 0 0 1 15.6 5v.8"/></svg>'; }
  function iconRegen() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.3"/><path d="M19.4 4.4v4.2h-4.2"/></svg>'; }
  function iconLike() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.4 10.8v9.6M4.6 10.8h2.8v9.6H4.6zM7.4 10.8l3.5-6.3c.5-.9 1.9-.8 2.4.2.3.6.4 1.3.2 2l-.7 3.3h5.1a1.8 1.8 0 0 1 1.8 2.2l-1 5.5a2.2 2.2 0 0 1-2.2 1.8H7.4"/></svg>'; }
  function iconDislike() { return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16.6 13.2V3.6M19.4 13.2h-2.8V3.6h2.8zM16.6 13.2l-3.5 6.3c-.5.9-1.9.8-2.4-.2-.3-.6-.4-1.3-.2-2l.7-3.3H6.1a1.8 1.8 0 0 1-1.8-2.2l1-5.5a2.2 2.2 0 0 1 2.2-1.8h9.1"/></svg>'; }

  function renderChatArea() {
    var conv = currentConv();
    var hero = $('#welcomeHero');
    var box = $('#messages');
    $('#chatTitle').textContent = conv ? (conv.title || '新对话') : '新对话';
    if (!conv || !conv.msgs.length) {
      hero.classList.remove('hidden');
      box.innerHTML = '';
      return;
    }
    hero.classList.add('hidden');
    var lastIdx = conv.msgs.length - 1;
    var html = '';
    for (var i = 0; i < conv.msgs.length; i++) {
      var m = conv.msgs[i];
      if (m.role === 'user') {
        html += '<div class="msg user"><div class="bubble">' +
          (m.img ? '<img class="msg-img" alt="图片" src="' + esc(m.img) + '">' : '') +
          esc(m.text || '') + '</div></div>';
      } else {
        var live = state.sending && state.streamMsg === m;
        var bodyHtml = '';
        if (m.reason) {
          var secs = m.thinkSec > 0 ? m.thinkSec : Math.max(1, Math.ceil((Date.now() - state.streamStart) / 1000));
          var summary = live ? '正在深度思考…' : ('已深度思考（用时 ' + secs + ' 秒）');
          bodyHtml += '<details class="think"' + (live ? ' open' : '') + '><summary>' + esc(summary) + '</summary><div class="think-body">' + esc(m.reason) + '</div></details>';
        }
        if (m.text) {
          bodyHtml += '<div class="md">' + (m.error ? '<div class="msg-error">' + esc(m.text) + '</div>' : mdToHtml(m.text, live)) + '</div>';
        } else if (live) {
          bodyHtml += '<div class="typing"><i></i><i></i><i></i></div>';
        }
        var actions = '<div class="msg-actions">' +
          (m.text ? '<button type="button" class="act-btn" data-copy-msg="' + i + '">' + iconCopy() + '<span>复制</span></button>' : '') +
          (i === lastIdx && !live ? '<button type="button" class="act-btn" data-regen-msg="' + i + '">' + iconRegen() + '<span>重新生成</span></button>' : '') +
          (i === lastIdx && !live ? '<button type="button" class="act-btn" data-like-msg="' + i + '">' + iconLike() + '</button>' +
            '<button type="button" class="act-btn" data-dislike-msg="' + i + '">' + iconDislike() + '</button>' : '') +
          '</div>';
        html += '<div class="msg assistant"><img class="assistant-avatar" src="assets/logo.png" alt=""><div class="msg-body">' + bodyHtml + actions + '</div></div>';
      }
    }
    box.innerHTML = html;
    if (!state._restoringScroll) scrollToBottom();
  }
  function scrollToBottom() {
    var sc = $('#chatScroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
  function scheduleStreamRender() {
    if (state.streamRenderTimer) return;
    state.streamRenderTimer = setTimeout(function () {
      state.streamRenderTimer = 0;
      if (state.view === 'app') renderChatArea();
    }, 55);
  }

  /* ================================================================
   *  输入框与发送
   * ================================================================ */
  function autoGrowInput() {
    var el = $('#inputBox');
    el.style.height = 'auto';
    el.style.height = Math.min(180, Math.max(28, el.scrollHeight)) + 'px';
  }
  function updateComposerState() {
    var btn = $('#sendBtn');
    if (state.sending) {
      btn.classList.remove('disabled');
      btn.classList.add('stop');
      btn.setAttribute('aria-label', '停止生成');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
    } else {
      btn.classList.remove('stop');
      btn.setAttribute('aria-label', '发送');
      var has = $('#inputBox').value.trim().length > 0 || !!state.pendingImage;
      btn.classList.toggle('disabled', !has);
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    }
  }
  function handleSend() {
    if (state.sending) { stopStream(); return; }
    sendMessage();
  }
  function stopStream() {
    if (state.streamAbort) { try { state.streamAbort.abort(); } catch (e) {} }
  }
  function sendMessage() {
    if (state.sending) return;
    var input = $('#inputBox');
    var text = input.value.trim();
    if (!text && !state.pendingImage) return;
    if (!configured()) {
      openApiConfig(function () { sendMessage(); });
      return;
    }
    var now = Date.now();
    var conv = currentConv();
    if (!conv) {
      conv = normConv({ id: String(now), title: '新对话', updated: now, msgs: [] });
      state.chatData.convs.push(conv);
      state.currentId = conv.id;
    }
    var um = normMsg({ role: 'user', text: text, img: state.pendingImage || '', ts: now });
    conv.msgs.push(um);
    if (!conv.title || conv.title === '新对话') {
      var t = text || '图片';
      conv.title = t.length > 18 ? t.slice(0, 18) + '…' : t;
    }
    conv.updated = now;
    input.value = '';
    autoGrowInput();
    state.pendingImage = '';
    hideImgPreview();
    saveLocalChats();
    renderConvList();
    startCompletion(conv);
  }
  function startCompletion(conv) {
    var now = Date.now();
    var am = normMsg({ role: 'assistant', text: '', reason: '', ts: now });
    conv.msgs.push(am);
    conv.updated = now;
    state.sending = true;
    state.streamMsg = am;
    state.streamStart = now;
    state.streamAbort = new AbortController();
    updateComposerState();
    renderChatArea();
    scrollToBottom();
    runStream(conv, am, state.streamAbort);
  }
  function endpointOf(base) {
    var b = String(base || '').trim();
    while (b.endsWith('/')) b = b.slice(0, -1);
    if (b.endsWith('/chat/completions')) return b;
    return b + '/chat/completions';
  }
  async function runStream(conv, am, controller) {
    var started = Date.now();
    try {
      var messages = [];
      for (var i = 0; i < conv.msgs.length; i++) {
        var m = conv.msgs[i];
        if (m === am) continue;
        if (m.role === 'assistant' && (!m.text || !m.text.trim())) continue;
        if (m.role === 'user') {
          if (!m.text && !m.img) continue;
          if (m.img && /^data:image\//.test(m.img)) {
            messages.push({ role: 'user', content: [
              { type: 'text', text: m.text || '' },
              { type: 'image_url', image_url: { url: m.img } }
            ] });
          } else {
            messages.push({ role: 'user', content: m.text || '' });
          }
        } else {
          messages.push({ role: 'assistant', content: m.text || '' });
        }
      }
      var body = {
        model: (state.api.model || 'abyssseek-chat').trim() || 'abyssseek-chat',
        messages: messages,
        stream: true
      };
      var headers = { 'Content-Type': 'application/json', 'Accept': 'text/event-stream, application/json' };
      if (state.api.key && state.api.key.trim()) headers['Authorization'] = 'Bearer ' + state.api.key.trim();
      var res;
      try {
        res = await fetch(endpointOf(state.api.base), {
          method: 'POST', headers: headers, body: JSON.stringify(body), signal: controller.signal
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        throw new Error('连接模型服务失败：' + (e && e.message ? e.message : '网络错误（请确认接口允许跨域访问）'));
      }
      if (!res.ok) {
        var errText = '';
        try { errText = await res.text(); } catch (ignored) {}
        var msg = 'HTTP ' + res.status;
        try { var ej = JSON.parse(errText); msg = (ej.error && (ej.error.message || ej.error)) || ej.message || msg; } catch (ignored2) {}
        throw new Error('模型服务返回错误 ' + msg);
      }
      var ctype = (res.headers.get('content-type') || '').toLowerCase();
      function applyDelta(content, reason) {
        if (content) am.text += content;
        if (reason) am.reason += reason;
        scheduleStreamRender();
      }
      if (ctype.indexOf('text/event-stream') >= 0 && res.body && res.body.getReader) {
        var reader = res.body.getReader();
        var decoder = new TextDecoder('utf-8');
        var buf = '';
        var done = false;
        while (!done) {
          var chunk = await reader.read();
          if (chunk.done) break;
          buf += decoder.decode(chunk.value, { stream: true });
          var nl;
          while ((nl = buf.indexOf('\n')) >= 0) {
            var line = buf.slice(0, nl).replace(/\r$/, '');
            buf = buf.slice(nl + 1);
            if (!line.startsWith('data:')) continue;
            var data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;
            var j;
            try { j = JSON.parse(data); } catch (ignored3) { continue; }
            if (j.error) throw new Error((j.error && (j.error.message || j.error)) || '模型服务返回错误');
            var ch = j.choices && j.choices[0];
            if (!ch) continue;
            var d = ch.delta || ch.message || {};
            var c = d.content;
            if (Array.isArray(c)) c = c.map(function (x) { return x && (x.text || x.content) || ''; }).join('');
            applyDelta(c || '', d.reasoning_content || d.reasoning || '');
          }
        }
        if (buf.startsWith('data:')) {
          var last = buf.slice(5).trim();
          if (last && last !== '[DONE]') {
            try {
              var lj = JSON.parse(last);
              var lch = lj.choices && lj.choices[0];
              var ld = lch && (lch.delta || lch.message);
              if (ld) applyDelta(ld.content || '', ld.reasoning_content || ld.reasoning || '');
            } catch (ignored4) {}
          }
        }
      } else {
        var txt = await res.text();
        var full;
        try { full = JSON.parse(txt); } catch (e) { throw new Error('解析模型响应失败'); }
        if (full.error) throw new Error((full.error && (full.error.message || full.error)) || '模型服务返回错误');
        var msgObj = full.choices && full.choices[0] && (full.choices[0].message || full.choices[0].delta);
        if (!msgObj) throw new Error('模型服务返回了空结果');
        am.text = typeof msgObj.content === 'string' ? msgObj.content : '';
        am.reason = msgObj.reasoning_content || msgObj.reasoning || '';
        if (!am.text && !am.reason) throw new Error('模型服务返回了空结果');
      }
      am.thinkSec = am.reason ? Math.max(1, Math.round((Date.now() - started) / 1000)) : 0;
      am.stopped = false;
      finishStream(conv, am);
    } catch (e) {
      if (e && e.name === 'AbortError') {
        am.stopped = true;
        if (am.reason) am.thinkSec = Math.max(1, Math.round((Date.now() - started) / 1000));
        finishStream(conv, am);
        return;
      }
      am.error = true;
      if (!am.text) am.text = (e && e.message) ? e.message : '请求失败';
      else am.text += '\n\n[输出中断：' + ((e && e.message) || '网络错误') + ']';
      am.thinkSec = am.reason ? Math.max(1, Math.round((Date.now() - started) / 1000)) : 0;
      finishStream(conv, am);
    }
  }
  function finishStream(conv, am) {
    if (state.streamMsg === am) {
      state.sending = false;
      state.streamAbort = null;
      state.streamMsg = null;
      state.streamRenderTimer && clearTimeout(state.streamRenderTimer);
      state.streamRenderTimer = 0;
    }
    conv.updated = Date.now();
    saveLocalChats();
    updateComposerState();
    renderChatArea();
    scrollToBottom();
    scheduleSync(400);
  }
  function regenerateMessage(idx) {
    if (state.sending) { toast('请等待当前回复完成'); return; }
    var conv = currentConv();
    if (!conv) return;
    if (idx !== conv.msgs.length - 1) return;
    var last = conv.msgs[conv.msgs.length - 1];
    if (!last || last.role !== 'assistant') return;
    conv.msgs.pop();
    saveLocalChats();
    startCompletion(conv);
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
      if (!file || !/^image\//.test(file.type)) { reject(new Error('请选择图片文件')); return; }
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('读取图片失败')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('图片加载失败')); };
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
   *  模型服务配置
   * ================================================================ */
  function openApiConfig(onSaved) {
    var cfg = state.api || { base: '', key: '', model: 'abyssseek-chat' };
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="关闭">×</button>' +
        '<div class="modal-title">模型服务配置</div>' +
        '<div class="modal-body">' +
          '<div class="config-field"><span class="field-label">API 地址</span>' +
            '<input id="cfgBase" class="field" type="url" placeholder="API 地址，例如 https://api.example.com/v1" value="' + esc(cfg.base) + '"></div>' +
          '<div class="config-field"><span class="field-label">API Key</span>' +
            '<input id="cfgKey" class="field" type="password" placeholder="API Key（可留空）" value="' + esc(cfg.key) + '"></div>' +
          '<div class="config-field"><span class="field-label">模型名称</span>' +
            '<input id="cfgModel" class="field" type="text" placeholder="abyssseek-chat" value="' + esc(cfg.model || 'abyssseek-chat') + '"></div>' +
          '<div class="config-hint">兼容 OpenAI 接口格式，AbyssSeek / vLLM / Ollama 均可接入。网页版直接由浏览器请求该接口，API Key 只保存在本机浏览器中。</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="plain" data-act="cancel">取消</button>' +
          '<button type="button" data-act="save">保存</button>' +
        '</div>' +
      '</div>'
    );
    $('[data-act="cancel"]').addEventListener('click', closeModal);
    $('[data-act="save"]').addEventListener('click', function () {
      var b = $('#cfgBase').value.trim();
      while (b.endsWith('/')) b = b.slice(0, -1);
      var k = $('#cfgKey').value.trim();
      var m = $('#cfgModel').value.trim();
      if (m.length === 0) m = 'abyssseek-chat';
      saveApi({ base: b, key: k, model: m });
      closeModal();
      toast('模型服务已保存');
      if (onSaved) onSaved();
    });
  }

  /* ================================================================
   *  设置与账户弹窗
   * ================================================================ */
  function openSettings() {
    if (!state.account) return;
    var nick = state.account.nickname || nicknameFromEmail(state.account.email);
    var initial = (nick.trim().charAt(0) || 'A').toUpperCase();
    var theme = localStorage.getItem(LS.theme) || 'system';
    var font = localStorage.getItem(LS.font) || '15';
    var apiBase = state.api && state.api.base ? state.api.base : '';
    var apiHost = '';
    try { apiHost = apiBase ? new URL(apiBase).host : ''; } catch (e) { apiHost = apiBase; }
    var html =
      '<div class="modal-card settings-card rel">' +
        '<div class="settings-header">' +
          '<span style="width:38px"></span>' +
          '<div class="settings-title">设置</div>' +
          '<button type="button" class="icon-btn" data-close-modal aria-label="关闭">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="settings-scroll">' +
          '<div class="settings-profile">' +
            '<div class="avatar">' + esc(initial) + '</div>' +
            '<div class="user-meta"><div class="user-name">' + esc(nick) + '</div><div class="user-email">' + esc(state.account.email) + '</div></div>' +
          '</div>' +
          '<div class="settings-section">账户</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="account">' + ICON.person + '<span class="slabel">账号管理</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="sync">' + ICON.sync + '<span class="slabel">云端同步</span><span class="sval">已开启</span></button>' +
          '</div>' +
          '<div class="settings-section">应用</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="theme">' + ICON.contrast + '<span class="slabel">外观</span><span class="sval">' + themeLabel(theme) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="font">' + ICON.text + '<span class="slabel">字体大小</span><span class="sval">' + fontLabel(font) + '</span>' + ICON.chev + '</button>' +
            '<button type="button" class="srow" data-set="api">' + ICON.key + '<span class="slabel">模型服务</span><span class="sval">' + esc(apiBase ? (apiHost || '已配置') : '未配置') + '</span>' + ICON.chev + '</button>' +
          '</div>' +
          '<div class="settings-section">关于</div>' +
          '<div class="settings-group">' +
            '<button type="button" class="srow" data-set="about">' + ICON.info + '<span class="slabel">关于 AbyssSeek</span><span class="sval">' + APP_VERSION + ' 网页版</span>' + ICON.chev + '</button>' +
            '<a class="srow" href="terms.html" target="_blank" rel="noopener">' + ICON.file + '<span class="slabel">服务协议</span>' + ICON.chev + '</a>' +
            '<a class="srow" href="privacy.html" target="_blank" rel="noopener">' + ICON.file + '<span class="slabel">隐私政策</span>' + ICON.chev + '</a>' +
            '<a class="srow" href="help.html" target="_blank" rel="noopener">' + ICON.help + '<span class="slabel">帮助与反馈</span>' + ICON.chev + '</a>' +
          '</div>' +
          '<div class="settings-group" style="margin-top:18px">' +
            '<button type="button" class="srow danger" data-set="logout">' + ICON.logout + '<span class="slabel">退出登录</span></button>' +
          '</div>' +
          '<div style="text-align:center;color:var(--faint);font-size:11.5px;line-height:1.85;padding:22px 0 8px">' +
            '模型名称：' + esc((state.api && state.api.model) || 'abyssseek-chat') + '<br>AbyssSeek · 渊索团队<br>内容由 AI 生成，请仔细甄别<br>© 2026 AbyssSeek' +
          '</div>' +
        '</div>' +
      '</div>';
    var root = openModal(html, { dismissible: true });
    $$('[data-set]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var which = b.dataset.set;
        if (which === 'account') { closeModal(); openAccountDialog(); }
        else if (which === 'sync') syncNow();
        else if (which === 'theme') openThemeDialog();
        else if (which === 'font') openFontDialog();
        else if (which === 'api') { closeModal(); openApiConfig(); }
        else if (which === 'about') { closeModal(); openAboutDialog(); }
        else if (which === 'logout') { closeModal(); logoutFlow(); }
      });
    });
  }
  async function syncNow() {
    closeModal();
    toast('正在同步云端对话…');
    try {
      await pullCloudChats();
      await syncCloudChats();
      toast('云端对话已同步');
    } catch (e) { toast('同步失败：' + (e.message || '网络错误')); }
  }
  function openThemeDialog() {
    var cur = localStorage.getItem(LS.theme) || 'system';
    closeModal();
    choiceDialog({
      title: '外观', icon: 'contrast',
      options: [{ label: '系统', value: 'system' }, { label: '浅色', value: 'light' }, { label: '深色', value: 'dark' }],
      current: cur,
      onConfirm: function (val) {
        localStorage.setItem(LS.theme, val);
        applyTheme(val);
        toast('外观已切换为「' + themeLabel(val) + '」');
        openSettings();
      }
    });
  }
  function openFontDialog() {
    var cur = localStorage.getItem(LS.font) || '15';
    closeModal();
    choiceDialog({
      title: '字体大小', icon: 'text',
      options: [{ label: '小', value: '13.5' }, { label: '标准', value: '15' }, { label: '大', value: '17' }, { label: '特大', value: '19' }],
      current: cur,
      onConfirm: function (val) {
        localStorage.setItem(LS.font, val);
        applyFont(val);
        if (!state.sending) renderChatArea();
        toast('字体大小已设置为「' + fontLabel(val) + '」');
        openSettings();
      }
    });
  }
  function openAccountDialog() {
    if (!state.account) return;
    var s = state.account;
    var st = s.status || 'active';
    var statusHtml = st === 'pending_delete'
      ? '<span class="status-warn">注销申请中</span>'
      : (st === 'cancelled' ? '<span class="status-bad">已注销</span>' : '<span class="status-good">正常</span>');
    var when = s.loginAt ? new Date(s.loginAt).toLocaleString('zh-CN', { hour12: false }) : '—';
    var method = s.method === 'qr' ? '手机 App 扫码登录' : '邮箱 + 密码登录';
    var cancelRow = st === 'pending_delete' && s.cancelAt > 0
      ? '<div class="account-row"><span>注销生效时间</span><span class="status-warn">' + esc(new Date(s.cancelAt).toLocaleString('zh-CN', { hour12: false })) + '</span></div>'
      : '';
    openModal(
      '<div class="modal-card rel">' +
        '<button type="button" class="modal-close-x" data-close-modal aria-label="关闭">×</button>' +
        '<div class="modal-title">账号管理</div>' +
        '<div class="modal-body">' +
          '<div class="account-row"><span>邮箱</span><span>' + esc(s.email) + '</span></div>' +
          '<div class="account-row"><span>昵称</span><span>' + esc(s.nickname || nicknameFromEmail(s.email)) + '</span></div>' +
          '<div class="account-row"><span>账号状态</span>' + statusHtml + '</div>' +
          cancelRow +
          '<div class="account-row"><span>本次登录方式</span><span>' + method + '</span></div>' +
          '<div class="account-row"><span>登录时间</span><span>' + esc(when) + '</span></div>' +
          '<p style="font-size:12px;color:var(--faint);margin-top:14px">网页版与手机 App 共用同一个 AbyssSeek 账号。修改昵称、更换头像、注销账号或取消注销，请在手机 App → 设置 → 账号管理中操作。</p>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" data-close-modal>关闭</button><button type="button" class="danger" data-act="logout">退出登录</button></div>' +
      '</div>'
    );
    $('[data-act="logout"]').addEventListener('click', function () { closeModal(); logoutFlow(); });
  }
  function openAboutDialog() {
    openModal(
      '<div class="modal-card rel">' +
        '<div class="modal-body">' +
          '<div class="about-center">' +
            '<img src="assets/logo.png" alt="AbyssSeek">' +
            '<h3>AbyssSeek 网页版</h3>' +
            '<p>版本 ' + APP_VERSION + ' · 渊索团队</p>' +
            '<p style="margin-top:10px">与手机 App 共用账号、扫码登录授权与云端对话记录。<br>模型对话由您自己配置的 OpenAI 兼容接口提供。</p>' +
            '<p style="margin-top:10px;color:var(--faint)">探索未至之境</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-actions"><button type="button" style="border-left:none" data-close-modal>确定</button></div>' +
      '</div>'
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
    $('#userChip').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSettings(); } });

    $('#convList').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-conv]');
      if (del) { e.stopPropagation(); deleteConv(del.dataset.delConv); return; }
      var item = e.target.closest('[data-conv]');
      if (item) openConv(item.dataset.conv);
    });

    $('#thinkChip').addEventListener('click', function () {
      this.classList.toggle('active');
    });
    $('#searchChip').addEventListener('click', function () {
      this.classList.toggle('active');
    });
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
        if (state.sending) return;
        $('#inputBox').value = b.dataset.suggest || '';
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
      if (f.size > 12 * 1024 * 1024) { toast('图片过大，请选择 12MB 以内的图片'); this.value = ''; return; }
      var self = this;
      compressImageFile(f).then(function (dataUrl) {
        state.pendingImage = dataUrl;
        $('#imgPreview img').src = dataUrl;
        $('#imgPreview').classList.remove('hidden');
        updateComposerState();
      }).catch(function (err) {
        toast(err.message || '图片处理失败');
        self.value = '';
      });
    });
    $('#imgRemove').addEventListener('click', hideImgPreview);

    $('#messages').addEventListener('click', function (e) {
      var copyCode = e.target.closest('[data-copy-code]');
      if (copyCode) {
        var pre = copyCode.closest('pre.code');
        var code = pre ? $('code', pre) : null;
        if (code) copyText(code.textContent || '', '代码已复制');
        return;
      }
      var copyMsg = e.target.closest('[data-copy-msg]');
      if (copyMsg) {
        var conv = currentConv();
        var idx = Number(copyMsg.dataset.copyMsg);
        if (conv && conv.msgs[idx]) copyText(conv.msgs[idx].text || '', '已复制');
        return;
      }
      var regen = e.target.closest('[data-regen-msg]');
      if (regen) { regenerateMessage(Number(regen.dataset.regenMsg)); return; }
      var like = e.target.closest('[data-like-msg], [data-dislike-msg]');
      if (like) {
        var all = $$('.act-btn.liked', $('#messages'));
        all.forEach(function (x) { x.classList.remove('liked'); });
        if (like.classList.contains('liked')) like.classList.remove('liked');
        else like.classList.add('liked');
      }
    });
    $('#chatScroll').addEventListener('scroll', function () { /* 保留滚动位置，由用户控制 */ });
  }
  function copyText(text, okMsg) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg || '已复制'); }, fallback);
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast(okMsg || '已复制');
      } catch (e) { toast('复制失败'); }
    }
  }

  function bindGlobalEvents() {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if ((localStorage.getItem(LS.theme) || 'system') === 'system') applyTheme('system');
    });
    window.addEventListener('hashchange', function () {
      var m = location.hash.match(/^#qrlogin\/([a-f0-9]{16,64})\/([a-f0-9]{16,128})$/);
      if (m && !state.account) {
        if (state.view !== 'qr') showView('qr');
        startQrLogin(m[1], m[2]);
      }
    });
    window.addEventListener('beforeunload', function () {
      if (state.qr && state.qr.doc && state.qr.doc.status !== 'approved') {
        // 页面关闭时不阻塞；会话将在 2 分钟后过期
      }
    });
  }

  async function init() {
    await ensureSealedScript();
    await unsealCloudConfig();
    applyTheme(localStorage.getItem(LS.theme) || 'system');
    applyFont(localStorage.getItem(LS.font) || '15');
    bindWelcome();
    bindAppEvents();
    bindGlobalEvents();

    // Keep conversations in step with the phone while the page stays open.
    setInterval(function () {
      if (state.account && !state.sending && document.visibilityState !== 'hidden') pullCloudChats();
    }, 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.account && !state.sending && cloudReady()) pullCloudChats();
    });

    if (!cloudReady()) {
      showView('welcome');
      setTimeout(showCloudSetup, 220);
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