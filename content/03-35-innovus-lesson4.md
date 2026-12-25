---
id: 03-35-innovus-lesson4
no: 36
stage: 3
title: 第 4 课时｜Floorplan 尺寸规划与利用率实战
en: Lesson 4: Core Utilization and Die Sizing
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Floorplan 尺寸规划的核心是把综合面积换成一个具体的 Die/Core 尺寸。本课重点补了异形 Die 的完整做法：为什么有 IO pad 的 block 会被当成 chip 导致 Cut Rectilinear 被禁用、三种场景（有 pad / 无 pad / chip level）各自该怎么切、setObjFPlanPolygon 的顶点顺序怎么给、以及用 DEF 的 DIEAREA 验证切角是否成功。
---

## 第 4 课时｜Floorplan 尺寸规划与利用率实战 {#l4}

> **一句话说清这一课**：综合报告给了你"总共要摆多少东西"，这一课教你把它换算成"地要圈多大"——先定 Core 面积，再定长宽，最后加上 Margin 推出 Die 尺寸。

**打个比方**　上一课讲了怎么圈地，这一课讲**这块地到底圈多大**。就像装修前先算建筑面积：家具清单上写着沙发、床、柜子各占多少平（综合报告的面积），你按"屋里最多摆到七成满"（利用率），反推出房间要多大（Core），再留出墙边过道（Margin），最后得到整套房子的外框（Die）。

算完还不算完——你还得**回 Innovus 里核对**：工具实际建出来的尺寸，和你纸上算的对不对得上。

:::note 本课实训
- 主任务（建议实操 20–30 分钟）：尺寸与利用率。
- 交付：两套计算方案与 Innovus 回读尺寸。
- 跟做范围：异形 Die 切角作为课后分支。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**02 段第 16–32 行**　由 600.28 µm 的 Die 高度扣除两侧各 1.71 µm，得到名义 Core 高度 596.86 µm。恢复设计后核对实际吸附值；利用率作业另附有效行面积和 Macro/Blockage 的分母说明。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

:::fig stage3-l4-1.png | 本课 配图
:::

:::scene 同样多的标准单元，为什么有人画的 Core 更大？
利用率表示已用面积占可用面积的比例。希望留更多位置给以后插入的缓冲器，就要让同一批单元占更小的比例。先说清分母里有没有扣除宏和禁放区。
:::

:::goal 从单元面积反推核心面积，再用工具读数验算。
:::

### 一、从综合报告获取面积

Floorplan 不能拍脑袋算。第一步永远是：**搞清楚设计里有多少标准单元、宏单元占多大面积**。前端综合跑完后，一般用 Genus 看面积报告。

#### 1.1 查看综合面积报告

```tcl
# 输出当前设计的面积统计，直接在终端看
report_area

# 把面积报告存成文件，后面算尺寸时对照着看
report_area > ../reports/area.rpt
```

实际报告长什么样，会因综合工具版本、报告设置和设计内容而异。

#### 1.2 本课教学数据

| 项目 | 面积 | 说明 |
|---|---|---|
| 标准单元面积（Std Cell） | 10,000 μm² | 综合后标准单元面积 |
| 宏单元面积（Macro） | 2,000 μm² | 例如 SRAM、ROM 或其他硬宏 |
| Halo 预留面积 | 500 μm² | 按宏单元周围预留区域估算 |
| 合计 | 12,500 μm² | 本课教学计算输入 |

**注意**　上面是教学数据，不是你的真实项目报告。Halo 面积通常要结合宏单元的摆法和 Halo 规划单独估算，**别指望综合报告里直接给你这一项**。

:::term Core Utilization | 核心利用率
标准单元总面积 ÷ **Core 面积**。分母是 Core（能摆东西的区域），不是 Die。这是做尺寸规划时最常用的口径。
:::

:::term Cell Utilization | 单元利用率
标准单元总面积 ÷ **可放置区域面积**（Core 面积扣掉 Blockage、Macro 占位、Halo 之后的净面积）。分母更小，所以算出来的数字比 Core Utilization 高。
:::

:::term Aspect Ratio | 长宽比
Core 的高度 ÷ 宽度（H/W）。同样面积下，长宽比不同会导致形状差异很大：太扁长会导致横向绕线距离长、时序差；太方正有时摆不下长条形的 macro。
:::

#### 1.3 为什么不能只看标准单元面积？

因为真实芯片里不止有标准单元。SRAM、ROM、IP Macro 这些**大块头**要占地方，它们周围还要留 Halo 和其他物理预留区。**这些都得算进 Core 尺寸里**，只拿标准单元面积去算，Core 一定偏小。

### 二、深入理解 Core Utilization

**先看例子**　先算没有宏的矩形。单元占 6,000 µm²，目标利用率 60%，需要 6,000 ÷ 0.6＝10,000 µm²，正方形边长 100 µm。目标降到 50%，面积增到 12,000 µm²。

