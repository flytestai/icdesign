---
id: 03-64-innovus-lesson33
no: 67
stage: 3
title: 第 35 课时｜Routing 基础与 Global Route 实战
en: Lesson 33: Routing Basics and Global Route
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 学习 Track、GCell、Global Route 与不同网络的布线职责。按规则、网络、层与位置对照拥塞和 Short/Open，判断局部处理或回到上游。
---

## 第 35 课时｜Routing 基础与 Global Route 实战 {#l35}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：Global Route。
- 交付：一个 GCell 资源瓶颈及上游排查路径。
- 跟做范围：同 H/V 容量口径比较。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**07 段第 37–51 与 70–71 行**　把 Metal1–Metal9 的信号层配置、时钟路由类型与全局规划对应起来，区分实际 GCell 供需和工具 routeDesign 的组合入口。保留同窗 H/V 和供电预留。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-route)
:::

:::scene 全局布线图上的一个红格，究竟缺多少条路？
全局布线先把版图切成小格子，估算连接从哪边穿过。每个格边都要分方向比较需求和容量。后面详细布线才会落实到具体金属轨道和过孔。
:::

:::goal 在一条格边上算出缺口，再判断附近是否有实际可走的绕行路径。
:::

### 一、Routing 是什么？先看完整布线流程

> **一句话说清这一课**：前面所有阶段都在**摆东西**（摆宏、摆单元、建时钟树），这一课开始**连线**——把网表里成千上万条连接变成真实的金属线和过孔。先讲清楚金属层和 Via 是立体道路、Track 是车道线、GCell 是把芯片切成小格子，然后分「全局布线（先定大致走哪）→ 详细布线（真正画线）」两步走。

打个比方：布线就像在城市里**送快递**。**全局布线**是先规划「从 A 区到 B 区大概走哪条主干道、过几个路口」，不画具体路线；**详细布线**才是「具体走哪条车道、在哪个路口转弯」。先粗后细，因为全局就知道哪里会堵，提前分流。


:::fig stage3-l33-1.png | 图 1：Routing 先规划 Net 经过哪些区域，再生成实际金属线。
:::

Routing（布线）就是根据网表中的连接关系，把需要连接的 Pin 用金属线和 Via 连起来。可以把芯片想成一座城市：Cell 是建筑物，Net 是道路，Metal Layer 是不同高度的道路，Via 是上下楼层的立交连接。

| 阶段 | 主要任务 | 结果 |
|---|---|---|
| Placement / CTS | 确定 Cell 位置并建立 Clock Tree | 实例位置、时钟网络 |
| Global Route | 为每条 Net 规划经过哪些 GCell | 粗略路径、Route Guide、Congestion |
| Detailed Route | 在具体金属层和 Track 上铺设真实 Wire / Via | 实际连通的布线几何 |
| Post-Route Check | 检查 DRC、Open Net、Timing、SI 等 | 布线质量与后续修复依据 |

本课主要学习 Global Route。它不是把线真正画到具体 Track 上，而是先解决“从哪里走、哪条路资源够不够”的问题。

**最重要的区别** Global Route 是路线规划；Detailed Route 才把金属线和 Via 真正落到芯片版图上。

**术语复习** Track 第 5 课已首次定义；进入布线阶段，它决定了每层金属能走几根线，是拥塞估算的物理基础。

:::term Track | 布线轨道
每一层金属上，线可以落下的**标准位置线**。线的间距由工艺决定，只能落在轨道上。所以「这一片能走几根线」是可以算出来的（区域宽度 ÷ track pitch）。
:::

:::term GCell | 全局布线单元
Global Route 把芯片切成的小方格（通常几个 μm 见方）。它不关心具体走哪条 track，只规划「从哪个格子到哪个格子」，用于粗粒度的容量评估。
:::

:::term Routing Guide | 布线引导
Global Route 的产出：告诉 Detailed Router「这根线大概走这条走廊」。它不是实际金属，只是范围提示。
:::

### 二、Metal Layer、Via：芯片中的立体道路

:::fig stage3-l33-2.png | 图 2：不同金属层位于不同高度，通过 Via 实现上下层连接。层方向仅为教学示意。
:::

芯片不是只有一层金属线，而是由多层 Metal 构成。每一层的金属厚度、宽度、间距、优先方向和 Via 规则由工艺技术文件定义。

#### 2.1 Metal Layer 的作用

