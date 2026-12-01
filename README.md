# piaoshu.web4

> **$PIAOSHU on Solana** — *IT'S LITERALLY JUST A RAT WIF A TICKET.*

一个复古 Windows 95/98 风格的迷因币落地页。打开就是一台老式桌面电脑：可以拖动窗口、点开始菜单、读记事本、看工资表，还有一个 HR 机器人 Barkley 在右下角问你「要不要入职」。

---

## ✨ 项目简介

piaoshu 是一只在地铁站捡到一张票的老鼠。它决定去上班，并把工资发给持有它的人。这个网站就是它的「桌面」。

- 单文件静态站点，纯 HTML5 + CSS3 + Vanilla JS，**零构建步骤**。
- 复古桌面操作系统体验：可拖拽窗口、开始菜单、任务栏、时钟。
- 荒诞打工鼠叙事 + 紫色霓虹迷因美学。
- 响应式：桌面端完整体验，移动端窗口堆叠 + 简化任务栏 dock。

---

## 🎨 设计灵感

参考 [dogwifjob.com](https://dogwifjob.com) 的复古 Windows 桌面玩法，结合 Y2K / 像素 / CRT 扫描线美学：

- **配色**：深紫宇宙背景（`#0d0015`）+ 亮紫（`#8b3dff`）+ 青色霓虹（`#00f0ff`）+ 粉色强调（`#ff00d4`）。
- **字体**：标题用 `Press Start 2P` 像素字体，正文用 `VT323`，记事本用等宽字体。
- **交互戏剧感**：窗口拖动阴影、按钮凹陷、状态灯呼吸、CA 复制成功抖动反馈。
- **细节彩蛋**：Barkley 机器人弹窗、Excel 工资表、Word 入职指南。

详细设计规范见 [`DESIGN_SPEC.md`](./DESIGN_SPEC.md)，技术实现见 [`TECH_SPEC.md`](./TECH_SPEC.md)。

---

## 📁 文件结构

```
piaoshu.web4/
├── index.html              # 主入口（桌面 + 所有窗口 + 任务栏）
├── css/
│   ├── reset.css           # 基础重置
│   ├── variables.css       # CSS 变量（颜色 / 字体 / 间距）
│   ├── win9x.css           # 复古 Windows 通用组件（窗口、按钮、状态栏）
│   ├── desktop.css         # 桌面 / 背景 / 图标 / 任务栏 / 开始菜单
│   └── windows.css         # 各窗口具体样式（主窗、记事本、Excel、Word、Barkley）
├── js/
│   ├── utils.js            # 拖拽、聚焦、剪贴板工具
│   ├── taskbar.js          # 开始菜单、任务栏、时钟
│   ├── windows.js          # 窗口管理器（打开/最小化/最大化/关闭/z-index）
│   └── app.js              # 初始化与事件绑定
├── assets/
│   ├── images/             # 头像、主视觉图（当前用 emoji / SVG 占位）
│   └── fonts/              # 备用本地字体（可选）
├── DESIGN_SPEC.md
├── TECH_SPEC.md
└── README.md
```

---

## 🚀 本地运行

无需安装依赖、无需构建。三种方式任选其一：

### 方式一：直接打开

双击 `index.html`，浏览器中即可预览。

> 注：部分浏览器对 `file://` 下的 `navigator.clipboard` 有限制，复制功能会自动降级为 `execCommand`。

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

---

## 🔗 自定义域名（piaoshu.web4）

> ⚠️ 说明：`piaoshu.web4` 并非标准 ICANN 顶级域（`.web4` 不是真实 TLD）。若要正式对外使用，请在注册商处确认可用的域名，例如 `piaoshu.xyz`、`piaoshu.gg` 等。下面的流程对任何自定义域名都适用。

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

## ⚠️ 免责声明

`$PIAOSHU` 是一个迷因币（meme coin），没有内在价值，也不构成任何投资建议。合约地址目前为占位符，请在上线前替换为真实地址。本网站仅供娱乐。

---

## 📝 License

本项目仅用于个人 / 社区迷因项目展示。如需引用，请注明出处。
