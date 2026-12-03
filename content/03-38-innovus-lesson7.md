---
id: 03-38-innovus-lesson7
no: 39
stage: 3
title: 第 7 课时｜Macro 摆放与 SRAM / ROM 位置规划
en: Lesson 7: Macro Placement and SRAM/ROM Planning
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Macro 是预设计好的大功能模块。本课除 LEF、朝向、Halo 之外，重点给四条实战规则：按模块分组而非按大小、贴边且先大后小、mem 之间必须留 channel、避开 IO 且 pin 朝内；并给出 channel 宽度的手算方法（按出 pin 数与 metal pitch）、背靠背省面积摆法、两条工具辅助命令，以及 dontuse cell 的坑。
---

## 第 7 课时｜Macro 摆放与 SRAM / ROM 位置规划 {#l7}

:::goal 能说出 Standard Cell、Hard Macro 和 SRAM / ROM；能从 LEF 和数据库中识别 Macro；能说清 Macro 的摆放风格和位置规划原则；能独立完成 R0、R90、R180、R270、MX、MY 等方向；能解释 Macro Pin 朝向、Halo 和 Channel；能独立完成在 Innovus 中移动、旋转和固定 Macro；使用 Tcl 完成 Macro 摆放，并检查合法性。
:::
:::scene 网表里除了标准单元，还有一堆「大块头」——SRAM、ROM、PLL、模拟 IP。它们不能像标准单元那样被随意摆放和优化，位置一旦定死就几乎不能再改。**你的 floorplan 做得好不好，八成取决于这些大块头摆得对不对。** 这一课讲怎么摆它们。
:::

:::term Macro | 宏单元
预先设计好的、功能完整的大块电路（SRAM、ROM、PLL、ADC 等），在版图上是一个**不可拆分的黑盒**。和标准单元的根本区别：标准单元能被工具随意摆、随意换驱动；macro 位置和朝向基本定死后就不能动。
:::

:::term Hard Macro | 硬宏
物理版图已经固定、只能整体使用的 macro（相对的是软宏，可以在综合阶段重新映射）。SRAM 是最典型的硬宏。
:::

:::term Orientation | 朝向
macro 的旋转/镜像状态。常见有 R0（不转）、R90/R180/R270（旋转）、MX/MY（镜像）。朝向决定了它的 Pin 朝向哪边——**Pin 朝内还是朝外，直接决定出线走多远**。
:::

:::term Halo | 光环（禁区）
在 macro 四周留出的一圈**不允许摆标准单元**的区域，给 macro 的出线和电源留通道。它跟着 macro 走——你移动 macro，halo 自动跟过去。
:::

### 一、什么是 Macro？

在数字后端设计中，Macro（宏单元）通常指预先设计好的较大功能模块，物理实现时以一个整体实例参与 Floorplan 和 Placement。常见例子包括 SRAM、ROM、Register File、PLL、模拟 IP 和已经完成物理实现的 Hard IP。

#### 1.1 Standard Cell 与 Macro 的区别

| 对象 | 物理特点 | 后端处理方式 |
|---|---|---|
| Standard Cell | 尺寸较小、按 Row / Site 网格摆放，可由工具优化和移动 | 由 Placement 工具大量自动摆放 |
| Hard Macro | 尺寸较大、内部结构已固定，通常不能拆成普通标准单元 | 需要先规划位置、方向、Halo、Pin Access 和电源 |
| Soft Macro | 通常是 RTL / 逻辑层次模块，物理形态较灵活 | 可通过模块约束、Guide / Region / Fence 引导布局 |

#### 1.2 Innovus 如何认识一个 Hard Macro？

对 Innovus 来说，宏单元的物理抽象主要来自 LEF，时序分析还需要相应 Liberty（.lib）模型，网表则提供实例与逻辑连接关系。

| 文件 / 信息 | 提供内容 | Macro Placement 为什么需要它 |
|---|---|---|
| Verilog / Netlist | 实例名称、层次路径、端口连接 | 知道设计里有哪些宏实例，以及它们连接到哪些逻辑 |
| LEF | Macro 宽高、Pin 几何、OBS、SITE / SYMMETRY 等 | 判断能否放得下、Pin 在哪一侧、允许哪些方向 |
| Liberty（.lib） | 时序、功耗和电气特性 | 评估宏与周围逻辑的时序关系 |
| Power / PG 信息 | 宏的电源 / 地 Pin 名称与供电要求 | 确保后续 Powerplan 能连接宏的电源引脚 |

**重点** 摆放 Macro 前必须确认 LEF 与网表中的宏实例匹配。若 LEF 缺失、尺寸错误、Pin / OBS 不完整或 PG Pin 信息不一致，后续位置、布线和供电检查都可能出问题。

### 二、先看 LEF：Macro 的尺寸、Pin、OBS 和方向

LEF 中的 MACRO 定义提供物理抽象信息。最常检查的内容包括 SIZE、PIN、OBS 和 SYMMETRY。

