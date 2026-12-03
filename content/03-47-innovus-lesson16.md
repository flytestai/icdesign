---
id: 03-47-innovus-lesson16
no: 48
stage: 3
title: 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接
en: Lesson 16: Placement Closeout and CTS Handoff
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Placement 阶段结束，不是只要标准单元“看起来放满了”就可以进入 CTS。
---

## 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接 {#l18}

:::goal 完成 Placement 最终合法性检查，识别 Unplaced、Overlap、Off-grid 和 Pin Access 问题；通过 Early Global Route、Density Map 和 H / V Overflow 判断布局可布线性；按活动 Analysis View 检查 Pre-CTS Setup、WNS、TNS、DRV 和 Timing Coverage；能解释 Pre-CTS Ideal Clock 与 CTS 后 Propagated Clock 的区别；整理 Placement 数据库、优化后网表、DEF、约束、模式和检查报告；在新会话中恢复数据库，验证交接结果可复现；建立 CTS 前 Gate Review，明确已关闭问题、Waiver 和 NOT RUN 项。
:::
:::scene Placement 做完了，要交给 CTS。**但「做完了」和「可以交」是两回事。** 这一课是 placement 的收尾关卡：四道验收门、每门查什么、什么算过、什么可以 waiver、什么必须硬性解决。过不了这一关就进 CTS，问题会在时钟树阶段被放大十倍——因为 CTS 会插入大量 buffer，把原本就紧的地方彻底挤爆。
:::

### 一、Placement 阶段结束时，究竟要交付什么？

Placement 阶段结束，不是只要标准单元“看起来放满了”就可以进入 CTS。后续 CTS 会在当前标准单元和 Macro 的物理位置基础上建立时钟网络；如果 Placement 不合法、局部拥塞严重、时序约束不完整或数据库不能恢复，CTS 就会在错误的起点上继续工作。

:::fig stage3-l16-1.png | 图 1：Placement 收尾闭环：冻结候选版本、检查、保存、恢复并交接。
:::

本课把验收拆成四个问题：

| 问题 | 需要证明什么 | 主要证据 |
|---|---|---|
| 1. 合法吗？ | 标准单元处于合法 Row / Site，无未解释重叠、Off-grid 等问题 | 实例状态统计、checkPlace、checkDesign -place |
| 2. 可布吗？ | 密度和 Early Global Route 拥塞在项目预算内，热点有解释 | Density Map、H / V Overflow、Hotspot 报告 |
| 3. 时序结果可信吗？ | SDC / MMMC / 时钟覆盖正确，WNS / TNS / DRV 已按阶段目标评估 | timeDesign -preCTS、check_timing、Coverage、Constraint 报告 |
| 4. 能复现吗？ | 数据库、网表、DEF、约束和设置可追溯；新会话恢复成功 | ENC、Netlist、DEF、Manifest、Restore 验证 |

**注意** 这四项分别回答不同问题。checkPlace 通过不代表可布通；WNS 为正不代表约束覆盖完整；数据库保存成功也不代表它能在新会话中恢复。

:::term Ideal Clock | 理想时钟
place 阶段工具对时钟的假设：同一个时钟域的所有触发器**在同一时刻收到时钟沿**，没有任何延迟差异。这是一个简化模型，方便前期优化。
:::

:::term Propagated Clock | 传播时钟
CTS 之后时钟变成真实的：有时钟树、有延迟、有 skew，每个 sink 的到达时间都不同。这时序分析才是真实情况，hold 分析也才有意义。
:::

:::term Gate Review | 关卡评审
阶段结束前的正式审核：逐项确认条件达标、记录未关闭的问题、对可接受的问题做书面豁免（waiver）。目的是**不让问题无声地滚到下一阶段**。
:::

### 二、CTS 前四道验收 Gate

:::fig stage3-l16-2.png | 图 2：CTS 前四道验收 Gate。每一道都需要报告证据。
:::

#### 2.1 Gate 1：Placement Legality

确认标准单元和固定对象的位置合法。重点检查 Unplaced、Overlap、Off-grid、Row / Site、Fence / Region、Pin Access 等问题。

#### 2.2 Gate 2：Routability

确认 Density Map 和 Early Global Route 的 H / V Overflow、热点区域符合项目预算。平均密度较低也可能因为宏间通道、Pin Access 或 PG Track 资源不足而无法布线。

#### 2.3 Gate 3：Timing & DRV

按每个活动 Setup View 检查 WNS / TNS 和违反路径；同时检查 Max Transition、Max Capacitance、Max Fanout 等 DRV，并确认 Timing Coverage。

