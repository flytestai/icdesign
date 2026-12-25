---
id: 03-33-innovus-lesson2
no: 34
stage: 3
title: 第 2 课时｜设计导入与数据库初始化
en: Lesson 2: Import Design
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 导入设计后，从 D 脚追到实例、网络和版图位置。用 get_cells、dbGet 与 get_db 核实对象数、层表和真实属性。
---

## 第 2 课时｜设计导入与数据库初始化 {#l2}

> **一句话说清这一课**：把前端交付的网表、库和约束"搬进" Innovus，并用三样东西核对——顶层名对不对、对象数量对不对、时序视图有没有建起来。

**打个比方**　上一课只是把"工地"打开。这一课是**把材料清单和图纸送进场，并登记入库**：

- 网表（Verilog）是**接线清单**：谁和谁要连；
- 物理库（LEF）是**户型图**：每个单元多大、引脚在哪；
- 时序库（LIB）是**说明书**：每个单元跑一次要多久；
- 约束（SDC）是**工期表**：几点前必须送到；
- MMMC 是**总调度**：告诉工具"用哪套库、哪套约束、按哪种工况来算"。

材料送齐、登记正确，后面的 Floorplan、Placement 才有意义。**导入没导对，后面全是白干**。

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：导入与恢复。
- 交付：l02_init.enc、顶层/对象数、视图与导入日志。
- 跟做范围：GUI 或 Tcl 任选一条主走法，再核对另一条。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**01 段第 15–36 行**　把 init_top_cell、init_verilog、init_lef_file、init_mmmc_file 对到导入窗口；init_design 后回读端口、未解析引用和活动 View。原稿保存被注释，试验先写入独立目录并恢复，再交到 Floorplan。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-import)
:::

#### 一、导入流程总览

:::scene 网表里有一个门，为什么工具还不知道它有多大？
网表写谁连谁，工艺 LEF 描述布线层，单元 LEF 给尺寸和引脚位置。时序库告诉你信号走多久，SDC 写时间要求，MMMC 把不同工作模式和环境组合成分析视图。
:::

:::goal 导入设计后，用顶层名、单元和时序视图三项核对结果。
:::

**这一课到底在做什么**　把前端综合出来的门级网表、物理库、时序库和时序约束交给 Innovus，建起设计数据库，再确认它真的加载正常。

整个过程可以记成**四步**：

1. **读网表**：知道设计里有哪些单元、它们怎么连；
2. **读物理库**：知道每个单元多大、引脚在哪、能占哪层金属；
3. **读时序库和约束**：知道每个单元跑多快、时钟和路径有什么要求；
4. **建数据库**：把上面这些组装成一个可以查询、可以保存的设计对象。

:::fig stage3-l123-6.png | 图 2-1  设计导入与数据库初始化流程
:::

#### 二、准备设计文件

**先看例子**　假设网表用了一个 SRAM。能找到这个名字却看不到外形，先查宏的 LEF 是否读入、名字是否一致。有外形却查不到读出延迟，再查当前视图用的时序库。两类缺失要分开找。

**2.1 项目文件目录示例**

```text
40nm_project/
├── input/
│   ├── netlist/
│   │   └── top.v
│   ├── lef/
│   │   ├── tech.lef
│   │   ├── stdcells.lef
│   │   └── macros.lef
│   ├── lib/
│   │   ├── slow.lib
│   │   └── fast.lib
│   └── sdc/
│       └── top.sdc
├── mmmc/
│   └── viewDefinition.tcl
├── scripts/
│   └── init_design.tcl
├── run/
└── output/
```

这是教学目录，实际项目目录可能不同。

**2.2 输入文件说明**

| 文件 | 是否需要 | 用途 | 大白话 |
|---|---|---|---|
| top.v | 必须 | 综合后的门级网表 | 接线清单 |
| tech.lef | 必须 | 工艺层、Via、布线规则 | 工地规则：有几层金属、线能多细 |
| stdcells.lef | 必须 | 标准单元物理信息 | 普通家具的尺寸和接口 |
| macros.lef | 有宏时需要 | SRAM、ROM 等宏单元物理信息 | 大件家具的尺寸和接口 |
| slow.lib | 时序分析需要 | 慢角时序库 | 慢工况下每个单元要多久 |
| fast.lib | 按分析要求 | 快角时序库 | 快工况下每个单元要多久 |
| top.sdc | 时序分析需要 | 时序约束 | 工期表：时钟多快、端口延迟多少 |
| viewDefinition.tcl | 时序分析需要 | MMMC 配置 | 总调度：用哪套库、哪套约束 |
| top.io | 可选 | IO 管脚排列信息 | 引脚摆在哪条边、什么顺序 |
| CPF | 低功耗设计需要时 | 电源域配置 | 多电源域怎么划分 |

**特别注意**　`.lib` 和 `.sdc` 通常不是直接填在 LEF 栏里，而是通过 MMMC 配置文件关联进来。MMMC 把 Library Set、RC Corner、Delay Corner、Constraint Mode 和 Analysis View 组织在一起。

**导入以后，报告里的名字怎么对应到版图？**

一行 `mcore0/a0/r_reg_pwd/DFF/D` 看起来像文件路径。其实可以拆开看：最后的 `D` 是数据输入脚，去掉末尾的 `/D` 就是寄存器实例名。这个层次里叫 `DFF` 的实例，实际引用的库单元可能叫 `DFF_X1`。**先分清要找的是哪一个对象，命令就好选了。**

