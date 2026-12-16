---
id: 03-51-innovus-lesson20
no: 54
stage: 3
title: 第 22 课时｜正式运行 CTS 与结果初步分析
en: Lesson 20: Running CTS and Initial Result Analysis
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: CTS 的任务是把 Ideal Clock 变成实际的时钟网络。它会在时钟源和时钟 Sink 之间插入 Clock Buffer / Inverter，构建分支，并对时钟网络进行详细布线。
---

## 第 22 课时｜正式运行 CTS 与结果初步分析 {#l22}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：首次 CTS。
- 交付：l22_cts.enc、Sink 覆盖、时钟树与最差路径。
- 跟做范围：确认使用完整 CCOpt 还是仅建树模式。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 67–107 行**　识别 -cts 模式，跟读传播时钟设置、选择时钟网、路由与固定动作。打开真实报告，对同一 View 读树、组、Sink 总数和最差路径；用前后日志核对是否发生源延迟变化。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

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
| 1. 恢复数据库 | 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)配置完成的 Placement 候选数据库 | Top、Run ID、数据库状态正确 |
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
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -cts
# 独立 CTS 后，通常还需要进行数据路径 Setup 优化
# 执行时钟树后优化，具体范围取决于当前模式。
optDesign -postCTS -outDir reports/postCTS_opt
```

该模式先建立并平衡时钟树，不执行完整的 Clock Concurrent Optimization。后续需要单独处理数据路径优化。

#### 2.2 方式 B：完整 CCOpt

```tcl
# CTS + Clock Concurrent Optimization
# 执行选定模式的 CCOpt 时钟实现流程。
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
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode -name func \
    -sdc_files func_postcts_no_prop_clock.sdc
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode -name scan \
    -sdc_files scan_postcts_no_prop_clock.sdc
# 激活 Setup / Hold Analysis Views
# 第 1 行　分别指定启用的 Setup 和 Hold 分析视图。
# 第 2 行　指定 Setup 分析或视图。
# 第 3 行　指定 Hold 分析或视图。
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
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/preCTS_before_ccopt.enc
```

保存后确认数据库文件及配套文件完整，记录 Run ID、Top Name、SDC / MMMC 版本和配置脚本版本。

#### 5.2 运行 CTS 前置检查

```tcl
# 检查 Setup / Library / Design 前置条件
# 该命令只检查，不执行 CTS
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -check_prerequisites
```

该命令会执行与 CCOpt 正式启动前相同类别的设置、库和设计检查，但不会运行 CTS。

#### 5.3 可选：检查 CTS 设计定义

```tcl
# 部分 Legacy Flow 支持该 CTS 专项检查
# 具体选项以 Innovus 20.10 本机 man check_design 为准
# 执行指定阶段的设计检查。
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
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -cts
```

#### 6.2 完整 CCOpt 模式

```tcl
# 只选择项目 Flow 明确要求完整 CCOpt 时执行
# 执行选定模式的 CCOpt 时钟实现流程。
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

#### 第一次读树报告，只追一条分支

在实训包 `cases/project-review-cases.csv` 中筛选 `missing_sinks`。先在时钟树报告找到 func_clk，按相同模式对比预期和实际 Sink 数。再打开 Skew Group 报告查缺失对象是否在别的组。最后在完整时钟路径或 Clock Tree Debugger 追到缺失分支的上游门控。看不到目标脚时先查覆盖，暂缓修改延迟。

| 本次检查 | 新手应留下的证据 |
|---|---|
| 树的身份 | 名称、源点、运行模式、配置版本 |
| 终点 | 预期、实际、差集清单，不能只给总数 |
| 时序 | 同一条路径的发射和捕获时间、边沿、裕量 |

第 28 课进一步定位异常终点和分布长尾，第 31 课独立排除故障，第 32 课完成无提示复现。

### 七、CTS 完成后：Clock Tree 报告

:::fig stage3-l20-4.png | 图 4：Clock Tree 报告字段示意图。图中数字均为虚构教学数据，不是 Innovus 实际运行结果。
:::

#### 7.1 生成 Clock Tree 报告

```tcl
# 查看 Clock Tree 数量、Sink、Buffer、Area 等信息
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/postCTS/clock_trees.rpt
```

#### 7.2 生成 Skew Group 报告