| LEF 字段 | 含义 | 对摆放的影响 |
|---|---|---|
| SIZE width BY height | Macro 的放置边界框尺寸，单位 μm | 决定宏占用面积、放置坐标和宏间距 |
| PIN / PORT / LAYER | 信号 Pin、PG Pin 的几何位置和金属层 | 决定 Pin Access、连线方向和 PG 接入 |
| OBS / LAYER / RECT | 宏内部或边界附近的布线阻挡区域 | 影响可穿越宏的金属层和可用通道 |
| SYMMETRY | 允许的镜像 / 旋转对称性 | 决定哪些 Orientation 合法 |

```text
# LEF 结构示意，字段和数值为教学示例
MACRO SRAM_1Kx32
  CLASS BLOCK ;
  ORIGIN 0 0 ;
  SIZE 60 BY 40 ;
  SYMMETRY X Y ;
  PIN CLK
    DIRECTION INPUT ;
    USE SIGNAL ;
    PORT
      LAYER M3 ;
      RECT 0.0 18.0 0.4 19.0 ;
    END
  END CLK
  OBS
    LAYER M2 ;
    RECT 0 0 60 40 ;
  END
END SRAM_1Kx32
```

**不要照抄示例** 上面 LEF 片段只用于认识字段。真实宏的 SIZE、Pin、OBS、SYMMETRY 和 PG 信息必须读取项目交付的 LEF。

### 三、先找到设计中的 Macro 实例

不要一开始就拖动图形。先从数据库列出 Macro 实例名称，确认层次路径、参考单元、位置、方向和放置状态。

#### 3.1 列出设计中的 Block / Macro 实例

```tcl
# Legacy UI：列出 baseClass 为 block 的实例
dbGet [dbGet top.insts.cell.baseClass block -p2].name
```

该查询用于初步列出数据库中 baseClass 为 block 的实例。真实设计可能还包含其他 Block 类对象，需要结合实例名和 Master Cell 名称确认哪些是目标 SRAM / ROM。

#### 3.2 查询指定 Macro 的属性

```tcl
# 将 u_sram0 替换为你的真实宏实例名
set m [dbGet top.insts.name u_sram0 -p]
# 查看实例和 Master 信息
puts "INST   = [dbGet $m.name]"
puts "MASTER = [dbGet $m.cell.name]"
# 查看位置、方向、状态和边界框
puts "PT     = [dbGet $m.pt]"
puts "ORIENT = [dbGet $m.orient]"
puts "STATUS = [dbGet $m.pStatus]"
puts "BOX    = [dbGet $m.box]"
# 查看 Master 的宽度和高度
puts "WIDTH  = [dbGet $m.cell.size_x]"
puts "HEIGHT = [dbGet $m.cell.size_y]"
```

| 字段 | 含义 | 检查重点 |
|---|---|---|
| name | 实例名称 | 层次路径是否正确 |
| cell.name | 参考 Master Cell 名称 | 是否匹配预期 SRAM / ROM |
| pt | 实例放置点 | 坐标是否在规划区域内 |
| orient | 实例方向 | Pin 是否朝向目标逻辑 / 通道 |
| pStatus | 放置状态 | 是否 unplaced / placed / fixed |
| box | 实例物理边界框 | 是否越界、重叠或占用不合理空间 |

**dbGet 兼容性提醒** 以上为 Innovus Legacy dbGet 常见写法。若某字段在本机返回 0x0 或报错，可在命令行输入 dbGet $m.?? 查看当前对象支持的属性；不同数据库对象和版本可能有差异。

### 四、Macro 摆放风格与位置规划原则

Macro 的位置决定了周围标准单元可用空间、信号连接路径、供电通道和后续布线难度。不存在对所有设计都适用的唯一摆放方式。

:::fig stage3-l7-2.png | 图 2：外围式、岛式和环绕式三种 Macro Floorplan 风格
:::

| 风格 | 思路 | 适用时需要重点检查 |
|---|---|---|
| Periphery（外围式） | 宏单元沿 Core 边缘摆放，中心尽量保留连续标准单元区域 | 外围 IO、Power Ring、边缘通道和宏 Pin 朝向 |
| Island（岛式） | 相关宏单元集中成组，放在 Core 内部某个区域 | 岛周围的逻辑连接、四周通道和标准单元区域是否被割裂 |
| Doughnut（环绕 + 内部） | 宏单元分布在外围和内部，形成组合结构 | 宏群之间的交叉连线、通道宽度、死区和拥塞 |

#### 4.1 先看连接关系，再决定位置

- 检查 Macro 与主要使用它的逻辑模块之间的连接关系。
- 检查 Macro 与 IO 端口之间是否存在大量数据 / 控制连接。
- 让通信密集的宏与逻辑尽量靠近，但不要为了缩短距离牺牲必要通道。
- 高速度或噪声敏感模拟 IP，需要结合电源域、隔离和噪声要求规划。
- 多个宏之间避免形成狭窄、曲折的通道和中间死区。

Cadence 的 Floorplan 指南建议参考数据流图，评估 periphery、island、doughnut 等风格；并根据 Macro 到目标连接逻辑的距离、IO 锚点、噪声隔离、电源域和宏间空间进行规划。指南还建议宏深度尽量控制在 1 到 2 层，以利于 CTS、优化和 DFT。

