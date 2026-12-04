---
id: 03-54-innovus-lesson23
no: 57
stage: 3
title: 第 25 课时｜Post-CTS Placement 优化与拥塞分析
en: Lesson 23: Post-CTS Placement and Congestion Analysis
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课我们已经学习了 Max Transition、Max Capacitance、Max Fanout，以及 optDesign -postCTS -drv。
---

## 第 25 课时｜Post-CTS Placement 优化与拥塞分析 {#l25}

:::goal 能解释 CTS 之后为什么还要再动布局（插了成千上万个 clock buffer，密度和拥塞都变了）；能说出 clock buffer 分布不均会造成什么后果（局部密度爆掉、skew 变差）；会看 clock buffer 的物理分布而不是只看数量；能识别局部拥塞热点并判断该局部处理还是回上游改；能解释 clock 布线和 PG stripe 之间的资源冲突，以及怎么协调；能列出进 detailed route 前的物理质量验收项。
:::
:::scene CTS 往版图里插了成千上万个 clock buffer——这些新单元会打破你之前精心调好的布局。**密度分布变了、拥塞位置变了、原本宽松的区域可能突然爆掉。** 所以 CTS 之后必须再动一次布局：把挤的地方疏开、把 clock buffer 和 macro 的关系理顺、把拥塞热点提前处理掉。这一课就是 CTS 到 route 之间的最后一次「整理房间」。
:::

### 一、为什么 CTS 后还要做 Placement 优化？

:::fig stage3-l23-1.png | 图 1：Post-CTS 需要同时检查 Clock Buffer、标准单元、Macro Channel 和 PG 资源。
:::

上一课我们已经学习了 Max Transition、Max Capacitance、Max Fanout，以及 optDesign -postCTS -drv。

但是，电气 DRV 全部通过，不代表版图就一定适合继续布线。CTS 完成后会新增 Clock Buffer，Hold / DRV 优化也可能新增数据路径 Buffer 或 Delay Cell。

这些新单元必须有合法的物理位置。如果某个区域已经很拥挤，新增单元可能导致：

- 单元之间没有足够空隙。
- 局部布线通道被占用。
- Macro 周围的通道变窄。
- 后续信号线绕行。
- 数据路径延迟增加。
- Detailed Routing 出现大量困难。

#### 1.1 Post-CTS 物理优化的目标

| 检查内容 | 目标 |
|---|---|
| Placement Legalization | 单元位置合法，没有重叠 |
| Placement Density | 局部标准单元密度合理 |
| Clock Buffer Distribution | 时钟 Buffer 分布没有明显物理异常 |
| Congestion | 水平和垂直布线资源足够 |
| Macro Channel | Macro 之间有足够布线空间 |
| Timing | 物理调整没有破坏 Setup / Hold |
| PG Resource | 时钟布线与电源网络资源协调 |

Cadence Innovus User Guide 19.11 将 Placement、CTS、Routing 和时序优化视为需要反复收敛的整体流程。

:::term Clock Buffer Distribution | 时钟缓冲器分布
clock buffer 在版图上的物理散布情况。判断标准不是「总数够不够」，而是「有没有集中在某一片」。集中会导致局部密度过高、散热不均、以及到各 sink 的延迟差异大。
:::

:::term PG Stripe Conflict | 电源条带冲突
clock 线和 PG stripe 抢同一条高层轨道的情况。两者都用高层金属、都需要宽线，冲突时只能二选一或错位，需要提前规划层和位置。
:::

### 二、Placement Density 与 Congestion 有什么区别？

:::fig stage3-l23-2.png | 图 2：左侧是单元占地密度，右侧是路由资源拥塞；两者不是同一个指标。
:::

这两个概念一定要分清。

#### 2.1 Placement Density：单元摆放密度

假设某个区域有 100 个单位面积，其中标准单元占据 70 个单位面积：

Density = 70 / 100 = 70%

这表示该区域的标准单元摆放密度为 70%。

#### 2.2 Congestion：布线拥塞

Congestion 不是看单元占了多少面积，而是看：想从这个区域经过的网络数量，是否超过该区域能够提供的布线轨道数量。

