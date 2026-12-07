---
id: 03-33-innovus-lesson2
no: 34
stage: 3
title: 第 2 课时｜设计导入与数据库初始化
en: Lesson 2: Import Design
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 本课把前端的门级网表、物理库、时序库和约束正确导入 Innovus。除了六类文件与导入流程，重点是学会用 get_db 查数据库——这是后端每天都要用的第一套命令：三种基本形式（取对象/取属性/走路径）、属性与 bbox 访问、-dbu 为什么用于精确比较、-if 过滤为什么比全量取回再筛快得多，以及五个最容易踩的坑（glob 不是正则、层次实例 area 不等于 bbox 面积等）。
---

## 第 2 课时｜设计导入与数据库初始化 {#l2}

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

课时定位：阶段三：40nm INNOVUS 项目实操；Innovus 的使用（2 课时）第 2 / 2 课时。

#### 一、本课学完你能做什么

:::goal 能说出导入设计必须准备的六类文件及其作用（网表、tech LEF、cell LEF、时序库、SDC、MMMC）；能解释 LEF 为什么要先读 tech LEF 再读 cell LEF；能用 GUI 和 Tcl 两种方式把设计导入 Innovus；**能用 get_db 查设计数据库**（三种基本形式、属性访问、-if 过滤、-dbu 精确比较）；能写出一段统计 SRAM 面积并导出 CSV 的小脚本；能用 checkDesign 发现网表与库的不匹配；能在 Design Browser 里核对 Ports、Nets、StdCells 的数量与预期一致。
:::

:::scene 你拿到了前端交付的四样东西：一个 .v 网表、一堆 .lef、一堆 .lib、一个 .sdc。文件名全是缩写，不知道哪个该放前面读。读完这一课，你能把这几样正确导入工具，并且在导入后**自己判断这次导入到底成没成功**——而不是等跑了半小时 floorplan 才发现顶层模块名就写错了。
:::

本节学习将前端综合产生的门级网表、物理库、时序库和时序约束导入 Innovus，初始化设计数据库，并确认设计能够正常加载。

:::fig stage3-l123-6.png | 图 2-1  设计导入与数据库初始化流程
:::

#### 二、准备设计文件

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

| 文件 | 是否需要 | 用途 |
|---|---|---|
| top.v | 必须 | 综合后的门级网表 |
| tech.lef | 必须 | 工艺层、Via、布线规则 |
| stdcells.lef | 必须 | 标准单元物理信息 |
| macros.lef | 有宏时需要 | SRAM、ROM 等宏单元物理信息 |
| slow.lib | 时序分析需要 | 慢角时序库 |
| fast.lib | 按分析要求 | 快角时序库 |
| top.sdc | 时序分析需要 | 时序约束 |
| viewDefinition.tcl | 时序分析需要 | MMMC 配置 |
| top.io | 可选 | IO 管脚排列信息 |
| CPF | 低功耗设计需要时 | 电源域配置 |

特别注意：.lib 和 .sdc 通常不是直接填写在 LEF 栏中，而是通过 MMMC 配置文件关联。MMMC 将 Library Set、RC Corner、Delay Corner、Constraint Mode 和 Analysis View 组织起来。

#### 三、启动 Innovus 并打开 Import Design

**3.1 进入项目运行目录**

```tcl
# 切换当前工作目录。
cd /your/project/path/40nm_project/run
# 输出当前工作目录。
pwd
# 列出当前路径或匹配文件的属性。
ls
```

**3.2 启动软件**

```shell
# 根据给定选项启动 Innovus。
innovus
```

用户实际环境为 Cadence Innovus 20.10。启动命令和 UI 模式可能由实验室环境脚本封装。

**3.3 找到 Import Design 菜单**

常见 GUI 操作路径：File → Import Design...。点击 File 菜单，在下拉菜单中找到 Import Design...，点击后等待设计导入窗口弹出。菜单位置以 Innovus 20.10 本机实际界面为准。

