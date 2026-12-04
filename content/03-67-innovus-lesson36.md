---
id: 03-67-innovus-lesson36
no: 70
stage: 3
title: 第 38 课时｜Routing 收尾与 Chip Finishing
en: Lesson 36: Routing Closeout and Chip Finishing
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Detailed Route 完成，只能说明信号线已经基本铺设出来。芯片还需要满足制造密度、物理结构、连通性、工艺天线、时序和电源可靠性等要求。
---

## 第 38 课时｜Routing 收尾与 Chip Finishing {#l38}

:::goal 能说清 Chip Finishing 为什么不能算「收尾」（它会改版图、改寄生、改时序）；能区分 Filler / EndCap / WellTap / Decap 四种物理单元各防什么问题；能解释 Metal Fill 为什么必须做（CMP 平坦度）以及它为什么会影响时序；能说出 Metal Fill 和 Via Fill 的推荐顺序及原因；能判断 Fill 之后是否需要重跑 STA 和 DRC。
:::
:::scene 线布通了、DRC 也过了，看着可以交付。但 Foundry 会拒绝——**因为芯片的金属密度不均匀**。密度低的区域在化学机械抛光（CMP）时会被过度磨薄，导致上面的层塌陷。Chip Finishing 就是补这些「空」：填空隙的单元、填金属、填 Via。而这些填补动作会**改变寄生参数、进而改变时序**，所以它不是收尾，是又一轮物理改动。
:::

### 一、Chip Finishing 是什么？为什么 Route 完成还不能交付？

:::fig stage3-l36-1.png | 图 1：从 Routed Design 到 Physical Cells、Metal Fill、Final Verification 和 Handoff。
:::

Detailed Route 完成，只能说明信号线已经基本铺设出来。芯片还需要满足制造密度、物理结构、连通性、工艺天线、时序和电源可靠性等要求。

Chip Finishing 是在已完成布线的设计基础上，检查并补齐必要的物理结构、加入金属 / Via Fill、重新评估时序和寄生，再完成验证与交付。

| 工作 | 主要目标 | 典型结果 |
|---|---|---|
| Physical-only Cells | 填补标准单元行间隙，满足井区 / 边界规则，按需增加 Decap | Filler / EndCap / WellTap / Decap |
| Metal / Via Fill | 满足制造过程的金属层 / Cut 层密度要求 | Dummy Metal / Via Fill |
| Post-Fill Analysis | 重新提取寄生，检查 Fill 对 Timing 的影响 | Post-Fill RC / Timing |
| Final Verification | 检查 DRC、Connectivity、Antenna、Density、LVS、EM / IR | 签核报告 / Waiver |
| Handoff | 导出最终版图、网表、约束和报告 | GDS / OASIS / DEF / Verilog / SPEF |

**最重要的原则** Chip Finishing 会改变物理版图，也可能改变电气寄生。任何 Fill、Trim、ECO 或重新布线之后，都要针对新的数据库重新检查。

:::term Filler Cell | 填充单元
放在标准单元之间的空隙里，没有逻辑功能。作用是保证阱和电源轨连续、维持密度、方便制造。
:::

:::term EndCap Cell | 边缘单元
打在 Core 和 macro 的**四周边缘**上，防止边缘效应（过刻蚀、应力不均）影响最外侧的单元。
:::

:::term WellTap Cell | 阱接触单元
给阱（well）提供**衬底接触**，防止闩锁效应（latch-up）。闩锁会让 VDD 和 VSS 之间形成低阻通路，轻则功能异常重则烧毁。
:::

:::term Decap Cell | 去耦电容单元
本质上是一个「电容」，放在电源和地之间。局部电路突然需要大电流时，它就近提供电荷，减小瞬时电压跌落（动态 IR Drop）。
:::

### 二、Physical-only Cells：Filler、EndCap、WellTap、Decap 有什么区别？

:::fig stage3-l36-2.png | 图 2：标准单元行中 EndCap、WellTap、Filler、Decap 的位置和功能示意。
:::

| 单元 | 作用 | 典型放置阶段 / 注意 |
|---|---|---|
| EndCap | 放在 Site Row 两端，满足边界 / 井区 / 工艺规则；部分工艺也用于电源结构 | 通常在硬宏放置后、标准单元 Placement 前插入 |
| WellTap | 把 Well / Substrate 按工艺要求接到电源 / 地，限制井区电阻并降低闩锁风险 | Floorplan 固定、Hard Block 放好后，Standard Cell Placement 前插入 |
| Filler | 填补 Standard Cell 行中的空隙，维持井区 / Implant 连续性并满足相关 DRC | 通常 Placement 后、正式 Routing 前插入；ECO 后按 Flow 补回 |
| Decap | 提供局部去耦电容，帮助缓冲瞬态电流需求 | 按 IR / Power 分析和库的电容值放置；面积 / Leakage 会增加 |

#### 2.1 Filler Cell 示例

```tcl
# 教学示例：cell_list 必须替换为 PDK 中真实的 Filler Cell
addFiller -cell {FILL1 FILL2 FILL4 FILL8} -prefix FILLER
# 检查是否还有 Filler Gap
checkFiller -file reports/filler_gap.rpt
```

Filler Cell 通常没有逻辑功能，但它有正确的 Implant / Well 图形，能填补 Standard Cell 之间的空隙。

#### 2.2 EndCap / WellTap 示例

