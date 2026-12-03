---
id: 03-53-innovus-lesson22
no: 54
stage: 3
title: 第 24 课时｜Post-CTS DRV 修复与时钟/数据路径质量
en: Lesson 22: Post-CTS DRV Fixing and Path Quality
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: DRV 全称 Design Rule Violation，中文叫设计规则违例。本课重点学习三种常见电气约束。
---

## 第 24 课时｜Post-CTS DRV 修复与时钟/数据路径质量 {#l24}

:::goal 能说出四类基本 DRV（max transition / max capacitance / max fanout / max length）各自在防什么；能解释为什么时钟网络和数据网络的 DRV 要求不一样；能读懂 DRV 报告，定位到具体是哪个网络、超了多少、什么原因；能在 buffer sizing、buffer insertion、拆扇出三种修法之间做选择，并说出各自代价；能按「先修 DRV、再修 hold、回头看 setup」的顺序收敛；能判断 DRV 是否达到可以进 detailed route 的标准。
:::
:::scene 时序（setup/hold）管的是「快慢」，DRV 管的是「信号质量」。一个信号如果边沿太缓、带不动负载、扇出太多、线拉得太长，即便时序数字好看，实际也可能采错、可靠性和寿命都会打折。**DRV 不过关，等于这个设计只是「纸面上能跑」。** 这一课讲四类 DRV 怎么查、怎么修。
:::

### 一、什么是 DRV？为什么 CTS 后必须检查？

:::fig stage3-l22-1.png | 图 1：Max Transition、Max Capacitance、Max Fanout 三类电气规则的儿童化示意图。
:::

DRV 全称 Design Rule Violation，中文叫设计规则违例。本课重点学习三种常见电气约束。

| 类型 | 中文 | 检查什么 |
|---|---|---|
| Max Transition | 最大信号转换时间 | 信号边沿是否太慢 |
| Max Capacitance | 最大电容 | 驱动端负载电容是否超限 |
| Max Fanout | 最大扇出 | 输出端负载是否超过允许范围 |

#### 1.1 DRV 和 DRC 有什么区别？

- DRV：主要检查电气约束，例如 Transition、Capacitance、Fanout。
- DRC：主要检查物理几何规则，例如金属间距、线宽、Via、短路和天线效应。

**必须记住** Post-CTS DRV 全部通过，不代表 Detailed Routing 的 DRC 已经全部通过。两者必须分阶段验收。

#### 1.2 DRV 修复的整体思路

- 找到违反约束的 Net 或 Pin。
- 查看实际值和允许值。
- 判断是 Driver 太弱、负载太大，还是 Fanout 太多。
- 选择 Resize、Buffer Insertion 或其他适当修复方式。
- 重新运行时序和 DRV 报告。
- 确认 Setup、Hold 没有因为 DRV 修复而恶化。

:::term Max Transition | 最大转换时间
信号从低电平变到高电平（或反过来）最多允许多长时间。时间太长，边沿太缓，接收端可能识别错误，而且短路功耗会急剧上升。
:::

:::term Max Capacitance | 最大负载电容
一个单元的输出最多能带多大的电容负载。超了就是「小马拉大车」，驱动能力不足，边沿变缓、延迟变大。
:::

:::term Max Fanout | 最大扇出
一个输出最多能连几个输入。太多意味着负载分散且总电容大，同样导致驱动不足。
:::

:::term Max Length | 最大线长
一根线最长允许多少。太长则电阻电容都大，延迟和信号质量都受影响，而且容易受串扰。
:::

### 二、Max Transition：最大信号转换时间

:::fig stage3-l22-2.png | 图 2：快边沿与慢边沿对比；慢边沿可能违反 Max Transition。
:::

Transition 就是信号从低电平变成高电平，或者从高电平变成低电平所经历的转换时间。

