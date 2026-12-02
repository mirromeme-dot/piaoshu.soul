#!/usr/bin/env python3
"""piaoshu.soul 一键静态检查（纯标准库，无需密钥或付费服务）。

运行：python tools/run-checks.py
检查范围：
  1. 6 个 JS 文件 node --check
  2. 2 个 JSON 文件解析
  3. tools/kb-test.html 原有 9 项断言 + 767/768/769/1023/1024 断点回归断言的静态存在性
  4. 断点常量一致性（JS / CSS / 规格文档），并拒绝 CSS 中的 1023px 遗留断点
"""

from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]

JS_FILES = [
    "js/utils.js",
    "js/i18n.js",
    "js/taskbar.js",
    "js/windows.js",
    "js/payroll.js",
    "js/status.js",
    "js/app.js",
]

JSON_FILES = [
    "data/payroll.json",
    "data/status.json",
    "data/i18n.en.json",
    "data/i18n.zh.json",
]

KB_ASSERTIONS = [
    "window-main has tabindex=-1",
    "activeElement is window-main",
    "Esc closes focused window",
    "open() moves DOM focus into window",
    "activeElement is window-status",
    "Esc closes window-status",
    "window-main survives Esc",
    "Esc with menu open closes only menu",
    "focusin syncs is-focused to window-main",
]

KB_BREAKPOINTS = [
    "checkBreakpoint(767, true)",
    "checkBreakpoint(768, true)",
    "checkBreakpoint(769, false)",
    "checkBreakpoint(1023, false)",
    "checkBreakpoint(1024, false)",
    "px body.is-mobile",
]

BREAKPOINT_RULES = [
    ("js/windows.js 定义 MOBILE_BREAKPOINT = 768", "js/windows.js", r"MOBILE_BREAKPOINT\s*=\s*768\b"),
    ("js/windows.js 使用 <= MOBILE_BREAKPOINT", "js/windows.js", r"innerWidth\s*<=\s*MOBILE_BREAKPOINT"),
    ("js/app.js 委派 !wm.isMobile()", "js/app.js", r"!wm\.isMobile\(\)"),
    ("js/windows.js handleResize 使用 isMobile()", "js/windows.js", r"var\s+mobile\s*=\s*isMobile\(\)"),
    ("js/windows.js 移动端分支设置 body.is-mobile", "js/windows.js", r"if\s*\(mobile\)\s*\{[\s\S]{0,800}?document\.body\.classList\.add\('is-mobile'\)"),
    ("css/responsive.css 使用 max-width: 768px", "css/responsive.css", r"@media\s*\(max-width:\s*768px\)"),
    ("css/desktop.css 使用 max-width: 768px", "css/desktop.css", r"@media\s*\(max-width:\s*768px\)"),
    ("css/windows.css 使用 max-width: 1024px", "css/windows.css", r"@media\s*\(max-width:\s*1024px\)"),
    ("css/status.css 使用 max-width: 1000px", "css/status.css", r"@media\s*\(max-width:\s*1000px\)"),
    ("css/status.css 使用 max-width: 720px", "css/status.css", r"@media\s*\(max-width:\s*720px\)"),
    ("DESIGN_SPEC.md 面板墙 ≤720px", "DESIGN_SPEC.md", r"≤\s*720px"),
    ("DESIGN_SPEC.md 769–1023px 行为", "DESIGN_SPEC.md", r"769[–-]1023px"),
    ("TECH_SPEC.md 面板墙 ≤1000px", "TECH_SPEC.md", r"≤\s*1000px"),
    ("TECH_SPEC.md 769–1023px 行为", "TECH_SPEC.md", r"769[–-]1023px"),
    ("README.md 769–1023px 行为", "README.md", r"769[–-]1023px"),
]


def report(ok, message):
    print(("PASS  " if ok else "FAIL  ") + message)
    return ok