| 想问什么 | 设计对象 | 举例 | 常用查询 |
|---|---|---|---|
| 信号从哪里进出当前设计 | Port，顶层端口 | clk_in | get_ports |
| 哪一个具体器件 | Instance，实例 | mcore0/a0/r_reg_pwd/DFF | get_cells |
| 器件的哪一个接线脚 | Pin，实例引脚 | …/DFF/D | get_pins |
| 哪条连接把引脚串在一起 | Net，网络 | clk2x | get_nets |
| 这个实例用的是什么型号 | Library cell，库单元 | DFF_X1 | 查实例的 .base_cell.name |

**读图方法**　先在下图切到"引脚"，再切到"技术层"。Legacy 数据库常从 `top` 看当前设计，从 `head` 看技术与库信息。图中分开画出两个常用查询入口，实际在 Shell 中可以直接从 `top.insts` 开始。点号表示沿着对象关系再走一步。

:::querylab objects
查实例脚走 top → insts → instTerms，查线网走 top → nets，查库和层表分别看 head.libCells、head.layers。
:::

**先查，再选，最后验证。** `get_cells` 把结果交给脚本，`selectInst` 或 `select_obj` 让你在界面上看到对象。版图上亮了一大片时，先核对返回数量和对象类型。如果设计刚导入、还没有布局坐标，先用 Design Browser 核对名字与连接；等载入已布局的数据库再看位置。

#### 三、启动 Innovus 并打开 Import Design

**3.1 进入项目运行目录**

```tcl
# 切换到项目的 run 目录（换成你自己的实际路径）
cd /your/project/path/40nm_project/run

# 确认当前所在目录，防止在错误位置启动
pwd

# 看看目录里有什么
ls
```

**3.2 启动软件**

```shell
# 启动 Innovus（默认日志名为 innovus.log）
innovus
```

用户实际环境为 Cadence Innovus 20.10。启动命令和 UI 模式可能由实验室环境脚本封装。

**3.3 找到 Import Design 菜单**

常见 GUI 操作路径：**File → Import Design...**。点 File 菜单，在下拉菜单里找到 Import Design...，点击后等待导入窗口弹出。菜单位置以 Innovus 20.10 本机实际界面为准。

:::fig stage3-l123-7.png | 图 2-2  学习者提供的 Innovus 20.10 主界面；顶部可见 File、Floorplan、Power、Place、Clock、Route 等菜单
:::

:::fig stage3-l123-8.png | 图 2-3  学习者实际主界面标注：① Floorplan 菜单入口；② Layout Window；③ All Colors / 图层控制；④ Not in Memory 状态
:::

**界面状态说明**　学习者提供的主界面截图底部显示 Not in Memory，表示该会话当时没有设计数据库载入内存。所以这张图用来认识菜单和界面区域，不代表设计已经导入成功。

:::term get_db | 查数据库
Innovus 查询设计数据库的统一入口，配合 `set_db` 做修改。核心是「先拿对象，再点属性」：`get_db insts *mem*` 拿对象、`get_db $obj .name` 取属性。查询实例列表时用 llength、lindex 或 foreach 处理。get_cells 的时序集合用 sizeof_collection 计数。
:::

:::term DBU | Database Unit 数据库单位
版图坐标的最小分辨率（如 1 DBU = 0.001 μm）。所有几何都对齐到整数 DBU。用 `get_db -dbu` 拿到整数坐标，做精确对齐比较时不会踩浮点误差。
:::

:::term bbox | Bounding Box 边界框
用四个数描述一个矩形：左下角 x,y 和右上角 x,y。get_db 里可以用 `.bbox.ll.x` 直接取左下角 X，不用自己拆列表。
:::

:::term Tech LEF | Technology LEF
描述**工艺层面**的信息：有几层金属、每层的线宽/间距/电阻、有哪些 Via 类型、Site 怎么定义。它是全设计共用的，**必须先读**。
:::

:::term Cell LEF | Cell Library LEF
描述**单元**层面：每个标准单元/macro 长多宽、引脚在哪、哪块是禁止布线的 OBS。它依赖 Tech LEF 定义的层，**必须后读**。
:::

:::term MMMC | Multi-Mode Multi-Corner
多模式多角（corner）配置。一个设计要同时在多个条件下签核：慢速角查 setup、快速角查 hold、不同电压温度组合。MMMC 文件把这些 view 组织起来，告诉工具「用哪套库、哪套约束、检查什么」。
:::

#### 四、Design Import 窗口字段说明

以下字段图是根据本课导入步骤制作的教学字段示意图，不是实际软件截图。不同 Innovus 20.10 安装配置中的窗口布局可能略有差异。

:::fig stage3-l123-9.png | 图 2-4  Design Import 字段位置教学示意（非真实软件截图）
:::

**4.1 Netlist：导入 Verilog 网表**

- 在 Netlist 区域选择 Verilog。
- 点击 Files 右侧的 `...` 按钮。
- 找到综合输出的门级网表，例如 `../input/netlist/top.v`。
- 确认文件路径；如果网表由多个文件组成，要把相关 Verilog 文件**全部加入**，不能漏掉子模块定义。

**4.2 Top Cell：设置顶层模块**

Top Cell 是顶层模块名称。假设 Verilog 文件里写的是 `module top(...)`，那 Top Cell 就填 `top`。**它是模块名，不一定等于文件名。**

