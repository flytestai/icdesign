---
id: 03-60-innovus-lesson29
no: 63
stage: 3
title: 第 31 课时｜CTS 异常综合排查实战
en: Lesson 29: CTS Debugging Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 真正的 Debug 不是看到报错就直接改命令，而是先判断问题属于哪一类。
---

## 第 31 课时｜CTS 异常综合排查实战 {#l31}

:::goal 能按「先判断问题属于哪一类，再动手」的顺序排查 CTS 故障，而不是看到报错就改命令；能区分「树没建全」「skew 突然变大」「latency 过长」「时序违例」「DRV」「gating 违例」六类问题的各自特征与排查入口；能判断 latency 过长是 net delay 大还是 cell delay 大，两条路修法完全不同；能说清只有一个 MMMC view 失败时该怎么查（通常是约束或库的问题，不是树的问题）。
:::
:::scene 这一课是「病例集」。前面所有课讲的是正常情况下应该怎样，这一课讲不正常时怎么查。**核心方法论只有一条：先判断问题属于哪一类，再动手。** 新人最常见的错误是看到报错就去改命令，改完更糟，然后再改回去——来回折腾几小时，问题还在。这一课给你八类典型故障的排查路径。
:::

### 一、CTS 故障排查的正确顺序

:::fig stage3-l29-1.png | 图 1：先分类、再定位、再修复、最后复验的 Debug 闭环。
:::

真正的 Debug 不是看到报错就直接改命令，而是先判断问题属于哪一类。

| 类别 | 常见现象 | 第一份证据 |
|---|---|---|
| Clock Tree 结构 | Clock Tree 缺失、Sink 数量不对、树枝异常 | report_ccopt_clock_trees / CTD |
| Skew / Insertion Delay | Skew 过大、Max ID 异常 | report_ccopt_skew_groups / CTD |
| Setup / Hold | WNS / TNS 变差、违例数量增加 | timeDesign -postCTS / -hold |
| Clock DRV | Transition / Cap / Fanout 违规 | Timing DRV / Clock Tree Report |
| MMMC / SDC | 只有一个 Mode / Corner 失败 | report_analysis_views / report_clocks |
| CCOpt 内部优化 | 目标未满足、Worst Chain 受限 | innovus.log / report_ccopt_worst_chain |

#### 1.1 先做只读诊断

```tcl
# 先生成报告，不先修改数据库
report_clocks
report_analysis_views
report_ccopt_clock_trees \
    -file reports/debug_clock_trees.rpt
report_ccopt_skew_groups \
    -file reports/debug_skew_groups.rpt
timeDesign -postCTS \
    -outDir reports/debug_setup
timeDesign -postCTS -hold \
    -outDir reports/debug_hold
gui_ctd_open
```

#### 1.2 Debug 的五个原则

- 先保存数据库副本，不在唯一结果库上试错。
- 先确认活动 MMMC View 和约束，再看数字。
- 先定位最差 Sink / Path / Chain，再选择修复命令。
- 一次只改一个主要变量，避免多个改动互相掩盖。
- 每次修复后重新跑 Setup / Hold / DRV，并比较 QoR。

**工程经验** 如果报告口径、数据库版本或活动 View 不一致，优化前后的数字不能直接比较。

:::term Cell Delay | 单元延迟
信号穿过 buffer / inverter 内部所需的延迟。级数越多、驱动越弱，cell delay 累积越大。
:::

:::term Wire Delay | 线延迟
信号沿金属线传输的延迟，由电阻和电容决定（RC delay）。线越长、层越窄，wire delay 越大。
:::

:::term Gating Check Violation | 门控时序违例
门控单元 EN 端相对时钟的 setup/hold 不满足，可能导致时钟被切出半截脉冲（毛刺）。
:::

### 二、案例一：Clock Tree 没有完整建立，部分 Sink 缺失

:::fig stage3-l29-2.png | 图 2：示意一个时钟分支没有覆盖预期 Sink。
:::

故障现象：RTL / 网表中存在寄存器，但 Clock Tree Report 中对应 Sink 数量不符合预期，或者某个时钟树分支没有继续展开。

#### 2.1 先检查报告

```tcl
# 查所有时钟树的 sink 数、latency、skew，先确认树建全了
report_ccopt_clock_trees \
    -file reports/clock_trees_missing_sink.rpt
report_ccopt_skew_groups \
    -file reports/skew_groups_missing_sink.rpt
gui_ctd_open
```

#### 2.2 常见根因

| 可能根因 | 检查方向 |
|---|---|
| Clock 没有定义或 Generated Clock 关系不完整 | report_clocks、SDC、Master / Source Pin |
| Sink Pin 被 Stop / Ignore / Exclude 处理 | CCOpt Spec、sink_type、特殊 Pin 列表 |
| Case Analysis 使某个 Mux 分支在当前 Mode 不活动 | Constraint Mode、set_case_analysis |
| Clock Gate / Divider / Macro Clock Pin 模型不正确 | 网表连接、Liberty、LEF、时钟传播定义 |
| 设计层级或 Power Domain 边界有问题 | Hierarchical Clock、Power Domain Crossing、特殊时钟单元 |

