---
id: 03-62-innovus-lesson31
no: 63
stage: 3
title: 第 33 课时｜OptCTS 优化实战：时钟树与数据路径联合优化
en: Lesson 31: OptCTS Optimization Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: CTS 建立时钟树以后，时钟已经能够到达各个寄存器，但这不代表所有数据路径都满足时序。Post-CTS Optimization 要根据真实时钟到达时间继续优化数据路径、电气规则和必要的时钟偏斜。
---

## 第 33 课时｜OptCTS 优化实战：时钟树与数据路径联合优化 {#l33}

:::goal 能说清 CTS 和 OptCTS 的分工（建树 vs 在树上做时序优化）；能解释为什么优化前必须先建基线（不然改了什么都不知道）；能区分 setup 优化和 hold 优化的手段，以及两者为什么会互相拆台；能说清 useful skew 在 OptCTS 里的作用和边界；能判断一次 OptCTS 是「真的变好」还是「拆东墙补西墙」（看四项对比）。
:::
:::scene 上一课把树建好了。但「树建好」只保证了时钟送得到，不代表数据能按时到达。**时序优化是另一件事**：同样的树，通过调驱动、插/删 buffer、以及挪动时钟相位，可以把 setup 和 hold 都推到合格。这一课讲在树上做优化，核心难点是 **setup 和 hold 天然对立**——修一个必然伤另一个。
:::

### 一、OptCTS 是什么？为什么 CTS 后还要优化？

:::fig stage3-l31-1.png | 图 1：OptCTS 同时关注 Clock Network 与 Data Path。
:::

CTS 建立时钟树以后，时钟已经能够到达各个寄存器，但这不代表所有数据路径都满足时序。Post-CTS Optimization 要根据真实时钟到达时间继续优化数据路径、电气规则和必要的时钟偏斜。

| 阶段 / 名称 | 主要工作 | 重点目标 |
|---|---|---|
| CTS / CCOpt-CTS | 建立 Clock Tree、插入 Buffer / Inverter、平衡时钟 | 时钟到达、Skew、Transition |
| Post-CTS Optimization / OptCTS | 利用真实时钟路径继续优化数据路径和 DRV | Setup、Hold、DRV、面积与功耗 |
| Post-Route Optimization | 基于详细布线和更准确寄生继续修复 | 最终时序、SI、DRV、PPA |

#### 1.1 用一个简单例子理解

想象两个寄存器 F1 和 F2：时钟已经送到 F1 和 F2，但 F1 到 F2 的数据路径太长，数据赶不上捕获时钟；或者数据路径太短，数据过早变化。

- Setup 问题：数据太晚，需要加快数据路径，或在时序允许范围内调整时钟到达。
- Hold 问题：数据太早，需要增加数据路径延迟，或评估时钟偏斜。
- DRV 问题：Transition / Cap / Fanout 超限，需要修复电气负载。
- Area Reclaim：时序裕量允许时，尝试减小过强单元、回收面积。

**核心概念** OptCTS 不是重新无条件建一棵时钟树，而是在已建立的时钟网络基础上，让 Clock Path 与 Data Path 更好地配合。

:::term Baseline | 基线
优化前记录的一组关键数字（WNS、TNS、违例数、DRV 数、面积、buffer 数）。**没有基线就无法判断优化是否有效**——只看优化后的绝对值，可能还不如之前。
:::

:::term Incremental Optimization | 增量优化
只对受影响的局部做优化，不重跑整片。比全量优化快得多，风险也小，适合已经收敛得差不多、只有少数路径需要调整的情况。
:::

### 二、先区分完整 CCOpt 与 CCOpt-CTS：决定是否需要额外 Setup Optimization

这一步非常重要。不同 CTS Flow 的后续命令不能混用。

| 流程 | CTS 命令 | CTS 后 Setup 优化 |
|---|---|---|
| 完整 CCOpt | ccopt_design | 通常不需要额外 Post-CTS Setup Optimization，因为 CCOpt 已结合 CTS 和 Post-CTS 风格的数据路径优化。 |
| CCOpt-CTS | ccopt_design -cts | 独立 CTS / Global Skew Balancing；根据报告和项目 Flow，通常还要执行 Post-CTS Setup / Hold / DRV 优化。 |