| 情况 | 特点 | 结果 |
|---|---|---|
| 边沿很快 | Transition 较小 | 通常更容易满足最大转换时间 |
| 边沿很慢 | Transition 较大 | 可能违反 Max Transition，增加延迟和不确定性 |

#### 2.1 为什么 Transition 会超限？

- 驱动 Buffer 太弱。
- 网络连接的负载太多。
- 网络线长太长。
- Wire Capacitance 太大。
- 上一级输入 Transition 本身就比较慢。
- 驱动单元选择不合理。

#### 2.2 如何检查 Max Transition？

```tcl
# 查看所有 Max Transition 违例
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
```

重点关注发生违例的 Pin、所属 Net、实际 Transition、最大允许值、违例程度和当前 Analysis View。

#### 2.3 Transition 修复方法

| 方法 | 作用 |
|---|---|
| Buffer Upsize | 增强驱动能力 |
| Buffer Insertion | 将大负载分成多个小负载 |
| 减少 Fanout | 减轻单个 Driver 的负担 |
| 优化网络结构 | 缩短过长的网络 |
| 更换合适单元 | 使用满足库约束的驱动单元 |

**约束不能随意改** 不能随意降低 set_max_transition 的约束值来掩盖实际违例，也不能随意放宽约束让报告变绿。必须遵循项目 SDC 和 Liberty 的真实要求。

### 三、Max Capacitance：最大电容

:::fig stage3-l22-3.png | 图 3：Driver 输出端看到的 Pin Capacitance 与 Wire Capacitance。
:::

把一个 Buffer 的输出想象成一台水泵，它需要推动后面的负载。负载越多、线路越长，驱动端看到的总电容通常越大。

简化理解：

C_total = C_pin + C_wire

- C_pin：下游单元输入 Pin 的电容总和。
- C_wire：网络布线产生的寄生电容。

实际寄生提取和时序分析还可能涉及耦合电容及有效电容模型。

#### 3.1 教学计算示例

假设某个 Buffer 的输出允许最大电容为 0.08 pF，实际连接后的负载为 0.10 pF。

0.10 pF > 0.08 pF，因此发生 Max Cap Violation。

**数值提醒** 0.08 pF 只是教学示例，不是你的 40nm PDK 实际参数。

#### 3.2 如何检查 Max Capacitance？

```tcl
# 查看所有最大电容违例
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
```

重点关注违例 Pin、所属 Net、实际电容、最大允许电容、违例程度和当前 Analysis View。

#### 3.3 Max Cap 修复方法

- 增强 Driver 驱动能力。
- 插入 Buffer，分担负载。
- 减少不合理的单点高负载。
- 优化网络拓扑和布线长度。
- 检查是否有不合理的负载建模。

**前后级联动** 增大 Driver 可能会增加前一级的输入电容，所以修复当前 Net 后，还必须检查前一级 Net 是否产生新的 DRV。

### 四、Max Fanout：最大扇出

:::fig stage3-l22-4.png | 图 4：一个 Driver 直连太多 Sink，与 Buffer Tree 分担负载的对比。
:::

Fanout 表示一个驱动端需要驱动的负载数量或负载权重。Fanout 太大时，一个单元可能无法稳定驱动所有下游负载。

#### 4.1 Fanout 太大的典型例子

- 一个 Reset 信号连接大量寄存器。
- 一个 Enable 信号控制很多模块。
- Test Mode / Scan Enable 信号连接大量单元。
- 某些控制信号跨越很大的物理范围。

#### 4.2 如何检查 Max Fanout？

```tcl
# 查看所有 Max Fanout 违例
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
```

Fanout 规则可能采用负载权重，不一定等于肉眼看到的 Pin 数量。需要结合库模型、SDC 和报告字段理解。

#### 4.3 Fanout 修复方法

- 在合适位置插入 Buffer Tree。
- 将一个大 Fanout Net 分成多个局部支路。
- 根据驱动能力和物理位置选择 Buffer。
- 重新检查每一级 Buffer 的 Max Transition 和 Max Cap。

