# -*- coding: utf-8 -*-
"""用 power 课件为模板，组装 Synthesis（综合）3D 互动课件"""
import io, os

ROOT = "web/3d"
tpl = io.open(os.path.join(ROOT, "power/app.html"), encoding="utf-8").read()

doc    = io.open("tools/_syn_doc.html", encoding="utf-8").read()
scene  = io.open("tools/_syn_scene.js", encoding="utf-8").read()
scenes = io.open("tools/_syn_scenes.js", encoding="utf-8").read()
quiz   = io.open("tools/_syn_quiz.js", encoding="utf-8").read()

s = tpl

# 1) 标题与角标
s = s.replace("<title>IC 后端设计 · 功耗分析 3D 互动学习</title>",
              "<title>IC 后端设计 · 综合 Synthesis 3D 互动学习</title>", 1)
s = s.replace('<div class="lab">3D LAB · POWER</div>',
              '<div class="lab">3D LAB · SYNTHESIS</div>', 1)

# 2) 正文
a = s.index('<main class="doc">')
b = s.index("</main>") + len("</main>")
s = s[:a] + doc.strip().lstrip() + s[b:]

# 3) build 函数区：从「电源网络配色」注释起到 const SCENES 之前
a = s.index("/* 电源网络配色")
b = s.index("const SCENES = {")
s = s[:a] + scene.rstrip() + "\n\n" + s[b:]

# 4) SCENES
a = s.index("const SCENES = {")
b = s.index("\n};", a) + len("\n};")
s = s[:a] + scenes.rstrip() + s[b:]

# 5) 自测题
a = s.index("  var Q = [")
b = s.index("\n  ];", a) + len("\n  ];")
s = s[:a] + "  " + quiz.strip() + s[b:]

# 6) 图例避让：这门课控件多（最多两排），固定 bottom:20px 会被控件压住。
#    每次渲染控件后按控件实际高度把图例往上抬。
old = "  legendEl.innerHTML = sc.legend || '';\n}"
new = ("  legendEl.innerHTML = sc.legend || '';\n"
       "  /* 控件可能换行成两排，图例跟着抬到它上方，否则会叠在一起 */\n"
       "  requestAnimationFrame(function(){\n"
       "    legendEl.style.bottom = ((ctrlsEl.offsetHeight || 0) + 28) + 'px';\n"
       "  });\n"
       "}")
assert s.count(old) == 1, "renderControls 注入点不唯一：%d" % s.count(old)
s = s.replace(old, new, 1)

out = os.path.join(ROOT, "synthesis/app.html")
os.makedirs(os.path.dirname(out), exist_ok=True)
io.open(out, "w", encoding="utf-8").write(s)
print("wrote", out, len(s), "bytes")