### 四之一、Mem 摆放的四条实战规则

前面讲的是「原则」，这里给的是**工程上真正照着做的那几条**。这四条是经验总结，比任何理论都管用。

**4.2 规则一：按模块分组，同模块的摆在一起**

一个设计里可能有几十个 SRAM，它们分属不同功能模块。**同一个模块的 mem 要尽量摆在一块**。

:::fig proj-image21.png | 图 7-1 同一个模块的 mem 用同一种颜色标记，摆在相邻区域。这样这个模块内部的连线短，时序好做。
:::

**为什么不按大小摆，而按模块摆** 因为 mem 之间是有连线的。同一个模块的 mem 之间数据交互频繁，摆在一起线就短；如果按大小排，同一个模块的两个 mem 被分到芯片两头，中间要拉一条横穿全片的长线——这条线会带来延迟、拥塞，甚至要做时序例外。

**实际操作** 先在网表里按 hierarchy 把 mem 分组，用不同颜色标记，然后一组一组摆。

**4.3 规则二：贴边摆，先大后小**

两条一起说，因为它们经常同时用：

| 规则 | 为什么 |
|---|---|
| **尽量贴边摆** | 边缘区域本来就不适合放标准单元（离电源远、通道窄），给 mem 用正好 |
| **先摆大的，再摆小的** | 大 mem 数量少但占地面积大、位置约束多；小 mem 灵活，可以填剩下的空当 |

**如果反过来先摆小的** 等你要放大 mem 时，会发现到处都被小 mem 占住了，只能把之前摆的推倒重来。**这是新手最容易犯的错。**

**4.4 规则三：mem 之间必须留 channel**

这条是硬要求，不留 channel 后面一定出问题。

:::fig proj-image22.png | 图 7-2 摆放 mem 的工具界面。工具能帮你按规则自动摆一版，但摆完一定要人工调整。
:::

:::fig proj-image23.png | 图 7-3 Floorplan 工具栏。这些按钮对应的就是常用的摆放、约束命令。
:::

**4.5 Channel 到底要留多宽：手算方法**

这是文档里最有价值的一个计算——很多人只知道「要留 channel」，但说不出**留多少**。

**计算逻辑** channel 的宽度，取决于这里要过多少根线：

```text
要从 channel 走的线数 = 两个 mem 在这条通道上出 pin 的总数
每根线占的宽度     = 该金属层的 pitch
channel 最小宽度   = 线数 × pitch ÷ 走线层数
```

**文档给的实例**：

```text
某个 mem 出 pin 30 个，走 M6 和 M8 两层，假设 pitch 是 0.1 μm
30 × 0.1 ÷ 2 = 1.5 μm
```

| 项 | 值 | 说明 |
|---|---|---|
| 线数 | 30 | 这个 mem 在这条边上的 pin 数量 |
| pitch | 0.1 μm | 该层的布线间距（查工艺文件） |
| 层数 | 2 | M6 + M8 两层都能走 |
| 结果 | 1.5 μm | 这条 channel **理论最小**宽度 |

**这个 1.5 μm 能不能直接用** **不能。** 它只是理论下限。实际要留的宽度还要叠加：

| 要加的量 | 为什么 |
|---|---|
| 电源线 | channel 里通常要过 VDD/VSS 的 stripe |
| 余量 | 布线器不是完美算法，需要绕行空间 |
| DRC 间距 | 线之间要满足最小间距 |

**工程经验值** 算出来的理论值，通常**乘 1.5 到 2 倍**作为实际 channel 宽度。算出来 1.5 μm，实际留 2.5～3 μm 是比较稳妥的。

**面试常问** 文档里专门提到这是个面试高频题：「你们工作中 mem 之间 channel 留多大？为什么？」——**能答出「按出 pin 数量和 metal pitch 算」，比答「凭经验留 3 μm」高一档**，因为前者说得出依据。

**4.6 规则四：避开 IO，pin 朝内**

| 要点 | 原因 |
|---|---|
| mem 避开 IO port 位置 | IO 那一片要出线，mem 压上去线出不来 |
| mem 出 pin 尽量朝里 | 朝里连到 core 内部，路径短；朝外就得绕回来 |

**4.7 更进一步：背靠背摆法**

当 mem 特别多、面积特别紧时，有一种极端摆法：

```text
普通摆法：          背靠背摆法：
┌────┐ ┌────┐      ┌────┐┌────┐
│mem │ │mem │      │mem ││mem │
│    │ │    │      │    ││    │
└────┘ └────┘      └────┘└────┘
  ↕ channel 2.5μm      ↕ channel 0.2μm（极小）
```

**原理** 两个 mem 的出 pin 都朝向**外侧**，中间那条边没有 pin，只需要满足 DRC 的最小间距，channel 能压到极小。

| 摆法 | channel | 优点 | 代价 |
|---|---|---|---|
| 常规（pin 相对） | 2～3 μm | 布线宽松 | 占面积 |
| 背靠背（pin 朝外） | 0.2～0.5 μm | **省大量面积** | pin 朝外的那些 mem，出线要绕远 |

