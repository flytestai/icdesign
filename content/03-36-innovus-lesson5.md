---
id: 03-36-innovus-lesson5
no: 37
stage: 3
title: 第 5 课时｜IO Boundary 与 IO Pin 规划
en: Lesson 5: IO Boundary and Pin Planning
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: IO Pin 规划是 Floorplan 里最不能返工的一步——位置一旦锁定，封装、PCB、测试治具全跟着定。本课给出完整方法论：先分组后分边（五类接口各自的摆放要求）、按内部模块邻近距离分配边（IO 跟着模块走）、同边排序（DDR 的 DQS 夹在 DQ 中间、GPIO 分组连续）、P/G/ESD/Corner Pad 配置、高速与模拟 IO 的特殊隔离要求、以及与封装（Wire Bond vs Flip-Chip）的协同，最后附七类常见错误与 Tapeout 前检查清单。
---

## 第 5 课时｜IO Boundary 与 IO Pin 规划 {#l5}

:::fig stage3-l5-1.png | 图 5-1 Block-level 设计中 Die/Block 边界、Core 与四边 IO Pin 分布示意
:::

**本课核心任务** 理解 IO Boundary 与 Die/Core 的关系，学会根据端口功能规划管脚分组和边缘位置，并通过 Innovus 20.10 的 Pin Editor / editPin 完成基本管脚摆放。

:::goal 区分 Die Boundary、Core Boundary、IO Boundary 的作用；能解释逻辑 Port 与物理 IO Pin 的区别；根据接口、总线、时钟、复位和数据方向规划管脚分布；能说出 Pin Editor 中的 Pin List、Side、Layer、Spread、Spacing 等设置；能够使用 editPin 完成分边放置，并使用合法性检查命令检查结果。
:::
:::scene 芯片要和外界通信，几根到几百根信号要伸出去。这些信号从哪条边出去、按什么顺序排、每根占多宽——这就是 IO Pin 规划。**这件事定错了代价最大**：Pin 位置一旦锁定，封装、PCB 走线、测试治具全都跟着定。等发现某根高速信号的 Pin 摆在了错误的一边，改的不是版图，是整块板子。
:::

:::term IO Boundary | IO 边界
Die 内部再往里缩一圈的界线，是**允许摆 Pin 的区域的边界**。Pin 不能贴着 Die 边缘放（要留切割和封装余量），所以实际摆放范围是 IO Boundary 以内。
:::

:::term Pin Editor | 引脚编辑器
Innovus 的图形化 Pin 摆放工具。可以在界面上拖拽、按边分组、预览效果。适合少量 Pin 和调整；**但工程上真正用的是 editPin 命令**——因为几十上百根 Pin 手拖不现实，也没法复现。
:::

### 一、为什么要做 IO Pin 规划？

综合网表中的 input、output、inout 端口只是逻辑接口。进入物理设计后，必须为这些顶层端口确定物理位置、所在金属层、几何尺寸和间距，这项工作就是 IO Pin Placement（IO 管脚摆放）。

#### 1.1 逻辑 Port 与物理 IO Pin

| 对象 | 属于哪一层 | 主要信息 | 例子 |
|---|---|---|---|
| Port（逻辑端口） | 逻辑 / 网表层 | 端口名称、方向、位宽、连接关系 | input clk; output done; |
| IO Pin（物理管脚） | 物理设计层 | 边/坐标、金属层、Pin 形状、宽度/深度、状态 | clk 放在 LEFT，使用合法信号层 |
| IO Pad（输入输出 Pad 单元） | 芯片级物理单元 | Pad Cell、ESD、封装焊盘等 | PAD_IN、PAD_OUT |

**重点区分** 普通 Block-level IO Pin 不等于 Full-chip IO Pad。Pin Editor 里的信号 Pin 是物理端口形状；Pad Cell 是芯片外围的实体 IO 单元。全芯片 Pad Ring 规划还涉及 ESD、封装和电源 Pad。

#### 1.2 三种边界如何理解？

| 边界 | 含义 | 设计时关注 |
|---|---|---|
| Die Boundary | 芯片 / Block 的最外层物理边界 | 最终外形、芯片面积、封装限制 |
| Core Boundary | 内部主要标准单元布局区域 | 标准单元、宏单元、Row、利用率 |
| IO Boundary | IO 端口或 IO Pad 所在的外围边界/区域概念 | Pin 所在边、IO Ring、Pad 与 Core 的关系 |

重要：不同设计类型和流程中，IO Boundary 不一定是一个独立、固定的矩形对象。Block-level 设计的信号 Pin 常沿 Block/Die 边界放置；Full-chip 设计还可能存在 IO Pad Ring、Pad Row 和独立的 IO 物理区域。不能把两种场景混为一谈。

### 二、IO Pin 规划前要准备什么？

#### 2.1 获取顶层端口列表

首先从综合后的顶层 Verilog / 网表中确认所有顶层端口名称、方向和位宽。不要凭信号名字猜测方向。

```tcl
module top (
    input        clk,
    input        rst_n,
    input        start,
    input  [3:0] addr,
    input  [3:0] din,
    output [3:0] dout,
    output       done,
    output       error
);
    // design logic
endmodule
```

| 端口组 | 端口 | 方向 | 数量 |
|---|---|---|---|
| 时钟 / 复位 / 控制 | clk、rst_n、start | Input | 3 |
| 地址总线 | addr[3:0] | Input | 4 |
| 输入数据总线 | din[3:0] | Input | 4 |
| 输出数据总线 | dout[3:0] | Output | 4 |
| 状态信号 | done、error | Output | 2 |
| 合计 | — | — | 17 |

#### 2.2 确认工艺库允许的 Pin Layer

- 查看 Technology LEF 中的 routing layer 定义及方向（HORIZONTAL / VERTICAL）。
- 确认项目约束允许哪些金属层作为 IO Pin Layer。
- 检查 Pin Layer 与后续信号布线层、轨道方向和 Pin Access 是否兼容。
- Pin Width、Pin Depth、Spacing 必须满足工艺规则及项目约束。

**不要照抄 M3** M3 仅是命令示例中的占位示范，不代表所有 40nm 工艺都要求 IO Pin 放在 M3。必须使用你的 PDK / LEF / 项目约束允许的层。

### 三、IO Pin 应该怎样分布？

这一节把「IO 怎么摆」讲成一个完整方法论。**先看全景**，再一步步拆。

:::fig io-overview.jpg | 图 5-2  IO 摆放总览。左边是「为什么重要」四条，右边是「核心原则」六条，中间是芯片剖面上各类 IO 的位置关系，底部是六步流程。这张图值得先看两分钟——它是整节的骨架。
:::

**目标只有一个**：**可布线、时序好、供电稳、封装友好**。

四条理由决定了 IO 摆放为什么难：减少布线长度与拥塞、改善时序与信号完整性、便于封装与引脚分配、兼顾供电 ESD 与可制造性。**四个目标经常互相冲突**——比如把同类信号集中能减少布线，但可能让某一边电源 pad 太稀。

**六条核心原则**（后面逐条展开）：

| # | 原则 | 一句话解释 |
|---|---|---|
| 1 | **先分组，再分边** | 别急着决定放哪条边，先把信号分类 |
| 2 | **接口靠近对应模块** | IO 要离它连接的逻辑模块近 |
| 3 | **总线连续、时钟成对** | 同组信号不能被打散 |
| 4 | **电源地均匀分布** | 不能一边密一边稀 |
| 5 | **高速/模拟优先隔离** | 敏感接口要单独规划 |
| 6 | **与封装协同优化** | 不能脱离 package pin map 单独定 |

**经验总结**：先定大接口与高速接口，再补普通 GPIO，最后做拥塞/时序/IR drop 联合检查。

#### 3.1 第一步：先按接口和功能分组

:::fig io-group.jpg | 图 5-3  分组的方法：左边是分组的目的（减少跨区布线、避免接口被打散），中间是芯片示意，右边是五条实用规则，下方是五类接口的摆放建议表。
:::

**为什么必须先分组** 如果一开始不分组，后面很容易出现**接口跨多边、布线拥塞、pin assignment 反复修改**——改到第三次你就想推倒重来。

**五类接口的典型特点**

