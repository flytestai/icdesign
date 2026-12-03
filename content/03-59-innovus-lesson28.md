---
id: 03-59-innovus-lesson28
no: 60
stage: 3
title: 第 30 课时｜CTS 完整验收与 Post-CTS 时序收敛
en: Lesson 28: CTS Acceptance and Post-CTS Timing Closure
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: CTS 完成不等于设计已经完成。验收需要回答六个问题：
---

## 第 30 课时｜CTS 完整验收与 Post-CTS 时序收敛 {#l30}

:::goal 能说出 CTS 验收要查的七类项目，以及每类的合格判据；能确认当前时钟模型确实是 propagated 而不是 ideal（这一步错了后面全白验）；能核对所有时钟树的 sink 数量和 skew group 是否齐全；能按 MMMC 逐个 view 验证，知道只在 setup view 通过不算合格；能判断一个 CTS 结果是「可以进 route」还是「需要返工」；能整理出一份别人能接手的验收记录。
:::
:::scene CTS 优化做完了，现在要交出去进 route。**但「看起来没问题」和「真的合格」差得很远。** route 阶段会引入真实的寄生参数，CTS 里任何隐患都会在 route 后放大。这一课是 CTS 的最终关卡：七类项目、每类的判据、以及怎么确认自己验的是真的（而不是在 ideal clock 下自欺欺人）。
:::

### 一、CTS 验收到底验收什么？

:::fig stage3-l28-1.png | 图 1：CTS 验收六个关口，逐项形成报告证据。
:::

CTS 完成不等于设计已经完成。验收需要回答六个问题：

| 验收维度 | 要回答的问题 | 主要证据 |
|---|---|---|
| Clock Tree 完整性 | 所有预期 Clock / Sink 是否进入正确时钟树？ | report_ccopt_clock_trees、report_ccopt_skew_groups、CTD |
| Setup / Hold | 真实传播时钟下的数据路径是否满足要求？ | timeDesign -postCTS、timeDesign -postCTS -hold |
| Clock DRV | 时钟网络的 Transition / Cap / Fanout 是否满足规则？ | timeDesign DRV 报告、Clock Tree 统计 |
| MMMC 覆盖 | 项目要求的 Mode / Corner 是否全部检查？ | report_analysis_views、各 View 时序报告 |
| 物理合法性 | Placement 是否合法、PG 是否完成、拥塞是否可接受？ | checkPlace、PG / Congestion 检查记录 |
| 交接归档 | 数据库、约束、报告、Log 是否可追溯？ | saveDesign、Run ID、报告目录、问题清单 |

**验收原则** 每个结论都要有对应报告或数据库证据。只说“ccopt_design 跑成功了”不足以证明 CTS 已经收敛。

### 二、先确认当前使用的是 CCOpt 还是 CCOpt-CTS

这一步决定后续是否需要额外运行 Post-CTS Setup Optimization。两种流程不能混为一谈。

| 流程 | 命令 | 主要行为 | 后续重点 |
|---|---|---|---|
| CCOpt-CTS | ccopt_design -cts | 建树并做 Global Skew Balancing；不包含完整的并发数据路径优化 | 通常还要按项目 Flow 做 Post-CTS Setup / Hold / DRV 优化 |
| 完整 CCOpt | ccopt_design | 时钟树与数据路径并发优化，包含 Post-CTS 风格的数据路径优化 | 仍必须生成报告并检查 Setup / Hold / DRV；额外 Setup 优化通常不需要 |

```tcl
# 查看本次 Run Log，确认实际执行的是哪一种流程
# CCOpt-CTS：
ccopt_design -cts
# 完整 CCOpt（与上面二选一，不要连续运行两种）：
ccopt_design
```

Cadence Innovus 19.11 用户指南说明：完整 CCOpt 通常不需要额外的 Post-CTS Setup Optimization；CCOpt-CTS 则与完整 CCOpt 不同，后续需要根据实际时序结果执行相应优化。

**本课重要提醒** 先查看 Run Log 和项目脚本，不要因为本课有 optDesign 示例就对完整 CCOpt 数据库重复做无必要的 Setup 优化。

:::term Propagated Clock | 传播时钟
CTS 之后时钟沿真实路径传播、有实际延迟的模型。**验收必须在 propagated 下做**——如果还是 ideal，说明树根本没生效，验的是假数据。
:::

:::term MMMC Coverage | 多角覆盖
验收时要确认**所有相关 view 都查过**，而不只是 setup 那一个。常见漏查的是 hold 用的快角和低功耗模式。
:::

### 三、Post-CTS 时钟模型：确认真实 Propagated Clock

:::fig stage3-l28-2.png | 图 2：Pre-CTS 理想时钟与 Post-CTS 真实传播时钟的区别。
:::

