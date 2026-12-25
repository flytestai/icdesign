---
id: 03-61-innovus-lesson30
no: 64
stage: 3
title: 第 32 课时｜CTS 全流程综合实战与阶段考核
en: Lesson 30: CTS End-to-End Practice and Assessment
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从 Pre-CTS 快照完成建树和验收，比较按视图与手工定义两种 Multi-Pass CTS，检查第二轮有没有改坏第一轮。
---

## 第 32 课时｜CTS 全流程综合实战与阶段考核 {#l32}

:::note 本课实训
- [跟做 · Multi-Pass CTS · 两轮建树与全局验收](/lesson/03-61-innovus-lesson30/#topic-17)
- 主任务（建议实操 35–45 分钟）：CTS 综合交接。
- 交付：l32_clock_accept.enc 与复现过程、评分表。
- 跟做范围：无工具时用报告分支做评审。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**06 段第 73–98 行**　把修复、保存、完整路径和精简路径报告组成验收包。另开会话恢复，验证目标时钟、端点、活动 View 和未消失的 DRV，再形成 Route 交接记录。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-postcts)
:::

:::scene 另一位同事只拿到你的文件，能从摆放结果重新建出这棵树吗？
这节把零散操作串成一次交付。把输入版本、建树设置、结果证据分开保存。先按步骤复现，再对照评分表找缺项，最后才看参考答案。
:::

:::goal 从第 18 课的输入快照重跑建树，交付可重新打开的结果和验收表。
:::

### 一、CTS 全流程：先看完整路线图

> **一句话说清这一课**：这是 CTS 模块的收官课——把前面学的**串成一条完整路线**：检查 Pre-CTS 数据库 → 配 CCOpt → 生成并检查 Spec → Cluster/Trial/Full 建树 → 看报告 → 修 Setup/Hold/DRV → 多模式多角验收 → 交布线。最后还有综合考核和 Multi-Pass 实验。

打个比方：前面每课都在学「单个零件怎么用」，这一课是**把整台机器装起来跑一遍**——从进料到出成品，每一步都要留证据、都要能复现。


:::fig stage3-l30-1.png | 图 1：从 Pre-CTS 数据库到 Route Handoff 的六个阶段。
:::

CTS 可以理解成给芯片的每个寄存器安装一套可靠的时钟配送系统。时钟从 Root 出发，经过 Buffer / Inverter / Clock Gate，最后到达各个 Sink。

| 阶段 | 主要任务 | 输出证据 |
|---|---|---|
| Pre-CTS 检查 | 数据库、SDC、MMMC、库和物理资源确认 | Pre-CTS Checkpoint / 基线报告 |
| CCOpt 配置 | NDR、Route Type、CTS Cells、Transition / Skew Target | CCOpt 配置脚本 |
| Clock Tree Spec | 从活动时序约束生成 Clock Tree / Skew Group | CCOpt Spec / Spec 检查记录 |
| 执行 CTS | Cluster / Trial / Full，正式建立并优化时钟树 | CCOpt Log / Post-CTS DB |
| Post-CTS 验收 | Setup / Hold / DRV / MMMC / QoR | Timing / Clock Tree / DRV 报告 |
| Route Handoff | 归档数据库、约束、脚本、报告和问题清单 | 可复现交接包 |

**流程原则** 任何阶段出现关键输入错误，都应该回到对应阶段修正；不要通过放宽时序约束或隐藏违例来制造“通过”的结果。

### 二、建立本课模拟项目：先统一设计条件

**先看例子**　两个目录都叫 final，一个有最新时钟配置，另一个存着昨天的树。单看名字无法判断哪套有效。给同一次运行的输入、配置、日志和输出标上同一个编号，才能追溯。

为了让综合实战有一个统一背景，本课使用下面这组教学假设。它不是你的真实设计数据，也不是 40nm PDK 的签核标准。

| 项目对象 | 教学示例 | 说明 |
|---|---|---|
| Top Module | demo_top | 示例顶层名称 |
| Primary Clock | clk_sys，Period = 10 ns | 100 MHz 主时钟 |
| Generated Clock | gclk_div2，Divide by 2 | 50 MHz 分频时钟，周期 20 ns |
| 功能模式 | func | 正常功能时钟关系 |
| 测试模式 | scan | Scan / Test 时钟关系 |
| Setup Views | func_ss_rcmax、scan_ss_rcmax | 示例慢角 Setup Views |
| Hold Views | func_ff_rcmin、scan_ff_rcmin | 示例快角 Hold Views |
| Clock Sink 数量 | 约 1,024 个寄存器时钟端 | 仅用于演示报告核对 |
| 工艺 / 软件 | 40nm / Innovus 20.10 | 实际库和补丁版本以项目为准 |

**示例数据边界** 本课的 Clock 名称、View 名称、Sink 数量、NDR、Cell 名称和目标值都是教学占位符。执行时必须替换为你的项目真实对象。

:::term Cluster | 聚类阶段
CCOpt 的第一轮，只做「把 sink 分组」这一个动作，不实际插 buffer。目的是看看分组方案合不合理，成本极低，不对就重来。
:::

:::term Trial Run | 试算
CCOpt 的第二轮，在聚类基础上试算树结构和延迟预算，仍然不做完整物理实现。用于验证目标（skew/latency）是否可达。
:::

:::term Full Run | 完整运行
CCOpt 的第三轮，真正插 buffer、连金属线、落地成物理树。这一步改动最大，也最需要前面两轮验证过。
:::

### 三、第一阶段：Pre-CTS 数据库检查

:::fig stage3-l30-2.png | 图 2：Pre-CTS 的五类输入检查：数据库、SDC、MMMC、库和物理资源。
:::

CTS 的质量首先取决于输入数据。如果 Clock 没有定义、Generated Clock 关系错误、活动 View 不完整，后面再怎么调 Buffer 都不能得到正确结果。

#### 3.1 检查数据库状态