```tcl
# 查看每个 Skew Group 的 Insertion Delay / Skew
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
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
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir reports/postCTS_timing
```

#### 9.2 运行 Post-CTS Hold Timing

```tcl
# 在必要 Hold Views 下检查 Hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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

#### 跟做 · 从完整时钟路径里找到 CPPR

回到[第 17 课的 100 ps 公共时钟段](/lesson/03-46-innovus-lesson15/#concept)。这一次，先弄清报告里哪些时钟单元真的共用，再看工具已经修正了多少。请使用已建树、时钟传播和分析视图都已确认的快照。

**第一步，固定观察对象。** 从时序汇总选一条同一时钟下的 reg2reg 路径，记下 View、检查类型、起点、终点和时间单位。下面摘取 leon 报告命令的常用选项，每类先看少量完整路径。两份报告的最差路径可能不同，比较前要匹配端点和边沿。

```tcl
report_timing -path_type full_clock -net -check_type setup -max_paths 3 ;# 展开发射和捕获时钟，观察建立检查的晚数据与早捕获。
report_timing -path_type full_clock -net -check_type hold -max_paths 3 ;# 单独查看保持检查，核对早数据和晚捕获对应的实际边沿。
```

**第二步，把两条时钟路径逐行对齐。** 从源头开始比完整实例路径、引脚与边沿。若发射侧为 CLK → U0/Z → U1/Z → UL/Z → FF1/CK，捕获侧为 CLK → U0/Z → U1/Z → UC/Z → FF2/CK，最后共同经过的候选点是 U1/Z。即使 UL 和 UC 的 Cell Type 都是 CLKBUF，也不能把两个实例当成同一个。公共点最终以工具判定为准。

**第三步，看修正项出现在哪里。** 在完整报告的时钟路径、要求时间或汇总区找 CPPR、Clock Pessimism Removal 等字段。报告可能把修正并入其他项。以下为手算核对表，字段排列和正负号以本机报告为准。

| 记录项 | 第 17 课示例 | 在自己的报告里怎样核对 |
|---|---|---|
| 公共段 | 到 U1/Z 为止 | 核对共同节点和边沿，不把分叉后的线延迟一起算进去 |
| 早晚差 | 0.105 ns − 0.095 ns ＝ 0.010 ns | 先把 ns 换成 ps，确认是 10 ps |
| 修正前后 | −6 ps → +4 ps | 看修正是否已包含在 Required Time 或 Slack 中，最终值只取一次 |
| 实际处理 | 本例 Setup 转为非负 | 继续核对该路径 Hold、其他视图和项目所需裕量 |

**第四步，遇到 0 或没找到字段。** 先确认显示的是完整时钟路径，再检查时钟是否传播、是否确有可修正的公共段、两边是否存在有效的早晚差异、当前视图的 CPPR 设置及报告格式。字段没显示不能直接推断功能关闭。不要为了让数字更好看而切换签核条件。

**交付练习**　用一行记录写下“分析视图、Setup 或 Hold、发射与捕获端、最后共同节点、修正量、最终 Slack”。未找到证据的项填“待核实”，不要用本课算例代填。

#### 9.4 Post-CTS 优化命令

```tcl
# 如果选择的是独立 ccopt_design -cts 模式
# 可根据 Setup 违例执行 Post-CTS 优化
# 执行时钟树后优化，具体范围取决于当前模式。
optDesign -postCTS -outDir reports/postCTS_setup_opt
# 如果有需要修复的 Hold 违例
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　把结果归档到指定报告目录。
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
# 打开 Clock Tree Debugger 核对时钟树。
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
# 将本行指定的值保存到变量 run_id。
set run_id "cts_run_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/postCTS"
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/clock"
# 1. Save a clean Pre-CTS checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/preCTS_before_ccopt.enc"
# 2. Confirm active analysis views / modes
# 读回当前时序分析模式。
getAnalysisMode
# 3. Run prerequisite check only
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -check_prerequisites
# 4. Select ONE execution mode only.
# Option A: standalone CTS, followed by separate postCTS optimization
# ccopt_design -cts
# Option B: full Clock Concurrent Optimization
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# 5. Generate clock tree / skew group reports
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/clock/skew_groups.rpt"
# 6. Run propagated-clock Post-CTS timing analysis
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir "$rpt_dir/postCTS"
# 7. Run Post-CTS Hold analysis
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/postCTS_hold"
# 8. Optional: open Clock Tree Debugger in GUI
# gui_ctd_open
# 9. Save Post-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_after_ccopt.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CTS RUN FINISHED: $run_id"
```

**如果选择独立 CTS** 将脚本中的 ccopt_design 改为 ccopt_design -cts。之后根据报告和项目 Flow 运行 optDesign -postCTS，再检查 Setup / Hold。不要同时执行两个 CTS 模式。

不要执行 update_io_latency CCOpt / CCOpt-CTS 会自动更新 Source Latency。运行后再额外执行 update_io_latency 可能产生无效时序结果。

:::lab 上机练一遍
1. 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)的 Placement / CCOpt 配置数据库，确认 Top Name、Run ID 和 Innovus 版本。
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

:::pitfall 直接在当前数据库上跑 CTS，没有备份
**现象**：前置检查都过了，直接 `ccopt_design`。跑完发现 skew 很差，想回到之前的状态重新配参数——发现回不去了。

**事实**：CTS 会**大量修改数据库**：插入成千上万个 buffer、改变连接、占用版图资源。这些修改是很难逆向的。

**后果**：没备份就只能从 placement 的 checkpoint 重新开始，前面 place 之后的优化（如果有）全白做。

**正确做法**：
```tcl
# 跑 CTS 之前先存一版，这是硬性要求
# 保存数据库快照与恢复所需的配套数据。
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
发射侧 UL 和捕获侧 UC 都是 CLKBUF，它们构成公共时钟段吗？|同型号不足以判定共用。要核对完整实例、引脚、连线、边沿和工具判定的公共点。
Post-CTS 报告中没有显示 CPPR 数值，先查哪几项？|先看完整时钟路径、传播状态、公共段和早晚差，再核对活动视图设置及报告格式。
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

