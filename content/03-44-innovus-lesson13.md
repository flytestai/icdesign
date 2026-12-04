---
id: 03-44-innovus-lesson13
no: 47
stage: 3
title: 第 15 课时｜Placement 基础：标准单元全局布局
en: Lesson 13: Placement Basics and Global Placement
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Placement 中文叫标准单元布局。本课除全局/合法化/详细布局三段流程外，补充三块硬知识：Scan Reorder 为什么必须在 place 后重排扫描链、Multibit Banking 怎么省面积、group_path 四类分组与 pathmargin 借力技巧；末尾给出用 Tcl 脚本算总面积并反推 Die 尺寸的完整方法（Innovus 与 ICC2 两版系数）。
---

## 第 15 课时｜Placement 基础：标准单元全局布局 {#l15}

:::goal 能说出 Global / Legalization / Detailed 三个阶段各在做什么，以及为什么不能一步到位；能解释 Scan Reorder 为什么必须在 place 之后做（物理位置变了，链的顺序也得变）；能说出 group_path 四类分组与 effortLevel 的意义；能解释 pathmargin 这个「虚报目标」技巧为什么有效、代价是什么；能用脚本算出全设计单元总面积并反推 Die 尺寸；能判断 place 之后的密度、拥塞、WNS 是否达标。
:::
:::scene Floorplan 给了一块空地和一堆 macro，现在要把几十万个标准单元「撒」到这块地上。听起来像往地上撒豆子，其实要考虑：时序最紧的那条路径两端要挨近、时钟线要短、别把某个区域挤爆、电源要好接。**这一课就是把「撒豆子」变成「有目的地摆」。** 而且摆得好不好，直接决定后面 CTS 和 route 能不能收敛。
:::

### 一、Placement 是什么？为什么需要 Placement？

Placement 中文叫标准单元布局。在 Floorplan 阶段，虽然已经确定了 Core、Macro、IO 和电源网络，但是设计网表中的大量 Standard Cell 还没有最终物理位置。Placement 工具需要根据逻辑连接关系、标准单元面积、时序约束、Core 可用面积、Macro 和 Blockage 的位置、电源网络和布线资源，为标准单元寻找合适的位置。

:::fig stage3-l13-1.png | 图 1：Placement 从 Floorplan 数据库开始，经过布局和检查，形成合法布局结果。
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

实际 Innovus 流程可以把 Global Placement、Legalization、Detailed Placement 和 Pre-CTS Optimization 集成在一个命令中，不一定每一步都需要手动执行。

#### 1.1 Placement 主要解决什么问题？

举一个简单例子：假设设计中有四个标准单元 A、B、C、D，逻辑连接关系为 A → B → C → D。如果四个单元相距很远，就可能导致连接线变长、寄生电阻和电容增加、信号延迟增加、关键路径 Setup Slack 变差，以及布线资源占用增加。

**Placement 的目标** Placement 不只是把单元放进去，而是要在面积、线长、时序和拥塞之间取得平衡。

:::term Global Placement | 全局布局
第一阶段，**只管位置不管合法**。工具按时序、拥塞、线长等目标算出每个单元「大概该在哪」，允许重叠、允许落在 Row 之外。这一阶段产出的是「理想位置」。
:::

:::term Legalization | 合法化
第二阶段，把全局布局的结果**挪到合法的物理位置上**：放进 Row、对齐 Site、消除重叠。这个动作会破坏一部分优化效果，所以合法化之后还要再优化一轮。
:::

:::term Detailed Placement | 详细布局
第三阶段，**局部微调**。在合法化基础上做小范围移动，进一步优化线长和时序，但移动幅度受限制（不能破坏合法性）。
:::

### 二、认识 Standard Cell、Row 和 Site

在进行 Placement 前，必须理解三个基本对象：Standard Cell（标准单元）、Row（标准单元行）和 Site（标准单元放置的最小网格单位）。

:::fig stage3-l13-2.png | 图 2：标准单元、Row、Site 的关系示意图。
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

### 三、Global Placement、Legalization 和 Detailed Placement

这是本课最重要的知识点。

:::fig stage3-l13-3.png | 图 3：Global Placement 与 Legalization 的区别。
:::

#### 3.1 Global Placement（全局布局）

Global Placement 的主要任务是计算标准单元的整体布局位置。工具会综合考虑单元之间的连接关系、估计线长、目标密度、时序约束、局部拥塞、Macro 和 Blockage 的空间限制。Global Placement 阶段主要关注整体布局质量。此时的中间布局不一定已经满足所有最终放置合法性要求，可能存在临时重叠或尚未精确对齐 Site 的位置。

#### 3.2 Legalization（合法化）

Legalization 负责将 Global Placement 得到的位置调整到合法的物理网格。主要解决：

