---
id: 03-40-innovus-lesson9
no: 41
stage: 3
title: 第 9 课时｜Powerplan 基础与电源网络规划
en: Lesson 9: Powerplan Basics and PG Network
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: Powerplan（电源规划）是在物理设计中建立 VDD / VSS 供电网络的过程。
---

## 第 9 课时｜Powerplan 基础与电源网络规划 {#l9}

:::goal 能说出 Follow Pin / Power Ring / Power Stripe 三种结构各自给谁供电、三者怎么接力；能解释 EM 为什么会把线「吃掉」（侵蚀与堆积）、为什么金属必须留两层给 top；能在 Innovus 里建立 Global Net Connection、画出 Core Ring 与 Stripe 并让它们真正连通；能用 verifyConnectivity 查 VDD/VSS 有没有 open、用 verify_drc 查几何违规；能说出删电源线时 -use 和 -shape 两个参数必须同时给的原因。
:::
:::scene 这一步之前，版图上是一块「没有电」的地——单元摆上去也不工作，因为没人给它们送 VDD 和 VSS。Powerplan 就是给整块芯片铺一套供电网：从外部的 pad 进来，绕一圈 Ring，穿过 Stripe，最后贴到每一行单元的 Follow Pin 上。**这一步做错了后面全废**——供电不够，芯片跑不起来；线打得太宽，信号线没地方走。
:::

### 一、为什么需要 Powerplan？

Powerplan（电源规划）是在物理设计中建立 VDD / VSS 供电网络的过程。它要把电源从芯片供电入口分配到 Core 内部的标准单元和 Macro，并保证网络具备足够的导电能力、合理的压降和可制造性。

- 降低 IR Drop（电压降），避免单元实际工作电压低于设计要求。
- 降低电流拥挤和局部电迁移（EM）风险。
- 让 Core 内不同区域获得相对均匀、可靠的供电。
- 为后续 Placement、CTS、Routing 和 Signoff 提供电源基础。

#### 1.1 VDD、VSS 与 PG Network

| 名称 | 含义 | 注意事项 |
|---|---|---|
| VDD | 电源正端 / 供电网络 | 实际电压值由设计与工艺条件决定，不固定为某个数值 |
| VSS | 地 / Ground 网络 | 常作为 0V 参考网络，但应以项目电源定义为准 |
| PG Pin | 单元或 Macro 上的 Power / Ground 物理引脚 | Pin 名称可能是 VDD/VSS，也可能是 VPWR/VGND 等 |
| PG Net | 全局或电源域中的电源 / 地网络 | 必须与实例 PG Pin 正确映射 |

#### 1.2 Powerplan 与 IR Drop / EM

IR Drop 是电源网络电阻造成的电压下降；电流越大、路径电阻越大，压降通常越明显。EM（Electromigration，电迁移）与金属中的电流密度和使用条件有关，电源线过窄或电流过大可能增加可靠性风险。

**本课不做数值签核** 本课讲电源网络结构和基础建网，不会仅凭 Ring / Stripe 的外观判断 IR Drop 或 EM 是否合格。真实项目需要结合功耗、电流、工艺规则和后续 Power Integrity 分析。

:::term PG Network | Power/Ground 网络
芯片内部的**供电配电网**，由 VDD（电源）和 VSS（地）两套网络构成。它不是一根线，而是一整套从粗到细的结构：Ring → Stripe → Follow Pin，一路接力把电送到每个单元。
:::

:::term Follow Pin | 跟随引脚
沿着**每一行标准单元**横向延伸的电源轨。名字的来源是它「跟着每一行单元走」——单元排到哪，它就跟随到哪，把这一行的 VDD/VSS 引脚串起来。
:::

:::term Power Ring | 电源环
绕着 Core 外围一圈的粗金属框，主要给 **macro（SRAM 等）** 供电。因为 macro 的电源引脚分布在它自己边缘，不像 stdcell 那样统一在行首行尾，所以要绕一圈让每个引脚都能就近接上。
:::

:::term Special Route | 特殊布线
专门布**电源地（special net）** 的布线方式，用 `sroute` 命令。它和普通信号布线分开做，因为电源线宽、规则特殊、优先级最高，混在一起布会把电源规则改坏。
:::

### 二、电源网络的基本结构

典型的数字芯片 PG 网络通常分层连接：供电入口 → Core Ring → Power Stripe → Via / Via Stack → 标准单元 Power Rail / Macro PG Pin。不同项目的 Pad Ring、Core Ring、Block Ring、Power Domain 和金属层分配会有所不同。

:::fig stage3-l9-2.png | 图 2：电源网络分层结构示意图（层号为教学示例，实际以 PDK 为准）
:::

