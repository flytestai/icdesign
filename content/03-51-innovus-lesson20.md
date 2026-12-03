---
id: 03-51-innovus-lesson20
no: 52
stage: 3
title: 第 22 课时｜正式运行 CTS 与结果初步分析
en: Lesson 20: Running CTS and Initial Result Analysis
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: CTS 的任务是把 Ideal Clock 变成实际的时钟网络。它会在时钟源和时钟 Sink 之间插入 Clock Buffer / Inverter，构建分支，并对时钟网络进行详细布线。
---

## 第 22 课时｜正式运行 CTS 与结果初步分析 {#l22}

:::goal 能解释 ccopt_design -cts 与完整 ccopt_design 的执行区别；能独立完成 CTS 运行前数据库备份和前置检查；能解释 Clustering、Virtual Balancing、Physical Implementation 三个内部阶段；在正确的 Post-CTS 约束和活动视图下执行 CTS；生成 Clock Tree、Skew Group 和 Post-CTS Timing 报告；检查 Clock Buffer 数量、Tree Level、Area、Insertion Delay 和 Skew；使用 CCOpt Clock Tree Debugger 进行树状检查和 Layout Cross-Probing；识别常见 CTS 失败原因，并学会从同一 Pre-CTS Checkpoint 恢复重跑。
:::
:::scene 前置条件确认完了，参数也配好了，现在真正按下「执行」。这一课讲三件事：**跑之前必须先备份**（CTS 失败率高，没备份就得从头做）、**工具内部在三个阶段做什么**（知道这个才能判断失败在哪一步）、**跑完怎么验**（光看「完成」两个字不算数）。CTS 是后端流程里最容易一次跑不对的一步，所以「能重跑」和「知道错在哪」比「一次做对」更实际。
:::

### 一、CTS 正式运行闭环

:::fig stage3-l20-1.png | 图 1：从 Pre-CTS Checkpoint 到 Post-CTS 验收的完整执行闭环。
:::

CTS 的任务是把 Ideal Clock 变成实际的时钟网络。它会在时钟源和时钟 Sink 之间插入 Clock Buffer / Inverter，构建分支，并对时钟网络进行详细布线。

| 步骤 | 操作 | 要得到的证据 |
|---|---|---|
| 1. 恢复数据库 | 恢复第十九课配置完成的 Placement 候选数据库 | Top、Run ID、数据库状态正确 |
| 2. 前置检查 | 运行 CTS prerequisite / CTS config 检查 | 没有未解决的 Blocking Error |
| 3. 运行 CTS | 选择 ccopt_design 或 ccopt_design -cts | Log 正常完成，时钟树被建立 |
| 4. 详细布线 | CCOpt / CCOpt-CTS 自动调用 NanoRoute 对 Clock Net 详细布线 | 时钟网络布线结果 |
| 5. Propagated Clock | 工具切换到传播时钟并更新 Root Source Latency | 真实时钟延迟进入时序分析 |
| 6. 报告验收 | Timing、Tree、Skew Group、DRV 和 CTD 检查 | 可复核的 Post-CTS 证据 |

**先备份再执行** CTS 会改变数据库、插入 Buffer / Inverter、更新时钟网络并产生布线结果。任何正式运行前都应保存 Pre-CTS Checkpoint，确保失败后可以回到同一基线。

### 二、选择正确的 CTS 执行模式

:::fig stage3-l20-2.png | 图 2：独立 CCOpt-CTS 与完整 CCOpt 的工作范围对比。
:::

| 比较项目 | ccopt_design -cts | ccopt_design |
|---|---|---|
| 主要用途 | 独立 CTS / Global Skew Balancing | 完整 Clock Concurrent Optimization |
| 建立时钟树 | 是 | 是 |
| 时钟详细布线 | 是 | 是 |
| 时钟传播模式切换 | 自动 | 自动 |
| 数据路径并发优化 | 不包含完整 CCOpt 数据路径优化 | 包含 |
| 后续 Setup 优化 | 通常需要 optDesign -postCTS | 通常不需要额外完整 Post-CTS Setup 优化 |
| Hold / DRV | 仍需检查并按结果处理 | 仍需检查并按结果处理 |

#### 2.1 方式 A：独立 CTS

```tcl
# 执行 CTS 和 Global Skew Balancing
ccopt_design -cts
# 独立 CTS 后，通常还需要进行数据路径 Setup 优化
optDesign -postCTS -outDir reports/postCTS_opt
```

该模式先建立并平衡时钟树，不执行完整的 Clock Concurrent Optimization。后续需要单独处理数据路径优化。

#### 2.2 方式 B：完整 CCOpt

```tcl
# CTS + Clock Concurrent Optimization
ccopt_design
```