- 单元之间不能重叠。
- 单元必须落在合法 Row 上。
- 单元必须对齐 Site。
- 不能进入禁止放置的区域。
- 必须满足单元方向和工艺放置规则。

Legalization 完成后，单元位置才满足相应的物理放置合法性要求。

#### 3.3 Detailed Placement（详细布局）

Detailed Placement 在合法布局的基础上进行局部优化，例如交换相邻单元、调整单元位置、减少局部线长、改善局部密度、改善 Pin Access、尽可能减少后续布线困难。它主要进行局部调整，而不是重新规划整个设计。

#### 3.4 三者的区别总结

| 对比 | Global Placement | Legalization | Detailed Placement |
|---|---|---|---|
| 主要任务 | 计算整体位置 | 消除非法位置 | 局部改善布局 |
| 关注重点 | 线长、密度、时序 | Row、Site、重叠 | 线长、局部拥塞 |
| 中间重叠 | 可能存在 | 不允许 | 不允许 |
| 网格合法 | 不一定 | 必须 | 必须 |

Cadence Innovus User Guide 对 Placement 和合法化有相应说明，且工具可以把这些步骤集成在自动布局流程中。

:::term Scan Chain | 扫描链
DFT（可测性设计）把芯片里所有触发器串成一条长链，让测试机能从外部灌数据、从末端读结果。芯片没有扫描链就没法量产测试。
:::

:::term Scan Reorder | 扫描链重组
在物理位置确定后，**按位置重新排列链的连接顺序**。链的逻辑功能不变（还是那条链），但走线长度大幅下降。不做这一步，链上相邻的两个触发器可能被摆在芯片对角。
:::

:::term Multibit Banking | 多比特单元合并
把多个**完全相同**的单元合并成一个多比特单元，共享部分内部结构。省面积、省连线、省时钟功耗，代价是灵活性下降（合并后的单元必须摆在一起）。
:::

### 三之一、Scan Reorder：布局中间为什么还要重排扫描链

Placement 流程不是「跑一下 place_opt_design 就完了」。完整的流程里有一步叫 **Scan Reorder（扫描链重组）**，很多教程不提，但实际 flow 里一定有。

**3.5 先认识 Scan Chain 是什么**

Scan Chain 是 **DFT（Design for Test，可测性设计）** 部门做的一种测试结构。它的思路很巧妙：

```text
正常工作时的触发器：
  D ──┬──[DFF]──> Q
      └── 各连各的逻辑

扫描测试时（把触发器串成一条链）：
  SI ──[DFF]──[DFF]──[DFF]──[DFF]──> SO
         ↑每个 DFF 的 SI（scan input）接上一个的 Q
```

**为什么芯片需要这个** 芯片做出来，几百万个晶体管，你没法一个个去测。Scan Chain 让测试机能**从芯片外部灌入测试数据、从末端读回结果**，只要比对不上，就知道这颗芯片有问题。**没有 scan chain，芯片就没法量产测试。**

**3.6 认识触发器的六个引脚**

:::fig proj-image31.png | 图 15-1 一个带扫描功能的 DFF。除了正常的 D/Q，还有 SI/SO/SE 三个扫描专用引脚，比普通触发器多出一套「测试通路」。
:::

| 引脚 | 全称 | 作用 |
|---|---|---|
| **D** | Data | 正常数据输入 |
| **Q** | Output | 数据输出 |
| **SI** | Scan Input | 扫描数据输入（测试用） |
| **SO** | Scan Output | 扫描数据输出（测试用） |
| **SE** | Scan Enable | 扫描使能（切换正常/测试模式） |
| **CK** | Clock | 时钟 |

**SE 是开关** 它决定这个触发器现在是「正常工作」还是「当扫描链的一节」：

```text
SE = 0  → 正常模式：D 进 Q 出，芯片干活
SE = 1  → 测试模式：SI 进 SO 出，触发器串成链
```

**3.7 为什么 place 之后要重排 scan chain**

DFT 部门给的网表里，scan chain 的顺序是**按逻辑排的**，跟物理位置无关。也就是说，链上相邻的两个触发器，可能被摆在芯片的两个对角。

```text
网表里的链：  A → B → C → D  （逻辑顺序）
物理位置：    A在左上  B在右下  C在左上  D在右下
              ↑ 这根线要从左上拉到右下，横穿全片
```

**这条线的问题** 它会：

| 后果 | 说明 |
|---|---|
| 线特别长 | 横穿全片，占用大量布线资源 |
| 拥塞 | 走这么长必然挤过很多区域 |
| 时序差 | 长线的延迟大 |
| 功耗高 | 长线充放电要更多能量 |

**Scan Reorder 做的事**：在物理位置确定后，**把扫描链的连接顺序按物理位置重新排**。让 A 连到离它最近的 B，B 连最近的 C。链的逻辑功能不变（还是那条链），但走线长度大幅下降。

**3.8 Multibit Banking：把多个相同单元合并**

