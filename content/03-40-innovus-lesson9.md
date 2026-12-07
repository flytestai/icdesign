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

### 五、四类约束的完整对照：Guide、Region、Fence、Blockage

第 1~4 节用「两个问题」教会了选约束。这一节把层次约束的知识补成完整体系——这四类约束的语义差异、优先级和典型组合，是从「会用工具」到「做对 floorplan」的分水岭，也是面试高频题。

#### 5.1 语义对照表

| 约束 | 语义 | 允许哪些对象 | 强度 | 典型用途 |
|---|---|---|---|---|
| Guide（引导框） | 建议这些单元大致落在这个区域 | 该模块的单元 | 弱：放不下时工具可溢出到框外 | 让 place 尊重模块聚类，同时保留灵活性 |
| Soft Region | 倾向于放进来，不禁止别的单元 | 本模块单元优先 | 中：满时其他单元可借用 | 共享大宏周边的模块 |
| Hard Region | 只许本模块单元进入，不许溢出 | 本模块单元 | 强：本模块单元必须全部进框 | 时钟域隔离、物理分区交接 |
| Fence（栅栏） | 双向禁入：本模块必须进框，其他模块禁止进入 | 本模块单元 | 最强 | 与 top 交界的关键 block、硬宏保护区 |
| Placement Blockage | 只禁止摆放 | 一切单元 | 区域级 | Halo、IO 环带、PG 走廊 |

**记忆法**：Guide 管自己，Region 管自己（强一点），Fence 管自己还管别人，Blockage 谁都管就是不管归属。

#### 5.2 优先级与冲突处理

约束可以叠加，冲突时的解析顺序要清楚：

1. **Placement Blockage 永远赢**：任何单元不能落在 blockage 区域，无论 region 怎么说。所以「给 region 挖洞」的标准做法是叠一块 partial blockage，而不是改 region 形状。
2. **Fence > Hard Region > Soft Region > Guide**：更强的约束覆盖更弱的语义。同一个模块既有 guide 又有 fence 时，工具按 fence 执行，guide 只是冗余记录——清理时要把冗余删掉，避免后人误读。
3. **Macro 的 pStatus 与一切约束独立**：Macro 是 fixed/locked 就不会动，约束只管标准单元。

**动手验证**：在 Innovus 里用 `getRegions`、`getFences`、`get guide` 类查询把当前设计的所有约束列出来，和项目交接文档对照——每个约束都应该有「谁提的需求、哪次会议定的」出处。没有出处的约束要么删掉，要么补记录，这是 floorplan 交接纪律的一部分。

#### 5.3 Halo：宏的随身保护区

:::term Halo | 宏晕圈
围绕 Macro 的一圈禁止摆放区，随宏移动自动跟随。作用有三：给宏 PG Pin 的引出留通道、给宏边界 endcap/boundary 单元留位置、避免标准单元贴着宏导致 pin access 恶化。40nm 项目典型 Halo 宽度按宏 PG Pin 密度定：Pin 密度低的小宏 1~2 μm，带大量 PG Pin 的大宏（如 1.1mm² 的 CPU 子系统宏）可到 3~5 μm。
:::

Halo 与 Fence 的区别要分清：Halo 绑定宏、随宏走、只为这一个宏服务；Fence 绑定模块边界、管一整个区域。两者经常组合使用——宏加 Halo，宏所属模块再加 Fence，双层保护。

#### 5.4 组合拳的标准场景

| 场景 | 推荐组合 | 理由 |
|---|---|---|
| SRAM 阵列 + 周边逻辑 | 宏 Halo + 模块 Soft Region | 宏周围必须留空；模块单元优先靠近但不禁止流动 |
| CPU 子系统交接块 | Fence + 宏 Halo | 独立交付的块必须形状可控，边界内不许混入外部单元 |
| 时钟生成模块（PLL/分频） | Hard Region + 局部 partial blockage | 隔离噪声源，同时控制局部密度 |
| 与 top 交界的通道区 | Placement Blockage 条带 | 保证通道资源不被本块单元占用 |
| 待定的实验区域 | Guide | 保留最大灵活性，place 结果不满意可随时撤 |

### 六、Tcl 深入：用脚本建立和审计约束

