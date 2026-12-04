---
id: 03-42-innovus-lesson11
no: 44
stage: 3
title: 第 12 课时｜Floorplan 电源规划：收尾与 IR Drop / EM 基础
en: Lesson 11: Powerplan Closeout and IR/EM Basics
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 电源网络画完之后要收尾——检查连通性、补齐 Missing Via、修 DRC、确认电源域隔离，这是后面所有分析的前提。本课讲清两件事：IR Drop（电阻性压降，ΔV=I×R，判据 ≤5%~10% VDD，影响功能和时序）与 EM（电流冲蚀金属导致原子迁移，判据 J≤Jlimit，影响寿命），以及为什么两者必须同时达标。含 EM 寿命模型 Black's Equation 的直观解释、七种优化手段对应七类根因、一个真实案例（4.8%→2.0%，加密高层金属+增加 Via 密度）、收尾四步闭环与全流程复盘。
---

## 第 12 课时｜Floorplan 电源规划：收尾与 IR Drop / EM 基础 {#l12}

电源网络检查、IR Drop / EM 基础分析、PG 资源占用与结果整理

:::goal 能说出 Powerplan 收尾要交什么（连通性、DRC、报告、数据库）；能解释 IR Drop 的静态与动态两种口径、各自在什么阶段看；能说清 EM 检查关注的是「电流密度 vs 允许值」而不是电压；能判断 PG 资源占用对信号布线的影响，并在加宽与让路之间做取舍；能把本阶段关键结果整理成可交接的清单。
:::
:::scene PG 画完了、也验过连通了。但还有两个问题没回答：**电压降够不够小**（IR Drop）、**电流会不会把线烧断**（EM）。这一课就是把这两件事讲清楚，并给出 Powerplan 收尾时要交付的东西——做完这一课，FP 阶段的电就算彻底交代清楚了，可以进 placement。
:::

### 一、Powerplan 收尾：从电源网格到电源完整性

本课的核心不是再画一遍 Ring 和 Stripe，而是回答三个工程问题：连接是否完整？供电是否可靠？电源网格是否合理？

| 检查方向 | 要回答的问题 | 本课任务 |
|---|---|---|
| 连接完整性 | VDD / VSS 是否真正连接到标准单元和 SRAM？ | 检查 PG Pin、Via、Special Wire 和 DRC |
| 供电可靠性 | 电源到达芯片内部后，是否存在严重电压下降或电流密度过高？ | 理解 IR Drop / EM 分析与热点定位 |
| 资源合理性 | 电源金属占用了多少布线资源，是否影响后续信号 Route？ | 评估 Stripe 宽度、Pitch 和层资源占用 |

:::fig pec-overview.jpg | 图 12-1 本课全貌。左上「主题概览」（从规划到收尾的三个阶段）、中上「收尾目标与内容」五条、右上「收尾检查清单」常见项、中左「IR Drop 基础概念与影响」、中中「IR Drop 分析与结果」（含热图与 ΔV 色阶）、中右「EM 基础与判据」、左下「七种优化手段」、下中「实际案例：问题→分析→优化」三段热图对比、右下「Key Takeaways」五条。
:::

**先建立本课的三个核心认知**

| # | 认知 | 一句话 |
|---|---|---|
| 1 | **收尾不是"再看一眼"** | 是有清单、有判据、有记录的正式验收 |
| 2 | **IR Drop 和 EM 是两件不同的事** | IR 是电阻性压降（持续），EM 是金属被电流冲蚀（累积） |
| 3 | **两者都要达标才算收尾完成** | 只做 IR 会漏掉长期可靠性，只做 EM 会漏掉功能性问题 |

**两个必须记住的数字**

```text
IR Drop 判据：ΔV ≤ 5% ~ 10% × VDD
              例如 VDD = 0.8V，则 ΔV ≤ 40mV ~ 80mV

EM 判据：     J ≤ Jmax（工艺提供的电流密度上限）
              J = I / A（电流 ÷ 截面积）
```

**这两个数字是本课所有工作的终点**——收尾检查、优化手段、迭代收敛，都是为了满足这两条。

#### 1.1 本课学习目标

| 知识点 | 学习要求 |
|---|---|
| PG 网络收尾 | 完成连通性、Missing Via、Short 检查 |
| IR Drop | 理解静态和动态电压降 |
| EM | 理解电迁移、金属损伤及风险 |
| PG 资源占用 | 分析 Stripe 宽度、Pitch 和信号布线资源 |
| 电源优化 | 学会定位热点和选择整改方法 |
| 项目交付 | 整理数据库、脚本和检查报告 |

#### 1.2 本课在整个后端流程中的位置

:::fig stage3-l11-1.png | 图 12-2 Powerplan 收尾闭环：检查、分析、优化、复查与交付
:::

**本课位置** 完成本课后，课表 floorplan 10 课时里的电源规划部分（第 9~12 课）全部闭环；下一课进入课表 powerplan 2 课时：第 13 课多电源域与 UPF，第 14 课综合检查与项目交接，之后进入 Placement。

### 二、电源网络收尾检查：连通性与 DRC

完成 Ring、Stripe、sroute、Follow Pin 和 Macro PG 连接后，需要对整个电源网络进行全面检查，避免 Floating PG Pin、Missing Via、Open、Short 或 Special Route DRC。

| 检查项目 | 命令示例 | 主要检查内容 |
|---|---|---|---|
| PG Pin 映射 | checkDesign -powerGround | PG Pin 是否正确映射到 VDD / VSS，是否 Floating |
| PG Via | verifyPowerVia -net {VDD VSS} | 同网金属交叉处是否缺少 Via |
| PG 连通性 | verifyConnectivity -net {VDD VSS} -type special | Special PG 网络是否 Open、是否有未连接 PG Pin |
| Special DRC | verify_drc -check_only special | Special Wire 的 Short、Spacing、Cut 等规则问题 |

:::fig pec-tasks.jpg | 图 12-3 收尾的目标与四项主要任务。左上「目标」：确保电源网络在性能、可靠性与可制造性上达标，为签核做好准备；左下「主要内容」五条（完整性连通性 / 优化供电金属 / 修复 IR EM / 完成后续签核对齐）；右上「PDN 最终结构示例」多层结构；右下「Powerplan 收尾四项任务」。
:::

**收尾的四项任务，本质是"补漏 + 优化 + 准备"**

| # | 任务 | 具体做什么 | 属于哪一类 |
|---|---|---|---|
| 1 | **细化与完善 PDN** | 补齐局部电源、修复断点、优化连通性 | **补漏** |
| 2 | **确认电源域与隔离** | 检查多电源域、隔离/钳位策略是否正确 | **补漏** |
| 3 | **检查电源资源** | 确保电源/地的金属宽度、层次与密度满足需求 | **优化** |
| 4 | **为后续分析准备** | 导出网表与版图信息，实现 IR Drop / EM 分析 | **准备** |

