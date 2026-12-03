---
id: 03-65-innovus-lesson34
no: 66
stage: 3
title: 第 36 课时｜Detailed Route 详细布线实战
en: Lesson 34: Detailed Routing in Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Global Route 只规划 Net 经过哪些 GCell；Detailed Route 才把线落到具体 Metal Layer、Track 和 Via 上，并把各个 Pin 真正连接起来。
---

## 第 36 课时｜Detailed Route 详细布线实战 {#l36}

:::goal 能说清 Detailed Route 相比 Global Route 多做的那件事（把走廊变成具体 track 和 Via）；能解释 Pin Access 为什么会失败，以及它和 track 分配的关系；能说清 Iteration 0 和 Search & Repair 的区别（初次铺线 vs 反复修冲突）；能读懂 DRC 类型（short / spacing / notch / min area / via enclosure）分别是什么问题；能判断 DRC 该定向修还是回头改上游。
:::
:::scene Global Route 给了走廊，但版图上还一根线都没有。**Detailed Route 要真正落到「第几层、哪条 track、从哪儿打 Via」**。这一步最耗算力（几小时到几天），也最容易暴露出前面所有阶段积累的问题：pin 挤得接不进去、某片密度太高线走不动、macro 出线通道不够。这一课讲它怎么工作、以及 DRC 出来怎么处理。
:::

### 一、Detailed Route 是什么？

:::fig stage3-l34-1.png | 图 1：从 Global Route 到初始详细布线，再到多轮 Search & Repair。
:::

Global Route 只规划 Net 经过哪些 GCell；Detailed Route 才把线落到具体 Metal Layer、Track 和 Via 上，并把各个 Pin 真正连接起来。

| 阶段 | 主要工作 | 结果 |
|---|---|---|
| Global Route | 确定 Net 经过哪些 GCell / 区域 | Route Guide / Congestion |
| Detailed Route Iteration 0 | 按 Guide 建立初始 Wire / Via，不做 Search & Repair | droute0 数据库 |
| Search & Repair Iteration 1 | 第一次局部修复 Short / Spacing 等冲突 | droute1 数据库 |
| Search & Repair Iteration 2–19 | 扩大 Switch Box 搜索范围，继续修复 | droute19 数据库 |
| Default / Postroute | 更严格的修复与后续优化 | 最终 Detail Route 数据库 |

NanoRoute Detailed Router 会跟随 Global Route 规划，生成连接 Pin 的真实金属线。它在 Detailed Routing 中运行 Search-and-Repair，定位 Short / Spacing 违规，并重布受影响区域。

**关键理解** Detailed Route 的目标是完成互连，并尽可能消除 Short / Spacing 等违规；不是简单地把 Global Route 的线条照抄到版图。

### 二、开始 Detailed Route 之前：必须检查输入条件

如果 Global Route 有严重 Hotspot，或者 Pin / Track / LEF 本身存在问题，直接运行 Detailed Route 可能出现大量 Open Net 和 DRC。

| 检查项 | 具体内容 | 不通过时的处理 |
|---|---|---|
| Global Route | groute 数据库已保存，拥塞已评估 | 回到 Floorplan / Placement / Global Route |
| Track | DEF Track 与 Tech LEF 一致 | 检查 Track 定义，必要时 add_tracks |
| Pin Access | Pin Shape、Access Point、方向、Layer 合法 | 检查 LEF / Macro Pin / Cell Overlap |
| Blockage / PG | Pin 没有被 Blockage 或 PG Stripe 完全挡住 | 检查 PG Stripe、Routing Blockage、Macro Obstruction |
| Routing Layer | Bottom / Top Layer 允许连接目标 Pin | 按工艺层和项目 Flow 修正 |
| NDR / Via | 非默认规则和 Via Rule 可用 | 检查 NDR、Tech LEF、Via 定义 |
| Filler / Decap | 含金属 Obstruction 的 Filler 按 Flow 在初始布线前处理 | 按项目流程插入 / 检查 |

```tcl
# 保存 Global Route 输入数据库副本
saveDesign checkpoints/groute_before_detail.enc
# 检查 Track / Pin Access 的一部分问题
check_tracks
# DRC 基线示例
verify_drc -limit 1000000
```

