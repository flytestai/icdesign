---
id: 03-63-innovus-lesson32
no: 66
stage: 3
title: 第 34 课时｜OptCTS 高级优化：Clock Tree ECO 与 PPA 收敛
en: Lesson 32: Advanced OptCTS: Clock Tree ECO and PPA
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 先用修路来理解：一座城市已经有完整的道路网络，只有其中一条路出现堵塞，不需要把整座城市的道路全部拆掉重建。芯片时钟树也是一样。
---

## 第 34 课时｜OptCTS 高级优化：Clock Tree ECO 与 PPA 收敛 {#l34}

:::goal 能说出 Clock Tree ECO 和重跑 CTS 各自适用的场景；能先用 Buffer Tree 看清结构再动手，而不是直接改；能使用 ecoAddRepeater / ecoChangeCell / ecoDeleteRepeater 三条命令，并说出各自参数的作用；能预判一次 ECO 会影响哪些 skew group（因为分支共享）；能在 ECO 之后复验四项（skew、latency、setup/hold、DRV），确认没有按下葫芦浮起瓢。
:::
:::scene 时序优化跑完了，大部分都好了，就剩几条路径。**重跑整个 CTS 要几小时，还可能把好的地方弄坏。** 这时候用 ECO：直接改物理树上的几个 buffer，几分钟见效。但 ECO 有个陷阱——时钟树是共享结构，你可能在修 A 的时候把 B 弄坏了。这一课讲三条 ECO 命令，以及动手前怎么预判影响范围。
:::

### 一、Clock Tree ECO 是什么？

:::fig stage3-l32-1.png | 图 1：Clock Tree ECO 只针对异常分支做局部修改，仍需检查共享上游和其他分支。
:::

先用修路来理解：一座城市已经有完整的道路网络，只有其中一条路出现堵塞，不需要把整座城市的道路全部拆掉重建。芯片时钟树也是一样。

整棵 Clock Tree 已经建立，某条 Clock Branch 延迟过大、某个 Buffer 驱动能力不足、某个分支负载过重，或者某个 Buffer 被证明是冗余的，这时可以评估使用 ECO 做局部修改。

| 操作 | Legacy Tcl 命令 | 作用 |
|---|---|---|
| 增加 Buffer / Repeater | ecoAddRepeater | 在指定 Net 或指定 Term 上插入 Buffer，必要时分担负载 |
| 更换 Buffer | ecoChangeCell | 调整已有 Buffer 的驱动能力或替换为指定单元 |
| 删除 Buffer | ecoDeleteRepeater | 删除经过分析确认冗余的 Buffer |
| 查看 Buffer Tree | displayBufTree | 检查 Buffer 上下游连接关系 |
| ECO 放置 | ecoPlace | 完成新增 ECO 单元的物理放置 |
| ECO 布线 | ecoRoute | 修复 ECO 修改后的连接布线 |

#### 1.1 Clock Tree ECO 和重新运行 CTS 有什么区别？

| 对比 | 重新运行 CTS / CCOpt | Clock Tree ECO |
|---|---|---|
| 修改范围 | 可能影响整棵树 | 尽量局部修改 |
| Buffer | 重新进行树结构优化 | 针对指定实例或网络 |
| Skew | 重新进行平衡或优化 | 可能影响局部和共享分支 |
| 运行成本 | 通常较高 | 小范围修改时通常较低 |
| 风险 | 全局结构发生变化 | 局部修改可能破坏原有平衡 |

**重要提醒** 局部 ECO 并不意味着只有局部时序会发生变化。上游 Buffer 被修改后，多个下游 Sink 可能同时受到影响。

:::term Exclusive Segment | 独占段
从某个分支点往下、只有某一个 sink 或 group 使用的那段路径。在这段上做修改只影响它自己，是 ECO 最安全的作用区。
:::

### 二、Clock Tree ECO 操作之前，必须先做什么？

:::fig stage3-l32-2.png | 图 2：ECO 前保存基线、定位对象、What-if 评估，修改后重新布线和复验。
:::

不要一打开 Innovus 就执行 ecoAddRepeater。真正的工程流程应该是：

- 保存原始数据库。
- 生成 Setup / Hold 基线报告。
- 生成 Clock Tree / Skew Group 报告。
- 使用 CTD 定位异常时钟路径。
- 查看 Buffer Tree。
- 评估修改后的时序影响。
- 执行 ECO。
- 完成合法化和布线。
- 重新进行时序分析。
- 比较修改前后的 QoR。

#### 2.1 保存原始数据库

```tcl
set run_id "clock_eco_01"
file mkdir checkpoints/$run_id
file mkdir reports/$run_id
# 保存 ECO 前的数据库
saveDesign checkpoints/$run_id/before_clock_eco.enc
```