| 类型 | 典型信号 | 摆放建议 |
|---|---|---|
| **宽总线接口** | DDR/LPDDR | 成组连续摆放，按 Byte Lane 组织 |
| **高速差分** | PCIe/SerDes/USB3 | 成对、同侧、远离拐角 |
| **低速控制** | I2C/SPI/UART/JTAG | 靠近控制模块，便于调试 |
| **普通 GPIO** | 中断/状态/控制 | 后补，填充剩余位置 |
| **模拟 IO** | ADC/DAC/PLL 相关 | 独立分区，与噪声源隔离 |

**五条实用规则**

| # | 规则 | 为什么 |
|---|---|---|
| 1 | 同一接口尽量同边或相邻边 | 跨边要绕线，线长和拥塞都增加 |
| 2 | 数据/控制/时钟分层次组织 | 避免低速信号夹在高速信号中间 |
| 3 | 差分对必须成对出现 | 差分靠两根线对称抵消共模噪声，拆开就没意义 |
| 4 | 电源/地单独规划 | 电源 pad 的密度要求跟信号完全不同 |
| 5 | **先放关键接口，再放通用 IO** | 关键接口位置受限多，先定它；GPIO 灵活可后补 |

**分组流程**：接口列表 → 按协议分类 → 合并相关信号 → 形成 IO Group。

:::term Package Pin Map | 封装引脚映射
封装基板上每个引脚（或焊球）对应芯片哪个 pad 的映射表。**IO 规划不能脱离它单独决定**——pad 顺序最终要能和 package pin 对上，否则 bond wire 会交叉或 bump 走不出去。
:::

:::term Wire Bond | 打线封装
芯片正面朝上，用金线把 die 边缘的 pad 连到封装引脚。优点是成本低，缺点是 bond wire 有电感（高速受限）、pin 数受周长限制、**边界顺序非常关键**（金线不能交叉）。
:::

:::term Flip-Chip | 倒装封装
芯片翻转，用 bump 阵列直接贴到基板上。优点是引脚密度高、高速性能好、供电能力强，缺点是成本高、需要 escape routing。IO 规划上**更强调 bump map 与 escape**，而不是 pad ring 顺序。
:::

:::term IO Group | IO 分组
把功能相关、时序相关或电气特性相同的信号归成一组的做法。分组是 IO 规划的第一步，也是后面 `editPin` 里 `-pin $list` 操作的对象。分组错了，后面怎么摆都别扭。
:::

#### 3.2 第二步：按内部模块邻近距离分配边

:::fig io-side.jpg | 图 5-4  左边「推荐摆法」是 IO 紧邻对应模块（DDIE 靠近 DDR Controller、PCIe 靠近 PCIe MAC）；右边「不推荐摆法」是 IO 远离模块，红色标注了「线长、拥塞大」。中间是就近摆放的五条收益。
:::

**核心思想一句话**：**IO 要尽量靠近对应逻辑模块，缩短关键连线。**

> **Floornplan 不能只看边界好不好看，而是要让内部连接最自然。**

**就近摆放的五个收益**

| 收益 | 说明 |
|---|---|
| 线长更短 | 从 pad 到模块的距离直接缩短 |
| 拥塞更低 | 短距离走线占的资源少 |
| 时序更容易收敛 | 线短 → RC 小 → 延迟小 |
| 跨层过孔与绕线更少 | 不用为了绕开别的模块而换层 |
| 接口时钟树更清晰 | 时钟从 pad 到模块路径短且直 |

**反面例子**：如果把 USB 放在远离 USB Ctrl 的那一边，中间要横穿 CPU/SoC 区域——**线特别长、还堵在核心区**。

**五个布局要点**

| # | 要点 |
|---|---|
| 1 | **先看内部模块位置**，再决定 IO 放哪边 |
| 2 | 接口优先靠最近边 |
| 3 | 必要时使用相邻两边（接口信号多时） |
| 4 | **避免关键总线横穿全芯片** |
| 5 | 拥塞热点要预留通道 |

**注意第 1 条的顺序**：不是「先决定 IO 在哪，再摆模块」，而是**先摆内部模块，IO 跟着模块走**。这个顺序反了，后面一定要大改。

#### 3.3 第三步：同一条边上的顺序怎么排

:::fig io-order.jpg | 图 5-5  IO 排序。例 1 是 DDR 单 Byte Lane 的完整 Pad 顺序（数据/选通/时钟/命令地址/控制/电源），例 2 是 GPIO Bank 的良好与不良排序对比，右上角说明「为什么顺序重要」。
:::

**边分配定完了，还有同一条边上的排序问题。**

> **很多问题不是边分错，而是同边上的顺序排乱了。**

**例 1：DDR 单 Byte Lane 的标准 Pad 顺序（从左到右）**

```text
VSSIO | DQ0 DQ1 DQ2 DQ3 | DQS0 DQS0# | DQ4 DQ5 DQ6 DQ7 | DMK | CLK# | CA0 CA1 CA2 CA3 | CS# RAS# CAS# WE# RESET# | VDDIO
  ↑        数据(DQ)         选通(Strobe)      数据(DQ)      时钟     命令/地址            控制                ↑
电源                                                                                                    电源
```

| 片段 | 作用 | 为什么这个位置 |
|---|---|---|
| **DQ0-3** | 数据 0-3 | 按字节组连续 |
| **DQS0/DQS0#** | 数据选通（差分对） | 夹在两组数据中间，两边对称 |
| **DQ4-7** | 数据 4-7 | 紧接同字节另一组 |
| **DMK** | 数据掩码 | 数据组附近 |
| **CLK/CLK#** | 时钟（差分对） | 居中，到各 DQ 距离均衡 |
| **CA0-3** | 命令/地址 | 靠后，与数据分开 |
| **CS#/RAS#/...** | 控制信号 | 最靠后 |
| **VSSIO/VDDIO** | 电源/地 | **两端收口** |

**为什么这样排** DDR 是源同步接口，DQS 和 DQ 之间要严格等长；DQS 夹在中间，两侧 DQ 长度都好控。时钟再居中，到各 DQ 的偏差最小。

**例 2：GPIO Bank 的良好与不良排序**

```text
✅ 良好：VSSIO | GPIO0 GPIO1 GPIO2 GPIO3 | GPIO4 GPIO5 GPIO6 GPIO7 | VDDIO
                 └── GPIO[3:0] 一组连续 ──┘ └── GPIO[7:4] 一组连续 ──┘

❌ 不良：VSSIO | GPIO0 GPIO4 GPIO1 GPIO5 | GPIO2 GPIO6 GPIO3 GPIO7 | VDDIO
                 └─ 同组被打散、分组边界不清、交叉与回绕增加 ─┘
```

**为什么「不良」的看着也整齐，但还是错的** 因为 GPIO[3:0] 和 GPIO[7:4] 属于两个不同的功能组（可能接不同的外设）。交叉摆放会导致：
- 同组信号被打散（不连续）；
- 分组边界不清（不利于布线）；
- 增加交叉与回绕（影响时序与 SI）。

**六条排序原则**

| # | 原则 | 理由 |
|---|---|---|
| 1 | **同一总线位宽连续摆放** | 连续才好等长、好布线 |
| 2 | **按 Byte Lane / Channel 分组** | DDR 这类接口本身按字节组织 |
| 3 | **差分对相邻且对称** | 差分靠对称抵消噪声 |
| 4 | **时钟靠近关键接收端** | 时钟到各数据线的偏差最小 |
| 5 | **控制信号靠近对应接口组** | 控制线和数据线要一起走 |
| 6 | **电源/地按规则插入** | 每几个信号插入一对 P/G |

**四个检查项**（排完顺序后过一遍）

```text
□ 是否连续？     —— 同组信号中间没被别的信号插队
□ 是否成对？     —— 差分对（DQS/DQS#、CLK/CLK#）相邻
□ 是否按 byte lane？ —— DDR 类按字节组织
□ 是否有足够的 P/G 间隔？ —— 每 N 个信号插入一对电源地
```

#### 3.4 第四步：电源、地、ESD、Corner Pad 怎么配

:::fig io-power-esd.jpg | 图 5-6  电源/地/ESD/Corner Pad 的配置。中间是完整的 pad ring 结构（VDDIO/VSSIO 重复插入、四角 Corner Pad、ESD Ring、模拟隔离环），下方是良好与不良示例对比。
:::

**这一节最容易被忽略，但它决定了前面所有信号 IO 能不能正常工作。**