- 低层 Metal 通常更靠近标准单元，常用于局部互连。
- 较高层 Metal 通常具有更长距离布线能力，可用于跨区域连接。
- 每层通常有 Preferred Direction，例如水平或垂直，但真实方向以 Tech LEF 为准。
- 布线层的 Width / Spacing / Pitch 直接影响可用 Track 数量和电容 / 电阻。

#### 2.2 Via 是什么？

Via 就像立交桥或楼梯，允许 Net 从一个 Metal Layer 跳到另一个 Metal Layer。Via 必须满足 Enclosure、Spacing、Cut Size 等工艺规则。

| 对象 | 通俗理解 | 工程关注 |
|---|---|---|
| Metal Layer | 不同高度的道路 | 方向、宽度、间距、电阻、电容 |
| Via | 上下层的连接孔 | Cut 数量、Enclosure、可靠性、DRC |
| Via Stack | 连续跨越多层的连接 | 层间规则、寄生、可制造性 |
| Preferred Direction | 道路优先行驶方向 | Tech LEF 定义，不能凭经验假定 |

**注意** 示意图中的 M2 水平、M3 垂直、M4 水平只是便于理解的例子。40nm 项目的真实层方向和 Via 规则必须查工艺 LEF / Tech LEF。

### 三、Routing Track：金属线实际可以走的通道

:::fig stage3-l33-3.png | 图 3：Track 是金属线可以落下的位置，Track Pitch 决定通道间距。
:::

Track 可以理解为道路上的车道中心线。Router 不能随便在任意位置画线，而要遵守工艺定义的 Track Grid 和几何规则。

#### 3.1 Track 数量由什么决定？

- Routing Pitch：相邻 Track 的间距。
- Metal Width：金属线宽度。
- Metal Spacing：相邻 Net 的最小间距。
- Routing Blockage：被 Macro、PG 或其他障碍占用的资源。
- Via 规则：跨层连接需要合法的 Via 位置和 Enclosure。

#### 3.2 Innovus 怎样生成 Track？

Innovus 通常根据 Routing Pitch、Layer Width / Spacing 和 Minimum Via Width 自动生成 Track。若导入的 DEF 中 Track 定义有问题，Cadence 用户指南建议在 Global Route 前检查并使用 add_tracks 修正。

```tcl
# 仅当导入 DEF 的 Track 定义需要修正时考虑
# 执行前先检查项目 Tech LEF / DEF 和本机命令帮助
# 为 Floorplan 增加项目所需的路由轨道。
add_tracks
```

**工程原则** 不要把 Track 当成 GCell。Track 是实际布线可用的通道；GCell 是 Global Route 使用的粗略规划网格。

### 四、GCell Grid：Global Route 为什么要把芯片切成小格子？

**先看例子**　横向要过 13 条线，只能过 10 条，缺 3 条。相邻一行刚好空 3 条，但两端若没有转向或换层空间，这 3 条余量仍然用不上。

:::fig stage3-l33-4.png | 图 4：Global Route 在 GCell 网格中规划一条 Net 的大致路径。
:::

Global Routing Cell（GCell）是全局布线使用的矩形区域。工具把设计区域划分为多个 GCell，再把每条 Signal Net 分配到一串 GCell 中。

#### 4.1 GCell 和 Track 的区别

| 对比 | GCell | Routing Track |
|---|---|---|
| 用途 | 全局路径规划和资源估算 | 实际金属线可用位置 |
| 形态 | 较大的矩形网格 | 按 Pitch 排列的轨道 |
| Global Route 是否使用 | 是 | 不会给每条 Net 指定精确 Track |
| Detailed Route 是否使用 | 作为路径参考 / Guide | 用于实际布线 |

#### 4.2 GCell Capacity 和 Demand

可以用一个简单关系理解拥塞：

Overflow ≈ max(0, Routing Demand − Available Capacity)

- Capacity：该 GCell / Layer 能提供多少可用 Track 资源。
- Demand：Global Router 希望有多少 Net 穿过这个 GCell。
- Demand 大于 Capacity 时就会出现 Overflow。
- Blockage、PG Stripe、Macro Channel、Layer Limit 都会改变可用 Capacity。

**重要** GCell 大小不是一个所有设计都通用的固定值；它由工具和设计配置决定。不要把 GCell 数量当成金属 Track 数量。

### 五、Global Route 与 Detailed Route 有什么区别？

