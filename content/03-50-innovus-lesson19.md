---
id: 03-50-innovus-lesson19
no: 53
stage: 3
title: 第 21 课时｜CCOpt Spec 与 CTS 参数配置
en: Lesson 21: CCOpt Spec and CTS Parameter Configuration
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 把 NDR 和 Route Type 配到不同树段，追查 Slew 目标来源。用 SRAM 对照图分清组目标、单脚偏移与实际到达时间。
---

## 第 21 课时｜CCOpt Spec 与 CTS 参数配置 {#l21}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：手动设计 NDR、绑定树段并核对 CCOpt Spec。
- 交付：已确认的 Buffer 列表、Route Type 与目标值，以及按树统计的 Sink 清单。
- 跟做范围：高级 Shielding 选择单独对照。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 33–68 行**　对照 target_skew、target_max_trans、Spec 和 NDR。逐层比较 cts_2w2s 实际线宽与间距，读回 Top/Trunk/Leaf 的路由规则，不通过标签猜测倍率。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 为什么时钟主干要特别照顾，到了末端却可能换一种走法？
主干影响很多分支，末端则要钻进密集的引脚区。非默认布线规则 NDR 描述线宽和间距，Route Type 把规则与选层偏好组合起来，再分配给不同树段。
:::

:::goal 沿主干和叶段各查一次规则，再核对时钟边沿的目标值。
:::

### 一、CCOpt Clock Tree Specification 是什么？

> **一句话说清这一课**：CTS 开工前要先写一份「施工规范」——**Clock Tree Specification**：哪些脚算 Sink、主干/末端各用哪几层金属、走多宽多间距（NDR）、要不要屏蔽、目标转换时间和偏斜定多少。这份 Spec 写好了，工具才知道怎么建树。

打个比方：这份 Spec 就是给装修队的**施工交底单**——「主干用 6 分管、走吊顶；入户用 4 分管、走墙槽；总闸到最远户的压差不超过 X」。交底单写得含糊，干出来的活就没法验收。


