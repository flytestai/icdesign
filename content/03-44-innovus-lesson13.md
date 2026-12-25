---
id: 03-44-innovus-lesson13
no: 47
stage: 3
title: 第 15 课时｜Placement 基础：标准单元全局布局
en: Lesson 15: Standard Cell Placement and Scan Reordering
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从标准单元、扫描重排和路径分组到 Early Clock Flow（ECF），对照普通布局和早期建树的延迟与拥塞。
---

## 第 15 课时｜Placement 基础：标准单元全局布局 {#l15}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：先恢复第 14 课验收的 PG 库，记录未放置与固定 Macro，运行基础标准单元布局并核对合法化。
- 交付：l15_place_legal.enc、布局前后报告、零未放置与零未豁免合法性违规的证据。
- 跟做范围：所有人都可以完成四级扫描链桌面练习。实机重排仅用于具备扫描链且允许重排的项目。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**04 段第 19–37 与 67–75 行**　从正确 PG 保存点恢复，确认 Macro/IO 固定、标准单元落入合法 Row，再走集成 place_opt_design。自定义扫描过程未提供，查清其生成内容和作用范围再开展扫描重排。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-prects)
:::

### 本课跟做｜从电源网格到合法 Placement

:::fig stage3-l13-6.png | 真实 Innovus 20.10。①从 Place 找到布局入口。②在 All Colors 切换实例、行和约束的显示。
22,5
94,35
:::

1. 恢复 `l14_fp_pg.enc`。对照 PG 交接表核实 Top、MMMC、固定 Macro 与 IO、Blockage 和活动视图。记录移动单元总数及布局前的 unplaced 数。新会话确认没有载入试摆数据。
2. 先保存基线。按第八节用本项目的标准布局动作生成结果，再取得工具的放置状态和合法性报告。项目的集成 `place_opt_design` 可能同时改变网表，变化应单独写入记录。
3. 打开标准单元与 Row 叠层，抽查一个宏角和一个区域边界，确认实例贴合合法 Site。若报告出现 off-row，结合第 9 课的 Site/Row 审计查原因；若位置重叠，先确认 Macro 的固定状态与硬约束。

:::fig stage3-lab-aust-placement.png | AUST 实验手册中的真实 Innovus 布局结果。①观察标准单元集中区域。②边界 Pin 与供电结构用于回查位置。
55,52
79,78
:::

