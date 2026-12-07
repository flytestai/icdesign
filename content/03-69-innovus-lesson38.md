---
id: 03-69-innovus-lesson38
no: 41
stage: 3
title: 第 9 课时｜Floorplan：Row、Site、布线轨道与物理单元
en: Floorplan Rows, Sites, Tracks and Physical Cells
hours: 1
tags: [Innovus, Floorplan, Row, Site, Track, Tap, EndCap]
summary: 审计宏旁 Row 的连续性与方向，区分摆放网格与布线轨道，并按工艺规则检查物理单元的预留空间。
---

## 第 9 课时｜Floorplan：Row、Site、布线轨道与物理单元 {#l9}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：从[第 8 课](/lesson/03-39-innovus-lesson8/#l8)的 Macro/Halo 方案出发，选一段行、一个边界 Pin、一处宏旁短行进行核对。
- 交付：三处位置的标注截图、可用 Site 数、涉及的 LEF 对象和修改前后记录。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

### 一、同一坐标要过三种网格检查

第 3 课认识了 Row 和 Site，第 9 课用它们找出 Floorplan 看上去宽敞却放不下单元的原因。选中宏单元的边缘后，要把可摆单元、能画金属形状、能接线这三个问题分开问。

| 对象 | 从哪里核对 | 出错会看到什么 |
|---|---|---|
| Row / Site | 当前 Floorplan 的行起点、方向、Site 类型和重复次数，配合标准单元 LEF 的 SITE、SIZE 与 SYMMETRY | 单元落不到合法起点、多高度单元找不到连续匹配的行 |
| 制造网格 | 技术 LEF 的 MANUFACTURINGGRID 与数据库单位，导出 DEF 时核对 UNITS | 矩形边或端口坐标落在非法位置，后续几何检查报错 |
| Routing Track | DEF 的 TRACKS 或项目生成的布线轨道，按层核对起点、步宽和方向 | Pin 图形实际覆盖的可用 track 太少，换层后也可能放不下 Via |

例如练习中某段有效长度为 1.08 µm，Site 节距为 0.18 µm，从可用行起点到行末有 6 个 Site。左右端部各要留 1 个 Site，剩下 4 个连续 Site。设库里有个 5-Site 宽单元，即使全局利用率很低，这一段也放不下它。再核对该窗口是否存在制造、Well Tap 或最短 Row 限制，决定保留、剪裁或回到第 8 课调整 Macro/Halo。使用网格计数前先把端点换算到同一数据库单位。

### 二、Innovus 里逐项检查

:::fig innovus-doc-11.png | 真实 Innovus 版图界面。①在右侧对象列表查看 Row 的可见性。②放大 Core 内的平行行。③沿宏边和行相接的位置逐段检查。
89,53
62,62
28,47
:::

1. 恢复第 8 课设计，在右侧显示面板打开 Row 和宏单元。选 Core 中部一段作为参照，记录行的起点和方向。
2. 放大宏角，比较靠边两行的连续长度、Site 类型和方向。用标尺量有效长度，再从导出的 DEF 读取相应的 ROW 记录。若视觉间隔与 DEF 数值不同，核对显示倍率、DEF 单位以及 Halo 和实际剪行的区别。
3. 对照相邻两行的朝向、库单元的合法对称性和电源引脚位置。针对多高度单元另查连续行和电源轨接法。项目可以镜像相邻行，具体组合由 PDK 与库决定。

:::fig stage3-lab-cadence-rows.png | Cadence 文档中的真实 Specify Floorplan 窗口。①选择 Advanced。②对照 Row 选项中的方向、Site、Spacing 和行高。③查看设置所对应的版图行。
66,10
89,21
14,57
:::

:::fig innovus-doc-10.png | 真实 Innovus 网格视图。①定位右侧显示控制。②放大网格交点，再切换目标金属层确认实际布线轨道。
89,46
50,54
:::

4. 按第 5–6 课的 Pin 清单选一只靠近拐角的边界 Pin，只显示该 Pin、所在金属层和轨道。选中 Pin 核对形状和层，再判断形状覆盖了几条符合规则的轨道，包括 Via 落点的空间。坐标中心落轨只是起点，实际可达性还要结合 Pin 图形与 PDK。
5. 若 Pin 仅靠图形尖角碰到轨道，记录层和坐标，回到第 6 课修改对应 Pin 约束。若短行由额外的 Halo 或 Blockage 切出，先查清它的保护对象，从较小的调整着手，改完重查宏边和轨道。

:::fig innovus-doc-34.png | 真实 Innovus 单元属性窗口。①选中版图中的单元。②在属性窗口查 Master、坐标与朝向，核对实际库中对应的物理单元定义。
19,38
77,47
:::

### 三、哪些物理单元现在就要预留

| 单元 | Floorplan 阶段要决定什么 | 实机检查 |
|---|---|---|
| EndCap | 哪些行端、宏角或边界要保护，允许使用哪个 Master | 放大一段普通行与宏角同类行，核对端点是否覆盖 |
| Well Tap | 使用的 Tap Master、允许距离、交错策略和域边界规则 | 量查代表性位置，查看宏切断后的空档 |
| Tie High / Tie Low | 哪些常量端需要专用单元、Fanout 和距离如何限制 | 按项目规定安排插入阶段，抽查常量网络与逻辑负载 |
| Filler / Decap | 预留空间，明确插入阶段与库支持 | 后续按项目流程插入并复查电源网、放置和几何 |

先查 PDK 和项目脚本，确认库中是否内置相关结构。Tap 与 EndCap 的插入顺序、具体距离和 Master 由项目决定。Floorplan 若暂未插入，应在验收记录写明责任人和执行节点。

### 四、提交一次 Row 审计

| 点位 | 交付记录 | 自查 |
|---|---|---|
| 宏边短行 | 行方向、Site 节距、连续可用 Site 数与最小需求 | 明确该段是保留、剪裁还是改变宏旁约束 |
| 边界 Pin | Net、层、坐标、可用轨道和阻挡物 | 若移动 Pin，确认组序与相邻 Pin 规则仍满足 |
| 物理单元 | 当前 EndCap/Tap 状态、库规则出处和待办归属 | 未执行检查写 NOT RUN，避免把默认显示当成通过 |

完成后将截图与 ROW/TRACKS 片段归档为 `l09_row_audit`，供[第 10 课](/lesson/03-40-innovus-lesson9/#l10)估算约束区域内的合法面积。可对照 [Cadence Innovus 19.11 用户指南 · Standard Cell Rows](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=245)。
