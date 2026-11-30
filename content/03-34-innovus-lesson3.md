---
id: 03-34-innovus-lesson3
no: 35
stage: 3
title: 第 3 课时｜Floorplan 基础：Die、Core、Row 与 Site
en: Lesson 3: Floorplan Basics
hours: 0
tags: [Innovus, 40nm, 项目实操]
summary: Floorplan 中文叫布局规划。可以把它理解成：在真正摆放标准单元之前，先给芯片规划好边界、主体区域和活动空间。Die 是整块土地的边界；Core 是真正用于主要物理实现的主体区域；Core Ma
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

:::fig stage3-l123-8.png | 图 3-2  基于学习者 Innovus 20.10 主界面的标注图：顶部 Floorplan 菜单已标出
:::

截图状态：学习者上传的主界面当时显示 Not in Memory。实际执行 Specify Floorplan 前，必须先确保设计数据库已经成功加载。

**5.2 第二步：认识 Specify Floorplan 窗口**

下面是根据本课字段整理的窗口示意图，用于帮助定位参数；它不是从学习者电脑截取的真实窗口截图。实际字段位置以 Innovus 20.10 本机弹窗为准。

:::fig stage3-l123-12.png | 图 3-3  Specify Floorplan 参数字段教学示意（非真实软件截图）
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

:::fig stage3-l123-7.png | 附录｜学习者实际 Innovus 20.10 界 配图
:::

附图 A-1  Innovus 20.10 主界面（学习者提供）

:::fig stage3-l123-2.png | 附录｜学习者实际 Innovus 20.10 界 配图
:::

附图 A-2  About 窗口显示 version 20.10（学习者提供）

:::fig stage3-l123-8.png | 附录｜学习者实际 Innovus 20.10 界 配图
:::

附图 A-3  Innovus 主界面标注版

#### 本次整理的图片来源说明

- 第 1 课原始课件总览图：来自前面课程生成的课件图片。
- 第 3 课 Floorplan 总览图：来自前面课程生成的课件图片。
- Innovus 20.10 主界面与 About 版本截图：由学习者上传。
- 流程图、LEF/LIB 对比图、导入字段图、MMMC 图和 Specify Floorplan 字段图：为补充教学图片；其中软件窗口字段图均标明为教学示意，并非真实截图。
