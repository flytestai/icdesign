---
id: 03-66-innovus-lesson35
no: 67
stage: 3
title: 第 37 课时｜Post-Route 优化：RC 提取、SI 串扰与天线修复
en: Lesson 35: Post-Route Optimization
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Detailed Route 完成以后，芯片中的 Signal Net 已经有真实的金属线和 Via。但这时仍不能直接认为时序已经满足。
---

## 第 37 课时｜Post-Route 优化：RC 提取、SI 串扰与天线修复 {#l37}

:::goal 能说清为什么布完线必须重新提取 RC（之前的寄生都是估算）；能解释一根线为什么会「影响到旁边那根线」（耦合电容）；能区分串扰的两种后果（delta delay 和 glitch）以及哪种更危险；能说清天线效应的物理机制（长金属收集电荷击穿栅氧）；能判断这一版布线在时序和串扰上是否达标。
:::
:::scene 线布完了，但**之前所有的时序分析都是基于「估算的」寄生参数**。真实金属铺下去之后，电阻电容全变了——可能变好也可能变差。这一课要做三件事：用真实几何重新提取寄生、处理串扰、修天线。做完这一步，时序数字才算「接近真实」，虽然真正的签核还要等寄生提取后的 STA。
:::

### 一、Post-Route Optimization 是什么？

:::fig stage3-l35-1.png | 图 1：真实布线完成后，依次进行寄生提取、SI / Timing 分析、优化和签核准备。
:::

Detailed Route 完成以后，芯片中的 Signal Net 已经有真实的金属线和 Via。但这时仍不能直接认为时序已经满足。

因为实际金属线会带来电阻、电容、耦合电容和串扰。Post-Route 阶段需要基于真实布线结果重新提取 RC，重新计算 Timing，再修复剩余 Setup / Hold / DRV / SI 问题。

| 阶段 | 主要工作 | 关键输出 |
|---|---|---|
| Detailed Route | 完成 Wire / Via 真实布线 | Routed Database |
| Post-Route RC Extraction | 提取 Routed Wire 的 R / C / Coupling C | RC Parasitics / SPEF / Extraction Data |
| SI / Timing Analysis | 计算 Setup / Hold、串扰增量延迟和 Glitch | Post-Route Timing / SI Reports |
| Post-Route Optimization | 修复 Setup / Hold / DRV / SI / Antenna 等问题 | 优化后 Routed Database |
| Signoff Prep | 复验 DRC / LVS / Antenna / PPA / MMMC | Signoff 交付资料 |

**关键概念** Post-Route 的优化应该是精细、定向的。Cadence 指南特别提醒：此时不要做不必要的拓扑改变，因为修复一条路径可能制造其他路径的新问题。

:::term RC Extraction | 寄生提取
根据**真实版图几何**（线宽、长度、层、与邻线的距离）算出每根线的电阻和电容。之前用的都是估算模型，布完线才能算真值。
:::

:::term Coupling Capacitance | 耦合电容
两根平行线之间形成的电容。一根线翻转时会通过它把干扰「灌」到另一根线上，这就是串扰的物理来源。
:::

:::term Aggressor / Victim | 干扰源 / 受害线
串扰里翻转的那根线叫 aggressor（攻击者），被干扰的叫 victim（受害者）。同一根线在不同时刻可能既是攻击者也是受害者。
:::

### 二、RC Extraction：把真实金属线变成 R / C 模型

:::fig stage3-l35-2.png | 图 2：真实 Wire 会形成串联电阻、对地电容和相邻 Net 之间的耦合电容。
:::

RC Extraction（寄生参数提取）就是把实际布线的几何形状转换成电阻和电容模型，供 Timing Engine 计算路径延迟。

#### 2.1 R、C、Coupling C 分别是什么？

| 寄生参数 | 通俗理解 | 对电路的影响 |
|---|---|---|
| R（Resistance） | 道路本身有阻力 | 增加信号传播延迟，影响 Slew |
| Ground Cap（对地电容） | 金属线对周围环境形成的电容 | 增加负载，影响 Driver Delay / Net Delay |
| Coupling Cap（耦合电容） | 两条相邻金属线之间的电容 | 相邻 Net 的切换会影响 Victim 延迟和波形 |

#### 2.2 Pre-Route 与 Post-Route Extraction 的区别

| 模式 | 提取依据 | 特点 |
|---|---|---|
| Pre-Route | 周围布线密度 / 估算线长 | 速度快；不报告真实 Coupling |
| Post-Route | 真实 Routed Wire 与邻线距离 | 详细测量；能够报告 Coupling |

Cadence Innovus User Guide 19.11 说明：Post-Route Extraction 在 Detailed Route 之后使用真实线形和周围金属距离进行更详细测量，并报告 Coupling。

#### 2.3 什么时候运行 RC Extraction？

- Detailed Route 完成后，建立 Post-Route Timing 基线时。
- 每次 Post-Route ECO / Wire / Via 修改后，重新提取受影响的寄生。
- 使用新的 RC Corner 或 Signoff SPEF 前，确认提取配置与分析配置一致。
- Metal Fill、Via Swap、Wire Spreading 等操作可能改变寄生，需要重新评估 Timing。