这是另一个 place 阶段的重要优化：

:::fig proj-image32.png | 图 15-2 Multibit Banking 的原理。四个相同的单比特触发器，合并成一个四比特单元，面积和连线都减少。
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

### 三之二、Placement 阶段的两个关键约束设置

**4.6 Group Path：给时序路径分组**

place 阶段优化时序时，工具不是一视同仁地优化所有路径。它按 **path group** 分组，每个组可以设不同的优化力度。

**四个基本分组**（`reg2reg` 表示「寄存器到寄存器」）：

```tcl
# reg2reg：寄存器 → 寄存器（芯片内部逻辑，最重要）
group_path -name reg2reg -from [all_registers] -to [all_registers]

# in2reg：输入端口 → 寄存器（受外部信号影响）
group_path -name in2reg  -from [all_inputs]    -to [all_registers]

# reg2out：寄存器 → 输出端口（要满足外部接收方的要求）
group_path -name reg2out -from [all_registers] -to [all_outputs]

# in2out：输入直接到输出（纯组合逻辑，通常简单）
group_path -name in2out  -from [all_inputs]    -to [all_outputs]
```

**然后给每个组设优化力度**：

```tcl
# 按组分配优化力度：reg2reg 给 high，其余给 low
setPathGroupOptions reg2reg -effortLevel high   # 内部逻辑最重要，高力度
setPathGroupOptions in2reg  -effortLevel low    # 端口相关的，低力度
setPathGroupOptions reg2out -effortLevel low
setPathGroupOptions in2out  -effortLevel low
```

| 组 | 为什么这样设力度 |
|---|---|
| **reg2reg** | 芯片性能主要由它决定，必须优先 |
| in2reg / reg2out | 通常有约定好的外部延迟预算，不需要过度优化 |
| in2out | 纯组合路径，通常好满足；难度大的另说 |

**除了这四个，还有几个常见的组**（文档列出的）：

| 组名 | 含义 |
|---|---|
| `reg2mem` | 寄存器 → 存储器 |
| `mem2reg` | 存储器 → 寄存器 |
| `reg2cg` | 寄存器 → 时钟门控单元（对时钟树质量很关键） |
| `mem2mem` | 存储器之间 |

**为什么 reg2cg 要单独拎出来** 因为 clock gating 单元在时钟路径上，它的时序直接影响时钟树能不能收敛。**这类路径没修好，CTS 阶段会很难受。**

**4.7 DRV 约束：不只是 Max Transition**

DRV（Design Rule Violation，设计规则违例）有四种基本类型：

| 类型 | 全称 | 含义 |
|---|---|---|
| **max_transition** | 最大转换时间 | 信号从 0 变到 1 的时间不能太长 |
| **max_capacitance** | 最大负载电容 | 一个单元能驱动的电容上限 |
| **max_fanout** | 最大扇出 | 一个输出能带几个输入 |
| **max_length** | 最大线长 | 一根线的长度上限 |

**max_transition 要分两类设置**（这是文档里的实用细节）：

```tcl
# 打开约束的临时修改模式（不加这句，下面的设置不生效）
set_interactive_constraint_modes [all_constraint_modes -active]

# 时钟路径的转换时间要求更严（200ps）
set_max_transition -clock_path 200 [all_clocks] -override

# 数据路径可以宽松些（400ps）
set_max_transition -data_path 400 [all_clocks] -override

# 关闭临时修改模式
set_interactive_constraint_modes {}
```

| 参数 | 含义 | 为什么这样设 |
|---|---|---|
| `-clock_path 200` | 时钟线转换时间 | 时钟要陡，否则触发器采样出错 |
| `-data_path 400` | 数据线转换时间 | 数据可以缓一些，太严会导致大量插 buffer |
| `-override` | 覆盖已有设置 | 不加可能不生效 |

**`set_interactive_constraint_modes` 这对命令必须成对出现** 它是「开始改约束 / 结束改约束」的开关。**只写开头不写结尾，后面的所有约束设置都会异常**——这是新手常见事故。

**4.8 修复 setup 的一个技巧：Path Margin**

文档给了一个很巧的实战手法：

> 例如原本违例 -20ps，设置 pathmargin，会变成 -120 或者 -220ps，工具修复到 -80ps。等工具修完之后，再拿掉这个 margin，违例可能就修复掉了。

**原理** 工具是「按你给的约束去优化」的。如果你告诉它目标就是 -20ps，它优化到 -20ps 就停了（甚至可能认为已经差不多）。如果你**故意把目标设得更严**（比如 -120ps），工具会拼命优化，实际修到 -80ps——**这时拿掉 margin，回头看真实约束，已经超额完成，违例消失了。**

```tcl
# 临时加严约束（举例）
setPathGroupOptions reg2reg -pathmargin 0.1   # 加 100ps 余量

# 跑优化
optDesign -preCTS

# 优化完，去掉加严
setPathGroupOptions reg2reg -pathmargin 0
```