CTS 后时钟树已经插入并布线，STA 应使用真实时钟网络延迟，而不是继续依赖 Pre-CTS 的理想网络假设。

#### 3.1 检查约束模式和时钟

```tcl
# 查看时钟定义
report_clocks
# 查看当前 MMMC 配置
report_analysis_views
```

#### 3.2 Propagated Clock 的处理

对于 CCOpt / CCOpt-CTS，工具会在 CTS 后自动将 Timing Clock 切换到 Propagated Mode，并更新 Clock Root 的 Source Latency，以维持 I/O 和跨时钟时序模型的一致性。不要在 ccopt_design 之后再随意重复手工补偿 Source Latency。

```tcl
# 仅用于需要手动更新 SDC 的特定流程 / 模式示意：
# 先确认项目流程和活动 Constraint Mode。
# set_interactive_constraint_modes [all_constraint_modes -active]
# set_propagated_clock [all_clocks]
# set_interactive_constraint_modes { }
# CCOpt 流程通常由工具自动完成时钟传播切换。
```

#### 3.3 检查异常时先看什么？

- 所有预期 Primary / Generated Clock 是否存在。
- 报告中 Clock Arrival 是否基于实际时钟树传播。
- 是否存在某个 Clock 仍处于 Ideal Mode 的异常情况。
- Post-CTS Clock Uncertainty 是否只保留项目要求的 Jitter / Margin。
- Pre-CTS 与 Post-CTS 的 Clock Latency / Uncertainty 是否被重复计算。

**不要机械复制 SDC** 不同项目的 Pre-CTS / Post-CTS SDC 组织方式不同。CCOpt 自动更新 Source Latency；不要再手工叠加同一段网络延迟。

:::term CTS Signoff | 时钟树签核
CTS 阶段结束前的正式确认：所有项目逐条验证通过或书面豁免，留下可追溯的记录。不是「跑一遍报告」，是「有清单、有判据、有结论」。
:::

### 四、Clock Tree 完整性：检查树、Sink 和 Skew Group

:::fig stage3-l28-3.png | 图 3：每个预期 Sink 都应该归属到正确的 Clock Tree / Skew Group。
:::

时钟树存在，不代表时钟树覆盖完整。需要确认所有预期 Sink 都被正确识别，且没有不该参与平衡的 Pin。

```tcl
# 每棵时钟树及整体统计
report_ccopt_clock_trees \
    -file reports/postcts_clock_trees.rpt
# 每个 Skew Group 的插入延迟和偏差
report_ccopt_skew_groups \
    -file reports/postcts_skew_groups.rpt
# 打开 Clock Tree Debugger
gui_ctd_open
```

#### 4.1 Clock Tree 报告重点

- 每棵 Clock Tree 是否存在，Clock Root 是否符合设计预期。
- Clock Tree 的 Sink 数量是否与设计预期相符。
- 是否有 Transition Violation。
- Stop / Ignore Pin 是否符合设计意图。
- 是否有意外的 Clock Tree 分支或未被覆盖的 Sink。

#### 4.2 Skew Group 报告重点

| 字段 | 验收时关注什么 |
|---|---|
| Active Sinks | Sink 数量是否与预期一致 |
| Min / Max Insertion Delay | 是否有异常过早 / 过晚到达的 Sink |
| Skew / Target Skew | 是否满足项目目标；未满足项是否有明确处理计划 |
| Delay Corner / Mode | 是否覆盖项目要求的分析视图 |
| Min / Max Path | 最差 Sink 是否已经定位并分析 |

#### 4.3 GUI 检查步骤

- 恢复 CTS 完成的数据库。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 在树视图中选择目标 Clock Tree。
- 展开各级 Buffer / Inverter / Clock Gate。
- 查看 Sink 数量与 Skew Group 归属。
- 选择最差路径，交叉定位到 Layout View。
- 记录异常 Pin、实例和物理位置。

**注意** 不同 Skew Group 可以共享物理节点。检查时不能只看一个 Group；所有相关 Mode / Group 都需要有记录。

### 五、Post-CTS Setup Timing：检查数据是否按时到达

:::fig stage3-l28-4.png | 图 4：Launch Clock、Data Path、Capture Clock 一起决定 Setup Slack。
:::

Setup 检查关注数据是否能在捕获寄存器的采样边沿之前到达。CTS 后真实 Clock Skew 会进入时序计算，因此某些路径可能比 Pre-CTS 更差。

#### 5.1 生成 Setup 报告

```tcl
# 报 setup 时序（查慢角是否满足）
timeDesign -postCTS \
    -outDir reports/postcts_setup
```

#### 5.2 重点看哪些字段？

