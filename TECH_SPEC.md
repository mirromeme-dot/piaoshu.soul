# piaoshu.soul 技术规范

## 1. 技术栈

- **框架**：纯静态 HTML5 + CSS3 + Vanilla JavaScript（无需构建步骤，便于直接部署到 GitHub Pages）。
- **样式**：原生 CSS 变量 + 少量关键帧动画。
- **字体**：Google Fonts CDN（Press Start 2P、VT323）。
- **图标**：自绘像素 PNG（16×16 / 32×32）；脚本生成 16 个图标，磁盘另有 1 个遗留 `rat.png` 未引用、未由脚本生成，不依赖外部图标库。
- **数据**：静态 JSON + `fetch`，无后端。
- **部署**：GitHub Pages（通过仓库 Settings > Pages 开启）。

## 2. 文件结构

```
piaoshu.soul/
├── index.html                  # 主入口
├── css/
│   ├── reset.css               # 基础重置
│   ├── variables.css           # CSS 变量
│   ├── win9x.css               # 复古 Windows 组件样式
│   ├── desktop.css             # 桌面/任务栏/背景
│   ├── windows.css             # 各窗口具体样式
│   ├── status.css              # Status.exe 监视器面板墙
│   ├── pixel-icons.css         # 像素图标渲染层
│   └── responsive.css          # 断点适配层（最后加载）
├── js/
│   ├── utils.js                # 拖拽、聚焦、剪贴板工具
│   ├── taskbar.js              # 开始菜单、任务栏
│   ├── windows.js              # 窗口管理器
│   ├── payroll.js              # Payroll.xls 数据渲染
│   ├── status.js               # Status.exe 面板墙渲染 + ticker
│   └── app.js                  # 初始化、事件绑定
├── data/
│   ├── payroll.json            # 分红数据源
│   └── status.json             # 监视器数据源（面板墙全部内容）
├── assets/
│   ├── icons/                  # 脚本生成 16 个 16x16 图标 + 遗留 rat.png 1 个（未引用）
│   └── images/
│       ├── piaoshu-hero.png    # 32x32 主视觉
│       └── piaoshu-hero-256.png # OG 分享图（主视觉放大版）
├── tools/
│   ├── gen-pixel-icons.py      # 图标生成脚本（零依赖，--preview 出拼版图）
│   ├── icon-preview.png        # 拼版预览图（生成产物，便于 review）
│   ├── mock-solana-rpc.py      # 本地 mock RPC，离线验证链上分支
│   ├── kb-test.html            # 键盘可访问性 + 768px 断点回归断言页
│   └── run-checks.py           # 一键静态检查（JS / JSON / 断言 / 断点）
├── DESIGN_SPEC.md
├── TECH_SPEC.md
└── README.md
```

**CSS 加载顺序即层叠顺序**，不能随意调整：

```
reset → variables → win9x → desktop → windows → status → pixel-icons → responsive
```

`responsive.css` 必须最后，它靠同特异性 + 后定义来覆盖桌面样式。

## 3. 关键实现点

### 3.1 拖拽窗口
- 监听 `mousedown` 在标题栏，`mousemove` 更新 `left/top`。
- 坐标换算到 `.windows-layer` 的包含块，限制在容器内。
- 拖拽时提升 `z-index`，并去掉仅用于 CSS 初始居中的 `transform`。

### 3.2 开始菜单
- 点击 Start 按钮切换 `.open` 类，`hidden` 与 `aria-expanded` 双向同步。
- 点击菜单项打开对应窗口。
- 点击桌面其他区域 / Esc 关闭菜单。

### 3.3 窗口状态
- 关闭：`hidden` + 从任务栏隐藏。
- 最小化：隐藏窗口，任务栏保留标签，再次点击还原。
- 最大化：适配 `.windows-layer` 尺寸，小屏下该按钮隐藏。

### 3.4 剪贴板复制
- 使用 `navigator.clipboard.writeText`。
- 降级：创建临时 `textarea` 并 `execCommand('copy')`。
- 成功后按钮文案变 `Copied!` 并触发 `.shake`，1.6s 后复原。

### 3.5 像素图标
- 源图 16×16（主视觉 32×32），CSS 尺寸只取整数倍，配合 `image-rendering: pixelated`。
- 生成脚本 `tools/gen-pixel-icons.py` 用字符网格描述图案，内置最小 PNG 编码器（`zlib` + `struct`），无第三方依赖。
- 网格宽度不一致会抛异常，防止静默生成歪图。
- `--preview` 输出拼版预览图（每格带网格线，便于判断 16×16 轮廓）；`--preview-only` 只重建预览；`--scale` / `--cols` / `--no-hero` 控制版式。
- 任务栏按钮图标由 `WindowManager` 从标题栏 `<img src>` 读取，不再依赖 `textContent`。

### 3.6 数据驱动渲染
- `js/payroll.js` 暴露 `Piaoshu.Payroll`，`init()` 时按优先级尝试数据源：

  ```
  Solana RPC → REMOTE_SOURCE → data/payroll.json → 保留 HTML 已有内容
  ```

- 链上分支：
  1. `getTokenSupply` 拿总供应量
  2. `getTokenLargestAccounts` 拿前 N 大 token account
  3. `getMultipleAccounts(encoding: base64)` 解析 owner —— SPL Token account 布局为 `mint[0..32] owner[32..64] amount[64..72]`，取 owner 后 base58 编码成钱包地址
  4. 按 `uiAmount / totalSupply` 折算 `poolSol` 的分摊
