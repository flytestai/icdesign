#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""阶段三导航一致性检查。

核对首页、导读和目录数据的 41 个课时，校验旧模块主课、选学、
章节锚点和自动学习路线。任何一项失败都返回非 0。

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


def check_period_rows(rows, periods, label):
    if [int(n) for n, _, _ in rows] != list(range(1, 42)):
        fail.append(f"{label}没有按 01–41 显示逐课时目录")
    for (number, start_tag, body), period in zip(rows, periods):
        if build.esc(period["title"]) not in body:
            fail.append(f"{label}第 {number} 课时的标题与目录数据不一致")
        hrefs = re.findall(r' href="([^"]+)"', start_tag + body)
        expected = build.innovus_period_url(period)
        if hrefs != ([expected] if expected else []):
            fail.append(f"{label}第 {number} 课时的链接与目录数据不一致")


def main():
    cat = json.loads(read(os.path.join(WEB, "data", "catalog.json")))
    by_id = {L["id"]: L for L in cat["lessons"]}
    route = cat["route"]
    home = read(os.path.join(WEB, "index.html"))
    modules = cat["modules"]
    periods = [p for module in modules for p in module["periods"]]
    want_modules = [(name, hours) for name, hours, _ in build.INNOVUS_MAINLINE]
    if [(m["name"], len(m["periods"])) for m in modules] != want_modules:
        fail.append("目录数据的模块课时数量或顺序与课表不一致")
    if [p["no"] for p in periods] != list(range(1, 42)):
        fail.append("目录数据缺少 01–41 的连续编号")
    if len({p["title"] for p in periods}) != 41:
        fail.append("目录数据需要 41 个各自独立的课时标题")
    if not periods or not periods[0]["updated"]:
        fail.append("第 01 课时需要标记为已更新")
    if [build.innovus_period_url(p) for p in periods[:2]] != [
        "/lesson/03-02-innovus-start/#period-1",
        "/lesson/03-02-innovus-start/#period-2",
    ]:
        fail.append("Innovus 的两个课时需要各有独立的章节链接")
    for period in periods:
        if not period["lesson"]:
            continue
        ch = period["chapter"]
        if ch not in {c["id"] for c in by_id[period["lesson"]]["chapters"]}:
            fail.append(f"第 {period['no']:02d} 课时链接到不存在的目录章节")
        if f'id="{ch}"' not in lesson_html(period["lesson"]):
            fail.append(f"第 {period['no']:02d} 课时链接到不存在的页面锚点")

    stage3 = re.search(r'<div class="stage" id="stage-3".*?</div>\s*</div>\s*</div>',
                       home, re.S)
    if not stage3:
        fail.append("首页找不到阶段三区块")
        # 仍继续跑后面的检查

    if stage3:
        block = stage3.group(0)
        home_rows = re.findall(r'<(a|div) class="lrow" data-period="(\d+)"([^>]*)>(.*?)</\1>',
                               block, re.S)
        check_period_rows([(n, attr, body) for _, n, attr, body in home_rows], periods, "首页")
        # 首页进度仍使用旧模块的无片段链接进行统计。
        bare_links = re.findall(r'<a class="lrow[^"]*" href="/lesson/([^/"]+)/"', block)
        want_bare_links = [build.INNOVUS_GUIDE] + [i for _, _, ids in build.INNOVUS_MAINLINE for i in ids]
        if bare_links != want_bare_links:
            fail.append("首页缺少供进度统计使用的阶段导读或模块原课件链接")
        for module in modules:
            for rid in module["refs"]:
                if f'/lesson/{rid}/' not in block:
                    fail.append(f"首页缺选学链接 {rid}（模块 {module['name']}）")

    # 2) 主课静态翻页
    for name, hours, ids in build.INNOVUS_MAINLINE:
        for lid in ids:
            html = lesson_html(lid)
            m = re.search(r'<div class="end-nav">(.*?)</div>', html, re.S)
            if not m:
                fail.append(f"{lid} 没有课末翻页")
                continue
            nav = m.group(1)
            nb = cat["neighbors"].get(lid) or {}
            want = [x for x in (nb.get("prev"), nb.get("next")) if x]
            got = re.findall(r'href="/lesson/([^/"]+)/"', nav)
            if got != want:
                fail.append(f"{lid} 翻页顺序不对: 期望 {want} 实际 {got}")

    # 3) 选学参考页
    ref_ids = [i for i, m in build.INNOVUS_REF_MODULE.items() if i in by_id]
    for lid in ref_ids:
        if lid in route:
            fail.append(f"选学页 {lid} 出现在学习路线里")
        html = lesson_html(lid)
        if "lesson-refbar" not in html:
            fail.append(f"选学页 {lid} 缺参考提示条")
        mod = build.INNOVUS_REF_MODULE[lid]
        main_id = build.INNOVUS_MODULE_MAIN.get(mod)
        if main_id and f'/lesson/{main_id}/' not in html:
            fail.append(f"选学页 {lid} 没有回模块主课 {main_id} 的入口")

    # 4) 导读页逐课时目录与旧模块资源顺序
    guide = lesson_html(build.INNOVUS_GUIDE)
    period_table = re.search(r'<div class="ml-table stage3-period-table">(.*?)</div>',
                             guide, re.S)
    ref_table = re.search(r'<div class="ml-table stage3-reference-table">(.*?)</div>',
                          guide, re.S)
    if not period_table or not ref_table:
        fail.append("导读页缺少课时目录或模块资源表")
    else:
        guide_rows = re.findall(r'<tr data-period="(\d+)">(.*?)</tr>', period_table.group(1), re.S)
        check_period_rows([(n, "", body) for n, body in guide_rows], periods, "导读")
        tds = re.findall(r"<tr>(.*?)</tr>", ref_table.group(1), re.S)
        names = [re.sub(r"<[^>]+>", "", r.split("</td>")[0]) for r in tds[1:]]
        want_names = [n for n, _, _ in build.INNOVUS_MAINLINE]
        if names != want_names:
            fail.append(f"导读模块资源顺序不一致:\n  配置 {want_names}\n  页面 {names}")

    # 5) 路线连续性：每门主课的 next 必须是下一门主线课
    for i, lid in enumerate(route[:-1]):
        nb = cat["neighbors"][lid]
        if nb.get("next") != route[i + 1]:
            fail.append(f"路线断点: {lid} 的 next={nb.get('next')}，应为 {route[i+1]}")
    # 阶段二最后一课之后必须进入阶段三导读
    s3_start = route.index(build.INNOVUS_GUIDE) if build.INNOVUS_GUIDE in route else -1
    if s3_start <= 0:
        fail.append("阶段三导读不在学习路线里")
    else:
        prev = cat["neighbors"][route[s3_start - 1]]
        if prev.get("next") != build.INNOVUS_GUIDE:
            fail.append("阶段二最后一课没有接到阶段三导读")

    if fail:
        print("FAIL")
        for f in fail:
            print(" -", f)
        return 1
    print(f"OK: 首页与导读各 {len(periods)} 个课时，"
          f"模块原课件、选学 {len(ref_ids)} 篇及路线 {len(route)} 课全部一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
