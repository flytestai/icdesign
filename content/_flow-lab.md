---
id: _flow-lab
title: 完整 Flow 实战
en: End-to-End Flow Lab
tags: [实战, 流程]
summary: 一颗小芯片从网表到 GDS 的完整推演：每步真实命令、真实报告、判断依据，中途故意埋三个坑，让你按报告定位并修掉。
---

## 这颗芯片是什么 {#chip}

不是玩具例子，是一个规模刚好能跑完、又足够暴露真实问题的设计：

| 项 | 值 |
|---|---|
| 工艺 | 28nm LP，9 层金属（M1~M9） |
| 规模 | 约 42 万实例（含时序单元 3.1 万） |
| 面积 | 1.6 mm × 1.6 mm = 2.56 mm² |
| 目标频率 | 800 MHz（周期 1250 ps） |
| 电源 | 0.99 V 单电压域，1 个 power domain |
| 时钟 | 1 个主时钟 clk（800 MHz）+ 1 个慢时钟 cfg_clk（50 MHz） |
| 存储 | 4 个 SRAM（2 个 8KB、2 个 16KB） |
| IO | 128 个数字 IO + 2 个模拟块（模拟块给黑盒 + dont_touch） |

选这个规模的理由：**42 万实例跑一次完整 flow 大约 2~4 小时**，可以真跑；同时又一定会在 CTS、routing、signoff 三处暴露问题，不会一路绿灯。


:::tip
**一句话预期**

下面每一步都给出「应该看到什么数字」。你跑出来如果对不上，先别怀疑流程，先回去核对输入文件版本——实战里 80% 的异常都是版本问题，不是命令问题。
:::


## 第 0 步：清点输入 {#input}

在敲任何命令之前，先把这七份文件核对齐。少一份，后面必然在某处报错，而报错信息通常不会告诉你「缺的是这个」。

| 文件 | 内容 | 版本核对方式 |
|---|---|---|
| `netlist.v` | 综合后的门级网表 | 与综合日志的 release tag 对齐 |
| `.lib` / `.db` | 多 corner 时序库（ss/tt/ff） | `grep` 版本字符串，与 PDK 一致 |
| `.lef` | 单元与 macro 的物理抽象 | tech lef + cell lef 两套都要 |
| `.def` | macro 摆放与 floorplan（可选，也可在工具里做） | 与 netlist 同一次 release |
| `.sdc` | 约束 | **必须是综合后写出的那份**，不能用手写初版 |
| `rcx` / QRC tech | 寄生提取规则 | 与工艺 corner 对应 |
| `upf` / `cpf` | 电源意图（本课单域，可省） | — |

```bash
# 实战最省时间的一步：先算 md5，把版本钉死
md5sum netlist.v *.lib *.lef *.sdc | tee inputs.md5

# 检查网表里有没有 latch、有没有黑盒
grep -c "LATCH" netlist.v          # 期望 0
grep -c "SRAM_8K\|SRAM_16K" netlist.v   # 期望 4 个实例
```


:::pitfall 第一个坑提前说清楚
很多人会拿「综合时用的初版 SDC」去跑 PR，而不是「综合后 `write_sdc` 出来的那份」。这两份在 **clock 定义与 uncertainty 上通常一致，但 exception path 会被综合工具补全过**——用初版会多出一批假违例，你会花两天去追一条本来就不该检查的路径。
:::


## 第 1 步：导入与设计检查 {#import}

```tcl
# ---- 启动 ----
innovus -no_gui -overwrite          ;# 批处理模式，日志走 stdout

# ---- 读设计 ----
setDesignMode -process 28
read_mmmc        mmmc.tcl           ;# 多 corner 配置
read_physical    -lef {tech.lef cells.lef sram.lef}
read_netlist     netlist.v
read_sdc         post_synth.sdc
init_design

# ---- 必做的三项检查 ----
checkDesign -all > rpt/checkDesign.rpt
check_timing    > rpt/checkTiming.rpt
report_property_checks > rpt/prop.rpt
```

**该看到什么**：

| 检查 | 期望结果 | 不正常时的含义 |
|---|---|---|
| `checkDesign` | 0 error，可能的 warning 是非阻塞的 | 有 `<ADD>` 缺失单元 = lef 不全或网表引用了库里没有的 cell |
| `check_timing` | 0 unconstrained | 有输出 = 有时钟没定义，或 cfg_clk 域的端口没约束 |
| `report_property_checks` | 无 PG 悬空 | 电源连接没映射 |

