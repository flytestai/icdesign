---
id: 03-60-innovus-lesson29
no: 63
stage: 3
title: 第 31 课时｜CTS 异常综合排查实战
en: Lesson 29: CTS Debugging Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 复算 Worst Chain 报告里的 9 ps，对照 CCOpt 前后的原路径与当前最差链，在 CTD 区分时钟到达时间和 Setup Slack 着色。
---

## 第 31 课时｜CTS 异常综合排查实战 {#l31}

:::note 本课实训
- [CTD 读图 · 最晚到的接收脚，为什么还有充足余量？](/lesson/03-60-innovus-lesson29/#topic-9)
- 主任务（建议实操 30–40 分钟）：CTS 故障复盘。
- 交付：一次独立选因、证伪、修复或回退。
- 跟做范围：只做一个分支；其余案例供轮换。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**06 段第 20–40 与 84–98 行**　练习纠正报告格式被重复覆盖、视图切换或漏恢复造成的假异常。先复现同一报告，再从布局与路径分量定位真正的单一失败源。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-postcts)
:::

:::scene 某个模式少了一片时钟，先动树还是先查约束？
排错先找到正常和异常结果从哪里开始不同。相同版图只在一套模式出错，就先比较这个模式独有的时钟、选择信号和例外。每次只检验一个猜想。
:::

:::goal 用一个正常点做对照，找出第一处差异并排除一个错误解释。
:::

### 一、CTS 故障排查的正确顺序

> **一句话说清这一课**：CTS 出问题别乱试。这一课给你**排查顺序**和十个真实案例：先看树建全没有（Sink 缺失），再看偏斜和插入延迟，然后看时序、DRV、门控检查、多视图，最后看修复命令为什么失败。按顺序查，别一上来就改参数。

打个比方：家里没水，你会按顺序查——**总阀开了没（树建全没）→ 水表走不走（延迟/偏斜）→ 是不是某根支管堵了（局部 Sink）→ 水压够不够（时序/DRV）**。顺序错了，查半天都在白忙。


**先看例子**　同一批 16 个接收点在功能模式都正常，在扫描模式一起消失。它们共享一个选择器。先看两路输入是否有正确时钟，再看选中哪一路，比逐个改 16 根末端线更有针对性。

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
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/debug_clock_trees.rpt
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/debug_skew_groups.rpt
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/debug_setup
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/debug_hold
# 打开 Clock Tree Debugger 核对时钟树。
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
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/clock_trees_missing_sink.rpt
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/skew_groups_missing_sink.rpt
# 打开 Clock Tree Debugger 核对时钟树。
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
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/skew_debug.rpt
# 打开 Clock Tree Debugger 核对时钟树。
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
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode cluster
# 执行选定模式的 CCOpt 时钟实现流程。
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
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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
# 第 1 行　执行时钟树后优化，具体范围取决于当前模式。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS \
    -outDir reports/setup_after_fix
```

#### 5.2 Hold 违例：数据太早

```tcl
# 报 hold（快角），判断是否需要插 delay buffer
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　给主命令传入 -holdVioData 这一配置项。
optDesign -postCTS -hold \
    -holdVioData reports/hold_vio_data.rpt
# 修复后重新检查
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/hold_after_fix
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/clock_drv_fix
```

#### 6.2 Fanout 需要额外注意

```tcl
# 如果项目要求优化 Fanout Load，
# 应在相关 optDesign 阶段之前按 Flow 设置
# 调整当前阶段优化器设置。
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
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　限定路径的终点对象。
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

**跟做提示**　保存复现条件，选一个丢失点和一个正常点。对照模式、上游单元和约束，写出预期。如果输入端已没有时钟，就沿源头继续查，保留修改前版本。

:::fig stage3-l29-8.png | 图 8：把 Setup / Hold / DRV 按 Mode 和 Corner 做成矩阵。
:::

故障现象：FUNC / SS / RCmax Setup 通过，但 FUNC / FF / RCmin Hold 失败；或只有 Scan Mode 失败。

#### 8.1 先确认活动视图

