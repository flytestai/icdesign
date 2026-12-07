---
id: 03-47-innovus-lesson16
no: 50
stage: 3
title: 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接
en: Lesson 16: Placement Closeout and CTS Handoff
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Placement 阶段结束，不是只要标准单元“看起来放满了”就可以进入 CTS。
---

## 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接 {#l18}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：从第 17 课候选出发，完成 Pre-CTS 门禁、恢复演练和 CTS 交接。
- 交付：l18_pre_cts.enc、同版证据清单、视图与覆盖率、未关闭项及新会话恢复记录。
- 跟做范围：按项目处理早期 Hold 观察。缺时钟、缺约束或关键检查失败需要先关闭。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**04 段第 71–81 行**　原稿保存并设置显示列，验收时补查合法性、拥塞、端点覆盖率和早期时序；记录 Tie 是否在其他流程插入，并把 Pre-CTS 的活动 View 与待复查 Hold 路径交给 CTS。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-prects)
:::

### 本课跟做｜验收失败时能追溯到责任阶段

:::fig stage3-l16-5.png | 真实 Innovus 20.10 菜单入口。①查 Place 或其报告。②经 Clock、Timing 核时钟与视图。③经 Verify 查看物理检查并到显示面板复核。
21,5
27,5
33,5
:::