**这是个「借力」的技巧**：你没法直接让工具修得更好，但你可以通过虚报目标，骗它多干活。**代价是优化过度可能带来面积和功耗增加**，所以只在关键路径上局部用。

### 四、Placement Density：布局密度是什么？

Placement Density（布局密度）描述某个区域内标准单元占用可放置面积的程度。密度太高会让单元挤在一起，造成局部拥塞；密度太低则可能增加连线长度、占用更大面积。

:::fig stage3-l13-4.png | 图 4：Placement Density Map 局部密度热图示意。所有百分比均为教学数据，不是实际 Innovus 报告。
:::

#### 4.1 全局利用率与局部密度

可以先用一个简化概念理解：

平均利用率 ≈ Standard Cell 总面积 / 可放置面积

实际 Innovus 报告中的 Core Utilization、Effective Utilization 和局部 Bin Density 定义并不完全相同。Blockage、Macro、Halo、固定单元和 Cell Padding 都可能影响可放置面积。阅读报告时必须看清字段定义，不能把一个平均百分比当成所有局部区域的密度。

#### 4.2 为什么局部密度比平均值更重要？

例如整个 Core 平均利用率为 60%，但某个局部 Bin 已经达到 90%。这个区域仍可能发生：

- 标准单元难以继续移动。
- 信号 Pin Access 受限。
- 布线通道不足。
- Buffer 插入空间不足。
- 局部绕线和拥塞增加。

#### 4.3 查看 Density Map

```tcl
# 查看当前 Placement 设置
getPlaceMode
# 生成 / 查看 Placement Density Map
reportDensityMap
```

也可以通过 Innovus 主界面的 Density Map 显示选项查看局部密度。具体显示入口以当前版本界面为准。

**不要照抄固定密度目标** 本课热图中的 50%、70%、85%、92% 仅为教学演示，不是 40nm 工艺的统一通过阈值。目标密度应结合 Core 利用率、拥塞、时序和项目经验确定。

:::fig proj-image37.png | 图 15-3 不同阶段的利用率参考值。place 阶段 45%～50%，post-route 不超过 60%——利用率随着流程推进是不断上升的。
:::

**各阶段的利用率参考值**（文档给的工程经验）

| 阶段 | 典型利用率 | 说明 |
|---|---|---|
| **Place** | **45%～50%** | 留足空间给后面插 buffer |
| **Post-Route** | **不超过 60%** | 超过 60% 布线会非常困难 |

**为什么利用率会一路上升** 因为每一步都在往里塞东西：place 插 buffer、CTS 插时钟树、post-CTS 修 hold 再插 buffer、route 之后还要修 DRC。**所以 place 阶段必须留足余量，不能一开始就摆满。**

**如果 place 就摆到 60% 会怎样**

```text
place 60%
  ↓ CTS 要插时钟树（+5%）
  ↓ 修 hold 要插 buffer（+3%）
  ↓ 修 DRC 要挪 cell（需要空间）
  ↓
实际可能到 70% 以上 → 布线绕不通 → 大量 short
```

**这就是为什么「place 阶段看起来还有空间」，但最后 route 就是做不下来。** 前面不给自己留后路，后面就会被堵死。

**根据利用率反推该给多大 Die**

如果跑完 place 发现利用率 65%（太高），说明 Die 给小了。修法有两种：

| 修法 | 做法 | 代价 |
|---|---|---|
| 加大 Die | 重新做 floorplan，面积变大 | 硅片成本↑ |
| 降密度 | 把 cell 往别处疏开 | 线长↑，时序可能变差 |

**判断依据**：如果只是**局部**密（某几块红），用 partial blockage 局部降密度；如果**整体**都密（整片黄），说明 Die 确实小了，得加面积。

#### 4.5 用脚本算面积：不用猜也能定 Die 大小

前面讲「利用率该多少」。但真做项目时有前置问题：**我怎么知道这个模块该给多大面积？**

文档给了一套可以直接用的 Tcl 脚本。

**先算所有单元总面积**

```tcl
# 统计全设计所有单元（含 macro 与 stdcell）的面积合计
set all_cells [dbGet top.insts.name * -p]     # 抓到所有实例（含 mem 和 stdcell）
set all_cells_area 0                          # 累加器从 0 开始
foreach cell $all_cells {
    set cell_area [dbGet ${cell}.area]        # 取这个实例的面积
    set all_cells_area [expr $all_cells_area + $cell_area]
}
echo "The total area of all cells is $all_cells_area um^2."
```

| 代码 | 作用 | 关键点 |
|---|---|---|
| `dbGet top.insts.name * -p` | 取所有实例名 | `-p` 返回原始值而非对象句柄 |
| `foreach cell $all_cells` | 逐个遍历 | 每个元素是一个实例名 |
| `dbGet ${cell}.area` | 查该实例面积 | **`${cell}` 的花括号不能省**，否则变量名解析出错 |
| `expr ... + ...` | 加法 | Tcl 做算术必须用 `expr` |

