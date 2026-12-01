# -*- coding: utf-8 -*-
"""流片交付与 Signoff 汇总配图：证据链、汇总表、交付包、评审、版本管理。

这批图讲的是工程收尾：技术上已经做完，剩下的是「把证据整理清楚」。
图上出现的数字全部是教学示例。
"""

from figs.style import page, svgwrap

FIGS = []
FONT = '"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif'
MONO = '"Cascadia Mono",Consolas,monospace'


def add(fid, w, h, caption, body):
    FIGS.append((fid, w, h, page(svgwrap(w, h, body)), caption))


def txt(x, y, s, size=12, fill="#3d4d5f", anchor="start", mono=False, weight="400"):
    fam = MONO if mono else FONT
    s = str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return (f'<text x="{x}" y="{y}" font-family={fam!r} font-size="{size}" fill="{fill}" '
            f'text-anchor="{anchor}" font-weight="{weight}">{s}</text>')


def card(x, y, w, h, fill="#ffffff", stroke="#dfe6ee", r=8, sw=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def arrow(x1, y1, x2, y2, color="#7e93a8", w=1.4, dash="", head="ah"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}"{d} '
            f'marker-end="url(#{head})"/>')


def head(W, H, title, sub):
    return [f'<rect width="{W}" height="{H}" fill="#fff"/>',
            txt(24, 27, title, 15, "#1a2430", weight="650"),
            txt(24, 48, sub, 11.5, "#6b7f99")]


# ================================================================ 1 四个层次
def fig_levels():
    W, H = 1120, 420
    s = head(W, H,
             "Signoff 的四个层次：越往后越值钱，也越容易被跳过",
             "只做到第一层的人很多，做到第四层的人才叫交付。「没有报错」只是最下面那一层。")

    layers = [
        ("检查通过", "各项工具都跑了，没有 ERROR", "不知道跑的是哪个版本、哪个 corner", "#9aa9b8", 0),
        ("证据齐全", "每项都有报告、有版本、有时间戳", "别人无法复核，等于没做", "#2f7fd0", 1),
        ("可追溯", "报告与数据库版本一一对应", "出问题查不出是哪一版引入的", "#d9901e", 2),
        ("有人签", "责任人明确，风险已知", "出了问题找不到人，也无人担责", "#157a5b", 3),
    ]
    for i, (nm, what, lack, col, lv) in enumerate(layers):
        y = 84 + i * 76
        w = 760 - i * 40
        x = 40 + i * 20
        s.append(card(x, y, w, 62))
        s.append(f'<rect x="{x}" y="{y}" width="4" height="62" rx="2" fill="{col}"/>')
        s.append(txt(x + 20, y + 26, "%d　%s" % (lv + 1, nm), 12, col, weight="650"))
        s.append(txt(x + 20, y + 46, "做到：" + what, 9.5, "#3d4d5f"))
        s.append(txt(x + 430, y + 26, "只到这一层会缺什么", 8.5, "#8a9cb2"))
        s.append(txt(x + 430, y + 44, lack, 9, "#b3382f"))

    s.append(card(40, 390, 1040, 0, "#fff", "#fff"))
    add("so-levels", W, H,
        "Signoff 的四个层次。大多数人的理解停在第 1 层（没报错），但真正的交付要求第 3、4 层——"
        "报告能追溯、责任有人担。这也是培训里最常被跳过的一环。", "".join(s))


