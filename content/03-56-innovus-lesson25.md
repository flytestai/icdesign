---
id: 03-56-innovus-lesson25
no: 59
stage: 3
title: 第 27 课时｜多时钟域、Generated Clock 与 Clock Gating
en: Lesson 25: Multi-Clock, Generated Clock and Gating
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 不同模块可能使用不同的时钟频率、相位和工作模式。
---

## 第 27 课时｜多时钟域、Generated Clock 与 Clock Gating {#l27}

:::goal 能解释为什么一颗芯片需要多个时钟域，以及跨域时会带来什么时序问题；能写出 create_generated_clock 并指明源时钟、分频比、相位关系；能说清 Clock Gating 单元的工作原理和它省下的功耗来自哪里；能解释为什么门控单元的控制端（EN）也要检查时序，以及检查的是什么；能区分 Stop Pin / Ignore Pin / Exclude Pin 三种 pin 类型，知道设错会怎样；能说清多时钟域下 CTS 要额外注意什么（域内平衡、域间关系）。
:::
:::scene 前面讲的都是「一棵时钟树、一个时钟域」。真实芯片不是这样：CPU 跑 1.5GHz、总线跑 500MHz、外设 48MHz、还有各种分频和门控产生的时钟。**每棵树要各自平衡，而且它们之间还有相位关系要维护。** 这一课讲多时钟域在 CTS 里意味着什么，以及门控时钟（clock gating）这个省功耗的结构为什么会让 CTS 变复杂。
:::

### 一、Multi-Clock：一颗芯片为什么有多个时钟？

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

### 二、Primary Clock 与 Generated Clock

:::fig stage3-l25-2.png | 图 2：主时钟经过分频器产生派生时钟。
:::

Primary Clock 通常来自芯片外部的时钟输入，或者在设计中被指定为基础时钟。Generated Clock 是由另一个时钟经过分频、倍频、相位调整等电路产生的时钟。

#### 2.1 定义 Primary Clock

```tcl
# 定义主时钟：名字、周期 2ns（500MHz）、占空比 50%
create_clock \
    -name clk_sys \
    -period 10.0 \
    [get_ports clk_sys]
```

这里 clk_sys 的周期是 10 ns，对应频率 100 MHz。

#### 2.2 定义 Generated Clock

```tcl
# 定义派生时钟：必须指明源时钟和分频比
create_generated_clock \
    -name clk_div2 \
    -source [get_pins u_div2/CK] \
    -divide_by 2 \
    -master_clock [get_clocks clk_sys] \
    [get_pins u_div2/Q]
```

| 参数 | 作用 |
|---|---|
| -name | 派生时钟名称 |
| -source | 派生时钟的源时钟 Pin |
| -divide_by 2 | 二分频 |
| -master_clock | 指定主时钟 |
| u_div2/Q | 派生时钟输出 Pin |

**Pin 名称提醒** CK、Q 是教学示例 Pin 名称。实际要根据你的 Liberty、网表和寄存器实例确认。Generated Clock 必须正确关联 Master Clock，不能随便定义成一个独立时钟。

### 三、Generated Clock：分频、倍频与相位关系

:::fig stage3-l25-3.png | 图 3：100 MHz 主时钟经二分频后得到 50 MHz 派生时钟。
:::

假设主时钟周期为 10 ns：

F_master = 1 / 10 ns = 100 MHz

二分频后：

T_generated = 2 × 10 ns = 20 ns

F_generated = 1 / 20 ns = 50 MHz

#### 3.1 为什么只写 divide_by 还不够？

实际 Generated Clock 可能存在相位偏移、非对称边沿、反相或多边沿关系。需要根据真实分频器 / 倍频器的工作方式，正确描述 Master Clock、Source、边沿和相位关系。

#### 3.2 多时钟源时要特别注意 Master Clock

如果同一个 Pin 可能有多个时钟到达，必须确保 Generated Clock 绑定到正确的 Master Clock。否则工具可能选择错误的源时钟，导致时钟路径和时序关系不正确。

```tcl
# 查看当前设计中的 Clock 定义
report_clocks
```

