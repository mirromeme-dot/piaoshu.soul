/* =====================================================================
   data/biz.js — 商业层数据（一人公司总窗口的「成交入口」）
   为什么单独一个文件：
     价格、收款地址、开通时效这些东西改得比文案勤。把它们从 i18n.js
     里拆出来，改价只动这一个文件，不用碰任何 UI 代码。
     与 works.js / books.js 同构：挂 window.PIAOSHU_DATA.biz，
     用 .js 而不是 .json，双击 index.html（file://）也能读。

   ⚠️ 上线前必须替换的三处：
     1. plans[].price         —— 目前为 null，界面显示「询价」
     2. pay.channels[].address —— 目前为占位符，界面会显著提示未配置
     3. contact.telegram      —— 已填 @piaoshu1001，如变更请同步
   tools/check.py 会对以上字段做占位检测并报警，不会阻断构建。
   ===================================================================== */
window.PIAOSHU_DATA = window.PIAOSHU_DATA || {};

window.PIAOSHU_DATA.biz = {
  "meta": {
    "updated": "2026-12-14",
    "currency": "USDT / USDC",
    "orderPrefix": "DW"
  },

  /* ------------------------------------------------------------------
     一句话定位：陌生访客十几秒内要读到的第一段
     ------------------------------------------------------------------ */
  "positioning": {
    "headline": {
      "zh": "25+ 年互联网与系统架构经验，一个人把协议、信号和建站工具跑到生产环境。",
      "en": "25+ years in internet and systems architecture. One person, running protocols, signals and site tools in production."
    },
    "subline": {
      "zh": "零私钥信号服务 · 低成本域名建站 · 高确定性定制交付",
      "en": "No-private-key signals · low-cost domain and site setup · high-certainty custom delivery"
    },
    "proof": [
      {
        "zh": "四位一体协议矩阵（answeb4 / Flyx402 / Web5.blog / 量化系统）全部在线",
        "en": "Four-in-one protocol matrix (answeb4 / Flyx402 / Web5.blog / quant) all live"
      },
      {
        "zh": "《飘客行 · 一千零一篇》长期写作，九年实盘与风控经验",
        "en": "Long-form writing in Piaoshu 1001, nine years of live trading and risk control"
      },
      {
        "zh": "信号只做研究与人工决策参考，不代客理财、不碰私钥",
        "en": "Signals are research and human-decision input only. No managed accounts, no private keys"
      }
    ]
  },

  /* ------------------------------------------------------------------
     三条商业捷径：Me.exe 首屏与 Pricing 窗口共用这一份定义
     kind 决定按钮行为：
       internal → data-open 打开站内窗口
       external → 新窗口跳转外部站点
       plan     → 打开 Pricing 并定位到指定套餐
     desc 是「解释性」文案（为什么值得看），
     blurb 是「直白版」一行（买什么 / 多久 / 多少钱），
     引导弹窗和折叠后的首屏只用 blurb，降低阅读门槛。
     ------------------------------------------------------------------ */
  "paths": [
    {
      "id": "signal",
      "icon": "monitor",
      "file": "Signals.xls",
      "kind": "plan",
      "target": "signal-month",
      "title": { "zh": "看信号 / 谈信号合作", "en": "Signals / partnership" },
      "blurb": {
        "zh": "订阅制信号推送，按月或按季付，付款后 10–30 分钟开通。",
        "en": "Subscription signal feed, monthly or quarterly, live within 10–30 min of payment."
      },
      "desc": {
        "zh": "多周期共振信号，零私钥接入。按月订阅，或按分成方式合作。",
        "en": "Multi-timeframe confluence signals, zero private keys. Monthly, or rev-share partnership."
      },
      "cta": { "zh": "看订阅档位", "en": "See plans" }
    },
    {
      "id": "build",
      "icon": "folder",
      "file": "SiteSetup.doc",
      "kind": "plan",
      "target": "site-basic",
      "title": { "zh": "域名 + 一键建站", "en": "Domain + one-click site" },
      "blurb": {
        "zh": "一个域名加一页能上线的落地页，当天交付，固定打包价。",
        "en": "One domain plus a landing page that goes live, delivered same day, flat package price."
      },
      "desc": {
        "zh": "低成本拿到域名和一页能上线的落地页，适合项目方快速开门户。",
        "en": "A domain and a landing page that ships, cheap and fast. Built for project teams."
      },
      "cta": { "zh": "看建站包", "en": "See packages" }
    },
    {
      "id": "custom",
      "icon": "flask",
      "file": "CustomWork.est",
      "kind": "plan",
      "target": "custom-build",
      "title": { "zh": "定制开发 / 私有化授权", "en": "Custom build / licensing" },
      "blurb": {
        "zh": "现成系统私有化部署或定向开发，先谈清边界再报价，签约后收款。",
        "en": "Private deployment or targeted build. Scope first, quote second, payment after signing."
      },
      "desc": {
        "zh": "现成系统的私有化部署、模块授权、定向开发。先谈边界，再报价。",
        "en": "Private deployment of existing systems, module licensing, targeted development. Scope first, quote second."
      },
      "cta": { "zh": "谈合作", "en": "Talk to me" }
    }
  ],

  /* ------------------------------------------------------------------
     服务矩阵：三档，每档下面挂具体套餐
     price 为 null 时界面显示「询价 / Quote」
     ------------------------------------------------------------------ */
  "services": [
    {
      "id": "signal",
      "index": "A",
      "title": { "zh": "量化信号订阅与合作接入", "en": "Quant signal subscription" },
      "line": { "zh": "panai.fun 信号线", "en": "panai.fun signal line" },
      "summary": {
        "zh": "多周期共振信号、入场/止损/止盈参考、每周复盘。零私钥，人工执行。",
        "en": "Multi-timeframe confluence, entry/stop/target references, weekly review. No private keys, human execution."
      },
      "plans": [
        {
          "id": "signal-month",
          "title": { "zh": "标准订阅 · 月卡", "en": "Standard · monthly" },
          "price": null,
          "priceUnit": { "zh": "月", "en": "mo" },
          "lead": { "zh": "约 10–30 分钟开通", "en": "Activated in ~10–30 min" },
          "features": [
            { "zh": "实时多周期共振信号推送", "en": "Real-time confluence signal push" },
            { "zh": "入场 / 止损 / 止盈参考点位", "en": "Entry, stop and target levels" },
            { "zh": "每周信号复盘与胜率统计", "en": "Weekly review and hit-rate stats" },
            { "zh": "私密频道只读权限", "en": "Read-only access to a private channel" }
          ]
        },
        {
          "id": "signal-quarter",
          "title": { "zh": "标准订阅 · 季卡", "en": "Standard · quarterly" },
          "price": null,
          "priceUnit": { "zh": "季", "en": "qtr" },
          "lead": { "zh": "约 10–30 分钟开通", "en": "Activated in ~10–30 min" },
          "features": [
            { "zh": "含月卡全部权益", "en": "Everything in monthly" },
            { "zh": "季度风控参数校准一次", "en": "One quarterly risk-parameter calibration" },
            { "zh": "优先答疑通道", "en": "Priority Q and A channel" }
          ]
        },
        {
          "id": "signal-partner",
          "title": { "zh": "机构 / 社群合作", "en": "Institutional / community" },
          "price": null,
          "priceUnit": { "zh": "按分成", "en": "rev-share" },
          "lead": { "zh": "先谈方案，再启动", "en": "Scope first, then start" },
          "features": [
            { "zh": "白标或 API 接入信号源", "en": "White-label or API signal feed" },
            { "zh": "基础服务费 + 高水位线利润分成", "en": "Base fee plus high-water-mark rev-share" },
            { "zh": "按约定周期对账结算", "en": "Settlement on an agreed cycle" }
          ]
        }
      ]
    },
    {
      "id": "build",
      "index": "B",
      "title": { "zh": "分布式域名 + 一键建站", "en": "Distributed domain + site" },
      "line": { "zh": "answeb4.xyz 工具线", "en": "answeb4.xyz tool line" },
      "summary": {
        "zh": "低门槛注册域名并生成可上线的静态页，适合发币方与新项目快速开门户。",
        "en": "Register a domain and generate a shippable static page. Fast front doors for new projects."
      },
      "plans": [
        {
          "id": "site-basic",
          "title": { "zh": "基础建站包", "en": "Basic site package" },
          "price": null,
          "priceUnit": { "zh": "次", "en": "once" },
          "lead": { "zh": "1 小时内交付", "en": "Delivered within 1 hour" },
          "features": [
            { "zh": "域名注册协助（费用实报实销）", "en": "Domain registration assistance, at cost" },
            { "zh": "一页式落地页，含移动端适配", "en": "One-page landing site, mobile ready" },
            { "zh": "托管上线 + 基础 SEO 标签", "en": "Hosting, deployment and basic SEO tags" }
          ]
        },
        {
          "id": "site-custom",
          "title": { "zh": "定制部署包", "en": "Custom deploy package" },
          "price": null,
          "priceUnit": { "zh": "次", "en": "once" },
          "lead": { "zh": "1–3 个工作日", "en": "1–3 business days" },
          "features": [
            { "zh": "定制页面或模板改造", "en": "Custom pages or template rework" },
            { "zh": "绑定身份 / 专属配置", "en": "Identity binding and bespoke config" },
            { "zh": "交付源码与部署说明", "en": "Source code and deployment notes" }
          ]
        }
      ]
    },
    {
      "id": "custom",
      "index": "C",
      "title": { "zh": "一人公司 / Agent / 定制开发", "en": "Solo company / agent / custom" },
      "line": { "zh": "私有化授权与定向开发", "en": "Private deployment and custom work" },
      "summary": {
        "zh": "现成系统的私有化部署、模块授权、定向技术咨询。按 scope 报价，定金加尾款。",
        "en": "Private deployment, module licensing, targeted consulting. Quoted by scope, deposit plus balance."
      },
      "plans": [
        {
          "id": "custom-build",
          "title": { "zh": "定向开发 / 私有化部署", "en": "Custom build / deployment" },
          "price": null,
          "priceUnit": { "zh": "按 scope", "en": "by scope" },
          "lead": { "zh": "先沟通再排期", "en": "Talk first, then schedule" },
          "features": [
            { "zh": "50% 定金启动，验收后付尾款", "en": "50% deposit to start, balance on acceptance" },
            { "zh": "交付源码、部署文档与验收清单", "en": "Source, deployment docs and acceptance list" },
            { "zh": "上线后 30 天缺陷修复", "en": "30 days of defect fixes after launch" }
          ]
        },
        {
          "id": "custom-license",
          "title": { "zh": "模块授权", "en": "Module licensing" },
          "price": null,
          "priceUnit": { "zh": "按模块", "en": "per module" },
          "lead": { "zh": "3–5 个工作日", "en": "3–5 business days" },
          "features": [
            { "zh": "现有模块（解析 / 402 / 分身）授权", "en": "License existing modules (resolution / 402 / eidolon)" },
            { "zh": "含集成示例与技术支持", "en": "Integration samples and support" },
            { "zh": "不含二次分发权", "en": "No redistribution rights" }
          ]
        }
      ]
    }
  ],

  /* ------------------------------------------------------------------
     收款：只保留稳定币直付 + 人工核账
     address 为占位时，界面显示未配置警告，不允许复制成功提示
     ------------------------------------------------------------------ */
  "pay": {
    "settle": { "zh": "USDT / USDC", "en": "USDT / USDC" },
    "note": {
      "zh": "转账后请保留 TxHash（交易哈希），连同接收账号一起提交。核对到账后开通。",
      "en": "Keep the TxHash after sending, submit it with your receiving account. Service opens once verified."
    },
    "channels": [
      {
        "id": "arbitrum",
        "network": "Arbitrum One",
        "token": "USDT / USDC",
        "address": "0x0000000000000000000000000000000000000000",
        "placeholder": true,
        "memo": { "zh": "低 Gas，日常首选", "en": "Low gas, the default choice" }
      },
      {
        "id": "base",
        "network": "Base",
        "token": "USDC",
        "address": "0x0000000000000000000000000000000000000000",
        "placeholder": true,
        "memo": { "zh": "Coinbase 生态，秒级确认", "en": "Coinbase ecosystem, fast finality" }
      },
      {
        "id": "solana",
        "network": "Solana",
        "token": "USDC",
        "address": "11111111111111111111111111111111",
        "placeholder": true,
        "memo": { "zh": "手续费极低，适合小额", "en": "Near-zero fees, good for small amounts" }
      }
    ]
  },

  /* ------------------------------------------------------------------
     开通流程：把预期时间写死，减少催问
     ------------------------------------------------------------------ */
  "flow": [
    {
      "id": "pick",
      "step": "01",
      "title": { "zh": "选套餐", "en": "Pick a plan" },
      "desc": { "zh": "在下方点选档位，生成订单号。", "en": "Choose a tier below and get an order number." }
    },
    {
      "id": "pay",
      "step": "02",
      "title": { "zh": "付款并留资", "en": "Pay and leave details" },
      "desc": {
        "zh": "按指定网络与金额转入，保存 TxHash，填写接收账号（Telegram / 邮箱 / 钱包）。",
        "en": "Send on the stated network, keep the TxHash, provide a receiving account (Telegram / email / wallet)."
      }
    },
    {
      "id": "verify",
      "step": "03",
      "title": { "zh": "核验开通", "en": "Verify and activate" },
      "desc": {
        "zh": "标准服务核对到账后 10–30 分钟内开通；夜间与定制类顺延，以沟通为准。",
        "en": "Standard services open within 10–30 min of verification. Nights and custom work follow the agreed schedule."
      }
    },
    {
      "id": "renew",
      "step": "04",
      "title": { "zh": "到期续费", "en": "Renewal" },
      "desc": {
        "zh": "订阅到期前 3 天提醒，未续费自动收回权限。",
        "en": "A reminder 3 days before expiry. Access is revoked automatically if not renewed."
      }
    }
  ],

  /* ------------------------------------------------------------------
     联系方式：所有 CTA 的终点
     ------------------------------------------------------------------ */
  "contact": {
    "telegram": "piaoshu1001",
    "telegramUrl": "https://t.me/piaoshu1001",
    "hours": {
      "zh": "处理时段 10:00–23:00（GMT+8），夜间顺延",
      "en": "Handled 10:00–23:00 GMT+8, nights roll over to next day"
    }
  },

  /* ------------------------------------------------------------------
     免责声明：信号类必须写，避免合规与扯皮
     ------------------------------------------------------------------ */
  "disclaimer": {
    "zh": "信号与点位仅供研究与人工决策参考，不构成投资建议，不代客理财，不接触客户私钥。市场有风险，盈亏自负。",
    "en": "Signals and levels are research and human-decision input only. Not investment advice, no managed accounts, no access to client private keys. Markets carry risk; you own your P and L."
  }
};
