---
id: 03-45-innovus-lesson14
no: 46
stage: 3
title: 第 16 课时｜Placement 密度、目标密度与拥塞分析
en: Lesson 14: Density, Target Density and Congestion
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Core Utilization 表示标准单元面积与可放置区域面积之间的整体关系。Placement Density 更关注具体区域内的单元分布情况。
---

## 第 16 课时｜Placement 密度、目标密度与拥塞分析 {#l16}

:::goal 区分 Core Utilization、Placement Density 与 Routing Congestion；能解释 Target Density 的作用，以及过高 / 过低密度的风险；使用 Density Map 识别局部高密度区域；通过 Early Global Route 和 Overflow 分析布线拥塞；能独立完成 setPlaceMode 的拥塞力度与 Module Padding 调整思路；使用 Partial Placement Blockage（Density Screen）缓解局部热点；完成优化前后对比，记录 Density、Overflow、Timing 和面积变化。
:::
:::scene 上一课把单元摆下去了，但摆完之后要回答一个问题：**「摆得够不够好，能不能往下走？」** 不能靠感觉。这一课给三个可量化的判据——密度、拥塞、利用率，以及它们之间的因果关系。学会看这三个数字，你就能判断一次 placement 成功还是失败。
:::

:::term Target Density | 目标密度
你要求工具在布局时达到的密度目标。设得高，工具会把单元挤得更紧（面积利用率高，但拥塞风险大）；设得低，会摆得更松（绕线容易，但线长变长）。它不是实际密度，是**你要工具努力的方向**。
:::

:::term Density Map | 密度热图
把版图切成小格子，每格显示该区域的单元密度。颜色越深表示越挤。判断标准是**看有没有局部尖峰**，而不是看平均值——平均 55% 但某角落 95% 一样会出问题。
:::

:::term Module Padding | 模块留白系数
给某个模块额外放大占位面积的系数（比如 1.1 表示按 110% 面积算）。用来给特定模块预留优化空间，避免它被压得太紧。
:::

### 一、Core Utilization 与 Placement Density 的区别

Core Utilization 表示标准单元面积与可放置区域面积之间的整体关系。Placement Density 更关注具体区域内的单元分布情况。

#### 1.1 Core Utilization（Core 利用率）

简化公式：

Core Utilization = Standard Cell Area / Core Placeable Area × 100%

例如：Core 可放置面积为 100,000 μm²，标准单元总面积为 60,000 μm²，则整体利用率为 60%。

#### 1.2 Placement Density（布局密度）

Placement Density 关注局部 Bin 中标准单元占用可放置面积的程度。即使整个 Core 平均利用率只有 60%，某个局部 Bin 也可能达到 90%，从而出现严重拥塞。

:::fig stage3-l14-1.png | 图 1：Density Map 局部热点示意图；百分比为教学数据。
:::

| 对比 | Core Utilization | Placement Density |
|---|---|---|
| 观察范围 | 整个 Core 或指定整体区域 | 局部 Bin |
| 主要作用 | 判断整体面积利用情况 | 发现局部单元聚集 |
| 是否能定位热点 | 不能直接定位 | 可以 |
| 常见报告 | checkFPlan -reportUtil | reportDensityMap |

**报告口径提醒** 不同 Innovus 报告命令对 Fixed Cell、Hard Macro、Blockage、Cell Padding 和可放置面积的处理可能不同。因此 checkFPlan、checkPlace、timeDesign 等报告的百分比不一定完全一致。比较时必须确认统计口径。

### 二、Target Density：目标布局密度

Target Density 是 Global Placement 在优化过程中参考的布局密度目标。它不是要求每一个局部区域都达到相同密度，而是控制工具整体布局的密度分布和可用空间。

| 目标密度示例 | 布局特点 | 需要注意 |
|---|---|---|
| 50% | 比较宽松 | 可能增加部分线长 |
| 60% | 中等密度 | 观察局部热点 |
| 65% | 相对紧凑 | 关注拥塞区域 |
| 70% | 较高密度 | 需要重点检查局部可布线性 |
| 75% 及以上 | 高密度示例 | 需要更谨慎评估 |