:::fig stage3-l33-5.png | 图 5：左边是 GCell 粗略路线，右边是具体 Metal Track / Via 的实际布线。
:::

| 对比 | Global Route | Detailed Route |
|---|---|---|
| 核心任务 | 规划经过哪些 GCell | 把 Net 真正连接到 Pin |
| 布线精度 | 粗略路径，不指定精确 Track | 精确到 Layer / Track / Via |
| 实际金属线 | 不生成最终详细连线 | 生成实际 Wire / Via 几何 |
| 主要结果 | Route Guide / Congestion 信息 | 真实连接、DRC 结果 |
| 主要问题 | 资源不足、Overflow、Hotspot | Short、Spacing、Open、Pin Access |

#### 5.1 Global Route 做什么？

Cadence 文档说明，Global Router 把布线区域分成 GCell，将 Signal Net 分配到 GCell；它尝试寻找经过 GCell 的较短路径，并避免一个 GCell 被分配超过其 Track Capacity 的 Net。它不会在这一阶段建立实际连接，也不会为 Net 指定 GCell 内的具体 Track。

#### 5.2 Detailed Route 做什么？

Detailed Router 根据 Global Route 规划铺设实际金属线，把 Pin 真正连起来，并执行 Search-and-Repair，定位和修复 Short / Spacing 等问题。

**不要误判** Global Route 成功，不等于 Detailed Route 一定能通过 DRC；Global Route 主要用于判断规划路径和布线资源是否合理。

### 六、Early Global Route、Global Route、Detailed Route 的区别

实际项目中还会看到 Early Global Route（EGR），它与正式 Global Route 不完全相同。

| 阶段 | 主要目的 | 典型使用时机 |
|---|---|---|
| Early Global Route | 快速估算拥塞和布线寄生，辅助 Placement / CTS / 优化 | Pre-Route 早期分析 |
| Global Route | 正式全局布线规划，建立 GCell 路径和 Guide | 进入正式 Routing 流程 |
| Detailed Route | 实际生成金属线 / Via，执行 Search-and-Repair | Global Route 之后 |

Early Global Route 可以用于早期评估 Routing Congestion 和估算寄生；正式 Global Route 则属于 Full Routing 的第一阶段。

```tcl
# Early Global Route：早期估算（按项目 Flow 使用）
# 在当前试摆设计上估算布线资源与拥塞。
earlyGlobalRoute
# Global Route：正式全局布线
# 按实际层和资源进行全局布线规划。
globalRoute
# Detailed Route：正式详细布线，下一课重点讲解
# detailRoute
```

**版本提醒** 不同 Innovus Flow 会自动调用 Early Global Route；不要因为早期已经看到 Congestion Map，就误以为正式 Global Route 已经完成。

### 六之一、三个布线引擎的真实分工（含 sroute）

上面讲了三个阶段。但实际工具里还有**第三个引擎**容易被忽略：`sroute`。

| 引擎 | 命令 | 布什么线 | 为什么单独有它 |
|---|---|---|---|
| **globalRoute** | `globalRoute` | 信号线的粗规划 | 先给走廊 |
| **sroute** | `sroute` | **电源线（PG special net）** | 电源规则特殊，不能和信号混着走 |
| **nanoroute** | `detailRoute` | 信号线的实际金属 | 在走廊里落 track / via |

**sroute = Special Route = 专门走「特殊网络」**

所谓特殊网络，就是**电源和地**（VDD/VSS）。它们和信号线有本质不同：

| 维度 | 信号线 | 电源线 |
|---|---|---|
| 优先级 | 一般 | **最高**（要先占位） |
| 宽度 | 按需 | **必须够宽**（EM 要求） |
| 规则 | 默认 | 特殊（NDR、多打 via） |
| 出问题后果 | 时序变差 | **烧芯片** |

**所以顺序必须是：**

```text
1. sroute（先把电源铺好，占住它要的地盘）
2. globalRoute（在剩下的空间里规划信号走廊）
3. detailRoute（走实际信号线）
```

**如果顺序反了会怎样** 信号线先占满了空间，电源要加宽就加不进去，只能拆掉重来。**这是流程上的硬约束，不是优化建议。**

### 六之二、short 和 open：Route 阶段的两个核心指标

