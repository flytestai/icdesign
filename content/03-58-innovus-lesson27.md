---
id: 03-58-innovus-lesson27
no: 59
stage: 3
title: 第 29 课时｜Clock Tree 优化：降低 Skew 与 Clock Power
en: Lesson 27: Clock Tree Optimization
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课学会看 Clock Tree 报告，本课把数字变成动作。重点是 latency 超标的诊断流程：先找最长路径看有无兜圈、再看分段 net/cell delay、最后查是不是 buffer 插太多；并给出 bound sink 调 latency、clock balance group 对齐多时钟、clone ICG 缩短 delay 三条命令。
---

## 第 29 课时｜Clock Tree 优化：降低 Skew 与 Clock Power {#l29}

:::goal 能说出 clock tree 优化的三个目标（降 skew、降 latency、降功耗）以及它们的冲突关系；能诊断 skew 是「某个分支太长」还是「整棵树分配不均」，两条路的修法完全不同；能用 bound sink 调整单个 sink 的延迟，并知道什么情况下该用；能写出 latency 超标的三步排查流程；能解释 useful skew 的原理，以及它的风险边界（不能滥用）；能判断一次优化是否真的更好（不只看 skew，还要看 latency 和功耗）。
:::
:::scene 报告读懂了，知道哪里不好，现在要动手改。但 clock tree 优化有个根本矛盾：**降 skew、降 latency、降功耗，这三件事互相打架**。想 skew 小就要多插 buffer 做平衡（功耗上升）；想 latency 短就要少插 buffer（可能平衡不好）。这一课讲怎么在这三个目标之间做取舍，以及具体怎么动手。
:::

### 一、Clock Tree 优化的三个目标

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
report_ccopt_clock_trees \
    -file reports/before_clock_trees.rpt
# 各 Skew Group 的 Insertion Delay / Skew
report_ccopt_skew_groups \
    -file reports/before_skew_groups.rpt
# Setup / Hold
timeDesign -postCTS \
    -outDir reports/before_setup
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

Skew 表示同一个 Skew Group 内不同 Sink 的时钟到达时间差。优化时要先确认比较对象正确。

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
| DRV | `report_ccopt_clock_tree` | transition / cap / fanout 是否超标 |
| Latency | `report_clock_timing -type latency` | 实际 vs target |
| Setup / Hold | `report_timing` | 时序是否收敛 |

**4.6 Latency 两种偏差，判断方向完全相反**

```tcl
# 报指定时钟的 latency 分布，看各 sink 的到达时间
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
set_clock_balance_points -clock [get_clocks CLK] \
    -delay -200 \
    -balance_points [get_pins U2/CLK]
```

**这个命令解决什么问题** 当某个 sink 物理上离时钟源特别远，工具会为了平衡它把整棵树都拉长。用 bound 的方式单独处理这个 sink，可以避免「一棵树被一个远端拖累」。

**方法二：多个时钟做平**

```tcl
# 把有逻辑关联的几个时钟放一组，让它们的 latency 互相对齐
create_clock_balance_group -objects {clk1 clk2 clk3} -name balance_group1
```

**用途** 当多个时钟之间有逻辑关联（比如 clk1 发出的数据被 clk2 采样），它们的 latency 需要对齐，否则跨时钟域路径的时序对不上。

**方法三：clone ICG 来缩短 delay**

```tcl
# 允许 CTS 通过 clone clock gate 来缩短 delay
set_ccopt_property clustering_clone_cells_to_reduce_balancing_conflicts true
```

**原理** 一个 ICG 驱动太多负载，导致它所在的路径特别慢。复制一个 ICG 分走一半负载，这条路径就快了。

**4.9 时钟频率与周期的换算（基础但常考）**

```text
频率 = 1 / 周期
```

**单位换算**（这里最容易错）：

```text
1 s   = 10^9 ps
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

**4.10 获取 sink 信息：三个常用查询**

```tcl
# 得到所有 clock tree 的名字
get_ccopt_clock_trees *

# 得到 HCLK 这棵树的所有 sink
get_ccopt_clock_tree_sinks * -in_clock_tree HCLK