**Innovus 特别注意** Cadence Innovus 19.11 用户指南说明：optDesign 默认不修复 Fanout 违例，需要提前打开 setOptMode -fixFanoutLoad true。

### 五、Clock Net 与 Data Net：两类网络不能混淆

:::fig stage3-l22-5.png | 图 5：Clock Path 由 CCOpt / CTS 管理，Data Path 由 Post-CTS 优化流程处理。
:::

| 对象 | 主要管理流程 | 遇到 DRV 时的处理思路 |
|---|---|---|
| Clock Net | CCOpt / CTS Clock Tree | 先检查 Clock Tree、Sink、Clock Cell、Route Type 和时钟目标 |
| Data Net | Post-CTS optDesign | 根据 DRV 类型检查 Driver、Load、Fanout 和数据路径 |

如果违例对象是 Clock Net，不要简单地把它当作普通 Data Net 处理。先确认它属于哪棵 Clock Tree，再检查 CCOpt 配置和时钟树结果。

如果违例对象是普通 Data Net，可以按项目流程使用 optDesign -postCTS -drv 修复。

**操作原则** 先识别对象类型，再选择优化流程。不要在 Clock Net 上随意手工插入普通 Buffer，避免破坏时钟树平衡和 CCOpt 数据库。

### 六、DRV 报告：如何读懂违例结果？

:::fig stage3-l22-6.png | 图 6：DRV 报告格式教学示意，数值均为虚构数据。
:::

DRV 报告的任务是告诉你：哪个约束被违反、哪些 Net / Pin 违反、违反多少、当前使用哪个 Analysis View。

#### 6.1 分别生成三类报告

```tcl
# Max Transition
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
# Max Capacitance
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
# Max Fanout
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
```

不同 Innovus 20.10 补丁和项目环境可能存在选项差异，执行前用本机 help report_constraint 核对。

#### 6.2 从 optDesign Summary 观察 DRV

Innovus optDesign 的最终 Summary 会列出 Max Cap、Max Transition、Max Fanout 等违例数量，并可将报告写入 -outDir 指定目录。

| Summary 字段 | 检查内容 |
|---|---|
| max_cap | 最大电容违例数量和最差违例程度 |
| max_tran | 最大转换时间违例数量和最差违例程度 |
| max_fanout | 最大扇出违例数量和最差违例程度 |
| WNS / TNS | DRV 修复后 Setup / Hold 是否受影响 |
| Density / Overflow | 是否因为新增单元造成局部拥塞 |

**不要把空报告当通过** 确认当前设计已加载、活动 View 正确、报告覆盖范围完整，并确认命令真正执行了相应检查。

### 七、Buffer Sizing：为什么要选择合适驱动能力？

:::fig stage3-l22-7.png | 图 7：弱 Buffer 与合适驱动 Buffer 的对比。
:::

当 Driver 太弱时，输出端的转换时间可能变长。工具可以通过 Cell Resize 将单元换成更合适的驱动强度。

| 调整方式 | 收益 | 代价 |
|---|---|---|
| BUF_X1 → BUF_X2 | 增强驱动能力，可能改善 Transition / Cap | 面积、功耗、前级输入电容增加 |
| BUF_X2 → BUF_X4 | 可驱动更大负载 | 可能产生不必要的面积和功耗 |
| 插入额外 Buffer | 分担负载、缩短单级驱动范围 | 增加单元、布线和局部拥塞 |

#### 7.1 为什么不能一味选择最大 Buffer？

- 更大的 Buffer 通常具有更大的输入电容，会增加前一级负载。
- 单元面积增加，可能使局部 Placement Density 变高。
- 动态功耗可能增加。
- 新增 Buffer 可能改变数据路径延迟和 Setup / Hold。
- 过强驱动不一定是最小面积或最小功耗的实现。