1. 恢复 `l17_timing_candidate.enc`，写下 Top、Run ID、视图和报告单位。把第 15 课合法性、第 16 课拥塞、第 17 课时序和第 14 课 PG 的最新证据关联到同一候选。若做过网表或几何变动，补跑受影响的检查。
2. 用 Timing/Clock 对照 SDC、活动 View、生成时钟与例外。列出未约束时序端点及豁免依据，保留 ideal clock 标识和 Pre-CTS Hold 跟踪清单。检查时钟与重置的域归属，把 CTS 规格与输入 SDC 关联。
3. 例题：布局合法，拥塞过关，Setup WNS 为 +10 ps，但 `report_analysis_coverage` 或项目等价报告显示两个未约束数据端点。状态记 FAIL，先核对生成时钟、视图绑定或 IO 约束。修正后重新出具覆盖率与 Setup/Hold 报告，再决定是否通过。
4. 用实训包 `pre_cts` 节点生成 `l18_pre_cts.enc`，另开会话恢复并核对 Top、时钟、固定 Macro 和代表性路径。提交快照及伴随数据、网表和约束版本、日志、未关闭风险和可复现的 CTS 输入。通过后进入[第 19 课](/lesson/03-48-innovus-lesson17/#l19)。


:::goal 完成 Placement 最终合法性检查，识别 Unplaced、Overlap、Off-grid 和 Pin Access 问题；通过 Early Global Route、Density Map 和 H / V Overflow 判断布局可布线性；按活动 Analysis View 检查 Pre-CTS Setup、WNS、TNS、DRV 和 Timing Coverage；能解释 Pre-CTS Ideal Clock 与 CTS 后 Propagated Clock 的区别；整理 Placement 数据库、优化后网表、DEF、约束、模式和检查报告；在新会话中恢复数据库，验证交接结果可复现；建立 CTS 前 Gate Review，明确已关闭问题、Waiver 和 NOT RUN 项。
:::
:::scene Placement 做完了，要交给 CTS。**但「做完了」和「可以交」是两回事。** 这一课是 placement 的收尾关卡：四道验收门、每门查什么、什么算过、什么可以 waiver、什么必须硬性解决。过不了这一关就进 CTS，问题会在时钟树阶段被放大十倍——因为 CTS 会插入大量 buffer，把原本就紧的地方彻底挤爆。
:::

:::fig plwrap-p1-overview.jpg | 图 18-1：Placement 收尾、Pre-CTS 验收与 CTS 交接课程总览。这一阶段为什么关键（影响时序收敛、决定布线可达性、关系 IR / EM 风险、直接影响 CTS 质量），阶段目标（收敛布局质量、稳定供电网络、清理物理违规、为 CTS 提供干净输入），核心流程（Floorplan / Powerplan 初版 → Placement 优化 → Placement 收尾 → Pre-CTS 验收 → CTS 交接）与重点关注指标（Density、Congestion、IR Drop、EM、DRC、时序 QoR）。目标不是「能跑 CTS」，而是「让 CTS 跑得稳、跑得准、少返工」。
:::

### 一、Placement 阶段结束时，究竟要交付什么？

:::fig plwrap-p2-checklist.jpg | 图 18-2：Placement 收尾核心检查项全景。布局合法性（Cell 全部 legalize、无重叠无越界、宏单元边界干净、通道连续）、密度与拥塞（全局 density 平衡、热点区域重点疏导、关注 pin access、避免局部过密）、时序基础状态（setup 违例可控、hold 不要恶化、高扇出网络已处理、关键路径可解释）、物理完整性（filler 补齐、tie cell 合规、endcap 完整、tap cell 间距满足要求、spare cell 规划合理）与收尾输出物（DEF / netlist、约束文件、拥塞图、密度图、关键报表）。
:::

Placement 阶段结束，不是只要标准单元“看起来放满了”就可以进入 CTS。后续 CTS 会在当前标准单元和 Macro 的物理位置基础上建立时钟网络；如果 Placement 不合法、局部拥塞严重、时序约束不完整或数据库不能恢复，CTS 就会在错误的起点上继续工作。

:::fig stage3-l16-1.png | 图 18-3：Placement 收尾闭环：冻结候选版本、检查、保存、恢复并交接。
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

:::fig stage3-l16-2.png | 图 18-4：CTS 前四道验收 Gate。每一道都需要报告证据。
:::

#### 2.1 Gate 1：Placement Legality

确认标准单元和固定对象的位置合法。重点检查 Unplaced、Overlap、Off-grid、Row / Site、Fence / Region、Pin Access 等问题。

#### 2.2 Gate 2：Routability

确认 Density Map 和 Early Global Route 的 H / V Overflow、热点区域符合项目预算。平均密度较低也可能因为宏间通道、Pin Access 或 PG Track 资源不足而无法布线。

:::fig plwrap-p3-pgopt.jpg | 图 18-5：Powerplan 联动优化。Placement 后期供电网络不只是「存在」，更要「好用」：检查 Ring 是否连续、Stripe 间距是否均匀、rail 连接是否完整、PG pin 接入是否顺畅；容易出问题的区域包括宏单元周边、通道狭窄区、高密度逻辑区、时钟门控附近和大电流单元聚集区；优化动作有调整 stripe pitch / width、增加局部补强、打通断点连接、优化宏周边通道、必要时重分布单元。验收看 IR Drop、EM Risk、Voltage Stability 与 Current Path，原则是先找热点再补资源、不只看平均值、兼顾布线资源、供电优化要和布局一起看。
:::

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
# 从列表逐个取出元素并执行循环体。
foreach st {unplaced placed fixed} {
    # 从设计数据库读取匹配对象或属性，保存到 insts。
    set insts [dbGet -p top.insts.pStatus $st]
    # 按条件执行对应 Tcl 分支。
    if {$insts eq "0x0"} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: 0"
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: [llength $insts]"
    }
}
```

如果存在 Unplaced，不能只看总数。需要按 Cell Type 或 Hierarchy 分组，判断是缺少 Row / Site、Fence 太小、Hard Blockage 覆盖、还是某个单元库物理尺寸不匹配。

#### 3.2 运行 checkPlace

```tcl
# 检查放置合法性并输出报告
# 检查标准单元放置和位置合法性。
checkPlace reports/final/checkplace.rpt
```

checkPlace 检查已放置和固定单元的相关违规，并在 Violation Browser 中标记位置、输出报告。它本身是检查命令，不会自动修复单元位置。

#### 3.3 运行 Placement 级别设计检查

```tcl
# 检查 Placement 相关数据库问题
# 第 1 行　运行当前设计的指定检查并保存发现的问题。
# 第 2 行　将结果写入给定的文件。
checkDesign -place -noHtml \
    -outfile reports/final/checkdesign_place.rpt