#### 2.3 修复原则

- 先确认该 Sink 在当前 Mode 下是否应该被时钟驱动。
- 如果是约束错误，先修正 SDC / MMMC，不要直接强制添加 Sink。
- 如果是 Stop / Ignore / Exclude 配置错误，修正 Pin Type 后重新生成 Spec。
- 如果是 ICG / Divider / Macro 模型问题，先修复库或连接定义，再重新执行 CTS。

**不要做** 不要仅为让 Sink 数量看起来正确，就把所有缺失 Pin 强行加入同一个 Skew Group。

### 三、案例二：Clock Skew 突然变大

:::fig stage3-l29-3.png | 图 3：比较 Min ID 和 Max ID 两条路径，找出异常分支。
:::

故障现象：原本 Skew 为 50 ps，修改 CTS 配置后突然变成 180 ps。

#### 3.1 先查看 Skew Group

```tcl
# 按 group 查 skew，定位是哪个组不达标
report_ccopt_skew_groups \
    -file reports/skew_debug.rpt
gui_ctd_open
```

#### 3.2 定位步骤

- 找到 Skew 最大的 Skew Group。
- 记录 Min Insertion Delay Sink 和 Max Insertion Delay Sink。
- 在 CTD 中分别高亮两条 Root-to-Sink Clock Path。
- 比较 Buffer / Inverter 级数、Cell Delay 和 Wire Delay。
- 检查两条路径是否跨越 Macro、Blockage、Power Domain 或不同物理区域。
- 检查该 Group 是否与其他 Skew Group 共享时钟节点。

#### 3.3 常见根因和处理

| 根因 | 处理方向 |
|---|---|
| 单个分支 Wire Delay 很大 | 检查绕线、金属层、NDR、拥塞和物理位置 |
| 单元级数或驱动不合理 | 检查 Buffer / Inverter 选择、Slew、Fanout |
| 共享 Sink / Shared Clock Node | 检查 Skew Group 之间的约束冲突和重要性 |
| Mux / Case Analysis 错误 | 逐个 Mode 检查活动时钟分支 |
| Skew Target 设定不合理 | 回到项目时序目标，不用放宽目标掩盖根因 |

**验收** 修复后不仅要确认目标 Group 的 Skew，还要检查共享节点影响到的其他 Skew Group。

### 四、案例三：Clock Insertion Delay 过大

:::fig stage3-l29-4.png | 图 4：分别检查 Cell Delay 主导和 Wire Delay 主导两类问题。
:::

故障现象：某个 Clock Sink 的 Insertion Delay 达到 1.2 ns，明显高于同组其他 Sink。

#### 4.1 先区分 Cell Delay 和 Wire Delay

| 类型 | 典型现象 | 排查方向 |
|---|---|---|
| Cell Delay 主导 | Buffer / Inverter 级数多、输入 Slew 慢 | 单元驱动、级数、输入 Slew、负载 |
| Wire Delay 主导 | 长线、绕行、跨区连接 | 物理距离、层资源、NDR、Via、Congestion |

#### 4.2 用 Cluster Mode 检查初始树结构

```tcl
# 仅在 Pre-CTS 数据库副本上做诊断
# Cluster 阶段进行 DRV Buffering，不做完整 Skew Balancing
set_ccopt_property balance_mode cluster
ccopt_design
```

Cluster 阶段适合先检查最大 Insertion Delay 路径是否合理，尤其是 Floorplan 有狭窄通道、Blockage、Power Domain 或复杂时钟单元时。正式执行前需确认当前 20.10 Flow 和本机命令帮助。

#### 4.3 处理方向

- 若 Cell Delay 大：检查 CTS Cell List、Slew 和负载，评估是否需要调整单元或层级。
- 若 Wire Delay 大：检查主干和末端路由规则、Macro 通道、PG Stripe 和局部拥塞。
- 若 Divider / Clock Gate 被固定或无法移动：检查实例状态和项目 Flow，不要直接破坏固定约束。
- 若多个 Skew Group 共享 Sink：检查平衡目标冲突。

**重要** Cluster 结果用于结构和 DRV 诊断，不代表完整 Skew Balance / Timing Optimization 已完成。

### 五、案例四、五：Post-CTS Setup / Hold 违例

:::fig stage3-l29-5.png | 图 5：Setup 数据太晚，Hold 数据太早；两类问题的修复方向不同。
:::

#### 5.1 Setup 违例：数据太晚

```tcl
# 报 setup（慢角），看违例路径分布
timeDesign -postCTS \
    -outDir reports/setup_before_fix
```

排查顺序：

- 确认当前使用 Propagated Clock。
- 检查最差 Startpoint / Endpoint 和 Path Group。
- 检查 Launch / Capture Clock Path 的 Arrival / Skew。
- 检查 Data Path 的 Cell Delay、Net Delay 和逻辑级数。
- 若负裕量集中在 ICG 端点，检查 Clock Gating Check 和 EN Fan-in Path。
- 若使用 CCOpt-CTS 且项目 Flow 要求 Setup 修复，评估 optDesign -postCTS。