**正确原则** 选择满足电气约束、时序约束和项目功耗 / 面积预算的最小合适驱动能力，而不是无条件选择最大驱动单元。

### 八、Post-CTS DRV 修复流程

:::fig stage3-l22-8.png | 图 8：备份、报告、定位、修复、复查和验收的闭环。
:::

- 备份当前 Post-CTS 数据库。
- 生成 Max Transition / Max Cap / Max Fanout 报告。
- 识别违例对象是 Clock Net 还是 Data Net。
- 分析 Driver、Load、Wire、Fanout 和物理位置。
- 执行项目批准的 DRV 修复命令。
- 重新运行 Setup / Hold / DRV 报告。
- 确认面积、功耗和局部拥塞没有超出项目预算。
- 保存修复后的数据库和报告。

### 九、Innovus 20.10：optDesign -postCTS -drv

Cadence Innovus User Guide 19.11 明确列出以下命令用于只修复 DRV：

```tcl
# 只修复 Post-CTS DRV
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
```

这与下面的命令不同：

```tcl
# Post-CTS 综合优化：包含 DRV、Setup / Hold 等优化
optDesign -postCTS
```

如果当前只想进行 DRV 修复，应明确使用 -drv，避免无意中启动更广泛的时序优化。

**Fanout 提醒** 默认 optDesign 不修复 Fanout。若项目 Flow 需要 Fanout 修复，必须按要求提前设置 setOptMode -fixFanoutLoad true。

### 十、Max Fanout 修复的特殊配置

```tcl
# 开启 Fanout Load 修复
# 必须在 optDesign 运行之前设置
setOptMode -fixFanoutLoad true
# 然后按项目阶段运行优化
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fanout
```

Cadence 19.11 用户指南建议从第一次 optDesign -preCTS 开始，一直到最后一次 optDesign -postRoute 之前保持该模式设置。

**本课实际操作提醒** 如果之前没有打开 Fanout 修复选项，不要假设现在设置后就自动补齐所有历史阶段的优化。先核对项目 Flow 和当前数据库状态，再决定是否进行增量修复。

### 十一、DRV 修复后：重新检查 Setup / Hold

DRV 修复会改变 Buffer、Cell Size、Net Topology 和负载，因此必须重新进行时序分析。

```tcl
# 修复前 Setup
timeDesign -postCTS \
    -outDir reports/postCTS_setup_before_drv
# 修复前 Hold
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before_drv
# 执行 DRV 修复
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
# 修复后 Setup
timeDesign -postCTS \
    -outDir reports/postCTS_setup_after_drv
# 修复后 Hold
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_after_drv
```

| 检查项目 | 修复前后都要确认 |
|---|---|
| Setup WNS / TNS | 是否因 Driver Resize / Buffer Insertion 变差 |
| Hold WNS / TNS | 是否因数据路径变化产生新的 Hold 违例 |
| Max Transition | 是否全部满足项目电气约束 |
| Max Capacitance | 是否全部满足项目电气约束 |
| Max Fanout | 是否全部满足项目电气约束 |
| Area / Density | 新增单元是否导致面积和拥塞超预算 |

### 十二、GUI：Innovus 20.10 菜单定位

:::fig stage3-l22-9.png | 图 9：你提供的真实 Innovus 20.10 主界面，标注 Timing / Clock 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第二十课 CTS 完成并保存的 Post-CTS 数据库，或使用当前 Post-CTS 修复分支。
- 确认底部不再显示 Not in Memory。
- 点击顶部 Timing 菜单，查找 Timing / Constraint 报告入口。
- 点击 Clock 菜单，查找 Clock Tree 相关检查入口。
- 在 Tcl Console 中运行 report_constraint，分别检查三类 DRV。
- 运行 optDesign -postCTS -drv 前先保存 Checkpoint。
- 修复后重新生成 DRV 和 Timing 报告。

