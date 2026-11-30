---
id: 03-32-innovus-lesson1
no: 33
stage: 3
title: 第 1 课时｜认识 Innovus 与后端流程
en: Lesson 1: Getting Started with Innovus
hours: 0
tags: [Innovus, 40nm, 项目实操]
summary: 工具全称：Cadence Innovus Implementation System。它是 Cadence 公司开发的数字芯片物理实现工具，面向先进工艺的数字后端实现，工作位置通常在 RTL 之后、G
---

## 第 1 课时｜认识 Innovus 与后端流程 {#l1}

课时定位：阶段三：40nm INNOVUS 项目实操；Innovus 的使用（2 课时）第 1 / 2 课时。

#### 一、课程目标

- 了解 Innovus 在后端设计流程中的作用与特点。
- 掌握 Innovus 的启动、工作环境配置与基本界面。
- 学会基本的设计数据加载与查看操作（read、check、浏览）。
- 为后续 Floorplan、Power、Placement 等操作打好基础。

#### 二、本课内容大纲

- Innovus 工具简介与流程中的位置
- 启动 Innovus 与工作环境配置
- Innovus 图形界面（GUI）介绍
- 加载设计数据（LEF / DEF / Verilog / Lib 等）
- 基本查看操作（缩放、选择、查看属性等）
- 小结与课后练习

#### 三、Innovus 简介

工具全称：Cadence Innovus Implementation System。它是 Cadence 公司开发的数字芯片物理实现工具，面向先进工艺的数字后端实现，工作位置通常在 RTL 之后、GDSII 之前。

简单理解：前端工程师负责设计芯片逻辑功能；综合工具将 RTL 转换成门级网表；后端工程师使用 Innovus，把门级网表转换成具有物理位置和金属连线的芯片版图。

**3.1 Innovus 的主要功能**

| 工作内容 | Innovus 对应环节 | 说明 |
|---|---|---|
| 布局规划 | Floorplan | 规划 Die、Core、宏单元及布局区域 |
| 电源规划 | Powerplan | 建立电源网络及供电结构 |
| 标准单元布局 | Placement | 确定标准单元的物理位置 |
| 时钟树综合 | CTS | 将时钟分配到触发器等时序单元 |
| 布线 | Route | 建立单元之间的金属连线 |
| 优化 | Opt / OptCTS / OptRoute | 优化时序、拥塞及布线结果 |
| 物理数据输出 | ChipFinish / DEF / GDS | 完成物理设计收尾与版图输出 |

:::fig stage3-l123-1.png | 图 1-1  Innovus 后端物理实现流程
:::

**3.2 Innovus 在 RTL 到 GDSII 流程中的位置**

:::fig stage3-l123-3.png | 图 1-2  数字芯片 RTL 到 GDSII 流程
:::

| 顺序 | 流程 | 主要工具或工作 |
|---|---|---|
| 1 | RTL 设计 | Verilog |
| 2 | 逻辑综合 | Genus / Design Compiler |
| 3 | 后端物理实现 | Innovus |
| 4 | 物理验证、时序签核 | Calibre / Tempus 等 |
| 5 | 最终版图交付 | GDSII |

本阶段重点：本阶段学习的是第三部分：后端物理实现。Innovus 的核心任务是把逻辑设计变成物理设计。

#### 四、使用 Innovus 之前需要准备哪些文件

Innovus 不是打开软件就能直接进行布局布线的工具。它需要读取前面流程产生的数据。

| 文件 | 作用 | 需要理解的内容 |
|---|---|---|
| Verilog（.v） | 门级网表 | 单元之间如何连接 |
| LEF（.lef） | 物理库 | 单元尺寸、引脚、金属层信息 |
| Liberty（.lib） | 时序库 | 单元延迟、时序和功耗信息 |
| SDC（.sdc） | 时序约束 | 时钟周期、输入输出延迟等 |
| RC 技术文件 | 寄生参数模型 | 金属线电阻、电容等 |

:::fig stage3-l123-4.png | 图 1-3  LEF 与 LIB 的信息分工
:::

**4.1 LEF 和 LIB 的区别**

- LEF：告诉 Innovus 单元长什么样、尺寸多大、引脚在哪里，包含物理抽象信息。
- LIB：告诉 Innovus 单元延迟是多少、建立时间和保持时间等参数是多少，包含时序和功耗信息。

