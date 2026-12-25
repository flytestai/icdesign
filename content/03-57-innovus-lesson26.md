---
id: 03-57-innovus-lesson26
no: 60
stage: 3
title: 第 28 课时｜Clock Tree 报告分析与 QoR 评估
en: Lesson 26: Clock Tree Report Analysis and QoR
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 核对偏斜组、公共点、CPPR 和建树前后的时钟预算。把脚后模型、实际到达与两端相对变化分开记录，复核读写时序。
---

## 第 28 课时｜Clock Tree 报告分析与 QoR 评估 {#l28}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：CTS 报告定位。
- 交付：一个异常 Sink 的树结构、Skew Group 与 Latency 对照。
- [读 Skew Group Report 并追到 HCLK 最慢的 CK](/lesson/03-57-innovus-lesson26/#topic-5)
- [展开五类时钟树违例和直方图](/lesson/03-57-innovus-lesson26/#topic-6) · [三维延迟图](/lesson/03-57-innovus-lesson26/#topic-8)
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 90–104 行**　对应 Tree/Skew Group 和 full_clock 报告。打开 Timing Debug 真实截图，把某条路径的 View、Root、端点、延迟和坐标逐项记录，区分单元延迟与绕线。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 同组最早和最晚相差 150 ps，关键路径就损失了 150 ps 吗？
全局偏斜描述同一平衡组中最早与最晚的间隔。分析一条数据路径，要选真正发数据和收数据的那一对时钟脚，并保留相减后的正负号。
:::

:::goal 从一组到达时间分别算出全局范围和指定路径的局部偏斜。
:::

### 一、先认识四个核心指标

> **一句话说清这一课**：时钟树建完了，**怎么判断它建得好不好？** 这一课教你读 CTS 的报告：Source Latency / Network Latency / Insertion Delay / Skew 这四个指标，再顺着报告追到具体是哪只脚偏了、哪个 Skew Group 不达标，最后看 Buffer 数量、面积和功耗。

打个比方：这就像给管网做一次「体检报告」——**从水厂到小区门口花了多久（Source Latency）**、**小区门口到各家花了多久（Network Latency）**、**最远户和最近户差多少（Skew）**、**管子用了多少材料（Tree Area）**。


:::fig stage3-l26-1.png | 图 1：Source Latency + Network / Insertion Delay 构成 Sink 的时钟到达时间示意。
:::

| 指标 | 通俗理解 | 实际含义 |
|---|---|---|
| Latency | 时钟走到寄存器花了多久 | 时钟到达延迟 |
| Insertion Delay | 从时钟树起点到 Sink 花了多久 | 时钟树网络插入延迟 |
| Skew | 两个寄存器收到时钟的时间差 | 时钟到达时间差 |
| Tree Level | 时钟经过多少层级 | 时钟树的结构深度 |

这四个指标不能混为一谈。例如，一棵树的 Sink Arrival 都是 1.2 ns 左右，Latency 看起来比较大，但如果不同 Sink 之间只差 20 ps，那么 Skew 仍然很小。

**记忆口诀** Latency 看绝对到达时间；Skew 看不同 Sink 之间的相对差值；Insertion Delay 看时钟树网络本身的延迟。

:::term Insertion Delay Histogram | 插入延迟直方图
把所有 sink 的到达时间分布画成柱状图。**看的是分布形状**：集中在一个窄区间说明树很均衡；分散成几个峰说明有分支明显偏离。
:::

### 二、Source Latency、Network Latency 与 Clock Arrival

:::fig stage3-l26-2.png | 图 2：Source Latency Update 前后，平均 Clock Arrival 保持一致的教学示意。
:::

在理想时钟分析中，时钟延迟可以由 SDC 中的 Source Latency 和 Network Latency 描述。

以源参考沿为零，Clock Arrival ＝ Source Latency ＋ Network Latency。若源延迟为 0.40 ns，网络延迟为 0.85 ns，到达时刻为 1.25 ns。参考沿若在 10 ns，就读作 11.25 ns。

:::term Source Latency | 源延迟
从实际时钟源到 SDC 时钟定义点的延迟。可先在[第 19 课的片上、片外对照图](/lesson/03-48-innovus-lesson17/#concept)找到这个分界点，再核对报告从哪里起算。
:::

:::term Network Latency | 网络延迟
从时钟定义点到接收脚的延迟。Pre-CTS 理想模式下可由约束给出。Post-CTS 传播模式下按实际时钟支路的单元与互连计算。
:::

#### Insertion Delay 与 Network Latency 的关系

在常见 CTS 报告语境中，Insertion Delay 主要描述时钟树根部到 Sink 的网络延迟。它通常对应 Network Latency 的物理实现部分，但报告边界、Clock Root 定义和 Source Latency 设置必须一起看。

**不要重复相加** 如果 Post-CTS Timing 已经使用 Propagated Clock，不能再把报告里的 Clock Arrival 与 Insertion Delay 随意相加，否则可能重复计算时钟网络延迟。

### 三、Source Latency Update：为什么 CTS 后会自动调整 Source Latency？

Cadence 的 Source Latency Update 用于确保 CTS 后时钟切换到 Propagated Mode 时，I/O Timing 和跨时钟 Timing 与理想时钟模式保持一致。

- CTS 前：使用理想时钟模型，Source Latency / Network Latency 可能来自 SDC。
- CTS 后：时钟树已经真实建立，时钟网络延迟由实际 Clock Path 传播计算。
- 为了保持时序模型连续，CCOpt 会更新 Clock Root Pin 的 Source Latency。
- 目标是让每个 Clock 的平均 Clock Arrival 在 CTS 前后保持一致。

Cadence 用户指南举例：CTS 前 Source Latency = 1 ns、Network Latency = 3 ns，平均到达时间为 4 ns。若实际 CTS Insertion Delay 变为 3.5 ns，工具可把 Root Pin Source Latency 更新为 0.5 ns，使平均到达时间仍为 4 ns。

**操作注意** CCOpt 会自动执行 Source Latency Update。不要在 ccopt_design 后随意手工重复 set_clock_latency -source 或 update_io_latency。

### 四、Clock Skew：如何计算和理解？

**先看例子**　同一组的 FF1、FF2、FF3、FF4 分别在 240、310、210、360 ps 收到时钟。FF1 发数据给 FF2，你应该拿哪两个数字相减？

#### 4.1 看数据箭头定方向，再沿时钟支路读数

:::fig cts-pair-scope.svg | 同一参考沿下，蓝色时钟支路到 FF1 和 FF2 的 CK。绿色数据路径从 FF1/Q 到 FF2/D。图中时间用于练习。
:::

:::figset 对照上传的原图 · 从 UFF0 到 UFF1
cts-launch-source.png | ① UFF0 的 CK 是发射端。② 数据从 Q 经过组合逻辑到 D。③ UFF1 的 CK 是捕获端。|34,59 57,35 71,60
:::

**算一条路径。** 原图的 UFF0、UFF1 对应这里的 FF1、FF2。先沿 Q → 组合逻辑 → D 确认数据方向，再回到两只 CK。按捕获减发射，本例 Local Skew 为 310 − 240 ＝ **+70 ps**。CK 到 Q 和组合逻辑延迟都属于数据侧。下一拍的周期在建立检查里单算。

**看一个组。** 在同一视图、同一参考沿、同一批有效接收脚里，最晚 FF4 到 360 ps，最早 FF3 到 210 ps。本例的 Global Skew 为 **150 ps**。这两个极值没有出现在上面那条数据路径里。若只调整捕获时钟，其他项不变，捕获晚到会增加这条路径的 Setup 余量，减少 Hold 余量。

:::querylab skewpair
原始到达时间为 240、310、210、360 ps。全局跨度为 360 − 210 ＝ 150 ps。FF1 到 FF2 的有符号局部偏斜为 310 − 240 ＝ ＋70 ps。
:::

1. **观察整组。** 原始分布里 P4 最晚、P3 最早，所以 Global Skew ＝ P4 − P3。换一棵树，先重新找极值。不能凭编号或线画得长就认定 P4 最慢。
2. **观察一条数据路径。** FF1 发射，FF2 捕获，Local Skew ＝ P2 − P1。选“P2 提前”，FF2 从晚到 70 ps 变成早到 10 ps。两次 Global 都是 150 ps，Setup 却损失了 80 ps。若报告汇总最差局部偏斜，先确认它取有时序关系的哪些端点对、是否按绝对值统计。
3. **试一个反例。** 选“P4 提前”，全局跨度更小，P1 和 P2 都没变。试着说出哪条数据路径得益。仅凭这四根时钟线，无法断定还有哪些路径受益。

#### 4.2 工具在平衡什么？

单独建树时常看组内平衡。时钟与数据协同优化还可能利用 Useful Skew，把一部分可用时间留给关键路径。对照[Cadence 的 CCOpt 建树说明](https://support1.cadence.com/public/docs/content/20485809.html)，验收时要同时拿到树报告和实际路径的时序报告。

先锁定有效 Sink 集合、模式、角、边沿和单位，核对 Early / Late 及 CPPR。简化的组内极差只能描述这组数字的分散程度。不能把不同角的极值相减，也不能直接把它当作带 OCV 的路径偏斜。

#### 4.2.1 为什么 CTS 盯 Global，分析盯 Local？

同一批到达时间，建树的工具和算余量的工具拿它干的事不一样。

|  | CTS 阶段，工具在建树 | 时序分析阶段，工具在算余量 |
|---|---|---|
| 主要看 | **Global Skew** | **Local Skew** |
| 范围 | 同一时钟域 / 同一平衡组内任意两个接收脚 | 只取真正有数据通路的那一对 |
| 为什么 | 数据路径还没定稿，只有时钟到达时间可信 | 只有真传数据的那一对才吃时间余量 |
| 目标 | 把整组压平，GS 尽可能小 | 每条有逻辑关系的路径都够用 |

**为什么 CTS 只能盯 GS？** 两个原因，一软一硬。

软的原因是**信息不够**：建树时布局刚定、还没最终布线，数据路径用的还是估算互连。拿一份随时会变的时序去指挥时钟平衡，不如先把时钟自己压平来得可靠。

硬的原因是**上界关系**：对同一组到达值，任意一对接收脚的时间差绝对值不会大于这组数据的极差——也就是 **LS 一定小于等于 GS**。既然压小 GS 会连带把所有 LS 一起压小，那就没必要在建树阶段去分辨哪一对有关联：只要 GS 达标，就没有任何一条 LS 会掉队。这是一个**不需要知道答案也不会错**的策略。

**代价是可能替不相干的路径花钱。** 回到本节前面那四根支路（4.1 的 P1–P4），P3 那只寄存器如果谁都不连——不接别人的 Q，也不驱动别人的 D——它的延迟照样进了 GS 的极差。为了把 GS 从 150 ps 压到 30 ps，工具很可能连 P3 那条支路也补了缓冲。那部分面积和功耗，对时序一点贡献都没有。

**所以实操判据是：GS 超标，先看 LS。**

| 看到什么 | 说明 | 怎么办 |
|---|---|---|
| GS 超标，但有逻辑关系的 LS 全部合格 | 多出来的差落在没有数据关系的接收脚上 | 可以接受，不必硬压。记录理由，别为了报表好看烧面积 |
| GS 超标，且有逻辑关系的某条 LS 也超标 | 这才是真问题 | 回 4.3 找公共点，用 2.3 的 CTD 定位那一支 |
| GS 合格 | 由 LS ≤ GS，所有 LS 必然合格 | 不必再逐条查，直接看 DRV 和时序 |

**记住这一句**：GS 是「把全班分数拉平」，LS 是「同桌之间别差太多」——拉平均分是为了保证不漏掉任何一个人，但你真正在意的，从来只有同桌之间那点差距。

#### 4.2.2 怎么确认这两只寄存器真的有数据关系？

4.2.1 的判据要求「查有数据关系的 LS」，但**哪一对算有关系，不能看图上的线**。示意图会省略不相关的连线，也会画出实际不存在的通路。判断依据只有一个：**网表里有没有从发射端 Q 走到捕获端 D 的逻辑锥**。

| 看起来像有关系 | 实际可能是 |
|---|---|
| 图上画了红线 | 示意图省略了分支，或画的是概念连线 |
| 两只寄存器挨得近 | 物理相邻和逻辑相连是两件事，同区域的寄存器常各走各的路 |
| 在同一个 module 里 | 同模块内也可能分属完全独立的数据流 |
| 同一个时钟域 | 同域只说明时钟同源，不说明数据相通 |

**最省事的办法：让工具告诉你。** 工具只会为**有检查关系**的路径报时序，所以从捕获端反查，报出来的发射端就是真实的发射端。

```tcl
# 从捕获端的 D 反查：工具认为谁在驱动它
set dst [get_pins {FF2/D}] ;# 换成要核实的那只捕获寄存器
report_timing -to $dst -path_type full_clock -max_paths 1 ;# 报告里会写出 Launch 所在的寄存器
```

**再从两端各确认一次。** 报告受约束和视图影响，必要时用逻辑锥命令交叉验证。

```tcl
# 往上游查起点，确认这只 D 的逻辑锥起点是谁
set starts [all_fanin -to $dst -startpoints_only -levels 20 -view $view_name] ;# 只取起点
puts [get_object_name $starts] ;# 与预期的那只发射寄存器比对
# 往下游查终点，确认这只 Q 的数据确实送到了谁
set src [get_pins {FF1/Q}] ;# 换成候选的发射端
set ends [all_fanout -from $src -endpoints_only -levels 20 -view $view_name] ;# 只取终点
puts [get_object_name $ends] ;# 终点名单里应当出现那只 D
```

**返回空不等于没连。** `-levels` 截断、层级没有展开、被 case 分析或 false path 切断、跨时钟域被约束隔开，都可能让结果为空。查到空先换视图或加深层级复核，再下结论。反过来，`get_object_name` 打印出很长的名单也不能直接当结论——同一条逻辑锥可能被多处共享，要回到 `report_timing` 确认这条路径**真的被检查**。

**一对一对确认，别整组一把抓。** GS 报告一次给出整组极差，但 LS 必须落到具体的一对上。数量多时先挑时序最差的那几个端点入手：先 `report_timing -to $dst` 拿到发射端，再固定这一对复算。这比对着树状图挨个猜快得多。

#### 4.3 找到最后公共点后，能判断该调哪段树吗？

沿用[第 22 课的 FF1 和 FF2](/lesson/03-51-innovus-lesson20/#practice)。它们到 U1/Z 为止走的是同一段时钟网络，之后分别走 UL 和 UC。现在想让 FF2 的时钟相比 FF1 晚到一些，给 FF1 → FF2 的 Setup 多留点时间。该看哪一段？

先做一个只改时钟到达时间的试算。假设同源、同沿，Skew 取捕获减发射，两端以同一参考沿计时，单位 ps。每行都从原版单独出发。

| 单次试验 | FF1/CK | FF2/CK | Skew | 和原版比 |
|---|---|---|---|---|
| 原版 | 240 | 310 | +70 | 记录两端基线 |
| 公共段多 20，两侧等量变化 | 260 | 330 | +70 | 两端一起晚到，相对时间没变 |
| 只给 UC 分支加 20 | 240 | 330 | +90 | 这一对 Setup 多 20，Hold 少 20 |
| 只给 UL 分支加 20 | 260 | 310 | +50 | 这一对 Setup 少 20，Hold 多 20 |

**这里有三个不同的量。** U1/Z 是位置，70 ps 是两个时钟到达时刻的差，而 CPPR 是消除公共段悲观量的修正。不能从 Skew 直接推算修正量。上表假设数据路径和其他检查条件不变。实机修改公共缓冲器也会改变 Slew 和后级负载响应，两侧未必等量变化。

**决定改树前再看一眼。** 查清 UC 下面还挂着哪些接收脚，以及 FF2 发射出去的下一段路径还有多少余量。如果新版本改变了树的分叉，重新找最后公共点，分视图复查原端点的 Setup、Hold、实际钟延迟、CPPR 和相邻路径。

#### 4.4 建树前后的预算怎么对账？

先说清要保护的是哪一对寄存器、哪个检查、哪种模式。下面单独用一条 **Setup** 路径，时间单位均为 ps。假设零偏斜且未扣不确定度时余量为 380，数据延迟和其他项暂时不变。

| 对照版本 | 时钟支路对 Setup 的贡献 | 还要扣的预算 | 手算余量 |
|---|---|---|---|
| 建树前，理想时钟 | 0 | 预计不利偏斜 180 ＋ 其余 120 | 380 − 300 ＝ 80 |
| 建树后，传播时钟 | 发射 330、捕获 240，差为 −90 | 经项目确认，保留其余 120 | 380 − 90 − 120 ＝ 170 |
| 误把旧预算原样保留 | 已经计入 −90 | 仍含原本用于替代这项偏斜的 180 | 380 − 90 − 300 ＝ −10 |

**为什么后两行差 180 ps？** 两行用同一棵树，差别来自估算项是否仍在扣。这道题明确规定 180 ps 全部用于代替未知偏斜。真实项目不能从一行 uncertainty 反推出组成，更不能看到负余量就自行减约束。若其中还有抖动、模型误差或项目保留量，必须按签核规范逐项核对。Hold 另开一张表检查。

**复核顺序。** 在同一分析视图中固定起终点和参考沿，分别找出两条时钟支路、最后公共点、CPPR 修正、Uncertainty 和最终 Slack。公共段若被同一次分析按不同早晚延迟计算，CPPR 可消除符合条件的重复悲观量。它不等于抖动，也不会替你删除重复设置的 SDC 预算。[公共时钟路径悲观量说明](https://docs.amd.com/r/en-US/ug906-vivado-design-analysis/Clock-Pessimism-Removal)

### 五、从 HCLK/func 的 66.7% 追到具体接收脚

**这组时钟哪里不齐？** 先看组里有谁，再看分布，最后查最早和最晚的引脚。以下使用 Innovus 传统命令界面。报告列可以配置，找不到某一张表时，先检查版本、输出选项和报告头。

```tcl
# 先建本轮独立的报告目录，再输出时钟树和偏斜组报告
file mkdir reports ;# 在本轮独立目录准备输出位置，避免覆盖上一版
report_ccopt_skew_groups -summary -file reports/ccopt_skew_groups_summary.rpt ;# 先查摘要，确定需要追的组
report_ccopt_skew_groups -file reports/ccopt_skew_groups.rpt ;# 保存完整报告，供回查具体路径
```

#### 第一步　Skew Group Structure，核对成员

在本轮报告中搜索 `HCLK/func`。Sources 是计算这个组内延迟的起点。Constrained Sinks 是受这组平衡约束管理的接收点。Ignore Sinks 是在该组被忽略的点，它们仍可能在物理时钟网上，或被别的组使用。

| 组名 | Sources | Constrained Sinks 原字段 | Ignore Sinks |
|---|---|---|---|
| FCLK/func | 1 | `1,1101,0` | 0 |
| HCLK/func | 1 | `1,2380,0` | 0 |
| SWCLKTCK/func | 1 | `1,327,0` | 0 |
| TRACECLKIN/func | 1 | `1,93,0` | 0 |

截图中间一栏有多段数字。请保留分隔符，先在完整日志中查列说明，再与实际接收脚名单核对。不能去掉逗号当成一个大整数，也不能把中间的 2380 直接当成后面百分比的分母。

:::figset 对照原图 1、2 · 看组名和窗口
sg-read-structure.png | ① 找 HCLK/func。② 记录接收点原字段。③ 查 Ignore 列。|13,70 62,70 87,70
sg-read-window.png | ① 找同名组。② 先读覆盖率。③ 再读右侧三项。|35,36 17,47 74,47
:::

#### 第二步　Skew Group Summary，分清目标和结果

| 字段 | 读它时问什么 |
|---|---|
| Skew Target / Target Type | 目标是多少？Ignore 表示该项被忽略，Auto Computed 由工具计算，Explicit 由配置明确指定 |
| Skew | 本行的实际偏斜是多少？按当前列定义与目标比较，目标未达到时留意星号和表注 |
| Min / Avg / Max ID | ID 在这里指 Insertion Delay，分别是最小、平均和最大插入延迟 |
| Std.Dev.ID | 全组插入延迟围绕平均值分得有多散？单位与延迟相同。它是插入延迟的标准差 |
| Skew Window Occupancy | 用目标偏斜做窗口宽度，移动这个窗口，最多能装进多少比例的接收点？ |

**截图高清重排。** 下表按课堂笔记把括号三项读作窗口内最小、平均和最大延迟。截图裁掉了列头与单位，使用时先与本版完整报告对齐。尤其不能把窗口内的最大值当成全组最晚值。

| 组名 | 窗口覆盖率 | 窗口三项原值 |
|---|---:|---|
| FCLK/func | 100% | 0.198 / 0.225 / 0.249 |
| HCLK/func | 66.7% | 0.422 / 0.455 / 0.488 |
| SWCLKTCK/func | 80.1% | 0.204 / 0.229 / 0.262 |
| TRACECLKIN/func | 100% | 0.048 / 0.055 / 0.061 |

HCLK/func 最密集的窗口仍只覆盖约三分之二。剩下的脚可能在左边早到，也可能在右边晚到。要看全组极值和分布才知道往哪边查。用 0.488 减去 0.422 得到 0.066，这是这两项显示值的差。仅凭这两个数推不出全组偏斜、配置的窗口宽度或有多少条数据路径违例。

:::fig sg-window-lab.svg | 用六个接收点练习。两组的平均值和极差相同，分布却不同。练习数据独立构造，不能用来反推截图的实际成员。
:::

**先自己试。** 取 60 ps 的窗口。第一组可从 428 ps 覆盖到 488 ps，包含四个点，4 ÷ 6 ≈ 66.7%。第二组左右各挤着三个点，最多只能覆盖三个。即使平均值和两端极值一样，第二组数据离平均值更远，标准差也更大。只改窗口宽度不会改变任何一条线的物理延迟。

#### 第三步　Min/Max Path Pins，锁定一只 CK

先找这一行的 Timing Corner、组名和最早、最晚路径的起终点，再回到完整报告搜索接收脚。下面以截图的 HCLK/func 为例。把 `dc` 替换为本工程实际 Delay Corner 名，保留大小写和下划线。这个例子中的 `0p765v` 和 `m40` 都是名称的一部分。

```tcl
# 指定要追的平衡组，再看它的成员脚和延迟
set sg HCLK/func ;# 指定要追踪的平衡组
set dc ss_typical_max_0p765v_m40_cworst_m40 ;# 示例延迟角，先与实际输出核对
set clockPath [get_ccopt_skew_group_path -skew_group $sg -delay_corner $dc -check_type setup -delay_type late -longest] ;# 固定条件，取最大延迟路径的有序引脚列表
if {![llength $clockPath]} {error "Empty clock path: $sg $dc"} ;# 没有路径就停止，检查组名和分析条件
set max_pin [lindex $clockPath end] ;# 最后一个元素是这条路径的接收脚
puts "Sink = $max_pin" ;# 与 Min/Max Path Pins 表中的名字交叉核对
report_ccopt_skew_groups -skew_groups [list $sg] -to [list $max_pin] -delay_corners [list $dc] -late -file reports/HCLK_late.rpt ;# 限定组、接收脚、角和分析侧，写出明细
```

取最短支路时，在相同条件下把 `-longest` 换成 `-shortest`。查询一条路径用单数 `-delay_corner`，报告支持多个角，用复数 `-delay_corners`。`-late` 是开关，不能直接把角名写在它后面。若按视图筛选，使用 `-views` 代替 `-delay_corners`，不要同时传。最后对照报告头确认确实读的是 `setup.late` 那一段。

#### 第四步　跟着 0.513 ns 读一条时钟路径

:::fig sg-trace-delay.svg | 原图第 3 张的可读节点。按 Arrival 画出到达时间，省略若干中间行。蓝色标记驱动，绿色标记门控与最终接收脚。
:::

:::figset 对照原图 3 · 在明细里读 Incr 与 Arrival
sg-read-trace.png | ① 看条件和起终点。② 对比本段增量与累计到达。③ 核对最后一行 CK。|34,4 39,29 45,95
:::

这条记录从 HCLK 到 `write_buff_reg_23_/CK`。Incr 是当前一步增加的延迟，Arrival 是走到这里的累计时间，不能把所有 Arrival 再加一次。末段门控输入约 0.423 ns，输出约 0.512 ns，跨门控增加约 89 ps。再走约 1 ps 到最终 CK，累计 **0.513 ns，也就是 513 ps**。它描述时钟走了多久，不代表该路径违反了 513 ps。

截图里的 0.488 与这里的 0.513 可以同时出现。先核实两张图的组、角、单位与统计范围。只有这些都对得上，才能进一步判断该脚是否落在窗口之外。不要把两数相减就当作违例值。

#### 为什么指定一个脚，还能看到好几条记录？

| 维度 | 它区分什么 |
|---|---|
| Setup / Hold | 当前是哪种时序检查 |
| Early / Late | 当前使用哪一侧的延迟模型 |
| Min / Max Clock Path | 在已经选定的条件里，比较到达路径的最小值和最大值 |

`setup.early` 表示建立检查相关的 early 时钟计算。常规同沿 OCV 建立检查通常用晚发射、晚数据、早捕获，保持检查通常相反。不能把整条时钟路径一律当成 early。`setup.late` 也能有 min 和 max 两条记录。PathID 是记录编号，报告条数由活动视图、可用条件、路径和筛选项决定。看到 8 不能推出每个脚固定有八条。

**收尾。** 沿着慢支路认出 `CTS_ccl` 和 `CTS_cdb` 后，去[第 29 课核对驱动器来源](/lesson/03-58-innovus-lesson27/#topic-14)。窗口定义参考 [Innovus Stylus Common UI 22.12 用户指南](https://studylib.net/doc/28620013/ugcom)，此处 Tcl 选项参考 [Innovus 传统界面 19.10 命令手册](https://studylib.net/doc/26271566/innovustcr)。

### 六、report_ccopt_clock_trees，追到具体的违例引脚和线网

[第 22 课的日志练习](/lesson/03-51-innovus-lesson20/#topic-14)中，实布后重新出现两个慢边沿。先在树报告定位具体的脚和网，再到平衡组报告查它们影响了谁。即使 Skew 很好，两端的边沿仍可能都太慢。

#### 先分清五项检查在量什么

| 表中项目 | 按什么对象列出 | 直白地说 | 定位后先查 |
|---|---|---|---|
| Max Capacitance | Pin 引脚 | 这个驱动脚带的总电容太大 | 接收脚电容、线电容、分支数 |
| Max Slew / Transition | Pin 引脚 | 电压从低到高或从高到低花的时间太长 | 哪个脚、上升还是下降、驱动和负载 |
| Max Fanout | Net 线网 | 一个驱动端分出去的负载过多 | 直接负载、约束采用的扇出口径 |
| Max Length | Net 线网 | 这根网上从驱动端到某个接收端的线路过长 | 最远支路有没有绕宏、绕障碍 |
| Max Resistance | Net 线网 | 该网从驱动端到接收端的一条支路电阻过大 | 层、有效线宽、分段电阻及过孔 |

**最容易漏掉的是电阻。** 两条线即使等长，使用的层、宽度和过孔不同，电阻也可能不同。Length 和 Resistance 都针对单根网的源到接收端，别拿整棵树的总线长来比较。若某项没显示，先查约束是否启用、是否有有效数据、是否只导出了摘要。

#### 实操一　摘要、完整表和指定树分开看

下面使用传统 Innovus 19.10 命令拼法。打开本轮专用报告目录，先核实设计里的树名和角名。示例中的 HCLK、rcworst 要按数据库实际值替换。不同实验使用不同目录，保留上一次结果用于比较。

```tcl
man report_ccopt_clock_trees ;# 打开本机命令手册，核实选项与默认值
file mkdir reports ;# 使用当前练习目录保存输出
get_ccopt_clock_trees * ;# 先看已定义的树名
report_ccopt_clock_trees -summary -file reports/clock_tree_summary.rpt ;# 只看摘要，快速核对规模
report_ccopt_clock_trees -file reports/clock_trees.rpt ;# 保留常规报告，查详细表
report_ccopt_clock_trees -clock_trees {HCLK} -late -file reports/HCLK_late.rpt ;# 限定 HCLK，取报告范围中各延迟角的 late 一侧
# report_ccopt_clock_trees -clock_trees {HCLK} -delay_corners {rcworst} -late -file reports/HCLK_rcworst_late.rpt ;# 确认真实 Delay Corner 名后，才取消行首注释
```

**三个易错点。** 摘要拼作 `-summary`。树名列表的完整选项是 `-clock_trees`。`-late` 选择分析侧，不能单独指定某个工艺角。RC Corner 的名字未必就是 Delay Corner 的名字。

#### 实操二　把每类最多展示的数量提高到 100

19.10 命令参考中，这五张违例明细表默认各列最严重的 10 项。假设总数为 37 个，默认只看到前 10 个。把上限改成 100 才能容纳这 37 项。若已有 137 项，仍需继续展开。下面把五个选项组成一条 Tcl 命令，便于逐行核对。

```tcl
# 准备一个选项列表，只用于查询/报告，不改设计约束
set limits {} ;# 准备选项列表，不修改设计约束
lappend limits -num_cap_violating_pins 100 ;# 最多列出一百个电容超限的引脚
lappend limits -num_slew_violating_pins 100 ;# 最多列出一百个转换时间超限的引脚
lappend limits -num_fanout_violating_nets 100 ;# 调高扇出超限网的展示上限
lappend limits -num_length_violating_nets 100 ;# 调高源到接收端长度超限网的展示上限
lappend limits -num_resistance_violating_nets 100 ;# 调高源到接收端电阻超限网的展示上限
report_ccopt_clock_trees {*}$limits -file reports/clock_tree_drv100.rpt ;# 展开列表并一次性生成五类明细，使用 Tcl 8.5 及以上版本
```

#### 实操三　看分布，再找对象

 直方图横轴表示数值区间，纵向或计数列表示落在其中的对象数。先读图题、单位和统计对象。只有少数脚拖出长尾时，追到具体分支。若大量对象同时恶化，先排查视图、负载、布线规则或模型变化。

```tcl
# 用直方图和特殊引脚清单看整棵树的延迟分布
report_ccopt_clock_trees -histograms -list_special_pins -file reports/clock_trees_detail.rpt ;# 查树统计分布，并列出特殊引脚
report_ccopt_skew_groups -histograms -file reports/ccopt_skew_groups_hist.rpt ;# 查平衡组内的插入延迟分布
```

**交付一条排查记录。** 例如，某引脚的 Slew 为 118 ps，限制 100 ps，超出 18 ps。同一驱动网只有 3 个负载，却有一个接收端走线很远。先核对这条支路的长度、电阻和总电容，再判断要不要改走线或拆分负载。修复后，用原视图重查该脚、所属平衡组和经过它的时序路径。

[核对 Innovus 19.10 命令参考第 533～535 页](https://studylib.net/doc/26271566/innovustcr)

### 七、report_ccopt_clock_tree_structure：分析树层级和单元

:::fig stage3-l26-5.png | 图 5：从 Root 到 Leaf 的 Clock Tree Level 示意。
:::

Clock Tree Structure 报告用于查看时钟网络的结构。Cadence 19.11 文档中的示例包含 Total FF 和 Max Level 字段。

```tcl
# 查看指定 Clock Tree 的结构
# 第 1 行　输出时钟树分支和拓扑结构。
# 第 2 行　限定查询或修改所涉及的时钟树。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -file reports/clock_tree_structure.rpt
# 更新时序信息并显示 Sink
# 第 1 行　输出时钟树分支和拓扑结构。
# 第 2 行　限定查询或修改所涉及的时钟树。
# 第 3 行　给主命令传入 -update_timing 这一配置项。
# 第 4 行　输出平衡组成员端点。
# 第 5 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -update_timing \
    -show_sinks \
    -file reports/clock_tree_structure_timing.rpt
```

#### 7.1 Max Level 是什么？

Max Level 表示从 Clock Tree Root 到最深分支的结构层级深度。它不等于整个时钟树的 Buffer 总数量。

#### 7.2 结构报告可以看什么？

:::fig stage3-l26-6.png | 图 6：Clock Tree Structure 报告格式示意。并非真实 Innovus 报告。
:::

| 字段 | 作用 |
|---|---|
| Total FF | 报告中统计的寄存器 Sink 数量 |
| Max Level | 最大树层级深度 |
| Cell / Lib Cell | 各层使用的单元类型 |
| Slew | 时钟边沿转换时间 |
| Wire Cap | 网络布线电容 |
| Load Cap | 下游负载电容 |
| Location | 单元物理坐标 |

使用 -update_timing 时，报告可增加 Pin Slew、Capacitance 和物理坐标等详细时序信息。使用 -show_sinks 时可以展开每个 Sink 的 Skew Group Latency。

**层级判断** Tree Level 多不一定就是坏设计；还要结合 Sink 数量、Fanout、线长、Cell Delay、Wire Delay 和物理区域判断。

### 八、Insertion Delay Histogram：看整体延迟分布

:::fig stage3-l26-7.png | 图 7：Insertion Delay Histogram 的教学示意。
:::

打开上一节生成的 `ccopt_skew_groups_hist.rpt`，先判断大部分接收点集中在哪一段，再找少数早到或晚到的脚。两个明显分开的峰，可能对应两片物理区域或不同的支路结构。直方图没有给出位置，先查引脚名再回版图验证。

#### Local Skew 直方图，先认符号再谈余量

:::figset 对照原图 4 · 局部偏斜直方图
sg-read-hist.png | ① 确认 Timing Corner 和组名。② 看区间起止与单位。③ 最右列是本例的接收点计数。|22,31 65,21 95,25
:::

从图里能辨认的两行练习读数。第一行 −0.030 到 −0.020 ns，换成 −30 到 −20 ps，对应 2 个 Sink。另一行 0.000 到 0.010 ns，对应 258 个 Sink。横向看一行代表一个区间，右栏数的是该区间内的对象。其余字迹有歧义的行不用于求和。要看完整分布，请以当前运行导出的 `report_ccopt_skew_groups -histograms` 及本版支持的列为准。

**别把正号直接当违例。** 本课手算定义为捕获减发射。例如捕获晚到 20 ps，其余项不变，同沿单周期 Setup 多 20 ps，Hold 少 20 ps。若工具列按“消耗的 Setup 余量”记正负，方向就会反过来。先拿一条已知路径核对符号、检查类型和公共路径修正。最终是否违例由该路径 Slack 决定。

只有同组、同一批到达值、同一参考和相同条件下，一对接收脚的时间差绝对值才不会大于这批数据的极差。带 OCV、跨组或不同参考的路径要单独核实。独立 CTS 侧重树和组的平衡，完整 CCOpt 还能结合数据路径做协同优化。

#### 从三维图看延迟分布

:::fig cts-delay-space.svg | 左图从根沿缓冲级向上读，右图把四个接收点放回版图。高度表示累计时间，位置表示 X、Y。示例到达时间与原图无关。
:::

:::figset 对照上传的三维图 · 沿着延迟轴向上看
cts-grid-source.png | ① 底部是较早的驱动级。② 上方是分区驱动与局部时钟树。③ 顶面标有 Grid。左轴单位是 ps。|53,89 61,31 79,11
:::

**横着看位置，竖着看时间。** 原图从底部的 Buffer Level 1 往上，经各级缓冲器、分区驱动和局部树到顶部网格。纵轴 Delay 以 ps 计，图画得高代表到达得晚。金属层号、树的级数与累计延迟是三件不同的事。

若整片区域的接收脚都晚到，先查它们共享的上游驱动、门控和长线。若只有一个点突出，先查该叶段的绕行、负载和过孔。两种情况都要回到同一视图的引脚报告验证。原图示例带有时钟网格，普通树也能按位置和时间排查。

### 九、report_ccopt_pin_insertion_delays：查看 Sink 插入延迟分布

**跟做提示**　先从平衡组报告抄下最早和最晚的引脚名。再从详细时序报告找真正的发射和捕获引脚，核对同一视图、参考沿和公共路径修正，解释两份数值为什么不同。

Cadence 19.11 用户指南说明，该命令报告 Clock Tree Sink 的 Pin Insertion Delay 分布，可用于定位过大 Skew 或大量异常插入延迟。

```tcl
# 默认分析 CCOpt Primary Half Corner
# 第 1 行　报告指定时钟 Pin 的插入延迟。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_pin_insertion_delays \
    -file reports/pin_insertion_delays.rpt
# 指定 Delay Corner / Setup / Late
# 第 1 行　报告指定时钟 Pin 的插入延迟。
# 第 2 行　指定延迟计算使用的角。
# 第 3 行　选择 Setup 或 Hold 等分析类别。
# 第 4 行　选择相应的早到或晚到条件。
# 第 5 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_pin_insertion_delays \
    -delay_corner slow_max \
    -check_type setup \
    -delay_type late \
    -file reports/pin_insertion_slow_setup_late.rpt
# 只检查指定 Skew Group（名称替换为真实对象）
# 第 1 行　报告指定时钟 Pin 的插入延迟。
# 第 2 行　选择待分析的时钟平衡组清单。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_pin_insertion_delays \
    -skew_groups {clk_core/func} \
    -file reports/clk_core_pin_delays.rpt
```

该报告默认分析 CCOpt Primary Half Corner。可以通过 -delay_corner、-check_type 和 -delay_type 选择其他 half corner。

#### 先问报告这一列算到了哪里

以组参考 300 ps、宏脚属性 ＋45 ps 为例。假设外部实际送到 CK 的延迟为 255 ps，另一只普通 CK 为 300 ps。只看外部脚，两点相差 45 ps。若在本例的平衡模型中把宏脚之后的 45 ps 也计入，得到 300 对 300，等效差为零。**这两种数字回答不同的问题。**

读报告前把起止位置、是否包含脚后模型、所属组、角和边沿写在列名旁。不能一概断言所有 Skew Group 报告都算入或都排除脚属性。`report_ccopt_pin_insertion_delays` 查偏移分布，组报告查平衡结果，完整时钟路径查实际传播到 CK 的分段延迟。已经计入的项不要再加一遍。[Innovus 引脚延迟报告说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=517)

#### 9.1 属性写了 +45 ps，怎样证明 SRAM 真的早到了？

把 `report_ccopt_pin_insertion_delays` 当作查找异常接收脚的入口。再看对应视图的 full_clock 报告。先查 Pin Insertion Delay 设置、Skew Group 归属及角，再查 CK 实际到达时刻。**+45 ps 的平衡属性、时钟脚的绝对到达时间和两只时钟脚的相对变化，是三个不同读数。**

**做一次前后对照。** 下面用同一时钟、同一边沿、同一分析视图的网络延迟说明计算，均为教学假设，单位 ps。若直接抄完整时钟到达时间，先对齐发射和捕获的参考沿，别把下一拍的周期也算成树延迟。

| 观察点 | 原版 | 候选 | 候选减原版 |
|---|---|---|---|
| 写侧寄存器 CK | 300 | 290 | −10 |
| SRAM CK | 300 | 255 | −45 |
| 读侧寄存器 CK | 300 | 295 | −5 |

- 对 reg2mem，捕获减发射从 0 变成 255 − 290 = −35 ps。只看这一项，写 Setup 少 35 ps，写 Hold 有机会多 35 ps。
- 对 mem2reg，捕获减发射变成 295 − 255 = +40 ps。读 Setup 有机会多 40 ps，读 Hold 会更紧。
- SRAM 的 CK 确实早了 45 ps，但两边寄存器也动了。不能把四项变化都填成 45 ps。若三者同样早 45 ps，内部路径的相对时间就没有变化。

**跟做 · 每个检查都留一份证据。** 下面假设当前已恢复建树后的候选、有效时钟已传播，且已按[第 15 课](/lesson/03-44-innovus-lesson13/#practice)建立并验证两组。若项目组名不同，用真实组名替换；也可用确定的起终点查询。

```tcl
# 逐个路径组看时序：先送入宏、再从宏读出
foreach group {demo_reg2mem demo_mem2reg} { ;# 依次取送入宏、从宏读出两种路径。
    foreach check {setup hold} { ;# 对每个方向都查最大与最小延时。
        puts [list group $group check $check] ;# 在日志里分隔四段输出。
        report_timing -path_group $group -check_type $check -path_type full_clock -nworst 3 -max_paths 10 ;# 从完整时钟路径读两端实际延迟。
    } ;# 当前路径组两类检查结束。
} ;# 再按项目流程分视图补齐功能、测试及早晚角，留存原始报告。
```

每份报告都记 View、端点、有效时钟、Launch/Capture 实际延迟、CPPR、数据延迟、库检查值与最终 Slack。若候选的最差端点换了，另报原来的那一对。快慢角、上升下降沿与 OCV 取值可能不同，上表的理论变化不能替代四组实测。

### 十、Clock Tree Debugger：图形化分析时钟树

CCOpt Clock Tree Debugger 可以交互式查看和调试时钟树，并显示 Insertion Delay Scale。它支持路径高亮，以及与 Placement View 交叉定位。

```tcl
# 打开 Clock Tree Debugger
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
```

- 恢复 CTS 完成后的数据库。
- 从顶部 Clock 菜单选择 CCOpt Clock Tree Debugger。
- 在 Clock Tree Graph 中选择目标 Clock Tree / Skew Group。
- 查看树状结构和 Insertion Delay Scale。
- 选中最大或最小 Insertion Delay Sink。
- 高亮对应 Clock Path。
- 在 Layout View 中交叉定位 Buffer、Macro 和 Sink。
- 对照报告判断异常来自 Cell Delay、Wire Delay 还是 Clock Tree 结构。

图中只标出 Clock 和 Timing 菜单。请载入建树后的设计再打开调试窗口。

### 十一、Clock Buffer 数量、Tree Area 与 Power

:::fig stage3-l26-8.png | 图 8：Buffer 数量与面积 / 功耗之间的关系示意。
:::

Clock Tree Buffer / Inverter 的数量会影响时钟树面积、动态功耗和布线负担。

| 情况 | 可能收益 | 潜在代价 |
|---|---|---|
| Buffer 太少 | 面积可能较小 | Fanout、Slew、Cap 或 Wire Delay 可能变大 |
| Buffer 合理 | 驱动和负载相对平衡 | 通常是 PPA 折中 |
| Buffer 过多 | 局部驱动和负载可能改善 | 面积、功耗、拥塞和时钟负载增加 |

#### 11.1 面积怎么判断？

先使用 report_ccopt_clock_trees 检查 Clock Tree 统计和面积相关信息，再结合实例数量、单元类型和设计预算判断。

#### 11.2 功耗怎么判断？

不能单凭 Buffer 数量推算实际 Clock Power。动态功耗与电容、电压、频率和活动因子有关：

P_dynamic ≈ α × C × V² × f

Clock Network 的活动因子通常较高，但最终功耗必须使用项目认可的功耗分析流程、正确的活动率和寄生数据。

**工程原则** CTS QoR 不是单纯追求 Buffer 最少、Area 最小或 Skew 最小，而是满足时序与电气约束后，在面积、功耗和布线资源之间取得合理折中。

### 十二、不同 PVT / RC Corner：同一棵时钟树为什么延迟不同？

:::fig stage3-l26-9.png | 图 9：SS / TT / FF 与 RCmax / RCtyp / RCmin 的教学比较。
:::

时钟网络的延迟不仅取决于拓扑，也受到 PVT 和 RC Corner 影响。

| 条件 | 主要含义 | 常见影响 |
|---|---|---|
| SS / Slow | 慢工艺条件 | Cell Delay 通常较大 |
| FF / Fast | 快工艺条件 | Cell Delay 通常较小 |
| RCmax | 较大的互连 RC | Wire Delay 可能较大 |
| RCmin | 较小的互连 RC | Wire Delay 可能较小 |
| TT / Typical | 典型工艺条件 | 用于典型条件分析 |

#### 12.1 多 Corner 报告要注意什么？

- 确认所有报告来自相同的设计数据库版本。
- 确认 Delay Corner / RC Corner 与项目 MMMC 配置一致。
- 分别检查 Early / Late 半角。
- Setup 与 Hold 不能使用同一个延迟方向简单替代。
- 不要只看 CCOpt Primary Half Corner 就认为所有 Corner 都通过。

report_ccopt_skew_groups 的报告按 Delay Corner 给出 Early / Late 的 Min / Max Insertion Delay；可以用来观察不同 Corner 的变化。

**Corner 结论** 同一 Clock Tree 在不同 PVT / RC 条件下的 Latency、Skew 和 Slew 都可能不同，正式验收必须覆盖项目要求的全部相关分析角。

### 十三、CTS QoR：怎样判断时钟树真正收敛？

:::fig stage3-l26-10.png | 图 10：CTS QoR 的六类验收维度。
:::

QoR 是 Quality of Results。判断 CTS 是否收敛，不能只看 ccopt_design 是否正常结束，也不能只看某一项 Skew。

| 验收维度 | 检查内容 | 验收依据 |
|---|---|---|
| Skew / Insertion Delay | 所有相关 Skew Group 的 Min / Max / Avg ID 和 Skew | 项目目标值 |
| Clock DRV | Max Transition、Max Cap、Fanout 等 | 项目电气约束 |
| Tree Structure | Sink 覆盖、Tree Level、Cell Type、分支结构 | 设计架构与 CTS 目标 |
| Area / Power | Buffer / Inverter 数量、Clock Area、Clock Power | PPA 预算 |
| MMMC Corners | 所有 Mode / Corner 的 Early / Late 结果 | 项目 Signoff 视图 |
| Setup / Hold | Post-CTS WNS / TNS 和关键路径 | 项目 Timing 目标 |

#### 13.1 CTS 收敛检查清单

- 所有目标 Clock Tree 都已建立，Sink 覆盖完整。
- 没有未解释的 Clock Transition / Cap / Fanout 违规。
- 所有需要平衡的 Skew Group 达到项目目标，未达标项有明确原因和处理计划。
- 最大 Insertion Delay 没有超过项目约束。
- Clock Tree Level、Buffer 数量和面积处于合理范围。
- 所有要求的 PVT / RC Corner 都已检查。
- Post-CTS Setup / Hold 结果满足项目阶段要求。
- 数据库、Log、Clock Tree Report、Skew Group Report 均已保存。

**没有通用阈值** Skew 目标、Insertion Delay 上限、Clock Area 和 Buffer 数量都依赖项目架构、频率、PDK、库和物理约束。本课不把虚构示例数值当成 40nm 项目的签核标准。

### 十四、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l26-11.png | 图 11：真实 Innovus 20.10 主界面，标注 Clock / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 14.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复[第 27 课](/lesson/03-56-innovus-lesson25/#l27) Multi-Clock CTS 检查完成的数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，选择 CCOpt Clock Tree Debugger。
- 查看 Clock Tree Graph 和 Insertion Delay Scale。
- 点击 Timing 菜单，查找 Timing Report 相关入口。
- 在 Tcl Console 运行 report_ccopt_clock_trees，保存统计报告。
- 运行 report_ccopt_skew_groups，检查每个 Skew Group 的延迟和偏差。
- 运行 report_ccopt_clock_tree_structure，检查层级、Cell、Slew 和 Cap。
- 运行 timeDesign -postCTS，检查 Setup / Hold Timing。

这张空会话截图只用来找菜单入口。打开自己的时钟树报告，核对所选组的最早和最晚接收点。

### 十五、完整 Tcl：CTS 报告与 QoR 验收模板

下面模板只生成报告和保存数据库，不会执行新的 CTS 或修改时钟树。请先恢复 CTS 完成后的数据库副本。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Clock Tree Report / QoR Review
# 教学模板：具体选项以本机 man / help 为准
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "cts_qor_review_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save the reviewed CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/before_cts_qor_review.enc"
# 2. Post-CTS timing
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/postcts_timing"
# 3. Clock tree statistics
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# Optional: histograms and special pins
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　输出分布统计视图。
# 第 3 行　在报告中列出采用特殊追踪处理的 Pin。
# 第 4 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -histograms \
    -list_special_pins \
    -file "$rpt_dir/clock_trees_detail.rpt"
# 4. Skew groups and insertion delay
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　输出分布统计视图。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -histograms \
    -file "$rpt_dir/skew_groups_hist.rpt"
# 5. Detailed clock tree structure
# Replace clk_core with an actual clock tree name.
# 第 1 行　输出时钟树分支和拓扑结构。
# 第 2 行　限定查询或修改所涉及的时钟树。
# 第 3 行　给主命令传入 -update_timing 这一配置项。
# 第 4 行　输出平衡组成员端点。
# 第 5 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_tree_structure \
    -clock_trees {clk_core} \
    -update_timing \
    -show_sinks \
    -file "$rpt_dir/clock_tree_structure.rpt"
# 6. Pin insertion delay distribution
# 第 1 行　报告指定时钟 Pin 的插入延迟。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_pin_insertion_delays \
    -file "$rpt_dir/pin_insertion_delays.rpt"
# 7. Open the Clock Tree Debugger for visual review
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# 8. Save the report-reviewed database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/after_cts_qor_review.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CTS QOR REVIEW FINISHED: $run_id"
```

**命令说明** report_ccopt_clock_tree_structure 的 -update_timing / -show_sinks、report_ccopt_clock_trees 的 -histograms / -list_special_pins，以及 report_ccopt_skew_groups 的 -histograms，均参考 Innovus 19.11 文档。实际执行前请用 Innovus 20.10 本机 man 核对。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 20.10 版本。
2. 保存 before_cts_qor_review.enc。
3. 运行 timeDesign -postCTS，保存 Post-CTS Timing 报告。
4. 运行 report_ccopt_clock_trees，记录每棵 Clock Tree 的统计信息。
5. 运行 report_ccopt_skew_groups，记录所有 Skew Group 的 Sink 数量、Min ID、Max ID、Avg ID 和 Skew。
6. 找出 Skew 最大的一个 Skew Group，记录其最大 / 最小 Insertion Delay Sink。
7. 运行 report_ccopt_clock_tree_structure，记录 Total FF 和 Max Level。
8. 使用 -update_timing / -show_sinks 查看指定 Clock Tree 的 Cell、Slew、Cap 和 Sink 信息。
9. 运行 report_ccopt_pin_insertion_delays，查看 Sink Insertion Delay 的分布。
10. 打开 gui_ctd_open，选择最大 / 最小 Insertion Delay Sink，观察树路径。
11. 对比至少两个 Delay Corner 的 Early / Late Insertion Delay。
12. 记录 Clock Buffer / Inverter 数量、Tree Level 和 Clock Area 统计。
13. 使用项目认可的 Power Analysis 流程检查 Clock Network Power。
14. 复查 Post-CTS Setup / Hold WNS / TNS 和 DRV。
15. 按项目目标判断 CTS QoR 是否通过，未通过项写出根因和下一步处理计划。
16. 保存 after_cts_qor_review.enc、所有报告、Log 和关键 CTD 截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 只看 skew 数字，不看 latency 有多长
**现象**：报告显示 skew 只有 30ps，非常好，直接往下走。

**事实**：skew 小不代表树建得好。可能整体 latency 是 2ns（本该 800ps）——工具为了「让所有分支都对齐」，把整棵树都拉长来迁就最慢的那个分支。

**后果**：
- insertion delay 太长，占用了宝贵的时序余量（时钟到得晚，数据就要更快）；
- 功耗和面积都浪费（多插了大量 buffer）；
- 跨域路径的 latency 差变大。

**正确做法**：**skew 和 insertion delay 一起看**。skew 达标但 latency 明显超预期，说明树的拓扑有问题（某个分支特别难平衡，拖着整棵树走）。
:::

:::pitfall 看 histogram 只看平均值，不看分布形状
**现象**：报告说平均 insertion delay 1.2ns，觉得正常。

**事实**：平均值会掩盖分布。直方图的形状才是关键信息：

| 形状 | 含义 | 处理 |
|---|---|---|
| 集中在窄峰 | 树很均衡 | 好 |
| 双峰 / 多峰 | 有几组分支明显偏离 | 要查这几组为什么 |
| 长尾 | 少数 sink 特别晚 | 查这些 sink 的物理位置或负载 |
| 整体偏右（都很晚） | 树整体太长 | 拓扑或层选择有问题 |

**后果**：只看平均值，会漏掉「少数离群 sink」这类问题——而那恰恰是最难修、最影响时序的。

**做法**：打开 histogram 看形状，找离群点，逐个追查它们的位置和连接。
:::

:::pitfall 用 buffer 数量多少判断树好不好
**现象**：buffer 插了 8000 个，觉得「好像有点多」，但不知道多不多。

**事实**：buffer 数量的合理值取决于 sink 数量和树深，孤立地看没意义。要看的是：

| 指标 | 怎么判断 |
|---|---|
| buffer / sink 比值 | 通常 1:5 ~ 1:15 之间 |
| 树的平均深度 | 一般 8~15 级，超过 20 级要警惕 |
| 每级平均驱动 | 每级 buffer 推多少负载 |

**后果**：只盯着绝对数量，要么过度担心（其实合理），要么漏掉真正的问题（树太深）。

**做法**：和 sink 数、树深一起看，算出比值再判断。
:::

:::pitfall CTS 后 Source Latency 自动更新了，以为是 bug
**现象**：CTS 前后对比报告，发现 source latency 从 500ps 变成了 800ps，觉得工具改了什么不该改的东西。

**事实**：这是**正常且必要**的行为。CTS 前 source latency 是「估计值」；CTS 后工具知道了真实的树延迟，会更新它以保证时序计算一致。

**后果**：如果不知道这件事，会去追查「谁改了 source latency」，白费时间；或者手动改回去，反而破坏一致性。

**做法**：接受这个自动更新，但**要核对更新后的值是否合理**（有没有突然变很大）。
:::


:::quiz
HCLK 的窗口覆盖率为 66.7%，剩下 33.3% 都有 Setup 违例吗？|覆盖率描述时钟接收点分布。数据路径是否违例看对应视图的 Slack。
报告中的 0.513 ns 表示什么？|这条记录从 HCLK 到选定 CK 的时钟路径延迟。它不是偏斜，也不是违例值。
五张违例表各显示 10 项，能断定一共 50 个问题吗？|不能。先查列表上限和真实计数。同一段网络还可能同时出现多项违例。
仍是 240 和 310 ps 两个点，数据方向反过来会怎样？|局部偏斜变成 240－310＝−70 ps，全组跨度不变。检查方向改变后，要重新看这条路径的建立和保持余量。
宏脚到达 255 ps，脚后模型为正 45 ps，与普通 300 ps 接收脚相差多少？|外部脚相差 45 ps，计入该模型的等效平衡差为 0。先核对报告的统计边界。
建树后能直接把 300 ps 的不确定度全部归零吗？|要按预算来源核对。本例用实际支路替代了 180 ps 的预估偏斜，仍有 120 ps 需要保留。
P4 和 P3 决定全局跨度，P2 提前 80 ps 且未变成最早。FF1 到 FF2 的 Setup 会怎样？|其他条件固定，全局跨度不变，局部偏斜减少 80 ps，这条路径的 Setup 少 80 ps，Hold 多 80 ps。
公共段增加 20 ps，两端都恰好晚到 20 ps，原先 70 ps 的 Skew 变成多少？|仍为 70 ps。若只让捕获分支晚到 20 ps，才会变成 90 ps。
宏 CK 早到 45 ps，读侧寄存器也早到 5 ps，读路径的相对时间增加多少？|同一参考下捕获减发射增加 40 ps。各检查仍应分别回读实际报告。
为什么 CTS 阶段只盯 Global Skew 就够了？|因为对同一组到达值，任意一对的差不会超过这组的极差，LS 一定小于等于 GS。把 GS 压小，所有 LS 自然一起变小，不用先知道哪一对有数据关系。
GS 超标但有数据关系的 LS 全合格，该硬压吗？|不必。多出来的差落在没有数据通路的接收脚上，硬压只是给不相干的支路补缓冲，白烧面积和功耗。记录理由，再看 DRV 与时序即可。
GS 已经合格了，还有必要逐条查 LS 吗？|没必要。由 LS ≤ GS 必然全部合格，把精力放到 DRV、transition 和各视图时序上。
图上两只寄存器之间画了根红线，能直接断定它们有数据关系吗？|不能。示意图会省线也会画概念线，判断只看网表里有没有从发射端 Q 到捕获端 D 的逻辑锥。最省事的办法是从捕获端 D 反查 report_timing，报出来的 Launch 才是真实发射端。
从捕获端 D 往下游查 all_fanout，返回空名单，说明没有数据关系吗？|不能这么定。层级截断、view 选错、case 分析或 false path 切断都会让结果为空。先换视图或加深层级复核，再下结论。
:::

:::check
- 能解释覆盖率与 Std.Dev.ID，并按同一组、角和分析侧找到最大延迟接收脚
- 能说出四个核心指标并解释各自意义
- 能区分 Source Latency 与 Network Latency，知道 CTS 后为什么要更新前者
- 能手算 skew，并知道要看哪个 group、哪个 corner
- 能确认一对寄存器是否真有数据关系，不靠示意图上的连线判断
- 知道 skew 小不等于树好，必须同时看 latency
- 会看 histogram 的形状判断是整体偏还是个别离群
- 能用 buffer/sink 比值和树深判断资源是否合理
- 能给出「这棵树建得好不好」的综合判断，而不只看有没有违例
:::

### 上机补充：从一条报告走到真实版图

**步骤 1 · 选路径**　在同一快照读取 Post-CTS 的最差路径，挑一条已复现的 Setup 路径，写下 Startpoint、Endpoint、Clock、View 与 Slack。优先保留完整时钟路径信息，同时抽查对应 Hold View。

:::fig stage3-project-report-timing-console.png | 《04 innovus项目》中的真实 Innovus 命令提示。①查看本机 report_timing 选项。②用 from/to 锁定端点。③核对 path type、View 与 setup/hold 的报告方式。
16,8
39,25
77,64
:::

**步骤 2 · 打开调试窗口**　使用实际版本的 Global Timing Debug 打开当前设计的路径，按相同的 View 和端点筛选。Word 还列出导入可机读报告再高亮的方式，其生成和加载选项按当前版本帮助核实。若导入失败，回到原快照重新生成最近的报告。

:::fig stage3-project-timing-debug-window.png | 《04 innovus项目》原始 Innovus Timing Debug 界面。①从顶部菜单打开调试工具。②核对调试窗口顶部的范围。③从路径列表选一条明确的路径。④到版图复核其物理走向。
28,24
71,47
65,82
21,37
:::

**步骤 3 · 叠加 Clock Tree**　分别跟踪 Launch 和 Capture 的时钟路径，记录共享节点、可疑长分支和进入 Macro 的 Clock Pin。将 report 中的 cell delay 与 net delay 对照版图。如果 net delay 大并且出现折返，先判断距离或阻挡；若 cell delay 由许多级缓冲累积，先核对负载、约束与缓冲级数。

:::fig stage3-project-clock-path-trace.png | 《04 innovus项目》原始 Innovus 版图。①跟踪高亮路径的起始侧。②看水平长段经过的区域。③回看转折与端点附近，再与 Full Clock 报告核对。
8,74
55,69
86,73
:::

**交付**　同一 Run ID 的完整报告、窗口截图、图上从报告定位到的三个点、根因和复验项目。将一条案例带到[第 31 课](/lesson/03-60-innovus-lesson29/#l31)，用同一证据决定是否调整。