你提供的真实截图没有载入设计，也没有展开 Timing 下拉菜单。因此本课只标注真实菜单位置，不伪造实际报告窗口或真实修复结果。

### 十三、常见 DRV 修复问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Max Transition 仍超限 | Driver 太弱、负载太大、Wire 太长 | 检查 Driver、Load、Net Length、Buffer Sizing |
| Max Cap 修复后又出现新的 Max Tran | Driver 变大或网络拓扑改变 | 重新检查前一级和当前级的负载 |
| Max Fanout 没有减少 | 未打开 fixFanoutLoad，或对象受限制 | 核对 setOptMode -fixFanoutLoad true |
| Buffer 插入失败 | 局部没有合法位置或实例受 Dont Touch 保护 | 检查 Placement Density、Blockage 和 Dont Touch |
| DRV 修复后 Setup 变差 | Resize / Buffer 改变数据路径延迟 | 重新分析关键 Setup Path |
| DRV 修复后 Hold 变差 | 数据路径最小延迟或 Clock / Data 关系变化 | 重新运行 Post-CTS Hold 分析 |
| Clock Net 仍有 DRV | 时钟树本身的约束、Cell 或 Route Type 问题 | 用 CCOpt / Clock Tree 专项流程定位 |
| DRV 清零但 DRC 仍有违例 | 电气检查通过不等于几何布线通过 | 进入 Detailed Route 后做 DRC / Antenna 检查 |

**重要区别** Post-CTS DRV 优化不是 Detailed Routing 的几何 DRC 修复。短路、Spacing、Via Enclosure、Antenna 等问题需要在相应布线和验证阶段处理。

### 十四、完整 Tcl：Post-CTS DRV 检查与修复模板

下面是教学模板。建议在 Post-CTS 数据库副本上执行，并替换 Run ID、目录和项目 Flow 设置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - PostCTS DRV Check / Fix
# 教学模板：所有命令需在本机 help / man 核对
# =========================================================
set run_id "postcts_drv_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save a clean checkpoint
saveDesign "$chk_dir/before_drv_fix.enc"
# 2. Timing baseline
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 3. Report DRV violations separately
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
# 4. Fanout repair mode
# Enable according to the project flow before optDesign.
setOptMode -fixFanoutLoad true
# 5. Repair only DRVs
optDesign -postCTS -drv \
    -outDir "$rpt_dir/drv_fix"