> **信号 IO 不是单独存在，必须放在可靠的供电与保护体系里。**
> **很多 IO 问题最后表现为信号问题，但根因其实是 P/G/ESD 规划不到位。**

**六条布局要点**

| # | 要点 | 为什么 |
|---|---|---|
| 1 | **P/G Pad 要均匀分布** | 电流从各段均匀取，避免局部压降 |
| 2 | 不要长距离没有电源地支撑 | 中间段没有电源，那段 IO 驱动能力差 |
| 3 | **四角必须保留 Corner Pad** | 角部结构脆弱，需要专门 pad |
| 4 | 高速区适当增加地参考 | 高速信号要就近回流 |
| 5 | 模拟区使用独立电源或隔离供电 | 防数字噪声污染 |
| 6 | 遵守 IO library 的 ESD 规则 | 不按库规则摆，ESD 通路不完整 |

**五个常见后果（规划不到位的代价）**

| 后果 | 原因 |
|---|---|
| **IR drop 偏大** | P/G pad 太少或分布不均 |
| **地弹噪声（Ground Bounce）** | 多个 IO 同时翻转时地电位被抬起 |
| **ESD 路径不完整** | pad 顺序打断了 ESD 泄放通路 |
| **封装回流路径差** | 地 pad 离信号 pad 太远 |
| **模拟性能被数字噪声污染** | 模拟区没有独立电源和隔离环 |

**良好 vs 不良示例**

```text
✅ 良好：... VDDIO VSSIO VDDIO VSSIO VDDIO VSSIO ...   均匀交替
❌ 不良：... VDDIO VSSIO □□□□□□□□ VDDIO ...          一侧电源 pad 过稀
                                                      （易产生 IR drop、地弹）
```

:::term Corner Pad | 角垫
芯片四个角上专门放置的 pad。角部是 ESD 和机械应力的薄弱点，必须专门处理。**四角必须保留 Corner Pad**，不能图省事用普通 IO 占掉。
:::

:::term Ground Bounce | 地弹
多个 IO 同时翻转时，瞬间大电流流过封装电感，把地电位「抬」起来，导致本来该是 0 的信号被误判。P/G pad 均匀分布和就近布置地参考是主要缓解手段。
:::

#### 3.5 第五步：高速 IO 与模拟 IO 的特殊摆法

:::fig io-highspeed-analog.jpg | 图 5-7  左边高速 IO（PCIe/SerDes/USB3）：差分对必须远离拐角、成对、短直对称；右边模拟 IO（ADC/DAC/PLL）：必须独立分区、加 Guard Ring、远离大电流开关。下方是两组「不良 vs 良好」对比。
:::

**越敏感的接口，越要优先规划位置、间距与隔离。** 这两类 IO 的共同点是：**都不适合最后随便塞。**

**高速 IO（PCIe / SerDes / USB3）**

| 要点 | 说明 |
|---|---|
| **远离拐角** | 拐角处封装走线和回流路径都变差 |
| **差分对成对** | TX+/TX- 必须相邻，长度匹配 |
| **短、直、对称** | 差分靠对称抵消共模噪声 |
| **同参考平面** | 参考平面不连续会破坏回流路径 |
| **减少 stub** | 多余的短线分支会造成反射 |
| **地参考充分** | 高速信号要就近回流 |

**模拟 IO（ADC/DAC/PLL/Reference）**

| 要点 | 说明 |
|---|---|
| **独立分区** | 和数字逻辑物理隔开 |
| **Guard Ring 包围** | 用保护环隔开噪声 |
| **独立电源（AVDD/AVSS）** | 不与数字共用电源 |
| **远离大电流开关** | 开关噪声会污染模拟信号 |
| **优先选边** | 放在安静的一侧 |

**四条共同原则**

1. **优先选边**（这两类接口位置受限最多，要最先定）
2. **避免噪声源相邻**
3. **给足 keep-out / spacing**
4. **与封装/板级回流路径协同**

:::term Guard Ring | 保护环
围绕模拟区的一圈隔离结构（通常是衬底/阱接触），用来阻断数字噪声通过衬底耦合进模拟电路。模拟 IO 区必须加。
:::

:::term Escape Routing | 逃逸布线
封装基板上把芯片 pad 引到封装球（ball）的那段走线。Flip-Chip 里这个最难——几百个 bump 挤在芯片上，要一层层「逃」到基板焊球。
:::

#### 3.6 第六步：结合封装一起看

:::fig io-package.jpg | 图 5-8  左边 Wire Bond 方案（pad ring + bond wire，强调避免交叉）；右边 Flip-Chip/Bump 方案（bump array + escape routing）。下方是两种封装在四个关注点上的对比表。
:::

**核心原则**：**IO 摆放不能脱离 package pin map 单独决定。**

**两种封装方案的根本差异**

| | **Wire Bond** | **Flip-Chip / Bump** |
|---|---|---|
| 互连方式 | 金线从 die 边缘连到 package pin | 倒装，bump 阵列直接贴到基板 |
| 顺序要求 | **边界顺序非常关键**（金线不能交叉） | 更灵活但仍需分组 |
| 高速性能 | 受 bond wire 电感影响大 | 更适合高速/大带宽 |
| 供电能力 | 较受限制 | P/G bump 可更密 |
| Floorplan 影响 | 更强调 pad ring 排序 | 更强调 bump map 与 escape |

**Wire Bond 的三条注意**

1. 每一边的 pad 顺序很重要，**要与 package 引脚顺序匹配**
2. 避免 bond wire 交叉，保持走线简单直观
3. 相关的引脚（同一接口/电源组）按自然顺序排布

**Flip-Chip 的两条注意**

1. 高速信号或大电流信号可以使用优化的 bump 位置（靠近相应的走线/供电通道）
2. **仍要做好信号分组**，并尽量靠近对应的逻辑模块

**五步协同建议**

```text
(1) 先拿到 package pin map
(2) Die 和 package 同时评审
(3) 高速接口优先协同
(4) P/G 不要只在 die 内优化
(5) 必要时允许 pin swap，但要受控
```

> **最理想的 IO 布局，通常是 die、package、board 一起折中的结果。**

#### 3.7 七类常见错误与修正

:::fig io-mistakes.jpg | 图 5-9  七组「错误 vs 修正」对比：接口被打散到三条边、时钟夹在嘈杂 GPIO 中间、高速差分靠近 Corner Pad、模拟 IO 挨着大电流区、某一边几乎没有 P/G Pad、内部模块与接口相距很远。右边列出这些错误会带来什么。
:::

**看懂反例比只看原则更容易避坑。** 这一节相当于「体检表」——你做完 IO 规划，逐条对一遍。

| # | 错误 | 修正 |
|---|---|---|
| 1 | **接口被打散到三条边** | 同一接口集中到同边/相邻边 |
| 2 | **关键时钟夹在嘈杂 GPIO 中间** | 时钟成对，并远离噪声源 |
| 3 | **高速差分靠近 Corner Pad** | 高速通道远离拐角并保持对称 |
| 4 | **模拟 IO 挨着大电流数字区** | 模拟区隔离，加 Guard Ring |
| 5 | **某一边几乎没有 P/G Pad** | VDD/VSS 均匀分布 |
| 6 | **内部模块与接口相距很远** | 按邻近原则重新分边 |

**这些错误会带来什么**

| 后果 | 对应哪些错误 |
|---|---|
| 布线拥塞 | 1、6 |
| 时序恶化 | 1、2、3、6 |
| SI/EMI 风险上升 | 2、3 |
| IR drop 与地弹噪声 | 5 |
| 封装与 ECO 反复修改 | 1、6 |

> **遇到问题时，不要只调单根线，先回头检查 IO 架构是否合理。**

**这句话很关键**：如果布线堵在某个区域，你以为是布线器不给力，其实是 IO 摆错了位置——**问题在架构层，不在工具层**。

#### 3.8 完整流程与 Tapeout 前检查清单

:::fig io-flow-checklist.jpg | 图 5-10  左列是八步实战流程（从读规格到迭代冻结），右边是八条 Tapeout 前检查项（带勾选框）。底部那句「IO 摆放做得好，后面的 place & route 会轻松很多」是整节最实在的话。
:::

**八步流程**