#### 2.2 保存基线报告

```tcl
# Setup
timeDesign -postCTS \
    -outDir reports/clock_eco_01/setup_before
# Hold
timeDesign -postCTS -hold \
    -outDir reports/clock_eco_01/hold_before
# Clock Tree
report_ccopt_clock_trees \
    -file reports/clock_eco_01/clock_trees_before.rpt
# Skew Group
report_ccopt_skew_groups \
    -file reports/clock_eco_01/skew_groups_before.rpt
```

#### 2.3 ECO 前需要记录的指标

| 指标 | 记录内容 |
|---|---|
| Worst Skew | 当前最差 Skew |
| Min / Max ID | 最早、最晚到达延迟 |
| Buffer Count | 当前时钟 Buffer 数量 |
| Clock Area | 时钟树单元面积 |
| Setup WNS / TNS | 当前 Setup 状态 |
| Hold WNS / TNS | 当前 Hold 状态 |
| DRV | Transition / Cap / Fanout |
| Clock Power | 当前功耗分析结果 |

**前提条件** Cadence 19.11 用户指南对 Interactive ECO 的基本前提包括设计已完成 Placement 和 Routing、设计已加载到当前会话。如果你的 Post-CTS 数据库尚未完成完整信号布线，必须先确认项目 Flow 是否允许当前阶段执行对应的 ECO Place / Route 操作。

:::term Buffer Tree | 缓冲树视图
工具里显示时钟树分支结构的视图：从根到各 sink，每一级插了什么 buffer、用什么驱动、延迟多少。**动手改之前必须先看它**，否则不知道该在哪一级插入或删除。
:::

:::term Shared Branch | 共享分支
多个 skew group 共用的上游时钟路径。改共享分支上的任何东西，**所有依赖它的 group 都会受影响**——这是 ECO 最容易出意外的地方。
:::

### 三、先查看 Buffer Tree：不要盲目修改

在修改之前，要先确认目标 Net 的 Buffer Tree 拓扑。Buffer Tree 能帮助你判断目标 Buffer 是单一分支驱动，还是多个 Sink 共享的上游节点。

#### 3.1 GUI 查看 Buffer Tree

- 打开已经载入设计的 Innovus 数据库。
- 在 Layout View 中选中目标 Clock Net 或 Buffer。
- 进入 ECO 菜单，打开 Interactive ECO。
- 选择 Display Buffer Tree 标签页。
- 在 Net 字段输入目标 Net，或使用 Get Selected 获取选中网络。
- 点击 Apply，显示 Buffer Tree。
- 记录 Driver、Repeater、Sink 及分支关系。

#### 3.2 Tcl 命令入口

```tcl
# 显示指定 Buffer Tree
# 实际参数形式请按本机 20.10 man displayBufTree 核对
displayBufTree
```

如果 Buffer Tree 结构复杂，结合 Clock Tree Debugger（CTD）高亮 Root-to-Sink 路径。不要只看一个 Buffer 的名字就判断它是冗余的。

**判断原则** 先看 Buffer 上游是谁、下游驱动哪些 Sink、是否属于多个 Skew Group，再考虑增加、替换或删除。

### 四、案例一：使用 ecoAddRepeater 增加 Clock Buffer

:::fig stage3-l32-3.png | 图 3：通过增加 Repeater 将部分 Sink 从原 Driver 分离出来。
:::

适用场景：某个 Clock Net 负载较大、Transition 超限，或者需要将部分非关键 Sink 从关键分支上分离。

#### 4.1 给整条 Net 增加 Buffer

```tcl
# 教学示例：替换为真实 Clock Net 和合法 Buffer 单元
ecoAddRepeater \
    -cell CLKBUF_X4 \
    -net clk_branch_net
```

#### 4.2 只给指定 Sink 增加 Buffer

```tcl
# 只选择同一 Net 上需要分担负载的 Sink Term
ecoAddRepeater \
    -cell CLKBUF_X4 \
    -term {u_ff1/CK u_ff2/CK u_ff3/CK}
```

命令中的实例、Pin 和 Cell 名称都是占位符。`-term` 中的 Term 必须属于同一条 Net；请在 Innovus 20.10 本机命令帮助中核对实际参数。

#### 4.3 GUI 实际操作步骤

- 选择 ECO → Interactive ECO。
- 打开 Add Repeater 标签页。
- 在 Net 字段输入需要修改的 Clock Net。
- 选择 All Terminals 或 Listed Terminals。
- 如果只修改部分 Sink，选择 Listed Terminals 并指定 Pin。
- 在 New Cell 中选择合法 Clock Buffer。
- 选择 Default、Location 或 Relative Distance to Sink 放置方式。
- 先点击 Eval 或 Eval All 查看时序影响，不立即 Apply。
- 确认目标 Sink 和新 Buffer 合理后，再点击 Apply。
- 执行项目要求的 ECO Place / ECO Route，并检查合法性。