```tcl
# 完整 CCOpt：CTS + 时钟与数据路径并发优化
ccopt_design
# 独立 CCOpt-CTS：仅 CTS / Global Skew Balancing
# ccopt_design -cts
```

Cadence Innovus User Guide 19.11 明确说明：完整 CCOpt 通常不需要额外 Post-CTS Setup Optimization；CCOpt-CTS 则与完整 CCOpt 不同。

**本课执行规则** 先看你第 32 课保存的 Run Log。如果使用完整 ccopt_design，不要机械重复跑一遍 optDesign -postCTS setup。仍然要检查剩余 Hold / DRV，并按项目 Flow 处理。

### 三、OptCTS 优化前：先建立 Timing / DRV 基线

:::fig stage3-l31-2.png | 图 2：OptCTS 的标准闭环：保存基线、检查时序、定位路径、优化、复验。
:::

优化前必须保存数据库和报告。没有基线，就无法证明优化是否真正有效。

#### 3.1 保存数据库

```tcl
set run_id "optcts_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 保存优化前的 Post-CTS 数据库
saveDesign "$chk_dir/postCTS_before_opt.enc"
```

#### 3.2 生成 Setup / Hold / Clock Tree 报告

```tcl
# Setup / DRV 基线
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# Hold 基线
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# Clock Tree / Skew Group
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_before.rpt"
# 当前时钟和 MMMC 视图
report_clocks
report_analysis_views
```

#### 3.3 优化前记录什么？

| 类别 | 必须记录 |
|---|---|
| Setup | WNS、TNS、Violating Paths、最差 Startpoint / Endpoint |
| Hold | WNS、TNS、Violating Paths、最差 Hold Endpoint |
| Clock | Skew Group、Min / Max ID、Insertion Delay、最差 Sink |
| DRV | Max Transition、Max Capacitance、Max Fanout 违规数量 |
| PPA | Cell Area、Clock Cell Area、Power（若已有可靠报告） |
| 环境 | Run ID、Top、SDC、MMMC、Liberty、RC Corner、Innovus 版本 |

**先定位再优化** 若 Post-CTS Slack 突然大幅恶化，先确认 Propagated Clock、Clock Uncertainty、Skew 是否符合预期；如果负裕量集中在 ICG 端点，要检查 Clock Gating Check，而不是直接把它当成普通 Reg-to-Reg 路径。

:::term Effort Level | 优化力度
工具优化某个路径组时投入的努力程度（low / medium / high）。设 high 会投入更多算力和优化动作，效果更好但更慢、代价更大。通常只对关键组设 high。
:::

### 四、Setup Optimization：让数据按时到达

:::fig stage3-l31-3.png | 图 3：Setup 优化可以加快数据路径，也可能利用允许范围内的时钟偏斜。
:::

Setup 关注数据是否能在捕获寄存器的采样边沿之前到达。Post-CTS 后真实 Launch / Capture Clock Path 已经进入时序计算。

#### 4.1 先检查 Post-CTS Setup

```tcl
# 报 setup 时序（慢角），作为 setup 优化的基线
timeDesign -postCTS \
    -outDir reports/postcts_setup_before
```

#### 4.2 若采用 CCOpt-CTS，按项目 Flow 执行 Setup 优化

```tcl
# 仅用于 CCOpt-CTS 或项目明确要求的 Post-CTS Setup 修复
optDesign -postCTS \
    -outDir reports/postcts_setup_opt
```

Post-CTS 优化可能对关键数据路径执行 Cell Sizing、Buffer Insertion / Removal、局部重构，并利用 Useful Skew 改善时序。实际采用哪些变换由优化引擎、约束和设计状态决定。

#### 4.3 Setup 优化后检查

- WNS 是否改善，TNS 是否减少。
- 关键路径是否从原来的 Endpoint 转移到其他路径。
- 是否出现新的 Hold 违例。
- Clock Skew / Insertion Delay 是否发生明显变化。
- 是否增加了 Cell Area、Buffer 数量或功耗。