**注意** check_tracks 只能诊断一部分 Track / Pin Access 问题，不代表所有 Open Net 都能自动定位。详细布线前应先确认 LEF / DEF / Tech LEF 与项目约束。

:::term Pin Access | 引脚接入
布线器要连到标准单元的引脚，必须找到能落 Via 的空间。如果引脚周围被别的线或单元挡住，就接不进去——这是 detailed route 最常见也最麻烦的失败原因。
:::

:::term Track Assignment | 轨道分配
把 Global Route 的走廊具体落到某一层的某条 track 上。这一步决定每根线走哪条「车道」，分配冲突会造成后续 spacing 违例。
:::

:::term Search and Repair | 搜索与修复
布线器的迭代修复机制：找到冲突（short/spacing），拆掉局部的线，重新走一遍，反复多轮。轮数越多结果越好，但耗时也越长。
:::

### 三、Pin Access：为什么 Router 找不到 Pin 的入口？

:::fig stage3-l34-2.png | 图 2：Pin 被 Blockage / PG Stripe 遮挡或没有对齐 Track，可能导致无法连接。
:::

Pin Access 可以理解成给建筑物找一个合法的大门。即使两条道路已经规划到 Cell 附近，如果 Pin 周围没有合法的进入位置，Router 仍然无法把线连接到 Pin。

#### 3.1 常见 Pin Access 根因

- Pin Shape 不是真实几何形状，LEF 使用了不合适的 Abstract / Block 表示。
- Pin 太深入 Blockage，Router 找不到可用 Access Point。
- Pin 没有对齐 Routing Track，能够接入的 Track 数量减少。
- Pin 被相邻金属层的 Power Stripe 挡住。
- Bottom / Top Routing Layer 限制过窄，无法通过 Via 到达 Pin Layer。
- 标准单元重叠、LEF Pin Geometry 或 Obstruction 定义错误。

#### 3.2 用 check_tracks 诊断

```tcl
# 诊断部分 Standard Cell Track / Pin Access 问题
check_tracks
```

Cadence 用户指南说明，check_tracks 可报告 Pin 太深入 Blockage、Pin 未与 Routing Track 对齐，以及 Pin 被相邻金属层 Power Stripe 遮挡等问题。

#### 3.3 M1 / M2 大量违规时怎么判断？

如果 Iteration 0 后 Metal1 / Metal2 出现大量违规，优先检查 Pin Access、Track 设置和 Cell Overlap，而不是直接反复增加 Search & Repair 轮数。

**工程判断** 大量低层 DRC 往往是输入几何或 Pin Access 问题；单纯增加 Router 迭代次数，不一定能解决根因。

### 四、Track Assignment：把粗略路线放到具体车道

:::fig stage3-l34-3.png | 图 3：Track Assignment 把 GCell 粗略路线映射到具体合法 Track。
:::

Global Route 规划 Net 大致经过哪些 GCell；Detailed Route 需要把 Net 分配到实际可用的 Metal Track，并通过 Via 完成跨层连接。

#### 4.1 Track Assignment 要解决什么？

- 确定每段 Wire 使用哪一个 Metal Layer。
- 把 Wire 放到符合 Track Grid 的位置。
- 避开相邻 Net、Blockage、PG Stripe 和 Macro Obstruction。
- 选择可用 Via，把不同 Metal Layer 的线连接起来。
- 避免形成 Short、Spacing、Via Enclosure 等几何违规。

#### 4.2 Track Assignment 失败的常见原因

| 现象 | 排查方向 |
|---|---|
| Net 无法落到 Track | Track Grid / DEF / Tech LEF |
| Pin 连接不上 | Pin Shape / Access Point / Pin Layer |
| Via 无法放置 | Via Rule / Via Enclosure / Layer Range |
| 通道里没有空位 | Congestion / Blockage / PG Stripe |
| 布线绕行严重 | Global Route Guide / NDR / Layer Constraint |

**版本说明** 本课用 Track Assignment 描述 Detailed Route 中将路径映射到真实 Track 的概念。Innovus 具体内部阶段和界面字段随版本 / Router Flow 变化，不要把教学图理解成一个独立、必须手动运行的命令。

### 五、第一步：执行 Detailed Route Iteration 0

Iteration 0 是初始详细布线。它会建立初始 Detailed Routing Database，但这一轮不执行 Search & Repair。

