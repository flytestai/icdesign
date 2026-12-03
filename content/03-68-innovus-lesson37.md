---
id: 03-68-innovus-lesson37
no: 69
stage: 3
title: 第 39 课时｜OptRoute 实战：Post-Route ECO 与增量布线
en: Lesson 37: OptRoute Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 本课在已布线的设计上做增量优化。除 optDesign -postRoute 与 Incremental Route 外，补充 ECO 三条核心命令：ecoAddRepeater 插 buffer（含 fix_drv_0308_01 式的命名规范）、ecoDeleteRepeater 删除（含 -invPair 防误删）、ecoChangeCell 换单元；以及 report_timing 六种用法与「用 -through 复现报告里同一条路径」的技巧。
---

## 第 39 课时｜OptRoute 实战：Post-Route ECO 与增量布线 {#l39}

:::goal 能说清 OptRoute 和之前 Route 的关系（不是重布，是在已布线基础上做局部优化）；能解释 optDesign -postRoute 与 incremental route 各自改什么；能在 ECO 前保存基线和数据库，并在改完之后对比四项指标；能读懂 DRC marker 的五个字段，判断该修哪一条；能处理 ECO 后常见的三类问题（open / short / 修改过的 net）。
:::
:::scene 布完了、DRC 也修了一轮，但离签核还有距离：时序没到、还有些 DRC。**全部重布代价太大**（几小时甚至几天），而且会把已经好的地方弄坏。OptRoute 就是在已布好的线上做局部优化：调驱动、局部重布、定向修 DRC。这一课的核心是「精准下刀」，不动大范围。
:::

### 一、OptRoute 是什么？先理解它和 Route 的区别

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
set run_id "optroute_01"
file mkdir checkpoints/$run_id
file mkdir reports/$run_id
# 保存优化前数据库
saveDesign checkpoints/$run_id/before_optroute.enc
# 可选：导出优化前 DEF / Netlist 作为对比
defOut -floorplan -netlist -routing \
    checkpoints/$run_id/before_optroute.def
saveNetlist checkpoints/$run_id/before_optroute.v
```

#### 2.2 生成优化前报告

```tcl
# Setup
timeDesign -postRoute \
    -outDir reports/optroute_01/setup_before
# Hold
timeDesign -postRoute -hold \
    -outDir reports/optroute_01/hold_before
# Connectivity
verifyConnectivity -type all \
    -report reports/optroute_01/connectivity_before.rpt
# DRC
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
optDesign -postRoute
# Hold 优化
optDesign -postRoute -hold
# Setup + Hold 合并执行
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
setNanoRouteMode -routeWithEco true
globalDetailRoute
# 方式 B：直接使用 ECO Route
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
saveDesign checkpoints/optroute_01/before_eco_route.enc
# 如果是 ECO Flow 中的增量布线
setNanoRouteMode -routeWithEco true
globalDetailRoute
# 或者使用单独的 ECO Route 命令
# ecoRoute
# 检查连接和 DRC
verifyConnectivity -type all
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
verify_drc -report reports/optroute_01/drc_after_eco.rpt
# Connectivity
verifyConnectivity -type all \
    -report reports/optroute_01/connectivity_after_eco.rpt
# Timing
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
optDesign -postRoute
# Hold
optDesign -postRoute -hold
# 合并 Setup + Hold
# optDesign -postRoute -setup -hold
# 优化后重新分析
timeDesign -postRoute \
    -outDir reports/optroute_01/setup_after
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
setOptMode -allowOnlyCellSwapping true
optDesign -postRoute
```

Cadence 19.11 指南指出，拥塞设计中最后几条路径可能被 ECO Routing 绕行；对于多 VT Library，可以尝试 LEF-Safe Cell Swapping-only 优化。但这不是所有设计都适用的通用方案。

**选择动作的顺序** 先定位是 Cell Delay 还是 Net Delay，再选择 Cell Sizing、Buffer、Wire Cut 或 Reroute。不要一开始就同时改多类参数。

### 八之一、三条 ECO 命令：插、删、换

ECO 阶段 90% 的动作，就是这三条命令。文档把它们讲得很清楚，这里补全。

**8.4 ecoAddRepeater：插入一个 buffer 或 inverter**

```tcl
# 插一个 buffer 或 inverter（修 DRV / hold / 断长线）
ecoAddRepeater \
    -cell BUF_X2 \                          # 用哪个单元
    -loc 120.5 340.2 \                      # 插在哪个物理位置
    -name fix_drv_0308_01 \                 # 给这个新实例起名字
    -net net_1234 \                         # 在哪根 net 上插
    -newNetName net_1234_buf \              # 插完后新产生的 net 名字
    -term u_core/u_reg/Q                    # 或者指定在某个 pin 上插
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
ecoDeleteRepeater \
    -inst {fix_drv_0308_01 fix_drv_0308_02} \   # 要删的实例名（可以多个）
    -invPair                                     # 删除成对的 inverter
