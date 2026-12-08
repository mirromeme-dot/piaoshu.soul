/* ==========================================================================
   payroll.js — Payroll.xls 数据驱动渲染
   --------------------------------------------------------------------------
   数据源优先级（逐级降级，任一层失败自动尝试下一层）：

     1. Solana RPC   —— 直接查链上持币，按占比折算本期分红
     2. REMOTE_SOURCE —— 自定义 HTTP 接口（自建索引器 / 后端）
     3. data/payroll.json —— 本地静态文件
     4. HTML 里已有的内容 —— 保底，页面永远不会变成空白

   渲染目标：#payroll-tbody / #payroll-sum / #payroll-updated / #payroll-formula

   设计要点
   - 用 DOM API 逐节点构建，不拼 innerHTML：钱包地址来自链上，必须避免
     XSS。所有文本一律走 textContent。
   - 排序、合计、状态徽章全部由数据推导，页面里不再写死任何一个数字。

   接到真实链上数据（3 步）
   ------------------------
     1. 把 SOLANA.mint 填成 $PIAOSHU 的 mint 地址
     2. 把 SOLANA.poolSol 填成本期要分的 SOL 总量
     3. 需要换 RPC 节点就改 SOLANA.rpc（公共节点有限流，生产建议用自己的）
   mint 留空则完全跳过链上查询，走本地 JSON —— 默认就是这个状态。
   ========================================================================== */