#### 2.1 Core Utilization 与 Cell Utilization

打开 Innovus 的 Specify Floorplan 窗口，你可能会同时看到 **Core Utilization** 和 **Cell Utilization** 两个词。它们不是一回事，尤其在设计里有宏单元和 Halo 的时候，算出来的口径差得不小。

**Core Utilization**——把 Core 看成一个整体来算：

```text
Ucore = (Astd + Amacro + Ahalo) / Acore
Acore = (Astd + Amacro + Ahalo) / Ucore
```

**Cell Utilization**（本课采用的教学计算口径）——先把宏和 Halo 的占地扣掉，剩下的净面积再算利用率：

```text
Acore = Astd / Ucell + Amacro + Ahalo
```

**说人话**：前者的分母是整块 Core（连宏带空地一起算）；后者是"先把大件家具摆好，剩下的空地再按利用率塞小家具"。所以同样一个 65%，反推出来的 Core 面积不一样。

**项目注意**　实际项目里必须以你用的 Innovus 版本、流程脚本和报告字段的定义为准。**别把不同报告里的 utilization 数字当成同一个指标。**

#### 2.2 使用 Core Utilization 计算

已知：标准单元面积 10,000 μm²，宏单元面积 2,000 μm²，Halo 面积 500 μm²，目标 Core Utilization 为 65%。

```text
Acore = (10,000 + 2,000 + 500) / 0.65
Acore = 19,230.77 μm²
```

#### 2.3 使用 Cell Utilization 计算

```text
Acore = 10,000 / 0.65 + 2,000 + 500
Acore = 17,884.62 μm²
```

你看，同样的数据、同样的 65%，两种口径算出来的 Core 面积差了 1,346 μm² 左右。**所以填利用率之前，一定先确认你用的参数和面积统计方式。**

### 三、Aspect Ratio：决定 Core 形状

#### 3.1 长宽比的定义

Innovus 里的 Ratio (H/W) 表示 Core **高度与宽度的比值**：

```text
r = H / W
```

| H/W | 形状 | 说明 |
|---|---|---|
| 1.0 | 接近正方形 | 高度与宽度相等 |
| 1.5 | 竖向长方形 | 高度是宽度的 1.5 倍 |
| 0.5 | 横向长方形 | 高度是宽度的一半 |

**容易记反**：H/W 是"高 ÷ 宽"。1.5 是**竖着**的长方形，不是横的。

#### 3.2 根据面积反推宽度和高度

已知 Core 面积 Acore 和长宽比 r：

```text
W = √(Acore / r)
H = √(Acore × r)
```

#### 3.3 方案 A：长宽比 1.0

```text
W = H = √19,230.77 = 138.68 μm
```

#### 3.4 方案 B：长宽比 1.5

```text
W = √(19,230.77 / 1.5) = 113.23 μm
H = 1.5 × 113.23 = 169.84 μm
```

| 参数 | 方案 A | 方案 B |
|---|---|---|
| H/W | 1.0 | 1.5 |
| Core Width | 138.68 μm | 113.23 μm |
| Core Height | 138.68 μm | 169.84 μm |
| Core Area | 19,230.77 μm² | 19,230.77 μm² |

:::fig stage3-l4-2.png | 图 1：Core 面积、长宽比和 Die 尺寸的教学计算示意图
:::

**记住**：面积一样，只是"胖瘦"不同——方案 A 是正方形，方案 B 是竖长条。

#### 3.5 实际项目如何选择长宽比？

主要看这几件事：

- 芯片最终封装的外形要求；
- IO 端口的分布；
- 宏单元的位置和方向；
- 水平、垂直方向的布线资源；
- 上、下级模块的接口关系。

长宽比要结合芯片结构来选，**不是一律填 1 就完事**。

### 四、Core Margin：推导 Die 尺寸

#### 4.1 两种 Margin 参考边界

| 选项 | 含义 |
|---|---|
| Core to IO Boundary | Core 到 IO Boundary 的距离 |
| Core to Die Boundary | Core 到 Die Boundary 的距离 |

如果设计有独立的 IO Boundary，就得按它的实际位置算，**别把 Core-to-IO 和 Core-to-Die 两种间距混着用**。

#### 4.2 计算 Die 尺寸

继续用方案 A：Core Width = 138.68 μm，Core Height = 138.68 μm。假设 Core 到 Die 四边各预留 10 μm。

```text
Die Width  = Core Width  + Left Margin + Right Margin
           = 138.68 + 10 + 10 = 158.68 μm

Die Height = Core Height + Top Margin + Bottom Margin
           = 138.68 + 10 + 10 = 158.68 μm
```

**最终尺寸**：Core ≈ 138.68 μm × 138.68 μm；Die ≈ 158.68 μm × 158.68 μm。

