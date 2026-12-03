---
id: 03-55-innovus-lesson24
no: 56
stage: 3
title: 第 26 课时｜Clock Tree ECO 与局部时钟树优化
en: Lesson 24: Clock Tree ECO and Local Optimization
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: ECO 是 Engineering Change Order，工程变更。
---

## 第 26 课时｜Clock Tree ECO 与局部时钟树优化 {#l26}

:::goal 能说清 Clock Tree ECO 和「重跑一次 CTS」的区别，知道什么情况该用 ECO、什么情况必须重跑；能区分「改 Spec（改目标）」和「改物理树（动 buffer）」这两类动作，不会混着用；能判断局部 skew 异常该从哪查（是某分支太长，还是某个 sink 天生偏）；能说清为什么改一个 skew group 会影响别的分支（树是共享的）；能评估一次 ECO 的代价（面积、功耗、对别处的影响）。
:::
:::scene CTS 跑完了，整体看着还行，但有几个局部问题：某两条路径之间 skew 大、某个分支 insertion delay 明显偏长。**重跑整个 CTS 代价太大**（几小时算力、而且可能把已经好的地方弄坏）。这一课讲 ECO——只动有问题的那一小块，不动全局。核心难点是：**时钟树是共享的，你动一根分支，整棵树都要重新平衡**。
:::

### 一、什么是 Clock Tree ECO？

:::fig stage3-l24-1.png | 图 1：用城市供水系统理解 Clock Tree ECO——只修理出问题的分支。
:::

ECO 是 Engineering Change Order，工程变更。Clock Tree ECO 指在已有时钟树基础上，针对某些时钟分支、单元或路由问题进行受控修改，同时尽量保留其他已经合格的时钟结构。

可以把 Clock Tree 想象成城市供水管网：主干管道已经建设完成，某个小区水压异常时，工程师优先检查并调整该分支，而不是把整个城市的水管拆掉重建。

#### 1.1 Clock Tree ECO 的目标

- 修复局部 Clock Skew 超出项目目标的问题。
- 修复 Clock Net 的 Transition / Capacitance / Fanout 等 DRV。
- 在必要时调整已有 Clock Buffer / Inverter 的驱动能力。
- 在工具允许的修复流程中插入或重构局部 Buffer。
- 保留其他已收敛的 Clock Tree / Skew Group。
- 修复受影响的 Placement 和 Clock Net Routing。

#### 1.2 什么情况下考虑 Clock Tree ECO？

| 触发场景 | 先检查什么 |
|---|---|
| 某个 Skew Group 的局部 Skew 超标 | Source / Sink、Clock Arrival、Clock Path、View |
| Clock Net 出现 Max Transition / Cap 违规 | Driver Cell、负载、线长、NDR / Route Type |
| ECO 新增或修改了时钟 Sink | Clock Tree Graph、Skew Group Sink 定义 |
| Clock Gate / Generated Clock 关系变化 | SDC、Clock Tree Spec、Stop / Ignore / Exclude Pin |
| 详细布线后 Clock Net 出现新问题 | Post-Route Clock Repair 和 ECO Routing |

**核心原则** 局部 ECO 的价值是减少对已合格结构的扰动；但共享上游 Buffer、共享 Sink 或重叠 Skew Group 可能使局部修改影响其他路径，所以不能只检查目标分支。

:::term Clock Tree ECO | 时钟树工程变更
在已有时钟树上做**局部修改**，只动有问题的分支，不重跑整个 CTS。相比重跑，速度快、风险小，但需要非常小心：因为树是共享结构，局部修改会牵动全局平衡。
:::

:::term Skew Group | 偏斜分组
CCOpt 里把若干 sink 划成一组，要求组内成员之间 skew 小。不同 group 的树可能部分共享。**改一个 group 的约束，可能影响共享路径上的其他 group**。
:::

:::term Clock Tree Graph | 时钟树图
时钟树的图形化表示，显示从根到各 sink 的分支结构、每级 buffer、以及各点的到达时间。诊断局部问题的第一入口。
:::

### 二、先诊断：局部 Skew / Insertion Delay 异常

:::fig stage3-l24-2.png | 图 2：对比两个 Sink 的时钟到达时间，先找出异常分支。
:::

不要一看到负 Slack 就直接替换 Buffer。先确定问题来自哪里。

#### 2.1 先生成时钟树报告

