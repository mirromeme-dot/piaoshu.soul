/* piaoshu.soul — app.js
 * 初始化：窗口管理器、开始菜单、图标/CA/Barkley 交互、桌面彩蛋。
 */
(function (global) {
  'use strict';

  var Piaoshu = (global.Piaoshu = global.Piaoshu || {});

  /** i18n 桥接：字典未就绪时用英文兜底。 */
  function txt(key, fallback, vars) {
    var i18n = Piaoshu.i18n;
    return (i18n && i18n.t) ? i18n.t(key, vars, fallback) : fallback;
  }

  var App = {
    wm: null,

    init: function () {
      var WM = Piaoshu.WindowManager;
      var desktop = document.getElementById('desktop');

      if (WM) {
        this.wm = new WM({
          desktop: desktop || document.body,
          taskbarHost: document.getElementById('taskbar-items')
        });
        this.wm.register();
        this.wm.bindResize();
        Piaoshu.wm = this.wm;
      }

      if (Piaoshu.StartMenu) {
        Piaoshu.StartMenu.init(this.wm);
      }

      this.applyMobileStartView();

      // Payroll.xls 由数据驱动渲染（data/payroll.json）
      if (Piaoshu.Payroll && Piaoshu.Payroll.init) {
        Piaoshu.Payroll.init();
      }

      // Status.exe 由数据驱动渲染（data/status.json）
      if (Piaoshu.Status && Piaoshu.Status.init) {
        Piaoshu.Status.init();
      }

      this.bindDataWindowTriggers();
      this.bindHashRoute();
      this.bindCaCopy();
      this.bindKeyboard();
      this.bindBarkley();
      this.bindEasterEgg(desktop || document.body);
    },

    /** 语言切换后同步窗口标题/任务栏按钮文案（标题栏 DOM 由 i18n.applyNodes 已就地更新）。 */
    onLanguageChange: function () {
      if (this.wm && this.wm.refreshTitles) this.wm.refreshTitles();
    },

    /** 通过 data-window 打开窗口（侧边栏图标、Barkley 按钮等） */
    openWindow: function (id) {
      if (!id) return;
      if (Piaoshu.StartMenu && Piaoshu.StartMenu.openWindow) {
        Piaoshu.StartMenu.openWindow(id);
        return;
      }
      var el = document.getElementById(id);
      if (el) el.hidden = false;
    },

    bindDataWindowTriggers: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-window][data-open]');
        if (!trigger) return;
        // 开始菜单项由 taskbar.js 处理，任务栏按钮由 WindowManager 处理，避免重复触发
        if (trigger.closest('#start-menu, #taskbar')) return;
        e.preventDefault();
        self.openWindow(trigger.getAttribute('data-window'));
      });
    },

    /**
     * 窄屏首次进入：窗口是全屏的，若一上来就开着 Piaoshu.exe，
     * 用户既看不到桌面图标网格，也看不到 Barkley。
     * 所以先收起所有窗口，回到"桌面"视图，点图标再进全屏。
     * 只跑一次，不监听 resize——用户手动开的窗口不该被抢走。
     */
    applyMobileStartView: function () {
      var wm = this.wm;
      if (!wm || !wm.isMobile()) return;
      if (global.location.hash) return; // 深链接要保留目标窗口

      wm.windows.forEach(function (record) {
        if (record.open) wm.close(record.id);
      });
    },

    /**
     * 键盘可访问性，只有一个入口，避免多个监听器对同一按键重复响应：
     *   Esc  —— 优先关开始菜单；菜单没开就关当前聚焦的窗口
     *   Tab  —— 原生 Tab 顺序（侧栏按钮 -> 窗口控件 -> 任务栏），
     *           windows.js 的 focusin 委托会在焦点进入窗口时同步激活态
     */
    bindKeyboard: function () {
      var self = this;

      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;

        // 1. 开始菜单开着：只关菜单，别顺手把窗口也关了
        if (Piaoshu.StartMenu && Piaoshu.StartMenu.isOpen()) {
          Piaoshu.StartMenu.close();
          return;
        }

        // 2. 有聚焦窗口：关它
        var wm = self.wm;
        if (wm && wm.activeId) {
          var record = wm.windows.get(wm.activeId);
          if (record && record.open && !record.minimized) {
            wm.close(wm.activeId);
          }
        }
      });
    },

    /**
     * 深链接：index.html#window-payroll 或 #payroll 直接打开对应窗口。
     * 只认真正存在的 .win9x-window，避免 #buy 之类的锚点被误判。
     */
    bindHashRoute: function () {
      var self = this;

      function resetScroll() {
        // hash 命中真实元素时，浏览器会尝试把它滚进视口，
        // 而 .desktop 是 overflow:hidden 的固定画布，会被整体顶偏。
        // 窗口本身是绝对定位的，不需要任何原生滚动，直接归零。
        var desktop = document.getElementById('desktop');
        if (desktop) {
          desktop.scrollTop = 0;
          desktop.scrollLeft = 0;
        }
        if (global.scrollTo) global.scrollTo(0, 0);
      }

      function apply() {
        var hash = (global.location.hash || '').replace(/^#\/?/, '');
        if (!hash) return;

        var el = document.getElementById(hash);
        if (!el) el = document.getElementById('window-' + hash);
        if (!el || !el.classList.contains('win9x-window')) return;

        self.openWindow(el.id);
        resetScroll();
        global.requestAnimationFrame(resetScroll);
      }

      global.addEventListener('hashchange', apply);
      apply();
    },

    /** CA 复制框：data-copy 指向任意 CA 元素（主地址框、Status.exe MINT 等） */
    bindCaCopy: function () {
      var utils = Piaoshu.utils;
      document.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-copy]');
        if (!btn) return;
        e.preventDefault();

        var selector = btn.getAttribute('data-copy');
        var input = selector ? document.querySelector(selector) : null;
        var value = input ? input.value || input.textContent || '' : '';
        value = value.trim();
        if (!value) return;

        // CA 仍是占位符时只给提示，避免把演示值当成可转账地址。
        // 按值匹配（不限定 #ca-input），覆盖 Status.exe MINT 等所有占位 CA。
        // 换成真实 CA 后正则不匹配，复制照常可用。
        if (input && /^P1A0shuX+$/.test(value)) {
          var notice = document.getElementById('ca-demo-notice');
          if (notice) {
            notice.hidden = false;
            if (notice._timer) global.clearTimeout(notice._timer);
            notice._timer = global.setTimeout(function () {
              notice.hidden = true;
              notice._timer = null;
            }, 2400);
          }
          // 就地反馈：MINT 在 Status.exe 面板里，主窗口的 notice 可能看不到。
          if (btn._demoTimer) global.clearTimeout(btn._demoTimer);
          var original = btn.getAttribute('data-demo-original');
          if (original === null) {
            original = btn.textContent;
            btn.setAttribute('data-demo-original', original);
          }
          btn.textContent = txt('ca.demoBtn', 'DEMO placeholder');
          btn._demoTimer = global.setTimeout(function () {
            btn.textContent = original;
            btn.removeAttribute('data-demo-original');
            btn._demoTimer = null;
          }, 2400);
          return;
        }

        if (utils && utils.copyToClipboard) {
          utils.copyToClipboard(value, btn);
        } else {
          btn.textContent = txt('ca.copied', 'Copied!');
        }
      });

      // 点击 CA 输入框自动全选，方便手动复制
      var caInput = document.getElementById('ca-input');
      if (caInput) {
        caInput.addEventListener('focus', function () {
          caInput.select();
        });
      }
    },

    /** Barkley 聊天弹窗 */
    bindBarkley: function () {
      var barkley = document.getElementById('barkley');
      if (!barkley) return;

      // 气泡文案走字典：点击时用 t() 取当前语言，切换后立即生效。
      var bubbleKeys = ['barkley.bubble1', 'barkley.bubble2', 'barkley.bubble3', 'barkley.bubble4'];
      var bubbleFallbacks = [
        'Barkley: "Piaoshu clocked in at 09:00. It is now 09:01. He is already employee of the month."',
        'Barkley: "Benefits include: one (1) ticket, unlimited vibes, zero health insurance."',
        'Barkley: "Woof. (Translation: NFA, DYOR, WAGMI, and please clock in on time.)"',
        'Barkley: "HR has no comment on the chart. HR only has a ball. Fetch?"'
      ];
      var idx = 0;

      function reply(prefix, text) {
        var msg = document.createElement('p');
        msg.className = 'barkley__bubble';
        msg.textContent = prefix + text;
        var actions = barkley.querySelector('.barkley__actions');
        var body = barkley.querySelector('.barkley__body');
        if (actions && actions.parentNode) {
          actions.parentNode.insertBefore(msg, actions);
        } else if (body) {
          body.appendChild(msg);
        }
        if (body) body.scrollTop = body.scrollHeight;
      }

      // 关闭按钮
      var closeBtn = barkley.querySelector('.barkley__close');
      if (closeBtn) {
        closeBtn.addEventListener('click', function (e) {
          e.preventDefault();
          barkley.classList.add('is-hidden');
          barkley.hidden = true;
        });
      }

      // 选项按钮
      barkley.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-barkley-action]');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();

        var action = btn.getAttribute('data-barkley-action');
        if (action === 'hire') {
          var n = 4200 + Math.floor(Math.random() * 700);
          reply('', txt('barkley.replyHire',
            'You\'re hired! 🎉 Employee #' + n + ' — your badge is a ticket. See you at the clock-in machine.',
            { n: n }));
        } else if (action === 'decline') {
          reply('', txt('barkley.replyDecline',
            'Respect. piaoshu will be here whenever you change your mind. Probably. Hopefully.'));
        } else {
          var i = idx % bubbleKeys.length;
          reply('', txt(bubbleKeys[i], bubbleFallbacks[i]));
          idx += 1;
        }
      });
    },

    /** 双击桌面空白处生成漂浮的 "piaoshu ticket" 彩蛋 */
    bindEasterEgg: function (desktop) {
      if (!desktop) return;
      desktop.addEventListener('dblclick', function (e) {
        // 双击窗口/按钮/输入框内部不触发
        if (e.target.closest('.win9x-window, .barkley, .taskbar, .start-menu, button, a, input, textarea')) {
          return;
        }

        var ticket = document.createElement('span');
        ticket.className = 'piaoshu-ticket';
        ticket.textContent = '🎟️';
        ticket.setAttribute('aria-hidden', 'true');
        ticket.style.left = e.clientX + 'px';
        ticket.style.top = e.clientY + 'px';
        document.body.appendChild(ticket);

        var remove = function () {
          ticket.removeEventListener('animationend', remove);
          if (ticket.parentNode) ticket.parentNode.removeChild(ticket);
        };
        ticket.addEventListener('animationend', remove);
        setTimeout(remove, 2500); // 兜底清理
      });
    }
  };

  function boot() {
    try {
      App.init();
    } catch (err) {
      if (global.console) console.error('[piaoshu.soul] init error:', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  Piaoshu.app = App;
})(window);
