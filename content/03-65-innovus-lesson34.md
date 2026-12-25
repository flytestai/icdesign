---
id: 03-65-innovus-lesson34
no: 68
stage: 3
title: 第 36 课时｜Detailed Route 详细布线实战
en: Lesson 34: Detailed Routing in Practice
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Global Route 只规划 Net 经过哪些 GCell；Detailed Route 才把线落到具体 Metal Layer、Track 和 Via 上，并把各个 Pin 真正连接起来。
---

## 第 36 课时｜Detailed Route 详细布线实战 {#l36}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：Detailed Route。
- 交付：一个 Pin Access、Open 或 DRC marker 的前后结果。
- 跟做范围：固定一次局部修复；不要平行修改三处。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**07 段第 44–51 与 70–71 行**　在 Detail Route 结果里选一只 Pin，核对合法轨道、层转换和 Via 位置。Timing/SI/Litho/天线选项开启后，从日志验证实际应用和几何结果。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-route)
:::

:::scene 大路明明通了，为什么最后一个引脚还是接不上？
详细布线要把每根线落在具体轨道上，接入引脚时还要放得下过孔。没接通叫开路，线或孔的形状、间距不合规则属于几何违规。两类问题要分别检查。
:::

:::goal 从一个未接通引脚出发，检查接入点、过孔空间和相邻金属。
:::

### 一、Detailed Route 是什么？

> **一句话说清这一课**：全局布线只定了「大概走哪」，这一课让工具**真正在每条轨道上画线、打过孔**——这就是 Detailed Route。它会反复「先铺一遍 → 找冲突 → 重走」，把 DRC、open 一点点磨掉。

打个比方：全局布线是「导航规划大概路线」，详细布线是**真正把车开进每条车道**——车多道窄，难免刮蹭（DRC），于是要不断挪车、绕行、重停（Search & Repair），直到全部停进合法车位。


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
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/groute_before_detail.enc
# 检查 Track / Pin Access 的一部分问题
# 检查已建立的布线轨道。
check_tracks
# DRC 基线示例
# 按当前几何规则检查实际版图。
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

**先看例子**　一根线已经走到引脚旁边，两者却在不同层。如果唯一能放过孔的位置会碰到旁边的电源线，俯视图上再近也连不上。先找合法换层点。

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
# 检查已建立的布线轨道。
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

**跟做提示**　先保留布线前数据库，执行详细布线并保存首次连通性和规则检查结果。定位同一引脚，逐层显示线、孔和阻挡，再看搜索修复后原开路消失没有、周围有无新增短路。

Iteration 0 是初始详细布线。它会建立初始 Detailed Routing Database，但这一轮不执行 Search & Repair。

```tcl
# 先执行 Global Route
# 按实际层和资源进行全局布线规划。
globalRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign groute
# Initial Detailed Route：Iteration 0
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 0
# 生成满足规则的详细布线图形。
detailRoute
# 保存初始详细布线结果
# 保存数据库快照与恢复所需的配套数据。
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
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 1
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign droute1
```

这一阶段主要进行第一次局部修改，不会重新执行 Global Route 或初始 Detailed Route。完成后保存 droute1，检查 DRC Summary 和图形标记。

#### 6.2 后续 Search & Repair：Iteration 2–19

```tcl
# 跑到第 19 轮：给布线器足够轮次做 Search & Repair
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 19
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign droute19
```

这一阶段继续进行 Search & Repair。随着每轮迭代增加，Switch Box 逐步扩大，Router 可以在更大的局部区域内重新布线。

#### 6.3 Default / Postroute Optimization