#### 4.4 Buffer 插入位置怎么理解？

| 放置方式 | 含义 | 适用考虑 |
|---|---|---|
| Default | 工具自动选择位置 | 先做初步评估 |
| Location | 指定 Buffer 的物理坐标 | 有明确物理位置要求时 |
| Relative Distance to Sink | 按 0～1 的相对位置放置 | 仅适用于单个 Term 的对应场景；0.1 靠近 Sink，0.9 靠近 Driver |
| Offload by Slack | 将非关键接收端分流 | 需要确认被分流 Sink 有足够 Slack |

**关键限制** ecoAddRepeater 会修改 Net 连接；命令本身不等于完成所有后续布线。必须按当前数据库状态和项目 Flow 完成 ECO Place / Route，并重新分析时序。

### 五、案例二：使用 ecoChangeCell 调整 Buffer 驱动能力

:::fig stage3-l32-4.png | 图 4：BUF_X2、BUF_X4、BUF_X8 的驱动能力和代价不同，不能只看单元名称。
:::

适用场景：某一级 Clock Buffer 驱动负载过大，输出 Transition 不满足要求，或者当前驱动单元过大导致面积和功耗浪费。

#### 5.1 更换为指定单元

```tcl
# 教学示例：将现有 Buffer 替换为项目 Liberty 中合法的更强单元
ecoChangeCell \
    -inst u_cts_buf_123 \
    -cell CLKBUF_X4
```

不同版本可能支持 upsize / downsize 等交互选项。GUI 的 Change Cell 页面也支持 Upsize、Downsize 和 Specified Cell。执行前以本机 `man ecoChangeCell` 为准。

#### 5.2 GUI 实际操作步骤

- 在 Layout View 中选中目标 Clock Buffer。
- 打开 ECO → Interactive ECO。
- 选择 Change Cell 标签页。
- 在 Instance 字段填入 Buffer 实例名，或 Get Selected。
- 选择 Upsize、Downsize 或 Specified Cell。
- 如果指定新 Cell，检查逻辑功能和 Pin Mapping。
- 先点击 Eval，查看时序影响；必要时点击 Eval All 比较候选单元。
- 确认新 Cell 合法且时序改善后，点击 Apply。
- 执行 ECO Place / Route，并重新检查 Transition / Cap / Setup / Hold。

#### 5.3 Upsize 和 Downsize 的权衡

| 操作 | 可能收益 | 可能代价 |
|---|---|---|
| Upsize | 驱动能力增强、输出 Slew 改善、部分路径延迟降低 | 面积增加、输入 Pin Cap 增大、功耗可能增加 |
| Downsize | 面积和功耗可能降低、上游负载可能减小 | 驱动变弱、输出 Slew / Delay 可能变差 |

**40nm 特别提醒** 不能假设 X8 一定比 X4 更好。必须检查真实 Liberty 的输入电容、输出驱动、Slew、功耗、跨 Corner 延迟和 EM 约束。

### 六、案例三：使用 ecoDeleteRepeater 删除冗余 Buffer

:::fig stage3-l32-5.png | 图 5：删除一个 Buffer 可能缩短路径，但它也可能是隔离负载或维持平衡所必需的。
:::

适用场景：已经通过报告和 Buffer Tree 确认某个 Buffer 对当前网络是冗余的，并且删除后不会破坏电气规则、时钟平衡和物理布线。

#### 6.1 Tcl 示例

```tcl
# 教学示例：替换为真实 Buffer 实例名
ecoDeleteRepeater \
    -inst u_cts_buf_123
```

#### 6.2 GUI 实际操作步骤

- 打开 ECO → Interactive ECO。
- 选择 Del Repeater 标签页。
- 输入需要删除的 Buffer 实例名，或 Get Selected。
- 选择 Only This Instance 或 Whole Buffer Tree。
- 先点击 Eval，检查删除后的 Timing 影响。
- 确认不会破坏其他分支后，再点击 Apply。
- 执行 ECO Place / Route，并检查 Clock Tree / Timing / DRV。

#### 6.3 哪些 Buffer 不能随便删除？

- 驱动多个 Sink 的主干 Buffer。
- 用于隔离大负载的 Buffer。
- 用于满足 Transition / Cap 的 Buffer。
- 参与多个 Skew Group 平衡的共享 Buffer。
- Clock Gate / Divider / Macro Clock Path 上的关键 Buffer。
- 项目 Flow 或 dont_touch 约束保护的 Buffer。

**删除原则** 先确认它确实冗余，再评估删除效果。不要为了减少 Buffer 数量而破坏时钟树结构。