**第 4 项最容易被忽略，但它决定了后面能不能开工**

因为 IR Drop / EM 分析需要**完整的网表 + 版图寄生信息**。如果这一步没做好（比如没抽 SPEF、没导网表），后面的分析根本跑不起来。

**为什么第 2 项要单独列出来**

如果设计有多个电源域，收尾时必须确认：
- 每个域的 PG 网络是否**独立且完整**
- 域边界有没有**误连**（不同电压域短接）
- Isolation / Level Shifter 的**电源接法是否正确**

**这些问题在前面几课都提过，但收尾时要专门复查一遍**——因为它们版图上看不出来，只能靠 LVS 和专门检查。

#### 2.1 检查 PG Pin 映射

```tcl
# 检查 Power / Ground Pin 映射
checkDesign -powerGround -noHtml \
    -outfile reports/pg_pin_check.rpt
```

重点查看 VDD / VSS 的 PG Pin 数量、连接数量、Floating Pin 和错误映射信息。若检查结果为 0 个 Floating Pin，也要确认本次检查覆盖了预期实例范围。

#### 2.2 检查 PG Via

```tcl
# 检查 VDD / VSS 电源网络的缺失 Via
verifyPowerVia -net {VDD VSS} \
    -report reports/pg_via_check.rpt
```

若报告有 Missing Via，先定位 Net、Layer Pair 和坐标，再决定补 Via。不要在没有确认同网关系和 Via Rule 的情况下直接批量插入。

#### 2.3 检查 PG 连通性

```tcl
# 检查 Special PG 网络连通性
verifyConnectivity -net {VDD VSS} \
    -type special -noAntenna -allPGPinPort \
    -report reports/pg_connectivity.rpt
```

重点检查 Open、未连接的 PG Pin、Macro 多 PORT 等问题。不同版本的选项可能略有差异，执行前请使用本机 help / man 核对。

#### 2.4 检查 Special Route DRC

```tcl
# 检查 Special Wire / PG 网络的 DRC
verify_drc -check_only special \
    -report reports/pg_special_drc.rpt
```

**检查范围提醒** 结构检查通过，只说明相应检查范围内没有发现对应问题；它不等于 IR Drop、EM 或完整 Signoff DRC 已通过。每个检查结果都要注明命令、选项、数据库阶段和报告路径。

### 三、Innovus 20.10 GUI：查看 Power / Rail 分析入口

你提供的 Innovus 20.10 原始界面截图可以确认顶部存在 Power 菜单，右侧也有 Layer / All Colors 显示面板。原始截图底部显示 Not in Memory，因此它只能用于识别真实菜单位置，不能证明已经完成电源分析。

:::fig stage3-l11-2.png | 图 12-4 用户提供的真实 Innovus 20.10 主界面，红框标出 Power 菜单入口；原始会话为 Not in Memory。
:::

#### 3.1 GUI 操作步骤

- 先载入正确的设计数据库，确认底部不再显示 Not in Memory。
- 确认 Core Ring、Power Stripe、PG Via、Follow Pin 和 Macro PG 连接已建立。
- 点击顶部 Power 菜单，查找 Power Analysis、Rail Analysis 或对应 Power Integrity 功能入口。
- 如果使用 Innovus Early Rail Analysis，按工具窗口要求完成电源分析设置，再运行 Rail Analysis。
- 如果项目使用 Voltus，按团队的 Voltus Flow 导入设计数据库、功耗 / 活动信息和电源网络模型。
- 分析完成后，在结果窗口加载 Rail / IR Drop 数据库，选择 IR Drop 结果类型并查看热图、Result Browser 和报告。

**真实界面与示意图的区别** 本课没有把 AI 图伪装成 Innovus / Voltus 实际对话框。Power 菜单入口来自你上传的真实 20.10 截图；分析窗口的具体名称、选项和位置以你本机已安装版本、许可证和项目流程为准。

:::term MTTF | Mean Time To Failure 平均失效时间
EM 寿命的衡量指标，指器件从开始工作到失效的平均时间。用 Black's Equation 估算：MTTF = A × J^(-n) × exp(Ea/kT)。**注意它有 J 的负指数和温度的指数项**——所以电流密度翻倍或温度升高，寿命会非线性下降。
:::

:::term Black's Equation | 布莱克方程
EM 寿命的经验模型：MTTF 与电流密度 J 的 -n 次方成正比（n 通常 1~2），与温度的倒数呈指数关系（exp(Ea/kT)）。**实际签核时不用自己算**——PDK 给出的 Jlimit 已经把这些因素折算进去了，你只需保证 J ≤ Jlimit。
:::

:::term Jlimit | 电流密度上限
工艺库对每种金属层、每种宽度、指定温度和寿命要求下允许的最大电流密度。**不同层、不同宽度、不同温度的限值都不同**，必须查 PDK，不能用通用值。
:::

:::term Self-Heating | 自热效应
导线自身通过大电流时会发热，温度升高又加速 EM，形成正反馈。**这是高电流线路要特别关注散热的原因**，也是 EM 分析必须指定温度条件的原因之一。
:::

:::term Static IR Drop | 静态压降
按**平均电流**算的压降，反映持续负载下的供电能力。用简化模型快速评估，在早期阶段就能看，不需要跑完整仿真。
:::

:::term Dynamic IR Drop | 动态压降
按**瞬时开关电流**算的压降。所有单元同时翻转的瞬间，电流需求远远超过平均值，电压会被拉下来形成「凹陷」。这个必须跑动态仿真才能看出来，早期只能用简化方法粗估。
:::

:::term Current Density | 电流密度
单位截面积上通过的电流（A/cm² 或 mA/μm）。EM 检查看的正是它——不是看总电流多少，而是看**每根线里挤了多少电流**。同样 100mA，走一根细线会烧断，走一根粗线就没问题。
:::

### 三之一、收尾的四个关键步骤（从检查到修复）

前面讲了检查命令，但检查只是第一步。**完整的收尾是四步闭环。**

:::fig pec-steps.jpg | 图 12-5 收尾的关键步骤与效果。左上「收尾目标」四条（满足电压/降 IR/满足 EM/可制造性）+ 多层 PDN 结构；中上「关键步骤」四步（检查完整性 → 优化金属与 via → 处理特殊区域 → 验证与修复）；右上「IR Drop 基础」热图；中层「EM 基础」via 剖面 + 电流密度过高示意；中下「分析方法」（Voltus/RedHawk、电压分布图、最坏情况）；右下「收尾后的效果」优化前后对比。
:::