- 确认当前数据库是 Placement / Pre-CTS 阶段的正确 Checkpoint。
- 确认 Top Module、网表、实例层级和电源域正确。
- 确认 Placement 已完成，没有大量 Unplaced / Overlap 实例。
- 确认当前 Run ID、SDC 版本、MMMC 版本和库版本可以追溯。
- 先另存一个 Pre-CTS 原始副本，后续试验不覆盖它。

#### 3.2 检查时钟约束

```tcl
# 查看当前时钟定义
# 列出当前约束中的时钟及其定义。
report_clocks
# 查看活动 MMMC Analysis Views
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 查看时序检查覆盖
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
```

#### 3.3 检查时钟关系

- Primary Clock 的 Period、Waveform、Source Pin / Port 是否正确。
- Generated Clock 是否有正确的 Master Clock、Source Pin、Divide / Multiply 和 Waveform。
- Mux 的 Case Analysis 是否按 func / scan / test Mode 正确设置。
- ICG 的 CLK / GCLK 传播和 EN Gating Check 是否有正确的库模型与约束。
- 是否存在未约束的时钟输入或不应传播的时钟路径。

#### 3.4 检查库和物理资源

- CTS Buffer / Inverter / ICG 单元在 Liberty 中存在且可用。
- 对应 LEF 物理尺寸、Site、Pin Shape 与库版本一致。
- 项目的 dont_use / dont_touch 规则没有意外排除全部可用 CTS 单元。
- PG Stripe、Macro Blockage、Routing Track 和金属层资源满足时钟布线要求。
- NDR 和 Shield Net 名称来自项目真实工艺配置。

**Pre-CTS Gate** 如果时钟约束、库模型或物理资源没有通过检查，先修正输入，不要直接执行正式 CTS。

### 四、第二阶段：配置 CCOpt

:::fig stage3-l30-3.png | 图 3：CCOpt 配置的四个组成部分：Route Type、CTS Cells、Targets、MMMC / Mode。
:::

CCOpt 配置决定工具可以使用哪些时钟单元、怎样布线、需要满足什么电气目标，以及在哪些活动时序视图下建立时钟树。

#### 4.1 配置 Route Type

```tcl
# 教学示例：NDR / Layer / Shield Net 必须替换成真实 PDK 规则
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
create_route_type \
    -name leaf_rule \
    -non_default_rule CTS_2W1S \
    -top_preferred_layer M5 \
    -bottom_preferred_layer M4
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
# 第 6 行　指定屏蔽线接入的网络。
create_route_type \
    -name trunk_rule \
    -non_default_rule CTS_2W2S \
    -top_preferred_layer M7 \
    -bottom_preferred_layer M6 \
    -shield_net VSS
# 将 Route Type 绑定到对应时钟网络类型
# 按对应树级绑定时钟路由类型。
set_ccopt_property -net_type leaf route_type leaf_rule
# 按对应树级绑定时钟路由类型。
set_ccopt_property -net_type trunk route_type trunk_rule
```

如果项目使用 Top Net，还需要按项目规模配置 Top Route Type 和 routing_top_min_fanout；不能只定义 Route Type 却不设置 Top Net 选择条件。

#### 4.2 配置 CTS Buffer / Inverter / ICG

```tcl
# 教学示例：名称替换为项目 Liberty 中真实单元
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells \
    {CLKINV_X2 CLKINV_X4 CLKINV_X8}
# 第 1 行　给 CCOpt 配置时钟门控单元候选。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property clock_gating_cells \
    {ICG_X1 ICG_X2 ICG_X4}
# 仅在项目库和 Flow 允许时使用 Inverter
# set_ccopt_property use_inverters true
```

#### 4.3 配置目标

```tcl
# 示例值仅用于讲解，不是 40nm 通用签核阈值
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans 150ps
# target_skew 主要用于 CCOpt-CTS 的 Global Skew Balancing
# 完整 CCOpt 会按 Useful Skew / Timing 约束调度
# set_ccopt_property target_skew 80ps
```

#### 4.4 配置 Post-CTS Timing Views

Cadence 推荐在运行 CCOpt 前加载适用的 Post-CTS Timing Constraints，但时钟仍保持 Ideal Mode；工具在 CCOpt 过程中会切换到 Propagated Clock 并更新 Source Latency。

```tcl
# 示例：加载 Post-CTS SDC，但 SDC 中不要提前 set_propagated_clock
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode \
    -name func \
    -sdc_files func_postcts_no_prop_clock.sdc
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode \
    -name scan \
    -sdc_files scan_postcts_no_prop_clock.sdc
# 声明用于 CTS / CCOpt 的活动 Setup / Hold Views
# 第 1 行　分别指定启用的 Setup 和 Hold 分析视图。
# 第 2 行　指定 Setup 分析或视图。
# 第 3 行　指定 Hold 分析或视图。
set_analysis_view \
    -setup {func_max_setup scan_max_setup} \
    -hold  {func_min_hold scan_min_hold}
```

**重要区别** CCOpt-CTS 的 target_skew 用于全局 Skew Balancing；完整 CCOpt 会同时优化时钟和数据路径，不能把 target_skew 当成完整 CCOpt 的唯一时序目标。

### 五、第三阶段：生成并检查 Clock Tree Specification

:::fig stage3-l30-4.png | 图 4：create_ccopt_clock_tree_spec 根据活动时序图生成 Clock Tree / Skew Group。
:::

Clock Tree Specification（简称 Spec）是 CTS 的施工图。它描述工具从哪里开始追踪时钟、哪些 Pin 是 Sink、哪些分支需要平衡，以及各组的约束。

#### 5.1 推荐自动生成

```tcl
# 根据活动 Setup / Hold Views 和 SDC 生成 Spec
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
```

如果需要把 Spec 写到文件供检查，可以使用：

```tcl
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec -file ccopt.spec
# 如果采用文件方式，生成后再加载该 Spec
# 在当前 Tcl 会话加载并执行指定脚本。
source ccopt.spec
```

#### 5.2 检查 Spec 的内容