```verilog
// 一个最简单的顶层模块：模块名叫 top，有 3 个输入、1 个输出
module top(
    input clk,      // 时钟输入
    input rst_n,    // 低有效复位
    input din,      // 数据输入
    output dout     // 数据输出
);
// 此处省略模块内部的具体逻辑
endmodule
```

| 选项 | 作用 | 什么时候选 |
|---|---|---|
| Auto Assign | 自动识别顶层模块 | 网表里只有一个候选顶层时 |
| By User | 手动指定顶层模块名称 | 有多个模块可能成为顶层时，手动填更稳 |

如果网表中只有一个顶层设计，可以选择 Auto Assign；如果有多个模块可能成为顶层，建议选 By User 并手动填写准确名称。

**4.3 Technology / Physical Libraries：导入 LEF**

选择 LEF Files，点击右侧 `...`，按项目实际文件添加。教学示例的导入顺序如下：

| 顺序 | 文件 | 作用 |
|---|---|---|
| 1 | tech.lef | 定义工艺层、Via、制造网格等技术信息 |
| 2 | stdcells.lef | 定义标准单元物理尺寸、Pin 和 OBS |
| 3 | macros.lef | 有 SRAM、ROM 等宏单元时加入对应 LEF |

**顺序口诀：先规则（tech），再普通家具（stdcells），最后大件家具（macros）。** 具体文件名按项目实际库文件为准。

**4.4 Floorplan：IO Assignment File**

IO Assignment File 用来指定 IO 管脚排列文件，例如 `../input/constraint/top.io`。它可能描述输入输出端口的位置、所在芯片边、排列顺序及部分物理约束。项目提供了 `.io` 文件就在这里选；没有的话可以留空，后面再做 IO Pin Placement。**注意：不要把 SDC 文件填在这里。**

**4.5 Power：设置电源网络**

| 字段 | 含义 | 教学示例 |
|---|---|---|
| Power Nets | 电源网络 | VDD |
| Ground Nets | 地网络 | VSS |
| CPF File | 低功耗配置文件 | design.cpf |

VDD、VSS 只是示例名称。实际项目可能用 VDDC、VSSC、VDD1 等不同名字，**必须和项目网表、库及电源配置保持一致**。项目没用 CPF 就不要随意填写。

**4.6 Analysis Configuration：导入 MMMC 文件**

找到 MMMC View Definition File，填写项目提供的 MMMC 配置文件，例如 `../mmmc/viewDefinition.tcl`。

:::fig stage3-l123-10.png | 图 2-5  MMMC 配置关系示意
:::

| MMMC 对象 | 需要认识的内容 |
|---|---|
| Library Sets | 时序库集合，例如 slow、fast |
| RC Corners | RC 寄生参数工艺角，例如 rc_best、rc_worst |
| Delay Corners | 时序分析角 |
| Constraint Modes | 时序约束模式，例如 functional、scan |
| Analysis Views | 综合分析视图，例如 setup、hold |

检查是否成功读取 LIB、SDC、RC Corner，并确认存在有效的 Setup View 和对应的 Hold View。项目已经提供完整 MMMC 文件时，通常不需要在 Browser 里重新创建全部配置，只需检查配置对不对。

#### 五、正式导入设计

回到 Design Import 窗口，确认这几项都没问题后，点 **OK**：

1. Verilog 文件路径；
2. Top Cell；
3. LEF 文件及顺序（tech 在前）；
4. 电源与地网络名称；
5. MMMC 配置文件。

**GUI 和 Tcl 两种入口的区别**　通过 GUI 点 OK，会启动导入与初始化过程，不需要在同一流程里再执行一次 `init_design`；如果用 Tcl 脚本方式导入，就要在脚本里执行 `init_design`。

#### 六、导入完成后检查设计

**跟做提示**　从导入日志抄下顶层名。挑一个实例查它引用的库单元，再查活动视图。保存后重新打开，逐项对照。若顶层名已不一致，先检查恢复的文件，再查库。

**6.1 查看主界面**

导入成功后，Design Import 窗口关闭，设计显示在 Innovus 主窗口。若设计还没做 Floorplan，Layout Window 里可能东西很少——**别期待立刻出现完整的布局布线**。

**6.2 让设计适应窗口**

- 在 Layout Window 里点一下，让它获得焦点；
- 按键盘 `f`，执行 Fit Design，让设计适应当前窗口。

**6.3 打开 Design Browser 并展开对象**

```text
Tools → Design Browser
```

在 Design Browser 里查看 Ports、Nets、StdCells 等设计对象，展开节点看对象列表。

**6.4 用一个 DFF 把常用命令串起来**

第一次上机，做完下面前三步就够了。后面查层表和属性的写法，可以等看 Floorplan、Placement 报告时回来查。示例名沿用训练笔记，`leon` 或其他网表的层次会不同——**先在 Design Browser 找到真实名字，再替换代码里的样例。**

**第一步 · 拿着报告里的 D 脚，找出所属实例和连线**

把 `get_pins` 理解成"查接线脚"，把 `-of_objects` 理解成"跟这些对象有关的"。下面沿同一个 D 脚，分别查它属于哪个器件、接在哪条网上。选择设计中确实接了线的普通叶子寄存器 D 脚。

