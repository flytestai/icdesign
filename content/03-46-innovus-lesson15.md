---
id: 03-46-innovus-lesson15
no: 49
stage: 3
title: 第 17 课时｜Placement 时序优化与 Setup / Hold 初步分析
en: Lesson 17: Timing-driven Placement and Setup/Hold
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 跟着一位数据从 D 到 Q，再走到下一只寄存器。切换 Setup 与 Hold 的捕获窗口，手算余量，再从报告定位违例。
---

## 第 17 课时｜Placement 时序优化与 Setup / Hold 初步分析 {#l17}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：选择同一个跨寄存器关系的 Setup 与 Hold 路径，解释 Slack，再基于同一 MMMC 运行一次受控优化。
- 交付：l17_timing_candidate.enc、活动 View、两条路径报告、A/B Setup/Hold 时序和覆盖率。
- 跟做范围：先核对时钟和覆盖率，再理解变化。先手算 CPPR，再选读统计模型。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**04 段第 38–69 行**　从 group_path 的四组端点读起，比较 effort 配置和 transition 上限，再读同一候选的早期 Setup 与 Hold。关联约束模式、时间单位和活动 View，复查修一个 DRV 后其他视图的变化。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-prects)
:::

### 本课跟做｜读一条 Setup 和一条 Hold，再改一个因素

:::fig stage3-l15-8.png | 真实 Innovus 20.10 窗口。①定位 Timing 菜单；加载项目后，通过本机版本的 Timing Debug/Reports 入口检查路径。
28,19
:::

1. 恢复 `l16_cong_candidate.enc`，从自己的设计选一对可重复识别的启动、捕获端点。分别记录活动 Setup 和 Hold View、时钟名、单位、Clock 是否 ideal，以及该 View 的约束覆盖率。两种检查可以有各自的场景，前后比较时各自使用同一 View。
2. 查找 `Startpoint`、`Endpoint`、`Arrival`、`Required`、`Slack` 和路径首末时钟。Setup 以 Required 减 Arrival，Hold 通常以 Arrival 减 Required；以报告项目的定义、时钟沿和单位为准。若目标端点根本没有出现在报告，先查约束、时钟、禁时序和过滤条件。
3. 例题：Setup 在 A 版的 Arrival/Required 为 826/800 ps，Slack 为 −26 ps；Hold 在对应最小延迟 View 的 Arrival/Required 为 65/55 ps，Slack 为 +10 ps。B 版只做一处数据路径提速，Setup 提升至 +10 ps，但 Hold 变成 −7 ps。B 版需要修正或者回退，并明确是哪条 Hold 路径受影响，不能用平均值掩盖退化。

:::fig innovus-doc-35.png | 实操样本 B。①看 Setup 视图。②读 all 的 WNS −0.003 ns 和违例数 1。③沿 reg2reg 查原因。④底部是密度和溢出。本图与概念栏 −0.004 ns 的样本 A 属于不同报告。
22,17
30,36
40,29
41,97
:::

**跟做。** 把这份报告的文件名、Run ID 和视图写在一起。样本 B 的 H/V 溢出都为 0，reg2reg 仍差 3 ps。布线资源足够也可能有时序违例。不能因为另一张图差 4 ps，就说这次优化了 1 ps。

