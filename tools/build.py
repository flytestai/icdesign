#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
构建器：content/*.md  ->  web/

产物
  web/index.html                 首页（学习路线）
  web/lesson/<id>/index.html     每一课
  web/glossary/index.html        术语总表（全站 :::term 自动汇总）
  web/search/index.html          全站搜索
  web/progress/index.html        进度看板
  web/cheatsheet/index.html      命令速查（content/_cheatsheet.md）
  web/data/{catalog,glossary,search}.json

设计原则
1. 单一数据源：目录、术语、搜索索引全部从 content/*.md 解析生成，
   不存在"页面改了目录没改"的漂移。
2. 零依赖：只用标准库。
3. 块语法（写在 md 里，独立成行）：

   :::goal 一句话目标
   :::scene 场景标题
   :::term English | 中文
   :::pitfall 坑标题
   :::lab 动手标题
   :::interview  （面试题，每行 "?问题|参考答案[|追问]"）
   :::check       （每行 "- 过关项"）
   :::note 旁注标题
   :::sandbox 预设名 | 提示语
   :::svg         （块内直接写 <svg>...</svg>）\n   :::fig <id> | 图注   （引用 web/fig/<id>.png，点击可放大）
"""
import hashlib
import json
import os
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import stage3_course

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
WEB = os.path.join(ROOT, "web")
LESSONS = os.path.join(WEB, "lesson")
DATA = os.path.join(WEB, "data")
LEON_NOTES = Path(ROOT) / "training" / "stage3" / "leon"

STAGES = [
    (1, "阶段一 · Linux 与 Tcl 基础", "Linux 基础命令与文本处理 6 课 + Tcl 基础和编程 10 讲（均已上线）", "#2f7fd0"),
    (2, "阶段二 · 后端基本概念", "先懂芯片怎么造出来，再谈工具", "#18a07a"),
    (3, "阶段三 · Innovus 40nm 项目实操", "从一个空目录到能跑通的布局布线", "#c98a1e"),
    (4, "阶段四 · ICC2 32nm 项目", "换一套工具，把同一套方法论再走一遍", "#7a5cd6"),
    (5, "阶段五 · 28nm 全流程实战", "PR → PT → PV，像项目一样串起来", "#c05a7a"),
    (6, "阶段六 · STA 静态时序分析", "时序是后端的命，必须自己能算", "#b8860b"),
    (7, "阶段七 · 功耗分析与 RedHawk 实战", "芯片为什么会烧、会烫", "#a34a3a"),
    (8, "阶段八 · 实际工作经验分享", "别人踩过的坑，你别再踩", "#4a7a8c"),
    (9, "阶段九 · 求职与面试", "把会的东西讲清楚、卖出去", "#5a6b7a"),
]
STAGE_NAME = {s[0]: s[1] for s in STAGES}
STAGE_COLOR = {s[0]: s[3] for s in STAGES}
STAGE_SHORT = {s[0]: s[1].split("· ")[-1] for s in STAGES}

# ---------------------------------------------------------------- 阶段三教学主线
# 上传课表的顺序，是全站唯一的学习顺序来源：首页、导读、课页上下课、
# 「继续学习」都从这份配置派生。课程 ID、课号、锚点、进度记录一律不改。
INNOVUS_GUIDE = "03-01-innovus-plan"      # 阶段三导读（主线起点）
# 阶段三当前只有用户提供的 4 份 Word 课件，覆盖第 1–6 课时。
# 每课时就是一门课、一个章，不再拆成多门并列课。
INNOVUS_MAINLINE = (
    # (模块名, 课表课时, 主课 id 列表)
    ("Innovus 的使用", 2, ["03-32-innovus-lesson1", "03-33-innovus-lesson2"]),
    # 第 3–12 课完成 Floorplan，第 13–14 课完成单域供电规划与验收。
    ("Floorplan", 10, ["03-34-innovus-lesson3", "03-35-innovus-lesson4",
                       "03-36-innovus-lesson5", "03-37-innovus-lesson6",
                       "03-38-innovus-lesson7", "03-39-innovus-lesson8",
                       "03-69-innovus-lesson38", "03-40-innovus-lesson9",
                       "03-41-innovus-lesson10", "03-42-innovus-lesson11"]),
    ("PowerPlan", 2, ["03-70-innovus-lesson39", "03-43-innovus-lesson12"]),
    ("Placement / Setup 与 Hold", 4, ["03-44-innovus-lesson13", "03-45-innovus-lesson14",
                                       "03-46-innovus-lesson15", "03-47-innovus-lesson16"]),
    ("CTS", 14, ["03-48-innovus-lesson17", "03-49-innovus-lesson18",
                 "03-50-innovus-lesson19", "03-51-innovus-lesson20",
                 "03-52-innovus-lesson21", "03-53-innovus-lesson22",
                 "03-54-innovus-lesson23", "03-55-innovus-lesson24",
                 "03-56-innovus-lesson25", "03-57-innovus-lesson26",
                 "03-58-innovus-lesson27", "03-59-innovus-lesson28",
                 "03-60-innovus-lesson29", "03-61-innovus-lesson30"]),
    ("OptCTS", 2, ["03-62-innovus-lesson31", "03-63-innovus-lesson32"]),
    ("Route", 4, ["03-64-innovus-lesson33", "03-65-innovus-lesson34",
                 "03-66-innovus-lesson35", "03-67-innovus-lesson36"]),
    ("OptRoute", 1, ["03-68-innovus-lesson37"]),
    ("ChipFinish", 2, ["03-71-innovus-lesson40", "03-72-innovus-lesson41"]),
)
# 模块下每项对应课表上的一个课时。旧资料有匹配章节时直链到该章节。
# 无匹配课件的课时保留标题与学时，等课件上线再补链接。
# 阶段三课时表：一个课时 = 一门课 = 一个章（用户提供的 4 份 Word 课件）。
# 键是模块名，值是 [(课时标题, 课程 id, 章锚点)]，标题直接取课程自己的章标题。
INNOVUS_PERIODS = {
    "Innovus 的使用": (
        (None, "03-32-innovus-lesson1", "l1"),
        (None, "03-33-innovus-lesson2", "l2"),
    ),
    "Floorplan": (
        (None, "03-34-innovus-lesson3", "l3"),
        (None, "03-35-innovus-lesson4", "l4"),
        (None, "03-36-innovus-lesson5", "l5"),
        (None, "03-37-innovus-lesson6", "l6"),
        (None, "03-38-innovus-lesson7", "l7"),
        (None, "03-39-innovus-lesson8", "l8"),
        (None, "03-69-innovus-lesson38", "l9"),
        (None, "03-40-innovus-lesson9", "l10"),
        (None, "03-41-innovus-lesson10", "l11"),
        (None, "03-42-innovus-lesson11", "l12"),
    ),
    "PowerPlan": (
        (None, "03-70-innovus-lesson39", "l13"),
        (None, "03-43-innovus-lesson12", "l14"),
    ),
    "Placement / Setup 与 Hold": (
        (None, "03-44-innovus-lesson13", "l15"),
        (None, "03-45-innovus-lesson14", "l16"),
        (None, "03-46-innovus-lesson15", "l17"),
        (None, "03-47-innovus-lesson16", "l18"),
    ),
    "CTS": (
        (None, "03-48-innovus-lesson17", "l19"),
        (None, "03-49-innovus-lesson18", "l20"),
        (None, "03-50-innovus-lesson19", "l21"),
        (None, "03-51-innovus-lesson20", "l22"),
        (None, "03-52-innovus-lesson21", "l23"),
        (None, "03-53-innovus-lesson22", "l24"),
        (None, "03-54-innovus-lesson23", "l25"),
        (None, "03-55-innovus-lesson24", "l26"),
        (None, "03-56-innovus-lesson25", "l27"),
        (None, "03-57-innovus-lesson26", "l28"),
        (None, "03-58-innovus-lesson27", "l29"),
        (None, "03-59-innovus-lesson28", "l30"),
        (None, "03-60-innovus-lesson29", "l31"),
        (None, "03-61-innovus-lesson30", "l32"),
    ),
    "OptCTS": (
        (None, "03-62-innovus-lesson31", "l33"),
        (None, "03-63-innovus-lesson32", "l34"),
    ),
    "Route": (
        (None, "03-64-innovus-lesson33", "l35"),
        (None, "03-65-innovus-lesson34", "l36"),
        (None, "03-66-innovus-lesson35", "l37"),
        (None, "03-67-innovus-lesson36", "l38"),
    ),
    "OptRoute": (
        (None, "03-68-innovus-lesson37", "l39"),
    ),
    "ChipFinish": (
        (None, "03-71-innovus-lesson40", "l40"),
        (None, "03-72-innovus-lesson41", "l41"),
    ),
}
# 选学参考课归属哪个模块：不进自动路线，但保留地址、进度和回主线入口。
# 选学参考页：当前阶段三只有 6 门主课，没有独立参考页
INNOVUS_REF_MODULE = {}
INNOVUS_MODULE_MAIN = {m: ids[0] for m, _, ids in INNOVUS_MAINLINE if ids}


def _no_key(x):
    m = re.match(r"\d+", str(x.get("no", "")))
    return int(m.group()) if m else 9999


def innovus_layout(lessons):
    """阶段三的课时清单 + 每个模块的主课与选学。

    课时 = 课程（一一对应）。课时标题直接用课程自己的章标题，
    不再维护一份独立的 41 课时硬编码表 —— 两处各写一份必然漂移。
    """
    by_id = {L["id"]: L for L in lessons}
    mods = []
    number = 1
    for name, hours, ids in INNOVUS_MAINLINE:
        main = [i for i in ids if i in by_id]
        refs = [i for i, m in INNOVUS_REF_MODULE.items() if m == name and i in by_id]
        refs.sort(key=lambda i: _no_key(by_id[i]))
        syllabus = INNOVUS_PERIODS.get(name, ())
        periods = []
        for _title, lid, chapter in syllabus:
            L = by_id.get(lid)
            if not L:
                continue
            title = next((c["title"] for c in L.get("chapters", []) if c["id"] == chapter), L.get("title", ""))
            periods.append({"no": number, "title": title, "lesson": lid,
                            "chapter": chapter, "updated": True})
            number += 1
        mods.append({"name": name, "hours": hours, "main": main, "refs": refs,
                     "periods": periods})
    # 兜底：未登记归属的阶段三页面不能凭空消失，挂到最后一个模块的选学区
    known = {INNOVUS_GUIDE}
    for m in mods:
        known.update(m["main"])
        known.update(m["refs"])
    stray = [L["id"] for L in lessons
             if int(L.get("stage", 0)) == 3 and L["id"] not in known]
    if stray and mods:
        mods[-1]["refs"].extend(stray)
    return mods

def study_plan(lessons):
    """全站自动学习路线 + 每课上下课。

    主线只含各阶段的主课，阶段三的选学参考页不进自动路线；它们在自己的
    模块内保留一条「参考阅读」小链，读完回该模块主课。这样首页、导读、
    课页上下课、「继续学习」用的是同一个顺序。
    """
    by_id = {L["id"]: L for L in lessons}
    mods = innovus_layout(lessons)
    main3 = [INNOVUS_GUIDE] if INNOVUS_GUIDE in by_id else []
    for m in mods:
        main3.extend(m["main"])

    # 阶段三的物理目录顺序里混着导读、31a–31p 和补充页，不能直接当路线；
    # 走到第一门阶段三课程时，整体换成课表主线。
    route, s3_done = [], False
    for L in lessons:
        if int(L.get("stage", 0)) == 3:
            if not s3_done:
                route.extend(main3)
                s3_done = True
            continue
        route.append(L["id"])
    if not s3_done:
        route.extend(main3)

    # 路线里去掉不存在的 key，并保序去重
    seen, ordered = set(), []
    for lid in route:
        if lid in by_id and lid not in seen:
            seen.add(lid)
            ordered.append(lid)
    route = ordered

    nb = {}
    for i, lid in enumerate(route):
        nb[lid] = {"prev": route[i - 1] if i > 0 else None,
                   "next": route[i + 1] if i + 1 < len(route) else None,
                   "kind": "main", "module": ""}
    mod_of = {m["name"]: m for m in mods}
    for m in mods:
        for lid in m["main"]:
            if lid in nb:
                nb[lid]["module"] = m["name"]
        n = len(m["refs"])
        for j, lid in enumerate(m["refs"]):
            nxt = m["refs"][j + 1] if j + 1 < n else (m["main"][0] if m["main"] else None)
            nb[lid] = {"prev": m["refs"][j - 1] if j > 0 else (m["main"][0] if m["main"] else None),
                       "next": nxt, "kind": "ref", "module": m["name"]}
    return {"route": route, "neighbors": nb, "modules": mods,
            "stage3_main": main3,
            "module_of": {lid: m["name"] for m in mods
                          for lid in m["main"] + m["refs"]}}

def asset_ver():
    """资源版本号 = 关键静态文件的「内容哈希」。

    早期用 mtime，问题是：改名/移动后 mtime 不变、多文件取最大值时
    某文件内容变了但版本号可能不变（本次踩过：app.js 改了 bug 修复，
    但 app.css 的 mtime 更大，版本号没变 → 浏览器继续用缓存的旧 app.js）。
    改用内容哈希后，只要任一文件内容变化，版本号必然变化。
    """
    d = os.path.join(WEB, "assets")
    names = ["app.css", "app.js", "shell.js", "page.js", "tcl.js", "playground.js", "aiwidget.js"]
    h = hashlib.sha1()
    for n in names:
        p = os.path.join(d, n)
        try:
            # 统一换行符再算哈希。
            # Windows 工作区是 CRLF，git 提交后是 LF，服务器上是 LF；
            # 不归一化的话同一份代码在本地和服务器会算出不同版本号，
            # 版本号就失去了「内容指纹」的意义（实测踩过。
            h.update(open(p, "rb").read().replace(b"\r\n", b"\n"))
        except OSError:
            h.update(b"-")
    return h.hexdigest()[:12]


def bust(html):
    v = asset_ver()
    for name in ("app.css", "app.js", "shell.js", "page.js", "tcl.js", "playground.js", "aiwidget.js", "interview.js", "logo.svg"):
        html = html.replace('/assets/' + name, '/assets/' + name + '?v=' + v)
    # 把构建版本写到 <html> 上：前端 app.js 会拿它和 /api/health 的
    # build 比对，不一致说明用户手里是旧缓存页 → 自动强刷一次。
    # 这一步解决的是「HTML 本身被缓存」这种最难排查的情况。
    if '<html lang="zh-CN">' in html:
        html = html.replace('<html lang="zh-CN">',
                            '<html lang="zh-CN" data-build="' + v + '">', 1)
    return html


NAV = [("/", "课程"), ("/3d/", "3D教学"), ("/playground/", "练习场"), ("/interview/", "面试"), ("/animation/", "动画"), ("/glossary/", "术语"),
       ("/abbr/", "缩写"), ("/cheatsheet/", "速查"), ("/search/", "搜索"), ("/progress/", "进度"),
       ("/leaderboard/", "排行")]

BLOCK_RE = re.compile(r"^:::([a-z]+)(?:[ \t]+(.*?))?[ \t]*\n(.*?)^:::[ \t]*$", re.S | re.M)


# ---------------------------------------------------------------- 基础工具
def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def inline(t):
    """行内格式：**粗体**、`代码`、[文字](链接)"""
    t = esc(t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', t)
    return t


def slug(s):
    s = re.sub(r"[^\w\u4e00-\u9fa5]+", "-", s.strip()).strip("-")
    return s.lower()[:40] or "ch"


def strip_md(s):
    """把 md 正文压成纯文本，用于术语释义与搜索索引。"""
    s = re.sub(r"^:::source\n(.*?)^:::[ \t]*$",
               lambda m: "\n".join(json.loads(line) for line in m.group(1).splitlines()), s, flags=re.M | re.S)
    s = re.sub(r"^:::.*$", " ", s, flags=re.M)
    s = re.sub(r"^```[a-zA-Z]*$", " ", s, flags=re.M)
    s = re.sub(r"[#>*`]", " ", s)
    s = re.sub(r"\|", " ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def plain_line(s):
    s = re.sub(r"`([^`]+)`", r"\1", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"\1", s)
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    return s.strip()


def parse_front(src):
    m = re.match(r"^---\n(.*?)\n---\n", src, re.S)
    if not m:
        return {}, src
    meta = {}
    for line in m.group(1).split("\n"):
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        v = v.strip()
        if v.startswith("[") and v.endswith("]"):
            v = [x.strip().strip("'\"") for x in v[1:-1].split(",") if x.strip()]
        meta[k.strip()] = v
    return meta, src[m.end():]


def nav_html(active=""):
    items = []
    for url, label in NAV:
        cls = ' class="on"' if url == active else ""
        items.append(f'<a{cls} href="{url}">{label}</a>')
    return "".join(items)


# ---------------------------------------------------------------- 块渲染
def render_term(arg, body):
    parts = [p.strip() for p in arg.split("|")]
    en = parts[0] if parts else ""
    zh = parts[1] if len(parts) > 1 else en
    txt = "\n".join(body).strip()
    return f"""<div class="term open">
  <div class="term-h"><span class="term-en">{inline(en)}</span><span class="term-zh">{inline(zh)}</span></div>
  <div class="term-b">{md(txt, inline_only=True)}</div>
</div>"""


def render_interview(arg, body):
    """面试题块。

    写法（每行一题，用 | 分隔三部分，后两部分可省）：
        问题 | 参考答案 | 追问/加分点
    可选 `?` 前缀标注「高频」：`?问题 | 答案`
    """
    rows = []
    for line in body:
        line = line.strip()
        if not line or "|" not in line:
            continue
        hot = line.startswith("?")
        if hot:
            line = line[1:].strip()
        parts = split_row(line)
        q = parts[0]
        a = parts[1] if len(parts) > 1 else ""
        extra = parts[2] if len(parts) > 2 else ""
        badge = '<span class="iv-hot">高频</span>' if hot else ''
        extra_html = (f'<div class="iv-extra"><b>追问 / 加分</b>{inline(extra)}</div>'
                      if extra else "")
        rows.append(f"""<details class="iv-item">
  <summary>{badge}<strong>{inline(q)}</strong></summary>
  <div class="iv-a"><b>参考答案</b>　{inline(a)}</div>{extra_html}
</details>""")
    if not rows:
        return ""
    head = arg.strip() or "面试题"
    return (f'<div class="interview"><div class="iv-h">{inline(head)}</div>'
            f'{"".join(rows)}</div>')


def render_sandbox(arg):
    parts = [p.strip() for p in arg.split("|")]
    preset = parts[0] if parts else "basic"
    hint = parts[1] if len(parts) > 1 else "输入 help 看可用命令"
    return f"""<div class="sbx" data-preset="{esc(preset)}">
  <div class="sbx-h"><span class="sbx-dots"><i></i><i></i><i></i></span><b>模拟终端</b><span class="sbx-tip">{inline(hint)}</span><button class="sbx-rst" type="button">重置</button></div>
  <div class="sbx-body"><div class="sbx-out"></div>
    <div class="sbx-line"><span class="sbx-ps1">[autumn@eda ~]$</span><input class="sbx-in" spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" placeholder="输入命令，按回车运行" aria-label="模拟终端输入"></div>
  </div>
  <div class="sbx-f">这里跑的是浏览器里的模拟环境：命令、输出、报错都按真实 Linux 的行为写，练手够用；真机上的路径与权限另有差异。</div>
</div>"""


def render_block(name, arg, body):
    if name == "placecase":
        if arg not in ("port", "density", "groups", "edges", "skew"):
            raise ValueError("未知布局与时序练习")
        return f'<div class="place-case" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "conflictlab":
        if arg not in ("cppr", "branch", "skew"):
            raise ValueError("未知互卡练习")
        return f'<div class="timing-conflict" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "memorylab":
        if arg not in ("floor", "budget", "clock", "region"):
            raise ValueError("未知存储器路径练习")
        return f'<div class="memory-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "querylab":
        if arg not in ("objects", "crossing", "slack", "stages", "loads", "cones", "common", "latch", "ecf", "gatepaths", "samplepath", "treelevels", "clockboundary", "skewpair", "sdcwave", "sdcdivide", "sdcio", "sdcbudget", "ctscells", "pinoffset", "ctsboundary", "precheck"):
            raise ValueError("未知 Innovus 查询练习")
        return f'<div class="query-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "drvlab":
        if arg not in ("edge", "margin", "clock"):
            raise ValueError("未知 Place 电气或时序练习")
        return f'<div class="drv-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "pathlab":
        if arg not in ("hotspot", "timing", "families"):
            raise ValueError("未知路径练习")
        if arg == "families":
            details = ('<details><summary>查看逐行注释的 trace.tcl 和原始样本</summary>'
                       + render_code("tcl", body) + '</details>')
            return f'<div class="path-lab" data-demo="families"><div class="pt-work"></div>{details}</div>'
        return f'<div class="path-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "reviewlab":
        if arg not in ("hier", "mbist", "groups", "budget"):
            raise ValueError("未知布局复核练习")
        return f'<div class="review-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "conglab":
        if arg not in ("map", "bus", "trace"):
            raise ValueError("未知拥塞练习")
        return f'<div class="cong-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "densitylab":
        if arg not in ("map", "space", "tiles", "legend"):
            raise ValueError("未知密度练习")
        return f'<div class="density-lab" data-demo="{arg}">{esc(" ".join(body).strip())}</div>'
    if name == "stalab":
        return '<div class="sta-lab" role="group" aria-label="建立和保持裕量练习">初始周期 1000 ps、捕获支路 150 ps。Setup 为 −30 ps，Hold 为 −10 ps。可按下文手算。</div>'
    if name == "scanlab":
        return '<div class="scan-lab" aria-label="四级扫描链练习">按 A → B → C → D 移入 1、0，第二拍 B 为 1。换成 A → C → B → D 再试，第二拍 C 为 1。</div>'
    if name == "leon-source":
        if not re.fullmatch(r"0[0-9]-[a-z]+\.tcl\.txt", arg):
            raise ValueError(f"无效的 leon 脚本注释文件：{arg}")
        source = (LEON_NOTES / arg).read_text(encoding="utf-8")
        annotated_code = render_code("Tcl · 逐行注释", source.splitlines())
        return f'<details class="leon-source"><summary>展开逐行注释 · {esc(arg)}</summary>{annotated_code}</details>'
    if name == "source":
        # Imported handout text: preserve command syntax, spacing, and line breaks.
        paragraphs = []
        for record in body:
            text = json.loads(record)
            encoded = esc(text).replace("\n", "&#10;")
            paragraphs.append(f'<p style="white-space:pre-wrap;overflow-wrap:anywhere">{encoded}</p>')
        return '<div class="lesson-source">' + ''.join(paragraphs) + '</div>'
    if name == "goal":
        return f'<div class="goal"><span>本章目标</span>{inline(arg or chr(10).join(body).strip())}</div>'
    if name == "scene":
        return f'<div class="scene"><div class="scene-h">工作场景 · {inline(arg)}</div><div class="scene-b">{md(chr(10).join(body))}</div></div>'
    if name == "term":
        return render_term(arg, body)
    if name == "pitfall":
        return f'<div class="pit"><div class="pit-h">常见坑 · {inline(arg)}</div><div class="pit-b">{md(chr(10).join(body))}</div></div>'
    if name == "lab":
        return f'<div class="lab"><div class="lab-h"><span class="lab-tag">动手</span>{inline(arg)}</div><div class="lab-b">{md(chr(10).join(body))}</div></div>'
    if name == "interview":
        return render_interview(arg, body)
    if name == "tip":
        return f'<div class="tip"><div class="tip-h">小技巧</div>{md(chr(10).join(body))}</div>'
    if name == "note":
        head = f'<div class="note-h">{inline(arg)}</div>' if arg else ""
        return f'<div class="note">{head}{md(chr(10).join(body))}</div>'
    if name == "fold":
        return f'<details class="note"><summary>{inline(arg)}</summary>{md(chr(10).join(body))}</details>'
    if name == "check":
        items = "".join(f'<li>{inline(l.strip()[2:])}</li>' for l in body if l.strip().startswith("- "))
        return f'<div class="check"><div class="check-h">过关标准（都能做到才算学完）</div><ul>{items}</ul></div>'
    if name == "sandbox":
        return render_sandbox(arg)
    if name == "tclsh":
        return render_tclsh(arg, "")
    if name == "tclrun":
        return render_tclsh("", "\n".join(body).strip())
    if name == "figset":
        # 原始课堂图默认折叠，沿用现有图片放大和步骤标注。
        figures = []
        for row in filter(str.strip, body):
            caption, _, marks = row.rpartition("|")
            figures.append(render_fig(caption, marks.split()))
        return f'<details class="s3-ref"><summary>{esc(arg)}</summary>{"".join(figures)}</details>'
    if name == "fig":
        return render_fig(arg, body)
    if name == "mainline":
        return render_mainline()
    if name == "svg":
        return '<div class="fig">' + "\n".join(body).strip() + "</div>"
    return md(chr(10).join(body))


def render_tclsh(arg, code):
    """Tcl 练习终端：browser 内置解释器。
       :::tclsh 提示语        —— 空终端自由练
       :::tclrun + 代码块体   —— 预置代码，一键运行
    编辑器为多行 textarea，Ctrl/Cmd+Enter 或点按钮运行。"""
    hint = esc(arg or "多行编辑，点「运行」或按 Ctrl+Enter 执行")
    codeattr = esc(code)
    hascode = " has-code" if code else ""
    return f"""<div class="tsbx{hascode}" data-code="{codeattr}">
  <div class="sbx-h"><span class="sbx-dots"><i></i><i></i><i></i></span><b>Tcl 练习台</b><span class="sbx-tip">{hint}</span><button class="sbx-clr" type="button" title="清空输出区（保留变量、保留编辑器代码）">清空</button><button class="sbx-rst" type="button" title="重置解释器环境并清空输出">重置</button></div>
  <div class="sbx-body"><div class="sbx-out"></div></div>
  <div class="tcl-edit">
    <textarea class="tcl-in" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" aria-label="Tcl 多行代码编辑器">{codeattr}</textarea>
    <div class="tcl-stdin" hidden><span class="tcl-stdin-l">stdin 输入</span><textarea class="tcl-stdin-in" spellcheck="false" rows="1" placeholder="gets stdin 会按行读这里的内容（每行一条，如 85）"></textarea></div>
          <div class="tcl-edit-f"><button class="tcl-go" type="button">▶ 运行这段代码</button><label class="tcl-real" title="改用服务器上的真实 tclsh 执行（完整 Tcl 语法）"><input type="checkbox" class="tcl-real-cb"> 真机模式 <i class="tcl-ver"></i></label><span class="tcl-kbd">Ctrl / ⌘ + Enter</span></div>
  </div>
  <div class="sbx-f">浏览器内置 Tcl 解释器：set / puts / expr / incr / append / 数组 / 列表 / if·while·foreach·for / proc 都能真跑。支持多行代码，{{}} 可把换行当分隔符。</div>
</div>"""


FIG_EXT = (".png", ".jpg", ".jpeg", ".webp", ".svg")


# 构建期上下文：:::mainline 需要课程元数据才能生成主线表
_CTX = {}
MAINLINE_TOKEN = "%%MAINLINE%%"


def render_mainline():
    """:::mainline —— 按课表生成阶段三的逐课时目录。

    这张表以前是手写在 md 里的，改配置后容易和首页对不上。现在由配置
    直接生成，导读页、首页、课页上下课共用同一份顺序。
    正文在 load_all() 解析时就已渲染，此时还没有课程元数据，先留占位符，
    由 build_lesson() 注入。
    """
    return MAINLINE_TOKEN


def innovus_period_url(period):
    if period["lesson"]:
        return f'/lesson/{period["lesson"]}/#{period["chapter"]}'
    return ""


def innovus_period_status(period):
    if period["updated"]:
        return "已更新"
    return "原站资料" if period["lesson"] else "课件待补"


def mainline_html():
    by_id = _CTX.get("by_id") or {}
    plan = _CTX.get("plan") or {}
    mods = plan.get("modules") or []

    def link(lid, label=""):
        L = by_id.get(lid)
        if not L:
            return ""
        return (f'<a href="/lesson/{lid}/">{esc(label or L.get("title", ""))}</a>')

    period_rows, refs_rows = [], []
    for m in mods:
        name, hours = m["name"], m["hours"]
        for period in m["periods"]:
            title, href = esc(period["title"]), innovus_period_url(period)
            title_link = f'<a href="{esc(href)}">{title}</a>' if href else title
            period_rows.append(f'<tr data-period="{period["no"]}">'
                               f'<td class="ml-h">{period["no"]:02d}</td><td>{title_link}</td>'
                               f'<td>{esc(name)}</td><td>{innovus_period_status(period)}</td></tr>')
        main = "、".join(link(i) for i in m["main"]) or "课件待补"
        refs = "、".join(link(i, f'{by_id[i].get("no", "")} {by_id[i].get("title", "")}')
                         for i in m["refs"]) or "—"
        refs_rows.append(f'<tr><td>{esc(name)}</td><td class="ml-h">{hours}</td>'
                         f'<td>{main}</td><td>{refs}</td></tr>')
    return ('<div class="ml-table stage3-period-table"><table><thead><tr><th>课时</th>'
            '<th>课时标题</th><th>模块</th><th>资料</th></tr></thead><tbody>'
            + "".join(period_rows) + '</tbody></table></div>'
            '<details><summary>模块原课件与选学资料</summary>'
            '<div class="ml-table stage3-reference-table"><table><thead><tr><th>模块</th>'
            '<th>课时数</th><th>原课件</th><th>选学</th></tr></thead><tbody>'
            + "".join(refs_rows) + '</tbody></table></div></details>')


def render_fig(arg, body):
    """:::fig <id> | 图注   —— 引用 web/fig/<id>，不写扩展名默认 .png

    早期配图全是截图，统一转成 .png；后来有插画类素材保留了 .jpg（转 png 只会更大），
    所以这里允许显式写扩展名：:::fig chip-finfet.jpg | 图注。
    配图随站点发布，避免阅读和放大依赖第三方图片服务。
    块内每行可用 x,y 标记一个位置，坐标以原图宽高的百分比表示。"""
    parts = [x.strip() for x in (arg or "").split("|")]
    fid = parts[0]
    cap = parts[1] if len(parts) > 1 else ""
    if not re.fullmatch(r"[\w][\w./ -]*", fid) or ".." in fid:
        raise ValueError(f"配图须引用 web/fig 下的站内文件：{fid}")
    name = fid if fid.lower().endswith(FIG_EXT) else fid + ".png"
    if not os.path.isfile(os.path.join(WEB, "fig", name)):
        raise FileNotFoundError(f"配图不存在：web/fig/{name}")
    src = "/fig/" + name
    pins = []
    for number, line in enumerate(filter(str.strip, body), start=1):
        x, y = map(float, line.split(","))
        if not (0 <= x <= 100 and 0 <= y <= 100):
            raise ValueError(f"截图标注超出图幅：{fid}，坐标 {line}")
        pins.append(
            f'<span aria-hidden="true" style="position:absolute;left:{x:g}%;top:{y:g}%;'
            'transform:translate(-50%,-50%);display:grid;place-items:center;width:1.5em;'
            'height:1.5em;border:1px solid #fff;border-radius:50%;background:#063a72;'
            'color:#fff;box-shadow:0 0 0 1px #063a72;pointer-events:none;'
            f'font:700 clamp(10px,1.7vw,14px)/1 sans-serif">{number}</span>'
        )
    position = ' data-fig-steps style="position:relative"' if pins else ""
    return (f'<figure class="fig-img"><a class="fig-a" href="{esc(src)}" data-fig="{esc(fid)}"{position}>'
            f'<img src="{esc(src)}" alt="{esc(cap)}" loading="lazy" decoding="async">'
            f'{"".join(pins)}</a>'
            f'<figcaption>{esc(cap)}</figcaption></figure>')


def render_code(lang, body):
    code = "\n".join(body)
    lines = []
    for ln in code.split("\n"):
        cls = ""
        s = ln.strip()
        if s.startswith("#") or s.startswith("//") or s.startswith(";") or s.startswith("*"):
            cls = "cmt"
        lines.append(f'<span class="ln {cls}">{esc(ln) or " "}</span>')
    return (f'<div class="code"><div class="code-h"><span class="code-lang">{esc(lang or "text")}</span>'
            f'<button class="copy" type="button">复制</button></div>'
            f'<pre><code>{"".join(lines)}</code></pre></div>')


def split_row(line):
    """按 | 切表格行，但跳过反引号代码段内的 |（例如 `a | b`、`ps -ef | grep x`）。
    也支持 \\| 转义。单元格里写管道符是 Tcl / shell 的日常需求，不切会整行错位。"""
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    cells, buf, in_code, i = [], "", False, 0
    while i < len(s):
        ch = s[i]
        if ch == "\\" and i + 1 < len(s) and s[i + 1] == "|":
            buf += "|"
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
            buf += ch
            i += 1
            continue
        if ch == "|" and not in_code:
            cells.append(buf.strip())
            buf = ""
            i += 1
            continue
        buf += ch
        i += 1
    cells.append(buf.strip())
    return cells


def md(src, inline_only=False):
    if inline_only:
        return "<p>" + "<br>".join(inline(l) for l in src.split("\n") if l.strip()) + "</p>"
    lines = src.split("\n")
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
            continue
        if s.startswith(":::"):
            name = s[3:].strip()
            arg = ""
            if " " in name:
                name, arg = name.split(" ", 1)
            body, i = [], i + 1
            while i < len(lines) and lines[i].strip() != ":::":
                body.append(lines[i])
                i += 1
            i += 1
            out.append(render_block(name.strip(), arg.strip(), body))
            continue
        if s.startswith("```"):
            lang = s[3:].strip()
            body, i = [], i + 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                body.append(lines[i])
                i += 1
            i += 1
            out.append(render_code(lang, body))
            continue
        if s.startswith("#### "):
            t = s[5:]
            m = re.match(r"^(.+?)\s*\{#([\w-]+)\}\s*$", t)
            if m:
                out.append(f'<h4 id="{m.group(2)}">{inline(m.group(1))}</h4>')
            else:
                out.append(f"<h4>{inline(t)}</h4>")
            i += 1
            continue
        if s.startswith("### "):
            t = s[4:]
            m = re.match(r"^(.+?)\s*\{#([\w-]+)\}\s*$", t)
            if m:
                out.append(f'<h3 id="{m.group(2)}">{inline(m.group(1))}</h3>')
            else:
                out.append(f"<h3>{inline(t)}</h3>")
            i += 1
            continue
        if s.startswith("## "):
            # 二级标题：课程正文里的 ## 已被 split_chapters 切走，
            # 这个分支服务于静态页（_abbr.md / _cheatsheet.md）。
            t = s[3:]
            m = re.match(r"^(.+?)\s*\{#([\w-]+)\}\s*$", t)
            if m:
                out.append(f'<h2 id="{m.group(2)}">{inline(m.group(1))}</h2>')
            else:
                out.append(f"<h2>{inline(t)}</h2>")
            i += 1
            continue
        if s.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            head = split_row(s)
            i += 2
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = split_row(lines[i])
                if len(cells) != len(head):
                    print(f"WARN 表格列数不齐（表头 {len(head)} 列，本行 {len(cells)} 列）："
                          f"{lines[i].strip()[:80]}")
                if len(cells) < len(head):
                    cells += [""] * (len(head) - len(cells))
                rows.append(cells[:len(head)])
                i += 1
            th = "".join(f"<th>{inline(c)}</th>" for c in head)
            tb = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows)
            out.append(f'<div class="tbl"><table><thead><tr>{th}</tr></thead><tbody>{tb}</tbody></table></div>')
            continue
        if re.match(r"^[-*] ", s) or re.match(r"^\d+\. ", s):
            ordered = bool(re.match(r"^\d+\. ", s))
            tag = "ol" if ordered else "ul"
            items = []
            while i < len(lines) and (re.match(r"^[-*] ", lines[i].strip()) or re.match(r"^\d+\. ", lines[i].strip())):
                items.append(re.sub(r"^([-*]|\d+\.) ", "", lines[i].strip()))
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue
        if s.startswith("> "):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip()[1:].strip())
                i += 1
            out.append(f"<blockquote>{md(chr(10).join(buf))}</blockquote>")
            continue
        buf = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{2,4} |:::|```|\||[-*] |\d+\. |> )", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        if not buf:
            # 兜底：任何未被上面分支识别的行（例如孤立的 | 开头行）也必须吃掉，
            # 否则 i 不前进会死循环。宁可渲染成普通段落，也不能卡住构建。
            buf.append(s)
            i += 1
        out.append("<p>" + " ".join(inline(x) for x in buf) + "</p>")
    return "\n".join(out)


# ---------------------------------------------------------------- 课程解析
def split_chapters(body):
    """按 ## 切章，返回 [(id, title, raw_md)]"""
    out, cur, buf = [], None, []
    for line in body.split("\n"):
        m = re.match(r"^## (.+?)(?:\s*\{#([\w-]+)\})?\s*$", line)
        if m:
            if cur:
                out.append((cur[0], cur[1], "\n".join(buf)))
            title = m.group(1).strip()
            cur = (m.group(2) or slug(title), title)
            buf = []
        else:
            buf.append(line)
    if cur:
        out.append((cur[0], cur[1], "\n".join(buf)))
    return out


def chapter_est_min(raw):
    """估算一章的预计学习时长（分钟），防刷分与展示共用。

    口径：学习场景的慢读 ~220 字/分钟；每个代码块 +0.5 分钟（要跟着敲），
    每个练习/沙箱块 +1 分钟。下限 1 分钟。
    只数中文字符（代码、缩写不按字数算时长），避免图配多了把时长撑虚。"""
    txt = re.sub(r"```.*?```", "", raw, flags=re.S)          # 代码不按字数
    txt = re.sub(r"^:::[a-z]+[^\n]*$", "", txt, flags=re.M)   # 块标记行
    txt = re.sub(r"^---.*?^---$", "", txt, flags=re.S | re.M)
    cn = len(re.findall(r"[\u4e00-\u9fff]", txt))
    code = len(re.findall(r"^[ \t]*```", raw, re.M)) // 2
    lab = len(re.findall(r"^:::(?:lab|sandbox|tclsh|tclrun|check)", raw, re.M))
    m = cn / 220.0 + code * 0.5 + lab * 1.0
    return max(1, round(m))


def parse_lesson(path):
    fn = os.path.basename(path)[:-3]
    src = open(path, encoding="utf-8").read()
    meta, body = parse_front(src)
    meta.setdefault("id", fn)
    meta["chapters"] = []
    for cid, ctitle, raw in split_chapters(body):
        meta["chapters"].append({"id": cid, "title": ctitle, "raw": raw, "html": md(raw),
                                 "est": chapter_est_min(raw)})
    return meta


def load_all():
    lessons = []
    for fn in sorted(os.listdir(CONTENT)):
        if not fn.endswith(".md") or fn.startswith("_"):
            continue
        L = parse_lesson(os.path.join(CONTENT, fn))
        if L.get("status", "live") == "draft":
            continue
        lessons.append(L)
    lessons.sort(key=lambda x: (int(x.get("stage", 9)), _no_key(x)))
    return lessons


# ---------------------------------------------------------------- 数据抽取
def build_data(lessons):
    gloss, index = [], []
    for L in lessons:
        no, title, stage = str(L.get("no", "")), L.get("title", ""), int(L.get("stage", 0))
        for ch in L["chapters"]:
            raw = ch["raw"]
            ch["plain"] = strip_md(raw)
            # 术语
            for m in BLOCK_RE.finditer(raw):
                if m.group(1) != "term":
                    continue
                arg = (m.group(2) or "").split("|")
                en = plain_line(arg[0]) if arg else ""
                zh = plain_line(arg[1]) if len(arg) > 1 else en
                # 第三段是别名（用 / 分隔）：同一概念在不同课里的叫法。
                # 术语表要能靠任一叫法搜到，否则「打 PG」查不到 PowerPlan。
                alias = []
                if len(arg) > 2:
                    alias = [plain_line(a) for a in re.split(r"[/、]", arg[2]) if plain_line(a)]
                gloss.append({
                    "en": en, "zh": zh, "alias": alias,
                    "def": strip_md(m.group(3))[:400],
                    "lesson": L["id"], "lessonTitle": title, "no": no,
                    "stage": stage, "stageName": STAGE_SHORT.get(stage, ""),
                    "ch": ch["id"], "chTitle": ch["title"],
                })
            index.append({
                "lesson": L["id"], "title": title, "no": no, "stage": stage,
                "stageName": STAGE_SHORT.get(stage, ""),
                "ch": ch["id"], "chTitle": ch["title"],
                "text": ch["plain"][:6000],
            })
    return gloss, index


def load_doc_glossary(existing):
    """并入《IC后端基本概念和专业术语.docx》整理出的术语。

    这些术语不属于某一课，来源记作「术语手册」，没有跳转章节。
    与课程里 :::term 已收录的条目按英文名去重（含别名），避免同一概念两条。
    """
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "doc-glossary.json")
    try:
        with open(p, encoding="utf-8") as f:
            items = json.load(f)
    except (OSError, ValueError):
        return []

    def norm(s):
        s = (s or "").lower()
        s = re.sub(r"\(.*?\)", "", s)
        return re.sub(r"[^a-z0-9]+", "", s)

    have = set()
    for g in existing:
        have.add(norm(g.get("en")))
        for a in (g.get("alias") or []):
            have.add(norm(a))

    out = []
    for it in items:
        en = (it.get("en") or "").strip()
        if not en or norm(en) in have:
            continue
        have.add(norm(en))
        stage = int(it.get("stage") or 2)
        out.append({
            "en": en, "zh": "", "alias": [],
            "def": (it.get("def") or "").strip()[:600],
            "lesson": "", "lessonTitle": "术语手册",
            "no": "", "stage": stage,
            "stageName": STAGE_SHORT.get(stage, ""),
            "ch": "", "chTitle": "IC后端基本概念和专业术语",
        })
    return out


# ---------------------------------------------------------------- 页面模板
HEAD = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{doctitle}</title>
<meta name="description" content="{desc}">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/app.css">
<script>
/* 旧页面自愈（内联，必须写在这里）。
   为什么不能用 app.js：app.js 本身也可能被缓存成旧版，那样这段检测
   根本不会执行 —— 这正是「改了看不见」反复发生的原因。
   内联脚本随 HTML 一起走，只要 HTML 是新的就一定能跑到。
   页面上的 data-build 是构建指纹，/api/health 返回服务端当前指纹；
   两者不一致说明手里是旧页面 → 换 URL 重新取一次，绕开缓存层。
   注意：HEAD 用 str.format 渲染，本段 JS 的花括号必须写成 {{{{ }}}}。 */