:::fig stage3-l123-7.png | 图 2-2  学习者提供的 Innovus 20.10 主界面；顶部可见 File、Floorplan、Power、Place、Clock、Route 等菜单
:::

:::fig stage3-l123-8.png | 图 2-3  学习者实际主界面标注：① Floorplan 菜单入口；② Layout Window；③ All Colors / 图层控制；④ Not in Memory 状态
:::

界面状态说明：学习者提供的主界面截图底部显示 Not in Memory，表示该会话当时没有设计数据库载入内存。因此该截图用于认识菜单和界面区域，不代表设计已导入成功。

:::term get_db | 查数据库
Innovus 查询设计数据库的统一入口，配合 `set_db` 做修改。核心是「先拿对象，再点属性」：`get_db insts *mem*` 拿对象、`get_db $obj .name` 取属性。返回 Tcl list（不是 collection），所以 llength/lindex/foreach 直接可用。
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
- 点击 Files 右侧的 ... 按钮。
- 找到综合输出的门级网表，例如 ../input/netlist/top.v。
- 确认文件路径；如果网表由多个文件组成，需要将相关 Verilog 文件全部加入，不能遗漏子模块定义。

**4.2 Top Cell：设置顶层模块**

Top Cell 是顶层模块名称。假设 Verilog 文件中定义 module top(...)，则 Top Cell 应填写 top。它是模块名称，不一定等于文件名。

```verilog
// 定义示例模块的名称与端口列表。
module top(
    // 声明模块输入端口及其位宽。
    input clk,
    // 声明模块输入端口及其位宽。
    input rst_n,
    // 声明模块输入端口及其位宽。
    input din,
    // 声明模块输出端口及其位宽。
    output dout
// 结束端口列表。
);
// 此处省略模块的具体逻辑
// 结束该模块的定义。
endmodule
```

| 选项 | 作用 |
|---|---|
| Auto Assign | 自动识别顶层模块 |
| By User | 手动指定顶层模块名称 |

如果网表中只有一个顶层设计，可以选择 Auto Assign；如果有多个模块可能成为顶层，建议选择 By User 并手动填写准确名称。

**4.3 Technology / Physical Libraries：导入 LEF**

选择 LEF Files，点击右侧 ...，按项目实际文件添加。教学示例的导入顺序如下：

| 顺序 | 文件 | 作用 |
|---|---|---|
| 1 | tech.lef | 定义工艺层、Via、制造网格等技术信息 |
| 2 | stdcells.lef | 定义标准单元物理尺寸、Pin 和 OBS |
| 3 | macros.lef | 有 SRAM、ROM 等宏单元时加入对应 LEF |

导入顺序：Technology LEF 放在前面，再指定标准单元 LEF 和 Block / Macro LEF。具体文件名按项目实际库文件为准。

**4.4 Floorplan：IO Assignment File**

IO Assignment File 用于指定 IO 管脚排列文件，例如 ../input/constraint/top.io。它可能描述输入输出端口的位置、所在芯片边、排列顺序及部分物理约束。如果项目提供 .io 文件，可在此选择；如果没有，可以按项目流程留空，后续再进行 IO Pin Placement。不要把 SDC 文件放在这里。

**4.5 Power：设置电源网络**

| 字段 | 含义 | 教学示例 |
|---|---|---|
| Power Nets | 电源网络 | VDD |
| Ground Nets | 地网络 | VSS |
| CPF File | 低功耗配置文件 | design.cpf |

VDD、VSS 是示例名称。实际项目可能使用 VDDC、VSSC、VDD1 等不同名称，必须与项目网表、库及电源配置保持一致。若项目没有使用 CPF，则不需要随意填写。

**4.6 Analysis Configuration：导入 MMMC 文件**

找到 MMMC View Definition File，填写项目提供的 MMMC 配置文件，例如 ../mmmc/viewDefinition.tcl。

:::fig stage3-l123-10.png | 图 2-5  MMMC 配置关系示意
:::