**核心原则** Pre-Route 的估算线长不等于真实 Routed Wire。Post-Route 时序变化大，不一定是工具错误，也可能是实际线长、负载和耦合与早期估算不同。

### 三、Post-Route Extraction 的 Engine / EffortLevel 怎么选？

Innovus 通过 setExtractRCMode 选择 Post-Route Extraction Engine 和 Effort Level。

| EffortLevel | Engine / 模式 | 特点 / 适用场景 |
|---|---|---|
| low | Native Detailed Extraction | 速度快，适合快速分析；精度低于更高等级 |
| medium | TQuantus | 性能和精度折中；有 Quantus Techfile 时，65nm 及以下节点常作为默认选择；不需要 Quantus QRC License |
| high | IQuantus | 精度高于 TQuantus；Cadence 推荐用于 ECO 后提取；需要 Quantus QRC License |
| signoff | Standalone Quantus | 最高精度的 Signoff Extraction；需要 Quantus QRC License，运行时间可能更长 |

对 40nm 设计，medium / TQuantus 可能是实现阶段常见选择，但必须看你的 Quantus Techfile、License、项目 Signoff Flow 和 20.10 补丁。不能仅凭工艺节点决定。

#### 3.1 配置 Post-Route Extraction

```tcl
# 教学示例：选择 Post-Route RC Extraction
# medium / high / signoff 按项目授权与精度要求选择
setExtractRCMode \
    -engine postRoute \
    -effortLevel medium \
    -coupled true
# 执行 RC Extraction
extractRC
```

#### 3.2 为什么要启用 Coupled Capacitance？

如果只考虑对地电容，邻近 Net 的切换影响可能没有被正确纳入 SI 分析。需要在项目 SI / Extraction Flow 中保留 Coupling Capacitance，并确保 Timing Delay Calculator 采用对应 SI-aware 模式。

#### 3.3 RC Extraction 的质量控制

- RC Corner 名称与 MMMC View 对应。
- Techfile / Cap Table / RC Scaling 与项目签核数据一致。
- 确认 Coupling Capacitance 是否提取并用于 SI 分析。
- 使用同一套 SDC / MMMC 对比 Pre-Route 与 Post-Route Timing。
- 第三方 SPEF / Quantus 与 Innovus Native Extraction 要做相关性校准。

**版本说明** 上述 Engine / EffortLevel 说明依据 Innovus 19.11 用户指南。Innovus 20.10 的本机选项、许可证和可用 Engine 可能不同，执行前用 man setExtractRCMode / man extractRC 核对。

### 四、Crosstalk：为什么旁边的线会影响自己的信号？

:::fig stage3-l35-3.png | 图 3：Aggressor 是干扰线，Victim 是受害线；耦合电容会改变 Victim 的延迟和波形。
:::

Crosstalk（串扰）是相邻金属线之间通过 Coupling Capacitance 产生的相互影响。

#### 4.1 Aggressor 和 Victim

| 术语 | 含义 | 理解方式 |
|---|---|---|
| Aggressor | 正在切换、对邻线产生影响的网络 | 干扰者 |
| Victim | 受到邻线耦合影响的网络 | 受害者 |
| Coupling Cap | 两条 Net 之间的耦合电容 | 信号互相影响的通道 |
| Delta Delay | 串扰造成的增量延迟 | 比不考虑串扰时多出的 / 减少的延迟 |
| Glitch | 邻线耦合产生的非预期波形脉冲 | 本来不该出现的小尖峰 |

#### 4.2 同向切换与反向切换

- 当 Aggressor 与 Victim 同时同向切换时，可能减小 Victim 的有效延迟（负 Delta Delay）。
- 当 Aggressor 与 Victim 反向切换时，可能增加 Victim 的有效延迟（正 Delta Delay）。
- 不同切换窗口、路径和波形条件下，可能产生 Glitch 或额外噪声。
- 长并行走线、较小间距和较慢 Slew 通常会加重耦合影响。

Cadence 指南说明：相邻 Net 的寄生耦合会引起增量延迟变化，甚至在邻线切换时在 Victim 上形成 Glitch。

**简单记忆** Aggressor 像隔壁的人突然推了你一下，Victim 的到达时间和波形就可能改变。

### 五、SI / Timing-Driven Routing：布线时就减少串扰

:::fig stage3-l35-4.png | 图 4：关键 Net 可以优先、尽量减少绕行、增加间距，并选择合适 Routing Layer。
:::

NanoRoute 的 SMART Routing 会把 Timing-Driven 与 SI-Driven Routing 结合起来，优先考虑关键路径和噪声敏感网络。

#### 5.1 常见的串扰预防措施

- 增加关键 Net 与邻线之间的 Wire Spacing。
- 尽量减少关键 Net 的长距离平行走线。
- 为关键 Net 选择合适的 Routing Layer，降低 Coupling 和 Resistance。
- 必要时用 VSS / VDD Shielding 保护噪声敏感网络。
- 先修复严重 Transition Violations，因为慢 Slew 更容易受到快速 Aggressor 的影响。
- 避免在严重拥塞区域强行追求极短路径，防止制造更多 DRC 和拥塞。