# 数一下 test_clk 有几个 sink
llength [get_ccopt_clock_tree_sinks * -in_clock_trees test_clk]
```

| 命令 | 用途 |
|---|---|
| `get_ccopt_clock_trees *` | 确认工具有几棵树、都叫什么名 |
| `get_ccopt_clock_tree_sinks` | 看某棵树下挂了哪些 sink |
| `llength` + 上面 | **数 sink 数量**（评估树规模） |

**为什么数 sink 数量有用** sink 数量直接决定树规模。sink 越多，树越大，latency 和 skew 越难控。**做 CTS 前先数一遍，能预判难度。**

**组合成一个脚本（文档提到的练习）**

```tcl
# 自动统计每个 clock 的 sink 数量
foreach clk [get_ccopt_clock_trees *] {
    set n [llength [get_ccopt_clock_tree_sinks * -in_clock_tree $clk]]
    echo "$clk is $n sinks"
}
```

**输出效果**：

```text
my_clk   is 1520 sinks
div_clk  is 340 sinks
test_clk is 880 sinks
```

**为什么要写成脚本** 时钟多了手查很慢，而且**每次改设计都要重查**。写成脚本 `source` 一下就出结果。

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
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
```

#### 5.2 配置允许使用的 Inverter

```tcl
# 示例：替换成项目 Liberty 中真实的 Clock Inverter
set_ccopt_property inverter_cells \
    {CLKINV_X2 CLKINV_X4 CLKINV_X8}
```

#### 5.3 是否优先使用 Inverter？

```tcl
# 仅在库表征和项目验证支持时考虑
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
create_route_type \
    -name trunk_rule \
    -non_default_rule CTS_2W2S \
    -top_preferred_layer M7 \
    -bottom_preferred_layer M6 \
    -shield_net VSS
# 将 Trunk Clock Nets 绑定到该 Route Type
set_ccopt_property \
    -net_type trunk route_type trunk_rule
```

#### 6.2 定义 Leaf Route Type

```tcl
# 教学示例：使用另一套 NDR 和金属层
create_route_type \
    -name leaf_rule \
    -non_default_rule CTS_2W1S \
    -top_preferred_layer M5 \
    -bottom_preferred_layer M4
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
set_ccopt_property \
    -net_type trunk target_max_trans 150ps
# Leaf 目标 100ps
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
set_ccopt_property \
    -skew_group clk_core/func \
    target_skew 0.10ns
```

全局 target_skew 作用于 Primary CTS Delay Corner；也可以按 Skew Group 和 Delay Corner 设置。完整 CCOpt 中，Skew Target 还会与 Useful Skew 约束一起影响调度。

#### 8.2 设置 Insertion Delay Target

```tcl
# 示例：按项目目标设置某组 Insertion Delay
# 0.80ns 是教学占位值
set_ccopt_property \
    -skew_group clk_core/func \
    target_insertion_delay 0.80ns
```

数值目标下，CTS 会尝试让最长时钟路径不超过 Target 加半个 Skew Target，最短路径不低于 Target 减半个 Skew Target。

#### 8.3 为什么 auto 有时会帮助降低 Clock Power？

Cadence 文档说明，target_insertion_delay = auto 时，工具可以把最小 Clustered Insertion Delay 轻微提高（约 5%），以促进 Clock Tree Power Reduction。也就是说，Insertion Delay 不一定越小越好。

**重点** 不要为了追求更小 Insertion Delay 而强行把 Target 设得过低。过度追求低延迟可能导致更大 Buffer、更高功耗和更多布线资源消耗。

### 九、Useful Skew：让时钟到达时间帮助关键数据路径

:::fig stage3-l27-6.png | 图 6：适当调整 Launch / Capture Clock Arrival，可以把时间裕量转移给关键数据路径。
:::

传统 Global Skew Balancing 尝试让同组 Sink 的时钟到达时间尽量一致。Useful Skew 则根据数据路径的 Setup / Hold Slack，调整 Launch 和 Capture Clock Arrival，使关键路径获得更有利的时序预算。

#### 9.1 一个简单例子

假设 F1 到 F2 的数据路径比较长，Setup Slack 为 -100 ps。

- 适当提前 Launch Clock，可能让数据更早出发。
- 适当延后 Capture Clock，可能让接收端获得更多 Setup 时间。
- 但同样的调整可能让相邻路径的 Hold 变差。

#### 9.2 设置 Useful Skew 努力等级