| 结构 | 主要作用 | 本课学习重点 |
|---|---|---|
| Power Ring | 围绕 Core 建立闭合的 VDD / VSS 主干 | 理解 Ring 的层、宽度、间距和偏移 |
| Power Stripe | 在 Core 内部按一定 Pitch 分布的电源条带 | 理解方向、宽度、Spacing、Pitch 和 Offset |
| Via / Via Array | 连接不同金属层上的同网形状 | 本课先认识概念，下一课深入生成与检查 |
| Power Rail / Follow Pin | 标准单元 Row 内的局部供电轨 | 下一课学习与 Ring / Stripe 的连接 |
| Macro PG | SRAM / ROM 等 Macro 的专用电源引脚或供电结构 | 下一课学习 Macro PG 连接 |

注意：M1 到高层金属的实际分工由 Technology LEF、金属层方向、厚度、电阻、PDK 规则和项目约束决定。不能把某个工艺的 M5 / M6 / M7 配置直接照搬到另一套 40nm PDK。

#### 1.3 三种电源结构必须分清

初学者最容易搞混的是：电源网络到底有几种「线」？它们各管什么？

:::fig proj-image30.png | 图 9-1 三种电源结构的对比。Follow Pin 贴着一行行单元走，Ring 绕在四周，Stripe 纵横穿过整个 Core。
:::

| 结构 | 中文 | 形状 | 给谁供电 |
|---|---|---|---|
| **Power Rail / Follow Pin** | 电源轨 / 跟随脚 | 沿每一行单元横向延伸的细线 | **标准单元**（stdcell） |
| **Power Ring** | 电源环 | 绕着 Core 一圈的粗框 | **Macro（mem）** 为主 |
| **Power Stripe** | 电源条带 | 纵横穿过 Core 的网格线 | 把电从 Ring 送到各区域 |

**为什么 Follow Pin 叫「跟随」** 因为它**跟着每一行单元走**。每一行 cell 都有 VDD/VSS 引脚，Follow Pin 就是沿着这一行把它们串起来的轨。名字很形象：单元排到哪里，它就跟随到哪里。

**为什么 Macro 主要靠 Ring** Macro 的电源引脚通常在它的边缘，而不是像 stdcell 那样统一在行首行尾。所以给 macro 供电，是在它周围绕一圈 Ring，让它的引脚都能就近接到环上。

**Stripe 的角色是「中转」** Ring 只在四周，离 Core 中心很远。要让 Core 中间那些单元也拿到电，就得靠 Stripe 把电从 Ring 引进来，形成一张网。

**三者的接力关系**

```text
Pad / Bump（外部供电）
  ↓
Power Ring（绕一圈，主要供 macro）
  ↓
Power Stripe（纵横穿过 Core，把电送到各区域）
  ↓
Follow Pin（沿每一行，供这一行的 stdcell）
  ↓
标准单元的 VDD/VSS 引脚
```

**记住这条链的好处**：以后 IR Drop 出问题，你能判断是哪一段断了——是 Ring 不够宽？Stripe 太稀？还是 Follow Pin 没接上？**不同段的问题，修法完全不同。**

#### 1.4 EM：电线里的「沙尘暴」

文档给了一个很好的比喻，值得抄下来：

> **EM（电迁移）：电子在金属里流动，会带动金属原子一起运动，形成堆积或者侵蚀，出现 short 或 open。**

拆开理解：

```text
电流长期通过金属线
  ↓
电子流把金属原子「推」着走（像风把沙子吹走）
  ↓
某些地方金属变薄 → 断线（open）
某些地方金属堆积 → 碰到旁边的线（short）
```

| 结果 | 版图上的现象 | 后果 |
|---|---|---|
| 侵蚀（变薄） | 线越来越细 | 电阻变大 → 要么变慢，要么直接断 |
| 堆积（长出小丘） | 局部鼓起来 | 碰到邻近的线 → 短路 |

**这就是为什么 Stripe 宽度和 Via 数量不是「够用就行」** —— 它们有一个**由 EM 规则算出来的下限**（第 13 课会详细算）。线太窄、孔太少，短期内看不出问题，跑几个月才失效。这类失效叫「可靠性失效」，是芯片召回的主要原因之一。

#### 1.5 Metal Stack：为什么不能把所有层都用完

文档提到一句很关键的话：

> **Metal_stack：1P15M，block level 不会用完所有的层，预留两层给 top。**

意思是：工艺有 15 层金属，但你做模块级（block level）时，**不能把 15 层全占了，要往上留两层给顶层（top level）用**。

| 为什么留 | 说明 |
|---|---|
| 顶层要连线 | 模块之间的连线、电源主干，都走最上面几层 |
| 顶层要修 ECO | 上层留空，后面改线才动得了 |
| 顶层要打 bump | 倒装封装的 bump 在最上层 |

