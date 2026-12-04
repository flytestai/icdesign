---
id: 03-40-innovus-lesson9
no: 42
stage: 3
title: 第 10 课时｜Floorplan 电源规划：供电网络基础与 Ring / Stripe
en: Lesson 9: Powerplan Basics and PG Network
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Powerplan 是建立 VDD/VSS 供电网络的过程，公司里一般由 DFP 部门负责脚本，本课目标是看懂结构、判断好坏、知道往哪查。内容覆盖完整体系：为什么需要（稳定供电/降 IR/降 EM/支持时序）、由什么组成（Bump→Ring→Stripe/Mesh→Via→Rail 五级）、三种拓扑怎么选（Stripe/Mesh/局部加强）、八个规划步骤、四个参数估算公式（I=P/V、ΔV=I×R、J=I/A、R=ρL/A）、多电压域与 macro 供电、IR/EM 四类验证与七步排查、七种优化手段与设计 Checklist。
---

## 第 10 课时｜Floorplan 电源规划：供电网络基础与 Ring / Stripe {#l10}

:::goal 能说出 Follow Pin / Power Ring / Power Stripe 三种结构各自给谁供电、三者怎么接力；能解释 EM 为什么会把线「吃掉」（侵蚀与堆积）、为什么金属必须留两层给 top；能在 Innovus 里建立 Global Net Connection、画出 Core Ring 与 Stripe 并让它们真正连通；能用 verifyConnectivity 查 VDD/VSS 有没有 open、用 verify_drc 查几何违规；能说出删电源线时 -use 和 -shape 两个参数必须同时给的原因。
:::
:::scene 这一步之前，版图上是一块「没有电」的地——单元摆上去也不工作，因为没人给它们送 VDD 和 VSS。Powerplan 就是给整块芯片铺一套供电网：从外部的 pad 进来，绕一圈 Ring，穿过 Stripe，最后贴到每一行单元的 Follow Pin 上。**这一步做错了后面全废**——供电不够，芯片跑不起来；线打得太宽，信号线没地方走。
:::

### 一、为什么需要 Powerplan？

Powerplan（电源规划）是在物理设计中建立 VDD / VSS 供电网络的过程。它要把电源从芯片供电入口分配到 Core 内部的标准单元和 Macro，并保证网络具备足够的导电能力、合理的压降和可制造性。

**先说一个能让你心里有底的事实**

> **Powerplan 的脚本在公司里一般由 DFP 部门（Design For Power / 电源专门团队）负责。这个脚本很难写，出问题最大、最多——因为设计太复杂。**

这意味着：

| 对你的影响 | 说明 |
|---|---|
| 你不需要把每个 PG 脚本细节都搞懂 | 大公司里这块有专职团队 |
| 但你要**看得懂结构、判断得出好坏** | 否则别人给你什么你就用什么，出了问题不知道从哪查 |
| 面试问这块相对较少 | 因为它是专门方向，不是通用技能 |

**这一课的目标** 不是让你成为 PG 脚本专家，而是让你**看懂了能判断、出问题是知道往哪查**。本课后面那些命令，重点在「这个参数改大改小会怎样」，而不是背语法。

**Powerplan 的目标只有一个**

> **建立一个强壮的供电网络，避免 IR Drop 和 EM 现象。**

就这一句。所有参数（线宽、间距、层、Via 数量）都是在为这一件事服务。反过来说，**判断一次 Powerplan 做得好不好，也只问两件事**：

```text
(1) 压降够不够小？（IR Drop 达标）
(2) 电流密度会不会烧线？（EM 达标）
```

**两个都要，缺一不可**：IR 达标但 EM 超了，芯片用几个月后批量失效；EM 达标但 IR 超了，芯片一上电就跑不动。

**具体要做成什么样**

- 降低 IR Drop（电压降），避免单元实际工作电压低于设计要求。
- 降低电流拥挤和局部电迁移（EM）风险。
- 让 Core 内不同区域获得相对均匀、可靠的供电。
- 为后续 Placement、CTS、Routing 和 Signoff 提供电源基础。

:::fig pp-why-compose.jpg | 图 10-1 Powerplan 全貌。左上「为什么需要」四条（稳定供电/降 IR/降 EM/支持时序收敛），右上「由什么组成」多层级供电剖面（Bump→Ring→Stripe→Via→Rail→std cell），左下「五个核心指标」，右下「本课讲什么」。
:::

**这一张图就是整个 Powerplan 的骨架**，值得先看两分钟。它把三件事说清了：

```text
为什么做（四个理由）
  ↓
由什么组成（五个层级，从封装一直到 std cell）
  ↓
用什么衡量（五个指标）
```

**左侧：四个"为什么"其实分两对**

| 目标 | 和谁配对 |
|---|---|
| **稳定供电** | 是总目标，后面三条是它的具体化 |
| **降 IR Drop** | 解决「电压降太多，单元跑不动」 |
| **降 EM 风险** | 解决「电流密度太高，线会烧断」 |
| **支持时序收敛** | 供电稳了，延迟才稳，时序才收敛 |

**注意第四条容易被忽略**。很多人以为供电只跟功能有关，其实 **IR Drop 会直接影响延迟**——电压低了，单元变慢，setup 就违例。所以 Powerplan 做不好，**时序问题可能是它引起的**，而不是 CTS 或 place 的错。

**右侧：五个层级，从外到内**

这张图的立体剖面是理解 Powerplan 的关键，按从上到下：

| 层级 | 在图上的位置 | 作用 |
|---|---|---|
| **Bump / Pad** | 最上面的球 | 与封装相连，电源入口 |
| **Power Ring** | 顶层那圈框 | 汇总并分发电流 |
| **Stripe / Mesh** | 中间交错的条 | 低阻抗、大电流通路 |
| **Vias** | 竖直的小柱 | 连接不同层的金属 |
| **Standard Cell Rails** | 最底层的细条 | 给单元就近供电 |

**关键认知：这是一个「逐级降压、逐级扩流」的结构**

```text
封装 bump（粗，电流集中）
  ↓ 电要散开
Ring（一圈，横向铺开）
  ↓ 电要进核心
Stripe/Mesh（网格，铺满整个 Core）
  ↓ 电要到每个单元
Rail（每行一条，最细最密）
```

**为什么必须这样分层** 因为电流从少数几个 bump 进来，要分给几十万个单元。**不可能用一根粗线直达**——必须逐级分流，把「少数点的大电流」变成「大面积的均匀小电流」。

**左下：五个核心指标（后面会逐个讲）**

| 指标 | 一句话 | 正常范围 |
|---|---|---|
| **ΔV（IR Drop）** | 电源网上的电压降 | ≤ 5%~10% VDD |
| **J（电流密度）** | 单位截面积的电流 | 低于工艺 EM 限值 |
| **Margin（压降裕量）** | 压降和上限的余量 | ≤ 5% VDD 留余量 |
| **Noise（SSN）** | 开关同时翻转引起的电压波动 | 抑制在容差内 |
| **DFM（可制造性）** | 满足工艺版图规则 | 最小线宽/间距/密度 |

**这五个指标里，前两个是硬指标**（IR 和 EM），后三个是保证前两个在真实场景下仍然成立的补充条件。

#### 1.1 VDD、VSS 与 PG Network

:::fig pp-path-terms.jpg | 图 10-2 左侧「什么是 Powerplan」四条定义（定义/范围/作用/关键要素）与中间「典型供电路径」五级箭头；右侧是完整的立体供电路径图（VDD 从 bump 进、VSS 从另一组 bump 出）；左下是十个必懂的术语；右下是设计目标与「电流流动与压降」示意图——Vin 沿线经过 R1/R2/R3 逐段下降，末端 Vout 最低，ΔV = I×R。
:::

**先记住一句话**：

> **VDD 和 VSS 构成一对完整的供电网络——一个"送电进来"，一个"把电收回去"。**

**为什么 VSS 也是供电网络的一部分** 很多人只关注 VDD，觉得 VSS 是"地"不重要。其实**电流必须形成回路**：从 VDD 流进单元，做完功之后必须从 VSS 流回电源。**VSS 网络的电阻同样会造成压降**，同样会出问题。而且 VSS 的压降会表现为"地弹"（ground bounce），比 VDD 压降更隐蔽。

**十个必懂术语**

| 术语 | 含义 | 为什么容易出错 |
|---|---|---|
| **VDD** | 芯片工作电源（正电源），如 1.0V、0.8V | 名字不固定，可能是 VDD/VCC/VDD_CORE |
| **VSS** | 参考地（电源负极），通常 0V，作为电流回路 | 同样不固定，可能 VSS/VGND/GND |
| **PG Net** | 电源/地网络（Power/Ground Net） | 必须和实例的 PG Pin 正确映射 |
| **IR Drop** | 电源线电阻引起的电压下降，ΔV = I×R | 分静态（平均电流）和动态（瞬时电流） |
| **EM** | 电迁移，高电流密度下金属原子迁移导致失效 | 是慢性病，几个月才爆发 |
| **Via** | 连接不同金属层的垂直通道 | 有电阻和电流承载上限 |
| **Decap** | 去耦电容，局部提供/吸收电流 | 缓解动态 IR，但占面积有漏电 |
| **SSN** | 同步开关噪声——多个 IO 同时翻转引起的瞬态波动 | 和 IR Drop 不是一回事，但常被混为一谈 |
| **Bump/Pad** | 与封装连接的入口 | 数量和分布直接决定供电源头能力 |
| **Rail** | 标准单元电源轨 | 最细最密，是"最后一公里" |

**「电流流动与压降」那张小图值得单独说**

图里画的是一条电阻链：`Vin → R1 → R2 → R3 → Vout`，下方是压降曲线——**从左到右一路往下掉，末端的 Vout 最低**。

```text
Vin (bump 处，电压最高)
  ↓ 经过 R1，压降 I×R1
  ↓ 经过 R2，再降 I×R2
  ↓ 经过 R3，再降 I×R3
Vout (最远的单元处，电压最低)
```

**这就是 IR Drop 的本质**：不是"电源不够"，而是**电流经过电阻，电压就掉下来了**。

| 想降低 ΔV | 怎么做 | 代价 |
|---|---|---|
| 减小 **I** | 降低功耗 | 影响性能 |
| 减小 **R** | 加宽线、多打 Via、换高层 | 占资源、成本高 |

