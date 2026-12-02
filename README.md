# piaoshu.soul

> **$PIAOSHU on Solana** — *IT'S LITERALLY JUST A DOG WIF A TICKET.*

静态内容与初始值来自 `data/*.json`，ticker 为模拟实时，非链上数据。正式交付名为 `piaoshu.soul`；`piaoshu.web4` 为旧地址重定向仓库，仅把旧链接带到本站。

---

## ✨ 项目简介

piaoshu 是一只在地铁站捡到一张票的**狗**。它决定去上班，并把工资发给持有它的人。这个网站就是它的「桌面」。

- 纯静态单页站点（多文件，零构建步骤），纯 HTML5 + CSS3 + Vanilla JS。
- 复古桌面操作系统体验：可拖拽窗口、开始菜单、任务栏、时钟。
- **Status.exe 系统监视器**：七块数据面板（网络 / 值班时钟 / 工资 / 代币 / 持币分布 / 路线图 / 活动日志），带实时跳动的 slot、TPS、RPC 延迟折线图。
- 荒诞打工狗叙事 + 紫色霓虹迷因美学。
- 响应式：桌面端完整体验，移动端窗口堆叠 + 简化任务栏 dock。

### 三条断点

| 宽度 | 布局 |
|---|---|
| > 1024px | 完整桌面：窗口可拖拽、可并排、可最大化 |
| ≤ 1024px | 窗口宽度收敛，不再硬撑 720px |
| 769–1023px | 侧栏保持桌面纵向图标列，窗口保留可拖拽浮窗；任务栏文字标签保留，不进入移动端全屏 |
| ≤ 768px | **窗口全屏堆叠**：一次只显示一个，侧栏变成自适应图标网格，任务栏只留图标 |
| ≤ 480px | 图标列更窄、字号更小、hero 缩到 96px |

小屏上刻意放弃了「多窗口并排」的桌面隐喻——那在手机上只会得到一堆互相遮挡的碎片。改为「桌面图标网格 → 点开即全屏 → 关闭回到网格」。窗口的 `is-focused` / 最小化语义完全保留，所以 JS 不需要为小屏写第二套逻辑。

深链接也支持直接打开某个窗口：`index.html#window-payroll`，简写 `#payroll` 同样有效。

---

## 🎨 设计灵感