**教训** 做 block 时如果贪心把高层都用掉，到顶层集成时会发现「没有层可以走线了」。**这是模块级和顶层级协作的规矩，不是可选项。**

:::term IR Drop | 电压降
电流流过金属线时，因为线有电阻，电压会沿线下降。从电源源头到用电器件，压降累积起来可能导致器件电压不足、速度变慢甚至不工作。分**静态**（平均电流）和**动态**（瞬时开关电流）两种。
:::

:::term EM | Electromigration 电迁移
电流长期通过金属线，电子流会把金属原子「推」着走——某些地方变薄断裂（open），某些地方堆积成丘碰到旁边（short）。**这是慢性病**：短期看不出，跑几个月才失效，是芯片召回的主要原因之一。
:::

### 二之一、Powerplan 跑完必须做两项检查

这是文档里非常实在的一条：**打完 PG 不能直接往下走，必须验证。**

**检查一：DRC**

```tcl
# 检查所有几何规则违例（-limit 设很大，避免只报前几条就截断）
verify_drc -limit 99999
```

| 为什么 | 说明 |
|---|---|
| PG 是宽金属 | 宽金属的间距、包围规则和大片图形的 DRC 跟信号线不同 |
| 容易漏 | 手画或脚本画的 PG 常有局部违反 |

**`-limit 99999` 为什么重要** 默认只报有限条，你以为只有 5 个违例，其实有 500 个。**设一个大数字，确保看到全貌。**

**检查二：连通性（有没有 floating / open）**

```tcl
# 检查 VDD / VSS 网络是否连通（-error 提高报错上限）
verifyConnectivity -net {VDD VSS} -error 99999
```

**这一步在查什么** 查的是：**电源网络是不是真的连成了一整片**。

| 问题 | 现象 | 后果 |
|---|---|---|
| **Floating（悬空）** | 某段 PG 没接上任何电源 | 那片单元拿不到电，功能失效 |
| **Open（断路）** | 本该连通的被断开了 | 同上，局部供电中断 |
| **Short（短路）** | VDD 和 VSS 连在一起 | **最严重**，直接烧芯片 |

**为什么要单独查 VDD/VSS** 因为电源网络的连通性检查，和信号线的连通性检查不是一回事。信号的 open 会被时序分析发现（延迟无穷大），但**电源的 open 在时序分析里看不出来**——工具只当那里的电压偏低。所以必须专门查。

**检查顺序建议**

```text
先 verifyConnectivity（查通不通）
  ↓
再 verify_drc（查几何对不对）
```

**为什么先查连通** 如果电源根本没连通，那片区域的所有 DRC 都失去了意义。**先确认「接对了」，再确认「画好了」。**

### 二之二、跑 PG 脚本时容易忘的三件事

**1）别忘了备份数据库**

```tcl
# 打 PG 之前先存一版，出问题能退回来
saveDesign data/before_pg.enc
```

PG 一旦画错，版图上密密麻麻全是金属，**手工删比重新打还慢**。有备份就能直接退回。

**2）删电源线要用对命令和参数**

```tcl
# 删除指定类型的线（容易一不小心把信号线也删了）
editDelete -use {POWER} -shape {RING}
```

| 参数 | 含义 |
|---|---|
| `-use` | 删哪一类：POWER / CLOCK / SIGNAL |
| `-shape` | 删哪种形状：RING / STRIPE / FOLLOWPIN |

**`-use` 和 `-shape` 一定要同时给**。只写 `-shape RING`，可能会把时钟的 ring 也删掉；只写 `-use POWER`，会把所有电源东西全删（包括 Follow Pin）。

**3）记住三种「绕线」的区别**

| 类型 | 用途 | 特点 |
|---|---|---|
| **Power（电源线）** | 供电 | 最宽、优先布、占用大量资源 |
| **Clock（时钟线）** | 送时钟 | 需要特殊规则（NDR），要求对称 |
| **Signal（信号线）** | 传数据 | 数量最多、最灵活 |

**为什么要分清** 因为很多命令都要指定 `-use` 类型。搞不清类型，命令就会作用到不该动的东西上。**这也是为什么删线时容易出事故。**

### 三、开始 Powerplan 前的准备

- 确认设计数据库已经载入，Floorplan、Core Boundary 和 Macro 位置正确。
- 从网表、LEF / Liberty 或项目电源文件中确认真实 PG Net 名称。
- 检查标准单元和 Macro 的 PG Pin 名称，确认是否统一为 VDD / VSS。
- 查看 Technology LEF 中 Routing Layer 的名称、Preferred Direction、Width / Spacing 规则。
- 确认 Ring / Stripe 可使用的金属层和 Via Rule，不能只凭 M6、M7 名称判断。
- 根据功耗、电流预算和项目约束确定 Ring / Stripe 宽度、间距、Pitch 与 Offset。

