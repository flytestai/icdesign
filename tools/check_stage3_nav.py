#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""阶段三结构与导航校验（对应「一课一章」结构）。

阶段三共 41 课，每课保留独立课程与章节锚点。

核对：
  1. 课时数与主线课程数一致，编号连续、标题不重复；
  2. 每个课时都指向真实存在的课程与章锚点；
  3. 每门课确实只有一个章（「一课一章」）；
  4. 首页 / 导读页的课时表与目录数据一致；
  5. 页面里引用的配图文件全部存在（图片必须能正常显示）。

用法： python tools/check_stage3_nav.py
"""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build  # noqa: E402

fail = []


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def lesson_html(lid):
    return read(os.path.join(WEB, "lesson", lid, "index.html"))


def main():
    cat = json.loads(read(os.path.join(WEB, "data", "catalog.json")))
    by_id = {L["id"]: L for L in cat["lessons"]}
    modules = cat["modules"]
    periods = [p for m in modules for p in m["periods"]]

    # ---- 1. 课时与课程一一对应 ----
    expected_modules = [
        ("Innovus 的使用", 2), ("Floorplan", 10), ("PowerPlan", 2),
        ("Placement / Setup 与 Hold", 4), ("CTS", 14), ("OptCTS", 2),
        ("Route", 4), ("OptRoute", 1), ("ChipFinish", 2),
    ]
    actual_modules = [(m["name"], len(m["periods"])) for m in modules]
    if actual_modules != expected_modules or any(m["hours"] != len(m["periods"]) for m in modules):
        fail.append(f"课表模块与课时不符：{actual_modules}")
    for number, title_prefix in [(n, "Floorplan") for n in range(9, 13)] + [
        (13, "PowerPlan"), (14, "PowerPlan"),
    ]:
        period = next((p for p in periods if p["no"] == number), None)
        if not period or not period["title"].split("｜", 1)[-1].startswith(title_prefix):
            fail.append(f"第 {number:02d} 课时标题应属于 {title_prefix}")
    want = sum(len(ids) for _, _, ids in build.INNOVUS_MAINLINE)
    if len(periods) != want:
        fail.append("课时数 %d 与主线课程数 %d 不一致" % (len(periods), want))
    if [p["no"] for p in periods] != list(range(1, len(periods) + 1)):
        fail.append("课时编号不连续：%s" % [p["no"] for p in periods])
    titles = [p["title"] for p in periods]
    if len(set(titles)) != len(titles):
        dup = [t for t in titles if titles.count(t) > 1]
        fail.append("课时标题重复：%s" % sorted(set(dup)))

    # ---- 2. 课时指向真实课程与章锚点 ----
    for p in periods:
        lid, ch = p.get("lesson"), p.get("chapter")
        if not lid:
            fail.append("第 %02d 课时没有对应课程" % p["no"])
            continue
        if lid not in by_id:
            fail.append("第 %02d 课时指向不存在的课程 %s" % (p["no"], lid))
            continue
        if by_id[lid]["hours"] != "1":
            fail.append(f"第 {p['no']:02d} 课时不是单课时")
        ids = {c["id"] for c in by_id[lid]["chapters"]}
        if ch not in ids:
            fail.append("第 %02d 课时的章 %s 不在 %s 里" % (p["no"], ch, lid))
        elif 'id="%s"' % ch not in lesson_html(lid):
            fail.append("第 %02d 课时的锚点 %s 在页面里不存在" % (p["no"], ch))

    # ---- 3. 一课一章 ----
    for lid in {p["lesson"] for p in periods if p.get("lesson")}:
        n = len(by_id[lid]["chapters"])
        if n != 1:
            fail.append("%s 有 %d 个章，应为 1（一课一章）" % (lid, n))

    # ---- 4. 首页课时表与目录数据一致 ----
    for label, path in (("首页", os.path.join(WEB, "index.html")),
                        ("导读", os.path.join(WEB, "lesson", build.INNOVUS_GUIDE, "index.html"))):
        try:
            html = read(path)
        except OSError:
            fail.append("%s 页面读不到" % label)
            continue
        for p in periods:
            if p["lesson"]:
                u = "/lesson/%s/#%s" % (p["lesson"], p["chapter"])
                if u not in html:
                    fail.append("%s 缺少第 %02d 课时的链接 %s" % (label, p["no"], u))

    # ---- 5. 配图文件必须存在（图片要能正常显示）----
    miss, total = [], 0
    for p in periods:
        lid = p.get("lesson")
        if not lid:
            continue
        for src in re.findall(r'<img[^>]+src="([^"]+)"', lesson_html(lid)):
            total += 1
            rel = src.lstrip("/").split("?")[0]
            if not os.path.isfile(os.path.join(WEB, rel)):
                miss.append((lid, src))
    if miss:
        for lid, src in miss:
            fail.append("配图缺失：%s -> %s" % (lid, src))

    # ---- 6. 导读、课间引用与项目入口必须能到达 ----
    root = Path(WEB)
    for lid in [build.INNOVUS_GUIDE, *(p["lesson"] for p in periods if p.get("lesson"))]:
        html = lesson_html(lid)
        for href in set(re.findall(r'href="(/(?:lesson|downloads)/[^"\s]+)"', html)):
            url = urlsplit(href)
            target = root / unquote(url.path.lstrip("/"))
            if url.path.endswith("/"):
                target /= "index.html"
            if not target.is_file() or (url.fragment and f'id="{unquote(url.fragment)}"' not in read(target)):
                fail.append(f"课程链接不可达：{lid} -> {href}")
        if lid != build.INNOVUS_GUIDE and not all(key in html for key in ("本课实训", "交付：", "#practice")):
            fail.append(f"课程缺少实训任务或交付要求：{lid}")
        if lid != build.INNOVUS_GUIDE and not re.search(r'href="/lesson/03-01-innovus-plan/#leon-[a-z]+"', html):
            fail.append(f"课程缺少 leon 项目脚本入口：{lid}")
        if lid != build.INNOVUS_GUIDE:
            sections = re.findall(r'class="s3-part" id="(\w+)"', html)
            if sections != ["concept", "practice", "quiz", "interview"]:
                fail.append(f"课内分区不完整：{lid}")
            for cls in ("scene", "goal", "lab", "check", "s3-test", "s3-jump", "ch-next"):
                if html.count(f'class="{cls}"') != 1:
                    fail.append(f"组件重复或缺失：{lid} / {cls}")
            practice = html.partition('id="practice"')[2].partition('id="quiz"')[0].split('选读 ·')[0]
            concept = html.partition('id="concept"')[2].partition('id="practice"')[0]
            for part, cue in ((concept, "先看例子"), (practice, "跟做提示")):
                index = re.findall(r'<details class="s3-index">(.*?)</details>', part, re.S)
                targets = re.findall(r'class="s3-topic" id="(topic-\d+)"', part)
                if len(index) != 1 or not targets or re.findall(r'href="#(topic-\d+)"', index[0]) != targets:
                    fail.append(f"小节目录与正文不符：{lid} / {cue}")
                if part.count(f"<strong>{cue}</strong>") != 1:
                    fail.append(f"缺少重点讲解：{lid} / {cue}")
            if "data-fig-steps" not in practice or html.count('class="s3-recall"') < 4:
                fail.append(f"缺少编号图或课后题：{lid}")
            if html.count('class="s3-talk"') != 2 or ':::quiz' in html:
                fail.append(f"题目未正确渲染：{lid}")
            quiz = html.partition('id="quiz"')[2].partition('id="interview"')[0]
            first, _, more = quiz.partition('<details class="s3-more">')
            ids = re.findall(r'data-qid="([^"]+)"', quiz)
            if first.count('data-qid=') != 6 or not more or len(ids) != len(set(ids)):
                fail.append(f"自测分层或题目标识错误：{lid}")
            for anchor in ("worked", "handoff", "diagnose", "full-lab"):
                if html.count(f'id="{anchor}"') != 1:
                    fail.append(f"学习指引锚点缺失或重复：{lid} / {anchor}")
            if 'data-period="32"' in html:
                hints = re.findall(r'<summary>[^<]*?第([一二三四五六七八])阶段：', practice)
                if hints != list("一二三四五六七八"):
                    fail.append("第 32 课考核前应有八个分步提示")
    guide_html = lesson_html(build.INNOVUS_GUIDE)
    if guide_html.count('<details class="leon-source">') != 10:
        fail.append("导读应提供 10 段 leon 脚本逐行注释")
    pack = root / "downloads" / "stage3-innovus-lab.zip"
    if pack.is_file():
        with ZipFile(pack) as project:
            required = {
                "lesson.py", "cases/lessons.txt", "cases/extensions.csv", "steps/init.tcl", "steps/floorplan.tcl",
                "README.md", "powerplan-reference.md", "flow.tcl", "review.py",
                "rtl/stage3_block.v", "inputs/top.sdc", "cases/floorplan-review-template.md",
                "cases/project-review-cases.csv",
            }
            leon_files = {name for name in project.namelist() if re.fullmatch(r"leon/0[0-9]-[a-z]+\.tcl\.txt", name)}
            if project.testzip() is not None or not required.issubset(project.namelist()) or len(leon_files) != 10:
                fail.append("阶段三实训包损坏或不完整")
    else:
        fail.append("缺少阶段三实训包")

    if fail:
        print("FAIL")
        for f in fail:
            print(" -", f)
        return 1
    print("OK: %d 个课时 / %d 门课 / %d 张配图全部正常"
          % (len(periods), len({p["lesson"] for p in periods if p.get("lesson")}), total))
    return 0


if __name__ == "__main__":
    sys.exit(main())
