---
id: 03-37-innovus-lesson6
no: 38
stage: 3
title: 第 6 课时｜IO Pin 约束文件与自动化分配
en: Lesson 6: IO Pin Constraints and Automation
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课已经学习了通过 Pin Editor 或 editPin 把端口放到指定边。手工操作适合初学和少量 Pin，但工程项目通常有几十、几百甚至更多端口。
---

## 第 6 课时｜IO Pin 约束文件与自动化分配 {#l6}

:::fig stage3-l6-1.png | 图 6-1 从端口清单、Pin Group、约束文件到加载、检查和复用的完整流程
:::

**本课核心任务** 把上一课手工放置的 IO Pin 变成可复用、可维护的约束文件；掌握总线顺序、Pin Group 和自动化分配的基本方法。

:::goal 能解释 IO Assignment File 的作用，以及它与 DEF、Floorplan 文件的区别；能说出 Block-level module pin 约束文件中的 version、iopin、edge、space、pin、layer、width、depth、offset、place_status；能说清 Pin Group 的用途，理解 Pin Group 与 Pin Guide 的区别；能独立完成 Bus Pin 的顺序控制和相邻摆放思路；能够通过 Innovus 20.10 的 File 菜单加载、保存 IO 文件；能解释 assignIoPins 的自动分配条件、fixed Pin 行为和合法性检查。
:::
:::scene 上一课你用 editPin 摆好了 Pin。但真实项目里，Pin 的位置往往不是你自己定的——**是顶层（top）团队定好，以文件形式发给你**，因为你的模块要嵌进整个芯片，Pin 位置必须和顶层的走线接得上。这一课讲的就是怎么读这份「别人给你的约束文件」，以及怎么让它自动生效。
:::

:::term IO Assignment File | IO 分配文件
一份文本文件，用命令描述「哪个 port 摆在哪条边、什么顺序、多宽、多深、什么状态」。它和 DEF 的区别是：**这是给人写、给人改的**，DEF 是工具交换数据用的。
:::

:::term Pin Group | 引脚组
把一组相关的 Pin 绑在一起，要求它们**相邻摆放**。典型场景：一个总线的 8 根线必须挨在一起，不然走线要散开、时序和面积都受影响。
:::

:::term Pin Guide | 引脚引导
只给工具一个**大致范围**的提示，最终摆在哪由工具定。和 Pin Group 的区别：Group 是硬约束（必须相邻），Guide 是软提示（尽量在这个范围）。
:::

### 一、为什么需要 IO Pin 约束文件？

上一课已经学习了通过 Pin Editor 或 editPin 把端口放到指定边。手工操作适合初学和少量 Pin，但工程项目通常有几十、几百甚至更多端口。如果每次重新启动 Innovus 都重新摆放一次，效率低，也容易发生位置和总线顺序不一致。

#### 1.1 IO Pin 约束文件的作用

- 记录 Pin 应该放在哪条边或哪个位置。
- 记录 Pin 使用的金属层、宽度、深度和间距。
- 记录 Bus / Pin 的排列顺序。
- 让团队成员、脚本和后续运行复用同一套约束。
- 将 IO Pin 规划从 GUI 手工操作转成可版本管理的文本配置。

Cadence User Guide 说明，I/O assignment file 可以用规则描述 I/O pads、module pins 等对象的位置、全局间距、单独间距、offset、skip 等；也可以只给出部分规则，让 Innovus 自动完成剩余位置。没有指定约束文件时，工具的初始 I/O 分配行为取决于对象类型和流程。

#### 1.2 本课重点：Block-level module pins

本课继续上一课的 Block-level 信号 Pin 场景，例如模块 top 的 clk、rst_n、addr[3:0]、din[3:0]、dout[3:0]。

