---
id: 03-48-innovus-lesson17
no: 51
stage: 3
title: 第 19 课时｜CTS 基础与时钟树结构
en: Lesson 19: CTS Basics and Clock Tree Structure
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Placement 阶段已经把标准单元放到了 Core 内，但时钟网络还没有形成最终的物理分配树。时钟需要到达设计中大量触发器、锁存器和 Macro Clock Pin。
---

## 第 19 课时｜CTS 基础与时钟树结构 {#l19}

:::note 本课实训
- 主任务（建议实操 15–25 分钟）：时钟树入门。
- 交付：标出 Root、Sink，区分 Skew 与 Latency。
- 跟做范围：树拓扑扩展可在课后读。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 27–46 行**　由 Buffer、ICG、反相器选择画出 Root、Trunk、Leaf、Sink。用库与报告确认目标时钟、传播状态、Skew 和 Insertion Delay 的区别。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::goal 能解释 Clock Tree Synthesis 的作用及其在后端流程中的位置；能说出 Clock Source / Root、Clock Buffer、Clock Branch、Clock Gate 和 Clock Sink；能解释 Clock Latency、Insertion Delay 和 Clock Skew；能解释 Clock Transition、Fanout、Capacitance 与 Buffer Tree 的关系；能说出 Top / Trunk / Leaf Clock Nets 与 H-Tree 结构；能说出 Innovus 20.10 CCOpt / CTS 的典型配置和命令顺序；通过 Clock Tree Debugger 的入口认识后续真实时钟树调试界面。
:::
:::scene 到此为止，时钟一直是「理想」的——工具假设它同一瞬间到达所有寄存器。但真实芯片里，时钟从 pad 进来，要经过一级级 buffer，走很长的线，才能送到几十万个触发器。**每一级的延迟都不同，每个触发器的到达时间都不同。** CTS 就是专门建这套配送网络：让时钟又快又整齐地送到每一个点。这一课先认识时钟树长什么样。
:::

### 一、为什么需要 CTS？

:::fig sta-sinks.png | 沿着时钟连接找终点。①左侧 Clock 为共同入口。②找下方较近的一只 FF。③再找右上角的 FF。虚线用来表示连接关系，图中没有画出实际布线和中间缓冲级。
11,56
32,77
93,14
:::

**先数一数。** 图上 4 排、每排 6 只触发器，一共 24 个时钟接收端。它们听同一个时钟，入口相同，却不一定在同一时刻听到上升沿。虚线没有标电阻、电容和驱动能力，仅凭线条长短无法算出到达时间。

如果只让一个驱动直接带 24 个 CK 引脚，接收脚和连线的总电容可能让边沿太慢。CTS 会结合位置、负载、允许的 Buffer 或 Inverter、时钟极性和布线资源分级驱动。比较各条支路时，要同时看延迟差、转换时间和数据路径裕量。

| 阶段 | 时钟网络状态 | 主要关注 |
|---|---|---|
| Placement / Pre-CTS | 可采用 Ideal Clock，ECF 可提前建初步树并标注延迟 | 数据路径、布局、预估时序 |
| CTS / CCOpt | 插入 Clock Buffer / Inverter，形成实际时钟树 | Insertion Delay、Skew、Transition、Clock Tree Area |
| Post-CTS Optimization | 基于 Propagated Clock 优化 Setup / Hold 与 DRV | 真实时钟到达时间、Skew、Setup / Hold |
| Route / Post-Route | 时钟与数据网络进一步详细布线并提取寄生 | 实际 RC、SI、DRC、最终时序 |

**重要区别** CTS 不是普通数据路径 Buffer 插入。时钟网络具有高活动率、严格的到达时间关系和专门的布线要求，必须按时钟约束和 Clock Sink 关系整体构建。

:::term Clock Sink | 时钟终点
时钟树的**叶子节点**，通常就是触发器的 CK 引脚（也包括 clock gating 单元的时钟端）。一棵树的 sink 数量直接决定树规模，几百个到几万个不等。
:::

