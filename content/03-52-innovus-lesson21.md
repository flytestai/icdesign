---
id: 03-52-innovus-lesson21
no: 55
stage: 3
title: 第 23 课时｜Post-CTS 优化与 Hold 修复
en: Lesson 21: Post-CTS Optimization and Hold Fixing
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课 CTS 建好真实时钟树，本课修 hold。除 Hold Buffer 与 Delay Cell 选择外，补充：串扰在什么条件下产生、shielding 为什么用 VSS 且只做主干、clock transition 超标的三步修法、Clock Tree Debugger 与电路图两个视图的分工。
---

## 第 23 课时｜Post-CTS 优化与 Hold 修复 {#l23}

:::goal 能解释为什么 CTS 之后 hold 才第一次成为真问题（时钟从 ideal 变真实）；能说清 hold 违例的本质是「数据来得太早」而不是「太晚」；能判断该用 hold buffer 还是 delay cell，以及各自代价；能说清修 hold 为什么会把 setup 弄坏，以及怎么避免；能按「先修 DRV、再修 hold、回头看 setup」的顺序做 Post-CTS 收敛；能用修复前后的 WNS/TNS/违例数对比判断是否真的变好。
:::
:::scene CTS 建完时钟树，时钟终于变成真实的了：每个触发器的时钟到达时间都不一样。**这时候一个之前一直隐身的敌人出现了——hold 违例。** place 阶段它一直不存在（因为时钟理想），现在突然大面积冒出来。这一课讲清 hold 是怎么来的、怎么修、以及修它为什么又会把 setup 弄坏。
:::

### 一、为什么 CTS 后还要做 Post-CTS Optimization？

:::fig stage3-l21-1.png | 图 1：用赛车和等待区理解 Hold——数据不能太早改变。
:::

上一课 CTS 已经建立了真实时钟树。现在时钟不再是理想的同一时刻到达所有寄存器，而是每个 Clock Sink 都有自己的实际 Arrival Time。

| 优化类别 | 要解决的问题 | 主要命令 |
|---|---|---|
| Setup Optimization | 数据路径最大延迟太大，数据太晚到 | optDesign -postCTS |
| Hold Optimization | 数据路径最小延迟太小，数据太早变化 | optDesign -postCTS -hold |
| DRV Optimization | Max Transition / Max Cap / Fanout 等违规 | optDesign -postCTS -drv |

Hold 修复的直观理解：如果数据像一辆车一样太快到达终点，而接收端的保持窗口还没有结束，就需要在数据路径上增加受控延迟。

**本课核心** Hold 修复不是让所有路径越慢越好，而是在满足 Hold 的同时，尽量不损害 Setup，并控制面积、功耗和拥塞。

:::term Hold Violation | 保持时间违例
数据**来得太早**，在时钟沿之后还继续变化，把本该被采到的值冲掉了。本质是「数据跑得比时钟快」——数据路径太短或时钟路径太长。
:::

:::term Hold Buffer | 保持缓冲器
串在数据路径上用来**增加延迟**的 buffer。让数据到得晚一点，从而满足 hold 要求。它不改变逻辑功能，只是加延迟。
:::

:::term Delay Cell | 延迟单元
专门用来制造延迟的单元，比普通 buffer 的可控性更好（有各种延迟档位）。修 hold 时常用，但面积和漏电比 buffer 大。
:::

### 二、Setup 与 Hold：数据到达时间窗口

:::fig stage3-l21-2.png | 图 2：Setup 窗口在捕获沿之前，Hold 窗口在捕获沿之后。
:::

| 检查 | 要求 | 容易理解的说法 |
|---|---|---|
| Setup | 数据必须在捕获时钟沿之前足够早地稳定 | 不能太晚到 |
| Hold | 数据必须在捕获时钟沿之后继续稳定一段时间 | 不能太早变化 |

#### 2.1 Setup 的简化关系

对于同一周期的寄存器到寄存器路径，可用下面的简化关系理解：

Launch Clock Late + Data Path Late ≤ Capture Clock Early + Period − Setup Time

Setup Slack = Capture Clock Early + Period − Setup Time − Launch Clock Late − Data Path Late

#### 2.2 Hold 的简化关系

Hold 检查比较早到达的数据与较晚到达的捕获时钟：

Launch Clock Early + Data Path Early ≥ Capture Clock Late + Hold Time

Hold Slack = Launch Clock Early + Data Path Early − Capture Clock Late − Hold Time

**公式适用范围** 以上是帮助理解的简化单周期公式。真实 Innovus STA 还会考虑 early / late library、OCV / AOCV、CPPR、Clock Uncertainty、时钟关系和多周期约束。

### 三、Clock Skew 为什么会造成 Hold Violation？

:::fig stage3-l21-3.png | 图 3：捕获时钟晚到 120 ps 的简化示例。
:::

本课沿用上一课的符号约定：