Route 的 Short/Open 总数用于追踪趋势。先核对检查范围和规则，再按信号、时钟、PG、位置和层分组。集中在少数位置的项目可评估局部处理，成片的同类问题应先对照路由容量、前序 Placement 与宏 Pin 接入。工程预检中的残留项和最终放行分别记录；需要关闭的项目按签核规则清零，批准的豁免保留依据。

### 六之三、short 分析三步法：先看位置，再判原因

**第一步 · 对齐窗口。** 恢复报错版本，查两根网、金属层、规则和坐标。叠加同一物理窗口的早期 Congestion Map。两者重合时优先查容量，但仍需确认真实短路的两块金属为什么碰到一起。早期没标记的地方也可能出现局部接入冲突。

**第二步 · 按位置取证。**

| 位置 | 先看什么 | 可验证的改动 |
|---|---|---|
| 顶层边界 | 端口和宏引脚是否正对同一排接入点 | 试对齐端口或分开出线。普通单元确实聚集时再试局部限密 |
| 两块 SRAM 之间 | 截面净宽、穿越总线、PG 占用 | 若多个相邻窗口同向缺轨，比较拉开间距与分流 |
| 存储器拐角 | 转弯和换层处的过孔、包围及最小间距 | 若其他候选点合法，先试局部移动过孔 |

Partial Placement Blockage 控制放置密度，Routing Blockage 才直接约束指定层的走线。临时试验对象按项目流程恢复，保留设计需要的限制。不要为了试布线把所有阻挡一次清掉。

**第三步 · 决定改哪里。** 对重复规则先抽查代表点。若大量短路都与同一种错误的宏抽象、技术文件或层设置有关，先修输入再跑。若相关窗口持续超载、路径绕远且接入不足，才有依据回到 Floorplan。局部冲突按第 38 课保留证据，再做 ECO。

### 六之四、Antenna 与 Crosstalk：Route 阶段的另外两个问题

**Antenna（天线效应）三种修法**

| 手段 | 做法 | 代价 |
|---|---|---|
| 插 buffer | 把长线断开，中间插 buffer | 增延迟和面积 |
| 增加 shape 面积 | 给栅极那段金属加面积 | 占面积 |
| 工具自动修 | 让路由器自己尝试 | 可能修不干净 |

**让工具自动修的两条设置**：

```tcl
# 打开布线器的两项自动修复：天线违例修复 + 自动插天线二极管
setNanoRouteMode -drouteFixAntenna true ;# 允许布线时修复天线违例
setNanoRouteMode -routeInsertAntennaDiode true ;# 允许自动插入天线二极管
```

| 参数 | 作用 | 代价 |
|---|---|---|
| `-drouteFixAntenna true` | 遇到天线违例就尝试修（跳层等） | 改变布线，线可能变长 |
| `-routeInsertAntennaDiode true` | 自动加二极管 | 增加面积和漏电 |

**流程建议**：先让工具自动修一轮 → 看还剩多少 → 剩下的手工处理。**不要一开始就手工一个个修。**

**Crosstalk（串扰）的产生条件**

> 两根走线较长，且并行时，容易引起串扰。

两个条件缺一不可：

| 条件 | 为什么 |
|---|---|
| **长** | 耦合电容与平行长度成正比 |
| **并行且间距近** | 距离越近耦合越强；垂直交叉几乎没影响 |

**修串扰的两个方向**

| 方向 | 做法 |
|---|---|
| 缩短并行长度 | 让线错开、绕一下 |
| 拉开间距 | 加 spacing，或中间插 shielding |

**优先级**（不是所有线都要管）：

```text
必须先管：时钟线、关键路径、高速接口
可以后管：一般数据路径
基本不用管：不关心延迟的控制信号
```

### 七、Routing Guide：给 Detailed Router 的路线参考

:::fig stage3-l33-6.png | 图 6：Routing Guide 表示粗略路径走廊，不是已经完成的真实金属线。
:::

Global Route 会生成全局路径规划。Detailed Router 会把这些路径作为布线参考，再结合实际 Pin Access、Track、Via 和 DRC 规则完成连接。

#### 7.1 Guide 的作用

- 告诉 Detailed Router Net 大致要穿过哪些 GCell / 区域。
- 帮助工具在芯片内分配通道资源。
- 暴露 Macro Channel 或狭窄通道上的资源不足。
- 为后续 Detailed Route 提供路径规划依据。

#### 7.2 Route Guide 与 Bus Guide 不要混淆