```tcl
# EndCap 的 Cell 类型需先按工艺配置 setEndCapMode
# 示例只展示插入入口
addEndCap
# WellTap：cellInterval 为同一 row 内 Tap 中心间距上限
addWellTap -cell WELLTAP -cellInterval 30 -prefix WELLTAP
# 检查 EndCap
verifyEndCap
# WellTap 检查命令 / 参数请按本机 20.10 man 核对
# verifyWellTap ...
```

EndCap / WellTap 是早期 Floorplan / Placement 阶段的重要结构。如果最终发现缺失，不要简单在 Routed 数据库中随意补插；要按项目 Flow 评估放置、PG 连接和重新布线。

#### 2.3 Decap 示例

```tcl
# 定义 Decap Cell 候选及其电容值（示例值需替换）
addDeCapCellCandidates DECAP10 10
addDeCapCellCandidates DECAP8 5
# 插入目标总电容（单位 fF，示例值）
addDeCap 1000 -cells {DECAP10 DECAP8}
# 查看指定区域 Decap
# reportDeCap -area {x1 y1 x2 y2}
```

**Decap 的代价** Decap 有助于局部电源去耦，但会占用面积并可能增加 Leakage。不能只根据“想改善 IR Drop”就盲目增加 Decap，必须结合 Power / IR 分析。

### 三、先分清三种 Fill：Filler Cell、Metal Fill、Via Fill

它们名字都带 Fill，但完全不是同一种东西。

| 类型 | 填充对象 | 主要目的 | 是否是普通信号连接 |
|---|---|---|---|
| Filler Cell | 标准单元行中的空隙 | 补齐 Implant / Well / Row 结构 | 不是普通逻辑连接 |
| Metal Fill | 金属层上的空白区域 | 满足 Metal Density / CMP 制造要求 | 通常是 Dummy / Floating 或按规则连接 PG |
| Via Fill | Cut / Via 层的空白区域 | 满足 Cut Density 要求 | 不能连接 Signal Net；可按规则 Floating 或连接 PG |

把它们想象成：Filler 是补墙缝的小砖块；Metal Fill 是给金属层补均匀的金属小片；Via Fill 是补连接孔密度的小孔。

**不要混用** addFiller 不会生成 Metal Fill；addMetalFill 也不会补 Standard Cell 行的 Filler Gap。

### 四、Metal Density：为什么芯片金属不能只集中在有信号的地方？

:::fig stage3-l36-3.png | 图 3：制造检查窗口中，空白区域需要加入 Dummy Metal Fill，使密度落入 Min / Max 范围。
:::

Metal Density（金属密度）是指指定检查窗口内金属面积占窗口面积的比例。制造工艺要求每层金属的密度在规定的最小值和最大值之间，以满足 CMP 平坦化等制造要求。

简化计算：

Metal Density = Window 内符合规则的 Metal Area / Window Area × 100%

#### 4.1 一个简单例子

| 项目 | 数值（教学示例） |
|---|---|
| Density Window 面积 | 100 × 100 = 10,000 µm² |
| 窗口内原有金属面积 | 2,500 µm² |
| 原始 Metal Density | 25% |
| PDK 要求的 Min / Max | 20% / 70%（仅为示例） |
| 判断 | 25% 落在范围内，不代表其他窗口也合规 |

#### 4.2 为什么要看 Window / Step？

- Window Size 决定每次计算密度的区域大小。
- Window Step 决定相邻窗口移动的步长。
- 窗口过大可能掩盖局部稀疏或过密区域。
- 窗口过小则检查结果更局部，可能增加计算量。
- 最终 Window / Step / Min / Max 必须由 Tech LEF、Foundry Rule Deck 和项目规则确定。

**注意** 不能把某个教学示例的 20% / 70% 当成你的 40nm PDK 规则。必须查项目 Tech LEF / Foundry Fill Deck。

### 五、Via Fill 与 Metal Fill：推荐先后顺序

:::fig stage3-l36-4.png | 图 4：先设置 Via / Metal 参数，再加 Via Fill，最后加 Metal Fill。
:::

Cadence Innovus User Guide 19.11 给出的推荐顺序是：

- setViaFill：设置 Cut / Via Fill 参数。
- setMetalFill：设置 Metal Fill 参数。
- addViaFill：先加入 Via Fill。
- addMetalFill：再加入 Metal Fill。

推荐先加 Via Fill，是因为 Via Fill 应先利用空白区域满足 Cut Density；随后再加入其他 Metal Fill 形状。

#### 5.1 设置 Via Fill / Metal Fill

```tcl
# 仅作命令结构示例：Layer / Window / Density 必须按 PDK 替换
setViaFill \
    -layer {Via23} \
    -windowSize 50 50 \
    -windowStep 25 25 \
    -minDensity <PDK_MIN_CUT_DENSITY> \
    -maxDensity <PDK_MAX_CUT_DENSITY>
setMetalFill \
    -layer {Metal2 Metal3} \
    -activeSpacing <PDK_ACTIVE_SPACING> \
    -gapSpacing <PDK_GAP_SPACING> \
    -maxWidth <PDK_MAX_WIDTH> \
    -maxLength <PDK_MAX_LENGTH> \
    -windowSize <WINDOW_X> <WINDOW_Y> \
    -windowStep <STEP_X> <STEP_Y> \
    -minDensity <PDK_MIN_DENSITY> \
    -maxDensity <PDK_MAX_DENSITY>
```