:::term Insertion Delay | 插入延迟
从时钟源点（通常是芯片的时钟输入 pad）到某个 sink 的**总延迟**。CTS 的目标之一就是让这个延迟可控、各分支之间接近。
:::

:::term Clock Skew | 时钟偏斜
同一时钟域内，**不同 sink 之间到达时间的差值**。分 Global Skew（全局，任意两点间的最大差）和 Local Skew（局部，只在有逻辑关联的路径之间）。CTS 主要压 Global，时序分析更关心 Local。
:::

:::term Clock Latency | 时钟潜伏期
时钟从源到 sink 的时间，可以细分为 Source Latency（源到树的根）和 Network Latency（根到 sink）。和 Insertion Delay 说的是同一件事的不同切法。
:::

:::term H-Tree | H 形树
一种**对称的时钟树拓扑**：像字母 H 一样逐级二分，保证每个 sink 到根的距离相等。理论上能做到零 skew，实际受布局限制只能近似。
:::

### 二、时钟树的基本结构：Source、Root、Branch、Sink

:::fig stage3-l17-1.png | 图 1：Clock Source / Root、Trunk Buffer、Leaf Buffer 和 Clock Sink 的层级示意图。
:::

| 术语 | 含义 | 常见对象 |
|---|---|---|
| Clock Source | 时钟输入源或时钟产生端 | 顶层 clock port、PLL / divider 输出 |
| Clock Root | CTS 时钟树追踪的根节点 / Root Pin | CCOpt clock tree source pin |
| Clock Buffer / Inverter | 逐级驱动、分配和调整时钟延迟的单元 | 专用 CLKBUF、CLKINV |
| Clock Branch | 从上一级节点分出的时钟分支 | Top / Trunk / Leaf 网络分支 |
| Clock Gate | 根据使能条件允许或阻断时钟脉冲的门控单元 | ICG / Clock Gating Cell |
| Clock Sink | 需要接收时钟的终端时钟 Pin | DFF / Latch CK、Macro Clock Pin |

一个时钟树可以有多个时钟、多个 Generated Clock、多个 Clock Gate 和多个 Skew Group。CTS 需要根据 SDC 和时钟逻辑结构识别哪些 Pin 属于 Clock Tree Graph，哪些是需要平衡的 Sink。

**不要混淆** Clock Gate 的输入时钟 Pin 可能位于树的中间；它的输出继续驱动下游 Sink。Clock Gate 不是普通数据逻辑门，必须由正确的时钟约束和门控检查支持。

#### 门控实战 · reg2ICG 到底在查哪根线？

集成时钟门控单元 ICG 像一个控制下游时钟是否放行的开关。时钟从 `ICG/CK` 进入，使能数据从 `ICG/EN` 进入，放行后的时钟从 `ICG/GCK` 输出。不同库可能把这些脚叫 CLK、E、GCK 等，先查库定义。

:::querylab gatepaths
控制寄存器的 Q 经逻辑送到 ICG/EN，时钟源经时钟分支送到 ICG/CK。ICG/GCK 驱动下游寄存器的时钟脚。EN 属于使能检查，不能当作时钟树接收脚来估到达时间。
:::

**从图上分三次看。**

1. 选“使能数据”。从控制寄存器 Q 到 EN 是数据路径。使能必须在库规定的时钟检查窗口内稳定，避免产生错误的时钟脉冲。先看报告里的 gating setup 或 hold、有效边沿和模式。
2. 选“参考时钟”。比较发射寄存器的 CK 和门控单元的 CK。使能线长度没变，若参考时钟比预计早到，某些门控建立检查也会变紧。具体关系以这颗 ICG 的库弧为准。ECF 提前估计的是相关时钟脚的到达时间。
3. 选“下游时钟”。从 GCK 出来的分支去驱动一簇寄存器。把 ICG 往上游移动，也许缩短了 EN 走线，却可能增加下游线长、缓冲级数或通道拥塞。