```tcl
# 报时钟树整体情况：skew、insertion delay、buffer 数量
report_ccopt_clock_trees \
    -file reports/eco_clock_trees_before.rpt
report_ccopt_skew_groups \
    -file reports/eco_skew_groups_before.rpt
```

#### 2.2 再生成 Post-CTS Timing 报告

```tcl
# 报 Post-CTS 时序（确认 ECO 没把 setup/hold 弄坏）
timeDesign -postCTS \
    -outDir reports/eco_setup_before
timeDesign -postCTS -hold \
    -outDir reports/eco_hold_before
```

#### 2.3 诊断时记录哪些字段？

| 字段 | 检查目的 |
|---|---|
| Clock / Skew Group Name | 确认问题属于哪一个时钟和哪个平衡组 |
| Source / Sink | 确认路径起点和终点正确 |
| Early / Late Clock Arrival | 确认最早 / 最晚到达时间及分析角 |
| Insertion Delay | 定位延迟主要来自 Cell 还是 Net |
| Skew | 确认统计定义、正负号和目标值 |
| Clock Cell / Net | 找到可疑 Buffer、Inverter 和 Clock Net |
| Analysis View | 确认 Mode / Corner 与报告基线一致 |

**不要只看一个数** Skew 超标可能是 Sink 定义、约束、Cell Delay、Wire Delay 或共享时钟路径导致。先找根因，再决定是否需要 ECO。

### 三、Clock Tree Graph 与 Skew Group：为什么局部修改会影响其他分支？

:::fig stage3-l24-3.png | 图 3：两个 Skew Group 可以共享一个 Sink；局部调整要检查两个组。
:::

Clock Tree Graph 描述 CTS 要管理的物理时钟网络；Skew Group 则定义哪些 Source 和 Sink 需要按某个平衡约束进行比较。

- 一个 Clock Tree Graph 可以承载多个 Skew Group。
- Skew Group 之间可以重叠。
- 多个 Skew Group 可以共享 Source 或 Sink。
- 某个 Sink 可能同时属于两个 Skew Group。

因此，修改某个共享节点附近的 Buffer，可能同时改变多个 Skew Group 的 Insertion Delay 和 Skew。

#### 3.1 工程上要遵守的规则

- 确认目标 Sink 属于哪些 Skew Group。
- 确认待调整的 Buffer 是否位于多个组共用的上游路径。
- 修改后重新生成所有相关 Skew Group 报告。
- 不要只验收被修改的那一组。

**重要结论** Cadence 文档说明 Skew Group 可以重叠、共享 Source / Sink。一个组的 Ignore Pin 设置具有组范围，不会自动改变其他组的平衡定义；但共享物理节点的延迟变化仍可能影响其他组。

### 四、先分清：修改 Clock Tree Spec 还是修改物理时钟树？

:::fig stage3-l24-4.png | 图 4：左边调整规格定义，右边调整真实单元和布线。两者不能混为一谈。
:::

| 操作层级 | 典型命令 / 内容 | 是否直接改变物理设计 |
|---|---|---|
| Clock Tree Spec / Skew Group | modify_ccopt_skew_group、set_ccopt_property | 否，只修改内存中的规格定义 |
| Physical Clock Repair | Resize / Buffering / Refine Placement / ECO Route | 是，会改变时钟单元或布线 |

Cadence Innovus User Guide 19.11 明确说明：create / delete / modify clock tree 和 skew group 的命令操作的是内存中的 Clock Tree Specification，本身不会修改设计，也不会执行 CTS。

**本课最重要的区别** 改了 Skew Group 定义，不等于已经把 Buffer 插入版图；运行了物理修复，也不等于 Skew Group 定义本身正确。

### 五、Skew Group 局部定义调整：modify_ccopt_skew_group

只有在确认 Sink / Ignore Pin 定义本身有误或发生了设计连接变更时，才考虑调整 Skew Group。不要为了让 Skew 报告变绿而随意把异常 Sink 设置为 Ignore。

#### 5.1 将一个真实 Clock Sink 加入 Skew Group

```tcl
# 教学示例：仅当确认该 Pin 应属于此 Skew Group 时执行
modify_ccopt_skew_group \
    -skew_group clk_sys/func \
    -add_sinks {u_blk/u_ff0/CK}
```

#### 5.2 从 Skew Group 中移除一个 Sink

