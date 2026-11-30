---
id: 03-05-floorplan
no: 35
stage: 3
title: Floorplan：芯片尺寸、端口、宏与约束
en: Floorplan
hours: 10
tags: [Innovus, 40nm, 项目实操, Floorplan]
summary: 从 site/row/port/pin/terminal 这些基本概念，到 Die/Core 定义、端口摆放、宏摆放四规则、六类物理单元、guide/region/fence 三种分组约束、四类 blockage，最后是质量评估标准。每段原文后都有展开讲解，21 张原图配逐图说明。
---

## 第 3 课时｜Floorplan 基础：Die、Core、Core Margin、Row 与 Site {#why}

> 课时定位：阶段三：40nm INNOVUS 项目实操；Floorplan（布局规划）第 1 / 10 课时。

### 一、本课学习目标

- 理解 Floorplan 中 Die、Core、Core Margin、Row、Site 的定义与作用。
- 知道它们在物理设计中的关系和布局意义。
- 掌握常用的 Floorplan 关键参数，例如利用率。
- 在 Innovus 中建立初始芯片布局并检查结果。

### 二、Floorplan 是什么

Floorplan 中文叫布局规划。可以把它理解成：在真正摆放标准单元之前，先给芯片规划好边界、主体区域和活动空间。Die 是整块土地的边界；Core 是真正用于主要物理实现的主体区域；Core Margin 是主体区域周围预留的空间；Row 是标准单元摆放行；Site 是标准单元摆放时遵循的基本网格单位。

Floorplan 不只是画一个矩形，还需要考虑芯片面积、宏单元位置、IO 位置、电源网络和后续布线空间。良好的 Floorplan 会影响芯片面积、时序、功耗和布线质量。

:::fig stage3-docx-floorplan-overview.png | 图 3-1　原始教学总览。用示意图辨认 Die、I/O Boundary、Core Margin、Core、Row、Site。
:::

### 三、认识 Die、Core、Core Margin、Row、Site

#### 3.1 Die（芯片边界）

Die 是整个芯片的物理边界，决定芯片整体的长和宽。示例：Die Width = 144 μm，Die Height = 144 μm，则 Die Area = 144 × 144 = 20736 μm²。Die Area 不等于标准单元实际占用面积，Die 内部还包含 Core、IO、边缘预留空间等区域。

#### 3.2 Core（核心区域）

Core 是芯片内部主要进行物理实现的区域，通常包含 Standard Cells、Hard Macros（例如 SRAM）、Placement Rows 以及其他物理设计对象。标准单元主要在 Core 内部的 Row 中进行摆放。

#### 3.3 Core Margin（边缘预留空间）

Core Margin 是 Core 与外部边界之间预留的距离。预留空间可用于电源环、IO 相关连接、电源和信号布线，并避免 Core 过于靠近芯片边缘。Core Margin 并不意味着全部都用于 Power Ring，具体需要根据 IO、供电和布线需求规划。

#### 3.4 Row（标准单元行）

Row 是 Core 内部用于摆放标准单元的一行一行的区域。标准单元不能随意放在任意位置，必须满足工艺库规定的摆放高度、方向和网格要求。

#### 3.5 Site（摆放站点）

Site 是标准单元摆放所遵循的基本物理网格。一般来说，标准单元高度与 Site 高度相匹配；标准单元宽度通常是 Site 宽度的整数倍；Row 由连续的 Site 组成。Site 尺寸由工艺库 LEF 中的 SITE 定义决定。40nm 不代表所有工艺库的 Site 尺寸都相同，必须读取实际 LEF。

| 概念 | 含义 | 主要用途 |
| --- | --- | --- |
| Die | 芯片整体物理边界 | 决定芯片总尺寸 |
| I/O Boundary | IO 管脚相关边界 | 安排输入输出管脚 |
| Core Margin | Die 与 Core 之间的预留区 | 为电源环、IO 走线、ESD 等留空间 |
| Core | 核心布局区域 | 放置标准单元、宏单元等主要逻辑对象 |
| Row | 标准单元行 | 在 Core 内排列标准单元 |
| Site | 基本摆放站点 | 定义标准单元摆放网格 |

### 四、Core Utilization（核心利用率）

#### 4.1 利用率定义与公式

Core Utilization 用于衡量 Core 区域的拥挤程度。基础教学计算公式为：

Utilization = 标准单元总面积 ÷ Core 面积 × 100%

例如：Core 面积为 10000 μm²，标准单元总面积为 6500 μm²，则利用率为 6500 ÷ 10000 × 100% = 65%。含宏单元、Blockage 等复杂设计时，Innovus 的不同利用率指标可能有不同统计口径。

#### 4.2 利用率太高或太低的影响

| 利用率情况 | 可能影响 |
| --- | --- |
| 较高 | 单元密集、布线空间不足，可能出现拥塞，影响时序和布线收敛。 |
| 较低 | 布局空间较大，通常更容易布线，但面积可能增大，连线距离也可能变长。 |

教学时可将 60%–80% 作为讨论范围，65%–75% 作为常见初始参考范围；这些不是 40nm 工艺的强制标准。实际设计要根据宏单元数量、金属层资源、时序要求和历史项目经验调整。

#### 4.3 利用率计算练习

假设标准单元总面积为 10000 μm²，目标利用率为 65%，Core 长宽比 H/W = 1。

```text
A_core = 10000 / 0.65 = 15384.62 um^2
W = H = sqrt(15384.62) ≈ 124.03 um
```

| 参数 | 计算结果 |
| --- | --- |
| Core Width | 约 124.03 μm |
| Core Height | 约 124.03 μm |
| Core Area | 约 15384.62 μm² |
| Utilization | 65% |

如果 Core 四周各预留 10 μm，且采用相对于 Die Boundary 的间距，则 Die Width = 124.03 + 10 + 10 ≈ 144.03 μm，Die Height 也约为 144.03 μm。这是简化计算，实际 Innovus 会受到 Site、Row、制造网格等因素影响，最终尺寸可能调整。

### 五、Innovus GUI 实操：打开 Specify Floorplan {#period-3-apply}

本课的实操目标是在 Innovus 中建立初始芯片布局，设置 Die 尺寸、Core 尺寸和利用率，并在 Layout Window 中查看结果。操作菜单以学习者提供的 Innovus 20.10 界面为准。

#### 5.1 第一步：找到 Floorplan 菜单

在软件顶部菜单栏点击 Floorplan，在下拉菜单中找到 Specify Floorplan... 并点击。

:::fig stage3-docx-innovus-main-marked.png | 学习者的 Innovus 20.10 主界面标注实拍。① Floorplan，② Layout Window，③ All Colors，④ Not in Memory。
10.6,4.1
39,43
91.1,16
95.8,98.6
:::

> 截图状态：学习者上传的主界面当时显示 Not in Memory。实际执行 Specify Floorplan 前，必须先确保设计数据库已经成功加载。

:::fig innovus-doc-22.png | Floorplan 菜单实拍。① 打开 Floorplan，② 点击 Specify Floorplan，③ Check Floorplan。按蓝色编号定位本课入口。
29.6,9.2
46.6,20.1
46.8,77.4
:::

#### 5.2 第二步：认识 Specify Floorplan 窗口

下面是 Word 的字段示意与 Innovus 的实际弹窗。示意图保留本课练习值，实机图用来定位控件。

:::fig stage3-docx-floorplan-fields.png | 图 3-3　Word 的 Specify Floorplan 字段教学示意。此图显示课件练习值，下方是实际工具窗口。
:::

:::fig innovus-doc-16.png | Specify Floorplan 实拍。① Size，② Aspect Ratio 与 H/W，③ Core Utilization，④ Core to Die Boundary，⑤ 四边值，⑥ Origin，⑦ Apply，⑧ OK。软件界面内的数值来自原工程，本课用下表参数。
24,19.4
34,24.2
58,27.8
28.4,52.8
41,58.3
45.5,67.1
33.2,79.5
22.4,79.5
:::

#### 5.3 第三步：设置 Specify By

找到 Specify By，通常有 Size 和 Die/IO/Core Coordinates 等选择。本课选择 Size，通过尺寸、利用率和长宽比方式生成初始布局。

对照实拍 **①**。

#### 5.4 第四步：设置 Core Size by

找到 Core Size by，通常可选择 Aspect Ratio 或 Dimension。本课选择 Aspect Ratio。找到 Ratio (H/W)，输入 1.0，表示 H/W = 1，初步按正方形规划 Core。

对照实拍 **②**。

#### 5.5 第五步：设置 Core Utilization

找到 Core Utilization，选择对应单选项并输入 0.65。注意填写 0.65，不是 65，表示 65% 的目标利用率。

对照实拍 **③**。

#### 5.6 第六步：设置 Core Margins

找到 Core Margins by。选项包括 Core to IO Boundary 和 Core to Die Boundary。本课教学假设为没有独立 Pad Ring 的简单 Block 设计，选择 Core to Die Boundary。四个方向分别填写 Left = 10、Right = 10、Top = 10、Bottom = 10，单位为 μm。若实际项目是带 Pad Ring 的完整芯片，不能直接照搬此选择，需要根据 IO Boundary 和 Power Ring 规划确定。

对照实拍 **④⑤**。

#### 5.7 第七步：设置 Floorplan Origin

找到 Floorplan Origin at，选择 Lower Left Corner，表示以左下角作为布局坐标原点。

对照实拍 **⑥**。

#### 5.8 第八步：Apply 并 OK

本课参数汇总如下。填好后点 Apply 应用，检查边界和参数，确认后点 OK。

| GUI 参数 | 本课教学输入值 |
| --- | --- |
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

按实拍图 **⑦ Apply** 应用设置，核对尺寸和边距后按 **⑧ OK**。

如需从菜单查看检查入口，回到 Floorplan 实拍菜单 **①③** 打开 **Check Floorplan**。

### 六、查看 Floorplan 生成结果 {#period-3-inspect}

:::fig innovus-doc-09.png | 载入 leon 后的 Innovus 实拍。① 标题菜单，② 缩放工具组，③ Layout Window，④ All Colors，⑤ Tools。
9,7.8
26.5,10.4
36,53
91.6,22.8
37.4,8.1
:::

#### 6.1 让设计适应窗口

1. 点击 Layout Window，使其获得焦点。
1. 按键盘 f，执行 Fit Design，让整个设计适应窗口。

#### 6.2 检查 Row 是否显示

在右侧 Layer Control / All Colors 面板中找到 Row，确保 Row 的显示开关已打开。如果 Row 被隐藏，即使已经生成，也可能看不到。

:::fig innovus-doc-11.png | Floorplan 局部实拍。① 放大这一带观察行线，② 展开 All Colors 的 Row，③ 打开 Standard Row 的 V 列。
38,48.8
85,46.1
94.45,49.8
:::

#### 6.3 检查 Die 与 Core 的相对位置

- Core 是否位于 Die 内部。
- 四周间距是否符合设置。
- Core 是否出现异常偏移。
- 是否有明显的边界重叠。

#### 6.4 测量 Core Margin

在部分 Innovus 环境中可使用 Ruler 工具进行测量。课程示例快捷键：按 k 进入测量模式；按 Shift + K 清除测量标尺。不同版本的快捷键和工具栏布局可能有区别，以当前软件绑定为准。

:::fig innovus-doc-23.png | Innovus 标尺显示实拍。① 起点 0，② 同一方向的读数。图中量的是原工程中的一处间距，跟做时把端点放在同一侧的 Die 与 Core 边界。
65,32
66.7,26
:::