**怎么决定要不要挪 ICG？** 对比原位置和一个候选位置。先看 EN 的数据延迟，再查两侧时钟到达差、下游分布与转换时间。若真正的瓶颈在使能译码级数，单纯移动门控单元帮助有限。功能、扫描使能和测试模式都要复核，不能把功能模式下关闭的分支当作所有模式都不工作。

### 三、Top / Trunk / Leaf：时钟网络层级

:::fig stage3-l17-2.png | 图 2：Top / Trunk / Leaf Clock Net Type 的概念示意图。
:::

在 Innovus CCOpt 中，Top、Trunk 和 Leaf 是 Clock Tree Net Type，可用于配置不同的 Route Type / NDR / Routing Layer / Shielding。它们不是简单按版图上下位置硬切分的三个固定区域，而是由时钟树结构和 Fanout 规则识别。

| Net Type | 概念 | 配置用途 |
|---|---|---|
| Leaf Net | 连接一个或多个 Clock Sink 的末级时钟网络 | 靠近 Sink，关注末端负载、Transition 和 Pin Access |
| Trunk Net | 默认不属于 Leaf 的时钟树网络 | 中间主干分支，通常需要较低 RC、较强抗串扰能力 |
| Top Net | 当配置 routing_top_min_fanout 后，超过指定传递 Sink Fanout 阈值的 Trunk Net 可分类为 Top | 用于超大扇出主干，配置更高层金属 / NDR 等 |

Cadence User Guide 对 Leaf Net 的定义是：连接一个或多个 Clock Sink 的网络；默认 CCOpt 会插入 Buffer，使一个 Buffer 不同时驱动 Sink 和内部时钟树节点。Trunk Net 默认指非 Leaf 网络；Top Net 需要通过 Fanout 阈值配置。

**工程提醒** 不同项目可能为 Leaf / Trunk / Top 使用不同宽度、间距、屏蔽和金属层。不要把某个教学例子的 M4 / M5 / M7 层分配照搬到你的 40nm PDK。

### 四、Clock Latency、Insertion Delay 与 Clock Skew

:::fig stage3-l17-3.png | 图 3：Clock Root 到两个 Sink 的 Insertion Delay 与 Skew 示例。示例采用 Sink B 晚于 Sink A 为正 Skew 的符号约定。
:::

#### 4.1 Insertion Delay（时钟插入延迟）

Insertion Delay 表示时钟沿从 Clock Root 经过时钟 Buffer / Inverter 和 Clock Wire 传播到某个 Clock Sink 的延迟。它由单元延迟和互连延迟共同构成。

Insertion Delay = Σ Clock Cell Delay + Σ Clock Net Delay

#### 4.2 Clock Latency（时钟延迟）

Latency 是时序分析中时钟到达时间的概念。它可能包含 SDC 中定义的 Source Latency / Network Latency，也可能在 Propagated Clock 模式下由实际时钟网络传播计算。必须结合 set_clock_latency、set_propagated_clock 和 Innovus Analysis Mode 判断当前报告使用哪一种模型。

#### 4.3 同一拍，先到谁家？

:::fig sta-skew.png | ①上半图找中间的 FF2。②左下三条波形中 FF2 的上升沿靠右。③右下 FF2 的上升沿靠左。虚线用来对齐同一拍的边沿，图中没有时间刻度。
58,24
20,74
64,84
:::

图上方有两条独立的寄存器路径。第一条从 FF1 通过 comb1 到 FF2，第二条从 FF2 通过 comb2 到 FF3。下方对比的是三只寄存器的本地时钟波形。沿同一拍从左到右找上升沿，先出现的时钟先到，不能把三行当成 Q 输出数据。