```tcl
# 从报告里抄一个完整的 D 脚名，先确认它唯一，再反查实例和网络
set pin_name {mcore0/a0/r_reg_pwd/DFF/D} ;# 换成当前报告里一个完整的 D 脚名
set pin [get_pins $pin_name] ;# 取回引脚集合，先不改变版图选择
if {[sizeof_collection $pin] != 1} {error "需要唯一的 D 脚"} ;# 空集或多匹配都停下查名字
set owner [get_cells -of_objects $pin] ;# 从引脚反查所属实例
set wire [get_nets -of_objects $pin] ;# 从同一个引脚反查所接网络
puts [get_object_name $owner] ;# 本例预期为 mcore0/a0/r_reg_pwd/DFF
if {[sizeof_collection $wire] > 0} {puts [get_object_name $wire]} ;# 只在有连接时显示网名
puts [sizeof_collection $wire] ;# 普通已连接叶子脚通常对应一条网，异常先核对连接与层次
```

**自己试一次**　把第一行换成 `proc0/cmem0/dtags0/u0/id0/CK2`。如果这个脚存在，先预判所属实例是 `proc0/cmem0/dtags0/u0/id0`，再看工具回显。脚名里带 CK 只是线索，是不是时钟脚还要看库定义和时钟报告。

**第二步 · 从找一个改为找一批，再剔除已经检查过的对象**

| 模式 | 能匹配 | 不能匹配 | 原因 |
|---|---|---|---|
| U_* | U_、U_A、U_12_reg | X_U_A | 前缀固定，星号允许零个或多个字符 |
| *FF* | DFF、FF2 | ff2 | 两侧任意，示例按大小写匹配 |
| U_??_reg | U_09_reg、U_AB_reg | U_9_reg、U_100_reg | 两个问号正好占两个字符 |

```tcl
# 先按名字找一批候选，再用差集剔除已检查的，最后抽查名字
set top_cells [get_cells *] ;# 搜索当前作用域，不能据此断言已查遍所有层次
set by_prefix [get_cells -hierarchical {U_*}] ;# 递归按实例名找 U_ 开头的候选
set by_name [get_cells -hierarchical {*FF*}] ;# 只搜名字，不保证都是寄存器
set pair [get_cells -hierarchical {U_??_reg}] ;# 在同一命名规则下缩小到两字符编号
puts [sizeof_collection $by_prefix] ;# 数候选实例，不要用 llength 数集合句柄
set pending [remove_from_collection $by_prefix $pair] ;# 取得差集，原集合和网表都保留
puts [sizeof_collection $pending] ;# 若原来有 10 个且恰好排除 3 个，预期剩 7 个
puts [lrange [get_object_name $pair] 0 4] ;# 小集合转名称后取前五个做抽查
set clocks [get_ports {clk*}] ;# 只按名字查顶层端口，不能据此认定所有时钟
set clk_net [get_nets {clk2x}] ;# 查当前作用域里指定的网络
```

`-hierarchical` 有的版本写成 `-hier`。先检查本机帮助对层次匹配和完整路径的说明。已知完整路径时优先直接查询。想按属性筛选用 `-filter`，笔记里写的 `-filler ""` 不能表达这个意思。也别拿实例名里的 FF 代替库单元类型。要查 Filler，先查项目填充单元清单与本版属性。

```tcl
# 只保留叶子实例（去掉层次容器），注意结果里仍可能有宏或物理单元
set leaves [get_cells -hierarchical * -filter {is_hierarchical == false}] ;# 若本版本支持该属性，筛掉层次容器
puts [sizeof_collection $leaves] ;# 统计叶子实例，结果仍可能包含宏或物理单元
```

**第三步 · 在版图上选中，回读检查选对了没有**

下表每行是独立动作。Legacy 与 Stylus Common UI 的命令名称、可接受参数会有区别，按当前会话选一套。单独验证时先清空上一次选择，避免把两次结果一起读出。下列操作只用于查询和选中，不移动单元。

| 要在 GUI 看什么 | Legacy 命令 | 要核对的现象 |
|---|---|---|
| 网络 | `selectNet clk2x` | 查看该网的连接对象，布线前可能只有连接提示 |
| 输入脚 | `selectPin mcore0/mctrl0/r_reg_ramoen_3/DFF/D` | 放大到引脚级，核对末尾 /D |
| 单个实例 | `selectInst mcore0/a0/r_reg_pwd/DFF` | 属性窗口 Name 与报告里的实例名一致 |
| 一个层次的成员 | `selectModule mcore0/a0` | 观察该层次成员是否分散，先确认层次仍保留 |

```tcl
# Legacy：确认实例唯一后选中，再回读选中对象的名字
set hit [get_cells {mcore0/a0/r_reg_pwd/DFF}] ;# 重新定位唯一实例
if {[sizeof_collection $hit] != 1} {error "请缩小或修正实例名"} ;# 必须只找到一个
set exact_name [get_object_name $hit] ;# 从集合里读出实例名
selectInst $exact_name ;# Legacy 按名字选中，避免把集合句柄当名字传入
puts [dbGet selected.name] ;# 对照高亮对象和完整实例名，留意旧选择
```

在 Common UI 里可以把查询到的数据库对象直接交给 `select_obj`。下面是独立练习。若上一段工具只支持 Legacy，就在该会话保留上一段结果。

```tcl
# Common UI：取数据库对象列表，选中后读出库单元型号
set matches [get_db insts {mcore0/a0/r_reg_pwd/DFF}] ;# 用完整实例名查数据库对象列表
if {[llength $matches] != 1} {error "请在 Design Browser 核对实例名"} ;# 检查数据库列表长度
set inst [lindex $matches 0] ;# 拿到单个实例，供后面的属性练习使用
select_obj $inst ;# 在 GUI 选中当前实例
puts [get_db $inst .base_cell.name] ;# 读出这个实例实际引用的库单元型号
puts [get_db selected .name] ;# 回读选中对象名称，核对选择范围
# get_db selected .* ;# 需要排查属性时再对单个选中对象展开，结果可能很长
```