**非常重要：不要混淆两类对象** Block-level 信号 Pin 使用 I/O 文件中的 (iopin ...) 结构；Full-chip Pad Ring 中的 Pad Cell 实例使用 (iopad ...) / pad instance 相关结构。两者都可能出现在 I/O assignment file 体系中，但对象不同，不能把 Pad Cell 的实例清单当成模块信号 Pin 清单。

### 二、IO Pin 约束文件的结构

#### 2.1 先看文件整体结构

:::fig stage3-l6-2.png | 图 6-2 Block-level module pin 约束文件结构与字段解释
:::

Cadence User Guide 给出的 module pin 示例以 version = 3 开始，并在 (iopin ...) 内按边定义 Pin。下面是一个用于教学的精简示例，保留官方文档中的主要字段和结构。

#### 2.2 top.io 示例

```tcl
version = 3
(iopin
    (top | north | edge num = 0
        (locals
            space = 1.2
        )
        (pin name = addr[0] N
            layer = 3
            width = 0.28
            depth = 0.28
            offset = 19.4700
            place_status = fixed
        )
        (pin name = addr[1] N
            layer = 3
            width = 0.28
            depth = 0.28
            offset = 21.0000
            place_status = fixed
        )
    )
)
```

| 字段 | 作用 | 本课注意点 |
|---|---|---|
| version = 3 | I/O 约束文件格式版本 | 使用与当前 Innovus 版本兼容的格式 |
| iopin | 声明 Block / Module 信号 Pin | 不是 Pad Cell 实例清单 |
| top \| north | 指定 Pin 所在边；top/north 为同义方向 | 还可用 left/west、right/east、bottom/south |
| edge num | 指定边编号 | 复杂 rectilinear 轮廓要按工具定义核对边编号 |
| locals space | 本边 Pin 的默认间距，单位 μm | Pin 自身也可按规则设置间距 |
| pin name | 逻辑端口名 | 必须与网表端口名一致 |
| layer | Pin 所在金属层编号 | 必须对应真实 LEF / PDK 层 |
| width / depth | Pin 几何尺寸，单位 μm | 需满足工艺和项目约束 |
| offset | 沿指定边的偏移量 | 不能超出可用边界 |
| place_status | 放置状态 | fixed 会限制后续自动移动 |

**字段单位提醒** space、width、depth、offset 在该格式示例中以微米（μm）表达。layer 的数值对应当前技术库 / Innovus 层编号，不要假定所有 40nm PDK 的 M3 都是同一个编号。

#### 2.3 edge 编号与边方向

I/O 文件可使用 top/north、left/west、right/east、bottom/south 等方向别名。edge num 用于标识具体边；对于非矩形的 L、T、U 形边界，边编号需要遵循 Innovus 对 rectilinear edge 的编号规则，不能仅凭屏幕方向猜测。

| 可用方向写法 | 对应边 |
|---|---|
| top / north | 上边 |
| bottom / south | 下边 |
| left / west | 左边 |
| right / east | 右边 |

官方指南对 edge num 的定义以设计边界的起始点和顺时针方向为基础。矩形 Block 的实际边编号应结合当前设计轮廓与文件格式检查；如果不确定，先用 Pin Editor 放置少量 Pin，再保存 IO File，观察工具生成的文件结构。

### 三、Pin Group 与 Bus 顺序

#### 3.1 什么是 Pin Group？

Pin Group 是把一组需要放在一起的 Pin 组成一个组。常见用途是地址总线、数据总线或接口信号组。Pin Group 的重点是让组内成员保持相邻，并可以控制组内顺序和间距。

:::fig stage3-l6-3.png | 图 6-3 Bus Pin 顺序正确与顺序混乱的对比
:::

#### 3.2 Pin Group 与 Pin Guide 的区别

| 对象 | 主要作用 | 直观理解 |
|---|---|---|
| Pin Group | 把多个 Pin 组合在一起，保持组内相邻；可控制顺序和间距 | 把一组信号绑成一个队列 |
| Pin Guide | 限定 Pin / Pin Group 可放置的区域、边或层 | 告诉队列应该在哪条边 / 哪个区域 |
| Net Group | 把相关 Net 组织成组；用于某些引导式分配 | 按 Net 连接关系组织信号 |

