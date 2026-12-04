---
id: 03-57-innovus-lesson26
no: 60
stage: 3
title: 第 28 课时｜Clock Tree 报告分析与 QoR 评估
en: Lesson 26: Clock Tree Report Analysis and QoR
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 这四个指标不能混为一谈。例如，一棵树的 Sink Arrival 都是 1.2 ns 左右，Latency 看起来比较大，但如果不同 Sink 之间只差 20 ps，那么 Skew 仍然很小。
---

## 第 28 课时｜Clock Tree 报告分析与 QoR 评估 {#l28}

:::goal 能读懂 Clock Tree 报告里的四个核心指标（latency、skew、transition、buffer 数）并说出各自的意义；能区分 Source Latency 与 Network Latency，知道 CTS 后为什么要更新 Source Latency；能手算 skew（同一 group 内最大到达时间减最小）；能看 histogram 判断延迟分布是否健康（是整体偏还是个别离群）；能判断一棵树「建得好不好」而不只是「有没有违例」。
:::
:::scene CTS 跑完了，报告有几十页。**大部分人是先看「有没有红字」，没有就往下走。** 但时钟树的质量远不止「不违例」——insertion delay 是不是太长、buffer 是不是插太多、skew 分布是整体偏还是个别离群。这一课教你把报告读成「树的体检报告」，而不是「有没有报错」。
:::

### 一、先认识四个核心指标

:::fig stage3-l26-1.png | 图 1：Source Latency + Network / Insertion Delay 构成 Sink 的时钟到达时间示意。
:::

| 指标 | 通俗理解 | 实际含义 |
|---|---|---|
| Latency | 时钟走到寄存器花了多久 | 时钟到达延迟 |
| Insertion Delay | 从时钟树起点到 Sink 花了多久 | 时钟树网络插入延迟 |
| Skew | 两个寄存器收到时钟的时间差 | 时钟到达时间差 |
| Tree Level | 时钟经过多少层级 | 时钟树的结构深度 |

这四个指标不能混为一谈。例如，一棵树的 Sink Arrival 都是 1.2 ns 左右，Latency 看起来比较大，但如果不同 Sink 之间只差 20 ps，那么 Skew 仍然很小。

**记忆口诀** Latency 看绝对到达时间；Skew 看不同 Sink 之间的相对差值；Insertion Delay 看时钟树网络本身的延迟。

:::term Source Latency | 源潜伏期
从**时钟源点**（通常是芯片时钟输入 pad）到**时钟树的根**之间的延迟。这段通常不在 CTS 控制范围内（由 pad 和前置逻辑决定），但会影响整体时序。
:::

:::term Network Latency | 网络潜伏期
从**树的根**到**各个 sink** 的延迟。这是 CTS 真正负责的部分——插多少 buffer、走多长的线，都体现在这里。
:::

:::term Insertion Delay Histogram | 插入延迟直方图
把所有 sink 的到达时间分布画成柱状图。**看的是分布形状**：集中在一个窄区间说明树很均衡；分散成几个峰说明有分支明显偏离。
:::

### 二、Source Latency、Network Latency 与 Clock Arrival

:::fig stage3-l26-2.png | 图 2：Source Latency Update 前后，平均 Clock Arrival 保持一致的教学示意。
:::

在理想时钟分析中，时钟延迟可以由 SDC 中的 Source Latency 和 Network Latency 描述。

简化理解：

Clock Arrival ≈ Source Latency + Network Latency

例如：Source Latency 为 0.40 ns，Network Latency 为 0.85 ns，则简化 Clock Arrival 为 1.25 ns。

#### 2.1 Source Latency 是什么？

Source Latency 表示从时钟定义点到时钟源 / 时钟树根部之间的延迟，具体边界取决于 SDC 的时钟定义点。

#### 2.2 Network Latency 是什么？

Network Latency 表示从时钟定义点经过时钟网络到达 Sink 的网络延迟。Pre-CTS 理想时钟模式下，它可能由 SDC 假设；Post-CTS 传播时钟模式下，工具会根据实际时钟路径计算。

#### 2.3 Insertion Delay 与 Network Latency 的关系

在常见 CTS 报告语境中，Insertion Delay 主要描述时钟树根部到 Sink 的网络延迟。它通常对应 Network Latency 的物理实现部分，但报告边界、Clock Root 定义和 Source Latency 设置必须一起看。

**不要重复相加** 如果 Post-CTS Timing 已经使用 Propagated Clock，不能再把报告里的 Clock Arrival 与 Insertion Delay 随意相加，否则可能重复计算时钟网络延迟。