#### 5.2 Timing-Driven / SI-Driven Routing 示例

```tcl
# 教学示例：在项目允许的 NanoRoute Flow 中启用
setNanoRouteMode -routeWithTimingDriven true
setNanoRouteMode -routeWithSiDriven true
# 完整 routeDesign 在已加载 Timing 信息时，
# 会自动启用 Timing-Driven；本机设置仍需核对
routeDesign
```

Cadence 用户指南说明，`routeDesign` 在已加载 Timing 信息时会自动启用 Timing-Driven Routing；SMART Routing 默认同时使用 Timing / SI Driven。其他分阶段 Router 命令是否自动启用，需按本机设置确认。

#### 5.3 Congestion 与 Timing-Driven Effort 的权衡

| 设计情况 | 建议方向 | 原因 |
|---|---|---|
| 拥塞严重 | Timing-Driven Effort 适当降低 | 避免关键线强行走短路径造成通道拥堵 |
| 拥塞不严重、SI 问题突出 | 可尝试较高 Timing-Driven Effort | 有资源优先安排关键线和 SI 约束 |
| 增加 Effort 后 Timing Violations 激增 | 降低 Effort 并重新评估 | 过度限制绕行可能制造 DRC / Congestion |

**重要** Timing-Driven Routing 不是“所有关键线都走最短路径”。它需要同时考虑 Timing、SI、Congestion 和 DRC。

### 六、Process Antenna Effect：为什么长金属线可能伤害 MOS Gate？

:::fig stage3-l35-5.png | 图 5：制造过程中长金属线可能积累电荷，Antenna Diode 为电荷提供放电通路。
:::

Antenna Effect（天线效应）是制造过程中的工艺问题。金属层在加工过程中可能积累电荷，如果这些电荷通过连接到薄 Gate Oxide 的路径释放，就可能损伤 MOS Gate。

#### 6.1 为什么长金属线会增加风险？

- 制造过程中，尚未完成所有层连接时，长金属线可能像天线一样收集电荷。
- 连接到 Gate 的金属面积越大，工艺规则计算的 Antenna Ratio 可能越高。
- 不同 Metal / Cut Layer 可能有不同 Antenna Rule。
- 是否违规由 Foundry 的 LEF / Tech LEF Antenna Rule 和 Signoff Deck 决定。

#### 6.2 常见修复方式

| 方法 | 做法 | 说明 |
|---|---|---|
| Layer Hop / Antenna Stapling | 把部分长线切换到其他 Metal Layer | 改变 Gate 看到的有效暴露面积 |
| Wire Shortening / Reroute | 缩短违规线段或重新布线 | 减少违规金属面积 |
| Antenna Diode | 在靠近 Gate 的位置插入二极管 | 提供电荷放电路径 |
| Preplaced Diode | 使用预先放置的 Diode Cell | 利用已有物理资源 |

#### 6.3 Innovus Antenna Repair 示例

```tcl
# 教学示例：必须替换为项目合法的 Antenna Diode Cell
setNanoRouteMode -drouteFixAntenna true
setNanoRouteMode -routeAntennaCellName "ANTENNA"
setNanoRouteMode -routeInsertAntennaDiode true
# 在项目指定的 Antenna Repair / Routing 阶段执行
# globalDetailRoute
# 如果插入了 Antenna Diode，
# 按项目 Power / Ground Pin 映射执行 globalNetConnect
```

Cadence 用户指南说明，Router 可以在 Search & Repair 阶段并行修复部分 Antenna 违规；在 DRC 清理后，Postroute Optimization 还可通过换层、插入 Diode 或删除并重布违规 Net 来修复剩余问题。插入 Diode 后要确保其 Power / Ground Pin 正确连接。

#### 6.4 检查 Antenna

```tcl
# 检查 Process Antenna Violations
verifyProcessAntenna
```

**非常重要** 不要随意把示例单元名 ANTENNA 用到真实设计。必须使用 PDK 提供、Site 合法、Pin / PG 连接规则正确的 Diode Cell，并按 Foundry Antenna Deck 验收。

### 七、Via / Wire Optimization：优化连接可靠性与串扰

:::fig stage3-l35-6.png | 图 6：Multi-Cut Via 增加连接冗余；Wire Spreading 拉开并行线，减少耦合。
:::

#### 7.1 Multi-Cut Via 与 Post-Route Via Swap

Multi-Cut Via 可以增加连接冗余和制造可靠性；Post-Route Via Optimization 可以在完全布线的设计中，将 Single-Cut Via 替换为 Multi-Cut Via 或 Fat Via。

```tcl
# Post-Route Via Swap 示例
# 设计必须已经完整 Global + Detailed Routed 且 DRC-clean
setNanoRouteMode -droutePostRouteSwapVia multiCut
routeDesign -viaOpt
```

Cadence 用户指南要求：设计必须完成 Global / Detailed Route、没有 DRC 违规，并且 LEF 中有合法的 Double-Cut / Fat Via 定义。若删除或修改了 Wire，必须先重新布线再做 Via Swap。

#### 7.2 Wire Spreading

