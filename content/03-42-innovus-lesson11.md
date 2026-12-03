---
id: 03-42-innovus-lesson11
no: 43
stage: 3
title: 第 11 课时｜Powerplan 收尾与 IR Drop / EM 基础
en: Lesson 11: Powerplan Closeout and IR/EM Basics
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 电源网络检查、IR Drop / EM 基础分析、PG 资源占用与结果整理
---

## 第 11 课时｜Powerplan 收尾与 IR Drop / EM 基础 {#l11}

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

:::fig stage3-l11-1.png | 图 1：Powerplan 收尾闭环：检查、分析、优化、复查与交付
:::

**本课位置** 完成本课后，Powerplan 的基础规划与收尾检查基本完成；下一课进行 Floorplan 综合检查与项目交接，再进入 Placement。

### 二、电源网络收尾检查：连通性与 DRC

完成 Ring、Stripe、sroute、Follow Pin 和 Macro PG 连接后，需要对整个电源网络进行全面检查，避免 Floating PG Pin、Missing Via、Open、Short 或 Special Route DRC。

| 检查项目 | 命令示例 | 主要检查内容 |
|---|---|---|
| PG Pin 映射 | checkDesign -powerGround | PG Pin 是否正确映射到 VDD / VSS，是否 Floating |
| PG Via | verifyPowerVia -net {VDD VSS} | 同网金属交叉处是否缺少 Via |
| PG 连通性 | verifyConnectivity -net {VDD VSS} -type special | Special PG 网络是否 Open、是否有未连接 PG Pin |
| Special DRC | verify_drc -check_only special | Special Wire 的 Short、Spacing、Cut 等规则问题 |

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

:::fig stage3-l11-2.png | 图 2：用户提供的真实 Innovus 20.10 主界面，红框标出 Power 菜单入口；原始会话为 Not in Memory。
:::

#### 3.1 GUI 操作步骤

- 先载入正确的设计数据库，确认底部不再显示 Not in Memory。
- 确认 Core Ring、Power Stripe、PG Via、Follow Pin 和 Macro PG 连接已建立。
- 点击顶部 Power 菜单，查找 Power Analysis、Rail Analysis 或对应 Power Integrity 功能入口。
- 如果使用 Innovus Early Rail Analysis，按工具窗口要求完成电源分析设置，再运行 Rail Analysis。
- 如果项目使用 Voltus，按团队的 Voltus Flow 导入设计数据库、功耗 / 活动信息和电源网络模型。
- 分析完成后，在结果窗口加载 Rail / IR Drop 数据库，选择 IR Drop 结果类型并查看热图、Result Browser 和报告。

**真实界面与示意图的区别** 本课没有把 AI 图伪装成 Innovus / Voltus 实际对话框。Power 菜单入口来自你上传的真实 20.10 截图；分析窗口的具体名称、选项和位置以你本机已安装版本、许可证和项目流程为准。

:::term Static IR Drop | 静态压降
按**平均电流**算的压降，反映持续负载下的供电能力。用简化模型快速评估，在早期阶段就能看，不需要跑完整仿真。
:::

:::term Dynamic IR Drop | 动态压降
按**瞬时开关电流**算的压降。所有单元同时翻转的瞬间，电流需求远远超过平均值，电压会被拉下来形成「凹陷」。这个必须跑动态仿真才能看出来，早期只能用简化方法粗估。
:::

:::term Current Density | 电流密度
单位截面积上通过的电流（A/cm² 或 mA/μm）。EM 检查看的正是它——不是看总电流多少，而是看**每根线里挤了多少电流**。同样 100mA，走一根细线会烧断，走一根粗线就没问题。
:::

### 四、IR Drop：什么是电压降？

IR Drop 是电流流经电源网络电阻时产生的电压下降。电流越大、路径等效电阻越大，电压下降通常越明显。

:::fig stage3-l11-3.png | 图 3：IR Drop 简化等效电路。真实 PG 网络是包含多层金属、Via 和分布式负载的三维网络。
:::

#### 4.1 基础公式

ΔV = I × R

其中：ΔV 为电压降（V）；I 为流经路径的电流（A）；R 为路径等效电阻（Ω）。

例如，某条电源路径的等效电阻为 0.05 Ω，流过的电流为 0.2 A：

ΔV = 0.2 × 0.05 = 0.01 V = 10 mV

这只是教学计算。实际芯片需要考虑整个三维电源网络、多个供电路径、负载分布、温度和电源入口模型。

#### 4.2 静态 IR Drop 与动态 IR Drop

| 类型 | 分析含义 | 常见输入 / 关注点 |
|---|---|---|
| Static IR Drop | 基于静态或平均负载电流，评估稳态电压下降 | 平均功耗、静态电流估计、PG 网络电阻 |
| Dynamic IR Drop | 考虑随时间变化的开关电流与瞬态供电响应 | VCD / SAIF 或 Vectorless 活动、时钟 / 数据切换、去耦电容与封装模型 |

动态分析更关注同时切换、瞬态电流峰值和电源噪声；静态分析则有助于先定位稳态电阻路径薄弱点。

#### 4.3 IR Drop 热点如何观察？

