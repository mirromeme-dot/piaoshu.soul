/* piaoshu.soul — windows.js
 * WindowManager：可拖动 / 可聚焦 / 可最小化·最大化·关闭的 Win9x 窗口管理器。
 * 以 IIFE 挂载到 window.Piaoshu.WindowManager。
 */
(function (global) {
  'use strict';

  var Piaoshu = (global.Piaoshu = global.Piaoshu || {});

  // 必须与 css/responsive.css 的 <=768px 断点保持一致：
  // 否则 768~1024 区间 CSS 仍是桌面布局，JS 却按移动端跳过居中，
  // 窗口会僵在 left:0/top:0。
  var MOBILE_BREAKPOINT = 768;
  var BASE_Z = 100;

  function clamp(value, min, max) {
    if (max < min) return min;
    return Math.min(Math.max(value, min), max);
  }

  function isMobile() {
    return global.innerWidth <= MOBILE_BREAKPOINT;
  }

  function WindowManager(options) {
    options = options || {};
    this.desktop = options.desktop || document.getElementById('desktop');
    this.taskbarHost = options.taskbarHost || document.getElementById('taskbar-items');
    this.zCounter = BASE_Z;
    this.windows = new Map(); // id -> record
    this.activeId = null;
    this._onResize = null;
    this._bindFocusin();
  }

  /**
   * focusin 委托：Tab 键把焦点移进某个窗口的控件时，
   * 同步把该窗口提升为活动窗口（is-focused + z-index + 任务栏高亮）。
   * 纯键盘用户也能靠 Tab 顺序切换窗口，不必依赖鼠标点击。
   */
  WindowManager.prototype._bindFocusin = function () {
    var self = this;
    if (this._onFocusin) return;
    this._onFocusin = function (e) {
      var win = e.target.closest ? e.target.closest('.win9x-window') : null;
      if (!win) return;
      var record = self.windows.get(win.id);
      if (!record || !record.open) return;
      if (self.activeId === record.id) return;
      // 只提升层级与高亮，不再抢 DOM 焦点（焦点已经在窗口内部了）
      self.zCounter += 1;
      record.el.style.zIndex = self.zCounter;
      self.activeId = record.id;
      self.windows.forEach(function (r) {
        var active = r.id === record.id;
        if (active) r.el.classList.add('is-focused');
        else r.el.classList.remove('is-focused');
        self._setTaskbarActive(r, active);
      });
    };
    document.addEventListener('focusin', this._onFocusin);
  };

  WindowManager.prototype._makeRecord = function (el) {
    var id = el.id;
    if (!id) {
      id = 'win-' + Math.random().toString(36).slice(2, 8);
      el.id = id;
    }
    // tabindex=-1：不进 Tab 序列，但可以用 .focus() 把键盘焦点移进窗口。
    // Esc 关窗、读屏器朗读都以"当前聚焦的窗口"为准。
    el.tabIndex = -1;
    var titleEl = el.querySelector('.win9x-window__title');
    var rawTitle = titleEl ? titleEl.textContent.trim() : id;

    // 图标：优先 data-icon（图片路径），其次读标题栏 <img src>，
    // 最后回落到 emoji 兜底。任务栏按钮据此渲染。
    var iconSrc = el.getAttribute('data-icon') || '';
    if (!iconSrc) {
      var iconEl = el.querySelector('.win9x-window__icon');
      if (iconEl && iconEl.tagName === 'IMG' && iconEl.getAttribute('src')) {
        iconSrc = iconEl.getAttribute('src');
      }
    }

    return {
      id: id,
      el: el,
      title: rawTitle,
      taskbarBtn: null,
      icon: iconSrc,
      open: !el.hidden && !el.classList.contains('is-closed'),
      minimized: false,
      maximized: el.classList.contains('is-maximized'),
      centered: false
    };
  };

  /** 注册所有窗口（或单个窗口元素）。返回 this 便于链式调用。 */
  WindowManager.prototype.register = function (winEl) {
    var self = this;
    if (!winEl) {
      // 无参数：注册桌面下所有 .win9x-window
      if (!this.desktop) return this;
      var els = this.desktop.querySelectorAll('.win9x-window');
      Array.prototype.forEach.call(els, function (el) {
        self.register(el);
      });
      return this;
    }

    if (this.windows.has(winEl.id)) return this;

    var record = this._makeRecord(winEl);
    this.windows.set(record.id, record);

    this._bindWindowEvents(record);
    this._createTaskbarButton(record);

    // 初始状态：index.html 里非主窗口用 hidden 标记关闭
    if (!record.open) {
      this._setHidden(winEl, true);
      this._setTaskbarVisible(record, false);
    } else {
      this._setHidden(winEl, false);
      this._setTaskbarVisible(record, true);
      if (!record.centered) this.center(record);
      this.focusWindow(record.id);
    }

    return this;
  };

  /** 统一 open/close 的显隐方式（hidden 属性 + is-closed 类双保险） */
  WindowManager.prototype._setHidden = function (el, hidden) {
    el.hidden = hidden;
    el.classList.toggle('is-closed', hidden);
    if (hidden) el.setAttribute('aria-hidden', 'true');
    else el.removeAttribute('aria-hidden');
  };

  /* ------------------------------ 事件绑定 ------------------------------ */

  WindowManager.prototype._bindWindowEvents = function (record) {
    var self = this;
    var el = record.el;
    // index.html 用 [data-drag-handle]，兜底用 .win9x-window__titlebar
    var titlebar = el.querySelector('[data-drag-handle]') || el.querySelector('.win9x-window__titlebar');

    // 点击窗口任意处提升层级
    el.addEventListener('mousedown', function () {
      self.focusWindow(record.id);
    });

    // 控制按钮统一用 [data-win-action] 委托绑定
    el.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-win-action]');
      if (!btn || !el.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      var action = btn.getAttribute('data-win-action');
      if (action === 'close') {
        self.close(record.id);
      } else if (action === 'minimize') {
        self.minimize(record.id);
      } else if (action === 'maximize') {
        self.toggleMaximize(record.id);
      }
    });

    if (!titlebar) return;

    // 标题栏内点击控制按钮不触发拖拽
    titlebar.addEventListener('mousedown', function (e) {
      if (e.target.closest('.win9x-window__controls')) return;
      if (e.button !== 0) return;
      if (record.maximized || isMobile()) return;
      e.preventDefault();
      self.focusWindow(record.id);
      self._startDrag(record, e);
    });

    // 双击标题栏 = 切换最大化（移动端不启用）
    titlebar.addEventListener('dblclick', function (e) {
      if (e.target.closest('.win9x-window__controls')) return;
      if (isMobile()) return;
      self.toggleMaximize(record.id);
    });
  };

  /* ------------------------------ 拖拽逻辑 ------------------------------ */

  /** 窗口相对 .windows-layer 的包含块矩形（桌面容器减去任务栏高度） */
  WindowManager.prototype._layerRect = function () {
    var host = this.desktop || document.body;
    var layer = host.querySelector ? host.querySelector('.windows-layer') : null;
    return (layer || host).getBoundingClientRect();
  };

  WindowManager.prototype._startDrag = function (record, startEvent) {
    var self = this;
    var el = record.el;
    var rect = el.getBoundingClientRect();
    var parentRect = this._layerRect();

    // 转换成相对 .windows-layer 的坐标（left/top 的包含块）
    var startLeft = rect.left - parentRect.left;
    var startTop = rect.top - parentRect.top;

    // 首次拖拽前去掉仅用于 CSS 初始居中的 transform 偏移
    el.classList.add('is-dragging');
    el.style.left = startLeft + 'px';
    el.style.top = startTop + 'px';
    el.style.transform = 'none';

    var offsetX = startEvent.clientX - rect.left;
    var offsetY = startEvent.clientY - rect.top;
    record.centered = true;

    function onMove(e) {
      var x = e.clientX - parentRect.left - offsetX;
      var y = e.clientY - parentRect.top - offsetY;
      var maxX = parentRect.width - el.offsetWidth;
      var maxY = parentRect.height - el.offsetHeight;
      el.style.left = clamp(x, 0, Math.max(0, maxX)) + 'px';
      el.style.top = clamp(y, 0, Math.max(0, maxY)) + 'px';
    }

    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      el.classList.remove('is-dragging');
      self._clampRecord(record);
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  /** 视口变化后把窗口夹回窗口层内。 */
  WindowManager.prototype._clampRecord = function (record) {
    if (!this.desktop || record.maximized || isMobile()) return;
    var el = record.el;
    var parentRect = this._layerRect();
    var left = parseFloat(el.style.left);
    var top = parseFloat(el.style.top);
    if (isNaN(left) || isNaN(top)) return;

    var maxX = Math.max(0, parentRect.width - el.offsetWidth);
    var maxY = Math.max(0, parentRect.height - el.offsetHeight);
    el.style.left = clamp(left, 0, maxX) + 'px';
    el.style.top = clamp(top, 0, maxY) + 'px';
  };

  /* ------------------------------ 窗口操作 ------------------------------ */

  WindowManager.prototype.open = function (id) {
    var record = this.windows.get(id);
    if (!record) return null;

    record.open = true;
    record.minimized = false;
    this._setHidden(record.el, false);
    record.el.classList.remove('is-minimized');

    if (!record.centered) this.center(record);

    this._setTaskbarVisible(record, true);
    this._setTaskbarActive(record, true);
    this.focusWindow(id);
    return record;
  };

  WindowManager.prototype.close = function (id) {
    var record = this.windows.get(id);
    if (!record) return;
    record.open = false;
    record.minimized = false;
    this._setHidden(record.el, true);
    record.el.classList.remove('is-minimized');
    this._setTaskbarActive(record, false);
    if (this.activeId === id) this.activeId = null;
  };

  WindowManager.prototype.minimize = function (id) {
    var record = this.windows.get(id);
    if (!record || !record.open) return;
    record.minimized = true;
    record.el.classList.add('is-minimized');
    this._setTaskbarActive(record, false);
    if (this.activeId === id) this.activeId = null;
  };

  WindowManager.prototype.restore = function (id) {
    var record = this.windows.get(id);
    if (!record) return;
    if (!record.open) {
      this.open(id);
      return;
    }
    record.minimized = false;
    record.el.classList.remove('is-minimized');
    this.focusWindow(id);
  };

  WindowManager.prototype.toggleMinimize = function (id) {
    var record = this.windows.get(id);
    if (!record) return;
    if (!record.open) {
      this.open(id);
      return;
    }
    if (record.minimized) {
      this.restore(id);
    } else if (this.activeId === id) {
      this.minimize(id);
    } else {
      this.focusWindow(id);
    }
  };

  WindowManager.prototype.maximize = function (id) {
    var record = this.windows.get(id);
    if (!record || record.maximized) return;
    var el = record.el;

    // 记住还原前的几何
    record.prevRect = {
      left: el.style.left,
      top: el.style.top,
      width: el.style.width,
      height: el.style.height,
      transform: el.style.transform
    };

    record.maximized = true;
    el.classList.add('is-maximized');
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.transform = 'none';
    this.focusWindow(id);
  };

  WindowManager.prototype.restoreSize = function (id) {
    var record = this.windows.get(id);
    if (!record || !record.maximized) return;
    var el = record.el;
    var prev = record.prevRect || {};
    record.maximized = false;
    el.classList.remove('is-maximized');
    el.style.left = prev.left || '';
    el.style.top = prev.top || '';
    el.style.width = prev.width || '';
    el.style.height = prev.height || '';
    el.style.transform = prev.transform || '';
  };

  WindowManager.prototype.toggleMaximize = function (id) {
    var record = this.windows.get(id);
    if (!record) return;
    if (record.maximized) {
      this.restoreSize(id);
    } else {
      this.maximize(id);
    }
  };

  /** 把窗口居中到窗口层（首次打开时调用）。 */
  WindowManager.prototype.center = function (record) {
    if (!this.desktop) return;
    var el = record.el;
    if (record.maximized || isMobile()) {
      record.centered = true;
      return;
    }
    var parentRect = this._layerRect();
    var w = el.offsetWidth;
    var h = el.offsetHeight;
    var left = Math.max(0, (parentRect.width - w) / 2);
    var top = Math.max(0, (parentRect.height - h) / 2 - 24);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.transform = 'none';
    record.centered = true;
  };

  /** 提升 z-index，并把 .is-focused 同步到根元素与任务栏按钮。 */
  WindowManager.prototype.focusWindow = function (id) {
    var record = this.windows.get(id);
    if (!record || !record.open) return;
    this.zCounter += 1;
    record.el.style.zIndex = this.zCounter;
    this.activeId = id;

    this.windows.forEach(function (r) {
      var active = r.id === id;
      if (active) r.el.classList.add('is-focused');
      else r.el.classList.remove('is-focused');
      this._setTaskbarActive(r, active);
    }, this);

    // 键盘焦点跟随：点窗口任意处 / 任务栏还原 / 深链接打开时，
    // 把 DOM 焦点也移到窗口上。preventScroll 防止把 .desktop 顶偏。
    // 若当前焦点已在窗口内部（比如正停在表格里的输入框上）就不动它，
    // 否则会把用户正在操作的控件焦点抢走。
    var activeEl = document.activeElement;
    if (!activeEl || !record.el.contains(activeEl)) {
      try {
        record.el.focus({ preventScroll: true });
      } catch (e) {
        // 老浏览器没有 options 参数，退化成普通 focus
        record.el.focus();
      }
    }
  };

  /* ------------------------------ 任务栏 ------------------------------ */

  WindowManager.prototype._createTaskbarButton = function (record) {
    if (!this.taskbarHost) return;
    var self = this;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'taskbar-item';
    btn.setAttribute('data-window', record.id);
    var iconHtml = record.icon
      ? '<img class="taskbar-item__icon pixel-icon" src="' + record.icon +
        '" alt="" width="16" height="16" aria-hidden="true">'
      : '<span class="taskbar-item__icon" aria-hidden="true">🗂️</span>';
    btn.innerHTML =
      iconHtml +
      '<span class="taskbar-item__label">' +
      record.title +
      '</span>';
    btn.addEventListener('click', function () {
      self.toggleMinimize(record.id);
    });
    this.taskbarHost.appendChild(btn);
    record.taskbarBtn = btn;
    this._setTaskbarVisible(record, record.open);
  };

  WindowManager.prototype._setTaskbarVisible = function (record, visible) {
    if (!record.taskbarBtn) return;
    record.taskbarBtn.hidden = !visible;
  };

  WindowManager.prototype._setTaskbarActive = function (record, active) {
    if (!record.taskbarBtn) return;
    record.taskbarBtn.classList.toggle('is-active', !!active && record.open && !record.minimized);
    record.taskbarBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  };

  /* ------------------------------ 响应式 ------------------------------ */

  WindowManager.prototype.handleResize = function () {
    var self = this;
    var mobile = isMobile();
    if (mobile) {
      // 移动端：所有窗口铺满、取消拖动状态
      this.windows.forEach(function (record) {
        record.el.classList.remove('is-dragging');
        record.el.style.left = '';
        record.el.style.top = '';
        record.el.style.width = '';
        record.el.style.height = '';
        record.el.style.transform = '';
        // 宽度变化后，恢复桌面端时需要重新居中
        record.centered = false;
      });
      document.body.classList.add('is-mobile');
    } else if (document.body.classList.contains('is-mobile')) {
      document.body.classList.remove('is-mobile');
      // 从移动端口径回到桌面：已打开的窗口重新居中，避免叠在左上角
      this.windows.forEach(function (record) {
        if (record.open && !record.maximized) {
          record.centered = false;
          self.center(record);
        }
      });
    } else {
      this.windows.forEach(function (record) {
        self._clampRecord(record);
      });
    }
  };

  WindowManager.prototype.bindResize = function () {
    var self = this;
    if (this._onResize) return;
    var utils = Piaoshu.utils;
    var handler = function () {
      self.handleResize();
    };
    this._onResize = utils && utils.debounce ? utils.debounce(handler, 150) : handler;
    global.addEventListener('resize', this._onResize);
    this.handleResize();
  };

  WindowManager.prototype.isMobile = isMobile;

  /** 语言切换后刷新窗口标题与任务栏按钮文案（标题栏 DOM 由 data-i18n 已就地更新）。 */
  WindowManager.prototype.refreshTitles = function () {
    var self = this;
    this.windows.forEach(function (record) {
      var titleEl = record.el.querySelector('.win9x-window__title');
      if (titleEl) {
        var t = titleEl.textContent.trim();
        if (t) record.title = t;
      }
      if (record.taskbarBtn) {
        var label = record.taskbarBtn.querySelector('.taskbar-item__label');
        if (label) label.textContent = record.title;
      }
    });
  };

  Piaoshu.WindowManager = WindowManager;
})(window);