```tcl
# 单独执行 Post-Route Wire Spreading 的示例
# 先保存数据库并确认项目允许该优化
setNanoRouteMode -routeWithTimingDriven false
setNanoRouteMode -droutePostRouteSpreadWire true
routeDesign -wireOpt
setNanoRouteMode -droutePostRouteSpreadWire false
```

Wire Spreading 可以拉开相邻 Net 的间距，降低 SI / Crosstalk 影响，但可能增加 Wire Length、占用 Routing Resource 或影响其他路径。执行后必须重新提取 RC 和复查 Timing。

#### 7.3 Wire / Via 优化的代价

| 操作 | 潜在收益 | 可能代价 |
|---|---|---|
| Multi-Cut Via | 连接冗余、可靠性提升 | 占用面积、可能增加局部拥塞 |
| Via Count Reduction | 减少 Via 数量和部分寄生 | 可能降低连接冗余，需满足项目目标 |
| Wire Spreading | 降低耦合电容和串扰 | 线长增加、资源占用增加 |
| Wire Widening | 降低电阻、改善 EM | 占用更多 Track，可能增加邻线间距压力 |

**优化原则** 不要把 Via 数量最少或 Wire 最短当作唯一目标。必须同时考虑 Timing、SI、DRC、EM、制造良率和项目约束。

### 八、Post-Route Setup / Hold：使用真实 RC 修复剩余时序

:::fig stage3-l35-7.png | 图 7：Post-Route 时序分析使用真实 Routed Data Path 和寄生模型。
:::

布线后，真实线长、Via、负载、耦合和 Slew 都进入 Timing 计算。Pre-Route 满足 Setup / Hold，不代表 Post-Route 仍然满足。

#### 8.1 建立 Post-Route Timing 基线

```tcl
# 非 SI 基线：用于与 Pre-Route 结果对照
setDelayCalMode -SIAware false
timeDesign -postRoute \
    -outDir reports/postroute_setup_base
timeDesign -postRoute -hold \
    -outDir reports/postroute_hold_base
```

Cadence 指南建议先用非 SI Timing 对比 Pre-Route / Post-Route。如果时序变化明显，检查 RC Extraction 与 Signoff 提取器是否相关，以及同一条路径的布线拓扑和负载变化。

#### 8.2 启用 SI-Aware Timing

```tcl
# SI-Aware Timing 示例
setAnalysisMode -analysisType onChipVariation -cppr both
setDelayCalMode -SIAware true
timeDesign -postRoute \
    -outDir reports/postroute_si_setup
timeDesign -postRoute -hold \
    -outDir reports/postroute_si_hold
```

SI Analysis 需要对应 Corner 的 ECSM / CCS Noise Model 或 cdB Library；并应在 OCV Mode 下考虑 Clock Pushout / Pullin 和 CPPR。

#### 8.3 Setup / Hold 优化

```tcl
# Post-Route Setup Optimization
optDesign -postRoute
# Post-Route Hold Optimization
optDesign -postRoute -hold
# 也可以合并执行 Setup + Hold
# 用于减少运行时间
# optDesign -postRoute -setup -hold
```

Cadence 指南说明，`optDesign -postRoute` 会在优化开始时修复 Transition Violations；随后按项目 Flow 进行 Setup / Hold 优化。

#### 8.4 DRV / SI Slew 修复

```tcl
# 如果项目需要修复 SI Slew，先启用 SI-Aware Delay
setDelayCalMode -SIAware true
setOptMode -fixSISlew true
# Post-Route Optimization
optDesign -postRoute
```

默认 `optDesign` 不修复 Fanout Violations；如果项目需要 Fanout 修复，必须按 Flow 在相关优化阶段之前设置 `setOptMode -fixFanoutLoad true`。

**复验规则** 每次 Post-Route Setup / Hold / DRV / SI 修复后，都要重新提取或更新寄生、重新运行 Setup / Hold Timing，并检查其他 MMMC Views。

### 九、Post-Route 优化为什么必须少改拓扑？

在 Post-Route 阶段，Timing Violations 的来源主要包括：

- Pre-Route 估算的布线拓扑不准确，实际布线发生 Congestion Detour。
- 真实寄生参数中的 Coupling / SI 引入增量延迟。
- 真实 Slew、Load 和 Via / Wire 结构与早期估算不同。

Cadence 指南提醒：在这个阶段尽量不要引入不必要的拓扑改变。修复一个问题可能导致其他问题，反复改动会出现连锁效应，使最终时序和 DRC 难以收敛。

| 推荐做法 | 不推荐做法 |
|---|---|
| 定位具体路径和具体 Net | 不看报告就全局改变大量 Buffer |
| 先修最差路径和明确 DRV | 一次同时改变多类优化参数 |
| 使用 ECO / Incremental 优化 | 无原因反复重跑完整 Routing |
| 每次修改后更新 RC 和 Timing | 只看 optDesign 返回成功 |
| 保留前后 Checkpoint | 覆盖唯一的 DRC-clean 数据库 |

**工程经验** Post-Route 阶段的目标不是重新设计整棵互连网络，而是在最少的拓扑改变下修复真实布线带来的剩余问题。

