---
id: 03-02-innovus-start
no: 33
stage: 3
title: Innovus 的使用
en: Using Innovus
hours: 2
tags: [Innovus, 40nm, 项目实操, 入门]
summary: 从数字后端流程和常见输入认识 Innovus，在 Linux 启动工具，再以 GUI 或 Tcl 完成设计导入与基础检查。
---

## 第 1 课时｜认识 Cadence Innovus，建立数字后端设计整体概念 {#period-1}

> 课时定位：阶段三：40nm INNOVUS 项目实操；Innovus 的使用（2 课时）第 1 / 2 课时。

本课适配 **Cadence Innovus 20.10**，版本以学习者提供的 About 截图为准。工具启动方式和界面以实际安装环境为准。

### 一、课程目标

- 了解 Innovus 在后端设计流程中的作用与特点。
- 掌握 Innovus 的启动、工作环境配置与基本界面。
- 学会基本的设计数据加载与查看操作（read、check、浏览）。
- 为后续 Floorplan、Power、Placement 等操作打好基础。

### 二、本课内容大纲

1. Innovus 工具简介与流程中的位置
1. 启动 Innovus 与工作环境配置
1. Innovus 图形界面（GUI）介绍
1. 加载设计数据（LEF / DEF / Verilog / Lib 等）
1. 基本查看操作（缩放、选择、查看属性等）
1. 小结与课后练习

### 三、Innovus 简介

工具全称：Cadence Innovus Implementation System。它是 Cadence 公司开发的数字芯片物理实现工具，面向先进工艺的数字后端实现，工作位置通常在 RTL 之后、GDSII 之前。

简单理解：前端工程师负责设计芯片逻辑功能；综合工具将 RTL 转换成门级网表；后端工程师使用 Innovus，把门级网表转换成具有物理位置和金属连线的芯片版图。

#### 3.1 Innovus 的主要功能

| 工作内容 | Innovus 对应环节 | 说明 |
| --- | --- | --- |
| 布局规划 | Floorplan | 规划 Die、Core、宏单元及布局区域 |
| 电源规划 | Powerplan | 建立电源网络及供电结构 |
| 标准单元布局 | Placement | 确定标准单元的物理位置 |
| 时钟树综合 | CTS | 将时钟分配到触发器等时序单元 |
| 布线 | Route | 建立单元之间的金属连线 |
| 优化 | Opt / OptCTS / OptRoute | 优化时序、拥塞及布线结果 |
| 物理数据输出 | ChipFinish / DEF / GDS | 完成物理设计收尾与版图输出 |

:::fig stage3-docx-innovus-flow.png | 图 1-1　Innovus 后端物理实现主流程（Word 流程示意）。
:::

#### 3.2 Innovus 在 RTL 到 GDSII 流程中的位置

:::fig stage3-docx-rtl-to-gds.png | 图 1-2　数字芯片 RTL 到 GDSII 流程（Word 流程示意）。
:::

| 顺序 | 流程 | 主要工具或工作 |
| --- | --- | --- |
| 1 | RTL 设计 | Verilog |
| 2 | 逻辑综合 | Genus / Design Compiler |
| 3 | 后端物理实现 | Innovus |
| 4 | 物理验证、时序签核 | Calibre / Tempus 等 |
| 5 | 最终版图交付 | GDSII |

> 本阶段重点：本阶段学习的是第三部分：后端物理实现。Innovus 的核心任务是把逻辑设计变成物理设计。

### 四、使用 Innovus 之前需要准备哪些文件

Innovus 不是打开软件就能直接进行布局布线的工具。它需要读取前面流程产生的数据。

| 文件 | 作用 | 需要理解的内容 |
| --- | --- | --- |
| Verilog（.v） | 门级网表 | 单元之间如何连接 |
| LEF（.lef） | 物理库 | 单元尺寸、引脚、金属层信息 |
| Liberty（.lib） | 时序库 | 单元延迟、时序和功耗信息 |
| SDC（.sdc） | 时序约束 | 时钟周期、输入输出延迟等 |
| RC 技术文件 | 寄生参数模型 | 金属线电阻、电容等 |

:::fig stage3-docx-lef-lib.png | 图 1-3　LEF 与 LIB 的信息分工（Word 概念示意）。
:::

#### 4.1 LEF 和 LIB 的区别