#### 2.4 Gate 4：Reproducible Handoff

保存完整数据库、优化后网表、DEF、约束视图、Placement / Optimization Mode、报告和 Open Item；在新的 Innovus 会话中恢复并复查。

**验收判定原则** 没有未解释的 Blocking 项；每个 Waiver 有范围、责任人、原因和批准；每个 NOT RUN 都明确写出它阻断了哪项结论。未运行不是 PASS。

### 三、Gate 1：Placement 最终合法性检查

#### 3.1 统计实例放置状态

先确认数据库中实例状态数量，特别是是否还存在 Unplaced 实例。

```tcl
# 统计 fixed / placed / unplaced 实例数量
foreach st {unplaced placed fixed} {
    set insts [dbGet -p top.insts.pStatus $st]
    if {$insts eq "0x0"} {
        puts "$st: 0"
    } else {
        puts "$st: [llength $insts]"
    }
}
```

如果存在 Unplaced，不能只看总数。需要按 Cell Type 或 Hierarchy 分组，判断是缺少 Row / Site、Fence 太小、Hard Blockage 覆盖、还是某个单元库物理尺寸不匹配。

#### 3.2 运行 checkPlace

```tcl
# 检查放置合法性并输出报告
checkPlace reports/final/checkplace.rpt
```

checkPlace 检查已放置和固定单元的相关违规，并在 Violation Browser 中标记位置、输出报告。它本身是检查命令，不会自动修复单元位置。

#### 3.3 运行 Placement 级别设计检查

```tcl
# 检查 Placement 相关数据库问题
checkDesign -place -noHtml \
    -outfile reports/final/checkdesign_place.rpt
```

将 checkPlace 与 checkDesign -place 一起阅读。若有违规，先定位类别和实例，再回到对应的 Floorplan / Placement 约束修复，之后重新运行整套受影响的检查。

#### 3.4 PG 连接复查

```tcl
# 示例：只检查项目实际使用的 VDD / VSS Special PG 网络
verifyConnectivity -type special \
    -net {VDD VSS} -allPGPinPort -error 1000 \
    -report reports/final/pg_connectivity.rpt
```

VDD / VSS 是示例网络名，必须替换成项目实际电源网络。若报告错误数达到 -error 上限，检查可能提前停止；达到上限不能当作完整通过，需要提高上限或缩小范围重新检查。

**检查范围说明** checkPlace 的几何 / Pin Access / Power Pin 检查、verifyConnectivity 的 PG 连通性检查、Power Grid 的 IR / EM Signoff 是三种不同结论，不能互相替代。

### 四、Gate 2：Density 与 Routing Congestion 最终检查

Placement 合法不等于后续一定可布线。CTS 和信号 Route 都需要金属轨道资源；局部热点可能导致时钟树或信号线无法通过。

#### 4.1 生成 Density Map

```tcl
# 生成 Placement Density Map / 报告
reportDensityMap > reports/final/density_map.txt
```

确认报告对应当前数据库和当前 run。检查热点是否集中在 Macro Channel、Core 边缘、IO 周围或高连接密度区域。

#### 4.2 运行 Early Global Route

```tcl
# 估算当前布局的布线资源需求
earlyGlobalRoute
# 输出水平 / 垂直 Overflow
reportCongestion -overflow \
    > reports/final/congestion_overflow.rpt
# 输出最差热点（示例取前 5 个）
reportCongestion -hotSpot -num_hotspot 5 \
    > reports/final/congestion_hotspot.rpt
```

Early Global Route 是拥塞估算，不是 Detailed Route，也不代表 DRC-clean。每次修改单元位置、Blockage 或拥塞参数后，都应重新运行估算。

#### 4.3 Overflow 如何判断？

| 指标 | 含义 | 验收时怎么用 |
|---|---|---|
| H Overflow | 水平方向估算布线需求超过可用容量 | 看整体数值及热点分布 |
| V Overflow | 垂直方向估算布线需求超过可用容量 | 结合层方向和拥塞区域判断 |
| Hotspot | 局部连续溢出区域 / 热点 | 确认是否位于宏间通道、Pin 区或关键路径附近 |
| Density Map | 标准单元局部占用情况 | 与 Congestion Map 对照，区分单元拥挤和 Track 瓶颈 |

**没有通用通过阈值** Cadence User Guide 提到 Overflow 通常希望低于 1%，但实际取决于设计和工艺。最终验收必须使用项目定义的预算，不能把 1% 当作所有 40nm 设计的硬性标准。