- Clock Tree Source 是否对应正确 Primary Clock / Generated Clock。
- 每个 Skew Group 的 Source / Sink 是否合理。
- 活动 Mode 下的 Mux 分支是否正确。
- ICG、Divider、Macro Clock Pin 是否被正确识别。
- Stop / Ignore / Exclude Pin 是否符合设计意图。
- Target Max Transition、Route Type 和其他物理属性是否合理。

#### 5.3 不要随意手工重写自动 Spec

Cadence 推荐优先调整 SDC、CCOpt Property、Sink Pin Type，或在必要时修改 Skew Group；一般不建议直接编辑自动生成的 Spec 文件，因为这可能导致 CTS 和 STA 使用不一致的时钟传播模型。

**Spec 验收** 自动生成不代表绝对正确。先检查 Clock Tree Graph 和 Skew Group，再进入 Cluster / Trial / Full。

### 六、第四阶段：Cluster → Trial → Full，逐步建立时钟树

:::fig stage3-l30-5.png | 图 5：先做 Cluster 结构与 DRV，再用 Trial 虚拟平衡，最后执行 Full。
:::

#### 6.1 Cluster：先检查结构

```tcl
# 在可恢复的 Pre-CTS 数据库副本中执行
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode cluster
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
```

Cluster 阶段会按 Sink 聚类并插入 Buffer，以满足 DRV / Transition / Cap / Length 等约束，但不进行完整 Skew Balancing。重点检查最大 Insertion Delay 路径和 Floorplan 是否造成绕行。

#### 6.2 Trial：检查平衡可行性

```tcl
# 复杂时钟架构可考虑 Trial Mode
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode trial
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
```

Trial 使用 Virtual Delay 进行试验性平衡。复杂的 Mux、多个 Skew Group 共享时钟节点、Power Domain 或多模式架构，可能在 Trial 阶段暴露约束冲突。

#### 6.3 Full：正式运行

```tcl
# 正式完整 CCOpt
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode full
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
```

如果项目明确采用独立 CTS 流程，则选择：

```tcl
# 独立 CCOpt-CTS（与完整 CCOpt 二选一）
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -cts
```

| 命令 | 主要含义 | 后续流程 |
|---|---|---|
| ccopt_design | 完整 CCOpt，时钟树与数据路径并发优化 | 通常不需要额外 Post-CTS Setup Optimization；仍需检查 Hold / DRV |
| ccopt_design -cts | 独立 CTS / Global Skew Balancing | 按项目 Flow 继续 optDesign -postCTS / Hold / DRV |

**绝对不要** 不要在同一数据库中先跑完整 ccopt_design，再无目的地接着跑 ccopt_design -cts。两种流程应按项目架构选择一种。

### 七、第五阶段：Post-CTS 报告和 Clock Tree Debugger

CTS 运行结束后，不要只看 Log 最后一行。要生成报告，确认 Clock Tree、Skew Group、Insertion Delay、Transition 和 Timing 结果。

```tcl
# Post-CTS Timing，展开所有相关 View
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir reports/postcts_timing
# Clock Tree 统计
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/clock_trees.rpt
# Skew Group / Insertion Delay
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/skew_groups.rpt
# 当前 Worst Chain（CCOpt 完成后的当前结果）
# 第 1 行　追踪当前报告条件下最差的时钟链。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_worst_chain \
    -file reports/worst_chain_current.rpt
# 打开 Clock Tree Debugger
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
```

#### 7.1 CTD 实际检查

- 在 Clock 菜单打开 CCOpt Clock Tree Debugger。
- 选择目标 Clock Tree / Skew Group。
- 检查树的 Root、Buffer 层级和 Sink 覆盖。
- 选择 Min / Max Insertion Delay Sink。
- 高亮对应 Root-to-Sink Clock Path。
- 与 Placement View 交叉定位，检查 Macro、Blockage 和拥塞。
- 将异常路径与 report_ccopt_skew_groups 的 Min / Max Path 对照。

#### 7.2 报告重点

| 报告 | 重点检查 |
|---|---|
| Clock Tree Report | Tree 数量、Sink 数量、Buffer / Inverter、Transition Violations、Area |
| Skew Group Report | Min / Max / Avg Insertion Delay、Skew、Target、最差 Sink |
| Worst Chain | 相邻寄存器链 Slack、Constraint Window、Chosen Window、Useful Skew 限制 |
| Post-CTS Timing | WNS / TNS、Setup / Hold、Clock Path、Data Path |

### 八、第六阶段：Post-CTS Setup / Hold / DRV 修复

:::fig stage3-l30-6.png | 图 6：Setup 关注数据太晚，Hold 关注数据太早；修复后要双向复验。
:::

#### 8.1 Setup 检查

```tcl
# 报 Post-CTS setup 时序（慢角）
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postcts_setup_before
```

如果采用完整 CCOpt，额外的 Post-CTS Setup Optimization 通常不需要，因为 CCOpt 已经把 Post-CTS 风格的数据路径优化结合进来。若采用 CCOpt-CTS，则根据项目 Flow 和报告结果评估：

```tcl
# 仅用于 CCOpt-CTS / 项目要求的 Post-CTS Setup 修复
# 第 1 行　执行时钟树后优化，具体范围取决于当前模式。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS \
    -outDir reports/postcts_setup_fix
```

#### 8.2 Hold 检查和修复

```tcl
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_before
# 只有确认需要 Hold Fix 后才执行
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　给主命令传入 -holdVioData 这一配置项。
optDesign -postCTS -hold \
    -holdVioData reports/hold_vio_data.rpt
# 修复后重跑 Setup 和 Hold
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postcts_setup_after_hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_after
```

#### 8.3 DRV 修复

```tcl
# 只修 DRV
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postcts_drv_fix
```

默认 optDesign 不修 Fanout Violations；若项目要求修复 Fanout，应按 Flow 在相应优化阶段之前启用：

```tcl
# 让优化器顺手修 fanout 和负载问题
# 调整当前阶段优化器设置。
setOptMode -fixFanoutLoad true
```