| 字段 | 含义 | 验收关注 |
|---|---|---|
| WNS | Worst Negative Slack，最差负裕量 | 是否满足项目目标 / 预算 |
| TNS | Total Negative Slack，所有负裕量的汇总 | 是否存在大量路径违例 |
| Violating Paths | 违例路径数量 | 是否有未处理的关键路径 |
| Startpoint / Endpoint | 路径起点和终点 | 是否集中在特定模块 / Clock Gate |
| Launch / Capture Clock Path | 发射 / 捕获时钟路径 | Skew、Latency、时钟不确定度是否正确 |
| Data Path Delay | 数据路径延迟 | 逻辑级数、Cell / Net Delay 是否异常 |

#### 5.3 如果 Post-CTS Setup 突然变差

- 先确认当前报告使用的是 Propagated Clock。
- 检查是否是 Clock Gating Cell 的端点；真实 Skew 可能使门控端点的 Slack 发生变化。
- 检查 Setup Clock Uncertainty 是否仍保留了 Pre-CTS 网络假设。
- 检查 CTS 是否达到 Skew 目标。
- 对普通 Register-to-Register 路径，使用 GTD / report_timing 定位最差路径。
- 确认是 Clock Path 变化、Data Path 变化，还是 SDC / MMMC 错误。

**流程区别** 若使用完整 ccopt_design，额外 Post-CTS Setup 优化通常不需要；若使用 ccopt_design -cts，且项目 Flow 要求修复 Setup，可在备份后执行 optDesign -postCTS。

### 六、Post-CTS Hold Timing：检查数据是否过早到达

:::fig stage3-l28-5.png | 图 5：Hold 检查要求数据在捕获边沿后的保持窗口内保持稳定。
:::

Hold 检查关注数据是否变化得过早。CTS 后 Clock Skew 变成真实时钟路径的一部分，因此 Post-CTS 阶段常常会暴露新的 Hold 违例。

#### 6.1 先报告 Hold

```tcl
# 报 hold 时序（查快角是否满足）
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_before
```

#### 6.2 再根据违例规模决定是否修复

```tcl
# 仅在项目 Flow 需要 Post-CTS Hold Fix 时执行
optDesign -postCTS -hold \
    -outDir reports/postcts_hold_fix
# 修复后重新分析
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_after
```

#### 6.3 Hold 修复需要注意

- Hold Fix 通常通过插入 Delay Buffer 或调整单元来增加数据路径延迟。
- Hold 修复可能使 Setup TNS 变差，因此修复后要重新检查 Setup。
- Hold Uncertainty 过大可能导致插入过多 Buffer。
- 检查多周期路径、False Path 和 Setup / Hold 约束是否一致。
- Hold 违例很多时，通常应在 Post-CTS 阶段尽早处理；少量残余问题是否允许留到 Post-Route，取决于项目验收规则。

**不设通用零值** Post-CTS 是否要求 Hold 全部为零，由项目阶段标准决定。不能为了把数字清零而盲目插入大量 Delay Buffer；必须有明确目标、修复记录和后续 Route 计划。

### 七、Clock DRV：Transition、Capacitance、Fanout 检查

:::fig stage3-l28-6.png | 图 6：三类常见电气规则：边沿太慢、负载太大、驱动扇出太多。
:::

时序通过并不代表电气规则全部通过。Clock Net 的 Max Transition、Max Capacitance 和 Max Fanout 需要单独检查。

| DRV 类型 | 通俗理解 | 常见原因 |
|---|---|---|
| Max Transition | 时钟边沿太慢 | 驱动能力不足、线太长、负载过大 |
| Max Capacitance | 总负载电容超限 | 线电容过大、Sink Pin Cap 过大、Fanout 过多 |
| Max Fanout | 一个 Driver 带的负载太多 | Buffer 层级不足、扇出分配不合理 |

#### 7.1 生成报告

```tcl
# timeDesign 会生成 Timing 和 DRV 报告
timeDesign -postCTS \
    -outDir reports/postcts_setup_drv
# Clock Tree 统计中包含 Transition Violations
report_ccopt_clock_trees \
    -file reports/postcts_clock_trees_drv.rpt
```

#### 7.2 只修 DRV 的可选操作

```tcl
# 仅在本机 20.10 命令帮助确认支持、且项目 Flow 要求时使用
optDesign -postCTS -drv \
    -outDir reports/postcts_drv_fix
```

如果默认 optDesign 不修 Fanout，项目可能需要在优化流程中启用 setOptMode -fixFanoutLoad true。不要在验收脚本里临时修改全局设置而不记录。

**验收原则** 所有剩余 Clock DRV 都要有明确结论：已修复、项目批准的 Waiver，或有负责人和下一阶段处理计划。不能把未解释的 DRV 直接带入 Route。

### 八、MMMC 覆盖：Setup View 和 Hold View 都要检查

:::fig stage3-l28-7.png | 图 7：MMMC 验收矩阵示意；真实 View 名称以项目配置为准。
:::