# ================================================================ 2 数据不一致
def fig_mismatch():
    W, H = 1120, 470
    s = head(W, H,
             "交付环节最大的风险不是技术问题，是「数据不是同一版」",
             "DRC 报告全绿，但报告是对 v12 跑的，交付的 GDS 是 v13 —— 那 v13 改的那几根线，谁检查过？")

    # 上：错误情形
    s.append(card(40, 80, 1040, 178, "#fdeeec", "#efc5c1"))
    s.append(txt(56, 104, "✗ 失败案例：报告与交付物版本不一致", 11.5, "#b3382f", weight="650"))

    nodes = [("v12 数据库", "2026-03-10", "#9aa9b8"),
             ("DRC 报告（全绿）", "基于 v12", "#157a5b"),
             ("改 3 根线 → v13", "2026-03-12", "#d9534f"),
             ("交付 GDS", "基于 v13", "#b3382f")]
    for i, (nm, when, col) in enumerate(nodes):
        x = 60 + i * 258
        s.append(card(x, 120, 228, 60, "#fff", col, 5))
        s.append(txt(x + 12, 140, nm, 10.5, col, weight="650"))
        s.append(txt(x + 12, 160, when, 9, "#6b7f99", mono=True))
        if i < 3:
            s.append(arrow(x + 229, 150, x + 254, 150, "#7e93a8", 1.5))

    s.append(txt(60, 200, "报告是绿的，但它证明的是 v12 干净。", 10, "#7a4038"))
    s.append(txt(60, 218, "v13 那 3 根线有没有 DRC 问题？—— 没人知道，因为没人对 v13 跑过。", 10, "#7a4038", weight="600"))
    s.append(txt(60, 240, "这就是典型的「交付事故」：所有检查都做了，但做的不是交付的那一版。", 10, "#b3382f"))

    # 下：五种不一致
    s.append(card(40, 274, 1040, 152, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 298, "五种常见的不一致", 11.5, "#1a2430", weight="650"))
    items = [("报告 ↔ 数据库", "改完没重跑，或跑在旧 checkpoint", "#d9534f"),
             ("网表 ↔ 版图", "改了网表没重新 LVS", "#d9901e"),
             ("SPEF ↔ 版图", "改完布线没重提取 RC", "#2f7fd0"),
             ("SDC ↔ RTL", "约束漏更新", "#7a5cd6"),
             ("GDS ↔ DEF", "分别导出，中间有改动", "#e07a5f")]
    for i, (a, b, col) in enumerate(items):
        x = 56 + (i % 3) * 344
        y = 312 + (i // 3) * 52
        s.append(f'<rect x="{x}" y="{y}" width="326" height="42" rx="4" fill="#f8fafc"/>')
        s.append(f'<rect x="{x}" y="{y}" width="3" height="42" fill="{col}"/>')
        s.append(txt(x + 14, y + 18, a, 9.5, col, mono=True, weight="600"))
        s.append(txt(x + 14, y + 34, b, 8.5, "#6b7f99"))

    s.append(txt(40, 452, "★ 交付前必做一次「版本对齐检查」：所有报告的生成时间、依据的数据库版本、交付文件的导出时间，必须落在同一个版本上。",
                 10, "#b4531a"))

    add("so-mismatch", W, H,
        "数据不一致是怎么发生的。上半是一个真实感很强的失败案例（报告盯 v12、交付用 v13），"
        "下半是五种典型的不一致。这一条比任何单项检查都重要。", "".join(s))


# ================================================================ 3 汇总表
def fig_summary():
    W, H = 1120, 560
    s = head(W, H,
             "Signoff 汇总表：一张纸说清所有事",
             "表的价值不在「好看」，在于三个月后有人问你「当时 DRC 是哪个 deck」时，你能立刻翻出来。")

    cols = [("#", 40), ("Signoff 项", 168), ("判据（必须写清 corner / deck / 阈值）", 400), ("状态", 92), ("责任人", 100), ("报告", 240)]
    x0, y0 = 40, 84

    s.append(f'<rect x="{x0}" y="{y0}" width="1040" height="30" rx="5" fill="#eef3f9"/>')
    cx = x0 + 10
    for name, w in cols:
        s.append(txt(cx, y0 + 20, name, 9.5, "#42566b", weight="700"))
        cx += w

    rows = [
        ("1", "Setup 时序", "SS/0.99V/125C + SS/1.08V/-40C，WNS ≥ 0", "PASS", "张", "timing_ss.rpt"),
        ("2", "Hold 时序", "FF/1.21V/-40C + FF/1.10V/125C，WNS ≥ 0", "PASS", "张", "timing_ff.rpt"),
        ("3", "DRC", "Calibre 2023.4 + PDK v1.8，0 违例", "PASS", "李", "drc_final.rpt"),
        ("4", "LVS", "全绿，0 短路 / 0 开路", "PASS", "李", "lvs_final.rpt"),
        ("5", "Antenna", "单层 + 累计比例均低于阈值", "PASS", "李", "antenna_after.rpt"),
        ("6", "金属密度", "Window 100 / Step 50，全窗口在 Min~Max", "PASS", "李", "density.rpt"),
        ("7", "IR Drop", "Static ≤ 5%（3.5%）/ Dynamic ≤ 8%（6.2%）", "PASS", "王", "ir_static.rpt"),
        ("8", "EM", "金属与 Via 均低于限值", "PASS", "王", "em.rpt"),
        ("9", "最大转换/电容", "0 DRV 违例", "PASS", "张", "drv.rpt"),
        ("10", "面积", "≤ 规格 2.40 mm²（实际 2.31 mm²）", "PASS", "王", "area.rpt"),
        ("11", "功耗", "≤ 预算 0.55 W（实际 0.52 W）", "PASS", "王", "power.rpt"),
        ("12", "数据一致性", "报告 / GDS / SPEF 同为 v13，校验和一致", "PASS", "张", "checksums.txt"),
    ]
    yy = y0 + 34
    for i, row in enumerate(rows):
        if i % 2 == 0:
            s.append(f'<rect x="{x0}" y="{yy - 4}" width="1040" height="26" fill="#fafcfe"/>')
        cx = x0 + 10
        for j, (val, w) in enumerate(zip(row, [c[1] for c in cols])):
            if j == 3:
                s.append(f'<rect x="{cx - 6}" y="{yy}" width="52" height="18" rx="3" fill="#eaf8f2" stroke="#b6e0d0"/>')
                s.append(txt(cx + 20, yy + 13, val, 8.5, "#157a5b", "middle", mono=True, weight="700"))
            elif j == 2:
                s.append(txt(cx, yy + 13, val, 8.5, "#3d4d5f"))
            elif j == 5:
                s.append(txt(cx, yy + 13, val, 8.5, "#1d6fb8", mono=True))
            else:
                s.append(txt(cx, yy + 13, val, 9, "#1a2430" if j == 1 else "#6b7f99"))
            cx += w
        yy += 26

    # 底部四值说明
    s.append(card(40, yy + 14, 1040, 84, "#f3f8fe", "#bcd7f0"))
    s.append(txt(56, yy + 38, "状态列必须用四值，不要用「通过 / 不通过」两值", 11, "#1d6fb8", weight="650"))
    vals = [("PASS", "达标", "#157a5b"), ("PASS w/ waiver", "有违例但已评审豁免", "#96660f"),
            ("FAIL", "未达标", "#b3382f"), ("N/A", "不适用（须写明为什么）", "#6b7f99")]
    for i, (k, v, col) in enumerate(vals):
        x = 56 + (i % 2) * 500
        y = yy + 50 + (i // 2) * 22
        s.append(f'<rect x="{x}" y="{y}" width="76" height="16" rx="3" fill="{col}" opacity=".13"/>')
        s.append(txt(x + 38, y + 12, k, 8, col, "middle", mono=True, weight="700"))
        s.append(txt(x + 86, y + 12, v, 9, "#3d4d5f"))

    add("so-summary", W, H,
        "Signoff 汇总表填好的样子。注意第三列——每一项都写清了 corner、deck 版本、具体阈值，"
        "而不是「通过」两个字。底部强调状态要用四值，N/A 必须写明原因。", "".join(s))


# ================================================================ 4 交付包
def fig_package():
    W, H = 1120, 540
    s = head(W, H,
             "交付包：不是给一个 GDS，而是给一套「别人能接手」的东西",
             "少任何一个目录，接收方都要回头找你。缺 08_manifest 最要命——收到的人不知道这一包是什么。")

    s.append(card(40, 80, 600, 448, "#fbfcfe", "#dfe6ee"))
    s.append(txt(56, 104, "delivery_v1.0_20260315/", 11, "#1a2430", mono=True, weight="650"))

    tree = [
        ("├── 01_gds/", "chip_final.gds　+　streamout.log", "#d9534f"),
        ("├── 02_def/", "chip_final.def", "#d9901e"),
        ("├── 03_netlist/", "chip_final.v　+　chip_final_phys.v", "#d9901e"),
        ("├── 04_spef/", "chip_ss.spef　chip_ff.spef　chip_tt.spef", "#2f7fd0"),
        ("├── 05_sdc/", "chip_final.sdc", "#2f7fd0"),
        ("├── 06_reports/", "timing / drc / lvs / antenna / density / em_ir", "#7a5cd6"),
        ("├── 07_waiver/", "waiver_list.xlsx", "#96660f"),
        ("├── 08_manifest/", "signoff_summary + checksums + README", "#b3382f"),
        ("└── 09_checkpoint/", "数据库快照或恢复说明", "#157a5b"),
    ]
    for i, (nm, desc, col) in enumerate(tree):
        y = 140 + i * 44
        s.append(f'<rect x="{56}" y="{y}" width="4" height="32" rx="2" fill="{col}"/>')
        s.append(txt(72, y + 14, nm, 10, col, mono=True, weight="650"))
        s.append(txt(72, y + 30, desc, 8.5, "#6b7f99", mono=True))

    # 右侧：为什么必须有
    rx = 664
    must = [("01～05 数据", "别人要拿去用；缺了无法接手", "#d9534f"),
            ("06 报告", "证明检查过；缺了无法复核", "#7a5cd6"),
            ("07 waiver", "说明为什么有例外；缺了违例无法解释", "#96660f"),
            ("08 manifest", "说明这一包是什么；缺了不知版本对不对", "#b3382f"),
            ("09 checkpoint", "能回到当时状态；缺了出问题无法复现", "#157a5b")]
    s.append(txt(rx, 104, "每个目录为什么必须有", 11.5, "#1a2430", weight="650"))
    for i, (nm, why, col) in enumerate(must):
        y = 118 + i * 62
        s.append(card(rx, y, 416, 54))
        s.append(f'<rect x="{rx}" y="{y}" width="4" height="54" rx="2" fill="{col}"/>')
        s.append(txt(rx + 16, y + 22, nm, 10, col, mono=True, weight="650"))
        s.append(txt(rx + 16, y + 40, why, 9, "#5b7089"))

    s.append(card(rx, 438, 416, 90, "#fdeeec", "#efc5c1"))
    s.append(txt(rx + 16, 462, "最常见的缺失", 11, "#b3382f", weight="650"))
    s.append(txt(rx + 16, 484, "① 没有 manifest → 不知道版本", 9, "#7a4038"))
    s.append(txt(rx + 16, 504, "② 没有 checkpoint → 改不了、复现不了", 9, "#7a4038"))
    s.append(txt(rx + 16, 522, "③ 报告是旧的 → 等于没检查", 9, "#7a4038"))

    add("so-package", W, H,
        "交付包的目录结构。左边是九个目录，右边说明每个「为什么必须有」以及缺失后的后果。"
        "最容易漏的是 08_manifest 和 09_checkpoint——偏偏这两个决定了别人能不能接手。", "".join(s))


# ================================================================ 5 三道校验
def fig_verify():
    W, H = 1120, 470
    s = head(W, H,
             "三道校验：前两道保证「东西对」，第三道保证「结果对」",
             "很多团队只做前两道就交付，接收方一跑就发现问题。真正的签核是第三道——用交付物重跑一遍。")

    gates = [("第一道　完整性", "文件在不在、全不全、有没有传坏", "#2f7fd0",
              ["文件存在且非空（0 字节 = 传输中断）", "大小合理（GDS 小一半 = 漏层）", "MD5 / SHA 校验和一致"]),
             ("第二道　内容一致性", "包里的东西互相对得上吗", "#d9901e",
              ["GDS 层表完整（用版图工具打开核对）", "DEF 里真的有 routing", "网表实例数 = 数据库实例数", "SPEF 的 RC corner 与 SDC 匹配"]),
             ("第三道　逻辑一致性", "用交付物本人重跑一遍，结果对吗", "#157a5b",
              ["LVS：最终 GDS + 最终网表 → 全绿", "STA：最终 SPEF → 与报告一致", "密度：最终 GDS → 与报告一致"])]

    for i, (nm, what, col, checks) in enumerate(gates):
        x = 40 + i * 352
        bh = 100 + len(checks) * 46
        s.append(card(x, 84, 336, bh))
        s.append(f'<rect x="{x}" y="{84}" width="336" height="4" rx="2" fill="{col}"/>')
        s.append(txt(x + 16, 112, nm, 11.5, col, weight="650"))
        s.append(txt(x + 16, 134, what, 9.5, "#5b7089"))
        s.append(f'<line x1="{x + 16}" y1="{146}" x2="{x + 320}" y2="{146}" stroke="#eef3f9"/>')
        for j, c in enumerate(checks):
            s.append(f'<circle cx="{x + 22}" cy="{164 + j * 46}" r="3" fill="{col}"/>')
            s.append(txt(x + 34, 168 + j * 46, c, 9, "#3d4d5f"))
        if i < 2:
            s.append(arrow(x + 337, 84 + bh / 2, x + 350, 84 + bh / 2, "#9aa9b8", 1.6))

    # 底部强调
    s.append(card(40, 400, 1040, 54, "#eaf8f2", "#b6e0d0"))
    s.append(txt(56, 424, "第三道才是签核", 11.5, "#157a5b", weight="650"))
    s.append(txt(56, 444, "前两道是「防呆」，第三道是「实证」。用交付物本人跑一遍，是唯一能证明报告与数据一致的方法——不要相信导出过程，要相信重跑结果。",
                 9.5, "#3d4d5f"))

    add("so-verify", W, H,
        "交付包的三道校验。第一道防传输损坏，第二道防内容错位，第三道用交付物重跑证明结果。"
        "很多事故都是只做了前两道。", "".join(s))


# ================================================================ 6 评审会
def fig_review():
    W, H = 1120, 490
    s = head(W, H,
             "评审会会被问什么：提前答一遍，会上就不会被问倒",
             "这些问题的共同点不是「考你记不记得数字」，而是「你到底有没有真看数据」。")

    qas = [("WNS 最差多少？在哪个 corner？", "报具体数字 + corner 名", "#d9534f"),
           ("Hold 全 corner 都过了吗？", "逐 corner 列 WNS，不是一个「过了」", "#d9901e"),
           ("DRC 用的哪个 deck？什么时候跑的？", "报 deck 版本 + 报告时间", "#2f7fd0"),
           ("报告和 GDS 是同一版吗？", "报版本号 + 校验和", "#7a5cd6"),
           ("有多少 waiver？都是什么类型？", "分类说明，主动指出风险项", "#96660f"),
           ("面积 / 功耗超了吗？", "报数字 + 与规格对比", "#e07a5f"),
           ("上一版的问题都修了吗？", "逐条对照，形成闭环", "#4d7fa8"),
           ("流片回来功能不对，最担心什么？", "说出最担心的两点，并说明为什么", "#157a5b")]

    for i, (q, a, col) in enumerate(qas):
        x = 40 + (i % 2) * 530
        y = 84 + (i // 2) * 66
        s.append(card(x, y, 508, 58))
        s.append(f'<rect x="{x}" y="{y}" width="4" height="58" rx="2" fill="{col}"/>')
        s.append(txt(x + 18, y + 24, "Q　" + q, 10, "#1a2430", weight="600"))
        s.append(txt(x + 32, y + 44, "→ " + a, 9, col))

    s.append(card(40, 356, 1040, 108, "#fdf6e6", "#edd9a8"))
    s.append(txt(56, 382, "最后一个问题最难，也最值钱", 11.5, "#96660f", weight="650"))
    s.append(txt(56, 406, "「如果流片回来功能不对，你最担心什么？」——这个问题没有标准答案，但答得好不好一目了然。",
                 10, "#3d4d5f"))
    s.append(txt(56, 428, "答「不知道」：说明只跑了流程，没理解设计。", 9.5, "#b3382f"))
    s.append(txt(56, 448, "答得出具体两点（比如「某个跨时钟域路径的约束我拿不准」「某个宏的时序模型版本可能不对」）：说明真的在思考风险。", 9.5, "#157a5b"))

    add("so-review", W, H,
        "评审会上最常被问的八个问题，以及「答得好的样子」。最后一个问题最能体现水平——"
        "能说出「我最担心哪里」的人，说明他理解了设计，而不只是跑了流程。", "".join(s))


# ================================================================ 7 阶段三脉络
def fig_map():
    W, H = 1120, 540
    s = head(W, H,
             "阶段三九个模块：一条件约束逐段收紧的路",
             "每一阶段的自由度都比上一阶段小。所以后端的核心能力不是「修问题」，而是「在前面就避免后面出问题」。")

    mods = [("Innovus 的使用", 2, "工具怎么用、库怎么读", "能打开设计、能跑命令", "#8899aa"),
            ("Floorplan", 10, "芯片多大、宏放哪、电源怎么布", "一个合法的骨架", "#2f7fd0"),
            ("PowerPlan", 2, "要多少电、线画多宽", "供电能力算得清", "#e07a5f"),
            ("Placement", 4, "单元摆哪、密度多少", "单元就位、初步时序", "#18a07a"),
            ("CTS", 14, "时钟怎么分、skew 怎么控", "一棵健康的时钟树", "#7a5cd6"),
            ("OptCTS", 2, "时钟与数据怎么联合优化", "Post-CTS 收敛", "#9660c0"),
            ("Route", 4, "线怎么走通", "全部连通、无 DRC", "#d9901e"),
            ("OptRoute", 1, "剩下的问题怎么局部修", "Post-Route 收敛", "#c07a2a"),
            ("ChipFinish", 2, "能不能造、能不能交", "可交付的数据", "#b3382f")]

    # 收敛锥形：宽度随课时递减
    maxh = 14
    baseline = 340          # 所有柱子底边对齐这条线
    for i, (nm, hrs, what, out, col) in enumerate(mods):
        x = 52 + i * 118
        h = 30 + 200 * (hrs / maxh)
        y = baseline - h
        s.append(f'<rect x="{x}" y="{y:.0f}" width="100" height="{h:.0f}" rx="5" fill="{col}" opacity=".16" stroke="{col}" stroke-width="1.3"/>')
        s.append(txt(x + 50, y + 18, nm, 8.5, col, "middle", weight="700"))
        s.append(txt(x + 50, y + 34, "%d 课时" % hrs, 8, "#8a9cb2", "middle", mono=True))
    # 基线
    s.append(f'<line x1="46" y1="{baseline + 2}" x2="1074" y2="{baseline + 2}" stroke="#dfe6ee" stroke-width="1.2"/>')

    # 底部三个信息
    s.append(card(40, 358, 1040, 148, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 382, "每一阶段留下的约束，就是下一阶段的起点", 11.5, "#1a2430", weight="650"))
    chain = [("Floorplan 留下", "面积 / 宏位置 / PG 宽度", "#2f7fd0"),
             ("Placement 留下", "单元位置 / 密度", "#18a07a"),
             ("CTS 留下", "时钟结构 / 插入延迟", "#7a5cd6"),
             ("Route 留下", "布线资源 / DRC", "#d9901e"),
             ("ChipFinish 留下", "制造规则 / 交付规范", "#b3382f")]
    for i, (a, b, col) in enumerate(chain):
        x = 56 + (i % 3) * 344
        y = 394 + (i // 3) * 48
        s.append(f'<rect x="{x}" y="{y}" width="326" height="42" rx="4" fill="#f8fafc"/>')
        s.append(f'<rect x="{x}" y="{y}" width="3" height="42" fill="{col}"/>')
        s.append(txt(x + 14, y + 18, a, 9, "#8a9cb2"))
        s.append(txt(x + 14, y + 34, b, 9.5, col, weight="600"))

    s.append(card(40, 530, 1040, 0, "#fff", "#fff"))
    add("so-map", W, H,
        "阶段三九个模块的脉络。柱高代表课时数（CTS 14 课时最重，OptRoute 1 课时最轻）。"
        "底部是每一阶段留给下一阶段的约束——理解这条链，才知道为什么前面出错后面救不回来。", "".join(s))


fig_levels()
fig_mismatch()
fig_summary()
fig_package()
fig_verify()
fig_review()
fig_map()