| 名称 | 用途 |
|---|---|
| Global Route Guide | 全局布线阶段为具体 Net 产生的路径规划信息 |
| Bus Guide | 用户对特定 Bus 的路径 / Layer / Pattern 约束；部分早期路由场景将其作为软约束 |

**关键区别** Guide 不是最终金属线。Detailed Route 可以为满足实际布线和 DRC 规则而在局部调整。

### 八、Congestion Map：判断芯片哪里发生布线拥塞

**跟做提示**　先记录输入版本、层范围和网格，再从报告定位一个格边。沿拥塞方向向两侧各看一格，画出可能的绕行路线。最后找出一处必须转向或换层的位置。

:::fig stage3-l33-7.png | 图 7：拥塞图颜色表示 GCell 资源使用情况；中右区域是示意 Hotspot。
:::

#### 8.1 在 Global Route 复查第 16 课的白框

恢复同版设计，按原坐标定位，核对统计层、布线方向和网格。Global Route 可能换了网格划分，先对齐物理范围，再比较覆盖该范围的格子。不要按前后的格子编号硬配对。

:::fig stage3-lab-cadence-congestion-values.png | Cadence 指南读数。①核对当前色阶。②蓝色区域 V 51/50，纵向缺 1。③绿色区域 V 52/50，纵向缺 2。两处 H 26/26 都刚好用满。
41,46
91,26
91,72
:::

颜色要跟图例一起读。这张图里绿色区域反而比蓝色多缺 1 个单位。若标记按 Super GCell 合并显示，先核实显示尺度再和报告对照。[Cadence Innovus 19.11 指南，第 1015 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1015)。

**跟做。** 选择一个之前 H 38/33 的窗口，查看 Global Route 的引导范围和跨区网。若水平缺口消失，查相邻格的 V 和换层位置。若总线绕到宏背面，记录绕路的网名和时序余量，交给 Detailed Route 复核。引导区域只说明计划走向，实际线段仍待验证。

#### 8.2 什么是 Hotspot？

Hotspot 是局部集中出现的拥塞区域。即使整个设计的平均 Overflow 不高，一个 Macro 之间的狭窄通道也可能严重拥塞，导致 Detailed Route 很难完成。

#### 8.3 Congestion Analysis Table 怎么看？

- 按 Layer 横向看：每一层有多少 GCell 发生 Overflow。
- 按 Overflow 档位看：是 1～2 条、3～4 条，还是更多额外 Track。
- 看 % GCell OverCon：该层拥塞 GCell 的比例。
- 看 #Total OverCon：全设计总 Overflow。
- 再结合 GUI Congestion Map 看空间分布，判断是不是集中在某个 Macro Channel。

**不要只看总百分比** Cadence 指南明确指出，没有一个适用于所有设计的固定数字能直接决定是否可布线。必须结合 Overflow 分布、严重程度和局部 Hotspot 判断。

### 九、Horizontal / Vertical Congestion：为什么要分开看？

不同 Metal Layer 通常有不同 Preferred Direction。Horizontal Congest 和 Vertical Congest 分别帮助你观察不同方向上的资源压力。

| 现象 | 可能原因 | 优先排查 |
|---|---|---|
| Horizontal Congest 高 | 水平优先层资源不足、横向跨区 Net 过多 | 水平层 Capacity、Macro Channel、PG Stripe |
| Vertical Congest 高 | 垂直优先层资源不足、纵向跨区 Net 过多 | 垂直层 Capacity、Layer Limit、Pin Access |
| Macro 之间热点 | 通道太窄、Macro 太近、Pin 密集 | Floorplan / Macro Channel / Pin Access |
| 某一层特别严重 | 该层被 Blockage / PG / NDR 占用 | Layer Usage、Blockage、NDR、Track |
| 局部 Standard Cell 区域热点 | Placement Density 过高或局部跨区 Net 太多 | Density、Cell Spread、Placement Blockage |

#### 9.1 常见改善方向

- 回到 Placement / Floorplan 评估局部密度和 Macro Channel。
- 检查 Bottom / Top Routing Layer 限制是否过窄。
- 检查 PG Stripe、Routing Blockage 和 NDR 是否占用过多资源。
- 检查 Macro Pin Access、Track Definition 和 LEF Pin Geometry。
- 必要时调整 Net Layer Constraint、Pin Placement 或 Placement Blockage。
- 修复后重新运行 Global Route，确认热点是否真正缓解。