MMMC 的 Analysis View 由 Constraint Mode 和 Delay Corner 组合而成。CTS 验收不能只检查一个 Typical View。

#### 8.1 查看当前分析视图

```tcl
# 列出当前所有分析 view，核对 MMMC 覆盖是否齐全
report_analysis_views
```

#### 8.2 检查活动 Setup / Hold View

项目至少要定义一个 Setup View 和一个 Hold View。正式项目通常会有多个 Setup / Hold View。验收时要按项目规定的活动视图集合逐个确认。

| 视图类型 | 示例用途 | 需要检查 |
|---|---|---|
| Setup / Slow / RCmax | 较慢单元与较大互连延迟 | WNS / TNS / Setup Violations |
| Setup / Typical / RCtyp | 典型条件分析 | Setup 趋势和路径稳定性 |
| Hold / Fast / RCmin | 较快单元与较小互连延迟 | Hold WNS / TNS / Hold Violations |
| Scan / Test Mode | 测试模式时钟关系 | 测试时钟、Case Analysis、路径约束 |

#### 8.3 检查时序覆盖

```tcl
# 报告当前设计的时序检查覆盖情况
report_analysis_coverage
# 查看当前时钟定义
report_clocks
```

对 Untested / Unconstrained Checks 必须确认原因。若有意外未测试的时钟路径、缺失时钟、错误的 Case Analysis 或异常的 False Path，不能签署通过。

**MMMC 原则** 不要只看报告中有几个 View；还要确认这些 View 是项目要求的活动 Setup / Hold Views，且相应时序检查真正执行。

### 九、Clock Gating / Generated Clock：特殊端点专项检查

上一课已经学习了 ICG、Generated Clock 和 Clock Gating Check。本课验收时要再次确认这些特殊时钟关系没有被漏掉。

- Primary Clock 和 Generated Clock 是否都正确识别。
- Divider 输出的 Generated Clock 是否绑定正确 Master Clock / Source。
- ICG 的 CLK / GCLK 时钟传播是否正确。
- ICG 的 EN 控制路径是否有 Clock Gating Setup / Hold 检查。
- 不同 Mode 下 Mux 选择与 Case Analysis 是否正确。
- Stop / Ignore / Exclude Pin 是否与设计意图一致。

```tcl
# 示例：检查控制 ICG 使能端的时序路径
# 实例和 Pin 名称需替换为实际网表对象
report_timing -to [get_pins u_icg/EN]
# 查看时序检查覆盖
report_analysis_coverage
```

**不要误判** 如果 Post-CTS 负裕量突然集中在 ICG / Clock Gate 端点，先检查真实 Clock Skew、Gating Check、EN Fan-in Path 和约束，不要直接把它当成普通寄存器 Setup 问题。

### 十、物理合法性：Placement、PG 与 Congestion

:::fig stage3-l28-8.png | 图 8：进入 Routing 前需要确认 Placement Legal、PG 已布和拥塞可控。
:::

CTS 验收不仅是 Timing。时钟 Buffer 插入后，Placement 和局部布线资源也可能发生变化。

#### 10.1 检查 Placement Legal

```tcl
# 检查实例放置合法性
checkPlace
```

- 检查是否有 Overlap / Off-grid / Unplaced Instance。
- 检查 Clock Buffer / Inverter 是否在合法 Site 上。
- 检查是否有 Placement Blockage / Halo 导致的特殊违规。
- 如果执行了 Hold Fix 或 ECO，必须重新检查合法性。

#### 10.2 检查 PG 和布线准备状态

- 确认 Power Ring / Stripe / Followpin 等 PG 结构按项目要求完成。
- 确认 PG Via 与电源网络连接符合项目检查要求。
- 确认设计已满足后续 Router 的输入条件。
- 确认上一课的 Density / Congestion 检查报告仍适用于当前数据库；如果数据库发生较大修改，需要重新评估。

#### 10.3 拥塞检查

Early Global Route 和 Congestion Map 可帮助判断局部资源是否充足。CTS 验收通过不代表后续 Detailed Route 一定没有 DRC；Route 阶段仍会重新处理信号线、时钟线和 SI。

**阶段边界** Cadence 文档指出，Router 开始前设计应完全放置且 Placement 合法，Power 也应完成 Routing。Post-CTS 不是最终 DRC / LVS / Signoff。

### 十一、Post-CTS 报告命令总表

