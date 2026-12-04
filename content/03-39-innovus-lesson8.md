---
id: 03-39-innovus-lesson8
no: 40
stage: 3
title: 第 8 课时｜Macro Halo、Blockage 与通道规划
en: Lesson 8: Halo, Blockage and Channel Planning
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课把 Macro 摆到位，本课解决 Macro 周围的空间怎么保护。除 Halo 与四种 Blockage 的选择决策表之外，重点讲拥塞的量化判据：congestion map 颜色怎么读、overflow 不超过 1%、先进工艺 0.1%~0.2%，以及「route 大量 short 要回头查 place 拥塞图」这条因果判断。
---

## 第 8 课时｜Macro Halo、Blockage 与通道规划 {#l8}

:::goal 深入理解 Macro Halo 的作用、设置方法与检查方式；能独立完成 Placement Blockage 的类型和应用场景；能独立完成 Routing Blockage 的创建与层级控制；学习宏单元之间的通道（Channel）规划方法；在 Innovus 20.10 中完成 GUI 与 Tcl 实操；通过实际布局案例分析拥塞与布线风险。
:::
:::scene 上一课把 macro 摆好了。但摆好只是「位置对」，还有一堆问题没解决：macro 周围能不能摆标准单元？两个 macro 中间那条缝能不能走线？某个区域电源线很密，能不能不放单元？这些都要靠**约束**告诉工具。这一课讲三类约束怎么用，以及最常见的失败——**拥塞**怎么量化判断。
:::

:::term Soft Blockage | 软阻挡
**只在 place 阶段生效**的禁区。place 时不让摆单元，但 optCTS、route 阶段可以摆进去。适合「先空着，后面优化时允许占用」的场景。
:::

:::term Hard Blockage | 硬阻挡
**所有阶段都不允许**摆标准单元的禁区。电源 stripe 密集区、macro 出线通道这类「永远不能放东西」的地方用它。
:::

:::term Partial Blockage | 局部阻挡
带**百分比**的阻挡，限制该区域的单元密度（比如设 50%，表示这个区域内单元最多占一半面积）。用来缓解局部拥塞，而不是完全封死。
:::

:::term Overflow | 溢出量
拥塞的量化指标，表示「想走的线超出能走的轨道」多少，分横向（H）和纵向（V）。工程判据：一般不超过 1%，先进工艺（如 3nm）0.1%~0.2%。
:::

### 一、为什么需要 Halo 和 Blockage？

上一课我们已经把 SRAM / ROM 等 Macro 放到了合适位置。本课要解决的是：Macro 周围的空间怎样保护？标准单元能不能进入宏间通道？信号线是否应该经过某些金属层？

如果没有合理的 Halo 和 Blockage，可能出现以下问题：

- 标准单元过于靠近 Macro，导致宏引脚 Pin Access 困难。
- 宏间通道被标准单元挤占，长连线缺少 Buffer / Inverter 插入空间。
- 信号线经过不希望使用的金属层，造成局部拥塞或影响关键 IP。
- 电源条带、Via 和信号线在狭窄区域内争夺资源。
- 后续 Placement、CTS、Route 阶段出现新的拥塞和 DRC 风险。

#### 1.1 三种约束的核心区别

| 对象 | 主要限制什么 | 是否跟随 Macro 移动 | 典型用途 |
|---|---|---|---|
| Macro Halo | 宏周围的放置空间 | 是，Halo 关联到 Macro | 保护 Pin Access，预留局部空间 |
| Placement Blockage | 指定区域内的单元放置 | 否，独立区域对象 | 保护通道、限制局部密度 |
| Routing Blockage | 指定区域、指定金属层的布线 | 否，独立区域对象 | 限制关键区域的信号布线 |

Halo 是与 Macro 关联的放置保护区域；普通 Placement Blockage 是独立的放置约束；Routing Blockage 则限制指定金属层上的布线，三者不能混为一谈。

:::fig mh-overview.jpg | 图 8-1 一张图看懂本课三个对象：平面规划示意（电源环、Macro Halo、宏间 Channel）+ 五步规划流程 + 关键参数与经验取值
:::

**这张图怎么读** 它把本课的三个对象放到了同一张平面示意里，正好对应上面的对照表：

- **Macro Halo**：紧贴每个 Macro 的一圈窄条禁区，跟 Macro 绑定移动，作用是保护宏边缘的 Pin Access；
- **Placement / Routing Blockage**：独立画在版图上的矩形区域，用来封住电源 stripe 密集区、保护模拟 / PLL 等敏感区域；
- **Channel**：两个 Macro 之间预留的走线走廊，宽度要同时容纳信号线、Via、PG Straps 和插 Buffer 的空间。

**图里的五步流程** 就是本课后面实操的骨架：先摆好 Macro（上一课），再设 Halo（第二节）、打 Blockage（第三、四节）、规划通道（第五节），最后用拥塞图验收（四之二节的 overflow 判据）。往下学的时候，可以随时回到这张图确认自己处在哪一步。

