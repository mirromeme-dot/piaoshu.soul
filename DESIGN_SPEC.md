# piaoshu.web4 设计规范

> 参考：dogwifjob.com — 复古 Windows 95/98/XP 桌面 + 紫色霓虹迷因风格。

## 1. 设计关键词

- **Y2K / 复古 Windows 桌面**：可拖动窗口、开始菜单、任务栏、记事本、IE 弹窗。
- **迷因币叙事**：可爱动物主角（票鼠 / Piaoshu）+ 荒诞 Slogan。
- **紫色霓虹主色调**：深紫背景 + 亮紫/青色强调 + 像素字体。
- **交互戏剧感**：窗口抖动、弹窗机器人、CRT 扫描线、剪贴板复制反馈。

## 2. 色彩系统

| Token | Hex | 用途 |
|-------|-----|------|
| `--bg-deep` | `#0d0015` | 主背景、宇宙紫黑 |
| `--bg-purple` | `#1a0525` | 桌面渐变、窗口阴影 |
| `--accent-purple` | `#8b3dff` | 主按钮、高亮、开始菜单 |
| `--accent-cyan` | `#00f0ff` | 状态灯、链接、霓虹光 |
| `--accent-pink` | `#ff00d4` | 标题渐变、强调文字 |
| `--win-gray` | `#c0c0c0` | Win9x 按钮/标题栏 |
| `--win-dark` | `#808080` | 边框阴影 |
| `--win-light` | `#ffffff` | 高光边框 |
| `--text-light` | `#f0e6ff` | 主文字 |
| `--text-dark` | `#0d0015` | 按钮内文字 |

## 3. 字体

- **标题/像素文字**：`Press Start 2P`（Google Fonts）或 `VT323`。
- **正文/界面**：`MS Sans Serif`、`Tahoma`、`Arial` 回退。
- **记事本**：`Consolas`、`Courier New` 等宽字体。

## 4. 页面结构

```
桌面容器 (desktop)
├── 背景层：星空/网格 + CRT 扫描线
├── 左侧任务栏 / 开始菜单图标
├── 可拖动窗口层
│   ├── Piaoshu.exe 主窗口（居中）
│   │   ├── 标题栏 + 最小化/最大化/关闭
│   │   ├── 状态条：🟢 STATUS: CLOCKED IN | X SOL PAID TO HOLDERS
│   │   ├── 头像 + 标题 + Slogan + 主视觉图
│   │   ├── CTA 按钮：Buy $PIAOSHU, Chart, Follow X, Join TG
│   │   └── CA 复制框
│   ├── About.txt 记事本窗口
│   ├── Payroll.xls Excel 窗口（占位/表格）
│   ├── Onboarding.doc Word 窗口（路线图/入职）
│   └── Barkley 弹窗（右下角机器人）
└── 底部任务栏（Windows 98 风格）
```

## 5. 核心组件

### 5.1 Win9xWindow
- 经典灰色标题栏，左侧 icon + 标题，右侧 3 个按钮。
- 双层边框：外白内黑凸起效果。
- 可拖拽、可聚焦（z-index 提升）。
- 最小化 / 最大化 / 关闭状态。

### 5.2 StartMenu / Taskbar
- 左下角 "Start" 按钮，点击展开左侧菜单。
- 菜单项带图标：Piaoshu.exe、Rewards、About.txt、Careers、Payroll.xls、Onboarding.doc、Inbox、Buy、Telegram、X.com、Help、Shut Down。
- 选中高亮蓝色。

### 5.3 Notepad
- 纯白背景、等宽字体、菜单栏 File/Edit/Format/View/Help。
- 底部状态栏显示 Ln/Col。

### 5.4 Barkley Chat Popup
- 右下角固定/可拖小窗口。
- 头像 + 对话气泡 + 按钮选项。

### 5.5 CA Copy Field
- 输入框展示合约地址，Copy 按钮点击后反馈 "Copied!"。

## 6. 文案基调

荒诞、自嘲、打工鼠叙事。参考：

- 标题：`PIAOSHU.WEB4`
- 副标题：`$PIAOSHU on Solana`
- Slogan：`IT'S LITERALLY JUST A RAT WIF A TICKET.`
- 短说明：`piaoshu found a ticket. This rat got a job. He clocked in so you could clock gains.`
- About.txt：讲述票鼠被迫上班、追逐薪水、不知道自己在做什么的幽默故事。

## 7. 响应式

- 桌面：完整窗口桌面体验。
- 移动端：窗口自动铺满/堆叠，左侧图标隐藏到汉堡菜单，任务栏简化。

## 8. 动画与微交互

- 窗口拖拽带轻微阴影。
- 按钮按下凹陷（active 状态）。
- 状态灯呼吸动画。
- 文本闪烁光标（可选）。
- 复制成功时按钮变色 + 抖动提示。
