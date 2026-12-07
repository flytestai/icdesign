---
id: 03-42-innovus-lesson11
no: 44
stage: 3
title: 第 12 课时｜Floorplan：综合检查、快照恢复与项目交接
en: Floorplan Acceptance and Handoff
hours: 1
tags: [Innovus, Floorplan, 接口, Checkpoint, DEF]
summary: 用五项几何与可布线检查冻结 Floorplan，另建会话恢复检查点，把可追溯的参数与风险交给 PowerPlan。
---

## 第 12 课时｜Floorplan：综合检查、快照恢复与项目交接 {#l12}

:::note 本课实训
- 主任务（建议实操 35–45 分钟）：核对 Floorplan 的五类输入，做一次保存、独立会话恢复和同版本 DEF 复核。
- 交付：`l12_floorplan.enc` 与配套数据、同版 DEF、验收证据、PG 输入清单和有责任人的待办记录。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**02 段第 9–14 与 107–109 行**　对照当前与上游保存路径，发现 data_dir 未在本段定义。用一份完整快照、一份可回放 Tcl 和一份同版 DEF，核对宏、端口、Row 与约束的保留范围。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

### 一、先冻结身份，再验收物理对象

先记录 Top、Run ID、网表、LEF、SDC、MMMC、宏库版本和坐标单位。把第 3–11 课的检查转成一页清单。每条写明查看位置、结果和证据文件。

| 检查项 | 应核对的证据 | 需要返工的现象 |
|---|---|---|
| Die/Core 与容量 | 坐标、边距、Core 利用率口径、有效 Row 面积 | Core 越界、单位混用、容量不足 |
| IO 与边界 | 实例 Top 端口与 DEF Pin 一致，分边、顺序、层、已固定状态 | 缺 Pin、同组乱序、角落无合法接入 |
| Macro 与通道 | 所有宏的位置、朝向、状态，Halo/Blockage 及其类别 | 宏越界、重叠、通道被约束夹死 |
| Rows 和层次区域 | Site、剪行与方向，Guide/Region/Fence 类型、成员和有效面积 | 关键区域合法行不足、保留的物理单元空间缺失 |
| 预检和 PG 交接 | 最差通道坐标、受影响的 Pin、允许层和预留走廊，宏实例与供电端点清单 | 有硬风险未处理，没有记录上下游约定 |

#### 把前几课的证据放到同一个版本目录

第 4–6 课给出 Die/Core 的设定与 IO 清单，第 7–8 课给出宏坐标和 Halo/Blockage，第 9–10 课补上合法 Row 与约束组，第 11 课给出同窗口的拥塞与 Pin 证据。每份记录写 Top、Run ID 与生成时间，并标出是试验候选还是准备发布的版本。报告来自试摆副本时，记录它所分析的 Floorplan 版本和预留模型。最终冻结的数据库保持项目规定的 Floorplan 物理状态。

例如要沿用第 11 课 B 版，先把确认过的那一次 Macro 位移应用到冻结候选。重新核对被改变的宏、受影响的 Row 和相邻边界，再一起导出数据。把路由预检与临时试摆的结果作为证据归档。

### 二、在真实界面上操作并定位不通过项

:::fig innovus-doc-09.png | 真实 Innovus 版图界面。①确认当前设计和视图。②在右侧切换 Floorplan 对象。③圈定交接时要复看的宏与行边界。
25,7
92,30
33,65
:::

**步骤 1**　恢复最终候选。在 GUI 中依次打开 Die/Core、IO Pin、Macro、Row 与 Blockage 显示，以相同视角取全局图。对照步骤表核对最差通道和例外项。