### 十、Post-Route 实际操作闭环：每轮都要重新提取和复验

:::fig stage3-l35-8.png | 图 8：保存基线、提取 RC、分析 SI / Timing、定向修复、重新提取、签核复验。
:::

- 恢复第三十四课 Detailed Route 完成并保存的数据库副本。
- 确认 Global / Detailed Route 已完成，记录 Top、Run ID、SDC、MMMC、RC Corner 和软件版本。
- 保存 Post-Route 优化前 Checkpoint。
- 配置 Post-Route RC Extraction Engine / EffortLevel / Coupled Cap。
- 运行 extractRC，生成真实 Routed Parasitics。
- 运行 Post-Route Setup / Hold Timing 基线。
- 在需要时启用 OCV / CPPR / SI-Aware Timing，分析 Crosstalk。
- 定位 Setup、Hold、DRV、SI、Antenna、Via / Wire 问题。
- 每次只选择一个主要优化目标，执行对应 Post-Route 优化。
- 完成 ECO Route / Via / Wire 修复后重新提取 RC。
- 重新运行 Setup / Hold / DRV / SI 和相关 DRC / Connectivity 检查。
- 比较优化前后 WNS / TNS、Hold、Delta Delay、Area、Power、Wire / Via。
- 保存最终 Post-Route 数据库、脚本、Log、报告和 Waiver。

**流程纪律** 每次 ECO 后都要重新提取或更新寄生，再做 Timing。不能拿 ECO 前的 RC 结果当成 ECO 后的最终时序结果。

### 十一、真实 Innovus 20.10 GUI：Post-Route 菜单定位与操作

:::fig stage3-l35-9.png | 图 9：使用你之前提供的真实 Innovus 20.10 主界面截图标注 Route / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 11.1 GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复第三十四课完成 Detailed Route 的数据库副本。
- 确认设计已载入，底部不再显示 Not in Memory。
- 点击 Route 菜单，进入项目指定的 NanoRoute / Route 操作入口。
- 确认当前数据库是完整 Detailed Route 状态，不要重复执行完整 Routing。
- 在 Tcl Console 中执行 setExtractRCMode 与 extractRC。
- 点击 Timing 菜单，打开 Timing Report / Global Timing Debug 相关入口。
- 生成 Post-Route Setup / Hold 报告，定位最差 Startpoint / Endpoint。
- 如果怀疑 SI，启用 SI-Aware Timing 并查看 Crosstalk / Noise 相关报告。
- 根据问题类型执行 optDesign -postRoute、-hold、Via / Wire Optimization 或 Antenna Repair。
- 优化后重新提取 RC、重新 Timing，并保存新的 Checkpoint。

真实截图没有载入设计，也没有展开 Post-Route Timing / RC Extraction / SI 窗口，因此本图只标注真实主界面菜单，不伪造运行中的真实报告或芯片版图。

### 十二、完整 Tcl：Post-Route Optimization 教学模板

本模板演示 Post-Route 基线、RC Extraction、SI / Timing 分析、Setup / Hold 优化和复验。Via / Wire / Antenna 优化命令单独列出，不默认全部执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Post-Route Optimization Teaching Template
# Verify every option with local man and project flow.
# =========================================================
set run_id "postroute_opt_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save routed baseline
saveDesign "$chk_dir/postroute_before_opt.enc"
# 2. Post-Route RC Extraction
# Choose effort according to project tools / licenses / signoff flow.
setExtractRCMode \
    -engine postRoute \
    -effortLevel medium \
    -coupled true
extractRC
# 3. Base timing comparison (non-SI)
setDelayCalMode -SIAware false
timeDesign -postRoute \
    -outDir "$rpt_dir/setup_base"
timeDesign -postRoute -hold \
    -outDir "$rpt_dir/hold_base"
# 4. SI-aware timing (when noise libraries / MMMC are ready)
setAnalysisMode -analysisType onChipVariation -cppr both
setDelayCalMode -SIAware true
timeDesign -postRoute \
    -outDir "$rpt_dir/setup_si"
timeDesign -postRoute -hold \
    -outDir "$rpt_dir/hold_si"
# 5. Select ONE required optimization action.
# Setup / DRV optimization:
# optDesign -postRoute
# Hold optimization:
# optDesign -postRoute -hold
# Combined Setup + Hold:
# optDesign -postRoute -setup -hold
# Optional SI slew repair:
# setOptMode -fixSISlew true
# optDesign -postRoute
# Optional Fanout repair if required by project:
# setOptMode -fixFanoutLoad true
# 6. Re-extract after physical ECO / route changes
extractRC
# 7. Re-run timing
timeDesign -postRoute \
    -outDir "$rpt_dir/setup_after"
timeDesign -postRoute -hold \
    -outDir "$rpt_dir/hold_after"