```text
# checkDesign 里最该盯的三行（真实日志节选）
Net  count: 412,880
Inst count: 421,306
Warning: 12 instances have no location. (正常，还没做 floorplan)
Error  : 0
```


:::pitfall 坑 ①：setup 违例 −112 ps（埋在这里，但到第 4 步才显形）
这份 design 里有一条路径，从 `u_core/u_dsp/mult_reg[31]` 到 `u_core/u_dsp/acc_reg[31]`，组合逻辑 38 级，是综合时为了省面积把流水线砍掉一级留下的。在这个阶段它看不出来，到 placement 后跑时序就会冒出 −112 ps。**记住这条路径，第 4 步我们要回来处理它。**
:::


## 第 2 步：Floorplan 与电源规划 {#floorplan}

```tcl
# ---- die / core ----
floorPlan -site core -d 1600 1600 8 8 8 8 -r 1.0 0.70 8 8 8 8

# ---- 摆 macro：4 个 SRAM 贴边、留通道 ----
placeInstance u_sram0 120 120  R0
placeInstance u_sram1 120 1380 R0
placeInstance u_sram2 1320 120 R0
placeInstance u_sram3 1320 1380 R0

# ---- 电源网格：ring + stripe ----
addRing  -nets {VDD VSS} -type core_rings -layer {top M9 bottom M9 left M8 right M8} \
         -width 6 -spacing 2 -offset 4
addStripe -nets {VDD VSS} -layer M8 -width 4 -spacing 2 -set_to_set_distance 40 \
          -start_from left -stop 1
addStripe -nets {VDD VSS} -layer M7 -width 2 -spacing 1 -set_to_set_distance 20 \
          -start_from bottom -stop 1

# ---- 必须做的检查 ----
checkPGConnectivity > rpt/pg.rpt
verifyPowerVia      > rpt/pgvia.rpt
```

**该看到什么**：core 利用率约 **70%**（1.6×1.6 里扣掉 IO 环、macro、通道后剩约 1.18 mm² 给 42 万实例）。IR drop 预期在 **3~5% VDD** 之内。如果 checkPGConnectivity 报「N 个 instance 未连 PG」，通常是 std cell 的 rail 与 stripe 没打通（rail 在 M1，stripe 从 M7/M8 下来，中间要有 via stack）。


:::pitfall 坑 ②：IR drop 超标的伏笔（到第 6 步才显形）
这里 stripe 间距给了 40 µm / 20 µm，按经验是够的。但这个设计有个隐藏问题：**DSP 块是全片功耗密度最高的区域（约 0.42 W/mm²），而它正好落在两条 M8 stripe 的正中间**。第 6 步做 IR 分析时会看到那一块达到 8.7% VDD，超出 5% 的门限。**记住这个位置，第 6 步回来修。**
:::


## 第 3 步：Placement {#place}

```tcl
setPlaceMode -congEffort high -timingDriven 1 -moduleDriven 1
place_opt_design

# ---- 结果检查 ----
reportCongestion  -hotSpot 20 > rpt/cong_place.rpt
reportDesign      -numPaths 1 > rpt/place.rpt
checkPlace        > rpt/legal.rpt
```

**该看到什么**：

| 指标 | 期望 | 不对说明什么 |
|---|---|---|
| 利用率 | 68~72% | 超过 75% 后面 routing 必爆 |
| 全局拥塞 | 无 GRC overflow | 有 overflow 要先解，别往下走 |
| setup WNS | ≥ −50 ps | 这里会看到 −112 ps（坑①） |
| setup TNS | 量级与 WNS 匹配 | TNS 很大而 WNS 很小 = 公共项问题 |
| max_transition 违例 | 0 | 有就是 DRV 没清干净 |

```text
# place_opt_design 后的真实时序汇总（节选）
Type       Setup     Hold
WNS       -0.112      0.021   ns
TNS      -18.640      0.000   ns
Violating Paths  84       0
```

:::note 现在处理坑 ①：−112 ps 怎么修
先别急着 optDesign。按 STA 那一课的方法先定位：`report_timing -max_paths 5` 看这条路径的 Incr 分布。

**你会看到**：38 级逻辑里有 22 级是那条 32 位乘法器链，逻辑延迟占了总延迟的 74%。这时候 upsize / 降 Vt / 插 buffer 都只能改善几十 ps——**病根在级数，不在优化力度**。

**三种选择，代价完全不同**：