GUI 建约束快，但**可复现、可审计**的约束必须走脚本。第 3~4 节的练习是单个动作，这里给出约束管理的完整脚本套路。

#### 6.1 建立约束的标准写法

```tcl
# 为 CPU 子系统建立 Fence（40nm 项目：独立交付块）
create_region u_cpu \
  -type fence \
  -rect {120.0 80.0 980.0 560.0}

# 把模块实例挂到 region 上（按层次前缀抓取）
add_region u_cpu -hier u_cpu

# 为大宏加 Halo（宽度按 PG Pin 密度定，CPU 子系统宏取 3.5）
addHaloToBlock -distance 3.5 \
  -bottom {M1 M2} -top {M9 M10} \
  [get_cells u_cpu/inst_ram]

# 通道保护区：partial blockage，保留 40% 可用
createPlaceBlockage -box {120.0 60.0 980.0 78.0} \
  -name chn_guard_top -partial 40
```

**执行风险**：`add_region -hier` 的层次前缀抓取范围取决于网表层次名，网表重构（综合交接换了名字）后脚本会静默挂空——挂空时 add_region 不报错但什么都没绑上。每次跑完约束脚本，立刻用 `get_cells -of_objects [get_region u_cpu]` 抽查绑定数量，与模块 instance 数量级对照。

#### 6.2 审计脚本：一次性列出所有约束

```tcl
# 审计 1：列出全部 region/fence 与挂接数量
foreach_in_collection r [get_regions *] {
  set name [get_property $r name]
  set n [llength [get_cells -quiet -of_objects $r]]
  puts "REGION $name  members=$n"
}

# 审计 2：未被任何约束覆盖的层次模块（可能漏建约束）
set tops [get_top_modules]
foreach m $tops { puts "TOP-MODULE $m" }

# 审计 3：Macro 是否全部带 Halo
foreach_in_collection c [get_cells -filter "is_macro==true"] {
  set n [get_property $c name]
  if {[get_halos -quiet -of_objects $c] == ""} {
    puts "NO-HALO $n"
  }
}
```

审计输出就是交接文档的素材：`REGION ... members=` 一列数字如果和模块规模差一个数量级，多半是网表重构后约束挂空了；`NO-HALO` 列表里的宏必须补 Halo 或明确豁免并注明原因。

### 七、约束与后续阶段的连锁影响

Floorplan 阶段建的每一条约束，都会沿流程传递下去。把这条链想清楚，才知道哪些约束值得争、哪些应该放手：

| 后续阶段 | 约束怎么影响它 | 你能做什么 |
|---|---|---|
| Placement | fence/hard region 满溢时 place 失败，工具报 unconstrained 溢出 | 满 95% 前放宽为 soft region 或扩大框 |
| Congestion | 约束过密导致局部单元堆积，通道不够 | 用 partial blockage 控制密度而不是收紧 fence |
| CTS | 时钟 buffer 落不进 region 会被放远，clock latency 变长 | 时钟相关模块的约束区域预留 buffer 空间 |
| PG | Stripe 需要穿过 region 时，标准单元要避让 | 竖向 Stripe 走廊上加 blockage 条带 |
| ECO | 后期 ECO 的备用单元要落在 region 外的空隙 | 预留 spare 空隙或用 spare cell 预埋 |

**经验法则**：约束越强，floorplan 越可控、后面越容易死板。40nm 项目的分寸是——**交付边界用 fence，行为倾向用 region，其余全用 guide 加 blockage 微调**。全部上 fence 的设计，后期 place/CTS 溢出报错会成倍增加。

### 八、实例推演：一组约束从建立到救场

跟着一道桌面推演把本课知识串起来（数值为训练用）：

**背景**：模块 A（约 8 万 instance）在 die 东南角，其东北面是 4 颗 SRAM，SRAM 已经摆好并加 2 μm Halo。模块 A 逻辑上属于 CPU 子系统，但物理上和内存控制器共享一条数据通道。