**为什么电源规划也出现在这张图里** Halo 和 Blockage 的尺寸不是拍脑袋定的——macro 周围要留出电源 rail 和 strap 的位置，通道里也经常要穿电源线。所以这张图把电源网络画进了平面示意，提醒你：约束的宽度和位置，要和后面的 Powerplan（第 9、10 课）一起考虑，不然 powerplan 一做，Halo 里全是电源线，等于白留。

### 二、Macro Halo：原理、尺寸与设置

#### 2.1 Halo 是什么？

Halo 是围绕 Hard Macro、Black Box 或 Committed Partition 的放置保留区域。在指定 Halo 距离内，Innovus 不允许普通 Block / Standard Cell 放置，以降低宏边缘拥塞并保护 Pin Access。

Halo 与 Macro 绑定：如果 Macro 移动，Halo 会跟随 Macro 移动。它不是一块独立固定在 Core 坐标上的 Placement Blockage。

:::fig stage3-l8-2.png | 图 8-2 Edit Halo / Add Halo 的字段教学示意图（非真实软件截图）
:::

#### 2.2 Halo 的四个方向

| 方向 | 含义 | 教学示例 |
|---|---|---|
| Left | Macro 左侧预留距离 | 5 μm |
| Right | Macro 右侧预留距离 | 5 μm |
| Bottom | Macro 下侧预留距离 | 5 μm |
| Top | Macro 上侧预留距离 | 5 μm |

**命令参数顺序** addHaloToBlock 的四边参数顺序为 Left、Right、Bottom、Top。本课使用四边相同的 5 μm，避免初学时混淆非对称参数。

#### 2.3 Halo 数值应该设置多少？

没有适用于所有 40nm 设计的固定 Halo 数值。以下只作为练习时的起点，真实项目必须根据 Macro Pin 密度、宏周围 Buffer 需求、PG 结构、通道宽度和布线结果调整。

| Halo 尺寸（单边） | 用途理解 | 注意事项 |
|---|---|---|
| 1–2 μm | 较小的预留空间 | Pin 密度高时可能不够 |
| 3–5 μm | 教学练习的常见起点 | 需结合实际通道和 PG 规划 |
| 5–10 μm | 较宽的保护区域 | 会减少标准单元可用面积 |

#### 2.4 Tcl 添加 Halo

```tcl
# 给 u_sram0 添加四边对称 5um 的 Placement Halo
# 5um 仅为教学示例，实际值按项目规划决定
addHaloToBlock {5 5 5 5} -cell {u_sram0} -ori R0
# 给两个 SRAM 添加相同 Halo
addHaloToBlock {5 5 5 5} -cell {u_sram0 u_sram1} -ori R0
```

addHaloToBlock 的官方示例使用四边距离、目标实例和参考方向。Halo 的值应结合当前 Macro Orientation 与实际设计空间确认。

#### 2.5 删除 Halo

```tcl
# 删除所有 Block 的 Halo（请只在测试副本中操作）
deleteHaloFromBlock -allBlock
```

**操作风险** deleteHaloFromBlock -allBlock 会清除所有 Block Halo，不是只删除一个 SRAM 的 Halo。真实项目中执行前应先备份 Floorplan / 数据库，并确认影响范围。

### 三、Placement Blockage：四种类型

Placement Blockage 用来控制指定区域内哪些类型的实例可以放置。它通常在 Floorplan 阶段建立，用于保护宏间通道、预留特殊单元空间或限制局部密度。

:::fig stage3-l8-3.png | 图 8-3 Hard、Soft、Partial、Macro-Only Placement Blockage 类型示意
:::

| 类型 | 工具行为 | 常见用途 |
|---|---|---|
| Hard | 区域不能用于放置 Blocks 或 Cells | 必须保持空白的区域 |
| Soft | 普通 Placement 阶段避开；后续优化、CTS、ECO、Legalization 可放特定修复单元 | 宏间通道，保留 Buffer / Inverter 插入空间 |
| Partial | 限制区域内允许的最大放置密度 | 局部密度过高时降低拥塞 |
| Macro-Only | 区域不能放 Macro / Block，但 Standard Cell 可以使用 | 不希望其他宏进入，但允许标准单元利用 |

#### 3.1 Partial Blockage 的 density 怎么理解？

在 Innovus 的 Partial Placement Blockage 中，density 表示该区域允许的最大放置密度。例如 -density 50 表示该区域的放置密度最多为 50%，不是“把区域的 50% 面积完全封死”。

```tcl
# 在指定区域建立 Partial Placement Blockage
createPlaceBlockage -type partial -density 50 \
    -box {92 25 98 75} \
    -name pb_channel_partial
```

**特别容易混淆** 不要把 Innovus 的 -density 50 理解成“阻挡 50% 的面积”。它限制的是区域内允许的最大放置密度。

#### 3.2 创建 Soft Placement Blockage

```tcl
# 在两个 SRAM 之间创建 Soft Placement Blockage
# 坐标为教学示例，必须按实际 Floorplan 修改
createPlaceBlockage -type soft \
    -box {92 25 98 75} \
    -name pb_sram_channel
```

