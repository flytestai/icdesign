---
id: 03-49-innovus-lesson18
no: 50
stage: 3
title: 第 20 课时｜CTS 前置条件与时钟约束检查
en: Lesson 18: CTS Prerequisites and Clock Constraint Checks
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: CTS 不是打开数据库就直接运行 ccopt_design。正式运行前，至少要确认以下五项。
---

## 第 20 课时｜CTS 前置条件与时钟约束检查 {#l20}

:::goal 能写出正确的 create_clock（周期、波形、名称）；能判断什么时候需要 create_generated_clock，以及它和主时钟的关系；能检查 SDC 里的时钟约束有没有问题（周期对不上、时钟名在网表里不存在、generated clock 的源没定义）；能说清 CTS 前必须确认的五项前置条件；能解释为什么 CTS 需要 MMMC 的多 view 支持；能筛出 CTS 可用的 clock buffer / inverter 列表，并知道为什么有些单元不能用于时钟树。
:::
:::scene CTS 是后端流程里**最不能返工**的一步。它一旦建错，后面 OptCTS、route 全建立在错的基础上；而且时钟树改起来比布局改起来难十倍。所以在跑 `ccopt_design` 之前，必须把前置条件逐条确认——**SDC 对不对、时钟名在网表里存不存在、buffer 列表能不能用、MMMC 有没有配全**。这一课就是跑之前的那张检查表。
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
由主时钟经分频、倍频、或经过某个逻辑单元后产生的时钟（比如 div_clk、经过 ICG 的门控时钟）。用 `create_generated_clock` 定义，必须指明它的源时钟和分频关系，工具才能正确算出相位关系。
:::

:::term Clock Uncertainty | 时钟不确定性
给时钟加的一个「保险余量」，覆盖 jitter（抖动）、skew 余量、以及模型误差。setup 和 hold 各有自己的 uncertainty，写小了时序会假通过，写大了会过度悲观。
:::

### 二、SDC 主时钟：create_clock

create_clock 是整个 CTS 流程的基础命令之一。它告诉工具时钟从哪里进入、时钟名称、周期、上升沿和下降沿。

#### 2.1 主时钟定义示例

假设设计中有一个外部输入时钟：Clock Port = clk_sys；Clock Period = 2 ns；Frequency = 500 MHz；Duty Cycle = 50%。

```tcl
# 创建主时钟
create_clock \
    -name clk_sys \
    -period 2.0 \
    -waveform {0.0 1.0} \
    [get_ports clk_sys]
```

#### 2.2 每个参数是什么意思？

| 参数 | 含义 |
|---|---|
| -name clk_sys | 时钟名称 |
| -period 2.0 | 时钟周期为 2 ns |
| -waveform {0.0 1.0} | 上升沿 0 ns，下降沿 1 ns |
| [get_ports clk_sys] | 指定时钟输入端口 |

:::fig stage3-l18-1.png | 图 1：500 MHz 主时钟波形教学示意，周期 2 ns，占空比 50%。
:::

频率计算：

f = 1 / T = 1 / 2 ns = 500 MHz

#### 2.3 CTS 还需要关注哪些时钟约束？

```tcl
# 设置时钟不确定性（教学示例）
set_clock_uncertainty -setup 0.05 [get_clocks clk_sys]
set_clock_uncertainty -hold  0.02 [get_clocks clk_sys]
# 设置时钟最大转换时间（教学示例）
set_max_transition 0.10 [get_clocks clk_sys]
```

| 约束 | 作用 |
|---|---|
| set_clock_uncertainty | 影响时序预算 |
| set_max_transition | 限制时钟网络转换时间 |
| set_clock_latency | 描述时钟到达时间假设 |

**数值提醒** 以上数值只是演示，不能直接当成 40nm PDK 的实际约束。CTS 会根据活动 SDC 提取最大转换时间和时钟网络延迟目标。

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
create_clock \
    -name clk_sys \
    -period 2.0 \
    [get_ports clk_sys]