4. 例题：布局前 1,260 个可移动单元未放置。布局后未放置为 0，但 `u_logic/u7` 仍有 1 处 off-row。先检查剪行与 Site，再执行项目允许的局部合法化。完成标志为未放置 0，未豁免违规 0，Macro 坐标和 IO 约束锁定。
5. 用实训包 `place_legal` 节点保存 `l15_place_legal.enc`，把行和 Macro 证据交给[第 16 课](/lesson/03-45-innovus-lesson14/#l16)。截图参照 [AUST VLSI II Lab · Cell Placement](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=110)。


:::scene 所有单元都有坐标了，为什么还要做合法化？
全局摆放先决定单元大致在哪一片，合法化把单元对齐到可用的行和格点、消除重叠，详细摆放再在附近微调。看全图判断分布，放大后检查单元能否真正落下。
:::

:::goal 在同一窗口比较摆放前后，核对行、朝向、重叠与禁放区。
:::

### 一、Placement 是什么？为什么需要 Placement？

> **一句话说清这一课**：Floorplan 和电源都做完了，但几十万个标准单元**还没有具体坐标**。Placement 就是给它们**安排工位**：先粗排（全局布局）、再对齐格线消除重叠（合法化）、最后微调（详细布局），目标是让线短、时序好、别堵。

打个比方：这就像给公司搬工位。**全局布局**是「哪个部门大概坐哪片」；**合法化**是「按格子对齐，别两个人挤一张桌子」；**详细布局**是「换一换左右顺序，让经常沟通的同事坐近点」。搬得好不好，直接影响后面走线（通道）顺不顺。

Placement 中文叫标准单元布局。在 Floorplan 阶段，虽然已经确定了 Core、Macro、IO 和电源网络，但是设计网表中的大量 Standard Cell 还没有最终物理位置。Placement 工具需要根据逻辑连接关系、标准单元面积、时序约束、Core 可用面积、Macro 和 Blockage 的位置、电源网络和布线资源，为标准单元寻找合适的位置。

:::fig place-p5-pdflow.jpg | 图 15-1：经典 Physical Design 全流程示意（Adam Teman, 2018）：网表进入 P&R 工具后，从 Initial Floorplan and Pad Ring → Placement → Clock Tree Synthesis → Detailed Route → Prepare Tapeout，右上角标出 Physical Design 位于综合之后、Signoff 与 Silicon Validation 之前——Placement 是这条链上承上启下的第二步。
:::

:::fig stage3-l13-1.png | 图 15-2：Placement 从 Floorplan 数据库开始，经过布局和检查，形成合法布局结果。
:::

| 阶段 | 主要工作 |
|---|---|
| Floorplan | 确定 Die、Core、Macro、IO |
| Powerplan | 建立 VDD / VSS 电源网络 |
| Global Placement | 计算标准单元的整体布局位置 |
| Legalization | 消除重叠，使单元落到合法 Row / Site |
| Detailed Placement | 局部调整，改善线长和布局质量 |
| Pre-CTS Optimization | 时钟树建立前的时序和设计规则优化 |
| CTS | 建立时钟树 |

用大白话说一遍：

| 阶段 | 大白话 |
|---|---|
| Global Placement | 「哪个部门坐哪片」——粗排，允许暂时挤着 |
| Legalization | 「按格子对齐」——把挤在一起的拉开、错半格的吸回格线上 |
| Detailed Placement | 「微调换位」——在不破坏合法的前提下让线更短 |
| Pre-CTS Optimization | 「布局后的第一轮优化」——调驱动、插缓冲、修时序 |

实际 Innovus 流程可以把 Global Placement、Legalization、Detailed Placement 和 Pre-CTS Optimization 集成在一个命令中，不一定每一步都需要手动执行。

#### 1.1 Placement 主要解决什么问题？

举一个简单例子：假设设计中有四个标准单元 A、B、C、D，逻辑连接关系为 A → B → C → D。如果四个单元相距很远，就可能导致连接线变长、寄生电阻和电容增加、信号延迟增加、关键路径 Setup Slack 变差，以及布线资源占用增加。

**Placement 的目标** Placement 不只是把单元放进去，而是要在面积、线长、时序和拥塞之间取得平衡。

:::term Global Placement | 全局布局
先决定每个单元适合在哪一片。工具会考虑边界、容量和连接关系，但中间坐标可能重叠或未对齐，最终要靠合法性检查确认。
:::

:::term Legalization | 合法化
第二阶段，把全局布局的结果**挪到合法的物理位置上**：放进 Row、对齐 Site、消除重叠。位移有可能拉长关键连线，所以需要复查线长、拥塞与时序。
:::

:::term Detailed Placement | 详细布局
第三阶段，**局部微调**。在合法化基础上做小范围移动，进一步优化线长和时序，但移动幅度受限制（不能破坏合法性）。
:::

:::fig place-p1-coremap.jpg | 图 15-3：全局布局后的芯片全景示意：芯片核心区（Core）内标准单元按行排布，四周被存储器、PLL、接口与模拟/IP 等宏单元包围，中部红色区域是拥塞热点——Placement 要在把单元铺进 Core 的同时控制这类热点。
:::

### 二、认识 Standard Cell、Row 和 Site

在进行 Placement 前，必须理解三个基本对象：Standard Cell（标准单元）、Row（标准单元行）和 Site（标准单元放置的最小网格单位）。

:::fig stage3-l13-2.png | 图 15-4：标准单元、Row、Site 的关系示意图。
:::

#### 2.1 Standard Cell

Standard Cell 是经过标准化设计的基本逻辑单元。常见类型包括：

| 单元类型 | 功能 |
|---|---|
| INV | 反相器 |
| NAND | 与非门 |
| NOR | 或非门 |
| BUF | 缓冲器 |
| DFF | D 触发器 |
| MUX | 多路选择器 |
| AOI / OAI | 复合逻辑门 |

这些单元在前端综合之后，已经存在于网表中。Placement 负责为它们安排物理位置。

#### 2.2 Row 是什么？

Row 是芯片 Core 内部供标准单元放置的一行区域。每一行都有 Row 起始坐标、Row 高度、Row 长度、Row 方向和对应的 Site。标准单元通常沿 Row 水平方向排列。相邻 Row 可能采用 R0、MX 等交替方向，以满足工艺中的电源轨和阱结构要求。

#### 2.3 Site 是什么？

Site 是 LEF 中定义的标准单元放置网格。例如，假设某个教学工艺定义 SiteWidth = 0.2 μm，某个标准单元宽度为 0.8 μm，则：

N = CellWidth / SiteWidth = 0.8 / 0.2 = 4 Sites

也就是占用 4 个 Site。标准单元不能随意放在任意坐标，必须符合工艺规定的 Row 和 Site 网格。

**PDK 提醒** 这里的尺寸仅为教学示例，你的 40nm PDK 必须读取实际 LEF，不能直接使用这些数值。

#### 2.4 一只标准单元到底怎样才算摆对了？

把 Core 想成一排排有刻度的工位。**Row 是哪一排，Site 是这一排的基本格子。** 一张四格宽的桌子，必须找到四个连在一起的空格。两边各空两格，面积够了，桌子还是摆不下。

| 看什么 | 在版图上怎么查 | 最容易误判的地方 |
|---|---|---|
| 朝向 Orientation | 选中单元，核对库允许的朝向、所在行方向和电源轨 | 能放进去的矩形，电源脚未必对得上 |
| 重叠 Overlap | 放大相邻实例边界，结合合法性报告查对象对 | 合法贴边不等于重叠，边界互相侵入才有问题 |
| 行与格 Row / Site | 看原点、步距、行高和连续空格数 | 在 Core 内也可能偏离网格。多倍高单元还要看相邻行 |
| 平面规划约束 | 逐项核对第 8–10 课的硬阻挡、Fence、Region 和固定对象 | 软引导、局部限密、硬禁止的检查方式不同 |
| 单元留白 Cell Padding | 在设置生效的阶段核对对象、左右预留量、附近可用位置 | 比如实体占 4 格、左右各留 1 格，这次摆放按 6 格预算。库里仍是 4 格宽 |
| 禁放边距 Keepout Margin | 量宏边到附近单元的距离，核对四边范围和允许对象 | 宏周围给出线留空不等于禁止所有金属通过。还需查布线阻挡 |

**算一次就记住了。** 如果这一行起点是 10.0 µm，步距 0.2 µm，单元左边放到 10.3 µm，偏移量除以步距为 1.5 格。它可能没有碰到任何邻居，仍然不对齐。10.4 µm 才是一个候选起点，还要继续核对表里其余项目。

### 三、Global Placement、Legalization 和 Detailed Placement

**先看例子**　一排有 10 格，甲占第 2～5 格，乙占第 5～7 格。两者都有坐标，却共用了第 5 格。若第 8 格可用，把乙移到第 6～8 格才消除了这处重叠。

#### 先看全片，再看一排

:::fig placement-notes-2.png | 读图 A · 全局布局。①左图先找固定的绿色宏。②右图看新增的浅色标准单元。③对照宏边和狭窄出口。原课件示意，点击可放大。
20,56
78,75
91,85
:::

**Global Placement（全局布局）先决定谁离谁近。** 左图里宏的位置已经确定，右图里大量小单元有了大致去处。两个单元经常交换数据，靠近可以缩短连线。可如果把所有相关逻辑都挤到 SRAM 出口，后面信号线就难出来。工具要同时照顾线长、时序、可用面积和布线资源。

:::fig placement-notes-3.png | 读图 B · 这次从右往左看。①右侧红圈选中局部。②左侧放大观察单元边界。③再沿同一排看有无错位或相交。图中红圈只是观察窗口。
81,47
36,61
14,83
:::

这张图特别容易看反。**左边是局部放大，右边是全景**。看见一团密集的白线，不能直接下结论说这里拥塞或有重叠。前者要看各层走线需求和容量，后者要查实例边界与放置报告。

#### 再把每个单元落到合法位置

:::fig placement-notes-8.png | 读图 C · 详细布局。①从右图圈定一排。②看左下放大框里单元底边是否齐平。③找两个相邻单元的分界。图源将合法化合在 Detail Placement 中说明。
80,57
24,76
39,84
:::

**Legalization（合法化）** 解决能不能摆。把错了半格的单元吸附到兼容行上，给相互重叠的单元重新找位置。如果这一排没有足够的连续空间，就要找邻近合法位置，或者回查约束是否把空间卡死。

**Detailed Placement（详细布局）** 解决还能不能摆得更好。例如同一排两只单元分别连接左右两侧的逻辑，原来连线交叉。试着互换位置，若线长更短、没有违规、时序也没有恶化，就有保留的理由。这里还没有进入信号详细布线。

| 你要回答的问题 | 看哪个阶段 | 哪份证据最有用 |
|---|---|---|
| 大家应该集中在哪一片 | 全局布局 | 单元分布、估计线长、热点窗口 |
| 每个实例能否留在这个位置 | 合法化 | 未放置数、重叠、行、方向、硬约束 |
| 能否小范围调整得更好 | 详细布局 | 同一窗口的位移、线长、接入、时序和合法性前后对比 |

**记住这一句**：全局布局管「大概在哪」，合法化管「能不能放」，详细布局管「还能不能更好」——三件事，三份证据。

这些是三项工作。具体工具可以一次命令做完，也可能在优化中反复执行。图中把合法化放在详细布局里，和这里拆开讲并不冲突。可以对照 [OpenROAD 的详细布局与留白说明](https://openroad.readthedocs.io/en/latest/main/openroad/dpl/README.html)理解概念，命令以本机 Innovus 版本为准。

### 三之一、Scan Reorder：单元不动，为什么线还能缩短？

:::term Scan Chain | 扫描链
为了让测试设备能设置和观察芯片内部状态，可测性设计（DFT）把选定的扫描寄存器串成一条或多条链。量产结构测试利用这些链移入激励、捕获响应、移出结果。它不能替代对产品全部功能的验证。
:::

#### 第一步，认清一个扫描寄存器

:::fig placement-notes-7.png | 读图 D · 先看下半张图。①左边 D、SI 进入选择器。②SE 控制选择。③时钟触发寄存器。④右侧 Q/SO 表示这个示例共用输出。
14,70
14,80
23,87
36,73
:::

可以把它想成**有两个进料口、一次只选一个、等时钟到了才收货**。以图中高电平选择扫描输入的触发器为例，暂不考虑复位等控制信号。

| 引脚 | 大白话 | 顺着图走一遍 |
|---|---|---|
| D | 正常运算的数据入口 | 来自前面的功能逻辑 |
| SI | 扫描数据入口 | 接上一级的扫描输出，第一节接链入口 |
| SE | 选择这次从哪个入口取数 | 图中 0 选 D，1 选 SI，切换它本身不会让数据前进 |
| CK / CLK | 决定什么时候收下数据 | 有效时钟沿到来时采样 |
| Q | 存下来的值从这里出来 | 可以送给功能逻辑，图中也兼作扫描输出 |
| SO | 扫描数据向下一节传递的位置 | 有些库有独立 SO，有些直接用 Q。看实际单元定义 |

**试着预测一下。** 当前 Q＝0，D＝1，SI＝0。下一有效沿前 SE＝0 时，Q 更新成 1。若改成 SE＝1，Q 更新成 0。SE 只决定选哪一路，不能单靠 SE 判断整颗芯片是否正在测试。

#### 第二步，把几个寄存器串起来

移位时，上一节保存的旧值在下一拍进入后一节。所有触发器同时采样，数据每拍前进一级。典型测试先移入，再切回 D 捕获组合逻辑的响应，最后移出比对。第 27 课会把移位和捕获放到不同的时钟场景里检查。

:::fig placement-notes-4.png | 读图 E · 重排前。①从左上 scanin 找第一节。②顺着一段跨区长连线走。③找到 scanout。红线是扫描连接示意，交叉处不代表短路。
13,51
55,82
93,62
:::

如果连接顺序在物理位置确定前就已经排好，链上相邻的两节可能恰好被摆到了芯片两头。测试数据每次只走一节，线却要穿过大半个模块。

:::fig placement-notes-5.png | 读图 F · 重排后。①仍从左上进入。②沿左侧相邻寄存器向下追。③再看右侧如何连接到出口。重点比较跨区连线，勿把交叉线数当成布线报告。
15,44
26,76
86,59
:::

:::term Scan Reorder | 扫描链重排
在 DFT 允许的范围内，利用单元的物理位置调整扫描串接次序，尽量减少长距离往返。功能逻辑应保持等价，但同一个测试位第几拍到达哪只寄存器可能变化。
:::

#### 第三步，算一遍，再自己移两拍

把四只寄存器放在同一行，横坐标分别是 A＝0、B＝90、C＝10、D＝100 µm。假设链首 A 和链尾 D 固定，中间 B、C 允许换序。只算相邻寄存器之间的水平距离，忽略引脚偏移和绕行。

| 链顺序 | 三段距离 | 总计 |
|---|---|---|
| 原顺序 A → B → C → D | 90 ＋ 80 ＋ 90 | 260 µm |
| 新顺序 A → C → B → D | 10 ＋ 80 ＋ 10 | 100 µm |

四只寄存器的坐标一处都没动，少走了 160 µm。这是几何估算。实际布线要绕障碍、换层，最终收益要拿同口径报告验证。

:::scanlab
:::

#### 第四步，回到工程里判断能不能重排

:::fig placement-notes-6.png | 读图 G · ①左图看跨区长线。②右图看同一范围的走向变化。③复查左下圈中的局部连接。图示用于提出假设，不能据此宣布拥塞或时序已经通过。
23,57
74,57
55,68
:::

图里写的 `scanReorder` 是流程线索。某些流程会在布局中做扫描链优化，另一些流程允许单独处理。先查版本帮助和运行日志，确认这轮已经做过什么。**没有扫描链、没有重排许可或只有固定链段时，跳过重排。** 参考 [Cadence 的 Innovus 扫描重排课程](https://support1.cadence.com/public/docs/content/20452399.html)。

| 操作前后 | 需要回答的问题 |
|---|---|
| 动手前 | 有已插入扫描链的网表吗？链定义来自 ScanDEF 还是其他经过确认的输入？哪些段、端点和锁存器顺序必须保留？ |
| 选择候选 | 能否在当前测试时钟、边沿、压缩分区和电源域规则内换序？距离近也不能擅自跨组。 |
| 改动后 | 沿入口追到出口，核对链数、每链长度、成员和固定段，检查断链、重复与遗漏。核对功能等价、扫描移位与捕获时序。 |
| 交付 | 保留前后链序和网表，把更新后的链映射交给 DFT 团队，确认测试向量重映射或重新生成和验证的安排。 |

**回看 leon 项目。** `usr_disconnect_scan -si_term "SI" -generate_only` 是工程自定义过程。只看到这条调用，无法证明已经断链、重新串链或完成检查。需要看过程定义、实际执行日志和输出网表。基础实训 RTL 没有现成扫描链，本节用上面的四级模型练习。

### 进阶、Multibit Banking 与布局空间

:::term Multibit Banking | 多比特单元合并
将时钟、控制条件和库实现兼容的多个单比特寄存器合并到多比特单元。可能减少时钟负载和面积，但会限制各位独立摆放的自由度。
:::

**3.8 Multibit Banking：把多个相同单元合并**

这是另一个 place 阶段的重要优化：

:::fig proj-image32.png | 图 15-8：Multibit Banking 的原理。四个相同的单比特触发器，合并成一个四比特单元，面积和连线都减少。
:::

**原理** 把多个**完全相同**的 cell 合并成一个多比特单元：

```text
合并前：  [DFF] [DFF] [DFF] [DFF]   ← 四个独立单元，各占一份面积
合并后：  [  DFF ×4（一个单元）  ]   ← 一个单元，共享内部结构
```

| 收益 | 说明 |
|---|---|
| 面积减少 | 合并的单元共享部分内部结构 |
| 连线减少 | 时钟线从 4 根变成 1 根（共享 CK） |
| 功耗降低 | 时钟功耗占芯片功耗很大一块，少 3 根时钟线省很多 |

**代价** 合并后灵活性下降——这四个触发器必须摆在一起，不能分开优化。所以工具会权衡，只在合适的地方合。

**3.9 Runtime：为什么大设计跑得慢**

文档提到一句很实际的话：

> **inst 的数量越多，runtime 就越长。runtime 也看服务器的配置，256G 内存，核心 16。**

| 影响因素 | 说明 |
|---|---|
| 实例数量 | 最直接的因素。100 万个 cell 比 10 万个慢十倍不止 |
| 内存 | 不够会 swap（用硬盘当内存），速度断崖式下降 |
| 核心数 | 有些步骤能并行，核心多就快 |

**实战意义** 所以跑大设计时，「先在小规模数据上把脚本调通」是必须的。**不要拿全芯片去试错**，一次跑 8 小时，试错成本太高。

---

### 三之二、读懂 PlaceOpt 脚本里的名字、负载和路径组

#### 先找出这只 Buffer 是哪一步加的

[第 9 课的属性截图](/lesson/03-69-innovus-lesson38/#practice)里，`WELLTAP_1053` 是实例名，`DECAP8` 是它引用的库单元。布局优化也会创建新实例。假设你看见一只 `PRECTS_BUF_42`，先看脚本有没有约定命名方式。

```tcl
# 给本轮优化新增的实例和网络约定前缀（这条设置本身不会插入 Buffer）
setOptMode -addInstancePrefix "PRECTS_" -addNetPrefix "PRECTS_NET_"
```

| leon 中的优化阶段 | 新实例前缀 | 新网络前缀 |
|---|---|---|
| 04 布局和时钟树前优化 | `PRECTS_` | `PRECTS_NET_` |
| 06 时钟树后优化 | `POSTCTS_` | `POSTCTS_NET_` |
| 08 布线后优化 | `POSTROUTE_` | `POSTROUTE_NET_` |

**名字能缩小查找范围。** 如果后面的流程沿用旧设置、读入已有网表或重命名过，名字也可能误导你。先比对前后快照，确定它首次出现在哪一次运行。再查这个运行的优化日志、连接关系和违例报告，才有依据解释插入原因。

#### 一条网的三个问题 · Fanout、Load、Slew（笔记 1.7）

看一条网时，先把手指放在驱动单元 U1 的输出脚上。沿线往后数，直接接了几个输入脚？再看这些脚和连线一共带了多少电容？最后去波形上量，这个输出翻转一次要多久？这三个问题分别对应 **Fanout、Load 和 Slew**。

:::drvlab edge
同样三个接收脚，每脚 10 fF。线电容从 10 fF 增到 70 fF，总负载从 40 fF 变成 100 fF。按示例模型，20% 到 80% 的转换时间从 55.5 ps 变为 138.6 ps。
:::

#### 1.7.1 Fanout · 只数这一级直接接到的脚

图中 U1 接了三个输入脚，按直接接收脚计数，Fanout = 3。把线电容换成 70 fF，三个脚一个都没变。哪怕两只输入脚恰好在同一个接收单元上，按引脚计数也要算两次。

#### 1.7.1 练习 · 一个 Q 脚只带一个负载，为什么能查到四个终点？

把手指放在发射寄存器的 Q 脚上，只沿这根线走，到 Buffer 的 A 脚就停。直接负载只有一个。现在继续穿过 Buffer，从它的 Y 脚沿下一根网往后走，才会看到四个 D 脚。前一种数法用来查驱动压力，后一种用来估计修改会影响哪些路径。

:::querylab loads
Q 直接驱动 BUF/A。BUF/Y 再驱动四个 D 脚。Q 的直接扇出为 1，沿有效时序弧能到达 4 个终点。
:::

反过来看，假如 R0/D 的上游有个二选一的 MUX，虽然 D 脚那根线只有一个驱动，能送数据给它的寄存器却可能有两组。**Fanin 看上游来源，Fanout 看下游去向。** 先说清楚你查的是一根网，还是允许穿过组合门继续追踪。到[第 17 课实操](/lesson/03-46-innovus-lesson15/#practice)比较两种结果。

**约束怎么对？** `set_max_fanout` 限制扇出负载。若库中三只输入脚的 `fanout_load` 分别是 1、1、2，直接计数为 3，加权值为 4。先核对项目使用哪种口径。这个权重没有电容单位。

#### 1.7.2 Load · 电压变化时要给多少电容充放电

在简化模型里，输出端总负载约等于所有接收脚输入电容之和，加上金属线、过孔等互连形成的等效电容。1 pF = 1,000 fF。把刚才的三只接收脚保留，再比较三次。

| 操作 | 接收脚总电容 | 线电容 | 总负载 |
|---|---|---|---|
| 3 个脚，短线 | 3 × 10 fF | 10 fF | 40 fF，即 0.040 pF |
| 3 个脚，长线 | 3 × 10 fF | 70 fF | 100 fF，即 0.100 pF |
| 只留 1 个脚，仍是长线 | 1 × 10 fF | 70 fF | 80 fF，即 0.080 pF |

最后一行只有一个负载脚，电容却是第一行的两倍。想在相同时间内完成相同电压变化，更大的电容需要更大的平均充放电电流。若驱动不变，边沿通常会变慢。芯片里还要考虑分布电阻、耦合、外部负载和工具的有效电容模型。报告已给总量时不要再加一次 Wire Cap。

`set_max_capacitance` 规定允许的电容上限。假设上限为 0.090 pF，第二行超出 0.010 pF。看 `reportCapViolation` 或项目对应报告时先确认命令来源、驱动脚、分析视图、单位以及生效的上限，再判断超了多少。

#### 1.7.3 Slew · 在波形上量两个时刻的差

图中绿色曲线表示电压，横轴是时间。选上升沿，找到电压越过 20% 和 80% VDD 的两个时刻，后者减前者就是这段转换时间。切到下降沿就从 80% 量到 20%。若 VDD 为 0.8 V，这两条线对应 0.16 V 和 0.64 V。

**跟着点。** 选 3 个脚、10 fF 线电容，上升沿从 20% 到 80% 用时约 55.5 ps。把线电容换成 70 fF，约为 138.6 ps。保持电路不动，只改成 10%–90%，读数又变成约 219.7 ps。最后一次变化来自量法。对照两份报告前要确认阈值相同。

本图为理想阶跃驱动的一阶 RC 模型，固定等效电阻 1 kΩ，仅改变电容。时间常数 τ = R × C，20%–80% 的转换时间约为 1.386τ。这里故意让上升和下降对称。真实单元的上拉、下拉和输入边沿可能不同。查库里的 `slew_lower_threshold_pct_rise`、`slew_upper_threshold_pct_rise` 和对应的 fall 项，并核对库的换算约定。可参照 [Liberty 2020.09 阈值定义](https://zao111222333.github.io/liberty-db/2020.09/reference_manual.pdf#page=31)。

**数值小代表用时短。** 例如 0.12 ns 就是 120 ps。慢边沿会改变下一门的延迟，可能增加短路功耗。Setup 和 Hold 要分别重查，单靠 Slew 不能断言两者都变差。极快的边沿也可能增加串扰和功耗压力。工程目标是在满足规则和时序的前提下控制代价。

传统 SDC 常用 `set_max_transition`。笔记里的 `set_max_slew` 可能属于另一套工具接口或项目封装，查本机帮助后再决定用法。下文“跟做实操”提供约束与单位核对示例。

**留一道判断题。** 只看见 PRECTS 前缀和扇出下降，能说两只 Buffer 专门用来修 Max Fanout 吗？先查优化日志，也可能是为了解决长线、电容或转换时间问题。

#### Group Path 把同类时序路径放到一起比较

假设全设计最差的一条寄存器路径是 −120 ps，另有一条穿过模块的接口路径是 −80 ps。只看全局第一名，容易漏掉接口问题。先按路径起点和终点分组，就能分别看到两组的最差路径。

| 组名 | 起点 → 终点 | 看到违例先查什么 |
|---|---|---|
| in2reg | 输入端口 → 寄存器 | 外部送来的数据已经用掉了多少时间 |
| reg2reg | 寄存器 → 寄存器 | 组合逻辑层数、长线和两端时钟 |
| reg2out | 寄存器 → 输出端口 | 给下一级模块预留的时间是否足够 |
| in2out | 输入端口 → 输出端口 | 直接穿过模块的组合逻辑和两端接口预算 |

**先拆开看你会在 04 脚本里遇到的两行。** 第一行定义成员，第二行指定工具优化时对这组的关注程度。以下为 Innovus 传统命令写法，已有路径组时先核对定义。

```tcl
# 把输入直接到输出的路径单独归为 in2out 组
group_path -name in2out -from [all_inputs] -to [all_outputs]
# 该组只给较低优化力度，但时序检查照样保留
setPathGroupOptions in2out -effortLevel low
```

方括号让 Tcl 先取得端口集合。`-from` 指定从哪里开始，`-to` 指定在哪里结束。输入经过一个与门直接到输出，属于 in2out。中间经过一只普通边沿触发器，就要拆成 in2reg 和 reg2out 两段看。工具只会对实际存在且符合时序关系的路径进行分析。

**把另外三组补齐。** 下面沿用 leon 示例。实际工程要核对时钟、复位和测试端口是否混入通用集合，以及寄存器集合是否包含宏或锁存器。

```tcl
# 四类路径分组：寄存器内部、输入到寄存器、寄存器到输出
group_path -name reg2reg -from [all_registers] -to [all_registers]
group_path -name in2reg  -from [all_inputs]   -to [all_registers]
group_path -name reg2out -from [all_registers] -to [all_outputs]
# 本轮把内部路径当优化重点，接口组给低力度但仍要逐视图看 Slack
setPathGroupOptions reg2reg -effortLevel high
setPathGroupOptions in2reg  -effortLevel low
setPathGroupOptions reg2out -effortLevel low
```

**接口路径很差怎么办？** 先检查输入输出延迟、参考时钟和例外约束。若接口预算正确且确实关键，就有理由提高该组的优化力度。`low` 不能把 −80 ps 改成合格，`high` 也不能补上缺失的约束。看不到路径时先排查端口集合、连通性和约束覆盖。

#### 同一颗 SRAM，为什么要拆成 reg2mem 和 mem2reg？

假设设计里有一颗同步存储器 `u_sram`。先用一位数据练习。下面是两个方向，各自都有独立的时序检查。

| 路径组 | 从哪里出发 | 到哪里检查 | 对应问题 |
|---|---|---|---|
| reg2mem，送入宏 | 发射寄存器的有效时钟沿，经 Q 和数据逻辑 | SRAM 的 DIN、ADDR、WE 等有时序检查的输入脚 | SRAM 采样前来得及吗？采样后旧值守得住吗？ |
| mem2reg，从宏读出 | SRAM 的有效读时钟沿，经 CK→Q 读出弧和数据逻辑 | 接收寄存器的 D 脚 | 读出的数据能否赶上接收端？新值是否过早到达？ |

**不要把 reg2mem 直接翻译成“写数据”。** 读请求送到 SRAM 的地址和控制也可能属于这个方向。读写分离的双口宏要按实际端口、有效时钟和库时序弧分开看。异步读宏没有本例的同步读出弧，需按实际路径建组。

**分组以后怎么调？** `group_path` 决定看哪些路径，`effortLevel` 影响优化投入，`weight` 是相对权重。权重 2 不等于多给 2 ps，也不能保证获得两倍收益。组多时先检查重叠，特别是 `all_registers` 是否已把宏收进去。只有本版命令或项目封装明确支持相应 priority 语义时才设置，不能因为组多就随意附加 `-priority`。对照 [Innovus 19.11 路径组说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1184)。

**自动调权怎么试？** 先把同类路径合并，固定网表、视图和起始数据库。脚本按组记录 WNS、TNS、违例端点数和运行时间。若一个组连续两轮超出本组预算且主要瓶颈可由布局改善，只提高这一组一档，设权重上限和最大试验轮数。若关键邻组跌破预算、拥塞变差或本组没有改善，恢复上次配置。这个办法需要项目脚本实现。对只有一条异常路径的情况，先查真实原因，避免让所有组同时加权。

此外，mem2mem、reg2cg 等分组需要根据宏连接和门控检查单独确认。

#### 从“带几个”到“带不带得动” · 四项常查规则

DRV 是 Design Rule Violation，设计规则违例。读 Place 的报告时，把一条网想成一个输出脚通过金属线给多个输入脚送信号。顺着驱动端、连线和接收端，把以下四个问题分开问。

| 检查 | 先问一句 | 在报告里对比什么 |
|---|---|---|
| Max Transition，最大转换时间 | 这个边沿翻转得够快吗？ | 在库规定的电压阈值间，上升或下降用了多久，是否超过允许值 |
| Max Fanout，最大扇出 | 这一级直接带了多少负载？ | 负载个数或库规定的加权负载和，与限制比较 |
| Max Capacitance，最大负载电容 | 输出脚给这些负载充放电有多吃力？ | 接收脚输入电容、连线电容等带来的总负载，与该脚有效上限比较 |
| Max Length，最大线长 | 这段连接是否绕得太远？ | 先确定项目看的是整网总长、单条分支还是缓冲器之间的一段，再查长度和单位 |

前三项是常见电气检查。第四项在一些项目中属于物理实现或优化要求，可能另出长线报告。看到前三项全为 0，还要核对项目有没有单独的线长规则。布线后的金属间距和线宽则去看几何 DRC。

**把四项放到同一条数据网上算一次。** 假设按接收脚数计，8 个脚各为 0.04 pF，估算线电容 0.23 pF，报告显示上升转换时间 460 ps，项目按整网总长估算为 430 µm。下表只用于练习。

| 项目 | 实际值 | 教学上限 | 判断 |
|---|---|---|---|
| 扇出 | 8 | 16 | 通过 |
| 电容 | 8 × 0.04 ＋ 0.23 ＝ 0.55 pF | 0.50 pF | 超 0.05 pF |
| 数据上升沿 | 460 ps | 400 ps | 慢了 60 ps |
| 整网估计长度 | 430 µm | 400 µm | 超 30 µm |

**只有 8 个负载，怎么还会超？** 8 个接收脚可能散落在模块两头，光是走线就贡献了 0.23 pF。此时优先找远端负载和绕行的位置。把最大扇出从 16 放宽到 32，物理连线、电容和波形都不会因此改善。[第 24 课](/lesson/03-53-innovus-lesson22/#concept)会沿用这条网比较修复方法。

想让工具多关注某条路径，先分清调整优先级和改变分析约束。到[第 17 课的修复实验](/lesson/03-46-innovus-lesson15/#practice)用同一组路径比较。

### 四、Placement Density：布局密度是什么？

:::fig place-p4-quality.jpg | 图 15-9：放置质量的五项评估指标：总线长 WL（各网络互连长度之和）、拥塞（布线资源的需求/供给比）、单元密度（单元面积 / 区域面积）、时序关键路径（最长延迟路径与裕量 T_req − T_path）、电源完整性（IR Drop ΔV=I·R 与电源噪声）；左图为带拥塞热图与关键路径标注的布局全景。
:::

Placement Density（布局密度）描述某个区域内标准单元占用可放置面积的程度。密度高时，先看引脚和布线资源是否吃紧。密度低时，也要看是否为穿越线留出了必要空间。

:::fig stage3-l13-4.png | 图 15-10：Placement Density Map 局部密度热图示意。所有百分比均为教学数据，不是实际 Innovus 报告。
:::

#### 4.1 全局利用率与局部密度

可以先用一个简化概念理解：

平均利用率 ≈ Standard Cell 总面积 / 可放置面积

实际 Innovus 报告中的 Core Utilization、Effective Utilization 和局部 Bin Density 定义并不完全相同。Blockage、Macro、Halo、固定单元和 Cell Padding 都可能影响可放置面积。阅读报告时必须看清字段定义，不能把一个平均百分比当成所有局部区域的密度。

**记住这一句**：看密度先看热图，再看平均数——平均数会把局部 95% 的尖峰藏起来。

#### 4.2 为什么局部密度比平均值更重要？

例如整个 Core 平均利用率为 60%，但某个局部 Bin 已经达到 90%。这个区域仍可能发生：

- 标准单元难以继续移动。
- 信号 Pin Access 受限。
- 布线通道不足。
- Buffer 插入空间不足。
- 局部绕线和拥塞增加。

#### 4.3 查看 Density Map

```tcl
# 先看当前 Placement 的实际配置，别在默认参数上盲调
getPlaceMode
# 再生成密度图数值，看局部有没有热点
reportDensityMap
```

也可以通过 Innovus 主界面的 Density Map 显示选项查看局部密度。具体显示入口以当前版本界面为准。

**不要照抄固定密度目标** 本课热图中的 50%、70%、85%、92% 仅为教学演示，不是 40nm 工艺的统一通过阈值。目标密度应结合 Core 利用率、拥塞、时序和项目经验确定。

:::fig proj-image37.png | 图 15-11：Word 项目记录的阶段利用率样例。比较前核对统计口径、有效面积和不同阶段新增或移除的单元。
:::

#### 4.4 给后续优化留多少空间？

同一块设计，CTS 会插入时钟单元，时序优化可能增删缓冲器或改变单元尺寸。每次记录实际面积变化，不能把某一步必涨几个百分点当成定律。不要根据工具品牌套不同的利用率值。下一课用 [57.296% 的案例](/lesson/03-45-innovus-lesson14/#concept)判断全局数字是否掩盖局部问题。

#### 4.5 在普通 Tcl 中估算所需有效行面积

从同一版报告中拿到标准单元面积，核对是否包含物理单元。若总面积还包括 IO、宏和其他类型，直接用总面积减去宏面积并不能保证得到目标标准单元面积。示例在 Tcl 8.6 下即可计算。

```tcl
# 用标准单元总面积和目标利用率，反推需要多少有效行面积
set std_area 33000.0 ;# 教学输入，标准单元总面积，单位平方微米。
set target 0.55 ;# 本轮的标准单元面积预算，采用 0 到 1 的比例。
set excluded 40000.0 ;# Core 内宏、禁放区等去重后的不可用面积，不含芯片外框。
set row_need [expr {$std_area / $target}] ;# 估算标准单元需要多少有效可放面积。
set core_est [expr {$row_need + $excluded}] ;# 加回去重后的不可用面积，得到简化的 Core 面积估算。
puts [format "rows=%.0f core=%.0f" $row_need $core_est] ;# 预期输出 rows=60000 core=100000。
```

若后续增加 3000 µm² 的单元，有效面积仍为 60,000 µm²，则利用率从 55% 增至 60%。还要检查新增单元实际落在哪。估算的 Core 面积不能直接替代 Die 尺寸，最终还要考虑长宽比、IO、边界、行切割、通道和早期布线。

:::term Group Path | 路径分组
按起点和终点等条件把时序路径分组，分别统计裕量，也可为优化指定关注程度。分组无法补齐时钟或接口延迟约束。
:::

:::term Path Margin | 路径余量
给指定路径组临时调整优化目标。撤销额外余量后，应在正式约束下重新验证。
:::

#### Early Clock Flow · 为什么布局时就要试着建树？

想象 FF1 把数据送给 FF2。布局时你以为两个人同时听到铃声，数据还有 40 ps 的余量。等正式建完时钟树才发现，FF1 晚听到，FF2 早听到。发射晚了，截止时间还提前了。原本能过的路径就可能变红。

**ECF（Early Clock Flow，早期时钟流程）把这次检查提前到了 `place_opt_design`。** 工具先根据初步位置搭出一版时钟树，估计时钟到达差异和时钟网络占用的资源。趁寄存器、门控单元和组合逻辑还有较大的移动空间，把这些信息用于布局优化。随后仍要做正式 CTS。

**点图算一遍。** 选同源同沿、单周期的 FF1 → FF2。周期 1,000 ps，发射寄存器 CK→Q 加数据逻辑和连线共 900 ps，捕获寄存器的建立要求与不确定度共 60 ps。先把其他量固定，只换时钟到达时间。图里两端的时钟延迟从各自的参考沿算起，捕获端不重复计入一个周期。

:::querylab ecf
同时到达时 Setup 有 40 ps。初步树估出捕获比发射早 70 ps，Setup 变成 −30 ps。正式 CTS 后早 80 ps，Setup 为 −40 ps。三组读数来自教学假设。
:::

**怎么算？** 先算不含偏斜的余量，1,000 − 900 − 60 = 40 ps。再加上“捕获时钟延迟 − 发射时钟延迟”。初步树里是 40 + 190 − 260 = **−30 ps**。两端如果一起晚 100 ps，相对时间没变，结果也不变。真实设计还要核对时序视图、早晚角和 CPPR。

**为什么提前看到负数反而有用？** 原来估计 +40 ps，最后得到 −40 ps，差了 80 ps。早期树估到 −30 ps，离最后结果只差 10 ps。这个例子只说明预估接近了。最终要看优化后是否真的缩短了数据路径、减少了拥塞，并且没有带来新的 Hold 风险。

#### 跟着一次布局看 ECF 在做什么

| 观察顺序 | 工具在做什么 | 拿什么验证 |
|---|---|---|
| ① 初始布局 | 读时钟定义和 CTS 设置，先确定寄存器、宏和 ICG 的大致位置 | 检查活动模式、时钟、门控单元和接收脚是否齐全 |
| ② 快速聚类 | CCOpt 将合适的接收端分簇，插入初步时钟单元，用虚拟延迟估计后续平衡效果 | 看缓冲器数量、分支、估算线长和拥塞热点 |
| ③ 标注延迟 | 把各时钟脚的预估到达时间交给时序优化，重新评估数据与门控检查 | 对齐同一条路径前后的发射、捕获时钟和 Slack |
| ④ 带着估计继续优化 | 优化放置、驱动和数据路径。允许 Pre-CTS Useful Skew 时，还可尝试重新分配时间 | 比较目标组 WNS/TNS、相邻路径、拥塞、面积和运行时间 |

这四行是读日志的顺序，不能当作四条独立命令。**容易误解的是“虚拟”两个字。** 初步树里可以有实际插入的 Buffer，虚拟延迟用于估算后续平衡。正式 CTS 可能移除并重建这些单元，不能把初步树当成最终布线，也不能假定退出布局后数据库里什么都没留下。

**哪些项目值得先试？** 例如门控检查在建树后成批恶化、宏间窄通道在 CTS 后才出现拥塞，或相关时钟间的到达差长期估不准。先检查 SDC、时钟关系和物理空间。漏定义的生成时钟、错误的时序例外、真正的异步跨域问题都需要单独处理。

流程依据为 [Innovus 19.11 用户指南第 487 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=487) 和 [Cadence ECF 应用说明第 5～13 页](https://studylib.net/doc/27484466/ecf)。

### 五、Timing-driven 与 Congestion-driven Placement

现代 Placement 工具不仅考虑单元之间的连接距离，还会考虑时序和拥塞。

:::fig stage3-l13-5.png | 图 15-12：Timing-driven 与 Congestion-driven Placement 的权衡示意。
:::

#### 5.1 Timing-driven Placement（时序驱动）

时序驱动布局会优先关注关键路径上的单元及连接关系，尽量减少关键路径的估计连线长度和延迟。

优点：

- 关键路径上的单元可能更靠近。
- 有利于改善部分 Setup 路径。
- 工具可以结合时序约束进行布局优化。

风险：如果过度聚集，可能造成局部密度升高和拥塞。

#### 5.2 Congestion-driven Placement（拥塞驱动）

拥塞驱动布局会关注局部布线资源不足的问题，通过分散单元、控制密度或调整位置，为信号布线保留空间。

优点：

- 减少局部单元过度聚集。
- 保留布线通道。
- 有助于降低后续 Global Route 的拥塞风险。

风险：单元分散后，部分连接线可能变长，时序可能受到影响。

#### 5.3 工具如何权衡？

Innovus 会根据设计约束、时序信息、拥塞估计和布局密度综合优化，不是简单地只追求最短线长或最低密度。

```tcl
# 先看当前 Placement Mode，记录原始设置再改
getPlaceMode
# 只有在分析确认有拥塞热点时，才评估把拥塞优化力度调高
# 不要在没有分析依据时直接改正式项目参数
setPlaceMode -place_global_cong_effort high
```

**参数使用提醒** 上面的 high 是可选优化示例，不是默认推荐值。修改前先记录 getPlaceMode 的原始设置，并在测试副本中比较结果。

### 六、Placement 前必须完成的准备工作

Placement 会修改大量标准单元的位置，运行前必须确认输入数据库和约束正确。

| 检查项目 | 需要确认的内容 |
|---|---|
| 数据库 | 恢复[第 14 课](/lesson/03-43-innovus-lesson12/#l14) Floorplan 交付的正确 .enc checkpoint |
| Rows / Sites | Core 内存在合法 Row，Site 与标准单元 LEF 一致 |
| Macro | Hard Macro 已放置，按项目要求设为 fixed |
| Halo / Blockage | Halo、Placement Blockage、Region / Fence 正确 |
| Power Grid | PG Ring、Stripe、Follow Pin、Macro PG 已按项目流程完成 |
| Timing | SDC、Liberty、MMMC Views 已加载并检查 |
| Physical-only Cells | Well Tap、End Cap 等按当前 PDK / Flow 要求准备 |
| Scan / Clock | 若 Placement 需要 Scan / Clock 信息，确认相应定义已加载 |

#### 6.1 为什么 Macro 要固定？

本阶段主要移动 Standard Cell。前面已经规划好的 SRAM / ROM 如果没有固定，后续布局工具可能移动它们，导致之前的 Halo、Channel、PG 和布线规划失效。

```tcl
# 查询指定 SRAM 的放置状态（先确认实例名）
set m [dbGet top.insts.name u_sram0 -p]
puts "STATUS = [dbGet $m.pStatus]"
# 如需固定 Macro，应使用项目允许的状态设置流程
# 不要在未确认实例名和状态前批量修改所有 Block
```

#### 6.2 Placement 前的检查命令

```tcl
# 检查设计数据库有没有明显问题
checkDesign -all
# 查看当前 Placement Mode
getPlaceMode
# 如果当前流程支持，跑一次布局前的时序基线（核对所用 View）
timeDesign -prePlace
```

如果当前设计没有有效 SDC 或 MMMC 约束，工具可能只能按线长等目标进行布局，不能把这样的结果当作完整的时序驱动布局结果。

**重要** 真实 Innovus 截图底部显示 Not in Memory。执行本课命令前，必须先载入[第 14 课](/lesson/03-43-innovus-lesson12/#l14)交付的电源规划结果库。

### 七、Innovus 20.10 GUI 实际操作

**跟做提示**　从摆放检查报告找第一条具体实例，定位它所在的行。核对占了几格、邻居是谁、是否碰到禁放区。重跑后既查原位置，也查有没有把问题推到下一行。

#### 7.1 找到 Place 菜单

:::fig stage3-l13-6.png | 图 15-13：用户提供的真实 Innovus 20.10 主界面，已标注 Place 菜单入口。原始会话为 Not in Memory。
:::

:::fig stage3-l13-7.png | 图 15-14：Place 菜单位置放大图。
:::

- 先恢复[第 14 课](/lesson/03-43-innovus-lesson12/#l14)交付的设计数据库，确认底部不再显示 Not in Memory。
- 确认 Core、Rows、Macro、PG 和 Blockage 已经载入。
- 点击顶部 Place 菜单，查看当前版本提供的 Placement 相关操作。
- 在右侧 All Colors / Display Control 中展开 Instance，打开 StdCell 显示。
- 根据需要打开 Row、Blockage、Power、Net 和 Route 显示。
- 运行 Placement 后使用 Fit / Zoom 查看全局标准单元分布。
- 打开 Density Map 显示选项，检查局部密度热点。

图中仅标出 Place 菜单入口。具体命令与参数请对照本机版本的帮助。

#### 7.2 查看 Density Map

Innovus User Guide 19.11 说明可以通过主窗口 Visibility toggles 或 All Colors → Color Preferences → View Only → Density Map 显示 Placement Density Map。20.10 的菜单布局可能略有差异。

### 八、Tcl 实战：运行一次基础 Standard Cell Placement

本课使用 place_opt_design 作为标准单元 Placement 的集成流程命令。根据 Innovus User Guide，它会执行预布局优化和标准单元布局，并在相应流程中继续进行 Pre-CTS 优化。

**不要混用两套流程** 部分旧流程会将 placement 和 preCTS optimization 分开执行；本课先学习集成命令 place_opt_design。不要在没有理解项目流程的情况下，再额外重复运行另一套完整 Placement 命令。

#### 8.1 运行前保存 checkpoint

```tcl
# 先存一份布局前快照，方便回退和对比
saveDesign ../checkpoint/pre_place.enc
# 看当前 Placement Mode，再单独看非默认设置（本机版本支持时）
getPlaceMode
getPlaceMode -nonDefault
```

#### 8.1 补充 · 给哪些模式设置约束？

把下面的内容放在优化之前读。先用备份快照，核对工程时间、电容、长度单位和有效库限制。示例把时间假设为 ps、电容假设为 pF。若时间单位实际是 ns，200 ps 应写为 0.2，400 ps 应写为 0.4。若电容单位是 fF，0.5 pF 应写为 500。不要原样粘贴到正式工程。

**步骤一，查清修改范围。** 以下沿用传统 Innovus MMMC 命令。先单独运行查询，核对是否包含不打算改动的扫描模式。

```tcl
# 先查清当前活动约束模式，并记下原来的交互选择以便恢复
set old_modes [get_interactive_constraint_modes] ;# 记下原来接收交互约束的模式，结束时恢复。
set active_modes [all_constraint_modes -active] ;# 查出当前活动视图关联的约束模式。
puts "active=$active_modes previous=$old_modes" ;# 对照功能、测试模式清单，确认本轮范围。
```

**步骤二，逐行读新增约束。** 只有在所有活动模式都应接受这些约束、当前版本支持相应参数时才执行。只改功能模式时要明确选择项目里的功能模式。

```tcl
# 把后续交互约束写到活动模式上，设完再恢复原来的选择
set_interactive_constraint_modes $active_modes ;# 指定后续交互约束写到哪些模式，等同于传入前面查询到的活动模式集合。
set_max_transition -clock_path 200 [all_clocks] -override ;# 给所选时钟的时钟路径指定最大转换时间，假设单位为 ps。
set_max_transition -data_path 400 [all_clocks] -override ;# 给这些时钟关联的数据路径指定限制，示例比时钟宽松。
set_max_capacitance 0.5 [current_design] ;# 设计级电容上限，示例按 pF 解释，实际还要核对库引脚限制。
set_max_fanout 16 [current_design] ;# 设计级扇出上限，按工具和库采用的负载计量规则检查。
set_interactive_constraint_modes $old_modes ;# 恢复进入前的选择，已写入的约束仍然存在。
```

原脚本的 `set_interactive_constraint_modes [all_constraint_modes -active]` 把查询和选择合成一行。末尾 `set_interactive_constraint_modes {}` 清空交互选择，适合原先没有选择的情况。它不会撤销刚才的约束。中途若报错，先恢复原选择，再核对哪些命令已生效，必要时从备份重来。`-override` 涉及覆盖规则，请查本机版本的优先级说明，不能由它推断库限制已经失效。

**读报告前先查两个容易混淆的名字。** 下面三行只做查询。若只有项目加载完成后命令才出现，应对照项目脚本和版本说明。命令存在也不代表和其他工具同名命令的参数相同。

```tcl
# 先确认这两个命令在当前会话里是否存在，再决定用不用
puts [info commands reportCapViolation] ;# 确认当前会话能否找到笔记中的电容违例报告命令。
puts [info commands set_max_slew] ;# 检查这个名称是否存在，不直接改写约束。
report_constraint -all_violators ;# 本机支持时查看当前分析范围的违例，确认输出确实包含目标项目。
```

举例，报告给出的实际转换时间为 0.366 ns，上限为 0.360 ns。实际值超出 6 ps，按上限减实际值，裕量是 −6 ps。接下来查这个脚的库限制和当前视图。可对照 [Cadence 社区的实际报告](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/45393/overriding-the-max_transition-parameter-from-lib-file-in-innovus/1368353)。

**步骤三，单独检查最大线长。** 笔记里提到的命令在不同工具和版本中支持情况不同。先查当前会话，不把未经确认的命令混进上面的执行块。

```tcl
puts [info commands set_max_net_length] ;# 仅查询命令是否存在，空结果时不要执行笔记中的写法。
# set_max_net_length 400 [current_design]  笔记原句，仅在本机帮助确认命令、对象、单位和语义后采用。
# setOptMode -maxDensity 0.7 -maxLength 500  leon 的优化配置示例，不能直接当作上面限制的同义写法。
```

即使命令存在，还要查限制面向哪类网络、优化器是否使用它、用哪份报告验收。布局阶段主要看估计长度，布线后用实际走线重查。最后在各目标视图核对报告里的实际上限、测量值和超出量，保留修改前后的记录。[Innovus User Guide 的交互约束模式说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=197)

#### 8.1 选做 · 单独检查 SRAM 的写入与读出路径

**跟做 · 先找一对能报出路径的对象，再建组。** 以下为 Innovus Legacy 风格的单比特例子。假设 W 寄存器用 CK 发射，宏用 CK 采样 DIN0 并同步读出，R 寄存器用 D 接收。名称是占位示例。先在 full_clock 报告和当前网表中核对它们，尤其要确认读路径的开始时钟脚。不要只凭 Q 的名字猜时序起点。

```tcl
# 先取出一对能报出路径的引脚：写侧 CK→DIN0，读侧 CK→D
set w_ck [get_pins {u_wreg/CK}] ;# 写侧发射寄存器的时钟脚。
set m_d  [get_pins {u_sram/DIN0}] ;# 宏上带有效时序检查的写数据输入。
set m_ck [get_pins {u_sram/CK}] ;# 根据读出弧确定 SRAM 读时钟脚。
set r_d  [get_pins {u_rreg/D}] ;# 读出路径末端的接收数据脚。
foreach var {w_ck m_d m_ck r_d} { ;# 按变量名逐个检查，避免把集合当字符串列表拆开。
    if {[sizeof_collection [set $var]] != 1} {error "核对唯一引脚 $var"} ;# 空集或多匹配都先停止。
    puts [get_object_name [set $var]] ;# 打印真实层次名，便于和路径报告对照。
} ;# 引脚存在仍需确认当前模式下路径有效。
report_timing -from $w_ck -to $m_d -check_type setup -path_type full_clock -max_paths 1 ;# 先看一条写入路径。
report_timing -from $m_ck -to $r_d -check_type setup -path_type full_clock -max_paths 1 ;# 确认读出经过目标 Q 脚。
report_path_groups ;# 先查已有组名和划分，避免与项目现有分组重复。
reportPathGroupOptions ;# 保存原始 effort、weight 和调整项。
```

若任一查询没有路径，核对当前模式、时钟、例外和禁用弧。遇到项目已经建好的同类组就复用它。下面只在授权工程的试验副本中、确认无重名且对象范围正确后运行。建立后用 `report_path_groups` 和定向报告复核。

```tcl
group_path -name demo_reg2mem -from $w_ck -to $m_d ;# 先将一条寄存器到宏的路径单独归类。
group_path -name demo_mem2reg -from $m_ck -to $r_d ;# 单列同步读出到寄存器的路径。
report_timing -path_group demo_reg2mem -check_type hold -path_type full_clock -max_paths 3 ;# 确认写侧 Hold 检查命中目标端点。
report_timing -path_group demo_mem2reg -check_type setup -path_type full_clock -max_paths 3 ;# 确认读侧 Setup 检查命中目标端点。
# setPathGroupOptions demo_mem2reg -effortLevel high ;# 先独立试高力度，观察整体代价。
# setPathGroupOptions demo_mem2reg -weight 2 ;# 另开同基线试验，先核实本版范围及该优化阶段是否采用权重。
reportPathGroupOptions ;# 核对实际设置，不能把命令写入脚本就当作已经生效。
```

#### 8.2 启动 Placement · 普通流程与 ECF 对照

**先做普通版 A，再从相同的布局前快照做 ECF 版 B。** 每版只运行一次 `place_opt_design`，分别保存数据库和日志。先选择界面，再分别从基线启动两版，不要在同一个数据库上连续跑这三段。已经有项目主脚本时，修改副本中原来调用布局的位置。保留项目的路径分组、扫描链、密度和工艺设置。

1. 核对 Top、MMMC 视图、有效时钟、例外、门控检查和时间单位。项目 SDC 已经有时钟时，不再创建第二个同名时钟。
2. 把原本在 CTS 前才读入的时钟单元清单、布线规则、时钟树和 Skew Group 设置提前准备好。A、B 共用同一配置。参考[第 21 课的 Spec 检查](/lesson/03-50-innovus-lesson19/#practice)。
3. 检查启动界面和本机命令帮助。下面示范经典 `place_opt_design` 流程，假设已有合法的 CTS 配置。不要直接把教学单元名、宽度、目标 Skew 或时间单位复制到其他工艺。

**A 版 · Legacy。** 此处显式关掉 ECF，保留原项目的 Useful Skew 策略。若要隔离早期建树本身的影响，A、B 两版都关闭 Pre-CTS Useful Skew，详见[第 29 课](/lesson/03-58-innovus-lesson27/#practice)。

```tcl
# A 版（普通流程）：显式关掉早期时钟流程，作为对照基线
setDesignMode -earlyClockFlow false ;# A 版，明确采用不建早期树的基线。
place_opt_design ;# 运行标准布局优化，归档本次日志与初始路径。
```

**B 版 · 同一套 Legacy 界面。** 恢复起始快照并加载同样的约束和 CTS 设置后，再执行本段。若刚接触 Innovus，先完成 A 版，学完第 21 课再回来对比。

```tcl
# B 版（ECF）：同一套约束下打开早期时钟流程
setDesignMode -earlyClockFlow true ;# B 版，允许布局优化内部进行早期时钟聚类。
place_opt_design ;# 本轮只调用一次，检查日志中是否实际建了初步树。
```

**如果用 Stylus Common UI，B 版改用下面这段。** 在同一界面做 A 版时将属性改成 false。不要在当前会话再叠加 Legacy 设置。

```tcl
# Stylus Common UI 写法：打开 ECF 并回读确认
set_db design_early_clock_flow true ;# Common UI 启用 ECF，前提是项目支持这个属性。
puts [get_db design_early_clock_flow] ;# 回读开关。打开开关后仍要核实本轮的执行日志。
place_opt_design ;# 使用这套界面的项目配置启动布局优化。
```

**如何确认真的跑了？** 先在本轮布局的日志段查时钟树规范和初始布局，再找聚类、缓冲器或 Skew Group 统计。Cadence 应用说明里可以搜 `Clock DAG`。若启用了相应的 Useful Skew，还可搜索 `Dump ccopt insertion delays`，核对具体引脚和角。不同版本文字会变，一行开关或单个关键词不足以证明流程完整。

**原笔记中几处容易跑错的地方**

| 看到的写法 | 建议 |
|---|---|
| `place_opt_design -early_clock -effort high` | 本课按指南先设模式，再调用布局优化。是否支持这些额外选项要查本机帮助。仅跑 `place_design` 不能代替本课入口 |
| `read_db design.enc` 和 `save_db design_ecf.enc` | 先确认数据库由哪套界面、什么版本保存，沿用工程已验证的恢复与保存命令，不能只按文件后缀猜 |
| `report_clock_tree -earlyreport_congestion -early_clock` | 这里把两条命令粘在了一起。分开查本轮时钟聚类统计、拥塞报告和热图 |
| `report_timing -early_clock` | 不把此开关当作通用选项。对照本轮日志和已有时序视图，用完整时钟报告检查实际列出的内容 |

Common UI 写法可对照 [Cadence Innovus 18.1 CTS 培训资料](https://studylib.net/doc/27267232/clock-training)。以下检查与存档命令沿用网站的 Legacy 项目。使用 Common UI 时请接回本项目对应的报告和存档步骤。

运行时观察 Innovus Log：

- 是否识别到正确的标准单元实例数量。
- 是否存在没有可放置面积的提示。
- 是否存在缺少 Row / Site 的错误。
- Global Placement 是否正常迭代。
- 是否进入 Legalization / Detailed Placement。
- 是否有大量 unplaced 或 placement violation。

#### 8.3 检查 Placement 结果

```tcl
# 检查布局合法性，把报告写到文件
checkPlace ../reports/place_check.rpt
# 看局部密度分布，找热点
reportDensityMap
# 可选：布局后的 Pre-CTS 时序分析（详细 Setup/Hold 后面课时再学）
timeDesign -preCTS
```

checkPlace 用于检查 Placement 合法性；Density Map 用于查看局部密度。两者不能互相替代。

#### 8.3 补充 · 如何确认浮动 Region 真的遵守了约束？

承接[第 10 课的 DSP 子模块](/lesson/03-40-innovus-lesson9/#practice)。只对照固定框和浮动框，两版保持 ECF 开关、布局起点、成员、框的尺寸、宏位置和优化设置一致。记录布局后的实际矩形，再检查每个成员的完整外框。

**先判断一只单元。** 初始区域是 (100,100) 到 (200,200)。试摆后读回 (230,80) 到 (330,180)。一只单元的左下角在 (320,120)，右上角在 (332,128)。中心 X 为 326，虽然落在区域里，右边却越界 2 µm。用初始框判断还会把一批合法成员误报成越界。

下面可在普通 Tcl 8.6 中独立运行，不需要打开 Innovus。坐标已统一为微米。只演示单矩形几何检查，实际还要查摆放状态、行、方向、重叠与其他约束。

```tcl
# 用初始框、布局后实际框和实例完整外框做几何越界检查
set initial {100 100 200 200} ;# 建框时的四个坐标。
set placed {230 80 330 180} ;# 布局后从边界读回，不用组内单元的包围盒代替。
set instBox {320 120 332 128} ;# 本次要检查的完整实例外框。
lassign $initial x0 y0 x1 y1 ;# 取原矩形四边。
lassign $placed left bottom right top ;# 取实际区域四边。
lassign $instBox ix0 iy0 ix1 iy1 ;# 取实际实例四边。
set sameSize [expr {$x1-$x0 == $right-$left && $y1-$y0 == $top-$bottom}] ;# 用本例整数判断宽高是否保持。
set excess [list [expr {max(0,$left-$ix0)}] [expr {max(0,$bottom-$iy0)}] [expr {max(0,$ix1-$right)}] [expr {max(0,$iy1-$top)}]] ;# 逐边计算伸出去的距离。
puts [list sameSize $sameSize excess_LBRT $excess] ;# 预期 sameSize 1 excess_LBRT {0 0 2 0}，只有右侧越界。
```

把实例右边从 332 改为 330 再算一遍，四项都应为 0。实机批量检查时先核实名单和摆放状态，统一成整数 DBU，避免浮点舍入造成假越界。最后回到工具的合法性报告，记录真正有问题的实例名。

#### 8.4 保存 Placement 结果

```tcl
# 保存完成 Placement 后的数据库
saveDesign ../output/placement_01.enc
```

**执行风险** place_opt_design 会修改数据库并可能进行预布局优化、缓冲和单元调整。第一次练习请使用副本或先保存 checkpoint，不要在唯一的 Floorplan 原始数据库上直接试错。

### 九、Placement 常见问题与排查

| 现象 | 可能原因 | 排查方向 |
|---|---|---|
| 大量标准单元 Unplaced | 没有 Row / Site，或可放置面积不足 | 检查 Core、Rows、Blockage、Region 和 Site |
| Macro 被移动 | Macro 没有按项目要求 fixed | 查询 Macro pStatus，核对 Floorplan 约束 |
| 局部密度很高 | 局部逻辑聚集、Blockage 使有效面积减少 | 查看 Density Map，检查 Partial / Soft Blockage |
| Global Placement 后仍有重叠 | 尚未完成合法化，或存在约束冲突 | 确认流程是否执行 Legalization，运行 checkPlace |
| 大量 Off-grid / Site 违规 | LEF Site、Row 或坐标不匹配 | 检查 LEF、Row、Placement Grid 和实例尺寸 |
| 拥塞热点明显 | 局部单元过密、宏间通道过窄、PG 资源占用 | 结合 Density Map、Channel、Blockage 和 PG 资源分析 |
| 时序结果异常 | SDC / MMMC 缺失或分析视图不正确 | 检查时钟、约束、Library 和 Active Views |

#### 9.1 判断 Placement 是否可以继续

- 标准单元已完成放置，Unplaced 实例数量有合理解释。
- checkPlace 中没有未处理的重叠、Off-grid、Site、Region / Fence 等违规。
- Density Map 没有无法接受的局部热点。
- 拥塞估计和日志 Overflow 已检查，异常区域有分析记录。
- Macro、Halo、Blockage 和 PG 结构没有被意外破坏。
- Placement 后数据库已保存，关键报告和 Log 已归档。

:::lab 上机练一遍
1. 恢复 Floorplan checkpoint，确认设计名称、Core Box 和 Macro 数量正确。
2. 通过 GUI 显示 Row、StdCell、Macro、Blockage 和 Power 对象。
3. 使用 getPlaceMode 查看当前 Placement 设置，并记录非默认设置。
4. 运行 place_opt_design，观察 Log 中 Global Placement 和 Legalization 的执行情况。
5. 运行 checkPlace，记录 Placed / Fixed / Unplaced 数量和违规类型。
6. 运行 reportDensityMap，观察局部密度分布并记录热点位置。
7. 检查 Macro 是否保持原有位置和 fixed 状态，确认 PG / Blockage 没有被意外破坏。
8. 保存 placement_01.enc，并归档 Placement Log、checkPlace 报告和 Density Map 截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 用 Pre-CTS Hold 报告直接决定修复
Pre-CTS 常用理想时钟模型，也可能带有 ECF 预估的分支延迟。即使同沿发射、捕获且时钟到达相同，最小数据延迟也可能不足。忽略不确定性时，若最小 CK→Q 为 20 ps、最短数据延迟为 10 ps、Hold 要求为 40 ps，Slack 仍为 −10 ps。

先核对最小延迟条件、Hold View、时钟关系和约束覆盖，记录明显短路径。建立时钟树后使用传播时钟在 Post-CTS 重新检查，再按项目流程决定是否修复。同沿 Hold 算式没有整周期项，降低频率通常无法解决该类违例。
:::

:::pitfall 用平均密度判断「还能不能放进更多单元」
**现象**：`checkPlace` 报平均密度 55%，觉得还有空间，继续往里塞。

**事实**：平均 55% 可能意味着「大部分区域 50%，某几个角落 95%」。工具报的是汇总值，不反映分布。

**后果**：那个 95% 的角落，CTS 一插 buffer 就爆，route 一绕就 short，而你看总数字觉得没问题。

**做法**：看 **Density Map**（密度热图），确认没有局部尖峰；必要时用 partial blockage 局部降密度。
:::

:::pitfall 只看最差的一条路径
假设 WNS 都是 −50 ps，一版只有一个端点为 −50 ps，另一版有 100 个独立端点各为 −50 ps。按每端点取最差值的口径，TNS 分别为 −50 ps 和 −5000 ps。

还要查它们是否共用一个驱动、同一片拥塞区或同一条错误约束。只凭 TNS 大小，不能确定修复工时或直接决定重做 Floorplan。
:::

:::pitfall 为了修 setup 把单元都换成大驱动
**现象**：setup 违例，把所有关键路径上的 buffer 全换成 X8、X16。

**事实**：大驱动单元面积大、漏电大。全换大驱动会让面积暴涨、功耗上升，而且可能把别处的密度挤爆。

**后果**：setup 修好了，但面积超预算、功耗超标、密度爆掉导致 route 绕不通——一个问题换成三个问题。

**正确做法**：优先用 **Path Margin** 让工具多努力一轮；其次才考虑局部换驱动；换的时候只动真正关键的那几条路径。
:::


:::quiz
未摆放数量为零，可以直接判断布局合法吗？|还差重叠、行和格点、朝向、区域约束等检查。零只说明这批对象都有位置。
浮动 Region 的右边到 330，单元从 320 到 332，越界多少？|右侧越界 2。以试摆后的实际边界和完整实例外框为准。
ECF 会不会留下任何时钟单元？|经典流程中可以留下初步时钟树，平衡时用到的虚拟延迟与实际插入的单元要分别看。正式 CTS 可能重建树。
原始 Setup 有 40 ps，发射时钟延迟 260 ps，捕获为 190 ps，结果是多少？|40 + 190 − 260 = −30 ps。发射更晚、捕获更早，数据可用时间减少。
能把 Legacy 和 Common UI 的 ECF 开关顺序执行两遍吗？|先确认界面，只选相应入口。每版从同一起点运行一次布局优化并检查日志。
一个 Q 脚直接连到 BUF/A，BUF/Y 再接四个 D 脚。为什么不能说 Q 直接带四个负载？|Q 所在网到 BUF/A 就结束了。四个 D 脚在下一根网上，它们是 Q 的下游时序终点。
reg2mem 只有写数据吗？|同步读地址、控制或写使能也可能属于寄存器到宏的路径，取决于库检查和实际分组。
提高 weight 能让负裕量自动转正吗？|权重影响优化取舍，不会直接改变正式时序预算。重跑后比较同视图的目标组和邻组。
三个接收脚各为 10 fF，线电容 70 fF，Fanout 和 Load 各是多少？|直接扇出为 3，总负载约 100 fF，即 0.100 pF。扇出约束另看是否加权。
同一波形从 20%–80% 改量 10%–90%，转换时间变大能说明电路变慢吗？|不能。量测区间变宽了，应按相同库阈值比较。
输入脚的 fanout_load 依次为 1、1、2，直接接收脚数与加权值相同吗？|直接计数为 3，加权为 4，不要把权重当作 pF。
33,000 µm² 的标准单元放在 60,000 µm² 有效区域，为什么有时还看见 33%？|有效利用率是 55%。若拿 100,000 µm² 的整个 Core 作分母就得到 33%，要先核对口径。
8 个接收脚各 0.04 pF，连线 0.23 pF，限值 0.5 pF，超了多少？|合计 0.55 pF，超出 0.05 pF。扇出合格仍可能超电容。
时间单位是 ns，目标转换时间 200 ps，数值应填多少？|填 0.2。先核对本项目和命令的单位。
清空交互约束模式，会把刚才设的上限撤销吗？|不会。它改变后续命令作用的模式选择，已写入的约束仍需单独核对或恢复。
U1 通过两只 Buffer 各驱动 4 个 D 脚，U1 的直接扇出是多少？|按直接接收引脚数为 2，末端仍有 8 个 D 脚。约束检查另看库负载定义。
PRECTS_ 前缀能证明插入 Buffer 是为了修扇出吗？|只能提供阶段线索。要核对运行前后快照、优化日志、原网络负载与时序报告。
输入经过寄存器再到输出，该放进 in2out 吗？|普通边沿触发器把路径分成 in2reg 和 reg2out 两段。
in2out 使用 low，Slack 仍为 −80 ps，可以忽略吗？|不能。low 只影响优化力度，先核对约束，再处理真实违例。
放置报告中 unplaced 为 0，是否就能交付？|只能说明已有位置。再检查方向、行、Site、重叠、硬约束、留白和固定对象。
行起点为 10.0 µm，步距 0.2 µm，左边界 10.3 µm 合法吗？|相对起点偏移 1.5 个 Site，不在合法起点上。
SE 从 0 切到 1，没有有效时钟沿，Q 会立刻变吗？|对本课的边沿触发模型，且无异步控制变化时，Q 保持原值。
初始全零，先移入 1 再移入 0，第二拍后哪一节为 1？|原链 A→B→C→D 是 B，新链 A→C→B→D 是 C。每拍只前进一节。
重排后是否可以继续按旧链序解释测试数据？|不能直接照用。先核对新链序和测试位映射，再按 DFT 流程验证向量。
:::

:::check
- 能对着全局图和放大图，指出分布、合法性、局部优化各自需要什么证据。
- 能用一排 Site 算出单元本体与两侧留白所需的空间。
- 能按图说清 D、SI、SE、CK、Q 和 SO，演示两拍移位。
- 能算出两版的 260 与 100 µm，并解释为什么实际布线要另看报告。
- 能说明没有扫描输入或不允许重排时应该怎样记录，完成实机练习时留存合法性报告与快照。
:::