### 五、Gate 3：Pre-CTS Timing、DRV 与 Coverage 验收

#### 5.1 运行 Pre-CTS Timing

```tcl
# 运行 Pre-CTS 时序分析
timeDesign -preCTS \
    -outDir reports/final/timing \
    -prefix placement_final
```

重点检查每个活动 Setup Analysis View 和 Path Group 的 WNS、TNS、Violating Paths。不要只看全局汇总中的一个数字。

#### 5.2 检查约束覆盖

```tcl
# 检查时序约束问题
check_timing -verbose \
    > reports/final/check_timing.rpt
# 查看违反 / 未测试的分析覆盖情况
report_analysis_coverage -verbose {violated untested} \
    -sort reason > reports/final/analysis_coverage.rpt
```

如果工具报告没有负 Slack，但主时钟未定义、端点未约束、某些 View 未激活或存在大量 Untested 检查，那么“Timing Clean”可能没有意义。

#### 5.3 检查 DRV 与关键路径

```tcl
# 输出多条最差时序路径
report_timing -max_paths 10 \
    > reports/final/worst_paths.rpt
# 输出所有约束违规（包含 DRV 类报告项，按本机支持选项核对）
report_constraint -all_violators \
    > reports/final/all_violators.rpt
```

检查 Max Transition、Max Capacitance、Max Fanout 等项目级 DRV。对关键路径要区分 Cell Delay 与 Net Delay，确认优化后 WNS / TNS 收敛，而不是只把问题从一条路径转移到另一条路径。

#### 5.4 Pre-CTS 时钟假设

:::fig stage3-l16-3.png | 图 3：Pre-CTS Ideal Clock 与 Post-CTS Propagated Clock 的概念对比。
:::

Pre-CTS 时序分析通常使用 Ideal Clock（以及项目声明的 latency / uncertainty）。真实时钟树尚未建立，因此真实插入延迟和 Clock Skew 尚未完整体现。CTS 完成后需要重新运行 Setup / Hold 分析。

Pre-CTS 不等于 Timing Signoff 本课只验收 Placement 阶段的时序质量和约束覆盖。Pre-CTS Hold 报告只能作为初步观察，不能代替 CTS 后的真实 Hold 检查。

### 六、优化收敛：不能只看 WNS

Cadence 建议在 Pre-CTS 优化过程中跟踪每个活动 Path Group 的 WNS / TNS 收敛、实例物理移动、Routing Congestion 和 DRV 修复收敛。

| 观察项目 | 为什么要看 | 异常信号 |
|---|---|---|
| WNS / TNS | 判断最差路径和整体违例趋势 | 某个 Path Group 长期不收敛 |
| Violating Paths | 观察违例路径数量变化 | WNS 改善但违例路径数量明显增加 |
| Physical Update | 观察实例最大 / 平均移动量 | 关键路径单元被大幅拉开 |
| Congestion | 观察布局优化是否损害可布线性 | Timing 改善但 Overflow / Hotspot 恶化 |
| DRV Fixing | 观察 Transition / Cap / Fanout 修复 | 优化结束仍有大量未解释 DRV |
| Area / Power | 观察 Buffer / Upsize 带来的代价 | 面积或功耗超出项目预算 |

如果某次拥塞修复让 WNS 变差，应回到同一 Baseline 做对比，确认是否把关键路径单元拉开，或改变了时序视图、模式和优化策略。

:::fig stage3-l16-4.png | 图 4：Placement Final Review 报告字段示例。所有数值均为虚构教学数据，不能作为真实项目验收结果。
:::

### 七、Innovus 20.10 GUI：最终检查菜单定位

:::fig stage3-l16-5.png | 图 5：你提供的真实 Innovus 20.10 主界面，标注 Place / Clock / Timing / Verify 菜单及 All Colors 显示区域。原始会话显示 Not in Memory。
:::

#### 7.1 GUI 操作步骤

- 在新会话或当前会话中恢复第十五课完成的 Placement 数据库，确认底部不再显示 Not in Memory。
- 点击 Place 菜单，查看当前版本提供的 Placement / Optimization 功能。
- 点击 Timing 菜单，查找 Report Timing / Debug Timing 相关功能。
- 点击 Verify 菜单，查看可用的 Placement / Connectivity 检查入口。
- 点击 Clock 菜单，确认后续 CTS 相关入口所在位置；本课不启动 CTS。
- 在右侧 All Colors 中展开 Instance、Row、Blockage、Power、Net、Route 和 Layer，检查对象显示。
- 对照 Tcl 报告，放大查看违反 Marker、Density Hotspot 和关键路径位置。

