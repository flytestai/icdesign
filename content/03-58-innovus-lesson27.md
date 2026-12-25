---
id: 03-58-innovus-lesson27
no: 61
stage: 3
title: 第 29 课时｜Clock Tree 优化：降低 Skew 与 Clock Power
en: Lesson 27: Clock Tree Optimization
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从时钟树的延迟和偏斜出发，启动完整 CCOpt，固定 Useful Skew 力度，对比 1.0、1.5、2.0 三种插入延迟上限系数。
---

## 第 29 课时｜Clock Tree 优化：降低 Skew 与 Clock Power {#l29}

:::note 本课实训
- [启动 CCOpt · 分清优化力度和延迟上限，做三组对照](/lesson/03-58-innovus-lesson27/#topic-17)
- [边看边算 · 同样调整 150 ps，F2 该提前还是推迟？](/lesson/03-58-innovus-lesson27/#topic-11)
- 主任务（建议实操 25–35 分钟）：Skew / Latency / Power。
- 交付：一个改动的 PPA 和 Setup/Hold 差分。
- [读懂 CTS_ccl、CTS_cdb、CTS_cex 和 Refresh CTS](/lesson/03-58-innovus-lesson27/#topic-14)
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 27–65 与 90–104 行**　对照不使用反相器、Skew/Transition 目标和 Trunk NDR。测量优化前后插入延迟、时钟功耗、Setup/Hold，说明目标改善是否值得接受。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 偏斜降了一半，为何团队还想退回原方案？
优化时钟树要同时看时序、功耗和面积。为了让到达时间更接近，可能多插了缓冲、挤占走线，或者让原来有余量的短路径变得过快。
:::

:::goal 用同一张前后对照表判断一次时钟优化值不值得留。
:::

### 一、Clock Tree 优化的三个目标

> **一句话说清这一课**：时钟树建出来只是第一步，**还要调**——降 Skew、降 Insertion Delay、降功耗，而且这三者互相拉扯。这一课讲每个旋钮往哪拧、拧了会牵动什么，以及怎么用「三次试验只改一个系数」的方式做受控调优。

打个比方：管网建好后要「调压」——**想让最远户水压高一点**（降 Skew），可能要**加粗干管**（换大驱动、用高层金属）；**想让总能耗低一点**（降功耗），就得**少装几台增压泵**（少插 Buffer）。但拧紧一头，另一头往往就松了。


:::fig stage3-l27-1.png | 图 1：Skew、Insertion Delay、Clock Power 三个目标要一起评估。
:::

上一课我们已经学习了 Clock Tree Report。本课要把报告中的数字变成实际优化动作。

| 优化目标 | 通俗理解 | 主要关注 |
|---|---|---|
| 降低 Skew | 同组寄存器收到时钟的时间差更小 | Min / Max ID、Skew Group、Setup / Hold |
| 控制 Insertion Delay | 时钟从 Root 到 Sink 的网络延迟合理 | Cell Delay、Wire Delay、Max ID |
| 降低 Clock Power | 减少不必要的时钟电容、缓冲和翻转能量 | Buffer 数量、Wire Cap、活动率、Clock Power |

这三个目标可能相互促进，也可能互相冲突。例如加大 Buffer 可能改善 Slew，却增加面积和功耗；更宽的 Clock Wire 可能降低电阻，却消耗更多布线资源。

**记住** 不是把 Skew、Insertion Delay 和 Buffer 数量全部降到最低，而是在满足时序、电气和物理约束的前提下，获得更好的综合 PPA。

### 二、优化前先诊断：不要看到数字就直接改参数

:::fig stage3-l27-2.png | 图 2：先找到异常分支和最差 Sink，再决定优化方向。
:::

优化前必须建立同一数据库、同一 SDC / MMMC、同一报告选项的基线。否则优化前后的数据不可直接比较。

#### 2.1 先生成基线报告

```tcl
# Clock Tree 总体统计
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file reports/before_clock_trees.rpt
# 各 Skew Group 的 Insertion Delay / Skew
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file reports/before_skew_groups.rpt
# Setup / Hold
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/before_setup
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/before_hold
```

#### 2.2 诊断时记录哪些信息？

| 信息 | 为什么要记录 |
|---|---|
| Clock Tree / Skew Group 名称 | 确认问题属于哪棵树、哪一个平衡组 |
| Min ID / Max ID / Skew | 判断是整体偏差还是个别 Sink 异常 |
| 最大 / 最小 Sink Pin | 定位具体异常端点 |
| Cell Delay / Wire Delay | 判断瓶颈主要在单元还是布线 |
| Max Transition / Max Cap | 确认是否存在电气负载问题 |
| Setup / Hold WNS / TNS | 确认时序瓶颈及优化风险 |
| Area / Buffer Count / Power | 确认优化代价 |

#### 2.3 用 CTD 找出异常路径

- 运行 gui_ctd_open 打开 Clock Tree Debugger。
- 选择报告中 Skew 最大的 Skew Group。
- 找到 Max Insertion Delay 和 Min Insertion Delay Sink。
- 分别高亮两条 Root-to-Sink 路径。
- 比较两条路径的 Buffer 层级、Cell Delay、Wire Delay 和物理距离。
- 判断是局部 Buffer 问题、主干布线问题，还是 Sink / Skew Group 定义问题。

**诊断原则** 先确定根因，再决定是否调整 Buffer、NDR、Target 或 Useful Skew。不要同时改多个属性，否则无法判断哪项改动真正有效。

:::term Useful Skew | 有用偏斜
故意让某些 sink 的时钟**提前或延后**，帮助对应的数据路径满足时序。本质是「把 skew 当成工具用」而不是消灭它。风险是可能把别处的时序弄坏，需要边界控制。
:::

:::term Bound Sink | 绑定端点
用 `set_clock_balance_points` 给指定的 sink 单独设定延迟调整量（正数做长、负数做短）。适合处理个别物理距离很远的 sink，避免它们拖累整棵树。
:::

### 三、降低 Clock Skew：先处理真正不平衡的分支

**先看例子**　方案甲偏斜 80 ps，最差保持余量 ＋12 ps。方案乙偏斜 40 ps，保持变成 −6 ps，还多了 30 个缓冲。乙的到达时间更接近，却引入了新的保持违例。

Clock Skew 的定义上一课刚讲过——同一个 Skew Group 内不同 Sink 的时钟到达时间差。优化前要先确认比较对象正确。

#### 3.1 常见 Skew 过大的原因

- 某个 Sink 的 Clock Branch 过长。
- 某一级 Buffer 驱动能力不足，造成 Cell Delay 过大。
- 某个分支负载过大，导致 Slew / Cap 不理想。
- Macro / Blockage 使一条时钟分支绕行。
- 不同 Skew Group 共享节点，平衡约束之间存在冲突。
- SDC / Case Analysis / Sink 定义不正确。

#### 3.2 基本优化方向

| 问题 | 优先考虑的措施 |
|---|---|
| 某一支路 Wire Delay 明显偏大 | 检查物理位置、Route Type、层资源和绕行 |
| 某一级 Cell Delay 明显偏大 | 检查 Buffer / Inverter 类型、驱动能力和输入 Slew |
| 某个 Sink 负载异常 | 检查 Fanout、Pin Cap、Macro Clock Pin 模型 |
| 不同组互相牵制 | 检查共享 Source / Sink、Skew Group 目标和 Mode |

**重要** 不要仅为了让 Skew 数字变小而忽略真实 Sink、修改约束或放宽目标。每次 Skew 优化后都要重新检查 Setup 和 Hold。

### 四、降低 Insertion Delay：区分 Cell Delay 和 Wire Delay

:::fig stage3-l27-3.png | 图 3：Root 到 Sink 的时钟延迟由多个 Cell Delay 与 Wire RC Delay 组成。
:::

Insertion Delay 可以理解为时钟从 Root 经过 Buffer / Inverter 和 Clock Net 到达 Sink 的网络延迟。

**为什么值得花力气压它？** [第 19 课 4.3 节](/lesson/03-48-innovus-lesson17/#concept)已经把 OCV 绝对波动、时钟功耗和最小周期这三条账算过一遍，这里只讲怎么压。

#### 对比延迟之前，先确认接收点有没有变化

先完成[第 21 课的树名查询与实例染色](/lesson/03-50-innovus-lesson19/#topic-10)。每次改完设计，保留一份按树名排序的接收点统计，用相同模式和视图对比。

```tcl
# 逐棵树统计 Sink 数量，方便改参数前后对比
foreach clk [lsort [get_ccopt_clock_trees *]] { ;# 按树名排序，便于前后两次比较
    set pins [get_ccopt_clock_tree_sinks * -in_clock_trees [list $clk]] ;# 取当前树的接收脚
    puts "$clk [llength $pins] sinks" ;# 每棵树只输出一行
} ;# 统计结束
```

例如改前是 A/CK、B/CK，改后是 A/CK、C/CK。两次都是两个脚，但 B 消失了，C 新加入。先比较完整名字和门控条件，再谈延迟优化。若名单一致、最慢分支却变长，回到[第 22 课的两列线长](/lesson/03-51-innovus-lesson20/#topic-6)，查该分支有没有绕行。

#### 4.1 如果 Cell Delay 占比较大

- 检查 Buffer / Inverter 是否驱动能力不足。
- 检查上一级输入 Slew 是否过慢。
- 检查是否存在不必要的级数。
- 检查单元是否来自适合当前工艺 / 电压 / 温度的库。

#### 4.2 如果 Wire Delay 占比较大

- 检查 Clock Branch 是否绕过 Macro 或 Placement Blockage。
- 检查是否使用了合理的 Preferred Routing Layer。
- 检查主干线宽、间距、Shielding 和 Via 结构。
- 检查局部 Congestion 是否造成绕行。

#### 4.3 不要只看 Max ID

同时查看 Min ID、Max ID、Average ID、Skew 和具体路径。某个 Sink 的 Insertion Delay 较大，并不一定意味着整棵树都需要降低延迟。

**经验** 如果绝大多数路径都正常，只有一个 Sink 的 Wire Delay 异常，应优先做局部诊断，而不是全局放大所有 Clock Buffer。

#### 分支很慢，插一级还是复制一个驱动？

一个门控单元（ICG）驱动相隔很远的两片寄存器。先量清延迟花在哪。若主要耗在一段长线，可以在中途加 Buffer 把线分段。若两个方向都有很多负载，可以评估复制 ICG，让两个同级单元分别驱动附近的接收脚。

:::fig cts-clone-topology.svg | 一次只沿一条支路数级数。串联方案的 B 支路多走一级，复制方案中两片寄存器各经过一个 ICG。图中省略门控使能和测试控制线。
:::

**先看上游。** 复制后，上一级要同时驱动两个时钟输入，EN 和测试控制也多了负载。下游 Slew 可能改善，上游却可能变慢。还要比较两条支路的线电容、到达时间和相关路径余量。

建树时可查本机是否支持 `clustering_clone_cells_to_reduce_balancing_conflicts`，它涉及聚类阶段的平衡冲突。这个开关不能保证负载恰好平分。已经建好树，需要对指定实例做实验时，跟着[第 34 课按区域复制驱动](/lesson/03-63-innovus-lesson32/#topic-13)操作。

### 四之一、Latency 超标的诊断流程：三步定位

文档给了一套非常实用的诊断顺序，照着做就能定位。

**4.5 CTS 之后的三个必查项**

```text
第 1 项：DRV 情况
第 2 项：latency 有没有达到要求（重点）
第 3 项：setup 和 hold（可以放到 optCTS 再查）
```

| 检查项 | 命令 | 看什么 |
|---|---|---|
| DRV | `report_ccopt_clock_trees` | transition / cap / fanout 是否超标 |
| Latency | `report_clock_timing -type latency` | 实际 vs target |
| Setup / Hold | `report_timing` | 时序是否收敛 |

**4.6 Latency 两种偏差，判断方向完全相反**

```tcl
# 报指定时钟的 latency 分布，看各 sink 的到达时间
# 报告指定时钟的到达时间或延迟。
report_clock_timing -type latency -clock FCLK -nosplit
```

跑出来会看到 `target_latency` 和实际值的对比：

| 情况 | 含义 | 处理方向 |
|---|---|---|
| 实际 latency **低于** target | 树太短 | **需要垫 tree**（加 buffer 让它变长） |
| 实际 latency **高于** target | 树太长 | **要分析为什么这么长** |

**「低于 target 需要垫树」这件事乍看很反直觉**——latency 短不是好事吗？

不是的。因为**时钟树需要平衡**。如果一条分支特别短、其他分支长，那 skew 就很大。所以要让短的那条「补长」，和其他分支对齐。**这是为了平衡，不是为了慢。**

**4.7 Latency 过长的三步排查**

这是文档给的核心诊断流程，非常值得记：

**第一步：找最长的那条 path，highlight 出来看**

```text
看两件事：
  1. 有没有 detour（兜圈）—— 线绕了一大圈才到
  2. 物理距离是不是很远 —— 起点和终点在芯片两头
```

| 现象 | 说明 | 修法 |
|---|---|---|
| detour（兜圈） | 布线绕了远路 | 查拥塞，可能要调整 placement |
| 物理距离远 | 天生就远 | 手动 bound sink（见下） |

**第二步：看 latency 报告，找哪一段 delay 大**

```text
报告路径：rpts/clock_latency.rpt.gz
看什么：分段看 net delay 和 cell delay
```

| 哪一段大 | 说明 | 修法 |
|---|---|---|
| **net delay 大** | 线太长或电阻太大 | 加 buffer 分割，或用更宽的 NDR |
| **cell delay 大** | buffer 太多或驱动太弱 | 减少 buffer 数量，或换大驱动 |
| 两者都大 | 综合问题 | 一起处理 |

**第三步：检查是不是 buffer 插太多**

```text
现象：path 上串了很多 buffer，delay 一层层叠加
原因：约束设得太严格，工具为了满足 transition / skew 拼命插
```

| 判断 | 说明 |
|---|---|
| buffer 数量异常多 | 通常意味着**约束不合理**（target_skew 设太小、max_transition 设太严） |
| 修法 | 放宽约束，或检查是不是某个 corner 拖累 |

**关键认识**：**latency 长不一定是树建得差，很多时候是约束逼出来的。** 一味调 CTS 参数没用，得回头看看约束是不是定得不可能实现。

**4.8 调整 latency 的三个命令**

**方法一：手动 bound sink（适用于物理距离太远）**

```tcl
# delay 为正数 → 把这个 sink 的 latency 做长
# 第 1 行　对指定点定义时钟平衡或插入延迟要求。
# 第 2 行　设置此操作使用的目标延迟。
# 第 3 行　指定被用于时钟平衡的目标 Pin。
set_clock_balance_points -clock [get_clocks CLK] \
    -delay 50 \
    -balance_points [get_pins U2/CLK]
```

| 参数 | 含义 |
|---|---|
| `-clock` | 哪个时钟 |
| `-delay 50` | 延迟调整量（正=做长，负=做短） |
| `-balance_points` | 对哪些 sink 点做调整 |

**做短 latency 就用负数**：

```tcl
# delay 为负数 → 让它变短
# 第 1 行　对指定点定义时钟平衡或插入延迟要求。
# 第 2 行　设置此操作使用的目标延迟。
# 第 3 行　指定被用于时钟平衡的目标 Pin。
set_clock_balance_points -clock [get_clocks CLK] \
    -delay -200 \
    -balance_points [get_pins U2/CLK]
```

**这个命令解决什么问题** 当某个 sink 物理上离时钟源特别远，工具会为了平衡它把整棵树都拉长。用 bound 的方式单独处理这个 sink，可以避免「一棵树被一个远端拖累」。

**方法二：多个时钟做平**

```tcl
# 把有逻辑关联的几个时钟放一组，让它们的 latency 互相对齐
# 建立需要共同平衡的时钟集合。
create_clock_balance_group -objects {clk1 clk2 clk3} -name balance_group1
```

**用途** 当多个时钟之间有逻辑关联（比如 clk1 发出的数据被 clk2 采样），它们的 latency 需要对齐，否则跨时钟域路径的时序对不上。

**4.9 时钟频率与周期的换算（基础但常考）**

```text
频率 = 1 / 周期
```

**单位换算**（这里最容易错）：

```text
1 s   = 10^12 ps
1 GHz = 1000 MHz

已知周期 1000 ps，求频率：
  频率 = 1 / 1000ps = 1 / (1000 × 10^-12 s) = 10^9 Hz = 1 GHz
```

| 周期 | 频率 |
|---|---|
| 1000 ps | 1 GHz |
| 2000 ps | 500 MHz |
| 500 ps | 2 GHz |
| 2500 ps | 400 MHz |

**实用心算** `1000 / 周期(ps) = 频率(GHz)`。所以 1000ps → 1GHz，500ps → 2GHz，2500ps → 0.4GHz。

:::term Clock Repair | 时钟修复
在已有树上做局部物理修改（加/删/换 buffer）来改善 skew 或 latency。和「改目标重跑平衡」相对——它是直接动物理结构。
:::

:::term Skew Group Target | 偏斜组目标
给一个 skew group 单独设的 skew 和 latency 目标。不同组可以设不同值（关键路径组更严），因为不同组的时序要求不同。
:::

### 五、Buffer / Inverter 选择：不是越大越好

:::fig stage3-l27-4.png | 图 4：弱驱动、合适驱动和过大驱动单元的折中示意。
:::

CCOpt 可以使用指定的 Buffer、Inverter 和 Clock Gating Cell。建议明确配置项目允许的时钟单元范围。

#### 5.1 配置允许使用的 Buffer

```tcl
# 示例：替换成项目 Liberty 中真实的 Clock Buffer
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
```

#### 5.2 配置允许使用的 Inverter

```tcl
# 示例：替换成项目 Liberty 中真实的 Clock Inverter
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells \
    {CLKINV_X2 CLKINV_X4 CLKINV_X8}
```

#### 5.3 是否优先使用 Inverter？

```tcl
# 仅在库表征和项目验证支持时考虑
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property use_inverters true
```

Cadence 文档指出：某些低几何工艺中 Inverter 可能比 Buffer 有更低的 Insertion Delay 和功耗；但在较老工艺中，Buffer 可能更有效率。具体取决于工艺、Liberty、设计目标。

#### 5.4 单元选择的注意事项

- 不要只允许最大驱动单元，过大单元可能增加 EM 风险和 Clock Power。
- 不要把所有小驱动单元都排除，否则工具可能被迫使用更大、更耗面积和功耗的单元。
- 极弱单元可能对跨 Corner 变化和详细布线 Jog 更敏感。
- 检查 LVT / SVT / HVT 的延迟、漏电和功耗权衡。
- 40nm 属于成熟工艺，不要照搬先进 FinFET 工艺的 Inverter / Buffer 经验。

**40nm 特别提醒** 本课不指定 CLKBUF_X2 等单元为你的真实 PDK 单元。请从实际 Liberty 中确认名称、驱动能力、输入电容、输出 Slew、功耗和可用电源域。

### 六、Clock Route Type 与 NDR：优化时钟主干和末端布线

:::fig stage3-l27-5.png | 图 5：Trunk 主干和 Leaf 末端可以使用不同 NDR / Layer / Shielding 规则。
:::

CCOpt 把 Clock Net 分为 Top、Trunk、Leaf 三类。Route Type 把 NDR、Preferred Routing Layer 和 Shielding 组合在一起。

| Net Type | 含义 | 常见考虑 |
|---|---|---|
| Trunk | 树的主干分支 | 较宽线宽、较大间距、Shielding、较高金属层 |
| Leaf | 连接一个或多个 Clock Sink 的末端网络 | 控制 Sink Slew / Cap，同时避免过度占用资源 |
| Top | 超大扇出主干（需配置阈值） | 按设计规模和顶层布线规划决定 |

#### 6.1 定义 Trunk Route Type

```tcl
# 教学示例：NDR 和金属层名称必须替换为真实工艺规则
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
# 第 6 行　指定屏蔽线接入的网络。
create_route_type \
    -name trunk_rule \
    -non_default_rule CTS_2W2S \
    -top_preferred_layer M7 \
    -bottom_preferred_layer M6 \
    -shield_net VSS
# 将 Trunk Clock Nets 绑定到该 Route Type
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　选择时钟路由的级别或网类。
set_ccopt_property \
    -net_type trunk route_type trunk_rule
```

#### 6.2 定义 Leaf Route Type

```tcl
# 教学示例：使用另一套 NDR 和金属层
# 第 1 行　把 NDR、优选层或屏蔽参数组合成路由类型。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　使用指定的非默认布线规则。
# 第 4 行　设置优选布线金属层的上界。
# 第 5 行　设置优选布线金属层的下界。
create_route_type \
    -name leaf_rule \
    -non_default_rule CTS_2W1S \
    -top_preferred_layer M5 \
    -bottom_preferred_layer M4
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　选择时钟路由的级别或网类。
set_ccopt_property \
    -net_type leaf route_type leaf_rule
```

#### 6.3 为什么 Trunk 和 Leaf 不一定使用相同规则？

- Trunk 通常更长，Wire RC 对延迟影响更明显。
- Trunk Shielding 可以降低 Aggressor 对时钟干扰的影响。
- Leaf 靠近大量 Sink，过宽线和过大间距可能占用过多局部资源。
- PG Stripe、Macro Channel 和 Via Access 会限制可用金属资源。

**注意** M4 / M5 / M6 / M7 和 CTS_2W2S 都是教学占位符，不代表你的 40nm 工艺层配置。NDR、Shield Net、金属层和 Via 规则必须按 PDK / PG 规划确认。

### 七、Target Max Transition：主干和末端可以采用不同目标

CCOpt 可以使用 target_max_trans 控制时钟网络转换时间目标。目标可以按 Net Type、Clock Tree、Power Domain 等范围配置。

```tcl
# 以下数值只是教学示例，不是 40nm 签核阈值
# Trunk 目标 150ps
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　选择时钟路由的级别或网类。
set_ccopt_property \
    -net_type trunk target_max_trans 150ps
# Leaf 目标 100ps
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　选择时钟路由的级别或网类。
set_ccopt_property \
    -net_type leaf target_max_trans 100ps
```

为什么有时 Trunk 可以比 Leaf 稍宽松？因为 Sink Pin 附近的 Slew 可能直接影响触发器 CK->Q 时序，而主干目标可以在满足信号完整性与电气约束的情况下，适当折中面积和功耗。

#### 7.1 目标值设得太紧会怎样？

- 工具可能需要插入更多 Buffer。
- 时钟树面积和动态功耗可能增加。
- 局部 Placement Density 和 Congestion 可能变差。
- 可能出现工具无法满足目标或需要更强驱动单元的情况。

#### 7.2 目标值设得太松会怎样？

- Slew 可能接近或超过库 / SDC 的限制。
- Cell Delay 可能增加。
- 时序和信号完整性风险可能变大。

**正确原则** target_max_trans 是 CTS 优化目标，不是用来覆盖 Liberty / SDC 真实限制的豁免开关。最终仍需检查所有活动 View 的 DRV。

### 八、Target Skew 与 Target Insertion Delay：不要盲目设得越小越好

CCOpt 支持全局和每个 Skew Group 的 Skew Target，也支持每个 Skew Group 的 Insertion Delay Target。

#### 8.1 设置 Skew Target

```tcl
# 示例：仅设置指定 Skew Group 的目标
# 0.10ns 是教学数值，不是项目通用值
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　限定到指定的时钟平衡组。
# 第 3 行　指定示例时钟偏斜目标。
set_ccopt_property \
    -skew_group clk_core/func \
    target_skew 0.10ns
```

全局 target_skew 作用于 Primary CTS Delay Corner；也可以按 Skew Group 和 Delay Corner 设置。完整 CCOpt 中，Skew Target 还会与 Useful Skew 约束一起影响调度。

#### 8.2 设置 Insertion Delay Target

```tcl
# 示例：按项目目标设置某组 Insertion Delay
# 0.80ns 是教学占位值
# 第 1 行　设置本轮时钟树综合的目标、库候选或路由属性。
# 第 2 行　限定到指定的时钟平衡组。
# 第 3 行　指定示例时钟插入延迟目标。
set_ccopt_property \
    -skew_group clk_core/func \
    target_insertion_delay 0.80ns
```

数值目标下，CTS 会尝试让最长时钟路径不超过 Target 加半个 Skew Target，最短路径不低于 Target 减半个 Skew Target。

#### 8.3 为什么 auto 有时会帮助降低 Clock Power？

Cadence 文档说明，target_insertion_delay = auto 时，工具可以把最小 Clustered Insertion Delay 轻微提高（约 5%），以促进 Clock Tree Power Reduction。也就是说，Insertion Delay 不一定越小越好。

**重点** 不要为了追求更小 Insertion Delay 而强行把 Target 设得过低。过度追求低延迟可能导致更大 Buffer、更高功耗和更多布线资源消耗。

### 九、Useful Skew · CCOpt 可以调哪些时间？

一个周期 1 ns。假设在相同的发射、捕获时钟延迟下，一段路径连同建立时间和安全余量需要 1.1 ns。还差 100 ps，有两种思路。可以让数据早到 100 ps，也可以让接收寄存器晚一点采样。后一个动作会同时改变它向下一级发数据的时间。

:::figset 原图 5 · 对比时钟固定和时钟可调时的优化空间
cts-repeat-concurrent.png | ① 左边先固定时钟到达差，再优化组合逻辑。② 右边 L 是发射时钟延迟，C 是捕获时钟延迟，周期 T 仍由设计规格确定。|24,80 75,80
:::

**CCOpt（Concurrent Clock Optimization）** 让工具在优化数据路径时也考虑时钟到达时间。可以把一次迭代理解成以下三步。

1. **先搭骨架。** 对时钟接收点聚类，分担电容和扇出，检查边沿能不能满足要求。
2. **再找哪一段缺时间。** 看数据走得慢在哪里，比较改摆放、尺寸、缓冲和时钟到达时间的收益。完整 CCOpt 可以协同时钟与数据优化，单独建树的 `ccopt_design -cts` 与它的优化范围不同。
3. **检查改动的代价。** 有余量才考虑调时钟。工具可能多次调整、重新聚类和布线，具体顺序看版本和日志。实际布线后仍要复查延迟、偏斜、DRV 和各视图时序。

#### 9.1 同一次调节，为什么一边赚、一边亏？

本课统一采用 **Skew = 捕获时钟延迟 C − 发射时钟延迟 L**。对同一时钟、单周期上升沿路径，假设数据延迟、检查值和不确定性不变，且两种检查中时钟移动量相同。

- Setup 余量 = T + C − L − 最慢数据延迟 − 建立时间 − Setup 不确定性。
- Hold 余量 = L − C + 最快数据延迟 − 保持时间 − Hold 不确定性。

数据延迟已包含发射寄存器的 CK→Q。若接收时钟推迟 30 ps，这一段的 Setup 增加 30 ps，Hold 减少 30 ps。接收寄存器在下一段又成了发射端，下一段 Setup 因而损失 30 ps。真实早晚角的变化量可能不同，还要核对公共路径补偿与每条分支。

**先确认这条路径值不值得借。** 把两条检查反解成 skew 的合法区间（[第 19 课 5.2 节](/lesson/03-48-innovus-lesson17/#concept)），若下界已经大于上界，区间是空的，说明 skew 怎么调都救不回来，此时再开 Useful Skew 只是白花优化时间。区间非空、只是余量不够，才轮到借时间。

**Useful Skew** 就是有目的地安排这些到达差，用有余量的一段帮助紧张的一段。先去[窗口练习里移动一个时钟脚](/lesson/03-58-innovus-lesson27/#topic-11)，再检查下面的工具设置。

#### 9.2 设置 Useful Skew 努力等级

```tcl
setOptMode -usefulSkewCCOpt standard ;# 使用传统界面标准等级，另开副本做比较
# 关闭 Useful Skew（仅用于对照实验或项目要求）
# setOptMode -usefulSkewCCOpt none
# Extreme：只在项目 Flow 支持且已评估运行时间时考虑
# setOptMode -usefulSkewCCOpt extreme
```

| 等级 | 作用 |
|---|---|
| none | 不允许 Useful Skew |
| standard | 允许 Post-CTS 优化对时钟树网络做局部修改 |
| extreme | 并发优化时钟树和数据路径以改善 Setup；仅完整 ccopt_design 支持，运行时间显著增加 |

#### 开了 ECF，就一定会借时间吗？

ECF 决定是否在布局阶段提前搭树。Pre-CTS Useful Skew 决定布局优化能否利用时钟到达差重新分配时间。上面表格中的 `usefulSkewCCOpt` 管正式 CCOpt 阶段。三者要分开记录。

下面按 [Innovus 19.11 用户指南第 488 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=488)做四组对照，假设 Useful Skew 总开关允许，流程和其余设置一致。

| ECF | Pre-CTS Useful Skew | 布局优化阶段能看到什么 |
|---|---|---|
| 关 | 关 | 不建早期树，也不进行这一阶段的有用偏斜优化 |
| 关 | 开 | 不建早期树，使用该版本的传统预时钟偏斜方法 |
| 开 | 关 | 建初步树，观察时钟单元和拥塞影响，关闭主动借时 |
| 开 | 开 | 建初步树，允许 CCOpt 在理想模式下尝试有用偏斜 |

**想分清收益来自哪里，先选两行。** 第一行对第三行，研究早期建树的影响。第三行对第四行，研究允许提前借时的额外影响。第二行对第四行虽然都允许借时，算法也变了，不能把差别全归给拥塞估计。

```tcl
# Legacy 试验：打开早期时钟流程，并选择是否启用 Pre-CTS Useful Skew
setDesignMode -earlyClockFlow true ;# Legacy 试验，第三、四行均提前建树。
setOptMode -usefulSkewPreCTS false ;# 本次选第三行，从同一基线另跑第四行时将本项改为 true。
place_opt_design ;# 需先完成 CTS 设置，本段替代原先的布局调用。
```

在 Common UI 中核对 `design_early_clock_flow`、`opt_useful_skew_pre_cts` 和总开关 `opt_useful_skew`。参数允许优化，不保证每个接收端都获得非零调整。检查同一端点的引脚目标与实际延迟，连同前一级、后一级、短路径和其他角一起比较，再决定是否保留。

### 十、Constraint Window · 这 150 ps 从哪一段来？

先看一个寄存器的 CK。假如它的时钟现在 400 ps 到，允许范围是 360～460 ps，就能提前最多 40 ps、推迟最多 60 ps。报告若用相对变化表示，对应 −40～+60 ps。这里移动的是时钟到达时间，寄存器的物理坐标不一定移动。

:::figset 原图 9、6、10 · 先认窗口，再分别验证两种调节方向
cts-repeat-window.png | ① 到最早边界，只能推迟。② 在中间，两边都有空间。③ 到最晚边界，只能提前。图中向下表示延迟增加。|17,49 48,62 79,76
cts-repeat-advance.png | ① 四个寄存器之间有三段数据路径。② 对比右图，F2 的时钟提前后，第一段让出 150 ps 给第二段。|26,89 74,89
cts-repeat-delay.png | ① F1 已到最早边界。② F2 还能往下，推迟 150 ps 后，输出一侧让出余量。|67,38 83,43
:::

单个接收脚的 **Constraint Window** 表示能调到哪里。最少需要的缓冲级、允许的最大插入延迟、偏斜要求等都会限制它。**Chosen Window** 表示这轮优化希望调到哪里。第 28 课的窗口覆盖率统计一组接收点有多集中，不能拿来当单个脚可移动的范围。

#### 两张图里都有 F2，为什么一张提前、一张推迟？

先圈出 −100 ps 那一段，再认 F2 在这段里负责发还是收。以下只算 Setup，数值单位都是 ps。

:::fig cts-repeat-schedule.svg | 两个相互独立的例子。蓝色标出被调整的寄存器，箭头沿数据方向。读每段下面的初始值和调整后余量。
:::

| 原图 | 三段初始余量 | 只调整 F2 的时钟 | 三段结果 |
|---|---|---|---|
| 图 6 · F1 → F2 → F3 → F4 | +200、−100、+50 | F2 是中段发射端，提前 150 | +50、+50、+50 |
| 图 10 · 输入 → F1 → F2 → 输出 | +200、−100、+200 | F2 是中段捕获端，推迟 150 | +200、+50、+50 |

图 10 中 F1 已不能再早。令 F2 推迟 x，第二段变成 −100 + x，第三段变成 200 − x。两段都到 +50 时，x 恰好是 150。首尾不动、数据不变时，三段 Setup 余量总和没有增加。

**动手试。** 用下面的滑块先调 100，再调 150。练习另设中段初始 Hold 和最大可调量，原图没有提供这两个数。把 Hold 改成 120 ps，再试一次。

如果中段 Hold 只有 120 ps，调 150 会产生 −30 ps 的 Hold 违例。此时取 110 ps，中段 Setup 与 Hold 各剩 10 ps。若时钟窗口只允许调 80 ps，中段 Setup 仍差 20 ps，需要再优化数据路径。实际还要检查同一时钟脚的其他扇入、扇出和模式。[第 31 课用 Worst Chain 找限制](/lesson/03-60-innovus-lesson29/#topic-9) · [第 33 课同时调两个时钟脚](/lesson/03-62-innovus-lesson31/#topic-6)

**继续上机**　窗口还有多大，取决于初始树、平衡组和接收脚的共同限制。[用同一个 Pre-CTS 库跑三组 Auto Limit 试验](/lesson/03-58-innovus-lesson27/#topic-17)，再回到这里解释哪一边的窗口先受限。

### 十一、Clock Power 优化：减少不必要的电容和缓冲

:::fig stage3-l27-8.png | 图 8：Clock Power 与活动因子、电容、电压和频率有关。
:::

时钟网络通常具有较高的翻转活动，因此 Clock Buffer、Clock Wire 和 Sink Pin 的总电容都会影响动态功耗。

简化动态功耗公式：

Pdynamic ≈ α × C × V² × f

| 符号 | 含义 | 优化思路 |
|---|---|---|
| α | 活动因子 | 减少不必要的时钟翻转，合理使用 Clock Gating |
| C | 总电容 | 控制 Buffer 数量、Wire Cap 和 Sink Load |
| V | 电压 | 由电源域 / 工艺 / 设计目标决定 |
| f | 频率 | 高频时钟通常有更高动态功耗 |

#### 11.1 哪些 CTS 策略有助于降低 Clock Power？

- 避免对有大量正 Slack 的 Sink 做不必要的全局平衡。
- 合理选择 Buffer / Inverter，不要一味使用最大驱动单元。
- 利用 Useful Skew 在不破坏时序的前提下减少不必要的 Clock Area。
- 合理设置 Trunk / Leaf 的 Route Type，控制电容和屏蔽资源。
- 在设计架构允许时使用 Clock Gating，减少不必要的时钟活动。

Cadence 文档指出，CCOpt Useful Skew Scheduling 可以避免对拥有过多 Slack 的 Sink 做不必要的平衡，从而降低 Clock Area 和 Clock Power。

**不要误判** Buffer 数量少不代表 Clock Power 一定低。必须结合真实电容、活动率、时钟频率、供电电压和功耗分析结果。

### 十二、CCOpt 调优流程：Cluster / Trial / Full

对于新的 CTS 调优实验，建议采用逐步增加优化复杂度的方法。

:::fig stage3-l27-9.png | 图 9：从保存基线、定位问题到受控试验和 QoR 验收的流程。
:::

| 模式 | 主要作用 | 适合场景 |
|---|---|---|
| cluster | 按 Sink 聚类并 Buffer，满足 DRV / Transition / Cap / Length 约束；不进行完整 Skew Balancing | 先检查树结构和最大 Insertion Delay 路径 |
| trial | 使用 Virtual Delay 做试验性平衡，评估 Skew / Insertion Delay 约束冲突 | 复杂时钟架构，先评估平衡结果 |
| full | 执行完整 CCOpt / CTS 优化与物理实现 | 配置验证通过后正式运行 |

#### 12.1 设置 Balance Mode

```tcl
# 根据项目 Flow 选择模式
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode cluster
# 或 trial
# set_ccopt_property balance_mode trial
# 或 full（默认）
# set_ccopt_property balance_mode full
```

模式选择和执行命令要遵循项目 Flow。不要把 cluster / trial 的试验结果当成正式 CTS 完成结果。

#### 12.2 推荐操作顺序

- 在 Pre-CTS 数据库副本上保存 Checkpoint。
- 用 CTD Unit Delay Mode 检查树结构。
- 先运行 Cluster 阶段，观察最大 Insertion Delay 路径和 DRV。
- 对复杂设计运行 Trial，检查虚拟平衡是否有明显 Skew / Insertion Delay 冲突。
- 检查 CCOpt Log 中的 Warning、Timing Slack Summary 和 Worst Chain Report。
- 确认配置合理后运行项目批准的 Full CCOpt / CTS Flow。
- 生成所有 Clock Tree / Skew Group 报告。
- 重新检查 Setup / Hold / DRV / Area / Power / Congestion。

**非常重要** 如果已经完成 CTS，不要在唯一 Post-CTS 数据库上盲目重新运行 CTS。调优试验应从正确的 Pre-CTS Checkpoint 或项目指定的可恢复分支开始。

### 十三、读 CTS 驱动器前缀，安全重跑并对比 QoR

**跟做提示**　固定视图和统计范围，把两版偏斜、延迟、缓冲数量、功耗、建立与保持余量并排写下。先圈新违例，再说明得到的改善能否覆盖修复代价。

#### 先认出是谁插的 Buffer

在[第 28 课的 HCLK 路径](/lesson/03-57-innovus-lesson26/#topic-5)里，前几级有 `CTS_cdb`，后面多次出现 `CTS_ccl`。先读实例名，再读旁边的 Lib cell。前者提示工具为什么创建或保留它，后者告诉你用了哪款库单元。

```tcl
# 先看本版 CCOpt 的单元命名规则，才能按前缀查出是谁插的
show_ccopt_cell_name_info ;# 输出本版 CCOpt 的命名说明，按中间的代码查来源
```

| 常见名字 | 从名字能读出什么 | 调整前先核实 |
|---|---|---|
| CTS_ccl | 聚类时为满足 Slew 目标创建的驱动 | 看输入边沿、下游电容和最远支路 |
| CTS_cdb | 为平衡时钟延迟而加的驱动 | 看组内早晚分支和与它共享的路径 |
| CTS_cex | 时钟树中已有且工具不能移除的单元 | 查原始网表、保护属性和工程用途 |

工程可以改前缀，工具也可能在优化后调整驱动尺寸。`ccl` 能说明创建背景，不能证明当前仍有违例。`cdb` 也不等于可以删除的多余延迟。具体含义查 [Innovus 19.10 命令参考第 565 页](https://studylib.net/doc/26271566/innovustcr)。

#### Refresh CTS　想比较两套参数，先选对起点

**做公平的 A/B 实验。** 从同一个通过检查的 Pre-CTS 数据库分别启动 A、B。A 沿用当前参数，B 只改一个目标，各自保存日志和报告。能否在同一个进程内重载，由项目的恢复流程决定。若上一轮是完整 CCOpt，数据通路也可能变过，单删时钟缓冲器不会还原原始布局。

**想研究拆树过程。** 另存一份一次性实验副本，保留原数据库和原有保护清单。先查哪些对象存在，再判断是否允许修改。下面第一段只查询对象并改变 GUI 的选择，不解除任何设计保护。

```tcl
# 列出时钟树里的单元和时钟网，用来判断哪些是新插入的驱动
set drivers [get_ccopt_clock_tree_cells *] ;# 列出当前树的单元，不能假设全是新插入的驱动
set clockNets [get_ccopt_clock_tree_nets *] ;# 列出时钟网络，保留原名以便前后对比
puts "Cells=[llength $drivers] Nets=[llength $clockNets]" ;# 核实数量，空结果时先查树定义
deselectAll ;# 清除无关选择
if {[llength $drivers]} {selectInst [lindex $drivers 0]} ;# 抽查一个实例，核对来源和状态
if {[llength $drivers]} {puts [dbGet selected.pStatus]} ;# 查看该单元是否被固定
if {[llength $drivers]} {puts [dbGet selected.isDontTouch]} ;# 查看是否禁止优化
deselectAll ;# 切换选择类型前先清空
if {[llength $clockNets]} {selectNet [lindex $clockNets 0]} ;# 只抽查一根时钟网
if {[llength $clockNets]} {puts [dbGet selected.wires.status]} ;# 查看已有线段的状态
deselectAll ;# 恢复空选择
```

**读懂旧脚本的四个动作。** 下面只作逐行解读，保留注释。若把全树选中后一次性操作，原来受保护的实例、宏时钟、电源域边界或人工固定的走线也可能受影响。

```tcl
# dbSet selected.pStatus placed ;# 对已审核的实例解除固定位置，后续布局可能移动它
# dbSet selected.isDontTouch false ;# 取消所选对象的优化保护，作用取决于选的是实例还是网
# dbSet selected.wires.status unknown ;# 改所选网络线段的状态，不等于删除金属或恢复过孔
# delete_clock_tree_repeaters ;# 在允许拆树的实验副本上移除可删除的时钟缓冲器与反相器
```

传统 19.10 命令默认保留受 fixed 或 dont_touch 保护的中继单元。先把保护全部清掉会失去这一层保障。不要为了让 CTD 看起来干净就强制删除。删除中继也不会自动清空 Spec、SDC、门控单元或恢复原始数据路径。

:::figset 查看原图 5 · 清理后该怎么查
sg-read-refresh.png | ① 从上方找根。② 比较残留分支。③ 追到末端。图中仍能看见连接，单张截图无法证明已经恢复到 Pre-CTS。|21,11 60,37 79,84
:::

**重建前的停点。** 重新打开 CTD，对照前后驱动器清单、保护属性、线与过孔状态、时钟源、Sink 集合和活动视图。原有保护缺失或无法说明残留连接时，回到原始检查点。通过预检后再按第 22 课选定的一个模式建树。

#### 比较两轮结果

:::fig stage3-l27-10.png | 图 10：优化前后多个 QoR 指标的对比示意，所有数值均为虚构教学数据。
:::

| 指标 | 优化前 | 优化后 | 判断 |
|---|---|---|---|
| Worst Skew | 120 ps | 65 ps | 改善 |
| Max Insertion Delay | 0.95 ns | 0.88 ns | 改善 |
| Clock Buffer Count | 420 | 390 | 减少 |
| Clock Dynamic Power | 1.00 mW | 0.91 mW | 改善 |
| Setup WNS | +0.04 ns | +0.02 ns | 变差但仍为正 |
| Hold WNS | +0.03 ns | +0.01 ns | 变差但仍为正 |
| Max Transition Violations | 0 | 0 | 保持 |

这个例子中 Skew、Insertion Delay 和 Power 都改善了，但 Setup / Hold 裕量变小了。是否接受，必须按项目的 Timing Margin 和 Signoff 目标决定。

#### 13.1 每次优化都要检查

- 所有目标 Skew Group 的 Skew / Min ID / Max ID。
- 所有活动 Corner 的 Clock DRV。
- Setup WNS / TNS 和关键路径。
- Hold WNS / TNS 和最差 Hold Path。
- Clock Buffer / Inverter 数量和面积。
- Clock Dynamic Power 和总功耗。
- Congestion、Route Length 和物理可布线性。

**验收原则** 如果 Skew 变好，但 Hold、Clock Power、Area 或 Congestion 超出项目预算，不能简单判定为优化成功。

### 十四、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l27-11.png | 图 11：真实 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
:::

#### 14.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复 CTS 优化实验使用的 Pre-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 在 CTD 中选择目标 Clock Tree / Skew Group。
- 使用 Unit Delay Mode 检查树结构和分支层级。
- 切换 Insertion Delay Mode，检查最大 / 最小 Sink 路径。
- 点击 Timing 菜单，查看 Setup / Hold Timing 报告。
- 点击 Place 菜单，观察 Buffer / Inverter 的物理分布和拥塞情况。
- 在 Tcl Console 中执行项目批准的 CCOpt 配置与报告命令。

这张空会话截图只用来找菜单入口。在 Clock Tree Debugger 中对比同一分支优化前后的级数和负载。

### 十五、完整 Tcl：Clock Tree 优化实验模板

下面模板用于 Pre-CTS 数据库副本上的受控调优。所有单元名、NDR、Layer、Skew Group 和阈值都必须替换为项目真实配置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# CCOpt Clock Tree Optimization Experiment
# 教学模板：执行前核对本机 man / 项目 Flow
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "cts_opt_exp_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save the original Pre-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/preCTS_baseline.enc"
# 2. Optional: define Trunk / Leaf route types
# Replace NDR and metal layers with the real PDK values.
#
# create_route_type \
#     -name trunk_rule \
#     -non_default_rule CTS_2W2S \
#     -top_preferred_layer M7 \
#     -bottom_preferred_layer M6 \
#     -shield_net VSS
#
# set_ccopt_property route_type -net_type trunk trunk_rule
#
# create_route_type \
#     -name leaf_rule \
#     -non_default_rule CTS_2W1S \
#     -top_preferred_layer M5 \
#     -bottom_preferred_layer M4
#
# set_ccopt_property route_type -net_type leaf leaf_rule
# 3. Configure legal clock cells from the Liberty library
# Replace with real library cell names.
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells \
    {CLKINV_X2 CLKINV_X4 CLKINV_X8}
# 4. Optional: transition targets
# These are examples only, not project signoff values.
# set_ccopt_property -net_type trunk target_max_trans 150ps
# set_ccopt_property -net_type leaf target_max_trans 100ps
# 5. Optional: per-skew-group targets
# Use project-approved values only.
# set_ccopt_property -skew_group clk_core/func target_skew 0.10ns
# set_ccopt_property -skew_group clk_core/func target_insertion_delay 0.80ns
# 6. Useful skew effort
# 配置优化中有用偏斜的使用。
setOptMode -usefulSkewCCOpt standard
# 7. Choose the approved balance mode
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property balance_mode full
# 8. Generate Clock Tree Specification from active SDC / MMMC
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
# 9. Run ONE approved implementation mode
# Full CCOpt:
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# Standalone CTS alternative (do NOT run both):
# ccopt_design -cts
# 10. Post-CTS reports
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold"
# 11. Save the reviewed result
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_optimized.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CCOPT CLOCK TREE OPTIMIZATION FINISHED: $run_id"
```

**执行安全提醒** 脚本中的 NDR、Layer、Buffer 名称和目标值都是占位符。不要原样执行。先核对 PDK、Liberty、SDC、MMMC、项目 Flow，并且只在独立数据库分支中做试验。

**实机对照 ·** 对比优化前后同一分支的库单元和位置，再从报告补齐延迟、偏斜和功耗。

:::fig stage3-project-clock-cell-properties.png | 《04 innovus项目》中的真实 Attribute Editor。①读 Name，定位该单元实例。②读 Cell Type，确认库 Master。③核对位置、方向与状态，结合 Clock Tree 报告判断它在哪条分支上。
63,23
63,35
64,58
:::

:::lab 上机练一遍
1. 恢复 Pre-CTS 数据库，记录 Top Name、Run ID、Innovus 20.10 版本和活动 MMMC Views。
2. 保存 preCTS_baseline.enc。
3. 生成基线 Clock Tree / Skew Group / Setup / Hold 报告（如果已有 CTS 基线，使用对应报告副本）。
4. 选择 Skew 最大的 Skew Group，记录 Min ID、Max ID、Skew 和最差 Sink。
5. 用 CTD 高亮最差 Sink 的 Clock Path，分解 Cell Delay 和 Wire Delay。
6. 确认异常来自 Buffer / Inverter、Wire RC、Sink Load 还是 Skew Group 定义。
7. 检查当前 CTS 可用 Buffer / Inverter Cell 列表和 Liberty 属性。
8. 对照 PDK 检查 Trunk / Leaf NDR、Preferred Layer、Shield Net 和 PG Stripe 资源。
9. 在实验分支中只修改一项主要参数，例如 Buffer Cell List 或 Trunk Route Type。
10. 如果需要，按项目规范设置 target_max_trans、target_skew 或 target_insertion_delay。
11. 检查 Useful Skew Effort 设置，并确认 Setup / Hold 目标。
12. 运行项目批准的 Cluster / Trial / Full CCOpt 流程。
13. 重新生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
14. 比较优化前后 Skew、Insertion Delay、Buffer 数量、Area、Power 和 Congestion。
15. 重新检查所有活动 View 的 Setup / Hold / DRV。
16. 保存优化数据库、完整 Log、配置脚本、报告和关键 CTD 截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 一看到 skew 超标就盲目加 buffer
**现象**：skew 是 120ps，要求 80ps，直接在长分支上加几个 buffer。

**事实**：先要分清是哪种情况：

| 情况 | 特征 | 正确做法 |
|---|---|---|
| **某个分支特别长** | 该分支 latency 明显高于其他 | 加 buffer 分段，或改用更好的层 |
| **整棵树分配不均** | 各分支差异大但都不算长 | 调 target_skew、重跑聚类 |
| **个别 sink 物理太远** | 只有一两个 sink 特别晚 | bound sink 单独处理 |
| **约束本身不合理** | 达标值根本做不到 | 改目标，不是改树 |

**后果**：不分情况就加 buffer，可能越加越糟：树更深、latency 更大、功耗上升，而 skew 还是收不住。

**做法**：先在 Clock Tree Graph 里定位是哪个分支、差多少、为什么差，再决定动哪儿。
:::

:::pitfall 把 target_skew 设得极小，以为能逼工具做好
**现象**：把 target_skew 从 80ps 改成 20ps，希望工具拼命优化。

**事实**：target_skew 是**目标**，不是魔法。设得太小、物理上做不到时，工具会：
- 疯狂插 buffer 试图平衡；
- latency 大幅增加；
- 功耗和面积暴涨；
- 最后还是达不到，或者勉强达到但代价极大。

**后果**：树变得又深又长，功耗超标，而 skew 未必真到 20ps。

**正确认识**：target 要设成**可达且合理**的值。具体数值看项目规范和时钟周期（一般不超过周期的 5%~10%）。
:::

:::pitfall 滥用 useful skew
**现象**：发现 useful skew 能救 setup，于是对所有关键路径都加。

**事实**：useful skew 是「把一个 sink 的时钟挪动，让它的数据路径更容易满足」。但时钟是共享的——**为一个 sink 挪时钟，同一分支上的其他 sink 也跟着挪了**。

**后果**：
- 救了这条路径的 setup，把同组的另一条路径弄违例；
- 累积多次后，时钟树变得严重不均衡；
- hold 可能变差（时钟提前的那个 sink）。

**正确用法**：
1. 只在真正关键、且**同组内没有其他紧约束路径**的地方用；
2. 用 `set_ccopt_property useful_skew_bound` 控制挪动幅度；
3. 用完之后必须复验整组的 setup 和 hold。
:::

:::pitfall 优化后只看 skew，不看 latency 和功耗
**现象**：skew 从 120ps 降到 60ps，觉得大成功，收工。

**事实**：这次优化可能付出了巨大代价：

| 代价 | 怎么查 |
|---|---|
| latency 变长 | 对比优化前后的 insertion delay |
| 功耗上升 | 对比 clock buffer 数量和总功耗 |
| 面积增加 | 对比 clock area |
| 树变深 | 对比 tree level |

**后果**：skew 达标了，但 latency 长了 500ps、buffer 多了 3000 个，整体时序反而更难收敛。

**做法**：优化前后做**四项对比**（skew、latency、buffer 数、面积），确认是「真的变好」而不是「拆东墙补西墙」。
:::


:::quiz
删除时钟中继单元后能直接把它当成初始数据库吗？|不能。原始门控、布线状态、约束与数据路径可能已经改变。正式 A/B 对比从同一个干净检查点开始。
两版时序都通过，怎样公平地比较时钟功耗？|用相同频率、电压、活动条件和统计范围比较，再核对时钟单元与时钟网各占多少，避免把测试条件变化当成优化收益。
只想验证早期树对拥塞的影响，怎样选两组？|两组都关 Pre-CTS Useful Skew，其他条件保持相同，只切换 ECF，再看同一区域的时钟资源、溢出与正式 CTS 后结果。
降 Skew 的三个主要旋钮是什么？|处理真正不平衡的分支（加/换/挪缓冲）、调整 Target Skew、用 Useful Skew 主动分配时间；同时注意别把插入延迟和功耗拉爆。
为什么「换更大驱动的 Buffer」不一定能降 Insertion Delay？|换大驱动能缩短本级延迟，但会增加上一级负载和功耗，可能把延迟转移到前一级，总延迟不一定降。
Target Max Transition 为什么可以给主干和末端设不同目标？|主干扇出大、走高层、对边沿敏感，末端靠近 Sink、负载小。目标不同是为了把资源花在真正卡住的地方。
CCOpt 调优为什么推荐从同一个 Pre-CTS 检查点分别启动 A/B/C 三次试验？|每次只改一个系数、其余条件完全一致，结果差异才能归因到那个系数。
「两版时序都过了」能直接宣布优化成功吗？|不能。还要比功耗、面积、Skew、Insertion Delay 和邻组时序，避免把问题推到别处。
:::

:::check
- 能区分驱动器来源、拆树实验和可复现的重跑
- 能说出三个优化目标及其冲突关系，懂得做取舍
- 能诊断 skew 超标属于「分支太长」「分配不均」「个别 sink 远」还是「约束不合理」
- 会根据诊断结果选加 buffer / 调 target / bound sink / 改目标
- 知道 target_skew 不是越小越好，能说出合理范围
- 能解释 useful skew 的原理与风险，知道用后必须复验
- 会做优化前后的四项对比（skew/latency/buffer/area）
- 能按三步排查 latency 超标
:::

### 十六、启动完整 CCOpt · 三次试验只改一个系数

**先做一个判断。** 如果把系数从 1.5 调到 2.0，所有寄存器的时钟都会变晚吗？不会。这个值给优化器更多延后时钟的空间。是否用得上，要看关键路径、相邻余量和各接收脚的限制。

#### 第一步　分清三个设置

| 要回答的问题 | 传统界面示例 | 如何理解 |
|---|---|---|
| 允许使用 Useful Skew 吗 | `setOptMode -usefulSkew true` | 总开关。打开后，内层设置仍可能限制调度 |
| 优化器投入多少工作 | `setOptMode -usefulSkewCCOpt standard` | 控制 CCOpt 的调节力度。本次固定用 standard |
| 时钟最多能往后调到哪里 | `auto_limit_insertion_delay_factor` | 参与计算自动插入延迟上限。用它做三组对照 |

旧讲义写的是 `setOptMode -usefulskewCTS true`。不同版本、界面和项目封装的选项会变，先查 `man setOptMode`。本课以传统界面 19.11 为例，不把两种写法叠加。完整流程运行 `ccopt_design`，只建树的 `ccopt_design -cts` 是另一条路线。

#### 第二步　算清 Auto Limit 到底限制谁

假设工具初步计算出的全局最大插入延迟为 **400 ps**。忽略更具体的组和接收脚限制，先用“初始最大值 × 系数”估算上限。

:::fig ccopt-auto-limit.svg | 教学示意。三次计算共用 400 ps 的基准。白点标出某个原本 320 ps 的接收脚，条形右端表示示例上限。
:::

| 试验 | 系数 | 简化上限 | 这只脚从 320 ps 到上限还有多少空间 |
|---|---:|---:|---:|
| A | 1.0 | 400 ps | 80 ps |
| B | 1.5 | 600 ps | 280 ps |
| C | 2.0 | 800 ps | 480 ps |

这解释了两个常见疑问。**1.0 仍允许一部分脚往后调**，因为它们原来比最大值早。**1.5 也不代表每只脚各自乘 1.5**。假如这只脚自身窗口只允许晚 40 ps，三组最多也只能用这 40 ps。目标偏斜、各组上限、可用单元和布线还会改变实际结果。

19.11 手册中此全局属性默认值为 1.5。这里的 1.0、1.5、2.0 是实验取点，不能直接命名为 low、medium、high。若要测试优化力度，再做另一组实验，固定系数只改变 `-usefulSkewCCOpt`。可对照 [自动上限说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=495) 和 [力度选项](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=575)。

#### 第三步　给三次运行准备相同的输入

在原始 Pre-CTS 库上留一个只读检查点。用三份独立工作目录，原始网表、摆放、库、RC、SDC、活动视图、时钟树约束、工具版本与运行资源保持一致。每次从这个检查点重新启动，不能把 A 做好的树带进 B。

**可选的压力试验。** 如果原设计余量很大，可另建练习用的约束集。例如只把 HCLK 周期从 1.00 ns 调成 0.95 ns，其他条件不变。同沿单周期路径可用时间先减少 50 ps。也可另做一轮增加 Setup Uncertainty 的试验。不要在 A、B、C 之间换 SDC，也不要把压力约束当成交付约束。

下面只演示如何在独立副本中更新一个模式。先准备好该模式所需的**完整、有序** SDC 清单，包括公共约束、接口、生成时钟和例外。若工程由 viewDefinition 统一加载，优先在副本里修改对应的文件清单并重新初始化，跳过下面这个替换示例。

```tcl
proc loadPracticeSdc {mode files} { ;# 只在练习副本中替换已核准模式的完整约束清单
    if {$mode eq "" || ![llength $files]} {error "先填写模式和完整文件清单"} ;# 空值不允许修改
    if {[lsearch -exact [all_constraint_modes -active] $mode] < 0} {error "模式未激活"} ;# 防止错选模式
    foreach f $files { ;# 逐一检查，保持工程原有读取顺序
        if {![file isfile $f] || ![file readable $f]} {error "无法读取 $f"} ;# 缺文件则停止
    } ;# 所有文件都能读取后再更新
    update_constraint_mode -name $mode -sdc_files $files ;# 重新绑定该模式，可能清除已有交互约束
    report_analysis_views ;# 核对所有相关模式、角和活动视图
    report_clocks ;# 检查 HCLK、FCLK 的周期和生成时钟关系
} ;# 定义过程，不自动改变数据库
# loadPracticeSdc func {common.sdc func_stress.sdc io.sdc} ;# 按工程清单修改后，才在副本中调用一次
```

`set_interactive_constraint_modes` 选择后续交互命令要写入的模式。直接在所有活动模式中 source 一份完整新 SDC，可能叠加旧定义或误改测试模式。更新模式还可能清掉已有交互约束，先把需要保留的设置写入受控脚本，再核对其他模式。[Cadence 对 MMMC 交互约束的说明](https://community.cadence.com/cadence_blogs_8/b/di/posts/how-to-purge-interactive-constraints-in-mmmc-mode)

#### 第四步　启动一轮完整 CCOpt

先确认项目已经加载匹配本轮 SDC 的 Clock Tree Spec、库单元、布线规则和活动 Setup/Hold 视图。若换过 SDC，按工程流程重新生成相关定义。下面各段在同一轮会话内依次使用。先跑 A，下次恢复原库后再把 A 改为 B 或 C。

```tcl
# 三次试验只改一个系数：A/B/C 分别取 1.0/1.5/2.0
set trial A ;# 每次只选一组，其他两组分别从同一个 Pre-CTS 检查点启动
set factor [dict get {A 1.0 B 1.5 C 2.0} $trial] ;# 按组取值，避免手改时把名称和数值配错
set out [file join reports ccopt_$trial] ;# 为本组准备独立报告目录
if {[file exists $out]} {error "本组目录已存在，请换新运行目录"} ;# 避免覆盖上一轮证据
file mkdir $out ;# 创建本轮目录
report_analysis_views ;# 对照预期 Setup 和 Hold 视图清单
report_clocks ;# 核对周期、波形和有效时钟
setOptMode -usefulSkew true ;# 在本例传统界面打开总开关
setOptMode -usefulSkewCCOpt standard ;# 三组固定相同力度，先设置力度再设置上限
puts [get_ccopt_property auto_limit_insertion_delay_factor] ;# 读取本机原值，帮助页不能代替取值
set_ccopt_property auto_limit_insertion_delay_factor $factor ;# 只改变自动上限系数
set actual [get_ccopt_property auto_limit_insertion_delay_factor] ;# 回读配置
if {![string is double -strict $actual] || $actual != $factor} {error "上限系数未生效"} ;# 取值异常先排查
puts [list $trial $actual $out] ;# 让日志能对应到试验编号和目录
ccopt_design -check_prerequisites ;# 检查时钟树配置并人工审核警告
```

看到预检通过后再执行下一段。观察程序是否真正进入时钟树综合，关注实际使用的视图、目标、跳过步骤的原因和运行耗时。讲义提到的约 20 分钟只适用于当时的设计和机器。

```tcl
# 跑完整 CCOpt 并保存本轮结果，方便按相同端点复查
ccopt_design ;# 执行本轮完整 CCOpt，保留本次运行日志
saveDesign [file join $out post_ccopt.enc] ;# 保存本轮建树结果，便于复查相同端点
report_ccopt_clock_trees -file [file join $out trees.rpt] ;# 检查树结构、驱动数量和电气约束
report_ccopt_skew_groups -summary -file [file join $out groups.rpt] ;# 记录各组实际延迟和偏斜
report_ccopt_worst_chain -file [file join $out chain.rpt] ;# 保存当前最差链，与原来的链分别对照
timeDesign -postCTS -expandedViews -outDir [file join $out setup] ;# 对照本轮各视图的建立检查
timeDesign -postCTS -hold -expandedViews -outDir [file join $out hold] ;# 单独保存保持检查，尚未执行修复
```

**交付练习。** 每个目录保存配置、日志、数据库和报告，另记运行时间、时钟单元面积、功耗估算条件以及未通过项目。先去[第 30 课读阶段 Summary 和 Hold 报告](/lesson/03-59-innovus-lesson28/#topic-5)，再到[第 31 课对照原链、当前最差链和 CTD](/lesson/03-60-innovus-lesson29/#topic-9)。