# 再定义二分频时钟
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
getAnalysisMode -clockPropagation
```

**不要盲目修改** CTS 前通常应保持项目要求的 Ideal Clock 分析模式。不要为了消除某个时钟警告，直接对全部时钟执行 set_propagated_clock。

#### 4.4 Clock MUX 与多模式时钟

假设芯片有两个时钟：clk_func 功能时钟；clk_scan 扫描测试时钟。两者通过 MUX 选择。

```tcl
# 功能模式示例
set_case_analysis 0 [get_ports scan_mode]
# 扫描模式示例
set_case_analysis 1 [get_ports scan_mode]
```

实际 scan_mode 端口名称、MUX 结构和 Case Analysis 必须根据网表和测试模式确定，不能直接照抄。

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
create_library_set -name lib_slow -timing {<SLOW_LIB_FILES>}
create_library_set -name lib_fast -timing {<FAST_LIB_FILES>}
# 2. 创建 Constraint Mode
create_constraint_mode -name func_mode \
    -sdc_files {functional.sdc}
# 3. 创建 RC Corner
create_rc_corner -name rc_worst \
    -cap_table {<RCMAX_CAP_TABLE>}
create_rc_corner -name rc_best \
    -cap_table {<RCMIN_CAP_TABLE>}
# 4. 创建 Delay Corner
create_delay_corner -name dc_setup \
    -library_set lib_slow -rc_corner rc_worst
create_delay_corner -name dc_hold \
    -library_set lib_fast -rc_corner rc_best
# 5. 创建 Analysis View
create_analysis_view -name func_setup \
    -constraint_mode func_mode -delay_corner dc_setup
create_analysis_view -name func_hold \
    -constraint_mode func_mode -delay_corner dc_hold
# 6. 激活 Setup / Hold View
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
get_ccopt_clock_trees *
get_ccopt_clock_tree_sinks
get_ccopt_skew_groups *
```

#### 6.5 特殊 Pin 设置示例

```tcl
# 仅为教学示例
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

#### 7.1 为什么不能使用任意普通 Buffer？

- Rise / Fall 延迟不平衡。
- 驱动能力不满足时钟负载要求。
- 最大 Capacitance 不满足时钟频率要求。
- 单元高度不符合物理放置限制。
- 缺少完整的时序模型。
- LEF 和 Liberty 信息不一致。
- 在部分 MMMC View 中不可用。

:::fig stage3-l18-5.png | 图 5：CTS 单元从候选列表到 CCOpt Filtering 的筛选流程。
:::

#### 7.2 配置 Buffer / Inverter

```tcl
# 示例名称必须替换为真实 PDK 单元
set_ccopt_property buffer_cells {
    <CLKBUF_X2>
    <CLKBUF_X4>
    <CLKBUF_X8>
}
set_ccopt_property inverter_cells {
    <CLKINV_X2>
    <CLKINV_X4>
}
```

尖括号表示需要替换的占位符，不是实际单元名。

#### 7.3 查看当前 CTS 单元配置

```tcl
# 查看 CTS 当前使用的 buffer 列表
get_ccopt_property buffer_cells
get_ccopt_property inverter_cells
get_ccopt_property clock_gating_cells
```

#### 7.4 检查为什么单元被过滤

```tcl
# 查看某个单元被排除出时钟树的原因
report_ccopt_cell_filtering_reasons \
    -cell_type buffer \
    -file reports/cts_buffer_filter.rpt