Skew = Capture Clock Arrival − Launch Clock Arrival

| Skew 情况 | Setup 常见影响 | Hold 常见影响 |
|---|---|---|
| Capture Clock 较晚（正 Skew） | 通常有利于 Setup | 通常不利于 Hold |
| Capture Clock 较早（负 Skew） | 通常不利于 Setup | 通常有利于 Hold |

原因：Hold 检查使用 Launch Clock Early 和 Capture Clock Late。Capture Clock 越晚，右侧的 Hold Required Time 越大，数据路径就需要提供更多最小延迟。

**记忆方法** 捕获时钟晚到，Setup 可能更宽松，但 Hold 可能更严格。不要只看 Skew 的正负号，要先确认报告采用的定义。

### 四、Hold Violation 是怎样产生的？

:::fig stage3-l21-4.png | 图 4：Hold Path Report 需要同时观察早到数据和晚到捕获时钟。
:::

- 数据路径逻辑级数太少，最小数据延迟很小。
- 快速 PVT / RC 条件使数据路径过快。
- CTS 后 Capture Clock 比 Launch Clock 晚到，形成不利于 Hold 的 Skew。
- Clock Uncertainty 设置过大或不合理。
- Setup / Hold 约束不一致，特别是 Multicycle Path。
- OCV / AOCV、CPPR 或时钟传播模式没有按项目要求设置。

#### 4.1 看 Hold 报告时重点找什么？

| 报告字段 | 含义 | 检查重点 |
|---|---|---|
| Startpoint / Endpoint | 数据路径起点和终点 | 是否为预期的寄存器到寄存器路径 |
| Analysis View / Path Group | 当前分析视图和路径组 | 是否为正确的 Hold View |
| Data Early Path | 数据最小延迟路径 | 是否逻辑级数太少或过短 |
| Launch Clock Early | 发射时钟早到路径 | 是否使用正确的早到时钟延迟 |
| Capture Clock Late | 捕获时钟晚到路径 | 是否有不利 Skew |
| Hold Requirement / Slack | Hold 要求和剩余裕量 | 负 Slack 的大小及根因 |

#### 4.2 命令行查看 Hold Timing

```tcl
# 查看 Post-CTS Hold 报告
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before
# 在 OCV 分析模式下，-early 用于观察 Hold 早到路径
# -late 用于观察 Setup 晚到路径
report_timing -early
```

report_timing -early / -late 的使用要结合当前分析模式和本机命令帮助；实际项目中优先保存完整 timeDesign 报告。

### 五、Hold 修复：插入 Buffer / Delay Cell

:::fig stage3-l21-5.png | 图 5：在数据路径上插入 Buffer / Delay Cell，增加最小数据延迟。
:::

Hold 修复的主要思路是增加数据路径的最小延迟。工具可以在合适的位置插入 Buffer / Delay Cell，也可以对现有单元进行 Resize。

| 修复方式 | 作用 | 注意事项 |
|---|---|---|
| 插入 Buffer | 增加数据路径延迟 | 要确认驱动能力、Transition 和 Cap |
| 插入 Delay Cell | 提供更可控的延迟 | 必须有合法 Liberty / LEF 和可用单元 |
| Cell Resize | 通过更换驱动强度调整延迟 | 可能同时影响 Setup、功耗和面积 |
| 公共节点修复 | 在多个端点共享的公共点插入 Buffer | 可减少重复插入的单元数量 |

Cadence 文档说明，Hold Optimization 会插入单元并执行 Resize，以修复 Hold，同时尽量减小对 Setup 的影响；工具还会尝试在多个违例端点的公共位置插入 Buffer，以减少新增单元数量。

**一定要分清** 本课讲的 Hold Buffer 通常位于数据路径；它不是上一课 CTS 中用于驱动时钟网络的 Clock Buffer。

### 六、Delay Cell 与 Buffer 如何选择？

:::fig stage3-l21-6.png | 图 6：Delay Cell、合适 Buffer 和过弱 Buffer 的概念对比。
:::

Hold 修复需要的不是“越弱越慢越好”的 Buffer。Cadence 建议确保 Delay Cell 可以被使用，并避免使用过弱的 Buffer，因为它们更容易受到布线绕行和 Signal Integrity 的影响。

| 检查项 | 为什么重要 |
|---|---|
| Liberty 时序模型 | 确认 min / max delay、Rise / Fall 弧完整 |
| LEF 物理信息 | 确认单元可放置、Site / Pin / Power 信息正确 |
| Dont Use / Dont Touch | 确认候选单元没有被项目限制 |
| 活动 MMMC Views | 确认所有必要 View 都有对应时序模型 |
| Power Domain / Vt | 确认电源域和 Vt 使用策略符合项目要求 |
| Transition / Cap | 确认插入后不会产生新的 DRV |