官方指南说明：Pin Group 不一定需要绑定 Pin Guide；没有 Pin Guide 时，分配程序可以把该组放在允许的边上，但组内 Pin 仍会相邻。若需要进一步限制到指定区域或边，应使用 Pin Guide。

#### 3.3 Pin Group 的顺序控制

创建 Pin Group 时，如果不使用 -optimizeOrder，组内顺序按命令中指定的顺序；使用 -optimizeOrder 后，工具可以在组内优化成员顺序，以改善连线长度等目标。因此，是否允许工具重排，必须根据接口位序要求决定。

```tcl
# 示例：层次模块 / Partition ALU 的 Pin Group
# 该示例演示模块 Pin Group，不应直接当成普通顶层端口的通用命令。
createPinGroup pGroup_addr \
    -cell ALU \
    -pin {addr[0] addr[1] addr[2] addr[3]} \
    -spacing 2
# 如果允许工具在组内优化顺序：
createPinGroup pGroup_data \
    -cell ALU \
    -pin {data[0] data[1] data[2] data[3]} \
    -optimizeOrder
```

**本课使用范围** createPinGroup 的示例针对模块 / Partition Pin Group。普通顶层 IO Pin 的明确边、层、offset 仍应使用 I/O 文件、Pin Editor 或 editPin 来定义；不要把层次模块 Pin Group 与顶层 I/O 文件结构混为一谈。

#### 3.4 Pin Guide 的补充示例

```tcl
# 先创建 Pin Group，再用 Pin Guide 指定允许区域
createPinGroup pGroup_addr \
    -cell ALU \
    -pin {addr[0] addr[1] addr[2] addr[3]} \
    -spacing 2
# 示例坐标为教学示例，实际坐标应按模块尺寸规划
createPinGuide \
    -area 678.52 371.25 778.53 787.33 \
    -pinGroup pGroup_addr \
    -cell ALU
```

Pin Guide 可以指定矩形区域或边约束，也可以指定允许的金属层。若要控制 Pin 顺序和间距，应先建立 Pin Group / Net Group，再将其关联到 Pin Guide。

### 四、Bus 顺序：为什么要认真规划？

#### 4.1 先理解「顺序错了会怎样」

第 5 课讲了 IO 排序的原则，这里从**物理后果**的角度再说一遍——因为很多问题不是边分错，而是**同边上的顺序排乱了**。

:::fig io-order.jpg | 图 6-4  IO 排序的完整示意（与第 5 课同一张图，这里重点看「例 2」的 GPIO Bank 对比和右侧「为什么顺序重要」）。良好排序是分组连续、结构清晰；不良排序是信号交错、分组混乱。
:::

**对比看一下「不良排序」到底错在哪**

```text
✅ 良好：VSSIO | GPIO0 GPIO1 GPIO2 GPIO3 | GPIO4 GPIO5 GPIO6 GPIO7 | VDDIO
                 └── GPIO[3:0] 连续 ──┘ └── GPIO[7:4] 连续 ──┘

❌ 不良：VSSIO | GPIO0 GPIO4 GPIO1 GPIO5 | GPIO2 GPIO6 GPIO3 GPIO7 | VDDIO
```

不良排序看起来也很整齐（间距均匀、没有交叉），**但它错了三个地方**：

| 问题 | 为什么是问题 |
|---|---|
| **同组信号被打散** | GPIO[3:0] 是同一组，中间插了别的组的信号 |
| **分组边界不清** | 布线时分不清哪几根该一起走 |
| **增加交叉与回绕** | 同组信号要「绕回来」才能并排走，线长和 SI 都变差 |

**五个后果**