**四步闭环**

| # | 步骤 | 做什么 | 判据 |
|---|---|---|---|
| 1 | **检查电源网络完整性** | VDD / VSS 覆盖、连通性 | 无 floating、无 open、无 short |
| 2 | **优化金属与 via** | 增加宽度、合理布 via | 压降下降、电流密度下降 |
| 3 | **处理特殊区域** | 宏、IO、IP block 的电源连接 | 各区域供电均匀 |
| 4 | **验证与修复** | IR Drop / EM / LVS / DRC 全套 | 全部达标 |

**这四步的顺序不能乱**

```text
先检查 → 确认"有没有断"（结构问题）
再优化 → 改"够不够强"（电学问题）
后验证 → 确认"改对了没"（闭环）
```

**如果跳过第 1 步直接优化**，可能会在一个本来就断开的网络上加密金属——**加密了也没用，因为电根本过不去**。

**第 3 步「处理特殊区域」为什么单独列出来**

因为**标准单元区和 macro 区的供电问题不一样**：

| 区域 | 典型问题 | 修法 |
|---|---|---|
| **标准单元区** | 整体压降大、密度不均 | 加密 stripe、加宽主干 |
| **Macro 区** | 边缘掉压、pin 接不上 | 加 macro ring、pin 处加 via 阵列 |
| **IO / IP block** | 电源接法特殊、有独立域 | 按库要求单独连，不能混接 |

**一刀切的优化解决不了所有问题**——这就是为什么要分区域处理。

**右侧那张「收尾后的效果」对比图，值得看清优化前后差什么**

| 对比项 | 优化前 | 优化后 |
|---|---|---|
| **IR Drop** | 偏高 | 降低 |
| **EM 风险** | 风险大 | 余量充足 |
| **电压均匀性** | 不均匀 | 更均匀 |

**这个对比说明优化的目标不是"某一个数值达标"，而是三个指标同时改善。** 只压 IR 而不管 EM，可能出现"压降好了但线烧了"的情况。

### 四、IR Drop：什么是电压降？

IR Drop 是电流流经电源网络电阻时产生的电压下降。电流越大、路径等效电阻越大，电压下降通常越明显。

:::fig stage3-l11-3.png | 图 12-6 IR Drop 简化等效电路。真实 PG 网络是包含多层金属、Via 和分布式负载的三维网络。
:::

#### 4.1 基础公式

ΔV = I × R

其中：ΔV 为电压降（V）；I 为流经路径的电流（A）；R 为路径等效电阻（Ω）。

例如，某条电源路径的等效电阻为 0.05 Ω，流过的电流为 0.2 A：

ΔV = 0.2 × 0.05 = 0.01 V = 10 mV

这只是教学计算。实际芯片需要考虑整个三维电源网络、多个供电路径、负载分布、温度和电源入口模型。

:::fig pec-structure.jpg | 图 12-7 电源网络结构与 IR Drop 示意。左上「本专题聚焦」+ 六条学习目标；中上「收尾主要任务」四条；右上「典型 Powerplan 结构」PAD→PG Ring→PG Stripe→PG Mesh→Core 的层级图；中右「IR Drop 基础」等效电路（VDD → R → VDD'）；左下「IR Drop 分析与结果示例」热图（超红代表压降越大）；中下「EM 基础」正常 vs 发生 EM 的金属截面；右下「优化策略」七条 + 「收敛流程与签核要点」。
:::

**这张图右上那个层级结构，把"电怎么一路送进去"画清楚了**

```text
PAD（供电脚）
  ↓
PG Ring（电源环，绕芯片一圈）
  ↓
PG Stripe（电源条带，纵横贯穿）
  ↓
PG Mesh（电源网格，密集成网）
  ↓
Core（标准单元区）
```

**每一层的作用不同，缺一层都不行**

| 层级 | 作用 | 缺了会怎样 |
|---|---|---|
| **PAD** | 与外部封装连接的供电入口 | 没有电源来源 |
| **PG Ring** | 汇总并初步分配到各区域 | 电流集中在入口附近，远处供不上 |
| **PG Stripe** | 把电从环引入 Core 内部 | Core 中部压降大 |
| **PG Mesh** | 在 Core 内部密集分配 | 局部压降不均 |
| **Core** | 最终用电器件 | — |

**「VDD → R → VDD'」这个简化电路图，是本课最核心的模型**

```text
VDD（理想电源）──[ R ]── VDD'（实际到达单元的电压）
                   ↑
            R 是整条供电路径的等效电阻

IR Drop = ΔV = VDD - VDD'
```

**为什么用「等效电阻」而不是真实电阻**

因为真实路径是**三维网络**（多层金属 + 无数 Via + 分布式负载），不可能逐段算。工程上用**等效电阻**代表整条路径的"难走程度"，**这个值是从版图里提取（extract）出来的**。

**这是理解 IR Drop 分析的关键**：分析工具做的事，就是把这个三维网络简化成电阻网络，然后算每个节点的电压。

#### 4.2 静态 IR Drop 与动态 IR Drop

| 类型 | 分析含义 | 常见输入 / 关注点 |
|---|---|---|
| Static IR Drop | 基于静态或平均负载电流，评估稳态电压下降 | 平均功耗、静态电流估计、PG 网络电阻 |
| Dynamic IR Drop | 考虑随时间变化的开关电流与瞬态供电响应 | VCD / SAIF 或 Vectorless 活动、时钟 / 数据切换、去耦电容与封装模型 |

动态分析更关注同时切换、瞬态电流峰值和电源噪声；静态分析则有助于先定位稳态电阻路径薄弱点。

#### 4.3 IR Drop 热点如何观察？

:::fig stage3-l11-4.png | 图 12-8 AI 生成的 IR Drop 热点概念图，仅用于认识热图颜色与热点分布；不是实际 Innovus / Voltus 分析结果。
:::

- 先确认热图单位、色标上下限和显示的 Net / Power Domain。
- 查看最大 IR Drop、平均 IR Drop，以及超出项目阈值的实例数量。
- 通过 Result Browser 或对象查询定位热点区域中的 Instance、Net、Layer 和电源路径。
- 结合 PG Stripe、Via、Macro 位置和负载分布判断根因。
- 不要只看颜色；必须读取报告中的实际数值和分析条件。

**阈值不能照搬** IR Drop 的允许值由设计电压、库表征、时序裕量、工艺 / 项目规范和 Signoff 条件决定。本课不提供通用 5% 或 10% 通过标准。

### 五、Innovus Early Rail Analysis 与 Voltus 分析流程