**再单独算 macro 面积**

```tcl
# 单独统计 macro 的面积（subClass 为 block 的实例）
set all_macros [dbGet top.insts.cell.subClass block -p2]   # subClass 是 block 的就是 macro
set all_macros_area 0
foreach macrocell $all_macros {
    set macro_area [dbGet ${macrocell}.area]
    set all_macros_area [expr $all_macros_area + $macro_area]
}
echo "The total area of all macro cells is $all_macros_area um^2."
```

**`subClass block` 是什么** 库里的单元分类：`block` 就是 Macro/SRAM（大块不可拆），其余是标准单元。

**stdcell 面积直接相减**

```tcl
# stdcell 面积 = 总面积 - macro 面积（不用再遍历一遍）
set all_stdcells_area [expr $all_cells_area - $all_macros_area]
echo "The total area of all std cells is $all_stdcells_area um^2."
```

不用再遍历一遍，相减更快且不会漏。

**算出该给多大面积（落脚点）**

```tcl
# 由面积反推需要的 Die 面积：stdcell 按 60% 利用率，macro 按 70%
set total_estimate_area [expr $all_stdcells_area / 0.6 + $all_macros_area / 0.7]
echo "The estimated area is $total_estimate_area um^2."
```

```text
需要的总面积 = stdcell 面积 ÷ 0.6  +  macro 面积 ÷ 0.7
                    ↑                    ↑
              stdcell 按 60% 利用率    macro 按 70% 利用率
```

**为什么 macro 的系数（0.7）比 stdcell（0.6）高** macro 是硬块，面积实打实，不需要像 stdcell 那样留大量通道；但也不能 100%——macro 之间必须留 channel（第 7 课时算过怎么算）。

**怎么用这套结果**

```text
1. init_design 之后跑这三个统计，记下数字
2. 算出 total_estimate_area
3. 和「你打算给的 die 面积」比：
   算出来 1.2 mm²，打算给 1.0 → 太紧，肯定塞不下
   算出来 1.2 mm²，打算给 2.5 → 太松，浪费硅片钱
4. 按这个数字定 die 尺寸
```

**为什么值得写脚本** 单元有几万个，手算不可能；而且**改设计后要重算**——脚本存下来，改一次跑一次，一分钟出结果。

**ICC2 版本的差异**（换工具时用）

| 项目 | Innovus | ICC2 |
|---|---|---|
| 查对象 | `dbGet` | `get_cells` / `get_attr` |
| 遍历 | `foreach` | `foreach_in_collection` |
| 利用率系数 | stdcell 0.6 / macro 0.7 | stdcell 0.65 / macro 0.82 |

**这不是谁对谁错**，是两个工具的默认假设不同。用哪个工具就按哪个系数，或用你公司规范里的值。

:::term Group Path | 路径分组
把时序路径按类型分组（reg2reg、in2reg、reg2out、in2out 等），每组可以单独设优化力度。工具优化时不是一视同仁，而是按组的 effortLevel 分配算力。
:::

:::term Path Margin | 路径余量
临时给某组路径**加严目标**的手法。原本违例 -20ps，故意告诉工具目标是 -120ps，工具拼命优化到 -80ps，再撤掉 margin，实际已经超额完成。代价是可能过度优化（面积功耗增加）。
:::

### 五、Timing-driven 与 Congestion-driven Placement

现代 Placement 工具不仅考虑单元之间的连接距离，还会考虑时序和拥塞。

:::fig stage3-l13-5.png | 图 5：Timing-driven 与 Congestion-driven Placement 的权衡示意。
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
# 查看当前 Placement Mode 设置
getPlaceMode
# 如果检查发现明显拥塞热点，可评估提高拥塞优化力度
# 不要在没有分析依据时直接修改正式项目参数
setPlaceMode -place_global_cong_effort high
```

**参数使用提醒** 上面的 high 是可选优化示例，不是默认推荐值。修改前先记录 getPlaceMode 的原始设置，并在测试副本中比较结果。

### 六、Placement 前必须完成的准备工作

Placement 会修改大量标准单元的位置，运行前必须确认输入数据库和约束正确。

| 检查项目 | 需要确认的内容 |
|---|---|
| 数据库 | 恢复第十二课 Floorplan 交付的正确 .enc checkpoint |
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
# 示例：查询指定 SRAM 的放置状态
set m [dbGet top.insts.name u_sram0 -p]
puts "STATUS = [dbGet $m.pStatus]"
# 如需固定 Macro，应使用项目允许的状态设置流程
# 不要在未确认实例名和状态前批量修改所有 Block
```

#### 6.2 Placement 前的检查命令