| MMMC 对象 | 需要认识的内容 |
|---|---|
| Library Sets | 时序库集合，例如 slow、fast |
| RC Corners | RC 寄生参数工艺角，例如 rc_best、rc_worst |
| Delay Corners | 时序分析角 |
| Constraint Modes | 时序约束模式，例如 functional、scan |
| Analysis Views | 综合分析视图，例如 setup、hold |

检查是否成功读取 LIB、SDC、RC Corner，并确认存在有效的 Setup View 和对应的 Hold View。如果项目已经提供完整 MMMC 文件，通常不需要在 Browser 中重新创建全部配置，只需检查配置是否正确。

#### 五、正式导入设计

回到 Design Import 窗口，确认 Verilog 文件路径、Top Cell、LEF 文件及顺序、电源与地网络名称、MMMC 配置文件均正确后，点击 OK。

GUI 与 Tcl 两种入口：通过 GUI 点击 OK 会启动导入与初始化过程，不需要在同一流程里再额外执行一次 init_design。若采用 Tcl 脚本方式导入，则需要在脚本中执行 init_design。

#### 六、导入完成后检查设计

**6.1 查看主界面**

导入成功后，Design Import 窗口关闭，设计显示在 Innovus 主窗口。若设计尚未 Floorplan，Layout Window 的显示内容可能较少；不要期待已经出现完整的布局布线。

**6.2 让设计适应窗口**

- 在 Layout Window 中点击，使其获得焦点。
- 按键盘 f，执行 Fit Design，让设计适应当前显示窗口。

**6.3 打开 Design Browser 并展开对象**

```text
Tools → Design Browser
```

在 Design Browser 中查看 Ports、Nets、StdCells 等设计对象，展开节点查看对象列表。

| 对象 | 含义 |
|---|---|
| Ports | 设计输入输出端口 |
| Nets | 设计连接网络 |
| StdCells | 标准单元实例 |

**6.4 用 get_db 查数据库：后端每天都要用的第一套命令**

设计导入之后，你要开始「问设计问题」：这个设计有多少实例？某个 SRAM 摆在哪个坐标？哪些单元面积超过 100？这些全靠 `get_db`。

> **`get_db` 是 Innovus 查询设计数据库的统一入口（配合 `set_db` 做修改），也是替代老式 `dbget` 的推荐写法。核心就一句话：先拿到对象，再点属性。**

**6.4.1 三种基本形式**

:::fig db-three-forms.png | 图 2-6 三种基本形式的原始截图（带高亮和逐行注释）。下面把同样的代码列出来，方便你直接复制。
:::

```tcl
# (1) 按对象类型取对象（名字用 glob 匹配，* 是通配）
get_db insts *mem*        ;# 所有名字里带 mem 的实例，返回句柄列表
get_db nets *clk*         ;# 网络
get_db insts              ;# 该类型的全部对象

# (2) 对拿到的对象取属性（属性名前面加点）
# 通过数据库对象接口读取所选属性。
get_db [get_db insts *mem*] .name
get_db [get_db insts *mem*] .name .area .bbox   ;# 一次取多个，返回扁平列表

# (3) 从设计对象走属性路径
get_db [current_design] .insts      ;# 所有实例
# 通过数据库对象接口读取所选属性。
get_db [current_design] .place_blockage
```

**三种形式的分工**

| 形式 | 你在问什么 | 例子 |
|---|---|---|
| **①** | 「有哪些这种对象」 | `get_db insts *mem*` → 列出所有 mem 实例 |
| **②** | 「这个对象的某个属性是什么」 | `... .name` → 它的名字 |
| **③** | 「从这个对象往下走」 | `[current_design] .insts` → 设计里的所有实例 |

**关键：返回值是 Tcl list，不是 collection**

> 所以 `llength`、`lindex`、`foreach` 直接可用，也能再喂回 `get_db`。

这一点很重要，它意味着你可以像操作普通列表一样操作查询结果：