#### 3.3 创建 Hard Placement Blockage

```tcl
# 创建 Hard Placement Blockage
createPlaceBlockage -type hard \
    -box {92 25 98 75} \
    -name pb_keepout_hard
```

#### 3.4 删除指定 Placement Blockage

```tcl
# 删除刚才创建的指定 Soft Blockage
deletePlaceBlockage pb_sram_channel
```

创建 Placement Blockage 不会自动移动已经放好的单元。需要在后续 Placement / Legalization 流程中让工具重新处理，并检查密度和合法性。

### 四、Routing Blockage：控制指定金属层布线

Routing Blockage 用于限制指定区域内特定 Routing Layer 的布线。它不直接禁止 Standard Cell 放置，因此不能用 Routing Blockage 代替 Placement Blockage。

:::fig stage3-l8-4.png | 图 8-4 Routing Blockage 只限制指定金属层的示意图
:::

#### 4.1 为什么需要 Routing Blockage？

- 避免信号线经过噪声敏感的 Analog / PLL 区域。
- 保护已经预留给特定信号或后续工艺步骤的金属资源。
- 限制某些金属层经过宏间或宏边缘的局部区域。
- 控制层间资源分配，避免局部布线拥塞。

#### 4.2 创建 Routing Blockage

```tcl
# 在指定矩形区域禁止 M3、M4 信号布线
# -exceptpgnet 表示不阻挡 PG 网络
createRouteBlk -name rb_sram_channel \
    -layer {M3 M4} \
    -box {92 25 98 75} \
    -exceptpgnet
```

这里的 M3、M4 和坐标均为教学示例。真实项目必须使用 Technology LEF / 项目脚本中的实际金属层名称。

#### 4.3 删除 Routing Blockage

```tcl
# 删除指定 Routing Blockage
deleteRouteBlk -name rb_sram_channel
```

**特别提醒** 不要在没有确认 Macro Pin Access 的情况下，把 Macro 周围所有金属层都封死。LEF 中的 OBS 已经定义宏内部的布线阻挡；额外 Routing Blockage 应针对真正需要保护的区域和层。

### 四之一、四种 Blockage 怎么选：一张决策表

Placement Blockage 有四种，名字很像，用途完全不同。先给一张对照表：

| 类型 | Place 阶段 | OptCTS 阶段 | Route 阶段 | 用途 |
|---|---|---|---|---|
| **soft** | 不能摆 | **可以摆** | 可以摆 | 希望 place 时留空，后面允许占用 |
| **hard** | 不能摆 | 不能摆 | 不能摆 | 这块地**永久禁区** |
| **partial** | 按百分比 | 按百分比 | 按百分比 | 限制该区域单元密度 |
| **macro_only** | 可摆 stdcell | 可摆 stdcell | 可摆 stdcell | **只禁 macro**，stdcell 照放 |

**怎么选** 问自己一个问题：**这块地什么时候可以放东西？**

```text
永远不能放            → hard
place 时不能放，后面可以 → soft
能放但不要太密        → partial
只是不许放 macro      → macro_only
```

**最常搞混的两个：soft 和 hard**

新手容易以为「soft 比较轻，所以更常用」。实际上：

- **soft 的「软」指的是时间维度**（只在 place 阶段生效），不是「限制弱」；
- **hard 的「硬」指的是一直生效**。

**典型场景对照**

| 场景 | 该用哪种 | 理由 |
|---|---|---|
| mem 周围的 halo 区域 | hard 或 halo | 这块地永远要给 mem 出线留空间 |
| 某个模块暂时不想被占 | soft | place 时先空着，后面工具可以优化进去 |
| 电源 stripe 密集区 | hard | 走了电源线，就放不了 cell |
| 想让某区域稀疏一点 | partial + 百分比 | 降密度，缓解拥塞 |
| 不想让工具在这放 mem | macro_only | stdcell 可以进来填缝 |

**Partial 的 density 百分比怎么理解** 设 `density 50`，意思是：**这个区域内的单元总面积，不超过该区域面积的 50%**。不是「放一半的 cell」，而是「占一半的地方」。

### 四之二、Congestion：怎么量化「绕不通」

前面反复说「拥塞」，但拥塞到底怎么衡量？文档给了一个可量化的判据，这是实战里最有用的一条。

**4.7 Congestion 的本质**

```text
Congestion（拥塞）= 想走的线 超过了 能走的轨道
```

用一张图理解：

:::fig proj-image27.png | 图 8-5 Congestion Map。颜色越深表示该区域越拥塞，红色是重灾区。这张图是判断 FP 好坏的第一个依据。
:::

**颜色怎么读** 从浅到深，代表「需求 / 供给」的比值越来越高：

| 颜色 | 含义 | 要不要处理 |
|---|---|---|
| 白/浅蓝 | 很宽松 | 不用管 |
| 黄 | 有点挤 | 留意 |
| 橙 | 明显拥塞 | 需要处理 |
| 红 | 严重拥塞 | 必处理，否则 route 一定出问题 |

**4.8 Overflow：把拥塞变成一个数字**