原始截图没有载入设计，也没有展开任何菜单对话框。因此本课只标注真实菜单入口，不伪造 checkPlace、Timing Report 或 CTS 设置窗口。实际子菜单名称以 Innovus 20.10 本机界面为准。

### 八、完整 Tcl：Placement Final Review 验收脚本

下面的脚本按“记录状态 → 合法性 → PG → 密度 / 拥塞 → 时序 / DRV → 保存交付”的顺序执行。请先创建 reports / checkpoints 目录，并在项目副本中执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - Placement Final Review
# 教学模板：替换 Net 名、目录和项目特定参数
# =========================================================
set run_id "placement_cts_handoff_01"
set top_name [dbGet top.name]
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
# 0. Create unique run directories
if {[file exists $chk_dir]} {
    error "Checkpoint directory already exists: $chk_dir"
}
file mkdir $rpt_dir
file mkdir $chk_dir
file mkdir "$rpt_dir/timing"
puts "RUN_ID = $run_id"
puts "TOP    = $top_name"
puts "INSTS  = [dbGet top.numInsts]"
# 1. Record placement status counts
foreach st {unplaced placed fixed} {
    set insts [dbGet -p top.insts.pStatus $st]
    if {$insts eq "0x0"} {
        puts "$st: 0"
    } else {
        puts "$st: [llength $insts]"
    }
}
# 2. Record non-default modes / analysis setup
getPlaceMode -nonDefault
getOptMode -nonDefault
getAnalysisMode
# 3. Placement legality
checkPlace "$rpt_dir/checkplace.rpt"
checkDesign -place -noHtml \
    -outfile "$rpt_dir/checkdesign_place.rpt"
# 4. PG connectivity - replace with actual PG net names
verifyConnectivity -type special \
    -net {VDD VSS} -allPGPinPort -error 1000 \
    -report "$rpt_dir/pg_connectivity.rpt"
# 5. Density and congestion estimate
reportDensityMap > "$rpt_dir/density_map.txt"
earlyGlobalRoute
reportCongestion -overflow \
    > "$rpt_dir/congestion_overflow.rpt"
reportCongestion -hotSpot -num_hotspot 5 \
    > "$rpt_dir/congestion_hotspot.rpt"
# 6. Pre-CTS timing and coverage
timeDesign -preCTS \
    -outDir "$rpt_dir/timing" \
    -prefix placement_final
check_timing -verbose \
    > "$rpt_dir/check_timing.rpt"
report_analysis_coverage -verbose {violated untested} \
    -sort reason > "$rpt_dir/analysis_coverage.rpt"
report_timing -max_paths 10 \
    > "$rpt_dir/worst_paths.rpt"
report_constraint -all_violators \
    > "$rpt_dir/all_violators.rpt"