例如某个 GCell 有 100 条可用 Routing Track，设计中的网络需要经过 120 条 Track：

Overflow = 120 - 100 = 20 tracks

这表示这个 GCell 需要额外 20 条 Track 才能满足当前估算的布线需求。

#### 2.3 为什么 Density 不高也可能 Congestion 很严重？

- 大量信号需要经过一个狭窄通道。
- Clock Trunk 使用宽线和较大间距。
- PG Stripe 占用了部分金属资源。
- Macro Pin 集中在同一个方向。

即使单元密度不高，也可能发生严重拥塞。反过来，某个区域 Density 较高，如果网络连接较少、布线资源充足，也不一定出现严重 Congestion。

**记忆口诀** Density 看房子挤不挤；Congestion 看道路够不够。

### 三、Clock Buffer 的物理分布检查

:::fig stage3-l23-3.png | 图 3：左侧是较均匀的局部分支，右侧是 Buffer 集中并可能挤占通道的示意。
:::

CTS 不只是生成一棵逻辑时钟树，还要把时钟 Buffer 真正放到芯片版图中。

#### 3.1 什么样的分布比较合理？

假设有 1000 个 Clock Sink。工具可能把它们分成多个 Cluster：

| Cluster | Sink 数量（教学示例） |
|---|---|
| A | 200 |
| B | 300 |
| C | 250 |
| D | 250 |

每个 Cluster 有对应的下级时钟驱动单元，形成多个局部时钟分支，而不是让一个 Buffer 直接驱动全部 Sink。

#### 3.2 什么样的分布值得警惕？

- 大量 Buffer 集中在狭小区域。
- 某些 Buffer 紧贴 Macro 边界。
- Clock Trunk 穿过狭窄的 Macro Channel。
- Buffer 插入后占用了原本用于数据路径优化的空间。
- 某些时钟分支绕过了大量 Placement Blockage。

#### 3.3 检查方法

```tcl
# 查看 Clock Tree 和 Skew Group 报告
report_ccopt_clock_trees \
    -file reports/clock_trees_postcts.rpt
report_ccopt_skew_groups \
    -file reports/skew_groups_postcts.rpt
# 打开 Clock Tree Debugger
gui_ctd_open
```

在 Clock Tree Debugger 中选择 Clock Tree 的 Buffer 或 Sink，在 Layout View 中观察其实际位置。

**判断原则** Buffer 数量多不一定代表分布不合理。必须结合 Sink 数量、驱动层级、局部密度和布线资源判断。

### 四、Macro Channel：宏单元之间的通道为什么重要？

:::fig stage3-l23-4.png | 图 4：两个 SRAM Macro 之间的通道，可能同时承载 Clock Trunk、Data Net 和 Pin Access。
:::

Macro（例如 SRAM、ROM、PLL、ADC 等）通常是硬宏，不能像标准单元一样随意移动或拆分。

Macro 之间的狭窄区域需要承担多种任务：

- 连接 Macro Pin 的数据网络。
- 跨区域传播的 Clock Net。
- PG Stripe 和 Via 连接。
- 其他跨层信号和屏蔽网络。

#### 4.1 三种常见 Placement Blockage

| 类型 | 含义 | 使用特点 |
|---|---|---|
| Hard | 区域不能放置标准单元或宏 | 硬性禁放区域 |
| Soft | 初始 Placement 不使用，但部分优化 / CTS / ECO / refinePlace 可以使用 | 用于引导初始摆放，后续操作可利用 |
| Partial | 允许按指定比例使用区域 | 限制局部 Placement Density |

Innovus 19.11 文档说明 Soft Blockage 可在 In-Place Optimization、CTS、ECO Placement 和 refinePlace 中使用；Partial Blockage 用百分比限制可用放置密度。

#### 4.2 实际检查方法

- 在 Physical View 中显示 Macro。
- 找到 Macro 之间最窄的通道。
- 观察 Clock Buffer 是否集中在通道入口或出口。
- 观察 PG Stripe 是否占用了通道内的金属资源。
- 检查 Macro Pin 是否集中在同一边。
- 必要时回到 Floorplan / Placement 方案，重新规划通道或局部密度。