| 命令 | 主要用途 | 报告 / 结果 |
|---|---|---|
| report_clocks | 检查时钟定义、波形和到达点 | 时钟定义报告 |
| report_analysis_views | 检查 MMMC View 配置 | Setup / Hold View 列表 |
| report_ccopt_clock_trees | 检查每棵时钟树统计和 Transition Violation | Clock Tree Report |
| report_ccopt_skew_groups | 检查 Insertion Delay / Skew | Skew Group Report |
| timeDesign -postCTS | Setup / DRV 分析 | Post-CTS Setup / DRV |
| timeDesign -postCTS -hold | Hold 分析 | Post-CTS Hold |
| report_analysis_coverage | 检查时序检查覆盖 | Coverage Report |
| checkPlace | 检查 Placement 合法性 | Placement Violation Report |
| gui_ctd_open | 图形化查看 Clock Tree | CTD 交互窗口 |
| saveDesign | 保存数据库和配置 | Post-CTS Checkpoint |

### 十二、常见验收失败现象与排查方法

| 现象 | 可能原因 | 优先排查 |
|---|---|---|
| Post-CTS Setup 突然变差 | 真实 Clock Skew 生效、Uncertainty 未调整、Clock 未传播 | 检查 SDC、Clock Path、Skew Group、关键路径 |
| Hold Violation 大量增加 | Clock Skew / Fast Corner / Hold Uncertainty | 检查 Hold View、短数据路径、Clock Arrival |
| Clock DRV 未清零 | Buffer 不足、负载过大、局部通道阻塞 | 检查 Clock Tree Cell、Transition、Cap、Fanout |
| 某些 Sink 不在 Skew Group | Clock Tree 定义或 Stop / Ignore / Exclude 错误 | 检查 CCOpt Spec 和 CTD |
| 只有某个 Mode 失败 | Case Analysis / SDC / MMMC 配置不一致 | 检查 Constraint Mode 和 Active View |
| Hold Fix 后 Setup 变差 | 插入 Delay Buffer 改变数据路径 | 重新跑 Setup / Hold，分析 TNS / WNS |
| checkPlace 有违规 | Hold Buffer / Clock Buffer 插入后未合法化 | 定位 Instance，按 Flow 修复后再检查 |
| 拥塞突然变严重 | Buffer 插入、Clock NDR、Macro Channel 资源不足 | 回看 Density / Congestion / PG / Clock Route |

### 十三、CTS 到 Routing 的交接条件

:::fig stage3-l28-9.png | 图 9：CTS、Post-CTS、Handoff Gate、Route 的阶段交接顺序。
:::

| 交接项目 | 需要交付的内容 |
|---|---|
| Clock Tree | 所有预期 Clock Tree 和 Sink 覆盖报告 |
| Skew Group | 各组 Min / Max ID、Skew、目标满足情况 |
| Setup / Hold | 所有活动 View 的 WNS / TNS / Violating Paths |
| Clock DRV | Transition / Cap / Fanout 检查结果和 Waiver |
| MMMC | 活动 Analysis View、Constraint Mode、Delay Corner 记录 |
| Physical | checkPlace、PG 状态、Density / Congestion 检查 |
| Database | 最终 Post-CTS 数据库、Run ID、版本信息 |
| Log / Scripts | CCOpt / optDesign 脚本、完整运行 Log |
| Issue List | 未解决问题、Waiver、负责人、下一阶段计划 |

**不能越级** CTS 验收通过只是允许进入 Route 阶段，不代表芯片已经完成最终 Signoff。Detailed Route 后仍要进行 RC Extraction、SI、DRC、LVS 和最终 Timing Signoff。

### 十四、真实 Innovus 20.10 GUI：菜单定位与操作步骤

:::fig stage3-l28-10.png | 图 10：使用你提供的真实 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

- 启动 Innovus 20.10。
- 恢复第二十七课之后、项目批准用于 CTS 验收的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 在 CTD 中选择每一棵 Clock Tree，查看结构和 Insertion Delay Scale。
- 选择最大 / 最小 Insertion Delay Sink，使用 Path Highlight 定位。
- 点击 Timing 菜单，查找 MMMC Browser 和 Timing Report 入口。
- 运行 report_analysis_views，核对活动 Setup / Hold View。
- 运行 timeDesign -postCTS 和 timeDesign -postCTS -hold，保存时序报告。
- 运行 report_ccopt_clock_trees 和 report_ccopt_skew_groups，保存 CTS 报告。
- 点击 Place 菜单，运行 checkPlace 或打开 Violation Browser 检查合法性。
- 保存最终数据库、报告和 Log。

你提供的真实截图没有载入设计，也没有展开 Clock / Timing / Place 下拉菜单，因此这里只标注真实菜单位置，不伪造实际运行中的 CTD、Timing 报告或设计版图。

### 十五、完整 Tcl：Post-CTS 验收与交接模板