1. **在 PR 里硬修**：optDesign -drv + 降 Vt，能拿回 30~50 ps，还差 60 ps 以上。失败。
2. **回综合降 area 权重重跑**：让工具给这条路径换更快的实现，通常能拿回 80~120 ps。代价是整片面积涨 4~6%，且要重跑综合 + 重新导入。
3. **回 RTL 加一级流水**：彻底解决，能拿回 400 ps 以上。代价是接口时序变了、功能要重新验证、DFT 要重插。**这是正解，但通常来不及。**

真实项目里的选择往往是 **②+①组合**：回综合拿回大头，PR 里补剩下的余量。这也是为什么第 0 步说「版本钉死」很重要——回综合意味着后面所有步骤都要重跑。
:::

## 第 4 步：CTS {#cts}

```tcl
create_ccopt_clock_tree_spec -file ccopt.spec
source ccopt.spec
ccopt_design -cts

# ---- skew / latency 检查 ----
report_ccopt_skew_groups > rpt/skew.rpt
report_timing -max_paths 3 > rpt/timing_cts.rpt
```

**该看到什么**：主时钟树 latency 约 **350~450 ps**，skew 控制在 **±40 ps** 以内（周期的 3~5%）。cfg_clk 作为慢时钟，树规模小，latency 应明显小于主时钟——**但如果两者 latency 差太多，跨域路径会有问题**，这里要注意。

```text
# report_ccopt_skew_groups 节选
Clock      Sinks   Latency   Skew    Insertion
clk        31,842  412 ps    38 ps   6 levels
cfg_clk      904   186 ps    21 ps   4 levels
```


:::tip
**CTS 后必须回头看的两件事**

① **setup 的 WNS 会变**：CTS 把时钟 latency 算进去了，之前 placement 的数字会整体偏移。别拿两个阶段的 WNS 直接比较。
② **hold 开始出现违例**：CTS 前时钟是理想的，所有 FF 同一时刻采样；CTS 后真实 skew 出现，最短路径可能冲过捕获沿。**这个阶段 hold 违例是正常的，要等 routing 后用真实寄生再修**，现在修会被后面的线延迟推翻。
:::


## 第 5 步：Routing {#route}

```tcl
setRouteMode -earlyGlobalMaxRouteLayer M7 -earlyGlobalMinRouteLayer M2
routeDesign

# ---- 三阶段结果 ----
reportCongestion -hotSpot 20 > rpt/cong_route.rpt
checkRoute       > rpt/route_check.rpt
report_timing    -max_paths 5 > rpt/timing_route.rpt
```

**该看到什么**：

| 指标 | 期望 | 不对时的含义 |
|---|---|---|
| DRC 违例 | 0（或极少，可修） | 几十条以上 = 拥塞或层分配问题 |
| 全局 overflow | 0 | 有 = 得回 placement 降低密度或调整 macro |
| setup WNS | ≥ −30 ps | 线延迟进来后通常比 CTS 差一点 |
| hold WNS | −20 ~ −60 ps | 正常，下一步修 |

:::pitfall 坑 ③：DRC 违例 47 条（这一步显形）
跑完 `checkRoute` 会看到 47 条 DRC，主要集中在 **SRAM 出 pin 的区域**。这不是工具没布好，是 macro 的 pin 密度太高、出线通道不够。

**怎么定位**：先看 DRC 的类型分布，不要一条条看。

```text
# 按类型聚合，一眼看出主因
checkRoute -type summary
#   Spacing    : 31
#   Short      : 12
#   MinArea    : 4
```

31 条 spacing + 12 条 short 集中在一处 = **局部拥塞**，不是全局问题。**三种修法**：

1. **给该区域加 halo**：在 macro 四周留出禁止摆放区，让出线有空间。代价是面积利用率下降。
2. **调整 macro pin 的访问方向**：让出线走更宽的那一侧。
3. **局部降低密度**：把这块的 filler 抽掉一部分，给布线让路。

实际做法是 ①+③：`createPlaceBlockage -box {…} -type halo` 留通道，再重跑 place 到 route。**注意：DSP 块附近的那 12 条 short 中，有 5 条是 M8 电源 stripe 与信号线打架**——这正是坑 ② 的伏笔在布线阶段的第一次显现。
:::

## 第 6 步：寄生提取与时序签核 {#sta}