```tcl
# 仅用于 CCOpt-CTS 或项目规定的 Post-CTS Setup 修复流程
optDesign -postCTS \
    -outDir reports/setup_after_fix
```

#### 5.2 Hold 违例：数据太早

```tcl
# 报 hold（快角），判断是否需要插 delay buffer
timeDesign -postCTS -hold \
    -outDir reports/hold_before_fix
```

Hold 违例常见原因：

- 数据路径太短，组合逻辑级数少。
- Capture Clock 比 Launch Clock 更早到达。
- Fast Corner / RCmin 下数据延迟更小。
- Hold Uncertainty 设定过大或约束不一致。
- CTS 后真实 Clock Skew 暴露了 Pre-CTS 看不到的问题。

```tcl
# 在项目允许的 Post-CTS Hold Fix 流程中使用
optDesign -postCTS -hold \
    -holdVioData reports/hold_vio_data.rpt
# 修复后重新检查
timeDesign -postCTS -hold \
    -outDir reports/hold_after_fix
timeDesign -postCTS \
    -outDir reports/setup_after_hold_fix
```

**Hold 修复重点** Cadence 文档建议检查 Hold Uncertainty 是否真实；过大的 Hold Uncertainty 可能导致插入大量 Buffer。Hold Fix 后必须重新检查 Setup。

#### 5.3 如何判断修复失败原因

holdVioData 报告可以显示为什么某些违例没有被修复，例如：

| Failed Reason | 含义 |
|---|---|
| NoLegalLoc | 找不到合法位置进行 Resize / Buffer 插入 |
| LocalSetupWNSDegradation | 该修改会恶化局部 Setup WNS |
| NetDrvFailed | 该修改会导致 Transition / Cap DRV 变差 |
| SetupTNSDegradation | 该修改会恶化 Setup TNS |
| NoCellSelected | 没有可选单元，可能受到 dont_touch 等约束限制 |
| HoldSlackDegraded | 该修改反而让 Hold Slack 变差 |
| TooBigToFixByResize | 违例过大，不能仅靠 Resize 修复 |

以上 Failed Reason 依据 Innovus 19.11 用户指南示例；20.10 补丁和输出文本可能有差异。

### 六、案例六：Clock DRV 违例——Transition / Cap / Fanout

:::fig stage3-l29-6.png | 图 6：三种 DRV 分别对应边沿太慢、负载太大和扇出太多。
:::

时序 Slack 通过，不代表电气规则已经通过。

| DRV | 常见原因 | 检查方法 |
|---|---|---|
| Max Transition | 驱动不足、线太长、负载太大 | 查看 Pin / Net Transition、Buffer 输入 Slew |
| Max Capacitance | Wire Cap + Sink Pin Cap 超限 | 查看 Net Cap、Pin Cap、物理线长 |
| Max Fanout | 一个 Driver 驱动过多负载 | 查看 Fanout、Clock Tree Level、Buffer 分支 |

#### 6.1 只修 DRV

```tcl
# 仅执行 DRV 修复
optDesign -postCTS -drv \
    -outDir reports/clock_drv_fix
```

#### 6.2 Fanout 需要额外注意

```tcl
# 如果项目要求优化 Fanout Load，
# 应在相关 optDesign 阶段之前按 Flow 设置
setOptMode -fixFanoutLoad true
```

Cadence 19.11 用户指南说明，默认 optDesign 不修 Fanout Violations；如需修复，应在相应优化流程中启用 fixFanoutLoad。

**注意** 不要把 DRV 修复当作 Skew 修复。修复后仍要重新生成 Skew Group 报告、Setup / Hold 报告。

### 七、案例七：Clock Gating Check 违例

:::fig stage3-l29-7.png | 图 7：ICG 的 EN 是控制数据端，GCLK 才是门控时钟输出。
:::

故障现象：Post-CTS 后一批 Clock Gating Setup / Hold 端点出现负裕量。

#### 7.1 先检查 ICG 的三类连接

| 端口 | 含义 | 检查内容 |
|---|---|---|
| CLK / CK | 时钟输入 | 是否连接到正确 Master Clock |
| EN / E / TE | 门控控制端 | 是否满足 Gating Setup / Hold，控制路径是否正确 |
| GCLK / Q | 门控时钟输出 | 下游时钟是否正确传播，Sink 是否正确归组 |

#### 7.2 检查控制端 Timing

```tcl
# 示例：替换为实际 ICG 实例和 Liberty Pin 名称
report_timing \
    -to [get_pins u_icg/EN]
```

#### 7.3 常见根因

- ICG Liberty 缺少或错误定义 gating timing arcs。
- EN Fan-in Register 到 EN 的数据路径太慢。
- CTS 后真实 Clock Arrival 改变，Gating Setup / Hold 变差。
- 不同 Mode 下 ICG / Test Enable / Case Analysis 约束不正确。
- 把 EN 错误地当成普通 Clock Sink 进行平衡。