把焦点放到版图区，按 **k**，从同一侧的 Die 边向内选择 Core 边。按图中 **①②** 的顺序读起点和距离。以自己的实测值为准。 [Innovus 实验的标尺与按键](https://github.com/Centre-for-Hardware-Security/tutorial_innovus#step-1---opening-the-gui)

### 七、使用 Tcl 命令创建 Floorplan

Innovus 常见命令接口包括 Legacy UI 和 Stylus Common UI。两套命令不能混用，必须确认当前 UI 模式。

:::fig innovus-doc-08.png | Innovus 命令窗口实拍。① 工具提示符，② Tcl 输入位置。图中的恢复命令用于辨认输入区。
8,67
49,70
:::

#### 7.1 Legacy UI 命令

```tcl
# 创建初始 Floorplan
floorPlan -r 1.0 0.65 10 10 10 10

# 检查 Floorplan 利用率
checkFPlan -reportUtil
```

| 参数 | 含义 |
| --- | --- |
| 1.0 | 长宽比 H/W |
| 0.65 | 目标利用率 |
| 第一个 10 | Left Margin |
| 第二个 10 | Bottom Margin |
| 第三个 10 | Right Margin |
| 第四个 10 | Top Margin |

#### 7.2 Stylus Common UI 命令

```tcl
# 创建初始 Floorplan
create_floorplan -core_density_size {1.0 0.65 10 10 10 10}

# 检查 Floorplan 密度
check_floorplan -report_density
```

> 命令版本注意：以上两段分别对应不同 Innovus 命令接口。执行前确认当前 UI 模式，并通过本机命令帮助核对参数格式。

#### 7.3 保存当前设计

完成本课操作后建议保存数据库。

```tcl
# Legacy UI
saveDesign ./output/floorplan_01.enc

# Stylus Common UI
write_db ./output/floorplan_01.enc
```

如当前运行目录还没有 `output/`，先在 Innovus Tcl 提示符执行 `file mkdir ./output`。

### 八、常见问题分析

| 问题 | 可能原因及处理 |
| --- | --- |
| Core 太小 | 利用率目标可能过高；检查标准单元面积和目标利用率。 |
| Core 太大 | 利用率设置偏低；检查面积预算。 |
| Core 偏移 | 检查 Origin 和边界坐标。 |
| Row 没有显示 | 检查 Layer Control 中 Row 的可见性。 |
| Margin 不符合预期 | 检查选择的是 Core to IO 还是 Core to Die。 |
| 出现 Site 相关警告 | 检查 Technology LEF 中 SITE 定义和网格设置。 |
| 点击 OK 后出现错误 | 检查 Innovus 日志，不能只看图形窗口。 |

### 九、课后练习与知识检测

:::check
- 理解 Die 和 Core 的区别。
- 能够解释 Core Utilization 的含义并完成计算。
- 能够解释 Site 的作用。
- 能够说明利用率过高可能带来的布线拥塞风险。
- 能够在 Specify Floorplan 中设置本课参数。
- 能够在 Layout Window 中检查 Die、Core 和 Row。
- 能够使用当前 UI 模式对应的 Tcl 命令创建 Floorplan。
- 能够保存当前 Floorplan 数据库。
:::

### 十、本课最终学习成果

- 理解 Die、Core、Core Margin。
- 理解 Row、Site 的作用。
- 理解 Core Utilization 的计算方式。
- 通过 GUI 设置初始 Floorplan。
- 使用 Tcl 创建 Floorplan。
- 在 Layout Window 中检查 Die、Core 和 Row。
- 保存当前 Floorplan 数据库。

:::quiz
Die 和 Core 有什么关系？| Die 是芯片外边界，Core 是内部实现逻辑的区域，两者之间有四边边距。
面积 10,000 µm²，目标利用率 65%，Core 面积是多少？| 10,000 ÷ 0.65 ≈ 15,384.62 µm²。
Core 宽约 124.03 µm，左右分别留 10 µm，Die 宽是多少？| 约 144.03 µm。
看不到 Row 时第一步做什么？| 打开 All Colors 中 Standard Row 的 V 列，再放大 Core 区域。
:::

[Cadence 尺寸设置](https://support1.cadence.com/public/docs/content/20453978.html) · [Cadence Floorplan 检查](https://support1.cadence.com/public/docs/content/20501916.html) · [ISA 实验的 Common UI 写法](https://github.com/Integrated-Systems-Architecture/ISA-LAB1-EXAMPLE/blob/main/implementation/innovus/README.md)

[下一课 · Floorplan 尺寸规划与 Core Utilization 深入实战](#source-01)

## 第 4 课时｜Floorplan 尺寸规划与 Core Utilization 深入实战 {#source-01}

第 4 / 41 课时  ·  Floorplan 第 2 / 10 课时  ·  适用界面：Cadence Innovus 20.10

:::fig stage3-docx-l04-overview.png | 本课知识总览。图中无宏示例复习第 03 课的尺寸关系，分母和长方形尺寸勘误见图下。
:::

图中无宏对照算例的分母应为 **0.65**，原图印成了 0.55。按未取整的面积计算，`H/W = 1.5` 时 Core 约为 **101.27 × 151.91 μm**，Die 约为 **121.27 × 171.91 μm**。本课正文改用含宏和 Halo 的算例。

> 本课核心任务  根据综合面积报告，计算 Core 面积、Core 宽高和 Die 尺寸；再在 Innovus 20.10 中设置并检查 Floorplan 参数。

### 本课学习目标

- 掌握 Core Utilization（利用率）的定义与计算。
- 学会根据综合面积估算 Core 尺寸。
- 理解长宽比 H/W（Aspect Ratio）的选择方法。
- 掌握从 Core 尺寸推导 Die 尺寸的基本流程。
- 能够通过 Innovus 20.10 设置并检查 Floorplan 关键参数。

### 一、从综合报告获取面积

Floorplan 不能凭感觉计算。首先要知道设计中有多少标准单元、宏单元占多少面积。前端综合完成后，通常可以通过 Genus 查看面积报告。

#### 1.1 查看综合面积报告

```tcl
report_area
# 将面积报告保存到文件
report_area > ../reports/area.rpt
```

在综合后的 **Genus 提示符**运行上面的命令。保存前确认 `../reports/` 已存在。看报告头部的面积口径和层级，核对面积是否已含宏，避免将同一块宏面积算两次。以项目面积单位为准。 [Cadence Genus 综合示例](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/55520/genus-standard-cells-to-module)

实际报告内容会因综合工具版本、报告设置和设计内容而异。

#### 1.2 本课教学数据

| 项目 | 面积 | 说明 |
| --- | --- | --- |
| 标准单元面积（Std Cell） | 10,000 μm² | 综合后标准单元面积 |
| 宏单元面积（Macro） | 2,000 μm² | 例如 SRAM、ROM 或其他硬宏 |
| Halo 预留面积 | 500 μm² | 按宏单元周围预留区域估算 |
| 合计 | 12,500 μm² | 本课教学计算输入 |

> 注意  以上是教学数据，不是你的真实项目报告。Halo 面积通常需要结合宏单元摆放和 Halo 规划单独估算，不应误认为它一定直接出现在综合面积报告中。

#### 1.3 为什么不能只看标准单元面积？

实际芯片可能包含 SRAM、ROM、IP Macro 等宏单元，以及宏单元周围的 Halo 和其他物理预留区域。这些都会影响最终 Core 尺寸。

### 二、深入理解 Core Utilization

#### 2.1 Core Utilization 与 Cell Utilization

在 Innovus 的 Specify Floorplan 窗口中，可能会看到 Core Utilization 和 Cell Utilization。设计包含宏单元和 Halo 时，要分别核对两种口径。以下公式用于估算初始 Core 尺寸。

Core Utilization：

Ucore = (Astd + Amacro + Ahalo) / Acore

Acore = (Astd + Amacro + Ahalo) / Ucore

Cell Utilization（本课采用的教学计算口径）：

Acore = Astd / Ucell + Amacro + Ahalo

> 项目注意  实际项目中必须以所用 Innovus 版本、流程脚本和报告字段的定义为准。不要把不同报告里的 utilization 数字当成完全相同的指标。

[Cadence 尺寸与利用率说明](https://support1.cadence.com/public/docs/content/20453978.html) · [Cadence 对利用率报告口径的说明](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/48060/what-is-the-meaning-of-cell-utlilization/1375439)

#### 2.2 使用 Core Utilization 计算

已知：标准单元面积 10,000 μm²，宏单元面积 2,000 μm²，Halo 面积 500 μm²，目标 Core Utilization 为 65%。

Acore = (10,000 + 2,000 + 500) / 0.65

Acore = 19,230.77 μm²

#### 2.3 使用 Cell Utilization 计算

Acore = 10,000 / 0.65 + 2,000 + 500

Acore = 17,884.62 μm²

可以看到，两种口径得到的 Core 面积不同。因此，设置利用率前必须确认所选参数及面积统计方式。

### 三、Aspect Ratio：决定 Core 形状

#### 3.1 长宽比的定义

Innovus 中的 Ratio (H/W) 表示 Core 高度与宽度的比值：

r = H / W

| H/W | 形状 | 说明 |
| --- | --- | --- |
| 1.0 | 接近正方形 | 高度与宽度相等 |
| 1.5 | 竖向长方形 | 高度是宽度的 1.5 倍 |
| 0.5 | 横向长方形 | 高度是宽度的一半 |

#### 3.2 根据面积反推宽度和高度

已知 Core 面积 Acore 和长宽比 r：

W = √(Acore / r)

H = √(Acore × r)

#### 3.3 方案 A：长宽比 1.0

W = H = √19,230.77 = 138.68 μm

#### 3.4 方案 B：长宽比 1.5

W = √(19,230.77 / 1.5) = 113.23 μm

H = √(19,230.77 × 1.5) ≈ 169.84 μm。用未取整的 W 乘 1.5 可得到同样结果。

| 参数 | 方案 A | 方案 B |
| --- | --- | --- |
| H/W | 1.0 | 1.5 |
| Core Width | 138.68 μm | 113.23 μm |
| Core Height | 138.68 μm | 169.84 μm |
| Core Area | 19,230.77 μm² | 19,230.77 μm² |

:::fig stage3-docx-l04-sizing.png | 图 1　含宏和 Halo 的 Core 与 Die 尺寸计算示意。方案 A 为正方形，方案 B 为竖向长方形。
:::

#### 3.5 实际项目如何选择长宽比？

- 芯片最终封装的外形要求。
- IO 端口分布。
- 宏单元的位置和方向。
- 水平、垂直方向的布线资源。
- 上、下级模块的接口关系。

长宽比应结合实际芯片结构选择，而不是一律设置为 1。

### 四、Core Margin：推导 Die 尺寸

#### 4.1 两种 Margin 参考边界

| 选项 | 含义 |
| --- | --- |
| Core to IO Boundary | Core 到 IO Boundary 的距离 |
| Core to Die Boundary | Core 到 Die Boundary 的距离 |

如果设计有独立的 IO Boundary，必须按照其实际位置计算，不能把 Core-to-IO 和 Core-to-Die 两种间距混为一谈。

#### 4.2 计算 Die 尺寸

继续采用方案 A：Core Width = 138.68 μm，Core Height = 138.68 μm。假设 Core 到 Die 四边各预留 10 μm。

Die Width = Core Width + Left Margin + Right Margin

= 138.68 + 10 + 10 = 158.68 μm

Die Height = Core Height + Top Margin + Bottom Margin

= 138.68 + 10 + 10 = 158.68 μm

> 最终尺寸  Core ≈ 138.68 μm × 138.68 μm；Die ≈ 158.68 μm × 158.68 μm。

10 μm 是本课教学练习值，不是所有 40nm 项目的固定 Margin。实际 Margin 需要考虑 Power Ring、IO、ESD、布线和工艺设计规则。

### 五、Innovus 20.10 GUI 实际操作

#### 5.1 操作前检查

开始 Floorplan 操作前，先确认设计数据库已经载入。如果软件底部仍显示 Not in Memory，说明当前会话没有设计数据库在内存中，应先完成设计导入或恢复数据库。

> 操作前提  不要在空白会话中直接创建项目 Floorplan。先确认设计已成功载入，并且没有未解决的关键导入错误。

右下状态和设计标题都应核对。主界面图 **④** 显示的是尚未载入的状态，载入后的设计名和版图区见第 5.5 节的实拍。

#### 5.2 打开 Specify Floorplan {#period-4-gui}

在 Innovus 20.10 顶部菜单栏中点击 Floorplan，然后在下拉菜单中选择 Specify Floorplan...。

:::fig stage3-docx-l04-menu.png | 图 2　学习者提供的 Innovus 20.10 主界面实拍。① Floorplan，② Layout Window，③ All Colors，④ Not in Memory。
:::

:::fig innovus-doc-22.png | Floorplan 下拉菜单实拍。① Floorplan，② Specify Floorplan，③ Check Floorplan。
29.6,9.2
46.6,20.1
46.8,77.4
:::

1. 点击顶部 Floorplan 菜单。
1. 在下拉菜单中找到 Specify Floorplan...。
1. 点击打开 Specify Floorplan 窗口。

按下拉菜单实拍 **①②** 操作。

#### 5.3 设置 Core 参数

打开窗口后选择 Basic 标签。本课的参数设置如下：

:::fig stage3-docx-l04-fields.png | 图 3　Specify Floorplan 字段教学示意。图上使用 Word 的课堂参数。
:::

:::fig innovus-doc-16.png | Specify Floorplan 实机窗口。① Size，② Aspect Ratio 与 Ratio (H/W)，③ Core Utilization，④ Core to Die Boundary，⑤ 四个边距，⑥ Origin，⑦ Apply，⑧ OK。窗口中的数值来自另一个工程，跟做填下表的值。
24,19.4
34,24.2
58,27.8
28.4,52.8
41,58.3
45.5,67.1
33.2,79.5
22.4,79.5
:::

对照实机窗口 **①–⑥** 依次定位控件。Word 的 **Left / Bottom / Right / Top** 是参数顺序，GUI 中四边字段以各自标签为准。

| GUI 字段 | 设置值 | 说明 |
| --- | --- | --- |
| Specify By | Size | 按尺寸方式指定 |
| Core Size by | Aspect Ratio | 通过长宽比规划 |
| Ratio (H/W) | 1.0 | Core 高宽比 |
| Core Utilization | 0.65 | 目标利用率，填写小数 |
| Core Margins by | Core to Die Boundary | 以 Die 边界为参考 |
| Left / Bottom / Right / Top | 10 / 10 / 10 / 10 μm | 四边预留值 |
| Floorplan Origin at | Lower Left Corner | 左下角作为原点 |

> 特别注意  Core Utilization 输入 65% 时，GUI 中填写 0.65，不要填写 65。

#### 5.4 应用参数

在已导入的练习会话中，按表单实拍 **⑦ Apply** 应用参数。确认边界、尺寸和原点后，按 **⑧ OK**。

1. 点击 Apply。
1. 观察 Apply 后实际应用的布局尺寸变化。
1. 确认参数无误后点击 OK。
1. 如果发现尺寸异常，先检查输入值，不要继续进入 Placement。

#### 5.5 查看结果

:::fig innovus-doc-09.png | 载入 leon 后的 Innovus 实拍。① 标题栏里的设计名，② Layout Window，③ All Colors 面板。
50,2.6
36,53
91.6,22.8
:::

:::fig innovus-doc-11.png | Floorplan 实拍局部。① 放大查看摆放行，② All Colors 的 Row 分类，③ Standard Row 的 V（可见性）。
38,48.8
85,46.1
94.45,49.8
:::

1. 点击 Layout Window，使布局窗口获得焦点。
1. 按键盘 f，让整个设计适应窗口（Fit Design）。
1. 观察 Die 和 Core 边界。
1. 在右侧 All Colors 面板检查 Floorplan 和 Row 图层是否开启显示。

本节先重点观察 Row 和 Floorplan。实际显示颜色和图层名称可能因显示配置而略有差异。

用整窗实拍 **①②** 核对已载入的设计并执行 Fit，用 **③** 在 All Colors 展开 Floorplan 和 Row。放大局部后，按摆放行实拍的 **②③** 检查显示开关，再看 **①** 处的实际行线。

### 六、Tcl 命令方式完成同样的操作 {#period-4-tcl}

本课针对 Innovus 20.10 的传统 Legacy 命令接口。不要将 Legacy UI 命令与 Stylus Common UI 命令混合使用。

:::fig innovus-doc-08.png | Innovus Tcl 终端实拍。① Innovus 提示符，② 输命令的位置。图中显示的是原课件的命令，跟做使用下方的 Floorplan 命令。
8,67
49,70
:::

#### 6.1 创建 Floorplan

```tcl
# 创建初始 Floorplan
floorPlan \
    -coreMarginsBy die \
    -site <LEF_SITE_NAME> \
    -r 1.0 0.65 10 10 10 10
# 检查 Floorplan 利用率
checkFPlan -reportUtil
```

| 参数 | 含义 |
| --- | --- |
| -coreMarginsBy die | Margin 相对于 Die 边界 |
| -site | 工艺 LEF 中定义的 Site 名称 |
| 1.0 | H/W 长宽比 |
| 0.65 | 目标 Core Utilization |
| 第一个 10 | Left Margin |
| 第二个 10 | Bottom Margin |
| 第三个 10 | Right Margin |
| 第四个 10 | Top Margin |

> 命令替换  <LEF_SITE_NAME> 必须替换成工艺库中的真实 Site 名称，不能原样输入尖括号。

#### 6.2 检查 Core 坐标与利用率

```tcl
# 查看 Core 坐标
dbGet top.fplan.coreBox
# 检查 Floorplan 和利用率
checkFPlan -reportUtil
```

在 Innovus 终端执行下面的命令。若 `../reports/` 不存在，先输入 `file mkdir ../reports`。

```tcl
# 将检查报告写入文件
checkFPlan -outFile ../reports/fplan_check.rpt -reportUtil
```

`dbGet top.fplan.coreBox` 返回 Core 的边界坐标。先用右上角减左下角，得到实际宽和高，再与手算值比较。若有偏差，查看 Site 和制造网格对齐，并核对 `checkFPlan` 输出所采用的利用率口径。

检查报告用于确认 Floorplan 状态、利用率和相关检查结果。实际报告字段以当前版本输出为准。

### 七、常见错误与处理

| 常见错误 | 可能后果 | 处理方法 |
| --- | --- | --- |
| 把 65 填进利用率 | 参数设置错误或尺寸异常 | 填写 0.65 |
| 把 Die 当成 Core | 尺寸计算错误 | 区分外层 Die 与内部 Core |
| 忽略宏单元面积 | Core 可能规划过小 | 纳入宏单元及 Halo 规划 |
| 长宽比理解反了 | Core 形状不符合预期 | H/W = 高度 ÷ 宽度 |
| Margin 设置过小 | 电源环或布线空间不足 | 结合电源、IO 和工艺规则规划 |
| 忽略 Site 对齐 | 最终尺寸可能变化 | 检查 Technology LEF 和制造网格 |

> 重要提醒  Innovus 最终尺寸可能因 Site 和 Manufacturing Grid 对齐而发生变化。不要只看输入值，还要检查数据库中的最终尺寸。

### 八、课后练习

先独立完成以下五道题，再对照各题的参考答案。

:::quiz
标准单元面积为 10,000 μm²，目标利用率 50%，没有宏单元和 Halo，Core 面积是多少？　A. 20,000 μm²　B. 15,000 μm²　C. 5,000 μm²| **A**。10,000 / 0.50 = 20,000 μm²
Ratio (H/W) 设置为 2，意味着什么？　A. 高度是宽度的 2 倍　B. 宽度是高度的 2 倍　C. 宽高相等| **A**。H/W = 2，表示高度是宽度的 2 倍
Core Width = 100 μm，左右 Margin 各 10 μm，且以 Die 为参考边界，Die Width 是多少？　A. 100 μm　B. 110 μm　C. 120 μm| **C**。100 + 10 + 10 = 120 μm
有宏单元和 Halo 时，为什么 Core Utilization 与 Cell Utilization 可能不同？　A. 两个参数的面积计算口径不同　B. 因为 Die 尺寸不同　C. 因为金属层数量不同| **A**。两个利用率指标的面积计算口径不同
Core Utilization 输入 65% 时，GUI 应该填写什么？　A. 65　B. 0.65　C. 0.065| **B**。65% 以小数形式输入为 0.65
:::

### 九、本课学习成果与下一课

- 能够看懂综合面积报告并识别标准单元、宏单元面积。
- 能够区分 Core Utilization 与 Cell Utilization 的计算口径。
- 能够根据 Core 面积和 H/W 长宽比计算 Core 宽度、高度。
- 能够根据 Core Margin 推导 Die 尺寸。
- 能够在 Innovus 20.10 中通过 Specify Floorplan 设置参数。
- 能够使用 Legacy Tcl 命令创建并检查 Floorplan。

[下一课 · IO Boundary、IO Pin 规划与管脚分布基础](#source-02)

[原课件参考 · 版图视图、摆放行与端口术语](#floorplan-view-reference)

## 第 5 课时｜IO Boundary、IO Pin 规划与管脚分布基础 {#source-02}

第 5 / 41 课时  ·  Floorplan 第 3 / 10 课时  ·  适用软件：Cadence Innovus 20.10

:::fig stage3-docx-l05-boundaries.png | 图 1　Word 的 Block-level 边界与管脚分布示意。图上仅画部分端口，并以其他状态信号举例。本课实操以正文的 17 个端口和分边表为准。
:::

> 本课核心任务  理解 IO Boundary 与 Die/Core 的关系，学会根据端口功能规划管脚分组和边缘位置，并通过 Innovus 20.10 的 Pin Editor / editPin 完成基本管脚摆放。

### 本课学习目标

- 区分 Die Boundary、Core Boundary、IO Boundary 的作用。
- 理解逻辑 Port 与物理 IO Pin 的区别。
- 根据接口、总线、时钟、复位和数据方向规划管脚分布。
- 认识 Pin Editor 中的 Pin List、Side、Layer、Spread、Spacing 等设置。
- 能够使用 editPin 完成分边放置，并使用合法性检查命令检查结果。

### 一、为什么要做 IO Pin 规划？

综合网表中的 input、output、inout 端口只是逻辑接口。进入物理设计后，必须为这些顶层端口确定物理位置、所在金属层、几何尺寸和间距，这项工作就是 IO Pin Placement（IO 管脚摆放）。

#### 1.1 逻辑 Port 与物理 IO Pin

| 对象 | 属于哪一层 | 主要信息 | 例子 |
| --- | --- | --- | --- |
| Port（逻辑端口） | 逻辑 / 网表层 | 端口名称、方向、位宽、连接关系 | input clk; output done; |
| IO Pin（物理管脚） | 物理设计层 | 边/坐标、金属层、Pin 形状、宽度/深度、状态 | clk 放在 LEFT，使用合法信号层 |
| IO Pad（输入输出 Pad 单元） | 芯片级物理单元 | Pad Cell、ESD、封装焊盘等 | PAD_IN、PAD_OUT |

> 重点区分  普通 Block-level IO Pin 不等于 Full-chip IO Pad。Pin Editor 里的信号 Pin 是物理端口形状；Pad Cell 是芯片外围的实体 IO 单元。全芯片 Pad Ring 规划还涉及 ESD、封装和电源 Pad。

#### 1.2 三种边界如何理解？

| 边界 | 含义 | 设计时关注 |
| --- | --- | --- |
| Die Boundary | 芯片 / Block 的最外层物理边界 | 最终外形、芯片面积、封装限制 |
| Core Boundary | 内部主要标准单元布局区域 | 标准单元、宏单元、Row、利用率 |
| IO Boundary | IO 端口或 IO Pad 所在的外围边界/区域概念 | Pin 所在边、IO Ring、Pad 与 Core 的关系 |

重要：不同设计类型和流程中，IO Boundary 不一定是一个独立、固定的矩形对象。Block-level 设计的信号 Pin 常沿 Block/Die 边界放置；Full-chip 设计还可能存在 IO Pad Ring、Pad Row 和独立的 IO 物理区域。不能把两种场景混为一谈。

### 二、IO Pin 规划前要准备什么？

#### 2.1 获取顶层端口列表

首先从综合后的顶层 Verilog / 网表中确认所有顶层端口名称、方向和位宽。不要凭信号名字猜测方向。

```verilog
module top (
    input        clk,
    input        rst_n,
    input        start,
    input  [3:0] addr,
    input  [3:0] din,
    output [3:0] dout,
    output       done,
    output       error
);
    // design logic
endmodule
```

| 端口组 | 端口 | 方向 | 数量 |
| --- | --- | --- | --- |
| 时钟 / 复位 / 控制 | clk、rst_n、start | Input | 3 |
| 地址总线 | addr[3:0] | Input | 4 |
| 输入数据总线 | din[3:0] | Input | 4 |
| 输出数据总线 | dout[3:0] | Output | 4 |
| 状态信号 | done、error | Output | 2 |
| 合计 | — | — | 17 |

#### 2.2 确认工艺库允许的 Pin Layer

- 查看 Technology LEF 中的 routing layer 定义及方向（HORIZONTAL / VERTICAL）。
- 确认项目约束允许哪些金属层作为 IO Pin Layer。
- 检查 Pin Layer 与后续信号布线层、轨道方向和 Pin Access 是否兼容。
- Pin Width、Pin Depth、Spacing 必须满足工艺规则及项目约束。

> 不要照抄 M3  M3 仅是命令示例中的占位示范，不代表所有 40nm 工艺都要求 IO Pin 放在 M3。必须使用你的 PDK / LEF / 项目约束允许的层。

### 三、IO Pin 应该怎样分布？

#### 3.1 常见分组思路

| 信号类别 | 常见规划考虑 | 注意事项 |
| --- | --- | --- |
| Clock / Reset | 结合时钟源、复位源和系统接口位置规划 | 不要仅凭习惯固定放在某一边 |
| Address Bus | 同一总线尽量相邻并保持位序 | addr[0] 到 addr[3] 的顺序按项目约定 |
| Input Data Bus | 靠近主要数据来源接口的一侧 | 避免与无关总线交错 |
| Output Data Bus | 靠近主要接收接口的一侧 | 结合外部连接和封装 Pinout |
| Status / Control | 按接口功能成组放置 | 避免挤占角落和电源通道 |

#### 3.2 一个教学分配例子

| 边 | 示例信号 | 管脚数 |
| --- | --- | --- |
| LEFT | `clk`、`rst_n`、`start`、`din[3:0]` | 7 |
| TOP | `addr[3:0]` | 4 |
| RIGHT | `dout[3:0]` | 4 |
| BOTTOM | `done`、`error` | 2 |

图 1 用于理解 Block-level 的管脚分组。上表是本课脚本的确切分配，实际工程分边要结合以下条件。

- 与相邻模块 / 宏单元的物理位置和连接关系。
- 顶层封装 Pinout、PCB 走线和系统接口约束。
- 各边可用长度、角落预留和 Pin 密度。
- 金属层资源、Pin Access、拥塞和后续 Route 结果。
- 时钟、复位等关键网络的时序和噪声要求。

#### 3.3 Pin Spacing 与 Bus 顺序

Pin Editor 支持按起始 Pin、边中点、整条边或显式起止坐标进行分布。管脚列表顺序会影响总线或 Pin Group 的摆放顺序。

| Spread 方式 | 用途 | 是否需要指定 spacing |
| --- | --- | --- |
| From Starting Point / START | 以某个 Pin 为锚点，按间距向一侧展开 | 通常需要 |
| From Center / CENTER | 以边的中点为中心，按间距向两侧展开 | 需要 |
| Across Side / SIDE | 沿整条边均匀分布 | 由工具计算 |
| Between Points / RANGE | 在指定起点和终点之间均匀分布 | 由工具计算 |

### 四、Innovus 20.10 GUI：使用 Pin Editor

#### 4.1 操作前提

先确认设计数据库已成功载入，并且已经完成基本 Floorplan。若右下状态仍显示 `Not in Memory`，先导入或恢复设计数据库。

:::fig innovus-doc-09.png | 已载入设计的 Innovus 实拍。① 当前设计名，② Layout Window，③ All Colors。
50,2.6
36,53
91.6,22.8
:::

> 本课适用 Innovus 20.10。公开的 Innovus 19.11 用户指南记录了 Edit → Pin Editor 入口，本机窗口中的字段和可选值以实际工具版本为准。

#### 4.2 找到 Edit → Pin Editor {#period-5-gui}

:::fig stage3-docx-l05-edit-menu.png | 学习者提供的 Innovus 20.10 主界面实拍。① 顶部 Edit 菜单，② 右下角会话状态。截图为尚未导入的状态。
4.5,4.1
95.7,98.7
:::

:::fig innovus-doc-19.png | Innovus 20.1 的 Edit 下拉菜单实拍。① 点击 Edit，② 选择 Pin Editor。
13.7,12.8
21,72.2
:::

1. 确认设计已载入（底部不再显示 Not in Memory）。
1. 点击顶部 Edit 菜单。
1. 在下拉菜单中选择 Pin Editor。
1. 等待 Pin Editor 窗口打开。

#### 4.3 认识 Pin Editor 的功能区域

:::fig stage3-docx-l05-pin-editor-guide.png | Word 的 Pin Editor 功能区域示意。图中用示例端口解释 Pin List、Side、Layer、Spread 和 Apply。
:::

:::fig innovus-l05-pin-editor-real.png | Pin Editor 实机窗口（Auburn University 实验讲义）。① Pin Group 与位序列表，② Side/Edge，③ Layer，④ Spread Type 与下方 Spacing，⑤ Apply。图上选择的是 Between Points，跟做时按本课要求选择展开方式和项目金属层。
29,46
95,14
86,16.8
90,38.8
34,97.4
:::

实机窗口取自 Auburn University 数字 Innovus 实验讲义第 29 页。图中选择 Between Points 时输入起止坐标。切到 From Center 后再填写项目要求的间距。 [Pin Editor Form 原图](https://www.eng.auburn.edu/~nelsovp/courses/elec5250_6250/slides/ASIC%20Layout_2%20%20Digital%20Innovus.pdf#page=29)

| 功能区域 | 需要设置 / 检查的内容 |
| --- | --- |
| Pin List | 选择需要摆放的端口；确认 Bus 位序和端口名称 |
| Location / Side | 选择 TOP、BOTTOM、LEFT、RIGHT 或具体 Edge |
| Layer | 选择 PDK / 项目约束允许的信号金属层 |
| Spread / Spacing | 选择中心分布、整边均匀分布或指定范围 |
| Apply / Preview | 应用并观察结果，必要时调整后再确认 |

#### 4.4 GUI 操作顺序

先按实机窗口 **①** 选端口和顺序，按 **②③** 选边和金属层，按 **④** 设置分布方式与间距，再按 **⑤** 应用。

1. 在 Pin List 中选择一组端口，例如 clk、rst_n、start。
1. 在 Location / Side 中选择 LEFT。
1. 在 Layer 中选择项目允许的 IO Pin Layer。
1. 在 Spread 中选择 From Center，并输入项目允许的间距；或者选择 Spread Across Side 让工具沿边均匀分布。
1. 点击 Apply，观察布局窗口中已应用的 Pin 位置。
1. 按同样方式处理地址总线、数据总线和状态信号。
1. 检查总线位序、Pin 间距、角落距离和是否有重叠。
1. 确认无误后再关闭 Pin Editor，并保存设计数据库。

:::fig innovus-doc-14.png | Innovus 版图实际端口局部。① 边缘的端口标记，② 对应的金属 Pin 形状，③ 相邻总线位。放大后逐位检查顺序、间距和金属形状。图中端口来自原工程。
90.3,85
90.3,24
77,44
:::

[Save Design 实机图来源 · 数字芯片社区，腾讯云开发者社区](https://cloud.tencent.cn/developer/article/2194882)

:::fig innovus-lab-file-menu.png | Innovus File 菜单实拍。① File，② Save Design。在已导入设计的会话里使用该入口。截图来源为数字芯片社区。
10,8.8
33,42.3
:::

### 五、Tcl 命令方式摆放 IO Pin {#period-5-tcl}

Pin Editor 的主要功能可以通过 editPin 命令实现。下面以本课示例端口为例。所有命令均为 Innovus Legacy Tcl 风格示例；金属层名称和 spacing 必须按实际 PDK / 项目约束替换。

#### 5.1 示例：按边分组摆放

:::fig innovus-doc-08.png | Innovus Tcl 终端实拍。① 提示符，② 输入命令的位置。图片中的命令来自原工程，跟做使用本课命令。
8,67
49,70
:::

开始前把 `IO_PIN_LAYER` 和 `5.0` 改成练习工程允许的层与间距。脚本以四边可共用该示例层为前提。如果四边允许的层不同，就在各侧单独设 `-layer`。

```tcl
# 示例：将 M3 作为演示层。
# 执行前必须确认 M3 是当前 PDK / 项目允许的 IO Pin Layer。
set IO_PIN_LAYER M3

# 开启 Pin 批量编辑模式
setPinAssignMode -pinEditInBatch true

# LEFT：时钟、复位、控制和输入数据
editPin -pin {clk rst_n start din[0] din[1] din[2] din[3]} \
    -side LEFT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON

# TOP：地址总线
editPin -pin {addr[0] addr[1] addr[2] addr[3]} \
    -side TOP -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON

# RIGHT：输出数据总线
editPin -pin {dout[0] dout[1] dout[2] dout[3]} \
    -side RIGHT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON

# BOTTOM：状态信号
editPin -pin {done error} \
    -side BOTTOM -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 -unit MICRON

# 关闭批量编辑模式
setPinAssignMode -pinEditInBatch false
```

> 运行前必须修改  上面 M3 和 5.0 μm 都只是教学示例。请先确认 IO_PIN_LAYER 对应真实可用层，并根据边长、Pin Width / Depth、最小间距、routing track 和 PDK 规则调整 spacing。不要直接在真实项目里盲目复制。

#### 5.2 -fixedPin 的使用

如果希望本次分配后固定这些 Pin 的位置，可在 editPin 命令中使用 -fixedPin 1。是否固定要看后续是否还需要自动优化；不确定时先不要固定。

```tcl
# 仅在确认需要固定位置时使用
editPin -pin {clk rst_n} \
    -side LEFT -layer $IO_PIN_LAYER \
    -spreadType CENTER -spacing 5.0 \
    -unit MICRON -fixedPin 1
```

这条命令会按 `CENTER` 重新分布 `clk` 和 `rst_n`，再固定位置。若只想调整已摆管脚的固定状态，在 Pin Editor 选择对应管脚后使用 **Update attribute** 和 **Assign Fixed Status**，应用后回读坐标。

#### 5.3 合法化与检查

```tcl
# 先对 IO pins 做合法化（必要时）
set lesson_pins {clk rst_n start addr[0] addr[1] addr[2] addr[3] din[0] din[1] din[2] din[3] dout[0] dout[1] dout[2] dout[3] done error}
legalizePin -pin $lesson_pins

# 检查当前设计的 IO Pin 合法性并输出报告
checkPinAssignment -outFile ../reports/pinLegality.rpt

# 也可以在命令窗口直接查看检查结果
checkPinAssignment
```

报告目录不存在时，先在 Innovus 终端执行 `file mkdir ../reports`。`legalizePin` 会移动它能修正的管脚，完成后应重看分边和总线顺序。

checkPinAssignment 可检查 Pin 是否落在合法 Routing Grid、是否位于允许的 Routing Layer、是否遵循用户约束，以及是否存在 Pin Width、Depth、Spacing、Overlap 等问题。legalizePin 用于修正可自动合法化的问题。

> 顺序建议  先摆放 → 看图检查 → 必要时 legalizePin → 再 checkPinAssignment。若合法化移动了 Pin，重新检查它们是否仍满足你的接口分组意图。

### 六、摆放完成后如何检查？

| 检查项目 | 检查方法 | 合格标准 |
| --- | --- | --- |
| 端口完整性 | Pin Editor Pin List / 顶层端口清单 | 每个需要物理实现的顶层信号端口都有对应 Pin |
| 分边正确 | Layout Window 查看四边 | Pin 位于规划的边或 Edge |
| 总线顺序 | 放大查看 addr / din / dout | 位序符合项目约定，没有错序 |
| Pin 间距 | Pin Editor / 合法性报告 | 满足 PDK 和项目约束，无 spacing violation |
| Pin Layer | Pin Editor / Pin 属性 | 使用允许的 Routing Layer |
| 角落与障碍物 | Layout Window 放大检查 | 避开角落预留、电源结构和禁止区域 |
| 合法性 | checkPinAssignment 报告 | 无未解决的 Pin legality violation |

#### 6.1 常见问题

| 现象 | 可能原因 | 处理方向 |
| --- | --- | --- |
| Pin 没有显示 | 图层隐藏、设计未载入或 Pin 尚未放置 | 检查数据库状态、Layer Visibility 和 Pin List |
| 部分 Pin 未放置 | Pin 名称不匹配、端口不存在、边上空间不足 | 核对网表端口名和可用边长 |
| Pin 重叠 / 间距违规 | Spacing 太小或 Pin 太密集 | 增大间距、换边、重新分组 |
| Pin Layer 不合法 | 选了不允许的层或未对齐 Track | 检查 LEF / Pin Layer 约束并合法化 |
| Bus 顺序错乱 | Pin List 顺序不符合预期 | 调整 Pin List 顺序后重新 Spread |
| 改完 Pin 后后续自动移动 | Pin 未设为 fixed 或后续流程重新优化 | 按流程决定是否固定，检查 placement / pin assignment 设置 |

### 七、课后练习

请根据本课示例完成以下任务。

:::quiz
解释 Die Boundary、Core Boundary 和 IO Boundary 的区别。| Die 是外层物理边界；Core 是主要布局区域；IO Boundary 是 IO Pin / Pad 所在外围边界或区域概念，具体取决于 Block-level 或 Full-chip 流程。
说明逻辑 Port 与物理 IO Pin 有什么区别。| Port 是逻辑端口；IO Pin 是它在物理版图中的位置和金属几何形状。
列出本课示例中 LEFT、TOP、RIGHT、BOTTOM 四边分别放置了哪些信号。| LEFT：clk、rst_n、start、din[3:0]；TOP：addr[3:0]；RIGHT：dout[3:0]；BOTTOM：done、error。
为什么不能不看 PDK 就直接把 IO Pin Layer 设置为 M3？| 不同 PDK 的金属层定义、方向、可用层和项目约束不同，M3 只是示例。
Pin Editor 中 From Center 与 Spread Across Side 有什么区别？| From Center 从边中点按指定间距展开；Spread Across Side 沿整条边均匀分布，由工具计算间距。
editPin 完成后，使用什么命令检查 IO Pin 合法性？| 使用 checkPinAssignment 检查 Pin 合法性；必要时先 legalizePin。
:::

### 八、本课总结与下一课

- 理解 IO Boundary 与 Die / Core Boundary 的关系。
- 理解 Port、IO Pin 和 IO Pad 的区别。
- 掌握按接口和总线分组的管脚规划思路。
- 认识 Pin Editor 的位置、层、分布方式和间距设置。
- 掌握 editPin、legalizePin 和 checkPinAssignment 的基础用法。

Word 课件预告的后续内容为 IO Pin 约束文件、Pin Group / Bus 顺序与自动化分配实战。进一步学习 IO 文件读写、总线管脚顺序控制，以及怎样把 Pin Assignment 固化到项目流程中。

[下一课 · 分配 I/O 端口：层、边、间距和顺序](#source-03)

### 参考资料与适用范围

[Cadence Innovus User Guide 19.11，第 270–274 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=271) · Pin Editor、四种展开方式和管脚顺序。

[Cadence Innovus User Guide 19.11，第 798–800 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=798) · I/O Pin 分配、合法化与检查。

[Cadence Community · how to move FTerms](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/16370/how-to-move-fterms/661396) · `editPin` 的示例。

菜单路径以 Innovus 20.10 实机图为参考。弹窗实拍取自公开实验讲义，字段位置和可选层以本机版本与项目数据为准。

[原课件参考 · 定义芯片尺寸与异形 Die](#floorplan-dimensions-reference)

## 摆放端口（Port） {#source-03}

端口位置定错了，后果比内部布线错更严重——内部错了还能改，端口错了可能要重新流片。

:::source
"2、摆放port"
:::

:::fig innovus-doc-19.png | 原文图 19 · 摆放端口与引脚约束
:::

:::note 这张图该看什么
Pin Editor 的打开路径。旁边几项也相关：Edit Pin Group（按组编辑，总线常用）、Edit Pin Guide（指定出线方向）、Bus Guide（总线级引导）。
:::

### 单层摆 vs 多层摆

原文给了两套命令，区别在于引脚是否分到多层金属。

:::source
"单层摆port命令："
"editPin -pinWidth 0.08  pin宽"
"-pinDepth 0.32              pin深"
"-fixOverlap 1   禁止重叠"
"-unit TRACK  对齐track"
"-spreadDirection clockwise  顺时针"
"-layer 5      摆pin的层数"
"-spreadType start 从开始点摆"
"-spacing 2 间隔2个track"
"-start 0 220 开始摆port坐标"
"-pin $input_ports 指定摆放的port "
"-fixedPin 固定port"
"-side LEFT 摆放方位"
"多层摆port命令："
"命令"
"editPin -fixOverlap 1 -fixedPin 1 -layer {M6 M8 M10} -pin \"$exif $sif\" -pinDepth 0.6 -pinWidth 0.038 -edge 3 -snap TRACK -spreadDirection counterclockwise -offsetStart 609 -unit TRACK -spacing 1 -pattern fill_checkerboard"
"解析"
"editPin -fixOverlap 1 自动修复引脚重叠"
"-fixedPin 1 锁定引脚位置"
"-layer {M6 M8 M10} 摆放金属层配置"
"-pin \"$exif $sif\" 操作对象"
"-pinDepth 0.6 引脚深度"
"-pinWidth 0.038 引脚宽度"
"-edge 3 摆放位置（0左 1上 2右 3下）"
"-snap TRACK 对齐track"
"-spreadDirection counterclockwise 排布方向逆时针（clockwise 顺时针）"
"-offsetStart 609 从起点开始偏移多少个track"
"-unit TRACK -spacing 1 间隔2个track"
"-pattern fill_checkerboard 交错排布"
"man 命令"
"命令 -help  查看命令详细使用方法"
"port 面宽计算："
"（port数量-1）* track间距/摆port层数"
"例：（51-1）*（0.2*2）/3     单位都是um"
"多层摆port 上下必须同一层（5 7 9）"
" 左右必须同一层（6 8 10）"
"port的约束  pinBlkage"
:::

:::fig innovus-doc-20.png | 原文图 20 · 摆放端口与引脚约束
:::

:::note 这张图该看什么
引脚附近的保护区域。两块红色斜纹矩形上沿标 50%，这是**部分阻挡**——限制该区域密度到 50%，不是完全禁止（完全禁止通常标 100%）。

50% 的用途：既保证有走线空间，又不浪费面积。标 100% 会让那块地方完全空着，变成「有空间但放不了东西」的浪费。

下方可见 proc0/cmem0/dddata0/u0/fd0 和 proc0/cmem0/tags0/u0/fd0 两个实例名，中间黄色虚线是引脚连接。
:::

**选择依据**：引脚少、一层放得下用单层；引脚多（尤其总线）必须多层。

原文还给了一个**面宽计算公式**：

```
port 面宽 = (port数量 - 1) × track间距 / 摆port层数
例：(51 - 1) × (0.2 × 2) / 3 = 33.3 µm
```

这个数用来确认 die 那条边够不够长。算出来要 33.3 µm 而那边只有 30 µm，就必须加层数或改分配。

### 多层摆的两条硬规则

原文两条都是踩坑总结：

```
多层摆port  上下必须同一层（5 7 9）
            左右必须同一层（6 8 10）
```

原因在金属层的 Preferred Direction：M5/M7/M9 通常垂直（上下走），M6/M8/M10 通常水平（左右走）。引脚所在层方向不对，引线就出不来。填错不会立刻报错，布线时才发现「这根线怎么都接不出来」。

### editPin 参数逐个说清

| 参数 | 本例值 | 含义 | 填错的后果 |
|---|---|---|---|
| `-fixOverlap` | 1 | 自动修复引脚重叠 | 0 时引脚可能叠在一起短路 |
| `-fixedPin` | 1 | 锁定位置 | 不加则后续优化会移动引脚，顶层对接错位 |
| `-layer` | {M6 M8 M10} | 可用金属层，按序分配 | 层方向不对，引线出不来 |
| `-pin` | "$exif $sif" | 操作对象（变量） | 变量未定义则空操作 |
| `-pinDepth` | 0.6 | 向内深度（µm） | 太浅接不上，太深占内部空间 |
| `-pinWidth` | 0.038 | 宽度（µm） | 太窄电阻大、EM 风险 |
| `-edge` | 3 | 摆哪条边：**0左 1上 2右 3下** | 数字含义与直觉不同，最易错 |
| `-snap` | TRACK | 对齐轨道 | 不对齐则布线器接不上，报开路 |
| `-spreadDirection` | counterclockwise | 沿边展开方向 | 与相邻模块相反则对接错位 |
| `-offsetStart` | 609 | 起点偏移（track 数） | 与相邻模块不对齐 |
| `-unit` | TRACK | 数值单位 | 填 µm 却给 track 数，位置差几十倍 |
| `-spacing` | 1 | 引脚间隔（track） | 太小串扰，太大放不下 |
| `-pattern` | fill_checkerboard | 交错排布 | 直排占轨道多 |

:::pitfall 引脚摆放最常见的四个坑
1. **漏 `-snap TRACK`**：引脚落在两条 track 之间，布线器接不上，报开路但图上看着连着；
2. **`-edge` 数字搞错**：3 是下边不是右边，放错边等于整个模块接口方向错了；
3. **`-unit` 与数值不匹配**：单位写 TRACK 却按 µm 算，位置差几十倍；
4. **忘了 `-fixedPin`**：摆好的引脚在后续优化中被移动。

这四个在版图上都不明显，只有跑连通性检查才暴露。摆完必须立刻验证：总数、每条边数量、坐标是否在轨道上。
:::

原文最后一句提到 `port的约束 pinBlkage`——引脚附近要留空间，因为引脚本身占金属、引线需要缓冲带、宏的引脚尤其拥挤。

## 摆放 Memory / SRAM / 宏 {#source-04}

宏的摆放是 Floorplan 里最花时间、最影响结果的部分。宏一旦放定，标准单元只能在剩下的空间里挤。

### 四条摆放规则

每条都有明确的工程理由。

:::source
"3、摆放mem/sram/macro"
"摆放mem的规则"
"1）所有的mem需要根据模块进行划分、标记, 同模块的要尽量摆在一块"
:::

:::fig innovus-doc-21.png | 原文图 21 · 摆放 Memory、SRAM 与宏单元
:::

:::note 这张图该看什么
一个典型布局：左侧一块大紫色宏、中间大片灰色标准单元行、下方三块较小深色模块。红箭头指向 Design Browser 打开入口。

这个布局符合四条规则：大宏贴边、标准单元区保持完整、小宏填在底部、黄色引脚朝内。
:::

**规则一：按模块分组摆放**——同一模块内部连线最密集，聚在一起线短、省资源、时序好。分散在两端的话模块内线要横穿整个芯片。

**规则二：贴边放、先大后小**——宏占的地方不能放标准单元，放中间会把核心区打碎成放不下一行单元的碎片。先定对位置敏感的大宏，再用灵活的小宏填空。

:::source
"2）所有的mem尽量贴边摆放，先摆较大的，再摆较小的"
"3）mem和mem之间一定留有channel（沟道）"
"1.如果mem很多，可以用marchlearning跑一版，建议每个阶段都用它跑一版"
"marchlearning可以通过配置文件约束边界要求，间距要求，自动摆一版floorplan"
"2.先摆一版导出，基于这一版做调整"
"4）mem摆放尽量避开io的port位置，mem出pin尽量朝里面"
"摆放fp的工具栏"
:::

:::fig innovus-doc-22.png | 原文图 22 · 摆放 Memory、SRAM 与宏单元
:::

:::note 这张图该看什么
Floorplan Toolbox 的入口（Floorplan 菜单 → Floorplan Toolbox…）。这是摆宏的主力工具窗口。
:::

:::fig innovus-doc-23.png | 原文图 23 · 摆放 Memory、SRAM 与宏单元
:::

:::note 这张图该看什么
Floorplan Toolbox 面板的三组功能（红字已标注）：

**① Shift（贴边）**：To Core Box / To Die Box / 1 by 1，把宏精确推到边界。手工拖很难精确贴边。

**② Space（间距）**：批量设置宏间距。多个宏并排时间距必须一致，否则通道宽度不均匀、布线资源分配失衡。**Honor Halo** 勾选后会考虑 halo 存在，避免算出的间距被 halo 吃掉。

**③ Align（对齐）**：多宏边对齐。不对齐会留锯齿状空隙——放不下单元，布线还要绕，双重浪费。

右侧版图中宏标注的 14.715 是尺寸数字。
:::

**规则三：宏之间一定留 channel**。原文还给了两个实用做法：

```
1. mem 很多时用 marchlearning 跑一版，建议每个阶段都跑一版
2. 先摆一版导出，基于这一版做调整
```

marchlearning 是自动摆宏工具，可配边界和间距要求。**关键在「先摆一版导出，再基于这版调整」**——把它当起步方案生成器，不要指望一次给最优解。

**规则四：避开 IO port，出 pin 朝里**。IO 附近走线需求最大，宏摆那里会抢资源；引脚朝外等于对着墙，线只能绕一大圈回来。

### 通道到底留多宽：原文给了算法

这是原文最有价值的干货之一：

```
根据 mem 出 pin 情况、pin 数量、要走 metal 层的 pitch，算出总线宽
例：出 30 个 pin，走 M6、M8，pitch 0.1 µm
30 × 0.1 / 2 = 1.5 µm
```

推导：30 根线各占 1 个 pitch 需 3 µm 单层宽；分两层每层 15 根，得到 1.5 µm。

**但 1.5 µm 只是理论下限**，工程上要加余量：

| 因素 | 加多少 |
|---|---|
| 线间需要间距（不只占 track） | ×1.5–2 |
| 过孔和绕行空间 | ×1.2 |
| 电源线穿过通道 | 加固定值 2–5 µm |

所以 1.5 µm 的理论值，实际通常留 **4–6 µm**。

:::pitfall 通道留窄了不会立刻报错
后果不是「布线失败」，而是**大量绕远路**：线绕到别处走，那片区域时序变差、拥塞上升。要到 route 阶段才暴露，那时改通道意味着重跑 place、CTS、route 全部流程。

所以 floorplan 阶段要按**上限**估，不要按下限。
:::

### 背靠背摆法

原文提到的进阶技巧：两个宏引脚都朝同侧时，背对背放置（引脚都朝外）中间只需很小通道甚至不需要，相比面对面省下整整一条通道。

**代价**：引脚朝外意味着线要绕过宏才能到内部区域。适合引脚少、连线不密集的宏，或配合顶层走线使用。原文提醒「需要特定的角度」——不是简单贴一起，要考虑出线方向。

:::tip 宏摆放检查清单
1. 每个宏都贴边或有记录的理由
2. 同类宏引脚朝向一致
3. 相邻宏间距相等（用 Space 批量设）
4. 宏与 core 边界之间没有小于 3 µm 的窄缝
5. halo 之间没有互相重叠
6. 宏没有压住电源网格（PowerPlan 后必须复查）

第 6 条最容易漏：宏在 PowerPlan **之前**摆，摆时看不到电源网格。
:::

## 添加物理单元（physical only cell） {#source-05}

概念先行：**physical only cell 是只有物理信息、没有时序信息的单元**。它们不参与逻辑功能、不参与时序分析，但**必须存在**，否则芯片造不出来或有可靠性问题。

:::source
"4、添加physicalcell"
"概念：什么是physical only cell？  只有物理信息，没有时序信息的单元"
"1）endcap cell（boundary cell）"
"目的： 防止边缘效应，防止过刻蚀的情况出现，打在core四周以及mem的四周"
"需要检查：打完之后有没有缺失的情况"
"2）tap cell"
"目的： 为了防止闩锁效应（Latch-up）,（闩锁效应： VDD和VSS形成一个低阻通路，容易造成短路、烧毁）"
"3）tiecell"
"目的：为了防止一些pin出现floating悬空的情况，需要插入tiecell"
"tiecell种类分为两种"
"TieHigh   始终为1"
"TieLow   始终为0"
"4）Decap   cell   "
"目的：为了防止IRDROP的问题，相当于一个小电容，需要额外的电荷时提供电荷，不需要额外电荷时，进行充电到最大"
"IRDROP:电压降，电压经过导线的传输，随着距离的加大，会出现电压降低的现象"
"5）Filler Cell "
"目的： 用于填充空白区域，方便进行生产，形成完整的井连接"
"6）ESD cell"
"目的：防止静电的影响，通过esd释放静电电流"
"特别的单元"
"spare cell    inv最多，buf次之， flop较少  预备单元，在eco阶段使用"
"延伸："
"抓取所有的endcap"
"selectInst [dbGet top.insts.name ENDCAP_*]"
"抓取所有的tapcell"
"selectInst [dbGet top.insts.name WELLTAP_*]"
:::

原文列了六类加一个特殊类别，逐类说清「为什么需要」。

### ① Endcap cell（boundary cell）

防边缘效应和过刻蚀，打在 core 四周以及 mem 四周。

**为什么**：制造时刻蚀速率在图形边缘和中间不同（负载效应）。行两端的单元没有保护会被过刻蚀，导致尺寸偏差、漏电增加。Endcap 是「牺牲边」。

**检查项**：打完查有没有**缺失**。缺失位置往往是宏拐角、异形切口边缘——这些地方工具容易算错。

### ② Tap cell

防闩锁效应（Latch-up）。原文的定义很准确：**VDD 和 VSS 形成一条低阻通路，容易造成短路、烧毁**。

**机理**：CMOS 天然存在寄生的 NPN 和 PNP 三极管，交叉耦合形成可控硅结构。正常时关断，但电流注入（ESD、电源浪涌）会触发导通，形成 VDD→VSS 低阻通路。导通后即使触发条件消失也**自己维持**（这就是「闩锁」），电流持续增大直到烧毁。

Tap cell 给阱和衬底提供密集偏置接触，把寄生三极管的基极电位钉住，让它不容易被触发。

### ③ Tie cell

防 pin 悬空。网表里的 `1'b0`/`1'b1` 常量，综合工具不会真的接电源地，而是留一个待接常量的端口。直接接 VDD/VSS 金属有 ESD 和可靠性风险，所以要插 tie cell：**TieHigh 恒为 1，TieLow 恒为 0**。

### ④ Decap cell

防 IR drop。原文的比喻很到位：**相当于一个小电容，需要电荷时提供，不需要时充电到最大**。

数字电路翻转时瞬间拉大电流，电源网格来不及供就会局部掉压（动态 IR drop）。Decap 就近储能、瞬间放电补上。原文对 IR drop 的定义：**电压经导线传输，随着距离加大出现电压降低**。

### ⑤ Filler cell

填充空白区域，方便生产，**形成完整的阱连接**。单元之间空隙里没有阱接触结构，会导致阱不连续（闩锁风险）和制造图形不连续（DRC 违例）。Filler 让整行阱连成一片。

:::pitfall Filler 的插入时机
**必须在时序优化之后、布线之前。**

- 太早：优化要插 buffer，行里已填满 Filler，插不进去 → 优化失败；
- 太晚：布线已完成，Filler 塞进去和走线冲突 → 大量 DRC。

正确位置：Place → 时序优化 → Filler/Tap → Route。
:::

### ⑥ ESD cell

防静电，通过 ESD 单元释放静电电流。主要用在 IO 附近——生产、封装、测试、使用中都可能遭遇静电放电，瞬时电压可达数千伏，ESD 单元提供安全泄放路径。

### 特别单元：spare cell

原文给了实用经验值：**inv 最多，buf 次之，flop 较少**。

**为什么预留**：流片后的 ECO 不能新增单元（掩模已做好，只能改连线），版图里没有空闲单元就改不了。spare cell 就是留后路。**为什么 inv 最多**：反相器最简单、面积最小、最容易改造成想要的功能（两个串起来就是 buffer）。

### 抓取命令与数量核对

```tcl
selectInst [dbGet top.insts.name ENDCAP_*]   ;# 抓所有 endcap
selectInst [dbGet top.insts.name WELLTAP_*]  ;# 抓所有 tap cell
```

`top.insts` 是顶层所有实例，`.name` 取名字，`ENDCAP_*` 是通配符。dbGet 用法见 [dbGet 专题](/lesson/03-01j-dbget/)。

:::tip 数量核对法
不要只看「抓到几个」，要算**应该有几个**：

```
endcap 数量 ≈ (core 周长 / endcap 宽度) × 2 + 宏周长相关
 tap cell 数量 ≈ core 面积 / tap 间距规则
```

实际与估算差太多就说明有区域漏打。这比肉眼看图可靠。
:::

## 布局与布线约束 {#source-06}

约束区域是「人工干预工具决策」的手段。用得好解决局部问题，用滥了让全局变差。

### 5.1 三种分组约束：guide / region / fence

这三个词的区别是面试常考，也是操作最容易混的。原文定义非常精准，值得逐字读。

:::source
"5、添加布局约束布线约束"
"5.1摆放stdcell的约束"
"guide   可进可出：属于该模块的可以放在guide里面，也可以不放在guide里面，其他模块也可以放guide里面"
"region  可进不可出：属于该模块的stdcell只能放在region里面，不属于的可以放也可以不放  bound"
"fence   不可进不可出：属于该模块的stdcell只能放在fence里面，不属于的不可以放在fence区域"
"创建的命令"
"setup.tcl "
"post init {}"
"prefloorplan {}"
"postfloorplan {    }"
"preplace {  }"
"postplace {}"
"prects {}"
"postcts {}"
"setPlaceMode -place_hard_fence true 强制布局阶段，将region视为强约束"
"setOptMode -opt_honor_fence true  强制优化阶段，遵循region/fence 约束"
"根据group创建约束"
"createInstGroup group1 -fence {58 343 180 388}"
"addInstToInstGroup group1 {proc0/iu0/FE_OCP_DRV_C1140_n_1 proc0/iu0/FE_OFC1055_n_1376}"
"例子"
"createInstGroup group1 -fence {58 343 180 388}"
"createInstGroup group2 -guide  {221 343 347 388}"
"createInstGroup group3 -region   {385 343 520 388}"
"删除fence"
"deleteInstGroup group1"
"5.2阻止工具在区域内摆放单元 placement blockage"
"soft   place阶段不能摆放cell,但是optcts、route等阶段可以"
"hard  任何阶段都不能摆放stdcell"
"partial 需要设置百分比，控制区域内的cell的密度"
"Macro_only  不允许摆放macro，stdcell可以摆放"
"使用命令："
"createPlaceBlockage -box {37 149 156 218} -type hard  -name hard_blk01"
"createPlaceBlockage -box {238 153 390 218} -type soft -density 50 -name soft_blk01"
"createPlaceBlockage -box {478 167 674 228} -type partial   -density 50  -name part_blk01"
"页面"
:::

:::fig innovus-doc-24.png | 原文图 24 · 布局与布线约束练习
:::

:::note 这张图该看什么
工具栏 Create Placement Blockage 按钮（提示文字标注快捷键 Shift+Y，F3 用于切换类型）。版图中中间一块深红色矩形被两侧灰色标准单元行包围，区域内标了引脚位置——这块区域被禁止摆放标准单元。
:::

用一个停车场的比喻理解三者：

- **guide 像「推荐停车区」**：你的车可以停这儿也可以停别处，别人的车也能停这儿；
- **region 像「专属车位」**：你的车必须停这儿，别人的车可以停（但不保证）；
- **fence 像「私家车库」**：你的车只能停这儿，别人的车绝对不能进。

| 类型 | 原文定义 | 通俗解释 |
|---|---|---|
| **guide** | 可进可出 | 建议区，不强制 |
| **region** | 可进不可出 | 软边界 |
| **fence** | 不可进不可出 | 硬边界 |

**选择依据**：想引导聚集但不限制死 → guide；想保证不散开但容忍混入 → region；想彻底隔离（如模拟电路远离数字噪声）→ fence。

创建与删除：

```tcl
createInstGroup group1 -fence  {58 343 180 388}
createInstGroup group2 -guide  {221 343 347 388}
createInstGroup group3 -region {385 343 520 388}
addInstToInstGroup group1 {proc0/iu0/FE_OCP_DRV_C1140_n_1 ...}
deleteInstGroup group1
```

坐标 `{x1 y1 x2 y2}` 是矩形左下角和右上角。

### 两个强制遵循的开关

不加这两行，工具可能「不完全遵守」约束：

```tcl
setPlaceMode -place_hard_fence true   ;# 布局阶段把 region 当强约束
setOptMode -opt_honor_fence true      ;# 优化阶段也遵循 region/fence
```

:::pitfall 加了 fence 但结果没生效
最常见原因是漏了上面两个开关。

判断方法：跑完 place 后用 `dbGet` 查 fence 区域内的实例列表，看有没有不属于该组的实例混进来。有就是没生效。
:::

### setup.tcl 的流程钩子

原文列了一串空函数（`post init {}`、`prefloorplan {}`、`postfloorplan {}`、`preplace {}`、`postplace {}`、`prects {}`、`postcts {}`），这是**流程脚本的钩子机制**：把各阶段前后要执行的操作挂在这些函数里，流程跑到对应阶段自动调用。

实际用途：`postfloorplan` 加约束区并检查宏摆放；`preplace` 设 place 模式参数；`postplace` 跑检查导报告。这样整个流程一条命令跑完，不需要人工中途敲命令——**这也是可复现的关键**。

### 5.2 四种 placement blockage

区别在于「什么时候生效」：

| 类型 | 什么时候挡 | 用途 |
|---|---|---|
| **soft** | place 阶段不能摆，optcts、route 阶段可以 | 给布线留临时通道 |
| **hard** | 任何阶段都不能摆 stdcell | 永久禁放区 |
| **partial** | 按百分比控制密度 | 降低局部密度 |
| **Macro_only** | 不允许摆 macro，stdcell 可摆 | 防宏挤进某区域 |

**soft 与 hard 的核心区别**：soft 只在 place 阶段生效，后续优化和布线阶段单元可以进去。适合「我预留空间给布线，布线完空间可以还回去」的场景。**partial 最实用**：不禁止只限密度，如设 50% 则最多填一半，剩下一半留给布线。

```tcl
createPlaceBlockage -box {37 149 156 218} -type hard -name hard_blk01
createPlaceBlockage -box {238 153 390 218} -type soft -density 50 -name soft_blk01
createPlaceBlockage -box {478 167 674 228} -type partial -density 50 -name part_blk01
```

快捷键 `Shift+Y` 创建，`F3` 切换类型。删除：

```tcl
deletePlaceBlockage -all          ;# 删全部
deletePlaceBlockage <name>        ;# 按名字
deletePlaceBlockage -type soft    ;# 按类型
```

:::pitfall 按类型删很危险
`-type soft` 会删掉**所有** soft blockage，包括精心设置的那些。

调试时想删一个测试用的 blockage，用 `-all` 或 `-type` 都是灾难。正确做法是**给每个 blockage 起有意义的名字**，按名字删。
:::

### 5.3 halo：宏的保护圈

在 mem 四周打一圈 halo，不允许在范围内摆 cell。三个理由：宏引脚要从边上出来需要走线空间、电源环通常布在周围、边界有制造规则要求。

原文提到**「一般 flow 自带会打 halo」**——标准流程脚本通常已设默认 halo。但如果手工挪了宏，要检查 halo 有没有跟着移动。

:::source
"快捷键： shift+y    "
"切换placementblkage 类型:  F3"
"删除palcementblkage"
"deletePlaceBlockage -all"
"deletePlaceBlockage name"
"deletePlaceBlockage  -type  soft"
"5.3 halo  一般flow自带会打halo"
"在mem四周打一圈halo，不允许在mem的halo范围内摆cell"
:::

:::fig innovus-doc-25.png | 原文图 25 · 布局与布线约束练习
:::

:::note 这张图该看什么
Edit Floorplan 子菜单的完整清单，这是约束区域的「总目录」：

| 菜单项 | 阻挡什么 | 用途 |
|---|---|---|
| Cut Rectilinear | —— | 切异形边界 |
| Create Size Blockage | 尺寸调整 | 保护区域不被 resize |
| Create Placement Blockage | 标准单元摆放 | 留通道、避障碍 |
| Create Routing Blockage | 布线 | 保护敏感区域 |
| Create Pin Blockage | 引脚区域 | 引脚附近留缓冲 |
| Edit Halo | 宏保护圈 | 调整禁放范围 |
| Color Module | —— | 视觉区分（不影响物理） |
| Legalize Floorplan | —— | 检查宏重叠、越界 |
:::

### 5.4 布线约束 routing blockage

不允许工具在指定范围内走线。**注意可只挡指定层**，其他层照常走——这是 routing blockage 比 placement blockage 更精细的地方。

:::source
"5.4布线的约束"
"概念：routing blockage 不允许工具在指定的范围内走线"
"命令："
"createRouteBlk  -box {743 173 876 228} -layer {M3 M5} -name route_blk01"
"页面"
:::

:::fig innovus-doc-26.png | 原文图 26 · 布局与布线约束练习
:::

:::note 这张图该看什么
含多种约束区域的实际版图。深红色实心块是 Routing Blockage（线不能过）；棕色 group1(TU=0.1%) 是几乎空的区域；黄色/粉色/白色网格块是不同密度的约束区，粉色标 100% 表示允许填满。

读这张图的方法**不看颜色，看标注的百分比**：0% 完全禁止，100% 允许放满，中间值是密度上限。
:::

```tcl
createRouteBlk -box {743 173 876 228} -layer {M3 M5} -name route_blk01

deleteRouteBlk -all              ;# 删全部
deleteRouteBlk -name <name>      ;# 按名字
deleteRouteBlk -layer {M1 M3}    ;# 按层
deleteRouteBlk -box {}           ;# 按区域
```

快捷键 `Shift+B`。

:::note 四种 Blockage 的关键区别
| | 挡什么 | 挡不挡布线 |
|---|---|---|
| Placement Blockage | 标准单元**摆放** | **不挡**，线可过 |
| Routing Blockage | **布线** | 挡 |
| Pin Blockage | **引脚区域** | 部分挡 |
| Size Blockage | **尺寸调整** | 不挡 |

最容易混的是第一个：**Placement Blockage 不挡布线**。所以「给布线留通道」用它是对的——你只是不让单元占地方，线还是要从这里过。
:::

:::pitfall 约束区域设太多
新手遇到问题就加 blockage，越加越多，最后设计被切得七零八落。

**判断标准**：约束区域总面积超过 core 的 **20%**，就该怀疑 floorplan 本身有问题。正确做法是回去调宏位置或通道宽度，而不是用 blockage 打补丁。

blockage 的正确用途是**局部微调**，不是**全局重排**。
:::

### 原文的 9 步练习

:::source
"快捷键： shift+b"
"删除routeblkage"
"deleteRouteBlk -all   删除所有"
"deleteRouteBlk -name   blk的name"
"deleteRouteBlk -layer  {M1 M3}  "
"deleteRouteBlk -box  {}   删除指定区域的blkage"
"练习："
"1、创建一个fence    "
"2、创建一个hard  placeblkage（用命令）"
"3、创建partial placeblkage（用命令）"
"4、创建soft  blkage （用界面）"
"5、创建routing blkage  (用命令)"
"6、删除hardblkage"
"7、写一个tcl实现上面的操作， 加上注释"
"8、删除之前的所有约束"
"9、执行自己的脚本"
:::

这套练习很完整，**第 7 步是关键**：把界面操作翻译成 tcl。做完这一步才算真的理解每个参数。

## 导入导出与质量评估 {#source-07}

### 吐出与吃进：四种交接方式

:::source
"6、吐出flooplan的tcl文件/产生一个fp.tcl文件"
"产生fp的tcl"
"writeFPlanScript  -selected    -fileName ../scripts/stu_0131_placemem.tcl"
"吃fp的tcl"
"source  ../scripts/stu_0131_placemem.tcl"
"吐出def文件(innovus)        注：01版本只动了mem"
"defOut -floorplan  data/floorplan_01.def "
"读入def文件"
"defIn data/floorplan_01.def"
"7 如何评估floorplan的好坏"
"7.1 整体看上去整齐，美观"
"7.2 要根据place的结果来评判，place的setup时序是否有违例， congestion map是否有大量红色， cell density是否有较高的地方"
"congestion map:  会有个图层可以查看congestion分布，颜色深度就是严重程度，颜色越深，越严重"
"congestion：绕线资源的拥塞程度，congestion越严重，线就越绕不通"
"congestion可以通过命令查看overflow的值  H(横向)和V(纵向)"
"overflow的值不要超过1%    0.1%-0.2%(3nm)"
"reportCongestion -hotSpot -overflow  "
:::

:::fig innovus-doc-27.png | 原文图 27 · 导入导出与质量评估
:::

:::note 这张图该看什么
reportCongestion -overflow 的输出。逐项读：

`Usage: (4.0%H 5.1%V)` 是横向/纵向**轨道使用率**（floorplan 阶段几乎没走线，很低正常）；`(1.521e+05um 2.175e+05um)` 是总轨道长度；`(30183 43159)` 是轨道数量。

`Overflow: 214 = 214 (0.42% H) + 0 (0.00% V)` 是关键：214 个轨道需求超容量，**全部来自横向**（占横向容量 0.42%），纵向为 0。

**判读**：横向轻微溢出，远低于 1% 阈值，横向资源略紧但可接受。横向纵向分开看的意义在于——若横向严重而纵向为 0，说明该增加横向布线层或调整单元朝向。
:::

四组命令对应四种交接方式，区别在于 tcl 与 def：

| | tcl 脚本 | def 文件 |
|---|---|---|
| 内容 | 命令序列（做了什么） | 数据（结果是什么） |
| 可读性 | 人可读，能看懂意图 | 机器可读，格式固定 |
| 可修改 | 能改参数重跑 | 改起来麻烦 |
| 用途 | 交接、复现 | 跨工具交换 |

实践建议：自己用 tcl（能改能读），跨工具/跨团队用 def（标准格式）。

原文有个注记很实用：**「01 版本只动了 mem」**。这是版本命名习惯——每次改动给编号并说明改了什么，出问题能快速回退。

### 怎么评估 floorplan 好不好

原文给两条：

**7.1 整体看上去整齐、美观** —— 听起来主观，但有道理：**整齐意味着资源分配均匀**。宏对齐、间距一致、没有奇形怪状的空隙，通常说明空间利用合理。歪歪扭扭的布局几乎一定有资源分配问题。

**7.2 根据 place 的结果来评判** —— 这才是硬指标，三个检查点：place 的 setup 时序是否违例、congestion map 是否大量红色、cell density 是否有较高处。

**为什么用 place 结果反评 floorplan**？因为 floorplan 阶段还看不出来，只有真正摆了单元、做了全局布线，才知道空间够不够。

### congestion 与 overflow：最硬的判据

原文给了很具体的阈值，这是全书最有价值的数据之一：

```
overflow 的值不要超过 1%    0.1%-0.2%(3nm)
reportCongestion -hotSpot -overflow
```

| 工艺 | 可接受 overflow |
|---|---|
| 一般工艺 | < 1% |
| 3nm 等先进工艺 | 0.1% – 0.2% |

**为什么先进工艺要求更严**：先进工艺 pitch 更小、双重图形等规则更复杂，布线资源更紧张，一点溢出就造成大面积绕不通。

:::tip 用 overflow 做 A/B 对照
调整 floorplan 后用**同样命令参数**再跑一次，对比溢出总量和横纵比例。

这比看拥塞图颜色可靠——颜色受图例阈值影响，数字不会。
:::

## 常见问题与进阶技巧 {#source-08}

原文这节是问答形式，每个问题都是真实遇到的。

:::source
"8 floorplan的一些问题"
"8.1 init design之后有很多mem/分给自己的模块有很多mem/mcaro，怎么更快的进行fp"
"1）使用工具自动摆放macro的界面，但是这种方法较为粗糙"
"或者使用命令   "
"Set_fp_stragety  -macros_on_edge  on  "
:::

:::fig innovus-doc-28.png | 原文图 28 · 常见问题
:::

:::note 这张图该看什么
Generate Floorplan 子菜单，红箭头指向 Place Macros…——自动摆宏的入口。子菜单还有 Prototype Design（原型设计）、Initialize Fast Timing Analysis（快速时序）、Fast Slack Analysis/Display（快速裕量分析）、Analyze Floorplan（分析布局）、Generate Fence（生成围栏）。

**自动摆宏的结果绝不能直接交付**：它的目标函数（通常总线长最短）不等于项目目标，可能把该相邻的宏分开，或把宏放在挡住电源网格的位置。正确用法是「自动摆 → 人工逐个检查调整 → 定稿」。
:::

### 问题一：宏很多，怎么更快做 floorplan

**方案 A 自动摆放**：`Generate Floorplan → Place Macros…`，或命令 `set_fp_strategy -macros_on_edge on`（把宏往边上推）。**原文评价「较为粗糙」**，只能给初始方案。

**方案 B marchlearning**：设置 fp 约束规则，让工具自动摆放 mem。比方案 A 可控，因为能配边界、间距等约束。

两个方案的共同点：生成**初始版本**，然后人工调整。

### 问题二：通道宽度怎么算

原文答得最详细，也是面试高频题：

```
根据 mem 出 pin 情况、pin 数量、metal 层 pitch，算出总线宽
例：30 个 pin，走 M6、M8，pitch 0.1 µm → 30 × 0.1 / 2 = 1.5 µm
```

原文还问了三个反问——这是真正的工作经验：

```
如何确定 mem 之间的 channel 是足够的？依据是什么？
通常你们工作中 mem 之间 channel 留多大？为什么？
```

这三问没有标准答案，取决于项目。但思考框架固定：**按最坏情况估 + 留余量**。

### 问题三：还有别的摆法吗

**背靠背摆法**：channel 可减到最小，节省大量面积。分上下结构（长边相邻）和左右结构（短边相邻）——前者通道更长更窄，后者相反，选哪个看引脚分布。

原文提醒「需要特定的角度」：背靠背不是简单贴一起，要考虑出线方向。两个宏引脚都朝内时背靠背会让引脚面对面，反而更糟。

### 问题四：dontuse cell list

原文这段讲**流程管控**：PR 每个阶段 flow 会设 dontuse cell 禁止使用某些单元；ECO 阶段要检查设计里有没有 dontuse 的单元，需要替换。

**为什么有 dontuse list**：某些单元有已知硅后问题、某些在特定工艺角下时序不收敛、某些功耗或面积过大。

**为什么必须检查**：flow 可能在早期用了某单元，后来该单元被加入禁list。设计里已有它，签核时不替换会被判不合格。这是**签核固定项**，漏了会导致流片后才发现问题。

:::source
"2）使用marchlearning"
"设置fp的一些约束规则，让工具ai自动摆放mem"
"2、macro之间Chanel的计算方法？ "
"如何确定mem之间的chanel是足够的？依据是什么？"
"通常你们工作中mem之间chanel留多大？为什么？"
"根据mem的摆放出pin情况，以及pin的数量，以及要走的metal层的pitch，计算得出总线宽"
"例如：有一个mem，出pin为30个，走M6，M8，假设pitch是0.1um"
"30*0.1/2= 1.5um"
"3、除了通常的摆放mem方法还有什么方法可以摆放"
"背靠背摆法，chanel可以减小到最低，节省大量面积"
"上下结构，左右结构"
"注意：背靠背，中间也会有chanel，只是很小，需要特定的角度"
"4、关于dontuse cell 的list"
"在PR每个阶段，flow会设置dontusecell,禁止工具使用一些指定的cell"
"在eco阶段，会有一个检查，是否有dontuse的cell在design中，需要进行替换"
:::

## 实操：完整的 floorplan 脚本 {#source-09}

原文最后给了一个真实项目的完整操作，值得逐行读。

:::source
"5）实操"
"1.定义形状"
"floorplan -noSnapToGrid -b 0 0 935.712 456.456  0 0 935.712 456.456"
"1.2 1.2285 934.512 455.2275 #die 坐标 IO 坐标 core 坐标"
"addObjFPlanCutBox cell bpu40_vae_top_wrapper  0 0 566.352 228.228"
"#切角坐标。"
:::

:::fig innovus-doc-29.png | 原文图 29 · 实操：定义形状与抓取、摆放端口
:::

:::note 这张图该看什么
完成切角后的版图轮廓，灰色区域呈 L 形：左上角被切掉一块矩形，形成直角台阶。区域内密排横线是标准单元摆放行，左下角黄色小标记是引脚。**这个形状就是脚本里 addObjFPlanCutBox 命令的结果。**
:::

### 第一步：定义形状

:::source
"2.抓取port"
"--抓取所有 port"
"set all_ports [dbget top.terms.name]"
"set fh [open \"ports_from_db.txt\" w]"
"puts $fh [join $all_ports \"\\n\"]"
"close $fh"
"--抓取 unplace 的 port"
"set unplaced [dbget [dbget -p top.terms.pStatus unplaced].name]"
"set f [open \"unplaced_terms.txt\" w]"
"foreach t $unplaced { puts $f $t }"
"close $f"
"1"
"redirect -file physicalcell_name.txt {puts [dbget top.physInsts.name ]}"
"--抓取 input/output port"
"get_ports -filter \"direction == in/out\""
"--取消摆放"
"dbset top.terms.pStatus unplaced"
"dbset selected.pStatus unplaced"
"3.摆放port"
"设置变量"
"set A  [get_object_name [get_ports A*]]"
"命令"
"editPin -fixOverlap 1  -fixedPin 1    -layer {M6 M8 M10}    -pin \"$exif $sif\"    -pinDepth 0.6   -pinWidth 0.038 -edge 3   -snap TRACK -spreadDirection counterclockwise  -offsetStart 609    -unit TRACK -spacing 1   -pattern fill_checkerboard"
"解析"
"editPin -fixOverlap 1        自动修复引脚重叠"
"-fixedPin 1                  锁定引脚位置"
"-layer {M6 M8 M10}           摆放金属层配置"
"-pin \"$exif $sif\"            操作对象"
"-pinDepth 0.6                引脚深度"
"-pinWidth 0.038              引脚宽度"
"-edge 3                      摆放位置（0左 1上 2右 3下）"
"-snap TRACK                  对齐track"
"-spreadDirection counterclockwise  排布方向逆时针（clockwise 顺时针）"
"-offsetStart 609             从起点开始偏移多少个track"
"-unit TRACK -spacing 1       间隔2个track"
"-pattern fill_checkerboard   交错排布"
:::

`-b` 后面是三组坐标，原文注释说得很清楚：`die 坐标 / IO 坐标 / core 坐标`。完整形式是：

```tcl
floorplan -b <die_x1 die_y1 die_x2 die_y2> <io...> <core...>
```

本例 die 和 IO 坐标相同（无独立 IO ring），core 那组在注释里给了（`1.2 1.2285 934.512 455.2275`）。

`-noSnapToGrid` 是不对齐网格，用于大尺寸非整数坐标场景。切角坐标 `0 0 566.352 228.228` 从原点切掉 566 × 228 µm——接近一半面积，说明这是 L 形大模块。

### 第二步与第三步：抓取、验证、摆放

脚本后半段的价值在于展示了**完整工作流**，中间有两次验证动作（抓 port 两次）：

```
定义形状 → 抓取检查 → 摆端口 → 再抓取验证
```

**「抓两次对比」是核心工程习惯**：第一次抓所有 port 知道总数，第二次抓 unplaced 知道还剩多少。摆完再抓一次，应该为空；不空就说明漏了。

**`dbset top.terms.pStatus unplaced` 很危险**——如果之前精心摆过，一执行全没了。所以要先把当前状态导出（`writeFPlanScript`）再操作。

**`set A [get_object_name [get_ports A*]]`** 是变量赋值示例。用变量的理由：端口组经常需要重复操作（摆一次、检查一次、改一次），写死端口名的话加一个端口就要改三处。

## 完整检查清单 {#checklist}

Floorplan 做完，逐项过一遍：

:::check
- Die/Core 尺寸与上游清单一致，手工核对「Die 高 = Core 高 + 上下边距」算式
- 原点位置（左下角/中心）与上游约定一致，没有凭习惯选
- 异形切角坐标与要求一致，切掉的区域原本不需要放宏
- 所有 port 已摆放，`unplaced_terms.txt` 为空或有明确解释
- 端口对齐到轨道（`-snap TRACK`），总数与网表一致
- 多层摆 port 的层方向正确：上下用 5/7/9，左右用 6/8/10
- 引脚附近有 pin blockage，密度设置合理
- 每个宏都贴边或有记录的理由，同类宏引脚朝向一致
- 相邻宏间距相等，宏之间没有小于 3 µm 的窄缝
- 所有宏设了 halo，halo 之间没有重叠
- 通道宽度按「引脚数 × pitch ÷ 层数」估算并留了 1.5–2 倍余量
- 六类 physical cell（endcap/tap/tie/decap/filler/ESD）该加的已加，数量核对过
- `reportCongestion -overflow` 已跑，overflow < 1%，横向纵向分别记录
- guide/region/fence 三种分组约束按需设置，`-place_hard_fence` 已开
- 四类 blockage 没有遗留的临时设置，按名字管理而非按类型批量删
- 所有 floorplan 参数已写入 tcl，可从干净数据库重跑
- dontuse cell 检查已做，设计中没有被禁用的单元
:::

## 自测 {#quiz}

:::quiz
site 和 row 分别是什么？为什么标准单元宽度必须是 site 的整数倍？| site 是摆放的最小宽度单位，row 是高度等于标准单元高度、由 site 横向重复组成的条带。宽度为 site 整数倍才能保证相邻单元电源轨对齐连续。
单元不在 row 上会导致什么问题？为什么？| 没有 legalize，底层图形颜色映射错乱，在双重图形工艺下引发 base DRC 违例。修法是手动或自动 legalize。
port、pin、terminal 三者的区别是什么？| port 是模块对外的逻辑接口名；pin 是单元或宏的输入输出脚；terminal 是 port 的物理实现，即边界上的一段金属 shape。
Core Utilization 0.706 和 Cell Utilization 0.513 差 19 个百分点，差在哪？| 差在宏和其他物理单元占的面积。前者算所有占用，后者只算标准单元。
Dimension 高 596.79、Die Size 高 600.21、Core to Top/Bottom 各 1.71，三者什么关系？| Die 高 = Core 高 + 上边距 + 下边距，600.21 = 596.79 + 1.71 + 1.71。手工核对能确认参数生效。
摆放宏的四条规则是什么？各为什么？| ①按模块分组（模块内连线最密）；②贴边放先大后小（贴边保持核心区完整，大宏对位置敏感）；③宏间留 channel（走线需要空间）；④避开 IO、引脚朝里（IO 附近需求大，朝外等于对墙）。
一个 mem 出 30 个 pin 走 M6/M8，pitch 0.1 µm，通道理论宽度多少？实际留多少？| 理论 30×0.1÷2 = 1.5 µm。实际加线间距、过孔绕行、电源线，通常留 4–6 µm。
guide、region、fence 三种约束的区别？| guide 可进可出（建议区）；region 可进不可出（软边界）；fence 不可进不可出（硬边界）。
placement blockage 的 soft、hard、partial、Macro_only 分别什么时候生效？| soft 只在 place 阶段挡；hard 任何阶段都挡 stdcell；partial 按百分比限密度；Macro_only 只挡宏不挡 stdcell。
Placement Blockage 会不会挡住布线？为什么「留布线通道」用它是对的？| 不挡布线，线可穿过。所以用它只是不让单元占地，走线空间仍保留。
endcap、tap、tie、decap、filler、ESD 六类物理单元各解决什么问题？| endcap 防边缘过刻蚀；tap 防闩锁；tie 防 pin 悬空；decap 抑制 IR drop；filler 填缝保持阱连续；ESD 泄放静电。
filler 为什么必须在时序优化之后、布线之前插入？| 太早占满行导致 buffer 插不进去；太晚和已完成布线冲突产生大量 DRC。
reportCongestion 显示 Overflow: 214 = 214 (0.42% H) + 0 (0.00% V) 怎么解读？| 214 个轨道溢出全部来自横向，占横向容量 0.42%（低于 1% 阈值），纵向无溢出，横向资源略紧。
overflow 的通用阈值是多少？先进工艺呢？| 一般工艺 < 1%；3nm 等先进工艺 0.1%–0.2%。
为什么先进工艺对 overflow 要求更严？| pitch 更小、双重图形等规则更复杂，布线资源更紧张，一点溢出就大面积绕不通。
为什么 floorplan 参数必须写进 tcl 而不能只用 GUI 定稿？| GUI 参数只在内存，重跑凭记忆重填会有微小差异，导致所有坐标变化、此前检查报告作废。只有脚本可复现。
dontuse cell list 是什么？为什么 ECO 阶段要专门检查？| 流程禁止使用的单元清单（可靠性、时序、功耗原因）。早期流程可能用过后来被禁的单元，签核时必须替换。
:::

## 下一步与延伸阅读 {#next}

Floorplan 定稿后，下一步是 [PowerPlan：打电源网格](/lesson/03-06-powerplan/)。

| 主题 | 参考 |
|---|---|
| 切角与端口清单实操 | [Floorplan 实操：看懂切角与端口](/lesson/03-01a-flp-lab/) |
| Memory 面积怎么算、利用率分母怎么取 | [算清 Memory 面积，看懂布局报告](/lesson/03-01c-project-details/) |
| 从 Die Size 输入到 Kick-Off Run | [Floorplan 进阶](/lesson/03-01d-floorplan-advanced/) |
| 布局密度与拥塞诊断 | [Place 诊断](/lesson/03-01e-placement-diagnostics/) |

### 原课件参考 · 视图与基本概念 {#floorplan-view-reference}

Floorplan 里有五个词天天用，但它们的关系很多人一直没理清：**site、row、port、pin、terminal**。这五个词搞混了，后面所有命令参数都会填错。

#### 三种视图，看到的东西不一样

**Floorplan 阶段的视图**和 **place 之后的视图**是两个东西：前者主要看宏、core 边界、端口；后者密密麻麻的标准单元行铺满，宏被单元包围。

切换靠右侧面板的 V/S 两列。**V（Visible）控制看得见，S（Selectable）控制选得中，两者独立。** 这是排查问题的核心技巧——想看清宏之间的通道，把 Standard Row 的 V 关掉，行线消失、通道一目了然；但关掉 V 之后那些行也选不中了。只想看得清又要能选，就留 V 开、只关 S。

:::source
"三、Floorplan"
"innovus的几种视图"
:::

:::fig innovus-doc-09.png | 原文图 09 · 视图与布局规划基础
:::

:::note 这张图该看什么
顶部菜单按工序排列：Floorplan → Power → Place → ECO → Clock → Route → Timing，这就是流程顺序。左侧竖排是快捷按钮，右侧面板的 V/S 两列是工具最实用的设计。版图区颜色不是随意的：紫色通常是宏，细密横纹是标准单元摆放行，黄色小方块是引脚。左上角 `TU=69.9%` 是总利用率。
:::

#### site：摆放的最小单位

这句话是整个布局的基础：**任何标准单元的宽度，一定是 site 宽度的整数倍。**

为什么必须这样？因为标准单元的电源轨（VDD/VSS rail）要横贯整行。如果宽度不是 site 整数倍，相邻单元的电源轨就对不上，行就连不起来。

**实用推论**：估算一行能放多少单元，用「行宽 ÷ site 宽度」得到**格数**，再把每个单元占的格数加起来。不是按面积除，是按格子数。

:::source
"1）一些floorplan的概念"
"site:  placement的最小单位，任何cell的宽度一定是site的整数倍"
:::

:::fig innovus-doc-10.png | 原文图 10 · 视图与布局规划基础
:::

:::note 这张图该看什么
右侧控制面板展开后的完整层级。注意 Row 分类下 Standard Row / Row Pattern / CoreSite / Macro Pattern 各有独立的 V 和 S 复选框——不是总开关。

实用场景：检查宏之间通道多宽时，只关 Standard Row 的 V，通道边界立刻清楚。但关 V 后也选不中这些行了。
:::

#### row：单元必须站在行上

行（row）是水平条带，高度正好等于标准单元高度，由 site 沿横向重复排成。

原文给了一个很具体的后果链，值得逐个环节理解：

:::source
"row： 约束cell的摆放，必须摆在row上，高度等于stdcell的高度"
"如果不在row上会有什么问题？"
"如果不在row上，就是没有legalize， 会导致底层color不对 ，引发basedrc问题"
"dobulepattern "
"解决方法：  如果数量不多，可以手动legalize,手动挪动cell到row上"
"如果数量较多，用Legalize placement 自动legalize"
:::

:::fig innovus-doc-11.png | 原文图 11 · 视图与布局规划基础
:::

:::note 这张图该看什么
关闭摆放行显示后的同一设计。左侧紫色宏仍可见，中间行线已隐藏，只剩 core 边界和空白区。这就是靠关闭 V 得到的视图——对比前一张图即可建立「开关不同看到的东西完全不同」的直觉。
:::

**后果链拆解**：

1. **不在 row 上 = 没 legalize**：单元坐标不在任何一行的格点上；

2. **底层 color 不对**：20nm 以下工艺的底层金属要做双重图形（double patterning），同一层图形分成两种颜色分别曝光。单元的颜色在库设计时就与位置、朝向绑定，没对齐格点颜色映射就乱了；

3. **base DRC 违例**：颜色冲突直接表现为规则违例，版图做不出来。

修法两档：数量少手动挪，数量多用 `Legalize placement` 自动处理。

:::tip 「没在 row 上」的三个典型来源
1. **手改坐标**：为避让障碍把单元 `dbset` 到任意坐标；
2. **ECO 插单元**：`ecoAddRepeater -loc` 给的坐标不在格点；
3. **导入别处的 DEF**：坐标系或 site 定义不一致。

第三种最隐蔽——DEF 导进来看着都对，一跑 DRC 一片违例。所以导入 DEF 后必须做一次 legalize 检查。
:::

#### port、pin、terminal：三个层次别混

:::source
"port:  是整个模块的端口、信号接口"
:::

:::fig innovus-doc-12.png | 原文图 12 · 视图与布局规划基础
:::

:::note 这张图该看什么
局部放大到宏边角的视图。紫色斜纹是宏，红色三角是工具标出的违例/警告标记，黄色交叉线框是选中对象的边界框。

红色三角不要慌，先双击或按 `q` 查它属于哪一类标记——不同原因的标记长得一样，修法完全不同。
:::

:::source
"pin：标准单元或者mem的输入端口输出端口"
:::

:::fig innovus-doc-13.png | 原文图 13 · 视图与布局规划基础
:::

:::note 这张图该看什么
标准单元或宏的引脚在版图上的呈现（黄色小方块/细长条）。这类引脚是有物理尺寸的金属 shape，不是抽象连接点。
:::

:::source
"terminal：为了将port的逻辑连接，变成物理连接，需要创建metalshape，也就是一段金属，这就是terminal"
:::

:::fig innovus-doc-14.png | 原文图 14 · 视图与布局规划基础
:::

:::note 这张图该看什么
terminal 的实际形态——模块边界上的一段金属。它把 port 的逻辑名字变成可布线的物理对象。
:::

三者的关系可以这样串起来：

| 词 | 是什么 | 在哪一层 |
|---|---|---|
| **port** | 整个模块对外的信号接口 | 模块边界（顶层） |
| **pin** | 标准单元或宏的输入输出脚 | 单元/宏边界 |
| **terminal** | port 的物理实现——一段金属 shape | 模块边界上的实际图形 |

**报错信息经常在这三个层次间跳**，分清才知改哪里：

- `port not placed` → 逻辑接口没分配物理位置；
- `terminal out of boundary` → 物理图形超出 die 边界；
- `unconnected port` → 有 port 但没接线。

#### cell density：密度高为什么会短路

原文一句话把因果讲完了，展开就是一条完整的链条：

:::source
"cell density  单元的密度"
"如果density过高，会导致什么问题？会导致routing resource（绕线的资源） 不足"
"出现short"
:::

### 原课件参考 · 定义芯片尺寸与异形 Die {#floorplan-dimensions-reference}

这一节从「概念」进入「动手」：把 die 和 core 的边界定下来。

#### 定尺寸的入口

原文流程是「1、定义芯片的大小 → 页面上的操作」，即从菜单进。

:::source
"2） floorplan的流程"
"教学版："
"1、定义芯片的大小"
"页面上的操作"
:::

:::fig innovus-doc-15.png | 原文图 15 · 定义芯片尺寸与异形 Die
:::

:::note 这张图该看什么
Specify Floorplan 菜单的打开路径。下拉按用途分四组：定义边界（Specify/Resize/Relative/Automatic）、辅助工具（Floorplan Toolbox/Trace Macro/Macro Timing Slack Display）、编辑（Edit Floorplan 含各类 blockage、Snap、Clear）、检查生成（Check/Generate）。

日常最常用三个：Specify Floorplan 定尺寸、Floorplan Toolbox 摆宏、Edit Floorplan 加约束区。
:::

:::fig innovus-doc-16.png | 原文图 16 · 定义芯片尺寸与异形 Die
:::

:::note 这张图该看什么
这是整门课最该看懂的一张。逐项拆解：

**① Specify By 三选一**：Core Size by（给利用率反推 die）、Die Size by（直接给宽高，最常见）、Die/IO/Core Coordinates（直接给坐标）。本例选 Core Size by。

**② Aspect Ratio = 0.7097**：高宽比，由封装或顶层占位决定。偏离 1 太多会让长边走线过长，时序吃亏。

**③ Core Utilization 0.706 vs Cell Utilization 0.513**：前者算 core 内所有占用（含宏和物理单元），后者只算标准单元。差值约 19% 就是宏占的面积。

**④ Dimension 596.79 vs Die Size 600.21**：差 3.42，正好等于上下边距 1.71 × 2。所以 Die 高 = Core 高 + 上边距 + 下边距，这个算式每次都要手工核一遍。

**⑤ Core Margins**：Core to IO Boundary（从 IO 环内侧算）或 Core to Die Boundary（从 die 边界算）。本例选后者，左右 0、上下 1.71，不对称是为电源环留空间。

**⑥ Floorplan Origin at**：左下角或中心，影响后续所有坐标解读。以上游交接清单为准，不要凭习惯选。
:::

#### 异形 Die：切角怎么写

现实中的芯片很少是纯矩形，经常要切掉一角。看这张图的三个要点：

:::source
"定义异形die（针对die区域剪切的）"
"界面："
:::

:::fig innovus-doc-17.png | 原文图 17 · 定义芯片尺寸与异形 Die
:::

:::note 这张图该看什么
切异形的入口。①切角通常切在 core 边界上，不是 die 边界；②切口是直角台阶（rectilinear）不是斜线——制造用正交掩模；③切掉的区域不能再放东西，注意切口处没有摆放行。

切角的三个常见原因：封装需要（角落有定位结构）、顶层拼接（角落让给相邻模块）、避开物理障碍（TSV、bump）。

拿到切角要求后必须确认：切掉的区域里原本是否计划放宏？如果是，那些宏要重新找位置，可能连带改变通道宽度。
:::

#### 命令形式：三个关键参数

:::source
"命令："
"设置支持异型剪切：setPreference EnableRectilinearDesign 1"
"剪切命令：addObjFPlanCutBox cell leon 0 0 20 80"
"吐出die的命令：writeFPlanScript -fileName box.tcl -sections {boundary block pins}"
:::

:::fig innovus-doc-18.png | 原文图 18 · 定义芯片尺寸与异形 Die
:::

:::note 这张图该看什么
floorplan.tcl 脚本内容。最能说明问题的是：GUI 里填的所有参数最终都变成一行 `floorplan` 命令——对照上一张图的对话框，`930.000000 600.210000000` 正是 Die Size 的宽高。

两条 addObjFPlanCutBox 叠加，正好形成上一张图里的 L 形切角。

**为什么必须脚本化**：GUI 参数只在内存，重跑凭记忆重填会有微小差异（这次 1.71、下次 1.7），所有坐标都变，此前检查报告全部作废。
:::

三行命令各有用处：

```tcl
setPreference EnableRectilinearDesign 1     ;# 前提：不开这个，切角命令被忽略
addObjFPlanCutBox cell leon 0 0 20 80       ;# 切角本体
writeFPlanScript -fileName box.tcl -sections {boundary block pins}  ;# 只导边界/阻挡/引脚
```

`-sections` 只导三类，脚本短、可读、适合交接。