```tcl
# 恢复默认结束迭代，执行后续 Postroute 优化 / 额外修复
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration default
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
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
# 按当前几何规则检查实际版图。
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
# 检查已建立的布线轨道。
check_tracks
# 检查设计连通性：Open / Unconnected / Loop / Partial Routing
# 核对选定网范围内的电气连通性。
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
# 配置 Via 相关路由策略。
setNanoRouteMode -drouteUseMultiCutViaEffort medium
# 生成满足规则的详细布线图形。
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
# 配置 Via 相关路由策略。
setNanoRouteMode -droutePostRouteSwapVia multiCut
# 启动组合布线或执行指定的路由操作。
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

:::fig stage3-l34-9.png | 图 9：使用 Innovus 20.10 主界面截图标注 Route 菜单。原始画布显示 Not in Memory。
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
# 将本行指定的值保存到变量 run_id。
set run_id "detail_route_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save Global Route input
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/groute_before_detail.enc"
# 2. Check Track / Pin Access
# 检查已建立的布线轨道。
check_tracks
# 3. Initial Detailed Route: Iteration 0
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 0
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/droute0.enc"
# 4. First Search & Repair: Iteration 1
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 1
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/droute1.enc"
# 5. Further Search & Repair: Iterations 2 to 19
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration 19
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/droute19.enc"
# 6. Default / Postroute optimization
# 配置布线器对时序、串扰、天线或特定规则的处理方式。
setNanoRouteMode -drouteEndIteration default
# 生成满足规则的详细布线图形。
detailRoute
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/droute_final.enc"
# 7. Connectivity and DRC verification
# 核对选定网范围内的电气连通性。
verifyConnectivity
# 按当前几何规则检查实际版图。
verify_drc -limit 1000000
# 打印所示变量、提示或查询结果，供练习时核对。
puts "DETAILED ROUTE FLOW FINISHED: $run_id"
```

**重要** Iteration 0 / 1 / 2–19 / default 的分阶段命令是教学与 Debug 观察流程。项目推荐 Flow 可能使用 routeDesign 或 globalDetailRoute Supercommand；不要在同一数据库中不加判断地重复运行两套完整布线流程。

**实机对照 ·** 从违规树选一条间距问题。保存规则、对象与坐标后再放大到版图。

:::fig stage3-lab-aust-violation-browser.png | AUST 的真实 Violation Browser。①展开 Geometry 下的规则树。②在 Violation 列表选一条。③读取 Description/BBox。④启用 Auto Zoom 回到版图。图中展示 Metal Short。
17,31
70,39
26,56
12,76
:::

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
几何检查清零，为什么还要看连通报告？|少一段线可能没有碰到任何相邻金属，却让两个本该相连的端点断开。两份报告回答不同问题。
Detailed Route 的 Iteration 0 和 Search & Repair 分别做什么？|Iteration 0 先按全局引导铺第一遍线，Search & Repair 再反复找冲突、拆线重走，逐步消 DRC。
为什么 Router 有时找不到 Pin 的入口（Pin Access 问题）？|Pin 形状小、被邻近线或阻挡包住、Via 放不下或层对不上，都会导致入口被堵。
Multi-Cut Via 是什么，为什么用它？|同一连接打多个并联过孔（多孔），降低接触电阻、提高可靠性，但要满足间距和包围规则。
怎样判断 Detailed Route 在收敛？|看 DRC 数、open 数、迭代次数随轮次是否下降并趋于稳定，若不再下降就要找根因而不是继续加迭代。
Detailed Route 跑了很多轮 DRC 仍不降，怎么办？|停下来查根因：局部拥塞、pin access 被堵、NDR/blockage 冲突或 floorplan 通道太窄，而不是盲目加迭代。
什么是 open net？常见原因有哪些？|该连的线没连上；常见于 pin access 失败、被阻挡切断、层/Via 规则不允许或布线器放弃该网。
为什么详细布线前要检查输入条件？|数据库不干净（未合法化、时钟未布、约束缺失）会让布线器在错的基础上画线，白跑还难查。
Track Assignment 这一步是干什么的？|把全局布线的粗略路线分配到具体的金属轨道上，给详细布线一个更好的起点。
:::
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