- LEF：告诉 Innovus 单元长什么样、尺寸多大、引脚在哪里，包含物理抽象信息。
- LIB：告诉 Innovus 单元延迟是多少、建立时间和保持时间等参数是多少，包含时序和功耗信息。

例如一个 DFF 单元：LEF 描述 DFF 的物理尺寸以及 CLK、D、Q 引脚的位置；LIB 描述该 DFF 的时序特性，例如 CLK 到 Q 的延迟。

### 五、Innovus 的启动和环境准备 {#period-1-terminal}

#### 5.1 准备 Linux 工作环境

打开 Linux 终端，进入项目目录。以下路径均为教学示例，需要替换为自己的实际项目路径。

:::fig innovus-doc-01.png | Linux 实机。① 终端输入位置，② 工作目录，③ 文件管理器。用自己的项目路径和环境脚本。
10,42
86,17
18,22
:::

```bash
cd ~/work/innovus_lab
pwd
ls
```

#### 5.2 配置 Cadence 环境

```bash
source /path/to/cadence_setup.sh
```

通常由公司或实验室提供环境配置脚本。Bash 环境通常使用 .sh 脚本，C Shell 环境通常使用 .csh 脚本。环境配置用于找到 Innovus 软件安装路径、设置软件运行所需环境变量，以及配置许可证访问环境。

#### 5.3 检查软件是否配置成功

```bash
which innovus
innovus -version
```

如果环境正常，which innovus 应返回 Innovus 可执行程序路径。若出现 innovus: command not found，通常说明环境变量或软件路径没有配置好；若出现 License Error，需要检查许可证配置及许可证服务器连接。

若本机启动脚本未提供 `-version` 选项，在 Innovus 菜单中用 **Help → About** 查看，实拍中 **①** 是版本号。

:::fig stage3-docx-innovus-about.png | 学习者的 Innovus About 实拍。① 版本 20.10，② OK 关闭窗口。
84,36
50,94
:::

#### 5.4 启动 Innovus

```bash
innovus
```

部分环境也可能使用特定启动选项，例如 Innovus Stylus Common UI 模式；具体以实验室配置和软件版本为准。

:::fig https://i-blog.csdnimg.cn/blog_migrate/ba3ae65e20c615f70a94c3c09163f741.png | Innovus 20.1 实机启动例。① Linux 启动命令，② 版本信息，③ 许可证消息，④ 尚无设计载入。此例授权消息显示 Denied。
44.9,33.8
9.7,59.8
39.1,75.5
91.8,96.6
:::

### 六、认识 Innovus 图形界面 {#use-interface}

Innovus 常见使用方式包括 GUI 图形界面和 Tcl 脚本模式。实际工作中经常结合使用：通过 Tcl 脚本执行 Floorplan、CTS、Route 等流程，再通过 GUI 查看布局和检查问题。

| 区域 | 名称 | 作用 |
| --- | --- | --- |
| ① | Menu / Toolbar | 菜单和常用操作工具 |
| ② | Design Browser | 查看设计中的实例、网络、端口等 |
| ③ | Layout Window | 查看芯片物理布局和布线 |
| ④ | Layer Control | 控制不同金属层的显示 |
| ⑤ | Command Console | 输入 Tcl 命令 |
| ⑥ | Message / Log | 查看执行信息、警告和错误 |

:::fig innovus-doc-09.png | 载入 leon 后的 Innovus 实拍。① 标题菜单，② 缩放工具组，③ Layout Window，④ All Colors，⑤ Tools。
9,7.8
26.5,10.4
36,53
91.6,22.8
37.4,8.1
:::

按实机图定位操作。**⑤** 打开 **Tools → Design Browser**，依次查看顶层、端口和网络。先用第 02 课导入工程，再回来练习点选和查看属性。

:::fig https://i-blog.csdnimg.cn/blog_migrate/b45f8525a60d506e439e0b7d79a4e410.png | DTMF 工程的 Design Browser 实拍。① 顶层设计，② 端口与网络，③ 模块及各层级对象。
67,22
38,38
74,70
:::

:::fig innovus-doc-08.png | Innovus 命令窗口实拍。① 工具提示符，② Tcl 输入位置。图中的恢复命令用于辨认输入区。
8,67
49,70
:::

:::fig https://i-blog.csdnimg.cn/blog_migrate/d15696391da84ad0cab96dab19000789.png | Innovus 20.1 Log Viewer 实拍。① 日志文件名，② 启动信息，③ 命令记录。
46,5.5
48,13.6
4.9,16.4
:::