def main():
    ok = True

    print("== JS 语法 ==")
    node = shutil.which("node")
    if not node:
        ok = report(False, "未找到 node，无法执行 node --check") and ok
    else:
        for rel in JS_FILES:
            proc = subprocess.run(
                [node, "--check", str(ROOT / rel)],
                cwd=str(ROOT),
                capture_output=True,
                text=True,
            )
            detail = ""
            if proc.returncode != 0:
                detail = " " + (proc.stderr or proc.stdout).strip().replace("\n", " | ")
            ok = report(proc.returncode == 0, f"node --check {rel}{detail}") and ok

    print("\n== JSON 解析 ==")
    for rel in JSON_FILES:
        try:
            json.loads((ROOT / rel).read_text(encoding="utf-8"))
            ok = report(True, f"JSON 解析 {rel}") and ok
        except Exception as exc:
            ok = report(False, f"JSON 解析 {rel}: {exc}") and ok

    print("\n== i18n 字典一致性（漏翻检测） ==")
    try:
        en = json.loads((ROOT / "data" / "i18n.en.json").read_text(encoding="utf-8"))
        zh = json.loads((ROOT / "data" / "i18n.zh.json").read_text(encoding="utf-8"))
        en_keys = {k for k in en if not k.startswith("_")}
        zh_keys = {k for k in zh if not k.startswith("_")}
        missing_zh = sorted(en_keys - zh_keys)
        missing_en = sorted(zh_keys - en_keys)
        ok = report(not missing_zh, f"中文典缺 key" + ("：" + ", ".join(missing_zh) if missing_zh else "（无）")) and ok
        ok = report(not missing_en, f"英文典缺 key" + ("：" + ", ".join(missing_en) if missing_en else "（无）")) and ok
        # 整串型锁文案必须含 DEMO 原词（6号 gate）；chip 型的 DEMO 由 HTML 的独立 tag 节点承载
        demo_keys = ["demo.status", "notice.demo", "notice.statusDemo"]
        for d, name in ((en, "en"), (zh, "zh")):
            for k in demo_keys:
                ok = report("DEMO" in str(d.get(k, "")), f"{name}.{k} 含 DEMO 原词") and ok
        # chip 的 DEMO tag 节点必须存在且为原词
        try:
            kb_html = (ROOT / "index.html").read_text(encoding="utf-8")
            ok = report(kb_html.count('class="demo-chip__tag">DEMO<') >= 3, "HTML 中 DEMO chip tag 节点存在（≥3）") and ok
        except Exception:
            ok = report(False, "读取 index.html 验证 DEMO chip tag") and ok
        # 回退：dictionary 版本标记存在
        ok = report(bool(en.get("_meta")) and bool(zh.get("_meta")), "字典 _meta 版本标记存在") and ok
    except Exception as exc:
        ok = report(False, f"i18n 字典一致性检查失败: {exc}") and ok

    print("\n== kb-test 断言静态存在性 ==")
    kb_path = ROOT / "tools" / "kb-test.html"
    try:
        kb = kb_path.read_text(encoding="utf-8")
        ok = report(kb.count("check(") >= 9, f"至少 9 项 check()（实际 {kb.count('check(')}）") and ok
        for name in KB_ASSERTIONS:
            ok = report(name in kb, f"原有断言：{name}") and ok
        for marker in KB_BREAKPOINTS:
            ok = report(marker in kb, f"断点断言：{marker}") and ok
    except Exception as exc:
        ok = report(False, f"读取 tools/kb-test.html: {exc}") and ok

    print("\n== 断点常量一致性 ==")
    for label, rel, pattern in BREAKPOINT_RULES:
        try:
            text = (ROOT / rel).read_text(encoding="utf-8")
            ok = report(re.search(pattern, text) is not None, label) and ok
        except Exception as exc:
            ok = report(False, f"读取 {rel}: {exc}") and ok

    print("\n== 遗留断点负向检查 ==")
    leftovers = []
    for path in sorted((ROOT / "css").glob("*.css")):
        try:
            if re.search(r"\b1023px\b", path.read_text(encoding="utf-8")):
                leftovers.append(path.name)
        except Exception as exc:
            ok = report(False, f"读取 {path.name}: {exc}") and ok
    message = "CSS 无 1023px 遗留断点"
    if leftovers:
        message += "（发现：" + ", ".join(leftovers) + "）"
    ok = report(not leftovers, message) and ok

    print("\n" + ("ALL PASS" if ok else "SOME FAILED"))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