**完整 CCOpt 注意** 如果原始 CTS 使用的是完整 ccopt_design，额外 Setup 优化通常不需要。若确有残余问题，先检查报告、Flow 和本机命令帮助，再决定是否做增量优化。

### 五、Hold Optimization：防止数据过早变化

:::fig stage3-l31-4.png | 图 4：Hold Fix 常通过插入 Delay Buffer 增加数据路径延迟。
:::

Hold 检查关注数据在捕获边沿之后是否保持稳定。Hold Fix 通常通过插入 Delay Cell / Buffer 或 Resize 增加数据路径延迟。

#### 5.1 先报告 Hold

```tcl
# 报 hold 时序（快角），作为 hold 优化的基线
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_before
```

#### 5.2 执行 Hold Fix

```tcl
# 只做 hold 优化，不碰 setup，避免互相破坏
optDesign -postCTS -hold \
    -outDir reports/postcts_hold_opt
```

#### 5.3 输出未修复违例原因

```tcl
# 只做 hold 优化，不碰 setup，避免互相破坏
optDesign -postCTS -hold \
    -holdVioData reports/hold_vio_data.rpt
```

注意：`-holdVioData` 是用于生成剩余 Hold 违例诊断数据的选项；是否可与项目当前命令组合使用，请在 Innovus 20.10 本机 `man optDesign` 核对。

#### 5.4 Hold Fix 的工程建议

- Hold Uncertainty 必须真实；过大的 Hold Uncertainty 可能造成插入大量 Buffer。
- 确认 Delay Cell / Buffer 在 CTS / Hold Fix 可用单元列表中。
- 不要只提供非常弱的 Buffer；过弱单元对布线绕行和 SI 更敏感。
- 大量 Hold 违例通常建议在 Post-CTS 阶段先处理一部分，因为此时比 Route 后更容易修复。
- 少量 Hold 违例是否留到 Post-Route，由项目验收标准决定。
- Hold Fix 后必须重新跑 Setup，因为新增延迟可能恶化 Setup。

**不要盲目清零** 项目可能允许把少量 Hold 违例留到 Post-Route；不能为了让报告显示 0 而不计代价地插入大量 Delay Buffer。

### 六、Useful Skew：让时钟到达时间帮助关键路径

:::fig stage3-l31-5.png | 图 5：Setup 优化可能提前 Launch Clock 或延后 Capture Clock，但 Hold 可能变差。
:::

传统 Clock Tree Balancing 倾向于让同一 Skew Group 的 Sink 到达时间尽量接近。Useful Skew 则利用数据路径的时序裕量，允许某些时钟 Sink 在合法范围内提前或延后。

#### 6.1 Setup 方向的直观理解

- 提前 Launch Clock，可能让数据更早出发。
- 延后 Capture Clock，可能给数据更多 Setup 时间。
- 但同样的时钟移动可能让相关路径 Hold 变差。

#### 6.2 Post-CTS Incremental Useful Skew 示例

```tcl
# 先在备份数据库中确认本机 20.10 支持这些选项
# 增量 Post-CTS 优化中启用 Useful Skew
setOptMode -usefulSkew true -usefulSkewCCOpt true
optDesign -postCTS -incr \
    -outDir reports/postcts_incr_useful_skew
```

Cadence Innovus 19.11 用户指南列出了上述增量 Post-CTS Useful Skew 命令序列。不同版本和项目 Flow 的默认值可能不同，执行前以本机帮助为准。

#### 6.3 控制 Slack Borrowing 的范围

```tcl
# 示例：限制 Useful Skew 可借用的最大延迟
# 数值是教学示例，必须按项目评估
setUsefulSkewMode -maxAllowedDelay 0.5ns
# 查看当前 Useful Skew 设置
getUsefulSkewMode
```

Innovus 19.11 文档说明，`setUsefulSkewMode -maxAllowedDelay` 可以限制从相邻寄存器借用的 Slack；文档描述的默认允许延迟为 1 ns。借用过多可能导致其他路径或其他签核工具出现 Setup / Hold 风险。

**Useful Skew 原则** 不是把 Capture Clock 一味延迟。每个 Sink 都有 Constraint Window；优化必须同时检查 Setup、Hold、Skew、Insertion Delay 和其他相关 Path Group。