(function () {{
  try {{
    var el = document.documentElement;
    var local = el && el.getAttribute('data-build');
    if (!local) return;
    fetch('/api/health', {{ cache: 'no-store' }})
      .then(function (r) {{ return r.ok ? r.json() : null; }})
      .then(function (d) {{
        if (!d || !d.build || d.build === local) return;
        var KEY = 'icl.healed';
        if (sessionStorage.getItem(KEY) === d.build) return;
        sessionStorage.setItem(KEY, d.build);
        var u = new URL(location.href);
        u.searchParams.set('_v', d.build);
        location.replace(u.toString());
      }})
      .catch(function () {{ }});
  }} catch (e) {{ }}
}})();

/* 首页/导读页的「✓ 已完成」标记（内联，同样不依赖 app.js）。
   用户反复反馈「首页阶段三学完了还是不显示已完成」，追了几轮发现
   服务端与 app.js 都是对的 —— 是他浏览器里的 app.js 是旧缓存，
   旧版里根本没有绘制标记的代码。只要标记逻辑放在 app.js 里，
   这个死循环就永远存在。

   所以把最小必要逻辑内联到 HTML：读 /api/progress（按账号，服务器唯一数据源），
   给 #stage-3 等区域的课时行打 done 类和「✓ 已完成」徽章。
   app.js 里那份仍然保留（处理导读页表格等更复杂的场景），
   两边都执行也只是重复设置同一个 class，幂等不冲突。 */