**为什么把单元放在离 bump 远的地方会出问题** 因为它经历的 R 更多，压降更大。这也是为什么 **Powerplan 要和 Floorplan 协同**——高功耗模块不能摆在离电源最远的地方。

**两类容易混的压降**

| 类型 | 起因 | 特征 |
|---|---|---|
| **IR Drop**（电阻性） | 稳态电流流过电阻 | 持续存在，影响所有单元 |
| **SSN / 地弹**（感性） | 电流突变，封装电感响应 | 瞬态，只在开关瞬间出现 |

**为什么要区分** 因为**修法完全不同**：IR Drop 靠降电阻（加宽、加密、加 Via），SSN 靠加 decap 和优化回流路径。用错方法等于白做。

**已有的术语卡（后面章节还会重复提到）**

| 名称 | 含义 | 注意事项 |
|---|---|---|
| VDD | 电源正端 / 供电网络 | 实际电压值由设计与工艺条件决定，不固定为某个数值 |
| VSS | 地 / Ground 网络 | 常作为 0V 参考网络，但应以项目电源定义为准 |
| PG Pin | 单元或 Macro 上的 Power / Ground 物理引脚 | Pin 名称可能是 VDD/VSS，也可能是 VPWR/VGND 等 |
| PG Net | 全局或电源域中的电源 / 地网络 | 必须与实例 PG Pin 正确映射 |

#### 1.2 Powerplan 与 IR Drop / EM

IR Drop 是电源网络电阻造成的电压下降；电流越大、路径电阻越大，压降通常越明显。EM（Electromigration，电迁移）与金属中的电流密度和使用条件有关，电源线过窄或电流过大可能增加可靠性风险。

**本课不做数值签核** 本课讲电源网络结构和基础建网，不会仅凭 Ring / Stripe 的外观判断 IR Drop 或 EM 是否合格。真实项目需要结合功耗、电流、工艺规则和后续 Power Integrity 分析。

:::term PG Network | Power/Ground 网络
芯片内部的**供电配电网**，由 VDD（电源）和 VSS（地）两套网络构成。它不是一根线，而是一整套从粗到细的结构：Ring → Stripe → Follow Pin，一路接力把电送到每个单元。
:::

:::term Follow Pin | 跟随引脚
沿着**每一行标准单元**横向延伸的电源轨。名字的来源是它「跟着每一行单元走」——单元排到哪，它就跟随到哪，把这一行的 VDD/VSS 引脚串起来。
:::

:::term Power Ring | 电源环
绕着 Core 外围一圈的粗金属框，主要给 **macro（SRAM 等）** 供电。因为 macro 的电源引脚分布在它自己边缘，不像 stdcell 那样统一在行首行尾，所以要绕一圈让每个引脚都能就近接上。
:::

:::term Special Route | 特殊布线
专门布**电源地（special net）** 的布线方式，用 `sroute` 命令。它和普通信号布线分开做，因为电源线宽、规则特殊、优先级最高，混在一起布会把电源规则改坏。
:::

### 二、电源网络的基本结构

典型的数字芯片 PG 网络通常分层连接：供电入口 → Core Ring → Power Stripe → Via / Via Stack → 标准单元 Power Rail / Macro PG Pin。不同项目的 Pad Ring、Core Ring、Block Ring、Power Domain 和金属层分配会有所不同。

:::fig stage3-l9-2.png | 图 10-3 电源网络分层结构示意图（层号为教学示例，实际以 PDK 为准）
:::

| 结构 | 主要作用 | 本课学习重点 |
|---|---|---|
| Power Ring | 围绕 Core 建立闭合的 VDD / VSS 主干 | 理解 Ring 的层、宽度、间距和偏移 |
| Power Stripe | 在 Core 内部按一定 Pitch 分布的电源条带 | 理解方向、宽度、Spacing、Pitch 和 Offset |
| Via / Via Array | 连接不同金属层上的同网形状 | 本课先认识概念，下一课深入生成与检查 |
| Power Rail / Follow Pin | 标准单元 Row 内的局部供电轨 | 下一课学习与 Ring / Stripe 的连接 |
| Macro PG | SRAM / ROM 等 Macro 的专用电源引脚或供电结构 | 下一课学习 Macro PG 连接 |

注意：M1 到高层金属的实际分工由 Technology LEF、金属层方向、厚度、电阻、PDK 规则和项目约束决定。不能把某个工艺的 M5 / M6 / M7 配置直接照搬到另一套 40nm PDK。

#### 1.3 三种电源结构必须分清

初学者最容易搞混的是：电源网络到底有几种「线」？它们各管什么？

:::fig proj-image30.png | 图 10-4 三种电源结构的对比。Follow Pin 贴着一行行单元走，Ring 绕在四周，Stripe 纵横穿过整个 Core。
:::

| 结构 | 中文 | 形状 | 给谁供电 |
|---|---|---|---|
| **Power Rail / Follow Pin** | 电源轨 / 跟随脚 | 沿每一行单元横向延伸的细线 | **标准单元**（stdcell） |
| **Power Ring** | 电源环 | 绕着 Core 一圈的粗框 | **Macro（mem）** 为主 |
| **Power Stripe** | 电源条带 | 纵横穿过 Core 的网格线 | 把电从 Ring 送到各区域 |

:::fig pp-hierarchy-topo.jpg | 图 10-5 左上「五级层次结构」立体图（Bump→Top Metal→Ring→Vertical/Horizontal Stripe→Mesh→Macro Rail→Cell Rail）；右上「三种常见拓扑」对比（条带式 Stripe / 网格式 Mesh / 局部加强式 Local Reinforcement）；左下「各层作用总结」六行表；右下「六条规划原则」+ 电流扩散示意图（左边分配不足形成局部热点，右边网格分配均匀）。
:::

**这张图补上了前面没讲的一个概念：Mesh（网格）**

前面只讲了 Ring 和 Stripe 两种结构。实际上**工业上常用三种拓扑**，各有适用场景：

| 拓扑 | 结构 | 优点 | 缺点 | 适用场景 |
|---|---|---|---|---|
| **条带式（Stripe）** | 一组平行粗条 | 结构简单、面积开销小、易实现 | 横向分配能力弱，可能出现压差（IR Drop 较大） | 中小规模设计 |
| **网格式（Mesh）** | 纵横交错的网格 | 二维均匀分配，IR Drop 小，供电更稳定 | **金属面积开销大、布线复杂、成本较高** | 大功耗、高密度设计 |
| **局部加强式** | 在特定区域额外加密 | 在高功耗/关键区域局部加密，提升局部供电 | 需要额外规划资源和空间，增加布线压力 | macro 密集/时钟区域 |

**怎么选——按设计的"功耗密度"和"时序要求"**

```text
功耗小、面积敏感    → 条带式够用
功耗大、IR 要求严   → 必须用网格式（Mesh）
局部有热点（如 CPU core）→ 条带式 + 局部加强
```

**这解释了为什么大芯片的电源网看起来像"棋盘"** 因为 Mesh 是纵横网格，视觉上就是方格。**这不是为了好看，是为了二维均匀分配电流。**

**五级层次结构：为什么是这五层**

图里左侧的立体剖面把五层标得很清楚，配合右侧那句「常用承载长距离供电的层（由上到下）」：

| 层级 | 承载什么 | 为什么在这一层 |
|---|---|---|
| **Top Metal** | 全局/芯片级、最低阻抗 | 最厚、最宽，电阻最小 |
| **Power Ring** | 芯片周边汇流 | 绕一圈把电汇集起来 |
| **Stripes** | 全局分配、长距离传输 | 中高层，能横跨整个 Core |
| **Mesh** | 大面积均匀分配 | 网格结构铺满 |
| **Macro Block Rails** | 宏模块内部 | 局部专用 |
| **Standard Cell Rails** | 单元级接入 | 最底层 M1，最细最密 |

**一个容易忽略的原则：不对称也未必错**

图里右下角有个「电流扩散示意图」，左右对比很清楚：

```text
左：分配不足 → 电流集中在中心 → 局部高温红色 → IR Drop 大
右：网格分配 → 电流均匀扩散 → 温度均匀绿色 → 供电稳定
```

**这张图说明的不是"对称就好"，而是"均匀才好"**。物理上的对称分布是手段，目的是让电流分布均匀。

**六条规划原则（这是本节最该记住的）**

| # | 原则 | 说明 |
|---|---|---|
| 1 | **对称分布** | 电源网络在版图上尽量保持对称，降低 IR Drop 与电压不均 |
| 2 | **优先主干后细化** | 先规划 Ring 与主干 Stripes/Mesh，再按需求逐级细化局部网络与 Rails |
| 3 | **关键区域加密** | 对高功耗、时钟、存储器等关键区域，进行局部加密（加宽/加密条带或网格） |
| 4 | **跨层通过 via 阵列降低阻抗** | 在层间使用充分的 via 阵列，减小层间连接电阻，提升垂直导通能力 |
| 5 | **避免阻断布线资源** | 在满足供电性能的前提下，合理控制金属占用，预留足够的信号与时钟布线通道 |

**第 5 条是最容易被忽略的**：电源线画得越多越好吗？**不是。** 电源占用的金属多了，信号线就没地方走。所以这是**权衡**，不是"越多越好"。

**"优先主干后细化"这条原则的实际意义**

```text
先定：Ring 多宽、Mesh 多密（决定整体供电能力）
  ↓
再定：局部哪里需要加密（决定热点能不能压下）
```

如果反过来做——先到处加密，再发现主干不够——就要重做。**这和"先定 Die 再定 Core"是同一个道理：先定大框架。**

**为什么 Follow Pin 叫「跟随」** 因为它**跟着每一行单元走**。每一行 cell 都有 VDD/VSS 引脚，Follow Pin 就是沿着这一行把它们串起来的轨。名字很形象：单元排到哪里，它就跟随到哪里。

**为什么 Macro 主要靠 Ring** Macro 的电源引脚通常在它的边缘，而不是像 stdcell 那样统一在行首行尾。所以给 macro 供电，是在它周围绕一圈 Ring，让它的引脚都能就近接到环上。

