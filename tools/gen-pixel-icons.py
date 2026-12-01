#!/usr/bin/env python3
"""
piaoshu.soul — pixel icon generator
-----------------------------------
No third-party dependencies. Writes 8-bit RGBA PNG files by hand (zlib + struct).

Each icon is declared as a character grid. Characters map to palette entries.
Grids are validated for width/height, so a typo fails loudly instead of
silently producing a skewed sprite.

Usage
-----
    python tools/gen-pixel-icons.py
        Write every icon to assets/icons/ and the hero to assets/images/.

    python tools/gen-pixel-icons.py --preview
        Also write a contact sheet (tools/icon-preview.png) showing every
        icon scaled up on one canvas, so you can eyeball the whole set
        without opening each 16x16 file individually.

    python tools/gen-pixel-icons.py --preview-only --scale 12 --cols 4
        Only rebuild the contact sheet, bigger cells, 4 per row.

    python tools/gen-pixel-icons.py --list
        Print the icon inventory and exit.
"""

import argparse
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(ROOT, "assets", "icons")
IMAGE_DIR = os.path.join(ROOT, "assets", "images")
TOOLS_DIR = os.path.join(ROOT, "tools")
DEFAULT_PREVIEW = os.path.join(TOOLS_DIR, "icon-preview.png")

# ---------------------------------------------------------------- palette ----
PALETTE = {
    ".": (0, 0, 0, 0),          # transparent
    "k": (13, 0, 21, 255),      # #0d0015  outline / near-black
    "p": (139, 61, 255, 255),   # #8b3dff  accent purple
    "P": (176, 107, 255, 255),  # #b06bff  light purple
    "d": (26, 5, 37, 255),      # #1a0525  deep purple
    "c": (0, 240, 255, 255),    # #00f0ff  accent cyan
    "C": (127, 255, 255, 255),  # #7fffff  light cyan
    "m": (255, 0, 212, 255),    # #ff00d4  accent pink
    "M": (255, 122, 224, 255),  # #ff7ae0  light pink
    "w": (240, 240, 240, 255),  # off white
    "g": (192, 192, 192, 255),  # win9x gray
    "G": (128, 128, 128, 255),  # dark gray
    "y": (255, 217, 61, 255),   # ticket yellow
    "Y": (255, 179, 0, 255),    # deep amber
    "e": (46, 204, 113, 255),   # excel green
    "r": (255, 59, 59, 255),    # danger red
    "n": (176, 112, 58, 255),   # #b0703a  dog brown (ears / shadow)
    "N": (222, 165, 104, 255),  # #dea568  dog tan (face)
    "t": (255, 138, 168, 255),  # #ff8aa8  tongue
}


# ------------------------------------------------------------------- png -----
def validate(grid, label):
    """Every row must be the same width, and every char must be in the palette."""
    if not grid:
        raise ValueError("%s: empty grid" % label)
    width = len(grid[0])
    for y, row in enumerate(grid):
        if len(row) != width:
            raise ValueError(
                "%s: row %d has %d chars, expected %d\n  %r"
                % (label, y, len(row), width, row)
            )
        for x, ch in enumerate(row):
            if ch not in PALETTE:
                raise ValueError("%s: unknown palette char %r at (%d,%d)"
                                 % (label, ch, x, y))
    return width, len(grid)


def encode_png(path, pixels, width, height):
    """pixels: list of rows, each row a list of (r,g,b,a) tuples."""
    raw = bytearray()
    for row in pixels:
        raw.append(0)              # filter type 0 (None)
        for px in row:
            raw.extend(px)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")

    with open(path, "wb") as fh:
        fh.write(png)
    return width, height, len(png)


def write_png(path, grid, scale=1):
    """Render a character grid to an RGBA PNG, scaled up with nearest-neighbour."""
    label = os.path.basename(path)
    width, height = validate(grid, label)

    out_w, out_h = width * scale, height * scale
    pixels = []
    for row in grid:
        line = []
        for ch in row:
            line.extend([PALETTE[ch]] * scale)
        for _ in range(scale):
            pixels.append(line)

    return encode_png(path, pixels, out_w, out_h)