| 后果 | 机制 |
|---|---|
| **减少交叉与回绕** | 顺序对了，同组信号天然并排，不用绕 |
| **便于长度匹配** | 总线要等长，连续摆放才好做 |
| **降低串扰** | 同组信号一起走，不会夹在无关信号中间被干扰 |
| **简化封装映射** | pad 顺序和 package pin 顺序一致，bond wire 不交叉 |
| **提升可读性与可维护性** | 三个月后你还能看懂谁跟谁一组 |

**四个检查项**（排完顺序后过一遍）

```text
□ 是否连续？           —— 同组信号中间没被别的信号插队
□ 是否成对？           —— 差分对（DQS/DQS#、CLK/CLK#）相邻
□ 是否按 byte lane？   —— DDR 类按字节组织
□ 是否有足够的 P/G 间隔？ —— 每 N 个信号插入一对电源地
```

#### 4.2 以 addr[3:0] 为例

假设一个模块有 addr[3:0] 地址总线。团队约定从左到右依次为 addr[0]、addr[1]、addr[2]、addr[3]。那么在 IO 文件或 Pin Editor 中应按同样顺序定义。

| 序号 | 端口名 | 规划顺序 | 说明 |
|---|---|---|---|
| 1 | addr[0] | 最左 | 最低位 |
| 2 | addr[1] | 左中 | 第二位 |
| 3 | addr[2] | 右中 | 第三位 |
| 4 | addr[3] | 最右 | 最高位 |

实际项目也可能采用 MSB 到 LSB 顺序，或根据上层模块连接关系安排。重点不是一定从 [0] 到 [3]，而是必须与项目接口约定一致。

**为什么「必须与约定一致」不是形式主义** 因为如果 IO 文件写成 [3]→[0]，而 PCB 那边按 [0]→[3] 布局，**板子上位序就反了**——调试时发现某个地址信号接错，问题不在芯片而在顺序约定。

#### 4.3 Bus 顺序检查原则

- 网表端口名必须完全匹配，包括大小写、括号和位索引。
- Pin List / IO 文件中定义的顺序要与接口约定一致。
- 如果一个总线拆分成独立 bit pin，要检查每一位都存在且没有漏位。
- 不要在没有确认接口要求时启用 `-optimizeOrder`。
- 最终在 Layout Window 放大检查，不能只相信脚本执行成功。

### 五、Innovus 20.10：加载和保存 IO 文件

#### 5.1 操作前提

先确认设计数据库已经载入，并且完成基本 Floorplan。你之前发来的 Innovus 20.10 截图曾显示 Not in Memory；如果当前仍是这个状态，先恢复或导入数据库，再执行 Load / Save IO File。

**操作前提** 不要在空白数据库状态下加载项目 IO 约束。先确认当前设计是正确的 top module，且 Floorplan 边界已经存在。

#### 5.2 在真实界面中找到 File 菜单

:::fig stage3-l6-4.png | 图 6-5 你提供的 Innovus 20.10 实际主界面，红框标出 File 菜单入口
:::

你上传的主界面中，File 菜单位于最左上角。点击 File 后，在下拉菜单中寻找 Load 和 Save 子菜单。下图是菜单路径示意，不是软件实际弹出菜单截图。

:::fig stage3-l6-5.png | 图 6-6 File → Load / Save → I/O File 操作路径示意
:::

#### 5.3 加载 IO 文件

- 点击左上角 File。
- 选择 Load。
- 选择 I/O File。
- 在文件选择窗口中找到项目的 top.io。
- 点击 Open / OK，等待 Innovus 读取文件。
- 回到 Layout Window，按 f 适应窗口，检查 Pin 是否出现在预期边界。

```tcl
# 命令行加载方式（Legacy Tcl）
loadIoFile ../input/constraint/top.io
```

#### 5.4 保存 IO 文件

- 确认当前 Pin 位置已经检查通过。
- 点击 File → Save → I/O File。
- 选择输出目录，例如 output/。
- 文件名填写 top_io_final.io。
- 点击 Save。
- 重新加载保存的文件，验证位置和顺序是否可复现。