完整 CCOpt 同时优化 Clock Tree 和 Datapath。对于完整 CCOpt 流程，通常不需要再单独运行一次完整的 Post-CTS Setup 优化。

**不要混跑** 两种方式应根据项目 Flow 选择其一。不要在同一份已经完成 CTS 的数据库上，再把另一种命令当成第二次完整 CTS 运行。

Cadence Innovus User Guide 19.11 明确区分：ccopt_design -cts 是独立 CTS；不带 -cts 的 ccopt_design 执行 Clock Concurrent Optimization，并结合 Post-CTS 数据路径优化。

:::term Clustering | 聚类
CCOpt 的第一个阶段：把物理位置相近、可以共用 buffer 的 sink **分组**。目的是减少 buffer 总数、缩短连线，同时保证各组负载均衡。
:::

:::term Virtual Balancing | 虚拟平衡
第二个阶段：在**逻辑层面**规划树的结构（分几级、每级插几个 buffer、目标延迟多少），此时还没有落到具体的物理位置。
:::

:::term Physical Implementation | 物理实现
第三个阶段：把逻辑规划落实成真实的版图——放置 buffer、连金属线、打 Via。这一步才真正占用版图资源。
:::

### 三、理解 CTS 内部三个阶段

:::fig stage3-l20-3.png | 图 3：Clustering、Virtual Balancing 和 Physical Implementation 的概念流程。
:::

#### 3.1 Clustering（Sink 聚类）

工具根据 Clock Sink 的物理位置，将相邻 Sink 组织成 Cluster，并插入 Buffer，使时钟网络满足最大 Transition、Capacitance 和长度等 DRV 限制。完成 Clustering 后，最大 Insertion Delay 已经可以初步估算。

#### 3.2 Virtual Delay Balancing（虚拟延迟平衡）

工具在时序图上分析不同 Skew Group 的约束关系，先通过虚拟延迟评估在哪些节点增加延迟，才能满足 Skew / Insertion Delay 目标。这个阶段是算法内部分析，不需要用户手工逐级插入 Delay Cell。

#### 3.3 Physical Implementation（物理实现）

工具把虚拟延迟转换成真实的 Buffer / Inverter 和物理网络，再进行 Refinement，以弥补虚拟延迟与真实物理单元可实现延迟之间的差异。

**理解即可，不要手工模拟** 这三个阶段是 CCOpt 内部算法流程。正常项目中由工具自动执行；工程师主要负责检查结果和排查约束冲突。

### 四、运行前：加载 Post-CTS 约束并确认时序模式

CTS 需要使用目标 Post-CTS 的约束，但在调用 CCOpt 之前，时钟仍应处于 Ideal Clock 分析模式。

#### 4.1 为什么需要 Post-CTS SDC？

Pre-CTS 与 Post-CTS 的时序预算不同。CTS 完成后，真实 Clock Skew 已经进入时序分析，因此时钟不确定性通常需要按项目规则调整为只建模 Jitter 等尚未由真实时钟树体现的因素。

#### 4.2 Post-CTS SDC 加载示例

```tcl
# 示例：加载用于 Post-CTS 的功能 / 扫描约束
# SDC 文件中不要提前把 Clock 切换成 propagated
update_constraint_mode -name func \
    -sdc_files func_postcts_no_prop_clock.sdc
update_constraint_mode -name scan \
    -sdc_files scan_postcts_no_prop_clock.sdc
# 激活 Setup / Hold Analysis Views
set_analysis_view \
    -setup {func_max_setup scan_max_setup} \
    -hold  {func_min_hold scan_min_hold}
```

上面的 mode 和 view 名称只是示例，必须替换成项目真实 MMMC 名称。

#### 4.3 Post-CTS 时序分析配置

- 确认所有必要 Setup / Hold Analysis View 已激活。
- 确认 CPPR 已按项目要求启用。
- 确认 OCV / AOCV Timing Derate 已加载。
- 确认 Post-CTS Clock Uncertainty 已按项目规则更新。
- 确认 RC Scaling Factor 和 Clock Net RC 估算设置正确。
- 确认时钟在调用 CCOpt 前仍处于 Ideal Clock 模式。

**非常重要** CCOpt / CCOpt-CTS 会自动把时钟切换到 Propagated Clock，并更新 Clock Root Source Latency。不要在 ccopt_design 之后再盲目执行 update_io_latency；Cadence 文档明确指出这样做不会得到有效结果。

### 五、运行前最后检查：数据库备份与 Prerequisite

#### 5.1 保存 Pre-CTS Checkpoint

```tcl
# 先创建项目认可的备份目录
# 保存当前已完成 Placement 和 CCOpt 配置的数据库
saveDesign checkpoints/preCTS_before_ccopt.enc
```