例如一个 DFF 单元：LEF 描述 DFF 的物理尺寸以及 CLK、D、Q 引脚的位置；LIB 描述该 DFF 的时序特性，例如 CLK 到 Q 的延迟。

#### 五、Innovus 的启动和环境准备

**5.1 准备 Linux 工作环境**

打开 Linux 终端，进入项目目录。以下路径均为教学示例，需要替换为自己的实际项目路径。

```tcl
cd ~/work/innovus_lab
pwd
ls
```

**5.2 配置 Cadence 环境**

```text
source /path/to/cadence_setup.sh
```

通常由公司或实验室提供环境配置脚本。Bash 环境通常使用 .sh 脚本，C Shell 环境通常使用 .csh 脚本。环境配置用于找到 Innovus 软件安装路径、设置软件运行所需环境变量，以及配置许可证访问环境。

**5.3 检查软件是否配置成功**

```text
which innovus
innovus -version
```

如果环境正常，which innovus 应返回 Innovus 可执行程序路径。若出现 innovus: command not found，通常说明环境变量或软件路径没有配置好；若出现 License Error，需要检查许可证配置及许可证服务器连接。

**5.4 启动 Innovus**

```shell
innovus
```

部分环境也可能使用特定启动选项，例如 Innovus Stylus Common UI 模式；具体以实验室配置和软件版本为准。

#### 六、认识 Innovus 图形界面

Innovus 常见使用方式包括 GUI 图形界面和 Tcl 脚本模式。实际工作中经常结合使用：通过 Tcl 脚本执行 Floorplan、CTS、Route 等流程，再通过 GUI 查看布局和检查问题。

| 区域 | 名称 | 作用 |
|---|---|---|
| ① | Menu / Toolbar | 菜单和常用操作工具 |
| ② | Design Browser | 查看设计中的实例、网络、端口等 |
| ③ | Layout Window | 查看芯片物理布局和布线 |
| ④ | Layer Control | 控制不同金属层的显示 |
| ⑤ | Command Console | 输入 Tcl 命令 |
| ⑥ | Message / Log | 查看执行信息、警告和错误 |

重点认识三个区域：Layout Window 用于查看 Die、Core、Standard Cell、Power Ring、Power Stripe、Clock Tree 和 Signal Route；Command Console 用于输入 Tcl 命令；Design Browser 用于查看 Instances、Nets、Ports、Blocks、Macros 等设计对象。

:::fig stage3-l123-5.png | 图 1-4  第 1 课原始教学总览图：课程目标、Innovus 流程、启动方式、GUI 与输入数据
:::

#### 七、项目目录组织示例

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
|---|---|
| input | 存放输入文件 |
| scripts | 存放 Tcl 操作脚本 |
| run | 运行操作的工作目录 |
| output | 存放设计输出数据 |
| reports | 存放时序、面积等报告 |
| logs | 存放运行日志 |

目录说明：以上目录结构是教学项目的组织示例，不是 Innovus 强制要求。实际项目目录可能不同。

#### 八、本课知识点总结

| 知识点 | 必须掌握的内容 |
|---|---|
| Innovus 的作用 | 数字芯片后端物理实现 |
| LEF | 物理信息 |
| LIB | 时序和功耗信息 |
| Verilog | 门级网表 |
| SDC | 时序约束 |
| Linux | 能够进入项目目录 |
| 环境配置 | 知道如何加载 Cadence 环境 |
| 软件启动 | 能够启动 Innovus |
| GUI | 能够找到布局窗口和命令窗口 |

#### 九、课后练习

- □ 能够进入 Linux 终端。
- □ 能够进入自己的 Innovus 项目目录。
- □ 能够执行 which innovus。
- □ 能够查看 Innovus 版本。
- □ 能够启动 Innovus 图形界面。
- □ 能够找到 Layout Window。
- □ 能够找到 Command Console。
- □ 能够说出 LEF 和 LIB 的区别。

#### 十、思考题

- Innovus 为什么需要 LEF 文件？
- LEF 和 LIB 分别描述什么信息？
- Innovus 在 RTL 到 GDS 的流程中处于什么位置？
- 为什么实际工作中经常使用 Tcl 脚本，而不是全部通过鼠标操作？
