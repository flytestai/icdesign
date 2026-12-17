---
id: 03-49-innovus-lesson18
no: 52
stage: 3
title: 第 20 课时｜CTS 前置条件与时钟约束检查
en: Lesson 20: CTS Prerequisites and Clock Constraint Checks
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 检查 SDC、MMMC 和时钟接收脚。对照驱动档位、阈值电压与供电电压，结合 PPA 和 CCOpt 过滤结果选时钟单元。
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

:::goal 能写出正确的 create_clock（周期、波形、名称）；能判断什么时候需要 create_generated_clock，以及它和主时钟的关系；能检查 SDC 里的时钟约束有没有问题（周期对不上、时钟名在网表里不存在、generated clock 的源没定义）；能说清 CTS 前必须确认的五项前置条件；能解释为什么 CTS 需要 MMMC 的多 view 支持；能筛出 CTS 可用的 clock buffer / inverter 列表，并知道为什么有些单元不能用于时钟树。
:::
:::scene 在正式建树前，先确认时钟约束、模式、接收脚和可用单元。即使 Tcl 成功执行，候选单元也可能在某个工作角被过滤掉。
:::

### 一、CTS 开始前必须具备哪些条件？

CTS 不是打开数据库就直接运行 ccopt_design。正式运行前，至少要确认以下五项。

| 检查项目 | 必须确认的内容 |
|---|---|
| Placement | 上一阶段已完成合法性和拥塞验收 |
| SDC | 所有主时钟、Generated Clock 定义正确 |
| MMMC | Setup / Hold 分析视图已经建立 |
| Clock Cells | CTS 可用的 Buffer、Inverter、Clock Gate 已确认 |
| Clock Plan | Clock Source、Sink、时钟域和目标已明确 |

#### 1.1 为什么要先检查 SDC？

假设设计中有两个时钟：clk_sys 是系统主时钟；clk_div2 是由分频触发器产生的二分频时钟。如果只定义 clk_sys，没有定义 clk_div2，工具就可能无法正确识别分频后的时钟域。

- Clock Tree 的生成
- Clock Sink 的识别
- Skew Group 的划分
- Setup / Hold 分析
- CTS 后的时钟延迟计算

#### 1.2 CTS 前和 CTS 后的时钟模式

| 阶段 | 时钟模式 | 说明 |
|---|---|---|
| Pre-CTS | Ideal Clock | 时钟网络尚未建立，通常使用理想时钟模型 |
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

### 二、SDC 主时钟：create_clock

create_clock 是整个 CTS 流程的基础命令之一。它告诉工具时钟从哪里进入、时钟名称、周期、上升沿和下降沿。

#### 2.1 主时钟定义示例

先在时钟源上选两个连续的同向边沿。第一次上升在 0 ns，下一次上升在 10 ns，周期就是 10 ns。频率 f＝1/T，若周期用 ns，频率用 MHz，就算 1000 ÷ 10 ＝ 100 MHz。中间的下降沿决定高电平结束的时刻。若占空比为 50%，它在 5 ns。上升到下降仅经过半个周期。

现在换成项目示例的 2 ns 主时钟。以下命令假设当前时间单位是 ns，输入端口确实名为 clk_sys。

```tcl
create_clock -name clk_sys -period 2.0 -waveform {0.0 1.0} [get_ports clk_sys] ;# 在输入端定义 500 MHz 主时钟，第 0 ns 上升、第 1 ns 下降、第 2 ns 再次上升。
```

:::fig stage3-l18-1.png | 图 1 · 先找相邻上升沿的距离，再看高电平宽度。周期 2 ns，占空比 50%。
:::

#### 2.2 从时钟定义找到发射沿和捕获沿

`-name` 是时钟对象名，`get_ports` 找到的是物理设计中的端口。两者可以同名，含义不同。`-waveform` 定义源时钟的上升和下降时刻，实际触发边沿由接收单元决定。