10 μm 只是本课练习值，不是所有 40nm 项目都这么留。实际 Margin 要考虑 Power Ring、IO、ESD、布线和工艺设计规则。

**记住这一句**：**Die = Core + 四周 Margin。算完 Core 别停，一定再推一步把 Die 算出来。**

### 五、Innovus 20.10 GUI 实际操作

**跟做提示**　先写下预计的宽、高和利用率，再创建 Floorplan。读回实际宽高并相乘，检查差异来自行高取整、边距还是面积口径。保留计算式，便于下次只改一个参数。

#### 5.1 操作前检查

动手之前先确认设计数据库已经载入。如果软件底部还显示 **Not in Memory**，说明当前会话里没有设计数据，得先回去完成导入或恢复数据库。

**操作前提**　别在空白会话里直接建 Floorplan。先确认设计载入成功，而且没有没解决的关键导入错误。

#### 5.2 打开 Specify Floorplan

在 Innovus 20.10 顶部菜单栏点 **Floorplan**，下拉菜单里选 **Specify Floorplan...**。

:::fig stage3-l4-3.png | 图 2：用户提供的 Innovus 20.10 真实界面，已标注 Floorplan 菜单入口
:::

- 点顶部 Floorplan 菜单；
- 在下拉菜单里找到 Specify Floorplan...；
- 点击打开 Specify Floorplan 窗口。

#### 5.3 设置 Core 参数

窗口打开后选 **Basic** 标签，按下面这张表填：

:::fig stage3-l4-4.png | 图 3：Specify Floorplan 参数字段教学示意图（非真实软件截图）
:::

| GUI 字段 | 设置值 | 说明 |
|---|---|---|
| Specify By | Size | 按尺寸方式指定 |
| Core Size by | Aspect Ratio | 通过长宽比规划 |
| Ratio (H/W) | 1.0 | Core 高宽比 |
| Core Utilization | 0.65 | 目标利用率，填写小数 |
| Core Margins by | Core to Die Boundary | 以 Die 边界为参考 |
| Left / Bottom / Right / Top | 10 / 10 / 10 / 10 μm | 四边预留值 |
| Floorplan Origin at | Lower Left Corner | 左下角作为原点 |

**特别注意**　Core Utilization 想设 65%，GUI 里要填 **0.65**，别填 65。

#### 5.4 应用参数

- 点 **Apply**；
- 看布局预览和尺寸变化；
- 确认参数没问题再点 **OK**；
- 如果尺寸明显不对，先回头查输入值，**别急着往下进 Placement**。

#### 5.5 查看结果

- 点一下 Layout Window，让它获得焦点；
- 按键盘 `f`，让整个设计适应窗口（Fit Design）；
- 看 Die 和 Core 的边界；
- 在右侧 All Colors 面板里确认 Floorplan 和 Row 图层已打开。

本节先重点看 Row 和 Floorplan。实际显示颜色和图层名称可能因为显示配置略有不同。

### 六、异形 Die：为什么有时候芯片不是矩形

前面算出来的都是矩形 Die。但真实项目里经常要做**切角**——把 Die 的某个角切掉一块。

**为什么要切角**　三个真实原因：

| 原因 | 说明 |
|---|---|
| 避开机械结构 | 封装里有螺丝柱、定位孔，芯片那个角必须让开 |
| 贴合外形 | 芯片要塞进某个产品外壳，形状被外壳限定 |
| 省面积 | 某个角根本用不上，切掉能省硅片钱 |

:::term Cut Box | 切割框
`addObjFPlanCutBox` 画的那个矩形，表示「从 Die 里挖掉这一块」。它不产生新的图形，而是**减掉**已有区域，结果就是异形 Die（L 形、凹字形等）。
:::

:::term noSnapToGrid | 不做网格吸附
`floorplan -noSnapToGrid` 的参数，让工具严格按你给的坐标建边界。不加这个参数，工具会把坐标吸附到最近的网格点——真实项目的尺寸常带小数（如 935.712），吸附后就和上级模块的接口对不上。
:::

:::fig proj-image16.png | 图 4-1 定义 Die 尺寸的界面。X/Y 起点、宽高四个数值，教学时先用矩形把范围框出来。
:::

:::fig proj-image17.png | 图 4-2 定义异形 Die（针对 die 区域剪切）。切角不是画图，是在矩形上「挖掉」一块。
:::

:::fig proj-image18.png | 图 4-3 切角后的规划界面。注意切掉的那块区域不能再摆 cell，但依然算在 Die 的外框里。
:::

**6.1 先踩一个真实的坑：Cut Rectilinear 按钮为什么是灰的？**

很多人第一次切角就卡在这：打开 Floorplan 菜单找到 Cut Rectilinear，发现**按不动**。

> **原因：只要 block 里有 IO pads，Innovus 就默认它是 top level chip。而在 25.11 之前的版本，chip 默认不允许 Cut Rectilinear——工具怕你把芯片边缘切坏了。**