# 7. Save handoff artifacts
saveDesign "$chk_dir/accepted.enc"
saveNetlist "$chk_dir/accepted.v"
defOut "$chk_dir/accepted.def"
# 8. Write a simple manifest
set mf [open "$rpt_dir/manifest.txt" w]
puts $mf "run_id: $run_id"
puts $mf "top: $top_name"
puts $mf "instance_count: [dbGet top.numInsts]"
puts $mf "timing_stage: Pre-CTS"
puts $mf "clock_assumption: Ideal Clock / project declared latency"
puts $mf "checkpoint: $chk_dir/accepted.enc"
puts $mf "netlist: $chk_dir/accepted.v"
puts $mf "def: $chk_dir/accepted.def"
puts $mf "reports: $rpt_dir"
puts $mf "waivers_and_open_items: document separately"
close $mf
puts "PLACEMENT REVIEW FILES WRITTEN: $run_id"
```

**脚本执行注意** VDD / VSS 仅为示例；不同项目可能有多个 Power Domain。report_analysis_coverage、report_constraint 等选项必须用本机 Innovus 20.10 help / man 核对。脚本运行成功只代表命令执行完毕，不代表四道 Gate 自动 PASS。

### 九、CTS Handoff：交给 CTS 的不只是一个 ENC

:::fig stage3-l16-6.png | 图 6：CTS Handoff Package：数据库、网表、DEF、约束、CTS Spec 和验收证据。
:::

| 交付内容 | 具体文件 / 信息 | 为什么需要 |
|---|---|---|
| 数据库 | accepted.enc 及其配套数据目录 | CTS 恢复的物理设计状态 |
| 优化后网表 | accepted.v | Placement / Pre-CTS 优化可能改变实例和连接 |
| DEF | accepted.def | 方便跨工具审阅位置和物理对象 |
| 约束与视图 | SDC、MMMC、Active Setup / Hold Views | 让 CTS 团队知道时序分析使用了什么约束 |
| CTS Specification | 时钟分组、目标、Buffer / Inverter / ICG Cell、NDR、Routing Layer、Shield 规则 | 为时钟树综合提供明确配置 |
| 模式与限制 | getPlaceMode、getOptMode、getAnalysisMode、dont_use 列表 | 保证结果可复现 |
| 验收报告 | checkPlace、PG Connectivity、Density、Congestion、Timing、DRV、Coverage | 说明当前状态和遗留问题 |
| Manifest / Open Items | Run ID、工具版本、Waiver、NOT RUN、责任人 | 追踪版本、边界和待办 |

#### 9.1 推荐交付目录

:::fig stage3-l16-7.png | 图 7：CTS Handoff 目录结构示意图。
:::

```text
placement_cts_handoff/
|-- checkpoints/
|   `-- accepted.enc
|-- netlist/
|   `-- accepted.v
|-- def/
|   `-- accepted.def
|-- constraints/
|   |-- design.sdc
|   `-- mmmc/
|-- cts/
|   |-- cts_spec.tcl
|   |-- clock_cells.txt
|   `-- clock_ndr_rules.txt
|-- reports/
|   |-- checkplace.rpt
|   |-- checkdesign_place.rpt
|   |-- pg_connectivity.rpt
|   |-- density_map.txt
|   |-- congestion_overflow.rpt
|   |-- congestion_hotspot.rpt
|   |-- timing/
|   |-- check_timing.rpt
|   |-- analysis_coverage.rpt
|   `-- all_violators.rpt
|-- modes/
|-- logs/
`-- README_handoff.md
```

#### 9.2 新会话恢复验证

- 启动一个新的 Innovus 20.10 会话，使用项目认可的 Restore 流程恢复 accepted.enc。
- 确认 Top Name、实例数量、数据库版本和关键输入路径与 Manifest 一致。
- 重新查询 Macro 的位置 / Orientation / Status，确认 Fixed Macro 没有意外移动。
- 重新运行 checkPlace 和关键 PG Connectivity 检查。
- 重新生成 Pre-CTS Timing Summary，并与交接报告比较。
- 确认报告时间戳晚于当前候选数据库，避免误用旧报告。

**重要** 文件存在不等于恢复成功。必须在新会话中恢复并复查。若恢复后的 WNS / TNS、实例数量或关键对象与交接报告不一致，应先查明原因，不要直接交给 CTS。

### 十、CTS 前 Gate Review 验收清单

以下清单可作为 Placement 阶段最终评审。通过标准应由项目负责人、时序负责人和 CTS 负责人共同确定。

- Placement 数据库来源明确，Run ID 和 Baseline 可追溯。
- Unplaced 实例为 0，或每个例外都有书面解释和批准。
- checkPlace / checkDesign -place 的未处理违规已关闭。
- Macro、Blockage、Region / Fence、PG 和 Floorplan 对象没有被意外破坏。
- PG Connectivity 检查覆盖了项目实际电源网络，报告没有达到错误数量上限而提前停止。
- Density Map、Early Global Route、H / V Overflow 和 Hotspot 已按项目预算评估。
- 每个活动 Setup View 的 WNS / TNS 和 Violating Paths 已审阅。
- Max Transition / Max Capacitance / Max Fanout 等 DRV 达到当前阶段要求，例外已记录。
- check_timing 和 Analysis Coverage 中的缺失约束、未测试检查和 Unconstrained Endpoints 已解释。
- Pre-CTS Ideal Clock 假设、时钟 Latency / Uncertainty 和 Analysis View 已写入 Manifest。
- ENC、Netlist、DEF、SDC、MMMC、CTS Spec、模式和报告已归档。
- 新会话恢复验证成功，报告与当前数据库一致。
- 每个 Waiver 有范围、责任人、原因和批准；每个 NOT RUN 都明确标记。

**验收结论怎么写** 可以写 READY FOR CTS（满足项目入口条件）、READY WITH APPROVED WAIVERS（有批准的限定例外）、NOT READY（仍有 Blocking 项）。不要把 Pre-CTS 时序验收写成 Timing Signoff。