```tcl
# 检查设计数据库
checkDesign -all
# 查看当前 Placement Mode
getPlaceMode
# 如果当前流程支持，可运行 Placement 前的时序基线检查
timeDesign -prePlace
```

如果当前设计没有有效 SDC 或 MMMC 约束，工具可能只能按线长等目标进行布局，不能把这样的结果当作完整的时序驱动布局结果。

**重要** 你之前提供的真实 Innovus 截图底部显示 Not in Memory。执行本课命令前，必须先载入第十二课交付的 Floorplan 数据库。

### 七、Innovus 20.10 GUI 实际操作

#### 7.1 找到 Place 菜单

:::fig stage3-l13-6.png | 图 6：用户提供的真实 Innovus 20.10 主界面，已标注 Place 菜单入口。原始会话为 Not in Memory。
:::

:::fig stage3-l13-7.png | 图 7：Place 菜单位置放大图。
:::

- 先恢复第十二课交付的设计数据库，确认底部不再显示 Not in Memory。
- 确认 Core、Rows、Macro、PG 和 Blockage 已经载入。
- 点击顶部 Place 菜单，查看当前版本提供的 Placement 相关操作。
- 在右侧 All Colors / Display Control 中展开 Instance，打开 StdCell 显示。
- 根据需要打开 Row、Blockage、Power、Net 和 Route 显示。
- 运行 Placement 后使用 Fit / Zoom 查看全局标准单元分布。
- 打开 Density Map 显示选项，检查局部密度热点。

说明：你提供的原始截图没有展开 Place 下拉菜单，因此本课只标注真实菜单入口，不猜测具体子菜单文字。Placement 的实际执行命令以 Tcl 和本机 20.10 帮助为准。

#### 7.2 查看 Density Map

Innovus User Guide 19.11 说明可以通过主窗口 Visibility toggles 或 All Colors → Color Preferences → View Only → Density Map 显示 Placement Density Map。20.10 的菜单布局可能略有差异。

### 八、Tcl 实战：运行一次基础 Standard Cell Placement

本课使用 place_opt_design 作为标准单元 Placement 的集成流程命令。根据 Innovus User Guide，它会执行预布局优化和标准单元布局，并在相应流程中继续进行 Pre-CTS 优化。

**不要混用两套流程** 部分旧流程会将 placement 和 preCTS optimization 分开执行；本课先学习集成命令 place_opt_design。不要在没有理解项目流程的情况下，再额外重复运行另一套完整 Placement 命令。

#### 8.1 运行前保存 checkpoint

```tcl
# 保存 Placement 前数据库，便于回退和比较
saveDesign ../checkpoint/pre_place.enc
# 查看当前 Placement Mode
getPlaceMode
# 查看非默认 Placement 设置（如果本机版本支持）
getPlaceMode -nonDefault
```

#### 8.2 启动 Placement

```tcl
# 运行标准单元 Placement 与集成的 Pre-CTS 优化流程
place_opt_design
```

运行时观察 Innovus Log：

- 是否识别到正确的标准单元实例数量。
- 是否存在没有可放置面积的提示。
- 是否存在缺少 Row / Site 的错误。
- Global Placement 是否正常迭代。
- 是否进入 Legalization / Detailed Placement。
- 是否有大量 unplaced 或 placement violation。

#### 8.3 检查 Placement 结果

```tcl
# 检查布局合法性并输出报告
checkPlace ../reports/place_check.rpt
# 查看 Placement Density Map
reportDensityMap
# 可选：运行 Pre-CTS 时序分析，详细 Setup / Hold 将在后续课时学习
timeDesign -preCTS
```

checkPlace 用于检查 Placement 合法性；Density Map 用于查看局部密度。两者不能互相替代。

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
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Global Placement 与 Legalization 的主要区别是什么？ | 前者计算整体布局位置；后者把单元调整到合法 Row / Site 并消除重叠 |
| 2 | Site 的作用是什么？ | 定义标准单元合法放置的最小网格单位 |
| 3 | 为什么平均利用率不能代表所有局部区域都不拥塞？ | 局部 Bin 密度可能远高于全局平均值 |
| 4 | Timing-driven Placement 可能带来什么副作用？ | 关键单元聚集，可能增加局部密度和拥塞 |
| 5 | place_opt_design 主要完成什么？ | 标准单元 Placement 与集成的 Pre-CTS 优化流程 |
| 6 | checkPlace 和 reportDensityMap 的作用有什么不同？ | 前者检查放置合法性；后者显示局部密度分布 |
| 7 | 为什么 Placement 前要检查 SDC / MMMC？ | 否则时序驱动布局可能缺少正确的时序目标 |

:::pitfall 把 place 阶段的 hold 违例当真
**现象**：跑完 place，看报告发现 hold 有一堆负 slack，赶紧去修。

