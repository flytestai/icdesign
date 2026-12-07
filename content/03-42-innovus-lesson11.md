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
- 主任务（建议实操 30–40 分钟）：对同一 Floorplan 做完整验收，冻结并在独立会话恢复一次。
- 交付：`l12_floorplan.enc`、同版 Floorplan DEF、验收记录、IO/Macro 约束与未关闭风险。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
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

### 二、在真实界面上做五分钟复盘

:::fig innovus-doc-09.png | 真实 Innovus 版图界面。①确认当前设计和视图。②在右侧切换 Floorplan 对象。③圈定交接时要复看的宏与行边界。
25,7
92,30
33,65
:::

1. 恢复最终候选。在 GUI 中依次打开 Die/Core、IO Pin、Macro、Row 与 Blockage 显示，以相同视角取全局图。对照步骤表核对最差通道和例外项。
2. 在 Floorplan/Verify 相关入口运行项目实际提供的几何和规划检查，使用 Violation Browser 跳转，记录违例种类、对象与坐标。随后把同版报告关联到清单。尚未布设 PG 的项目此处记录规划输入与预留，建网与连通检查进入第 13–14 课。

:::fig innovus-doc-04.png | 真实 Innovus 工具栏。①打开 Violation Browser，按项目运行结果定位标记，再复核问题对象及其坐标。
38,16
:::

3. 使用项目的保存动作冻结快照。Legacy 项目可以用以下保存入口；DEF 由本项目既有导出设置生成。保存时保留 `.enc` 与它引用的伴随目录或文件。实训包驱动用 `floorplan` 节点保存该课的检查点。

```tcl
puts "Top: [dbGet top.name]"
puts "Ports: [llength [dbGet top.terms.name]]"
saveDesign checkpoints/l12_floorplan.enc
```

:::fig innovus-doc-07.png | 真实 Innovus 命令窗口。①定位 checkpoint 操作所用的控制台，检查当前路径与命令返回。
15,12
:::

4. 用独立会话恢复快照，核对 Top、端口数量、Macro 坐标与方向、Row/Site 类型及约束对象。再确认恢复使用的不是旧运行路径。若文件名正确但对象数量或日期不同，以恢复后对象和版本清单为准，重新生成该批交付。
5. 对照第 11 课最差通道把风险分成必须整改、已有许可的限定条件和未执行。为每一项保留 Owner、临时措施与复查时间。关键检查若未通过，恢复可用候选并补齐后再进入下一阶段。

### 三、交给 PowerPlan 的最小包

| 文件或记录 | 本课完成标志 |
|---|---|
| `l12_floorplan.enc` 与同版 DEF | 独立会话可恢复，Top 与对象一致 |
| IO/Macro/Blockage 约束与变更记录 | 在另一台实验机可以用同版设置复查关键点 |
| PG 输入清单 | 项目供电网名、供电入口、宏 PG Pin、预留层和通道，标注哪里还需确认 |
| Floorplan 验收表 | Geometry、Pin、Macro、Row、可布性各有证据，未执行项单列 |

课堂练习可以模拟一份 DEF 还保留旧 Macro 坐标的错误发布。先对照恢复后的坐标，再定位 DEF 对应的 Run ID，重导并重签收。完成后将验收包交给[第 13 课](/lesson/03-70-innovus-lesson39/#l13)。