**适用条件** 背靠背不是万能的。文档特别提醒：**背靠背中间也会有一点 channel（不是零）**，而且需要特定的摆放角度和相对位置。**只有当你确认这些 mem 的出线方向允许朝外时，才能用**。

**4.8 工具辅助：两条让工具先摆一版的命令**

mem 太多（几十上百个）时，纯手工摆不现实。两种工具辅助方式：

**方式一：让工具自动把 macro 贴边**

```tcl
set_fp_strategy -macros_on_edge on
```

:::fig proj-image28.png | 图 7-4 set_fp_strategy -macros_on_edge on 的效果。工具会把 macro 尽量推到边界，中间留出大片区域给标准单元。
:::

| 参数 | 含义 |
|---|---|
| `set_fp_strategy` | 设置 floorplan 策略 |
| `-macros_on_edge on` | 让 macro 优先贴边 |

**这条命令的局限** 文档说得很直白：「这种方法**较为粗糙**」。它只按「贴边」这一个目标摆，不考虑你的模块分组、不计算 channel 够不够。所以**只能用来快速得到一个初始版本**，之后必须手工调。

**方式二：用 Marching Learning 让工具「学」你的约束**

```text
marchlearning 是 Innovus 的一个功能：你可以给它一份配置文件，
写清楚「哪些 mem 要在一起」「间距至少多少」「边界怎么留」，
它按这些规则自动摆一版。
```

| 特点 | 说明 |
|---|---|
| 可配置约束 | 能表达边界、间距、分组要求 |
| 比 `macros_on_edge` 智能 | 不只知道贴边，还知道你的规则 |
| 建议用法 | 每个阶段都跑一版，作为调整的起点 |

**推荐的实操流程**

```text
1. 用 set_fp_strategy -macros_on_edge on 或 marchlearning 出一版
2. 导出这一版（存数据库 / 导 floorplan tcl）
3. 人工审视：channel 够不够、模块有没有在一起、IO 有没有被挡
4. 手工调整
5. 再存一版
```

**不要跳过第 3 步** 工具摆出来的东西，看起来整齐，但十有八九在某个角落有 channel 不够的地方。**工具负责减少你的重复劳动，判断仍然要人做。**

**4.9 一个容易被忽略的坑：dontuse cell**

每个 PR 阶段，flow 都会设置一份 `dontuse cell` 列表，禁止工具使用某些指定的 cell。

```tcl
# 查看当前设置了哪些 dontuse
setDontUse <cell名> true     # 设置
setDontUse <cell名> false    # 取消
```

| 为什么要设 dontuse | 举例 |
|---|---|
| 某些 cell 有已知缺陷 | 某个驱动单元在低电压下不稳定 |
| 某些 cell 功耗太高 | 大驱动单元漏电大，非必要不用 |
| 某些 cell 时序差 | 库里的「陷阱」单元 |
| 项目规范禁止 | 公司统一规定 |

**ECO 阶段必须检查这条** 文档特别指出：到了 ECO 阶段，会有一道检查——**设计里是否混进了 dontuse 的 cell，如果有必须替换掉**。

**为什么会混进来** 因为 dontuse 列表是会变的。项目中途如果加了一个新的 dontuse 单元，而设计里早就用了它，就会留下隐患。**这也是为什么每个阶段都要重新确认 dontuse 列表的原因。**

### 五、Macro Pin 朝向：让连接路径更直接

:::fig stage3-l7-3.png | 图 3：Macro Pin 朝向相关逻辑的较好示例，以及背向逻辑的绕线风险
:::

如果 SRAM 的数据 / 地址 Pin 位于某一侧，通常要考虑将该侧朝向主要访问它的逻辑或预留的布线通道。若 Pin 朝外，信号可能绕过 Macro 边缘，增加路径长度、Via 和局部拥塞。

- 检查地址、数据、控制 Pin 的实际位置，不要只看宏外框。
- 检查宏的电源 / 地 Pin 位于哪一侧，以及后续 Powerplan 的连接方向。
- 检查 LEF OBS 对哪些金属层形成阻挡。
- 旋转或镜像后重新确认 Pin 位置，不要假设信号 Pin 仍在原来的一侧。

**不要机械套用外围摆放** 外围式只是常见选项之一。最终要结合数据流、IO、Pin Access、Power Ring、宏群之间的通道和标准单元区域判断。

### 六、Macro Orientation：旋转与镜像

:::fig stage3-l7-4.png | 图 4：常见 Macro Orientation 示意。红点表示示意 Pin 所在的一侧
:::

| 方向 | 含义 | 注意事项 |
|---|---|---|
| R0 | 默认方向，不旋转 | 通常作为初始检查基准 |
| R90 / R270 | 旋转 90° / 270° | 宏的宽高方向互换，Pin 侧也随之变化 |
| R180 | 旋转 180° | Pin 侧与上下 / 左右方向相反 |
| MX | 沿 X 轴镜像 | Pin 位置发生镜像变换 |
| MY | 沿 Y 轴镜像 | Pin 位置发生镜像变换 |
| MX90 / MY90 | 镜像并旋转的组合方向 | 必须确认 LEF 对称性允许 |