**复验规则** 任何 Hold Fix、DRV Fix 或物理 ECO 后，都要重新检查 Setup / Hold / DRV，并确认 Clock Tree / Skew Group 没有出现新的问题。

### 九、第七阶段：MMMC 和电气规则最终验收

:::fig stage3-l30-7.png | 图 7：Clock DRV 与 MMMC View 是两类不同检查，必须分别完成。
:::

#### 9.1 MMMC View 覆盖

```tcl
# 确认所有 view 都在，逐个检查有没有漏
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
# 列出当前约束中的时钟及其定义。
report_clocks
```

对项目规定的所有活动 Setup / Hold View 分别记录 WNS / TNS / Violating Paths。不能只检查一个 Typical View，也不能把不同 Corner 的 Min / Max 延迟混在一起。

#### 9.2 Clock DRV

| 检查项 | 含义 | 验收方式 |
|---|---|---|
| Max Transition | 时钟边沿转换时间 | 检查活动 RC / PVT Corner 的违规与 Waiver |
| Max Capacitance | 时钟网络总负载电容 | 检查 Wire Cap + Sink Pin Cap |
| Max Fanout | 一个 Driver 驱动的负载数量 | 检查扇出限制和 Fanout 修复记录 |
| Clock Tree Area | 时钟树单元面积 | 对照项目 PPA 预算 |
| Clock Power | 时钟网络功耗 | 使用项目批准的功耗分析流程 |

#### 9.3 其他专项检查

- Generated Clock / Divider 的 Master Clock / Source Pin / Waveform 正确。
- ICG 的 CLK / EN / GCLK 连接正确，EN 端 Gating Setup / Hold 有检查。
- Stop / Ignore / Exclude Pin 与设计意图一致。
- Scan / Test / Functional Mode 的 Mux 选择和 Case Analysis 正确。
- 没有意外 Unconstrained Path 或未解释的 Waived Violation。

**没有通用阈值** Skew、Insertion Delay、Transition、Capacitance、Area、Power 的通过标准必须来自项目 CTS / Timing / PPA 规范，而不是照搬教学数字。

### 十、第八阶段：物理合法性与 Route 准备

CTS 验收通过不代表芯片已经完成布线。进入 Route 前，还要确认 Placement、PG 和局部布线资源满足项目要求。

- 运行 checkPlace，确认 Clock Buffer / Hold Buffer 等实例放置合法。
- 检查 Unplaced / Overlap / Off-grid 等 Placement 问题。
- 确认 Power Ring / Stripe / Followpin / PG Via 状态符合项目要求。
- 复核 Macro Channel、Placement Blockage、Clock NDR 和 Routing Layer 资源。
- 如果 Hold Fix 或 ECO 改变了实例位置，需要重新检查 Density / Congestion。
- 确认后续 routeDesign 的输入数据库和时序约束版本正确。

```tcl
# 检查 Placement 合法性
# 检查标准单元放置和位置合法性。
checkPlace
```

**阶段边界** Post-CTS 验收通过只是允许进入 Routing 阶段。Detailed Route 后仍需完成寄生提取、SI、DRC、LVS 和最终 Timing Signoff。

### 十一、CTS QoR Scorecard：怎样证明本次 CTS 做得好？

:::fig stage3-l30-8.png | 图 8：CTS 需要从结构、Skew、时序、电气、PPA 和物理资源多维评估。
:::

| 维度 | 必须记录的指标 | 通过依据 |
|---|---|---|
| Clock Tree | Tree 数量、Sink 数量、Buffer / Inverter、特殊 Pin | 与网表和架构预期一致 |
| Skew / ID | Min / Max / Avg ID、Skew、Target | 满足项目目标，异常路径已解释 |
| Setup / Hold | 各 View 的 WNS / TNS / Violating Paths | 符合阶段 Timing 目标 |
| DRV | Transition / Cap / Fanout | 无未解释违规或有批准 Waiver |
| Area / Power | Clock Cell Area、Clock Power、Buffer 数量 | 符合 PPA 预算 |
| Physical | Placement Legal、Density、Congestion | 满足 Route 阶段输入条件 |

不能只看某一个数字。例如 Skew 从 120 ps 降到 60 ps，但 Clock Power 增加 20%，或者 Hold WNS 变差到不满足项目目标，这不能直接判定为优化成功。

**阶段考核结论** CTS 的“通过”是多维条件同时满足，不是单条命令返回成功，也不是单个 Skew 数字变小。

### 十二、真实 Innovus 20.10 GUI：实际菜单和操作顺序

:::fig stage3-l30-9.png | 图 9：真实 Innovus 20.10 主界面截图，仅标注 Clock / Timing / Place 菜单。原始界面显示 Not in Memory。
:::

#### 12.1 GUI 实际操作

- 启动 Innovus 20.10。
- 恢复正确的 Pre-CTS 或 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，选择 CCOpt Clock Tree Debugger。
- 选择目标 Clock Tree，查看树结构和 Insertion Delay Scale。
- 选择最大 / 最小 Insertion Delay Sink，执行 Path Highlight。
- 点击 Timing 菜单，查看时序报告和活动 Analysis View。
- 点击 Place 菜单，在 Layout View 中定位 Buffer、Sink、Macro 和 Blockage。
- 在 Tcl Console 中执行报告命令，保存到本次 Run ID 对应目录。
- 保存最终数据库和完整 Log。

这张空会话截图只用来找菜单入口。在新会话里恢复交付的建树结果，重查树名、接收点和最差路径。

### 十三、完整 Tcl：CTS 综合实战模板

下面脚本采用 Legacy Tcl 示例结构，演示完整 CCOpt 主流程。所有 SDC、View、NDR、Layer、Cell 名称和目标值必须替换为项目真实配置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# CTS Final Practical - Full CCOpt Example
# Teaching template only. Verify with local man / project flow.
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "cts_final_practical_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save original Pre-CTS checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/preCTS_original.enc"
# 2. Check clocks and active views
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
# 3. Load Post-CTS SDC constraints.
# Do NOT set propagated clocks in these SDC files before CCOpt.
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode \
    -name func \
    -sdc_files func_postcts_no_prop_clock.sdc
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode \
    -name scan \
    -sdc_files scan_postcts_no_prop_clock.sdc
