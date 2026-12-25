---
id: 03-63-innovus-lesson32
no: 66
stage: 3
title: 第 34 课时｜OptCTS 高级优化：Clock Tree ECO 与 PPA 收敛
en: Lesson 32: Advanced OptCTS: Clock Tree ECO and PPA
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 对比 ccopt_pro、按区域复制与按长度反复复制。先找实际驱动，再用半周长和最长 S2S 检查每条分支，复核布线与时序。
---

## 第 34 课时｜OptCTS 高级优化：Clock Tree ECO 与 PPA 收敛 {#l34}

:::note 本课实训
- [跟做 · 用半周长和最长 S2S 决定是否继续复制](/lesson/03-63-innovus-lesson32/#topic-14)
- [跟做 · 按区域复制时钟驱动，读图并试算两侧负载](/lesson/03-63-innovus-lesson32/#topic-13)
- [跟做 · ccopt_pro · 布线后的三组对照实验](/lesson/03-63-innovus-lesson32/#topic-3)
- 主任务（建议实操 30–40 分钟）：OptCTS 时钟树 ECO。
- 交付：一处物理 ECO 或有证据的回退结论。
- 跟做范围：复查所有受影响组；沿用第 26 课的共享分支诊断。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 35–54、75–88 行**　这个参考流程提供 CTS 目标与路由固定点。进阶 ECO 时在副本中先确定共享节点、时钟与数据层边界，再执行单一改变；按受影响组维护回归矩阵。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 只想修一个时钟脚，怎么连旁边的寄存器也变了？
局部工程修改叫 ECO。修改点下游的接收点都可能受影响。先把树上分叉的位置画出来，才知道改一个缓冲器到底是在改一根末梢还是整条支路。
:::

:::goal 比较公共分支与独立分支的影响范围，决定保留还是回退修改。
:::

### 一、Clock Tree ECO 是什么？

> **一句话说清这一课**：这是 CTS 之后更细的「微创手术」——**用 `ecoAddRepeater` / `ecoChangeCell` / `ecoDeleteRepeater` 这几个 ECO 命令，局部加、换、删时钟缓冲器**，来修偏斜、修 DRV、降功耗，同时别影响别的 Skew Group。

打个比方：上一课的 Clock Tree ECO 是「去小区调阀门」，这一课是**拿手术刀在某一根支管上加减一个接头**——刀口很小，但下刀前必须看清周边血管（共享分支、邻组），否则一刀下去影响一片。


:::fig stage3-l32-1.png | 图 1：Clock Tree ECO 只针对异常分支做局部修改，仍需检查共享上游和其他分支。
:::

ECO（Engineering Change Order，工程变更）是在已有实现上做有针对性的修改。只剩少数异常时，先定位问题分支，保留一份随时能恢复的原树。

整棵 Clock Tree 已经建立，某条 Clock Branch 延迟过大、某个 Buffer 驱动能力不足、某个分支负载过重，或者某个 Buffer 被证明是冗余的，这时可以评估使用 ECO 做局部修改。

| 操作 | Legacy Tcl 命令 | 作用 |
|---|---|---|
| 增加 Buffer / Repeater | ecoAddRepeater | 在指定 Net 或指定 Term 上插入 Buffer，必要时分担负载 |
| 更换 Buffer | ecoChangeCell | 调整已有 Buffer 的驱动能力或替换为指定单元 |
| 删除 Buffer | ecoDeleteRepeater | 删除经过分析确认冗余的 Buffer |
| 批量修复时钟布线后的问题 | ccopt_pro | 对照 DRV 和 Skew 修复效果，范围可能跨组 |
| 复制时钟逻辑 | clone_clock_cells | 评估分散负载，复查门控使能、测试逻辑和等价性 |
| 指定位置插入中继 | insertRepeater | 先核对本机命令、目标线网与合法位置 |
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
从某个分支点往下、只有某一个 sink 或 group 使用的那段路径。优先评估这段，改后仍要检查上游负载和相邻分支。
:::

### 二、Clock Tree ECO 操作之前，必须先做什么？

:::fig stage3-l32-2.png | 图 2：ECO 前保存基线、定位对象、What-if 评估，修改后重新布线和复验。
:::

先保存原库和报告，找到异常脚在树上的位置。一次只改一个主要因素。合法化、补线、更新寄生后，用相同的视图和同一批接收脚复查。

#### 2.1 保存原始数据库

```tcl
# 将本行指定的值保存到变量 run_id。
set run_id "clock_eco_01"
# 创建此步骤要写入的目录。
file mkdir checkpoints/$run_id
# 创建此步骤要写入的目录。
file mkdir reports/$run_id
# 保存 ECO 前的数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/$run_id/before_clock_eco.enc
```

#### 2.2 保存基线报告

```tcl
# Setup
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/clock_eco_01/setup_before
# Hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/clock_eco_01/hold_before
# Clock Tree
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/clock_eco_01/clock_trees_before.rpt
# Skew Group
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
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

### 三、时钟布线后用 ccopt_pro · 读懂 261、48 和 252

**接着练**　如果重新分段后边沿好转，Skew 却超标，先保留报告，再从同一原库[试一轮同级复制](/lesson/03-63-innovus-lesson32/#topic-13)。

#### 先找到出问题的那一段

估算时，一根时钟线可以直达最远的寄存器。真实布线时它可能绕过宏单元，多打几个过孔。电阻、电容变了，边沿可能变慢，这个接收脚也可能比旁边的脚晚到。先比较同一根线布线前后的 RC、Slew 和到达时间，确认偏差发生在哪里。

在图形界面选中异常网络，进入 Interactive ECO 的 Display Buffer Tree，填入 Net 后点击 Apply。配合 CTD 从源追到 CK，标出第一个超标的引脚、分叉点和共享它的组。改分叉之前，记得把两边的接收点一起列入复查范围。

**PRO（Post-Route Optimization）** 在这里处理时钟布线后的树。Resizing 是让现有驱动器换一种规格。Rebuffering 会调整分段或增加缓冲器，缩短单级驱动的距离。前者要查允许使用的库单元以及前一级增加的负载，后者要查新增级延迟、用地和绕线。两种方法都可能让某个分支更快或更慢。

:::fig cts-pro-branch.svg | 教学示意。蓝色为原有驱动，橙色为本次改动。对比分叉点两侧，想一想为什么只有远端加一级也会影响偏斜。
:::

#### 先读三张日志，再判断能不能交付

| 时钟树 | 报告中的 Slew 违例数 | 第一处检查 |
|---|---:|---|
| HCLK | 176 | 占四树合计约 67.4%，先排查有没有共同上游 |
| FCLK | 64 | 看最差违例的幅度和分布 |
| SWCLKTCK | 20 | 核实对应工作模式和时钟目标 |
| TRACECLKIN | 1 | 点名查这一个脚是否就在关键分支 |

**先自己算。** 以上合计 261。另一张日志里，主干尝试 71 次，实际调整 12 次。末端尝试 190 次，实际调整 36 次。两组加起来同样尝试了 261 次，这两个 261 就能逐项对应吗？

:::fig cts-pro-stats.svg | 按截图重新排版。左图按时钟树数违例，右图按网络类型数调整动作。两个总数相等，仍需要引脚清单才能一一对应。
:::

:::figset 原图对照 · 先看列名，再看合计
cts-pro-violations.png | ① HCLK 有 176 处。② 最后一棵树只有一处。|47,45 52,82
cts-pro-sizing.png | ① Attempted 合计 261。② Sized 合计 48。③ 下方还说明 48 次调整面积相同。|24,67 35,67 54,84
cts-pro-buffered.png | ① 中间百分比表示执行进度。② 最后一行换行后才看到 buffered 数量。|69,64 10,96
:::

**读日志的答案**

- Sizing 表里的 48 = 12 + 36。日志还写着 213 次未改变，48 次面积相同，升档和降档各 0。48 ÷ 261 ≈ 18.4% 描述尝试中实际调整的比例。单看这张表无法证明有多少违例消失，也不能断言所有驱动都已最大。
- Rebuffering 记录里有 685 个候选被测试、254 个被检测出问题，`buffered` 为 252。进度跑到 100% 只说明这一步跑完了。不同统计阶段的 254 和原报告的 261 不能直接相减。
- **复查才知道修了多少。** 假设同一套检查从 261 条降到 9 条，净减少率才是 (261 − 9) ÷ 261 ≈ 96.6%。9 是演算值，原图没给最终条数。还要把前后名单按视图、检查类型和引脚对齐，查有没有新冒出来的违例。

#### 上机做三组对照 · 每次从同一份已布时钟的数据库开始

在自己的实验副本中，先查 `ccopt_design` 日志里的 `postConditioning`。流程可能已经执行过 PRO。若用现成的 Post-CTS 库，本次衡量的是额外一轮优化的收益。已完成全芯片布线的工程另按项目 Post-Route 流程检查。

以下采用传统界面。先在本机用 `man ccopt_pro` 和属性帮助核对支持范围。19.11 用户指南中 DRV 的重新缓冲默认值为 true，工程脚本还可能覆盖它。做对照时显式设定，不靠猜默认值。示例中两个目标都曾用 60 ps，一个限制边沿翻转时间，一个限制组内偏斜，实际值要按角、树段和组回读。

```tcl
# 先看全局转换时间目标，再单独查有没有局部覆盖
puts [get_ccopt_property target_max_trans] ;# 查询全局转换时间目标，另查局部覆盖
puts [get_ccopt_property target_skew] ;# 查询全局偏斜目标，核对平衡组实际目标
puts [get_ccopt_property post_conditioning_enable_drv_fixing_by_rebuffering] ;# 记录此次运行前的开关
proc saveClockChecks {tag} { ;# 对同一个检查点使用一致的报告口径
    report_ccopt_clock_trees -file ${tag}_trees.rpt ;# 保存时钟树报告并检查详细列表是否被截断
    report_ccopt_skew_groups -summary -file ${tag}_groups.rpt ;# 比较每个组的延迟、偏斜和覆盖
    if {[llength [info commands report_ccopt_clock_tree_violations]]} { ;# 部分环境另有截图中的专用命令
        report_ccopt_clock_tree_violations -file ${tag}_violations.rpt ;# 另存违例明细供比对
    } ;# 没有专用命令时，按本机树报告选项补全明细
} ;# 定义统一的报告入口
saveClockChecks before ;# 每个实验目录都保留自己的原始报告
```

**每次只运行一个方案。** 在三个独立目录恢复同一基线，分别把下方的 `trial` 设为 A、B、C。每次先执行上方代码。A 限制 DRV 修复方式，B 仅放开 DRV 重新缓冲，C 在 B 的基础上允许修偏斜及为此重新缓冲。

```tcl
set trial A ;# 每次恢复副本后只选 A、B 或 C 中的一种
if {$trial ni {A B C}} {error "未知试验组"} ;# 防止错误组名被当作基线
set allowBuffers [expr {$trial ne "A"}] ;# B 和 C 允许为修复电气违例增加缓冲
set fixSkew [expr {$trial eq "C"}] ;# 只有 C 允许额外修偏斜
set_ccopt_property post_conditioning_enable_drv_fixing true ;# 三组都启用时钟电气违例修复
set_ccopt_property post_conditioning_enable_drv_fixing_by_rebuffering $allowBuffers ;# A 关闭此项，观察换规格的能力
set_ccopt_property post_conditioning_enable_skew_fixing $fixSkew ;# C 开启偏斜修复
set_ccopt_property post_conditioning_enable_skew_fixing_by_rebuffering $fixSkew ;# C 同时允许用缓冲调整分支
ccopt_pro ;# 在当前实验副本执行一轮，记录实际生效选项和统计行
# 按工程流程确认放置合法、改线已补齐并更新寄生与时序，再读取结果
saveClockChecks $trial ;# 保存本组结果，与 before 和另外两组比较
```

**怎样选择？** 若 B 的 Slew 违例大幅减少，先对照 A 看哪组 Skew 增大。沿最早和最晚两条分支定位新增驱动，再检查 C 能否恢复时序。三组都要按同一组活动视图复跑 Setup/Hold、门控检查和 DRV，比较布线连通、DRC、面积与功耗。若一轮新增 Hold 违例或破坏了[第 32 课第一轮的 HF 分支](/lesson/03-61-innovus-lesson30/#topic-17)，保留报告并回到检查点，缩小修改范围。

**面试练习**　面试官问“加了 252 个缓冲就修掉 252 条吗？”我会先说明日志记录的是缓冲处理数量。一个分支可能带多个接收脚，插入后也可能仍然超限。我会交出同口径的前后违例清单、最差组偏斜和 Setup/Hold 结果，再说明哪些修改值得保留。

查阅 [Innovus 19.10 命令参考，第 390～391 页](https://studylib.net/doc/26271566/innovustcr) 和 [Innovus 19.11 用户指南中的 PRO 属性](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1449)。

### 四、案例一：使用 ecoAddRepeater 增加 Clock Buffer

**跟做提示**　先保存原树，列出候选位置下游的接收点和所属组。只在副本上做一次改动，再对照延迟、偏斜、电气限制以及建立和保持。若别组出现新违例，回到原树重新选点。

:::fig stage3-l32-3.png | 图 3：通过增加 Repeater 将部分 Sink 从原 Driver 分离出来。
:::

适用场景：某个 Clock Net 负载较大、Transition 超限，或者需要将部分非关键 Sink 从关键分支上分离。

#### 4.1 给整条 Net 增加 Buffer

```tcl
# 教学示例：替换为真实 Clock Net 和合法 Buffer 单元
# 第 1 行　在指定网络或端点插入中继单元。
# 第 2 行　给主命令传入 -cell 这一配置项。
# 第 3 行　限定操作涉及的网络。
ecoAddRepeater \
    -cell CLKBUF_X4 \
    -net clk_branch_net
```

#### 4.2 只给指定 Sink 增加 Buffer

```tcl
# 只选择同一 Net 上需要分担负载的 Sink Term
# 第 1 行　在指定网络或端点插入中继单元。
# 第 2 行　给主命令传入 -cell 这一配置项。
# 第 3 行　指定要处理的端口或引脚。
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
# 第 1 行　用批准的等效 Master 替换指定实例。
# 第 2 行　给主命令传入 -inst 这一配置项。
# 第 3 行　给主命令传入 -cell 这一配置项。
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
# 第 1 行　删除目标中继实例或反相器对，随后复查连通。
# 第 2 行　给主命令传入 -inst 这一配置项。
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

**先看例子**　一个缓冲器下接两支，左边 3 个接收点，右边 5 个。改分叉前的缓冲可能影响 8 个点，只改左支还要检查左边的 3 个点和上游负载。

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
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/skew_groups_before_eco.rpt
# ECO 操作完成后
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/skew_groups_after_eco.rpt
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/setup_after_eco
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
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
# 查询当前有用偏斜的范围和设置。
getUsefulSkewMode
```

#### 8.2 限制最大 Slack Borrowing

```tcl
# 教学示例：0.5ns 不是项目通用阈值
# 第 1 行　指定有用偏斜的启用范围或允许借用量。
# 第 2 行　给主命令传入 -maxAllowedDelay 这一配置项。
setUsefulSkewMode \
    -maxAllowedDelay 0.5ns
# 再次查看设置
# 查询当前有用偏斜的范围和设置。
getUsefulSkewMode
```

Innovus 19.11 文档说明，默认允许的延迟为 1 ns；`-maxAllowedDelay` 用于限制 Useful Skew 从相邻寄存器借用的 Slack。若不指定最大值，工具可以按降低 Setup 违例所需的量借用 Slack。

#### 8.3 排除 Boundary Sequential Cells

```tcl
# 如果项目需要排除边界时序单元
# 指定有用偏斜的启用范围或允许借用量。
setUsefulSkewMode -noBoundary true
```

该设置会排除 Boundary Sequential Cells 的 Useful Skew 计算；如果不设置，工具会把 Boundary Cells 和普通 Sequential Elements 一起考虑。

#### 8.4 Useful Skew 努力等级

```tcl
# 关闭 Useful Skew
# 配置优化中有用偏斜的使用。
setOptMode -usefulSkewCCOpt none
# 标准 Useful Skew
# 配置优化中有用偏斜的使用。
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

:::fig stage3-l32-10.png | 图 10：真实 Innovus 20.10 主界面截图。原始状态显示 Not in Memory；本图只标注菜单位置。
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

这张空会话截图只用来找菜单入口。在设计副本里打开 ECO 操作界面，先核对实例全名和下游范围。

### 十二、完整 Tcl：Clock Tree ECO 教学模板

以下模板演示 Legacy Tcl ECO 的基本顺序。对象名称、Buffer Cell、Net、Term 和物理位置都必须替换为项目真实对象。默认所有修改命令保持注释状态，先检查后再选择执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Clock Tree ECO Teaching Template
# Verify syntax with local man / project Flow.
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "clock_eco_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save baseline database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/before_clock_eco.enc"
# 2. Baseline reports
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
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
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_after.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_after.rpt"
# 7. Save reviewed database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/after_clock_eco.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CLOCK TREE ECO REVIEW FINISHED: $run_id"
```

#### 12.1 Useful Skew 控制示例

```tcl
# 查看当前 Useful Skew 参数
# 查询当前有用偏斜的范围和设置。
getUsefulSkewMode
# 限制 Slack Borrowing
# 0.5ns 仅为教学示例
# 指定有用偏斜的启用范围或允许借用量。
setUsefulSkewMode -maxAllowedDelay 0.5ns
# 标准 Useful Skew Effort
# 配置优化中有用偏斜的使用。
setOptMode -usefulSkewCCOpt standard
```

**命令边界** Interactive ECO 命令的参数和后续布线行为受 Innovus 版本、UI 模式、数据库状态和 ECO 类型影响。Post-Mask ECO 另有命令限制；本课示例不适用于直接修改 Post-Mask 数据库。执行前核对本机 man ecoAddRepeater、man ecoChangeCell、man ecoDeleteRepeater、man ecoPlace、man ecoRoute。

**实机对照 ·** 动手做 ECO 前先锁定实例和 Master。保留原始位置与上游分支，作为恢复依据。

:::fig stage3-project-clock-cell-properties.png | 《04 innovus项目》中的真实 Attribute Editor。①读 Name，定位该单元实例。②读 Cell Type，确认库 Master。③核对位置、方向与状态，结合 Clock Tree 报告判断它在哪条分支上。
63,23
63,35
64,58
:::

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
改动只涉及一个实例，回归也只看它自己可以吗？|要覆盖下游接收点、相关路径和受负载影响的上游。例如按面积复制 ICG，分区等大也可能负载不同，还要复查 EN、测试使能、门控时序和等价性。
ecoAddRepeater 和 ecoChangeCell 分别解决什么问题？|前者在指定位置加一个缓冲器（或反相器），用来补延迟或增强驱动；后者把已有单元换成别的驱动档位。
为什么删掉一个「看起来多余」的时钟 Buffer 前要特别小心？|它可能同时驱动多个 Sink 或位于共享分支上，删掉会改变一大片的延迟和偏斜。
ecoChangeCell 把 Buffer 换大驱动，Skew 一定改善吗？|不一定。换大驱动缩短本级延迟，但会增加上一级负载，可能让上游分支变慢，要重跑报告看整组。
做 Clock Tree ECO 之前必须做什么？|备份数据库、确认目标网和实例名、记录当前 QoR，并确认改动只影响预期的那一组。
ECO 后为什么一定要重新合法化（refinePlace）？|新加或换掉的单元要落在合法 Row/Site 上，否则会引入重叠或 off-row。
为什么共享时钟分支上的 ECO 会影响多个 Skew Group？|上游公共段的延迟一变，下游所有分组一起受影响，所以改前要看共享关系、改后要查邻组。
Clone Cells by Half Area 是做什么的？|把一个驱动单元拆成两个各带一半负载的克隆，缩短分支、减小负载，但要检查面积和布线代价。
:::
:::

:::check
- 能判断什么时候用 ECO、什么时候必须重跑
- 知道动手前必须先看 Buffer Tree，确认独占段在哪
- 能区分共享分支与独占段，并预判影响范围
- 会用三条 ECO 命令，并知道 -invPair 的必要性
- 能判断共享太深时应该改 spec 而不是改树
- 掌握 ECO 后必验的四项
- 能根据负载分布选择复制或分段，并检查两边的接收脚及上游负载
:::

### 十三、Clone Cells by Half Area · 让两组接收点各有一个驱动

**先做一道选择题。** 一个时钟门控单元带着上、下两片寄存器，远端边沿太慢。上一轮 PRO 在远端串入一级 Buffer，Slew 好了，但两片寄存器收到时钟的时间差变大。还有别的办法吗？

可以试试 **Clone（复制，也叫 Replicate）**。保留原单元，再复制一个功能相同的单元，原件带一组，副本带另一组。同一级有两个驱动，每个只负责自己的输出网络。上游要同时带两个输入，两个输出不能短接。

| 看哪里 | 串入一级 Buffer | 并排复制原驱动 |
|---|---|---|
| 从源到远端数级数 | 这条支路多经过一级 | 复制本身不增加串联级数 |
| 可能的收益 | 把长线分段、分担负载 | 让分散的接收点就近取时钟 |
| 可能的代价 | 新增单元延迟，原来两支的平衡可能改变 | 上游多带一个输入，门控使能和测试使能也可能更重 |
| 优先试哪种 | 一条长线通向远处的一小组负载 | 明显分成两片，且两侧都有合法放置空间 |

两种方案都要看布线后的总延迟。多一级的单元延迟可能被更短的线抵消，少一级的方案也可能因上游负载加重而变慢。

#### 1　先看形状，再看每一边带了谁

用一个矩形把这个驱动下游的接收点框起来，这就是本例讨论的区域。课件里的 `-halve_area` 示例沿跨度较长的方向取中点。**高的框上下分，画横线。宽的框左右分，画竖线。** 这是根据两组截图归纳的读图方法。实际分配、合法位置及近似正方形时的处理，查本机帮助和运行结果。

:::fig cts-clone-split.svg | 高清教学示意。虚线画在长边的中点，圆点表示接收脚，方块表示两个驱动。两组示例都把面积平分，点数却分别为 3 和 5。
:::

:::figset 原图 1～4 · 对照布局看两种切法
cts-clone-tall-before.png | ① 红圈附近是原驱动。② 观察最上方的远端。③ 再看左下方的接收点。|68,65 67,8 34,89
cts-clone-tall-after.png | ① 青色连接聚在上方。② 紫色连接聚在下方。先辨认两组，再看各自的驱动位置。|51,20 33,70
cts-clone-wide-before.png | ① 左侧负载。② 右上负载。③ 对照下图看驱动怎么分开。|18,52 62,25 78,66
cts-clone-wide-after.png | ① 左侧箭头。② 右侧箭头。两处是课件提示的检查位置，实际归属要查连接。|28,56 87,17
:::

**算一笔负载账。** 假设上半区 A 有 3 个输入脚，每脚 4 fF，线电容 18 fF。下半区 B 有 5 个输入脚，每脚 4 fF，线电容 6 fF。A 合计 30 fF，B 合计 26 fF。脚少的 A 反而更重。这里只用引脚电容加互连电容做心算，实际用提取结果复核。

#### 2　在 CTD 找候选，回布局窗口核对

:::figset 原图 5 · 从 CTD 找到候选分支
cts-clone-ctd.png | ① 沿虚框观察同一排候选节点。② 顺着竖线追到下游。回布局窗口核对实例、负载分布与控制信号。|52,18 50,51
:::

Clock Tree Debugger（CTD）适合查谁驱动谁。布局窗口才看得出两片负载离多远。图中纵轴刻度没有完整展示，不能凭红色标记的高度报出具体延迟。点选**一个驱动实例**，检查它的输出网、下游 Sink 名单、最远脚和所有受影响的 Skew Group。多选时先排除彼此是上下级的候选，避免第一处修改改变第二处的判断依据。

从原始 Post-CTS 检查点恢复一个新副本，和 PRO 用同一基线。不要在前一次试验结果上接着改。先记录候选的放置状态、保护属性和相关网络。讲义里的 `run_reset.tcl` 是项目脚本。先读脚本，只按项目允许的范围解除保护，不要照抄绝对路径或解锁整棵树。若脚本删除驱动或重置整树，它不适合本练习。

#### 3　先预览名单，确认后才执行

以下沿用课件的 Innovus 传统界面写法。`clone_clock_cells -gates ... -halve_area` 的可用性和允许的单元类型需在本机确认。先查 `man clone_clock_cells` 或工程封装说明。命令存在也不代表支持这个选项。没有对应帮助时，完成读图和负载实验即可。

```tcl
# 预览：先检查选中的对象，不改数据库
proc previewClockClone {} { ;# 统一检查预览和执行时选中的对象
    if {![llength [info commands clone_clock_cells]]} {error "当前环境没有复制命令"} ;# 缺少命令时停止
    set picked [dbGet selected] ;# 从布局窗口取得当前选中的对象
    if {![llength $picked] || $picked eq "0x0"} {error "请先选择驱动实例"} ;# 拒绝空选择
    foreach obj $picked { ;# 逐个检查，防止误把线网或引脚当作实例
        if {[dbGet $obj.objType] ne "inst"} {error "只允许选中实例"} ;# 混合选择时重新框选
        puts [list [dbGet $obj.name] [dbGet $obj.cell.name] [dbGet $obj.pStatus]] ;# 对照实例名、库单元和放置状态
    } ;# 检查完全部对象
    return [lsort -unique [dbGet selected.name]] ;# 返回排序去重后的完整实例名
} ;# 预览不改变设计
set inst [previewClockClone] ;# 固定本次候选名单
puts [list [llength $inst] $inst] ;# 核对个数与完整层级名，再做人工审核
```

这段只查对象类型，普通数据单元也可能是 inst。逐个确认它确实在时钟树上，允许复制且未受保护。先在一个实例上完成整套验证，再考虑多个。下面的白名单默认留空，填入已经审核的完整实例名后才能执行。

```tcl
# 执行：把审核和修改放进同一个过程，任一检查失败就退出
proc applyClockClone {inst approved} { ;# 把审核和修改放进同一个过程，任一检查失败就退出
    if {![llength $approved] || [lsort -unique $approved] ne $inst} {error "审核名单与候选不一致"} ;# 拒绝空名单或错误名单
    if {[previewClockClone] ne $inst} {error "选择已变化，请重新预览"} ;# 再次核对对象类型与完整实例名
    clone_clock_cells -gates $inst -halve_area ;# 对审核过的一个或多个驱动请求按区域复制
} ;# 到这里仅定义操作，尚未执行
set approved {} ;# 替换为审核过的实例列表，单个示例为 {u_core/u_icg0}
applyClockClone $inst $approved ;# 缺少审核或选择改变时，不会执行复制
```

**多选练习。** 在新的基线副本选两个互不依赖的驱动，重新运行预览，将审核名单写成 `{u_core/u_icg0 u_core/u_icg1}` 这样的 Tcl 列表。同一条命令传入多个名字，逐项查日志里哪些成功、跳过或失败。若要每一步都能回退，就每次只处理一个，验收后再选下一个。不要把批量提交理解成所有候选都已成功复制。

#### 4　看到两个驱动后，还差合法化、布线和复查

**先核对连接。** 原先的接收脚应分别归到两条输出网。把两份名单合起来和原表比较，检查漏接、重接及意外新增。若复制的是 ICG，核对两边的时钟输入、EN、测试使能、有效极性和电源域，复查门控时序与功能、扫描模式下的等价性。

```tcl
# 改完实例后重新合法化，确认新旧实例都落在合法位置
refinePlace ;# 在实验副本按流程合法化，确认新旧实例落在合法位置
checkPlace ;# 检查重叠、行和放置约束，失败时先处理再布线
```

**再选布线方式。** 课程示例采用下面的 CCOpt 时钟布线入口。已完成真实布线的 Post-CTS 库先确认改线范围和路由引导是否有效。若项目要求增量 ECO 布线，就走项目流程，避免重复执行两套布线。

```tcl
# 仅当 CCOpt 数据和布线引导有效、项目允许时，才做时钟网布线
route_ccopt_clock_tree_nets ;# 仅在 CCOpt 数据和布线引导有效、项目允许时执行时钟布线
```

按 [Innovus 19.10 命令参考，第 565 页](https://studylib.net/doc/26271566/innovustcr)，这个命令使用 CCOpt 的路由引导。不能假定它只碰刚才选中的几条网。确认改动范围，按项目恢复应有的保护属性，复查开路、短路、DRC 和连通性，更新寄生与时序，再按[上一节的报告流程](/lesson/03-63-innovus-lesson32/#topic-3)比较相同视图、相同接收脚。

#### 5　验收题 · 边沿达标了，能交付吗？

以下为独立教学数据。假设目标 Slew ≤ 60 ps、组内 Skew ≤ 50 ps，Setup 与 Hold 余量都要非负。三行均从同一原库出发，表中取同一检查范围的最差值。

| 方案 | Slew | Skew | Setup 余量 | Hold 余量 |
|---|---:|---:|---:|---:|
| 原树 | 83 ps | 32 ps | +30 ps | +18 ps |
| 串入 Buffer | 49 ps | 71 ps | +19 ps | −6 ps |
| 复制驱动 | 56 ps | 43 ps | +22 ps | +8 ps |

**我的判断**　串入 Buffer 让边沿最快，但偏斜超出目标 21 ps，Hold 也有违例。复制方案的四个数都合格，值得继续验证。回查上一级的负载和 Slew、两边的插入延迟、所有受影响组和视图、门控检查、等价性、面积与功耗。若上游出现新违例，或测试模式有脚收不到时钟，就回退到原库。

**面试追问**　“为什么不直接多插一个 Buffer？”我会先看接收点分布。如果远端问题集中在一条长线上，我先试分段。如果两片负载相隔很远，而新增一级会打破已有平衡，我会试同级复制。最后拿同一基线出发的两套布线后报告比较，确认问题有没有转移到上游。

### 十四、Repeatedly Cloning · 什么时候需要继续复制？

[上一节按区域对半分](/lesson/03-63-innovus-lesson32/#topic-13)，你决定先分一次。这次给工具一个长度目标，让它尝试继续拆分。先看你担心的是**整片负载铺得太开**，还是**其中一个接收脚离驱动太远**。

:::fig cts-repeat-distance.svg | 左侧看所有端点围成的外框，右侧从驱动出发逐条追到接收脚。两个例子来自不同的网，示意图不按比例绘制。
:::

#### 1　Half Perimeter 看外框

把这一段网上的驱动脚和接收脚一起圈进最小的轴对齐矩形。宽度是最右点减最左点，高度是最高点减最低点。矩形半周长（HPWL）就是**宽 + 高**。同一组端点不动，线在中间多绕一个弯，外框可以完全不变。

:::figset 原图 1、2 · 看清外框和两条尺子
cts-repeat-box.png | ① 先圈所有端点。② 只读横向和纵向跨度，框里的白色走线不用逐段相加。|23,11 77,80
cts-repeat-ruler.png | ① 横向约 89 µm。② 纵向约 41 µm。③ 总读数约 130 µm。|44,77 77,43 88,11
:::

课件中的 `CTS_180` 约为 130 µm，试设 60 µm。假设四个子区宽和高都恰好减半，子区半周长仍约 65 µm。实际重新分配后，每组按自己真正的端点重新量，空白部分不会撑大新外框。**130 和 60 不能直接算出会有几份副本。**

课件记录新增两个驱动。若原件保留，就是三个驱动分担负载。某个子区没有接收脚是合理解释，要从新网的接收脚清单和日志验证。仅凭名字出现 `clone`、`clone_1`，不能证明工具先建了四份又删掉一份。

#### 2　S2S Length 看最远一条支路

从当前这根网的源脚出发，沿连接分别量到每一个接收脚，取其中最大值。共享线段在每条经过它的路径里都要计入。若算整根网的总线长，共享段只算一次。

:::figset 原图 3、4 · 从源头追最远的接收脚
cts-repeat-longest.png | ① 红圈是源脚。② 沿白色网络走到黄色圈出的远端。黄色手绘线用于提示方向。|17,94 32,7
cts-repeat-divided.png | ① 上方一组。② 下方一组。重新布线后两组都要重新量最长支路。|31,16 58,59
:::

另一个例子 `CTS_43` 的最长、次长支路约 45 和 38 µm。阈值 30 µm，分别超出约 15 和 8 µm。若两条路共用 20 µm，且只有这两个接收点，那么整网线长是 20 + 25 + 18 = 63 µm，最长 S2S 仍是 45 µm。这里的共用长度是教学假设。

课件记录新增一个驱动。分组后的驱动靠近各自负载，最远距离有机会缩短。还要检查障碍物和实际走线。两个驱动都落在各自区域中间，也不能证明每条路都短于 30 µm。

#### 3　上机 · 从网反查驱动，每次只试一种目标

每个案例从自己的原始 Post-CTS 副本起跑。保留改前报告、布局和保护状态，按上一节确认允许修改的实例。下面两组网名来自课件，其他工程要换成实际名称。先在本机核对 `man clone_clock_cells`，确认支持所选参数、驱动类型、距离单位和估算方式。下文按课件中的 µm 举例，不能把内部估算和最终提取线长混用。

```tcl
# 从准确网名出发，检查这条时钟网是不是单驱动内部时钟网
proc inspectClockNet {netName} { ;# 从准确网名出发，限定为单驱动内部时钟网
    deselectAll ;# 清除旧选择，避免混入上一轮对象
    selectNet $netName ;# 在 GUI 高亮当前目标网
    if {[dbGet selected.name] ne $netName} {error "未选中唯一目标网"} ;# 示例只处理确切命中的单网
    set drivers [dbGet -e selected.instTerms.isOutput 1 -p] ;# 找到接在该网上的实例输出脚
    if {[llength $drivers] != 1 || $drivers eq "0x0"} {error "请核查源脚和网类型"} ;# 无源或多源时停止
    set gate [dbGet $drivers.inst.name] ;# 从输出脚回到驱动实例，避免手抄层级名
    if {$gate eq "" || $gate eq "0x0"} {error "未取得驱动实例"} ;# 防止空名称进入后续查询
    puts [list $netName $gate [dbGet $drivers.inst.cell.name]] ;# 对照网名、实例名和库单元
    return $gate ;# 将真实驱动名交给后续步骤
} ;# 完成查询定义
set netName uCORTEXM3/CTS_180 ;# 先用半周长案例，另一个案例单独恢复副本
set gate [inspectClockNet $netName] ;# 在 CTD 和版图上双向确认驱动
set before [get_ccopt_clock_tree_cells *] ;# 保存当前树单元清单，供复制后做差集
```

原笔记的第一处驱动名前缀写成了 `uCORTEXM/`，而网名使用 `uCORTEXM3/`。这里用查询结果。第二个例子将上面网名替换为 `uCORTEXM3/u_cm3_nvic/CTS_43` 后重新查询。不要把网名传给 `-gates`。

```tcl
# 默认只预览、不执行；审核通过后才允许改数据库
proc tryClockLimit {netName gate approved metric} { ;# 默认不执行，审核后才允许改库
    if {![llength [info commands clone_clock_cells]]} {error "请检查工具版本"} ;# 确认命令存在
    if {$approved eq "" || $approved ne $gate} {error "未审核该驱动"} ;# 只接受人工确认的完整实例名
    if {[inspectClockNet $netName] ne $gate} {error "网的驱动已改变"} ;# 重新确认连接，拒绝沿用过期结果
    if {$metric eq "hp"} { ;# 课件案例一，按外框半周长尝试分组
        clone_clock_cells -gates [list $gate] -half_perimeter 60 ;# 将半周长目标设为 60
    } elseif {$metric eq "s2s"} { ;# 课件案例二，按源到接收脚长度尝试分组
        clone_clock_cells -gates [list $gate] -s2s_length 30 ;# 将最长支路目标设为 30
    } else {error "请选择 hp 或 s2s"} ;# 拒绝未识别的参数
} ;# 定义结束，先查本机帮助与允许修改的范围
set approved {} ;# 审核后手填完整驱动名，空值会中止操作
tryClockLimit $netName $gate $approved hp ;# 第二例换网并重新审核后改用 s2s
```

#### 4　查新增、查归属，再量一次

```tcl
# 按前缀初筛时钟单元，注意可能包含原件或同名前缀的其他实例
puts [get_ccopt_clock_tree_cells ${gate}*] ;# 按前缀初筛，可能包含原件或同名前缀的其他实例
set added {} ;# 准备记录相对本次基线新增的名字
foreach cell [get_ccopt_clock_tree_cells *] { ;# 遍历当前时钟树实例
    if {[lsearch -exact $before $cell] < 0} {lappend added $cell} ;# 只保留原清单里没有的完整名字
} ;# 完成集合比较
puts [list [llength $added] $added] ;# 输出新增候选，仍需逐个确认上下游连接
```

同一次只改一根网。核对原驱动和各副本的输入、输出网及负载归属，确认未漏接或重接。按上一节完成合法化、补线、连通性与 DRC 检查，更新寄生和时序。对每条新网记录驱动、接收脚数、HPWL、最长 S2S、最差 Slew，再检查上游负载、组内 Skew、Setup/Hold 和面积功耗。若门控被复制，还要查使能和测试模式。

**课后判断**　某支路外框达标，最长 S2S 仍超标，先看什么？先高亮最远脚，检查宏遮挡、跨层绕线和驱动位置。继续收紧阈值可能增加副本和功耗，也可能因保护或位置限制毫无改善。复制和重新缓冲能调整局部分支，完整 CTS 还需定义时钟根、识别门控、建立平衡组、约束树形、布线并完成多视图验收。