**工程原则** 不要只通过放宽 Congestion 估算参数来让地图变绿。必须确认真实 Routing Capacity 和 Detailed Route 结果。

### 十、Signal Net、Clock Net、Power Net：布线目标不同

:::fig stage3-l33-8.png | 图 8：三类网络的连接目标不同，不能用同一套布线思路。
:::

| 网络类型 | 主要作用 | 重点关注 |
|---|---|---|
| Signal Net | 数据、控制、复位等逻辑互连 | Connectivity、Setup / Hold、SI、DRC |
| Clock Net | 向寄存器 / 时钟单元分发时钟 | Skew、Insertion Delay、Slew、Fanout、SI |
| Power / Ground Net | 为单元提供电源和地 | IR Drop、EM、Via 数量、PG 连通性 |

Clock Net 从电气角度仍属于信号网络，但它有专门的 CTS 结构和时序要求。Power / Ground 通常通过 Special Route 流程建立，不等同于普通 Signal Net 的 NanoRoute。

Cadence 19.11 用户指南还说明，Clock Net 在路由时可被优先处理；文档示例中的默认 Clock Net Weight 为 10，普通 Net 为 2。实际 20.10 Flow 以本机设置和项目脚本为准。

**本课范围** 本课主要讲普通 Signal Net 的 Global Route；Clock Net 和 Power Net 的特殊路由策略将在后续课程中进一步学习。

### 十一、Global Route 之前的检查清单

正式运行 Global Route 前，先确认以下条件：

| 检查项 | 检查内容 | 不通过的风险 |
|---|---|---|
| 数据库 | 恢复正确的 Post-CTS / OptCTS Checkpoint | 在错误阶段或错误版本上路由 |
| Placement | 实例合法、无大量 Unplaced / Overlap | Pin Access 和局部容量不足 |
| PG | Power / Ground Special Route 已按 Flow 完成 | 可能产生 Open Net / 资源错误 |
| Tracks | Tech LEF / DEF Track 定义正确 | Pin Access / Metal1、Metal2 DRC |
| Layer Range | Bottom / Top Routing Layer 符合项目规划 | 路由资源不足或跨层 Via 过多 |
| NDR / Net Attributes | 特殊 Net 的宽度、间距、Shield 约束正确 | 资源被过度占用 |
| Timing / SDC | Post-CTS Timing 信息可用 | Timing-Driven Routing 无法按目标工作 |
| Blockage | Macro / PG / Routing Blockage 正确 | GCell Capacity 估算不准确 |

```tcl
# 如果项目需要限制 Router 可使用的层范围
# layer 名称和命令选项必须与实际技术文件匹配
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -routeBottomRoutingLayer Metal2
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -routeTopRoutingLayer Metal8
# 检查当前 NanoRoute 设置
# 具体查询方式按 20.10 本机命令帮助确认
```

**层范围提醒** Metal2 / Metal8 只是示例。不要在不了解 Macro Pin 所在层、PG Stripe 和可用 Via 的情况下随意限制 Routing Layer。

### 十二、Innovus 20.10：执行 Global Route 的实际操作

:::fig stage3-l33-9.png | 图 9：真实 Innovus 20.10 主界面截图。标注 Route 菜单、All Colors 和右侧 Layer 面板；原始状态显示 Not in Memory。
:::

#### 12.1 GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复第 34 课之后项目允许进入 Routing 的数据库副本。
- 确认设计已经载入，底部不再显示 Not in Memory。
- 确认 Placement、CTS / OptCTS、PG 和 Track 定义满足项目 Flow。
- 点击顶部 Route 菜单。
- 选择 NanoRoute → Route。
- 在 NanoRoute 表单中选择 Global Route，不选择 Detail Route。
- 点击 OK，等待 Global Route 完成。
- 查看 Innovus Log 中的 Congestion Analysis Table。
- 保存当前数据库为 groute Checkpoint。
- 打开 Congestion Map，检查 Horizontal / Vertical Congestion 和局部 Hotspot。

#### 12.2 Congestion Map GUI 显示步骤

- Global Route 完成后，切换主窗口的 Physical View。
- 点击右侧 All Colors 按钮，打开 Color Preferences。
- 选择 View Only 标签页。
- 使 Congestion 视图可见。
- 勾选 Horizontal Congest 和 Vertical Congest。
- 回到 Layout View，观察颜色分布和局部热点。
- 放大 Macro Channel、Standard Cell 高密度区域和边界区域，分析热点来源。

