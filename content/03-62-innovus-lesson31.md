---
id: 03-62-innovus-lesson31
no: 65
stage: 3
title: 第 33 课时｜OptCTS 优化实战：时钟树与数据路径联合优化
en: Lesson 31: OptCTS Optimization Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 练习 Useful Skew 的可借范围，比较提前发射与推迟捕获，再验证同一 SRAM 时钟对读写四项裕量的影响。
---

## 第 33 课时｜OptCTS 优化实战：时钟树与数据路径联合优化 {#l33}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：OptCTS 数据路径优化。
- 交付：最小改动前后 Setup、Hold、DRV 对照。
- 跟做范围：查明完整 CCOpt 已经做过哪些优化。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**06 段第 28–40 与 73–81 行**　以固定时钟路由与联合 Setup/Hold/DRV 选项为起点，比较只改数据路径和局部时钟方案的范围。按同一 View 看目标及扫描/其他组的退化。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-postcts)
:::

:::scene 中间这段数据差 20 ps，能从前后两段借一点吗？
有用偏斜就是有意调整某个时钟沿的到达时间。中间寄存器接收上一段数据，同时发出下一段数据。把它的时钟推迟，上一段多了时间，下一段就少了时间。
:::

:::goal 在三段相邻路径上算清调早发射和调晚捕获分别影响谁。
:::

### 一、OptCTS 是什么？为什么 CTS 后还要优化？

> **一句话说清这一课**：CTS 把时钟树建好了，但**时钟变成真实的之后，Setup/Hold/DRV 都可能出问题**。OptCTS（Post-CTS Optimization）就是在时钟树已定的前提下，**修 Setup、修 Hold、修 DRV**，并学会用 Useful Skew 在相邻路径间「借时间」。

打个比方：管网通水后压力实测出来了——有的楼层水压偏低（Setup 来不及），有的支路水流冲太快（Hold 守不住），有的管子接头太细（DRV）。OptCTS 就是**在不重建整个管网的前提下调阀门、换管径、加缓冲**。


:::fig stage3-l31-1.png | 图 1：OptCTS 同时关注 Clock Network 与 Data Path。
:::

CTS 建立时钟树以后，时钟已经能够到达各个寄存器，但这不代表所有数据路径都满足时序。Post-CTS Optimization 要根据真实时钟到达时间继续优化数据路径、电气规则和必要的时钟偏斜。

| 阶段 / 名称 | 主要工作 | 重点目标 |
|---|---|---|
| CTS / CCOpt-CTS | 建立 Clock Tree、插入 Buffer / Inverter、平衡时钟 | 时钟到达、Skew、Transition |
| Post-CTS Optimization / OptCTS | 利用真实时钟路径继续优化数据路径和 DRV | Setup、Hold、DRV、面积与功耗 |
| Post-Route Optimization | 基于详细布线和更准确寄生继续修复 | 最终时序、SI、DRV、PPA |

#### 1.1 用一个简单例子理解

想象两个寄存器 F1 和 F2：时钟已经送到 F1 和 F2，但 F1 到 F2 的数据路径太长，数据赶不上捕获时钟；或者数据路径太短，数据过早变化。

- Setup 问题：数据太晚，需要加快数据路径，或在时序允许范围内调整时钟到达。
- Hold 问题：数据太早，需要增加数据路径延迟，或评估时钟偏斜。
- DRV 问题：Transition / Cap / Fanout 超限，需要修复电气负载。
- Area Reclaim：时序裕量允许时，尝试减小过强单元、回收面积。

**核心概念** OptCTS 不是重新无条件建一棵时钟树，而是在已建立的时钟网络基础上，让 Clock Path 与 Data Path 更好地配合。

:::term Baseline | 基线
优化前记录的一组关键数字（WNS、TNS、违例数、DRV 数、面积、buffer 数）。**没有基线就无法判断优化是否有效**——只看优化后的绝对值，可能还不如之前。
:::

:::term Incremental Optimization | 增量优化
只对受影响的局部做优化，不重跑整片。比全量优化快得多，风险也小，适合已经收敛得差不多、只有少数路径需要调整的情况。
:::

### 二、先区分完整 CCOpt 与 CCOpt-CTS：决定是否需要额外 Setup Optimization

这一步非常重要。不同 CTS Flow 的后续命令不能混用。