report_ccopt_cell_filtering_reasons \
    -cell_type inverter \
    -file reports/cts_inverter_filter.rpt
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
set_ccopt_property clock_gating_cells {
    <ICG_X1>
    <ICG_X2>
    <ICG_X4>
}
```

#### 8.3 检查 Clock Gate

```tcl
# 查看某个单元被排除出时钟树的原因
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
set_ccopt_property target_max_trans 100ps
```

#### 9.2 设置 Skew Target

```tcl
# 教学示例，不代表项目推荐值
set_ccopt_property target_skew 50ps
```

这两个数值不能直接照搬，必须结合时钟周期、目标频率、工艺库、Clock Buffer 能力、RC Corner 和项目 CTS 规范。

**模式提醒** ccopt_design 和 ccopt_design -cts 的优化模式有所不同，target_skew 的使用也要结合当前模式和 Skew Group 配置判断。

#### 9.3 生成 Clock Tree Specification

```tcl
# 生成 CCOpt Clock Tree Specification
create_ccopt_clock_tree_spec \
    -file reports/ccopt_spec.tcl
```

如果使用 -file 输出 Tcl Spec，按照对应流程将其加载一次：

```tcl
# 把之前生成并人工检查过的 spec 读回来
source reports/ccopt_spec.tcl
```

**注意** 生成 Spec 和执行 Spec 是两个不同动作。不要反复 source 同一个已经加载的 Spec。

#### 9.4 检查生成了哪些 Clock Tree

```tcl
# 查看所有 Clock Tree
get_ccopt_clock_trees *
# 查看所有 Skew Groups
get_ccopt_skew_groups *
# 查看 Clock Tree Sinks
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
- 恢复第十六课交付的 Placement 数据库。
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
report_clocks
# 检查时钟相关约束
check_timing -type clocks -verbose
# 查看时钟传播模式
getAnalysisMode -clockPropagation
```

如果本机 20.10 的 check_timing 不支持上述检查类型，使用本机帮助中支持的时钟检查选项。

#### 11.2 第二步：检查 MMMC

```tcl
# 查看当前活动分析视图
getAnalysisMode
```

还需要检查 MMMC Browser 中的 Setup View、Hold View、Library Set、Constraint Mode 和 Delay Corner。

#### 11.3 第三步：配置 CTS 单元

```tcl
# 使用真实 PDK 单元替换占位符
set_ccopt_property buffer_cells {
    <CLKBUF_X2>
    <CLKBUF_X4>
}
set_ccopt_property inverter_cells {
    <CLKINV_X2>
    <CLKINV_X4>
}
set_ccopt_property clock_gating_cells {
    <ICG_X1>
    <ICG_X2>
}
```

#### 11.4 第四步：检查单元筛选结果

```tcl
# 查看某个单元被排除出时钟树的原因
report_ccopt_cell_filtering_reasons \
    -cell_type buffer \
    -file reports/buffer_filter.rpt
report_ccopt_cell_filtering_reasons \
    -cell_type inverter \
    -file reports/inverter_filter.rpt
report_ccopt_cell_filtering_reasons \
    -cell_type clock_gate \
    -file reports/clock_gate_filter.rpt
```

#### 11.5 第五步：生成 Clock Tree Spec

```tcl
# 由当前 SDC 自动生成 clock tree specification
create_ccopt_clock_tree_spec \
    -file reports/ccopt_spec.tcl
source reports/ccopt_spec.tcl
```

#### 11.6 第六步：检查时钟树和 Sink

```tcl
# 列出所有时钟树名称
get_ccopt_clock_trees *
get_ccopt_skew_groups *
get_ccopt_clock_tree_sinks
get_ccopt_property buffer_cells
get_ccopt_property inverter_cells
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
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | create_clock 的作用是什么？ | 定义主时钟的源、周期和波形 |
| 2 | create_generated_clock 的作用是什么？ | 定义由主时钟派生出来的新时钟 |
| 3 | 为什么分频器输出需要 Generated Clock？ | 让工具正确识别分频关系和时钟生成路径 |
| 4 | MMMC 的四个核心对象是什么？ | Library Set、Constraint Mode、Delay Corner、Analysis View |
| 5 | 为什么 CTS 前通常使用 Ideal Clock？ | 真实时钟树尚未建立 |
| 6 | 普通 DFF 的 CK Pin 通常属于哪种 Sink Type？ | 通常由 CCOpt 自动识别，默认 auto |
| 7 | Through 与 Ignore 有什么区别？ | Through 继续追踪时钟树；Ignore 不继续追踪且不平衡该 Pin |
| 8 | 为什么 Buffer 需要同时检查 LEF 和 Liberty？ | 必须同时具备合法物理信息和有效时序模型 |
| 9 | report_ccopt_cell_filtering_reasons 有什么作用？ | 查看候选 CTS 单元被过滤的原因 |
| 10 | 为什么不能随意修改 sink_type？ | 会改变时钟树追踪边界和 Sink 平衡关系 |
| 11 | create_ccopt_clock_tree_spec 的作用是什么？ | 根据活动时序约束生成时钟树规范 |
| 12 | 生成 Spec 后是否应该直接运行 ccopt_design？ | 不是，应先检查 Tree、Skew Group、Sink 和 Cell 配置 |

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