**Multi-Vt 设计提醒** Cadence 建议在 Hold Fixing 前完成项目要求的 Leakage Optimization（例如通过 optDesign 或 optPower），因为 Leakage Reduction 可能改善 Hold Timing。不要在没有项目 Flow 依据时自行改变 Vt 策略。

### 七、Hold 修复为什么可能影响 Setup？

:::fig stage3-l21-7.png | 图 7：Hold 改善与 Setup 退化之间的权衡。
:::

Hold 修复增加数据路径延迟。最小延迟增加有助于 Hold，但最大延迟也可能增加，因此 Setup Slack 可能减少。

| 项目 | Hold 修复后可能发生的变化 |
|---|---|
| Hold WNS / TNS | 通常改善，负值绝对值减少 |
| Hold Violating Paths | 数量通常减少 |
| Setup WNS | 优化器会尽量保护，但仍需复查 |
| Setup TNS | 默认情况下可能变差 |
| Area / Power | 插入 Buffer / Delay Cell 后可能增加 |
| Congestion | 新增单元可能增加局部密度和布线压力 |

#### 7.1 控制 Setup TNS 是否允许退化

```tcl
# 默认 Hold Fixing 允许 Setup TNS 退化，但不应把 Setup WNS
# 降到原始值或 Setup Target Slack 以下
# 若项目不允许 Setup TNS 退化，可设置：
setOptMode -fixHoldAllowSetupTnsDegrade false
```

如果关闭 Setup TNS 退化，工具可能无法修复所有 Hold 违例。应根据项目时序预算和负责人要求决定，不能为了报告好看而随意关闭或打开。

#### 7.2 只对特定 Path Group 做 Hold Fixing

```tcl
# 教学示例：排除经项目批准不参与本轮 Hold Fixing 的 Path Group
setOptMode -ignorePathGroupsForHold {groupA groupB}
```

**不要用排除来掩盖问题** 被排除的 Path Group 仍然需要有明确的项目依据、责任人和 Waiver 记录。

### 八、正式 Hold Fixing 前必须检查的条件

:::fig stage3-l21-8.png | 图 8：先报告、定位、修复、复查，再保存验收证据。
:::

| 检查项目 | 为什么要检查 | 常见风险 |
|---|---|---|
| Hold Uncertainty | 必须使用真实合理的约束值 | 过大可能导致成千上万个 Buffer 被插入 |
| Delay Cell 可用性 | 确保优化器有合适的延迟单元可选 | 候选单元被 Dont Use 或库过滤 |
| Buffer 驱动能力 | 避免过弱 Buffer 对绕线和 SI 过于敏感 | 新 DRV 或 Post-Route 延迟不稳定 |
| Setup / Hold 约束一致性 | 尤其检查 Multicycle Path | 错误的 Hold 检查导致过修复 |
| Clock Skew | Hold 需要好的时钟树 | 不利的 Capture Late Skew 增加修复量 |
| Cell Padding | Post-CTS Hold Fix 前必须按流程移除 Padding | 合法化空间不足或命令不符合流程 |
| Multi-Vt Leakage Optimization | 项目有要求时先完成 Leakage 优化 | Hold 修复效率受影响 |

Cadence 19.11 用户指南明确提醒：Placement 阶段可用 Cell Padding 为后续优化预留空间，但 Post-CTS Hold Fix 前必须移除 Cell Padding。

```tcl
# 删除所有 Cell Padding 的示例命令
# 仅当项目 Flow 确认当前数据库仍有 Padding 且要求移除时执行
deleteAllCellPad
```

**先检查再删除** 不要在不清楚项目 Placement / Padding 策略时直接执行 deleteAllCellPad。先查看当前数据库状态和项目 Flow。

### 八之一、Shielding：给时钟线加「护盾」

Hold 修复之后经常出现新问题：时钟线的串扰。这时需要 shielding。

**8.6 串扰是怎么来的**

```text
两根线平行走很长距离：
┌─────────────────────────┐  ← 时钟线
└─────────────────────────┘
┌─────────────────────────┐  ← 旁边的信号线
└─────────────────────────┘
        ↑
  平行越长、间距越近，耦合电容越大
  一根线翻转时，会把干扰「灌」到另一根线上
```

**对时钟线的具体危害**

| 后果 | 说明 |
|---|---|
| 到达时间漂移 | 时钟沿被推迟或提前，skew 变差 |
| 脉宽变窄 | 高电平被削短，触发器可能采错 |
| 抖动（jitter） | 每次到达时间不稳定 |

**8.7 Shielding 的做法：上下各打一条地线**

:::fig proj-image39.png | 图 23-1 特殊保护的 net：shielding。在需要保护的 net 上下轨各打一条 VSS，把干扰挡在外面。
:::

```text
        VSS ═══════════════════════   ← 屏蔽线（上）
        CLK ─────────────────────     ← 被保护的时钟线
        VSS ═══════════════════════   ← 屏蔽线（下）
```