光看颜色太主观，工具能给你具体数值：

```tcl
reportCongestion -hotSpot -overflow
```

| 参数 | 含义 |
|---|---|
| `-hotSpot` | 报出拥塞热点（最严重的那几个位置） |
| `-overflow` | 报溢出量 |

**Overflow 是什么** 简单说就是「多出来的线量」。它分两个方向：

| 方向 | 含义 |
|---|---|
| **H**（Horizontal） | 横向轨道溢出 |
| **V**（Vertical） | 纵向轨道溢出 |

**判据（文档给的实战经验值）**

```text
一般设计要求：overflow 不要超过 1%
先进工艺（如 3nm）：0.1% ～ 0.2%
```

| 工艺 | 可接受 overflow | 说明 |
|---|---|---|
| 40nm 等成熟工艺 | < 1% | 超过 1% 就要回头改 FP 或降密度 |
| 先进工艺（3nm 等） | 0.1% ～ 0.2% | 越先进越严格 |

**为什么先进工艺要求更严** 因为先进工艺的线更细、层更多但每层的余量更小，一点溢出就会导致局部完全绕不通。

**4.9 一个重要的因果判断**

记住这条链，能帮你在 project 出问题时快速定位：

```text
Floorplan 摆得不好
  ↓
place 之后 congestion map 大面积红色 / overflow 超标
  ↓
route 阶段大量 short 和 open
```

**所以**：**route 阶段看到大量 short，先回去看 place 的 congestion map，再回去看 FP。**

:::fig proj-image24.png | 图 8-6 打 Placement Blockage 的界面。选区域、选类型、填参数，快捷键 shift+y。
:::

:::fig proj-image25.png | 图 8-7 Halo 的效果。mem 四周留出一圈禁区，不允许摆 cell，给 mem 的出线留通道。
:::

:::fig proj-image26.png | 图 8-8 Routing Blockage 的设置界面。快捷键 shift+b，可以指定在哪几层禁止走线。
:::

:::fig proj-image29.png | 图 8-9 定义切角坐标的操作。这个在第 4 课讲过原理，这里是界面上的实际填法。
:::

**4.10 三条快捷键（省时间）**

| 快捷键 | 功能 |
|---|---|
| `shift + y` | 加/切换 Placement Blockage |
| `shift + b` | 加 Routing Blockage |
| `F3` | 切换 Placement Blockage 的类型 |

**`F3` 这个键值得单独说** 加了 blockage 之后发现类型选错了（该用 soft 用了 hard），不用删了重画，选中它按 `F3` 就能切换类型。这个操作文档里没细说，但实际很省事。

### 五、宏间通道 Channel 规划

Channel 是两个 Macro 之间、Macro 与 Core 边界之间，或 Macro 与其他物理对象之间预留的布线通道。通道宽度不足时，信号线、Via、PG Straps 和 Buffer 会争夺有限资源。

:::fig stage3-l8-5.png | 图 8-10 两个 SRAM 之间的通道净宽计算示意
:::

#### 5.1 通道净宽计算

假设两个 SRAM 的宏边界间距为 G = 40 μm，面对通道的两侧 Halo 各为 5 μm。

Channel 几何净宽 = G − Halo_A − Halo_B

= 40 − 5 − 5 = 30 μm

30 μm 是扣除两侧 Halo 后的几何净宽，不等于 30 μm 全部可用于信号布线。

:::fig mh-channel-dims.jpg | 图 8-11 带具体取值的通道规划示例：水平通道约 16 μm、垂直通道约 12 μm、Macro Halo 10 μm，以及电源网络 M1–M7 的分层占用剖面
:::

**和本课例子对比着看** 上面的算例是「间距 40 μm、Halo 各 5 μm、净宽 30 μm」；这张图给的是另一套常见取值——水平通道 16 μm、垂直通道 12 μm、Halo 10 μm。两套数字没有谁对谁错，再次说明：**通道宽度和 Halo 没有万能值**，取决于工艺、宏的 Pin 密度和电源结构，练习时取一套自洽的数值即可，真实项目按实测拥塞调整。

**M1–M7 剖面是这张图最有信息量的部分** 它回答了「净宽 30 μm 里到底还剩多少给信号」：

| 金属层 | 通道里通常被谁占用 | 对通道净宽的影响 |
|---|---|---|
| M1 / M2 | 标准单元电源 rail、单元内部走线 | 基本不参与通道长线布线 |
| M3–M5 | 信号主干 + 部分 PG strap | 通道的主力层，扣掉 strap 后才是信号轨道 |
| M6 / M7（顶层） | 电源环、粗 strap、block 顶层连线 | 常被 PG 占据，信号可用轨道更少 |

所以通道规划的正确心算是：**几何净宽 → 扣 PG 占用 → 扣 Via 落点 → 剩下的才是信号轨道**。只算几何宽度就宣布「够用」，是通道规划最常见的乐观错误——这一点和第六节 GUI 实操、第八节排查表里「通道仍然拥塞」那条现象是同一个根因。