在版图区按 **f** 看全图，用滚轮缩放并单击对象。按下面菜单图 **①②** 打开属性编辑器，再核对窗口中 **② 实例名**和 **③ 库单元类型**。日志可从 **Tools → Log Viewer** 查看。

:::fig innovus-doc-19.png | Edit 菜单实拍。① 打开 Edit，② 选择 Attribute Editor，也可用菜单提示的 Q。
14,8.8
31.7,36
:::

:::fig innovus-doc-34.png | Attribute Editor 实拍。① 对象类型，② 实例名，③ 库单元类型，④ Close，⑤ 版图上的实例。
58.7,10.4
49.1,21.4
61.7,32.5
88.2,94.4
19,24
:::

重点认识三个区域：Layout Window 用于查看 Die、Core、Standard Cell、Power Ring、Power Stripe、Clock Tree 和 Signal Route；Command Console 用于输入 Tcl 命令；Design Browser 用于查看 Instances、Nets、Ports、Blocks、Macros 等设计对象。

:::fig stage3-docx-lesson1-overview.png | 图 1-4　第 1 课原始教学总览。图内的界面与命令画面是教学示意，跟做请对照本页单独标注的实机截图。
:::

### 七、项目目录组织示例

```text
innovus_lab/
├── input/
│   ├── lef/
│   ├── lib/
│   ├── netlist/
│   └── constraint/
├── scripts/
│   ├── init.tcl
│   ├── floorplan.tcl
│   └── route.tcl
├── run/
├── output/
├── reports/
└── logs/
```

| 目录 | 作用 |
| --- | --- |
| input | 存放输入文件 |
| scripts | 存放 Tcl 操作脚本 |
| run | 运行操作的工作目录 |
| output | 存放设计输出数据 |
| reports | 存放时序、面积等报告 |
| logs | 存放运行日志 |

> 目录说明：以上目录结构是教学项目的组织示例，不是 Innovus 强制要求。实际项目目录可能不同。

### 八、本课知识点总结

| 知识点 | 必须掌握的内容 |
| --- | --- |
| Innovus 的作用 | 数字芯片后端物理实现 |
| LEF | 物理信息 |
| LIB | 时序和功耗信息 |
| Verilog | 门级网表 |
| SDC | 时序约束 |
| Linux | 能够进入项目目录 |
| 环境配置 | 知道如何加载 Cadence 环境 |
| 软件启动 | 能够启动 Innovus |
| GUI | 能够找到布局窗口和命令窗口 |

### 九、课后练习

:::check
- 能够进入 Linux 终端。
- 能够进入自己的 Innovus 项目目录。
- 能够执行 which innovus。
- 能够查看 Innovus 版本。
- 能够启动 Innovus 图形界面。
- 能够找到 Layout Window。
- 能够找到 Command Console。
- 能够说出 LEF 和 LIB 的区别。
:::

### 十、思考题

:::quiz
Innovus 为什么需要 LEF 文件？|LEF 提供单元尺寸、引脚位置和工艺层等物理抽象，帮助工具判断在哪里摆放和布线。
LEF 和 LIB 分别描述什么信息？|LEF 提供物理信息，LIB 提供时序与功耗信息。
Innovus 在 RTL 到 GDS 的流程中处于什么位置？|逻辑综合之后，物理验证、时序签核和最终 GDSII 交付之前。
为什么实际工作中经常使用 Tcl 脚本，而不是全部通过鼠标操作？|Tcl 能把命令、顺序和参数记录下来，重复运行和排查都更方便。
:::

