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
- 主任务（建议实操 30–40 分钟）：为同一组标准单元做 Guide 和 Region 试摆，并用案例判断何时需要 Fence。
- 交付：`l10_group_trial`，含成员列表、边框、容量账、试摆前后截图、组内外实例统计与采用理由。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**02 段第 68–75 行**　原稿展示放置阻挡且预留路由阻挡，本课再建立 Guide/Region/Fence 对照。使用同一成员与边框记录，并通过独立副本复建，比较成员约束、密度限制与层遮挡。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

### 一、对象和约束各自负责什么

Instance Group 定义「哪些实例属于一组」，Guide、Region 与 Fence 定义「这些实例应该去哪里」。导入后先查逻辑层次。若综合已展平，使用综合网表里确实存在的实例组成训练组，保留组的成员清单。以下适用于标准单元分组和同一项目视图。

| 约束 | 组内单元可以到边框外吗 | 组外单元可以进入吗 | 典型场景 |
|---|---|---|---|
| Guide | 可以，工具把该位置作为引导 | 可以 | 有大量内部连线的模块希望靠近一个 SRAM 数据端 |
| Region | 受约束的标准单元应在区域内 | 可以 | 接口逻辑必须集中在某侧，附近仍允许通用逻辑 |
| Fence | 受约束的标准单元应在区域内 | 禁止组外标准单元进入 | 项目明确要求隔离的物理分区，或按功耗意图形成的域内区域 |

Placement Blockage 管的是某片区域可以放什么，不能代替组成员与区域的绑定。区域边框和 Routing Blockage 也需要分开审计。精确语义及约束创建路径请核对 [Cadence Innovus 19.11 用户指南 · Module Constraints](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=240)。

开始建组前，先把需求写成可检查的一句话。例如「输出寄存器尽量靠近东侧 IO」只要求位置趋势，先试 Guide；「指定的 960 个标准单元必须在框内，允许其他逻辑共享空位」才是 Region 的验收口径。若项目还明确限制组外单元进入，再核对 Fence 和父子层次要求。对于多电源域，域归属和供电策略仍由项目功耗意图确定。

### 二、用真实界面创建并核对

:::fig innovus-doc-22.png | 真实 Innovus Floorplan 菜单。①打开 Floorplan。②在 Instance Group 子菜单管理实例组。③回到版图查看约束与现有 Macro 的相对位置。
26,13
39,80
87,69
:::

**步骤 1**　在 Design Browser 选择实验组。例子可选 `stage3_block` 输出辅助逻辑，具体成员从实际综合网表确认。记录实例数和总标准单元面积，以及与哪只宏或 IO 有最多连线。


:::fig innovus-doc-03.png | 真实 Innovus 工具栏。①通过 Design Browser 入口查看实例层次并确认成员范围。
33,23
:::

   试摆前把成员列表保存成一份稳定的输入。以下 Legacy 控制台查询只读，`u_output/*` 是示例，先按浏览器中的实际层次替换。若综合网表已展平，改用经过核对的叶级实例清单。

```tcl
set group_pattern {u_output/*}
set members [dbGet top.insts.name $group_pattern]
if {$members eq "" || $members eq "0x0"} {
    error "No instances match $group_pattern. Check the netlist hierarchy."
}
set members [lsort -unique $members]
puts "Group members: [llength $members]"
puts [join $members "\n"]
```

**步骤 2**　在副本 A 通过 Floorplan → Instance Group 相关功能创建实例组。根据实际版本，在该组的 Attribute Editor 里确认 Constraint Type 为 Guide，输入边框并记录坐标。项目若用 Tcl，重用已验证的分组脚本，并把成员、类型和坐标写入记录。


:::fig stage3-lab-cadence-group-create.png | Cadence 文档中的真实 Group Instances 窗口。①填组名。②启用 Specify Box 后选择 Guide、Region 或 Fence。③填写边界坐标并核对成员后保存。
49,20
40,38
58,47
:::

