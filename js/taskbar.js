/* piaoshu.soul — taskbar.js
 * 开始菜单、任务栏时钟、全局按钮（Help / Shut Down）代理。
 * 依赖 window.Piaoshu.utils（可选）。
 */
(function (global) {
  'use strict';

  var Piaoshu = (global.Piaoshu = global.Piaoshu || {});

  /** i18n 桥接：字典未就绪时用英文兜底。 */
  function txt(key, fallback, vars) {
    var i18n = Piaoshu.i18n;
    return (i18n && i18n.t) ? i18n.t(key, vars, fallback) : fallback;
  }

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
        var item = e.target.closest('[data-window], [data-help], [data-shutdown]');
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
      global.alert(txt('taskbar.installing', 'This program is still being installed by piaoshu...'));
    },

    _bindOutsideClose: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        if (!self.isOpen()) return;
        if (self.menu && self.menu.contains(e.target)) return;
        if (self.startBtn && self.startBtn.contains(e.target)) return;
        // 点语言切换键不关菜单：菜单文本就地翻译后保持展开（2号硬判定 3）。
        if (e.target.closest && e.target.closest('#lang-toggle')) return;
        self.close();
      });

      // Esc 已统一移到 app.js 的 bindKeyboard() 处理：
      // 优先关开始菜单，其次是聚焦窗口。此处不再单独监听。
    },

    /* Help / Shut Down 全局按钮。Buy 逻辑已随「纯信息展示」定位移除。 */
    _bindGlobalButtons: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        var help = e.target.closest('[data-help]');
        var shutdown = e.target.closest('[data-shutdown]');

        if (help) {
          e.preventDefault();
          global.alert(
            '❓ ' + txt('taskbar.helpTitle', 'PIAOSHU.SOUL Help') + '\n\n' +
              txt('taskbar.helpBody',
                '• Drag windows by the titlebar\n• Double-click a titlebar to maximize\n' +
                '• Status.exe shows every number the site knows\n• Double-click the desktop for a surprise 🎟️')
          );
          self.close();
          return;
        }
        if (shutdown) {
          e.preventDefault();
          global.alert(txt('taskbar.shutdown', '⚠️ You cannot clock out. piaoshu still owes you a paycheck.'));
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
    }
  };

  function defaultTime(d) {
    var h = d.getHours();
    var m = d.getMinutes();
    return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
  }

  Piaoshu.StartMenu = StartMenu;
})(window);