**不要把 ICG 当成分频器** Clock Gating 只是允许或屏蔽时钟脉冲，通常不改变主时钟的基本周期；Generated Clock 的 divide_by / multiply_by 则用于描述真正的频率或边沿变换。

:::term Clock Domain | 时钟域
由同一个时钟驱动的所有逻辑。跨时钟域的信号需要同步处理（否则亚稳态），后端要保证同域内平衡好、跨域关系不被打乱。
:::

:::term Clock Gating Cell | 门控单元
用来「关掉某个模块的时钟」的单元（本质是个受控的与门/锁存器+与门）。模块不工作时关掉时钟，省下整条时钟线的翻转功耗——时钟网络通常占芯片总功耗的 20%~40%。
:::

:::term Gating Check | 门控检查
检查门控单元控制端（EN）的时序：EN 必须在时钟的「低电平期间」稳定，不能在时钟高电平中途变化，否则会切出半截脉冲（毛刺），导致下游触发器采错。
:::

### 四、Clock Gating：为什么芯片需要时钟门控？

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

ICG 通常使用锁存结构，让 EN 在安全时段被采样并保持稳定，避免 EN 在 CLK 高电平期间随意变化而在 GCLK 上产生毛刺。

普通 AND 门直接把 CLK 与 EN 相与，若 EN 在 CLK 高电平时变化，可能产生窄脉冲或额外边沿。因此不能把普通 AND 门随意当作经过验证的 ICG。

**工程原则** 优先使用 Liberty 中经过表征、带正确时钟门控时序弧的 ICG 单元，并确认综合与物理实现使用的是同一类合法单元。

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
set_ccopt_property clock_gating_cells \
    {ICG_X1 ICG_X2}
```

Cadence Innovus 19.11 文档说明，CCOpt 默认会自动选择适当的 Clock Gating Cell；也可以通过 clock_gating_cells 属性全局指定，或按 Clock Tree / Power Domain 指定。

#### 6.3 Clock Gate Buffer 放在门控单元上方还是下方？

```tcl
# 教学示例：选择门控单元上方布置 Delay Buffer
set_ccopt_property clock_gate_buffering_location above
# 也可按项目要求选择 below
# set_ccopt_property clock_gate_buffering_location below
```

| 位置 | 主要特点 |
|---|---|
| above | Delay Buffer 放在 Clock Gate 上方；通常更有利于 Timing |
| below | Delay Buffer 放在 Clock Gate 下方；通常更有利于 Power，但可能不利于 Timing |

**不要盲目复制** 以上属性依据 Innovus 19.11 文档。20.10 补丁和项目 Flow 可能有差异，执行前先用本机 man set_ccopt_property 核对。

### 七、Stop Pin、Ignore Pin、Exclude Pin：三种 Pin 类型

:::fig stage3-l25-6.png | 图 6：Stop、Ignore、Exclude 的区别。
:::

CCOpt 在提取 Clock Tree Graph 时，需要知道哪些 Pin 应该继续追踪，哪些 Pin 应该停止，哪些 Pin 不应该进入时钟树图。

| 类型 | 是否属于 Clock Tree Graph | 是否作为平衡 Sink | 追踪行为 |
|---|---|---|---|
| Stop | 是 | 默认是 | 到该 Pin 为止，停止继续向下追踪 |
| Ignore | 是 | 否 | 到该 Pin 为止，不将其作为 Skew Sink |
| Exclude | 否 | 否 | 从 Clock Tree Graph 中排除，可从图中裁剪 |

#### 7.1 Stop Pin

Stop Pin 仍属于 Clock Tree Graph。工具会对到达该 Pin 的时钟网络进行 DRV Buffering，并默认将其作为需要平衡的 Sink，但不再继续向下追踪。

#### 7.2 Ignore Pin

Ignore Pin 仍属于 Clock Tree Graph。工具会进行到达该 Pin 的 DRV Buffering，但不会将它作为 Skew Group 的平衡 Sink，也不再继续向下追踪。

#### 7.3 Exclude Pin

Exclude Pin 不属于 Clock Tree Graph。若该 Pin 与其他时钟负载共享网络，仍可能物理连接到同一 Clock Net；CCOpt 会尝试从时钟图中裁剪该分支。

#### 7.4 Legacy Tcl 设置示例

```tcl
# 这些设置应在生成 Clock Tree Spec 之前完成
# Pin 名称仅为教学占位符
set_ccopt_property -pin u_macro/CLK_OUT sink_type stop
set_ccopt_property -pin u_special/CLK_IN sink_type ignore
set_ccopt_property -pin u_shared/CLK_BRANCH sink_type exclude
# 根据当前有效约束生成 Clock Tree Spec
create_ccopt_clock_tree_spec
```

**重要提醒** Ignore Pin 可能使 CTS 的时钟追踪停止，但不一定让 STA 的时钟传播也停止。Cadence 指出，在适用时可考虑 SDC set_clock_sense -stop_propagation，以保持 CTS 与时序模型一致。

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
create_clock -name clk -period 10.0 [get_ports clk]
create_generated_clock \
    -name gclk \
    -divide_by 2 \
    [get_pins u_div/Q] \
    -source [get_pins u_div/CK]
set_case_analysis 0 [get_ports sel_div]
```