```

| 参数 | 含义 |
|---|---|
| `-inst` | 要删的实例，可以给一个列表 |
| `-invPair` | 如果是「一对 inverter 背靠背」（相当于 buffer），一起删掉 |

**为什么要 `-invPair`** 有时候为了避免用 buffer（有些库里 buffer 不能用），会用两个反相器背靠背代替。删的时候如果只删一个，会留下一个孤单的反相器，把信号反了——**设计就错了**。所以这条参数是防止误删的。

**8.6 ecoChangeCell：换一个单元**

```tcl
# 把某个实例换成另一种单元（改驱动能力或 VT）
ecoChangeCell -inst u_core/u_buf_12 -cell BUF_X4
```

| 场景 | 用法 |
|---|---|
| 驱动不够 → 换大驱动 | `BUF_X2` 换成 `BUF_X4` |
| 功耗太高 → 换小驱动 | `BUF_X4` 换成 `BUF_X2` |
| 换阈值电压 | `SVT` 换 `LVT`（快但漏电大）或 `HVT`（慢但省电） |

**这三条命令的共同点：只改动指定对象，不动别的**

这是 ECO 的核心价值——**最小扰动**。你不能因为要修一条 net，就让工具把整片重新优化一遍（那会把已经收敛的时序全打乱）。ECO 就是「精准下刀」。

### 八之二、report_timing：报时序的六种用法

文档把 report_timing 的常用参数列全了，这是每天都要用的。

**8.7 最常用的几个**

```tcl
# 报 setup（默认只报一条最差的）
report_timing -late

# 报 hold
report_timing -early

# 报多条（不只看最差那一条）
report_timing -late -nworst 3

# 只看某个 path group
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
report_timing -path_type full_clock

# 同时显示中间的 net（不只看 cell）
report_timing -net

# 报从某个起点开始的
report_timing -from [get_pins u_core/u_reg/Q]

# 报到某个终点结束的
report_timing -to [get_pins u_core/u_reg2/D]