**为什么用 VSS 而不是 VDD** VSS 是「安静」的参考电位，不会翻转；而且回流路径更稳定。电源线通常已经很挤，用 VSS 更实际。

**代价** 一根时钟线要占 **3 条轨道**（上屏蔽 + 时钟 + 下屏蔽）。所以 shielding **只在关键时钟上做**：

| 做 | 不做 |
|---|---|
| Top / Trunk 时钟 | Leaf 时钟（线太短，收益小） |
| 高速接口时钟 | 低速逻辑时钟 |
| 对 jitter 敏感的路径 | 一般路径 |

**8.8 Clock Transition 怎么修：一个具体步骤**

文档给的实际操作流程：

```text
1. 根据报告找到 transition 超标的 net
2. 查看电路图，找到这个 net 前后一级的 buffer
3. 在这个 net 中间插一个 buffer
```

**为什么插 buffer 能修 transition** transition 变差（变长）的根本原因是**驱动能力不够**——一个 buffer 推太长的线，输出波形就爬得慢。

```text
修之前：  [BUF] ──────── 长线 ────────> 负载
                 （推不动，波形爬坡慢）

修之后：  [BUF] ── 短线 ──[BUF]── 短线 ──> 负载
                          ↑ 插一个 buffer 接力，每段都推得动
```

| 代价 | 说明 |
|---|---|
| 增加延迟 | 每个 buffer 有 20～50ps 延迟，时钟树变长 |
| 增加功耗 | buffer 自己要耗电 |

**所以不是插得越多越好**：transition 修到达标就行，不要过度。

**8.9 怎么查看 CTS 之后的结构**

:::fig proj-image40.png | 图 23-2 查看 CTS 的结构。Clock Tree Debugger 里能看到整棵树的分叉、每一级 buffer、每个 sink 的到达时间。
:::

:::fig proj-image41.png | 图 23-3 查看电路图（Schematic）。想知道某个 net 上串了哪些 buffer，看电路图比在版图上找快得多。
:::

| 视图 | 看什么 | 什么时候用 |
|---|---|---|
| **Clock Tree Debugger** | 整棵树结构：分叉、层级、skew | 判断树建得好不好 |
| **Schematic（电路图）** | 具体一段路径上串了什么 | debug 单个 net 的问题 |

**实用技巧** 怀疑某条时钟路径有问题时：**先在 Debugger 里定位到那条路径，再切到 Schematic 看它串了哪些单元**。比在版图上一根根找快十倍。

**8.10 Post-CTS 检查清单**

| 序号 | 检查项 | 判据 |
|---|---|---|
| 1 | Hold WNS | ≥ 0（全 corner） |
| 2 | **Setup 有没有被 hold 修坏** | WNS 不比修之前差太多 |
| 3 | Clock transition | 全部在约束内 |
| 4 | Clock skew | 达标 |
| 5 | 有没有新的 DRV | 0 |
| 6 | 时钟树 buffer 数量 | 没有异常暴涨 |
| 7 | Cell 面积变化 | 在预算内 |

**第 2 项最容易漏** 修 hold 会插 buffer → 时钟树变长 → 可能把 setup 弄坏。**必须回头看 setup。** 这是「修一个问题引出另一个问题」的典型场景。

### 九、Innovus 20.10：Post-CTS Hold Fixing 命令实战

#### 9.1 第一步：修复前生成 Hold 报告

```tcl
# 报 Post-CTS 的 hold 时序，-hold 指定查 hold
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before
```

#### 9.2 第二步：执行 Hold Optimization

```tcl
# 只做 hold 优化（不碰 setup），避免把 setup 弄坏
optDesign -postCTS -hold \
    -outDir reports/postCTS_hold_opt
```

该命令执行 Post-CTS Hold 修复，工具会插入单元和进行 Resize，以修复 Hold，同时尽量减少对 Setup 的影响。

#### 9.3 第三步：修复后重新生成 Hold 报告

```tcl
# 报 Post-CTS 的 hold 时序，-hold 指定查 hold
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_after
```

#### 9.4 第四步：重新检查 Setup

```tcl
# 报 Post-CTS 的 setup 时序（默认查 setup）
timeDesign -postCTS \
    -outDir reports/postCTS_setup_after
```

#### 9.5 第五步：只修复 DRV（如果仍有 DRV）

```tcl
# 仅当项目报告确认仍有 DRV 需要修复时
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
```

#### 9.6 输出剩余 Hold 违例原因

```tcl
# 生成剩余 Hold 违例的详细诊断数据
optDesign -postCTS -hold \
    -holdVioData reports/postCTS_hold_remaining.txt
```

HoldVioData 用于分析剩余违例及未能 Buffer 的原因。请保留该文件和 innovus.logv。

