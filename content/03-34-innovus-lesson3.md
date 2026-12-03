---
id: 03-34-innovus-lesson3
no: 35
stage: 3
title: 第 3 课时｜Floorplan 基础：Die、Core、Row 与 Site
en: Lesson 3: Floorplan Basics
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Floorplan 中文叫布局规划，是在摆标准单元之前先规划好边界、主体区域和活动空间。本课把最容易混的五个概念讲透：Site 为什么必须是整数倍、Row 为什么非站不可（不在 row 上会导致底层 color 错、引发双曝 DRC）、Port/Pin/Terminal 三个词的区别，以及密度过高的因果链。
---

## 第 3 课时｜Floorplan 基础：Die、Core、Row 与 Site {#l3}

课时定位：阶段三：40nm INNOVUS 项目实操；Floorplan（布局规划）第 1 / 10 课时。

#### 一、本课学习目标

- 理解 Floorplan 中 Die、Core、Core Margin、Row、Site 的定义与作用。
- 知道它们在物理设计中的关系和布局意义。
- 掌握常用的 Floorplan 关键参数，例如利用率。
- 在 Innovus 中建立初始芯片布局并检查结果。

#### 二、Floorplan 是什么

Floorplan 中文叫布局规划。可以把它理解成：在真正摆放标准单元之前，先给芯片规划好边界、主体区域和活动空间。Die 是整块土地的边界；Core 是真正用于主要物理实现的主体区域；Core Margin 是主体区域周围预留的空间；Row 是标准单元摆放行；Site 是标准单元摆放时遵循的基本网格单位。

Floorplan 不只是画一个矩形，还需要考虑芯片面积、宏单元位置、IO 位置、电源网络和后续布线空间。良好的 Floorplan 会影响芯片面积、时序、功耗和布线质量。

:::fig stage3-l123-11.png | 图 3-1  Floorplan 第一讲原始教学总览图：Die、Core、Core Margin、Row、Site 与利用率
:::

#### 三、认识 Die、Core、Core Margin、Row、Site

**3.1 Die（芯片边界）**

Die 是整个芯片的物理边界，决定芯片整体的长和宽。示例：Die Width = 144 μm，Die Height = 144 μm，则 Die Area = 144 × 144 = 20736 μm²。Die Area 不等于标准单元实际占用面积，Die 内部还包含 Core、IO、边缘预留空间等区域。

**3.2 Core（核心区域）**

Core 是芯片内部主要进行物理实现的区域，通常包含 Standard Cells、Hard Macros（例如 SRAM）、Placement Rows 以及其他物理设计对象。标准单元主要在 Core 内部的 Row 中进行摆放。

**3.3 Core Margin（边缘预留空间）**

Core Margin 是 Core 与外部边界之间预留的距离。预留空间可用于电源环、IO 相关连接、电源和信号布线，并避免 Core 过于靠近芯片边缘。Core Margin 并不意味着全部都用于 Power Ring，具体需要根据 IO、供电和布线需求规划。

**3.4 Row（标准单元行）**

Row 是 Core 内部用于摆放标准单元的一行一行的区域。标准单元不能随意放在任意位置，必须满足工艺库规定的摆放高度、方向和网格要求。

**3.5 Site（摆放站点）**

Site 是标准单元摆放所遵循的基本物理网格。一般来说，标准单元高度与 Site 高度相匹配；标准单元宽度通常是 Site 宽度的整数倍；Row 由连续的 Site 组成。Site 尺寸由工艺库 LEF 中的 SITE 定义决定。40nm 不代表所有工艺库的 Site 尺寸都相同，必须读取实际 LEF。

| 概念 | 含义 | 主要用途 |
|---|---|---|
| Die | 芯片整体物理边界 | 决定芯片总尺寸 |
| I/O Boundary | IO 管脚相关边界 | 安排输入输出管脚 |
| Core Margin | Die 与 Core 之间的预留区 | 为电源环、IO 走线、ESD 等留空间 |
| Core | 核心布局区域 | 放置标准单元、宏单元等主要逻辑对象 |
| Row | 标准单元行 | 在 Core 内排列标准单元 |
| Site | 基本摆放站点 | 定义标准单元摆放网格 |

