---
id: 03-53-innovus-lesson22
no: 56
stage: 3
title: 第 24 课时｜Post-CTS DRV 修复与时钟/数据路径质量
en: Lesson 22: Post-CTS DRV Fixing and Path Quality
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 用四条网区分最大转换时间、电容、扇出和项目线长要求，判断优化目标与实际违规，复核修复前后的驱动、时序和物理结果。
---

## 第 24 课时｜Post-CTS DRV 修复与时钟/数据路径质量 {#l24}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：DRV 分类与修复。
- 交付：一件 DRV 故障的目标与连带影响。
- 跟做范围：区分 Clock Net 与 Data Net。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**06 段第 28–40 与 73–98 行**　区分固定的时钟网络和可修复的数据网络，从活动 View 找 Max Transition/Capacitance 的对象。处理共享时钟分支时，还需复查所有相关 Skew Group 与时序。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-postcts)
:::

:::scene 驱动端只带三个引脚，为什么信号边沿还这么慢？
扇出先看带了几个接收端，负载看引脚和连线合起来有多大电容，转换时间看电压完成一次上升或下降花多久。三者相关，但必须分别读报告。
:::

:::goal 从一条电气违例读出限制值、实际值、超出量和可能原因。
:::

### 一、什么是 DRV？为什么 CTS 后必须检查？

> **一句话说清这一课**：CTS 插了一堆缓冲器、时钟网也变长了，**边沿可能变慢、电容可能超限、扇出可能太大**——这些就是 DRV（设计规则违例）。这一课教你怎么读 DRV 报告、怎么修（换驱动、插缓冲、调扇出上限），修完还要回头查 Setup/Hold。

打个比方：新接了一堆水管和接头后，要检查三件事——**水流是不是变细了**（Transition 太慢）、**总水量是不是超了管子容量**（Max Cap）、**一个龙头是不是接了太多户**（Max Fanout）。三样都是「物理规则」，不修好后面布线必出事。


:::fig stage3-l22-1.png | 图 1：Max Transition、Max Capacitance、Max Fanout 三类电气规则的对照图。
:::

DRV 全称 Design Rule Violation，中文叫设计规则违例。本课把三种常见电气约束和项目线长要求一起排查。先取同一个视图、同一条网的报告，再决定改哪里。

| 类型 | 中文 | 检查什么 |
|---|---|---|
| Max Transition | 最大信号转换时间 | 信号边沿是否太慢 |
| Max Capacitance | 最大电容 | 驱动端负载电容是否超限 |
| Max Fanout | 最大扇出 | 输出端负载是否超过允许范围 |
| Max Length | 最大线长 | 依据项目定义核对总长、分支或单段，可能需要独立的长线报告 |

#### 只看边沿，就能判断整条网合格吗？

以下是独立的读表练习。假定项目要求 Slew ≤ 100 ps、负载 ≤ 50 fF、直接接收脚 ≤ 16、最长分支 ≤ 300 µm。这里先按脚数计算扇出，实际要查工具的计数或权重定义。四个数字都用于练习判断，不是 40 nm 通用签核值。

| 时钟网 | Slew | 负载 | 接收脚 | 最长分支 | 下一步 |
|---|---|---|---|---|---|
| A | 92 ps | 62 fF | 4 | 250 µm | 边沿合格，电容超限。拆分负载并看 pin cap 与 wire cap |
| B | 88 ps | 38 fF | 2 | 430 µm | 扇出很小，线仍太长。检查绕障、层选择和驱动位置 |
| C | 116 ps | 46 fF | 12 | 200 µm | 只有边沿过慢。先看输入 Slew、驱动档位和 RC，再决定是否换单元 |
| D | 96 ps | 44 fF | 20 | 120 µm | 电容和边沿都合格，仍要按项目扇出要求拆分或重新聚类 |

**再判断一个容易误读的结果。** 若第 21 课把 Leaf 优化目标设为 80 ps，而报告里真正生效的电气上限是 100 ps，测到 92 ps 说明没达到更紧的优化目标，单看这一项却没有超过 100 ps。把目标值、规则上限和实际测量值分成三列记录。