(function () {{
  function paint() {{
    // 课时行有 data-period，导读行没有（它是 .lrow.guide），
    // 两者都要处理，否则导读行的 ✓ 永远画不出来。
    var rows = document.querySelectorAll('.lrow[data-period], .lrow.guide');
    if (!rows.length) return;
    // ★ 只用 /api/progress（它自带 lessons 章节索引，且是 no-store）。
    // 不要再去拉 /data/catalog.json：那个静态文件曾因缺 Cache-Control
    // 被浏览器启发式缓存成旧版，新加的课程查不到 → 绘制直接 return →
    // 用户看到的永远是「什么都没画」。这是三轮「修了还是不行」的真凶。
    fetch('/api/progress', {{ credentials: 'same-origin', cache: 'no-store' }})
      .then(function (r) {{ return r.ok ? r.json() : null; }})
      .then(function (d) {{
        var done = {{}};
        var byId = {{}};
        if (d && d.lessons) {{
          Object.keys(d.lessons).forEach(function (lid) {{
            byId[lid] = {{ id: lid, chapters: d.lessons[lid].map(function (c) {{ return {{ id: c }}; }}) }};
          }});
        }}
        if (d && d.items) {{
          d.items.forEach(function (it) {{
            if (it.done) done[it.lesson + '/' + it.chapter] = 1;
          }});
        }}
        apply(rows, byId, done);
        // 接口异常时（未登录 401 等）无从判断，保持原样不画
      }})
      .catch(function () {{ }});
  }}

  function apply(rows, byId, done) {{
    Array.prototype.forEach.call(rows, function (row) {{
      var href = row.getAttribute('href') || '';
      // 用字符类避免 \/ 转义（Python 的 str.format 会对此告警）
      var m = href.match(new RegExp('^/lesson/([^#/]+)'));
      if (!m) return;
      var L = byId[m[1]];
      if (!L) return;
      var chs = L.chapters || [];
      if (!chs.length) return;
      var n = 0;
      chs.forEach(function (c) {{ if (done[m[1] + '/' + c.id]) n++; }});
      var full = n === chs.length;
      row.classList.toggle('done', full);
      row.classList.toggle('partial', !full && n > 0);
      var lno = row.querySelector('.lno');
      if (lno) {{
        if (!lno.getAttribute('data-n')) lno.setAttribute('data-n', lno.textContent.trim());
        // 与 app.js 保持一致：普通课程行（非课时行）学完就把编号换成 ✓；
        // 课时行的编号是 01/02…，要保留，完成状态靠右侧徽章表达。
        var isPeriod = row.hasAttribute('data-period');
        if (full && !isPeriod) {{
          lno.textContent = '✓';
        }} else if (lno.getAttribute('data-n')) {{
          lno.textContent = lno.getAttribute('data-n');
        }}
      }}
      if (full && !row.querySelector('.ldone')) {{
        var lh = row.querySelector('.lh');
        if (lh) lh.insertAdjacentHTML('beforebegin', '<span class="ldone">✓ 已完成</span>');
      }}
      if (!full && n > 0 && !row.querySelector('.lpart')) {{
        var lh2 = row.querySelector('.lh');
        if (lh2) lh2.insertAdjacentHTML('beforebegin', '<span class="lpart">' + n + '/' + chs.length + '</span>');
      }}
    }});
  }}

  if (document.readyState === 'loading') {{
    document.addEventListener('DOMContentLoaded', paint);
  }} else {{
    paint();
  }}
}})();
</script>
</head>
<body data-page="{page}" data-lesson="{lesson}">
<header class="top">
  <a class="logo" href="/"><img class="mark" src="/assets/logo.svg" alt="IC 后端学院"><b>IC 后端学院</b><i>Backend Academy</i></a>
  <nav class="top-nav">{nav}</nav>
  <div class="top-right">{right}%%AUTHCHIP%%</div>