```tcl
# 标准 Useful Skew
setOptMode -usefulSkewCCOpt standard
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

Cadence 建议使用 extreme 前先确保 Ideal Mode Timing 质量较好，并考虑 Early Clock Flow。<Cite ref='turn221153view1'/>

**重要提醒** Useful Skew 不是单纯把某个时钟故意延迟。所有调整都受每个 Sink 的 Delay Window、Setup / Hold、Skew Group 和 Insertion Delay 约束限制。

### 十、Useful Skew 的 Delay Window：为什么不能任意移动时钟？

:::fig stage3-l27-7.png | 图 7：每个 Sink 都有允许的最小 / 最大到达时间窗口。
:::

CCOpt 会根据时序需求、Skew 约束、Insertion Delay 限制和物理约束，为每个 Sink 计算 Delay Constraint Window。

- Sink 已经接近最早到达边界时，不能再随意提前。
- Sink 已经接近最晚到达边界时，不能再随意延后。
- 如果 Launch / Capture 两端都被窗口限制，Useful Skew 可能无法修复负 Slack。
- 这时需要继续优化 Data Path，或重新检查约束 / 物理实现。

Cadence 文档还说明，Useful Skew 只有在 Delay Window 允许时才能发生；工具通常会在数据路径优化难以继续时再利用时钟偏斜调度。

#### 10.1 限制 Late Useful Skew 的增加量

```tcl
# 默认 auto_limit_insertion_delay_factor 为 1.5
# 示例：将允许的最大 Insertion Delay 增长比例收紧到 1.2
set_ccopt_property auto_limit_insertion_delay_factor 1.2
```

默认 1.5 表示 Useful Skew 调度允许 Sink Insertion Delay 相对初始最大值增加到约 1.5 倍；设置 1.2 是更严格的教学示例。不要未经分析就修改这个限制。

**注意** 如果把 Useful Skew 限制得过紧，可能限制工具改善 Setup 的空间；如果过松，可能让某些 Sink 的 Insertion Delay 明显增加。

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

### 十三、优化前后 QoR 对比：不能只看 Skew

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

:::fig stage3-l27-11.png | 图 11：你提供的真实 Innovus 20.10 主界面截图，标注 Clock / Timing / Place 菜单。原始状态显示 Not in Memory。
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

你提供的真实截图没有载入设计，也没有展开 Clock / Timing 下拉菜单。因此本课只标注真实菜单位置，不伪造实际 Clock Tree Debugger 或真实优化结果。

### 十五、完整 Tcl：Clock Tree 优化实验模板

下面模板用于 Pre-CTS 数据库副本上的受控调优。所有单元名、NDR、Layer、Skew Group 和阈值都必须替换为项目真实配置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# CCOpt Clock Tree Optimization Experiment
# 教学模板：执行前核对本机 man / 项目 Flow
# =========================================================
set run_id "cts_opt_exp_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save the original Pre-CTS database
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
set_ccopt_property buffer_cells \
    {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8}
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
setOptMode -usefulSkewCCOpt standard
# 7. Choose the approved balance mode
set_ccopt_property balance_mode full
# 8. Generate Clock Tree Specification from active SDC / MMMC
create_ccopt_clock_tree_spec
# 9. Run ONE approved implementation mode
# Full CCOpt:
ccopt_design
# Standalone CTS alternative (do NOT run both):
# ccopt_design -cts
# 10. Post-CTS reports
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
timeDesign -postCTS \
    -outDir "$rpt_dir/setup"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold"
# 11. Save the reviewed result
saveDesign "$chk_dir/postCTS_optimized.enc"
puts "CCOPT CLOCK TREE OPTIMIZATION FINISHED: $run_id"
```