保存后确认数据库文件及配套文件完整，记录 Run ID、Top Name、SDC / MMMC 版本和配置脚本版本。

#### 5.2 运行 CTS 前置检查

```tcl
# 检查 Setup / Library / Design 前置条件
# 该命令只检查，不执行 CTS
ccopt_design -check_prerequisites
```

该命令会执行与 CCOpt 正式启动前相同类别的设置、库和设计检查，但不会运行 CTS。

#### 5.3 可选：检查 CTS 设计定义

```tcl
# 部分 Legacy Flow 支持该 CTS 专项检查
# 具体选项以 Innovus 20.10 本机 man check_design 为准
check_design -type cts -out_file reports/cts_design_check.rpt
```

| 检查类别 | 典型问题 |
|---|---|
| Design Configuration | 数据库未加载、关键实例锁定、最大 Source-to-Sink Net Length 设置异常 |
| Clock Tree Configuration | 时钟树定义不完整、Transition Target 过低 |
| Driver Library | 候选 Buffer 太弱或在某些 View 中不可用 |
| Timing Configuration | Post-CTS View、CPPR、OCV 或 Uncertainty 设置不正确 |
| Routing Configuration | NDR / Route Type / Layer / Shield 资源冲突 |

**遇到 Error 不要硬跑** 先处理前置检查输出的第一条根因，再重新运行 prerequisite 检查。不要通过忽略错误或降低检查标准来强行启动 CTS。

### 六、正式运行 CTS：Innovus 20.10 Tcl 操作

确认 Pre-CTS Checkpoint 和前置检查通过后，按照项目选择的模式运行。

#### 6.1 独立 CTS 模式

```tcl
# 只选择项目 Flow 明确要求独立 CTS 时执行
ccopt_design -cts
```

#### 6.2 完整 CCOpt 模式

```tcl
# 只选择项目 Flow 明确要求完整 CCOpt 时执行
ccopt_design
```

#### 6.3 运行过程中观察什么？

- Clock Tree Clustering 是否完成。
- 是否出现 Buffer / Inverter Driver 选择问题。
- 是否出现 Transition / Capacitance / Fanout 违规。
- 是否出现 Route Type / NDR / Shielding 相关错误。
- Skew Balancing 是否完成。
- 完整 CCOpt 模式下，Useful Skew / Datapath Optimization 是否正常结束。
- 命令是否以正常完成状态结束，而不是仅仅没有立即报错。

保留 Innovus Log。对于完整 CCOpt，Log 中可能有多个阶段的 Slack Summary 和 Worst Chain 报告。若有多个 Worst Chain，Cadence 建议重点检查最后一次 Skew Adjustment 后、重新 Clustering 前的报告，以判断 Useful Skew 是否受到约束限制。

**不要在运行中随意中断** CTS 运行过程中会修改数据库并产生布线数据。如果中断或失败，先保存日志和错误信息，再恢复 Pre-CTS Checkpoint 重新执行，不要把状态不明的半成品当成正式 CTS 数据库。

### 七、CTS 完成后：Clock Tree 报告

:::fig stage3-l20-4.png | 图 4：Clock Tree 报告字段示意图。图中数字均为虚构教学数据，不是 Innovus 实际运行结果。
:::

#### 7.1 生成 Clock Tree 报告

```tcl
# 查看 Clock Tree 数量、Sink、Buffer、Area 等信息
report_ccopt_clock_trees \
    -file reports/postCTS/clock_trees.rpt
```

#### 7.2 生成 Skew Group 报告

```tcl
# 查看每个 Skew Group 的 Insertion Delay / Skew
report_ccopt_skew_groups \
    -file reports/postCTS/skew_groups.rpt
```

#### 7.3 重点检查哪些字段？

| 检查项 | 说明 | 异常时关注 |
|---|---|---|
| Clock Tree Count | 实际建立了多少棵 Clock Tree | 是否缺少主时钟或 Generated Clock |
| Sink Count | 被纳入时钟树的 Sink 数量 | 是否有漏掉的 FF / Macro Clock Pin |
| Buffer / Inverter Count | 实际插入的时钟单元数量 | 是否异常偏多、偏少或驱动能力不足 |
| Tree Level | 时钟树层级 | 是否出现不合理的深层分支 |
| Clock Tree Area | 时钟单元面积 | 是否超过面积预算 |
| Insertion Delay | Clock Root 到 Sink 的传播延迟 | 最大值是否过大 |

**报告口径** report_ccopt_* 报告用于观察 CCOpt 时钟树 / Skew Group 结果；timeDesign 报告用于共同 Timing Engine 下的时序判断。二者的模型和用途不同，不要把某一份报告单独当作最终 Signoff。

