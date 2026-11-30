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

这一课先回答三个问题：Innovus 在流程中做什么，需要什么文件，怎样启动并认出几个常用窗口。课程以 Word 中记录的 **Innovus 20.10** 为参考，启动方式以实验室环境为准。

### 1. 认识 Innovus 在流程中的位置

:::fig stage3-docx-rtl-to-gds.png | Word 课件流程示意图。Innovus 位于逻辑综合之后，物理验证和时序签核之前。
:::

综合工具把 RTL 转成门级网表。Innovus 读取网表和库，给单元确定位置，再生成物理连接。阶段三按这个顺序练习：**Floorplan 划空间 → Powerplan 做供电 → Placement 放单元 → CTS 建时钟树 → Route 做布线 → ChipFinish 收尾**。时钟和布线优化分别放在对应步骤之后。

### 2. 先认识五类输入

| 文件 | 读它是为了什么 |
|---|---|
| Verilog `.v` | 了解门级单元及其连接 |
| LEF `.lef` | 了解工艺层、单元大小和引脚位置 |
| Liberty `.lib` | 了解单元延迟、建立保持参数和功耗 |
| SDC `.sdc` | 了解时钟周期与输入输出等时序约束 |
| RC 技术文件 | 提供估算或提取线电阻、电容所需的工艺数据 |

:::fig stage3-docx-lef-lib.png | Word 课件概念示意。以 DFF 为例，LEF 描述尺寸和引脚的位置，LIB 描述时序与功耗特性。
:::

### 3. 在 Linux 中启动 Innovus {#period-1-terminal}

:::fig innovus-doc-01.png | 站内真实 Linux 桌面。① 终端输入位置，② work 目录，③ 文件管理器中的项目文件区域。
10,42
86,17
18,22
:::

1. **图中①** 打开终端，进入自己的项目目录，用 `pwd` 确认路径，用 `ls` 查看内容。图中②展示历史课件的练习目录。
2. 在同一个终端加载实验室给的环境脚本，再检查 `which innovus`。找到程序后启动。下面的目录和脚本路径是 Word 中的写法示例。

```bash
# 在 Linux 图形桌面的终端运行，路径换成自己的项目和环境脚本。
cd ~/work/innovus_lab
pwd
ls
source /path/to/cadence_setup.sh
which innovus
innovus
```

若实验室用 C Shell，按实验室说明在对应 shell 加载 `.csh` 脚本。见到 `command not found` 先核对环境脚本。见到许可证错误再查授权。版本可以从启动信息或 **Help → About** 查看。

:::fig https://i-blog.csdnimg.cn/blog_migrate/ba3ae65e20c615f70a94c3c09163f741.png | Innovus 20.1 实机启动例。① Linux 启动命令，② 版本，③ 授权消息，④ Not in Memory。此例的授权消息显示 Denied。
44.9,33.8
9.7,59.8
39.1,75.5
91.8,96.6
:::

### 4. 找到布局窗口、命令窗口和设计浏览器 {#use-interface}

:::fig innovus-doc-09.png | Innovus 已载入 leon 的站内实机图。① 菜单，② 缩放工具组，③ Layout Window，④ All Colors 显示面板，⑤ Tools 菜单。
9,7.8
26.5,10.4
36,53
91.6,22.8
37.4,8.1
:::

- **图中①–④** 菜单和工具栏用于打开功能，Layout Window（版图区）显示对象，All Colors 用来切换对象和图层显示。先把鼠标焦点放到版图区，再按本机的 **F** 或点 Fit，使已载入的设计适应窗口。
- **图中⑤** 从 **Tools → Design Browser** 查看实例、网络和端口。图形会话显示 `Not in Memory` 时，先在第 02 课完成导入，才能练习点选对象。

:::fig innovus-doc-08.png | 站内真实工具终端。① Innovus 提示符，② 输入 Tcl 的位置。图中的恢复命令仅用来辨认命令窗口。
8,67
49,70
:::

