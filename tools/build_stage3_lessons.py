#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把解析出的 docx JSON 转成课程 Markdown。

每份文档 = 一门课 = **一个章**（只用一个 ##），文档内的十大节降为 ###。
这样网站左侧目录里每门课只有一条，内容全在这一章里往下读。

用法： python tools/build_stage3_lessons.py
输出： content/03-3x-*.md（6 门）+ content/03-01-innovus-plan.md（导读）
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, ".build-docx")
CONTENT = os.path.join(ROOT, "content")

# (源 json, 课号, id, 标题, en, 章锚点)  —— 按课时顺序
LESSONS = [
    ("l123", "33", "03-32-innovus-lesson1", "第 1 课时｜认识 Innovus 与后端流程", "Lesson 1: Getting Started with Innovus", "l1"),
    ("l123", "34", "03-33-innovus-lesson2", "第 2 课时｜设计导入与数据库初始化", "Lesson 2: Import Design", "l2"),
    ("l123", "35", "03-34-innovus-lesson3", "第 3 课时｜Floorplan 基础：Die、Core、Row 与 Site", "Lesson 3: Floorplan Basics", "l3"),
    ("l4",   "36", "03-35-innovus-lesson4", "第 4 课时｜Floorplan 尺寸规划与利用率实战", "Lesson 4: Core Utilization and Die Sizing", "l4"),
    ("l5",   "37", "03-36-innovus-lesson5", "第 5 课时｜IO Boundary 与 IO Pin 规划", "Lesson 5: IO Boundary and Pin Planning", "l5"),
    ("l6",   "38", "03-37-innovus-lesson6", "第 6 课时｜IO Pin 约束文件与自动化分配", "Lesson 6: IO Pin Constraints and Automation", "l6"),
    ("l7",   "39", "03-38-innovus-lesson7", "第 7 课时｜Macro 摆放与 SRAM / ROM 位置规划", "Lesson 7: Macro Placement and SRAM/ROM Planning", "l7"),
    ("l8",   "40", "03-39-innovus-lesson8", "第 8 课时｜Macro Halo、Blockage 与通道规划", "Lesson 8: Halo, Blockage and Channel Planning", "l8"),
    ("l9",   "41", "03-40-innovus-lesson9", "第 9 课时｜Powerplan 基础与电源网络规划", "Lesson 9: Powerplan Basics and PG Network", "l9"),
    ("l10",  "42", "03-41-innovus-lesson10", "第 10 课时｜Powerplan 进阶：PG Via 与 Special Route", "Lesson 10: Powerplan Advanced", "l10"),
    ("l11",  "43", "03-42-innovus-lesson11", "第 11 课时｜Powerplan 收尾与 IR Drop / EM 基础", "Lesson 11: Powerplan Closeout and IR/EM Basics", "l11"),
    ("l12",  "44", "03-43-innovus-lesson12", "第 12 课时｜Floorplan 综合检查与项目交接", "Lesson 12: Floorplan Review and Handoff", "l12"),
    ("l13",  "45", "03-44-innovus-lesson13", "第 13 课时｜Placement 基础：标准单元全局布局", "Lesson 13: Placement Basics and Global Placement", "l13"),
    ("l14",  "46", "03-45-innovus-lesson14", "第 14 课时｜Placement 密度、目标密度与拥塞分析", "Lesson 14: Density, Target Density and Congestion", "l14"),
    ("l15",  "47", "03-46-innovus-lesson15", "第 15 课时｜Placement 时序优化与 Setup / Hold 初步分析", "Lesson 15: Timing-driven Placement and Setup/Hold", "l15"),
    ("l16",  "48", "03-47-innovus-lesson16", "第 16 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接", "Lesson 16: Placement Closeout and CTS Handoff", "l16"),
    ("l17",  "49", "03-48-innovus-lesson17", "第 17 课时｜CTS 基础与时钟树结构", "Lesson 17: CTS Basics and Clock Tree Structure", "l17"),
    ("l18",  "50", "03-49-innovus-lesson18", "第 18 课时｜CTS 前置条件与时钟约束检查", "Lesson 18: CTS Prerequisites and Clock Constraint Checks", "l18"),
    ("l19",  "51", "03-50-innovus-lesson19", "第 19 课时｜CCOpt Spec 与 CTS 参数配置", "Lesson 19: CCOpt Spec and CTS Parameter Configuration", "l19"),
    ("l20",  "52", "03-51-innovus-lesson20", "第 20 课时｜正式运行 CTS 与结果初步分析", "Lesson 20: Running CTS and Initial Result Analysis", "l20"),
    ("l21",  "53", "03-52-innovus-lesson21", "第 21 课时｜Post-CTS 优化与 Hold 修复", "Lesson 21: Post-CTS Optimization and Hold Fixing", "l21"),
    ("l22",  "54", "03-53-innovus-lesson22", "第 22 课时｜Post-CTS DRV 修复与时钟/数据路径质量", "Lesson 22: Post-CTS DRV Fixing and Path Quality", "l22"),
    ("l23",  "55", "03-54-innovus-lesson23", "第 23 课时｜Post-CTS Placement 优化与拥塞分析", "Lesson 23: Post-CTS Placement and Congestion Analysis", "l23"),
    ("l24",  "56", "03-55-innovus-lesson24", "第 24 课时｜Clock Tree ECO 与局部时钟树优化", "Lesson 24: Clock Tree ECO and Local Optimization", "l24"),
    ("l25",  "57", "03-56-innovus-lesson25", "第 25 课时｜多时钟域、Generated Clock 与 Clock Gating", "Lesson 25: Multi-Clock, Generated Clock and Gating", "l25"),
    ("l26",  "58", "03-57-innovus-lesson26", "第 26 课时｜Clock Tree 报告分析与 QoR 评估", "Lesson 26: Clock Tree Report Analysis and QoR", "l26"),
    ("l27",  "59", "03-58-innovus-lesson27", "第 27 课时｜Clock Tree 优化：降低 Skew 与 Clock Power", "Lesson 27: Clock Tree Optimization", "l27"),
    ("l28",  "60", "03-59-innovus-lesson28", "第 28 课时｜CTS 完整验收与 Post-CTS 时序收敛", "Lesson 28: CTS Acceptance and Post-CTS Timing Closure", "l28"),
    ("l29",  "61", "03-60-innovus-lesson29", "第 29 课时｜CTS 异常综合排查实战", "Lesson 29: CTS Debugging Practice", "l29"),
    ("l30",  "62", "03-61-innovus-lesson30", "第 30 课时｜CTS 全流程综合实战与阶段考核", "Lesson 30: CTS End-to-End Practice and Assessment", "l30"),
    ("l31",  "63", "03-62-innovus-lesson31", "第 31 课时｜OptCTS 优化实战：时钟树与数据路径联合优化", "Lesson 31: OptCTS Optimization Practice", "l31"),
    ("l32",  "64", "03-63-innovus-lesson32", "第 32 课时｜OptCTS 高级优化：Clock Tree ECO 与 PPA 收敛", "Lesson 32: Advanced OptCTS: Clock Tree ECO and PPA", "l32"),
    ("l33",  "65", "03-64-innovus-lesson33", "第 33 课时｜Routing 基础与 Global Route 实战", "Lesson 33: Routing Basics and Global Route", "l33"),
    ("l34",  "66", "03-65-innovus-lesson34", "第 34 课时｜Detailed Route 详细布线实战", "Lesson 34: Detailed Routing in Practice", "l34"),
    ("l35",  "67", "03-66-innovus-lesson35", "第 35 课时｜Post-Route 优化：RC 提取、SI 串扰与天线修复", "Lesson 35: Post-Route Optimization", "l35"),
    ("l36",  "68", "03-67-innovus-lesson36", "第 36 课时｜Routing 收尾与 Chip Finishing", "Lesson 36: Routing Closeout and Chip Finishing", "l36"),
    ("l37",  "69", "03-68-innovus-lesson37", "第 37 课时｜OptRoute 实战：Post-Route ECO 与增量布线", "Lesson 37: OptRoute Practice", "l37"),
]