**重要** EN 是控制数据端，不是普通 CTS Clock Sink。不要把 ICG 的 EN Pin 放进普通 Clock Skew Group 来解决 Gating Check。

### 八、案例八：只有一个 MMMC Mode / Corner 失败

:::fig stage3-l29-8.png | 图 8：把 Setup / Hold / DRV 按 Mode 和 Corner 做成矩阵。
:::

故障现象：FUNC / SS / RCmax Setup 通过，但 FUNC / FF / RCmin Hold 失败；或只有 Scan Mode 失败。

#### 8.1 先确认活动视图

```tcl
# 列出所有 view，确认是否只有一个 view 失败
report_analysis_views
report_clocks
report_analysis_coverage
```

#### 8.2 按矩阵排查

| 失败范围 | 优先检查 |
|---|---|
| 只有 Fast / RCmin Hold 失败 | 短数据路径、Hold Uncertainty、Early Clock、Clock Skew |
| 只有 Slow / RCmax Setup 失败 | 数据路径延迟、Late Clock、Setup Uncertainty、RC 角 |
| 只有 Scan Mode 失败 | Test Clock、Case Analysis、Scan Enable、Generated Clock |
| 只有某个 Power Mode 失败 | Power Domain、Isolation / Level Shifter、Clock Gate |
| 只有一个 Generated Clock 失败 | Master Clock、Source Pin、Divide / Multiply、Waveform |

必须确认失败是实际设计问题，还是该 View 的 SDC / Case Analysis / Clock Relationship 错误。不能通过错误地 set_false_path 或 set_clock_groups 隐藏真实违例。

### 九、案例九：CCOpt Log 和 Worst Chain 显示优化受限

:::fig stage3-l29-9.png | 图 9：Worst Chain 展示相邻寄存器之间的 Slack 分配和时钟路径。
:::

CCOpt Log 不只是记录命令执行成功或失败。它还包含阶段性 Slack Summary、Warning、Worst Chain 和 Useful Skew 约束信息。

#### 9.1 检查 Log

- 查看 CCOpt 每个阶段的 WNS / TNS Summary。
- 查找 Warning / Error 和无法满足的 Target。
- 检查每次 Skew Adjustment 后的 Worst Chain Report。
- 对比 Chain 中相邻寄存器之间的 Slack 是否均衡。
- 查看 Sink 的 Constraint Window / Chosen Window 是否限制了 Useful Skew。

#### 9.2 生成当前 Worst Chain 报告

```tcl
# CCOpt 完成后查看当前最差时序链
report_ccopt_worst_chain \
    -file reports/worst_chain_current.rpt
```

重要：该命令反映 ccopt_design 完成后的当前 Worst Chain，不等于优化过程中的历史最差链。优化过程中的 Worst Chain 还要从 Log 中查找。

#### 9.3 Worst Chain 中重点看什么？

| 字段 | 意义 |
|---|---|
| Constraint Window | Sink Insertion Delay 允许调整的范围 |
| Chosen Window | Useful Skew 调度希望把 Sink 放入的范围 |
| Slack | 相邻顺序寄存器之间的数据路径 Slack |
| Location | Sink 的物理坐标 |
| Slew | Launch / Capture Clock Pin Transition |
| Delays | Launch Clock、Data Path、Capture Clock Delay |

如果某个 Sink 已经位于 Constraint Window 边界，Useful Skew 可能无法继续向需要的方向移动。这时可能要检查 Insertion Delay Limit、Skew Group 约束，或转向优化 Data Path。

### 十、案例十：修复命令失败，如何读 Failed Reason

不要看到 Hold Fix 没有把所有违例清零，就直接重复运行 optDesign。先看 holdVioData / Log 中的 Failed Reason。

| Failed Reason | 工程含义 | 下一步 |
|---|---|---|
| NoLegalLoc | 没有合法位置插入 / Resize | 检查 Placement、Blockage、Cell Padding、合法位置 |
| LocalSetupWNSDegradation | 修改会伤害局部 Setup WNS | 检查相邻 Setup 路径，选择其他修复点 |
| NetDrvFailed | 修改会恶化 Transition / Cap | 检查驱动、负载和布线寄生 |
| SetupTNSDegradation | 修改会使 Setup TNS 变差 | 评估 Hold / Setup 折中，检查优化目标 |
| NoCellSelected | 没有可用 Cell | 检查 dont_touch、dont_use、Delay Cell List |
| HoldSlackDegraded | 修改后 Hold 反而更差 | 重新定位路径和时钟关系 |
| TooBigToFixByResize | 仅 Resize 无法修复大违例 | 考虑插入 Delay Cell / Buffer 或优化时钟关系 |

**判断原则** 每个 Failed Reason 都是工具拒绝某个具体优化动作的原因，不代表整个设计没有其他可行修复方案。

### 十一、建立可复现的 CTS Debug / Repair 闭环