修复后还要检查前一级。放大本级可能让它的输出变快，也可能把更大的输入电容留给上一级。两级都合格以后，复核相邻分支的偏斜、Setup、Hold、最小脉宽和功耗，再决定保留哪版。

#### 1.1 DRV 和 DRC 有什么区别？

- DRV：主要检查电气约束，例如 Transition、Capacitance、Fanout。
- DRC：主要检查物理几何规则，例如金属间距、线宽、Via、短路和天线效应。

**必须记住** Post-CTS DRV 全部通过，不代表 Detailed Routing 的 DRC 已经全部通过。两者必须分阶段验收。

#### 1.2 DRV 修复的整体思路

- 找到违反约束的 Net 或 Pin。
- 查看实际值和允许值。
- 判断是 Driver 太弱、负载太大，还是 Fanout 太多。
- 选择 Resize、Buffer Insertion 或其他适当修复方式。
- 重新运行时序和 DRV 报告。
- 确认 Setup、Hold 没有因为 DRV 修复而恶化。

:::term Max Transition | 最大转换时间
限制上升沿和下降沿在指定电压阈值之间跨越的时间。边沿过慢可能增加下一级延迟和短路功耗，时钟路径和数据路径应分别检查。
:::

:::term Max Capacitance | 最大负载电容
检查驱动端看到的负载是否超过有效上限。简化估算可把接收脚电容和连线电容相加，实际值按当前寄生参数和分析模型读取。
:::

:::term Max Fanout | 最大扇出
检查输出驱动的负载数量或加权负载总和是否超限。扇出相同的网络，电容和边沿速度可能差很多。
:::

:::term Max Length | 最大线长
按项目规定检查连接长度。优化器目标、预估长度和最终布线验收值需要分别记录。
:::

#### 1.3 同一条网报了三项超限，先动哪里？