LEF 中的 SYMMETRY 定义决定 Master 支持哪些合法方向。Innovus 的 Macro Orientation Constraint 也必须限制在 LEF 允许的方向集合中。不能因为 GUI 能选某个方向，就认为工艺库一定允许。

#### 6.1 方向选择的实际判断

- 先看 LEF 中 Macro 的 SYMMETRY 定义。
- 确认信号 Pin 和 PG Pin 旋转 / 镜像后的位置。
- 确认 Macro OBS 旋转后是否会挡住关键布线层。
- 确认相邻 Macro 的 Pin 是否面对面，且留有足够通道。
- 确认电源条带和宏 PG Pin 的连接路径可实现。

### 七、Halo 与 Macro Channel

:::fig stage3-l7-5.png | 图 5：Halo 是 Macro 周围的 Placement Keep-out；Channel 是宏之间留出的空间
:::

#### 7.1 Halo 是什么？

Halo 是围绕 Hard Macro 的放置保留区域，限制普通 Block / Standard Cell 在指定距离内摆放，以减少 Macro Pin Access 附近的拥塞，并为部分物理单元、缓冲器和后续修复预留空间。

本课所说的 Halo 是 Placement Halo，不等同于 Routing Blockage。Placement Halo 限制放置对象；若要禁止特定金属层布线，应使用 Routing Blockage。

#### 7.2 Halo 命令示例

```tcl
# 给 u_sram0 添加四边对称 5um 的 Halo
# 5um 仅为教学示例，实际值按项目规划决定
addHaloToBlock {5 5 5 5} -cell {u_sram0} -ori R0
```

Cadence Innovus User Guide 的 addHaloToBlock 示例支持按四边分别设置距离，并指定宏实例与参考方向。官方示例中的非对称参数顺序为 Left、Right、Bottom、Top。

#### 7.3 Channel 净宽计算

假设两个 Macro 的物理边界间距 G = 40 μm，面对通道的一侧各设置 5 μm Halo，则几何上剩余的净宽为：

Channel Net Width = G − Halo_A − Halo_B

= 40 − 5 − 5 = 30 μm

30 μm 只是扣除 Halo 后的几何净宽，并不代表 30 μm 全部都可用于信号布线。还需要考虑 Macro OBS、Pin 密度、PG Straps、金属层方向、Via、缓冲器需求和穿越通道的信号数量。

**Halo 不是越大越好** Halo 过小可能造成 Pin Access / 拥塞；过大则挤压标准单元区域和通道。应结合 Pin 密度、缓冲器需求、PG 规划和试布线结果调整。

### 八、Placement Blockage：保护通道和预留区域

:::fig stage3-l7-6.png | 图 6：Hard、Soft、Partial、Macro-Only Placement Blockage 的差异
:::

| 类型 | 作用 | 典型用途 |
|---|---|---|
| Hard | 普通 Block 和 Cell 都不能放入 | 必须保持空白的区域 |
| Soft | 普通 Placement 阶段避开；后续优化、CTS、ECO 等阶段仍可能允许特定修复单元进入 | 为修复 Buffer / Inverter 等留出可控空间 |
| Partial | 限制区域内允许的最大放置密度 | 局部密度过高时降低拥塞 |
| Macro-Only | 禁止 Macro 放入；Standard Cell 可以使用 | 不希望其他宏进入、但允许标准单元利用的区域 |

Placement Blockage 只约束放置，不等于禁止信号布线。如果要限制某些金属层穿过某区域，需要另行建立 Routing Blockage。

#### 8.1 创建通道 Soft Blockage 示例

```tcl
# 坐标为教学示例，必须按实际 Floorplan 修改
createPlaceBlockage -type soft \
    -box {92 25 98 75} \
    -name sram_channel_soft
```

Soft Blockage 适合在普通 Placement 时避免标准单元挤进狭窄通道，但后续优化阶段可能仍允许某些修复单元进入。若该区域必须完全保持空白，应评估 Hard Blockage；若要保留一定密度，则评估 Partial Blockage。

**注意** 创建 Blockage 不会自动把已经放好的单元移走。通常需要在创建后重新运行相应 Placement / Legalization 流程，并检查结果。

### 九、Innovus 20.10 GUI 实际操作

#### 9.1 操作前检查

开始操作前确认：设计数据库已载入、Floorplan 已建立、宏单元已出现在数据库中。你之前提供的主界面截图底部显示过 Not in Memory；如果当前仍是该状态，先恢复或导入设计数据库。

**先确认设计在内存中** 不要在空白会话里尝试选择 Macro。载入设计后，先用 dbGet 查询宏实例清单，确认目标实例存在。

#### 9.2 通过 Floorplan 菜单进入 Edit Floorplan

:::fig stage3-l7-7.png | 图 7：用户提供的 Innovus 20.10 主界面，红框标注 Floorplan 菜单与右侧 Block 对象筛选
:::

- 确认设计数据库已载入，底部不再显示 Not in Memory。
- 点击顶部 Floorplan 菜单。
- 在 Edit Floorplan 子菜单中查找 Move、Rotate、Flip、Align 等宏单元编辑操作。
- 在 Layout Window 中选择目标 Macro；必要时先在右侧 Instance > Type > Block 中筛选 Block 对象。
- 通过 Move / Rotate / Flip / Align 工具调整宏单元。
- 调整后查看属性或用 dbGet 检查坐标、方向和放置状态。