以上数值仅是教学讨论范围，不是 40nm PDK 的固定推荐值，也不是 Innovus 的统一默认设置。真实目标要结合 Core 利用率、Macro 分布、PG 资源、时序和拥塞结果确定。

#### 2.1 目标密度太高的风险

- 局部单元容易聚集。
- Buffer 插入空间减少。
- 信号 Pin Access 可能困难。
- 后续 Route 更容易拥塞。

#### 2.2 目标密度过低的风险

- 标准单元分布可能更加分散。
- 某些连接线会变长。
- 可能增加信号延迟。
- 可能增加面积和绕线需求。

**版本说明** Innovus 的密度控制由 placer 的内部模型、模式设置、局部 Density Screen / Blockage 等共同影响。不要把网络资料中的单个密度参数直接当作 Innovus 20.10 的通用命令；先用本机 man setPlaceMode 核对可用选项。

### 三、Innovus 20.10 GUI：打开 Density Map

你提供的真实主界面右侧有 All Colors 面板，其中包含 Overlay 类别。原始截图没有载入设计，因此 Density Map / Congestion 结果尚不可见；本节只标注真实菜单和显示控制入口。

:::fig stage3-l14-2.png | 图 2：用户提供的真实 Innovus 20.10 主界面，标注 Place 菜单和右侧 Overlay。原始状态为 Not in Memory。
:::

:::fig stage3-l14-3.png | 图 3：Place 菜单与 Overlay 区域放大定位图。
:::

#### 3.1 GUI 操作步骤

- 先恢复第十二课 Floorplan 数据库，并完成第十三课 Placement，确认底部不再显示 Not in Memory。
- 点击右侧 All Colors 面板，展开 Overlay。
- 在 Overlay / View Only 相关显示项中查找 Density Map。
- 启用 Density Map，观察 Core 内不同 Bin 的颜色分布。
- 打开 Legend（图例），确认颜色与密度数值的对应关系。
- 使用 Zoom 放大热点，记录热点所在坐标范围，并与 Macro / Blockage / PG 位置对照。

Cadence Innovus User Guide 19.11 说明可以通过主窗口 Visibility toggles，或 All Colors → Color Preferences → View Only → Density Map 打开密度图。20.10 的实际菜单文字和布局可能略有差异。

#### 3.2 Density Map 的读取方法

- 先看 Legend 的数值范围，不能只凭颜色深浅下结论。
- 确认当前显示的是 placement density，而不是 metal density / power density / pin density。
- 检查热点是否与 Macro Channel、Blockage、IO 周边或高扇出逻辑区域重合。
- 记录热点范围，后续通过 queryDensityInBox（若本机版本支持）或 GUI Query Area Density 查询局部区域。

### 四、Tcl：生成 Density Map 与查看 Placement 设置

在 Innovus 命令窗口执行：

```tcl
# 查看当前 Placement Mode
getPlaceMode
# 查看当前 Density Map 模式设置
getDensityMapMode
# 生成 / 查看 Placement Density Map
reportDensityMap
# 输出整体 Floorplan 利用率报告，作为整体参考
checkFPlan -reportUtil
```

Innovus User Guide 19.11 将 getDensityMapMode、reportDensityMap 和 setDensityMapMode 列为 Placement Density Map 的相关命令。不同版本的阈值、Grid 和输出选项请使用本机 man reportDensityMap / man setDensityMapMode 核对。

不要把 Density Map 当成 DRC Density Map 是密度分布分析；它不表示详细布线已经通过 DRC，也不能代替 checkPlace 或 Routing Congestion 检查。

### 五、Density 与 Routing Congestion 的区别

Density 衡量标准单元占用可放置面积的程度；Congestion 衡量某个区域的布线需求是否超过可用 Routing Track 资源。