```tcl
# 先执行 Global Route
globalRoute
saveDesign groute
# Initial Detailed Route：Iteration 0
setNanoRouteMode -drouteEndIteration 0
detailRoute
# 保存初始详细布线结果
saveDesign droute0
```

#### 5.1 GUI 实际操作步骤

- 打开已完成 Global Route 的数据库。
- 确认 Congestion Map 和 Log 中的 Open Net / Track 警告已检查。
- 点击 Route → NanoRoute → Route。
- 在 NanoRoute 表单中选择 Detail Route。
- 将 Start Iteration 设置为 0。
- 将 End Iteration 设置为 0。
- 点击 OK，等待初始详细布线完成。
- 保存数据库为 droute0。
- 检查 Log 中的 DRC Summary、Open Net Warning 和 Wire / Via 统计。

Iteration 0 不执行 Search & Repair，所以出现初始 DRC 并不意外；这一步主要建立真实布线几何并暴露 Pin Access / Track / Via 等问题。

**不要误用** 不要把 Iteration 0 当成最终布线完成，也不要因为这一步有违规就直接判定整个 Flow 失败。先分类、定位，再进入 Search & Repair。

### 六、第二步：Search & Repair——让 Router 反复找冲突、重走局部线路

:::fig stage3-l34-4.png | 图 4：从较小 Switch Box 开始，逐步扩大搜索区域修复冲突。
:::

Search & Repair 会寻找短路、间距违规等问题，并在局部区域内重新布线。随着迭代增加，Switch Box 搜索区域逐步扩大。

#### 6.1 第一次 Search & Repair：Iteration 1

```tcl
# 只跑第 0~1 轮：先确保线铺满，不做深度修复
setNanoRouteMode -drouteEndIteration 1
detailRoute
saveDesign droute1
```

这一阶段主要进行第一次局部修改，不会重新执行 Global Route 或初始 Detailed Route。完成后保存 droute1，检查 DRC Summary 和图形标记。

#### 6.2 后续 Search & Repair：Iteration 2–19

```tcl
# 跑到第 19 轮：给布线器足够轮次做 Search & Repair
setNanoRouteMode -drouteEndIteration 19
detailRoute
saveDesign droute19
```

这一阶段继续进行 Search & Repair。随着每轮迭代增加，Switch Box 逐步扩大，Router 可以在更大的局部区域内重新布线。

#### 6.3 Default / Postroute Optimization

```tcl
# 恢复默认结束迭代，执行后续 Postroute 优化 / 额外修复
setNanoRouteMode -drouteEndIteration default
detailRoute
saveDesign droute
```

| 阶段 | 主要作用 | 建议保存点 |
|---|---|---|
| Iteration 0 | 初始详细布线，不做 Search & Repair | droute0 |
| Iteration 1 | 第一次局部 Search & Repair | droute1 |
| Iteration 2–19 | 逐步扩大局部搜索范围 | droute19 |
| Default | 后续 Postroute Optimization 和额外修复 | droute |

**迭代观察** 每个阶段完成后都要看 DRC 数量、Open Net、拥塞和违规分布。不能只看 Router 是否跑完。

### 七、常见 DRC：Router 到底在修复什么？

:::fig stage3-l34-5.png | 图 5：Short、Spacing、Notch / Min Area、Via Enclosure 的教学示意。
:::

| DRC 类型 | 通俗理解 | 常见原因 |
|---|---|---|
| Short | 两条不同 Net 金属碰到一起 | 布线交叉、Via 连接错误、局部绕线冲突 |
| Spacing / MetSpc | 两条金属间距太小 | Wire 太近、NDR 间距不足 |
| Notch | 金属形状形成过窄凹口 | 复杂绕线、Jog、形状拼接 |
| Min Area / Mar | 金属面积不足 | 短小金属段、局部切割 |
| EOL / EolOpp | 金属端点附近间距不满足规则 | 端点太靠近其他金属 |
| NdrSpc | 不满足 Non-Default Rule 的间距 | 宽线 / Shield / NDR 规则未满足 |
| Via / Enclosure | Via Cut 或周围金属包围不符合规则 | Via 位置、Enclosure、层间规则 |

#### 7.1 Log 中的 DRC Summary