| 流程 | CTS 命令 | CTS 后 Setup 优化 |
|---|---|---|
| 完整 CCOpt | ccopt_design | 通常不需要额外 Post-CTS Setup Optimization，因为 CCOpt 已结合 CTS 和 Post-CTS 风格的数据路径优化。 |
| CCOpt-CTS | ccopt_design -cts | 独立 CTS / Global Skew Balancing；根据报告和项目 Flow，通常还要执行 Post-CTS Setup / Hold / DRV 优化。 |

```tcl
# 完整 CCOpt：CTS + 时钟与数据路径并发优化
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# 独立 CCOpt-CTS：仅 CTS / Global Skew Balancing
# ccopt_design -cts
```

Cadence Innovus User Guide 19.11 明确说明：完整 CCOpt 通常不需要额外 Post-CTS Setup Optimization；CCOpt-CTS 则与完整 CCOpt 不同。

**本课执行规则** 先看你第 32 课保存的 Run Log。如果使用完整 ccopt_design，不要机械重复跑一遍 optDesign -postCTS setup。仍然要检查剩余 Hold / DRV，并按项目 Flow 处理。

### 三、OptCTS 优化前：先建立 Timing / DRV 基线

:::fig stage3-l31-2.png | 图 2：OptCTS 的标准闭环：保存基线、检查时序、定位路径、优化、复验。
:::

优化前必须保存数据库和报告。没有基线，就无法证明优化是否真正有效。

#### 3.1 保存数据库

```tcl
# 将本行指定的值保存到变量 run_id。
set run_id "optcts_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 保存优化前的 Post-CTS 数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_before_opt.enc"
```

#### 3.2 生成 Setup / Hold / Clock Tree 报告

```tcl
# Setup / DRV 基线
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# Hold 基线
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# Clock Tree / Skew Group
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_before.rpt"
# 当前时钟和 MMMC 视图
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
```

#### 3.3 优化前记录什么？

| 类别 | 必须记录 |
|---|---|
| Setup | WNS、TNS、Violating Paths、最差 Startpoint / Endpoint |
| Hold | WNS、TNS、Violating Paths、最差 Hold Endpoint |
| Clock | Skew Group、Min / Max ID、Insertion Delay、最差 Sink |
| DRV | Max Transition、Max Capacitance、Max Fanout 违规数量 |
| PPA | Cell Area、Clock Cell Area、Power（若已有可靠报告） |
| 环境 | Run ID、Top、SDC、MMMC、Liberty、RC Corner、Innovus 版本 |

**先定位再优化** 若 Post-CTS Slack 突然大幅恶化，先确认 Propagated Clock、Clock Uncertainty、Skew 是否符合预期；如果负裕量集中在 ICG 端点，要检查 Clock Gating Check，而不是直接把它当成普通 Reg-to-Reg 路径。

:::term Effort Level | 优化力度
工具优化某个路径组时投入的努力程度（low / medium / high）。设 high 会投入更多算力和优化动作，效果更好但更慢、代价更大。通常只对关键组设 high。
:::

### 四、Setup Optimization：让数据按时到达

:::fig stage3-l31-3.png | 图 3：Setup 优化可以加快数据路径，也可能利用允许范围内的时钟偏斜。
:::

Setup 关注数据是否能在捕获寄存器的采样边沿之前到达。Post-CTS 后真实 Launch / Capture Clock Path 已经进入时序计算。

#### 4.1 先检查 Post-CTS Setup

```tcl
# 报 setup 时序（慢角），作为 setup 优化的基线
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postcts_setup_before
```

#### 4.2 若采用 CCOpt-CTS，按项目 Flow 执行 Setup 优化

```tcl
# 仅用于 CCOpt-CTS 或项目明确要求的 Post-CTS Setup 修复
# 第 1 行　执行时钟树后优化，具体范围取决于当前模式。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS \
    -outDir reports/postcts_setup_opt
```

Post-CTS 优化可能对关键数据路径执行 Cell Sizing、Buffer Insertion / Removal、局部重构，并利用 Useful Skew 改善时序。实际采用哪些变换由优化引擎、约束和设计状态决定。

#### 4.3 Setup 优化后检查

- WNS 是否改善，TNS 是否减少。
- 关键路径是否从原来的 Endpoint 转移到其他路径。
- 是否出现新的 Hold 违例。
- Clock Skew / Insertion Delay 是否发生明显变化。
- 是否增加了 Cell Area、Buffer 数量或功耗。

**完整 CCOpt 注意** 如果原始 CTS 使用的是完整 ccopt_design，额外 Setup 优化通常不需要。若确有残余问题，先检查报告、Flow 和本机命令帮助，再决定是否做增量优化。

