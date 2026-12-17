---
id: 03-50-innovus-lesson19
no: 53
stage: 3
title: 第 21 课时｜CCOpt Spec 与 CTS 参数配置
en: Lesson 19: CCOpt Spec and CTS Parameter Configuration
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 把 NDR 和 Route Type 配到不同树段，追查 Slew 目标来源。用 SRAM 对照图分清组目标、单脚偏移与实际到达时间。
---

## 第 21 课时｜CCOpt Spec 与 CTS 参数配置 {#l21}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：CCOpt Spec。
- 交付：已确认的 Buffer 列表、Route Type 与目标值。
- 跟做范围：高级 Shielding 选择单独对照。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 33–68 行**　对照 target_skew、target_max_trans、Spec 和 NDR。逐层比较 cts_2w2s 实际线宽与间距，读回 Top/Trunk/Leaf 的路由规则，不通过标签猜测倍率。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::goal 能解释 CCOpt Clock Tree Specification 和 Route Type 的关系；能说清 NDR 的双倍线宽、双倍间距和 Via 生成概念；配置 Leaf / Trunk / Top 三类 Clock Route Type；能解释 Preferred Routing Layer 是偏好范围而不是绝对硬限制；能解释 VSS Shielding 的作用、资源代价和检查方式；区分 target_max_trans 与 target_skew 的作用；生成、加载、检查 CCOpt Spec；完成一份可审阅的 CTS 配置 Tcl 模板。
:::
:::scene 上一课确认了前置条件都对，现在要告诉工具「怎么建这棵树」——用什么线宽、走哪几层、skew 目标多少、要不要加屏蔽。这些设置集合起来就是 CCOpt Spec。**这一课的价值在于：这些参数不是拍脑袋，每一个都对应一个物理后果**（线宽→电阻→延迟，间距→串扰，层→RC）。学完你能说出每个参数改大改小会怎样。
:::

### 一、CCOpt Clock Tree Specification 是什么？

上一课我们已经用 create_ccopt_clock_tree_spec 生成过 CCOpt Spec。本课进一步学习：Spec 中的时钟树要按照什么规则布线，以及 CTS 允许使用哪些 Routing Rule。

CCOpt 的配置主要由两部分组成：

| 配置部分 | 主要内容 | 作用 |
|---|---|---|
| Clock Tree Specification | Clock Tree、Generated Clock Tree、Skew Group、Source / Sink 关系 | 描述要构建哪些时钟树、平衡哪些 Sink |
| CCOpt Properties / Route Types | NDR、Preferred Layer、Shield Net、Buffer / Inverter、Transition / Skew 目标 | 定义时钟树如何构建和布线 |

一个 Route Type 将 NDR、Preferred Routing Layer 和 Shielding 等路由属性绑定在一起；再通过 set_ccopt_property route_type 把它分配给 Leaf、Trunk 或 Top 时钟网络。

:::fig stage3-l19-1.png | 图 1：NDR → Route Type → net_type 绑定 → CCOpt Spec → 前置检查。
:::

**核心概念** 定义 NDR 不等于它已经用于 Clock Net；创建 Route Type 不等于它已经分配给 Leaf / Trunk / Top。每一步都必须完成。

### 二、NDR：Non-Default Rule 非默认布线规则

默认 Routing Rule 使用工艺 LEF 中定义的默认线宽、线间距和 Via 规则。NDR 是针对特定网络设置不同于默认规则的布线约束。

#### 2.1 为什么 Clock Net 常使用 NDR？

- 增加线宽可降低单位长度电阻，有利于降低时钟主干的 RC 延迟。
- 增加线间距可降低相邻网络之间的耦合电容和串扰影响。
- 配合多切 Via / 更宽 Via 结构，可降低连接处电阻。
- 对时钟主干进行屏蔽，可减少邻近 aggressor 对时钟到达时间的扰动。

:::fig stage3-l19-2.png | 图 2：Default、2W1S、2W2S 的线宽和间距概念对比；非比例尺示意。
:::