**本课示例假设** 后面的 Tcl 例子假设 PG Net 名称为 VDD / VSS，并假设 M6、M7 在当前 PDK 中可用于 PG 规划。示例宽度和间距只用于演示命令参数，不能直接当作 40nm 项目的签核数值。

### 四、先建立 Global Net Connection

在绘制 Ring / Stripe 之前，必须先告诉 Innovus：标准单元和 Macro 上的哪些物理 PG Pin 应该连接到哪个全局电源网络。globalNetConnect 建立的是逻辑 / 数据库层面的 PG Pin 与 Net 映射，不等于已经画出金属线。

```tcl
# 将所有名为 VDD 的 PG Pin 映射到全局 VDD 网络
globalNetConnect VDD -type pgpin -pin VDD -all -verbose
# 将所有名为 VSS 的 PG Pin 映射到全局 VSS 网络
globalNetConnect VSS -type pgpin -pin VSS -all -verbose
# 检查 PG Pin 映射结果
checkDesign -powerGround -noHtml \
    -outfile ../reports/power_ground_check.rpt
```

#### 4.1 如果 Macro 的 PG Pin 名称不同

有些 SRAM / ROM 的电源 Pin 可能叫 VDDM、VSSM、VPWR、VGND 等。globalNetConnect 按物理 Pin 名称匹配，因此要逐一读取 LEF / Macro Pin 名称后再添加映射。

```tcl
# 示例：只有当 SRAM LEF 中确实存在 VDDM / VSSM 时才添加
globalNetConnect VDD -type pgpin -pin VDDM -all -verbose
globalNetConnect VSS -type pgpin -pin VSSM -all -verbose
```

**重点** 不要把不存在的 Pin 名直接写进命令，也不要把 VDD Pin 映射到 VSS Net。若连接统计为 0，先检查 Pin 名、实例范围和 Net 名称。

### 五、Power Ring（电源环）

Power Ring 是围绕 Core 边界建立的闭合金属供电环，通常包含 VDD 和 VSS 两组网络。Ring 为 Core 内部的 Stripe 和其他 PG 结构提供外围供电主干，也可能与 Pad / IO 供电网络相连。

:::fig stage3-l9-3.png | 图 3：Core Power Ring 俯视示意图（VDD / VSS 颜色仅作区分）
:::

#### 5.1 Ring 的主要参数

| 参数 | 含义 | 设计时检查 |
|---|---|---|
| -nets | 要创建的 PG 网络，如 {VDD VSS} | 网络名称是否与设计一致 |
| -type core_rings | 指定创建 Core Ring | 确认是 Core Ring，不是 Block Ring |
| -follow core | 沿 Core 边界跟随生成 | 确认 Core Boundary 与 Margin |
| -layer | Top / Bottom / Left / Right 各边使用的金属层 | 层名、方向与 PDK 规则是否允许 |
| -width | Ring 线宽 | 电流能力、EM 和 DRC |
| -spacing | 相邻 Ring 间距 | VDD/VSS 间隔和工艺规则 |
| -offset | Ring 与 Core 边界的偏移 | 是否与 IO / Pad / Block Ring 冲突 |

#### 5.2 金属层方向如何选择？

常见做法是让 Core 上、下边的 Ring 使用水平方向金属层，让左、右边的 Ring 使用垂直方向金属层。但最终必须查看当前 PDK 的 Preferred Direction。

以下仅假设 M7 为水平层、M6 为垂直层，实际请以你的 Technology LEF 为准。

```tcl
# 教学示例：创建 Core Ring
# M6 / M7、宽度、间距和偏移都必须按当前 PDK 调整
set RING_W  2.0
set RING_S  1.5
set RING_O  2.0
addRing -nets {VDD VSS} \
    -type core_rings \
    -follow core \
    -layer {top M7 bottom M7 left M6 right M6} \
    -width $RING_W \
    -spacing $RING_S \
    -offset $RING_O
```

**参数不是固定答案** 上面的 2.0 / 1.5 / 2.0 μm 只是教学示例。实际 Ring 宽度、间距和 Offset 需要由 PDK、Power Pad 位置、Core Margin、金属密度和电流预算决定。

### 六、Power Stripe（电源条带）

Power Stripe 是在 Core 内部按一定间距重复分布的电源金属条带，用于把外围 Ring 的电源进一步分配到 Core 内部。Stripe 的方向可以是垂直或水平，常见做法是根据相邻金属层的 Preferred Direction 规划交错的 PG 网格。

:::fig stage3-l9-4.png | 图 4：Power Stripe 的方向、宽度、间距和 Pitch 示意图
:::

#### 6.1 Stripe 的主要参数