### 七、DRV Optimization：修复 Transition / Cap / Fanout

:::fig stage3-l31-6.png | 图 6：Timing、DRV 和 Area Reclaim 是不同优化旋钮，目标之间可能互相影响。
:::

Post-CTS Optimization 的目标还包括修复剩余 Design Rule Violations（DRV）。

| 优化类型 | 主要目标 | 常见动作 |
|---|---|---|
| Timing | 改善 Setup / 关键路径 | Cell Sizing、Buffering、Useful Skew |
| DRV | 满足 Transition / Cap / Fanout | Driver Strength、Buffer、Load / Fanout 处理 |
| Area Reclaim | 时序允许时回收面积 | Downsize、移除冗余单元、增量重优化 |

#### 7.1 只修 DRV

```tcl
# 修 DRV（transition / cap / fanout）
optDesign -postCTS -drv \
    -outDir reports/postcts_drv_opt
```

#### 7.2 Fanout 修复需要单独注意

```tcl
# 如果项目需要修复 Fanout Load，
# 按 Flow 在相关 optDesign 阶段前启用
setOptMode -fixFanoutLoad true
```

Cadence 指南说明，默认 `optDesign` 不会修复 Fanout Violations；如需修复，需要在优化流程前启用 `setOptMode -fixFanoutLoad true`。

#### 7.3 DRV 修复后检查

- Max Transition 是否满足库 / SDC 约束。
- Max Capacitance 是否满足限制。
- Fanout 是否满足项目约束。
- Buffer 插入是否造成新的拥塞或面积超预算。
- Clock Tree / Skew Group 是否因物理改变而发生变化。

### 八、Incremental Optimization 与 Area Reclaim

有时初始 Post-CTS 优化已经解决大部分关键问题，但仍有一些路径需要小范围调整。此时可以考虑 Incremental Optimization。

#### 8.1 增量优化

```tcl
# 在项目允许、且已保存 Checkpoint 的情况下
optDesign -postCTS -incr \
    -outDir reports/postcts_incremental
```

#### 8.2 时序允许时回收面积

```tcl
# 让优化器顺手回收多余面积（可用更小的单元替代）
setOptMode -reclaimArea true
optDesign -postCTS -incr \
    -outDir reports/postcts_area_reclaim
```

Cadence Innovus 19.11 用户指南给出的增量面积回收示例是先设置 `setOptMode -reclaimArea true`，再执行 `optDesign -postCTS -incr`。

#### 8.3 什么时候不应该做 Area Reclaim？

- Setup WNS 已接近项目下限，没有足够裕量。
- Hold 仍有大量未修复违例。
- 当前路径对 Cell Sizing 非常敏感。
- 剩余 DRV 尚未解决。
- 项目 PPA 预算允许保留当前面积，且不值得承担时序回退风险。

**顺序建议** 先修复关键 Timing / Hold / DRV，再评估是否回收面积。Area Reclaim 不是越多越好；任何回收操作都要重新检查 Setup / Hold。

### 九、OptCTS 实际操作闭环：每次只做一个主要改变

:::fig stage3-l31-2.png | 图 7：保存基线 → 检查时序 → 定位路径 → 选择优化 → 重新报告 → 比较结果。（同前文 图 2）
:::

- 恢复第 32 课验收通过的 Post-CTS 数据库副本。
- 记录 Run ID、Top、SDC、MMMC、Liberty、RC Corner 和 Innovus 20.10 补丁版本。
- 运行 timeDesign -postCTS，保存 Setup / DRV 基线。
- 运行 timeDesign -postCTS -hold，保存 Hold 基线。
- 查看 Clock Tree / Skew Group 报告，确认真实 Clock Path 和 Skew。
- 选择一个明确问题：Setup、Hold、DRV 或 Area。
- 在独立 Checkpoint 中执行对应优化命令。
- 重新生成 Setup / Hold / DRV / Clock Tree 报告。
- 对比 WNS / TNS、Hold Violation、DRV、Area、Power 和 Congestion。
- 若结果更差，恢复原始 Checkpoint 并记录原因。