```

将 checkPlace 与 checkDesign -place 一起阅读。若有违规，先定位类别和实例，再回到对应的 Floorplan / Placement 约束修复，之后重新运行整套受影响的检查。

#### 3.4 PG 连接复查

```tcl
# 示例：只检查项目实际使用的 VDD / VSS Special PG 网络
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　限定操作涉及的网络；给主命令传入 -allPGPinPort 这一配置项；给主命令传入 -error 这一配置项。
# 第 3 行　输出报告文件。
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
# 输出当前标准单元密度图的数值。
reportDensityMap > reports/final/density_map.txt
```

确认报告对应当前数据库和当前 run。检查热点是否集中在 Macro Channel、Core 边缘、IO 周围或高连接密度区域。

#### 4.2 运行 Early Global Route

```tcl
# 估算当前布局的布线资源需求
# 在当前试摆设计上估算布线资源与拥塞。
earlyGlobalRoute
# 输出水平 / 垂直 Overflow
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -overflow \
    > reports/final/congestion_overflow.rpt
# 输出最差热点（示例取前 5 个）
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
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
# 第 1 行　输出时钟树前的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
# 第 3 行　给主命令传入 -prefix 这一配置项。
timeDesign -preCTS \
    -outDir reports/final/timing \
    -prefix placement_final
```

重点检查每个活动 Setup Analysis View 和 Path Group 的 WNS、TNS、Violating Paths。不要只看全局汇总中的一个数字。

#### 5.2 检查约束覆盖

```tcl
# 检查时序约束问题
# 第 1 行　检查时钟、约束和时序覆盖率。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
check_timing -verbose \
    > reports/final/check_timing.rpt
# 查看违反 / 未测试的分析覆盖情况
# 第 1 行　检查时序测试覆盖与未分析项目。
# 第 2 行　按给定字段排列报告内容。
report_analysis_coverage -verbose {violated untested} \
    -sort reason > reports/final/analysis_coverage.rpt
```

如果工具报告没有负 Slack，但主时钟未定义、端点未约束、某些 View 未激活或存在大量 Untested 检查，那么“Timing Clean”可能没有意义。

#### 5.3 检查 DRV 与关键路径

```tcl
# 输出多条最差时序路径
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_timing -max_paths 10 \
    > reports/final/worst_paths.rpt
# 输出所有约束违规（包含 DRV 类报告项，按本机支持选项核对）
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_constraint -all_violators \
    > reports/final/all_violators.rpt
