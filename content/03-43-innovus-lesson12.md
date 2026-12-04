---
id: 03-43-innovus-lesson12
no: 46
stage: 3
title: 第 14 课时｜Floorplan 与 PowerPlan 综合检查与项目交接
en: Lesson 12: Floorplan Review and Handoff
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Floorplan 合法性、利用率及拥塞检查。
---

## 第 14 课时｜Floorplan 与 PowerPlan 综合检查与项目交接 {#l14}

:::goal 能按七个维度做一次完整的 FP 验收（尺寸与利用率、IO Pin、Macro 摆放、Halo 与通道、Power 网格、DRC 与拥塞、数据库与脚本）；能说出每个维度「用哪个命令查、合格线是什么」；能在 GUI 里快速做一次全片审查（不靠报告也能看出明显问题）；能把这个阶段的成果整理成别人能接手的交付物，并验证新会话能恢复。
:::
:::scene Floorplan 和 Powerplan 都做完了，现在要交出去。**交之前必须自己验一遍**——因为接手的人（可能是 placement 的自己，也可能是同事）会默认你交的是合格的，不会重新验一遍。这一课就是那张验收清单：七个维度、每个维度怎么查、合格线在哪。**漏一项，问题就会在 placement 或 route 阶段才爆出来，那时改动成本已经翻倍。**
:::

:::fig fp-pp-p1-overview.jpg | 图 14-1 本套图解的一页式总览。Floorplan 规划 → PowerPlan 设计 → 综合检查 → 项目交接四个环节各有关注点（Die/Core 尺寸、宏单元与通道、IO 约束 / Power Ring 与 Stripe、多电源域与 PG 连通、IR Drop 与 EM 风险 / 可布线性与拥塞、时序与 SI、DRC / 数据库与脚本、报告与约束、风险与待办）；左下芯片图例区分功能模块、通道、Power Ring 与 Power Stripe。
:::

:::term FP Signoff | Floorplan 签核
FP 阶段结束前的正式验收动作：逐项确认尺寸、Pin、Macro、约束、电源、DRC 都达标，并留下可追溯的记录。不是「看一遍图」，是有清单、有判据、有记录的正式流程。
:::

:::term Handoff | 阶段交接
把一个阶段的成果连同必要信息一起交给下一阶段。合格的交接触包括三个要素：**能复现的环境**（脚本/数据库）、**能追溯的记录**（检查清单与结论）、**已知的风险**（哪里还没把握）。
:::

### 一、Floorplan 综合检查的目标

Floorplan 的工作不只是把 Macro 放到 Core 里面，还要让后续 Placement、Powerplan、CTS 和 Routing 都有可用的几何空间和正确的物理约束。

| 检查方向 | 核心问题 | 交接前应确认 |
|---|---|---|
| 几何边界 | Die / Core / IO Boundary 是否正确？ | 边界尺寸、Margin、坐标和利用率有记录 |
| Rows / Sites / Tracks | 标准单元是否有合法的 Row / Site / Track 网格？ | Site、Row、Track 与工艺库定义一致 |
| IO / Macro | Pin 是否已放置，Macro 是否合法、固定且方向正确？ | Pin / Macro 清单、方向、坐标和状态可追溯 |
| 空间约束 | Halo、Blockage、Channel 是否符合规划？ | 没有未处理的重叠、越界或不可用通道 |
| Power Grid | PG Pin、Ring、Stripe、Via 和 Special Route 是否完成？ | PG 映射、连通性、Via 和 DRC 报告齐全 |
| 项目交付 | 数据库能否恢复，脚本和报告是否完整？ | 新会话恢复成功，依赖文件路径清楚 |

**必须理解** checkFPlan 的结果是 Floorplan 几何 / 数据一致性检查，不代表 Placement 无拥塞、信号可布通、时序达标或 IR Drop / EM 已签核。

:::fig fp-pp-p2-fpcheck.jpg | 图 14-2 Floorplan 核心概念与检查要点。左侧版图标注 Die 边界、Core 区域、IO/Pin 区、通道 Channel、阻塞 Blockage 与 Halo/Keep-out 的骨架关系；右侧是输入与目标、关键决策（长宽比、宏朝向、Pin 规划、预留 CTS/ECO/Feedthrough 空间）、经验提示（利用率常从 60%~75% 起步）与重点检查清单，底部是估算面积 → 确定外框 → 摆放宏单元 → 规划 IO/Blockage → 初步拥塞评估的五步流程。
:::