# l123 里按 Heading1 切成 3 段
SPLIT_H1 = ["第 1 课时", "第 2 课时", "第 3 课时"]

FIG_PREFIX = {
    "l123": "stage3-l123-%s.png",
    "l4": "stage3-l4-%s.png",
    "l5": "stage3-l5-%s.png",
    "l6": "stage3-l6-%s.png",
}


# 文档里的页眉/套话，不能拿来当摘要
BOILER = ("阶段三｜40nm INNOVUS 项目实操", "阶段三：40nm INNOVUS 项目实操",
          "本课知识总览", "课时定位", "课程范围")


def _summary(items, fallback):
    """摘要取第一段像样的正文：跳过标题、列表和文档页眉套话。"""
    for it in items:
        if it["t"] != "p":
            continue
        s = re.sub(r"\s+", " ", it["text"]).strip()
        if len(s) < 12:
            continue
        if any(b in s for b in BOILER):
            continue
        # 「第 N 讲：…」是文档副标题，不是内容摘要
        if re.match(r"^第\s*[一二三四五六七八九十\d]+\s*[讲课]", s):
            continue
        # 「第 4 / 41 课时 · Floorplan 第 2 / 10 课时」这类元信息
        if re.match(r"^第\s*\d+\s*/\s*\d+\s*课时", s):
            continue
        if "｜" in s and len(s) < 40:
            continue
        # 「图 1：…」是图注，不是正文
        if re.match(r"^图\s*\d+", s):
            continue
        return _clip(s, 100)
    return fallback


