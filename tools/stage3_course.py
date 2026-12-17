"""阶段三的课内路线。章锚点、学时和完成事件仍由原课页处理。"""
from html import escape as e
from pathlib import Path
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
 20: ((1,2,3,5,6,7,8),(4,9,10)), 21: ((1,2,4,6,7,8),(3,10,13)),
 22: ((1,2,3),(4,5,6,7,8,9,10,14)), 23: ((1,2,3,4,5,7),(8,10,12,13)),
 24: ((1,2,3,4,5),(6,9,11,12,16)), 25: ((1,2,3,4),(6,8,9,10)),
 26: ((1,2,3,4),(10,12)), 27: ((1,2,3,4,5),(6,7,9,10,12)),
 28: ((1,2,4),(5,6,8,9,10,14,16)), 29: ((1,2,3,4,7),(10,14,15)),
 30: ((1,2,3,8),(4,5,6,7,10,14)), 31: ((1,11),(2,8,13,15)),
 32: ((1,2),(12,15)), 33: ((1,2,4,5,6),(3,9,10,11)), 34: ((1,2,7,10),(3,4,11)),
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


def questions(n, case, extra):
    _, q, yes, no, why, recall, _ = case
    options = [(yes,1), (no,0)]
    if n % 7 in (0,2,3,6):
        options.reverse()
    buttons = ''.join(f'<button type="button" data-choice="{v}">{e(label)}</button>' for label,v in options)
    pairs = [x.split('？',1) for x in recall] + extra
    parts = [f'<div class="s3-test"><p><b>01 · 情境判断</b>　{e(q)}</p>'
             f'<div class="s3-choices">{buttons}</div><output aria-live="polite"></output>'
             f'<details><summary>参考答案与推理</summary><p>{e(yes)}。{e(why)}</p></details></div>']
    for i, (prompt, answer) in enumerate(pairs,2):
        title = e(prompt.rstrip("？") + "？")
        parts.append(f'<details class="s3-recall"><summary><b>{i:02}</b> {title}</summary>'
                     f'<p>{e(answer)}</p><button type="button" data-self="ok">已掌握</button> '
                     '<button type="button" data-self="retry">再练一次</button></details>')
    return ('<p>先作答，再展开解析。第一题自动判断，其余题请口述后对照评分。本页练习不计入账号成绩。</p>'
            f'<div class="s3-meter"><output aria-live="polite">已掌握 0 / {len(parts)}</output>'
            '<button type="button" data-review>只看待复习</button><button type="button" data-reset>重做</button></div>'
            + ''.join(parts))


def render(n, raw, md, case, interview, prev, block_re):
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

    def chapter_index(indices, label, cue):
        items, targets = [], []
        for i in indices:
            if i not in topics:
                continue
            title = topics[i].splitlines()[0].lstrip('# ')
            title = re.sub(r'\s*\{#[^}]+\}$', '', title)
            items.append(f'<li><a href="#topic-{i}">{e(title)}</a></li>')
            if f'**{cue}**' in topics[i]:
                targets.append(i)
        if len(targets) != 1:
            raise ValueError(f'第 {n} 课需要一处可见的{cue}')
        return (f'<details class="s3-index"><summary>{label}目录 · {len(items)} 节</summary>'
                f'<ol>{"".join(items)}</ol></details>', targets[0])

    def render_part(i):
        if i not in topics:
            return ''
        return f'<div class="s3-topic" id="topic-{i}" tabindex="-1">{md(topics[i])}</div>'

    concepts, example = chapter_index(concept, '概念', '先看例子')
    practical, task = chapter_index(lab, '实操', '跟做提示')
    refs = []
    for i in range(1, len(chunks)):
        if i in concept or i in lab:
            continue
        title, _, text = chunks[i].partition('\n')
        if text.strip():
            refs.append(f'<details class="s3-ref"><summary>{e(title.lstrip("# "))}</summary>{md(text)}</details>')
    bank, q, yes, _, why, _, outcome = case
    shortcuts = (f'<nav class="s3-jump" aria-label="本课重点"><a href="#topic-{example}">读例题</a>'
                 f'<a href="#topic-{task}">看跟做提示</a><a href="#quiz">试着回答</a></nav>')
    theory = block('scene') + block('goal') + shortcuts + concepts + md(chunks[0]) + ''.join(map(render_part,concept))
    exercise = block('本课实训') + practical + (
        f'<div class="s3-desk"><b>没有 Innovus 时</b>　{e(q)}'
        f'<p>先写下判断和依据，在自测第 1 题验证。下载后也可在实训包根目录运行 <code>python lesson.py {n}</code>。'
        '仅使用教学数据时，未实际执行的检查记为 NOT RUN。</p></div>'
        '<p><b>上机前</b>　使用授权工程的工作副本。核对 Top、库、单位、活动视图及命令帮助。'
        '截图来自不同教学环境，示意图只辅助理解。leon 的 45 nm 参数需按实际工程替换。</p>'
    ) + ''.join(map(render_part,lab))
    if screenshot:
        exercise += md(screenshot[0])
    exercise += block('lab') + f'<div class="s3-brief"><b>本课验收</b> {e(outcome)}</div>' + block('check')
    exercise += block('leon 项目脚本')
    if refs:
        exercise += '<h3>选读 · 工程细节与排错</h3>' + ''.join(refs)
    extra = []
    if 'quiz' in blocks:
        extra = [x.split('|',1) for x in blocks['quiz'][3].splitlines() if x.strip()]
    quiz = questions(n,case,extra)
    iv = (f'<h3>如果面试官问我　{e(q)}</h3><details class="s3-talk"><summary>练习口述</summary>'
          f'<p>我的判断是{e(yes)}。{e(why)}</p><p><b>追问</b>　怎样证明这个判断成立？</p><p>{e(outcome)}</p></details>'
          f'<h3>题库关联 · 第 {bank} 题</h3><p>{interview["q_html"]}</p>'
          '<details class="s3-talk"><summary>参考回答和追问</summary>'
          '<p>以下项目经历与数字仅供练习。请按自己实际完成的工作回答，区分上机结果和桌面案例。</p>'
          f'{interview["a_html"]}{interview["extra_html"]}</details><a href="/interview/">查看完整题库 →</a>')
    links = ''.join(f'<a href="#{key}">{title}</a>' for key,title in SECTIONS)
    out = [f'<nav class="s3-nav" aria-label="课内导航">{links}</nav>']
    for i, ((key,title),body) in enumerate(zip(SECTIONS,(theory,exercise,quiz,iv)),1):
        out.append(f'<div class="s3-part" id="{key}"><h3 class="s3-title"><i>{i:02}</i>{title}</h3>{body}</div>')
    return re.sub(r'<img src="/fig/([^"]+)"', reserve_image, ''.join(out))