| # | 步骤 | 你要做什么 |
|---|---|---|
| 1 | **读规格与接口清单** | 先搞清楚有哪些接口、多少信号 |
| 2 | 识别关键接口与约束 | 哪些是高速/差分/时钟，哪些受限最多 |
| 3 | 按功能/速度/电压分组 | 形成 IO Group |
| 4 | 根据模块位置分配边 | IO 跟着模块走 |
| 5 | 安排同边顺序与 P/G/ESD | 排序 + 插电源地 |
| 6 | 与 package pin map 对齐 | 封装协同 |
| 7 | 看拥塞/时序/IR/EM/SI | 综合验证 |
| 8 | 迭代优化并冻结 | 定版 |

**Tapeout 前八条检查（逐条打勾）**

```text
□ 接口是否被打散？
□ 关键模块到 IO 是否过远？
□ 时钟/差分对是否正确成组？
□ P/G/Corner/ESD 是否满足库规则？
□ 高速与模拟区是否隔离？
□ 封装 pin map 是否一致？
□ 拥塞热区是否可接受？
□ IR drop / EM / SI 是否过关？
```

**一句话方法论**

> **先分组，后分边；先关键，后普通；先整体架构，后局部优化。**

**最后一句值得记住的话**

> **IO 摆放做得好，后面的 place & route 会轻松很多；做得不好，后面每一步都会为它买单。**

**为什么这么说** 因为 IO 位置一旦锁定（`-fixedPin`），后面所有优化都得绕着它做。IO 摆错了，place 阶段会为了「把信号送到远处」而拥挤，CTS 会为了「时钟从远处来」而 latency 过长，route 会为了「绕开错误的通道」而 short。**问题一路往下传，每一层都在为最初的错误付代价。**

#### 3.9 常见分组思路（补充：更细的分类）

上面讲的是大原则，这里给一份按信号类型的细化对照：

| 信号类别 | 常见规划考虑 | 注意事项 |
|---|---|---|
| Clock / Reset | 结合时钟源、复位源和系统接口位置规划 | 不要仅凭习惯固定放在某一边 |
| Address Bus | 同一总线尽量相邻并保持位序 | addr[0] 到 addr[3] 的顺序按项目约定 |
| Input Data Bus | 靠近主要数据来源接口的一侧 | 避免与无关总线交错 |
| Output Data Bus | 靠近主要接收接口的一侧 | 结合外部连接和封装 Pinout |
| Status / Control | 按接口功能成组放置 | 避免挤占角落和电源通道 |

**注意**：上图与本节的方法论都是**教学方案**，不是所有芯片的固定规则。实际分边要结合：

- 与相邻模块 / 宏单元的物理位置和连接关系
- 顶层封装 Pinout、PCB 走线和系统接口约束
- 各边可用长度、角落预留和 Pin 密度
- 金属层资源、Pin Access、拥塞和后续 Route 结果
- 时钟、复位等关键网络的时序和噪声要求

#### 3.10 Pin Spacing 与 Bus 顺序

Pin Editor 支持按起始 Pin、边中点、整条边或显式起止坐标进行分布。管脚列表顺序会影响总线或 Pin Group 的摆放顺序。

| Spread 方式 | 用途 | 是否需要指定 spacing |
|---|---|---|
| From Starting Point / START | 以某个 Pin 为锚点，按间距向一侧展开 | 通常需要 |
| From Center / CENTER | 以边的中点为中心，按间距向两侧展开 | 需要 |
| Across Side / SIDE | 沿整条边均匀分布 | 由工具计算 |
| Between Points / RANGE | 在指定起点和终点之间均匀分布 | 由工具计算 |

### 四、Innovus 20.10 GUI：使用 Pin Editor

#### 4.1 操作前提

先确认设计数据库已成功载入，并且已经完成基本 Floorplan。你之前发来的 Innovus 20.10 主界面曾显示 Not in Memory；如果当前仍是该状态，应先导入 / 恢复设计数据库，不能在空白会话中摆放 IO Pin。

**版本说明** 你使用的是 Innovus 20.10。下面的菜单入口参考 Innovus User Guide 19.11（Edit → Pin Editor），并结合你提供的 20.10 主界面定位 Edit 菜单。20.10 的具体对话框字段若与你实际窗口不同，以你本机界面为准。

#### 4.2 找到 Edit → Pin Editor

:::fig stage3-l5-2.png | 图 5-11 你提供的 Innovus 20.10 实际主界面，红框标出 Edit 菜单入口
:::

- 确认设计已载入（底部不再显示 Not in Memory）。
- 点击顶部 Edit 菜单。
- 在下拉菜单中选择 Pin Editor。
- 等待 Pin Editor 窗口打开。

#### 4.3 认识 Pin Editor 的功能区域

:::fig stage3-l5-3.png | 图 5-12 Pin Editor 功能区域教学示意（不是实际软件截图）
:::

| 功能区域 | 需要设置 / 检查的内容 |
|---|---|
| Pin List | 选择需要摆放的端口；确认 Bus 位序和端口名称 |
| Location / Side | 选择 TOP、BOTTOM、LEFT、RIGHT 或具体 Edge |
| Layer | 选择 PDK / 项目约束允许的信号金属层 |
| Spread / Spacing | 选择中心分布、整边均匀分布或指定范围 |
| Apply / Preview | 应用并观察结果，必要时调整后再确认 |

#### 4.4 GUI 操作顺序

- 在 Pin List 中选择一组端口，例如 clk、rst_n、start。
- 在 Location / Side 中选择 LEFT。
- 在 Layer 中选择项目允许的 IO Pin Layer。
- 在 Spread 中选择 From Center，并输入项目允许的间距；或者选择 Spread Across Side 让工具沿边均匀分布。
- 点击 Apply，观察布局窗口中的 Pin 位置。
- 按同样方式处理地址总线、数据总线和状态信号。
- 检查总线位序、Pin 间距、角落距离和是否有重叠。
- 确认无误后再关闭 Pin Editor，并保存设计数据库。

:::term Track | 布线轨道
金属线可以落下的**标准位置线**。Pin 也必须对齐到 Track 上，否则布线器连不上——这是最容易被忽略的一条：Pin 位置对了但没对齐 Track，工具会报「无法连接」，而你会以为是别的问题。
:::

:::term Pin Depth | 引脚深度
Pin 从 Die 边缘往内核方向**扎进去多深**。太浅，布线器没有落 Via 的空间；太深，占掉宝贵的 Core 面积。典型值 0.3~0.6 μm（随工艺变）。
:::

### 四之一、editPin 命令的每个参数到底在干什么

摆 Pin 的主命令是 `editPin`。它参数很多，一个一个讲，因为**每一个都对应一个实际会遇到的麻烦**。

**4.1 单层摆 Pin：一个完整的例子**

```tcl
# 把 $input_ports 这些 port 摆到左边，用 M5，从下往上排
editPin -pinWidth 0.08  \
        -pinDepth 0.32  \
        -fixOverlap 1   \
        -unit TRACK     \
        -spreadDirection clockwise \
        -layer 5        \
        -spreadType start \
        -spacing 2      \
        -start 0 220    \
        -pin $input_ports \
        -fixedPin       \
        -side LEFT
```

**4.2 逐个参数解释**

| 参数 | 作用于 | 含义 | 设错了会怎样 |
|---|---|---|---|
| `-pinWidth 0.08` | 尺寸 | Pin 的**宽度**（μm） | 太窄：DRC 报最小宽度不够；太宽：占掉宝贵的边缘空间 |
| `-pinDepth 0.32` | 尺寸 | Pin 往内核方向**扎多深** | 太浅：布线器没有落 Via 的空间；太深：吃掉 Core 面积 |
| `-fixOverlap 1` | 防错 | 自动修复引脚重叠 | 不设：两个 Pin 摆重了，LVS/DRC 直接报错 |
| `-unit TRACK` | 对齐 | 以 **Track** 为单位对齐 | 不设：Pin 落在非轨道位置，线连不上 |
| `-spreadDirection clockwise` | 方向 | 沿边**顺时针**铺开 | 设反：Pin 顺序和信号流方向相反，线互相交叉 |
| `-layer 5` | 层 | 用第 5 层金属（M5） | 选错层：该层被其他东西占满，摆不进去 |
| `-spreadType start` | 起点方式 | 从 `-start` 指定的点开始排 | 换成 `edge` 则从边角开始，位置会全变 |
| `-spacing 2` | 间距 | 每隔 2 个 Track 放一个 | 太小：Pin 之间太挤，线出不去；太大：一条边放不下 |
| `-start 0 220` | 起点 | 从坐标 (0, 220) 开始摆 | 起点不对：整排 Pin 都偏了 |
| `-pin $input_ports` | 对象 | 对哪些 port 操作 | 变量没定义：一片 Pin 全没摆 |
| `-fixedPin` | 锁定 | 把 Pin 固定住，后续操作不许动 | 不设：后面跑别的命令可能把它挪走 |
| `-side LEFT` | 方位 | 摆在**左**边（LEFT/RIGHT/TOP/BOTTOM） | 摆错边：信号要横穿整个芯片，线长暴增 |