| 时钟源边沿 | 常规同沿上升触发路径 | 上升发射、下降捕获路径举例 |
|---|---|---|
| 0 ns | 发射新值，同时检查这一拍的保持 | 发射新值 |
| 1 ns | 下降沿，通常不会让正沿 DFF 采样 | 可能是用于 Setup 的捕获沿 |
| 2 ns | 下一上升沿检查 Setup | 下一个发射沿 |

同一个 2 ns 周期，有效边沿之间可用的时间未必都是 2 ns。实际检查时先确认路径两端的时钟、极性、相位与时序例外，再读 Arrival 和 Required。

#### 2.3 CTS 还需要关注哪些时钟约束？

```tcl
# 设置时钟不确定性（教学示例）
# 为对应时钟设置 Setup 或 Hold 的不确定度。
set_clock_uncertainty -setup 0.05 [get_clocks clk_sys]
# 为对应时钟设置 Setup 或 Hold 的不确定度。
set_clock_uncertainty -hold  0.02 [get_clocks clk_sys]
# 设置时钟最大转换时间（教学示例）
# 为指定时钟或数据对象设置最大过渡时间。
set_max_transition 0.10 [get_clocks clk_sys]
```

| 约束 | 作用 |
|---|---|
| set_clock_uncertainty | 影响时序预算 |
| set_max_transition | 限制时钟网络转换时间 |
| set_clock_latency | 描述时钟到达时间假设 |

**数值提醒** 以上数值只是演示，不能直接当成 40nm PDK 的实际约束。CTS 会根据活动 SDC 提取最大转换时间和时钟网络延迟目标。

#### 2.4 抖动、偏斜和不确定度，怎么避免重复扣时间？

看同一个时钟脚，连续几次实际边沿相对预期位置有波动，这是 Jitter。比较同一个源边沿传到两个时钟脚的时间差，这是 Skew。分析时另外扣掉的项目预算是 Uncertainty。第 17 课用的 Usetup 和 Uhold 分别为 50、10 ps，本节命令的 0.05、0.02 ns 则是另一个工程示例，分别等于 50、20 ps。

Pre-CTS 可能先给尚未实现的树留出偏斜预算。Post-CTS 使用传播时钟后，先核对项目方法里哪些分量已被实际时钟路径覆盖，再决定需要保留的抖动和其他裕量。不要直接把整项归零，也不要把同一分量扣两次。

#### 2.5 一条慢路径，可以直接给它两拍吗？

在波形上先圈出第 0、1、2 拍。假设时钟周期 2 ns，第 0 拍送出一个结果。如果第 1 拍下游就要使用它，这条路径现在就要满足单周期要求。改 SDC 不会让接收寄存器自动停一拍。若协议和 RTL 已保证源在中间一拍保持有效，接收端只在第 2 拍接收，才有依据讨论两周期 Setup。

:::placecase edges
同钟同沿，发射边沿固定在 0 ns。单周期 Setup 看 2 ns，改成两周期后看 4 ns。要保留原同沿 Hold，需要核对配对设置。
:::

**抓住截图中容易抄错的地方。** 第一行指定了 `-setup`，第二行只重复了数字 2，缺少明确的 `-hold`。不能把它当作配套的保持约束。图中两个通配符可能覆盖多组寄存器，先展开名单，逐条确认使能关系。

| 同时钟、同上升沿示例 | Setup 检查 | Hold 检查 | 要求的功能证据 |
|---|---|---|---|
| 每拍接收 | 0 → 2 ns | 0 → 0 ns | 默认单周期 |
| 只设 Setup 2 | 0 → 4 ns | 常见默认关系变为 0 → 2 ns | 先核对最小延时报告是否意外收紧 |
| Setup 2 配 Hold 1 | 0 → 4 ns | 0 → 0 ns | 只在第 0、2、4 拍等使能，中间一拍不采该结果 |
| Setup 3 配 Hold 2 | 0 → 6 ns | 0 → 0 ns | 原例在第 0、3、6 拍更新和接收，中间两拍不采该结果 |