**Stripe 的角色是「中转」** Ring 只在四周，离 Core 中心很远。要让 Core 中间那些单元也拿到电，就得靠 Stripe 把电从 Ring 引进来，形成一张网。

**三者的接力关系**

```text
Pad / Bump（外部供电）
  ↓
Power Ring（绕一圈，主要供 macro）
  ↓
Power Stripe（纵横穿过 Core，把电送到各区域）
  ↓
Follow Pin（沿每一行，供这一行的 stdcell）
  ↓
标准单元的 VDD/VSS 引脚
```

**记住这条链的好处**：以后 IR Drop 出问题，你能判断是哪一段断了——是 Ring 不够宽？Stripe 太稀？还是 Follow Pin 没接上？**不同段的问题，修法完全不同。**

**1.3.1 Rail 和 Stripe 的八个维度对比（最容易混的一对）**

初学者最容易把 Power Rail（Follow Pin）和 Power Stripe 搞混——名字都带 "power"，都长得像线。但它们**在八个维度上几乎完全相反**：

:::fig pp-rail-vs-stripe.png | 图 10-6 Power Rail 与 Power Stripe 的完整对比。左边一列是维度，中间是 Rail，右边是 Stripe——最关键的差异是「谁决定」和「能不能改」这两行。
:::

| 维度 | Power Rail（电源轨） | Power Stripe（电源条带） |
|---|---|---|
| **位置** | 每一行 std cell 的上边缘 / 下边缘 | 贯穿 Core 内部，一拉到底 |
| **所在层** | **最低层 M1**（部分库是 M0 或 M2） | **中高层 M3 ~ M9+** |
| **方向** | **只能沿 Row 方向**（横向） | **横、竖都有** |
| **宽度** | 极窄，**0.1 μm 量级** | 宽，**1~5 μm 量级**（差 10~50 倍） |
| **长度** | 一行一段 | 贯穿整个 Core |
| **谁决定** | **标准单元库画死的** | **后端自己定** |
| **生成方式** | `sroute` 的 follow pin（跟着 cell 的 pin 走） | `addStripe` |
| **电气角色** | **最后一公里**，电直接进 cell | **主干输配**，把电铺满整个 Core |
| **能否修改** | **基本不能动** | 主要调节手段，随便改 |

**这三行是关键**

**① 谁决定 —— 决定了你的自由度**

- **Rail 由库决定**：标准单元的 VDD/VSS 引脚位置是芯片设计时固定的（在库的 LEF 里），所以 Rail 只能跟着走。你没法「把 Rail 挪个位置」。
- **Stripe 由你决定**：宽度、间距、层、数量全是你画的，也是你调 IR Drop 的**唯一主要手段**。

**所以 IR Drop 超标时，能改的只有 Stripe（和 Via），改不了 Rail。** 这一点想清楚，排查方向就明确了。

**② 层和宽度 —— 差了 10~50 倍**

```text
Rail  : M1，宽 0.1 μm —— 极细，电阻大
Stripe: M3~M9，宽 1~5 μm —— 粗壮，电阻小
```

为什么差这么多？因为两者承担的电流完全不是一个量级：Rail 只负责「这一行的几十个 cell」，Stripe 负责「整个 Core 的电流主干」。

**③ 电气角色 —— 「最后一公里」和「主干输配」**

这个类比很好用：

```text
Stripe  = 城市主干道（宽、少、承载大流量）
Rail    = 小区门口的路（窄、密、最后一公里送到家）
```

**为什么 M1 最容易出问题** 因为 Rail 在 M1（最细的层），宽度只有 0.1μm 量级。**整个供电链路的瓶颈往往就在这最后一公里**——这也是先进工艺 IR Drop 特别严重的原因（后面 Via Pillar 那节会讲）。

**1.3.2 Stripe 是怎么压在 Rail 上的**

知道两者各是什么之后，看它们怎么接起来——这张图把关系画得很清楚：

:::fig pp-stripe-on-rail.png | 图 10-7 横向 VDD stripe 压在 VDD rail 上。蓝色细线是 Rail（M1，每行上下各一条），蓝色粗竖条是 VDD Stripe，橙色是 VSS Stripe，深色小方块是 Via Pillar——它就是打通上下层的那个「柱子」。
:::

**这张图要看出三件事**

| 看什么 | 说明 |
|---|---|
| **Rail 是横的、每行两条** | 蓝色细线，夹在每一行 std cell 的上下 |
| **Stripe 是竖的、穿过所有 Rail** | 粗竖条，一路到底 |
| **交叉点上有 Via** | 深色小方块——Stripe 在高层、Rail 在 M1，**必须打 Via 才能连上** |

**关键点：Stripe 和 Rail 不在同一层，所以交叉点必须打 Via**

```text
M5  ──── VDD Stripe（粗，竖向）
          │ ← Via 打通
M1  ═══════════ VDD Rail（细，横向）
     ┌──┬──┬──┐
     │  │  │  │   std cell
```

**如果交叉点没打 Via 会怎样** 电压送不进去——Stripe 上有电，但 Rail 上没电，这片单元照样饿着。而 `verifyConnectivity` 正是查这个的（后面「两项必查」那节）。

**为什么 VDD 和 VSS 的 Stripe 要交替** 看图中蓝色和橙色是间隔排列的。因为电源和地必须分开走，而且交替排列能让每个单元的 VDD/VSS 引脚都能就近接到对应网络的 Stripe。

**1.3.3 Decap：电源网络上的一排「小电池」**

前面讲的是「怎么把电送过来」。但还有一种思路：**在用电的地方就近存一点电**。

:::fig pp-gui-cadence.png | 图 10-8 Cadence 工具里的一批特殊单元说明（这是早期 Encounter 时代的截图，术语现在仍有参考价值）。右下角手写的 1P15M / 1P13M / 1P21M 是不同项目的 Metal Stack 称呼。
:::

**Decap Cell 是什么**

> **decap cell：防止和缓解 IR Drop（相当于一个小电容），可以进行放电和充电。**

```text
正常时：电源给 decap 充电，它存着电荷
瞬间大电流：decap 就近放电，补上缺口
电压恢复后：再慢慢充回来
```

**为什么它能缓解 IR Drop** 因为**动态 IR Drop 的根因是「瞬间要不到足够的电」**。从电源 pad 到 Core 中心有一段长线，那一段线有电感，电流突变时线上的电压来不及响应。decap 就在旁边，它没有那段线的延迟，能立刻供上。

| 类型 | 靠什么解决 |
|---|---|
| **静态 IR Drop** | 加宽 Stripe、加密、加 Via（降低电阻） |
| **动态 IR Drop** | 加 decap（就近储能） |

**注意 decap 的代价** 它占面积但不做逻辑，所以芯片会变大。而且 decap 本身有漏电（一直在充放电损耗）。**所以不是越多越好**，要按动态 IR 分析的结果加在需要的位置。

**其他几类特殊单元（Powerplan 视角）**

| 单元 | 作用 | 和供电的关系 |
|---|---|---|
| **decap cell** | 小电容，缓解 IR Drop | **直接改善动态 IR** |
| **ESD cell** | 防静电放电击穿 | 保护 IO 和内部电路 |
| **Filler cell** | 填空白区域，保证 Row 连续 | 让电源轨能连成一片 |
| **spare cell** | 预留单元（inv 最多、buf 次之、flop 最少） | ECO 阶段用，不用重做流片 |

**spare cell 为什么 inv 最多、flop 最少** 因为 ECO 修时序时，最常用的手段是加 buffer/inverter（修 DRV、修 hold），其次才是改逻辑（需要 flop）。所以按使用频率预留。

**一个容易混的点** Filler、Decap、EndCap、WellTap 这四种单元在**第 38 课（ChipFinishing）**里也会讲。两处的角度不同：

- **第 10 课（Powerplan）**：关心它们对**供电**的作用（decap 缓解 IR、filler 让 Rail 连续）；
- **第 38 课（ChipFinishing）**：关心它们对**制造**的作用（endcap 防边缘效应、welltap 防闩锁）。

同一个单元，两个阶段都要考虑，只是关心的侧面不同。

#### 1.4 EM：电线里的「沙尘暴」

文档给了一个很好的比喻，值得抄下来：

> **EM（电迁移）：电子在金属里流动，会带动金属原子一起运动，形成堆积或者侵蚀，出现 short 或 open。**

拆开理解：

```text
电流长期通过金属线
  ↓
电子流把金属原子「推」着走（像风把沙子吹走）
  ↓
某些地方金属变薄 → 断线（open）
某些地方金属堆积 → 碰到旁边的线（short）
```

:::fig pp-em-void-hillock.png | 图 10-9 电迁移的物理过程。电子流从右往左推，把金属原子顺着电流方向带走——上游被掏空形成 void（空洞），下游堆积成 hillock（小丘）。void 长到截断金属就变成 open，hillock 顶破介质碰到邻线就变成 short。
:::

**关键：void 和 hillock 一定成对出现，位置是「上游」和「下游」**

仔细看图里的方向关系，这是最容易被搞混的地方：

```text
电子流方向  →→→

  上游（电子来的那端）        下游（电子去的方向）
       void                    hillock
     金属被掏空                原子堆成小丘
       → open                   → short
```

| 位置 | 现象 | 后果 | 记忆方法 |
|---|---|---|---|
| **上游** | void（空洞） | 金属断 → **open** | 电子「冲走了」原子，留下坑 |
| **下游** | hillock（小丘） | 撞到邻线 → **short** | 电子「搬来了」原子，堆成丘 |

**为什么是「电子冲走原子」** 金属原子核带正电，电子流带负电，电子在电场驱动下高速运动时，会和金属原子发生动量交换，把原子顺着**电子流的方向**推走。所以**原子被推向电子去的方向**（下游），而**原子原来待的地方**（上游）就被掏空了。

**一个必须记住的推论：电流越大、线越细，EM 越快**

> 「在芯片中更明显，因为我们导线越细，电流密度越高，电迁移的速度越快。」

```text
电流密度 J = 电流 I ÷ 截面积 A

工艺越先进 → 线越细 → A 越小 → 同样的电流下 J 越大 → EM 越严重
```

