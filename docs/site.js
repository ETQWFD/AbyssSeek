(function () {
  'use strict';
  var root = document.documentElement;
  var I18N = {
    zh: {
      navWeb: '网页版',
      navDownload: '下载 App',
      notice: 'AbyssSeek 1.3.2 已发布 · 支持跨设备同步、设备管理与双重验证',
      heroTitle: '探索未至之境',
      heroSub: 'AbyssSeek 网页版与 Android App，随时接续每一次对话',
      inputLabel: '输入内容',
      heroPh: '问点什么，一起探索…',
      chipChat: '网页版对话',
      chipSync: '云端同步',
      sendAria: '开始对话',
      quickChat: '开始网页版对话',
      quickDownload: '下载手机 App',
      quickHelp: '帮助与反馈',
      dlEyebrow: 'ANDROID APP',
      dlTitle: '下载 AbyssSeek 手机 App',
      dlDesc: '与网页版共用同一账号，对话、头像与设置在手机和电脑之间实时同步。',
      dlBtn: '直接下载 APK',
      dlMeta: '最新版本 1.3.2 · 约 1.7 MB · Android 6.0 及以上 · 已签名',
      dlNote: '直连最新安装包，点击即可下载',
      footerTagline: '探索未至之境',
      footerProduct: '产品',
      footerLegal: '协议与隐私',
      footerAbout: '关于',
      fWeb: '网页版',
      fDownload: '下载 Android App',
      fHelp: '帮助与反馈',
      fTerms: '用户协议',
      fPrivacy: '隐私政策',
      fThird: '第三方信息共享清单',
      fPersonal: '个人信息收集清单',
      fPermissions: '应用权限',
      fContact: '联系团队',
      fGithub: 'GitHub 仓库',
      fVersion: '当前版本 1.3.2',
      copyright: '© 2026 AbyssSeek 渊索团队. 保留所有权利。',
      footerMeta: 'Android 6.0+ · 网页版 · 26 种语言',
      toggleTheme: '切换明暗主题'
    },
    en: {
      navWeb: 'Web App',
      navDownload: 'Get App',
      notice: 'AbyssSeek 1.3.2 is here · Cross-device sync, device management & two-factor authentication',
      heroTitle: 'Into the Unknown',
      heroSub: 'AbyssSeek for Web and Android — pick up every conversation anywhere.',
      inputLabel: 'Message',
      heroPh: 'Ask anything, explore together…',
      chipChat: 'Web Chat',
      chipSync: 'Cloud Sync',
      sendAria: 'Start chatting',
      quickChat: 'Chat on the Web',
      quickDownload: 'Download Mobile App',
      quickHelp: 'Help & Feedback',
      dlEyebrow: 'ANDROID APP',
      dlTitle: 'Download AbyssSeek for Android',
      dlDesc: 'One account across web and mobile — chats, avatars and settings stay in sync.',
      dlBtn: 'Download APK',
      dlMeta: 'Latest 1.3.2 · ~1.7 MB · Android 6.0+ · Signed',
      dlNote: 'Direct link to the latest signed package',
      footerTagline: 'Into the Unknown',
      footerProduct: 'Product',
      footerLegal: 'Legal & Privacy',
      footerAbout: 'About',
      fWeb: 'Web App',
      fDownload: 'Download for Android',
      fHelp: 'Help & Feedback',
      fTerms: 'Terms of Use',
      fPrivacy: 'Privacy Policy',
      fThird: 'Third-Party Sharing',
      fPersonal: 'Personal Information',
      fPermissions: 'App Permissions',
      fContact: 'Contact Us',
      fGithub: 'GitHub Repository',
      fVersion: 'Version 1.3.2',
      copyright: '© 2026 AbyssSeek Team. All rights reserved.',
      footerMeta: 'Android 6.0+ · Web · 26 languages',
      toggleTheme: 'Toggle color theme'
    }
  };
  var META = {
    zh: {
      title: 'AbyssSeek · 探索未至之境',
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
    if (meta) meta.setAttribute('content', t === 'dark' ? '#080c17' : '#eef3ff');
    var btn = document.getElementById('themeToggle');
    if (btn) btn.setAttribute('aria-label', I18N[currentLang()].toggleTheme);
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

  document.querySelectorAll('.lang-btn').forEach(function (btn) {
    btn.addEventListener('click', function () { applyLang(btn.getAttribute('data-lang'), true); });
  });

  var themeBtn = document.getElementById('themeToggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('abyss_site_theme_v1', next); } catch (e) {}
    });
  }

  var form = document.getElementById('askForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      var input = document.getElementById('heroPrompt');
      var value = input ? input.value.trim() : '';
      if (!value) {
        e.preventDefault();
        window.location.href = 'chat/';
        return;
      }
      if (input) input.value = value;
    });
  }

  applyTheme(root.dataset.theme);
  applyLang(currentLang(), false);
})();