### 七、案例四：共享 Clock Branch——一个 ECO 可能影响多个 Skew Group

:::fig stage3-l32-6.png | 图 6：两个 Skew Group 共享一个上游 Buffer，修改上游会同时影响两组。
:::

复杂设计中，不同 Clock Tree / Skew Group 可能共享上游时钟网络。如果修改共享 Buffer，两个 Group 的 Insertion Delay 和 Skew 都可能发生变化。

#### 7.1 举例

假设 Group A 和 Group B 共享一个上游 Buffer。你为了改善 Group A 的 Insertion Delay，把共享 Buffer 从 X4 换成 X8。

- Group A 的时钟到达时间可能改变。
- Group B 的时钟到达时间也可能改变。
- 上游负载和下游 Buffer 输入电容可能发生变化。
- 原来满足的 Hold 路径可能出现新的问题。
- 不同 Mode / Corner 的结果可能不一样。

#### 7.2 修改前后必须比较

```tcl
report_ccopt_skew_groups \
    -file reports/skew_groups_before_eco.rpt
# ECO 操作完成后
report_ccopt_skew_groups \
    -file reports/skew_groups_after_eco.rpt
timeDesign -postCTS \
    -outDir reports/setup_after_eco
timeDesign -postCTS -hold \
    -outDir reports/hold_after_eco
```

**工程原则** 不能只检查被选中的那一组 Skew Group。所有与共享节点相关的 Group、Setup / Hold View 都要复验。

### 八、Useful Skew 深度控制：限制 Slack Borrowing

:::fig stage3-l32-7.png | 图 7：限制 Useful Skew 可从相邻寄存器借用的 Slack，避免时钟移动过大。
:::

Useful Skew 可以通过调整 Launch / Capture Clock Arrival 来帮助关键数据路径，但借用过多 Slack 可能让其他路径出现 Setup / Hold 问题。

#### 8.1 查看当前 Useful Skew 设置

```tcl
# 查看当前 useful skew 模式（做 ECO 前确认基线状态）
getUsefulSkewMode
```

#### 8.2 限制最大 Slack Borrowing

```tcl
# 教学示例：0.5ns 不是项目通用阈值
setUsefulSkewMode \
    -maxAllowedDelay 0.5ns
# 再次查看设置
getUsefulSkewMode
```

Innovus 19.11 文档说明，默认允许的延迟为 1 ns；`-maxAllowedDelay` 用于限制 Useful Skew 从相邻寄存器借用的 Slack。若不指定最大值，工具可以按降低 Setup 违例所需的量借用 Slack。

#### 8.3 排除 Boundary Sequential Cells

```tcl
# 如果项目需要排除边界时序单元
setUsefulSkewMode -noBoundary true
```

该设置会排除 Boundary Sequential Cells 的 Useful Skew 计算；如果不设置，工具会把 Boundary Cells 和普通 Sequential Elements 一起考虑。

#### 8.4 Useful Skew 努力等级

```tcl
# 关闭 Useful Skew
setOptMode -usefulSkewCCOpt none
# 标准 Useful Skew
setOptMode -usefulSkewCCOpt standard
# Extreme：只适用于完整 ccopt_design
# 会显著增加运行时间
# setOptMode -usefulSkewCCOpt extreme
```

| 等级 | 含义 | 注意 |
|---|---|---|
| none | 不允许 Useful Skew | 用于对照或项目指定关闭 |
| standard | 允许 Post-CTS 对 Clock Tree 做局部修改 | 通常是标准 Flow 的常见设置 |
| extreme | 完整 CCOpt 中并发优化时钟树与数据路径 | 仅 ccopt_design 支持，运行时间明显增加 |

**非常重要** Useful Skew 不能替代真实 Signoff。不同提取和时序分析工具的延迟计算可能不同；借用过多 Slack 可能在其他分析工具中暴露新的 Setup / Hold 违例。

### 九、Clock Area / Power 优化：减少不必要的 Buffer 和不必要的平衡

:::fig stage3-l32-8.png | 图 8：减少不必要的 Buffer 和平衡可以降低面积、负载，但必须保持电气和时序约束。
:::

CCOpt Useful Skew Scheduling 可以避免对拥有过多 Slack 的 Sink 做不必要的平衡，从而减少 Clock Area 和 Clock Power。

#### 9.1 为什么 Buffer 越多，功耗可能越高？

时钟网络的动态功耗与总电容、供电电压和频率有关。简化关系为：

Pdynamic ≈ α × C × V² × f

| 变量 | 含义 | 优化关注 |
|---|---|---|
| α | 活动因子 | 时钟翻转频繁，活动因子通常较高 |
| C | 总电容 | Buffer Pin Cap、Sink Pin Cap、Clock Wire Cap |
| V | 供电电压 | 由项目电源域和工艺条件决定 |
| f | 时钟频率 | 频率越高，动态功耗通常越大 |

