---
id: 03-52-innovus-lesson21
no: 55
stage: 3
title: 第 23 课时｜Post-CTS 优化与 Hold 修复
en: Lesson 23: Post-CTS Optimization and Hold Fixing
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从报告区分三种 Setup 与 Hold 互卡，比较公共段插入、支路延时与驱动档位，复查相邻路径与全视图。
---

## 第 23 课时｜Post-CTS 优化与 Hold 修复 {#l23}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：Hold 根因与修复。
- 交付：一条短路径的修前修后、Setup 回归。
- 跟做范围：用同一 Hold View 与时钟模型比较。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**06 段第 25–40 与 73–96 行**　从 CTS 快照开始，确认传播时钟后比较 Setup/Hold。选择一条负 Hold 路径，从报告区分数据信号太早与时钟路径改变，复查修复后的 Setup 裕量。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-postcts)
:::

:::scene 给短路径补一点延迟，为什么另一条长路径反而超时？
短路径需要新数据慢一点到，长路径却可能已经快赶不上时钟。如果两条路在终点前合并，改公共段就会同时改变两条路径。先找分叉和汇合位置。
:::

:::goal 找出建立与保持互相牵制的公共段，选一处影响较小的修复位置。
:::

### 一、为什么 CTS 后还要做 Post-CTS Optimization？

> **一句话说清这一课**：时钟树建好后，时钟变成了**真实传播的时钟**（不再是理想时钟）——每条支路延迟不一样，偏斜就出来了。偏斜会让某些路径 Hold 变差，所以 CTS 后必须做一轮优化：**修 Hold、控 Setup、必要时加屏蔽**。

打个比方：以前假设「大家同时听到哨声」（理想时钟），现在发现「前排先听到、后排晚听到」（传播时钟）。这一下，本来就勉强够快的路径可能「撞车」（Hold 违例），就得靠加延迟单元把节奏重新调齐。


:::fig stage3-l21-1.png | 图 1：用赛车和等待区理解 Hold——数据不能太早改变。
:::

上一课 CTS 已经建立了真实时钟树。现在时钟不再是理想的同一时刻到达所有寄存器，而是每个 Clock Sink 都有自己的实际 Arrival Time。

| 优化类别 | 要解决的问题 | 主要命令 |
|---|---|---|
| Setup Optimization | 数据路径最大延迟太大，数据太晚到 | optDesign -postCTS |
| Hold Optimization | 数据路径最小延迟太小，数据太早变化 | optDesign -postCTS -hold |
| DRV Optimization | Max Transition / Max Cap / Fanout 等违规 | optDesign -postCTS -drv |

Hold 修复的直观理解：如果数据像一辆车一样太快到达终点，而接收端的保持窗口还没有结束，就需要在数据路径上增加受控延迟。

**本课核心** Hold 修复不是让所有路径越慢越好，而是在满足 Hold 的同时，尽量不损害 Setup，并控制面积、功耗和拥塞。

:::term Hold Violation | 保持时间违例
在指定捕获沿需要旧数据保持稳定的时间内，新数据已经可能到达。实际是否采错取决于芯片和当时的条件，负裕量说明无法保证正确采样。
:::

:::term Hold Buffer | 保持缓冲器
放在数据路径上，希望增加最小延迟的缓冲器。插入后还会改变负载和线长，需用报告验证实际效果。
:::

:::term Delay Cell | 延迟单元
库中用于增加路径延迟的单元。可用档位、面积、漏电以及在不同角下的延迟都要查当前库。
:::

### 二、先看违例出在哪个沿，再选修法

:::fig stage3-l21-2.png | 图 2 · 看捕获沿两侧。Setup 追最慢的到达，Hold 追最快的变化。
:::

