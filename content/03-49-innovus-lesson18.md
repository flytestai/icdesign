---
id: 03-49-innovus-lesson18
no: 52
stage: 3
title: 第 20 课时｜CTS 前置条件与时钟约束检查
en: Lesson 20: CTS Prerequisites and Clock Constraint Checks
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 核对 SDC、MMMC 和接口预算，切换四类时钟单元的波形与六种 sink_type，检查驱动档位、禁用范围和库过滤结果。
---

## 第 20 课时｜CTS 前置条件与时钟约束检查 {#l20}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：SDC 与 CTS 前检。
- 交付：分频和 ICG 对照、时钟覆盖与结果记录。
- 跟做范围：多模式冲突练习放到第 27 课。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 19–46 与 55–59 行**　在生成 Spec 前核对时钟、Generated Clock、活动视图、路径单位和候选库单元。脚本未展示课上的 prerequisites 预检，先留同版检查日志再建树。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 时钟周期是 20 ns，高电平一定持续 10 ns 吗？
周期告诉你隔多久重复，波形告诉你什么时候上升和下降。SDC 把这些时间关系交给分析工具。读约束时先画出两个周期，再找采样用哪条边。
:::

:::goal 画出一个真实时钟的边沿，再解释分频时钟和接口参考时钟的来源。
:::

### 一、CTS 开始前必须具备哪些条件？

> **一句话说清这一课**：CTS 不是一上来就敲 `ccopt_design`。这一课讲**开工前的准备**：时钟约束（SDC）对不对、多模式多角（MMMC）齐不齐、哪些脚要被当 Sink、能用哪些 Buffer/Inverter/ICG、CCOpt 属性配没配。

打个比方：这就像装修队进场前先核对图纸——**电路图（SDC）**画错了、**多套使用场景（MMMC）**没对齐、**材料清单（可用单元）**没批，后面活干得越快错得越远。


CTS 不是打开数据库就直接运行 ccopt_design。正式运行前，至少要确认以下五项。

| 检查项目 | 必须确认的内容 |
|---|---|
| Placement | 上一阶段已完成合法性和拥塞验收 |
| SDC | 所有主时钟、Generated Clock 定义正确 |
| MMMC | Setup / Hold 分析视图已经建立 |
| Clock Cells | CTS 可用的 Buffer、Inverter、Clock Gate 已确认 |
| Clock Plan | Clock Source、Sink、时钟域和目标已明确 |

#### 1.1 拿到 SDC，先读哪几行？

SDC 全称 **Synopsys Design Constraints**，是把设计要求写给分析与实现工具的一组约束。网表告诉工具“谁连着谁”，SDC 补上“谁在什么时候发出、最迟什么时候必须收到”。部分流程还有面积、功耗等设计目标，支持范围看所用工具。CTS 前先把下面七项对清。

| 检查顺序 | 在文件或报告里找 | 先问一句 |
|---|---|---|
| ① 单位 | 当前会话和库的时间、电容单位 | 0.05 是 50 ps 吗？只有以 ns 计时才成立 |
| ② 电气上限 | `set_max_fanout`、`set_max_transition` | 时钟与数据的限值分别作用在哪些对象？扇出负载是否按库权重计？ |
| ③ 输入驱动 | `set_driving_cell` 或 `set_input_transition` | 上游由哪个单元驱动，或者入口边沿有多快？时钟入口和数据口分开核实 |
| ④ 输出负载 | `set_load` | 当前边界外还有多少接收脚和互连电容？避免与提取值重复 |
| ⑤ 时钟 | `create_clock`、`create_generated_clock` | 名称、源点、周期、相位和有效沿对得上电路吗？ |
| ⑥ 例外 | `set_multicycle_path`、`set_false_path` | 谁能证明这条路径可以晚几拍检查，或者确实无需做这项检查？ |
| ⑦ 接口 | `set_input_delay`、`set_output_delay` | 输入何时到、输出给谁采，最早和最晚两种情况是否都覆盖？ |

**区分两件事。** 输入转换时间描述一个电压边沿从低到高要多久，输入延迟描述这个边沿相对参考时钟何时抵达端口。只填前者，STA 仍然不知道数据什么时候来。输出负载和输出延迟也分别回答“带多重”和“何时得送到”。

#### 1.1.1 为什么说 SDC 是「命脉」？

上面七项每项只是一两行字，看着不起眼。但它们之所以重要，是因为**SDC 是整条流程唯一的真相来源**：综合、布局、CTS、STA、签核，每个环节读的都是同一份约束，没人会替你重新判断一次“这样对不对”。

于是就有了 SDC 最危险的性质：**写错了，工具不报错，只会忠实地照着错的做。**

| SDC 里写错的地方 | 工具的反应 | 最后的症状 |
|---|---|---|
| 周期写成 20 ns（实际要 10 ns） | 照 20 ns 去优化，一切“通过” | 芯片只能跑到目标频率的一半，报表却是绿油油的 |
| `set_false_path` 划宽了一条 | 把这条路径从分析中彻底移除 | 后期发现有真路径被当成了不存在 |
| `set_input_delay` 漏设 | 按 0 处理，外部世界变成“零延迟” | 边界路径全部假通过，上板才发现数据来晚了 |
| 单位口径搞错（ns 写成 ps） | 按错 1000 倍的数值优化 | 时序与面积同时异常，但每一条报告都不报 ERROR |

**记住这个区别**：工具报 ERROR，往往是文件读不进去、名字写错了——这类好办。真正致命的是**不报 ERROR 却算错口径的错误**，它们不会出现在日志里，只会出现在流片回来的硅片上。

**所以 SDC 的复查从来不看「有没有报错」。** 判断依据只有一个：拿**设计规格**（接口手册、时钟方案、RTL 意图）一条一条对。规格说周期 10 ns，SDC 里就必须是 10 ns —— 这件事工具无法替你验证，只有人能验证。

**七项里最容易被放过的是第 ③④⑦项（驱动、负载、接口）。** 因为前三项在文件开头、后两项有 `create_clock` 这种显眼命令，而驱动、负载和 input/output delay 是分散的小语句，漏了也不影响流程跑通，只会让边界路径“看起来很好”。查这几项时养成一个习惯：**每个边界端口都要能回答“它由谁驱动、带多少负载、相对哪个时钟、最晚/最早何时到”**，四个问题答不全就是漏了。

#### 1.2 CTS 前和 CTS 后的时钟模式

| 阶段 | 时钟模式 | 说明 |
|---|---|---|
| Pre-CTS | Ideal Clock | 常用理想模型，若开启 ECF 需核对已有的早期时钟估计 |
| Post-CTS | Propagated Clock | 已经建立实际时钟树，分析会考虑 Buffer 和 Clock Wire 的传播延迟 |

**重要原则** CTS 前通常保持项目要求的 Ideal Clock 分析模式。CTS 完成后，再使用实际传播时钟进行分析。

:::term create_clock | 定义主时钟
SDC 里用来定义主时钟的命令。要写清三件事：时钟名（`-name`）、周期（`-period`，单位通常是 ns）、波形（`-waveform`，上升沿和下降沿的时刻）。**这是所有时序分析的起点**，周期写错全盘皆错。
:::

:::term Generated Clock | 派生时钟
主时钟经过分频、倍频或边沿变换产生的时钟，例如 div_clk。用 `create_generated_clock` 描述源点及边沿关系。普通 ICG 先核对主时钟能否传播和门控检查是否存在。
:::

:::term Clock Uncertainty | 时钟不确定度
Jitter 描述时钟边沿相对理想位置的时间波动。Uncertainty 是项目在时序检查中留出的预算，可能包含抖动、尚未建模的偏斜和其他裕量。Setup 和 Hold 可以有不同的预算。
:::

### 二、从一行 create_clock 读出完整波形

**先看例子**　周期 20 ns，波形写成 {0 5}，上升沿在 0 和 20 ns，下降沿在 5 和 25 ns。高电平持续 5 ns，占空比 25%。若只从上升沿走到紧接着的下降沿，名义窗口只有 5 ns。

下面按 ns 计时。不同小节为独立教学例子，在练习副本中选用对应约束，别把多个例子的时钟重复加载到项目 SDC 中。图中端口名为 SCLK，标准查询写成 `get_ports`。时钟对象另外取名 SYSCLK。

```tcl
# 在 SCLK 端口上定义主时钟：周期 20 ns，0 ns 上升、5 ns 下降
create_clock -name SYSCLK -period 20 -waveform {0 5} [get_ports SCLK] ;# 在 SCLK 上定义 SYSCLK，周期 20 ns，0 ns 上升，5 ns 下降。
```

:::querylab sdcwave
SYSCLK 在 0 和 20 ns 上升，在 5 和 25 ns 下降。高电平 5 ns，低电平 15 ns。频率 50 MHz，占空比 25%。
:::

#### 2.1 两个时间点怎么读？