**不要随便移动 Macro** 本课是 Post-CTS 物理质量检查。Macro 移动会影响大量连接和时序，必须经过项目批准并重新评估 CTS / Timing。

### 五、PG Stripe 与 Clock Net：布线资源如何协调？

:::fig stage3-l23-5.png | 图 5：PG Stripe、Clock Trunk 和普通 Signal Net 可能争用同一局部布线资源。
:::

PG Stripe 是电源 / 地网络的重要组成部分。Clock Trunk 通常使用更宽的线、更大的间距，部分网络还会进行 Shielding。

因此，CTS 后需要确认：

- 时钟网络使用的金属层是否与项目 PG 规划冲突。
- Clock NDR 是否占用过多轨道。
- Shield Net 是否有足够的 PG 连接资源。
- Via 位置是否受 PG Stripe 或 Routing Blockage 限制。
- Macro 周边是否有足够的 Pin Access 和绕线空间。

Cadence 用户指南强调，Clock Net 使用较宽线宽、较大间距和屏蔽，会消耗更多布线资源，因此应尽早把时钟布线约束纳入 Placement 和路由资源评估。

**检查方法** 结合 Route Type、NDR、PG Network、Routing Blockage 和 Early Global Route 的结果判断，不要只凭版图颜色推断某层已经完全不可用。

:::term Congestion Hotspot | 拥塞热点
congestion map 上颜色最深的局部区域，表示那里线路需求远超供给。它是 route 阶段 short 的「预报」，看到它就应该在进 route 前处理掉。
:::

:::term Cell Padding | 单元留白
给特定单元或模块周边增加额外的空白，防止它和邻居挤得太近。常用来保护 clock buffer 周围的空间，让它的出线有路可走。
:::

### 六、Placement Legalization：refinePlace 与 checkPlace

:::fig stage3-l23-6.png | 图 6：Legalization 把重叠或未对齐的单元重新放到合法 Site。
:::

Placement Legalization 的作用，是让标准单元落在合法的 Placement Site 上，并避免单元重叠。

#### 6.1 两个核心命令

```tcl
# 对需要合法化的单元执行细化摆放
refinePlace
# 检查当前 Placement 合法性
checkPlace
```

| 命令 | 作用 |
|---|---|
| refinePlace | 根据当前约束和可用位置进行合法化 / 细化摆放 |
| checkPlace | 检查 Placement 合法性和相关违规 |

#### 6.2 正确操作顺序

- 先保存当前 Post-CTS Checkpoint。
- 查看 CTS / Hold / DRV 优化是否引入未合法化单元。
- 确认项目 Flow 是否要求运行 refinePlace。
- 如果需要，运行 refinePlace。
- 运行 checkPlace。
- 检查是否仍有 overlap、unplaced 或其他 placement violation。
- 重新运行 Setup / Hold / DRV 检查。
- 保存新的合法化数据库。

**特别提醒** refinePlace 会改变单元位置，不是纯报告命令。不要为了让界面看起来整齐就盲目执行；合法化后必须重新检查 Timing 和 Congestion。

### 七、Placement Density Map：查看局部单元密度

:::fig stage3-l23-7.png | 图 7：Density Map 用颜色显示不同区域的单元集中程度，颜色是教学示意。
:::

Innovus 19.11 用户指南列出了 Placement Density Map 相关命令：getDensityMapMode、reportDensityMap、setDensityMapMode。

#### 7.1 生成 Density Map

```tcl
# 生成当前设计的 Placement Density Map
reportDensityMap
# 查看当前 Density Map 设置
getDensityMapMode
# 示例：设置显示阈值
setDensityMapMode -threshold 0.90
# 示例：使用更细的网格查看热点
reportDensityMap -gridInMicron 20 -threshold 0.90
```

20 μm 网格和 0.90 阈值只是教学示例。不同 Innovus 20.10 补丁的选项支持情况，以本机 man reportDensityMap / man setDensityMapMode 为准。

#### 7.2 GUI 显示步骤