### 八、Skew Group：如何判断时钟是否平衡

:::fig stage3-l20-5.png | 图 5：同一 Skew Group 中不同 Sink 的时钟到达时间示例。所有数值均为虚构教学数据。
:::

Skew Group 是需要一起平衡的时钟源 / Sink 集合。不同 Skew Group 之间不一定需要相互平衡。

#### 8.1 本图的计算示例

假设同一个 Skew Group 中四个 Sink 的到达时间为：

| Sink | Clock Arrival |
|---|---|
| FF_A | 0.72 ns |
| FF_B | 0.75 ns |
| FF_C | 0.79 ns |
| FF_D | 0.83 ns |

按本课示例定义：

Skew = Max Arrival − Min Arrival = 0.83 − 0.72 = 0.11 ns

#### 8.2 真实报告中要注意

- 确认 Skew Group 名称和所属 Clock / Mode。
- 确认最大、最小 Insertion Delay。
- 确认报告使用的 Delay Corner。
- 确认报告的 Skew 正负号定义和统计口径。
- 检查是否有 Ignore Pin / Stop Pin 导致 Sink 数量与预期不同。
- 即使 Setup Slack 已经关闭，也要检查最大 Insertion Delay 和 Clock Tree Area。

**不要只追求零 Skew** 真实设计要看项目的 Skew / Insertion Delay 预算，并结合 Setup、Hold、Clock Gate 和 OCV 分析。Skew 越小不一定代表整体时序、面积和功耗一定越好。

### 九、Post-CTS Timing：真实时钟下重新分析

:::fig stage3-l20-6.png | 图 6：Pre-CTS Ideal Clock 与 Post-CTS Propagated Clock 的概念对比。
:::

#### 9.1 运行 Post-CTS Setup Timing

```tcl
# 在所有必要 Setup Views 下进行 Post-CTS 时序分析
timeDesign -postCTS -expandedViews \
    -outDir reports/postCTS_timing
```

#### 9.2 运行 Post-CTS Hold Timing

```tcl
# 在必要 Hold Views 下检查 Hold
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold
```

#### 9.3 如何比较 Pre-CTS 和 Post-CTS？

| 项目 | Pre-CTS | Post-CTS |
|---|---|---|
| Clock Model | Ideal Clock | Propagated Clock |
| Clock Arrival | 理想假设 / 指定 Latency | 真实 Clock Buffer + Wire Delay |
| Clock Skew | 未体现真实时钟树 Skew | 体现实际时钟到达差异 |
| Setup / Hold | 阶段性预估 | 基于实际时钟网络重新评估 |

CTS 后时序结果可能与 Pre-CTS 有差异。若负 Slack 突然明显变差，优先检查：

- 违例端点是否为 Clock Gating Cell。
- 实际 Skew 是否在项目规格范围内。
- 时钟是否已经正确切换为 Propagated Clock。
- Post-CTS Clock Uncertainty 是否只保留项目要求的 Jitter 等成分。
- 是否启用了正确的 CPPR / OCV / AOCV。
- 是否有错误的 Source Latency 或跨时钟约束。

#### 9.4 Post-CTS 优化命令

```tcl
# 如果选择的是独立 ccopt_design -cts 模式
# 可根据 Setup 违例执行 Post-CTS 优化
optDesign -postCTS -outDir reports/postCTS_setup_opt
# 如果有需要修复的 Hold 违例
optDesign -postCTS -hold \
    -outDir reports/postCTS_hold_opt
```

如果选择完整 ccopt_design，通常不需要再运行一次完整的 Post-CTS Setup 优化；但仍要检查 Hold / DRV，并按项目 Flow 决定是否执行 Hold 修复。

**Hold 修复提醒** 如果 Hold 违例很多，通常可以在详细信号布线前修复；如果数量很少，项目也可能选择在布线后处理。具体按项目签核策略决定。

### 十、Clock Tree Debugger：图形化检查时钟树

:::fig stage3-l20-7.png | 图 7：Clock Tree Debugger 与 Layout View 交叉定位概念图。不是实际软件界面截图。
:::

#### 10.1 打开 Clock Tree Debugger

```tcl
# CTS 完成并建立 Clock Tree 后打开 CTD
gui_ctd_open
```

也可以从主窗口菜单进入：Clock → CCOpt Clock Tree Debugger。

#### 10.2 CTD 中主要看什么？

| 界面区域 | 作用 |
|---|---|
| Clock Tree Viewer | 以树状结构显示时钟树，纵轴表示 Insertion Delay |
| Control Panel | 控制单元 / 网络可见性及颜色映射 |
| Key Panel | 显示图形符号和颜色含义 |
| World Viewer | 在放大查看局部时保持全局位置感 |
| Path Browser | 查看 Skew Group 路径摘要 |
| Layout Cross-Probing | 在 CTD 选择对象时，Layout View 同步高亮 |