:::fig stage3-l14-4.png | 图 4：Placement Density 与 Routing Congestion 的区别示意图。
:::

| 对比 | Placement Density | Routing Congestion |
|---|---|---|
| 统计对象 | 标准单元面积 / 可放置面积 | 布线需求 / 可用 Track |
| 主要数据 | Bin Density | Overflow、GCell、H/V 资源 |
| 主要问题 | 单元是否过度聚集 | 信号是否有足够金属轨道 |
| 常见观察 | Density Map | Early Global Route Congestion Map / Log |

高密度通常会增加拥塞风险，但低密度区域也可能因为 Pin 密集、金属层受限、宏间通道狭窄或 PG 资源占用而出现 Routing Congestion。

#### 5.1 Overflow 是什么？

Overflow 表示某个 GCell / 方向上的估算布线需求超过可用布线容量。Early Global Route 会分别报告水平（H）和垂直（V）方向的拥塞数值。

:::fig stage3-l14-5.png | 图 5：Routing Congestion 热点与 Overflow 概念图；不是实际 Innovus 结果。
:::

Cadence User Guide 19.11 说明 Early Global Route 会在 innovus.log / innovus.logv 中输出 Overflow after earlyGlobalRoute 的 H / V 数值。常见指南提到目标可尝试低于 1%，但最终标准取决于设计和工艺，不能把 1% 当作所有项目的硬性通过阈值。

#### 5.2 Early Global Route 与详细布线的区别

- Early Global Route 用于估算布线拥塞和寄生参数。
- 它考虑可用 Routing Track 与金属层资源，但结果不是详细布线后的 DRC-clean 结果。
- 最终是否可布通仍需后续 Global Route / Detailed Route 与 DRC 验证。

### 六、Tcl：运行 Early Global Route 并分析拥塞

```tcl
# 先确认当前设计已经完成基础 Placement
# Early Global Route 用于估算拥塞 / 线长，不是最终详细布线
earlyGlobalRoute
# 在 innovus.log / innovus.logv 中查找：
# Overflow after earlyGlobalRoute ... H + ... V
# 分别记录水平和垂直方向的 Overflow
# 某些版本 / 配置提供 reportCongestion：
# 执行前先用本机 man reportCongestion 核对选项
reportCongestion -overflow
reportCongestion -hotSpot
```

**命令版本提醒** Early Global Route 和 Log 中的 H / V Overflow 是本课的主要检查依据。reportCongestion 的子选项可能随版本变化；如果 20.10 本机帮助不支持 -overflow / -hotSpot，不要照抄，应使用当前版本提供的 Congestion Map / Log 报告。

#### 6.1 拥塞热点怎么定位？

- 先看整体 H / V Overflow，判断主要压力方向。
- 再打开 Congestion Map，确认热点是否集中在宏间通道、Core 边缘或高连接密度区域。
- 检查热点附近的 Macro Pin、IO Pin、PG Stripe、Routing Blockage 和可用金属层。
- 如果热点与单元高密度重合，优先评估密度控制；如果密度不高但仍拥塞，检查 Pin / Layer / Channel 瓶颈。

### 七、Placement Mode 调整：拥塞驱动布局

先记录当前设置，再根据报告选择一个参数调整。不要一次性打开多个高 effort 选项，否则无法判断是哪项设置改善或恶化了结果。

#### 7.1 查看当前 Placement Mode

```tcl
# 输出当前 Placement Mode
getPlaceMode
# 查看优化模式（如果流程使用）
getOptMode
```

#### 7.2 提高 Global Placement 的拥塞优化力度

```tcl
# 如果整体拥塞较明显，可在测试副本中尝试提高拥塞优化力度
setPlaceMode -place_global_cong_effort high
# 然后重新运行 Placement / 增量优化
place_opt_design -incremental
```

Cadence User Guide 19.11 说明 -place_global_cong_effort high 会增加数值迭代并使 instance bloating 更积极，同时自动启用 congRepair。具体结果仍需对比时序、面积和拥塞。