### 二、先从 GUI 做全局版图审查

打开 Layout Window 后，先不要急着跑命令。先通过显示控制面板逐层查看设计对象，确认 Die、Core、Rows、Macro、IO、Blockage、Power、Net、Route 和 Layer 是否符合预期。

:::fig stage3-l12-1.png | 图 14-3 你提供的真实 Innovus 20.10 主界面，标注 Floorplan / Power / Place / Route / Verify 菜单和 All Colors 面板。原始会话为 Not in Memory。
:::

:::fig stage3-l12-2.png | 图 14-4 真实界面菜单与右侧显示控制区域放大图。
:::

#### 2.1 GUI 检查步骤

- 先载入正确的设计数据库，确认底部不再显示 Not in Memory。
- 在右侧 All Colors 中展开 Instance，分别查看 Block、StdCell、IO 等对象。
- 打开 Row / Floorplan，检查 Core Boundary、Row 和 Site 的整体分布。
- 打开 Blockage，查看 Macro 周围的 Placement / Routing Blockage 是否在正确位置。
- 打开 Power，查看 Ring、Stripe、Follow Pin 和 PG 形状是否显示。
- 打开 Net / Route / Layer，按需要查看信号连接、金属层和 Via。
- 使用 Fit / Zoom 放大检查 Macro、IO Pin 和宏间通道。

当前用户提供的真实截图是空白会话，底部显示 Not in Memory。因此本课的真实截图只能用于菜单和显示控制区域定位，不能证明用户项目已完成 Floorplan。

### 三、Die / Core / Row / Site / Track 几何检查

:::fig stage3-l12-3.png | 图 14-5 Die、Core、IO Pin、Macro、Rows、PG Stripe 和 Blockage 的整体关系示意图（教学绘制）。
:::

#### 3.1 三个边界不要混淆

| 边界 | 含义 | 检查重点 |
|---|---|---|
| Die Boundary | 芯片 / Block 的最外层物理边界 | 尺寸、坐标、与 IO / Pad 需求是否一致 |
| IO Boundary | IO Pin / Pad 所在的边界参考区域 | Pin 是否位于正确边、层和合法 Track |
| Core Boundary | 标准单元 Row 与主要布局区域的边界 | Core 尺寸、Margin、利用率和可用空间 |

#### 3.2 读取 Core Box

```tcl
# 读取 Core Boundary 坐标
dbGet top.fplan.coreBox
# 导出 Floorplan DEF，便于检查 Die / Core / Row / Pin 等几何
defOut -floorplan reports/floorplan_review.def
```

对于 Die Boundary、IO Boundary 和 Row，建议结合 Layout Window 与 defOut -floorplan 导出的 DEF 内容检查，不要猜测当前数据库对象的属性名。

#### 3.3 记录 Floorplan 检查设置

```tcl
# 记录 checkFPlan 将运行哪些检查类型
getFPlanMode -checkTypes
# 记录 Narrow Channel 阈值
getFPlanMode -narrowChannelThreshold
# 记录 Macro / Block Snap Grid
getFPlanMode -snapBlockGrid
# 记录 Core Snap Grid
getFPlanMode -snapCoreGrid
```

检查设置必须与报告一起保存。不同会话恢复后的默认值不一定相同；如果设置改变，应记录完整设置，不要只记录检查结果。

#### 3.4 运行 Floorplan 检查

```tcl
# 检查 Floorplan 数据，并输出利用率信息
checkFPlan -outFile reports/fplan_check.rpt -reportUtil
# 检查 Floorplan 相关问题：off-grid tracks、off-row-site instances、
# unplaced IO pins、off-grid / off-track pre-routes 等
checkDesign -floorplan -noHtml \
    -outfile reports/fplan_design_check.rpt
# 检查 Floorplan 空间 / 轨道利用率相关问题（按项目流程启用）
checkFPlanSpace -outfile reports/fplan_space_check.rpt
```

**命令拼写提醒** checkFPlan 的输出选项是 -outFile（大写 F）；checkDesign 使用 -noHtml -outfile；checkFPlanSpace 使用 -outfile。具体以本机 Innovus 20.10 help 为准。

### 四、Macro / Halo / Blockage 综合检查