说明：你提供的截图是空白会话，因此只能准确标出菜单入口和右侧 Block 筛选区域。实际 Move / Rotate 工具图标和属性窗口需要在载入设计后才能看到；本课不把示意图冒充真实操作截图。

#### 9.3 GUI 操作后必须检查

- Macro 是否完整落在 Core / 合法边界内。
- Macro 之间是否重叠。
- Macro 与 Halo / Blockage 是否冲突。
- Pin 是否朝向预期逻辑或通道。
- 宏的电源 Pin 是否仍可接入后续 Power Grid。

### 十、Tcl 实战：手动放置一个 SRAM

:::fig stage3-l7-8.png | 图 8：从识别 Macro 到保存数据库的 Tcl 操作顺序
:::

#### 10.1 教学案例条件

| 参数 | 示例值 | 说明 |
|---|---|---|
| Macro Instance | u_sram0 | 实际项目中替换为真实层次实例名 |
| LEF Macro Size | 60 × 40 μm | 教学尺寸，真实尺寸从 LEF / dbGet 获取 |
| Placement Point | (30, 30) μm | 实例放置点，坐标相对于设计物理坐标系 |
| Orientation | R0 | 仅当 LEF 允许时使用 |
| Halo | 5 μm 四边对称 | 教学示例，不是 40nm 固定值 |

本例只演示命令顺序。坐标必须结合实际 Core Box、宏尺寸、Site / Manufacturing Grid、Pin Access、Halo 和 PG 规划重新计算。

#### 10.2 放置 Macro

```tcl
# 将 u_sram0 放到 (30, 30)，方向 R0
placeInstance u_sram0 30.0 30.0 R0
# 将宏位置设为 fixed，避免自动工具移动
setInstancePlacementStatus \
    -name u_sram0 \
    -status fixed
```

placeInstance 使用实例名称、位置坐标和方向指定放置。Cadence User Guide 示例随后使用 setInstancePlacementStatus 将实例状态设为 fixed。固定后自动工具不会随意移动该宏，但交互式操作仍可能改变它。

#### 10.3 添加 Halo

```tcl
# 添加四边对称 5um Halo
addHaloToBlock {5 5 5 5} \
    -cell {u_sram0} \
    -ori R0
```

#### 10.4 查询放置结果

```tcl
set m [dbGet top.insts.name u_sram0 -p]
puts "Instance : [dbGet $m.name]"
puts "Master   : [dbGet $m.cell.name]"
puts "Location : [dbGet $m.pt]"
puts "Orient   : [dbGet $m.orient]"
puts "Status   : [dbGet $m.pStatus]"
puts "Box      : [dbGet $m.box]"
```

#### 10.5 检查合法性并保存

```tcl
# 检查预放置 Macro / Block 的重叠、越界和其他 Placement 问题
checkPlace
# 也可检查设计放置状态
checkDesign -place
# 保存当前设计数据库
saveDesign ../output/macro_place_01.enc
```

**重要** placeInstance 不代表全部合法性检查已经通过。必须运行 checkPlace / checkDesign -place，并查看日志和 Violation Browser。若存在 overlap、out-of-core、off-grid 或 orientation 问题，先修正再继续。

### 十一、Macro Placement 检查清单与常见错误

| 检查项目 | 常见问题 | 处理方向 |
|---|---|---|
| 实例与 Master 匹配 | 找错实例、LEF 缺失或尺寸不一致 | 核对 Verilog 层次实例名、LEF Master 名和库 |
| 位置与边界 | Macro 越过 Core / Die 边界 | 按实际 Core Box、宏尺寸和坐标重新规划 |
| 方向合法性 | LEF 不允许当前方向 | 检查 LEF SYMMETRY，改用合法方向 |
| Pin Access | Macro Pin 背向逻辑或通道太窄 | 旋转 / 镜像，重新评估连接关系和通道 |
| Halo / Channel | Halo 过小或过大 | 按 Pin 密度、PG 和缓冲需求调整 |
| 宏间距与重叠 | 两个宏或 Halo 相互冲突 | 检查边界框和合法化报告 |
| 电源可达性 | PG Pin 被阻挡或电源条带无法连接 | 检查 PG Pin 层、方向和后续 Powerplan 路径 |
| 标准单元空间 | 宏群割裂 Core 或形成死区 | 调整 Macro 风格、方向、间距和 Core 规划 |

#### 11.1 Floorplan 目视检查重点

- 宏是否远离与其连接的逻辑模块或 IO。
- 模块、Macro、IO 之间是否存在过多交叉连线。
- Macro-to-Macro 或 Module-to-Module 是否有重叠。
- 宏群中间是否留下大量无法有效利用的死区。
- Macro 方向和间距是否适合后续布线。