| 参数 | 含义 | 影响 |
|---|---|---|
| -layer | Stripe 所在金属层 | 决定与 Ring / Via 的连接层级 |
| -direction | vertical / horizontal | 决定条带走向 |
| -width | 单条 Stripe 宽度 | 影响导电能力、面积和 DRC |
| -spacing | 同一组相邻条带的间距 | 影响同网 / 异网间距与资源占用 |
| -set_to_set_distance | 重复 PG 组之间的距离（Pitch） | 决定 Stripe 密度 |
| -start_from | 从 left / right / top / bottom 哪侧开始 | 影响条带起始参考边 |
| -start_offset | 起始偏移量 | 影响 Stripe 相对 Core 边界的位置 |

#### 6.2 创建垂直 Stripe

以下示例假设 M5 是当前 PDK 允许使用的垂直 PG 层，且 VDD / VSS 成组重复。

```tcl
# 教学示例：创建垂直 Power Stripe
set STRIPE_W      1.0
set STRIPE_S      1.0
set STRIPE_PITCH 40.0
set STRIPE_OFFSET 10.0
addStripe -nets {VDD VSS} \
    -layer M5 \
    -direction vertical \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from left \
    -start_offset $STRIPE_OFFSET
```

#### 6.3 创建水平 Stripe 的思路

如果 PDK 的另一层金属适合走水平 PG Stripe，可以用同样的参数思路，把 Layer、Direction、Start From 和 Offset 改成相应方向。

```tcl
# 教学模板：水平 Stripe
# 只有确认 M4 为允许的水平 PG 层后，才使用此模板
addStripe -nets {VDD VSS} \
    -layer M4 \
    -direction horizontal \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from bottom \
    -start_offset $STRIPE_OFFSET
```

**Pitch 不等于 Spacing** Spacing 是相邻条带之间的局部间距；Set-to-set distance 是重复电源组之间的距离。不要把 Pitch 直接当成两条相邻 VDD / VSS 线之间的距离。

### 七、Innovus 20.10 GUI 实际操作

#### 7.1 先确认设计已载入

开始 Powerplan 前，先确认当前会话已加载正确的设计数据库。你之前上传的 Innovus 主界面截图底部显示过 Not in Memory；如果当前仍是该状态，必须先导入 / 恢复设计，不能在空白会话中添加 Ring / Stripe。

:::fig stage3-l9-5.png | 图 5：你提供的 Innovus 20.10 真实主界面，已标注顶部 Power 菜单入口。截图原始状态为 Not in Memory。
:::

#### 7.2 打开 Power Planning 功能

- 确认设计数据库已载入，Floorplan / Core Boundary 已经建立。
- 点击顶部 Power 菜单。
- 在下拉菜单中查找 Power Planning / PowerPlan 相关入口。
- 选择 Add Ring，进入 Core Ring 参数设置。
- 完成 Ring 后，再选择 Add Stripes，进入 Stripe 参数设置。

说明：你提供的真实截图只显示了顶部 Power 菜单入口，没有展开菜单。因此，Add Ring / Add Stripes 的参数窗口以下用教学字段示意图解释，不把示意图冒充真实 Innovus 截图。

#### 7.3 Add Ring 字段设置

:::fig stage3-l9-6.png | 图 6：Add Ring 字段参数示意（非真实软件对话框）
:::

- Nets：选择 VDD、VSS。
- Type：选择 Core Rings。
- Follow：选择 Core（如果当前界面提供该选项）。
- Top / Bottom Layer：选择允许的水平方向金属层。
- Left / Right Layer：选择允许的垂直方向金属层。
- Width / Spacing / Offset：按项目参数填写。
- 点击 Apply 观察 Ring 形状；确认无误后点击 OK。

#### 7.4 Add Stripe 字段设置

:::fig stage3-l9-7.png | 图 7：Add Stripe 字段参数示意（非真实软件对话框）
:::

- Nets：选择 VDD、VSS。
- Layer：选择 PDK 允许的 PG 金属层。
- Direction：选择 Vertical 或 Horizontal。
- Width / Spacing：输入条带宽度和间距。
- Set-to-set distance：输入重复 PG 组之间的 Pitch。
- Start From / Start Offset：设置条带起始边和偏移。
- 点击 Apply 观察条带分布，确认没有越界或明显冲突后点击 OK。

### 八、Tcl 完整示例：建立基础 Core Ring 与 Stripe

下面把本课逻辑 PG 映射、Core Ring 和一组 Stripe 命令放在一起，便于你逐行学习。请先在测试数据库中执行，并替换成真实 PG Pin 名称、金属层和 PDK 参数。