### 十一、常见问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Unplaced 数量不为 0 | Row / Site 缺失、Hard Blockage、Fence / Region 容量不足 | 按 Cell Type / Hierarchy 分组定位，必要时回 Floorplan 修正 |
| checkPlace 有重叠 / Off-grid | 合法化未完成、Site / Row 不匹配、Cell Padding 过大 | 检查 LEF、Row、Blockage 和 Placement 约束后重新布局 |
| Density 正常但 Overflow 高 | 宏间通道、Pin Access、PG 或 Routing Layer 瓶颈 | 查看 Hotspot 和 Layer Breakdown，不能只降全局密度 |
| WNS 改善但 TNS 恶化 | 少数最差路径改善，但更多路径轻微变差 | 按 Path Group 对比 WNS / TNS / Violating Paths |
| WNS 为正但 Coverage 很差 | SDC 缺失、时钟未定义、View 未激活 | 修正约束并从 Placement / Optimization 重新运行 |
| Pre-CTS Hold 有大量负 Slack | Ideal Clock 假设下的暂时结果 | 记录为阶段性信息，CTS 后用 Propagated Clock 重新检查 |
| 恢复后报告不一致 | 旧报告、旧数据库、模式或约束不一致 | 新目录重新生成完整证据集，核对时间戳和 Run ID |
| Macro 位置变化 | Macro 没有 Fixed，或运行了会移动 Macro 的流程 | 恢复 Floorplan / Powerplan 基线，确认 Macro 状态和 PG 网格 |

:::lab 上机练一遍
1. 恢复 Placement 候选数据库，记录 Top Name、实例数量和 Run ID。
2. 统计 fixed / placed / unplaced 实例数量，确认是否还有 Unplaced。
3. 运行 checkPlace 和 checkDesign -place，记录违规类型与数量。
4. 运行 verifyConnectivity，确认项目实际 VDD / VSS PG 网络连接。
5. 运行 reportDensityMap、earlyGlobalRoute、reportCongestion -overflow 和 -hotSpot。
6. 运行 timeDesign -preCTS，按每个活动 Setup View / Path Group 记录 WNS、TNS 和 Violating Paths。
7. 运行 check_timing、report_analysis_coverage 和 report_constraint，确认 Coverage / DRV。
8. 保存 accepted.enc、accepted.v、accepted.def、CTS Spec、约束和验收报告。
9. 在新会话恢复数据库，重新运行关键检查并对比报告。
10. 填写 CTS Gate Review，明确 PASS / WAIVER / NOT RUN / OPEN ITEM。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | checkPlace 主要检查什么？ | 已放置 / 固定单元的 Placement 相关违规，并生成报告和 Marker |
| 2 | 为什么 checkPlace 通过仍不能代表可布线？ | 它不等于 Early Global Route 的 H/V Overflow 和热点检查 |
| 3 | 为什么 WNS 为正仍可能不能交给 CTS？ | 可能有未约束路径、未激活 View 或 Coverage 不完整 |
| 4 | Pre-CTS 与 Post-CTS 的时钟假设有什么区别？ | Pre-CTS 通常为 Ideal Clock；Post-CTS 使用 Propagated Clock / 实际树延迟 |
| 5 | 为什么要交付 accepted.v 和 accepted.def？ | 优化可能改变网表；DEF 便于审阅布局物理状态 |
| 6 | 为什么必须在新会话恢复数据库？ | 证明保存的状态可恢复且报告对应当前候选版本 |
| 7 | NOT RUN 能不能当作 PASS？ | 不能；未执行的检查没有提供通过证据 |
| 8 | READY FOR CTS 是否代表 Timing Signoff？ | 不是；CTS、Routing、Post-Route 和 Signoff 仍需继续分析 |

:::pitfall 认为「WNS 在 -100ps 以内就可以放行」
**现象**：place 完 WNS 是 -80ps，觉得在容忍范围内，直接交 CTS。

**事实**：-100ps 这个经验值是针对**整体收敛趋势**说的，不是每一条路径的通行证。真正要看的是：

| 检查项 | 为什么 |
|---|---|
| **TNS** | WNS 一条 -80ps 可能对应 TNS -10ns（上百条超标） |
| **哪个 path group** | reg2reg 的 -80ps 危险，in2out 的 -80ps 可能无所谓 |
| **趋势** | 上一版是 -60ps，这版 -80ps，在恶化 |

**后果**：只看 WNS 放行，CTS 插完时钟树后 TNS 放大，变成一堆收敛不了的路径，那时改动代价已经很大。

**做法**：WNS + TNS + path group 分布 + 与上一版的趋势，四个一起看。
:::

:::pitfall 只看 unplaced 数量，不看 off-grid 和 pin access
**现象**：`checkPlace` 报「0 unplaced」，觉得布局完全合法。