def _clip(s, n):
    """截摘要时不要切断句子。

    直接 s[:100] 会把「…合理的压降和可制造性。」砍成「…合理的压降和」，
    页面上看起来像正文缺失。

    ★ 只用句末标点（。；！？）截断。早先还把「，、」当候选，结果第 33 课
    的摘要变成「…Metal Layer 是不同高度的道路，」——以逗号结尾，读者会
    以为这段话被吃掉了尾巴。宁可硬截补省略号，也不要留半句话。
    """
    if len(s) <= n:
        return s
    head = s[:n]
    for marks in ("。", "；", "！", "？"):
        k = head.rfind(marks)
        if k >= n * 0.35:
            return head[:k + 1]
    # 整段没有句末标点（长句 / 分号串），硬截并明确标出省略
    return head.rstrip("，、的和与 ；") + "…"


def esc_table_cell(s):
    return (s or "").replace("|", "\\|").replace("\n", " ").strip()


def note_box(text):
    """Word 里常用「单格表格」当提示框，标签和正文靠两个空格分隔。

    直接输出会把「本课范围」和后面整段正文粘成一行（如
    「本课范围  本课先学习…」），读者分不清哪是标签哪是内容。
    这里把第一处双空格断成「**标签** 正文」，标签为空或太长时保持原样。
    """
    s = (text or "").strip()
    if not s:
        return ""
    # 注意：必须先用原始空白判断分隔，不能先 re.sub(\s+," ") 折叠 ——
    # 折叠会把「标签␣␣正文」的双空格也压成一个，标签就分不出来了。
    m = re.match(r"^(.{1,18}?)[ \t\u3000]{2,}(\S.*)$", s, re.S)
    if m:
        tag, body = m.group(1).strip(), re.sub(r"\s+", " ", m.group(2)).strip()
        return "**%s** %s" % (tag, body)
    return re.sub(r"\s+", " ", s)