#### 9.2 Mode 1：选择分频路径

```tcl
# mode1.sdc：教学示例
create_clock -name clk -period 10.0 [get_ports clk]
create_generated_clock \
    -name gclk \
    -divide_by 2 \
    [get_pins u_div/Q] \
    -source [get_pins u_div/CK]
set_case_analysis 1 [get_ports sel_div]
```

以上对应一个选择器在不同 Mode 下切换直通时钟与分频时钟的简化场景。

#### 9.3 为什么需要 Ignore Mux 的非活动输入？

当某个 Mode 已经通过 set_case_analysis 选定一条时钟路径，另一条互斥输入不应被错误地当成当前 Mode 下需要平衡的有效时钟路径。

```tcl
# 以下是特定拓扑的示意命令，Pin 和 Skew Group 名称要替换
# 在自动生成 Spec 后，按实际模式修正对应的 Ignore Pin
modify_ccopt_skew_group \
    -skew_group clk/mode0 \
    -add_ignore_pins {u_mux/I1}
modify_ccopt_skew_group \
    -skew_group clk/mode1 \
    -add_ignore_pins {u_mux/I0}
```

Cadence 19.11 用户指南给出的多模式示例中，物理 Clock Tree Graph 是共享的，但生成了 ck/mode0 和 ck/mode1 两个 Skew Group，并在不同 Mode 中 Ignore 对应的非活动 Mux 输入。

**不要直接照抄** 这是用于理解的特定拓扑示例。真实设计应先让 create_ccopt_clock_tree_spec 从活动 SDC / MMMC 约束自动生成规格，再检查是否需要人工调整。

### 十、MMMC 与 Skew Group：一个 Clock Tree 为什么有多个 Skew Group？

:::fig stage3-l25-8.png | 图 9：共享物理 Clock Tree Graph，不同 Mode / View 对应不同平衡约束。
:::

MMMC 是 Multi-Mode Multi-Corner。不同 Constraint Mode 使用不同 SDC，Delay Corner 使用不同 Liberty / RC 条件，Analysis View 将相应 Mode 和 Corner 组合起来。

#### 10.1 Clock Tree Graph 与 Skew Group 的区别

| 对象 | 作用 |
|---|---|
| Clock Tree Graph | 描述 CTS 需要追踪和 Buffer 的物理时钟网络 |
| Skew Group | 定义哪些 Source / Sink 需要按平衡约束进行比较 |

Cadence 文档指出，多个 Clock Tree 的并集定义 CTS 处理的物理电路图；在多模式环境下，Clock Tree Graph 是单一物理图。自动生成的规格通常会为每个 SDC Clock、每个 Mode 建立对应 Skew Group。

#### 10.2 为什么不同 View 都要检查？

- 不同 Mode 可能选择不同 Mux 分支。
- 不同 Delay Corner 的 Cell / Wire Delay 不同。
- Setup 与 Hold 使用不同的 early / late 分析条件。
- 一个 Mode 下通过的 Skew，不代表其他 Mode / Corner 一定通过。