```tcl
# 统计有多少个 mem 实例
# 从设计数据库读取匹配对象或属性，保存到 mems。
set mems [get_db insts *mem*]
# 打印所示变量、提示或查询结果，供练习时核对。
puts "共有 [llength $mems] 个 mem"

# 取第一个
# 读取或整理列表、对象或文本，将结果保存到 first。
set first [lindex $mems 0]

# 逐个处理
# 从列表逐个取出元素并执行循环体。
foreach m $mems {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts [get_db $m .name]
}
```

**如果你的工具版本返回的是 collection**（某些版本对某些类型如此），要用 `sizeof_collection` / `foreach_in_collection` 而不是 `llength` / `foreach`。**判断方法：直接 `llength` 试一下，报错就是 collection。**

**6.4.2 属性访问：点号后面跟属性名**

:::fig db-prop-access.png | 图 2-7 常用的六个属性查询。注意 `.area` 那行的注释——层次实例的 area 是下层叶子面积之和，不是 bbox 面积。
:::

```tcl
# 通过数据库对象接口读取所选属性。
get_db $inst .name                   ;# mem_icm_ic_data_inst
get_db $inst .bbox                   ;# {0.0 0.0 1406.14 98.85}，单位 μm
get_db $inst .bbox.ll.x              ;# 直接取左下角 X
get_db $inst .area                   ;# 层次实例是下层叶子单元面积之和
get_db $inst .base_cell.name         ;# 嵌套属性：库单元名
get_db $inst .*                      ;# 所有属性（慎用！arcs 能刷屏几百行）
```

**`bbox` 是什么** Bounding Box（边界框），用四个数描述一个矩形：左下角 x,y 和右上角 x,y。

```text
.bbox      → {0.0 0.0 1406.14 98.85}   完整框
.bbox.ll.x → 0.0                        左下角 X（ll = lower left）
.bbox.ll.y → 0.0                        左下角 Y
.bbox.ur.x → 1406.14                    右上角 X（ur = upper right）
.bbox.ur.y → 98.85                      右上角 Y
```

**能直接点下去取分量**（`.bbox.ll.x`）是 get_db 很方便的一点，不用先把四个数拆开。

**`-dbu` 选项：拿数据库整数单位**

:::fig db-dbu.png | 图 2-8 -dbu 让坐标类属性返回数据库整数单位（database unit），而不是 μm。
:::

```tcl
get_db -dbu $inst .bbox     ;# 返回数据库整数单位，不是 μm
```

**什么时候要 `-dbu`** 做**精确对齐判断**时。因为 μm 是浮点数，比较两个坐标是否相等会踩浮点误差：

```tcl
# 危险：浮点比较
# 按条件执行对应 Tcl 分支。
if {[get_db $a .bbox.ll.x] == [get_db $b .bbox.ll.x]} { ... }

# 安全：整数比较
# 按条件执行对应 Tcl 分支。
if {[get_db -dbu $a .bbox.ll.x] == [get_db -dbu $b .bbox.ll.x]} { ... }
```

**数据库单位是什么** 版图上坐标的最小分辨率（比如 1 DBU = 0.001 μm）。所有几何都对齐到整数 DBU 上，所以用整数比较不会错。

**6.4.3 过滤：比取全量再筛快得多**

:::fig db-filter.png | 图 2-9 四种过滤方式：-if 属性条件、-expr Tcl 表达式、-regexp 正则匹配、-u 去重。注释把每个选项的用途写清楚了。
:::

```tcl
# 属性条件过滤
# 通过数据库对象接口读取所选属性。
get_db insts -if {.is_macro == true} .name
# 通过数据库对象接口读取所选属性。
get_db insts -if {.area > 100 && .bbox.ll.x < 0} .name

# 需要 Tcl 表达式时用 -expr，$obj 指代当前对象
# 通过数据库对象接口读取所选属性。
get_db nets -expr {[llength [get_db $obj .pins]] > 5} .name

# 正则匹配名字（默认是 glob，不是正则）
# 通过数据库对象接口读取所选属性。
get_db -regexp insts {^buf_.*} .name

# 去重，常用来列出用到哪些库单元
# 通过数据库对象接口读取所选属性。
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
# 从设计数据库读取匹配对象或属性，保存到 all。
set all [get_db insts]
# 初始化为空，主变量是 macros。
set macros {}
# 从列表逐个取出元素并执行循环体。
foreach i $all {
    # 按条件执行对应 Tcl 分支。
    if {[get_db $i .is_macro]} { lappend macros $i }
}

# 快：让工具在数据库层面筛（只返回匹配的）
# 从设计数据库读取匹配对象或属性，保存到 macros。
set macros [get_db insts -if {.is_macro == true}]
```