| 规则名称示例 | Width | Spacing | 典型用途 |
|---|---|---|---|
| Default | 1× | 1× | 普通信号网络 |
| CTS_2W1S | 2× | 1× | Leaf Clock Net 的宽线示例 |
| CTS_2W2S | 2× | 2× | Trunk / Top Clock Net 的宽线宽间距示例 |

**重要提醒** 2W1S / 2W2S 只是规则命名示例，不是 Innovus 内置规则，也不是所有 40nm PDK 的固定推荐。实际线宽和间距必须依据工艺设计规则、金属层资源和项目布线预算。

#### 2.2 NDR 命名怎么读：2W2S 到底是什么意思

工程上给 NDR 起名有个通用惯例，学会读名字就不用每次都翻定义：

```text
2W2S  =  2 倍 Width  +  2 倍 Spacing
4W2S  =  4 倍 Width  +  2 倍 Spacing
2W1S  =  2 倍 Width  +  1 倍 Spacing
```

| 名字 | 线宽 | 间距 | 电阻 | 串扰 | 用在哪 |
|---|---|---|---|---|---|
| `1W1S`（默认） | 1× | 1× | 基准 | 基准 | 普通信号 |
| `2W1S` | 2× | 1× | 降一半 | 不变 | Leaf（末端）时钟 |
| `2W2S` | 2× | 2× | 降一半 | **明显改善** | Trunk（主干）时钟 |
| `4W2S` | 4× | 2× | 降四分之三 | 明显改善 | Top（顶层）+ 特别关键 |

**W 和 S 各解决什么问题**

| 加什么 | 解决 | 不解决 |
|---|---|---|
| 加 W（线宽） | 电阻↓ → 延迟↓ → 也更抗 EM | 串扰 |
| 加 S（间距） | 耦合电容↓ → 串扰↓ | 电阻 |

**为什么主干用 2W2S、末端只要 2W1S**

```text
Top / Trunk（主干）：线最长、负载最多、最容易受串扰影响 → 2W2S 甚至 4W2S
Leaf（末端）：线很短，串扰影响有限 → 2W1S 就够
```

**别乱加大 W 和 S** 线宽了会占更多布线资源。如果全线都用 4W2S，会把轨道吃光，信号线绕不通。**这是「局部加严」而不是「全面加严」的事。**

#### 2.3 门控与特殊引脚怎样影响布线？