下面模板以报告和验收为主。Hold / DRV 修复部分保留为可选步骤，必须先确认当前使用的是 CCOpt 还是 CCOpt-CTS，并在独立数据库分支中执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Post-CTS Qualification / Route Handoff
# 教学模板：执行前核对本机 man / 项目 Flow
# =========================================================
set run_id "postcts_qualification_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save a baseline Post-CTS database
saveDesign "$chk_dir/postCTS_before_qualification.enc"
# 2. Record clocks and MMMC views
report_clocks
report_analysis_views
# 3. Clock Tree / Skew Group reports
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 4. Post-CTS Setup and DRV report
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_drv"
# 5. Post-CTS Hold report
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 6. Optional: run Hold Fix only if required by project Flow
# optDesign -postCTS -hold \
#     -outDir "$rpt_dir/hold_fix"
# 7. Optional: run DRV-only repair only if required
# optDesign -postCTS -drv \
#     -outDir "$rpt_dir/drv_fix"
# 8. Re-run Setup / Hold after any physical optimization
# timeDesign -postCTS -outDir "$rpt_dir/setup_after_fix"
# timeDesign -postCTS -hold -outDir "$rpt_dir/hold_after_fix"
# 9. Check placement legality
checkPlace
# 10. Check timing analysis coverage
report_analysis_coverage
# 11. Open Clock Tree Debugger for visual review
gui_ctd_open
# 12. Save final reviewed Post-CTS database
saveDesign "$chk_dir/postCTS_qualified.enc"
puts "POST-CTS QUALIFICATION FINISHED: $run_id"
```

**脚本使用说明** 该模板不会自动执行 Hold Fix 或 DRV Fix。只有确认违例根因、项目 Flow 和数据库备份后，才取消注释相应步骤。若采用完整 ccopt_design，额外 Setup 优化通常不需要；但报告和验收仍然必须完成。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 20.10 版本。
2. 保存 postCTS_before_qualification.enc。
3. 运行 report_clocks，记录全部 Primary / Generated Clock。
4. 运行 report_analysis_views，记录活动 Setup / Hold View。
5. 运行 report_ccopt_clock_trees，确认每棵 Clock Tree 已建立。
6. 运行 report_ccopt_skew_groups，确认各组 Sink 数量、Min / Max ID、Skew 和 Target。
7. 打开 gui_ctd_open，检查最大 / 最小 Insertion Delay 路径。
8. 运行 timeDesign -postCTS，记录 Setup WNS / TNS / Violating Paths。
9. 运行 timeDesign -postCTS -hold，记录 Hold WNS / TNS / Violating Paths。
10. 如果存在较多 Hold 违例，分析根因并按项目 Flow 评估 optDesign -postCTS -hold。
11. 检查 Clock Transition / Cap / Fanout DRV，并记录所有未解决项。
12. 运行 report_analysis_coverage，确认未测试项均有合理解释。
13. 检查 ICG / Generated Clock / Mux / Stop / Ignore / Exclude Pin。
14. 运行 checkPlace，确认 Placement Legal。
15. 确认 PG 已按项目要求完成，并复核 Density / Congestion 报告。
16. 整理数据库、SDC / MMMC、报告、Log、Waiver 和问题清单。
17. 编写一页 CTS → Route Handoff 结论，说明通过 / 有条件通过 / 不通过的原因。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | ccopt_design 和 ccopt_design -cts 有什么区别？ | 完整 CCOpt 含并发数据路径优化；CCOpt-CTS 主要执行 CTS / 平衡 |
| 2 | 为什么 CTS 后要使用 Propagated Clock？ | 真实时钟树已经插入和布线，STA 应使用实际 Clock Path Delay |
| 3 | WNS 和 TNS 分别代表什么？ | 最差负裕量；所有负裕量的汇总 |
| 4 | 为什么 Post-CTS Setup 可能比 Pre-CTS 差？ | 真实 Clock Skew 和 Clock Gating 时钟到达时间开始影响时序 |
| 5 | Hold Fix 为什么可能影响 Setup？ | 插入 Delay Buffer / Resize 改变数据路径延迟 |
| 6 | 为什么 Hold 不一定必须在 CTS 阶段全部清零？ | 是否允许残余 Hold 带入 Route 由项目验收标准决定 |
| 7 | Clock DRV 要检查哪些项目？ | Max Transition、Max Capacitance、Max Fanout |
| 8 | report_ccopt_clock_trees 用来检查什么？ | Clock Tree 统计和 Transition Violation |
| 9 | report_ccopt_skew_groups 用来检查什么？ | Skew Group、Min / Max Insertion Delay、Skew 和目标 |
| 10 | 为什么只看一个 MMMC View 不够？ | 不同 Mode / Corner 的时序条件和最差路径不同 |
| 11 | checkPlace 的作用是什么？ | 检查 Placement 合法性 |
| 12 | CTS 验收通过是否代表最终 Signoff 完成？ | 不是；Detailed Route、RC / SI、DRC / LVS 和 Signoff 仍需完成 |

:::pitfall 在 ideal clock 下做验收
**现象**：跑完报告，一切正常，交了。进 route 后时序全乱。

**事实**：如果当前时钟模型还是 **ideal**（`set_clock_latency` 之类还在用理想值），那说明真实的时钟树根本没被用于时序计算——你验的是「假设时钟完美」的情况。

**怎么确认**：查时钟是否 propagated：
```tcl
# 看当前用的是 propagated 还是 ideal
report_clock_property [all_clocks] propagated
```
或者在 `set_analysis_view` / 时序报告里确认 clock 是 propagated。

**后果**：理想时钟下 hold 天然满足、setup 偏乐观。验出来的「全绿」毫无意义，实际问题全部留到 route 后才爆。

**记住**：**验收第一件事是确认「我验的是真实时钟」。**
:::

:::pitfall 只在 setup view 下验，漏了 hold 的快角
**现象**：setup 的 WNS/TNS 都达标，交付。

**事实**：MMMC 里的 hold 通常在**快角**（FF）下查，而 setup 在慢角（SS）。两个是不同的 view。

**后果**：慢角下完美，快角下 hold 大面积违例。因为快角单元延迟小，数据跑得更快、更容易冲掉 hold。

**做法**：逐个 view 验，不能只验一个。清单上要能勾出「ss_125c_func ✓、ff_m40c_func ✓、tt_25c_func ✓」。
:::

:::pitfall 只看 skew 达标，不看 sink 数量对不对
**现象**：skew 报告显示 40ps，很好看，交了。

**事实**：skew 好看可能是因为**只统计了一部分 sink**。如果某棵树漏了（比如某个 generated clock 没被识别），它的 sink 全不在统计里，skew 当然好看。

**怎么查**：核对每棵树的 sink 数，和网表里该时钟域的寄存器数对比。数字对不上说明有遗漏。

**后果**：漏掉的那些 sink 根本没建树，它们后面会以「时序莫名违例」的形式出现，而你已经进了 route。
:::

:::pitfall 验收清单上打了勾，但其实是 NOT RUN
**现象**：清单七项都勾了，实际有两项因为没找到命令就没跑。

**事实**：这是项目管理里最常见的自欺——把「没查」标成「通过」。

**后果**：那两项的隐患留到 route 或 signoff，而那时所有后续优化都是基于不完整信息做的。

**做法**：状态只写三种：**PASS（查过且过）/ WAIVER（查过不过但可接受，写理由）/ NOT RUN（没查）**。NOT RUN 是合法状态，撒谎不是。
:::

:::quiz
CTS 验收要查哪几类项目？| 时钟模型确认（是否 propagated）、时钟树完整性（树/sink/skew group 齐全）、insertion delay 与 skew、post-CTS setup、post-CTS hold、DRV（transition/cap/fanout）、MMMC 各 view 覆盖、物理合法性（密度/拥塞），外加数据库与报告保存。
为什么验收前必须确认是 propagated clock？| 因为在 ideal clock 下，工具假设时钟同时到达所有寄存器，hold 天然满足、setup 偏乐观。如果还在理想模型下验，验出来的「全绿」毫无意义，真实问题全部留给 route 后爆发。
只在 setup view 下验收会漏掉什么？| 漏掉 hold 的快角问题。setup 在慢角查、hold 在快角查，是两个不同 view。慢角完美可能快角下 hold 大面积违例，因为快角延迟小、数据更容易冲掉 hold。
skew 达标是否说明时钟树建好了？还可能漏什么？| 不一定。可能只统计了部分 sink——如果某棵树没被识别（比如 generated clock 漏定义），它的 sink 全不在统计里，skew 当然好看。要核对每棵树的 sink 数与预期是否一致。
验收清单上的状态应该怎么标？把 NOT RUN 标成 PASS 有什么问题？| 只能写 PASS / WAIVER / NOT RUN 三种。把没查的标成 PASS 等于把未知风险伪装成已解决，隐患会留到 route 或 signoff，而后续优化都基于不完整信息。
MMMC 覆盖为什么这么重要？漏查一个 view 的后果是什么？| 因为同一个设计在不同角落的表现可能截然不同。漏查一个 view，那个角落的问题就完全未知。而 route 阶段所有优化都是基于「已验过的 view」，漏掉的那个会在 signoff 才暴露，可能需要全流程重跑。
怎么判断一个 CTS 结果是「可以进 route」还是「需要返工」？| 看三件事：所有 view 的 setup/hold 都在可接受范围（不是完美但有余量）、DRV 达标、树结构完整（sink 数对）。三者都有一个不合格且无法 waiver，就应该返工而不是带病进 route。
:::

:::check
- 能列出 CTS 验收的七类项目及各自判据
- 会确认当前时钟模型是 propagated 而不是 ideal
- 能核对每棵树的 sink 数与预期一致（防漏树）
- 知道 setup 查慢角、hold 查快角，必须逐 view 验
- 会用 PASS / WAIVER / NOT RUN 三种状态如实记录
- 能判断结果属于「可进 route」还是「需返工」
- 能整理出可交接的验收记录（含每项结论与已知风险）
:::

### 十七、本课总结与下一课

- 能够区分 CCOpt 与 CCOpt-CTS，并知道两种流程的 Post-CTS 优化差异。
- 能够检查 Propagated Clock 和 Post-CTS 时钟约束。
- 能够验收 Clock Tree、Skew Group 和 Sink 覆盖。
- 能够检查 Setup / Hold WNS、TNS 和最差路径。
- 能够检查 Clock Transition、Capacitance 和 Fanout。
- 能够检查 MMMC 活动 Setup / Hold Views 和时序覆盖。
- 能够检查 Clock Gating / Generated Clock 等特殊端点。
- 能够运行 checkPlace 并检查 Route 前物理条件。
- 能够保存完整 CTS 数据库、报告、Log 和交接记录。

下一课：CTS 第 13 / 14 课时 第二十九讲：CTS 异常综合排查实战——从 Clock Tree、Setup / Hold、DRV 到 MMMC 的故障定位。下一课将使用一组模拟工程案例，练习从报告定位根因、选择修复命令、比较修复前后 QoR，并建立可复现的故障排查流程。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Reporting after CCOpt-CTS or CCOpt、PostCTS SDC Constraints、PostCTS Setup Optimization、Hold Optimization、Checking Timing，pp. 105–110。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Clock Tree Synthesis：Clock Tree / Skew Group Reports、CTD，pp. 513–516。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Timing：Correcting Violations in PostCTS Mode、Hold Fixing、Hold Violation Data，pp. 555–558。

4. Cadence Innovus User Guide, Product Version 19.11，Design Import and Export Capabilities：Checking MMMC Analysis Views、saveDesign，pp. 200–202。

5. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：Router 前 Placement / PG 准备条件，pp. 597–598。

版本说明：你的实际软件为 Innovus 20.10。本课命令主要依据公开的 Innovus 19.11 Legacy Tcl 文档；不同 20.10 补丁、项目脚本、UI 模式、SDC / MMMC 和 PDK 可能存在差异。执行前请用本机 man timeDesign、man optDesign、man report_ccopt_clock_trees、man report_ccopt_skew_groups、man report_analysis_views、man report_analysis_coverage、man checkPlace 核对。

所有时序数值、View 名称、Clock 名称和实例名均为教学示例，不代表你的真实设计。正式验收阈值、Waiver 和是否允许残余 Hold / DRV 带入 Route，必须遵循项目 CTS / Timing Signoff 规范。
:::interview 面试题 · CTS 验收
?CTS 验收要查哪几类项目？| 时钟模型确认（是否 propagated）、时钟树完整性（树/sink/skew group 齐全）、insertion delay 与 skew、post-CTS setup、post-CTS hold、DRV、MMMC 各 view 覆盖、物理合法性、数据库与报告保存。| 追问：哪一项如果错了后面全白验？答：时钟模型——如果还是 ideal，验的是假数据。
为什么验收前必须确认是 propagated clock？| ideal clock 下工具假设时钟同时到达所有寄存器，hold 天然满足、setup 偏乐观。还在理想模型下验，结果毫无意义，真实问题全部留给 route 后爆发。| 追问：怎么确认？答：查 set_clock_latency 用的是估算值还是真实值，或看报告里 clock 是否 propagated。
只在 setup view 下验收会漏掉什么？| 漏掉 hold 的快角问题。setup 在慢角查、hold 在快角查，是两个不同 view。慢角完美可能快角下 hold 大面积违例，因为快角延迟小、数据更容易冲掉 hold。| 追问：清单上要能勾出什么？答：每个 view 分别 PASS（如 ss_125c ✓、ff_m40c ✓）。
skew 达标是否说明时钟树建好了？还可能漏什么？| 不一定。可能只统计了部分 sink——如果某棵树没被识别（generated clock 漏定义），它的 sink 全不在统计里，skew 当然好看。要核对每棵树 sink 数与预期。| 追问：sink 数缺了怎么查？答：get_ccopt_clock_tree_sinks 看实际抓到多少，对照网表预期找缺口。
怎么判断 CTS 结果属于「可进 route」还是「需返工」？| 三件事：所有 view 的 setup/hold 都在可接受范围（不是完美但有余量）、DRV 达标、树结构完整（sink 数对）。三者有一个不合格且无法 waiver，就应该返工。| 追问：带病进 route 的代价？答：route 阶段的优化都基于不完整的时序，问题会被放大且更难修。
:::