#### 10.3 实际操作步骤

- 确认当前数据库已经成功完成 CTS。
- 在 Clock 菜单中打开 CCOpt Clock Tree Debugger。
- 在 Tree Viewer 中展开一个 Clock Tree。
- 查看 Root、Buffer、Clock Gate 和 Sink 的层级。
- 选择一条最大 Insertion Delay 路径。
- 观察路径上的 Buffer / Net 延迟分布。
- 选择一个 Buffer 或 Sink，查看 Layout Window 中对应的物理位置。
- 结合 Skew Group Report，定位最大 / 最小 Arrival 的 Sink。

Cadence User Guide 19.11 说明 CTD 使用树状视图展示 Clock Tree，纵轴表示 Insertion Delay，并支持与 Layout View 交叉定位。

**真实界面说明** 你提供的真实 Innovus 截图没有 CTS 结果，因此本课不会伪造 CTD 的真实运行界面。当前图只是帮助理解 CTD 的布局和操作关系。

### 十一、CTS 结果异常：从第一条错误开始排查

:::fig stage3-l20-8.png | 图 8：CTS 结果异常的逐级排查流程。
:::

| 异常现象 | 常见原因 | 处理方向 |
|---|---|---|
| CTS 命令未正常结束 | 前置检查失败、数据库状态异常、配置错误 | 先看 Log 第一条 Error，恢复 Pre-CTS Checkpoint |
| Clock Tree 数量不对 | SDC / Generated Clock / Clock Tree Spec 不完整 | 核对主时钟、派生时钟、活动 Mode |
| Sink 数量异常 | Sink Type、时钟追踪路径或 Clock Gate 配置错误 | 核对 FF / Macro Clock Pin / Stop / Ignore / Exclude |
| Buffer 全部被过滤 | Liberty / LEF 不匹配、驱动太弱、Power Context 不对 | 检查 Cell Filtering Reasons 和活动 Library Views |
| Transition / Cap 违规 | Buffer 驱动不足、目标太紧、负载或线长太大 | 检查 Driver、NDR、Fanout、拥塞和目标 |
| Insertion Delay 过大 | Buffer 层级过深、长线、宏间通道受限 | 用 CTD 找最大路径，结合 Floorplan 定位 |
| Skew 超出预算 | Skew Group 不合理、Route / Cell 配置不匹配 | 检查 Skew Group Source / Sink 和目标 |
| Post-CTS WNS 突然变差 | 真实 Skew、Clock Gate、Uncertainty 或 CPPR 设置问题 | 按 Path Group / Endpoint / Clock Path 逐项检查 |

**重跑原则** 修复配置后，恢复同一份 Pre-CTS Checkpoint，从同一输入状态重新运行。不要把已经失败或半完成的 CTS 数据库当成下一轮的可靠起点。

### 十二、完整 Tcl：CTS 正式执行与报告模板

下面模板把本课的执行流程串起来。请根据项目选择独立 CTS 或完整 CCOpt，二选一。所有目录应事先建立，命令选项需在 Innovus 20.10 本机帮助中确认。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - CTS Run and Initial Reports
# 教学模板：请替换 Run ID / View / Directory / Project Config
# =========================================================
set run_id "cts_run_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
file mkdir "$rpt_dir/postCTS"
file mkdir "$rpt_dir/clock"
# 1. Save a clean Pre-CTS checkpoint
saveDesign "$chk_dir/preCTS_before_ccopt.enc"
# 2. Confirm active analysis views / modes
getAnalysisMode
# 3. Run prerequisite check only
ccopt_design -check_prerequisites
# 4. Select ONE execution mode only.
# Option A: standalone CTS, followed by separate postCTS optimization
# ccopt_design -cts
# Option B: full Clock Concurrent Optimization
ccopt_design
# 5. Generate clock tree / skew group reports
report_ccopt_clock_trees \
    -file "$rpt_dir/clock/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/clock/skew_groups.rpt"
# 6. Run propagated-clock Post-CTS timing analysis
timeDesign -postCTS -expandedViews \
    -outDir "$rpt_dir/postCTS"