```tcl
# 教学示例：仅当设计约束 / Clock Tree 定义确认该 Pin 不应再作为该组 Sink 时执行
modify_ccopt_skew_group \
    -skew_group clk_sys/func \
    -remove_sinks {u_blk/u_ff0/CK}
```

#### 5.3 添加或移除 Ignore Pin

```tcl
# 将指定 Pin 设为该 Skew Group 的 Ignore Pin
modify_ccopt_skew_group \
    -skew_group clk_sys/func \
    -add_ignore_pins {u_clk_mux/I1}
# 移除 Ignore Pin 定义
modify_ccopt_skew_group \
    -skew_group clk_sys/func \
    -remove_ignore_pins {u_clk_mux/I1}
```

Ignore Pin 会让指定 Skew Group 不再考虑到达该 Pin 的延迟，也不会继续通过该 Pin 传播该组的平衡关系。其他经过同一 Pin 的 Skew Group 不会因此自动受到相同的 Ignore 设置。

**不要把 Ignore 当作修复工具** 如果一个真正需要平衡的寄存器被错误地设置为 Ignore，报告可能变好看，但时钟约束覆盖反而变差。必须有 SDC / 设计意图依据。

### 六、调整 Skew Target：它只改变目标，不会直接移动 Buffer

在 CCOpt 属性系统中，可以针对特定 Skew Group 设置目标属性。

```tcl
# 仅作语法示例：目标组名称和目标值必须来自项目 CTS 规范
set_ccopt_property target_skew 50ps \
    -skew_group clk_sys/func
```

这里的 50 ps 只是教学语法示例，不是 40nm 项目的统一目标。并且上一课已经学过，target_skew 的适用行为与执行模式有关；在完整 ccopt_design 模式中不能把它当作通用 Useful Skew 调节旋钮。

**关键点** 修改 target_skew 是规格目标调整，不是物理 ECO。若目标值改变，必须通过项目规定的 CCOpt / CTS 流程重新评估，并重新验收实际时钟树。

### 七、物理 Clock Repair：Buffer / Inverter 如何调整？

:::fig stage3-l24-5.png | 图 5：通过受支持的 Clock Repair 流程调整目标分支的驱动能力。
:::

物理时钟树修复可能包括：

- 调整已有 Clock Buffer / Inverter 的驱动强度。
- 在必要位置增加 Clock Buffer，分担负载。
- 重新合法化受影响的实例。
- 对修改后的 Clock Net 执行 ECO Routing。
- 更新 Timing Engine，重新计算 Clock Arrival / Skew。

#### 7.1 为什么不能直接手工换单元？

- CCOpt 维护 Clock Tree 的内部对象和属性。
- 手工替换实例可能破坏时钟树对象与数据库的一致性。
- 新单元可能不在 CTS 允许的 Buffer / Inverter 列表中。
- 新单元的输入电容、输出 Transition 和 Net Load 可能影响上游分支。
- 修改后原有 Clock Net Routing 可能已经不再匹配新的实例位置。

**正确做法** 不要直接使用 dbSet / 手工改 instance master 来替换 Clock Buffer。应使用项目支持的 CCOpt / Clock Repair 流程，让工具同时管理 Cell、Placement、Routing 和 Timing Update。

### 八、clock_post_route_repair：什么时候使用？

:::fig stage3-l24-6.png | 图 6：Clock Post-Route Repair 的修复、细化放置、ECO 布线和 Timing Update 流程。
:::

Innovus Stylus Common UI Text Command Reference 19.10 记录了 clock_post_route_repair 命令。该命令用于修复路由步骤后出现的 Clock Tree DRV 和 Skew 问题，可通过 Resize 或 Buffering 修复。

#### 8.1 命令可控制的功能

| 选项 | 作用 |
|---|---|
| -enable_drv_repair | 启用 / 关闭时钟 DRV 修复 |
| -enable_drv_repair_by_buffering | 启用 / 关闭通过加 Buffer 修复 DRV |
| -enable_skew_repair | 启用 / 关闭时钟 Skew 修复 |
| -enable_skew_repair_by_buffering | 启用 / 关闭通过 Buffer 修复 Skew |
| -enable_refine_place | 启用 / 关闭细化放置 |
| -enable_routing_eco | 启用 / 关闭 ECO Routing |
| -enable_timing_update | 启用 / 关闭 Timing Update |

#### 8.2 先查看本机命令帮助