Cadence 的电源完整性流程可从 Innovus Early Rail Analysis 开始，并进一步使用 Voltus 进行 Static / Dynamic Power and Rail Analysis、IR Drop 与 EM 分析。完整流程需要正确的设计数据、功耗信息、电源网络模型和工艺条件。

| 阶段 | 工作内容 | 输出 / 检查重点 |
|---|---|---|
| 设计数据检查 | 确认数据库、网表、LEF、PG 映射、Power Domain 和电源入口 | 设计数据完整性报告 |
| 功耗设置 | 准备 Liberty、工作条件、活动信息或 Vectorless 设置 | Power Analysis 数据与功耗报告 |
| Rail Analysis | 运行 Static / Dynamic Rail Analysis | IR Drop、实例电压、Resistance / Current 结果 |
| 热点定位 | 查看热图、Result Browser、最差实例和电源路径 | 热点 Net / Layer / Instance 清单 |
| 优化迭代 | 调整 Stripe、Via、路径、布局或局部 PG | 优化前后对比报告 |

#### 5.1 GUI 操作思路

- 在 Innovus 中完成 PG 网络并保存设计数据库。
- 按团队流程打开 Power Analysis / Rail Analysis 设置窗口。
- 确认电压源、温度、Corner、功耗数据和电源网络名称。
- 先运行 Static Rail Analysis，检查稳态电压下降与高电阻路径。
- 如果项目要求动态分析，准备活动信息、去耦电容和封装模型，再运行 Dynamic Rail Analysis。
- 加载结果数据库，选择 IR Drop / Resistor Current 等结果视图，检查热点和报告。

**工具能力边界** Cadence 官方将 Voltus 定位为完整的 EM-IR、Power 和 Power Integrity 分析平台，并与 Innovus 集成支持 Early Analysis / IR-aware implementation。不同项目可能只具备 Innovus Early Rail Analysis，未必安装或授权完整 Voltus。

:::term EM Rule | 电迁移规则
工艺厂给出的「每层金属、每种线宽，允许过多大电流」的表。Powerplan 时线宽能不能定下来，就是查这张表。线宽不够 → 电流密度超标 → 长期会断。
:::

### 六、EM（Electromigration，电迁移）基础

EM 是金属互连在长期电流密度作用下，金属原子发生迁移的可靠性问题。严重时可能形成空洞（Void）或突起（Hillock），导致电阻升高、开路或短路风险。

:::fig stage3-l11-5.png | 图 12-9 电迁移机制概念示意图。电子流、Void 和 Hillock 为教学说明，不是实际工艺截面照片。
:::

#### 6.1 电流密度

J = I / A

J 为电流密度（A/cm² 或项目指定单位），I 为电流，A 为有效导电截面积。导线越窄、越薄，或者电流越大，电流密度通常越高。

**EM 的物理机制，用一句话说清**

> 金属导线里通大电流时，电子在电场驱动下高速流动，会**撞击金属原子、把原子顺着电子流方向推走**。原子被推走的地方变薄（形成 void 空洞），堆到的地方隆起（形成 hillock 小丘）。

```text
正常金属（厚度均匀） → 长期大电流 → 局部变薄/空洞 → 电阻升高 → 最终断裂
```

**EM 的三个关键特征**

| 特征 | 说明 |
|---|---|
| **是累积过程** | 不是一通电就坏，跑几个月甚至几年才失效 |
| **看电流密度不看总电流** | J = I/A，同样 100mA，细线会烧、粗线没事 |
| **对温度极敏感** | 温度升高会大幅加速（见下面的寿命模型） |

#### 6.2 EM 判据与寿命模型

**核心判据：J ≤ Jmax**

```tcl
J = I / A
  J 为电流密度（A/cm² 或项目指定单位）
  I 为电流
  A 为有效导电截面积

判据：J ≤ Jmax（工艺提供的上限值）
```

**Jmax 从哪来** 由 Foundry 的 PDK 按金属层、厚度、宽度、温度、寿命要求给出。**不同层、不同宽度、不同温度的 Jmax 都不一样**，不能用一个通用值。

**EM 寿命模型：Black's Equation（了解即可）**

```text
MTTF = A × J^(-n) × exp(Ea / kT)

MTTF：平均失效时间（Median Time To Failure）
J   ：电流密度
n   ：电流密度指数，通常 1 ~ 2
Ea  ：激活能（和金属材料有关）
k   ：玻尔兹曼常数
T   ：绝对温度
```

**这个公式最重要的不是背，而是理解它的两个结论**

| 结论 | 含义 |
|---|---|
| **J 的 -n 次方** | 电流密度翻倍，寿命可能降到 1/2 甚至 1/4（n=1~2） |
| **exp(Ea/kT)** | **温度升高会指数级缩短寿命** |

**为什么温度这么关键** 因为它是**指数关系**，不是线性。温度从 85℃ 升到 125℃，寿命可能缩短好几倍。**所以自热效应（self-heating）必须考虑**——高电流的线自身会发热，进一步加速 EM。

**这就解释了为什么 EM 分析要指定温度和占空比条件**——脱离条件谈 EM 是没有意义的。

#### 6.3 EM 分析关注什么？

- 金属层的电流密度是否超过工艺 / Foundry 规则。
- Via / Via Array 是否承受过高电流，是否需要并联 Via。
- 温度、占空比、工作时间和自热效应是否符合分析条件。
- 是否存在局部电流拥挤、窄颈或高阻连接。

**「窄颈」是最典型的 EM 失效点**

```text
宽金属（电流分散）→ 突然变窄 → 窄颈处电流密度最高 → 最容易 EM
                                ↑
                          重点检查这里
```

这个位置常见于：Via 阵列之后、metal 宽度过渡处、stripe 与 rail 交接处。

**EM 限值说明** EM 规则依赖金属层、厚度、宽度、温度、使用寿命、占空比和 Foundry 规范。本课不设置统一的 A/cm² 通过阈值；必须使用当前 40nm PDK / Signoff 规则。

### 七、PG 资源占用：电源网格对信号布线的影响

Power Stripe 和 Via 会占用金属层轨道。电源网格越密、越宽，供电能力可能提升，但留给信号线的资源会减少，局部拥塞和绕线风险可能增加。

:::fig stage3-l11-6.png | 图 12-10 较疏与较密 PG Grid 的资源占用对比示意图。
:::

#### 7.1 需要评估的参数

| 参数 | 增大 / 减小的影响 | 检查重点 |
|---|---|---|
| Stripe Width | 加宽通常降低电阻、提高载流能力，但占用更多轨道 | IR Drop / EM 与信号 Track 资源之间折中 |
| Stripe Pitch | 减小 Pitch 会提高 Stripe 密度，也会增加 PG 资源占用 | 热点改善是否值得资源代价 |
| Via 数量 / 阵列 | 增加并联 Via 可降低连接电阻，但占用更多局部空间 | Via DRC、拥塞和电流分配 |
| PG Layer 分配 | 使用更高层 / 更厚金属可能降低电阻，但需要合法 Via Stack | PDK Preferred Direction、层资源和信号需求 |