```tcl
# 命令行保存方式（Legacy Tcl）
saveIoFile ../output/top_io_final.io
```

**保存的内容不同** saveIoFile 保存的是 I/O assignment 文件；saveDesign / saveFPlan 保存的是设计数据库或 Floorplan 数据。三者作用不同。正式项目建议同时保存数据库、Floorplan 文件和 IO 约束文件。

### 六、在 init_design 脚本中自动加载

如果每次启动项目都需要使用同一份 IO 约束，可以在初始化脚本中设置 init_io_file，再执行 init_design。Cadence User Guide 将 init_io_file 列为 init_design 的全局初始化变量。

```tcl
# init_design.tcl 示例
set init_verilog      {../input/netlist/top.v}
set init_top_cell     {top}
set init_lef_file     {../input/lef/tech.lef ../input/lef/stdcells.lef}
set init_mmmc_file    {../mmmc/viewDefinition.tcl}
# 指定 IO Pin 约束文件
set init_io_file      {../input/constraint/top.io}
# 初始化设计
init_design
```

如果设计已经初始化并且网表已经读入，也可以在当前会话中使用 loadIoFile 加载约束文件。两种方式分别适用于初始化阶段和设计载入后的调整阶段。

#### 6.1 推荐的目录结构

```text
project/
├── input/
│   ├── netlist/
│   │   └── top.v
│   ├── lef/
│   │   ├── tech.lef
│   │   └── stdcells.lef
│   └── constraint/
│       └── top.io
├── scripts/
│   ├── init_design.tcl
│   └── io_check.tcl
├── output/
│   └── top_io_final.io
└── reports/
    └── pinLegality.rpt
```

建议把输入约束和最终输出分开保存，不要直接覆盖原始文件。可以在文件名中记录版本或日期，方便回溯。

### 七、自动化分配：assignIoPins

:::fig stage3-l6-6.png | 图 6-7 规则文件驱动的初始放置，与 Placement-aware 自动优化的区别
:::

#### 7.1 assignIoPins 是什么？

assignIoPins 根据设计中的放置（placement）信息来分配或优化 I/O Pin。Cadence User Guide 指出，运行该命令前设计必须已有放置结果；它支持 rectilinear 设计、非均匀轨道和用户约束。

```tcl
# 自动分配 / 优化 IO Pin
assignIoPins
```

**重要：执行时机** assignIoPins 是 placement-aware 的优化方法，不是本课 Floorplan 刚完成时无条件运行的命令。通常要在宏单元 / 标准单元已经放置、具备 placement 信息后再使用。

#### 7.2 Placement 阶段自动分配开关

如果希望在全局 Placement 阶段让 placer 同时执行 I/O Pin 分配，可以使用：

```tcl
# 允许 Global Placement 阶段分配 IO Pins
setPlaceMode -place_global_place_io_pins true
# 如果不希望在 Placement 阶段自动分配，则设置 false
setPlaceMode -place_global_place_io_pins false
```

此开关控制 placer 是否在 placement 阶段内部调用 assignIoPins。是否启用应与项目流程和 IO 约束策略一致。

#### 7.3 Fixed Pin 的注意事项

loadIoFile 会把加载的 I/O Pin placement status 自动设为 fixed。assignIoPins 默认尊重 fixed Pin，只对 placed / unplaced 状态的 Pin 进行分配。

```tcl
# 只对指定 Bus 重新优化，并允许移动 fixed Pin
assignIoPins -pin {addr[*] data_in[*]} -moveFixedPin
```

**风险提醒** -moveFixedPin 会允许工具移动原本 fixed 的 Pin。运行前应确认这是你想要的结果，并先备份当前 IO 文件和设计数据库。不要对全体 Pin 随意使用。

### 八、合法性检查与结果保存

#### 8.1 检查 Pin Assignment