:::fig stage3-l11-4.png | 图 4：AI 生成的 IR Drop 热点概念图，仅用于认识热图颜色与热点分布；不是实际 Innovus / Voltus 分析结果。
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

:::fig stage3-l11-5.png | 图 5：电迁移机制概念示意图。电子流、Void 和 Hillock 为教学说明，不是实际工艺截面照片。
:::

#### 6.1 电流密度

J = I / A

J 为电流密度（A/cm² 或项目指定单位），I 为电流，A 为有效导电截面积。导线越窄、越薄，或者电流越大，电流密度通常越高。

#### 6.2 EM 分析关注什么？

- 金属层的电流密度是否超过工艺 / Foundry 规则。
- Via / Via Array 是否承受过高电流，是否需要并联 Via。
- 温度、占空比、工作时间和自热效应是否符合分析条件。
- 是否存在局部电流拥挤、窄颈或高阻连接。

**EM 限值说明** EM 规则依赖金属层、厚度、宽度、温度、使用寿命、占空比和 Foundry 规范。本课不设置统一的 A/cm² 通过阈值；必须使用当前 40nm PDK / Signoff 规则。

### 七、PG 资源占用：电源网格对信号布线的影响

Power Stripe 和 Via 会占用金属层轨道。电源网格越密、越宽，供电能力可能提升，但留给信号线的资源会减少，局部拥塞和绕线风险可能增加。

:::fig stage3-l11-6.png | 图 6：较疏与较密 PG Grid 的资源占用对比示意图。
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
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | IR Drop 的基础关系式是什么？ | ΔV = I × R |
| 2 | Static IR Drop 和 Dynamic IR Drop 的主要区别是什么？ | 静态侧重稳态 / 平均负载；动态考虑随时间变化的开关电流和瞬态响应 |
| 3 | EM 的主要物理风险是什么？ | 高电流密度下金属原子迁移，可能形成 Void / Hillock，导致开路或短路风险 |
| 4 | 为什么不能无限增加 Power Stripe？ | 会占用信号布线轨道，增加拥塞，并可能引入新的 DRC / Via 资源问题 |
| 5 | verifyConnectivity 通过是否代表 IR Drop / EM 合格？ | 不代表；它只检查相应范围的连接关系 |
| 6 | Powerplan 交付至少要保存哪些内容？ | 数据库、PG 脚本、结构检查报告、IR / EM 分析结果、参数记录和版图截图 |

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

:::quiz
IR Drop 和 EM 分别查什么？超标的后果和时间尺度有什么不同？| IR Drop 查电压降了多少伏，超标是电压不够导致速度慢或不工作，立刻表现为功能错误；EM 查电流密度是否超标，超标是金属被侵蚀导致断裂或短路，属于长期失效，几个月后才爆发。IR Drop 决定现在能不能工作，EM 决定能用多久。
静态 IR Drop 和动态 IR Drop 的区别是什么？| 静态按平均电流算，反映持续负载能力，早期就能粗估；动态按瞬时开关电流算，所有单元同时翻转的瞬间电流远超平均值，会形成电压凹陷，必须跑动态仿真才能看出来。
为什么加宽电源线不一定更好？| 因为电源线优先占用布线资源。加宽 Stripe 会让信号线可用的轨道减少，导致 route 阶段 short 和 detour 增加、时序变差。问题只是从供电转移到了布线。
用平均电流评估动态 IR Drop 有什么风险？| 会严重低估。动态压降看的是瞬时电流，可能是平均值的几倍到十几倍。按平均值算会得出「很安全」的错误结论，实际芯片上电后在局部出现电压崩塌，表现为难复现的间歇性功能错误。
IR Drop 超标时应该怎么处理？| 先看是整体不够还是局部不够：看分布图，红色集中在哪就处理哪。局部问题只在那片加密，不要全片动；整体问题才考虑加宽或加密度，但要评估对信号布线资源的影响。
EM 检查看的为什么是电流密度而不是总电流？| 因为同样 100mA，走一根细线会烧断，走一根粗线完全没问题。关键是单位截面积上挤了多少电流。所以 EM 规则是「每层金属、每种线宽允许多大电流」的表，定线宽就是查这张表。
Powerplan 收尾要交付哪些东西？| 连通性验证通过、DRC 通过、IR Drop 与 EM 的初版分析报告、PG 资源占用评估、以及保存好的数据库和关键参数记录。这些是交给 placement 阶段的输入。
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

### 十二、本课总结与下一课

- 完成 Powerplan 收尾检查，理解 PG Pin、Via、Connectivity 和 Special DRC 的检查分工。
- 理解 IR Drop 的 ΔV = I × R 基础关系，以及静态 / 动态分析的区别。
- 理解 EM 与电流密度、金属截面、温度和工艺规则的关系。
- 能够评估 Stripe / Via 对信号布线资源的影响。
- 能够根据热点根因选择加宽、加密、补 Via、调整路径或布局等优化方法。
- 能够整理 Powerplan 数据库、脚本、报告和截图，为后续阶段交接。

下一课：Floorplan 第 10 / 10 课时 Floorplan 综合检查与项目交接：Core / IO / Macro / PG / 约束文件 / 数据库完整性检查。完成后进入 Placement 阶段，学习标准单元全局布局与合法化。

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
:::