```tcl
# 列出所有 view，确认是否只有一个 view 失败
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 列出当前约束中的时钟及其定义。
report_clocks
# 检查时序测试覆盖与未分析项目。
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

### 九、Worst Chain · 从最差的一段追到前后两级

**先找星号。** 截图里 `*WNS* 0.009ns` 这一段最紧，但还有 **+9 ps**。如果只看它，可能想把捕获时钟再推迟一点。先问一句，下一级还剩多少时间？

#### 1　Path 是一段，Chain 是相互影响的几段

STA 的一条路径可以从一个寄存器走到下一个寄存器。中间寄存器的时钟一变，前后两段一起受影响。CCOpt 从当前分析范围的最差路径向两侧延伸，串起局部最紧的相邻路径，形成 Worst Chain。沿着数据时序关系读，不必按版图里寄存器的左右位置排序，也不将所有 Slack 相加来给链排名。

:::fig cts-repeat-chain.svg | 高清教学示意。实线表示时序路径，回箭头经过寄存器。看主链两端接的是接口还是反馈环，就能区别四种结构。
:::

| 结构 | 沿数据方向怎么读 | 还要查什么 |
|---|---|---|
| IO Chain | 从输入经若干寄存器到输出 | 两端 I/O 预算和外部参考时钟 |
| Input-to-loop | 从输入进入反馈环 | 调环内一个脚后，回来的路径是否变紧 |
| Loop-to-output | 从反馈环一路到输出 | 环内余量和输出接口同时复查 |
| Looping Chain | 两端受反馈路径限制，或沿链回到已有节点 | 环路中某段借到的时间可能在另一段扣回来 |

图里的环包含寄存器，与组合逻辑环路不同。遇到 `reg2cg` 或 `clock gate above`，先查寄存器到 ICG 使能端的门控检查，再追门控输出带的寄存器。调门控时钟可能一并改变整个分支。路径组描述单段的类型，同一条链可以跨越多个路径组。

:::figset 原图 7、8 · 认出反馈与门控
cts-repeat-loops.png | ① 输入到输出。② 输入进入反馈环。③ 从反馈环到输出。④ 两端都有反馈。|67,8 38,28 29,58 65,86
cts-repeat-gate.png | ① 寄存器送出使能信号。② G 表示门控。③ 继续检查下游时钟接收点。|49,51 62,17 71,59
:::

#### 2　按同一行把 9 ps 算回来

:::fig cts-repeat-wns.svg | 按报告可辨字段重排，保留原始符号。先读路径类型和 Slack，再用四个延迟字段复算。图中数值统一换成 ps。
:::

:::figset 原图 11 · 找到最紧一段和相邻的门控
cts-repeat-report.png | ① 上方出现 launch no clock。② 星号标记本次最紧的一段。③ 下方出现 clock gate above。|27,11 11,74 15,87
:::

| 报告字段 | 沿星号附近怎么查 |
|---|---|
| Slack / Path group | 星号这一条从 Q 到 E，属于 reg2cg。先看检查类型，不能把 E 当作普通寄存器 D |
| Location / Distance | Location 是时钟脚的版图坐标。Distance 为本段沿途各段距离的累计值，图中约 414.810 µm。它不同于两个坐标间的直线距离 |
| Delays | Launch 0.022 ns，Datapath 0.634 ns，Capture −0.081 ns，Adjust 0.746 ns。保留负号 |
| Slew | 核对接收脚在发射和捕获条件下的转换时间。不要把它当作路径总延迟 |
| Constraint / Chosen | 一个表示允许的范围，一个表示调度期望的范围。截图中写的是 unknown，无法从这里确定还能借多少时间 |

把这条记录换成 ps，按该行的符号复算 **746 + (−81) − 22 − 634 = +9 ps**。这里只是对账。Adjust 是这行给出的调整量，不能直接当作时钟周期。要知道具体的时钟边沿、门控要求和不确定性，需回到同一视图的完整 STA 报告。

**两个容易看错的地方。** 这份图里时钟延迟有非零值，不能凭窗口未知就认定它处于 Pre-CTS。图首端口附近的 `launch no clock` 要回查端口用途、参考时钟和约束覆盖。仅凭信号名也不能决定设为 false path。

#### 3　先保存当前报告，再找历史报告

已有工程可在系统终端用 `innovus -init testcase.tcl` 载入自己的实验副本。先确认工具有对应的 CCOpt 数据、活动视图和时序条件。无工具时直接用上图完成复算。以下是传统界面 19.10 的写法，每个试验用独立目录。

```tcl
# 先建报告目录，再输出时钟树和偏斜组报告
file mkdir reports ;# 在本次运行目录下准备报告目录
report_ccopt_worst_chain ;# 先看当前最差链，传统界面这个版本默认看 Setup
report_ccopt_worst_chain -check_type setup -file reports/chain_setup.rpt ;# 保存建立检查对应的链
report_ccopt_worst_chain -check_type hold -file reports/chain_hold.rpt ;# 启用保持视图后单独输出，勿假定两条链相同
```

**怎么找当时为什么调不动？** 当前命令只能反映当前状态。在原始 CCOpt 日志中找最后一次 Skew Adjustment 后、下一轮 Clustering 前的链报告（若该阶段有输出），同时记录视图、检查类型、星号路径和两边余量。重跑后若最差链换了，既要跟踪原路径，也要查新出现的最差路径。

**练习**　如果中段 Setup 差 100 ps，捕获脚最多能晚 80 ps，发射脚又不能提前，单靠调时钟还差多少？答案是 20 ps。若报告只写 unknown，连 80 ps 这个前提都没有，应先补齐证据。回到[第 29 课拖动窗口](/lesson/03-58-innovus-lesson27/#topic-11)验证。

参考 [Innovus 19.10 命令手册第 544 页](https://studylib.net/doc/26271566/innovustcr) 和 [Innovus 22.12 用户指南的 Worst Chain Reporting](https://studylib.net/doc/28620013/ugcom)。

#### 4　完整 CCOpt 做完后，原来的最差链去哪了？

回到[第 30 课 B 组教学数据](/lesson/03-59-innovus-lesson28/#topic-5)。假设起初最紧的是 HCLK 下两只寄存器之间的路径，末轮最紧的变成门控检查。优先确认两份报告的视图、路径组过滤、检查类型和时钟沿一致。组名变化只能提示要换检查对象，不能据此推断原路径已通过。

1. **先找原路径。** 按优化前保存的起点、终点和视图重新报告，比较 Slack、Launch、Capture 和数据延迟。若对象改名或消失，先核对网表映射与时序例外。
2. **再找当前最紧的链。** 在上面的当前报告中找星号路径。与 STA 最差路径对照，范围不同就先解释差异。CCOpt 完成后也可能有窗口字段未提供，不要把 unknown 补成 0。
3. **最后看相邻段。** 检查这次调节有没有挤掉上游 Setup、下游 Setup 或本段 Hold 的余量。若端点属于门控分支，把使能检查和它带的寄存器一起带回报告。

#### 5　CTD 的树高低不齐，如何判断好坏？

:::fig ccopt-ctd-key.svg | CTD 读图练习，按教学数据绘制。三只脚属于同一棵 HCLK 树，纵向表示插入延迟，填色表示示例 Setup 余量。色阶只适用于本图。
:::

在 GUI 的 Clock 菜单打开 CCOpt Clock Tree Debugger。传统界面也可用下面的命令。先选定需要检查的树、平衡组和视图，确保对应时序已更新。

```tcl
# 打开时钟树调试窗口：传统界面用命令，Common UI 从菜单进
ctd_win ;# 传统界面打开时钟树调试窗口，使用 Common UI 时从菜单进入
```

| 操作 | 回答的问题 | 本图的读数 |
|---|---|---|
| 用 Latency 纵轴找最晚脚 | 时钟走到哪里最久？ | C 为 520 ps |
| 在 Color by 中找 Setup Slack，打开 Key 图例 | 哪只脚关联的建立余量最小？ | B 为 +9 ps，C 却有 +72 ps |
| 选中 B，联动布局与时序报告 | B 为什么最紧？ | 查是数据慢、捕获早，还是门控检查在限制它 |
| 换到保持检查，并回读组报告 | 同一调整是否伤到短路径或其他组？ | 这张 Setup 图没有 Hold 数据，必须另外查 |

如果图中三只脚就是该组全部有效接收点，且统计口径相同，组内极差为 520 − 380 = 140 ps。它不能代替某条数据路径的 Local Skew。即使三只脚的 Setup 都通过，也要对照组目标、时钟边沿、负载和 Hold 结果。

**换到 FCLK、SWCLKTCK、TRACECLKIN 再查一次。** 固定相同色阶再比较颜色。深浅由 Key 的数值范围决定，颜色一致可能只是落在同一档。若本机没有对应着色选项，沿树定位接收脚，再用 STA 报告读余量。窗口入口和着色功能可查 [Innovus 22.12 用户指南的 Clock Tree Debugger 章节](https://studylib.net/doc/28620013/ugcom)。

**面试追问**　“用了 Useful Skew，还看 Skew 吗？”我会先按视图看 Setup、Hold 和关键路径，再查偏斜与插入延迟是否符合组目标。若一段时钟故意晚到，我会说明哪条路径获益、相邻路径付出多少，以及怎样验证门控和电气规则。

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

:::fig stage3-l29-11.png | 图 11：使用 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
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

这张空会话截图只用来找菜单入口。在出现异常的模式下打开调试窗口，用正常分支对照故障分支。

### 十四、完整 Tcl：CTS 异常诊断与可选修复模板

该脚本默认只生成报告，不会自动修改时钟树或插入 Buffer。修复命令全部保留为注释，必须确认根因、流程和备份后再选择执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# CTS Debug / Diagnosis / Optional Repair
# 教学模板：命令选项以本机 man 和项目 Flow 为准
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "cts_debug_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save the original database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/before_debug.enc"
# 2. Clock / MMMC baseline
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 检查时序测试覆盖与未分析项目。
report_analysis_coverage
# 3. Clock Tree / Skew Group
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 4. Setup / Hold
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 5. Open Clock Tree Debugger
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# 6. Current worst chain after CCOpt
# This is the current worst chain, not a historical log snapshot.
# 第 1 行　追踪当前报告条件下最差的时钟链。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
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
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/after_debug_review.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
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
换一个视图问题就消失，能断定原先是工具错误吗？|不能。视图切换可能改变时钟或有效时序弧。回到出错视图，只改一个可验证的条件，观察问题能否稳定重现。
CTS 出问题，第一步先查什么？|先查时钟树有没有建完整：所有该参与的 Sink 是否都在树里、Skew Group 成员对不对，再往延迟、时序、DRV 方向查。
发现部分 Sink 不在时钟树里，最可能的原因有哪些？|时钟定义或生成时钟没覆盖到、Sink 被当成普通数据脚、被 dont_touch/约束排除、或者门控后分支没被识别。
Clock Skew 突然变大，先看哪一类原因？|先看是不是新加了负载、某支路换了小驱动或绕了远路，再看是否有 ECO 改了共享上游。
Insertion Delay 过大，和 Skew 过大的修法一样吗？|不一样。延迟过大是整条路径都慢，要减级数/换驱动/走高层；Skew 大是两边不平衡，要针对不平衡的分支处理。
Post-CTS 出现 DRV 违例，为什么不能直接放宽上限？|放宽上限只是掩盖问题，真实布线时边沿和电容照样会拖慢时序，应该换驱动、插缓冲或缩短线长。
为什么同一个设计只有某个 MMMC Mode / Corner 失败？|不同模式/角的时钟关系、约束和延迟不同，要查该视图专属的约束、活动波形和 RC 条件。
修复命令执行失败，该看什么？|先读 Failed Reason 和日志：常见是找不到合法位置、目标对象被锁定、或约束冲突，按原因处理而不是反复重跑。
CTS 修复的闭环应该包含哪几步？|定位（哪个 Sink/哪条路径）→ 假设原因 → 只改一个因素 → 同条件重跑 → 对比报告并留证据。
:::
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

### 综合练习：同一条路径的两种失败方式

从[第 28 课](/lesson/03-57-innovus-lesson26/#l28)拿一份可重现报告，锁定同一快照和活动 View。先复核源端和目的端，必要时重新生成 Full Clock 路径，再定位共有分支与受影响的 Sink。

:::fig stage3-project-timing-debug-window.png | 真实 Innovus 调试窗口。①核对当前设计。②对齐 View 和报表范围。③选中路径。④返回版图定位同一坐标。
28,24
71,47
65,82
21,37
:::

| 教学情景 | 同口径证据 | 决策 |
|---|---|---|
| A · 单条分支绕行 | Net Delay 增加 75 ps，缓冲级数保持一致，长段沿 Macro 绕行 | 检查约束和实际走线；只试一个局部动作，复查同分支和邻近信号 |
| B · 多组共享节点受影响 | 目标树 Skew 改善 25 ps，扫描 Hold WNS 从 +11 ps 变为 −9 ps | 回到前一基线；比较共享路径与时钟到达时间后再挑调整点 |
| C · 报告来自旧活动视图 | 端点相同，但分析 View 或 Propagated 状态变了 | 先重出同版同 View 的报告，重新确定是否存在退化 |

写下改动点、受影响的 Clock/Skew Group、目标、实际值、后续动作和回退结论。CTS 路径的变更还要复查 DRV、Setup/Hold 和报告覆盖率。保存可恢复的前后两份证据，供第 32 课验收。
