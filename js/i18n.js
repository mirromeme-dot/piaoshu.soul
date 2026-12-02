/* ==========================================================================
   i18n.js — piaoshu.soul 本地字典双语层（零依赖，不引第三方 CDN/运行时脚本）
   --------------------------------------------------------------------------
   职责：
     - t(key, vars)：从当前语言字典取值，支持 {var} 插值；
       缺 key 回落英文 → 再回落 key 本身；开发期对缺 key 告警（漏翻检测）。
     - 语言判定优先级（2号裁定）：localStorage → ?lang= → en（不读 navigator.language；非法值回 en）
     - apply()：把 [data-i18n] 写到 textContent 或 data-i18n-attr 指定属性；
       同步 <html lang>/data-lang、hreflang、og:locale、JSON-LD description、canonical。
     - setLang()：切换语言后重渲染各数据模块，并写回 localStorage 与 URL query。

   字典：data/i18n.en.json / data/i18n.zh.json（本地、固定版本、无网络外部依赖）
   ========================================================================== */

(function (global) {
  'use strict';

  var P = global.Piaoshu = global.Piaoshu || {};
  var STORAGE_KEY = 'piaoshu-lang';
  var DICT = { en: {}, zh: {} };
  var current = 'en';
  var loaded = false;
  var missing = [];

  var META_ATTRS = [
    'link[rel="canonical"]'
  ];

  function interpolate(str, vars) {
    if (!vars) return str;
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  /** 取值链：当前语言 → 英文 → key。缺 key 记录一次告警。 */
  function lookup(key, vars) {
    var val = DICT[current] && DICT[current][key];
    if (val === undefined || val === null) {
      // 字典尚未加载完的回退是正常的 FOUC 兜底，不算漏翻；只在字典就绪后记录。
      if (loaded && missing.indexOf(key) < 0) {
        missing.push(key);
        if (global.console && console.warn) {
          console.warn('[i18n] missing key: ' + key + ' (lang=' + current + '), falling back');
        }
      }
      val = (DICT.en && DICT.en[key]);
    }
    if (val === undefined || val === null) val = key;
    return interpolate(val, vars);
  }

  function detectLang() {
    var saved = null;
    try { saved = global.localStorage && global.localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (saved === 'en' || saved === 'zh') return saved;

    var q = null;
    try {
      var m = /(?:^|[?&])lang=(en|zh)(?:&|$)/.exec(global.location.search || '');
      if (m) q = m[1];
    } catch (e) {}
    if (q) return q;

    // 主人锁定默认英文：无显式偏好（localStorage / ?lang=）时一律 en，
    // 不因浏览器 navigator.language=zh-CN 落到中文；显式选择在上方已生效。
    return 'en';
  }

  function setMeta(lang) {
    var doc = document;
    doc.documentElement.setAttribute('lang', lang);
    doc.documentElement.setAttribute('data-lang', lang);

    // title / meta / og —— 由 HTML 的 data-i18n 属性驱动，这里补 og:locale 与 JSON-LD
    var ogLocale = doc.querySelector('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute('content', lang === 'zh' ? 'zh_CN' : 'en_US');

    var ld = doc.querySelector('script[type="application/ld+json"]');
    if (ld) {
      try {
        var obj = JSON.parse(ld.textContent);
        var descKey = 'meta.jsonldDescription';
        obj.description = lookup(descKey);
        obj.inLanguage = lang;
        ld.textContent = JSON.stringify(obj, null, 2);
      } catch (e) {}
    }

    // hreflang：两套入口都在 HTML 里静态给出，这里只更新 alternate 的 rel 存在性校验用
    // canonical 始终指向默认英文（不随语言变），符合派单「canonical 指向默认英文」。
  }

  function applyNodes() {
    var nodes = document.querySelectorAll('[data-i18n]');
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-i18n');
      if (!key) return;
      var attr = node.getAttribute('data-i18n-attr');
      var val = lookup(key);
      if (attr) node.setAttribute(attr, val);
      else node.textContent = val;
    });
  }

  function syncUrl(lang) {
    try {
      var url = new global.URL(global.location.href);
      if (lang === 'en') url.searchParams.delete('lang');
      else url.searchParams.set('lang', lang);
      var next = url.pathname + (url.search || '') + url.hash;
      if (next !== (global.location.pathname + global.location.search + global.location.hash)) {
        global.history.replaceState(null, '', next);
      }
    } catch (e) {}
  }

  function saveLang(lang) {
    try { global.localStorage && global.localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
  }

  /** 通知数据模块按新语言重渲染（各模块自行判断是否有可见文案需要改）。 */
  function notifyModules(lang) {
    if (P.Status && P.Status.reloadLabels) {
      try { P.Status.reloadLabels(lang); } catch (e) {}
    }
    if (P.Payroll && P.Payroll.reloadLabels) {
      try { P.Payroll.reloadLabels(lang); } catch (e) {}
    }
    if (P.app && P.app.onLanguageChange) {
      try { P.app.onLanguageChange(lang); } catch (e) {}
    }
  }

  function apply(lang, opts) {
    current = lang === 'zh' ? 'zh' : 'en';
    if (!opts || !opts.silent) {
      saveLang(current);
      syncUrl(current);
    }
    setMeta(current);
    applyNodes();
    notifyModules(current);

    // 切换键状态
    var btn = document.getElementById('lang-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', current === 'zh' ? 'true' : 'false');
      btn.setAttribute('aria-label', lookup('taskbar.langSwitch'));
      var label = btn.querySelector('.lang-toggle__label');
      if (label) label.textContent = current === 'zh' ? '中' : 'EN';
      btn.classList.toggle('is-zh', current === 'zh');
    }

    if (global.dispatchEvent) {
      global.dispatchEvent(new global.CustomEvent('piaoshu:langchange', { detail: { lang: current } }));
    }
  }

  function setLang(lang) {
    if (lang !== 'en' && lang !== 'zh') return current;
    apply(lang);
    return current;
  }

  function toggle() {
    return setLang(current === 'en' ? 'zh' : 'en');
  }

  function loadDict(lang) {
    return fetch('data/i18n.' + lang + '.json', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
  }

  /** 初始化：预加载两份本地字典，切换即时可用；任一失败仍以英文 HTML 兜底，不白屏。 */
  function init() {
    var lang = detectLang();

    // 绑定切换键（事件委托，元素可能尚未渲染）
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('#lang-toggle') : null;
      if (!btn) return;
      e.preventDefault();
      toggle();
    });

    Promise.all([
      loadDict('en').then(function (d) { DICT.en = d || {}; }, function () { DICT.en = {}; }),
      loadDict('zh').then(function (d) { DICT.zh = d || {}; }, function () { DICT.zh = {}; })
    ]).then(function () {
      loaded = true;
      apply(lang, { silent: true });
      if (global.console && console.info && missing.length) {
        console.info('[i18n] missing keys: ' + missing.length + ' (see warnings above)');
      }
    });
  }

  var I18n = {
    t: function (key, vars) { return lookup(key, vars); },
    get lang() { return current; },
    get loaded() { return loaded; },
    get missing() { return missing.slice(); },
    detectLang: detectLang,
    init: init,
    setLang: setLang,
    toggle: toggle,
    apply: apply,
    reload: function () { apply(current, { silent: true }); }
  };

  P.i18n = I18n;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