Macro 是 Floorplan 中最重要的预摆放对象之一。进入 Placement 前，必须确认 Hard Macro 没有重叠、越界、偏离合法 Snap Grid，方向符合 LEF 对称性，且位置已经固定。

:::fig stage3-l12-4.png | 图 14-6 Macro 重叠、Macro 越界、IO Pin 未放置、Pin 偏轨 / 通道过窄四类常见问题示意图。
:::

#### 4.1 Macro 检查清单

- 所有 Hard Macro 均已放置在合法 Core / Die 范围内。
- Macro 之间没有重叠，Halo 和 Blockage 没有造成非预期冲突。
- Orientation 在 LEF SYMMETRY 允许的范围内。
- Macro Pin 朝向与主要逻辑连接、通道和 PG 接入方向一致。
- 进入 Placement 前，所有 Hard Macro / Block 都应按项目要求设为 fixed。
- 宏间通道留有足够的 Pin Access、信号布线和 PG 资源。

#### 4.2 查询 Hard Macro 实例

```tcl
# 列出设计中 Master SubClass 为 block 的实例（Legacy dbGet 示例）
dbGet [dbGet top.insts.cell.subClass block -p2].name
# 查询指定 Macro 的实例名、Master、位置和方向
set m [dbGet top.insts.name u_sram0 -p]
puts "INST   = [dbGet $m.name]"
puts "MASTER = [dbGet $m.cell.name]"
puts "PT     = [dbGet $m.pt]"
puts "ORIENT = [dbGet $m.orient]"
puts "STATUS = [dbGet $m.pStatus]"
puts "BOX    = [dbGet $m.box]"
```

将 u_sram0 替换为实际层次实例名。若本机数据库属性路径与示例不同，使用 dbGet 对象属性查询或本机帮助核对。

#### 4.3 Channel 检查

:::fig stage3-l12-5.png | 图 14-7 物理间距、Halo 和可用 Channel 的关系示意图。
:::

```tcl
# 例：筛选水平通道中宽度小于 65um 的区域
# 65um 仅为示例阈值，实际值按项目通道预算决定
set narrow_x [report_narrow_channel -width 65 \
    -direction x -quiet]
puts "Narrow horizontal channels: $narrow_x"
```

report_narrow_channel 返回的是通道区域坐标列表。空列表只表示没有发现低于本次筛选阈值的通道，不代表所有通道都足够布线。Halo、Blockage、Pin Access、PG Stripe 和可用金属层都会影响真实通道容量。

### 五、IO Pin 与 Track 合法性检查

IO Pin 检查不只是确认 Pin 已经显示在芯片边缘，还要确认 Pin 名称、边、金属层、Track 对齐、Spacing 和约束文件一致。

| 检查项目 | 常见问题 | 检查方法 |
|---|---|---|
| Pin 完整性 | 有端口未放置 / Pin 名称不匹配 | checkDesign -floorplan |
| Pin Side | Pin 放在错误的边 | GUI 对照 IO 规划 / Pin 约束文件 |
| Pin Layer | Pin 使用了不允许的金属层 | checkPinAssignment |
| Track Alignment | Pin 没有对齐 Routing Track | checkPinAssignment / checkDesign -floorplan |
| Pin Spacing | 相邻 Pin 违反间距规则 | checkPinAssignment 与工艺规则 |

#### 5.1 所有 Pin 放置完成后再检查

```tcl
# Floorplan 阶段几何 / IO Pin 检查
checkDesign -floorplan -noHtml \
    -outfile reports/io_floorplan_check.rpt
# 检查 Pin 是否位于合法 Layer / Track / Spacing
checkPinAssignment -outFile reports/pin_assignment_check.rpt
```

**阶段性报告与最终报告** 如果 IO Pin 尚未全部放置，中途检查可能报告 Unplaced Pins；这在 Pin Placement 尚未完成时可能是预期状态。只有所有必需 Pin 完成放置后，最终检查报告才可作为交接依据。

### 六、Power Grid 与 PG 连接复查

:::fig fp-pp-p3-ppcheck.jpg | 图 14-8 PowerPlan 设计要点与检查。版图标注外围 Power Ring、纵横交错的 Power Stripe、标准单元 Rail、宏单元 PG Pin、Via 阵列与 VDD1/VDD2 域的电流流向；右侧是 PowerPlan 五层组成（Pad/Bump 到 Core 的供电路径、Ring、Stripe/Mesh、Rail、Macro PG Hook-up、Via 阵列）与四项设计输入（电流预算、多电源域定义、封装分布、压降与 EM 规则）；底部是关键检查项、常见优化动作（加宽 Ring/Stripe、热点区加 Via、插 Decap）、输出结果与三条设计原则。
:::