:::lab 上机练一遍
1. 使用 dbGet 列出设计中的 Block / Macro 实例，并记录一个 SRAM 的实例名称。
2. 查看该 SRAM 的 Master Cell、尺寸、当前位置、方向和放置状态。
3. 查看 LEF 中该 Macro 的 PIN、OBS 和 SYMMETRY 定义。
4. 根据主要连接逻辑和 Pin 所在侧，画出一个合适的 Macro 摆放方案。
5. 使用 placeInstance 将 Macro 放到指定坐标，并设置合法方向。
6. 使用 setInstancePlacementStatus 将其设为 fixed。
7. 添加一个教学 Halo，观察 Halo 与邻近 Macro / Core 边界的关系。
8. 运行 checkPlace，确认没有未解决的 Macro Placement 问题。
9. 保存设计数据库，并记录最终坐标、方向、Halo 和检查结果。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Hard Macro 的物理尺寸和 Pin 信息主要从哪里读取？ | LEF |
| 2 | 为什么 Macro Pin 通常要朝向主要连接逻辑？ | 减少绕线、改善 Pin Access 和连接路径 |
| 3 | Halo 与 Routing Blockage 是否相同？ | 不同；addHaloToBlock 是 Placement Halo |
| 4 | placeInstance 后为什么还要运行 checkPlace？ | 检查重叠、越界、Off-grid 等合法性问题 |
| 5 | R90 是否一定能用于任意 Macro？ | 不一定，必须受 LEF SYMMETRY 约束 |
| 6 | Soft Placement Blockage 与 Hard 的区别？ | Soft 在部分优化 / CTS / ECO 阶段可允许特定修复单元；Hard 完全禁止放置 |

:::pitfall 把所有 macro 堆在中间，四周留大片空地
**现象**：觉得「大块头放中间比较整齐」，把 SRAM 全堆在 Core 中央，四周给标准单元。

**事实**：macro 应该**贴边摆**。原因有三：
1. 边缘区域离电源远、通道窄，本来就不适合放标准单元；
2. macro 贴边后，中间形成一整块连续区域给标准单元，密度好控、绕线顺畅；
3. macro 出 pin 通常朝内，贴边摆正好让 pin 朝 Core 中心。

**后果**：macro 堆中间会把 Core 切成好几块碎片，标准单元被分割在狭窄区域里，密度爆掉、绕线绕不通。
:::

:::pitfall 按大小顺序摆，不管模块归属
**现象**：大 SRAM 先摆，小的填缝，看着很紧凑。

**事实**：应该**按功能模块分组**。同一个子模块的 macro 之间有频繁数据交互，摆在一起连线就短。

**后果**：两个同模块的 SRAM 被分到芯片两头，中间要横穿全片拉线——延迟大、占资源、还可能要加时序例外。

**记住**：**先按模块分组，组内再按大小排。** 顺序反了，后面改不动。
:::

:::pitfall macro 之间不留 channel，或者留了但没算够
**现象**：两个 macro 紧贴着摆，觉得省面积。

**事实**：macro 之间必须留 channel，宽度要**算**出来，不是拍一个「留 3 μm」。

**计算逻辑**：这条通道要过多少根线 = 两个 macro 在这条边上出 pin 的总数；每根线占多少 = 该金属层的 pitch；层数 = 能走几层。三者一除就是理论最小值，再乘 1.5~2 倍安全系数。

**后果**：channel 不够，这些线绕不出去，route 阶段大量 short；而 short 出现在 macro 边缘时，修起来特别麻烦（blockage 也不能一直留着）。
:::

:::pitfall 忘了 Pin 朝向，pin 朝外
**现象**：macro 摆好了，方向是默认的 R0，没管 pin 朝哪边。

**事实**：macro 的出 pin 应该朝向 Core 内部（那里是它要连接的标准单元）。pin 朝外，意味着所有出线都得先绕到外面再折回来。

**判断方法**：选中 macro 按 `q` 看它的 pin 分布，或者看 LEF 里的 PIN 定义；再用 Orientation 把 pin 转到朝内的方向。
:::

:::quiz
Hard Macro 和 Standard Cell 最根本的区别是什么？| 标准单元可以被工具随意摆放、随时换驱动能力（cell sizing），是「软」的；Hard Macro 是预先做好的完整功能块，版图和形状固定，只能整体放置和旋转，位置定死后几乎不能再动。
macro 为什么应该贴边摆，而不是堆在中间？| 三个原因：边缘离电源远、通道窄，本来就不适合放标准单元；贴边后中间形成连续区域给标准单元，密度和绕线都好控；macro 出 pin 朝内，贴边正好让 pin 朝 Core 中心。
macro 之间的 channel 宽度怎么算？| 线数（两个 macro 在该边出 pin 总数）× 该层 pitch ÷ 走线层数 = 理论最小宽度，再乘 1.5~2 倍安全系数。例如 30 根线、pitch 0.1μm、走 2 层，理论 1.5μm，实际留 2.5~3μm。
Orientation 的 R0、MX、MY 各是什么？为什么朝向重要？| R0 不转、R90/R180/R270 是旋转角度、MX/MY 是沿 X 轴或 Y 轴镜像。朝向决定 macro 的 pin 朝哪边，朝内则出线短、朝外则要绕远，直接影响线长、时序和拥塞。
为什么 macro 要按模块分组摆，而不是按大小排？| 因为同模块的 macro 之间有频繁数据交互，摆在一起连线短。按大小排会把同模块的分散到芯片各处，中间要拉横穿全片的长线，延迟大、占资源。
Halo 是什么？它和 Placement Blockage 有什么区别？| Halo 是 macro 四周不允许摆标准单元的一圈禁区，给 macro 出线和电源留通道，它跟着 macro 移动。Placement Blockage 是独立画在版图上的区域，不跟随任何对象移动。
:::