[第 17 课](/lesson/03-46-innovus-lesson15/#concept)里，一条教学路径的 Setup 为 −30 ps，Hold 为 −10 ps。来到 Post-CTS，先用传播时钟核实各自的视图、端点和边沿。只看全局最差值，甚至不能确定两项违例是否发生在同一条路径上。

| 报告里看到什么 | 先查哪里 | 可以试什么 |
|---|---|---|
| Setup 差，Cell Delay 占比高 | 逻辑深度、输入转换、输出负载及可用单元 | 评估换快单元或调整驱动。逻辑过深时与设计方讨论结构或流水级 |
| Setup 差，Net Delay 占比高 | 放大检查远端负载、宏绕行、拥塞、线层和过孔 | 比较挪近关键单元、长线分段或调整走线。加宽可能增加电容，需重提寄生再判断 |
| Hold 差，数据路径很短 | 查最小 CK→Q、最短组合逻辑和布线 | 比较在违例分支插入延迟单元或调整已有驱动 |
| 两者都紧，或违例集中在一个时钟分支 | 查传播状态、实际偏斜、分析视图、约束和不确定度 | 先确认约束正确，再评估数据和时钟两侧的影响 |

降低目标频率需要规格允许。多周期例外必须有[功能证据和边沿核验](/lesson/03-49-innovus-lesson18/#concept)。相邻寄存器直连很常见，最小延迟检查满足时可以保留。不要为了预防 Hold 统一拉远所有相邻寄存器。

### 三、Clock Skew 为什么会造成 Hold Violation？

:::fig stage3-l21-3.png | 图 3：捕获时钟晚到 120 ps 的简化示例。
:::

图中的 120 ps 是偏斜示例。假设 FF1 的 CK 在 100 ps 到，FF2 的 CK 在 220 ps 到，按捕获减发射得到 ＋120 ps。若最早数据到达 230 ps，保持要求为 20 ps，另留 10 ps 不确定度，则最早允许变化是 250 ps，实际早了 20 ps。

此时若再把捕获时钟推迟 10 ps，最早允许变化会变成 260 ps，Hold 变为 −30 ps。先查为什么这一支晚到，尤其注意把捕获和发射对象看反的情况。再回看[三寄存器图](/lesson/03-48-innovus-lesson17/#concept)，确认这个点还向谁发射数据。

#### 前后都有余量时，能给这条路径借多少时间？

把 A → B → C 看成两段接力。B 既接收 A 的数据，也要向 C 发射下一段数据。让 B 的时钟晚到，A 有更多时间把结果送到 B，B 留给 C 的时间却少了。同时，新数据可能在 B 还没采完旧值时就赶到了。这就解释了为什么一个树枝的改动会同时影响四项检查。

:::placecase skew
B 晚到 50 ps 时，A → B 的 Setup 从 −40 变为 +10 ps，Hold 从 +60 变为 +10 ps。B → C 的 Setup 从 +75 变为 +25 ps，Hold 从 +20 变为 +70 ps。
:::

**先在纸上算一个可行区间。** 假设只改变 B 的时钟到达，延后量为 Δ，单位 ps。A、C 不动，数据延时和其他条件固定。这个简化例子在快慢视图里使用相同偏移量。

| 要守住的检查 | 调整后裕量 | 要求非负时 |
|---|---|---|
| A → B Setup | −40 + Δ | 至少晚 40 ps |
| A → B Hold | +60 − Δ | 最多晚 60 ps |
| B → C Setup | +75 − Δ | 最多晚 75 ps |
| B → C Hold | +20 + Δ | 这次晚到对它有利 |

四个条件一起满足，得到 **40 ≤ Δ ≤ 60 ps**。若每项至少留 10 ps，示例只剩 50 ps 这个点。再加一条 B → D，原先 Setup 只剩 25 ps，那么 Δ 不能大于 25 ps，与至少 40 ps 的要求冲突。此时单靠推迟 B 已经无解。

**在项目里怎么做？**

1. 高亮 B 的所有相关扇入和扇出，在各模式、各角导出 Setup 与 Hold，特别查最短直连支路。检查 B 所在时钟分支是否还带着其他寄存器。
2. 先查数据绕行和单元驱动。移动局部逻辑可能缩短 A → B，却拉长 B → C，先在副本对比两边。同一批单元如果被围栏或固定宏夹住，回到 Floorplan 检查空间。
3. 项目允许时才用 CCOpt 的 Useful Skew 策略或审核过的局部时钟树调整。图里的 Δ 是希望观察到的相对到达变化，不能直接当作某个工具参数的正负号。改完用实际传播时钟回读同一分支及邻级。
4. 复查全视图时序、时钟转换时间、插入延迟、功耗和布线。若没有交集，先评估数据路径优化；若根因是过深的逻辑，再用[第 17 课的流水级示例](/lesson/03-46-innovus-lesson15/#concept)与前端讨论切点。

**记住一个判断。** 借 Skew 会重新分配相邻路径的时间。加流水级会改变电路和功能延迟。时序例外描述原先已有的功能关系。这三件事需要的证据不同。参考 [Cadence 的 Useful Skew 介绍](https://support1.cadence.com/public/docs/content/20460803.html)。

### 四、Hold Violation 是怎样产生的？

:::fig stage3-l21-4.png | 图 4：Hold Path Report 需要同时观察早到数据和晚到捕获时钟。
:::

- 数据路径逻辑级数太少，最小数据延迟很小。
- 快速 PVT / RC 条件使数据路径过快。
- CTS 后 Capture Clock 比 Launch Clock 晚到，形成不利于 Hold 的 Skew。
- Clock Uncertainty 设置过大或不合理。
- Setup / Hold 约束不一致，特别是 Multicycle Path。
- OCV / AOCV、CPPR 或时钟传播模式没有按项目要求设置。

#### 4.1 看 Hold 报告时重点找什么？

| 报告字段 | 含义 | 检查重点 |
|---|---|---|
| Startpoint / Endpoint | 数据路径起点和终点 | 是否为预期的寄存器到寄存器路径 |
| Analysis View / Path Group | 当前分析视图和路径组 | 是否为正确的 Hold View |
| Data Early Path | 数据最小延迟路径 | 是否逻辑级数太少或过短 |
| Launch Clock Early | 发射时钟早到路径 | 是否使用正确的早到时钟延迟 |
| Capture Clock Late | 捕获时钟晚到路径 | 是否有不利 Skew |
| Hold Requirement / Slack | Hold 要求和剩余裕量 | 负 Slack 的大小及根因 |

#### 4.2 命令行查看 Hold Timing

```tcl
# 查看 Post-CTS Hold 报告
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before
# 在 OCV 分析模式下，-early 用于观察 Hold 早到路径
# -late 用于观察 Setup 晚到路径
# 按所选路径、视图和分析类型生成时序报告。
report_timing -early
```

report_timing -early / -late 的使用要结合当前分析模式和本机命令帮助；实际项目中优先保存完整 timeDesign 报告。

### 五、Hold 修复：插入 Buffer / Delay Cell

**先看例子**　短路径保持余量 −12 ps，另一条长路径建立余量 ＋8 ps。假设在共用段增加 15 ps，两者变成 ＋3 和 −7 ps。若只给短路径独有的一段加延迟，长路径就有机会保住原来的余量。

:::fig stage3-l21-5.png | 图 5：在数据路径上插入 Buffer / Delay Cell，增加最小数据延迟。
:::

Hold 修复的主要思路是增加数据路径的最小延迟。工具可以在合适的位置插入 Buffer / Delay Cell，也可以对现有单元进行 Resize。

| 修复方式 | 作用 | 注意事项 |
|---|---|---|
| 插入 Buffer | 增加数据路径延迟 | 要确认驱动能力、Transition 和 Cap |
| 插入 Delay Cell | 提供更可控的延迟 | 必须有合法 Liberty / LEF 和可用单元 |
| Cell Resize | 通过更换驱动强度调整延迟 | 可能同时影响 Setup、功耗和面积 |
| 公共节点修复 | 在多个端点共享的公共点插入 Buffer | 可减少重复插入的单元数量 |

Cadence 文档说明，Hold Optimization 会插入单元并执行 Resize，以修复 Hold，同时尽量减小对 Setup 的影响；工具还会尝试在多个违例端点的公共位置插入 Buffer，以减少新增单元数量。

**一定要分清** 本课讲的 Hold Buffer 通常位于数据路径；它不是上一课 CTS 中用于驱动时钟网络的 Clock Buffer。

### 六、Delay Cell 与 Buffer 如何选择？

:::fig stage3-l21-6.png | 图 6：Delay Cell、合适 Buffer 和过弱 Buffer 的概念对比。
:::

Hold 修复需要的不是“越弱越慢越好”的 Buffer。Cadence 建议确保 Delay Cell 可以被使用，并避免使用过弱的 Buffer，因为它们更容易受到布线绕行和 Signal Integrity 的影响。

| 检查项 | 为什么重要 |
|---|---|
| Liberty 时序模型 | 确认 min / max delay、Rise / Fall 弧完整 |
| LEF 物理信息 | 确认单元可放置、Site / Pin / Power 信息正确 |
| Dont Use / Dont Touch | 确认候选单元没有被项目限制 |
| 活动 MMMC Views | 确认所有必要 View 都有对应时序模型 |
| Power Domain / Vt | 确认电源域和 Vt 使用策略符合项目要求 |
| Transition / Cap | 确认插入后不会产生新的 DRV |

**Multi-Vt 设计提醒** Cadence 建议在 Hold Fixing 前完成项目要求的 Leakage Optimization（例如通过 optDesign 或 optPower），因为 Leakage Reduction 可能改善 Hold Timing。不要在没有项目 Flow 依据时自行改变 Vt 策略。

### 七、Setup 和 Hold 互卡，延时单元该插在哪里？

**先把两份报告并排放。** 假如周一给一条 Hold 路径加了延时，周二同一个 D 脚又冒出了 Setup 违例。先别急着把刚加的单元删掉。确认两次报告说的是不是同一个起点、同一个终点、同一串逻辑。终点名字相同，只说明两批数据最后都要到这里。

| 类型 | 对照报告看到什么 | 最先找哪里 |
|---|---|---|
| ① 同终点，不同起点 | FFa、FFb 的数据在终点前汇合 | 从终点往回找最后几级共用逻辑，退到待修路径独有的支路 |
| ② 起终点相同，中间走法不同 | 同一寄存器输出经过不同的组合支路，又在下游相遇 | 从起点找分叉，再从终点找合流。对照两份报告的中间引脚与有效时序弧 |
| ③ 两端和中间走法都相同 | 连单元顺序、引脚与弧都一致 | 进一步比对跳变方向、时钟边沿、PVT、RC、库检查值和时钟公共段 |

**跟图做一次选择。** 先切换上面三种关系，再逐个点“试验一”和“试验二”。前两种读数分别取最紧的 Setup 支路和 Hold 支路。第三种用[第 17 课](/lesson/03-46-innovus-lesson15/#concept)原始的 −4、−13 ps。所有试改收益都是独立对照原始版本的教学假设。

:::conflictlab branch
两条数据路径在终点前共用四级逻辑时，在合流后插延时会同时影响两路。先比较合流前后，再检查其他扇出。
:::

**① 共同的最后四级，为什么不能随手插？** 上支 Setup 只剩 12 ps，下支 Hold 差 15 ps。延时单元如果放在共同段，慢角多 25 ps，上支变成 12 − 25 = −13 ps。快角多 18 ps，下支变成 −15 + 18 = +3 ps。把它放到下支合流前，有机会只拖慢需要修 Hold 的分支。仍要查下支自己的 Setup、共享驱动负载和其他扇出。

**② 同一个起点，为什么 D8 换 D4 可能有效？** 假设加缓冲是为了分担长线负载，原来 Setup 差 18 ps，Hold 余 12 ps。D8 在慢角省 30 ps，在快角也省 18 ps，Hold 变成 −6 ps。换成 D4，若慢角省 20 ps、快角省 8 ps，两项分别为 +2、+4 ps。D8、D4 只是示例库的驱动档位。选型要结合前级输入电容、后级负载、线 RC 和转换时间，不能按名字推算收益。

**③ 全程同路，为什么反复加减 Buffer 很难收敛？** 要把 −4、−13 ps 都推回零，在时钟与约束保持不变的简化条件下，慢角数据至少得快 4 ps，快角数据反而至少得慢 13 ps。只把整条路径一起拖慢，很难同时做到这两件事。先按下表排查，多个因素也可能叠在一起。

| 可能原因 | 在报告里找什么证据 | 下一步 |
|---|---|---|
| 不同 PVT 下延迟变化大 | 对齐同一时序弧，比较 Cell Delay、Net Delay、Slew、Load 及 RC 角 | 查对变化贡献大的级，尝试等价替换、拆负载或缩短绕行，两个角独立计算收益 |
| 捕获单元的 Setup 或 Hold 要求吃掉太多预算 | 核对捕获脚、检查弧、时钟和数据边沿、库查表条件。本例 Hold 要求 100 ps | 核实库版本与使用条件。早期可评估兼容的寄存器或 SRAM 类型，后期要评估功能、版图与验证代价 |
| Uncertainty 或 derate 过于保守或重复 | 对照签核配置、模式和阶段，查是否把理想时钟余量与传播后的实际偏差重复算入 | 有证据时请 STA 负责人复核。不能为了消红直接缩小不确定度或取消 OCV |
| 公共时钟段短、分叉后延迟差大 | 对照 full_clock 的共同点、两支延时和有效 CPPR 修正 | 先核实是否同源且允许共享。可评估分叉点和局部树拓扑，复查门控、时钟分组、跨域和全部叶子 |

**别混淆两种“公共段”。** 数据公共段决定一个 ECO 会碰到哪些路径。时钟公共段决定哪些早晚差可能被 CPPR 修正。前面挪 Buffer 是为减少误伤，后面调时钟树则要检查真实延迟和偏差是否同时改善。

**别等到最后一次 ECO。** Place 阶段先标记同一个端点在早晚视图里都紧的情况，建树后换传播时钟复核，布线后再用提取的寄生参数确认。若是第三种，尽早把两份路径、候选替换和剩余裕量交给 STA、CTS 和前端一起复盘。

#### 7.1 控制 Setup TNS 是否允许退化

```tcl
# 默认 Hold Fixing 允许 Setup TNS 退化，但不应把 Setup WNS
# 降到原始值或 Setup Target Slack 以下
# 若项目不允许 Setup TNS 退化，可设置：
# 配置 Hold 修复范围和允许的 Setup 损耗。
setOptMode -fixHoldAllowSetupTnsDegrade false
```

如果关闭 Setup TNS 退化，工具可能无法修复所有 Hold 违例。应根据项目时序预算和负责人要求决定，不能为了报告好看而随意关闭或打开。

#### 7.2 只对特定 Path Group 做 Hold Fixing

```tcl
# 教学示例：排除经项目批准不参与本轮 Hold Fixing 的 Path Group
# 配置 Hold 修复范围和允许的 Setup 损耗。
setOptMode -ignorePathGroupsForHold {groupA groupB}
```

**不要用排除来掩盖问题** 被排除的 Path Group 仍然需要有明确的项目依据、责任人和 Waiver 记录。

### 八、正式 Hold Fixing 前必须检查的条件

:::fig stage3-l21-8.png | 图 8：先报告、定位、修复、复查，再保存验收证据。
:::

| 检查项目 | 为什么要检查 | 常见风险 |
|---|---|---|
| Hold Uncertainty | 必须使用真实合理的约束值 | 过大可能导致成千上万个 Buffer 被插入 |
| Delay Cell 可用性 | 确保优化器有合适的延迟单元可选 | 候选单元被 Dont Use 或库过滤 |
| Buffer 驱动能力 | 避免过弱 Buffer 对绕线和 SI 过于敏感 | 新 DRV 或 Post-Route 延迟不稳定 |
| Setup / Hold 约束一致性 | 尤其检查 Multicycle Path | 错误的 Hold 检查导致过修复 |
| Clock Skew | Hold 需要好的时钟树 | 不利的 Capture Late Skew 增加修复量 |
| Cell Padding | Post-CTS Hold Fix 前必须按流程移除 Padding | 合法化空间不足或命令不符合流程 |
| Multi-Vt Leakage Optimization | 项目有要求时先完成 Leakage 优化 | Hold 修复效率受影响 |

Cadence 19.11 用户指南明确提醒：Placement 阶段可用 Cell Padding 为后续优化预留空间，但 Post-CTS Hold Fix 前必须移除 Cell Padding。

```tcl
# 删除所有 Cell Padding 的示例命令
# 仅当项目 Flow 确认当前数据库仍有 Padding 且要求移除时执行
# 移除当前会话的单元 Padding，随后复查合法性。
deleteAllCellPad
```

**先检查再删除** 不要在不清楚项目 Placement / Padding 策略时直接执行 deleteAllCellPad。先查看当前数据库状态和项目 Flow。

### 八之一、Shielding：给时钟线加「护盾」

Hold 修复之后经常出现新问题：时钟线的串扰。这时需要 shielding。

**8.6 串扰是怎么来的**

```text
两根线平行走很长距离：
┌─────────────────────────┐  ← 时钟线
└─────────────────────────┘
┌─────────────────────────┐  ← 旁边的信号线
└─────────────────────────┘
        ↑
  平行越长、间距越近，耦合电容越大
  一根线翻转时，会把干扰「灌」到另一根线上
```

**对时钟线的具体危害**

| 后果 | 说明 |
|---|---|
| 到达时间漂移 | 时钟沿被推迟或提前，skew 变差 |
| 脉宽变窄 | 高电平被削短，触发器可能采错 |
| 抖动（jitter） | 每次到达时间不稳定 |

**8.7 Shielding 的做法：上下各打一条地线**

:::fig proj-image39.png | 图 23-1 特殊保护的 net：shielding。在需要保护的 net 上下轨各打一条 VSS，把干扰挡在外面。
:::

```text
        VSS ═══════════════════════   ← 屏蔽线（上）
        CLK ─────────────────────     ← 被保护的时钟线
        VSS ═══════════════════════   ← 屏蔽线（下）
```

**为什么用 VSS 而不是 VDD** VSS 是「安静」的参考电位，不会翻转；而且回流路径更稳定。电源线通常已经很挤，用 VSS 更实际。

**代价** 一根时钟线要占 **3 条轨道**（上屏蔽 + 时钟 + 下屏蔽）。所以 shielding **只在关键时钟上做**：

| 做 | 不做 |
|---|---|
| Top / Trunk 时钟 | Leaf 时钟（线太短，收益小） |
| 高速接口时钟 | 低速逻辑时钟 |
| 对 jitter 敏感的路径 | 一般路径 |

**8.8 Clock Transition 怎么修：一个具体步骤**

文档给的实际操作流程：

```text
1. 根据报告找到 transition 超标的 net
2. 查看电路图，找到这个 net 前后一级的 buffer
3. 在这个 net 中间插一个 buffer
```

**为什么插 buffer 能修 transition** transition 变差（变长）的根本原因是**驱动能力不够**——一个 buffer 推太长的线，输出波形就爬得慢。

```text
修之前：  [BUF] ──────── 长线 ────────> 负载
                 （推不动，波形爬坡慢）

修之后：  [BUF] ── 短线 ──[BUF]── 短线 ──> 负载
                          ↑ 插一个 buffer 接力，每段都推得动
```

| 代价 | 说明 |
|---|---|
| 增加延迟 | 每个 buffer 有 20～50ps 延迟，时钟树变长 |
| 增加功耗 | buffer 自己要耗电 |

**所以不是插得越多越好**：transition 修到达标就行，不要过度。

**8.9 怎么查看 CTS 之后的结构**

:::fig proj-image40.png | 图 23-2 查看 CTS 的结构。Clock Tree Debugger 里能看到整棵树的分叉、每一级 buffer、每个 sink 的到达时间。
:::

:::fig proj-image41.png | 图 23-3 查看电路图（Schematic）。想知道某个 net 上串了哪些 buffer，看电路图比在版图上找快得多。
:::

| 视图 | 看什么 | 什么时候用 |
|---|---|---|
| **Clock Tree Debugger** | 整棵树结构：分叉、层级、skew | 判断树建得好不好 |
| **Schematic（电路图）** | 具体一段路径上串了什么 | debug 单个 net 的问题 |

**实用技巧** 怀疑某条时钟路径有问题时：**先在 Debugger 里定位到那条路径，再切到 Schematic 看它串了哪些单元**。比在版图上一根根找快十倍。

**8.10 Post-CTS 检查清单**

| 序号 | 检查项 | 判据 |
|---|---|---|
| 1 | Hold WNS | ≥ 0（全 corner） |
| 2 | **Setup 有没有被 hold 修坏** | WNS 不比修之前差太多 |
| 3 | Clock transition | 全部在约束内 |
| 4 | Clock skew | 达标 |
| 5 | 有没有新的 DRV | 0 |
| 6 | 时钟树 buffer 数量 | 没有异常暴涨 |
| 7 | Cell 面积变化 | 在预算内 |

**第 2 项最容易漏** 修 hold 会插 buffer → 时钟树变长 → 可能把 setup 弄坏。**必须回头看 setup。** 这是「修一个问题引出另一个问题」的典型场景。

### 九、Innovus 20.10：Post-CTS Hold Fixing 命令实战

#### 9.1 第一步：修复前生成 Hold 报告

```tcl
# 报 Post-CTS 的 hold 时序，-hold 指定查 hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before
```

#### 9.2 第二步：执行 Hold Optimization

```tcl
# 只做 hold 优化（不碰 setup），避免把 setup 弄坏
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -hold \
    -outDir reports/postCTS_hold_opt
```

该命令执行 Post-CTS Hold 修复，工具会插入单元和进行 Resize，以修复 Hold，同时尽量减少对 Setup 的影响。

#### 9.3 第三步：修复后重新生成 Hold 报告

```tcl
# 报 Post-CTS 的 hold 时序，-hold 指定查 hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_after
```

#### 9.4 第四步：重新检查 Setup

```tcl
# 报 Post-CTS 的 setup 时序（默认查 setup）
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postCTS_setup_after
```

#### 9.5 第五步：只修复 DRV（如果仍有 DRV）

```tcl
# 仅当项目报告确认仍有 DRV 需要修复时
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
```

#### 9.6 输出剩余 Hold 违例原因

```tcl
# 生成剩余 Hold 违例的详细诊断数据
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　给主命令传入 -holdVioData 这一配置项。
optDesign -postCTS -hold \
    -holdVioData reports/postCTS_hold_remaining.txt
```

HoldVioData 用于分析剩余违例及未能 Buffer 的原因。请保留该文件和 innovus.logv。

**命令版本说明** 以上使用 Innovus 19.11 Legacy Tcl 命令作为 Innovus 20.10 的参考。不同补丁和项目脚本可能有差异，执行前用本机 man optDesign、man timeDesign、man setOptMode 核对。

### 十、Hold Target Slack：什么时候使用负目标？

如果 CTS 后 Hold 违例数量非常多，项目可能先集中修复较严重的违例，而把少量轻微违例留到 Post-Route 处理。

```tcl
# Innovus 19.11 Legacy Tcl 示例
# -0.2 表示 -200 ps 的 Hold Target Slack
# 配置 Hold 修复范围和允许的 Setup 损耗。
setOptMode -holdTargetSlack -0.2
```

Cadence 用户指南给出的示例是 -200 ps，用来把 Post-CTS Hold Fix 的重点放在较大的违例上，之后再由 Post-Route Hold Fix 处理剩余问题。

**不要照抄 -200ps** 该数值不是通用推荐值。实际 Hold Target Slack 必须由项目 CTS / Timing Closure 负责人确定，并结合剩余 Hold 预算、Post-Route 修复能力和 Signoff 要求。

### 十一、修复前后如何比较报告？

**跟做提示**　把最差建立和保持报告的实例顺序并排写下，从终点往前找连续相同的部分。标出只属于短路径的候选点，修后按相同视图重查两条路径以及新增违例。

:::fig stage3-l21-9.png | 图 9：Hold / Setup 指标对比示意。图中所有数字均为虚构教学数据。
:::

| 指标 | 优化前（示例） | 优化后（示例） | 观察重点 |
|---|---|---|---|
| Hold WNS | -0.180 ns | -0.015 ns | 最差 Hold Slack 是否改善 |
| Hold TNS | -12.4 ns | -0.42 ns | 整体 Hold 负 Slack 是否减少 |
| Violating Paths | 1840 | 36 | 违例路径数量是否下降 |
| Setup WNS | +0.065 ns | +0.052 ns | 最差 Setup 是否仍满足目标 |
| Setup TNS | -0.30 ns | -0.45 ns | 是否出现 Setup TNS 退化 |

这组数据仅用于学习报告对比方法，不能作为任何 40nm 项目的通过标准。

#### 做一张可以复查的互卡对照表

在同一版数据库中选一条可疑路径，先从第 17 课的报告里抄下完整名字。以下为本课 Legacy 命令示例，默认只做查询。示例假设起点是简单触发器的 CK，终点为另一触发器的 D，换成实际设计中能匹配的名字。运行前确认项目已启用对应的 Setup 和 Hold 视图。

```tcl
# 用发射寄存器的时钟脚限定起点，把这条路径单独拎出来看
set src [get_pins {u_pipe/ff1/CK}] ;# 由发射寄存器的有效时钟脚限定起点。
set dst [get_pins {u_pipe/ff2/D}] ;# 由接收端的数据脚限定终点。
if {[sizeof_collection $src] != 1 || [sizeof_collection $dst] != 1} {error "请核对端点名称"} ;# 不允许空集合或多匹配。
report_timing -to $dst -check_type setup -path_type full_clock -nworst 5 -max_paths 5 ;# 先看同一终点的 Setup 来自谁。
report_timing -to $dst -check_type hold -path_type full_clock -nworst 5 -max_paths 5 ;# 再看同一终点的 Hold 来自谁。
report_timing -from $src -to $dst -check_type setup -path_type full_clock -nworst 5 -max_paths 5 ;# 固定两端，逐级对齐慢路径。
report_timing -from $src -to $dst -check_type hold -path_type full_clock -nworst 5 -max_paths 5 ;# 对比快路径经过的实例、引脚和弧。
```

1. **先固定终点，不急着固定起点。** 先查第一类互卡，过早加 `-from` 可能漏掉另一位发射者。每份报告都记录 View、分析类型、边沿、单位和 Slack。
2. **再固定两端。** 从发射 Q 走到捕获 D，对照每一级引脚、时序弧和跳变。只看前五条不能证明覆盖完整。若目标支路没出现，按本版帮助指定相关 View、途经脚和报告范围。
3. **最后看两条时钟。** 记录分叉点、实际 CPPR、捕获单元的 Setup/Hold 要求、uncertainty 和 derate。标出具体哪个量导致缺口。无路径返回时先检查模式、例外、时钟和对象匹配。
4. **一次只比较一个 ECO。** 保留原版和候选，逐项记录原路径、新最差路径、旁支与前后级的裕量。复核全局 WNS/TNS、违例端点数、DRV、合法性、功耗与拥塞。若是时钟改动，按[第 33 课](/lesson/03-62-innovus-lesson31/#concept)检查 A、B、C 三段及其他受影响端点。

#### 11.1 检查报告的完整性

- 确认优化前后使用相同的 Top、SDC、MMMC View 和 RC Corner。
- 确认报告时间戳对应当前数据库，不要混用旧报告。
- 分别比较 Setup / Hold 的 WNS、TNS 和 Violating Paths。
- 检查新增 Buffer / Delay Cell 数量和面积变化。
- 检查 Transition、Capacitance、Fanout 等 DRV。
- 记录未修复路径和 HoldVioData 的 Failed Reason。
- 确认剩余违例是否按项目要求进入 Post-Route 处理。

### 十二、GUI：Innovus 20.10 菜单定位

:::fig stage3-l21-10.png | 图 10：真实 Innovus 20.10 主界面，标注 Timing / Clock 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际界面操作步骤

- 启动 Innovus 20.10。
- 恢复[第 22 课](/lesson/03-51-innovus-lesson20/#l22) CTS 完成并保存的 Post-CTS 数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击顶部 Timing 菜单，查找 Timing Report / Timing Debug 相关入口。
- 点击顶部 Clock 菜单，查找 CCOpt Clock Tree Debugger。
- 在 Tcl Console 中运行 timeDesign -postCTS -hold，生成 Hold 报告。
- 在报告中选择最差 Hold Path，记录 Startpoint、Endpoint、View、Path Group 和 Slack。
- 完成 Hold Fix 后重新生成报告，比较修复前后结果。

这张空会话截图只用来找菜单入口。重新读取修复前后的保持报告，按同一个终点比较最短路径。

**真实界面限制** 实际 Timing Report / Debug 窗口的布局和可用菜单以你本机 Innovus 20.10 补丁、许可证和项目环境为准。

### 十三、常见 Hold Fix 失败原因与排查

| 失败原因 / 现象 | 含义 | 处理方向 |
|---|---|---|
| NoLegalLoc | 找不到合法位置插入 Buffer / Delay Cell | 检查局部密度、Padding、Placement Blockage 和可用空间 |
| NoCellSelected | 没有选到可用单元，可能受 Dont Use / Dont Touch 限制 | 检查库、Dont Use、候选 Delay Cell |
| HoldSlackDegraded | 某个 Resize / 插入操作反而使 Hold Slack 变差 | 检查路径拓扑和单元变化 |
| TooBigToFixByResize | 仅靠 Resize 无法修复较大的 Hold 违例 | 检查是否需要插入 Delay Cell / Buffer |
| LocalSetupWNSDegradation | 候选修复会损害相连路径的 Setup WNS | 检查 Setup 余量和共享节点 |
| SetupTNSDegradation | 候选修复会让 Setup TNS 变差 | 评估 TNS 是否允许退化 |
| NetDrvFailed | 修复会导致 Transition / Cap 等 DRV 退化 | 检查 Buffer 驱动能力和负载 |
| IPO ignored | 违例网络被标记为 IPO / 不可优化 | 检查 Dont Touch / Preserve / 网络约束 |

Innovus Log 中会列出未能 Buffer 的网络及原因分类。HoldVioData 也可帮助定位未修复路径的失败原因。

#### 13.1 处理顺序

- 先确认 Hold 约束、View、Clock Skew 和 CPPR 正确。
- 检查候选 Delay Cell / Buffer 是否可用。
- 检查局部放置空间和是否存在 Dont Touch / IPO 限制。
- 检查是否因 Setup WNS / TNS 保护而拒绝某些修复。
- 检查是否由 DRV 或 SI 风险导致插入单元被拒绝。
- 修复根因后，从当前合法 Checkpoint 继续优化，并重新跑完整报告。

### 十四、完整 Tcl：Post-CTS Hold Fix 与报告模板

以下模板用于说明流程顺序。请先备份当前 Post-CTS 数据库，并按项目 Flow 决定是否需要执行 optDesign -postCTS Setup / DRV 优化。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - PostCTS Hold Optimization
# 教学模板：替换目录、Run ID、Views 和项目选项
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "postcts_hold_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save the current Post-CTS checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/before_hold_fix.enc"
# 2. Check Post-CTS Setup / Hold timing before optimization
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 3. Optional: protect Setup TNS if required by project policy
# This may leave some Hold violations unfixed.
# setOptMode -fixHoldAllowSetupTnsDegrade false
# 4. Run Post-CTS Hold optimization
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_opt"
# 5. Re-run Hold timing after optimization
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
# 6. Re-check Setup timing after Hold fixing
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
# 7. Optional: detailed data for remaining Hold violations
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　给主命令传入 -holdVioData 这一配置项。
optDesign -postCTS -hold \
    -holdVioData "$rpt_dir/hold_remaining.txt"
# 8. Optional: fix remaining DRVs only if reports require it
# optDesign -postCTS -drv -outDir "$rpt_dir/drv_fix"
# 9. Save the reviewed Post-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/after_hold_fix.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "POST-CTS HOLD REVIEW FINISHED: $run_id"
```

**完整 CCOpt 流程提醒** 如果[第 22 课](/lesson/03-51-innovus-lesson20/#l22)选择完整 ccopt_design，额外的 Post-CTS Setup 优化通常不是必需的；但仍应检查 Hold，并按项目流程执行 optDesign -postCTS -hold。

**实机对照 ·** 先固定违例起点和终点。分别查最早和最晚到达的路径，保留修改前后的两组报告。

:::fig stage3-project-report-timing-console.png | 《04 innovus项目》中的真实 Innovus 命令提示。①查看本机 report_timing 选项。②用 from/to 锁定端点。③核对 path type、View 与 setup/hold 的报告方式。
16,8
39,25
77,64
:::

:::lab 上机练一遍
1. 恢复[第 22 课](/lesson/03-51-innovus-lesson20/#l22) Post-CTS Checkpoint，确认 Top Name、Run ID 和数据库状态。
2. 保存 before_hold_fix.enc，记录当前数据库版本。
3. 确认活动 Hold View、RC Corner、OCV / AOCV、CPPR 和 Clock Propagation 设置正确。
4. 运行 timeDesign -postCTS -hold，保存优化前 Hold 报告。
5. 选取一条最差 Hold Path，记录 Startpoint、Endpoint、Data Early、Launch Early、Capture Late 和 Hold Slack。
6. 检查该路径是否为短数据路径，是否存在不利 Capture Late Skew。
7. 确认 Delay Cell / Buffer 候选单元在 Liberty / LEF 和活动 MMMC Views 中可用。
8. 确认 Hold Uncertainty 合理，Setup / Hold Multicycle 约束一致。
9. 按项目 Flow 执行 optDesign -postCTS -hold。
10. 重新运行 timeDesign -postCTS -hold 和 timeDesign -postCTS。
11. 比较 Hold WNS / TNS / Violating Paths，以及 Setup WNS / TNS。
12. 检查新增 Buffer / Delay Cell 数量、面积和 Transition / Cap DRV。
13. 保存 after_hold_fix.enc、报告、HoldVioData 和 Innovus Log。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 直接把时钟延迟加到捕获端
同沿 Hold 已经很紧时，捕获端再晚到可能让问题加重。先检查最小数据路径和公共时钟分支，评估对相邻端点的影响。若项目允许时钟树调整，要把这个端点作为发射端和捕获端分别复查。
:::

:::pitfall 只看 WNS 判断「修好了」
**现象**：修完 hold，WNS 从 -80ps 变成 -10ps，觉得大好。

**事实**：WNS 只告诉你最差的那条。要看三个数一起：

| 指标 | 意义 |
|---|---|
| WNS | 最差单条 |
| **TNS** | 整体工作量（可能仍很大） |
| **违例数** | 有多少条路要修 |
| **cell 面积变化** | 插了多少 buffer |

**后果**：WNS 看着好了，但 TNS 还是 -5ns，说明只是把最差的那条修了点，整体还是一团糟。

**做法**：四个数一起对比修复前后，尤其要看 TNS 和面积——**修 hold 是要付出面积代价的**，要确认代价可接受。
:::


:::quiz
两份报告的起点和终点相同，就一定没有独立分支可改吗？|还要比对中间经过的引脚。两条路可能经过不同的选择器输入。若确实全程相同，再比较不同工艺条件下的延迟和时钟公共段。
同一个 D 脚既报 Setup 又报 Hold，为什么不先限定同一发射脚？|最差起点可能不同。先固定终点看两类报告，再锁定同一起点检查中间支路。
共用段插延时后 Hold 从 −15 变 +3，另一条 Setup 从 +12 变 −13，下一步做什么？|找合流点，评估将延时单元放到 Hold 支路独有的一段，再复查这条支路的 Setup 和所有相关负载。
D8 换 D4 是固定修法吗？|不是。先核对库档位、负载和两个角实测变化。本例只是利用 D4 保留了足够的快角延迟。
A 到 B 的 Setup 差 40 ps，B 到 D 的 Setup 只余 25 ps，只推迟 B 能解决吗？|本例不能。B 至少要晚 40 ps，却至多能晚 25 ps，区间没有交集。
B 时钟晚 50 ps，前段 Setup 改善了，还要看什么？|前段 Hold、后段 Setup 和 Hold，以及同支路其余端点和各视图的实际时钟变化。
最短数据路径增加 18 ps，原 Hold 为 −15 ps，其他条件不变，修完是多少？|＋3 ps。还要看最慢视图中增加了多少延迟以及 Setup 是否仍满足。
只有分支 B 违反 Hold，A 的 Setup 仅剩 5 ps，优先评估哪个位置？|先看分叉后去 B 的支路，避免公共段改动直接影响 A。仍要复查上游负载和 A。
寄存器紧挨着直接相连，必须拉开吗？|不必。根据真实最小延迟、时钟关系和所有相关视图的裕量决定。
:::

:::check
- 能说明同沿 Hold 为什么不含完整周期，为什么建树后必须用传播时钟复验
- 能说清 hold 违例的本质（数据太早）与 setup 的方向差异
- 知道修 hold 该在数据路径而非时钟路径动手，并说出原因
- 能说出正确的修复顺序（DRV → hold → setup）及排序理由
- 理解修 hold 会消耗 setup 余量，必须回看 setup
- 会同时看 WNS / TNS / 违例数 / 面积四个数判断修复效果
- 能区分 hold buffer 与 delay cell 的适用场景和代价
:::