Floorplan 交接前，必须确认电源网络已经完成基础建网和连接。Power Grid 不仅要在 GUI 中可见，还需要 PG Pin 映射、Via、Special Wire 和 DRC 检查报告。

| 检查项目 | 命令示例 | 通过时应确认 |
|---|---|---|
| PG Pin 映射 | checkDesign -powerGround | VDD / VSS Pin 映射正确，Floating 已处理 |
| PG Via | verifyPowerVia -net {VDD VSS} | 无未处理 Missing Via |
| PG 连通性 | verifyConnectivity -net {VDD VSS} -type special | 无未解释的 Open / Unconnected PG Pin |
| Special DRC | verify_drc -check_only special | Short / Spacing / Cut 违规已处理 |

```tcl
# 复查 PG Pin 映射
checkDesign -powerGround -noHtml \
    -outfile reports/pg_pin_check.rpt
# 复查 PG Via
verifyPowerVia -net {VDD VSS} \
    -report reports/pg_via_check.rpt
# 复查 Special PG 连通性
verifyConnectivity -net {VDD VSS} \
    -type special -noAntenna -allPGPinPort \
    -report reports/pg_connectivity.rpt
# 复查 Special Route DRC
verify_drc -check_only special \
    -report reports/pg_special_drc.rpt
```

**本课不重复做 IR / EM 签核** 前一课已经介绍 IR Drop / EM 基础分析。本课只确认相应分析报告和条件是否归档；若项目要求 Voltus Signoff，应以项目正式 Signoff 流程和 Foundry 规则为准。

### 七、Floorplan 综合检查 Tcl 脚本

下面是一份 Floorplan 收尾检查模板。它按检查设置、几何、Pin、PG 和导出顺序组织。请先创建 reports / exports / checkpoint 目录，并按本机 Innovus 20.10 帮助核对每条命令。

```tcl
# =====================================================
# Innovus 20.10 Legacy Tcl - Floorplan Final Review
# 教学模板：先在项目副本中执行，按实际设计修改
# =====================================================
# 0. 记录 Floorplan 检查设置
getFPlanMode -checkTypes
getFPlanMode -narrowChannelThreshold
getFPlanMode -snapBlockGrid
getFPlanMode -snapCoreGrid
# 1. 读取 Core Box
puts "CORE BOX = [dbGet top.fplan.coreBox]"
# 2. Floorplan 几何检查 + 利用率报告
checkFPlan -outFile reports/fplan_check.rpt -reportUtil
# 3. Floorplan 相关设计检查
checkDesign -floorplan -noHtml \
    -outfile reports/fplan_design_check.rpt
# 4. Floorplan 空间检查
checkFPlanSpace -outfile reports/fplan_space_check.rpt
# 5. IO Pin 合法性检查（所有 Pin 放置完成后执行）
checkPinAssignment -outFile reports/pin_assignment_check.rpt
# 6. PG Pin / Via / Connectivity / Special DRC
checkDesign -powerGround -noHtml \
    -outfile reports/pg_pin_check.rpt
verifyPowerVia -net {VDD VSS} \
    -report reports/pg_via_check.rpt
verifyConnectivity -net {VDD VSS} \
    -type special -noAntenna -allPGPinPort \
    -report reports/pg_connectivity.rpt
verify_drc -check_only special \
    -report reports/pg_special_drc.rpt
# 7. 导出 DEF 供人工审阅
defOut -floorplan exports/floorplan_review.def
# 8. 保存 Floorplan 对象 / 可读 Tcl / 完整数据库
saveFPlan exports/floorplan_accepted
writeFPlanScript -fileName exports/floorplan_accepted.tcl -legacy
saveDesign checkpoint/floorplan_accepted.enc
```

**执行前检查** 示例假设 PG Net 名称为 VDD / VSS，且所有必需 IO Pin 已完成放置。若项目有不同电源域、不同 PG Net 或不同 Pin 流程，必须替换为实际配置。脚本中的报告路径目录必须预先存在。

### 八、保存文件：ENC、FP、Tcl 和 DEF 有什么区别？