# 6. Re-run DRV reports
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
# 7. Re-check timing after repair
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
# 8. Save reviewed database
saveDesign "$chk_dir/after_drv_fix.enc"
puts "POST-CTS DRV REVIEW FINISHED: $run_id"
```

**Clock Net 特别说明** 如果报告中的违例属于 Clock Net，先通过 Clock Tree / CCOpt 专项报告定位，不要直接把普通 Data Net 的修复方法照搬到时钟树。

### 十五、进入 Detailed Routing 前的质量验收

:::fig stage3-l22-10.png | 图 10：Post-CTS 电气 DRV 和 Detailed Routing 几何 DRC 是两道不同检查。
:::

| 验收项目 | 需要提供的证据 |
|---|---|
| Max Transition | 全部活动 View 的 DRV 报告 |
| Max Capacitance | 全部活动 View 的 DRV 报告 |
| Max Fanout | Fanout 报告及修复模式记录 |
| Setup Timing | Post-CTS Setup 报告 |
| Hold Timing | Post-CTS Hold 报告 |
| Clock Tree | Clock Tree / Skew Group 报告 |
| Placement / Density | 合法化、密度和拥塞报告 |
| Database / Log | 修复后的 Checkpoint、Run ID 和 Innovus Log |

**验收原则** 本课只建立进入 Detailed Routing 前的 Post-CTS 电气质量检查方法。具体 DRV 允许值、剩余违例 Waiver 和是否允许进入下一阶段，必须按项目规范决定。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 版本。
2. 保存 before_drv_fix.enc。
3. 运行 timeDesign -postCTS，保存 Setup 和 DRV 基线报告。
4. 分别运行 Max Transition、Max Capacitance、Max Fanout 报告。
5. 挑选一条 Max Transition 违例，记录 Net、Driver、实际 Transition 和最大允许值。
6. 挑选一条 Max Cap 违例，记录 Driver Pin、总电容和最大允许电容。
7. 挑选一条 Max Fanout 违例，记录输出 Pin、Fanout 负载和下游 Sink。
8. 确认每条违例属于 Clock Net 还是 Data Net。
9. 检查项目是否已打开 setOptMode -fixFanoutLoad true。
10. 按项目 Flow 执行 optDesign -postCTS -drv。
11. 重新运行三类 DRV 报告。
12. 重新运行 Setup / Hold Timing。
13. 比较优化前后 WNS、TNS、DRV 数量、面积、密度和新增 Buffer 数量。
14. 保存 after_drv_fix.enc、报告、Log 和关键违例截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | DRV 是什么？ | Design Rule Violation，设计规则违例 |
| 2 | Max Transition 检查什么？ | 信号边沿转换时间是否超过最大允许值 |
| 3 | Max Capacitance 检查什么？ | 驱动端看到的总负载电容是否超限 |
| 4 | Max Fanout 检查什么？ | 输出端负载数量或权重是否超过限制 |
| 5 | DRV 与 DRC 有什么区别？ | DRV 是电气约束；DRC 是物理几何规则 |
| 6 | 为什么 Max Cap 修复后还要检查前一级？ | 更大 Driver 可能增加前一级输入电容 |
| 7 | optDesign -postCTS -drv 的作用是什么？ | 只执行 Post-CTS DRV 修复 |
| 8 | 为什么默认 optDesign 不一定修 Fanout？ | 需要提前设置 setOptMode -fixFanoutLoad true |
| 9 | Clock Net 有 DRV 时应该怎么处理？ | 先使用 CCOpt / Clock Tree 专项流程定位，不盲目当作普通 Data Net |
| 10 | DRV 修复后为什么要重新跑 Setup / Hold？ | Buffer / Resize 会改变延迟和负载 |
| 11 | DRV 清零是否代表 DRC 清零？ | 不是；Detailed Routing 仍要做几何 DRC 检查 |
| 12 | 进入 Detailed Routing 前需要保存什么？ | Post-CTS 数据库、DRV / Timing 报告、Run ID 和 Log |

:::pitfall 以为把违例单元换成最大驱动就能修 DRV
**现象**：看到 transition 违例，把相关 buffer 全换成 X16、X20。

**事实**：大驱动确实能改善 transition，但代价是面积和漏电暴涨，而且**可能把别处的密度挤爆**。

**后果**：DRV 修好了，但面积超预算、功耗超标、局部密度上升导致后面 route 绕不通。

**正确顺序**：
1. **先拆扇出**（插 buffer 分担负载）——最省面积的做法；
2. **再考虑 sizing**（换大驱动）——只在拆无可拆时用；
3. 换的时候只动真正必要的几级，不要整条路径全换。
:::

:::pitfall 用数据网络的 DRV 标准去查时钟网络
**现象**：跑 DRV 检查时用同一套 max_transition 约束查时钟和数据，结果时钟一片违例。

**事实**：时钟和数据的要求**根本不同**：

| | 时钟网络 | 数据网络 |
|---|---|---|
| transition | **要求更严**（200ps 量级） | 可以宽一些（400ps 量级） |
| 为什么 | 时钟边沿缓会导致触发器采样出错 | 数据只需在窗口内稳定 |

**后果**：用数据的标准查时钟，时钟看着没问题，实际采样已经不稳；用时钟的标准查数据，会修一堆不必要的违例。

**做法**：分别设置，命令上通常用 `-clock_path` 和 `-data_path` 两个参数区分。
:::

:::pitfall 修完 DRV 不回头看时序
**现象**：DRV 全绿了，直接准备进 route。

**事实**：修 DRV 的动作（插 buffer、换驱动）都会改变延迟，**必然影响 setup 和 hold**。

**后果**：DRV 修好了，setup 或 hold 反而变差，到 route 阶段才发现，改动代价更大。

**做法**：修完 DRV 必须重新报 setup 和 hold，确认两者都没恶化。这也是「DRV → hold → setup」这个顺序里 setup 放最后的原因。
:::

:::pitfall 只看违例数量，不看超了多少
**现象**：报告说有 500 个 transition 违例，觉得太多了，慌了。

**事实**：要看**超了多少**，而不只是数量：

| 情况 | 严重程度 |
|---|---|
| 500 个违例，但只超 1%~2% | 轻微，可能可以 waiver |
| 5 个违例，但超了 50% | **严重**，必须修 |

**后果**：盯着数量去修一堆轻微违例，浪费大量算力和面积；真正严重的几个反而没优先处理。

**做法**：按**超标幅度**排序，先修超得最多的。
:::

:::quiz
四类基本 DRV 分别是什么？各自在防什么？| max transition（转换时间）：防边沿太缓导致识别错误和短路功耗；max capacitance（负载电容）：防小马拉大车导致延迟变大；max fanout（扇出）：防一个输出带太多输入导致驱动不足；max length（线长）：防长线电阻电容大、延迟大、易受串扰。
时钟网络和数据网络的 DRV 要求为什么不同？| 时钟对 transition 要求更严（200ps 量级），因为时钟边沿缓会直接导致触发器采样出错；数据可以宽一些（400ps 量级），只需在采样窗口内稳定。所以要用 -clock_path 和 -data_path 分别设置。
修 DRV 的三种方法，优先级应该怎么排？| 先拆扇出（插 buffer 分担负载，最省面积）→ 再考虑 buffer sizing（换大驱动，代价是面积和漏电）→ sizing 时只动真正必要的级。全换大驱动会让面积功耗暴涨、密度挤爆。
为什么修完 DRV 必须回头看时序？| 因为修 DRV 的动作（插 buffer、换驱动）都会改变路径延迟，必然影响 setup 和 hold。不回头看，可能 DRV 修好了但时序变差，到 route 阶段才发现改动代价更大。
看 DRV 报告应该先看什么？为什么不能只看数量？| 先看超标幅度（超了多少百分比），再排序。500 个只超 1% 的轻微违例，危害小于 5 个超 50% 的严重违例。盯着数量会浪费算力修无所谓的，漏掉真正严重的。
Buffer sizing 和 buffer insertion 有什么区别？各适合什么场景？| Sizing 是把现有单元换成驱动更大的（不增加级数），适合负载略超、路径级数已合理的情况。Insertion 是插新 buffer 分担负载或分段驱动，适合扇出过大、线过长的情况。前者省面积但改善有限，后者效果明显但要占面积。
什么情况下 DRV 可以 waiver？| 超标幅度很小（1%~2%）、且不在关键路径上、或工艺本身允许的边界情况，可以书面记录为 waiver。但超幅度大、或在时钟路径上的，必须修，不能豁免。
:::

:::check
- 能列出四类基本 DRV 并说出各自防的是什么问题
- 能说清时钟与数据网络 DRV 要求的差异，以及为什么
- 会用 -clock_path / -data_path 分别设置约束
- 能按优先级选择拆扇出 / sizing / 插 buffer 三种修法
- 知道修 DRV 后必须回看 setup 和 hold
- 看报告会先看超标幅度而不是只看数量
- 能判断哪些 DRV 可以 waiver、哪些必须修
:::

### 十七、本课总结与下一课

- 理解 Max Transition、Max Capacitance、Max Fanout 三类 DRV。
- 知道电气 DRV 与几何 DRC 的区别。
- 能够分别生成三类 DRV 违例报告。
- 能够区分 Clock Net 与 Data Net 的修复流程。
- 理解 Buffer Sizing、Buffer Insertion 和 Fanout Buffer Tree。
- 掌握 optDesign -postCTS -drv 的作用。
- 知道 setOptMode -fixFanoutLoad true 的重要性。
- 能够比较 DRV 修复前后的 Setup / Hold / Area / Density。
- 完成进入 Detailed Routing 前的 Post-CTS 质量验收。

下一课：CTS 第 7 / 14 课时 第二十三讲：Post-CTS Placement 优化、拥塞改善与时钟树物理质量分析。重点学习 Buffer 插入后的局部密度、合法化、拥塞热点、Clock Tree 与 Macro / Placement 的关系，以及如何为 Detailed Routing 预留物理资源。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Optimizing Timing：Performing PostCTS Optimization，pp. 556–557。该章节说明 optDesign -postCTS、optDesign -postCTS -drv，以及默认不修复 Fanout、需要 setOptMode -fixFanoutLoad true。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Optimizing Timing：Results / DRV Summary，pp. 547–548。该章节说明 optDesign Summary 中的 max_cap、max_tran、max_fanout 违例数量和报告文件。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Using the NanoRoute Router：Detailed Routing，p. 596。该章节说明 Detailed Routing 的 Search-and-Repair 以及短路 / 间距等物理问题。

4. Innovus Placement Qualification Checks, pdVerse（2026-10-05）：DRV / Fanout 报告命令和 Post-CTS / Post-Route 资格检查。用于补充报告语法参考；命令选项仍以 Innovus 20.10 本机 help 为准。

版本说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，主要依据公开的 Innovus 19.11 文档。不同 20.10 补丁、项目脚本、SDC 和 PDK 可能存在差异，执行前请使用本机 man optDesign、man report_constraint、man setOptMode、man timeDesign 核对。

所有 Transition、Capacitance、Fanout 数值、报告示例和修复结果均为教学示意或虚构数据，不代表用户实际设计。正式通过标准必须使用项目 SDC、Liberty 和 Timing / CTS 预算。
:::interview 面试题 · DRV 修复
?四类基本 DRV 分别是什么？各自在防什么？| max transition（防边沿太缓导致识别错误和短路功耗）、max capacitance（防小马拉大车）、max fanout（防一个输出带太多输入）、max length（防长线电阻电容大、易受串扰）。| 追问：哪一类最难修？答：max transition，尤其时钟路径上要求严格，常常要插很多 buffer。
时钟网络和数据网络的 DRV 要求为什么不同？| 时钟对 transition 要求更严（200ps 量级），因为时钟边沿缓会直接导致触发器采样出错；数据可以宽一些（400ps 量级），只需在采样窗口内稳定。| 追问：怎么分别设置？答：set_max_transition 用 -clock_path 和 -data_path 两个参数区分。
修 DRV 的三种方法，优先级怎么排？| 先拆扇出（插 buffer 分担负载，最省面积）→ 再考虑 buffer sizing（换大驱动，代价是面积和漏电）→ sizing 时只动真正必要的级。| 追问：全部换大驱动会有什么问题？答：面积暴涨、功耗超标、密度挤爆导致 route 绕不通。
为什么修完 DRV 必须回头看时序？| 修 DRV 的动作（插 buffer、换驱动）都会改变路径延迟，必然影响 setup 和 hold。不回头看，可能 DRV 修好了但时序变差，到 route 阶段才发现改动代价更大。| 追问：看哪些指标？答：WNS、TNS、违例数，以及每个 view 分别看。
看 DRV 报告应该先看什么？| 先看超标幅度（超了多少百分比），再排序。500 个只超 1% 的轻微违例，危害小于 5 个超 50% 的严重违例。| 追问：什么情况可以 waiver？答：超标幅度很小、不在关键路径上、或工艺允许的边界情况，且要书面记录。
:::