| 你的设计 | 工具怎么判断 | Cut Rectilinear 能用吗 |
|---|---|---|
| 有 IO pads（LEF 里 CLASS PAD 的 cell） | 当成 **chip level** | **默认禁用**，要先开开关 |
| 没有 IO pads 的纯 block | 当成 **block** | 直接能用 |

**所以有个口诀：**

> **有 pad 先开开关，没 pad 直接切，chip 级两样都要。**

**6.2 三种场景的正确做法（这是本课最重要的一张表）**

| 场景 | 做法 |
|---|---|
| **有 IO pads 的 block** | `setFPlanMode -enableRectilinearDesign true` + GUI 切角 |
| **没有 IO pads 的 block** | GUI（Floorplan View → Cut Rectilinear）或 `setObjFPlanPolygon` |
| **Chip level** | **必须**先 `setFPlanMode -enableRectilinearDesign true`，**再** `setObjFPlanPolygon` |

**场景一：有 IO pads 的 block —— 先开开关**

```tcl
# 打开 rectilinear（异形）设计模式；不开的话 Cut Rectilinear 按钮是灰的
# 注意：这是 setFPlanMode，不是旧版的 setPreference
setFPlanMode -enableRectilinearDesign true
```

:::fig fp-cmd-setfplanmode.png | 图 4-4 命令就这么一句。敲完回车，Cut Rectilinear 按钮立刻从灰色变成可点。
:::

敲完这一句，Cut Rectilinear 按钮就能用了。

**然后在 GUI 上切：**

```text
(1) 点选 Cut Rectilinear 这个小工具
(2) 把鼠标悬停在起点 A，等光标变成双箭头（←→）
(3) 在 A 点左键单击，拖到对角 B 点，再左键单击
(4) 矩形覆盖的区域就被「切掉」了，剩下一个 L 形
```

:::fig fp-cut-a.png | 图 4-5 切角操作：鼠标悬停在 A 点（右下角），等光标变成双箭头后按下左键，沿虚线拖向 B 点。图中这条 A→B 的对角线就是切角矩形的两个对角。
:::

:::fig fp-cut-b.png | 图 4-6 松开后的结果：右下角那块被完整切掉，剩下的 Core 变成 L 形。注意切掉之后那片区域的 Row 也一起消失了。
:::

**场景二：没有 IO pads 的 block —— 两种方法任选**

**方法 A：GUI 拖拽**

```text
(1) 点右上角的 "Floorplan View" 工具
(2) 选 "Cut Rectilinear"（从左数第 5 个，在绘图窗口正上方）
(3) 鼠标移到边界上想开始切的位置，光标变成双箭头
(4) 左键单击开始 → 拖出要切掉的区域 → 再左键单击完成
(5) 这块区域被移除，得到 L 形
(6) 重复以上步骤可以继续切更多区域（变成 U 形、凹字形都行）
```

:::fig fp-cut-c.png | 图 4-7 从 A 拖到 B 的过程。拖动时会显示矩形预览（虚线框），这就是将被切掉的区域——先看清楚再松手。
:::

**方法 B：用 `setObjFPlanPolygon` 精确指定坐标**

不想手拖鼠标、或者需要**精确控制每个顶点坐标**时用这个：

```tcl
# 语法：setObjFPlanPolygon <对象类型> <对象名> x1 y1 x2 y2 x3 y3 ...
# 坐标按顶点顺序给出一串点，工具把它们连成多边形
setObjFPlanPolygon Cell myDesignname 0 0 100 0 100 50 60 50 60 80 0 80
```

:::fig fp-polygon-syntax.png | 图 4-8 命令的完整语法形式。顶点坐标可以一直往后加，给多少个点就能画多少边形。
:::

:::fig fp-cut-d.png | 图 4-9 用 polygon 命令切出来的 L 形。这个设计有 IO pad（外圈那一排），所以走的是「先开开关再切」的路径。
:::

**参数说明**

| 参数 | 取值 | 说明 |
|---|---|---|
| `<objectType>` | `cell` / `group` / `instance` / `layershape` / `module` / `net` / `pin` | 要改什么对象 |
| `<objectName>` | 对象名 | 比如你的模块名 |
| `x1 y1 x2 y2 ...` | 顶点坐标序列 | **按顺时针或逆时针绕一圈**，工具自动连线闭合 |

**坐标怎么给才对**　以上面那条命令为例（假设要一个左下缺角的 L 形）：

```text
(0,80) ┌────────────┐ (100,80)
       │            │
       │            │
(60,50)└────┐  ┌────┘ (100,50)
            │  │
(60,0)      └──┘ (100,0)
  ↑ 这块从 (0,0) 到 (60,50) 被挖掉了

顶点顺序：(0,0) → (100,0) → (100,50) → (60,50) → (60,80) → (0,80)
         ↑ 顺时针绕一圈，回到起点闭合
```