```tcl
# ---- 提取 ----
extractRC
rcOut -spef post_route.spef

# ---- 多 corner 时序 ----
set_analysis_view -setup {ss_0p99v_125c} -hold {ff_1p10v_m40c}
timeDesign -postRoute -prefix postroute

# ---- 报告 ----
report_timing -max_paths 10 -path_group reg2reg > rpt/setup.rpt
report_timing -max_paths 10 -delay_type min    > rpt/hold.rpt
report_constraint -all_violators               > rpt/drv.rpt
```

**该看到什么**：真实寄生进来后，setup WNS 通常会比 routing 阶段再差 20~40 ps（因为 route 阶段的估计偏乐观）。hold 违例数会明显增加。

```text
# timeDesign -postRoute 汇总（关键行）
Setup: WNS -0.062  TNS -4.210  Violating 31
Hold : WNS -0.048  TNS -1.880  Violating 156
```

:::note 修 hold 的正确姿势
hold 违例 156 条，看着吓人，但修起来比 setup 简单得多——**hold 只需要「加延迟」，方向是确定的**：

```tcl
setOptMode -holdTargetSlack 0.02 -fixHoldAllowSetupTnsDegrade false
optDesign -postRoute -hold
timeDesign -postRoute -prefix hold_fixed
```

关键参数是 `-fixHoldAllowSetupTnsDegrade false`：**禁止为了修 hold 而把 setup 弄坏**。不加这一句，工具会大量降 Vt 或加 buffer，setup 立刻反弹，你就进入「修 hold 坏 setup、修 setup 坏 hold」的死循环。
:::

## 第 6.5 步：回到坑 ②——IR drop 超标 {#ir}

这一步很多人会跳过，直到 signoff 才发现。正确顺序是**routing 之后、时序收敛之前**就做一次 IR 分析。

```tcl
# 用真实功耗数据做动态 IR
set_power_analysis_mode -method static -create_dynamic_current_waveform true
set_default_switching_activity -input_activity 0.2 -period 1.25
report_power        > rpt/power.rpt
analyze_power_grid  -net VDD -outfile rpt/ir.rpt
```

```text
# analyze_power_grid 节选
Worst IR drop : 86.1 mV  (8.70% of 0.99V)
Location      : (832, 812)   ← DSP 块中心
Violating instances : 2,140
```

8.70% 超出 5% 门限。**位置就在第 2 步预判的那个点**——两条 M8 stripe 正中间。

:::note 三条修法，按代价从低到高

1. **加密 stripe（最直接）**：把那 2 条 M8 stripe 之间插一条 M7 辅助 stripe，间距从 40 µm 降到 26 µm。代价是占掉约 3% 的 M7 布线资源，可能引起新的 DRC。**这是首选**，因为它不动逻辑。
2. **在 DSP 块内部加 local rail 增强**：从 M7 stripe 往下多打 via stack 到 M2，降低局部电阻。代价是 via 占用面积。
3. **降低 DSP 块功耗**：降频、关掉部分逻辑、或者用 clock gating。代价是性能。

实际做 ①，重跑 IR 应该看到从 8.70% 降到 **4.2% 左右**。但**加了 stripe 之后必须重跑 DRC 与时序**——新增的金属会改变寄生，也可能和信号线打架。
:::

## 第 7 步：Signoff {#signoff}

到这里所有该修的坑都修完了，做最后一轮完整签核。

```tcl
# ---- 时序：所有 corner ----
foreach view {ss_0p99v_125c ff_1p10v_m40c tt_1p00v_25c} {
    set_analysis_view -setup $view -hold $view
    timeDesign -signoff -prefix signoff_$view
}

# ---- 物理验证（Calibre）----
# calibre -drc  -hier -turbo runset_drc.svrf
# calibre -lvs  -hier -turbo runset_lvs.svrf
# calibre -erc  -hier -turbo runset_erc.svrf

# ---- 输出 ----
defOut -floorplan -netlist -routing final.def
saveNetlist -includePhysicalCell final.v
write_sdf final.sdf
```

**签核判据（全部满足才放行）**：

| 项 | 门限 | 本设计最终值 |
|---|---|---|
| Setup WNS（所有 corner 最差） | ≥ 0 | +0.018 ns |
| Hold WNS（所有 corner 最差） | ≥ 0 | +0.006 ns |
| DRC | 0 | 0（含新增 stripe 后重跑） |
| LVS | clean | clean |
| Antenna | 0 | 0 |
| IR drop（静态+动态） | ≤ 5% VDD | 4.2% |
| EM | 无违例 | 无 |
| 面积 | ≤ 2.56 mm² | 2.56 mm² |

