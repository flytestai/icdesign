---
id: 03-40-innovus-lesson9
no: 42
stage: 3
title: 第 10 课时｜Floorplan：层次布局约束 Guide、Region 与 Fence
en: Floorplan Hierarchy Constraints
hours: 1
tags: [Innovus, Floorplan, Instance Group, Guide, Region, Fence]
summary: 用同一模块对比三类层次约束，结合有效 Row 面积、可越界规则与周边热点选择满足项目目标的边界。
---

## 第 10 课时｜Floorplan：层次布局约束 Guide、Region 与 Fence {#l10}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：为同一组标准单元试验 Guide 与 Region。若有严格物理隔离需求，再在独立副本试 Fence。
- 交付：实例成员清单、约束边框、容量计算、两份使用相同设置得到的试摆结果及选择理由。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

### 一、对象和约束各自负责什么

Instance Group 定义「哪些实例属于一组」，Guide、Region 与 Fence 定义「这些实例应该去哪里」。导入后先查逻辑层次。若综合已展平，使用综合网表里确实存在的实例组成训练组，保留组的成员清单。以下适用于标准单元分组和同一项目视图。

| 约束 | 组内单元可以到边框外吗 | 组外单元可以进入吗 | 典型场景 |
|---|---|---|---|
| Guide | 可以，工具把该位置作为引导 | 可以 | 有大量内部连线的模块希望靠近一个 SRAM 数据端 |
| Region | 受约束的标准单元应在区域内 | 可以 | 接口逻辑必须集中在某侧，附近仍允许通用逻辑 |
| Fence | 受约束的标准单元应在区域内 | 禁止组外标准单元进入 | 项目明确要求隔离的物理分区，或按功耗意图形成的域内区域 |

Placement Blockage 管的是某片区域可以放什么，不能代替组成员与区域的绑定。区域边框和 Routing Blockage 也需要分开审计。精确语义及约束创建路径请核对 [Cadence Innovus 19.11 用户指南 · Module Constraints](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=240)。

### 二、用真实界面创建并核对

:::fig innovus-doc-22.png | 真实 Innovus Floorplan 菜单。①打开 Floorplan。②在 Instance Group 子菜单管理实例组。③回到版图查看约束与现有 Macro 的相对位置。
26,13
39,80
87,69
:::

1. 在 Design Browser 选择实验组。例子可选 `stage3_block` 输出辅助逻辑，具体成员从实际综合网表确认。记录实例数和总标准单元面积，以及与哪只宏或 IO 有最多连线。

:::fig innovus-doc-03.png | 真实 Innovus 工具栏。①通过 Design Browser 入口查看实例层次并确认成员范围。
33,23
:::

2. 在副本 A 通过 Floorplan → Instance Group 相关功能创建实例组。根据实际版本，在该组的 Attribute Editor 里确认 Constraint Type 为 Guide，输入边框并记录坐标。项目若用 Tcl，重用已验证的分组脚本，并把成员、类型和坐标写入记录。

:::fig stage3-lab-cadence-group-create.png | Cadence 文档中的真实 Group Instances 窗口。①填组名。②启用 Specify Box 后选择 Guide、Region 或 Fence。③填写边界坐标并核对成员后保存。
49,20
40,38
58,47
:::

3. 在副本 B 保持相同实例、边框、库、MMMC 和试摆配置，将此组改为 Region。分别出图，查看成员分布，并从报告或导出坐标核对越界情况。Region 里有其他逻辑是允许的；若改用 Fence，再检查组外实例。
4. 若某硬约束的组员越界或堆在边缘，检查组成员与层次、可用行、端部物理单元占用、重叠组和固定实例。先判断容量，再改变区域边界或约束类型。将约束类型、边界、成员和报告一起保存。

### 三、先用行面积验算，再看试摆结果

练习框面积为 3,000 µm²。Macro、Halo 和硬 Blockage 的覆盖并集为 700 µm²，剪行和端部消耗 200 µm²，剩余约 2,100 µm²。组内标准单元总面积 1,600 µm²，占有效行面积约 76.2%。若课程题设要求预留 25% 容量，至少需要约 2,133 µm² 有效行。B 版硬约束在当前边框下不满足这道题的预留要求，即使某次试摆能摆进去，也要保留这项证据。

| 观察 | 下一步 |
|---|---|
| Guide 有少量越界，关键连线变短且附近拥塞可接受 | 保留引导，记录越界数量与位置 |
| Region 内成员密度高、输出集中在同一侧 | 放宽框或改变邻接关系，一次改变一项并重比 |
| Fence 和父区域重叠或域定义不一致 | 查父子层次和项目功耗意图，先恢复逻辑和物理边界一致 |
| 边框足够大但合法化仍失败 | 核对多高度单元、可用行碎片和相邻约束，补查第 9 课记录 |

记录「选用哪类约束、为什么、遇到什么现象应回退」。把区域坐标、布线限制层和试摆时固定的宏一起带到[第 11 课](/lesson/03-41-innovus-lesson10/#l11)，这样才能判断后续拥塞是约束造成还是宏通道本身不足。窗口可对照 [Cadence Innovus 19.11 用户指南 · Grouping Instances](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=246)。
