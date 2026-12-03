---
id: 03-33-innovus-lesson2
no: 34
stage: 3
title: 第 2 课时｜设计导入与数据库初始化
en: Lesson 2: Import Design
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 本节学习将前端综合产生的门级网表、物理库、时序库和时序约束导入 Innovus，初始化设计数据库，并确认设计能够正常加载。
---

## 第 2 课时｜设计导入与数据库初始化 {#l2}

课时定位：阶段三：40nm INNOVUS 项目实操；Innovus 的使用（2 课时）第 2 / 2 课时。

#### 一、本课学完你能做什么

:::goal 能说出导入设计必须准备的六类文件及其作用（网表、tech LEF、cell LEF、时序库、SDC、MMMC）；能解释 LEF 为什么要先读 tech LEF 再读 cell LEF；能用 GUI 和 Tcl 两种方式把设计导入 Innovus；能用 `dbGet top.name` 确认顶层模块名正确；能用 checkDesign 发现网表与库的不匹配；能在 Design Browser 里核对 Ports、Nets、StdCells 的数量与预期一致。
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
cd /your/project/path/40nm_project/run
pwd
ls
```

**3.2 启动软件**

```shell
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

```tcl
module top(
    input clk,
    input rst_n,
    input din,
    output dout
);
// design logic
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

#### 七、Tcl 脚本方式导入设计

实际工作中经常通过 Tcl 脚本完成重复性操作。下面是本课基础初始化脚本示例，路径、顶层名称和电源网络名称必须替换为项目实际值。

```tcl
# =====================================
# Innovus Design Initialization
# 教学示例：路径需要替换为实际项目路径
# =====================================

# 1. 导入门级网表
set init_verilog {../input/netlist/top.v}

# 2. 设置顶层模块名称
set init_top_cell {top}

# 3. 导入 LEF（Technology LEF 在前）
set init_lef_file {
    ../input/lef/tech.lef
    ../input/lef/stdcells.lef
    ../input/lef/macros.lef
}

# 4. 导入 MMMC 配置
set init_mmmc_file {../mmmc/viewDefinition.tcl}

# 5. 设置电源和地网络
set init_pwr_net {VDD}
set init_gnd_net {VSS}

# 6. 初始化设计数据库
init_design

# 7. 检查网表
checkDesign -netlist

# 8. 检查时序约束
check_timing -verbose
```

脚本注意事项：macros.lef 如果没有宏单元可以从 LEF 列表中去掉；VDD、VSS、top 均为示例名称。项目有 IO 文件或 CPF 时，按项目配置增加相应初始化设置。

**7.1 执行 Tcl 脚本**

```tcl
cd ../scripts
vim init_design.tcl

# 回到 run 目录
cd ../run
innovus
```

在 Innovus 命令窗口执行：

```text
source ../scripts/init_design.tcl
```

也可以在启动时通过脚本方式执行：

```text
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
1. 准备好网表，用 `grep "module " your_netlist.v | head` 确认顶层模块名；
2. 找到 technology LEF 和 standard cell LEF，记住它们的路径；
3. 启动 Innovus，打开 File → Import Design，逐项填：Verilog / LEF 列表（tech 在前）/ LIB / SDC / MMMC；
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
导入设计必须准备哪几类文件？各自作用是什么？| 六类：门级 Verilog 网表（逻辑连接）、Technology LEF（工艺层定义）、Cell LEF（单元尺寸与引脚）、时序库 LIB（延迟与约束）、SDC（时序约束）、MMMC（多模式多角配置）。缺网表没东西可摆，缺 LEF 摆不出形状，缺 LIB 算不出时序，缺 SDC 不知道查什么。
为什么 technology LEF 必须先于 cell LEF 读入？| 因为 cell LEF 里描述引脚用的层名（M1、M2…）是由 technology LEF 定义的。tech 没读进来，这些层就不存在，cell LEF 里的图形无从解析，会报一堆 layer 未定义错误。
init_design 后只报 WARNING 不报 ERROR，可以忽略吗？为什么？| 不可以。导入阶段的致命问题大多只报 WARNING：缺 LEF 的 cell 摆不出来、缺 LIB 的 cell 延迟算成 0、SDC 里时钟名对不上导致约束完全没生效。这些都能让设计「看起来正常」但实际全错。
怎么判断一次导入是真的成功了？| 三个数字对得上：Ports 数、StdCells 数、Net 数，与前端给的报告一致；再跑 checkDesign -netlist 无重大告警。三者都过才算成功，不能只看图上有东西。
MMMC 是什么？为什么导入时要一并读进来？| Multi-Mode Multi-Corner，多模式多角配置。一个设计要同时在多个工艺/电压/温度组合下签核（慢角查 setup、快角查 hold），MMMC 组织这些 view 并告诉工具用哪套库和约束。导入时不读，后面时序分析就没有可用的分析条件。
如果 Design Browser 里的 StdCells 数量比综合报告少，最可能是什么原因？| 最可能是某些单元的 LEF 或 LIB 没读全，工具认不出来就跳过了。也可能是网表版本和报告不是同一版。要先查 missing cell 的 Warning，再核对网表版本。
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

