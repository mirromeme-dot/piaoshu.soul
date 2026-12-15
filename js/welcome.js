/* =====================================================================
   welcome.js — 首次访问引导层
   解决的问题：
     复古桌面是记忆点，但对第一次来的访客是一道谜题 —— 他不知道
     「能买什么 / 怎么合作 / 点哪里最快」。这个弹窗只做一件事：
     用三句话把访客分流到三条商业捷径，然后让他自己决定要不要留下。

   契约：
     数据   window.PIAOSHU_DATA.biz.paths（与 Me.exe 三条捷径同一份）
     入口   WELCOME.init()    决定是否展示
            WELCOME.open()    强制展示（Help.chm 里的「重看引导」会用到）
            WELCOME.close()   关闭并记录已看

   为什么不用 WM 窗口：
     引导层不是「一个可拖动的应用」，进任务栏反而添乱。用独立遮罩 +
     对话框，z-index 高于所有窗口，且不参与窗口层叠。
     （窗口层 z-index 上限 480，见 js/windows.js，这里取 900。）

   什么时候不展示（重要，否则会变成骚扰）：
     1. 已经看过（localStorage: piaoshu-welcome-seen）
     2. 带深链进来（#pricing/xxx、#work/xxx…）—— 访客已有明确目的地
     3. prefers-reduced-motion 不是理由，但「跳过」必须够快：
        点遮罩、按 Esc、点关闭都能关，不强迫走完流程。
   ===================================================================== */
(function (global) {
  'use strict';

  var U = global.U;
  var T = function (k, v) { return global.I18N ? I18N.t(k, v) : k; };

  var SEEN_KEY = 'piaoshu-welcome-seen';

  var state = {
    el: null,
    scrim: null,
    pathsBox: null,
    shown: false,
    lastFocus: null
  };

  function lang() { return U.lang(); }
  function pick(f) { return U.pick(f, lang()); }

  function bizData() {
    return (global.PIAOSHU_DATA && global.PIAOSHU_DATA.biz) || null;
  }

  function seen() {
    try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; }
  }

  function markSeen() {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
  }

  /* ------------------------------------------------------------------
     渲染三条路径
     与 Me.exe 的 .biz-path 视觉同源，但这里是「对话框内的一行」，
     信息密度更高：图标 + 标题 + 一行直白说明。
     ------------------------------------------------------------------ */
  function renderPaths() {
    var box = state.pathsBox;
    var d = bizData();
    if (!box || !d || !d.paths) return;

    box.innerHTML = '';

    d.paths.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'welcome-path';
      btn.setAttribute('data-path', p.id);
      btn.setAttribute('data-kind', p.kind);
      btn.setAttribute('data-target', p.target || '');

      btn.innerHTML =
        '<span class="welcome-path__icon">' + U.icon(p.icon || 'star') + '</span>' +
        '<span class="welcome-path__text">' +
          (p.file ? '<span class="welcome-path__file"></span>' : '') +
          '<strong class="welcome-path__title"></strong>' +
          '<span class="welcome-path__blurb"></span>' +
        '</span>' +
        '<span class="welcome-path__arrow" aria-hidden="true">→</span>';

      if (p.file) btn.querySelector('.welcome-path__file').textContent = p.file;
      btn.querySelector('.welcome-path__title').textContent = pick(p.title);
      // blurb 是「买什么 / 多久 / 多少钱」的直白版；缺了就退回 desc
      btn.querySelector('.welcome-path__blurb').textContent = pick(p.blurb || p.desc);

      box.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------
     开关
     ------------------------------------------------------------------ */
  function open() {
    if (!state.el) return;

    state.lastFocus = document.activeElement;
    state.el.hidden = false;
    // 下一帧加 is-open，让 CSS 过渡真的跑起来（hidden 元素上过渡不生效）
    global.requestAnimationFrame(function () {
      state.el.classList.add('is-open');
    });
    state.shown = true;
    document.body.classList.add('is-welcome-open');

    // 焦点落到第一个路径按钮，键盘用户可以直接 Enter
    var first = state.el.querySelector('.welcome-path');
    if (first) {
      setTimeout(function () { first.focus(); }, 60);
    }
  }

  function close(silent) {
    if (!state.el) return;

    state.el.classList.remove('is-open');
    document.body.classList.remove('is-welcome-open');
    state.shown = false;

    // 等过渡结束再 hidden，避免关闭瞬间闪一下
    setTimeout(function () {
      if (!state.shown && state.el) state.el.hidden = true;
    }, 220);

    markSeen();

    // 焦点还给打开它的人，别让键盘用户掉到 body 上
    if (!silent && state.lastFocus && state.lastFocus.focus) {
      try { state.lastFocus.focus(); } catch (e) {}
    }
  }

  /* ------------------------------------------------------------------
     路径点击：与 js/biz.js 的 init 保持同一套 kind 语义
     ------------------------------------------------------------------ */
  function onPathClick(e) {
    var btn = e.target.closest('.welcome-path');
    if (!btn) return;

    var kind = btn.getAttribute('data-kind');
    var target = btn.getAttribute('data-target');

    close(true);   // 先关引导，避免遮罩挡住即将打开的窗口

    setTimeout(function () {
      if (kind === 'plan' && target && global.BIZ) {
        global.BIZ.openPlan(target);
      } else if (kind === 'internal' && target && global.WM) {
        global.WM.open(target);
      } else if (kind === 'external' && target) {
        global.open(target, '_blank', 'noopener');
      }
    }, 180);
  }

  /* ------------------------------------------------------------------
     启动
     ------------------------------------------------------------------ */
  function shouldShow() {
    if (seen()) return false;

    // 深链 = 访客已经知道自己要什么，别再拦一层
    var hash = (location.hash || '').replace(/^#\/?/, '');
    if (hash) return false;

    return true;
  }

  function init() {
    state.el = document.getElementById('welcome');
    if (!state.el) return;

    state.scrim = state.el.querySelector('.welcome__scrim');
    state.pathsBox = document.getElementById('welcome-paths');

    renderPaths();

    // Telegram 链接跟随数据源，不写死在 HTML 里
    var d = bizData();
    var tg = document.getElementById('welcome-tg');
    if (tg && d && d.contact && d.contact.telegramUrl) tg.href = d.contact.telegramUrl;

    // 所有 data-welcome="dismiss"（遮罩 / 关闭按钮 / 先自己逛逛）统一关闭
    state.el.addEventListener('click', function (e) {
      if (e.target.closest('[data-welcome="dismiss"]')) {
        close();
        return;
      }
      onPathClick(e);
    });

    // Esc 关闭；Tab 焦点锁在对话框内
    document.addEventListener('keydown', function (e) {
      if (!state.shown) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }

      if (e.key !== 'Tab') return;
      var focusables = state.el.querySelectorAll(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;

      var first = focusables[0];
      var last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // 切语言重绘（弹窗开着的时候切语言不能变成空白）
    document.addEventListener('langchange', function () {
      if (state.el && !state.el.hidden) renderPaths();
    });

    // 延迟一点再弹：让开机动画先跑完，不然两层动画叠在一起很吵
    if (shouldShow()) {
      var delay = 900;
      var reduce = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) delay = 300;
      setTimeout(function () { open(); }, delay);
    }
  }

  global.WELCOME = {
    init: init,
    open: open,
    close: close
  };
})(window);