#### 5.2 通道规划还要考虑什么？

- Macro Pin 数量、Pin 所在侧和 Pin Access 方向。
- 水平 / 垂直金属层方向，以及可用 Routing Layer 数量。
- Via 数量、PG Straps / Power Rails 占用空间。
- 穿越通道的信号数量、扇出和是否需要 Buffer。
- 宏的 LEF OBS、Halo 和其他 Placement / Routing Blockage。
- 试布线或 Global Route 后的拥塞图和 Overflow。

#### 5.3 AI 生成的宏间布局概念图

:::fig stage3-l8-6.png | 图 8-12 AI 生成的 SRAM 宏间通道概念图，仅用于理解布局关系；不是实际 GDS 或真实芯片照片。
:::

真实项目中应以 Innovus Layout Window、Global Route Congestion Map 和最终数据库为准，不应根据 AI 示意图直接照搬坐标或间距。

### 六、Innovus 20.10 GUI 实际操作

#### 6.1 操作前检查

先确认设计数据库已载入、Floorplan 已建立、目标 Macro 已存在。你之前上传的主界面底部显示过 Not in Memory；如果当前仍是该状态，先导入 / 恢复数据库再操作。

**操作前提** 不要在空白会话中添加 Halo 或 Blockage。先确认设计在内存中，并且已经有正确的 Die / Core 和 Macro 位置。

#### 6.2 在真实界面中找到 Floorplan 菜单

:::fig stage3-l8-7.png | 图 8-13 你提供的 Innovus 20.10 真实主界面，已标注 Floorplan 菜单和右侧 Blockage 显示区域。
:::

- 确认底部不再显示 Not in Memory。
- 点击顶部 Floorplan 菜单。
- 展开 Edit Floorplan 子菜单。
- 根据当前 20.10 界面选择 Edit Halo、Create Placement Blockage 或 Create Routing Blockage。
- 在 Layout Window 中选中目标 Macro 或绘制 Blockage 区域。

说明：你上传的截图是空白会话，只能标注真实存在的 Floorplan 菜单和 All Colors 面板。Edit Halo / Blockage 子菜单路径参考 Cadence Innovus Lab Manual 18.1；20.10 的具体菜单文字以你本机界面为准。

#### 6.3 GUI 添加 Halo

- 选择 Floorplan → Edit Floorplan → Edit Halo。
- 在 Edit Halo 窗口选择 Placement Halo。
- Specify Halo For 选择 Selected Blocks/Pad 或 All Macros。
- 选中目标 SRAM，例如 u_sram0。
- Top、Bottom、Left、Right 分别输入 5 μm（本课练习值）。
- 点击 Apply 查看效果，确认后点击 OK。
- 放大 Layout Window，检查 Halo 是否包围 Macro 四周。

#### 6.4 GUI 创建 Placement Blockage

- 选择 Floorplan 中的 Create Placement Blockage 工具，或使用当前版本提供的对应快捷入口。
- 在两个 SRAM 之间绘制矩形 Blockage 区域。
- 切换到 Select 模式，选中刚创建的 Blockage。
- 双击对象或按 q 打开 Attribute Editor。
- Type 选择 Soft（如果需要在后续优化 / CTS 中允许修复单元进入）。
- 确认名称和坐标后点击 OK。

#### 6.5 GUI 创建 Routing Blockage

- 在 Floorplan → Edit Floorplan 中选择 Create Routing Blockage，或使用对应工具图标。
- 在 Layout Window 中绘制需要限制布线的矩形区域。
- 选中 Routing Blockage，按 q 打开 Attribute Editor。
- 确认被阻挡的金属层，例如 M3 / M4。
- 如果项目要求 PG 网络仍可通过，确认属性允许 PG 网络通过。
- 点击 OK，回到 All Colors 面板打开 Routing Blockage 显示，检查区域和层设置。

**界面差异说明** 公开 Lab Manual 18.1 说明了 Edit Halo、交互式创建 Placement / Routing Blockage 和 Attribute Editor 检查方式；菜单位置和快捷键在不同版本 / 配置中可能略有不同。

### 七、Tcl 完整实操：给两个 SRAM 建立 Halo 和通道约束

:::fig mh-sixsteps.jpg | 图 8-14 从 Macro 摆放到拥塞检查的六步流程：初始 Floorplan → 设置 Halo → 定义 Blockage → 规划电源环 → 预留 Channel → 拥塞检查与迭代
:::

**这张图是本课实操的总纲** 下面的 Tcl 脚本不是六个孤立命令，而是按这六步流程走的。步骤和命令的对应关系：

| 流程步骤 | 本课对应操作 / 命令 | 所属小节 |
|---|---|---|
| 1. 初始 Floorplan（Macro 已摆好） | 上一课完成的摆放结果 | 第 7 课 |
| 2. 设置 Halo | `addHaloToBlock {5 5 5 5} -cell {...}` | 2.4 |
| 3. 定义 Blockage | `createPlaceBlockage` + `createRouteBlk` | 3.2 / 4.2 |
| 4. 规划电源环 / Rail | Powerplan 流程（预告） | 第 9、10 课 |
| 5. 预留 Channel | 宏间距 G − 两侧 Halo 的净宽计算 | 5.1 |
| 6. 拥塞检查与迭代 | `checkFPlan` / `checkPlace`，后续看 congestion map | 7 / 4.2 节 |