#### 三之一、把 Site / Row / Port / Pin / Terminal 一次讲透

上面是标准定义。但真正做 FP 时容易被这几个词绕晕——尤其 **port、pin、terminal** 三个，名字都像「接口」，实际是三件不同的事。这一节把它们讲透。

**3.6 Site：标准单元的「地基格子」**

Site 是摆放的最小单位。记住一句话就够了：

> **任何 cell 的宽度，一定是 Site 宽度的整数倍。**

为什么？因为标准单元在库里就是按 Site 的整数倍设计的。比如 Site 宽 0.1 μm，那库里只会出现 0.3 μm、0.5 μm 宽的单元，不会出现 0.35 μm 的。

:::fig proj-image10.png | 图 3-2 Site 与 cell 的关系。Site 是地面上的格子，cell 必须落在整格上，宽度是格子的整数倍。
:::

**如果 Cell 宽度不是整数倍会怎样** 摆不上去。工具会报 legalize 错误，或者自动把它挪到最近的合法位置——挪的过程就可能造成后面的 overlap（重叠）和拥塞。

**3.7 Row：Cell 只能站在 Row 上**

Row 是 Core 里一行一行的带状区域，高度等于标准单元的高度。

:::fig proj-image11.png | 图 3-3 Row 约束 cell 的摆放。cell 必须摆在 row 上，行高就等于 stdcell 的高度。
:::

**为什么必须站 Row 上** 三个实际原因：

| 原因 | 说明 |
|---|---|
| 电源轨要对齐 | 每个 cell 的 VDD/VSS 引脚在固定高度，只有站同一行才能连成一条 |
| 井（well）要连续 | cell 里的 N 阱/P 阱必须行行相连，否则器件无法工作 |
| 光刻要规整 | 底层图形必须落在规则网格上，否则曝光出问题 |

**不在 Row 上会怎样**——这是文档里特别点出的一个真实故障：

> 如果 cell 不在 row 上，就是**没有 legalize**，会导致**底层 color 不对**，引发 base DRC 问题（double patterning）。

这句话信息量很大，拆开解释：

- **legalize（合法化）**：工具把 cell 挪到合法位置的动作。没 legalize 就是位置非法。
- **color**：先进工艺里，同一层金属要分两种「颜色」交替排列（这叫 double patterning，双重曝光）。颜色是按位置算出来的。
- **位置不对 → 颜色算错 → 光刻掩模错 → DRC 报错**。

**怎么修** 文档给的方法很实用：

| 情况 | 做法 |
|---|---|
| 数量不多 | 手动挪到 row 上（手动 legalize） |
| 数量较多 | 用 `Legalize placement` 让工具自动全片合法化 |

**3.8 Port、Pin、Terminal：三个词，一件事的三层**

这是最容易混的地方。用一句话先分清：

> **Port 是模块的门口，Pin 是单元自己的引脚，Terminal 是门口那条实际铺出去的金属。**

:::fig proj-image12.png | 图 3-4 Port：整个模块对外的信号接口，就是模块的「大门」。
:::

**Port（端口）** —— 站在**模块**这一层看：整个模块对外有几个信号进来、几个信号出去。比如 top 模块有 clk、rst_n、addr[3:0] 这些口。

:::fig proj-image13.png | 图 3-5 Pin：标准单元或 mem 自己的输入输出引脚，是「元器件腿」这一层。
:::

**Pin（引脚）** —— 站在**元件**这一层看：一个 NAND 门有两个输入脚一个输出脚，一个 SRAM 有一堆地址、数据、控制脚。**Port 是模块级的，Pin 是元件级的**，这是两者的根本区别。

:::fig proj-image14.png | 图 3-6 Terminal：为了让 port 的逻辑连接变成物理连接，需要创建一段金属（metal shape），这段金属就是 terminal。
:::

**Terminal（终端）** —— 这一层最抽象：port 只是个**逻辑上的名字**，工具只知道「模块有个叫 din 的口」，但「din 在版图上具体是什么形状、在哪一层金属上」是不知道的。要让它变成**物理的、能连线的**东西，就得给它在版图上铺一段金属。**这段金属就是 terminal。**