- 确保已经恢复 Post-CTS 数据库。
- 在主窗口的 Views / Visibility 区域找到 Density Map。
- 打开 Density Map 显示。
- 如果没有直接显示入口，点击右侧 All Colors。
- 切换到 View Only 标签。
- 在 Multi-Color Layers 中启用 Density Map。
- 放大观察红色或高密度区域。
- 对照 Clock Buffer、Macro 和 PG Stripe 的位置。

**注意** Density Map 主要用于查看单元占地热点，不等同于 Global Route 的 Congestion Map。

### 八、Congestion Map：Early Global Route 估算布线拥塞

:::fig stage3-l23-8.png | 图 8：Early Global Route 用 GCell 估算水平 / 垂直布线资源是否溢出。
:::

Congestion Map 通常需要路由估算结果。若当前数据库尚未产生可用的 Early Global Route 结果，可以在备份副本上运行 Early Global Route。

#### 8.1 Early Global Route 的作用

```tcl
# 快速全局路由估算
earlyGlobalRoute
```

Early Global Route 用于估算 Routing Congestion 和寄生参数，并产生拥塞地图。它会更新设计数据库，且不保证 DRC clean。它不是 Detailed Routing，也不能用于正式 SI Signoff。

#### 8.2 查看 Overflow 和 Hotspot

```tcl
# 查看水平 / 垂直方向的 Overflow
reportCongestion -overflow
# 查看最严重的 5 个热点
reportCongestion -hotSpot -num_hotspot 5
# 按层查看 3D Congestion
reportCongestion -3d
```

具体选项以 Innovus 20.10 本机 man reportCongestion 为准。

#### 8.3 如何理解 Congestion Marker？

- Marker 显示某个 GCell 的布线资源需求超过可用资源。
- 水平和垂直方向可能有不同的 Overflow。
- 单个热点可能比全局平均值更危险。
- 热点常出现在 Macro Channel、Pin Cluster、PG Stripe 周围。

**非常重要** Early Global Route 会写入估算路线并改变数据库状态。先保存独立 Checkpoint，不要覆盖唯一的 Post-CTS / Hold Fix 成果。

### 九、拥塞修复：先找根因，再选择措施

:::fig stage3-l23-9.png | 图 9：先找热点，再查根因，最后选择局部调整。
:::

| 观察到的问题 | 优先检查 | 可能措施 |
|---|---|---|
| Macro Channel 热点 | 通道宽度、Macro Pin、PG Stripe | 回看 Floorplan / 通道规划 |
| 标准单元局部密度过高 | Density Map、Buffer 分布 | 局部 Partial Blockage / Padding 策略 |
| Clock Trunk 资源不足 | NDR、Preferred Layer、Shielding | 重新评估 Clock Route Type / Layer 资源 |
| Pin Access 拥塞 | Macro Pin 方向、局部阻挡 | 回看 Pin Placement / Routing Blockage |
| 全局拥塞较高 | 利用率、金属层范围、Routing Demand | 回看 Placement / Floorplan / Route 资源预算 |

#### 9.1 Congestion Repair 要谨慎

Innovus 19.11 指南说明 congRepair 会使用 Global Route 加 Incremental Placement 尝试缓解拥塞，但可能明显损害 Timing，并可能需要额外 optDesign 调整。

```tcl
# congRepair 会改变 placement / 设计状态
# 不建议在当前 Post-CTS 数据库上未经评估就直接执行
# congRepair
```

**本课建议** 先使用 Density Map、Early Global Route 和 Clock Tree Debugger 定位热点。确认根因、备份数据库并评估 Timing 后，再由项目 Flow 决定是否进行局部 Placement 调整。

### 十、真实 Innovus 20.10 GUI：菜单定位与操作步骤

:::fig stage3-l23-10.png | 图 10：你提供的真实 Innovus 20.10 主界面截图，标注 Place / Clock / Route 菜单。原始状态显示 Not in Memory。
:::