```tcl
# 先确认本机 Innovus 20.10 是否提供该命令
man clock_post_route_repair
# 查看当前命令帮助
clock_post_route_repair -help
```

#### 8.3 仅在本机确认支持、且项目 Flow 要求时执行

```tcl
# 以下为 19.10 Stylus Common UI 参考语法示例
# 不要未经本机 man / 项目 Flow 确认就直接复制执行
clock_post_route_repair \
    -enable_skew_repair true \
    -enable_drv_repair true \
    -enable_refine_place true \
    -enable_routing_eco true \
    -enable_timing_update true
```

**非常重要：执行时机** 该命令在 ccopt_design 后（仅 Clock 已布线）可以调用，但 19.10 文档指出这时它已集成在 ccopt_design 的流程中，通常没有必要重复调用。另一个适用阶段是 route_design 后、optDesign -postRoute 前，处理路由步骤后出现的 Clock DRV / Skew。不同 20.10 补丁和 UI 模式请以本机 man 为准。

### 九、Clock Tree Debugger：实际定位步骤

:::fig stage3-l24-7.png | 图 7：CTD 树状视图和 Layout View 交叉定位的概念示意，不是软件截图。
:::

#### 9.1 打开 CTD

```tcl
# 打开 Clock Tree Debugger，看树结构和各点到达时间
gui_ctd_open
```

#### 9.2 高亮从 Clock Root 到目标 Sink 的路径

```tcl
# 教学示例：将目标 Pin 替换为真实 Clock Sink Pin
gui_ctd_highlight \
    -to u_blk/u_ff0/CK \
    -index 3
```

Innovus 19.10 命令参考说明，gui_ctd_highlight 可以从 Clock Root 高亮到指定 Sink；`-index 3` 是示例绿色路径颜色。

#### 9.3 GUI 实际操作步骤

- 恢复已经完成 CTS 的 Post-CTS 数据库。
- 从 Clock 菜单打开 CCOpt Clock Tree Debugger。
- 在 Clock Tree Viewer 中展开目标 Clock Tree。
- 找到异常 Skew Group 中的最大 / 最小 Arrival Sink。
- 选中 Sink，使用 Highlight Clock Path 高亮从 Root 到 Sink 的完整路径。
- 在 Layout View 中观察该路径的 Buffer、Wire、Macro 和 Placement Blockage。
- 记录目标分支与共享上游分支。
- 对照 report_ccopt_skew_groups，判断异常来自 Cell Delay、Wire Delay 还是 Sink 定义。

**真实界面说明** 本课后面的 Innovus 截图只标注了 Clock / ECO / Timing 菜单。CTD 结构图是教学示意，不冒充实际软件运行截图。

### 十、ECO 前后报告：必须检查目标组和其他组

:::fig stage3-l24-8.png | 图 8：目标 Skew Group 改善后，还要确认其他组和 Setup / Hold 没有被破坏。数值均为虚构示例。
:::

#### 10.1 ECO 前保存报告

```tcl
# 报时钟树整体情况：skew、insertion delay、buffer 数量
report_ccopt_clock_trees \
    -file reports/eco_before_clock_trees.rpt
report_ccopt_skew_groups \
    -file reports/eco_before_skew_groups.rpt
timeDesign -postCTS \
    -outDir reports/eco_before_setup
timeDesign -postCTS -hold \
    -outDir reports/eco_before_hold
```

#### 10.2 ECO 后再次生成相同报告

```tcl
# 报时钟树整体情况：skew、insertion delay、buffer 数量
report_ccopt_clock_trees \
    -file reports/eco_after_clock_trees.rpt
report_ccopt_skew_groups \
    -file reports/eco_after_skew_groups.rpt
timeDesign -postCTS \
    -outDir reports/eco_after_setup
timeDesign -postCTS -hold \
    -outDir reports/eco_after_hold
```

| 检查项 | ECO 前后比较内容 |
|---|---|
| 目标 Skew Group | Skew、Max / Min Insertion Delay |
| 其他 Skew Group | 是否出现新 Skew 违例 |
| Clock Tree | Buffer / Inverter 数量、Tree Level、Area |
| Clock DRV | Transition、Cap、Fanout 是否变化 |
| Setup | WNS / TNS、关键路径 |
| Hold | WNS / TNS、Hold Violation 数量 |
| 物理实现 | 新增 / 移动实例、合法化、ECO Route 结果 |