**注意最后一步是个环** 拥塞检查不达标时，回到第 2、3 步调整 Halo 宽度或 Blockage 范围，再检查一轮——这就是图里「迭代」的含义。四之二节的 overflow 判据（< 1%）就是判断要不要进入下一轮迭代的标准。

下面把本课命令串成一个完整练习。所有实例名、坐标、层名称和尺寸都要按实际项目修改。

```tcl
# ==========================================
# Innovus 20.10 Legacy Tcl - Halo / Blockage
# 教学示例：实际项目请替换实例名、坐标和金属层
# ==========================================
# 1. 给两个 SRAM 添加四边 5um Placement Halo
addHaloToBlock {5 5 5 5} \
    -cell {u_sram0 u_sram1} \
    -ori R0
# 2. 在 SRAM 之间建立 Soft Placement Blockage
createPlaceBlockage -type soft \
    -box {92 25 98 75} \
    -name pb_sram_channel
# 3. 在指定区域禁止 M3 / M4 信号布线，允许 PG 网络
createRouteBlk -name rb_sram_channel \
    -layer {M3 M4} \
    -box {92 25 98 75} \
    -exceptpgnet
# 4. 检查 Floorplan / Placement
checkFPlan
checkPlace
# 5. 保存 Floorplan 与设计数据库
saveFPlan ../output/floorplan_macro_blk.fp
saveDesign ../output/floorplan_macro_blk.enc
```

#### 7.1 删除本课练习对象（仅测试副本）

```tcl
# 删除指定 Placement Blockage
deletePlaceBlockage pb_sram_channel
# 删除指定 Routing Blockage
deleteRouteBlk -name rb_sram_channel
# 如需删除所有 Block Halo，谨慎使用：
deleteHaloFromBlock -allBlock
```

**不要直接在正式项目执行清理命令** deleteHaloFromBlock -allBlock 会删除所有 Block Halo。删除前请保存数据库并确认影响范围。

### 八、常见问题与排查

:::fig mh-good-bad.jpg | 图 8-15 良好实践与不良实践对比：Halo 不足、Blockage 铺得过大、通道被挤占三类典型反例，及各维度的工程建议
:::

**先看反例，再查自己的设计** 排查表里的每一条现象，都能在这张图的某个不良实践里找到原型：

| 不良实践 | 图中表现 | 对应排查表现象 | 纠正方向 |
|---|---|---|---|
| Halo 太窄 | Halo 只有 2 μm 不到，cell 贴着 macro 边缘 | Macro 边缘仍有标准单元靠近 / Pin 无法访问 | 按 Pin 密度加大单边距离（练习值 5 μm 起步） |
| Blockage 铺得过大 | 一大片 hard blockage 盖住半个通道 | Hard Blockage 造成时序恶化 / route 绕不通 | 只封真正需要保护的区域，能用 soft / partial 就不用 hard |
| 通道被挤占 | 宏间通道塞满标准单元，Buffer 无处可插 | 通道仍然拥塞 | 用 Soft Blockage 保住 Buffer 插入空间，核对净宽 |

**这张图的用法建议** 它适合当作 FP 评审时的对照清单：把设计里每个 macro 周围、每个宏间通道和图里的「良好实践」逐一比对，偏差最大的那一项，往往就是后面 route 阶段 short 扎堆的位置——也就是四之二节那条因果链的起点。

| 现象 | 可能原因 | 处理方法 |
|---|---|---|
| Macro 边缘仍然有标准单元靠近 | Halo 没有设置 / 图层未显示 / Halo 选择对象错误 | 检查 Halo 类型、实例选择和显示状态 |
| Soft Blockage 内仍出现 Buffer | Soft Blockage 允许部分修复单元进入 | 确认是否本来就需要保留 Buffer 空间 |
| Hard Blockage 造成时序恶化 | Buffer / Inverter 无法进入通道 | 评估改成 Soft 或 Partial |
| Partial Blockage 后密度仍然很高 | density 值理解错误或区域设置不合理 | 检查 -density 最大允许密度并重新 Placement |
| Route 仍经过指定区域 | Routing Blockage 没有覆盖目标层或区域 | 检查 Layer、Box 和 Blockage 属性 |
| SRAM Pin 无法访问 | Routing Blockage 覆盖了 Pin Access 路径 | 缩小阻挡区域 / 调整层，检查 Macro LEF OBS |
| 创建 Blockage 后原有单元没移动 | Blockage 不会自动移动已有实例 | 重新运行 Placement / Legalization 并检查 |
| 通道仍然拥塞 | 几何宽度够但 Pin、Via、PG 和信号需求过大 | 重新规划宏位置、通道宽度和可用金属层 |

#### 8.1 最终检查清单