#### 7.3 对局部拥塞模块使用 Module Padding

```tcl
# 示例：对层次模块 u_dma 增加 20% 的 Module Padding
# 仅当 u_dma 确实是设计中的层次模块时使用
setPlaceMode -place_global_module_padding u_dma 1.2
# 重新运行标准单元 Placement
place_opt_design -incremental
```

factor 1.2 表示按该模块实例面积增加约 20% 的布局空间需求，使模块内部标准单元更分散。Innovus 会忽略小于 1.0 的 factor。该设置只应针对确认存在局部拥塞的模块。

#### 7.4 congRepair 的使用风险

congRepair 会结合 Global Route 与增量 Placement 尝试缓解拥塞，但 Cadence 文档提醒它可能明显损害时序，并且可能需要额外 optDesign 才能收敛。初学者不要把 congRepair 当作一键修复命令。

### 八、Partial Placement Blockage：局部 Density Screen

如果热点集中在一个明确的矩形区域，可以考虑创建 Partial Placement Blockage，限制该区域允许的最大放置密度。

:::fig stage3-l14-6.png | 图 6：局部 Density Screen 的作用示意图。
:::

#### 8.1 Partial Blockage 的含义

Partial Placement Blockage 不会把区域完全封死，而是限制区域内允许的放置密度。例如 -density 60 表示该区域允许的放置密度上限为 60%。

#### 8.2 创建 Partial Blockage

```tcl
# 教学示例：在局部热点区域创建 60% Partial Blockage
# 坐标必须根据真实 Density Map / Query Area 结果修改
createPlaceBlockage -type partial \
    -density 60 \
    -box {120 80 180 140} \
    -name pb_density_hotspot
```

以上坐标和 60% 只是示例。必须先确认目标区域、宏位置、Pin Access、PG 结构和项目可放置面积。

#### 8.3 删除测试用 Density Screen

```tcl
# 删除指定测试 Blockage
deletePlaceBlockage pb_density_hotspot
```

**Partial 不等于 Hard** Partial Blockage 允许区域内继续放置单元，只限制密度；Hard Blockage 才是完全禁止放置。不要为了缓解局部拥塞直接把热点区域改成 Hard，除非设计意图确实要求清空该区域。

### 九、完整实战：Baseline 与 Congestion-aware Placement 对比

本练习使用第十三课完成的 Placement 数据库。请先复制数据库或保存 checkpoint，保证可以回退。

#### 9.1 Baseline：记录优化前结果

```tcl
# 保存基线数据库
saveDesign ../checkpoint/place_density_baseline.enc
# 记录 Placement Mode
getPlaceMode
# 生成 Density Map
reportDensityMap
# 运行 Early Global Route，记录 H / V Overflow
earlyGlobalRoute
# 可选：本机支持时查看拥塞报告
reportCongestion -overflow
```

#### 9.2 分析热点

- 记录最明显的 Density Map 热点位置和局部密度。
- 记录 Early Global Route 的 H / V Overflow。
- 确认热点是否与 Macro Channel、PG Stripe、IO Pin 或 Blockage 重合。
- 判断是整体拥塞、局部模块拥塞，还是局部通道资源不足。

#### 9.3 选择一种针对性调整

| 观察结果 | 优先尝试 | 不要立即做的事 |
|---|---|---|
| 全局 H / V Overflow 都偏高 | setPlaceMode -place_global_cong_effort high | 不要同时改所有 Floorplan 参数 |
| 只有一个层次模块内部密集 | Module Padding | 不要给整个 Core 加大 Padding |
| 固定矩形区域局部密度过高 | Partial Placement Blockage | 不要直接改成 Hard Blockage |
| 密度不高但路由仍拥塞 | 检查 Pin / Layer / Channel / PG 资源 | 不要只降低全局 Target Density |

#### 9.4 重新运行并比较