:::check
- 能说清 Hard Macro 与 Standard Cell 的本质区别
- 能说出 macro 贴边摆的三条理由，以及堆中间会导致什么
- 能解释为什么按模块分组比按大小排更重要
- 能手算 macro 之间 channel 的宽度（线数 × pitch ÷ 层数 × 安全系数）
- 能根据 pin 分布选正确的 Orientation，让 pin 朝内
- 能说清 Halo 与 Placement Blockage 的区别
- 能用 placeInstance / setInstancePlacementStatus 摆放并固定 macro
- 会跑 checkPlace 验证 macro 摆放合法性
:::

### 十三、本课总结与下一课

- 能够识别设计中的 SRAM / ROM / Hard Macro 实例。
- 理解 LEF 对 Macro 尺寸、Pin、OBS 和 SYMMETRY 的定义。
- 能够根据连接关系、Pin 朝向和 IO / 电源需求规划 Macro 位置。
- 理解 Macro 旋转、镜像、Halo 和 Channel 的作用。
- 能够使用 placeInstance、setInstancePlacementStatus 和 addHaloToBlock。
- 能够使用 checkPlace / checkDesign -place 检查并保存结果。

下一课：Floorplan 第 6 / 10 课时 Macro Halo、Placement Blockage、Routing Blockage 与通道规划深入实战。下一课会重点区分 Placement Keep-out 与 Routing Keep-out，并进一步学习如何为 Macro 周边和宏间通道设置约束。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Flows—Design Implementation Flow：Floorplanning and Initial Placement，约第 96–98 页。

2. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Using the Mixed Placer：Macro Orientation Constraints、Fixed Macro Location、Macro Placement Halo，约第 384–387 页。

3. Cadence Innovus User Guide, Product Version 19.11，Design Implementation Capabilities—Placing the Design：Preparing for Placement、Placement Blockages、checkPlace，约第 452–453 页。

4. Cadence LEF/DEF 5.8 Language Reference：MACRO SIZE、OBS、SYMMETRY 和 placement bounding rectangle 相关章节。

5. Team VLSI：50 most useful dbGet commands for Innovus（2022-06-07），用于辅助核对 dbGet 查询示例。

说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，公开可核对的详细命令说明来自 19.11 User Guide；请在 20.10 本机用 help / man 确认具体参数。图片中的尺寸、坐标和 Halo 数值均为教学示例，不代表 40nm PDK 固定规则。
:::interview 面试题 · Macro 摆放
?Hard Macro 和 Standard Cell 最根本的区别是什么？| 标准单元可以被工具随意摆放、随时换驱动能力，是「软」的；Hard Macro 是预先做好的完整功能块，版图固定，只能整体放置和旋转，位置定死后几乎不能动。| 追问：为什么 macro 不能用 cell sizing 优化？答：它是硬 IP，内部结构固定，没有不同驱动的版本可选。
macro 之间 channel 宽度怎么算？| 线数（两个 macro 在该边出 pin 总数）× 该层 pitch ÷ 走线层数 = 理论最小值，再乘 1.5~2 倍安全系数。例：30 根线、pitch 0.1μm、走 2 层 → 理论 1.5μm，实际留 2.5~3μm。| 追问：面试常问「你们留多大、为什么」，怎么答最好？答：答出「按出 pin 数和 metal pitch 算」比答「凭经验留 3μm」高一档，因为说得清依据。
macro 为什么应该贴边摆，而不是堆在中间？| 三个原因：边缘离电源远、通道窄，本来不适合放标准单元；贴边后中间形成连续区域给标准单元，密度和绕线都好控；macro 出 pin 朝内，贴边正好让 pin 朝 Core 中心。| 追问：堆中间会怎样？答：把 Core 切成碎片，标准单元被分割在狭窄区域，密度爆掉、绕线绕不通。
为什么 macro 要按模块分组摆，而不是按大小排？| 同模块的 macro 之间有频繁数据交互，摆在一起连线短。按大小排会把同模块的分散到芯片各处，中间要拉横穿全片的长线，延迟大、占资源，还可能要做时序例外。| 追问：正确的摆放顺序？答：先按模块分组，组内再按大小排（大在前）。
Halo 和 Placement Blockage 有什么区别？| Halo 是绑在 macro 身上的一圈禁区，跟着 macro 移动，专门给 macro 出线留通道；Placement Blockage 是独立画在版图上的区域，不跟随任何对象，用于封住或限制任意位置。| 追问：halo 一般设多宽？答：取决于 macro 的出 pin 数量和布线层，通常 1~5 μm，能用 channel 手算方法估。
:::