#### 5.2 加 Via Fill

```tcl
# 教学示例：Floating Via Fill
addViaFill \
    -layer {Via23} \
    -mode floatingOnly \
    -area {0 0 100 100}
```

Via Fill 可以按规则采用 Floating 或连接到 PG 的方式；Cadence 指南明确说明 Via Fill 不能连接 Signal Net。

#### 5.3 加 Metal Fill

```tcl
# 教学示例：区域 / Layer / PG Net 必须按项目实际值修改
addMetalFill \
    -layer {Metal2 Metal3} \
    -area {0 0 100 100} \
    -stagger on \
    -timingAware sta \
    -onCells \
    -net {VDD VSS} \
    -mesh
```

Metal Fill 可以按规则是 Floating Dummy Fill，也可以在项目允许时连接到 PG。不要把 -net {VDD VSS} 当作所有 Fill 都应连接 PG 的默认设置。

#### 5.4 Density 检查

```tcl
# 检查 Metal Density
verifyMetalDensity -report reports/metal_density.rpt
# 检查 Cut / Via Density
verifyCutDensity \
    -layer {Via23} \
    -report reports/cut_density.rpt
```

**非常重要** verifyMetalDensity 使用 default iteration name 的 Fill 参数；自定义 iteration 的设置不一定会被该命令采用。必须确认实际检查使用了项目预期的 Density / Window 设置。

### 六、Metal Fill 为什么会影响 Timing？怎样修复？

:::fig stage3-l36-5.png | 图 5：Dummy Fill 靠近关键 Net 时可能增加耦合，需评估 Timing 与 Density 的平衡。
:::

Metal Fill 虽然不是逻辑信号线，但它会改变周围金属环境，可能增加关键 Net 的 Coupling Capacitance，从而影响 Net Delay / Slew。

#### 6.1 Fill 后先重新检查 Timing

```tcl
# Metal Fill 完成后，检查 Post-Route Timing
timeDesign -postRoute -outDir reports/postfill
```

#### 6.2 关键路径受到影响时

如果 Fill 后关键路径时序退化，可以评估在关键 Net 周围 Trim Metal Fill。Cadence 文档提供 `trimMetalFillNearNet` 作为一种 Timing Closure 方法。

```tcl
# 教学示例：阈值 / 间距 / 密度必须按项目目标设置
setMetalFill \
    -minDensity <PDK_MIN_DENSITY> \
    -maxDensity <PDK_MAX_DENSITY> \
    -preferredDensity <TARGET_DENSITY> \
    -windowStep <STEP_X> <STEP_Y> \
    -windowSize <WINDOW_X> <WINDOW_Y>
trimMetalFillNearNet \
    -createFillBlockage \
    -slackThreshold <CRITICAL_SLACK_THRESHOLD> \
    -spacing <SAME_LAYER_SPACING> \
    -spacingAbove <ABOVE_LAYER_SPACING> \
    -spacingBelow <BELOW_LAYER_SPACING> \
    -minTrimDensity <MIN_TRIM_DENSITY>
# Trim 后重新检查 Timing 与 Density
timeDesign -postRoute -outDir reports/posttrimfill
verifyMetalDensity -report reports/posttrim_density.rpt
```

**风险提示** trimMetalFillNearNet 不是 DRC Signoff 检查器。Trim 后必须重新检查 DRC、Density、Timing；不能为了改善一条路径而把 Density Trim 到 Min Density 以下。

### 七、Innovus 原生几何检查：DRC 与 Connectivity

:::fig stage3-l36-6.png | 图 6：DRC、Connectivity、Density、Antenna、LVS、EM / IR 回答的是不同问题。
:::

Final Verification 不能只看一个 DRC 数字。每项检查回答的问题不同，不能互相替代。

| 检查 | 主要回答的问题 | 常用入口 / 命令 |
|---|---|---|
| Geometry / DRC | Width、Spacing、Area、Enclosure、Overlap 等几何规则是否违规？ | verify_drc |
| Connectivity | 是否存在 Open、Unconnected Pin、Dangling Wire、Loop、Partial Routing？ | verifyConnectivity |
| Metal Density | 各 Metal Layer 的窗口密度是否满足 Min / Max？ | verifyMetalDensity |
| Cut Density | Via / Cut Layer 密度是否满足要求？ | verifyCutDensity |
| Process Antenna | Pin 的 Antenna Ratio / Floating Metal Area 是否违规？ | verifyProcessAntenna |

#### 7.1 运行基本检查

```tcl
# 几何 DRC
verify_drc -report reports/final_drc.rpt
# 连通性
verifyConnectivity -type all -report reports/final_connectivity.rpt
# Process Antenna
verifyProcessAntenna
# Metal Density / Cut Density
verifyMetalDensity -report reports/final_metal_density.rpt
verifyCutDensity -layer {Via23} -report reports/final_cut_density.rpt
```

Innovus 的 verifyConnectivity 可以检测 opens、unconnected pins、dangling wires、loops 和 partial routing。verify_drc 检查数据库所采用规则范围内的几何问题。

**Signoff 边界** Innovus 原生 verify_drc 结果不自动等于 Foundry Signoff DRC PASS。最终必须使用项目指定的 Pegasus / PVS / Calibre 等工具与 Foundry Deck。

### 八、Antenna 最终检查：布线后仍要确认工艺天线规则

