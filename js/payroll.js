/* ==========================================================================
   payroll.js — Payroll.xls 数据驱动渲染
   --------------------------------------------------------------------------
   数据源：data/payroll.json（结构见该文件顶部的 meta）
   渲染目标：#payroll-tbody / #payroll-sum / #payroll-updated / #payroll-formula

   设计要点
   - 用 DOM API 逐节点构建，不拼 innerHTML：钱包地址来自外部数据，必须避免
     XSS。所有文本一律走 textContent。
   - 三级降级：远程 endpoint（可选）→ 本地 data/payroll.json → 保留 HTML
     里已有的静态行，保证 JS 失效时表格依然可读。
   - 排序、合计、状态徽章全部由数据推导，页面里不再写死任何一个数字。
   ========================================================================== */

(function (global) {
  'use strict';

  var P = global.Piaoshu = global.Piaoshu || {};

  /* 想把表格接到真实分红接口时，改这一行即可。
     期望返回同样结构的 JSON；留空则只读本地文件。 */
  var REMOTE_SOURCE = '';

  var LOCAL_SOURCE = 'data/payroll.json';

  /* 状态 -> 展示文案 + 徽章修饰类 */
  var STATUS_MAP = {
    'paid':     { label: 'paid',     cls: 'is-paid' },
    'pending':  { label: 'pending',  cls: 'is-pending' },
    'rejected': { label: 'rejected', cls: 'is-rejected' },
    'clock-in': { label: 'clock in', cls: 'is-clockin' }
  };

  var FALLBACK_STATUS = { label: 'unknown', cls: 'is-unknown' };

  var Payroll = {
    els: {},
    meta: null,
    rows: [],
    sortKey: null,
    sortDir: 1,
    loaded: false
  };

  /* ------------------------------------------------------------------ 工具 -- */

  function fmtSol(value) {
    if (value === null || value === undefined || value === '') return '—';
    var n = Number(value);
    if (!isFinite(n)) return '—';
    return n.toFixed(2);
  }

  function fmtUpdated(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var pad = function (v) { return v < 10 ? '0' + v : String(v); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
           ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function sumPaid(rows) {
    var total = 0;
    rows.forEach(function (r) {
      var n = Number(r.sol);
      if (isFinite(n)) total += n;
    });
    return total;
  }

  /* -------------------------------------------------------------- 渲染 ---- */

  function makeStatusBadge(status) {
    var info = STATUS_MAP[status] || FALLBACK_STATUS;
    var wrap = document.createElement('span');
    wrap.className = 'excel__status ' + info.cls;

    var dot = document.createElement('i');
    dot.className = 'excel__dot';
    dot.setAttribute('aria-hidden', 'true');

    wrap.appendChild(dot);
    wrap.appendChild(document.createTextNode(info.label));
    return wrap;
  }

  function makeRow(item, index) {
    var tr = document.createElement('tr');
    tr.className = 'excel__row';

    // 序号
    var tdIndex = document.createElement('td');
    tdIndex.className = 'excel__cell excel__cell--num';
    tdIndex.textContent = String(index + 1);

    // 钱包
    var tdWallet = document.createElement('td');
    tdWallet.className = 'excel__cell excel__cell--wallet';
    tdWallet.textContent = item.wallet || '—';
    if (item.tx) {
      tdWallet.title = 'tx ' + item.tx;
      tdWallet.classList.add('has-tx');
    }

    // 角色
    var tdRole = document.createElement('td');
    tdRole.className = 'excel__cell';
    tdRole.textContent = item.role || '—';

    // 金额
    var tdSol = document.createElement('td');
    tdSol.className = 'excel__cell excel__cell--num';
    tdSol.textContent = fmtSol(item.sol);
    if (item.sol === null || item.sol === undefined) {
      tdSol.classList.add('is-empty');
    }

    // 状态
    var tdStatus = document.createElement('td');
    tdStatus.className = 'excel__cell';
    tdStatus.appendChild(makeStatusBadge(item.status));

    tr.appendChild(tdIndex);
    tr.appendChild(tdWallet);
    tr.appendChild(tdRole);
    tr.appendChild(tdSol);
    tr.appendChild(tdStatus);
    return tr;
  }

  function makeTotalRow(total, label) {
    var tr = document.createElement('tr');
    tr.className = 'excel__row excel__row--total';

    var cells = ['', 'TOTAL', '', fmtSol(total), label || 'weekly'];
    cells.forEach(function (text, i) {
      var td = document.createElement('td');
      td.className = 'excel__cell';
      if (i === 3) td.classList.add('excel__cell--num');
      td.textContent = text;
      tr.appendChild(td);
    });
    return tr;
  }

  function render() {
    var tbody = Payroll.els.tbody;
    if (!tbody) return;

    var rows = Payroll.rows.slice();
    if (Payroll.sortKey) {
      rows = sortRows(rows, Payroll.sortKey, Payroll.sortDir);
    }

    var frag = document.createDocumentFragment();
    rows.forEach(function (item, i) {
      frag.appendChild(makeRow(item, i));
    });
    frag.appendChild(makeTotalRow(sumPaid(rows), Payroll.meta && Payroll.meta.label));

    tbody.textContent = '';
    tbody.appendChild(frag);

    updateChrome(rows);
    Payroll.loaded = true;
  }

  function sortRows(rows, key, dir) {
    var copy = rows.slice();
    copy.sort(function (a, b) {
      var av = a[key];
      var bv = b[key];

      // 空值永远沉底，不随排序方向翻转
      var aEmpty = av === null || av === undefined || av === '';
      var bEmpty = bv === null || bv === undefined || bv === '';
      if (aEmpty && bEmpty) return 0;
      if (aEmpty) return 1;
      if (bEmpty) return -1;

      if (key === 'sol') {
        return (Number(av) - Number(bv)) * dir;
      }
      return String(av).localeCompare(String(bv), 'en', { numeric: true }) * dir;
    });
    return copy;
  }

  function updateChrome(rows) {
    var total = sumPaid(rows);

    if (Payroll.els.sum) {
      Payroll.els.sum.textContent = 'Sum: ' + fmtSol(total) + ' SOL';
    }

    if (Payroll.els.updated) {
      var meta = Payroll.meta || {};
      Payroll.els.updated.textContent = meta.epoch
        ? 'Ep ' + meta.epoch + ' · ' + fmtUpdated(meta.updatedAt)
        : fmtUpdated(meta.updatedAt);
    }

    if (Payroll.els.formula) {
      // Excel 的区间是数据行 + 1（表头占第 1 行）
      var last = rows.length + 1;
      Payroll.els.formula.textContent = '=SUM(D2:D' + last + ')';
    }

    if (Payroll.els.meta) {
      var m = Payroll.meta || {};
      Payroll.els.meta.textContent = m.label || '';
    }

    // 表头排序指示
    if (Payroll.els.head) {
      var ths = Payroll.els.head.querySelectorAll('th[data-sort]');
      Array.prototype.forEach.call(ths, function (th) {
        var active = th.getAttribute('data-sort') === Payroll.sortKey;
        th.classList.toggle('is-sorted', active);
        th.classList.toggle('is-sorted-desc', active && Payroll.sortDir === -1);
        if (active) {
          th.setAttribute('aria-sort', Payroll.sortDir === 1 ? 'ascending' : 'descending');
        } else {
          th.removeAttribute('aria-sort');
        }
      });
    }
  }

  /* -------------------------------------------------------------- 数据 ---- */

  function normalize(payload) {
    if (!payload) return null;
    var holders = payload.holders || payload.rows || [];
    if (!Array.isArray(holders)) return null;
    return {
      meta: payload.meta || {},
      holders: holders.map(function (h) {
        return {
          wallet: h.wallet || h.holder || h.address || '',
          role: h.role || '',
          sol: h.sol === undefined ? null : h.sol,
          status: h.status || 'pending',
          tx: h.tx || null
        };
      })
    };
  }

  function fetchJSON(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function load() {
    setBusy(true);
    var sources = REMOTE_SOURCE ? [REMOTE_SOURCE, LOCAL_SOURCE] : [LOCAL_SOURCE];

    var attempt = function (i) {
      if (i >= sources.length) {
        showError();
        setBusy(false);
        return;
      }
      fetchJSON(sources[i])
        .then(function (payload) {
          var data = normalize(payload);
          if (!data) throw new Error('bad payload shape');
          Payroll.meta = data.meta;
          Payroll.rows = data.holders;
          render();
          setBusy(false);
        })
        .catch(function (err) {
          if (global.console && console.warn) {
            console.warn('[payroll] source failed:', sources[i], err.message);
          }
          attempt(i + 1);
        });
    };

    attempt(0);
  }

  function showError() {
    var tbody = Payroll.els.tbody;
    if (!tbody) return;
    // 保留一行可读提示，不让窗口变成空白
    if (tbody.children.length && tbody.querySelector('.excel__row--total')) {
      return; // 已有数据，静默保留旧内容
    }
    var tr = document.createElement('tr');
    tr.className = 'excel__row';
    var td = document.createElement('td');
    td.className = 'excel__cell is-empty';
    td.colSpan = 5;
    td.textContent = 'Could not read data/payroll.json — check that the file exists and is served over HTTP.';
    tr.appendChild(td);
    tbody.textContent = '';
    tbody.appendChild(tr);

    if (Payroll.els.sum) Payroll.els.sum.textContent = 'Sum: — SOL';
  }

  function setBusy(busy) {
    if (Payroll.els.reload) {
      Payroll.els.reload.disabled = busy;
      Payroll.els.reload.textContent = busy ? '↻ loading…' : '↻ reload';
    }
  }

  /* -------------------------------------------------------------- 绑定 ---- */

  function bindSort() {
    var head = Payroll.els.head;
    if (!head) return;
    head.addEventListener('click', function (e) {
      var th = e.target.closest ? e.target.closest('th[data-sort]') : null;
      if (!th) return;
      var key = th.getAttribute('data-sort');
      if (key === 'index') return; // 序号就是原始顺序，不参与排序

      if (Payroll.sortKey === key) {
        Payroll.sortDir = Payroll.sortDir === 1 ? -1 : 1;
      } else {
        Payroll.sortKey = key;
        Payroll.sortDir = 1;
      }
      render();
    });
  }

  function bindReload() {
    if (!Payroll.els.reload) return;
    Payroll.els.reload.addEventListener('click', function () {
      load();
    });
  }

  /* -------------------------------------------------------------- 初始化 -- */

  Payroll.init = function () {
    var root = document.getElementById('window-payroll');
    if (!root) return Payroll;

    Payroll.els = {
      root: root,
      tbody: root.querySelector('#payroll-tbody'),
      head: root.querySelector('.excel__row--head'),
      sum: root.querySelector('#payroll-sum'),
      updated: root.querySelector('#payroll-updated'),
      formula: root.querySelector('#payroll-formula'),
      meta: root.querySelector('#payroll-meta'),
      reload: root.querySelector('#payroll-reload')
    };

    bindSort();
    bindReload();
    load();
    return Payroll;
  };

  Payroll.load = load;
  Payroll.render = render;
  Payroll.sumPaid = sumPaid;

  P.Payroll = Payroll;
})(window);