**命令版本说明** 以上使用 Innovus 19.11 Legacy Tcl 命令作为 Innovus 20.10 的参考。不同补丁和项目脚本可能有差异，执行前用本机 man optDesign、man timeDesign、man setOptMode 核对。

### 十、Hold Target Slack：什么时候使用负目标？

如果 CTS 后 Hold 违例数量非常多，项目可能先集中修复较严重的违例，而把少量轻微违例留到 Post-Route 处理。

```tcl
# Innovus 19.11 Legacy Tcl 示例
# -0.2 表示 -200 ps 的 Hold Target Slack
setOptMode -holdTargetSlack -0.2
```

Cadence 用户指南给出的示例是 -200 ps，用来把 Post-CTS Hold Fix 的重点放在较大的违例上，之后再由 Post-Route Hold Fix 处理剩余问题。

**不要照抄 -200ps** 该数值不是通用推荐值。实际 Hold Target Slack 必须由项目 CTS / Timing Closure 负责人确定，并结合剩余 Hold 预算、Post-Route 修复能力和 Signoff 要求。

### 十一、修复前后如何比较报告？

:::fig stage3-l21-9.png | 图 9：Hold / Setup 指标对比示意。图中所有数字均为虚构教学数据。
:::

| 指标 | 优化前（示例） | 优化后（示例） | 观察重点 |
|---|---|---|---|
| Hold WNS | -0.180 ns | -0.015 ns | 最差 Hold Slack 是否改善 |
| Hold TNS | -12.4 ns | -0.42 ns | 整体 Hold 负 Slack 是否减少 |
| Violating Paths | 1840 | 36 | 违例路径数量是否下降 |
| Setup WNS | +0.065 ns | +0.052 ns | 最差 Setup 是否仍满足目标 |
| Setup TNS | -0.30 ns | -0.45 ns | 是否出现 Setup TNS 退化 |

这组数据仅用于学习报告对比方法，不能作为任何 40nm 项目的通过标准。

#### 11.1 检查报告的完整性

- 确认优化前后使用相同的 Top、SDC、MMMC View 和 RC Corner。
- 确认报告时间戳对应当前数据库，不要混用旧报告。
- 分别比较 Setup / Hold 的 WNS、TNS 和 Violating Paths。
- 检查新增 Buffer / Delay Cell 数量和面积变化。
- 检查 Transition、Capacitance、Fanout 等 DRV。
- 记录未修复路径和 HoldVioData 的 Failed Reason。
- 确认剩余违例是否按项目要求进入 Post-Route 处理。

### 十二、GUI：Innovus 20.10 菜单定位

:::fig stage3-l21-10.png | 图 10：你提供的真实 Innovus 20.10 主界面，标注 Timing / Clock 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际界面操作步骤

- 启动 Innovus 20.10。
- 恢复第二十课 CTS 完成并保存的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击顶部 Timing 菜单，查找 Timing Report / Timing Debug 相关入口。
- 点击顶部 Clock 菜单，查找 CCOpt Clock Tree Debugger。
- 在 Tcl Console 中运行 timeDesign -postCTS -hold，生成 Hold 报告。
- 在报告中选择最差 Hold Path，记录 Startpoint、Endpoint、View、Path Group 和 Slack。
- 完成 Hold Fix 后重新生成报告，比较修复前后结果。

你提供的真实截图没有载入设计，也没有打开 Timing Report 对话框。因此本课只标注真实菜单位置，不伪造真实报告窗口或 Hold 修复结果。

**真实界面限制** 实际 Timing Report / Debug 窗口的布局和可用菜单以你本机 Innovus 20.10 补丁、许可证和项目环境为准。

### 十三、常见 Hold Fix 失败原因与排查

| 失败原因 / 现象 | 含义 | 处理方向 |
|---|---|---|
| NoLegalLoc | 找不到合法位置插入 Buffer / Delay Cell | 检查局部密度、Padding、Placement Blockage 和可用空间 |
| NoCellSelected | 没有选到可用单元，可能受 Dont Use / Dont Touch 限制 | 检查库、Dont Use、候选 Delay Cell |
| HoldSlackDegraded | 某个 Resize / 插入操作反而使 Hold Slack 变差 | 检查路径拓扑和单元变化 |
| TooBigToFixByResize | 仅靠 Resize 无法修复较大的 Hold 违例 | 检查是否需要插入 Delay Cell / Buffer |
| LocalSetupWNSDegradation | 候选修复会损害相连路径的 Setup WNS | 检查 Setup 余量和共享节点 |
| SetupTNSDegradation | 候选修复会让 Setup TNS 变差 | 评估 TNS 是否允许退化 |
| NetDrvFailed | 修复会导致 Transition / Cap 等 DRV 退化 | 检查 Buffer 驱动能力和负载 |
| IPO ignored | 违例网络被标记为 IPO / 不可优化 | 检查 Dont Touch / Preserve / 网络约束 |