**三种返回值怎么处理？**　`get_cells` 等返回时序集合，用 `sizeof_collection` 计数；`get_object_name` 用来取名字，适合输出和传给按名称选择的命令；Common UI 的 `get_db insts` 通常返回 Tcl 对象列表，用 `llength` 和 `lindex`。**不要根据终端打印出的样子猜类型。**

**第四步 · Legacy 里查工艺层，先筛类型再计数**

`head.layers.name` 给的是层名，不会直接告诉你可以给普通信号用几层。假设屏幕上只有 M1、VIA1、M2，总共三项，布线金属只有两层。如果项目又把 M2 保留给特殊用途，普通信号实际可用的范围还会更小。

```tcl
# 先看有哪些层，再按 routing 类型筛出布线层并逐层查看
puts [dbGet head.layers.name] ;# 先查看技术数据库里有哪些层
set metals [dbGet -e -p head.layers.type routing] ;# 按类型筛出布线层，回到层对象并排除空指针
puts [llength $metals] ;# 数布线层对象，留意项目可用层范围还要另查
foreach layer $metals { ;# 每次只处理一个层，避免宽度和层名对错行
    puts [dbGet $layer.name] ;# 先打印层名
    puts [dbGet $layer.?] ;# 查看当前版本下可用的属性，再决定查哪一项
} ;# 层表检查结束
```

| 笔记中的查询 | 想查的含义 | 如何避免读错 |
|---|---|---|
| `dbGet head.layers.width` | 层的标称线宽 | 不等于 minWidth，也不代表选中线段的实际宽度 |
| `dbGet head.layers.maxWidth` | 层级最大宽度限制 | 未定义、缺失或特殊返回值先查技术文件 |
| `dbGet head.layers.minSpacing` | 基本最小间距 | 宽线、长平行段、端部可能有更严格的条件 |

先确认上表属性在这一版的层对象里存在。下例逐层带名字打印，查不到时保留提示。默认输出的单位要与数据库设置核对。布线层数、设计允许的上下限、特定网络的布线规则是三个问题。

```tcl
# 逐层打印线宽、最大宽度、最小间距，查不到就显示提示而不是 0
foreach layer $metals { ;# 沿用上一步得到的布线层对象列表
    set layer_name [dbGet $layer.name] ;# 先保存正在查询的层名
    foreach attr {width maxWidth minSpacing} { ;# 逐项查笔记里的属性
        if {[catch {dbGet ${layer}.$attr} value]} {set value "查询失败，请查属性表"} ;# 捕获 Tcl 错误，绝不用零填空
        puts [list $layer_name $attr $value] ;# 打印层名、属性名和实际返回值
    } ;# 查完这一层的三个属性
} ;# 逐层输出完毕
```

**第五步 · Common UI 里查位置、库型号和端口**

先看 `get_db insts`、`get_db nets` 两类对象的数量，再把范围收窄到一个实例。`.*` 适合第一次认识对象，日常脚本只取要用的属性。下例与上面的 Legacy 层表查询相互独立。

```tcl
# 先看实例和网络总数，再查以 out 开头的端口和某个具体实例
puts [llength [get_db insts]] ;# 统计当前设计里的实例列表
puts [llength [get_db nets]] ;# 统计网络列表，先不要把所有网名刷到屏幕
set out_names [get_db ports -regexp {^out.*}] ;# 用正则找名字以 out 开头的端口，先确认本版选项写法
if {[llength $out_names]} {puts [get_db $out_names .name]} ;# 核对名字，方向还需要另查
set cells [get_cells {proc0/cmem0/ddata0/u0/id0}] ;# 用笔记中的另一条实例路径做练习
if {[sizeof_collection $cells] != 1} {error "请替换为本设计的唯一实例"} ;# 防止空匹配或输出过大
get_db $cells .* ;# 支持集合桥接的 Common UI 中，可以展开这个实例的全部属性
```

默认通配符 `out*` 与正则 `^out.*` 都可以表达以 out 开头。要找中间含 out 的名字，可用通配符 `*out*` 或正则 `.*out.*`。正则中的点表示任意单个字符，星号修饰前面的内容。要判断方向，以端口方向属性为准，不能根据名字作决定。

