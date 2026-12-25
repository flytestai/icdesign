---
id: 03-56-innovus-lesson25
no: 59
stage: 3
title: 第 27 课时｜多时钟域、Generated Clock 与 Clock Gating
en: Lesson 27: Multi-Clock, Generated Clock and Gating
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 从分频、门控和 MUX 追到共享支路，核对 MMMC，再用 HF、ST 两组视图准备 Multi-Pass CTS。
---

## 第 27 课时｜多时钟域、Generated Clock 与 Clock Gating {#l27}

:::note 本课实训
- [跟做 · Multi-Pass CTS · 从两份 SDC 生成两份 Spec](/lesson/03-56-innovus-lesson25/#topic-11)
- 主任务（建议实操 30–40 分钟）：多时钟与门控故障。
- 交付：单一失败 Mode 的复现、修复和邻域验证。
- [实操 · MUX 共用分支与 MMMC CTS 视图检查](/lesson/03-56-innovus-lesson25/#topic-10)
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 27–46 与 55–58 行**　对照 ICG 库候选与 auto、through、stop、ignore、exclude 的注释，追一条生成时钟从源到 Sink 的路径，核对修改例外后是否需要重建 Spec。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 功能模式有时钟，为什么换到扫描模式就找不到了？
门控单元决定时钟能不能通过，时钟选择器决定从哪一路来。不同模式下，使能和选择信号可能不同。沿输入、输出、下游 CK 三处查，能找到时钟在哪一步消失。
:::

:::goal 在两种模式跟踪同一个时钟脚，解释追踪停止的原因。
:::

### 一、Multi-Clock：一颗芯片为什么有多个时钟？

> **一句话说清这一课**：真实芯片不止一个时钟——**主时钟、分频出来的派生时钟、门控出来的分支**。这一课讲清楚：多时钟怎么定义（Generated Clock）、门控单元（ICG）怎么被识别和检查、多模式（Multi-Mode）下同一棵树怎么处理，以及四棵树为什么要分两轮做（Multi-Pass CTS）。

打个比方：一个大楼里不止一条供水线路——**总水管（主时钟）**进来，分出一根**支管（分频时钟）**，再给几层楼各装一个**阀门（门控 ICG）**。每根管的水压、开关时刻都要分别管，不能一锅端。


:::fig stage3-l25-1.png | 图 1：CPU、BUS、PERIPH 三个时钟域的示意图。
:::

不同模块可能使用不同的时钟频率、相位和工作模式。

| 时钟 | 频率（教学示例） | 周期 |
|---|---|---|
| clk_cpu | 1 GHz | 1 ns |
| clk_bus | 500 MHz | 2 ns |
| clk_periph | 100 MHz | 10 ns |

#### 1.1 Clock Domain 是什么？

Clock Domain 是由一个时钟约束所描述的时序区域。同一个 Clock Domain 内的寄存器，通常使用同一个时钟或具有确定关系的时钟进行时序分析。

#### 1.2 多个 Clock Domain 之间如何处理？

| 类型 | 时钟关系 | 处理原则 |
|---|---|---|
| 同步时钟关系 | 频率、相位或边沿关系确定 | 按真实时钟关系进行相关时序分析 |
| 异步时钟关系 | 没有确定的相位关系 | 按 CDC 方法设计同步器并正确约束跨域路径 |

例如，真正异步的时钟可以根据项目 CDC / STA 规范使用 SDC set_clock_groups -asynchronous；但不能因为两个时钟名字不同就直接声明为异步。

**关键区别** set_clock_groups 是时序约束，不是 CTS 的物理建树命令。错误地声明异步，可能把本来需要检查的跨时钟路径屏蔽掉。

### 二、沿着 PLL 的输出找到二分频时钟

假设在当前模块的分析边界，PLL 输出 UPLL0/CLKOUT 已经是已知的 100 MHz 参考。这里只把它作为主时钟起点。若上层还需要跟踪 PLL 与参考输入的相位关系，先检查已有的派生时钟定义和工具自动推导结果，避免重新定义覆盖它。

**顺着电路读。** UPLL0/CLKOUT 接到分频触发器 UF0 的 CK。这个触发器把反相输出反馈给 D，每次有效上升沿 Q 都翻转一次。UF0/Q 再接下游寄存器的 CK。先假设复位释放后，图内第一个主时钟上升沿让 Q 从 0 变成 1。

:::querylab sdcdivide
CLKP 每 10 ns 上升一次。CLKPDIV2 在 0、20 ns 上升，在 10、30 ns 下降。若初始极性相反，上升沿改在 10 和 30 ns，周期仍为 20 ns。
:::

**用手指沿着橙色竖线点三次。** 从 0 到 10 ns，分频输出只翻转了一次。到 20 ns 才出现第二个上升沿。所以 100 MHz 二分频后是 50 MHz。切到另一种初始极性，观察哪一拍发射、哪一拍接收。真实 CK→Q 延迟要看传播路径，不能直接用理想波形代替。

### 三、Generated Clock 的定义和核对

以下约束对应图中第一种边沿关系，假设时间单位为 ns，分频器在该模式下始终按二分频运行，并且两个引脚名在网表中各匹配一个对象。

```tcl
# 定义主时钟 CLKP，再从它派生一个二分频时钟
create_clock -name CLKP -period 10 -waveform {0 5} [get_pins UPLL0/CLKOUT] ;# 在本例分析起点建立 10 ns 的基础时钟，5 ns 下降。
create_generated_clock -name CLKPDIV2 -source [get_pins UPLL0/CLKOUT] -master_clock [get_clocks CLKP] -divide_by 2 [get_pins UF0/Q] ;# 从已知参考推导二分频，把派生时钟挂到真正送出时钟的 Q 脚。
```

| 从命令中找 | 这个例子里是什么 | 查错方法 |
|---|---|---|
| `-source` | 参考时钟经过的物理点 UPLL0/CLKOUT | 沿连接确认它确实能到 UF0/CK，具体也可选符合工具要求的分频器输入时钟脚 |
| `-master_clock` | 时钟对象 CLKP | 一个源点能到达多个时钟时，明确本模式以谁为准 |
| `-divide_by 2` | 频率除以 2，周期乘以 2 | 用相邻两个同向沿复算 20 ns |
| 命令最后的对象 | UF0/Q | 核实下游真把它当时钟用，别挂在普通数据输出上 |

**动手排一次错。** 若报告显示 20 ns，却发现第一拍与预期错开 10 ns，先查复位后的初值、反相和分频电路的有效沿。按电路确定是否需要显式描述边沿或相位。若不同模式可以选择多个父时钟，核对各自的模式条件和同点多时钟设置。相位不确定时，需与设计人员确认启动协议和跨域处理，不要直接挑时序好看的那一拍。

```tcl
# 先核对主时钟和派生时钟的周期、波形与派生关系，再看路径
report_clocks ;# 在目标视图核对 CLKP、CLKPDIV2 的周期、波形、源点和派生关系，再看跨域路径的实际发射与捕获沿。
```

普通 ICG 允许或屏蔽脉冲。即使一次仿真正好每隔一拍放行一次，也不能据此把它当作固定二分频器。[二分频的两种参考源写法](https://docs.amd.com/r/2026.1-English/ug903-vivado-using-constraints/Example-One-Simple-Division-by-2?contentId=opJDOjwSc0FPWuKqe1f9eg)

:::term Clock Domain | 时钟域
同一时钟控制的时序逻辑集合。两个域有确定的边沿关系时可按关系做时序分析，异步跨域需配合对应的同步结构与 CDC 检查。
:::

:::term Clock Gating Cell | 门控单元
根据使能放行或屏蔽时钟脉冲，减少下游不必要的翻转。节省多少功耗取决于负载、活动率和门控开销。
:::

:::term Gating Check | 门控检查
检查门控单元控制端（EN）的时序：EN 必须满足所用门控单元 Liberty 定义的 setup/hold 检查窗口。窗口取决于门控结构和有效边沿。
:::

### 四、Clock Gating：为什么芯片需要时钟门控？

**先看例子**　功能模式下门控输入和输出都有时钟。扫描模式下输入仍有，输出没有。先核实测试使能脚的作用和当前取值，再查追踪设置。直接把输出设成穿透可能掩盖模式配置错误。

:::fig stage3-l25-4.png | 图 4：ICG 内部锁存使能，再控制时钟输出。
:::

Clock Gating 的主要作用是在某些模块不需要工作时，暂时阻止时钟脉冲传播，从而降低时钟网络和寄存器的动态功耗。

#### 4.1 ICG 的三个关键端口

| 端口 | 含义 | 作用 |
|---|---|---|
| CLK / CK | 时钟输入 | 接收主时钟 |
| EN / E | 使能输入 | 控制是否允许时钟传播 |
| GCLK / Q | 门控时钟输出 | 驱动下游寄存器时钟端 |

#### 4.2 为什么 ICG 里面有 Latch？

以低电平透明锁存器加 AND、使能高有效、测试旁路关闭为例。CLK 为低时，锁存器内部的使能可以跟随 EN，这时 AND 的输出被 0 压住。到了高电平，锁存器关上，把刚才的决定保持到这个脉冲结束。

| 锁存的使能 | 时钟进入高电平后发生什么 |
|---|---|
| 1 | 放行本次高脉冲。即使外部 EN 随后拉低，本脉冲也能完整结束 |
| 0 | 输出维持低电平。外部 EN 在高电平中途拉高，也不会凭空补出半个脉冲 |

**可以放心让 EN 在任意时刻改变吗？** 仍要满足锁存器关窗附近的门控 Setup / Hold。绕过锁存器直接用 AND，EN 中途变化就可能截断脉冲。不同极性的 ICG、测试使能和内部时序弧以 Liberty 为准。关掉门控可以减少下游时钟翻转，上游时钟和数据逻辑仍可能活动。[切换第 20 课的 ICG 波形](/lesson/03-49-innovus-lesson18/#concept)

#### 4.3 MUX 选择一路，能把两个源时钟全部设为互斥吗？

ICG 决定这一拍通不通过，MUX 决定送谁的时钟。功能模式选 I0、扫描模式选 I1，稳态只选一路。但两个时钟源可能在 MUX 前同时运行，甚至有别的数据路径互相通信。先查模式选择信号、切换协议和 MUX 外的连接。

- 每个场景选择固定时，用后面实操中的 `set_case_analysis` 分模式检查。只靠静态选择无法证明运行中无毛刺切换。
- 若同一场景要同时分析两种选择，只对经验证互斥的时钟对象划组。必要时在输出上分别建立关联父时钟的派生时钟，把例外范围限定在共享段。
- 逻辑互斥、物理互斥和异步描述不同关系。核对本版 `set_clock_groups` 选项和 SI 处理。不要照抄笼统的 `-exclusive`，也不能因为有 MUX 就切掉两个源之间所有检查。[有其他交互时如何限制互斥范围](https://docs.amd.com/r/2024.2-English/ug903-vivado-using-constraints/Logically-Exclusive-Clock-Groups-with-Interaction)

#### 移位、捕获、功能运行，究竟是哪一种？

第 15 课的 SE 是扫描触发器入口的选择信号。这里假设高电平选 SI。**选了 D 只能说明触发器准备采哪一路，不能证明芯片已经退出测试。**

| 当前动作 | 本例 SE | 一拍发生什么 | 先看什么 |
|---|---|---|---|
| 功能运行 | 0 | 正常逻辑结果由 D 送入 | 功能时钟和功能路径约束 |
| 扫描移位 Shift | 1 | 上一节旧值从 SI 进入，链尾移出一位 | 移位时钟能否到达各节、扫描短路径保持 |
| 典型扫描捕获 Capture | 0 | 将被测逻辑的响应从 D 收进寄存器 | 测试协议规定的捕获脉冲、门控与有效路径 |

**排错例子。** 功能模式下门控后的寄存器都有时钟，移位模式却整支消失。先沿时钟输入、门控单元、门控输出逐段对照两个模式。若输入有脉冲而输出没有，查测试旁路脚的真实接线、有效极性、模式约束和测试协议。不要因为 SE 为 1 就默认门控被打开，SE 和时钟门控的测试使能可能是不同信号。

确认修复后，在移位和捕获场景分别检查终点覆盖，再回归功能模式。不同项目可能共用外部时钟、使用片上时钟控制器或采用不同扫描结构，不能用固定频率或固定 SE 极性套所有设计。

### 五、Clock Gating Check：为什么 EN 端也要检查时序？

:::fig stage3-l25-5.png | 图 5：ICG 的 EN 必须满足安全窗口，控制 EN 的寄存器也可能成为关键路径。
:::

Clock Gating 不只是时钟树问题。EN 是数据控制信号，必须在 ICG 的时钟门控检查窗口内稳定。

#### 5.1 ICG 的 Clock Gating Setup / Hold

- 如果 EN 太晚到达，ICG 可能无法在安全时刻锁存使能。
- 如果 EN 在禁止变化的窗口内改变，可能造成时钟门控检查违例。
- ICG 的时钟到达时间在 CTS 前并不准确，CTS 后真实时钟延迟会影响 gating check。

#### 5.2 为什么控制 ICG 的寄存器可能需要更早的时钟？

Cadence 文档指出，Clock Gating Cell 的时钟通常比普通 Sink 更早到达，因此它们经常是时序关键点。控制 Clock Gate 的 Fan-in Registers 可能需要更早的时钟到达时间，以避免 Clock Gating Slack 违例。

#### 5.3 检查 EN 端的路径

```tcl
# 教学示例：将实例和 EN Pin 名称替换为真实网表对象
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　限定路径的终点对象。
report_timing \
    -to [get_pins u_icg/EN]
```

实际 ICG 的控制端可能叫 EN、E、TE 等，以 Liberty Pin 名称为准。检查时要确认当前 Analysis View、Setup / Hold 约束和库中的 gating timing arcs 正确。

**不要误判** EN 是数据控制端，不是普通 Clock Sink。不能把 ICG 的 EN Pin 当成 Clock Tree Sink 去平衡。

### 六、CCOpt 如何识别 Clock Gating Cell？

CCOpt 需要识别哪些库单元属于 Clock Gating Cell，才能正确处理时钟树、门控层级和相关优化。

#### 6.1 检查库单元

- 确认 ICG 在 Liberty 中有正确的时钟输入、门控输出和使能 Pin 定义。
- 确认门控检查弧存在且与设计实际功能一致。
- 确认单元有正确的 LEF 物理信息。
- 确认单元没有被项目 dont_use / dont_touch 规则意外排除。
- 确认 CTS 使用的门控单元与综合 / 低功耗设计预期一致。

#### 6.2 可选：明确指定 Clock Gating Cells

```tcl
# 示例：显式指定允许 CCOpt 使用的 ICG 单元
# 单元名称必须替换成项目 Liberty 中真实的 Cell 名称
# 第 1 行　给 CCOpt 配置时钟门控单元候选。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property clock_gating_cells \
    {ICG_X1 ICG_X2}
```

Cadence Innovus 19.11 文档说明，CCOpt 默认会自动选择适当的 Clock Gating Cell；也可以通过 clock_gating_cells 属性全局指定，或按 Clock Tree / Power Domain 指定。

#### 6.3 Clock Gate Buffer 放在门控单元上方还是下方？

```tcl
# 教学示例：选择门控单元上方布置 Delay Buffer
# 设置本轮时钟树综合的目标、库候选或路由属性。
set_ccopt_property clock_gate_buffering_location above
# 也可按项目要求选择 below
# set_ccopt_property clock_gate_buffering_location below
```

| 位置 | 主要特点 |
|---|---|
| above | Delay Buffer 放在 Clock Gate 上方；通常更有利于 Timing |
| below | Delay Buffer 放在 Clock Gate 下方；通常更有利于 Power，但可能不利于 Timing |

**不要盲目复制** 以上属性依据 Innovus 19.11 文档。20.10 补丁和项目 Flow 可能有差异，执行前先用本机 man set_ccopt_property 核对。

### 七、实操 · 从一个输入脚检查时钟追踪边界

**跟做提示**　先选同一个下游 CK，分别记下两种模式的时钟名。倒查到门控输入和输出，核对使能、测试使能和引脚类型。修改一处后回到功能模式复测。

先在[第 20 课的引脚实验](/lesson/03-49-innovus-lesson18/#concept)选择 Stop、Ignore、Exclude、Through 或 Min，写下预期。再在有权限的工程副本中挑一个确有设计依据的接口，保存原始 Spec 和树报告。以下采用 Innovus Legacy 写法，实例名是教学占位符，修改类指令默认注释。

#### 7.1 从一个脚开始，检查修改范围

```tcl
set p [get_pins {u_ip/CLK_IN}] ;# 用层次全名定位一个输入，不能对全部寄存器 CK 一起改。
if {[sizeof_collection $p] != 1} {error "请确认只匹配一个输入脚"} ;# 零个或多个对象都停止实验。
set pinName [get_object_name $p] ;# 取回实际名称，避免把集合句柄当成脚名。
puts $pinName ;# 先和原理图、活动 Mode 及预期的传播方向对照。
get_ccopt_property -pin $pinName sink_type ;# 记录用户设置或默认值，auto 时还要查实际提取结果。
# set_ccopt_property -pin $pinName sink_type stop ;# 方案一，此处结束，并按有效分组参与平衡。
# set_ccopt_property -pin $pinName sink_type ignore ;# 方案二，保留时钟驱动，不要求本点对齐。
# set_ccopt_property -pin $pinName sink_type exclude ;# 方案三，此点不作为时钟图的一部分。
# set_ccopt_property -pin $pinName sink_type through ;# 方案四，已确认存在合法传播弧，继续找下游接收脚。
# set_ccopt_property -pin $pinName sink_type min ;# 方案五，有明确早到需求，先确认本版属性支持。
```

**五种写法互为备选。** 不要依次执行。选一种有依据的方案，在提取 Spec 前设置，并按现有流程重新提取和加载。比较新旧树报告里的该脚、下游 CK 数量、平衡组和 DRV。若只是某一个模式需要忽略，优先核对该模式单独的组例外。用 STA 完整时钟路径另查传播，不能由 CTS 的停止行为推断时序分析也停止。

#### 7.2 一个输入、两个输出，怎么知道追到了哪一边？

假设 u_ip 的输入为 CLK_IN，输出为 CLK_A 和 CLK_B。`through` 表达“继续追”，`trace_through_to` 还明确“从同一实例的哪个输出出去”。先查看网表、库弧和自动生成的 Spec，确认工具确实需要人工补充。

```tcl
# set_ccopt_property -pin u_ip/CLK_IN trace_through_to u_ip/CLK_A ;# 单出口试验，明确从同一实例的 CLK_A 继续追踪。
# get_ccopt_property -pin u_ip/CLK_IN trace_through_to ;# 回读实际值，不要把重复赋值误认为追加多个出口。
```

同一作用域对这个单值属性连续指定 A 和 B，不能指望保留两条记录。若两个输出确实各自产生时钟，优先正确建立 SDC 派生关系并让工具抽取。下列是手工定义两棵生成树的结构示例，仅在项目要求且原 Spec 尚未定义它们时考虑。

```tcl
# create_ccopt_generated_clock_tree -name tree_A -source u_ip/CLK_A -generated_by u_ip/CLK_IN ;# A 树以输出 A 为源，由输入时钟驱动生成。
# create_ccopt_generated_clock_tree -name tree_B -source u_ip/CLK_B -generated_by u_ip/CLK_IN ;# 单独定义 B 树，保留各自名称和根脚。
```

两棵物理生成树不能代替 STA 的周期、相位和父时钟约束。若本来只是同一时钟的透明扇出，不能为了凑齐两个出口把它编成两路分频。逐一核对父树、输出根脚、可达接收脚，以及两侧真实时序路径。[指定单出口](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1468) · [生成树和父树的关系](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=504)

#### 7.3 从旧 ICC 脚本迁移时，先问原来要做什么

| 旧脚本常见关键词 | 到 Innovus 时先验证的意图 |
|---|---|
| `-float_pin` | 是在模拟脚后延迟，还是指定组目标？按第 21 课核实参考和符号，不直接复制数值 |
| `-non_stop_pins` | 要不要穿过某个时钟弧？先看自动追踪，再考虑 through 或明确出口 |
| `-stop_pin` | 是否到该点结束并把它作为平衡端点？ |
| `-exclude_pin` | 还要不要按时钟网驱动到此？根据答案区分 ignore 与 exclude，再检查 STA 是否另有要求 |

### 八、Generated Clock 与 Clock Gating：最容易混淆的地方

:::fig stage3-l25-2.png | 图 7：Generated Clock 与主时钟的派生关系。（同前文 图 2）
:::

| 项目 | Generated Clock | Clock Gating 输出 |
|---|---|---|
| 基本功能 | 分频、倍频、相位 / 边沿变换 | 允许或屏蔽时钟脉冲 |
| 频率 | 可能发生变化 | 通常保留主时钟频率 |
| 与主时钟关系 | 必须定义 Master Clock 和 Source | 通常作为主时钟的门控传播分支 |
| CTS 处理 | 按生成时钟关系识别树和 Sink | 识别 ICG 并管理门控层级 |

例如，Divider Flip-Flop 的 Q 输出产生二分频时钟，需要正确声明 Generated Clock；而 ICG 的 GCLK 输出通常是主时钟经过门控后的分支，不要仅因为它是一个输出 Pin，就随意创建一个无关的 Primary Clock。

**实战原则** 如果设计架构确实在门控输出处需要独立的时钟约束，应由时序约束负责人依据网表、Liberty 和 SDC 关系决定。不要把 ICG 输出和 Divider 输出混为一谈。

### 九、Multi-Mode：同一个时钟网络在不同 Mode 下如何处理？

:::fig stage3-l25-7.png | 图 8：一个 Mux 在不同 Mode 下选择直通时钟或二分频时钟。
:::

同一个物理网络可能在不同工作模式下选择不同的时钟路径。

#### 9.1 Mode 0：选择直通路径

```tcl
# mode0.sdc：教学示例
# 在指定端口或对象上创建基础时钟。
create_clock -name clk -period 10.0 [get_ports clk]
# 第 1 行　定义与源时钟相关的生成时钟。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　按给定倍率降低生成时钟频率。
# 第 4 行　查询具体设计对象，并把查询结果作为前一选项的参数。
# 第 5 行　指定时钟或信号的来源端点。
create_generated_clock \
    -name gclk \
    -divide_by 2 \
    [get_pins u_div/Q] \
    -source [get_pins u_div/CK]
# 固定模式信号取值以定义该分析场景。
set_case_analysis 0 [get_ports sel_div]
```

#### 9.2 Mode 1：选择分频路径

```tcl
# mode1.sdc：教学示例
# 在指定端口或对象上创建基础时钟。
create_clock -name clk -period 10.0 [get_ports clk]
# 第 1 行　定义与源时钟相关的生成时钟。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　按给定倍率降低生成时钟频率。
# 第 4 行　查询具体设计对象，并把查询结果作为前一选项的参数。
# 第 5 行　指定时钟或信号的来源端点。
create_generated_clock \
    -name gclk \
    -divide_by 2 \
    [get_pins u_div/Q] \
    -source [get_pins u_div/CK]
# 固定模式信号取值以定义该分析场景。
set_case_analysis 1 [get_ports sel_div]
```

以上对应一个选择器在不同 Mode 下切换直通时钟与分频时钟的简化场景。

#### 9.3 非活动的 MUX 输入是否还要手动忽略？

先看自动提取的 Spec。若 Mode 0 已经正确选择 I0，就不需要重复添加规则。若确认两个模式共享同一张时钟树图，但某个组错误地包含了非活动输入，再考虑下面这类按组处理的方式。

```tcl
# modify_ccopt_skew_group -skew_group clk/mode0 -add_ignore_pins {u_mux/I1} ;# Mode 0 选 I0，只在本组忽略 I1。
# modify_ccopt_skew_group -skew_group clk/mode1 -add_ignore_pins {u_mux/I0} ;# Mode 1 选 I1，只在本组忽略 I0。
```

切回各模式，核对有效输入仍可达下游 CK，非活动输入未被错误平衡，且 MUX 外原本有效的时序路径没有消失。

**不要直接照抄** 这是用于理解的特定拓扑示例。真实设计应先让 create_ccopt_clock_tree_spec 从活动 SDC / MMMC 约束自动生成规格，再检查是否需要人工调整。

### 十、共享时钟分支与 MMMC CTS，哪些视图真正参与了优化？

**先用两支笔读图。** 第一支沿金属线走，圈出真实存在的驱动器、MUX 和 CK。第二支按当前的时钟来源，把需要一起比较到达时间的脚圈成一组。第一支画出物理连接，第二支画出平衡要求。

:::fig cts-shared-mux.svg | 红、绿两路在选择器处汇合。A、B 各走自己的分支，C、D 共用 MUX 后的时钟线。字母和时间是为练习补充的。
:::

:::figset 对照上传的原图，找出共享区
cts-groups-source.png | ① 蓝色底图覆盖时钟网络。② 红、绿两组在左下方重叠。③ 右侧连到数据输入的部分属于数据路径。|44,12 24,75 89,51
:::

| 先问什么 | 在哪里查 | 具体看什么 |
|---|---|---|
| 时钟从哪来，哪段线带不动？ | Clock Tree（CT）和各棵树合起来的 Clock Tree Graph | 实际连接、驱动、线长、电容、扇出、转换时间及布线规则 |
| 哪些脚要对齐，允许差多少？ | Skew Group（SG，平衡组） | 当前源点、有效接收点、目标偏斜和目标插入延迟 |
| 某一只宏的 CK 需要提前多少？ | 该脚的 insertion_delay 及所属组 | 脚上建模的偏移、组参考值和真实到达时间分开核对 |

**读原图时小心两处。** 蓝色表示 CTS 管理的时钟网络范围，仍需读报告确认剩余违例。红绿重叠表示同一段实物被两个组用到，图上写的“1 & 2”没有凭空增加第三个平衡组。

#### 跟做　切换两种模式，试着把公共段加长 20 ps

假设功能模式选 ck1，扫描模式选 ck2。教学例中，SG1 比较 A、C、D，SG2 比较 B、C、D。两个模式都使用同一段实物。为便于口算，设两个模式下 C、D 基线相同，忽略其他变化。实际项目要分别取各自模式和角的报告。

| 组别 | 修改前到达时间（ps） | 原跨度 | 共享段加 20 ps 后 | 新跨度 |
|---|---|---|---|---|
| SG1 | A 260，C 230，D 240 | 30 ps | A 260，C 250，D 260 | 10 ps |
| SG2 | B 200，C 230，D 240 | 40 ps | B 200，C 250，D 260 | 60 ps |

**为什么一组改善，另一组变差？** C、D 原来比 A 早，却已经比 B 晚。把它们一起推迟，就靠近 A、远离 B。若两个组都要求跨度不超过 40 ps，原版合格，改后 SG2 超出 20 ps。移动 MUX、改变驱动或增加延迟都可能影响不止一个组。再试减 10 ps，SG1 的跨度变成 40 ps，SG2 变成 30 ps，两组都能达标。

#### 回到真实数据库

1. 在功能模式选中 C/CK 对应的实际引脚，用 CTD 向上追到 MUX。记录输出、选中的输入和源时钟。
2. 切到项目定义的扫描模式，仍从同一个 CK 反查。核对选择信号和 Case Analysis，再对比两个组实际纳入平衡的成员。
3. 修改前后各存一份树报告和平衡组报告，按模式分别比较。若只想调整一组，先查是否存在该组独用的分支，随后回查所有受影响路径的 Setup、Hold 和电气约束。

**模式与组的区别。** MMMC 中，约束模式决定时钟及例外，延迟角决定库和互连条件，分析视图把两者配对。一个视图可以有多个组，一个脚也可能属于多个组。不能假定软件一定会把 MUX 移到某个最优位置。专做 CTS 与完整 CCOpt 对数据路径的处理也有区别，见[第 22 课的模式选择](/lesson/03-51-innovus-lesson20/#topic-2)。

[继续看两份报告](/lesson/03-57-innovus-lesson26/#topic-6) · [Innovus 19.11 的时钟树图与平衡组说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=499)

#### MMMC CTS 实操　定义过的角，本轮都用到了吗？

**用三张清单回答。** 先看工程有哪些分析视图，再看哪几项真的参加 Setup 和 Hold，最后核对 CTS 在哪些延迟角上设置了目标。只看到一串很长的名字，不能说明每一项都被优化了。

一个模式说明芯片正在做什么，例如功能或扫描。一个延迟角决定采用的库、工艺、电压、温度与互连模型。一个分析视图把模式和延迟角配成一对。只有功能模式的设计，也能因为电压、温度和 RC 不同而拥有很多视图。MMMC 用来覆盖不同工作条件，也可能暴露单角遗漏的问题。

| 读原图中的名字 | 按这一工程的命名习惯拆开 |
|---|---|
| `func_ss_typical_max_0p765v_m40_cworst_m40` | 功能模式、SS 库、0.765 V、−40 °C、Cworst 相关互连条件 |
| `func_ff_typical_min_0p935v_125c_cbest_125` | 功能模式、FF 库、0.935 V、125 °C、Cbest 相关互连条件 |

`cworst` 与 `rcworst` 可能指不同提取条件。工艺、电压和温度来自库配置，互连模型要查 RC Corner。不要仅凭名字认定电阻与电容同时最大，或者认为 SS 一定控制所有 Setup 路径。

:::figset 对照原图 6～8 · 从全部视图到本轮启用清单
sg-read-views.png | ① 全部候选视图中可见多种电压。② 同一温度还有不同 RC 条件。|56,12 78,49
sg-read-before.png | ① 更新前 Setup 列表一项。② Hold 列表一项。|23,35 24,83
sg-read-after.png | ① 更新后先读 Setup 命令及换行的输出。② 再找 Hold 命令和它的输出。|18,9 21,50
:::

:::fig sg-view-check.svg | 先列出已定义视图，再看实际参与 Setup、Hold 的视图，最后回读延迟角目标。用缩写展示，真实视图名见上表。
:::

#### 先记录基线，再换视图

```tcl
# 先列出工程里所有分析视图，再分清 Setup / Hold 视图
set views [all_analysis_views] ;# 取得工程已经定义的所有分析视图
foreach v $views {puts $v} ;# 每行打印一个名称，puts 使用小写
set setupBefore [all_setup_analysis_views] ;# 保存更新前的 Setup 名单
set holdBefore [all_hold_analysis_views] ;# 保存更新前的 Hold 名单
puts "Setup ([llength $setupBefore]): $setupBefore" ;# 核对数量与具体名字
puts "Hold ([llength $holdBefore]): $holdBefore" ;# 拿另一张表对照，不要按屏幕换行计数
```

原图从一项 Setup、一项 Hold 扩大到两张多视图清单。练习时从同一份 Pre-CTS 副本开始，按项目签核矩阵选择视图。先审阅项目已有的更新脚本，或在练习库显式指定清单，二选一。下面的变更命令默认注释，脚本路径和示例名都要先核实。

```tcl
# source ./scripts/update_all_analysis_view.tcl ;# 方式一，确认文件可信且属于本项目后再加载
# set_analysis_view -setup {func_ss func_tt} -hold {func_ff func_tt} ;# 方式二，替换为真实视图名后设置两张名单
set setupAfter [all_setup_analysis_views] ;# 重新查询活动 Setup 视图
set holdAfter [all_hold_analysis_views] ;# 重新查询活动 Hold 视图
puts "Setup now: $setupAfter" ;# 检查原有必选项是否保留
puts "Hold now: $holdAfter" ;# 核实快速条件没有误填到另一张表
```

**更新名单后别急着建树。** 查清已有 Spec 和分组是否仍覆盖这些模式。若新增了模式或修改了时钟定义，在干净副本上按项目流程更新并复核规范。不能在原会话反复加载同一份 Spec。

#### 60 ps 的两个目标，各管什么？

`target_max_trans` 管边沿切换耗时，`target_skew` 管同组接收点的平衡目标。两个值恰好都是 60 ps，物理含义完全不同。传统 CCOpt 部分按角属性省略作用范围时只设置主延迟角，不能由此推断工具永远只分析第一项 Setup 视图。

```tcl
get_ccopt_property -help target_max_trans ;# 核对本版支持的作用范围及单位
get_ccopt_property -help target_skew ;# 先确认当前 CTS 模式是否使用这个目标
# set_ccopt_property target_max_trans -delay_corner * 60ps ;# 仅当练习库各角确实共用转换目标时启用
# set_ccopt_property target_skew -delay_corner * 60ps ;# 独立 CCOpt-CTS 的课堂平衡目标，不是通用签核值
# get_ccopt_property target_max_trans -delay_corner SetupDC -late ;# 换成实际延迟角，读回 late 侧设置
# get_ccopt_property target_skew -delay_corner HoldDC -early ;# 同样核实另一个角的 early 侧
ccopt_design -check_prerequisites ;# 比较本轮预检和原基线，定位未覆盖的角与冲突
```

星号扩大属性设置范围，不会自动激活视图。不同角若有不同预算，逐角设定并读回，检查更具体的组、树段和引脚配置。完整 CCOpt 的平衡策略还要结合数据路径，不能仅凭写入了 60 ps 宣布目标达成。

**验收。** 每个必选视图记下模式、Delay Corner、Setup 或 Hold 用途、实际读回的目标、预检结果与建树后的偏斜和违例数。只在相同视图里比较两次运行。[第 28 课继续读取 HCLK 报告](/lesson/03-57-innovus-lesson26/#topic-5) · [Innovus 19.11 延迟角属性说明](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=542)

### 十一、Multi-Pass CTS · 四棵树为什么要分两轮做？

假设 HCLK 和 FCLK 的时序很紧，另外两棵树的团队稍后才交付。第一轮先给 HCLK、FCLK 分配驱动单元和布线资源，第二轮在这个结果上接着做 SWCLKTCK、TRACECLKIN。**两轮共用同一份逐步更新的物理设计。** 如果两轮都从空白布局开始，手里会有两份各做了一半的结果。

把三个问题分开问。**MMMC** 决定检查哪些模式和工作条件。**Multi-Pass** 决定这一次先做哪几棵树。**Skew Group** 决定哪些接收点一起平衡。开两个 View 不会自动跑两轮 CTS，HF 和 ST 也只是本例的分组简称。

:::fig cts-pass-plan.svg | 教学示意。两份 Spec 可以一起准备，第二轮的物理起点必须包含第一轮的结果。回到全局后再逐棵查覆盖。
:::

#### 怎样判断值得拆？

| 现场情况 | 怎么选 | 先查什么 |
|---|---|---|
| 四棵树都齐了，共享 MUX 后的一长段线路 | 先做单轮基线 | 哪些 Sink 在两种模式下共用同一分支 |
| 两组约束分开维护，边界清楚 | 从不同 View 各自导出 Spec | 共用的主时钟、生成时钟、门控和模式条件有没有漏 |
| 独立根很简单，想验证手工划分的效果 | 手写树根并核对平衡组 | 根是否真实存在，追踪边界和自动提取结果是否一致 |

如果两组在同一段线上汇合，第二轮换一个驱动器，第一轮的延迟也可能变。先查共享段、跨组时序和剩余布线空间。不能明确保护范围时，保留联合建树方案作比较。

#### 跟做第一步 · 从两份 SDC 生成两份 Spec

原图右侧的角名和 Hold 清单被截断。下面用已有的完整视图清单和工程变量补齐接口，不猜角名。示例针对 Innovus 传统界面 19.10。只在已载入单轮基线、尚未定义 HF/ST 的实验副本运行一次，写入独立的 MMMC 配置脚本。先从原工程取得 SDC 目录 `dataDir` 和已定义的延迟角名 `setupCorner`。两份 SDC 都要保留各自需要的公共定义，文件名按工程修改。

:::figset 原图对照 · 模式、视图与启用清单
cts-pass-modes.png | ① 约束模式指向 SDC。② 视图把模式与延迟角配对。|36,12 64,83
cts-pass-active.png | ① Setup 使用两个视图。② 原图没有展示完整 Hold 清单。|42,46 73,46
:::

```tcl
# 保存原来启用的建立/保持视图，改完要能恢复回来
set baseSetup [all_setup_analysis_views] ;# 保存完整工程原来启用的建立视图
set baseHold [all_hold_analysis_views] ;# 保留原有保持视图，不能照抄截图里被截断的名字
if {![llength $baseSetup] || ![llength $baseHold]} {error "请先准备完整基线"} ;# 缺任一类视图就暂停练习
foreach {pair suffix} {HF H_F ST S_T} { ;# HF 对应 HCLK、FCLK，ST 对应另外两棵树
    set sdc [file join $dataDir "CORTEXM3INTEGRATION.${suffix}.sdc"] ;# 拼出 H_F 或 S_T 的示例文件名
    if {![file readable $sdc]} {error "无法读取 $sdc"} ;# 先确认对应的约束文件可读
    set mode func_$pair ;# 本例让模式与视图同名，两个对象各有用途
    create_constraint_mode -name $mode -sdc_files [list $sdc] ;# 定义这一组读取哪份时序约束
    create_analysis_view -name $mode -constraint_mode $mode -delay_corner $setupCorner ;# 两组用同一角，便于比较
} ;# 完成两组定义
set_analysis_view -setup {func_HF func_ST} -hold $baseHold ;# 临时切换建立视图，保持原有 Hold 覆盖
puts [all_setup_analysis_views] ;# 实际输出应包含两个新视图
puts [all_hold_analysis_views] ;# 对照原清单，确认保持视图仍在
create_ccopt_clock_tree_spec -views {func_HF} -file ccopt_HF.spec ;# 只写 HF 文件，暂不执行
create_ccopt_clock_tree_spec -views {func_ST} -file ccopt_ST.spec ;# 单独写 ST 文件，防止混入其他活动视图
```

**停下来查文件。** 打开两份 Spec，分别找源、平衡组、Sink 例外和 MUX 的有效支路。若 ST 中多出 HCLK，先检查它是不是派生时钟需要的主时钟。不能仅按名字删除。带 `-file` 只写文件，后续用 `source` 载入一次。不写文件时，工具直接在当前会话建立定义。参数按版本核对 [Innovus 19.10 命令参考，第 411～412 页](https://studylib.net/doc/26271566/innovustcr)。

**自测**　两份文件已经生成，为什么查不到新树？因为还没执行 Spec，也没综合。下一步去[第 32 课分两轮实施并验收](/lesson/03-61-innovus-lesson30/#topic-17)。

### 十二、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l25-9.png | 图 10：真实 Innovus 20.10 主界面，标注 Clock / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复[第 26 课](/lesson/03-55-innovus-lesson24/#l26) Clock Tree ECO 完成并保存的数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Timing 菜单，查找时钟与时序报告相关入口。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 先在 Tcl Console 中运行 report_clocks，确认 Primary / Generated Clock。
- 运行 report_ccopt_clock_trees，确认 Clock Tree 数量。
- 运行 report_ccopt_skew_groups，检查各 Mode 下的平衡组。
- 在 CTD 中展开 Clock Tree，观察 Divider / ICG / Mux 附近的时钟路径。

这张空会话截图只用来找菜单入口。分别切换功能与扫描模式，检查同一门控单元下游的时钟脚。

### 十三、常见 Multi-Clock CTS 问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Generated Clock 没有识别 | 缺少 create_generated_clock 或 Master / Source 定义错误 | 检查 SDC、divider source pin 和 report_clocks |
| Generated Clock 频率不对 | divide_by / multiply_by / waveform 设置错误 | 按真实分频 / 倍频电路重新定义 |
| CCOpt 把 Divider 当普通 Sink | 缺少正确的 Generated Clock Tree 关系或 SDC | 检查 create_ccopt_clock_tree_spec 输出 |
| Clock Gate EN 出现时序违例 | ICG gating setup / hold 不满足 | 检查 EN 的 Fan-in Path、ICG Liberty 和 CTS 后真实 Clock Arrival |
| Clock Gate 输出没有继续建树 | 门控单元识别、库属性或 Clock Graph 追踪有问题 | 检查 clock_gating_cells 和 ICG 库模型 |
| 同一 Mux 两个输入都参与平衡 | Case Analysis / Ignore Pin 不正确 | 逐 Mode 检查 Mux 选择和自动 Spec |
| 某些 Sink 不在 Skew Group | Stop / Ignore / Exclude 定义错误 | 检查 Sink Type 和 Skew Group Sink 列表 |
| 不同 Mode 下 Skew 结果不同 | 模式选择和 Delay Corner 不同 | 分别查看每个 Mode / View 的报告 |
| 时钟树追踪进入 Data Path | SDC 缺少 Case Analysis / Stop Propagation | 检查收敛报告和时钟传播边界 |

### 十四、完整 Tcl：Multi-Clock / Generated Clock / Clock Gating 检查模板

下面是教学模板，重点展示顺序和检查点。实际 SDC / MMMC 文件应使用项目已有的 Constraint Mode 和 Analysis View 配置。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl
# Multi-Clock / Generated Clock / Clock Gating CTS
# 教学模板：所有名称必须替换为项目真实对象
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "multiclock_cts_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 1. Save a clean pre-CTS checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/preCTS_multiclock.enc"
# 2. Review clock definitions after loading project MMMC / SDC
# 列出当前约束中的时钟及其定义。
report_clocks
# 3. Optional: explicitly identify ICG cells if required by project
# CCOpt can automatically select appropriate clock gating cells.
# set_ccopt_property clock_gating_cells {ICG_X1 ICG_X2}
# 4. Optional: choose clock-gate delay-buffer location
# set_ccopt_property clock_gate_buffering_location above
# 5. Set sink types BEFORE generating the clock tree specification
# Example only: replace with actual clock-path pins.
# set_ccopt_property -pin u_macro/CLK_OUT sink_type stop
# set_ccopt_property -pin u_special/CLK_IN sink_type ignore
# set_ccopt_property -pin u_shared/CLK_BRANCH sink_type exclude
# 6. Generate the clock tree specification from active SDC / MMMC
# 按当前时钟和属性生成 CCOpt 时钟树规范。
create_ccopt_clock_tree_spec
# 7. Run ONE project-approved CTS mode
# Option A: standalone CTS
# ccopt_design -cts
# Option B: full CCOpt
# ccopt_design
# 8. Report clock trees and skew groups
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 9. Post-CTS timing checks
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS \
    -outDir "$rpt_dir/setup"
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold"
# 10. Save reviewed database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_multiclock_reviewed.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "MULTI-CLOCK CTS REVIEW FINISHED: $run_id"
```

**非常重要** 不要同时运行 ccopt_design -cts 和完整 ccopt_design。选用哪一种取决于项目 Flow。也不要在没有确认 ICG / Pin 类型的情况下取消注释所有可选配置。

**实机对照 ·** 保持起终点不变，分别载入功能和扫描视图的路径列表。若有一侧缺失，沿门控和模式条件追查。

:::fig stage3-project-timing-debug-window.png | 《04 innovus项目》原始 Innovus Timing Debug 界面。①从顶部菜单打开调试工具。②核对调试窗口顶部的范围。③从路径列表选一条明确的路径。④到版图复核其物理走向。
28,24
71,47
65,82
21,37
:::

:::lab 上机练一遍
1. 恢复 Post-CTS 数据库，记录 Top Name、Run ID、Innovus 20.10 版本。
2. 保存 preCTS_multiclock.enc 或本课分析分支 Checkpoint。
3. 运行 report_clocks，记录所有 Primary Clock 和 Generated Clock。
4. 选择一个 Divider，核对其 Master Clock、Source Pin、Output Pin 和 divide_by 比例。
5. 计算一个 divide_by 2 Generated Clock 的理论周期和频率。
6. 检查 ICG 实例，记录 CLK、EN、GCLK 的真实 Liberty Pin 名称。
7. 确认 ICG 是否具有正确的 gating setup / hold timing arcs。
8. 检查控制 ICG EN 的 Fan-in Register 到 EN 的 Timing Path。
9. 确认 CCOpt 能正确识别 Clock Gating Cells。
10. 检查特殊时钟 Pin 的 Stop / Ignore / Exclude 定义。
11. 分别查看 func / scan / test 等 Constraint Mode 下的 Mux Case Analysis。
12. 生成 create_ccopt_clock_tree_spec，并检查 Clock Tree / Skew Group 结构。
13. 执行项目批准的 ccopt_design 模式，保存 Innovus Log。
14. 生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
15. 在所有相关 Mode / Corner 下运行 Setup / Hold Timing。
16. 保存最终数据库、时钟树报告、Skew Group 报告和关键路径截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 忘记定义 generated clock，工具把它当成独立主时钟
**现象**：设计里有 div_clk（主时钟二分频），SDC 只定义了主时钟。CTS 跑完发现跨这两个时钟的路径时序很奇怪。

**事实**：没有 `create_generated_clock`，工具不知道 div_clk 和主时钟的**相位关系**。它会当成一个完全独立的时钟处理。

**后果**：
- 跨域路径的时序算错（可能假通过）；
- 两棵树分别建、各自定目标，做完发现互相不对齐；
- hold 分析完全失真。

**做法**：所有分频/倍频/门控后产生的时钟，都必须用 `create_generated_clock -source <源时钟> -divide_by N` 显式定义。
:::

:::pitfall 改了 sink_type，怎么还有时钟到下游？
**原因** 物理网表、CTS 追踪图和 STA 传播模型分别回答电气连接、如何建树、如何算时序。Stop 设置不当可能让下游漏建或漏平衡，单凭它不能断定网线断开。

**做法** 先查当前模式和时钟弧，再在 Spec 核对平衡组成员，最后用实际时钟路径查下游接收脚。缺少一项证据就先保留原版。
:::

:::pitfall 把低电平透明误记成 EN 整个低电平都不能变
**做法** 低电平透明型锁存器允许在透明阶段更新使能。重点核对关窗时刻附近的库检查、测试旁路、时钟极性和输出脉宽。
:::

:::pitfall 域内偏斜小，跨域就一定没问题吗？
**做法** 先查两个时钟的同步关系和有效边沿。若二者有确定关系，800 ps 和 1200 ps 的延迟相差 400 ps，要结合数据方向、相位和实际路径判断影响，不能把 400 ps 自动当作抖动预算。若异步则复核 CDC 结构和例外范围。
:::

:::quiz
定义了十几个视图，再把目标设到所有延迟角，就能证明所有视图都参加 CTS 吗？|不能。查活动 Setup 和 Hold 清单、每个角的有效属性和本轮预检与结果报告。
共享段加长 20 ps，为什么 SG1 和 SG2 的偏斜往相反方向变化？|两个组的独用分支一个晚到，一个早到。让共享接收脚一起晚到，它们会靠近前者、远离后者。
一个点不需要参与延迟平衡，是否应该直接将它从时钟树排除？|先确认是否仍需按时钟处理电气约束，以及是否要追到下游。不平衡、停止追踪和完全排除是不同选择。
MUX 输出只选一个时钟，能直接把两个源时钟全局互斥吗？|先检查 MUX 外是否还存在有效交互。按模式和实际互斥范围约束，切换安全也需单独验证。
两种二分频都是 50 MHz，就能共用相同的首个捕获沿吗？|还要核对父时钟、有效沿与复位初值。本例首个上升沿可能相差 10 ns。
SE 选择 D 时，一定是正常工作模式吗？|不一定。典型扫描捕获也会从 D 采集响应，还要看测试控制和时钟脉冲。
移位时门控后整支没有时钟，第一步查什么？|沿门控输入和输出核对传播，检查测试旁路、有效极性及模式约束。
:::

:::check
- 能核对工程视图、活动视图和不同延迟角上的 CTS 目标
- 能区分扫描移位与捕获，并解释为什么 SE 不能代替门控测试使能检查。
- 能解释芯片为什么需要多个时钟域
- 能写出 create_generated_clock 并指明源时钟与分频关系
- 能说清不定义 generated clock 会导致哪些错误
- 能解释 clock gating 省功耗的原理与占比
- 能说清 EN 端为什么要检查时序、检查什么
- 能解释 Stop、Ignore、Exclude、Through 和 Min 的用途，并复核下游时钟和分组
- 知道多时钟域要用 balance group 对齐域间 latency
:::