```tcl
# ============================================
# Innovus 20.10 Legacy Tcl - Powerplan Part 1
# 教学模板：执行前按真实 PDK / 项目参数修改
# ============================================
# 1. Global Net Connection
globalNetConnect VDD -type pgpin -pin VDD -all -verbose
globalNetConnect VSS -type pgpin -pin VSS -all -verbose
# 2. 检查 PG Pin 映射
checkDesign -powerGround -noHtml \
    -outfile ../reports/power_ground_check.rpt
# 3. Core Power Ring（教学示例）
set RING_W 2.0
set RING_S 1.5
set RING_O 2.0
addRing -nets {VDD VSS} \
    -type core_rings \
    -follow core \
    -layer {top M7 bottom M7 left M6 right M6} \
    -width $RING_W \
    -spacing $RING_S \
    -offset $RING_O
# 4. Core Power Stripe（教学示例）
set STRIPE_W      1.0
set STRIPE_S      1.0
set STRIPE_PITCH 40.0
set STRIPE_OFFSET 10.0
addStripe -nets {VDD VSS} \
    -layer M5 \
    -direction vertical \
    -width $STRIPE_W \
    -spacing $STRIPE_S \
    -set_to_set_distance $STRIPE_PITCH \
    -start_from left \
    -start_offset $STRIPE_OFFSET
# 5. 保存设计数据库
saveDesign ../output/powerplan_ring_stripe_part1.enc
```

重要：Ring / Stripe 还不等于完整供电 本课创建了 PG 逻辑映射、Ring 和 Stripe 的基础形状，但尚未完成所有 Via、Special Route、Follow Pin 和 Macro PG 连接。不要因为屏幕上已经看到 Ring / Stripe，就认为所有标准单元和 SRAM 都已经真正连通。下一课 Part 2 会完成这些步骤。

### 九、常见错误与排查

| 现象 | 可能原因 | 排查方向 |
|---|---|---|
| globalNetConnect 统计为 0 | PG Pin 名称不匹配或实例范围不对 | 检查 LEF Pin 名、实例和 Net 名称 |
| Ring 没有生成或位置异常 | Core Boundary / Offset / Layer 参数不正确 | 确认 Core、Margin、Layer Direction 和参数单位 |
| Ring / Stripe 出现 DRC | Width、Spacing、Via 或 Corner 规则不满足 | 按 PDK DRC 和 Via Rule 调整 |
| Stripe 跑出 Core 或覆盖 Macro | Start / Stop / Offset / 区域约束不合适 | 检查 Core Box、Macro 位置和条带起点终点 |
| Stripe 太稀疏 | Pitch 太大，Core 内部供电分布不充分 | 结合电流预算、IR Drop 分析和金属资源调整 |
| Stripe 太密集 | 占用过多信号布线资源，可能引发拥塞 | 降低密度或调整 PG 层分配 |
| Ring / Stripe 看起来交叉但未连通 | Via / Special Route 尚未完成 | 下一课完成 Via 与 sroute 后再做完整 PG 连通性检查 |

#### 9.1 本课检查清单

- VDD / VSS 名称与设计的实际 PG Net 一致。
- 标准单元和 Macro 的 PG Pin 名称已经核对。
- Ring 的四边金属层方向与 Technology LEF 一致。
- Ring 的 Width / Spacing / Offset 满足 PDK 与项目约束。
- Stripe 的方向、Pitch、Width、Spacing 和 Offset 符合规划。
- Ring / Stripe 没有明显越界、重叠或违反设计意图的形状。
- 数据库已经保存，关键 Tcl 命令和参数有记录。

:::lab 上机练一遍
1. 确认设计的电源网络名称，并从 LEF 中查出标准单元的 VDD / VSS PG Pin 名称。
2. 使用 globalNetConnect 将 VDD / VSS PG Pin 映射到全局网络。
3. 运行 checkDesign -powerGround，查看是否存在未连接或错误映射的 PG Pin。
4. 根据 PDK 的金属层方向，选定一组 Core Ring 的 Top / Bottom / Left / Right 层。
5. 使用 addRing 创建 Core Ring，并在 Layout Window 中检查闭合形状。
6. 使用 addStripe 创建一组垂直 Stripe，观察 Pitch、Width、Spacing 和 Offset 的变化。
7. 保存数据库，并记录使用的金属层、Ring 参数和 Stripe 参数。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Power Ring 的主要作用是什么？ | 围绕 Core 提供 VDD / VSS 的外围低阻抗主干 |
| 2 | Power Stripe 的主要作用是什么？ | 将外围 Ring 的电源分配到 Core 内部 |
| 3 | globalNetConnect 是否会直接画出金属线？ | 不会，它建立 PG Pin 与全局 PG Net 的逻辑映射 |
| 4 | Top / Bottom Ring 与 Left / Right Ring 的金属方向如何选择？ | 按 Technology LEF Preferred Direction 选择，常见是上下水平、左右垂直 |
| 5 | Spacing 和 Set-to-set distance 有什么区别？ | Spacing 是相邻条带间距；Set-to-set distance 是重复 PG 组之间的距离 |
| 6 | 看到 Ring 和 Stripe 就代表供电完成了吗？ | 不是，还要 Via、Special Route、Follow Pin、Macro PG 和完整检查 |