#### 7.2 简化的 Stripe 占用估算

仅作为初步几何估算：若每组包含一条 VDD 和一条 VSS Stripe，单条宽度均为 1 μm，重复组间距为 40 μm，则该层 PG 金属宽度占比约为：

(1 + 1) / 40 = 5%

这不是 Innovus 的真实 Track Utilization，也没有计入间距、Via Enclosure、Ring 交叉、宏 OBS、信号方向和局部布线限制。实际资源占用应结合工具的拥塞 / Track 报告和版图观察。

### 八、电源网络优化策略

| 问题表现 | 可能原因 | 可评估的优化方法 |
|---|---|---|
| IR Drop 热点集中 | 局部负载电流大、供电路径长或电阻偏高 | 局部加宽 / 增加 Stripe、调整供电路径、检查负载布局 |
| Missing Via / Via 电阻高 | 层间连接不足或 Via 数量偏少 | 按报告补充合法 Via / Via Array，并重新做 DRC |
| EM 超限 | 局部电流密度过高、金属或 Via 截面不足 | 加宽金属、并联 Via、增加供电路径或调整负载分布 |
| 信号拥塞增加 | PG Stripe 太密或占用关键层轨道 | 调整 Pitch / 层分配，评估局部 PG 而非全局盲目加密 |
| Macro 周边供电弱 | Macro PG Pin 连接路径长或 Via 不足 | 检查 LEF Pin 几何、Block Pin 连接和局部 PG 强化 |

优化原则：先定位热点的 Net / Layer / Instance / Region，再判断根因。不要在没有分析依据的情况下同时加宽所有 Stripe、增加所有 Via 或改变整个 Core 的 PG 密度。

**每次优化后的复查** 任何 PG 修改都可能引入新的 DRC、Short、Via 规则问题或信号拥塞。每次修改后，都要重新执行受影响的结构检查与分析，并在相同条件下比较前后报告。

**七种优化手段与它们各自解决什么（对照第 11 课的根因表）**

| # | 手段 | 降低什么 | 适用于 |
|---|---|---|---|
| 1 | **加宽电源金属** | 降低电阻 → 减小 IR Drop、提高电流承载能力 | IR 超标、EM 接近限值 |
| 2 | **增加电源层/加密网格** | 提供更多并联路径 → 分散电流、降低电流密度 | 局部电流集中 |
| 3 | **增加过孔（Via）** | 降低垂直互连电阻 → 提升 Via 的电流能力 | Via 处 EM 超限、Via 电阻高 |
| 4 | **优化 Macro 落地与供电** | 缩短供电路径 → 改善局部压降与电流集中 | macro 边缘掉压 |
| 5 | **均衡功耗分布** | 避免局部大电流 → 减小 IR Drop 与 EM 风险 | 功耗集中在某区域 |

**第 5 条是"治本"而不是"治标"**

前面四条都是**改供电网络去适应负载**，而第 5 条是**改负载分布去适应供电网络**。

```text
治标：哪里压降大，就在哪里加宽（改供电）
治本：把高功耗模块分散开，让电流不要挤在一起（改负载）
```

**什么时候该用治本** 如果某个区域的压降问题**反复出现**（加了宽度还是超标），说明是**功耗密度本身太高**——这时候挪模块或分散功耗比继续加宽更有效。

### 八之一、优化案例：从 4.8% 到 2.0%

抽象的优化原则不如一个具体案例清楚。这一节看一个真实的优化过程。

:::fig pec-checklist.jpg | 图 12-11 收尾检查清单与优化案例。左上「主题概览」四条学习内容；中上「收尾关键检查项」五项（网格完整性/层次与宽度/过孔连接/特殊区域/DRC 与 LVS）；右上「IR Drop 基础」等效电路 + 影响；中左「EM 基础」正常 vs 发生 EM 的金属对比；中中「IR Drop/EM 分析流程」四步；中右「常见优化手段」五条 + 优化前后热图对比；底部「关键总结」三条。
:::

**案例：一个真实的优化过程**

| 阶段 | 状态 | 数值 |
|---|---|---|
| **初始** | IR Drop 超标 | **最大 ΔV = 38 mV（4.8% × VDD）** |
| **优化** | 加密 M8/M9 并增加 Via 密度 | — |
| **结果** | 满足规范 | **最大 ΔV = 16 mV（2.0% × VDD）** |

**这个案例值得注意的三点**

**① 4.8% 已经接近 5% 的红线**

如果判据是「ΔV ≤ 5% × VDD」，那 4.8% 是**勉强通过**。但工程上通常不会让设计贴在红线上——**没有余量意味着任何变动（温度、工艺、ECO 增加负载）都会超标**。

**② 优化手段是「加密 M8/M9 + 增加 Via 密度」**

注意这里有两个动作，对应两个不同的问题：
- **加密 M8/M9**（提高层金属）→ 降低水平/垂直主干电阻
- **增加 Via 密度** → 降低层间连接电阻

**两个一起做才有效**，因为如果只加密金属但 Via 不够，电流卡在 Via 那里，加密金属也白搭。

**③ 从 4.8% 降到 2.0%，改善了 58%**

这个改善幅度说明：**布局阶段的供电网络往往有明显优化空间**。不需要重新做 floorplan，光靠加密和加 Via 就能大幅改善。

**反过来也说明一个问题**：如果初始值是 8%、10% 这种严重超标，光加密可能救不回来，**要回头看 floorplan 和 macro 位置**。

**这张图里还有「关键总结」三条，值得抄下来**

| # | 总结 |
|---|---|
| 1 | **Powerplan 收尾**：确保 PG 网络完整、可靠、满足规范，并为分析做好准备 |
| 2 | **IR Drop**：关注电源压降大小与分布，保证芯片关键路径与功能正常 |
| 3 | **EM**：关注电流密度与寿命，避免因长期应力导致的金属失效 |

### 九、Powerplan 收尾检查 Tcl 示例

以下脚本只包含前面课程已经学习的结构检查命令。它不代替 Voltus / Rail Analysis，也不声称完成 IR Drop 或 EM 签核。请先创建 reports 目录，并按本机 Innovus 20.10 帮助核对参数。