| 文件 / 命令 | 用途 | 重要限制 |
|---|---|---|
| saveDesign → .enc | 完整 Innovus 数据库 checkpoint | 依赖外部 LEF / Liberty / SDC / MMMC 等文件路径仍可访问 |
| saveFPlan → .fp / .fp.spr | 可移植的 Floorplan 对象记录，包含相应特殊电源路数据 | 不是完整设计数据库，目标设计需有匹配实例 / 输入 |
| writeFPlanScript → .tcl | 可读、可审阅的 Floorplan 重建脚本 | 不包含 Special Routing；不能替代完整 PG 数据库 |
| defOut -floorplan → .def | 可读的 Floorplan DEF 几何记录 | 便于审阅，不替代 .enc / .fp |

#### 8.1 保存 Floorplan 文件

```tcl
# 保存 Floorplan 对象
# 命令会写出 .fp 文件；还可能生成配套的 .fp.spr 电源路数据
saveFPlan exports/floorplan_accepted
```

#### 8.2 导出可读 Tcl

```tcl
# 导出 Legacy Tcl 风格 Floorplan 重建脚本
writeFPlanScript -fileName exports/floorplan_accepted.tcl -legacy
```

注意：writeFPlanScript 便于人工审阅和重建支持的 Floorplan 对象，但不包含 Special Routing（例如 PG 特殊电源布线）。因此不能只交 Tcl 文件而丢弃完整数据库和 PG 相关数据。

#### 8.3 保存完整数据库

```tcl
# 保存完整 Innovus checkpoint
saveDesign checkpoint/floorplan_accepted.enc
```

完整数据库仍会引用外部库、约束和输入文件。交接时应保存这些依赖的版本、路径和校验信息，确保接收方可以恢复。

#### 8.4 重要提醒：Load FPlan 不是预览命令

loadFPlan 会把 Floorplan 对象加载到已初始化的设计中，并可能替换当前已有的 Floorplan 信息。不要为了查看 .fp 文件内容而在正式数据库中随意执行 loadFPlan。应在单独的测试会话 / 数据库副本中验证。

### 九、交付目录与新会话恢复验证

:::fig stage3-l12-6.png | 图 14-9 Floorplan 验收与交接流程示意图。
:::

:::fig stage3-l12-7.png | 图 14-10 Floorplan 交付包目录结构示意图。
:::

#### 9.1 推荐交付目录

```text
floorplan_handoff/
|-- db/
|   `-- floorplan_accepted.enc
|-- floorplan/
|   |-- floorplan_accepted.fp
|   `-- floorplan_accepted.fp.spr
|-- scripts/
|   |-- floorplan_accepted.tcl
|   |-- pg_connect.tcl
|   `-- floorplan_check.tcl
|-- def/
|   `-- floorplan_review.def
|-- reports/
|   |-- fplan_check.rpt
|   |-- fplan_design_check.rpt
|   |-- fplan_space_check.rpt
|   |-- pin_assignment_check.rpt
|   |-- pg_pin_check.rpt
|   |-- pg_via_check.rpt
|   |-- pg_connectivity.rpt
|   `-- pg_special_drc.rpt
|-- screenshots/
|-- inputs_manifest/
`-- README_handoff.md
```

#### 9.2 新会话恢复验证

- 在新的 Innovus 会话中恢复 floorplan_accepted.enc。
- 确认设计 Top Cell、数据库版本和依赖库 / 约束文件可用。
- 重新读取 Core Box、Macro 清单、IO Pin 数量和关键对象坐标。
- 确认 Floorplan、Halo、Blockage、Power Grid 等对象与交付记录一致。
- 重新运行关键检查，确认结果与交付报告一致。
- 检查所有 Waiver、Open Item 和未验证事项是否有责任人。

**交接原则** 文件存在不等于交接成功。必须在新会话中恢复，并核对关键对象、报告设置和外部依赖。

:::fig fp-pp-p6-handoff.jpg | 图 14-11 项目交接内容与签核清单。交接资料包四类：数据库与脚本（Floorplan/PG Tcl、DEF/快照/Block Abstract、版本号）、约束与规格（SDC、IO 约束、电源域定义、封装约束摘要）、报告与结果（面积利用率拥塞、PG 连通性 IR/EM、时序照会 DRC）、说明文档（已知风险与未关闭问题单、设计假设、修订历史）；右上交接前六项必须确认；左下 handoff 建议目录结构；底部五步交接流程（资料整理 → 自检复核 → 评审会 → 正式移交 → 问题跟踪关闭）与交接目标：看得懂、跑得通、查得到、接得稳。
:::