# 报从 A 到 B 的（最精确）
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
# 检查布局合法性（overlap、VT mismatch、不在 row 上）
checkPlace
```

这一条命令检查整体布局是否合法：

| 检查项 | 问题表现 |
|---|---|
| **overlap** | 两个 cell 叠在一起 |
| **VT mismatch** | 单元阈值电压不匹配（同一区域混用了不该混的） |
| **不在 row 上** | cell 没 legalize |

**什么时候跑** place 之后必跑一次，ECO 之后也要跑（因为 ECO 插了 buffer，可能打破布局合法性）。

### 九、OptRoute 的完整闭环：ECO 后重新提取 RC 与 Timing

:::fig stage3-l37-7.png | 图 7：根据 Timing、DRC、Congestion 根因选择最小扰动修复，并在失败时回滚。
:::

- 恢复已完成 Post-Route / Chip Finishing 的基线数据库。
- 保存独立 Checkpoint，记录当前所有活动 MMMC Views。
- 运行 Setup / Hold / DRC / Connectivity 基线报告。
- 定位一个明确的关键问题：Setup、Hold、DRV、Short、Spacing 或 Open Net。
- 选择一个最小范围的物理变换：Cell Swap / Buffer / Wire Cut / ECO Route。
- 执行优化或 Incremental Route。
- 重新提取 RC，确保寄生数据对应当前数据库。
- 重新运行 Setup / Hold / SI / DRV / DRC / Connectivity。
- 比较优化前后的 WNS / TNS、Hold、DRC、Open Net、Area、Power 和 Wire Length。
- 如果结果变差，恢复上一版 Checkpoint，重新定位根因。
- 只有所有相关检查都满足项目要求，才保存为新的 OptRoute Checkpoint。

```tcl
# 示例闭环（命令需按项目 Flow 拆分执行）
saveDesign checkpoints/optroute_01/before_opt.enc
timeDesign -postRoute -outDir reports/optroute_01/setup_before
timeDesign -postRoute -hold -outDir reports/optroute_01/hold_before
# 选择一种优化动作
optDesign -postRoute
# 或 optDesign -postRoute -hold
# 或 ecoRoute
# 修改后更新 RC / Timing
extractRC
timeDesign -postRoute -outDir reports/optroute_01/setup_after
timeDesign -postRoute -hold -outDir reports/optroute_01/hold_after
verify_drc
verifyConnectivity -type all
saveDesign checkpoints/optroute_01/after_opt.enc
```

**数据库纪律** 每次 ECO 都要保存前后版本。若工具运行中断或结果不可信，恢复到最后一个完整 Checkpoint，不要继续使用不完整数据库。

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

### 十一、真实 Innovus 20.10 GUI：Route / Timing / Verify 菜单定位

:::fig stage3-l37-9.png | 图 9：使用你之前提供的真实 Innovus 20.10 主界面截图标注 Route、Timing、Verify。原始画布显示 Not in Memory。
:::

#### 11.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第三十六课保存的最终 Routed / Chip Finishing 数据库副本。
- 确认设计已载入，底部不再显示 Not in Memory。
- 保存一个新的 OptRoute 工作 Checkpoint。
- 在 Layout View 中选中目标 Net / Instance，或通过 Timing Report / GTD 定位关键路径。
- 点击 Timing 菜单，生成 Post-Route Setup / Hold 报告。
- 点击 Route 菜单，进入 NanoRoute / Route 相关入口；具体 ECO Routing 通过 Tcl Console 执行。
- 在 Tcl Console 中执行项目确认过的 `optDesign -postRoute` 或 `ecoRoute`。
- 点击 Verify 菜单，运行 DRC / Connectivity 等检查。
- 保存新的数据库，并导出前后 QoR 报告。

你提供的真实截图没有载入设计，也没有展开 NanoRoute / Timing / Verify 表单。本图只标注真实菜单位置，不伪造正在运行的 ECO 窗口或芯片版图。

### 十二、完整 Tcl：OptRoute 教学模板

本模板以 Post-Route 优化和 Incremental Route 为主。修改动作默认分开执行；不要把所有命令一次性取消注释。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# OptRoute / Incremental Route Teaching Template
# Verify all commands with local man and project flow.
# =========================================================
set run_id "optroute_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save baseline
saveDesign "$chk_dir/before_optroute.enc"
# 2. Baseline timing / physical checks
timeDesign -postRoute \
    -outDir "$rpt_dir/setup_before"
timeDesign -postRoute -hold \
    -outDir "$rpt_dir/hold_before"
verify_drc -report "$rpt_dir/drc_before.rpt"
verifyConnectivity -type all \
    -report "$rpt_dir/connectivity_before.rpt"
# 3. Choose ONE optimization action.
# A. Post-Route setup / DRV optimization
# optDesign -postRoute
# B. Post-Route hold optimization
# optDesign -postRoute -hold
# C. Combined setup + hold
# optDesign -postRoute -setup -hold
# D. Incremental ECO route
# ecoRoute
# E. Alternative ECO route mode
# setNanoRouteMode -routeWithEco true
# globalDetailRoute
# 4. Update RC after physical changes
extractRC
# 5. Re-run timing
timeDesign -postRoute \
    -outDir "$rpt_dir/setup_after"
timeDesign -postRoute -hold \
    -outDir "$rpt_dir/hold_after"
# 6. Verify
verify_drc -report "$rpt_dir/drc_after.rpt"
verifyConnectivity -type all \
    -report "$rpt_dir/connectivity_after.rpt"
# 7. Save reviewed result
saveDesign "$chk_dir/after_optroute.enc"
puts "OPTROUTE REVIEW FINISHED: $run_id"
```

**命令边界** `optDesign -postRoute` 本身会进行 RC / Delay 分析并调用 NanoRoute 做 ECO Routing；独立 `ecoRoute` 适合单独执行增量布线。若执行了物理修改，再按项目 Flow 更新寄生并复验。不要在同一数据库中盲目重复完整 Route。