一个 ICG 原来带两个相距很远的寄存器簇。若项目允许克隆，复制门控后能把两簇分别就近驱动，但 EN 和测试控制信号也要多带一份负载。对照克隆前后的时钟线长、门控检查、面积、功耗和测试连通性。具体波形见[第 20 课的四类单元](/lesson/03-49-innovus-lesson18/#concept)。

:::fig proj-image38.png | 特殊引脚界面示例。先认清停止、忽略与继续传递的意图。不同工具的名称和作用范围要分别核对。
:::

看到 Ignore，仍要检查到该点的电气质量。看到 Stop，要确认边界之后的树由谁负责。两种设置都不能单独证明下游断线。完整分类与试验步骤见[第 27 课](/lesson/03-56-innovus-lesson25/#practice)。

:::term Leaf Net | 末端时钟网络
时钟树最靠近 sink 的那一段（从最后一级 buffer 到触发器的 CK 脚）。线短、负载集中，对 transition 敏感但对电阻不敏感，所以通常只需 2W1S。
:::

:::term Trunk Net | 主干时钟网络
时钟树中间的分支段，承载多个分支的负载。线较长，需要更好的电阻和串扰控制，常用 2W2S。
:::

:::term Top Net | 顶层时钟网络
从时钟源到第一个分支点的那一段，承载整棵树的总电流。最需要抗串扰和抗 EM，常用 2W2S 甚至 4W2S。
:::

### 三、在 Innovus 中创建 NDR

如果 PDK 的 Technology LEF 已经定义好 CTS NDR，可以直接使用现有规则；如果项目流程要求在 Innovus 中创建 NDR，可以使用 add_ndr。

#### 3.1 先检查是否已有 NDR

```tcl
# 查看数据库中的 NDR / Routing Rule 名称
# 读取 Innovus Legacy 数据库中的指定对象或属性。
dbGet head.rules.name
```

若已经存在合适的规则，不要重复创建同名 NDR。若数据库中没有所需规则，再按工艺层名创建。

#### 3.2 创建双倍线宽规则 CTS_2W1S

```tcl
# 教学示例：M4 到 M5 双倍线宽，默认间距
# M4:M5 必须替换为本项目真实 Routing Layer 名称
# 第 1 行　定义用于时钟或特定网络的非默认线宽与间距。
# 第 2 行　为相关层指定线宽放大系数。
# 第 3 行　给主命令传入 -generate_via 这一配置项。
add_ndr -name CTS_2W1S \
    -width_multiplier {M4:M5 2} \
    -generate_via
```

#### 3.3 创建双倍线宽、双倍间距规则 CTS_2W2S

```tcl
# 教学示例：M5 到 M7 双倍线宽 + 双倍间距
# 第 1 行　定义用于时钟或特定网络的非默认线宽与间距。
# 第 2 行　为相关层指定线宽放大系数。
# 第 3 行　为相关层指定间距放大系数。
# 第 4 行　给主命令传入 -generate_via 这一配置项。
add_ndr -name CTS_2W2S \
    -width_multiplier {M5:M7 2} \
    -spacing_multiplier {M5:M7 2} \
    -generate_via
```

| 参数 | 含义 |
|---|---|
| -name | NDR 名称 |
| -width_multiplier | 指定层范围内的线宽倍数 |
| -spacing_multiplier | 指定层范围内的线间距倍数 |
| -generate_via | 自动生成适配非默认线宽的 Via |

为什么要 -generate_via？ 线宽改变后，默认 Via 可能不再适合新的线宽。Innovus 19.10 Text Command Reference 建议宽线 NDR 使用自动 Via 生成，以获得更合适的连接结果。

#### 3.4 NDR 是 Soft 还是 Hard？

NanoRoute 默认把 NDR spacing 当作 Soft 约束：有布线资源时尽量遵守；如果局部过于拥塞，可能为了完成布线而不完全遵守 NDR。

可以用 setNanoRouteMode -routeStrictlyHonorNonDefaultRule true 强制严格遵守 NDR，但这可能造成更多绕线、拥塞或无法完成布线，不建议初学者全局盲目打开。

```tcl
# 仅了解该选项；不要在当前项目中未经评估就启用
# setNanoRouteMode -routeStrictlyHonorNonDefaultRule true
```

### 四、Create Route Type：把 NDR、金属层和 Shielding 组合起来

create_route_type 创建一个 Route Type 对象。Route Type 可以绑定：

- Non-Default Rule（NDR）
- Bottom / Top Preferred Routing Layer
- Shield Net（例如项目实际 VSS）
- Preferred Routing Layer Effort

#### 4.1 创建 Leaf Route Type

```tcl
# 给末端时钟网络建一个 route type：2W1S + 高层 + 不加屏蔽
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
create_route_type -name cts_leaf_rt \
    -non_default_rule CTS_2W1S \
    -bottom_preferred_layer M4 \
    -top_preferred_layer M5
```

#### 4.2 创建 Trunk Route Type

```tcl
# 主干网络：2W2S，需要更好的串扰控制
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
```

#### 4.3 创建 Top Route Type

```tcl
# 顶层网络：2W2S 及以上，最怕串扰，通常再加屏蔽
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
```

以上 M4 / M5 / M6 / M7 / M8、VSS 和 NDR 名称全部是教学占位示例，不能直接复制到你的项目。

| Route Type 参数 | 含义 | 工程检查 |
|---|---|---|
| -name | Route Type 对象名 | 名称必须唯一、便于追溯 |
| -non_default_rule | 绑定已存在的 NDR | 确认 NDR 名称存在且层范围有效 |
| -bottom_preferred_layer | 偏好使用的最低 Routing Layer | 确认层名在 Technology LEF 中存在 |
| -top_preferred_layer | 偏好使用的最高 Routing Layer | 确认没有超出项目可用信号层范围 |
| -shield_net | 指定屏蔽用的 Special Net | 确认 VSS / VDD 是项目真实 PG 网 |

Preferred Layer 是 Soft Limit Innovus Text Command Reference 19.10 说明 bottom_preferred_layer 是 soft limit：必要时 NanoRoute 仍可能使用更低层以完成布线。top / bottom preferred layer 是偏好范围，不应理解成绝对硬性禁用范围。

### 五、Preferred Routing Layer：为什么 Clock 要选择中高层？

:::fig stage3-l19-3.png | 图 3：金属层、优选布线范围和水平 / 垂直方向示意图；不代表任何特定 40nm 工艺栈。
:::

Clock Trunk 通常需要较长距离分配。若完全使用低层金属，可能受到标准单元局部布线、Pin Access 和较高电阻的影响。

Cadence Innovus User Guide 19.11 对时钟布线的建议包括：Trunk 使用双倍线宽、双倍间距和 Shielding，并在 PG 网格允许的情况下优先使用中高层；Leaf 通常使用双倍线宽并优先考虑中间层。

| 网络类型 | 层选择思路 | 主要考虑 |
|---|---|---|
| Leaf | 偏好中间层，靠近 Sink | Pin Access、局部拥塞、短距离连接 |
| Trunk | 偏好中高层 | 降低长距离主干电阻、串扰和插入延迟 |
| Top | 按超大扇出主干和 PG 资源决定 | 主干长度、Via 数量、PG Stripe 冲突 |

#### 5.1 Preferred Routing Layer Effort

```tcl
# 示例：让 Router 更严格地遵守 Route Type 的层偏好
# 先核对本机 man create_route_type
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　使用指定的非默认布线规则。
# 第 3 行　设置优选布线金属层的下界。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　给主命令传入 -preferred_routing_layer_effort 这一配置项。
create_route_type -name cts_trunk_rt \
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
create_route_type -name cts_trunk_rt \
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

:::term target_skew | 时序偏斜目标
CTS 的目标 skew 值。设小会逼工具做更多平衡工作（插更多 buffer、绕更长线），设太大会导致时序难以收敛。工程上是「按项目规范达标」，不是越小越好。
:::

:::term target_max_trans | 最大转换时间目标
时钟信号的边沿爬升/下降时间上限。太严会逼工具插大量 buffer 导致树变长；太松则信号边沿缓，触发器采样可能出错。通常时钟路径要求比数据路径更严。
:::

### 七、Leaf / Trunk / Top：把 Route Type 分配给正确的网络

:::fig stage3-l19-5.png | 图 5：Leaf / Trunk / Top 时钟网络和下游 Sink Fanout 的概念图。
:::

CCOpt 将时钟树网络按结构划分为 Leaf、Trunk 和可选的 Top。Leaf 是直接连接一个或多个 Clock Sink 的网络；Trunk 默认是非 Leaf 的时钟树网络；Top 需要配置 routing_top_min_fanout 才会启用。

#### 7.1 分配 Leaf / Trunk Route Type

```tcl
# 将 Route Type 绑定到对应的时钟网络类型
# 按对应树级绑定时钟路由类型。
set_ccopt_property route_type -net_type leaf cts_leaf_rt
# 按对应树级绑定时钟路由类型。
set_ccopt_property route_type -net_type trunk cts_trunk_rt
```

#### 7.2 启用 Top Route Type

```tcl
# 只有在项目确实需要 Top Net 时才设置
# 数值是教学占位符，不是通用推荐阈值
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property routing_top_min_fanout <TOP_FANOUT_THRESHOLD>
# 绑定 Top Route Type
# 按对应树级绑定时钟路由类型。
set_ccopt_property route_type -net_type top cts_top_rt
```

如果没有设置 routing_top_min_fanout，Top Route Type 即使已经定义，也不会被用于 Top Net，因为此时工具不会按该阈值分类出 Top Net。

#### 7.3 Macro Clock Pin 的 Fanout Count

默认每个 Clock Sink 按 1 个 Sink 计数。对 SRAM / ROM 等 Macro Clock Pin，若希望它在 Top Net Fanout 判断中代表 Macro 内部大量寄存器，可以根据项目模型调整 routing_top_fanout_count。

```tcl
# 教学示例：让某个 Macro Clock Pin 在 Top Net 判断中计为 1000 个 Sink
# 必须先确认 pin 名称和 Macro 时钟模型
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　示例项目中的顶级布线扇出阈值参数。
set_ccopt_property -pin u_mem0/CLK \
    routing_top_fanout_count 1000
```

不要随意提高 Macro Fanout 只有当 Macro 内部确实包含需要按一定权重折算的时钟负载，并且项目时钟模型认可这种计数时，才设置该属性。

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

### 十、生成和检查 CCOpt Clock Tree Specification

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
set clk_bufs {CLKBUFX6 CLKBUFX8 CLKBUFX12 CLKBUFX16} ;# Legacy 例子，只列示项目允许用于时钟的缓冲器。
set_ccopt_property buffer_cells $clk_bufs ;# 交给 CCOpt，其他时钟单元和路线设置按项目加载。
create_ccopt_clock_tree_spec ;# 直接在当前会话创建规范，已加载时跳过本行。
```

```tcl
set clk_bufs {CLKBUFX6 CLKBUFX8 CLKBUFX12 CLKBUFX16} ;# Stylus 例子，先检查真实库中是否有这些单元。
set_db cts_buffer_cells $clk_bufs ;# 这里使用 Common UI 的时钟缓冲器属性。
create_clock_tree_spec ;# 在这一套界面中建立规范，不再执行上一段 Legacy 命令。
```

笔记里的 `cts_buffer_list`、`cts_inverter_list` 要核对本机属性。上述 Common UI 示例采用 `cts_buffer_cells`，反相器清单对应 `cts_inverter_cells`。是否允许反相器由时钟策略决定。不要套用未核对单位的 0.1、0.3 或任意金属宽度，也不要假设每条时钟线都要用同一个 NDR。

**临时 Spec 和工程 Spec 怎么分？** 早期 [Cadence ECF 应用说明](https://studylib.net/doc/27484466/ecf) 描述过没有预存规范时，工具临时生成并在布局结束时清理规范的情况。日志里工具清理临时对象，和工程师中途手动重置已承接优化结果的配置，是两件不同的事。后者可能使引脚平衡信息丢失。使用导出文件的工程，下面演示另一种方式，不能接着上面重复创建。

在完成 Route Type、NDR、Clock Cells、Transition / Skew 设置和时钟约束之后，生成 Clock Tree Specification。

```tcl
# 输出 Spec 文件供审阅
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec -file reports/ccopt.spec
# 查看文件内容，确认 Clock Tree / Skew Group / Properties
# 在确认无误后加载一次
# 在当前 Tcl 会话加载并执行指定脚本。
source reports/ccopt.spec
```

create_ccopt_clock_tree_spec -file 只把 Spec 写到文件；source 才会把该 Tcl Spec 加载到当前 Innovus Session。不要重复 source 已加载的 Spec。

#### 10.1 Spec 中通常包含什么？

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

### 十一、完整 CTS 参数配置 Tcl 模板

以下模板把本课内容整合起来。请在 Placement 候选数据库的副本中执行；先核对本机 help / man 和真实 PDK。模板只生成和检查配置，不运行 ccopt_design。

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

你提供的截图只显示主菜单栏，没有载入设计或展开下拉菜单。因此本课只标注真实菜单入口，不伪造实际 Route Type 表单、Clock Tree Spec 对话框或真实时钟布线窗口。

**实机对照 ·** 用已有时钟单元做回读演练。把实例名和库 Master 分开，核对允许清单中究竟应该填写哪一个。

:::fig stage3-project-clock-cell-properties.png | 《04 innovus项目》中的真实 Attribute Editor。①读 Name，定位该单元实例。②读 Cell Type，确认库 Master。③核对位置、方向与状态，结合 Clock Tree 报告判断它在哪条分支上。
63,23
63,35
64,58
:::

:::lab 上机练一遍
1. 恢复 Placement 数据库，记录 Top Name、Run ID 和 Innovus 版本。
2. 运行 dbGet head.rules.name，确认当前数据库是否已有 CTS NDR。
3. 查看真实 Technology LEF，记录可用于 Clock Leaf / Trunk 的金属层名称。
4. 根据项目金属层计划，建立一条 Leaf NDR 和一条 Trunk NDR。
5. 创建 cts_leaf_rt 和 cts_trunk_rt Route Type。
6. 如果项目确实需要 Top Net，再确定 routing_top_min_fanout 阈值并创建 cts_top_rt。
7. 确认 VSS / VDD 是真实 Special PG Net，并判断 Trunk 是否需要 Shielding。
8. 分别绑定 Leaf / Trunk / Top Route Type。
9. 查看 target_max_trans 和 target_skew 的帮助，记录它们适用的执行模式。
10. 生成 reports/ccopt.spec 并审阅 Clock Tree / Skew Group / Route Type 配置。
11. 运行 ccopt_design -check_prerequisites，记录所有 Warning / Error。
12. 保存 CTS Config Tcl、CCOpt Spec、Prerequisite Report 和 Innovus Log。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 全线都用 4W2S，觉得「越宽越好」
**现象**：为了让时钟质量好，把 leaf、trunk、top 全设成 4W2S。

**事实**：4W2S 意味着线宽是默认的 4 倍、间距 2 倍，占用大量布线资源。

**后果**：时钟线把轨道吃光，信号线没地方走，route 阶段 short 爆发。而且 leaf 段本来就短，加宽带来的电阻收益微乎其微，纯粹浪费。

**正确做法**：
- **Top / Trunk** → 2W2S（甚至 4W2S），因为线长、负载重、最怕串扰；
- **Leaf** → 2W1S 就够，线短，加宽无意义。

**记住**：**加严是局部的，不是全面的。**
:::

:::pitfall 把 Preferred Routing Layer 当成「只能用这几层」
**现象**：设了 preferred layer 是 M5~M7，结果时钟线还是走了 M3，觉得设置没生效。

**事实**：`preferred` 是**偏好**，不是硬限制。当偏好层被占满或绕不通时，工具会退到其他层。

**后果**：你以为时钟全在高层、RC 可控，实际有线跑到了低层，电阻大、延迟大，skew 因此变差。

**怎么确认**：设完之后用 `report_ccopt_clock_tree` 或看 route 结果，核对实际使用的层分布。要真正限制必须用 `set_ccopt_property -layer` 之类的强约束（具体命令看工具版本）。
:::

:::pitfall 加了 shielding 但没算资源代价
**现象**：为了让时钟抗串扰，给所有时钟线都加 VSS shielding。

**事实**：shielding 是「上下各打一条地线」，**一根时钟线要占 3 条轨道**。

**后果**：时钟网络占用三倍资源，信号线严重不够，route 绕不通；而且屏蔽线本身也要接电源，增加 PG 负担。

**正确做法**：只在 **Top / Trunk** 这些长距离、易受干扰的段落加屏蔽；leaf 段线太短，加屏蔽收益极小。
:::


:::quiz
组参考 300 ps，脚后模型为 −45 ps，期望外部 CK 什么时候到？|约 345 ps。345 加上负 45 才等于 300。改完要看真实到达时间。
ECF 必须先手工导出一份 Spec 文件吗？|要先把 CTS 配置准备好。规范可以由工程在内存建立或经核实后加载，不一定要手工导出文件。
宏 CK 参考 300 ps，想提前 45 ps，引脚网络延迟一定要填负数吗？|本例目标为 255 ps，仍是正数。在指南所述转换条件下，对应引脚 insertion_delay 为 +45 ps。
:::

:::check
- 能说清 CCOpt Spec、Route Type、NDR 三者的层次关系
- 能读懂 2W1S / 2W2S / 4W2S 命名，并说出 W 和 S 各解决什么问题
- 能说明为什么 Top/Trunk 要 2W2S 而 Leaf 只要 2W1S
- 知道 Preferred Routing Layer 是偏好不是硬限制，会事后核对
- 能说出 shielding 的资源代价，知道该加在哪一段
- 能区分 target_max_trans 与 target_skew 的作用，知道设太严的后果
- 会生成并检查 CCOpt Spec
:::