#### 9.2 Buffer Cell 选择原则

- 不要只允许最大驱动单元，过大的单元可能增加面积、输入电容和功耗。
- 不要排除所有小驱动单元，否则工具可能被迫使用更大单元。
- 不要假设 40nm 工艺中 Inverter 一定比 Buffer 更省电；实际要看 Liberty 和设计目标。
- 检查跨 Corner 的驱动能力、Transition、EM 和布线绕行敏感性。
- Clock Buffer 数量减少，不代表 Clock Power 必然降低；还要检查总线电容和负载分布。

**40nm 工艺提醒** Cadence 指南指出，低几何工艺中 Inverter 有时比 Buffer 延迟和功耗更低，但较老工艺中 Buffer 可能更有效率。具体选择必须由实际工艺和库决定。

### 十、PPA 收敛：优化前后怎样判断 ECO 成功？

:::fig stage3-l32-9.png | 图 9：ECO 前后 QoR 对比示例。示例数据为教学虚构，不是实际项目结果。
:::

以下示例用于说明一个 ECO 可能改善部分指标，却同时带来新的代价。

| 指标 | ECO 前 | ECO 后 | 判断 |
|---|---|---|---|
| Worst Skew | 95 ps | 75 ps | 改善 |
| Max Insertion Delay | 0.92 ns | 0.88 ns | 改善 |
| Setup WNS | +0.02 ns | +0.05 ns | 改善 |
| Hold WNS | +0.03 ns | +0.01 ns | 裕量变小 |
| Clock Buffer Area | 1.00 x | 1.04 x | 增加 |
| Clock Power | 1.00 x | 1.02 x | 增加 |
| Transition Violations | 0 | 0 | 保持 |

#### 10.1 ECO 是否成功的判断

- 目标 Clock Branch 的问题确实改善。
- 其他共享 Skew Group 没有出现不可接受的退化。
- 所有活动 Setup / Hold Views 仍满足项目要求。
- Transition / Cap / Fanout 没有新违规。
- Clock Area / Power 在预算内。
- 新增 Buffer 已合法放置，修改后的 Net 已正确布线。
- 修改前后数据库、Log、报告可以追溯。

**验收原则** 如果 Skew 改善了，但 Hold 裕量不足、Transition 违规、面积超预算或其他 Group 变差，就不能简单判定 ECO 成功。

### 十一、真实 Innovus 20.10 GUI：菜单定位和操作步骤

:::fig stage3-l32-10.png | 图 10：你提供的真实 Innovus 20.10 主界面截图。原始状态显示 Not in Memory；本图只标注菜单位置。
:::

#### 11.1 打开 Interactive ECO

- 启动 Innovus 20.10。
- 恢复项目允许执行 ECO 的 Post-CTS / Routed 数据库副本。
- 确认底部不再显示 Not in Memory。
- 在顶部菜单中找到 ECO。
- 选择 Interactive ECO。
- 根据操作目的选择 Add Repeater、Change Cell、Del Repeater 或 Display Buffer Tree。
- 先选中 Layout 中的 Net / Instance，或在表单中填写对象名称。
- 先点击 Eval / Eval All 观察时序影响，再决定是否 Apply。
- 完成 ECO Place / Route 和合法化。
- 重新运行 Setup / Hold / DRV / Clock Tree 报告。

#### 11.2 四个 GUI 标签页

| 标签页 | 用途 | 操作重点 |
|---|---|---|
| Add Repeater | 增加 Buffer / Inverter Pair | 选择 Net / Term、Cell、位置和 Sink |
| Change Cell | 更换或调整已有单元 | 选择实例、Upsize / Downsize / Specified Cell |
| Del Repeater | 删除 Buffer / Inverter Pair | 选择 Only This Instance 或 Whole Buffer Tree |
| Display Buffer Tree | 显示 Buffer Tree 拓扑 | 查看上下游连接和分支结构 |

**截图说明** 你提供的真实截图没有载入设计，也没有展开 Interactive ECO 对话框。因此这里只标注真实主界面菜单，不伪造正在运行的 ECO 表单或芯片版图。

### 十二、完整 Tcl：Clock Tree ECO 教学模板