**这就解释了为什么先进工艺对 EM 这么紧张**：不是因为电流变大了，而是因为**截面变小了**。同一根线在 40nm 里能过 1mA，在 7nm 里可能只能过 100μA，否则就会迁移。

**EM 是「慢性病」** 短期完全看不出，跑几个月才失效。这类失效叫**可靠性失效**，是芯片召回的主要原因之一。所以 EM 检查不是「锦上添花」，而是签核必查项。

**这就是为什么 Stripe 宽度和 Via 数量不是「够用就行」** —— 它们有一个**由 EM 规则算出来的下限**（上一课第 9 课已经算过）。线太窄、孔太少，短期没问题，长期必失效。

#### 1.5 Metal Stack：为什么不能把所有层都用完

文档提到一句很关键的话：

> **Metal_stack：1P15M，block level 不会用完所有的层，预留两层给 top。**

意思是：工艺有 15 层金属，但你做模块级（block level）时，**不能把 15 层全占了，要往上留两层给顶层（top level）用**。

| 为什么留 | 说明 |
|---|---|
| 顶层要连线 | 模块之间的连线、电源主干，都走最上面几层 |
| 顶层要修 ECO | 上层留空，后面改线才动得了 |
| 顶层要打 bump | 倒装封装的 bump 在最上层 |

**教训** 做 block 时如果贪心把高层都用掉，到顶层集成时会发现「没有层可以走线了」。**这是模块级和顶层级协作的规矩，不是可选项。**

:::term Mesh | 电源网格
纵横交错的电源网格结构。相比条带式（只一个方向），Mesh 能做二维均匀分配，IR Drop 更小、供电更稳。代价是**金属面积开销大、布线复杂**。大功耗高密度设计通常必须用。
:::

:::term SSN | Simultaneous Switching Noise 同步开关噪声
多个 IO 或单元同时翻转时，瞬间大电流流过封装电感，引起电源/地电位的瞬态波动。**和 IR Drop 不是一回事**——IR 是电阻性的（持续），SSN 是电感性的（瞬态）。修法也不同：IR 靠降电阻，SSN 靠加 decap 和优化回流。
:::

:::term Level Shifter | 电平转换器
放在不同电压域之间的信号路径上，把信号摆幅从一个域的电压转换到另一个域。**跨域信号必须加**，否则接收端识别错误。需要两侧分别接各自域的电源。
:::

:::term Isolation Cell | 隔离单元
放在电压域边界，当该域断电时把输出钳在固定电平（0/1 或高阻），防止不定态传到别的域。**电源必须接常开电源**，否则它自己也断电就没人钳输出了。
:::

:::term IR Drop | 电压降
电流流过金属线时，因为线有电阻，电压会沿线下降。从电源源头到用电器件，压降累积起来可能导致器件电压不足、速度变慢甚至不工作。分**静态**（平均电流）和**动态**（瞬时开关电流）两种。
:::

:::term EM | Electromigration 电迁移
电流长期通过金属线，电子流会把金属原子「推」着走——某些地方变薄断裂（open），某些地方堆积成丘碰到旁边（short）。**这是慢性病**：短期看不出，跑几个月才失效，是芯片召回的主要原因之一。
:::

### 二之一、Powerplan 跑完必须做两项检查

**打完 PG 不能直接往下走，必须验证。** 两项检查两条命令：

```tcl
# 检查所有几何规则违例（-limit 设很大，避免只报前几条就截断）
verify_drc -limit 99999
# 检查 VDD / VSS 网络是否连通（-error 提高报错上限）
verifyConnectivity -net {VDD VSS} -error 99999
```

- **verifyConnectivity 查「接对了没有」**：电源的 floating / open 在时序分析里**看不出来**（工具只当那里电压偏低），必须专门查。Short（VDD 连到 VSS）最严重，直接烧芯片。
- **verify_drc 查「画好了没有」**：PG 是宽金属，间距、包围规则和信号线不同，手画或脚本画的 PG 常有局部违反。
- **`-limit 99999` 别省**：默认只报前几条，你以为只有 5 个违例，其实有 500 个。
- **顺序**：先连通后 DRC——电都没接通，DRC 结果没有意义。

每个命令在完整检查流程里的分工，第 11 课第八节逐条讲；收尾阶段的完整检查闭环见第 12 课。

### 二之二、跑 PG 脚本时容易忘的三件事

**1）别忘了备份数据库**

```tcl
# 打 PG 之前先存一版，出问题能退回来
saveDesign data/before_pg.enc
```

PG 一旦画错，版图上密密麻麻全是金属，**手工删比重新打还慢**。有备份就能直接退回。

**2）删电源线要用对命令和参数**

```tcl
# 删除指定类型的线（容易一不小心把信号线也删了）
editDelete -use {POWER} -shape {RING}
```

| 参数 | 含义 |
|---|---|
| `-use` | 删哪一类：POWER / CLOCK / SIGNAL |
| `-shape` | 删哪种形状：RING / STRIPE / FOLLOWPIN |

**`-use` 和 `-shape` 一定要同时给**。只写 `-shape RING`，可能会把时钟的 ring 也删掉；只写 `-use POWER`，会把所有电源东西全删（包括 Follow Pin）。

**3）记住三种「绕线」的区别**

| 类型 | 用途 | 特点 |
|---|---|---|
| **Power（电源线）** | 供电 | 最宽、优先布、占用大量资源 |
| **Clock（时钟线）** | 送时钟 | 需要特殊规则（NDR），要求对称 |
| **Signal（信号线）** | 传数据 | 数量最多、最灵活 |

**为什么要分清** 因为很多命令都要指定 `-use` 类型。搞不清类型，命令就会作用到不该动的东西上。**这也是为什么删线时容易出事故。**

### 二之三、把 Powerplan 放进完整流程里看：八步法

前面几节讲的是「Powerplan 是什么、由哪些层组成」。这一节回答一个更实际的问题：**真正做起来，按什么顺序做？**

:::fig pp-flow8.jpg | 图 10-10 Powerplan 的完整八步流程。左上「输入信息」六项（工艺规则/封装形式/目标VDD/功耗报告/宏单元信息/时序面积目标），中间「八步流程」竖向箭头链，右上「每一步关注点」，左下「芯片 Floorplan 示例」（Macro 位置、Ring、Stripe、Mesh、Power Entry 入口），右下「输出结果」五类成果。
:::

**先看左边：开工前必须拿到六样东西**

| 输入 | 你要拿到什么 | 拿不到会怎样 |
|---|---|---|
| **工艺规则** | 金属层数、宽度/间距、Via 规则、DFM 限制 | 不知道该画多宽、能不能打 Via |
| **封装形式** | BGA/QFN、电源地引脚数量与分布 | 不知道电从哪进来、能进多少 |
| **目标 VDD** | 各电源域的标称电压（0.80V/0.90V/1.00V…） | 算不出压降百分比预算 |
| **功耗报告** | 各模块的静态/动态功耗分布 | 不知道该给哪块加密 |
| **宏单元信息** | 位置、尺寸、功耗、电源引脚、阻挡区域 | 不知道 macro 怎么供电 |
| **时序/面积目标** | 频率、裕量、Die 尺寸、利用率 | 不知道供电能力要做到什么程度 |

**这六项里最容易被跳过的是「功耗报告」**。很多新手拿到设计就直接画 Ring 和 Stripe，结果画完发现某个高功耗模块还是 IR 超标——**因为一开始就不知道该重点给哪里加密**。

**中间：八步流程（这是本节的核心）**

| # | 步骤 | 关键动作 | 常见错误 |
|---|---|---|---|
| 1 | **需求输入** | 明确电源域划分与目标指标（VDD/IR/EM） | 没定电源域就开画 |
| 2 | **功耗与电流估算** | 基于功耗报告估算总电流与各区域电流密度 | 只算总量，不算分布 |
| 3 | **Floorplan 与供电入口确定** | 宏单元布局与电源引脚位置确认；确定供电入口（Pad/Bump）数量与分布 | macro 摆完才想起供电 |
| 4 | **Ring / Stripe / Mesh 架构选择** | 根据电流大小、芯片面积与层资源选择合适架构 | 一律用条带式，热点压不下 |
| 5 | **参数初设** | 初设环宽、条带宽度/间距、网格层与间距、Via 密度 | 宽度凭感觉给 |
| 6 | **布局布线协同实现** | 落实电源环/条带/网格；处理宏周边、通孔与跨层连接 | 电源先占满，信号没地方走 |
| 7 | **IR / EM 验证** | 进行 IR Drop 与 EM 检查，确认压降与电流密度是否达标 | 只看平均值不看热点 |
| 8 | **迭代优化收敛** | 针对探测线宽/间距、增加 Via、优化架构或布局 | 改一次就以为完事 |

**这八步里，第 2 步和第 5 步决定成败**

**第 2 步（电流估算）为什么关键** 因为后面所有参数都由它算出来：

```text
总功耗 P → 总电流 I = P / V
  ↓
各区域电流密度 J = I / 面积
  ↓
决定每条 Stripe 要多宽、每个区域要多密
```

**不知道电流，所有宽度都是瞎猜。**

**第 5 步（参数初设）为什么关键** 因为这是唯一"改一个数就能看到效果"的环节。宽度、间距、Via 数量改大改小，IR 和 EM 立刻跟着变。**这一节的后面（参数估算）会详细讲怎么算。**

**右边：每一步的关注点（对照表）**

这八条关注点值得单独看，因为它们指出了「这一步做错了会遗留什么问题」：

| 步骤 | 关注点 | 遗留问题 |
|---|---|---|
| ① 需求输入 | 明确电源域、关键约束（工艺/封装/时序/面积） | 电源域没划清 → 后面误连 |
| ② 功耗与电流估算 | 基于功耗报告估算总电流与各区域电流密度，识别早期电流热点 | 热点没识别 → 局部 IR 超标 |
| ③ Floorplan 与供电入口 | 宏单元布局与电源引脚位置确认，确定供电入口数量与分布 | 入口不够 → 源头压降大 |
| ④ 架构选择 | 根据电流大小、芯片面积与层资源选择合适架构 | 架构选错 → 怎么调都压不下 |
| ⑤ 参数初设 | 初设环宽、条带宽度/间距、网格层与间距、Via 密度 | 参数过小 → IR 超标；过大 → 浪费资源 |
| ⑥ 布线协同 | 落实电源环/条带/网格，处理宏周边/通孔/跨层连接，关注布线拥塞与 DRC | 电源占满 → 信号绕不通 |
| ⑦ IR/EM 验证 | 确认压降与电流密度是否达标，重点关注热点区域、关键路径与 Via 的电流密度 | 只看平均 → 漏掉热点 |
| ⑧ 迭代优化 | 针对探测调整线宽/间距、增加 Via、优化架构或布局 | 收敛慢 → 反复返工 |