**工程习惯** 不要一次同时改变 Useful Skew、Hold Target、Buffer Cell List 和 Route Type。一次只改变一个主要变量，才能判断 QoR 改善或退化的真正原因。

### 十、优化前后 QoR 对比：改善不代表所有指标都变好

:::fig stage3-l31-7.png | 图 8：教学示例显示 Timing / DRV 改善，但 Area / Power 可能略增。
:::

| 指标 | 优化前 | 优化后 | 判断 |
|---|---|---|---|
| Setup WNS | +0.01 ns | +0.06 ns | 改善 |
| Hold WNS | -0.03 ns | +0.01 ns | 改善 |
| Worst Skew | 95 ps | 80 ps | 改善 |
| DRV Violations | 3 | 0 | 改善 |
| Cell Area | 1.00 x | 1.04 x | 增加 |
| Power | 1.00 x | 1.02 x | 增加 |

这组数据是虚构教学示例。它说明优化后 Setup、Hold、Skew 和 DRV 都改善了，但面积和功耗略有增加。是否接受，要看项目 PPA 预算。

#### 10.1 OptCTS 验收清单

- Setup WNS / TNS 满足项目阶段要求。
- Hold WNS / TNS 满足项目阶段要求，剩余问题有计划或 Waiver。
- Clock Transition / Cap / Fanout 满足项目 DRV 目标。
- Skew / Insertion Delay 没有出现不可接受的退化。
- Cell Area / Clock Area / Power 符合预算。
- Placement 合法，局部拥塞没有恶化到不可接受。
- 所有活动 MMMC View 都有对应报告。
- 优化前后数据库、脚本、Log 和报告可以追溯。

### 十一、真实 Innovus 20.10 GUI：菜单定位与实际操作

:::fig stage3-l31-8.png | 图 9：使用你之前提供的真实 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

#### 11.1 GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复第 32 课 CTS 验收通过的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 选择目标 Clock Tree / Skew Group，查看 Insertion Delay Scale。
- 选择最大 / 最小 Insertion Delay Sink，执行 Path Highlight。
- 点击 Timing 菜单，查找 Timing Report / Global Timing Debug 相关入口。
- 在 Tcl Console 中运行 timeDesign -postCTS，生成 Setup / DRV 报告。
- 运行 timeDesign -postCTS -hold，生成 Hold 报告。
- 根据问题类型执行 optDesign -postCTS、-hold、-drv 或 -incr 中的对应命令。
- 修复后重新生成报告，保存新的数据库 Checkpoint。

你提供的真实截图没有载入设计，也没有展开 CTD 或 Timing 下拉菜单，因此本图只标注真实菜单位置，不伪造实际运行中的时序窗口或真实芯片版图。

### 十二、完整 Tcl：OptCTS / Post-CTS Optimization 教学模板