# 4. Activate project-approved Setup / Hold views
# 第 1 行　分别指定启用的 Setup 和 Hold 分析视图。
# 第 2 行　指定 Setup 分析或视图。
# 第 3 行　指定 Hold 分析或视图。
set_analysis_view \
    -setup {func_max_setup scan_max_setup} \
    -hold  {func_min_hold scan_min_hold}
# 5. Define route types using real PDK rules
# Replace NDR / Layer / Shield Net names.
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
create_route_type \
    -name leaf_rule \
    -non_default_rule CTS_2W1S \
    -top_preferred_layer M5 \
    -bottom_preferred_layer M4
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
# 第 6 行　指定屏蔽线接入的网络。
create_route_type \
    -name trunk_rule \
    -non_default_rule CTS_2W2S \
    -top_preferred_layer M7 \
    -bottom_preferred_layer M6 \
    -shield_net VSS
# 按对应树级绑定时钟路由类型。
set_ccopt_property -net_type leaf route_type leaf_rule
# 按对应树级绑定时钟路由类型。
set_ccopt_property -net_type trunk route_type trunk_rule
# 6. Define legal CTS cells from the actual Liberty library
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells \
    {CLKINV_X2 CLKINV_X4 CLKINV_X8}
# 第 1 行　给 CCOpt 配置时钟门控单元候选。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property clock_gating_cells \
    {ICG_X1 ICG_X2 ICG_X4}
# Optional only if validated for the project:
# set_ccopt_property use_inverters true
# 7. Set project-approved targets
# Example only; not universal 40nm signoff values.
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans 150ps
# target_skew is primarily for CCOpt-CTS global skew balancing.
# set_ccopt_property target_skew 80ps
# 8. Generate Clock Tree Specification
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
# Optional: write the spec to a file for inspection instead.
# create_ccopt_clock_tree_spec -file ccopt.spec
# source ccopt.spec
# 9. Run ONE selected flow:
# Full CCOpt:
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# Alternative: standalone CTS only (do not run both)
# ccopt_design -cts
# 10. Post-CTS reports
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir "$rpt_dir/postcts_timing"
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 第 1 行　追踪当前报告条件下最差的时钟链。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_worst_chain \
    -file "$rpt_dir/worst_chain_current.rpt"