边沿间隔不是净数据预算，还要考虑时钟到达、CK→Q、库要求和不确定度。这里的 N 与 N−1 配对仅针对同钟同沿、要恢复原同沿 Hold 的例子。工具也可能平移发射和捕获沿来显示等价关系。不同频率、相位、边沿或 `-start`、`-end` 条件需要重新推导。[AMD UG903 多周期边沿说明](https://docs.amd.com/r/en-US/ug903-vivado-using-constraints/set_multicycle_path-Syntax)

**先选唯一的一对对象。** 下面是常见 SDC 形式，假设项目确认了各只有一个匹配的简单寄存器。实际工程要按本版命令帮助确认对象类型和目标约束模式。两条改约束的命令默认注释，审查通过后才能成对试验。

```tcl
set src [get_cells {u_ctrl/launch_reg}] ;# 用已经确认发射使能的源寄存器替换。
set dst [get_cells {u_ctrl/capture_reg}] ;# 换成只隔拍接收该结果的目的寄存器。
if {[sizeof_collection $src] != 1 || [sizeof_collection $dst] != 1} {error "需要唯一的起点和终点"} ;# 范围不明就停止。
puts [list [get_object_name $src] [get_object_name $dst]] ;# 记录所选实例，逐个核对功能。
# set_multicycle_path 2 -setup -from $src -to $dst ;# 只对已批准的两拍功能关系设置建立检查。
# set_multicycle_path 1 -hold -from $src -to $dst ;# 本例将保持检查配回原同沿。
```

**实操怎么收尾？** 先保存原报告，再用同一模式、同一视图和同一对端点对比 Setup 与 Hold 的全时钟路径。核对实际边沿、例外命中对象、原本应单周期的相邻位、其他模式的覆盖和未约束路径。若 RTL、波形、验证结果或设计负责人不能确认中间那拍不会用数据，保留单周期检查。

#### 2.6 Multi-cycle 和 False Path 有什么不同？

- **多周期路径仍要算。** 数据会被接收，功能规定它可以晚几拍到。所以需要说明究竟在哪一拍采样。
- **False Path 在指定范围内排除时序检查。** 例如某功能模式下，互斥选择条件保证这条组合路径不可能被激活。先检查模式约束能否准确表达，再讨论是否需要例外。切换到测试模式可能重新有效。
- **慢、难修、跨时钟都不能单独证明路径为假。** 异步跨域还要审查 CDC 结构、同步器、握手和必要的物理约束。错误地扩大例外范围会让真实问题从报告里消失。

面试时可以这样答：“我先问下一拍会不会用。如果要用，我回到数据路径和时钟路径找原因。如果隔拍才用，我拿使能波形确认采样关系，再检查 Setup 和 Hold 的实际边沿。只有证明这条路径在指定模式下无需做相应检查，我才申请例外。” [AMD UG903 时序例外分类](https://docs.amd.com/r/2026.1-English/ug903-vivado-using-constraints/About-Timing-Exceptions)

### 三、Generated Clock：派生时钟

在实际芯片中，时钟并不一定全部来自外部输入端口。有些时钟通过分频器、PLL、时钟选择器、Clock Gate 或其他时钟逻辑电路产生。这些时钟通常需要使用 create_generated_clock 定义。

#### 3.1 为什么需要 Generated Clock？

假设设计中有一个二分频电路，主时钟周期 2 ns，经过二分频后，派生时钟周期为 4 ns。

:::fig stage3-l18-2.png | 图 2：主时钟经过分频触发器产生 Generated Clock 的结构示意图。
:::

| 时钟 | 周期 | 频率 |
|---|---|---|
| clk_sys | 2 ns | 500 MHz |
| clk_div2 | 4 ns | 250 MHz |

#### 3.2 Generated Clock 的 SDC 写法

```tcl
# 先定义主时钟
# 第 1 行　在指定端口或对象上创建基础时钟。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　给主命令传入 -period 这一配置项。
# 第 4 行　查询具体设计对象，并把查询结果作为前一选项的参数。
create_clock \
    -name clk_sys \
    -period 2.0 \
    [get_ports clk_sys]
# 再定义二分频时钟
# 第 1 行　定义与源时钟相关的生成时钟。
# 第 2 行　给主命令传入 -name 这一配置项。
# 第 3 行　指定时钟或信号的来源端点。
# 第 4 行　关联生成时钟所参考的源时钟。
# 第 5 行　按给定倍率降低生成时钟频率。
# 第 6 行　查询具体设计对象，并把查询结果作为前一选项的参数。
create_generated_clock \
    -name clk_div2 \
    -source [get_pins u_div/CK] \
    -master_clock [get_clocks clk_sys] \
    -divide_by 2 \
    [get_pins u_div/Q]
```

#### 3.3 参数解释

| 参数 | 含义 |
|---|---|
| -name clk_div2 | 新时钟名称 |
| -source | 派生时钟的源时钟 Pin |
| -master_clock | 指定主时钟 |
| -divide_by 2 | 二分频 |
| get_pins u_div/Q | Generated Clock 所在的输出 Pin |

如果多个时钟定义在同一个 Pin 上，可能还需要使用 -add 和明确的 -master_clock，不能简单覆盖已有时钟定义。

#### 3.4 一个非常重要的 CTS 知识点

CCOpt 需要识别哪个时钟是主时钟、哪个时钟是分频产生的时钟、分频器输入属于哪棵时钟树、分频器输出是否产生另一棵时钟树，以及哪些 Sink 应该被平衡。

**重要** 如果没有正确识别顺序逻辑分频器输出的 Generated Clock，CTS 可能把分频器当成普通 Sink，而不是正确识别它的时钟生成关系。组合逻辑 MUX 输出也不一定要单独定义为 Generated Clock，必须结合实际时钟路径和模式约束判断。

### 四、SDC 时钟约束检查实战

定义主时钟和派生时钟后，还需要检查整个设计的时钟定义是否完整。

#### 4.1 查看当前时钟列表

```tcl
# 查看当前设计所有时钟
# 列出当前约束中的时钟及其定义。
report_clocks
```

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

#### 6.3 Sink Type 六种类型

:::fig stage3-l18-4.png | 图 4：CCOpt Sink Type 分类示意图。
:::

| Sink Type | 含义 |
|---|---|
| auto | CCOpt 自动判断，默认类型 |
| through | 穿过该 Pin 继续追踪时钟树 |
| stop | 在该 Pin 停止向下追踪 |
| ignore | 停止追踪且不平衡该 Pin 的插入延迟 |
| min | 保持该 Pin 的最小插入延迟 |
| exclude | 从 Clock Tree 中排除 |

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

#### 6.5 特殊 Pin 设置示例

```tcl
# 仅为教学示例
# 第 1 行　指定该 Pin 的时钟追踪或平衡行为。
# 第 2 行　给主命令传入 -pin 这一配置项。
set_ccopt_property sink_type ignore \
    -pin {u_clkmux/I1}
```

**特别重要** sink_type 必须在 create_ccopt_clock_tree_spec 之前确定。不要为了让 Sink 数量看起来正确，就随意把普通寄存器 Clock Pin 设置为 ignore 或 exclude。

### 七、CTS Buffer / Inverter 单元选择

CTS 不是任意找一个 BUF 或 INV 就可以使用。必须从 40nm PDK 的 Liberty 和 LEF 中筛选符合时钟树要求的单元。

| 单元类别 | CCOpt 属性 | 作用 |
|---|---|---|
| Clock Buffer | buffer_cells | 时钟缓冲和驱动 |
| Clock Inverter | inverter_cells | 时钟反相及驱动 |
| Clock Gating Cell | clock_gating_cells | 时钟门控结构 |
| Delay Cell | delay_cells | 特定时钟延迟调整场景 |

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

#### 7.2 配置 Buffer / Inverter

```tcl
# 示例名称必须替换为真实 PDK 单元
# 第 1 行　给 CCOpt 配置允许使用的时钟 Buffer 清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 4 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property buffer_cells {
    <CLKBUF_X2>
    <CLKBUF_X4>
    <CLKBUF_X8>
}
# 第 1 行　给 CCOpt 配置允许使用的时钟反相器清单。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property inverter_cells {
    <CLKINV_X2>
    <CLKINV_X4>
}
```

尖括号表示需要替换的占位符，不是实际单元名。

#### 7.3 查看当前 CTS 单元配置

```tcl
# 查看 CTS 当前使用的 buffer 列表
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property buffer_cells
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property inverter_cells
# 查询实际 CCOpt 属性或该属性的帮助。
get_ccopt_property clock_gating_cells
```

#### 7.4 检查为什么单元被过滤

```tcl
# 查看某个单元被排除出时钟树的原因
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type buffer \
    -file reports/cts_buffer_filter.rpt
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type inverter \
    -file reports/cts_inverter_filter.rpt
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type clock_gate \
    -file reports/cts_clock_gate_filter.rpt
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
# 示例：替换成实际 PDK 中合法的 ICG 单元
# 第 1 行　给 CCOpt 配置时钟门控单元候选。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 4 行　为上一行的 Tcl 列表或多行参数提供这一项。
set_ccopt_property clock_gating_cells {
    <ICG_X1>
    <ICG_X2>
    <ICG_X4>
}
```

#### 8.3 检查 Clock Gate

```tcl
# 查看某个单元被排除出时钟树的原因
# 第 1 行　报告时钟库单元被排除的原因。
# 第 2 行　限制候选单元类别。
# 第 3 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_cell_filtering_reasons \
    -cell_type clock_gate \
    -file reports/cts_clock_gate_filter.rpt
```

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
把 RVT X2 换成 LVT X2，电源电压也要跟着改吗？|没有这个推论。变的是阈值版本。核对库和供电域兼容性，复查快角 Hold、漏电与边沿。
Setup 写 2，再重复一行 2，能恢复原同沿 Hold 吗？|不能据此确认。示例同钟同沿恢复原 Hold 时配套使用 Hold 1，再复核实际检查边沿。
时序差 200 ps，能用 False Path 吗？|差多少不能证明路径无效。必须有功能或模式证据支持例外并核实覆盖范围。
10 ns 周期、50% 占空比的时钟，频率和高电平宽度分别是多少？|100 MHz 和 5 ns。频率按相邻同向边沿计算。
同一源边沿到两个 CK 引脚时间不同，和同一个 CK 的边沿随周期波动有什么区别？|前者是 Skew，后者是 Jitter。Uncertainty 是项目给时序分析的预算。
每拍都要采的数据，能因 Setup 差 30 ps 就声明多周期吗？|不能。先要有功能使能或协议证据，还要复核适用对象和 Setup、Hold 两种边沿。
:::

:::check
- 能写出正确的 create_clock，说清周期/波形各自的作用
- 能用一张电路图区分分频 Q 输出和普通 ICG 输出，并验证各自的时钟传播与检查
- 能检查 SDC 时钟名与网表端口是否一致
- 能说清 Clock Uncertainty 设大设小各有什么问题
- 能解释 CTS 为什么需要多 view，只在 setup view 调好会出什么问题
- 能筛出可用的 clock buffer / inverter 列表，并说出几类不能用的单元
- 能列出 CTS 前的五项前置条件并逐条确认
:::
