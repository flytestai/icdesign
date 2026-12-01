#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把阶段三的 4 个 Word 课件解析成结构化 JSON，并导出随文图片。

只依赖标准库（zipfile + ElementTree），本机没有 python-docx。

输出：
  .build-docx/<name>.json   每份文档的元素序列
  web/fig/stage3-<lesson>-NN.png   随文图片

元素类型：
  h1 / h2 / h3  标题（按 Word 的 Heading 级别）
  p             正文段落
  code          代码块（Word 里 CodeBlock 样式的连续段落合并）
  li            列表项（ListBullet / ListNumber）
  fig           图片（带 media 文件名）
  table         表格（二维数组）
"""
import json
import os
import re
import shutil
import zipfile
from xml.etree import ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, ".build-docx")
FIG = os.path.join(ROOT, "web", "fig")

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

DOCS = [
    ("l123", r"C:\Users\Administrator\Downloads\阶段三_前3课_40nm_INNOVUS项目实操课件.docx"),
    ("l4", r"C:\Users\Administrator\Downloads\阶段三_前4课.docx"),
    ("l5", r"C:\Users\Administrator\Downloads\阶段三_第05课_IOBoundary与IOPin规划及管脚分布实战.docx"),
    ("l6", r"C:\Users\Administrator\Downloads\阶段三_第06课_IOPin约束文件_PinGroup_Bus顺序与自动化分配实战.docx"),
    ("l7", r"C://Users//Administrator//Downloads//阶段三_第07课_Macro摆放基础与SRAM_ROM位置规划实战_一致版.docx"),
    ("l8", r"C://Users//Administrator//Downloads//阶段三_第08课_MacroHalo与Placement_RoutingBlockage及通道规划实战.docx"),
    ("l9", r"C://Users//Administrator//Downloads//阶段三_第09课_Powerplan基础与电源网络规划_Part1.docx"),
    ("l10", r"C://Users//Administrator//Downloads//阶段三_第10课_Powerplan进阶_PG_Via_SpecialRoute_FollowPin与MacroPG.docx"),
    ("l11", r"C://Users//Administrator//Downloads//阶段三_第11课_Powerplan收尾与电源网络优化_IRDrop_EM基础分析.docx"),
    ("l12", r"C://Users//Administrator//Downloads//阶段三_第12课_Floorplan综合检查与项目交接实战.docx"),
    ("l13", r"C://Users//Administrator//Downloads//阶段三_第13课_Placement基础与标准单元全局布局实战.docx"),
    ("l14", r"C://Users//Administrator//Downloads//阶段三_第14课_PlacementDensity目标密度与拥塞分析实战.docx"),
    ("l15", r"C://Users//Administrator//Downloads//阶段三_第15课_Placement时序驱动优化与Setup_Hold初步分析.docx"),
    ("l16", r"C://Users//Administrator//Downloads//阶段三_第16课_Placement收尾与PreCTS验收_CTS交接实战.docx"),
    ("l17", r"C://Users//Administrator//Downloads//阶段三_第17课_CTS基础与时钟树结构实战.docx"),
    ("l18", r"C://Users//Administrator//Downloads//阶段三_第18课_CTS前置条件与时钟约束检查实战.docx"),
    ("l19", r"C://Users//Administrator//Downloads//阶段三_第19课_CCOpt_Spec与CTS参数配置实战.docx"),
    ("l20", r"C://Users//Administrator//Downloads//阶段三_第20课_Innovus正式运行CTS与结果初步分析.docx"),
    ("l21", r"C://Users//Administrator//Downloads//阶段三_第21课_PostCTS优化与Hold修复实战.docx"),
    ("l22", r"C://Users//Administrator//Downloads//阶段三_第22课_PostCTS_DRV修复与Clock_Data_Path质量检查.docx"),
    ("l23", r"C://Users//Administrator//Downloads//阶段三_第23课_PostCTS_Placement优化与拥塞分析.docx"),
    ("l24", r"C://Users//Administrator//Downloads//阶段三_第24课_CCOpt_Clock_Tree_ECO与局部时钟树优化.docx"),
    ("l25", r"C://Users//Administrator//Downloads//阶段三_第25课_多时钟域_GeneratedClock与ClockGating的CTS处理实战.docx"),
    ("l26", r"C://Users//Administrator//Downloads//阶段三_第26课_ClockTree报告分析_InsertionDelay_Skew_Latency与QoR评估.docx"),
    ("l27", r"C://Users//Administrator//Downloads//阶段三_第27课_ClockTree优化_降低Skew_InsertionDelay与ClockPower.docx"),
    ("l28", r"C://Users//Administrator//Downloads//阶段三_第28课_CTS完整验收与PostCTS时序收敛实战.docx"),
    ("l29", r"C://Users//Administrator//Downloads//阶段三_第29课_CTS异常综合排查实战_ClockTree_SetupHold_DRV_MMMC.docx"),
    ("l30", r"C://Users//Administrator//Downloads//阶段三_第30课_CTS全流程综合实战与阶段考核_PreCTS到RouteHandoff.docx"),
    ("l31", r"C://Users//Administrator//Downloads//阶段三_第31课_OptCTS优化实战_PostCTS时钟树与数据路径联合优化.docx"),
    ("l32", r"C://Users//Administrator//Downloads//阶段三_第32课_OptCTS高级优化_ClockTreeECO_UsefulSkew与PPA收敛.docx"),
    ("l33", r"C://Users//Administrator//Downloads//阶段三_第33课_Routing基础与GlobalRoute实战_Track_GCell_Congestion.docx"),
    ("l34", r"C://Users//Administrator//Downloads//阶段三_第34课_DetailedRoute详细布线实战_PinAccess_Via_DRC_SearchRepair.docx"),
    ("l35", r"C://Users//Administrator//Downloads//阶段三_第35课_PostRouteOptimization_RC提取_SI串扰_天线修复_PPA收敛.docx"),
    ("l36", r"C://Users//Administrator//Downloads//阶段三_第36课_Routing收尾与ChipFinishing_MetalFill_Density_Signoff_Handoff.docx"),
    ("l37", r"C://Users//Administrator//Downloads//阶段三_第37课_OptRoute实战_PostRouteECO_IncrementalRoute_DRC_Timing_QoR.docx"),
]


def rels_of(z):
    m = {}
    try:
        rt = ET.fromstring(z.read("word/_rels/document.xml.rels"))
        for r in rt:
            m[r.get("Id")] = r.get("Target")
    except KeyError:
        pass
    return m


def style_of(pn):
    ppr = pn.find(W + "pPr")
    if ppr is None:
        return ""
    ps = ppr.find(W + "pStyle")
    return (ps.get(W + "val") or "") if ps is not None else ""


def num_of(pn):
    """列表层级（有序/无序由样式名区分，这里只取是否有编号）。"""
    ppr = pn.find(W + "pPr")
    if ppr is None:
        return None
    npr = ppr.find(W + "numPr")
    return npr is not None


# 代码行的视觉特征：浅色底纹 + 等宽字体。
# 有些 Word 文档（第 17 课）不套 CodeBlock 样式，而是手工给命令段落
# 加浅蓝底纹（EEF3F8）+ Consolas 字体。只按样式名判断会把这些命令
# 全部当成普通正文，混在讲解里，读起来完全分不清哪些是要敲的命令。
MONO_FONTS = ("consolas", "courier new", "monaco", "menlo", "source code",
              "dejavu sans mono", "lucida console", "cascadia")


def is_code_like(pn) -> bool:
    """段落是否看起来像代码：几乎整段都用等宽字体，或带浅色底纹。

    要求「几乎整段」用等宽字体，是因为正文里偶尔会插一个等宽的单词
    （如函数名），那种不应该整段变成代码块。
    """
    runs = [r for r in pn.iter(W + "r")]
    if not runs:
        return False
    mono_chars = total_chars = 0
    for r in runs:
        txt = "".join(t.text or "" for t in r.iter(W + "t"))
        if not txt:
            continue
        total_chars += len(txt.strip())
        rpr = r.find(W + "rPr")
        font = ""
        if rpr is not None:
            rf = rpr.find(W + "rFonts")
            if rf is not None:
                font = (rf.get(W + "ascii") or rf.get(W + "hAnsi") or "").lower()
        if font and any(m in font for m in MONO_FONTS):
            mono_chars += len(txt.strip())
    if total_chars and mono_chars / total_chars >= 0.8:
        return True
    # 退一步看底纹：浅色背景（非纯白）也按代码处理
    ppr = pn.find(W + "pPr")
    if ppr is not None:
        shd = ppr.find(W + "shd")
        if shd is not None:
            fill = (shd.get(W + "fill") or "").upper()
            if fill and fill not in ("AUTO", "FFFFFF", "NONE"):
                return True
    return False


def parse(path):
    z = zipfile.ZipFile(path)
    rels = rels_of(z)
    root = ET.fromstring(z.read("word/document.xml"))
    body = root.find(W + "body")
    items = []

    def add_para(pn):
        text = "".join(x.text or "" for x in pn.iter(W + "t"))
        imgs = []
        for bl in pn.iter(A + "blip"):
            rid = bl.get(R + "embed")
            if rid and rid in rels:
                imgs.append(rels[rid])   # 保留相对路径，如 media/image1.png
        st = style_of(pn)
        if imgs:
            for im in imgs:
                items.append({"t": "fig", "media": im, "cap": text.strip()})
            if text.strip():
                return
            return
        if not text.strip():
            return
        low = st.lower()
        if low.startswith("heading"):
            lvl = re.sub(r"\D", "", st) or "1"
            items.append({"t": "h" + lvl, "text": text.strip()})
        elif "code" in low:
            items.append({"t": "code", "text": text.rstrip()})
        elif "list" in low:
            items.append({"t": "li", "text": text.strip()})
        elif is_code_like(pn):
            # 没套 CodeBlock 样式、但视觉上是代码的段落（第 17 课那种
            # 手工加底纹 + Consolas 的写法）。统一按 code 收，后面
            # merge_code 会把连续的行合成一个块。
            items.append({"t": "code", "text": text.rstrip()})
        else:
            items.append({"t": "p", "text": text.strip()})

    for node in body:
        tag = node.tag
        if tag == W + "p":
            add_para(node)
        elif tag == W + "tbl":
            # Word 里常用「单格表格」来排版代码块和说明框。
            # 如果不识别，里面的多行会被压成一行（实测：目录树
            # "innovus_lab/├── input/…" 全粘在一起），所以先判断：
            # 单元格里全是 CodeBlock 段落 → 按代码块输出，保留换行。
            trs = node.findall(W + "tr")
            if len(trs) == 1 and len(trs[0].findall(W + "tc")) == 1:
                tc = trs[0].findall(W + "tc")[0]
                inner = [x for x in tc if x.tag == W + "p"]
                styles = {style_of(x).lower() for x in inner}
                if inner and styles <= {"codeblock", "code"}:
                    lines = ["".join(x.text or "" for x in pn.iter(W + "t")).rstrip()
                             for pn in inner]
                    if any(l.strip() for l in lines):
                        items.append({"t": "code", "text": "\n".join(lines)})
                        continue
            rows = []
            for tr in trs:
                cells = []
                for tc in tr.findall(W + "tc"):
                    txt = "".join(x.text or "" for x in tc.iter(W + "t")).strip()
                    cells.append(txt)
                if any(c for c in cells):
                    rows.append(cells)
            if rows:
                items.append({"t": "table", "rows": rows})
    return items, z


def attach_captions(items):
    """Word 里图片和图注是两段：图在前，紧跟一段「图 N-M …」。

    把这段文字接成图片的图注，并从正文里移除，避免图注重复出现两次。
    """
    # 图注格式有好几种，实测遇到过的：
    #   图 1：xxx        图 1-2：xxx     图 A-1：xxx     附图 A-1 xxx
    # 早先的正则写的是 [A-Z]?[0-9]+，要求字母紧跟数字，
    # 于是「图 A-1：（附录图）」整条匹配不上 → 图注丢失，正文里还留着孤零零一行。
    CAP = re.compile(r"^\s*(图|附图)\s*(?:[A-Z]\s*[-–—]?\s*)?[0-9]+(?:[-–—.][0-9]+)?")

    out = []
    i = 0
    while i < len(items):
        cur = items[i]
        out.append(dict(cur))
        if cur["t"] == "fig":
            # 看后面是否紧跟图注
            j = i + 1
            while j < len(items) and items[j]["t"] not in ("fig",):
                cand = items[j]
                if cand["t"] == "p" and CAP.match(cand["text"]):
                    cap = cand["text"].strip()
                    # 若这张图已经有 cap，就拼在后面
                    prev = out[-1]
                    prev["cap"] = (prev.get("cap") or "") + (" " if prev.get("cap") else "") + cap
                    i = j          # 跳过这条图注段落
                    break
                if cand["t"] in ("h1", "h2", "h3", "table", "code"):
                    break
                j += 1
        i += 1
    # 第二轮：附录里「附图 A-1 ...」写在图片**前面**，这里补回去
    for k, it in enumerate(out):
        if it["t"] != "fig" or it.get("cap"):
            continue
        if k > 0 and out[k - 1]["t"] == "p" and CAP.match(out[k - 1]["text"]):
            it["cap"] = out[k - 1]["text"].strip()
    return out


def dedupe_figs(items):
    """【已停用自动去重，仅做提示】同一张图在正文里被引用两次时，报告出来。

    背景：第 25 课的 image2.png 被引用两回 —— 图 2「主时钟经过分频器产生
    派生时钟」和图 7「Generated Clock 与主时钟的派生关系」。原文确实是同一个
    rId 嵌了两遍，读者会看到两张一模一样的图。

    但试过几种自动去重判据，都会误伤「合订本」课（l123）：它把同一张主界面图
    在第 2 课、第 3 课、附录各引用一次，图注侧重不同（菜单入口 / 整体标注 /
    附图），是原文有意复用，删掉就破坏了原结构。
    靠图注文字重叠率也分不开（l123 那两处重叠 0.41，l25 那两处反而更低）。

    **结论：不去改内容，只把重复引用打印出来。**图号是正文里用中文引用的
    （「如图 7 所示」），擅自删图会让编号跳号，比重复更糟。真要处理应当回到
    原 Word 文档改，而不是在解析层猜。
    """
    seen = {}
    for it in items:
        if it["t"] != "fig":
            continue
        m = it.get("media")
        if not m:
            continue
        cap = (it.get("cap") or "").strip()
        if m in seen:
            print("  [提示] %s 被重复引用：先 %r，再次 %r（内容原样保留）"
                  % (m, seen[m][:22], cap[:22]))
        else:
            seen[m] = cap
    return items


def merge_code(items):
    """把连续的 CodeBlock 段落合并成一个代码块（Word 逐行存段落）。"""
    out = []
    for it in items:
        if it["t"] == "code" and out and out[-1]["t"] == "code":
            out[-1]["text"] += "\n" + it["text"]
        else:
            out.append(dict(it))
    return out


def shrink(path, max_w=900, max_bytes=420 * 1024):
    """【已停用】课程配图一律保留原始画质。

    早期为了省流量，对超过 420KB 的图做「缩到 900px + 量化成 256 色」。
    实测代价太大：量化后渐变和细线出现色带，Innovus 界面截图里的
    小字和表格线发糊，用户直接反馈「图片质量太低」。
    课程配图是教学内容，清晰度优先于体积，所以这里改成不做任何处理。

    保留函数名与签名，只把实现改成直接返回，避免调用处再改一遍；
    将来若要恢复压缩，改这个函数即可。
    """
    return


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(FIG, exist_ok=True)
    manifest = {}
    for name, path in DOCS:
        items, z = parse(path)
        items = merge_code(items)
        # 顺序很重要：attach_captions 先跑，把「图 N：…」段落挂到图对象上，
        # 去重才能靠图注区分「正文编号图」和「封面/附图复用」。
        # 反过来先去掉重，此时 cap 还是空的，判据全部失效（踩过）。
        items = attach_captions(items)
        items = dedupe_figs(items)
        # 导出图片：stage3-<name>-<media 序号>.png
        mapping = {}
        for it in items:
            if it["t"] != "fig":
                continue
            media = it["media"]
            if media in mapping:
                continue
            base = os.path.basename(media)
            dst_name = "stage3-%s-%s.png" % (name, re.sub(r"\D", "", base) or "x")
            # rels 里的 Target 是相对 word/ 的（形如 media/image1.png），
            # 少数文档会写成 /word/media/... 或带 ../，统一归一化。
            mpath = media.lstrip("/")
            if not mpath.startswith("word/"):
                mpath = "word/" + mpath
            mpath = mpath.replace("word/../", "")
            data = z.read(mpath)
            dst = os.path.join(FIG, dst_name)
            with open(dst, "wb") as f:
                f.write(data)
            shrink(dst)
            mapping[media] = dst_name
            it["file"] = dst_name
        for it in items:
            if it["t"] == "fig" and "file" not in it:
                it["file"] = mapping[it["media"]]
        with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=1)
        manifest[name] = {"items": len(items), "images": len(mapping)}
        print(f"{name}: {len(items)} 元素, {len(mapping)} 图片")
    json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()