**事实**：合法性有多个维度，unplaced 只是其中之一：

| 问题 | 后果 | 检查方式 |
|---|---|---|
| **Unplaced** | 单元没摆上去，功能缺失 | checkPlace 直接报 |
| **Overlap** | 单元重叠，物理上不可能 | checkPlace 报 |
| **Off-grid** | 不在 Row/Site 网格上，光刻出问题 | 需要单独看 |
| **Pin Access** | 引脚被堵住，后面布不出线 | 需要 Early Global Route 才暴露 |

**后果**：unplaced=0 就放行，到 route 阶段发现大量 pin access 失败和 DRC，那时已经无法通过挪单元解决。

**做法**：四类都查，尤其 pin access 要靠 EGR（Early Global Route）提前暴露。
:::

:::pitfall 交接只给数据库，不做新会话恢复验证
**现象**：`saveDesign` 存完就交，觉得交付完成。

**事实**：很多状态在内存里，没进数据库。对方新开会话 load 出来，可能与你看到的不一致。

**后果**：对方基于错误的起点做 CTS，做到一半发现设置不对，全部返工。

**做法**：交付前必须自己走一遍：退出 → 重开 → load 数据库 → 逐项核对（设计名、单元数、约束、模式、报告）。**这一步花 5 分钟，能省对方一天。**
:::

:::pitfall 把没查的项标成「通过」
**现象**：Gate Review 清单里有些项没跑（比如 MMMC 某个 corner），但为了赶进度直接打勾。

**事实**：Gate Review 的价值在于「诚实记录」。把 NOT RUN 标成 PASS，等于把一个未知风险伪装成已解决。

**后果**：这个 corner 的问题要到 signoff 阶段才暴露，而那时所有阶段的优化都是基于不完整的信息做的——可能需要全流程重跑。

**做法**：状态只有三种，如实标：**PASS（查过且过）/ WAIVER（查过不过但可接受，需说明理由）/ NOT RUN（没查）**。NOT RUN 是合法的状态，撒谎不是。
:::

:::quiz
Ideal Clock 和 Propagated Clock 的区别是什么？为什么这个区别重要？| Ideal Clock 是 place 阶段的假设：同一时钟域所有触发器同时收到时钟沿，无延迟差异。Propagated Clock 是 CTS 之后的真实情况：有时钟树、有延迟、有 skew。区别重要是因为 hold 分析只在 propagated 下才有意义——ideal 下 Tlaunch=Tcapture，hold 天然满足。
CTS 前要过哪四道验收门？| 布局合法性（unplaced/overlap/off-grid/pin access）、可布线性（Early Global Route + Density Map + overflow）、时序（Pre-CTS setup/WNS/TNS/DRV 按活动 view）、交付完整性（数据库、网表、DEF、约束、报告齐全且可复现）。
WNS 在 -100ps 以内是否就可以放行？为什么？| 不可以。-100ps 是针对整体收敛趋势的经验值。还要看 TNS（可能上百条超标）、看是哪个 path group（reg2reg 危险、in2out 可能无所谓）、看与上一版的趋势（在恶化还是改善）。
unplaced 为 0 是否说明布局完全合法？| 不是。合法性有多个维度：unplaced、overlap、off-grid（不在网格上）、pin access（引脚被堵）。后两个 checkPlace 不一定报，pin access 要跑 Early Global Route 才暴露。
为什么交接前必须做新会话恢复验证？| 因为很多状态在内存里没进数据库。对方新开会话 load 出来可能与你看的不一样，基于错误起点做 CTS 会返工。验证方法是退出重开、load、逐项核对。
Gate Review 的状态应该怎么标？把没查的标成 PASS 有什么问题？| 只有三种：PASS（查过且过）、WAIVER（不过但可接受，需理由）、NOT RUN（没查）。把 NOT RUN 标成 PASS 等于把未知风险伪装成已解决，问题会在 signoff 暴露，而所有优化都基于不完整信息做的。
CTS 之后为什么 hold 分析才变得有意义？| 因为 place 阶段时钟是 ideal，Tlaunch = Tcapture，hold 条件天然满足，报出来的违例通常是模型配错。CTS 之后时钟有了真实延迟和 skew，Tlaunch ≠ Tcapture，hold 才可能真的违例。
:::