</header>"""

# 登录用户区（融入顶部导航右侧：头像 + 姓名 + 角色；管理员多一个审核入口）
AUTH_CHIP = """
<div id="userchip" class="userchip" hidden>
  <span class="uc-ava" id="uc-ava" aria-hidden="true"></span>
  <span class="uc-name" id="uc-name"></span>
  <span class="uc-role" id="uc-role" hidden>管理员</span>
  <a id="uc-admin" href="/admin" hidden>审核管理</a>
  <button id="uc-logout" type="button">退出</button>
</div>
<script>
(function(){
  fetch('/api/auth/me').then(function(r){return r.ok?r.json():Promise.reject();}).then(function(u){
    var el=document.getElementById('userchip');
    if(!el)return;
    el.hidden=false;
    var n=u.name||'学员';
    document.getElementById('uc-ava').textContent=n.charAt(0);
    document.getElementById('uc-name').textContent=n;
    if(u.role==='admin'){
      document.getElementById('uc-admin').hidden=false;
      document.getElementById('uc-role').hidden=false;
    }
    document.getElementById('uc-logout').addEventListener('click',function(){
      fetch('/api/auth/logout',{method:'POST'}).then(function(){location.href='/login';});
    });
  }).catch(function(){});
})();
</script>"""

PAGE = HEAD + """
<div class="layout">
  <aside class="toc" id="toc">
    <div class="toc-h">本课目录<span id="toc-count"></span></div>
    <nav id="toc-nav"></nav>
    <div class="toc-f">
      <a href="/">← 返回课程总览</a>
    </div>
  </aside>
  <main class="main">
    <div class="crumb"><a href="/">课程总览</a><span>/</span><a href="/#{stageAnchor}">{stageName}</a><span>/</span><b>{title}</b></div>{refbar}
    <div class="hero">
      <div class="hero-no">{lessonNo}</div>
      <h1>{title}</h1>
      <p class="hero-en">{en}</p>
      <p class="hero-sum">{summary}</p>
      <div class="hero-meta">
        <span class="pill" title="{estTip}">{estLabel} ≈{estMin} 分钟</span>
        <span class="pill">课表学时 {hours}</span>
        {tagPills}
      </div>
    </div>
    <div id="done-state" class="done-state read"></div>
    <article id="article" data-est-min="{estMin}">{article}</article>

    <section class="notes" id="notes">
      <div class="notes-h"><h3>我的笔记</h3><span id="note-state">只存在你自己账号下，换设备可恢复</span></div>
      <textarea id="note-box" placeholder="写下这一课你自己的话：哪个命令还没懂、哪份报告看不懂、下次要试什么。&#10;&#10;（建议不超过 8000 字）"></textarea>
      <div class="notes-f"><button id="note-save" class="pri" type="button">保存笔记</button><span id="note-msg"></span></div>
    </section>

    <div class="lesson-end">
      <div class="end-card">
        <h3>本课进度已自动记录 ✓</h3>
        <p>滚动阅读时，看完一章就自动记一章，无需手动标记。进度同步到服务器，换电脑用同一个浏览器还能接着看。</p>
        <div class="end-nav">{prevNext}</div>
      </div>
    </div>
  </main>
</div>
{figure_assets}{comment_overrides}<script src="/assets/shell.js"></script>
<script src="/assets/tcl.js"></script>
<script src="/assets/app.js"></script>
<script src="/assets/aiwidget.js" defer></script>
</body>
</html>"""

SUB = HEAD + """
<main class="sub">
{body}
</main>
<script src="/assets/shell.js"></script>
<script src="/assets/tcl.js"></script>
<script src="/assets/page.js"></script>
<script src="/assets/playground.js"></script>
{study_script}<script src="/assets/aiwidget.js" defer></script>
</body>
</html>"""

HOME = HEAD + """
<section class="home-hero">
  <div class="hh-in">
    <div class="hh-k">Digital Backend · 9 个阶段 · 课表 113 学时</div>
    <h1>把一块芯片<br>从代码变成版图</h1>
    <p>这门课写给<strong>完全没接触过芯片后端</strong>的人。每个概念先讲"它解决什么问题"，再讲工具怎么按；每个英文术语都给中文；每一行命令都写了注释和"删掉会怎样"。</p>
    <div class="hh-btns"><a class="pri" id="hh-continue" href="/lesson/{first}/">从第一课开始 →</a><a class="ghost" href="#plan">先看学习路线</a><span class="hh-sub" id="hh-sub"></span></div>
    <div class="hh-stats">{stats}</div>
  </div>
</section>

<section class="home-main">
  <div class="hm-body">

<section class="plan" id="plan">
  <h2 class="sec-h">学习路线</h2>
  <p class="sec-p">按顺序学，不要跳。前一阶段是后一阶段的地基 —— 这也是很多人"看了很多教程还是不会做项目"的真正原因。</p>
  <div class="stages">{stages}</div>
</section>

  </div>
  <aside class="hm-side">
    <div class="home-lb" id="home-lb">
      <div class="hlb-in">
        <div class="hlb-h">
          <h2>学习排行榜</h2>
          <a class="hlb-more" href="/leaderboard/">完整榜单 →</a>
        </div>
        <div class="hlb-me" id="hlb-me" hidden></div>
        <div class="hlb-list" id="hlb-list"><div class="hlb-loading">加载中…</div></div>
      </div>
    </div>
  </aside>
</section>

<section class="quick">
  <div class="qgrid">
    <a class="qcard qcard-lb" href="/leaderboard/"><b>🏆 学习排行榜</b><span>按累计学习时长排名 · 看看自己排第几</span></a>
    <a class="qcard" href="/playground/"><b>代码练习场</b><span>Linux 命令 + Tcl 代码 · 按课程顺序练 · 浏览器里直接跑</span></a>
    <a class="qcard" href="/interview/"><b>面试实战题库</b><span>十四轮真实 PR 面试加立芯专场 218 道真题 · 口语化参考答案 · 按追问逻辑组织</span></a>
    <a class="qcard" href="/flow-lab/"><b>完整 Flow 实战</b><span>一颗小芯片 netlist → GDS 全程推演 · 真实命令与报告 · 三个坑让你按报告定位</span></a>
    <a class="qcard" href="/glossary/"><b>术语表</b><span>{nterm} 条中英对照 · 按阶段筛选</span></a>
    <a class="qcard" href="/abbr/"><b>缩写解码</b><span>PR 里的三字母缩写 · 按场景分七组一页查</span></a>
    <a class="qcard" href="/cheatsheet/"><b>命令速查</b><span>Tcl / Linux 常用命令一页查</span></a>
    <a class="qcard" href="/progress/"><b>进度看板</b><span>哪一阶段欠多少、下一步学什么</span></a>
  </div>
</section>

<section class="faq" id="faq">
  <h2 class="sec-h">常见问题</h2>
  <div class="faq-grid">
    <div><h3>需要什么基础？</h3><p>会开机、会用浏览器就行。Linux 从"什么是终端"开始讲；数字电路的基本概念会在阶段二补。阶段一的 Linux 课自带浏览器内模拟终端，不装环境也能练。</p></div>
    <div><h3>要装什么软件？</h3><p>课程实验跑在一台 Linux 服务器上，浏览器里给命令、给解释、给预期输出；本机只需要一个 SSH 客户端。前面几个阶段的练习用页面里的模拟终端就能做完。</p></div>
    <div><h3>学完能做什么？</h3><p>能独立走完 综合 → 布局 → 时钟树 → 布线 → 时序签核 这条链路，看得懂每份报告，知道违例从哪来、怎么修。</p></div>
    <div><h3>为什么英文字母这么多？</h3><p>行业里就是这么叫的，改不了。所以每个术语第一次出现都给中英对照卡，点开有白话解释；全部术语还汇总在术语表里。</p></div>
  </div>
</section>

<footer class="foot">
  <p>IC 后端学院 · 课表 9 阶段 113 学时，已上线 {nhours} 学时 · 共 {nlesson} 课 {nchapter} 章</p>
</footer>
<script src="/assets/app.js"></script>
<script src="/assets/aiwidget.js" defer></script>
</body>
</html>"""


def render_code_comment_overrides(replacements):
    """保留后台正文，只更新仍匹配原始代码的示例。"""
    if not replacements:
        return ""
    data = json.dumps(replacements, ensure_ascii=False).replace("<", "\\u003c")
    return '<script>document.addEventListener("DOMContentLoaded", function () {\n' + f"  const replacements = {data};\n" + r"""
  if (!window.ICL_OVERRIDES) return;
  const normalize = text => text.trim().split(/\r?\n/).map(line => line.trim()).join("\n");
  for (const section of document.querySelectorAll("section[data-ch]")) {
    const chapter = section.dataset.ch;
    if (!Object.hasOwn(window.ICL_OVERRIDES, chapter) || !Object.hasOwn(replacements, chapter)) continue;
    const examples = replacements[chapter];
    for (const block of section.querySelectorAll("pre code, textarea.tcl-in")) {
      const spans = Array.from(block.querySelectorAll(":scope > .ln"));
      const isEditor = block.tagName === "TEXTAREA";
      const raw = isEditor ? block.value : (spans.length ? spans.map(line => line.textContent).join("\n") : block.textContent);
      const key = normalize(raw);
      if (!Object.hasOwn(examples, key)) continue;
      const updated = examples[key];
      if (isEditor) {
        block.value = updated;
        block.defaultValue = updated;
        const sandbox = block.closest(".tsbx");
        if (sandbox) sandbox.dataset.code = updated;
      } else {
        block.replaceChildren(...updated.split("\n").map(text => {
          const line = document.createElement("span");
          line.className = /^\s*(?:#|;#|\/\/|\/\*)/.test(text) ? "ln cmt" : "ln";
          line.textContent = text || " ";
          return line;
        }));
      }
    }
  }
});</script>
"""


def build_lesson(L, plan, by_id, code_comment_overrides):
    chs = L["chapters"]
    is_period = int(L["stage"]) == 3 and L["id"] != INNOVUS_GUIDE
    lest = sum(int(c.get("est", 1)) for c in chs)   # 本课总预计学习时长（分钟）
    nb = (plan.get("neighbors") or {}).get(L["id"]) or {}
    kind = nb.get("kind") or "main"
    mod_main = by_id.get(INNOVUS_MODULE_MAIN.get(nb.get("module") or "") or "")
    # 末节按钮：主线课跳「下一课」（走 /api/next 续学位置）；参考页固定回本模块主课，
    # 否则从参考页点下去会被主线续学位置带离当前模块。
    last_html = ('<div class="ch-next"><button class="ch-next-btn" type="button" data-last="1"'
                 f' data-go="/lesson/{mod_main["id"]}/">读完本篇 · 回本模块主课 →</button></div>'
                 if kind == "ref" and mod_main else
                 '<div class="ch-next"><button class="ch-next-btn" type="button" data-last="1">'
                 '学完本课 · 下一课 →</button></div>')
    art = []
    for i, c in enumerate(chs):
        is_last = (i == len(chs) - 1)
        # 阶段三是「一课一章」，章标题就是课时标题，和上面 h1 完全重复，
        # 页面上会出现连续两个一样的标题。这种情况把章节里的 h2 省掉，
        # 只保留编号和右侧 AI 按钮（锚点 id 还在 section 上，不影响跳转）。
        # 多章课程（阶段一/二）章标题各不相同，照常显示。
        dup_title = (str(c["title"]).strip() == str(L.get("title", "")).strip()
                     and len(chs) == 1)
        h2 = "" if dup_title else f"<h2>{esc(c['title'])}</h2>"
        content_html = c['html']
        if is_period:
            number = int(c["id"][1:])
            cases = _CTX["stage3_cases"]
            bank = _CTX["interviews"][cases[number][0] - 1]
            lessons_by_number = {p["no"]: p["lesson"] for m in plan["modules"] for p in m["periods"]}
            content_html = stage3_course.render(number, c['raw'], md, cases[number],
                                                bank, lessons_by_number, BLOCK_RE)
        # 每章底部的「学完这章，继续下一章」按钮已移除；仅最后一章保留跳转按钮
        art.append(f"""<section class="ch" id="{c['id']}" data-ch="{c['id']}" data-title="{esc(c['title'])}">
  <div class="ch-h"><span class="ch-n">{i+1:02d}</span>{h2}<span class="ch-ai" data-ai="{c['id']}"><button type="button" class="ch-ai-btn" data-mode="simple" title="AI 讲解：小学生也能懂" aria-label="AI 讲解：简单模式"><span>🧒</span><span class="aiw-txt">简单</span></button><button type="button" class="ch-ai-btn" data-mode="work" title="AI 讲解：按工作场景" aria-label="AI 讲解：工作模式"><span>💼</span><span class="aiw-txt">工作</span></button></span></div>
  {content_html}
  {last_html if is_last else ''}