**注意第 ⑥ 步那句"关注布线拥塞"**——这是**电源和信号争资源**的地方。电源画得太满，信号就绕不通。这个矛盾必须在第 ⑥ 步就发现，不能等到 route 阶段。

**右下：输出五类成果**

做完 Powerplan，你交付的不只是版图，而是这五样：

| 输出 | 内容 |
|---|---|
| **电源环** | 芯片四周/分区的电源环结构与尺寸规格 |
| **主干条带** | 核内/分区的主干条带规划（层次、宽度与间距） |
| **连接策略** | 环/条带/网格的连接关系、跨层与 Via 布局策略 |
| **约束文件** | 用于实现与验证的约束（如 UPF/P&R 约束、层与宽间距设置等） |
| **验证报告** | IR Drop / EM 验证结果、热点分析与优化建议 |

**为什么"约束文件"也算成果** 因为它记录了「为什么画这么宽」——三个月后别人问「这条 Stripe 为什么是 3μm」，你能从约束文件里查到依据，而不是"当时试出来的"。

### 二之四、参数怎么定？公式速查与经验值

:::fig pp-params-est.jpg | 图 10-11 参数七项、四个估算公式、四步演进、条带宽度三档对比与工程经验
:::

完整的预算推导（从功耗一路算到金属宽度和 Via 数量）是**上一课（第 9 课）**的主线，这里只留一份画网时随手查的速查版。

**四个公式**

```text
(1) 总电流     I = P / V          （知道功耗和电压，算电流）
(2) 压降       ΔV ≈ I × R          （欧姆定律）
(3) 电流密度   J = I / A           （A = W × t，EM 就看这个）
(4) 导体电阻   R ≈ ρL / A          （ρ ≈ 1.7×10⁻⁸ Ω·m）
```

**串起来用**：P、V → I →（允许压降）→ R →（线长 L）→ 宽度 W →（校验）J 是否低于 EM 限值。例：100mW / 0.9V、线长 500μm、M5 厚 0.3μm、允许 5% 压降 → **W ≈ 7.1μm**。这是概念性估算，公式给初值，画出来跑 IR/EM 验证再迭代——**公式是起点，不是终点**。

**条带宽度三档（不是越宽越好）**

| 档位 | 后果 |
|---|---|
| **过窄** | 电阻大、IR 偏高、电流密度高、EM 风险大 |
| **适中（推荐）** | 压降与 EM 可控，布线与密度平缓 |
| **过密** | 收益边际递减，挤占信号布线、DFM 风险 |

**三条核心工程经验**：高功耗区域适当加密（其余区域够用就行）；主干优先用高层粗金属；Via 要成阵列分散电流。降 ΔV 的完整路径（更宽 / 更短 / 更多并联 / 更多 Via）见第 9 课预算闭环。

### 二之五、Macro 供电与特殊区域：画网时要照顾的地方

:::fig pp-multivdd-macro.jpg | 图 10-12 多电压域平面示例、宏单元供电四种方式、特殊区域注意事项
:::

多电压域的域划分、Isolation / Level Shifter / Retention 三种边界单元和 UPF 核对，是**第 13 课**的系统主题。画网阶段只需记住两条：**每个域有独立的 PG 网络（VDDx/VSSx），域间金属绝不短接**——误短接轻则功能异常、重则烧毁，且版图上很难看出来。

本课真正要照顾的是 **macro 和特殊区域**：

**宏单元供电的四种方式**

| 方式 | 做法 | 适用 |
|---|---|---|
| **Macro Ring（宏电源环）** | 为宏单元单独构建电源环 | 低阻抗、均匀供电，**最常用** |
| **专用 Stripe** | 在宏周边布置专用条带 | 大电流需求 |
| **与顶层金属对接** | 宏环/Stripe 经 Via 阵列接入全局网络 | 跨层连接 |
| **边缘热点关注** | 宏边缘电流密度高 | 关注宽度与 EM |

**为什么 macro 要单独做 Ring** macro 的电源引脚分布在它自己的边缘（不像 stdcell 统一在行首行尾），**绕一圈 Ring，每个引脚才能就近接到电**。宏内部功耗大、电流从边缘流出——**边缘是最容易漏的热点**：Ring 不够宽、Stripe 不够密，边缘 IR 和 EM 就超标。

**特殊区域的四条注意事项**

| 区域 | 要点 |
|---|---|
| **模拟区（ADC/PLL）** | 独立 AVDD/AVSS + Guard Ring，远离大电流数字逻辑 |
| **时钟网络** | 低阻抗、低噪声稳定供电——时钟电源不干净，jitter 吃掉时序裕量 |
| **ESD / Pad** | 低阻、充分接入主电源环，保证浪涌泄放路径 |
| **Decap 布置** | macro 周边、域入口等关键位置放去耦电容，抑制瞬态压降 |

### 三、开始 Powerplan 前的准备

- 确认设计数据库已经载入，Floorplan、Core Boundary 和 Macro 位置正确。
- 从网表、LEF / Liberty 或项目电源文件中确认真实 PG Net 名称。
- 检查标准单元和 Macro 的 PG Pin 名称，确认是否统一为 VDD / VSS。
- 查看 Technology LEF 中 Routing Layer 的名称、Preferred Direction、Width / Spacing 规则。
- 确认 Ring / Stripe 可使用的金属层和 Via Rule，不能只凭 M6、M7 名称判断。
- 根据功耗、电流预算和项目约束确定 Ring / Stripe 宽度、间距、Pitch 与 Offset。

**本课示例假设** 后面的 Tcl 例子假设 PG Net 名称为 VDD / VSS，并假设 M6、M7 在当前 PDK 中可用于 PG 规划。示例宽度和间距只用于演示命令参数，不能直接当作 40nm 项目的签核数值。

### 四、先建立 Global Net Connection

在绘制 Ring / Stripe 之前，必须先告诉 Innovus：标准单元和 Macro 上的哪些物理 PG Pin 应该连接到哪个全局电源网络。globalNetConnect 建立的是逻辑 / 数据库层面的 PG Pin 与 Net 映射，不等于已经画出金属线。

```tcl
# 将所有名为 VDD 的 PG Pin 映射到全局 VDD 网络
globalNetConnect VDD -type pgpin -pin VDD -all -verbose
# 将所有名为 VSS 的 PG Pin 映射到全局 VSS 网络
globalNetConnect VSS -type pgpin -pin VSS -all -verbose
# 检查 PG Pin 映射结果
checkDesign -powerGround -noHtml \
    -outfile ../reports/power_ground_check.rpt
```

#### 4.1 如果 Macro 的 PG Pin 名称不同

有些 SRAM / ROM 的电源 Pin 可能叫 VDDM、VSSM、VPWR、VGND 等。globalNetConnect 按物理 Pin 名称匹配，因此要逐一读取 LEF / Macro Pin 名称后再添加映射。

```tcl
# 示例：只有当 SRAM LEF 中确实存在 VDDM / VSSM 时才添加
globalNetConnect VDD -type pgpin -pin VDDM -all -verbose
globalNetConnect VSS -type pgpin -pin VSSM -all -verbose
```

**重点** 不要把不存在的 Pin 名直接写进命令，也不要把 VDD Pin 映射到 VSS Net。若连接统计为 0，先检查 Pin 名、实例范围和 Net 名称。

### 五、Power Ring（电源环）

Power Ring 是围绕 Core 边界建立的闭合金属供电环，通常包含 VDD 和 VSS 两组网络。Ring 为 Core 内部的 Stripe 和其他 PG 结构提供外围供电主干，也可能与 Pad / IO 供电网络相连。

:::fig stage3-l9-3.png | 图 10-13 Core Power Ring 俯视示意图（VDD / VSS 颜色仅作区分）
:::

#### 5.1 Ring 的主要参数

| 参数 | 含义 | 设计时检查 |
|---|---|---|
| -nets | 要创建的 PG 网络，如 {VDD VSS} | 网络名称是否与设计一致 |
| -type core_rings | 指定创建 Core Ring | 确认是 Core Ring，不是 Block Ring |
| -follow core | 沿 Core 边界跟随生成 | 确认 Core Boundary 与 Margin |
| -layer | Top / Bottom / Left / Right 各边使用的金属层 | 层名、方向与 PDK 规则是否允许 |
| -width | Ring 线宽 | 电流能力、EM 和 DRC |
| -spacing | 相邻 Ring 间距 | VDD/VSS 间隔和工艺规则 |
| -offset | Ring 与 Core 边界的偏移 | 是否与 IO / Pad / Block Ring 冲突 |

#### 5.2 金属层方向如何选择？

常见做法是让 Core 上、下边的 Ring 使用水平方向金属层，让左、右边的 Ring 使用垂直方向金属层。但最终必须查看当前 PDK 的 Preferred Direction。

以下仅假设 M7 为水平层、M6 为垂直层，实际请以你的 Technology LEF 为准。

```tcl
# 教学示例：创建 Core Ring
# M6 / M7、宽度、间距和偏移都必须按当前 PDK 调整
set RING_W  2.0
set RING_S  1.5
set RING_O  2.0
addRing -nets {VDD VSS} \
    -type core_rings \
    -follow core \
    -layer {top M7 bottom M7 left M6 right M6} \
    -width $RING_W \
    -spacing $RING_S \
    -offset $RING_O
```

**参数不是固定答案** 上面的 2.0 / 1.5 / 2.0 μm 只是教学示例。实际 Ring 宽度、间距和 Offset 需要由 PDK、Power Pad 位置、Core Margin、金属密度和电流预算决定。

### 六、Power Stripe（电源条带）