1. **第一版约束**：给 A 建 fence，框恰好贴着 SRAM Halo。place 试跑：A 的 8 万单元只有 7.2 万进框，2 千个溢出——框满。
2. **判断**：溢出单元是否可接受？查它们的类型——全是 CTS 后才会出现的 buffer 类，place 阶段溢出的都是时序关键单元，不可接受。
3. **第二版**：框向西南扩 10 μm（那里是备用区域）。再跑：全部进框，但框内西南角出现局部密度 92% 的热点。
4. **第三版**：西南角加 60% partial blockage 压密度，框再扩 5 μm。再跑：密度峰值降到 78%，溢出 0。
5. **结论**：A 用 fence 但框要留 15% 余量；密度热点用 partial blockage 化解而不是继续扩框（扩框会吃掉备用区域）。

把每版的「约束设置 + place 报告关键数字」记进实验表——这就是第 12 课交接文档里「约束演化记录」的雏形。

:::lab 上机练一遍
1. 恢复第 10 课起点快照，运行 6.2 的三个审计脚本，把输出存为 `l10_audit.rpt`。
2. 修复审计发现的问题：为 NO-HALO 的宏补 Halo，为挂空数量为 0 的 region 重新绑定。
3. 建立一组 fence + halo + partial blockage 的组合约束（照 6.1 的标准写法）。
4. 对同一模块分别建 guide 版与 fence 版约束，各跑一次全局 place，记录溢出数量与局部密度峰值，填进 A/B 对比表。
5. 把 fence 版中密度峰值超过 85% 的区域用 partial blockage 压一轮，复测密度峰值。
6. 汇总约束清单（名称、类型、坐标、挂接数、出处）与两版 place 对比数据，归档 `l10_constraint_evidence`。

验收标准：审计脚本零未解释告警；A/B 对比表完整；每条约束有出处记录。
:::

:::pitfall 把 fence 当成「摆好的保险箱」，从此不管溢出
**现象**：模块建了 fence，place 报溢出 2000 个，觉得「反正约束是对的，工具会自己想办法」。

**事实**：fence 的语义就是「必须全进框」，溢出说明框不够大或约束冲突，工具不会替你打破 fence——它只会把溢出单元丢在框外某个角落，时序一片红。

**后果**：溢出单元落在任意位置，关键路径被拉长；place 收敛报告里 unconstrained 溢出越积越多，最后 place 阶段直接失败。

**做法**：fence 满 90% 就开始警觉；溢出单元抽样看类型（buffer 可容忍、关键单元不可）；超阈值立刻扩框或降级 soft region，把决定写进约束演化记录。
:::

:::pitfall Halo 宽度一刀切，全设计统一 1 μm
**现象**：为了省事，所有宏统一加 1 μm Halo。

**事实**：Halo 的需求由宏 PG Pin 的密度和引出方向决定。PG Pin 密集的大宏，1 μm 连 Pin 引出的缓冲都不够；而 PG Pin 稀疏的小宏，3 μm 的 Halo 纯属浪费可放置面积。

**后果**：小宏白丢面积、大宏 pin access 恶化——两头都不对。

**做法**：按宏分类定 Halo：大宏（PG Pin > 50）3~5 μm、中宏 2 μm、小宏 1 μm；同一批 SRAM 可统一，跨类型宏必须分类。
:::

:::pitfall 网表重构后约束脚本静默挂空
**现象**：综合换了版本、层次名变过，约束脚本照跑不误，place 却把单元撒得到处都是。

**事实**：`add_region -hier u_cpu` 这类按名字绑定的命令，网表里没有 `u_cpu` 时不报错、直接绑 0 个对象。所有 region 变成空壳，约束形同虚设。

**做法**：约束脚本永远以「绑定数量审计」收尾（6.2 审计 1）；交接文档里记录约束依赖的层次名版本；网表更新后先跑审计再继续。
:::

:::check
- 能一张表说清 guide / soft region / hard region / fence / blockage 的语义差异与强度顺序
- 能说出约束冲突时的解析顺序，以及「给 region 挖洞」的标准做法
- 能解释 Halo 的三个作用，并按宏的 PG Pin 密度给 Halo 定宽
- 能用 Tcl 建立标准约束组合，并跑三段审计脚本发现挂空与漏 Halo
- 能说出强约束沿流程的五个连锁影响，把握「fence 只给交付边界」的分寸
- 能独立完成 fence/soft 两版 place 对比并用 partial blockage 压密度
:::
