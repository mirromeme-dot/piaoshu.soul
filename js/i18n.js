/* ==========================================================================
   i18n.js — piaoshu.soul 本地字典双语层（零依赖，不引第三方 CDN/运行时脚本）
   --------------------------------------------------------------------------
   职责：
     - t(key, vars, fallback)：从当前语言字典取值，支持 {var} 插值；
       取值链 当前语言 → 英文 → HTML 原文兜底 → key（仅动态 key、保留 console.warn）。
     - 语言判定优先级（2号裁定）：localStorage → ?lang= → en（不读 navigator.language；非法值回 en）
     - apply()：把 [data-i18n] 写到 textContent 或 data-i18n-attr 指定属性；
       同步 <html lang>/data-lang、hreflang、og:locale、JSON-LD description、canonical。
     - 字典 fetch 失败：回退英文 HTML 原文、不显示原始 key、不白屏、lang 保持 en。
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
  var dictFailed = false;        // 两份字典是否加载失败（低优先项①）
  var missing = [];
  var HTML_ORIGINALS = [];       // [{node, attr, value}]：初始化时缓存每个 [data-i18n] 的英文原文

  function interpolate(str, vars) {
    if (!vars) return str;
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
    });
  }

  /** 缓存某节点的英文原文（首次）。 */
  function cacheOriginal(node, attr) {
    for (var i = 0; i < HTML_ORIGINALS.length; i++) {
      if (HTML_ORIGINALS[i].node === node) return HTML_ORIGINALS[i].value;
    }
    var value = attr ? node.getAttribute(attr) : node.textContent;
    HTML_ORIGINALS.push({ node: node, attr: attr, value: value });
    return value;
  }

  function originalFor(node, attr) {
    for (var i = 0; i < HTML_ORIGINALS.length; i++) {
      if (HTML_ORIGINALS[i].node === node) return HTML_ORIGINALS[i].value;
    }
    return cacheOriginal(node, attr);
  }

  /** 取值链：当前语言 → 英文 → HTML 原文兜底(node) → 调用点 fallback → key（仅动态 key）。
   *  字典失败时静态节点用缓存英文原文、动态节点用 fallback；不把 key 写进可见文本。 */
  function lookup(key, vars, fallback, node, attr) {
    var val = DICT[current] && DICT[current][key];
    if (val === undefined || val === null) val = DICT.en && DICT.en[key];
    if (val === undefined || val === null) {
      // 静态节点：用 HTML 原文兜底（字典失败或漏 key 均适用）
      if (node) {
        var orig = originalFor(node, attr);
        if (orig !== undefined && orig !== null && String(orig).trim() !== '') {
          return interpolate(orig, vars);
        }
      }
    }
    if (val === undefined || val === null) {
      val = (fallback !== undefined && fallback !== null) ? fallback : null;
    }
    if (val === undefined || val === null) {
      // 最后才回落 key，仅动态 key（无 node），并保留漏翻告警。
      if (loaded && !node && missing.indexOf(key) < 0) {
        missing.push(key);
        if (global.console && console.warn) {
          console.warn('[i18n] missing key (no fallback): ' + key + ', falling back to key');
        }
      }
      val = key;
    }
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

    // 主人锁定默认英文：无显式偏好时一律 en，不读 navigator.language。
    return 'en';
  }

  /** 字典失败时的语言归一：一律 en，避免 ?lang=zh 却显示英文导致 lang 错配。 */
  function effectiveLang(requested) {
    return dictFailed ? 'en' : (requested === 'zh' ? 'zh' : 'en');
  }

  function setMeta(lang) {
    var doc = document;
    doc.documentElement.setAttribute('lang', lang);
    doc.documentElement.setAttribute('data-lang', lang);

    var ogLocale = doc.querySelector('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute('content', lang === 'zh' ? 'zh_CN' : 'en_US');

    var ld = doc.querySelector('script[type="application/ld+json"]');
    if (ld) {
      try {
        var obj = JSON.parse(ld.textContent);
        var origLd = cacheOriginal(ld, '__text__');
        var descKey = 'meta.jsonldDescription';
        var desc = DICT[lang] && DICT[lang][descKey];
        if (desc === undefined || desc === null) desc = DICT.en && DICT.en[descKey];
        if (desc === undefined || desc === null) {
          // 字典失败：从 HTML 原始 JSON-LD 取 description，不写 key
          try { desc = JSON.parse(origLd).description; } catch (e) { desc = ''; }
        }
        obj.description = desc;
        obj.inLanguage = lang;
        ld.textContent = JSON.stringify(obj, null, 2);
      } catch (e) {}
    }
    // canonical 始终指向默认英文；hreflang 两套入口在 HTML 静态给出。
  }

  function applyNodes() {
    var nodes = document.querySelectorAll('[data-i18n]');
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute('data-i18n');
      if (!key) return;
      var attr = node.getAttribute('data-i18n-attr');
      var val = lookup(key, undefined, undefined, node, attr);
      if (val === undefined || val === null || val === '') return; // 不写空/key，保留原文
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

  function notifyModules(lang) {
    if (P.Status && P.Status.reloadLabels) { try { P.Status.reloadLabels(lang); } catch (e) {} }
    if (P.Payroll && P.Payroll.reloadLabels) { try { P.Payroll.reloadLabels(lang); } catch (e) {} }
    if (P.app && P.app.onLanguageChange) { try { P.app.onLanguageChange(lang); } catch (e) {} }
  }

  function apply(requested, opts) {
    var lang = effectiveLang(requested);
    current = lang;
    if (!opts || !opts.silent) {
      // 字典失败时不把失败的 zh 偏好写入 localStorage（2号①）
      if (!(dictFailed && requested === 'zh')) saveLang(lang);
      syncUrl(lang);
    }
    setMeta(lang);
    applyNodes();
    notifyModules(lang);

    // 切换键状态：两态当前语言都加 is-current（2号②）；aria-pressed 保留 EN=false/ZH=true 语义。
    var btn = document.getElementById('lang-toggle');
    if (btn) {
      btn.setAttribute('aria-pressed', lang === 'zh' ? 'true' : 'false');
      btn.setAttribute('aria-label', lookup('taskbar.langSwitch', undefined, 'Switch language / 切换语言'));
      var label = btn.querySelector('.lang-toggle__label');
      if (label) label.textContent = lang === 'zh' ? '中' : 'EN';
      btn.classList.toggle('is-zh', lang === 'zh');
      btn.classList.add('is-current');
    }

    if (global.dispatchEvent) {
      global.dispatchEvent(new global.CustomEvent('piaoshu:langchange', { detail: { lang: lang } }));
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

  /** 初始化：先缓存 HTML 英文原文，再预加载两份字典；失败则英文兜底、不显 key、不白屏。 */
  function init() {
    // 缓存所有 [data-i18n] 节点的英文原文（在任何 apply 之前）
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (node) {
      cacheOriginal(node, node.getAttribute('data-i18n-attr'));
    });
    var ld = document.querySelector('script[type="application/ld+json"]');
    if (ld) cacheOriginal(ld, '__text__');

    var lang = detectLang();

    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('#lang-toggle') : null;
      if (!btn) return;
      e.preventDefault();
      toggle();
    });

    var enOk = false, zhOk = false;
    Promise.all([
      loadDict('en').then(function (d) {
        if (!d || typeof d !== 'object') throw new Error('bad dict');
        DICT.en = d; enOk = true;
      }, function () { DICT.en = {}; }),
      loadDict('zh').then(function (d) {
        if (!d || typeof d !== 'object') throw new Error('bad dict');
        DICT.zh = d; zhOk = true;
      }, function () { DICT.zh = {}; })
    ]).then(function () {
      loaded = true;
      // 任一字典失败即视为字典不可用：回退英文 HTML 原文、lang 归一为 en。
      dictFailed = !(enOk && zhOk);
      if (dictFailed && global.console && console.warn) {
        console.warn('[i18n] dictionaries unavailable, keeping English HTML fallback');
      }
      apply(lang, { silent: true });
      if (global.console && console.info && missing.length) {
        console.info('[i18n] missing keys: ' + missing.length + ' (see warnings above)');
      }
    });
  }

  var I18n = {
    t: function (key, vars, fallback) { return lookup(key, vars, fallback); },
    get lang() { return current; },
    get loaded() { return loaded; },
    get dictFailed() { return dictFailed; },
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