Power Stripe 是在 Core 内部按一定间距重复分布的电源金属条带，用于把外围 Ring 的电源进一步分配到 Core 内部。Stripe 的方向可以是垂直或水平，常见做法是根据相邻金属层的 Preferred Direction 规划交错的 PG 网格。

:::fig stage3-l9-4.png | 图 10-14 Power Stripe 的方向、宽度、间距和 Pitch 示意图
:::

#### 6.1 Stripe 的主要参数

| 参数 | 含义 | 影响 |
|---|---|---|
| -layer | Stripe 所在金属层 | 决定与 Ring / Via 的连接层级 |
| -direction | vertical / horizontal | 决定条带走向 |
| -width | 单条 Stripe 宽度 | 影响导电能力、面积和 DRC |
| -spacing | 同一组相邻条带的间距 | 影响同网 / 异网间距与资源占用 |
| -set_to_set_distance | 重复 PG 组之间的距离（Pitch） | 决定 Stripe 密度 |
| -start_from | 从 left / right / top / bottom 哪侧开始 | 影响条带起始参考边 |
| -start_offset | 起始偏移量 | 影响 Stripe 相对 Core 边界的位置 |

#### 6.2 创建垂直 Stripe

以下示例假设 M5 是当前 PDK 允许使用的垂直 PG 层，且 VDD / VSS 成组重复。

```tcl
# 教学示例：创建垂直 Power Stripe
set STRIPE_W      1.0
set STRIPE_S      1.0
set STRIPE_PITCH 40.0
set STRIPE_OFFSET 10.0
addStripe -nets {VDD VSS} \
    -layer M5 \
    -direction vertical \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from left \
    -start_offset $STRIPE_OFFSET
```

#### 6.3 创建水平 Stripe 的思路

如果 PDK 的另一层金属适合走水平 PG Stripe，可以用同样的参数思路，把 Layer、Direction、Start From 和 Offset 改成相应方向。

```tcl
# 教学模板：水平 Stripe
# 只有确认 M4 为允许的水平 PG 层后，才使用此模板
addStripe -nets {VDD VSS} \
    -layer M4 \
    -direction horizontal \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from bottom \
    -start_offset $STRIPE_OFFSET
```

**Pitch 不等于 Spacing** Spacing 是相邻条带之间的局部间距；Set-to-set distance 是重复电源组之间的距离。不要把 Pitch 直接当成两条相邻 VDD / VSS 线之间的距离。

### 七、Innovus 20.10 GUI 实际操作

#### 7.1 先确认设计已载入

开始 Powerplan 前，先确认当前会话已加载正确的设计数据库。你之前上传的 Innovus 主界面截图底部显示过 Not in Memory；如果当前仍是该状态，必须先导入 / 恢复设计，不能在空白会话中添加 Ring / Stripe。

:::fig stage3-l9-5.png | 图 10-15 你提供的 Innovus 20.10 真实主界面，已标注顶部 Power 菜单入口。截图原始状态为 Not in Memory。
:::

#### 7.2 打开 Power Planning 功能

- 确认设计数据库已载入，Floorplan / Core Boundary 已经建立。
- 点击顶部 Power 菜单。
- 在下拉菜单中查找 Power Planning / PowerPlan 相关入口。
- 选择 Add Ring，进入 Core Ring 参数设置。
- 完成 Ring 后，再选择 Add Stripes，进入 Stripe 参数设置。

说明：你提供的真实截图只显示了顶部 Power 菜单入口，没有展开菜单。因此，Add Ring / Add Stripes 的参数窗口以下用教学字段示意图解释，不把示意图冒充真实 Innovus 截图。

#### 7.3 Add Ring 字段设置

:::fig stage3-l9-6.png | 图 10-16 Add Ring 字段参数示意（非真实软件对话框）
:::

- Nets：选择 VDD、VSS。
- Type：选择 Core Rings。
- Follow：选择 Core（如果当前界面提供该选项）。
- Top / Bottom Layer：选择允许的水平方向金属层。
- Left / Right Layer：选择允许的垂直方向金属层。
- Width / Spacing / Offset：按项目参数填写。
- 点击 Apply 观察 Ring 形状；确认无误后点击 OK。

#### 7.4 Add Stripe 字段设置

:::fig stage3-l9-7.png | 图 10-17 Add Stripe 字段参数示意（非真实软件对话框）
:::

- Nets：选择 VDD、VSS。
- Layer：选择 PDK 允许的 PG 金属层。
- Direction：选择 Vertical 或 Horizontal。
- Width / Spacing：输入条带宽度和间距。
- Set-to-set distance：输入重复 PG 组之间的 Pitch。
- Start From / Start Offset：设置条带起始边和偏移。
- 点击 Apply 观察条带分布，确认没有越界或明显冲突后点击 OK。

### 八、Tcl 完整示例：建立基础 Core Ring 与 Stripe

下面把本课逻辑 PG 映射、Core Ring 和一组 Stripe 命令放在一起，便于你逐行学习。请先在测试数据库中执行，并替换成真实 PG Pin 名称、金属层和 PDK 参数。

```tcl
# ============================================
# Innovus 20.10 Legacy Tcl - Powerplan Part 1
# 教学模板：执行前按真实 PDK / 项目参数修改
# ============================================
# 1. Global Net Connection
globalNetConnect VDD -type pgpin -pin VDD -all -verbose
globalNetConnect VSS -type pgpin -pin VSS -all -verbose
# 2. 检查 PG Pin 映射
checkDesign -powerGround -noHtml \
    -outfile ../reports/power_ground_check.rpt
# 3. Core Power Ring（教学示例）
set RING_W 2.0
set RING_S 1.5
set RING_O 2.0
addRing -nets {VDD VSS} \
    -type core_rings \
    -follow core \
    -layer {top M7 bottom M7 left M6 right M6} \
    -width $RING_W \
    -spacing $RING_S \
    -offset $RING_O
# 4. Core Power Stripe（教学示例）
set STRIPE_W      1.0
set STRIPE_S      1.0
set STRIPE_PITCH 40.0
set STRIPE_OFFSET 10.0
addStripe -nets {VDD VSS} \
    -layer M5 \
    -direction vertical \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from left \
    -start_offset $STRIPE_OFFSET
# 5. 保存设计数据库
saveDesign ../output/powerplan_ring_stripe_part1.enc
```

重要：Ring / Stripe 还不等于完整供电 本课创建了 PG 逻辑映射、Ring 和 Stripe 的基础形状，但尚未完成所有 Via、Special Route、Follow Pin 和 Macro PG 连接。不要因为屏幕上已经看到 Ring / Stripe，就认为所有标准单元和 SRAM 都已经真正连通。下一课 Part 2 会完成这些步骤。

### 八之二、IR Drop / EM 怎么验：先看懂两张热图

:::fig pp-ir-em-verify.jpg | 图 10-18 四类验证（静态 IR / 动态 IR / EM / SSN）对照、IR 与 EM 热图、七步分析流程与签核关注点
:::

画完、跑完检查，还不算完。**真正判断「供电够不够」，要做 IR/EM 分析**，共四类：静态 IR（平均电流，反映持续供电能力）、动态 IR（瞬时开关电流，反映峰值压降）、EM（电流密度对比可靠性限值）、电源噪声 SSN（地弹与同步开关噪声）。

**静态达标不代表动态达标**：所有单元同时翻转的瞬间，电流远超平均值，会形成电压凹陷——只有动态分析才看得到。

**最实用的一条：两张热图的读法完全不同**

| 热图 | 红色长什么样 | 说明什么 | 修法方向 |
|---|---|---|---|
| **IR Drop** | **大面积**红 | 整片供电不足，架构不够 | 加 Mesh / Stripe、加密 |
| **EM** | **小的红色亮点** | 局部电流过于集中 | 加宽、加 Via |

**用错方法就是白做**：用加宽去修大片红收效甚微，用加密去修亮点红浪费资源。

七步分析流程（提取网络 → 导入功耗 → 运行分析 → 定位热点 → **回溯原因** → 优化 → 复验）、六类常见根因、签核要覆盖的 corner / 温度 / 模式场景，统一放到**第 12 课**展开——那里是 IR/EM 的主战场。本课先把「怎么看图、怎么定位」学会。

### 八之三、优化方向与一个核心原则

:::fig pp-optimize-checklist.jpg | 图 10-19 七种优化手段、常见问题对照、排查思路与设计 Checklist
:::

验证发现超标后的七种优化手段——增宽主干、减小条带间距、增加 Via 阵列、热点局部加密、增加 decap、加强 macro 周边供电、优化回流路径——**每一种都对应一类根因**：先在上一节的热图里定位根因，再选手段，不要一上来就加宽。手段与根因的完整对照、六步排查思路和真实优化案例（4.8% → 2.0%）都在**第 12 课**。

交付前对照这张 Checklist 逐条打勾：供电入口足够、环与主干闭合、热点区域加密、跨层连接充分、DFM 满足、签核场景覆盖、文档留存。

**最后记住一个核心原则**

> **Power Plan 的核心是在性能、可靠性、实现成本之间取得平衡。**

```text
想供电更强 → 加宽/加密 → 占用更多金属 → 信号绕不通 → 性能下降
想省资源   → 削减电源 → IR 超标 → 可靠性下降
想快收敛   → 少迭代   → 问题留到后期 → 返工成本更高
```

**Powerplan 做得好，不是「供电能力做到最大」，而是「刚好够用且留有裕量」。**

### 九、常见错误与排查

| 现象 | 可能原因 | 排查方向 |
|---|---|---|
| globalNetConnect 统计为 0 | PG Pin 名称不匹配或实例范围不对 | 检查 LEF Pin 名、实例和 Net 名称 |
| Ring 没有生成或位置异常 | Core Boundary / Offset / Layer 参数不正确 | 确认 Core、Margin、Layer Direction 和参数单位 |
| Ring / Stripe 出现 DRC | Width、Spacing、Via 或 Corner 规则不满足 | 按 PDK DRC 和 Via Rule 调整 |
| Stripe 跑出 Core 或覆盖 Macro | Start / Stop / Offset / 区域约束不合适 | 检查 Core Box、Macro 位置和条带起点终点 |
| Stripe 太稀疏 | Pitch 太大，Core 内部供电分布不充分 | 结合电流预算、IR Drop 分析和金属资源调整 |
| Stripe 太密集 | 占用过多信号布线资源，可能引发拥塞 | 降低密度或调整 PG 层分配 |
| Ring / Stripe 看起来交叉但未连通 | Via / Special Route 尚未完成 | 下一课完成 Via 与 sroute 后再做完整 PG 连通性检查 |