**最关键的两个参数** 如果只能记住两个，记这两个：

- **`-fixOverlap 1`**：不加它，Pin 重叠是必然的，而且报错信息很难懂；
- **`-unit TRACK`**：不加它，Pin 落在非轨道位置，布线器连不上，你会以为是工具坏了。

**为什么默认要加 `-fixedPin`** Pin 一旦摆好，就是整个芯片的对外接口。后面做 place、cts、route，工具很可能因为「优化」把 Pin 挪个位置，一挪就和 PCB 的焊盘对不上了。所以要**摆完立刻锁死**。

**4.3 多层摆 Pin：同一条边上跨多层**

一条边只有一层金属时，Pin 数量一多就放不下。这时可以让 Pin 跨多层摆：

```tcl
editPin -fixOverlap 1            \
        -fixedPin 1              \
        -layer {M6 M8 M10}       \
        -pin "$exif $sif"        \
        -pinDepth 0.6            \
        -pinWidth 0.038          \
        -edge 3                  \
        -snap TRACK              \
        -spreadDirection counterclockwise \
        -offsetStart 609         \
        -unit TRACK -spacing 1   \
        -pattern fill_checkerboard
```

**新增的几个参数**

| 参数 | 含义 |
|---|---|
| `-layer {M6 M8 M10}` | **多层**，工具会按顺序往上堆 |
| `-edge 3` | 摆在第 3 条边（**0=左 1=上 2=右 3=下**） |
| `-snap TRACK` | 吸附到 Track 上（和 `-unit TRACK` 作用类似） |
| `-offsetStart 609` | 从起点偏移 609 个 Track 再开始摆 |
| `-pattern fill_checkerboard` | **棋盘交错**排布，相邻 Pin 错开一层 |

**多层摆放的两条铁律**

```
上下两条边：必须用同一组层（比如都是 M5 M7 M9）
左右两条边：必须用同一组层（比如都是 M6 M8 M10）
```

**为什么** 因为金属层是有方向性的：偶数层通常横向走线，奇数层纵向走线（具体看工艺）。上边和下边的 Pin 都要往下/往上引，需要同方向的层；左右两边同理。混用会导致某一边的 Pin 根本引不出来。

**`-pattern fill_checkerboard` 有什么用** 棋盘交错排布让相邻 Pin 分处不同层，**间距能压得更小**，同一条边就能塞下更多 Pin。

**4.4 一条边能放多少 Pin：手算公式**

这是做 Pin 规划时最实用的一个计算：

```text
可用于走 Pin 的面宽 = (Port 数量 - 1) × Track 间距 ÷ 摆放层数
```

文档给的具体例子：

```text
(51 - 1) × (0.2 × 2) ÷ 3 = 66.7 μm
```

拆开看每一项：

| 项 | 值 | 含义 |
|---|---|---|
| Port 数量 | 51 | 这条边上要放 51 个 Pin |
| Track 间距 | 0.2×2 = 0.4 μm | 0.2 是单倍间距，×2 是因为 `-spacing 2`（隔两个 Track 放一个） |
| 摆放层数 | 3 | 用了 3 层金属（M6/M8/M10） |
| 结果 | 66.7 μm | 这条边**至少**需要 66.7 μm 的长度 |

**这个公式怎么用** 算出来的数值，拿去和 Core 这条边的实际长度比：

- 算出来 66.7 μm，边只有 50 μm → **放不下**，得加层数或减小 spacing；
- 算出来 66.7 μm，边有 200 μm → 很宽松，甚至可以把 spacing 加大一点让布线更容易。

**为什么要减 1** `(51-1)` 是因为 N 个 Pin 之间有 N-1 个间隔。这是排列的基本常识，容易记成 51 而算偏。

**4.5 Pin 的约束：pinBlockage**

Pin 摆好后，还要防止后面的操作干扰它：

:::fig proj-image19.png | 图 5-13  摆放 Port 的界面操作。左边选边，中间填参数，右边预览效果。
:::

:::fig proj-image20.png | 图 5-14  Port 的约束 pinBlockage。在 Pin 附近打一块禁区，防止 cell 或走线挤过来。
:::

**为什么需要 pinBlockage** Pin 是要对外接线的，如果紧挨着 Pin 的位置摆了 cell 或者走了别的线，Pin 的出线通道就被堵死了。**打一块 blockage 把周围保护起来**，是最省事的做法。

**4.6 忘了命令怎么办：查手册的三个办法**

后端命令成百上千，记不住很正常。三个查法：

```tcl
# 办法一：命令加 -help，看简要说明
editPin -help

# 办法二：man，看完整手册（最详细）
man editPin

# 办法三：查工具自带的命令索引
help editPin
```

| 方式 | 详细程度 | 什么时候用 |
|---|---|---|
| `-help` | 参数列表 + 一句话说明 | 忘了某个参数叫什么 |
| `man` | 完整手册，含例子和注意事项 | 第一次用某个命令 |
| `help` | 简要说明 | 快速确认 |

**习惯建议** 遇到不认识的命令，**先 `-help`，再 `man`**。`man` 输出很长，带着具体问题去查效率更高。

### 四之二、先把 Port 抓出来：dbget 与几种导出方式

`editPin -pin $xxx` 要求你传入一个**port 名字的列表**。难点在于：设计里有几百个 port，名字有规律但不同类（input / output / clock / reset / bus），得先把它们分类抓出来。

这一节讲四种抓法，从简单到精细。

**4.7 抓全部 port 并导出到文件（最常用）**

```tcl
# (1) 把所有 port 名字存进变量 all_ports
#    dbget top.terms.name —— top 层所有 terminal 的名字
#    terms 是 terminals 的缩写，在这里就是 port
set all_ports [dbget top.terms.name]

# (2) 打开一个文件准备写入（w = 覆盖写）
set fh [open "ports_from_db.txt" w]

# (3) 把列表按行写入文件，\n 是换行符
#    join 把列表用指定分隔符拼成一个字符串
puts $fh [join $all_ports "\n"]

# (4) 关闭文件（不关的话内容可能没落盘）
close $fh
```

| 命令片段 | 作用 | 为什么这么写 |
|---|---|---|
| `dbget top.terms.name` | 取所有 port 名字 | 返回的是**列表**，不是字符串 |
| `open ... w` | 打开文件句柄 | `w` 覆盖、`a` 追加 |
| `join $all_ports "\n"` | 列表拼成多行文本 | 不 join 会写成一个 `a b c` 长串 |
| `puts $fh ...` | 写入 | 必须带文件句柄，否则打到屏幕 |
| `close $fh` | 关闭并落盘 | 忘记 close 可能内容丢失 |

**为什么要导出到文件** 因为下一步要根据这个清单分类（哪些是 input、哪些是 output、哪些是总线）。几百个名字在屏幕上翻不现实，导出来用文本工具处理最快。

**更省事的写法：`redirect`**

```tcl
# redirect 把命令的输出直接写进文件，不用手动 open/close
# -file 指定文件名，大括号里是真正要执行的命令
redirect -file edit_pins.tcl {puts [dbget top.terms.name]}
```

| 对比 | 手动 open/puts/close | redirect |
|---|---|---|
| 代码行数 | 4 行 | 1 行 |
| 适合场景 | 需要精细控制格式 | 只要把输出落盘 |

**`redirect` 的价值** 它能把**任何命令的输出**重定向到文件。比如后面要把 editPin 命令记录下来做成脚本，用它最方便。

**4.8 按方向筛选：只要 input 或 output**