### 十、常见问题与处理方法

:::fig fp-pp-p5-issues.jpg | 图 14-12 常见问题与修复思路。五类高频问题各给现象 / 可能根因 / 常见修复：宏间通道过窄、边界 Pin 过度集中、IR Drop 热点、EM 风险或 PG 断点、后续优化空间不足；底部是『看现象 → 定位热点 → 确认根因 → 实施修改 → 回归验证』的建议排查路径与三条排查原则（先处理结构性问题、修改后回归时序与 PG、记录问题-原因-修复前后数据）。
:::

| 问题现象 | 可能原因 | 处理方法 |
|---|---|---|
| checkFPlan 没有发现某类问题，但 GUI 仍有异常 | 检查类型未启用、检查前提不满足 | 记录 getFPlanMode -checkTypes，确认对应检查真正运行 |
| Macro 轻微重叠 / 偏离网格 | 坐标舍入、输入错误或 Snap Grid 不一致 | 读回 Box / Orientation，按合法网格修正，再重跑检查 |
| 仍有 Narrow Channel | 宏间物理间距小、Halo / Blockage 占用通道 | 结合 Pin Access、PG Stripe 和 Track 需求重新评估 |
| IO Pin 未放置 | Pin Placement 未完成或名称 / 约束不匹配 | 完成 Pin 分组放置，重新运行 checkDesign / checkPinAssignment |
| PG 连通性通过但电源结果仍不理想 | 结构连通不代表 IR / EM 合格 | 运行项目规定的 Early Rail / Voltus 分析 |
| 恢复数据库失败 | 外部 LEF / Liberty / SDC / MMMC 路径丢失或版本不兼容 | 检查输入清单、版本、路径和恢复日志 |
| Floorplan Tcl 重建后 PG 路由缺失 | writeFPlanScript 不包含 Special Routing | 同时交付 .enc、.fp/.fp.spr 和 PG 脚本 |

### 十一、Floorplan 阶段验收清单

:::fig fp-pp-p4-checklist.jpg | 图 14-13 Floorplan + PowerPlan 综合检查清单。左侧推荐检查顺序五步：先看结构（面积、宏、pin、通道）→ 再看 PG（连通、密度、域划分）→ 再看热点评估（拥塞、IR、EM）→ 结合时序/QoR 判断风险 → 形成问题单与修改优先级；中间七类检查项（物理合法性、面积与利用率、宏单元与通道、Pin 与可布线性、PG 连通性、IR Drop/EM、时序与 QoR、低功耗与签核一致性）各配核心关注点、常看报告与通过标准；右侧四档综合结论建议：可直接进入下一阶段 / 需小修后进入 / 需回退重做局部规划 / 存在高风险需专项评审。
:::

:::fig fp-flow-checklist.jpg | 图 14-14 左边是 Floorplan 的八步流程，右边是开工前 checklist。**做验收时正好用这张图反过来看**：开工前你逐条确认「有没有做到」，交工前你逐条确认「现在是什么状态」——同一份清单，两个方向用。
:::

**开工前清单 vs 交工前验收：同一件事的两面**

| 开工前问自己 | 交工前问接手人 |
|---|---|
| Core 尺寸是否是合法 grid？ | Core 尺寸确实落在 grid 上吗？有记录吗？ |
| Row 是否连续？ | Row 有断开吗？断在哪？为什么？ |
| Macro 通道是否足够？ | 通道宽度是怎么算出来的？依据是什么？ |
| Boundary / keep-out 是否清楚？ | 有没有该封没封的地方？ |
| Port / Pin / Terminal 是否命名清晰？ | 别人看名字能对上接口吗？ |
| Utilization 是否留有余量？ | 余量够不够后续插 buffer？ |

**关键差别**：开工前是**「我打算这么做」**，交工前是**「我确实这么做了，并且有证据」**。前者是计划，后者是验收。

下面的验收清单可作为 Floorplan 交给 Placement 前的 Gate Review。实际项目可以增加项目特有的检查项，但不应删除必要的几何、IO、PG 和数据库恢复检查。