#### 9.1 本课检查清单

- VDD / VSS 名称与设计的实际 PG Net 一致。
- 标准单元和 Macro 的 PG Pin 名称已经核对。
- Ring 的四边金属层方向与 Technology LEF 一致。
- Ring 的 Width / Spacing / Offset 满足 PDK 与项目约束。
- Stripe 的方向、Pitch、Width、Spacing 和 Offset 符合规划。
- Ring / Stripe 没有明显越界、重叠或违反设计意图的形状。
- 数据库已经保存，关键 Tcl 命令和参数有记录。

:::lab 上机练一遍
1. 确认设计的电源网络名称，并从 LEF 中查出标准单元的 VDD / VSS PG Pin 名称。
2. 使用 globalNetConnect 将 VDD / VSS PG Pin 映射到全局网络。
3. 运行 checkDesign -powerGround，查看是否存在未连接或错误映射的 PG Pin。
4. 根据 PDK 的金属层方向，选定一组 Core Ring 的 Top / Bottom / Left / Right 层。
5. 使用 addRing 创建 Core Ring，并在 Layout Window 中检查闭合形状。
6. 使用 addStripe 创建一组垂直 Stripe，观察 Pitch、Width、Spacing 和 Offset 的变化。
7. 保存数据库，并记录使用的金属层、Ring 参数和 Stripe 参数。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Power Ring 的主要作用是什么？ | 围绕 Core 提供 VDD / VSS 的外围低阻抗主干 |
| 2 | Power Stripe 的主要作用是什么？ | 将外围 Ring 的电源分配到 Core 内部 |
| 3 | globalNetConnect 是否会直接画出金属线？ | 不会，它建立 PG Pin 与全局 PG Net 的逻辑映射 |
| 4 | Top / Bottom Ring 与 Left / Right Ring 的金属方向如何选择？ | 按 Technology LEF Preferred Direction 选择，常见是上下水平、左右垂直 |
| 5 | Spacing 和 Set-to-set distance 有什么区别？ | Spacing 是相邻条带间距；Set-to-set distance 是重复 PG 组之间的距离 |
| 6 | 看到 Ring 和 Stripe 就代表供电完成了吗？ | 不是，还要 Via、Special Route、Follow Pin、Macro PG 和完整检查 |

:::pitfall 拿到设计就直接画 Ring 和 Stripe
**现象**：设计导入后立刻开 Power Planning，按经验给个 2μm 宽度、20μm 间距，画完跑检查发现某个区域 IR 超标。

**事实**：Powerplan 的第 2 步是「功耗与电流估算」，必须先知道哪里功耗高、电流多大，才能决定哪里加密。

**后果**：全片均匀画的结果是——热点区域供电不足（IR 超标），非热点区域过度加密（浪费金属资源、挤占信号布线）。两头都不对。

**正确顺序**：先拿功耗报告 → 算各区域电流密度 → 识别热点 → 热点加密 + 其他区域够用就行。

**记住**：**不知道电流，所有宽度都是瞎猜。**
:::

:::pitfall 以为电源线画得越宽越密越好
**现象**：为了让 IR 达标，把 Stripe 尽量加宽、间距尽量缩小。

**事实**：IR 和 EM 有**边际递减**——从 3μm 加到 5μm 效果显著，从 10μm 加到 12μm 几乎没用。而信号布线资源是实打实被吃掉的。

**后果**：IR 是达标了，但 route 阶段大面积绕不通、short 爆发、时序崩掉。问题从供电转移到了布线。

**正确做法**：按公式算出「刚好够用 + 留裕量」的值，热点区域局部加密，其余区域不要过度。**同时要跑布线拥塞检查，确认没挤占信号资源。**

**记住**：**过密不是更好，只是更难布线。**
:::

:::pitfall 删电源线时只给了一个参数，把信号线也删了
**现象**：想删掉画坏的 Ring，敲了 `editDelete -shape RING`，结果时钟的 ring 也没了；或者敲 `editDelete -use POWER`，连 Follow Pin 全删掉了。

**事实**：`editDelete` 有两个维度的过滤参数，**必须同时给**：

| 参数 | 取值 | 作用 |
|---|---|---|
| `-use` | POWER / CLOCK / SIGNAL | 删哪一类用途的线 |
| `-shape` | RING / STRIPE / FOLLOWPIN | 删哪种形状的线 |

**后果**：只给 `-shape` 会跨用途删（时钟 ring 和电源 ring 形状一样）；只给 `-use` 会连 Follow Pin 一起删（它们都是 POWER）。时钟线删掉要重跑 CTS，代价极大。

**记住**：**`-use` 和 `-shape` 一起写，删之前先用 `-help` 确认一遍。**
:::

:::pitfall 打完 PG 不查连通性就往下走
**现象**：Ring 和 Stripe 画完了，版图上看着很漂亮，直接进 placement。

**事实**：看着连上 ≠ 真的连上。工具需要专门命令验证。

**两项必查**：

```tcl
# 1) 连通性：VDD/VSS 有没有 floating 或 open
verifyConnectivity -net {VDD VSS} -error 99999

# 2) 几何规则
verify_drc -limit 99999
```

**为什么 `-error` / `-limit` 要设大** 默认只报前几条，你会以为只有 5 个问题，实际有 500 个。

**后果**：电源 open 在时序分析里**看不出来**（工具只当那里电压偏低），一直要到芯片做出来才发现某片区域根本不供电。**这类错误是致命的。**
:::

:::pitfall 把 15 层金属全用光，没给顶层留
**现象**：Powerplan 时觉得「层越多供电越好」，把高层金属全用来打 Stripe。

**事实**：Metal Stack 是 1P15M（15 层），但 **block level 不能全占，要留最上面两层给 top**。

**为什么**：
1. 模块之间的连线要走顶层；
2. 顶层要修 ECO，需要有余量；
3. 倒装封装的 bump 在最上层。

**后果**：你在 block 里把高层吃干净，到顶层集成时发现「没有层可以走线了」，整个项目卡住。

**记住**：**这是协作规矩，不是优化建议。**
:::

:::quiz
Follow Pin、Power Ring、Power Stripe 分别给谁供电？三者怎么接力？| Follow Pin 沿每一行给标准单元供电；Power Ring 绕在 Core 外围主要给 macro 供电；Stripe 纵横穿过 Core 把电从 Ring 送到各区域。接力顺序是：外部 pad → Ring → Stripe → Follow Pin → 单元引脚。
EM 是怎么损坏金属线的？为什么说它是「慢性病」？| 电流长期流过，电子流把金属原子推着走，某些地方变薄断裂（open），某些地方堆积成丘碰到邻近线（short）。说它慢性是因为短期看不出任何问题，跑几个月才失效，属于可靠性失效。
IR Drop 造成的后果是什么？| 电压沿线累积下降，到用电器件时电压不足，导致器件速度变慢甚至不工作。静态 IR Drop 看平均电流，动态 IR Drop 看瞬时开关电流，两者都要控制。
为什么 block level 不能把 15 层金属用完？| 要留最上面两层给 top：模块间连线要走顶层、顶层要修 ECO 需要余量、倒装封装的 bump 在最上层。占光了顶层集成时就没有层可用了。
verifyConnectivity 在查什么？为什么电源的 open 不能靠时序分析发现？| 查 VDD/VSS 是否真正连通，有无 floating 或 open。时序分析看不出电源 open，因为工具只会认为那里电压偏低、速度慢，不会判定「没电」，所以必须专门验证。
editDelete 删电源线时为什么必须同时给 -use 和 -shape？| 因为这两个是不同的过滤维度。只给 -shape RING 会连时钟 ring 一起删（形状相同）；只给 -use POWER 会连 Follow Pin 一起删（都是 POWER）。删错了重跑 CTS 代价极大。
为什么 Metal Stack 要「预留两层给 top」？| 顶层要承担模块间连线、ECO 修改余量、以及倒装封装的 bump 连接。这是模块级与顶层级协作的基本规矩。
:::

:::check
- 能说出三种电源结构各给谁供电，以及完整的接力链
- 能解释 EM 的侵蚀与堆积两种失效形式，以及为什么是慢性病
- 能说清 IR Drop 的静态与动态两种口径
- 知道 block level 要留顶层金属给 top，并说出三个原因
- 会用 verifyConnectivity 查连通、verify_drc 查几何，且知道要把 limit 设大
- 能说出 editDelete 的 -use 与 -shape 为什么必须同时给
- 能在 Innovus 里建 Global Net Connection、画 Ring 与 Stripe
:::

### 十一、本课总结与下一课

- 理解 Powerplan 的作用，以及 IR Drop / EM 的基本风险。
- 理解 VDD、VSS、PG Pin 和 PG Net 的关系。
- 掌握 Core Ring 的作用、层方向和关键参数。
- 掌握 Power Stripe 的作用、方向、Width、Spacing、Pitch 和 Offset。
- 能够使用 globalNetConnect、addRing 和 addStripe 完成基础规划。
- 知道 Ring / Stripe 的形状创建不代表 PG 网络已经完整连通。

下一课：第 11 课时 Floorplan 电源规划：PG Via 与 Special Route——把本课创建的 Ring / Stripe 真正连接起来（Via、sroute、Follow Pin、Macro PG），并学习连通性、DRC 和 IR Drop 的基础检查。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Planning Capabilities—Power Planning and Routing，第 344–349 页：addRing、addStripe、global PG network、sroute 等示例。

2. Cornell ECE 6745 Lab 7: Back-End Flow：globalNetConnect、addRing、addStripe 的 Innovus 实操命令示例。该实验使用 TSMC 180nm 教学工艺，其数值不可直接复制到本课程 40nm PDK。

3. Cadence Community：Arm’s Education Kit on VLSI Now Available Through Cadence（2021-10-19），介绍使用 Innovus 的 VLSI 教学资源及真实界面截图。

