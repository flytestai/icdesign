---
id: 03-32-innovus-lesson1
no: 33
stage: 3
title: 第 1 课时｜认识 Innovus 与后端流程
en: Lesson 1: Getting Started with Innovus
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 工具全称 Cadence Innovus Implementation System。本课从零讲清：真实项目的五个标准目录、flow 与 scripts 的分工、集群作业系统 bsub/bjobs/bkill、启动三个参数、innovus 生成的三个日志文件、saveDesign 存成 .enc 目录、13 个常用快捷键，以及工具箱/结构浏览/违例三个必用窗口。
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

:::fig proj-image1.png | 图 1-5 真实项目的目录结构。左边是项目根目录下的五个文件夹，右边是 flow / scripts 的关系——flow 是跑整个流程的脚本，scripts 是各个环节的脚本，两者都属于「代码」。
:::

**7.1 真实工程的五个标准目录**

上面那张是教学简化版。真实项目里，目录划分更严格，因为好几个人要同时在一个项目上干活，目录乱了会互相踩。最常见的五个：

| 目录 | 存什么 | 谁往里放东西 |
|---|---|---|
| `data` | 所有 db 数据、网表、SDC、lib、lef、techfile | 后端自己 + 前端交付 |
| `rpts` | 所有报告：时序报告、DRC 报告、LVS 报告 | 工具自动生成 |
| `logs` | 工具运行过程中产生的日志文件 | 工具自动生成 |
| `scripts` | 各个环节的 Tcl 脚本 | 后端自己写 |
| `work` | 启动 Innovus 的目录（**仅课程练习用**） | 自己建 |

**为什么单独说 `work`** 实际生产项目里**没有这个目录**。公司是把任务提交到服务器集群上跑的（下面 7.3 讲），不是自己找个目录起工具。课程里用 `work` 是因为你在本机练习，需要一个地方启动 Innovus。

**7.2 flow 和 scripts 的区别**

初学者常把这两个混在一起，其实分工不同：

- **flow**：跑**整个 PR 流程**的脚本。从 init_design 一路到 route，按顺序把每个阶段串起来，中间还带断点续跑、错误处理。
- **scripts**：**每个环节**的脚本。floorplan.tcl、place.tcl、cts.tcl，各自只干一件事，由 flow 去调用。

**工程分工** flow 通常由专门的部门（或资深工程师）编写和维护，一线后端工程师主要写 scripts，然后把脚本挂到 flow 上。你进公司第一周，多半是先读懂别人的 flow，再往里填自己的 scripts。

**7.3 公司服务器怎么跑任务：bsub 作业系统**

个人练习是本机直接敲 `innovus`。真实公司里，芯片规模大、内存需求高，都是把任务**提交到集群**排队跑。

```shell
# 提交任务（LSF 作业系统，最常见的集群调度器）
bsub -q normal -n 4 -R "rusage[mem=32000]" innovus -files run.tcl

# 查自己的任务（-w 是宽格式，看得清任务号）
bjobs -w | grep 你的linux账号名

# 杀掉不需要的任务（先查 job id，再杀）
bkill 12345

# 看整个集群的使用情况（排队多不多、哪些队列空闲）
bqueues
```

| 命令 | 干什么 | 记不住时的提示 |
|---|---|---|
| `bsub` | 提交任务到集群 | sub = submit（提交） |
| `bjobs` | 查任务状态 | jobs = 任务 |
| `bkill` | 杀掉任务 | kill = 杀 |
| `bqueues` | 看队列情况 | queues = 队列 |

**为什么要用集群** 一个中等规模的 40nm 设计，Innovus 跑一次 place 可能要 8～20 GB 内存、几十分钟。本机扛不住，而且一个人占着一台机器跑，别人就没法用。提交到集群后，工具在空闲的机器上跑，你这边可以继续干别的。

**踩坑提醒** `bkill` 一定要杀对自己的任务号。集群上几十个人同时跑，杀错别人的任务，对方那一晚上的工作是白干，这种事在项目紧张期是真的会吵架的。

**7.4 启动 Innovus 的三个常用参数**