**做法**：所有分频、倍频、门控后产生的时钟，都要用 `create_generated_clock` 显式定义，并指明 `-source`（源时钟）和 `-divide_by`（分频比）。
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
create_clock 必须写清哪三件事？写错了会怎样？| 时钟名、周期（-period）、波形（-waveform，上升/下降沿时刻）。周期写错全盘皆错——所有时序分析都基于周期，周期偏小会假违例，偏大会假通过，芯片做出来跑不到目标频率。
create_generated_clock 和 create_clock 的区别是什么？什么时候必须用前者？| create_clock 定义主时钟（从端口进来）；create_generated_clock 定义由主时钟派生出来的时钟（分频、倍频、门控后）。所有非直接从端口进来的时钟都必须用 generated 定义，因为它要指明与主时钟的相位关系。
SDC 里的时钟名和网表端口名对不上会有什么后果？| 这个时钟等于没定义，被它驱动的所有路径都变成「无约束」，时序分析根本不检查。报告看起来一片绿，实际上什么都没验。要先 get_ports 查实际名字。
为什么 CTS 需要 MMMC 多 view 支持？| 因为同一个设计要在多个工艺角/电压/温度/模式下签核。CTS 建的树必须在所有相关 view 下都平衡——只在慢角调好，到快角可能 hold 大面积违例。
哪些单元不能用于时钟树？为什么？| 驱动太弱的（带不动大负载）、HVT（慢且延迟不稳定）、clock gating 单元（本身在时钟路径上）、以及标了 dont_use 的。混进去会导致树的延迟差异巨大，skew 收不住且难查。
Clock Uncertainty 写得太小或太大各有什么问题？| 写太小：没覆盖足够抖动和模型误差，时序假通过，硅片上出问题；写太大：过度悲观，工具拼命优化，面积功耗浪费，甚至做不收敛。
CTS 前必须确认哪几件事？| SDC 时钟定义正确（名字对得上、generated clock 齐全）、clock buffer 列表经过筛选、MMMC 所有 view 配置齐全、sink 识别正确、数据库是 placement 验收通过的版本。缺一项都可能白跑。
:::

:::check
- 能写出正确的 create_clock，说清周期/波形各自的作用
- 能判断哪些时钟必须用 create_generated_clock（分频/倍频/门控）
- 能检查 SDC 时钟名与网表端口是否一致
- 能说清 Clock Uncertainty 设大设小各有什么问题
- 能解释 CTS 为什么需要多 view，只在 setup view 调好会出什么问题
- 能筛出可用的 clock buffer / inverter 列表，并说出几类不能用的单元
- 能列出 CTS 前的五项前置条件并逐条确认
:::

### 十四、本课总结与下一课

- 独立阅读并理解 SDC 中的主时钟定义。
- 正确理解 Generated Clock 和主时钟的关系。
- 检查 Clock Period、Waveform、Latency 和 Uncertainty。
- 理解 MMMC 的四个核心对象。
- 理解 Clock Sink 和六种 Sink Type。
- 根据 Liberty / LEF 筛选 CTS Buffer、Inverter 和 ICG。
- 使用 report_ccopt_cell_filtering_reasons 排查单元过滤问题。
- 生成并检查 ccopt_spec.tcl。
- 知道 CTS 正式运行前需要完成哪些配置。

