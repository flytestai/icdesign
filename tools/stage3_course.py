"""阶段三的课内路线。章锚点、学时和完成事件仍由原课页处理。"""
from html import escape as e
from pathlib import Path
import csv
import hashlib
import json
import re
import struct
from functools import lru_cache

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / "training/stage3"
# 每课按原稿小节选取概念、上机，其余作为按需展开的工程参考。
ROUTES = {
 1: ((1,2,4,5),(6,7,8,10)), 2: ((1,2),(3,4,5,6,10)), 3: ((1,2,3,6),(5,7,8,9,14)),
 4: ((1,2,3,4),(5,7)), 5: ((1,2,3),(4,8)), 6: ((1,2,3,4),(5,7,8)),
 7: ((1,2,4,7,8),(3,12,13,15)), 8: ((1,2,3,4,7),(6,8,9)),
 9: ((1,2,7),(3,4,8)), 10: ((1,2,5),(3,4,6,7,8)), 11: ((1,6,7),(2,3,4,8)),
 12: ((1,3),(2,4,5,9)), 13: ((1,2,5),(3,4,10)), 14: ((1,4),(2,3,5,7,10)),
 15: ((2,3,4,5,7,8),(1,11,12)), 16: ((2,3,6),(1,4,5,7,8,9,10,11)), 17: ((2,3,4,5,6,7),(1,8,10,12,14,11)),
 18: ((2,3,4,5,6,7),(1,8,10)), 19: ((1,2,3,4,5,6,7),(9,10)),
 20: ((1,2,3,5,6,7,8),(4,9,10)), 21: ((1,2,7,8,6),(3,4,10,13)),
 22: ((1,2,3),(4,5,6,7,8,9,10,14)), 23: ((1,2,3,4,5,7),(8,10,12,13)),
 24: ((1,2,3,4,5),(6,9,11,12,16)), 25: ((1,2,3,4),(6,8,9,10)),
 26: ((1,2,3,4),(10,12)), 27: ((1,2,3,4,5),(6,7,9,10,11,12)),
 28: ((1,2,4),(5,6,8,9,10,14,16)), 29: ((1,2,3,4,7),(10,11,17,14,15)),
 30: ((1,2,3,8),(4,5,6,7,10,14)), 31: ((1,11),(2,8,9,13,15)),
 32: ((1,2),(12,15,17)), 33: ((1,2,4,5,6),(3,9,10,11)), 34: ((1,2,7,10),(3,13,14,4,11)),
 35: ((1,2,3,4,5),(15,16,12,17)), 36: ((1,3,4,7,8),(2,5,6,10,11)),
 37: ((1,2,3,4,6),(8,9,10,11)), 38: ((1,),(2,3,4)), 39: ((6,7),(1,2,3,4)),
 40: ((2,3,4,6),(1,9,13)), 41: ((1,2,3,5),(4,6,7,12))
}
SECTIONS = [('concept','概念学习'),('practice','跟做实操'),('quiz','课后自测'),('interview','面试题')]


@lru_cache(maxsize=None)
def figure_size(name):
    """预留真实图幅，跳转到实操和自测时，前面的延迟加载图片不会把目标挤走。"""
    with (ROOT / "web/fig" / name).open("rb") as stream:
        if name.endswith(".png"):
            stream.seek(16)
            return struct.unpack(">II", stream.read(8))
        if name.endswith((".jpg", ".jpeg")):
            stream.seek(2)
            while stream.read(1) == b"\xff":
                marker = stream.read(1)
                size = int.from_bytes(stream.read(2), "big")
                if marker in (b"\xc0", b"\xc1", b"\xc2"):
                    height, width = struct.unpack(">xHH", stream.read(5))
                    return width, height
                if size < 2:
                    break
                stream.seek(size - 2, 1)


def reserve_image(match):
    size = figure_size(match[1])
    if not size:
        return match[0]
    w, h = size
    return f'{match[0]} width="{w}" height="{h}"'


def read_cases():
    cases = {}
    for line in (LAB / "cases/lessons.txt").read_text(encoding="utf-8").splitlines():
        num, bank, question, yes, no, why, *recall, outcome = line.split('|')
        if len(recall) != 4 or int(num) in cases or not all('？' in q for q in recall):
            raise ValueError(f'第 {num} 课自测格式有误')
        cases[int(num)] = (int(bank), question, yes, no, why, recall, outcome)
    if cases.keys() != ROUTES.keys():
        raise ValueError("需要每课一组实训题")
    return cases


@lru_cache(maxsize=1)
def study_guides():
    data = json.loads((ROOT / 'content/stage3-study.json').read_text(encoding='utf-8'))
    if set(data) != {str(n) for n in ROUTES}:
        raise ValueError('阶段三需为每个课时提供一份学习指引')
    return data