NanoRoute 在 Detailed Route 每一轮后都会把违规摘要写入 Log。应按 Layer 和 Type 查看，不要只看一个 Total DRC 数字。

```tcl
# 完成布线后运行几何 DRC 检查
verify_drc -limit 1000000
```

verify_drc 会根据 LEF / Tech LEF 规则检查 Width、Spacing、Geometry 等违规，并在数据库中生成 Violation Marker。正式签核还要遵循项目指定的 Foundry / Signoff DRC Deck。

**关键区别** Router Log 中的 DRC Summary 和独立 verify_drc 检查不是完全相同的观察口径。需要结合两者以及项目 Signoff 流程判断。

### 八、Open Net：为什么有些 Net 没有真正连接起来？

:::fig stage3-l34-6.png | 图 6：从 Open Net Warning 追查 Track、Pin、LEF、PG 等根因。
:::

如果 Router 无法完成某条 Net 的连接，就会在 Innovus Log 中生成 Open Net Warning，并把该 Net 标记为 Open。

#### 8.1 常见根因

- Pin Modeling 或 Pin Shape 定义不正确。
- Routing Track 定义错误或 Pin 未对齐 Track。
- Floorplan / Blockage / PG Stripe 阻挡 Pin Access。
- setNanoRouteMode 参数之间发生冲突。
- LEF / DEF / Tech LEF 库信息不一致。
- Global Route 前缺少 Power / Ground Routing，导致相关连接问题。

#### 8.2 排查命令

```tcl
# 检查部分 Track / Pin Access 问题
check_tracks
# 检查设计连通性：Open / Unconnected / Loop / Partial Routing
verifyConnectivity
```

#### 8.3 正确排查顺序

- 从 Log 中记录 Open Net 名称和失败区域坐标。
- 运行 check_tracks，查看 Pin / Track / Blockage 问题。
- 在 Layout View 中高亮 Open Net 和相关 Pin。
- 检查 LEF Pin Shape、Obstruction、Cell Overlap 和 PG Stripe。
- 检查 Routing Layer Range、Via Rule 和 NanoRoute Mode 冲突。
- 修正根因后，重新运行 Global Route 和 Detailed Route。
- 运行 verifyConnectivity，确认 Open / Unconnected / Partial Routing 问题已解决。

**不要只重复跑 Router** 如果根因是 Pin Access 或 LEF / DEF 数据错误，重复增加 Search & Repair 轮数不会从根本上修复。

### 九、Via 插入与 Multi-Cut Via：提高连接可靠性

:::fig stage3-l34-7.png | 图 7：Single-Cut 与 Multi-Cut Via 的示意比较。
:::

Via 用来连接不同 Metal Layer。Single-Cut Via 只有一个 Cut；Multi-Cut Via 有多个 Cut，在满足工艺规则时可以增加连接冗余和制造可靠性。

#### 9.1 在 Detailed Route 中提高 Multi-Cut Via Effort

```tcl
# 示例：medium 或 high
# 必须确认 Tech LEF / Via Rule 中有合法 Multi-Cut Via
setNanoRouteMode -drouteUseMultiCutViaEffort medium
detailRoute
```

Cadence 19.11 用户指南给出的并行布线与 Multi-Cut Via 插入示例，使用 medium 或 high effort。具体可用值和 20.10 补丁行为请以本机 man 为准。

#### 9.2 Post-Route Via Optimization

Post-Route Via Optimization 是另一个阶段。它可以把 Single-Cut Via 替换为 Multi-Cut Via 或 Fat Via，但执行前必须满足条件：

- 设计已经完成 Global Route 和 Detailed Route。
- 数据库没有 DRC Violations。
- LEF / Tech LEF 中定义或自动生成了合法的 Double-Cut / Fat Via。
- 如果布线被删除或修改，需要先重新布线，再做 Via Optimization。

```tcl
# Post-Route Via Swap 示例
setNanoRouteMode -droutePostRouteSwapVia multiCut
routeDesign -viaOpt
```

**不要混淆两个阶段** Detailed Route 中的 Multi-Cut Via Effort 与完整布线后的 Post-Route Via Swap 不同。后者要求设计已经完整布线并且 DRC-clean。

### 十、怎样判断 Detailed Route 正在收敛？