4. 用本项目的 Pre-CTS 时序检查命令重跑 A/B，并复查异常路径、未约束端点、max transition / max capacitance、位置合法性及局部拥塞。对于尚需 CTS 后复验的早期 Hold，保存路径、负责人和复查计划。
5. 用 `place_timing` 节点保存选中的 `l17_timing_candidate.enc`，把报告交给[第 18 课](/lesson/03-47-innovus-lesson16/#l18)完成 Pre-CTS 门禁。


:::goal 能解释 Setup Time、Hold Time、Arrival Time、Required Time 和 Slack；能说清 WNS、TNS、Violating Paths 与 Path Group 的含义；能识别 Startpoint、Endpoint 和 Critical Path；能解释 Cell Delay、Net Delay、Buffer Insertion 与 Cell Sizing 对时序的影响；使用 timeDesign -preCTS 生成 Pre-CTS 时序报告；通过 report_timing -net 阅读关键路径；能解释 Pre-CTS Hold 分析的局限，知道 Hold 修复主要在 CTS 后进行；使用 Timing-driven Placement / Pre-CTS Optimization 改善 Setup 路径。
:::
:::scene 上一课看布局有多挤，这节课看数据能否准时到达。先跟一位数据走过两只寄存器，算出最迟要到的时刻和最早允许变化的时刻，再用实际报告找出哪条路径需要处理。
:::

### 一、STA 从一位数据开始

静态时序分析（Static Timing Analysis，STA）根据网表、时序库、时钟约束和互连延迟，检查被约束的路径是否满足时间要求。它不需要逐个输入组合跑功能仿真。路径没有被正确约束，报告就可能漏查。时序通过也不能代替功能验证。

#### 1.1 D 在变，为什么 Q 没跟着变？

组合逻辑的输出由当前输入决定，变化传到输出需要时间。寄存器可以保存状态。这里用一只上升沿触发的 D 触发器（DFF）保存 1 bit，多位寄存器通常由多个存储位组成。

| 引脚 | 看什么 | 接下来会怎样 |
|---|---|---|
| D | 要保存的数据 | 采样沿附近要满足稳定要求 |
| CK 或 CLK | 什么时候采样 | 本例用 0 到 1 的上升沿，也有下降沿触发的单元 |
| Q | 上一次采样保存的值 | 有效沿过后，经过 Clock-to-Q 延迟才得到新值 |
| Set / Reset | 置位或复位 | 异步控制可在没有时钟沿时生效，同步控制要等有效沿。极性和优先级查库定义 |

**先预测再看答案。** 假设 Q 原来是 0，D 在上升沿前已稳定为 1，满足建立和保持要求，控制脚都未激活。时钟沿在 100 ps 到达，假设这次 CK→Q 用 80 ps，Q 约在 180 ps 变成 1。之后 D 在 400 ps 变回 0，只要没有新的有效沿或异步控制，Q 仍保留 1。[上升沿 DFF 的器件示例](https://www.ti.com/lit/ds/symlink/cd54act74.pdf)

#### 1.2 一条数据路径，两条时钟路径

:::querylab samplepath
UFF0 在 100 ps 发射。UFF1 当前拍 150 ps、下一拍 1150 ps 采样。最快数据 170 ps 到，早于保持要求 180 ps。最慢数据 1080 ps 到，迟于建立要求 1050 ps。
:::

图里 UFF0 是发射寄存器，下面记作 FF1。UFF1 是捕获寄存器，记作 FF2。读图时把手指放在 FF2 的 D 上。**现在要保护的是当前沿采到的旧值，下一拍要收到的是 FF1 刚发出的新值。** 两个检查都看这个 D 脚。

| 符号 | 从哪里量到哪里 | 本例，单位 ps |
|---|---|---|
| Tclk 或 T | 时钟源连续两次上升沿之间 | 1000，即 1 ns，频率 1 GHz |
| Tlaunch | 源时钟沿到 FF1 的 CK | 100 |
| Tcapture | 同一参考沿到 FF2 的 CK | 150 |
| Tskew | Tcapture − Tlaunch | ＋50，FF2 的时钟晚到 |
| Tck2q，也写作 Tcq | FF1 的 CK 到 Q | 最慢 80，最快 30 |
| Tdata | FF1 的 Q 到 FF2 的 D，包含组合单元和线延迟，图中对应 Tdp | 最慢 900，最快 40 |
| Usetup、Uhold | 两种检查分别预留的时钟不确定度 | 50、10 |

笔记里表示发射时间的 Tlatch，本课统一写为 **Tlaunch**，避免和电平敏感的锁存器 Latch 混淆。Tdata 从 Q 开始算，Tck2q 只加一次。若工具已经把 CK→Q 计入数据路径总延迟，就不要再加。这里的 Tcapture 表示时钟支路延迟，若报告已列出下一拍的绝对时刻 1150 ps，也不再加周期。

**为什么布局会影响时序？** 把 FF1 和 FF2 拉远，组合门数量不变，线长、负载和延迟仍可能增加。布局阶段通常用估算的互连和理想时钟。这里假设两条时钟支路已有已知延迟，便于手算，建树后再拿传播时钟验证。最大、最小延迟是两种分析条件下的教学值，不代表一次真实跳变同时走了两个速度。

:::term Arrival Time | 数据到达时间
新数据到达捕获端 D 的时刻。Setup 关心最晚到达，Hold 关心最早可能发生的变化。
:::

:::term Required Time | 要求时间
Setup 给出最迟稳定的时刻，Hold 给出最早允许变化的时刻。要先确认检查类型，才能比较早晚。
:::

:::term Slack | 时序裕量
Setup 用要求减到达，Hold 用到达减要求。正值表示有余量，零表示刚好满足该项数学要求，负值表示违例，存在采错或亚稳风险。
:::

### 二、Setup 看下一拍，新数据来得及吗？

:::fig stage3-l15-3.png | 先看捕获时钟沿，再向左看 Setup 窗口。数据必须在窗口开始前到齐，并在窗口内保持稳定。
:::

**建立时间 Tsetup** 是捕获寄存器要求 D 在采样沿之前保持稳定的最短时间。先找要赶的沿。以源时钟第 0 拍为 0 ps，FF1 在 100 ps 发射，FF2 下一拍的采样沿是 1000 ＋ 150 ＝ 1150 ps。假设 Tsetup 为 50 ps，另留 50 ps 建立不确定度。

| 一次只算一步 | 算式 | 结果 |
|---|---|---|
| 新值最晚何时到 D | Tlaunch ＋ Tck2q(max) ＋ Tdata(max) | 100 ＋ 80 ＋ 900 ＝ 1080 ps |
| 最迟何时要稳定 | T ＋ Tcapture − Tsetup − Usetup | 1150 − 50 − 50 ＝ 1050 ps |
| Setup Slack | Required − Arrival | 1050 − 1080 ＝ **−30 ps** |

**明明 1080 比 1150 早，为什么还违例？** 数据虽然赶在时钟前 70 ps 到达，但这里要求提前 100 ps，仍差 30 ps。若报告用 ns，看到的是 −0.030 ns。[建立检查公式参考](https://docs.amd.com/api/khub/documents/1tipwNqhy1~RxTdCrHCn1g/content#page=185)

用偏斜写成一行，**Setup Slack ＝ T ＋ Tskew − Tck2q(max) − Tdata(max) − Tsetup − Usetup**。在其他条件不变时，周期变短、逻辑深、长线绕行或捕获时钟提前，都可能让这项裕量减少。

### 三、Hold 看当前拍，旧数据能守住吗？

:::fig stage3-l15-4.png | 沿捕获时钟沿向右看 Hold 窗口。关注最早会改变 D 的新数据。
:::

**保持时间 Thold** 是捕获寄存器要求 D 在当前采样沿之后继续保持稳定的最短时间。本例 FF2 在 150 ps 要采旧值。它还要守住 20 ps，另留 10 ps 保持不确定度。此时担心的是 FF1 刚发出的新值沿着一条很快的路径提前赶到。

| 一次只算一步 | 算式 | 结果 |
|---|---|---|
| 新值最早何时能改变 D | Tlaunch ＋ Tck2q(min) ＋ Tdata(min) | 100 ＋ 30 ＋ 40 ＝ 170 ps |
| 旧值要守到什么时候 | Tcapture ＋ Thold ＋ Uhold | 150 ＋ 20 ＋ 10 ＝ 180 ps |
| Hold Slack | Arrival − Required | 170 − 180 ＝ **−10 ps** |

用偏斜写成一行，**Hold Slack ＝ Tck2q(min) ＋ Tdata(min) − Tskew − Thold − Uhold**。这一式对应同源、同一上升沿的保持检查，不含完整周期。最短路径太快、捕获时钟偏晚或时钟预算设置有误都值得排查。只凭频率高、工艺节点小，不能判定发生 Hold 违例。

#### 动手试 · 只改一个量，哪项裕量会动？

:::stalab
:::

先将周期从 1000 调到 1050 ps，Setup 从 −30 变成 ＋20 ps，Hold 仍是 −10 ps。复位后只把捕获时钟从 150 推迟到 170 ps，Setup 变为 −10 ps，Hold 却变为 −30 ps。到[第 19 课](/lesson/03-48-innovus-lesson17/#concept)再看为什么中间寄存器会同时影响前后两段路径。

**适用范围**　这组算式用于同源、同频、同上升沿的单周期路径。真实分析还要按视图选早晚时钟、延迟角、公共路径修正和实际时钟关系。反相、分频、多周期等情况按工具报告的有效边沿重新计算。

#### 扫描链的线短了，为什么还要查 Hold？

回看第 15 课，重排把 A 的下一节从 B 换成 C。移位时，新路径是 A 的 Q 或 SO 到 C 的 SI。它可能很短，中间也没有多少组合逻辑。在捕获端必须保持旧值的那段时间里，**新数据来得太早也会出错**。

先做一个独立的简化算例。固定捕获关系、时钟和其他条件，只改变一条移位路径的最小数据延迟。下表时间单位均为 ps。

| 条件 | 最早到达 | 保持要求 | Hold Slack |
|---|---|---|---|
| 原方案 | 82 | 70 | 82 − 70 ＝ ＋12 |
| 数据提早 20 ps | 62 | 70 | 62 − 70 ＝ −8 |

这说明即便线长变小，原来的裕量也可能被吃光。**不要把第 15 课减少的微米数直接换算为皮秒。** 实际换序连捕获端都可能变了，必须按新链重取起终点、时钟到达和最小延迟。降移位频率通常不能修复同一有效沿的保持问题。

上机时先确认测试模式、SE 和有效时钟，再查新链的最小延迟路径。第 17 课是 Pre-CTS，记录风险和约束覆盖即可。第 23 课用实际传播时钟复验，布线提取后再查。没有扫描网表或测试视图时，桌面题只做手算。

### 四、Slack、WNS、TNS 和 Violating Paths

Slack 表示实际数据到达时间相对于时序要求还剩多少余量。正 Slack 表示满足当前检查条件；负 Slack 表示违例。

| 术语 | 英文全称 | 含义 |
|---|---|---|
| Slack | Slack | Required Time 与 Arrival Time 的差值；正值有余量，负值为违例 |
| WNS | Worst Negative Slack | 当前检查范围内最差的 Slack；不同报告对无违例时的显示约定可能不同 |
| TNS | Total Negative Slack | 按当前报告统计口径累加负裕量，正裕量不会抵扣负裕量 |
| Violating Paths | Violating Paths | 未满足当前时序检查的路径数量 |
| Path Group | Path Group | 按路径类型或约束分组，例如 reg2reg、in2reg、reg2out |

#### 4.1 WNS 示例

假设三个不同端点各有一条违例路径，按每个端点的最差负裕量计入一次。

| 路径 | Slack |
|---|---|
| Path A | -0.030 ns |
| Path B | -0.080 ns |
| Path C | -0.015 ns |

WNS = -0.080 ns，因为它是最差的负 Slack。

TNS = -0.030 - 0.080 - 0.015 = -0.125 ns。

实际报告通常按路径组和分析视图分开统计。

**读报告的顺序** 先看检查类型、视图和单位，再看路径组、最差值、累计值与违例数。最后回到具体端点。

#### 4.2 时序总览 · 样本 A 的 optDesign Final Summary

:::fig opt-design-final-summary.png | 先读视图，再读列。①确认 Setup 视图。②沿 all 列往下。③和 reg2reg 比较。④看 in2out 的 N/A。⑤分隔线下核对视图明细。点击放大可对照下方抄表。
25,26
36,47
48,47
84,47
24,76
:::

**第一眼，确认这张表在检查什么。** 表头是 Setup mode，列出的视图只有 `func_slow_rcworst`。按这个项目的命名，它指功能模式、慢角和 RC worst 的组合，具体以 MMMC 定义为准。下半段又出现一次相同的视图名，是按视图列出的结果。不要把上下两段加起来。标题里的 Final 指本次优化结束，不能据此判断芯片已完成签核。

**第二眼，先竖着读 all。** 时间单位是 ns，乘 1000 才是 ps。下面转成每组一行，方便在手机上对照。

| 分组 | WNS（ns） | TNS（ns） | Violating Paths | All Paths |
|---|---|---|---|---|
| all | −0.004 | −0.004 | 2 | 12,042 |
| reg2reg | −0.004 | −0.004 | 2 | 11,236 |
| in2reg | +1.301 | 0.000 | 0 | 558 |
| reg2out | +1.937 | 0.000 | 0 | 486 |
| in2out | N/A | N/A | N/A | N/A |
| default | +1.410 | 0.000 | 0 | 237 |

- **WNS** 看最紧的那一项。−0.004 ns 就是 −4 ps，表示最差路径还差约 4 ps 才满足本次 Setup 要求。本表也会显示正的最差裕量，例如 in2reg 的 +1.301 ns。
- **TNS** 看按该报告口径累计还差多少。常见统计方式是每个端点取一条最差负裕量再求和。不要把所有导出的候选路径重复相加。某个端点多余的时间也不能转给另一个端点。
- **Violating Paths** 这一行写着 2。报告里有两个违例计数，别从 WNS 和 TNS 猜数量。
- **All Paths** 是该栏的统计总数。它不能直接当作寄存器个数，也不能证明所有应该分析的路径都已受约束。

**第三眼，横着找问题在哪一组。** all 和 reg2reg 的三个关键数字一致，先去寄存器到寄存器组找这两个违例。in2reg、reg2out 和 default 在这份表里没有负裕量。in2out 的 N/A 表示这里没有可读的数值。先查是否存在纯组合直通路径，再查路径组定义、I/O 延迟、时钟、例外和分析覆盖率。

**为什么有两个违例，WNS 和 TNS 却一样？** 截图只显示到小数点后三位，也就是 1 ps 的显示精度。下面用两条假想的独立端点演示一种可能。

| 教学算例 | 原始数值 | 四舍五入保留三位小数 |
|---|---|---|
| 端点 A | −0.0038 ns | −0.004 ns |
| 端点 B | −0.0002 ns | 约 0.000 ns，原值仍是负数 |
| WNS 取最差 | −0.0038 ns | −0.004 ns |
| TNS 累加负值 | −0.0040 ns | −0.004 ns |

所以两项显示一样完全可能。**无法凭截图反推出两个真实 Slack。** 下一步要提高报告显示精度，并核对端点、路径组和统计规则。

**再做一次交叉检查。** 有数值的分组总数相加，11,236 ＋ 558 ＋ 486 ＋ 237 ＝ 12,517，和 all 的 12,042 差了 475。先查路径组是否重叠、各列计数规则和全局汇总口径。不能断定恰有 475 条重复路径，也不能用分组和替换 all。

[Cadence 社区的同类 optDesign 汇总](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/18731/encounter-timedesign-clkgate/1285124)可以对照字段。[AMD UG906 对端点统计的说明](https://docs.amd.com/r/en-US/ug906-vivado-design-analysis/Setup-Area-Max-Delay-Analysis)可用于理解常见 TNS 算法。当前项目仍需核实 Innovus 版本的统计口径。

#### 4.3 换一张多视图 Setup 表，为什么先看红框还不够？

单视图报告可直接读一组结果。这张图来自多个视图汇总的 OptDesign Final Summary。先把第一行的单位 ns 换成 ps，再横向比较各组。下图只录入照片上可辨认的近似 WNS，条形长度表示还差多少时间。原始路径清单里的长名字看不清，不据此猜端点。

:::placecase groups
all 约 −495 ps。reg2reg 约 −316 ps，ram_in 约 −454 ps，in2out 约 −495 ps。红框标出了两组，并没有圈出全部风险。
:::

**先回答三个问题。**

1. **谁的单条路径最差？** 图中 in2out 约 −0.495 ns，与 all 的最差值相同，比 ram_in 多差约 41 ps。先确认这条直通路径在当前模式是否有效、外部时序预算是否正确。
2. **谁的影响范围最大？** reg2reg 虽然最差一条约 −316 ps，照片里的 Violating Paths 却远多于 ram_in。结合 TNS、去重端点数和重复逻辑结构，判断能不能一次修掉一批。不要把违例路径条数直接当成寄存器数量。
3. **谁能用物理手段改善？** 先查建立 ram_in 的分组脚本。若终点确实是 SRAM 输入，检查宏脚朝向、通道和附近寄存器；若是接口组，查端口和外部预算；若是内部寄存器组，拆开逻辑延时、线延时和时钟到达差。

**从下半张高亮名单找到共同问题。** 先固定一条 View、一组路径和 Setup 类型，保存原始端点，再按实例层次和位号归类。每类先选最差位和一条相邻位到版图上比。假设 16 位里有 14 位都往同一个远端接口走，值得联动[第 5 课的端口复核](/lesson/03-36-innovus-lesson5/#practice)。如果只有一位绕了宏角，先查该位经过的网和局部阻挡。

| 组名 | 大白话 | 回到版图查什么 |
|---|---|---|
| mem2reg | 存储器把数据读出来，寄存器接住 | 读出延迟、数据脚朝向、接收寄存器是否在宏背后 |
| reg2mem | 寄存器送地址、写数据或控制信号给存储器 | 哪一类输入脚最慢，末级驱动和宏前绕线有多长 |
| reg2reg | 一个寄存器送到另一个寄存器 | 先分逻辑深和线长，再看是否与上两组共享同一片逻辑 |
| in2reg / reg2out | 从输入口进来到首级寄存器，或从末级寄存器出去到输出口 | 对照接口预算、端口位置、边界附近的合法放置区域 |
| in2out | 输入穿过组合逻辑直接到输出 | 检查上下游约束是否配套，确认确有直通逻辑 |
| reg2ckg | 工程里常指寄存器到时钟门控使能端 | 核实门控单元、参考时钟和门控检查类型 |
| lock2si | 名称可能指扫描锁存单元到扫描输入端 | 查项目的起终点集合、扫描模式和移位时钟，再判断是否适用 |

**为什么同一个工程不一定有这些列？** 上游脚本若只建了 reg2reg、in2reg、reg2out、in2out 四组，报告未必单列存储器或门控组。先查实际 `group_path`、筛选对象和当前模式，在明细中按宏引脚和完整路径名追踪。不要把“没建组”写成“零违例”。

**建议排查顺序。** 先处理异常值、时钟或约束缺失，以及已超项目预算的关键接口。没有明显异常时，先查可手动优化的 mem2reg / reg2mem，再查关联的 reg2reg，随后复核普通 I/O 和测试组。若 I/O 组优化力度设为 low，只说明工具分配给它的优化资源较少。共享逻辑、扇出和端口位置仍可能影响其他组。

#### 什么时候该请前端加一级流水？

假设一个周期为 1,000 ps，扣掉寄存器与时钟相关开销后，每级组合逻辑及线延时预算为 850 ps。现在组合与线合计 1,120 ps，差 270 ps。查过约束和布局后，若数据路径本身级数太深、邻级也没有可借裕量，可以提交下面这份建议。

| 方案 | 第一段 | 第二段 | 结果 |
|---|---|---|---|
| 原路径 | 1,120 ps | 无 | 超出预算 270 ps |
| 在合适的逻辑边界加寄存器 | 610 ps | 510 ps | 简化模型下分别余 240 ps、340 ps |
| 切点太靠后 | 920 ps | 200 ps | 第一级仍差 70 ps |

加拍会改变数据到达的周期。前端设计工程师需要确认协议能否多等一拍，数据、valid、使能和旁路是否对齐，遇到停顿、回压、复位时会不会丢数。能每拍接收新数据的流水线可以保持吞吐率，但首笔结果会晚一拍。将关键逻辑级数、单元与线延时占比、版图分布、试过的优化和候选切点一起交给前端，修改 RTL 后重新综合、布局、验证功能和时序。

**三种办法各改了什么？** [移动端口](/lesson/03-36-innovus-lesson5/#practice)改变物理距离，[借 Skew](/lesson/03-52-innovus-lesson21/#concept)重新分配相邻路径的时间，加流水级改变电路结构。如果功能本就允许隔拍接收，再按[第 20 课](/lesson/03-49-innovus-lesson18/#concept)审核多周期约束。

#### 4.3.1 读 SRAM 要 800 ps，1 ns 周期还能跑通吗？

第一步先问清楚这 800 ps 是哪一段。假设这是一颗同步 SRAM，在当前慢角、当前输出负载和输入边沿下，时序报告里从宏 CK 到输出 Q 的读出弧为 800 ps。它已经包括这段读出时间，不要再把宏内部延迟加一次。若数据手册给的是其他条件下的访问时间，先查当前 Liberty 弧和实际报告。

**同一拍的 1,000 ps 是怎样花掉的？** 先按同钟同沿、单周期、两端时钟同时到达计算。寄存器 Setup 要求假设为 40 ps，时钟不确定度留 50 ps，宏外的选择器与连线要 150 ps。算例不另加 OCV 或 CPPR。

:::memorylab budget
1,000 − 800 − 40 − 50 = 110 ps。外部路径要 150 ps，Setup Slack 为 −40 ps。若外部路径缩到 95 ps，余量变成 +15 ps。
:::

- **先减库要求和预留。** 1,000 − 40 − 50 = 910 ps。这是数据最晚稳定的时刻。再减去读出弧的 800 ps，宏外逻辑和连线只剩 **110 ps**。
- **再看实际到达。** 800 + 150 = 950 ps。晚了 40 ps，Setup Slack = 910 − 950 = **−40 ps**。
- **能动哪一段？** 若 150 ps 主要花在线上，先查宏 Q 脚方向、寄存器位置与绕行。若主要花在多级 MUX 上，查选择级数和驱动。若 800 ps 本身异常，核对读出弧、输出负载、CK Slew 和实际 PVT。宏型号或读流水级的改变要与前端、存储器和验证人员确认。

**反过来看 reg2mem。** 这次 SRAM 是接收端。比如写侧发射触发器最小 CK→Q 为 35 ps，最快数据路径再走 40 ps，新数据最早在 75 ps 到。若 SRAM Hold 要求 80 ps，Hold 不确定度 15 ps，旧值就要守到 95 ps。**75 − 95 = −20 ps**。这条写入检查不用减去那 800 ps，因为它没有经过读出弧。

**先尝试局部修法。** 只有一两位写 Hold 早到时，在那几位独有的支路评估延时单元。若快角多走 25 ps，Hold 从 −20 变 +5 ps。假设慢角同时多走 35 ps，原先 +70 ps 的写 Setup 还剩 +35 ps。用提取后的两个角确认结果。不能认为移动接收寄存器或加缓冲必然同时改善所有路径。

如果同一颗宏的很多位都呈现“读 Setup 差、写 Hold 差”，再去[第 33 课调 SRAM 的 CK 到达时间](/lesson/03-62-innovus-lesson31/#concept)。上面的布局优化、支路延时和调时钟均从原始版本单独试验，不能把各次收益直接相加。

#### 4.4 跨模块预算 · 为什么两边都填 0.7 个周期？

完整的同步路径可能从 A 的寄存器出发，穿过 A 的输出端口、顶层连线和 B 的输入端口，最后到 B 的寄存器。顶层能看见完整的 reg2reg。单独跑 A，只能看到 reg2out。单独跑 B，只能看到 in2reg。

:::reviewlab budget
简化单周期模型。A 内部 300 ps，顶层 400 ps，B 内部 300 ps。各自看外部都是 700 ps，顶层的 400 ps 被两边共同计入。
:::

假定同一时钟、同一参考边沿，周期 1 ns。为方便手算，先忽略偏斜和不确定度，把发射 CK→Q 算进 A，捕获 Setup 算进 B。下面只算最大延迟预算。

| 谁在看 | 它看不到的部分 | 这个块自己能用多少 |
|---|---|---|
| A 输出 | 顶层 400 ＋ B 300 ＝ 700 ps | 1,000 − 700 ＝ 300 ps |
| B 输入 | A 300 ＋ 顶层 400 ＝ 700 ps | 数据最晚在 700 ps 到输入口，离下个边沿还有 300 ps |

两份约束描述的是**同一条路径的不同边界**。把 700 和 700 相加会重复算顶层。把滑块 A 调到 400 ps，B 保持 300 ps，看看顶层和 A 的外部预算各少了多少。若实际顶层走线要 350 ps，就要一起重新分配，不能靠两个块各自放宽约束解决。

**实际项目怎样用？** 30% / 40% / 30% 是本题假设。顶层应给出接口时钟、输入到达和输出要求、最大与最小预算，以及时钟延迟和裕量由哪一侧承担。若流程把首末级寄存器限制在端口附近，核对约束范围、实际成员、拥塞及内部路径。放得近也不能保证时序一定满足。

#### 4.5 从 Fanout、Load 和 Slew 找到真正慢的一级

[第 15 课的波形练习](/lesson/03-44-innovus-lesson13/#concept)让我们先看同一个输出脚。现在把它放回完整路径里。设 U1/Y 驱动 U2/A 等三个接收脚，U2 再把数据送给下一级。下面是同一视图下的两份教学记录，负载取驱动端，Slew 要标清量在哪个脚。

| 观察点 | A 版 | B 版 | 怎么读 |
|---|---|---|---|
| U1/Y 直接扇出 | 3 | 3 | 连接个数一样 |
| U1/Y 的 Load | 40 fF | 100 fF | 若 Pin Cap 未变，先核对连线和耦合 |
| U1/Y 上升转换时间 | 56 ps | 139 ps | 若上限 100 ps，B 超出 39 ps |
| U2/A 上升转换时间 | 68 ps | 166 ps | 接收脚的边沿可能比驱动脚更慢 |
| U2 的 A → Y 单元延迟 | 49 ps | 73 ps | 若输出负载和库角相同，慢输入可能让下一级也变慢 |

**这里最容易加错。** Slew 量同一位置从一个电压阈值到另一个阈值用了多久。传播延迟量两处参考事件隔了多久。报告里的 139 ps、166 ps 和 73 ps 不能直接相加。沿 Arrival 的变化和实际延迟列拆账，别把边沿时间重复算一次。

| 症状 | 优先验证 | 单变量试验与代价 |
|---|---|---|
| 扇出大，许多接收脚挨在一起 | 确认 fanout_load、引脚总电容、分支与驱动能力 | 按接收簇分支缓冲，复查新一级扇出、负载和 Hold |
| 扇出小，互连电容占大头 | 在版图找最远接收者、绕宏与阻挡 | 先缩短绕行，或在有合法位置时试中继。新增单元会带来面积与延迟 |
| 电容合格，Slew 仍慢 | 回看驱动档位、上一级输入边沿、rise/fall 和角 | 试换强一档，再查上一级看到的输入电容、功耗和局部拥塞 |
| DRV 都通过，Setup 仍负 | 查有效时钟沿、数据预算、逻辑深度和路径例外 | 先定位瓶颈，再决定物理优化或与前端讨论逻辑结构 |

**两个典型反例。** 把驱动换强，可能修好 Transition，但原网的电容不一定变小。插入缓冲可以把一条网分成多段，原驱动看到的负载会变，整个设计反而多了一只单元。按每一级的有效限制复查。

### 五、Timing Report：关键路径报告怎么看？

一份 Timing Report 通常包含 Startpoint、Endpoint、Path Group、Path Type、Arrival Time、Required Time、Slack 和每一级 Cell / Net 延迟。

:::fig stage3-l15-6.png | 图 17-15：教学绘制的 Timing Report 示例；实例名、单元名和数值均为虚构数据。
:::

| 字段 | 含义 | 阅读重点 |
|---|---|---|
| Startpoint | 路径起点 | 哪个触发器 / 输入端口发射数据 |
| Endpoint | 路径终点 | 哪个触发器 / 输出端口接收数据 |
| Path Group | 路径分组 | 属于哪个时钟组或接口路径组 |
| Path Type | 路径类型 | Setup / Hold、Max / Min、Late / Early |
| Data Arrival Time | 数据到达时间 | 数据经过时钟到 Q、逻辑和连线后到达终点的时间 |
| Data Required Time | 数据要求时间 | 数据最晚 / 最早允许到达的时间边界 |
| Slack | 时序余量 | 负值表示当前检查违例 |
| Cell / Net Delay | 单元 / 连线延迟 | 判断主要问题在 Cell 还是 Net |

#### 5.1 一条路径差 180 ps，先查哪一段？（笔记 1.6.2）

从 [第 16 课](/lesson/03-45-innovus-lesson14/#practice) 的 SRAM 出口出发，假设这一拍要把数据从 bank0 送到 rd 寄存器。先用报告的时钟沿算出最迟能几点到，再看数据实际上几点到。下面的数字是独立教学例子，全用 ps。

:::pathlab timing
到达 120 + 240 + 390 + 410 = 1,160 ps，要求 1,000 + 80 − 60 − 40 = 980 ps，Setup 差 180 ps。
:::

| 读报告的顺序 | 本例的值 | 这一步要弄清什么 |
|---|---|---|
| ① 查检查类型与两个有效沿 | Setup，发射沿 0，捕获沿 1,000 | 是否同源、上升还是下降沿，实际给了几拍 |
| ② 看时钟支路 | 发射延时 120，捕获延时 80 | 捕获比发射早 40，Setup 可用时间少了 40 |
| ③ 扣掉终点要求 | 建立时间 60，不确定度 40 | 数据最迟应在 980 到达 |
| ④ 从发射端加到终点 | SRAM 读出 240，组合逻辑 390，连线 410 | 120 + 240 + 390 + 410 = 1,160，读出延时只算一次 |
| ⑤ 算本次裕量 | 980 − 1,160 = −180 | 还差 180。不能仅凭这个数决定换单元还是挪宏 |

**动手证伪。** 保持原路径，把连线调到 230，刚好 0 ps。复原到 410，再选择“两支延时相同”，结果仍为 −140 ps。说明就算消除这 40 ps 的时钟差，数据侧仍有缺口。半周期按钮模拟参考沿只隔 500 ps，先确认这是否符合设计。这里只改变一个参数，真实优化还会牵动负载、邻接路径和 Hold。

例子假设工具已经给出两支时钟延时。纯理想时钟的 Pre-CTS 报告可能没有实际树延时。完整报告若已有 Required、Arrival、CPPR 或其他修正，以工具逐项结果为准，不要重复扣减。Hold 检查看最早数据，用 Arrival 减 Required，不能照搬上面的符号。

#### 看懂统计报告里差出来的 6.2 ps

看一份脱敏的 REG2REG 建立检查节选。先找 Beginpoint、Endpoint、检查类型和 Analysis View，再顺着 Launch 和 Capture 两列往下看。这一例标着发射下降沿、捕获上升沿。单独看到被画线的 2.5000，不能认定它就是完整周期。还要核对该行字段名、时钟波形和工具实际配对的两个边沿。

| 报告行 | 显示读数 | 先问什么 |
|---|---|---|
| Path Group Slack Adjustment | −0.0200 | 这次分析有没有临时组调整？已经计入的项不要再扣 |
| Required Time | 2.3676 | 数据最晚什么时候到 |
| Arrival Time | 1.2628 | 数据实际什么时候到 |
| Slack Time | 1.1110，旁列为 1.1458 和 0.0116 | 这份报告是否单独对 Slack 做了统计计算 |

:::querylab slack
按 ns 演算，2.3676 − 1.2628 = 1.1048。普通差值和截图中统计 Slack 的回显相差 0.0062 ns。
:::

**为什么手算是 1.1048，报告却写 1.1110？** 这里按 ns 示范。若原始列头确认两列为均值 μ、标准差 σ，且本次 Slack 取 −3σ，那么 1.1458 − 3 × 0.0116 = **1.1110 ns**，与回显吻合。工具可以先得到裕量的分布，再取裕量的统计值。两项时间各自取极值后再相减，未必得到同一结果。相差 6.2 ps，先查统计设置与相关性，别把差值填进额外约束。

实机上核对单位、完整表头、统计模式、σ 倍数与 CPPR。图中被遮挡的字段和缺失的表头无法仅凭照片确定。上图后两档是普通确定性算例。延伸阅读见 [Tempus 用户指南的 SOCV 报告说明](https://www.iccircle.com/static/upload/temp/img20250710133502.pdf#page=169)。

#### 5.2 三类问题，七个检查点

| 检查点 | 能看到什么 | 接下来怎样判断 |
|---|---|---|
| 1 · 时钟名不同 | 发射时钟和捕获时钟不是同一个名字 | 查主时钟、生成关系、模式和相位。不同名也可能同步，先找设计依据再讨论 CDC 和时序例外 |
| 2 · 采样间隔小 | 周期 1 ns，两个有效沿只隔 0.5 ns | 查波形、反相、分频、边沿配对及多周期约定。确认本来就只有半拍，还是约束有误 |
| 3 · 发射支路晚 | 时钟到发射端比到捕获端慢很多 | 对着 full_clock 查源延时、网络延时、共享段和修正项。Pre-CTS 分清模型假设与真实树 |
| 4 · 逻辑深 | 大量门延时逐级累积 | 查是否共享译码、串联多级 MUX，比较同类路径的可用数据时间。若逻辑本身不够快，带证据讨论重构 |
| 5 · BUF / INV 多 | 有长缓冲链，或某处突然密集插入 | 回版图查折返、分支负载、极性、DRV 与早期修复记录。数量多也可能在分担大扇出 |
| 6 · 单级特别慢 | 某个 Cell 或 Net 的增量突增 | 查前一级输入边沿、输出电容、驱动强度、扇出、实际时序弧与工艺角。不要把累计 Arrival 当成本级延时 |
| 7 · 首尾看不懂 | 起点没写 Q，终点也没写 D | 核对 Beginpoint、时钟触发脚、被检查的实际引脚与检查类型。端口、门控使能、存储器、锁存器以及复位恢复或移除检查都可能合法 |

**笔记中的经验值怎么用？** “1 ns 约 40 级”“普通单元 100 ps”“Memory 读出占周期 90%”只能用作原项目的排查提示。假设 1,000 ps 中读出用掉 900 ps，本例发射延时就要 120 ps，光这两项已到 1,020 ps，超过 980 ps 的要求。即使少于 40 级、每级都低于 100 ps，也未必过关。按库、负载、边沿和实际预算判断。

#### 5.3 一批路径怎么看得快？（笔记 1.6.3–1.6.4）

**Path Group 先把同类检查放在一起，Pattern 再把名字相似的路径放在一起。** 例如 mem2reg 是读存储器到寄存器的一组检查。其中 bank0/Q[0] 和 bank0/Q[1] 可能是同一条数据总线的两个位。分组是为了找共性，改动前还要验证它们是否真的经过同一片逻辑。

1. 先固定同一 Run、View、时钟对、路径组、检查类型和时间单位。若原始文件只保存最差 50 条，后面所有比例都只代表这个样本。
2. 按起点、终点各聚合一次。若起点只有 3 类、终点有 10 类，先从起点追扇出。反过来则从终点追扇入。再看起终点组合，防止一个起点通向多种不同问题。
3. 最差 −180 ps 时，可以先查 Slack ≤ −90 ps 的类别，包括 −180 和 −170。这个“一半”只用来安排第一轮时间。再看累计负裕量占比、关键接口、重复出现的较轻违例及其他视图。不能据此推断工具在 −90 ps 自动停止，更不能宣布其余路径合格。
4. 每类先抽最差、典型和例外各一条。若其中一条跨宏，另外两条是同侧短线，就应拆成两类。下一步到跟做实操运行样本，把名字相似和物理原因相同区分开。

### 五之一、从一条路径看懂 OCV、CPPR 和统计时序

#### 5.6 同一型号的两个单元，为什么跑得不一样？

[第 9 课](/lesson/03-69-innovus-lesson38/#practice)里我们认识了实例和库单元。在这里换成两只同型号 Buffer，假设输入边沿和负载都一样。一只周围供电压降较大，另一只所在区域供电更稳定，两只的延迟就可能不同。局部制造偏差和温度分布也会影响速度。

:::term OCV | On-Chip Variation，片上变异
同一颗芯片各处的器件和连线可能有不同的速度。在某个分析角下，工具还要考虑这些局部差异对时序的影响。
:::

**先分清两个问题。** PVT 是工艺、供电电压和温度。选一个库角，先确定按哪套工作条件计算。即便选定同一个角，芯片内部也有局部差异。项目会规定哪些影响已经计入库、压降分析或其他裕量，不能把同一项随手加两遍。

:::fig proj-image33.png | 图 17-16 · 找到发射寄存器、组合逻辑和捕获寄存器。先沿数据方向走一遍，再分别从时钟源走到两只寄存器，数清楚三段延迟。
:::

**把 100 ps 放慢和加快各算一次。** 在最基础的固定系数模型里，derate 是乘在延迟上的系数。假设这段延迟为 100 ps，晚到取 1.05，早到取 0.95，得到 105 ps 和 95 ps。系数无单位。项目可以对单元、连线、时钟和数据分别设置系数，数字仅供手算。

| 同沿发射的常见寄存器路径 | 发射时钟 | 数据路径（含 CK→Q） | 捕获时钟 | 担心什么 |
|---|---|---|---|---|
| Setup，通常用下一拍捕获 | Late 晚 | Late 慢 | Early 早 | 数据还没稳定，接收端就要采样 |
| Hold，通常用当前拍检查 | Early 早 | Early 快 | Late 晚 | 接收端还需要旧值，新值已经到了 |

**容易记错的一点**　Setup 并非把全电路都算慢。接收端时钟越早，可用的时间越少。Hold 的不利组合正好相反。异相时钟、生成时钟和特殊例外要按报告里的实际边沿判断。

#### 5.7 固定系数为什么可能过于保守？

假设每级 100 ps，全部乘 1.05。一级加了 5 ps，十级从 1000 ps 变为 1050 ps，一共加了 50 ps。增长的是**增加的时间绝对值**，比例始终是 5%。如果每级随机变化并不完全同步，按同样比例一路累加就可能多留余量。

所以要分清总延迟、逻辑级数和物理跨度。十个小门可能挤在一起，一条只有两级的路径却可能横跨模块。只听到“路径长”，还无法判断哪条路径更悲观。

#### 5.8 互卡算例 · 同一条路径怎么会既慢又快？

:::term CPPR | Common Path Pessimism Removal，公共路径悲观消除
发射和捕获时钟共用一段电路，分析时可能把这段电路分别按早到和晚到计算。工具根据共同段、边沿与变化模型，扣回其中不合理的悲观量。
:::

**先想两次不同的考试。** Setup 盯的是下一拍，问最慢的新数据能否及时赶到。Hold 盯的是当前拍，问最快的新数据会不会太早覆盖旧值。慢角考一次，快角再考一次，完全可能两次都不及格。工程师说“互卡”，还包含一层意思，修其中一项的动作会吃掉另一项所需的余量。

**沿用两张原图，统一用 ps。** 两个寄存器同频同沿，周期 500 ps。为复现原式，把图中 data delay 当作已经包含发射触发器 CK→Q、组合逻辑及互连的整段延时。实机若单列 CK→Q，就按路径报告计算一次。这里按固定 derate 演算，真实项目的最差角和系数以有效分析视图为准。

| 算到哪一步 | 慢角 Setup | 快角 Hold |
|---|---|---|
| 发射时钟到达 FF1 | 380 × 1.05 = 399 | 190 × 0.90 = 171 |
| 数据从发射沿传到 FF2/D | 340 × 1.05 = 357 | 100 × 0.90 = 90 |
| 数据实际到达 Arrival | 399 + 357 = **756** | 171 + 90 = **261** |
| 捕获时钟网络延迟 | 300 × 1.00 = 300 | 150 × 1.10 = 165 |
| 数据必须满足的时间 Required | 下一拍 500 + 300 − 库要求 20 − 不确定度 28 = **752** | 当前拍 165 + 库要求 100 + 不确定度 9 = **274** |
| 裕量 Slack | 最晚允许 − 实际 = 752 − 756 = **−4** | 实际 − 最早允许 = 261 − 274 = **−13** |

**先不加任何补偿。** 下一拍最晚 752 ps 要稳定，数据到 756 ps 才来，晚了 4 ps。当前拍旧值必须守到 274 ps，新值在 261 ps 就可能到，早了 13 ps。一个问“来得及吗”，另一个问“走得太早吗”，减法顺序正好相反。

:::conflictlab cppr
原图没有可抵消的公共时钟延迟，Setup 为 −4 ps，Hold 为 −13 ps。后两档假设存在可抵消的公共段，用来练习 CPPR 手算。
:::

**为什么先查数据路径？** 先去掉 derate 对比标称数值。发射时钟 380 ÷ 190 = 2，捕获时钟 300 ÷ 150 = 2，而数据是 340 ÷ 100 = 3.4。数据在两个视图里拉开的比例更大。这个比值只能帮你确定先查哪里。把两份报告逐级对齐，查同一单元的同一条时序弧，再分开看输入边沿、输出负载和线延迟，才能判断是哪个环节变化大。

**原图可以直接加多少 CPPR？** 按题设，没有可用的公共段，所以按 0 ps 算。两条线都从 CLK 出发，不能证明中间共用了一段有延迟的电路。下面专门换一个假设做练习。

假设发射和捕获在分叉前经过同一串时钟缓冲器。慢角公共段占原来两支各 100 ps，快角各 50 ps，已经包含在上表的时钟总延迟中。保持总延迟不变，且共同段的早晚差可全部抵消。

| 检查 | 同一段被算出的早晚差 | 加回后的 Slack |
|---|---|---|
| Setup | 100 × (1.05 − 1.00) = 5 ps | −4 + 5 = **+1 ps** |
| Hold | 50 × (1.10 − 0.90) = 10 ps | −13 + 10 = **−3 ps** |

点选“140 / 70 ps”，再自己算一遍。两项补偿分别为 7 和 14 ps，得到 +3 和 +1 ps。这里改变的是模型里的共同段假设，不能据此承诺改树就能获得相同收益。真实改树会牵动分支延迟、负载、转换时间和其他端点。

#### 5.8.1 Last Common Point · 两路时钟从哪儿开始分开？

取一条 FF1 发数据、FF2 收数据的路径。数据是从 FF1/Q 经过组合逻辑到 FF2/D。现在先把数据线放到一边，**只看时钟怎样到达 FF1/CK 和 FF2/CK**。前者叫发射时钟（Launch），后者叫捕获时钟（Capture）。

两路时钟从同一个源出发，先通过同一批缓冲器，随后各走各的分支。在普通、同源同边沿的树形时钟网络里，沿两条时钟路径从源头开始对照，分开之前最后共同经过的引脚，就是要找的 **Last Common Point（最后公共点）**。两路一起经过的整段叫 Common Path（公共路径）。

:::querylab common
FF1 和 FF2 共用 U0/Z、U1/Z，在 U1/Z 后分开。把捕获端换成 FF3，两路只共同经过 U0/Z。图中只画时钟，未画数据路径。
:::

**跟图做一次。** 先选 FF1 → FF2，用手指从 CLK 顺着两条线走。到 U1/Z 时还在同一个实例的同一个引脚上，此后分别经过 UL/Z 和 UC/Z。现在只把捕获端换成 FF3。FF3 的时钟从 U0/Z 就离开了，最后公共点也跟着变成 U0/Z。**公共点属于这对发射和捕获路径。** 只报一个时钟名，无法给整棵树指定唯一的最后公共点。

| 在报告里找什么 | 回答的问题 | 本图第一对寄存器 |
|---|---|---|
| Common point | 最后共同经过哪只脚？ | U1/Z |
| Common path | 哪一段延迟两路共用？ | CLK 到 U1/Z 的那段 |
| CPPR Adjustment | 工具消除了多少重复的悲观量？ | 需要看早晚延迟和分析条件，单看树形图算不出 |

**为什么要找这个点？** 假设做 Setup 检查时，工具把同一段电路在发射侧按 105 ps 计算，在捕获侧按 95 ps 计算。这样发射晚了、捕获早了，留给数据的时间就凭空少了 10 ps。如果这 10 ps 在当前模型下可以全部消除，原先 −6 ps 的裕量就变成 +4 ps。电路里的信号没有因此跑快，改变的是分析对共用部分的计时方式。

实际设计可能有反相、生成时钟、门控或重汇合。逐行对齐能找到候选点，最后还要核对两侧边沿、分析视图与工具采用的公共点。到[第 22 课实操](/lesson/03-51-innovus-lesson20/#practice)用真实报告区分公共点名称、修正量和最后的 Slack。

参见 [AMD UG906 公共时钟段的计算](https://docs.amd.com/r/en-US/ug906-vivado-design-analysis/Clock-Pessimism-Removal) 和 [Intel Timing Analyzer 指南](https://www.intel.com/programmable/technical-pdfs/683243.pdf#page=17)。

接下来用[第 23 课的三种互卡图](/lesson/03-52-innovus-lesson21/#concept)判断，要查的是数据支路、库单元，还是时钟网络。

#### 5.9 AOCV 怎么看级数和距离？

:::term AOCV | Advanced On-Chip Variation，先进片上变异模型
使用工艺提供的表，根据逻辑深度、物理跨度等条件查早到与晚到系数。A 代表 Advanced。具体表可能只有深度维度，也可以包含距离信息。
:::

下面是为了练习读表而设的数字，不能用于项目签核。先固定跨度，再固定级数，观察变化。

| 条件 | Early | Late | 怎么读 |
|---|---|---|---|
| 2 级、短跨度 | 0.94 | 1.06 | 早晚各偏离 1 约 6% |
| 8 级、短跨度 | 0.97 | 1.03 | 多级的独立随机成分有机会相互抵消，相对裕量收窄 |
| 8 级、长跨度 | 0.95 | 1.05 | 本例对空间差异留出更大的裕量 |

第二行与第一行相比，Late 变小，Early 反而变大。共同点是**两边都靠近 1**。距离通常反映空间范围，定义由工具和表决定。不要把它直接当成绕线总长，也不要写成固定的正比或反比公式。[Synopsys 的 AOCV 技术说明](https://www.synopsys.com/content/dam/synopsys/implementation%26signoff/white-papers/PrimeTime_AdvancedOCV_WP.pdf)分别介绍了深度和距离的作用。

#### 5.10 SOCV 和 POCV 多知道了什么？

:::term SOCV / POCV | Statistical OCV 与 Parametric OCV
两者都用统计信息描述变化。SOCV 强调统计建模，POCV 强调参数化建模。具体库格式、参数和传播算法需要按工具与项目核对。
:::

可以把同一个门在相同负载和输入转换时间下的延迟想成多次测量的结果。平均值 μ 表示中心，标准差 σ 表示这些结果有多分散。用一个对称正态分布练习，μ＝100 ps、σ＝2 ps，取 μ±3σ 得到 94～106 ps。这只说明单个示例的区间，不能据此宣布整颗芯片的良率。

**两级串起来会怎样？** 假设每级的 σ 都是 2 ps。若两级变化独立，总标准差约为 √(2²＋2²)＝2.83 ps。若两级完全同向相关，总标准差就会达到 4 ps。这就是为什么只把每一级的最坏值相加容易失真。

真实分析可以从 LVF 等库数据读取不同时序弧、输入转换时间和输出负载对应的变化信息，再按项目方法传播。具体实现还可能考虑非对称分布。对某条路径，统计结果可能更宽松，也可能更严格。[Cadence 的变异建模白皮书](https://www.cadence.com/en_US/home/resources/white-papers/addressing-process-variation-and-reducing-timing-pessimism-wp.html)给出了 SOCV 和 LVF 的背景。

#### 5.11 把这些概念放回 leon 的实现流程

```tcl
setAnalysisMode -analysisType onChipVariation -cppr both ;# 在这套传统 Innovus 流程中采用 OCV 分析，并对 Setup 和 Hold 请求公共路径修正。
```

| 查什么 | 要找的证据 |
|---|---|
| 本次分析选了什么条件 | 先读活动 View、时钟、库角和 RC 角，分清 Setup 与 Hold |
| 延迟如何变化 | 核实固定 derate、AOCV 表或统计模型的配置、加载日志和实际使用情况 |
| 公共时钟段如何处理 | 找到共享的时钟节点、修正项和最终 Slack |
| 哪一组最紧张 | 接上第 15 课的路径分组，同视图对照 in2out、reg2reg 等组的 WNS 和 TNS |

`onChipVariation` 说明分析方式，`both` 指两类检查。**这一行本身没有提供 1.05、0.95，也不能证明已经加载 AOCV 表或统计库。** Pre-CTS 使用理想时钟时可能还看不到有意义的公共树段。到[第 22 课的跟做实操](/lesson/03-51-innovus-lesson20/#practice)，用传播时钟重新核对。

**一句话复述**　固定 OCV 给指定对象乘系数，AOCV 按条件查表，SOCV / POCV 传播变化信息。CPPR 单独处理公共时钟段的重复悲观，能和这些模型配合使用。

**回到报告**　找到 Launch 和 Capture 使用的时钟边沿，核对 CK→Q、单元和连线延迟，再按检查类型复算 Slack。若完整报告已包含不确定度或 CPPR 修正，直接使用报告给出的 Required 和 Arrival。

### 六、运行时序分析前，必须确认 SDC / MMMC

如果 SDC 或 MMMC 配置错误，工具仍可能生成报告，但报告不一定代表真实设计目标。

- 主时钟是否使用 create_clock 正确定义。
- 时钟周期、波形和 Clock Uncertainty 是否正确。
- 输入 / 输出延迟 input_delay / output_delay 是否完整。
- Generated Clock 是否正确定义。
- False Path / Multicycle Path 是否有设计依据。
- Setup / Hold 是否选择了正确的 Analysis View。
- Liberty、RC Corner、Operating Condition 是否匹配项目要求。

```tcl
# 示例：指定 Setup / Hold Analysis View
# View 名称必须替换成项目 MMMC 中真实存在的名称
# 第 1 行　分别指定启用的 Setup 和 Hold 分析视图。
# 第 2 行　指定 Setup 分析或视图。
# 第 3 行　指定 Hold 分析或视图。
set_analysis_view \
    -setup {func_setup_view} \
    -hold  {func_hold_view}
# 查看当前时序约束 / 分析状态时，使用本机支持的报告命令核对
```

**没有约束就没有可信的时序结论** 如果缺少有效时钟或端口约束，工具可能把路径视为 unconstrained，或者按不完整的约束进行分析。不要把“没有负 Slack”误解为设计时序合格。

#### 6.1 Pre-CTS Timing 的特点

Pre-CTS 阶段还没有真实 Clock Tree。分析通常使用 Ideal Clock 或预估时钟条件，并结合 Early Global Route / 估计寄生参数进行时序评估。

| Pre-CTS 可以做什么 | Pre-CTS 不能证明什么 |
|---|---|
| 检查当前布局的 Setup 趋势 | 不能代表 CTS 后真实 Clock Skew |
| 发现明显的关键路径 | 不能替代 Post-CTS / Post-Route 分析 |
| 比较布局优化前后的 WNS / TNS | 不能作为最终 Hold Signoff |
| 指导 Cell Sizing / Buffering / Placement 调整 | 不能代替最终提取寄生参数后的 Signoff |

#### 6.2 把跨模块预算写成 SDC

先在顶层接口表里查 A 的输出和 B 的输入是否同一条连接。以下两段分别在不同 Block 的约束副本中阅读。假定已定义同源参考时钟 IF_CLK，SDC 时间单位为 ns，每次只取一个存在的端口。先检查端口集合和时钟的实际匹配数量。

```tcl
# A 侧单独加载。演示最大输出延迟，留给顶层与接收侧。
set period_ns 1.0 ;# 本例周期为 1 ns。
set a_share 0.30 ;# A 内部可用 30%。
set outside_a [expr {$period_ns * (1.0 - $a_share)}] ;# 先由 Tcl 算出 0.7，命令需要数值。
set_output_delay -clock [get_clocks IF_CLK] -max $outside_a [get_ports data_o] ;# 对 A 的输出端口声明外部最大预算。
```

```tcl
# B 侧单独加载。演示输入数据相对于参考沿的最晚到达。
set period_ns 1.0 ;# 和顶层接口表使用同一周期。
set b_share 0.30 ;# B 内部可用 30%。
set arrival_b [expr {$period_ns * (1.0 - $b_share)}] ;# 上游加顶层为 0.7 ns。
set_input_delay -clock [get_clocks IF_CLK] -max $arrival_b [get_ports data_i] ;# 在 B 的输入口声明最晚到达。
```

**读回检查。** 在 A 的寄存器到输出报告核对 Required，在 B 的输入到寄存器报告核对 Arrival。按本例假设，A 输出最晚约在 0.30 ns，B 输入最晚约在 0.70 ns。再回顶层看完整路径。若存在时钟偏移、相移或不确定度，要以实际参考沿和报告逐项对账。

上面只演示 Setup 的最大延迟。Hold 另需最早到达、最短互连与接收保持要求来确定 `-min`，输出最小延迟可能是负值。不要把 0.70 原样复制到 Hold，也不要把这两行当成完整 SDC。可对照 [UG903 的输入延迟示例](https://docs.amd.com/r/2023.1-English/ug903-vivado-using-constraints/Use-of-set_input_delay-Command-Options)和 [UG835 的输出延迟定义](https://docs.amd.com/r/2024.2-English/ug835-vivado-tcl-commands/set_output_delay)理解外部时间的含义，项目命令以本机 SDC 帮助为准。

### 七、Timing-driven Placement：时序驱动布局优化

Timing-driven Placement 会结合时序约束、路径 Slack、估计线长和拥塞情况，优先优化对时序影响较大的单元与连接。

#### 7.1 常见优化手段

| 优化方式 | 作用 | 代价 / 风险 |
|---|---|---|
| Cell Sizing | 把关键路径上的弱驱动单元换成更强驱动单元，降低 Cell Delay | 面积和动态功耗可能增加，前级负载也会增加 |
| Buffer Insertion | 将长线或高负载 Net 分段，改善驱动与 slew | 增加 Cell Area、功耗和局部拥塞 |
| Placement Refinement | 移动关键路径单元，缩短关键 Net | 可能影响其他路径和局部密度 |
| Logic Restructuring | 在允许的优化范围内减少逻辑级数 | 可能改变网表结构，需检查等价性与约束 |
| VT Swap | 将关键路径单元换成更快的阈值版本（若库与流程允许） | Leakage Power 可能增加 |

Cell Sizing、Buffer Insertion 和 Placement Refinement 不是免费的优化。每次优化后都要重新检查 WNS / TNS、面积、功耗、DRVs 和拥塞。

:::fig pltiming-p4-optactions.jpg | 图 17-17：Placement 阶段的常见时序优化动作。合理摆放（强相关单元靠近、缩短关键路径线长）、Cell Sizing（提升驱动能力）、Buffer / Repeater（长连线中间插入、降低 RC 延迟）、VT Swap（关键路径用低 VT、非关键路径保留低功耗）、Congestion-aware（避免局部过密导致绕线）；右侧为优化前后时序路径示意（Slack 从 -0.12 ns 提升到 +0.18 ns）。
:::


#### 7.2 Setup 优化与 Hold 修复的区别

- Setup：通常通过缩短数据路径、提高驱动能力、减小负载和改善布局来加速数据。
- Hold：通常通过增加最小路径延迟来修复，例如插入延迟单元 / Buffer 或调整单元尺寸。
- Hold 修复可能影响 Setup，因此两类检查必须一起观察。
- Hold 修复通常在 CTS 后更有依据，因为真实时钟树和 Clock Skew 已经建立。

**Hold 修复阶段提醒** 本课只学习 Hold 原理和 Pre-CTS 初步检查。真实 Hold 修复主要安排在 Post-CTS / Post-Route 阶段；不要在当前阶段盲目批量插入 Delay Buffer。

### 八、实操 · 从 RPT 选一组路径，再找到最差的那一条

#### ① 确认报告与数据库是同一个版本

回到 Place 运行目录。先找 RPT 里的 Summary，再找对应组的详细报告。笔记中的流程为每组保存最差 50 条。目录名、数量和命名都由项目决定。若只有 Summary，无法从汇总值反推出 50 条明细。先核对快照、时间戳、活动分析视图和时钟，再在分析副本重新生成。

:::fig stage3-project-report-timing-console.png | 原项目 Innovus 终端。①确认 report_timing。②找到 -path_group。③确认 -max_paths 的复数拼写。④查 -nworst。⑤用 -view 指定分析视图。
46,5
49,61
47,46
66,56
40,92
:::

:::fig stage3-project-postcts-report-console.png | 真实 timeDesign 选项提示。①本课使用红框最右侧的 -preCTS。②核对 -outDir。③查 -drvReports。④看 -pathReports，另查上方的 -hold。红框中的三个阶段按当前快照选一个。
86,54
28,54
12,36
48,54
:::

以下示例使用传统 Innovus 界面。先读本机帮助，每段单独执行。`timeDesign` 可能更新分析状态，使用独立快照和新的报告目录。当前设计已有对应结果时直接读报告。

```tcl
man report_timing ;# 先核实本机支持的视图、路径组、检查类型和报告列。
man timeDesign ;# 核实本版本 preCTS 默认检查与输出文件。
# timeDesign -preCTS -outDir ./reports/place_review_A ;# 需要重做时才在副本启用，先确认目录没有旧结果。
set view_name func_slow_rcworst ;# 改成已启用的 Setup 视图。
set group_name reg2reg ;# 先复现样本 A 的组，读取存储器时换成项目实际的组名。
report_timing -view $view_name -path_group $group_name -check_type setup -path_type full_clock -nworst 1 -max_paths 50 -net ;# 扩展两端时钟，先覆盖不同终点。
```

`-max_paths 50` 给当前查询设置路径输出上限，不保证得到 50 条负裕量路径。`-nworst 1` 先将每个终点限制为最多一条最差路径。若要研究同一终点的多种走法，可将两个数都改成 10，并明确限制目标终点。取样规则一变，统计也要重算。`timeDesign -preCTS` 后要看实际生成的 Setup 与 DRV 报告，缺项单独查，Hold 需要对应视图。

#### ② 运行一次分组统计，把最差路径变成可复查的名单

实际项目可能在加载 Tauren 环境后提供 `sum_path mem2reg late`。先确认过程存在、组名确实为 mem2reg，且 late 对应目标最大延时分析。检查原过程如何替换数字、处理重复终点、选择时钟与视图、计算分母。没有脚本也能做下面的桌面练习。

:::pathlab families
# trace.tcl · 纯 Tcl 8.5 及以上。只对内置样本计算，不读取或修改设计。
# 记录 run=place_A，view=func_slow_rcworst，group=mem2reg，check=setup，单位 ps。
# 每行是完整起点、终点、Slack。这里每个终点只取最差一条，不混用不同视图。
set rows {} ;# 初始化路径列表。
lappend rows {bank0/Q[0] rd[0]/D -180} ;# 第一条最差。
lappend rows {bank0/Q[1] rd[1]/D -160} ;# 同一读数据总线，位号不同。
lappend rows {bank0/Q[2] chk[2]/D -100} ;# 同一存储器，接收模块改变。
lappend rows {bank1/Q[0] addr[0]/D -170} ;# 另一个存储器，保留编号。
lappend rows {bank1/Q[1] addr[1]/D -80} ;# 较轻的违例也参与汇总。
lappend rows {bank1/Q[2] mux[2]/D -40} ;# 再加一个接收分支。
lappend rows {bank1/Q[3] mux[3]/D 25} ;# 正裕量不抵扣违例。
proc lesson17_pattern {pin} { ;# 只替换方括号中的总线位号。
    return [regsub -all {\[[0-9]+\]} $pin {[*]}] ;# 保留 bank0 和 bank1 这样的实例编号。
} ;# 结束名称归一化。
foreach mode {start end pair} { ;# 分别从起点、终点和组合三个角度统计。
    set stats {} ;# 每个方向重新建表。
    set total 0 ;# 统计本样本中的负裕量之和。
    foreach row $rows { ;# 逐条读取样本。
        lassign $row src dst slack ;# 拆出两个引脚和 Slack。
        if {$slack >= 0} {continue} ;# 跳过通过的路径。
        set a [lesson17_pattern $src] ;# 得到起点模式。
        set b [lesson17_pattern $dst] ;# 得到终点模式。
        set key "$a -> $b" ;# 默认联合分组。
        if {$mode eq "start"} {set key $a} ;# 只看起点。
        if {$mode eq "end"} {set key $b} ;# 只看终点。
        if {![dict exists $stats $key]} {dict set stats $key {0 0 0}} ;# 初始化最差值、负值和与数量。
        lassign [dict get $stats $key] worst sum count ;# 取出旧统计。
        dict set stats $key [list [expr {min($worst,$slack)}] [expr {$sum+$slack}] [expr {$count+1}]] ;# 更新该类。
        set total [expr {$total+$slack}] ;# 所有负数累计作分母。
    } ;# 全部路径处理完毕。
    puts [list $mode sample_sum_ps $total] ;# 标明统计角度及单位。
    set order {} ;# 存储最差值和模式，方便排序。
    dict for {key values} $stats { ;# 遍历每一类。
        lappend order [list [lindex $values 0] $key] ;# 按最差值排序，保留完整名称。
    } ;# 结束建表。
    foreach item [lsort -real -index 0 $order] { ;# 越负越靠前，无违例时不进入循环。
        lassign $item worst key ;# 取出最差值与类别。
        lassign [dict get $stats $key] worst sum count ;# 取出本类全部统计量。
        puts [format {%s  n=%d  worst=%g  sum=%g  share=%.1f%%} $key $count $worst $sum [expr {100.0*$sum/$total}]] ;# 打印样本占比。
    } ;# 结束排序输出。
} ;# 三种角度都输出完毕。
# 复盘时补写实际 Run、报告位置、时钟对、典型端点、根因假设、对照实验及回退条件。
:::

**第一遍按起点。** 7 条记录中有 6 条违例。bank0 的三条加起来是 −440 ps，bank1 的三条为 −290 ps，样本负裕量合计 −730 ps。bank0 占 440 ÷ 730 ≈ 60.3%。正的 25 ps 不参与相抵。

**第二遍按终点，再看组合。** bank0 同时送到 rd 和 chk。rd 两位合计 −340 ps，约占 46.6%。回到原始路径列表，先查最差的 rd[0]，再抽查 rd[1] 和 chk[2]。若只有两条 rd 经过同一个窄通道，就不能把 bank0 所有违例都归因于这个通道。

**保存复盘记录。** 下载上面的 `trace.tcl`。在自己的工作目录，例如 `usrScripts/usr_block_scripts/模块名/`，用独立文件保存每轮版本。Linux 终端进入存放目录后运行下面一行。示例内置数据，不依赖 Innovus，不会自动解析任意格式的 RPT。

```bash
tclsh "trace.tcl"  # 只运行下载的教学样本，核对三种分组与占比。
```

换成自己项目的数据时，按行录入完整起点、终点、统一为 ps 的 Slack，保留花括号，避免 Tcl 把方括号当命令。脚本只把总线位号替换为 `[*]`，保留 bank0 和 bank1。原流程若把所有数字都替换成星号，可能合并不同存储器。归类后的字符串只用于统计，不能直接当作工具的精确对象名。

**统计边界。** 这里每个终点取一条，演示的是样本内最差值和负裕量和。若报告对同一终点列出多条路径，先确认项目要按路径还是按端点统计。即使只取每个端点最差一条，截取的前 50 条也不能代表整组签核 TNS。

#### ③ 按真实引脚复现，必要时补中间点

先从报告原文复制名字。以下是同一套教学名称，实际网表可能要指定存储器的时钟脚、实例或其他合法起点。核对对象集合确实命中且数量符合预期。保留上文的 `view_name`。

```tcl
set group_name mem2reg ;# 仅在该视图已有这个路径组时使用。
set src_pin {bank0/Q[0]} ;# 示例发射引脚，核对本机报告可接受的起点对象。
set dst_pin {rd[0]/D} ;# 取原始完整引脚名，不能把统计模式当成引脚。
report_timing -view $view_name -path_group $group_name -check_type setup -from $src_pin -max_paths 10 -nworst 1 ;# 从同一起点看多个终点。
report_timing -view $view_name -path_group $group_name -check_type setup -to $dst_pin -max_paths 10 -nworst 10 ;# 固定终点，找多条候选路径。
report_timing -view $view_name -path_group $group_name -check_type setup -from $src_pin -to $dst_pin -path_type full_clock -net -max_paths 1 ;# 对照边沿、时钟延时和数据段。
```

如果同一对端点有两条不同走法，核对穿过的 MUX 引脚和跳变方向。确认该脚属于原路径，再给最后一条命令增加 `-through` 和具体引脚。若没有结果，先检查起点类型、层次、模式、例外和分析视图。不要为复现一条路径擅自放宽约束。

#### ④ 按需展开报告列

先看默认输出和 `-net`。本机支持 `-format` 时，可优先按单次查询指定列，避免影响同一会话里的其他报告。下例列名源于笔记，版本可能采用 hpin 或其他名称。先逐项核对本机的合法字段。

```tcl
set cols [list timing_point arc cell fanout load slew incr_delay delay arrival total_derate] ;# 先列出希望查看的字段。
lappend cols net ;# 若版本支持该字段，再加网名，便于对照版图。
# report_timing -format $cols -max_paths 1 ;# 仅在本机支持该选项及所有列名时单独试报一条。
# set report_timing_format $cols ;# 仅当当前流程明确读取此 Tcl 变量时才设置，执行前记录原值。
```

| 看到的列 | 怎样用 |
|---|---|
| timing_point、arc、cell、net | 定位引脚、时序弧、库单元和网名，按名称跳到版图 |
| fanout、load、slew | 判断是负载重、输入边沿慢还是驱动弱，并核对单位 |
| delay、arrival | 对照本段延迟与累计到达时间，避免把累计值重复相加 |
| incr_delay、total_derate | 先确认本版增量项与降额的定义。额外延迟可能已计入 delay，别再加一次或重复乘系数 |

某些版本用 `set_global report_timing_format` 或专用数据库属性。普通 Tcl 的 `set` 成功只能证明变量存在，试报后检查列头才知道是否生效。用完恢复原配置。

### 九、修复 Setup · 先分清优化目标、时钟模型和实际电路

已经定位出慢路径后，先做一轮原约束下的常规优化。如果瓶颈是绕宏、拥塞或高扇出，先按证据处理物理原因。只有在目标路径明确、预算可信且常规优化仍不够时，再考虑临时提高优化优先级或预留余量。

#### ① 为什么从 −20 ps 变成 −120 ps，反而可能有用？

同一条路径本来晚到 20 ps。临时再要求它早到 100 ps，优化器按这个目标衡量就差 120 ps。此刻还没有移动单元或改变真实延迟。给工具更紧的目标，是想让它多投入一些优化资源，实际能追回多少必须做对照。

:::drvlab margin
原始 −20 ps，临时调整 −100 ps 后按目标为 −120 ps。电路提速 40 ps 后按目标为 −80 ps，恢复原约束后为 +20 ps。
:::

**先把“电路提速”选成 0。** 再选 +150 ps，调整后的数字变成 +130 ps，撤掉调整依然是 −20 ps。换成 −200 ps，若优化后带调整的 Slack 也能到 −80 ps，那就实际追回了 140 ps，撤回后为 +120 ps。两种假设的收益不同，不能只看优化结束时的 −80 ps。

这张图演示“原始 Slack 加临时修正”的加法模型。实际工具可能把修正仅用于优化代价，普通 STA 报告不一定显示它。先在**没改电路**的副本上核对工具回显、目标组与同一条路径的报告，再判断调整是否生效。临时加严不会保证工具能多追回相同的时间。

#### ② 方法一 · 用 group_path 确定范围，再调路径组

先从一个已复现的寄存器对开始。下面是传统 Innovus 命令的阅读示例，假定时间单位为 ns，组名 gp1 尚未使用。示例引脚必须在当前设计里存在，发射端从报告确认是合法起点，捕获端用数据输入。两端分别检查匹配数量，不能把空集合交给优化器。

```tcl
report_path_groups ;# 查看已有组，确认命名、重叠和实际成员范围。
reportPathGroupOptions ;# 保存当前选项，记录本轮之前的 effort、weight 和调整值。
set launch_pin [get_pins {dffsc_dout_reg_0_/CP}] ;# 示例发射触发器的时钟脚，按报告核对真实名称。
set capture_pin [get_pins {data_vldff_dffsc_dout_reg_0_/D}] ;# 示例捕获触发器的数据脚。
if {[sizeof_collection $launch_pin] != 1 || [sizeof_collection $capture_pin] != 1} {error "请核对两个引脚"} ;# 有歧义就停止。
group_path -name gp1 -from $launch_pin -to $capture_pin ;# 只对已确认的一对起终点分组。
report_timing -path_group gp1 -check_type setup -path_type full_clock -max_paths 1 ;# 先核实该组实际命中的路径与视图。
```

笔记中把同一批 cell 同时放入 `-from` 与 `-to`，会筛选这两组对象之间所有符合条件的路径，不会按名单顺序自动配对。不要拿相同组名重复创建两种范围。先决定试一对还是试一批。

| 选项 | 它控制什么 | 怎样避免误判 |
|---|---|---|
| effortLevel high | 对该组投入较高优化力度 | 先单独试这一项，检查别组与运行时间 |
| weight 30 | 笔记中的相对权重 | 不代表 30 ps，也不保证提速 30 倍。先查本版本允许范围和生效阶段 |
| slackAdjustment −0.15 | 按加法口径，目标收紧 150 ps | 原始 −20 ps 对应目标 −170 ps |
| slackAdjustment +0.15 | 同一口径下，目标放松 150 ps | 原始 −20 ps 对应目标 +130 ps，正式约束仍未满足 |

```tcl
# 在独立副本中选一项实验。下面以只调余量为例。
setPathGroupOptions gp1 -slackAdjustment -0.10 ;# 时间单位为 ns 时，试加严 100 ps。
reportPathGroupOptions ;# 核对实际修正、优先级和生效状态。
# 在这里按既定流程做一轮优化，另存候选与带调整的报告，再进行恢复。
# setPathGroupOptions gp1 -slackAdjustment 0 ;# 仅当原值确为零时使用，不能一并恢复组成员和权重。
# setPathGroupOptions gp1 -effortLevel high -weight 30 -slackAdjustment -0.15 ;# 原笔记的组合示例，先核实范围，不与上面连跑。
```

实验开始前保留原分组与选项。若项目本来已有修正，恢复到原值。若新建了实验组，正式比较时用候选电路配回原分组、原约束和原优化设置。可对照 [Innovus 19.11 用户指南第 1184 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1184)了解路径组权重与调整。

#### ③ 方法二 · 只针对某个 View 做 Path Adjust

有时只有一个功能慢角特别紧，不想把其他模式也一起改掉。先查本机是否存在下面的命令、能接受哪些起终点、是否支持按视图和检查类型选择，以及当前兼容模式如何处理重复设置。不同界面、版本和工具的同名命令语法可能不同。

```tcl
foreach cmd {set_path_adjust_group set_path_adjust} { ;# 检查本机会话中的命令名称。
    puts [list $cmd [info commands $cmd]] ;# 结果为空时停止，不照抄其他版本的语法。
} ;# 命令可见时继续查本机 man 和项目脚本。
# set_path_adjust_group -name group001 -from $launch_pin -to $capture_pin ;# 仅在支持前述引脚集合时定义目标范围。
# set_path_adjust -0.05 -path_adjust_group group001 -setup -view func_slow_rcworst ;# 按加法口径对该视图的 Setup 试紧 50 ps。
# set_path_adjust 0.05 -path_adjust_group group001 -setup -view func_slow_rcworst ;# 独立的反向对照，放松 50 ps，不与上一条叠加。
```

**怎样确认有效？** 在相同数据库、相同端点下，比较目标视图的全时钟报告与未调整的对照视图，核实是否出现 Path Adjustment 项。按加法口径，−20 ps 经 −50 ps 修正变成 −70 ps。若工具回显、符号或范围不同，先停在这一步核实。移除临时设定要按本版覆盖、累加和删除语义操作。向累加项再加零不会抵消旧值。不要同时启用方法一和方法二去猜是哪项起作用。

#### ④ 方法三 · 先问哪一端的时钟晚了

以同沿单周期寄存器路径为例，数据延时、建立保持要求和其他条件固定。Setup 看捕获减发射，Hold 看发射减捕获。初始 Setup 为 −20 ps，Hold 为 +30 ps。下面的 200 ps 是相对原值的变化，先保持 Setup 不确定度为 80 ps。

:::drvlab clock
仅发射晚 200 ps，Setup 为 −220 ps，Hold 为 +230 ps。仅捕获晚 200 ps，Setup 为 +180 ps，Hold 为 −170 ps。两端同样推迟，差值不变。
:::

**为什么正延迟不能直接理解为放松？** 若捕获时钟晚到，前一级有更多时间送数据，但同沿的新数据也更可能过早覆盖旧值。若同一个时钟整体等量推迟两个端点，这条内部路径的相对时间不变。跨时钟、跨接口和不同 early/late 条件仍要分别看报告。

`set_clock_latency` 用来描述时钟延迟假设。时钟源延迟和网络延迟要分开。普通 DFF 的 Q 是数据输出，不能仅因为它出现在路径起点，就用它当作时钟接收脚。只有在被正确定义为生成时钟源等特定场景下，才另行讨论这个 Q 的时钟角色。Pre-CTS 要核对理想网络延迟模型，CTS 后核对传播延迟，避免重复计入。

#### ⑤ 方法四 · Uncertainty 是要预留的时间

同一条 Setup 路径，原先预留 80 ps，改为 120 ps，额外扣掉的是 40 ps，原来的 −20 ps 变成 −60 ps。切换上图验证。仅设置 `-setup` 时，这个简化例子的 Hold 预算没有改。正式工程应按时钟抖动、阶段余量与项目约定建模。不能通过负不确定度、随意改小 I/O 延迟或删掉检查来做出正裕量。

**在 Innovus 里读这组命令。** 交互式 MMMC 修改需要先核对指定约束模式。SDC 文件由流程加载时另有上下文。下面仅示范修改范围和恢复选择，两条实际更改默认注释。功能模式名、时钟名、单位和对象必须换成项目中确认过的值。

```tcl
set previous_modes [get_interactive_constraint_modes] ;# 记录原交互选择。
puts [all_constraint_modes -active] ;# 查看活动模式，不要一并修改扫描与功能模式。
# set_interactive_constraint_modes {func} ;# 仅在本项目确有名为 func 的目标模式时启用。
# set_clock_latency 0.20 [get_clocks core_clk] ;# 这是指定延迟值的示例，不是给每条路径的 Slack 加 200 ps。
# set_clock_uncertainty -setup 0.12 [get_clocks core_clk] ;# 在另一份实验副本试设 120 ps 的 Setup 不确定度。
# set_interactive_constraint_modes $previous_modes ;# 更改模式选择后要恢复，中途报错也要执行恢复。
```

退出交互模式不会撤销已写入的约束。若已修改模型，按原项目配置重新加载已批准的约束和分析视图，检查是否有残留覆盖。对照 [Setup 的到达与要求时间公式](https://docs.amd.com/r/2021.2-English/ug906-vivado-design-analysis/Setup/Recovery-Relationship)，即可判断变化来自时钟、预算还是数据延时。

#### ⑥ 把实验结果放回正式条件下比较

先保留优化后的电路和布局，给它重新应用原始 SDC、模式、路径组与视图。若直接恢复整个旧数据库，连刚优化的单元也会一起撤回。再以同一端点和同一组比较 A、B，并检查最差路径有没有换人。

```tcl
timeDesign -preCTS -outDir ./reports/B_restored_setup ;# 在已恢复原约束的候选上输出建立时间报告。
timeDesign -preCTS -hold -outDir ./reports/B_restored_hold ;# 已有有效 Hold 视图且版本支持时，记录早期保持风险。
report_timing -path_type full_clock -net -max_paths 10 ;# 看实际时钟和数据延时，再按原端点单独复现。
report_constraint -all_violators ;# 核实仍存在的电气与时序违例，确认项目所需检查已覆盖。
checkPlace ;# 检查插入或移动单元后的合法性。
```

**验收只用原条件。** 另外比较邻级、Hold、面积、功耗、合法性和局部拥塞。若加入新缓冲后本条 Setup 达标，其他路径却新增负裕量，先保留原版和候选做对照，不直接覆盖基线。

### 十、把路径高亮到版图，验证整组是否同因

#### 第一步 · 定位同一条路径

:::fig stage3-project-timing-debug-window.png | 《04 innovus项目》实机截图，点击可放大。①打开 Timing → Debug Timing。②看 Report File(s)。③确认检查类型。④在下方 Path List 对照 Slack、起点、终点。⑤看版图高亮。
32,25
62,29
74,50
61,75
18,34
:::

将本轮报告与生成它的数据库配对。在 Timing Debug 里按版本选择生成或读取兼容的报告，核对 View 和检查类型。只分析本轮时避免追加其他运行结果。选中 Path List 的目标行，启用该行的高亮选项，核对时钟、起终点和 Slack，再放大版图。截图中是时钟阶段的窗口，用来指认操作入口，数值与 bank0 教学样本独立。

笔记中的 `report_timing -path_group reg2reg -nworst 1 -gui` 需要当前版本支持 `-gui`。前面的项目命令提示图没有列出它。没有这个选项时按图打开调试窗口，或对照 [Cadence 路径高亮演示](https://support1.cadence.com/public/docs/content/20517187.html)。普通文本报告若无法导入，可直接从同版数据库生成调试报告。

:::fig stage3-project-clock-path-trace.png | 真实版图中的路径高亮。①先找报告中的发射一侧。②沿长段看中途经过哪些区域。③转折处对照报告的引脚顺序与网名。图中线条是高亮显示，不能仅靠颜色判断违例。
11,66
53,61
88,55
:::

#### 第二步 · 看懂项目脚本的六个字段

`sum_path` 与 `TR_highlight_timing_path` 都是项目封装。先确认当前会话是否加载，若为 Tcl 过程可查形参，再依据项目说明传入真实名字。不要把拍屏中粘连的 `-from` 和 `-to` 当成命令名的一部分。

```tcl
foreach name {sum_path TR_highlight_timing_path} { ;# 检查两个辅助命令，不执行未知过程。
    puts [list $name [info commands $name]] ;# 第二项为空时改走原生报告和 GUI。
    if {[llength [info procs $name]]} {puts [info args $name]} ;# 可见 Tcl 过程才有可查询的形参。
} ;# 若形参仅为 args，还需看帮助或过程里的选项解析。
# sum_path mem2reg late ;# 仅供核对项目示例，先确认组名与 late 的含义。
# TR_highlight_timing_path -from $src_pin -to $dst_pin ;# 仅在项目过程明确支持这些选项时使用。
```

| 项目字段 | 先这样读 | 必须核实 |
|---|---|---|
| TP_Length | 路径关联的物理长度 | 单位、是否按连线段求和、是飞线估长还是布线后实长 |
| Logic_Depth | 按脚本口径排除 Buffer 后的组合逻辑级数 | INV、门控和宏边界是否计入 |
| TP_Depth | 包含缓冲级的总深度 | 若两列只差 Buffer，18 减 12 才能解释为 6 级 Buffer |
| Non_ULVT_Num | 没用 ULVT 的组合单元数 | 查库分类、允许的 Vt、漏电和 Hold 余量，不等于可直接替换数量 |
| To Startpoint Slack | 送到当前发射级的上游裕量 | 回到该级的数据输入查前一级路径，确认视图和最差分支 |
| From Endpoint Slack | 从当前接收级再出发的下游裕量 | 从接收寄存器输出追下一级。若是宏、端口或断开的模式，可能没有对应值 |

#### 第三步 · 用 all_fanin 和 all_fanout 找到受影响的整组路径

**看到一个 D 脚违例，想知道数据从哪来，就从 D 往回追。准备改一个 Q 后面的驱动，想知道还会影响谁，就从 Q 往后追。** 能沿有效时序弧追到的上游或下游范围，常叫逻辑锥。下面用一段小电路练习。箭头始终表示数据传输方向，切换按钮只改变你在查的范围。

:::querylab cones
A/Q 和 B/Q 经二选一 MUX 送到 R/D，A/Q 还有一支经 BUF 送到 S/D。反查 R/D 看来源，顺查 A/Q 看两支。若选择信号固定为 0，B 的数据弧可能被剪掉。
:::

1. **先点“从 R/D 反查”。** A 和 B 是两个候选数据源。选择信号 SEL 也可能是时序起点。图里只展示数据支路，实机看到控制脚时要核对它在当前模式下能否变化。
2. **再点“从 A/Q 顺查”。** 现在能看到 R/D 和 S/D。若 R 这支 Hold 差 15 ps，S 这支 Setup 只剩 8 ps，给分叉前的公共段增加 20 ps，假定两个角都增加同样延时，S 的 Setup 会降到 −12 ps。先评估只在通往 R 的分支补延时，再对两个角重新出报告。
3. **最后点“固定 SEL=0”。** 这时只选 A，B 那条数据弧可能被常量分析挡住。B 的物理连线还在。查到的对象变少，先问分析条件改了什么。

**两种常用查法别混在一起。** 对同一只寄存器 R，查 R/D 和 R/Q 是看它的前一级、后一级。想复核同一条 A→R 路径，就分别查 R/D 和 A/Q，再对照路径报告。不能把 R/D 到 R/Q 当成一段普通组合逻辑穿过去。

#### 先学会读参数，再复制命令

下面以 [Cadence Innovus Stylus Common UI 23.13 命令参考](https://studylib.net/doc/28421573/invs-stylus-tcr) 的 all_connected、all_fanin、all_fanout 为准。这两个追踪命令返回对象集合。查一条具体路径的延时和 Slack 要用 report_timing。

| 想知道什么 | 往上游查 all_fanin | 往下游查 all_fanout |
|---|---|---|
| 从哪儿开始查 | `-to` 指定目标，例如 R/D | `-from` 指定源，例如 A/Q |
| 只看时序边界 | `-startpoints_only` 查有效起点 | `-endpoints_only` 查有效终点 |
| 先查附近几级 | `-levels 3` 向前追三层门 | `-levels 3` 向后追三层门 |
| 按时序图的延时弧限制深度 | `-pin_levels 2` 向前追两条弧的范围 | `-pin_levels 2` 向后追两条弧的范围 |
| 要实例还是引脚 | `-only_cells` 返回实例 | 同左，实例数不等于接收脚数 |
| 想看到模块边界 | `-hpin` 在结果中保留层次引脚 | 同左，不能据此计算新增门数 |
| 固定分析条件 | `-view func_ss` 指定设计已有的分析视图 | 同左，两次对比时固定其余条件 |
| 查看默认遍历在哪被挡住 | `-trace_through` 按类别放开遍历 | 同左，只影响这次查询 |
| 先核对本机选项 | `all_fanin -help` | `all_fanout -help` |

`-levels` 与 `-pin_levels` 二选一。沿 Q → BUF/A → BUF/Y → D，既有线网连接，也有单元内部的输入到输出弧。一级门不等于一条延时弧，不能靠数斜杠、数引脚或乘固定倍数换算。指定对象时优先用明确的 Pin 或 Port 集合。手里只有 Net 时，先找出驱动脚和接收脚，按问题选一端。不同 UI 对直接传 Net 的支持需查帮助。

#### 上机 1 · 从一个小范围开始

下面四段按顺序在同一个 Innovus 会话里练习。把 A、R、S、BUF 和 MUX 换成实际层次名。先从已有时序报告里选一条真实路径，核对它属于哪个视图。若你的对象叫 u_core/u_reg_0/D，替换第一行中的 R/D 即可。

```tcl
set dst [get_pins {R/D}] ;# 从接收寄存器的数据输入脚向前追。
set src [get_pins {A/Q}] ;# 从发射寄存器的数据输出脚向后追。
if {[sizeof_collection $dst] != 1} {error "请核对 R 的接收脚"} ;# 空集或多匹配时停止。
if {[sizeof_collection $src] != 1} {error "请核对 A 的输出脚"} ;# 避免一次展开多个逻辑锥。
set view_name func_ss ;# 替换为当前工程已加载并可分析的视图名。
set upstream [all_fanin -to $dst -levels 3 -view $view_name] ;# 按门级向前查看三层范围内的对象。
puts [get_object_name $upstream] ;# 先看实际引脚名，找到离 D 最近的门。
set by_arc [all_fanin -to $dst -pin_levels 2 -view $view_name] ;# 独立按延时弧重查同一目标。
puts [get_object_name $by_arc] ;# 比较两次在哪里停下，不要求数量相等。
set near [all_fanout -from $src -levels 1 -only_cells -view $view_name] ;# 向下看附近实例。
puts [get_object_name $near] ;# 回原理图确认它们分别承担复用还是缓冲。
```

**查直接连接时，换一个问题。** `-levels 1` 限制门级范围，返回集合里的对象不一定都是直接接收脚。现在只想数 A/Q 这根网上接了几个负载。对照[第 15 课的直接扇出](/lesson/03-44-innovus-lesson13/#concept)，逐个分清驱动和接收角色。

```tcl
set wire [get_nets -of_objects $src] ;# 找到 A/Q 所属的那根网。
if {[sizeof_collection $wire] != 1} {error "先核对网名与层次"} ;# 本练习只分析单根网。
set contacts [all_connected -leaf $wire] ;# 列出扁平连接点，包含驱动和接收对象。
puts [get_object_name $contacts] ;# 对照方向逐个辨认，不能把集合大小当成负载数。
```

图中 A/Q 所在网有 A/Q、MUX/I0、BUF/A 三个连接点。A/Q 是驱动，另外两个是接收脚，直接扇出为 2。时序终点 R/D、S/D 也恰好有两个，但**名字完全不同**。多驱动、双向端口、层次连接要查方向和模式，不能统一用总数减一。

#### 上机 2 · 看端点，再回到最差路径

```tcl
set starts [all_fanin -to $dst -levels 8 -startpoints_only -view $view_name] ;# 只取八级范围内追到的合法起点。
set ends [all_fanout -from $src -levels 8 -endpoints_only -view $view_name] ;# 只取相同门级范围内的合法终点。
puts [list starts [sizeof_collection $starts] [get_object_name $starts]] ;# 将上游数量和名称一起打印。
puts [list ends [sizeof_collection $ends] [get_object_name $ends]] ;# 分别核对 R 和另一只寄存器 S。
set boundary [all_fanout -from $src -levels 3 -hpin -view $view_name] ;# 查看经过模块边界时的层次脚。
puts [get_object_name $boundary] ;# 设计已展平时不一定有额外层次脚。
report_timing -to $dst -view $view_name -path_type full_clock -max_paths 3 ;# 在同一视图核对发射点、捕获点与实际裕量。
```

**换一种问法 · 同一只寄存器的前后级分别是谁？** 保留上一步的 R/D，这次把顺查起点换成 R 自己的 Q。两份名单属于相邻的两段时序路径。

```tcl
set r_out [get_pins {R/Q}] ;# 与前面的 R/D 配对，确认是同一只寄存器。
if {[sizeof_collection $r_out] != 1} {error "请核对 R 的输出脚"} ;# 确认库中实际使用的输出名称。
set after_r [all_fanout -from $r_out -levels 8 -endpoints_only -view $view_name] ;# 查 R 再发射后，数据会送往哪里。
puts [list before_R [get_object_name $starts] after_R [get_object_name $after_r]] ;# 将前后两级分开记录。
```

八级是本次搜索上限。要找更远的起点，在可控的小逻辑锥里增大深度或去掉深度限制。工具报告的起点可能是输入端口或与发射寄存器相关的合法起点，具体脚名以实际集合和完整时钟报告为准。图里的 Q 表示数据流出的位置。集合没有按 Slack 从差到好排序的保证，也不代表每对起终点之间都存在有效路径。

#### 上机 3 · 为什么换了一个 View 就少了一支？

先确认两次用的是同一组对象和搜索深度，然后对照模式、MUX 选择脚和禁用弧。以下只改变查询允许穿过的弧，不改约束。

```tcl
set probe [all_fanin -to $dst -levels 8 -startpoints_only -view $view_name -trace_through case_disable] ;# 试着穿过被 case 分析禁用的弧。
set found [remove_from_collection $probe $starts] ;# 与上一步同视图、同深度的默认结果求差。
puts [get_object_name $found] ;# 核对多出来的是哪个起点，再对照 MUX 的选择信号。
```

| 遍历选项 | 何时用 |
|---|---|
| case_disable | 怀疑模式常量让 MUX 少了一路时，检查 case 分析禁用的弧 |
| user_disable | 排查显式 set_disable_timing 禁用的弧 |
| clocks | 检查施加时钟约束的边界，见[第 19 课](/lesson/03-48-innovus-lesson17/#practice) |
| loop_snipped | 23.13 可检查为处理环路而被截断的弧，旧版本先查帮助 |
| all | 在局部做宽范围对照。查到的新连接仍要按原模式验证 |

**判读结果。** 若补回 B 相关起点，检查该模式下 SEL 的 case 值以及对应弧。若仍为空，复核连接、深度、起点定义和其他禁用原因。`-trace_through` 控制允许经过哪类弧，和 `report_timing -through` 指定路径必须经过某一点的用途不同。不要为了让两份结果一样就删除约束。

**回到正在排查的 bank0 案例。** 把 R 换成 rd 的接收位，把 S 换成 chk 分支。先看最差位，再抽一位相邻位验证是否共用同一个驱动，最后回版图查实际走线。

| 追踪对象 | 版图上要找的证据 | 证据成立后试什么 |
|---|---|---|
| bank0 → rd 的两个位 | 是否都绕过同一个 SRAM 角，Net Delay 都偏大 | 在副本试改接收寄存器分布或宏脚朝向，复查同组其他位 |
| bank0 → chk 分支 | 是否走短线却经过多级译码 | 若 Cell Delay 集中，先查该逻辑锥，不强行跟着 rd 搬 |
| 共享驱动的其他负载 | 最远分支、负载、电源域和拥塞区 | 评估分担负载时其他分支的最小和最大延迟 |
| 紧邻前后级 | 前一级和后一级是否还留有时间 | 若接收寄存器后面只余 15 ps，移动后多花 30 ps，下一级就差 15 ps |

**回到第 16 课。** 对密度图中散落的单元也可用同一思路。沿 Fanin / Fanout 找它在服务哪个模块。若热点框内根本没有连接端点，还要查穿越线，不能只检查框内单元。

**提交一条可复查的结论。** 例如“bank0 到 rd 的两位都从宏右上角绕行。先试移动接收端，保留 chk 分支作对照。比较同一 Run 起点上的两版路径、整组 WNS/TNS、邻级 Setup/Hold、DRV 与拥塞。若只是把负裕量推给下一级，则回退。” 到[第 18 课](/lesson/03-47-innovus-lesson16/#practice)再汇总这次试验的代价。

### 十一、常见问题与排查

**补充练习 · 一组只有几条违例，另一组上千条，先查哪一组？**

:::reviewlab groups
独立教学例题，单位 ps。reg2out 最差为 −475 ps，只有 4 个违例计数。reg2reg 最差为 −223 ps，却有 1,158 个违例计数。
:::

**先点 reg2out，再点 reg2reg。** 上面这组可切换的数字是单独设计的练习，单位为 ps，不是从模糊原图恢复的实测值。reg2out 只有 4 个违例计数，却差到 475 ps，应先核对接口预算和参考时钟。reg2reg 单条没那么差，累计负裕量却达 12,443 ps。把这些路径按共同端点、逻辑层次和总线位归类，比从第 1 条读到第 1,158 条更容易找到共同原因。


| 现象 | 可能原因 | 排查方向 |
|---|---|---|
| 没有负 Slack，但设计仍然异常 | 时钟 / SDC 缺失，路径未被约束 | 检查 unconstrained endpoints、Clock、Input / Output Delay |
| WNS 很差但 TNS 不大 | 少数路径特别差 | 先定位最差路径，检查单点逻辑 / 长 Net |
| WNS 略差但 TNS 很大 | 大量路径都有轻微负 Slack | 检查路径组、全局拥塞和系统性约束问题 |
| Cell Delay 占主导 | 逻辑级数多、驱动弱、slew 差 | 检查 Cell Size、Logic Depth、Fanout 和库单元 |
| Net Delay 占主导 | 长线、拥塞、高负载、跨宏连接 | 检查 Placement、Congestion、Channel 和可用金属层 |
| Pre-CTS Hold 报告有很多负 Slack | Ideal Clock / 估算 Clock 条件导致的初步结果 | 记录但不要当作最终 Hold Signoff；等待 CTS 后重新分析 |
| 优化后 WNS 改善但面积变大 | 插入 Buffer / Cell Upsize | 同时比较面积、功耗、DRVs 和拥塞 |
| 优化后时序反而变差 | 单元移动导致其他路径退化或拥塞变化 | 检查 Slack Jump、物理更新、早期布线与初始布局 |

:::lab 上机练一遍
1. 确认当前设计的 SDC、MMMC、Clock、Input / Output Delay 已加载。
2. 运行 getPlaceMode / getOptMode，记录当前 Placement / Optimization 设置。
3. 保存 preCTS_timing_baseline.enc。
4. 运行 timeDesign -preCTS -outDir，生成 Setup Timing Summary。
5. 运行 report_timing -net，记录最差路径的 Startpoint、Endpoint、Path Group 和 Slack。
6. 判断该路径主要由 Cell Delay 还是 Net Delay 主导。
7. 在本机支持的前提下运行 Pre-CTS Hold 初步分析，记录它与 Setup 报告的区别。
8. 在测试副本中选择一种优化方法，执行增量 Placement 或项目规定的 Pre-CTS 优化。
9. 重新运行 timeDesign -preCTS，对比 WNS、TNS、Violating Paths、面积和拥塞。
10. 保存优化后的数据库、Timing Report、Log 和关键路径截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 把同沿 Hold 当成下一拍的检查
先圈出报告的两个参考沿。若都是第 0 拍，把下一拍从 1000 ps 推到 1050 ps，当前沿的到达时间仍然没动。异相或派生时钟要另看实际边沿关系。
:::

:::pitfall 看到 OCV 就只记「要乘系数」，不理解为什么
**现象**：记住了算例中的 derate 1.05，但说不清为什么需要，也不知道 OCV/AOCV/SOCV 有什么区别。

**复盘两个问题**：当前分析视图采用哪种变异模型？报告中的共享时钟路径悲观量如何校正？把两项单独记入报告记录。
:::

:::pitfall WNS 改善就以为所有路径都改善
同一视图、相同统计规则下，上一轮两个端点各差 50 ps，这一轮十个端点各差 20 ps。WNS 从 −50 ps 改善到 −20 ps，TNS 却从 −100 ps 变为 −200 ps。

逐组列出新增和消失的违例，先找是否共用一个驱动、时钟或物理区域。TNS 的绝对数值不能单独决定是否重做 Floorplan。
:::

:::pitfall 同一对起终点，为什么报出另一条路径？
先核对快照、时钟边沿、视图和例外。若中间有多条走法，再按原报告的真实中间脚加 `-through`，同时比较中间引脚顺序和跳变方向。
:::

:::quiz
D 已经变成 1，为什么 Q 仍是 0？|先看有效沿是否到达、D 是否满足稳定窗口和控制脚状态。采样后还要经过 CK 到 Q 的传播延迟。
FF1 和 FF2 在 U1/Z 分开，换成 FF1 和 FF3 后还一定是 U1/Z 吗？|不一定。要看新的两条时钟路径。图中 FF3 在 U0/Z 就已分开。
Common point 和 CPPR Adjustment 分别回答什么？|前者给出两条时钟路径最后共用的位置，后者给出本次分析修正的时间量。
想查谁能把数据送到 D，用哪个方向？|用 all_fanin -to 指定 D。只要有效起点时加 -startpoints_only，查看中间门时去掉它。
怎样判断一只共享驱动加延时会影响哪些分支？|从输出用 all_fanout -from 配合 -endpoints_only 查下游，再对各支分别报告 Setup 和 Hold。
限制八级后没看到远端寄存器，能断定它没连吗？|不能。检查深度、视图、起止对象和禁用弧，再用网表连接核对。
-levels 和 -pin_levels 可以同时指定吗？|本课采用的 Stylus 命令中二者互斥，前者按门级，后者按延时弧。
让查询穿过 case 禁用弧后多出一个起点，是否必须修它？|先核对所选模式和该弧被禁用的原因。扩大遍历只帮助诊断，不能据此认定存在有效的负裕量路径。
周期 1 ns，读出弧 800 ps，寄存器 Setup 40 ps，不确定度 50 ps，宏外还能花多少？|只剩 110 ps。若外部逻辑与线实际用 150 ps，读 Setup 为 −40 ps。
写侧最早到 75 ps，SRAM 需要旧值保持到 95 ps，应该减掉读出的 800 ps 吗？|不用。写 Hold 是 75 − 95 = −20 ps，读出弧属于另一个方向。
同一条路径为什么可能 Setup 和 Hold 都违例？|慢角看新值在下一拍前是否来得及，快角看它会不会过早破坏当前拍的旧值。两个工况检查的边界不同。
慢角公共段 100 ps、快角 50 ps，按算例 CPPR 修正后两项是多少？|Setup 加 5 ps 从 −4 变 +1，Hold 加 10 ps 从 −13 变 −3。实际报告已修正时不重复相加。
340 ÷ 100 得到 3.4，能据此认定某一颗单元有问题吗？|不能。要分开检查时序弧、负载、输入边沿和互连延迟，找出差值由哪一级贡献。
reg2reg 和 ram_in 被框出来，哪组 WNS 最差？|本图中 in2out 约 −495 ps，比 ram_in 的 −454 ps 更差。比较影响范围还要查 TNS 与违例端点。
组合延时 1,120 ps，分为 920 和 200 ps，单级预算 850 ps，能通过吗？|第一段仍差 70 ps。要改切点，并确认流水级改变后的功能、控制和数据对齐。
统计报告的两行相减与 Slack 相差 6.2 ps，第一步做什么？|先核对视图、表头、单位和统计设置。如果 Slack 单独统计，不能直接把两个统计边界相减当成最终值。
原始裕量 −20 ps，临时收紧 100 ps 后优化到 −80 ps，撤掉调整预计是多少？|同一路径、其他条件不变时预计 +20 ps。要回到原约束重跑，核实最差路径是否换了。
两个时钟端点都推迟 200 ps，内部同沿路径一定改善吗？|等量延后时相对偏差不变。若只推迟捕获端，Setup 变宽松，Hold 会变紧。
只有 3 个接收脚却出现 Max Cap 违例，先查什么？|分开看引脚电容与互连电容，再核对驱动端适用上限和单位。长线或大输入脚都可能使小扇出网络超标。
发射延时 120 ps，捕获延时 80 ps，两者相对变化给单周期 Setup 带来什么影响？|捕获减发射为 −40 ps，其余不变时少了 40 ps 的建立余量。
一组最差 50 条能用来算全设计 TNS 吗？|不能。它是截取样本，还要核对端点去重、组和视图口径。
bank0 的负裕量和为 −440 ps，样本总和 −730 ps，占多少？|约 60.3%。这是本样本的贡献，不能直接外推到其他组。
看到很多 Buffer，能断定是长线吗？|还要排查大扇出、驱动、电气规则和其他优化插入，结合物理长度与单级延时判断。
最差 −180 ps 的一半为 −90 ps，−80 ps 的一类是否可以永久跳过？|不能。还要看累计影响、关键接口、其他分析视图和最终验收要求。
为什么复现时要同时关注 -max_paths 和 -nworst？|前者限制输出规模，后者控制每个终点的候选条数。先广查终点，再对指定终点深查。
读 SRAM 的输出进寄存器，和寄存器把地址送进 SRAM，分别查哪组？|若项目单独建组，前者查 mem2reg，后者查 reg2mem。再核实具体引脚和视图。
reg2out 只有 4 个违例计数，但 WNS 比其他组差很多，可以因为 effort 低就跳过吗？|先查时钟、外部预算和端点。优化力度不能改变接口要求。
A 用 400 ps，B 用 300 ps，周期 1,000 ps，顶层和两侧外部预算各是多少？|顶层 300 ps。A 的外部预算 600 ps，B 输入最晚到达 700 ps。两者都含顶层段。
能直接把 0.7 ns 最大延迟拿来约束 Hold 吗？|不能。要根据最早到达、最短互连、参考时钟和接收保持要求分别定最小延迟。
CK 在 100 ps 上升，D 已满足稳定要求，CK→Q 为 80 ps，Q 何时反映新值？|约 180 ps。触发器在沿上采样，输出还要经过传播延迟。
本课的 Tdata 从哪算到哪？|从 FF1 的 Q 到 FF2 的 D。包含组合逻辑和连线，另算且只算一次 FF1 的 CK→Q。
数据最晚到达 1080 ps，要求 1050 ps，Setup Slack 是多少？|1050 − 1080 ＝ −30 ps。新值晚了 30 ps。
新值最早在 170 ps 到达，旧值要保持到 180 ps，Hold Slack 是多少？|170 − 180 ＝ −10 ps。新值提前 10 ps 改变了输入。
截图中 all 的 WNS 为 −0.004 ns，差多少 ps，先找哪一组？|约 4 ps。先查 func_slow_rcworst 视图下的 reg2reg 组。
WNS 和 TNS 都是 −0.004 ns，能推断只有一个违例吗？|不能。Violating Paths 为 2，应调高精度核对原始负裕量和统计口径。
in2out 显示 N/A，能写成 0 个违例吗？|不能。先确认是否存在直通路径，检查分组、端口约束、例外和覆盖率。
分组相加比 all 多 475，能直接说重复了 475 条路径吗？|不能。先核对分组重叠和汇总口径，差值不等于已确认的重复路径数量。
Setup 最担心捕获时钟早到还是晚到？|在其他条件相同的常规单周期检查里，捕获时钟早到会缩短可用时间。
公共段晚到 105 ps、早到 95 ps，已计入修正的 Slack 是 +4 ps，还要再加多少？|加 0 ps。10 ps 修正已经包含在最终结果里。
AOCV 深度增加后，Early 从 0.94 变为 0.97，为什么系数变大反而更宽松？|它更接近 1，额外提前量从 6% 降为 3%。具体数值由表决定。
两级延迟的标准差各为 2 ps，总标准差一定是 4 ps 吗？|取决于相关性。独立时约 2.83 ps，完全正相关时才为 4 ps。
看到 onChipVariation 和 cppr both 就能断言已启用统计模型吗？|不能。还要检查活动视图、统计库加载和实际分析报告。
移位路径最早到达 62 ps，要求 70 ps，保持裕量为多少？|62−70＝−8 ps。数据到了太早，先查新链端点与时钟关系。
降低移位频率能保证修好同沿 Hold 吗？|不能。同沿保持主要看最短路径和两端有效时钟沿的相对到达。
:::

:::check
- 能说明扫描链线长改善和保持时序通过需要两份不同的证据。
- 能解释 Setup 和 Hold 分别保护哪一拍的数据
- 能用实际边沿解释为什么单纯降频通常修不好同沿 Hold
- 能解释 Pre-CTS Hold 为什么可以初查，以及 Post-CTS 为什么要复验
- 能区分 WNS 与 TNS 各自的作用，会一起看判断工作量
- 能区分 OCV / AOCV / SOCV 与 CPPR 的职责（进阶）
- 能解释为什么统一 derate 对长路径不公平
- 会说清 CPPR 去掉的是哪部分重复悲观
- 会用 report_timing 的 -from / -to / -through 精确复现路径
:::

### 上机补充：用真实 Optimization 窗口验证一项 Pre-CTS DRV

:::fig stage3-project-prects-drv.png | 《04 innovus项目》原始 Innovus Optimization 窗口。①打开 ECO 相关入口。②核对 Design Stage 为 Pre-CTS。③检查 Max Cap、Max Tran、Max Fanout 的选择。④执行前确认在试验副本。
26,6
31,23
34,57
22,82
:::

**步骤 1**　从第 16 课的候选数据库导出同视图的 Setup、早期 Hold 与 DRV 报告。选一条 Max Transition 或 Max Cap 违规，记录 Net、驱动单元、当前值与单位，以及报告所用分析视图和时钟状态。

**步骤 2**　查看 Net 长度、分支负载和现有驱动。题设 A 为长连线、驱动裕量正常，可单独测试中继 Buffer。题设 B 为短线、多负载且驱动过弱，可在项目允许的等效单元里测试升一档。电容、扇出、时序和功耗一起记录。库名、驱动档位和修复选项按项目确认。

**步骤 3**　核对图里的勾选状态。Max Cap 和 Max Tran 已选，Max Fanout 这一项没有勾选。要查三项就逐项核对本轮设置和输出报告，窗口里有这个选项不代表本轮检查了它。

**步骤 4**　确定项目采用哪种流程。集成式 `place_opt_design` 已包含布局优化，先看日志确认跑了哪些步骤。分步流程可以在另存的 Place 副本上测试下面的 Pre-CTS 优化。保留输入版本，另存候选，比较相同视图下的时序、DRV、面积和拥塞。

```tcl
checkPlace ;# 先确认当前候选的布局合法性。
report_constraint -all_violators ;# 记录优化前的违例，另存日志供对照。
# optDesign -preCTS ;# 分步流程确认版本与选项后在副本中执行，会改变数据库。
# timeDesign -preCTS ;# 优化后用同一分析视图重报 Setup，另按项目流程跑早期 Hold 和 DRV。
```

如果全局优化后只剩同一组路径异常，就进入下一节做小范围试验。若主要问题是宏之间的通道被挤满，先回[第 16 课](/lesson/03-45-innovus-lesson14/#practice)定位绕线需求和可用容量。

**验收**　教学例题中，A 的 Max Tran 从 145 ps 降到 92 ps，题设上限 110 ps，但最小延迟视图的 Hold Slack 从 +12 ps 变为 −4 ps。记录早期 Hold 风险并按项目决定回退或继续比较。即使使用 ideal clock，短数据路径、时序约束或时钟不确定度也可能产生负的早期 Hold Slack；实际时钟树建成后须重新判读。参见 [Cadence Innovus 19.11 用户指南 · Post-CTS Timing](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=108)。