**验收原则** 只要 Clock Tree 发生了物理修改，就必须检查所有受影响的 Clock Tree / Skew Group，并重新分析 Setup / Hold。不能只凭目标分支的 Skew 变好就判定 ECO 成功。

### 十一、ECO 常见失败原因

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| 目标 Skew 没改善 | 根因不是 Buffer，而是约束 / Sink 定义 / 路由负载 | 回到 CTD 和报告重新诊断 |
| 其他 Skew Group 变差 | 共享上游 Buffer 或重叠 Skew Group 被影响 | 检查共享节点和所有相关组 |
| Clock DRV 变多 | 新 Buffer / Resize 后上游负载或布线发生变化 | 检查前级 Transition / Cap 和新拓扑 |
| ECO Route 失败 | 局部没有可用 Routing Resource 或被 Blockage 阻挡 | 检查层资源、PG Stripe 和局部通道 |
| Refine Placement 后出现 Overlap | 细化放置未能完成合法化或受阻挡影响 | 运行 checkPlace 并处理非法实例 |
| 时序报告不一致 | Timing Update 未完成或报告 View 不一致 | 确认 timing update 和活动 MMMC Views |
| 手工替换 Buffer 后 CCOpt 报错 | 数据库中的 Clock Tree 对象与物理实例不一致 | 恢复 Checkpoint，使用受支持的 Clock Repair 流程 |

### 十二、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l24-9.png | 图 9：你提供的真实 Innovus 20.10 主界面，标注 ECO / Clock / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第二十三课物理质量检查通过的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 点击 ECO 菜单，熟悉 Optimize Design / ECO 相关入口。
- 点击 Timing 菜单，熟悉时序报告入口。
- 先运行 report_ccopt_clock_trees 和 report_ccopt_skew_groups 保存基线。
- 使用 CTD 选择异常 Sink 并高亮 Clock Path。
- 确认根因后再决定是否修改 Skew Group 定义或执行物理 Clock Repair。

真实截图没有载入设计，也没有展开 ECO 下拉菜单，因此这里只标注真实菜单位置，不伪造实际 ECO 对话框或 Clock Tree Repair 结果。

### 十三、完整 Tcl：Clock Tree ECO 诊断与验收模板