```tcl
# ==========================================
# Innovus 20.10 Legacy Tcl - Powerplan Closeout
# 结构检查示例；不等于 IR / EM Signoff
# ==========================================
# 1. PG Pin 映射检查
checkDesign -powerGround -noHtml \
    -outfile reports/pg_pin_check.rpt
# 2. PG Via 检查
verifyPowerVia -net {VDD VSS} \
    -report reports/pg_via_check.rpt
# 3. PG 连通性检查
verifyConnectivity -net {VDD VSS} \
    -type special -noAntenna -allPGPinPort \
    -report reports/pg_connectivity.rpt
# 4. Special Route DRC 检查
verify_drc -check_only special \
    -report reports/pg_special_drc.rpt
# 5. 保存检查后的数据库
saveDesign ../output/powerplan_closeout_checked.enc
```

**执行顺序建议** 先运行 PG Pin 映射、Via、Connectivity 和 Special DRC 检查；结构问题处理完成后，再运行项目配置的 Innovus Early Rail / Voltus Static 或 Dynamic IR / EM 分析。

### 十、Powerplan 结果整理与交付

Powerplan 收尾不仅是保存数据库，还要让后续工程师知道使用了哪些 PG 参数、运行过哪些检查、哪些问题已解决、哪些问题仍然开放。

| 交付内容 | 建议保存的文件 / 信息 |
|---|---|
| 设计数据库 | Powerplan 完成后的 Innovus checkpoint / .enc 数据库 |
| PG 脚本 | globalNetConnect、addRing、addStripe、sroute 和检查脚本 |
| PG 参数记录 | VDD / VSS、Ring / Stripe 层、Width、Spacing、Pitch、Offset、Via Rule |
| 结构检查报告 | PG Pin Mapping、verifyPowerVia、verifyConnectivity、Special DRC |
| IR / EM 分析结果 | 分析工具 / 版本、Corner、温度、电压、活动文件、IR Drop / EM 报告 |
| 问题清单 | 热点位置、Net / Layer / Instance、整改动作、复查结果和未关闭项 |
| 版图截图 | 全局 PG Grid、Macro PG、Follow Pin、热点局部放大图 |

#### 10.1 建议的目录结构

```text
powerplan_closeout/
├── db/
│   └── powerplan_closeout_checked.enc
├── scripts/
│   ├── pg_connect.tcl
│   ├── pg_sroute.tcl
│   └── pg_check.tcl
├── reports/
│   ├── pg_pin_check.rpt
│   ├── pg_via_check.rpt
│   ├── pg_connectivity.rpt
│   ├── pg_special_drc.rpt
│   ├── ir_drop/
│   └── em/
├── screenshots/
│   ├── pg_overview.png
│   ├── macro_pg_zoom.png
│   └── ir_hotspot.png
└── README_powerplan.md
```

#### 10.2 交付前检查清单

- VDD / VSS PG Pin 映射正确，Floating PG Pin 已处理或有明确说明。
- Missing Via、PG Open、Short 和 Special DRC 已处理并复查。
- IR Drop / EM 分析使用的电压、温度、Corner 和活动信息已记录。
- 热点位置、Net、Layer、Instance 和整改结果已记录。
- PG Stripe / Via 对信号布线资源的影响已评估。
- 数据库、脚本、报告和关键截图已保存到交付目录。

:::lab 上机练一遍
1. 运行 checkDesign -powerGround，记录 VDD / VSS 的 PG Pin 总数、Floating 数量和映射情况。
2. 运行 verifyPowerVia，查看是否存在 Missing Via，并记录 Net / Layer Pair。
3. 运行 verifyConnectivity，确认 VDD / VSS 的 Special PG 网络是否存在 Open 或未连接 PG Port。
4. 运行 verify_drc -check_only special，记录 Short、Spacing、Cut 等违规数量。
5. 打开 Power / Rail Analysis 或项目配置的 Voltus 流程，了解 IR Drop 结果热图和 Result Browser。
6. 找出一个 IR Drop 热点，记录最大值、Net、Layer、附近 Instance / Macro 和可能原因。
7. 了解 EM 报告中的 Current Density、Layer、Limit 和 Result 字段；不自行设定 PDK 阈值。
8. 比较 PG Stripe 宽度 / Pitch 调整前后的资源占用与拥塞情况。
9. 整理 Powerplan 数据库、脚本、检查报告和截图，完成交付目录。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 让 IR Drop 刚好卡在规范边缘
**现象**：规范要求 ΔV ≤ 5% × VDD，跑出来 4.8%，觉得"通过了"，就这样交付。

**事实**：4.8% 是**勉强通过**，没有余量。任何变动都可能让它超标——温度升高、工艺角变化、后续 ECO 增加负载、甚至改一根线都可能突破 5%。

**后果**：签核前某个 corner 下超标，被迫返工；或者流片后在实际工况下功能异常。

**正确做法**：留出余量（工程上通常要求实测值 ≤ 规范的 80%，即 4% 以内）。如果卡在边缘，继续优化。

**记住**：**贴着红线通过 ≠ 安全，只是"暂时没被抓住"。**
:::

:::pitfall 只看 IR Drop，不检查 EM
**现象**：IR 分析结果良好，就认为供电网络没问题，直接交付。

**事实**：IR Drop 和 EM 是两个完全不同的指标。IR 是**电阻性压降**（影响功能和时序，立刻体现）；EM 是**金属被电流冲蚀**（影响寿命，几个月后才爆发）。

**后果**：芯片出厂时测试全过，客户用半年后批量失效——这是最严重的召回类型。

**正确做法**：两个都跑，两个都达标才算完。而且 EM 必须覆盖多个温度和 corner。

**记住**：**IR 决定"现在能不能用"，EM 决定"能用多久"。**
:::

:::pitfall 优化时只加密金属，不补 Via
**现象**：IR Drop 超标，把 Stripe 加宽、加密，结果改善有限。

**事实**：电流是**从 Via 穿过去的**。如果 Via 数量不够，它本身就是瓶颈——金属再宽，电也卡在 Via 那儿过不去。

**正确做法**：金属加密和 Via 补充**同时做**。判断依据：看 IR 报告里压降集中在哪——如果是层间转换处，就是 Via 问题；如果是长距离路径，才是金属宽度问题。

**记住**：**水管理论——管子再粗，接口小了还是流不快。**
:::

:::pitfall 把 IR Drop 和 EM 当成同一件事
**现象**：觉得「两个都是电源问题，一起看就行」。

**事实**：它们查的是**完全不同的物理量**，出问题的方式也不同。

| | 查什么 | 超标后果 | 时间尺度 |
|---|---|---|---|
| **IR Drop** | 电压降了多少（V） | 电压不够 → 速度慢或不工作 | **立刻**，芯片功能就不对 |
| **EM** | 电流密度超了没（A/cm²） | 金属被侵蚀 → 断裂或短路 | **长期**，几个月后失效 |