```tcl
# get_ports 是专门查 port 的命令，-filter 按属性过滤
# direction == in  → 输入端口
# direction == out → 输出端口
# 也可以写成 direction == in || direction == out 一次取两类
get_ports -filter "direction == in"
get_ports -filter "direction == out"
```

**`get_ports` 和 `dbget top.terms.name` 的区别**

| 方式 | 返回 | 能不能筛选 |
|---|---|---|
| `dbget top.terms.name` | 纯名字列表 | 要先取全部再自己过滤 |
| `get_ports -filter` | 匹配条件的 port | **可以直接按属性筛** |

**常用过滤条件**

| 条件 | 含义 |
|---|---|
| `direction == in` | 输入端口 |
| `direction == out` | 输出端口 |
| `direction == inout` | 双向端口 |
| `name =~ A*` | 名字以 A 开头的（`=~` 支持通配） |

**4.9 按名字模式抓：一个变量搞定一类信号**

真实项目里 port 名字是有规律的，比如 `exif_*` 是外部接口、`sif_*` 是内部接口、`A[0]`~`A[31]` 是总线 A。

```tcl
# 抓所有以 A 开头的 port，取出它们的名字
# get_ports A*  → 按通配符匹配
# get_object_name → 把对象转成名字字符串
set A [get_object_name [get_ports A*]]
```

| 命令 | 作用 |
|---|---|
| `get_ports A*` | 返回所有匹配 `A*` 的 port **对象** |
| `get_object_name ...` | 把对象列表转成**名字**列表 |

**为什么要 `get_object_name` 包一层** `get_ports` 返回的是「对象句柄」，`editPin -pin` 需要的是「名字」。不转的话工具会把句柄当名字用，报找不到。

**实际用法：按类分组摆放**

```tcl
# 分别抓出几类信号
set exif [get_object_name [get_ports exif_*]]    # 外部接口
set sif  [get_object_name [get_ports sif_*]]     # 内部接口
set clk  [get_object_name [get_ports *clk*]]     # 所有时钟相关

# 一次摆两类到同一条边（用引号把两个列表拼起来）
editPin -pin "$exif $sif" -side BOTTOM ...
```

**`"$exif $sif"` 这个写法很关键** 双引号里两个变量用空格隔开，Tcl 会把它们**展开成一个长列表**传给 `-pin`。不加引号会被当成两个独立参数，导致报错。

**4.10 批量取消摆放：把 port 全部「拔下来」**

试摆错位置想重来，需要先把 port 状态改成「未摆放」：

```tcl
# 把 top 层所有 terminal 的摆放状态改成 unplaced
# pStatus = placement status（摆放状态）
dbset top.terms.pStatus unplaced

# 对当前选中的对象做同样操作
dbset selected.pStatus unplaced
```

| 命令 | 作用范围 |
|---|---|
| `dbset top.terms.pStatus unplaced` | **全部** port |
| `dbset selected.pStatus unplaced` | 只在版图上**选中**的那些 |

**`dbget` / `dbset` 的关系**

```text
dbget  → db get  读数据库里的值
dbset  → db set  改数据库里的值
```

这是一对，`dbget` 查、`dbset` 改。**它们直接操作数据库，改完立即生效，不需要重新加载设计。**

**为什么重摆前要先 unplaced** 已摆放的 port 是「锁定」状态，直接跑 editPin 可能不生效（工具认为它已经有位置了）。先 unplaced 再摆，等于清空重来。**这是个很实用的小操作，但不知道的话会卡很久。**

**4.11 完整的「抓 → 分 → 摆」流程**

把上面这些串起来，就是工程上真实的做法：

```text
(1) 抓全部：redirect -file all_ports.txt {puts [dbget top.terms.name]}
(2) 看清单：打开文件，确认总数量和命名规律
(3) 分类：按前缀/方向/功能分成几组（exif、sif、clk、rst、bus）
(4) 定边：每组决定放哪条边（依据信号流向）
(5) 取消摆放：dbset top.terms.pStatus unplaced
(6) 逐组摆：每组一条 editPin，带上该组的层和间距设置
(7) 检查：每摆完一组就在版图上确认位置对不对
```

**第 ③ 步最重要也最容易偷懒** 直接把几百个 port 一股脑用一条 editPin 全摆到一条边，看起来省事，但后果是：
- 不同功能的信号混在一起，后面布线互相干扰；
- 总线和时钟挤在一处，时序和串扰都变差；
- 某个组想调整，得全部重来。

**按类分组摆放，是 IO 规划最重要的一件事。**

### 五、Tcl 命令方式摆放 IO Pin

Pin Editor 的主要功能可以通过 editPin 命令实现。下面以本课示例端口为例。所有命令均为 Innovus Legacy Tcl 风格示例；金属层名称和 spacing 必须按实际 PDK / 项目约束替换。

#### 5.1 示例：按边分组摆放

```tcl
# 示例：将 M3 作为演示层。
# 执行前必须确认 M3 是当前 PDK / 项目允许的 IO Pin Layer。
set IO_PIN_LAYER M3
# 开启 Pin 批量编辑模式
setPinAssignMode -pinEditInBatch true
# LEFT：时钟、复位、控制和输入数据
editPin -pin {clk rst_n start din[0] din[1] din[2] din[3]} \
    -side LEFT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON
# TOP：地址总线
editPin -pin {addr[0] addr[1] addr[2] addr[3]} \
    -side TOP -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON
# RIGHT：输出数据总线
editPin -pin {dout[0] dout[1] dout[2] dout[3]} \
    -side RIGHT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON
# BOTTOM：状态信号
editPin -pin {done error} \
    -side BOTTOM -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON
# 关闭批量编辑模式
setPinAssignMode -pinEditInBatch false
```

**运行前必须修改** 上面 M3 和 5.0 μm 都只是教学示例。请先确认 IO_PIN_LAYER 对应真实可用层，并根据边长、Pin Width / Depth、最小间距、routing track 和 PDK 规则调整 spacing。不要直接在真实项目里盲目复制。

#### 5.2 -fixedPin 的使用

如果希望本次分配后固定这些 Pin 的位置，可在 editPin 命令中使用 -fixedPin 1。是否固定要看后续是否还需要自动优化；不确定时先不要固定。

```tcl
# 仅在确认需要固定位置时使用
editPin -pin {clk rst_n} \
    -side LEFT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 \
    -unit MICRON -fixedPin 1
```

#### 5.3 合法化与检查

```tcl
# 先对 IO pins 做合法化（必要时）
legalizePin -pin *
# 检查当前设计的 IO Pin 合法性并输出报告
checkPinAssignment -outFile ../reports/pinLegality.rpt
# 也可以在命令窗口直接查看检查结果
checkPinAssignment
```

checkPinAssignment 可检查 Pin 是否落在合法 Routing Grid、是否位于允许的 Routing Layer、是否遵循用户约束，以及是否存在 Pin Width、Depth、Spacing、Overlap 等问题。legalizePin 用于修正可自动合法化的问题。

**顺序建议** 先摆放 → 看图检查 → 必要时 legalizePin → 再 checkPinAssignment。若合法化移动了 Pin，重新检查它们是否仍满足你的接口分组意图。

### 六、摆放完成后如何检查？

| 检查项目 | 检查方法 | 合格标准 |
|---|---|---|
| 端口完整性 | Pin Editor Pin List / 顶层端口清单 | 每个需要物理实现的顶层信号端口都有对应 Pin |
| 分边正确 | Layout Window 查看四边 | Pin 位于规划的边或 Edge |
| 总线顺序 | 放大查看 addr / din / dout | 位序符合项目约定，没有错序 |
| Pin 间距 | Pin Editor / 合法性报告 | 满足 PDK 和项目约束，无 spacing violation |
| Pin Layer | Pin Editor / Pin 属性 | 使用允许的 Routing Layer |
| 角落与障碍物 | Layout Window 放大检查 | 避开角落预留、电源结构和禁止区域 |
| 合法性 | checkPinAssignment 报告 | 无未解决的 Pin legality violation |