**关键：顶点要按顺序绕一圈，不能乱给。** 顺序错了会画出一个自相交的怪异图形。

**忘了语法怎么办**

```tcl
# 查命令的完整用法（参数顺序、可选参数、示例），比翻文档快
help setObjFPlanPolygon
```

:::fig fp-polygon-help.png | 图 4-10 忘了语法就敲这一句。比翻文档快，而且给的是当前工具版本的真实定义。
:::

**场景三：Chip level —— 两样都要**

> **重要提醒：`setObjFPlanPolygon` 这类命令只对 block 有效，在 chip level 不起作用**——因为 chip 里包含 LEF 里定义为 `CLASS PAD` 的 cell。

所以 chip level 必须**双管齐下**：

```tcl
# (1) 必须先开 rectilinear 模式（光有下面那条命令是无效的）
setFPlanMode -enableRectilinearDesign true

# (2) 再用 polygon 命令指定顶点坐标
setObjFPlanPolygon Cell myDesignname 0 0 1000 0 1000 600 700 600 700 800 0 800
```

:::fig fp-chiplevel.png | 图 4-11 chip level 必须两条命令连写。顺序不能反：先开模式，再指定坐标。
:::

**为什么 chip level 更严格**　因为 chip 的边缘要放 IO pad、要满足封装和切割要求。工具默认不允许随便改芯片轮廓，怕你切坏了 pad 环或者违反封装规则。**所以必须显式声明"我知道我在改形状"。**

**6.3 怎么验证切对了：看 DEF 里的 DIEAREA**

切完之后最靠谱的验证方式，是**导出 DEF 看 `DIEAREA` 字段**：

```text
DEF 文件里会是这样：
DIEAREA ( 0 0 ) ( 1000 0 ) ( 1000 600 ) ( 700 600 ) ( 700 800 ) ( 0 800 ) ;
```

:::fig fp-def-diearea.png | 图 4-12 DEF 文件里 DIEAREA 的真实样子。注意坐标是一串点而不是两组——这就是 rectilinear 的证据。前面还有 VERSION、DESIGN、UNITS 等标准头信息。
:::

**怎么看**

| DEF 里 DIEAREA 的样子 | 说明 |
|---|---|
| `( 0 0 ) ( X Y )` —— 只有 2 组坐标 | **矩形**，没切成功 |
| 一长串坐标（6 组、8 组…） | **rectilinear**，切成功了 |

> **看到 DIEAREA 后面跟了一串坐标，形成「缺角」的矩形轮廓，这就是 rectilinear 形状了。**

**另一种验证方式**

```tcl
# 把 floorplan 的边界、block、pins 导出成 tcl，看坐标点
writeFPlanScript -fileName box.tcl -sections {boundary block pins}
```

打开 `box.tcl` 数一下 `boundary` 的坐标点数：矩形 4 个点、切一个角 6 个点、切两个角 8 个点。

**6.4 切角的三个实际注意事项**

**① 切掉的区域不能摆单元、不能走线**

切角本质是"把这块地从可用区域里减掉"。它仍算在 Die 外框之内（还是占了硅片面积），但**摆不了 cell、走不了线**。

**② 切之前先确认周围有没有 macro**

如果切掉的区域里有 SRAM，切完 macro 会悬在外面或者被裁掉——**先挪走再切**。

**③ 切角会影响供电和时序**

L 形的拐角处，电源 Stripe 的走向、Clock Tree 的分支、绕线路径都要重新考虑。**切完要重跑一次密度和拥塞检查。**

**6.5 切角代价：为什么不能随便切**

| 代价 | 说明 |
|---|---|
| 面积浪费 | 切掉的区域仍占硅片，但不产出任何功能 |
| 布线绕行 | 拐角处线要绕，线长增加、延迟变大 |
| 供电不均 | 拐角区域离电源远，IR Drop 可能超标 |
| 时序影响 | 拐角处的单元到其他地方都很远 |

**所以切角是"用面积和性能换外形"，只在确实必要时做**（避开机械结构、贴合外壳、多项目共享芯片）。

**6.6 全场景速查表（收藏这一段就够了）**

:::fig fp-method-table.png | 图 4-13 三种场景的方法速查表。左边是「你面对什么设计」，右边是「该敲什么」。
:::

| 场景 | 判断依据 | 做法 |
|---|---|---|
| **有 IO pads 的 block** | LEF 里有 `CLASS PAD` 的 cell | `setFPlanMode -enableRectilinearDesign true` + GUI 切角 |
| **无 IO pads 的 block** | 没有 pad cell | GUI（Floorplan View → Cut Rectilinear）或 `setObjFPlanPolygon` |
| **Chip level** | top 层含 IO cell | **必须**先 `setFPlanMode -enableRectilinearDesign true`，**再** `setObjFPlanPolygon` |