模板默认先生成基线报告。Setup、Hold、DRV、Useful Skew 和 Area Reclaim 的命令全部分开，实际执行时只选择项目需要的步骤。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# OptCTS / Post-CTS Optimization Teaching Template
# Verify every option with local man and project flow.
# =========================================================
set run_id "optcts_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save baseline
saveDesign "$chk_dir/postCTS_before_opt.enc"
# 2. Baseline timing / DRV
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_before.rpt"
# 3. Choose ONE required optimization type.
# Setup optimization:
# Use only for CCOpt-CTS or project-approved flow.
# optDesign -postCTS \
#     -outDir "$rpt_dir/setup_opt"
# Hold optimization:
# optDesign -postCTS -hold \
#     -outDir "$rpt_dir/hold_opt"
# DRV-only optimization:
# optDesign -postCTS -drv \
#     -outDir "$rpt_dir/drv_opt"
# Incremental Useful Skew optimization:
# setOptMode -usefulSkew true -usefulSkewCCOpt true
# optDesign -postCTS -incr \
#     -outDir "$rpt_dir/incr_useful_skew"
# Area reclaim - only when timing margin permits:
# setOptMode -reclaimArea true
# optDesign -postCTS -incr \
#     -outDir "$rpt_dir/area_reclaim"
# 4. Re-run timing after any physical optimization
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_after.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_after.rpt"
# 5. Save reviewed result
saveDesign "$chk_dir/postCTS_after_opt.enc"
puts "OPTCTS REVIEW FINISHED: $run_id"
```

**命令选择说明** 若第 32 课使用完整 ccopt_design，额外 Setup Optimization 通常不需要；若使用 ccopt_design -cts，则按项目 Flow 评估 optDesign -postCTS。Hold / DRV 是否修复，以报告和项目标准为准。不要把模板中的所有优化命令全部取消注释后一次执行。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top、Run ID、Innovus 20.10 版本。
2. 保存 postCTS_before_opt.enc。
3. 运行 timeDesign -postCTS，记录 Setup WNS / TNS。
4. 运行 timeDesign -postCTS -hold，记录 Hold WNS / TNS。
5. 运行 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
6. 确认本项目使用的是完整 ccopt_design 还是 ccopt_design -cts。
7. 选择一条 Setup 负裕量路径，记录 Startpoint / Endpoint / Slack。
8. 选择一条 Hold 负裕量路径，记录 Startpoint / Endpoint / Slack。
9. 选择一个 Clock DRV，判断是 Transition、Capacitance 还是 Fanout。
10. 在独立分支中只执行一种优化：Setup、Hold 或 DRV。
11. 如果项目允许，单独评估 Incremental Useful Skew。
12. 如果 Setup / Hold 裕量充足，单独评估 Area Reclaim。
13. 每次优化后重新生成 Setup / Hold / DRV / Clock Tree 报告。
14. 比较优化前后 WNS / TNS、Hold Violation、Skew、Area、Power。
15. 若结果退化，恢复原始 Checkpoint 并记录原因。
16. 保存优化数据库、脚本、Log 和报告。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | CTS 和 OptCTS / Post-CTS Optimization 有什么区别？ | CTS 建立时钟网络；Post-CTS Optimization 在真实时钟路径下继续优化 Setup / Hold / DRV 和 PPA。 |
| 2 | 为什么完整 ccopt_design 后通常不需要额外 Setup Optimization？ | 完整 CCOpt 已将 CTS 和 Post-CTS 风格的数据路径优化结合起来。 |
| 3 | optDesign -postCTS 的主要作用是什么？ | 修复剩余 DRV、Setup 等 Post-CTS 优化问题；具体动作由模式和配置决定。 |
| 4 | optDesign -postCTS -hold 做什么？ | 修复 Hold 违例，可能插入 Delay Cell / Buffer 或 Resize。 |
| 5 | 为什么 Hold Fix 后要重新跑 Setup？ | 新增数据延迟可能让 Setup 变差。 |
| 6 | 为什么 Hold Uncertainty 不能随意设置得很大？ | 可能导致工具插入大量 Delay Buffer。 |
| 7 | Post-CTS Useful Skew 默认是否可用？ | Innovus 16.1 起 Post-CTS Optimization 默认利用 Useful Skew；仍要确认当前版本和配置。 |
| 8 | 增量 Post-CTS Useful Skew 的示例命令是什么？ | setOptMode -usefulSkew true -usefulSkewCCOpt true；optDesign -postCTS -incr。 |
| 9 | optDesign -postCTS -drv 的作用是什么？ | 只修复 DRV。 |
| 10 | 默认 optDesign 是否修复 Fanout？ | 默认不修；项目需要时按 Flow 设置 setOptMode -fixFanoutLoad true。 |
| 11 | Area Reclaim 应在什么时候做？ | Timing / Hold / DRV 稳定且有足够裕量时，才评估增量面积回收。 |
| 12 | 为什么每次只改一个主要变量？ | 便于判断改动效果、定位副作用和回滚。 |

:::pitfall 优化前不建基线，改完不知道有没有变好
**现象**：跑了一轮优化，WNS 是 -60ps，觉得还行，交付。

**事实**：-60ps 可能比优化前更差（之前是 -30ps）。没有基线，你根本不知道这轮优化是正收益还是负收益。

**基线要记什么**：

| 项 | 为什么 |
|---|---|
| WNS / TNS | 判断时序有没有改善 |
| 违例路径数 | 判断工作量增减 |
| DRV 各类数量 | 防止修时序把 DRV 弄坏 |
| buffer 数量 / 面积 | 判断付出了多少代价 |
| 每个 view 分别记 | 防止「一个 view 变好、另一个变坏」被平均掉 |

**做法**：优化前跑一遍完整报告，存成文件，优化后逐项对比。
:::

:::pitfall 只修 setup，不管 hold 变差
**现象**：setup 优化完，WNS 从 -80ps 到 -10ps，很满意。交付后发现 hold 大面积违例。

**事实**：setup 优化的手段（换大驱动、降阈值电压、加有用偏斜）大多会让数据**到得更早**，而 hold 最怕数据太早。

**后果**：setup 修好了，hold 崩了。再修 hold 又会消耗 setup 余量，来回拉锯。

**正确顺序**：
1. 先修 DRV；
2. 再修 hold（加延迟）；
3. **最后修 setup**（因为 setup 有更多手段，且放最后不容易被破坏）。

**关键**：**每修完一样，其余两项都要复报**，不能只盯着当前这一项。
:::

:::pitfall 用 useful skew 修 setup 但不看边界
**现象**：发现 useful skew 能救关键路径的 setup，就大范围使用。

**事实**：useful skew 是把某个 sink 的时钟挪动。时钟共享，挪一个会影响同分支的其他 sink。

**后果**：
- 救了这条路径，把同组另一条路径弄违例；
- 累积多次后时钟树严重不均衡；
- 被提前时钟的那个 sink，hold 变差。

**正确用法**：
- 只在真正关键的少数路径用；
- 用 `useful_skew_bound` 限制挪动幅度；
- 用完必须复验整组的 setup **和** hold。
:::

:::pitfall 每次都跑全量优化，不做增量
**现象**：layout 已经收敛得差不多了，只发现几条路径要调，还是跑一遍完整的 OptCTS。

**事实**：全量优化会把**整片重新优化**，可能把之前辛苦调好的地方也改掉，引入新问题。

**后果**：修了三条路径，弄坏三十条；而且全量跑得慢，迭代效率低。

**做法**：已经基本收敛时用 incremental 模式，只动受影响的局部。全量优化只在时序大面积不达标时用。
:::

:::quiz
CTS 和 OptCTS 的分工是什么？| CTS 负责把时钟树建出来（保证时钟送得到、skew 可控）；OptCTS 在已建好的树上做时序优化（通过调驱动、插删 buffer、挪时钟相位，让 setup 和 hold 都合格）。
为什么优化前必须建立基线？| 因为不记基线就无法判断优化是否有效。优化后看到 WNS -60ps 觉得还行，但可能优化前是 -30ps，这轮反而是负收益。基线要记 WNS/TNS、违例数、DRV、buffer 数、面积，且要按 view 分别记。
setup 优化和 hold 优化为什么会互相拆台？| 因为 setup 优化的手段（换大驱动、降 VT、有用偏斜）大多让数据到得更早，而 hold 最怕数据太早。所以修 setup 会伤 hold，修 hold（加延迟）又会伤 setup。
正确的优化顺序是什么？为什么 setup 放最后？| DRV → hold → setup。因为 setup 的手段最多、最灵活，放最后不容易被后续操作破坏；而 DRV 和 hold 的修复都会改变延迟。每步之后其余项都要复报。
useful skew 为什么不能大范围用？| 因为时钟是共享的。挪一个 sink 的时钟，同分支其他 sink 也跟着挪，可能把别人弄违例。而且被提前的 sink hold 会变差。只能在少数关键路径用，并用 bound 限制幅度。
什么时候该用增量优化而不是全量？| 当设计已经基本收敛、只有少数路径需要调整时。全量优化会把整片重新优化，可能把调好的地方也改掉、引入新问题，而且慢。全量只在大面积不达标时用。
怎么判断一次 OptCTS 是「真的变好」？| 对比基线看四项：时序（WNS/TNS/违例数）是否改善、DRV 是否没有增加、面积和 buffer 数增加多少、以及每个 view 是否都没有变差。只看单一指标容易误判成「拆东墙补西墙」。
:::

:::check
- 能说清 CTS 与 OptCTS 的分工
- 知道优化前必须建基线，并能列出要记的五类数据
- 能把基线按 view 分别记，防止平均掩盖
- 能说出 setup 与 hold 为什么互相对立
- 掌握正确顺序 DRV → hold → setup，且每步后复报其余项
- 知道 useful skew 的边界，会用 bound 限制并复验
- 能判断该用增量还是全量优化
:::

### 十四、本课总结与下一课

- 理解 CTS 与 Post-CTS Optimization 的职责区别。
- 能够判断完整 CCOpt 与 CCOpt-CTS 的后续优化差异。
- 能够建立 Post-CTS Setup / Hold / DRV 基线。
- 掌握 optDesign -postCTS、-hold、-drv 的适用场景。
- 理解 Useful Skew 对 Setup / Hold 的双向影响。
- 能够进行增量 Post-CTS 优化和 Area Reclaim 风险评估。
- 能够比较优化前后的 WNS / TNS、Skew、DRV、Area 和 Power。
- 建立可恢复、可复现的 OptCTS 优化流程。

下一课：OptCTS 第 2 / 2 课时 第三十二讲：OptCTS 高级优化——Clock Tree ECO、Useful Skew 深度控制、Clock Buffer 调整与 PPA 收敛。重点学习如何局部修改时钟树、如何限制 Slack Borrowing、如何处理共享分支，以及怎样在不破坏 Setup / Hold 的情况下优化面积和功耗。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Performing PostCTS Optimization、PostCTS Setup Optimization Command Sequences、Hold Optimization，pp. 106–108。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Timing：Performing PostCTS Optimization、Incremental PostCTS Optimization、Useful Skew，pp. 556–558、575。

3. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：PostCTS Optimization，pp. 116–120。

4. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology for Clock Tree Synthesis，内容包括 Useful Skew、skew-balanced clock、CCOpt 设置、CTD Debug、QoR 分析。

版本说明：你的实际软件为 Innovus 20.10。本课命令和属性主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南，并参考 22.10 用户指南和 Cadence 官方培训内容。不同 20.10 补丁、UI 模式、项目脚本、SDC / MMMC、PDK 和 Liberty 可能存在差异。执行前请用本机 man optDesign、man timeDesign、man setOptMode、man setUsefulSkewMode、man getUsefulSkewMode 核对。

所有 Clock / Cell / View 名称、时序数值、QoR 数据和优化结果均为教学示例，不代表用户真实设计。正式优化目标必须遵循项目 CTS / Timing / PPA 规范。
:::interview 面试题 · OptCTS
?CTS 和 OptCTS 的分工是什么？| CTS 负责把时钟树建出来（保证时钟送得到、skew 可控）；OptCTS 在已建好的树上做时序优化（调驱动、插删 buffer、挪时钟相位，让 setup 和 hold 都合格）。| 追问：能不能跳过 OptCTS 直接 route？答：能但不推荐，时序不收敛进 route 会更难修。
为什么优化前必须建立基线？| 不记基线就无法判断优化是否有效。优化后看到 WNS -60ps 觉得还行，但可能优化前是 -30ps，这轮反而是负收益。| 追问：基线要记哪些？答：WNS、TNS、违例数、DRV、buffer 数、面积，且按 view 分别记。
setup 优化和 hold 优化为什么会互相拆台？| setup 优化的手段（换大驱动、降 VT、有用偏斜）大多让数据到得更早，而 hold 最怕数据太早。修 setup 伤 hold，修 hold（加延迟）又伤 setup。| 追问：那正确的顺序？答：DRV → hold → setup，setup 放最后。
useful skew 为什么不能大范围用？| 时钟共享，挪一个 sink 同分支其他 sink 也跟着挪，可能把别人弄违例；被提前的 sink hold 会变差。只能在少数关键路径用，用 bound 限制幅度。| 追问：用什么控制幅度？答：set_ccopt_property useful_skew_bound。
什么时候该用增量优化而不是全量？| 设计已基本收敛、只有少数路径要调时用增量。全量会把整片重新优化，可能把调好的地方也改掉、引入新问题，而且慢。| 追问：全量优化什么情况下必须用？答：时序大面积不达标、或前面阶段有重大改动。
:::
