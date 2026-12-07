---
id: 03-46-innovus-lesson15
no: 49
stage: 3
title: 第 17 课时｜Placement 时序优化与 Setup / Hold 初步分析
en: Lesson 15: Timing-driven Placement and Setup/Hold
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 用同沿路径解释 Setup 与 Hold，读懂 WNS、TNS、覆盖率和一条最差路径。OCV 模型与 CPPR 作为进阶阅读。
---

## 第 17 课时｜Placement 时序优化与 Setup / Hold 初步分析 {#l17}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：选择同一个跨寄存器关系的 Setup 与 Hold 路径，解释 Slack，再基于同一 MMMC 运行一次受控优化。
- 交付：l17_timing_candidate.enc、活动 View、两条路径报告、A/B Setup/Hold 时序和覆盖率。
- 跟做范围：先核对时钟和覆盖率，再理解变化。OCV 与 CPPR 可课后复习。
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

:::fig innovus-doc-35.png | 真实 Innovus 时序汇总。①读 Setup 统计和列头。②读 WNS、TNS 和失败数，再回到路径详情核对端点与单位。
17,26
52,44
:::

4. 用本项目的 Pre-CTS 时序检查命令重跑 A/B，并复查异常路径、未约束端点、max transition / max capacitance、位置合法性及局部拥塞。对于尚需 CTS 后复验的早期 Hold，保存路径、负责人和复查计划。
5. 用 `place_timing` 节点保存选中的 `l17_timing_candidate.enc`，把报告交给[第 18 课](/lesson/03-47-innovus-lesson16/#l18)完成 Pre-CTS 门禁。


:::goal 能解释 Setup Time、Hold Time、Arrival Time、Required Time 和 Slack；能说清 WNS、TNS、Violating Paths 与 Path Group 的含义；能识别 Startpoint、Endpoint 和 Critical Path；能解释 Cell Delay、Net Delay、Buffer Insertion 与 Cell Sizing 对时序的影响；使用 timeDesign -preCTS 生成 Pre-CTS 时序报告；通过 report_timing -net 阅读关键路径；能解释 Pre-CTS Hold 分析的局限，知道 Hold 修复主要在 CTS 后进行；使用 Timing-driven Placement / Pre-CTS Optimization 改善 Setup 路径。
:::
:::scene 上一课看的是「摆得挤不挤」，这一课看的是「跑得快不快」。同样一版布局，能不能满足时钟频率要求，靠的就是时序分析。这一课从最基础的 setup/hold 讲起，一直到 OCV 这类「为什么要加悲观量」的机制——**这一块是后端所有时序工作的地基，讲不透后面全是背结论**。
:::

:::fig pltiming-p1-overview.jpg | 图 17-1：Placement 时序优化课程总览。为什么先看 Powerplan（供电网络影响 IR Drop / EM / 标准单元供电质量，直接关系时序与可制造性），以及 Placement 阶段为什么要做时序优化（降低关键路径延迟、减少 CTS / Route 修复压力、初步识别 Setup 与 Hold 风险）；底部是需求分析 → Powerplan 规划 → Placement → 时序优化 → Setup / Hold 分析 → CTS / Route 收敛的完整流程。
:::

### 一、时序分析的基础：为什么 Placement 需要考虑 Timing？

假设一个芯片的工作时钟频率为 500 MHz，则时钟周期为 2 ns。同步数据路径需要在时钟约束规定的时间窗口内完成数据传输。

Tclk = 1 / f = 1 / 500 MHz = 2 ns

数据从一个触发器传到另一个触发器，需要经过发射触发器、组合逻辑门、标准单元之间的连接线和捕获触发器。每个逻辑门和连接线都会产生延迟。

:::fig stage3-l15-1.png | 图 17-2：AI 生成的 Setup / Hold 与芯片关键路径概念图，不是实际 Innovus Timing Debug 截图或真实 GDS。
:::

#### 1.1 时序分析的基本路径

:::fig stage3-l15-2.png | 图 17-3：Launch FF 到 Capture FF 的数据路径分解示意图。
:::

Tdata = Tcq + ΣTcell + ΣTnet

| 延迟项 | 含义 | 常见影响因素 |
|---|---|---|
| Tcq | 发射触发器 Clock-to-Q 延迟 | 触发器类型、PVT Corner、负载 |
| Tcell | 组合逻辑单元延迟 | 逻辑级数、单元驱动强度、输入 slew / 输出负载 |
| Tnet | 单元之间的连线延迟 | 线长、寄生 R/C、扇出、拥塞、布线层 |

Placement 决定标准单元的物理位置。如果相连单元距离很远，Net Delay 可能增加，负载电容和信号转换时间也可能变差，最终导致 Setup 违例。

**Placement 与 Timing** Timing-driven Placement 的目标之一，是合理安排关键路径上的单元位置；但不能只追求缩短线长，还要同时考虑密度、拥塞、面积和功耗。

:::fig pltiming-p2-powerparts.jpg | 图 17-4：Powerplan 核心组成。Power Ring（供电环，围绕 core 边界提供低阻抗主干）、Power Stripe（供电条带，把 VDD / VSS 从外围送到内部，控制间距、宽度与层数）、Power Rail（标准单元供电轨，位于 placement row 内，最终把电源送到每个 cell）三者的分工，以及层选择、宽度、间距和与宏单元 / 通道配合的设计关注点。
:::

:::fig pltiming-p3-tradeoff.jpg | 图 17-5：Powerplan 设计权衡。Stripe 太少 → 供电路径长、IR Drop 上升、关键单元可能变慢；Stripe 太多 → 占用信号布线通道、拥塞上升、可能影响时钟树绕行。同时关注 EM（大电流密度伤害金属可靠性，可加宽金属 / 增加并联路径）与 floorplan 配合（避开宏单元 pin 密集区、为通道和 block boundary 留余量）。
:::

:::term Arrival Time | 数据到达时间
数据从发射触发器出发，经过组合逻辑，真正到达接收触发器的时刻。等于「时钟到达发射端的时间 + 触发器内部延迟 + 路径延迟」。
:::

:::term Required Time | 要求时间
数据**最晚必须到达**的时刻，由时钟周期、捕获时钟到达时间和 setup 要求共同决定。到达时间 must 早于要求时间。
:::

:::term Slack | 余量
要求时间减到达时间。正数表示还有余量（满足），负数表示违例。所有分析的最终结论都落在这一个数上。
:::

### 二、Setup Time：建立时间

:::fig pltiming-p5-setup.jpg | 图 17-6：Setup 初步分析。数据必须在采样边沿之前稳定，否则违例；常见原因包括组合逻辑太深、关键路径线太长 RC 过大、驱动能力不足、时钟偏斜不利、工作频率过高。判断思路是 Data Arrival Time < Required Time，修复方向有缩短路径、加大驱动、插 buffer、适度放宽频率或约束。
:::

Setup Time 是触发器对输入数据提出的时间要求。简单理解：在时钟捕获沿到来之前，输入数据必须提前稳定一段时间，这段时间就是 Setup Time。

:::fig stage3-l15-3.png | 图 17-7：Setup 时序波形示意图；红色区域表示捕获时钟沿之前的 Setup Window。
:::

#### 2.1 Setup 的基本关系

对一个简单的同频寄存器到寄存器路径，可将 Setup 检查理解为：

Launch Clock + Tcq(max) + Tdata(max) ≤ Capture Clock + Tperiod − Tsetup − Uncertainty

更一般地，时钟偏斜、源延迟、网络延迟、CPPR、OCV 和时钟不确定性都会参与 Required Time 的计算。

#### 2.2 Setup 数值示例

| 项目 | 数值 |
|---|---|
| 时钟周期 | 1.000 ns |
| 捕获时钟到达时间（示例） | 0.120 ns |
| Setup Time | 0.060 ns |
| Clock Uncertainty | 0.050 ns |
| Data Required Time | 1.010 ns |
| Data Arrival Time | 1.040 ns |
| Setup Slack | -0.030 ns |

简化计算：

Slack = Required − Arrival = 1.010 − 1.040 = −0.030 ns

**Setup 违例** 数据晚到了 30 ps。此时需要分析数据路径延迟、单元驱动能力、Net Delay、逻辑级数和拥塞位置。

#### 2.3 Setup 违例常见原因

- 组合逻辑级数过多。
- 标准单元驱动能力不足，或单元尺寸过小。
- Net Delay 过大，连线过长或负载过重。
- 关键路径经过拥塞区域。
- 高扇出网络负载过大。
- 时钟周期设置过紧，或 SDC 约束不合理。

### 三、Hold Time：保持时间

:::fig pltiming-p6-hold.jpg | 图 17-8：Hold 初步分析与 Setup / Hold 对比。Hold 要求数据在采样边沿之后还要保持稳定，路径太快可能过早扰动下一级寄存器，与最小延迟（min delay）相关；对比表列出二者本质（数据太晚 vs 太早）、关注延迟（最大 vs 最小）、常见修复与手段，以及 Placement 阶段提示：先抓关键长路径，别把短路径优化得过快。
:::

Hold Time 与 Setup Time 不同。Setup 要求数据不能太晚到达；Hold 要求数据不能太早变化。在捕获时钟沿到来之后，输入数据还必须继续保持稳定一段时间。

:::fig stage3-l15-4.png | 图 17-9：Hold 时序波形示意图；红色区域表示捕获时钟沿之后的 Hold Window。
:::

#### 3.1 Hold 的基本关系

Launch Clock + Tcq(min) + Tdata(min) ≥ Capture Clock + Thold + Uncertainty

Hold 检查使用最小延迟路径；实际计算还要考虑 launch / capture 时钟的 early / late 延迟、时钟偏斜和 OCV。

#### 3.2 Hold 数值示例

| 项目 | 数值 |
|---|---|
| Data Arrival Time | 0.170 ns |
| Data Required Time | 0.180 ns |
| Hold Slack | -0.010 ns |

Slack = Arrival − Required = 0.170 − 0.180 = −0.010 ns

**Hold 违例** 数据提前变化了 10 ps。Hold 违例通常与最小数据路径太短、捕获时钟相对更晚或时钟不确定性设置有关。

#### 3.3 Setup 与 Hold 核心区别

:::fig stage3-l15-5.png | 图 17-10：Setup / Hold Slack 公式对比示意图。
:::

| 对比 | Setup | Hold |
|---|---|---|
| 检查类型 | 最大延迟（Max Delay） | 最小延迟（Min Delay） |
| 关注问题 | 数据是否太晚 | 数据是否太早 |
| 常见原因 | 逻辑太深、线太长、驱动弱 | 数据路径太短、时钟偏斜 |
| 常见修复方向 | 加速数据路径 | 增加数据路径延迟 |
| 主要优化阶段 | Pre-CTS / Post-CTS / Post-Route | 重点在 Post-CTS / Post-Route |

**非常重要** Setup 和 Hold 的优化方向往往相反。Pre-CTS 的 Hold 报告只能作为初步观察，因为真实时钟树和 skew 尚未建立；不要把 Pre-CTS Hold 数值当成最终 Hold Signoff，也不要盲目在 CTS 前插入大量 Hold Buffer。

### 四、Slack、WNS、TNS 和 Violating Paths

Slack 表示实际数据到达时间相对于时序要求还剩多少余量。正 Slack 表示满足当前检查条件；负 Slack 表示违例。

| 术语 | 英文全称 | 含义 |
|---|---|---|
| Slack | Slack | Required Time 与 Arrival Time 的差值；正值有余量，负值为违例 |
| WNS | Worst Negative Slack | 当前检查范围内最差的 Slack；不同报告对无违例时的显示约定可能不同 |
| TNS | Total Negative Slack | 所有负 Slack 的累计值，常按 Path Group 汇总 |
| Violating Paths | Violating Paths | 未满足当前时序检查的路径数量 |
| Path Group | Path Group | 按路径类型或约束分组，例如 reg2reg、in2reg、reg2out |

#### 4.1 WNS 示例

假设有三条违例路径：

| 路径 | Slack |
|---|---|
| Path A | -0.030 ns |
| Path B | -0.080 ns |
| Path C | -0.015 ns |

WNS = -0.080 ns，因为它是最差的负 Slack。

TNS = -0.030 - 0.080 - 0.015 = -0.125 ns。

实际工具报告通常按 Path Group 和 Analysis View 分开统计。阅读 WNS / TNS 时，要确认当前报告的检查类型、Path Group、Corner 和 View。

:::fig proj-image33.png | 图 17-11：Timing 分析界面。Setup 检查的核心就是比「数据到达时间」和「数据要求时间」，这个界面把这条路径的每一段延迟都列了出来。
:::

**读报告的顺序** 先看 Setup / Hold 类型，再看 Path Group、WNS、TNS 和 Violating Paths；随后查看具体最差路径。不要只看一个全局 WNS 数字。

:::fig proj-image36.png | 图 17-12：TNS 与 summary 报告。WNS 只告诉你最差的那一条，TNS 告诉你整体差多少——两个必须一起看。
:::

#### 4.2 只看 WNS 会误判：TNS 才说明「整体有多烂」

这是实战里很重要的一个判断：

| 情况 | WNS | TNS | 说明 |
|---|---|---|---|
| A | -0.05 ns | -0.06 ns | 只有一条路径略微超标，**好修** |
| B | -0.05 ns | -8.0 ns | 同样最差，但**上百条路径超标**，难修 |

**两者 WNS 一样，但工作量差十倍。** 所以：

```text
WNS 告诉你「最差的有多差」→ 判断能不能救
TNS 告诉你「一共有多少要修」→ 判断要花多少时间
```

**实战建议** 看报告先看 TNS。如果 TNS 很大（比如 -5ns 以上），说明是大面积问题，不是修一两条路径能解决的，得回头改 FP 或降密度。

#### 4.3 Fanout：为什么一个输出带太多输入会出问题

:::fig proj-image34.png | 图 17-13：fanout（扇出）示意。一个输出驱动多个输入，扇出越大，驱动能力越吃紧。
:::

**Fanout 是什么** 一个输出引脚连了几个输入引脚，就叫扇出几。比如一个 buffer 的输出连了 20 个触发器的 D 端，扇出就是 20。

**扇出过大会怎样**

| 后果 | 原因 |
|---|---|
| transition 变差 | 一个单元要推 20 个负载，波形爬不上去 |
| 延迟变大 | 负载电容大，充放电慢 |
| 容易违例 | 上两条叠加 |

**修法** 插 buffer 把负载分掉：

```text
修之前：[BUF] ──┬──> 20 个负载（推不动）
               │
修之后：[BUF] ──┬──[BUF]──> 10 个
               └──[BUF]──> 10 个
```

这就是 `max_fanout` 这条 DRV 的意义——它是**上限**，超了就得分。

:::fig proj-image35.png | 图 17-14：Placement summary 报告。这里汇总了面积、利用率、WNS/TNS、DRV 等关键数字，是判断「这个阶段能不能往下走」的总表。
:::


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

#### 5.1 先看 Cell Delay 还是 Net Delay

| 报告现象 | 可能原因 | 优先分析方向 |
|---|---|---|
| Cell Delay 占比很大 | 逻辑级数多、驱动单元弱、输入 slew 差 | 检查逻辑深度、Cell Size、Fanout 和库单元 |
| Net Delay 占比很大 | 线长、负载、拥塞、跨宏连接 | 检查 Placement、Congestion、宏间通道和布线层 |
| 单个高扇出 Net 很慢 | 一个 Driver 驱动大量 Sink | 评估 Buffer Tree / Replication |
| 关键路径穿过拥塞区 | 可用 Track 不足、局部单元拥挤 | 结合 Density Map 和 Congestion Map 调整 |

Cadence 建议不要只看第一条最差路径，应图形化检查多条关键路径，并调查 Cell / Net Delay、Buffering、Sizing 和拥塞位置。

#### 5.2 Path Group 常见类型

| Path Group | 含义 |
|---|---|
| reg2reg | 寄存器到寄存器，常见核心同步路径 |
| in2reg | 输入端口到寄存器 |
| reg2out | 寄存器到输出端口 |
| in2out | 输入端口到输出端口 |
| reg2cgate | 寄存器到时钟门控相关检查路径（若设计中存在） |

:::term OCV | On-Chip Variation 片上偏差
同一颗芯片上不同区域的工艺、电压、温度实际不一致，导致同一种单元在不同位置的速度不同。OCV 就是给延迟加一个悲观系数（derate）来覆盖这种不确定性。
:::

:::term CPPR | Clock Path Pessimism Removal 公共路径悲观去除
时钟从源点到分叉点的那段共同路径，两边的延迟偏差其实是**同一个值**，但 OCV 给两边分别乘了不同的 derate，造成重复悲观。CPPR 就是把多算的这部分去回来。
:::

:::term AOCV | Advanced OCV
按**级数和距离**分别给 derate：级数越多 derate 越小（随机偏差相互抵消），距离越远 derate 越大（工艺梯度影响大）。
:::

:::term SOCV / POCV | 统计式 OCV
用正态分布描述延迟，按 σ 的倍数决定覆盖多少场景。比 AOCV 更乐观、更接近真实，是先进工艺的主流做法。
:::

### 五之一、OCV / AOCV / SOCV / CPPR：时序分析为什么要「悲观」

这是整个 STA 里最抽象、也最容易被跳过的一块。但它是**签核能不能过**的关键——同样的设计，用不同的 OCV 设置，WNS 可能差 100ps 以上。

**5.6 为什么需要 OCV：芯片上每个地方都不一样**

先看一个基本事实：

```text
Chip 上不同区域的实际 PVT 不同：
  芯片中心：温度高一点、电压低一点
  芯片边缘：温度低一点
  不同批次的硅片：工艺参数有偏差
```

**PVT** = Process（工艺）/ Voltage（电压）/ Temperature（温度）。这三个东西在芯片上**不是处处相同**的。

:::fig proj-image33.png | 图 17-16：时序分析中 setup 检查的完整路径。从发射触发器出发，经过组合逻辑，到达接收触发器，每一段延迟都有不确定性。
:::

**OCV 的思路** 既然不确定，那就**按最坏情况算**：给每个延迟加一个「悲观系数」（derate），让分析结果比实际情况更差。如果最坏情况都能过，那实际情况一定过。

```tcl
# 设置 derate（举例：所有单元延迟按 1.05 倍算）
set_timing_derate -late  1.05 ;# 算「最晚到达」时，路径延迟 ×1.05
set_timing_derate -early 0.95 ;# 算「最早到达」时，路径延迟 ×0.95
```

| 参数 | 用在哪个检查 | 为什么 |
|---|---|---|
| `-late 1.05` | setup（查数据太晚） | 假设数据比预期更慢 |
| `-early 0.95` | hold（查数据太早） | 假设数据比预期更快 |

**5.7 OCV 的致命缺陷：路径越长越悲观**

问题来了。假设一条路径经过 10 个单元，另一条经过 2 个单元：

```text
短路径（2 级）：2 × 1.05 = 2.10  （多算了 0.10）
长路径（10 级）：10 × 1.05 = 10.50（多算了 0.50）
```

**每级都乘 1.05，级数多的路径被多算了更多**。但真实情况是——**同一颗芯片上的偏差，不会随路径长度线性累积**，因为很多偏差是「系统性」的（整片一起偏），不是每一级各自独立偏。

**结果**：长路径被过度悲观地判为违例，你花大量时间去修一条实际上没问题的路径。

**5.8 CPPR：把「共同路径」的悲观去掉**

这是第一个改进。看这条路径：

```text
        ┌──── 共同路径（时钟从 CK 源到分叉点）────┐
        │                                        │
CK ─────┤                                        ├──> 发射触发器 CK
        │                                        └──> 接收触发器 CK
```

**共同路径上的延迟，两边都乘了 derate**。但这段延迟是**同一段物理路径**，它的偏差对两边是**一样**的——同时变慢或同时变快。所以「一边乘 1.05、一边乘 0.95」这种假设是**错的**，两头都按同一个系数才对。

**CPPR（Clock Path Pessimism Removal，公共路径悲观去除）** 就是把这段重复计算的悲观减掉。

```
CPPR = 把共同路径上「多减的那份悲观」加回来
```

| 概念 | 作用 |
|---|---|
| CPPR | 去掉时钟共同路径上的重复悲观 |
| 效果 | 时序结果变乐观，少修很多没必要的违例 |

**5.9 AOCV：让 derate 随情况变化**

CPPR 只解决了时钟共同路径的问题。**数据路径上的 OCV 悲观还在**。AOCV（Advanced OCV）的思路是：

> **不要让所有路径用同一个 derate，而是按「级数」和「距离」分别给。**

| 因素 | 关系 | 直觉解释 |
|---|---|---|
| **电路级数** | 成**反比** | 级数越多，derate 越小 |
| **物理距离** | 成**正比** | 距离越远，derate 越大 |

**为什么级数多反而 derate 小** 因为随机偏差会**相互抵消**。一级偏快一级偏慢，加起来就接近平均值了。级数越多，抵消越充分，总偏差相对越小。

**为什么距离远 derate 大** 因为距离远了，工艺梯度、温度梯度的影响确实更大。

```tcl
# AOCV 用一张查表（.aocv 文件），按级数和距离查 derate
# 加载 AOCV 数据文件，核对其角和库版本。
read_aocvm chip.aocv
# 分别指定启用的 Setup 和 Hold 分析视图。
set_analysis_view -setup {ss_func} -hold {ff_func}
```

**5.10 SOCV / POCV：用概率代替「最坏」**

AOCV 还是查表。SOCV（Statistical OCV，也叫 POCV）更进一步：

> **不再假设「一定是最坏」，而是用正态分布，算延迟落在各个区间的概率。**

```text
传统 OCV：延迟 = 标称值 × 1.05     （一定按最坏算）
SOCV：   延迟 ~ 正态分布(均值, 标准差)
          按 σ 的倍数决定覆盖多少场景
```

| 方式 | 思路 | 结果 |
|---|---|---|
| OCV | 统一乘系数 | 最悲观 |
| AOCV | 按级数/距离查表 | 中等 |
| SOCV / POCV | 概率统计 | **更乐观，也更接近真实** |

**文档的原话**：「相比较 AOCV 更乐观，引入正态分布的思想，计算不同 cell 的延迟落在不同区间的概率，设置 derate，尽量覆盖大部分场景」。

**为什么要更乐观** 因为过度悲观会让你**修不该修的违例**——浪费面积、浪费功耗、浪费工时。而且更重要的是：**过度悲观会导致设计做不出来**。你按最坏情况修，修到最后发现面积超了，但其实真实情况根本没那么差。

**5.11 区分变异模型与共享路径修正**

| 类别 | 名称 | 回答的问题 |
|---|---|---|
| 片上变异模型 | OCV / AOCV / SOCV | 怎样给早、晚延迟建模，使用哪类 derate 或库数据？ |
| 公共路径修正 | CPPR | 发射与捕获时钟共享路径上的重复悲观量怎样移除？ |

两者可以同时出现在同一次分析内。具体使用的模型、库和 CPPR 设置取决于该分析视图及项目方法。[Cadence 变异模型说明](https://www.cadence.com/en_US/home/resources/white-papers/addressing-process-variation-and-reducing-timing-pessimism-wp.html)

**5.12 Setup / Hold 的公式推导（把话说透）**

文档把公式拆得很清楚，这里完整推一遍，因为**理解了推导，就永远记住了**。

**Setup 检查：数据要「早到」**

```text
数据到达时间：Tarrive  = Tlaunch + Tck2q + Tdatapath
                         ↑发射时钟到达 ↑触发器内部延迟 ↑组合逻辑延迟

数据要求时间：Trequire = Tcapture + Tclock_period - Tsetup - Tuncertainty
                         ↑接收时钟到达  ↑一个周期        ↑建立时间  ↑时钟不确定性

判定：Trequire > Tarrive  才能满足
```

**用大白话说**：数据最晚必须在「下一个时钟沿到来之前，提前 Tsetup 的时间」就稳住。晚到就采不到。

**Hold 检查：当前捕获沿之后，新数据仍要晚到**

同沿、单周期教学模型：

```text
最早新数据到达 = 发射时钟早到达 + 最小 CK→Q + 最短数据路径延迟
最早允许变化   = 捕获时钟晚到达 + Hold 要求 + Hold 不确定性
Hold Slack     = 最早新数据到达 − 最早允许变化
```

同沿 Hold 无整周期项。异相或派生时钟应按工具的实际边沿关系读报告。即使理想时钟同时到达，最短数据路径也可能不足。忽略不确定性时，20 ps + 10 ps − 40 ps = −10 ps。

**5.13 怎样使用 Pre-CTS Hold 结果**

先查活动 Hold View、最小库数据、约束覆盖和明显短路径。Pre-CTS 的理想时钟结果可用于提前调查。进入 Post-CTS，再用传播时钟和项目要求的 MMMC 条件复查，并按原因选择修复方法。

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

### 八、Innovus 20.10 GUI：打开 Timing 分析入口

:::fig stage3-l15-7.png | 图 17-18：你提供的真实 Innovus 20.10 主界面，已标注顶部 Timing 菜单。原始会话为 Not in Memory。
:::

:::fig stage3-l15-8.png | 图 17-19：Timing 菜单位置放大图，保留真实界面像素。
:::

#### 8.1 GUI 操作步骤

- 从[第 16 课](/lesson/03-45-innovus-lesson14/#l16)验收的 Placement 候选开始，核对 Top 和视图，再运行本课的时序比较。
- 确认底部不再显示 Not in Memory。
- 确认 SDC、MMMC、Liberty 和 RC Corner 已加载。
- 点击顶部 Timing 菜单。
- 在菜单中查找 Report Timing 或 Debug Timing 相关入口。
- 生成 Setup 报告，确认 Path Group、WNS / TNS 和最差路径。
- 打开 Debug Timing / Global Timing Debug，选择一条关键路径。
- 在 Layout Window 中查看 Startpoint、Endpoint 和中间单元的物理位置。

本节截图帮助定位 Timing；文末上机补充使用 Word 原始 Optimization 窗口对照 Pre-CTS DRV。有关实际 Timing Debug 路径操作，请见[第 28 课](/lesson/03-57-innovus-lesson26/#l28)。

### 九、Tcl 实战：生成 Pre-CTS Timing Report

本课先以已完成 Placement 的数据库为基础。运行前建议保存 checkpoint，并确保报告目录存在。

#### 9.1 保存优化前数据库

```tcl
# 保存当前 Placement 数据库，作为分析基线
# 保存数据库快照与恢复所需的配套数据。
saveDesign ../checkpoint/preCTS_timing_baseline.enc
# 查看当前 Placement / Optimization Mode
# 查询放置流程的实际配置。
getPlaceMode
# 查询当前优化设置。
getOptMode
```

#### 9.2 运行 Setup Timing Analysis

```tcl
# 运行 Pre-CTS Setup Timing Analysis
# 输出目录按项目路径修改
# 输出时钟树前的默认类型时序检查，并核对使用的 View。
timeDesign -preCTS -outDir ../reports/preCTS_setup
# 输出关键路径的详细报告（包含 Net 信息）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -net
```

Cadence Innovus User Guide 19.11 / 22.10 均给出 timeDesign -preCTS 及 -outDir 的使用示例，并建议通过 Global Timing Debug 分析违例路径。

#### 9.3 可选：Pre-CTS Hold 初步观察

```tcl
# 可选：如果当前 20.10 版本 / 项目流程支持，生成 Pre-CTS Hold 报告
# 该结果使用 Pre-CTS 时钟条件，只用于初步观察，不是 Hold Signoff
# 输出时钟树前的 Hold 时序检查，并核对使用的 View。
timeDesign -preCTS -hold -outDir ../reports/preCTS_hold
```

如果本机 20.10 的 help / man 不支持上述组合选项，应以本机命令帮助为准，不要强行执行。Hold 的正式修复通常在 CTS 后进行。

#### 9.4 根据流程选择优化命令

```tcl
# 流程 A：已经使用 place_opt_design 集成 Placement + Pre-CTS 优化
# 如果需要增量更新，可按项目流程使用：
# 执行集成的标准单元放置和预时钟优化。
place_opt_design -incremental
# 流程 B：项目采用分开的 Placement / Pre-CTS Optimization 流程
# 在完成 place_design 后，单独执行：
# 执行时钟树前优化，具体范围取决于当前模式。
optDesign -preCTS
# 两套流程是不同的组织方式；不要在不了解项目脚本时重复执行完整优化
```

`place_opt_design` 可以集成 Placement 和 Pre-CTS Optimization；`optDesign -preCTS` 可用于独立的 Pre-CTS 优化流程。具体使用哪种方式，以当前项目主流程为准。

#### 9.5 优化后重新分析并保存

```tcl
# 优化后重新运行 Setup Timing Analysis
# 输出时钟树前的默认类型时序检查，并核对使用的 View。
timeDesign -preCTS -outDir ../reports/preCTS_after
# 重新生成关键路径报告
# 按所选路径、视图和分析类型生成时序报告。
report_timing -net
# 检查 Placement 合法性
# 检查标准单元放置和位置合法性。
checkPlace ../reports/checkPlace_after_timing_opt.rpt
# 保存优化后数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign ../output/placement_preCTS_timing_opt.enc
```

### 十、关键路径 Debug：按顺序定位问题

- 先确认路径是否真正受约束：检查时钟、输入输出延迟、False Path / Multicycle Path。
- 查看 Startpoint、Endpoint 和 Path Group，确认问题属于哪个时钟域或接口路径。
- 比较 Cell Delay 与 Net Delay，判断是逻辑问题还是物理连接问题。
- 检查关键路径是否经过拥塞区域、Macro Channel 或长距离连线。
- 检查关键单元是否为弱驱动单元，是否受 dont_touch / dont_use 限制。
- 检查高扇出 Net、Slew、Capacitance 和 Fanout DRV。
- 一次只尝试一种优化，重新运行时序和拥塞分析。

**Cadence 调试建议** Cadence 建议图形化检查多条关键路径，而不是只看第一条；重点调查 Cell / Net Delay、Buffering、Sizing 和拥塞位置。

### 十一、常见问题与排查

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

:::pitfall 以为降低时钟频率就能修 hold 违例
**现象**：hold 违例了，想着「那我频率降一半总行了吧」。

**事实**：从公式推导看，hold 与时钟周期**完全无关**。

```text
hold 条件：Tlaunch + Tck2q + Tdatapath > Tcapture + Thold + Tuncertainty
对比 setup：Trequire = Tcapture + Tcycle − Tsetup
                                        ↑ 只有 setup 里有 Tcycle
```

因为 hold 比较的是「下一个数据」和「当前捕获沿」，两边都加了同一个 Tcycle，相减时抵消。

**后果**：降频对 hold 一点用都没有，反而让 setup 更松、掩盖了真正的问题。

**记住**：对普通同沿路径，周期影响 Setup；Hold 需检查最短数据路径、时钟偏斜和实际约束。
:::

:::pitfall 看到 OCV 就只记「要乘系数」，不理解为什么
**现象**：知道要设 derate 1.05，但说不清为什么需要，也不知道 OCV/AOCV/SOCV 有什么区别。

**复盘两个问题**：当前分析视图采用哪种变异模型？报告中的共享时钟路径悲观量如何校正？把两项单独记入报告记录。
:::

:::pitfall 只看 WNS 不看 TNS
**现象**：WNS -0.05ns，觉得只差一点，可以直接往下走。

**事实**：WNS 只告诉你最差的那一条。同样是 -0.05：

| 情况 | WNS | TNS | 含义 |
|---|---|---|---|
| A | -0.05 | -0.06 | 只有一条略超，好修 |
| B | -0.05 | -8.0 | 上百条超标，难修 |

**后果**：看 WNS 小就放心，到 CTS 之后发现 TNS 放大成一堆收敛不了的路径。

**做法**：**TNS 判工作量，WNS 判最差程度。** TNS 超 -5ns 通常是结构性问题，要回改 FP。
:::

:::pitfall 用 report_timing 复现不出报告里的那条路径
**现象**：rpt 文件说某路径违例 -80ps，你在工具里 `report_timing -from A -to B`，报出来的却是另一条、数字对不上。

**事实**：从 A 到 B 可能有多条路径（经过不同中间逻辑）。只给起点终点，工具报它认为最差的那条，未必是报告里那条。

**做法**：加 `-through` 指定必须经过的中间点：

```tcl
# 按所选路径、视图和分析类型生成时序报告。
report_timing -from <起点> -to <终点> -through <穿过点>
```

**为什么重要**：如果复现不出来，说明你看的不是同一条路径，之前的分析全白做。
:::


:::check
- 能用一句话说清 setup 与 hold 的区别，并指出哪个与频率有关
- 能用公式说明为什么 hold 与频率无关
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

**步骤 3**　打开截图中的真实窗口核对阶段和项目所需检查项；做单变量试验时保留选择项和日志。如果项目通过集成布局流程自动优化，复用项目脚本的对应模式。修后重读两个视图、Max Tran/Max Cap、面积以及局部拥塞。采用方案前说明为什么是长线、负载或驱动问题。

**验收**　教学例题中，A 的 Max Tran 从 145 ps 降到 92 ps，题设上限 110 ps，但最小延迟视图的 Hold Slack 从 +12 ps 变为 −4 ps。记录早期 Hold 风险并按项目决定回退或继续比较。即使使用 ideal clock，短数据路径、时序约束或时钟不确定度也可能产生负的早期 Hold Slack；实际时钟树建成后须重新判读。参见 [Cadence Innovus 19.11 用户指南 · Post-CTS Timing](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=108)。
