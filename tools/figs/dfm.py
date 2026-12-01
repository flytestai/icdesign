# -*- coding: utf-8 -*-
"""DFM（可制造性设计）配图：天线、CMP 密度、开槽、WPE/STI、检查顺序。

这批图讲的是「DRC 全绿之后还要管什么」。共同特点：工具不报错、反馈周期长，
所以必须靠理解机制而不是靠工具提示。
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


# ================================================================ 1 DRC vs DFM
def fig_scope():
    W, H = 1120, 430
    s = head(W, H,
             "DRC 通过只是入场券：它保证「画得出来」，不保证「造得好」",
             "DRC 违例是确定性的失败（有一处就坏一片）；DFM 问题是概率性的损失（良率掉几个点，照样出货但更贵）。")

    s.append(card(40, 84, 1040, 118, "#fbfcfe", "#dfe6ee"))
    s.append(f'<rect x="40" y="84" width="4" height="118" rx="2" fill="#2f7fd0"/>')
    s.append(txt(60, 110, "DRC　设计规则检查", 12.5, "#2f7fd0", weight="650"))
    s.append(txt(60, 134, "回答：这个图形工厂能不能做出来", 10, "#3d4d5f"))
    s.append(txt(60, 156, "判据：硬性。违例就是违例，没有「差不多」", 10, "#3d4d5f"))
    s.append(txt(60, 178, "后果：流片直接失败 / 无法曝光", 10, "#b3382f"))
    s.append(txt(628, 110, "典型项", 9, "#8a9cb2"))
    for i, t in enumerate(["间距 Space", "宽度 Width", "包围 Enclosure", "面积 Area"]):
        x = 628 + (i % 2) * 216
        y = 122 + (i // 2) * 30
        s.append(f'<rect x="{x}" y="{y}" width="200" height="24" rx="4" fill="#eaf4fd" stroke="#b7d6f0"/>')
        s.append(txt(x + 10, y + 16, t, 9, "#1d6fb8", mono=True))

    s.append(card(40, 214, 1040, 118, "#fbfcfe", "#dfe6ee"))
    s.append(f'<rect x="40" y="214" width="4" height="118" rx="2" fill="#d9901e"/>')
    s.append(txt(60, 240, "DFM　可制造性设计", 12.5, "#96660f", weight="650"))
    s.append(txt(60, 264, "回答：做出来有多少片是好的", 10, "#3d4d5f"))
    s.append(txt(60, 286, "判据：软性。越差良率越低，但不断言失败", 10, "#3d4d5f"))
    s.append(txt(60, 308, "后果：良率下降、参数漂移、可靠性差", 10, "#b3382f"))
    s.append(txt(628, 240, "典型项", 9, "#8a9cb2"))
    for i, t in enumerate(["密度均匀性", "天线比例", "应力 / WPE", "开槽 Slotting"]):
        x = 628 + (i % 2) * 216
        y = 252 + (i // 2) * 30
        s.append(f'<rect x="{x}" y="{y}" width="200" height="24" rx="4" fill="#fdf6e6" stroke="#edd9a8"/>')
        s.append(txt(x + 10, y + 16, t, 9, "#96660f", mono=True))

    s.append(card(40, 350, 1040, 66, "#eaf8f2", "#b6e0d0"))
    s.append(txt(56, 374, "一句话区分", 11.5, "#157a5b", weight="650"))
    s.append(txt(56, 398, "DRC 通过 → 能做出来　　DFM 达标 → 做出来能赚钱。前者是资格线，后者是成本线。项目真正亏钱，往往不是流片失败，而是良率不够。",
                 10, "#3d4d5f"))

    add("dfm-scope", W, H,
        "DRC 与 DFM 的分工。上半是硬性规则（画得出来吗），下半是软性指标（良率好不好）。"
        "DFM 之所以常被忽略，是因为工具不报错、反馈周期又长。", "".join(s))


# ================================================================ 2 天线效应
def fig_antenna():
    W, H = 1120, 500
    s = head(W, H,
             "天线效应：长金属线像根天线，把等离子电荷灌进栅氧",
             "这是唯一一类「晶体管在流片厂就已经坏了」的问题。晶圆到封装厂时已经损伤，后面怎么测都救不回来。")

    lx = 40
    s.append(card(lx, 82, 520, 200, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, 108, "成因：金属收集电荷 → 栅氧击穿", 11.5, "#1a2430", weight="650"))

    # 等离子带
    s.append(f'<rect x="{lx + 30}" y="{118}" width="460" height="24" rx="3" fill="#7a5cd6" opacity=".16"/>')
    s.append(txt(lx + 260, 134, "等离子体（刻蚀中）", 9.5, "#5b3fb0", "middle", mono=True))
    # 收集箭头
    for i in range(6):
        s.append(arrow(lx + 70 + i * 44, 146, lx + 70 + i * 44, 166, "#7a5cd6", 1.1))
    s.append(txt(lx + 380, 158, "收集电荷", 8, "#7a5cd6"))
    # 长金属线
    s.append(f'<rect x="{lx + 50}" y="{168}" width="330" height="12" rx="2" fill="#d9901e" opacity=".85"/>')
    s.append(txt(lx + 215, 196, "长金属线（天线）", 8.5, "#96660f", "middle"))
    # 连到栅极
    s.append(f'<line x1="{lx + 380}" y1="{174}" x2="{lx + 412}" y2="{174}" stroke="#d9901e" stroke-width="1.4"/>')
    s.append(f'<rect x="{lx + 412}" y="{158}" width="14" height="32" fill="#2f7fd0"/>')
    s.append(txt(lx + 419, 206, "栅极", 8.5, "#1d6fb8", "middle", mono=True))
    s.append(f'<circle cx="{lx + 419}" cy="{174}" r="12" fill="none" stroke="#d9534f" stroke-width="1.6"/>')
    s.append(txt(lx + 434, 168, "栅氧", 8, "#b3382f", weight="600"))
    s.append(txt(lx + 434, 180, "击穿", 8, "#b3382f", weight="600"))

    s.append(txt(lx + 30, 232, "比例 = 金属面积 ÷ 栅面积。超过阈值即违例；阈值随节点变化，必须查 PDK。", 9.5, "#6b7f99"))
    s.append(txt(lx + 30, 252, "注意：检查分「单层比例」和「累计比例」两种，修完一种不代表另一种过。", 9.5, "#b4531a"))
    s.append(txt(lx + 30, 272, "注意：天线损伤在流片厂就发生，测试阶段测不出来，只能靠版图阶段检查。", 9.5, "#b4531a"))

    rx = 576
    defs = [("① 工艺流程", "工厂在每层刻蚀后做电荷释放", "基础保障，但不能指望它兜住全部", "#6b7f99"),
            ("② 跳层 Jumper", "把长线断开，跳到高层再落回", "不加面积；代价是 2 个 Via", "#18a07a"),
            ("③ 天线二极管", "反偏二极管把电荷泄放到衬底", "彻底但占面积、增漏电与电容", "#2f7fd0")]
    for i, (nm, how, cost, col) in enumerate(defs):
        y = 82 + i * 66
        s.append(card(rx, y, 504, 58))
        s.append(f'<rect x="{rx}" y="{y}" width="4" height="58" rx="2" fill="{col}"/>')
        s.append(txt(rx + 18, y + 22, nm, 10.5, col, weight="700"))
        s.append(txt(rx + 140, y + 22, how, 9, "#3d4d5f"))
        s.append(txt(rx + 18, y + 44, "→ " + cost, 9, "#6b7f99"))

    s.append(card(40, 294, 1040, 134, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 320, "怎么选：跳层还是加二极管", 11.5, "#1a2430", weight="650"))
    choices = [("比例刚超标一点", "跳层", "便宜，不动面积", "#157a5b"),
               ("比例超标很多", "加二极管", "跳层已救不回来", "#d9534f"),
               ("关键时序路径", "优先跳层", "二极管加电容影响时序", "#1d6fb8"),
               ("面积已经很紧", "跳层", "二极管要占面积", "#96660f"),
               ("模拟 / 敏感电路", "优先二极管 + 缩短线", "模拟怕漏电与噪声", "#7a5cd6")]
    for i, (cond, pick, why, col) in enumerate(choices):
        x = 56 + (i % 3) * 344
        y = 330 + (i // 3) * 40
        s.append(f'<rect x="{x}" y="{y}" width="326" height="32" rx="4" fill="#f8fafc"/>')
        s.append(txt(x + 10, y + 13, cond, 9, "#6b7f99"))
        s.append(txt(x + 10, y + 27, "→ " + pick, 9.5, col, weight="600"))
        s.append(txt(x + 158, y + 27, why, 8.5, "#8a9cb2"))

    s.append(txt(40, 444, "要点一　二极管必须尽量靠近栅极：离太远则中间那段金属仍然收集电荷，等于白加。", 10, "#b4531a"))
    s.append(txt(40, 466, "要点二　修完单层比例还要复查累计比例——两者是独立的检查，不能只看一个。", 10, "#b4531a"))

    add("dfm-antenna", W, H,
        "天线效应的成因与三道防线。左边是物理机制（长金属收集等离子电荷击穿栅氧），右上是三道防线，"
        "底部是「跳层还是加二极管」的选择逻辑——这是本课最实用的一张速查表。", "".join(s))


# ================================================================ 3 CMP 密度
def fig_density():
    W, H = 1120, 500
    s = head(W, H,
             "CMP 磨不平：金属密的地方磨凹，稀的地方磨凸",
             "化学机械抛光同时磨金属和氧化物，两者硬度不同、磨速不同。密度必须均匀——不是平均值均匀，是每个窗口都均匀。")

    lx = 40
    s.append(card(lx, 82, 520, 220, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, 106, "抛光前", 10.5, "#1a2430", weight="650"))
    base = 176
    s.append(f'<line x1="{lx + 20}" y1="{base}" x2="{lx + 500}" y2="{base}" stroke="#c9d5e2"/>')
    for x, w, op in [(lx + 40, 96, 0.85), (lx + 152, 42, 0.35), (lx + 210, 104, 0.85), (lx + 330, 54, 0.35), (lx + 400, 80, 0.85)]:
        s.append(f'<rect x="{x}" y="{base - 32}" width="{w}" height="32" fill="#d9901e" opacity="{op}"/>')
    s.append(txt(lx + 20, 196, "金属与氧化物的分布本来就不均匀（深色=金属多）", 9, "#6b7f99"))

    s.append(txt(lx + 16, 216, "抛光后", 10.5, "#1a2430", weight="650"))
    base2 = 258
    s.append(f'<path d="M{lx + 20},{base2} L{lx + 50},{base2} Q{lx + 88},{base2 - 20} {lx + 130},{base2} '
             f'L{lx + 168},{base2} Q{lx + 200},{base2 + 13} {lx + 234},{base2} '
             f'L{lx + 288},{base2} Q{lx + 336},{base2 - 18} {lx + 390},{base2} L{lx + 500},{base2}" '
             f'fill="none" stroke="#b3382f" stroke-width="2"/>')
    s.append(txt(lx + 92, base2 - 24, "凹陷（密）", 8.5, "#b3382f", "middle"))
    s.append(txt(lx + 316, base2 + 34, "凸起（稀）", 8.5, "#b3382f", "middle"))
    s.append(txt(lx + 20, 300, "磨不平 → 光刻焦深不够 → 图形糊掉 / 层间短开路", 9, "#b3382f"))

    rx = 584
    s.append(card(rx, 82, 496, 220, "#fbfcfe", "#dfe6ee"))
    s.append(txt(rx + 16, 106, "检查参数：Window 与 Step", 11.5, "#1a2430", weight="650"))

    gx, gy, cell = rx + 20, 128, 32
    for i in range(4):
        for j in range(4):
            s.append(f'<rect x="{gx + i * cell}" y="{gy + j * cell}" width="{cell - 1}" height="{cell - 1}" '
                     f'fill="#f2f6fa" stroke="#dfe6ee"/>')
    s.append(f'<rect x="{gx + 6}" y="{gy + 6}" width="{cell * 2}" height="{cell * 2}" fill="none" stroke="#2f7fd0" stroke-width="1.8"/>')
    s.append(f'<rect x="{gx + 38}" y="{gy + 22}" width="{cell * 2}" height="{cell * 2}" fill="none" stroke="#d9901e" stroke-width="1.8"/>')
    s.append(txt(gx + 6, gy + 2, "窗口 1", 7.5, "#1d6fb8", mono=True))
    s.append(txt(gx + 38, gy + 18, "窗口 2", 7.5, "#96660f", mono=True))

    tx = gx + 190
    for i, ln in enumerate(["Window = 窗口大小（看多大一块地的密度）",
                            "Step = 每次移动多远",
                            "Step < Window 时窗口会重叠，",
                            "  才能查出「梯度」问题，",
                            "  不重叠就只能看孤立值。",
                            "★ 只看平均值会漏掉局部超限"]):
        col = "#b4531a" if ln.startswith("★") else "#3d4d5f"
        s.append(txt(tx, 148 + i * 22, ln, 9.5, col))

    s.append(card(40, 314, 1040, 104, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 338, "密度问题的三种形态", 11.5, "#1a2430", weight="650"))
    forms = [("密度不足", "某区域金属太少", "CMP 磨凸、蚀刻不均", "加 Dummy Fill", "#2f7fd0"),
             ("密度过高", "某区域金属太多", "CMP 磨凹（Dishing）", "开槽 / 减布线", "#d9534f"),
             ("梯度过大", "相邻窗口差很多", "局部不平，最危险", "用 Fill 拉平梯度", "#d9901e")]
    for i, (nm, sym, cons, fix, col) in enumerate(forms):
        x = 56 + i * 344
        s.append(f'<rect x="{x}" y="{350}" width="326" height="58" rx="5" fill="#f8fafc"/>')
        s.append(f'<rect x="{x}" y="{350}" width="3" height="58" fill="{col}"/>')
        s.append(txt(x + 14, 368, nm, 10, col, weight="700"))
        s.append(txt(x + 84, 368, sym, 8.5, "#6b7f99"))
        s.append(txt(x + 14, 386, "→ " + fix, 9, "#157a5b"))
        s.append(txt(x + 14, 402, cons, 8.5, "#b3382f"))

    s.append(card(40, 430, 1040, 0, "#fff", "#fff"))
    add("dfm-density", W, H,
        "CMP 与金属密度。左边是抛光前后表面的变化（密的地方凹、稀的地方凸），右边是 Window / Step 的作用，"
        "底部是密度问题的三种形态。关键：要按窗口看，不要只看平均值。", "".join(s))


# ================================================================ 4 开槽
def fig_slot():
    W, H = 1120, 448
    s = head(W, H,
             "宽金属必须开槽：连 PG Stripe 也逃不掉",
             "开槽（Slotting）是 CMP 与热应力共同要求的规则。最容易踩这条的，正是 Powerplan 里画得很宽的电源条带。")

    lx = 40
    s.append(card(lx, 82, 500, 220, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, 106, "不开槽（违例）→ 开槽（合规）", 11.5, "#1a2430", weight="650"))

    s.append(f'<rect x="{lx + 26}" y="{122}" width="176" height="82" rx="3" fill="#d9901e" opacity=".28" stroke="#d9534f" stroke-width="1.6"/>')
    s.append(txt(lx + 114, 158, "整片宽金属", 9.5, "#b3382f", "middle"))
    s.append(txt(lx + 114, 180, "✗ 违例", 9.5, "#b3382f", "middle", mono=True, weight="700"))

    s.append(arrow(lx + 208, 163, lx + 258, 163, "#7e93a8", 1.6))

    s.append(f'<rect x="{lx + 266}" y="{122}" width="176" height="82" rx="3" fill="#d9901e" opacity=".28" stroke="#18a07a" stroke-width="1.6"/>')
    for i in range(5):
        s.append(f'<rect x="{lx + 280 + i * 31}" y="{136}" width="13" height="54" fill="#fff"/>')
    s.append(txt(lx + 354, 216, "✓ 合规", 9.5, "#157a5b", "middle", mono=True, weight="700"))

    s.append(txt(lx + 26, 228, "槽本身不导电，所以开槽会让这条金属的有效宽度变窄——", 9, "#6b7f99"))
    s.append(txt(lx + 26, 246, "算载流能力时必须按「扣掉槽之后的净宽度」算。", 9, "#6b7f99"))
    s.append(f'<rect x="{lx + 20}" y="{258}" width="460" height="36" rx="4" fill="#fdeeec" stroke="#efc5c1"/>')
    s.append(txt(lx + 32, 274, "★ 这条和第 38 课的 W = R_s × L / R_allow 直接冲突：", 9, "#b3382f"))
    s.append(txt(lx + 32, 288, "　 开槽之后，原本算够的宽度可能就不够了。", 9, "#b3382f"))

    rx = 564
    s.append(card(rx, 82, 516, 220, "#ffffff", "#dfe6ee"))
    s.append(txt(rx + 16, 106, "开槽规则的四个参数", 11.5, "#1a2430", weight="650"))
    params = [("W_slot 触发宽度", "金属宽度超过它就必须开槽", "#d9534f"),
              ("槽宽 Slot Width", "槽本身的最小宽度", "#2f7fd0"),
              ("槽间距 Slot Space", "相邻两条槽之间的距离", "#18a07a"),
              ("槽长 Slot Length", "槽在长边方向的尺寸", "#d9901e")]
    for i, (k, v, col) in enumerate(params):
        y = 126 + i * 40
        s.append(f'<rect x="{rx + 16}" y="{y}" width="484" height="30" rx="4" fill="#f8fafc"/>')
        s.append(f'<rect x="{rx + 16}" y="{y}" width="3" height="30" fill="{col}"/>')
        s.append(txt(rx + 30, y + 19, k, 9.5, col, mono=True, weight="600"))
        s.append(txt(rx + 196, y + 19, v, 9.5, "#6b7f99"))
    s.append(txt(rx + 16, 290, "四个参数的数值全部来自 PDK，不同层、不同工艺都不一样。", 9, "#8a9cb2"))

    s.append(card(40, 320, 1040, 112, "#fbfcfe", "#dfe6ee"))
    s.append(txt(56, 344, "哪些层最容易触发", 11.5, "#1a2430", weight="650"))
    layers = [("M1～M3 信号层", "少见", "信号线本来就窄", "#157a5b"),
              ("M4～M6 中层", "视宽度", "宽 PG Stripe 会触发", "#96660f"),
              ("M7 以上顶层", "常见", "PG 主干与 Ring 最宽", "#b3382f")]
    for i, (nm, freq, why, col) in enumerate(layers):
        x = 56 + i * 344
        s.append(f'<rect x="{x}" y="{356}" width="326" height="62" rx="5" fill="#fff"/>')
        s.append(txt(x + 14, 376, nm, 10, "#1a2430", weight="600"))
        s.append(txt(x + 14, 394, "频率：" + freq, 9.5, col, weight="600"))
        s.append(txt(x + 14, 410, why, 8.5, "#6b7f99"))

    add("dfm-slot", W, H,
        "宽金属开槽。左边是不开槽（违例）与开槽（合规）的对比，重点是「开槽会让有效宽度变窄」，"
        "这直接影响第 38 课算出来的载流宽度；右边是四个规则参数，底部是哪些层最容易触发。", "".join(s))


# ================================================================ 5 WPE / STI
def fig_wpe():
    W, H = 1120, 478
    s = head(W, H,
             "WPE 与 STI Stress：数字电路可以忽略，模拟电路必须管",
             "这两项在 DRC 里根本不报错，但对模拟 IP 是致命的。后端最容易「不知道自己不知道」的就是这里。")

    lx = 40
    s.append(card(lx, 82, 512, 230, "#fbfcfe", "#dfe6ee"))
    s.append(txt(lx + 16, 106, "Well Proximity Effect（阱邻近效应）", 11.5, "#1a2430", weight="650"))

    s.append(f'<rect x="{lx + 28}" y="{120}" width="456" height="106" rx="3" fill="#eaf4fd" stroke="#7a5cd6"/>')
    s.append(txt(lx + 256, 138, "N 阱（或 P 阱）", 9, "#5b3fb0", "middle", mono=True))
    s.append(f'<rect x="{lx + 28}" y="{120}" width="48" height="106" fill="#fdeeec"/>')
    s.append(f'<rect x="{lx + 436}" y="{120}" width="48" height="106" fill="#fdeeec"/>')
    s.append(txt(lx + 52, 180, "危险", 8, "#b3382f", "middle", weight="700"))
    s.append(txt(lx + 460, 180, "危险", 8, "#b3382f", "middle", weight="700"))
    for i in range(4):
        s.append(f'<rect x="{lx + 130 + i * 62}" y="{152}" width="40" height="34" rx="2" fill="#2f7fd0" opacity=".75"/>')
    s.append(txt(lx + 256, 206, "中间区域：Vth 正常", 9, "#1d6fb8", "middle"))

    s.append(txt(lx + 28, 246, "机制：离子注入时离子从阱边缘反弹，靠近边缘的器件 Vth 偏移可达几十 mV。", 9, "#6b7f99"))
    s.append(txt(lx + 28, 264, "★ 对差分对、电流镜是致命的——匹配一破，整个模拟电路白做。", 9, "#b3382f"))
    s.append(txt(lx + 28, 282, "应对：关键器件远离阱边，或在阱边加 Dummy 器件。", 9, "#157a5b"))
    s.append(txt(lx + 28, 300, "★ 数字电路通常忽略：阈值偏移被时序余量吸收掉。", 9, "#8a9cb2"))

    rx = 576
    s.append(card(rx, 82, 504, 230, "#fbfcfe", "#dfe6ee"))
    s.append(txt(rx + 16, 106, "STI Stress（浅沟槽隔离应力）", 11.5, "#1a2430", weight="650"))

    s.append(f'<rect x="{rx + 24}" y="{120}" width="456" height="106" rx="3" fill="#f2f6fa" stroke="#c9d5e2"/>')
    for i in range(4):
        x = rx + 40 + i * 108
        s.append(f'<rect x="{x}" y="{132}" width="22" height="84" fill="#9aa9b8" opacity=".55"/>')
        s.append(txt(x + 11, 176, "STI", 7.5, "#42566b", "middle", mono=True))
        s.append(f'<rect x="{x + 30}" y="{146}" width="48" height="58" rx="2" fill="#2f7fd0" opacity=".7"/>')
        s.append(f'<line x1="{x + 22}" y1="{138}" x2="{x + 30}" y2="{138}" stroke="#b3382f" stroke-width="1.3"/>')

    s.append(txt(rx + 24, 246, "机制：STI 在硅上产生机械应力，改变载流子迁移率，离 STI 越近影响越大。", 9, "#6b7f99"))
    s.append(txt(rx + 24, 264, "★ 同一电路里器件周围 STI 环境不同 → 参数不同 → 失配。", 9, "#b3382f"))
    s.append(txt(rx + 24, 282, "应对：统一朝向、统一间距、加 Dummy 让每个器件「看到」相同环境。", 9, "#157a5b"))
    s.append(txt(rx + 24, 300, "★ 模拟电路必管；数字电路通常忽略。", 9, "#8a9cb2"))

    s.append(card(40, 332, 1040, 132, "#ffffff", "#dfe6ee"))
    s.append(txt(56, 356, "同一个问题，数字和模拟的结论完全相反", 11.5, "#1a2430", weight="650"))
    # 列头单独一行，和标题错开
    s.append(f'<rect x="{56}" y="{366}" width="1008" height="22" rx="3" fill="#f2f6fa"/>')
    s.append(txt(72, 381, "项", 8.5, "#8a9cb2", weight="600"))
    s.append(txt(250, 381, "数字电路（通常忽略）", 8.5, "#157a5b", weight="600"))
    s.append(txt(600, 381, "模拟电路（必须处理）", 8.5, "#b3382f", weight="600"))
    rows = [("WPE", "阈值偏移被时序余量吸收", "几十 mV 就废掉匹配"),
            ("STI Stress", "通常不提", "失配直接体现为精度下降"),
            ("应对手段", "—", "加 Dummy、统一朝向、远离阱边")]
    for i, (k, d, a) in enumerate(rows):
        y = 404 + i * 22
        s.append(txt(72, y, k, 9.5, "#3d4d5f", mono=True, weight="600"))
        s.append(txt(250, y, d, 9.5, "#6b7f99"))
        s.append(txt(600, y, a, 9.5, "#b3382f"))

    add("dfm-wpe", W, H,
        "WPE 与 STI Stress。两者的共同点是「DRC 完全不报错，但模拟 IP 会崩」。如果设计里含模拟 IP，"
        "必须去问 IP 提供方对版图环境的具体要求——这是最常见的盲区。", "".join(s))


# ================================================================ 6 检查顺序
def fig_flow():
    W, H = 1120, 520
    s = head(W, H,
             "DFM 在流程里的顺序，以及为什么顺序不能乱",
             "Fill 会改变寄生参数，所以必须在最后一次 STA 之前；Antenna 是布线层问题，要在 Fill 之前修完。")

    steps = [("布线完成（DRC 全绿）", "起点", "#6b7f99", "verify_drc"),
             ("① Antenna 检查与修复", "跳层 / 加二极管", "#18a07a", "verifyProcessAntenna"),
             ("② Filler / Decap 插入", "填满空隙", "#2f7fd0", "addFiller"),
             ("③ Metal / Via Fill", "把密度拉到范围内", "#d9901e", "checkMetalDensity"),
             ("④ 重新提取 RC + 重跑 STA", "Fill 改变了寄生", "#d9534f", "extractRC + report_timing"),
             ("⑤ 最终 DRC / LVS / DFM", "正式签核", "#7a5cd6", "Calibre 官方 deck"),
             ("⑥ 导出 GDS", "交付", "#4d7fa8", "streamOut")]

    y0 = 82
    for i, (nm, sub, col, cmd) in enumerate(steps):
        y = y0 + i * 56
        s.append(card(40, y, 560, 46))
        s.append(f'<rect x="40" y="{y}" width="4" height="46" rx="2" fill="{col}"/>')
        s.append(txt(58, y + 20, nm, 10.5, "#1a2430", weight="600"))
        s.append(txt(58, y + 36, sub, 8.5, "#6b7f99"))
        s.append(f'<rect x="{298}" y="{y + 13}" width="290" height="20" rx="3" fill="#f2f6fa"/>')
        s.append(txt(308, y + 27, cmd, 8.5, col, mono=True))
        if i < len(steps) - 1:
            s.append(arrow(320, y + 47, 320, y + 55, "#9aa9b8", 1.3))

    rx = 620
    s.append(card(rx, 82, 460, 152, "#fdeeec", "#efc5c1"))
    s.append(txt(rx + 16, 108, "为什么 ④ 绝对不能省", 11.5, "#b3382f", weight="650"))
    for i, ln in enumerate(["Fill 与信号线之间形成耦合电容",
                            "小工艺下可能吃掉几十 ps 余量",
                            "不重跑 = 用旧数据签核",
                            "这是最常见的流程漏洞"]):
        s.append(txt(rx + 16, 134 + i * 23, "· " + ln, 9.5, "#7a4038"))

    s.append(card(rx, 248, 460, 152, "#f3f8fe", "#bcd7f0"))
    s.append(txt(rx + 16, 274, "为什么 ① 必须在 ③ 之前", 11.5, "#1d6fb8", weight="650"))
    for i, ln in enumerate(["Antenna 是布线层的几何问题",
                            "Fill 可能引入新的天线风险",
                            "顺序反了就要修两遍",
                            "先修再 Fill，只需复查一次"]):
        s.append(txt(rx + 16, 300 + i * 23, "· " + ln, 9.5, "#3d4d5f"))

    s.append(card(rx, 414, 460, 86, "#fdf6e6", "#edd9a8"))
    s.append(txt(rx + 16, 440, "内部检查 vs 官方 deck", 11.5, "#96660f", weight="650"))
    s.append(txt(rx + 16, 462, "Innovus verify_drc 只作预检，覆盖不全；", 9.5, "#6b7f99"))
    s.append(txt(rx + 16, 482, "正式签核必须用 Calibre / PVS 跑 Foundry deck。", 9.5, "#b4531a"))

    add("dfm-checkflow", W, H,
        "DFM 在 ChipFinish 里的执行顺序。两个「为什么」最关键：修 Antenna 必须在加 Fill 之前，"
        "重跑 STA 必须在加 Fill 之后——顺序错了要么白修一遍，要么用旧数据签核。", "".join(s))


fig_scope()
fig_antenna()
fig_density()
fig_slot()
fig_wpe()
fig_flow()