Antenna Effect 是制造过程中金属层积累电荷，可能通过 Gate 路径损伤 Gate Oxide。第三十五课已经学习了 Layer Hop 和 Antenna Diode 修复；本课重点是最终检查和记录。

```tcl
# 检查 Process Antenna Violations
verifyProcessAntenna
# 如需报告文件，具体选项按 Innovus 20.10 本机 man 核对
```

- 确认 Foundry Antenna Rule Deck / LEF Antenna Rule 已加载。
- 确认 Antenna Diode 是 PDK 合法单元，并正确连接 Power / Ground。
- 确认 Layer Hop 后的金属和 Via 仍满足 DRC。
- 确认最终 Fill / ECO 没有重新引入 Antenna 或 Floating Metal 问题。
- 记录仍未解决的违规与批准的 Waiver。

**不要混淆** Antenna 检查和普通 Geometry DRC 是不同检查。verifyProcessAntenna 也会检查超过 LEF 最大 Floating Area 的未连接金属段。

### 九、LVS：为什么 verifyConnectivity 通过仍然不代表 LVS 通过？

LVS（Layout Versus Schematic）是把从版图提取出的器件 / 网络与参考电路网表进行比较，确认两者在连接关系和器件结构上符合要求。

| 检查 | 比较对象 | 能证明什么 |
|---|---|---|
| verifyConnectivity | Innovus 数据库中的 Wire / Pin / Net 连接 | 数据库中的物理连接是否存在 Open / Unconnected 等问题 |
| LVS | Layout Extracted Netlist 与 Source Schematic / Reference Netlist | 版图提取电路是否与参考电路等价 |

因此：verifyConnectivity 通过，不代表 LVS 已通过。LVS 通常在项目指定的 Pegasus / PVS / Calibre 等物理验证工具中运行。

#### 9.1 为 LVS 准备物理网表

```tcl
# 逻辑网表
saveNetlist final_chip.v
# 用于包含物理实例 / PG 连接的 LVS 网表示例
saveNetlist final_chip_phys.v -phys
```

不同 Flow 对物理单元、PG Pin、Tie / Well Pin、Macro、Power Domain 的网表要求不同。必须按 LVS Deck / Reference Netlist 约定选择 `saveNetlist` 选项，并由 LVS 工具读取对应的 Layout / Source。

**交付前要问清楚** LVS 团队需要的是纯逻辑 Verilog，还是带 Physical Instance / Power-Ground Connection 的物理网表？不能把一种网表盲目用于所有比较流程。

### 十、EM / IR：检查供电网络是否可靠

:::fig stage3-l36-7.png | 图 7：Power Grid 中的局部热点可能对应电压下降或电流密度过高。
:::

芯片工作时，大量标准单元同时从 VDD / VSS 网络取电。供电金属和 Via 有电阻，电流通过时会产生压降和发热。

| 分析 | 全称 / 含义 | 主要风险 |
|---|---|---|
| IR Drop | 供电路径电阻导致电压下降 | 局部电压不足，影响延迟、功能和可靠性 |
| EM | Electromigration，电迁移 | 长期高电流密度可能导致金属空洞 / 突起，造成开路或短路 |
| Static IR | 稳态电流假设下的压降分析 | 持续供电能力不足 |
| Dynamic IR | 随时间变化的电流 / 活动引起的压降 | 瞬态电流峰值导致电压跌落 |

#### 10.1 Voltus 在流程中的作用

Cadence Voltus 是专门的 Power Integrity 分析 / Signoff 解决方案，覆盖全芯片 EM、IR Drop 和 Power Analysis，并与 Innovus / Tempus 集成。

- 检查 PG 网络连通性、缺失 Via、Short 和弱供电路径。
- 运行 Static / Dynamic IR Drop 分析。
- 检查 Power / Signal EM 规则和电流密度。
- 定位 IR Hotspot，评估 Power Grid、Via、Decap 或 PG ECO。
- 任何 PG / Decap / Cell ECO 后，重新检查 Timing、DRC、Connectivity 和 EM / IR。

**工具边界** EM / IR Signoff 不是仅靠 Innovus 的普通 verify_drc 完成。要使用 Voltus 或项目指定的 Power Integrity 工具、Activity、Package / Power Model、Corner 和 Foundry EM Rule。

### 十一、Post-Fill Timing：金属填充之后必须重新提取寄生

Metal Fill 加入后，关键 Net 周围的金属环境发生变化。若不重新提取 / 更新寄生，Timing 仍可能基于 Fill 前的 RC 数据。

- 保存 Fill 前的 Routed Checkpoint 与 Timing 报告。
- 执行 Via Fill / Metal Fill 或加载 Signoff Fill。
- 确认 Fill 几何已进入当前数据库 / Extraction 输入。
- 按项目 Flow 重新提取 RC，确认 Fill-aware Extraction 设置。
- 运行 timeDesign -postRoute，比较 Fill 前后 Setup / Hold。
- 如果时序退化，分析 Coupling / 关键 Net，再评估 Fill Trim。
- Trim 后重新检查 Density、DRC、Connectivity 和 Timing。

```tcl
# Post-Fill Timing 检查示例
timeDesign -postRoute -outDir reports/postfill_timing
# 若有 Trim / ECO，重新提取并再次检查
# extractRC
# timeDesign -postRoute -outDir reports/posttrim_timing
# timeDesign -postRoute -hold -outDir reports/posttrim_hold
```