### 三、Source Latency Update：为什么 CTS 后会自动调整 Source Latency？

Cadence 的 Source Latency Update 用于确保 CTS 后时钟切换到 Propagated Mode 时，I/O Timing 和跨时钟 Timing 与理想时钟模式保持一致。

- CTS 前：使用理想时钟模型，Source Latency / Network Latency 可能来自 SDC。
- CTS 后：时钟树已经真实建立，时钟网络延迟由实际 Clock Path 传播计算。
- 为了保持时序模型连续，CCOpt 会更新 Clock Root Pin 的 Source Latency。
- 目标是让每个 Clock 的平均 Clock Arrival 在 CTS 前后保持一致。

Cadence 用户指南举例：CTS 前 Source Latency = 1 ns、Network Latency = 3 ns，平均到达时间为 4 ns。若实际 CTS Insertion Delay 变为 3.5 ns，工具可把 Root Pin Source Latency 更新为 0.5 ns，使平均到达时间仍为 4 ns。

**操作注意** CCOpt 会自动执行 Source Latency Update。不要在 ccopt_design 后随意手工重复 set_clock_latency -source 或 update_io_latency。

### 四、Clock Skew：如何计算和理解？

:::fig stage3-l26-3.png | 图 3：两个 Sink 的时钟到达时间相差 70 ps。数值为教学示例。
:::

Clock Skew 表示同一个 Skew Group 内不同 Sink 的时钟到达时间差。

简化 Global Skew = Max Insertion Delay − Min Insertion Delay

例如：Sink A = 0.24 ns，Sink B = 0.31 ns。

Skew = 0.31 ns − 0.24 ns = 0.07 ns = 70 ps

#### 4.1 Skew 越小越好吗？

通常较小的 Skew 有利于时序，但不能脱离 Setup / Hold、Useful Skew、Clock Gating 和其他约束单独追求最小 Skew。CCOpt 可能利用允许的时钟延迟窗口进行 Useful Skew 调度，以改善关键数据路径。

#### 4.2 不同分析条件不能混在一起

- 同一 Skew Group 内比较。
- 同一 Delay Corner 内比较。
- 确认 Early / Late、Setup / Hold 的分析条件。
- 确认同一时钟边沿和相同统计口径。
- 不要把一个 Corner 的最大值和另一个 Corner 的最小值直接相减。

**特别提醒** OCV / AOCV / CPPR 下，单一的 Late Skew 数字不一定直接等于实际 Setup / Hold 风险。必须结合 timing path 报告。

### 五、report_ccopt_skew_groups：读取 Skew Group 报告

:::fig stage3-l26-4.png | 图 4：Skew Group Summary 的字段位置示意，全部数字均为虚构教学数据。
:::

Cadence Innovus User Guide 19.11 说明，report_ccopt_skew_groups 会生成所有定义的 Skew Group 汇总，包括各 Delay Corner 的 Insertion Delay，以及每组最大 / 最小 Insertion Delay 路径。

```tcl
# 生成所有 Skew Group 报告
report_ccopt_skew_groups \
    -file reports/ccopt_skew_groups.rpt
# 额外生成 Insertion Delay Histogram
report_ccopt_skew_groups \
    -histograms \
    -file reports/ccopt_skew_groups_hist.rpt
# 只查看摘要（若本机 20.10 支持该选项）
report_ccopt_skew_groups \
    -summary \
    -file reports/ccopt_skew_groups_summary.rpt
```

#### 5.1 报告中重点看哪些字段？

| 字段 | 含义 | 检查重点 |
|---|---|---|
| Active Sinks | 当前组有效 Sink 数量 | 是否漏掉或多出 Sink |
| Min ID | 最小 Insertion Delay | 最早到达的 Sink |
| Max ID | 最大 Insertion Delay | 最晚到达的 Sink |
| Avg ID | 平均 Insertion Delay | 整体延迟水平 |
| Skew | 组内时钟偏差 | 是否达到目标 |
| Target Skew | 目标 Skew | 是否有 * 标记未满足 |

Cadence 报告中的星号 * 表示相应的 Insertion Delay Target 或 Skew Target 未满足。报告还会列出 Min / Max 路径 ID 和对应 Sink Pin。

**报告语义** report_ccopt_skew_groups 使用 CCOpt-CTS 引擎相同的时序模型；若要查看 STA Timing Clock 的报告，应结合 report_clock_timing / timeDesign 报告，而不是把两类报告混为一谈。