**三者的关系，用一句话串起来：**

```text
Port（逻辑上的口）
  ↓ 要落地
Terminal（在版图上铺一段金属，把口变成实体）
  ↓ 这段金属上真正能接线的位置
Pin（实际接线点）
```

| 词 | 层级 | 是什么 | 在版图上能看到吗 |
|---|---|---|---|
| Port | 模块级 | 逻辑信号接口的名字 | 看不见（只是个名字） |
| Terminal | 模块级 | 把 port 落成一段金属 shape | 看得见（一段金属） |
| Pin | 元件级 | 单元自己的引脚 | 看得见（一个小方块） |

**工程上的意义** 你做 IO Pin 规划时，实际上是在做两件事：**决定 port 摆在哪条边上**（逻辑规划），**以及在版图上给每个 port 铺出 terminal**（物理实现）。只摆 port 不铺 terminal，工具连不上线。

**3.9 Cell Density：密度高了会出什么事**

Cell Density 是单元在区域内的密集程度。

:::fig proj-image15.png | 图 3-7 Cell density：单元的密度，颜色越深表示该区域单元越挤。
:::

**密度过高会连锁出三个问题**（文档里点出了因果链）：

```text
Density 过高
  ↓
routing resource（绕线资源）不足
  ↓
线绕不通 → 出现 short（短路）
```

**为什么密度高就绕不通** 因为每个 cell 都要接电源和信号线，cell 挤在一起，留给线的通道就窄了。工具的布线器找不到路，要么绕远（线长增加、时序变差），要么硬挤（和旁边的线短路）。

**记住这条因果链的意义**：以后你看到 route 阶段大量 short，**第一反应不该是「布线器不行」，而是回头看 Place 阶段的 density 是不是太高了**。问题往往在更早的阶段就埋下了。

#### 三之二、Innovus 的几种视图

做 FP 时要在不同视图之间切换，先认识一下：

:::fig proj-image9.png | 图 3-8 Innovus 的几种视图。同一份设计，可以按物理版图看、按连接关系看、按层级看，切换视图是为了看清不同的问题。
:::

| 视图 | 看到什么 | 什么时候用 |
|---|---|---|
| 物理视图（Layout） | 版图：cell、macro、走线、电源 | 看摆得好不好、有没有挤在一起 |
| 层级视图 | 模块的树状结构 | 找某个子模块在哪 |
| 连接视图 | net 和它连了哪些引脚 | 查某根线为什么绕得远 |

**给初学者** 一开始只会用物理视图就够了。等你开始 debug「为什么这根线绕成这样」，才会真正需要另外两个。

#### 四、Core Utilization（核心利用率）

**4.1 利用率定义与公式**

Core Utilization 用于衡量 Core 区域的拥挤程度。基础教学计算公式为：

Utilization = 标准单元总面积 ÷ Core 面积 × 100%

例如：Core 面积为 10000 μm²，标准单元总面积为 6500 μm²，则利用率为 6500 ÷ 10000 × 100% = 65%。含宏单元、Blockage 等复杂设计时，Innovus 的不同利用率指标可能有不同统计口径。

**4.2 利用率太高或太低的影响**

| 利用率情况 | 可能影响 |
|---|---|
| 较高 | 单元密集、布线空间不足，可能出现拥塞，影响时序和布线收敛。 |
| 较低 | 布局空间较大，通常更容易布线，但面积可能增大，连线距离也可能变长。 |

教学时可将 60%–80% 作为讨论范围，65%–75% 作为常见初始参考范围；这些不是 40nm 工艺的强制标准。实际设计要根据宏单元数量、金属层资源、时序要求和历史项目经验调整。

**4.3 利用率计算练习**

假设标准单元总面积为 10000 μm²，目标利用率为 65%，Core 长宽比 H/W = 1。

```text
A_core = 10000 / 0.65 = 15384.62 um^2
W = H = sqrt(15384.62) ≈ 124.03 um
```

| 参数 | 计算结果 |
|---|---|
| Core Width | 约 124.03 μm |
| Core Height | 约 124.03 μm |
| Core Area | 约 15384.62 μm² |
| Utilization | 65% |

