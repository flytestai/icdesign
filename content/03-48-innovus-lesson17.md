---
id: 03-48-innovus-lesson17
no: 51
stage: 3
title: 第 19 课时｜CTS 基础与时钟树结构
en: Lesson 19: CTS Basics and Clock Tree Structure
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从 24 个时钟接收脚看懂三级缓冲树。沿一条数据路径权衡延迟、偏斜与公共主干，检查 Setup 和 Hold。
---

## 第 19 课时｜CTS 基础与时钟树结构 {#l19}

:::note 本课实训
- 主任务（建议实操 15–25 分钟）：时钟树入门。
- 交付：标出 Root、Sink，区分 Skew 与 Latency。
- 跟做范围：树拓扑扩展可在课后读。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 27–46 行**　由 Buffer、ICG、反相器选择画出 Root、Trunk、Leaf、Sink。用库与报告确认目标时钟、传播状态、Skew 和 Insertion Delay 的区别。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 同一个时钟发出去，为什么两个寄存器听到的时间不同？
时钟从入口沿主干走到分支，再到寄存器的 CK 脚。每条线和每级缓冲都要花时间。到一个点花了多久叫延迟，两个点相差多久叫偏斜。
:::

:::goal 从根走到两个时钟脚，算出这一对寄存器的偏斜。
:::

### 一、为什么需要 CTS？

> **一句话说清这一课**：CTS（时钟树综合）就是给时钟**修一套送水管道**——让时钟信号从入口出发，经过分级缓冲，**尽量同时**送到每个寄存器的 CK 脚，同时别让管道太费电、占太多地。

打个比方：一个小区几百户都要用水，水厂不可能拉一根细管子直接接所有水龙头——水压会掉、流速会慢。于是要建「主干管 → 支管 → 入户管」的分级管网，让每家水龙头的水压和出水时间尽量一致。CTS 干的就是这件事，只不过送的是时钟节拍。