### 六、report_ccopt_clock_trees：检查时钟树统计

该命令用于查看每棵 Clock Tree 以及全部 Clock Tree 的统计信息，包含 Transition Violations。

```tcl
# 基本 Clock Tree 统计
report_ccopt_clock_trees \
    -file reports/clock_trees.rpt
# 增加统计直方图和特殊 Pin 列表
report_ccopt_clock_trees \
    -histograms \
    -list_special_pins \
    -file reports/clock_trees_detail.rpt
```

- 检查每棵 Clock Tree 的统计信息。
- 检查所有 Clock Tree 的汇总信息。
- 检查 Transition 违规情况。
- 结合报告中的 Area / Cell Statistics 评估时钟树开销。
- 使用特殊 Pin 列表检查 Stop / Ignore Pin 是否符合预期。

**不要只看总计** 总 Buffer 数量正常，不代表每棵 Clock Tree 都正常。需要按 Clock Tree / Skew Group 分别检查。

### 七、report_ccopt_clock_tree_structure：分析树层级和单元

:::fig stage3-l26-5.png | 图 5：从 Root 到 Leaf 的 Clock Tree Level 示意。
:::

Clock Tree Structure 报告用于查看时钟网络的结构。Cadence 19.11 文档中的示例包含 Total FF 和 Max Level 字段。

```tcl
# 查看指定 Clock Tree 的结构
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -file reports/clock_tree_structure.rpt
# 更新时序信息并显示 Sink
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -update_timing \
    -show_sinks \
    -file reports/clock_tree_structure_timing.rpt
```

#### 7.1 Max Level 是什么？

Max Level 表示从 Clock Tree Root 到最深分支的结构层级深度。它不等于整个时钟树的 Buffer 总数量。

#### 7.2 结构报告可以看什么？

:::fig stage3-l26-6.png | 图 6：Clock Tree Structure 报告格式示意。并非真实 Innovus 报告。
:::

| 字段 | 作用 |
|---|---|
| Total FF | 报告中统计的寄存器 Sink 数量 |
| Max Level | 最大树层级深度 |
| Cell / Lib Cell | 各层使用的单元类型 |
| Slew | 时钟边沿转换时间 |
| Wire Cap | 网络布线电容 |
| Load Cap | 下游负载电容 |
| Location | 单元物理坐标 |

使用 -update_timing 时，报告可增加 Pin Slew、Capacitance 和物理坐标等详细时序信息。使用 -show_sinks 时可以展开每个 Sink 的 Skew Group Latency。

**层级判断** Tree Level 多不一定就是坏设计；还要结合 Sink 数量、Fanout、线长、Cell Delay、Wire Delay 和物理区域判断。

### 八、Insertion Delay Histogram：看整体延迟分布

:::fig stage3-l26-7.png | 图 7：Insertion Delay Histogram 的教学示意。
:::

只看最差一个 Sink 不够。一个 Skew Group 可能只有一两个异常 Sink，也可能有大量 Sink 分布很分散。

```tcl
# 生成 Insertion Delay Histogram
report_ccopt_skew_groups \
    -histograms \
    -file reports/skew_group_histogram.rpt
```

直方图可以帮助判断：

- Sink 延迟是否集中在某个区间。
- 是否有少量极早或极晚的异常 Sink。
- 是否存在两个明显不同的 Sink 群体。
- 不同 Delay Corner 下分布是否明显变化。

**注意** Histogram 是整体分布分析工具，不能替代最差路径、Max / Min Insertion Delay 和 Skew Target 检查。

### 九、report_ccopt_pin_insertion_delays：查看 Sink 插入延迟分布

Cadence 19.11 用户指南说明，该命令报告 Clock Tree Sink 的 Pin Insertion Delay 分布，可用于定位过大 Skew 或大量异常插入延迟。

```tcl
# 默认分析 CCOpt Primary Half Corner
report_ccopt_pin_insertion_delays \
    -file reports/pin_insertion_delays.rpt
# 指定 Delay Corner / Setup / Late
report_ccopt_pin_insertion_delays \
    -delay_corner slow_max \
    -check_type setup \
    -delay_type late \
    -file reports/pin_insertion_slow_setup_late.rpt
# 只检查指定 Skew Group（名称替换为真实对象）
report_ccopt_pin_insertion_delays \
    -skew_groups {clk_core/func} \
    -file reports/clk_core_pin_delays.rpt
```