先看一棵树要送到哪些接收脚，再看主干和末端怎么走线。实操时用 [Spec 导出、读回与实例染色](/lesson/03-50-innovus-lesson19/#topic-10)核实 HCLK 和 FCLK 的接收范围。

CCOpt 的配置主要由两部分组成：

| 配置部分 | 主要内容 | 作用 |
|---|---|---|
| Clock Tree Specification | Clock Tree、Generated Clock Tree、Skew Group、Source / Sink 关系 | 描述要构建哪些时钟树、平衡哪些 Sink |
| CCOpt Properties / Route Types | NDR、Preferred Layer、Shield Net、Buffer / Inverter、Transition / Skew 目标 | 定义时钟树如何构建和布线 |

一个 Route Type 将 NDR、Preferred Routing Layer 和 Shielding 等路由属性绑定在一起；再通过 set_ccopt_property route_type 把它分配给 Leaf、Trunk 或 Top 时钟网络。

:::fig stage3-l19-1.png | 图 1：NDR → Route Type → net_type 绑定 → CCOpt Spec → 前置检查。
:::

### 二、手动设计 NDR，先算一对线要占多宽

**先看例子**　M5 上两根线各宽 0.05 µm，中间空 0.05 µm，合起来占 0.15 µm。换成 2W2S 后，两根线加一道缝共占 0.30 µm。原来只剩 0.25 µm 的通道，还塞得下吗？

**先看截面。** W 是金属线本身的宽度，S 是两条相邻金属边缘之间的空隙。两根等宽平行线的中心距是 W + S，从最左边到最右边则是 2W + S。上例连两侧额外留空都还没算，就已经差了 0.05 µm。

:::fig cts-ndr-width.svg | 图 2　同一比例下比较两根平行线。中间的白缝量 S，彩色线条量 W。教学示意，单位为 µm。
:::

**为什么还要加宽？** 同一层、长度和厚度不变，加宽一般能降低线电阻。但金属面积变大也可能增加对地电容。拉开间距通常能减小相邻长平行线的耦合，代价是旁边留给其他网络的空间减少。若信号线被迫绕远，整块设计的时序反而可能变差。

#### 拿一份工艺表练习

普通走线先遵循技术 LEF 的默认规则。NDR（Non-Default Rule，非默认布线规则）为选定网络另定线宽、间距等要求。工艺库或项目 LEF 可能已提供合适的规则，先查现成定义，再决定是否手工创建。

| 层名 | 默认宽度 W（µm） | 最大宽度（µm） | 基础最小间距 S（µm） |
|---|---:|---:|---:|
| M1 | 0.05 | 4.5 | 0.05 |
| M2 | 0.05 | 4.5 | 0.05 |
| M3 | 0.05 | 4.5 | 0.05 |
| M4 | 0.05 | 4.5 | 0.05 |
| M5 | 0.05 | 4.5 | 0.05 |
| M6 | 0.05 | 4.5 | 0.05 |
| M7 | 0.50 | 12.0 | 0.50 |
| M8 | 0.50 | 12.0 | 0.50 |
| M9 | 2.00 | 35.0 | 2.00 |

这组数来自课堂练习。M7～M9 较宽，项目可能留给电源网或长距离互连，实际分配要看顶层规划。这与 leon 示例中用 Metal1、Metal2 命名的层表要分开核对。M1 与 M2 默认值一样，本次却只改 M2～M6。**倍率只对指定范围有效。**

**能算出来，不等于能布出来。** 基础间距只是起点。宽线、平行长度、线端、过孔和布线网格都可能增加占用。即便线宽没超过 maxWidth，也要按本项目工艺检查。

### 三、在 Innovus 手动创建 2W2S_CTS

**跟做提示**　用同一份已载入网表、技术库、SDC 和 CTS 基础配置的练习库。先保留原来的检查结果，再做改动。下面使用 Innovus 传统命令界面，层名按 M1～M9 举例。

#### 第一步　按层名查表

```tcl
# 先看库里有哪几层、每层默认宽度和最大宽度是多少
dbGet head.layers.name       ;# 列出全部层名，里面可能还有通孔层
dbGet head.layers.width      ;# 查看默认宽度
dbGet head.layers.maxWidth   ;# 查看最大宽度字段
dbGet head.layers.minSpacing ;# 查看基础最小间距
```

不要把第一条输出的名字总数当作金属布线层数。想填表时，让每一行都带着层名，避免某列缺值后上下错位。

```tcl
# 只挑出布线层（routing），逐层打印名字、宽度和最大宽度
set metals [dbGet -e -p head.layers.type routing] ;# 只取类型为 routing 的层对象
puts "Routing layers = [llength $metals]" ;# 统计布线层数，项目实际可用层另查
foreach m $metals { ;# 每次读取同一个层对象的四个字段
    puts [list [dbGet $m.name] [dbGet $m.width] [dbGet $m.maxWidth] [dbGet $m.minSpacing]] ;# 依次打印层名、默认宽、最大宽、基础间距
} ;# 结束逐层查询
```

若显示 `Metal2` 而非 `M2`，下面的层范围也要改。遇到空字段或 `0x0`，回查技术 LEF 和本机属性说明，别把缺项填成 0。

#### 第二步　记下改动前的状态

```tcl
# 建 NDR 前先看已有规则和当前 route_type 配置，避免同名覆盖
dbGet head.rules.name ;# 先查库里已有的规则名，避免同名重建
get_ccopt_property route_type -net_type trunk ;# 记录原来的主干配置
get_ccopt_property route_type -net_type leaf ;# 记录原来的末端配置
ccopt_design -check_prerequisites ;# 留存本次基线预检日志，先处理阻断错误
```

#### 第三步　给 M2 到 M6 配一条规则

```tcl
# 建一条「两倍宽 + 两倍间距」的 NDR，M2 到 M6 都适用
add_ndr -name 2W2S_CTS -width_multiplier {M2:M6 2} -spacing_multiplier {M2:M6 2} ;# M2 到 M6 含两端，宽度和间距分别取两倍
dbGet head.rules.name ;# 应能找到 2W2S_CTS，这一步只确认名字存在
```

`M2:M6` 说的是覆盖范围，后面的 2 才是倍率。如果本机帮助要求另配过孔，按项目许可的 Via Rule 处理，不要随意生成或复用过孔。先在规则定义里抽查 M2、M6，再查范围外的 M7。若工程已有同名规则，先核实逐层数值及过孔方案，不能凭名字判断。

**换你做。** 仍用这五层，改成 3W3S。M5 的 W 和 S 各是多少？M7 会跟着变吗？

```tcl
# add_ndr -name 3W3S_CTS -width_multiplier {M2:M6 3} -spacing_multiplier {M2:M6 3} ;# 独立练习，在副本中取消行首注释再试
# dbGet head.rules.name ;# 查找新名字，先不改变树段绑定
```

按练习表，M5 的 W、S 都是 0.15 µm，两线一缝共 0.45 µm。M7 不受这条规则影响。若仍然引用 2W2S_CTS，新增的 3W3S_CTS 就只存在于规则列表中。

### 四、把同一条 NDR 分给主干和叶段

#### 第四步　创建两种走法

```tcl
# 定义两种 route type：主干用高层 M5~M6，末端用低层 M2~M4
create_route_type -name trunk_net -non_default_rule 2W2S_CTS -bottom_preferred_layer M5 -top_preferred_layer M6 ;# 主干优先用 M5 到 M6
create_route_type -name leaf_net -non_default_rule 2W2S_CTS -bottom_preferred_layer M2 -top_preferred_layer M4 ;# 末端优先用 M2 到 M4
```

两条命令的 NDR 相同，差别是优选层。`trunk_net` 和 `leaf_net` 是你起的配置名。即使名字里带 trunk，工具也不会据此决定给谁用。本例用明确的层名，其他环境用数字层号前先核实映射。若已有同名 Route Type，回到干净的练习副本再试。

#### 第五步　指定使用者并读回

```tcl
# 把 route type 绑到主干和叶段，再回读确认
set_ccopt_property route_type -net_type trunk trunk_net ;# 主干使用刚才定义的 trunk_net
set_ccopt_property route_type -net_type leaf leaf_net ;# 叶段使用刚才定义的 leaf_net
get_ccopt_property route_type -net_type trunk ;# 期望读回 trunk_net
get_ccopt_property route_type -net_type leaf ;# 期望读回 leaf_net
ccopt_design -check_prerequisites ;# 重新预检，对比当前轮次的布线配置与警告
```

#### 第六步　拿什么证明已经生效？

| 检查时机 | 看哪一项 | 不符合预期时怎么查 |
|---|---|---|
| 建规则后 | 规则名、覆盖层和倍率 | 找到名字但宽度不对，检查同名旧规则和真实层名 |
| 绑定后 | 读回 Trunk、Leaf，核对本轮 Routing info | 两段读回相同名字时，查复制错的参数、后加载脚本及更具体的覆盖设置 |
| 实际布线后 | 各挑一根线，查网络类型、实际层、线宽和与邻线的间距 | 遇到局部换层先看引脚接入、过孔、障碍和层偏好，再查 DRC、拥塞与时序 |

在日志里从本次 `Validating CTS configuration` 开始找 Top、Trunk、Leaf 的 Routing 信息。字段因版本而异，日志未展开的部分回看属性和规则定义。预检通过只说明可以继续检查和建树。实线要等实际布线后再量，量间距时还要看邻线类型和当地适用的工艺规则。

[接着看第 22 课的预检日志](/lesson/03-51-innovus-lesson20/#topic-5) · [查阅 Innovus 19.11 时钟布线章节](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=489)

### 五、Preferred Routing Layer：为什么 Clock 要选择中高层？

:::fig stage3-l19-3.png | 图 3：金属层、优选布线范围和水平 / 垂直方向示意图；不代表任何特定 40nm 工艺栈。
:::

主干和叶段的第一版选层见上面的树段对照图。下面是另一套已有 CTS_2W2S 的选层实验，独立运行。

#### 5.1 Preferred Routing Layer Effort

```tcl
# 示例：让 Router 更严格地遵守 Route Type 的层偏好
# 先核对本机 man create_route_type
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　给主命令传入 -preferred_routing_layer_effort 这一配置项。
create_route_type -name demo_effort_rt \
    -non_default_rule CTS_2W2S \
    -bottom_preferred_layer M5 \
    -top_preferred_layer M7 \
    -preferred_routing_layer_effort medium
```

根据 Innovus 19.10 Text Command Reference：low 更灵活；medium / high 会更严格遵守 Preferred Layer 范围。越严格不代表结果一定越好，若 PG Stripe 或局部通道阻挡了目标层，可能增加绕线和拥塞。

### 六、Clock Net Shielding：时钟屏蔽

:::fig stage3-l19-4.png | 图 4：Clock Trunk 两侧使用 VSS Shield 的俯视概念图；不是实际芯片布线结果。
:::

Shielding 是在敏感时钟网络附近布置电源 / 地线，降低相邻 aggressor 信号对时钟网络的耦合影响。

#### 6.1 为什么 Trunk 特别需要 Shielding？

- Trunk 通常承载大量 Sink 的上游时钟分配。
- 主干延迟变化可能同时影响大量寄存器路径。
- 相邻网络切换会通过耦合电容影响 Clock Transition 和 Arrival Time。
- 屏蔽可以改善抗串扰能力，但需要额外金属轨道和 Via 资源。

#### 6.2 在 Route Type 中配置 Shield Net

```tcl
# VSS 必须是当前设计中真实存在且已连接的 Special PG Net
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　指定屏蔽线接入的网络。
# 第 6 行　指定在目标线上采用哪一侧屏蔽。
create_route_type -name demo_shield_rt \
    -non_default_rule CTS_2W2S \
    -bottom_preferred_layer M5 \
    -top_preferred_layer M7 \
    -shield_net VSS \
    -shield_side both_side
```

Innovus 19.10 的 create_route_type 命令参考包含 -shield_side {one_side | both_side}。如果你的 Innovus 20.10 补丁版本不支持该选项，以本机 man create_route_type 为准。

#### 6.3 Shielding 的代价

| 收益 | 代价 / 风险 |
|---|---|
| 降低耦合干扰 | 占用额外 Routing Track |
| 改善 Clock Trunk 的 SI 稳定性 | 可能增加局部拥塞 |
| 保护关键时钟网络 | 需要 VSS / VDD Shield 具有良好连接 |
| 降低部分时序波动 | Shield Via / Tap 不足可能导致屏蔽不完整 |

**特别提醒** 不要把普通信号网名误当作 Shield Net。-shield_net 应使用项目真实可用的 Special Power / Ground Net，并确认电源网格、Via 和 tapping 条件。

#### 门控与特殊引脚怎样影响布线？

一个 ICG 原来带两个相距很远的寄存器簇。若项目允许克隆，复制门控后能把两簇分别就近驱动，但 EN 和测试控制信号也要多带一份负载。对照克隆前后的时钟线长、门控检查、面积、功耗和测试连通性。具体波形见[第 20 课的四类单元](/lesson/03-49-innovus-lesson18/#concept)。

:::fig proj-image38.png | 特殊引脚界面示例。先认清停止、忽略与继续传递的意图。不同工具的名称和作用范围要分别核对。
:::

看到 Ignore，仍要检查到该点的电气质量。看到 Stop，要确认边界之后的树由谁负责。两种设置都不能单独证明下游断线。完整分类与试验步骤见[第 27 课](/lesson/03-56-innovus-lesson25/#practice)。

:::term target_skew | 时序偏斜目标
CTS 的目标 skew 值。设小会逼工具做更多平衡工作（插更多 buffer、绕更长线），设太大会导致时序难以收敛。工程上是「按项目规范达标」，不是越小越好。
:::

:::term target_max_trans | 最大转换时间目标
时钟信号的边沿爬升/下降时间上限。太严会逼工具插大量 buffer 导致树变长；太松则信号边沿缓，触发器采样可能出错。通常时钟路径要求比数据路径更严。
:::

### 七、看时钟线接到谁，再决定走哪几层

:::term Leaf Net | 末端时钟网络
从寄存器 CK 往回找，直接连到接收点的最后一段时钟网络叫 Leaf。CK 是接收引脚，Leaf 是接到它的线。
:::

:::term Trunk Net | 主干时钟网络
从末端驱动器再往上看，给下一级时钟驱动器送信号的主干通常归为 Trunk。
:::

:::term Top Net | 顶层时钟网络
配置 routing_top_min_fanout 后，下游累计接收点数超过阈值的主干可归为 Top。不能按离时钟源的远近直接判断。
:::

:::fig cts-ndr-tree.svg | 图 5　沿蓝色主干走到两个末级驱动器，绿色叶段分别接到四个 CK 引脚。图中每个三角形都是一个驱动器。教学示意。
:::

**数一次就懂。** 中间蓝线直接带两个驱动器输入，沿分支追到底一共覆盖四个 Sink。CCOpt 的 `routing_top_min_fanout` 看下游累计 Sink。仅凭直接负载为 2，或它恰好在最前面，都不能判成 Top。这个练习不单独指定 Top。

| 树段 | 这次怎么走 | 你要防什么 |
|---|---|---|
| Trunk 主干 | 优先 M5～M6，试用加宽加距 | 长距离传输要看 RC、耦合和绕行。高层还要与电源网协调 |
| Leaf 末端 | 优先 M2～M4，先沿用同一条 NDR | 引脚多、间隙小，留意过孔、引脚接入和局部拥塞 |
| Top 上层主干 | 保留项目设置，检查是否存在这类线 | 配置一个名字不会自动让树出现 Top 网络 |

有的叶段带 24 或 36 个接收点，这只是负载例子。长主干即使直接扇出很小，也可能因为线长而有很大的电容。

**试着判断。** 叶段塞不进寄存器之间，主干时序又很好。下一轮先保持主干不变，只把叶段改成项目允许的较窄规则或默认规则，比较同一片区域的接入违例、转换时间和最差时序余量。

### 八、target_max_trans：时钟最大转换时间目标

:::fig stage3-l19-6.png | 图 6：target_max_trans 与 target_skew 的作用区别。
:::

target_max_trans 是 CCOpt CTS 用于约束时钟网络最大 Slew / Transition 的目标。它与时钟网络的驱动能力、Buffer 选择、线长和负载有关。

#### 默认值从哪里来？

没有手填全部物理目标，工具仍可能开始工作，前提是网表、时钟约束、库、物理数据和分析视图可用。以 Innovus 19.11 的 Slew 目标为例，先核对当前范围的 `target_max_trans`。若为 `auto`，再看由 SDC 提取的 `target_max_trans_sdc`。两者都没有提供具体值时，CCOpt 才会计算默认目标。逐脚或分网络类型的配置也可能改变最终取值。[建树目标提取说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=501)

**试一轮 80 ps 有什么意义？** 用笔记的 16 nm、1 GHz 举例，周期 1000 ps，80 ps 占 8%。这个比值只便于理解数量级，不能拿它反推其他工艺，更不能直接套到本课程 40 nm 工程。先读库上限和 SDC 要求，比较两轮的实际 Slew、级数、线长、插入延迟与功耗。

```tcl
get_ccopt_property max_fanout ;# 先回读本轮时钟树的扇出设置，和预检基线一起保存。
# set_ccopt_property max_fanout 16 ;# 独立试验示例，限制时钟树分支的扇出，16 取自 leon 示例。
# set_ccopt_property -net_type leaf target_max_trans 80ps ;# 另一轮只改末级目标，避免同时改变扇出而无法归因。
```

限制扇出常有助于拆分负载，却无法约束每一段线长。电容合规也不保证边沿合规。[第 22 课预检](/lesson/03-51-innovus-lesson20/#practice)记录工具打算怎么做，[第 24 课](/lesson/03-53-innovus-lesson22/#concept)核对它最终做到了什么。

#### 8.1 先选试验范围，再回读

下列前两种配置是不同的练习方案。用同一检查点复现第 22 课的 A、B 两轮时，选分段方案，保持 Trunk 为 120 ps，只改 Leaf。

```tcl
# set_ccopt_property target_max_trans 100ps ;# 方案一，设置全局参考，另查是否已有更具体的覆盖。
# set_ccopt_property -net_type leaf target_max_trans 100ps ;# 方案二，A 轮末级为 100 ps，B 轮把此处改成 80 ps。
# set_ccopt_property -net_type trunk target_max_trans 120ps ;# 方案二，两轮都保留同一个主干目标。
get_ccopt_property target_max_trans ;# 查全局取值，若为 auto，继续查实际提取和日志。
get_ccopt_property -net_type leaf target_max_trans ;# 单独核对 Leaf，和 A、B 日志记录的单位一起比较。
get_ccopt_property -net_type trunk target_max_trans ;# 确认主干目标没有随末级一起变化。
```

**别把它当成最终 DRV 报告** target_max_trans 是 CTS 算法目标，不等于 CTS 之后所有 Clock Net 已经通过 Max Transition Signoff。真正结果仍需在 CTS 完成后查看 Clock Tree 报告和时序 / DRV 检查。

### 九、target_skew：必须区分 CCOpt 与 CCOpt-CTS

这是本课非常重要的版本 / 模式知识点。

| 执行模式 | target_skew 的作用 |
|---|---|
| ccopt_design -cts | 执行 CTS / Global Skew Balancing 时使用 target_skew 目标 |
| ccopt_design | 执行完整 Clock Concurrent Optimization；Innovus 19.10 / 19.11 指南说明该模式会忽略 target_skew 属性 |

#### 9.1 仅在 CCOpt-CTS 模式设置 Skew Target

```tcl
# 示例：仅用于 ccopt_design -cts 模式
# 50ps 不是项目默认目标
# 设置当前范围的目标时钟偏斜，数值按项目时间单位解释。
set_ccopt_property target_skew 50ps
# 后续执行独立 CTS 时才使用该目标
# ccopt_design -cts
```

#### 9.2 对指定 Skew Group 设置

```tcl
# 教学示例：Skew Group 名称必须来自实际 Spec
# 第 1 行　设置当前范围的目标时钟偏斜，数值按项目时间单位解释。
# 第 2 行　限定到指定的时钟平衡组。
set_ccopt_property target_skew 50ps \
    -skew_group <SKEW_GROUP_NAME>
```

在完整 CCOpt 模式下，时序优化还会结合数据路径和 Useful Skew 调度；不能简单认为设置 target_skew 就能把所有 Sink 强制平衡到该值。

**核心结论** target_max_trans 和 target_skew 不是同一种指标：前者约束单个时钟网络的最大边沿转换时间；后者约束不同 Sink 之间的时钟到达差异，并且在 ccopt_design 与 ccopt_design -cts 两种模式中的行为不同。

### 十、生成并读取 Spec，查询 Sink 并给实例染色

:::fig stage3-l19-7.png | 图 7：CCOpt Spec 文件片段示意图；不是 Innovus 实际运行生成的文件。
:::

#### 哪些设置要提前到 Place 之前？

用[第 15 课的 ECF 分支](/lesson/03-44-innovus-lesson13/#practice)时，要把这一节的准备工作提前。**必须先准备好 CTS 配置**，至于是否需要手工导出一份 Spec 文件，要看工程如何管理内存中的时钟树规范。

| 在工程里核对 | 漏掉后可能看到什么 |
|---|---|
| MMMC 模式、主时钟、生成时钟、门控和例外 | 一个门控组没有被追到，或者出现错误的跨时钟检查 |
| 允许的 Buffer、Inverter、ICG 与禁止使用清单 | 工具可选的驱动不足，或者早期树和正式树用了不同的库单元 |
| 时钟可用层、项目 NDR 与 Top、Trunk、Leaf 的 Route Type | 早期估算按普通线宽，正式树却需要更宽的通道 |
| Skew Group、特殊接收脚、转换时间和偏斜要求 | 错误的接收端参与平衡，估出的延迟不具可比性 |

**读懂两套脚本。** 以下沿用 leon 练习里的时钟缓冲器名，只展示配置位置。先用本机库和已审批清单替换。假设时钟和分析视图已加载，尚未创建 Spec。已由主流程管理这些属性时，直接审阅原脚本。下面两段只选其一，在布局优化之前执行。

```tcl
# Legacy 写法：指定时钟缓冲器清单并生成 Clock Tree Spec
set clk_bufs {CLKBUFX6 CLKBUFX8 CLKBUFX12 CLKBUFX16} ;# Legacy 例子，只列示项目允许用于时钟的缓冲器。
set_ccopt_property buffer_cells $clk_bufs ;# 交给 CCOpt，其他时钟单元和路线设置按项目加载。
create_ccopt_clock_tree_spec ;# 直接在当前会话创建规范，已加载时跳过本行。
```

```tcl
# Stylus Common UI 写法：同样的缓冲器清单，命令换成 set_db
set clk_bufs {CLKBUFX6 CLKBUFX8 CLKBUFX12 CLKBUFX16} ;# Stylus 例子，先检查真实库中是否有这些单元。
set_db cts_buffer_cells $clk_bufs ;# 这里使用 Common UI 的时钟缓冲器属性。
create_clock_tree_spec ;# 在这一套界面中建立规范，不再执行上一段 Legacy 命令。
```

笔记里的 `cts_buffer_list`、`cts_inverter_list` 要核对本机属性。上述 Common UI 示例采用 `cts_buffer_cells`，反相器清单对应 `cts_inverter_cells`。是否允许反相器由时钟策略决定。不要套用未核对单位的 0.1、0.3 或任意金属宽度，也不要假设每条时钟线都要用同一个 NDR。

**临时 Spec 和工程 Spec 怎么分？** 早期 [Cadence ECF 应用说明](https://studylib.net/doc/27484466/ecf) 描述过没有预存规范时，工具临时生成并在布局结束时清理规范的情况。日志里工具清理临时对象，和工程师中途手动重置已承接优化结果的配置，是两件不同的事。后者可能使引脚平衡信息丢失。使用导出文件的工程，下面演示另一种方式，不能接着上面重复创建。

#### 先把 SDC 里的时钟变成 CCOpt 能追踪的树

**先想一个问题。** SDC 里写了 HCLK，能说明所有预期寄存器都在这棵树上吗？时钟名只告诉你从哪里开始查。还要看当前模式下时钟能沿哪些门控、选择器和分支走到哪些 CK 脚。

**第一步，区分写文件和加载。** 先在练习副本查询现有树。已有项目 Spec 或承接 ECF 的数据库先沿用现状，直接做第二步。以下采用传统 Innovus 命令，文件由当前时序约束、设计连接和 CCOpt 设置共同决定。

```tcl
# 先看当前会话里有没有已经定义好的时钟树
puts [get_ccopt_clock_trees *] ;# 先查当前会话是否已有时钟树定义
```

仅在尚未定义树、项目要求导出脚本时使用下面两段。选择未占用的输出路径，避免覆盖已审阅的版本。

```tcl
# 生成 Spec 文件但不执行，先人工检查内容
file mkdir reports ;# 确保目标目录存在
create_ccopt_clock_tree_spec -file reports/ccopt.spec ;# 生成供检查的 Tcl 文件，此时还没有执行文件
```

打开文件核实源点、派生时钟、Skew Group 和例外。确认是本轮生成且可信的文件后，只加载一次。

```tcl
# 检查无误后再 source 执行；已有树时不要重复执行
source reports/ccopt.spec ;# 执行已检查的定义，当前会话已有树时不要重复执行
```

**第二步，先查树名，再数接收脚。** 以下几段在同一会话依次执行。树名按实际输出替换，不要假设每个工程都有 HCLK 或 FCLK。

```tcl
# 打印树名清单，再统计这棵树一共有多少 Sink
set trees [get_ccopt_clock_trees *] ;# 取当前已定义的树名列表
puts "Trees ([llength $trees]): $trees" ;# 同时打印数量和名字，Tcl 的 puts 必须小写
set allSinks [get_ccopt_clock_tree_sinks *] ;# 不限制树名，取当前范围的接收脚
puts "All sinks: [llength $allSinks]" ;# 先看数量，避免刷屏
```

```tcl
set tree HCLK ;# 换成上一段打印出的真实树名
if {[lsearch -exact $trees $tree] < 0} {error "Unknown tree: $tree"} ;# 树名不匹配时停下检查
set sinks [get_ccopt_clock_tree_sinks * -in_clock_trees [list $tree]] ;# 只查选中树的接收脚
puts "$tree sinks: [llength $sinks]" ;# 打印这棵树的接收脚数量
foreach s [lrange $sinks 0 9] {puts $s} ;# 先逐行看前十个，少于十个就全部显示
# foreach s $sinks {puts $s} ;# 需要完整清单时再取消行首注释
```

**读结果。** 看到 `u_cpu/r17/CK`，最后的 CK 是引脚，前面的 `u_cpu/r17` 是实例。两只时钟脚可能属于同一个宏。一棵树的接收脚数、着色后的实例数、实际参与平衡的脚数，要分开核对。若结果为空，先查 Spec 是否加载、树名、当前模式和门控条件。

#### 第三步　按树给实例染色

:::fig cts-sink-map.svg | 从接收脚找到实例。左侧有三个脚，右侧只有两个实例。下方的分布图用形状和颜色区分两棵树，数据为教学示例。
:::

在 GUI 中把普通 Net 的显示暂时关掉，保留标准单元和宏。下面的小工具只改变当前选择与显示。它跳过并记录无法映射的对象，先去重再一次性高亮。执行前保存需要保留的选择。

```tcl
# 定义一个小过程：把某棵树的 Sink 染成指定颜色，方便在版图上找
proc paintClockSinks {tree color} { ;# 输入真实树名和当前调色板的颜色编号
    set trees [get_ccopt_clock_trees *] ;# 获取当前已定义树名
    if {[lsearch -exact $trees $tree] < 0} {error "Unknown tree: $tree"} ;# 避免误用示例名
    set pins [get_ccopt_clock_tree_sinks * -in_clock_trees [list $tree]] ;# 获取这棵树的接收脚
    set insts {} ;# 收集实例名
    set skipped {} ;# 记录端口、非实例脚或查询失败项
    foreach pin $pins { ;# 逐一检查接收脚
        if {[catch {dbGetTermByInstTermName $pin} term] || $term in {{} 0x0}} { ;# 先确认能找到实例引脚对象
            lappend skipped $pin ;# 保留原名以便检查
            continue ;# 不把无效对象传给 dbGet
        } ;# 完成对象检查
        set name [dbGet $term.inst.name] ;# 从引脚回到所属实例
        if {$name in {{} 0x0}} {lappend skipped $pin; continue} ;# 无所属实例时单独记录
        lappend insts $name ;# 收集有效实例
    } ;# 完成引脚映射
    set insts [lsort -unique $insts] ;# 同一实例多个脚只着色一次
    puts "$tree pins=[llength $pins] insts=[llength $insts] skipped=[llength $skipped]" ;# 比较三个计数
    if {[llength $skipped]} {puts [lrange $skipped 0 9]} ;# 显示前十个未映射项
    if {![llength $insts]} {return} ;# 空结果时不改变原选择
    deselectAll ;# 清掉先前选择，避免把上一棵树一起染色
    foreach inst $insts {selectInst $inst} ;# 累加选择这些实例
    highlight -index $color ;# 用指定编号给当前选择着色
} ;# 定义结束
```

```tcl
paintClockSinks HCLK 1 ;# 先看第一棵树，核实调色板和选中数量
# paintClockSinks FCLK 2 ;# 核实 FCLK 存在且编号对应所需颜色后，再单独执行
```

:::figset 展开课堂原图 · 从一棵树到四棵树
cts-lab-hclk.png | ① 先看左上红色实例簇，再看中部与右侧零散点。|22,14 75,60
cts-lab-fclk.png | ② 叠加蓝色后，观察底部和右侧分布。|35,86 79,48
cts-lab-four.png | ③ 加入另外两组，留意左下绿色与右侧黄色。|11,88 93,78
:::

**独立练习。** 再选两个真实树名，用两个未占用的颜色编号重复。颜色以本机调色板为准。共享实例可能被后一次着色覆盖，发现数量对不上时，先核对未映射项和重复实例，再按名字做差集。图上的红色在这里表示选中分组，不能当成时序违例。

[下一步在 CTD 里找同一只 CK](/lesson/03-51-innovus-lesson20/#topic-10) · [传统命令参考 19.10](https://studylib.net/doc/26271566/innovustcr)

#### 10.1 读完 Spec，还要核对哪些生效配置？

| 内容 | 检查重点 |
|---|---|
| Clock Tree | 每个主时钟 / Generated Clock 的树定义是否正确 |
| Skew Group | 每个活动模式中的平衡组是否符合 Clock Plan |
| Source / Sink | 时钟源、Sink 和特殊 Pin 是否正确 |
| Route Type | Leaf / Trunk / Top 是否绑定了预期 Route Type |
| Cell Properties | Buffer / Inverter / Clock Gate 列表是否符合项目要求 |
| Timing Targets | Transition / Skew 等目标是否与执行模式一致 |

#### 10.2 SRAM 时钟想早到，究竟填正还是负？

**先把目标说成一句话。** “在其他寄存器时钟基本不动的条件下，希望 SRAM 的 CK 脚比原来早到 45 ps。” 这是到达时间的变化量。把它写成哪种设置，取决于你在改哪个对象、按什么基准计时。

| 你看到的设置 | 表达的量 | 先确认什么 |
|---|---|---|
| `set_clock_latency -source` | 时钟到达设计时钟源之前的延迟假设 | 共享同一源的两端可能一起移动，不能据此认定只调整了 SRAM |
| `set_clock_latency` 不带 `-source`，指定宏 CK 脚 | 理想时钟网络下这个引脚的延迟值 | 核对同一时钟、相同边沿与角的基准值。这里填的是设定值，不是自动在原值上加减 |
| CCOpt 的 `insertion_delay`，指定某个 Pin | 平衡时认为时钟到该脚之后还需经历的延迟 | 按本课使用的 Innovus 19.11 语义，正值促使脚上时钟早到，负值促使晚到 |
| CCOpt 的 `target_insertion_delay`，指定 Skew Group | 整个平衡组的目标 | 改这一项可能影响一组接收点，范围不同 |

:::querylab pinoffset
假设组参考固定 300 ps。脚属性为正 45 ps，外部 CK 争取在 255 ps 到达。脚属性为负 45 ps，则争取在 345 ps 到达。
:::

**把整组目标和单脚偏移分开。** 假设平衡组目标为 1 ns，脚后模型为 ＋0.10 ns，则外部 CK 目标约为 0.90 ns。若为 −0.10 ns，约为 1.10 ns。简化关系是“脚上到达 ＋ 脚后模型 ≈ 组参考”。组目标是优化意图，最终是否做到还受路径拓扑、约束和可用驱动影响。[Pin Insertion Delay 正负号与报告](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=517)

```tcl
# set_ccopt_property -skew_group clk_core/func target_insertion_delay 1.0ns ;# 对已存在的目标组设定 1 ns 的平衡目标，先替换为实际组名。
# get_ccopt_property -skew_group clk_core/func target_insertion_delay ;# 查同一组的配置目标，实际达到多少再看建树后的报告。
```

**为什么两个正数也能得到提前？** 假设当前网络参考目标为 300 ps，原先宏脚跟随 300 ps。希望它变成 255 ps，提前 45 ps。按 19.11 指南中的单时钟、同一分析条件下的转换示例，生成 Spec 时，引脚属性按参考网络延迟减去该引脚的网络延迟计算。于是 300 − 255 = **+45 ps**。在这个例子里，SDC 的引脚值是 **+255 ps**，CCOpt 的脚属性是 **+45 ps**。

如果原工程以 0 为同一参考，并允许用负引脚网络延迟表达提前，才可能看到 −45 ps。原基准为 300 ps 时，直接改为 −45 ps 就不是提前 45 ps 了。已有的宏模型、层次抽象和项目生成脚本也可能提供偏移，先查生成结果。**800 ps 的 CK→Q 是读出弧，不能直接填成宏的内部时钟延迟。**

**读脚本 · 两条途径择一。** 数值只对应刚才的模型，假设 SDC 时间单位为 ns，目标为单时钟 SRAM，且没有其他引脚例外。改变约束前先备份并核实当前模式。下列会改变设计或约束的语句默认注释，不能把两套设置同时套到一个脚上。

```tcl
set mem_pin [get_pins {u_sram/CK}] ;# 先确认本例使用的宏时钟脚。
if {[sizeof_collection $mem_pin] != 1} {error "请核对 SRAM 时钟脚"} ;# 不允许误选多个 Bank。
puts [get_object_name $mem_pin] ;# 将完整实例路径和引脚名与网表核对。
# set_clock_latency 0.255 $mem_pin ;# 途径 A，已有 0.300 ns 参考时，在目标约束模式中设该脚的网络延迟。
# create_ccopt_clock_tree_spec -file reports/mem_trial.spec ;# A，重新生成候选 Spec，先查该脚与其时钟组的配置。
# set_ccopt_property -pin u_sram/CK insertion_delay 0.045ns ;# 途径 B，若采用直接脚属性且未由 A 配置，示意正 45 ps。
# get_ccopt_property -pin u_sram/CK insertion_delay ;# 按本机版本回读生效值，并检查是否有角或边沿专属设置。
```

在原有 CCOpt 脚本里找到生成、加载 Spec 以及后续覆盖设置的位置。先读日志，再决定改哪一处。建树后切换到传播时钟，按[第 28 课](/lesson/03-57-innovus-lesson26/#practice)核对实际到达差，不把理想网络延迟再叠加一遍。参考 [Innovus 19.11 引脚插入延迟的正负号](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=494) 和 [SDC 到 CCOpt Spec 的转换](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=502)。

#### 10.3 查询加载后的配置

```tcl
# 查询当前 Route Type 绑定
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property route_type -net_type leaf
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property route_type -net_type trunk
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property route_type -net_type top
# 查询当前 Transition Target
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property target_max_trans
# 查看 Clock Trees / Skew Groups
# 查询已存在的 CCOpt 时钟树。
get_ccopt_clock_trees *
# 查询当前设计的 Skew Group 对象。
get_ccopt_skew_groups *
```

**不要手工乱改生成文件** 优先通过 set_ccopt_property、create_route_type、sink_type 等命令调整配置，再重新生成 Spec。不要为了让文件看起来整齐而直接删除自动生成的 Clock Tree / Skew Group 行。

### 十一、进阶对照，主干加屏蔽、末端改用 2W1S

这是一套独立的备选方案，使用 CTS_2W1S、CTS_2W2S 和另一组优选层。请从原始 Placement 副本开始，先核对本机命令、工艺和 VSS，避免覆盖前面做好的两条绑定。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - CTS Route / CCOpt Config
# 教学模板：请替换所有占位符和 PDK 专用参数
# =========================================================
# 0. Check existing NDRs / tech layer names
# 读取 Innovus Legacy 数据库中的指定对象或属性。
dbGet head.rules.name
# 1. Create NDRs only if they do not already exist
# M4:M5 / M5:M7 are examples only
# 第 1 行　定义用于时钟或特定网络的非默认线宽与间距。
# 第 2 行　为相关层指定线宽放大系数。
# 第 3 行　给主命令传入 -generate_via 这一配置项。
add_ndr -name CTS_2W1S \
    -width_multiplier {M4:M5 2} \
    -generate_via
# 第 1 行　定义用于时钟或特定网络的非默认线宽与间距。
# 第 2 行　为相关层指定线宽放大系数。
# 第 3 行　为相关层指定间距放大系数。
# 第 4 行　给主命令传入 -generate_via 这一配置项。
add_ndr -name CTS_2W2S \
    -width_multiplier {M5:M7 2} \
    -spacing_multiplier {M5:M7 2} \
    -generate_via
# 2. Create route types
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
create_route_type -name cts_leaf_rt \
    -non_default_rule CTS_2W1S \
    -bottom_preferred_layer M4 \
    -top_preferred_layer M5
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　指定屏蔽线接入的网络。
create_route_type -name cts_trunk_rt \
    -non_default_rule CTS_2W2S \
    -bottom_preferred_layer M5 \
    -top_preferred_layer M7 \
    -shield_net VSS
# Optional top route type: use only if project needs it
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　指定屏蔽线接入的网络。
create_route_type -name cts_top_rt \
    -non_default_rule CTS_2W2S \
    -bottom_preferred_layer M6 \
    -top_preferred_layer M8 \
    -shield_net VSS
# 3. Bind route types
# 按对应树级绑定时钟路由类型。
set_ccopt_property route_type -net_type leaf cts_leaf_rt
# 按对应树级绑定时钟路由类型。
set_ccopt_property route_type -net_type trunk cts_trunk_rt
# Top is active only when a threshold is set
# set_ccopt_property routing_top_min_fanout <TOP_FANOUT_THRESHOLD>
# set_ccopt_property route_type -net_type top cts_top_rt
# 4. Set CTS cell lists (replace with real library cells)
# 给 CCOpt 配置允许使用的时钟 Buffer 清单。
set_ccopt_property buffer_cells {<CLKBUF_LIST>}
# 给 CCOpt 配置允许使用的时钟反相器清单。
set_ccopt_property inverter_cells {<CLKINV_LIST>}
# 给 CCOpt 配置时钟门控单元候选。
set_ccopt_property clock_gating_cells {<ICG_LIST>}
# 5. Set target max transition (example only)
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans <TARGET_MAX_TRANS>
# target_skew is for ccopt_design -cts mode.
# Do not assume it controls full ccopt_design.
# set_ccopt_property target_skew <TARGET_SKEW>
# 6. Create and load the clock tree specification
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec -file reports/ccopt.spec
# 在当前 Tcl 会话加载并执行指定脚本。
source reports/ccopt.spec
# 7. Query the loaded route type and clock tree configuration
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property route_type -net_type leaf
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property route_type -net_type trunk
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property target_max_trans
# 查询已存在的 CCOpt 时钟树。
get_ccopt_clock_trees *
# 查询当前设计的 Skew Group 对象。
get_ccopt_skew_groups *
# 8. Run prerequisite check only - DOES NOT RUN CTS
# 只执行配置、库与设计预检，不建树。
ccopt_design -check_prerequisites
```

**模板执行注意** 如果 NDR 已在 LEF 中定义，不要重复 add_ndr。VSS、M4/M5/M7/M8、Buffer 名称和目标值都必须替换成真实项目值。Top Route Type 不需要时，整段保持注释。

### 十二、配置后常见错误与排查

| 错误现象 | 常见原因 | 排查方法 |
|---|---|---|
| NDR 名称不存在 | LEF 未定义，或 add_ndr 没有成功 | dbGet head.rules.name / 检查 add_ndr 日志 |
| Route Type 创建失败 | NDR、Layer 名称或参数不合法 | man create_route_type，核对 Technology LEF |
| Route Type 没有生效 | 只创建对象，没有绑定 net_type | 查询 get_ccopt_property route_type -net_type leaf/trunk |
| Top Route Type 未被使用 | 没有设置 routing_top_min_fanout | 确认是否真的需要 Top，再设置阈值 |
| VSS Shield 无法使用 | VSS 不存在、不是有效 Special Net 或资源不足 | 检查 PG 网络连接、Power Grid 和 Shield 规则 |
| Preferred Layer 仍有越界 | Preferred Layer 是 Soft Limit，或 effort 较低 | 核对 route type 和 preferred routing layer effort |
| NDR 后拥塞增加 | 线宽 / 间距消耗更多轨道 | 检查局部 Congestion，减少不必要的 2W2S 范围 |
| target_skew 设置后无变化 | 执行的是完整 ccopt_design 模式 | 确认是 ccopt_design -cts 还是完整 CCOpt |
| Transition 仍然超限 | 目标过松、库约束更紧、负载或线长过大 | 查看 CTS Buffer、Slew、Cap 和实际 Post-CTS 报告 |
| Spec 重复加载报错 | 已存在 Clock Tree / Skew Group 定义 | 检查当前 Session，避免重复 source |

### 十三、GUI：Innovus 20.10 菜单定位与操作步骤

:::fig stage3-l19-8.png | 图 8：用户提供的真实 Innovus 20.10 主界面截图，标注 Clock / Route / Timing 菜单。原始会话显示 Not in Memory。
:::

#### 13.1 实际界面操作步骤

- 启动 Innovus 20.10。
- 恢复[第 18 课](/lesson/03-47-innovus-lesson16/#l18)验收通过的 Placement 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击顶部 Clock 菜单，查看 CCOpt / Clock Tree Debugger 相关入口。
- 点击顶部 Route 菜单，熟悉后续 Clock Routing / NanoRoute 入口。
- 点击 Timing 菜单，确认时序报告和 MMMC Browser 入口。
- 在当前课时不运行 ccopt_design；先通过 Tcl 完成 Route Type 和 Spec 配置。

这张空会话截图只用来找菜单入口。打开自己的 Route Type 设置，核对线宽规则和层范围，再查树配置是否引用它。

**实机对照 ·** 用已有时钟单元做回读演练。把实例名和库 Master 分开，核对允许清单中究竟应该填写哪一个。

:::fig stage3-project-clock-cell-properties.png | 《04 innovus项目》中的真实 Attribute Editor。①读 Name，定位该单元实例。②读 Cell Type，确认库 Master。③核对位置、方向与状态，结合 Clock Tree 报告判断它在哪条分支上。
63,23
63,35
64,58
:::

:::lab 上机练一遍
1. 在练习库中填好工艺表，圈出受规则影响的第一个和最后一个层名。
2. 保存预检基线，创建 2W2S_CTS，读回主干与叶段的两条绑定。保留配置脚本和新日志。
3. 预测把叶段改成 3W3S 后哪里最容易拥塞。正式布线后再对照原方案各抽查一根线。

交付一张对照表，列出树段、Route Type、NDR、优选层、实测层宽及异常原因。尚未布线的栏写“待测”。
:::

:::pitfall 能查到 2W2S_CTS，叶段就一定加宽了吗？
先找 Leaf 当前指向的 Route Type，再看那个配置引用的是哪条 NDR。若名字都对，继续核实实际网络分类与布线结果。
:::

:::pitfall 叶段短暂走到 M5，一定是设置错误吗？
优选层表达布线偏好。先定位越层位置，判断是否在绕障碍或接入引脚。大量偏离时再追查层映射、资源和项目的硬性限层。
:::

:::pitfall 主干加宽又加屏蔽，为什么时序反而差了？
检查相邻数据线的绕行和过孔，再比较时钟负载、转换时间和受影响路径。每轮只改一个条件，才能找出代价来自哪里。
:::

:::quiz
查到 120 个 Sink，版图只有 116 个着色实例，是漏了四个脚吗？|先看无法映射项，再查同一实例的多个时钟脚和重叠着色。应按完整引脚名查差集。
M6 和 M7 的默认线宽分别为 0.05 和 0.50 µm。M2～M6 应用 2W2S 后是多少？|M6 变成 0.10 µm，M7 仍是 0.50 µm。规则的覆盖范围到 M6 为止。
配置里有一条加宽规则，能证明每一条时钟线都更宽吗？|要看哪些树段引用了规则，再抽查布线结果。仅创建规则不能证明它已被使用。
组参考 300 ps，脚后模型为 −45 ps，期望外部 CK 什么时候到？|约 345 ps。345 加上负 45 才等于 300。改完要看真实到达时间。
ECF 必须先手工导出一份 Spec 文件吗？|要先把 CTS 配置准备好。规范可以由工程在内存建立或经核实后加载，不一定要手工导出文件。
宏 CK 参考 300 ps，想提前 45 ps，引脚网络延迟一定要填负数吗？|本例目标为 255 ps，仍是正数。在指南所述转换条件下，对应引脚 insertion_delay 为 +45 ps。
:::

:::check
- 能说清 CCOpt Spec、Route Type、NDR 三者的层次关系
- 能读懂 2W1S / 2W2S / 3W3S 命名，并说出 W 和 S 各解决什么问题
- 能解释为什么同一条 NDR 可以配两种选层，并举例说明何时需要放宽叶段占用
- 知道 Preferred Routing Layer 是偏好不是硬限制，会事后核对
- 能说出 shielding 的资源代价，知道该加在哪一段
- 能区分 target_max_trans 与 target_skew 的作用，知道设太严的后果
- 能生成并加载一次 Spec，查树名、逐行打印接收脚并给实例着色
:::
