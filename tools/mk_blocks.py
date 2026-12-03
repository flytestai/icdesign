#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把阶段三课程的旧写法转成七类结构块。

只做「能机械判断」的部分：
  1. 「学习目标/课程目标」段落 → :::goal 块（改成可验收的行为句）
  2. 「课后练习/实操练习」段落 → :::lab 块

不做 term / pitfall / quiz —— 这三类必须按课手写，
机器生成只会产出「本课学习了 XXX」这种废话，反而降低质量。

用法：
    python tools/mk_blocks.py --dry     # 只看会改哪些课
    python tools/mk_blocks.py --apply   # 实际写入
"""
import argparse
import glob
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")

# 弱动词 → 可验收表述。
# 注意：不能机械替换「掌握 → 能用」，因为「掌握 X 的原则」替换后变成
# 「能用 X 的原则」，缺谓语、读不通。所以按「动词 + 宾语类型」分开处理：
#   掌握……方法/流程/步骤  → 能用……做出来
#   掌握……原则/概念/区别  → 能说清……
#   掌握……（其余）        → 能独立完成……
WEAK2STRONG = [
    (r"^了解(.+)$", "能说出{0}"),
    (r"^知道(.+)$", "能说出{0}"),
    (r"^熟悉(.+)$", "能说出{0}"),
    (r"^认识(.+)$", "能说出{0}"),
    (r"^理解(.+)$", "能解释{0}"),
    (r"^掌握(.+(?:方法|流程|步骤|操作|用法|技巧))$", "能用{0}"),
    (r"^掌握(.+(?:原则|概念|区别|关系|含义|结构|作用|机制|原理))$", "能说清{0}"),
    # 「识别 / 区分 / 判断 / 选择 / 说明 / 描述」这些不是「完成」类动作，
    # 强套「能独立完成」会读成病句（「能独立完成识别 Macro」），改用「能」+ 原动词
    (r"^(?:掌握|学会)((?:从.+)?(?:识别|区分|判断|选择|说明|描述|辨认|看懂).*)$", "能{0}"),
    (r"^(?:掌握|学会)(.+)$", "能独立完成{0}"),
    (r"^为.+打好基础[。；;]?$", ""),
]


def strip_bullet(line):
    return re.sub(r"^\s*[-*+]\s*", "", line).strip()


def bullets_of(text, numbered=False):
    """提取列表项。numbered=True 时同时认 `1. 2.` 这种数字列表。

    阶段三的「课后实操练习」用的是 `1. 2. 3.` 编号（不是 `-`），
    只认无序列表会一条都提不到——这是第一版 lab 全部识别失败的原因。
    """
    out = []
    for ln in text.split("\n"):
        ln = ln.strip()
        if re.match(r"^[-*+]\s+", ln):
            out.append(strip_bullet(ln))
        elif numbered and re.match(r"^\d+[.)]\s+", ln):
            out.append(re.sub(r"^\d+[.)]\s+", "", ln).strip())
    return out


def strengthen(items):
    """把弱动词换成可验收表述，去掉口水句。"""
    res = []
    for it in items:
        t = it.rstrip("。；;，,").strip()
        out = t
        for pat, rep in WEAK2STRONG:
            m = re.match(pat, t)
            if m:
                out = rep.format(*m.groups()) if m.groups() else rep
                break
        out = out.strip().rstrip("。；;，,")
        if out and len(out) > 3:
            res.append(out)
    return res


GOAL_HEAD = re.compile(
    r"(?m)^(?:#{3,4}\s*)?(?:本课)?(?:学习目标|课程目标)[：:]?\s*$")
# 练习标题的实际写法五花八门：
#   ### 十、课后实操练习       ### 十三、课后实操练习
#   ### 九、课后练习           #### 课后练习
#   ### 十五、课后实操练习
# 统一规则：标题行里含「练习」，且以「练习」结尾（允许后面跟标点）
LAB_HEAD = re.compile(
    r"(?m)^(?:#{3,4}\s*)?[^\n]*?练习[：:]?\s*$")


def find_section(src, head_re, stop_re):
    """找到标题行 + 其后的内容块（到下一个同级或更高级标题为止）。"""
    m = head_re.search(src)
    if not m:
        return None
    start_content = m.end()
    tail = src[start_content:]
    stop = len(tail)
    for sm in stop_re.finditer(tail):
        if sm.start() > 0:
            stop = sm.start()
            break
    return m.start(), start_content, start_content + stop, tail[:stop]


def process(path, apply=False):
    raw = open(path, encoding="utf-8").read()
    if ":::goal" in raw:          # 已转换过
        return None
    src = raw
    changed = []

    # ---- goal ----
    sec = find_section(src, GOAL_HEAD, re.compile(r"(?m)^#{3,4}\s"))
    if sec:
        a, b, c, body = sec
        items = strengthen(bullets_of(body))
        if len(items) >= 2:
            block = ":::goal " + "；".join(items) + "。\n:::\n"
            src = src[:a] + block + src[c:]
            changed.append("goal")

    # ---- lab ----
    sec2 = find_section(src, LAB_HEAD, re.compile(r"(?m)^#{3,4}\s"))
    if sec2:
        a, b, c, body = sec2
        items = bullets_of(body, numbered=True)
        if len(items) >= 2:
            # 保留原文，只包成 :::lab
            lines = "\n".join("%d. %s" % (i + 1, it) for i, it in enumerate(items))
            block = (":::lab 上机练一遍\n" + lines +
                     "\n\n验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。\n:::\n")
            src = src[:a] + block + src[c:]
            changed.append("lab")

    if changed and apply:
        open(path, "w", encoding="utf-8").write(src)
    return changed if changed else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()

    files = sorted(glob.glob(os.path.join(CONTENT, "03-*-innovus-lesson*.md")))
    todo = 0
    for fp in files:
        got = process(fp, apply=a.apply)
        if got:
            todo += 1
            print("%-34s %s" % (os.path.basename(fp), "+".join(got)))
    mode = "已写入" if a.apply else "（试运行，未写入）"
    print("\n%s %d 课" % (mode, todo))


if __name__ == "__main__":
    main()