该报告默认分析 CCOpt Primary Half Corner。可以通过 -delay_corner、-check_type 和 -delay_type 选择其他 half corner。

**正负号注意** 该命令输出的 CCOpt Pin Insertion Delay 中，正值表示产生 Advance，负值表示产生 Delay。不要把这里的正负号直接当成普通 STA Clock Arrival 的正负号。

### 十、Clock Tree Debugger：图形化分析时钟树

CCOpt Clock Tree Debugger 可以交互式查看和调试时钟树，并显示 Insertion Delay Scale。它支持路径高亮，以及与 Placement View 交叉定位。

```tcl
# 打开 Clock Tree Debugger
gui_ctd_open
```

- 恢复 CTS 完成后的数据库。
- 从顶部 Clock 菜单选择 CCOpt Clock Tree Debugger。
- 在 Clock Tree Graph 中选择目标 Clock Tree / Skew Group。
- 查看树状结构和 Insertion Delay Scale。
- 选中最大或最小 Insertion Delay Sink。
- 高亮对应 Clock Path。
- 在 Layout View 中交叉定位 Buffer、Macro 和 Sink。
- 对照报告判断异常来自 Cell Delay、Wire Delay 还是 Clock Tree 结构。

**GUI 说明** 你提供的真实截图没有载入设计，因此本课只标注 Clock / Timing 菜单；不会伪造实际 CTD 窗口。

### 十一、Clock Buffer 数量、Tree Area 与 Power

:::fig stage3-l26-8.png | 图 8：Buffer 数量与面积 / 功耗之间的关系示意。
:::

Clock Tree Buffer / Inverter 的数量会影响时钟树面积、动态功耗和布线负担。

| 情况 | 可能收益 | 潜在代价 |
|---|---|---|
| Buffer 太少 | 面积可能较小 | Fanout、Slew、Cap 或 Wire Delay 可能变大 |
| Buffer 合理 | 驱动和负载相对平衡 | 通常是 PPA 折中 |
| Buffer 过多 | 局部驱动和负载可能改善 | 面积、功耗、拥塞和时钟负载增加 |

#### 11.1 面积怎么判断？

先使用 report_ccopt_clock_trees 检查 Clock Tree 统计和面积相关信息，再结合实例数量、单元类型和设计预算判断。

#### 11.2 功耗怎么判断？

不能单凭 Buffer 数量推算实际 Clock Power。动态功耗与电容、电压、频率和活动因子有关：

P_dynamic ≈ α × C × V² × f

Clock Network 的活动因子通常较高，但最终功耗必须使用项目认可的功耗分析流程、正确的活动率和寄生数据。

**工程原则** CTS QoR 不是单纯追求 Buffer 最少、Area 最小或 Skew 最小，而是满足时序与电气约束后，在面积、功耗和布线资源之间取得合理折中。

### 十二、不同 PVT / RC Corner：同一棵时钟树为什么延迟不同？

:::fig stage3-l26-9.png | 图 9：SS / TT / FF 与 RCmax / RCtyp / RCmin 的教学比较。
:::

时钟网络的延迟不仅取决于拓扑，也受到 PVT 和 RC Corner 影响。

| 条件 | 主要含义 | 常见影响 |
|---|---|---|
| SS / Slow | 慢工艺条件 | Cell Delay 通常较大 |
| FF / Fast | 快工艺条件 | Cell Delay 通常较小 |
| RCmax | 较大的互连 RC | Wire Delay 可能较大 |
| RCmin | 较小的互连 RC | Wire Delay 可能较小 |
| TT / Typical | 典型工艺条件 | 用于典型条件分析 |

#### 12.1 多 Corner 报告要注意什么？

- 确认所有报告来自相同的设计数据库版本。
- 确认 Delay Corner / RC Corner 与项目 MMMC 配置一致。
- 分别检查 Early / Late 半角。
- Setup 与 Hold 不能使用同一个延迟方向简单替代。
- 不要只看 CCOpt Primary Half Corner 就认为所有 Corner 都通过。

report_ccopt_skew_groups 的报告按 Delay Corner 给出 Early / Late 的 Min / Max Insertion Delay；可以用来观察不同 Corner 的变化。

**Corner 结论** 同一 Clock Tree 在不同 PVT / RC 条件下的 Latency、Skew 和 Slew 都可能不同，正式验收必须覆盖项目要求的全部相关分析角。

### 十三、CTS QoR：怎样判断时钟树真正收敛？

:::fig stage3-l26-10.png | 图 10：CTS QoR 的六类验收维度。
:::

