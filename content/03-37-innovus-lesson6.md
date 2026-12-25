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

> **一句话说清这一课**：手工摆完 Pin 只是"这次对了"，这一课要让它变成**下次、下个人、下个脚本都能一模一样复现**——靠的就是一份能读能写、能进版本管理的 IO 约束文件。

**打个比方**　上一课是你在墙上**亲手钉插座**，钉得挺准。但一个小区几百户，总不能每户都靠手钉。这一课教你两件事：

1. **把钉法写成图纸**（`top.io` 约束文件）——哪个口在哪条边、什么顺序、多宽多深，白纸黑字记下来；
2. **让工具按图纸自动施工**（`loadIoFile`、`assignIoPins`）——下次开工照着图纸来，不会再钉歪。

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：IO 文件读写。
- 交付：保存/恢复后的 Pin 顺序差异。
- 跟做范围：自动分配使用练习副本进行。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**02 段第 60–73 行**　检查把列表传给 editPin 的两条命令、顺逆时针和指定起点，写出固定 IO 清单。连续两条 pStatus 设置最终留下 placed，在副本中核对这一结果并改成自己项目要求的单一状态。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

:::fig stage3-l6-1.png | 图 6-1 从端口清单、Pin Group、约束文件到加载、检查和复用的完整流程
:::

:::scene 这次手工摆对了，下次读回还能一样吗？
IO 文件把引脚的名字、边、层和位置保存下来。总线里每一位都有身份，核对时必须固定观察方向，否则从另一头读会把顺序看反。
:::

:::goal 导出并重新读入 IO 文件，用三个位号验证总线顺序。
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

上一课我们用 Pin Editor 或 editPin 把端口摆到了指定边。手工操作适合初学和少量 Pin，可工程项目动不动就几十、几百个端口。**每次重开 Innovus 都重新摆一遍**，不仅效率低，还很容易摆出位置和总线顺序不一致。

#### 1.1 IO Pin 约束文件的作用

- 记录 Pin 应该放在哪条边或哪个位置；
- 记录 Pin 使用的金属层、宽度、深度和间距；
- 记录 Bus / Pin 的排列顺序；
- 让团队成员、脚本和后续运行复用同一套约束；
- 把 IO Pin 规划从 GUI 手工操作，变成**可版本管理的文本配置**。

Cadence User Guide 说得很清楚：I/O assignment file 可以用规则描述 I/O pads、module pins 等对象的位置、全局间距、单独间距、offset、skip 等；也可以只给部分规则，让 Innovus 自动完成剩下的。没有指定约束文件时，工具的初始 I/O 分配行为取决于对象类型和流程。

#### 1.2 本课重点：Block-level module pins

本课继续上一课的 Block-level 信号 Pin 场景，比如模块 top 的 clk、rst_n、addr[3:0]、din[3:0]、dout[3:0]。

**非常重要：别混淆两类对象**　Block-level 信号 Pin 用 I/O 文件里的 `(iopin ...)` 结构；Full-chip Pad Ring 里的 Pad Cell 实例用 `(iopad ...)` / pad instance 相关结构。两者都可能出现在 I/O assignment file 体系里，但对象不是一回事——**别把 Pad Cell 的实例清单当成模块信号 Pin 清单**。

### 二、IO Pin 约束文件的结构

#### 2.1 先看文件整体结构

:::fig stage3-l6-2.png | 图 6-2 Block-level module pin 约束文件结构与字段解释
:::

Cadence User Guide 给出的 module pin 示例以 `version = 3` 开头，在 `(iopin ...)` 里按边定义 Pin。下面是一个教学用精简示例，保留了官方文档的主要字段和结构。

#### 2.2 top.io 示例