:::fig stage3-l34-8.png | 图 8：示意 DRC / Open Net 随 Search & Repair 迭代逐步下降；不是工具保证。
:::

真正的收敛不是 Router 跑完，而是违规数量和严重程度持续下降，且没有新的 Open Net 或其他问题。

| 观察项 | 健康趋势 | 需要调查的信号 |
|---|---|---|
| DRC Total | 总体下降 | 多轮不降或反复上升 |
| Short / Spacing | 逐步减少 | 某一类始终大量存在 |
| Open Net | 逐步清零 | 固定 Net 反复无法连接 |
| Layer Distribution | 违规不再集中爆发 | 某一层持续异常 |
| Congestion | 局部热点逐渐缓解 | 固定 Macro Channel 持续拥塞 |
| Wire / Via | 数量变化合理 | Via / Wire 异常增长或大量绕行 |

Cadence 用户指南指出，如果 Search & Repair 后仍有大量违规（例如超过 1,000 条）或违规分布明显不均衡，可能仍存在设计数据问题或严重拥塞。这个数字是手册中的排查提示，不是所有项目的通用通过阈值。

**正确判断** 必须看违规类型、分布、Open Net 和项目验收目标。不能只用 DRC Total 判断可否进入 Post-Route Optimization。

### 十一、真实 Innovus 20.10 GUI：Detailed Route 操作步骤

:::fig stage3-l34-9.png | 图 9：使用你之前提供的真实 Innovus 20.10 主界面截图标注 Route 菜单。原始画布显示 Not in Memory。
:::

#### 11.1 Iteration 0 实际操作

- 启动 Innovus 20.10。
- 恢复已经完成 Global Route 的 groute 数据库副本。
- 确认设计已载入，底部不再显示 Not in Memory。
- 点击 Route → NanoRoute → Route。
- 在 NanoRoute 表单中选择 Detail Route。
- Start Iteration 填 0，End Iteration 填 0。
- 点击 OK，执行初始 Detailed Route。
- 保存数据库为 droute0。
- 检查 Log 中的 DRC Summary 和 Open Net Warning。

#### 11.2 Search & Repair 实际操作

- 重新打开 Route → NanoRoute → Route。
- 选择 Detail Route。
- Start Iteration 填 1，End Iteration 填 1。
- 点击 OK，完成第一次 Search & Repair。
- 保存数据库为 droute1，并检查违规变化。
- 再次打开 NanoRoute 表单。
- Start Iteration 填 2，End Iteration 填 19。
- 点击 OK，执行后续 Search & Repair。
- 保存数据库为 droute19，并检查 Congestion / DRC 分布。
- 最后将 End Iteration 恢复为 default，执行后续 Postroute 优化 / 修复，并保存 droute。

你的真实截图没有载入设计，也没有打开 NanoRoute 表单，因此只标注了真实 Route 菜单位置。表单字段名称和布局可能因 Innovus 20.10 补丁和 UI 模式略有差异。

### 十二、完整 Tcl：Detailed Route 分阶段布线模板

