/* =====================================================================
   biz.js — 商业层渲染（Me.exe 三条捷径 + Pricing.exe 全窗口）
   契约：
     数据   window.PIAOSHU_DATA.biz（见 data/biz.js）
     入口   BIZ.init()                启动时渲染
            BIZ.openPlan(id)          打开 Pricing 并定位到某个套餐
            BIZ.render()              切语言后重绘（保留当前选中套餐）
   设计约束：
     - 只读渲染，不写回数据；改价格只动 data/biz.js
     - 钱包地址未配置（placeholder:true）时不给出「已复制」的正向暗示，
       而是明确提示「地址待配置」，避免客户打款到 0x000…
     - 订单号由时间戳生成，不需要后端
   ===================================================================== */
(function (global) {
  'use strict';

  var U = global.U;
  var T = function (k, v) { return global.I18N ? I18N.t(k, v) : k; };

  var state = {
    data: null,
    selectedPlan: null   // { planId, serviceId, orderNo }
  };

  function lang() { return U.lang(); }
  function pick(f) { return U.pick(f, lang()); }

  function data() {
    if (state.data) return state.data;
    var d = global.PIAOSHU_DATA && global.PIAOSHU_DATA.biz;
    if (!d) return null;
    state.data = d;
    return d;
  }

  /* ------------------------------------------------------------------
     工具
     ------------------------------------------------------------------ */
  function findPlan(planId) {
    var d = data();
    if (!d) return null;
    for (var i = 0; i < d.services.length; i++) {
      var s = d.services[i];
      for (var j = 0; j < s.plans.length; j++) {
        if (s.plans[j].id === planId) {
          return { service: s, plan: s.plans[j] };
        }
      }
    }
    return null;
  }

  function allPlans() {
    var d = data();
    if (!d) return [];
    var out = [];
    d.services.forEach(function (s) {
      s.plans.forEach(function (p) {
        out.push({ service: s, plan: p });
      });
    });
    return out;
  }

  function priceText(plan) {
    if (plan.price == null) return T('pricing.quote');
    var n = Number(plan.price);
    if (!isFinite(n)) return T('pricing.quote');
    return '$' + (n % 1 === 0 ? String(n) : n.toFixed(2)) + ' / ' + pick(plan.priceUnit);
  }

  function orderNo() {
    var d = data();
    var prefix = (d && d.meta && d.meta.orderPrefix) || 'DW';
    var dt = new Date();
    var p = function (n, w) {
      var s = String(n);
      while (s.length < (w || 2)) s = '0' + s;
      return s;
    };
    return prefix + '-' + p(dt.getFullYear() % 100) + p(dt.getMonth() + 1) + p(dt.getDate()) +
      '-' + p(dt.getHours()) + p(dt.getMinutes()) + p(dt.getSeconds());
  }

  /* ------------------------------------------------------------------
     Me.exe：三条商业捷径
     ------------------------------------------------------------------ */
  function renderPaths() {
    var box = document.getElementById('biz-paths-grid');
    var d = data();
    if (!box || !d) return;
    box.innerHTML = '';

    d.paths.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'biz-path';
      btn.setAttribute('data-path', p.id);
      btn.setAttribute('data-target', p.target || '');
      btn.setAttribute('data-kind', p.kind);

      btn.innerHTML =
        '<span class="biz-path__icon">' + U.icon(p.icon || 'star') + '</span>' +
        (p.file ? '<span class="biz-path__file"></span>' : '') +
        '<span class="biz-path__title"></span>' +
        '<span class="biz-path__desc"></span>' +
        '<span class="biz-path__cta"><span class="biz-path__cta-text"></span><span aria-hidden="true">→</span></span>';

      if (p.file) btn.querySelector('.biz-path__file').textContent = p.file;
      btn.querySelector('.biz-path__title').textContent = pick(p.title);
      btn.querySelector('.biz-path__desc').textContent = pick(p.desc);
      btn.querySelector('.biz-path__cta-text').textContent = pick(p.cta);

      box.appendChild(btn);
    });

    var tg = document.getElementById('biz-tg-link');
    if (tg && d.contact && d.contact.telegramUrl) tg.href = d.contact.telegramUrl;
  }

  /* ------------------------------------------------------------------
     Pricing：定位 + 服务矩阵
     ------------------------------------------------------------------ */
  function renderHero() {
    var box = document.getElementById('pricing-hero');
    var d = data();
    if (!box || !d) return;

    var pos = d.positioning || {};
    var html = '<p class="pricing__headline"></p>' +
      '<p class="pricing__subline"></p>' +
      '<ul class="pricing__proof"></ul>';

    box.innerHTML = html;
    box.querySelector('.pricing__headline').textContent = pick(pos.headline);
    box.querySelector('.pricing__subline').textContent = pick(pos.subline);

    var ul = box.querySelector('.pricing__proof');
    (pos.proof || []).forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = pick(item);
      ul.appendChild(li);
    });
  }

  function renderServices() {
    var box = document.getElementById('pricing-services');
    var d = data();
    if (!box || !d) return;
    box.innerHTML = '';

    d.services.forEach(function (s) {
      var card = document.createElement('section');
      card.className = 'svc';
      card.setAttribute('data-service', s.id);

      var head = document.createElement('header');
      head.className = 'svc__head';
      head.innerHTML =
        '<span class="svc__index"></span>' +
        '<div class="svc__titles"><h3 class="svc__title"></h3><p class="svc__line"></p></div>';
      head.querySelector('.svc__index').textContent = s.index || '';
      head.querySelector('.svc__title').textContent = pick(s.title);
      head.querySelector('.svc__line').textContent = pick(s.line);
      card.appendChild(head);

      var sum = document.createElement('p');
      sum.className = 'svc__summary';
      sum.textContent = pick(s.summary);
      card.appendChild(sum);

      var grid = document.createElement('div');
      grid.className = 'svc__plans';

      s.plans.forEach(function (p) {
        var plan = document.createElement('article');
        plan.className = 'plan';
        plan.setAttribute('data-plan', p.id);
        if (state.selectedPlan && state.selectedPlan.planId === p.id) plan.classList.add('is-selected');

        plan.innerHTML =
          '<h4 class="plan__title"></h4>' +
          '<p class="plan__price"></p>' +
          '<p class="plan__lead"></p>' +
          '<ul class="plan__features"></ul>' +
          '<button class="win9x-button plan__pick" type="button"></button>';

        plan.querySelector('.plan__title').textContent = pick(p.title);
        plan.querySelector('.plan__price').textContent = priceText(p);
        plan.querySelector('.plan__lead').textContent = pick(p.lead);

        var fl = plan.querySelector('.plan__features');
        (p.features || []).forEach(function (f) {
          var li = document.createElement('li');
          li.textContent = pick(f);
          fl.appendChild(li);
        });

        var pickBtn = plan.querySelector('.plan__pick');
        pickBtn.textContent = state.selectedPlan && state.selectedPlan.planId === p.id
          ? T('pricing.picked')
          : T('pricing.pick');
        pickBtn.addEventListener('click', function () {
          selectPlan(p.id);
        });

        grid.appendChild(plan);
      });

      card.appendChild(grid);
      box.appendChild(card);
    });

    var count = document.getElementById('pricing-count');
    if (count) {
      count.textContent = T('pricing.count', { n: allPlans().length });
    }
  }

  /* ------------------------------------------------------------------
     Pricing：收款方式
     ------------------------------------------------------------------ */
  function renderPay() {
    var list = document.getElementById('pay-list');
    var note = document.getElementById('pricing-pay-note');
    var d = data();
    if (!d) return;

    if (note) note.textContent = pick(d.pay.note);
    if (!list) return;
    list.innerHTML = '';

    (d.pay.channels || []).forEach(function (ch) {
      var row = document.createElement('div');
      row.className = 'pay-row' + (ch.placeholder ? ' is-unset' : '');
      row.setAttribute('data-channel', ch.id);

      row.innerHTML =
        '<div class="pay-row__head">' +
          '<strong class="pay-row__net"></strong>' +
          '<span class="pay-row__token"></span>' +
        '</div>' +
        '<p class="pay-row__memo"></p>' +
        '<div class="pay-row__addr">' +
          '<code class="pay-row__code"></code>' +
          '<button class="win9x-button pay-row__copy" type="button"></button>' +
        '</div>' +
        '<p class="pay-row__warn" hidden></p>';

      row.querySelector('.pay-row__net').textContent = ch.network;
      row.querySelector('.pay-row__token').textContent = ch.token;
      row.querySelector('.pay-row__memo').textContent = pick(ch.memo);

      var code = row.querySelector('.pay-row__code');
      var copyBtn = row.querySelector('.pay-row__copy');
      var warn = row.querySelector('.pay-row__warn');

      if (ch.placeholder) {
        code.textContent = T('pricing.addrUnset');
        copyBtn.textContent = T('pricing.copy');
        copyBtn.disabled = true;
        warn.hidden = false;
        warn.textContent = T('pricing.addrUnsetWarn');
      } else {
        code.textContent = ch.address;
        copyBtn.textContent = T('pricing.copy');
        copyBtn.addEventListener('click', function () {
          U.copy(ch.address).then(function () {
            copyBtn.textContent = T('pricing.copied');
            setTimeout(function () { copyBtn.textContent = T('pricing.copy'); }, 1600);
          }).catch(function () {
            copyBtn.textContent = T('pricing.copyFailed');
          });
        });
      }

      list.appendChild(row);
    });
  }

  /* ------------------------------------------------------------------
     Pricing：订单凭条
     ------------------------------------------------------------------ */
  function renderTicket() {
    var box = document.getElementById('order-ticket');
    var copyBtn = document.getElementById('order-copy');
    var send = document.getElementById('order-send');
    var d = data();
    if (!box || !d) return;

    if (send && d.contact && d.contact.telegramUrl) send.href = d.contact.telegramUrl;

    var sel = state.selectedPlan;
    if (!sel) {
      box.innerHTML = '<p class="order-ticket__empty">' + U.esc(T('pricing.orderEmpty')) + '</p>';
      if (copyBtn) copyBtn.disabled = true;
      return;
    }

    var found = findPlan(sel.planId);
    if (!found) {
      box.innerHTML = '<p class="order-ticket__empty">' + U.esc(T('pricing.orderEmpty')) + '</p>';
      if (copyBtn) copyBtn.disabled = true;
      return;
    }

    var rows = [
      [T('pricing.tOrder'), sel.orderNo],
      [T('pricing.tService'), pick(found.service.title)],
      [T('pricing.tPlan'), pick(found.plan.title)],
      [T('pricing.tAmount'), priceText(found.plan)],
      [T('pricing.tNetwork'), T('pricing.tNetworkValue')],
      [T('pricing.tTodo'), T('pricing.tTodoValue')]
    ];

    box.innerHTML = rows.map(function (r) {
      return '<div class="order-ticket__row">' +
        '<span class="order-ticket__k">' + U.esc(r[0]) + '</span>' +
        '<span class="order-ticket__v">' + U.esc(r[1]) + '</span>' +
        '</div>';
    }).join('');

    if (copyBtn) {
      copyBtn.disabled = false;
      copyBtn.textContent = T('pricing.copyOrder');
    }
  }

  /** 复制出去的对账文本：纯文本，方便直接粘到 Telegram */
  function orderText() {
    var sel = state.selectedPlan;
    if (!sel) return '';
    var found = findPlan(sel.planId);
    if (!found) return '';

    var lines = [
      '[' + T('pricing.orderHeading') + ']',
      T('pricing.tOrder') + ': ' + sel.orderNo,
      T('pricing.tService') + ': ' + pick(found.service.title),
      T('pricing.tPlan') + ': ' + pick(found.plan.title),
      T('pricing.tAmount') + ': ' + priceText(found.plan),
      T('pricing.tNetwork') + ': ',
      T('pricing.txhash') + ': ',
      T('pricing.tAccount') + ': ',
      '',
      T('pricing.orderTail')
    ];
    return lines.join('\n');
  }

  function selectPlan(planId) {
    var found = findPlan(planId);
    if (!found) return;

    // 同一套餐重复点击不刷新订单号，避免客户拿着旧凭条对不上
    if (state.selectedPlan && state.selectedPlan.planId === planId) return;

    state.selectedPlan = {
      planId: planId,
      serviceId: found.service.id,
      orderNo: orderNo()
    };

    renderServices();
    renderTicket();

    var win = document.getElementById('window-pricing');
    if (win && !win.hidden) {
      var ticket = document.getElementById('order-ticket');
      if (ticket && ticket.scrollIntoView) {
        try { ticket.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
      }
    }
  }

  /* ------------------------------------------------------------------
     Pricing：开通流程 + 免责
     ------------------------------------------------------------------ */
  function renderFlow() {
    var list = document.getElementById('flow-list');
    var hours = document.getElementById('pricing-hours');
    var dis = document.getElementById('pricing-disclaimer');
    var d = data();
    if (!d) return;

    if (list) {
      list.innerHTML = '';
      (d.flow || []).forEach(function (f) {
        var li = document.createElement('li');
        li.className = 'flow-item';
        li.innerHTML = '<span class="flow-item__step"></span>' +
          '<div class="flow-item__body"><strong class="flow-item__title"></strong>' +
          '<p class="flow-item__desc"></p></div>';
        li.querySelector('.flow-item__step').textContent = f.step;
        li.querySelector('.flow-item__title').textContent = pick(f.title);
        li.querySelector('.flow-item__desc').textContent = pick(f.desc);
        list.appendChild(li);
      });
    }

    if (hours && d.contact) hours.textContent = pick(d.contact.hours);
    if (dis && d.disclaimer) dis.textContent = pick(d.disclaimer);
  }

  /* ------------------------------------------------------------------
     对外
     ------------------------------------------------------------------ */
  function render() {
    if (!data()) return;
    renderPaths();
    renderHero();
    renderServices();
    renderPay();
    renderTicket();
    renderFlow();
  }

  function openPlan(planId) {
    if (planId) {
      var found = findPlan(planId);
      if (found) {
        state.selectedPlan = {
          planId: planId,
          serviceId: found.service.id,
          orderNo: orderNo()
        };
      }
    }
    if (global.WM) WM.open('pricing');
    render();
  }

  function init() {
    render();

    // Me.exe 的三条捷径：点卡片 = 打开 Pricing 并选中对应套餐
    var grid = document.getElementById('biz-paths-grid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var card = e.target.closest('.biz-path');
        if (!card) return;
        var kind = card.getAttribute('data-kind');
        var target = card.getAttribute('data-target');
        if (kind === 'plan' && target) {
          openPlan(target);
        } else if (kind === 'internal' && target) {
          WM.open(target);
        } else if (kind === 'external' && target) {
          global.open(target, '_blank', 'noopener');
        }
      });
    }

    // 订单凭条复制
    var copyBtn = document.getElementById('order-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = orderText();
        if (!text) return;
        U.copy(text).then(function () {
          copyBtn.textContent = T('pricing.orderCopied');
          setTimeout(function () { copyBtn.textContent = T('pricing.copyOrder'); }, 1800);
        }).catch(function () {
          copyBtn.textContent = T('pricing.copyFailed');
        });
      });
    }

    document.addEventListener('langchange', render);
  }

  global.BIZ = {
    init: init,
    render: render,
    openPlan: openPlan,
    selectPlan: selectPlan,
    get selected() { return state.selectedPlan; }
  };
})(window);