</section>""")

    prev_next = ""
    p, n = by_id.get(nb.get("prev") or ""), by_id.get(nb.get("next") or "")
    if p:
        if kind == "ref" and mod_main and p["id"] == mod_main["id"]:
            plabel = "回本模块主课"
        elif kind == "ref":
            plabel = "参考上一篇"
        else:
            plabel = "上一课"
        prev_next += (f'<a class="nav-btn" href="/lesson/{p["id"]}/">← {plabel}'
                      f'<i>{esc(p["title"])}</i></a>')
    if n:
        if kind == "ref" and mod_main and n["id"] == mod_main["id"]:
            plabel, nlabel = "回本模块主课", "回本模块主课"
        elif kind == "ref":
            nlabel = "参考下一篇"
        else:
            nlabel = "下一课"
        prev_next += (f'<a class="nav-btn next" href="/lesson/{n["id"]}/">{nlabel} →'
                      f'<i>{esc(n["title"])}</i></a>')
    tags = L.get("tags", [])
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    tagPills = "".join(f'<span class="pill tag">{esc(t)}</span>' for t in tags)
    stage = int(L.get("stage", 0))
    module = (plan.get("module_of") or {}).get(L["id"], "")
    main_id = INNOVUS_MODULE_MAIN.get(module)
    backlink = ""
    if stage == 3 and L["id"] != INNOVUS_GUIDE:
        if nb.get("kind") == "ref" and main_id:
            backlink = (f'<div class="lesson-refbar">本页是「{esc(module)}」模块的参考阅读，'
                        f'不计入自动学习路线。<a href="/lesson/{main_id}/">回本模块主课 →</a>'
                        f'<a href="/lesson/{INNOVUS_GUIDE}/#course-mainline">看阶段三课表</a></div>')
        elif module:
            backlink = (f'<div class="lesson-refbar">阶段三课表模块：{esc(module)}'
                        f'（{next((h for nm, h, _ in INNOVUS_MAINLINE if nm == module), "")} 课时）'
                        f'<a href="/lesson/{INNOVUS_GUIDE}/#course-mainline">看完整课表</a></div>')
    article = "\n".join(art)
    figure_assets = ""
    if " data-fig-steps " in article:
        figure_dir = os.path.join(WEB, "assets")
        files = ("figure-steps.css", "figure-steps.js")
        versions = {}
        for filename in files:
            with open(os.path.join(figure_dir, filename), "rb") as file:
                versions[filename] = hashlib.sha1(file.read().replace(b"\r\n", b"\n")).hexdigest()[:12]
        figure_assets = (
            f'<link rel="stylesheet" href="/assets/figure-steps.css?v={versions[files[0]]}">\n'
            f'<script src="/assets/figure-steps.js?v={versions[files[1]]}" defer></script>\n'
        )
    if is_period:
        names = ['stage3-course.css', 'stage3-course.js']
        if '/fig/ccopt-run-tradeoff.svg' in article:
            names.append('ccopt-runs.js')
        if '/fig/cts-repeat-schedule.svg' in article:
            names.append('chain-window.js')
        if '/fig/cts-clone-split.svg' in article:
            names.append('clone-load.js')
        if '/fig/sg-window-lab.svg' in article:
            names.append('skew-window.js')
        if '/fig/cts-shared-mux.svg' in article:
            names.append('clock-groups.js')
        if '/fig/cts-route-delta.svg' in article:
            names.append('clock-routes.js')
        if '/fig/cts-ndr-width.svg' in article:
            names.append('ndr-lab.js')
        if 'class="density-lab"' in article:
            names.extend(['density-lab.css', 'density-lab.js'])
        if 'class="cong-lab"' in article:
            names.extend(['cong-lab.css', 'cong-lab.js'])
        if 'class="review-lab"' in article:
            names.extend(['review-lab.css', 'review-lab.js'])
        if 'class="path-lab"' in article:
            names.extend(['path-lab.css', 'path-lab.js'])
        if 'class="place-case"' in article:
            names.extend(['place-case.css', 'place-case.js'])
        if 'class="timing-conflict"' in article:
            names.extend(['timing-conflict.css', 'timing-conflict.js'])
        if 'class="memory-lab"' in article:
            names.extend(['memory-lab.css', 'memory-lab.js'])
        if 'class="query-lab"' in article:
            names.extend(['query-lab.css', 'query-lab.js'])
        if 'class="drv-lab"' in article:
            names.extend(['drv-lab.css', 'drv-lab.js'])
        if 'class="sta-lab"' in article:
            names.extend(['sta-lab.css', 'sta-lab.js'])
        if 'class="scan-lab"' in article:
            names.extend(['scan-lab.css', 'scan-lab.js'])
        for name in names:
            ver = hashlib.sha256((Path(WEB) / 'assets' / name).read_bytes()).hexdigest()[:12]
            url = f'/assets/{name}?v={ver}'
            figure_assets += (f'<link rel="stylesheet" href="{url}">' if name.endswith('.css')
                              else f'<script src="{url}" defer></script>')
    html = PAGE.format(
        doctitle="IC后端", title=L.get('title',''),
        desc=re.sub(r"[`*]", "", L.get("summary", "")),
        page="lesson", lesson=L["id"], nav=nav_html(),
        right='<div class="lp"><div class="lp-bar"><i id="lp-bar"></i></div><span id="lp-txt">0%</span></div>'
              '<span class="lp-time" id="lp-time" title="本课累计学习时长（重学也会累加）"></span>'
              '<button class="ghost" id="btn-reset" title="清除本课学习进度（重新滚动会再次自动记录）">清除进度</button>',
        stageAnchor=f"stage-{stage}", stageName=STAGE_NAME.get(stage, ""),
        lessonNo=L.get("no", ""), en=L.get("en", ""),
        summary=inline(L.get("summary", "")), minutes=L.get("minutes", 40),
        estMin=lest, estLabel="阅读估算" if stage == 3 else "预计学习",
        estTip=("按正文、代码和练习估算，实机操作与工具运行另计" if stage == 3 else
                "按正常阅读速度估算的预计学习时长，用于防刷分校验"),
        hours=L.get("hours", "—"), tagPills=tagPills, article=article, figure_assets=figure_assets,
        comment_overrides=render_code_comment_overrides(code_comment_overrides.get(L["id"])),
        prevNext=prev_next, refbar=backlink,
    ).replace("%%AUTHCHIP%%", AUTH_CHIP)
    if MAINLINE_TOKEN in html:
        html = html.replace(MAINLINE_TOKEN, mainline_html())
    out = os.path.join(LESSONS, L["id"])
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(bust(html))


def home_lesson_row(lesson, label=None, hours=None):
    title = lesson.get("title", "")
    caption = title if label and label != title else lesson.get("en", "")
    duration = (f'{esc(str(lesson.get("hours", "")))} 学时' if hours is None
                else f'{hours} 课时')
    minutes = (f'<span class="lm">{esc(str(lesson.get("minutes", 0)))} 分钟</span>'
               if hours is None else '')
    return (f'<a class="lrow" href="/lesson/{lesson["id"]}/">'
            f'<span class="lno">{esc(str(lesson.get("no", "")))}</span>'
            f'<span class="lt">{esc(label or title)}<i>{esc(caption)}</i></span>'
            f'<span class="lh">{duration}</span>{minutes}</a>')


def innovus_home_rows(plan, by_id):
    """阶段三首页：每节课独立一行，模块资源集中在目录末尾。"""
    guide = by_id.get(INNOVUS_GUIDE)
    rows = []
    if guide:
        rows.append(f'<a class="lrow guide" href="/lesson/{guide["id"]}/">'
                    f'<span class="lno">{esc(str(guide.get("no", "")))}</span>'
                    f'<span class="lt">阶段三导读与资料索引</span>'
                    f'<span class="lh">导读</span></a>')
    total_refs = 0
    resource_rows = []
    for m in plan["modules"]:
        name, main, refs = m["name"], m["main"], m["refs"]
        total_refs += len(refs)
        for period in m["periods"]:
            href = innovus_period_url(period)
            tag, href_attr = ("a", f' href="{esc(href)}"') if href else ("div", "")
            rows.append(f'<{tag} class="lrow" data-period="{period["no"]}"{href_attr}>'
                        f'<span class="lno">{period["no"]:02d}</span>'
                        f'<span class="lt">{esc(period["title"])}<i>{esc(name)} · '
                        f'{innovus_period_status(period)}</i></span>'
                        f'<span class="lh">1 课时</span></{tag}>')
        # 课时行已经直接指向课程本身（一课一章），不再另列一份「原课件」，
        # 否则同一门课在首页出现两次，且「原课件」这个名字没有信息量。
        if refs:
            ref_links = ''.join(f'<a href="/lesson/{rid}/">{esc(by_id[rid].get("title", ""))}</a>'
                                for rid in refs)
            resource_rows.append(f'<div class="lref"><span>{esc(name)} 选学</span>'
                                 f'{ref_links}</div>')
    if resource_rows:
        rows.append('<details><summary>选学资料</summary>'
                    + ''.join(resource_rows) + '</details>')
    return ''.join(rows), total_refs


def build_home(lessons, nterm, plan):
    by_id = {L["id"]: L for L in lessons}
    by_stage = {}
    for L in lessons:
        by_stage.setdefault(int(L.get("stage", 0)), []).append(L)
    stages_html = []
    for num, name, desc, color in STAGES:
        items = by_stage.get(num, [])
        if not items:
            continue
        if num == 3:
            rows, nref = innovus_home_rows(plan, by_id)
            count = f'（{sum(m["hours"] for m in plan["modules"])} 课时 · {nref} 篇选学）'
        else:
            rows, count = ''.join(home_lesson_row(L) for L in items), f'({len(items)} 课)'
        stages_html.append(f"""<div class="stage" id="stage-{num}" style="--c:{color}">
  <div class="stage-l"><span class="stage-n">{num}</span></div>
  <div class="stage-r"><h3 class="stage-toggle" data-stage="{num}" data-count="{count}" role="button" tabindex="0" aria-expanded="true"><span class="st-t">{esc(name)}</span><span class="st-chev">▾</span></h3><p>{esc(desc)}</p>
  <div class="lrows">{rows}</div></div>
</div>""")
    total_h = 0
    for L in lessons:
        try:
            total_h += float(L.get("hours", 0))
        except (TypeError, ValueError):
            pass
    nhours = ("%g" % total_h)
    nch = sum(len(L["chapters"]) for L in lessons)
    stats = (f'<div><b>{len(lessons)}</b><span>课程</span></div>'
             f'<div><b>{nch}</b><span>章节</span></div>'
             f'<div><b>{nhours}</b><span>已上线学时</span></div>')
    html = HOME.format(
        doctitle="IC后端", title="IC 后端学院",
        desc="面向零基础的 IC 数字后端课程：113 学时、9 个阶段，概念讲到能听懂，命令逐行注释，每一课都有可验收的实战。",
        page="home", lesson="home", nav=nav_html("/"),
        right='<a class="ghost" href="#plan">学习路线</a><a class="ghost" href="/progress/">我的进度</a>',
        first=lessons[0]["id"], stages="".join(stages_html), stats=stats,
        nterm=nterm, nlesson=len(lessons), nchapter=nch, nhours=nhours,
    ).replace("%%AUTHCHIP%%", AUTH_CHIP)
    open(os.path.join(WEB, "index.html"), "w", encoding="utf-8").write(bust(html))


# ---------------------------------------------------------------- 子页面
# 这些页面也计学习时长（与 server/app.py 的 EXTRA_STUDY_PAGES 对应）。
STUDY_SUBPAGES = ("playground", "glossary", "abbr",
                  "cheatsheet", "interview", "search", "progress", "leaderboard",
                  "animation", "flow-lab",
                  "3d/placement", "3d/dft", "3d/powerplan", "3d/floorplan",
                  "3d/cts", "3d/routing", "3d/sta", "3d/power",
                  "3d/signoff", "3d/synthesis")


def subpage(slug, title, lead, body, active="", back=None):
    # 计时的页面要在右上角显示本页累计时长，否则用户不知道自己记了多少。
    # back=(href, 文案)：二级页（如 3D 单个课件）要退回自己的列表页，而不是课程首页。
    back_href, back_text = back or ("/", "← 课程")
    right = ('<span class="lp-time" id="lp-time" title="本页累计学习时长"></span>'
             if slug in STUDY_SUBPAGES else '') + \
        f'<a class="ghost" href="{back_href}">{back_text}</a>'
    html = SUB.format(
        doctitle="IC后端", title=title, desc=lead, page=slug,
        lesson=slug, nav=nav_html(active or f"/{slug}/"),
        right=right,
        body=f'<div class="sub-h"><h1>{title}</h1><p>{lead}</p></div>' + body,
        study_script='<script src="/assets/app.js"></script>\n' if slug in STUDY_SUBPAGES else "",
    ).replace("%%AUTHCHIP%%", AUTH_CHIP)
    d = os.path.join(WEB, slug)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(bust(html))


GLOSS_BODY = """
<div class="gbar">
  <input id="g-q" type="search" placeholder="搜英文缩写或中文，例如 DRC / 时钟树 / 布线">
  <select id="g-stage"><option value="">全部阶段</option></select>
  <span id="g-n" class="gn"></span>
</div>
<div id="g-list" class="glist"></div>
"""

SEARCH_BODY = """
<div class="sbar">
  <input id="s-q" type="search" placeholder="搜课程内容，例如 setup hold / 拥塞 / tluplus / ECO">
  <span id="s-n" class="gn"></span>
</div>
<div id="s-hint" class="shint">输入关键词，回车。支持多个词（空格分隔，全部命中才显示）。</div>
<div id="s-list" class="slist"></div>
"""

LEADERBOARD_BODY = """
<div class="lb-wrap">
  <div class="lb-hero">
    <h2>学习排行榜</h2>
    <p>统计课程、术语、练习场等学习页在前台的时长。页面不在前台立即暂停；连续 10 分钟无操作判定挂机，该时段不计入。</p>
  </div>
  <div class="lb-me" id="lb-me" hidden></div>
  <div class="lb-card">
    <div class="lb-thead"><span class="c-rk">名次</span><span class="c-nm">学员</span><span class="c-tm">学习时长</span></div>
    <div id="lb-rows" class="lb-rows"><div class="lb-loading">加载中…</div></div>
  </div>
  <div class="lb-note">榜单包含已审核通过的学员和管理员。</div>
</div>
"""


PROGRESS_BODY = """
<div class="pwrap">
  <div class="pstats">
    <div><b id="p-pct">0%</b><span>主线完成度</span></div>
    <div><b id="p-ch">0/0</b><span>主线章节（选学不计）</span></div>
    <div class="pnext"><b id="p-next">—</b><span>下一课</span><i id="p-next-sub">—</i></div>
  </div>
  <div class="pbar"><i id="p-fill"></i></div>
  <div id="p-stages" class="pstages"></div>
  <div class="pnote">进度同时存在本机与服务器（匿名设备 ID），换设备用同一个浏览器可恢复；清浏览器数据会丢本机记录。</div>
