/* ==========================================================================
   status.js — Status.exe 系统监视器
   --------------------------------------------------------------------------
   "所有信息的展示" 的落点：把整个项目的数据摊开成一块监视面板墙。

   数据源（与 payroll.js 同样的降级思路）：
     1. REMOTE_SOURCE        —— 自建接口
     2. data/status.json     —— 本地静态文件
     3. 面板骨架里的占位值   —— 保底，永远不出现空白窗口

   渲染目标：#status-grid

   设计要点
   - 全部 DOM API 构建，不拼 innerHTML。钱包地址 / 日志文本都来自数据文件，
     一律走 textContent。
   - 七个面板：NETWORK / SHIFT / PAYROLL / TOKEN / DISTRIBUTION / ROADMAP / ACTIVITY
   - 有一个轻量 ticker 让数字缓慢变化（slot 递增、延迟抖动、TPS 波动），
     页面切到后台自动暂停，回来再续。
   ========================================================================== */

(function (global) {
  'use strict';

  var P = global.Piaoshu = global.Piaoshu || {};

  /* ---------------------------------------------------------- 数据源配置 -- */

  /* 自建接口。返回结构同 data/status.json；留空则只读本地文件。 */
  var REMOTE_SOURCE = '';
  var LOCAL_SOURCE = 'data/status.json';

  /* ticker 间隔（ms）。演示用，不做成实时轮询。 */
  var TICK_MS = 1400;

  var Status = {
    els: {},
    data: null,
    loaded: false,
    timer: null,
    tick: 0
  };

  /* ------------------------------------------------------------------ 工具 -- */

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function num(value, digits) {
    var n = Number(value);
    if (!isFinite(n)) return '—';
    return digits === undefined ? String(n) : n.toFixed(digits);
  }

  function group(value) {
    var n = Number(value);
    if (!isFinite(n)) return '—';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pad2(v) { return v < 10 ? '0' + v : String(v); }

  /** i18n 桥接：字典未加载时用英文兜底，保证首屏与无字典环境都可读。 */
  function txt(key, fallback) {
    return (P.i18n && P.i18n.t) ? P.i18n.t(key, undefined, fallback) : fallback;
  }

  /** 取 data 展示文本的双语值：zh 用 fieldZh，否则用 field（英文原值）。 */
  function D(obj, field, fallback) {
    if (!obj) return fallback;
    var lang = (P.i18n && P.i18n.lang) || 'en';
    var v = (lang === 'zh') ? obj[field + 'Zh'] : obj[field];
    return (v === undefined || v === null || v === '') ? fallback : v;
  }

  function fmtStamp(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()) +
           ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ' UTC';
  }

  /** 截断长地址；短名完整保留（同 payroll.js 的规则） */
  function shorten(addr, head, tail) {
    if (!addr) return '—';
    head = head === undefined ? 4 : head;
    tail = tail === undefined ? 4 : tail;
    if (addr.length <= head + tail + 3) return addr;
    return addr.slice(0, head) + '…' + addr.slice(-tail);
  }

  /** 秒 -> "78d 06:41" */
  function fmtDuration(ms) {
    if (!isFinite(ms) || ms < 0) return '—';
    var total = Math.floor(ms / 1000);
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var mins = Math.floor((total % 3600) / 60);
    return days + 'd ' + pad2(hours) + ':' + pad2(mins);
  }

  /* ------------------------------------------------------------- 面板骨架 -- */

  /**
   * 生成一个面板外壳。
   * span 为栅格跨列数（1 / 2 / 4），tone 控制强调色（cyan / pink / purple）。
   */
  function makePanel(title, opts) {
    opts = opts || {};
    var root = el('section', 'status-panel');
    if (opts.span && opts.span > 1) root.classList.add('status-panel--span' + opts.span);
    if (opts.tone) root.classList.add('status-panel--' + opts.tone);

    var head = el('header', 'status-panel__head');

    var dot = el('span', 'status-panel__dot');
    dot.setAttribute('aria-hidden', 'true');

    head.appendChild(dot);
    head.appendChild(el('h3', 'status-panel__title', title));

    if (opts.badge) head.appendChild(el('span', 'status-panel__badge', opts.badge));
    root.appendChild(head);

    var body = el('div', 'status-panel__body');
    root.appendChild(body);

    return { root: root, body: body, head: head };
  }

  /** 键值对列表。items: [{k, v, id, mono}] */
  function kvList(items) {
    var dl = el('dl', 'status-kv');
    items.forEach(function (item) {
      var row = el('div', 'status-kv__row');
      row.appendChild(el('dt', 'status-kv__k', item.k));

      var dd = el('dd', 'status-kv__v');
      if (item.mono) dd.classList.add('is-mono');
      if (item.id) dd.id = item.id;
      dd.textContent = item.v === undefined || item.v === null ? '—' : String(item.v);
      row.appendChild(dd);

      dl.appendChild(row);
    });
    return dl;
  }

  /** 进度条。返回 {root, fill} 方便后续更新 */
  function makeBar(pct, opts) {
    opts = opts || {};
    var root = el('div', 'status-bar');
    if (opts.tone) root.classList.add('status-bar--' + opts.tone);

    var fill = el('i', 'status-bar__fill');
    fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    root.appendChild(fill);

    return { root: root, fill: fill };
  }

  /* ------------------------------------------------------------- 折线图 ---- */

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      node.setAttribute(k, attrs[k]);
    });
    return node;
  }

  /**
   * 迷你折线图。数值单位是毫秒，纵轴按 min/max 自适应。
   * 只画 polyline + 末端高亮点，够用且没有依赖。
   */
  function makeSpark(values, width, height) {
    var w = width || 240;
    var h = height || 48;
    var pad = 3;

    var svg = svgEl('svg', {
      class: 'status-spark',
      viewBox: '0 0 ' + w + ' ' + h,
      preserveAspectRatio: 'none',
      role: 'img'
    });

    var lo = Math.min.apply(null, values);
    var hi = Math.max.apply(null, values);
    var span = hi - lo || 1;

    var stepX = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
    var points = values.map(function (v, i) {
      var x = pad + i * stepX;
      var y = h - pad - ((v - lo) / span) * (h - pad * 2);
      return { x: x, y: y };
    });

    // 面积填充
    var areaD = 'M' + points[0].x + ',' + (h - pad) +
      points.map(function (p) { return ' L' + p.x + ',' + p.y; }).join('') +
      ' L' + points[points.length - 1].x + ',' + (h - pad) + ' Z';
    svg.appendChild(svgEl('path', { class: 'status-spark__area', d: areaD }));

    // 折线
    var lineD = points.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p.x + ',' + p.y;
    }).join(' ');
    svg.appendChild(svgEl('path', { class: 'status-spark__line', d: lineD }));

    // 末端点
    var last = points[points.length - 1];
    svg.appendChild(svgEl('circle', {
      class: 'status-spark__tip',
      cx: last.x, cy: last.y, r: 2.2
    }));

    return svg;
  }

  /* ------------------------------------------------------------ 面板构建 -- */

  function buildNetwork(d) {
    var net = d.network || {};
    var p = makePanel(txt('panel.network', 'NETWORK'), { span: 2, badge: net.cluster || 'mainnet' });

    var grid = el('div', 'status-network');
    var left = el('div', 'status-network__kv');

    left.appendChild(kvList([
      { k: txt('net.chain', 'chain'),    v: net.chain || '—' },
      { k: txt('net.slot', 'slot'),     v: group(net.slot), id: 'st-slot', mono: true },
      { k: txt('net.epoch', 'epoch'),   v: net.epoch === undefined ? '—' : String(net.epoch), id: 'st-epoch' },
      { k: txt('net.blockHeight', 'height'), v: group(net.blockHeight), id: 'st-height', mono: true },
      { k: txt('net.tps', 'tps'),       v: group(net.tps), id: 'st-tps', mono: true },
      { k: txt('net.finality', 'finality'), v: net.finality || '—' }
    ]));

    var right = el('div', 'status-network__chart');
    var lat = Array.isArray(net.latency) && net.latency.length > 1
      ? net.latency.slice() : [40, 40];

    var latRow = el('div', 'status-network__lat');
    latRow.appendChild(el('span', 'status-network__lat-label', txt('net.rpcLatency', 'RPC LATENCY')));
    var latVal = el('span', 'status-network__lat-val', num(lat[lat.length - 1]) + ' ms');
    latVal.id = 'st-latency';
    latRow.appendChild(latVal);
    right.appendChild(latRow);

    var spark = makeSpark(lat, 260, 54);
    spark.id = 'st-spark';
    right.appendChild(spark);

    var epochWrap = el('div', 'status-network__epoch');
    var epochTop = el('div', 'status-network__epoch-top');
    epochTop.appendChild(el('span', '', txt('net.epoch', 'epoch') + ' ' + (net.epoch === undefined ? '—' : net.epoch) + ' ' + txt('panel.progress', 'progress')));
    var epochPct = el('span', 'is-mono', Math.round((net.epochProgress || 0) * 100) + '%');
    epochPct.id = 'st-epoch-pct';
    epochTop.appendChild(epochPct);
    epochWrap.appendChild(epochTop);

    var bar = makeBar((net.epochProgress || 0) * 100, { tone: 'cyan' });
    bar.fill.id = 'st-epoch-bar';
    epochWrap.appendChild(bar.root);
    right.appendChild(epochWrap);

    grid.appendChild(left);
    grid.appendChild(right);
    p.body.appendChild(grid);
    return p.root;
  }

  function buildShift(d) {
    var s = d.shift || {};
    var p = makePanel(txt('panel.shift', 'SHIFT CLOCK'), { span: 1, tone: 'pink', badge: s.badge || 'EMP' });

    var clock = el('div', 'status-clock');
    var up = el('strong', 'status-clock__value', '—');
    up.id = 'st-uptime';
    clock.appendChild(up);
    clock.appendChild(el('span', 'status-clock__label', txt('shift.onShift', 'on shift, non-stop')));
    p.body.appendChild(clock);

    var now = el('div', 'status-clock__now');
    now.appendChild(el('span', 'status-clock__now-label', txt('shift.local', 'local')));
    var nowVal = el('span', 'status-clock__now-val', '--:--:--');
    nowVal.id = 'st-now';
    now.appendChild(nowVal);
    p.body.appendChild(now);

    p.body.appendChild(kvList([
      { k: txt('shift.station', 'station'), v: D(s, 'station', '—') },
      { k: txt('shift.mood', 'mood'),    v: D(s, 'mood', '—') },
      { k: txt('shift.breaks', 'breaks'), v: s.breaksTaken === undefined ? '—' : String(s.breaksTaken) },
      { k: txt('shift.since', 'since'), v: fmtStamp(s.clockedInAt) }
    ]));

    return p.root;
  }

  function buildPayroll(d) {
    var pay = d.payroll || {};
    var p = makePanel(txt('panel.payroll', 'PAYROLL'), { span: 1, tone: 'cyan', badge: 'ep ' + (pay.epoch === undefined ? '—' : pay.epoch) });

    var total = Number(pay.totalSol) || 0;
    var paid = Number(pay.paidSol) || 0;
    var pct = total > 0 ? (paid / total) * 100 : 0;

    var big = el('div', 'status-big');
    big.appendChild(el('strong', 'status-big__value', num(paid, 2)));
    big.appendChild(el('span', 'status-big__unit', txt('pay.paid', 'paid') + ' SOL'));
    p.body.appendChild(big);

    var bar = makeBar(pct, { tone: 'green' });
    p.body.appendChild(bar.root);

    var legend = el('div', 'status-legend');
    legend.appendChild(el('span', 'status-legend__item', Math.round(pct) + '% ' + txt('pay.settled', 'settled')));
    legend.appendChild(el('span', 'status-legend__item', num(pay.pendingSol, 2) + ' ' + txt('pay.pending', 'pending')));
    p.body.appendChild(legend);

    p.body.appendChild(kvList([
      { k: txt('pay.thisEpoch', 'this epoch'), v: num(total, 2) + ' SOL' },
      { k: txt('pay.lifetime', 'lifetime'),   v: num(pay.lifetimeSol, 2) + ' SOL' },
      { k: txt('pay.recipients', 'recipients'), v: pay.recipients === undefined ? '—' : String(pay.recipients) },
      { k: txt('pay.cutoff', 'cutoff'),     v: D(pay, 'cutoff', '—') }
    ]));

    return p.root;
  }

  function buildToken(d) {
    var t = d.token || {};
    var p = makePanel(txt('panel.token', 'TOKEN'), { span: 2, badge: t.standard || 'SPL' });

    var top = el('div', 'status-token__top');
    var nameWrap = el('div', 'status-token__name');
    nameWrap.appendChild(el('strong', 'status-token__symbol', t.symbol || '—'));
    nameWrap.appendChild(el('span', 'status-token__full', t.name || ''));
    top.appendChild(nameWrap);

    var supplyWrap = el('div', 'status-token__supply');
    supplyWrap.appendChild(el('span', 'status-token__supply-label', txt('token.supply', 'SUPPLY')));
    supplyWrap.appendChild(el('strong', 'status-token__supply-val', group(t.supply)));
    top.appendChild(supplyWrap);
    p.body.appendChild(top);

    var mintRow = el('div', 'status-mint');
    mintRow.appendChild(el('span', 'status-mint__label', txt('token.mint', 'MINT')));
    var mintCode = el('code', 'status-mint__value', t.mint || '—');
    mintCode.id = 'st-mint';
    mintRow.appendChild(mintCode);

    var copyBtn = el('button', 'status-mint__copy', txt('ca.copy', 'copy'));
    copyBtn.type = 'button';
    copyBtn.setAttribute('data-copy', '#st-mint');
    mintRow.appendChild(copyBtn);
    p.body.appendChild(mintRow);

    p.body.appendChild(kvList([
      { k: txt('token.decimals', 'decimals'), v: t.decimals === undefined ? '—' : String(t.decimals) },
      { k: txt('token.holders', 'holders'),  v: group(t.holders) },
      { k: txt('token.created', 'created'),  v: t.created || '—' }
    ]));

    return p.root;
  }

  function buildDistribution(d) {
    var holders = Array.isArray(d.holders) ? d.holders : [];
    var p = makePanel(txt('panel.distribution', 'HOLDER DISTRIBUTION'), { span: 2, badge: txt('panel.top', 'top') + ' ' + holders.length });

    var total = 0;
    holders.forEach(function (h) {
      var n = Number(h.sol);
      if (isFinite(n)) total += n;
    });
    if (!total) total = 1;

    var list = el('div', 'status-hbars');

    holders.forEach(function (h) {
      var share = (Number(h.sol) || 0) / total;

      var row = el('div', 'status-hbar');
      row.classList.add('is-' + (h.status || 'unknown'));

      var label = el('span', 'status-hbar__label', shorten(h.wallet, 8, 4));
      label.title = (h.wallet || '') + ' · ' + D(h, 'role', h.role || '');
      row.appendChild(label);

      var track = el('span', 'status-hbar__track');
      var fill = el('i', 'status-hbar__fill');
      fill.style.width = Math.max(share * 100, share > 0 ? 1.5 : 0) + '%';
      track.appendChild(fill);
      row.appendChild(track);

      var val = el('span', 'status-hbar__val', (share * 100).toFixed(1) + '%');
      row.appendChild(val);

      list.appendChild(row);
    });

    p.body.appendChild(list);
    return p.root;
  }

  function buildRoadmap(d) {
    var phases = Array.isArray(d.roadmap) ? d.roadmap : [];
    var p = makePanel(txt('panel.roadmap', 'ROADMAP'), { span: 4, badge: phases.length + ' ' + txt('panel.phases', 'phases') });

    var strip = el('ol', 'status-phases');

    phases.forEach(function (ph) {
      var li = el('li', 'status-phase');
      var prog = Math.max(0, Math.min(1, Number(ph.progress) || 0));
      if (prog >= 1) li.classList.add('is-done');
      else if (prog > 0) li.classList.add('is-active');

      var head = el('div', 'status-phase__head');
      head.appendChild(el('span', 'status-phase__no', 'P' + ph.phase));
      head.appendChild(el('span', 'status-phase__name', D(ph, 'name', ph.name || '—')));
      li.appendChild(head);

      var bar = makeBar(prog * 100, { tone: prog >= 1 ? 'green' : 'purple' });
      li.appendChild(bar.root);

      li.appendChild(el('span', 'status-phase__note',
        Math.round(prog * 100) + '% · ' + D(ph, 'note', ph.note || '')));

      strip.appendChild(li);
    });

    p.body.appendChild(strip);
    return p.root;
  }

  var TAG_CLASS = {
    PAID: 'is-paid',
    CLOCK: 'is-clock',
    SYNC: 'is-sync',
    WARN: 'is-warn',
    NOTE: 'is-note'
  };

  function buildActivity(d) {
    var entries = Array.isArray(d.activity) ? d.activity : [];
    var p = makePanel(txt('panel.activity', 'ACTIVITY LOG'), { span: 4, badge: entries.length + ' ' + txt('panel.events', 'events') });

    var feed = el('ul', 'status-feed');

    entries.forEach(function (item, i) {
      var li = el('li', 'status-feed__row');
      if (i === 0) li.classList.add('is-latest');

      li.appendChild(el('time', 'status-feed__time', item.time || '--:--'));

      var tag = el('span', 'status-feed__tag', item.tag || txt('activity.info', 'INFO'));
      tag.classList.add(TAG_CLASS[item.tag] || 'is-note');
      li.appendChild(tag);

      li.appendChild(el('span', 'status-feed__text', D(item, 'text', item.text || '')));
      feed.appendChild(li);
    });

    p.body.appendChild(feed);
    return p.root;
  }

  /* -------------------------------------------------------------- 渲染 ---- */

  function render(data) {
    var grid = Status.els.grid;
    if (!grid) return;

    var frag = document.createDocumentFragment();
    frag.appendChild(buildNetwork(data));
    frag.appendChild(buildShift(data));
    frag.appendChild(buildPayroll(data));
    frag.appendChild(buildToken(data));
    frag.appendChild(buildDistribution(data));
    frag.appendChild(buildRoadmap(data));
    frag.appendChild(buildActivity(data));

    grid.textContent = '';
    grid.appendChild(frag);

    Status.data = data;
    Status.loaded = true;

    cacheLiveEls();
    syncMainStats(data);
    updateClock();
    updateChrome();
    startTicker();
  }

  /** ticker 要改的节点，渲染完统一取一次 */
  function cacheLiveEls() {
    Status.els.slot = document.getElementById('st-slot');
    Status.els.tps = document.getElementById('st-tps');
    Status.els.latency = document.getElementById('st-latency');
    Status.els.spark = document.getElementById('st-spark');
    Status.els.uptime = document.getElementById('st-uptime');
    Status.els.now = document.getElementById('st-now');
    Status.els.height = document.getElementById('st-height');
  }

  function updateChrome() {
    var meta = (Status.data && Status.data.meta) || {};
    if (Status.els.source) {
      // DEMO FEED 是锁文案：mode=demo 时必须保留 DEMO 字样，双语两版均带样例口径。
      var label = meta.mode === 'demo'
        ? txt('demo.status', 'DEMO FEED · sample data')
        : (meta.source || 'local');
      Status.els.source.textContent = label;
      Status.els.source.classList.toggle('is-demo', meta.mode === 'demo');
    }
    if (Status.els.updated) {
      Status.els.updated.textContent = fmtStamp(meta.generated);
    }
    if (Status.els.version) {
      Status.els.version.textContent = 'v' + (meta.version || '—');
    }
  }

  function updateClock() {
    var s = (Status.data && Status.data.shift) || {};
    var since = s.clockedInAt ? new Date(s.clockedInAt).getTime() : NaN;

    if (Status.els.uptime) {
      Status.els.uptime.textContent = isFinite(since)
        ? fmtDuration(Date.now() - since)
        : '—';
    }

    if (Status.els.now) {
      var d = new Date();
      Status.els.now.textContent =
        pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    }

    // 主窗口首屏的四格速读也跟着走
    var uptimeSlots = document.querySelectorAll('[data-stat="uptime"]');
    if (uptimeSlots.length && isFinite(since)) {
      var text = fmtDuration(Date.now() - since);
      Array.prototype.forEach.call(uptimeSlots, function (node) {
        node.textContent = text;
      });
    }
  }

  /**
   * 把关键数字同步到主窗口的 [data-stat] 占位。
   * 首屏那几个格子因此和 Status.exe 用的是同一份数据，不会对不上。
   */
  function syncMainStats(data) {
    var token = data.token || {};
    var pay = data.payroll || {};

    var values = {
      holders: group(token.holders),
      supply: group(token.supply),
      paid: num(pay.lifetimeSol, 2) + ' SOL',
      epoch: pay.epoch === undefined ? '—' : String(pay.epoch)
    };

    Object.keys(values).forEach(function (key) {
      var nodes = document.querySelectorAll('[data-stat="' + key + '"]');
      Array.prototype.forEach.call(nodes, function (node) {
        node.textContent = values[key];
      });
    });
  }

  /* ------------------------------------------------------------- ticker ---- */

  function jitter(base, spread) {
    return Math.max(0, base + (Math.random() - 0.5) * 2 * spread);
  }

  function tickOnce() {
    var net = (Status.data && Status.data.network) || {};
    Status.tick += 1;

    // slot 单调递增：每 tick 走 step ± 1
    var step = Number(net.slotStep) || 3;
    net.slot = (Number(net.slot) || 0) + step + Math.round(Math.random() * 2 - 1);
    if (Status.els.slot) Status.els.slot.textContent = group(net.slot);

    // block height 跟 slot 同向但更慢
    net.blockHeight = (Number(net.blockHeight) || 0) + Math.round(step * 0.6);
    if (Status.els.height) Status.els.height.textContent = group(net.blockHeight);

    // TPS 抖动
    net.tps = Math.round(jitter(Number(net.tps) || 3000, 120));
    if (Status.els.tps) Status.els.tps.textContent = group(net.tps);

    // 延迟序列滚动
    if (Array.isArray(net.latency) && net.latency.length) {
      var prev = net.latency[net.latency.length - 1];
      var next = Math.round(Math.max(18, Math.min(120, prev + (Math.random() - 0.5) * 16)));
      net.latency.push(next);
      if (net.latency.length > 24) net.latency.shift();

      if (Status.els.latency) Status.els.latency.textContent = next + ' ms';
      if (Status.els.spark && Status.els.spark.parentNode) {
        var fresh = makeSpark(net.latency, 260, 54);
        fresh.id = 'st-spark';
        Status.els.spark.parentNode.replaceChild(fresh, Status.els.spark);
        Status.els.spark = fresh;
      }
    }

    updateClock();
  }

  function startTicker() {
    stopTicker();
    Status.timer = global.setInterval(function () {
      if (document.hidden) return;   // 后台标签页不烧 CPU
      tickOnce();
    }, TICK_MS);
  }

  function stopTicker() {
    if (Status.timer) {
      global.clearInterval(Status.timer);
      Status.timer = null;
    }
  }

  /* -------------------------------------------------------------- 数据 ---- */

  function normalize(payload) {
    if (!payload || typeof payload !== 'object') return null;
    return {
      meta: payload.meta || {},
      network: payload.network || {},
      shift: payload.shift || {},
      token: payload.token || {},
      payroll: payload.payroll || {},
      holders: Array.isArray(payload.holders) ? payload.holders : [],
      activity: Array.isArray(payload.activity) ? payload.activity : [],
      roadmap: Array.isArray(payload.roadmap) ? payload.roadmap : []
    };
  }

  function fetchJSON(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function buildSources() {
    var sources = [];
    if (REMOTE_SOURCE) {
      sources.push({ name: 'remote', run: function () { return fetchJSON(REMOTE_SOURCE); } });
    }
    sources.push({ name: 'local', run: function () { return fetchJSON(LOCAL_SOURCE); } });
    return sources;
  }

  function load() {
    setBusy(true);
    var sources = buildSources();

    var attempt = function (i) {
      if (i >= sources.length) {
        showError();
        setBusy(false);
        return;
      }
      var source = sources[i];
      source.run()
        .then(function (payload) {
          var data = normalize(payload);
          if (!data || !data.token.symbol) throw new Error('empty payload');
          render(data);
          setBusy(false);
        })
        .then(null, function (err) {
          if (global.console && console.warn) {
            console.warn('[status] %s failed: %s', source.name, (err && err.message) || err);
          }
          attempt(i + 1);
        });
    };

    attempt(0);
  }

  function showError() {
    var grid = Status.els.grid;
    if (!grid) return;
    if (Status.loaded) return;  // 已有数据就静默保留

    var box = el('div', 'status-error');
    box.appendChild(el('strong', '', txt('status.errorTitle', 'Status.exe could not read data/status.json')));
    box.appendChild(el('span', '',
      txt('status.errorSub', 'Check that the file exists and the page is served over HTTP (not file://).')));
    grid.textContent = '';
    grid.appendChild(box);
  }

  function setBusy(busy) {
    if (Status.els.reload) {
      Status.els.reload.disabled = busy;
      Status.els.reload.textContent = busy
        ? txt('status.busy', '↻ loading…')
        : txt('status.refresh', '↻ refresh');
    }
  }

  /** 语言切换后按当前数据重建全部面板文案（render 内部 startTicker 幂等）。 */
  function reloadLabels() {
    if (Status.data) render(Status.data);
  }

  /* -------------------------------------------------------------- 初始化 -- */

  Status.init = function () {
    var root = document.getElementById('window-status');
    if (!root) return Status;

    Status.els = {
      root: root,
      grid: root.querySelector('#status-grid'),
      source: root.querySelector('#status-source'),
      updated: root.querySelector('#status-updated'),
      version: root.querySelector('#status-version'),
      reload: root.querySelector('#status-reload')
    };

    if (Status.els.reload) {
      Status.els.reload.addEventListener('click', function () { load(); });
    }

    // 页面重新可见时立刻补一次，避免回来看到停住的数字
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Status.loaded) tickOnce();
    });

    load();
    return Status;
  };

  Status.load = load;
  Status.render = render;
  Status.reloadLabels = reloadLabels;
  Status.stop = stopTicker;
  Status.config = { remote: REMOTE_SOURCE, local: LOCAL_SOURCE };

  P.Status = Status;
})(window);