```tcl
# 示例：提高拥塞优化力度后进行增量优化
setPlaceMode -place_global_cong_effort high
place_opt_design -incremental
# 重新生成 Density Map
reportDensityMap
# 重新运行 Early Global Route
earlyGlobalRoute
# 检查放置合法性
checkPlace ../reports/place_check_after_cong_opt.rpt
# 检查时序
timeDesign -preCTS
# 保存优化后数据库
saveDesign ../output/place_density_cong_optimized.enc
```

:::fig stage3-l14-7.png | 图 7：优化前后指标对比示例；数值全部为虚构教学数据。
:::

优化结果不能只看 Density 变低。必须同时比较 H / V Overflow、WNS / TNS、Cell Area、合法性和后续可布线性。

### 十、常见问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| 全局利用率不高但局部 Density 很高 | 单元分布不均匀、逻辑聚集 | 打开 Density Map，查询局部 Bin，考虑 Partial Screen / Module Padding |
| Density Map 正常但 Overflow 很高 | Pin / Layer / Channel / PG Track 瓶颈 | 检查 Pin Density、可用层、PG Stripe 和 Macro Channel |
| 提高 cong_effort 后时序变差 | 布局分散或实例面积 / 线长增加 | 比较 WNS / TNS 和线长，必要时回退参数 |
| Partial Blockage 后局部仍拥塞 | 区域范围不准、目标密度设置不合适、优化阶段未遵循限制 | 核对坐标、密度报告和本机优化模式设置 |
| Congestion Map 与最终 Route 不一致 | Early Global Route 是估算结果，不是详细布线结果 | 以实际 Global / Detailed Route 和 DRC 结果为准 |
| 报告中的 Density 百分比不一致 | 不同命令的统计口径不同 | 确认 Fixed / Macro / Blockage / Padding 的统计方式 |

:::lab 上机练一遍
1. 运行 getPlaceMode 和 getDensityMapMode，记录当前设置。
2. 运行 reportDensityMap，打开 Density Map，记录一个局部热点区域。
3. 比较 checkFPlan -reportUtil 与 reportDensityMap，解释整体利用率和局部密度的区别。
4. 运行 earlyGlobalRoute，记录 H / V Overflow 数值。
5. 判断拥塞主要来自单元密度、Macro Channel、PG 资源还是 Pin / Layer 瓶颈。
6. 在测试副本中尝试 setPlaceMode -place_global_cong_effort high，并运行 place_opt_design -incremental。
7. 如果是局部模块拥塞，评估 Module Padding；如果是局部矩形热点，评估 Partial Placement Blockage。
8. 重新运行 Density Map、Early Global Route、checkPlace 和 timeDesign -preCTS。
9. 对比调整前后的 Density、Overflow、WNS / TNS 和 Cell Area，保存数据库和报告。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Core Utilization 和 Placement Density 有什么区别？ | 前者看整体可放置面积利用率；后者看局部 Bin 的单元分布 |
| 2 | Density Map 能否直接证明可以布通？ | 不能，它只反映放置密度，不等于路由资源充足 |
| 3 | Routing Overflow 表示什么？ | 估算布线需求超过可用 Track 容量 |
| 4 | 为什么要运行 Early Global Route？ | 估算 H / V Congestion、线长和寄生参数 |
| 5 | place_global_cong_effort high 的作用是什么？ | 提高全局布局拥塞优化力度，但可能增加运行时间并影响时序 / 面积 |
| 6 | Module Padding 1.2 表示什么？ | 该层次模块按约 1.2 倍面积需求分散单元，约增加 20% 空间 |
| 7 | Partial Blockage 与 Hard Blockage 的区别？ | Partial 限制区域内最大放置密度；Hard 完全禁止放置 |
| 8 | 优化后只看 Density 是否足够？ | 不够；还要看 Overflow、Timing、Area、合法性和后续布线 |

:::pitfall 把 Target Density 设得很高，以为能省面积
**现象**：为了面积指标好看，把 Target Density 设到 0.85。

