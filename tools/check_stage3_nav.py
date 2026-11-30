#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""阶段三结构与导航校验（对应「一课一章」结构）。

当前阶段三 = 用户提供的 4 份 Word 课件 = 6 个课时 = 6 门课，
每门课只有一个章（`##`），文档内的大节降为 `###`/`####`。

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