**后果**：只做 IR Drop 忘了 EM，芯片能用三个月然后大批失效（召回）；只做 EM 忘了 IR Drop，芯片一测就不过。

**记住**：**IR Drop 决定「现在能不能工作」，EM 决定「能用多久」。两个都要过。**
:::

:::pitfall 以为加宽电源线一定更好
**现象**：IR Drop 超标了，直接把所有 Stripe 加宽一倍。

**事实**：电源线是**最优先占用布线资源**的。你把 Stripe 加宽，信号线能走的轨道就少了。

**后果**：IR Drop 指标好看了，route 阶段大量 short 和 detour，时序也变差——问题被从「供电」转移到了「布线」。

**正确做法**：先看是**整体不够**还是**局部不够**：
- 整体不够 → 加宽或加密度，但要评估信号线的余量；
- 局部不够 → 只在那一片加密，别全片动。

**判断依据**：看 IR Drop 分布图，红色集中在哪就处理哪。
:::

:::pitfall 用平均电流评估动态压降
**现象**：算 IR Drop 时用报告里的平均电流，算出来只有 30mV，觉得完全没问题。

**事实**：动态 IR Drop 看的是**瞬时电流**。所有时钟沿同时翻转的那一瞬间，电流可能是平均值的几倍到十几倍。

**后果**：平均值算出来很安全，实际芯片一上电就在某些位置出现电压崩塌，功能间歇性出错——而且这种错**很难复现、很难定位**。

**做法**：静态用平均值粗估可以，但**签核必须跑动态分析**（Vector-based 或 Vectorless）。
:::


:::check
- 能说清 IR Drop 与 EM 查的是不同物理量，以及各自的时间尺度
- 能区分静态与动态 IR Drop，知道各自怎么估
- 能解释为什么加宽电源线不等于变好（布线资源取舍）
- 知道动态压降不能用平均电流评估，签核要跑动态分析
- 能说出 IR Drop 超标时先分整体/局部，再决定加密范围
- 能解释 EM 为什么看电流密度而非总电流
- 能列出 Powerplan 收尾要交付的五项内容
:::

### 十一之一、收尾全流程复盘

:::fig pec-closeout.jpg | 图 12-12 Powerplan 收尾全流程。左上「主题概览」三阶段（前期搭建 → 收尾优化 → 电源可靠性验证）；中上「收尾主要工作」四条 + PDN 结构小图；右上「IR Drop 基础」等效电路 + 影响；中左「IR Drop 分析与优化方法」热图 + 优化手段；中中「EM 基础」金属空洞示意；中下「EM 分析与判据」+ 常见优化方法；右下「收尾要点总结」四条。
:::

**三个阶段的完整链条**

```text
前期搭建 —— 规划电源结构、生成 PG 网络、初步连通性
    ↓
收尾优化 —— 完善与修复、提升电源质量、为签核做准备  ← 本课重点
    ↓
可靠性验证 —— IR Drop 分析、EM 分析、修复与收敛
```

**为什么"收尾优化"是承上启下的关键**

| 如果收尾没做好 | 后果 |
|---|---|
| 连通性有 open | IR 分析结果**没有意义**（断开的网络算出什么都是错的） |
| Via 不足没补 | EM 分析会大面积超限，**返工量巨大** |
| 电源域没检查 | 可能带着短路进入签核，**后期发现代价极高** |

**也就是说：收尾不是"走过场"，它决定了后面分析能不能做、结果可不可信。**

**EM 分析的判据，这里补充一个更具体的说法**

| 判据 | 说明 |
|---|---|
| **工具用电流密度 J = I/A 与工艺限值比较** | 这是基础判据 |
| **同时考虑温度、寿命模型（Black's Equation）** | 同样电流下，温度高、要求寿命长，允许的 J 就更小 |
| **典型判据：J ≤ Jlimit（工艺库提供的限值）** | Jlimit 已经内含了温度和寿命要求 |

**注意最后一行**：实际用的时候，不需要自己代 Black's Equation，**PDK 给出的 Jlimit 已经把这些因素折算进去了**。你只需要保证 J ≤ Jlimit。

**四条收尾要点总结（全课收束）**

```text
□ 收尾 Powerplan：连通、密度、Via、DRC/LVS 完备
□ IR Drop：控制电源压降在目标范围（如 ≤5%~10% VDD）
□ EM：满足电流密度限制，确保长期可靠性
□ 迭代优化与签核，最终收敛到可量产的 PDN 方案
```

### 十二、本课总结与下一课

- 完成 Powerplan 收尾检查，理解 PG Pin、Via、Connectivity 和 Special DRC 的检查分工。
- 理解 IR Drop 的 ΔV = I × R 基础关系，以及静态 / 动态分析的区别。
- 理解 EM 与电流密度、金属截面、温度和工艺规则的关系。
- 能够评估 Stripe / Via 对信号布线资源的影响。
- 能够根据热点根因选择加宽、加密、补 Via、调整路径或布局等优化方法。
- 能够整理 Powerplan 数据库、脚本、报告和截图，为后续阶段交接。

下一课：第 13 课时 PowerPlan 多电源域与 UPF 基础：电源域划分、Isolation / Level Shifter / Retention、UPF 文件核对与多域 PG 规划。多域讲完后，第 14 课做 Floorplan 综合检查与项目交接。

### 参考资料与版本说明

1. Cadence Voltus Power-Grid Analysis and Signoff Training Course：Early Rail Analysis、Static / Dynamic Power and Rail Analysis、IR-drop mitigation、EM 分析等课程目标与模块。

2. Cadence Voltus IC Power Integrity Solution 产品资料：Missing Via / Short 检查、Static IR Drop、Resistance Analysis、Dynamic Noise、Power / Signal EM 分析与 Innovus 集成。

3. Cadence Community，Voltus Voice: Accelerate Power Signoff and Design Closure with this IR Aware Placement Technology（2020-09-21）：Early Rail Analysis、IR-aware Placement、热点识别与优化闭环。

4. UC Berkeley EECS 151/251A，From a GCD block to a chip：PG Row Rail、Power Stripe、Via 连接、IR Drop 的 I×R 关系和电源网格对信号轨道的占用。该实验使用 Sky130 教学工艺，具体层号 / 数值不能照搬到本课程 40nm PDK。