**事实**：Target Density 高意味着工具拼命把单元挤紧。密度一高，绕线资源立刻不够，拥塞爆掉。

**后果**：面积是省了，但 route 阶段 short 大量出现、detour 增加、时序下降。**省下的面积用后面的调试时间还回去了。**

**经验值**：place 阶段目标密度通常控制在 **0.6~0.7**，place 完成后的实际利用率 45%~50%。留出的余量是给后面 CTS 插 buffer 用的。
:::

:::pitfall 看平均密度就判断「没问题」
**现象**：报告说平均密度 0.55，看着很健康，直接往下走。

**事实**：平均值会把局部热点平均掉。真实情况可能是「大部分 0.45，某一片 0.92」。

**后果**：那一片在 CTS 插完 buffer 后彻底爆掉，route 绕不通，而你在 place 阶段完全没预见到。

**做法**：一定要看 **Density Map**。判断标准是「最大局部密度」，不是平均值。局部超过 0.8 就要处理。
:::

:::pitfall 看到拥塞就直接加 blockage 压密度
**现象**：congestion map 有红色，第一反应是在那片打 hard blockage。

**事实**：blockage 只能「把单元推开」，推开的单元会挤到别处去，制造新的拥塞——**问题只是搬家了**。

**正确顺序**：
1. 先看是**局部结构性**问题（某个 macro 周围太挤）还是**整体**问题（全片都红）；
2. 局部 → partial blockage 局部降密度，或调整 macro 位置；
3. 整体 → 说明 FP 给的面积不够，要回头加面积或降利用率。

**记住**：**blockage 是止痛药，不是治病的。** 整体性拥塞必须回上游解决。
:::

:::quiz
Core Utilization、Placement Density、Routing Congestion 三者的关系是什么？| Core Utilization 是全局的单元面积占比（一个大数）；Placement Density 是局部区域的单元密度（看分布）；Routing Congestion 是布线资源的紧张程度（密度高到一定程度就转化为拥塞）。因果链是：局部密度过高 → 绕线资源不足 → 出现拥塞。
Target Density 设得太高会有什么后果？设多少合适？| 设太高工具会把单元挤紧，绕线资源立刻不够，拥塞爆掉，route 阶段 short 和 detour 增加、时序下降。place 阶段一般控制在 0.6~0.7，实际利用率 45%~50%，留余量给后面 CTS 插 buffer。
为什么不能只看平均密度？| 平均值会把局部热点平均掉。平均 0.55 可能意味着某一片 0.92。那片区域在 CTS 插 buffer 后会爆掉。必须看 Density Map 的局部最大值，局部超 0.8 就要处理。
Module Padding 是干什么用的？| 给某个模块额外放大占位面积（如 1.1 表示按 110% 算），给这个模块预留优化空间，避免被压得太紧。适合那些后续要插很多 buffer 的关键模块。
遇到拥塞时直接加 blockage 有什么问题？| blockage 只是把单元推开，被推开的单元会挤到别处制造新拥塞，问题只是搬家。要先判断是局部结构性问题还是整体问题：局部用 partial blockage 或调 macro 位置，整体必须回头加面积或降利用率。
怎么判断一次 placement 是成功还是失败？| 三个数字一起看：密度（看 Density Map 最大值，不超 0.8）、拥塞（overflow < 1%）、时序（WNS/TNS 在可接受范围，place 阶段 -100ps 左右合理）。三者都过才算可以往下走。
:::

:::check
- 能说清 Core Utilization / Placement Density / Congestion 三者的层次关系
- 知道 Target Density 的合理范围（0.6~0.7）和设太高的后果
- 会看 Density Map 判断局部热点，而不是只看平均值
- 能说出 Module Padding 的用途
- 会跑 Early Global Route 看 overflow，并知道判据是 <1%
- 遇到拥塞时能先判断局部还是整体，再选处理方式
- 知道 blockage 只是止痛，整体拥塞要回上游解决
:::