#### 10.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第二十二课 DRV 修复完成的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Place 菜单，查找 Placement / Density Map 相关入口。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 点击 Route 菜单，熟悉 Early Global Route / Congestion 相关入口。
- 先运行 reportDensityMap 查看局部密度。
- 在需要路由估算时，保存 Checkpoint 后运行 earlyGlobalRoute。
- 运行 reportCongestion -overflow 和 -hotSpot 检查拥塞。
- 对热点放大，记录其附近的 Macro、Clock Buffer 和 PG Stripe。

你提供的真实截图没有载入设计，因此本课只标注真实菜单位置，不伪造 Density Map 或 Congestion Map 的真实运行界面。

### 十一、完整 Tcl：Post-CTS Placement / Congestion 检查模板

下面脚本按只读检查、Early Global Route 估算、报告和保存四部分组织。请在 Post-CTS 数据库副本中执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Post-CTS Placement / Congestion Qualification
# 教学模板：先核对本机 man / help
# =========================================================
set run_id "postcts_phys_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save a baseline checkpoint
saveDesign "$chk_dir/before_physical_review.enc"
# 2. Check placement legality
checkPlace
# 3. Generate placement density map
reportDensityMap
getDensityMapMode
# Optional display threshold / grid examples
# setDensityMapMode -threshold 0.90
# reportDensityMap -gridInMicron 20 -threshold 0.90
# 4. Review clock trees
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 5. Optional: early global route congestion estimate
# This changes the database. Use only on the saved working copy.
earlyGlobalRoute
# 6. Congestion reports
reportCongestion -overflow
reportCongestion -hotSpot -num_hotspot 5
reportCongestion -3d
# 7. Save the analysis checkpoint
saveDesign "$chk_dir/after_early_global_route.enc"
puts "POST-CTS PHYSICAL REVIEW FINISHED: $run_id"
```

**如果需要重新合法化** 只有确认需要 Legalization 且项目 Flow 允许时，才在备份后运行 refinePlace；随后重新运行 checkPlace、Timing 和 Congestion 检查。

### 十二、常见问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Density Map 有红色热点 | 局部单元占地集中 | 查看 Clock Buffer / Hold Buffer / Macro 周边 |
| 全局 Overflow 很低但局部难布 | 少数 GCell 形成严重热点 | 放大 Congestion Marker，检查 Macro Channel |
| Clock Buffer 紧贴 Macro | 局部空间或 CTS 聚类受限 | 检查 Clock Tree / Floorplan / Blockage |
| refinePlace 后 Timing 变差 | 单元位置变化导致线长 / 负载变化 | 重新跑 Setup / Hold / DRV |
| Early Global Route 结果有热点 | Routing Demand 超过可用资源 | 检查 NDR、PG、层范围和 Floorplan |
| congRepair 后 WNS 下降 | Incremental Placement 改变了关键路径位置 | 恢复 Checkpoint 或重新做 Timing Optimization |
| checkPlace 报告非法位置 | Overlap、未放置或 Site / Row 问题 | 定位具体 Instance，再决定 refinePlace 或 Floorplan 修复 |
| DRV 通过但 Congestion 严重 | 电气约束通过不代表布线资源足够 | 继续做拥塞评估，不要直接进入 Detailed Route |

### 十三、进入 Detailed Routing 前的物理质量验收

:::fig stage3-l23-11.png | 图 11：Post-CTS 物理质量验收清单。
:::

| 验收项目 | 需要提供的证据 |
|---|---|
| Placement Legal | checkPlace 结果，无未解释的非法摆放 |
| Density | Density Map 和热点分析记录 |
| Congestion | Early Global Route Overflow / Hotspot 报告 |
| Clock Tree | Clock Tree / Skew Group 报告和物理分布检查 |
| Timing / DRV | Setup / Hold / MaxTran / MaxCap / Fanout 报告 |
| Macro Channel | 宏周边通道和 Pin Access 检查记录 |
| PG Resource | Clock Route / PG Stripe 资源协调检查 |
| Database / Log | Post-CTS Checkpoint、Run ID、Innovus Log 和报告 |

**阶段边界** Post-CTS 物理质量检查通过，不代表 Detailed Routing 的几何 DRC 已经通过。正式布线后仍需继续检查 Short、Spacing、Via、Antenna 和 SI。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 版本。
2. 保存 before_physical_review.enc。
3. 运行 checkPlace，记录 Placement 合法性结果。
4. 运行 reportDensityMap，保存 Density Map 和文本报告。
5. 打开 Density Map，找到三个密度较高的区域。
6. 打开 Clock Tree Debugger，选择一棵 Clock Tree，观察 Buffer 和 Sink 的物理分布。
7. 检查 Buffer 是否集中在 Macro 边缘或狭窄通道。
8. 检查 PG Stripe、Clock Trunk、Macro Pin 是否争用局部 Routing Track。
9. 在备份副本上运行 earlyGlobalRoute，生成 Early Global Route 估算结果。
10. 运行 reportCongestion -overflow，记录水平和垂直 Overflow。
11. 运行 reportCongestion -hotSpot -num_hotspot 5，记录最严重热点。
12. 放大热点区域，判断根因是 Macro Channel、Pin Cluster、PG Stripe 还是标准单元密度。
13. 如果需要 Placement 调整，先记录方案和预期影响，不要未经批准直接 congRepair。
14. 保存 after_physical_review.enc、Density Map、Congestion 报告、Clock Tree 报告和 Log。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Placement Density 和 Congestion 有什么区别？ | Density 看单元占地；Congestion 看布线需求与 Track Supply |
| 2 | 为什么 Density 低也可能 Congestion 高？ | Macro Channel、Pin Cluster、PG Stripe 或 Clock NDR 可能造成资源不足 |
| 3 | 为什么要检查 Clock Buffer 的物理分布？ | Buffer 可能集中并占用局部放置和布线空间 |
| 4 | Hard / Soft / Partial Blockage 有什么区别？ | 分别是硬性禁放、初始 Placement 限制但部分后续操作可用、按比例限制密度 |
| 5 | refinePlace 的作用是什么？ | 对需要合法化的单元进行细化摆放 |
| 6 | checkPlace 的作用是什么？ | 检查 Placement 合法性 |
| 7 | reportDensityMap 用来做什么？ | 显示标准单元密度分布和热点 |
| 8 | earlyGlobalRoute 是 Detailed Routing 吗？ | 不是，是快速估算路由拥塞和寄生参数的早期路由 |
| 9 | 为什么 Early Global Route 后不能做 Signoff SI？ | 估算路线不是正式详细布线，且不保证 DRC clean |
| 10 | congRepair 为什么要谨慎？ | 会使用 Global Route + Incremental Placement，可能损害 Timing |
| 11 | 全局 Overflow 低是否代表一定可布？ | 不一定，仍可能有局部严重 Hotspot |
| 12 | 进入 Detailed Routing 前要保存什么？ | Post-CTS 数据库、Density / Congestion / Timing / Clock Tree 报告和 Log |

:::pitfall 只看 clock buffer 总数，不看分布
**现象**：报告说插了 8000 个 clock buffer，觉得数量合理，就没再管。

**事实**：总数合理不代表分布合理。可能 6000 个挤在 Core 的一角，另外 2000 个散在其余地方。

**后果**：
- 那一片密度爆掉，route 绕不通；
- 到各 sink 的延迟差异大，skew 变差；
- 局部功耗集中，散热不均。

**做法**：一定要看**分布图**（clock buffer 的密度热图）。判断标准是「有没有局部集中」，而不是总数。
:::

:::pitfall 把 CTS 后密度上升当成「正常现象」不管
**现象**：CTS 后密度从 50% 涨到 62%，觉得「插了 buffer 嘛，涨一点正常」。

**事实**：从 50% 涨到 62% 意味着**余量被吃掉了一大半**。进 route 之后还要插更多东西（修 DRC、修天线），没有空间会立刻卡住。

**后果**：route 阶段发现绕不通、short 大量出现，而这时已经很难通过挪单元解决（挪了要重跑时序）。

**判断标准**：CTS 后密度通常应该控制在 **65% 以下**，局部不超 80%。超了就要在进 route 前处理。
:::

:::pitfall clock 线和 PG stripe 抢高层轨道，到 route 才发现
**现象**：CTS 时给时钟线设了 2W2S 走高层，route 时发现高层被 PG stripe 占满了。

**事实**：clock 和 PG **都偏好高层金属**（电阻小）。PG 在 Powerplan 阶段就占好了位置，CTS 之后再想挤进去就冲突了。

**后果**：要么时钟线降到低层（RC 变大，skew 变差），要么重新规划 PG（大改动），要么 route 绕不通。

**正确做法**：**Powerplan 阶段就要给时钟预留层**。具体做法是规划 Stripe 分布时避开时钟主干的路径，或者给时钟留出专用的层。
:::

:::pitfall 遇到拥塞热点就直接打 blockage
**现象**：CTS 后拥塞图有红色，第一反应是打 hard blockage 把那片封掉。

**事实**：blockage 会把单元推开，但推开的单元会挤到别处，**制造新的热点**。而且 hard blockage 在 route 阶段会阻碍走线。

**正确顺序**：
1. 先判断是**局部结构问题**（比如 macro 周围太挤、clock buffer 集中）还是**整体问题**；
2. 局部 → 用 partial blockage 局部降密度、或调整 clock buffer 位置；
3. 整体 → 说明面积不够，要回头考虑加面积。

**记住**：**blockage 是止痛药，不是治病的。**
:::

:::quiz
CTS 之后为什么还要再动一次布局？| 因为 CTS 插入了成千上万个 clock buffer，打破了之前调好的布局：密度分布变了、拥塞位置变了、原本宽松的区域可能爆掉。必须重新整理才能进 route。
判断 clock buffer 分布是否合理，应该看什么？不能只看什么？| 看分布图（热图），判断有没有局部集中。不能只看总数——总数合理不代表分布合理，可能绝大部分挤在一角，导致局部密度爆掉、skew 变差、散热不均。
CTS 后密度从 50% 涨到 62%，这个变化需要处理吗？为什么？| 需要。涨 12 个点意味着余量被吃掉一大半。进 route 后还要插东西（修 DRC、修天线），没空间会立刻卡。CTS 后密度通常应控制在 65% 以下，局部不超 80%。
clock 线和 PG stripe 为什么会冲突？应该在哪一步解决？| 因为两者都偏好高层金属（电阻小）。PG 在 Powerplan 阶段就占了位置，CTS 时想挤进去就冲突。应该在 **Powerplan 阶段**就给时钟预留层或避开路径，而不是等 CTS 后才发现。
遇到拥塞热点直接打 blockage 有什么问题？| blockage 只是把单元推开，推开的单元会挤到别处制造新热点。而且 hard blockage 在 route 阶段会阻碍走线。要先判断是局部还是整体问题：局部用 partial 降密度或调 buffer 位置，整体要回头加面积。
进 detailed route 前要验收哪些物理质量项？| 布局合法性（无 unplaced/overlap/off-grid）、密度（全局 <65%，局部 <80%）、拥塞（overflow <1%）、clock buffer 分布合理、clock 与 PG 无冲突、DRV 达标、以及时序（setup/hold）都没恶化。
Post-CTS 的 placement 优化和最初的 placement 有什么不同？| 最初的 placement 是从零开始摆所有单元，自由度大；Post-CTS 的优化是在已有布局上做局部调整，自由度小得多（不能大改，否则会破坏时钟树和时序），重点是疏开过密区域、理顺 clock buffer 与 macro 的关系。
:::

:::check
- 能解释 CTS 后为什么必须再做一次布局整理
- 知道看 clock buffer 要看分布图而不是总数
- 能说出 CTS 后的密度上限（全局 65%、局部 80%）及理由
- 理解 clock 与 PG 抢高层的冲突，知道要在 Powerplan 阶段预留
- 遇到拥塞热点会先判断局部还是整体，再选处理方式
- 知道 hard blockage 在 route 阶段会阻碍走线
- 能列出进 detailed route 前的物理质量验收项
:::

### 十五、本课总结与下一课

- 理解 Post-CTS Placement Optimization 的目标。
- 能够区分 Placement Density 和 Routing Congestion。
- 能够检查 Clock Buffer 的物理分布。
- 能够分析 Macro Channel、PG Stripe 和 Clock Net 的资源关系。
- 理解 refinePlace 和 checkPlace 的区别。
- 能够使用 reportDensityMap 查看 Placement 热点。
- 能够使用 earlyGlobalRoute 估算布线资源。
- 能够使用 reportCongestion 查看 Overflow 和 Hotspot。
- 知道 congRepair 的风险，不盲目执行全局拥塞修复。
- 建立进入 Detailed Routing 前的 Post-CTS 物理质量验收流程。

下一课：CTS 第 8 / 14 课时 第二十四讲：CCOpt Clock Tree ECO 与局部时钟树优化实战。重点学习 Clock Tree 局部修改、Buffer / Inverter 替换、局部 Skew 修复、Clock Tree ECO 后的报告检查，以及如何避免局部调整破坏其他 Skew Group。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Placement Analysis、Congestion、PostCTS Flow，pp. 99–110。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Placing the Design：Adding Padding、Checking Placement、Density Map、refinePlace、checkPlace，pp. 462–468。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Using the NanoRoute Router：Checking Congestion、Congestion Analysis Table、Congestion Map，pp. 608–610。

4. Cadence Innovus User Guide, Product Version 19.11，Prototyping Flow Capabilities—Using Early Global Route for Congestion and Timing Analysis，pp. 1004–1016。

5. Innovus Placement Qualification Checks（pdVerse，2026）：reportDensityMap、reportCongestion、earlyGlobalRoute 命令示例。用于补充 Legacy Tcl 选项；具体语法以 Innovus 20.10 本机 man / help 为准。

版本说明：用户实际软件为 Innovus 20.10。本课主要依据公开的 Innovus 19.11 Legacy Tcl 文档，部分报告选项参考后续命令核对资料。不同补丁、项目脚本和 PDK 可能存在差异，执行前请使用本机 man refinePlace、man checkPlace、man reportDensityMap、man earlyGlobalRoute、man reportCongestion、man congRepair 核对。

所有 Density、Overflow、Buffer 数量和热点图均为教学示意，不代表用户真实设计的实际数值。正式验收标准必须采用项目 Floorplan / CTS / Routing 规范。
:::interview 面试题 · Post-CTS Placement
?CTS 之后为什么还要再动一次布局？| CTS 插入了成千上万个 clock buffer，打破了之前调好的布局：密度分布变了、拥塞位置变了、原本宽松的区域可能爆掉。必须重新整理才能进 route。| 追问：这次优化和最初的 placement 有什么不同？答：最初是从零摆所有单元、自由大；这次是局部调整，不能大改否则破坏时钟树和时序。
判断 clock buffer 分布是否合理，要看什么？不能只看什么？| 看分布图（热图），判断有没有局部集中。不能只看总数——总数合理不代表分布合理，可能绝大部分挤在一角，导致局部密度爆掉、skew 变差、散热不均。| 追问：分布不均的后果？答：局部密度爆掉绕不通、到各 sink 延迟差异大 skew 变差、局部功耗集中。
CTS 后密度从 50% 涨到 62%，需要处理吗？| 需要。涨 12 个点意味着余量被吃掉一大半。进 route 后还要插东西（修 DRC、修天线），没空间会立刻卡。CTS 后密度通常控制在 65% 以下，局部不超 80%。| 追问：怎么降？答：加 die 面积、降利用率、局部用 partial blockage 疏开。
clock 线和 PG stripe 为什么会冲突？该在哪一步解决？| 两者都偏好高层金属（电阻小）。PG 在 Powerplan 阶段就占了位置，CTS 时想挤进去就冲突。应该在 Powerplan 阶段就给时钟预留层或避开路径。| 追问：没预留会怎样？答：时钟线被迫降到低层（RC 变大、skew 差），或重新规划 PG（大改动）。
遇到拥塞热点直接打 blockage 有什么问题？| blockage 只是把单元推开，推开的单元会挤到别处制造新热点。而且 hard blockage 在 route 阶段会阻碍走线。要先判断局部还是整体。| 追问：局部热点的正确做法？答：partial blockage 局部降密度，或调整 clock buffer 位置。
:::