本课约定 **Skew ＝ 捕获支路延迟 − 发射支路延迟**。先定数据方向，再相减。比较的是同一参考沿的支路延迟，不把下一拍的整周期算进来。不同工具可能使用不同符号，先读列头。

### 五、为什么把 FF2 的时钟推迟，有人受益、有人吃亏？

假设 FF1 和 FF3 时钟都在 100 ps 到达。给两幅波形配一组教学数字，先按左图令 FF2 在 150 ps 到达，再按右图令 FF2 在 50 ps 到达。这些数是为了手算而设，不能直接从原图量出。

| 波形和路径 | 发射 → 捕获（ps） | Skew | 相对零偏斜，其他量固定 |
|---|---|---|---|
| 左下，FF1 → FF2 | 100 → 150 | ＋50 ps | Setup 多 50 ps，Hold 少 50 ps |
| 左下，FF2 → FF3 | 150 → 100 | −50 ps | Setup 少 50 ps，Hold 多 50 ps |
| 右下，FF1 → FF2 | 100 → 50 | −50 ps | Setup 少 50 ps，Hold 多 50 ps |
| 右下，FF2 → FF3 | 50 → 100 | ＋50 ps | Setup 多 50 ps，Hold 少 50 ps |

**关键在 FF2 的双重身份。** 对前半段，FF2 是接收方，晚一点采样就给 comb1 多一点时间。对后半段，FF2 是发送方，晚一点发出就给 comb2 少一点时间。图中两种情况的全局最大到达差都是 50 ps，两条局部路径的风险却正好反过来。