# 7. Run Post-CTS Hold analysis
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/postCTS_hold"
# 8. Optional: open Clock Tree Debugger in GUI
# gui_ctd_open
# 9. Save Post-CTS database
saveDesign "$chk_dir/postCTS_after_ccopt.enc"
puts "CTS RUN FINISHED: $run_id"
```

**如果选择独立 CTS** 将脚本中的 ccopt_design 改为 ccopt_design -cts。之后根据报告和项目 Flow 运行 optDesign -postCTS，再检查 Setup / Hold。不要同时执行两个 CTS 模式。

不要执行 update_io_latency CCOpt / CCOpt-CTS 会自动更新 Source Latency。运行后再额外执行 update_io_latency 可能产生无效时序结果。

:::lab 上机练一遍
1. 恢复第十九课的 Placement / CCOpt 配置数据库，确认 Top Name、Run ID 和 Innovus 版本。
2. 保存 checkpoints/preCTS_before_ccopt.enc。
3. 确认 Post-CTS SDC 已加载，但时钟仍处于 Ideal Clock 模式。
4. 确认 Setup / Hold Views、CPPR、OCV / AOCV 和 Post-CTS Uncertainty 正确。
5. 运行 ccopt_design -check_prerequisites，保存检查 Log。
6. 根据项目 Flow 选择 ccopt_design -cts 或 ccopt_design，只执行一种。
7. 检查 CTS Log 是否正常结束，记录 Buffer / Inverter 插入和主要 Warning。
8. 生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
9. 运行 timeDesign -postCTS -expandedViews。
10. 运行 timeDesign -postCTS -hold。
11. 打开 CCOpt Clock Tree Debugger，检查一条最大 Insertion Delay 路径。
12. 对比 Pre-CTS / Post-CTS WNS、TNS、Hold、Skew、Insertion Delay 和 Clock Tree Area。
13. 保存 Post-CTS 数据库、报告、Log 和关键路径截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | ccopt_design -cts 与 ccopt_design 有什么区别？ | 前者独立 CTS / Global Skew Balancing；后者完整 CCOpt，包含 Clock Concurrent Optimization |
| 2 | 为什么 CTS 前要保存 Checkpoint？ | CTS 会修改数据库、插入单元并布线；失败后要恢复一致的 Pre-CTS 基线 |
| 3 | ccopt_design -check_prerequisites 会执行 CTS 吗？ | 不会；只执行 Setup / Library / Design 前置检查 |
| 4 | 为什么 CCOpt 前要加载 Post-CTS SDC，但保持 Ideal Clock？ | 让工具使用目标 Post-CTS 约束定义时钟树，同时由 CCOpt 自动切换 Propagated Clock |
| 5 | Clustering 的主要作用是什么？ | 把相近 Sink 分组并插入 Buffer，先满足 Transition / Cap / Length 等 DRV |
| 6 | Virtual Delay Balancing 是什么？ | 在时序图上分析如何增加虚拟延迟以满足 Skew / Insertion Delay 约束 |
| 7 | CTS 后为什么要运行 timeDesign -postCTS？ | 基于真实传播时钟分析 Setup / Hold 和时序变化 |
| 8 | 为什么不能只看 WNS？ | 还要看 TNS、Hold、Skew、Insertion Delay、DRV、Tree Area 和 Coverage |
| 9 | Clock Tree Debugger 的主要作用是什么？ | 以树状结构查看时钟路径、Insertion Delay，并与 Layout 交叉定位 |
| 10 | CTS 失败后应该从哪里重新运行？ | 恢复同一份 Pre-CTS Checkpoint，修复根因后重跑 |

:::pitfall 直接在当前数据库上跑 CTS，没有备份
**现象**：前置检查都过了，直接 `ccopt_design`。跑完发现 skew 很差，想回到之前的状态重新配参数——发现回不去了。

**事实**：CTS 会**大量修改数据库**：插入成千上万个 buffer、改变连接、占用版图资源。这些修改是很难逆向的。

**后果**：没备份就只能从 placement 的 checkpoint 重新开始，前面 place 之后的优化（如果有）全白做。

**正确做法**：
```tcl
# 跑 CTS 之前先存一版，这是硬性要求
saveDesign data/pre_cts_backup.enc
```
而且**每次试不同参数都应该从同一个 pre-CTS checkpoint 开始**，不能在上一次失败的结果上继续调。
:::

:::pitfall 用 `ccopt_design -cts` 后以为 CTS 就完成了
**现象**：跑了 `ccopt_design -cts`，看到「完成」，就去报时序了。

**事实**：两个命令做的事不同：

| 命令 | 做什么 | 后续 |
|---|---|---|
| `ccopt_design -cts` | 只建时钟树 | 需要另外跑 `optDesign -postCTS` 优化 |
| `ccopt_design`（无参数） | 建树 + 内建优化 | 相对完整，但也要检查 |

**后果**：用 `-cts` 只建树没优化，报告里 DRV 和时序都很差，误以为 CTS 失败了，其实是少了优化步骤。

**判断方法**：看 flow 里是怎么调的，以及跑完的报告里有没有做 setup/hold 优化记录。
:::

:::pitfall 只看「CTS 完成」不看 buffer 数量和树深度
**现象**：命令跑完没报错，直接往下走。

**事实**：「跑完了」和「跑得好」是两件事。要检查一组关键指标：

| 指标 | 异常表现 | 说明什么 |
|---|---|---|
| **Clock buffer 数量** | 异常多（几万个） | 约束太严或聚类没做好 |
| **Tree level** | 特别深（20+ 级） | 负载分布不好，或目标设得太苛刻 |
| **Clock area** | 占芯片面积比例过高 | 同上 |
| **Insertion delay** | 比预期长很多 | 树太长，或走了低层金属 |
| **Skew** | 收不到目标 | 平衡失败，要看是哪个 group |

**后果**：不检查就往下走，这些问题会在 OptCTS 和 route 阶段放大，届时更难修。

**做法**：跑完立刻看这五个数，和上一版或经验值对比。
:::

:::pitfall CTS 失败后在上一次的坏结果上继续调参数
**现象**：第一版 skew 很差，改了个参数又跑一遍，还是差；再改再跑。

**事实**：第二次跑是在**已经被改过的数据库**上进行的，起点已经不干净。而且第二次的聚类结果可能和第一次完全不同，你无法判断是参数起作用还是随机差异。

**后果**：调了十几次都找不到规律，最后不知道哪个参数真正有效。

**正确做法**：**每次都从同一个 pre-CTS checkpoint 重新开始**，只改一个变量，这样才能定位到真正起作用的参数。
:::

:::quiz
`ccopt_design -cts` 和 `ccopt_design`（无参数）的区别是什么？| `-cts` 只建时钟树，不做后续优化，需要另外跑 optDesign -postCTS；无参数的完整流程会建树并做内建优化。用 -cts 后如果不做优化，报告里 DRV 和时序会很差。
CTS 内部三个阶段分别做什么？| Clustering：把物理位置相近的 sink 分组，减少 buffer 数量和连线；Virtual Balancing：在逻辑层面规划树结构（分几级、插几个 buffer、目标延迟）；Physical Implementation：落实成真实版图（放 buffer、连线、打 Via）。
为什么跑 CTS 之前必须备份数据库？| 因为 CTS 会大量修改数据库（插成千上万个 buffer、改连接、占资源），这些修改很难逆向。没备份就只能从 placement checkpoint 重来，前面的优化全白做。
CTS 跑完要检查哪几个关键指标？异常分别说明什么？| Clock buffer 数量（异常多说明约束太严或聚类差）、Tree level（过深说明负载分布不好）、Clock area 占比（过高同上）、Insertion delay（过长说明树太长或走了低层）、Skew（收不到目标说明平衡失败）。
CTS 失败后为什么不能在上一次结果上继续调参数？| 因为起点已经不干净（数据库被改过），而且聚类结果可能完全不同，无法判断是参数起作用还是随机差异。必须每次从同一个 pre-CTS checkpoint 重跑，只改一个变量。
为什么说「跑完了」不等于「跑得好」？| 命令不报错只说明流程走通了。真正的质量要看 buffer 数量、树深度、clock area、insertion delay、skew 五个指标。这些不检查，问题会在后面阶段放大。
Clustering 阶段为什么要按物理位置分组？| 物理位置相近的 sink 可以共用同一级 buffer，减少 buffer 总数、缩短连线长度、降低功耗。如果不管位置随机分组，buffer 会插得又多又散。
:::

:::check
- 能说清 `-cts` 与完整流程的区别，知道各自后续要做什么
- 能说出 CTS 内部三个阶段各自的职责
- 知道跑 CTS 前必须备份，且每次重跑都从同一 checkpoint 开始
- 能列出跑完必须检查的五个指标，并说出异常说明什么
- 理解为什么失败后不能在上一次的坏结果上继续调
- 会看 Skew Group 报告判断是哪个组没平衡好
- 能用 Clock Tree Debugger 做树状检查
:::

### 十四、本课总结与下一课

- 理解 ccopt_design -cts 与完整 ccopt_design 的差异。
- 能够保存 Pre-CTS Checkpoint 并运行 prerequisite 检查。
- 理解 Clustering、Virtual Balancing 和 Physical Implementation。
- 能够在正确的 Post-CTS 约束与活动 View 下运行 CTS。
- 能够生成 Clock Tree 和 Skew Group 报告。
- 能够检查 Sink 数量、Buffer 数量、Tree Level、Area、Insertion Delay 和 Skew。
- 能够运行 timeDesign -postCTS 和 Post-CTS Hold 分析。
- 能够使用 Clock Tree Debugger 查看时钟树和定位最大延迟路径。
- 能够从 Log 第一条错误开始排查，并从同一 Pre-CTS Checkpoint 安全重跑。

下一课：CTS 第 5 / 14 课时 第二十一讲：Post-CTS Optimization 与 Hold 修复实战。重点学习 Setup / Hold 变化、Clock Skew 对时序的影响、Hold Buffer 插入、Delay Cell 选择、optDesign -postCTS -hold、DRV 修复，以及修复后如何保护 Setup Timing。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Configuring CCOpt-CTS or CCOpt、Running CCOpt-CTS or CCOpt、Reporting after CCOpt-CTS or CCOpt、PostCTS Optimization。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Clock Tree Synthesis：Flow and Quick Start、Configuration Check、Method、Graph-Based CTS、Clock Tree Debugger、Worst Chain。

3. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：Running Clock Tree Synthesis、Post-CTS Timing Reporting、CCOpt Clock Tree Debugger。

4. pdVerse，Innovus CTS and Post-CTS Qualification（2026-10-05）：CTS 前置检查、Clock Tree / Skew Group 报告、Post-CTS Timing / Hold 检查流程。用于补充实操检查表，具体命令仍以本机帮助为准。

版本说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，主要参考公开的 Innovus 19.11 / 22.10 文档。20.10 补丁、项目脚本和工艺库可能存在差异，执行前请使用本机 help / man 核对。

所有 WNS / TNS、Buffer 数量、Skew、Insertion Delay、Clock Tree Area 和报告数值均为教学说明或虚构示例，不代表用户实际设计。正式通过标准必须使用项目 CTS / Timing Signoff 预算。

### 附录 A：真实 Innovus 20.10 GUI 菜单定位

本图使用你提供的真实 Innovus 20.10 主界面截图，仅增加 Clock / Route / Timing 菜单标注。原始截图底部显示 Not in Memory，因此只能用于识别菜单位置，不能作为已载入设计或已完成 CTS 的证据。

:::fig stage3-l20-9.png | 图 A-1：真实 Innovus 20.10 主界面，Clock / Route / Timing 菜单位置标注。
:::

#### GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复第十九课配置完成的 Placement 候选数据库，确认底部不再显示 Not in Memory。
- 点击顶部 Clock 菜单，查看 CCOpt / Clock Tree Debugger 入口。
- 点击 Route 菜单，熟悉后续 Clock Routing / NanoRoute 入口。
- 点击 Timing 菜单，确认 Post-CTS Timing Report 和 MMMC Browser 入口。
- 本课先通过 Tcl 运行 CTS 和报告命令；只有 CTS 完成后，Clock Tree Debugger 才能显示真实时钟树。
:::interview 面试题 · 运行 CTS
?ccopt_design -cts 和 ccopt_design（无参数）的区别？| -cts 只建时钟树不做后续优化，需要另外跑 optDesign -postCTS；无参数的完整流程会建树并做内建优化。用 -cts 后不做优化，报告里 DRV 和时序会很差。| 追问：怎么判断该用哪个？答：看 flow 里怎么调用的，以及后续有没有单独跑 optimization。
CTS 内部三个阶段分别做什么？| Clustering：把物理位置相近的 sink 分组，减少 buffer 数量和连线；Virtual Balancing：逻辑层面规划树结构（分几级、插几个 buffer、目标延迟）；Physical Implementation：落实成真实版图。| 追问：为什么先聚类再平衡？答：聚类决定了树的拓扑骨架，先分组才能规划每组的延迟目标。
跑 CTS 之前为什么必须备份数据库？| CTS 会大量修改数据库（插成千上万个 buffer、改连接、占资源），很难逆向。没备份就只能从 placement checkpoint 重来，前面优化全白做。| 追问：失败后应该怎么重跑？答：从同一个 pre-CTS checkpoint 重来，只改一个变量，才能定位到真正起作用的参数。
CTS 跑完要检查哪几个关键指标？异常分别说明什么？| Clock buffer 数量（异常多说明约束太严或聚类差）、Tree level（过深说明负载分布不好）、Clock area 占比、Insertion delay（过长说明树太长或走了低层）、Skew（收不到目标说明平衡失败）。| 追问：哪个指标最能反映约束是否合理？答：buffer 数量和 tree level，约束过严会让这两个数暴涨。
为什么说「跑完了」不等于「跑好了」？| 命令不报错只说明流程走通。真正的质量要看 buffer 数、树深、clock area、insertion delay、skew 五个指标，这些不检查问题会在后面阶段放大。| 追问：如果指标都正常但时序还差，该查什么？答：查数据路径问题（place 阶段留下的）或约束问题，不是树的问题。
:::
