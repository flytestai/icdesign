# -*- coding: utf-8 -*-
"""用 power 课件为模板，组装 DFT 3D 互动课件"""
import io, os

ROOT = "web/3d"
tpl = io.open(os.path.join(ROOT, "power/app.html"), encoding="utf-8").read()

doc   = io.open("tools/_dft_doc.html", encoding="utf-8").read()
scene = io.open("tools/_dft_scene.js", encoding="utf-8").read()
scenes= io.open("tools/_dft_scenes.js", encoding="utf-8").read()
quiz  = io.open("tools/_dft_quiz.js", encoding="utf-8").read()

s = tpl

# 1) 标题与角标
s = s.replace("<title>IC 后端设计 · 功耗分析 3D 互动学习</title>",
              "<title>IC 后端设计 · DFT 可测性设计 3D 互动学习</title>", 1)
s = s.replace('<div class="lab">3D LAB · POWER</div>', '<div class="lab">3D LAB · DFT</div>', 1)

# 2) 正文
a = s.index('<main class="doc">')
b = s.index("</main>") + len("</main>")
s = s[:a] + doc.rstrip() + s[b:]

# 3) build 函数区（配色常量 → SCENES 之前）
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
s = s[:a] + quiz.rstrip() + s[b:]

out = os.path.join(ROOT, "dft/app.html")
os.makedirs(os.path.dirname(out), exist_ok=True)
io.open(out, "w", encoding="utf-8").write(s)
print("wrote", out, len(s), "bytes")
