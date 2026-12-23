(function () {
  'use strict';

  var root = document.documentElement;
  var sky = null;

  var I18N = {
    zh: {
      brandAria: 'AbyssSeek 首页',
      mainNav: '主导航',
      navDownload: '获取 APP',
      toggleTheme: '切换明暗主题',
      switchLang: '语言',
      notice: 'AbyssSeek 1.3.5 现已发布：修复安卓语音输入无法识别与断连问题，支持离线优先识别、自动重连和系统语音兜底；优化加载圆点动画与成功动效，欢迎体验和反馈',
      heroTitle: '探索未至之境',
      inputLabel: '输入内容',
      heroPh: '问点什么，一起探索',
      chipThink: '深度思考',
      chipSearch: '智能搜索',
      sendAria: '开始对话',
      quickChat: '和 AbyssSeek 对话',
      quickDownload: '下载手机 App',
      quickHelp: '帮助与反馈',
      footerLine1: 'AbyssSeek 渊索团队',
      footerLine2: '网页版与 Android App',
      footerLine3: '当前版本 1.3.5 · Android 6.0+',
      footerProduct: '产品',
      fWeb: 'AbyssSeek 网页版',
      fDownload: 'AbyssSeek 应用下载',
      fHelp: '帮助与反馈',
      footerLegal: '协议与隐私',
      fTerms: '用户协议',
      fPrivacy: '隐私政策',
      fThird: '第三方信息共享清单',
      fPersonal: '个人信息收集清单',
      fPermissions: '应用权限',
      footerAbout: '关于',
      fContact: '联系团队',
      fGithub: 'GitHub 仓库',
      fRelease: '当前版本 1.3.5',
      copyright: '© 2026 AbyssSeek 渊索团队 版权所有',
      footerMeta: 'Android 6.0+ · 网页版 · 26 种语言'
    },
    en: {
      brandAria: 'AbyssSeek home',
      mainNav: 'Main navigation',
      navDownload: 'Get App',
      toggleTheme: 'Toggle color theme',
      switchLang: 'Language',
      notice: 'AbyssSeek 1.3.5 is out: Android voice input now prefers on-device recognition with automatic reconnect and system fallback, and the loading ring and success animations have been refined. Try it and share your feedback',
      heroTitle: 'Into the Unknown',
      inputLabel: 'Message',
      heroPh: 'Ask anything, explore together',
      chipThink: 'DeepThink',
      chipSearch: 'Web Search',
      sendAria: 'Start chatting',
      quickChat: 'Chat with AbyssSeek',
      quickDownload: 'Download Mobile App',
      quickHelp: 'Help & Feedback',
      footerLine1: 'AbyssSeek Team',
      footerLine2: 'Web and Android App',
      footerLine3: 'Version 1.3.5 · Android 6.0+',
      footerProduct: 'Product',
      fWeb: 'AbyssSeek Web App',
      fDownload: 'Download for Android',
      fHelp: 'Help & Feedback',
      footerLegal: 'Legal & Privacy',
      fTerms: 'Terms of Use',
      fPrivacy: 'Privacy Policy',
      fThird: 'Third-Party Sharing List',
      fPersonal: 'Personal Information List',
      fPermissions: 'App Permissions',
      footerAbout: 'About',
      fContact: 'Contact Team',
      fGithub: 'GitHub Repository',
      fRelease: 'Version 1.3.5',
      copyright: '© 2026 AbyssSeek Team. All rights reserved.',
      footerMeta: 'Android 6.0+ · Web · 26 languages'
    }
  };

  var META = {
    zh: {
      title: 'AbyssSeek | 探索未至之境',
      desc: 'AbyssSeek 官网。使用 AbyssSeek 网页版或下载 Android App，账号、对话与设置跨设备同步。'
    },
    en: {
      title: 'AbyssSeek | Into the Unknown',
      desc: 'AbyssSeek official site. Open the web app or download the Android app — your account, chats and settings stay in sync.'
    }
  };

  function currentLang() { return root.lang === 'en' ? 'en' : 'zh'; }

  function applyTheme(theme) {
    var t = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = t;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0c1018' : '#9cc1e7');
    var btn = document.getElementById('themeToggle');
    if (btn) btn.setAttribute('aria-label', I18N[currentLang()].toggleTheme);
    if (sky) sky.redraw();
  }

  function applyLang(lang, persist) {
    var l = lang === 'en' ? 'en' : 'zh';
    root.lang = l === 'en' ? 'en' : 'zh-CN';
    var dict = I18N[l];

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (dict[k] !== undefined) el.textContent = dict[k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-ph');
      if (dict[k] !== undefined) el.setAttribute('placeholder', dict[k]);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var k = el.getAttribute('data-i18n-aria');
      if (dict[k] !== undefined) el.setAttribute('aria-label', dict[k]);
    });
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-lang') === l;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var meta = META[l];
    document.title = meta.title;
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', meta.desc);

    applyTheme(root.dataset.theme);

    if (persist) {
      try { localStorage.setItem('abyss_site_lang_v1', l); } catch (e) {}
    }
  }

  /* ---------- Header scroll state ---------- */
  var headerWrap = document.getElementById('siteHeader');
  function updateHeader() {
    if (!headerWrap) return;
    headerWrap.classList.toggle('is-scrolled', (window.scrollY || window.pageYOffset || 0) > 24);
  }
  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();

  /* ---------- Language & theme controls ---------- */
  document.querySelectorAll('.lang-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyLang(btn.getAttribute('data-lang'), true);
    });
  });

  var themeBtn = document.getElementById('themeToggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('abyss_site_theme_v1', next); } catch (e) {}
    });
  }

  /* ---------- Suggest chips ---------- */
  document.querySelectorAll('.ask-chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var on = !chip.classList.contains('is-active');
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  });

  /* ---------- Ask form ---------- */
  var form = document.getElementById('askForm');
  var input = document.getElementById('heroPrompt');

  function autoGrow() {
    if (!input) return;
    input.style.height = 'auto';
    var next = Math.max(80, Math.min(input.scrollHeight || 80, 300));
    input.style.height = next + 'px';
  }

  if (input) {
    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (form && form.requestSubmit) form.requestSubmit();
        else if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    });
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      var value = input ? input.value.trim() : '';
      if (!value) {
        e.preventDefault();
        window.location.href = 'chat/';
        return;
      }
      if (input) input.value = value;
    });
  }

  /* ---------- Animated sky background ---------- */
  function initSky() {
    var canvas = document.getElementById('skyCanvas');
    if (!canvas || !canvas.getContext) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, H = 0, dpr = 1;
    var rafId = 0, lastFrame = 0, startTime = performance.now();
    var puffs = [], lines = [];

    function rand(state) {
      state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
      return state.seed / 4294967296;
    }

    var lightClusters = [
      /* blue depth: soft band near upper-right */
      { x: .75, y: .04, rx: .22, ry: .12, rot: -.05, c: '118,138,202', a: .24, n: 4 },
      { x: .63, y: .06, rx: .12, ry: .10, rot: .15, c: '140,162,214', a: .18, n: 2 },
      /* blue depth: left-hand cloud column */
      { x: .06, y: .50, rx: .22, ry: .27, rot: .2, c: '124,155,213', a: .25, n: 4 },
      { x: .055, y: .66, rx: .20, ry: .17, rot: -.15, c: '150,177,222', a: .26, n: 3 },
      { x: .08, y: .80, rx: .22, ry: .16, rot: .1, c: '176,196,230', a: .25, n: 2 },
      { x: .22, y: .32, rx: .12, ry: .07, rot: .1, c: '150,175,222', a: .14, n: 2 },
      /* luminous cloud bank across the upper-left and top-centre */
      { x: .08, y: .01, rx: .26, ry: .17, rot: .12, c: '255,255,255', a: .96, n: 4 },
      { x: .06, y: .11, rx: .21, ry: .15, rot: .08, c: '255,255,255', a: .80, n: 4 },
      { x: .25, y: .06, rx: .24, ry: .14, rot: -.04, c: '255,255,255', a: .62, n: 4 },
      { x: .38, y: .035, rx: .20, ry: .14, rot: -.08, c: '255,255,255', a: .58, n: 4 },
      { x: .17, y: .17, rx: .24, ry: .14, rot: .1, c: '255,255,255', a: .70, n: 4 },
      { x: .25, y: .23, rx: .18, ry: .11, rot: -.08, c: '255,255,255', a: .52, n: 3 },
      { x: .38, y: .17, rx: .22, ry: .12, rot: -.1, c: '255,255,255', a: .60, n: 4 },
      { x: .86, y: .19, rx: .15, ry: .13, rot: .06, c: '255,255,255', a: .55, n: 3 },
      { x: .98, y: .02, rx: .13, ry: .15, rot: -.1, c: '255,255,255', a: .55, n: 3 },
      { x: .99, y: .36, rx: .10, ry: .18, rot: .1, c: '255,255,255', a: .45, n: 3 },
      /* wide bright haze through the middle and right */
      { x: .52, y: .38, rx: .34, ry: .17, rot: .04, c: '255,255,255', a: .38, n: 5 },
      { x: .78, y: .44, rx: .26, ry: .20, rot: -.06, c: '255,255,255', a: .44, n: 5 },
      { x: .55, y: .58, rx: .34, ry: .19, rot: .06, c: '255,255,255', a: .32, n: 4 },
      { x: .82, y: .64, rx: .26, ry: .13, rot: -.08, c: '255,255,255', a: .25, n: 3 },
      /* milky fade toward the footer */
      { x: .50, y: .94, rx: .55, ry: .20, rot: 0, c: '255,255,255', a: .38, n: 4 },
      { x: .52, y: .99, rx: .60, ry: .14, rot: 0, c: '216,224,238', a: .10, n: 2 }
    ];

    var darkClusters = [
      { x: .75, y: .04, rx: .26, ry: .16, rot: -.12, c: '45,78,140', a: .55, n: 4 },
      { x: .62, y: .13, rx: .18, ry: .11, rot: .25, c: '48,82,148', a: .42, n: 3 },
      { x: .04, y: .45, rx: .25, ry: .33, rot: .28, c: '36,64,120', a: .58, n: 5 },
      { x: .11, y: .58, rx: .21, ry: .19, rot: -.2, c: '47,78,136', a: .42, n: 4 },
      { x: .96, y: .36, rx: .20, ry: .20, rot: .3, c: '45,74,125', a: .32, n: 3 },
      { x: .13, y: .01, rx: .26, ry: .16, rot: .15, c: '160,190,255', a: .08, n: 3 },
      { x: .50, y: .28, rx: .32, ry: .17, rot: .05, c: '142,170,255', a: .07, n: 4 },
      { x: .50, y: .96, rx: .62, ry: .25, rot: 0, c: '150,170,220', a: .10, n: 4 },
      { x: .96, y: .86, rx: .28, ry: .18, rot: -.15, c: '130,150,200', a: .07, n: 3 }
    ];

    function build() {
      var state = { seed: 20261223 };
      var rnd = function () { return rand(state); };
      var dark = root.dataset.theme === 'dark';
      var defs = dark ? darkClusters : lightClusters;
      puffs = [];
      defs.forEach(function (d) {
        for (var i = 0; i < d.n; i++) {
          var ang = rnd() * Math.PI * 2;
          var dist = rnd() * 0.52;
          puffs.push({
            x: d.x + Math.cos(ang) * dist * d.rx * 0.75,
            y: d.y + Math.sin(ang) * dist * d.ry * 0.55,
            rx: d.rx * (0.62 + rnd() * 0.58),
            ry: d.ry * (0.58 + rnd() * 0.62),
            rot: d.rot + (rnd() - 0.5) * 0.6,
            c: d.c,
            a: d.a * (0.46 + rnd() * 0.42),
            drift: 0.018 + rnd() * 0.022,
            phase: rnd() * Math.PI * 2,
            ax: 0.006 + rnd() * 0.012,
            ay: 0.004 + rnd() * 0.008
          });
        }
      });
      lines = [];
      for (var j = 0; j < 26; j++) {
        lines.push({
          x: rnd() * 1.2 - 0.1,
          y: rnd() * 0.86 + 0.02,
          len: 0.12 + rnd() * 0.26,
          amp: 0.008 + rnd() * 0.024,
          phase: rnd() * Math.PI * 2,
          speed: 0.012 + rnd() * 0.028,
          bulge: (rnd() - 0.5) * 0.035,
          a: 0.05 + rnd() * 0.09
        });
      }
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, W < 800 ? 1 : 1.2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(t) {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);

      for (var i = 0; i < puffs.length; i++) {
        var p = puffs[i];
        var px = (p.x + Math.sin(t * p.drift + p.phase) * p.ax) * W;
        var py = (p.y + Math.cos(t * p.drift * 0.8 + p.phase) * p.ay) * H;
        var rx = p.rx * W;
        var ry = p.ry * H;
        if (rx <= 0 || ry <= 0) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);
        ctx.scale(1, ry / rx);
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, 'rgba(' + p.c + ',' + p.a.toFixed(3) + ')');
        g.addColorStop(0.34, 'rgba(' + p.c + ',' + (p.a * 0.72).toFixed(3) + ')');
        g.addColorStop(0.68, 'rgba(' + p.c + ',' + (p.a * 0.26).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + p.c + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      var dark = root.dataset.theme === 'dark';
      var base = dark ? '190,210,255' : '255,255,255';
      ctx.save();
      ctx.lineWidth = 1;
      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k];
        var shift = (t * ln.speed) % 1.35;
        var x0 = ((ln.x + shift) % 1.35) - 0.15;
        if (x0 > 1.05) continue;
        var X0 = x0 * W;
        var X1 = (x0 + ln.len) * W;
        var Y = ln.y * H;
        var ctrlX = (x0 + ln.len * 0.5) * W;
        var ctrlY = Y + ln.bulge * H + Math.sin(t * ln.speed * 4 + ln.phase) * ln.amp * H;
        var lineAlpha = ln.a * (dark ? 0.45 : 0.85);
        var lg = ctx.createLinearGradient(X0, Y, X1, Y);
        lg.addColorStop(0, 'rgba(' + base + ',0)');
        lg.addColorStop(0.25, 'rgba(' + base + ',' + lineAlpha.toFixed(3) + ')');
        lg.addColorStop(0.75, 'rgba(' + base + ',' + lineAlpha.toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(' + base + ',0)');
        ctx.strokeStyle = lg;
        ctx.beginPath();
        ctx.moveTo(X0, Y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, X1, Y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function tick(now) {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (now - lastFrame < (W < 800 ? 96 : 64)) return;
      lastFrame = now;
      drawFrame((now - startTime) / 1000);
    }

    function redraw() {
      resize();
      build();
      drawFrame(0);
    }

    resize();
    build();
    drawFrame(0);

    window.addEventListener('resize', function () {
      resize();
      drawFrame((performance.now() - startTime) / 1000);
    }, { passive: true });

    if (!reduce && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    }

    return { redraw: redraw };
  }

  sky = initSky();
  applyTheme(root.dataset.theme);
  applyLang(currentLang(), false);
})();