- 每次 RPC 带 `AbortController` 超时（默认 8s），任何一层抛错自动降级。
- 全部用 DOM API 逐节点构建，文本一律 `textContent`，避免外部数据注入 HTML。
- 合计、`=SUM(D2:Dn)`、状态栏 `Sum` 由数据推导，页面不写死任何数字。
- 排序：点击表头切换升降序，空值永远沉底（不随方向翻转）。
- 长钱包地址截断为 `So11…1112`，完整值放 `title`，避免表格被撑破。
- 离线验证：`tools/mock-solana-rpc.py` 提供符合真实响应格式的本地 RPC，owner 用真实 base58 地址解码的字节，可端到端验证 bs58 实现。

### 3.7 Status.exe 监视面板
- `js/status.js` 暴露 `Piaoshu.Status`，渲染 `#status-grid`（七块面板：NETWORK / SHIFT CLOCK / PAYROLL / TOKEN / HOLDER DISTRIBUTION / ROADMAP / ACTIVITY LOG）。
- 数据源降级链：`REMOTE_SOURCE` → `data/status.json` → 面板骨架占位。
- 面板全部 DOM API 构建；折线图是无依赖的 SVG（`polyline` + 面积填充 + 末端高亮点），延迟序列滚动时整图重建。
- ticker（默认 1400ms）：slot 单调递增、TPS 抖动、延迟序列 push/shift、值班时长累加。`document.hidden` 时暂停，`visibilitychange` 回到前台立刻补一次。
- 主窗口首屏的 `[data-stat]` 占位（holders / supply / paid / epoch / uptime）与面板共用同一份数据，由 `syncMainStats()` 同步。
- 工具条 `↻ refresh` 重读 JSON 不刷新页面；`#status-source` 在 demo 模式下黄字标注 `DEMO FEED`。

### 3.8 响应式断点

| 断点 | 行为 |
|---|---|
| `> 1024px` | 完整桌面，窗口可拖拽 / 并排 / 最大化 |
| `≤ 1024px` | 窗口宽度收敛到 `calc(100vw - 32px)` |
| `769–1023px` | 侧栏保持纵向图标列；窗口保留浮窗与拖拽；`body.is-mobile` 不添加，JS 仍按桌面处理 |
| `≤ 1000px` | Status 面板墙 4 列退 2 列 |
| `≤ 768px` | 窗口全屏堆叠；侧栏变自适应图标网格；任务栏只留图标；Barkley 层级压到窗口层之下 |
| `≤ 720px` | Status 面板墙 2 列退 1 列 |
| `≤ 480px` | 图标列更窄、字号更小、hero 缩到 96px |
| `hover: none` | 取消 hover 态，改用 `:active` 反馈，避免触摸设备"粘住" |

**JS 断点必须与 CSS 对齐**：`js/windows.js` 的 `MOBILE_BREAKPOINT = 768` 与 `responsive.css` 的 `max-width: 768px` 一致。若不一致，769–1023 区间会出现「CSS 还是桌面布局、JS 却按移动端处理」的错位。

侧栏网格用 `repeat(auto-fill, minmax(104px, 1fr))` 而非固定列数，任何宽度都不会溢出。

### 3.9 键盘可访问性
- 每个窗口 `tabindex=-1`（不进 Tab 序列，但可 `.focus()`）：`focusWindow()` 把 DOM 焦点同步移进活动窗口；若焦点已在窗口内部控件上则不抢（防打断表格里的输入）。
- `focusin` 委托：Tab 键把焦点移进某窗口控件时，同步该窗口为活动窗口（`is-focused` + z-index + 任务栏高亮），纯键盘用户可按 Tab 顺序切窗。
- Esc 统一分发在 `app.js bindKeyboard()`，只有一个监听器（taskbar.js 不再单独监听，避免一个 Esc 既关菜单又关窗口）：优先关开始菜单 → 其次关当前聚焦窗口。
- 焦点指示：`win9x.css` 里补齐 `.win9x-window__btn / .taskbar-item / .status-mint__copy / .excel__reload / .barkley__close` 等的 `:focus-visible` 虚线框。
- 回归测试：`tools/kb-test.html`（iframe 加载首页后跑 9 项断言，`--dump-dom` 取 `<p id="out">` 的 PASS/FAIL）。注意 harness 的 iframe 不能 `display:none`，否则窗口不可聚焦，全部 focus 断言会假失败。

### 3.10 深链接
- `index.html#window-payroll` 可直接打开指定窗口。
- `#payroll` 等价于 `#window-payroll`。
- 只匹配真实存在的 `.win9x-window`，`#buy` 之类的锚点不受影响。

## 4. 依赖

- Google Fonts: `https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap`
- 无 npm 依赖。图标生成脚本仅用 Python 标准库。

## 5. 构建与部署

1. 本地直接用浏览器打开 `index.html` 预览（`fetch` 需要 HTTP，数据表格建议用服务器方式）。
2. GitHub Pages：仓库 Settings > Pages > Source: Deploy from a branch > main / root。
3. 域名绑定：在仓库 Settings > Pages > Custom domain 添加域名，并配置 DNS。
4. 演示地址（CA 为占位符）：https://mirromeme-dot.github.io/piaoshu.soul/

> `.soul` / `.web4` 均不是真实 TLD（品牌口径），正式上线前需换用可注册域名。

## 6. 代码规范

- 使用语义化 HTML5 标签。
- CSS 类名采用 BEM 风格（`.win9x-window__titlebar`）。
- JS 使用 ES5 兼容写法 + IIFE 封装，挂到 `window.Piaoshu` 命名空间下。
- 所有颜色使用 CSS 变量。
- 像素图的 CSS 尺寸必须是源图尺寸的整数倍。

## 7. 安全

- Token 不写入代码文件，仅用于 git 远程认证。
- 合约地址使用占位符，实际部署前替换。
- 外部数据（钱包地址等）一律经 `textContent` 写入 DOM，不拼 `innerHTML`。