**差别有多大** 一个百万实例的设计，前者要把一百万个对象句柄全拿到 Tcl 层，再一个个查属性；后者在工具内部就筛完了，只返回几万个。**时间差可能在分钟级。**

**`-if` 和 `-expr` 怎么选**

| 用 `-if` | 用 `-expr` |
|---|---|
| 判断**属性值** | 需要**计算或调用命令** |
| `.area > 100` | `[llength [get_db $obj .pins]] > 5` |
| 简单、快 | 灵活、稍慢 |

**6.4.4 常用对象类型**

:::fig db-types.png | 图 2-10 常用对象类型对照表。左边是 get_db 里的类型名，右边是含义。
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

**不确定某个版本支持哪些** 两个办法：

```tcl
# 查 get_db 本身的用法
# 通过数据库对象接口读取所选属性。
get_db -help

# 对具体对象试探有哪些属性（.* 会全列出来）
# 通过数据库对象接口读取所选属性。
get_db $inst .*
```

**6.4.5 实战模板：统计 + 导出 CSV**

:::fig db-practice.png | 图 2-11 一段可直接用的脚本：列出某层次下所有 SRAM、统计个数与总面积、导出 CSV、找出所有实例化到的库单元。这就是真实工作里最常写的那类小工具。
:::

```tcl
# 列出某层次下所有 SRAM，统计个数与总面积
# 从设计数据库读取匹配对象或属性，保存到 mems。
set mems [get_db insts mem_icm_ic_data_inst/*]
# 将本行指定的值保存到变量 tot。
set tot 0.0
# 第 1 行　从列表逐个取出元素并执行循环体。
# 第 2 行　从设计数据库读取匹配对象或属性，保存到 a。
# 第 3 行　计算表达式，将结果保存到 tot。
# 第 4 行　按格式输出计算结果。
# 第 5 行　查询具体设计对象，并把查询结果作为前一选项的参数。
foreach i $mems {
    set a [get_db $i .area]
    set tot [expr {$tot + $a}]
    puts [format "%-60s %10.3f  %s" \
        [get_db $i .base_name] $a [get_db $i .base_cell.name]]
}
# 打印所示变量、提示或查询结果，供练习时核对。
puts "count=[llength $mems] total_area=$tot"

# 导出 CSV: name, cell, llx, lly, urx, ury
# 打开文件，将通道句柄保存到 fh。
set fh [open mems.csv w]
# 从列表逐个取出元素并执行循环体。
foreach i $mems {
    # 把列表元素分别赋给对应变量。
    lassign [get_db $i .bbox] llx lly urx ury
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts $fh "[get_db $i .name],[get_db $i .base_cell.name],$llx,$lly,$urx,$ury"
}
# 关闭文件句柄并将缓冲写入文件。
close $fh

# 找出所有实例化到的库单元（去重后排序）
# 打印所示变量、提示或查询结果，供练习时核对。
puts [lsort [get_db -u [get_db insts *] .base_cell.name]]
```

**这段脚本里值得学的三个技巧**

| 技巧 | 代码 | 说明 |
|---|---|---|
| **格式化输出** | `format "%-60s %10.3f"` | 名字左对齐 60 宽、面积右对齐 10 宽保留 3 位小数，便于看 |
| **批量拆坐标** | `lassign [get_db $i .bbox] llx lly urx ury` | 一行把四个数分到四个变量，比 lindex 四次清爽 |
| **去重排序** | `lsort [get_db -u ...]` | `-u` 去重 + `lsort` 排序，一步得到「用到了哪些库单元」 |