### 十二、本课总结与下一课

- 区分 Core Utilization、Placement Density 和 Routing Congestion。
- 理解 Target Density 过高或过低的不同风险。
- 能够通过 GUI 和 reportDensityMap 识别局部密度热点。
- 能够通过 Early Global Route 的 H / V Overflow 分析路由拥塞。
- 掌握 setPlaceMode -place_global_cong_effort high 的基本用途。
- 理解 Module Padding 与 Partial Placement Blockage 的适用场景。
- 能够对比优化前后的 Density、Overflow、Timing 和面积变化。

下一课：Placement 第 3 / 4 课时 Placement 时序驱动优化与 Setup / Hold 初步分析：学习 WNS、TNS、Slack、关键路径、Buffer / Cell Sizing 与 Pre-CTS 优化。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Placing the Design，第 462–468 页：Module Padding、Cell Padding、place_opt_design、Density Map。

2. Cadence Innovus User Guide, Product Version 19.11，Flows—Design Implementation Flow，第 96–100 页：Initial Placement、Routability、GigaPlace、Overflow 分析、拥塞热点和 congRepair 风险。

3. Cadence Innovus User Guide, Product Version 19.11，Prototyping Flow Capabilities—Using Early Global Route for Congestion and Timing Analysis，第 1015–1017 页：H / V Overflow 计算、Early Global Route 日志和非 DRC-clean 限制。

4. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow，第 109–110 页：Overflow 参考、Congestion Map、Partial Placement Blockage 与 congRepair 注意事项。

5. 用户提供的 Innovus 20.10 主界面截图，用于标注 Place 菜单和 All Colors / Overlay 显示控制入口。

说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，主要依据公开的 Innovus 19.11 / 22.10 用户指南；20.10 补丁版本和项目配置可能存在差异，执行前请在本机使用 man / help 核对。目标密度、坐标、利用率和 Overflow 数值均为教学示例，不代表 40nm PDK 固定规则。
:::interview 面试题 · 密度与拥塞
?Core Utilization、Placement Density、Routing Congestion 三者的关系？| Core Utilization 是全局单元面积占比（一个大数）；Placement Density 是局部区域密度（看分布）；Routing Congestion 是布线资源紧张程度。因果链是：局部密度过高 → 绕线资源不足 → 出现拥塞。| 追问：哪个最能预测 route 会不会出问题？答：congestion（overflow 数值），因为它直接反映布线难度。
Target Density 设太高的后果是什么？一般设多少？| 工具会把单元挤紧，绕线资源立刻不够，拥塞爆掉，route 阶段 short 和 detour 增加、时序下降。place 阶段一般控制在 0.6~0.7，实际利用率 45%~50%。| 追问：为什么 place 时就要留余量？答：后面 CTS 插 buffer、修 hold 插 delay cell 都要占空间，没余量会立刻卡住。
为什么不能只看平均密度？| 平均值会把局部热点平均掉。平均 0.55 可能意味着某一片 0.92，那片在 CTS 插 buffer 后彻底爆掉。要戴 Density Map 看局部最大值，超 0.8 就要处理。| 追问：局部过密怎么处理？答：partial blockage 局部降密度，或调整 macro 位置，不要全局动。
Module Padding 是干什么用的？| 给某个模块额外放大占位面积（如 1.1 表示按 110% 算），给它预留优化空间，避免被压得太紧。适合后续要插很多 buffer 的关键模块。| 追问：设太大了会怎样？答：浪费面积，可能挤占其他模块的空间。
遇到拥塞直接加 blockage 有什么问题？| blockage 只是把单元推开，推开的单元会挤到别处制造新热点，问题只是搬家。要先判断局部还是整体：局部用 partial 或调 macro，整体必须回头加面积或降利用率。| 追问：怎么判断局部还是整体？答：看 congestion 是全片都有还是集中在几处，全片说明面积不够。
:::