**事实**：place 阶段时钟还是 **ideal**（工具假设时钟同时到达所有寄存器），这时候 hold 天生就满足，如果报出 hold 违例，通常是约束或模型配错了。

**为什么 hold 与频率无关** 从公式推导就能看出来：

```text
hold 条件：Tlaunch + Tck2q + Tdatapath > Tcapture + Thold + Tuncertainty
                                        ↑ 注意 Tcycle 被消掉了
```

因为 hold 比较的是「下一个数据」和「当前捕获沿」，两边都加了同一个周期，相减时抵消。**所以降低频率不会改善 hold。**

**记住**：**place 阶段不看 hold，hold 的问题留到 Post-CTS 修**（那时时钟是真实的，才有意义）。
:::

:::pitfall 用平均密度判断「还能不能放进更多单元」
**现象**：`checkPlace` 报平均密度 55%，觉得还有空间，继续往里塞。

**事实**：平均 55% 可能意味着「大部分区域 50%，某几个角落 95%」。工具报的是汇总值，不反映分布。

**后果**：那个 95% 的角落，CTS 一插 buffer 就爆，route 一绕就 short，而你看总数字觉得没问题。

**做法**：看 **Density Map**（密度热图），确认没有局部尖峰；必要时用 partial blockage 局部降密度。
:::

:::pitfall 死磕 WNS 却不管 TNS
**现象**：WNS 是 -0.05ns，觉得很轻微，直接往下走。

**事实**：同样是 -0.05ns，TNS 可能是 -0.06ns（只有一条路径略超，好修），也可能是 -8ns（上百条路径超标，难修）。

**后果**：看着 WNS 数值小就以为没事，实际后面 CTS 之后 TNS 会放大，变成一堆收敛不了的路径。

**判断方法**：**先看 TNS 判断工作量，再看 WNS 判断最差程度。** TNS 超过 -5ns 通常是结构性问题，要回头改 FP 或降密度，不是修几条路径能解决的。
:::

:::pitfall 为了修 setup 把单元都换成大驱动
**现象**：setup 违例，把所有关键路径上的 buffer 全换成 X8、X16。

**事实**：大驱动单元面积大、漏电大。全换大驱动会让面积暴涨、功耗上升，而且可能把别处的密度挤爆。

**后果**：setup 修好了，但面积超预算、功耗超标、密度爆掉导致 route 绕不通——一个问题换成三个问题。

**正确做法**：优先用 **Path Margin** 让工具多努力一轮；其次才考虑局部换驱动；换的时候只动真正关键的那几条路径。
:::

:::quiz
Global Placement、Legalization、Detailed Placement 三个阶段各做什么？为什么不能一步到位？| Global 只管位置不管合法（按时序/拥塞/线长算理想位置，允许重叠）；Legalization 把它挪到合法位置（进 Row、对齐 Site、消重叠）；Detailed 做局部微调。不能一步到位是因为「最优位置」往往不合法，而强行合法化会破坏优化效果，所以要分阶段、合法化后再优化一轮。
Scan Reorder 为什么必须在 place 之后做？| 因为扫描链的连接顺序是 DFT 按逻辑排的，和物理位置无关。place 之后位置确定了，按位置重排链的顺序才能让连线变短。不做的话，链上相邻的触发器可能被摆在芯片对角，拉一条横穿全片的长线。
Multibit Banking 的收益和代价分别是什么？| 收益：多个相同单元合并成一个多比特单元，共享内部结构，省面积、省连线（时钟线从 4 根变 1 根）、省时钟功耗。代价：合并后的单元必须摆在一起，失去分别优化的灵活度。
group_path 的四类基本分组是什么？哪一组该给高力度？| reg2reg（寄存器到寄存器）、in2reg（输入到寄存器）、reg2out（寄存器到输出）、in2out（输入直通输出）。reg2reg 该给 high，因为芯片性能主要由它决定；其他三组通常有约定的外部延迟预算，给 low 就够。
Path Margin 这个技巧的原理是什么？为什么有效？代价是什么？| 原理是工具按你给的目标优化。你虚报一个更严的目标（-120ps），工具就拼命优化，实际修到 -80ps，撤掉 margin 后回头看不违例了。有效是因为「骗」工具多干活。代价是可能过度优化，面积和功耗增加，所以只在关键路径局部用。
为什么 place 阶段不看 hold？| 因为此时时钟是 ideal 的，工具假设时钟同时到达所有寄存器，Tlaunch = Tcapture，hold 条件天然满足。而且从公式看 Tcycle 被抵消，hold 与频率无关。真正有意义的 hold 分析要等 CTS 之后时钟变真实。
WNS 和 TNS 分别告诉你什么？为什么要一起看？| WNS 告诉你最差的那一条有多差（判断能不能救），TNS 告诉你一共有多少违例（判断要花多少工作量）。两者数值可能差很多：WNS 一样但 TNS 差 100 倍，工作量差十倍。只看 WNS 会严重误判。
为什么不能靠「全部换大驱动」修 setup？| 大驱动单元面积大、漏电大。全换会让面积暴涨、功耗超标、密度挤爆导致 route 绕不通。一个问题换成三个问题。应该优先用 pathmargin 让工具多努力，其次局部换真正关键的路径。
:::