```

检查 Max Transition、Max Capacitance、Max Fanout 等项目级 DRV。对关键路径要区分 Cell Delay 与 Net Delay，确认优化后 WNS / TNS 收敛，而不是只把问题从一条路径转移到另一条路径。

#### 5.4 Pre-CTS 时钟假设

:::fig stage3-l16-3.png | 图 18-6：Pre-CTS Ideal Clock 与 Post-CTS Propagated Clock 的概念对比。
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

:::fig stage3-l16-4.png | 图 18-7：Placement Final Review 报告字段示例。所有数值均为虚构教学数据，不能作为真实项目验收结果。
:::

### 七、Innovus 20.10 GUI：最终检查菜单定位

:::fig stage3-l16-5.png | 图 18-8：你提供的真实 Innovus 20.10 主界面，标注 Place / Clock / Timing / Verify 菜单及 All Colors 显示区域。原始会话显示 Not in Memory。
:::

#### 7.1 GUI 操作步骤

- 在新会话或当前会话中恢复[第 17 课](/lesson/03-46-innovus-lesson15/#l17)完成的 Placement 数据库，确认底部不再显示 Not in Memory。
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
# 将本行指定的值保存到变量 run_id。
set run_id "placement_cts_handoff_01"
# 从设计数据库读取匹配对象或属性，保存到 top_name。
set top_name [dbGet top.name]
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 0. Create unique run directories
# 按条件执行对应 Tcl 分支。
if {[file exists $chk_dir]} {
    # 报告错误并终止当前 Tcl 流程。
    error "Checkpoint directory already exists: $chk_dir"
}
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/timing"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "RUN_ID = $run_id"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "TOP    = $top_name"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "INSTS  = [dbGet top.numInsts]"
# 1. Record placement status counts
# 从列表逐个取出元素并执行循环体。
foreach st {unplaced placed fixed} {
    # 从设计数据库读取匹配对象或属性，保存到 insts。
    set insts [dbGet -p top.insts.pStatus $st]
    # 按条件执行对应 Tcl 分支。
    if {$insts eq "0x0"} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: 0"
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: [llength $insts]"
    }
}
# 2. Record non-default modes / analysis setup
# 查询放置流程的实际配置。
getPlaceMode -nonDefault
# 查询当前优化设置。
getOptMode -nonDefault
# 读回当前时序分析模式。
getAnalysisMode
# 3. Placement legality
# 检查标准单元放置和位置合法性。
checkPlace "$rpt_dir/checkplace.rpt"
# 第 1 行　运行当前设计的指定检查并保存发现的问题。
# 第 2 行　将结果写入给定的文件。
checkDesign -place -noHtml \
    -outfile "$rpt_dir/checkdesign_place.rpt"
# 4. PG connectivity - replace with actual PG net names
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　限定操作涉及的网络；给主命令传入 -allPGPinPort 这一配置项；给主命令传入 -error 这一配置项。
# 第 3 行　输出报告文件。
verifyConnectivity -type special \
    -net {VDD VSS} -allPGPinPort -error 1000 \
    -report "$rpt_dir/pg_connectivity.rpt"
# 5. Density and congestion estimate
# 输出当前标准单元密度图的数值。
reportDensityMap > "$rpt_dir/density_map.txt"
# 在当前试摆设计上估算布线资源与拥塞。
earlyGlobalRoute
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -overflow \
    > "$rpt_dir/congestion_overflow.rpt"
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -hotSpot -num_hotspot 5 \
    > "$rpt_dir/congestion_hotspot.rpt"
# 6. Pre-CTS timing and coverage
# 第 1 行　输出时钟树前的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
# 第 3 行　给主命令传入 -prefix 这一配置项。
timeDesign -preCTS \
    -outDir "$rpt_dir/timing" \
    -prefix placement_final
# 第 1 行　检查时钟、约束和时序覆盖率。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
check_timing -verbose \
    > "$rpt_dir/check_timing.rpt"
# 第 1 行　检查时序测试覆盖与未分析项目。
# 第 2 行　按给定字段排列报告内容。
report_analysis_coverage -verbose {violated untested} \
    -sort reason > "$rpt_dir/analysis_coverage.rpt"
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_timing -max_paths 10 \
    > "$rpt_dir/worst_paths.rpt"
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_constraint -all_violators \
    > "$rpt_dir/all_violators.rpt"
# 7. Save handoff artifacts
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/accepted.enc"
# 导出当前设计版本的网表。
saveNetlist "$chk_dir/accepted.v"
# 按指定选项将设计的物理信息导出为 DEF。
defOut "$chk_dir/accepted.def"
# 8. Write a simple manifest
# 打开文件，将通道句柄保存到 mf。
set mf [open "$rpt_dir/manifest.txt" w]
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "run_id: $run_id"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "top: $top_name"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "instance_count: [dbGet top.numInsts]"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "timing_stage: Pre-CTS"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "clock_assumption: Ideal Clock / project declared latency"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "checkpoint: $chk_dir/accepted.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "netlist: $chk_dir/accepted.v"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "def: $chk_dir/accepted.def"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "reports: $rpt_dir"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "waivers_and_open_items: document separately"
# 关闭文件句柄并将缓冲写入文件。
close $mf
# 打印所示变量、提示或查询结果，供练习时核对。
puts "PLACEMENT REVIEW FILES WRITTEN: $run_id"
```

**脚本执行注意** VDD / VSS 仅为示例；不同项目可能有多个 Power Domain。report_analysis_coverage、report_constraint 等选项必须用本机 Innovus 20.10 help / man 核对。脚本运行成功只代表命令执行完毕，不代表四道 Gate 自动 PASS。