def questions(n, case, extra, guide):
    _, q, yes, no, why, recall, _ = case
    options = [(yes, 1), (no, 0)]
    if n % 7 in (0, 2, 3, 6):
        options.reverse()
    buttons = ''.join(f'<button type="button" data-choice="{v}">{e(label)}</button>' for label, v in options)
    # 题序调整不应移走旧题的复习标记。
    def key(prompt):
        return hashlib.sha256(prompt.encode()).hexdigest()[:16]

    def revisit(target, label):
        return f'<a class="s3-revisit" href="#{target}">回看{label} ↑</a>'

    parts = [f'<div class="s3-test" data-qid="{key(q)}"><p><b>01 · 判断</b>　{e(q)}</p>'
             f'<div class="s3-choices">{buttons}</div><output aria-live="polite"></output>'
             f'<details><summary>参考答案与推理</summary><p>{e(yes)}。{e(why)}</p>'
             + revisit('worked', '例子') + '</details></div>']
    basics = [x.split('？', 1) for x in recall]
    pairs = basics[:2] + [extra[0], (guide['question'], guide['answer']),
                          (guide['symptom'] + '先查什么？', guide['fix'])] + basics[2:] + extra[1:]
    for i, (prompt, answer) in enumerate(pairs, 2):
        title = e(prompt.rstrip("？") + "？")
        label = {2:'基础', 3:'基础', 4:'应用', 5:'变式', 6:'排错'}.get(i, '进阶')
        back = revisit('diagnose', '排错') if i == 6 else (
            revisit('practice', '操作') if i > 6 else revisit('worked', '例子'))
        parts.append(f'<details class="s3-recall" data-qid="{key(title)}"><summary><b>{i:02} · {label}</b> {title}</summary>'
                     f'<p>{e(answer)}</p><button type="button" data-self="ok">已掌握</button> '
                     f'<button type="button" data-self="retry">再练一次</button> {back}</details>')
    return ('<p>第一轮做 6 题。第 1 题选答案，其余先口述再展开。标为「再练一次」的题可以跨课复习。</p>'
            '<div class="s3-meter"><output aria-live="polite">本轮 0 / 6</output>'
            '<button type="button" data-review>只看待复习</button><button type="button" data-reset>重做本课</button></div>'
            '<div class="s3-save" role="status"></div><div class="s3-backlog"></div>'
            + ''.join(parts[:6]) + f'<details class="s3-more"><summary>进阶题库 · {len(parts)-6} 题</summary>'
            + ''.join(parts[6:]) + '</details>')


def report_exercise(n):
    """直接从实训包取数，让网页和离线练习使用相同的版本与视图。"""
    if n not in (30, 39):
        return ''
    names = (['post_cts_before', 'post_cts_candidate'] if n == 30 else
             ['route_eco_base', 'route_eco_trial', 'route_eco_retry'])
    reports = []
    for name in names:
        with (LAB / 'cases' / (name + '.csv')).open(encoding='utf-8-sig') as f:
            rows = {(r['check'], r['view']): r for r in csv.DictReader(f)}
            if not rows or any(r['unit'] != 'ps' for r in rows.values()):
                raise ValueError(name)
            reports.append(rows)
    header = '<th>检查 / 视图</th><th>原版</th><th>试修</th>' + ('<th>重试</th>' if n == 39 else '')
    table = []
    for check, view in reports[0]:
        cells = ''.join(f'<td>{int(r[check, view]["wns"]):+d}</td>' for r in reports)
        table.append(f'<tr><th scope="row">{e(check)} / {e(view)}</th>{cells}</tr>')
    why = ('扫描保持从 ＋8 变成 −5 ps。即使其余三格都转正，仍要回到 scan_ff 的短路径。' if n == 30 else
           '功能保持从 ＋8 变成 −3 ps，第一次试修不能交接。重试恢复到 ＋9 ps，还要复核原标记、连通和同版寄生。')
    return ('<div class="s3-case"><b>看报告做决定 · 试修版能交接吗？</b>'
            '<p>实训包模拟数据，每格是该视图最差余量，单位 ps。先找从正变负的一格。</p>'
            f'<div class="tbl"><table><thead><tr>{header}</tr></thead><tbody>{"".join(table)}</tbody></table></div>'
            f'<details><summary>核对判断依据</summary><p>{why}</p></details></div>')