```text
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
| locals space | 本边 Pin 的默认间距 | Pin 自身也可按规则设置间距 |
| pin name | 逻辑端口名 | 必须与网表端口名一致 |
| layer | Pin 所在金属层编号 | 必须对应真实 LEF / PDK 层 |
| width / depth | Pin 几何尺寸 | 需满足工艺和项目约束 |
| offset | 沿指定边的偏移量 | 不能超出可用边界 |
| place_status | 放置状态 | fixed 会限制后续自动移动 |

**一句话读懂这个文件**：`version = 3` 是格式版本；`(iopin ...)` 是"我要定义信号 Pin"；`top | north | edge num = 0` 是"放在上边"；`locals space = 1.2` 是本边默认间距；每个 `(pin ...)` 描述一个端口——名字、层、宽、深、偏移、是否固定。

**字段单位提醒**　space、width、depth、offset 在该格式示例里以微米（μm）表达。layer 的数值对应当前技术库 / Innovus 的层编号，**别假定所有 40nm PDK 的 M3 都是同一个编号**。

#### 2.3 edge 编号与边方向

I/O 文件可以用 top/north、left/west、right/east、bottom/south 这些方向别名。edge num 用来标识具体边；对于非矩形的 L、T、U 形边界，边编号要遵循 Innovus 对 rectilinear edge 的编号规则，**不能凭屏幕方向猜**。

| 可用方向写法 | 对应边 |
|---|---|
| top / north | 上边 |
| bottom / south | 下边 |
| left / west | 左边 |
| right / east | 右边 |

官方指南对 edge num 的定义以设计边界的起始点和顺时针方向为基础。矩形 Block 的实际边编号，要结合当前设计轮廓和文件格式检查；**拿不准时，先用 Pin Editor 放几个 Pin，再保存 IO File，看看工具生成的文件长什么样**——照葫芦画瓢最稳。

### 三、Pin Group 与 Bus 顺序

#### 3.1 什么是 Pin Group？

Pin Group 就是把一组需要放在一起的 Pin 组成一个组。常见用途是地址总线、数据总线或接口信号组。重点有两个：**让组内成员保持相邻**，并且**可以控制组内顺序和间距**。

:::fig stage3-l6-3.png | 图 6-3 Bus Pin 顺序正确与顺序混乱的对比
:::

#### 3.2 Pin Group 与 Pin Guide 的区别

| 对象 | 主要作用 | 直观理解 |
|---|---|---|
| Pin Group | 把多个 Pin 组合在一起，保持组内相邻；可控制顺序和间距 | 把一组信号绑成一个队列 |
| Pin Guide | 限定 Pin / Pin Group 可放置的区域、边或层 | 告诉队列应该在哪条边 / 哪个区域 |
| Net Group | 把相关 Net 组织成组；用于某些引导式分配 | 按 Net 连接关系组织信号 |

官方指南说明：Pin Group 不一定需要绑定 Pin Guide；没有 Pin Guide 时，分配程序可以把该组放在允许的边上，但组内 Pin 仍然相邻。想进一步限制到指定区域或边，就用 Pin Guide。

#### 3.3 Pin Group 的顺序控制

创建 Pin Group 时，如果不加 `-optimizeOrder`，组内顺序就按命令里写的顺序；加了 `-optimizeOrder`，工具可以在组内优化成员顺序，以改善连线长度等目标。所以**允不允许工具重排，得看接口位序的要求**。

```tcl
# 示例：层次模块 / Partition ALU 的 Pin Group
# 这个例子演示的是模块 Pin Group，不要直接当成普通顶层端口的通用命令

# 顺序固定：按命令行里写的顺序排
createPinGroup pGroup_addr \
    -cell ALU \
    -pin {addr[0] addr[1] addr[2] addr[3]} \
    -spacing 2

# 允许工具在组内优化顺序
createPinGroup pGroup_data \
    -cell ALU \
    -pin {data[0] data[1] data[2] data[3]} \
    -optimizeOrder
```

**本课使用范围**　createPinGroup 的示例针对模块 / Partition Pin Group。普通顶层 IO Pin 要明确指定边、层、offset，还是应该用 I/O 文件、Pin Editor 或 editPin 来定义；**别把层次模块 Pin Group 和顶层 I/O 文件结构混为一谈**。

#### 3.4 Pin Guide 的补充示例

```tcl
# 先创建 Pin Group，再用 Pin Guide 指定允许区域
createPinGroup pGroup_addr \
    -cell ALU \
    -pin {addr[0] addr[1] addr[2] addr[3]} \
    -spacing 2

# 示例坐标为教学示例，实际坐标按模块尺寸规划
createPinGuide \
    -area 678.52 371.25 778.53 787.33 \
    -pinGroup pGroup_addr \
    -cell ALU