如果 Core 四周各预留 10 μm，且采用相对于 Die Boundary 的间距，则 Die Width = 124.03 + 10 + 10 ≈ 144.03 μm，Die Height 也约为 144.03 μm。这是简化计算，实际 Innovus 会受到 Site、Row、制造网格等因素影响，最终尺寸可能调整。

#### 五、Innovus GUI 实操：打开 Specify Floorplan

本课的实操目标是在 Innovus 中建立初始芯片布局，设置 Die 尺寸、Core 尺寸和利用率，并在 Layout Window 中查看结果。操作菜单以学习者提供的 Innovus 20.10 界面为准。

**5.1 第一步：找到 Floorplan 菜单**

在软件顶部菜单栏点击 Floorplan，在下拉菜单中找到 Specify Floorplan... 并点击。

:::fig stage3-l123-8.png | 图 3-9  基于学习者 Innovus 20.10 主界面的标注图：顶部 Floorplan 菜单已标出
:::

截图状态：学习者上传的主界面当时显示 Not in Memory。实际执行 Specify Floorplan 前，必须先确保设计数据库已经成功加载。

**5.2 第二步：认识 Specify Floorplan 窗口**

下面是根据本课字段整理的窗口示意图，用于帮助定位参数；它不是从学习者电脑截取的真实窗口截图。实际字段位置以 Innovus 20.10 本机弹窗为准。

:::fig stage3-l123-12.png | 图 3-10  Specify Floorplan 参数字段教学示意（非真实软件截图）
:::

**5.3 第三步：设置 Specify By**

找到 Specify By，通常有 Size 和 Die/IO/Core Coordinates 等选择。本课选择 Size，通过尺寸、利用率和长宽比方式生成初始布局。

**5.4 第四步：设置 Core Size by**

找到 Core Size by，通常可选择 Aspect Ratio 或 Dimension。本课选择 Aspect Ratio。找到 Ratio (H/W)，输入 1.0，表示 H/W = 1，初步按正方形规划 Core。

**5.5 第五步：设置 Core Utilization**

找到 Core Utilization，选择对应单选项并输入 0.65。注意填写 0.65，不是 65，表示 65% 的目标利用率。

**5.6 第六步：设置 Core Margins**

找到 Core Margins by。选项包括 Core to IO Boundary 和 Core to Die Boundary。本课教学假设为没有独立 Pad Ring 的简单 Block 设计，选择 Core to Die Boundary。四个方向分别填写 Left = 10、Right = 10、Top = 10、Bottom = 10，单位为 μm。若实际项目是带 Pad Ring 的完整芯片，不能直接照搬此选择，需要根据 IO Boundary 和 Power Ring 规划确定。

**5.7 第七步：设置 Floorplan Origin**

找到 Floorplan Origin at，选择 Lower Left Corner，表示以左下角作为布局坐标原点。

**5.8 第八步：Apply 并 OK**

本课参数汇总如下。填写完成后点击 Apply，观察参数应用后的预览；确认没有异常后点击 OK。

| GUI 参数 | 本课教学输入值 |
|---|---|
| Specify By | Size |
| Core Size by | Aspect Ratio |
| Ratio (H/W) | 1.0 |
| Core Utilization | 0.65 |
| Core Margins by | Core to Die Boundary |
| Core to Left | 10 |
| Core to Right | 10 |
| Core to Top | 10 |
| Core to Bottom | 10 |
| Floorplan Origin | Lower Left Corner |
| Unit | Micron |

#### 六、查看 Floorplan 生成结果

**6.1 让设计适应窗口**

- 点击 Layout Window，使其获得焦点。
- 按键盘 f，执行 Fit Design，让整个设计适应窗口。

**6.2 检查 Row 是否显示**

在右侧 Layer Control / All Colors 面板中找到 Row，确保 Row 的显示开关已打开。如果 Row 被隐藏，即使已经生成，也可能看不到。

**6.3 检查 Die 与 Core 的相对位置**

- Core 是否位于 Die 内部。
- 四周间距是否符合设置。
- Core 是否出现异常偏移。
- 是否有明显的边界重叠。

**6.4 测量 Core Margin**

