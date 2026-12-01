/* piaoshu.soul — utils.js
 * 通用工具函数：节流/防抖、剪贴板复制、时间格式化等。
 * 以 IIFE 挂载到 window.Piaoshu 命名空间，避免全局污染。
 */
(function (global) {
  'use strict';

  var Piaoshu = (global.Piaoshu = global.Piaoshu || {});

  /** 节流：在 wait 毫秒内最多执行一次，尾部补执行最后一次。 */
  function throttle(fn, wait) {
    var last = 0;
    var timer = null;
    var lastArgs = null;
    var lastCtx = null;

    function invoke() {
      last = Date.now();
      timer = null;
      fn.apply(lastCtx, lastArgs);
    }

    return function throttled() {
      var now = Date.now();
      var remaining = wait - (now - last);
      lastArgs = arguments;
      lastCtx = this;

      if (remaining <= 0 || remaining > wait) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        invoke();
      } else if (!timer) {
        timer = setTimeout(invoke, remaining);
      }
    };
  }

  /** 防抖：在最后一次调用后 wait 毫秒才执行。 */
  function debounce(fn, wait) {
    var timer = null;
    return function debounced() {
      var ctx = this;
      var args = arguments;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, wait);
    };
  }

  /** 降级复制：创建临时 textarea + execCommand。 */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  /**
   * 复制文本到剪贴板。
   * @param {string} text
   * @param {HTMLElement} [buttonEl] 触发按钮，成功后会短暂显示 "Copied!" 并抖动。
   * @returns {Promise<boolean>}
   */
  function copyToClipboard(text, buttonEl) {
    if (text == null) text = '';

    function succeed() {
      if (!buttonEl) return true;
      var original = buttonEl.getAttribute('data-original-text');
      if (original == null) {
        original = buttonEl.textContent;
        buttonEl.setAttribute('data-original-text', original);
      }
      buttonEl.textContent = 'Copied!';
      buttonEl.classList.add('is-copied', 'shake');
      if (buttonEl._copyTimer) clearTimeout(buttonEl._copyTimer);
      if (buttonEl._shakeTimer) clearTimeout(buttonEl._shakeTimer);

      buttonEl._shakeTimer = setTimeout(function () {
        buttonEl.classList.remove('shake');
      }, 600);

      buttonEl._copyTimer = setTimeout(function () {
        buttonEl.textContent = original;
        buttonEl.classList.remove('is-copied');
        buttonEl._copyTimer = null;
      }, 1600);
      return true;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard
        .writeText(text)
        .then(succeed)
        .catch(function () {
          return fallbackCopy(text) ? succeed() : false;
        });
    }

    return Promise.resolve(fallbackCopy(text) ? succeed() : false);
  }

  /** 补零 */
  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  /** 格式化为 HH:MM（24 小时制）。 */
  function formatTime(date) {
    var d = date || new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /** 格式化为 HH:MM（12 小时制，带 AM/PM）。 */
  function formatTime12(date) {
    var d = date || new Date();
    var h = d.getHours();
    var suffix = h >= 12 ? 'PM' : 'AM';
    var hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ':' + pad2(d.getMinutes()) + ' ' + suffix;
  }

  /** 浏览器能力检测，供样式降级使用。 */
  var supports = {
    clipboard: !!(navigator.clipboard && navigator.clipboard.writeText),
    pointer: 'PointerEvent' in global,
    touch: 'ontouchstart' in global || navigator.maxTouchPoints > 0
  };

  Piaoshu.utils = {
    throttle: throttle,
    debounce: debounce,
    copyToClipboard: copyToClipboard,
    formatTime: formatTime,
    formatTime12: formatTime12,
    pad2: pad2,
    supports: supports
  };
})(window);