4. Yodalee Note：數位電路設計系列 - INNOVUS PowerPlan（2026-06-17），补充 Power → Power Planning → Add Ring / Add Stripes 的 GUI 操作思路。

5. Innovus Command Reference / Physical Design Wiki：Power Planning 命令索引，说明 addRing、addStripe、globalNetConnect、sroute 的用途，并提醒不同版本语法可能变化。

说明：用户实际软件为 Innovus 20.10。本课采用 Legacy Tcl 风格，命令和参数参考公开的 Innovus 19.11 文档及教学实验。实际执行前必须使用本机 20.10 的命令帮助核对选项。M5 / M6 / M7、Width、Spacing、Pitch、Offset 均为教学示例，不代表 40nm PDK 固定规则。
:::interview 面试题 · 电源网络
?Follow Pin、Power Ring、Power Stripe 分别给谁供电？怎么接力？| Follow Pin 沿每一行给标准单元供电；Ring 绕在 Core 外围主要给 macro；Stripe 纵横穿过 Core 把电从 Ring 送到各区域。接力：外部 pad → Ring → Stripe → Follow Pin → 单元引脚。| 追问：为什么 macro 主要靠 Ring？答：macro 的电源引脚分布在自己边缘，不像 stdcell 统一在行首行尾，所以要绕一圈让每个脚就近接上。
EM 是怎么损坏金属线的？为什么说是「慢性病」？| 电流长期流过，电子流把金属原子推着走，某些地方变薄断裂（open），某些地方堆积成丘碰到邻近线（short）。慢性是因为短期看不出，跑几个月才失效，属可靠性失效。| 追问：EM 看什么指标？答：电流密度（A/cm²），不是总电流。同样 100mA，细线会烧断，粗线没事。
为什么 block level 不能把 15 层金属用完？| 要留最上面两层给 top：模块间连线走顶层、顶层要修 ECO 需要余量、倒装封装的 bump 在最上层。占光了顶层集成时就没层可用。| 追问：这是硬规定吗？答：是协作规矩，不是工具限制，但违反了会让整个项目卡住。
verifyConnectivity 在查什么？为什么电源 open 不能靠时序分析发现？| 查 VDD/VSS 是否真正连通，有无 floating/open。时序分析看不出，因为工具只会认为那里电压偏低、速度慢，不会判定「没电」。| 追问：验证顺序？答：先 verifyConnectivity（通不通）→ 再 verify_drc（画得好不好）→ 最后 verifyPowerVia（Via 够不够）。
editDelete 删电源线时为什么必须同时给 -use 和 -shape？| 这是两个不同的过滤维度。只给 -shape RING 会连时钟 ring 一起删（形状相同）；只给 -use POWER 会连 Follow Pin 一起删（都是 POWER）。删错了重跑 CTS 代价极大。| 追问：删完怎么确认没删错？答：跑 verifyConnectivity 确认电源网仍连通，再看时钟树是否完好。
?Power Rail 和 Power Stripe 最本质的区别是什么？| Rail 由标准单元库决定（引脚位置固定，只能跟着走，基本不能改），在 M1 层、宽 0.1μm 量级、只供一行 cell；Stripe 由后端自己画，在中高层、宽 1~5μm、供整个 Core。所以 IR Drop 超标时，能改的只有 Stripe，改不了 Rail。| 追问：为什么两者宽度差 10~50 倍？答：承担的电流量级不同——Rail 只管一行几十个 cell，Stripe 是整个 Core 的主干。
EM 的 void 和 hillock 分别出现在上游还是下游？为什么？| void 在上游（电子来的那端），hillock 在下游。因为电子流把金属原子顺着电子方向推走：原子原来待的地方（上游）被掏空成 void，原子被推到的地方（下游）堆成 hillock。| 追问：两者各自导致什么失效？答：void 长到截断金属是 open；hillock 顶破介质碰到邻线是 short。
为什么先进工艺 EM 更严重？| 不是因为电流变大，而是截面变小。电流密度 J = I/A，工艺越先进线越细、A 越小，同样电流下 J 越大，EM 越快。同一根线在 40nm 能过 1mA，在 7nm 可能只能过 100μA。| 追问：还有什么加剧因素？答：线更细导致散热更差，温度升高进一步加速 EM。
动态 IR Drop 和静态 IR Drop 的解法有什么不同？| 静态靠降低电阻：加宽 Stripe、加密、增加 Via。动态靠就近储能：加 decap cell。因为动态压降的根因是「瞬间要不到电」，长线上的电感来不及响应，decap 在旁边没有那段延迟。| 追问：decap 为什么不能无限加？答：占面积且本身有漏电。
Powerplan 的唯一目标是什么？怎么判断做得好不好？| 目标是「建立强壮的供电网络，避免 IR Drop 和 EM」。判断只看两件事：压降够不够小（IR 达标）、电流密度会不会烧线（EM 达标）。两个都要，缺一不可。| 追问：只做一个会怎样？答：IR 达标但 EM 超，芯片用几个月批量失效；EM 达标但 IR 超，芯片一上电跑不动。
?Stripe（条带式）和 Mesh（网格式）拓扑怎么选？各自代价是什么？| Stripe 结构简单、面积开销小、易实现，但横向分配能力弱、IR Drop 较大；Mesh 是纵横网格，二维均匀分配、IR 更小、供电更稳，代价是金属面积开销大、布线复杂、成本高。选择依据是功耗密度和时序要求：功耗小面积敏感用 Stripe，大功耗高密度必须用 Mesh，局部热点用 Stripe + 局部加强。| 追问：为什么大芯片电源网看起来像棋盘？答：因为用了 Mesh，纵横网格视觉上就是方格，目的是二维均匀分配电流。
Powerplan 的八个步骤是什么？哪一步最容易被跳过？| ①需求输入 ②功耗与电流估算 ③Floorplan 与供电入口确定 ④Ring/Stripe/Mesh 架构选择 ⑤参数初设 ⑥布局布线协同实现 ⑦IR/EM 验证 ⑧迭代优化收敛。最容易被跳过的是第②步功耗与电流估算——很多人拿到设计直接画 Ring 和 Stripe，不知道哪里是高功耗区，结果热点区域 IR 还是超标。| 追问：为什么第②步这么关键？答：后面所有参数都由它算出来（I=P/V → J=I/A → 决定宽度和密度），不知道电流所有宽度都是瞎猜。
给定功耗和电压，怎么算出电源线要多宽？| 四步：①I = P/V 算总电流；②按允许压降百分比算允许电阻 R = ΔV/I；③用 R ≈ ρL/(W×t) 反推宽度 W = ρL/(R×t)；④用 J = I/(W×t) 校验电流密度是否低于 EM 限值。例：100mW/0.9V、线长500μm、M5厚0.3μm、允许5%压降 → W≈7.1μm。| 追问：算出来的值能直接用吗？答：不能，这是概念性估算，实际要画出来跑 IR/EM 验证再迭代调整。公式是起点不是终点。
条带是不是越宽越密越好？| 不是。IR 和 EM 有边际递减——从 3μm 加到 5μm 效果显著，从 10μm 加到 12μm 几乎没用。而信号布线资源是实打实被吃掉的。过密会导致布线拥塞和 DFM 风险。正确做法是热点区域加密，其他区域够用就行。| 追问：怎么知道哪里是热点？答：靠功耗报告和 IR Drop 热图，这也说明为什么功耗报告必须在开工前拿到。
多电压域设计中，跨域信号必须加什么单元？| 三种：电压不同要加 Level Shifter（电平转换）；某域可能断电要加 Isolation Cell（隔离，钳住输出防不定态）；断电但要保留状态要加 Retention Register。这三个单元的位置和电源接法都有严格要求，接错了版图上看不出来。| 追问：Isolation Cell 的电源必须接哪里？答：常开电源，不能接被断的那个域，否则它自己也断电就没人钳输出了。
静态 IR Drop 和动态 IR Drop 有什么区别？为什么静态达标不代表没问题？| 静态按平均电流算，反映持续供电能力；动态按瞬时开关电流算，反映瞬间能不能供上。所有单元同时翻转的瞬间电流远超平均值，会形成电压凹陷，这个凹陷只有动态分析才看得到。所以静态达标不代表动态达标。| 追问：两者修法有区别吗？答：静态靠降电阻（加宽/加密/加 Via），动态更依赖 decap 就近储能。
IR Drop 热图和 EM 热图的读法有什么不同？| IR Drop 看大面积的红色区域（整片供电不足），说明架构不够，要加 Mesh 或 Stripe；EM 看小的红色亮点（局部电流过于集中），说明局部过窄，要加宽或加 Via。一个是大片红，一个是亮点红，修法完全不同。| 追问：为什么这个区分重要？答：用错方法白做——用加宽去修大片红收效甚微，用加密去修亮点红浪费资源。
IR Drop 超标有哪些常见根因？| 六类：局部功耗集中（大功耗模块密度高）、stripe 过稀（间距大或宽度不足）、via 不足（层间瓶颈）、宏边缘拥塞（电源通路不连续）、回流路径差（过长或不对称）、切换峰值大（同时大规模开关）。每一类对应不同修法。| 追问：排查顺序是什么？答：先看热点定位（在哪、多严重），再逐层查（功耗路径→层宽间距→via→宏与阻断），最后复验。不要一上来就加宽。
Powerplan 为什么要覆盖多个 PVT corner？| 因为压降随温度和电压变化：高温下金属电阻更大、压降更大；低电压下同样压降占的比例更大。只测一个 corner 可能漏掉最差情况。要覆盖 SS/TT/FF × Vmin/Vmax 和 -40~125℃ 的完整范围。| 追问：还有哪些场景要覆盖？答：关键工作模式（运行/低功耗/高性能/测试）的功耗与切换场景。
为什么说 Powerplan 的核心是"平衡"而不是"最强"？| 因为供电能力、可靠性、实现成本三者互相制约：想供电更强就要加宽加密，占用更多金属，信号绕不通导致性能下降；想省资源就削电源，IR 超标可靠性下降；想快收敛少迭代，问题留到后期返工成本更高。所以做得好是"刚好够用且留有裕量"，不是做到最大。| 追问：这个平衡体现在哪个参数上？答：条带宽度和间距——过窄 IR/EM 超标，过密布线拥塞和 DFM 风险。
:::