**步骤 3**　在副本 B 保持相同实例、边框、库、MMMC 和试摆配置，将此组改为 Region。分别出图，查看成员分布，并从报告或导出坐标核对越界情况。Region 里有其他逻辑是允许的；若改用 Fence，再检查组外实例。

**步骤 4**　若某硬约束的组员越界或堆在边缘，检查组成员与层次、可用行、端部物理单元占用、重叠组和固定实例。先判断容量，再改变区域边界或约束类型。将约束类型、边界、成员和报告一起保存。


:::fig innovus-doc-23.png | 真实 Innovus Floorplan Toolbox 和版图。①核对工具箱的显示对象。②在版图中看边框与宏的重叠。③沿约束边观察相邻区域是否还有可用行。
9,37
32,50
70,65
:::

:::fig innovus-doc-05.png | 真实 Innovus All Colors 面板。①展开 Module。②分别查看 Guide、Fence 与 Region 的颜色和可见性。③若选不中区域对象，核对右侧 Select 开关。
41,23
48,34
94,31
:::

试摆前确认边框没有越过 Core，命名包含组和候选版本。画好后回读 Group Name、Constraint Type 及坐标，试摆后逐个对照跨边界的目标实例。判断硬约束时使用实例的完整物理边界以及工具的合法性报告，单看中心点可能遗漏压边。如果工具可切换 net 与 blockage，先看成员分布，再打开宏和硬阻挡来定位失败原因。

### 三、先用行面积验算，再看试摆结果

练习框面积为 3,000 µm²。Macro、Halo 和硬 Blockage 的覆盖并集为 700 µm²，剪行和端部消耗 200 µm²，剩余约 2,100 µm²。组内标准单元总面积 1,600 µm²，占有效行面积约 76.2%。若课程题设要求预留 25% 容量，至少需要约 2,133 µm² 有效行。B 版硬约束在当前边框下不满足这道题的预留要求，即使某次试摆能摆进去，也要保留这项证据。

面积账要以实际合法行段复核。Macro 与 Blockage 重合的面积只扣一次，已剪除的行段也不应再扣。若用 Region，组外单元也可能消耗容量。假设为组外单元预估 180 µm²，同一 25% 预留目标下需要 `(1,600 + 180) ÷ 0.75 ≈ 2,373.3 µm²`，故可把 2,374 µm² 作为整数级初筛。若有工艺约束的多高度单元，另算连续可用行。矩形面积达标后还需要用试摆验证。

| 观察 | 下一步 |
|---|---|
| Guide 有少量越界，关键连线变短且附近拥塞可接受 | 保留引导，记录越界数量与位置 |
| Region 内成员密度高、输出集中在同一侧 | 放宽框或改变邻接关系，一次改变一项并重比 |
| Fence 和父区域重叠或域定义不一致 | 查父子层次和项目功耗意图，先恢复逻辑和物理边界一致 |
| 边框足够大但合法化仍失败 | 核对多高度单元、可用行碎片和相邻约束，补查第 9 课记录 |

### 四、读一份三方案试摆结果

下表是同一成员清单的教学记录。A 到 B 只改约束类型，B 到 C 只改边框。题设要求成员全部入框、允许组外共享，并给后续缓冲和重排预留 25% 的有效行。

| 验收项 | A · Guide | B · Region 同框 | C · Region 扩框 |
|---|---:|---:|---:|
| 有效行面积 | 2,100 µm² | 2,100 µm² | 2,500 µm² |
| 组内单元在框外 | 32 | 0 | 0 |
| 框内组外单元面积 | 180 µm² | 180 µm² | 210 µm² |
| 宏边最差窗口的溢出 | 2 tracks | 6 tracks | 2 tracks |
| 局部未豁免的摆放违规 | 0 | 0 | 0 |

