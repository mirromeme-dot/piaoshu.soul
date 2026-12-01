# piaoshu.web4 技术规范

## 1. 技术栈

- **框架**：纯静态 HTML5 + CSS3 + Vanilla JavaScript（无需构建步骤，便于直接部署到 GitHub Pages）。
- **样式**：原生 CSS 变量 + 少量关键帧动画。
- **字体**：Google Fonts CDN（Press Start 2P、VT323）。
- **图标**：SVG 内联 / Emoji，不依赖外部图标库。
- **部署**：GitHub Pages（通过仓库 Settings > Pages 开启）。

## 2. 文件结构

```
piaoshu.web4/
├── index.html              # 主入口
├── css/
│   ├── reset.css           # 基础重置
│   ├── variables.css       # CSS 变量
│   ├── win9x.css           # 复古 Windows 组件样式
│   ├── desktop.css         # 桌面/任务栏/背景
│   └── windows.css         # 各窗口具体样式
├── js/
│   ├── utils.js            # 拖拽、聚焦、剪贴板工具
│   ├── taskbar.js          # 开始菜单、任务栏
│   ├── windows.js          # 窗口管理器
│   └── app.js              # 初始化、事件绑定
├── assets/
│   ├── images/
│   │   ├── piaoshu-avatar.png   # 头像（可用 SVG/emoji 占位）
│   │   └── piaoshu-hero.png     # 主视觉图
│   └── fonts/              # 备用字体（可选）
├── DESIGN_SPEC.md
├── TECH_SPEC.md
└── README.md
```

## 3. 关键实现点

### 3.1 拖拽窗口
- 监听 `mousedown` 在标题栏，`mousemove` 更新 `left/top`。
- 限制在桌面容器内。
- 拖拽时提升 `z-index`。

### 3.2 开始菜单
- 点击 Start 按钮切换 `.open` 类。
- 点击菜单项打开对应窗口（未实现窗口用 `alert` 占位）。
- 点击桌面其他区域关闭菜单。

### 3.3 窗口状态
- 关闭：隐藏/从 DOM 移除（保留任务栏图标可重新打开）。
- 最小化：隐藏窗口，任务栏保留标签。
- 最大化：适配桌面容器（移动端默认最大化）。

### 3.4 剪贴板复制
- 使用 `navigator.clipboard.writeText`。
- 降级：创建临时 `textarea` 并 `execCommand('copy')`。

### 3.5 响应式断点
- `>=1024px`：完整桌面布局。
- `<1024px`：窗口全屏堆叠，隐藏左侧图标栏，任务栏变底部 dock。

## 4. 依赖

- Google Fonts: `https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap`
- 无 npm 依赖。

## 5. 构建与部署

1. 本地直接用浏览器打开 `index.html` 预览。
2. GitHub Pages：仓库 Settings > Pages > Source: Deploy from a branch > main / root。
3. 域名绑定：在仓库 Settings > Pages > Custom domain 添加 `piaoshu.web4`，并配置 DNS。

## 6. 代码规范

- 使用语义化 HTML5 标签。
- CSS 类名采用 BEM 风格（`.win9x-window__titlebar`）。
- JS 使用 ES6+，避免全局污染，功能模块化。
- 所有颜色使用 CSS 变量。

## 7. 安全

- Token 不写入代码文件，仅用于 git 远程认证。
- 合约地址使用占位符，实际部署前替换。