QoR 是 Quality of Results。判断 CTS 是否收敛，不能只看 ccopt_design 是否正常结束，也不能只看某一项 Skew。

| 验收维度 | 检查内容 | 验收依据 |
|---|---|---|
| Skew / Insertion Delay | 所有相关 Skew Group 的 Min / Max / Avg ID 和 Skew | 项目目标值 |
| Clock DRV | Max Transition、Max Cap、Fanout 等 | 项目电气约束 |
| Tree Structure | Sink 覆盖、Tree Level、Cell Type、分支结构 | 设计架构与 CTS 目标 |
| Area / Power | Buffer / Inverter 数量、Clock Area、Clock Power | PPA 预算 |
| MMMC Corners | 所有 Mode / Corner 的 Early / Late 结果 | 项目 Signoff 视图 |
| Setup / Hold | Post-CTS WNS / TNS 和关键路径 | 项目 Timing 目标 |

#### 13.1 CTS 收敛检查清单

- 所有目标 Clock Tree 都已建立，Sink 覆盖完整。
- 没有未解释的 Clock Transition / Cap / Fanout 违规。
- 所有需要平衡的 Skew Group 达到项目目标，未达标项有明确原因和处理计划。
- 最大 Insertion Delay 没有超过项目约束。
- Clock Tree Level、Buffer 数量和面积处于合理范围。
- 所有要求的 PVT / RC Corner 都已检查。
- Post-CTS Setup / Hold 结果满足项目阶段要求。
- 数据库、Log、Clock Tree Report、Skew Group Report 均已保存。

**没有通用阈值** Skew 目标、Insertion Delay 上限、Clock Area 和 Buffer 数量都依赖项目架构、频率、PDK、库和物理约束。本课不把虚构示例数值当成 40nm 项目的签核标准。

### 十四、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l26-11.png | 图 11：你提供的真实 Innovus 20.10 主界面，标注 Clock / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 14.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第二十五课 Multi-Clock CTS 检查完成的数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，选择 CCOpt Clock Tree Debugger。
- 查看 Clock Tree Graph 和 Insertion Delay Scale。
- 点击 Timing 菜单，查找 Timing Report 相关入口。
- 在 Tcl Console 运行 report_ccopt_clock_trees，保存统计报告。
- 运行 report_ccopt_skew_groups，检查每个 Skew Group 的延迟和偏差。
- 运行 report_ccopt_clock_tree_structure，检查层级、Cell、Slew 和 Cap。
- 运行 timeDesign -postCTS，检查 Setup / Hold Timing。

真实截图没有载入设计，也没有展开 CTD 或 Timing 报告窗口，因此只标注真实菜单位置，不伪造运行中的 Clock Tree 报告。

### 十五、完整 Tcl：CTS 报告与 QoR 验收模板

下面模板只生成报告和保存数据库，不会执行新的 CTS 或修改时钟树。请先恢复 CTS 完成后的数据库副本。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Clock Tree Report / QoR Review
# 教学模板：具体选项以本机 man / help 为准
# =========================================================
set run_id "cts_qor_review_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save the reviewed CTS database
saveDesign "$chk_dir/before_cts_qor_review.enc"
# 2. Post-CTS timing
timeDesign -postCTS \
    -outDir "$rpt_dir/postcts_timing"
# 3. Clock tree statistics
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# Optional: histograms and special pins
report_ccopt_clock_trees \
    -histograms \
    -list_special_pins \
    -file "$rpt_dir/clock_trees_detail.rpt"
# 4. Skew groups and insertion delay
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
report_ccopt_skew_groups \
    -histograms \
    -file "$rpt_dir/skew_groups_hist.rpt"
# 5. Detailed clock tree structure
# Replace clk_core with an actual clock tree name.
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -update_timing \
    -show_sinks \
    -file "$rpt_dir/clock_tree_structure.rpt"
# 6. Pin insertion delay distribution
report_ccopt_pin_insertion_delays \
    -file "$rpt_dir/pin_insertion_delays.rpt"