# 8. Verification (project-approved signoff checks)
verify_drc -limit 1000000
verifyConnectivity
verifyProcessAntenna
# 9. Save reviewed result
saveDesign "$chk_dir/postroute_after_opt.enc"
puts "POSTROUTE OPTIMIZATION REVIEW FINISHED: $run_id"
```

#### 12.1 可选：Antenna Repair

```tcl
# 仅在项目 Flow 指定的 Antenna Repair 阶段执行
# ANTENNA 必须替换为 PDK 合法 Diode Cell 名称
setNanoRouteMode -drouteFixAntenna true
setNanoRouteMode -routeAntennaCellName "ANTENNA"
setNanoRouteMode -routeInsertAntennaDiode true
# 在项目指定的 Routing / Repair Flow 中执行
# globalDetailRoute
# 连接新增 Antenna Diode 的 PG Pin
# globalNetConnect 的参数按项目 Power / Ground Pin Mapping 设置
verifyProcessAntenna
```

#### 12.2 可选：Post-Route Via Optimization

```tcl
# 仅当设计完全 Global + Detailed Routed 且 DRC-clean
# 并且 Tech LEF / LEF 中有合法 Multi-Cut / Fat Via 时执行
setNanoRouteMode -droutePostRouteSwapVia multiCut
routeDesign -viaOpt
# Via Optimization 后重新提取 RC 和 Timing
extractRC
timeDesign -postRoute
timeDesign -postRoute -hold
```

#### 12.3 可选：Post-Route Wire Spreading

```tcl
# 先保存 Checkpoint，并确认项目允许该优化
# Wire Spreading 可能增加线长 / 占用资源
setNanoRouteMode -routeWithTimingDriven false
setNanoRouteMode -droutePostRouteSpreadWire true
routeDesign -wireOpt
setNanoRouteMode -droutePostRouteSpreadWire false
# 修改后重新提取 RC 和 Timing
extractRC
timeDesign -postRoute
timeDesign -postRoute -hold
```

**命令边界** 本课使用 Innovus 19.11 Legacy Tcl 用户指南中的命令名称和流程示例。你的 20.10 补丁、License、MMMC、PDK、Quantus Techfile 和项目 Flow 可能不同。不要把可选命令全部取消注释一次执行。

:::lab 上机练一遍
1. 恢复 Detailed Route 数据库，记录 Top、Run ID、Innovus 20.10 版本。
2. 保存 postroute_before_opt.enc。
3. 检查 DRC / Connectivity / Antenna 基线。
4. 配置 Post-Route RC Extraction Engine 和 EffortLevel。
5. 运行 extractRC，记录使用的 RC Corner / Techfile / Coupled Cap 设置。
6. 运行 timeDesign -postRoute，记录 Setup WNS / TNS。
7. 运行 timeDesign -postRoute -hold，记录 Hold WNS / TNS。
8. 用非 SI Timing 结果对比 Pre-Route / Post-Route 的变化。
9. 启用 SI-Aware Timing，检查 SI 对关键路径的影响。
10. 定位一条有较大 Crosstalk Delta Delay 的路径或 Net。
11. 检查 Aggressor / Victim、长并行线、Slew 和 Coupling Cap。
12. 评估是否需要 Timing-Driven / SI-Driven Routing 或 Shield / Wire Spreading。
13. 检查 Process Antenna Violations，评估 Layer Hop / Diode Repair。
14. 确认 DRC-clean 后，评估 Multi-Cut Via / Via Swap。
15. 选择一条 Setup 负裕量路径，执行一次 Post-Route Setup Optimization。
16. 选择一条 Hold 负裕量路径，执行一次 Post-Route Hold Optimization。
17. 每次物理 ECO 后重新提取 RC 并复查 Setup / Hold / SI / DRV。
18. 比较优化前后 WNS / TNS、Delta Delay、Area、Power、Wire / Via 数量。
19. 保存最终数据库、Log、RC 配置、Timing / SI / DRC 报告和结论。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | 为什么 Post-Route 必须重新做 RC Extraction？ | 真实 Routed Wire / Via 和邻线耦合与 Pre-Route 估算不同。 |
| 2 | Post-Route Extraction 与 Pre-Route Extraction 有什么区别？ | Post-Route 基于真实 Routed Geometry，并报告 Coupling；Pre-Route 主要是快速估算。 |
| 3 | low / medium / high / signoff 分别对应什么 Engine？ | Native Detailed / TQuantus / IQuantus / Standalone Quantus。 |
| 4 | Aggressor 和 Victim 分别是什么？ | Aggressor 是干扰者；Victim 是受到耦合影响的网络。 |
| 5 | 反向切换为什么可能使 Victim 变慢？ | 相邻 Net 的耦合可能增加 Victim 的增量延迟。 |
| 6 | Timing-Driven / SI-Driven Routing 的目的是什么？ | 优先考虑关键路径、间距、层选择和耦合，降低 Timing / SI 风险。 |
| 7 | Antenna Effect 是什么？ | 制造过程中长金属线积累电荷，可能损伤 Gate Oxide。 |
| 8 | Antenna Repair 的常见方法是什么？ | Layer Hop、缩短金属线、插入 Antenna Diode。 |
| 9 | Post-Route Via Swap 的前提是什么？ | 完整 Global / Detailed Routed、DRC-clean，且有合法 Multi-Cut / Fat Via。 |
| 10 | Wire Spreading 可能有什么副作用？ | 增加 Wire Length、占用 Routing Resource，必须重新提取 RC。 |
| 11 | optDesign -postRoute 和 -hold 分别做什么？ | Post-Route Setup / DRV 优化；Post-Route Hold 优化。 |
| 12 | 为什么每次 ECO 后都要重新提取 RC？ | Wire / Via / Buffer / Cell 修改会改变真实寄生，旧 RC 不再代表新数据库。 |
| 13 | 为什么 Post-Route 不应该频繁做大规模拓扑改变？ | 可能出现连锁时序和 DRC 变化，导致难以收敛。 |
| 14 | 最终 Post-Route 至少需要复验什么？ | RC、Setup / Hold、SI、DRV、DRC、Connectivity、Antenna、MMMC 和 PPA。 |

:::pitfall 布完线不重新提取 RC 就直接报时序
**现象**：detail route 完成，直接 `timeDesign` 看时序，觉得还行，收工。

**事实**：这时用的还是**布线前的估算寄生**。真实金属的电阻电容与估算可能差 30% 以上，尤其长线和高层金属。

**后果**：报告上的时序是假的。真实寄生提取后可能大面积违例，而你已经基于错误数据做了优化决策。

**正确顺序**：
```tcl
# 布完线必须先提取，再报时序
extractRC
# 或者用更精确的模式
rcOut -spef xxx.spef
```
**记住**：**没有 extractRC 的时序报告不可信。**
:::

:::pitfall 把串扰的 delta delay 和 glitch 混为一谈
**现象**：听说串扰会影响时序，就把所有串扰违例都当时序问题去修。

**事实**：串扰有两种后果，危害方式完全不同：

| 类型 | 是什么 | 后果 | 严重性 |
|---|---|---|---|
| **Delta Delay** | 受害线延迟被改变（变快或变慢） | 时序变差 | 影响性能 |
| **Glitch** | 稳态信号上被灌出一个毛刺 | **功能错误** | 可能导致芯片失效 |

**后果**：只修 delta delay，漏掉 glitch——而 glitch 可能让一个本该保持为 0 的信号瞬间变成 1，直接功能失效。

**做法**：两种都要查。glitch 分析通常需要专门的 noise 分析（不是普通 STA 能覆盖的）。
:::

:::pitfall 以为天线效应只是「DRC 的一种」
**现象**：看到 antenna violation，当成普通 DRC，随手插个二极管了事。

**事实**：天线效应的物理机制很严重：**长金属线在等离子刻蚀过程中会收集电荷，电荷积累到一定程度会击穿 MOS 管的栅氧**。栅氧一旦击穿，晶体管就永久损坏。

**后果**：这不是「良率略降」，是**芯片直接报废**。而且损坏发生在制造阶段，测试才能发现。

**做法**：
- 布线时开 `-drouteFixAntenna true` 让工具自动跳层；
- 允许自动插二极管（`-routeInsertAntennaDiode`）；
- 剩下的手工处理，不能简单 waiver。
:::

:::pitfall 为了修串扰把所有线都拉开间距
**现象**：串扰报告有一堆违例，干脆全局加大 spacing。

**事实**：加大间距会**占用大量布线资源**，导致别处绕不通或 DRC 爆发。

**后果**：串扰修好了，route 崩了。

**正确做法**：
- 只对**真正敏感**的线（时钟、关键路径、高速信号）加间距或屏蔽；
- 一般信号可以通过**错开走线层**、缩短平行长度来降低耦合；
- 用 SI-driven routing 让工具在布线时自己规避。
:::

:::quiz
为什么布完线必须重新做 RC Extraction？| 因为布线前用的都是估算的寄生模型。真实金属的电阻电容取决于实际几何（线宽、长度、所在层、与邻线距离），与估算可能差 30% 以上。不重新提取，时序报告就是假的，基于它做的优化决策全错。
串扰的物理来源是什么？| 两根平行走线之间形成耦合电容。一根线翻转时，通过这个电容把干扰灌到另一根线上。平行长度越长、间距越近，耦合越强。
Delta Delay 和 Glitch 的区别是什么？哪个更危险？| Delta Delay 是受害线的延迟被改变（变快或变慢），影响时序性能；Glitch 是稳态信号上被灌出毛刺，可能导致功能错误。Glitch 更危险，因为它让本该保持的信号瞬间翻转，可能直接导致芯片失效，而且普通 STA 查不出来。
天线效应的物理机制是什么？为什么后果严重？| 长金属线在等离子刻蚀中收集电荷，电荷积累到一定程度会击穿 MOS 管的栅氧。栅氧击穿意味着晶体管永久损坏，芯片直接报废。这不是良率问题，是必失效。
修串扰时为什么不能全局加大 spacing？| 因为会占用大量布线资源，导致别处绕不通或 DRC 爆发，串扰修好了 route 崩了。应该只对真正敏感的线（时钟、关键路径）加间距或屏蔽，一般信号靠错层和缩短平行长度解决。
Post-Route 阶段做优化，和 place / cts 阶段的优化有什么本质不同？| 本质不同在于寄生参数的真实性：前面阶段用的是估算模型，Post-Route 用的是真实几何提取的 RC。所以这个阶段的时序结论更接近真实，优化也更有意义——但代价是每次优化后都要重新提取才能看到效果。
:::

:::check
- 能解释为什么布完线必须重新 extractRC
- 能说清耦合电容与串扰的物理关系
- 能区分 delta delay（性能）与 glitch（功能）两种后果
- 知道 glitch 需要专门 noise 分析，普通 STA 查不出
- 能说出天线击穿栅氧的机制，知道这不是可 waive 的 DRC
- 知道修串扰要针对性处理，不能全局加间距
- 能按「提取 → 报时序 → 修串扰/天线」的顺序做 Post-Route 优化
:::

### 十四、本课总结与下一课

- 理解 Post-Route 阶段与真实 Routed Parasitics 的关系。
- 掌握 setExtractRCMode / extractRC 的基本用法和 Engine / EffortLevel 选择。
- 理解 R、Ground Cap、Coupling Cap 和 RC Delay。
- 理解 Crosstalk 中 Aggressor / Victim / Delta Delay / Glitch。
- 掌握 Timing-Driven / SI-Driven Routing 的目标和拥塞权衡。
- 理解 Process Antenna Effect 与 Layer Hop / Diode Repair。
- 掌握 Multi-Cut Via、Post-Route Via Swap 和 Wire Spreading 的使用条件。
- 掌握 optDesign -postRoute / -hold 的 Setup / Hold 优化。
- 能够进行 Post-Route RC / SI / Timing / DRC 的闭环复验。
- 建立可回滚、可追溯的 Post-Route Optimization 流程。

下一课：Route 第 4 / 4 课时 第三十六讲：Routing 收尾与 Chip Finishing——Metal Fill、Density、Filler / Decap、DRC / LVS / Antenna / EM / IR Drop 检查，以及最终 Route Handoff。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：PostRoute Extraction、Checking Timing、PostRoute Optimization、SI Preparation、PostRoute Optimization Command Sequences，pp. 111–114。

2. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：Routing Command Sequence、Timing-Driven Routing、Postroute Via Optimization、Wire Spreading、Crosstalk Prevention，pp. 110–111、615–617、626–627。

3. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：Repairing Process Antenna Violations、Antenna Options，pp. 632–634。

4. Cadence Innovus User Guide, Product Version 19.11，Optimizing Timing：PostRoute Setup / Hold、SI Slew、PostRoute Optimization，pp. 560–561、568–570。

5. Cadence Innovus User Guide, Product Version 19.11，Verification Capabilities：Verifying DRC、Connectivity、Process Antennas，pp. 1193–1206。

版本说明：用户实际软件为 Innovus 20.10。本课命令和流程主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南；不同 20.10 补丁、UI 模式、Quantus / QRC License、Techfile、MMMC、PDK 和项目脚本可能存在差异。执行前请用本机 man setExtractRCMode、man extractRC、man timeDesign、man optDesign、man setDelayCalMode、man setAnalysisMode、man setNanoRouteMode、man routeDesign、man verifyProcessAntenna 核对。

所有 RC 数值、Net 名称、Antenna Diode 名称、Via 规则、SI 数据和 QoR 结果均为教学示例，不代表用户真实 40nm 项目。最终签核必须遵循项目与 Foundry 的 RC / SI / DRC / LVS / Antenna / EM 规范。
:::interview 面试题 · Post-Route 优化
?为什么布完线必须重新做 RC Extraction？| 布线前用的都是估算的寄生模型。真实金属的电阻电容取决于实际几何（线宽、长度、所在层、与邻线距离），与估算可能差 30% 以上。不重新提取，时序报告就是假的。| 追问：提取用什么命令？答：extractRC，或用 rcOut 输出 SPEF 给外部 STA 工具。
串扰的物理来源是什么？| 两根平行走线之间形成耦合电容。一根线翻转时，通过这个电容把干扰灌到另一根线上。平行长度越长、间距越近，耦合越强。| 追问：垂直交叉的线会串扰吗？答：几乎不会，耦合主要发生在平行的同层或相邻层线之间。
Delta Delay 和 Glitch 的区别？哪个更危险？| Delta Delay 是受害线延迟被改变，影响时序性能；Glitch 是稳态信号上被灌出毛刺，可能导致功能错误。Glitch 更危险，因为它让本该保持的信号瞬间翻转，可能直接失效，而且普通 STA 查不出来。| 追问：glitch 用什么分析？答：专门的 noise/signal integrity 分析。
天线效应的物理机制是什么？为什么后果严重？| 长金属线在等离子刻蚀中收集电荷，积累到一定程度会击穿 MOS 管的栅氧。栅氧击穿意味着晶体管永久损坏，芯片直接报废。| 追问：三种防线？答：比例计算（面积比不超限）、跳层释放、插二极管给电荷泄放通路。
修串扰时为什么不能全局加大 spacing？| 会占用大量布线资源，导致别处绕不通或 DRC 爆发，串扰修好了 route 崩了。应该只对真正敏感的线加间距或屏蔽，一般信号靠错层和缩短平行长度解决。| 追问：哪些线算敏感？答：时钟线、关键路径、高速接口。
:::