本模板使用 Innovus 19.11 Legacy Tcl 手册中的分阶段写法。你的 Innovus 20.10 安装版本应先通过本机 man 核对参数。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Detailed Route / Search & Repair Teaching Template
# Verify with local man and project flow before execution.
# =========================================================
set run_id "detail_route_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save Global Route input
saveDesign "$chk_dir/groute_before_detail.enc"
# 2. Check Track / Pin Access
check_tracks
# 3. Initial Detailed Route: Iteration 0
setNanoRouteMode -drouteEndIteration 0
detailRoute
saveDesign "$chk_dir/droute0.enc"
# 4. First Search & Repair: Iteration 1
setNanoRouteMode -drouteEndIteration 1
detailRoute
saveDesign "$chk_dir/droute1.enc"
# 5. Further Search & Repair: Iterations 2 to 19
setNanoRouteMode -drouteEndIteration 19
detailRoute
saveDesign "$chk_dir/droute19.enc"
# 6. Default / Postroute optimization
setNanoRouteMode -drouteEndIteration default
detailRoute
saveDesign "$chk_dir/droute_final.enc"
# 7. Connectivity and DRC verification
verifyConnectivity
verify_drc -limit 1000000
puts "DETAILED ROUTE FLOW FINISHED: $run_id"
```

**重要** Iteration 0 / 1 / 2–19 / default 的分阶段命令是教学与 Debug 观察流程。项目推荐 Flow 可能使用 routeDesign 或 globalDetailRoute Supercommand；不要在同一数据库中不加判断地重复运行两套完整布线流程。

:::lab 上机练一遍
1. 恢复 groute 数据库，记录 Top、Run ID、Innovus 20.10 版本。
2. 保存 groute_before_detail.enc。
3. 运行 check_tracks，记录 Pin / Track / Blockage 相关问题。
4. 运行 verify_drc，记录布线前 DRC 基线。
5. 执行 Iteration 0 初始 Detailed Route，并保存 droute0。
6. 检查 Log 中 Metal1 / Metal2 是否出现大量违规。
7. 选择一个 Pin Access 问题，检查 LEF Shape、Track Alignment 和 PG Stripe。
8. 执行 Iteration 1 Search & Repair，保存 droute1。
9. 记录 Iteration 1 前后的 DRC Total / Short / Spacing / Open Net。
10. 执行 Iteration 2–19 Search & Repair，保存 droute19。
11. 观察 Switch Box 搜索范围逐步扩大时，违规分布如何变化。
12. 检查一条 Open Net，运行 check_tracks 和 verifyConnectivity。
13. 检查 Single-Cut / Multi-Cut Via 选择是否符合项目工艺规则。
14. 确认 DRC-clean 后，再评估 Post-Route Via Optimization。
15. 执行最终 verify_drc 和 verifyConnectivity。
16. 比较各阶段 DRC / Open Net / Wire / Via 统计。
17. 保存最终数据库、Log、DRC 报告、Connectivity 报告和分析结论。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Iteration 0 的作用是什么？ | 建立初始详细布线数据库，不做 Search & Repair。 |
| 2 | Iteration 1 的作用是什么？ | 第一次局部 Search & Repair。 |
| 3 | 为什么 Iteration 2–19 的搜索范围会逐步扩大？ | Switch Box 随迭代扩大，以便在更大局部区域修复冲突。 |
| 4 | M1 / M2 大量违规优先检查什么？ | Pin Access、Track 设置、Cell Overlap、LEF Pin Shape。 |
| 5 | check_tracks 能检查什么？ | 部分 Pin 太深入 Blockage、Track 未对齐、PG Stripe 遮挡等问题。 |
| 6 | verifyConnectivity 检查什么？ | Open、Unconnected Wire、Loop、Partial Routing 等连通性问题。 |
| 7 | Short 和 Spacing 有什么区别？ | Short 是不同 Net 发生电气连接；Spacing 是金属间距不足。 |
| 8 | Multi-Cut Via 有什么作用？ | 增加连接冗余和制造可靠性，但必须满足工艺规则。 |
| 9 | Post-Route Via Optimization 前必须满足什么？ | Global / Detailed Route 完成且 DRC-clean，并有合法 Via 定义。 |
| 10 | DRC Total 多轮不下降说明什么？ | 可能有数据问题、Pin Access 问题或拥塞，需要定位根因。 |
| 11 | Global Route 成功是否等于 Detailed Route DRC-clean？ | 不是；详细布线还要解决实际几何冲突。 |
| 12 | 最终布线至少要检查哪些内容？ | DRC、Connectivity、Open Net、Timing、Via / Wire 统计和项目签核要求。 |

:::pitfall 以为 DRC 都是布线器的问题，直接加重试次数
**现象**：DRC 有 800 个，把 iteration 次数从默认提到 50，希望「多试几次就好了」。

**事实**：iteration 只能解决**局部路径冲突**。如果 DRC 的根因是 pin access 失败（引脚被挡住）、密度过高、或 macro 通道不够，加多少轮都修不掉。

**判断方法**：看 DRC 的类型和分布：

| 现象 | 说明 | 正确做法 |
|---|---|---|
| DRC 集中在少数几个 macro 周围 | pin access 问题 | 改 macro halo / 调整朝向 |
| DRC 散布全片、密度高的区域 | 密度问题 | 回 place 降密度 |
| DRC 集中在某条边界 | 边界绕线和 port 打架 | 打 blockage 或调 port |
| DRC 是零散的、各处都有几个 | 局部冲突 | **这时加 iteration 才有效** |

**后果**：盲目加 iteration，跑了一整天 DRC 还是那么多，白费算力。
:::

:::pitfall Pin Access 失败时去改布线参数
**现象**：大量 pin access 错误，反复调 `setNanoRouteMode` 的各种参数。

**事实**：pin access 失败的根因几乎都在**物理布局**，不在布线参数：

| 原因 | 怎么修 |
|---|---|
| 引脚周围被别的 stdcell 挡住 | 加 cell padding 或局部降密度 |
| 引脚上方被 macro 或 PG 压住 | 调 macro 位置或 halo |
| 引脚所在层被 blockage 封住 | 检查并删除多余 blockage |
| 单元本身 pin 密度太高（小单元多） | 换单元或降局部密度 |

**后果**：改布线参数是治标，跑完还是失败；只有改布局才是治本。

**记住**：**pin access 是布局问题，不是布线问题。**
:::

:::pitfall short 和 open 一起修，不分主次
**现象**：报告显示 200 个 short、50 个 open，同时去修。

**事实**：**open 优先**。open 是「该连的没连上」，逻辑直接断掉；short 是「不该连的连上了」，可能短路但也可能只是相邻拥挤。

**后果**：先修 short 可能占掉空间，让 open 更难连；而且 open 是功能问题，优先级本来更高。

**正确顺序**：先修 open（保证连通性）→ 再修 short（保证不短路）→ 最后修 spacing 等细节 DRC。
:::

:::pitfall 不保存中间 checkpoint，直接跑满所有 iteration
**现象**：一次跑 20 轮，跑了两天，结果发现某个参数配错，全部重来。

**事实**：iterative 布线耗时长，中间结果也有价值。

**做法**：
- Iteration 0 完成就存一版（这是「已铺满线」的基线）；
- 每 3~5 轮存一次；
- 发现结果不再改善就停（继续跑是浪费）。

**好处**：参数错了可以退回重来；也可以对比不同轮数的效果。
:::

:::quiz
Detailed Route 相比 Global Route 多做的那件事是什么？| Global Route 只规划「大概走哪条走廊」（GCell 级），Detailed Route 要落成真实金属：选具体哪一层、哪条 track、从哪儿打 Via。它还要保证满足所有 DRC 规则和 pin access。
Pin Access 失败的常见原因是什么？为什么改布线参数没用？| 常见原因是引脚周围被 stdcell 挡住、上方被 macro 或 PG 压住、所在层被 blockage 封住、或单元 pin 密度太高。这些都是**布局问题**，改布线参数是治标，只有调整布局（加 padding、降密度、调 macro、删 blockage）才治本。
Iteration 0 和 Search & Repair 的区别是什么？| Iteration 0 是初次铺线，把所有 net 按 guide 布出来，结果必然有很多冲突；Search & Repair 是后续迭代，逐个找冲突、拆掉局部重走，反复多轮。前者保证「有路」，后者负责「修好」。
DRC 什么时候该加 iteration，什么时候不该？| 当 DRC 是零散分布、各处都有几个时，是局部路径冲突，加 iteration 有效。当 DRC 集中在 macro 周围（pin access）、或散布在高密度区（密度问题）、或集中在边界（绕线打架）时，加多少轮都没用，必须回上游改布局。
short 和 open 应该先修哪个？为什么？| 先修 open。open 是「该连的没连上」，逻辑直接断开，是功能问题；short 是「不该连的连上了」。先修 short 会占掉空间让 open 更难连，而且 open 优先级本来就更高。
为什么建议 Iteration 0 完成后就保存 checkpoint？| 因为 iterative 布线耗时长，Iteration 0 是「已铺满线」的基线，后续修复都基于它。存了它可以：参数错了退回重来、对比不同轮数的效果、避免全部重跑。
怎么判断 DRC 该定向修还是回上游改？| 看分布：集中在几处（macro 周围、某条边界）→ 定向修或局部调整；散布全片且在密度高的区域 → 回上游降密度；零散各处都有几个 → 加 iteration 让它自己修。
:::

:::check
- 能说清 detailed route 相比 global route 多做的工作
- 能列出 pin access 失败的四种原因，并知道这属于布局问题
- 能区分 Iteration 0（铺满）与 Search & Repair（修好）
- 能读懂 short / spacing / notch / min area / via enclosure 各是什么
- 知道 open 优先于 short 修
- 能根据 DRC 分布判断该加轮次还是回上游
- 会保存 Iteration 0 和中间的 checkpoint
:::

### 十四、本课总结与下一课

- 理解 Detailed Route 如何把 Global Route Guide 转换为真实 Wire / Via。
- 掌握 Pin Access / Track Assignment 的关键概念。
- 能够执行 Iteration 0 初始详细布线。
- 理解 Search & Repair Iteration 1 和 Iteration 2–19 的区别。
- 能够识别 Short、Spacing、Notch、Min Area、Via Enclosure 等常见 DRC。
- 能够使用 check_tracks / verifyConnectivity 排查 Open Net。
- 理解 Multi-Cut Via 与 Post-Route Via Optimization 的条件。
- 能够保存分阶段 Checkpoint 并判断 Detailed Route 收敛情况。

下一课：Route 第 3 / 4 课时 第三十五讲：Post-Route Optimization 实战——RC Extraction、Timing-Driven Routing、SI / Crosstalk、Antenna Repair、Via / Wire Optimization 与 Post-Route Setup / Hold 修复。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Using the NanoRoute Router：Detailed Routing、Initial Detailed Routing、Search and Repair，pp. 596–607。

2. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：Resolving Open Nets、check_tracks、Evaluating Violations，pp. 611–620。

3. Cadence Innovus User Guide, Product Version 19.11，Using the NanoRoute Router：Concurrent Routing and Multi-Cut Via Insertion、Postroute Via Optimization，pp. 626–627。

4. Cadence Innovus User Guide, Product Version 19.11，Verification Capabilities：Verifying Connectivity、Verifying DRC，pp. 1193–1202。

版本说明：用户实际软件为 Innovus 20.10。本课命令和 GUI 主要依据公开的 Innovus 19.11 Legacy Tcl 用户指南；不同 20.10 补丁、UI 模式、NanoRoute 参数和项目脚本可能存在差异。执行前请用本机 man detailRoute、man setNanoRouteMode、man check_tracks、man verifyConnectivity、man verify_drc、man routeDesign 核对。

所有 Net 名称、Cell 名称、Layer / Via 规则、DRC 数量和布线结果均为教学示例，不代表用户真实设计。正式 DRC / LVS / Antenna / Timing Signoff 必须遵循项目和 Foundry 规则。
:::interview 面试题 · Detailed Route
?Detailed Route 相比 Global Route 多做的那件事是什么？| Global Route 只规划「大概走哪条走廊」（GCell 级），Detailed Route 要落成真实金属：选具体哪一层、哪条 track、从哪儿打 Via，并保证满足所有 DRC 和 pin access。| 追问：哪一步最耗时？答：Search & Repair 迭代，每轮都要拆线重走。
Pin Access 失败的常见原因？为什么改布线参数没用？| 常见原因：引脚周围被 stdcell 挡住、上方被 macro 或 PG 压住、所在层被 blockage 封住、单元 pin 密度太高。这些都是布局问题，改布线参数是治标。| 追问：正确修法？答：加 cell padding、局部降密度、调 macro 位置、删多余 blockage。
Iteration 0 和 Search & Repair 的区别？| Iteration 0 是初次铺线，把所有 net 按 guide 布出来，结果必然有很多冲突；Search & Repair 是后续迭代，逐个找冲突、拆掉局部重走，反复多轮。前者保证「有路」，后者负责「修好」。| 追问：轮数越多越好吗？答：收敛后就停，继续跑是浪费算力；要看 DRC 数量变化曲线。
DRC 什么时候该加 iteration，什么时候不该？| 零散分布、各处几个 → 局部冲突，加轮次有效。集中在 macro 周围（pin access）、散布高密度区（密度问题）、集中在边界（绕线打架）→ 加多少轮都没用，要回上游改布局。| 追问：怎么快速判断？答：看 DRC 的空间分布，聚集就是结构问题，零散才是局部冲突。
short 和 open 应该先修哪个？为什么？| 先修 open。open 是「该连的没连上」，逻辑直接断开，是功能问题；short 是「不该连的连上了」。先修 short 会占掉空间让 open 更难连。| 追问：修的顺序全貌？答：open → short → spacing 等细节 DRC。
:::