:::check
- 能说出 CTS 前的四道验收门，以及每道门查什么
- 能说清 Ideal Clock 与 Propagated Clock 的区别，以及为什么 hold 分析要在后者下做
- 知道 WNS 在容忍范围内不等于可以放行，要配合 TNS / path group / 趋势
- 知道 unplaced=0 不等于布局合法，还有 off-grid 和 pin access
- 会跑 Early Global Route 提前暴露可布线性问题
- 能做新会话恢复验证，知道要核对哪些项
- 会用 PASS / WAIVER / NOT RUN 三种状态如实记录 Gate Review
:::

### 十三、本课总结与下一课

- 能够使用 checkPlace、checkDesign -place 和 verifyConnectivity 完成 Placement 最终合法性复查。
- 能够使用 Density Map、Early Global Route 和 H / V Overflow 判断可布线性。
- 能够按活动 Analysis View 检查 Pre-CTS WNS / TNS、DRV 和 Timing Coverage。
- 理解 Ideal Clock 与 Propagated Clock 的区别，知道 Pre-CTS 不是 Timing Signoff。
- 能够保存 ENC、优化后 Netlist、DEF、CTS Spec、约束、模式和报告。
- 能够在新会话恢复数据库，证明交接结果可复现。
- 能够填写 CTS 前 Gate Review，并明确 Waiver、NOT RUN 和 Open Item。

**下一阶段：进入 CTS 模块（全课程第 19 课时）** CTS 模块第 1 课：Clock Tree Synthesis（CTS）基础与时钟树结构。学习 Clock Source、Clock Buffer、Clock Branch、Sink、Insertion Delay、Latency、Skew、Clock Transition，以及 Innovus 20.10 CCOpt / CTS 基本流程。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow，第 108–111 页：GigaPlace、Placement Analysis、PreCTS Optimization、WNS / TNS 收敛、DRV 和 timeDesign -preCTS。

2. Cadence Innovus User Guide, Product Version 19.11（July 2019）：Placing the Design、Checking and Debugging Timing Optimization Results、Pre-CTS Optimization。

3. pdVerse，Innovus PNR Mentor Guide：Placement, Pre-CTS Optimization, Checks and Handoff（2026）：checkPlace、checkDesign -place、verifyConnectivity、Density / Congestion、Timing Coverage、数据库恢复和 CTS Handoff 的实践检查表。该资料中的设计实例和数值为教学示例。

说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格；命令选项主要用公开的 Innovus 19.11 / 22.10 文档及公开教学指南交叉核对。20.10 补丁、许可证和项目脚本可能存在差异，执行前请在本机用 help / man 核对。WNS / TNS、Overflow、DRV 和密度的通过标准必须使用项目预算，不存在适用于所有 40nm 设计的统一门槛。
:::interview 面试题 · Pre-CTS 验收
?Ideal Clock 和 Propagated Clock 的区别？为什么这个区别重要？| Ideal 是 place 阶段的假设：同一时钟域所有触发器同时收到时钟沿，无延迟差异。Propagated 是 CTS 之后的真实情况：有时钟树、有延迟、有 skew。区别重要是因为 hold 分析只在 propagated 下才有意义。| 追问：怎么确认当前是哪种？答：查时钟是否 propagated（set_clock_latency 用的是估算值还是真实值）。
CTS 前要过哪几道验收门？| 布局合法性（unplaced/overlap/off-grid/pin access）、可布线性（Early Global Route + Density Map + overflow）、时序（Pre-CTS setup/WNS/TNS/DRV 按活动 view）、交付完整性。| 追问：哪道门最容易被跳过？答：pin access——checkPlace 不一定报，要跑 EGR 才暴露。
WNS 在 -100ps 以内是否就可以放行？| 不可以。-100ps 是针对整体收敛趋势的经验值。还要看 TNS（可能上百条超标）、看是哪个 path group（reg2reg 危险、in2out 可能无所谓）、看与上一版的趋势。| 追问：趋势怎么判断？答：和上一版对比，如果在恶化（-60 → -80），即使绝对值还行也要警惕。
unplaced 为 0 是否说明布局完全合法？| 不是。合法性有多个维度：unplaced、overlap、off-grid（不在网格上）、pin access（引脚被堵）。后两个 checkPlace 不一定报，pin access 要跑 Early Global Route 才暴露。| 追问：off-grid 的后果？答：光刻时图形不在规则网格上，可能出 DRC 或良率问题。
哪些因素会让 place 阶段的时序看起来很好但 CTS 后崩掉？| 密度过高（CTS 插 buffer 后绕不通）、时钟树太深（insertion delay 太大吃掉 setup 余量）、局部拥塞（route 时大量 detour）。所以在 place 阶段就要留余量。| 追问：具体留多少？答：利用率 45%~50%、overflow <1%、local density <80%。
:::