以下模板演示 Legacy Tcl ECO 的基本顺序。对象名称、Buffer Cell、Net、Term 和物理位置都必须替换为项目真实对象。默认所有修改命令保持注释状态，先检查后再选择执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Clock Tree ECO Teaching Template
# Verify syntax with local man / project Flow.
# =========================================================
set run_id "clock_eco_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save baseline database
saveDesign "$chk_dir/before_clock_eco.enc"
# 2. Baseline reports
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_before.rpt"
# 3. Inspect the buffer tree
# Confirm syntax with local man displayBufTree.
# displayBufTree
# 4. Choose ONE ECO operation only.
# Add a buffer to an entire clock net:
# ecoAddRepeater \
#     -cell CLKBUF_X4 \
#     -net clk_branch_net
# Add a buffer to selected sink terms:
# ecoAddRepeater \
#     -cell CLKBUF_X4 \
#     -term {u_ff1/CK u_ff2/CK}
# Change an existing buffer cell:
# ecoChangeCell \
#     -inst u_cts_buf_123 \
#     -cell CLKBUF_X4
# Delete a confirmed redundant repeater:
# ecoDeleteRepeater \
#     -inst u_cts_buf_123
# 5. Complete ECO placement / routing as required
# ecoPlace
# ecoRoute
# 6. Re-run timing and clock reports
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_after.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_after.rpt"
# 7. Save reviewed database
saveDesign "$chk_dir/after_clock_eco.enc"
puts "CLOCK TREE ECO REVIEW FINISHED: $run_id"
```

#### 12.1 Useful Skew 控制示例

```tcl
# 查看当前 Useful Skew 参数
getUsefulSkewMode
# 限制 Slack Borrowing
# 0.5ns 仅为教学示例
setUsefulSkewMode -maxAllowedDelay 0.5ns
# 标准 Useful Skew Effort
setOptMode -usefulSkewCCOpt standard
```

**命令边界** Interactive ECO 命令的参数和后续布线行为受 Innovus 版本、UI 模式、数据库状态和 ECO 类型影响。Post-Mask ECO 另有命令限制；本课示例不适用于直接修改 Post-Mask 数据库。执行前核对本机 man ecoAddRepeater、man ecoChangeCell、man ecoDeleteRepeater、man ecoPlace、man ecoRoute。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top、Run ID、Innovus 20.10 版本和当前布线状态。
2. 保存 before_clock_eco.enc。
3. 运行 Setup / Hold / Clock Tree / Skew Group 基线报告。
4. 在 CTD 中定位一个 Insertion Delay 异常的 Clock Branch。
5. 使用 Display Buffer Tree 查看该分支的上下游连接。
6. 记录该 Buffer 是否属于多个 Skew Group 或共享 Clock Branch。
7. 选择一个明确需要分担负载的 Clock Net，评估 ecoAddRepeater 的适用性。
8. 先使用 Eval / What-if 检查新增 Buffer 的时序影响。
9. 在独立数据库分支中执行一次受控 Buffer ECO。
10. 完成 ECO Place / Route，并检查合法性。
11. 选择一个驱动能力不合适的 Buffer，评估 ecoChangeCell。
12. 选择一个已经确认冗余的 Buffer，评估 ecoDeleteRepeater。
13. 使用 setUsefulSkewMode -maxAllowedDelay 限制 Slack Borrowing，并记录变化。
14. 检查所有受影响的 Skew Group、Setup / Hold 和 DRV。
15. 比较 Clock Area、Buffer Count、Power、WNS / TNS 和 Congestion。
16. 若结果退化，回滚数据库并记录原因。
17. 保存最终数据库、ECO 命令、Log、报告和结论。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Clock Tree ECO 和重新运行 CTS 有什么区别？ | ECO 尽量局部修改；重新 CTS 可能影响整棵时钟树。 |
| 2 | ecoAddRepeater 的主要作用是什么？ | 在指定 Net 或 Term 上插入 Buffer / Repeater。 |
| 3 | 为什么只选部分 Sink 时需要核对 Term？ | Term 必须属于同一 Net，选错会改变非目标分支。 |
| 4 | ecoChangeCell 主要用于什么？ | 更换已有单元或调整驱动能力。 |
| 5 | ecoDeleteRepeater 什么时候可以使用？ | 确认 Buffer 冗余、删除后不破坏时钟平衡和 DRV 时。 |
| 6 | 为什么 ECO 后还要执行 Place / Route？ | 新增或修改单元可能改变物理位置和连接布线。 |
| 7 | 为什么共享 Buffer 修改后要检查多个 Skew Group？ | 共享上游变化会影响多个下游时钟分支。 |
| 8 | setUsefulSkewMode -maxAllowedDelay 的作用是什么？ | 限制 Useful Skew 从相邻寄存器借用的 Slack。 |
| 9 | 为什么 maxAllowedDelay 不能随便设大？ | 可能改善 Setup，却引入其他路径的 Setup / Hold 风险。 |
| 10 | Useful Skew 为什么可能降低 Clock Area / Power？ | 避免对有过多 Slack 的 Sink 做不必要的平衡。 |
| 11 | 为什么 40nm 不能直接认为 Inverter 比 Buffer 更好？ | 工艺、库和设计目标不同，实际效率需要 Liberty 数据验证。 |
| 12 | ECO 成功最少要检查哪些指标？ | Setup、Hold、Skew、Insertion Delay、DRV、Area、Power 和物理合法性。 |

:::pitfall 不看 Buffer Tree 就直接加 buffer
**现象**：某个 sink 的 skew 大，直接 `ecoAddRepeater` 在那条分支上加了一个。

**事实**：不同位置的插入效果完全不同：

| 插在哪 | 影响 |
|---|---|
| 靠近根（共享段） | 影响所有下游 sink，可能整组都变晚 |
| 靠近该 sink（独占段） | 只影响它自己 |
| 插在已经驱动不足的 buffer 之后 | 可能让 transition 更差 |

**后果**：在共享段插了一个，把整个组都推晚了，原本好的反而违例。

**做法**：先 `gui_ctd_open` 打开 Buffer Tree，确认这条分支从哪里开始独占（不再共享），**在独占段之后动手**。
:::

:::pitfall 改共享分支，只盯着目标 group
**现象**：为了让某个 group 的 skew 变小，在共享的上游分支上换了个强驱动 buffer。目标 group 好了，别的 group 开始违例。

**事实**：共享分支上的任何改动，**所有依赖它的 substree 都会受影响**。

**后果**：修一个坏三个，而且因为影响分散在多个 group，很难一眼看出是这个 ECO 导致的。

**做法**：
- 改之前先看这个分支被哪几个 group 共享；
- 改之后**所有相关 group 的报告都要看**；
- 如果共享太深、影响面太大，考虑改 group 目标（spec）而不是动物理树。
:::

:::pitfall 删 buffer 时误删成对的 inverter
**现象**：想清理冗余 buffer，用 `ecoDeleteRepeater` 删了一个 inverter，结果逻辑反了。

**事实**：有些地方为了不用 buffer（库里可能禁用），会用**两个 inverter 背靠背**代替 buffer。只删其中一个，信号就反相了。

**后果**：功能错误。而且这种错在时序报告里看不出来（延迟也许还更好），只有功能仿真或 LVS 才能发现。

**做法**：删 inverter 时加 `-invPair` 参数，让它把成对的一起删。删完检查那根 net 的逻辑极性。
:::

:::pitfall ECO 后不复验全局
**现象**：目标问题修好了，直接存库交付。

**事实**：ECO 改的是共享结构，可能引入新问题。

**必须复验四项**：
- skew（**所有** group，不只是改的那个）
- insertion delay（有没有整体变长）
- setup / hold（延迟变了时序跟着变）
- DRV（新加的 buffer 可能带来 transition/cap 问题）

**后果**：局部修好、全局变差，而你以为 ECO 是安全的。
:::

:::quiz
Clock Tree ECO 和重跑 CTS 各适用什么场景？| ECO 适合局部、少量路径的问题（几条路径 skew 大、某个分支延迟异常），快且风险小。重跑适合结构性问题（大部分分支都不对、macro 位置大改导致树失效），局部改已经救不回来。
为什么必须先用 Buffer Tree 看清结构再动手？| 因为插入位置决定了影响范围：靠近根（共享段）会影响所有下游 sink，靠近 sink（独占段）只影响它自己。不看就动手，很容易在共享段操作，把整组都改坏。
什么是共享分支？为什么它是 ECO 的最大风险？| 共享分支是多个 skew group 共用的上游路径。改它上面的任何东西，所有依赖它的 group 都会受影响。风险在于影响面分散、难归因，容易「修一个坏三个」。
ecoAddRepeater、ecoChangeCell、ecoDeleteRepeater 各做什么？| ecoAddRepeater 插入新的 buffer/inverter（增加延迟或驱动）；ecoChangeCell 把现有单元换成另一种（改驱动能力或 VT）；ecoDeleteRepeater 删除冗余单元（减少延迟和面积）。
删 inverter 时为什么必须加 -invPair？| 因为有些地方用两个 inverter 背靠背代替 buffer。只删一个会让信号反相，导致功能错误。这个错时序报告看不出来（延迟可能还更好），只有功能仿真或 LVS 能发现。
ECO 之后必须复验哪四项？| skew（所有 group，不只看改的那个）、insertion delay（是否整体变长）、setup/hold（延迟变了时序跟着变）、DRV（新单元可能带来 transition/cap 问题）。
一次 ECO 影响多个 group 时，该怎么决定做不做？| 先看这个分支被几个 group 共享、各自余量多少。如果共享深、其余 group 余量紧，就不该在共享段动手——改 spec（调目标）比改物理树更安全，或者退到更靠下的分支去改。
:::

:::check
- 能判断什么时候用 ECO、什么时候必须重跑
- 知道动手前必须先看 Buffer Tree，确认独占段在哪
- 能区分共享分支与独占段，并预判影响范围
- 会用三条 ECO 命令，并知道 -invPair 的必要性
- 能判断共享太深时应该改 spec 而不是改树
- 掌握 ECO 后必验的四项
:::

### 十四、本课总结与 OptCTS 阶段完成

- 理解 Clock Tree ECO 与重新运行 CTS 的区别。
- 能够使用 CTD 和 Display Buffer Tree 定位异常分支。
- 掌握 ecoAddRepeater 的整网和指定 Sink 两种基本用法。
- 理解 ecoChangeCell 的 Upsize / Downsize 权衡。
- 知道 ecoDeleteRepeater 的使用条件和风险。
- 能够识别共享 Clock Branch 对多个 Skew Group 的影响。
- 掌握 Useful Skew 的 maxAllowedDelay 和 effort 控制。
- 能够评估 Clock Buffer 数量、面积、功耗和电气规则。
- 建立 ECO 前后 QoR 对比、回滚和归档流程。

**OptCTS 阶段完成** 第 31～32 课完成后，你已经学习 Post-CTS 基础优化、Setup / Hold / DRV、Useful Skew、Clock Tree ECO、Buffer 调整和 PPA 收敛。接下来进入 Route 阶段，开始学习信号线布线。

下一课：Route 第 1 / 4 课时 第三十三讲：Routing 基础与 Global Route 实战——理解 Track、Layer、GCell、Congestion、Guide、Net Class 和时钟 / 信号布线的区别。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），ECOs and Interactive Design Editing—Interactive ECO：Adding Buffers、Changing the Cell、Deleting Buffers、Displaying Buffer Trees，pp. 1324–1331。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Clock Tree Synthesis：Controlling Useful Skew Effort in CCOpt、CCOpt Method，pp. 493、496。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Timing：Controlling Useful Skew Optimization，p. 575。

4. Cadence Innovus User Guide, Product Version 19.11，Clock Tree Synthesis：Useful Skew scheduling、Clock Area / Power、CTS cell selection，pp. 484–491。

5. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology for Clock Tree Synthesis，内容包括 Useful Skew 与 Skew-Balanced Clock、CCOpt Debug、CTD、QoR 和 Clock Tree 结构。

版本说明：用户实际软件为 Innovus 20.10。本课命令和界面主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南；不同 20.10 补丁、UI 模式、项目脚本和数据库状态可能存在差异。执行前请用本机 man ecoAddRepeater、man ecoChangeCell、man ecoDeleteRepeater、man ecoPlace、man ecoRoute、man setUsefulSkewMode、man setOptMode 核对。

所有 Clock Net、Buffer Cell、Instance、Sink、时序数值和 QoR 数据均为教学示例，不代表用户真实设计。实际 ECO 必须在可恢复数据库副本上进行，并遵循项目 CTS / Timing / Physical ECO 规范。
:::interview 面试题 · Clock Tree ECO 实操
?为什么必须先用 Buffer Tree 看清结构再动手？| 插入位置决定影响范围：靠近根（共享段）影响所有下游 sink，靠近 sink（独占段）只影响它自己。不看就动手，很容易在共享段操作把整组改坏。| 追问：怎么确认独占段在哪？答：在 Buffer Tree 里找最后一个分支点，往下就只属于这条路径。
什么是共享分支？为什么是 ECO 的最大风险？| 多个 skew group 共用的上游路径。改它上面任何东西，所有依赖它的 group 都受影响。风险在于影响面分散、难归因，容易「修一个坏三个」。| 追问：共享太深怎么办？答：改 spec（调目标）比改物理树安全，或退到更靠下的分支去改。
ecoAddRepeater、ecoChangeCell、ecoDeleteRepeater 各做什么？| addRepeater 插新的 buffer/inverter（增延迟或驱动）；changeCell 把现有单元换成另一种（改驱动或 VT）；deleteRepeater 删冗余单元（减延迟和面积）。| 追问：插 buffer 时 -name 有什么讲究？答：用 fix_drv_0308_01 这种命名，三个月后能看出谁插的、为什么插。
删 inverter 时为什么必须加 -invPair？| 有些地方用两个 inverter 背靠背代替 buffer。只删一个会让信号反相，导致功能错误。这个错时序报告看不出来（延迟可能还更好），只有功能仿真或 LVS 能发现。| 追问：删完还要检查什么？答：那根 net 的逻辑极性，以及时序有没有变化。
ECO 之后必须复验哪四项？| skew（所有 group）、insertion delay、setup/hold、DRV。不能只看改动的那个 group。| 追问：为什么 DRV 也要看？答：新加的 buffer 可能带来 transition 或 cap 问题。
:::