def write_preview(path, icons, hero=None, scale=8, cols=6, pad=10,
                  bg=(24, 4, 36, 255), grid=(52, 16, 78, 255)):
    """
    Contact sheet: every icon scaled up and laid out on one canvas.

    Each cell gets a faint grid square behind it so you can judge the 16x16
    silhouette — a sprite that reads well on a busy background may turn to
    mush once you see its actual footprint.
    """
    names = sorted(icons)
    cell = 16 * scale
    rows = (len(names) + cols - 1) // cols

    hero_scale = max(1, scale // 2)
    hero_size = 32 * hero_scale if hero else 0

    width = cols * (cell + pad) + pad
    height = rows * (cell + pad) + pad + (hero_size + pad if hero else 0)

    canvas = [[bg] * width for _ in range(height)]

    def blit(grid_rows, ox, oy, s, draw_grid=True):
        gw = len(grid_rows[0])
        gh = len(grid_rows)
        if draw_grid:
            for y in range(gh * s):
                for x in range(gw * s):
                    if (x // s) % 4 == 0 or (y // s) % 4 == 0:
                        py, px = oy + y, ox + x
                        if 0 <= py < height and 0 <= px < width:
                            canvas[py][px] = grid
        for y, row in enumerate(grid_rows):
            for x, ch in enumerate(row):
                color = PALETTE[ch]
                if color[3] == 0:
                    continue
                for dy in range(s):
                    for dx in range(s):
                        py, px = oy + y * s + dy, ox + x * s + dx
                        if 0 <= py < height and 0 <= px < width:
                            canvas[py][px] = color

    for i, name in enumerate(names):
        ox = pad + (i % cols) * (cell + pad)
        oy = pad + (i // cols) * (cell + pad)
        blit(icons[name], ox, oy, scale)

    if hero:
        hy = pad + rows * (cell + pad)
        blit(hero, pad, hy, hero_scale, draw_grid=False)

    return encode_png(path, canvas, width, height)


# ----------------------------------------------------------------- icons -----
ICONS = {}

# 1. Piaoshu.exe — the dog (用户属狗，主角是狗不是老鼠)
ICONS["dog"] = [
    "................",
    "..kkkk....kkkk..",
    ".knnnnk..knnnnk.",
    ".knnnnkkkknnnnk.",
    "knnnnnnnnnnnnnnk",
    "knnnnnnnnnnnnnnk",
    "knnkknnnnnnkknnk",
    "knnkknnnnnnkknnk",
    "knnnnnnkknnnnnnk",
    ".knnnnkwwknnnnk.",
    ".knnkwwwwwwknnk.",
    "..knkwwwwwwknk..",
    "...kkkttttkkk...",
    "....kkkkkkkk....",
    "................",
    "................",
]

# 2. Rewards — coin
ICONS["coin"] = [
    "................",
    ".....kkkkkk.....",
    "...kkyyyyyykk...",
    "..kyyYYYYYYyyk..",
    ".kyYYYYYYYYYYyk.",
    ".kyYYkkkkkkYYyk.",
    "kyYYkkyyyykkyYyk",
    "kyYYkyywwyykyYyk",
    "kyYYkyywwyykyYyk",
    "kyYYkkyyyykkyYyk",
    ".kyYYkkkkkkYYyk.",
    ".kyYYYYYYYYYYyk.",
    "..kyyYYYYYYyyk..",
    "...kkyyyyyykk...",
    ".....kkkkkk.....",
    "................",
]

# 3. Telegram — solid send chevron (reads cleanly at 16px)
ICONS["telegram"] = [
    "................",
    "................",
    "..kk............",
    "..kck...........",
    "..kcck..........",
    "..kccck.........",
    "..kcccck........",
    "..kccccck.......",
    "..kcccccck......",
    "..kccccck.......",
    "..kcccck........",
    "..kccck.........",
    "..kcck..........",
    "..kck...........",
    "..kk............",
    "................",
]

# 4. X.com — the logo mark
ICONS["x"] = [
    "................",
    "..kkkkkkkkkkkk..",
    "..kddddddddddk..",
    "..kddddddddddk..",
    "..kddwwddwwddk..",
    "..kdddwwwwdddk..",
    "..kddddwwddddk..",
    "..kddddwwddddk..",
    "..kdddwwwwdddk..",
    "..kddwwddwwddk..",
    "..kddddddddddk..",
    "..kddddddddddk..",
    "..kddddddddddk..",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
]

# 5. About.txt — notepad page
ICONS["doc"] = [
    "................",
    "...kkkkkkkk.....",
    "...kwwwwwwkk....",
    "...kwwwwwwkwk...",
    "...kwwwwwwkkkk..",
    "...kwwwwwwwwk...",
    "...kwGGGGwwwk...",
    "...kwwwwwwwwk...",
    "...kwGGGGGwwk...",
    "...kwwwwwwwwk...",
    "...kwGGGGwwwk...",
    "...kwwwwwwwwk...",
    "...kwGGGGGGwk...",
    "...kwwwwwwwwk...",
    "...kkkkkkkkkk...",
    "................",
]

# 6. Careers — briefcase
ICONS["briefcase"] = [
    "................",
    ".....kkkkk......",
    ".....kPPPk......",
    ".....kPPPk......",
    "..kkkkkkkkkkk...",
    "..kPPPPPPPPPk...",
    "..kPppppppppk...",
    "..kPppppppppk...",
    "..kPppkkkpppk...",
    "..kPppkwkpppk...",
    "..kPppkkkpppk...",
    "..kPppppppppk...",
    "..kPppppppppk...",
    "..kkkkkkkkkkk...",
    "................",
    "................",
]

# 7. Payroll.xls — spreadsheet
ICONS["sheet"] = [
    "................",
    "..kkkkkkkkkkkk..",
    "..keeeeeeeeeek..",
    "..keewwewwweeek.",
    "..keewwewwweeek.",
    "..keeeeeeeeeek..",
    "..kewwwwewwwwek.",
    "..keeeeeeeeeek..",
    "..kewwwwewwwwek.",
    "..keeeeeeeeeek..",
    "..kewwwwewwwwek.",
    "..keeeeeeeeeek..",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
    "................",
]

# 8. Onboarding.doc — employee badge
ICONS["badge"] = [
    "................",
    "......kkkk......",
    "......k..k......",
    "..kkkkkkkkkkkk..",
    "..kwwwwwwwwwwk..",
    "..kwwkkkkkkwwk..",
    "..kwkggggggkwk..",
    "..kwkgGwwGgkwk..",
    "..kwkgGwwGgkwk..",
    "..kwkggggggkwk..",
    "..kwwkkkkkkwwk..",
    "..kwwwwwwwwwwk..",
    "..kwwppppppwwk..",
    "..kwwppppppwwk..",
    "..kkkkkkkkkkkk..",
    "................",
]

# 9. Inbox — envelope
ICONS["inbox"] = [
    "................",
    "................",
    "..kkkkkkkkkkkk..",
    "..kwwwwwwwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kwcwwwwwwcwk..",
    "..kwwcwwwwcwwk..",
    "..kwwwcwwcwwwk..",
    "..kwwwwccwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
]

# 10. Buy — shopping bag
ICONS["bag"] = [
    "................",
    "...kkk...kkk....",
    "...k.k...k.k....",
    "...k.k...k.k....",
    "..kkkkkkkkkkk...",
    "..kmmmmmmmmmk...",
    "..kmmmmmmmmmk...",
    "..kmmwwwwmmmk...",
    "..kmmwwwwmmmk...",
    "..kmmmmmmmmmk...",
    "..kmmmmmmmmmk...",
    "..kmmmmmmmmmk...",
    "..kkkkkkkkkkk...",
    "................",
    "................",
    "................",
]

# 11. Help — question mark
ICONS["help"] = [
    "................",
    "....kkkkkk......",
    "...kcccccck.....",
    "..kcccccccck....",
    "..kccckkccck....",
    "..kcck..kcck....",
    "..kcck..kcck....",
    "...kkk..kcck....",
    ".......kccck....",
    "......kccck.....",
    "......kcck......",
    "......kkkk......",
    "......kcck......",
    "......kcck......",
    "......kkkk......",
    "................",
]

# 12. Shut Down — power symbol
ICONS["power"] = [
    "................",
    ".......kk.......",
    "......krrk......",
    "......krrk......",
    "...kkkrrkkkkk...",
    "..krrrrkkrrrrk..",
    ".krrrk....krrrk.",
    ".krrk......krrk.",
    "krrk........krrk",
    "krrk........krrk",
    "krrk........krrk",
    ".krrk......krrk.",
    ".krrrk....krrrk.",
    "..krrrrkkrrrrk..",
    "...kkkkkkkkkk...",
    "................",
]

# extra — Barkley the HR bot
ICONS["bot"] = [
    "................",
    "....kkkkkkkk....",
    "...kcccccccck...",
    "...kcCccccCck...",
    "...kcCccccCck...",
    "...kcccccccck...",
    "...kcckwwkcck...",
    "...kckwwwwkck...",
    "...kckwwwwkck...",
    "...kcckwwkcck...",
    "...kcccccccck...",
    "...kcckkkkcck...",
    "...kcccccccck...",
    "....kkkkkkkk....",
    "................",
    "................",
]

# extra — upward trend arrow (Chart button)
ICONS["chart"] = [
    "................",
    "................",
    ".......kk.......",
    "......kcck......",
    ".....kcccck.....",
    "....kcccccck....",
    "...kcccccccck...",
    ".......cc.......",
    ".......cc.......",
    ".......cc.......",
    ".......cc.......",
    ".......cc.......",
    ".......cc.......",
    ".....kkkkkk.....",
    "................",
    "................",
]

# extra — ticket stub (hero decoration + easter egg)
ICONS["ticket"] = [
    "................",
    "................",
    "..kkkkkkkkkkkk..",
    "..kyyyyyyyyyyk..",
    "..kyYYyyyyYYyk..",
    "..kyYYyyyyYYyk..",
    "..kyyyyyyyyyyk..",
    "..kykkkkkkkkyk..",
    "..kyyyyyyyyyyk..",
    "..kyYYYYYYYYyk..",
    "..kyyyyyyyyyyk..",
    "..kykkkkkkkkyk..",
    "..kyyyyyyyyyyk..",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
]


# ------------------------------------------------------------------ hero -----
def _blank(w, h):
    return [['.'] * w for _ in range(h)]


def _ellipse(g, cx, cy, rx, ry, ch):
    h, w = len(g), len(g[0])
    for y in range(h):
        for x in range(w):
            if rx <= 0 or ry <= 0:
                continue
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                g[y][x] = ch


def _rect(g, x0, y0, x1, y1, ch):
    h, w = len(g), len(g[0])
    for y in range(max(0, y0), min(h, y1 + 1)):
        for x in range(max(0, x0), min(w, x1 + 1)):
            g[y][x] = ch


def _outline(g, ch='k'):
    """给所有不透明像素外侧补一圈描边。像素图没有描边在深色背景上会散架。"""
    h, w = len(g), len(g[0])
    out = [row[:] for row in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] == '.':
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and g[ny][nx] == '.':
                    out[ny][nx] = ch
    return out


def _line(g, x0, y0, x1, y1, ch):
    """Bresenham，用来画监视器里的波形。"""
    dx = abs(x1 - x0)
    dy = -abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx + dy
    while True:
        if 0 <= y0 < len(g) and 0 <= x0 < len(g[0]):
            g[y0][x0] = ch
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def build_monitor_icon():
    """16x16 显示器 + 波形，给 Status.exe 用。"""
    g = _blank(16, 16)
    _rect(g, 1, 2, 14, 12, 'd')      # 屏幕
    _rect(g, 2, 3, 13, 11, 'd')

    wave = [(3, 9), (5, 9), (6, 5), (8, 10), (10, 4), (12, 8), (13, 8)]
    for i in range(len(wave) - 1):
        _line(g, wave[i][0], wave[i][1], wave[i + 1][0], wave[i + 1][1], 'c')
    for x, y in wave:
        g[y][x] = 'c'

    _rect(g, 6, 13, 9, 14, 'G')      # 底座
    return [''.join(r) for r in _outline(g)]


def build_dog_hero(size=32):
    """
    32x32 狗头。手写 32 行字符网格太容易数错，这里用几何图元拼：
    垂耳(长椭圆) -> 头(大椭圆) -> 吻部(下方椭圆) -> 鼻子 -> 舌头 -> 描边。

    和老鼠的关键区别：
      - 耳朵不是立在头顶的圆片，而是垂到脸颊两侧的长条
      - 吻部向前突出，白色，占据下半张脸
      - 有舌头
    """
    g = _blank(size, size)
    c = size / 2.0            # 16
    u = size / 32.0           # 1.0，方便按 32 网格思维排版

    # 垂耳：两个竖长椭圆，垂到脸颊两侧，比头更靠外
    _ellipse(g, c - 11.4 * u, c - 1.6 * u, 3.9 * u, 8.8 * u, 'n')
    _ellipse(g, c + 11.4 * u, c - 1.6 * u, 3.9 * u, 8.8 * u, 'n')

    # 头：比耳朵窄一点，让耳朵露出来
    _ellipse(g, c, c - 2.2 * u, 9.6 * u, 9.6 * u, 'N')

    # 吻部：下半张脸向前突出，白色
    _ellipse(g, c, c + 6.8 * u, 6.4 * u, 5.0 * u, 'w')

    # 鼻子：吻部顶端一个小方块
    _rect(g, int(c - 1.5 * u), int(c + 3.6 * u), int(c + 1.5 * u), int(c + 4.8 * u), 'k')

    # 舌头：鼻子正下方，垂出吻部边缘
    _rect(g, int(c - 1.5 * u), int(c + 9.0 * u), int(c + 1.5 * u), int(c + 12.4 * u), 't')

    # 眼睛：3x3 黑块 + 左上角 1px 高光（高光太大整张脸会变成"受惊"表情）
    ey = int(c - 5.0 * u)
    for ex in (int(c - 4.4 * u), int(c + 4.4 * u)):
        _rect(g, ex - 1, ey, ex + 1, ey + 2, 'k')
        _rect(g, ex - 1, ey, ex - 1, ey, 'w')

    return [''.join(row) for row in _outline(g)]


# 主窗口里的大图
HERO = build_dog_hero()

# 生成型图标必须在函数定义之后注册
ICONS["monitor"] = build_monitor_icon()


def build_icons():
    os.makedirs(ICON_DIR, exist_ok=True)
    os.makedirs(IMAGE_DIR, exist_ok=True)

    total = 0
    for name, grid in sorted(ICONS.items()):
        path = os.path.join(ICON_DIR, name + ".png")
        w, h, size = write_png(path, grid, scale=1)
        total += size
        print("  %-16s %2dx%-2d  %5d B" % (name + ".png", w, h, size))

    path = os.path.join(IMAGE_DIR, "piaoshu-hero.png")
    w, h, size = write_png(path, HERO, scale=1)
    total += size
    print("  %-16s %2dx%-2d  %5d B" % ("piaoshu-hero.png", w, h, size))

    # og:image 用的大图：同一个 hero 放大 8 倍到 256x256。
    # 社交卡片抓取器不认 32x32，太小会直接忽略。
    path = os.path.join(IMAGE_DIR, "piaoshu-hero-256.png")
    w, h, size = write_png(path, HERO, scale=8)
    total += size
    print("  %-16s %2dx%-2d  %5d B" % ("piaoshu-hero-256.png", w, h, size))

    print("\n%d files, %.1f KB total" % (len(ICONS) + 2, total / 1024.0))
    return total


def build_preview(path, scale, cols, include_hero):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    w, h, size = write_preview(
        path,
        ICONS,
        hero=HERO if include_hero else None,
        scale=scale,
        cols=cols,
    )
    rel = os.path.relpath(path, ROOT)
    print("\npreview -> %s  (%dx%d, %d cells, %.1f KB)"
          % (rel, w, h, len(ICONS), size / 1024.0))
    return path


def main():
    parser = argparse.ArgumentParser(
        description="Generate piaoshu.soul pixel icons.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    parser.add_argument("--preview", nargs="?", const=DEFAULT_PREVIEW,
                        metavar="PATH",
                        help="also write a contact sheet (default: tools/icon-preview.png)")
    parser.add_argument("--preview-only", action="store_true",
                        help="skip writing the individual icons, only build the sheet")
    parser.add_argument("--scale", type=int, default=8,
                        help="preview magnification per source pixel (default: 8)")
    parser.add_argument("--cols", type=int, default=6,
                        help="icons per preview row (default: 6)")
    parser.add_argument("--no-hero", action="store_true",
                        help="leave the 32x32 hero out of the contact sheet")
    parser.add_argument("--list", action="store_true",
                        help="print the icon inventory and exit")
    args = parser.parse_args()

    if args.list:
        print("%d icons + hero" % len(ICONS))
        for name in sorted(ICONS):
            w, h = validate(ICONS[name], name)
            print("  %-16s %dx%d" % (name, w, h))
        print("  %-16s %dx%d" % ("piaoshu-hero", len(HERO[0]), len(HERO)))
        return

    want_preview = args.preview is not None or args.preview_only

    if not args.preview_only:
        build_icons()

    if want_preview:
        path = args.preview if args.preview is not None else DEFAULT_PREVIEW
        build_preview(os.path.abspath(path), args.scale, args.cols,
                      not args.no_hero)


if __name__ == "__main__":
    main()