(function (global) {
  'use strict';

  var P = global.Piaoshu = global.Piaoshu || {};

  /** i18n 桥接：字典未就绪时用英文兜底。 */
  function txt(key, fallback) {
    return (P.i18n && P.i18n.t) ? P.i18n.t(key, undefined, fallback) : fallback;
  }

  /** 取 data 展示文本双语值。 */
  function D(obj, field, fallback) {
    if (!obj) return fallback;
    var lang = (P.i18n && P.i18n.lang) || 'en';
    var v = (lang === 'zh') ? obj[field + 'Zh'] : obj[field];
    return (v === undefined || v === null || v === '') ? fallback : v;
  }

  /* ---------------------------------------------------------- 数据源配置 -- */

  /* 自定义 HTTP 接口。返回结构同 data/payroll.json；留空则跳过。 */
  var REMOTE_SOURCE = '';

  var LOCAL_SOURCE = 'data/payroll.json';

  /* Solana 链上数据源 */
  var SOLANA = {
    // 公共节点，浏览器可直连但有速率限制；生产环境建议换成 Helius/QuickNode 等
    rpc: 'https://api.mainnet-beta.solana.com',
    // $PIAOSHU 的 mint 地址。留空 = 关闭链上查询。
    mint: '',
    // 本期分红池（SOL）。按持币占比分摊到每个 holder。
    poolSol: 0,
    // 取前 N 大持币账户
    limit: 20,
    // 是否把 token account 解析成真实钱包地址（多一次 RPC，但表格可读性好很多）
    resolveOwners: true,
    timeoutMs: 8000
  };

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

  /**
   * 截断过长的地址用于展示。
   * 只有真·链上地址（base58，32-44 字符）才需要截；
   * 本地数据里的 piaoshu.sol / ticket_holder_01 这类短名要完整保留，
   * 否则会变成 tick…r_01 这种谁也认不出的东西。
   */
  function shorten(addr) {
    if (!addr) return '—';
    if (addr.length <= 20) return addr;
    return addr.slice(0, 4) + '…' + addr.slice(-4);
  }

  /* ------------------------------------------------------- Solana RPC 层 -- */

  var B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

  /**
   * Base58 编码。用来把 token account 里的 owner 字节转成钱包地址。
   * 前导零字节各自编码成一个 '1'，其余部分按大端 base58 输出。
   * （曾经的写法把 digits 初始化成 [0]，导致全零输入多出一个 '1'。）
   */
  function bs58(bytes) {
    var zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros++;

    var digits = [];
    for (var i = zeros; i < bytes.length; i++) {
      var carry = bytes[i];
      for (var j = 0; j < digits.length; j++) {
        carry += digits[j] << 8;
        digits[j] = carry % 58;
        carry = (carry / 58) | 0;
      }
      while (carry > 0) {
        digits.push(carry % 58);
        carry = (carry / 58) | 0;
      }
    }

    var out = '';
    for (var k = 0; k < zeros; k++) out += '1';
    for (var q = digits.length - 1; q >= 0; q--) out += B58_ALPHABET.charAt(digits[q]);
    return out;
  }

  function b64ToBytes(b64) {
    var bin = global.atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /** 单次 JSON-RPC 调用，带超时。 */
  function rpc(method, params) {
    var ctrl = typeof global.AbortController !== 'undefined'
      ? new global.AbortController() : null;
    var timer = null;

    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: method, params: params })
    };
    if (ctrl) {
      opts.signal = ctrl.signal;
      timer = global.setTimeout(function () { ctrl.abort(); }, SOLANA.timeoutMs);
    }

    return global.fetch(SOLANA.rpc, opts).then(function (res) {
      if (timer) global.clearTimeout(timer);
      if (!res.ok) throw new Error('RPC HTTP ' + res.status);
      return res.json();
    }, function (err) {
      if (timer) global.clearTimeout(timer);
      throw new Error(err && err.name === 'AbortError' ? 'RPC timeout' : 'RPC unreachable');
    }).then(function (json) {
      if (json && json.error) {
        throw new Error('RPC ' + (json.error.message || 'error'));
      }
      return json ? json.result : null;
    });
  }

  /**
   * 从 getMultipleAccounts 的结果里提取 owner 地址。
   * SPL Token account 布局：mint[0..32] owner[32..64] amount[64..72]
   */
  function extractOwners(result, count) {
    var owners = [];
    var value = result && result.value ? result.value : [];
    for (var i = 0; i < count; i++) {
      var acc = value[i];
      if (!acc || !acc.data) { owners.push(null); continue; }
      try {
        var encoded = acc.data[0];
        var bytes = b64ToBytes(encoded);
        if (bytes.length < 64) { owners.push(null); continue; }
        owners.push(bs58(bytes.subarray(32, 64)));
      } catch (e) {
        owners.push(null);
      }
    }
    return owners;
  }

  /** 查链上持币，按占比折算本期分红。 */
  function loadFromSolana() {
    return rpc('getTokenSupply', [SOLANA.mint]).then(function (supplyRes) {
      var supply = supplyRes && supplyRes.value ? supplyRes.value : null;
      var total = supply ? Number(supply.uiAmount) : 0;
      if (!total || !isFinite(total)) {
        throw new Error('token supply unavailable');
      }

      return rpc('getTokenLargestAccounts', [SOLANA.mint]).then(function (largestRes) {
        var accounts = (largestRes && largestRes.value ? largestRes.value : [])
          .slice(0, SOLANA.limit);
        if (!accounts.length) throw new Error('no token accounts');

        var ownerPromise = SOLANA.resolveOwners
          ? rpc('getMultipleAccounts', [
              accounts.map(function (a) { return a.address; }),
              { encoding: 'base64' }
            ]).then(function (info) {
              return extractOwners(info, accounts.length);
            }).then(null, function () {
              return [];  // 解析 owner 失败不影响主流程
            })
          : Promise.resolve([]);

        return ownerPromise.then(function (owners) {
          var holders = accounts.map(function (acc, i) {
            var ui = Number(acc.uiAmount) || 0;
            var share = ui / total;
            return {
              wallet: owners[i] || shorten(acc.address),
              role: 'Holder #' + (i + 1),
              sol: Math.round(SOLANA.poolSol * share * 10000) / 10000,
              status: 'paid',
              tx: null
            };
          });

          return {
            meta: {
              sheet: 'Sheet1',
              epoch: null,
              label: 'Live · Solana mainnet',
              updatedAt: new Date().toISOString(),
              currency: 'SOL',
              network: 'solana',
              source: 'solana-rpc'
            },
            holders: holders
          };
        });
      });
    });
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
    // 状态分类 key 不翻，只翻 label；STATUS_MAP 的 key 作字典后缀。
    var label = txt('payroll.status.' + status, info.label);
    wrap.appendChild(document.createTextNode(label));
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
    // 链上地址长达 44 字符，直接铺开会把表格撑破；截断显示，完整值放 title
    tdWallet.textContent = shorten(item.wallet);
    if (item.wallet) tdWallet.title = item.wallet;
    if (item.tx) {
      tdWallet.title = 'tx ' + item.tx + '\n' + (item.wallet || '');
      tdWallet.classList.add('has-tx');
    }

    // 角色（链上 Holder #n 用字典模板，本地数据用 roleZh 并行字段）
    var tdRole = document.createElement('td');
    tdRole.className = 'excel__cell';
    if (/^Holder #\d+$/.test(item.role || '')) {
      tdRole.textContent = txt('payroll.role.holder', 'Holder #') + (item.role || '').replace(/\D/g, '');
    } else {
      tdRole.textContent = D(item, 'role', item.role || '—');
    }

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

    var cells = ['', txt('payroll.total', 'TOTAL'), '', fmtSol(total), label || txt('payroll.weekly', 'weekly')];
    cells.forEach(function (text, i) {
      var td = document.createElement('td');
      td.className = 'excel__cell';
      if (i === 3) td.classList.add('excel__cell--num');
      td.textContent = text;
      tr.appendChild(td);
    });
    return tr;
  }

  /** 合计行右侧那个短标签：ep 号 > 数据来源 > 默认 weekly */
  function totalLabel() {
    var meta = Payroll.meta || {};
    if (meta.epoch) return txt('payroll.ep', 'Ep') + ' ' + meta.epoch;
    if (meta.source === 'solana-rpc') return txt('payroll.onchain', 'on-chain');
    if (meta.source === 'remote') return 'remote';
    return txt('payroll.weekly', 'weekly');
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
    frag.appendChild(makeTotalRow(sumPaid(rows), totalLabel()));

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
      Payroll.els.sum.textContent = txt('payroll.sum', 'Sum:') + ' ' + fmtSol(total) + ' SOL';
    }

    if (Payroll.els.updated) {
      var meta = Payroll.meta || {};
      var parts = [];
      if (meta.epoch) parts.push('Ep ' + meta.epoch);
      parts.push(fmtUpdated(meta.updatedAt));
      if (meta.source) {
        parts.push(meta.source === 'solana-rpc' ? 'on-chain' : meta.source);
      }
      Payroll.els.updated.textContent = parts.join(' · ');
    }

    if (Payroll.els.formula) {
      // Excel 的区间是数据行 + 1（表头占第 1 行）
      var last = rows.length + 1;
      Payroll.els.formula.textContent = '=SUM(D2:D' + last + ')';
    }

    if (Payroll.els.meta) {
      var m = Payroll.meta || {};
      Payroll.els.meta.textContent = D(m, 'label', m.label || '');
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
          roleZh: h.roleZh,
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

  /**
   * 按优先级尝试数据源。任何一层抛错就落到下一层，
   * 全部失败才显示错误提示。
   */
  function buildSources() {
    var sources = [];

    if (SOLANA.mint) {
      sources.push({ name: 'solana-rpc', run: loadFromSolana });
    }
    if (REMOTE_SOURCE) {
      sources.push({
        name: 'remote',
        run: function () { return fetchJSON(REMOTE_SOURCE); }
      });
    }
    sources.push({
      name: 'local',
      run: function () { return fetchJSON(LOCAL_SOURCE); }
    });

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
          if (!data || !data.holders.length) throw new Error('empty payload');
          Payroll.meta = data.meta;
          Payroll.rows = data.holders;
          render();
          setBusy(false);
        })
        .then(null, function (err) {
          if (global.console && console.warn) {
            console.warn('[payroll] %s failed: %s', source.name,
                         (err && err.message) || err);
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
    td.textContent = txt('payroll.error', 'Could not read data/payroll.json — check that the file exists and is served over HTTP.');
    tr.appendChild(td);
    tbody.textContent = '';
    tbody.appendChild(tr);

    if (Payroll.els.sum) Payroll.els.sum.textContent = txt('payroll.sum', 'Sum:') + ' — SOL';
  }

  /** 更新 reload 按钮显示文字：只改内部 span，保留 data-i18n 节点，避免覆写后语言切换无节点可更新。 */
  function setReloadLabel(busy) {
    var btn = Payroll.els.reload;
    if (!btn) return;
    var span = btn.querySelector('[data-i18n]');
    if (!span) {
      span = document.createElement('span');
      btn.appendChild(span);
    }
    var key = busy ? 'status.busy' : 'payroll.reload';
    var fallback = busy ? '↻ loading…' : '↻ reload';
    span.setAttribute('data-i18n', key);
    span.textContent = txt(key, fallback);
  }

  function setBusy(busy) {
    if (Payroll.els.reload) {
      Payroll.els.reload.disabled = busy;
      setReloadLabel(busy);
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

  /** 语言切换后用当前数据重渲染表格文案，并同步 reload 按钮文字。 */
  Payroll.reloadLabels = function () {
    if (Payroll.rows && Payroll.rows.length) render();
    setReloadLabel(!!(Payroll.els.reload && Payroll.els.reload.disabled));
  };

  /* 暴露配置，方便在控制台里临时改：
       Piaoshu.Payroll.config.mint = '<mint>'
       Piaoshu.Payroll.config.poolSol = 50
       Piaoshu.Payroll.load()
     用于调试链上数据，不必改文件。 */
  Payroll.config = SOLANA;

  P.Payroll = Payroll;
})(window);
