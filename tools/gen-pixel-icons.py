#!/usr/bin/env python3
"""
piaoshu.web4 — pixel icon generator
-----------------------------------
No third-party dependencies. Writes 8-bit RGBA PNG files by hand (zlib + struct).

Each icon is declared as a character grid. Characters map to palette entries.
Grids are validated for width/height, so a typo fails loudly instead of
silently producing a skewed sprite.

Usage:  python tools/gen-pixel-icons.py
"""

import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_DIR = os.path.join(ROOT, "assets", "icons")
IMAGE_DIR = os.path.join(ROOT, "assets", "images")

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
}


# ------------------------------------------------------------------- png -----
def write_png(path, grid, scale=1):
    """Render a character grid to an RGBA PNG, scaled up with nearest-neighbour."""
    height = len(grid)
    width = len(grid[0])

    for y, row in enumerate(grid):
        if len(row) != width:
            raise ValueError(
                "%s: row %d has %d chars, expected %d\n  %r"
                % (os.path.basename(path), y, len(row), width, row)
            )

    out_w, out_h = width * scale, height * scale
    raw = bytearray()
    for y in range(height):
        row = grid[y]
        line = bytearray()
        for x in range(width):
            ch = row[x]
            if ch not in PALETTE:
                raise ValueError("%s: unknown palette char %r at (%d,%d)"
                                 % (os.path.basename(path), ch, x, y))
            line.extend(PALETTE[ch] * scale)
        for _ in range(scale):
            raw.append(0)          # filter type 0 (None)
            raw.extend(line)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", out_w, out_h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")

    with open(path, "wb") as fh:
        fh.write(png)
    return out_w, out_h, len(png)


# ----------------------------------------------------------------- icons -----
ICONS = {}

# 1. Piaoshu.exe — the rat
ICONS["rat"] = [
    "................",
    "..kkk......kkk..",
    ".kmmmkk..kkmmmk.",
    ".kmmmmkkkkmmmmk.",
    "kkmmmmmmmmmmmmkk",
    "kmmmgggggggggmmk",
    "kmmgggggggggggmk",
    ".kggggggggggggk.",
    ".kgkkggggggkkgk.",
    ".kgkkggggggkkgk.",
    ".kggggggggggggk.",
    "..kgggggggggggk.",
    "...kggggggggk...",
    "....kggmmggk....",
    ".....kgmmgk.....",
    "......kkkk......",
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
# 32x32 rat portrait — the big one in the main window.
HERO = [
    "................................",
    "................................",
    "....kkkk............kkkk........",
    "...kmmmmkk........kkmmmmk.......",
    "..kmmmmmmkkkkkkkkkkmmmmmmk......",
    "..kmmmmmmkggggggggkmmmmmmk......",
    ".kmmmmmmkggggggggggkmmmmmmk.....",
    ".kmmmgggggggggggggggggggmmmk....",
    ".kmmggggggggggggggggggggggmmk...",
    ".kmmggggggggggggggggggggggmmk...",
    ".kggggggggggggggggggggggggggk...",
    ".kggkkkkgggggggggggggkkkkgggk...",
    ".kggkwwkgggggggggggggkwwkgggk...",
    ".kggkwwkgggggggggggggkwwkgggk...",
    ".kggkkkkgggggggggggggkkkkgggk...",
    ".kggggggggggggggggggggggggggk...",
    ".kggggggggggggggggggggggggggk...",
    "..kgggggggggmmmmgggggggggggk....",
    "..kggggggggkmmmmkgggggggggk.....",
    "...kgggggggkkmmkkggggggggk......",
    "....kgggggggkkkkgggggggk........",
    ".....kkgggggggggggggkk..........",
    ".......kkkkkkkkkkkkk............",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
    "................................",
]


def main():
    os.makedirs(ICON_DIR, exist_ok=True)
    os.makedirs(IMAGE_DIR, exist_ok=True)

    total = 0
    for name, grid in sorted(ICONS.items()):
        path = os.path.join(ICON_DIR, name + ".png")
        w, h, size = write_png(path, grid, scale=1)
        total += size
        print("  %-12s %2dx%-2d  %5d B" % (name + ".png", w, h, size))

    path = os.path.join(IMAGE_DIR, "piaoshu-hero.png")
    w, h, size = write_png(path, HERO, scale=1)
    total += size
    print("  %-12s %2dx%-2d  %5d B" % ("piaoshu-hero.png", w, h, size))

    print("\n%d files, %.1f KB total" % (len(ICONS) + 1, total / 1024.0))


if __name__ == "__main__":
    main()