- Die / Core / IO Boundary 尺寸与坐标已确认并有记录。
- Rows / Sites / Tracks 与工艺库定义一致。
- 所有 Hard Macro 已合法摆放、方向正确，并按项目要求固定。
- IO Pin 已完成放置，Pin Layer / Track / Spacing 检查已完成。
- Halo、Placement Blockage、Routing Blockage 和 Channel 规划已复核。
- Core Power Ring / Stripe、Follow Pin、Macro PG 连接已建立。
- PG Pin Mapping、Missing Via、Connectivity 和 Special DRC 检查已归档。
- IR Drop / EM 分析状态、条件和报告已记录；未运行的项目明确标记 NOT RUN。
- checkFPlan、checkDesign -floorplan、Pin 和空间检查报告已归档。
- ENC、FP、FP.SPR、Tcl、DEF、脚本、输入清单和截图已保存。
- 新会话恢复成功，关键对象与交付报告一致。
- 所有实际违规已修复；Waiver / Open Item 均有原因、范围和责任人。

**验收判定** 没有未修复的实际违规、没有未运行的强制检查、没有缺失的必需输入；每个 Waiver 都有批准依据和责任人。若任一条件不满足，应暂缓交接。

:::lab 上机练一遍
1. 通过 GUI 检查 Die、Core、Rows、Macro、IO、Blockage 和 Power 对象显示。
2. 运行 dbGet top.fplan.coreBox，记录 Core Boundary 坐标。
3. 运行 getFPlanMode -checkTypes 等命令，记录本次 Floorplan 检查设置。
4. 运行 checkFPlan -reportUtil，查看几何问题和利用率报告。
5. 运行 checkDesign -floorplan，查看 off-grid、Row Site、IO Pin 和 preroute 问题。
6. 运行 checkFPlanSpace，并按项目要求检查 Narrow Channel。
7. 运行 checkPinAssignment，确认所有必需 IO Pin 的 Layer / Track / Spacing 合法。
8. 复查 Macro 状态、Halo、Blockage、Channel 和 PG 网络报告。
9. 导出 .fp、.fp.spr、Floorplan Tcl、DEF 和完整 .enc checkpoint。
10. 在新会话恢复数据库，核对关键对象并完成 README_handoff.md。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 只在当前会话里看着没问题，就交出去了
**现象**：FP 做完了，版图看着挺好，直接让同事接手。同事新开一个会话读数据库，发现 Row 没了、某些设置丢了。

**事实**：很多状态是**存在当前内存里**的，没保存进数据库。比如：某些 preference 设置、临时加的颜色/标记、没提交到 `.enc` 里的命令行设置。

**后果**：接手的人看到的和你看到的不一样，问题会在对方手上以「莫名奇妙」的形式出现。

**正确做法**：**必须做一次「新会话恢复验证」**——退出工具、重新启动、`source` 数据库、逐项核对。这是交付的最后一道关，也是最容易被跳过的一关。
:::

:::pitfall 验收只看报告，不看版图
**现象**：所有命令都跑绿了，报告数字都达标，就交了。

**事实**：有些问题**报告查不出来**，只有看图才能发现：
- macro 摆得东一块西一块（DRC 和连通性都过，但绕线会很难）；
- 某个区域挤成一团（密度报告是平均值，局部爆掉看不出来）；
- Pin 顺序和信号流方向反了（合法性检查不管逻辑）。

**做法**：报告看数字，版图看分布。**两个都要过。** 快速全片扫描（缩小到能看全片）花不了两分钟，但能发现一堆报告查不出的问题。
:::

:::pitfall 交接只给一个数据库，不给脚本和结论
**现象**：把 `.enc` 目录一拷，说「给你了」。

**事实**：接手的人拿到数据库，**不知道你是怎么做出这个结果的**。想微调一个 macro 位置，得全部重来；想知道某个区域为什么这么摆，无从查起。

**合格的交付要三样**：
1. 数据库（`.enc`）；
2. **脚本**（能从头复现这个 FP 的 tcl）；
3. **检查清单与结论**（每项查了、结果如何、哪里还有已知风险）。

**记住**：**只给结果不给过程，等于把维护成本全转嫁给下一个人。**
:::


:::check
- 能列出 FP 验收的七个维度，并说出每个维度用什么命令查
- 能说出每个维度的合格判据（利用率、overflow、DRC 等）
- 会在 GUI 里做全片快速审查，不依赖报告发现分布性问题
- 知道交付前必须做新会话恢复验证，并知道验证什么
- 能说清合格的交接要包含数据库、脚本、检查清单三样
- 能识别「报告全绿但版图有问题」的几类情况
:::