def fix_unbalanced_quotes(body):
    """修补 Word 原文里「行尾引号被吞掉」的 Tcl 代码行。

    实例：第 12 课的 dbGet 示例，最后一行写成
        puts "BOX    = [dbGet $m.box]
    少了收尾的引号 —— 这段粘进 Innovus 会直接语法错误。
    Word 的自动排版偶尔会吃掉行尾引号，解析器拿到的就是残句。

    做法：逐行统计引号数，若某行双引号是奇数且该行不是续行结尾（\\），
    且下一行不是它的延续，就在行尾补一个引号。只补不删，其它行不动。
    """
    lines = body.split("\n")
    out = []
    for i, ln in enumerate(lines):
        # 去掉 Tcl 注释部分再数引号（注释里的引号不影响语法）
        code_part = ln.split("#")[0] if ln.lstrip().startswith("#") else ln
        if code_part.count('"') % 2 == 1:
            nxt = lines[i + 1] if i + 1 < len(lines) else ""
            # 下一行如果是同一个 puts 的续行（以 ] 或 " 结尾），不算残缺
            if not ln.rstrip().endswith("\\") and not nxt.lstrip().startswith(("]", '"')):
                ln = ln.rstrip() + '"'
        out.append(ln)
    return "\n".join(out)


def render(items):
    """把元素序列转成 markdown 片段。"""
    out = []
    last_head = ""
    fig_seen = {}          # 图片文件名 → 首次出现的图注简称，用于标注「同一张图」
    for it in items:
        t = it["t"]
        if t in ("h1", "h2", "h3") and it.get("text"):
            last_head = it["text"][:24]
        if t == "h1":
            # 章内一级就用 ###，保持「一课一章」
            out.append("### " + it["text"])
        elif t == "h2":
            out.append("#### " + it["text"])
        elif t == "h3":
            # 渲染器只支持到 ####（h4），h3 再降级会原样输出 #####。
            # 小标题改用加粗行，视觉上仍与上一级区分。
            out.append("**" + it["text"] + "**")
        elif t == "code":
            # 目录树这类不是 Tcl 代码，语言标记按内容猜一下，
            # 避免目录树被当成 tcl 高亮（颜色会很花）。
            body = fix_unbalanced_quotes(it["text"].rstrip())
            lines = body.split("\n")
            # 目录树有两种写法：Unicode 制表符（├ └ │）和纯 ASCII（|-- `-- |）。
            # Word 原文常常是后者，只认 Unicode 会把 ASCII 目录树判成 tcl。
            tree_like = sum(1 for l in lines
                            if l.lstrip().startswith(("├", "└", "│", "|--", "`--", "|   "))
                            or l.lstrip().startswith("|"))
            first = lines[0].strip() if lines else ""
            # 语言判定按内容特征，不要按行数猜。
            # 早期写成 `len(lines) <= 2 → text`，把两行的 Tcl 命令
            # （如 checkPlace / reportDensityMap）也判成纯文本，丢掉了高亮。
            tcl_tokens = ("dbGet", "puts", "set ", "foreach", "if {", "proc ",
                          "getPlaceMode", "getOptMode", "getAnalysisMode",
                          "checkPlace", "checkDesign", "verifyConnectivity",
                          "reportDensityMap", "earlyGlobalRoute", "reportCongestion",
                          "timeDesign", "check_timing", "report_analysis_coverage",
                          "report_timing", "report_constraint", "saveDesign",
                          "saveNetlist", "defOut", "place_opt_design", "optDesign",
                          "sroute", "addRing", "addStripe", "globalNetConnect",
                          "verifyPowerVia", "verify_drc", "createPlaceBlockage",
                          "deletePlaceBlockage", "setPlaceMode", "create_clock",
                          "set_analysis_view", "setOptMode", "setDensityMapMode",
                          "getFPlanMode", "setFPlanMode", "checkFPlan", "checkFPlanSpace",
                          "saveFPlan", "loadFPlan", "writeFPlanScript", "checkPinAssignment",
                          "report_narrow_channel", "editPowerVia", "report_timing",
                          "getSrouteMode", "setSrouteMode", "getAddStripeMode",
                          "setAddStripeMode", "getAddRingMode", "setAddRingMode",
                          "create_floorplan", "editPin", "placeInstance",
                          "setInstancePlacementStatus", "floorPlan", "addHaloToBlock",
                          "createPlaceBlockage", "createRouteBlockage",
                          "createPinGroup", "assignIoPins", "legalizePin",
                          "loadIoFile", "saveIoFile", "editPin",
                          # CTS / CCOpt 命令（第 17 课起）
                          "get_ccopt_property", "set_ccopt_property",
                          # SDC / 时序约束命令（第 18 课起大量出现）
                          "create_clock", "create_generated_clock", "report_clocks",
                          "set_clock_uncertainty", "set_clock_latency",
                          "set_max_transition", "set_case_analysis",
                          "set_propagated_clock", "check_timing",
                          "report_analysis_coverage", "report_constraint",
                          "create_library_set", "create_constraint_mode",
                          "create_rc_corner", "create_delay_corner",
                          "create_analysis_view", "set_analysis_view",
                          # NDR / Route Type / NanoRoute（第 19 课起）
                          "add_ndr", "create_route_type", "setNanoRouteMode",
                          "getNanoRouteMode", "setRouteMode", "getRouteMode",
                          "check_design", "update_constraint_mode",
                          # Post-CTS 优化 / Hold 修复相关（第 21 课起）
                          "deleteAllCellPad", "setOptMode", "getOptMode",
                          # Post-CTS 物理质量 / 拥塞分析（第 23 课起）
                          "congRepair", "refinePlace", "checkPlace",
                          "reportDensityMap", "getDensityMapMode", "setDensityMapMode",
                          "reportCongestion", "earlyGlobalRoute",
                          "addPlacementBlockage", "createPlacementBlockage",
                          "setPlaceMode -place_global_place_io_pins",
                          # Clock Tree ECO（第 24 课起）
                          "modify_ccopt_skew_group", "clock_post_route_repair",
                          "gui_ctd_highlight", "gui_ctd_open",
                          "delete_ccopt_skew_group", "create_ccopt_skew_group",
                          "man clock_post_route_repair", "man ccopt",
                          "deleteAllCellPadding", "setCellPad", "report_timing -early",
                          "optDesign -postCTS", "timeDesign -postCTS",
                          "update_io_latency", "optDesign", "routeDesign",
                          "delete_ndr", "addRoutingRule", "setAttribute",
                          "set_ccopt_property route_type",
                          "ccopt_design -check_prerequisites",
                          "get_clocks", "get_ports", "get_pins",
                          # 注意：不要把裸 "source " 当 Tcl 特征。
                          # shell 里也常用 source xxx.sh（如 source cadence_setup.sh），
                          # 会把阶段一/二的 shell 块误判成 tcl。
                          # Tcl 的 source 多用于加载 .tcl / .sdc，用更具体的形式匹配。
                          "source reports/", "source ./", ".tcl\n", "source $",
                          "create_ccopt_clock_tree_spec", "ccopt_design",
                          "report_ccopt_clock_trees", "report_ccopt_skew_groups",
                          # CTS 报告深度分析（第 26 课起）
                          "report_ccopt_clock_tree_structure",
                          "report_ccopt_pin_insertion_delays",
                          # CTS 验收 / 时序收敛（第 27-28 课起）
                          "report_analysis_views", "report_analysis_coverage",
                          "report_qor", "checkFPlanSpace", "reportGateInfo",
                          "set_ccopt_property target_skew",
                          # CTS 排查（第 29 课起）
                          "report_ccopt_worst_chain", "report_ccopt_trial",
                          # Interactive ECO（第 32 课起）
                          "ecoAddRepeater", "ecoChangeCell", "ecoDeleteRepeater",
                          "ecoPlace", "ecoRoute", "displayBufTree",
                          "getUsefulSkewMode", "setUsefulSkewMode",
                          # Routing（第 33 课起）
                          "globalRoute", "detailRoute", "add_tracks", "check_tracks",
                          "setNanoRouteMode -routeBottomRoutingLayer",
                          # Post-Route（第 35 课起）
                          "setExtractRCMode", "extractRC", "setDelayCalMode",
                          "verifyProcessAntenna", "globalDetailRoute",
                          # Chip Finishing / Signoff（第 36 课起）
                          "addFiller", "checkFiller", "addEndCap", "addWellTap",
                          "verifyEndCap", "verifyWellTap", "addDeCap",
                          "addDeCapCellCandidates", "reportDeCap",
                          "setViaFill", "setMetalFill", "addViaFill", "addMetalFill",
                          "verifyMetalDensity", "verifyCutDensity",
                          "trimMetalFillNearNet", "streamOut", "defOut",
                          "saveNetlist", "rcOut",
                          # OptCTS（第 31 课起）
                          "setUsefulSkewMode", "getUsefulSkewMode",
                          "optDesign -postCTS -incr", "optDesign -postCTS -hold",
                          "gui_ctd_open", "clock_opt_design", "set_ccopt_mode",
                          "get_ccopt_clock_trees", "ccopt_check_and_flatten_illegal_boundaries",
                          "deleteHaloFromBlock", "createRouteBlk", "deleteRouteBlk",
                          "setPlaceMode", "setRouteMode", "setAnalysisMode",
                          "read_lef", "read_verilog", "read_def", "read_sdc",
                          "checkDesign", "verifyConnectivity", "place_design",
                          "file mkdir", "open ", "close $", "error ")
            # LEF / 工艺片段常以注释开头，所以不能只看首行；
            # 出现 MACRO / SIZE..BY / SYMMETRY 这类 LEF 关键字就按纯文本。
            lef_like = any(l.strip().startswith(("MACRO ", "LAYER ", "VIARULE ", "SITE "))
                           for l in lines) or ("SYMMETRY " in body and " ;" in body)
            if tree_like:
                lang = "text"                      # 目录树：纯文本，别高亮
            elif lef_like:
                lang = "text"                      # LEF 片段，不高亮成 Tcl
            elif any(tok in body for tok in tcl_tokens):
                # 命中任何 Tcl 关键字/命令 → tcl（注释以 # 开头的 Tcl 也算）
                lang = "tcl"
            elif first.startswith(("#", "$")) or (" " not in first and len(lines) <= 2):
                # 没有 Tcl 特征、又像终端命令 → shell
                lang = "shell"
            else:
                lang = "tcl" if len(lines) > 2 else "text"
            out.append("```%s\n%s\n```" % (lang, body))
        elif t == "li":
            out.append("- " + it["text"])
        elif t == "fig":
            cap = (it.get("cap") or "").replace("|", "／").strip()
            if not cap:
                # 少数图（封面大图、附录重复图）在 Word 里没有独立图注，
                # 用文件名和所处小节给个可辨识的描述，不写空的「课件插图」。
                ctx = last_head or "本课"
                cap = "%s 配图" % ctx
            # 同一张图在本课被引用多次时，后面几次标一句「同前」，免得读者
            # 以为是重复贴错图。见 parse_stage3_docx.dedupe_figs 的说明：
            # 这类重复属于原 Word 文档设计，不在解析层删图。
            # 只标「图 N：…」这种正文编号图；「附图 A-x」是附录的刻意复用，
            # 加了反而显得啰嗦。
            fn = it.get("file") or ""
            is_body_fig = bool(re.match(r"^\s*图\s*[0-9]", cap))
            if fn in fig_seen:
                if is_body_fig:
                    cap = "%s（同前文 %s）" % (cap, fig_seen[fn])
            elif is_body_fig:
                m = re.match(r"^\s*图\s*[0-9]+", cap)
                fig_seen[fn] = m.group(0).strip() if m else "配图"
            out.append(":::fig %s | %s\n:::" % (it["file"], cap))
        elif t == "table":
            rows = it["rows"]
            header = rows[0]
            body = rows[1:]
            if len(header) < 2:
                # 单格表在原文里是说明框，直接当段落，避免渲染成畸形表格
                out.append(note_box(header[0] if header else ""))
                continue
            lines = ["| " + " | ".join(esc_table_cell(c) for c in header) + " |",
                     "|" + "|".join(["---"] * len(header)) + "|"]
            for r in body:
                cells = [esc_table_cell(c) for c in r]
                if len(cells) < len(header):
                    cells += [""] * (len(header) - len(cells))
                lines.append("| " + " | ".join(cells[:len(header)]) + " |")
            out.append("\n".join(lines))
        else:
            txt = it["text"].strip()
            # 跳过 Word 里的页眉/元信息行：它们进了正文只会显得杂乱
            if re.match(r"^阶段三[｜|]\s*40nm\s*INNOVUS", txt):
                continue
            if re.match(r"^第\s*\d+\s*/\s*\d+\s*课时", txt):
                continue
            if re.match(r"^第\s*[一二三四五六七八九十\d]+\s*[讲課]", txt):
                continue
            out.append(txt)
    # 列表项之间用单换行，否则 markdown 会把每个 - 拆成独立段落，行距过大
    merged, buf = [], []
    for x in out:
        if not x or not x.strip():
            continue
        if x.startswith("- "):
            buf.append(x)
        else:
            if buf:
                merged.append("\n".join(buf)); buf = []
            merged.append(x)
    if buf:
        merged.append("\n".join(buf))
    return "\n\n".join(merged)