```tcl
# 检查全部 I/O Pins，并输出报告
checkPinAssignment -outFile ../reports/pinLegality.rpt
# 检查指定 Bus / 信号
checkPinAssignment -pin {addr[*] clk rst_n}
```

checkPinAssignment 可检查 Pin 是否贴合 Routing Grid、是否位于允许的 Routing Layer、是否满足用户约束，以及是否存在宽度、深度、间距、重叠等合法性问题。

#### 8.2 自动合法化

```tcl
# 对普通 I/O Pins 进行合法化
legalizePin -pin *
# 需要移动 fixed Pin 时，必须显式确认
# legalizePin -pin * -moveFixedPin
```

legalizePin 可尝试修正重叠或 off-grid 等问题。固定 Pin 默认不会被移动；如果使用 -moveFixedPin，必须确认设计允许其位置变化。

#### 8.3 保存最终成果

```tcl
# 保存 IO 约束文件
saveIoFile ../output/top_io_final.io
# 保存 Floorplan（按当前流程所用命令）
saveFPlan ../output/top_floorplan.fp
# 保存当前设计数据库
saveDesign ../output/top_io_done.enc
```

saveFPlan 和 saveDesign 的具体使用方式需结合当前流程脚本；本课的重点是不要只保存一个文件。最终交付应包含可恢复的数据库和可复用的 IO 约束。

### 九、常见错误与排查

| 现象 | 常见原因 | 排查方法 |
|---|---|---|
| loadIoFile 报端口不存在 | IO 文件中的 Pin 名与当前 top netlist 不一致 | 核对顶层模块名、端口拼写和 Bus 位索引 |
| Pin 加载后位置不对 | edge / offset / 边界与当前 Floorplan 不匹配 | 检查边编号、Die/Core 轮廓和 offset |
| Pin 间距违规 | space 太小或 Pin Width 太大 | 按 PDK 规则增加间距或换边 |
| Pin Layer 不合法 | layer 编号不对应当前 LEF 层 | 查 LEF / 技术库层定义 |
| Bus 顺序反了 | 文件定义顺序与接口约定不同 | 调整 Pin 顺序并重新加载 |
| assignIoPins 没有移动 Pin | Pin 已是 fixed 状态 | 检查 status；必要时对指定 Pin 使用 -moveFixedPin |
| 自动分配结果很差 | 尚未 placement、边长不足或约束冲突 | 检查 placement、Pin density、宏单元位置和约束 |

**排错顺序** 先检查端口名与边界 → 再检查 layer / width / depth / spacing → 再检查 placement status → 最后检查自动分配与合法化报告。

:::lab 上机练一遍
1. 在 Verilog 顶层端口列表中确认全部端口名称、方向和位宽。
2. 创建 top.io，至少为一个边上的 addr[3:0] 定义顺序、layer、width、depth、offset 和 place_status。
3. 在 init_design.tcl 中设置 init_io_file，或在设计载入后使用 loadIoFile 加载 top.io。
4. 在 Layout Window 中检查 Bus 顺序和 Pin 位置。
5. 通过 File → Save → I/O File 或 saveIoFile 保存最终约束。
6. 执行 checkPinAssignment，并阅读 pinLegality.rpt。
7. 说明 assignIoPins 为什么不应该在尚未有 placement 信息时盲目运行。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案 |
|---|---|---|
| 1 | Block-level 信号 Pin 使用 I/O 文件中的哪种结构？ | (iopin ...) |
| 2 | Pin Group 与 Pin Guide 的区别？ | Pin Group 组织成员相邻；Pin Guide 限定允许区域 / 边 / 层 |
| 3 | 不使用 -optimizeOrder 时，Pin Group 的成员顺序怎样？ | 按命令中指定的顺序 |
| 4 | loadIoFile 加载的 I/O Pin 默认是什么状态？ | fixed |
| 5 | assignIoPins 运行前需要什么条件？ | 设计应已有 placement 信息 |
| 6 | IO Pin 合法性检查命令是什么？ | checkPinAssignment |