```

Pin Guide 可以指定矩形区域或边约束，也可以指定允许的金属层。想控制 Pin 顺序和间距，要先建 Pin Group / Net Group，再关联到 Pin Guide。

### 四、Bus 顺序：为什么要认真规划？

**先看例子**　同一条边从左到右依次是 D0、D1、D2、D3。读回后变成 D0、D2、D1、D3。总数没变，两端也对，只有检查中间位才能发现交叉。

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

不良排序看着也挺整齐（间距均匀、没有交叉），**但它错了三个地方**：

| 问题 | 为什么是问题 |
|---|---|
| **同组信号被打散** | GPIO[3:0] 是同一组，中间插了别的组的信号 |
| **分组边界不清** | 布线时分不清哪几根该一起走 |
| **增加交叉与回绕** | 同组信号要「绕回来」才能并排走，线长和 SI 都变差 |

**顺序对了能带来什么**

| 好处 | 机制 |
|---|---|
| **减少交叉与回绕** | 顺序对了，同组信号天然并排，不用绕 |
| **便于长度匹配** | 总线要等长，连续摆放才好做 |
| **降低串扰** | 同组信号一起走，不会夹在无关信号中间被干扰 |
| **简化封装映射** | pad 顺序和 package pin 顺序一致，bond wire 不交叉 |
| **提升可读性与可维护性** | 三个月后你还能看懂谁跟谁一组 |

**四个检查项**（排完顺序过一遍）

```text
□ 是否连续？           —— 同组信号中间没被别的信号插队
□ 是否成对？           —— 差分对（DQS/DQS#、CLK/CLK#）相邻
□ 是否按 byte lane？   —— DDR 类按字节组织
□ 是否有足够的 P/G 间隔？ —— 每 N 个信号插入一对电源地
```

#### 4.2 以 addr[3:0] 为例

假设一个模块有 addr[3:0] 地址总线。团队约定从左到右依次为 addr[0]、addr[1]、addr[2]、addr[3]。那么在 IO 文件或 Pin Editor 里就按同样顺序定义。

| 序号 | 端口名 | 规划顺序 | 说明 |
|---|---|---|---|
| 1 | addr[0] | 最左 | 最低位 |
| 2 | addr[1] | 左中 | 第二位 |
| 3 | addr[2] | 右中 | 第三位 |
| 4 | addr[3] | 最右 | 最高位 |

实际项目也可能用 MSB 到 LSB 的顺序，或者按上层模块的连接关系安排。**重点不是一定从 [0] 排到 [3]，而是必须和项目接口约定一致。**

**为什么「必须与约定一致」不是形式主义**　如果 IO 文件写成 [3]→[0]，而 PCB 那边按 [0]→[3] 布局，**板子上位序就反了**——调试时发现某个地址信号接错，问题不在芯片，而在顺序约定。

#### 4.3 Bus 顺序检查原则

- 网表端口名必须完全匹配，包括大小写、括号和位索引；
- Pin List / IO 文件里定义的顺序要和接口约定一致；
- 如果一个总线拆成独立的 bit pin，要检查每一位都存在、没有漏位；
- 没确认接口要求之前，**不要启用 `-optimizeOrder`**；
- 最后一定要在 Layout Window 里放大检查，**不能只相信脚本执行成功**。

### 五、Innovus 20.10：加载和保存 IO 文件

#### 5.1 操作前提

先确认设计数据库已经载入，并且基本 Floorplan 已经做完。示例里的 Innovus 20.10 截图曾显示 Not in Memory；如果你现在还是这个状态，先恢复或导入数据库，再执行 Load / Save IO File。

**操作前提**　别在空白数据库状态下加载项目 IO 约束。先确认当前设计是正确的 top module，而且 Floorplan 边界已经存在。

#### 5.2 在真实界面中找到 File 菜单

:::fig stage3-l6-4.png | 图 6-5 Innovus 20.10 实际主界面，红框标出 File 菜单入口
:::

示例主界面里，File 菜单位于最左上角。点 File，在下拉菜单里找 Load 和 Save 子菜单。下图是菜单路径示意，不是软件实际弹出菜单截图。

:::fig stage3-l6-5.png | 图 6-6 File → Load / Save → I/O File 操作路径示意
:::

#### 5.3 加载 IO 文件

- 点左上角 File；
- 选 Load；
- 选 I/O File；
- 在文件选择窗口里找到项目的 top.io；
- 点 Open / OK，等 Innovus 读完文件；
- 回到 Layout Window，按 `f` 适应窗口，检查 Pin 是不是出现在预期边界上。

```tcl
# 命令行加载方式（Legacy Tcl）：读入 IO 约束文件
loadIoFile ../input/constraint/top.io
```

#### 5.4 保存 IO 文件

- 确认当前 Pin 位置已经检查通过；
- 点 File → Save → I/O File；
- 选输出目录，比如 output/；
- 文件名填 top_io_final.io；
- 点 Save；
- 重新加载保存的文件，验证位置和顺序能不能复现。

```tcl
# 命令行保存方式（Legacy Tcl）：把当前 IO 分布导出，方便下次复建
saveIoFile ../output/top_io_final.io
```

**保存的内容不同**　`saveIoFile` 存的是 I/O assignment 文件；`saveDesign` / `saveFPlan` 存的是设计数据库或 Floorplan 数据。三者作用不同。正式项目建议**同时保存**数据库、Floorplan 文件和 IO 约束文件。

### 六、在 init_design 脚本中自动加载

如果每次启动项目都要用同一份 IO 约束，可以在初始化脚本里设置 `init_io_file`，再执行 `init_design`。Cadence User Guide 把 `init_io_file` 列为 `init_design` 的全局初始化变量。

```tcl
# init_design.tcl 示例：把导入需要的东西一次配齐
set init_verilog      {../input/netlist/top.v}
set init_top_cell     {top}
set init_lef_file     {../input/lef/tech.lef ../input/lef/stdcells.lef}
set init_mmmc_file    {../mmmc/viewDefinition.tcl}
set init_io_file      {../input/constraint/top.io} ;# 指定 IO Pin 约束文件