:::fig stage3-l29-10.png | 图 10：备份、定位、修复、复验、比较、归档。
:::

- 保存当前数据库和运行 Log，记录 Run ID。
- 生成 Clock Tree、Skew Group、Setup、Hold、DRV 和 MMMC 基线报告。
- 选定一个明确的失败对象，例如某个 Sink、某条 Setup Path 或某个 DRV Net。
- 用 CTD / Timing Report / Worst Chain 定位根因。
- 选择一个最小、可解释的修复动作。
- 在独立数据库分支中执行修复。
- 重新跑所有受影响的 Setup / Hold / DRV / Skew Group 检查。
- 比较 QoR，确认没有把问题转移到其他 View 或其他 Skew Group。
- 若结果变差，回滚到原始 Checkpoint。
- 归档脚本、Log、报告和修复结论。

**最重要的习惯** 一次只改一个主要变量。只有这样才能建立可复现、可解释、可回滚的工程 Debug 记录。

### 十二、故障现象与推荐命令速查

| 故障现象 | 首选命令 / 报告 | 可能修复动作 |
|---|---|---|
| Clock Tree 缺 Sink | report_ccopt_clock_trees / report_ccopt_skew_groups / gui_ctd_open | 修正 SDC / Clock Spec / Sink Type |
| Skew 过大 | report_ccopt_skew_groups / gui_ctd_open | 修正根因后重新 CCOpt / 局部 ECO |
| Insertion Delay 过大 | report_ccopt_skew_groups / CTD / Cluster Mode | 检查 Buffer / Wire / Floorplan |
| Setup 违例 | timeDesign -postCTS / report_timing / GTD | 按 Flow 选择 optDesign -postCTS 或完整 CCOpt |
| Hold 违例 | timeDesign -postCTS -hold | optDesign -postCTS -hold |
| DRV 违例 | timeDesign -postCTS / report_ccopt_clock_trees | optDesign -postCTS -drv |
| Fanout 违例 | DRV Report / Fanout Summary | 按 Flow 启用 setOptMode -fixFanoutLoad true |
| Clock Gating Check | report_timing -to ICG/EN | 检查 Liberty、EN Fan-in、Clock Arrival |
| CCOpt 目标未满足 | Log / report_ccopt_worst_chain | 检查 Constraint Window / Shared Group / Trial |
| MMMC 单 View 失败 | report_analysis_views / report_analysis_coverage | 修正对应 Mode / Corner 约束或修复路径 |

### 十三、真实 Innovus 20.10 GUI：菜单定位与操作步骤

:::fig stage3-l29-11.png | 图 11：使用你之前提供的真实 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

- 启动 Innovus 20.10。
- 恢复 CTS Debug 所用的 Pre-CTS 或 Post-CTS 数据库副本，按问题类型选择正确阶段。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 选择目标 Clock Tree / Skew Group，查看树结构和 Insertion Delay Scale。
- 高亮 Min / Max Insertion Delay Sink 或异常 Clock Branch。
- 点击 Timing 菜单，查看 Setup / Hold Timing 报告和 MMMC 视图。
- 点击 Place 菜单，在 Layout View 中定位异常 Buffer、Sink、Macro 或 Blockage。
- 在 Tcl Console 中运行报告命令，并将结果保存到独立 Debug 目录。
- 修复后重新生成报告并保存新的 Checkpoint。

你提供的真实截图没有载入设计，也没有展开 Clock / Timing 下拉菜单，因此只标注真实菜单位置，不伪造运行中的 CTD、Timing 报告或真实版图。

### 十四、完整 Tcl：CTS 异常诊断与可选修复模板

该脚本默认只生成报告，不会自动修改时钟树或插入 Buffer。修复命令全部保留为注释，必须确认根因、流程和备份后再选择执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# CTS Debug / Diagnosis / Optional Repair
# 教学模板：命令选项以本机 man 和项目 Flow 为准
# =========================================================
set run_id "cts_debug_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save the original database
saveDesign "$chk_dir/before_debug.enc"
# 2. Clock / MMMC baseline
report_clocks
report_analysis_views
report_analysis_coverage
# 3. Clock Tree / Skew Group
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 4. Setup / Hold
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 5. Open Clock Tree Debugger
gui_ctd_open
# 6. Current worst chain after CCOpt
# This is the current worst chain, not a historical log snapshot.
report_ccopt_worst_chain \
    -file "$rpt_dir/worst_chain_current.rpt"