</div>
"""


PLAYGROUND_BODY = """
<div class="pg-wrap">
  <div class="pg-modes">
    <button class="pg-mode on" data-mode="linux" type="button">Linux 命令练习</button>
    <button class="pg-mode" data-mode="tcl" type="button">Tcl 代码练习</button>
    <span class="pg-modes-hint">练习顺序 = 课程顺序：Linux 第 2–6 课 → Tcl 第 1–10 讲</span>
  </div>
  <div class="pg-toolbar">
    <select id="pg-example"><option value="">—— 按课程顺序选一组练习 ——</option></select>
    <button id="pg-run" class="pri" type="button">▶ 跑整段</button>
    <button id="pg-step" class="ghost" type="button">⏭ 下一条 (0/0)</button>
    <button id="pg-clear" class="ghost" type="button">清空终端</button>
    <button id="pg-reset" class="ghost" type="button">重置环境</button>
  </div>
  <div class="pg-grid">
    <div class="pg-editor">
      <div class="pg-eh" id="pg-eh">Linux 命令（一行一条，按顺序执行；# 开头是注释）</div>
      <textarea id="pg-code" spellcheck="false" autocomplete="off" wrap="off"></textarea>
    </div>
    <div class="pg-right">
      <div class="sbx pg-sbx" id="pg-term" data-preset="basic">
        <div class="sbx-h"><span class="sbx-dots"><i></i><i></i><i></i></span><b>交互终端</b><span class="sbx-tip">自己敲命令、回车就执行；↑↓ 历史、Tab 补全</span><button class="sbx-clr" type="button" title="清空终端输出（保留文件系统与环境）">清空</button><button class="sbx-rst" type="button" title="重置环境并清空输出">重置</button></div>
        <div class="sbx-body"><div class="sbx-out"></div>
          <div class="sbx-line"><span class="sbx-ps1">[autumn@eda ~]$</span><input class="sbx-in" spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" placeholder="敲命令，回车执行（先敲 help 看支持哪些）" aria-label="模拟终端输入"></div>
        </div>
        <div class="sbx-f">和上面共用同一个环境：点「跑整段」等于把上面逐条敲进来，之后你可以接着改、接着试。想从头来就点「重置环境」。</div>
      </div>
      <div class="tsbx pg-tsbx" id="pg-tcl" style="display:none">
        <div class="sbx-h"><span class="sbx-dots"><i></i><i></i><i></i></span><b>Tcl 交互解释器</b><span class="sbx-tip">多行编辑，Ctrl/⌘+Enter 或点「运行」执行</span><button class="sbx-clr" type="button" title="清空输出区（保留变量、保留编辑器代码）">清空</button><button class="sbx-rst" type="button" title="重置解释器环境并清空输出">重置</button></div>
        <div class="sbx-body"><div class="sbx-out"></div></div>
        <div class="tcl-edit">
          <textarea class="tcl-in" spellcheck="false" autocomplete="off" autocapitalize="off" wrap="off" placeholder="在上面写 Tcl 代码，支持多行；Ctrl/⌘+Enter 运行" aria-label="Tcl 多行编辑器"></textarea>
          <div class="tcl-stdin" hidden><span class="tcl-stdin-l">stdin 输入</span><textarea class="tcl-stdin-in" spellcheck="false" rows="1" placeholder="gets stdin 会按行读这里的内容（每行一条，如 85）"></textarea></div>
          <div class="tcl-edit-f"><button class="tcl-go" type="button">▶ 运行这段代码</button><label class="tcl-real" title="改用服务器上的真实 tclsh 执行（完整 Tcl 语法）"><input type="checkbox" class="tcl-real-cb"> 真机模式 <i class="tcl-ver"></i></label><span class="tcl-kbd">Ctrl / ⌘ + Enter</span></div>
        </div>
        <div class="sbx-f">变量和 proc 都留在环境里：先 set 一个变量，后面直接用它；多行结构（if / while / proc）一次贴进来就能整段跑。</div>
      </div>
      <div class="pg-stdin" id="pg-stdin-box" style="display:none">
        <div class="pg-eh">stdin 预输入（每行一条，供 gets stdin 读取）</div>
        <textarea id="pg-stdin" spellcheck="false" placeholder="例如脚本里有 gets stdin score，就在这里先写好 85"></textarea>
      </div>
    </div>
  </div>
  <div class="pg-note" id="pg-note"></div>
</div>
"""


def build_playground():
    subpage("playground", "代码练习场（Linux + Tcl）",
            "按课程顺序练：Linux 命令跑在模拟终端里，Tcl 代码直接执行。上面写、下面看输出，报错行为与真实环境一致。",
            PLAYGROUND_BODY)


def build_subpages(lessons, nterm):
    subpage("glossary", "术语表", f"全站 {nterm} 条术语，英文原名 + 中文 + 白话解释 + 出处。", GLOSS_BODY)
    subpage("search", "搜索", "全站章节级搜索，命中后直接跳到对应小节。", SEARCH_BODY)
    subpage("progress", "学习进度", "按阶段看完成度，知道下一步该学哪一章。", PROGRESS_BODY)
    subpage("leaderboard", "排行榜", "按累计学习时长排名，看看自己排第几。", LEADERBOARD_BODY)
    build_playground()
    build_cheatsheet()
    build_abbr()
    build_interview()
    build_animation()
    build_teaching3d()
    build_flow_lab()


# 面试题库的阶段归属：与 content/_interview.md 的 27 个 :::interview 块按文件
# 顺序一一对应，块内逐题给阶段号；构建时逐块断言题数一致、总数必须 218。
# 归类口径：Tcl/脚本题→1，overflow 等概念题→2，floorplan/CTS/route/PG/
# H-tree/摆 pin 实操→3，signoff/交付/物理验证→5，STA 时序→6，低功耗/UPF/
# IR/switch→7，项目经历/车规/职责→8，自我介绍/跳槽/转行→9。
# ---------------------------------------------------------------- 面试题「技术环节」分类
# 与课程阶段（stage，按课程进度）平行的第二个维度：按 PR 流程环节给题目打标签。
# 一题可打多个标签（如「H-tree 在布局阶段做」同时属于 布局规划+时钟树），
# 前端按多标签筛选，place/cts 之类的交集天然支持。标签来源优先级：
#   1) 行尾第 4 列手工指定（「题目 | 答案 | 追问 | place,cts」），以手工为准
#   2) 题干关键词自动匹配（IV_TOPIC_RULES）
#   3) 题干没命中时扫答案/追问文本，最多取前 2 个命中
#   4) 都没命中 → 流程经验（flow）
INTERVIEW_TOPICS = (
    ("floorplan", "布局规划", "#c98a1e"),
    ("place",     "布局",     "#2f7fd0"),
    ("cts",       "时钟树",   "#18a07a"),
    ("route",     "布线",     "#7a5cd6"),
    ("sta",       "时序",     "#b8860b"),
    ("power",     "功耗 IR",  "#a34a3a"),
    ("upf",       "低功耗",   "#c05a7a"),
    ("verify",    "物理验证", "#4a7a8a"),
    ("script",    "脚本工具", "#6a4a8a"),
    ("career",    "项目职业", "#5a6b7a"),
    ("flow",      "流程经验", "#3a8a6a"),
)
IV_TOPIC_NAME = {t[0]: t[1] for t in INTERVIEW_TOPICS}
IV_TOPIC_COLOR = {t[0]: t[2] for t in INTERVIEW_TOPICS}
IV_TOPIC_ORDER = {t[0]: i for i, t in enumerate(INTERVIEW_TOPICS)}

# 关键词规则：题干/答案文本小写后逐条匹配；英文词用 \b 防止误命中
# （如 threshold 里的 hold、dielectric 里的 die、deviation 里的 via）。
IV_TOPIC_RULES = (
    ("cts", r"\bcts\b|时钟树|clock ?tree|\bskew\b|htree|h-tree|insertion ?delay|clock ?latency|时钟延迟|时钟偏斜|时钟缓冲|时钟收敛|useful ?skew|时钟平衡|\bbalance\b|做 ?tree|挪 ?tree"),
    ("upf", r"\bupf\b|低功耗|power ?domain|电压域|电源域|多电压|shut ?off|isolation|隔离单元|level ?shif|retention|状态保持|\bdvfs\b|always ?on"),
    ("sta", r"时序|timing|\bsetup\b|\bhold\b|\bsta\b|\bslack\b|关键路径|critical ?path|时序违例|频率|\bocv\b|aocv|pocv|derate|多周期|multicycle|false ?path|transition|\bslew\b|驱动能力|repeater|buffer ?插入|插 ?buffer|\bcdc\b|时钟频率|reg2reg"),
    ("verify", r"\bdrc\b|\blvs\b|\berc\b|antenna|天线|物理验证|calibre|签核|sign ?off|短路|开路|starr?c"),
    ("power", r"功耗|\bpower\b|ir ?drop|电压降|电迁|electromigrat|\bem\b|redhawk|leakage|漏电|动态功耗|静态功耗|\bpdn\b|power ?plan|供电|\bstripe\b|\bring\b|\brail\b|special ?net|specialnet|电源网络|电源开关|switch|\bpa\b|ppnn|开关模块|开关单元"),
    ("route", r"布线|route|绕线|\bvia\b|通孔|金属层|\bmetal\b|走线|antenna|天线|top ?metal|\bsi\b|串扰"),
    ("place", r"布局|place|placement|合法化|legaliz|拥塞|congestion|密度|摆放|标准单元|std ?cell|utilization|利用率|place ?opt|\bdensity\b|挪.{0,2}cell|overflow|\blvt\b|\bhvt\b|\bsvt\b|\bvt\b"),
    ("floorplan", r"floorplan|布局规划|io ?规划|macro|宏单元|halo|keepout|blockage|region|fence|guide|\brow\b|\bsite\b|track|轨道|摆 ?pin|pin ?摆|io ?pin|\bpad\b|\bdie\b|core ?area|面积|utilization|利用率|间距|channel|通道|\bblock\b|尺寸|memory ?的 ?位置|mem ?的 ?位置|io ?port"),
    ("script", r"\btcl\b|脚本|script|python|\bsed\b|\bawk\b|\bgrep\b|正则|shell|perl|linux|命令"),
    ("career", r"面试|介绍|团队|薪资|offer|跳槽|离职|入职|应届|实习|加班|职业|主管|经理|领导|英语|学历|背景|优势|(?<!优)缺点|流片|tape ?out|车规|复用|交付|评价|建议|成长|公司|简历|几年|工作 ?年|多少 ?人|上海|北京|深圳|成都|武汉|西安|苏州|南京|杭州|外包|\bbase\b|你负责|负责的|你学的是|为什么做|转行|跨行|新闻学|软件测试|做测试"),
    ("flow", r"流程|顺序|步骤|先后|经验|方法论|checklist|怎么学|新人|学习方法|学习 ?路线|\bdft\b|\bscan\b"),
)
# 问句形态规则：题干没命中任何技术关键词时，先识别「项目经历/多久/工具类」
# 这类行为与工具问题——它们的答案常大段讲技术细节，直接扫答案会误导打标。
IV_META_RULES = (
    ("script", r"哪些 ?eda|eda ?工具|什么工具|用什么工具|用的什么工具|哪些工具|\bdmsa\b|\bstarr?c\b|什么软件|什么语言|吃什么文件|吐什么文件|需要哪些 ?文件"),
    ("career", r"项目经历|项目周期|多长时间|多久|几个项目|做过几个|更熟悉|问我的吗|你还做了什么|你还做过|说说你|讲一下你|你的项目|印象深|难点|学的什么|什么专业|培训|了解吗|契机|转换做|先做的还是后做的"),
)
IV_META_RE = [(tid, re.compile(pat, re.I)) for tid, pat in IV_META_RULES]
IV_TOPIC_RE = [(tid, re.compile(pat, re.I)) for tid, pat in IV_TOPIC_RULES]


def iv_topics(q, a="", extra="", manual=""):
    """决定一道面试题的技术环节标签（可多选，返回按权威顺序排列的 id 列表）。
    优先级：第 4 列手工指定 > 题干关键词 > 问句形态（项目经历/工具类等行为题）
    > 答案/追问关键词兜底（最多取 2 个）> 流程经验。"""
    if manual.strip():
        tags = [t.strip().lower() for t in re.split(r"[,，、;；/]+", manual) if t.strip()]
        bad = [t for t in tags if t not in IV_TOPIC_ORDER]
        if bad:
            raise ValueError("面试题手工标签无效: %s（可选: %s）"
                             % (",".join(bad), ",".join(IV_TOPIC_ORDER)))
        return sorted(set(tags), key=IV_TOPIC_ORDER.get)
    ql = q or ""
    hits = [tid for tid, rx in IV_TOPIC_RE if rx.search(ql)]
    if hits:
        return sorted(set(hits), key=IV_TOPIC_ORDER.get)
    meta = [tid for tid, rx in IV_META_RE if rx.search(ql)]
    if meta:
        return sorted(set(meta), key=IV_TOPIC_ORDER.get)
    al = (a or "") + " " + (extra or "")
    hits = [tid for tid, rx in IV_TOPIC_RE if rx.search(al)]
    return sorted(set(hits[:2] if hits else ["flow"]), key=IV_TOPIC_ORDER.get)


INTERVIEW_STAGES = (
    [8],                              # R1 项目概况
    [5, 5],                           # R1 Special Net 与 Signoff
    [9, 8, 8, 3, 3, 3, 8, 8],         # R2 背景与项目真实性（题1~8）
    [5, 3, 3, 1],                     # R2 接口与交付（题9~12）
    [3, 6, 6, 3, 3, 6],               # R2 时序与实现细节（题13~18）
    [9, 9, 8, 3, 8],                  # R3 背景与项目（题1~5）
    [7, 7, 7],                        # R3 电源关断与 Switch（题6~8）
    [6, 6, 6],                        # R3 时钟树进阶（题9~11）
    [6, 6, 6, 6],                     # R3 时序收敛与 STA（题12~15）
    [7, 7],                           # R3 UPF 与低功耗验证（题16~17）
    [8, 9, 8, 6, 8, 3, 3],            # R4 职责与频率（题1~7）
    [3, 3, 8, 3, 3, 3, 3],            # R5 H-tree 归属与实现（题1~7）
    [3, 3, 7, 8, 8, 3, 3],            # R5 多电压域与 7nm（题8~14）
    [7, 3, 3, 3, 7, 5],               # R5 低功耗检查与 7nm 专项（题15~20）
    [3, 3, 3, 2],                     # R6 流程依据与判据（题1~4）
    [9, 8, 6, 6, 6],                  # R7 自我介绍与项目（题1~5）
    [6, 6, 6, 6],                     # R7 Useful Skew（题6~9）
    [7, 7, 7, 7, 7, 7],               # R7 低功耗与 IR drop（题10~15）
    [3, 8, 3, 6, 6],                  # R7 布线约束与关键路径（题16~20）
    [1, 1, 1, 3],                     # R8 Tcl 脚本与 Pin（题1~4）
    [8, 8, 3, 6, 3],                  # R9 三星 4nm 项目深挖（题1~5）
    [9, 9, 4, 4, 4, 4, 1, 3, 5],      # R10 ICC2 与脚本初筛（题1~9）
    [9, 6, 7, 7, 7, 3, 3, 3, 6, 3, 7, 7, 6, 5, 9],   # R11 技术一面（题1~15）
    [8, 8, 6, 6, 3, 3, 3, 5, 3, 6, 6, 6, 7, 7, 3, 8, 6, 6],  # R12 7nm 项目面（题1~18）
    [9, 9, 9, 9, 9, 9, 9, 9, 8, 6, 2, 8, 3, 2, 6, 6, 9, 9, 9, 9],  # R13 背景与薪资面（题1~20）
    [9, 9, 8, 8, 8, 3, 3, 3, 3, 3, 8, 5, 7, 7, 7, 3, 5, 6, 6, 3, 7, 7, 7, 7, 7, 3, 7, 5, 5, 8, 3, 8, 8, 3, 5, 3, 3, 3, 3, 5],  # R14 技术深挖（题1~40）
    [3, 3, 3, 3, 8, 6, 3, 3, 3, 3, 3, 3, 3, 6, 6, 7, 5, 8],  # 立芯专场（题1~18）
)

INTERVIEW_BODY = """
<div class="ivp-bar">
  <div id="ivp-pills" class="ivp-pills"></div>
  <div id="ivp-tpills" class="ivp-pills ivp-tpills"></div>
  <div class="ivp-search">
    <input id="ivp-q" type="search" placeholder="搜问题或答案关键词，例如 H-tree / hold / switch / 摆 pin">
    <span id="ivp-n" class="gn"></span>
  </div>