**一句话总结**

> **有 pad 先开开关，没 pad 直接切，chip 级两样都要。**

**关于命令版本的一个重要说明**

早期版本的 Innovus 用 `setPreference EnableRectilinearDesign 1`，新版本改为 `setFPlanMode -enableRectilinearDesign true`。**两个命令在不同版本上可能都还能用，但推荐用后者。**

如果你在项目 flow 脚本里看到旧写法，不用奇怪——那是老版本留下的。**关键是理解"必须先开这个开关"这个逻辑，命令名可以现查。**

**6.7 真实项目：一条命令同时定 Die、IO、Core 三层坐标**

上面两步是分开做的。真实项目里，`floorplan` 命令可以一次把三层都定下来：

```tcl
# floorplan -noSnapToGrid -b <die四个坐标> <io四个坐标> <core四个坐标>
# -noSnapToGrid：坐标不吸附到网格（真实尺寸往往不是整数，吸附会偏）
# -b：后面紧跟三组坐标，顺序固定是 Die → IO → Core
# 每组四个数的顺序：左下X 左下Y 右上X 右上Y
floorplan -noSnapToGrid -b \
    0 0 935.712 456.456 \
    1.2 1.2285 934.512 455.2275 \
    1.2 1.2285 934.512 455.2275
```

**这三组坐标在说什么**

| 顺序 | 含义 | 例子中的值 | 怎么理解 |
|---|---|---|---|
| 第 1 组 | **Die**（芯片物理边界） | `0 0 935.712 456.456` | 从 (0,0) 到 (935.712, 456.456) |
| 第 2 组 | **IO**（引脚可摆放范围） | `1.2 1.2285 934.512 455.2275` | 比 Die 各边内缩约 1.2 μm |
| 第 3 组 | **Core**（能摆单元的区域） | 同 IO | 这个项目里 IO 和 Core 重合 |

**每组四个数的顺序**：`左下X 左下Y 右上X 右上Y`。**不是"x y 宽 高"**——这是最容易搞混的地方，填成宽高会导致区域完全错位。

**从数值里能读出三层的关系**

```text
Die  : 0        → 935.712   （宽 935.712）
IO   : 1.2      → 934.512   （左右各内缩 1.2，宽 933.312）
Core : 1.2      → 934.512   （同 IO）

所以 Margin = 1.2 μm，而且这个项目里 IO 环宽度为 0（IO 与 Core 重合）
```

**为什么这个项目 Margin 只有 1.2 μm**　因为它是 block level（模块级）设计，不是整颗芯片。模块级边缘不需要放 IO pad，只要留切割余量；整颗芯片的 Margin 通常是几十 μm 量级。

**`-noSnapToGrid` 什么时候必须加**　真实项目的尺寸来自封装或上级模块的约束，往往带小数（如 935.712）。加上这个参数，工具会**严格按你给的坐标**建边界，不做网格吸附。不加的话工具可能把 935.712 吸到 936，看着只差 0.288 μm，但和上级模块的接口就对不上了。

**6.8 紧接着做切角：一个真实项目的完整序列**

定完形状后立刻切角，这两步通常连着做：

```tcl
# 第一步：开开关（不开的话下面那条命令静默失效）
# 这是新版本写法；旧版本是 setPreference EnableRectilinearDesign 1
setFPlanMode -enableRectilinearDesign true

# 第二步：在模块 bpu40_vae_top_wrapper 的左下角挖掉 566.352 × 228.228 的一块
# 参数：cell <模块名> <左下X> <左下Y> <右上X> <右上Y>
addObjFPlanCutBox cell bpu40_vae_top_wrapper 0 0 566.352 228.228
```

**这个切角在做什么**　看那组坐标 `0 0 566.352 228.228`：

```text
Die 是 935.712 × 456.456
切掉的是左下角 0,0 → 566.352, 228.228

也就是：把左下那一大块（横向 60%、纵向 50%）整块挖掉
剩下的是一个 L 形（或者说倒 L 形）
```

:::fig proj-cut-lshape.png | 图 4-14 切角后的真实版图。形状变成 L 形——左下那一大块被挖掉，那块区域不能摆单元也不能走线，但仍算在 Die 外框之内。左下角那个黄色小标记是标尺，不是单元。
:::

**为什么要切这么大一块**　这不是"修个角"，是把整个左下区域让出去。常见原因：

- 那块位置要给别的模块（多项目共享一颗芯片，各占一块）；
- 封装需要在那里放去耦电容或其他元件；
- 那块区域本身不可用（比如被机械结构挡住）。

**怎么确认切对了**　跑一条导出命令看边界点数：

```tcl
# 导出 floorplan 的 boundary、block、pins 到 tcl 文件
writeFPlanScript -fileName box.tcl -sections {boundary block pins}
```