#### 十、本课知识总结

| 命令或功能 | 作用 |
|---|---|
| File → Import Design | GUI 导入设计 |
| set init_verilog | 设置网表 |
| set init_lef_file | 设置物理库 |
| set init_mmmc_file | 设置 MMMC 文件 |
| set init_top_cell | 设置顶层模块 |
| set init_pwr_net | 设置电源网络 |
| set init_gnd_net | 设置地网络 |
| init_design | 初始化设计数据库 |
| checkDesign -netlist | 检查网表 |
| check_timing -verbose | 检查时序约束 |

:::interview 面试题 · 设计导入
?导入设计必须要有哪些文件？| 六类：门级 Verilog 网表、Technology LEF（工艺层定义）、Cell LEF（单元物理）、LIB（时序与功耗）、SDC（时序约束）、MMMC（多模式多角配置）。缺网表没东西可摆，缺 LEF 摆不出形状，缺 LIB 算不出时序，缺 SDC 不知道查什么。| 如果只给你 .v 和 .lef，能跑起来吗？答：能导入但算不了时序，因为没有 LIB，所有延迟都是 0，报告没有意义。
为什么 Technology LEF 必须先于 Cell LEF 读入？| 因为 cell LEF 里描述引脚用的层名（M1、M2…）是由 tech LEF 定义的。tech 没读进来，这些层就不存在，cell LEF 的图形无从解析，会报一堆 layer 未定义错误。| 多个 cell LEF 之间的顺序重要吗？答：不重要，彼此独立，只要 tech 在第一个就行。
init_design 只报 WARNING 不报 ERROR，能忽略吗？| 不能。导入阶段的致命问题大多只报 WARNING：缺 LEF 的 cell 摆不出来、缺 LIB 的 cell 延迟算成 0、SDC 里时钟名对不上导致约束完全没生效。这些都能让设计「看起来正常」但实际全错。| 哪几类 warning 必须查？答：missing LEF、missing LIB、unmatched clock（时钟名在网表里不存在）。
怎么判断一次导入是「真的成功」？| 三个数字对得上：Port 数、StdCell 数、Net 数，与前端给的报告一致；再跑 checkDesign -netlist 无重大告警。不能只看「图上有东西」。| 数量对不上常见原因？答：某些单元缺 LEF/LIB 被跳过，或网表版本与报告不是同一版。
MMMC 是什么？为什么导入时就要一起读？| Multi-Mode Multi-Corner，多模式多角配置。一个设计要同时在多个工艺/电压/温度组合下签核（慢角查 setup、快角查 hold），MMMC 组织这些 view 并指定每个 view 用哪套库和约束。不读的话后面时序分析没有可用的分析条件。| setup 和 hold 分别在什么 corner 查？答：setup 慢角（SS，延迟最大），hold 快角（FF，延迟最小）。
:::