下一课：CTS 第 3 / 14 课时 第十九讲：CCOpt Clock Tree Specification 与 CTS 参数配置实战。重点学习 Clock Tree Specification 文件结构、Buffer / Inverter 配置、Leaf / Trunk / Top Route Type、NDR、Shielding、Routing Layer、Target Max Transition 和 Target Skew。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Clock Tree Synthesis：CTS Configuration、Automatic Clock Tree Specification Creation、Sink Types、Cell Filtering Reasons、MMMC and Clock Tree Specification。

2. Cadence Innovus User Guide, Product Version 19.11，MMMC：create_library_set、create_constraint_mode、create_rc_corner、create_delay_corner、create_analysis_view、set_analysis_view。

3. Cadence Innovus User Guide, Product Version 22.10，Flows—Design Implementation Flow：CCOpt / CCOpt-CTS configuration、create_ccopt_clock_tree_spec、ccopt_design。

4. pdVerse，Innovus Clock Tree Synthesis Readiness（2026-10-05）：CTS preflight、Clock Definition、Sink Type、Cell Filtering、Spec Validation。用于补充流程检查思路，具体命令仍以本机帮助为准。

说明：用户实际软件为 Innovus 20.10。本课命令采用 Legacy Tcl 风格，公开可核对的详细示例主要来自 Innovus 19.11 / 22.10 文档。20.10 补丁、许可证和项目脚本可能存在差异，执行前请在本机用 help / man 核对。所有 Clock Period、Uncertainty、Transition、Skew、Buffer 名称和 Corner 均为教学示例或占位符，必须以当前 40nm PDK 和项目 CTS 规范为准。
:::interview 面试题 · CTS 前置
?create_clock 必须写清哪几件事？写错了会怎样？| 时钟名、周期、波形（上升/下降沿时刻）。周期写错全盘皆错——所有时序分析都基于周期，偏小会假违例，偏大会假通过，芯片做出来跑不到目标频率。| 追问：波形为什么重要？答：占空比影响高/低电平时间，对门控和 hold 分析有影响。
create_generated_clock 和 create_clock 的区别？什么时候必须用前者？| create_clock 定义主时钟（从端口进来）；create_generated_clock 定义由主时钟派生的时钟（分频、倍频、门控后）。所有非直接从端口进来的时钟都必须用 generated，因为它要指明与主时钟的相位关系。| 追问：不定义会怎样？答：工具当它独立主时钟，跨域时序算错、两棵树各自为目标、hold 分析失真。
SDC 里的时钟名和网表端口名对不上会有什么后果？| 这个时钟等于没定义，被它驱动的所有路径都变成「无约束」，时序分析根本不检查。报告看起来一片绿，实际什么都没验。| 追问：怎么提前发现？答：导入后查 warning 里有没有 clock not found，或 get_ports 看实际名字。
为什么 CTS 需要 MMMC 多 view？只在 setup view 调好会怎样？| 同一设计要在多个工艺角/电压/温度下签核，CTS 建的树必须在所有相关 view 下都平衡。只在慢角调好，到快角可能 hold 大面积违例（快角延迟小，差异被放大）。| 追问：常见的 view 组合？答：ss_125c（慢角高温，查 setup）、ff_m40c（快角低温，查 hold）。
哪些单元不能用于时钟树？为什么？| 驱动太弱的（带不动大负载）、HVT（慢且延迟不稳定）、clock gating 单元（本身在时钟路径上）、标了 dont_use 的。混进去会导致树的延迟差异巨大，skew 收不住且难查。| 追问：怎么筛选？答：用 set_ccopt_property buffer_cells 显式给列表，只放驱动适中的 SVT/LVT。
:::