:::lab 上机练一遍
1. 恢复最终 Routed 数据库，记录 Top、Run ID、Innovus 20.10 Build、SDC / MMMC 和 RC Corner。
2. 保存 before_optroute.enc。
3. 运行 Setup / Hold / DRC / Connectivity 基线报告。
4. 在 Timing Report / GTD 中定位一条 Setup 或 Hold 问题路径。
5. 记录 Startpoint、Endpoint、Path Group、Cell Delay、Net Delay 和 Slack。
6. 如果是 DRC 问题，记录 Marker Type、Layer、Net、坐标和 Rule Name。
7. 判断问题属于 Cell Delay、Net Delay、SI、Open Net、Short 还是 Spacing。
8. 选择一个最小范围的修复动作，不要一次修改多类对象。
9. 在独立副本上执行 optDesign -postRoute 或 optDesign -postRoute -hold。
10. 如果只需要增量布线，评估 ecoRoute 或 routeWithEco + globalDetailRoute。
11. 修复后重新提取 RC 并运行 Setup / Hold Timing。
12. 运行 verify_drc 和 verifyConnectivity，记录修复前后数量。
13. 比较 WNS / TNS、Hold、DRC、Open Net、Area、Power、Wire Length 和 Via Count。
14. 如果 QoR 变差，恢复上一版 Checkpoint 并记录原因。
15. 保存最终数据库、命令脚本、Log、Timing / DRC / Connectivity 报告和 QoR 对比表。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | OptRoute 是一个固定的单一命令吗？ | 不是；它是布线后优化阶段，通常由 optDesign -postRoute、ecoRoute 等组成。 |
| 2 | optDesign -postRoute 主要做什么？ | Post-Route Setup / DRV 优化，执行 RC / Delay 分析并调用 NanoRoute 做 ECO Routing。 |
| 3 | optDesign -postRoute -hold 用于什么？ | Post-Route Hold 修复。 |
| 4 | Incremental Route 和 Full Route 的区别是什么？ | Incremental Route 尽量只处理修改、不完整或违规 Net；Full Route 处理范围更大。 |
| 5 | ecoRoute 的作用是什么？ | 执行 Incremental / Final ECO Routing，自动处理不完整或有违规的网络。 |
| 6 | setNanoRouteMode -routeWithEco true 后可执行什么？ | globalDetailRoute，执行 ECO 模式的增量布线。 |
| 7 | 为什么 ECO 前必须保存 Checkpoint？ | 便于回滚、比较和保证唯一成果不被破坏。 |
| 8 | 为什么不能只看 Setup WNS？ | 还要检查 Hold、DRV、DRC、Open Net、Area、Power 和 Congestion。 |
| 9 | DRC Marker 需要记录哪些信息？ | Violation Type、Layer、Net、Coordinate、Rule Name。 |
| 10 | Post-Route 优化后为什么要重新提取 RC？ | 物理 Wire / Via / Buffer 变化会改变寄生，旧 RC 不代表新数据库。 |
| 11 | 什么时候不应该重跑完整 routeDesign？ | 已有完整布线且只需局部 ECO 时，应评估 Incremental Route，避免不必要的大范围扰动。 |
| 12 | 什么样的结果才算 OptRoute 收敛？ | 目标问题修复，所有活动 Views 满足要求，无新增不可接受 DRC / Open，PPA 在预算内且结果可追溯。 |

:::pitfall 在唯一数据库上直接做 ECO，不先存备份
**现象**：想在已有布线结果上修几条路径，直接跑 `optDesign -postRoute`。改完发现时序反而变差了，想退回来——回不去了。

**事实**：ECO 类操作会**大量修改布线和单元**，很难逆向。一次失败就损失几小时甚至一整天的布线结果。