</div>
<div id="ivp-list" class="ivp-list"><div class="gn" style="padding:20px 0">题库加载中…</div></div>
<script src="/assets/interview.js" defer></script>
"""


def iv_question(q):
    """题干规范化：不是问句结尾的统一补「？」；英文问号结尾统一为中文问号。"""
    q = (q or "").strip()
    if not q:
        return q
    if q[-1] == "?":
        return q[:-1] + "？"
    if q[-1] in "？。！：；、）)\"”":
        return q
    return q + "？"


def iv_paras_html(t):
    """口语化答案排版：按句号切句、每累计约两三句（≥80 字）断成自然段，
    再用 inline() 渲染 **粗体**、`代码` 等行内格式。
    粗体/代码标记跨越句号时该句不落段（标记数不平衡），最后并回去，
    保证每段内 md 标记闭合、渲染不串段。"""
    t = (t or "").strip()
    if not t:
        return ""
    sents = [s for s in re.split(r"(?<=[。！？])", t) if s.strip()]
    paras, buf = [], ""
    for s in sents:
        # 以 **粗体** 开头的句子是小标题（如「**具体操作流程**：…」），强制新起一段
        if buf and s.lstrip().startswith("**"):
            if buf.count("**") % 2 == 0 and buf.count("`") % 2 == 0:
                paras.append(buf)
                buf = ""
        buf += s
        if (len(buf) >= 80 and s.rstrip().endswith(("。", "！", "？"))
                and buf.count("**") % 2 == 0 and buf.count("`") % 2 == 0):
            paras.append(buf)
            buf = ""
    if buf.strip():
        if (buf.count("**") % 2 or buf.count("`") % 2) and paras:
            paras[-1] += buf      # 尾部带着未闭合标记，并回上一段
        else:
            paras.append(buf)
    return "".join("<p>%s</p>" % inline(p.strip()) for p in paras)


def read_interview():
    src = os.path.join(CONTENT, "_interview.md")
    text = open(src, encoding="utf-8").read()
    meta, _ = parse_front(text)
    blocks = [m for m in BLOCK_RE.finditer(text) if m.group(1) == "interview"]
    if len(blocks) != len(INTERVIEW_STAGES):
        raise ValueError(
            f"面试块数 {len(blocks)} 与阶段映射 {len(INTERVIEW_STAGES)} 组不符，"
            "请同步维护 INTERVIEW_STAGES")
    items = []
    for bi, (m, stages) in enumerate(zip(blocks, INTERVIEW_STAGES)):
        head = (m.group(2) or "").strip() or f"第 {bi+1} 组"
        rows = []
        for line in m.group(3).splitlines():
            line = line.strip()
            if not line or "|" not in line:
                continue
            hot = line.startswith("?")
            if hot:
                line = line[1:].strip()
            parts = split_row(line)
            rows.append({"hot": hot, "q": iv_question(parts[0]),
                         "a": parts[1] if len(parts) > 1 else "",
                         "extra": parts[2] if len(parts) > 2 else "",
                         "topics_manual": parts[3].strip() if len(parts) > 3 else ""})
        if len(rows) != len(stages):
            raise ValueError(
                f"面试块「{head}」共 {len(rows)} 题，阶段映射给了 {len(stages)} 项，"
                "请修正 INTERVIEW_STAGES")
        for st, row in zip(stages, rows):
            row["stage"] = st
            row["round"] = head
            row["id"] = "iv-%03d" % (len(items) + 1)
            # 技术环节标签：第 4 列手工指定优先，否则关键词自动打标
            row["topics"] = iv_topics(row["q"], row["a"], row["extra"],
                                      row.pop("topics_manual", ""))
            # 纯文本字段给 AI 按钮喂词用；html 字段给前端排版渲染用
            row["q_html"] = inline(row["q"])
            row["a_html"] = iv_paras_html(row["a"])
            row["extra_html"] = iv_paras_html(row["extra"])
            items.append(row)
    if len(items) != 218:
        raise ValueError(f"面试题总数 {len(items)} != 218")
    # 全局查重：题目文本规范化后必须唯一，防止同一题被重复收录
    seen = set()
    for it in items:
        key = re.sub(r"\s+", "", it["q"]).lower()
        if key in seen:
            raise ValueError(f"面试题重复收录：{it['q'][:40]}（round={it['round']}）")
        seen.add(key)
    return meta, items


def build_interview():
    meta, items = read_interview()
    counts = {}
    for it in items:
        counts[it["stage"]] = counts.get(it["stage"], 0) + 1
    stages = [{"id": sid, "name": STAGE_SHORT[sid], "color": STAGE_COLOR[sid],
               "count": counts[sid]} for sid, _, _, _ in STAGES if sid in counts]
    # 技术环节分类：计数与元信息一并写入 JSON，供前端渲染第二行筛选 pill
    tcounts = {}
    for it in items:
        for t in it["topics"]:
            tcounts[t] = tcounts.get(t, 0) + 1
    topics_meta = [{"id": tid, "name": IV_TOPIC_NAME[tid], "color": IV_TOPIC_COLOR[tid],
                    "count": tcounts.get(tid, 0)} for tid, _, _ in INTERVIEW_TOPICS]
    print("面试技术环节分布: " +
          " ".join("%s=%d" % (IV_TOPIC_NAME[tid], tcounts.get(tid, 0))
                   for tid, _, _ in INTERVIEW_TOPICS))
    os.makedirs(DATA, exist_ok=True)
    open(os.path.join(DATA, "interview.json"), "w", encoding="utf-8").write(
        json.dumps({"total": len(items), "stages": stages, "topics": topics_meta,
                    "items": items}, ensure_ascii=False, separators=(",", ":")))
    subpage("interview", meta.get("title", "面试实战题库"),
            "十四轮真实 PR 面试加立芯专场，共 218 道真题，按课程阶段与技术环节（布局、时钟树、时序、功耗等）双维度归类，每题配 AI 简单/工作双模式讲解。",
            INTERVIEW_BODY)


def build_static(slug, filename, dft_title, dft_lead):
    """content/ 下划线开头的静态页（不进课程目录）→ web/<slug>/index.html"""
    p = os.path.join(CONTENT, filename)
    if not os.path.exists(p):
        return False
    meta, body = parse_front(open(p, encoding="utf-8").read())
    subpage(slug, meta.get("title", dft_title), meta.get("summary", dft_lead),
            f'<article class="art">{md(body)}</article>')
    return True


def build_cheatsheet():
    build_static("cheatsheet", "_cheatsheet.md", "命令速查", "常用命令一页查，按工具分组。")


def build_flow_lab():
    """完整 flow 实战：一颗小芯片 netlist → GDS 的全程推演，含三个埋坑。"""
    build_static("flow-lab", "_flow-lab.md", "完整 Flow 实战",
                 "从网表到 GDS 走一遍完整流程：每步真实命令与报告，中途三个坑按报告定位修掉。")


# ---------------------------------------------------------------- B 站 toy 动画嵌入
# B 站 toy 页外壳（www.bilibili.com/toy/...）自带防嵌套脚本：
#   if(window.self!==window.top){window.top.location.replace(...)}
# 整页 iframe 会被顶开跳转，所以这里直接嵌内容源域名 bilibilitoy.com，
# 并用 sandbox 不给 allow-top-navigation——即使内页将来也加防嵌套，
# 也无法把访客标签页劫持到 B 站。
# 2026-12-08 按魏董要求：去掉页内标题/导语/说明条/「打开原页」按钮，
# 动画铺满首屏（56px 顶栏 + 100vh-56px 舞台 = 视口正好，外层不出滚动条），
# 观感与站内原生页一致。
ANIMATION_SRC = "https://www.bilibilitoy.com/toy/7A0zh16BXmNf9igJ/index.html"

ANIMATION_BODY = """
<style>
  /* /animation/ 专属：去标题导语与页边距，动画铺满首屏
     （56px 顶栏 + 100vh-56px 舞台 = 视口正好，外层零滚动条）。
     必须解掉 .sub 的 1000px 限宽居中，否则宽屏左右会有留白。
     内页是跨域文档，它自己的滚动条外层样式管不到——把 iframe 加宽 17px、
     舞台 overflow:hidden 裁掉右缘，内页滚动条（约 17px）正好被裁出视野，
     鼠标滚轮/触摸滚动不受影响，观感与站内原生页一致。 */
  .sub-h{display:none}
  main.sub{max-width:none;margin:0;padding:0}
  /* 外层页面本页禁止滚动：滚轮只作用于动画内部，杜绝滚动链把整个网页带走 */
  html,body{overflow:hidden;overscroll-behavior:none}
  .anim-stage{height:calc(100vh - 56px);overflow:hidden}
  .anim-stage iframe{display:block;width:calc(100%% + 17px);height:100%%;border:0;background:#0b0f14}
</style>
<div class="anim-stage">
  <iframe src="%s" title="数字后端流程动画" loading="lazy" allowfullscreen
    sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-downloads allow-pointer-lock"
    allow="fullscreen; pointer-lock; gyroscope; accelerometer; magnetometer"
    referrerpolicy="no-referrer"></iframe>
</div>
""" % ANIMATION_SRC


def build_animation():
    subpage("animation", "流程动画", "数字后端流程动画（B 站 H5），看一遍整个 PR 流程怎么跑。",
            ANIMATION_BODY)


# ---------------------------------------------------------------- 3D 教学
# /3d/ 是课程列表（每个课程一个标题）；每个 3D 课程是「站内外壳 + 全屏 iframe」，
# 内容文件直接放 web/3d/<课程>/app.html（构建不生成、随 web 一起部署）。
# 首个课程：Placement（源：demo/deliverables/ic-placement-3d/index.html，单文件自包含）。
# 九门课：key、卡片标题、卡片副标题、一句话、流程条上的交付物
TEACHING3D_COURSES = [
    ("synthesis", "Synthesis", "逻辑综合",
     "RTL 怎么变成门级网表：展开、映射、约束与 PPA 权衡一屏看懂。", "netlist + SDC + QoR"),
    ("floorplan", "Floorplan", "布图规划",
     "die / core 尺寸与 core/pad 双约束、macro 摆放与飞线分析一屏看懂。", "DEF · 框定 die/core"),
    ("powerplan", "Power Plan", "电源规划",
     "电流预算 → ring / stripe / rail 三级供电网，IR drop 与 EM 一屏看懂。", "DEF + PG 网格"),
    ("placement", "Placement", "布局阶段",
     "标准单元怎么落进 Core，密度、拥塞、合法化一屏看懂。", "placed DEF"),
    ("dft", "DFT", "可测性设计",
     "scan chain / shift-capture / ATPG 覆盖率 / MBIST 一屏看懂。", "scan 网表 + 测试协议"),
    ("cts", "CTS", "时钟树综合",
     "skew / latency / useful skew / clock gating 一屏看懂。", "clock tree + skew 报告"),
    ("routing", "Routing", "布线",
     "三阶段、track 容量、拥塞、via、串扰与天线一屏看懂。", "routed DEF + SPEF"),
    ("sta", "STA", "静态时序分析",
     "setup / hold / slack / OCV / corner 一屏看懂。", "timing report"),
    ("power", "Power 分析", "功耗分析",
     "动态/漏电、功耗密度、峰值与 DVFS 一屏看懂。", "power report"),
    ("signoff", "Signoff", "签核与流片",
     "DRC / LVS / antenna / fill / ECO / GDS 一屏看懂。", "clean GDS → tapeout"),
]


def _3d_stats(key):
    """场景数与讲义节数从 app.html 里数出来，顺手校验导语写得对不对。

    这两个数以前是手写进导语和卡片的：加一节一章就漏改一处，曾出现
    「导语写 8 个场景、实际 10 个」这种自相矛盾。现在源码是唯一可信源，
    数出来对不上导语就直接构建失败，逼着改。
    """
    path = os.path.join(WEB, "3d", key, "app.html")
    if not os.path.exists(path):
        raise SystemExit("[3D] 找不到课件源文件: %s" % path)
    with open(path, encoding="utf-8") as f:
        src = f.read()

    m = re.search(r"const SCENES\s*=\s*\{", src)
    if not m:
        raise SystemExit("[3D] %s 里没有 const SCENES" % key)
    start = m.end() - 1
    depth, end = 0, None
    for j in range(start, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                end = j
                break
    if end is None:
        raise SystemExit("[3D] %s 的 SCENES 大括号没闭合" % key)

    scenes = re.findall(r"\n\s{2}([A-Za-z_$][\w$]*)\s*:\s*\{", src[start:end])
    lessons = len(re.findall(r'<section[^>]*id="s-', src))
    if not scenes:
        raise SystemExit("[3D] %s 一个场景都没数到，是不是 SCENES 写法变了？" % key)
    if not lessons:
        raise SystemExit("[3D] %s 一个讲义节都没数到，是不是 section 写法变了？" % key)

    hero = re.search(r"本页用\s*(\d+)\s*个\s*3D\s*场景", src)
    if not hero:
        raise SystemExit("[3D] %s 导语里缺「本页用 N 个 3D 场景」" % key)
    if int(hero.group(1)) != len(scenes):
        raise SystemExit(
            "[3D] %s 导语写「%s 个 3D 场景」，实际 %d 个 —— 两边必须一致"
            % (key, hero.group(1), len(scenes)))
    return len(scenes), lessons


TEACHING3D_LIST = """<style>
  .t3d-lead{font-size:13px;color:var(--muted);margin:0 0 14px}
  .t3d-lead b{color:var(--ink)}
  .t3d-flow{border:1px solid var(--line);border-radius:14px;background:#fbfdff;
    padding:15px 17px 13px;margin:0 0 20px}
  .t3d-flow-h{font-size:11.5px;font-weight:700;color:var(--muted);letter-spacing:.04em;
    margin-bottom:11px;text-transform:none}
  .t3d-flow-line{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));
    gap:0 18px;list-style:none;margin:0;padding:0}
  .t3d-flow-line + .t3d-flow-line{margin-top:12px}
  .t3d-flow-line--cont{grid-template-columns:repeat(5,minmax(0,1fr))}
  .t3d-flow-line li{position:relative;background:#fff;border:1px solid var(--line);
    border-radius:10px;padding:8px 10px 9px;min-width:0}
  .t3d-flow-line li::after{content:"→";position:absolute;right:-14px;top:calc(50% - 9px);
    color:var(--dim);font-size:12px;line-height:1}
  .t3d-flow-line li:last-child::after{content:none}
  .t3d-flow-line--cont li:first-child::before{content:"↳";position:absolute;left:-15px;
    top:calc(50% - 9px);color:var(--dim);font-size:12px;line-height:1}
  .t3d-flow-line li i{font-style:normal;display:block;font-size:9.5px;font-weight:700;
    color:var(--dim);letter-spacing:.1em;margin-bottom:2px}
  .t3d-flow-line li b{display:block;font-size:12.5px;color:var(--ink);line-height:1.3;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .t3d-flow-line li span{display:block;font-size:10.5px;color:var(--muted);
    line-height:1.45;margin-top:3px}
  .t3d-flow-line li.t3d-flow-alt{border-style:dashed;background:#fffdf6}
  .t3d-flow-note{margin:9px 0 0;font-size:12px;color:var(--muted);line-height:1.7}
  .t3d-flow-note b{color:#3d4d5f}
  .t3d-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
  .t3d-card{gap:6px}
  .t3d-card b{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
  .t3d-card b i{font-style:normal;font-size:11px;font-weight:600;color:var(--dim);white-space:nowrap}
  .t3d-card b i.has-wrong{color:#a83734}
  /* 实战卡：与九门课区分开，用描边而不是实心，暗示「不是一门课，是一次演练」 */
  .t3d-card-lab{border:1px dashed #b9cbdb;background:#fbfdff}
  .t3d-card-lab b{color:#17558c}
  .t3d-card em{font-style:normal;font-size:12.5px;font-weight:600;color:var(--brand);margin-top:4px}
  /* 手机上九格横排会压到每格 56px、字全挤成一列，改成两列并把箭头去掉 */
  @media (max-width:560px){
    .t3d-flow-line,.t3d-flow-line--cont{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .t3d-flow-line li::after,.t3d-flow-line--cont li:first-child::before{content:none}
    .t3d-flow-line li b{white-space:normal}
  }
</style>
<p class="t3d-lead">__NCOURSE__ 门课连成一条完整的后端流水线，共 <b>__TOTAL__</b>。建议按顺序学：每一门讲的东西，都是下一门的前置。</p>
<div class="t3d-flow">
  <div class="t3d-flow-h">这条流水线上，上一门的产出就是下一门的输入</div>
  <ol class="t3d-flow-line">
__FLOW1__
  </ol>
  <ol class="t3d-flow-line t3d-flow-line--cont">
__FLOW2__
  </ol>
  <p class="t3d-flow-note"><b>DFT 为什么夹在中间？</b>它不是流水线上独立的一站——scan chain 在 place 之前就插进网表，之后 CTS 要给 test clock 单独走树、Routing 要给 scan 链让出通道、STA 要同时覆盖 shift 与 capture 两种模式。放在 Placement 之后讲，是为了说明「测试需求会改动后面每一步」。</p>
</div>
<div class="t3d-grid">
__CARDS__
  <a class="qcard t3d-card t3d-card-lab" href="/flow-lab/">
    <b>完整 Flow 实战<i>netlist → GDS</i></b>
    <span>一颗 42 万实例的小芯片走完整流程：每步真实命令与报告，中途埋三个坑，按报告定位修掉</span>
    <em>进入实战 →</em>
  </a>
</div>
<script>
/* 每张卡片报一下「还有几道错题没清」。未登录时接口 401，这里静默跳过，
   不影响列表页本身。数字来自 /api/quiz-wrong，不在这里另存一份。 */
(function () {
  if (!window.fetch) return;
  fetch('/api/quiz-wrong', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.items || !d.items.length) return;
      var by = {};
      d.items.forEach(function (it) { by[it.course] = (by[it.course] || 0) + 1; });
      Array.prototype.forEach.call(document.querySelectorAll('.t3d-card'), function (a) {
        var m = (a.getAttribute('href') || '').match(/\/3d\/([a-z]+)\//);
        var c = m && m[1];
        if (!c || !by[c]) return;
        var meta = a.querySelector('b i');
        if (!meta) return;
        meta.textContent += ' · ' + by[c] + ' 错题待清';
        meta.className = 'has-wrong';
      });
    })
    .catch(function () {});
})();
</script>
"""


def teaching3d_list():
    """生成 /3d/ 列表页：场景数与讲义节数全部现场统计，不手写。"""
    cards, flow, total_s, total_l = [], [], 0, 0
    for key, name, sub, desc, deliver in TEACHING3D_COURSES:
        ns, nl = _3d_stats(key)
        total_s += ns
        total_l += nl
        cards.append(
            '  <a class="qcard t3d-card" href="/3d/%s/">\n'
            '    <b>%s<i>%d 场景 · %d 节</i></b>\n'
            '    <span>%s · 3D 互动教学：%s</span>\n'
            '    <em>进入学习 →</em>\n'
            '  </a>' % (key, name, ns, nl, sub, desc))
        flow.append(
            '    <li%s><i>%02d</i><b>%s</b><span>%s</span></li>'
            % (' class="t3d-flow-alt"' if key == "dft" else "",
               len(flow) + 1, name, deliver))
    # 十站一行放不下（1280 屏只有约 800px），拆成 5 + 5 两行，避免被横向滚动裁掉最后一站
    cut = 5
    print("    3D 课程: %d 门 · %d 场景 · %d 节讲义" % (len(cards), total_s, total_l))
    return (TEACHING3D_LIST
            .replace("__NCOURSE__", "%d" % len(cards))
            .replace("__TOTAL__", "%d 个 3D 场景 · %d 节讲义" % (total_s, total_l))
            .replace("__FLOW1__", "\n".join(flow[:cut]))
            .replace("__FLOW2__", "\n".join(flow[cut:]))
            .replace("__CARDS__", "\n".join(cards)))


TEACHING3D_SHELL = """
<style>
  /* 3D 课程页：与 /animation/ 同款铺满——去标题导语、解除 .sub 容器
     1000px 限宽居中（否则左右留白）、锁外层滚动，整屏就是教学界面 */
  .sub-h{display:none}
  main.sub{max-width:none;margin:0;padding:0}
  html,body{overflow:hidden;overscroll-behavior:none}
  .t3d-stage{height:calc(100vh - 56px);overflow:hidden;background:#fbfcfd}
  .t3d-stage iframe{display:block;width:100%;height:100%;border:0}
</style>
<div class="t3d-stage">
  <iframe id="t3d-frame" src="__SRC__" title="__TITLE__" loading="lazy"
    allowfullscreen allow="fullscreen; gyroscope; accelerometer"></iframe>
</div>
<script>
/* 学习计时靠「真实操作」判活，10 分钟无操作就判挂机并把这段时长退回。
   3D 课件是独立的同一源文档，在里面的滚轮/拖拽/R 键都不会冒泡到本站页面，
   若不转发，学生连续看 10 分钟 3D 会被当成挂机、时长白记。 */
(function () {
  var f = document.getElementById('t3d-frame');
  if (!f) return;
  var last = 0;
  function relay() {
    var now = Date.now();
    if (now - last < 1500) return;      // 3D 里 pointermove 极密，1.5 秒记一次够了
    last = now;
    window.dispatchEvent(new Event('icl:activity'));
  }
  function bind() {
    var d = null;
    try { d = f.contentDocument; } catch (e) { return; }   // 跨域则放弃，不影响计时
    if (!d) return;
    ['scroll', 'keydown', 'pointerdown', 'pointermove', 'touchstart', 'wheel']
      .forEach(function (t) {
        d.addEventListener(t, relay, { passive: true, capture: true });
      });
    relay();   // 刚进来先记一次，别让上一页的计时窗口空等到超时
  }
  f.addEventListener('load', bind);
  if (f.contentDocument && f.contentDocument.readyState !== 'loading') bind();
})();
</script>
"""


def teaching3d_shell(src, title):
    """每个 3D 课件共用同一套外壳，只换 iframe 地址与标题。"""
    return TEACHING3D_SHELL.replace("__SRC__", src).replace("__TITLE__", title)


def build_teaching3d():
    subpage("3d", "3D教学", "每个课程用 3D 方式讲一个后端环节，点进去就能上手看。",
            teaching3d_list())
    subpage("3d/synthesis", "Synthesis", "逻辑综合 3D 互动教学：RTL → 通用门 → 库单元，约束与 PPA 权衡。",
            teaching3d_shell("/3d/synthesis/app.html", "Synthesis 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/floorplan", "Floorplan", "布图规划 3D 互动教学：die / core / IO / macro 怎么定。",
            teaching3d_shell("/3d/floorplan/app.html", "Floorplan 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/powerplan", "Power Plan", "电源规划 3D 互动教学：从 bump 到 rail 的完整供电网。",
            teaching3d_shell("/3d/powerplan/app.html", "Power Plan 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/placement", "Placement", "布局阶段 3D 互动教学：标准单元怎么落进 Core。",
            teaching3d_shell("/3d/placement/app.html", "Placement 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/dft", "DFT", "可测性设计 3D 互动教学：scan chain、shift/capture、ATPG 覆盖率、MBIST 与 JTAG。",
            teaching3d_shell("/3d/dft/app.html", "DFT 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/cts", "CTS", "时钟树综合 3D 互动教学：skew、latency、useful skew 与 clock gating。",
            teaching3d_shell("/3d/cts/app.html", "CTS 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/routing", "Routing", "布线 3D 互动教学：三阶段、track 容量、拥塞、via 与串扰。",
            teaching3d_shell("/3d/routing/app.html", "Routing 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/sta", "STA", "静态时序分析 3D 互动教学：setup、hold、slack、OCV 与 corner。",
            teaching3d_shell("/3d/sta/app.html", "STA 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/power", "Power 分析", "功耗分析 3D 互动教学：动态与漏电、功耗密度、峰值与 DVFS。",
            teaching3d_shell("/3d/power/app.html", "Power 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))
    subpage("3d/signoff", "Signoff", "签核与流片 3D 互动教学：DRC、LVS、antenna、metal fill、ECO 与 GDS。",
            teaching3d_shell("/3d/signoff/app.html", "Signoff 3D 互动教学"),
            active="/3d/", back=("/3d/", "← 3D教学"))


def build_abbr():
    build_static("abbr", "_abbr.md", "缩写解码表", "PR 里的英文缩写，按场景分组一页查。")


def prune_lesson_dirs(keep_ids):
    """删掉不再对应任何 content/*.md 的课程目录。

    构建是「只写不删」的：删掉一门课的 md 之后，旧生成的
    web/lesson/<id>/ 会留下来变成孤儿页面 —— 网站仍在服务它、
    搜索索引里也还能搜到，删课等于没删。这里在构建前清一遍。
    """
    if not os.path.isdir(LESSONS):
        return []
    removed = []
    for name in os.listdir(LESSONS):
        p = os.path.join(LESSONS, name)
        if not os.path.isdir(p) or name in keep_ids:
            continue
        shutil.rmtree(p, ignore_errors=True)
        removed.append(name)
    return removed


def build_stage3_download():
    source = Path(ROOT) / "training" / "stage3"
    target = Path(WEB) / "downloads" / "stage3-innovus-lab.zip"
    target.parent.mkdir(parents=True, exist_ok=True)
    files = (
        "lesson.py", "cases/lessons.txt", "cases/extensions.csv", "steps/init.tcl", "steps/floorplan.tcl",
        "README.md", "powerplan-reference.md", "flow.tcl", "project.example.tcl", "review.py", "inputs/top.sdc",
        "rtl/stage3_block.v", "steps/README.md", "cases/handoff-sample.csv",
        "cases/floorplan-review-template.md", "cases/project-review-cases.csv",
        "cases/handoff-template.csv", "cases/post_cts_before.csv",
        "cases/post_cts_candidate.csv", "cases/post_cts_repaired.csv", "cases/diagnostics.csv",
        "route-review.tcl", "cases/route-eco-review-template.md",
        "cases/route_eco_base.csv", "cases/route_eco_trial.csv", "cases/route_eco_retry.csv",
    ) + tuple(f"leon/{path.name}" for path in sorted(LEON_NOTES.glob("*.tcl.txt")))
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
        for name in files:
            text = (source / name).read_text(encoding="utf-8")
            archive.writestr(ZipInfo(name), text.encode("utf-8"), compress_type=ZIP_DEFLATED)


def main():
    for d in (LESSONS, DATA):
        os.makedirs(d, exist_ok=True)
    lessons = load_all()
    dropped = prune_lesson_dirs({L["id"] for L in lessons})
    if dropped:
        print("prune: 清理 %d 个没有源文件的课程目录" % len(dropped))
    by_id = {L["id"]: L for L in lessons}
    plan = study_plan(lessons)
    _CTX["by_id"], _CTX["plan"] = by_id, plan
    _CTX["stage3_cases"] = stage3_course.read_cases()
    _CTX["interviews"] = read_interview()[1]
    gloss, index = build_data(lessons)
    gloss.extend(load_doc_glossary(gloss))
    code_comment_overrides = json.loads((Path(CONTENT) / "_code-comment-overrides.json").read_text(encoding="utf-8"))
    for L in lessons:
        build_lesson(L, plan, by_id, code_comment_overrides)
    build_home(lessons, len(gloss), plan)
    build_subpages(lessons, len(gloss))
    build_stage3_download()

    cat = {
        "version": datetime.now().strftime("%Y.%m.%d"),
        # 构建指纹：前端用它和 /api/health 比对，判断手里的页面是不是旧缓存
        "build": asset_ver(),
        "title": "IC 后端学院",
        "subtitle": "IC Backend Academy",
        "stages": [{"no": s[0], "name": s[1], "desc": s[2], "color": s[3]} for s in STAGES],
        "lessons": [{
            "id": L["id"], "no": str(L.get("no", "")), "stage": int(L.get("stage", 0)),
            "title": L.get("title", ""), "en": L.get("en", ""), "desc": L.get("summary", ""),
            "tags": L.get("tags", []), "status": "live", "minutes": int(L.get("minutes", 40)),
            "hours": str(L.get("hours", "")),
            "chapters": [{"id": c["id"], "title": c["title"]} for c in L["chapters"]],
            "est_min": sum(int(c.get("est", 1)) for c in L["chapters"]),
        } for L in lessons],
        "counts": {"lessons": len(lessons), "chapters": sum(len(L["chapters"]) for L in lessons),
                   "terms": len(gloss)},
        # 自动学习路线（课表顺序）+ 每课上下课。前端「继续学习」「上一课/下一课」
        # 和服务端 /api/next 都读这两项，避免首页、课页各处各走一套顺序。
        "route": plan["route"],
        "neighbors": plan["neighbors"],
        "modules": plan["modules"],
    }
    dump = lambda name, obj: open(os.path.join(DATA, name), "w", encoding="utf-8").write(
        json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    dump("catalog.json", cat)
    dump("glossary.json", gloss)
    dump("search.json", index)

    print(f"build ok: {len(lessons)} lessons / {cat['counts']['chapters']} chapters / {len(gloss)} terms")
    for L in lessons:
        print(f"  {str(L.get('no','')):<5} {L['id']:<26} {len(L['chapters'])} ch")
    return 0


if __name__ == "__main__":
    sys.exit(main())