### 五、Hold Optimization：防止数据过早变化

:::fig stage3-l31-4.png | 图 4：Hold Fix 常通过插入 Delay Buffer 增加数据路径延迟。
:::

Hold 检查关注数据在捕获边沿之后是否保持稳定。Hold Fix 通常通过插入 Delay Cell / Buffer 或 Resize 增加数据路径延迟。

#### 5.1 先报告 Hold

```tcl
# 报 hold 时序（快角），作为 hold 优化的基线
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postcts_hold_before
```

#### 5.2 执行 Hold Fix

```tcl
# 只做 hold 优化，不碰 setup，避免互相破坏
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -hold \
    -outDir reports/postcts_hold_opt
```

#### 5.3 输出未修复违例原因

```tcl
# 只做 hold 优化，不碰 setup，避免互相破坏
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　给主命令传入 -holdVioData 这一配置项。
optDesign -postCTS -hold \
    -holdVioData reports/hold_vio_data.rpt
```

注意：`-holdVioData` 是用于生成剩余 Hold 违例诊断数据的选项；是否可与项目当前命令组合使用，请在 Innovus 20.10 本机 `man optDesign` 核对。

#### 5.4 Hold Fix 的工程建议

- Hold Uncertainty 必须真实；过大的 Hold Uncertainty 可能造成插入大量 Buffer。
- 确认 Delay Cell / Buffer 在 CTS / Hold Fix 可用单元列表中。
- 不要只提供非常弱的 Buffer；过弱单元对布线绕行和 SI 更敏感。
- 大量 Hold 违例通常建议在 Post-CTS 阶段先处理一部分，因为此时比 Route 后更容易修复。
- 少量 Hold 违例是否留到 Post-Route，由项目验收标准决定。
- Hold Fix 后必须重新跑 Setup，因为新增延迟可能恶化 Setup。

**不要盲目清零** 项目可能允许把少量 Hold 违例留到 Post-Route；不能为了让报告显示 0 而不计代价地插入大量 Delay Buffer。

### 六、Useful Skew 实战 · 中间的 B 迟到，向哪一段借时间？

**先看例子**　A、B、C 串联，B 建立余量 −20 ps、保持 ＋35 ps，C 建立 ＋12 ps。只推迟 B 的捕获沿 20 ps，B 变成 0 和 ＋15 ps，C 建立却成了 −8 ps。只看 B 会选错方案。

看四个寄存器连成的三段路径。A 从 FF1 到 FF2，B 从 FF2 到 FF3，C 从 FF3 到 FF4。路径 B 的起跑信号来自时钟②，终点采样信号来自时钟③。**让 FF2 早点发，或者让 FF3 晚点收，都能给 B 多一点时间。区别是前者动了 A 的终点，后者动了 C 的起点。**

#### 6.1 先算两侧还能借多少