说明：本课使用用户提供的 Innovus 20.10 真实主界面截图，仅标注 Power 菜单入口；原始会话显示 Not in Memory。IR Drop 热图为 AI 生成概念图，其他结构图为教学绘制示意图，不冒充真实 Voltus 报告或真实芯片 GDS。命令示例采用 Legacy Tcl 风格，执行前请在本机 Innovus 20.10 用 help / man 核对选项；IR / EM 阈值必须来自项目 PDK / Foundry 规则。
:::interview 面试题 · IR Drop 与 EM
?IR Drop 和 EM 分别查什么？后果和时间尺度有什么不同？| IR Drop 查电压降了多少伏，超标是电压不够导致速度慢或不工作，立刻表现为功能错误；EM 查电流密度是否超标，超标是金属被侵蚀导致断裂或短路，几个月后才爆发。前者决定「现在能不能工作」，后者决定「能用多久」。| 追问：两个只做一个行不行？答：不行。只做 IR 忘了 EM，芯片能用三个月然后批量失效（召回）；只做 EM 忘了 IR，芯片一测就不过。
静态 IR Drop 和动态 IR Drop 有什么区别？| 静态按平均电流算，反映持续负载能力，早期能粗估；动态按瞬时开关电流算，所有单元同时翻转的瞬间电流远超平均值，会形成电压凹陷，必须跑动态仿真才能看出来。| 追问：为什么不能用平均电流估动态压降？答：会严重低估，得出「很安全」的错误结论，实际芯片上电后在局部电压崩塌。
为什么加宽电源线不一定更好？| 电源线优先占用布线资源。加宽 Stripe 会让信号线可用轨道减少，route 阶段 short 和 detour 增加、时序变差——问题从供电转移到了布线。| 追问：那该怎么处理？答：先看是整体不够还是局部不够，看分布图，红色集中在哪就处理哪，别全片加宽。
IR Drop 超标怎么定位是 Source 段还是版图段的问题？| 看压降分布：如果从 pad 到 Core 的整段都在往下掉，是 Source 段（封装 + 焊盘数量）的问题，加宽版图线没用；如果只是 Core 内部某片低，才是版图布线问题。| 追问：Source 段问题怎么解决？答：回封装团队增加焊盘/bump 数量或优化分布，不是版图能解决的。
为什么 Early Rail Analysis 的结果不能当签核依据？| 它是简化模型，不含真实电流分布、不做动态分析、对局部热点不敏感。早期显示安全，Signoff 用 Voltus 精确分析后才发现某些位置严重超标。| 追问：那它有什么用？答：早期判断量级方向（够不够、差几倍），不能用于最终签核。
?IR Drop 和 EM 最本质的区别是什么？| IR Drop 是电阻性压降（ΔV = I×R），影响功能和时序，立刻体现——电压不够单元就变慢甚至不工作；EM 是金属被长期电流冲蚀导致原子迁移，影响寿命，几个月甚至几年后才爆发。所以 IR 决定"现在能不能用"，EM 决定"能用多久"。| 追问：只做一个行不行？答：不行。只做 IR 会漏掉可靠性风险（批量召回），只做 EM 会漏掉功能性问题（一测就不过）。
IR Drop 的判据是什么？为什么不能卡在边缘？| 判据是 ΔV ≤ 5%~10% × VDD（如 VDD=0.8V 则 ΔV ≤ 40~80mV）。不能卡在边缘因为没余量——温度升高、工艺角变化、后续 ECO 增加负载都会让它超标。工程上通常要求实测值 ≤ 规范的 80%。| 追问：卡在 4.8%/5% 会怎样？答：签核前某个 corner 下可能超标被迫返工，或者流片后实际工况下功能异常。
EM 的判据是什么？Jlimit 从哪来？| 判据是 J ≤ Jlimit，其中 J = I/A（电流÷截面积）。Jlimit 由 Foundry 的 PDK 按金属层、厚度、宽度、温度、寿命要求给出，不同层不同宽度不同温度的限值都不一样，不能用通用值。| 追问：需要自己算寿命吗？答：不需要，PDK 的 Jlimit 已经把温度和寿命因素折算进去了。
Black's Equation 说明了什么？为什么温度这么关键？| MTTF = A × J^(-n) × exp(Ea/kT)。两个结论：①J 有负指数（n=1~2），电流密度翻倍寿命可能降到 1/2 甚至 1/4；②温度是指数项 exp(Ea/kT)，温度升高会指数级缩短寿命，不是线性。所以自热效应必须考虑，EM 分析必须指定温度条件。| 追问：85℃ 升到 125℃ 差多少？答：指数关系，寿命可能缩短好几倍。
EM 最容易在哪里失效？| 窄颈（necking）处——宽金属突然变窄的地方电流密度最高。常见位置：Via 阵列之后、metal 宽度过渡处、stripe 与 rail 交接处。这也是为什么 EM 热图上的红点往往是"亮点"而不是"大片红"。| 追问：怎么修？答：加宽窄颈段金属，或增加更多并联路径分流。
Powerplan 收尾的四项任务是什么？| ①细化与完善 PDN（补局部电源、修断点、优化连通性）②确认电源域与隔离（多域是否正确隔离）③检查电源资源（宽度、层次、密度是否满足）④为后续分析准备（导出网表与版图信息）。| 追问：哪项最容易被忽略？答：第④项——没有完整的网表和寄生信息，后面 IR/EM 分析根本跑不起来。
为什么收尾的四个步骤顺序不能乱？| 顺序是：检查完整性 → 优化金属与 via → 处理特殊区域 → 验证与修复。如果跳过第 1 步直接优化，可能在一个本来就断开的网络上加密金属——加密了也没用，因为电根本过不去。| 追问：特殊区域为什么要单独处理？答：标准单元区、macro 区、IO/IP 的问题和修法都不同，一刀切解决不了所有问题。
为什么优化时金属加密和补 Via 必须一起做？| 因为电流是从 Via 穿过去的，Via 数量不够它本身就是瓶颈——金属再宽，电也卡在 Via 那儿。判断依据：看压降集中在哪，层间转换处是 Via 问题，长距离路径才是金属宽度问题。| 追问：怎么快速判断？答：看 IR 报告的热点位置和层分布。
一个真实的 IR Drop 优化案例是什么样？| 初始 ΔV = 38mV（4.8%×VDD）超标边缘，通过加密 M8/M9 并增加 Via 密度，降到 16mV（2.0%×VDD），改善 58%。注意两个动作对应两个问题：加密高层金属降主干电阻，加 Via 降层间连接电阻，两个一起做才有效。| 追问：如果初始是 10% 呢？答：光加密可能救不回来，要回头看 floorplan 和 macro 位置。
收尾为什么不能"走过场"？| 因为收尾决定了后面分析能不能做、结果可不可信。连通性有 open，IR 分析结果没有意义（断开的网络算出什么都是错的）；Via 不足没补，EM 分析会大面积超限，返工量巨大；电源域没检查，可能带着短路进入签核。| 追问：收尾和签核的关系？答：收尾是签核的前提——只有收尾确认 PDN 完整可靠，后面的 IR/EM 分析结果才有效。
:::