**执行安全提醒** 脚本中的 NDR、Layer、Buffer 名称和目标值都是占位符。不要原样执行。先核对 PDK、Liberty、SDC、MMMC、项目 Flow，并且只在独立数据库分支中做试验。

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
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Clock Tree 优化的三个主要目标是什么？ | 降低 Skew、控制 Insertion Delay、降低 Clock Power |
| 2 | 为什么不能只看 Skew？ | 还要检查 Setup / Hold、DRV、Area、Power 和 Congestion |
| 3 | Insertion Delay 主要由哪些部分组成？ | Clock Cell Delay 和 Clock Net Wire Delay |
| 4 | 为什么 Buffer 不是越大越好？ | 面积、输入电容、功耗和 EM 风险可能增加 |
| 5 | 为什么 40nm 不能直接假设 Inverter 一定比 Buffer 好？ | 旧工艺中 Buffer 可能更有效率，需看实际库和设计目标 |
| 6 | Trunk 和 Leaf 的 Route Type 为什么可以不同？ | 两者的长度、负载、Sink 资源和 SI 需求不同 |
| 7 | target_max_trans 过紧可能造成什么问题？ | 插入更多 Buffer、面积和功耗增加、局部拥塞 |
| 8 | target_insertion_delay = auto 有什么特点？ | 允许最小 Clustered ID 轻微上调约 5%，有助于 Clock Power Reduction |
| 9 | Useful Skew 的目的是什么？ | 利用 Launch / Capture Clock Arrival 调整数据路径时序预算 |
| 10 | Useful Skew 为什么必须同时检查 Hold？ | 有利于 Setup 的时钟移动可能让其他路径 Hold 变差 |
| 11 | Delay Window 的作用是什么？ | 限制每个 Sink 可以提前或延后的时钟到达范围 |
| 12 | CCOpt 的 cluster / trial / full 有什么区别？ | 聚类缓冲、虚拟试验平衡、完整实现优化 |
| 13 | 为什么调优时每次只改一个主要变量？ | 方便判断 QoR 改善或退化的真正原因 |
| 14 | 怎样判断 Clock Tree 优化成功？ | 全部相关 View 的 Timing / DRV 满足项目目标，PPA 和物理资源在预算内 |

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
clock tree 优化的三个目标是什么？它们为什么互相冲突？| 降 skew（更整齐）、降 latency（更快）、降功耗（更省）。冲突在于：降 skew 要多插 buffer 做平衡，功耗和 latency 都上升；降 latency 要少插 buffer，平衡就做不好。
skew 超标时，怎么判断是「分支太长」还是「分配不均」？| 看 Clock Tree Graph 和 latency 报告：如果某个分支的 latency 明显高于其他（比如别人 800ps 它 1200ps），是分支太长，修法是分段加 buffer 或换层；如果各分支差异大但都不长，是分配不均，要调 target_skew 或重跑聚类。
bound sink 适合什么场景？用它的好处是什么？| 适合个别 sink 物理距离特别远的情况。好处是单独处理这个 sink，不让它拖累整棵树——否则工具为了平衡它，会把整棵树都拉长。
为什么不建议把 target_skew 设得极小？| 因为设得太小物理上做不到，工具会疯狂插 buffer、latency 暴增、功耗面积暴涨，最后还是达不到。target 应该是可达且合理的值（一般不超过时钟周期的 5%~10%）。
useful skew 的原理是什么？为什么不能滥用？| 原理是故意挪动某个 sink 的时钟，让它的数据路径更容易满足时序。不能滥用是因为时钟是共享的——为一个 sink 挪时钟，同分支的其他 sink 也跟着挪，可能把别人的 setup 或 hold 弄坏。
优化后应该对比哪几项确认「真的变好」？| skew（是否真的降了）、latency（有没有变长）、buffer 数量（功耗代价）、clock area（面积代价）。四项一起看，避免拆东墙补西墙。
latency 超标时的三步排查是什么？| 第一步找最长路径，看是否兜圈或物理距离太远；第二步看分段报告，判断是 net delay 大（线长）还是 cell delay 大（级数多）；第三步检查是否 buffer 插太多（约束过严导致）。
:::

:::check
- 能说出三个优化目标及其冲突关系，懂得做取舍
- 能诊断 skew 超标属于「分支太长」「分配不均」「个别 sink 远」还是「约束不合理」
- 会根据诊断结果选加 buffer / 调 target / bound sink / 改目标
- 知道 target_skew 不是越小越好，能说出合理范围
- 能解释 useful skew 的原理与风险，知道用后必须复验
- 会做优化前后的四项对比（skew/latency/buffer/area）
- 能按三步排查 latency 超标
:::

### 十七、本课总结与下一课