init_design ;# 从网表、库和约束初始化设计
```

如果设计已经初始化、网表也已经读入，也可以在当前会话里用 `loadIoFile` 加载约束文件。**两种方式分别对应初始化阶段和设计载入后的调整阶段。**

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

建议把输入约束和最终输出分开存，**别直接覆盖原始文件**。文件名里可以带版本或日期，方便回溯。

### 七、自动化分配：assignIoPins

:::fig stage3-l6-6.png | 图 6-7 规则文件驱动的初始放置，与 Placement-aware 自动优化的区别
:::

#### 7.1 assignIoPins 是什么？

`assignIoPins` 根据设计里的放置（placement）信息来分配或优化 I/O Pin。Cadence User Guide 指出，跑这个命令之前设计必须已经有放置结果；它支持 rectilinear 设计、非均匀轨道和用户约束。

```tcl
# 根据当前 placement 信息，自动分配 / 优化 IO Pin
assignIoPins
```

**重要：执行时机**　assignIoPins 是 placement-aware 的优化方法，**不是 Floorplan 刚做完就能无条件跑的**。通常要等宏单元 / 标准单元已经放置、有了 placement 信息之后再用。

#### 7.2 Placement 阶段自动分配开关

如果希望全局 Placement 阶段让 placer 顺手把 I/O Pin 也分配了，可以用这个开关：

```tcl
# 允许 Global Placement 阶段分配 IO Pins
setPlaceMode -place_global_place_io_pins true

# 不希望 Placement 阶段自动分配就设 false
setPlaceMode -place_global_place_io_pins false
```

这个开关控制 placer 在 placement 阶段内部要不要调用 assignIoPins。用不用，得和项目流程、IO 约束策略保持一致。

#### 7.3 Fixed Pin 的注意事项

`loadIoFile` 会把加载进来的 I/O Pin placement status 自动设成 fixed。`assignIoPins` 默认尊重 fixed Pin，只对 placed / unplaced 状态的 Pin 做分配。

```tcl
# 只对指定 Bus 重新优化，并允许移动 fixed Pin
assignIoPins -pin {addr[*] data_in[*]} -moveFixedPin
```

**风险提醒**　`-moveFixedPin` 会允许工具移动原本 fixed 的 Pin。跑之前先确认这真是你要的结果，并且先备份当前 IO 文件和设计数据库。**别对全体 Pin 随便用。**

### 八、合法性检查与结果保存

**跟做提示**　导出前抄下首位、中间位、末位的坐标和层。在副本中重新读入后按相同坐标方向排序。若只有中间位跳号，先查位名排序和文件中的分组。

#### 8.1 检查 Pin Assignment

```tcl
# 检查全部 I/O Pins，把报告输出到文件
checkPinAssignment -outFile ../reports/pinLegality.rpt

