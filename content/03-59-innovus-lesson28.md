---
id: 03-59-innovus-lesson28
no: 62
stage: 3
title: 第 30 课时｜CTS 完整验收与 Post-CTS 时序收敛
en: Lesson 28: CTS Acceptance and Post-CTS Timing Closure
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 看完整 CCOpt 各阶段的 Setup 变化，复核 Hold 和电气规则，用三次独立试验的报告判断哪组值得保留。
---

## 第 30 课时｜CTS 完整验收与 Post-CTS 时序收敛 {#l30}

:::note 本课实训
- [跟做 · 读 CCOpt Summary](/lesson/03-59-innovus-lesson28/#topic-5) · [比较三组 Setup 和 Hold](/lesson/03-59-innovus-lesson28/#topic-6)
- 主任务（建议实操 30–40 分钟）：CTS 验收。
- 交付：按 Setup/Hold View 填放行矩阵。
- 跟做范围：把具体修复动作留到案例课。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 86–107 行**　归档本次快照、树、组、Setup/Hold 与几何报告，逐项对照 CTS 交接门禁。报告输出限制不是总违规数，仍要读取按 Analysis View 的总览与覆盖。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 一个模式全绿，为什么还不能说建树后时序通过？
模式描述芯片在做什么，分析角描述在什么环境下工作。把模式和环境组合为视图，再明确每个视图要检查建立、保持还是两者。先列应查清单，再填结果。
:::

:::goal 从预期检查清单找出缺失视图，并抽查一条真实时钟路径。
:::

### 一、CTS 验收到底验收什么？

> **一句话说清这一课**：CTS 跑完不算完，得**逐项验收**才能交给布线。这一课给你一张验收清单：时钟模型对不对（真实传播时钟）、树和 Sink 全不全、Setup/Hold 过不过、DRV 有没有、多视图都看了没、门控/派生时钟有没有漏、物理合法性还保不保。

打个比方：这就像装修完工的「验收单」——不是看一眼觉得还行就签字，而是**逐条打钩**：水管通没通、水压够不够、有没有漏水、插座有没有电、图纸和实际一不一样。缺一条都不签。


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

**本课直接读上次运行的日志和数据库。** 如果已经完成完整 CCOpt，通常无需再连续做一次相同目标的 Setup 优化。若确实需要比较两条路线，分别从相同的 Pre-CTS 基线启动。先核对传播时钟，再解读时序结果。

:::term Propagated Clock | 传播时钟
CTS 之后时钟沿真实路径传播、有实际延迟的模型。应当传播的物理时钟若仍是 ideal，先确认报告视图和传播设置。虚拟时钟等按项目约束另查。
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
# 列出当前约束中的时钟及其定义。
report_clocks
# 查看当前 MMMC 配置
# 列出分析视图及 Setup/Hold 使用状态。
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
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/postcts_clock_trees.rpt
# 每个 Skew Group 的插入延迟和偏差
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/postcts_skew_groups.rpt
# 打开 Clock Tree Debugger
# 打开 Clock Tree Debugger 核对时钟树。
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

**跟做提示**　先用项目清单列出应跑的视图和检查类型，再逐份核对报告头、时钟传播状态与路径数。遇到空结果时先查对象和模式，不要把空白填成零。

:::fig stage3-l28-4.png | 图 4：Launch Clock、Data Path、Capture Clock 一起决定 Setup Slack。
:::

Setup 检查关注数据是否能在捕获寄存器的采样边沿之前到达。CTS 后真实 Clock Skew 会进入时序计算，因此某些路径可能比 Pre-CTS 更差。

#### 5.1 从 Summary 看时序在哪一步变化

接着[第 29 课的三次独立运行](/lesson/03-58-innovus-lesson27/#topic-17)。先打开 B 组日志，固定同一 Setup 视图和时间单位。**先沿一列追同一组，再横着看同一阶段谁最紧。** 日志中的列可能是 reg2reg、reg2cg、in2reg 等路径组，不能直接把它们当成 HCLK、FCLK 这样的时钟名。

:::fig ccopt-summary-trace.svg | B 组单次运行的教学数据。纵轴是最差 Setup 余量，单位 ps。虚线为零。阶段名称做了简化，原始日志以本机输出为准。
:::

| 本轮阶段 | reg2reg | reg2cg | 先问什么 |
|---|---:|---:|---|
| Clustering | −120 | −48 | 初步分组后，哪些下游最紧？ |
| Useful Skew Optimization | +12 | −8 | 调整时钟后，门控路径是否仍有缺口？ |
| Implementation | −26 | −15 | 实现树和布线后，哪一段延迟变了？ |
| Optimization | +18 | +9 | 末轮优化后，最紧的组换了吗？ |

可以把前两行看成“搭树并分配时间”，后两行看成“落实到物理实现，再复查和修正”。Implementation 可能包括驱动调整、实际放置和时钟布线。只看阶段名无法断定是哪一步造成变化。

**练习。** reg2reg 从 +12 变为 −26，回退 38 ps。先确认两行指的是不是同一个起点、终点和时钟沿。若端点相同，对比发射时钟、捕获时钟、数据单元和网络延迟，查是否发生绕线、增载或时钟调整。若端点不同，分别追踪两条路径，不能宣称某根线多了 38 ps。最后 reg2reg 回到 +18，而 reg2cg 只剩 +9，要把门控路径列为复查对象。

#### 5.2 生成最终 Setup 报告

```tcl
# 先看建立时间：展开各个已启用的建立视图，报告目录按运行隔离
timeDesign -postCTS -expandedViews -outDir reports/postcts_setup ;# 核查各个已启用建立视图，报告目录按运行隔离
```

若已经在第 29 课保存了本次报告，直接打开相应目录。Summary 是阶段快照，验收以更新时序后、视图与约束一致的报告为依据。

#### 5.3 重点看哪些字段？

| 字段 | 含义 | 验收关注 |
|---|---|---|
| WNS | Worst Negative Slack，最差负裕量 | 是否满足项目目标 / 预算 |
| TNS | Total Negative Slack，所有负裕量的汇总 | 是否存在大量路径违例 |
| Violating Paths | 违例路径数量 | 是否有未处理的关键路径 |
| Startpoint / Endpoint | 路径起点和终点 | 是否集中在特定模块 / Clock Gate |
| Launch / Capture Clock Path | 发射 / 捕获时钟路径 | Skew、Latency、时钟不确定度是否正确 |
| Data Path Delay | 数据路径延迟 | 逻辑级数、Cell / Net Delay 是否异常 |

#### 5.4 如果 Post-CTS Setup 突然变差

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

#### 6.1 为什么 Setup 变好，Hold 却可能变差？

假设一条同沿单周期路径原来 Setup 差 20 ps，Hold 仅剩 12 ps。让捕获时钟晚 25 ps，假设其他项不变、早晚分析中移动量相同，Setup 变为 +5 ps，Hold 就会变成 −13 ps。再看这只寄存器发往下一级的路径，它也晚出发了。

完整 CCOpt 的 Setup 收益不能保证 Hold 一并过关。工具是否考虑保持风险、是否执行专门的保持修复，取决于版本、活动视图与流程设置。不要从一份 Setup Summary 推断 Hold 已经检查过。也不能把个例里“接近 60%”当作常态。先对齐视图、检查类型和计数口径。例如同一报告中 600 个违例端点除以 1,000 个受检端点才是 60%，不能把导出的最差 600 条路径除以全芯片寄存器数。

```tcl
# 保存修复前的保持报告（用来和修完对比），核对是否覆盖所有必选视图
timeDesign -postCTS -hold -expandedViews -outDir reports/postcts_hold_before ;# 保存修复前的保持报告，检查是否覆盖所有必选视图
```

#### 6.2 在三次独立运行中选一组继续验证

以下是假设的实验记录，沿用上一节 B 组的最终结果。为便于演算，假设 B 组其他 Setup 组都不比 +9 ps 更差。这里的 Setup 和 Hold 各取项目要求视图中的最差余量，两者可能来自不同角和不同路径。

:::fig ccopt-run-tradeoff.svg | 教学数据。绿色表示该项余量非负，橙色表示负余量，不能由系数直接预测这些数值。
:::

| 试验 | 系数 | Setup 最差 | Hold 最差 | Hold 违例端点 | 时钟单元面积相对 A |
|---|---:|---:|---:|---:|---:|
| A | 1.0 | −44 ps | +14 ps | 0 | 基准 |
| B | 1.5 | +9 ps | +4 ps | 0 | +2% |
| C | 2.0 | +16 ps | −31 ps | 24 | +6% |

先假设两种余量都要求至少 0 ps。A 还差 44 ps 的建立时间。C 的 Setup 比 B 多 7 ps，却有 24 个 Hold 违例端点。B 值得先复查。若 Hold 还要求预留 5 ps，B 也差 1 ps。下面可修改验收门槛或输入自己的报告值。控件只按两项余量筛选，不能替代签核。

**没有一组同时过关怎么办？** 先查视图和传播时钟。若违例集中在少数很短的数据支路，评估在独占段增加适量延迟。若很多路径共享同一时钟分支，先比较它们在三个试验中的插入延迟和偏斜，再决定是否收紧可调范围。若三组几乎相同，检查回读值、Useful Skew 是否实际执行，以及[单脚窗口或组约束](/lesson/03-60-innovus-lesson29/#topic-9)是否先到上限。

#### 6.3 单独验证 Hold 修复的代价

先留一份修复前数据库。只有项目允许在当前阶段修复 Hold 且已确认根因时，才在独立副本中执行下段。三组基线对比要用同一阶段的结果。

```tcl
# 在副本里跑保持修复，再复查修复后的余量、TNS 和新增违例
optDesign -postCTS -hold -outDir reports/postcts_hold_fix ;# 在副本中进行保持优化，记录新增和调整的单元
timeDesign -postCTS -hold -expandedViews -outDir reports/postcts_hold_after ;# 复查保持余量、TNS、违例数与新增违例
timeDesign -postCTS -expandedViews -outDir reports/postcts_setup_after ;# 复查建立余量，防止延迟单元吃掉原来的余量
```

**交接时再查四项。** 逐视图记录 WNS、TNS、违例数和对象清单。复查各组 Skew、插入延迟和时钟 DRV。核对面积、功耗和运行时间。检查放置与拥塞，再按项目阶段目标决定保留或回退。下一步[用 CTD 和 Worst Chain 查到具体接收脚](/lesson/03-60-innovus-lesson29/#topic-9)。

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
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postcts_setup_drv
# Clock Tree 统计中包含 Transition Violations
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/postcts_clock_trees_drv.rpt
```

#### 7.2 只修 DRV 的可选操作

```tcl
# 仅在本机 20.10 命令帮助确认支持、且项目 Flow 要求时使用
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postcts_drv_fix
```

如果默认 optDesign 不修 Fanout，项目可能需要在优化流程中启用 setOptMode -fixFanoutLoad true。不要在验收脚本里临时修改全局设置而不记录。

**验收原则** 所有剩余 Clock DRV 都要有明确结论：已修复、项目批准的 Waiver，或有负责人和下一阶段处理计划。不能把未解释的 DRV 直接带入 Route。

### 八、MMMC 覆盖：Setup View 和 Hold View 都要检查

**先看例子**　假设功能和扫描各要做一次建立、一次保持，共四格。拿到两份功能报告和一份扫描建立报告，真正缺的是扫描保持。即使前三格都有正余量，第四格仍是未知。

:::fig stage3-l28-7.png | 图 7：MMMC 验收矩阵示意；真实 View 名称以项目配置为准。
:::

MMMC 的 Analysis View 由 Constraint Mode 和 Delay Corner 组合而成。CTS 验收不能只检查一个 Typical View。

#### 8.1 查看当前分析视图

```tcl
# 列出当前所有分析 view，核对 MMMC 覆盖是否齐全
# 列出分析视图及 Setup/Hold 使用状态。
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
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
# 查看当前时钟定义
# 列出当前约束中的时钟及其定义。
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
# 按所选路径、视图和分析类型生成时序报告。
report_timing -to [get_pins u_icg/EN]
# 查看时序检查覆盖
# 检查时序测试覆盖与未分析项目。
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
# 检查标准单元放置和位置合法性。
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

:::fig stage3-l28-10.png | 图 10：使用 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

- 启动 Innovus 20.10。
- 恢复[第 29 课](/lesson/03-58-innovus-lesson27/#l29)之后、项目批准用于 CTS 验收的 Post-CTS 数据库副本。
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

这张空会话截图只用来找菜单入口。在建树后数据库里打开 Timing 报告，逐项对照活动视图。

### 十五、完整 Tcl：Post-CTS 验收与交接模板

下面模板以报告和验收为主。Hold / DRV 修复部分保留为可选步骤，必须先确认当前使用的是 CCOpt 还是 CCOpt-CTS，并在独立数据库分支中执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Post-CTS Qualification / Route Handoff
# 教学模板：执行前核对本机 man / 项目 Flow
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "postcts_qualification_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save a baseline Post-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_before_qualification.enc"
# 2. Record clocks and MMMC views
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 3. Clock Tree / Skew Group reports
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 4. Post-CTS Setup and DRV report
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_drv"
# 5. Post-CTS Hold report
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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
# 检查标准单元放置和位置合法性。
checkPlace
# 10. Check timing analysis coverage
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
# 11. Open Clock Tree Debugger for visual review
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# 12. Save final reviewed Post-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_qualified.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "POST-CTS QUALIFICATION FINISHED: $run_id"
```

**脚本使用说明** 该模板不会自动执行 Hold Fix 或 DRV Fix。只有确认违例根因、项目 Flow 和数据库备份后，才取消注释相应步骤。若采用完整 ccopt_design，额外 Setup 优化通常不需要；但报告和验收仍然必须完成。

**实机对照 ·** 先核对命令对应的分析阶段，再对照验收矩阵读取每个视图的结果。

:::fig stage3-project-postcts-report-console.png | 《04 innovus项目》原始 Innovus 命令窗口。①查看 timeDesign 的选项。②区分 Post-CTS、Post-Route 和 Pre-CTS。③要报 Hold 时，核对相应的选项。
36,22
71,51
68,36
:::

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

:::pitfall 在 ideal clock 下做验收
**现象**：跑完报告，一切正常，交了。进 route 后时序全乱。

**事实**：如果当前时钟模型还是 **ideal**（`set_clock_latency` 之类还在用理想值），那说明真实的时钟树根本没被用于时序计算——你验的是「假设时钟完美」的情况。

**怎么确认**：查时钟是否 propagated：
```tcl
# 看当前用的是 propagated 还是 ideal
# 读取时钟属性并检查传播状态。
report_clock_property [all_clocks] propagated
```
或者在 `set_analysis_view` / 时序报告里确认 clock 是 propagated。

**后果**　理想时钟模型可能漏掉实际分支到达差。即使理想时钟下 Hold 通过，传播后也要重查，理想模型本身也可能有违例。

**记住**：**验收第一件事是确认「我验的是真实时钟」。**
:::

:::pitfall 只在 setup view 下验，漏了 hold 的快角
**现象**：setup 的 WNS/TNS 都达标，交付。

**事实**　快角常用于保持检查，慢角常用于建立检查。最差条件还与电压、温度、互连和时钟有关，实际要按项目规定的活动视图逐一验证。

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
扫描保持报告存在，但显示没有路径，能勾选通过吗？|先确认该模式是否应有移位路径、时钟是否生效、例外有没有误切。确认确实不适用后记录依据，否则仍属待查。
Post-CTS 为什么必须确认真实用的是 Propagated Clock？|CTS 后的时钟有真实延迟和偏斜，还按 Ideal Clock 看时序会得到偏乐观的结果。
验收时 Setup 全过了，Hold 还要看吗？|要。Setup 看下一拍来得及，Hold 看当前拍守得住，两者独立，必须都查。
为什么验收要看 Setup View 和 Hold View 两套视图？|不同视图对应不同 PVT/RC 条件，Setup 和 Hold 的最差视图可能不是同一个，只查一套会漏。
Clock DRV 里有 Transition / Cap / Fanout 三项，一项过了能代表另外两项也过吗？|不能。三项是独立检查，各自有上限，要逐项清零。
CTS 后为什么还要复查 Placement 合法性？|CTS 和 Hold 修复新插了 Buffer/Delay Cell，可能引入重叠、off-row 或把局部密度推高。
验收发现某个生成时钟下的 Sink 没参与平衡，先查什么？|先查生成时钟定义和它归属的树/Skew Group，确认这些脚是否本来就不该平衡。
门控单元 EN 端的检查没出现在报告里，算通过吗？|不算。要确认门控检查约束和视图是否生效，报告缺项按待查处理。
:::
:::

:::check
- 能列出 CTS 验收的七类项目及各自判据
- 会确认当前时钟模型是 propagated 而不是 ideal
- 能核对每棵树的 sink 数与预期一致（防漏树）
- 能分别核对 Setup 和 Hold 的活动视图并逐项验收
- 会用 PASS / WAIVER / NOT RUN 三种状态如实记录
- 能判断结果属于「可进 route」还是「需返工」
- 能整理出可交接的验收记录（含每项结论与已知风险）
:::