Innovus Log 中会列出未能 Buffer 的网络及原因分类。HoldVioData 也可帮助定位未修复路径的失败原因。

#### 13.1 处理顺序

- 先确认 Hold 约束、View、Clock Skew 和 CPPR 正确。
- 检查候选 Delay Cell / Buffer 是否可用。
- 检查局部放置空间和是否存在 Dont Touch / IPO 限制。
- 检查是否因 Setup WNS / TNS 保护而拒绝某些修复。
- 检查是否由 DRV 或 SI 风险导致插入单元被拒绝。
- 修复根因后，从当前合法 Checkpoint 继续优化，并重新跑完整报告。

### 十四、完整 Tcl：Post-CTS Hold Fix 与报告模板

以下模板用于说明流程顺序。请先备份当前 Post-CTS 数据库，并按项目 Flow 决定是否需要执行 optDesign -postCTS Setup / DRV 优化。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - PostCTS Hold Optimization
# 教学模板：替换目录、Run ID、Views 和项目选项
# =========================================================
set run_id "postcts_hold_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save the current Post-CTS checkpoint
saveDesign "$chk_dir/before_hold_fix.enc"
# 2. Check Post-CTS Setup / Hold timing before optimization
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 3. Optional: protect Setup TNS if required by project policy
# This may leave some Hold violations unfixed.
# setOptMode -fixHoldAllowSetupTnsDegrade false
# 4. Run Post-CTS Hold optimization
optDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_opt"
# 5. Re-run Hold timing after optimization
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
# 6. Re-check Setup timing after Hold fixing
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
# 7. Optional: detailed data for remaining Hold violations
optDesign -postCTS -hold \
    -holdVioData "$rpt_dir/hold_remaining.txt"
# 8. Optional: fix remaining DRVs only if reports require it
# optDesign -postCTS -drv -outDir "$rpt_dir/drv_fix"
# 9. Save the reviewed Post-CTS database
saveDesign "$chk_dir/after_hold_fix.enc"
puts "POST-CTS HOLD REVIEW FINISHED: $run_id"
```

**完整 CCOpt 流程提醒** 如果第二十课选择完整 ccopt_design，额外的 Post-CTS Setup 优化通常不是必需的；但仍应检查 Hold，并按项目流程执行 optDesign -postCTS -hold。

:::lab 上机练一遍
1. 恢复第二十课 Post-CTS Checkpoint，确认 Top Name、Run ID 和数据库状态。
2. 保存 before_hold_fix.enc，记录当前数据库版本。
3. 确认活动 Hold View、RC Corner、OCV / AOCV、CPPR 和 Clock Propagation 设置正确。
4. 运行 timeDesign -postCTS -hold，保存优化前 Hold 报告。
5. 选取一条最差 Hold Path，记录 Startpoint、Endpoint、Data Early、Launch Early、Capture Late 和 Hold Slack。
6. 检查该路径是否为短数据路径，是否存在不利 Capture Late Skew。
7. 确认 Delay Cell / Buffer 候选单元在 Liberty / LEF 和活动 MMMC Views 中可用。
8. 确认 Hold Uncertainty 合理，Setup / Hold Multicycle 约束一致。
9. 按项目 Flow 执行 optDesign -postCTS -hold。
10. 重新运行 timeDesign -postCTS -hold 和 timeDesign -postCTS。
11. 比较 Hold WNS / TNS / Violating Paths，以及 Setup WNS / TNS。
12. 检查新增 Buffer / Delay Cell 数量、面积和 Transition / Cap DRV。
13. 保存 after_hold_fix.enc、报告、HoldVioData 和 Innovus Log。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Setup 和 Hold 分别检查什么？ | Setup 防止数据太晚到；Hold 防止数据太早变化 |
| 2 | 为什么 CTS 后 Hold 可能恶化？ | 真实 Clock Skew / Propagated Clock 进入分析，Capture Clock 可能晚到 |
| 3 | 正 Skew 对 Hold 的常见影响是什么？ | Capture Clock 晚到，通常使 Hold 更难满足 |
| 4 | Hold 检查比较哪两条路径？ | Launch Clock Early + Data Early 与 Capture Clock Late + Hold Requirement |
| 5 | Hold Buffer 通常插在哪条路径？ | 数据路径，而不是 CTS 时钟树路径 |
| 6 | 为什么 Hold 修复可能损害 Setup？ | 增加数据路径延迟会提高最大数据延迟 |
| 7 | optDesign -postCTS -hold 的作用是什么？ | 执行 Post-CTS Hold Optimization |
| 8 | timeDesign -postCTS -hold 的作用是什么？ | 报告 Post-CTS Hold Timing，不执行修复 |
| 9 | 为什么 Hold Uncertainty 不能设置过大？ | 过大会导致大量不必要 Buffer 插入 |
| 10 | 为什么 Post-CTS Hold Fix 前要按流程移除 Cell Padding？ | Cadence 19.11 指南明确要求 Post-CTS Hold Fix 前移除 Padding |
| 11 | Hold Fix 后为什么还要重新跑 Setup？ | 确认数据路径增加延迟后 Setup 仍满足项目目标 |
| 12 | 为什么 Post-CTS 不一定要求 Hold Slack 全部为 0？ | 大量违例可先修严重路径，少量剩余按项目 Flow 在 Post-Route 继续处理 |

:::pitfall 用降频来解决 hold 违例
**现象**：hold 大面积违例，想着「降低时钟频率应该能缓解」。

**事实**：hold 与频率**完全无关**。从公式看：

```text
hold: Tlaunch + Tck2q + Tdatapath > Tcapture + Thold + Tuncertainty
                                        注意：没有 Tcycle