**检查原则** Post-Fill Timing 报告必须对应当前 Fill 后的数据库和寄生数据；不能拿 Fill 前的 Timing 报告当作最终结果。

### 十二、真实 Innovus 20.10 GUI：Physical Cell 与 Verify 菜单

:::fig stage3-l36-8.png | 图 8：你提供的真实 Innovus 20.10 主界面截图，标注 Place / Route / Verify 菜单；原始状态显示 Not in Memory。
:::

#### 12.1 Physical Cell 操作入口

- 启动 Innovus 20.10 并恢复项目指定的 Routed 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Place 菜单，找到 Physical Cell 相关入口。
- 根据项目 Flow 选择 Add Filler、Add End Cap、Add Well Tap 或 Check Filler。
- 选择正确的 PDK Cell List、Prefix、Power Domain 和区域。
- 先确认目标 Cell / Region，再执行插入。
- 插入后检查 Row Gap、EndCap / WellTap 位置、PG 连接和 DRC。

#### 12.2 Verify 菜单入口

- 点击 Verify 菜单。
- 选择 Verify Geometry / Verify DRC，运行几何规则检查。
- 选择 Verify Connectivity，检查 Open / Unconnected / Partial Routing。
- 选择 Verify Process Antenna，检查工艺天线规则。
- 选择 Verify Metal Density / Verify Cut Density，检查密度。
- 打开 Violation Browser，查看 Marker 类型、Layer、坐标和 Net。
- 修复后重新运行相应检查并保存报告。

截图只展示真实主界面菜单位置，原始画布没有载入设计，因此不能用它证明任何实际 Fill / DRC / Density 结果。菜单名称和表单布局可能因 20.10 补丁和 UI 模式不同。

### 十三、最终交付：GDSII / OASIS、DEF、Verilog、SPEF

:::fig stage3-l36-9.png | 图 9：交付包包含版图、DEF、网表、寄生、约束和验证报告。
:::

后端工程交付不是只给一个 GDS 文件。不同团队可能需要不同的数据：

| 交付文件 | 内容 / 用途 | 常见命令 |
|---|---|---|
| GDSII / OASIS | 最终版图几何，供后续物理验证 / 制造数据处理 | streamOut |
| DEF | Floorplan、实例、Routing 等物理设计信息 | defOut |
| Verilog Netlist | 逻辑或物理网表，供 LVS / Formal / 集成 | saveNetlist |
| SPEF | 寄生电阻 / 电容，供 Timing / SI 分析 | rcOut -spef |
| SDC / MMMC | 时序约束、分析 View / Corner 设置 | 按项目约定导出 |
| Reports / Manifest | DRC / LVS / Antenna / Density / Timing / EMIR / Waiver / 版本记录 | 报告归档 |

#### 13.1 导出 GDSII 示例

```tcl
# Map File 必须覆盖需要输出的所有 Layer / Datatype
# Macro GDS 文件必须与当前库版本匹配
streamOut final_chip.gds \
    -mapFile project_streamout.map \
    -units <DBU_PER_MICRON> \
    -merge {macro_a.gds macro_b.gds} \
    -reportFile reports/streamout.rpt
```

`-units` 必须与接收方要求的 DBU / Micron 一致；`-mapFile` 要覆盖所有需要输出的 Metal / Via / Fill / Marker / Macro 图层。Macro GDS Merge 的顺序和 Cell Name 冲突也必须检查。

#### 13.2 导出 DEF 与 Netlist

```tcl
# 导出包含 Floorplan / Netlist / Routing 的 DEF 示例
defOut -floorplan -netlist -routing final_chip.def
# 导出逻辑网表
saveNetlist final_chip.v
# 导出物理 / PG 网表：按 LVS 团队要求选择
saveNetlist final_chip_phys.v -phys
```

#### 13.3 导出 SPEF（如接收团队需要）

```tcl
# 每个 RC Corner 可按项目要求导出对应 SPEF
rcOut -spef final_chip.spef -rc_corner <RC_CORNER_NAME>
```

**交付前检查** 检查 GDS Map 是否遗漏 Fill Layer；Macro GDS 是否合并正确；DEF 是否包含 Routing；SPEF / SDC 是否对应同一最终版本。导出文件必须从最终验证通过的同一个 Checkpoint 生成。

### 十四、完整 Tcl：Chip Finishing / Signoff 教学模板