先找相邻两个上升沿。周期 T ＝ 20 − 0 ＝ 20 ns，频率 f ＝ 1/T ＝ 1000 ÷ 20 ＝ **50 MHz**。再从第一个上升沿量到下降沿，高电平持续 5 − 0 ＝ 5 ns，占空比就是 5 ÷ 20 ＝ **25%**。

切到 `{3 8}`，下降沿在 8 ns，高电平只持续 8 − 3 ＝ 5 ns。**Waveform 给的是边沿发生的时刻。** 本例的两个数字依次表示上升和下降，别把第二个数字直接当成高电平宽度。[create_clock 波形与对象参数](https://docs.amd.com/r/2024.1-English/ug835-vivado-tcl-commands/create_clock)

#### 2.2 波形、周期、占空比，三件事各管什么？

**换个说法**　把时钟想成一只受定时器控制的台灯：每 20 分钟循环一次，每次第 0 分钟开灯、第 5 分钟关灯。三个说法就分别对应上面那行命令的三段：

| 名称 | 它回答的问题 | 谁来给 |
|---|---|---|
| Period | 循环一次要隔多久 | `-period 20` |
| Waveform | 一个循环里，几点开灯、几点关灯 | `-waveform {0 5}` |
| Duty Cycle | 一个循环里，亮着的时间占几成 | 由前两者算出来 |

**注意第三行。** 上一小节已经把 25% 算出来了，这里要分清的是它的身份：占空比不是命令参数，没有 `-duty` 这种写法，它是算出来的结果。写约束时填进去的是**时刻**，输出来的才是**比例**。这一反一顺最容易搞混：`{0 5}` 里的 5 是“第 5 ns 关灯”，不是“亮 5 成”。

:::fig sdc-clock-repeat.svg | 蓝框那一拍是 SDC 里唯一写出来的内容。右侧的 20、25、40、45 由工具按 period 20 往后复制，所以周期不是重复信息，它正是复制的尺子。
:::

**如果只把周期改成 10 会怎样？** 波形仍写 `{0 5}`，第二拍就落在 10 和 15，高电平仍是 5 ns，但占空比从 25% 涨到 50%——因为同样的“亮 5 ns”占的比例变大了。**周期管多久跳一次，波形管这一拍里怎么跳，占空比是把两者相除得到的观测量。**

**同一个周期 20 ns，只改高电平宽度又会怎样？** 高 5 ns 是 25%，高 10 ns 是 50%，高 15 ns 是 75%。三个数周期完全一样，只是高电平在周期里占的份额不同。所以频率对不对和占空比对不对是两件事：先把频率核完，再单独核一次脉宽。

**省略 `-waveform` 会出什么事？** 只写 `-period 20` 时，工具按 0 ns 上升、半个周期（10 ns）下降，自动补一条 50% 的默认波形。这就意味着：像本例这种 25% 的非标准时钟，波形必须显式写出来。不写，你以为定义了一条窄脉冲，工具理解的是另一条宽一倍的脉冲。

:::term Waveform | 波形
`create_clock` 里描述“一个周期内几点上升、几点下降”的那两个时刻。第一个数字是上升沿时刻，第二个是下降沿时刻，单位跟随当前会话的时间单位。它给的是时刻，不是宽度，也不是占空比。
:::

:::term Duty Cycle | 占空比
高电平持续时间与周期的比值，反映一个周期里时钟“亮着”的比例。它不是命令参数，而是由 `-waveform` 与 `-period` 相除得到的结果。占空比偏离 50% 越多，高、低两种脉宽越不对称，签核时要单独核对窄的那一边。
:::

#### 2.3 为什么不能随手填 50%？

回到 `{0 5}`。在同源、无额外相移或例外时，上升发射到下一上升捕获有 20 ns，上升发射到下降捕获只有 5 ns，下降发射到下一上升捕获有 15 ns。若误写成 `{0 10}`，第二种关系会凭空多出 5 ns。还要检查高低脉宽，实际数据预算需继续计入 CK→Q、偏斜、库检查和不确定度。

#### 2.4 抖动、偏斜和不确定度，分别看哪里？

- **Jitter 看同一点的多拍。** 如果某个 CK 的上升沿原本应在 20.00 ns 到达，这次在 20.03 ns 到达，这一沿偏了 30 ps。PLL 和电源噪声都可能影响边沿，抖动也可能有周期性分量。
- **Skew 看同一拍的两点。** 同一参考沿到发射端用 240 ps，到捕获端用 310 ps，这一对的偏斜为 ＋70 ps。
- **Uncertainty 看 STA 还要额外预留多少。** 依据项目方法给未覆盖的抖动、树偏斜估计和其他误差留余量。它没有固定的两项相加公式，也不能把已计入传播延迟或 OCV 的影响再完整扣一遍。

```tcl
# 给同一个时钟分别设建立和保持的不确定度
set_clock_uncertainty -setup 0.30 [get_clocks SYSCLK] ;# 沿用前面定义的 SYSCLK，建立检查另外预留 0.30 ns，也就是 300 ps。
set_clock_uncertainty -hold 0.05 [get_clocks SYSCLK] ;# 保持检查另留 0.05 ns，也就是 50 ps，两项独立使用。
```

:::querylab sdcbudget
其他条件相同，Setup 余量由 380 减至 80 ps。Hold 余量由 80 减至 30 ps。两种检查各扣自己的预算，时钟周期仍为 20 ns。
:::

**为什么两项都是扣分？** Setup 要新数据更早稳定，要求时间提前，余量按要求减到达来算。Hold 要旧数据更久不变，要求时间推迟，余量按到达减要求来算。两种检查都是余量变少，时钟源频率没有改变。[Setup 与 Hold 的计算方向](https://docs.amd.com/r/2023.1-English/ug1388-acap-system-integration-validation-methodology/Reviewing-Timing-Slack)

#### 2.5 两条命令都是正数，凭什么两边都吃亏？

上面那两行命令，`0.30` 和 `0.05` 都是正的。可 Setup 要更早、Hold 要更晚，方向明明相反，为什么不用写个负号？因为这条命令回答的不是“往哪边挪”，而是“可能差多少”。

**借一件家常事想清楚。** 约朋友 7:00 到你家，你要做两件事：擦桌子必须在朋友进门**之前**完成；收盘子必须等朋友坐下**之后**才动。

- 朋友可能 **6:55** 就到。擦桌子就不能按 7:00 排，得按 6:55 排，**准备时间被压缩 5 分钟**。这就是 Setup。
- 朋友也可能 **7:05** 才到。收盘子就得守到 7:05，**等待时间被拉长 5 分钟**。这就是 Hold。

同一个“不守时”，在 Setup 里是提前、在 Hold 里是推后，可你的处境都是变紧。所以你只需要报一个“可能差多少”，方向由工具按检查类型自己放。

:::fig sdc-uncertainty-direction.svg | 左格 Setup 看“必须提前做完”，右格 Hold 看“必须多等一会”。两条命令写的都是同一件事：对方可能差多少，不是往哪边偏移。
:::

**周期没有变。** 这一点最容易理解错：`T` 一天到晚都是 20 ns，一秒没少。少的是**你实际能用的那一段**。说“有效周期变成 19.7 ns”只是方便说法，寄存器看到的周期仍是 20 ns，缩水的是留给数据走完的时间。

**两个来源性质不同，处理方式也不同。**

| 来源 | 大白话 | 性质 | 能不能治 |
|---|---|---|---|
| Jitter 抖动 | 这只表**自己**就不准，这一拍快一点、下一拍慢一点 | 随机 | 治不了，只能留余量 |
| Skew ＋ 系统偏差 | **两只表之间**的固定误差，一个在城南一个在城北 | 确定 | 能量、能测，建树后看报告 |

分清这点才有用：抖动既不能通过改布局消掉，也不能靠建树压倒，永远只能预留；偏斜是确定的，建完树在报告里直接量得出来，那时就不该再在预算里重复估一遍。至于建树后到底留哪些，见下一小节。

#### 2.6 建树以后还要不要留 300 ps？

先查原预算由什么组成。在理想时钟下可能替尚未建好的树估一笔偏斜。切换到传播时钟后，时钟支路的到达差已经进入报告。保留哪些分量由项目签核方法决定，不能整项清零。去[第 28 课对账练习](/lesson/03-57-innovus-lesson26/#concept)试算一次。不同模式和时钟对可能有不同预算，示例数值不作为工艺标准。

**下面切换到独立的 2 ns 例子。** 只讨论时序例外如何改变检查边沿。

#### 2.7 一条慢路径，可以直接给它两拍吗？

在波形上先圈出第 0、1、2 拍。假设时钟周期 2 ns，第 0 拍送出一个结果。如果第 1 拍下游就要使用它，这条路径现在就要满足单周期要求。改 SDC 不会让接收寄存器自动停一拍。若协议和 RTL 已保证源在中间一拍保持有效，接收端只在第 2 拍接收，才有依据讨论两周期 Setup。

:::placecase edges
同钟同沿，发射边沿固定在 0 ns。单周期 Setup 看 2 ns，改成两周期后看 4 ns。要保留原同沿 Hold，需要核对配对设置。
:::

**容易抄错的地方。** 重复写两次 Setup 2，不能恢复原同沿 Hold。若使用通配符，还要先展开名单，逐条确认使能关系。

| 同时钟、同上升沿示例 | Setup 检查 | Hold 检查 | 要求的功能证据 |
|---|---|---|---|
| 每拍接收 | 0 → 2 ns | 0 → 0 ns | 默认单周期 |
| 只设 Setup 2 | 0 → 4 ns | 常见默认关系变为 0 → 2 ns | 先核对最小延时报告是否意外收紧 |
| Setup 2 配 Hold 1 | 0 → 4 ns | 0 → 0 ns | 只在第 0、2、4 拍等使能，中间一拍不采该结果 |
| Setup 3 配 Hold 2 | 0 → 6 ns | 0 → 0 ns | 原例在第 0、3、6 拍更新和接收，中间两拍不采该结果 |

边沿间隔不是净数据预算，还要考虑时钟到达、CK→Q、库要求和不确定度。这里的 N 与 N−1 配对仅针对同钟同沿、要恢复原同沿 Hold 的例子。工具也可能平移发射和捕获沿来显示等价关系。不同频率、相位、边沿或 `-start`、`-end` 条件需要重新推导。[AMD UG903 多周期边沿说明](https://docs.amd.com/r/en-US/ug903-vivado-using-constraints/set_multicycle_path-Syntax)

**先选唯一的一对对象。** 下面是常见 SDC 形式，假设项目确认了各只有一个匹配的简单寄存器。实际工程要按本版命令帮助确认对象类型和目标约束模式。两条改约束的命令默认注释，审查通过后才能成对试验。

```tcl
# 先只选出这一对寄存器，确认它们确实是一拍功能关系。
set src [get_cells {u_ctrl/launch_reg}] ;# 用已经确认发射使能的源寄存器替换。
set dst [get_cells {u_ctrl/capture_reg}] ;# 换成只隔拍接收该结果的目的寄存器。
if {[sizeof_collection $src] != 1 || [sizeof_collection $dst] != 1} {error "需要唯一的起点和终点"} ;# 范围不明就停止。
puts [list [get_object_name $src] [get_object_name $dst]] ;# 记录所选实例，逐个核对功能。
# set_multicycle_path 2 -setup -from $src -to $dst ;# 只对已批准的两拍功能关系设置建立检查。
# set_multicycle_path 1 -hold -from $src -to $dst ;# 本例将保持检查配回原同沿。
```

**实操怎么收尾？** 先保存原报告，再用同一模式、同一视图和同一对端点对比 Setup 与 Hold 的全时钟路径。核对实际边沿、例外命中对象、原本应单周期的相邻位、其他模式的覆盖和未约束路径。若 RTL、波形、验证结果或设计负责人不能确认中间那拍不会用数据，保留单周期检查。

#### 2.8 Multi-cycle 和 False Path 有什么不同？

- **多周期路径仍要算。** 数据会被接收，功能规定它可以晚几拍到。所以需要说明究竟在哪一拍采样。
- **False Path 在指定范围内排除时序检查。** 例如某功能模式下，互斥选择条件保证这条组合路径不可能被激活。先检查模式约束能否准确表达，再讨论是否需要例外。切换到测试模式可能重新有效。
- **慢、难修、跨时钟都不能单独证明路径为假。** 异步跨域还要审查 CDC 结构、同步器、握手和必要的物理约束。错误地扩大例外范围会让真实问题从报告里消失。

面试时可以这样答：“我先问下一拍会不会用。如果要用，我回到数据路径和时钟路径找原因。如果隔拍才用，我拿使能波形确认采样关系，再检查 Setup 和 Hold 的实际边沿。只有证明这条路径在指定模式下无需做相应检查，我才申请例外。” [AMD UG903 时序例外分类](https://docs.amd.com/r/2026.1-English/ug903-vivado-using-constraints/About-Timing-Exceptions)

### 三、主时钟、派生时钟和虚拟时钟，怎么选？

| 问题 | 用什么 | 本课示例 |
|---|---|---|
| 设计内从哪里开始跟踪这个基础时钟？ | Primary Clock，主时钟 | `create_clock` 绑定 SCLK 端口 |
| 这个时钟从已有的时钟变换而来吗？ | Generated Clock，派生时钟 | 分频器的 Q 驱动下游 CK，用 `create_generated_clock` 保留边沿关系 |
| 只需一个设计边界外的计时参考吗？ | Virtual Clock，虚拟时钟 | `create_clock` 不挂任何端口或引脚，供 I/O 约束引用 |

#### 3.1 分频器的 CK 和 Q 为什么要分开看？

二分频电路每收到一个有效沿，Q 翻转一次。要经历两次翻转才得到下一个同向沿。若 clk_sys 周期为 2 ns，clk_div2 就是 4 ns。分频器的 CK 接收上游时钟，它的 Q 又可能成为下游时钟源。只写一个独立的 4 ns 主时钟，可能丢失与原时钟的关系。普通门控放行或阻断时钟脉冲，不等于固定二分频。

:::fig stage3-l18-2.png | 沿上游 CK 找到分频触发器，再从 Q 追到下游寄存器。核对生成点和父时钟，避免误算跨域路径。
:::

完整的二分频写法和多源时钟选择放在[第 27 课的双波形练习](/lesson/03-56-innovus-lesson25/#concept)。

#### 3.2 一只没有引脚、也永远不会被建树的时钟

上一小节的分频时钟有真实引脚（`UFO/Q`），有真实的线，CTS 会为它插缓冲器。现在换一种情况：**你要用的那只时钟，根本不在你手里。**

具体场景：周一早上接到接口任务，你的芯片要从另一家公司的芯片收数据。对方按**他们板子上的晶振**发数据，你的芯片里连它一根线都没有。可你要算“这条接口来得及吗”，算式里必须出现一个时刻，而那个时刻是**按对方的钟**定义的。

按对方的钟，问题就来了：这只钟的名字在你的网表里查不到，`get_ports`、`get_pins` 都返回空。不能绑到任何对象上的时钟，怎么写？

答案是可以凭空写一只，只给规格、不给对象：

```tcl
# 虚拟时钟只写周期和波形，行尾不绑任何端口或引脚。
create_clock -name VCLK -period 10 -waveform {0 5} ;# 行尾没有任何对象，这就是虚拟时钟。
```

**盯住行尾。** 前面几节的 `create_clock` 后面都跟着 `[get_ports CLK]`，意思是“这只钟从 CLK 这个引脚进来”。这一行什么都没跟，因为**没地方可跟**。这就是 virtual clock（虚拟时钟）——只存在于约束文件里的一只钟。

:::fig sdc-clock-virtual.svg | 左右两条波形画法一样，地位完全不同。左边那只 CTS 要建树、占面积、耗电；右边那只只有一行约束，没有任何物理实现。
:::

**三个直接后果，都由“没有对象”这一件事推出来。**

| 会发生什么 | 为什么 |
|---|---|
| 不会建时钟树 | CTS 建的是“到接收脚的路径”。虚拟时钟一个接收脚都没有，工具直接跳过 |
| 不占面积、不耗电、没有延迟 | 它不是信号，只是一行记录，物理上不存在 |
| 但可以被引用 | `set_input_delay -clock VCLK` 靠它确定“按哪只钟计时” |

**它到底是给谁用的？** 只给两件事用：一是接口约束（输入输出延迟要有个参考钟），二是那些“只需要检查、不需要物理实现”的场景。所以它更像一张**登记表**：记下“外部世界按 10 ns 一节拍发数据”，用来算账，不参与施工。

:::term Virtual Clock | 虚拟时钟
`create_clock` 不绑定任何端口或引脚时创建的时钟，用来代表设计之外的参考时钟。它没有物理时钟网络，因此 CTS 不为它建树、不占面积、不引入延迟，只在时序计算（尤其是输入输出延迟）里充当参考。
:::

**和派生时钟别混。** 两者都“不是从端口直接进来”，但一个是真、一个是纸：

| | 主时钟 | 派生时钟 | 虚拟时钟 |
|---|---|---|---|
| 芯片里有线吗 | 有 | 有（分频器输出） | **没有** |
| CTS 会建树吗 | 会 | 会 | **不会** |
| 靠什么识别 | `[get_ports …]` | `[get_pins …/Q]` | 行尾什么都没有 |

#### 3.3 片外芯片的时钟，在自己网表里找不到怎么办？

假设外部寄存器送数据到 DIN，片内寄存器用 CORE_CLK 接收。我们只拿到了芯片内部网表，却知道外部器件在什么时刻发数据。此时可以用 **VCLK** 代表外部参考。STA 能用它量时间，布局里找不到 VCLK 的 CK 接收脚，CTS 也不会为它插缓冲器。

:::querylab sdcio
输入由片外参考 VCLK 发射，片内 CORE_CLK 接收。输出由 CORE_CLK 发射，外部参考 VCLK 捕获。虚线是参考关系，不是芯片内部连线。
:::

这里单独用一个 **10 ns 同步接口**。假设两侧约定同频同相、时钟板级相对偏差为零，数据在上升沿传输，忽略额外延迟项。真实工程需要依接口规范建模，两个时钟周期相同不能证明它们同步。若外部接口与内部时钟没有固定关系，要先确认 CDC 方案，不能靠创建虚拟时钟建立物理同步。

```tcl
# 片内主时钟绑真实端口，片外参考用虚拟时钟（不绑端口）
create_clock -name CORE_CLK -period 10 -waveform {0 5} [get_ports CLK] ;# 片内主时钟有真实的输入端口 CLK。
create_clock -name VCLK -period 10 -waveform {0 5} ;# 外部参考不指定源对象，不需要创建名为 VCLK 的物理端口。
set_input_delay -clock [get_clocks VCLK] -max 2.00 [get_ports DIN] ;# 片外最慢数据在参考沿后 2.00 ns 到达输入口。
set_input_delay -clock [get_clocks VCLK] -min 0.40 [get_ports DIN] ;# 最快数据在参考沿后 0.40 ns 到达，供保持分析。
set_output_delay -clock [get_clocks VCLK] -max 1.20 [get_ports DOUT] ;# 给片外走线和接收器建立时间预留 1.20 ns。
set_output_delay -clock [get_clocks VCLK] -min -0.10 [get_ports DOUT] ;# 此例外部保持要求比最短板线延迟多 0.10 ns。
```

#### 3.4 把接口数字从规格书算回来

| 看哪个边界 | 已知条件，单位 ns | 对应约束 |
|---|---|---|
| DIN 最晚到达 | 外部最慢 CK→Q 1.40 ＋ 最长板线延迟 0.60 | 输入 max ＝ 2.00 |
| DIN 最早变化 | 外部最快 CK→Q 0.25 ＋ 最短板线延迟 0.15 | 输入 min ＝ 0.40 |
| DOUT 最晚可送 | 最长板线延迟 0.70 ＋ 外部 Setup 0.50 | 输出 max ＝ 1.20 |
| DOUT 最早可变 | 最短板线延迟 0.15 − 外部 Hold 0.25 | 输出 min ＝ −0.10 |

**负数怎么理解？** 片外接收器在 0 ns 采样后，要到 0.25 ns 才允许新数据到达。最快的线只帮忙拖了 0.15 ns，所以 DOUT 至少要等到 0.10 ns 才能变。下一拍在 10 ns 捕获，DOUT 最迟要在 10 − 1.20 ＝ 8.80 ns 稳定。负号来自约束的记法，物理走线仍有正延迟。[虚拟时钟参考](https://docs.amd.com/r/en-US/ug1387-acap-hardware-ip-platform-dev-methodology/Using-a-Virtual-Clock) · [输出延迟的计算](https://docs.amd.com/r/en-US/ug1387-acap-hardware-ip-platform-dev-methodology/Defining-Output-Delays)

### 四、SDC 时钟约束检查实战

**跟做提示**　在时钟定义中圈出名字、周期、波形和绑定对象。对分频时钟沿源头追到主钟，对没有绑定引脚的虚拟时钟去找引用它的输入输出延迟。最后在报告中核对边沿。

#### 实操 · 用三份结果复核接口

在独立练习副本里加载上面的 10 ns 接口例子。先确认设计确有对应端口、DIN 后有接收寄存器、DOUT 前有发射寄存器，且对应视图已经激活。真实工程应换成实际端口和库单位。以下是常见 Innovus Legacy 查询写法，先用本机帮助核实选项。

```tcl
# 先确认时钟定义，再分别看输入和输出的时序路径
report_clocks ;# 查 CORE_CLK 与 VCLK 的周期和波形，确认只有前者绑定 CLK。
report_timing -from [get_ports DIN] -check_type setup -path_type full_clock -max_paths 1 ;# 找输入建立路径，核对外部参考和 2.00 ns 的最晚输入。
report_timing -to [get_ports DOUT] -check_type hold -path_type full_clock -max_paths 1 ;# 找输出保持路径，核对外部参考与最早允许变化的时刻。
```

把另外两个方向也查完。输入切到 Hold，找 0.40 ns 的最早输入。输出切到 Setup，查下一捕获沿和 1.20 ns 的外部预算。报告可能把输出约束转成要求时间并显示相反的算术符号，先看运算方向。若没有路径，按端口匹配、活动视图、时钟传播和路径例外依次排查。没有报告不能算通过。

#### 4.1 对照时钟报告的字段

| 报告字段 | 需要确认 |
|---|---|
| Clock Name | 时钟名称是否正确 |
| Source | 时钟源是否正确 |
| Period | 周期是否正确 |
| Lead / Trail | 上升沿和下降沿是否正确 |
| Generated | 是否为派生时钟 |
| Propagated | 当前是否处于传播时钟模式 |

#### 4.2 检查时钟定义和异常

```tcl
# 检查时钟相关约束问题
# 检查时钟、约束和时序覆盖率。
check_timing -type clocks -verbose
```

该命令用于检查时钟相关问题，具体支持的检查类型和选项需要以 Innovus 20.10 本机帮助为准。重点关注：

- 是否有未定义的主时钟。
- 是否有缺少 Master Clock 的 Generated Clock。
- 是否有错误的时钟源。
- 是否有意外的 Propagated Clock。
- 是否存在没有解释的 Clock Crossing。
- 是否存在不合理的 Clock Latency。

#### 4.3 检查时钟传播模式

```tcl
# 查看当前时钟传播模式
# 读回当前时序分析模式。
getAnalysisMode -clockPropagation
```

**不要盲目修改** CTS 前通常应保持项目要求的 Ideal Clock 分析模式。不要为了消除某个时钟警告，直接对全部时钟执行 set_propagated_clock。

#### 4.4 Clock MUX 与多模式时钟

假设芯片有两个时钟：clk_func 功能时钟；clk_scan 扫描测试时钟。两者通过 MUX 选择。

```tcl
# 功能模式示例
# 固定模式信号取值以定义该分析场景。
set_case_analysis 0 [get_ports scan_mode]
# 扫描模式示例
# 固定模式信号取值以定义该分析场景。
set_case_analysis 1 [get_ports scan_mode]
```

实际 scan_mode 端口名称、MUX 结构和 Case Analysis 必须根据网表和测试模式确定，不能直接照抄。

**术语复习** MMMC 第 2 课已首次定义；本课站在 CTS 前置检查的角度，重点确认它为时钟树综合准备好了哪些场景。

:::term MMMC | Multi-Mode Multi-Corner
一套配置机制，让同一个设计在**多个场景**下同时分析：不同工艺角（SS/TT/FF）、不同电压、不同温度、不同工作模式（功能/扫描/低功耗）。每个组合叫一个 view，一个 view 绑定一套 lib 和 sdc。
:::

:::term Analysis View | 分析视图
MMMC 里的一个具体场景（比如 `ss_125c_func` = 慢角 + 高温 + 功能模式）。CTS 必须在所有相关 view 下都平衡好，不能只在一个 view 下调好就交。
:::

### 五、MMMC：CTS 为什么需要多模式多角分析？

MMMC 是 Multi-Mode Multi-Corner。它解决同一个设计有多种工作模式，并且需要在多个工艺、电压、温度和互连条件下分析的问题。

:::fig stage3-l18-3.png | 图 3：Constraint Mode、Delay Corner 与 Analysis View 的关系示意图。
:::

| 对象 | 作用 |
|---|---|
| Library Set | 指定时序库 |
| Constraint Mode | 指定 SDC 约束文件 |
| Delay Corner | 指定时序库和 RC Corner 的组合 |
| Analysis View | 将 Constraint Mode 与 Delay Corner 组合成分析视图 |

#### 5.1 MMMC 视图示例

| Analysis View | 约束模式 | 延迟角 |
|---|---|---|
| func_setup | func_mode | slow_rcmax |
| func_hold | func_mode | fast_rcmin |
| scan_setup | scan_mode | slow_rcmax |
| scan_hold | scan_mode | fast_rcmin |

#### 5.2 MMMC Tcl 结构示例

下面是教学模板，库文件路径和 Corner 名称需要替换为项目实际配置。

```tcl
# 1. 创建 Library Set
# 将指定 Liberty 文件放入同一个时序库组。
create_library_set -name lib_slow -timing {<SLOW_LIB_FILES>}
# 将指定 Liberty 文件放入同一个时序库组。
create_library_set -name lib_fast -timing {<FAST_LIB_FILES>}
# 2. 创建 Constraint Mode
# 第 1 行　用一组 SDC 构建时序约束模式。
# 第 2 行　指定约束模式所使用的 SDC 文件。
create_constraint_mode -name func_mode \
    -sdc_files {functional.sdc}
# 3. 创建 RC Corner
# 第 1 行　定义当前分析使用的寄生提取条件。
# 第 2 行　指定该 RC 角的电容表。
create_rc_corner -name rc_worst \
    -cap_table {<RCMAX_CAP_TABLE>}
# 第 1 行　定义当前分析使用的寄生提取条件。
# 第 2 行　指定该 RC 角的电容表。
create_rc_corner -name rc_best \
    -cap_table {<RCMIN_CAP_TABLE>}
# 4. 创建 Delay Corner
# 第 1 行　关联时序库与寄生角，定义延迟计算条件。
# 第 2 行　为时序计算提供对应的时序库组；选择寄生提取条件。
create_delay_corner -name dc_setup \
    -library_set lib_slow -rc_corner rc_worst
# 第 1 行　关联时序库与寄生角，定义延迟计算条件。
# 第 2 行　为时序计算提供对应的时序库组；选择寄生提取条件。
create_delay_corner -name dc_hold \
    -library_set lib_fast -rc_corner rc_best
# 5. 创建 Analysis View
# 第 1 行　将约束模式与延迟角关联成分析视图。
# 第 2 行　指定关联的时序约束模式；指定延迟计算使用的角。
create_analysis_view -name func_setup \
    -constraint_mode func_mode -delay_corner dc_setup
# 第 1 行　将约束模式与延迟角关联成分析视图。
# 第 2 行　指定关联的时序约束模式；指定延迟计算使用的角。
create_analysis_view -name func_hold \
    -constraint_mode func_mode -delay_corner dc_hold
# 6. 激活 Setup / Hold View
# 分别指定启用的 Setup 和 Hold 分析视图。
set_analysis_view -setup {func_setup} -hold {func_hold}
```

**Corner 提醒** 以上 Corner 组合只是教学示例。正式项目应使用经过确认的 Library、Operating Condition、RC Corner 和 derate 配置。

#### 5.3 CTS 应该使用多少个 View？

| 阶段 / 目标 | View 覆盖建议 |
|---|---|
| Early CTS | 可以先用有限的 Setup View 做可行性评估 |
| 稳健时钟树实现 | 需要足够的 RC Corner 检查 DRV |
| Setup 优化 | 使用主要 Setup View |
| Hold 修复 | 需要主要 Hold View |
| 最终 DRV 检查 | 根据项目要求覆盖必要 Corner |

Cadence 建议根据设计成熟度确定活动 View，正式实现通常需要覆盖多个 Setup 和 Hold 条件。

### 六、Clock Sink 识别：哪些 Pin 需要 CTS？

Clock Sink 是时钟树需要到达的终端时钟 Pin。常见对象包括 DFF 的 CK Pin、Latch 的 CLK Pin、SRAM / ROM 的 Clock Pin，以及特殊时钟结构中的其他时钟端点。

#### 6.1 普通触发器

```text
clk_sys
   |
   +---- u_reg0/CK
   |
   +---- u_reg1/CK
   |
   +---- u_reg2/CK
```

普通触发器的 Clock Pin 通常由 CCOpt 自动识别。

#### 6.2 分频器

如果一个触发器既接收主时钟，又通过 Q 输出产生派生时钟，就必须正确识别输入和输出之间的时钟关系。否则可能导致分频器被错误识别为普通 Sink、时钟树在错误位置停止或生成的时钟树结构不符合预期。

#### 6.3 先区分追踪、驱动和平衡

从图里的时钟端口出发，走到一个模块入口 P。工具要分别决定三件事。还要向下找接收脚吗？到 P 的线需要按时钟网修复转换时间等问题吗？P 本身要不要和其他点对齐？这三件事可以有不同答案。

:::querylab ctsboundary
Stop 送到 P 并默认参与平衡。Ignore 仍送到 P，但不为它平衡。Exclude 将 P 排除出时钟树图。Through 继续追到下游。Min 希望 P 尽早收到时钟。
:::

| sink_type | 到这里怎么办 | 还要核对什么 |
|---|---|---|
| `auto` | 默认由 CCOpt 根据电路、时序弧和约束推导 | 先看工具实际推导的边界，通常从这里开始 |
| `stop` | 到此停止，处理时钟驱动，默认作为平衡端点 | 若是 IP 边界，确认内部时钟由谁继续处理 |
| `ignore` | 到此停止，仍按时钟负载处理电气问题，跳过本点延迟平衡 | 本点是否真的不要求与其他点对齐？ |
| `exclude` | 从时钟树图排除，不以它为时钟驱动修复或平衡目标 | 物理连接和负载可能仍在，共用网上还要查驱动与数据电气规则 |
| `through` | 经过合法时钟弧继续向下追踪 | 本点按中间节点理解，核对下游实际被哪些组接收 |
| `min` | 以尽可能小的插入延迟为目标 | 与单纯忽略平衡有区别。检查版本支持、实际到达及对相邻路径的影响 |

以上是本课对时钟树图的简化说明。实际平衡还受各模式和 Skew Group 的成员、例外影响。切换按钮时看灰色线段，它们表示这次不再追踪的部分，网表连线仍存在。[Innovus 19.11 的 sink_type 属性](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1456)

#### 6.4 查看 Clock Sink

```tcl
# 创建 Clock Tree Specification 后
# 查询已存在的 CCOpt 时钟树。
get_ccopt_clock_trees *
# 读取匹配时钟树的 Sink 清单。
get_ccopt_clock_tree_sinks
# 查询当前设计的 Skew Group 对象。
get_ccopt_skew_groups *
```

#### 6.5 先确认对象，再考虑例外

如果某个 MUX 输入只在功能模式下闲置，扫描模式却要用它，不能直接把输入全局设成 `ignore`。先查模式约束与自动生成的时钟图，再到[第 27 课的实操](/lesson/03-56-innovus-lesson25/#practice)核对引脚、穿透和分组。影响追踪的属性要在相应 Spec 提取前准备，已有 Spec 的工程要按流程重新提取并核对差异。

### 七、CTS Buffer / Inverter 单元选择

CTS 不是任意找一个 BUF 或 INV 就可以使用。必须从 40nm PDK 的 Liberty 和 LEF 中筛选符合时钟树要求的单元。

| 单元类别 | CCOpt 属性 | 作用 |
|---|---|---|
| Clock Buffer | buffer_cells | 时钟缓冲和驱动 |
| Clock Inverter | inverter_cells | 时钟反相及驱动 |
| Clock Gating Cell | clock_gating_cells | 时钟门控结构 |
| Delay Cell | delay_cells | 特定时钟延迟调整场景 |

#### 四类时钟单元，先用波形认清分工

:::querylab ctscells
BUF 同相传递，单级 INV 翻转极性，两级恢复。低电平锁存型 ICG 依据锁住的使能放行完整脉冲。MUX 在选择稳定时转发一路输入时钟。
:::

| 单元 | 常见引脚示例 | 沿着波形看什么 |
|---|---|---|
| Clock Buffer | A/I → Y/Z | 输出逻辑极性不变。把长线分段或隔离大负载，改善 Slew，也会增加自身延迟 |
| Clock Inverter | A/I → Y/Z 或 ZN | 上升变下降，再反一次恢复。必须检查整条枝路最终的有效沿 |
| ICG 门控单元 | CK、EN、可选 TE → GCLK | 决定哪些完整时钟脉冲能通过。测试使能可能使功能 EN 失去控制作用 |
| Clock MUX | I0、I1、S → Y | 决定送哪一路时钟。稳定选择功能钟或扫描钟，与运行中安全切换是两个检查 |

**Buffer 还是一对 INV？** 假设一根长线中部有可用位置，两级反相器分开放，能让每一级只带一段线。若两级都挤在起点，后面仍有一整段长线。能否节省面积、功耗和延迟，要在相同负载和工艺角下比较库表与实际布线。不要为下降沿寄存器随手加一级 INV，这可能改掉设计要求的采样沿。

**波形怎么验？** 同一个脉冲经过某级，上升沿延迟 60 ps，下降沿延迟 40 ps，原本高电平 500 ps 就剩 500 ＋ 40 − 60 ＝ 480 ps。周期若仍为 1 ns，占空比变为 48%。若该接收脚最小高脉宽是 490 ps，就差 10 ps。低脉宽也要单独查。即便 Slew 合格，脉宽也可能违例。

#### 7.1 看懂单元名，再决定换什么

同一个时钟分支出现慢边沿，工程师提议把 X2 换成 X4，另一个人提议把 RVT 换成 LVT。这两个建议改的是不同属性。

| 对照项 | 实际在选什么 | 换完重点检查 |
|---|---|---|
| Signal Buffer / Clock Buffer | 普通信号或时钟用途。时钟每拍都翻转，尤其要看上升与下降的延迟差 | 两种边沿的 Slew、占空比、最小脉宽和允许使用的单元清单 |
| D1、D2、D4 或 X1、X2、X4 … X20 | 同库同系列的标称驱动档位，较大的档位通常更能带负载 | 本级输出可能变快，上一级要带的输入电容、总面积和功耗可能增加 |
| LVT、RVT、HVT 等 | 晶体管阈值电压 Vt 的不同版本 | 同类同档比较，较低 Vt 通常更快、漏电更高。还要复核快角 Hold |
| VDD | 电源域实际供电电压 | 由电源方案、工作条件和库支持决定，不能从 X4 或 LVT 推算 |

ELVT、ULVT、ULVTLL、LVTLL 等是部分库的命名。LL 的含义和不同系列的先后关系查该库手册。不能把所有后缀排成一张通用速度表。X4 也不代表传播时间恰是 X1 的四分之一。[Synopsys 对低阈值与漏电的说明](https://www.synopsys.com/articles/power-gating.html)

**时钟缓冲器可以送扫描时钟吗？** 普通组合缓冲器没有存储位，通常不作为扫描寄存器串进扫描链。它仍可能传递扫描时钟。具体能否使用要查项目的候选清单、测试模式、门控旁路以及测试时钟的约束。

**跟做一次换档判断。** 固定同一个 PVT、输入 Slew 和输出负载，在 Liberty 表中比较同系列两档的上升和下降延迟、输出转换时间及输入电容。若 X4 让末端达标，却让上一级超出最大电容，就要重查负载分配。最后对比整条支路和邻近分支的偏斜、功耗及面积。

:::fig stage3-l18-5.png | 图 5：CTS 单元从候选列表到 CCOpt Filtering 的筛选流程。
:::

#### 读懂库名和 leon 脚本里的禁用清单

看到 `fast_vdd1v2_hvt/CLKBUFX6HVT`，先按斜杠区分库名和单元名。前半段暗示快角、1.2 V 和高阈值库，实际工作条件查当前 Liberty。后半段的 CLKBUF 表示时钟缓冲器，X6 是该系列驱动档，HVT 是高阈值版本。碰到 `INV_X1P7M_A12TL_C35`，先确认它是反相器，剩余字段按该库命名表解析。不能把 X1P7 当作 X2，也不能见到任意一个 L 就断言是 LVT。

下面保留 leon 脚本的匹配方式用于阅读。改变候选范围的命令默认注释，先列出会命中的库单元，按项目许可在练习副本试验。

```tcl
# setDontUse *X1 true ;# 排除名字以 X1 结尾的匹配项，可能连数据单元一起影响，并不覆盖后缀为 X1HVT 的名字。
# setDontUse *X20 true ;# 排除以 X20 结尾的匹配项，先确认重负载长线还有其他可用驱动。
# setDontUse *DLY* true ;# 按名称匹配含 DLY 的单元，核对后续 Hold 和 ECO 阶段的使用策略。
```

| 为什么项目会限制它 | 过度限制会怎样 |
|---|---|
| X1 在重负载下可能边沿过慢 | 轻载末端用小单元可能更省面积和功耗，禁掉后工具可能被迫放大 |
| X20 输入电容大，可能拖慢前级。快速翻转与大电流还要看串扰、EM 和 IR | 极长或重负载主干可能需要强驱动，先看实际 Slew、负载与电源条件 |
| DLY 用来增加延迟，常留给 Hold 或 ECO。延迟仍随 PVT、输入边沿和负载变化 | 一直禁用可能减少后期修复选择。注释原命令不会自动解除数据库已有设置 |

**查两份名单。** 通用的 dont-use 清单和 CCOpt 显式指定的候选可能有不同优先级。有些专用属性会覆盖通用限制。对照当前属性、单元过滤报告和预检中真正可用的驱动，再查建树后用到了什么。不要把这三条通配规则当作每个项目都要执行的步骤。[Innovus 19.11 专用候选属性示例](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1468)

#### 7.2 配置前核实库名称

以下是两份候选清单的写法示例。真实库名、电源域和可用工作角核实后再选择。只允许 Buffer 的方案不需要再启用反相器。

```tcl
# set_ccopt_property buffer_cells {CLKBUF_X2 CLKBUF_X4 CLKBUF_X8} ;# 按审批清单填写时钟缓冲器，名称需与加载的库匹配。
# set_ccopt_property inverter_cells {CLKINV_X2 CLKINV_X4} ;# 若项目允许反相器，另核实 use_inverters 和最终极性。
```

#### 7.3 查询候选清单，再看谁被过滤

```tcl
# 回读配置，确认清单里都是库里真实存在的单元名
get_ccopt_property buffer_cells ;# 回读配置的缓冲器清单，和库中的完整名称核对。
get_ccopt_property inverter_cells ;# 查反相器候选，别把列入候选当成已经使用。
get_ccopt_property clock_gating_cells ;# 查门控候选，下一节再核对测试与电源条件。
```

#### 7.4 为什么清单里有名字，预检却没有可用驱动？

在新的练习目录中输出报告，保留原版结果便于比较。参数名按当前工具帮助核对。

```tcl
# 建报告目录，再查哪些单元没通过 CTS 候选筛选
file mkdir reports ;# 在当前练习目录中准备报告子目录。
report_ccopt_cell_filtering_reasons -cell_type buffer -file reports/cts_buffer_filter.rpt ;# 看哪些 BUF 未通过候选筛选。
report_ccopt_cell_filtering_reasons -cell_type inverter -file reports/cts_inverter_filter.rpt ;# 核实 INV 是否被库或物理条件过滤。
report_ccopt_cell_filtering_reasons -cell_type clock_gate -file reports/cts_clock_gate_filter.rpt ;# 找出没有资格参与优化的 ICG。
```

| 过滤原因 | 说明 |
|---|---|
| Unbalanced Rise/Fall | 上升和下降延迟不平衡 |
| Too Tall | 单元高度超过允许范围 |
| Wrong Power Context | 电源域不匹配 |
| Not Available in All Views | 某些分析视图没有对应库 |
| Weak Max Cap | 驱动电容能力不足 |
| Library Trimming | 库优化时被移除 |
| Library Mismatch | LEF / Liberty 数据不匹配 |

**实际工程建议** 不要只看 set_ccopt_property 有没有成功执行。一定要检查最终有多少候选单元真正通过 CCOpt 的筛选。

### 八、Clock Gating Cell：时钟门控单元检查

Clock Gating 是低功耗设计中的重要技术。它通过控制时钟是否传递到某个模块，减少模块不需要工作时的时钟翻转。

:::fig stage3-l18-6.png | 图 6：ICG 控制时钟是否传递到下游模块的结构示意图。
:::

#### 8.1 CTS 为什么需要知道 Clock Gate？

Clock Gate 不只是一个普通逻辑单元。它具有时钟输入 Pin、Enable 输入 Pin、门控后的时钟输出 Pin 和特定的时序检查要求。CTS 需要正确识别门控结构，才能正确建立上下游时钟关系。

#### 8.2 配置 Clock Gating Cell

```tcl
# set_ccopt_property clock_gating_cells {ICG_X1 ICG_X2 ICG_X4} ;# 用项目准许的门控单元名替换，再按实际流程启用并重新核对过滤结果。
```

#### 8.3 检查 Clock Gate

打开上节的 `reports/cts_clock_gate_filter.rpt`，挑一只候选门控单元，逐项确认下面的条件。

- 是否存在合法的 Clock Gating Cell。
- 是否有正确的 Liberty 时序弧。
- 是否具备项目要求的 Test Enable 结构。
- 是否满足电源域要求。
- 是否在所有必要 MMMC View 中可用。

**门控单元提醒** 不是所有带有 CLK、EN 引脚的逻辑单元都能当作合法 ICG 使用。

### 九、CCOpt 配置检查：正式 CTS 前最后一步

完成 SDC、MMMC、Clock Sink、Buffer / Inverter 和 Clock Gating Cell 检查后，开始生成 CCOpt Clock Tree Specification。

:::fig stage3-l18-7.png | 图 7：CTS Preflight 配置顺序。
:::

#### 9.1 设置 CTS 最大转换时间

```tcl
# 教学示例，不代表项目推荐值
# 设置时钟过渡时间目标，并回读实际属性。
set_ccopt_property target_max_trans 100ps
```

#### 9.2 设置 Skew Target

```tcl
# 教学示例，不代表项目推荐值
# 设置当前范围的目标时钟偏斜，数值按项目时间单位解释。
set_ccopt_property target_skew 50ps
```

这两个数值不能直接照搬，必须结合时钟周期、目标频率、工艺库、Clock Buffer 能力、RC Corner 和项目 CTS 规范。

**模式提醒** ccopt_design 和 ccopt_design -cts 的优化模式有所不同，target_skew 的使用也要结合当前模式和 Skew Group 配置判断。

#### 9.3 生成 Clock Tree Specification

```tcl
# 生成 CCOpt Clock Tree Specification
# 第 1 行　按当前时钟和属性生成 CCOpt 时钟树规范。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
create_ccopt_clock_tree_spec \
    -file reports/ccopt_spec.tcl
```

如果使用 -file 输出 Tcl Spec，按照对应流程将其加载一次：

```tcl
# 把之前生成并人工检查过的 spec 读回来
# 在当前 Tcl 会话加载并执行指定脚本。
source reports/ccopt_spec.tcl
```

**注意** 生成 Spec 和执行 Spec 是两个不同动作。不要反复 source 同一个已经加载的 Spec。

#### 9.4 检查生成了哪些 Clock Tree

```tcl
# 查看所有 Clock Tree
# 查询已存在的 CCOpt 时钟树。
get_ccopt_clock_trees *
# 查看所有 Skew Groups
# 查询当前设计的 Skew Group 对象。
get_ccopt_skew_groups *
# 查看 Clock Tree Sinks
# 读取匹配时钟树的 Sink 清单。
get_ccopt_clock_tree_sinks
```

| 检查内容 | 预期结果 |
|---|---|
| Clock Tree | 计划中的每个时钟都有对应树 |
| Generated Clock Tree | 分频时钟关系正确 |
| Skew Group | 每个模式下的平衡分组正确 |
| Sink 数量 | 与设计 Clock Plan 相符 |
| Ignore Pin | 每个例外都有明确理由 |
| Clock Gate | 上下游时钟关系正确 |

### 十、Innovus 20.10 GUI：实际界面操作

:::fig stage3-l18-8.png | 图 8：用户提供的真实 Innovus 20.10 主界面，标注 Clock、Timing 和 Verify 菜单。原始状态为 Not in Memory。
:::

#### 10.1 找到 Clock 菜单

- 打开 Innovus 20.10。
- 恢复[第 18 课](/lesson/03-47-innovus-lesson16/#l18)交付的 Placement 数据库。
- 确认底部不再显示 Not in Memory。
- 找到顶部 Clock 菜单。
- 点击 Clock，查看 CTS / CCOpt 相关入口。
- 记录 Clock Tree Debugger 的位置，当前先不运行 CTS。

#### 10.2 找到 MMMC Browser

在顶部菜单中查找：Timing → MMMC Browser。这里可以查看和管理 Library Set、Constraint Mode、Delay Corner 和 Analysis View。Innovus 20.10 的具体布局可能略有差异。

#### 10.3 检查右侧 Net 显示

- 在右侧 All Colors 面板展开 Net。
- 查看当前 Net 显示类别。
- 载入设计后，根据可用显示选项筛选 Clock 网络。
- 关闭不需要的普通信号网络显示。
- 后续 CTS 完成后，观察时钟树分支。

**真实界面限制** 原始截图没有载入设计，因此不能在当前截图中展示真实 Clock Net 或 CTS 结果。

### 十一、完整 Tcl 实战：CTS Preflight 检查

下面把本课知识整理成一个实际操作顺序。本脚本只进行 CTS 前置检查和 Clock Tree Specification 准备，不执行 ccopt_design。

#### 11.1 第一步：检查时钟

```tcl
# 查看时钟定义
# 列出当前约束中的时钟及其定义。
report_clocks
# 检查时钟相关约束
# 检查时钟、约束和时序覆盖率。
check_timing -type clocks -verbose
# 查看时钟传播模式
# 读回当前时序分析模式。
getAnalysisMode -clockPropagation
```

如果本机 20.10 的 check_timing 不支持上述检查类型，使用本机帮助中支持的时钟检查选项。

#### 11.2 第二步：检查 MMMC

```tcl
# 查看当前活动分析视图
# 读回当前时序分析模式。
getAnalysisMode
```

还需要检查 MMMC Browser 中的 Setup View、Hold View、Library Set、Constraint Mode 和 Delay Corner。

#### 11.3 第三步：配置 CTS 单元

```tcl
# 使用真实 PDK 单元替换占位符
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells {
    <CLKBUF_X2>
    <CLKBUF_X4>
}
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells {
    <CLKINV_X2>
    <CLKINV_X4>
}
# 第 1 行　给 CCOpt 配置时钟门控单元候选。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property clock_gating_cells {
    <ICG_X1>
    <ICG_X2>
}
```

#### 11.4 第四步：检查单元筛选结果

```tcl
# 查看某个单元被排除出时钟树的原因
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type buffer \
    -file reports/buffer_filter.rpt
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type inverter \
    -file reports/inverter_filter.rpt
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type clock_gate \
    -file reports/clock_gate_filter.rpt
```

#### 11.5 第五步：生成 Clock Tree Spec

```tcl
# 由当前 SDC 自动生成 clock tree specification
# 第 1 行　按当前时钟和属性生成 CCOpt 时钟树规范。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
create_ccopt_clock_tree_spec \
    -file reports/ccopt_spec.tcl
# 在当前 Tcl 会话加载并执行指定脚本。
source reports/ccopt_spec.tcl
```

#### 11.6 第六步：检查时钟树和 Sink

```tcl
# 列出所有时钟树名称
# 查询已存在的 CCOpt 时钟树。
get_ccopt_clock_trees *
# 查询当前设计的 Skew Group 对象。
get_ccopt_skew_groups *
# 读取匹配时钟树的 Sink 清单。
get_ccopt_clock_tree_sinks
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property buffer_cells
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property inverter_cells
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property clock_gating_cells
```

**执行注意** 命令选项必须用本机 Innovus 20.10 help / man 核对。命令执行成功只表示语法和流程执行到该处，不代表时钟约束和 CTS 配置一定正确。

### 十二、CTS 前最常见的错误与排查

| 错误现象 | 可能原因 | 处理方法 |
|---|---|---|
| 找不到主时钟 | SDC 没有正确加载 | 检查 create_clock 和约束模式 |
| Generated Clock 没有识别 | 缺少 Source 或 Master Clock | 检查 create_generated_clock |
| 分频触发器被当成普通 Sink | Generated Clock 关系不完整 | 检查分频器输出时钟定义 |
| Clock Sink 数量异常 | 时钟追踪路径错误或 Sink Type 不正确 | 检查时钟图和特殊 Pin |
| CTS 没有可用 Buffer | 候选单元不合法或被过滤 | 查看 Filtering Reasons |
| Inverter 全部被过滤 | Rise / Fall 或库视图问题 | 检查 Liberty 和 MMMC |
| ICG 无法使用 | 缺少合法门控单元或 Test Enable 不符合要求 | 检查 Clock Gate 库模型 |
| Skew Group 数量异常 | 多模式 SDC 或时钟例外配置错误 | 对照 Clock Plan 和 Spec |
| 某些 Clock Pin 被 Ignore | 特殊 Pin 设置或模式识别不正确 | 检查 sink_type 和生成的 Spec |
| CCOpt Spec 重复加载报错 | 已存在 Clock Tree 定义 | 检查当前配置，不要重复 source |

#### 12.1 CCOpt Spec 生成时机

正确顺序：

- 完成 SDC。
- 完成 MMMC。
- 确认 Clock Sink 特殊 Pin。
- 配置 Buffer / Inverter / ICG。
- 配置时钟目标和 Route Type。
- 生成 CCOpt Spec。
- 加载 Spec。
- 检查 Clock Tree 和 Skew Group。

**官方建议** 如果在生成 Spec 之后才修改重要的 Sink Type，原有 Spec 就可能不再符合最新配置，需要重新生成和复查。不要随意手工修改生成的 Spec 文件。

**实机对照 ·** 先核对时钟门控实例的层次名，再与约束中使用的对象比对。图中层次只用于演示查找位置。

:::fig innovus-lab-design-browser.png | 真实 Innovus Design Browser。①确认 Top。②展开 Modules。③核对实际成员，避免沿用 RTL 中已经变化的路径。
27,9
12,51
52,68
:::

:::lab 上机练一遍
1. 恢复 Placement accepted.enc，确认 Top Name 和数据库状态。
2. 打开真实 Innovus 20.10 的 Clock 菜单，记录菜单入口。
3. 在 SDC 中找到主时钟 create_clock，记录 Clock Name、Period、Waveform。
4. 找到设计中的分频器，检查是否存在对应 create_generated_clock。
5. 运行 report_clocks，检查主时钟和派生时钟是否完整。
6. 检查 MMMC Browser，记录所有活动 Setup / Hold View。
7. 从 40nm Liberty / LEF 中找出候选 Clock Buffer 和 Clock Inverter。
8. 确认是否存在合法的 Clock Gating Cell，并检查 Test Enable 相关要求。
9. 运行 report_ccopt_cell_filtering_reasons，分析候选单元过滤原因。
10. 完成 Clock Sink 特殊 Pin 检查，确认是否需要调整 sink_type。
11. 生成 ccopt_spec.tcl 并检查 Clock Tree 和 Skew Group。
12. 整理 CTS 配置检查报告，暂不运行 ccopt_design。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall SDC 里的时钟名在网表里不存在
**现象**：SDC 写得好好的，CTS 跑完报告说「port clk 找不到」，或者时序报告里全是 unconstrained。

**事实**：`create_clock -name clk [get_ports CLK]` 里的 `CLK` 必须和网表里的**实际端口名完全一致**（大小写敏感）。名字对不上，这个时钟就等于没定义。

**后果**：所有被这个时钟驱动的路径都变成「无约束」——时序分析根本不检查，报告看起来一片绿，实际上什么都没验。

**怎么查**：跑 CTS 前先 `get_ports *clk*` 看看实际叫什么，或读 `init_design` 的 warning 里有没有「clock not found」。
:::

:::pitfall 忘记定义 generated clock，分频时钟被当成主时钟
**现象**：设计里有 div_clk（二分频），SDC 只定义了主时钟，CTS 把 div_clk 的树也当成独立时钟建。

**事实**：`create_generated_clock` 不只是「起个名字」，它告诉工具这个时钟和主时钟的**相位关系**。不定义的话，工具不知道 div_clk 的沿应该对齐到主时钟的哪里。

**后果**：跨这两个时钟域的路径时序算错——可能假通过，也可能假违例。而且 CTS 会分别给两棵树定目标，做完发现两边对不齐。

**做法**：器件改变频率或边沿时，按真实时钟关系定义派生时钟。普通 ICG 输出通常沿主时钟传播，先核对 Liberty 时序弧、下游时钟与 gating check；确需独立约束时才由 SDC 所有者定义。[Cadence 门控时钟说明](https://community.cadence.com/cadence_technology_forums/f/digital-implementation/57357/how-to-resolve-clock-gating-hold-checks-nets-could-not-be-fixed-because-it-is-clock-net/1391220)
:::

:::pitfall clock buffer 列表里混进了不能用于时钟树的单元
**现象**：CTS 跑出来 clock transition 很差，或者 skew 怎么调都不收敛。

**事实**：不是所有 buffer 都能做时钟树。以下几类要排除：
- **驱动太弱的**：带不动时钟网络的大负载；
- **HVT 单元**：速度慢，延迟大且不稳定；
- **clock gating 单元**：它们本身在时钟路径上，不能被当成普通 buffer 用；
- **有特殊功能标记的**（dont_use）。

**后果**：混进去之后，工具建出来的树延迟差异巨大，skew 收不住，而且很难查明原因。

**做法**：CTS 前显式给出可用列表（`set_ccopt_property buffer_cells {...}`），只放经过筛选的、驱动适中的 SVT/LVT buffer 和 inverter。
:::

:::pitfall 只在 setup view 下调好就交 CTS
**现象**：CTS 在慢角（setup）下调得很漂亮，skew 达标，直接往下走。

**事实**：MMMC 里有多个 view。CTS 需要在**所有相关 view 下都平衡**——尤其是 hold 用的快角。

**后果**：慢角下完美的树，到快角下可能 hold 大面积违例。因为快角单元延迟小，各分支的差异被放大。

**做法**：CTS 目标要同时看 setup view 和 hold view。跑完必须逐 view 检查 skew 和 latency 是否都在范围内。
:::


:::quiz
把波形改为 {0 10} 而周期保持 20 ns，频率和占空比各怎么变？|频率仍是 50 MHz，占空比从 25% 变成 50%。使用下降沿的路径要重新核对采样窗口。
命令里只写 -period 20、不写 -waveform，工具当成什么波形？|按 0 ns 上升、10 ns 下降补出默认波形，也就是 50% 占空比。窄脉冲时钟必须显式写波形。
周期仍是 20 ns，只把高电平从 5 ns 加宽到 15 ns，频率和占空比各变多少？|频率不变，仍是 50 MHz；占空比由 25% 变成 75%。改的是高电平份额，不是循环速度。
为什么说占空比不是命令参数？|命令只接受周期和两个边沿时刻。占空比由高电平宽度除以周期算出来，25%、50%、75% 都是结果，不是可以填的输入。
虚拟时钟没有绑定端口，那 CTS 会不会给它建一棵树？|不会。建树的对象是一条条到接收脚的路径，虚拟时钟没有任何接收脚，工具直接跳过，也不占面积和功耗。
怎样从一行 create_clock 看出它是虚拟时钟？|看行尾。后面跟 [get_ports …] 或 [get_pins …] 的是真实时钟，什么都不跟的才是虚拟时钟。
-setup 写 0.3 和 -hold 写 0.05，为什么都不用加负号？|这条命令回答“可能差多少”，不回答往哪边挪。Setup 按捕获沿提前处理，Hold 按推后处理，方向由工具按检查类型判断。
Uncertainty 建树后能把偏斜那部分清零吗？|偏斜确实进了报告，但抖动和工艺电压温度偏差还在。该留哪几项按项目签核方法定，不能整笔清零。
抖动和偏斜最本质的区别是什么？|抖动是同一只时钟每一拍都不一样，随机、治不了，只能留余量；偏斜是不同位置到达时间有固定差，确定、建树后能直接量出来。
同样不希望 P 参与延迟平衡，为什么还要区分 ignore 和 exclude？|若仍需按时钟网驱动到 P，优先核对 ignore。若 P 确实不属于时钟树图，才考虑 exclude。两种情况都要查物理连接和 STA。
两级 INV 一定比一只 Buffer 省功耗吗？|不一定。比较同负载、同角下的输入电容、实际线长、转换时间、功耗和脉宽。
周期 20 ns，波形为 {3 8}，高电平宽度和频率各是多少？|8 − 3 ＝ 5 ns，占空比 25%，频率 50 MHz。
为什么 VCLK 没有对应的 CK 接收脚？|这个时钟没有绑定设计对象，给外部接口提供计时参考，不参与片内时钟树布线。
输出 min 为 −0.10 ns 说明物理延迟为负吗？|本例最短板线走 0.15 ns，外部需要保持 0.25 ns，所以片内端口要等 0.10 ns 才可以变化。
把 RVT X2 换成 LVT X2，电源电压也要跟着改吗？|没有这个推论。变的是阈值版本。核对库和供电域兼容性，复查快角 Hold、漏电与边沿。
Setup 写 2，再重复一行 2，能恢复原同沿 Hold 吗？|不能据此确认。示例同钟同沿恢复原 Hold 时配套使用 Hold 1，再复核实际检查边沿。
时序差 200 ps，能用 False Path 吗？|差多少不能证明路径无效。必须有功能或模式证据支持例外并核实覆盖范围。
10 ns 周期、50% 占空比的时钟，频率和高电平宽度分别是多少？|100 MHz 和 5 ns。频率按相邻同向边沿计算。
同一源边沿到两个 CK 引脚时间不同，和同一个 CK 的边沿随周期波动有什么区别？|前者是 Skew，后者是 Jitter。Uncertainty 是项目给时序分析的预算。
每拍都要采的数据，能因 Setup 差 30 ps 就声明多周期吗？|不能。先要有功能使能或协议证据，还要复核适用对象和 Setup、Hold 两种边沿。SDC 里把周期写成 20 ns，而规格要求 10 ns，工具会报错吗？|不会。工具会照 20 ns 优化并给出「通过」的报告，症状要等芯片跑不到目标频率才暴露。这类错误只能靠人对规格复查。
为什么说「工具报 ERROR 反而好办」？|报错通常意味着文件读不进、名字写错，问题立刻暴露。致命的是不报错却算错口径的约束，它们不进日志，只进硅片。
七项检查里，驱动、负载和接口为什么最容易被漏掉？|前几项在文件开头或有 create_clock 这种显眼命令，它们却是分散的小语句，漏了流程照样跑通，只是边界路径看起来特别好。

:::

:::check
- 能写出正确的 create_clock，说清周期/波形各自的作用
- 能用一张电路图区分分频 Q 输出和普通 ICG 输出，并验证各自的时钟传播与检查
- 能检查 SDC 时钟名与网表端口是否一致
- 能说清 SDC 写错为什么不报错，并知道复查要对着设计规格而不是日志
- 能说清 Clock Uncertainty 设大设小各有什么问题
- 能从一行 create_clock 判断它是真实时钟还是虚拟时钟，并说出虚拟时钟为什么不建树
- 能用一个方向不写负号的例子，解释 Setup 与 Hold 为什么都因 Uncertainty 变紧
- 能解释 CTS 为什么需要多 view，只在 setup view 调好会出什么问题
- 能筛出可用的 clock buffer / inverter 列表，并说出几类不能用的单元
- 能列出 CTS 前的五项前置条件并逐条确认
:::
