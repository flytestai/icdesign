---
id: 03-42-innovus-lesson11
no: 44
stage: 3
title: 第 12 课时｜Floorplan：综合检查、快照恢复与项目交接
en: Floorplan Acceptance and Handoff
hours: 1
tags: [Innovus, Floorplan, 接口, Checkpoint, DEF]
summary: 验收同一份 SRAM 宏通道方案，拦截一个混入旧版的 DEF，验证快照可恢复后交接 PowerPlan。
---

## 第 12 课时｜Floorplan：综合检查、快照恢复与项目交接 {#l12}

:::note 本课实训
- 主任务（建议实操 35–40 分钟）：对第 11 课留下的候选做一次验收，然后在新会话恢复快照。
- 交付：`l12_floorplan.enc` 和工具生成的配套数据、同版 DEF、约束来源、检查报告及 PowerPlan 需要的端点和风险。
- [下载实训包和记录表](/downloads/stage3-innovus-lab.zip) · [各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::goal 能用报告、数据库和 DEF 证明三个产物来自同一版，知道少了哪份证据应暂停交接。
:::

:::scene PowerPlan 同事准备从第 11 课的候选 C 建网。你拿到的快照可以打开，但同一只 SRAM 在 DEF 中偏了 1.9 µm。继续建网之前，先查清哪份材料来自旧版。
:::

### 一、先记三项身份，再查四类对象

先记录 **Top（顶层）**、**Run ID（本次运行编号）**和 **单位**。同一个名字可能出现于多个候选。网表、库和约束也要记录实际版本。确认这些信息后，用前 3 课的表做检查。

| 检查项目 | 本课抽查什么 | 看到问题后回哪一课 |
|---|---|---|
| Die/Core 与 Row | 边界、方向、Site；一段宏角短行的真实端点 | 第 9 课 |
| Macro 与 IO | Macro 方向、坐标、固定状态；目标 Pin 的层和坐标 | 第 5–9 课 |
| Region 与 Blockage | `G_OUT` 成员、边框和组内越界；阻挡的对象、范围与层 | 第 10 课 |
| 通道与接入 | `CH-01` 出口、邻窗和目标 Pin；明确早期报告条件 | 第 11 课 |

:::term Checkpoint | 可恢复的数据库快照
工具保存的设计状态及其配套数据。需要验证另一会话能恢复、能回读关键物理对象。
:::

:::term DEF | 设计交换文件
用于交换物理设计数据。能带出哪些对象取决于输出选项、格式和项目约定。
:::

:::term Run ID | 运行编号
把本次数据库、报告、导出文件和日志关联起来。文件名一致时，仍需用编号和关键属性确认版本。
:::

### 二、在 Innovus 里按「查、存、恢复、抽查」做一遍

**步骤 1 · 加载候选并运行 Check Floorplan。** 用第 11 课的候选 C。先核对图形界面的设计名和布局，再从 Floorplan 菜单执行检查。用 Violation Browser 定位标记，记下坐标、对象和原因。查到短行、组约束或邻窗异常，回到上表对应课的输入和结果逐项复查。

:::fig innovus-doc-22.png | 真实 Innovus Floorplan 菜单。①进入 Floorplan。②找到 Check Floorplan。③回版图核对所检查的窗口。
38,13
45,77
84,64
:::

:::fig innovus-doc-04.png | 真实 Innovus 工具栏。①打开 Violation Browser，把报告记录和实际布局位置对起来。
38,16
:::

**步骤 2 · 保存完整快照并导出同版 DEF。** 给本次候选建独立目录，同一会话保存检查日志、快照和所需的 DEF 数据。按本机版本核对导出选项。保留快照生成的全部配套文件，记下另一会话应读的具体入口。

:::fig innovus-lab-file-menu.png | 真实 Innovus 20.10 File 菜单。①加载设计后使用 Save Design。②新会话使用 Restore Design。③按现场版本核对保存和加载的菜单选项。来源图为空会话，Save 为灰色。
24,42
20,29
34,68
:::

**步骤 3 · 开新会话恢复并回读。** 恢复后先查 Top、端口数和当前版本，再点选 `u_sram1`、一个顶层 Pin、一段 Row 和 `G_OUT`。把看到的真实值与手头清单比。检查报告如果来自修改前，回到冻结版重跑。

:::fig innovus-doc-08.png | 真实 Innovus 控制台。①核对 restoreDesign 命令。②确认读的是当前批次的入口文件和正确 Top。
20,39
66,39
:::

:::fig innovus-lab-loaded-design.png | 真实 Innovus 已加载设计界面。①核对当前打开的设计。②抽查一侧 IO。③切换右栏显示对象，再检查同一处 Row、Macro 和约束。
16,6
32,49
93,38
:::

**步骤 4 · 比较交换文件。** DEF 读 `DESIGN` 和 `UNITS`，确认需要的 `COMPONENTS`、`PINS`、`ROW` 语句及约束是否实际写出。若项目还交 Tcl，从同版初始化输入开另一会话回放，逐项核对相应对象。两种导入各自保存日志。 [Cadence 创建设计与导入导出](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=182) · [Si2 LEF/DEF 规范](https://si2.org/lef-def-downloads/)

:::fig innovus-lab-log-viewer.png | 真实 Innovus Log Viewer。①确认日志来自当前会话。②查保存、恢复或导入命令。③检查实际路径与 Warning。
12,8
40,31
38,66
:::

### 三、手算一份真实工作中常见的失配

本题假定第 11 课通过预检的候选 C 应使用 `u_sram1` 的 X 坐标 **221.900 µm**，DEF 采用 **1000 DBU/µm**。下面是教学记录。

| 对象 | 候选 C 的数据库 | 交来的 DEF | 判定 |
|---|---|---|---|
| `u_sram1` X | 221.900 µm | 220000 DBU = 220.000 µm | 相差 1.900 µm |
| `u_sram1` 方向/状态 | N / FIXED | N / FIXED | 这两项相符 |
| `CH-01-OUT` | 候选 C 的报告和 Pin 记录 | 未核实与该 DEF 对应 | 暂停交接 |

先确认比较的是同一个实例放置原点、坐标系和单位，再对齐 Top 和 Run ID。若只是 DEF 来自旧版，从候选 C 重新导出并复验。如果宏确实被移动，受影响的短行、Region、Pin 接入和拥塞报告都要按当前版本复查。验收通过后才能把这一版移交给第 13 课。

### 四、用 Tcl 归档同版证据

这段用于已经加载候选的 Legacy Innovus 会话。验证本机命令选项后再执行。脚本给本轮建立独立目录，保存结果作为**待验收候选**。检查输出出现违规或缺项时继续挂起，不以命令返回当作放行。

```tcl
# 仅在已加载本轮验收候选的 Innovus 会话执行，先核对当前 Top。
set runId fp_run_C_training ;# 把编号换成本轮实际 Run ID。
set dir [file join handoff $runId] ;# 让本轮快照和 DEF 共用一个目录。
if {[file exists $dir]} {error "Use a new handoff directory: $dir"} ;# 避免覆盖上一版证据。
set top [dbGet top.name] ;# 读取当前加载的设计名。
if {$top eq "" || $top eq "0x0"} {error "Load the Floorplan candidate"} ;# 空会话不能保存候选。
file mkdir $dir ;# 创建待验收的交接目录。
redirect -tee [file join $dir floorplan_check.rpt] {checkFPlan} ;# 记录 Floorplan 检查的原始输出。
saveDesign [file join $dir l12_floorplan.enc] ;# 保存本轮快照及工具配套结果。
defOut [file join $dir l12_floorplan.def] -floorplan -netlist ;# 从同一会话导出示例 DEF，实际范围以项目约定为准。
puts "Top=$top Run=$runId Handoff=$dir" ;# 输出版本和路径，方便下一会话核对。
```

:::fold 进阶 · 快照、Tcl 回放和 DEF 各要验证什么
| 入口 | 验证目标 | 常见缺项 |
|---|---|---|
| 完整快照恢复 | 同版数据库和关键物理对象可回读 | 恢复入口、配套数据或库路径不完整 |
| Tcl 回放 | 同版初始数据能重建选定约束和摆放动作 | 项目未导出的对象、流程依赖、对象名称变化 |
| DEF 导入 | 交换的几何和连接符合目标流程的约定 | 导出选项没包含所需段，或丢失工具专有约束 |

当需要保存 Innovus 专用 Floorplan 数据时，按项目选择 `saveFPlan` 与 `loadFPlan` 等方式并验证回读。对于工具专有对象，分别记录补充命令和生效证据。 [Cadence Innovus · Saving and Loading Floorplan Data](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=280)

`leon` 第 02 段的 `saveDesign` 要和原始 Top、前置检查及实际写出的配套文件一起阅读。应在新会话验证恢复入口及依赖，再归档。旧目录用于回退，试验输出采用独立 Run ID。 [打开 leon Floorplan 逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

:::pitfall 库能打开就把报告当成合格
打开只证明能加载。按同版清单核对位置、方向、约束和检查结果。未运行写 NOT RUN，尚有风险注明责任人、时间与上游批准条件。
:::

:::lab 给 PowerPlan 同事一份能接手的交接包
具备环境时，在独立会话证明快照可恢复。交付四类检查表、同版快照和 DEF、宏 PG Pin 位置与网名、供电入口预留及未关闭风险。桌面练习用本课失配样本填写拒收理由，并列出重新导出后要核对的内容。
:::

:::quiz
DEF 的 X 是 220000 DBU，每微米 1000 DBU，快照是 221.900 µm。偏差多少？|DEF 是 220.000 µm，绝对偏差 1.900 µm。
只有 DEF 可以替代完整快照吗？|先核对实际恢复范围。工具专有约束及其他依赖可能需要完整快照或额外回放。
Check Floorplan 执行结束后，什么能支持下游接手？|检查证据、恢复验证、同版交接产物和可追踪的待处理清单都要齐全。
如果发现本轮宏更改已生效，哪些前课证据要复查？|检查受影响的 Row、区域约束、Pin 接入、通道和与 Macro 相关的接口。
:::

:::check
- 能说明什么是同版，能发现实际坐标失配。
- 能从新会话恢复快照，独立核对 Row、Macro、IO、组约束和重点窗口。
- 能交出第 13 课所需的端点、预留位置和当前证据。
:::

[进入第 13 课 · 从这个 Floorplan 建单域供电](/lesson/03-70-innovus-lesson39/#l13)