**注意** MMMC Analysis View 与 Skew Group 不是同一个对象。不要把所有 View 名称都当成新的 Clock Tree 名称。

### 十一、Clock Tree Spec：推荐自动生成，再按需修正

Cadence 推荐使用 create_ccopt_clock_tree_spec 从当前活动 SDC 约束生成 Clock Tree Specification。通常不建议直接手工重写自动生成的 Spec 文件。

```tcl
# 完成 SDC / MMMC / CCOpt 属性配置后生成 Clock Tree Spec
create_ccopt_clock_tree_spec
# 运行 CCOpt-CTS 或完整 CCOpt，按项目 Flow 二选一
ccopt_design -cts
# 或者完整 CCOpt
# ccopt_design
```

自动 Spec 会根据时钟关系、Generated Clock、Mode、Case Analysis 和相关时钟约束建立 Clock Tree / Skew Group。

#### 11.1 生成 Spec 前先检查什么？

- Primary Clock 是否完整。
- Generated Clock 是否绑定正确 Master Clock / Source Pin。
- Divider / Mux 的 Case Analysis 是否按 Mode 设置。
- Clock Gating Cell 是否能被库和 CCOpt 正确识别。
- Stop / Ignore / Exclude Pin 是否设置在正确的时钟路径 Pin 上。
- MMMC 的 Constraint Mode 和 Analysis View 是否完整。

**流程提醒** CCOpt 前按项目要求加载 Post-CTS 约束，但不要提前把时钟切换成 Propagated Clock。CCOpt 会负责切换时钟模型并更新相应 Source Latency。

### 十二、真实 Innovus 20.10 GUI：菜单定位

:::fig stage3-l25-9.png | 图 10：你提供的真实 Innovus 20.10 主界面，标注 Clock / Timing 菜单。原始状态显示 Not in Memory。
:::

#### 12.1 实际操作步骤

- 启动 Innovus 20.10。
- 恢复第二十四课 Clock Tree ECO 完成并保存的数据库副本。
- 确认底部不再显示 Not in Memory。
- 点击 Timing 菜单，查找时钟与时序报告相关入口。
- 点击 Clock 菜单，打开 CCOpt Clock Tree Debugger。
- 先在 Tcl Console 中运行 report_clocks，确认 Primary / Generated Clock。
- 运行 report_ccopt_clock_trees，确认 Clock Tree 数量。
- 运行 report_ccopt_skew_groups，检查各 Mode 下的平衡组。
- 在 CTD 中展开 Clock Tree，观察 Divider / ICG / Mux 附近的时钟路径。

你提供的真实截图没有载入设计，也没有展开 Clock / Timing 下拉菜单，因此本课只标注真实菜单位置，不伪造实际运行中的时钟树或报告窗口。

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
set run_id "multiclock_cts_01"
set rpt_dir "reports/$run_id"
set chk_dir "checkpoints/$run_id"
file mkdir $rpt_dir
file mkdir $chk_dir
# 1. Save a clean pre-CTS checkpoint
saveDesign "$chk_dir/preCTS_multiclock.enc"
# 2. Review clock definitions after loading project MMMC / SDC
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
create_ccopt_clock_tree_spec
# 7. Run ONE project-approved CTS mode
# Option A: standalone CTS
# ccopt_design -cts
# Option B: full CCOpt
# ccopt_design
# 8. Report clock trees and skew groups
report_ccopt_clock_trees \
    -file "$rpt_dir/clock_trees.rpt"
report_ccopt_skew_groups \
    -file "$rpt_dir/skew_groups.rpt"