```shell
# 1) 指定日志文件名（默认叫 innovus.log，加了 -log 可以自己起名）
innovus -log test_0125.log

# 2) 启动后自动执行指定脚本（省得每次手敲一遍 source）
innovus -files scripts/init.tcl

# 3) 指定用几个 CPU 核（默认可能只用 1 个，跑大设计会很慢）
innovus -cpus 2
```

| 参数 | 全称含义 | 什么时候用 |
|---|---|---|
| `-log` | log，日志 | 同时跑多个实验，用不同日志名区分 |
| `-files` | files，脚本文件 | 复跑固定流程、交接脚本 |
| `-cpus` | CPUs，核心数 | 大设计加速；小设计加了也没用 |

**启动后想改核心数** 不需要重启工具：

```tcl
setMultiCpuUsage -localCpu 2
```

`-localCpu` 指的是**本机**用几个核。有些流程还会用到远程机器，那部分参数不在本课范围。

**7.5 启动 Innovus 会生成哪三个文件**

这是新手最容易忽略、出问题时最有用的知识：

| 文件 | 内容 | 什么时候看它 |
|---|---|---|
| `innovus.cmd` | **你敲过的所有命令**，按顺序记录 | 想复现一次成功的操作；或者想查「我刚才到底敲了什么」 |
| `innovus.log` | 工具的行为日志：读了什么文件、报了什么警告 | 怀疑文件没读进去、环境有问题 |
| `innovus.logv` | **详细版**日志，比 .log 细得多 | .log 里看不出原因时，去 .logv 里翻 |

**实用技巧** 如果一次跑成功了想做成脚本，不用回忆，直接把 `innovus.cmd` 里的命令复制出来，去掉没用的（比如 `gui_show` 这类纯界面命令），就是一份能跑的脚本。

**7.6 数据保存与读取：saveDesign / restoreDesign**

```tcl
# 保存：把当前数据库存成 .enc 目录
saveDesign data/floorplan_01.enc

# 读取方式一：source（推荐，最稳）
source data/floorplan_01.enc

# 读取方式二：restoreDesign（后面可以跟一个 tile 名称）
restoreDesign data/floorplan_01.enc.dat 当前tile名称
```

:::fig proj-image7.png | 图 1-6 source 方式读取数据库。注意路径要指到 .enc 文件本身。
:::

:::fig proj-image8.png | 图 1-7 restoreDesign 方式读取，后面要跟一个 tile 名称。两种方式读的是同一个数据库。
:::

**saveDesign 之后会生成什么** 不是一个文件，是一个 **`.enc` 目录**，里面装着设计的完整数据库（版图、网表、约束、设置都在里面）。所以：

- 拷贝数据库要给**整个目录**，只拷一个文件是没用的；
- 删数据库也是删整个目录，别以为只是个文件夹就随手清掉。

**两种读取方式怎么选** 日常用 `source`，因为它会按数据库里记录的路径关系正确恢复环境；`restoreDesign` 更常用于流程脚本里做精细控制。**新手记 `source` 一个就够用。**

**7.7 常用快捷键（能省掉大量鼠标点击）**

这一组是每天都在用的，建议打印出来贴显示器边上：

| 快捷键 | 作用 | 记忆联想 |
|---|---|---|
| `z` | 放大 | zoom in |
| `shift + z` | 缩小 | zoom out |
| `f` | 恢复自适应（全图显示） | fit |
| `u` | 回退操作 | undo |
| `shift + u` | 撤销回退（重做） | redo |
| `q` | 打开任意对象属性栏 | query（查询） |
| `g` | 合并模块（group） | group |
| `shift + g` | 拆开模块 | 反操作 |
| `shift + R` | 移动对象 | move |
| `k` | 放尺子（量距离） | 像用尺 |
| `shift + k` | 删除尺子 | 反操作 |
| `a` | 关闭尺子显示 | away |
| `exit` | 退出 Innovus | — |