:::pitfall 删电源线时只给了一个参数，把信号线也删了
**现象**：想删掉画坏的 Ring，敲了 `editDelete -shape RING`，结果时钟的 ring 也没了；或者敲 `editDelete -use POWER`，连 Follow Pin 全删掉了。

**事实**：`editDelete` 有两个维度的过滤参数，**必须同时给**：

| 参数 | 取值 | 作用 |
|---|---|---|
| `-use` | POWER / CLOCK / SIGNAL | 删哪一类用途的线 |
| `-shape` | RING / STRIPE / FOLLOWPIN | 删哪种形状的线 |

**后果**：只给 `-shape` 会跨用途删（时钟 ring 和电源 ring 形状一样）；只给 `-use` 会连 Follow Pin 一起删（它们都是 POWER）。时钟线删掉要重跑 CTS，代价极大。

**记住**：**`-use` 和 `-shape` 一起写，删之前先用 `-help` 确认一遍。**
:::

:::pitfall 打完 PG 不查连通性就往下走
**现象**：Ring 和 Stripe 画完了，版图上看着很漂亮，直接进 placement。

**事实**：看着连上 ≠ 真的连上。工具需要专门命令验证。

**两项必查**：

```tcl
# 1) 连通性：VDD/VSS 有没有 floating 或 open
verifyConnectivity -net {VDD VSS} -error 99999

# 2) 几何规则
verify_drc -limit 99999
```

**为什么 `-error` / `-limit` 要设大** 默认只报前几条，你会以为只有 5 个问题，实际有 500 个。

**后果**：电源 open 在时序分析里**看不出来**（工具只当那里电压偏低），一直要到芯片做出来才发现某片区域根本不供电。**这类错误是致命的。**
:::

:::pitfall 把 15 层金属全用光，没给顶层留
**现象**：Powerplan 时觉得「层越多供电越好」，把高层金属全用来打 Stripe。

**事实**：Metal Stack 是 1P15M（15 层），但 **block level 不能全占，要留最上面两层给 top**。

**为什么**：
1. 模块之间的连线要走顶层；
2. 顶层要修 ECO，需要有余量；
3. 倒装封装的 bump 在最上层。

**后果**：你在 block 里把高层吃干净，到顶层集成时发现「没有层可以走线了」，整个项目卡住。

**记住**：**这是协作规矩，不是优化建议。**
:::

:::quiz
Follow Pin、Power Ring、Power Stripe 分别给谁供电？三者怎么接力？| Follow Pin 沿每一行给标准单元供电；Power Ring 绕在 Core 外围主要给 macro 供电；Stripe 纵横穿过 Core 把电从 Ring 送到各区域。接力顺序是：外部 pad → Ring → Stripe → Follow Pin → 单元引脚。
EM 是怎么损坏金属线的？为什么说它是「慢性病」？| 电流长期流过，电子流把金属原子推着走，某些地方变薄断裂（open），某些地方堆积成丘碰到邻近线（short）。说它慢性是因为短期看不出任何问题，跑几个月才失效，属于可靠性失效。
IR Drop 造成的后果是什么？| 电压沿线累积下降，到用电器件时电压不足，导致器件速度变慢甚至不工作。静态 IR Drop 看平均电流，动态 IR Drop 看瞬时开关电流，两者都要控制。
为什么 block level 不能把 15 层金属用完？| 要留最上面两层给 top：模块间连线要走顶层、顶层要修 ECO 需要余量、倒装封装的 bump 在最上层。占光了顶层集成时就没有层可用了。
verifyConnectivity 在查什么？为什么电源的 open 不能靠时序分析发现？| 查 VDD/VSS 是否真正连通，有无 floating 或 open。时序分析看不出电源 open，因为工具只会认为那里电压偏低、速度慢，不会判定「没电」，所以必须专门验证。
editDelete 删电源线时为什么必须同时给 -use 和 -shape？| 因为这两个是不同的过滤维度。只给 -shape RING 会连时钟 ring 一起删（形状相同）；只给 -use POWER 会连 Follow Pin 一起删（都是 POWER）。删错了重跑 CTS 代价极大。
为什么 Metal Stack 要「预留两层给 top」？| 顶层要承担模块间连线、ECO 修改余量、以及倒装封装的 bump 连接。这是模块级与顶层级协作的基本规矩。
:::