以上菜单路径和显示步骤依据 Cadence Innovus User Guide 19.11；你的 20.10 界面可能因补丁和 UI 模式略有不同。

#### 12.3 Tcl 命令方式

```tcl
# 先确认数据库和 Routing 配置正确
# 执行正式 Global Route
# 按实际层和资源进行全局布线规划。
globalRoute
# 保存 Global Route 数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign groute
```

**非常重要** globalRoute 会改变当前数据库。执行前先保存独立 Checkpoint；不要在唯一的 Post-CTS 数据库上直接试验。

### 十三、Global Route 结果怎么看？常见问题怎样排查？

Global Route 完成后，不是只看命令是否返回成功。需要检查 Log、Congestion Analysis Table 和 GUI Congestion Map。

| 现象 | 可能原因 | 优先排查 |
|---|---|---|
| 某一层 Overflow 特别高 | 该层 Track Capacity 不足或被 Blockage 占用 | Preferred Direction、Layer Limit、PG Stripe、NDR |
| Macro Channel 热点 | Macro 间距太小、Pin 集中、通道太窄 | Macro Placement、Channel Width、Pin Access |
| Horizontal Congest 高 | 水平层资源不足 | 水平层 Capacity、Net 分布、PG 资源 |
| Vertical Congest 高 | 垂直层资源不足 | 垂直层 Capacity、Routing Layer 范围 |
| Open Net 警告 | Track / Pin Model / PG Route / Option 冲突 | check_tracks、LEF / DEF、PG 连接 |
| 局部 DRC 风险高 | Pin Access、Track、Blockage 或布线规则问题 | Tech LEF、Cell LEF、Macro Pin、Track 定义 |

#### 13.1 Open Net 特别提醒

Cadence 用户指南指出，Detailed Route 中 Pin Modeling、Routing Track、Floorplan 或 NanoRoute 参数冲突可能造成 Open Net；Global Route 阶段缺失 Power / Ground Routing 也可能造成 Open Net 警告。

```tcl
# 检查部分 Track / Pin Access 相关问题
# 具体选项按本机 20.10 man check_tracks 确认
# 检查已建立的布线轨道。
check_tracks
```

#### 13.2 不要轻易用 Ctrl+C 强制停止

Cadence 用户指南警告：在 Global / Detailed Route 过程中按 Ctrl+C 中断，工具会在安全点停止，但数据库只适合 Debug，不应保存后继续作为正式设计使用。

**正确做法** 如果确实需要中止，按工具中断流程处理；恢复到上一个完整保存的 Checkpoint，再修改配置并重新运行。

### 十四、完整 Tcl：Global Route 教学模板