B 满足入框，但框内标准单元估算占用 84.8%，余量小于 25%。C 的估算占用为 `(1,600 + 210) ÷ 2,500 = 72.4%`，再加上同条件下热点下降，可以选择 C，并留给第 11 课复查邻近通道。若需求只有「靠近」，A 也值得比较；它允许 32 个单元留在框外，能降低边界的放置压力。

### 五、常见失效与验收题

| 现象 | 排查顺序 | 通过证据 |
|---|---|---|
| 保存并恢复后找不到原组 | 先核对 Top 和快照，再查约束文件的加载顺序和成员命名 | 同组名、同类型、同边框、同成员列表 |
| Region 里有组外单元 | 先确认需求。仅在需要禁止组外进入时才回到 Fence 方案 | 实际类型和组外数量符合项目要求 |
| 子 Fence 有一部分跑到父域之外 | 查逻辑父子关系与两框坐标，重新对齐合法范围 | 父子坐标、成员与功耗意图记录一致 |
| 试摆通过，区域边缘出线困难 | 在同视图标出密集 Pin、Macro、布线阻挡和局部容量 | 同一坐标的前后比较与下一课复查项 |

交出 A/B 的实际变化项、保持固定的设置、成员入框数和一次选择理由。桌面题可以追加一问：把 C 改成 Fence 后，原来位于框内的组外逻辑去哪里？在作出判断前先检查周围区域的有效行和通道。把区域坐标与报告带到[第 11 课](/lesson/03-41-innovus-lesson10/#l11)。界面参照 [Cadence Innovus 19.11 用户指南 · Grouping Instances](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=246)。

### 六、创建五类约束并用 Tcl 复建

**准备**　在第 9 课快照的独立副本操作。记下原有 Blockage 名称与组成员。选 Core 内不覆盖固定 Macro 的小窗口，下面的坐标和金属层用自己的项目值替换。

:::fig innovus-doc-24.png | 项目原图中的 Innovus 工具栏与版图。①从工具栏打开 Placement Blockage 相关功能。②在宏外选试验窗口。③查看选定的约束边缘。
24,19
64,53
59,73
:::

**步骤 1**　用 Group Instances 创建测试 Fence，核对成员和坐标。回读该动作在 `innovus.cmd` 中的记录，保存到自己的 Tcl。通过第 8 课的入口用 GUI 创建一个 Soft Blockage，记录同一会话的命令。其他类型可参考下例，四个测试框便于分别观察。

```tcl
createPlaceBlockage -type hard -box {30 30 45 45} -name l10_pb_hard
createPlaceBlockage -type partial -density 50 -box {48 30 65 45} -name l10_pb_partial
createPlaceBlockage -type soft -box {30 50 45 65} -name l10_pb_soft
createRouteBlk -name l10_rb_m3 -layer {M3} -box {48 50 65 65}
```

已用 GUI 创建 Soft 的副本，直接核对属性和日志。把上面的完整建组过程录入脚本之后再到干净的副本回放，避免在同一库重复创建。使用项目版本所支持的命令选项。Partial 的百分比按当前命令定义解释，回读实际存储的密度限制。

:::fig innovus-doc-25.png | 项目原图中的 Innovus Floorplan 菜单。①打开 Floorplan。②指向 Edit Floorplan。③选择 Create Routing Blockage，再在本机设置里指定目标层。
14,13
24,47
57,60
:::

**步骤 2**　执行项目版本支持的按名称删除操作，例如删除 `l10_pb_hard`，并复查原有项目约束和其他测试约束。随后打开一份同样的干净副本，运行保存的脚本，逐一比对名称、种类、坐标、密度与阻挡层。验收时还应确认原有项目对象的数量及属性一致。

**交付**　一个 Fence 的成员表、四种阻挡的截图和属性表、可复建的 `l10_constraints.tcl` 与回放日志。保留第 8 课的既有项目约束，并把影响 `CH-01` 的约束名称带入第 11 课。