#### 6.1 常见问题

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Pin 没有显示 | 图层隐藏、设计未载入或 Pin 尚未放置 | 检查数据库状态、Layer Visibility 和 Pin List |
| 部分 Pin 未放置 | Pin 名称不匹配、端口不存在、边上空间不足 | 核对网表端口名和可用边长 |
| Pin 重叠 / 间距违规 | Spacing 太小或 Pin 太密集 | 增大间距、换边、重新分组 |
| Pin Layer 不合法 | 选了不允许的层或未对齐 Track | 检查 LEF / Pin Layer 约束并合法化 |
| Bus 顺序错乱 | Pin List 顺序不符合预期 | 调整 Pin List 顺序后重新 Spread |
| 改完 Pin 后后续自动移动 | Pin 未设为 fixed 或后续流程重新优化 | 按流程决定是否固定，检查 placement / pin assignment 设置 |

:::lab 上机练一遍
1. 解释 Die Boundary、Core Boundary 和 IO Boundary 的区别。
2. 说明逻辑 Port 与物理 IO Pin 有什么区别。
3. 列出本课示例中 LEFT、TOP、RIGHT、BOTTOM 四边分别放置了哪些信号。
4. 为什么不能不看 PDK 就直接把 IO Pin Layer 设置为 M3？
5. Pin Editor 中 From Center 与 Spread Across Side 有什么区别？
6. editPin 完成后，使用什么命令检查 IO Pin 合法性？

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 参考答案要点

- Die 是外层物理边界；Core 是主要布局区域；IO Boundary 是 IO Pin / Pad 所在外围边界或区域概念，具体取决于 Block-level 或 Full-chip 流程。
- Port 是逻辑端口；IO Pin 是它在物理版图中的位置和金属几何形状。
- LEFT：clk、rst_n、start、din[3:0]；TOP：addr[3:0]；RIGHT：dout[3:0]；BOTTOM：done、error。
- 不同 PDK 的金属层定义、方向、可用层和项目约束不同，M3 只是示例。
- From Center 从边中点按指定间距展开；Spread Across Side 沿整条边均匀分布，由工具计算间距。
- 使用 checkPinAssignment 检查 Pin 合法性；必要时先 legalizePin。

:::pitfall 先定 IO 位置，再摆内部模块
**现象**：拿到设计先把 IO 按「习惯」摆一圈，然后再做 floorplan 摆内部模块。

**事实**：顺序反了。正确做法是**先看内部模块位置，IO 跟着模块走**——IO 要尽量靠近它连接的逻辑模块。

**后果**：IO 摆完再摆模块，会发现某些 IO 离对应模块特别远，中间要横穿 CPU/SoC 核心区。线又长又堵，时序和拥塞一起崩。

**判断方法**：做完 floorplan 后逐条检查「每个接口到它对应模块的距离」，超过全片宽度 1/3 就要警惕。

**记住**：**IO 是模块的「外接线」，不是芯片的「装饰边」。**
:::

:::pitfall 把同组信号打散在一条边上
**现象**：为了「排布均匀好看」，把 GPIO[3:0] 和 GPIO[7:4] 交替摆成 GPIO0/GPIO4/GPIO1/GPIO5……

**事实**：看起来间距均匀、没有交叉，但**同组信号被打散了**。功能相关的信号需要一起走线，打散后要「绕回来」才能并排。

**后果**：增加交叉与回绕，线长增加、串扰上升、时序变差；而且分组边界不清，布线时分不清哪几根该一起走。

**正确做法**：同组连续摆放，不同组之间用电源/地隔开。**均匀不代表正确。**

**记住**：**很多 IO 问题不是边分错，而是同边上的顺序排乱了。**
:::

:::pitfall 只关注信号 IO，忘了 P/G/ESD
**现象**：把信号 IO 摆得很漂亮，电源地随便插几个。

**事实**：**信号 IO 不是单独存在，必须放在可靠的供电与保护体系里。** P/G pad 太少或分布不均，会导致 IR drop 偏大、地弹噪声、ESD 路径不完整。

**后果**：很多「信号问题」查到最后发现根因是 P/G 规划不到位——比如某个 IO 驱动能力差，其实是那段没有就近电源支撑。

**检查方法**：做完 IO 规划后，专门看一遍 `VDDIO/VSSIO` 的分布是否均匀、四角有没有 Corner Pad、模拟区有没有独立电源。

**记住**：**很多 IO 问题最后表现为信号问题，但根因其实是 P/G/ESD 规划不到位。**
:::

:::pitfall 高速差分和模拟 IO 最后才安排
**现象**：先摆完所有普通 GPIO，剩下的位置塞高速差分和模拟 IO。

**事实**：这两类是**位置受限最多**的接口——高速差分要远离拐角、要成对、要参考平面完整；模拟 IO 要独立分区、要 Guard Ring、要远离大电流开关。

**后果**：剩下的边角位置基本都不满足要求，只能硬塞，然后 SI/EMI 和模拟性能全部出问题。

**正确做法**：**越敏感的接口越要优先规划位置、间距与隔离。** 先定高速和模拟，再补普通 GPIO。

**记住**：**先关键，后普通。**
:::

:::pitfall Pin 摆好了但没对齐 Track
**现象**：`editPin` 跑完，版图上 Pin 位置看着很整齐，但一布线就报连不上，或者 DRC 报一堆诡异违例。

**事实**：Pin 的坐标必须落在**布线轨道（Track）**上。命令里漏了 `-unit TRACK`，Pin 就落在非轨道位置——位置本身合法，但布线器不能在那里落线。

**后果**：这个错误很隐蔽，因为版图上看不出任何问题，只有连线时才暴露。

**记住**：**`editPin` 必带 `-unit TRACK`**（或 `-snap TRACK`），这是第一条要检查的参数。
:::

:::pitfall 摆完不锁死，后面被工具挪走
**现象**：Pin 摆好、验证通过，做到 route 阶段发现某个 Pin 位置变了，和 PCB 焊盘对不上。

**事实**：不锁定的话，后续优化步骤可能因为「认为这样更优」而移动 Pin。

**后果**：芯片做出来，封装厂按你最初提供的引脚图做基板，结果芯片上的 Pin 位置变了——**整块基板报废**。

**做法**：`editPin` 加 `-fixedPin`，摆完立刻锁死。**这是硬要求，不是优化选项。**
:::

:::pitfall 用 GUI 手拖几十根 Pin
**现象**：几十根、上百根 Pin 一根根在界面上拖，拖了两小时，下次改设计还得重拖。

**事实**：Pin 摆放是**有规律**的——按总线分组、按边分布、按间距排列。这些规律都能写成 `editPin` 命令。

**后果**：手拖不可复现、不可版本管理、改一次重来一次；而且人眼排的间距一定不均匀，后期布线会更难。

**做法**：先写 `editPin` 脚本跑出初版，再用 GUI 微调个别 Pin。**脚本负责规律，人负责例外。**
:::

:::quiz
逻辑 Port 和物理 IO Pin 的区别是什么？| Port 是网表里的逻辑接口名字，只是「有这个信号」；IO Pin 是它在版图上的物理实现位置——落在哪条边、哪一层金属、哪个坐标。规划 Pin 就是把逻辑 Port 落成物理位置。
Pin 的位置为什么必须对齐 Track？不对齐会怎样？| 因为布线器只能在轨道上落线。Pin 不在轨道上，线就连不上去，会报无法连接或产生 DRC。这个错在版图上肉眼看不出，只能在布线时暴露，所以必须靠 `-unit TRACK` 参数保证。
`-fixedPin` 不加会有什么后果？| 后续优化步骤可能移动 Pin 位置。而封装基板是按最初提供的引脚图做的，Pin 一变整块基板报废。所以摆完必须立刻锁定。
一条边能放多少 Pin？公式是什么？| (Port 数量 - 1) × Track 间距 ÷ 摆放层数。例如 51 个 Port、间距 0.2×2=0.4μm、用 3 层，则 (51-1)×0.4÷3 ≈ 6.7μm——注意这是「这条边至少需要多长」的口径，实际计算要按你的参数代。
多层摆 Pin 时，上下两边和左右两边各有什么要求？| 上下两条边必须用同一组层（如 M5 M7 M9），左右两条边必须用同一组层（如 M6 M8 M10）。因为金属层有方向性（奇数层纵向、偶数层横向），混用会导致某一边的 Pin 引不出来。
Pin 应该怎么分布？依据是什么？| 按信号流向分：输入的放数据来的那侧，输出的放数据去的那侧，别让线横穿整个芯片。同时要把时钟、复位等关键信号单独考虑，避免和普通信号挤在一起。
为什么工程上不用 GUI 手拖 Pin？| 手拖不可复现、不可版本管理、改一次重拖一次，而且人眼排的间距不均匀会让后期布线更难。正确做法是写 editPin 脚本跑初版，再用 GUI 微调个别例外。
:::