**实操验收**　写下一条完整的"实例名、库型号、D 脚、数据网、选中对象数"记录。再给同伴一份只保留 D 脚的报告，看他能否找回同一实例和网络。查询接口可对照 [Cadence 的 dbGet 入门](https://community.cadence.com/cadence_blogs_8/b/di/posts/getting-started-with-dbget) 和 [Innovus Stylus 23.13 命令参考](https://studylib.net/doc/28421573/invs-stylus-tcr)。

#### 查表进阶 · 属性、过滤与实例清单

**复用前面的单实例结果**　在 Common UI 中先执行第 3 步的 `set inst` 那组命令。之后可以查单个对象，也可以沿属性路径找到库型号。

**属性访问 · 点号后面跟属性名**

下列注释采用独立的存储器实例举例。若还在查看刚才的寄存器，名称、坐标和面积会不同。

:::fig db-prop-access.png | 图 2-6 常用的六个属性查询。注意 `.area` 那行的注释——层次实例的 area 是下层叶子面积之和，不是 bbox 面积。
:::

```tcl
# 用点号逐级读取实例属性：名字、边界框、面积、库单元名
get_db $inst .name                   ;# 例：mem_icm_ic_data_inst
get_db $inst .bbox                   ;# 例：{0.0 0.0 1406.14 98.85}，单位 μm
get_db $inst .bbox.ll.x              ;# 直接取左下角 X
get_db $inst .area                   ;# 层次实例是下层叶子单元面积之和
get_db $inst .base_cell.name         ;# 嵌套属性：库单元名
get_db $inst .*                      ;# 所有属性（慎用！arcs 能刷屏几百行）
```

**`bbox` 是什么**　Bounding Box（边界框），用四个数描述一个矩形：左下角 x,y 和右上角 x,y。

```text
.bbox      → {0.0 0.0 1406.14 98.85}   完整框
.bbox.ll.x → 0.0                        左下角 X（ll = lower left）
.bbox.ll.y → 0.0                        左下角 Y
.bbox.ur.x → 1406.14                    右上角 X（ur = upper right）
.bbox.ur.y → 98.85                      右上角 Y
```

**能直接点下去取分量**（`.bbox.ll.x`）是 get_db 很方便的一点，不用先把四个数拆开。

**`-dbu` 选项：拿数据库整数单位**

:::fig db-dbu.png | 图 2-7 -dbu 让坐标类属性返回数据库整数单位（database unit），而不是 μm。
:::

```tcl
# 用数据库整数单位读坐标，避免浮点误差
get_db -dbu $inst .bbox     ;# 返回数据库整数单位，不是 μm
```

**什么时候要 `-dbu`**　做**精确对齐判断**时。因为 μm 是浮点数，直接比较两个坐标是否相等可能踩浮点误差：

```tcl
# 两边都用 DBU 整数读取，再比较是否对齐
set llx [get_db -dbu $inst .bbox.ll.x] ;# 读出当前实例左下角的整数横坐标
puts $llx ;# 与另一个已布局实例对照时，两边都按相同 DBU 读取
```

**数据库单位是什么**　版图上坐标的最小分辨率（比如 1 DBU = 0.001 μm）。所有几何都对齐到整数 DBU 上，所以用整数比较不会错。

**过滤：比取全量再筛快得多**

:::fig db-filter.png | 图 2-8 四种过滤方式：-if 属性条件、-expr Tcl 表达式、-regexp 正则匹配、-u 去重。注释把每个选项的用途写清楚了。
:::

```tcl
# 属性条件过滤：直接让数据库返回满足条件的对象
get_db insts -if {.is_macro == true} .name
get_db insts -if {.area > 100 && .bbox.ll.x < 0} .name

# 需要 Tcl 表达式时用 -expr，$obj 指代当前对象
get_db nets -expr {[llength [get_db $obj .pins]] > 5} .name

# 正则匹配名字（默认是 glob，不是正则）
get_db -regexp insts {^buf_.*} .name

# 去重，常用来列出用到哪些库单元
get_db -u [get_db insts *] .base_cell.name
```

| 选项 | 用途 | 例子 |
|---|---|---|
| `-if` | 按**属性**筛选（属性名带点） | `-if {.is_macro == true}` |
| `-expr` | 按 **Tcl 表达式**筛选（`$obj` 指当前对象） | `-expr {[llength ...] > 5}` |
| `-regexp` | 名字按**正则**匹配（默认是 glob） | `{^buf_.*}` |
| `-u` | 结果**去重** | 列出用到了哪些库单元 |

**为什么要用 `-if` 而不是自己筛**

> **大设计上 `get_db insts` 全量拉回来再用 Tcl 筛，既慢又吃内存，能用 `-if` 就别自己 `foreach` + `if`。**

```tcl
# 慢：全量取回再筛（几十万个实例全进内存）
set all [get_db insts]
set macros {}
foreach i $all {
    if {[get_db $i .is_macro]} { lappend macros $i }
}

# 快：让工具在数据库层面筛（只返回匹配的）
set macros [get_db insts -if {.is_macro == true}]
```

**差别有多大**　一个百万实例的设计，前者要把一百万个对象句柄全拿到 Tcl 层，再一个个查属性；后者在工具内部就筛完了，只返回几万个。**时间差可能在分钟级。**

**`-if` 和 `-expr` 怎么选**

| 用 `-if` | 用 `-expr` |
|---|---|
| 判断**属性值** | 需要**计算或调用命令** |
| `.area > 100` | `[llength [get_db $obj .pins]] > 5` |
| 简单、快 | 灵活、稍慢 |

**常用对象类型**

:::fig db-types.png | 图 2-9 常用对象类型对照表。左边是 get_db 里的类型名，右边是含义。
:::

| 类型 | 含义 |
|---|---|
| `design` / `[current_design]` | 设计根对象 |
| `insts` | 实例 |
| `nets`、`special_nets` | 信号网、电源网 |
| `pins` | 实例引脚 |
| `terms`、`ports` | 层次端口、顶层端口 |
| `libs`、`lib_cells`、`lib_pins` | 库、库单元、库引脚 |
| `rows`、`tracks`、`sites` | 行、走线轨道、site |
| `blockages`、`placement_blockages` | 布线/摆放阻挡 |
| `power_domains`、`groups`、`bundles` | 电源域、group、bundle |
| `clocks`、`path_groups` | 时钟、路径组 |
| `layers`、`via_defs` | 层、via 定义 |
| `selected` | 当前选中对象 |

**不确定某个版本支持哪些**　两个办法：

```tcl
# 查 get_db 本身的用法
get_db -help

# 对具体对象试探有哪些属性（.* 会全列出来）
get_db $inst .*
```

**实战模板：统计 + 导出 CSV**

:::fig db-practice.png | 图 2-10 一段可直接用的脚本：列出某层次下所有 SRAM、统计个数与总面积、导出 CSV、找出所有实例化到的库单元。这就是真实工作里最常写的那类小工具。
:::

```tcl
# 列出某层次下所有 SRAM，统计个数与总面积，并打印每个的名字、面积、库单元
set mems [get_db insts mem_icm_ic_data_inst/*] ;# 教学假设这个范围内全是 SRAM，实机按库型号与清单核对
if {![llength $mems]} {error "请先核对 SRAM 层次"} ;# 找不到实例就停止导出
set tot 0.0 ;# 用来累加总面积
foreach i $mems {
    set a [get_db $i .area] ;# 取当前实例面积
    set tot [expr {$tot + $a}] ;# 累加到总面积
    puts [format "%-60s %10.3f  %s" \
        [get_db $i .base_name] $a [get_db $i .base_cell.name]] ;# 名字左对齐、面积保留 3 位小数
}
puts "count=[llength $mems] total_area=$tot" ;# 打印个数和总面积

# 导出 CSV: name, cell, llx, lly, urx, ury
set fh [open mems.csv {WRONLY CREAT EXCL}] ;# 只新建文件，已有同名结果时停止
foreach i $mems {
    lassign [get_db $i .bbox] llx lly urx ury ;# 四个坐标一次拆到四个变量
    puts $fh "[get_db $i .name],[get_db $i .base_cell.name],$llx,$lly,$urx,$ury"
}
close $fh ;# 关闭文件，把缓冲写入磁盘

# 找出所有实例化到的库单元（去重后排序）
puts [lsort [get_db -u [get_db insts *] .base_cell.name]]
```

**这段脚本里值得学的三个技巧**

| 技巧 | 代码 | 说明 |
|---|---|---|
| **格式化输出** | `format "%-60s %10.3f"` | 名字左对齐 60 宽、面积右对齐 10 宽保留 3 位小数，便于看 |
| **批量拆坐标** | `lassign [get_db $i .bbox] llx lly urx ury` | 一行把四个数分到四个变量，比 lindex 四次清爽 |
| **去重排序** | `lsort [get_db -u ...]` | `-u` 去重 + `lsort` 排序，一步得到「用到了哪些库单元」 |

**为什么这段脚本有用**　交付前经常要核对"这个块里放了多少 SRAM、总共占多少面积、都在什么位置"。手点 GUI 要几十分钟，脚本十秒出结果，还能存成 CSV 给同事。

**读库时的两个检查**

- 空结果先核实顶层、层次名、大小写与对象类型。数据库列表取第一个元素前先判长度。不要用 `llength` 是否报错来鉴别集合。
- `get_db` 用于读取属性，`set_db` 才涉及写入。遇到属性不存在、不可写、受当前阶段限制等情况要看工具信息。本课练习只读数据库，不修改任何实例位置。

#### 七、Tcl 脚本方式导入设计

实际工作中经常通过 Tcl 脚本完成重复性操作。下面是本课基础初始化脚本示例，路径、顶层名称和电源网络名称必须替换为项目实际值。

```tcl
# =====================================
# Innovus Design Initialization
# 教学示例：路径需要替换为实际项目路径
# =====================================

# 1. 导入门级网表（综合输出的 .v 文件）
set init_verilog {../input/netlist/top.v}

# 2. 设置顶层模块名称（要和网表里的 module 名一致）
set init_top_cell {top}

# 3. 导入 LEF：tech 必须在最前，然后标准单元、宏单元
set init_lef_file {
    ../input/lef/tech.lef
    ../input/lef/stdcells.lef
    ../input/lef/macros.lef
}

# 4. 导入 MMMC 配置（库、约束、RC 角都在这个文件里关联）
set init_mmmc_file {../mmmc/viewDefinition.tcl}

# 5. 设置电源和地网络名称（要和网表、库一致）
set init_pwr_net {VDD}
set init_gnd_net {VSS}

# 6. 初始化设计数据库：把网表、库和约束读进来
init_design

# 7. 检查网表：看有没有缺单元、缺连接
checkDesign -netlist

# 8. 检查时序约束：看时钟、约束和覆盖率是否完整
check_timing -verbose
```

**脚本注意事项**　`macros.lef` 如果没有宏单元可以从 LEF 列表里去掉；VDD、VSS、top 都是示例名称。项目有 IO 文件或 CPF 时，按项目配置增加相应初始化设置。

**7.1 执行 Tcl 脚本**

```shell
# 先到 scripts 目录编辑脚本
cd ../scripts
vim init_design.tcl

# 回到 run 目录再启动工具
cd ../run
innovus
```

在 Innovus 命令窗口执行：

```tcl
# 在当前 Tcl 会话里执行初始化脚本
source ../scripts/init_design.tcl
```

也可以在启动时通过脚本方式执行：

```shell
# 启动 Innovus 并自动执行初始化脚本
innovus -files ../scripts/init_design.tcl
```

启动参数和命令行为以本机 Innovus 20.10 环境为准。

#### 八、常见错误及解决方法

| 报错现象 | 常见原因 | 解决方法 |
|---|---|---|
| Cannot find top cell | 顶层模块名称错误 | 检查 Top Cell |
| Cannot find LEF cell | LEF 缺少对应单元 | 检查标准单元库 |
| Timing is not defined for cell | LIB 缺少对应时序信息 | 检查 LIB 与 LEF 对应关系 |
| Cannot read MMMC file | MMMC 文件路径错误 | 检查文件路径 |
| No clock defined | SDC 没有正确约束时钟 | 检查 MMMC 和 SDC |
| Power net not found | 电源网络名称不匹配 | 检查 VDD / VSS 名称 |
| Blackbox module | 子模块定义或宏单元信息缺失 | 检查网表及相关库文件 |

**Warning 和 Error 不一样**　Warning 不等于 Error。部分纯物理单元可能没有时序信息，要结合单元用途判断；但未解析黑盒、关键标准单元缺失、MMMC 配置失败等问题**不能忽略**。

#### 九、本课实操考核

**实机对照 ·** 导入后先展开顶层。记录模块名并与映射网表相对照，若出现别的顶层先暂停。

:::fig innovus-lab-design-browser.png | 真实 Innovus Design Browser。①确认 Top。②展开 Modules。③核对实际成员，避免沿用 RTL 中已经变化的路径。
27,9
12,51
52,68
:::

:::lab 完整走一遍导入流程
1. 对照综合交付清单和网表层次核对顶层名，导入后再用 `dbGet top.name` 回读；
2. 找到 technology LEF 和 standard cell LEF，记住它们的路径；
3. 启动 Innovus，打开 File → Import Design，填写 Verilog、Top、LEF（tech 在前）和 MMMC；在 MMMC 中关联 LIB、SDC 与 RC 数据；
4. 点 OK 后在命令窗确认 `init_design` 没有 ERROR，**警告要逐条看**；
5. 用 `dbGet top.name` 确认顶层模块名，和你预期的对一遍；
6. 打开 Design Browser，核对 Ports、Nets、StdCells 的数量；
7. 跑 `checkDesign -netlist`，记录所有警告；
8. 保存数据库 `saveDesign ./data/init_day1.enc`，关闭工具再 `source` 读回，确认设计还在。

验收标准：第 4 步能说出至少一条警告的含义；第 5 步模块名与预期一致；第 8 步能读回来。
:::

:::pitfall LEF 读反了顺序
**现象**：把 cell LEF 放在 tech LEF 前面读，工具报一堆「layer 未定义」的错误。

**事实**：cell LEF 里描述引脚用的层名（M1、M2…），这些层是 **tech LEF 定义的**。tech LEF 没读进来，那些层名就不存在，cell LEF 自然解析不了。

**记住**：**永远是 tech LEF 先、cell LEF 后。** 多个 cell LEF 之间顺序无所谓，但 tech 必须第一个。
:::

:::pitfall 只看 init_design 有没有 ERROR，不看 WARNING
**现象**：`init_design` 跑完没报红字，直接往下做，结果 floorplan 时发现某些单元是空的、或者时序全是 0。

**事实**：导入阶段大量问题只报 **WARNING** 不报 ERROR，但每一个都可能是致命的：

| 警告 | 真实含义 |
|---|---|
| 找不到某个 cell 的 LEF | 这个 cell 摆不出来 |
| 找不到某个 cell 的 LIB | 这个 cell 算不了时序（延迟 = 0） |
| SDC 里的时钟名在网表里不存在 | 约束没生效，时序全是「无约束」 |
| port 位宽不匹配 | 网表和约束对不上 |

**做法**：导入后**逐条读 warning**，尤其这三类：missing LEF / missing LIB / unmatched clock。
:::

:::pitfall 以为导进来就等于导对了
**现象**：图上有东西了，觉得导入成功。

**事实**：工具能把残缺的设计也画出来。真正的验证是**三个数字对得上**：Ports 数量、StdCells 数量、Net 数量，和你从前端拿到的报告比。

**做法**：Design Browser 里看数量 → 和综合报告对 → 跑 `checkDesign -netlist` → 三者都过才算导入成功。
:::

:::quiz
版图上能看到存储器轮廓，能证明时序分析齐全吗？|只能说明有物理外形。还要检查对应时序模型是否加载、时钟和路径有没有被正确约束。
报告给了寄存器 D 脚，怎么找所属实例和数据网？|先用 get_pins 取得唯一引脚，再分别用 get_cells 和 get_nets 的 -of_objects 反查对象。
U_??_reg 能匹配 U_100_reg 吗？|不能。两个问号只能匹配两个字符。若允许任意长度，可改用星号。
删除集合里的三个成员会删掉网表里的实例吗？|remove_from_collection 产生差集。它改变查询结果，原始设计保留。
head.layers.name 返回 13 项，是不是能绕 13 层信号线？|还要筛出 routing 层，核对项目可用层范围及特定网络限制。
导入完成后怎么判断"真的导对了"？|看三样：顶层名对得上、Ports/StdCells/Nets 数量和前端报告一致、checkDesign -netlist 没有未解析的问题。
:::

:::check
- 能列出导入设计要准备的六类文件，并说出各自作用
- 能解释 tech LEF 必须先读的原因（层定义依赖）
- 能用 GUI 和 Tcl 两种方式完成导入
- 导入后能逐条读 warning，识别 missing LEF / missing LIB / unmatched clock 三类
- 能用 dbGet top.name 确认顶层模块名
- 能用三个数量（Ports/StdCells/Nets）验证导入是否真的成功
- 能从 D 脚反查所属实例和数据网，并读回唯一选中的实例名
- 会跑 checkDesign -netlist 并解释主要告警
- 能保存数据库并 source 读回
:::