### 九、CTS Handoff：交给 CTS 的不只是一个 ENC

:::fig plwrap-p5-handoff.jpg | 图 18-9：CTS 交接需要交什么。交接的本质是把「干净的物理设计输入」交给时钟树综合：设计数据（最新 netlist、DEF、floorplan / blockage 信息、电源网络状态）、时序与约束（SDC 完整一致、clock 定义准确、uncertainty 合理、I/O 约束明确、MMMC 场景齐全）、CTS 相关策略（skew target、latency 目标、buffer / inverter 可用库、NDR / route rule、clock gating 处理策略）、需要提前说明的风险（拥塞敏感区域、宏附近限制、特殊电源域、已知关键路径）。交接完成的标志：数据一致 → 约束确认 → 风险说明 → CTS 启动。交接越清楚，CTS 迭代越少。
:::

:::fig stage3-l16-6.png | 图 18-10：CTS Handoff Package：数据库、网表、DEF、约束、CTS Spec 和验收证据。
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

:::fig stage3-l16-7.png | 图 18-11：CTS Handoff 目录结构示意图。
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

:::fig plwrap-p7-8q.jpg | 图 18-12：交接前必须回答的 8 个问题一页总结：布局是否完全 legal？拥塞热点是否可接受？密度是否均衡？Power Ring / Stripe 是否完整？IR / EM 风险是否已评估？DRC、filler、tap、tie 是否收尾完成？SDC、MMMC、库版本是否一致？CTS 目标与限制是否说清楚？8 项都通过可进入 CTS；有局部问题先做 targeted fix；有系统性问题回到 Placement / Powerplan 重新优化。核心思路：输入干净 CTS 才稳定，供电稳时钟树才好收敛，交接清楚团队协作才高效。
:::

### 十、CTS 前 Gate Review 验收清单

:::fig plwrap-p4-gatelist.jpg | 图 18-13：Pre-CTS 验收清单六大面板。布局质量（合法化完成、密度分布合理、拥塞热点可接受、宏周边干净）、供电网络（PG 连接完整、Ring / Stripe 连续、重点区域 IR 风险已评估、无明显 EM 隐患）、时序状态（setup 结果可收敛、hold 无异常恶化、高扇出网络已修复、关键路径清晰）、物理违规（DRC 基本清零、tap / endcap / filler 完整、tie cell 使用规范）、约束与数据（SDC 更新一致、RC / library 版本正确、MMMC 场景齐全、netlist / DEF 对齐）、交接判断（能否直接进 CTS？是否还需回到 Placement 修补？问题是局部还是系统性？）。
:::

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

:::fig plwrap-p6-pitfalls.jpg | 图 18-14：从 Placement 收尾到 CTS 交接的六个常见坑与实战建议：只看时序不看拥塞（CTS 后布线更差）；Powerplan 平均值很好但局部热点严重（IR / EM 风险被低估）；高扇出网络拖到 CTS 再处理（时钟与数据路径相互干扰）；物理 filler / tap / tie 不完整（后续 DRC 与可靠性问题增多）；约束版本不一致（CTS 结果不可比、难复现）；交接只给文件不给风险说明（后续团队反复返工）。附问题预防关键时点与红 / 黄 / 绿风险等级速览。实战口诀：先看布局，再看供电；先清数据，再交 CTS。
:::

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


:::check
- 能说出 CTS 前的四道验收门，以及每道门查什么
- 能说清 Ideal Clock 与 Propagated Clock 的区别，以及为什么 hold 分析要在后者下做
- 知道 WNS 在容忍范围内不等于可以放行，要配合 TNS / path group / 趋势
- 知道 unplaced=0 不等于布局合法，还有 off-grid 和 pin access
- 会跑 Early Global Route 提前暴露可布线性问题
- 能做新会话恢复验证，知道要核对哪些项
- 会用 PASS / WAIVER / NOT RUN 三种状态如实记录 Gate Review
:::