# 9. Post-CTS timing checks
timeDesign -postCTS \
    -outDir "$rpt_dir/setup"
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/hold"
# 10. Save reviewed database
saveDesign "$chk_dir/postCTS_multiclock_reviewed.enc"
puts "MULTI-CLOCK CTS REVIEW FINISHED: $run_id"
```

**非常重要** 不要同时运行 ccopt_design -cts 和完整 ccopt_design。选用哪一种取决于项目 Flow。也不要在没有确认 ICG / Pin 类型的情况下取消注释所有可选配置。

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
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | Primary Clock 和 Generated Clock 有什么区别？ | Primary 是基础时钟；Generated 是由 Master Clock 经分频 / 倍频 / 相位关系派生 |
| 2 | 为什么 Generated Clock 必须指定 Master Clock 和 Source？ | 让 STA / CTS 知道它与主时钟的频率和边沿关系 |
| 3 | 100 MHz 主时钟经过二分频后是多少？ | 50 MHz，周期 20 ns |
| 4 | Clock Gating 和 Clock Divider 有什么区别？ | Gating 屏蔽时钟脉冲；Divider 改变频率 / 边沿关系 |
| 5 | 为什么 ICG 内部使用 Latch？ | 让 EN 在安全时段保持稳定，避免时钟输出毛刺 |
| 6 | 为什么 EN 端需要检查 Timing？ | EN 有 gating setup / hold 要求，控制寄存器可能需要提前到达 |
| 7 | Stop Pin 的作用是什么？ | 纳入 Clock Tree Graph，默认作为平衡 Sink，并停止向下追踪 |
| 8 | Ignore Pin 的作用是什么？ | 纳入 Clock Tree Graph，执行 DRV buffering，但不作为 Skew Sink |
| 9 | Exclude Pin 的作用是什么？ | 从 Clock Tree Graph 中排除，必要时从图中裁剪 |
| 10 | Clock Tree Graph 与 Skew Group 有什么区别？ | 前者描述物理时钟网络；后者定义平衡约束 |
| 11 | 为什么不同 Mode 会产生不同 Skew Group？ | 不同 Mode 的 SDC / Case Analysis 和时钟关系可能不同 |
| 12 | 为什么不能把 ICG 输出随便定义成独立 Primary Clock？ | 它通常是主时钟门控后的传播分支，错误定义会破坏时钟关系 |
| 13 | 为什么 CCOpt 前不应提前 set_propagated_clock？ | CCOpt 会负责切换到 propagated clock 并更新 source latency |
| 14 | 为什么不能只检查一个 Mode 的 Skew？ | 其他 Mode / Corner 可能选择不同路径并产生不同结果 |

:::pitfall 忘记定义 generated clock，工具把它当成独立主时钟
**现象**：设计里有 div_clk（主时钟二分频），SDC 只定义了主时钟。CTS 跑完发现跨这两个时钟的路径时序很奇怪。

**事实**：没有 `create_generated_clock`，工具不知道 div_clk 和主时钟的**相位关系**。它会当成一个完全独立的时钟处理。

**后果**：
- 跨域路径的时序算错（可能假通过）；
- 两棵树分别建、各自定目标，做完发现互相不对齐；
- hold 分析完全失真。

**做法**：所有分频/倍频/门控后产生的时钟，都必须用 `create_generated_clock -source <源时钟> -divide_by N` 显式定义。
:::

:::pitfall 把 Stop Pin 和 Ignore Pin 混用
**现象**：某个模块内部的时钟不想让顶层平衡，随手设了个 pin 类型，结果下游触发器没时钟了。

**事实**：三种 pin 的行为完全不同：

| 类型 | 行为 | 用错后果 |
|---|---|---|
| **Stop Pin** | 树到此停止，不再往下长 | 误设 → 下游没时钟，**功能失效** |
| **Ignore Pin** | 完全忽略它，当不存在 | 误设 → 该 sink 不参与平衡，skew 变大 |
| **Exclude Pin** | 从这个点往后排除 | 视具体实现 |

**后果**：Stop Pin 设错是最严重的——下游直接没有时钟，芯片不工作，而且这种错误在版图上完全看不出来。

**做法**：设之前先确认「这个点后面还要不要往内建树」。要停才用 Stop；只是不想参与平衡用 Ignore。
:::

:::pitfall 门控单元的 EN 端时序不检查
**现象**：CTS 时只关注时钟线的 skew 和 transition，EN 端没管。

**事实**：门控单元的 EN 必须在**时钟低电平期间稳定**。如果 EN 在时钟高电平中途翻转，输出会切出半截脉冲（毛刺）。

**后果**：下游触发器收到一个宽度不足的时钟脉冲，可能采错值或进入亚稳态。这类问题**极难复现**（取决于 EN 翻转的时刻），仿真也容易漏。

**做法**：跑 gating check（`report_ccopt_clock_tree ... -gating` 或专用命令），确认 EN 的 setup/hold 都满足。
:::

:::pitfall 多时钟域只平衡域内，不管域间
**现象**：每个时钟域内的 skew 都调得很好，但跨域路径时序不合格。

**事实**：域内 skew 小不代表域间关系对。跨域路径的时序取决于两个域的**latency 之差**。

**后果**：两个域各自都很整齐，但一个 latency 是 800ps、另一个是 1200ps，跨域路径就凭空多了 400ps 的不确定性。

**做法**：多时钟域设计要额外关注 **balance group**——把有逻辑关联的时钟放进同一组，让它们的 latency 对齐（用 `create_clock_balance_group`）。
:::

:::quiz
一颗芯片为什么需要多个时钟域？| 因为不同模块的需求不同：CPU 要高频，总线中等，外设低频；不同模块可能要独立降频省电；还有分频、倍频、门控产生的各种时钟。统一用一个时钟会让低频模块白白耗电，也无法满足不同接口的速率要求。
create_generated_clock 必须写明什么？不写会怎样？| 必须写明源时钟（-source）、分频或倍频关系（-divide_by / -multiply_by）、以及可选的相位。不写的话工具会把它当独立主时钟，跨域时序算错、两棵树各自为目标、hold 分析失真。
Clock Gating 省下的功耗来自哪里？为什么效果显著？| 来自关掉不工作模块的时钟翻转。时钟网络通常占芯片总功耗的 20%~40%（因为时钟线长、电容大、每个周期都翻转），关掉一部分效益非常明显。
门控单元的 EN 端为什么要检查时序？检查的是什么？| 因为 EN 必须在时钟低电平期间稳定。如果 EN 在时钟高电平中途翻转，输出会切出半截脉冲（毛刺），下游触发器收到宽度不足的时钟会采错或进入亚稳态。检查的是 EN 相对于时钟的 setup/hold。
Stop Pin、Ignore Pin、Exclude Pin 有什么区别？哪个设错后果最严重？| Stop Pin 让树停止不再往下长；Ignore Pin 完全忽略该点当不存在；Exclude Pin 从该点往后排除。Stop Pin 设错最严重——下游直接没时钟，功能失效，而且版图上完全看不出来。
多时钟域 CTS 除了域内平衡还要注意什么？| 域间关系。用 create_clock_balance_group 把有逻辑关联的时钟放一组，让它们的 latency 对齐。否则各域虽整齐，但 latency 差很大，跨域路径会凭空多出不确定性。
为什么说 clock gating 让 CTS 变复杂了？| 因为门控单元本身在时钟路径上（增加一级延迟），它的 EN 端有时序要求（要额外检查），而且工具要正确识别它为 gating cell 而不是普通 buffer。它还让树的拓扑出现「一个节点驱动多个下游」的特殊结构。
:::

:::check
- 能解释芯片为什么需要多个时钟域
- 能写出 create_generated_clock 并指明源时钟与分频关系
- 能说清不定义 generated clock 会导致哪些错误
- 能解释 clock gating 省功耗的原理与占比
- 能说清 EN 端为什么要检查时序、检查什么
- 能区分 Stop / Ignore / Exclude 三种 pin，知道 Stop 设错的严重后果
- 知道多时钟域要用 balance group 对齐域间 latency
:::

### 十六、本课总结与下一课

- 理解 Multi-Clock Design 和 Clock Domain。
- 能够区分 Primary Clock 与 Generated Clock。
- 能够正确描述 Divider 产生的 Generated Clock。
- 理解 Clock Gating 的 ICG 结构和 EN 时序检查。
- 知道 Clock Gating 不是普通 AND 门，也不是简单分频器。
- 掌握 Stop / Ignore / Exclude Pin 的区别。
- 理解 MMMC Mode 下 Clock Tree Graph 与 Skew Group 的关系。
- 知道如何使用 create_ccopt_clock_tree_spec 生成时钟树规格。
- 能够检查所有相关 Mode / Corner 的 Clock Tree、Skew、Setup 和 Hold。

下一课：CTS 第 10 / 14 课时 第二十六讲：Clock Tree 报告深度分析、Insertion Delay / Skew / Latency 与 QoR 评估。重点学习如何从 Clock Tree 报告判断时钟树是否合理，分析 Buffer 数量、树层级、Insertion Delay、Skew、Clock Power 和优化质量。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Implementation Capabilities—Clock Tree Synthesis：Clock Trees and Skew Groups、Automatic Clock Tree Specification Creation、Multi-Mode Example，pp. 498–503。

2. Cadence Innovus User Guide, Product Version 19.11，Clock Tree Sink Pin Types：Stop / Ignore / Exclude Pin，pp. 502–503。

3. Cadence Innovus User Guide, Product Version 19.11，Syntax and Scripts—CCOpt Properties：clock_gating_cells、clock_gate_buffering_location，pp. 1415–1417。

4. Cadence Innovus User Guide, Product Version 19.11，Clock Tree Synthesis Overview：Clock Gating Timing / Fan-in Register Skew，pp. 481–482。

5. Cadence 官方培训：Innovus Clock Concurrent Optimization Technology，课程目标包括 route types、CTS cells、stop / ignore pins、Clock Tree Debugger 和 CCOpt 调试。

版本说明：用户实际软件为 Innovus 20.10。本课 Legacy Tcl 示例主要依据公开的 Innovus 19.11 文档。不同 20.10 补丁、项目 UI 模式、SDC / MMMC 组织和 PDK 可能存在差异，执行前请用本机 man create_generated_clock、man create_ccopt_clock_tree_spec、man set_ccopt_property、man modify_ccopt_skew_group、man report_clocks 核对。

所有时钟频率、周期、实例名、Pin 名称和示例时序关系均为教学示例，不代表用户实际设计。正式 CTS 约束必须依据项目时钟架构、SDC、Liberty、CDC 和 Timing Signoff 规范。
:::interview 面试题 · 多时钟域与门控
?一颗芯片为什么需要多个时钟域？| 不同模块需求不同：CPU 要高频、总线中等、外设低频；不同模块要独立降频省电；还有分频、倍频、门控产生的各种时钟。统一用一个时钟会让低频模块白耗电，也无法满足不同接口速率。| 追问：跨时钟域的信号在后端要做什么？答：保证同域内平衡好，跨域关系不被打乱，必要时用 balance group 对齐 latency。
create_generated_clock 必须写明什么？不写会怎样？| 必须写明源时钟（-source）、分频或倍频关系（-divide_by / -multiply_by）、可选相位。不写的话工具会当它独立主时钟，跨域时序算错、两棵树各自为目标、hold 分析失真。| 追问：门控后的时钟算不算 generated？答：算，也要显式定义，否则相位关系不明。
Clock Gating 省下的功耗来自哪里？为什么效果显著？| 来自关掉不工作模块的时钟翻转。时钟网络通常占芯片总功耗 20%~40%（线长、电容大、每周期都翻转），关掉一部分效益非常明显。| 追问：门控单元本身有什么代价？答：它在时钟路径上增加一级延迟，且 EN 端有时序要求。
门控单元的 EN 端为什么要检查时序？检查什么？| EN 必须在时钟低电平期间稳定。如果 EN 在时钟高电平中途翻转，输出会切出半截脉冲（毛刺），下游触发器收到宽度不足的时钟会采错或进入亚稳态。检查 EN 相对时钟的 setup/hold。| 追问：为什么这类问题难查？答：取决于 EN 翻转时刻，仿真容易漏、复现困难。
Stop Pin、Ignore Pin、Exclude Pin 有什么区别？哪个设错最严重？| Stop 让树停止不再往下长；Ignore 完全忽略该点；Exclude 从该点往后排除。Stop 设错最严重——下游直接没时钟，功能失效，而版图上完全看不出来。| 追问：只是不想让它参与平衡该用哪个？答：Ignore。
:::