:::pitfall 把 Pin Group 当成 Pin Guide 用
**现象**：想让某组 Pin 挨在一起，写了个 Guide，结果自动分配后它们散在边上一大片。

**事实**：两者约束强度完全不同。

| | 约束性质 | 工具行为 |
|---|---|---|
| Pin Group | **硬约束** | 必须相邻，做不到就报错 |
| Pin Guide | **软提示** | 尽量靠近，做不到也会摆 |

**后果**：该用 Group 的地方用了 Guide，总线被拆散，走线四散，时序和面积都变差，而你还以为「工具没听我的话」。

**记住**：**总线必须相邻 → Pin Group；只是希望集中 → Pin Guide。**
:::

:::pitfall 以为 offset 的单位是 μm
**现象**：IO 文件里写 `offset 100`，以为从边角偏移 100μm，结果 Pin 挤在最边上。

**事实**：IO 约束文件里 `offset` 和 `space` 的单位通常是 **Track 数**，不是 μm。写 100 表示「跳过 100 个 Track」。

**后果**：单位搞错，Pin 位置全偏，而且看着还挺整齐——因为偏得一致。

**做法**：先确认文件头和项目规范里写的单位，用一两个 Pin 试摆、量一下实际距离再批量。
:::

:::pitfall 加载 IO 文件后没检查就继续
**现象**：`loadIoFile` 跑完，没报错，直接往下做。

**事实**：加载成功只说明**语法对**，不说明**结果对**。可能有三类问题不报错：
1. 某个 port 在网表里不存在（文件是旧版）→ 这条被静默忽略；
2. Pin 叠在一起（overlap）→ 需要跑合法性检查；
3. 某个 Pin 被挤到非法位置（不在 Track 上）→ 要检查。

**做法**：加载后必须跑一次 Pin 合法性检查 + 逐个边看版图，确认 Pin 数量、顺序、位置都对。
:::

:::quiz
IO Assignment File 和 DEF 有什么区别？| IO 文件是给人写、给人改的文本约束（描述「应该摆哪」），DEF 是工具间交换完整设计数据用的。IO 文件轻量、可读、可版本管理；DEF 包含完整物理信息但你不会去手改它。
Pin Group 和 Pin Guide 的约束强度有什么不同？| Pin Group 是硬约束，要求这组 Pin 必须相邻，工具做不到就报错；Pin Guide 只是软提示，给个大致范围，工具可以不完全遵守。总线这种必须挨在一起的要 Group。
为什么总线的 Pin 必须相邻摆放？| 因为总线里的线是一起用的，相邻摆放让它们能并排走线、长度接近、时序一致；散开了就要各自绕远，长度差异大导致 skew，面积也浪费。
block-level module 的 pin 约束为什么不由你自己定？| 因为你的模块要嵌进整个芯片（top），Pin 位置必须和 top 的走线、其他模块对得上。所以由 top 团队统一定好发给你，你只是执行方。
assignIoPins 自动分配时，已经 fixed 的 Pin 会被移动吗？| 不会。fixed 的 Pin 是锁定状态，自动分配会绕开它们，只在剩余空间里摆其他 Pin。这也是为什么摆好的 Pin 要立刻设 fixed。
加载 IO 文件不报错，是否说明 Pin 摆对了？为什么？| 不是。不报错只说明语法正确。可能出现：文件里的 port 在网表里不存在（被静默忽略）、Pin 之间重叠、Pin 位置不在 Track 上——这些都要额外跑合法性检查并在版图上看才能确认。
offset 和 space 的单位通常是什么？| 通常是 Track 数，不是 μm。写 offset 100 表示跳过 100 个 Track。用前要确认项目规范，否则位置会整体偏掉。
:::

