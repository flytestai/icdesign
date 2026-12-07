---
id: 03-41-innovus-lesson10
no: 43
stage: 3
title: 第 11 课时｜Floorplan：Pin Access、宏通道与早期拥塞预检
en: Floorplan Routability and Pin-access Precheck
hours: 1
tags: [Innovus, Floorplan, Pin Access, Macro Channel, Congestion]
summary: 在同一宏通道对比轨道需求、可用容量和 Pin 接入，看懂早期拥塞报告并挑出下一阶段可用的版本。
---

## 第 11 课时｜Floorplan：Pin Access、宏通道与早期拥塞预检 {#l11}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：从第 10 课选定的 Region 版本派生两个候选，检查同一个宏通道 `CH-01`。
- 交付：一张局部 A/B 对照表、一只宏 Pin 的候选 Via 记录、继续试验或保留底稿的决定。
- [下载实训包和记录表](/downloads/stage3-innovus-lab.zip) · [各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::goal 会用一个局部数字判断通道是否缺轨道，并能追到一只 Pin 为什么接不出去。
:::

:::scene 第 10 课的输出组已经放入东侧 Region。现在把另一只 SRAM 宏轻微移开，宏间中段明显变宽，右边出口的 Pin 却找不到合法 Via。你要决定这次移动能不能保留。
:::

### 一、用三个问题区分几何、拥塞和接入

| 问题 | 检查 | 证据 |
|---|---|---|
| 宏之间看起来宽不宽？ | 量可用净宽，标出 Macro、Halo 和预留 | µm、BBox 和限制对象 |
| 这一段的线能不能一起通过？ | 在相同范围比较分层布线需求与有效容量 | 同一 GCell 边、同方向的需求与容量 |
| 这一只 Pin 能不能真正接出去？ | 看 Pin 图形、轨道、Via、相邻层与后续路径 | 目标 Pin 的合法接入候选 |

:::term GCell | 全局布线网格
布线器按网格统计跨过边界的需求和有效容量。同一片区域还要区分水平和垂直方向。
:::

:::term Overflow | 溢出
在同一个统计对象上，需求超过容量的部分。例如需要 22 条、容量 16 条，这一处溢出 6 条。
:::

:::term Pin Access | 管脚接入
从指定 Pin 找到符合工艺规则的实际连接走法。包括 Pin 形状所覆盖的轨道、可用的 Via 和邻层出口。
:::

如果某层估计有 24 条轨道，Macro 阻挡了 5 条，供电预留挡住 4 条，其中 1 条重合，则可用约 `24 − (5 + 4 − 1) = 16` 条。这是训练用的简化算式。工具的有效容量还可能考虑切换层、NDR（非默认布线规则）或其他设置。以项目报告为准。

### 二、在 Innovus 里把同一个位置查三遍

**步骤 1 · 固定观察窗口。** 在 A 版放大两个 SRAM 宏之间的通道，把入口、中段和出口记为 `CH-01-IN`、`CH-01-MID`、`CH-01-OUT`。另加受影响的邻窗 `CH-02`。写下 BBox、关注层和方向，B 版仍量这些坐标。

:::fig innovus-doc-26.png | 真实 Innovus 版图。①找当前布局视图。②辨认两个 Macro 之间的窄区。③沿通道追到出口并记录实际坐标。
28,13
59,48
70,31
:::

**步骤 2 · 跑试摆和早期全局布线。** 在独立副本里按项目设置完成试摆，再运行 Early Global Route（EGR）。打开 Congestion 显示，固定统计层、方向、网格和色阶。先看中段，再查入口、出口和邻窗。报告摘要提供总体趋势，局部判断回到标记、分层读数和窗口数据。 [Cadence Innovus 19.11 · Early Global Route](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1004)

:::fig innovus-doc-05.png | 真实 Innovus 显示控制。①打开 All Colors。②在当前版本找到 Overlay 或拥塞显示。③回到相同窗口观察层和方向。
39,11
46,55
94,55
:::

:::fig stage3-lab-cadence-congestion-values.png | Cadence 文档中的真实拥塞读数。①先看色阶。②V=51/50 表示纵向需求 51、容量 50；H=26/26 表示横向刚好满足。③V=52/50 的位置还多缺一条轨道。
22,36
79,31
79,71
:::

**步骤 3 · 抽查出口的一只 Pin。** 回到 `CH-01-OUT`，点选第 9 课标记的那类宏 Pin。只显示相关金属与 Cut（过孔切孔）层。沿候选轨道找 Via 位置，查看上下层的金属包围、相邻 Via 间距和障碍。最后记录候选数和被排除的原因。

:::fig innovus-doc-12.png | 真实 Innovus 局部放大图。①找到目标端点。②检查端点边的通行空间，再对照当前层、相邻层与 Pin 属性。
53,57
38,75
:::

:::fig innovus-doc-30.png | 真实 Innovus 局部金属图。①观察宏边几何。②放大潜在换层点。③查对象属性，确认实际层、网和附近障碍。
31,31
28,66
58,76
:::

**步骤 4 · 只改一件事。** 从 A 的底稿另开 B 版，只改变 `u_sram2` 的位置。保持宏朝向、IO、Region、PG 预留、试摆和层设置一致。跑同一流程，把两份报告分开存并用相同显示条件截图。

:::fig innovus-doc-27.png | 真实 Innovus 命令窗口。①确认执行的是拥塞查询。②读取报告的总体与方向分项，再回版图定位窗口。
30,14
35,59
:::

### 三、读一份报告决定要不要回退

以下是同一案例的教学数据。初筛量得 A 和 B 的通道净宽分别为 4.8 µm、6.7 µm。接下来核对局部证据：

| 对照项 | A 版 | B 版 | 解读 |
|---|---:|---:|---|
| `CH-01-MID`，M3 横向需求/容量 | 22/16 | 22/24 | 中段溢出从 6 降到 0 |
| `CH-02`，M3 横向需求/容量 | 14/16 | 19/16 | 邻窗新出现 3 条溢出 |
| `CH-01-OUT`，目标 Pin 合法 Via 候选 | 1 | 0 | 目标 Pin 在 B 版没有合法出口 |

**决定：B 版回退。** A 版仍有中段问题，保留为可恢复的比较基线。回到 A 后只改变 `u_sram2` 的移动方向，立一个 C 版：题设示例中，中段 20/20、邻窗 15/16、目标 Pin 有 2 个候选。C 的这三项支持进入第 12 课综合验收。实际项目还要补齐入口、其余层和下游要求。

### 四、Tcl 把 A、B、C 的预检结果分开存

以下用于支持这些 Legacy 命令的 Innovus 会话。先加载已试摆的候选副本并确认 EGR 设置。本机帮助和项目脚本决定具体命令选项。新的报告目录要求先不存在，以免覆盖另一轮运行。

```tcl
# 已加载 A 版试摆副本时运行，以相同项目设置另开会话运行 B 或 C。
set variant A ;# 改为本次实际候选的标识。
set top [dbGet top.name] ;# 记录报告来自哪个顶层设计。
if {$top eq "" || $top eq "0x0"} {error "Load the trial placement first"} ;# 没有载入设计就停止。
set dir [file join reports l11 $variant] ;# 给每一版单独生成目录。
if {[file exists $dir]} {error "Use a new report directory: $dir"} ;# 保留已归档的运行结果。
file mkdir $dir ;# 建立当前候选的报告目录。
earlyGlobalRoute ;# 在试摆副本中产生用于早期评估的数据。
set rpt [file join $dir congestion.rpt] ;# 指定总体拥塞报告文件名。
redirect -tee $rpt {reportCongestion -overflow} ;# 将本轮拥塞分项写入报告。
puts "Top=$top Variant=$variant Report=$rpt" ;# 为局部截图和目录建立可追溯的关联。
```

:::fold 进阶 · 三种常见根因及后续回归
- **容量少了**。同坐标、同层和同方向下，需求没变但有效轨道减少，先查 Macro OBS、PG 预留、指定层阻挡，按并集避免重复扣除。
- **需求多了**。核对第 10 课的成员分布、接口方向和出线层。工具给的拥塞率要按 GCell 边或汇总范围解释，不能直接当成轨道条数。
- **Pin 个别接不出**。可能是 Via 包围、Cut 间距、Pin 形状、邻网或障碍。列出被淘汰的候选及理由，用实际 PDK 规则判断。
- EGR 用作估算。第 16 课在 PG 实际建成后重看同一窗口，第 38 课可把详细布线 Marker 对回 `CH-01-OUT`。 [Cadence Innovus · EGR 分析](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1004)
- 结合 `leon` 第 03 段第 23–57 行，看看宏边框如何换算成 PG 阻挡区域，再查哪些层和轨道受到影响。 [打开 leon PowerPlan 逐行注释](/lesson/03-01-innovus-plan/#leon-powerplan)
:::

:::pitfall 看见中段转绿就接受 B 版
先对齐 A/B 色阶与窗口，再检查入口、出口和邻窗。若目标 Pin 的候选归零，要保留失败记录并回到基线继续试。
:::

:::lab 在记录表给出保留或回退意见
填入口、中段、出口和邻窗的 BBox，写清层和方向。这一课至少对比一个 GCell 读数，抽查一只宏 Pin，列出两版唯一的改动和第 12 课复验项。
:::

:::quiz
报告显示 H=22/16，这一方向溢出多少？|22 减 16 等于 6，前提是比较同一统计边与方向。
中段溢出归零但 Pin 合法 Via 为零，怎么办？|暂不接受该候选，保存 Pin 位置与失败原因，从基线做另一项局部试验。
A/B 报告口径至少应锁定哪几项？|固定观察坐标、层、方向、网格、PG 预留和 EGR 设置。
为什么要复查邻窗？|挪宏后需求或容量的变化可能把风险转移到通道的另一侧。
:::

:::check
- 会读需求/容量与水平、垂直分项。
- 能用明确层和坐标解释一只 Pin 的接入风险。
- 能在同一基线上选版本，并把未通过的证据交给验收人。
:::

[进入第 12 课 · 验收并交接 Floorplan](/lesson/03-42-innovus-lesson11/#l12)

### 五、Pin Placement 的完整方法论

前四节教会了「查三遍、读报告」。这一节把 Pin 摆放的完整知识补齐——pin 位置是 floorplan 定格后最难返工的部分之一，layout 完成前多想一步，route 阶段少熬三个夜。

#### 5.1 Pin 摆放的四个决定因素

| 因素 | 影响什么 | 决策依据 |
|---|---|---|
| 方向（哪条边） | 与邻居的连接距离、通道压力 | 看数据流向：接口 Pin 朝互联方向、PG Pin 朝电源方向 |
| 密度（每条边多少只） | pin access 难度、引出通道容量 | 按邻居通道的 Track 容量反推，宁少勿密 |
| 层次（从哪层金属出） | pin access 的自由度 | 信号 Pin 尽量 M2/M3 起（Track 密、换层灵活） |
| 顺序（边上怎么排） | 与功能总线的对齐 | 按总线位序排，避免交叉绕线 |

40nm 项目的纪律：**摆 Pin 不是按 die 边均匀撒**，而是跟着「数据从哪来、到哪去」走。一个 300 Pin 的块，60% 的 Pin 集中在与互联相邻的一条边上是常态。

#### 5.2 place_pins 的模式与参数

Innovus 的 Pin 摆放有 GUI（Pin Planning 窗口）与脚本两条路，核心参数一致：

```tcl
# 把块级信号 Pin 摆到指定边的可用 Track 交叉点
place_pins -hor_layers M3 -ver_layers M2 \
  -random_length 50 \
  -min_distance 2 -min_spacing 1.2 \
  -pins [get_ports {u_top/d_*}]

# 只摆某一条边（用 IO 约束文件更精确）
# io 文件语法：每行一只 Pin 的 side / offset / layer
```

| 参数 | 作用 | 40nm 项目经验值 |
|---|---|---|
| -hor_layers / -ver_layers | 水平/垂直 Pin 用哪层金属 | 水平 M3、垂直 M2（与 Track 方向匹配） |
| -min_distance | Pin 之间的最小间隔（μm） | ≥ 2×Pin 宽度，避免引出线打架 |
| -min_spacing | 同名总线 Pin 的间距 | 按 Track pitch 取整，保持等间距 |
| -random_length | 允许工具随机化摆放的长度范围 | 小值保序，大值优化拥塞 |

**执行风险**：`place_pins` 会移动**所有**被指定 Pin——已经和 top 协商好位置的关键 Pin 必须先加约束锁定（`createIoConstraint`），否则一轮 place_pins 会把谈判成果全部抹掉。标准顺序：先锁定谈判 Pin → 再批量摆剩余 Pin → 最后跑审计比对锁定 Pin 是否位移。

#### 5.3 IO 约束文件：把「谈判成果」固化

与 top 或封装的 Pin 位置协议，要用文件固化而不是口头记忆：

```
# io constraint 示例（每行一只 Pin）
u_top/clk      W  120.0 M3
u_top/rst_n    W  122.5 M3
u_top/d_bus[0] E  200.0 M2
u_top/d_bus[1] E  201.0 M2
```

文件三要素：**side（N/E/S/W）、offset（该边起点算起的距离）、layer**。第 12 课交接时这份文件与数据库一起交付，top 集成方按它核对接口。修改必须走版本记录——改一只 Pin 的位置，就是改一次与邻居的接口协议。

### 六、Pin Access 的深层原理

#### 6.1 什么叫 pin access 好/坏

Pin Access 指**从宏或单元的 Pin 向外引线时，第一步布线的自由度**。一只 access 好的 Pin，至少有一条干净路径从 Pin 落到 Track 网格；access 差的 Pin，第一步就要绕行或跨层，通道一紧就接不通。

判断一只 Pin 的 access 质量，看三点：

1. **落点**：Pin 形状是否落在 Track 交叉点附近（第 9 课 6.3 节的检查）；
2. **朝向**：Pin 金属形状的引出方向是否朝向可用通道（朝 Macro 内部的 Pin 是死 Pin）；
3. **拥挤度**：Pin 周围一圈（半 pitch 内）还有几只邻居 Pin——越挤，引出的次序冲突越多。

#### 6.2 pin access 的验证手段

| 手段 | 时机 | 看什么 |
|---|---|---|
| trial route（试探布线） | floorplan 摆完 Pin 后 | 抽样宏 Pin 的连接成功率 |
| Innovus pin access 分析 | place 前 | 每只 Pin 的 access 等级报告 |
| 宏 Pin 密度审计 | 摆 Pin 时 | 每条宏边的 Pin 只数 vs 通道容量 |
| route 后的 open 报告 | route 收尾 | 残余 open 是否集中在个别宏 |

**40nm 项目的门槛**：floorplan 交付前，关键宏的 trial route 成功率 ≥ 95%；不到线，先调 Pin 位置再谈别的。第 11~14 课交接链上，这条是硬指标。

#### 6.3 死 Pin 的三种救法

- **换层引出**：Pin 本身多层定义时，指定从另一层出（改 IO 约束的 layer 字段）；
- **错位重摆**：该边整体重排（pin 密度均匀化后，原来贴墙的 Pin 获得引出空间）；
- **局部借道**：在 Pin 旁开一块 non-preferred 区域，允许短线跨向邻层——这是最后的手段，会带来 DRC 与提取精度代价。

### 七、宏通道（Channel）容量的系统算法

第 9 课讲了「用 Track pitch 估通道」，这里把通道规划补成完整算法。

#### 7.1 通道容量的四步估算

对任意一条宏间/宏与单元区之间的通道：

1. **总容量**：通道宽度 ÷ 该层 Track pitch = 理论 Track 数；
2. **扣除 PG**：横穿通道的 Stripe 每条占 1~2 Track（含其 required spacing），竖向 Stripe 走廊按走廊宽度整体扣除；
3. **扣除 pin access**：两侧宏各引出 N 只 Pin，引出线占据的 Track 约 N ÷ 并行度（并行度按引出层与通道层的关系取 1~2）；
4. **对照需求**：预估要穿越通道的信号数（从时序关键路径与总线宽度数出来），需求 ≤ 容量 × 80% 才算合格（留 20% 给 ECO 与 CTS buffer）。

**桌面例题**：一条 4 μm 宏间通道，M4（水平）pitch 0.2 μm → 理论 20 Track；两条竖向 Stripe 穿过占 4 Track；两侧宏共引出 12 只 Pin，占 6 Track；需求 8 条信号。容量 = 20−4−6 = 10，需求 8 ≤ 10×80% = 8，**勉强压线**——结论：要么把 2 只 Pin 挪到宏的另一条边，要么加宽通道 0.5 μm。这种「压线」判断就是 floorplan 阶段该做的功课。

#### 7.2 shared boundary 与通道合并

两颗宏「背靠背」时，中间通道是共享边界（shared boundary），两侧宏的 Halo 会叠加吃掉通道。处理原则：

- 背靠背宏若无相互连线，可**取消一侧 Halo 或改为 0.5 μm**，把通道还给信号线；
- 若有连线（如 daisy-chain 的 SRAM），通道按「连线需求多的一侧」定宽，另一侧 Halo 收窄；
- 三颗以上宏围出的十字通道最危险——四个方向的 Pin 全挤进一个口，宁可提前把一颗宏挪半格，也要避免十字口封闭。

### 八、早期拥塞预检的完整流程

第 1~4 节跑了单次预检。这里把「从 floorplan 到 place 前的拥塞控制链」补完整——每个节点的动作、指标和回退触发线：

| 节点 | 动作 | 指标 | 回退触发线 |
|---|---|---|---|
| FP 定稿前 | trial route + congestion map | 全局 overflow = 0 | 任何 hard overflow |
| FP 定稿后 | 密度审计（region 内峰值） | 峰值 < 85% | 峰值 > 90% |
| place_pins 后 | Pin access 分析 | 关键宏 access 达标率 ≥ 95% | < 90% |
| 全局 place 后 | congestion map 复查 | overflow = 0 且无新增热点 | 通道 overflow > 0 |
| place 收尾 | checkPlace + 拥塞终审 | 三项全绿 | 任何一项红 |

**流程纪律**：每一节点的指标数字都进交接表。回退不是失败——floorplan 阶段发现通道不够而回退重摆宏，成本一小时；route 阶段才发现，成本一星期。

:::pitfall 只看全局 overflow，不看局部热点
**现象**：congestion map 全局 overflow = 0，宣布预检通过，直接进 place 收尾。

**事实**：overflow 是「需求超过容量的净差」，一条通道需求 25、容量 20，overflow 记 5；但如果工具把 3 条线绕到别处成功通过，overflow 显示 0——绕行的代价记在时序和别处通道上，地图上看不到。

**后果**：绕行热点区域的路径时序恶化，route 阶段才发现这批路径全是红字，返工范围不可控。

**做法**：预检时同时看 overflow 和 congestion map 的颜色分布；任何持续黄色以上的区域，就算 overflow = 0 也要写进交接表的「观察项」。
:::

:::pitfall Pin 一轮 place_pins 定终身，不做审计
**现象**：跑完 place_pins 就交差，相信工具不会乱动。

**事实**：place_pins 只保证「按参数摆」，不保证「按协议摆」。与 top 谈好的关键 Pin 若没加约束锁定，会被工具按自己的拥塞逻辑挪到别的位置。

**后果**：top 集成时接口对不上，被邻居投诉「Pin 飞了」；重谈一次接口的成本远高于摆 Pin 本身。

**做法**：关键 Pin 先 `createIoConstraint` 锁定 → 批量 place_pins → 审计脚本比对锁定 Pin 坐标与协议文件；差异数必须为 0。
:::

:::lab 上机练一遍
1. 恢复第 11 课起点快照，导出当前 IO 约束文件，核对关键 Pin 是否已锁定。
2. 对未锁定 Pin 跑 place_pins，用 5.2 的参数表核对每项设置。
3. 审计锁定 Pin 的坐标与协议文件，差异数应为 0；有差异就回滚重摆。
4. 选两条宏间通道，按 7.1 的四步法手工算容量，与 trial route 的实际结果对照。
5. 找出 shared boundary 的一对背靠背宏，评估双侧 Halo 叠加后的剩余通道，给出收窄建议。
6. 对 Pin access 达标率 < 95% 的宏，按 6.3 的三种救法选一种实施并复测。
7. 把全流程表（第八节）的五个节点指标全部填上实测数字，归档 `l11_pin_channel_evidence`。

验收标准：锁定 Pin 零位移；通道估算与 trial route 对照误差 ≤ 2 Track；五节点指标表完整。
:::

:::check
- 能用四因素（方向、密度、层次、顺序）评审一份 Pin 摆放方案
- 能说出 place_pins 关键参数的经验值，以及「先锁定谈判 Pin 再批量摆」的顺序纪律
- 能用三要素（side/offset/layer）读写 IO 约束文件，并解释为什么协议必须固化成文件
- 能从落点、朝向、拥挤度三点判断一只 Pin 的 access 质量，说出死 Pin 的三种救法
- 能按四步法算任意通道容量，并解释 80% 这个红线的作用
- 能背出五节点拥塞预检链的指标与回退触发线
:::