# 11. Hold analysis
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/postcts_hold"
# 12. Optional Hold Fix only if required by project flow
# optDesign -postCTS -hold \
#     -holdVioData "$rpt_dir/hold_vio_data.rpt"
# 13. Optional DRV repair only if required
# optDesign -postCTS -drv \
#     -outDir "$rpt_dir/postcts_drv_fix"
# 14. Re-run reports after any physical optimization
# timeDesign -postCTS -expandedViews \
#     -outDir "$rpt_dir/postcts_timing_after"
# timeDesign -postCTS -hold \
#     -outDir "$rpt_dir/postcts_hold_after"
# report_ccopt_clock_trees \
#     -file "$rpt_dir/clock_trees_after.rpt"
# report_ccopt_skew_groups \
#     -file "$rpt_dir/skew_groups_after.rpt"
# 15. Placement legality and final database
# 检查标准单元放置和位置合法性。
checkPlace
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_reviewed.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CTS FINAL PRACTICAL FINISHED: $run_id"
```

**脚本边界** 该模板是教学骨架，不是可直接投产的完整项目脚本。若采用 ccopt_design -cts，后续按项目 Flow 执行 optDesign -postCTS；若采用完整 ccopt_design，额外 Setup 优化通常不需要，但 Hold / DRV 报告与必要修复仍需评估。

### 十四、最终 Route Handoff：交付给下一阶段什么？

:::fig stage3-l30-10.png | 图 10：Route Handoff 必须交付数据库、约束、报告、Log 和问题清单。
:::

| 交付项目 | 必须包含的内容 |
|---|---|
| 数据库 | 最终 Post-CTS Checkpoint、Top Name、Run ID |
| 约束 | Post-CTS SDC、MMMC Config、活动 Setup / Hold Views |
| Clock Tree | Clock Tree Report、Skew Group Report、CTD 关键截图 |
| Timing | Setup / Hold WNS、TNS、Violating Paths、关键路径 |
| DRV / Physical | Transition / Cap / Fanout、checkPlace、Congestion / PG 状态 |
| 脚本 / Log | CCOpt 配置脚本、执行脚本、完整 Innovus Log |
| Issue / Waiver | 未解决问题、Waiver、责任人、Route 阶段处理计划 |

交接文件必须能追溯到同一个 Run ID、数据库版本和同一套 SDC / MMMC。否则 Route 工程师可能无法复现 CTS 结果。

**交接结论建议** 使用“通过 / 有条件通过 / 不通过”三种状态。所有有条件通过项必须写明原因、影响范围、责任人和下一阶段关闭条件。

**实机对照 ·** 独立考核从已验收的 Pre-CTS 版本开始。记录恢复入口、Top 和本次运行编号。

:::fig innovus-doc-08.png | 真实 Innovus 控制台。①核对 restoreDesign 命令。②确认读的是当前批次的入口文件和正确 Top。
20,39
66,39
:::

:::lab 完整走一遍 CTS 全流程
按阶段做，**每阶段结束都要做判断再往下**：

1. 恢复 Pre-CTS 数据库，确认设计名、单元数、macro 位置都对；
2. 跑 SDC 检查：`report_clocks` 看有哪几个时钟，确认 primary 和 generated 都齐全；
3. 配置 CCOpt（buffer 列表、NDR、route type、skew 目标），存成 spec；
4. 检查 spec：`report_ccopt_clock_tree_spec` 确认每个时钟都有对应的设置；
5. 跑 Cluster 阶段，看分组数量是否合理——**不合理就退回第 3 步改，不要往下走**；
6. 跑 Trial，看试算的 latency/skew 是否可达目标——达不到就调目标或改拓扑；
7. 保存 pre-full checkpoint（**这步别省**），然后跑 Full；
8. 报时钟树指标：sink 数、latency、skew、buffer 数、tree level，与预期对比；
9. 逐个 view 报 setup 和 hold，记录 WNS/TNS；
10. 修 DRV → 修 hold → 回头看 setup，每修一样都复报一次；
11. 全部复验后保存最终数据库，并把每阶段的检查结论写成记录。

验收标准：第 5、6 步能说出「凭哪个数字判断可以继续」；第 7 步的 checkpoint 存在；第 11 步的记录能让别人照着复现。
:::

:::pitfall 一口气跑完 Cluster → Trial → Full，中间不判断
**现象**：写个脚本把三步连着跑完，跑完再看结果。

**事实**：三步分开设计就是为了**让每一步都能低成本验证**。Cluster 不插 buffer，错了重来几乎不花时间；Full 跑完之后想改，代价是几小时。

**后果**：分组方案本身有问题（比如某个时钟域被漏掉），一路跑到 Full 才发现，白跑几小时；而且 Full 之后数据库已经被改过，回退麻烦。

**正确做法**：**每阶段结束都保存 checkpoint 并做判断**。Cluster 看分组数量、Trial 看目标可达性、Full 看实际结果。不达标就退回上一阶段，不要硬往下走。
:::

:::pitfall 不检查 spec 就直接跑 CTS
**现象**：`create_ccopt_clock_tree_spec` 生成完，直接 `source` 然后跑。

**事实**：自动生成的 spec 不一定对——它基于你的 SDC 推断，如果 SDC 里某个时钟定义有问题，spec 也会跟着错。

**后果**：跑到 Full 才发现某个时钟根本没被纳入（或用了错误的设置），整棵树白建。

**做法**：生成后**必看一遍**：每个时钟是不是都在里面、buffer 列表对不对、route type 分配是否合理。这一步花五分钟，能省几小时。
:::

:::pitfall 修完 hold 直接交付，没回头看 setup
**现象**：hold 全绿了，保存交付。

**事实**：修 hold 是在数据路径上加延迟，**直接消耗 setup 余量**。而且流程里前面修 DRV 也改过延迟。

**后果**：hold 达标但 setup 大面积违例，进 route 后更难修。

**做法**：顺序必须是 **DRV → hold → setup**，setup 放最后确认。每修一样都要重新报一次时序，看有没有把前面的成果弄坏。
:::


:::quiz
复现时偏斜差不多，接收点数量却少了一批，能沿用旧验收结论吗？|不能。先比对模式、时钟定义、平衡组和输入版本。检查对象变了，两个偏斜值就无法直接说明结果一致。
CTS 全流程里，为什么要在配置 CCOpt 之前先检查 Pre-CTS 数据库？|基线不对后面全白做。先确认 Placement 合法、约束齐全、视图正确，再配 CCOpt。
Cluster → Trial → Full 三阶段各是干什么的？|Cluster 先看聚类和初步结构，Trial 小范围试参数，Full 才是完整建树；逐步放量，出问题能早发现。
生成 Clock Tree Spec 后为什么还要人工检查？|Spec 是从 SDC 自动推出来的，时钟定义、生成时钟、Sink 范围可能有误，检查过再执行。
Post-CTS 为什么既看报告又用 Clock Tree Debugger？|报告给数字（Skew、延迟、违例），Debugger 给结构（树怎么连、哪一级多了缓冲），两者互相印证。
Multi-Pass CTS 为什么分 HF 和 ST 两轮？|不同频率/场景的约束不同，分轮建树并各自保存结果，避免一轮里互相干扰。
CTS 交付给 Route 前必须满足哪些条件？|Setup/Hold 收敛、DRV 清零、多视图通过、物理合法性保持、Skew 与插入延迟达标，且证据齐全可复现。
综合考核里「可复现」为什么重要？|同一输入、同一脚本、同一检查点能跑出同样结果，才能定位问题和交接给下一棒。
:::
:::

:::check
- 能独立走完 CTS 全流程，并说出每一步的目的
- 理解 Cluster / Trial / Full 三步分开的意义
- 会在每个阶段结束时做判断（看什么数字、什么条件下继续）
- 知道跑 Full 前必须存 checkpoint，并能说明原因
- 会在跑之前人工检查 spec（时钟齐全、buffer 列表、route type）
- 掌握修复顺序 DRV → hold → setup，并知道每步后要复报
- 能整理出可复现的 CTS 脚本与分阶段检查记录
:::

### 十五、CTS 阶段综合考核（100 分）

**跟做提示**　先把第 18 课快照保留为只读输入，另建运行目录。需要分步提示时展开实操末尾的第一至第八阶段。完成后关闭会话，重开结果库并抽查一个接收点，再对照考核表。

请先独立完成题目，再查看后面的参考答案。考试对象是已经学习完 CTS 第 17～30 课的学员。

| 模块 | 考核内容 | 分值 |
|---|---|---|
| A | Pre-CTS 输入与 MMMC 检查 | 15 分 |
| B | CCOpt 配置与 Clock Tree Spec | 20 分 |
| C | CTS 执行与 CTD Debug | 15 分 |
| D | Post-CTS Setup / Hold / DRV | 20 分 |
| E | MMMC / QoR / Route Handoff | 20 分 |
| F | 工程规范与可复现性 | 10 分 |

#### 15.1 理论题

| 题号 | 问题 | 分值 |
|---|---|---|
| 1 | CCOpt 和 CCOpt-CTS 的主要区别是什么？ | 5 |
| 2 | 为什么 create_ccopt_clock_tree_spec 应该基于活动 Setup / Hold Views 生成？ | 5 |
| 3 | 为什么 CCOpt 前不应提前 set_propagated_clock？ | 5 |
| 4 | Cluster、Trial、Full 三种模式分别用于什么？ | 5 |
| 5 | 为什么完整 ccopt_design 后通常不需要额外 Post-CTS Setup Optimization？ | 5 |
| 6 | 为什么 Hold Fix 后必须重新检查 Setup？ | 5 |
| 7 | Clock DRV 和 Skew 是不是同一类检查？请说明。 | 5 |
| 8 | 为什么单一 MMMC View 通过不代表整个 CTS 通过？ | 5 |

#### 15.2 实操题

- 在 Pre-CTS 数据库副本中检查 Clock、Analysis Views 和 Timing Coverage。（10 分）
- 配置 Leaf / Trunk Route Type、CTS Buffer / Inverter / ICG 和 Max Transition。（10 分）
- 生成 CCOpt Spec，解释其中 Clock Tree / Skew Group 的来源。（10 分）
- 选择 CCOpt 或 CCOpt-CTS 并执行，说明为什么选择该流程。（10 分）
- 生成 Clock Tree / Skew Group / Setup / Hold 报告，并定位一个最差 Sink。（10 分）
- 检查 Clock DRV 和所有活动 MMMC View。（10 分）
- 保存最终数据库、脚本、Log 和 Route Handoff 报告。（10 分）

#### 15.3 工程判断题

假设一次 CTS 结果如下（全部为教学虚构数据）：

| 指标 | 结果 | 项目目标 |
|---|---|---|
| Worst Skew | 65 ps | ≤ 80 ps |
| Max Insertion Delay | 0.92 ns | ≤ 1.00 ns |
| Setup WNS | +0.03 ns | ≥ 0 |
| Hold WNS | -0.02 ns | ≥ 0 |
| Max Transition Violation | 1 条 | 0 条或批准 Waiver |
| Clock Buffer Area | 超预算 3% | 不得超预算 |

问题：这次 CTS 能否直接交接给 Route？请说明至少三个原因，并给出下一步处理计划。

### 十六、综合考核参考答案

| 题号 | 参考答案要点 |
|---|---|
| 1 | ccopt_design -cts 执行独立 CTS / Global Skew Balancing；ccopt_design 执行完整 CCOpt，同时优化时钟树和数据路径。 |
| 2 | 自动 Spec 会读取活动时序图和活动 Setup / Hold Views，形成与约束一致的 Clock Tree / Skew Group。 |
| 3 | CCOpt 需要在时钟仍为 Ideal Mode 的条件下应用 Post-CTS Timing Constraints；运行过程中由工具切换 Propagated Clock 并更新 Source Latency。 |
| 4 | Cluster 做结构聚类和 DRV Buffering；Trial 用 Virtual Delay 评估平衡可行性；Full 执行完整优化。 |
| 5 | 完整 CCOpt 已经包含 Post-CTS 风格的数据路径优化；额外 Setup 优化通常不需要，但仍要检查 Setup / Hold / DRV。 |
| 6 | Hold Fix 可能插入 Delay Buffer 或调整单元，增加数据路径延迟，从而影响 Setup。 |
| 7 | DRV 检查 Transition / Cap / Fanout 等电气规则；Skew 检查同一 Skew Group 的时钟到达偏差。 |
| 8 | 不同 Mode / Corner 的时钟、RC、PVT、Case Analysis 和路径条件不同，必须检查全部项目要求的活动 View。 |

#### 16.1 工程判断题答案

不能直接交接。

- Hold WNS = -0.02 ns，仍有 Hold 违例，需要按项目 Flow 分析和修复。
- 存在 1 条 Max Transition Violation，需要定位并修复或取得正式 Waiver。
- Clock Buffer Area 超预算 3%，需要评估是否可接受，或重新优化面积 / 功耗。
- 虽然 Skew、Insertion Delay 和 Setup WNS 达到示例目标，但不能抵消其他未通过项。
- 修复后必须重新运行 Setup / Hold / DRV、Clock Tree / Skew Group 报告，并检查全部活动 MMMC View。

**评分建议** 90–100：具备独立执行 CTS 的基础能力；80–89：流程基本掌握，需要加强 Debug；60–79：命令和验收概念仍需巩固；低于 60：建议回看第 17～29 课并重新完成实操。

### 十七、Multi-Pass CTS 实验 · 先做 HF，再做 ST

**挑战**　同一个布局里有四棵树。你先把 HCLK、FCLK 做好，再让 SWCLKTCK、TRACECLKIN 接进来。到第二轮，CTD 只显示后两棵。第一轮白做了吗？

先区分两份东西。Spec 描述本轮要追踪、平衡哪些树。数据库保存已经放下的单元、连线和约束状态。清 Spec 会移除树、组及相关配置，部分全局设置会保留。它不会把数据库回退到建树前，也不会替你锁住前一轮成果。**两轮之间不要运行 `delete_clock_tree_repeaters`。**

#### 准备好一份可回退的起点

在新的工作目录使用项目自己的启动脚本，例如在系统终端执行 `innovus -init testcase.tcl`。先确认脚本只恢复练习需要的 Pre-CTS 数据，保留原库及单轮四树的对照报告。以下是独立四根的教学例子，树名与根端口同名。课程的 leon 工程不一定有这四个端口。两种方法各从同一基线开始，每次只选一种。

| 方案 | 每轮怎样告诉工具做谁 | 适用条件 |
|---|---|---|
| A · 按 View | 读取[第 27 课导出的两份 Spec](/lesson/03-56-innovus-lesson25/#topic-11) | 两份 SDC 的时钟依赖和模式都已核对 |
| B · 手工定义 | 用真实根脚分别建树，查询自动产生的组 | 简单独立时钟，对照自动提取学习 |

方法 B 只省掉按 View 导出文件这一步。SDC 和完整的 STA 视图仍要加载。遇到分频、复用、门控或共用支路，先对齐树边界、例外和组成员。本练习没有指定 `-no_skew_group`，所以工具默认建立关联组。用了这个选项就要按需自行定义组，不能假定每棵树永远只有一个同名组。

#### 第一轮 · 在新副本里准备 HF

A 沿用第 27 课的会话与变量。B 从尚未拆分的完整工程启动。以下代码分段执行，先核实本机传统界面支持各命令。工程属性文件若有，需按树名分别准备，不能把上一轮的对象列表原样套用。

```tcl
# 选 Multi-Pass 的视图分配方式：方案 A 用 view，方案 B 用 manual
set method view ;# 方案 A 用 view，另起基线做方案 B 时改为 manual
if {$method eq "manual"} { ;# 手工路线保留当前完整工程的视图清单
    set baseSetup [all_setup_analysis_views] ;# 记录原始建立视图
    set baseHold [all_hold_analysis_views] ;# 记录原始保持视图
} ;# 两种方案最终都要回到完整视图
if {![llength $baseSetup] || ![llength $baseHold]} {error "缺少全局视图"} ;# 先检查回到全局所需的输入
proc preparePass {method batch roots} { ;# 每次只准备一批定义，给工程师留出检查时间
    if {[llength [get_ccopt_clock_trees *]]} {error "已有树定义，请核对检查点"} ;# 防止重复载入
    if {$method eq "view"} { ;# 方案 A 读取当前批次的文件
        uplevel #0 [list source ccopt_${batch}.spec] ;# 在全局作用域载入本批文件，保留工程变量
    } elseif {$method eq "manual"} { ;# 方案 B 逐个指定真实根端口
        foreach root $roots { ;# 同一批中的两棵树一起准备
            create_ccopt_clock_tree -name $root -source $root ;# 使用默认关联平衡组
        } ;# 结束本批根定义
    } else {error "方法只能是 view 或 manual"} ;# 输入错误时不要继续建树
    set actual [get_ccopt_clock_trees *] ;# 查询当前定义的全部树
    puts [get_ccopt_skew_groups *] ;# 核对组名，进一步检查每组接收点
    if {[lsort $actual] ne [lsort $roots]} {error "请核对本批树名 $actual"} ;# 只适用于本例四个独立根
} ;# 定义结束，尚未执行综合
preparePass $method HF {HCLK FCLK} ;# 准备第一轮，先核对源和覆盖
```

确认 HF 的合法驱动、NDR、目标和保护策略后执行预检。下面把预检和执行分开，遇到异常先停下。

```tcl
# 把「一轮 CTS」封装成过程，每轮单独存结果和报告
proc runClockPass {batch} { ;# 每轮生成独立的结果和报告
    ccopt_design -cts ;# 仅执行这一轮的时钟树综合
    report_ccopt_clock_trees -file ${batch}_trees.rpt ;# 留下本轮树结构与电气检查证据
    report_ccopt_skew_groups -summary -file ${batch}_groups.rpt ;# 保存平衡组成员和偏斜
    saveDesign ${batch}_done.enc ;# 保存本轮完成的物理数据库
} ;# 先定义操作，不会自动启动
ccopt_design -check_prerequisites ;# 检查 HF 配置并阅读日志
```

```tcl
# 第一轮：先做 HF（高频），预检通过后再跑
runClockPass HF ;# HF 预检通过后才执行，记录两个代表性 CK 引脚
```

#### 第二轮 · 保留 HF 的物理结果，只换定义

检查 HF 的布线是估算还是真实布线，记录驱动实例、代表脚延迟和布线状态。按项目策略保护已完成分支。若有共享资源却无法确认工具是否会改动它们，先暂停拆分，回到联合基线。下面仍在 HF 完成后的同一个副本中操作。

```tcl
delete_ccopt_clock_tree_spec ;# 清除当前 CTS 定义，不拆掉上一轮插入的驱动
preparePass $method ST {SWCLKTCK TRACECLKIN} ;# 换成第二批根，手工和视图路线用同一入口
# 在此重新加载项目审核过的 ST 属性，检查保留下来的全局开关和 HF 保护状态
ccopt_design -check_prerequisites ;# 查看 ST 的单元、布线层、目标和例外
```

```tcl
# 第二轮：再做 ST（慢速/其他场景），同样先预检
runClockPass ST ;# 预检通过后执行第二轮并保存结果
```

#### 合并检查 · 四棵树都在吗？

```tcl
# 删掉上一轮的 Spec 定义，退出只显示 ST 的状态
delete_ccopt_clock_tree_spec ;# 退出只显示 ST 的定义范围
set_analysis_view -setup $baseSetup -hold $baseHold ;# 恢复同时覆盖四棵树的原始视图
create_ccopt_clock_tree_spec ;# 从完整活动约束重建全局定义，不再执行第三轮综合
puts [get_ccopt_clock_trees *] ;# 对照四个预期根，逐一核实名字
puts [get_ccopt_skew_groups *] ;# 对照各模式的组和预期接收点
report_ccopt_clock_trees -file all_trees.rpt ;# 检查全部树及约束违例
report_ccopt_skew_groups -summary -file all_groups.rpt ;# 按相同角和相同组复查延迟与偏斜
ctd_win ;# GUI 中跟踪每棵树到实际 CK，批处理可略过
```

**怎么答开头那道题？** 只加载 ST 时，CTD 的展示范围有限。先恢复完整定义，再核对四个根、各组的 Sink 名单和数据库里的实际连通性。如果四个名字都在，却少了 HF 的接收点，查 MUX 选择、门控和例外。如果成员齐全但 HF 到达时间变化，回查共享驱动、绕线和新负载。

**交付练习**　把联合基线、HF 完成、两轮完成三个检查点并排记录。只对同一模式、角和接收脚比较，未检查项填“未测”。复核全视图 Setup/Hold、门控检查、DRV、拥塞和功耗。如果第二轮把第一轮的关键路径拖成负余量，保留两套报告并回退。若偏差出现在时钟真实布线后，继续[第 34 课 PRO 实验](/lesson/03-63-innovus-lesson32/#topic-3)。