def split_l123(items):
    """把前3课文档按 Heading1 里的「第 N 课时」切成 3 份。"""
    parts = [[] for _ in range(3)]
    cur = -1
    for it in items:
        if it["t"] == "h1":
            for i, key in enumerate(SPLIT_H1):
                if it["text"].startswith(key):
                    cur = i
                    break
        if cur >= 0:
            parts[cur].append(it)
    return parts


def main():
    cache = {}
    for name in ("l123", "l4", "l5", "l6", "l7", "l8", "l9", "l10", "l11", "l12", "l13", "l14", "l15", "l16", "l17", "l18", "l19", "l20", "l21", "l22", "l23", "l24", "l25", "l26", "l27", "l28", "l29", "l30", "l31", "l32", "l33", "l34", "l35", "l36", "l37"):
        with open(os.path.join(SRC, name + ".json"), encoding="utf-8") as f:
            cache[name] = json.load(f)

    l123_parts = split_l123(cache["l123"])
    for i, p in enumerate(l123_parts):
        print("l123 第%d课时: %d 元素" % (i + 1, len(p)))

    written = []
    for idx, (src, no, lid, title, en, anchor) in enumerate(LESSONS):
        if src == "l123":
            items = l123_parts[idx]
        else:
            items = cache[src]
        # 第一个 h1 往往就是「第 N 课时｜...」本身，和章标题重复，去掉
        start = 0
        if items and items[0]["t"] == "h1":
            start = 1
        body = render(items[start:])
        # 单章：章标题用课时名
        md = ["---",
              "id: %s" % lid,
              "no: %s" % no,
              "stage: 3",
              "title: %s" % title,
              "en: %s" % en,
              # 阶段三一课 = 课表上的一个课时。hours 写 0 会让课页显示「课表学时 0」，
# 看起来像没排进课表，所以按 1 课时计（模块总学时由 INNOVUS_MAINLINE 统计）。
              "hours: 1",
              "tags: [Innovus, 40nm, 项目实操]",
              "summary: %s" % _summary(items, title),
              "---",
              "",
              "## %s {#%s}" % (title, anchor),
              "",
              body,
              ""]
        path = os.path.join(CONTENT, lid + ".md")
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(md))
        n_fig = sum(1 for it in items if it["t"] == "fig")
        written.append((lid, len(items), n_fig))
        print("%s  %s  %d 元素  %d 图" % (no, lid, len(items), n_fig))

    print("\n共写出 %d 门课" % len(written))


if __name__ == "__main__":
    main()