延续[第 23 课单个时钟脚的练习](/lesson/03-52-innovus-lesson21/#concept)，这次同时考虑两个时钟脚。以下均为单周期同沿示例，单位 ps，假设各分析视图里相对变化一致，其他时钟与数据延时保持不变。**图里的正负号是到达时间变化，表里的正负号是 Slack。** 箭头方向沿数据传播，下面的 CLK 线仅表示供钟关系。

:::conflictlab skew
B 的 Setup 差 40 ps，Hold 余 55 ps。只提前②会压缩 A 的 Setup，只推迟③会压缩 C 的 Setup。提前 20 ps 并推迟 25 ps 时，六项最小裕量为 5 ps。
:::

**先不看答案，试四次。** 每次回到原始状态看变化。原始 Setup 为 A +25、B −40、C +30，原始 Hold 为 A +12、B +55、C +18。

| 独立试验 | B 的 Setup / Hold | 邻级代价 |
|---|---|---|
| ② 提前 40 | 0 / +15 | FF2 更早采 A，A 的 Setup 从 +25 变成 −15 |
| ③ 推迟 40 | 0 / +15 | FF3 更晚发 C，C 的 Setup 从 +30 变成 −10 |
| ② 提前 20，③ 推迟 25 | +5 / +10 | A、C 的 Setup 各剩 +5，三条路径的六项暂时都非负 |
| ② 提前 30，③ 推迟 30 | +20 / −5 | A 的 Setup 也变成 −5。B 的 Setup 虽好看，方案不能接受 |

**用一行不等式提前判断有没有解。** 记 x 为②提前量、y 为③推迟量，两者都取非负数。对同沿路径，捕获减发射的差值增加多少，Setup 就多多少，Hold 就少多少。这里仅改变相对时钟到达时间。

- B 要补 40 ps，所以 x + y 至少 40。B 的 Hold 只余 55 ps，所以 x + y 不得超过 55。
- A 的 Setup 留给 x 的上限是 25 ps，C 的 Setup 留给 y 的上限是 30 ps。
- 合起来就是 **40 ≤ x + y ≤ 55，x ≤ 25，y ≤ 30**。若每项还要至少留 5 ps，x 不能超过 20，y 不能超过 25，B 又要求总和至少 45。因此本例只有 x = 20、y = 25 满足这项额外要求。

#### 6.2 为什么同一路径互卡时，不能照搬这个办法？

换回[第 17 课原图](/lesson/03-46-innovus-lesson15/#concept)，假设两角的相对偏斜都增加 Δ，其他项不变。Setup 变成 −4 + Δ，Hold 变成 −13 − Δ。要两项都非负，Δ 得同时满足 **至少 +4 ps、至多 −13 ps**。这两个条件没有交集。

所以，单纯移动两端的相对时间解决不了这个例子。动手前先看数据是否真的同路、两角变化是否异常、公共时钟段是否有可修正的悲观量。实际优化还可能改变时钟斜率、库检查、数据延时和 CPPR，必须读取新报告，不能把“Setup 改善多少，Hold 必然恶化多少”当作所有 ECO 的规律。

#### 6.3 工具里怎样落实

| 目标 | 可以评估的物理动作 | 容易漏掉的检查 |
|---|---|---|
| 让时钟②早到 | 查该支是否绕行、扇出过重，评估重分支、换驱动或缩短走线 | FF2 同时是 A 的捕获端，查看其全部扇入 Setup 和全部扇出 Hold |
| 让时钟③晚到 | 在允许修改的局部分支评估时钟缓冲或重新分配到达目标 | FF3 同时是 C 的发射端，检查全部扇出 Setup 和全部扇入 Hold |
| 两端分担 | 让 CCOpt 在受约束的候选范围内做联合优化，分别测量优化后的实际到达时间 | 若两支共用一个上游缓冲，动它可能让两端一起变，B 得不到预期的相对差 |

“做短、做长”说的是时钟实际到达时间。物理线短了，若负载增大或转换变慢，时钟也可能没有提前。不要把图上的 20 ps 直接填进某个 insertion_delay 参数。先查目标类型、单位和符号，再核对 full_clock 的实际回显。参考 [Cadence 对 Useful Skew 的说明](https://support1.cadence.com/public/docs/content/20460803.html)。

**读懂现有项目里的增量选项。** 以下沿用课程的 Innovus Legacy 写法。先从同一基线另存实验数据库，确保本版命令帮助与项目流程支持。默认只查看设置。开启优化只表示允许工具搜索候选，不保证工具照着上面的两个数字调树。

```tcl
getUsefulSkewMode ;# 在支持该命令的版本中记录当前借用范围。
# setOptMode -usefulSkew true -usefulSkewCCOpt true ;# 核实本版选项后，在独立试验中启用有用偏斜。
# setUsefulSkewMode -maxAllowedDelay 0.5ns ;# 原流程的语法示例，限制借用范围，绝非本题建议值。
# optDesign -postCTS -incr -outDir reports/postcts_incr_useful_skew ;# 仅在试验副本执行，保留独立输出。
```

若项目已采用完整 CCOpt，先从日志查已有策略。若只完成了建树，再判断是否需要单独的 Post-CTS 优化。验收时以各模式和角的传播时钟、真实数据路径和完整检查结果为准。

#### 6.4 SRAM 的 CK 提前，能同时救读 Setup 和写 Hold 吗？

**可以有这个效果。关键是 SRAM 在两条路径里扮演了不同角色。** 写侧寄存器把数据送进宏时，SRAM 是接收者。宏把读数据送出来时，SRAM 又是发射者。假设两个方向共用同一只 CK 脚，两端触发器的时钟不动，宏内外数据延时、库要求和不确定度暂时不变。

沿用[第 17 课](/lesson/03-46-innovus-lesson15/#concept)的两个缺口。写 Hold 差 20 ps，读 Setup 差 40 ps。再假设写 Setup 剩 70 ps，读 Hold 剩 55 ps。先把滑块调到“提前 20”，再试“提前 45”和“提前 80”。提前量 d 为正时，图里 CK 的到达时间变化显示为 −d。

:::memorylab clock
将同一只 SRAM CK 提前 45 ps，写侧 Setup/Hold 变成 +25/+25 ps，读侧变成 +5/+10 ps。继续提前到 80 ps 会产生新的写 Setup、读 Hold 违例。
:::

| 检查 | 为什么变 | 提前 d 后的裕量 |
|---|---|---|
| reg2mem Setup | SRAM 提前采样，写数据的截止时间更早 | 70 − d |
| reg2mem Hold | SRAM 需要旧值保持到的时刻也提前了 | −20 + d |
| mem2reg Setup | 宏更早发出读数据，到接收 FF 的时间更充裕 | −40 + d |
| mem2reg Hold | 新读数据可能太早到达接收 FF | 55 − d |

**先算能不能借，再决定动不动树。** 要补齐两个缺口，至少提前 max(20, 40) = 40 ps。为了不制造新违例，至多提前 min(70, 55) = 55 ps。本例可行范围是 **40～55 ps**。若每项至少保留 5 ps，范围缩到 **45～50 ps**。如果同一宏还有一条读 Hold 只剩 25 ps，就不可能只靠整体提前来补 40 ps 的读 Setup。

**面试里问“reg2mem Hold 怎么修”，可以这样答。**

“我先看是单个写数据位太快，还是整颗 SRAM 的地址、控制和数据都卡在这个时钟脚上。个别短路径我先评估给独有支路加延时，再查写 Setup。多位同时紧，而且读 Setup 也差，我会算一下把 SRAM 的 CK 提前能借多少。提前有利于写 Hold 和读 Setup，代价是写 Setup 和读 Hold。若留不出安全范围，我就分开优化数据路径，不会硬调时钟树。”

**什么时候这个模型不能直接套？** 独立读写时钟的双口 RAM，改写时钟未必影响读时钟。多周期、异相、跨时钟和带输出流水级的宏，要先确认真正的发射、捕获沿和库弧。时钟调节还可能影响同一分支上的其他 SRAM、门控、扫描或 MBIST。调整前按[第 21 课](/lesson/03-50-innovus-lesson19/#practice)核对符号，调整后按[第 28 课](/lesson/03-57-innovus-lesson26/#practice)检查传播时钟。

### 七、DRV Optimization：修复 Transition / Cap / Fanout

:::fig stage3-l31-6.png | 图 6：Timing、DRV 和 Area Reclaim 是不同优化旋钮，目标之间可能互相影响。
:::

Post-CTS Optimization 的目标还包括修复剩余 Design Rule Violations（DRV）。

| 优化类型 | 主要目标 | 常见动作 |
|---|---|---|
| Timing | 改善 Setup / 关键路径 | Cell Sizing、Buffering、Useful Skew |
| DRV | 满足 Transition / Cap / Fanout | Driver Strength、Buffer、Load / Fanout 处理 |
| Area Reclaim | 时序允许时回收面积 | Downsize、移除冗余单元、增量重优化 |

#### 7.1 只修 DRV

```tcl
# 修 DRV（transition / cap / fanout）
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postcts_drv_opt
```

#### 7.2 Fanout 修复需要单独注意

```tcl
# 如果项目需要修复 Fanout Load，
# 按 Flow 在相关 optDesign 阶段前启用
# 调整当前阶段优化器设置。
setOptMode -fixFanoutLoad true
```

Cadence 指南说明，默认 `optDesign` 不会修复 Fanout Violations；如需修复，需要在优化流程前启用 `setOptMode -fixFanoutLoad true`。

#### 7.3 DRV 修复后检查

- Max Transition 是否满足库 / SDC 约束。
- Max Capacitance 是否满足限制。
- Fanout 是否满足项目约束。
- Buffer 插入是否造成新的拥塞或面积超预算。
- Clock Tree / Skew Group 是否因物理改变而发生变化。

### 八、Incremental Optimization 与 Area Reclaim

有时初始 Post-CTS 优化已经解决大部分关键问题，但仍有一些路径需要小范围调整。此时可以考虑 Incremental Optimization。

#### 8.1 增量优化

```tcl
# 在项目允许、且已保存 Checkpoint 的情况下
# 第 1 行　执行时钟树后优化，具体范围取决于当前模式。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -incr \
    -outDir reports/postcts_incremental
```

#### 8.2 时序允许时回收面积

```tcl
# 让优化器顺手回收多余面积（可用更小的单元替代）
# 调整当前阶段优化器设置。
setOptMode -reclaimArea true
# 第 1 行　执行时钟树后优化，具体范围取决于当前模式。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -incr \
    -outDir reports/postcts_area_reclaim
```

Cadence Innovus 19.11 用户指南给出的增量面积回收示例是先设置 `setOptMode -reclaimArea true`，再执行 `optDesign -postCTS -incr`。

#### 8.3 什么时候不应该做 Area Reclaim？

- Setup WNS 已接近项目下限，没有足够裕量。
- Hold 仍有大量未修复违例。
- 当前路径对 Cell Sizing 非常敏感。
- 剩余 DRV 尚未解决。
- 项目 PPA 预算允许保留当前面积，且不值得承担时序回退风险。

**顺序建议** 先修复关键 Timing / Hold / DRV，再评估是否回收面积。Area Reclaim 不是越多越好；任何回收操作都要重新检查 Setup / Hold。

### 九、OptCTS 实际操作闭环：每次只做一个主要改变

**四寄存器对照实验。** 先按[第 23 课的报告步骤](/lesson/03-52-innovus-lesson21/#practice)分别查 A、B、C 的全时钟路径。对每条路径记录起点和终点、分析视图、时钟到达时间、数据延时、CPPR 与两类 Slack。再从同一保存点分别试提前发射、推迟捕获或联合优化。每一版用原始条件重报，核对工具实际改了哪些时钟支路。

- 恢复第 32 课验收通过的 Post-CTS 数据库副本。
- 记录 Run ID、Top、SDC、MMMC、Liberty、RC Corner 和 Innovus 20.10 补丁版本。
- 运行 timeDesign -postCTS，保存 Setup / DRV 基线。
- 运行 timeDesign -postCTS -hold，保存 Hold 基线。
- 查看 Clock Tree / Skew Group 报告，确认真实 Clock Path 和 Skew。
- 选择一个明确问题：Setup、Hold、DRV 或 Area。
- 在独立 Checkpoint 中执行对应优化命令。
- 重新生成 Setup / Hold / DRV / Clock Tree 报告。
- 对比 WNS / TNS、Hold Violation、DRV、Area、Power 和 Congestion。
- 若结果更差，恢复原始 Checkpoint 并记录原因。

**工程习惯** 不要一次同时改变 Useful Skew、Hold Target、Buffer Cell List 和 Route Type。一次只改变一个主要变量，才能判断 QoR 改善或退化的真正原因。

### 十、优化前后 QoR 对比：改善不代表所有指标都变好

**跟做提示**　在报告上标出 B 的发射端与捕获端。调早发射先查 A 的建立，调晚捕获先查 C 的建立，两种方案都要查 B 的保持。小步试改后复查全部受影响的模式和分支。

:::fig stage3-l31-7.png | 图 8：教学示例显示 Timing / DRV 改善，但 Area / Power 可能略增。
:::

| 指标 | 优化前 | 优化后 | 判断 |
|---|---|---|---|
| Setup WNS | +0.01 ns | +0.06 ns | 改善 |
| Hold WNS | -0.03 ns | +0.01 ns | 改善 |
| Worst Skew | 95 ps | 80 ps | 改善 |
| DRV Violations | 3 | 0 | 改善 |
| Cell Area | 1.00 x | 1.04 x | 增加 |
| Power | 1.00 x | 1.02 x | 增加 |

这组数据是虚构教学示例。它说明优化后 Setup、Hold、Skew 和 DRV 都改善了，但面积和功耗略有增加。是否接受，要看项目 PPA 预算。

#### 10.1 OptCTS 验收清单

- Setup WNS / TNS 满足项目阶段要求。
- Hold WNS / TNS 满足项目阶段要求，剩余问题有计划或 Waiver。
- Clock Transition / Cap / Fanout 满足项目 DRV 目标。
- Skew / Insertion Delay 没有出现不可接受的退化。
- Cell Area / Clock Area / Power 符合预算。
- Placement 合法，局部拥塞没有恶化到不可接受。
- 所有活动 MMMC View 都有对应报告。
- 优化前后数据库、脚本、Log 和报告可以追溯。

### 十一、真实 Innovus 20.10 GUI：菜单定位与实际操作

:::fig stage3-l31-8.png | 图 9：使用 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

#### 11.1 GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复第 32 课 CTS 验收通过的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 选择目标 Clock Tree / Skew Group，查看 Insertion Delay Scale。
- 选择最大 / 最小 Insertion Delay Sink，执行 Path Highlight。
- 点击 Timing 菜单，查找 Timing Report / Global Timing Debug 相关入口。
- 在 Tcl Console 中运行 timeDesign -postCTS，生成 Setup / DRV 报告。
- 运行 timeDesign -postCTS -hold，生成 Hold 报告。
- 根据问题类型执行 optDesign -postCTS、-hold、-drv 或 -incr 中的对应命令。
- 修复后重新生成报告，保存新的数据库 Checkpoint。

这张空会话截图只用来找菜单入口。在时序窗口定位目标路径，连同前后两段一起比较优化结果。

### 十二、完整 Tcl：OptCTS / Post-CTS Optimization 教学模板

模板默认先生成基线报告。Setup、Hold、DRV、Useful Skew 和 Area Reclaim 的命令全部分开，实际执行时只选择项目需要的步骤。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# OptCTS / Post-CTS Optimization Teaching Template
# Verify every option with local man and project flow.
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "optcts_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save baseline
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_before_opt.enc"
# 2. Baseline timing / DRV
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
# 3. Choose ONE required optimization type.
# Setup optimization:
# Use only for CCOpt-CTS or project-approved flow.
# optDesign -postCTS \
#     -outDir "$rpt_dir/setup_opt"
# Hold optimization:
# optDesign -postCTS -hold \
#     -outDir "$rpt_dir/hold_opt"
# DRV-only optimization:
# optDesign -postCTS -drv \
#     -outDir "$rpt_dir/drv_opt"
# Incremental Useful Skew optimization:
# setOptMode -usefulSkew true -usefulSkewCCOpt true
# optDesign -postCTS -incr \
#     -outDir "$rpt_dir/incr_useful_skew"
# Area reclaim - only when timing margin permits:
# setOptMode -reclaimArea true
# optDesign -postCTS -incr \
#     -outDir "$rpt_dir/area_reclaim"
# 4. Re-run timing after any physical optimization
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
# 5. Save reviewed result
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_after_opt.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "OPTCTS REVIEW FINISHED: $run_id"
```

**命令选择说明** 若第 32 课使用完整 ccopt_design，额外 Setup Optimization 通常不需要；若使用 ccopt_design -cts，则按项目 Flow 评估 optDesign -postCTS。Hold / DRV 是否修复，以报告和项目标准为准。不要把模板中的所有优化命令全部取消注释后一次执行。

**实机对照 ·** 先选功能模式下改善的路径，再找扫描模式下退化的路径。记录两者是否经过同一段数据网络。

:::fig stage3-project-timing-debug-window.png | 《04 innovus项目》原始 Innovus Timing Debug 界面。①从顶部菜单打开调试工具。②核对调试窗口顶部的范围。③从路径列表选一条明确的路径。④到版图复核其物理走向。
28,24
71,47
65,82
21,37
:::

:::lab 独立验收一项数据路径优化
可先用实训包的 CTS 基线、候选与修正版报告演练。保持同一 Mode、Corner 和单位，逐个比较 WNS、TNS 与违例数量；解释为什么功能模式的改善无法抵消扫描 Hold 的新违例。

1. 恢复 Post-CTS 数据库，记录 Top、Run ID、Innovus 20.10 版本。
2. 保存 postCTS_before_opt.enc。
3. 运行 timeDesign -postCTS，记录 Setup WNS / TNS。
4. 运行 timeDesign -postCTS -hold，记录 Hold WNS / TNS。
5. 运行 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
6. 确认本项目使用的是完整 ccopt_design 还是 ccopt_design -cts。
7. 选择一条 Setup 负裕量路径，记录 Startpoint / Endpoint / Slack。
8. 选择一条 Hold 负裕量路径，记录 Startpoint / Endpoint / Slack。
9. 选择一个 Clock DRV，判断是 Transition、Capacitance 还是 Fanout。
10. 在独立分支中只执行一种优化：Setup、Hold 或 DRV。
11. 如果项目允许，单独评估 Incremental Useful Skew。
12. 如果 Setup / Hold 裕量充足，单独评估 Area Reclaim。
13. 每次优化后重新生成 Setup / Hold / DRV / Clock Tree 报告。
14. 比较优化前后 WNS / TNS、Hold Violation、Skew、Area、Power。
15. 若结果退化，恢复原始 Checkpoint 并记录原因。
16. 保存优化数据库、脚本、Log 和报告。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 优化前不建基线，改完不知道有没有变好
**现象**：跑了一轮优化，WNS 是 -60ps，觉得还行，交付。

**事实**：-60ps 可能比优化前更差（之前是 -30ps）。没有基线，你根本不知道这轮优化是正收益还是负收益。

**基线要记什么**：

| 项 | 为什么 |
|---|---|
| WNS / TNS | 判断时序有没有改善 |
| 违例路径数 | 判断工作量增减 |
| DRV 各类数量 | 防止修时序把 DRV 弄坏 |
| buffer 数量 / 面积 | 判断付出了多少代价 |
| 每个 view 分别记 | 防止「一个 view 变好、另一个变坏」被平均掉 |

**做法**：优化前跑一遍完整报告，存成文件，优化后逐项对比。
:::

:::pitfall 只修 setup，不管 hold 变差
**现象**：setup 优化完，WNS 从 -80ps 到 -10ps，很满意。交付后发现 hold 大面积违例。

**事实**：setup 优化的手段（换大驱动、降阈值电压、加有用偏斜）大多会让数据**到得更早**，而 hold 最怕数据太早。

**后果**：setup 修好了，hold 崩了。再修 hold 又会消耗 setup 余量，来回拉锯。

**正确顺序**：
1. 先修 DRV；
2. 再修 hold（加延迟）；
3. **最后修 setup**（因为 setup 有更多手段，且放最后不容易被破坏）。

**关键**：**每修完一样，其余两项都要复报**，不能只盯着当前这一项。
:::

:::pitfall 用 useful skew 修 setup 但不看边界
**现象**：发现 useful skew 能救关键路径的 setup，就大范围使用。

**事实**：useful skew 是把某个 sink 的时钟挪动。时钟共享，挪一个会影响同分支的其他 sink。

**后果**：
- 救了这条路径，把同组另一条路径弄违例；
- 累积多次后时钟树严重不均衡；
- 被提前时钟的那个 sink，hold 变差。

**正确用法**：
- 只在真正关键的少数路径用；
- 用 `useful_skew_bound` 限制挪动幅度；
- 用完必须复验整组的 setup **和** hold。
:::

:::pitfall 每次都跑全量优化，不做增量
**现象**：layout 已经收敛得差不多了，只发现几条路径要调，还是跑一遍完整的 OptCTS。

**事实**：全量优化会把**整片重新优化**，可能把之前辛苦调好的地方也改掉，引入新问题。

**后果**：修了三条路径，弄坏三十条；而且全量跑得慢，迭代效率低。

**做法**：已经基本收敛时用 incremental 模式，只动受影响的局部。全量优化只在时序大面积不达标时用。
:::


:::quiz
若改成提前 B 的发射时钟 20 ps，A 的建立余量至少要有多少？|在只移动这一个边沿的简化条件下，至少 20 ps 才不变负。实际还要预留变化空间，并复查 B 的保持和其余扇出。
提前共用的 SRAM CK，哪两项有利、哪两项更紧？|在其他量不变时，写 Hold、读 Setup 改善，写 Setup、读 Hold 变紧。
为什么调树前要找同一 SRAM 最紧的读 Hold？|若它只余 25 ps，而读 Setup 需要提前 40 ps，单靠同时提前这只 CK 无法满足两者。
修 B 的 Setup，提前②与推迟③各自最容易挤压谁？|两者都压缩 B 的 Hold。提前②还会压缩 A 的 Setup，推迟③还会压缩 C 的 Setup。
如果六项都要至少剩 5 ps，本例应怎样分担？|②提前 20 ps，③推迟 25 ps。B 的 Setup 为 +5、Hold 为 +10，A 和 C 的 Setup 各 +5 ps。
原图 −4 和 −13 ps 为什么不能只靠相同的 Δ 修掉？|Setup 要求 Δ 至少为 +4 ps，Hold 要求 Δ 至多为 −13 ps。在两角等量偏移、其余项固定的模型下无解。
:::

:::check
- 能说清 CTS 与 OptCTS 的分工
- 知道优化前必须建基线，并能列出要记的五类数据
- 能把基线按 view 分别记，防止平均掩盖
- 能说出 setup 与 hold 为什么互相对立
- 掌握正确顺序 DRV → hold → setup，且每步后复报其余项
- 知道 useful skew 的边界，会用 bound 限制并复验
- 能判断该用增量还是全量优化
:::