:::check
- 能说出三种电源结构各给谁供电，以及完整的接力链
- 能解释 EM 的侵蚀与堆积两种失效形式，以及为什么是慢性病
- 能说清 IR Drop 的静态与动态两种口径
- 知道 block level 要留顶层金属给 top，并说出三个原因
- 会用 verifyConnectivity 查连通、verify_drc 查几何，且知道要把 limit 设大
- 能说出 editDelete 的 -use 与 -shape 为什么必须同时给
- 能在 Innovus 里建 Global Net Connection、画 Ring 与 Stripe
:::

### 十一、本课总结与下一课

- 理解 Powerplan 的作用，以及 IR Drop / EM 的基本风险。
- 理解 VDD、VSS、PG Pin 和 PG Net 的关系。
- 掌握 Core Ring 的作用、层方向和关键参数。
- 掌握 Power Stripe 的作用、方向、Width、Spacing、Pitch 和 Offset。
- 能够使用 globalNetConnect、addRing 和 addStripe 完成基础规划。
- 知道 Ring / Stripe 的形状创建不代表 PG 网络已经完整连通。

下一课：Floorplan 第 8 / 10 课时 Powerplan 进阶（Part 2）：PG Via、Special Route、Follow Pin、Macro PG 连接与电源网络检查。下一课将把本课创建的 Ring / Stripe 真正连接起来，并学习连通性、DRC 和 IR Drop 的基础检查。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Planning Capabilities—Power Planning and Routing，第 344–349 页：addRing、addStripe、global PG network、sroute 等示例。

2. Cornell ECE 6745 Lab 7: Back-End Flow：globalNetConnect、addRing、addStripe 的 Innovus 实操命令示例。该实验使用 TSMC 180nm 教学工艺，其数值不可直接复制到本课程 40nm PDK。

3. Cadence Community：Arm’s Education Kit on VLSI Now Available Through Cadence（2021-10-19），介绍使用 Innovus 的 VLSI 教学资源及真实界面截图。

4. Yodalee Note：數位電路設計系列 - INNOVUS PowerPlan（2026-06-17），补充 Power → Power Planning → Add Ring / Add Stripes 的 GUI 操作思路。

5. Innovus Command Reference / Physical Design Wiki：Power Planning 命令索引，说明 addRing、addStripe、globalNetConnect、sroute 的用途，并提醒不同版本语法可能变化。

说明：用户实际软件为 Innovus 20.10。本课采用 Legacy Tcl 风格，命令和参数参考公开的 Innovus 19.11 文档及教学实验。实际执行前必须使用本机 20.10 的命令帮助核对选项。M5 / M6 / M7、Width、Spacing、Pitch、Offset 均为教学示例，不代表 40nm PDK 固定规则。
:::interview 面试题 · 电源网络
?Follow Pin、Power Ring、Power Stripe 分别给谁供电？怎么接力？| Follow Pin 沿每一行给标准单元供电；Ring 绕在 Core 外围主要给 macro；Stripe 纵横穿过 Core 把电从 Ring 送到各区域。接力：外部 pad → Ring → Stripe → Follow Pin → 单元引脚。| 追问：为什么 macro 主要靠 Ring？答：macro 的电源引脚分布在自己边缘，不像 stdcell 统一在行首行尾，所以要绕一圈让每个脚就近接上。
EM 是怎么损坏金属线的？为什么说是「慢性病」？| 电流长期流过，电子流把金属原子推着走，某些地方变薄断裂（open），某些地方堆积成丘碰到邻近线（short）。慢性是因为短期看不出，跑几个月才失效，属可靠性失效。| 追问：EM 看什么指标？答：电流密度（A/cm²），不是总电流。同样 100mA，细线会烧断，粗线没事。
为什么 block level 不能把 15 层金属用完？| 要留最上面两层给 top：模块间连线走顶层、顶层要修 ECO 需要余量、倒装封装的 bump 在最上层。占光了顶层集成时就没层可用。| 追问：这是硬规定吗？答：是协作规矩，不是工具限制，但违反了会让整个项目卡住。
verifyConnectivity 在查什么？为什么电源 open 不能靠时序分析发现？| 查 VDD/VSS 是否真正连通，有无 floating/open。时序分析看不出，因为工具只会认为那里电压偏低、速度慢，不会判定「没电」。| 追问：验证顺序？答：先 verifyConnectivity（通不通）→ 再 verify_drc（画得好不好）→ 最后 verifyPowerVia（Via 够不够）。
editDelete 删电源线时为什么必须同时给 -use 和 -shape？| 这是两个不同的过滤维度。只给 -shape RING 会连时钟 ring 一起删（形状相同）；只给 -use POWER 会连 Follow Pin 一起删（都是 POWER）。删错了重跑 CTS 代价极大。| 追问：删完怎么确认没删错？答：跑 verifyConnectivity 确认电源网仍连通，再看时钟树是否完好。
:::