工具提示符接收 Innovus Tcl。启动日志通常在启动终端或指定的日志文件中查看。初学先记住两个位置：**版图区看图，Innovus 命令窗口输 Tcl**。

### 小结与练习

项目示例按用途分目录：`input/` 放网表、库和约束，`scripts/` 放 Tcl，`run/` 里运行，`output/` 放结果，`reports/` 和 `logs/` 保存报告与日志。目录名以实际项目为准。

:::check
- 能在终端进入项目目录并用 `which innovus` 找到程序。
- 能启动 Innovus、查看版本并指出版图区和 Tcl 提示符。
- 能用一句话分别解释 LEF 和 LIB。
:::

:::quiz
Innovus 接在 RTL 之后的哪一步？| 逻辑综合之后，使用门级网表及物理、时序数据做后端物理实现。
DFF 的大小和引脚位置去哪里看？| 查该库的 LEF。
DFF 的 CLK 到 Q 延迟去哪里看？| 查对应工艺角的 Liberty 时序库。
为什么项目会用 Tcl 脚本？| 可以把重复操作和参数固定下来，便于重跑和排查。
:::

启动实机图来自雪天鱼的 Innovus 实验，本站添加步骤标号。 [原文](https://blog.csdn.net/qq_44447544/article/details/122727570) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## 第 2 课时｜设计数据导入与数据库初始化 {#period-2}

本课把网表、物理库和时序配置导入 Innovus，再用 Design Browser 和基础检查确认设计已载入。GUI 和 Tcl 是两种操作入口，选其中一种练习。

### 1. 准备本次导入的文件

| 示例输入 | 本课要核对的内容 |
|---|---|
| `top.v` | 门级网表及所有需要的子模块文件。Top Cell 是网表里的模块名 |
| `tech.lef`、`stdcells.lef`、`macros.lef` | 顺序为技术 LEF、标准单元 LEF、项目用到的宏 LEF |
| `slow.lib`、`fast.lib`、`top.sdc`、RC 文件 | 由项目的 MMMC 配置关联时序库、约束和 RC 数据 |
| `viewDefinition.tcl` | 项目提供的 MMMC 文件。核对要用的 Setup／Hold 视图 |
| `top.io`、电源／地、CPF | 按项目填写。有 I/O 分配文件或低功耗 CPF 时才选择对应文件 |

举例：在项目 `run/` 中工作时，网表可写成 `../input/netlist/top.v`，MMMC 配置可写成 `../mmmc/viewDefinition.tcl`。

### 2. 用 GUI 导入 {#use-import}

:::fig https://developer.qcloudimg.com/http-save/yehe-7490419/663080b2b1a55c90a72ccb85d375899f.png | Innovus 20.1 实拍。① File 菜单，② Import Design。
10,8.8
40,20.4
:::

1. 进入项目的 `run/` 并启动 Innovus。按**第一张图①②**打开 **File → Import Design…**。进入表单后对照下面的字段。

:::fig https://i-blog.csdnimg.cn/blog_migrate/cae337ad7fb9a4d031b0a76f1930c004.png | DTMF 项目的实际导入窗口。① Verilog 文件，② Top Cell，③ LEF，④ I/O 文件，⑤ Power／Ground，⑥ MMMC，⑦ OK。实训填写自己的项目值。
23,15.7
87,16.7
50,54.7
50,63.3
47,73.3
50,86.5
20,97.6
:::

2. **①②** 选 Verilog 和正确的网表。使用 **By User** 时填项目发布的顶层模块名，例如模块声明里的 `top`。
3. **③④** 添加 LEF。项目提供 `.io` 时，填到 **IO Assignment File**。SDC 在 MMMC 中关联。
4. **⑤⑥** 填项目电源网与地网，再选 MMMC 配置。图里的 `VDD/VSS` 属于 DTMF 示例。MMMC 的分析视图由**延迟角和约束模式**组成，本课确认项目要求的 Setup 与 Hold 视图能加载。
5. **⑦** 点 **OK** 开始导入。等工具返回提示符后，回到版图区按 **F** 适配窗口。GUI 已完成初始化时，可以直接检查设计。

:::fig https://i-blog.csdnimg.cn/blog_migrate/00c85198c6a0778cf70b7e9cedef49d2.png | DTMF 导入后的实际 Innovus 窗口。① 标题栏，② 版图工作区。先确认当前设计，再把焦点移到版图区按 F。
53,3.4
48,56
:::

### 3. 查看设计对象和日志 {#use-verify-restore}

:::fig https://i-blog.csdnimg.cn/blog_migrate/b45f8525a60d506e439e0b7d79a4e410.png | DTMF 工程的实际 Design Browser。① 顶层设计，② 端口与网络，③ 子模块。图中的名称和数量属于此工程。
67,22
38,38
74,70
:::

1. 从 **Tools → Design Browser** 打开树。①检查顶层，②展开端口和网络，③查看模块或标准单元实例。不同层次可能显示 `Terms`、`Ports`、`Modules` 或 `StdCells`。
2. 回到第 01 课的 Innovus 命令位置，运行 `checkDesign -netlist` 核对网表。用 `check_timing -verbose` 查看时钟和约束检查，读本次日志的报错及上下文。

### 4. 用 Tcl 导入同一份数据

```tcl
# 在项目 run 目录启动的全新 Innovus 经典界面会话执行。
# 下方是 Word 的教学路径，网表、顶层、LEF、MMMC 和网名用项目值替换。
set init_verilog {../input/netlist/top.v}
set init_top_cell {top}
set init_lef_file {
    ../input/lef/tech.lef
    ../input/lef/stdcells.lef
    ../input/lef/macros.lef
}
set init_mmmc_file {../mmmc/viewDefinition.tcl}
set init_pwr_net {VDD}
set init_gnd_net {VSS}
init_design
checkDesign -netlist
check_timing -verbose
```

无宏的项目按库清单省去 `macros.lef`。可将这段保存为 `../scripts/init_design.tcl`，在 Innovus 提示符输入 `source ../scripts/init_design.tcl`，或从 Linux 终端用 `innovus -files ../scripts/init_design.tcl` 启动。两种方式任选。已用 GUI 导入的会话直接做检查。

| 遇到的问题 | 先检查 |
|---|---|
| 顶层找不到 | Top Cell 的大小写和所选网表 |
| 找不到 LEF 单元或出现未解析黑盒 | 所需的标准单元、宏 LEF 和子模块文件 |
| 找不到 MMMC 文件或没有预期时钟 | view 文件路径、其中引用的 SDC 及其目标端口 |
| 电源网找不到或单元缺时序信息 | 项目网名、被引用的 LIB 和单元用途 |

:::check
- 能用一个入口导入设计，核对 Top、LEF 顺序和 MMMC。
- 能在 Design Browser 找到端口、网络和实例。
- 能执行网表检查，并说明一条相关提示该查哪个文件。
:::

:::quiz
Top Cell 等于网表文件名吗？| 应填写顶层模块的真实名称，按网表和项目清单确认。
技术 LEF 为什么先读？| 后续单元 LEF 会引用其中定义的工艺层和物理规则。
LIB 与 SDC 在哪个配置里关联？| 在本次导入的 MMMC 配置中关联。
导入后如何核对设计？| 查标题和 Design Browser，再对照网表检查、时序检查和本次日志。
:::

实机图来自数字ICer 和雪天鱼的公开实验记录。图中的 DTMF 参数用于认字段。 [数字ICer 实验](https://cloud.tencent.cn/developer/article/2194882) · [雪天鱼实验](https://blog.csdn.net/qq_44447544/article/details/122727570) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

### 保存与恢复参考 {#period-2-restore}

需要跨会话继续时，可用项目的保存流程留一个导入后的检查点，另开会话恢复。 [实际 Save Design 与 Restore Design 窗口](https://s2.smu.edu/~manikas/CAD_Tools/CPR/lib/Innovus_PR_Tutorial2019Feb.pdf#page=10)

[下一课：Floorplan 基础](/lesson/03-05-floorplan/#why)