def render(n, raw, md, case, interview, lessons, block_re):
    blocks = {}
    # 截图及其操作指引与实训任务一起呈现，避免落入上一节的选读折叠区。
    screenshot = re.search(r'^\*\*实机对照 ·\*\* [^\n]+\n\n:::fig [^\n]+\n(?:[\d.]+,[\d.]+\n)+:::', raw, re.M)
    if screenshot:
        raw = raw[:screenshot.start()] + raw[screenshot.end():]
    def separate(m):
        k, title = m[1], m[2] or ''
        if k in ('scene','goal','lab','check','quiz') or (k == 'note' and title.startswith(('本课实训','leon'))):
            key = title if k == 'note' else k
            if key in blocks:
                raise ValueError(f'第 {n} 课重复组件 {key}')
            blocks[key] = m
            return '\n'
        return m[0]
    raw = block_re.sub(separate, raw)
    def block(key):
        return md(blocks[key][0]) if key in blocks else ''
    pattern = r'(?m)(?=^#{3,4} )' if n <= 3 else r'(?m)(?=^### )'
    chunks = re.split(pattern, raw)
    concept, lab = ROUTES[n]
    active = concept + lab
    if len(set(active)) != len(active) or min(active) < 1 or max(active) >= len(chunks):
        raise ValueError(f'第 {n} 课的小节映射需要更新')
    # 目标、场景等组件移走后，部分旧标题已没有正文。
    topics = {}
    for i in active:
        title, _, body = chunks[i].partition('\n')
        if body.strip():
            title = re.sub(r'^(#{3,4} )[一二三四五六七八九十]+(?:之[一二三四五六七八九十]+)?、', r'\1', title)
            topics[i] = title + '\n' + body

    guide = study_guides()[str(n)]
    core = guide['core']
    if not set(core) <= topics.keys() or len(core) != len(set(core)):
        raise ValueError(f'第 {n} 课必学小节有误')

    def cue(indices, label):
        matches = []
        for i in indices:
            if i not in topics:
                continue
            pattern = rf'^\*\*{label}\*\*　.+$'
            matches.extend(re.findall(pattern, topics[i], re.M))
            topics[i] = re.sub(pattern, '', topics[i], flags=re.M)
        if len(matches) != 1:
            raise ValueError(f'第 {n} 课需要一处{label}')
        return md(matches[0])

    example = cue(concept, '先看例子')
    hint = cue(lab, '跟做提示')

    def section(indices, label):
        items, sections = [], []
        required = 0
        for i in indices:
            if i not in topics:
                continue
            title, _, body = topics[i].partition('\n')
            name = e(re.sub(r'\s*\{#[^}]+\}$', '', title.lstrip('# ')))
            tag = '必学' if i in core else '进阶'
            items.append(f'<li><a href="#topic-{i}">{tag} · {name}</a></li>')
            anchor = f'class="s3-topic" id="topic-{i}" tabindex="-1"'
            if i in core:
                sections.append(f'<div {anchor}>{md(topics[i])}</div>')
                required += 1
            else:
                # 原有小节锚点仍由 Markdown 标题生成。
                inner = topics[i] if '{#' in title else body
                sections.append(f'<details {anchor}><summary><small>进阶</small> {name}</summary>{md(inner)}</details>')
        optional = len(items) - required
        index = (f'<details class="s3-index"><summary>{label}目录 · {required} 节必学 · {optional} 节进阶</summary>'
                 f'<ol>{"".join(items)}</ol></details>')
        if optional:
            index += f'<button type="button" class="s3-expand" data-label="{label}">展开全部{label}进阶</button>'
        return index, ''.join(sections)

    concepts, theory_text = section(concept, '概念')
    practical, practice_text = section(lab, '实操')
    refs, prompts = [], []
    for i in range(1, len(chunks)):
        if i in active:
            continue
        title, _, text = chunks[i].partition('\n')
        if text.strip():
            bucket = prompts if n == 32 and 3 <= i <= 10 else refs
            bucket.append(f'<details class="s3-ref"><summary>{e(title.lstrip("# "))}</summary>{md(text)}</details>')

    def lesson_link(number, text, anchor):
        return f'<a href="/lesson/{lessons[number]}/#{anchor}">{text}</a>'

    bank, _, _, _, _, _, outcome = case
    entry = (lesson_link(n - 1, f'第 {n-1} 课', 'handoff') if n > 1 else '从这里开始')
    exit_link = (lesson_link(n + 1, f'交给第 {n+1} 课 →', 'concept') if n < 41 else
                 '<a href="/lesson/03-01-innovus-plan/#course-mainline">复盘整个项目 →</a>')
    shortcuts = ('<nav class="s3-jump" aria-label="本课重点"><a href="#worked">读例题</a>'
                 '<a href="#practice">跟着做</a><a href="#diagnose">遇到问题</a><a href="#quiz">做 6 题</a></nav>')
    theory = (block('scene') + f'<div class="s3-input"><b>从哪里接手</b>　{e(guide["input"])} · {entry}</div>'
              + block('goal') + shortcuts + f'<div id="worked" class="s3-example">{example}</div>'
              + f'<div data-walk="{n}"></div>' + concepts + md(chunks[0]) + theory_text)
    practice = (f'<div class="s3-steps"><b>本课实训 · {e(guide["title"])}</b>'
                f'<p><strong>01　动手</strong>　{e(guide["action"])}</p>'
                f'<p><strong>02　核对</strong>　{e(guide["pass"])}</p>{hint}</div>'
                f'<details class="s3-ref" id="diagnose"><summary>排错练习 · {e(guide["symptom"])}</summary>'
                f'<p>{e(guide["fix"])}</p><a href="#handoff">复查交接条件 ↓</a></details>'
                + report_exercise(n))
    if n == 22:
        practice += ('<div class="s3-desk"><b>首次建树先读三列</b><p>树名 → 应收到时钟的脚 → 实际参与平衡的脚。'
                     '例如预期 128 个，只有 120 个参与平衡。先查差异的 8 个名字，再确认是否应该参与。</p>'
                     + lesson_link(28, '第 28 课 · 对照树报告和具体路径', 'worked') + '</div>')
    if prompts:
        practice += '<h3>独立考核 · 卡在哪一步就打开哪一步</h3>' + ''.join(prompts)
    practice += (f'<details class="s3-ref"><summary>没有 Innovus？用离线实训包练习</summary>'
                 f'<p>下载<a href="/downloads/stage3-innovus-lab.zip">实训包</a>，解压后在根目录运行 '
                 f'<code>python lesson.py {n}</code>。练习项目为 stage3_block。先口述依据，未实际执行的项目标为 NOT RUN。</p></details>'
                 '<p class="s3-safety">上机前请核对工程副本的顶层、库、单位和视图。leon 为 45 nm 读码参考，'
                 '命令和参数按本机版本及项目替换。配图与教学数据仅用于对照。</p>'
                 + practical + practice_text)
    if screenshot:
        practice += md(screenshot[0])
    practice += ('<details class="s3-ref" id="full-lab"><summary>完整实训任务和操作清单</summary>'
                 + block('本课实训') + block('lab') + '</details>'
                 + f'<div class="s3-brief" id="handoff"><b>本课验收</b>　{e(outcome)}<p>{exit_link}</p></div>'
                 + '<details class="s3-ref"><summary>学完进阶后 · 完整验收清单</summary>' + block('check') + '</details>')
    if 'leon 项目脚本' in blocks or refs:
        practice += '<h3>项目速查 · 脚本与工程参考</h3>'
    if 'leon 项目脚本' in blocks:
        practice += '<details class="s3-ref"><summary>leon 项目脚本 · 逐行对照</summary>' + block('leon 项目脚本') + '</details>'
    if refs:
        practice += '<h3>选读 · 工程细节与排错</h3>' + ''.join(refs)
    extra = [x.split('|', 1) for x in blocks['quiz'][3].splitlines() if x.strip()]
    quiz = questions(n, case, extra, guide)
    iv = (f'<h3>{e(guide["talk"])}</h3><details class="s3-talk"><summary>练习口述 · 先说判断，再给证据</summary>'
          f'<p>我会从{e(guide["input"])}入手。{e(guide["action"])}</p>'
          f'<p><b>怎么验收？</b>　{e(guide["pass"])}</p>'
          f'<p><b>追问</b>　{e(guide["symptom"])}怎么办？</p><p>{e(guide["fix"])}</p></details>'
          f'<h3>题库关联 · 第 {bank} 题</h3><p>{interview["q_html"]}</p>'
          '<details class="s3-talk"><summary>参考回答和追问</summary>'
          '<p>以下项目经历与数字仅供练习。请按自己实际完成的工作回答，区分上机结果和桌面案例。</p>'
          f'{interview["a_html"]}{interview["extra_html"]}</details><a href="/interview/">查看完整题库 →</a>')
    links = ''.join(f'<a href="#{key}">{title}</a>' for key,title in SECTIONS)
    out = [f'<nav class="s3-nav" data-period="{n}" aria-label="课内导航">{links}</nav>']
    for i, ((key,title),body) in enumerate(zip(SECTIONS,(theory,practice,quiz,iv)),1):
        out.append(f'<div class="s3-part" id="{key}"><h3 class="s3-title"><i>{i:02}</i>{title}</h3>{body}</div>')
    return re.sub(r'<img src="/fig/([^"]+)"', reserve_image, ''.join(out))