**为什么 `q` 最重要** 版图上任何一个东西——一个 cell、一根 net、一个 pin——选中后按 `q`，都能弹出它的属性栏，看到它的名字、位置、连接关系、所在层。**这是 debug 时查「这个东西到底是什么」最快的手段**，比去 Design Browser 里翻快得多。

**量尺寸用尺子** `k` 放一把尺，量完 `shift+k` 删掉。尺子放多了会挡住版图，养成量完就删的习惯。

**7.8 三个必须认识的窗口**

文档里给了三张界面截图，对应三个高频使用的窗口：

:::fig proj-image2.png | 图 1-8 做 Floorplan 的工具箱（工具箱里的按钮就是常用命令的图形入口）。
:::

:::fig proj-image3.png | 图 1-9 设计的结构浏览窗口。这里能看到设计里有几个 module、每个 module 下挂了多少实例、多少个 net。
:::

:::fig proj-image4.png | 图 1-10 违例窗口（Violation Browser）。DRC、short、power 的问题都从这里看，是 debug 的主战场。
:::

:::fig proj-image5.png | 图 1-11 违例窗口的另一种视图，按类型分组列出问题条目。
:::

:::fig proj-image6.png | 图 1-12 global power connect 的设置界面。这个在后面 Powerplan 阶段会用到，先知道有这么个地方。
:::

**这三个窗口的分工**

| 窗口 | 回答什么问题 | 什么时候开 |
|---|---|---|
| Floorplan 工具箱 | 有哪些摆布工具可用 | 做 FP 时 |
| 结构浏览 | 设计里有什么、层级怎么分的 | 刚导入设计、找东西时 |
| 违例窗口 | 哪里错了、错了几处 | 每次检查后 |

**给初学者的一句话** 这三个窗口不需要一开始就全部用熟。**先把「违例窗口」用明白**——因为整个后端工作，本质上就是「发现问题 → 修 → 再看违例窗口」。其他两个窗口是用着用着自然就熟了。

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
| 真实目录 | data / rpts / logs / scripts 各存什么 |
| 作业系统 | 会用 bsub / bjobs / bkill / bqueues |
| 启动参数 | -log / -files / -cpus 各管什么 |
| 三个日志 | innovus.cmd（命令）/ .log（行为）/ .logv（详细） |
| 存读数据库 | saveDesign 存成 .enc 目录；source 读回 |
| 快捷键 | z / f / u / q / k 五个最常用的 |
| 三个窗口 | 工具箱 / 结构浏览 / 违例窗口 |

#### 九、课后练习

- □ 能够进入 Linux 终端。
- □ 能够进入自己的 Innovus 项目目录。
- □ 能够执行 which innovus。
- □ 能够查看 Innovus 版本。
- □ 能够启动 Innovus 图形界面。
- □ 能够找到 Layout Window。
- □ 能够找到 Command Console。
- □ 能够说出 LEF 和 LIB 的区别。
- □ 能说出 data / rpts / logs / scripts 四个目录分别存什么。
- □ 能用 `innovus -log 名字.log -cpus 2` 启动一次。
- □ 启动后能找到 innovus.cmd、innovus.log、innovus.logv 三个文件。
- □ 能用 saveDesign 存一版数据库，再用 source 读回来。
- □ 会用 z / shift+z / f 三个键放大缩小和自适应。
- □ 选中一个 cell，按 q 看到它的属性栏。
- □ 用 k 量两个点之间的距离，再 shift+k 删掉尺子。

#### 十、思考题

- Innovus 为什么需要 LEF 文件？
- LEF 和 LIB 分别描述什么信息？
- Innovus 在 RTL 到 GDS 的流程中处于什么位置？
- 为什么实际工作中经常使用 Tcl 脚本，而不是全部通过鼠标操作？
- 为什么真实项目里没有 `work` 目录？如果没有集群，个人该怎么组织练习？
- `innovus.cmd` 和 `innovus.log` 记录的东西有什么不同？什么时候该看哪个？
- 为什么 saveDesign 存出来的是一个目录而不是一个文件？如果只拷走里面最大的那个文件会怎样？
- 按下 `q` 能查到对象属性这件事，为什么在 debug 时特别重要？试着举一个你会用到它的场景。
