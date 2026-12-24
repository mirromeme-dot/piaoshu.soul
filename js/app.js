/* =====================================================================
   app.js — 启动顺序与全局交互
   1. 语言 → 2. 窗口管理器 → 3. 任务栏 → 4. 内容 → 5. 开机自检
   ===================================================================== */
(function (global) {
  'use strict';

  var U = global.U;

  /* ------------------------------------------------------------------
     侧栏 / 开始菜单 / 主窗口按钮：统一由 data-open 驱动
     ------------------------------------------------------------------ */
  function bindOpeners() {
    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-open]');
      if (!trigger) return;
      var id = trigger.getAttribute('data-open');
      if (!id) return;
      e.preventDefault();

      var node = WM.open(id);
      // 主窗口已打开时再点图标 = 置顶 + 回正
      if (node && id === 'main') WM.focus('main');

      if (U.isMobile()) TASKBAR.closeMenu(false);
    });
  }

  /* ------------------------------------------------------------------
     键盘：/ 搜索、Esc 关闭、Alt+Tab 切换
     ------------------------------------------------------------------ */
  function bindKeyboard() {
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;

      // / 打开开始菜单搜索
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        TASKBAR.openMenu();
        return;
      }

      // Esc 关掉最上面那个窗口
      if (e.key === 'Escape') {
        var menu = document.getElementById('start-menu');
        if (menu && !menu.hidden) {
          TASKBAR.closeMenu(true);
          return;
        }
        var top = WM.topmost();
        if (top && top.getAttribute('data-window') !== 'main') {
          WM.close(top.getAttribute('data-window'));
        }
        return;
      }

      // Alt+Tab 在已打开的窗口之间循环（不劫持浏览器自身的 Ctrl+Tab）
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        WM.cycle(e.shiftKey ? -1 : 1);
      }
    });
  }

  /* ------------------------------------------------------------------
     开机自检
     ------------------------------------------------------------------ */
  function runBoot() {
    var boot = document.getElementById('boot');
    if (!boot) return;

    var reduce = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var seen = false;
    try { seen = sessionStorage.getItem('piaoshu-booted') === '1'; } catch (e) {}

    if (reduce || seen) {
      boot.classList.add('is-done');
      document.body.classList.add('is-ready');
      return;
    }

    var log = document.getElementById('boot-log');
    var bar = document.getElementById('boot-bar');
    var cells = bar ? bar.querySelectorAll('.boot__cell') : [];
    var lines = [
      'PIAOSHU BIOS v4.0.5  ·  MEMORY TEST 640K OK',
      'Loading DESKTOP.SYS ......... done',
      'Mounting C:\\PIAOSHU\\ ........ done',
      'Starting Me.exe ..............'
    ];

    var i = 0;
    var timer = setInterval(function () {
      if (i < lines.length) {
        if (log) log.textContent += lines[i] + '\n';
        i++;
        var on = Math.round((i / lines.length) * cells.length);
        for (var c = 0; c < cells.length; c++) {
          cells[c].classList.toggle('is-on', c < on);
        }
      } else {
        finish();
      }
    }, 320);

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      for (var c = 0; c < cells.length; c++) cells[c].classList.add('is-on');
      setTimeout(function () {
        boot.classList.add('is-done');
        document.body.classList.add('is-ready');
        try { sessionStorage.setItem('piaoshu-booted', '1'); } catch (e) {}
        // 开机结束不再无条件抢焦点：深链或用户在开机动画期间打开的窗口
        // 会先一步成为活动窗口，这里再 focus('main') 会把它盖住。
        var main = document.getElementById('window-main');
        var others = WM.openIds().filter(function (id) { return id !== 'main'; });
        if (main && !main.hidden && !others.length) WM.focus('main');
      }, 380);
    }

    boot.addEventListener('click', finish);
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        finish();
        document.removeEventListener('keydown', onKey);
      }
    });
  }

  /* ------------------------------------------------------------------
     关机屏
     ------------------------------------------------------------------ */
  function bindShutdown() {
    var btn = document.querySelector('[data-shutdown]');
    if (!btn) return;

    btn.addEventListener('click', function () {
      var screen = document.createElement('div');
      screen.className = 'shutdown';
      screen.setAttribute('role', 'dialog');
      screen.setAttribute('aria-modal', 'true');

      var text = I18N.t('shutdown.text').split('\n');
      var inner = document.createElement('div');
      inner.className = 'shutdown__inner';

      text.forEach(function (line) {
        var p = document.createElement('p');
        p.textContent = line;
        inner.appendChild(p);
      });

      var again = document.createElement('button');
      again.type = 'button';
      again.className = 'shutdown__btn';
      again.textContent = I18N.t('shutdown.restart');
      again.addEventListener('click', function () {
        location.reload();
      });

      inner.appendChild(again);
      screen.appendChild(inner);
      document.body.appendChild(screen);
      again.focus();
      TASKBAR.closeMenu(false);
    });
  }

  /* ------------------------------------------------------------------
     桌宠助手（Barkley.bot）
     支持接入免费网络 LLM + Jina Reader 网页采集。
     ------------------------------------------------------------------ */
  function initBot() {
    var bot = document.getElementById('barkley');
    if (!bot) return;

    var logEl = document.getElementById('barkley-log');
    var inputEl = document.getElementById('barkley-input');
    var sendBtn = document.getElementById('barkley-send');
    var metaEl = document.getElementById('barkley-meta');

    var CONFIG_KEY = 'piaoshu-bot-config';
    var TIPS = ['bot.tip1', 'bot.tip2', 'bot.tip3', 'bot.tip4'];
    var tipIndex = 0;
    var isThinking = false;

    // 免费网络模型配置。均为 OpenAI 兼容接口，key 由用户在本地配置。
    var PROVIDERS = {
      openrouter: {
        labelKey: 'bot.modelOpenRouter',
        baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
        defaultModel: 'deepseek/deepseek-chat-v3.1:free',
        models: [
          'deepseek/deepseek-chat-v3.1:free',
          'google/gemma-3-27b-it:free',
          'meta-llama/llama-3.3-70b-instruct:free',
          'nvidia/llama-3.1-nemotron-nano-8b-v1:free'
        ],
        makeHeaders: function (key) {
          return {
            'Authorization': 'Bearer ' + key,
            'HTTP-Referer': location.origin || 'https://driftwalker.xyz',
            'X-OpenRouter-Title': 'PIAOSHU.SOUL'
          };
        }
      },
      groq: {
        labelKey: 'bot.modelGroq',
        baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
        defaultModel: 'llama3-8b-8192',
        models: ['llama3-8b-8192', 'gemma2-9b-it', 'mixtral-8x7b-32768'],
        makeHeaders: function (key) {
          return { 'Authorization': 'Bearer ' + key };
        }
      }
    };

    function t(key, vars) { return I18N.t(key, vars); }

    function loadConfig() {
      try {
        var raw = localStorage.getItem(CONFIG_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return { provider: 'openrouter', model: PROVIDERS.openrouter.defaultModel, key: '' };
    }

    function saveConfig(cfg) {
      try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch (e) {}
    }

    function currentProvider(cfg) { return PROVIDERS[cfg.provider]; }

    function updateMeta() {
      if (!metaEl) return;
      var cfg = loadConfig();
      var p = currentProvider(cfg);
      var label = p ? t(p.labelKey) : t('bot.modelNone');
      var status = cfg.key ? '●' : '○';
      metaEl.textContent = status + ' ' + label;
    }

    function renderMessage(text, sender) {
      if (!logEl) return;
      var p = document.createElement('p');
      p.className = 'barkley__bubble barkley__bubble--' + sender;
      if (sender === 'thinking') p.className += ' barkley__bubble--thinking';
      if (sender === 'error') p.className = 'barkley__bubble barkley__bubble--error';
      p.textContent = text;
      logEl.appendChild(p);
      logEl.scrollTop = logEl.scrollHeight;
      return p;
    }

    function setThinking(show) {
      isThinking = show;
      var el = document.getElementById('barkley-thinking');
      if (!show) {
        if (el) el.remove();
        return;
      }
      if (el) return;
      var p = renderMessage(t('bot.thinking'), 'thinking');
      p.id = 'barkley-thinking';
    }

    function extractUrls(text) {
      var re = /https?:\/\/[^\s\)]+/gi;
      var matches = [];
      var m;
      while ((m = re.exec(text)) !== null) matches.push(m[0]);
      return matches;
    }

    function fetchPage(url) {
      // Jina AI Reader：免费、支持 CORS、无需 key，返回 LLM-friendly markdown
      var endpoint = 'https://r.jina.ai/' + url;
      return fetch(endpoint, { method: 'GET', headers: { 'Accept': 'text/plain' } })
        .then(function (res) { return res.text(); });
    }

    function systemPrompt() {
      return [
        '你是 Barkley，一个运行在 PIAOSHU.SOUL 复古桌面站点里的技术助手。',
        '站点作者是飄叔，一位 Web4.0/Web5 主权协议构建者，核心项目包括：',
        '- answeb4.xyz：去中心化域名解析',
        '- 0xsoul.xyz：主权身份层',
        '- Flyx402.xyz：HTTP 402 微支付网关',
        '- Web5.blog：去中心化智能体雇佣市场',
        '站点风格是 1998 年 Win9x 桌面，左侧快捷方式可打开 Me.exe、Works.folder、Library.folder 等窗口。',
        '你的语气：简短、直接、略带技术宅冷幽默，不要用 emoji，回答尽量控制在 12 行以内。',
        '如果用户粘贴了网址，你会先读取网页内容再回答。',
        '如果不知道，就直说不知道，不要编造。'
      ].join('\n');
    }

    function callLLM(messages, cfg) {
      var p = currentProvider(cfg);
      if (!p || !cfg.key) return Promise.reject(new Error(t('bot.errorKey')));
      var body = {
        model: cfg.model || p.defaultModel,
        messages: messages,
        temperature: 0.7,
        max_tokens: 512
      };
      return fetch(p.baseUrl, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, p.makeHeaders(cfg.key)),
        body: JSON.stringify(body)
      }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (data) {
        var choice = data.choices && data.choices[0];
        var msg = choice && choice.message;
        return (msg && msg.content) || '';
      });
    }

    function handleSend() {
      if (isThinking) return;
      var text = inputEl ? inputEl.value.trim() : '';
      if (!text) {
        renderMessage(t('bot.empty'), 'error');
        return;
      }
      if (inputEl) inputEl.value = '';

      renderMessage(text, 'user');

      var cfg = loadConfig();
      if (!cfg.key) {
        renderMessage(t('bot.askFirst'), 'error');
        return;
      }

      var urls = extractUrls(text);
      var messages = [{ role: 'system', content: systemPrompt() }];

      function ask(context) {
        var userContent = text;
        if (context) userContent = text + '\n\n[网页内容摘要]\n' + context.slice(0, 6000);
        messages.push({ role: 'user', content: userContent });
        setThinking(true);
        callLLM(messages, cfg).then(function (reply) {
          setThinking(false);
          if (reply) renderMessage(reply, 'bot');
          else renderMessage('…', 'bot');
        }).catch(function (err) {
          setThinking(false);
          renderMessage(t('bot.errorGeneric', { msg: err.message }), 'error');
        });
      }

      if (urls.length > 0) {
        renderMessage(t('bot.reading'), 'thinking');
        fetchPage(urls[0]).then(function (content) {
          var thinking = document.getElementById('barkley-thinking');
          if (thinking) thinking.remove();
          ask(content);
        }).catch(function () {
          var thinking = document.getElementById('barkley-thinking');
          if (thinking) thinking.remove();
          renderMessage(t('bot.errorNetwork'), 'error');
        });
      } else {
        ask('');
      }
    }

    function showSettings() {
      var cfg = loadConfig();
      var providerOptions = Object.keys(PROVIDERS).map(function (k) {
        var selected = cfg.provider === k ? 'selected' : '';
        return '<option value="' + k + '" ' + selected + '>' + t(PROVIDERS[k].labelKey) + '</option>';
      }).join('');
      var modelOptions = '';
      var p = PROVIDERS[cfg.provider] || PROVIDERS.openrouter;
      p.models.forEach(function (m) {
        var selected = cfg.model === m ? 'selected' : '';
        modelOptions += '<option value="' + m + '" ' + selected + '>' + m + '</option>';
      });

      var html = '<div id="barkley-settings-panel" class="barkley__bubble" style="margin-bottom:8px">' +
        '<label style="display:block;margin-bottom:4px;font-weight:700">' + t('bot.settings') + '</label>' +
        '<select id="barkley-provider" style="width:100%;margin-bottom:6px;font-family:inherit">' + providerOptions + '</select>' +
        '<select id="barkley-model" style="width:100%;margin-bottom:6px;font-family:inherit">' + modelOptions + '</select>' +
        '<input id="barkley-key" type="password" placeholder="sk-..." value="' + (cfg.key || '') + '" style="width:100%;margin-bottom:6px;font-family:inherit">' +
        '<button id="barkley-save-settings" class="win9x-button win9x-button--primary" type="button">' + t('bot.save') + '</button>' +
        '</div>';

      var wrap = document.createElement('div');
      wrap.innerHTML = html;
      if (logEl) {
        logEl.appendChild(wrap.firstChild);
        logEl.scrollTop = logEl.scrollHeight;
      }

      var providerSelect = document.getElementById('barkley-provider');
      var modelSelect = document.getElementById('barkley-model');
      if (providerSelect) {
        providerSelect.addEventListener('change', function () {
          var pk = providerSelect.value;
          var pp = PROVIDERS[pk];
          modelSelect.innerHTML = pp.models.map(function (m) {
            return '<option value="' + m + '">' + m + '</option>';
          }).join('');
        });
      }
      var saveBtn = document.getElementById('barkley-save-settings');
      if (saveBtn) {
        saveBtn.addEventListener('click', function () {
          var keyEl = document.getElementById('barkley-key');
          var newCfg = {
            provider: providerSelect ? providerSelect.value : 'openrouter',
            model: modelSelect ? modelSelect.value : PROVIDERS.openrouter.defaultModel,
            key: keyEl ? keyEl.value.trim() : ''
          };
          saveConfig(newCfg);
          var panel = document.getElementById('barkley-settings-panel');
          if (panel) panel.remove();
          renderMessage(t('bot.modelSaved'), 'bot');
          updateMeta();
        });
      }
    }

    function rotateTip() {
      tipIndex = (tipIndex + 1) % TIPS.length;
      var thinking = document.getElementById('barkley-thinking');
      if (thinking) thinking.remove();
      renderMessage(t(TIPS[tipIndex]), 'bot');
    }

    var dismissed = false;
    try { dismissed = sessionStorage.getItem('piaoshu-bot-dismissed') === '1'; } catch (e) {}
    if (dismissed) {
      bot.hidden = true;
      return;
    }

    var delay = global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2200;
    setTimeout(function () {
      if (U.isMobile()) return;
      bot.hidden = false;
      updateMeta();
    }, delay);

    bot.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bot]');
      if (!btn) return;
      var action = btn.getAttribute('data-bot');
      if (action === 'close') {
        bot.hidden = true;
        try { sessionStorage.setItem('piaoshu-bot-dismissed', '1'); } catch (e) {}
      } else if (action === 'next') {
        rotateTip();
      } else if (action === 'settings') {
        showSettings();
      }
    });

    if (sendBtn) sendBtn.addEventListener('click', handleSend);
    if (inputEl) {
      inputEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      });
    }

    document.addEventListener('langchange', function () {
      var greeting = logEl ? logEl.querySelector('.barkley__bubble--bot') : null;
      if (greeting && greeting.dataset.i18n === 'bot.greeting') {
        greeting.textContent = t('bot.greeting');
      }
      updateMeta();
    });
  }

  /* ------------------------------------------------------------------
     移动端标记 & 深链
     ------------------------------------------------------------------ */
  function syncMobileFlag() {
    document.body.classList.toggle('is-mobile', U.isMobile());
  }

  function deepLink() {
    var hash = (location.hash || '').replace(/^#\/?/, '');
    if (!hash) return;

    // 单件作品深链：/#work/<id>
    if (hash.indexOf('work/') === 0) {
      var wid = hash.slice(5);
      try { wid = decodeURIComponent(wid); } catch (e) {}
      setTimeout(function () {
        if (global.WORKS && WORKS.openById) WORKS.openById(wid);
      }, 420);
      return;
    }

    // 单部著述深链：/#book/<id>
    if (hash.indexOf('book/') === 0) {
      var bid = hash.slice(5);
      try { bid = decodeURIComponent(bid); } catch (e) {}
      setTimeout(function () {
        if (global.BOOKS && BOOKS.openById) BOOKS.openById(bid);
      }, 420);
      return;
    }

    // 报价窗口深链：/#pricing 或 /#pricing/<plan-id>（直接选中某个套餐）
    if (hash === 'pricing' || hash.indexOf('pricing/') === 0) {
      var pid = hash.indexOf('pricing/') === 0 ? hash.slice(8) : '';
      try { pid = decodeURIComponent(pid); } catch (e) {}
      setTimeout(function () {
        if (global.BIZ && BIZ.openPlan) BIZ.openPlan(pid);
        else WM.open('pricing');
      }, 420);
      return;
    }

    var node = document.getElementById('window-' + hash);
    if (node) setTimeout(function () { WM.open(hash); }, 420);
  }

  /* ------------------------------------------------------------------
     启动
     ------------------------------------------------------------------ */
  function start() {
    I18N.init();

    // 开局先把非主窗口全部标记为关闭，避免任何一帧露出来
    U.$$('.windows-layer > .win9x-window').forEach(function (n) {
      if (n.id !== 'window-main') n.hidden = true;
    });
    WM.init();
    TASKBAR.init();
    WORKS.init();
    if (global.BOOKS) BOOKS.init();
    if (global.BIZ) BIZ.init();
    if (global.WELCOME) WELCOME.init();

    bindOpeners();
    bindKeyboard();
    bindShutdown();
    initBot();
    syncMobileFlag();
    deepLink();
    window.addEventListener('resize', U.debounce(syncMobileFlag, 150));

    runBoot();

    // 告诉 CSS/调试：脚本已接管
    document.documentElement.classList.add('js-ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  /* ---- C 互链：另一站点三态（正常 / 加载 / 错误） ----
   * 纯本地可观测反馈：只认 blur/pagehide 为“已打开”；3000ms 兜底；离线变体；
   * 重试走同一 <a>；不注册 keydown，Esc 仍只由窗口管理器关窗。
   */
  (function () {
    'use strict';

    var TIMEOUT = 3000;
    var active = null;

    function tr(key, fallback) {
      var P = global.Piaoshu;
      if (P && P.i18n && P.i18n.t) return P.i18n.t(key, null, fallback);
      if (global.I18N && global.I18N.t) return global.I18N.t(key);
      return fallback;
    }

    function ctxOf(link) {
      var row = link.closest ? link.closest('.contact-list__row--sister') : null;
      if (!row) row = link.parentNode && link.parentNode.parentNode;
      var note = row ? row.querySelector('.sister-note') : null;
      return {
        link: link,
        note: note,
        noteFallback: note ? note.textContent : '',
        alert: row ? row.querySelector('.sister-alert') : null,
        body: row ? row.querySelector('.sister-alert__body') : null,
        retry: row ? row.querySelector('[data-sister-retry]') : null,
        timer: null
      };
    }

    function restore(c) {
      c.link.classList.remove('is-opening');
      c.link.removeAttribute('aria-busy');
      if (c.note) c.note.textContent = tr('contact.sisterNote', c.noteFallback);
    }

    function clearActive() {
      if (!active) return;
      clearTimeout(active.timer);
      restore(active);
      active = null;
    }

    function fail(c) {
      clearTimeout(c.timer);
      restore(c);
      var offline = (typeof navigator !== 'undefined' && navigator.onLine === false);
      if (c.body) {
        c.body.textContent = offline
          ? tr('contact.sisterErrorOffline', 'Your device appears offline; the link may not open.')
          : tr('contact.sisterError', 'If your browser blocked the pop-up, try again or copy the link manually. This site cannot check whether the other site is online.');
      }
      if (c.alert) c.alert.hidden = false;
      if (active === c) active = null;
    }

    function opening(c) {
      clearActive();
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        fail(c);
        return;
      }
      active = c;
      c.link.classList.add('is-opening');
      c.link.setAttribute('aria-busy', 'true');
      if (c.alert) c.alert.hidden = true;
      if (c.note) c.note.textContent = tr('contact.sisterOpening', 'Opening external site…');
      c.timer = setTimeout(function () {
        if (active === c) fail(c);
      }, TIMEOUT);
    }

    function opened() {
      if (!active) return;
      var c = active;
      clearTimeout(c.timer);
      restore(c);
      active = null;
    }

    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var retry = t.closest('[data-sister-retry]');
      if (retry) {
        var row = retry.closest('.contact-list__row--sister') || retry.parentNode.parentNode;
        var retryLink = row && row.querySelector('[data-sister-link]');
        if (retryLink) opening(ctxOf(retryLink));
        return;
      }
      var link = t.closest('[data-sister-link]');
      if (link) opening(ctxOf(link));
    }, false);

    window.addEventListener('blur', opened, false);
    window.addEventListener('pagehide', opened, false);
  })();

})(window);