:::check
- 能说出三个布局阶段各做什么，以及为什么不能合并
- 能解释 Scan Reorder 的必要性，以及不做会导致什么
- 能说出 Multibit Banking 的收益与代价
- 能列出 group_path 四类分组，并说出哪组给 high effort
- 能解释 pathmargin 的原理与代价，知道该在什么范围用
- 能用脚本算出总面积并反推 Die 尺寸
- 知道 place 阶段不看 hold，并能用公式说明原因
- 会同时看 WNS 和 TNS 判断收敛工作量
- 会看 Density Map 而不是只看平均密度
:::

### 十一、本课总结与下一课

- 理解 Placement 在 Floorplan、Powerplan、CTS 和 Route 之间的位置。
- 掌握 Standard Cell、Row、Site 的基本关系。
- 理解 Global Placement、Legalization 和 Detailed Placement 的区别。
- 理解全局利用率、局部 Density Map 与拥塞的区别。
- 理解 Timing-driven 和 Congestion-driven Placement 的权衡。
- 能够在 Innovus 20.10 中使用 place_opt_design、checkPlace 和 reportDensityMap。
- 能够保存 Placement checkpoint 并整理基础检查结果。

下一课：Placement 第 2 / 4 课时 Placement Density、目标密度设置、拥塞分析与 Placement Mode 调整。下一课将深入学习 Density Map、局部热点、拥塞驱动布局和如何调整 placer 参数。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Placing the Design，第 451–468 页：Preparing for Placement、Placing Standard Cells、Checking Placement、Density Map。

2. Cadence Innovus User Guide, Product Version 22.10（September 2022），Flows—Design Implementation Flow，第 108–109 页：GigaPlace、place_opt_design、slack-driven / congestion-driven placement 和 Placement Analysis。

3. pdVerse，Innovus Placement & Pre-CTS Optimization：Placement readiness、Global Placement、Legalization、Detailed Placement、checkPlace 和 Density Map。该资料中的示例设计和数值为教学数据，不是用户项目实测结果。

4. 用户提供的 Cadence Innovus 20.10 主界面截图，用于标注 Place 菜单入口和右侧 All Colors 显示控制区域。

说明：用户实际软件为 Innovus 20.10。本课命令语法参考公开的 Innovus 19.11 / 22.10 文档；20.10 不同补丁和项目配置可能存在差异，执行前请在本机使用 command -help / man 核对。所有密度、尺寸、利用率和示例坐标均为教学数据，不代表 40nm PDK 固定规则。
:::interview 面试题 · Placement 基础
?Global Placement、Legalization、Detailed Placement 三个阶段各做什么？为什么不能一步到位？| Global 只管位置不管合法（按时序/拥塞/线长算理想位置，允许重叠）；Legalization 把位置挪到合法（进 Row、对齐 Site、消重叠）；Detailed 做局部微调。不能一步到位是因为最优位置往往不合法，强行合法化会破坏优化效果。| 追问：合法化之后为什么还要再优化一轮？答：因为合法化过程中打乱了一部分优化结果，需要恢复。
Scan Reorder 是什么？为什么必须在 place 之后做？| 扫描链是 DFT 把触发器串成的长链，网表里按逻辑顺序排，与物理位置无关。place 之后位置确定了，按位置重排链的顺序才能让连线变短。| 追问：不做会怎样？答：链上相邻的触发器可能被摆在芯片对角，拉一条横穿全片的长线，占用资源、时序差、功耗高。
Multibit Banking 的收益和代价分别是什么？| 收益：多个相同单元合并成一个多比特单元，共享内部结构，省面积、省连线（时钟线从 4 根变 1 根）、省时钟功耗。代价：合并后必须摆在一起，失去分别优化的灵活度。| 追问：什么情况下该用？答：触发器密集、位置可控、时序要求不极端的区域。
group_path 的四类基本分组是什么？哪一组该给高力度？| reg2reg、in2reg、reg2out、in2out。reg2reg 该给 high，因为芯片性能主要由它决定；其他三组通常有约定的外部延迟预算，给 low 就够。| 追问：还有哪些常见分组？答：reg2mem、mem2reg、reg2cg、mem2mem，其中 reg2cg 对时钟树质量很关键。
Path Margin 这个技巧的原理是什么？代价是什么？| 工具按你给的目标优化。虚报一个更严的目标（-120ps），工具拼命优化到 -80ps，撤掉 margin 后回头看不违例了。代价是可能过度优化，面积和功耗增加。| 追问：什么情况下用？答：关键路径上局部用，不要全局用。
:::