- Halo 是否正确关联到目标 Macro，四边距离是否符合规划。
- Placement Blockage 类型是否正确，尤其 Soft / Partial 是否选对。
- Routing Blockage 是否只作用于预期金属层。
- PG 网络是否需要穿过该区域，-exceptpgnet 是否符合设计意图。
- 通道净宽是否满足 Pin Access、Via、PG Straps 和 Buffer 需求。
- 运行 checkPlace / checkFPlan，并在后续 Global Route 查看拥塞结果。

:::lab 上机练一遍
1. 给 u_sram0 添加四边各 5 μm 的 Placement Halo，并在 Layout Window 中确认。
2. 在两个 SRAM 之间创建一个 Soft Placement Blockage，并记录坐标。
3. 在同一区域选择 M3 / M4 创建 Routing Blockage。
4. 说明 -exceptpgnet 的作用，以及什么时候不应该使用它。
5. 测量两个 Macro 的边界间距 G，并扣除两侧 Halo，计算通道几何净宽。
6. 运行 checkPlace 和 checkFPlan，记录是否有越界、重叠或其他问题。
7. 保存 Floorplan 和设计数据库，并保留一张最终布局截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Halo 和普通 Placement Blockage 最大的区别是什么？ | Halo 与 Macro 关联并随 Macro 移动；普通 Blockage 是独立区域对象 |
| 2 | Soft Placement Blockage 的作用是什么？ | 普通 Placement 阶段避开，后续优化 / CTS / ECO 可放特定修复单元 |
| 3 | -density 50 的 Partial Blockage 表示什么？ | 区域内最大允许放置密度为 50%，不是把 50% 面积封死 |
| 4 | Routing Blockage 是否会禁止标准单元放置？ | 不会，它限制指定金属层的布线 |
| 5 | -exceptpgnet 的作用是什么？ | Routing Blockage 不阻挡 PG 网络，主要限制信号布线 |
| 6 | 两个 SRAM 间距 40 μm，两侧 Halo 各 5 μm，几何净宽是多少？ | 30 μm；实际可布线容量还要考虑 Pin / PG / Via / OBS 等 |

:::pitfall 加了 hard blockage 之后忘了删，route 时线绕不通
**现象**：place 阶段为了推开 cell，在边界打了 hard blockage，效果很好。一路往下做到 route，发现那片区域绕不过去。

**事实**：hard blockage **所有阶段都生效**，包括 route。你把那块地封了，单元进不去，**线也进不去**。

**后果**：route 绕不通，大量 detour 和 short，而且这个错很难查——因为 blockage 在版图上是不可见的辅助对象，不做检查根本想不起来。

**做法**：
1. 需要「只挡 place」的用 **soft**，不要用 hard；
2. 确实要用 hard 的，**在 route 之前删掉**；
3. 交付前检查一遍还有没有遗留 blockage。
:::

:::pitfall 只看 congestion map 的颜色，不看 overflow 数字
**现象**：看了拥塞图，觉得「就一处红的，问题不大」。

**事实**：颜色是给人看的直观图，**不精确**。判断能不能往下走，要看 overflow 的具体数值。

**判据**：

| 工艺 | 可接受 overflow |
|---|---|
| 40nm 等成熟工艺 | **< 1%** |
| 先进工艺（3nm 等） | 0.1% ~ 0.2% |

**后果**：凭颜色判断容易踩线——「看起来只有一点橙」的区域，overflow 可能已经 3%。

**做法**：`reportCongestion -hotSpot -overflow` 出数字，和判据比；颜色只用来**定位在哪**，不用来判断**严重不严重**。
:::

:::pitfall route 出大量 short，直接去修 short
**现象**：route 完 short 上千，一个个去看、去修，修了一周还没完。

**事实**：short 不是布线的锅，是**上游拥塞**的锅。文档说得很直接：place 之后 congestion map 的红色区域，一般就是 route 之后短路的扎堆位置。

**后果**：不回去改 floorplan，硬修 short 是修不完的——因为这个位置本来就绕不通，你拆了这条线，它换条路还是堵。

**正确顺序**：
1. 看 short 集中在哪 → 对照 place 阶段的 congestion map；
2. 如果在红色区域 → **回头改 FP 或降密度**，不要在 route 里死磕；
3. 只有在少数离散位置 → 才值得定向修。
:::