setup: Trequire = Tcapture + Tcycle − Tsetup
                              ↑ 只有 setup 有这个
```

hold 比较的是「下一个数据」和「当前捕获沿」，两边都含 Tcycle，减掉了。

**后果**：降频对 hold 一点用没有，反而让 setup 变松、掩盖了真正的 hold 问题。

**记住**：**setup 与频率有关（降频可救），hold 与频率无关（只能加延迟）。**
:::

:::pitfall 修 hold 时只盯着 hold，最后把 setup 修坏了
**现象**：hold 修到全绿，回头一看 setup 大面积违例了。

**事实**：修 hold 的做法是**在数据路径上加延迟**（插 buffer）。而 setup 要的是数据**早点**到——两者是直接冲突的方向。

**后果**：hold 修好、setup 坏掉；再去修 setup、hold 又坏。来回拉锯，越修越差。

**正确顺序**：
1. 先修 DRV（transition/cap/fanout）；
2. 再修 hold（加延迟）；
3. **最后回头看 setup**，因为前两步都会消耗 setup 余量。

**判断标准**：修 hold 之后必须重新看 setup 的 WNS/TNS，不能只看 hold 绿了就完事。
:::

:::pitfall 在时钟路径上加 buffer 修某个 sink 的 hold
**现象**：某个触发器的 hold 违例，顺手在它的时钟路径上加了个 buffer（让它晚点采样）。

**事实**：改时钟路径会影响**整棵树**的平衡。你给一个 sink 加延迟，工具为了平衡会调整其他分支，可能造成新的 skew 问题。

**正确做法**：修 hold 优先在**数据路径**上加延迟（这是局部操作，不影响时钟树）。只有确认是时钟树本身分配不均（某些 sink 天生偏早）时，才用 `set_clock_balance_points` 做定点调整。

**记住**：**数据路径的修改是局部的，时钟路径的修改是全局的。**
:::

:::pitfall 只看 WNS 判断「修好了」
**现象**：修完 hold，WNS 从 -80ps 变成 -10ps，觉得大好。

**事实**：WNS 只告诉你最差的那条。要看三个数一起：

| 指标 | 意义 |
|---|---|
| WNS | 最差单条 |
| **TNS** | 整体工作量（可能仍很大） |
| **违例数** | 有多少条路要修 |
| **cell 面积变化** | 插了多少 buffer |

**后果**：WNS 看着好了，但 TNS 还是 -5ns，说明只是把最差的那条修了点，整体还是一团糟。

**做法**：四个数一起对比修复前后，尤其要看 TNS 和面积——**修 hold 是要付出面积代价的**，要确认代价可接受。
:::

:::quiz
为什么说 hold 违例在 CTS 之后才第一次成为真问题？| 因为 place 阶段时钟是 ideal 的（假设同时到达所有寄存器），Tlaunch=Tcapture，hold 条件天然满足。CTS 之后时钟有了真实延迟和 skew，Tlaunch≠Tcapture，hold 才可能真的违例。
hold 违例的本质是什么？和 setup 违例的方向有什么不同？| hold 是「数据来得太早」——在时钟沿之后还继续变化，冲掉本该采到的值。setup 是「数据来得太晚」——赶不上时钟沿。两者方向相反，所以修法也相反（setup 要提前，hold 要延后）。
为什么降频不能解决 hold 违例？| 因为 hold 公式里 Tcycle 被抵消了：hold 比较「下一个数据」和「当前捕获沿」，两边都含 Tcycle。降频对 hold 完全无效，只对 setup 有帮助。
修 hold 为什么会导致 setup 变差？| 修 hold 是在数据路径上加延迟（插 buffer），而 setup 需要数据早点到。加延迟正好是和 setup 作对。所以修 hold 必然消耗 setup 余量。
正确的 Post-CTS 修复顺序是什么？为什么这样排？| 先修 DRV（transition/cap/fanout）→ 再修 hold → 最后回头看 setup。因为 DRV 修复会改变延迟，hold 修复会加延迟，两者都消耗 setup 余量，所以 setup 放在最后确认。
修 hold 应该在数据路径还是时钟路径上动手？为什么？| 优先数据路径。数据路径的修改是局部的，只影响这一条；时钟路径的修改会影响整棵树平衡，可能引发新问题。只有确认是时钟树分配不均时才动时钟路径（用 set_clock_balance_points 定点调整）。
判断「hold 修好了」应该看哪几个数？| WNS（最差单条）、TNS（整体工作量）、违例数（还有多少条）、cell 面积变化（插了多少 buffer 的代价）。只看 WNS 会误判——可能只是把最差那条修了点，整体还是一团糟。
:::

:::check
- 能用公式说明为什么 hold 与频率无关、为什么 CTS 后 hold 才成为真问题
- 能说清 hold 违例的本质（数据太早）与 setup 的方向差异
- 知道修 hold 该在数据路径而非时钟路径动手，并说出原因
- 能说出正确的修复顺序（DRV → hold → setup）及排序理由
- 理解修 hold 会消耗 setup 余量，必须回看 setup
- 会同时看 WNS / TNS / 违例数 / 面积四个数判断修复效果
- 能区分 hold buffer 与 delay cell 的适用场景和代价
:::

### 十六、本课总结与下一课

- 理解 Setup 与 Hold 的时间窗口和简化计算关系。
- 理解 CTS 后真实 Clock Skew 对 Hold 的影响。
- 能够从 Hold Path Report 中定位 Early Data 和 Late Capture Clock。
- 理解 Hold Buffer / Delay Cell 与 Clock Buffer 的区别。
- 掌握 optDesign -postCTS -hold 和 timeDesign -postCTS -hold。
- 理解 Hold 修复对 Setup、面积、功耗和拥塞的影响。
- 知道如何通过 HoldVioData 和 Innovus Log 排查剩余违例。
- 能够比较优化前后的 Hold WNS / TNS、Setup WNS / TNS 和 DRV。

下一课：CTS 第 6 / 14 课时 第二十二讲：Post-CTS DRV 修复与 Clock / Data Path 质量检查。重点学习 Max Transition、Max Capacitance、Max Fanout、Buffer Sizing、DRV 报告、Clock Tree 与数据路径的交互，以及进入 Detailed Routing 前的验收。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：PostCTS Optimization、Hold Optimization，pp. 108–109。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Timing：HoldVioData、Failed Reason、Path Group Hold Fixing，pp. 556–557。

3. Cadence Innovus User Guide, Product Version 19.11，Analysis Capabilities—Timing Analysis：Hold Check in Single Timing Analysis Mode / OCV Mode，pp. 1103–1110。

4. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：PostCTS Optimization、Hold Optimization，pp. 116–120。

版本说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，主要依据 Innovus 19.11 文档；22.10 文档用于交叉核对流程原则。不同 20.10 补丁、项目脚本和 PDK 可能存在差异，执行前请用本机 man optDesign、man timeDesign、man setOptMode 核对。

所有 Hold / Setup Slack、Violation 数量、Buffer 数量和延迟数值均为虚构教学示例，不代表用户实际设计。正式通过标准必须使用项目 Timing / CTS 预算。
:::interview 面试题 · Post-CTS 与 Hold
?为什么说 hold 违例在 CTS 之后才第一次成为真问题？| place 阶段时钟是 ideal（假设同时到达所有寄存器），Tlaunch = Tcapture，hold 条件天然满足。CTS 之后时钟有了真实延迟和 skew，Tlaunch ≠ Tcapture，hold 才可能真的违例。| 追问：place 阶段报的 hold 违例是什么？答：通常是约束或时序模型配错。
hold 违例的本质是什么？和 setup 方向有什么不同？| hold 是「数据来得太早」——在时钟沿之后还继续变化，冲掉本该采到的值。setup 是「数据来得太晚」。两者方向相反，修法也相反（setup 要提前，hold 要延后）。| 追问：所以降频能修哪个？答：只能修 setup，hold 与频率无关。
为什么降频不能解决 hold 违例？| hold 公式里 Tcycle 被抵消：比较「下一个数据」和「当前捕获沿」，两边都含 Tcycle。降频对 hold 完全无效。| 追问：那 hold 只能怎么修？答：在数据路径上加延迟（插 buffer 或 delay cell）。
修 hold 为什么会导致 setup 变差？| 修 hold 是在数据路径上加延迟，而 setup 需要数据早点到，加延迟正好和 setup 作对。所以修 hold 必然消耗 setup 余量。| 追问：正确的修复顺序？答：DRV → hold → setup，setup 放最后确认。
修 hold 该在数据路径还是时钟路径动手？为什么？| 优先数据路径，因为它是局部操作只影响这一条。时钟路径修改会影响整棵树平衡，可能引发新问题。只有确认是时钟树分配不均时才动时钟路径。| 追问：动时钟路径用什么命令？答：set_clock_balance_points 定点调整某个 sink 的延迟。
:::