# 7. Optional: repair only after confirming root cause
#
# Setup repair:
# optDesign -postCTS \
#     -outDir "$rpt_dir/setup_fix"
#
# Hold repair with detailed failure reasons:
# optDesign -postCTS -hold \
#     -holdVioData "$rpt_dir/hold_vio_data.rpt"
#
# DRV repair:
# optDesign -postCTS -drv \
#     -outDir "$rpt_dir/drv_fix"
#
# Fanout repair setting, if required by project Flow:
# setOptMode -fixFanoutLoad true
# 8. Re-run all affected checks after any physical change
# timeDesign -postCTS \
#     -outDir "$rpt_dir/setup_after"
# timeDesign -postCTS -hold \
#     -outDir "$rpt_dir/hold_after"
# report_ccopt_clock_trees \
#     -file "$rpt_dir/clock_trees_after.rpt"
# report_ccopt_skew_groups \
#     -file "$rpt_dir/skew_groups_after.rpt"
# 9. Save reviewed result
saveDesign "$chk_dir/after_debug_review.enc"
puts "CTS DEBUG REVIEW FINISHED: $run_id"
```

**执行提醒** 完整 CCOpt 和 CCOpt-CTS 的后续优化策略不同。若使用完整 ccopt_design，额外 Setup 优化通常不需要；但 Setup / Hold / DRV 报告仍必须检查。Hold Fix / DRV Fix 只能在独立分支中按项目 Flow 执行。

:::lab 上机练一遍
1. 恢复数据库，记录 Top Name、Run ID、Innovus 20.10 版本和当前阶段（Pre-CTS / Post-CTS）。
2. 保存 before_debug.enc。
3. 运行 report_clocks、report_analysis_views 和 report_analysis_coverage。
4. 生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups 基线报告。
5. 选择一个缺 Sink 或 Sink 数量不符合预期的 Clock Tree，写出可能根因。
6. 选择一个 Skew 超标的 Skew Group，记录 Min / Max Sink 和两条路径。
7. 使用 CTD 高亮最大 / 最小 Insertion Delay 路径。
8. 对一条 Insertion Delay 异常路径分解 Cell Delay 和 Wire Delay。
9. 运行 timeDesign -postCTS，记录 Setup WNS / TNS / 最差路径。
10. 运行 timeDesign -postCTS -hold，记录 Hold WNS / TNS / 最差路径。
11. 检查一条 Clock DRV，判断属于 Transition、Capacitance 还是 Fanout。
12. 检查一个 ICG 的 CLK / EN / GCLK，并确认 EN 端 Gating Check。
13. 检查一个失败 MMMC View，判断问题来自约束还是实际路径。
14. 运行 report_ccopt_worst_chain，阅读 Constraint Window、Chosen Window 和 Slack。
15. 选定一个最小修复动作，在独立分支中执行并保存 Log。
16. 重新跑 Setup / Hold / DRV / Clock Tree / Skew Group 报告。
17. 比较修复前后 QoR，确认没有把问题转移到其他 View / Group。
18. 保存修复数据库、脚本、报告、Log 和 Debug 结论。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | CTS Debug 的正确顺序是什么？ | 确认现象、分类、定位、判断根因、受控修复、重新验收 |
| 2 | Clock Tree 缺 Sink 时为什么不能直接强制加入？ | 要先确认当前 Mode 下该 Sink 是否应该参与时钟追踪 |
| 3 | Skew 过大时先比较哪两条路径？ | Min Insertion Delay 与 Max Insertion Delay Sink 的 Root-to-Sink 路径 |
| 4 | Insertion Delay 过大要区分哪两类延迟？ | Cell Delay 与 Wire Delay |
| 5 | 为什么 Setup 和 Hold 的修复方向不同？ | Setup 是数据太晚；Hold 是数据太早 |
| 6 | optDesign -postCTS -hold -holdVioData 有什么作用？ | 执行 Hold Fix 并输出剩余违例的诊断数据 |
| 7 | NoLegalLoc 通常代表什么？ | 找不到合法位置进行 Resize / Buffer 插入 |
| 8 | NetDrvFailed 通常代表什么？ | 该修复动作会造成 Transition / Cap DRV 恶化 |
| 9 | 为什么 CCOpt 完成后仍要看 Worst Chain？ | 查看当前链级 Slack 分配和 Useful Skew 约束窗口 |
| 10 | report_ccopt_worst_chain 是否显示历史最差链？ | 不是，显示执行时当前最差链；历史信息要查 Log |
| 11 | 为什么 MMMC 只能某一个 View 失败？ | 该 View 的 PVT / RC / Mode / SDC 时钟关系不同 |
| 12 | Clock Gating EN 是不是普通 CTS Sink？ | 不是，它是控制数据端，需做 Gating Setup / Hold 检查 |
| 13 | 为什么 DRV 修复后仍要重新检查 Skew？ | Buffer / Resize / 物理变化可能改变时钟路径和延迟 |
| 14 | 为什么每次只改一个主要变量？ | 方便判断根因、验证效果和回滚 |

:::pitfall 看到报错就改命令，不先归类
**现象**：skew 超标，先改 target_skew；不管用，改 clustering；还不行，加 buffer。折腾一下午，问题还在。

**事实**：不同故障的表象可能一样（都表现为「时序不好」），但根因完全不同。

**正确的第一步是归类**：

| 现象 | 可能归属 |
|---|---|
| 某些 sink 完全没时钟 | 树没建全（漏了 generated clock / 被 stop pin 挡住） |
| skew 突然从 40ps 变 200ps | 某个分支异常（物理距离远 / 负载突变） |
| latency 整体变长 | 拓扑问题或走了低层 |
| 只有时序违例、树指标都好 | 约束或数据路径问题，不是树的问题 |
| 只有一个 view 失败 | 约束、库、或该 view 的设置问题 |

**后果**：不归类就改命令，等于在不知道病因的情况下换药——偶尔碰对，多数时候更糟。

**做法**：**先问「这是哪一类」，再问「这一类怎么查」。**
:::

:::pitfall latency 过大时直接加 buffer
**现象**：insertion delay 2.1ns，要求 1.2ns，第一反应是「树太长，加 buffer 分段」。

**事实**：要区分是 **cell delay 大**还是 **wire delay 大**：

| 哪个大 | 说明 | 修法 |
|---|---|---|
| **cell delay 大** | buffer 级数太多，或驱动太弱 | **减少** buffer / 换强驱动 |
| **wire delay 大** | 线太长，或走了窄层 | 加 buffer 分段 / 换高层 / 优化布点 |

**后果**：如果是 cell delay 大（buffer 已经太多），再加 buffer 只会更糟——级数更多、延迟更大。

**怎么查**：报告里把 cell delay 和 net delay 分开列，看哪一项占大头。
:::

:::pitfall 只有一个 MMMC view 失败，就去改时钟树
**现象**：三个 corner 里两个都过，只有 ff_m40c 的 hold 违例，于是去调整棵树。

**事实**：树是同一棵，两个 view 都好说明树本身没问题。**单个 view 失败通常是那个 view 自己的问题**：
- 该 view 的 sdc 写错了（约束缺失或过严）；
- 该 view 绑定的 lib 不对（用错了工艺角）；
- 该 view 的 uncertainty 设置不合理。

**后果**：为迁就一个可能有错的 view 去改动整棵树，把原本两个正常的 view 弄坏。

**做法**：**先查那个 view 的配置**（sdc、lib、uncertainty），确认配置没错再怀疑树。
:::

:::pitfall sink 数量对不上就去重跑 CTS
**现象**：某棵树应该有 5000 个 sink，报告只有 3200 个，直接重跑。

**事实**：重跑解决不了「为什么少了」这个问题。常见原因：

| 原因 | 怎么查 |
|---|---|
| generated clock 没定义 | 查 SDC 里有没有该时钟 |
| 被 stop pin 挡住 | 查有没有误设 stop pin |
| 该时钟域部分逻辑在别的 block | 正常（不在本 block 范围内） |
| 时钟名拼错，工具没识别 | 查 `get_ccopt_clock_trees` 列表 |

**后果**：不查原因就重跑，跑完还是缺。而且可能误以为「工具不行」而改参数，越改越乱。

**做法**：先跑 `get_ccopt_clock_tree_sinks` 看实际抓到多少，再对照网表预期，找出缺的那部分在哪。
:::

:::quiz
CTS 故障排查的正确第一步是什么？为什么不能直接改命令？| 第一步是判断问题属于哪一类（树没建全 / skew 异常 / latency 过长 / 时序违例 / DRV / gating / 单 view 失败）。因为不同故障表象可能一样但根因完全不同，直接改命令等于不知病因就换药，多数时候会更糟。
latency 过长时，怎么判断是 cell delay 大还是 wire delay 大？两者修法有何不同？| 看报告里 cell delay 和 net delay 各占多少。cell delay 大说明 buffer 级数太多或驱动弱，要减少 buffer 或换强驱动；wire delay 大说明线长或走了窄层，要加 buffer 分段、换高层、优化布点。方向完全相反。
为什么只有单个 MMMC view 失败时，不该去改时钟树？| 因为树是同一棵，其他 view 都好说明树本身没问题。单个 view 失败通常是那个 view 自己的配置问题（sdc 写错、lib 绑错、uncertainty 不合理）。为迁就一个可能有错的 view 改树，会把正常 view 弄坏。
某棵树的 sink 数量比预期少，应该怎么查？| 查四件事：generated clock 有没有定义、有没有误设 stop pin 挡住、该时钟域是否部分在别的 block（正常情况）、时钟名是否拼错导致工具没识别。先跑 get_ccopt_clock_tree_sinks 看实际抓到多少，再对照预期找缺口。
skew 突然从 40ps 变成 200ps，最可能是什么原因？| 某个分支出现异常：可能物理距离突然变远（macro 挪动导致绕线变化）、负载突变、或某个 sink 被错误加入/移出 group。要用 Clock Tree Graph 定位是哪个分支、差多少。
CTS 后 hold 违例，怎么判断要不要插 delay buffer？| 先看违例幅度和分布：个别路径小幅违例可以直接插 delay buffer；大面积违例说明时钟树分配有结构问题，要回头改树。同时要看 setup 余量够不够——插 delay buffer 会消耗 setup。
为什么说「先归类再动手」比「凭经验直接改」更可靠？| 因为后端的故障表象高度相似（都表现为时序不好或指标不达标），凭经验容易误判。归类之后，每一类都有明确的排查入口和修法，路径是确定的。这也是新人快速上手的关键方法。
:::

:::check
- 能说出 CTS 故障排查的第一步是归类，而不是改命令
- 能按现象判断问题属于六类中的哪一类
- 能区分 cell delay 与 wire delay，并说出相反的修法
- 知道单 view 失败应先查该 view 的配置，而不是动树
- 会查 sink 数量缺失的四种原因
- 能判断 skew 突增该从哪个分支查起
- 知道插 delay buffer 修 hold 会消耗 setup 余量
:::

### 十六、本课总结与下一课

- 建立从现象、报告、根因到修复和复验的 CTS Debug 流程。
- 能够检查 Clock Tree 缺 Sink / 漏分支问题。
- 能够使用 CTD 对比 Min / Max Insertion Delay 路径。
- 能够区分 Cell Delay 和 Wire Delay。
- 能够正确区分 Setup、Hold 和 Clock DRV 的修复方法。
- 能够使用 holdVioData 分析 Hold Fix 未修复原因。
- 能够检查 ICG / Generated Clock / MMMC 特殊问题。
- 能够阅读 CCOpt Log 和 report_ccopt_worst_chain。
- 能够建立可复现、可回滚的 CTS 故障排查记录。

下一课：CTS 第 14 / 14 课时 第三十讲：CTS 全流程综合实战与阶段考核——从 Pre-CTS 检查、CCOpt 配置、Clock Tree 建立、Post-CTS Setup / Hold 修复到最终 Route Handoff。将把第 17–29 课的知识串成一个完整项目流程，并完成 CTS 阶段综合验收。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Clock Tree Synthesis：CCOpt Method、Cluster / Trial / Full、Clock Tree Debugger、Worst Chain，pp. 496–521。

2. Cadence Innovus User Guide, Product Version 19.11，Flows—Design Implementation Flow：Reporting after CCOpt、PostCTS Setup / Hold、SDC Constraints，pp. 105–110。

3. Cadence Innovus User Guide, Product Version 19.11，Optimizing Timing：Correcting Violations in PostCTS Mode、Hold Vio Data、Failed Reason，pp. 556–558。

4. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology。课程包含 CCOpt Debug、Log / Worst Chain、Cluster / Trial Mode、CTD 和 QoR 分析。

5. Cadence Support：Debugging DRV Violations: Running CCOpt in Cluster Mode and by Using the Clock Tree Debugger。

版本说明：你的实际软件为 Innovus 20.10。本课命令和属性主要依据公开的 Innovus 19.11 Legacy Tcl 文档；不同 20.10 补丁、项目 UI 模式、SDC / MMMC、PDK 和库文件可能存在差异。执行前请用本机 man ccopt_design、man set_ccopt_property、man timeDesign、man optDesign、man report_ccopt_worst_chain、man report_ccopt_clock_trees、man report_ccopt_skew_groups 核对。

所有 Clock / Sink 名称、时序数值、Failed Reason 示例和修复结果均为教学示例，不代表你的真实设计。正式修复应遵循项目 CTS / Timing Signoff 规范。
:::interview 面试题 · CTS 故障排查
?CTS 故障排查的正确第一步是什么？为什么不能直接改命令？| 第一步是判断问题属于哪一类（树没建全 / skew 异常 / latency 过长 / 时序违例 / DRV / gating / 单 view 失败）。不同故障表象可能一样但根因完全不同，直接改命令等于不知病因就换药。| 追问：新人最常见的错误是什么？答：看到报错就改参数，改完更糟再改回去，折腾几小时问题还在。
latency 过长时，怎么判断是 cell delay 大还是 wire delay 大？| 看报告里 cell delay 和 net delay 各占多少。cell delay 大说明 buffer 级数太多或驱动弱，要减少 buffer 或换强驱动；wire delay 大说明线长或走了窄层，要加 buffer 分段、换高层。| 追问：两者方向的差别？答：一个要减 buffer，一个要加 buffer，完全相反。
为什么只有单个 MMMC view 失败时，不该去改时钟树？| 树是同一棵，其他 view 都好说明树本身没问题。单个 view 失败通常是那个 view 自己的配置问题（sdc 写错、lib 绑错、uncertainty 不合理）。为迁就一个可能有错的 view 改树，会把正常 view 弄坏。| 追问：那该怎么查？答：先查那个 view 的 sdc、lib、uncertainty 设置。
某棵树的 sink 数量比预期少，应该怎么查？| 查四件事：generated clock 有没有定义、有没有误设 stop pin、该时钟域是否部分在别的 block（正常）、时钟名是否拼错。| 追问：怎么快速定位？答：get_ccopt_clock_tree_sinks 看实际抓到多少，对照网表找缺口在哪个子模块。
CTS 后 hold 违例，怎么判断要不要插 delay buffer？| 看违例幅度和分布：个别路径小幅违例可以直接插；大面积违例说明时钟树分配有结构问题，要回头改树。同时要看 setup 余量够不够。| 追问：为什么看 setup 余量？答：插 delay buffer 会消耗 setup。
:::