**动手复核**　回到[第 17 课的双滑块练习](/lesson/03-46-innovus-lesson15/#concept)，保持周期 1000 ps，只把捕获支路从 150 调到 170 ps。练习只显示 FF1 → FF2。再想一步，若 FF3 时钟不动，FF2 → FF3 的 Setup 会少 20 ps，Hold 会多 20 ps。这也是 Useful Skew 需要检查相邻路径和多个视图的原因。

### 六、Clock Transition、Fanout 与 Capacitance

:::fig stage3-l17-4.png | 图 4：单级驱动与多级 Clock Buffer Tree 的负载差异示意图。
:::

| 指标 | 含义 | 过大时的风险 |
|---|---|---|
| Fanout | 一个 Driver 直接驱动的 Sink / 下游负载数量 | 驱动负载过大，Transition 和 Delay 变差 |
| Capacitance | Clock Pin 与 Clock Wire 的总电容 | 驱动延迟增加，可能违反 Max Cap |
| Transition / Slew | 时钟边沿上升 / 下降的转换时间 | 时钟边沿过慢，可能违反 Max Transition 并影响时序 |
| Clock Wire Length | 时钟网络互连长度 | Wire RC 增加，Insertion Delay 和功耗增加 |

CTS 通过逐级插入 Buffer / Inverter，把大负载拆分成多个较小负载。每一级 Buffer 都需要满足库单元驱动能力、最大 Transition、Capacitance、Fanout 和物理布线约束。

**Buffer 数量不是越多越好** Buffer 太少可能造成 Transition / Cap / Delay 违规；Buffer 太多又会增加面积、时钟功耗、局部拥塞和额外时钟路径延迟。

#### 同一个波形，为什么要量两种时间？

**看边沿。** 上升时，信号从库规定的低阈值跨到高阈值，耗时就是这次的上升转换时间。下降沿反过来量。不同库的阈值可能不同。Data Transition 看数据路径，Clock Transition 看时钟路径。时钟沿影响大量时序单元的采样和延迟，工程里经常对它要求更严。

接上[第 15 课约束示例](/lesson/03-44-innovus-lesson13/#practice)，假设时钟上限 200 ps，数据上限 400 ps。测到同样的 260 ps，时钟路径超了 60 ps，数据路径还有 140 ps 余量。这里还假定没有更严的有效库限制。CTS 的目标值和库允许的上限也要分别核对。

**看脉冲。** Minimum Pulse Width（最小脉宽，常写为 `min_pulse_width`）检查信号的高电平或低电平持续时间是否足够。笔记里的 `min_pluse` 是拼写错误。最小脉宽通常单独放在时序检查中，不能只看最大转换时间报告。

| 同一时钟引脚的教学测量 | 实测 | 要求 | 判断 |
|---|---|---|---|
| 上升边沿的转换时间 | 60 ps | 最多 200 ps | 通过 |
| 下降边沿的转换时间 | 70 ps | 最多 200 ps | 通过 |
| 高脉宽 | 160 ps | 至少 200 ps | 差 40 ps |
| 低脉宽 | 840 ps | 至少 250 ps | 通过 |

**自己算一拍。** 在脉宽测量的参考阈值处，第一个上升沿在 100 ps，下降沿在 260 ps，下一个上升沿在 1100 ps。高脉宽为 260 − 100 ＝ 160 ps，低脉宽为 1100 − 260 ＝ 840 ps。周期虽然是 1 ns，高电平只占 16%。两个边沿都够快，脉冲依然可能太窄。

**排查顺序**　先查时钟源的波形定义和占空比，再比较门控、分频和时钟树前后的上升与下降延迟。确认违例出现在哪个引脚、哪个边沿和哪个视图。建树后检查传播时钟的实际脉宽，别靠放宽转换时间上限处理脉宽违例。

### 七、H-Tree 与 Balanced Clock Tree

:::fig stage3-l17-5.png | 图 5：H-Tree 结构示意图。
:::

H-Tree 是常见的结构化时钟分配方式，通过分级、近似对称的分支长度和 Buffer 结构，使不同 Sink 获得相近的时钟传播延迟。

| 结构特点 | 优点 | 限制 |
|---|---|---|
| 分支路径近似对称 | 便于控制时钟到达差异 | 需要相对规则的物理空间 |
| 层级分明 | 容易理解 Top / Trunk / Leaf | 复杂 Macro / Blockage 可能破坏几何对称 |
| 可结合高层金属主干 | 有助于降低主干 RC | 必须遵守 PDK 金属层、Via 和 PG 规则 |

Cadence Flexible H-Tree 提供电气对称 Buffering 和较平衡线长的优点，但放宽了必须几何完全对称的要求，因此可以适应带有 Placement 限制的 Floorplan。

### 八、Clock Network Power：为什么时钟网络功耗很重要？

:::fig stage3-l17-6.png | 图 6：Clock Network 动态功耗概念图。
:::

数字电路动态功耗的简化关系式为：

Pdynamic ≈ α · Ctotal · VDD² · f

| 变量 | 含义 | 对时钟网络的影响 |
|---|---|---|
| α | 活动因子 | Clock 通常持续翻转，活动因子较高 |
| Ctotal | 总负载电容 | Clock Buffer、Sink Pin、Clock Wire 都增加电容 |
| VDD | 供电电压 | 动态功耗与电压平方相关 |
| f | 频率 | 频率越高，动态功耗通常越大 |

因此 CTS 不只追求 Skew 和时序，还需要控制 Clock Tree Area、Buffer 数量、Wire Length、Insertion Delay 和 Clock Power。Clock Gating 可以在逻辑功能允许的条件下减少不必要的时钟翻转，但必须有正确的门控时序约束和测试结构。

### 九、Innovus 20.10 GUI：Clock 菜单与 Clock Tree Debugger

:::fig stage3-l17-7.png | 图 7：你提供的真实 Innovus 20.10 主界面，已标注 Clock 菜单和右侧 Net 显示区域。原始状态为 Not in Memory。
:::

#### 9.1 GUI 操作步骤

- 先恢复[第 18 课](/lesson/03-47-innovus-lesson16/#l18)交付的 Placement 数据库，确认底部不再显示 Not in Memory。
- 在右侧 All Colors / Display Control 中展开 Net。
- 根据需要隐藏非 Clock 网络，只显示 Clock 网络；实际选项文字以本机版本和数据状态为准。
- 点击顶部 Clock 菜单。
- CTS 完成后，选择 CCOpt Clock Tree Debugger 入口打开时钟树调试器。
- 在 Clock Tree Debugger 中观察 Root、Buffer、Clock Gate、Sink 和 Insertion Delay 结构。
- 从 Debugger 选中一个 Sink / Buffer，结合 Layout Window 交叉定位其物理位置。

你提供的原始截图没有载入设计，也没有展开 Clock 菜单，所以本课只标注真实菜单位置，不伪造 Clock Tree Debugger 窗口。真实 CTD 需要在 CTS 结果数据库中打开。

**真实界面参考** Cadence Innovus User Guide 19.11 说明可以从主窗口 Clock 菜单打开 CCOpt Clock Tree Debugger；CTD 用树状图显示 Clock Tree，并可与 Layout View 交叉定位。

### 十、Innovus 20.10 CCOpt / CTS 命令流程预览

本课只认识命令顺序，不在当前练习数据库中直接执行完整 CTS。完整配置和运行会在后续课时展开。

```tcl
# 1. 查看 CCOpt 属性帮助
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property -help *
# 2. 配置 CTS 可使用的 Clock Buffer / Inverter
# 单元名称必须来自当前 40nm Liberty / LEF
# 给 CCOpt 配置允许使用的时钟 Buffer 清单。
set_ccopt_property buffer_cells {<CLKBUF_CELL_LIST>}
# 给 CCOpt 配置允许使用的时钟反相器清单。
set_ccopt_property inverter_cells {<CLKINV_CELL_LIST>}
# 3. 设置 Clock Transition / Skew 目标
# 数值必须来自项目约束 / PDK / CTS 预算
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans <TARGET_TRANS>
# 设置当前范围的目标时钟偏斜，数值按项目时间单位解释。
set_ccopt_property target_skew <TARGET_SKEW>
# 4. 从活动时序约束生成 Clock Tree Specification
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
# 5. 运行 CCOpt（完整 CTS + Clock Concurrent Optimization）
# 正式执行前必须完成 CTS 配置检查和数据库备份
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# 仅 CTS / Global Skew Balancing 的独立模式
# ccopt_design -cts
```

重要区别：

| 命令 | 作用 | 使用提醒 |
|---|---|---|
| create_ccopt_clock_tree_spec | 根据活动时序约束创建 Clock Tree / Skew Group Specification | 先确认 SDC、Generated Clock 和活动 Analysis View 正确 |
| ccopt_design | 执行 CTS + Clock Concurrent Optimization，兼顾时钟树与数据路径优化 | 完整 CCOpt 流程 |
| ccopt_design -cts | 执行独立 CTS / Global Skew Balancing | 不等同于完整 CCOpt 数据路径优化 |

CCOpt 配置还涉及 Route Type / NDR、Clock Buffer / Inverter / Clock Gating Cell、Target Max Transition、Target Skew、活动 Setup / Hold Views、Source Latency 和 Clock Tree Sink 类型。

**数值不要照抄** Cadence 手册示例中的 100ps Transition、50ps Skew、M5 / M7 等仅用于说明命令语法，不是你的 40nm PDK 推荐值。正式参数必须来自项目约束、库和工艺规则。

#### 从 CLK 追六级，为什么数量和 CTS 的 Sink 数对不上？

`all_fanout` 可以帮你沿时序图找分支。`-levels 6` 只看到给定门级范围，`-only_cells` 取回实例。路径上有 Buffer、反相器、门控单元，多个时钟脚也可能属于同一实例。这份实例名单不能用来替代整棵树的 Sink 统计。

先恢复建树后的数据库，在小模块选择真实时钟输入端口。以下示例按 Stylus 语法，端口名 CLK 需要替换。大型设计先缩小深度或选一支门控时钟的输出。

```tcl
set root_clk [get_ports {CLK}] ;# 选择当前模块的时钟输入端口。
if {[sizeof_collection $root_clk] != 1} {error "请核对唯一时钟端口"} ;# 防止端口缺失或范围过大。
set clk_cells [all_fanout -from $root_clk -levels 6 -only_cells] ;# 先记录默认遍历能到达的实例。
puts [sizeof_collection $clk_cells] ;# 这是本次找到的实例数，不是整棵树的接收脚数。
set clk_cross [all_fanout -from $root_clk -levels 6 -only_cells -trace_through clocks] ;# 允许跨越施加时钟约束的脚。
set extra [remove_from_collection $clk_cross $clk_cells] ;# 只保留扩大遍历范围后多出的实例。
puts [lrange [get_object_name $extra] 0 4] ;# 最多显示五个名字，回图核对经过哪个时钟边界。
```

**怎么判断结果？** 如果新增实例集中在一个生成时钟下面，先核实该时钟定义和树的归属。两次结果相同，也可能是这个深度内没有遇到此类边界。`clocks` 不会自动穿过 case 分析或显式禁用的弧。回到下方树报告查实际 Sink，用 Skew Group 报告核对哪些脚参加平衡。若界面不同，按项目 UI 选用对应命令。

### 十一、CTS 完成后常见报告命令

```tcl
# 报告所选时钟树的实例、Sink 或时序统计。
report_ccopt_clock_trees -file reports/clock_trees.rpt
# 输出各平衡组的成员、目标和偏斜指标。
report_ccopt_skew_groups -file reports/skew_groups.rpt
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# 输出时钟树后的默认类型时序检查，并核对使用的 View。
timeDesign -postCTS -expandedViews -outDir reports/postCTS
```

| 报告 / 工具 | 主要观察内容 |
|---|---|
| report_ccopt_clock_trees | Clock Tree 数量、Sink 数量、Buffer 结构、面积等统计 |
| report_ccopt_skew_groups | 每个 Skew Group 的最大 / 最小 Insertion Delay、Skew 和路径 |
| CCOpt Clock Tree Debugger | 树状结构、Buffer / Inverter / Clock Gate / Sink、Insertion Delay |
| timeDesign -postCTS | Propagated Clock 下的 Post-CTS Setup / Hold Timing |

Cadence 建议即使 Setup Slack 已关闭，也要检查 Skew Group 最大 Insertion Delay 和 Clock Tree Area。

**本课范围** 本课只介绍命令和报告用途，不代表当前设计已经完成 CTS。下一课将开始 CTS 前配置检查、SDC / MMMC 和 Clock Tree Spec。

### 十二、进入 CTS 实操前的准备清单

- Placement 阶段已完成验收，使用 accepted.enc 候选数据库。
- SDC 中所有主时钟、Generated Clock、Clock Uncertainty 和 Clock Latency 定义已复核。
- MMMC 中活动 Setup / Hold Views 已确认。
- Clock Sink 范围明确，包括 Standard Cell FF / Latch、Macro Clock Pin 和 Clock Gate。
- CTS 可使用的 Clock Buffer / Inverter / ICG 单元已从 Liberty / LEF 中确认。
- Dont Use / Dont Touch / Clock Cell 约束已检查。
- CTS 使用的 Metal Layer、NDR、Shielding 和 PG 冲突规则已明确。
- 目标 Max Transition、Skew、Insertion Delay 和 Clock Power 预算已有项目依据。
- 已备份 Placement 基线，准备好单独的 CTS 输出数据库目录。

**实机对照 ·** 先沿高亮路径分出起始侧和终点侧，再对照完整时钟报告。高亮颜色本身不能证明对象属于哪棵树。

:::fig stage3-project-clock-path-trace.png | 《04 innovus项目》原始 Innovus 版图。①跟踪高亮路径的起始侧。②看水平长段经过的区域。③回看转折与端点附近，再与 Full Clock 报告核对。
8,74
55,69
86,73
:::

:::lab 上机练一遍
1. 1. 恢复 Placement accepted.enc，确认 Top Name 和 Placement 状态。
2. 2. 在真实 Innovus 主界面定位 Clock 菜单，并记录菜单位置。
3. 3. 在右侧 Net 显示控制中找到 Clock 网络显示选项（若当前设计已有 Clock Net）。
4. 4. 从 SDC 中找出一个主时钟，记录 Clock Name、Period、Source Port 和 Waveform。
5. 5. 从网表中找出一个时钟触发器，记录其 Clock Pin 名称。
6. 6. 根据本课图示，画出该时钟从 Source 到至少两级 Buffer 再到 Sink 的概念路径。
7. 7. 运行 get_ccopt_property -help *，只查看帮助，不修改任何 CCOpt 属性。
8. 8. 记录项目库中可供 CTS 使用的 Buffer / Inverter / ICG 单元候选名称。
9. 9. 整理当前尚未明确的 CTS 参数：Transition、Skew、NDR、Routing Layer 和 Clock Power Budget。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 只看全局 Skew 就判断局部时序
全局指标反映指定平衡组内的到达分布。局部判断要找一对真正有数据传输关系的寄存器，分清谁发谁收。不能由全局差值直接推出某条路径的裕量。

追求过紧的平衡目标可能增加缓冲级、面积或功耗。两端一起晚到同样多，简化模型里的偏斜不变，不能只看插入延迟变大就断定 Setup 变差。
:::

:::pitfall 以为时钟树只是「插 buffer」
**现象**：觉得 CTS 就是给长线插一堆 buffer 让信号变强。

**事实**：CTS 要做的是**平衡**——让所有分支的延迟尽量接近。插 buffer 只是手段，核心是决定「每个分支插几个、插在哪、用什么驱动、走哪条路径」。

**后果**：只按「加驱动」的思路做，会发现 skew 怎么调都不收敛：因为各分支长度本来就不一样，光加强驱动不能让它对齐。

**正确认识**：CTS 的本质是**拓扑规划 + 延迟均衡**，buffer 和线型（NDR）是执行手段。
:::


:::quiz
ICG 的 EN 和 CK 哪个接收使能数据？|EN 接收使能数据，CK 提供门控检查的参考时钟。还要看 GCK 分支上各个接收端。
从 CLK 追六级得到的实例数，为什么不能当作整棵树的 Sink 数？|深度有限，实例里有中间级，单个实例也可能含多个引脚。树接收点回到 CTS 报告核实。
图中 24 个 FF 接同一时钟，能凭虚线长短读出 Skew 吗？|不能。需检查实际时钟网络、负载和到达时间。
只有 FF2 的时钟推迟 20 ps，FF1→FF2 和 FF2→FF3 的 Setup 怎样变？|其他量固定时前一段多 20 ps，后一段少 20 ps，因为 FF2 先作捕获端再作发射端。
高脉宽 160 ps，最小要求 200 ps，上升和下降转换都合格，还有问题吗？|高脉宽仍差 40 ps。边沿耗时和电平持续时间是两项独立检查。
时钟限制 200 ps，数据限制 400 ps，同样的 260 ps 分别怎样判断？|若这两个是有效上限，时钟超出 60 ps，数据还剩 140 ps。
:::

:::check
- 能说出 CTS 在流程中的位置，以及它要解决的核心问题
- 能区分 Source / Root / Branch / Sink 四个层级的角色
- 能说清 Insertion Delay（绝对值）与 Clock Skew（相对值）的区别
- 能区分 Global Skew 与 Local Skew，知道 CTS 和时序分析各关注哪个
- 理解 skew 不是越小越好，知道它与 insertion delay 要权衡
- 能解释 H-Tree 的原理以及为什么实际只能近似
- 知道 CTS 的本质是拓扑规划与延迟均衡，不只是插 buffer
:::