**先看一只寄存器。** D 是要存的值，CK 决定采样时刻，Q 输出存住的那一位。以普通上升沿 DFF 为例，D 在有效沿前后要稳定，时钟到后还要经过 CK→Q 延迟，Q 才可能改变。两次有效沿之间即使 D 再变，Q 也保持原值，除非异步置位或复位生效。同步复位要等有效沿。[回看第 17 课的采样窗口](/lesson/03-46-innovus-lesson15/#concept)

**再看节拍。** 0 → 1 是上升沿，1 → 0 是下降沿。相邻两个上升沿相隔 10 ns，频率就是 1 ÷ 10 ns ＝ 100 MHz。同一时钟域的寄存器按约定的有效沿采样，各自的 CK 收到这一拍的时刻却可能有差别。

:::querylab treelevels
直连时一个输出带 24 个 CK。分级后 1、2、8 个缓冲器分三层，末级每个带 3 个 CK。换成 8 点和 4 点时都可用 1、2、4 个缓冲器，仍为三级。
:::

**先切到“分级 24 点”。** 橙色入口现在只需驱动第一个缓冲器。三角形是 Buffer，右边每个绿色小条代表一个 CK。每一级负责一部分负载，能改善边沿，也会引入自身延迟、功耗和面积。CTS（Clock Tree Synthesis，时钟树综合）要选驱动单元、定位置、分支和分配负载，让各端时钟在合适的时间到达，同时满足转换时间、电容和扇出等限制。

**再切到“分级 8 点”。** 从入口到任一 CK，手指经过 3 个三角形，所以这一支有 3 级。全图却有 1 ＋ 2 ＋ 4 ＝ 7 个缓冲器。切到“分级 4 点”，改的是每个末级带几个 CK。**数层级看一条支路，数单元看整棵树，数接收点看 CK。** 导线分叉没有新增驱动级。真实树可能各支深度不同，报告是否计入反相器、门控或起始单元，要核对列定义。

#### 怎样判断这棵树建得好？

假设 FF1 把数据送到 FF2。先沿着时钟分别走到两个 CK，再回到这条数据路径。评估 CTS（时钟树综合）时，可以依次问三个问题。

| 看哪里 | 希望看到什么 | 什么时候需要停下来想一想 |
|---|---|---|
| **一个接收点** | Latency 合理，少绕路、少几级不必要的缓冲 | 换大驱动虽能缩短本级延迟，却可能增加上一级负载、功耗和拥塞 |
| **一对传数据的接收点** | 两端在约定边沿附近到达，Setup 和 Hold 都够用 | 有意保留一些偏斜可能改善时序。分频或移相产生的合法相位差要保留，异步时钟不强求对齐 |
| **两条时钟支路** | 在布局允许时共享合理的主干，减少分叉后各自受变化影响的部分 | 多走一圈或串几个公共 Buffer 也能让公共段变长，却未必能改善到达差 |

**记住这一句**：看一个接收点问「到得早不早」，看一对接收点问「到得齐不齐」，看两条支路问「有没有共享主干」。

**先试着做个选择。** 如果两边同时晚到 20 ps，偏斜不变。如果只让 FF2 晚到 20 ps，FF1 → FF2 的建立余量增加，保持余量却会减少。看结果时要对照实际数据方向、相邻路径和各个视图。[第 28 课用同一对寄存器检查公共路径](/lesson/03-57-innovus-lesson26/#concept) · [Cadence CCOpt 建树与 Useful Skew](https://support1.cadence.com/public/docs/content/20485809.html)

| 阶段 | 时钟网络状态 | 主要关注 |
|---|---|---|
| Placement / Pre-CTS | 可采用 Ideal Clock，ECF 可提前建初步树并标注延迟 | 数据路径、布局、预估时序 |
| CTS / CCOpt | 插入 Clock Buffer / Inverter，形成实际时钟树 | Insertion Delay、Skew、Transition、Clock Tree Area |
| Post-CTS Optimization | 基于 Propagated Clock 优化 Setup / Hold 与 DRV | 真实时钟到达时间、Skew、Setup / Hold |
| Route / Post-Route | 时钟与数据网络进一步详细布线并提取寄生 | 实际 RC、SI、DRC、最终时序 |

### 二、时钟树的基本结构：Source、Root、Branch、Sink

:::term Clock Sink | 时钟接收点
回到上图的四点树。入口是 Root，共享主干是 Trunk，末级输出到 CK 的绿色连接叫 Leaf，CK 引脚本身才是 Sink。哪些接收点参与平衡由时钟定义和分组决定。
:::

| 术语 | 含义 | 常见对象 |
|---|---|---|
| Clock Source | 时钟输入源或时钟产生端 | 顶层 clock port、PLL / divider 输出 |
| Clock Root | CTS 时钟树追踪的根节点 / Root Pin | CCOpt clock tree source pin |
| Clock Buffer / Inverter | 逐级驱动、分配和调整时钟延迟的单元 | 专用 CLKBUF、CLKINV |
| Clock Branch | 从上一级节点分出的时钟分支 | Top / Trunk / Leaf 网络分支 |
| Clock Gate | 根据使能条件允许或阻断时钟脉冲的门控单元 | ICG / Clock Gating Cell |
| Clock Sink | 需要接收时钟的终端时钟 Pin | DFF / Latch CK、Macro Clock Pin |

一个时钟树可以有多个时钟、多个 Generated Clock、多个 Clock Gate 和多个 Skew Group。CTS 需要根据 SDC 和时钟逻辑结构识别哪些 Pin 属于 Clock Tree Graph，哪些是需要平衡的 Sink。

**不要混淆** Clock Gate 的输入时钟 Pin 可能位于树的中间；它的输出继续驱动下游 Sink。Clock Gate 不是普通数据逻辑门，必须由正确的时钟约束和门控检查支持。

#### 门控实战 · reg2ICG 到底在查哪根线？

集成时钟门控单元 ICG 像一个控制下游时钟是否放行的开关。时钟从 `ICG/CK` 进入，使能数据从 `ICG/EN` 进入，放行后的时钟从 `ICG/GCK` 输出。不同库可能把这些脚叫 CLK、E、GCK 等，先查库定义。

:::querylab gatepaths
控制寄存器的 Q 经逻辑送到 ICG/EN，时钟源经时钟分支送到 ICG/CK。ICG/GCK 驱动下游寄存器的时钟脚。EN 属于使能检查，不能当作时钟树接收脚来估到达时间。
:::

**从图上分三次看。**

1. 选“使能数据”。从控制寄存器 Q 到 EN 是数据路径。使能必须在库规定的时钟检查窗口内稳定，避免产生错误的时钟脉冲。先看报告里的 gating setup 或 hold、有效边沿和模式。
2. 选“参考时钟”。比较发射寄存器的 CK 和门控单元的 CK。使能线长度没变，若参考时钟比预计早到，某些门控建立检查也会变紧。具体关系以这颗 ICG 的库弧为准。ECF 提前估计的是相关时钟脚的到达时间。
3. 选“下游时钟”。从 GCK 出来的分支去驱动一簇寄存器。把 ICG 往上游移动，也许缩短了 EN 走线，却可能增加下游线长、缓冲级数或通道拥塞。

**怎么决定要不要挪 ICG？** 对比原位置和一个候选位置。先看 EN 的数据延迟，再查两侧时钟到达差、下游分布与转换时间。若真正的瓶颈在使能译码级数，单纯移动门控单元帮助有限。功能、扫描使能和测试模式都要复核，不能把功能模式下关闭的分支当作所有模式都不工作。

### 三、Top / Trunk / Leaf：时钟网络层级

**树的级数和线的类别是两回事。** 三级驱动不代表第一级必定叫 Top。

在 Innovus CCOpt 中，Top、Trunk 和 Leaf 是 Clock Tree Net Type，可用于配置不同的 Route Type / NDR / Routing Layer / Shielding。它们不是简单按版图上下位置硬切分的三个固定区域，而是由时钟树结构和 Fanout 规则识别。

| Net Type | 概念 | 配置用途 |
|---|---|---|
| Leaf Net | 连接一个或多个 Clock Sink 的末级时钟网络 | 靠近 Sink，关注末端负载、Transition 和 Pin Access |
| Trunk Net | 默认不属于 Leaf 的时钟树网络 | 中间主干分支，通常需要较低 RC、较强抗串扰能力 |
| Top Net | 当配置 routing_top_min_fanout 后，超过指定传递 Sink Fanout 阈值的 Trunk Net 可分类为 Top | 用于超大扇出主干，配置更高层金属 / NDR 等 |

**记住这一句**：Top / Trunk / Leaf 是**网络类型**（配布线规则用的），不是按版图上下位置硬切的三个区域。

**看图练习**　主干只接两个分支驱动器，下面共有四个 CK。直接负载数与下游 Sink 总数分别是多少？到[第 21 课的树段图](/lesson/03-50-innovus-lesson19/#topic-7)沿线数一遍，再给主干和末端分配布线规则。

### 四、Clock Latency、Insertion Delay 与 Clock Skew

**先看例子**　同一时钟沿到发射端用 240 ps，到捕获端用 310 ps。按捕获减发射，偏斜为 ＋70 ps。只看这项变化，新数据多了 70 ps 赶路，旧数据却要多守住 70 ps。

#### 4.1 用时钟定义点把路程分成两段

:::term Clock Latency | 时钟延迟
从时钟源发出一个有效沿，到某只寄存器的 CK 收到这个沿，经历的传播时间。先找定义点，再分段读数。
:::

:::querylab clockboundary
片上例为 60 ＋ 250 ＝ 310 ps，片外例为 180 ＋ 130 ＝ 310 ps。时钟定义点之前是源延迟，之后到接收脚是网络延迟。
:::

1. 找时钟真正从哪里发出。可能是片上 PLL，也可能是板上的时钟源。
2. 找 SDC 把时钟定义在哪个端口或引脚。源头走到定义点，叫 **Source Latency**。边界取决于定义位置，不能一律拿芯片边界切分。
3. 从定义点经过缓冲器和连线走到 CK，叫 **Network Latency**。以源边沿为 0，两段相加就是这个 CK 的到达时间。若参考沿在第 10 ns，还要加上那 10 ns。[延迟定义参考 Intel Timing Analyzer `2.3.4.5](https://www.intel.com/programmable/technical-pdfs/683068.pdf#page=49)

:::term Insertion Delay | 插入延迟
CTS 报告通常从被追踪的 Root 算到 Sink，包含单元和互连延迟。若 Root 正好是时钟定义点，且分析口径相同，这段与 Network Latency 对应。Arrival 已含传播延迟时，不要再加一次。
:::

#### 4.2 时钟走得越快，频率就越高吗？

假设发射和捕获本来分别延迟 240、310 ps，两边同时缩短 100 ps，就变成 140、210 ps。到达差仍是 70 ps。同钟同沿、其他条件不变时，这条内部路径的可用时间并没有增加。

少绕线、少带电容，常能降低动态功耗。靠换大驱动来缩短延迟，也可能加重上一级负载。片上变异（OCV）下还要区分公共段和独立分支，检查早晚角与公共路径悲观消除（CPPR）。判断最小周期要回到关键路径的建立检查，并核对库的最小周期、脉宽等限制。

#### 4.3 那为什么还要把 latency 压小？

4.2 讲的是「两端一起平移」的假设。真实芯片里这个假设不成立：树越深、绕得越远，跟着变大的不只是那几十皮秒，还有三样东西——OCV 的**绝对波动**、时钟网络自己的**耗电**、以及这条路径能跑到的**最小周期**。

**第一笔账：OCV 乘在 latency 上，树越深抖得越多。**
[第 17 课 5.7 节](/lesson/03-46-innovus-lesson15/#concept)算过：derate 是乘在延迟上的系数，延迟越长，乘出来的绝对皮秒越多。时钟树也吃同一套系数。用最简单的固定系数 1.05 / 0.95 算一笔：

| 同一套 1.05 / 0.95 | latency 100 ps 的浅树 | latency 500 ps 的深树 |
|---|---|---|
| 按晚到算 | 105 ps | 525 ps |
| 按早到算 | 95 ps | 475 ps |
| 早晚相差 | 10 ps | 50 ps |

系数一模一样，都是 5%，短树只抖 10 ps，深树却抖 50 ps。**决定悲观量的是系数乘在多大的 latency 上，不是系数本身。**

更要紧的是**这 50 ps 里有多少能被 CPPR 消掉**。公共段（分叉前大家共用的那一段）被重复按早晚算了，工具能扣回来；分叉以后两条各自独立的支路，各自的早晚波动谁也替不了你消。树越深，分叉后的独立段往往越长，留下来吃余量的绝对波动就越大。所以 latency 压下来，Setup 和 Hold 的余量会一起松一口气——这就是「latency 越小，时序越好收敛」的实际含义。

**口径提醒**　上表的 10 ps / 50 ps 只用最简固定系数做演示。真实项目可能用 AOCV 表或统计模型，也会对单元、连线、时钟、数据分别设系数，绝对量要以报告为准；但「绝对波动随 latency 变大」这条关系不变。

**第二笔账：latency 和 clock power 常常是同一件事的两个读数。**
4.2 里那句「少绕线、少带电容，常能降低动态功耗」，换成 latency 的角度就是：多一级 Buffer 既多几皮秒，又多一份栅电容、多一次翻转；多绕一段线既多几皮秒，又多一段线电容。第八节那条 P ≈ α·C·V²·f 里时钟的 α 一直很高，这些顺手多出来的电容天天都在耗电。所以 latency 其实是时钟树结构的代理指标：Max Insertion Delay 偏大，先查是不是多插了级、绕了远路，而不是直接换更大的驱动硬压——后者 4.2 也提过，会加重上一级负载。

**记住这一句**：latency 是时钟树的「路程表」，clock power 是它的「油费单」，绕远路和多装泵，两张单一起涨。

**第三笔账：latency 小，最小周期才能更小。**
这句话得先说准，不然容易背错。对一条纯 reg2reg 的内部路径，latency 的绝对值同时加在发射和捕获两端，**不直接吃一个周期的时间**（4.2 的 240 / 310 → 140 / 210 就是例子）。真正决定最小周期 Tmin 的，是这条路径建立检查刚好归零时的周期：

Tmin ＝ Tck2q ＋ Tdata ＋ Tsetup ＋ U − Δ，其中 Δ ＝ 捕获延迟 − 发射延迟

式子里没有 latency 的绝对值，只有两端之差 Δ 和那些带 OCV 的量。那 latency 小怎么帮到 Tmin？三条间接通道：

| 通道 | 怎么起作用 |
|---|---|
| OCV 绝对波动变小 | 浅树抖 10 ps、深树抖 50 ps（上面那张表），从余量里扣掉的悲观量少，同样的周期更容易成立 |
| 边沿更陡、skew 更好控 | 级数少、负载轻，时钟 transition 更小；触发器 CK→Q 和 setup 时间随输入边沿变化，边沿陡通常更有利，Δ 也更容易压小 |
| 接口路径直接受益 | IO 与跨模块接口的 input_delay / output_delay 以时钟端口为参考，这时 latency 是直接进预算的：latency 每大 100 ps，接口可用时间就少 100 ps |

**别把这条说过头。** 即使 latency 压到接近 0，最小周期也突破不了库单元自己的 min period、最小脉宽这些硬限制——这正是 4.2 最后那句「回到关键路径的建立检查，并核对库的最小周期、脉宽」。

**一句话收口**：在同样能把 skew 和 transition 做合格的前提下，latency 更小的那棵树，时序余量更宽、耗电更省、频率上限更高。但工程上不是把 Max Insertion Delay 无脑压到最小，而是在驱动、skew、功耗和绕线资源之间取平衡，[第 29 课的 Insertion Delay Target](/lesson/03-58-innovus-lesson27/#concept)会讲怎么定这个目标。

#### 4.4 同一拍，先到谁家？

:::fig sta-skew.png | ①上半图找中间的 FF2。②左下三条波形中 FF2 的上升沿靠右。③右下 FF2 的上升沿靠左。虚线用来对齐同一拍的边沿，图中没有时间刻度。
58,24
20,74
64,84
:::

图上方有两条独立的寄存器路径。第一条从 FF1 通过 comb1 到 FF2，第二条从 FF2 通过 comb2 到 FF3。下方对比的是三只寄存器的本地时钟波形。沿同一拍从左到右找上升沿，先出现的时钟先到，不能把三行当成 Q 输出数据。

:::term Clock Skew | 时钟偏斜
本课约定 **Skew ＝ 捕获支路延迟 − 发射支路延迟**。先定数据方向，再相减。比较的是同一参考沿的支路延迟，不把下一拍的整周期算进来。不同工具可能使用不同符号，先读列头。
:::

### 五、为什么把 FF2 的时钟推迟，有人受益、有人吃亏？

假设 FF1 和 FF3 时钟都在 100 ps 到达。给两幅波形配一组教学数字，先按左图令 FF2 在 150 ps 到达，再按右图令 FF2 在 50 ps 到达。这些数是为了手算而设，不能直接从原图量出。

| 波形和路径 | 发射 → 捕获（ps） | Skew | 相对零偏斜，其他量固定 |
|---|---|---|---|
| 左下，FF1 → FF2 | 100 → 150 | ＋50 ps | Setup 多 50 ps，Hold 少 50 ps |
| 左下，FF2 → FF3 | 150 → 100 | −50 ps | Setup 少 50 ps，Hold 多 50 ps |
| 右下，FF1 → FF2 | 100 → 50 | −50 ps | Setup 少 50 ps，Hold 多 50 ps |
| 右下，FF2 → FF3 | 50 → 100 | ＋50 ps | Setup 多 50 ps，Hold 少 50 ps |

**一句话记**：同一只寄存器，作接收方时「晚到是好事」，作发送方时「晚到是坏事」——所以偏斜没有绝对好坏，要看数据往哪走。

**关键在 FF2 的双重身份。** 对前半段，FF2 是接收方，晚一点采样就给 comb1 多一点时间。对后半段，FF2 是发送方，晚一点发出就给 comb2 少一点时间。图中两种情况的全局最大到达差都是 50 ps，两条局部路径的风险却正好反过来。

**动手复核**　回到[第 17 课的双滑块练习](/lesson/03-46-innovus-lesson15/#concept)，保持周期 1000 ps，只把捕获支路从 150 调到 170 ps。练习只显示 FF1 → FF2。再想一步，若 FF3 时钟不动，FF2 → FF3 的 Setup 会少 20 ps，Hold 会多 20 ps。这也是 Useful Skew 需要检查相邻路径和多个视图的原因。

#### 5.1 把偏斜放进公式

只算同一时钟、上升沿发射、下一上升沿捕获的单周期路径。令 Δ ＝ Tcapture − Tlaunch，两者都是从同一参考沿量出的延迟。Tdata 只算 Q 到 D，U 是对应检查的不确定度。本例暂不展开 OCV 和 CPPR。

| 检查 | 余量怎么算 | Δ 增加 20 ps，其他量固定 |
|---|---|---|
| Setup，新值赶下一拍 | T ＋ Δ − Tck2q(max) − Tdata(max) − Tsetup − Usetup | 多 20 ps |
| Hold，旧值守住当前拍 | Tck2q(min) ＋ Tdata(min) − Δ − Thold − Uhold | 少 20 ps |

余量为零表示刚好满足，负数才是违例。真实 STA 的两种检查可以取不同的早晚延迟，不能拿同一个报告里的全局差值直接代入。[核对 Setup 和 Hold 余量的符号](https://docs.amd.com/r/2023.1-English/ug1388-acap-system-integration-validation-methodology/Reviewing-Timing-Slack)

**同一组的 Global Skew** 看最晚和最早差多少。**一条路径的 Local Skew** 看实际传数据的这一对，按捕获减发射保留方向。最晚和最早的两只 FF 之间未必有数据传输。到[第 28 课切换四条支路](/lesson/03-57-innovus-lesson26/#concept)，试着让全局差变小，看看目标路径有没有受益。

#### 5.2 换个问法：skew 允许落在多大范围里？

[第 17 课](/lesson/03-46-innovus-lesson15/#concept)已经给了两条 Slack 算式。这里换一个问法——不问「余量还剩多少」，只问「skew 这个值，允许落在哪个区间里」。两种问法算的是同一件事，后一种更容易看出 skew 的能力边界。

把两条检查都改写成同一个句式：**数据在路上，最多能花多少时间、最少得花多少时间。**

| 检查 | 数据在路上花的时间 | 必须满足 |
|---|---|---|
| Setup，赶下一拍 | Tck2q(max) ＋ Tdata(max) | 小于 T ＋ skew − Tsetup − Usetup |
| Hold，守住这一拍 | Tck2q(min) ＋ Tdata(min) | 大于 skew ＋ Thold ＋ Uhold |

**这两行就是那两条原始不等式移项后的样子**：把发射侧延迟 Tlaunch 挪到等号右边，剩下的正好是 skew ＝ Tcapture − Tlaunch。左边只剩数据自己要赶的路，右边是一个和时间阈值比较的数。

现在反过来，把 skew 单独解出来：

| 约束来自 | 解出来是 |
|---|---|
| Setup 要求数据别太慢 | skew **>** Tck2q(max) ＋ Tdata(max) ＋ Tsetup ＋ Usetup − T |
| Hold 要求数据别太快 | skew **<** Tck2q(min) ＋ Tdata(min) − Thold − Uhold |

一上一下，把 skew 夹在中间。**skew 只能活在这两条线之间**：太小数据赶不上下一拍，太大新数据又会冲掉旧值。

代入第 17 课那组数（T＝1000，慢的 80＋900，快的 30＋40，Setup 预算 50＋50，Hold 预算 20＋10）：

| 边界 | 算式 | 结论 |
|---|---|---|
| Setup 下界 | 80 ＋ 900 ＋ 50 ＋ 50 − 1000 | skew 必须 **> 80 ps** |
| Hold 上界 | 30 ＋ 40 − 20 − 10 | skew 必须 **< 40 ps** |

一个要求大于 80，一个要求小于 40——**这个区间是空的**。这组数正是第 17 课算出 Setup −30 ps、Hold −10 ps 双双违例的那条路径。空区间把结论说透了：这条路径在当前周期下，**skew 怎么调都救不回来**，只能动周期或动数据路径。

**记住这一句**：skew 是搬运工，不是印钞机——它只能把可用时间在 Setup 和 Hold 之间搬来搬去，搬不出这条区间之外。

**区间有多宽，往哪边移？** 上下界之差大致就是一个周期 T。数据路径变快（Tck2q＋Tdata 变小），两条边界一起往左移：Setup 那边更宽松，Hold 那边却更容易被顶爆。这就是「一味把数据路径做得更快」有时反而修出 Hold 违例的原因，也是 Useful Skew 必须两边一起查的原因。

**范围提醒**　上面两条边界只含数据延迟、库要求和不确定度，**没有算 OCV 与 CPPR**。加上之后两条边界会各自再收紧一段，区间只会更窄。早晚角怎么扣，见[第 28 课](/lesson/03-57-innovus-lesson26/#concept)。

### 六、Clock Transition、Fanout 与 Capacitance

**Buffer 做什么？** 输入是 1，等它传播过去，输出还是 1。缓冲器能把原来集中在一个输出上的负载分给下游驱动器。反相器会翻转极性，用在时钟树上要验证最终的有效沿。普通信号缓冲器和时钟专用缓冲器可能有相同的逻辑功能，后者通常更关注上升和下降的对称性、占空比和负载范围。

**选单元时同时看 PPA。** Power 看时钟翻转功耗与漏电，Performance 看 Setup、Hold、转换时间和频率目标，Area 看时钟单元总面积和可用布局空间。若输出边沿过慢，先分清是线长、电容大还是驱动弱，再考虑分支或换档。[第 20 课对照 X4 与 LVT 的含义](/lesson/03-49-innovus-lesson18/#concept)

| 指标 | 含义 | 过大时的风险 |
|---|---|---|
| Fanout | 一个 Driver 直接驱动的 Sink / 下游负载数量 | 驱动负载过大，Transition 和 Delay 变差 |
| Capacitance | Clock Pin 与 Clock Wire 的总电容 | 驱动延迟增加，可能违反 Max Cap |
| Transition / Slew | 时钟边沿上升 / 下降的转换时间 | 时钟边沿过慢，可能违反 Max Transition 并影响时序 |
| Clock Wire Length | 时钟网络互连长度 | Wire RC 增加，Insertion Delay 和功耗增加 |

CTS 通过逐级插入 Buffer / Inverter，把大负载拆分成多个较小负载。每一级 Buffer 都需要满足库单元驱动能力、最大 Transition、Capacitance、Fanout 和物理布线约束。

**Buffer 数量不是越多越好** Buffer 太少可能造成 Transition / Cap / Delay 违规；Buffer 太多又会增加面积、时钟功耗、局部拥塞和额外时钟路径延迟。

#### 同一个波形，为什么要量两种时间？

**看边沿。** 上升时，信号从库规定的低阈值跨到高阈值，耗时就是这次的上升转换时间。下降沿反过来量。不同库的阈值可能不同。Data Transition 看数据路径，Clock Transition 看时钟路径。时钟沿影响大量时序单元的采样和延迟，工程里经常对它要求更严。

接上[第 15 课约束示例](/lesson/03-44-innovus-lesson13/#practice)，假设时钟上限 200 ps，数据上限 400 ps。测到同样的 260 ps，时钟路径超了 60 ps，数据路径还有 140 ps 余量。这里还假定没有更严的有效库限制。CTS 的目标值和库允许的上限也要分别核对。

**看脉冲。** Minimum Pulse Width（最小脉宽，常写为 `min_pulse_width`）检查信号的高电平或低电平持续时间是否足够。笔记里的 `min_pluse` 是拼写错误。最小脉宽通常单独放在时序检查中，不能只看最大转换时间报告。

| 同一时钟引脚的教学测量 | 实测 | 要求 | 判断 |
|---|---|---|---|
| 上升边沿的转换时间 | 60 ps | 最多 200 ps | 通过 |
| 下降边沿的转换时间 | 70 ps | 最多 200 ps | 通过 |
| 高脉宽 | 160 ps | 至少 200 ps | 差 40 ps |
| 低脉宽 | 840 ps | 至少 250 ps | 通过 |

**自己算一拍。** 在脉宽测量的参考阈值处，第一个上升沿在 100 ps，下降沿在 260 ps，下一个上升沿在 1100 ps。高脉宽为 260 − 100 ＝ 160 ps，低脉宽为 1100 − 260 ＝ 840 ps。周期虽然是 1 ns，高电平只占 16%。两个边沿都够快，脉冲依然可能太窄。

**排查顺序**　先查时钟源的波形定义和占空比，再比较门控、分频和时钟树前后的上升与下降延迟。确认违例出现在哪个引脚、哪个边沿和哪个视图。建树后检查传播时钟的实际脉宽，别靠放宽转换时间上限处理脉宽违例。

### 七、H-Tree 与 Balanced Clock Tree

:::fig stage3-l17-5.png | 图 5：H-Tree 结构示意图。
:::

:::term H-Tree | H 形树
让主干像字母 H 一样对称地分支，把时钟分给不同区域。即使几何长度一样，负载、线层和驱动不同，延迟也可能不同。
:::

| 结构特点 | 优点 | 限制 |
|---|---|---|
| 分支路径近似对称 | 便于控制时钟到达差异 | 需要相对规则的物理空间 |
| 层级分明 | 容易理解 Top / Trunk / Leaf | 复杂 Macro / Blockage 可能破坏几何对称 |
| 可结合高层金属主干 | 有助于降低主干 RC | 必须遵守 PDK 金属层、Via 和 PG 规则 |

Cadence Flexible H-Tree 提供电气对称 Buffering 和较平衡线长的优点，但放宽了必须几何完全对称的要求，因此可以适应带有 Placement 限制的 Floorplan。

### 八、Clock Network Power：为什么时钟网络功耗很重要？

:::fig stage3-l17-6.png | 图 6：Clock Network 动态功耗概念图。
:::

数字电路动态功耗的简化关系式为：

Pdynamic ≈ α · Ctotal · VDD² · f

| 变量 | 含义 | 对时钟网络的影响 |
|---|---|---|
| α | 活动因子 | Clock 通常持续翻转，活动因子较高 |
| Ctotal | 总负载电容 | Clock Buffer、Sink Pin、Clock Wire 都增加电容 |
| VDD | 供电电压 | 动态功耗与电压平方相关 |
| f | 频率 | 频率越高，动态功耗通常越大 |

因此 CTS 不只追求 Skew 和时序，还需要控制 Clock Tree Area、Buffer 数量、Wire Length、Insertion Delay 和 Clock Power。Clock Gating 可以在逻辑功能允许的条件下减少不必要的时钟翻转，但必须有正确的门控时序约束和测试结构。

### 九、Innovus 20.10 GUI：Clock 菜单与 Clock Tree Debugger

**跟做提示**　先选有数据连接的一对寄存器。沿两个 CK 向上追，标出最后一个共同经过的点，再数各自分支的缓冲级数。若级数相同而到达时间不同，继续比较线长和负载。

:::fig stage3-l17-7.png | 图 7：真实 Innovus 20.10 主界面，已标注 Clock 菜单和右侧 Net 显示区域。原始状态为 Not in Memory。
:::

#### 9.1 GUI 操作步骤

- 先恢复[第 18 课](/lesson/03-47-innovus-lesson16/#l18)交付的 Placement 数据库，确认底部不再显示 Not in Memory。
- 在右侧 All Colors / Display Control 中展开 Net。
- 根据需要隐藏非 Clock 网络，只显示 Clock 网络；实际选项文字以本机版本和数据状态为准。
- 点击顶部 Clock 菜单。
- CTS 完成后，选择 CCOpt Clock Tree Debugger 入口打开时钟树调试器。
- 在 Clock Tree Debugger 中观察 Root、Buffer、Clock Gate、Sink 和 Insertion Delay 结构。
- 从 Debugger 选中一个 Sink / Buffer，结合 Layout Window 交叉定位其物理位置。

这张空会话截图只用来找菜单入口。用建树后的数据库打开 Clock Tree Debugger，选一个真实的 CK 回溯到根。

**真实界面参考** Cadence Innovus User Guide 19.11 说明可以从主窗口 Clock 菜单打开 CCOpt Clock Tree Debugger；CTD 用树状图显示 Clock Tree，并可与 Layout View 交叉定位。

### 十、Innovus 20.10 CCOpt / CTS 命令流程预览

本课只认识命令顺序，不在当前练习数据库中直接执行完整 CTS。完整配置和运行会在后续课时展开。

```tcl
# 1. 查看 CCOpt 属性帮助
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property -help *
# 2. 配置 CTS 可使用的 Clock Buffer / Inverter
# 单元名称必须来自当前 40nm Liberty / LEF
# 给 CCOpt 配置允许使用的时钟 Buffer 清单。
set_ccopt_property buffer_cells {<CLKBUF_CELL_LIST>}
# 给 CCOpt 配置允许使用的时钟反相器清单。
set_ccopt_property inverter_cells {<CLKINV_CELL_LIST>}
# 3. 设置 Clock Transition / Skew 目标
# 数值必须来自项目约束 / PDK / CTS 预算
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans <TARGET_TRANS>
# 设置当前范围的目标时钟偏斜，数值按项目时间单位解释。
set_ccopt_property target_skew <TARGET_SKEW>
# 4. 从活动时序约束生成 Clock Tree Specification
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
# 5. 运行 CCOpt（完整 CTS + Clock Concurrent Optimization）
# 正式执行前必须完成 CTS 配置检查和数据库备份
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# 仅 CTS / Global Skew Balancing 的独立模式
# ccopt_design -cts
```

重要区别：

| 命令 | 作用 | 使用提醒 |
|---|---|---|
| create_ccopt_clock_tree_spec | 根据活动时序约束创建 Clock Tree / Skew Group Specification | 先确认 SDC、Generated Clock 和活动 Analysis View 正确 |
| ccopt_design | 执行 CTS + Clock Concurrent Optimization，兼顾时钟树与数据路径优化 | 完整 CCOpt 流程 |
| ccopt_design -cts | 执行独立 CTS / Global Skew Balancing | 不等同于完整 CCOpt 数据路径优化 |

CCOpt 配置还涉及 Route Type / NDR、Clock Buffer / Inverter / Clock Gating Cell、Target Max Transition、Target Skew、活动 Setup / Hold Views、Source Latency 和 Clock Tree Sink 类型。

**数值不要照抄** Cadence 手册示例中的 100ps Transition、50ps Skew、M5 / M7 等仅用于说明命令语法，不是你的 40nm PDK 推荐值。正式参数必须来自项目约束、库和工艺规则。

#### 从 CLK 追六级，为什么数量和 CTS 的 Sink 数对不上？

`all_fanout` 可以帮你沿时序图找分支。`-levels 6` 只看到给定门级范围，`-only_cells` 取回实例。路径上有 Buffer、反相器、门控单元，多个时钟脚也可能属于同一实例。这份实例名单不能用来替代整棵树的 Sink 统计。

先恢复建树后的数据库，在小模块选择真实时钟输入端口。以下示例按 Stylus 语法，端口名 CLK 需要替换。大型设计先缩小深度或选一支门控时钟的输出。

```tcl
# 从时钟输入端口往下追 6 级，看能找到多少实例
set root_clk [get_ports {CLK}] ;# 选择当前模块的时钟输入端口。
if {[sizeof_collection $root_clk] != 1} {error "请核对唯一时钟端口"} ;# 防止端口缺失或范围过大。
set clk_cells [all_fanout -from $root_clk -levels 6 -only_cells] ;# 先记录默认遍历能到达的实例。
puts [sizeof_collection $clk_cells] ;# 这是本次找到的实例数，不是整棵树的接收脚数。
set clk_cross [all_fanout -from $root_clk -levels 6 -only_cells -trace_through clocks] ;# 允许跨越施加时钟约束的脚。
set extra [remove_from_collection $clk_cross $clk_cells] ;# 只保留扩大遍历范围后多出的实例。
puts [lrange [get_object_name $extra] 0 4] ;# 最多显示五个名字，回图核对经过哪个时钟边界。
```

**怎么判断结果？** 如果新增实例集中在一个生成时钟下面，先核实该时钟定义和树的归属。两次结果相同，也可能是这个深度内没有遇到此类边界。`clocks` 不会自动穿过 case 分析或显式禁用的弧。回到下方树报告查实际 Sink，用 Skew Group 报告核对哪些脚参加平衡。若界面不同，按项目 UI 选用对应命令。

### 十一、CTS 完成后常见报告命令

```tcl
# 报告所选时钟树的实例、Sink 或时序统计。
report_ccopt_clock_trees -file reports/clock_trees.rpt
# 输出各平衡组的成员、目标和偏斜指标。
report_ccopt_skew_groups -file reports/skew_groups.rpt
# 打开 Clock Tree Debugger 核对时钟树。
gui_ctd_open
# 输出时钟树后的默认类型时序检查，并核对使用的 View。
timeDesign -postCTS -expandedViews -outDir reports/postCTS
```

| 报告 / 工具 | 主要观察内容 |
|---|---|
| report_ccopt_clock_trees | Clock Tree 数量、Sink 数量、Buffer 结构、面积等统计 |
| report_ccopt_skew_groups | 每个 Skew Group 的最大 / 最小 Insertion Delay、Skew 和路径 |
| CCOpt Clock Tree Debugger | 树状结构、Buffer / Inverter / Clock Gate / Sink、Insertion Delay |
| timeDesign -postCTS | Propagated Clock 下的 Post-CTS Setup / Hold Timing |

Cadence 建议即使 Setup Slack 已关闭，也要检查 Skew Group 最大 Insertion Delay 和 Clock Tree Area。

**本课范围** 本课只介绍命令和报告用途，不代表当前设计已经完成 CTS。下一课将开始 CTS 前配置检查、SDC / MMMC 和 Clock Tree Spec。

### 十二、进入 CTS 实操前的准备清单

- Placement 阶段已完成验收，使用 accepted.enc 候选数据库。
- SDC 中所有主时钟、Generated Clock、Clock Uncertainty 和 Clock Latency 定义已复核。
- MMMC 中活动 Setup / Hold Views 已确认。
- Clock Sink 范围明确，包括 Standard Cell FF / Latch、Macro Clock Pin 和 Clock Gate。
- CTS 可使用的 Clock Buffer / Inverter / ICG 单元已从 Liberty / LEF 中确认。
- Dont Use / Dont Touch / Clock Cell 约束已检查。
- CTS 使用的 Metal Layer、NDR、Shielding 和 PG 冲突规则已明确。
- 目标 Max Transition、Skew、Insertion Delay 和 Clock Power 预算已有项目依据。
- 已备份 Placement 基线，准备好单独的 CTS 输出数据库目录。

**实机对照 ·** 先沿高亮路径分出起始侧和终点侧，再对照完整时钟报告。高亮颜色本身不能证明对象属于哪棵树。

:::fig stage3-project-clock-path-trace.png | 《04 innovus项目》原始 Innovus 版图。①跟踪高亮路径的起始侧。②看水平长段经过的区域。③回看转折与端点附近，再与 Full Clock 报告核对。
8,74
55,69
86,73
:::

:::lab 上机练一遍
1. 恢复 Placement accepted.enc，确认 Top Name 和 Placement 状态。
2. 在真实 Innovus 主界面定位 Clock 菜单，并记录菜单位置。
3. 在右侧 Net 显示控制中找到 Clock 网络显示选项（若当前设计已有 Clock Net）。
4. 从 SDC 中找出一个主时钟，记录 Clock Name、Period、Source Port 和 Waveform。
5. 从网表中找出一个时钟触发器，记录其 Clock Pin 名称。
6. 根据本课图示，画出该时钟从 Source 到至少两级 Buffer 再到 Sink 的概念路径。
7. 运行 get_ccopt_property -help *，只查看帮助，不修改任何 CCOpt 属性。
8. 记录项目库中可供 CTS 使用的 Buffer / Inverter / ICG 单元候选名称。
9. 整理当前尚未明确的 CTS 参数：Transition、Skew、NDR、Routing Layer 和 Clock Power Budget。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 只看全局 Skew 就判断局部时序
全局指标反映指定平衡组内的到达分布。局部判断要找一对真正有数据传输关系的寄存器，分清谁发谁收。不能由全局差值直接推出某条路径的裕量。

追求过紧的平衡目标可能增加缓冲级、面积或功耗。两端一起晚到同样多，简化模型里的偏斜不变，不能只看插入延迟变大就断定 Setup 变差。
:::

:::pitfall 以为时钟树只是「插 buffer」
**现象**：觉得 CTS 就是给长线插一堆 buffer 让信号变强。

**事实**：CTS 要做的是**平衡**——让所有分支的延迟尽量接近。插 buffer 只是手段，核心是决定「每个分支插几个、插在哪、用什么驱动、走哪条路径」。

**后果**：只按「加驱动」的思路做，会发现 skew 怎么调都不收敛：因为各分支长度本来就不一样，光加强驱动不能让它对齐。

**正确认识**：CTS 的本质是**拓扑规划 + 延迟均衡**，buffer 和线型（NDR）是执行手段。
:::


:::quiz
两个时钟脚都晚到 50 ps，偏斜会变吗？|变成 360－290＝70 ps。两边一起平移，差值没变。要判断这条路径的时序，还要看数据延迟和检查条件。
为了增加公共路径，在分叉前串两个 Buffer 合理吗？|先看是否改善支路负载、非公共延迟和实际时序。两端等量变慢不会改变偏斜，还可能增加功耗。
三级树有 1、2、4 个缓冲器，每个末级带两个 CK。全树有几个缓冲器和接收脚？|沿一条路经过三级。全树 7 个缓冲器，4 个末级各带两个 CK，共 8 个接收脚。
源延迟 60 ps，网络延迟 250 ps，报告已给到达时间 310 ps。再加 250 ps 吗？|不加。以源边沿为零，310 ps 已含两段。
ICG 的 EN 和 CK 哪个接收使能数据？|EN 接收使能数据，CK 提供门控检查的参考时钟。还要看 GCK 分支上各个接收端。
从 CLK 追六级得到的实例数，为什么不能当作整棵树的 Sink 数？|深度有限，实例里有中间级，单个实例也可能含多个引脚。树接收点回到 CTS 报告核实。
图中 24 个 FF 接同一时钟，能凭连线长短读出 Skew 吗？|不能。需检查实际时钟网络、负载和到达时间。
只有 FF2 的时钟推迟 20 ps，FF1→FF2 和 FF2→FF3 的 Setup 怎样变？|其他量固定时前一段多 20 ps，后一段少 20 ps，因为 FF2 先作捕获端再作发射端。
高脉宽 160 ps，最小要求 200 ps，上升和下降转换都合格，还有问题吗？|高脉宽仍差 40 ps。边沿耗时和电平持续时间是两项独立检查。
时钟限制 200 ps，数据限制 400 ps，同样的 260 ps 分别怎样判断？|若这两个是有效上限，时钟超出 60 ps，数据还剩 140 ps。
同一套 1.05 / 0.95 系数，latency 100 ps 和 500 ps 的两棵树，早晚差各是多少？|分别是 10 ps 和 50 ps（105−95、525−475）。系数没变，变的是系数乘在多大的 latency 上；分叉后各支路独立的波动 CPPR 也消不掉。
把整棵时钟树的 latency 从 400 ps 压到 200 ps、skew 保持不变，reg2reg 路径的最小周期会立刻减半吗？|不会。绝对值同时加在发射和捕获两端，不直接进可用时间。真正受益的是 OCV 绝对波动变小、边沿更陡、Δ 更好控；IO 接口路径上 latency 才直接进预算。
把两条不等式反解成 skew 的区间，为什么能一眼看出「调 skew 救不了这条路径」？|Setup 给出下界、Hold 给出上界。下界 80 ps 大于上界 40 ps，区间为空，说明这条路径在当前周期下无论 skew 取什么值都违例，只能动周期或数据路径。
数据路径做得更快，skew 的合法区间会怎样变？|两条边界一起往左移，区间宽度大致还是一个周期。Setup 那边更宽松，Hold 上界也更低，所以一味加速容易顶出 Hold 违例。
:::

:::check
- 能说出 CTS 在流程中的位置，以及它要解决的核心问题
- 能区分 Source / Root / Branch / Sink 四个层级的角色
- 能说清 Insertion Delay（绝对值）与 Clock Skew（相对值）的区别
- 能说清 latency 变小为什么有利于时序收敛、时钟功耗和最小周期，也知道 reg2reg 上 latency 的绝对值不直接吃时间
- 能区分 Global Skew 与 Local Skew，知道 CTS 和时序分析各关注哪个
- 能把两条检查反解成 skew 的合法区间，并用「区间是否为空」判断 skew 能不能救这条路径
- 理解 skew 不是越小越好，知道它与 insertion delay 要权衡
- 能解释 H-Tree 的原理以及为什么实际只能近似
- 知道 CTS 的本质是拓扑规划与延迟均衡，不只是插 buffer
:::