下面模板展示阶段顺序。物理单元、Metal / Via Fill、Signoff DRC / LVS / EMIR 和 StreamOut 必须按项目 Flow 分开执行。不要把所有命令取消注释一次运行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Chip Finishing / Signoff Teaching Template
# Verify every option with local man / project Flow.
# =========================================================
set run_id "chip_finish_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Restore / save the accepted routed candidate
saveDesign "$chk_dir/routed_before_finish.enc"
# 2. Physical-only cell checks
# EndCap / WellTap should normally have been inserted earlier.
verifyEndCap
# verifyWellTap ... ;# check local man and project rule
# Filler insertion only if the project Flow requires it here:
# addFiller -cell {FILL1 FILL2 FILL4 FILL8} -prefix FILLER
# checkFiller -file "$rpt_dir/filler_gap.rpt"
# 3. Optional Decap insertion, based on Power / IR analysis
# addDeCapCellCandidates DECAP10 10
# addDeCap 1000 -cells {DECAP10}
# reportDeCap -area {x1 y1 x2 y2}
# 4. Set Via Fill / Metal Fill parameters
# Replace all layers / windows / density / spacing with PDK values.
# setViaFill ...
# setMetalFill ...
# 5. Recommended order: Via Fill before Metal Fill
# addViaFill ...
# addMetalFill ...
# 6. Verify density / cut density
verifyMetalDensity -report "$rpt_dir/metal_density.rpt"
# verifyCutDensity -layer {Via23} -report "$rpt_dir/cut_density.rpt"
# 7. Post-Fill timing
timeDesign -postRoute -outDir "$rpt_dir/postfill_timing"
# 8. Native checks
verify_drc -report "$rpt_dir/innovus_drc.rpt"
verifyConnectivity -type all -report "$rpt_dir/connectivity.rpt"
verifyProcessAntenna
# 9. External signoff checks are separate:
# - Pegasus / PVS / Calibre DRC and LVS
# - Voltus / approved PI tool for EM / IR
# Record results and waivers in the manifest.
# 10. Save final reviewed database
saveDesign "$chk_dir/final_chip_finish.enc"
# 11. Export from the exact final database
# streamOut final_chip.gds -mapFile project_streamout.map ...
# defOut -floorplan -netlist -routing final_chip.def
# saveNetlist final_chip.v
# rcOut -spef final_chip.spef -rc_corner <RC_CORNER_NAME>
puts "CHIP FINISHING REVIEW FINISHED: $run_id"
```

Signoff Metal Fill 提醒 部分项目会使用 Pegasus / PVS 的 Signoff Metal Fill，而不是仅使用 Innovus Native Fill。若使用外部 Signoff Fill，需按项目流程 StreamOut、运行 Fill Deck、将 Fill 数据加载 / 合并并做 Post-Fill 验证。

:::lab 上机练一遍
1. 恢复最终 Routed 数据库，记录 Top、Run ID、Innovus 20.10 版本、SDC / MMMC 和 RC Corner。
2. 保存 routed_before_finish.enc，并记录 Setup / Hold / DRV 基线。
3. 检查 EndCap 是否已按 Floorplan / Placement Flow 插入。
4. 检查 WellTap 的数量、间距、Power / Ground 连接和项目规则。
5. 检查 Filler Cell List、Prefix、Row Gap 和多电压 Power Domain 设置。
6. 如需增加 Decap，先记录目标区域、目标总电容和 Power / IR 分析依据。
7. 查看 Tech LEF / Foundry Deck 中 Metal Density 与 Cut Density 规则。
8. 记录 Metal Fill 的 Window Size / Step / Min / Max Density / Spacing。
9. 按项目流程先配置 Via Fill，再配置 Metal Fill。
10. 插入 Via Fill / Metal Fill 或运行外部 Signoff Fill Flow。
11. 运行 verifyMetalDensity / verifyCutDensity，定位违规窗口。
12. 运行 Post-Fill RC Extraction / Timing，比较 Fill 前后 WNS / TNS。
13. 若 Timing 退化，评估 trimMetalFillNearNet，并复验 Density / DRC。
14. 运行 verify_drc、verifyConnectivity、verifyProcessAntenna。
15. 准备 LVS Source Netlist / Physical Netlist，运行项目指定的外部 LVS Deck。
16. 使用 Voltus 或项目指定工具运行 Static / Dynamic IR 与 EM 检查。
17. 记录所有 PASS / FAIL / NOT RUN / WAIVER 项目和责任人。
18. 从最终验证通过的同一个 Checkpoint 导出 GDS / OASIS、DEF、Verilog、SPEF 和报告。
19. 检查 GDS Map、Macro GDS Merge、Units、DEF Routing 和输出文件大小。
20. 保存最终 Checkpoint、Log、Signoff 报告、Map File、Rule Deck 版本和 Handoff Manifest。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Filler Cell 与 Metal Fill 有什么区别？ | Filler Cell 填标准单元行间隙；Metal Fill 补金属层密度。 |
| 2 | WellTap 的作用是什么？ | 按工艺要求把 Well / Substrate 接到电源 / 地，限制井区电阻。 |
| 3 | Decap 能解决所有 IR Drop 吗？ | 不能；Decap 主要帮助瞬态去耦，不能替代 PG 网格和完整 EM / IR 分析。 |
| 4 | Metal Density 为什么要按 Window 检查？ | Foundry 对局部窗口内的金属密度设有 Min / Max 要求。 |
| 5 | Via Fill 和 Metal Fill 的推荐顺序是什么？ | setViaFill → setMetalFill → addViaFill → addMetalFill。 |
| 6 | Via Fill 能连接 Signal Net 吗？ | 不能；可按规则 Floating 或连接 PG。 |
| 7 | 为什么 Metal Fill 后要重新跑 Timing？ | Fill 会改变耦合环境和寄生电容，可能影响 Delay / Slew。 |
| 8 | trimMetalFillNearNet 后还要检查什么？ | Density、DRC、Timing 和相关 Connectivity。 |
| 9 | verifyConnectivity 通过是否代表 LVS 通过？ | 不是；LVS 需要比较 Layout Extracted Netlist 与 Reference Netlist。 |
| 10 | Innovus verify_drc 通过是否代表 Foundry Signoff DRC 通过？ | 不一定；必须使用项目指定的 Signoff 工具和 Foundry Deck。 |
| 11 | EM 和 IR Drop 有什么区别？ | IR 是供电压降；EM 是电流密度引起的金属可靠性风险。 |
| 12 | 为什么 Post-Fill 必须更新 RC？ | Fill 改变金属环境，必须让寄生数据对应最终版图。 |
| 13 | StreamOut 的 Map File 为什么重要？ | 它决定数据库 Layer / Datatype 如何映射到 GDS / OASIS，遗漏会导致图层未输出。 |
| 14 | 最终 Handoff 为什么必须绑定同一个 Checkpoint？ | 确保 GDS、DEF、Netlist、SPEF 和报告对应同一版物理设计。 |

:::pitfall 把 Metal Fill 当成「加就完事」，之后不重跑 STA
**现象**：跑完 metal fill，DRC 全绿，直接签核。

**事实**：Metal Fill 会在信号线旁边插入大量**悬浮金属**，它们和信号线之间产生耦合电容，**改变了寄生参数**。

**后果**：填之前时序是达标的，填完之后 setup/hold 可能违例——因为线电容变大了。而你如果在填之前签核了，签的就是错的数据。

**正确顺序**：
```text
extractRC → STA（基线）
    ↓