### 十三、本课总结与下一课

- 掌握 Floorplan 全局 GUI 审查方法。
- 能够检查 Die / Core / Row / Site / Track 几何与利用率。
- 能够检查 Macro、IO Pin、Halo、Blockage 和 Channel。
- 能够复查 PG Pin、Via、Connectivity 和 Special DRC。
- 能够使用 checkFPlan、checkDesign -floorplan、checkFPlanSpace 等命令。
- 能够保存 .enc、.fp、.fp.spr、Floorplan Tcl、DEF 和检查报告。
- 能够在新会话恢复数据库并完成 Floorplan 阶段交接。

下一阶段：Placement 基础与标准单元布局。Floorplan 与 Powerplan（第 3~14 课时）全部完成，第 15 课时进入 Placement：学习标准单元全局布局、密度目标、拥塞驱动布局、合法化（Legalization）和 Placement 结果检查。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow：Validating the Floorplan，约第 107–109 页。包含 PG 网格、Follow Pin、Blockage、Macro Fixed 和 Tracks 与 IO / Placement Grid 对齐等交接检查要点。

2. Cadence Innovus User Guide, Product Version 22.10，Design Planning Capabilities—Floorplanning the Design：Checking the Floorplan、Finishing the Floorplan 等章节。

3. pdVerse，Innovus PNR Mentor Guide：Floorplanning: Planning, Creation, Checks and Handoff（2026-08-20）。用于核对 checkFPlan、checkDesign -floorplan、checkFPlanSpace、checkPinAssignment、report_narrow_channel、saveFPlan、writeFPlanScript 和 saveDesign 的示例与交接边界。

4. Cadence Innovus Basic Floorplanning Rapid Adoption Kit，Product Version 22.1x（May 2023）：Floorplan 设计、Macro Placement、Blockage、保存 Floorplan 和 Power Routing 的 GUI 流程。

5. 用户提供的 Cadence Innovus 20.10 主界面截图，用于标注 Floorplan / Power / Place / Route / Verify 菜单和右侧 All Colors 显示控制区域。

说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，公开可核对的详细命令示例主要来自 Innovus 22.10 / 22.1x 文档及公开的 Innovus 教学指南。20.10 的选项和 GUI 文字可能存在差异，执行前请在本机用 help / man 核对。所有检查阈值、坐标、金属层、Pin 规则和利用率目标均应以项目 PDK / 约束为准。
:::interview 面试题 · 阶段验收
?Floorplan 验收要查哪几个维度？| 尺寸与利用率、IO Pin 与约束、Macro 摆放与朝向、Halo 与通道、Power 网格、DRC 与拥塞、数据库与脚本交付。每个维度都有对应的检查命令和合格判据。| 追问：哪个维度最容易被漏？答：数据库与脚本交付——很多人只查技术项，忘了交接完整性。
为什么交付前必须做「新会话恢复验证」？| 因为很多设置存在内存里没进数据库（preference、临时设置）。对方 load 出来可能与你看到的不一样，基于错误起点工作会返工。| 追问：怎么验？答：退出重开 → load 数据库 → 逐项核对设计名、单元数、约束、报告。
合格的阶段交接要包含哪三样？| 数据库（.enc）、能复现的脚本（tcl）、检查清单与结论（每项查了什么、结果如何、有什么已知风险）。| 追问：只给数据库行不行？答：不行，等于把维护成本全转嫁给下一个人，想微调一个 macro 位置都得全部重来。
只跑报告能不能完成验收？| 不能。有些问题报告查不出来：macro 摆放分散（DRC 和连通性都过但绕线难）、局部密度爆掉（报告是平均值）、Pin 顺序与信号流方向反了（合法性检查不管逻辑）。必须看图。| 追问：怎么快速看？答：缩小到能看全片，扫描两分钟就能发现一堆报告查不出的问题。
验收清单上把「没查」标成「通过」有什么问题？| 这是项目管理里最常见的自欺。隐患会留到后面阶段，而那时所有优化都基于不完整信息做的，可能需要全流程重跑。状态只能写 PASS / WAIVER / NOT RUN 三种。| 追问：NOT RUN 是坏事吗？答：不是，诚实记录未知状态比伪装成已解决安全得多。
:::