**为什么这段脚本有用** 交付前经常要核对「这个块里放了多少 SRAM、总共占多少面积、都在什么位置」。手点 GUI 要几十分钟，脚本十秒出结果，还能存成 CSV 给同事。

**6.4.6 五个容易踩的坑**

**① `.*` 别乱打**

> 实例的 `arcs` 属性会列出**全部时序弧**，一个实例就上百行。

```tcl
get_db $inst .*        ;# 慎用！输出可能几百行，刷满终端
```

**替代做法**：先想清楚要哪个属性，直接点名要。

**② glob 不是正则**

> `*mem*` 能匹配，`^mem.*` 不行，除非加 `-regexp`。

```tcl
get_db insts *mem*          ;# ✅ glob：名字里含 mem
get_db insts ^mem.*         ;# ❌ 没有匹配（glob 里 ^ 不是行首）
get_db -regexp insts {^mem.*}   ;# ✅ 加 -regexp 才是正则
```

| 写法 | 语法 | `^mem.*` 的含义 |
|---|---|---|
| 默认 | glob | 字面找 `^mem` 开头的字符串（`.`, `*` 在 glob 里含义不同） |
| `-regexp` | 正则 | 真正的「以 mem 开头」 |

**③ 层次实例的 `.area` 不等于 bbox 面积**

> 层次实例的 area 是**下层叶子面积之和**；叶子宏的 area 才等于 bbox 乘积。

```text
一个 macro 实例：
  .area  = width × height（bbox 乘积）  ✅

一个层次模块（里面有几百个单元）：
  .area  = 里面所有叶子单元面积的总和
  .bbox  = 覆盖整个模块的那个大矩形
  bbox 乘积 ≠ .area（因为模块内部有空白）
```

**什么时候会踩这个** 算「这片区域被占了多少面积」时，如果对层次模块用 bbox 乘积，会高估很多（把空白也算进去了）。**要用 `.area` 而不是 bbox 乘积。**

**④ 返回空列表不报错**

> 属性查询对空列表返回空，脚本里记得 `llength` 检查，别直接 `lindex` 取不到就崩。

```tcl
# 危险：如果没有匹配，lindex 返回空，后面就崩了
# 从设计数据库读取匹配对象或属性，保存到 first。
set first [lindex [get_db insts *nonexist*] 0]
puts [get_db $first .name]      ;# ← 这里报错

# 安全：先检查
# 从设计数据库读取匹配对象或属性，保存到 list。
set list [get_db insts *nonexist*]
# 按条件执行对应 Tcl 分支。
if {[llength $list] > 0} {
    # 读取或整理列表、对象或文本，将结果保存到 first。
    set first [lindex $list 0]
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts [get_db $first .name]
} else {
    # 结束当前 Tcl 代码体或多行构造。
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "没有匹配的实例"
}
```

**⑤ get_db 只读**

> 改属性用 `set_db`，改完记得 commit 类操作或按流程重新保存。

```tcl
# 读：用 get_db
# 从设计数据库读取匹配对象或属性，保存到 x。
set x [get_db $inst .bbox.ll.x]

# 写：用 set_db
# 设置指定数据库属性，读回核对生效范围。
set_db $inst .place_status fixed

# 改完按流程保存
# 保存数据库快照与恢复所需的配套数据。
saveDesign ./data/after_edit.enc
```

**别指望 get_db 能改东西** 它是查询命令，写属性要用 `set_db`。用错了不会报错，只是什么也没发生——这种静默失败很难查。

**6.4.7 get_db 和 dbget 的关系**

你在别处看到的 `dbget`（小写）和 `dbGet`（驼峰）是**老式写法**，两者语法略有不同：