addMetalFill / addViaFill
    ↓
extractRC（重新提取！）→ STA（复验）
    ↓
DRC
```
**记住**：**Fill 之后必须重新提取 RC 并重跑 STA。**
:::

:::pitfall 四种物理单元分不清，乱填
**现象**：以为 Filler、EndCap、WellTap、Decap 都是「填空的」，随便填一种就行。

**事实**：四种单元防的是完全不同的问题：

| 单元 | 防什么 | 不填的后果 |
|---|---|---|
| **Filler** | 阱/电源轨不连续 | DRC 报「well not connected」 |
| **EndCap** | 边缘刻蚀/应力不均 | 最外侧单元性能偏差甚至失效 |
| **WellTap** | 闩锁效应（latch-up） | 可能短路烧毁 |
| **Decap** | 动态 IR Drop | 局部电压跌落导致功能错误 |

**后果**：漏填 WellTap → 闩锁风险；漏填 EndCap → 边缘良率问题。这些都不是「版图看着不整齐」的问题，是真实的失效风险。

**做法**：按 flow 里的顺序全部填上，每填一类都查对应的检查（well connectivity、latch-up 规则等）。
:::

:::pitfall Metal Density 只看全局平均值
**现象**：报告说全片金属密度 62%，在规范内，觉得没问题。

**事实**：Foundry 查的是**分窗口（window-based）密度**——把版图切成固定大小的窗口（如 100μm × 100μm），每个窗口都要达标。全局平均达标，某些窗口可能严重偏低。

**后果**：CMP 时低密度窗口区域被过度磨薄，上层塌陷，造成良率损失甚至断路。而你的全局数字是合格的，问题查不出来。

**做法**：用工具的分窗口密度检查（density check），逐窗口看有没有不达标，针对性地补 fill。
:::

:::pitfall 把 Via Fill 放在 Metal Fill 之后
**现象**：先填金属，再填 Via。

**事实**：Via 连接上下两层金属。先填金属的话，Via 要连的那两层的位置已经定了，可能没有合适的位置放 Via。

**后果**：Via Fill 找不到合适位置，或填出来的 Via 悬空（连不到目标层），反而引入 DRC。

**正确顺序**：**先 Via Fill，再 Metal Fill**（让 Metal Fill 去配合已经放好的 Via）。
:::

:::quiz
Chip Finishing 为什么不能算「收尾」？| 因为它会实质改变版图：插入大量填充单元和金属，改变寄生参数，进而改变时序。所以它不是「收拾一下就走」，而是又一轮物理改动，做完必须重新提取 RC 并复跑 STA 和 DRC。
Filler、EndCap、WellTap、Decap 各防什么问题？| Filler 保证阱和电源轨连续；EndCap 防边缘刻蚀和应力不均；WellTap 防闩锁效应（VDD-VSS 低阻通路导致短路烧毁）；Decap 提供局部电荷储能，防动态 IR Drop。
Metal Fill 为什么必须做？不做会怎样？| 因为 Foundry 要求金属密度均匀，否则 CMP（化学机械抛光）时低密度区域会被过度磨薄、上层塌陷。不做 fill 就通不过 Foundry 的密度检查，芯片做不出来。
Metal Fill 为什么会影响时序？| 因为插入的悬浮金属与信号线之间形成耦合电容，改变了线的寄生电容。电容变大导致延迟变大，可能让原本达标的路变成违例。
Metal Density 为什么必须分窗口检查？| 因为 Foundry 查的是 window-based 密度（如 100μm 见方的小块），每块都要达标。全局平均达标但某块严重偏低，那块 CMP 时会磨过头，造成良率问题。
Via Fill 和 Metal Fill 的顺序为什么是「先 Via 后 Metal」？| 因为 Via 连接上下层金属。先填金属会把两层的位置定死，Via 可能找不到合适位置或填成悬空。先放 Via，再让 Metal Fill 去配合它。
填完 Fill 之后为什么必须重跑 STA 和 DRC？| 重跑 STA 是因为寄生参数变了（耦合电容增加）；重跑 DRC 是因为新增的金属和 Via 可能引入新的间距/包围违例。两者都不能省。
:::

:::check
- 能解释 Chip Finishing 为什么不是「收尾」，而会改变时序
- 能区分 Filler / EndCap / WellTap / Decap 四种单元及各自防的问题
- 能说出 Metal Fill 的必要性（CMP 平坦度）
- 能解释 Metal Fill 通过耦合电容影响时序的机制
- 知道密度要分窗口检查，不能只看全局平均
- 掌握 Fill 的正确顺序（先 Via 后 Metal）
- 知道 Fill 之后必须重新 extractRC + 重跑 STA + 重跑 DRC
:::

### 十六、本课总结与下一课

- 理解 Chip Finishing 的工作范围和顺序。
- 区分 Filler、EndCap、WellTap、Decap、Metal Fill、Via Fill。
- 掌握 Metal / Cut Density 的 Window / Step / Min / Max 概念。
- 掌握 Via Fill 先于 Metal Fill 的推荐顺序。
- 理解 Metal Fill 对寄生和 Timing 的影响，以及 Trim 的复验要求。
- 区分 Innovus Native DRC / Connectivity 与 Foundry Signoff DRC / LVS。
- 理解 Antenna、EM / IR 和 Power Integrity 的签核边界。
- 掌握 Post-Fill RC / Timing 的重新提取和比较。
- 掌握 GDS / OASIS、DEF、Verilog、SPEF 的交付用途。
- 建立可复现、可追溯的最终 Handoff Package。

**Route 阶段完成** 第 33～36 课完成后，你已经学习 Global Route、Detailed Route、Post-Route Optimization 和 Chip Finishing。接下来进入课程目录中的 OptRoute 课时，学习 Route 结果的增量优化与最终收敛。

**下一课：第三十七讲** OptRoute 实战：Post-Route ECO、Incremental Route、DRC / Timing 修复与 QoR 收敛。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Chip Finishing、Filler Cells、Metal Fill，pp. 116–117。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Metal Density：setViaFill / setMetalFill / addViaFill / addMetalFill、Density Verification，pp. 640–660。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Placing the Design：Adding Well-Tap Cells、Adding End-Cap Cells、Decoupling Capacitance，pp. 454–470。

4. Cadence Innovus User Guide, Product Version 19.11，Verification Capabilities：Verifying DRC、Connectivity、Process Antenna、Metal Density，pp. 1190–1211。

5. Cadence Innovus User Guide, Product Version 19.11，Design Implementation / Export：streamOut、GDSII / OASIS Map File、Merging GDS Files，pp. 117、213–218。

6. Cadence Voltus IC Power Integrity Solution 官方产品资料：全芯片 EM、IR Drop、Power Analysis 与 Innovus / Tempus 集成。

版本说明：你的实际软件为 Innovus 20.10。本课命令和 GUI 主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南及 Cadence 官方 Voltus 资料；不同 20.10 补丁、UI 模式、PDK / Tech LEF、Foundry Fill Deck、Quantus / Pegasus / PVS / Voltus License 和项目脚本可能存在差异。执行前请用本机 man addFiller、man addEndCap、man addWellTap、man addDeCap、man setViaFill、man setMetalFill、man addViaFill、man addMetalFill、man verifyMetalDensity、man verifyCutDensity、man streamOut、man defOut、man saveNetlist 核对。

所有 Density、Window、Spacing、Cell 名称、Via Layer、Power Net、IR / EM 阈值均为教学占位符，不代表真实 40nm PDK 规则。最终 Signoff 必须遵循项目与 Foundry 的 DRC / LVS / Antenna / Density / EM / IR 规范。
:::interview 面试题 · Chip Finishing
?Chip Finishing 为什么不能算「收尾」？| 它会实质改变版图：插入大量填充单元和金属，改变寄生参数，进而改变时序。所以不是「收拾一下就走」，而是又一轮物理改动，做完必须重新提取 RC 并复跑 STA 和 DRC。| 追问：为什么要插这么多东西？答：Foundry 对金属密度、阱连续性、Latch-up 防护有硬性要求。
Filler、EndCap、WellTap、Decap 各防什么问题？| Filler 保证阱和电源轨连续；EndCap 防边缘刻蚀和应力不均；WellTap 防闩锁效应（VDD-VSS 低阻通路导致短路烧毁）；Decap 提供局部电荷储能，防动态 IR Drop。| 追问：漏填 WellTap 的后果？答：闩锁风险，芯片可能在运行中突然短路烧毁。
Metal Fill 为什么必须做？不做会怎样？| Foundry 要求金属密度均匀，否则 CMP（化学机械抛光）时低密度区域被过度磨薄、上层塌陷。不做 fill 通不过 Foundry 的密度检查，芯片做不出来。| 追问：为什么密度不均会导致凹陷？答：CMP 是物理磨削，密度低的地方磨得快，形成碟形凹陷。
Metal Fill 为什么会影响时序？| 插入的悬浮金属与信号线之间形成耦合电容，改变了线的寄生参数。电容变大导致延迟变大，可能让原本达标的路变成违例。| 追问：所以填完要做什么？答：重新 extractRC 并重跑 STA。
Via Fill 和 Metal Fill 的顺序为什么是「先 Via 后 Metal」？| Via 连接上下层金属。先填金属会把两层的位置定死，Via 可能找不到合适位置或填成悬空。先放 Via，再让 Metal Fill 去配合它。| 追问：顺序反了会怎样？答：Via 悬空，反而引入新 DRC。
:::