以下模板只执行 Global Route，不执行 Detailed Route。所有 Layer 名称和项目检查项必须替换为实际配置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Global Route Teaching Template
# Verify commands and options with local man / project flow.
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "global_route_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save input database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/pre_global_route.enc"
# 2. Confirm design stage and routing inputs
# 列出当前约束中的时钟及其定义。
report_clocks
# 列出分析视图及 Setup/Hold 使用状态。
report_analysis_views
# 3. Optional: set routing layer limits only when
# required by project routing plan.
# Replace Metal2 / Metal8 with real technology layers.
#
# setNanoRouteMode -routeBottomRoutingLayer Metal2
# setNanoRouteMode -routeTopRoutingLayer Metal8
# 4. If imported DEF has faulty track definitions,
# review and correct tracks before global routing.
# add_tracks
# 5. Run Global Route only
# 按实际层和资源进行全局布线规划。
globalRoute
# 6. Save Global Route checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/groute.enc"
# 7. Review the Innovus log:
# - Congestion Analysis Table
# - Open Net warnings
# - Layer-wise overflow
# - Total overflow / hotspot distribution
# 打印所示变量、提示或查询结果，供练习时核对。
puts "GLOBAL ROUTE FINISHED: $run_id"
```

**本课脚本边界** 本模板不执行 detailRoute 或 routeDesign。下一课再学习 Detailed Route、Search-and-Repair、Via / Track 冲突和 DRC 收敛。

**实机对照 ·** 对照当前 Global Route 运行编号，读取各方向统计，选最差窗口并记录对应层。

:::fig innovus-doc-27.png | 真实 Innovus 命令窗口。①确认执行的是拥塞查询。②读取报告的总体与方向分项，再回版图定位窗口。
30,14
35,59
:::

:::lab 上机练一遍
1. 恢复项目允许进入 Routing 的数据库副本，记录 Top、Run ID、Innovus 20.10 版本。
2. 确认 Placement、CTS / OptCTS、PG 和 Track 定义已完成。
3. 记录项目允许使用的 Bottom / Top Routing Layer。
4. 查看 Tech LEF 中 Metal Layer 的 Preferred Direction、Pitch、Width 和 Spacing。
5. 在 Layout View 中打开 Metal / Via 图层，观察层可见性。
6. 解释 Metal Layer、Via、Routing Track 三者的区别。
7. 查看 GCell Grid，解释 GCell 与 Track 的不同。
8. 检查当前 Routing Layer Range、NDR、Blockage 和 PG Stripe。
9. 执行 globalRoute 并保存 groute Checkpoint。
10. 读取 Log 中的 Congestion Analysis Table。
11. 打开 Horizontal Congest 和 Vertical Congest Map。
12. 定位一个局部 Hotspot，记录所在区域和拥塞层。
13. 分析热点可能来自 Macro Channel、Placement Density、PG Stripe 还是 Layer Limit。
14. 检查 Open Net / Track 相关警告。
15. 保存 Global Route 数据库、Log、Congestion 截图和分析结论。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 只看颜色判断能否布通
同一块设计，调整显示阈值就能改变颜色。保留原图例和数值，比较同一窗口、同一层、同一方向的需求、可用资源和引脚接入条件。
:::

:::pitfall 先跑 detail route 再想电源
**现象**：急着看布线效果，先 `detailRoute`，再回头补 PG。

**事实**：电源线**优先级最高、线宽最宽**，必须先占位置。信号线先布了，电源就挤不进去。

**后果**：只能拆掉信号线重布，前面几小时的算力白费；或者强行塞进去导致大量 DRC。

**正确顺序**：`sroute`（电源）→ `globalRoute`（信号走廊）→ `detailRoute`（实际金属）。**这是硬约束，不是优化建议。**
:::

:::pitfall 全局溢出达标就宣布通过
Global Route 可以估计接入风险，但实际线形、过孔和相邻轨道的冲突仍需 Detailed Route 验证。完成后核对连通性、DRC 和提取后的时序。无论短路数量多少，都要跟踪处理并满足项目放行要求。
:::

:::quiz
整块平均溢出很低，宏出口却连着五格都超量，先看哪里？|先查这五格和两端的替代通道。连续短缺比孤立热点更难借道，平均值会掩盖出口风险。
Global Route 和 Detailed Route 的分工是什么？|Global Route 按 GCell 网格估算每条边的需求和容量、给出大致走向与拥塞；Detailed Route 才真正按轨道和 DRC 画线。
为什么布线要分 H（水平）和 V（垂直）两个方向看拥塞？|不同金属层有优先方向，横向线和纵向线走不同层，某个方向缺轨道不能靠另一个方向的余量抵消。
什么是 GCell？|全局布线把芯片切成的小格子，布线器按格子统计跨边界的轨道需求和容量。
short 和 open 分别是什么？|short 是两条不该连的线碰在一起（短路），open 是该连的线没连上（断路）。
Routing 阶段出现大量 short，先查哪里？|先看 short 集中在哪个区域，对照早期拥塞图和 floorplan；成片出现多半是上游资源不够，别只在 route 里硬修。
Antenna（天线效应）和 Crosstalk（串扰）分别是什么问题？|天线是长金属收集电荷损伤栅氧，靠跳层/加二极管解决；串扰是相邻线耦合干扰，靠间距、屏蔽、驱动调整。
Routing Guide 是干什么的？|给详细布线器一个「建议走哪」的参考区域，引导它绕开或优先走某片，减少盲搜和拥塞。
开始 Global Route 前要检查哪些？|数据库版本、PG 网、时钟树、约束/视图、blockage 和 track/gcell 设置是否都正确。
:::
:::

:::check
- 能说出 Route 在流程中的位置，以及它后面还要验什么
- 能解释金属层的方向性以及为什么
- 能区分 Track / GCell / Guide 三个层次
- 能说清三个引擎的分工，知道顺序为什么不可调换
- 会读 congestion map 定位，用 overflow 数字判断
- 能根据短路位置、冲突对象和容量证据判断局部修复还是回到上游
- 理解 Global Route 通过不等于布线成功
:::