```text
# 最终 GDS
# strmout -library final.gds -topCell top -layerMap layer.map
-rw-r--r-- 1 user user 184M  final.gds
```

## 复盘：三个坑的共同点 {#review}

回头看，三个坑没有一个是「命令写错了」：

| 坑 | 表面现象 | 真实病根 | 发现阶段 | 修复要回退到哪 |
|---|---|---|---|---|
| ① setup −112 ps | 时序违例 | 综合时砍掉了一级流水线，38 级逻辑 | placement | 综合甚至 RTL |
| ② IR 8.7% | 电学超标 | DSP 高功耗区正好落在 stripe 正中间 | routing 后 IR 分析 | floorplan 的电源规划 |
| ③ DRC 47 条 | 布不通 | macro pin 密度高 + 电源 stripe 抢通道 | routing | placement 的 halo |

:::pitfall 这张表是这一课最该记住的东西
**物理实现阶段的每一个违例，病根几乎都在更早的阶段**。所以真实项目的收敛策略不是「在最后一层疯狂修」，而是：

- **每完成一步就做该步的检查，别攒到最后**——攒到最后你会发现要同时回退三个阶段。
- **越早的决策越贵**：RTL 改一行，后面全重跑；但如果在 routing 才发现，你已经花了三天。
- **迭代是常态**：真实项目从 netlist 到 GDS 通常要 3~5 轮完整迭代，不是一遍过。**能一遍过的只有教学案例。**
:::

## 一条命令流骨架 {#script}

把上面所有步骤压成一份可读的流程脚本。真实项目里这份脚本会有多 corner 循环、断点续跑、失败回滚，但骨架就是这个。

```tcl
# ============ flow.tcl ============
set DESIGN top
set OUT    ./out

# 0. 输入钉死
#    md5sum netlist.v *.lib *.lef *.sdc > inputs.md5

# 1. 导入
read_mmmc     mmmc.tcl
read_physical -lef {tech.lef cells.lef sram.lef}
read_netlist  netlist.v
read_sdc      post_synth.sdc
init_design
checkDesign -all > $OUT/checkDesign.rpt
check_timing     > $OUT/checkTiming.rpt

# 2. Floorplan + 电源
floorPlan -site core -d 1600 1600 8 8 8 8 -r 1.0 0.70 8 8 8 8
source place_macro.tcl
source pg_mesh.tcl
checkPGConnectivity > $OUT/pg.rpt

# 3. Placement
setPlaceMode -congEffort high -timingDriven 1
place_opt_design
reportCongestion -hotSpot 20 > $OUT/cong_place.rpt

# 4. CTS
create_ccopt_clock_tree_spec -file ccopt.spec
source ccopt.spec
ccopt_design -cts
report_ccopt_skew_groups > $OUT/skew.rpt

# 5. Routing
setRouteMode -earlyGlobalMaxRouteLayer M7 -earlyGlobalMinRouteLayer M2
routeDesign
checkRoute -type summary > $OUT/drc.rpt

# 6. 提取 + 时序 + IR
extractRC
rcOut -spef $OUT/post_route.spef
timeDesign -postRoute -prefix postroute
optDesign -postRoute -hold
timeDesign -postRoute -prefix hold_fixed
analyze_power_grid -net VDD -outfile $OUT/ir.rpt

# 7. 签核输出
defOut -floorplan -netlist -routing $OUT/final.def
write_sdf $OUT/final.sdf
# strmout -library $OUT/final.gds -topCell $DESIGN -layerMap layer.map
```

## 十句话总结 {#summary}

1. **版本对齐比命令正确重要**：md5 钉死输入，80% 的异常源于版本错配。
2. **每一步都要看该步的报告**，攒到最后必然要同时回退多个阶段。
3. **利用率 70% 是甜点**：低于它浪费面积，高于 75% routing 必爆。
4. **CTS 后的 hold 违例先别修**，等真实寄生进来一起修，否则白修。
5. **修 hold 必须锁 setup**：`-fixHoldAllowSetupTnsDegrade false`。
6. **IR 分析要在 routing 后做**，别等 signoff。
7. **DRC 按类型聚合看**，不要一条条看——31 条 spacing = 一个拥塞点。
8. **物理违例的病根几乎都在更早的阶段**：setup 回综合、IR 回电源规划、DRC 回 placement。
9. **越早的决策越贵**：RTL 一行 vs routing 后三天。
10. **真实项目要 3~5 轮迭代**，一遍过只存在于教学案例——包括这一课。