矩形是 **4 个点**，切掉一个角变成 **6 个点**，切两个角是 **8 个点**。打开 `box.tcl` 数一下坐标点就知道生效没有。

### 七、Tcl 命令方式完成同样的操作

本课针对 Innovus 20.10 的传统 Legacy 命令接口。**别把 Legacy UI 命令和 Stylus Common UI 命令混着用。**

#### 7.1 创建 Floorplan

```tcl
# 创建初始 Floorplan：Margin 以 Die 为参考、指定 Site、长宽比 1.0、利用率 0.65、四边 Margin 各 10 μm
floorPlan \
    -coreMarginsBy die \
    -site <LEF_SITE_NAME> \
    -r 1.0 0.65 10 10 10 10

# 检查 Floorplan 利用率，确认和设定值一致
checkFPlan -reportUtil
```

| 参数 | 含义 |
|---|---|
| -coreMarginsBy die | Margin 相对于 Die 边界 |
| -site | 工艺 LEF 中定义的 Site 名称 |
| 1.0 | H/W 长宽比 |
| 0.65 | 目标 Core Utilization |
| 第一个 10 | Left Margin |
| 第二个 10 | Bottom Margin |
| 第三个 10 | Right Margin |
| 第四个 10 | Top Margin |

**命令替换**　`<LEF_SITE_NAME>` 必须替换成工艺库里的真实 Site 名称，不能原样输入尖括号。

#### 7.2 检查 Core 坐标与利用率

```tcl
# 查看 Core 在数据库里的坐标（左下/右上）
dbGet top.fplan.coreBox

# 检查 Floorplan 和利用率
checkFPlan -reportUtil

# 把检查报告写到文件里，方便留档对照
checkFPlan -outFile ../reports/fplan_check.rpt -reportUtil
```

检查报告用来确认 Floorplan 状态、利用率和相关检查结果。实际报告字段以当前版本输出为准。

### 八、常见错误与处理

| 常见错误 | 可能后果 | 处理方法 |
|---|---|---|
| 把 65 填进利用率 | 参数设置错误或尺寸异常 | 填写 0.65 |
| 把 Die 当成 Core | 尺寸计算错误 | 区分外层 Die 与内部 Core |
| 忽略宏单元面积 | Core 可能规划过小 | 纳入宏单元及 Halo 规划 |
| 长宽比理解反了 | Core 形状不符合预期 | H/W = 高度 ÷ 宽度 |
| Margin 设置过小 | 电源环或布线空间不足 | 结合电源、IO 和工艺规则规划 |
| 忽略 Site 对齐 | 最终尺寸可能变化 | 检查 Technology LEF 和制造网格 |

**重要提醒**　Innovus 最终尺寸可能因为 Site 和 Manufacturing Grid 对齐而发生变化。**别只看你填进去的值，一定要回读数据库里的最终尺寸。**

**实机对照 ·** 分别恢复两个候选，使用相同缩放观察边距和核心区，再从本机回读精确尺寸。

:::fig innovus-lab-loaded-design.png | 真实 Innovus 已加载设计界面。①核对当前打开的设计。②抽查一侧 IO。③切换右栏显示对象，再检查同一处 Row、Macro 和约束。
16,6
32,49
93,38
:::

:::lab 上机练一遍
1. 标准单元面积为 10,000 μm²，目标利用率 50%，没有宏单元和 Halo，Core 面积是多少？
2. Ratio (H/W) 设置为 2，意味着什么？
3. Core Width = 100 μm，左右 Margin 各 10 μm，且以 Die 为参考边界，Die Width 是多少？
4. 有宏单元和 Halo 时，为什么 Core Utilization 与 Cell Utilization 可能不同？
5. Core Utilization 输入 65% 时，GUI 应该填写什么？

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

#### 参考答案

| 题号 | 答案 | 说明 |
|---|---|---|
| 1 | A | 10,000 / 0.50 = 20,000 μm² |
| 2 | A | H/W = 2，表示高度是宽度的 2 倍 |
| 3 | C | 100 + 10 + 10 = 120 μm |
| 4 | A | 两个利用率指标的面积计算口径不同 |
| 5 | B | 65% 以小数形式输入为 0.65 |

:::pitfall Cut Rectilinear 按钮是灰的，以为工具坏了
**现象**：打开 Floorplan 菜单，找到 Cut Rectilinear，发现按不动，反复重启工具也没用。

**事实**：**只要 block 里有 IO pads，Innovus 就默认它是 top level chip**，而 25.11 之前的版本 chip 默认禁止 Cut Rectilinear——工具怕你把芯片边缘（pad 环）切坏。

**判断方法**：查 LEF 里有没有 `CLASS PAD` 的 cell。有就是 chip level，没有就是纯 block。

**解法**：

```tcl
# 有 IO pads（被当 chip）：先开模式
setFPlanMode -enableRectilinearDesign true
```