- 能够从报告和 CTD 定位造成 Skew 过大的分支。
- 能够区分 Cell Delay 和 Wire Delay 对 Insertion Delay 的贡献。
- 理解 Buffer / Inverter 的驱动能力、面积、功耗和跨 Corner 权衡。
- 掌握 Trunk / Leaf Route Type 与 NDR 的配置思路。
- 理解 target_max_trans、target_skew 和 target_insertion_delay 的作用。
- 理解 Useful Skew 和 Delay Window 的关系。
- 知道为什么 Insertion Delay 不是越小越好。
- 能够综合比较 Clock Tree 的 Timing、DRV、Area、Power 和 Congestion。
- 建立可复现、可回滚的 CCOpt 调优实验流程。

下一课：CTS 第 12 / 14 课时 第二十八讲：CTS 完整验收与 Post-CTS 时序收敛实战。重点学习如何对所有 Clock Tree、Skew Group、MMMC View、Setup / Hold、Clock DRV 和物理资源做最终检查，并形成进入 Route 阶段的交接报告。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Clock Tree Synthesis：Overview、Configuration and Method、Route Types、Library Cells、Transition Target、Skew Target，pp. 481–496。

2. Cadence Innovus User Guide, Product Version 19.11，CCOpt Properties：route_type、target_insertion_delay、target_max_trans、target_skew，pp. 1452–1466。

3. Cadence Innovus User Guide, Product Version 19.11，Clock Tree Synthesis：Graph-Based CTS、Useful Skew、Delay Constraint Windows，pp. 497–510。

4. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology，课程包含 Useful Skew 与传统 Skew Balance 的比较、Route Type、CTS Cells、CTD 调试和 QoR 分析。

5. Cadence Innovus Implementation System Datasheet：CCOpt 同时考虑时钟树、数据路径、OCV 和 PPA 的优化能力。

版本说明：用户实际软件为 Innovus 20.10。本课命令和属性主要依据公开的 Innovus 19.11 Legacy Tcl 文档；不同 20.10 补丁、项目 UI 模式、SDC / MMMC、PDK 和库文件可能存在差异，执行前请用本机 man set_ccopt_property、man get_ccopt_property、man create_route_type、man setOptMode、man ccopt_design 核对。

所有 Clock Skew、Insertion Delay、Buffer 数量、Power 和 Corner 数值均为虚构教学示例，不代表用户真实设计。正式优化目标必须使用项目 CTS / Timing / PPA 预算。
:::interview 面试题 · Clock Tree 优化
?clock tree 优化的三个目标是什么？为什么互相冲突？| 降 skew（更整齐）、降 latency（更快）、降功耗（更省）。冲突在于：降 skew 要多插 buffer 做平衡，功耗和 latency 都上升；降 latency 要少插 buffer，平衡就做不好。| 追问：实际怎么取舍？答：按项目规范达标即可，不是越小越好，通常不超过时钟周期的 5%~10%。
skew 超标时，怎么判断是「分支太长」还是「分配不均」？| 看 Clock Tree Graph 和 latency 报告：某分支 latency 明显高于其他（别人 800ps 它 1200ps）是分支太长，修法是分段加 buffer 或换层；各分支差异大但都不长是分配不均，要调 target 或重跑聚类。| 追问：如果不诊断就加 buffer 会怎样？答：树更深、latency 更大、功耗上升，而 skew 还是收不住。
bound sink 适合什么场景？好处是什么？| 适合个别 sink 物理距离特别远的情况。好处是单独处理这个 sink，不让它拖累整棵树——否则工具为平衡它会把整棵树拉长。| 追问：用什么命令？答：set_clock_balance_points，正数做长、负数做短。
为什么不建议把 target_skew 设得极小？| 设得太小物理上做不到时，工具会疯狂插 buffer、latency 暴增、功耗面积暴涨，最后还是达不到。target 应该是可达且合理的值。| 追问：设太小还有什么副作用？答：树太深导致 skew 反而更难收敛。
useful skew 的原理是什么？为什么不能滥用？| 故意挪动某个 sink 的时钟让它的数据路径更容易满足时序。不能滥用是因为时钟共享——挪一个 sink，同分支其他 sink 也跟着挪，可能把别人的 setup 或 hold 弄坏。| 追问：怎么控制风险？答：只在关键少数路径用，用 useful_skew_bound 限制幅度，用完复验整组。
:::
