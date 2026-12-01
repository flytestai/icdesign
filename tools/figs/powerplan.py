# -*- coding: utf-8 -*-
"""PowerPlan 预算类配图：功耗→电流→压降预算→宽度→Via→占用率。

这批图解决的是「算不出来」的问题：为什么 Stripe 要这么宽、为什么要打这么
多 Via、PG 到底吃掉了多少信号资源。每张图都带一遍手算过程，方便对照 PPT
或白板讲解。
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


def wrap_cn(s, n):
    """按「中文字符宽度」折行。n 是每行可容纳的中文字数（英文按 0.55 个算）。

    早先用 len(desc)//21 估行数，结果 9.5px 的中文在 372px 宽里能放 39 个字，
    行数估多了、每行又只截 22 个字——框高和文字完全对不上，第 5 个框直接
    溢出画布。这里按实际字宽算，行数和内容自动一致。

    ★ 英文单词不能从中间断开（Core 被拆成 Co / re 很刺眼），所以先按
    「空格 + 中文」切成不可拆的块，再逐块装箱。"""
    # 切成 token：连续的非中文非空格算一个整体（英文单词/数字/符号）
    toks, cur = [], ""
    for ch in s:
        if ord(ch) > 0x2E80 or ch == " ":
            if cur:
                toks.append(cur)
                cur = ""
            toks.append(ch)
        else:
            cur += ch
    if cur:
        toks.append(cur)

    out = []
    line, wsum = "", 0.0
    for t in toks:
        tw = 1.0 if t == " " or ord(t[0]) > 0x2E80 else 0.55 * len(t)
        if wsum + tw > n and line:
            out.append(line.rstrip())
            line, wsum = "", 0.0
            if t == " ":          # 行首不留空格
                continue
        line += t
        wsum += tw
    if line.strip():
        out.append(line.rstrip())
    return out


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


# ================================================================ 1 预算闭环
def fig_budget_flow():
    W, H = 1120, 460
    s = head(W, H,
             "供电预算是一条闭环链：从功耗一路推到「画多宽、打几个孔」",
             "每一步的输入都是上一步的输出。链条中间任何一环用「大概」代替，最后算出来的宽度就没有意义。")

    steps = [
        ("① 总功耗", "P_total", "综合后功耗报告", "#2f7fd0", "0.55 W"),
        ("② 平均电流", "I_avg = P/V", "÷ 供电电压 1.1 V", "#2f7fd0", "0.50 A"),
        ("③ 峰值电流", "I_peak = I_avg×K", "× 峰值系数 2.5", "#7a5cd6", "1.25 A"),
        ("④ 压降预算", "ΔV = V×5%", "拆 Source/Global/Local", "#d9901e", "55 mV"),
        ("⑤ 允许电阻", "R = ΔV_seg/I", "只取 Global 段 20 mV", "#d9901e", "16 mΩ"),
        ("⑥ 最小线宽", "W = R_s×L/R", "查 PDK 方块电阻", "#18a07a", "2.5 μm"),
        ("⑦ Via 数量", "N = I/I_via", "查 EM 表单孔载流", "#d9534f", "5～6 个"),
        ("⑧ 资源占用", "Σw / Core宽", "回到 Floorplan 复核", "#e07a5f", "8%"),
    ]
    x0, y0, bw, bh, gap = 30, 76, 124, 118, 9
    for i, (name, formula, src, col, val) in enumerate(steps):
        col_i = i % 4
        row_i = i // 4
        x = x0 + col_i * (bw + gap)
        y = y0 + row_i * (bh + 46)
        s.append(card(x, y, bw, bh))
        s.append(f'<rect x="{x}" y="{y}" width="{bw}" height="4" rx="2" fill="{col}"/>')
        s.append(txt(x + bw / 2, y + 28, name, 12, "#1a2430", "middle", weight="650"))
        s.append(txt(x + bw / 2, y + 52, formula, 10, col, "middle", mono=True, weight="600"))
        s.append(txt(x + bw / 2, y + 74, src, 9.5, "#6b7f99", "middle"))
        s.append(f'<rect x="{x + 12}" y="{y + 84}" width="{bw - 24}" height="24" rx="4" fill="{col}" opacity=".10"/>')
        s.append(txt(x + bw / 2, y + 100, val, 12, col, "middle", mono=True, weight="700"))
        # 箭头
        if i % 4 != 3:
            s.append(arrow(x + bw + 1, y + bh / 2, x + bw + gap - 2, y + bh / 2))
        elif i != len(steps) - 1:
            # 折回下一行
            s.append(f'<path d="M{x + bw / 2},{y + bh + 1} L{x + bw / 2},{y + bh + 22} '
                     f'L{x0 + bw / 2},{y + bh + 22} L{x0 + bw / 2},{y + bh + 45}" '
                     f'fill="none" stroke="#7e93a8" stroke-width="1.4" marker-end="url(#ah)"/>')

    # 底部提示
    s.append(card(30, 366, 1060, 66, "#fdf6e6", "#edd9a8"))
    s.append(txt(46, 390, "闭环在哪：⑧ 算出来的占用率要回到 Floorplan 复核", 12, "#96660f", weight="650"))
    s.append(txt(46, 412, "如果 PG 吃掉太多轨道导致绕线严重，就要回头改 ④ 的预算分配（比如把更多压降让给 Local 段，让主干画窄一点），"
                          "而不是硬把 Stripe 加宽。预算不是一次算完的，是「算→画→复核→再算」的循环。", 10.5, "#6b7f99"))
    add("pg-budget-flow", W, H,
        "供电预算的八步闭环。上排从功耗推到压降预算，下排从压降推出线宽、Via 数和资源占用。最后一个方框又指回 Floorplan——"
        "占用率算出来太重，就得回头调整前面某一步，而不是继续加宽。", "".join(s))


# ================================================================ 2 电流波形
def fig_current():
    W, H = 1120, 430
    s = head(W, H,
             "平均电流和峰值电流：决定压降的是后者",
             "同一个设计，平均电流 0.5 A，但每个时钟沿附近会跳到 1.25 A。Static 分析看的是平线，Dynamic 看的是尖峰。")

    # 波形区
    bx, by, bw, bh = 60, 96, 780, 250
    s.append(card(bx, by, bw, bh, "#fbfcfe", "#dfe6ee"))
    # 坐标轴
    s.append(f'<line x1="{bx + 40}" y1="{by + bh - 30}" x2="{bx + bw - 16}" y2="{by + bh - 30}" stroke="#c9d5e2"/>')
    s.append(f'<line x1="{bx + 40}" y1="{by + 16}" x2="{bx + 40}" y2="{by + bh - 30}" stroke="#c9d5e2"/>')
    s.append(txt(bx + 34, by + bh - 26, "0", 9.5, "#8a9cb2", "end", mono=True))
    s.append(txt(bx + 34, by + 168, "0.5", 9.5, "#8a9cb2", "end", mono=True))
    s.append(txt(bx + 34, by + 74, "1.25", 9.5, "#8a9cb2", "end", mono=True))
    s.append(txt(bx + 34, by + 20, "A", 9.5, "#8a9cb2", "end"))
    s.append(txt(bx + bw - 20, by + bh - 14, "时间 →", 9.5, "#8a9cb2"))

    # 峰值阈值线
    s.append(f'<line x1="{bx + 40}" y1="{by + 70}" x2="{bx + bw - 16}" y2="{by + 70}" '
             f'stroke="#d9534f" stroke-width="1.2" stroke-dasharray="5 4"/>')
    # 平均线
    s.append(f'<line x1="{bx + 40}" y1="{by + 166}" x2="{bx + bw - 16}" y2="{by + 166}" '
             f'stroke="#2f7fd0" stroke-width="1.2" stroke-dasharray="5 4"/>')

    # 脉冲波形：脉冲顶部宽 34px、底部间隔 26px，视觉上像「浪涌」而不是「梳齿」
    # 波形在右侧留出 132px 空白放图例，避免标签压在线上
    base = by + bh - 30
    pts = []
    x = bx + 52
    period = 86
    while x < bx + bw - 190:
        pts.append(f"{x:.1f},{base - 4}")
        pts.append(f"{x + 7:.1f},{by + 72}")
        pts.append(f"{x + 40:.1f},{by + 72}")
        pts.append(f"{x + 47:.1f},{base - 4}")
        pts.append(f"{x + period - 20:.1f},{base - 4}")
        x += period
    s.append(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#e07a5f" stroke-width="1.8"/>')

    # 图例（右上空白处）
    lgx = bx + bw - 172
    s.append(f'<rect x="{lgx}" y="{by + 34}" width="158" height="86" rx="5" fill="#fff" stroke="#e6edf5"/>')
    s.append(f'<line x1="{lgx + 10}" y1="{by + 54}" x2="{lgx + 34}" y2="{by + 54}" stroke="#e07a5f" stroke-width="2"/>')
    s.append(txt(lgx + 40, by + 58, "瞬时电流", 9.5, "#b4531a", mono=True))
    s.append(f'<line x1="{lgx + 10}" y1="{by + 76}" x2="{lgx + 34}" y2="{by + 76}" stroke="#d9534f" stroke-width="1.2" stroke-dasharray="4 3"/>')
    s.append(txt(lgx + 40, by + 80, "峰值 1.25 A", 9.5, "#b3382f", mono=True))
    s.append(f'<line x1="{lgx + 10}" y1="{by + 98}" x2="{lgx + 34}" y2="{by + 98}" stroke="#2f7fd0" stroke-width="1.2" stroke-dasharray="4 3"/>')
    s.append(txt(lgx + 40, by + 102, "平均 0.5 A", 9.5, "#1d6fb8", mono=True))

    s.append(txt(bx + bw / 2, by + bh - 10, "每个时钟沿附近同时翻转 → 瞬间电流是平均值的 2～3 倍", 10, "#6b7f99", "middle"))

    # 右侧说明
    rx = 872
    s.append(card(rx, 96, 218, 128, "#fdeeec", "#efc5c1"))
    s.append(txt(rx + 14, 120, "为什么只做 Static 会出事", 11.5, "#b3382f", weight="650"))
    for i, ln in enumerate(["Static 用平均电流算，", "压降看起来只有 1/2.5；", "真实芯片在时钟沿会掉到", "两倍多，直接失效。"]):
        s.append(txt(rx + 14, 142 + i * 19, ln, 10, "#7a4038"))

    s.append(card(rx, 236, 218, 148, "#f3f8fe", "#bcd7f0"))
    s.append(txt(rx + 14, 260, "峰值系数 K 从哪来", 11.5, "#1d6fb8", weight="650"))
    for i, ln in enumerate(["① VCD 仿真（最准，要有激励）", "② Vectorless 估算（快，偏保守）",
                            "③ 同工艺历史项目经验", "④ 综合工具给的 switching 活动率"]):
        s.append(txt(rx + 14, 284 + i * 21, ln, 9.5, "#3d4d5f"))
    s.append(txt(rx + 14, 374, "教学值 2～3，真实值必须实测", 9.5, "#b4531a", mono=True))

    add("pg-current", W, H,
        "电流波形。橙色是实际取电的瞬时值，蓝色虚线是平均电流，红色虚线是峰值。两者差 2.5 倍，"
        "而 IR Drop 是按瞬时值算的——这就是为什么只跑 Static IR 分析会低估风险。", "".join(s))


# ================================================================ 3 三段压降
def fig_ir_segments():
    W, H = 1120, 500
    s = head(W, H,
             "55 mV 怎么分：Source / Global / Local 三段预算",
             "从封装焊球到晶体管栅极，电压一路往下掉。规范只给一个总值，怎么切这三刀决定了后面每一段要画多宽。")

    # 左侧：路径示意
    px, py = 40, 86
    s.append(card(px, py, 560, 396, "#fbfcfe", "#dfe6ee"))
    s.append(txt(px + 16, py + 26, "供电路径上的三次「掉压」", 12, "#1a2430", weight="650"))

    # 封装盒
    s.append(f'<rect x="{px + 30}" y="{py + 46}" width="96" height="38" rx="4" fill="#e8eef5" stroke="#9aa9b8"/>')
    s.append(txt(px + 78, py + 63, "封装 / 焊球", 9.5, "#5b7089", "middle"))
    s.append(txt(px + 78, py + 78, "1.100 V", 10.5, "#157a5b", "middle", mono=True, weight="700"))

    # 竖向电流脊线：从封装一路往下，每段打个节点
    spine_x = px + 78
    segs = [
        ("Source", "焊球 → 芯片内第一个 PG 点", "20 mV", "#d9534f", "1.080 V", "剩 35 mV"),
        ("Global", "Ring / Stripe → 区域分配点", "20 mV", "#d9901e", "1.060 V", "剩 15 mV"),
        ("Local", "Follow Pin → 单元电源脚", "15 mV", "#2f7fd0", "1.045 V", "剩 0 mV"),
    ]
    seg_top = py + 46
    seg_bot = py + 46 + 2 * 84 + 46
    s.append(f'<line x1="{spine_x}" y1="{seg_top + 38}" x2="{spine_x}" y2="{seg_bot}" '
             f'stroke="#9aa9b8" stroke-width="1.6"/>')

    for i, (name, desc, dv, col, volt, left) in enumerate(segs):
        y = py + 46 + i * 84
        # 脊线节点
        s.append(f'<circle cx="{spine_x}" cy="{y + 44}" r="4" fill="{col}"/>')
        # 电压值贴在脊线左侧（放在节点下方，避开上面的封装盒）
        s.append(txt(spine_x - 10, y + 60, volt, 10, col, "end", mono=True, weight="700"))
        # 段落盒
        bx2 = px + 132
        s.append(f'<rect x="{bx2}" y="{y + 10}" width="230" height="38" rx="5" fill="{col}" opacity=".12" stroke="{col}"/>')
        s.append(txt(bx2 + 12, y + 27, name + " Drop", 11.5, col, weight="650"))
        s.append(txt(bx2 + 12, y + 41, desc, 8.5, "#6b7f99"))
        # 该段压降
        s.append(f'<rect x="{bx2 + 242}" y="{y + 10}" width="62" height="38" rx="5" fill="#fff" stroke="{col}"/>')
        s.append(txt(bx2 + 273, y + 34, dv, 11, col, "middle", mono=True, weight="700"))
        s.append(txt(bx2 + 312, y + 28, "预算消耗", 8.5, "#8a9cb2"))
        s.append(txt(bx2 + 312, y + 40, left, 8.5, "#8a9cb2"))

    # 汇总结论
    s.append(f'<rect x="{px + 30}" y="{py + 352}" width="500" height="30" rx="4" fill="#eaf8f2" stroke="#b6e0d0"/>')
    s.append(txt(px + 44, py + 372, "20 + 20 + 15 = 55 mV　三段之和必须等于总预算，多一分都不行", 10.5, "#157a5b", mono=True))

    # 右侧：柱状分配
    rb = 640
    s.append(card(rb, 86, 450, 210, "#ffffff", "#dfe6ee"))
    s.append(txt(rb + 16, 112, "每段占预算的比例（本课示例）", 12, "#1a2430", weight="650"))
    bars = [("Source", 36, "#d9534f", "20/55"), ("Global", 36, "#d9901e", "20/55"), ("Local", 27, "#2f7fd0", "15/55")]
    for i, (name, pct, col, frac) in enumerate(bars):
        y = 132 + i * 48
        s.append(txt(rb + 16, y + 14, name, 10.5, "#3d4d5f"))
        s.append(f'<rect x="{rb + 84}" y="{y}" width="252" height="20" rx="3" fill="#f1f5f9"/>')
        s.append(f'<rect x="{rb + 84}" y="{y}" width="{252 * pct / 100:.0f}" height="20" rx="3" fill="{col}" opacity=".85"/>')
        s.append(txt(rb + 342, y + 14, frac, 9.5, col, mono=True, weight="600"))

    s.append(card(rb, 312, 450, 170, "#fdf6e6", "#edd9a8"))
    s.append(txt(rb + 16, 338, "哪一段超了，责任在谁", 12, "#96660f", weight="650"))
    for i, (k, v) in enumerate([("Source 超", "封装 / 焊盘数量问题，芯片内加宽救不回来"),
                                ("Global 超", "Powerplan 的 Stripe 不够宽或绕太远"),
                                ("Local 超", "单元太密 / Follow Pin 不足，Placement 协同")]):
        s.append(txt(rb + 16, 362 + i * 26, k, 10.5, "#1a2430", mono=True, weight="600"))
        s.append(txt(rb + 92, 362 + i * 26, v, 10, "#6b7f99"))
    s.append(txt(rb + 16, 462, "★ 定预算时就要想清楚：这一段归我管吗？", 10, "#b4531a"))

    s.append(card(rb, 494, 450, 0, "#fff", "#fff"))
    add("pg-ir-segments", W, H,
        "三段压降预算。左边是电压沿供电路径累积下降的过程，右边是每段占预算的比例与责任归属。"
        "关键判断：如果 Source 一段就吃掉大半预算，说明要改封装方案，而不是在芯片里拼命加宽。", "".join(s))


# ================================================================ 4 宽度反推
def fig_width():
    W, H = 1120, 470
    s = head(W, H,
             "从「允许掉 20 mV」倒推出「Stripe 至少要 2.5 μm」",
             "这是本课最实用的一步。宽度不是看着够粗就行，它有一个由预算算出来的下限。")

    # 公式推导区
    bx, by = 40, 80
    s.append(card(bx, by, 548, 240, "#fbfcfe", "#dfe6ee"))
    s.append(txt(bx + 16, by + 26, "两步推导", 12, "#1a2430", weight="650"))

    rows = [
        ("第 1 步", "R_allow = ΔV / I", "0.020 V / 1.25 A", "= 16 mΩ", "#d9901e"),
        ("第 2 步", "W = R_sheet × L / R_allow", "0.05 × 800 / 16", "= 2.5 μm", "#18a07a"),
    ]
    for i, (tag, f1, f2, res, col) in enumerate(rows):
        y = by + 52 + i * 84
        s.append(txt(bx + 16, y + 14, tag, 10, "#8a9cb2", mono=True))
        s.append(txt(bx + 16, y + 38, f1, 12.5, col, mono=True, weight="650"))
        s.append(txt(bx + 40, y + 62, f2, 10.5, "#5b7089", mono=True))
        s.append(f'<rect x="{bx + 356}" y="{y + 20}" width="160" height="34" rx="5" fill="{col}" opacity=".12" stroke="{col}"/>')
        s.append(txt(bx + 436, y + 43, res, 13, col, "middle", mono=True, weight="700"))
        if i == 0:
            s.append(f'<line x1="{bx + 16}" y1="{y + 74}" x2="{bx + 532}" y2="{y + 74}" stroke="#e6edf5"/>')

    s.append(txt(bx + 16, by + 218, "参数来源：ΔV = Global 段预算 20 mV；I = 峰值 1.25 A；", 9.5, "#6b7f99"))
    s.append(txt(bx + 16, by + 234, "R_sheet = PDK 主干层方块电阻 0.05 Ω/□；L = 最长供电路径 800 μm。", 9.5, "#6b7f99"))

    # 右侧：敏感性
    rx = 612
    s.append(card(rx, 80, 478, 240, "#ffffff", "#dfe6ee"))
    s.append(txt(rx + 16, 106, "五个参数谁在推着宽度往上走", 12, "#1a2430", weight="650"))
    items = [("ΔV 预算 ↑", "允许更窄", "#157a5b", "↑"),
             ("电流 I ↑", "必须更宽", "#b3382f", "↑"),
             ("路径长度 L ↑", "必须更宽", "#b3382f", "↑"),
             ("R_sheet ↓", "允许更窄", "#157a5b", "↓"),
             ("R_allow ↑", "允许更窄", "#157a5b", "↓")]
    for i, (k, v, col, dirn) in enumerate(items):
        y = 128 + i * 36
        s.append(f'<rect x="{rx + 16}" y="{y}" width="446" height="28" rx="4" fill="#f8fafc"/>')
        s.append(txt(rx + 28, y + 19, k, 10.5, "#1a2430", mono=True))
        s.append(txt(rx + 250, y + 19, "宽度 " + dirn, 10, col, mono=True, weight="600"))
        s.append(txt(rx + 316, y + 19, v, 10, col))

    # 底部：算错会怎样
    s.append(card(40, 336, 1050, 108, "#fdeeec", "#efc5c1"))
    s.append(txt(56, 362, "算出来 2.5 μm，实际只画了 1 μm 会怎样", 12, "#b3382f", weight="650"))
    s.append(txt(56, 388, "电阻变成 2.5 倍 → 同样电流下这 0.02 V 预算被吃成 0.05 V → 相邻的 Local 段没有余量 → 单元端电压不足 → 时序变慢甚至功能失效。",
                 10.5, "#7a4038"))
    s.append(txt(56, 414, "更麻烦的是：这时候时序报告只会显示「变差了」，不会告诉你「是因为 PG 不够宽」。这就是先算预算的价值——它让问题有归因。",
                 10.5, "#7a4038"))
    s.append(txt(56, 436, "★ 单位统一：L 用 μm、R_sheet 用 Ω/□，算出的 W 就是 μm。混用 mil / nm 是最常见的算错原因。", 9.5, "#b4531a"))

    add("pg-width", W, H,
        "由压降预算反推金属宽度。左上是两步推导（先算允许电阻，再算最小宽度），右上是五个参数对宽度的影响方向，"
        "底部是「算错会怎样」——注意这个错误在时序报告里不会直接暴露。", "".join(s))


# ================================================================ 5 EM 与 Via
def fig_via_em():
    W, H = 1120, 470
    s = head(W, H,
             "IR 只看电压够不够，EM 看金属会不会被电流慢慢搬走",
             "两个独立约束。很多项目 IR 通过、EM 报错，就是因为只算了压降，没算电流密度。")

    # 左：Via 阵列
    lx, ly = 40, 84
    s.append(card(lx, ly, 500, 250, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, ly + 26, "一条 Stripe 要过 0.5 mA，单孔只允许 0.15 mA", 11.5, "#1a2430", weight="650"))

    # 金属条
    s.append(f'<rect x="{lx + 30}" y="{ly + 56}" width="440" height="52" rx="4" fill="#d9901e" opacity=".22" stroke="#d9901e"/>')
    s.append(txt(lx + 34, ly + 50, "M5 Stripe（上层，宽）", 9, "#96660f", mono=True))
    s.append(f'<rect x="{lx + 30}" y="{ly + 140}" width="440" height="40" rx="4" fill="#2f7fd0" opacity=".18" stroke="#2f7fd0"/>')
    s.append(txt(lx + 34, ly + 194, "M4 Stripe（下层）", 9, "#1d6fb8", mono=True))

    # via
    for i in range(6):
        vx = lx + 78 + i * 66
        s.append(f'<rect x="{vx}" y="{ly + 104}" width="22" height="40" rx="2" fill="#b4531a" opacity=".75"/>')

    s.append(txt(lx + 250, ly + 232, "N = 0.5 / 0.15 = 3.3 → 至少 4 个，留余量取 5～6 个", 10, "#b4531a", "middle", mono=True, weight="600"))

    # 右上：电流密度
    rx = 564
    s.append(card(rx, 84, 526, 128, "#ffffff", "#dfe6ee"))
    s.append(txt(rx + 16, 110, "电流密度的两种算法", 11.5, "#1a2430", weight="650"))
    s.append(txt(rx + 16, 136, "J = I / A", 12, "#7a5cd6", mono=True, weight="650"))
    s.append(txt(rx + 120, 136, "A = 宽度 × 厚度（金属）", 10, "#6b7f99"))
    s.append(txt(rx + 16, 160, "N_via = I / I_per_via", 12, "#d9534f", mono=True, weight="650"))
    s.append(txt(rx + 190, 160, "I_per_via 查 PDK EM 表", 10, "#6b7f99"))
    s.append(txt(rx + 16, 190, "结论：加宽金属解决金属 EM，加孔数解决 Via EM，两件事不能互相替代。", 10, "#b4531a"))

    # 右下：影响因素（单列 5 行，避免两列错位）
    s.append(card(rx, 222, 526, 120, "#f3f8fe", "#bcd7f0"))
    s.append(txt(rx + 16, 246, "让 Via 数量往上涨的五个因素", 11.5, "#1d6fb8", weight="650"))
    for i, ln in enumerate(["① 电流越大 → 孔要越多",
                            "② 走线越窄 → Via Array 没空间，得先加宽 Stripe",
                            "③ 温度越高 → EM 限值更严",
                            "④ 占空比越高 → 等效平均电流更大",
                            "⑤ 跨多层 Via Stack → 每一层都要单独核算"]):
        s.append(txt(rx + 18, 268 + i * 15, ln, 9.5, "#3d4d5f"))

    # 底部：双约束检查表
    s.append(card(40, 356, 1050, 104, "#fdf6e6", "#edd9a8"))
    s.append(txt(56, 382, "两条约束必须同时过", 12, "#96660f", weight="650"))
    cols = [("IR Drop", "电压够不够", "ΔV = I × R", "静态 + 动态都要看"), ("EM", "金属可靠性", "J = I / A", "金属 + Via 分开算")]
    for i, (a, b, c, d) in enumerate(cols):
        x = 56 + i * 520
        s.append(txt(x, 408, a, 11, "#1a2430", mono=True, weight="700"))
        s.append(txt(x + 76, 408, b, 10, "#6b7f99"))
        s.append(txt(x + 168, 408, c, 10, "#b4531a", mono=True))
        s.append(txt(x, 432, "→ " + d, 9.5, "#8a9cb2"))

    add("pg-via-em", W, H,
        "EM 与 Via 数量。左上是一条 Stripe 上打 6 个 Via 的示意（单孔载流不足时必须并联多孔），"
        "右上给出两个公式，底部强调 IR 和 EM 是两个独立约束，必须同时通过。", "".join(s))


# ================================================================ 6 占用率
def fig_occupancy():
    W, H = 1120, 484
    s = head(W, H,
             "PG 画得越宽越密，信号就越没地方走",
             "PG 占的是布线轨道，而轨道总数是固定的。同一层能走 100 条线，PG 拿走 8 条，信号只剩 92 条。")

    # 左：轨道占用示意
    lx, ly, lw = 40, 84, 520
    s.append(card(lx, ly, lw, 322, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, ly + 26, "同一层金属的轨道分配（横向 20 条 Track）", 11.5, "#1a2430", weight="650"))

    track_y0 = ly + 46
    pg_idx = {2, 3, 10, 11}
    for i in range(20):
        y = track_y0 + i * 11
        if i in pg_idx:
            s.append(f'<rect x="{lx + 30}" y="{y}" width="{lw - 60}" height="6" rx="1" fill="#e07a5f" opacity=".9"/>')
        else:
            s.append(f'<rect x="{lx + 30}" y="{y}" width="{lw - 60}" height="6" rx="1" fill="#2f7fd0" opacity=".32"/>')

    # 图例放在轨道下方，留出 16px 间距
    leg_y = track_y0 + 20 * 11 + 12
    s.append(f'<rect x="{lx + 30}" y="{leg_y}" width="10" height="10" rx="2" fill="#e07a5f" opacity=".9"/>')
    s.append(txt(lx + 46, leg_y + 9, "PG 条带（4 条 / 20 条 = 20%）", 9.5, "#6b7f99"))
    s.append(f'<rect x="{lx + 250}" y="{leg_y}" width="10" height="10" rx="2" fill="#2f7fd0" opacity=".32"/>')
    s.append(txt(lx + 266, leg_y + 9, "可用信号轨道（16 条）", 9.5, "#6b7f99"))
    s.append(txt(lx + 30, leg_y + 32, "★ 为看清效果，这里把 PG 画成 20%（夸张值）；正文手算的 8% 才是真实量级。",
                 9, "#b4531a"))

    # 右：占用率对照表
    rx = 584
    s.append(card(rx, 84, 506, 132, "#ffffff", "#dfe6ee"))
    s.append(txt(rx + 16, 110, "手算：Core 宽 1000 μm，20 组 VDD/VSS，每条 2 μm", 11, "#1a2430", weight="650"))
    s.append(txt(rx + 16, 140, "PG 占用 = 20 × 2 × 2 / 1000 = 8%", 13, "#d9901e", mono=True, weight="700"))
    s.append(txt(rx + 16, 168, "信号可用 = 100% − 8% = 92%", 11, "#1d6fb8", mono=True))
    s.append(txt(rx + 16, 194, "注意：这是「单层平均值」。局部可能 20%，平均只有 8%——所以要看分布，不只看总数。", 9.5, "#6b7f99"))

    # 分档
    s.append(card(rx, 228, 506, 156, "#ffffff", "#dfe6ee"))
    s.append(txt(rx + 16, 254, "占用率分档（教学参考，不是 40nm 通过标准）", 11, "#1a2430", weight="650"))
    tiers = [("< 5%", "PG 很轻，信号资源充裕", "复查供电是否够", "#157a5b"),
             ("5%～10%", "常见范围", "正常", "#1d6fb8"),
             ("10%～15%", "偏重", "查局部拥塞与通道", "#96660f"),
             ("> 15%", "很重", "考虑换更高层 / 减密度", "#b3382f")]
    for i, (r, m, adv, col) in enumerate(tiers):
        y = 274 + i * 26
        s.append(f'<rect x="{rx + 16}" y="{y}" width="64" height="20" rx="3" fill="{col}" opacity=".12" stroke="{col}"/>')
        s.append(txt(rx + 48, y + 14, r, 9.5, col, "middle", mono=True, weight="700"))
        s.append(txt(rx + 92, y + 14, m, 9.5, "#3d4d5f"))
        s.append(txt(rx + 268, y + 14, adv, 9.5, "#6b7f99"))

    # 底部：三个隐性代价
    s.append(card(40, 424, 1050, 44, "#fdeeec", "#efc5c1"))
    s.append(txt(56, 446, "三个容易被忽略的代价：信号层成障碍被迫绕线（线长↑延迟↑）　·　Via 处占用上下层影响 Pin Access　·　Macro 附近压缩通道让宏间布线变难",
                 10, "#7a4038"))

    add("pg-occupancy", W, H,
        "PG 对信号轨道的占用。左边是 20 条轨道里被 PG 拿走 4 条的样子，右上给出 8% 的手算过程，"
        "右下是占用率分档与建议，底部是三个容易被忽略的隐性代价。", "".join(s))


# ================================================================ 7 reportPG 解读
def fig_report_pg():
    W, H = 1120, 476
    s = head(W, H,
             "reportPG 的输出怎么读：三个数字决定要不要改",
             "工具不会告诉你「够不够」，它只告诉你「现在是多少」。判断仍要靠你自己对着预算表比。")

    # 报告框
    rx, ry, rw = 40, 80, 620
    s.append(card(rx, ry, rw, 292, "#ffffff", "#dfe6ee"))
    s.append(f'<rect x="{rx}" y="{ry}" width="{rw}" height="26" fill="#eef3f9"/>')
    s.append(txt(rx + 10, ry + 18, "innovus> reportPG -structure -file reports/pg_structure.rpt", 10, "#42566b", mono=True))

    lines = [
        ("#---- Power Grid Structure Summary ----", "#8a9cb2", 400),
        ("Layer      Type       Width    Space   Count    ", "#6b7f99", 700),
        ("M5         Stripe     2.50     12.00     40      ", "#22303f", 400),
        ("M6         Stripe     3.00     15.00     20      ", "#22303f", 400),
        ("M7         Ring       4.00      2.00      4      ", "#22303f", 400),
        ("M4         FollowPin  0.30      0.30    1240     ", "#22303f", 400),
        ("", "#000", 400),
        ("Total PG Wirelength : 18.4 mm", "#157a5b", 600),
        ("Total Via Count     : 6120", "#157a5b", 600),
        ("PG Area Ratio (M5)  : 8.0 %", "#b4531a", 700),
        ("", "#000", 400),
        ("#---- Connectivity Check ----", "#8a9cb2", 400),
        ("*WARN: 118 floating via at stripe cross point", "#c0392b", 600),
    ]
    y = ry + 48
    for t, col, wt in lines:
        s.append(txt(rx + 12, y, t, 10, col, mono=True, weight=str(wt)))
        y += 18.5

    # 右侧逐项解读
    ax = 684
    notes = [("Width", "和预算算出的最小宽度比：算出来要 2.5 μm，这里是 2.50，刚好达标但没余量。", "#2f7fd0"),
             ("Count / Space", "密度。Count 40 条、Space 12 μm，两者一起决定条带总数能不能覆盖整个 Core。", "#2f7fd0"),
             ("Via Count", "和 EM 算出的需求比。总孔数够不代表每条 Stripe 都够，要按网看。", "#d9534f"),
             ("PG Area Ratio", "占用率。8% 落在「常见范围」，但如果局部有 20% 的热点，平均值会骗人。", "#d9901e"),
             ("WARN floating via", "交叉点没打满 Via，是最常见的 IR 超标原因。见下面那条。", "#b3382f")]
    yy = 80
    for name, desc, col in notes:
        ls = wrap_cn(desc, 36)              # 396-24=372px，9.5px 中文约 36 字/行
        bh = 30 + len(ls) * 16
        s.append(f'<rect x="{ax}" y="{yy}" width="396" height="{bh}" rx="5" fill="#fbfcfe" stroke="{col}"/>')
        s.append(f'<rect x="{ax}" y="{yy}" width="3" height="{bh}" rx="1.5" fill="{col}"/>')
        s.append(txt(ax + 12, yy + 19, name, 10.5, col, mono=True, weight="700"))
        for i, ln in enumerate(ls):
            s.append(txt(ax + 12, yy + 37 + i * 16, ln, 9.5, "#5b7089"))
        yy += bh + 7

    # 底部命令表（放在最下方，避开右侧注释）
    s.append(card(40, 396, 1050, 58, "#f3f8fe", "#bcd7f0"))
    s.append(txt(56, 420, "三条命令的分工", 11, "#1d6fb8", weight="650"))
    s.append(txt(56, 440, "reportPG -structure → 几何参数（宽/间距/条数）　　reportPG -net → 指定网络的线长与孔数　　analyze_power_plan -rail → 早期 IR 估算（不能当签核）",
                 9.5, "#3d4d5f"))

    add("pg-report", W, H,
        "reportPG 输出的逐项解读。左边是真实的报告格式，右边解释 Width、Via Count、PG Area Ratio 各要和预算表的哪一格对账。"
        "最后那条浮动 Via 告警是 IR 超标最常见的根因。", "".join(s))


# ================================================================ 8 核算表
def fig_sheet():
    W, H = 1120, 590
    s = head(W, H,
             "一页纸的 PG 供电核算表：所有假设都写下来",
             "这张表最大的价值不是算得准，而是出问题的时候能查到是哪一步估错了。每次改 PG 方案就重填一遍。")

    cols = [("步骤", 52), ("项目", 250), ("数值", 150), ("来源 / 算法", 340), ("复核", 100)]
    x0, y0 = 40, 84

    # 表头
    s.append(f'<rect x="{x0}" y="{y0}" width="1040" height="30" rx="5" fill="#eef3f9"/>')
    cx = x0 + 12
    for name, w in cols:
        s.append(txt(cx, y0 + 20, name, 10.5, "#42566b", weight="700"))
        cx += w

    rows = [
        ("1", "总功耗 P_total", "0.55 W", "综合后功耗报告", ""),
        ("2", "供电电压 V_dd", "1.10 V", "项目规范", ""),
        ("3", "平均电流 I_avg", "0.50 A", "P / V", ""),
        ("4", "峰值系数 K", "2.5", "VCD / Vectorless", "估算"),
        ("5", "峰值电流 I_peak", "1.25 A", "I_avg × K", ""),
        ("6", "允许压降比例", "5 %", "Foundry / 项目规范", ""),
        ("7", "总压降预算 ΔV", "55 mV", "V × 5%", ""),
        ("8", "Source 段预算", "20 mV", "分配（含封装评估）", "分配"),
        ("9", "Global 段预算", "20 mV", "分配", "分配"),
        ("10", "Local 段预算", "15 mV", "分配", "分配"),
        ("11", "Global 允许电阻", "16 mΩ", "ΔV_seg / I_peak", ""),
        ("12", "主干层 R_sheet", "0.05 Ω/□", "PDK", ""),
        ("13", "最长供电路径 L", "800 μm", "Floorplan 量取", ""),
        ("14", "需要的最小宽度", "2.5 μm", "R_s × L / R_allow", ""),
        ("15", "单 Via 允许电流", "0.15 mA", "PDK EM 表", ""),
        ("16", "需要 Via 数量", "5 个", "I / I_via × 1.5 余量", "余量"),
        ("17", "PG 金属占用率", "8 %", "Σw / Core 宽", "估算"),
        ("18", "信号可用余量", "92 %", "100% − 占用", ""),
    ]
    yy = y0 + 34
    for i, (no, item, val, src, flag) in enumerate(rows):
        if i % 2 == 0:
            s.append(f'<rect x="{x0}" y="{yy - 4}" width="1040" height="24" fill="#fafcfe"/>')
        cx = x0 + 12
        s.append(txt(cx, yy + 12, no, 9.5, "#8a9cb2", mono=True))
        cx += cols[0][1]
        s.append(txt(cx, yy + 12, item, 10, "#1a2430"))
        cx += cols[1][1]
        s.append(txt(cx, yy + 12, val, 10, "#1d6fb8", mono=True, weight="600"))
        cx += cols[2][1]
        s.append(txt(cx, yy + 12, src, 9.5, "#6b7f99"))
        cx += cols[3][1]
        if flag:
            col = "#96660f" if flag in ("估算", "分配", "余量") else "#6b7f99"
            s.append(f'<rect x="{cx - 4}" y="{yy + 1}" width="44" height="16" rx="3" fill="{col}" opacity=".13"/>')
            s.append(txt(cx + 18, yy + 12, flag, 9, col, "middle"))
        yy += 24

    s.append(txt(40, yy + 22, "★ 只用「查表」的格子可以放心引用；标了「估算 / 分配 / 余量」的格子是人为假设，"
                               "后期 IR 超标时优先回头质疑这几格。", 10, "#b4531a"))

    add("pg-sheet", W, H,
        "PG 供电核算表填好的样子。18 行里真正「查表得来」的只有 V_dd、R_sheet、单孔载流这几格，"
        "其余都是计算或人为假设。把假设标出来，后期返工时才知道先怀疑哪一行。", "".join(s))


fig_budget_flow()
fig_current()
fig_ir_segments()
fig_width()
fig_via_em()
fig_occupancy()
fig_report_pg()
fig_sheet()

# ================================================================ 多电源域专题
def fig_pd_why():
    W, H = 1120, 420
    s = head(W, H,
             "为什么要多个电源域：三个被需求逼出来的理由",
             "如果全芯片同一个电压、同时开同时关，就不需要 UPF。每个域背后都得有一条说得出的需求。")

    items = [
        ("① 不同模块要不同电压", "CPU 核要 1.1 V 求性能，IO 只能 1.0 V",
         "全用 1.1 V：IO 超额耗电，长期可能击穿", "#2f7fd0",
         ["CPU  1.1 V", "IO   1.0 V"]),
        ("② 待机要省电", "待机时基带/屏/传感器全断，只留 RTC",
         "关不掉：待机从 μA 变 mA，续航腰斩", "#18a07a",
         ["计算域  断电", "AON 域  常开"]),
        ("③ 噪声要隔离", "模拟电路怕数字开关噪声灌进电源",
         "不隔离：数字噪声进模拟电源，精度全废", "#7a5cd6",
         ["数字域  独立 PG", "模拟域  独立 PG"]),
    ]
    for i, (title, scene, risk, col, diagram) in enumerate(items):
        x = 40 + i * 352
        s.append(card(x, 84, 330, 232))
        s.append(f'<rect x="{x}" y="{84}" width="330" height="4" rx="2" fill="{col}"/>')
        s.append(txt(x + 16, 112, title, 12, "#1a2430", weight="650"))
        s.append(txt(x + 16, 136, scene, 9.5, "#6b7f99"))

        # 小示意
        for j, d in enumerate(diagram):
            y = 156 + j * 30
            s.append(f'<rect x="{x + 16}" y="{y}" width="298" height="24" rx="4" fill="{col}" opacity=".12" stroke="{col}"/>')
            s.append(txt(x + 28, y + 16, d, 9.5, col, mono=True, weight="600"))

        s.append(txt(x + 16, 250, "不做会怎样：", 9, "#8a9cb2"))
        s.append(txt(x + 16, 268, risk, 9.5, "#b3382f"))
        s.append(txt(x + 16, 296, "★ 说不出理由的域就不该存在", 9, "#b4531a"))

    s.append(card(40, 336, 1050, 62, "#fdf6e6", "#edd9a8"))
    s.append(txt(56, 362, "域的代价：每多一个域，PG 网络多一组、边界单元多一批、验证多一轮", 11.5, "#96660f", weight="650"))
    s.append(txt(56, 384, "所以正确的顺序是「先问为什么要分」再「怎么分」。反过来先画域再找理由，最后往往发现某个域根本没必要，却已经把 PG 拆开了，改回去代价很大。",
                 10, "#6b7f99"))

    add("pg-pd-why", W, H,
        "多电源域的三个需求来源。每个域都要对应一条明确需求——说不出理由的域不该存在，"
        "因为每多一个域就多一组 PG、一批边界单元、一轮验证。", "".join(s))


def fig_pd_divide():
    W, H = 1120, 440
    s = head(W, H,
             "四种划分依据：同一颗芯片常常同时用到好几种",
             "实际项目里不会只用一种。按功能分大块，块内再按电压 / 功耗状态细分，是最常见的组合。")

    quads = [
        ("按功能", "CPU / GPU / 外设 / 存储", "#2f7fd0",
         "CPU、GPU、PERI、MEM 各成一个域",
         "逻辑清晰，但跨域信号线数量大",
         "先数跨域线，太多就合并域"),
        ("按电压", "1.1 V / 1.0 V / 1.8 V", "#18a07a",
         "不同电压必须放 Level Shifter",
         "同压可断只需要 Isolation",
         "判断关键：两侧电压是否相同"),
        ("按功耗状态", "常开 / 睡眠断 / 深睡断", "#d9901e",
         "核心是唤醒路径要设计清楚",
         "睡过去醒不来是最典型故障",
         "先画唤醒路径，再定域边界"),
        ("按噪声", "模拟 / 射频 / SerDes 独立", "#7a5cd6",
         "电源和地都要分开",
         "只在一个点（Star Point）相连",
         "地不分开，等于没做隔离"),
    ]
    for i, (name, sub, col, p1, p2, key) in enumerate(quads):
        cx = 40 + (i % 2) * 530
        cy = 82 + (i // 2) * 172
        s.append(card(cx, cy, 508, 154))
        s.append(f'<rect x="{cx}" y="{cy}" width="4" height="154" rx="2" fill="{col}"/>')
        s.append(txt(cx + 20, cy + 28, name, 12.5, col, weight="650"))
        s.append(txt(cx + 110, cy + 28, sub, 9.5, "#6b7f99", mono=True))
        s.append(f'<line x1="{cx + 20}" y1="{cy + 42}" x2="{cx + 488}" y2="{cy + 42}" stroke="#eef3f9"/>')
        s.append(txt(cx + 20, cy + 66, "· " + p1, 10, "#3d4d5f"))
        s.append(txt(cx + 20, cy + 88, "· " + p2, 10, "#3d4d5f"))
        s.append(f'<rect x="{cx + 14}" y="{cy + 104}" width="480" height="34" rx="4" fill="#fdf6e6" opacity=".8"/>')
        s.append(txt(cx + 24, cy + 126, "★ " + key, 9.5, "#96660f"))

    add("pg-pd-divide", W, H,
        "四种电源域划分依据。功能、电压、功耗状态、噪声常常同时使用；最关键的一条判断是"
        "「两侧电压是否相同」——同压可断只要 ISO，异压必须有 LS。", "".join(s))


def fig_pd_cells():
    W, H = 1120, 470
    s = head(W, H,
             "断电域边界上的三件保安：ISO、LS、Retention",
             "断电后信号会浮空，浮空电平灌进活着的域会让对方逻辑彻底错乱。这三类单元就是用来堵这个洞的。")

    # 左：域示意
    lx, ly = 40, 84
    s.append(card(lx, ly, 620, 300, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, ly + 26, "两个域 + 三种边界单元", 12, "#1a2430", weight="650"))

    # 域 A
    s.append(f'<rect x="{lx + 30}" y="{ly + 50}" width="230" height="150" rx="6" fill="#fdeeec" stroke="#efc5c1" stroke-width="1.4"/>')
    s.append(txt(lx + 44, ly + 72, "PD_CPU", 11, "#b3382f", mono=True, weight="700"))
    s.append(txt(lx + 44, ly + 90, "可断电 1.1 V", 9, "#8a6a66"))
    s.append(f'<rect x="{lx + 60}" y="{ly + 104}" width="60" height="32" rx="3" fill="#fff" stroke="#efc5c1"/>')
    s.append(txt(lx + 90, ly + 124, "RET", 9.5, "#b3382f", "middle", mono=True, weight="700"))
    s.append(txt(lx + 90, ly + 150, "保 1 bit", 8, "#8a6a66", "middle"))

    # 域 B
    s.append(f'<rect x="{lx + 360}" y="{ly + 50}" width="230" height="150" rx="6" fill="#eaf8f2" stroke="#b6e0d0" stroke-width="1.4"/>')
    s.append(txt(lx + 374, ly + 72, "PD_PERI", 11, "#157a5b", mono=True, weight="700"))
    s.append(txt(lx + 374, ly + 90, "常开 1.0 V", 9, "#5f7a70"))

    # 边界单元
    for j, (nm, col, desc) in enumerate([("ISO", "#d9534f", "钳 0/1"), ("LS", "#7a5cd6", "1.0↔1.1")]):
        y = ly + 76 + j * 66
        s.append(f'<rect x="{lx + 276}" y="{y}" width="68" height="52" rx="5" fill="#fff" stroke="{col}" stroke-width="1.6"/>')
        s.append(txt(lx + 310, y + 24, nm, 11, col, "middle", mono=True, weight="700"))
        s.append(txt(lx + 310, y + 42, desc, 8.5, col, "middle", mono=True))

    # 连线
    s.append(f'<line x1="{lx + 260}" y1="{ly + 110}" x2="{lx + 276}" y2="{ly + 102}" stroke="#9aa9b8" stroke-width="1.4"/>')
    s.append(f'<line x1="{lx + 344}" y1="{ly + 102}" x2="{lx + 360}" y2="{ly + 110}" stroke="#9aa9b8" stroke-width="1.4"/>')
    s.append(f'<line x1="{lx + 260}" y1="{ly + 150}" x2="{lx + 276}" y2="{ly + 168}" stroke="#9aa9b8" stroke-width="1.4"/>')
    s.append(f'<line x1="{lx + 344}" y1="{ly + 168}" x2="{lx + 360}" y2="{ly + 150}" stroke="#9aa9b8" stroke-width="1.4"/>')

    # 常开供电标注
    s.append(f'<rect x="{lx + 30}" y="{ly + 222}" width="560" height="30" rx="4" fill="#fdf6e6" stroke="#edd9a8"/>')
    s.append(txt(lx + 44, ly + 242, "★ ISO 的电源必须来自常开域（VDD_AON）；接到被断域就等于没放", 9.5, "#96660f"))

    s.append(f'<rect x="{lx + 30}" y="{ly + 262}" width="560" height="30" rx="4" fill="#f3f8fe" stroke="#bcd7f0"/>')
    s.append(txt(lx + 44, ly + 282, "★ LS 是双电源单元：输入侧接源域、输出侧接目标域，版图上两侧都要接到电", 9.5, "#1d6fb8"))

    # 右侧：三单元说明
    rx = 676
    for j, (nm, col, when, power) in enumerate([
        ("Isolation", "#d9534f", "断电域有信号送出到活着的域", "常开电源（VDD_AON）"),
        ("Level Shifter", "#7a5cd6", "跨域两侧电压不同", "双电源（两侧各一）"),
        ("Retention", "#d9901e", "断电后必须保持寄存器值", "主电源 + 常开电源"),
    ]):
        y = 84 + j * 106
        s.append(card(rx, y, 404, 94))
        s.append(f'<rect x="{rx}" y="{y}" width="4" height="94" rx="2" fill="{col}"/>')
        s.append(txt(rx + 18, y + 24, nm, 11.5, col, weight="650"))
        s.append(txt(rx + 18, y + 48, "什么时候必须放", 8.5, "#8a9cb2"))
        s.append(txt(rx + 18, y + 64, when, 9.5, "#3d4d5f"))
        s.append(txt(rx + 18, y + 82, "供电：" + power, 9, "#b4531a"))

    s.append(card(40, 396, 1050, 0, "#fff", "#fff"))
    add("pg-pd-cells", W, H,
        "三种边界单元。左边是断电域、常开域与 ISO / LS / RET 的摆放关系；右边是每个单元「什么时候必须放」"
        "和「电源怎么接」。ISO 供电接错是最常见的致命错误。", "".join(s))


def fig_pd_upf():
    W, H = 1120, 470
    s = head(W, H,
             "UPF 在后端流程里的位置：它不是后端写的",
             "UPF 由低功耗设计者写，后端负责读进来、验证工具理解正确、检查插入是否正确。改 UPF 要退回设计者。")

    # 流程链
    stages = [("架构设计", "定域与策略", "#2f7fd0"), ("写 UPF", "低功耗设计者", "#7a5cd6"),
              ("综合", "插入 ISO/LS/RET", "#18a07a"), ("后端", "验证 + 多域 PG", "#d9901e"),
              ("仿真", "断电行为验证", "#e07a5f"), ("签核", "电源网络检查", "#4d7fa8")]
    x0 = 40
    for i, (nm, sub, col) in enumerate(stages):
        x = x0 + i * 176
        s.append(card(x, 84, 158, 82))
        s.append(f'<rect x="{x}" y="{84}" width="158" height="4" rx="2" fill="{col}"/>')
        s.append(txt(x + 79, 112, nm, 11.5, "#1a2430", "middle", weight="650"))
        s.append(txt(x + 79, 136, sub, 8.5, "#6b7f99", "middle"))
        s.append(txt(x + 79, 154, "读 UPF", 8, col, "middle", mono=True))
        if i < len(stages) - 1:
            s.append(arrow(x + 159, 125, x + 174, 125))

    # 命令块
    s.append(card(40, 190, 512, 186, "#ffffff", "#dfe6ee"))
    s.append(f'<rect x="40" y="190" width="512" height="24" fill="#eef3f9"/>')
    s.append(txt(52, 207, "UPF 里的四类核心命令（示意）", 10, "#42566b", weight="600"))
    code = [
        ("create_power_domain PD_CPU -elements {u_cpu}", "#1d6fb8"),
        ("create_supply_net VDD_CPU", "#1d6fb8"),
        ("create_power_switch sw_cpu ...", "#b4531a"),
        ("set_isolation iso_cpu -clamp_value 0", "#7a5cd6"),
        ("set_level_shifter ls_cpu -rule both", "#7a5cd6"),
    ]
    for i, (c, col) in enumerate(code):
        s.append(txt(52, 238 + i * 24, c, 9.5, col, mono=True))

    # 右侧：谁负责什么
    s.append(card(572, 190, 508, 186, "#fbfcfe", "#dfe6ee"))
    s.append(txt(588, 216, "谁负责 UPF 的哪一段", 11.5, "#1a2430", weight="650"))
    rows = [("架构 / 系统", "写 UPF，定义域与策略", "#7a5cd6"),
            ("综合工程师", "读 UPF，插入边界单元", "#18a07a"),
            ("后端（你）", "读 UPF，验证 + 规划多域 PG", "#d9901e"),
            ("验证工程师", "用 UPF 跑断电仿真", "#e07a5f")]
    for i, (who, what, col) in enumerate(rows):
        y = 236 + i * 32
        s.append(f'<rect x="{588}" y="{y}" width="476" height="26" rx="3" fill="#fff"/>')
        s.append(f'<rect x="{588}" y="{y}" width="3" height="26" fill="{col}"/>')
        s.append(txt(602, y + 17, who, 9.5, col, mono=True, weight="700"))
        s.append(txt(700, y + 17, what, 9.5, "#3d4d5f"))

    # 铁律
    s.append(card(40, 390, 1040, 68, "#fdeeec", "#efc5c1"))
    s.append(txt(56, 414, "铁律：UPF 本身写错了，后端改不了也不该改", 12, "#b3382f", weight="650"))
    s.append(txt(56, 438, "后端私自改 UPF 是最危险的操作之一——改了之后仿真、签核、RTL 验证全部基于不同版本，出了问题无法定位。发现 UPF 问题应当退回设计者，走变更流程重出一版。",
                 10, "#7a4038"))

    add("pg-pd-upf", W, H,
        "UPF 在流程中的位置与四类核心命令。UPF 从架构阶段产生，综合、后端、仿真、签核都要读它——"
        "所以它一旦写错，影响的是整条链，这也是后端不能私自修改的原因。", "".join(s))


def fig_pd_pgdiff():
    W, H = 1120, 500
    s = head(W, H,
             "多域 PG 与单域的本质差异：网络从 1 组变成 N 组",
             "单域只需规划一个 VDD + 一个 VSS；多域要规划互不相通的一组网络，且不能意外短接。")

    # 左：单域
    s.append(card(40, 84, 500, 226, "#fbfcfe", "#dfe6ee"))
    s.append(txt(56, 110, "单域：1 组网络", 12, "#1a2430", weight="650"))
    # 芯片框
    s.append(f'<rect x="{66}" y="{126}" width="448" height="160" rx="5" fill="#16273a"/>')
    # ring
    s.append(f'<rect x="{80}" y="{140}" width="420" height="132" fill="none" stroke="#e07a5f" stroke-width="4"/>')
    # stripes
    for i in range(6):
        s.append(f'<rect x="{112 + i * 62}" y="{144}" width="4" height="124" fill="rgba(214,120,80,.6)"/>')
    s.append(txt(290, 216, "全片一个 VDD / 一个 VSS", 10, "#d6e5f3", "middle", mono=True))
    s.append(txt(290, 236, "Stripe 可以一路通到底", 9, "#9fb4c9", "middle"))

    # 右：多域
    rx = 576
    s.append(card(rx, 84, 504, 226, "#fbfcfe", "#dfe6ee"))
    s.append(txt(rx + 16, 110, "三域：3 组网络，边界不能通", 12, "#1a2430", weight="650"))
    s.append(f'<rect x="{rx + 26}" y="{126}" width="452" height="160" rx="5" fill="#16273a"/>')
    # 三域
    doms = [("PD_CPU", rx + 34, 134, 200, 144, "#e07a5f"),
            ("PD_PERI", rx + 240, 134, 130, 68, "#18a07a"),
            ("PD_AON", rx + 240, 208, 130, 70, "#d9901e")]
    for nm, x, y, w, h, col in doms:
        s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="none" stroke="{col}" stroke-width="2.4"/>')
    # 域内 stripe：每域各自独立，绝不跨域边界
    for i in range(3):                      # PD_CPU 内部
        s.append(f'<rect x="{rx + 60 + i * 56}" y="{142}" width="3" height="128" fill="rgba(214,120,80,.55)"/>')
    for i in range(2):                      # PD_PERI 内部（只在上半区）
        s.append(f'<rect x="{rx + 258 + i * 44}" y="{140}" width="3" height="56" fill="rgba(24,160,122,.7)"/>')
    for i in range(2):                      # PD_AON 内部（只在下半区）
        s.append(f'<rect x="{rx + 258 + i * 44}" y="{214}" width="3" height="58" fill="rgba(217,144,30,.75)"/>')

    # 域名重新贴到各自框的左上角，避免被条带压住
    for nm, x, y, w, h, col in doms:
        s.append(txt(x + 8, y + 16, nm, 9, col, "start", mono=True, weight="700"))
    # 开关
    s.append(f'<rect x="{rx + 396}" y="{152}" width="56" height="26" rx="3" fill="#fff" stroke="#d9534f"/>')
    s.append(txt(rx + 424, 169, "SW", 9, "#b3382f", "middle", mono=True, weight="700"))
    s.append(txt(rx + 424, 190, "控制来自 AON", 7.5, "#b3382f", "middle"))

    # 底部三原则
    s.append(card(40, 322, 1040, 152, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 348, "多域 PG 的三条规划原则", 12, "#1a2430", weight="650"))
    pr = [("① 域边界先行", "先在 floorplan 上画出域边界，再画 PG", "边界不清就画 PG，必然串域"),
          ("② 常开域优先", "先把 ALWAYS_ON 域的 PG 画好画足", "它要给 ISO / RET 供电，断了全完"),
          ("③ 开关留位", "电源开关单元周围留出布线空间", "开关要接控制信号，空间不够接不进来")]
    for i, (a, b, c) in enumerate(pr):
        x = 56 + i * 344
        s.append(f'<rect x="{x}" y="{366}" width="320" height="92" rx="5" fill="#f8fafc"/>')
        s.append(txt(x + 14, 390, a, 10.5, "#1d6fb8", weight="700"))
        s.append(txt(x + 14, 414, b, 9.5, "#3d4d5f"))
        s.append(txt(x + 14, 438, "→ " + c, 9, "#b3382f"))

    add("pg-pd-pgdiff", W, H,
        "单域与三域的 PG 结构对比。单域的 Stripe 可以一路通到底；多域的 Stripe 必须在域边界停下，"
        "否则会把两个本该隔离的网络短接——而这个错误在版图上看不出来，只能靠 LVS 查。", "".join(s))


def fig_pd_pitfalls():
    W, H = 1120, 460
    s = head(W, H,
             "四个高频坑：每一个都能让芯片回来重做",
             "多电源域的问题有个共同特点——仿真可能通过，硅片上才发现。所以必须在 Powerplan 阶段用工具查。")

    pits = [
        ("① ISO 电源接错", "断电仿真时输出乱跳", "ISO 接到被断的域上，域断电时自己也死了",
         "查 ISO 的 supply net 是否指向常开域", "#d9534f"),
        ("② LS 缺一侧电源", "LVS 报 LS 单元电源未连接", "版图上 LS 只连了一个 VDD，另一侧悬空",
         "PG 规划时给 LS 位置预留双电源接入", "#7a5cd6"),
        ("③ Stripe 跨域短接", "LVS 报两个独立网络短路", "Stripe 画太长穿过域边界，端点搭上了",
         "先定边界再画 PG；用连通性检查验证", "#d9901e"),
        ("④ 开关数量不足", "域内 IR Drop 超标", "只按稳态电流算，没算开启时的浪涌",
         "按峰值 + 余量算，且开关分散布置", "#e07a5f"),
    ]
    for i, (nm, sym, cause, fix, col) in enumerate(pits):
        cx = 40 + (i % 2) * 530
        cy = 82 + (i // 2) * 182
        s.append(card(cx, cy, 508, 166))
        s.append(f'<rect x="{cx}" y="{cy}" width="4" height="166" rx="2" fill="{col}"/>')
        s.append(txt(cx + 20, cy + 26, nm, 12, col, weight="650"))
        s.append(txt(cx + 20, cy + 50, "现象", 8.5, "#8a9cb2"))
        s.append(txt(cx + 20, cy + 66, sym, 9.5, "#3d4d5f"))
        s.append(txt(cx + 20, cy + 90, "根因", 8.5, "#8a9cb2"))
        s.append(txt(cx + 20, cy + 106, cause, 9.5, "#3d4d5f"))
        s.append(f'<rect x="{cx + 14}" y="{cy + 118}" width="480" height="34" rx="4" fill="#eaf8f2" opacity=".7"/>')
        s.append(txt(cx + 24, cy + 140, "怎么避：" + fix, 9.5, "#157a5b"))

    s.append(card(40, 456, 1050, 0, "#fff", "#fff"))
    add("pg-pd-pitfalls", W, H,
        "多电源域的四个高频坑。共同点是「仿真可能通过、硅片上才发现」，所以每条都必须在 Powerplan 阶段"
        "用工具（LVS、连通性检查、dbGet 统计）验证，不能靠肉眼看和「应该没问题」。", "".join(s))


def fig_pd_ls_pg():
    W, H = 1120, 430
    s = head(W, H,
             "最实际的一个难点：Level Shifter 的双电源在版图上怎么落",
             "LS 需要两个电源同时接入。它不是「随便摆」，位置是被 PG 结构决定的。")

    # 正确做法
    s.append(card(40, 84, 512, 226, "#fbfcfe", "#dfe6ee"))
    s.append(txt(56, 110, "✓ 正确：LS 沿域边界成排摆放", 11.5, "#157a5b", weight="650"))

    # 两块 PG（边界定在 x=258，让 LS 排正好跨在上面）
    BD = 258
    s.append(f'<rect x="{66}" y="{130}" width="{BD - 66}" height="130" fill="rgba(224,122,95,.14)" stroke="#e07a5f"/>')
    s.append(txt((66 + BD) / 2, 152, "域 A（1.0 V）", 9, "#b3382f", "middle", mono=True))
    s.append(f'<rect x="{BD}" y="{130}" width="{520 - BD}" height="130" fill="rgba(24,160,122,.12)" stroke="#18a07a"/>')
    s.append(txt((BD + 520) / 2, 152, "域 B（1.1 V）", 9, "#157a5b", "middle", mono=True))
    # 域边界虚线
    s.append(f'<line x1="{BD}" y1="{132}" x2="{BD}" y2="{258}" stroke="#7a5cd6" stroke-width="1.4" stroke-dasharray="5 4"/>')
    s.append(txt(BD, 276, "域边界", 8, "#7a5cd6", "middle", mono=True))

    # LS 排：跨在边界上，左右各伸出去一半
    for i in range(4):
        y = 166 + i * 24
        s.append(f'<rect x="{BD - 33}" y="{y}" width="66" height="16" rx="2" fill="#fff" stroke="#7a5cd6" stroke-width="1.4"/>')
        s.append(txt(BD, y + 12, "LS", 8, "#7a5cd6", "middle", mono=True, weight="700"))
        # 左侧接 A 域 PG
        s.append(f'<rect x="{BD - 46}" y="{y + 5}" width="13" height="6" fill="#e07a5f"/>')
        # 右侧接 B 域 PG
        s.append(f'<rect x="{BD + 33}" y="{y + 5}" width="13" height="6" fill="#18a07a"/>')

    s.append(txt(280, 288, "左侧落到 A 域 PG，右侧落到 B 域 PG，天然各接一个电源", 9, "#157a5b", "middle"))
    s.append(txt(280, 304, "★ 代价：域边界要留出一排单元的空间", 9, "#b4531a", "middle"))

    # 错误做法
    rx = 580
    s.append(card(rx, 84, 500, 226, "#fbfcfe", "#dfe6ee"))
    s.append(txt(rx + 16, 110, "✗ 错误：LS 深入域内部", 11.5, "#b3382f", weight="650"))
    s.append(f'<rect x="{rx + 26}" y="{130}" width="440" height="130" fill="rgba(224,122,95,.10)" stroke="#e07a5f"/>')
    s.append(f'<rect x="{rx + 26}" y="{130}" width="196" height="130" fill="rgba(224,122,95,.18)"/>')
    s.append(txt(rx + 120, 148, "域 A（1.0 V）", 9, "#b3382f", "middle", mono=True))
    s.append(txt(rx + 350, 148, "域 B（1.1 V）", 9, "#157a5b", "middle", mono=True))
    # 域边界
    s.append(f'<line x1="{rx + 222}" y1="{132}" x2="{rx + 222}" y2="{258}" stroke="#7a5cd6" stroke-width="1.4" stroke-dasharray="5 4"/>')

    # LS 摆在 B 域深处：右侧能接到 B，左侧得拉很长的线回 A
    s.append(f'<rect x="{rx + 296}" y="{186}" width="60" height="18" rx="2" fill="#fff" stroke="#d9534f" stroke-width="1.4"/>')
    s.append(txt(rx + 326, 199, "LS", 8, "#b3382f", "middle", mono=True, weight="700"))
    s.append(f'<rect x="{rx + 356}" y="{191}" width="12" height="6" fill="#18a07a"/>')
    # 长虚线回 A 域
    s.append(f'<path d="M{rx + 296},195 L{rx + 60},195" stroke="#d9534f" stroke-width="1.4" stroke-dasharray="4 3"/>')
    s.append(f'<circle cx="{rx + 60}" cy="195" r="3" fill="#d9534f"/>')
    s.append(txt(rx + 176, 186, "要拉这么长才接到 A 的 PG", 8.5, "#b3382f", "middle"))
    s.append(txt(rx + 326, 226, "引入额外压降 + DRC 风险", 9, "#b3382f", "middle"))
    s.append(txt(rx + 326, 244, "★ 只有一侧能就近接电", 8.5, "#b4531a", "middle"))

    # 三种做法对照
    s.append(card(40, 322, 1040, 96, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 346, "三种落位方式对照", 11, "#1a2430", weight="650"))
    opts = [("沿域边界成排", "两侧各接一个域的 PG，最自然", "#157a5b"),
            ("深入域内部", "只有一侧能接到电，另一侧拉长线", "#b3382f"),
            ("双高度 LS 单元", "上下接不同电源轨，需库支持且行高匹配", "#96660f")]
    for i, (a, b, col) in enumerate(opts):
        x = 56 + i * 344
        s.append(txt(x, 372, "· " + a, 10, col, weight="600"))
        s.append(txt(x, 394, b, 9, "#6b7f99"))

    add("pg-pd-ls-pg", W, H,
        "Level Shifter 的版图落位。左边是正确做法：LS 成排摆在域边界上，两侧分别落在两个域的 PG 覆盖内；"
        "右边是错误做法：LS 深入内部，只有一侧能接电。所以 LS 位置不是随便摆，是被 PG 结构决定的。", "".join(s))


fig_pd_why()
fig_pd_divide()
fig_pd_cells()
fig_pd_upf()
fig_pd_pgdiff()
fig_pd_pitfalls()
fig_pd_ls_pg()