# 只检查指定的 Bus / 信号
checkPinAssignment -pin {addr[*] clk rst_n}
```

`checkPinAssignment` 会检查 Pin 是不是贴合 Routing Grid、在不在允许的 Routing Layer、满不满足用户约束，以及有没有宽度、深度、间距、重叠这些合法性问题。

#### 8.2 自动合法化

```tcl
# 对普通 I/O Pins 做合法化
legalizePin -pin *

# 需要移动 fixed Pin 时，必须显式确认后再用
# legalizePin -pin * -moveFixedPin
```

`legalizePin` 会尝试修重叠、off-grid 这类问题。固定 Pin 默认不会被移动；如果用 `-moveFixedPin`，一定要先确认设计允许它位置变化。

#### 8.3 保存最终成果

```tcl
# 保存 IO 约束文件
saveIoFile ../output/top_io_final.io

# 保存 Floorplan（按当前流程所用命令）
saveFPlan ../output/top_floorplan.fp

# 保存当前设计数据库
saveDesign ../output/top_io_done.enc
```

`saveFPlan` 和 `saveDesign` 的具体用法要结合当前流程脚本；**本课的重点是别只保存一个文件**。最终交付应该既有可恢复的数据库，又有可复用的 IO 约束。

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

**排错顺序**　先查端口名与边界 → 再查 layer / width / depth / spacing → 再查 placement status → 最后看自动分配与合法化报告。

**实机对照 ·** 在同一个 Pin Editor 中对照导入前后的第一个、最后一个总线位。记录错位的对象，回查文件顺序。

:::fig innovus-l05-pin-editor-real.png | 真实 Innovus Pin Editor，用于核对顶层 IO。①选择目标端口。②核对信号层与边界。③查看 Snap，对改动后的实际位置重新检查。
18,52
81,18
64,76
:::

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

:::pitfall 没确认 offset / space 的单位就直接写数
**现象**：IO 文件里写 `offset 100`，以为是从边角偏移 100 μm，结果 Pin 挤在最边上（或者位置全偏）。

**事实**：不同格式、不同流程里 `offset` 和 `space` 的单位可能不一样——本课示例格式按 μm 写；有的流程或命令按 Track 数算。**不确认单位就写数，位置一定偏**，而且往往偏得很整齐，一眼看不出问题。

**后果**：单位搞错，整排 Pin 位置全错，还得回头重来。

**做法**：先确认文件头和项目规范里写的单位，用一两个 Pin 试摆、量一下实际距离，再批量写。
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
文件按名字排成 D1、D10、D2，哪里出了问题？|这是按字符顺序排的。提取数字位号按数值排序，再依接口约定决定递增或递减，最后核对版图坐标。
为什么不能每次重开 Innovus 都用 Pin Editor 重摆一遍？|手工操作不可复现、容易摆错顺序，也没法版本管理。IO 约束文件能把规则固定下来，让脚本、同事和后续运行复用。
(iopin ...) 和 (iopad ...) 有什么区别？|iopin 描述 Block-level 模块信号 Pin；iopad 描述 Full-chip Pad Ring 里的 Pad Cell 实例。对象不同，不能混用清单。
Pin Group 和 Pin Guide 的约束强度有什么不同？|Pin Group 是硬约束，组内 Pin 必须相邻；Pin Guide 是软提示，只限定大致区域/边/层，做不到也会摆。
loadIoFile 之后为什么还要跑 checkPinAssignment？|加载成功只说明语法对。不存在的端口会被静默忽略，还可能有重叠、不在轨道上等问题，必须检查并看版图。
assignIoPins 什么时候不能跑？|-moveFixedPin 会移动原本固定的 Pin，必须显式确认并先备份；没有 placement 信息时也不要盲目跑。
:::

:::check
- 能说清 IO Assignment File 与 DEF、Floorplan 文件的区别
- 能读懂约束文件里的 version / iopin / edge / space / layer / width / depth / offset / place_status
- 能说出 Pin Group 与 Pin Guide 的约束强度差异，并判断什么场景用哪个
- 能解释总线 Pin 为什么要相邻
- 能用 assignIoPins 自动分配，并知道 fixed Pin 不受影响
- 加载 IO 文件后能跑合法性检查，并在版图上核对数量、顺序、位置
- 知道 offset / space 的单位要先确认，不能想当然
:::
