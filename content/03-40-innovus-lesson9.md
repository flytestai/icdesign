---
id: 03-40-innovus-lesson9
no: 42
stage: 3
title: 第 10 课时｜Floorplan：层次布局约束 Guide、Region 与 Fence
en: Floorplan Hierarchy Constraints
hours: 1
tags: [Innovus, Floorplan, Instance Group, Guide, Region, Fence]
summary: 把需求翻译成两条边界规则，计算东侧输出组的有效行容量，再用试摆和实例边框确认约束真的生效。
---

## 第 10 课时｜Floorplan：层次布局约束 Guide、Region 与 Fence {#l10}

:::note 本课实训
- 主任务（建议实操 30–35 分钟）：用第 9 课的 Row 记录为东侧输出组选择约束，做一次原框与扩框试摆。
- 交付：实际成员清单、边框、有效行面积、越界记录，以及一张要交给第 11 课复查的通道图。
- [下载实训包和记录表](/downloads/stage3-innovus-lab.zip) · [各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::goal 先选对 Guide、Region 或 Fence，再算这块区域放不放得下，最后验证谁进了框。
:::

:::scene SRAM 在东边，输出组也希望靠近东侧接口。项目要求组内成员必须在框里，同时允许其他单元共享空位。你需要选择约束，并确认框不会把宏通道挤住。
:::

### 一、两个问题就能选约束

先写清楚「哪些实例属于组」，再决定「这个组受到什么限制」。这一课把东侧输出组记为 `G_OUT`。它的成员取自实际门级网表。

| 项目需求 | 组内必须入框 | 组外可以进框 | 选择 |
|---|---|---|---|
| 让这一组尽量靠近东侧 | 否 | 可以 | Guide |
| 组内要全部入框，空位可以共享 | 是 | 可以 | Region |
| 组内要全部入框，区域留给组内 | 是 | 不允许组外标准单元 | Fence |

所以本课选择 **Region**。如果另有多电源域或物理分区要求，先核对项目的归属和供电意图，再决定用什么边界约束。场景以课程使用的 Legacy Innovus 为例。 [Cadence Innovus 19.11 · Module Constraints](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=240)

:::term Guide | 布局引导
给工具一个优先靠近的区域，试摆后检查成员的分布趋势和主要连线。
:::

:::term Region | 可共享的硬布局区域
组内目标是整个实例处在区域内。组外实例允许占用这个区域的合法空位。
:::

:::term Fence | 排他的硬布局区域
检查组内成员是否在区域内，也检查组外标准单元是否侵入。
:::

### 二、框看起来大，实际还有多少位置？

把第 9 课的可用行段画进边框。假设框的面积是 3000 µm²，Macro、Halo 与其他硬限制合并占 700 µm²，另有 200 µm² 行段不可用且与前项不重叠。教学估算留下 **2100 µm²** 有效行。上机以实际合法 Row 的统计为准。

| 算到哪一步 | 怎么算 | 结果 |
|---|---|---:|
| 组内占用 | `1600 ÷ 2100` | 76.2% |
| 加上预计会共享的组外单元 | `(1600 + 180) ÷ 2100` | 84.8% |
| 若题设要求留 25% 余量 | `1780 ÷ 0.75` | 至少约 2373.3 µm² |

这一题里原框需要调整。尝试向**远离宏通道的一侧**扩大，假设有效行升到 2480 µm²，则预估占用约 **71.8%**。25% 是本练习的门槛，实机以项目约定为准。调整后仍要复查组成员、邻区和接线空间。

### 三、在 Innovus 里建同一组、试两个框

**步骤 1 · 确认成员。** 打开 Design Browser 找输出逻辑，确认名单对应当前综合网表。综合展平后，用实际叶级实例清单建组。把数量和完整名称保存下来，两个候选共用一份名单。

:::fig innovus-lab-design-browser.png | 真实 Innovus Design Browser。①确认 Top。②展开 Modules。③核对实际成员，避免沿用 RTL 中已经变化的路径。
27,9
12,51
52,68
:::

**步骤 2 · 建组、指定边框。** 在试验副本使用 Floorplan 菜单中的 Instance Group 入口，创建 `G_OUT`。在 Group Instances 窗口选 Region 并设置边框。原框与扩框分别从同一底稿派生，记录唯一变化是矩形边界。项目若已有建组脚本，按同一名单运行并保存日志。

:::fig innovus-doc-22.png | 真实 Innovus Floorplan 菜单。①点击 Floorplan。②找到 Instance Group。③在版图中查看组和 Macro 的相对位置。
26,13
39,80
87,69
:::

:::fig stage3-lab-cadence-group-create.png | Cadence 文档中的真实 Group Instances 窗口。①写组名。②开启 Specify Box 并选 Region。③核对坐标和成员后确认。
49,20
40,38
58,47
:::

**步骤 3 · 查实际边界。** 打开 Floorplan Toolbox 或右侧的 Module 对象显示。试摆后点选 Region，核对成员完整边框、组外占用和旁边的通道。抽一个贴边实例检查，记录是左、右、下、上哪一侧超出。试摆日志若提示约束变化，先核对工具最终生效的类型。

:::fig innovus-doc-23.png | 真实 Innovus Floorplan Toolbox。①查看当前显示对象。②检查约束框与 Macro 的关系。③查看扩框方向的可用行和邻区。
9,37
32,50
70,65
:::

### 四、Tcl 练习，为什么中心在框内也会越界？

下面只查右边这一侧。约束框最右是 160 µm，一只单元的左边是 157 µm，右边到 161 µm。单元中心是 159 µm，**完整边框仍越界 1 µm**。

```tcl
# 在 Tcl 8.6 中验证 1 个实例的右边界，坐标已统一为微米。
set regionRight 160.0 ;# 记录 Region 右边界。
set instRight 161.0 ;# 从该实例的完整 BBox 取右边界。
set crossing [expr {max(0.0, $instRight - $regionRight)}] ;# 右边若超出就返回超出的距离。
puts [format "right crossing=%.1f um" $crossing] ;# 打印可与 GUI 标尺核对的距离。
```

实机用同样逻辑检查四边，并比较两版。Guide 可按项目接受少量外置成员。Region 查组内越界，Fence 还要查不属于这个组的标准单元进入。拿脚本回放时，从同版初始数据库对照名单、边框、约束类型和日志，不直接覆盖已验收数据库。

:::fold 进阶 · 有效利用率、Blockage 和层次边界
- 实际可用空间应以合法 Row 为主。剪行已反映在分母里。Macro、Halo 与 Blockage 若覆盖同一区域，损失只统计一次。
- Cadence 的 TU（目标利用率）和 EU（有效利用率）有各自的统计口径。19.11 手册说明在某些实现中 EU 达到 100% 时，Placement 可能把 Region 或 Fence 转为 Guide。用本机报告、日志和实际约束属性确认。 [Cadence 用户指南 · Effective Utilization](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=242)
- Placement Blockage 约束可放对象或密度。Routing Blockage 约束指定金属层的布线。需要给宏边留信号空间时分别核对，不用其中任一项替代实例组绑定。
- 非矩形区域要使用实际多边形或各矩形的几何并集，单一外包框可能会放过落在凹口里的对象。Tcl 回放、DEF 或工具专有约束的保存范围留到第 12 课验证。
- 结合 `leon` 第 02 段第 68–75 行，指出哪个对象限制单元，哪个位置需要另设布线预留。 [打开 leon Floorplan 逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

:::fold 进阶 Tcl · 在 Innovus 里导出要核对的成员名
项目先确认可用的 Legacy `dbGet` 语法，下面用 `u_output/*` 举例。综合已展平时使用项目核对过的叶级清单，不依赖这个示例路径。

```tcl
# 在已载入当前门级网表的 Legacy Innovus 会话中查询成员。
set pattern {u_output/*} ;# 换成 Design Browser 中的实际层次或对象模式。
set members [dbGet top.insts.name $pattern] ;# 仅查询匹配的实例名，不修改数据库。
if {$members eq "" || $members eq "0x0"} {error "No instances match $pattern"} ;# 空结果先回查网表与模式。
set members [lsort -unique $members] ;# 排序去重，保证原框与扩框对同一份名单。
puts "Group members: [llength $members]" ;# 打印数量，和项目的预期成员数比。
puts [join $members "\n"] ;# 每行输出一个实例名，便于归档和对照。
```

把读回的实例 BBox 统一成同一单位后，依次核对左、下、右、上四边，并记录具体越界方向。
:::

:::pitfall 把试摆时看到的彩色框当作成功
框已画出来，但组成员可能为空、来自旧网表，或实际约束发生变化。先查组成员和工具生效的类型，再拿边界与实例 BBox 对照。
:::

:::lab 从两版里选出可以做通道预检的一版
在记录表填原框与扩框的有效面积、实际组内越界、组外占用与离宏通道最近的边。选一版供第 11 课继续使用，并保留两版证据。桌面练习用本课的面积和越界数字手算，真实试摆的未执行项单列。
:::

:::quiz
必须在框内、又允许别的单元共享，应选什么？|Region。
1600 µm² 的成员放进 2100 µm² 有效行，组内占用大约多少？|约 76.2%，还要加上可能共享的组外面积。
实例中心是 159 µm，右边到 161 µm，Region 右边界 160 µm，是否完全入框？|没有完全入框，右侧越界 1 µm。
怎么证明扩大 Region 后没有把问题推给邻区？|锁定同一窗口和条件查看邻区可用行、Pin 接入与早期拥塞。
:::

:::check
- 能用「组内能否出、组外能否进」选约束。
- 能说明有效行面积、组外共享和实际试摆各回答什么。
- 能记录成员、边框和通道风险，供第 11 课复查。
:::

[进入第 11 课 · 检查 SRAM 通道和 Pin 接入](/lesson/03-41-innovus-lesson10/#l11)