参考 [dogwifjob.com](https://dogwifjob.com) 的复古 Windows 桌面玩法，结合 Y2K / 像素 / CRT 扫描线美学。数据面板的密度参考了 0xsoul.xyz 的监视器布局，产品叙事参考了 answeb4.xyz 的「这是什么 / 凭什么信 / 数据」三段式：

- **配色**：深紫宇宙背景（`#0d0015`）+ 亮紫（`#8b3dff`）+ 青色霓虹（`#00f0ff`）+ 粉色强调（`#ff00d4`）。
- **字体**：标题用 `Press Start 2P` 像素字体，正文用 `VT323`，记事本用等宽字体。
- **交互戏剧感**：窗口拖动阴影、按钮凹陷、状态灯呼吸、CA 复制成功抖动反馈。
- **细节彩蛋**：Barkley 机器人弹窗、Excel 工资表、Word 入职指南、监视器里的活数字。

详细设计规范见 [`DESIGN_SPEC.md`](./DESIGN_SPEC.md)，技术实现见 [`TECH_SPEC.md`](./TECH_SPEC.md)。

---

## 📁 文件结构

```
piaoshu.soul/
├── index.html              # 主入口（桌面 + 所有窗口 + 任务栏）
├── css/
│   ├── reset.css           # 基础重置
│   ├── variables.css       # CSS 变量（颜色 / 字体 / 间距）
│   ├── win9x.css           # 复古 Windows 通用组件（窗口、按钮、状态栏）
│   ├── desktop.css         # 桌面 / 背景 / 图标 / 任务栏 / 开始菜单
│   ├── windows.css         # 各窗口具体样式（主窗、记事本、Excel、Word、Barkley）
│   ├── status.css          # Status.exe 监视器（面板墙 / 折线图 / 进度条 / 日志）
│   ├── pixel-icons.css     # 像素图标渲染层（pixelated 缩放、尺寸档位）
│   └── responsive.css      # 断点适配（1024 / 768 / 480）
├── js/
│   ├── utils.js            # 拖拽、聚焦、剪贴板工具
│   ├── taskbar.js          # 开始菜单、任务栏、时钟
│   ├── windows.js          # 窗口管理器（打开/最小化/最大化/关闭/z-index）
│   ├── payroll.js          # Payroll.xls 数据驱动渲染（排序 / 合计 / 状态徽章）
│   ├── status.js           # Status.exe 面板墙渲染 + 实时 ticker
│   └── app.js              # 初始化与事件绑定
├── data/
│   ├── payroll.json        # 工资表数据源
│   └── status.json         # 监视器数据源（换它即可改整面墙）
├── assets/
│   ├── icons/              # 16x16 像素图标：脚本生成 16 个 + 遗留 rat.png 1 个（未引用）
│   └── images/
│       ├── piaoshu-hero.png      # 32x32 像素主视觉（垂耳狗）
│       └── piaoshu-hero-256.png  # OG 分享图（主视觉放大版）
├── tools/
│   ├── gen-pixel-icons.py  # 图标生成脚本（生成 16 个图标 + hero，支持 --preview）
│   ├── mock-solana-rpc.py  # 本地 mock RPC，离线验证链上分支
│   ├── kb-test.html        # 键盘可访问性 + 断点回归断言页
│   └── run-checks.py       # 一键静态检查（JS 语法 / JSON / 断言 / 断点常量）
├── DESIGN_SPEC.md
├── TECH_SPEC.md
└── README.md
```

---

## 🖼️ 像素图标系统

在用的图标都是手绘的像素网格，由 `tools/gen-pixel-icons.py` 生成 16 个，**不依赖任何第三方库**——脚本里自带一个 `zlib + struct` 的最小 PNG 编码器。磁盘上另有 1 个遗留 `rat.png`：来自早期老鼠主题草稿，未由脚本生成、页面也未引用，保留仅为历史记录。狗的耳朵 / 吻部 / 舌头由几何图元（椭圆 / 矩形 / Bresenham 直线）程序化生成，改形状不用一格一格数。

```bash
# 生成全部图标
python tools/gen-pixel-icons.py

# 顺便输出一张拼版预览图（tools/icon-preview.png）
python tools/gen-pixel-icons.py --preview

# 只重建预览图，不覆盖图标文件
python tools/gen-pixel-icons.py --preview-only --scale 12 --cols 4

# 看图标清单
python tools/gen-pixel-icons.py --list
```

`--preview` 会把所有图标放大 8 倍铺在一张图上，每个格子背后有淡淡的网格线，方便直接判断 16×16 的实际轮廓——省掉逐个打开小图看的麻烦。

源图统一 16×16 逻辑像素（主视觉 32×32），因此 CSS 尺寸必须取整数倍，才能让 `image-rendering: pixelated` 得到干净的方块放大：

| 尺寸 | 倍数 | 用在哪 |
|---|---|---|
| 16px | 1× | 窗口标题栏、开始菜单、任务栏按钮 |
| 32px | 2× | 桌面侧栏（宽屏） |
| 48px | 3× | 桌面图标网格（平板） |
| 128px / 192px | 4× / 6× | hero 主视觉 |

想改某个图标：编辑脚本里对应的字符网格（`.` 透明，其余字符查 `PALETTE`），重新运行脚本即可。网格宽度写错会直接抛异常，不会静默生成歪图。

---

## 📊 Status.exe 监视面板

「所有信息的展示」的落点。七块面板全部由 `data/status.json` 驱动，`js/status.js` 渲染：

| 面板 | 内容 |
|---|---|
| NETWORK | chain / slot / epoch / height / TPS / finality + RPC 延迟折线图（SVG，无依赖） |
| SHIFT CLOCK | 值班时长大字钟（从 `clockedInAt` 实时累加）+ 工位 / 心情 / 打卡时间 |
| PAYROLL | 本期已付 / 待付 / 累计 / 截止 + 结算进度条 |
| TOKEN | symbol / mint（可复制）/ 精度 / 供给 / 持有人 / 创建日期 |
| HOLDER DISTRIBUTION | TOP 持币横向柱状图，按 `sol` 占比自动归一化，状态着色 |
| ROADMAP | 五阶段进度条，已完成的走绿色 |
| ACTIVITY LOG | 两列事件流，PAID / CLOCK / SYNC / WARN / NOTE 五种标签 |

面板上的数字是**活的**：每 1.4 秒 ticker 让 slot 递增、TPS 抖动、延迟序列滚动重绘折线图。页面切到后台会自动暂停（`document.hidden`），回来立刻补一次，不烧 CPU。

换数据：编辑 `data/status.json`，点面板墙右上角的 `↻ refresh` 即可，无需刷新页面。主窗口首屏的「四格速读」和 Status.exe 用的是同一份数据，`data-stat` 占位自动同步，不会出现两处数字对不上的情况。

**数据口径**：`data/status.json` 是展示源（含 holders 的展示列表与 ticker 初值），`data/payroll.json` 是分红源（工资表行、金额与 tx），两者都是 DEMO 数据。展示与分红各自维护，列表数量或角色文案不必强行一致。

---

## 💰 Payroll.xls 数据驱动

工资表不再是写死的 HTML，而是按优先级依次尝试四个数据源，任何一层失败自动落到下一层。**分红口径以 `data/payroll.json` 为准，当前为 DEMO：钱包、金额与 tx 都是示例值，不代表真实分红。**

```
Solana RPC  →  自定义 HTTP 接口  →  data/payroll.json  →  HTML 里已有的内容
```

### 接到链上真实持币

打开 `js/payroll.js`，改三行：

```js
var SOLANA = {
  rpc: 'https://api.mainnet-beta.solana.com',  // 公共节点有限流，生产建议换自己的
  mint: '<你的 $PIAOSHU mint 地址>',            // 填了才会启用链上查询
  poolSol: 50,                                  // 本期要分的 SOL 总量
  limit: 20,
  resolveOwners: true,
  timeoutMs: 8000
};
```

填完之后，表格会自动变成：查 `getTokenSupply` 拿总量 → 查 `getTokenLargestAccounts` 拿前 N 大持币账户 → 查 `getMultipleAccounts` 解析出真实钱包地址（SPL Token account 的 owner 在 offset 32..64，用 base58 编码回来）→ 按持币占比折算每人应得的 SOL。

`mint` 留空则完全跳过链上查询，走本地 JSON —— 默认就是这个状态。

> 调试技巧：不用改文件，浏览器控制台直接改配置再重载：
> ```js
> Piaoshu.Payroll.config.mint = '<mint>'
> Piaoshu.Payroll.config.poolSol = 50
> Piaoshu.Payroll.load()
> ```

### 本地静态数据格式

```json
{
  "meta": { "epoch": 47, "label": "Week 47 · Nov 24 – Nov 30", "updatedAt": "2026-11-30T23:00:00Z" },
  "holders": [
    { "wallet": "piaoshu.sol", "role": "CEO (the dog)", "sol": 12.4, "status": "paid", "tx": "4kR9…p1ao" }
  ]
}
```

- `status` 支持 `paid` / `pending` / `rejected` / `clock-in`，对应四种彩色徽章。
- `sol` 为 `null` 时显示 `—` 并自动从合计中排除。
- 合计、`=SUM(D2:Dn)` 公式、状态栏 `Sum` 全部由数据推导。
- 点击表头可按钱包 / 角色 / 金额 / 状态排序，空值永远沉底。
- 状态栏 `↻ reload` 可重新拉取，不刷新页面。
- 长地址自动截断成 `So11…1112`，完整值在 `title` 里，鼠标悬停可见。

### 离线验证链上分支

真实 RPC 在部分网络环境下不可达，所以仓库带了一个 mock 服务：

```bash
python tools/mock-solana-rpc.py --port 8799
```

它按真实响应格式返回 8 个持币账户，owner 用的是真实 base58 地址解码出的字节——前端解析回来后必须逐字一致，等于顺带验证了 base58 实现的正确性。

---

## 🚀 本地运行

无需安装依赖、无需构建。三种方式任选其一：

### 方式一：直接打开

双击 `index.html`，浏览器中即可预览。

> 注：部分浏览器对 `file://` 下的 `navigator.clipboard` 有限制，复制功能会自动降级为 `execCommand`；`fetch` 本地 JSON 也可能被 CORS 拦截，推荐用方式二。

### 方式二：本地静态服务器（推荐）

```bash
# Python 3
python -m http.server 8080

# 或 Node.js（需全局安装 http-server）
npx http-server . -p 8080
```

然后访问 <http://localhost:8080>。

---

## 🌐 部署到 GitHub Pages

1. 将项目推送到 GitHub 仓库的 `main` 分支。
2. 进入仓库 **Settings → Pages**。
3. **Source** 选择 `Deploy from a branch`，**Branch** 选择 `main` / `/ (root)`，点击 **Save**。
4. 稍等片刻，站点会发布在 `https://<username>.github.io/<repo>/`。

因为整个站点是纯静态文件，且 `index.html` 位于仓库根目录，无需任何额外配置。

演示地址（CA 为占位符）：<https://mirromeme-dot.github.io/piaoshu.soul/>

> 旧地址 <https://mirromeme-dot.github.io/piaoshu.web4/> 也仍然可用：仓库改名后 GitHub Pages 不会自动重定向，所以在旧地址上单独挂了一个重定向仓库 [`mirromeme-dot/piaoshu.web4`](https://github.com/mirromeme-dot/piaoshu.web4)（只有一个 `index.html`，浏览器打开即跳转到本站，hash / query 原样带过去，深链接 `#window-status` 之类的直达不受影响）。

---

## 🔗 自定义域名

> ⚠️ 说明：`piaoshu.soul` 同样并非标准 ICANN 顶级域（`.soul` 不是真实 TLD），是站点自己的品牌口径。若要正式对外使用域名，请在注册商处购买真实可用的域名，例如 `piaoshu.xyz`、`piaoshu.gg` 等。下面的流程对任何自定义域名都适用。

1. 在域名注册商处购买域名，并在 **Settings → Pages → Custom domain** 填入你的域名（如 `www.piaoshu.xyz`）。
2. 在仓库根目录添加 `CNAME` 文件（无扩展名），内容仅一行：

   ```
   www.piaoshu.xyz
   ```

3. 配置 DNS：
   - **根域名（apex）**：添加 `A` 记录指向 GitHub Pages IP：
     `185.199.108.153`、`185.199.109.153`、`185.199.110.153`、`185.199.111.153`
   - **www 子域**：添加 `CNAME` 记录指向 `<username>.github.io`
4. 等待 DNS 生效后，在 Pages 设置中勾选 **Enforce HTTPS**。

---

## 免责声明 / Disclaimer

`$PIAOSHU` 是一个迷因币（meme coin），**没有内在价值**，**不构成任何投资建议**。本站为只读信息展示，**不提供任何交易入口**；合约地址（CA）**目前为占位符**，展示值与复制守卫均为演示样例，接入真实数据前请勿用于转账或当作可核验地址。

`$PIAOSHU` is a meme coin with **no intrinsic value** and is **not investment advice**. This site is a read-only information display with **no trading entry**; the contract address is **currently a placeholder** — all shown values and the copy guard are demonstration samples and must not be used for transfers or treated as a verifiable address until real data is connected.

> DEMO：钱包、金额与 tx 均为展示样例，不代表真实分红。
> DEMO: wallets, amounts and transactions are sample data, not real payouts.

---

## 隐私与缓存 / Privacy & caching

本站为纯静态只读页面：无 cookie、无埋点、无追踪。`localStorage` 仅保存一项语言偏好（`piaoshu-lang`），用于下次访问记住 EN/中 选择，不上传、不用于识别身份；禁用 localStorage 时自动回落到 URL `?lang=` 与默认英文。字典以 `cache: no-store` 读取。

This is a static, read-only page: no cookies, no analytics, no tracking. `localStorage` stores only one language preference (`piaoshu-lang`) to remember EN/中 on the next visit; it is never uploaded or used to identify you. If localStorage is unavailable, the site falls back to the `?lang=` URL parameter and the English default. Dictionaries are fetched with `cache: no-store`.

**缓存版本号约定**：静态资源（CSS/JS/字典）以文件名与内容更新发布；若浏览器命中旧缓存，可在 URL 追加任意版本查询串（如 `?v=1.1.1`）强制刷新，不影响页面逻辑。

---

## 📝 License

本项目仅用于个人 / 社区迷因项目展示。如需引用，请注明出处。
