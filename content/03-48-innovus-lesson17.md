---
id: 03-48-innovus-lesson17
no: 51
stage: 3
title: 第 19 课时｜CTS 基础与时钟树结构
en: Lesson 17: CTS Basics and Clock Tree Structure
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

Placement 阶段已经把标准单元放到了 Core 内，但时钟网络还没有形成最终的物理分配树。时钟需要到达设计中大量触发器、锁存器和 Macro Clock Pin。若用一个普通驱动单元直接驱动所有时钟负载，会出现过大的 Fanout、总电容、Transition 和延迟。

CTS 的目标是根据时钟约束、Sink 位置、库单元能力和布线资源，插入并组织时钟 Buffer / Inverter 等单元，形成可实现的时钟网络，使时钟到达时间、Skew、Transition、Capacitance 和功耗满足项目目标。

| 阶段 | 时钟网络状态 | 主要关注 |
|---|---|---|
| Placement / Pre-CTS | 通常采用 Ideal Clock 或项目指定的理想时钟模型 | 数据路径、布局、预估时序 |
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

#### 4.3 Clock Skew（时钟偏斜）

为方便教学，本课采用如下符号定义：

Skew(A→B) = Clock Arrival(B) − Clock Arrival(A)

示例：Sink A 到达时间为 0.82 ns，Sink B 为 0.91 ns，则 B 比 A 晚 0.09 ns，按本课定义 Skew = +0.09 ns。

**符号约定提醒** 不同报告、工具和教材对 Skew 的正负定义可能不同。看报告时要确认它计算的是 Capture − Launch 还是 Launch − Capture，不能只凭正负号判断。

### 五、Clock Skew 对 Setup / Hold 的影响

对于寄存器到寄存器路径，定义本课的时钟偏斜：

Skew = Capture Clock Arrival − Launch Clock Arrival

| Skew 情况 | 对 Setup 的常见影响 | 对 Hold 的常见影响 |
|---|---|---|
| Capture Clock 较晚（正 Skew） | 可用 Setup 时间增加，可能有利于 Setup | 捕获沿变晚，Hold 要求更严格，可能不利于 Hold |
| Capture Clock 较早（负 Skew） | 可用 Setup 时间减少，可能不利于 Setup | 捕获沿变早，可能有利于 Hold |
| 接近零 Skew | 两端时钟到达较接近 | 仍需检查数据路径最小 / 最大延迟及 OCV |

这只是同步寄存器路径的简化解释。实际时序还受到 Clock Uncertainty、OCV / AOCV、CPPR、Generated Clock、Clock Gating、不同 Corner 和路径例外影响。

CTS 的目标不是盲目追求零 Skew 传统 CTS 常做 Global Skew Balancing；CCOpt 还可以结合数据路径时序做 Useful Skew Scheduling。某些路径需要合理的非零 Skew，帮助整体时序收敛。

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

### 十一、CTS 完成后常见报告命令

```tcl
# 报告 Clock Tree 结构和统计信息
# 报告所选时钟树的实例、Sink 或时序统计。
report_ccopt_clock_trees -file reports/clock_trees.rpt
# 报告 Skew Group 的 Insertion Delay / Skew
# 输出各平衡组的成员、目标和偏斜指标。
report_ccopt_skew_groups -file reports/skew_groups.rpt
# 打开 Clock Tree Debugger
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# CTS 完成后运行 Post-CTS Timing Analysis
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

:::pitfall 以为 skew 越小越好
**现象**：CTS 参数里把 target_skew 设到很小（比如 20ps），觉得越整齐越好。

**事实**：skew 压得越小，工具要做的工作越多：加更多 buffer、绕更长的线、耗更多功耗。而且**压 skew 会推高 insertion delay**——因为要让所有分支都等最慢的那个。

**后果**：功耗和面积上去了,时钟树变长，insertion delay 变大反而让 setup 更难满足；而且可能永远做不收敛。

**理解**：skew 和 insertion delay 是**一对要权衡的目标**。工程上是「达标即可」，不是「越小越好」。具体目标看项目规范和时钟频率。
:::

:::pitfall 分不清 Global Skew 和 Local Skew，用错地方
**现象**：看报告说 skew 是 80ps，不知道这个数字是好是坏。

**事实**：两个 skew 的口径和用途完全不同。

| | 含义 | 谁关心 |
|---|---|---|
| **Global Skew** | 同一时钟域任意两个 sink 的最大差 | **CTS 工具**主要优化它 |
| **Local Skew** | 同一域内**有逻辑关联**的两个 sink 之差 | **时序分析**关心它 |

**为什么重要**：连个没什么关系的远端触发器之间 skew 大，对时序毫无影响。所以 CTS 阶段盯着 global skew，时序分析看 local skew。

**后果**：拿 global skew 数字去判断时序好坏，会误判——global 大不代表时序差，global 小也不代表时序好。
:::

:::pitfall 以为时钟树只是「插 buffer」
**现象**：觉得 CTS 就是给长线插一堆 buffer 让信号变强。

**事实**：CTS 要做的是**平衡**——让所有分支的延迟尽量接近。插 buffer 只是手段，核心是决定「每个分支插几个、插在哪、用什么驱动、走哪条路径」。

**后果**：只按「加驱动」的思路做，会发现 skew 怎么调都不收敛：因为各分支长度本来就不一样，光加强驱动不能让它对齐。

**正确认识**：CTS 的本质是**拓扑规划 + 延迟均衡**，buffer 和线型（NDR）是执行手段。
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