# 7. Open the Clock Tree Debugger for visual review
gui_ctd_open
# 8. Save the report-reviewed database
saveDesign "$chk_dir/after_cts_qor_review.enc"
puts "CTS QOR REVIEW FINISHED: $run_id"
```

**命令说明** report_ccopt_clock_tree_structure 的 -update_timing / -show_sinks、report_ccopt_clock_trees 的 -histograms / -list_special_pins，以及 report_ccopt_skew_groups 的 -histograms，均参考 Innovus 19.11 文档。实际执行前请用 Innovus 20.10 本机 man 核对。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 20.10 版本。
2. 保存 before_cts_qor_review.enc。
3. 运行 timeDesign -postCTS，保存 Post-CTS Timing 报告。
4. 运行 report_ccopt_clock_trees，记录每棵 Clock Tree 的统计信息。
5. 运行 report_ccopt_skew_groups，记录所有 Skew Group 的 Sink 数量、Min ID、Max ID、Avg ID 和 Skew。
6. 找出 Skew 最大的一个 Skew Group，记录其最大 / 最小 Insertion Delay Sink。
7. 运行 report_ccopt_clock_tree_structure，记录 Total FF 和 Max Level。
8. 使用 -update_timing / -show_sinks 查看指定 Clock Tree 的 Cell、Slew、Cap 和 Sink 信息。
9. 运行 report_ccopt_pin_insertion_delays，查看 Sink Insertion Delay 的分布。
10. 打开 gui_ctd_open，选择最大 / 最小 Insertion Delay Sink，观察树路径。
11. 对比至少两个 Delay Corner 的 Early / Late Insertion Delay。
12. 记录 Clock Buffer / Inverter 数量、Tree Level 和 Clock Area 统计。
13. 使用项目认可的 Power Analysis 流程检查 Clock Network Power。
14. 复查 Post-CTS Setup / Hold WNS / TNS 和 DRV。
15. 按项目目标判断 CTS QoR 是否通过，未通过项写出根因和下一步处理计划。
16. 保存 after_cts_qor_review.enc、所有报告、Log 和关键 CTD 截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Latency 和 Skew 有什么区别？ | Latency 看绝对到达延迟；Skew 看不同 Sink 之间的到达时间差 |
| 2 | Insertion Delay 通常描述什么？ | Clock Tree Root 到 Sink 的网络插入延迟 |
| 3 | Source Latency 和 Network Latency 有什么区别？ | 前者是时钟定义点到源 / Root 的延迟；后者是时钟网络延迟 |
| 4 | Source Latency Update 的作用是什么？ | 保持 CTS 前后每个 Clock 的平均 Arrival Time 一致，维持 I/O 和跨时钟 Timing 一致 |
| 5 | 简单 Global Skew 怎么计算？ | Max Insertion Delay − Min Insertion Delay |
| 6 | 为什么不能把不同 Corner 的 Min / Max 混在一起计算 Skew？ | 分析条件和延迟模型不同，必须按相同 Corner / Early / Late 口径比较 |
| 7 | report_ccopt_skew_groups 能看到什么？ | Skew Group Sink 数量、Min / Max / Avg Insertion Delay、Skew 和路径 |
| 8 | report_ccopt_clock_trees 用来做什么？ | 查看每棵 Clock Tree 和全部 Clock Tree 的统计信息，包括 Transition Violations |
| 9 | report_ccopt_clock_tree_structure 能看到什么？ | Total FF、Max Level、Cell、Slew、Cap、Location 等结构信息 |
| 10 | 为什么 Max Level 不等于 Buffer 总数量？ | Level 表示树的深度，Buffer 数量是整棵树所有相关单元的总计 |
| 11 | 为什么 Buffer 越多不一定越好？ | 面积、功耗、时钟负载和拥塞可能增加 |
| 12 | 为什么只看一个 Corner 不够？ | 不同 PVT / RC 下 Cell / Wire Delay 不同，必须覆盖项目要求的全部 View |
| 13 | CTS QoR 需要检查哪些方面？ | Skew / ID、DRV、Tree Structure、Area / Power、MMMC Corners、Setup / Hold |
| 14 | 为什么 ccopt_design 执行成功不代表 CTS 完全收敛？ | 仍需检查目标是否满足、违规、物理质量和所有时序视图 |

:::pitfall 只看 skew 数字，不看 latency 有多长
**现象**：报告显示 skew 只有 30ps，非常好，直接往下走。

**事实**：skew 小不代表树建得好。可能整体 latency 是 2ns（本该 800ps）——工具为了「让所有分支都对齐」，把整棵树都拉长来迁就最慢的那个分支。

**后果**：
- insertion delay 太长，占用了宝贵的时序余量（时钟到得晚，数据就要更快）；
- 功耗和面积都浪费（多插了大量 buffer）；
- 跨域路径的 latency 差变大。

**正确做法**：**skew 和 insertion delay 一起看**。skew 达标但 latency 明显超预期，说明树的拓扑有问题（某个分支特别难平衡，拖着整棵树走）。
:::

:::pitfall 看 histogram 只看平均值，不看分布形状
**现象**：报告说平均 insertion delay 1.2ns，觉得正常。

**事实**：平均值会掩盖分布。直方图的形状才是关键信息：

| 形状 | 含义 | 处理 |
|---|---|---|
| 集中在窄峰 | 树很均衡 | 好 |
| 双峰 / 多峰 | 有几组分支明显偏离 | 要查这几组为什么 |
| 长尾 | 少数 sink 特别晚 | 查这些 sink 的物理位置或负载 |
| 整体偏右（都很晚） | 树整体太长 | 拓扑或层选择有问题 |

**后果**：只看平均值，会漏掉「少数离群 sink」这类问题——而那恰恰是最难修、最影响时序的。

**做法**：打开 histogram 看形状，找离群点，逐个追查它们的位置和连接。
:::

:::pitfall 用 buffer 数量多少判断树好不好
**现象**：buffer 插了 8000 个，觉得「好像有点多」，但不知道多不多。

**事实**：buffer 数量的合理值取决于 sink 数量和树深，孤立地看没意义。要看的是：

| 指标 | 怎么判断 |
|---|---|
| buffer / sink 比值 | 通常 1:5 ~ 1:15 之间 |
| 树的平均深度 | 一般 8~15 级，超过 20 级要警惕 |
| 每级平均驱动 | 每级 buffer 推多少负载 |

**后果**：只盯着绝对数量，要么过度担心（其实合理），要么漏掉真正的问题（树太深）。

**做法**：和 sink 数、树深一起看，算出比值再判断。
:::

:::pitfall CTS 后 Source Latency 自动更新了，以为是 bug
**现象**：CTS 前后对比报告，发现 source latency 从 500ps 变成了 800ps，觉得工具改了什么不该改的东西。

**事实**：这是**正常且必要**的行为。CTS 前 source latency 是「估计值」；CTS 后工具知道了真实的树延迟，会更新它以保证时序计算一致。

**后果**：如果不知道这件事，会去追查「谁改了 source latency」，白费时间；或者手动改回去，反而破坏一致性。

**做法**：接受这个自动更新，但**要核对更新后的值是否合理**（有没有突然变很大）。
:::

:::quiz
Clock Tree 报告的四个核心指标是什么？各自说明什么？| Latency（时钟到 sink 的总延迟，说明快慢）、Skew（不同 sink 到达时间差，说明整齐度）、Transition（边沿爬升时间，说明信号质量）、Buffer 数量（说明资源代价）。四个要一起看，单看一个会误判。
Source Latency 与 Network Latency 的区别是什么？| Source Latency 是从时钟源点（pad）到树的根；Network Latency 是从根到各个 sink。后者是 CTS 真正负责的部分，前者通常由 pad 和前置逻辑决定。
为什么 CTS 后 Source Latency 会自动更新？需要担心吗？| 因为 CTS 前它是估计值，CTS 后工具知道了真实树延迟会更新它以保证时序计算一致。这是正常行为不用改回去，但要核对更新后的值是否合理。
skew 很小是否说明树建得好？为什么？| 不一定。可能工具为了让所有分支对齐，把整棵树都拉长了（latency 变成 2ns 而非 800ps）。skew 小但 latency 过长会浪费时序余量、增加功耗面积、拉大跨域 latency 差。要两个一起看。
insertion delay histogram 要看什么？不同形状说明什么？| 看分布形状而不是平均值。集中窄峰=树均衡；双峰/多峰=有几组分支偏离；长尾=少数 sink 特别晚；整体偏右=树整体太长。形状能暴露平均值掩盖的离群问题。
怎么判断 buffer 数量是否合理？| 不能只看绝对数。要算 buffer/sink 比值（通常 1:5~1:15）、看树的平均深度（8~15 级正常，超 20 级警惕）、看每级平均驱动能力。
手算 skew 的方法是什么？| 同一 skew group 内，找出所有 sink 的到达时间，用最大值减去最小值。注意是同一 group 内，且要指明是哪个 corner 算出来的。
:::

:::check
- 能说出四个核心指标并解释各自意义
- 能区分 Source Latency 与 Network Latency，知道 CTS 后为什么要更新前者
- 能手算 skew，并知道要看哪个 group、哪个 corner
- 知道 skew 小不等于树好，必须同时看 latency
- 会看 histogram 的形状判断是整体偏还是个别离群
- 能用 buffer/sink 比值和树深判断资源是否合理
- 能给出「这棵树建得好不好」的综合判断，而不只看有没有违例
:::

### 十七、本课总结与下一课

- 能够区分 Clock Latency、Insertion Delay、Clock Arrival 和 Clock Skew。
- 理解 Source Latency Update 的目的。
- 能够读取 report_ccopt_skew_groups 的 Min / Max / Avg ID 和 Skew。
- 能够读取 report_ccopt_clock_trees 的统计信息。
- 能够通过 report_ccopt_clock_tree_structure 分析 Total FF、Max Level、Cell、Slew 和 Cap。
- 能够使用 Histogram 分析 Insertion Delay 分布。
- 能够通过 CTD 查看树结构和 Insertion Delay Scale。
- 能够比较不同 PVT / RC Corner 的时钟延迟。
- 能够从时序、电气、结构、面积、功耗和 MMMC 视图综合评估 CTS QoR。

下一课：CTS 第 11 / 14 课时 第二十七讲：Clock Tree 优化实战——降低 Skew、Insertion Delay 与 Clock Power。重点学习如何从报告定位问题，选择 Buffer / Inverter、Clock Route Type、目标约束和 Useful Skew 调整策略，并验证优化前后的 PPA 变化。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Clock Tree Synthesis：Reporting after CCOpt、Skew Groups、Clock Trees、Clock Tree Network Structure，pp. 487、513–516。

2. Cadence Innovus User Guide, Product Version 19.11，Clock Tree Synthesis—Source Latency Update，pp. 532–533。

3. Cadence Innovus User Guide, Product Version 19.11，Analysis Capabilities—Timing Analysis：Calculating Clock Latency，pp. 1098–1099。

4. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：Reporting after CCOpt-CTS or CCOpt，p. 116。

5. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology，课程内容包含 CCOpt Debug、QoR Analysis、Clock Tree Debugger 和 PPA 评估。

版本说明：用户实际软件为 Innovus 20.10。本课命令主要依据公开的 Innovus 19.11 Legacy Tcl 文档；22.10 文档用于交叉核对流程原则。不同 20.10 补丁、项目脚本、SDC / MMMC 配置和 PDK 可能存在差异，执行前请用本机 man report_ccopt_clock_trees、man report_ccopt_skew_groups、man report_ccopt_clock_tree_structure、man report_ccopt_pin_insertion_delays、man timeDesign 核对。

所有 Clock Arrival、Insertion Delay、Skew、Buffer 数量和 Corner 数值均为虚构教学示例，不代表用户真实设计。正式 CTS 验收标准必须采用项目 CTS / Timing / PPA 预算。
:::interview 面试题 · Clock Tree 报告
?Clock Tree 报告的四个核心指标是什么？各自说明什么？| Latency（到 sink 的总延迟，说明快慢）、Skew（不同 sink 到达时间差，说明整齐度）、Transition（边沿爬升时间，信号质量）、Buffer 数量（资源代价）。四个要一起看。| 追问：只看 skew 会误判什么？答：可能工具为了让分支对齐把整棵树拉长了，latency 过长浪费时序余量。
Source Latency 与 Network Latency 的区别？| Source Latency 是从时钟源点（pad）到树的根；Network Latency 是从根到各 sink。后者是 CTS 真正负责的部分，前者通常由 pad 和前置逻辑决定。| 追问：CTS 后 Source Latency 自动变了，是 bug 吗？答：不是，CTS 前是估计值，之后工具按真实树延迟更新以保证计算一致。
怎么手算 skew？| 同一 skew group 内，找出所有 sink 的到达时间，用最大值减最小值。要注意是同一 group 内，且要指明哪个 corner。| 追问：不同 group 的 skew 能直接比吗？答：不能，不同组有不同目标。
insertion delay histogram 要看什么？| 看分布形状而不是平均值。集中窄峰=树均衡；双峰/多峰=有几组分支偏离；长尾=少数 sink 特别晚；整体偏右=树整体太长。| 追问：形状能暴露什么平均值掩盖的问题？答：离群 sink——那恰恰是最难修、最影响时序的。
怎么判断 buffer 数量是否合理？| 不能只看绝对数。算 buffer/sink 比值（通常 1:5~1:15）、看树的平均深度（8~15 级正常，超 20 级警惕）、看每级平均驱动能力。| 追问：buffer 异常多说明什么？答：约束太严（target_skew 过小）或聚类没做好。
:::