| | 老式 `dbget` / `dbGet` | 新式 `get_db` |
|---|---|---|
| 取属性 | `dbget $inst.name`（点号连写） | `get_db $inst .name`（点号前有空格） |
| 过滤 | 靠 `-p` / `-p2` 等参数，不直观 | `-if` / `-expr` / `-regexp`，语义清晰 |
| 返回 | 有时是对象句柄，有时是字符串 | **统一是 Tcl list** |
| 推荐度 | 老项目还在用 | **新代码推荐** |

**课程里两者都会出现**：因为很多公司 flow 是几年甚至十几年前写的，里面全是 `dbget`。你能读懂老代码、也能写新代码，才实用。

**一个判断口诀**：

```text
看到 dbget / dbGet → 老写法，读得懂就行（点号连写、参数是 -p 系列）
自己写新脚本     → 用 get_db（点号前空格、过滤用 -if）
```

#### 七、Tcl 脚本方式导入设计

实际工作中经常通过 Tcl 脚本完成重复性操作。下面是本课基础初始化脚本示例，路径、顶层名称和电源网络名称必须替换为项目实际值。

```tcl
# =====================================
# Innovus Design Initialization
# 教学示例：路径需要替换为实际项目路径
# =====================================

# 1. 导入门级网表
# 为 init_verilog 保存这组样例元素或设置。
set init_verilog {../input/netlist/top.v}

# 2. 设置顶层模块名称
# 为 init_top_cell 保存这组样例元素或设置。
set init_top_cell {top}

# 3. 导入 LEF（Technology LEF 在前）
# 第 1 行　为 init_lef_file 保存这组样例元素或设置。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 4 行　为上一行的 Tcl 列表或多行参数提供这一项。
set init_lef_file {
    ../input/lef/tech.lef
    ../input/lef/stdcells.lef
    ../input/lef/macros.lef
}

# 4. 导入 MMMC 配置
# 为 init_mmmc_file 保存这组样例元素或设置。
set init_mmmc_file {../mmmc/viewDefinition.tcl}

# 5. 设置电源和地网络
# 为 init_pwr_net 保存这组样例元素或设置。
set init_pwr_net {VDD}
# 为 init_gnd_net 保存这组样例元素或设置。
set init_gnd_net {VSS}

# 6. 初始化设计数据库
# 从网表、库和约束初始化 Innovus 设计。
init_design

# 7. 检查网表
# 运行当前设计的指定检查并保存发现的问题。
checkDesign -netlist

# 8. 检查时序约束
# 检查时钟、约束和时序覆盖率。
check_timing -verbose
```

脚本注意事项：macros.lef 如果没有宏单元可以从 LEF 列表中去掉；VDD、VSS、top 均为示例名称。项目有 IO 文件或 CPF 时，按项目配置增加相应初始化设置。

**7.1 执行 Tcl 脚本**

```shell
# 切换至指定的工作目录。
cd ../scripts
# 打开指定文件编辑。
vim init_design.tcl

# 回到 run 目录
# 切换至指定的工作目录。
cd ../run
# 根据给定选项启动 Innovus。
innovus
```

在 Innovus 命令窗口执行：

```tcl
# 在当前 Tcl 会话加载并执行指定脚本。
source ../scripts/init_design.tcl
```

也可以在启动时通过脚本方式执行：

```shell
# 根据给定选项启动 Innovus。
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

Warning 与 Error：Warning 不等于 Error。部分纯物理单元可能没有时序信息，需要结合单元用途判断；但未解析黑盒、关键标准单元缺失、MMMC 配置失败等问题不能忽略。

#### 九、本课实操考核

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


:::check
- 能列出导入设计要准备的六类文件，并说出各自作用
- 能解释 tech LEF 必须先读的原因（层定义依赖）
- 能用 GUI 和 Tcl 两种方式完成导入
- 导入后能逐条读 warning，识别 missing LEF / missing LIB / unmatched clock 三类
- 能用 dbGet top.name 确认顶层模块名
- 能用三个数量（Ports/StdCells/Nets）验证导入是否真的成功
- 会跑 checkDesign -netlist 并解释主要告警
- 能保存数据库并 source 读回
:::
