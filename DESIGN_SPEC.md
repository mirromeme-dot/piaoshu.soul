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

### 5.6 像素图标系统

图标统一为**手绘像素网格**，不用 emoji，也不用线性图标库。理由：emoji 在不同系统上字形完全不一样（Windows 是彩色扁平、macOS 是拟物、Android 又是另一套），会直接破坏「同一台 98 电脑」的幻觉。

| 规格 | 值 |
|---|---|
| 逻辑画布 | 16×16（主视觉 32×32） |
| 描边 | 1px，颜色 `#0d0015`（`--bg-deep`） |
| 调色 | 严格取自 `--accent-*` / `--win-*` / 票根黄 `#ffd93d` |
| 显示尺寸 | 16 / 32 / 48 / 128 / 192 px，均为整数倍 |
| 缩放算法 | `image-rendering: pixelated`（最近邻，绝不插值） |

**绘制原则**

1. 先定外轮廓（1px 深色描边），再填色——没有描边的像素图在深紫背景上会散架。
2. 一个图标只用 2–3 个色阶，靠形状而不是渐变区分。
3. 16px 下细节上限：眼睛 2×2、描边 1px。超过这个粒度必然糊成一团。
4. 语义优先于写实：Telegram 用「发送箭头」而不是纸飞机剪影——16px 下纸飞机的斜边会退化成一条勾。

**图标清单**

| 文件 | 语义 | 主色 |
|---|---|---|
| `rat.png` | Piaoshu 本人 | 灰 + 粉耳 |
| `coin.png` | Rewards | 金黄 |
| `telegram.png` | Telegram / 发送 | 青 |
| `x.png` | X.com | 深底白 X |
| `doc.png` | About.txt | 白纸 |
| `briefcase.png` | Careers | 紫 |
| `sheet.png` | Payroll.xls | Excel 绿 |
| `badge.png` | Onboarding.doc | 白卡 + 紫条 |
| `inbox.png` | Inbox | 白信封 + 青 V |
| `bag.png` | Buy | 粉 |
| `help.png` | Help | 青问号 |
| `power.png` | Shut Down | 红环 |
| `bot.png` | Barkley | 青机器人 |
| `ticket.png` | 票根（hero 装饰 / 彩蛋） | 票根黄 |

主视觉 `piaoshu-hero.png` 是 32×32 的正面头像：粉色圆耳、灰色脸、2×2 方眼白瞳、粉色鼻子。耳朵与头顶之间刻意留一道灰色分界——否则整片粉色会读成一顶帽子。

## 6. 文案基调

荒诞、自嘲、打工鼠叙事。参考：

- 标题：`PIAOSHU.WEB4`
- 副标题：`$PIAOSHU on Solana`
- Slogan：`IT'S LITERALLY JUST A RAT WIF A TICKET.`
- 短说明：`piaoshu found a ticket. This rat got a job. He clocked in so you could clock gains.`
- About.txt：讲述票鼠被迫上班、追逐薪水、不知道自己在做什么的幽默故事。

## 7. 响应式

桌面隐喻在小屏上会失效——几个 720px 宽的窗口叠在 390px 的屏幕上，只剩互相遮挡的碎片。所以窄屏换一套心智模型：

| 宽度 | 视觉 |
|---|---|
| > 1024px | 完整桌面：窗口浮在星空背景上，可拖拽、可并排 |
| ≤ 1024px | 窗口宽度收敛，仍保留浮窗感 |
| ≤ 768px | **窗口全屏**，桌面退化为图标网格（自适应 3–7 列），任务栏只留图标 |
| ≤ 480px | 图标列更窄、字号降一档、hero 从 192px 缩到 96px |

三条原则：

1. **一屏一窗**。全屏窗口下隐藏最大化按钮（已经最大了），关闭按钮回到图标网格。
2. **不缩字到不可读**。宁可折行、横向滚动，也不把 11px 压到 8px。状态栏允许 `flex-wrap`。
3. **触摸设备取消 hover**。`@media (hover: none)` 下把 hover 高亮改到 `:active`，避免点完之后状态"粘住"。

## 8. 动画与微交互

- 窗口拖拽带轻微阴影。
- 按钮按下凹陷（active 状态）。
- 状态灯呼吸动画。
- 文本闪烁光标（可选）。
- 复制成功时按钮变色 + 抖动提示。
- 像素 hero 缓慢上下浮动（`hero-bob`），票根轻微摇摆，周期一致所以不会互相打架。
- `prefers-reduced-motion: reduce` 下所有循环动画停止，只保留状态切换。