**步骤 2**　在 Floorplan 菜单选择 Check Floorplan，或运行当前版本项目的检查入口。Legacy 项目可先用本机帮助核对 `checkFPlan`，Common UI 的检查入口可参考 Cadence 的 `check_floorplan` 培训。先保存完整日志，再使用 Violation Browser 跳转。尚未布设 PG 的项目此处记录规划输入与预留，建网与连通检查进入第 13–14 课。参见 [Cadence · Checking the Floorplan](https://support1.cadence.com/public/docs/content/20501916.html)。


:::fig innovus-doc-22.png | 真实 Innovus Floorplan 菜单。①打开 Floorplan。②选择 Check Floorplan。③运行后在版图和 Violation Browser 中核对报告的位置。
38,13
45,77
84,64
:::

:::fig innovus-doc-04.png | 真实 Innovus 工具栏。①打开 Violation Browser，按项目运行结果定位标记，再复核问题对象及其坐标。
38,16
:::

**步骤 3**　逐条记录违例的位置、涉及对象和约束来源。比如宏角标准单元区域被切出短行，先回查第 9 课的连续 Site 与 EndCap。若区域内合法面积不足，核对第 10 课的边框、组成员与硬 Blockage。修复后重跑同一检查，并复查受到改动影响的 IO、通道与相邻宏。


### 三、冻结快照，导出后用新会话恢复

**步骤 1**　通过 File → Save Design 或项目 Tcl 动作冻结。Legacy 项目可以用下面的保存示例。若用实训包驱动，`floorplan` 节点负责保存；阶段脚本负责运行这些检查和保留日志。将 `.enc` 与它引用的伴随目录或文件一起归档。命令前确认目录、版本与项目库路径。


:::fig innovus-lab-file-menu.png | 真实 Innovus 20.10 File 菜单。①加载设计后用 Save Design。②换一个会话用 Restore Design。③核对当前版本是否提供需要的 Load/Save 子菜单。本图拍摄时尚未加载设计，Save Design 显示为灰色。
24,42
20,29
34,68
:::

```tcl
puts "Top: [dbGet top.name]"
set ports [dbGet top.terms.name]
puts "Ports: [expr {$ports eq "0x0" ? 0 : [llength $ports]}]"
file mkdir checkpoints
saveDesign checkpoints/l12_floorplan.enc
```

:::fig innovus-doc-08.png | 真实 Innovus 命令窗口的 restoreDesign 示例。①确认命令本身。②核对所读的具体路径和 Top 参数，恢复格式以实际文件为准。
20,39
66,39
:::

**步骤 2**　用项目导出流程写出同版 Floorplan DEF。检查 `DESIGN` 与 `UNITS`，再对照 `DIEAREA`、`ROW`、`TRACKS` 和本项目要求的 `COMPONENTS`、`PINS`、`BLOCKAGES` 等段落。对象是否随 DEF 导出取决于实际导出选项，工具约束和项目支持文件照清单一起交付。若项目还用 `saveFPlan`，需在清单说明这份数据的用途及适用输入。参见 [Cadence Innovus 19.11 用户指南 · Saving and Loading Floorplan Data](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=280)。

**步骤 3**　在新会话恢复快照，逐项核对 Top、信号端口清单、Macro 坐标/方向/状态、代表性 Row/Site 和约束组。若脚本版入口按格式装载数据库，使用项目验证的恢复流程。改变工作目录可以及早发现快照依赖单机相对路径的问题。恢复后的代表性对象与冻结前的值应相同。

**步骤 4**　对照第 11 课最差通道，把风险分成必须整改、按项目批准可延期和未执行。每项记录证据、责任人和复查时间。任何阻断后续工作的检查失败，都要补齐证据再交接。


### 四、练习拦截一次旧 DEF 发布

| 核对项 | 恢复后的 B 版 | 本次交付目录里的 DEF | 判定 |
|---|---|---|---|
| Top | `stage3_block` | `stage3_block` | 一致 |
| 信号端口数 | 17 | 17 | 数量一致，仍应核对名称与端口类型 |
| `u_sram1` | (221.900, 390.000) µm | `FIXED ( 220000 390000 ) N` | 以 DEF 的 1,000 DBU/µm 换算后，相差 1.900 µm |
| CH-01 净宽 | 第 11 课 B 版 6.7 µm | 旧报告 4.8 µm | 报告和候选来自不同版本 |

此时保留快照和两套证据，查 DEF 与报告的生成路径。从通过恢复核对的 B 版重新导出 DEF，解释 1.900 µm 的实际改动，再确认报告确实属于 B 版分析副本。若恢复也显示旧坐标，应检查保存或恢复路径。只有同版文件与验证证据都匹配时，才可以冻结并签收。

### 五、交给 PowerPlan 的最小包

| 文件或记录 | 本课完成标志 |
|---|---|
| `l12_floorplan.enc` 与同版 DEF | 独立会话可恢复，Top 与对象一致 |
| IO/Macro/Blockage 约束与变更记录 | 在另一台实验机可以用同版设置复查关键点 |
| PG 输入清单 | 项目供电网名、供电入口、宏 PG Pin、预留层和通道，标注哪里还需确认 |
| Floorplan 验收表 | Geometry、Pin、Macro、Row、可布性各有证据，未执行项单列 |

| 状态 | 课堂样例 | 应记录什么 |
|---|---|---|
| PASS | 固定宏的位置、方向和对应通道在新会话一致 | 归档快照、DEF 记录和截图 |
| FAIL | 输出端口遗漏、Macro 意外移动、关键区域无合法 Row | 标明返回第几课或哪一步修正，以及需要重跑的报告 |
| NOT RUN | 实验环境无相关分析许可或宏库 | 标明限制、执行责任和放行所需证据 |
| 项目批准的延期项 | 有一只宏 Pin 只有一个候选 Via，约定第 16 课复查 | 写清坐标、层、临时措施和后续责任人 |

最后写一份可由同学复做的交接记录。请对方从目录恢复一次，随机核对一只宏、一个 IO 与一处短 Row，再回答当前 PowerPlan 能否开始。完成后将验收包交给[第 13 课](/lesson/03-70-innovus-lesson39/#l13)。

### 六、在新会话验证三种交付入口

沿用同一 Top、综合网表、技术 LEF、标准单元/宏 LEF 与 MMMC。先以 B 版生成三份交付，再在三个独立会话分别验证。建议练习文件为 `l12_floorplan.enc`、`l12_fp_replay.tcl`、`l12_floorplan.def`，写明 Tcl/DEF 的导出选择及依赖。练习前保留 B 版的备份和对象清单。

| 入口 | 做法 | 恢复后要验证什么 |
|---|---|---|
| 完整快照 | 恢复 `.enc` 与配套数据 | Top、活动视图、宏、IO、Row、约束成员和边界 |
| Floorplan Tcl | 同版初始化后执行已经审核的 Tcl | 导出选择是否包含预期对象、位置和约束；缺项记录其补充脚本 |
| Floorplan DEF | 同版初始化后，按项目导入流程读 DEF | 单位、边界、Row/Pins/Components/Blockages 与导出范围；另查工具专有的分组和分析配置 |

:::fig innovus-lab-log-viewer.png | 真实 Innovus Log Viewer。①在实际导出后打开日志。②定位本次生成及回放的命令。③核对路径、Warning 和预期对象，保留同版日志。
12,8
40,31
38,66
:::

**回放前检查**　Word 写了选择式 Tcl 与 Floorplan DEF 导出。Legacy 课件可参照第 4 课的 `writeFPlanScript` 导出示例；先用当前版本帮助核对支持的对象类别和选项，再从脚本内容确认导出了什么。项目允许时，使用文档对应的 `defOut`、`defIn` 导入导出流程。执行练习脚本前检查路径、写文件与数据库改动。 [Cadence Innovus 用户指南 · Floorplan Tcl Export/Import](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=281)

**验收案例**　三份恢复都能找到 `u_sram1`，坐标均为 (221.900, 390.000) µm。完整快照中 960 个分组成员正确，选择式 Tcl 只导出了宏位置与 IO，DEF 中也缺少项目约定的组成员约束。将这两项记为需要随包补读的输入，验证通过后才签收。交付一张逐对象对照表和缺项补充记录，并交给第 13 课。