### 附录 A：真实 Innovus 20.10 GUI 菜单定位

本图使用你提供的真实 Innovus 20.10 主界面截图，仅增加 Clock / Route / Timing 菜单标注。原始截图底部显示 Not in Memory，因此只能用于识别菜单位置，不能作为已载入设计或已完成 CTS 的证据。

:::fig stage3-l20-9.png | 图 A-1：真实 Innovus 20.10 主界面，Clock / Route / Timing 菜单位置标注。
:::

#### GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)配置完成的 Placement 候选数据库，确认底部不再显示 Not in Memory。
- 点击顶部 Clock 菜单，查看 CCOpt / Clock Tree Debugger 入口。
- 点击 Route 菜单，熟悉后续 Clock Routing / NanoRoute 入口。
- 点击 Timing 菜单，确认 Post-CTS Timing Report 和 MMMC Browser 入口。
- 本课先通过 Tcl 运行 CTS 和报告命令；只有 CTS 完成后，Clock Tree Debugger 才能显示真实时钟树。
### 上机补充：把建树日志和输出报告对应起来

开始运行前记下活动 Clock、Analysis View、所用 CCOpt 模式与初始化检查摘要。启动后从自己版本的日志找最近完成的工作，把关键文字映射成可核对的对象。

| 日志中的工作 | 输出中要找什么 | 查到不一致时 |
|---|---|---|
| Clock 源、Sink 及分组追踪 | Clock Root、目标 Sink 数、Skew Group | 先核对 Generated Clock、库时钟 Pin 和所用 SDC |
| 缓冲、门控处理、建树 | 树里新增的实例、ICG 归属、可用 Master 与布线规则 | 看库约束和项目的 ICG clone 设置 |
| 加入时钟到达时间并执行报告 | 活动 View、Propagated Clock、Setup/Hold 与 DRV | 比较同模式的前后结果，检查报告是否引用当前快照 |

:::fig stage3-project-postcts-report-console.png | 《04 innovus项目》原始 Innovus 命令窗口。①查看 timeDesign 的选项。②区分 Post-CTS、Post-Route 和 Pre-CTS。③要报 Hold 时，核对相应的选项。
36,22
71,51
68,36
:::

**故障题**　题设功能时钟初始期望 256 个 Sink，首次报告只有 248 个。即使日志显示运行结束，仍要定位缺失 8 个的共同层次。先查输入时钟、生成时钟、例外和 Sink 类型，确认后生成新快照及报告。到 [第 28 课](/lesson/03-57-innovus-lesson26/#l28)继续定位一条已建成的路径。
