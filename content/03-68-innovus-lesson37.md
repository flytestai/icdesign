---
id: 03-68-innovus-lesson37
no: 71
stage: 3
title: 第 39 课时｜OptRoute 实战：Post-Route ECO 与增量布线
en: Lesson 39: Post-Route ECO and Incremental Routing
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从第 38 课的布线基线出发修复一处 Via 间距违例，重提寄生、核对多视图时序和物理报告，判断 ECO 该放行还是回退。
---

## 第 39 课时｜OptRoute 实战：Post-Route ECO 与增量布线 {#l39}

:::note 本课实训
- 主任务（建议实操 40 分钟）：恢复第 38 课的宏角 Via 基线，改一个局部接入点，完成复验和回退判断。
- 交付：ECO 前后证据、候选的保留或回退记录。上机实际通过后保存 `l39_eco_accept.enc`。
- [下载统一项目实训包](/downloads/stage3-innovus-lab.zip) · [返回第 38 课基线](/lesson/03-67-innovus-lesson36/#l38) · [各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**08 段第 73–98 行**　读懂 Post-Route 的优化、状态保存和 redirect -tee。对照本课 Via 修复案例，只改一处后重新提取、复跑 Setup/Hold 与几何/连通，说明是否能放行。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-routeopt)
:::

:::scene 修好一个过孔，为什么还要重新算时序？
布线后的局部优化会改变金属和过孔。旧的寄生参数对应旧走线。先让新连线被正确提取，再用它检查时序，才能判断这次修改是否值得留。
:::

:::goal 用同一候选版本重查连通、几何、寄生和时序。
:::

### 主线实操一 · 从第 38 课恢复同一份基线

从 `l38_eco_base.enc` 的恢复入口启动新会话，核对 Top、Run ID、目标窗口、规则和活动视图。将第 38 课的基线目录作为只读对照。每次尝试从这份基线独立派生，候选分别用 `eco_trial` 和 `eco_retry` 命名。若恢复后找不到原 Marker，先查当前报告、BBox、层可见性和 DRC 设置。

:::fig stage3-lab-aust-violation-browser.png | 图 39-1　真实 Innovus Violation Browser。①选择与基线一致的规则；图中是 AUST 实验的 Metal Short。②点击一条记录。③用描述与坐标回到同一处几何。
16,30
69,40
26,56
:::

### 主线实操二 · 只改一处换层连接

1. 在版图选中目标线段和 Via，分别回读网络、层与坐标。按第 38 课记录，确认两个冲突对象属于哪个网，哪一个 Via 可以动。固定邻网、Macro 和 PG，只处理目标网的一处局部接入。
2. 在候选会话打开 **Edit → Wire → Edit** 检查局部信号线操作入口。先在显示控制里打开涉及的线、Via、Cut 层和上下金属。用项目确认的 Wire Editor 操作改一处信号线的换层点，或者交给经过验证的局部 ECO 脚本。执行前确认目标对象范围，执行后回读 Via 的网名、连接层及坐标，核对两侧金属实际接通。若只换 Via Master，先确认替代 Master 和当前 LEF/NDR 兼容。
3. 保存当前布局截屏与修改说明。如果同层相邻窗口连续出现多条同类违例，保留现场报告，回查通道和布线容量。对这类情况，单独挪一只 Via 只能验证局部假设。

:::fig stage3-lab-cadence-wire-via-layers.png | 图 39-2　真实 Innovus Route 图层控制。①保持 Wire 和 Via 可见。②确认上下金属与 Cut 层的开关。图中 METAL1/VIA12/METAL2 仅是 Cadence 手册中的界面示例。
74,34
73,72
:::

:::fig stage3-lab-aust-wire-attributes.png | 图 39-3　真实 Innovus 选线与属性窗口。①在版图选择局部线段。②读回网名与 BBox。③确认 Routing Layer、Wire Status 与实际改动范围。
44,43
61,34
61,54
:::

Edit Route 是信号线的编辑入口。Via 的新增、换型和移动使用相应的 Via 工具；移动方式可能不会自动维护两侧连接，必须复查连通。截图来自 [Cadence Innovus 19.11 文档，第 1336、1355–1356 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1336) 和 [AUST 布线实验，PDF 第 117 页](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=117)。

### 主线实操三 · 用当前候选重新提取并复验

**跟做提示**　沿用第 38 课的标记记录，只修一个位置。保存候选版本，复查原区域与相邻网络，重新提取并确认报告读的是新文件。再对比最短和最长路径。

当前会话完成局部修改后，在实训包根目录执行以下代码。报告脚本使用与第 38 课相同的当前项目配置，依次归档 DRC、连通、天线、提取和 Setup/Hold。第二次试修从同一基线重新恢复，改用 `reports/l39_eco_retry`。在项目确认所有检查前，候选只以其试验名保存。

```tcl
# 在第 39 课已加载并完成一次局部修改的候选会话中执行。
source route-review.tcl ;# 加载与第 38 课一致的检查过程。
stage3_collect_route_evidence reports/l39_eco_trial ;# 对本次候选重新检查、提取寄生并输出时序。
```

回到 Violation Browser 对旧 BBox 附近重新定位，检查目标 Marker 和邻网。同一候选还需按项目范围检查全设计新增 DRC、信号和 PG 的 Open/Short、天线及相关 DRV。翻开 `extract.log` 确认寄生来自当前物理版；回到 Timing Debug 按 **View、Startpoint、Endpoint、Path Group** 追同一条路径，比较最小时钟与数据延迟。WNS 最差路径可能换了，因此同时保留「同端点路径」和「每 View 的最差结果」。

:::fig stage3-project-timing-debug-window.png | 图 39-4　《04 innovus项目》的真实 Timing Debug。①打开调试工具。②核对调试范围。③选择路径。④回到版图看物理走向。使用本次候选报告读取实际端点与 View。
28,24
71,47
65,82
21,37
:::

:::fig stage3-lab-aust-postroute-hold.png | 图 39-5　真实 Innovus Hold 汇总。①选对并登记活动 Hold View。②读 WNS/TNS、单位和违例条数。③核对 All Paths，以免把零路径当成时序通过。
21,27
45,62
49,77
:::

报告截图来自 [AUST Post-Route Hold 实验，PDF 第 118 页](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=118)。若 Layout 图里的红记号消失，仍需读回刚生成的几何报告。会话过滤、清除显示和局部检查都会改变画面所显示的范围。

### 主线实操四 · 用样本做一次回退决策

以下是 `macro_corner_via` 桌面练习的教学数据。解压实训包后在包目录运行两个比较命令。它们比较完整的样本 View 集合；实际放行还要核对交接表里的物理检查。

```bash
# 在实训包目录运行，用基线检查第一次 ECO 是否引入时序退化。
python review.py compare cases/route_eco_base.csv cases/route_eco_trial.csv
# 从同一基线检查第二个候选，同时保留功能与扫描的 Setup/Hold 视图。
python review.py compare cases/route_eco_base.csv cases/route_eco_retry.csv
```

| 核对项 | 第 38 课基线 | 第一次试修 | 回到基线后第二次试修 |
|---|---:|---:|---:|
| 同一 BBox 的 Via Spacing Marker | 1 | 0 | 0 |
| 目标窗口的信号 Open | 0 | 0 | 0 |
| `func_slow` Setup WNS | +14 ps | +9 ps | +15 ps |
| `func_fast` Hold WNS | +8 ps | −3 ps | +9 ps |
| `func_fast` Hold TNS / 违例数 | 0 ps / 0 | −3 ps / 1 | 0 ps / 0 |

第一次试修的 Hold 裕量少了 `8 − (−3) = 11 ps`，新增了一个功能快速角违例，应回退。Setup 仍高于这个样本的 0 ps 下限；实训比较器会额外提示它比基线退化。第二次试修通过样本中的时序检查，仍需合并真实 DRC、连通、天线及项目要求的证据。若 Fill 已存在，登记其状态，后续按第 40 课复检。若两轮的工艺规则或 View 集合不同，先恢复相同口径，再重做候选比较。

只有完成真实验收并获得项目放行，才将通过的候选保存为 `l39_eco_accept.enc`。如果是桌面练习，将真实工具运行列标为 `NOT RUN`，提交一张写明第一次为何回退、第二次还有哪些证据待补的记录。下游接收的是修改说明、日志、同版报告与可恢复的数据库。

:::lab 第 39 课交付
复制 `cases/route-eco-review-template.md`，回填候选 Run ID 和父版本。写清唯一改动、复核到的违例与受影响 View、修复前后数字、回退或放行决定。上机路径附原始截图和报告；桌面路径附两个比较命令的输出。
:::

:::quiz
沿用旧寄生文件得到的时序全绿，能证明新版本安全吗？|不能。它描述的是旧走线。先核对提取输入和输出的版本，再重新分析受影响的路径。
目标 Marker 已从 1 到 0，Hold WNS 从 +8 ps 降至 −3 ps，应怎样做？|拒绝第一次候选，保留失败报告，从第 38 课基线重新恢复并选另一处合法接入。
为什么 ECO 后要重新提取 RC？|换层点、线长和相邻几何会改变电阻与电容，时序必须使用当前候选的寄生。
比较一条路径要锁住哪些字段？|使用同 Check 和 View，核对起点、终点和 Path Group；同时查各 View 最差路径有没有变化。
Hold 报告显示 0 违例、All Paths 也为 0，能放行吗？|要先核对该 View 的预期覆盖和约束，确认实际应该被分析的路径都被纳入。
:::



### 延伸参考 · 其他 OptRoute 问题与命令


### 一、OptRoute 是什么？先理解它和 Route 的区别

> **一句话说清这一课**：布线跑完还会剩一些 DRC Marker、open、时序违例。OptRoute 就是**在已有布线基础上做「局部修补」**：只重布受影响的那几条线、定向修 DRC、定向修时序，而不是整片重来。

打个比方：Route 是把整个城市的路都修一遍，OptRoute 是**修补几处坑洼、改几个路口的转向**——只动受影响的那一小段，其他已经通的路不动，避免把好的地方改坏。


**先看例子**　原先保持余量 ＋9 ps。改线让最早数据提前 12 ps，其他条件不变，余量变成 −3 ps。即使原来的间距标记消失，这个候选也还不能交给下一步。

:::fig stage3-l37-1.png | 图 1：OptRoute 先保存基线，再定位问题，执行局部优化和增量布线，最后重新检查。
:::

前面 Route 阶段主要完成 Global Route、Detailed Route 和 Post-Route 检查。OptRoute 则针对已经布线的设计，处理剩余的 Setup / Hold / DRV / DRC / Open Net 等问题。

| 阶段 | 主要目标 | 常见动作 |
|---|---|---|
| Route | 把 Net 连接起来 | Global Route、Detailed Route、Track / Via 选择 |
| Post-Route Analysis | 找出真实布线后的问题 | RC Extraction、Timing、SI、DRC、Connectivity |
| OptRoute | 以较小扰动修复剩余问题 | Cell Sizing、Buffer、Wire Cut、ECO Route、局部重布线 |
| Final Re-check | 确认修复没有引入新问题 | RC / Timing / DRC / Connectivity / QoR |

#### 1.1 OptRoute 不是一个固定的单独命令

在本课程中，OptRoute 是一个阶段名称。Innovus 20.10 Legacy Tcl Flow 中，通常会组合使用以下命令：

| 命令 | 主要作用 | 使用场景 |
|---|---|---|
| optDesign -postRoute | Post-Route Setup / DRV 优化，内部会执行 ECO Routing | 时序或 DRV 问题 |
| optDesign -postRoute -hold | Post-Route Hold 优化 | Hold 违例 |
| ecoRoute | 增量 / 最终 ECO Routing，修复未连通或有违规的 Net | 局部网络不完整或有 DRC |
| setNanoRouteMode -routeWithEco true + globalDetailRoute | 启用 ECO Routing 后执行 Global + Detailed Route | ECO Flow 中的增量布线入口 |
| routeDesign | 完整 Routing Flow 入口 | 不要在已有完整 Route 的数据库上无判断地重跑 |

**版本提醒** 本课按 Innovus 20.10 Legacy Tcl 的思路讲解。较新版本可能出现 route_opt_design 等新 Flow 命令；不要把新版本命令直接照搬到 20.10。先用本机 help / man 核对。

### 二、OptRoute 开始前：保存基线，不能直接在唯一数据库上试

OptRoute 会修改实例、Buffer、Wire、Via 和寄生图。开始之前必须有一个可以恢复的基线。

#### 2.1 保存数据库

```tcl
# 将本行指定的值保存到变量 run_id。
set run_id "optroute_01"
# 创建此步骤要写入的目录。
file mkdir checkpoints/$run_id
# 创建此步骤要写入的目录。
file mkdir reports/$run_id
# 保存优化前数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/$run_id/before_optroute.enc
# 可选：导出优化前 DEF / Netlist 作为对比
# 第 1 行　按指定选项将设计的物理信息导出为 DEF。
# 第 2 行　向当前多行命令提供本行的参数或对象。
defOut -floorplan -netlist -routing \
    checkpoints/$run_id/before_optroute.def
# 导出当前设计版本的网表。
saveNetlist checkpoints/$run_id/before_optroute.v
```

#### 2.2 生成优化前报告

```tcl
# Setup
# 第 1 行　输出布线后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postRoute \
    -outDir reports/optroute_01/setup_before
# Hold
# 第 1 行　输出布线后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postRoute -hold \
    -outDir reports/optroute_01/hold_before
# Connectivity
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　输出报告文件。
verifyConnectivity -type all \
    -report reports/optroute_01/connectivity_before.rpt
# DRC
# 按当前几何规则检查实际版图。
verify_drc -report reports/optroute_01/drc_before.rpt
```

#### 2.3 必须记录的基线指标

| 指标 | 记录内容 |
|---|---|
| Setup | WNS / TNS / Violating Endpoints / Worst Path |
| Hold | WNS / TNS / Violating Endpoints / Worst Path |
| DRV | Max Transition / Max Capacitance / Fanout |
| Routing | DRC Count / Open Nets / Wire Length / Via Count |
| Physical | Cell Area / Buffer Count / Congestion |
| Power / SI | Dynamic / Leakage Power、SI Delta Delay、Glitch |
| 版本 | Top、SDC、MMMC、RC Corner、PDK、Innovus Build |

**操作纪律** 保存点必须来自已经完成 Detailed Route 的数据库。不要在唯一的 droute / chip finishing 成果上直接试验。

:::term EcoRoute | ECO 布线
专门为「手工改过的连接」重新布线。当你在 ECO 里插了 buffer 或改了 net，需要用 ecoroute 把那些新连接布出来，而不影响其它线。
:::

### 三、optDesign -postRoute：优化器内部到底做了什么？

:::fig stage3-l37-2.png | 图 2：Post-Route 优化会分析真实 RC、修复违规、执行 ECO Routing，再检查结果。
:::

Cadence Innovus 19.11 用户指南说明，Post-Route Optimization 会进行 RC Extraction 和 Delay Calculation，调用 NanoRoute 执行 ECO Routing。如果 ECO Routing 后的 Timing 比预期差，工具还会自动调用增量优化，尝试恢复 Setup / DRV。

#### 3.1 常见优化动作

- Cell Sizing：把驱动能力不合适的单元换成合适尺寸。
- Buffer Insertion：拆分大负载、改善 Transition 或修复时序。
- Wire Cut：切开长 Net，在合适位置插入 Buffer。
- Local ECO Routing：把被修改的 Net 重新连接。
- DRV Fixing：修复 Transition / Capacitance 等设计规则问题。
- SI / Glitch 优化：在相应设置启用时，处理串扰相关问题。

#### 3.2 Post-Route Setup / Hold 命令

```tcl
# Setup / DRV 优化
# 执行布线后优化，具体范围取决于当前模式。
optDesign -postRoute
# Hold 优化
# 执行布线后的 Hold 优化。
optDesign -postRoute -hold
# Setup + Hold 合并执行
# 执行布线后的 Setup、Hold 优化。
optDesign -postRoute -setup -hold
```

Cadence 指南指出，`optDesign -postRoute` 会先处理 Setup / DRV 等问题；`-hold` 用于 Hold 修复。Setup 和 Hold 也可以合并运行以减少运行时间。

**关键提醒** Post-Route 优化尽量不要引入不必要的拓扑改变。修复一条路径可能造成其他路径新的违例，因此每轮都要检查整体 QoR。

:::term Incremental Route | 增量布线
只对**受影响的 net**重新布线（被改过、有 open、或修 DRC 时拆过的），其它线完全不动。比全量重布快得多，风险也小。
:::

:::term DRC Marker | 违例标记
工具在版图上标出的违例位置，带五类字段（类型、层、坐标、涉及对象、严重度）。**读懂 marker 才知道该修哪条线**，而不是盲目全修。
:::

### 四、Incremental Route：只重新布线受影响的 Net

:::fig stage3-l37-3.png | 图 3：Full Route 影响范围大；Incremental Route 重点处理修改、Open 或违规网络。
:::

Incremental Route（增量布线）是 OptRoute 的核心概念之一。它尽量保留未受影响的既有布线，只处理修改过、未完成连接或存在违规的网络。

#### 4.1 与完整 Route 的区别

| 对比 | Full Route | Incremental Route |
|---|---|---|
| 处理范围 | 可能重新处理大量 Net | 重点处理修改 / 不完整 / 有违规的 Net |
| 对原布线扰动 | 可能较大 | 尽量保留无关布线 |
| 运行时间 | 通常较长 | 局部问题时通常较短 |
| 适用场景 | 初次布线或需要完整重跑 | ECO、Open / Short、局部 DRC 修复 |
| 风险 | 大范围拥塞 / 时序变化 | 局部修改仍可能影响邻近 Net |

#### 4.2 Incremental Route 的 Tcl 入口

```tcl
# 方式 A：ECO Routing Mode + Global / Detailed Route
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -routeWithEco true
# 运行全局与详细布线组合流程。
globalDetailRoute
# 方式 B：直接使用 ECO Route
# 增量布线，处理修改后需要重接的网络。
ecoRoute
```

Cadence 19.11 用户指南说明，`setNanoRouteMode -routeWithEco true` 后执行 `globalDetailRoute`，NanoRoute 会自动检测 Open / Short，并增量布线不完整或有违规的 Net；也可以使用 `ecoRoute` 执行 Incremental / Final Routing。

**不要混用** 以上是两种可选入口，不要在同一个数据库上不加判断地重复执行两套完整布线流程。

### 五、ECO Route 实战：处理 Open Net / Short / 修改过的 Net

假设一个已经完成 Route 的设计中，有一条 Net 因为 Cell ECO 或 Buffer 修改出现 Open，或者局部出现 Short / DRC。此时不应直接全芯片重布线。

#### 5.1 GUI / Tcl 操作顺序

- 恢复已保存的 Routed Checkpoint，另存为 ECO 工作副本。
- 在 Layout View 中定位 Open / Short / DRC Marker。
- 记录 Net Name、Layer、坐标、Violation Type 和相关 Pin。
- 确认是逻辑连接变化、Cell 位置变化，还是纯粹的局部 Wire 问题。
- 如果有新增 / 未放置 Cell，先按 Flow 执行 ecoPlace / 合法化。
- 执行 ecoRoute，或使用 routeWithEco + globalDetailRoute。
- 检查 Log 中的 Open / Short 修复结果。
- 重新运行 verifyConnectivity 和 verify_drc。
- 重新提取 RC 并复查 Setup / Hold。

#### 5.2 ECO Routing Tcl 示例

```tcl
# 保存 ECO 前状态
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/optroute_01/before_eco_route.enc
# 如果是 ECO Flow 中的增量布线
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -routeWithEco true
# 运行全局与详细布线组合流程。
globalDetailRoute
# 或者使用单独的 ECO Route 命令
# ecoRoute
# 检查连接和 DRC
# 核对选定网范围内的电气连通性。
verifyConnectivity -type all
# 按当前几何规则检查实际版图。
verify_drc
```

**重要** `ecoRoute` 不是用来代替逻辑 ECO 的。若修改了 Verilog / Netlist，应先按项目的 ecoDesign / loadECO 流程更新网表、完成 ECO Placement，再进行 ECO Routing。

### 六、DRC 定向修复：看懂 Marker，再决定修哪一条线

:::fig stage3-l37-4.png | 图 4：根据 Marker 定位局部冲突，拆开受影响的线并重新连接。
:::

DRC 修复不能只看 Total Count。必须先定位违规点，再判断是短路、间距、Via Enclosure、Min Area、Notch，还是其他规则。

#### 6.1 Marker 必须记录什么？

| 字段 | 含义 | 用途 |
|---|---|---|
| Violation Type | Short / Spacing / Enclosure / Min Area 等 | 决定修复策略 |
| Layer | 违规发生在哪个 Metal / Via Layer | 判断层资源和工艺规则 |
| Net A / Net B | 涉及哪些 Net | 判断是否影响关键路径 |
| Coordinate | 违规位置坐标 | 在 Layout View 精确定位 |
| Rule Name | Foundry / Tech LEF 规则名称 | 确认最小宽度 / 间距等约束 |

#### 6.2 修复策略

- Short：检查两条 Net 是否发生错误连接，局部 Rip-up / Reroute。
- Spacing：调整局部走线、Layer 或 Via 位置。
- Via Enclosure：更换合法 Via 或调整周围 Metal Shape。
- Min Area / Notch：修正局部金属几何形状。
- Open：检查 Pin Access、Track、Blockage、Net Connectivity。

#### 6.3 修复后验证

```tcl
# DRC
# 按当前几何规则检查实际版图。
verify_drc -report reports/optroute_01/drc_after_eco.rpt
# Connectivity
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　输出报告文件。
verifyConnectivity -type all \
    -report reports/optroute_01/connectivity_after_eco.rpt
# Timing
# 第 1 行　输出布线后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postRoute \
    -outDir reports/optroute_01/timing_after_eco
```

**原则** 不要为了减少 DRC Marker 而无差别删除或重布所有 Net。每次只处理已定位的问题，并检查邻近网络是否受到影响。

### 七、Timing 定向修复：Setup / Hold 不能只顾一边

:::fig stage3-l37-5.png | 图 5：Setup 要防止数据太晚，Hold 要防止数据太早。
:::

OptRoute 中最重要的优化目标之一是 Post-Route Timing Closure。由于真实 RC、SI 和 ECO Routing 会改变路径延迟，必须在 MMMC 下同时检查 Setup / Hold。

#### 7.1 Setup 修复

- 先用 Timing Report / GTD 找到 Worst Startpoint / Endpoint。
- 分解 Cell Delay 和 Net Delay，确认问题来自逻辑级数、驱动能力还是布线。
- 评估 Cell Upsize、Buffer、Wire Cut、局部 Reroute。
- 修复后确认 Hold 没有出现新的负裕量。

#### 7.2 Hold 修复

- 确认最短路径的 Launch / Capture Clock 和 Data Path。
- 评估是否需要插入 Delay Buffer 或调整局部布线。
- 检查 Hold Buffer 是否增加面积、功耗和局部拥塞。
- 修复后确认 Setup WNS / TNS 没有不可接受的退化。

#### 7.3 命令示例

```tcl
# Setup / DRV
# 执行布线后优化，具体范围取决于当前模式。
optDesign -postRoute
# Hold
# 执行布线后的 Hold 优化。
optDesign -postRoute -hold
# 合并 Setup + Hold
# optDesign -postRoute -setup -hold
# 优化后重新分析
# 第 1 行　输出布线后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postRoute \
    -outDir reports/optroute_01/setup_after
# 第 1 行　输出布线后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postRoute -hold \
    -outDir reports/optroute_01/hold_after
```

Cadence 指南指出，Post-Route Hold 修复会在完整 Setup Timing Graph 下进行 Setup-aware Hold Fixing，并支持 Buffer Insertion、Wire / RC Cutting、Legal Location Search 和 Cell Resizing。

**不要只追 Setup WNS** Hold 修复可能消耗 Setup 裕量；Setup 修复也可能改变 Hold。必须在所有活动 MMMC Views 中复验。

### 八、常见优化动作：Cell Sizing、Buffer、Wire Cut、局部重布线

:::fig stage3-l37-6.png | 图 6：不同物理优化动作的示意。
:::

| 动作 | 适用场景 | 潜在代价 |
|---|---|---|
| Cell Sizing | Driver 太弱、Cell Delay 过大或 Transition 不满足 | 面积、输入电容和功耗增加 |
| Buffer Insertion | Fanout / Net Load 过大，或需要改善 Slew | 新增面积、额外延迟、功耗和拥塞 |
| Wire Cut + Buffer | 长 Net / 大 RC 需要分段驱动 | 布线改变、Buffer 位置和负载变化 |
| Local Reroute | 局部 DRC、拥塞绕行或关键线过长 | 可能影响邻近 Net、SI 和寄生 |
| Cell Swapping | 多 VT 设计的最后几条路径需要安全换单元 | 可选单元受 Liberty / LEF / Constraint 限制 |

#### 8.1 多 VT 设计的 Cell-Swapping-only 选项

```tcl
# 仅适用于符合条件的多 VT Library
# Legacy Tcl 示例
# 调整当前阶段优化器设置。
setOptMode -allowOnlyCellSwapping true
# 执行布线后优化，具体范围取决于当前模式。
optDesign -postRoute
```

Cadence 19.11 指南指出，拥塞设计中最后几条路径可能被 ECO Routing 绕行；对于多 VT Library，可以尝试 LEF-Safe Cell Swapping-only 优化。但这不是所有设计都适用的通用方案。

**选择动作的顺序** 先定位是 Cell Delay 还是 Net Delay，再选择 Cell Sizing、Buffer、Wire Cut 或 Reroute。不要一开始就同时改多类参数。

### 八之一、三条 ECO 命令：插、删、换

ECO 阶段 90% 的动作，就是这三条命令。文档把它们讲得很清楚，这里补全。

**8.4 ecoAddRepeater：插入一个 buffer 或 inverter**

```tcl
# 插一个 buffer 或 inverter（修 DRV / hold / 断长线）
# 第 1 行　在指定网络或端点插入中继单元。
# 第 2 行　用哪个单元。
# 第 3 行　插在哪个物理位置。
# 第 4 行　给这个新实例起名字。
# 第 5 行　在哪根 net 上插。
# 第 6 行　插完后新产生的 net 名字。
# 第 7 行　或者指定在某个 pin 上插。
ecoAddRepeater \
    -cell BUF_X2 \
    -loc 120.5 340.2 \
    -name fix_drv_0308_01 \
    -net net_1234 \
    -newNetName net_1234_buf \
    -term u_core/u_reg/Q
```

| 参数 | 含义 | 能不能省 |
|---|---|---|
| `-cell` | 插入什么单元（BUF_X2、INV_X4 等） | 不能省 |
| `-loc` | 插在哪（物理坐标 x y） | 不能省（不然不知道该放哪） |
| `-name` | 新实例的名字 | **强烈建议给**（见下面的命名规范） |
| `-net` | 在哪根 net 上插 | `-net` 和 `-term` 二选一 |
| `-newNetName` | 插入后新 net 的名字 | 可以省，工具自动起名 |
| `-term` | 在某个 pin 上插 | `-net` 和 `-term` 二选一 |

**关于 `-name` 的命名规范（文档给的实用建议）**

> `fix_drv_0308_01` 含义：在 3 月 8 日，为了修复 drv 问题插入的第一个单元。

拆开看这个命名法：

```text
fix_drv_0308_01
 │   │   │    └── 序号：当天第 1 个
 │   │   └─────── 日期：03-08
 │   └─────────── 目的：drv（修 design rule violation）
 └─────────────── 动作：fix
```

**为什么这个规范值钱** 因为 ECO 期间你会插几百个 buffer。**三个月后有人问「这个 buffer 为什么在这」，看名字就知道**：

| 名字 | 一眼看出 |
|---|---|
| `fix_drv_0308_01` | 3月8日修 DRV 插的 |
| `fix_hold_0315_07` | 3月15日修 hold 插的 |
| `opt_setup_0320_03` | 3月20日优化 setup 插的 |
| `BUF_X2_12345` | **什么都看不出来** |

**这就是文档里说的「debug 一些单元在什么时候插入的、为了修复什么问题才添加的这个缓冲器」**——靠命名，不靠回忆。

**8.5 ecoDeleteRepeater：删掉插入的单元**

```tcl
# 删除之前插入的单元（-invPair 保证成对删除，防止反相）
# 第 1 行　删除目标中继实例或反相器对，随后复查连通。
# 第 2 行　要删的实例名（可以多个）。
# 第 3 行　删除成对的 inverter。
ecoDeleteRepeater \
    -inst {fix_drv_0308_01 fix_drv_0308_02} \
    -invPair
```

| 参数 | 含义 |
|---|---|
| `-inst` | 要删的实例，可以给一个列表 |
| `-invPair` | 如果是「一对 inverter 背靠背」（相当于 buffer），一起删掉 |

**为什么要 `-invPair`** 有时候为了避免用 buffer（有些库里 buffer 不能用），会用两个反相器背靠背代替。删的时候如果只删一个，会留下一个孤单的反相器，把信号反了——**设计就错了**。所以这条参数是防止误删的。

**8.6 ecoChangeCell：换一个单元**

```tcl
# 把某个实例换成另一种单元（改驱动能力或 VT）
# 用批准的等效 Master 替换指定实例。
ecoChangeCell -inst u_core/u_buf_12 -cell BUF_X4
```

| 场景 | 用法 |
|---|---|
| 驱动不够 → 换大驱动 | `BUF_X2` 换成 `BUF_X4` |
| 功耗太高 → 换小驱动 | `BUF_X4` 换成 `BUF_X2` |
| 换阈值电压 | `SVT` 换 `LVT`（快但漏电大）或 `HVT`（慢但省电） |

**命令的目标范围**　这三条命令从指定对象入手。后续合法化、重新布线、寄生和时序分析可能影响邻近网络或其他路径。每次记录真正变化的实例和网络，再核对回归报告。

### 八之二、report_timing：报时序的六种用法

文档把 report_timing 的常用参数列全了，这是每天都要用的。

**8.7 最常用的几个**

```tcl
# 报 setup（默认只报一条最差的）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -late

# 报 hold
# 按所选路径、视图和分析类型生成时序报告。
report_timing -early

# 报多条（不只看最差那一条）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -late -nworst 3

# 只看某个 path group
# 按所选路径、视图和分析类型生成时序报告。
report_timing -late -path_group FCLK
```

| 参数 | 含义 | 说明 |
|---|---|---|
| `-late` | 报 setup | late = 数据太晚 |
| `-early` | 报 hold | early = 数据太早 |
| `-nworst N` | 报最差的 N 条 | 默认只报 1 条 |
| `-path_group 名` | 只看某个组 | 组名来自 `group_path` 定义的 |

**注意 `-late` / `-early` 的对应关系容易记反**：

```text
-late  → setup（查数据来得太晚）
-early → hold （查数据来得太早）
```

**记忆法**：`late` 是数据「晚」，晚到就赶不上 setup；`early` 是数据「早」，早到就冲掉 hold。

**8.8 深入查路径的四个参数**

```tcl
# 显示完整的时钟路径（从时钟源一路到触发器）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -path_type full_clock

# 同时显示中间的 net（不只看 cell）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -net

# 报从某个起点开始的
# 按所选路径、视图和分析类型生成时序报告。
report_timing -from [get_pins u_core/u_reg/Q]

# 报到某个终点结束的
# 按所选路径、视图和分析类型生成时序报告。
report_timing -to [get_pins u_core/u_reg2/D]

# 报从 A 到 B 的（最精确）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -from <起点> -to <终点>
```

| 参数 | 作用 | 什么时候用 |
|---|---|---|
| `-path_type full_clock` | 展开完整时钟路径 | 查「时钟为什么到得晚」 |
| `-net` | 显示 net 而不只是 cell | 查「哪一段线延迟大」 |
| `-from` | 指定起点 | 已知某条路径有问题，要看细节 |
| `-to` | 指定终点 | 同上 |
| `-from ... -to ...` | 精确指定一条路径 | 最常用 |

**8.9 一个关键技巧：报出和 rpt 文件里一模一样的路径**

文档给了这个技巧，非常实用：

```tcl
# 精确复现报告里的那一条路径（-through 指定必经点）
# 按所选路径、视图和分析类型生成时序报告。
report_timing -from <起点> -to <终点> -through <穿过点>
```

**为什么需要 `-through`** 因为从 A 到 B 可能有多条路径（经过不同的中间逻辑）。如果只给 `-from` 和 `-to`，工具会报它认为最差的那条，**未必是 rpt 文件里那条**。

加上 `-through`（指定必须经过某个点），就能**精确定位到报告里的那一条**。

```text
场景：rpt 文件里说某条路径违例 -80ps，你想在工具里复现它
做法：从 rpt 里读出 startpoint、endpoint、还有路径中间的一个点
      report_timing -from <start> -to <end> -through <中间点>
结果：报出来的就是同一条，数字应该一致
```

**这个技巧的用处**：**验证「报告和工具说的是同一件事」**。如果复现不出来，说明你看的不是同一条路径，之前的分析全白做。

**8.10 checkPlace：布局有没有问题**

```tcl
# 检查实例重叠、行对齐及项目启用的放置合法性规则。
# 检查标准单元放置和位置合法性。
checkPlace
```

这一条命令检查整体布局是否合法：

| 检查项 | 问题表现 |
|---|---|
| **overlap** | 两个 cell 叠在一起 |
| **项目启用的规则** | 核对本次检查输出的规则名称。多阈值单元的分区或电压域限制按项目要求单独核对。 |
| **不在 row 上** | cell 没 legalize |

**什么时候跑** place 之后必跑一次，ECO 之后也要跑（因为 ECO 插了 buffer，可能打破布局合法性）。

### 九、ECO 后重新提取 RC 与 Timing

局部修改后按本课主线实操三使用同一报告脚本归档。先核对当前数据库和活动 View，再看 RC 提取结果、Setup/Hold 与物理复验。优化目标和各项回归标准详见下一节。

### 十、QoR 对比：优化后怎样判断真正变好了？

:::fig stage3-l37-8.png | 图 8：教学虚构数据示例；综合判断 Timing、DRC、面积和线长。
:::

OptRoute 不能只看 WNS。必须同时比较 Setup、Hold、DRC、Open Net、面积、功耗和布线资源。

| 指标 | 优化前 | 优化后 | 判断 |
|---|---|---|---|
| Setup WNS | +0.01 ns | +0.04 ns | 改善 |
| Hold WNS | +0.03 ns | +0.02 ns | 裕量变小 |
| DRC Violations | 12 | 2 | 改善 |
| Open Nets | 1 | 0 | 改善 |
| Cell Area | 1.00x | 1.02x | 略增 |
| Signal Wire Length | 1.00x | 1.01x | 略增 |

以上数据全部为教学虚构示例，不是你的真实项目结果。

#### 10.1 OptRoute 验收原则

- 目标问题确实被修复，而不是只从一个报告中消失。
- Setup / Hold 在所有活动 MMMC Views 中满足项目目标。
- 没有新增 Open Net / Short / 不可接受 DRC。
- Transition / Cap / Fanout 等 DRV 满足项目要求。
- 面积、功耗、Wire Length 和 Congestion 在预算内。
- 修改后的 RC / Timing 报告来自同一个最新数据库。
- 数据库、Log、命令脚本和报告可以追溯。

**验收原则** 如果 Setup 改善但 Hold 变成负值，或者 DRC 清零但面积 / 功耗超预算，就不能直接判定 OptRoute 成功。

:::pitfall 在唯一数据库上直接做 ECO，不先存备份
**现象**：想在已有布线结果上修几条路径，直接跑 `optDesign -postRoute`。改完发现时序反而变差了，想退回来——回不去了。

**事实**：ECO 类操作会**大量修改布线和单元**，很难逆向。一次失败就损失几小时甚至一整天的布线结果。

**正确做法**：
```tcl
# 动手前必存
# 保存数据库快照与恢复所需的配套数据。
saveDesign data/pre_optroute.enc
```
并且**每次试不同策略都从同一个基线开始**，不要在失败的结果上继续调。

**记住**：**ECO 前不存备份，等于拿唯一的成果去赌博。**
:::

:::pitfall 把所有 DRC 都当同一类去修
**现象**：DRC 有 300 个，写个脚本批量修，修完还是 300 个。

**事实**：DRC 有不同成因，修法完全不同：

| DRC 类型 | 根因 | 修法 |
|---|---|---|
| **short** | 两条线撞在一起 | 拆开、挪线、或局部重布 |
| **spacing** | 线间距不够 | 挪线或降层 |
| **notch** | 同一条线自己贴太近 | 调整走线形状 |
| **min area** | 金属面积不足 | 加 patch |
| **via enclosure** | Via 周围金属包围不足 | 加宽该处金属 |

**后果**：用统一策略批量修，对某些类型完全无效，白跑一轮。

**做法**：先按类型分组统计，再针对每类用对应手段。工具通常支持按类型筛选 marker。
:::

:::pitfall 修 setup 时把 hold 弄坏了
**现象**：setup 优化完，WNS 从 -120ps 到 -20ps，很满意。复验发现 hold 从 +10ps 变成 -60ps。

**事实**：OptRoute 阶段修 setup 的常用手段（换大驱动、降 VT、缩短路径）都会让数据**到得更早**，直接压缩 hold 余量。

**后果**：setup 好了 hold 崩了，再修 hold 又伤 setup——来回拉锯，最后两边都不理想。

**正确做法**：
- 修 setup 前先记录 hold 的余量（baseline）；
- 每次修完都要复报 hold；
- 如果 hold 余量本来就紧，先修 hold 再修 setup。

**记住**：**setup 和 hold 是一对跷跷板，任何一端动作都要看另一端。**
:::

:::pitfall 用全量 routeDesign 来修几个 DRC
**现象**：剩 20 个 DRC，重跑一遍完整的 `routeDesign`。

**事实**：全量重布会把整片线全部拆掉重来，**之前辛苦调好的时序和 DRC 全部作废**，而且耗时是增量修复的几十倍。

**后果**：花几小时重布，结果可能比之前更差（布线器的初始解不带你的手工修改）。

**正确做法**：少量 DRC 用 **incremental route** 或逐条定向修。全量重布只在「布线结果整体不可用」时用。
:::


:::check
- 能说清 OptRoute 是局部优化而非重布
- 能区分 optDesign -postRoute 与 incremental route 的作用
- 知道 ECO 前必须存数据库和基线，并会从同一基线重试
- 能读懂 DRC marker 五个字段，按类型分组处理
- 知道不同 DRC 类型修法不同，不能统一批量修
- 理解 setup/hold 跷跷板，每次改动后都要复验另一端
- 能判断少量 DRC 该用增量修复而不是全量重布
:::