:::check
- 能说清 IO Assignment File 与 DEF、Floorplan 文件的区别
- 能读懂约束文件里的 version / iopin / edge / space / layer / width / depth / offset / place_status
- 能说出 Pin Group 与 Pin Guide 的约束强度差异，并判断什么场景用哪个
- 能解释总线 Pin 为什么要相邻
- 能用 assignIoPins 自动分配，并知道 fixed Pin 不受影响
- 加载 IO 文件后能跑合法性检查，并在版图上核对数量、顺序、位置
- 知道 offset / space 的单位通常是 Track 而非 μm
:::

### 十一、本课总结与下一课

- 知道 IO Pin 约束文件能让摆放规则可复用、可版本管理。
- 认识 Block-level (iopin ...) 文件结构和常用字段。
- 理解 Pin Group 与 Pin Guide 的区别。
- 掌握 Bus 顺序的定义、检查和维护。
- 能够在 Innovus 20.10 中加载和保存 IO 文件。
- 理解 assignIoPins 的 placement 依赖、fixed Pin 行为和检查流程。

下一课：Floorplan 第 5 / 10 课时 宏单元（Macro）摆放基础与 SRAM / ROM 位置规划。下一课开始从 IO 规划转入宏单元布局，学习宏单元摆放方向、位置、通道和 Halo。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11, “Generating the I/O Assignment File” 与 “Assigning Module Pins”，约第 155–171 页。用于核对 version=3、(iopin ...) 文件结构、方向别名、space、layer、width、depth、offset 和 place_status。

2. Cadence Innovus User Guide, Product Version 19.11, “Pin Group / Net Group / Pin Guides”，约第 784–786 页。用于核对 createPinGroup、addPinToPinGroup、createPinGuide 及组内顺序规则。

3. Cadence Innovus User Guide, Product Version 19.11, “Assigning I/O Pins / Using assignIoPins / Validating Pin Placement”，约第 798–800 页。用于核对 loadIoFile、assignIoPins、fixed Pin 行为、legalizePin 和 checkPinAssignment。

4. 用户提供的 Innovus 20.10 主界面截图用于标注 File 菜单入口。File → Load → I/O File 与 File → Save → I/O File 的路径依据 User Guide。公开详细命令参考为 19.11 文档，故本课明确标注版本差异；实际 Innovus 20.10 运行前应以本机 help / man 和项目脚本为准。
:::interview 面试题 · IO 约束文件
?IO Assignment File 和 DEF 有什么区别？| IO 文件是给人写、给人改的文本约束，描述「哪个 port 摆在哪条边、什么顺序、多宽」；DEF 是工具之间交换完整物理数据用的。IO 文件轻量可读可版本管理，DEF 包含完整信息但没人会手改它。| 追问：谁提供 IO 文件？答：顶层（top）团队，因为你的模块要嵌进整个芯片，Pin 位置必须和顶层走线对得上。
Pin Group 和 Pin Guide 的约束强度有什么不同？| Pin Group 是硬约束，要求这组 Pin 必须相邻，做不到就报错；Pin Guide 只是软提示，给个大致范围，工具可以不完全遵守。总线这种必须挨在一起的要 Group。| 追问：总线 Pin 为什么必须相邻？答：相邻才能并排走线、长度接近、时序一致；散开要各自绕远，长度差异大导致 skew 变差。
加载 IO 文件不报错，是否说明 Pin 摆对了？| 不是。不报错只说明语法正确。可能出现三类问题被静默忽略：文件里的 port 在网表里不存在、Pin 之间重叠、Pin 位置不在 Track 上。| 追问：怎么验？答：跑 Pin 合法性检查 + 在版图上逐边核对数量、顺序、位置。
IO 文件里 offset 和 space 的单位通常是什么？| 通常是 Track 数，不是 μm。写 offset 100 表示跳过 100 个 Track。用前必须确认项目规范，否则 Pin 位置会整体偏掉。| 追问：怎么快速验证单位？答：先摆一两个 Pin，量一下实际距离再批量。
:::