沿用[第 15 课的数据网](/lesson/03-44-innovus-lesson13/#concept)。8 个接收脚没有超过扇出上限 16，电容为 0.55 pF，超过 0.50 pF。数据边沿需要 460 ps，比 400 ps 慢了 60 ps。长度估计 430 µm，比项目示例的整网要求多 30 µm。

**先看布局和连接。** 假设发现 6 个负载就在附近，另 2 个在 SRAM 对面。点亮这条网，看远端是否绕过宏角。长线本身会增加电阻和电容，负载和驱动强度又会影响转换时间。不能从慢边沿反推一定是金属电阻变大。EM 需要按金属、过孔、电流密度和工艺限值另行检查，单凭这张 DRV 表无法判定。

| 看到的证据 | 先尝试的修改 | 要防的副作用 |
|---|---|---|
| 远端两脚造成长分支 | 尝试改善位置或绕行，必要时给远端分支单独加 Buffer | 分段后总线长未必缩短，别忘记检查新网、单元合法性和 Hold |
| 负载集中、线短，驱动端波形仍慢 | 在库允许范围内比较更强驱动的单元 | 上一级看到的输入电容可能增加，原网实际电容也未必下降 |
| 大量分散的直连负载超出扇出限制 | 按物理位置分簇，让不同 Buffer 分担 | 逐级核对扇出、电容和转换时间，同时检查功耗与面积 |

**复算一次。** 假设只调整位置，线电容从 0.23 pF 降到 0.15 pF。接收脚电容还是 0.32 pF，总计 0.47 pF，距上限还有 0.03 pF。现在只能宣布这项电容检查通过。边沿能否降到 400 ps 以内、长度能否满足要求，都要重新测量。

时钟网如果出现同类问题，先确认它在树上的位置、允许的时钟单元和 CTS 优化策略，改后还应检查 Skew、Latency 和[最小脉宽](/lesson/03-48-innovus-lesson17/#concept)。

### 二、Max Transition：最大信号转换时间

**先看例子**　两根线都接三个输入脚，每脚 2 fF。短线寄生 4 fF，总负载约 10 fF。长线寄生 24 fF，总负载约 30 fF。同一驱动下，后一根线的边沿更容易变慢。

:::fig stage3-l22-2.png | 图 2：快边沿与慢边沿对比；慢边沿可能违反 Max Transition。
:::

Transition 就是信号从低电平变成高电平，或者从高电平变成低电平所经历的转换时间。

| 情况 | 特点 | 结果 |
|---|---|---|
| 边沿很快 | Transition 较小 | 通常更容易满足最大转换时间 |
| 边沿很慢 | Transition 较大 | 可能违反 Max Transition，增加延迟和不确定性 |

#### 2.1 为什么 Transition 会超限？

- 驱动 Buffer 太弱。
- 网络连接的负载太多。
- 网络线长太长。
- Wire Capacitance 太大。
- 上一级输入 Transition 本身就比较慢。
- 驱动单元选择不合理。

#### 2.2 如何检查 Max Transition？

```tcl
# 查看所有 Max Transition 违例
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
```

重点关注发生违例的 Pin、所属 Net、实际 Transition、最大允许值、违例程度和当前 Analysis View。

#### 2.3 Transition 修复方法

| 方法 | 作用 |
|---|---|
| Buffer Upsize | 增强驱动能力 |
| Buffer Insertion | 将大负载分成多个小负载 |
| 减少 Fanout | 减轻单个 Driver 的负担 |
| 优化网络结构 | 缩短过长的网络 |
| 更换合适单元 | 使用满足库约束的驱动单元 |

**约束不能随意改** 不能随意降低 set_max_transition 的约束值来掩盖实际违例，也不能随意放宽约束让报告变绿。必须遵循项目 SDC 和 Liberty 的真实要求。

### 三、Max Capacitance：最大电容

:::fig stage3-l22-3.png | 图 3：Driver 输出端看到的 Pin Capacitance 与 Wire Capacitance。
:::

把一个 Buffer 的输出想象成一台水泵，它需要推动后面的负载。负载越多、线路越长，驱动端看到的总电容通常越大。

简化理解：

C_total = C_pin + C_wire

- C_pin：下游单元输入 Pin 的电容总和。
- C_wire：网络布线产生的寄生电容。

实际寄生提取和时序分析还可能涉及耦合电容及有效电容模型。

#### 3.1 教学计算示例

假设某个 Buffer 的输出允许最大电容为 0.08 pF，实际连接后的负载为 0.10 pF。

0.10 pF > 0.08 pF，因此发生 Max Cap Violation。

**数值提醒** 0.08 pF 只是教学示例，不是你的 40nm PDK 实际参数。

#### 3.2 如何检查 Max Capacitance？

```tcl
# 查看所有最大电容违例
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
```

重点关注违例 Pin、所属 Net、实际电容、最大允许电容、违例程度和当前 Analysis View。

#### 3.3 Max Cap 修复方法

- 增强 Driver 驱动能力。
- 插入 Buffer，分担负载。
- 减少不合理的单点高负载。
- 优化网络拓扑和布线长度。
- 检查是否有不合理的负载建模。

**前后级联动** 增大 Driver 可能会增加前一级的输入电容，所以修复当前 Net 后，还必须检查前一级 Net 是否产生新的 DRV。

### 四、Max Fanout：最大扇出

:::fig stage3-l22-4.png | 图 4：一个 Driver 直连太多 Sink，与 Buffer Tree 分担负载的对比。
:::

Fanout 表示一个驱动端需要驱动的负载数量或负载权重。Fanout 太大时，一个单元可能无法稳定驱动所有下游负载。

#### 4.1 Fanout 太大的典型例子

- 一个 Reset 信号连接大量寄存器。
- 一个 Enable 信号控制很多模块。
- Test Mode / Scan Enable 信号连接大量单元。
- 某些控制信号跨越很大的物理范围。

#### 4.2 如何检查 Max Fanout？

```tcl
# 查看所有 Max Fanout 违例
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
```

Fanout 规则可能采用负载权重，不一定等于肉眼看到的 Pin 数量。需要结合库模型、SDC 和报告字段理解。

#### 4.3 Fanout 修复方法

- 在合适位置插入 Buffer Tree。
- 将一个大 Fanout Net 分成多个局部支路。
- 根据驱动能力和物理位置选择 Buffer。
- 重新检查每一级 Buffer 的 Max Transition 和 Max Cap。

**Innovus 特别注意** Cadence Innovus 19.11 用户指南说明：optDesign 默认不修复 Fanout 违例，需要提前打开 setOptMode -fixFanoutLoad true。

### 五、Clock Net 与 Data Net：两类网络不能混淆

:::fig stage3-l22-5.png | 图 5：Clock Path 由 CCOpt / CTS 管理，Data Path 由 Post-CTS 优化流程处理。
:::

| 对象 | 主要管理流程 | 遇到 DRV 时的处理思路 |
|---|---|---|
| Clock Net | CCOpt / CTS Clock Tree | 先检查 Clock Tree、Sink、Clock Cell、Route Type 和时钟目标 |
| Data Net | Post-CTS optDesign | 根据 DRV 类型检查 Driver、Load、Fanout 和数据路径 |

如果违例对象是 Clock Net，不要简单地把它当作普通 Data Net 处理。先确认它属于哪棵 Clock Tree，再检查 CCOpt 配置和时钟树结果。

如果违例对象是普通 Data Net，可以按项目流程使用 optDesign -postCTS -drv 修复。

**操作原则** 先识别对象类型，再选择优化流程。不要在 Clock Net 上随意手工插入普通 Buffer，避免破坏时钟树平衡和 CCOpt 数据库。

### 六、DRV 报告：如何读懂违例结果？

**跟做提示**　选一根超限的时钟网，抄下发生在哪个引脚、上升还是下降、实际值和上限。先分辨电容主要来自线还是接收脚，再决定分段还是分担负载。

**实操记录表**　选同一条网络，记录驱动脚、最差负载脚、分析视图、上升或下降、单位、限制来源和实际值。以下只填写第 15 课已知的教学数据，修复后没有报告的项保留“待查”。

| 项目 | 修改前 | 修改后 | 通过条件 |
|---|---|---|---|
| Data Rise | 460 ps | 待查 | ≤ 400 ps，另查下降沿 |
| Cap | 0.55 pF | 0.47 pF | ≤ 0.50 pF |
| Fanout | 8 | 8，假设连接未变 | 按本例直连数 ≤ 16 |
| 整网线长 | 430 µm | 待查 | 本例 ≤ 400 µm，注明估算还是实测 |

下面三项报告对应电气约束。长线按项目指定的网络长度报告复查，最小脉宽按时序检查报告复查。空白项不填 0。

:::fig stage3-l22-6.png | 图 6：DRV 报告格式教学示意，数值均为虚构数据。
:::

DRV 报告的任务是告诉你：哪个约束被违反、哪些 Net / Pin 违反、违反多少、当前使用哪个 Analysis View。

#### 6.1 分别生成三类报告

```tcl
# Max Transition
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
# Max Capacitance
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
# Max Fanout
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
```

不同 Innovus 20.10 补丁和项目环境可能存在选项差异，执行前用本机 help report_constraint 核对。

#### 6.2 从 optDesign Summary 观察 DRV

Innovus optDesign 的最终 Summary 会列出 Max Cap、Max Transition、Max Fanout 等违例数量，并可将报告写入 -outDir 指定目录。

| Summary 字段 | 检查内容 |
|---|---|
| max_cap | 最大电容违例数量和最差违例程度 |
| max_tran | 最大转换时间违例数量和最差违例程度 |
| max_fanout | 最大扇出违例数量和最差违例程度 |
| WNS / TNS | DRV 修复后 Setup / Hold 是否受影响 |
| Density / Overflow | 是否因为新增单元造成局部拥塞 |

**不要把空报告当通过** 确认当前设计已加载、活动 View 正确、报告覆盖范围完整，并确认命令真正执行了相应检查。

### 七、Buffer Sizing：为什么要选择合适驱动能力？

:::fig stage3-l22-7.png | 图 7：弱 Buffer 与合适驱动 Buffer 的对比。
:::

当 Driver 太弱时，输出端的转换时间可能变长。工具可以通过 Cell Resize 将单元换成更合适的驱动强度。

| 调整方式 | 收益 | 代价 |
|---|---|---|
| BUF_X1 → BUF_X2 | 增强驱动能力，可能改善 Transition / Cap | 面积、功耗、前级输入电容增加 |
| BUF_X2 → BUF_X4 | 可驱动更大负载 | 可能产生不必要的面积和功耗 |
| 插入额外 Buffer | 分担负载、缩短单级驱动范围 | 增加单元、布线和局部拥塞 |

#### 7.1 为什么不能一味选择最大 Buffer？

- 更大的 Buffer 通常具有更大的输入电容，会增加前一级负载。
- 单元面积增加，可能使局部 Placement Density 变高。
- 动态功耗可能增加。
- 新增 Buffer 可能改变数据路径延迟和 Setup / Hold。
- 过强驱动不一定是最小面积或最小功耗的实现。

**正确原则** 选择满足电气约束、时序约束和项目功耗 / 面积预算的最小合适驱动能力，而不是无条件选择最大驱动单元。

### 八、Post-CTS DRV 修复流程

:::fig stage3-l22-8.png | 图 8：备份、报告、定位、修复、复查和验收的闭环。
:::

- 备份当前 Post-CTS 数据库。
- 生成 Max Transition / Max Cap / Max Fanout 报告。
- 识别违例对象是 Clock Net 还是 Data Net。
- 分析 Driver、Load、Wire、Fanout 和物理位置。
- 执行项目批准的 DRV 修复命令。
- 重新运行 Setup / Hold / DRV 报告。
- 确认面积、功耗和局部拥塞没有超出项目预算。
- 保存修复后的数据库和报告。

### 九、Innovus 20.10：optDesign -postCTS -drv

Cadence Innovus User Guide 19.11 明确列出以下命令用于只修复 DRV：

```tcl
# 只修复 Post-CTS DRV
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
```

这与下面的命令不同：

```tcl
# Post-CTS 综合优化：包含 DRV、Setup / Hold 等优化
# 执行时钟树后优化，具体范围取决于当前模式。
optDesign -postCTS
```

如果当前只想进行 DRV 修复，应明确使用 -drv，避免无意中启动更广泛的时序优化。

**Fanout 提醒** 默认 optDesign 不修复 Fanout。若项目 Flow 需要 Fanout 修复，必须按要求提前设置 setOptMode -fixFanoutLoad true。

### 十、Max Fanout 修复的特殊配置

```tcl
# 开启 Fanout Load 修复
# 必须在 optDesign 运行之前设置
# 调整当前阶段优化器设置。
setOptMode -fixFanoutLoad true
# 然后按项目阶段运行优化
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fanout
```

Cadence 19.11 用户指南建议从第一次 optDesign -preCTS 开始，一直到最后一次 optDesign -postRoute 之前保持该模式设置。

**本课实际操作提醒** 如果之前没有打开 Fanout 修复选项，不要假设现在设置后就自动补齐所有历史阶段的优化。先核对项目 Flow 和当前数据库状态，再决定是否进行增量修复。

### 十一、DRV 修复后：重新检查 Setup / Hold

DRV 修复会改变 Buffer、Cell Size、Net Topology 和负载，因此必须重新进行时序分析。

```tcl
# 修复前 Setup
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postCTS_setup_before_drv
# 修复前 Hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_before_drv
# 执行 DRV 修复
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir reports/postCTS_drv_fix
# 修复后 Setup
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir reports/postCTS_setup_after_drv
# 修复后 Hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold_after_drv
```

| 检查项目 | 修复前后都要确认 |
|---|---|
| Setup WNS / TNS | 是否因 Driver Resize / Buffer Insertion 变差 |
| Hold WNS / TNS | 是否因数据路径变化产生新的 Hold 违例 |
| Max Transition | 是否全部满足项目电气约束 |
| Max Capacitance | 是否全部满足项目电气约束 |
| Max Fanout | 是否全部满足项目电气约束 |
| Area / Density | 新增单元是否导致面积和拥塞超预算 |

### 十二、GUI：Innovus 20.10 菜单定位

:::fig stage3-l22-9.png | 图 9：真实 Innovus 20.10 主界面，标注 Timing / Clock 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复[第 22 课](/lesson/03-51-innovus-lesson20/#l22) CTS 完成并保存的 Post-CTS 数据库，或使用当前 Post-CTS 修复分支。
- 确认底部不再显示 Not in Memory。
- 点击顶部 Timing 菜单，查找 Timing / Constraint 报告入口。
- 点击 Clock 菜单，查找 Clock Tree 相关检查入口。
- 在 Tcl Console 中运行 report_constraint，分别检查三类 DRV。
- 运行 optDesign -postCTS -drv 前先保存 Checkpoint。
- 修复后重新生成 DRV 和 Timing 报告。

这张空会话截图只用来找菜单入口。从电气检查报告选一条超限记录，记下实际值、上限和单位。

### 十三、常见 DRV 修复问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Max Transition 仍超限 | Driver 太弱、负载太大、Wire 太长 | 检查 Driver、Load、Net Length、Buffer Sizing |
| Max Cap 修复后又出现新的 Max Tran | Driver 变大或网络拓扑改变 | 重新检查前一级和当前级的负载 |
| Max Fanout 没有减少 | 未打开 fixFanoutLoad，或对象受限制 | 核对 setOptMode -fixFanoutLoad true |
| Buffer 插入失败 | 局部没有合法位置或实例受 Dont Touch 保护 | 检查 Placement Density、Blockage 和 Dont Touch |
| DRV 修复后 Setup 变差 | Resize / Buffer 改变数据路径延迟 | 重新分析关键 Setup Path |
| DRV 修复后 Hold 变差 | 数据路径最小延迟或 Clock / Data 关系变化 | 重新运行 Post-CTS Hold 分析 |
| Clock Net 仍有 DRV | 时钟树本身的约束、Cell 或 Route Type 问题 | 用 CCOpt / Clock Tree 专项流程定位 |
| DRV 清零但 DRC 仍有违例 | 电气检查通过不等于几何布线通过 | 进入 Detailed Route 后做 DRC / Antenna 检查 |

**重要区别** Post-CTS DRV 优化不是 Detailed Routing 的几何 DRC 修复。短路、Spacing、Via Enclosure、Antenna 等问题需要在相应布线和验证阶段处理。

### 十四、完整 Tcl：Post-CTS DRV 检查与修复模板

下面是教学模板。建议在 Post-CTS 数据库副本上执行，并替换 Run ID、目录和项目 Flow 设置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - PostCTS DRV Check / Fix
# 教学模板：所有命令需在本机 help / man 核对
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "postcts_drv_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save a clean checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/before_drv_fix.enc"
# 2. Timing baseline
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_before"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_before"
# 3. Report DRV violations separately
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
# 4. Fanout repair mode
# Enable according to the project flow before optDesign.
# 调整当前阶段优化器设置。
setOptMode -fixFanoutLoad true
# 5. Repair only DRVs
# 第 1 行　执行时钟树后的 DRV 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -drv \
    -outDir "$rpt_dir/drv_fix"
# 6. Re-run DRV reports
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_transition \
    -all_violators
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_capacitance \
    -all_violators
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　筛选关注的电气设计规则违例类型。
# 第 3 行　给主命令传入 -all_violators 这一配置项。
report_constraint \
    -drv_violation_type max_fanout \
    -all_violators
# 7. Re-check timing after repair
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup_after"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold_after"
# 8. Save reviewed database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/after_drv_fix.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "POST-CTS DRV REVIEW FINISHED: $run_id"
```

**Clock Net 特别说明** 如果报告中的违例属于 Clock Net，先通过 Clock Tree / CCOpt 专项报告定位，不要直接把普通 Data Net 的修复方法照搬到时钟树。

### 十五、进入 Detailed Routing 前的质量验收

:::fig stage3-l22-10.png | 图 10：Post-CTS 电气 DRV 和 Detailed Routing 几何 DRC 是两道不同检查。
:::

| 验收项目 | 需要提供的证据 |
|---|---|
| Max Transition | 全部活动 View 的 DRV 报告 |
| Max Capacitance | 全部活动 View 的 DRV 报告 |
| Max Fanout | Fanout 报告及修复模式记录 |
| Setup Timing | Post-CTS Setup 报告 |
| Hold Timing | Post-CTS Hold 报告 |
| Clock Tree | Clock Tree / Skew Group 报告 |
| Placement / Density | 合法化、密度和拥塞报告 |
| Database / Log | 修复后的 Checkpoint、Run ID 和 Innovus Log |

**验收原则** 本课只建立进入 Detailed Routing 前的 Post-CTS 电气质量检查方法。具体 DRV 允许值、剩余违例 Waiver 和是否允许进入下一阶段，必须按项目规范决定。

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 版本。
2. 保存 before_drv_fix.enc。
3. 运行 timeDesign -postCTS，保存 Setup 和 DRV 基线报告。
4. 分别运行 Max Transition、Max Capacitance、Max Fanout 报告。
5. 挑选一条 Max Transition 违例，记录 Net、Driver、实际 Transition 和最大允许值。
6. 挑选一条 Max Cap 违例，记录 Driver Pin、总电容和最大允许电容。
7. 挑选一条 Max Fanout 违例，记录输出 Pin、Fanout 负载和下游 Sink。
8. 确认每条违例属于 Clock Net 还是 Data Net。
9. 检查项目是否已打开 setOptMode -fixFanoutLoad true。
10. 按项目 Flow 执行 optDesign -postCTS -drv。
11. 重新运行三类 DRV 报告。
12. 重新运行 Setup / Hold Timing。
13. 比较优化前后 WNS、TNS、DRV 数量、面积、密度和新增 Buffer 数量。
14. 保存 after_drv_fix.enc、报告、Log 和关键违例截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 以为把违例单元换成最大驱动就能修 DRV
**现象**：看到 transition 违例，把相关 buffer 全换成 X16、X20。

**事实**：大驱动确实能改善 transition，但代价是面积和漏电暴涨，而且**可能把别处的密度挤爆**。

**后果**：DRV 修好了，但面积超预算、功耗超标、局部密度上升导致后面 route 绕不通。

**正确顺序**：
1. **先拆扇出**（插 buffer 分担负载）——最省面积的做法；
2. **再考虑 sizing**（换大驱动）——只在拆无可拆时用；
3. 换的时候只动真正必要的几级，不要整条路径全换。
:::

:::pitfall 用数据网络的 DRV 标准去查时钟网络
**现象**：跑 DRV 检查时用同一套 max_transition 约束查时钟和数据，结果时钟一片违例。

**事实**：时钟和数据的要求**根本不同**：

| | 时钟网络 | 数据网络 |
|---|---|---|
| transition | **要求更严**（200ps 量级） | 可以宽一些（400ps 量级） |
| 为什么 | 时钟边沿缓会导致触发器采样出错 | 数据只需在窗口内稳定 |

**后果**：用数据的标准查时钟，时钟看着没问题，实际采样已经不稳；用时钟的标准查数据，会修一堆不必要的违例。

**做法**：分别设置，命令上通常用 `-clock_path` 和 `-data_path` 两个参数区分。
:::

:::pitfall 修完 DRV 不回头看时序
**现象**：DRV 全绿了，直接准备进 route。

**事实**：修 DRV 的动作（插 buffer、换驱动）都会改变延迟，**必然影响 setup 和 hold**。

**后果**：DRV 修好了，setup 或 hold 反而变差，到 route 阶段才发现，改动代价更大。

**做法**：修完 DRV 必须重新报 setup 和 hold，确认两者都没恶化。这也是「DRV → hold → setup」这个顺序里 setup 放最后的原因。
:::

:::pitfall 只看违例数量，不看超了多少
**现象**：报告说有 500 个 transition 违例，觉得太多了，慌了。

**事实**：要看**超了多少**，而不只是数量：

| 情况 | 严重程度 |
|---|---|
| 500 个违例，但只超 1%~2% | 轻微，可能可以 waiver |
| 5 个违例，但超了 50% | **严重**，必须修 |

**后果**：盯着数量去修一堆轻微违例，浪费大量算力和面积；真正严重的几个反而没优先处理。

**做法**：按**超标幅度**排序，先修超得最多的。
:::


:::quiz
实际转换时间 108 ps，上限 90 ps，超出多少？能直接判断是扇出过大吗？|超出 18 ps。还要检查驱动强度、输入边沿、线长和负载。单凭转换时间无法定位原因。
叶子目标 80 ps，实际 92 ps，生效上限 100 ps。这项电气规则违规了吗？|未超过 100 ps，但没有达到更紧的优化目标。其他规则需分别检查。
接收脚合计 0.32 pF，线电容降到 0.15 pF，上限 0.50 pF，能断言边沿也通过吗？|总电容 0.47 pF，电容检查通过。边沿还要读实际转换时间。
加 Buffer 后每段都变短了，整网总长一定减少吗？|不一定。要区分段长和总长，按项目口径复查新旧网络及其连接。
慢边沿能直接判定 EM 违例吗？|不能。还要分析电流密度、金属和过孔结构、工艺限值等。
:::

:::check
- 能列出四类基本 DRV 并说出各自防的是什么问题
- 能说清时钟与数据网络 DRV 要求的差异，以及为什么
- 会用 -clock_path / -data_path 分别设置约束
- 能按优先级选择拆扇出 / sizing / 插 buffer 三种修法
- 知道修 DRV 后必须回看 setup 和 hold
- 看报告会先看超标幅度而不是只看数量
- 能判断哪些 DRV 可以 waiver、哪些必须修
:::

### 上机补充：Post-CTS 遇到 DRV，先判断违规网属于哪里

第 17 课使用 Word 的 Pre-CTS Optimization 窗口定位数据网问题。本课从 `l22_cts.enc` 或课程指定的 Post-CTS 候选开始，在自己的版本选择 Post-CTS 检查入口，确认报告使用传播时钟。把原表里的 Net、Pin、View、Margin 和违反的规则记下来。

:::fig stage3-project-clock-cell-properties.png | 《04 innovus项目》中的真实 Attribute Editor。①读 Name，定位该单元实例。②读 Cell Type，确认库 Master。③核对位置、方向与状态，结合 Clock Tree 报告判断它在哪条分支上。
63,23
63,35
64,58
:::

| 同样是 Max Transition | 第一轮定位 | 试验及回归 |
|---|---|---|
| 数据网的长线或大扇出 | 看 Driver、负载分支及实际线长，确认是否由优化新加位置引起 | 只试一次分支缓冲或等效驱动替换，复查 Setup/Hold 与拥塞 |
| 时钟 Trunk 或 Leaf | 看该 Net 所属树、受影响的 Sink、分支负载及 NDR | 按项目批准的 CTS 调整或 Clock ECO 路线处理，复查所有相关 Skew Group |
| 属性与报告对不上 | 先比 Run ID 和对象全名，再确认 Analysis View 与选中的 Net | 重出同版报告后再决定操作 |

**练习验收**　某课程案例中，时钟叶的 Transition 从 132 ps 降为 98 ps，题设目标 110 ps，另一个 Skew Group 的 Hold WNS 却由 +8 ps 降到 −11 ps。回到基线复查是否动了共享分支，分别保存两个 Group 的受影响 Sink 和 Setup/Hold。