[数字ICer 实验](https://cloud.tencent.cn/developer/article/2194882) · [雪天鱼实验](https://blog.csdn.net/qq_44447544/article/details/122727570) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

[下一课 · 设计导入与初始化](#period-2)

## 第 2 课时｜设计数据导入与数据库初始化（Import Design） {#period-2}

> 课时定位：阶段三：40nm INNOVUS 项目实操；Innovus 的使用（2 课时）第 2 / 2 课时。

### 一、本课目标与流程

本节学习将前端综合产生的门级网表、物理库、时序库和时序约束导入 Innovus，初始化设计数据库，并确认设计能够正常加载。

:::fig stage3-docx-import-flow.png | 图 2-1　设计导入与数据库初始化流程（Word 流程示意）。
:::

### 二、准备设计文件

#### 2.1 项目文件目录示例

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

#### 2.2 输入文件说明

| 文件 | 是否需要 | 用途 |
| --- | --- | --- |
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

> 特别注意：.lib 和 .sdc 通常不是直接填写在 LEF 栏中，而是通过 MMMC 配置文件关联。MMMC 将 Library Set、RC Corner、Delay Corner、Constraint Mode 和 Analysis View 组织起来。

### 三、启动 Innovus 并打开 Import Design {#use-import}

#### 3.1 进入项目运行目录

```bash
cd /your/project/path/40nm_project/run
pwd
ls
```

:::fig innovus-doc-01.png | Linux 实机。① 终端输入位置，② 工作目录，③ 文件管理器。用自己的项目路径和环境脚本。
10,42
86,17
18,22
:::

#### 3.2 启动软件

```bash
innovus
```

用户实际环境为 Cadence Innovus 20.10。启动命令和 UI 模式可能由实验室环境脚本封装。

#### 3.3 找到 Import Design 菜单

常见 GUI 操作路径：File → Import Design...。点击 File 菜单，在下拉菜单中找到 Import Design...，点击后等待设计导入窗口弹出。菜单位置以 Innovus 20.10 本机实际界面为准。

:::fig stage3-docx-innovus-main.png | 图 2-2　学习者的 Innovus 20.10 实拍。① File，② 顶部流程菜单，③ 右下角 Not in Memory。
1,4.1
10.5,4.1
95.8,98.6
:::

:::fig stage3-docx-innovus-main-marked.png | 学习者的 Innovus 20.10 主界面标注实拍。① Floorplan，② Layout Window，③ All Colors，④ Not in Memory。
10.6,4.1
39,43
91.1,16
95.8,98.6
:::

:::fig https://developer.qcloudimg.com/http-save/yehe-7490419/663080b2b1a55c90a72ccb85d375899f.png | Innovus 20.1 File 菜单实拍。① 打开 File，② 点击 Import Design。
10,8.8
40,20.4
:::

> 界面状态说明：学习者提供的主界面截图底部显示 Not in Memory，表示该会话当时没有设计数据库载入内存。因此该截图用于认识菜单和界面区域，不代表设计已导入成功。

### 四、Design Import 窗口字段说明

下面先保留 Word 的字段示意，再用真实 Design Import 窗口定位六组字段。

:::fig stage3-docx-import-fields.png | 图 2-4　Word 的 Design Import 字段教学示意。示例路径和网名用于对照下文。
:::

:::fig https://i-blog.csdnimg.cn/blog_migrate/cae337ad7fb9a4d031b0a76f1930c004.png | Design Import 实拍（DTMF 工程）。① Verilog 网表，② Top Cell，③ LEF，④ I/O 文件，⑤ Power／Ground，⑥ MMMC，⑦ OK。填入自己的项目值。
23,15.7
87,16.7
50,54.7
50,63.3
47,73.3
50,86.5
20,97.6
:::

#### 4.1 Netlist：导入 Verilog 网表

1. 在 Netlist 区域选择 Verilog。
1. 点击 Files 右侧的 ... 按钮。
1. 找到综合输出的门级网表，例如 ../input/netlist/top.v。
1. 确认文件路径；如果网表由多个文件组成，需要将相关 Verilog 文件全部加入，不能遗漏子模块定义。

按实拍图 **①** 选择 Verilog、点文件选择按钮并加入网表。

#### 4.2 Top Cell：设置顶层模块

Top Cell 是顶层模块名称。假设 Verilog 文件中定义 module top(...)，则 Top Cell 应填写 top。它是模块名称，不一定等于文件名。

```verilog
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
| --- | --- |
| Auto Assign | 自动识别顶层模块 |
| By User | 手动指定顶层模块名称 |

如果网表中只有一个顶层设计，可以选择 Auto Assign；如果有多个模块可能成为顶层，建议选择 By User 并手动填写准确名称。

按实拍图 **②** 选择 **Auto Assign** 或用 **By User** 明确给出模块名。

#### 4.3 Technology / Physical Libraries：导入 LEF

选择 LEF Files，点击右侧 ...，按项目实际文件添加。教学示例的导入顺序如下：

| 顺序 | 文件 | 作用 |
| --- | --- | --- |
| 1 | tech.lef | 定义工艺层、Via、制造网格等技术信息 |
| 2 | stdcells.lef | 定义标准单元物理尺寸、Pin 和 OBS |
| 3 | macros.lef | 有 SRAM、ROM 等宏单元时加入对应 LEF |

> 导入顺序：Technology LEF 放在前面，再指定标准单元 LEF 和 Block / Macro LEF。具体文件名按项目实际库文件为准。

按实拍图 **③** 录入 LEF 清单，逐项核对顺序。

#### 4.4 Floorplan：IO Assignment File

IO Assignment File 用于指定 IO 管脚排列文件，例如 ../input/constraint/top.io。它可能描述输入输出端口的位置、所在芯片边、排列顺序及部分物理约束。如果项目提供 .io 文件，可在此选择；如果没有，可以按项目流程留空，后续再进行 IO Pin Placement。不要把 SDC 文件放在这里。

按实拍图 **④** 填 I/O 文件路径。

#### 4.5 Power：设置电源网络

| 字段 | 含义 | 教学示例 |
| --- | --- | --- |
| Power Nets | 电源网络 | VDD |
| Ground Nets | 地网络 | VSS |
| CPF File | 低功耗配置文件 | design.cpf |

VDD、VSS 是示例名称。实际项目可能使用 VDDC、VSSC、VDD1 等不同名称，必须与项目网表、库及电源配置保持一致。若项目没有使用 CPF，则不需要随意填写。

按实拍图 **⑤** 核对项目的电源和地命名。

#### 4.6 Analysis Configuration：导入 MMMC 文件

找到 MMMC View Definition File，填写项目提供的 MMMC 配置文件，例如 ../mmmc/viewDefinition.tcl。

:::fig stage3-docx-mmmc.png | 图 2-5　MMMC 配置关系（Word 概念示意）。
:::

| MMMC 对象 | 需要认识的内容 |
| --- | --- |
| Library Sets | 时序库集合，例如 slow、fast |
| RC Corners | RC 寄生参数工艺角，例如 rc_best、rc_worst |
| Delay Corners | 时序分析角 |
| Constraint Modes | 时序约束模式，例如 functional、scan |
| Analysis Views | 综合分析视图，例如 setup、hold |

:::fig https://developer.qcloudimg.com/http-save/yehe-7490419/1a2af79f694cbe452c851de7204e1907.png | MMMC Browser 实拍。① Analysis Views，② Setup，③ Hold，④ Library Sets，⑤ RC Corners，⑥ Constraint Modes 的 SDC。
25,6.7
25,8.7
26,10.5
70.5,7
67,30
69,83
:::

检查是否成功读取 LIB、SDC、RC Corner，并确认存在有效的 Setup View 和对应的 Hold View。如果项目已经提供完整 MMMC 文件，通常不需要在 Browser 中重新创建全部配置，只需检查配置是否正确。

按实拍图 **⑥** 选 viewDefinition 文件，再用 MMMC Browser 核对 Setup 和 Hold。

### 五、正式导入设计

确认实拍导入窗口的 **①–⑥** 后，点击 **⑦ OK**。

回到 Design Import 窗口，确认 Verilog 文件路径、Top Cell、LEF 文件及顺序、电源与地网络名称、MMMC 配置文件均正确后，点击 OK。

> GUI 与 Tcl 两种入口：通过 GUI 点击 OK 会启动导入与初始化过程，不需要在同一流程里再额外执行一次 init_design。若采用 Tcl 脚本方式导入，则需要在脚本中执行 init_design。

### 六、导入完成后检查设计 {#use-verify-restore}

#### 6.1 查看主界面

导入成功后，Design Import 窗口关闭，设计显示在 Innovus 主窗口。若设计尚未 Floorplan，Layout Window 的显示内容可能较少；不要期待已经出现完整的布局布线。

:::fig https://i-blog.csdnimg.cn/blog_migrate/00c85198c6a0778cf70b7e9cedef49d2.png | DTMF 导入后的 Innovus 实拍。① 标题栏，② 版图区。使版图区获得焦点再按 f。
53,3.4
48,56
:::

#### 6.2 让设计适应窗口

1. 在 Layout Window 中点击，使其获得焦点。
1. 按键盘 f，执行 Fit Design，让设计适应当前显示窗口。

#### 6.3 打开 Design Browser 并展开对象

```text
Tools → Design Browser
```

在 Design Browser 中查看 Ports、Nets、StdCells 等设计对象，展开节点查看对象列表。

:::fig https://i-blog.csdnimg.cn/blog_migrate/b45f8525a60d506e439e0b7d79a4e410.png | DTMF 工程的 Design Browser 实拍。① 顶层设计，② 端口与网络，③ 模块及各层级对象。
67,22
38,38
74,70
:::

| 对象 | 含义 |
| --- | --- |
| Ports | 设计输入输出端口 |
| Nets | 设计连接网络 |
| StdCells | 标准单元实例 |

### 七、Tcl 脚本方式导入设计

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

> 脚本注意事项：macros.lef 如果没有宏单元可以从 LEF 列表中去掉；VDD、VSS、top 均为示例名称。项目有 IO 文件或 CPF 时，按项目配置增加相应初始化设置。

#### 7.1 执行 Tcl 脚本

```bash
cd ../scripts
vim init_design.tcl

# 回到 run 目录
cd ../run
innovus
```

在 Innovus 命令窗口执行：

```tcl
source ../scripts/init_design.tcl
```

也可以在启动时通过脚本方式执行：

```bash
innovus -files ../scripts/init_design.tcl
```

启动参数和命令行为以本机 Innovus 20.10 环境为准。

:::fig innovus-doc-08.png | Innovus 命令窗口实拍。① 工具提示符，② Tcl 输入位置。图中的恢复命令用于辨认输入区。
8,67
49,70
:::

:::fig https://i-blog.csdnimg.cn/blog_migrate/d15696391da84ad0cab96dab19000789.png | Innovus 20.1 Log Viewer 实拍。① 日志文件名，② 启动信息，③ 命令记录。
46,5.5
48,13.6
4.9,16.4
:::

### 八、常见错误及解决方法

| 报错现象 | 常见原因 | 解决方法 |
| --- | --- | --- |
| Cannot find top cell | 顶层模块名称错误 | 检查 Top Cell |
| Cannot find LEF cell | LEF 缺少对应单元 | 检查标准单元库 |
| Timing is not defined for cell | LIB 缺少对应时序信息 | 检查 LIB 与 LEF 对应关系 |
| Cannot read MMMC file | MMMC 文件路径错误 | 检查文件路径 |
| No clock defined | SDC 没有正确约束时钟 | 检查 MMMC 和 SDC |
| Power net not found | 电源网络名称不匹配 | 检查 VDD / VSS 名称 |
| Blackbox module | 子模块定义或宏单元信息缺失 | 检查网表及相关库文件 |

> Warning 与 Error：Warning 不等于 Error。部分纯物理单元可能没有时序信息，需要结合单元用途判断；但未解析黑盒、关键标准单元缺失、MMMC 配置失败等问题不能忽略。

### 九、本课实操考核

:::check
- 准备好门级 Verilog 网表。
- 确认顶层模块 Top Cell 名称。
- 找到 Technology LEF 和 Standard Cell LEF。
- 确认 LEF 导入顺序。
- 确认 VDD 和 VSS 网络名称。
- 导入 MMMC 配置文件。
- 通过 File → Import Design 导入设计。
- 在 Design Browser 中查看 Ports、Nets、StdCells。
- 执行 checkDesign -netlist。
- 检查 init_design 的日志和警告。
:::

### 十、本课知识总结

| 命令或功能 | 作用 |
| --- | --- |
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

:::quiz
Top Cell 等于网表文件名吗？| 应填写顶层模块的真实名称，按网表和项目清单确认。
技术 LEF 为什么先读？| 后续单元 LEF 会引用其中定义的工艺层和物理规则。
LIB 与 SDC 在哪个配置里关联？| 在本次导入的 MMMC 配置中关联。
导入后如何核对设计？| 查标题和 Design Browser，再对照网表检查、时序检查和本次日志。
:::

[数字ICer 实验](https://cloud.tencent.cn/developer/article/2194882) · [雪天鱼实验](https://blog.csdn.net/qq_44447544/article/details/122727570) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

### 保存与恢复参考 {#period-2-restore}

需要跨会话继续时，可用项目的保存流程留一个导入后的检查点，另开会话恢复。 [实际 Save Design 与 Restore Design 窗口](https://s2.smu.edu/~manikas/CAD_Tools/CPR/lib/Innovus_PR_Tutorial2019Feb.pdf#page=10)

[下一课：Floorplan 基础](/lesson/03-05-floorplan/#why)