:::quiz
soft、hard、partial、macro_only 四种 blockage，怎么选？| 问「这块地什么时候可以放东西」：永远不能放 → hard；place 时不能放但后面可以 → soft；能放但不要太密 → partial（设百分比）；只是不许放 macro → macro_only。
soft blockage 的「软」指的是什么？| 指**时间维度**——只在 place 阶段生效，optCTS 和 route 阶段允许占用。不是指「限制强度弱」。
partial blockage 的 density 50% 是什么意思？| 这个区域内单元总面积不超过该区域面积的 50%。是「占一半地方」而不是「放一半数量的单元」。
overflow 的工程判据是多少？先进工艺为什么更严？| 成熟工艺（40nm 等）不超过 1%，先进工艺（3nm 等）0.1%~0.2%。先进工艺线更细、每层余量更小，一点溢出就会导致局部完全绕不通。
route 阶段出现大量 short，第一步应该做什么？为什么？| 第一步是对照 place 阶段的 congestion map，看 short 是不是集中在当时的高拥塞区域。因为 short 的根因通常是上游拥塞，不是布线器能力问题。不回头改 FP 而硬修 short，修不完。
为什么 hard blockage 在 route 之前必须删掉？| 因为 hard blockage 所有阶段都生效。你把那块地封了，不仅单元进不去，线也进不去，route 会绕不通。需要只挡 place 的应该用 soft。
Halo 和 Placement Blockage 的区别是什么？| Halo 是绑在 macro 身上的一圈禁区，跟着 macro 移动，专门给 macro 出线留通道；Placement Blockage 是独立画在版图上的区域，不跟随任何对象，用于封住或限制任意位置。
:::

:::check
- 能用一句话判断四种 Blockage 该选哪个
- 能说清 soft 的「软」指时间维度而非强度
- 能解释 partial 的 density 百分比含义
- 能说出 overflow 判据（<1%，先进工艺 0.1~0.2%）并解释原因
- 知道 hard blockage 必须在 route 前删除，否则线也走不通
- 能用 reportCongestion -hotSpot -overflow 出数字判断，而不是只看颜色
- 遇到 route 大量 short 时知道先回查 place 的 congestion map
- 能说清 Halo 与 Placement Blockage 的区别
:::

### 十、本课总结与下一课

- 理解 Macro Halo 的作用和四边设置方式。
- 掌握 Hard / Soft / Partial / Macro-Only 四种 Placement Blockage。
- 掌握 Routing Blockage 的区域与金属层控制。
- 会根据 Macro 间距和 Halo 计算通道几何净宽。
- 能够在 Innovus 20.10 GUI 中添加 Halo / Placement Blockage / Routing Blockage。
- 能够使用 addHaloToBlock、createPlaceBlockage、createRouteBlk、checkPlace 等命令完成练习。

下一课：Floorplan 第 7 / 10 课时 Powerplan 基础与电源网络规划（Part 1）。下一课开始学习 VDD / VSS、电源 Ring、Power Stripe 和标准单元 / Macro 的供电连接。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Macro Placement Halo：addHaloToBlock 示例及 Halo 的放置限制说明，第 387 页。

2. Cadence Innovus User Guide, Product Version 19.11，Guiding Placement With Blockages：Hard / Soft / Partial / Macro-Only 的语义说明，第 452–453 页。

3. Cadence Innovus Implementation System Lab Manual, Course Version 18.1，Adding a Block Halo、Routing Blockage 和 Placement Blockage 的 GUI 操作步骤，第 42–45 页。

4. 用户提供的 Cadence Innovus 20.10 主界面截图，用于标注真实 Floorplan 菜单和 All Colors / Blockage 显示区域。

说明：用户实际软件为 Innovus 20.10。本课 Legacy Tcl 命令与 GUI 流程参考公开的 Innovus 19.11 User Guide 和 18.1 Lab Manual；不同补丁 / 项目配置可能略有差异，执行前应在本机使用 help / man 核对。所有坐标、Halo 和金属层均为教学示例，不代表 40nm PDK 固定规则。
:::interview 面试题 · Blockage 与拥塞
?soft、hard、partial、macro_only 四种 blockage 怎么选？| 问「这块地什么时候可以放东西」：永远不能放 → hard；place 时不能放但后面可以 → soft；能放但不要太密 → partial（设百分比）；只是不许放 macro → macro_only。| 追问：soft 的「软」指什么？答：指时间维度（只在 place 阶段生效），不是限制强度弱。
overflow 的工程判据是多少？先进工艺为什么更严？| 成熟工艺（40nm 等）不超过 1%，先进工艺（3nm 等）0.1%~0.2%。先进工艺线更细、每层余量更小，一点溢出就会导致局部完全绕不通。| 追问：怎么看？答：reportCongestion -hotSpot -overflow，颜色只用来定位「在哪」，数字才判断「严重不严重」。
route 阶段出现大量 short，第一步该做什么？| 对照 place 阶段的 congestion map，看 short 是否集中在当时的红色区域。如果是，根因是上游拥塞，要回头改 FP 或降密度，不能在 route 里死磕。| 追问：多少 short 算「走通了」？答：两位数说明基本走通、只剩局部冲突；上千说明根本没走通。
为什么 hard blockage 在 route 之前必须删掉？| 因为 hard 所有阶段都生效。地封住了不仅单元进不去，线也进不去，route 会绕不通。需要只挡 place 的应该用 soft。| 追问：怎么检查有没有遗留？答：交付前用报告列出所有 blockage 对象，逐个确认是否还有必要。
Cell Density 过高会连锁导致什么？| 密度高 → 绕线资源不足 → 线绕不通 → 出现 short。所以 route 大量 short 要回头查 place 的 density。| 追问：为什么不能只看平均值？答：平均值掩盖局部热点，要靠 Density Map 看分布。
:::