**口诀**：**有 pad 先开开关，没 pad 直接切，chip 级两样都要。**

**记住**：**按钮灰不是 bug，是工具在保护你的 pad 环。**
:::

:::pitfall 在 chip level 只用 setObjFPlanPolygon，结果没反应
**现象**：在 top level 敲了 `setObjFPlanPolygon`，命令没报错，但形状一点没变。

**事实**：`setObjFPlanPolygon` 这类命令**只对 block 有效**。chip level 因为含 `CLASS PAD` 的 cell，必须先开 rectilinear 模式，光敲 polygon 命令是无效的。

**正确顺序**：

```tcl
# chip level 的正确顺序：先开 rectilinear 模式，再指定多边形顶点
setFPlanMode -enableRectilinearDesign true ;# 必须先开
setObjFPlanPolygon Cell myDesign ... ;# 再指定坐标
```

**后果**：只敲第二条，命令静默无效——不报错、不提示，你以为切了其实没切。等导出 DEF 才发现 DIEAREA 还是矩形。

**记住**：**chip level 的命令顺序不能反，而且两样都必须要。**
:::

:::pitfall 把 Core Utilization 和 Cell Utilization 混着用
**现象**：算 Core 尺寸时用了 Cell Utilization 的 60%，结果 Core 算出来偏小，place 一跑就爆。

**事实**：两个的**分母不同**。

| 指标 | 分母 | 同样面积下算出的数字 |
|---|---|---|
| Core Utilization | Core 面积（粗） | 低 |
| Cell Utilization | 可放置净面积（扣掉 macro/blockage/halo） | **高** |

**后果**：用 60% 的 Cell Utilization 去反推 Core 面积，等于用了偏高的利用率，算出的 Core 比实际需要的小一圈。

**记住**：**做尺寸规划看项目约定的 Core Utilization，判断局部能否容纳更多单元要查看有效行和局部密度。** 45%–50% 可作为 Word 项目的练习输入。
:::

:::pitfall 长宽比随便选一个整数
**现象**：反正面积算对了，长宽比就填 1.0，图省事。

**事实**：长宽比决定形状，形状决定绕线。太扁长（比如 1:3）会让横向的长线特别多，时序和拥塞都变差；但有时候又必须扁——因为要配合封装或外壳。

**判断方法**：
- 没有特殊约束 → 接近 1.0（方正）最稳；
- 有 macro 是长条形 → 顺着 macro 的长边方向拉长；
- 有封装限制 → 按封装给的比例。

**记住**：**长宽比不是审美问题，它直接反映到绕线长度上。**
:::

:::pitfall 忘了 Core Margin，直接用 Core 尺寸当 Die
**现象**：算出 Core 是 400×400，就把 Die 填成 400×400。

**事实**：Die = Core + 2 × Margin。Margin 里要放电源环、IO 走线、ESD。填成一样大，等于 Margin = 0。

**后果**：电源环没地方打，IO 引不出来，工具可能直接报错，也可能强行塞进去导致后面全挤。

**记住**：**算完 Core 一定要再推一步 Die，别把两者弄混。**（Margin 该留多少，第 3 课时讲过它不止给 Ring 用。）
:::

:::quiz
宽和高都增加 10%，面积也只多 10% 吗？|新面积是原来的 1.1 × 1.1＝1.21 倍。单元总面积不变时，原先的 60% 会降到约 49.6%。
Core Utilization 和 Cell Utilization 的分母有什么不同？|Core Utilization 用整块 Core 面积做分母；Cell Utilization 用扣掉 macro、blockage、halo 之后的可放置净面积做分母，所以数字更高。
为什么 Core Utilization 的 65% 反推出来是 19,230.77 μm²？|把标准单元、宏、Halo 三项相加得 12,500，再除以 0.65，约 19,230.77 μm²。
长宽比 H/W = 1.5 代表什么形状？|高度是宽度的 1.5 倍，竖长方形。宽度 W = √(Acore/1.5)，高度 H = 1.5W。
切角后剩下的区域还能摆单元吗？|不能。切掉的区域不能摆 cell、不能走线，但仍算在 Die 外框内、占硅片面积。
怎么快速确认异形 Die 切成功了？|导出 DEF 看 DIEAREA：只有两组坐标还是矩形；后面跟一串坐标（6 组、8 组…）就是切成功了。也可以 writeFPlanScript 数 boundary 的点数。
:::

:::check
- 能区分 Core Utilization 与 Cell Utilization 的分母，并说出各自使用场景
- 能从综合面积算出 Core 面积，再由 Aspect Ratio 反推宽高
- 能从 Core 尺寸加 Margin 推导 Die 尺寸，不把两者混淆
- 能说出长宽比过扁会带来什么后果
- 能解释为什么不能只用标准单元面积定尺寸
- 能在 Innovus 里设置并检查 Floorplan 关键参数
:::