在部分 Innovus 环境中可使用 Ruler 工具进行测量。课程示例快捷键：按 k 进入测量模式；按 Shift + K 清除测量标尺。不同版本的快捷键和工具栏布局可能有区别，以当前软件绑定为准。

#### 七、使用 Tcl 命令创建 Floorplan

Innovus 常见命令接口包括 Legacy UI 和 Stylus Common UI。两套命令不能混用，必须确认当前 UI 模式。

**7.1 Legacy UI 命令**

```tcl
# 创建初始 Floorplan
floorPlan -r 1.0 0.65 10 10 10 10

# 检查 Floorplan 利用率
checkFPlan -reportUtil
```

| 参数 | 含义 |
|---|---|
| 1.0 | 长宽比 H/W |
| 0.65 | 目标利用率 |
| 第一个 10 | Left Margin |
| 第二个 10 | Bottom Margin |
| 第三个 10 | Right Margin |
| 第四个 10 | Top Margin |

**7.2 Stylus Common UI 命令**

```tcl
# 创建初始 Floorplan
create_floorplan -core_density_size {1.0 0.65 10 10 10 10}

# 检查 Floorplan 密度
check_floorplan -report_density
```

命令版本注意：以上两段分别对应不同 Innovus 命令接口。执行前确认当前 UI 模式，并通过本机命令帮助核对参数格式。

**7.3 保存当前设计**

完成本课操作后建议保存数据库。

```tcl
# Legacy UI
saveDesign ./output/floorplan_01.enc

# Stylus Common UI
write_db ./output/floorplan_01.enc
```

#### 八、常见问题分析

| 问题 | 可能原因及处理 |
|---|---|
| Core 太小 | 利用率目标可能过高；检查标准单元面积和目标利用率。 |
| Core 太大 | 利用率设置偏低；检查面积预算。 |
| Core 偏移 | 检查 Origin 和边界坐标。 |
| Row 没有显示 | 检查 Layer Control 中 Row 的可见性。 |
| Margin 不符合预期 | 检查选择的是 Core to IO 还是 Core to Die。 |
| 出现 Site 相关警告 | 检查 Technology LEF 中 SITE 定义和网格设置。 |
| 点击 OK 后出现错误 | 检查 Innovus 日志，不能只看图形窗口。 |

#### 九、课后练习与知识检测

- □ 理解 Die 和 Core 的区别。
- □ 能够解释 Core Utilization 的含义并完成计算。
- □ 能够解释 Site 的作用。
- □ 能够说明利用率过高可能带来的布线拥塞风险。
- □ 能够在 Specify Floorplan 中设置本课参数。
- □ 能够在 Layout Window 中检查 Die、Core 和 Row。
- □ 能够使用当前 UI 模式对应的 Tcl 命令创建 Floorplan。
- □ 能够保存当前 Floorplan 数据库。

#### 十、本课最终学习成果

- 理解 Die、Core、Core Margin。
- 理解 Row、Site 的作用。
- 理解 Core Utilization 的计算方式。
- 通过 GUI 设置初始 Floorplan。
- 使用 Tcl 创建 Floorplan。
- 在 Layout Window 中检查 Die、Core 和 Row。
- 保存当前 Floorplan 数据库。

### 附录｜学习者实际 Innovus 20.10 界面

以下为学习者上传的真实软件截图。后续课程应以此版本菜单与界面为准。

:::fig stage3-l123-7.png | 附图 A-1  Innovus 20.10 主界面（学习者提供）
:::

:::fig stage3-l123-2.png | 附图 A-2  About 窗口显示 version 20.10（学习者提供）
:::

:::fig stage3-l123-8.png | 附图 A-3  Innovus 主界面标注版
:::

#### 本次整理的图片来源说明

- 第 1 课原始课件总览图：来自前面课程生成的课件图片。
- 第 3 课 Floorplan 总览图：来自前面课程生成的课件图片。
- Innovus 20.10 主界面与 About 版本截图：由学习者上传。
- 流程图、LEF/LIB 对比图、导入字段图、MMMC 图和 Specify Floorplan 字段图：为补充教学图片；其中软件窗口字段图均标明为教学示意，并非真实截图。
