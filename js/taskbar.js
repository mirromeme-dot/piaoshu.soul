/* piaoshu.soul — taskbar.js
 * 开始菜单、任务栏时钟、全局按钮（Buy / Help / Shut Down）代理。
 * 依赖 window.Piaoshu.utils（可选）。
 */
(function (global) {
  'use strict';

  var Piaoshu = (global.Piaoshu = global.Piaoshu || {});

  var StartMenu = {
    startBtn: null,
    menu: null,
    clockEls: [],
    clockTimer: null,
    wm: null,

    init: function (wm) {
      this.wm = wm || null;
      this.startBtn = document.getElementById('start-button');
      this.menu = document.getElementById('start-menu');
      this.clockEls = Array.prototype.slice.call(document.querySelectorAll('[data-clock]'));

      this._bindStartButton();
      this._bindMenuItems();
      this._bindOutsideClose();
      this._bindGlobalButtons();
      this._startClock();
    },

    isOpen: function () {
      return !!this.menu && this.menu.classList.contains('open') && !this.menu.hidden;
    },

    toggle: function (force) {
      if (!this.menu) return;
      var next = typeof force === 'boolean' ? force : !this.isOpen();
      // index.html 用 hidden 属性控制初始隐藏，切换时同步
      this.menu.hidden = !next;
      this.menu.classList.toggle('open', next);
      if (this.startBtn) this.startBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      this.menu.setAttribute('aria-hidden', next ? 'false' : 'true');
    },

    close: function () {
      this.toggle(false);
    },

    _bindStartButton: function () {
      if (!this.startBtn) return;
      var self = this;
      this.startBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        self.toggle();
      });
    },

    _bindMenuItems: function () {
      if (!this.menu) return;
      var self = this;
      this.menu.addEventListener('click', function (e) {
        var item = e.target.closest('[data-window], [data-buy], [data-help], [data-shutdown], [data-action]');
        if (!item) return;

        var winId = item.getAttribute('data-window');
        if (winId) {
          e.preventDefault();
          e.stopPropagation();
          self.close();
          self.openWindow(winId);
          return;
        }
        // 其余按钮由 _bindGlobalButtons 的全局代理统一处理，这里只负责收起菜单
        self.close();
      });
    },

    openWindow: function (id) {
      if (!id) return;
      if (this.wm && this.wm.windows && this.wm.windows.has(id)) {
        this.wm.open(id);
        return;
      }
      // 兜底：注册尚未纳入管理器的窗口
      var el = document.getElementById(id);
      if (el && this.wm) {
        this.wm.register(el);
        this.wm.open(id);
        return;
      }
      global.alert('This program is still being installed by piaoshu...');
    },

    _bindOutsideClose: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        if (!self.isOpen()) return;
        if (self.menu && self.menu.contains(e.target)) return;
        if (self.startBtn && self.startBtn.contains(e.target)) return;
        self.close();
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && self.isOpen()) self.close();
      });
    },

    /* Buy / Help / Shut Down 等全局按钮 */
    _bindGlobalButtons: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        var buy = e.target.closest('[data-buy]');
        var help = e.target.closest('[data-help]');
        var shutdown = e.target.closest('[data-shutdown]');

        if (buy) {
          e.preventDefault();
          global.alert(
            '🛒 $PIAOSHU buys happen on Solana DEX.\n\n' +
              'DEX link: (placeholder — replace with your real pair URL)\n\n' +
              'Only buy what you can afford to lose. piaoshu needs his paycheck too.'
          );
          self.close();
          return;
        }
        if (help) {
          e.preventDefault();
          global.alert(
            '❓ PIAOSHU.SOUL Help\n\n' +
              '• Drag windows by the titlebar\n' +
              '• Double-click a titlebar to maximize\n' +
              '• Status.exe shows every number the site knows\n' +
              '• Double-click the desktop for a surprise 🎟️'
          );
          self.close();
          return;
        }
        if (shutdown) {
          e.preventDefault();
          global.alert('⚠️ You cannot clock out. piaoshu still owes you a paycheck.');
          self.close();
        }
      });
    },

    _startClock: function () {
      if (!this.clockEls.length) return;
      var utils = Piaoshu.utils;
      var format = utils && utils.formatTime ? utils.formatTime : defaultTime;
      var els = this.clockEls;

      function tick() {
        var text = format(new Date());
        els.forEach(function (el) {
          el.textContent = text;
        });
      }
      tick();
      if (this.clockTimer) clearInterval(this.clockTimer);
      // 每分钟更新一次
      this.clockTimer = setInterval(tick, 60 * 1000);
    },

    /* 供 app.js 复用的占位提示 */
    placeholder: function (label) {
      global.alert(label + ' — coming soon, piaoshu is on lunch break.');
    }
  };

  function defaultTime(d) {
    var h = d.getHours();
    var m = d.getMinutes();
    return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
  }

  Piaoshu.StartMenu = StartMenu;
})(window);