**正确做法**：
```tcl
# 动手前必存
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

:::quiz
OptRoute 和之前的 Route 是什么关系？| OptRoute 不是重布，而是在已布好的线基础上做局部优化：调驱动、局部重布受影响的 net、定向修 DRC 和时序。区别在于「精准下刀」——只动有问题的部分，不动已经好的。
optDesign -postRoute 和 incremental route 各自改什么？| optDesign -postRoute 做的是时序/DRC 优化（换驱动、插删 buffer、微调线），可能触发局部重布；incremental route 专门只对受影响的 net 重新布线（被改过的、有 open 的、拆过线的），不碰其它线。
为什么 ECO 前必须保存数据库和基线？| 因为 ECO 会大量修改布线和单元，很难逆向。失败一次就损失几小时成果。存了备份才能「每次从同一基线重试」，也才能对比改前改后是否真的变好。
DRC marker 的五个字段是什么？为什么要读懂它？| 类型、层、坐标、涉及对象、严重度。读懂才知道「该修哪条线、为什么错」，而不是盲目全修。不同类型的 DRC 修法完全不同（short 要拆线、spacing 要挪线、min area 要加 patch）。
为什么不能对全部 DRC 用统一策略批量修？| 因为不同 DRC 类型的成因和修法完全不同。用统一手段修，对某些类型完全无效（比如用挪线去修 min area），跑一轮还是那么多。要先按类型分组再分别处理。
修 setup 时为什么容易把 hold 弄坏？| 因为修 setup 的手段（换大驱动、降 VT）让数据到得更早，而 hold 最怕数据太早。所以每次修完必须复报 hold，hold 余量本来就紧时要先修 hold。
什么时候该用全量 routeDesign，什么时候不该？| 只在布线结果整体不可用时用（大面积绕不通、整体质量差）。剩少量 DRC 时不该用——全量会把整片拆了重来，作废之前的时序和手工修改，而且耗时几十倍。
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

### 十四、本课总结与阶段进度

- 理解 OptRoute 是布线后的优化阶段，不是单一命令。
- 掌握 Post-Route Setup / Hold / DRV 优化命令。
- 理解 optDesign -postRoute 内部的 RC、Delay 和 ECO Routing 行为。
- 掌握 ecoRoute 与 routeWithEco + globalDetailRoute 的增量布线入口。
- 能够根据 DRC Marker 定位局部问题并选择最小扰动修复。
- 能够同时检查 Setup / Hold、DRV、DRC、Open Net 和 QoR。
- 建立 ECO 前后 Checkpoint、报告和回滚流程。
- 能够对比优化前后的 WNS / TNS、面积、功耗、线长和违规数量。

**OptRoute 课时完成** 第 39 课 OptRoute（1 课时）完成。接下来按照课程目录进入 ChipFinish 的后续实操内容；前面第 38 课已先行讲解了 Chip Finishing 的主要概念，本课之后将继续结合真实数据库做最终收敛与交付练习。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Optimizing Timing：Performing PostRoute Optimization、PostRoute Setup / Hold、GigaOpt PostRoute Use Model，pp. 559–561。

2. Cadence Innovus User Guide, Product Version 19.11，ECOs and Interactive Design Editing—ECO Flows：Incremental Placement、Incremental / Final Route、ecoRoute，pp. 1282–1284。

3. Cadence Innovus User Guide, Product Version 19.11，Flows—Design Implementation Flow：PostRoute Optimization Command Sequences、PostRoute Debug，pp. 113–115。

4. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：globalDetailRoute、ecoRoute、Incremental Routing。

版本说明：用户实际软件为 Innovus 20.10。本课命令和 GUI 主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南；不同 20.10 补丁、UI 模式、NanoRoute 设置、PDK、MMMC 和项目 Flow 可能存在差异。执行前请用本机 man optDesign、man ecoRoute、man globalDetailRoute、man setNanoRouteMode、man timeDesign、man verify_drc、man verifyConnectivity 核对。

所有 Net / Cell 名称、时序数据、DRC 数量和 QoR 数据均为教学示例，不代表真实 40nm 项目结果。Post-Route ECO 必须在可恢复数据库副本上执行，并遵循项目 Timing / Physical ECO / Signoff 规范。
:::interview 面试题 · OptRoute
?OptRoute 和之前的 Route 是什么关系？| OptRoute 不是重布，而是在已布好的线基础上做局部优化：调驱动、局部重布受影响的 net、定向修 DRC 和时序。区别在于「精准下刀」，只动有问题的部分。| 追问：什么时候必须全量重布？答：布线结果整体不可用（大面积绕不通、整体质量差）时。
optDesign -postRoute 和 incremental route 各自改什么？| optDesign 做时序/DRC 优化（换驱动、插删 buffer、微调线），可能触发局部重布；incremental route 专门只对受影响的 net 重新布线，不碰其它线。| 追问：ECO 插了 buffer 之后该跑哪个？答：ecoroute 把新连接布出来，然后 incremental route 修周边。
为什么 ECO 前必须保存数据库和基线？| ECO 会大量修改布线和单元，很难逆向。失败一次就损失几小时成果。存了备份才能每次从同一基线重试，也才能对比改前改后是否真的变好。| 追问：为什么强调「同一基线」？答：在失败的结果上继续调，无法判断是参数起作用还是累积效应。
DRC marker 的五个字段是什么？| 类型、层、坐标、涉及对象、严重度。读懂才知道该修哪条线、为什么错，而不是盲目全修。| 追问：不同类型修法差异？答：short 要拆线、spacing 要挪线、min area 要加 patch、via enclosure 要加宽金属。
什么时候该用全量 routeDesign，什么时候不该？| 只在布线结果整体不可用时用。剩少量 DRC 时不该用——全量会把整片拆了重来，作废之前的时序和手工修改，耗时几十倍。| 追问：少量 DRC 怎么办？答：incremental route 或逐条定向修。
:::