本模板先保存基线、生成报告、打开 CTD。物理修复命令留作项目确认后的可选步骤，不会自动对数据库执行危险修改。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - Clock Tree ECO Review
# 教学模板：先核对本机 man / 项目 Flow
# =========================================================
set run_id "clock_tree_eco_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save a clean pre-ECO checkpoint
saveDesign "$chk_dir/before_clock_eco.enc"
# 2. Baseline clock tree / skew reports
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees_before.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups_before.rpt"
# 3. Baseline Setup / Hold timing
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 4. Open Clock Tree Debugger
gui_ctd_open
# 5. Highlight the suspicious sink path
# Replace with a real pin from the report.
# gui_ctd_highlight -to u_blk/u_ff0/CK -index 3
# 6. Optional: modify the in-memory skew group definition
# ONLY if the clock sink / ignore pin definition is proven wrong.
# modify_ccopt_skew_group \
#     -skew_group clk_sys/func \
#     -add_sinks {u_blk/u_ff0/CK}
# 7. Physical clock repair is flow- and stage-dependent.
# Check the local command first:
# man clock_post_route_repair
# Do not blindly rerun it after ccopt_design if the repair
# is already integrated into the CCOpt flow.
#
# clock_post_route_repair \
#     -enable_skew_repair true \
#     -enable_drv_repair true \
#     -enable_refine_place true \
#     -enable_routing_eco true \
#     -enable_timing_update true
# 8. After the approved ECO flow, regenerate reports
# report_ccopt_clock_trees \
#     -file "$rpt_dir/clock_trees_after.rpt"
# report_ccopt_skew_groups \
#     -file "$rpt_dir/skew_groups_after.rpt"
# timeDesign -postCTS -outDir "$rpt_dir/setup_after"
# timeDesign -postCTS -hold -outDir "$rpt_dir/hold_after"
# 9. Save only after reports have been reviewed
# saveDesign "$chk_dir/after_clock_eco.enc"
puts "CLOCK TREE ECO REVIEW TEMPLATE FINISHED: $run_id"
```

**重要** 模板默认不会自动执行物理 ECO。先诊断，再由项目负责人批准修改；完成物理修复和布线更新后，再取消注释相应报告与保存步骤。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，确认 Top Name、Run ID 和 Innovus 20.10 版本。
2. 保存 before_clock_eco.enc。
3. 生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups 基线报告。
4. 运行 timeDesign -postCTS 和 timeDesign -postCTS -hold。
5. 打开 CCOpt Clock Tree Debugger，选取一个 Skew Group。
6. 找到该组中最大 / 最小 Clock Arrival 的 Sink。
7. 用 gui_ctd_highlight 高亮异常 Sink 的 Clock Path。
8. 记录该路径上的 Clock Buffer / Inverter / Net 和物理位置。
9. 检查目标 Sink 是否属于多个 Skew Group。
10. 判断问题属于 Clock Tree Spec 定义、Cell Delay、Wire Delay 还是 Clock DRV。
11. 如果是 Sink / Ignore Pin 定义错误，编写 modify_ccopt_skew_group 修改脚本，但先不执行。
12. 如果需要物理 Clock Repair，先检查本机 man clock_post_route_repair 和项目 Flow。
13. 在项目批准的修复分支中执行 ECO，并保存修复 Log。
14. 重新生成所有相关 Skew Group、Clock Tree、Setup / Hold 报告。
15. 比较目标组与其他组，确认没有新的 Skew / DRV / Setup / Hold 问题。
16. 保存 after_clock_eco.enc、报告、Log 和 CTD 关键路径截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Clock Tree ECO 的目的是什么？ | 在已有时钟树上做受控最小修改，尽量保留其他合格分支 |
| 2 | Clock Tree Graph 与 Skew Group 有什么区别？ | 前者描述 CTS 管理的物理时钟网络，后者定义平衡约束 |
| 3 | 为什么局部修改可能影响其他 Skew Group？ | 多个 Skew Group 可以共享 Source / Sink 或上游物理节点 |
| 4 | modify_ccopt_skew_group 会直接移动 Buffer 吗？ | 不会，只修改内存中的 Clock Tree Specification |
| 5 | Ignore Pin 的作用是什么？ | 指定 Skew Group 不再考虑到达该 Pin 的延迟，也不继续通过该 Pin 平衡 |
| 6 | 为什么不能直接 dbSet 修改 Clock Buffer Master？ | 可能破坏 CCOpt 内部对象、实例库合法性、Placement 和 Routing 一致性 |
| 7 | clock_post_route_repair 用于什么？ | 修复路由步骤后 Clock Tree DRV / Skew，可通过 Resize 或 Buffering |
| 8 | 为什么 ccopt_design 后不一定需要手工再跑 clock_post_route_repair？ | 该修复已集成在 CCOpt 的时钟布线后处理流程中 |
| 9 | CTD 的 gui_ctd_highlight 用来做什么？ | 高亮从 Clock Root 到指定 Sink 的时钟路径 |
| 10 | ECO 后为什么要检查所有相关 Skew Group？ | 共享上游节点或重叠 Skew Group 可能受到影响 |
| 11 | ECO 后为什么要重新跑 Setup / Hold？ | 时钟单元、布线和 Clock Arrival 发生变化 |
| 12 | 什么情况下不应该执行物理 ECO？ | 根因是约束或 Sink 定义错误、尚未备份、或项目 Flow 未批准 |

:::pitfall 把「改 Spec」当成「改树」
**现象**：想让某个分支晚一点到，改了 `modify_ccopt_skew_group` 的 skew 目标，然后直接报时序，发现一点没变。

**事实**：改 Spec 只是**改目标**，不会立刻移动任何 buffer。目标是「下次建树/优化时工具要努力的方向」。

**两类动作的区别**：

| 动作 | 改什么 | 生效时机 |
|---|---|---|
| 改 Spec（skew target 等） | **目标值** | 需要再跑一次平衡/优化才生效 |
| 改物理树（ecoAddRepeater 等） | **实际的 buffer 和连线** | 立刻生效 |

**后果**：只改目标不重跑，等于什么都没做，还以为是没生效。

**做法**：想改目标 → 改完必须触发一次重新平衡；想立刻见效 → 直接用 ECO 命令动物理树。
:::

:::pitfall 只调一个 skew group，不管它对别的影响
**现象**：某个 group 的 skew 收不住，把它的 target 调松，这个 group 好了，但别的地方开始违例。

**事实**：不同 skew group 的树**部分共享**（共同的上游主干）。你改下游的平衡，上游的负载分布也会变。

**后果**：按下葫芦浮起瓢，最后整体反而更差。

**做法**：
1. 改之前先在 Clock Tree Graph 里看这两个 group **共享了哪一段**；
2. 改完不只是看目标 group，**所有相关 group 的报告都要重看**；
3. 如果共享路径很深，考虑改物理树（在分叉点之后加/减 buffer）而不是改目标。
:::

:::pitfall 局部 skew 异常就直接加 buffer
**现象**：看到某个分支晚，直接在那条分支上加 buffer 把它拉长。

**事实**：先要判断**为什么**它晚。可能是：

| 原因 | 表现 | 正确修法 |
|---|---|---|
| 分支物理太长 | 该分支 net delay 特别大 | 加 buffer 分段，或改用更好的层 |
| 该分支 sink 少但驱动力弱 | 该分支 cell delay 大 | 换驱动更强的 buffer |
| 上游主干负载不均 | 多个分支都在同一段拖累 | 在分叉点调整，而不是末端加 |
| 约束本身有问题 | 目标定得不合理 | 改目标，不是改树 |

**后果**：不诊断就加 buffer，可能越加越糟（树更深、延迟更大、还占面积）。

**做法**：先在 Clock Tree Graph 定位是 net delay 大还是 cell delay 大，再决定动哪儿。
:::

:::pitfall ECO 之后不复验全局
**现象**：ECO 把目标问题修好了，直接交。

**事实**：ECO 改动了共享结构，可能在其他地方引入新问题。

**必须复验四项**：
- skew（所有 group，不只是改的那个）
- insertion delay（整体有没有变长）
- setup / hold（延迟变了，时序跟着变）
- DRV（新加的 buffer 可能带来 transition / cap 问题）

**后果**：局部修好了，全局变差，而你以为 ECO 是安全的。
:::

:::quiz
Clock Tree ECO 和重跑 CTS 分别适合什么场景？| ECO 适合局部问题（某几条路径 skew 大、某个分支延迟异常），速度快、风险小。重跑适合结构性问题（大部分分支都不对、或者前面改了 macro 位置导致树完全失效），局部改已经救不回来了。
「改 Spec」和「改物理树」有什么区别？| 改 Spec 是改目标值（工具下次优化时的努力方向），不会立刻动任何 buffer，必须再跑一次平衡才生效。改物理树是直接加/删/换 buffer 和连线，立刻生效但影响真实结构。
为什么改一个 skew group 会影响其他 group？| 因为不同 group 的树部分共享（共同的上游主干）。改下游的平衡会改变上游的负载分布，从而影响共享路径上的其他分支。
局部 skew 异常时，怎么判断该加 buffer 还是别的方法？| 先在 Clock Tree Graph 里定位：如果是 net delay 特别大（分支物理太长）→ 加 buffer 分段或换层；如果是 cell delay 大（驱动弱）→ 换强驱动；如果是上游负载不均 → 在分叉点调整；如果是约束本身不合理 → 改目标而不是改树。
Clock Tree ECO 之后必须复验哪几项？| skew（所有 group）、insertion delay（是否变长）、setup/hold（延迟变了时序跟着变）、DRV（新 buffer 可能带来 transition/cap 问题）。不能只看改动的那个 group。
什么时候应该用 clock_post_route_repair？| 在 route 之后，因为布线引入了真实的 RC 和串扰，导致时钟时序变差时。它做的是布线后的时钟修复，和建树阶段的 ECO 是不同阶段的事。
为什么说 ECO 比重新建树「风险小但需要更小心」？| 风险小是因为只动局部、算力省、不会推翻已收敛的结果。需要更小心是因为树是共享结构，局部改动会牵动全局平衡，稍不注意就按下葫芦浮起瓢。
:::

:::check
- 能判断什么情况用 ECO、什么情况必须重跑 CTS
- 能区分「改 Spec（目标）」与「改物理树（结构）」两类动作
- 能说清为什么改一个 skew group 会波及其他 group
- 会在 Clock Tree Graph 里定位 net delay 大还是 cell delay 大
- 能根据诊断结果选择加 buffer / 换驱动 / 调分叉 / 改目标
- 知道 ECO 后必须复验 skew、insertion delay、setup/hold、DRV 四项
- 能说出 clock_post_route_repair 的适用阶段
:::

### 十五、本课总结与下一课

- 理解 Clock Tree ECO 的目标是最小化修改并保留已合格结构。
- 能够从 Clock Tree / Skew Group 报告定位局部问题。
- 理解 Clock Tree Graph 与 Skew Group 的关系。
- 掌握 modify_ccopt_skew_group 的 Sink / Ignore Pin 调整语法。
- 知道 Skew Group 定义修改不等于物理 ECO。
- 理解 clock_post_route_repair 的作用和适用时机。
- 能够使用 CTD 和 gui_ctd_highlight 定位目标 Clock Path。
- 能够比较 ECO 前后所有相关 Skew Group、Setup、Hold 和 DRV。
- 建立安全的 Clock Tree ECO 备份、执行和验收流程。

下一课：CTS 第 9 / 14 课时 第二十五讲：多时钟域、Generated Clock 与 Clock Gating 的 CTS 处理实战。重点学习多时钟关系、Generated Clock Tree、Clock Gate Sink、Stop / Ignore / Exclude Pin、MMMC Skew Group，以及不同工作模式下的时钟树平衡。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Clock Tree Synthesis：Manual Setup and Adjustment of the Clock Specification、Modifying Skew Groups、Skew Group Ignore Pins，pp. 503–507。

2. Cadence Innovus Stylus Common UI Text Command Reference, Product Version 19.10（April 2019），Clock Tree Synthesis Commands：clock_post_route_repair，pp. 484–485。

3. Cadence Innovus Stylus Common UI Text Command Reference, Product Version 19.10，Clock Tree Synthesis Commands：gui_ctd_highlight、gui_ctd_open，pp. 594–600。

4. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：CCOpt Clock Tree / Skew Group reporting and post-CTS flow.

5. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology，课程内容涵盖 CTS 配置、Clock Tree Debugger、树分析和 QoR 调优。

版本说明：用户实际软件为 Innovus 20.10。本课以 Legacy Tcl / CCOpt 语法解释概念，参考公开的 Innovus 19.10 / 19.11 文档。clock_post_route_repair 在 19.10 Stylus Common UI 命令参考中有记录；是否适用于当前 20.10 补丁 / UI 模式必须先运行本机 man clock_post_route_repair 确认。若本机不支持，不要照抄；遵循项目既定 CCOpt / ECO Flow。

所有示例时钟名、Skew Group 名、Pin 名和数值均为教学占位符，不代表用户真实设计。正式 ECO 必须在数据库副本上执行，并遵循项目 CTS / Timing Signoff 规范。
:::interview 面试题 · Clock Tree ECO
?Clock Tree ECO 和重跑 CTS 各适用什么场景？| ECO 适合局部少量问题（几条路径 skew 大、某个分支延迟异常），快且风险小；重跑适合结构性问题（大部分分支都不对、macro 位置大改导致树失效），局部改已经救不回来。| 追问：怎么判断是局部还是结构性？答：看 skew 违例是集中在少数分支还是散布全树。
「改 Spec」和「改物理树」有什么区别？| 改 Spec 是改目标值（工具下次优化的努力方向），不会立刻动任何 buffer，必须再跑一次平衡才生效；改物理树是直接加/删/换 buffer 和连线，立刻生效但影响真实结构。| 追问：想让某个分支立刻晚一点到，该怎么改？答：用 ecoAddRepeater 在它的独占段加 buffer。
为什么改一个 skew group 会影响其他 group？| 因为不同 group 的树部分共享（共同的上游主干）。改下游的平衡会改变上游的负载分布，从而影响共享路径上的其他分支。| 追问：所以改之前要做什么？答：先看这个分支被哪几个 group 共享，改完所有相关 group 都要验。
局部 skew 异常时，怎么判断该加 buffer 还是别的方法？| 先在 Clock Tree Graph 定位：net delay 大（分支太长）→ 加 buffer 分段或换层；cell delay 大（驱动弱）→ 换强驱动；上游负载不均 → 在分叉点调整；约束本身不合理 → 改目标。| 追问：不看就加 buffer 会怎样？答：可能越加越糟，树更深、延迟更大、还占面积。
Clock Tree ECO 之后必须复验哪几项？| skew（所有 group）、insertion delay（是否变长）、setup/hold（延迟变了时序跟着变）、DRV（新 buffer 可能带来 transition/cap 问题）。| 追问：只看改动的那个 group 行不行？答：不行，树是共享结构，别的 group 可能被牵连。
:::