:::check
- 能区分 Die Boundary / Core Boundary / IO Boundary 三者
- 能说清逻辑 Port 与物理 IO Pin 的差别
- 能按信号流向规划四边的 Pin 分布
- 能说出 editPin 里 -unit TRACK 和 -fixedPin 为什么必加
- 能用 (N-1)×间距÷层数 估算一条边需要的长度
- 能说清多层摆 Pin 的「上下同层、左右同层」规则
- 能用 editPin 完成分边摆放并检查合法性
:::

### 八、本课总结与下一课

- 理解 IO Boundary 与 Die / Core Boundary 的关系。
- 理解 Port、IO Pin 和 IO Pad 的区别。
- 掌握按接口和总线分组的管脚规划思路。
- 认识 Pin Editor 的位置、层、分布方式和间距设置。
- 掌握 editPin、legalizePin 和 checkPinAssignment 的基础用法。

下一课：Floorplan 第 4 / 10 课时 IO Pin 约束文件、Pin Group / Bus 顺序与自动化分配实战。进一步学习 IO 文件读写、总线管脚顺序控制，以及怎样把 Pin Assignment 固化到项目流程中。

### 参考资料与适用范围

1. Cadence Innovus User Guide, Product Version 19.11, “Using the Pin Editor” 与 “Using the Pin-Spreading Feature”，第 270–274 页。用于核对 Edit → Pin Editor、Pin Editor 功能、Pin Spread 方法和 Pin 顺序概念。

2. Cadence Innovus User Guide, Product Version 19.11, “Assigning I/O Pins” 与 “Validating Pin Placement”，第 798–800 页。用于核对 I/O Pin 合法性检查、checkPinAssignment 和 legalizePin 的用法。

3. Cadence Community 讨论 “how to move FTerms”，用于补充 editPin 的实际示例。

说明：用户实际软件为 Innovus 20.10。本课菜单入口以用户提供的 20.10 主界面定位，命令和 Pin Editor 功能参考公开的 19.11 User Guide 与公开脚本示例。未取得用户本机 Pin Editor 对话框截图，因此图 @@： 为功能示意，不冒充真实 20.10 软件截图。

:::interview 面试题 · IO Pin
?editPin 里 -unit TRACK 和 -fixedPin 为什么必加？| -unit TRACK 让 Pin 对齐布线轨道，不对齐的话布线器落不了线，会报「无法连接」而版图上看不出问题。-fixedPin 把 Pin 锁死，防止后续优化步骤移动位置——Pin 位置一变，封装基板就废了。| 除了这两个还必给什么？答：-fixOverlap 1，不加的话 Pin 重叠是必然的，报错信息还很难懂。
一条边能放多少 Pin？怎么估？| 公式：(Port 数 − 1) × Track 间距 ÷ 摆放层数。例：51 个 Port、间距 0.4μm、用 3 层，则 (51−1)×0.4÷3 ≈ 6.7μm。算出来的是「这条边至少需要多长」，拿去和实际边长比。| 为什么减 1？答：N 个 Pin 之间只有 N−1 个间隔。
多层摆 Pin 时，上下边和左右边各有什么要求？| 上下两条边必须用同一组层（如 M5/M7/M9），左右两条必须用同一组层（如 M6/M8/M10）。因为金属层有方向性，混用会导致某一边的 Pin 引不出来。| 为什么金属层有方向性？答：工艺上奇数层通常纵向、偶数层横向走线，为了减少同层交叉。
Pin 应该怎么分布？依据什么？| 按信号流方向分：输入的放数据来源侧、输出的放去向侧，避免线横穿全片。时钟、复位等关键信号单独考虑，避免和普通信号挤在一起。| 总线 Pin 有什么要求？答：必须相邻（用 Pin Group 约束），散开会导致长度差异大、skew 变差。
-editPin 的 -pinDepth 设太浅或太深各有什么问题？| 太浅布线器没有落 Via 的空间，连不上；太深会吃掉宝贵的 Core 面积。典型值 0.3~0.6 μm，随工艺变。| -spacing 设太小会怎样？答：Pin 之间太挤，线出不去；设太大一条边放不下。
?IO 规划的正确顺序是什么？为什么不能先摆 IO 再摆模块？| 正确顺序是：读接口清单 → 识别关键接口 → 分组 → **根据内部模块位置分配边** → 排序 → 配 P/G/ESD → 与 package 对齐 → 验证迭代。不能先摆 IO，因为 IO 应该尽量靠近它连接的逻辑模块；先摆 IO 会导致某些接口离模块特别远，中间要横穿核心区，线长和拥塞都失控。| 追问：怎么判断 IO 离模块太远？答：逐条检查距离，超过全片宽度 1/3 就要警惕。
IO 分组的五类接口各有什么摆放要求？| 宽总线（DDR）成组连续、按 Byte Lane 组织；高速差分（PCIe/SerDes）成对、同侧、远离拐角；低速控制（I2C/SPI/JTAG）靠近控制模块便于调试；普通 GPIO 后补填剩余位置；模拟 IO 独立分区、与噪声源隔离。| 追问：为什么差分对必须成对？答：差分靠两根线对称抵消共模噪声，拆开就失去意义。
同一条边上 IO 的顺序为什么重要？举一个排错的例子。| 因为顺序错了会导致同组信号被打散、分组边界不清、增加交叉与回绕。例如 GPIO[3:0] 和 GPIO[7:4] 应各自连续，若交替排成 GPIO0/GPIO4/GPIO1/GPIO5，看起来均匀但同组被打散，布线时同组信号要绕回来才能并排，线长和串扰都增加。| 追问：四个检查项是什么？答：是否连续、是否成对、是否按 byte lane、是否有足够 P/G 间隔。
DDR 接口的 Pad 为什么要按 DQS 夹在两组 DQ 中间来排？| 因为 DDR 是源同步接口，DQS 和 DQ 之间要严格等长。DQS 夹在 DQ0-3 和 DQ4-7 中间，两侧 DQ 长度都好控；时钟再居中，到各 DQ 的偏差最小。这是「按 Byte Lane 组织」的具体体现。| 追问：电源地放哪里？答：两端收口（VSSIO 和 VDDIO 各占一头）。
P/G pad 分布不均会带来什么后果？| IR drop 偏大（电流取不到）、地弹噪声（多个 IO 同时翻转时地电位被抬起）、ESD 路径不完整、封装回流路径差、模拟性能被数字噪声污染。很多「信号问题」查到最后根因都是 P/G 规划不到位。| 追问：什么是地弹？答：多个 IO 同时翻转时，瞬间大电流流过封装电感把地电位抬起来，导致本该是 0 的信号被误判。
高速差分 IO 和模拟 IO 为什么必须优先安排？| 因为它们位置受限最多。高速差分要远离拐角、成对、参考平面完整；模拟 IO 要独立分区、Guard Ring、远离大电流开关。如果最后才安排，剩下的边角位置基本都不满足要求，只能硬塞，SI/EMI 和模拟性能全部出问题。| 追问：共同原则有哪些？答：优先选边、避免噪声源相邻、给足 keep-out/spacing、与封装回流路径协同。
Wire Bond 和 Flip-Chip 对 IO 规划的要求有什么不同？| Wire Bond 强调 pad ring 排序——每边 pad 顺序要与 package 引脚顺序匹配，避免 bond wire 交叉；Flip-Chip 更强调 bump map 与 escape routing，顺序灵活些但仍需分组。Wire Bond 受 bond wire 电感限制高速性能，Flip-Chip 更适合高速大带宽。| 追问：最理想的 IO 布局是什么？答：die、package、board 一起折中的结果。
为什么说「IO 摆放做得好，后面 place & route 会轻松很多」？| 因为 IO 位置一旦用 -fixedPin 锁定，后面所有优化都得绕着它做。IO 摆错了：place 会为「把信号送到远处」而拥挤，CTS 会为「时钟从远处来」而 latency 过长，route 会为「绕开错误通道」而 short。问题一路往下传，每一层都在为最初的错误付代价。| 追问：遇到布线拥堵该怎么查？答：不要只调单根线，先回头检查 IO 架构是否合理。
:::
