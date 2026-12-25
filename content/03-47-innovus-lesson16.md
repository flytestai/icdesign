---
id: 03-47-innovus-lesson16
no: 50
stage: 3
title: 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接
en: Lesson 18: Placement Closeout and CTS Handoff
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 用五项指标验收 Place，比较普通布局与 ECF 的预估误差、Hold 风险和跨阶段 WNS，复核数据库恢复和交接。
---

## 第 18 课时｜Placement 收尾、Pre-CTS 验收与 CTS 交接 {#l18}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：从第 17 课候选出发，完成 Pre-CTS 门禁、恢复演练和 CTS 交接。
- 交付：l18_pre_cts.enc、同版证据清单、视图与覆盖率、未关闭项及新会话恢复记录。
- 跟做范围：按项目处理早期 Hold 观察。缺时钟、缺约束或关键检查失败需要先关闭。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**04 段第 71–81 行**　原稿保存并设置显示列，验收时补查合法性、拥塞、端点覆盖率和早期时序；记录 Tie 是否在其他流程插入，并把 Pre-CTS 的活动 View 与待复查 Hold 路径交给 CTS。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-prects)
:::

### 本课跟做｜验收失败时能追溯到责任阶段

:::fig stage3-l16-5.png | 真实 Innovus 20.10 菜单入口。①查 Place 或其报告。②经 Clock、Timing 核时钟与视图。③经 Verify 查看物理检查并到显示面板复核。
21,5
27,5
33,5
:::

1. 恢复 `l17_timing_candidate.enc`，写下 Top、Run ID、视图和报告单位。把第 15 课合法性、第 16 课拥塞、第 17 课时序和第 14 课 PG 的最新证据关联到同一候选。若做过网表或几何变动，补跑受影响的检查。
2. 用 Timing/Clock 对照 SDC、活动 View、生成时钟与例外。列出未约束时序端点及豁免依据，保留 ideal clock 标识和 Pre-CTS Hold 跟踪清单。检查时钟与重置的域归属，把 CTS 规格与输入 SDC 关联。
3. 例题：布局合法，拥塞过关，Setup WNS 为 +10 ps，但 `report_analysis_coverage` 或项目等价报告显示两个未约束数据端点。状态记 FAIL，先核对生成时钟、视图绑定或 IO 约束。修正后重新出具覆盖率与 Setup/Hold 报告，再决定是否通过。
4. 用实训包 `pre_cts` 节点生成 `l18_pre_cts.enc`，另开会话恢复并核对 Top、时钟、固定 Macro 和代表性路径。提交快照及伴随数据、网表和约束版本、日志、未关闭风险和可复现的 CTS 输入。通过后进入[第 19 课](/lesson/03-48-innovus-lesson17/#l19)。


#### 跟做 · 用 qor.sh 复盘一次实验

**QoR（Quality of Results）就是把一轮运行的关键结果放到一起比较。** 回到[第 17 课](/lesson/03-46-innovus-lesson15/#practice)的 bank0。假设你移动了接收寄存器，最差路径变快。先别覆盖旧快照，还要看同一组的其他端点、隔壁通道、耗时和功耗代价。

截图里的 `qor.sh` 是项目提供的汇总脚本，无法从拍屏恢复脚本本身。以下示例在 **Linux 的 Bash 终端**逐行操作，目录名换成自己的。先确认脚本来源、参数和默认读取路径，再运行。别把别人的绝对路径抄进工程。

```bash
pwd  # 确认所在目录是待统计的 Run，能看到对应的报告树。
type -a qor  # 先看有没有同名命令或别名，没有定义时会提示找不到。
ls -l "./scripts/qor.sh"  # 示例位置，先核对真实脚本和执行权限。
# alias qor='./scripts/qor.sh'  # 仅在当前交互式 Bash 会话中按需定义，使用前确认没有同名冲突。
# qor  # 仅在项目脚本可信且支持无参数运行时启用，核对输出中的阶段和数据来源。
```

若没有项目脚本，手工填下表一样能完成练习。对比的是同一模块、相同 Place 阶段与分析条件的两次运行，以下为教学数据。表中整组 WNS 与单条路径分别核实，不能用只取 50 条的样本代替完整 TNS。

| 项目 | A 基线 | B 调整接收端后 | 怎么读 |
|---|---|---|---|
| 同一条 bank0 → rd[0] | −180 ps | −60 ps | 目标路径改善 120 ps |
| mem2reg 整组 WNS | −180 ps | −170 ps | 最差值只改善 10 ps，查现在最慢的是谁 |
| 整组 TNS / 违例计数 | −2.40 ns / 26 | −3.10 ns / 41 | 还有更多端点变差，回查新增名单 |
| H / V Overflow | 0.04% / 0.09% | 0.04% / 0.15% | 同口径下 V 上升，查新增热点的坐标 |
| 标准单元密度 | 57% | 58% | 结合局部密度和可放置面积复查 |
| Post-Route DRC | 未运行 | 未运行 | 此时不能记成 0。布线后分别查短路、断路及几何规则 |
| 运行耗时 | 50 分钟 | 65 分钟 | 同机器和线程数下多用 15 分钟，排队时间另计 |
| SVT / LVT / ULVT | 70% / 25% / 5% | 65% / 25% / 10% | 这里按同范围的实例数计算。再查漏电与功耗报告，不能靠占比推算实际功耗 |

**本轮结论。** 保留 A 作基线，B 暂不替换。先查新增的 15 个净违例计数是集中在某个接收模块，还是分散在许多模块。把新旧端点集合做差，核实实际新增和消失的数量。回到第 16 课的热点坐标，判断 V 方向的风险是否与变慢的网重合。下一版只改一个因素，再核对 Hold、DRV 和功能与测试视图。

#### 跟做 · 两份 MBIST 清单各有两行，找出哪一行变了

第一份来自批准的 DFT 清单，第二份来自当前 Post-DFT 映射。以下是纯 Tcl 练习，用一个控制器、一个组的完整实例路径演示。先统一层次分隔符和改名映射。按“控制器＋组号”逐组比较，跨组另查重复归属和批准的例外。

```tcl
# 固定本轮要检查的控制器和 MBIST 组号，后面都用它筛选
set groupName C0/MBIST_0 ;# 固定本轮检查的控制器和组号。
set expected {u_dma/mem0 u_cpu/mem0} ;# 批准清单中的完整实例名。
set actual {u_dma/mem0 u_dma/mem1} ;# 当前网表导出的教学样本。
foreach names [list $expected $actual] { ;# 比较前先核对组内是否重复。
    if {[llength $names] != [llength [lsort -unique $names]]} {error "组内存在重复项"} ;# 防止重复成员被掩盖。
} ;# 完成两份名单的重复检查。
set missing {} ;# 收集原计划中有、实际却没有的对象。
set extra {} ;# 收集实际多出来的对象。
foreach mem $expected { ;# 沿着原计划逐一找成员。
    if {[lsearch -exact $actual $mem] < 0} {lappend missing $mem} ;# 精确匹配完整名字。
} ;# 检查遗漏结束。
foreach mem $actual { ;# 反过来查当前多出来的成员。
    if {[lsearch -exact $expected $mem] < 0} {lappend extra $mem} ;# 收集意外成员。
} ;# 检查多余项结束。
puts [list $groupName missing $missing extra $extra] ;# 同时输出组名、遗漏和新增名单。
```

**预期结果。** missing 是 `u_cpu/mem0`，extra 是 `u_dma/mem1`。把 actual 的第二个名字改回 `u_cpu/mem0` 再跑，两个列表应当都为空。这里只能证明输入的两份名单一致。实际验收还要查控制器连线、宏位置、测试时钟与模式覆盖。

:::scene 最差时序已经转正，可以把设计交给 CTS 了吗？
最差余量 WNS 只描述已检查的路径。交给时钟树综合之前，还要确认该检查的路径都在、单元摆放合法、信号能走通、驱动没有失控。
:::

:::goal 把每项检查写成有证据的结论，分清可以交接和仍需复查的项目。
:::

:::fig plwrap-p1-overview.jpg | 图 18-1：Placement 收尾、Pre-CTS 验收与 CTS 交接课程总览。这一阶段为什么关键（影响时序收敛、决定布线可达性、关系 IR / EM 风险、直接影响 CTS 质量），阶段目标（收敛布局质量、稳定供电网络、清理物理违规、为 CTS 提供干净输入），核心流程（Floorplan / Powerplan 初版 → Placement 优化 → Placement 收尾 → Pre-CTS 验收 → CTS 交接）与重点关注指标（Density、Congestion、IR Drop、EM、DRC、时序 QoR）。目标不是「能跑 CTS」，而是「让 CTS 跑得稳、跑得准、少返工」。
:::

### 一、Placement 阶段结束时，究竟要交付什么？

> **一句话说清这一课**：Placement 做完了，怎么知道能不能交给 CTS？这一课给你**四道验收关卡（Gate）**和一套检查脚本——合法性、密度/拥塞、Pre-CTS 时序/DRV、优化收敛——四关全过，才能把数据库交出去。

打个比方：这就像装修队交房前的验收。**Gate 1** 看墙砌得正不正（布局合法），**Gate 2** 看屋里挤不挤（密度与拥塞），**Gate 3** 看水电通不通、跑得顺不顺（时序与 DRV），**Gate 4** 看有没有把问题藏起来（不能只看 WNS）。每一关都要留证据。


:::fig plwrap-p2-checklist.jpg | 图 18-2：Placement 收尾核心检查项全景。布局合法性（Cell 全部 legalize、无重叠无越界、宏单元边界干净、通道连续）、密度与拥塞（全局 density 平衡、热点区域重点疏导、关注 pin access、避免局部过密）、时序基础状态（setup 违例可控、hold 不要恶化、高扇出网络已处理、关键路径可解释）、物理完整性（filler 补齐、tie cell 合规、endcap 完整、tap cell 间距满足要求、spare cell 规划合理）与收尾输出物（DEF / netlist、约束文件、拥塞图、密度图、关键报表）。
:::

Placement 阶段结束，不是只要标准单元“看起来放满了”就可以进入 CTS。后续 CTS 会在当前标准单元和 Macro 的物理位置基础上建立时钟网络；如果 Placement 不合法、局部拥塞严重、时序约束不完整或数据库不能恢复，CTS 就会在错误的起点上继续工作。

:::fig stage3-l16-1.png | 图 18-3：Placement 收尾闭环：冻结候选版本、检查、保存、恢复并交接。
:::

#### 跑完 Place，先看这五项

先把版本、视图、时间单位和比较基线写在报告顶端。下表借用一个教学项目的数字演示怎样判断。换了工艺、模块、统计方法或阶段，先查对应项目的验收表。

| 看什么 | 怎么读 | 异常时第一步做什么 |
|---|---|---|
| ① Setup 与早期 Hold | 假设内部 Setup 预算要求 WNS ≥ −100 ps，−80 ps 在预算内，−120 ps 超出 20 ps。两者仍是负裕量 | 核对时钟覆盖、WNS、TNS、违例端点。先查异常组，再查 reg2reg、reg2cg（有的流程叫 reg2ckg）、reg2mem 和 mem2reg。Hold 见 5.4 |
| ② Congestion | 在图上圈出连续热点，回报告分开查水平 H 和垂直 V。1% 与 0.05% 是两种示例警戒值，不能凭工艺节点直接选一个 | 放大同一区域核对布线需求、方向和可用资源。全局比例很小也可能堵住 Memory 出口 |
| ③ 局部 Density | 假设普遍落在 40%～60%，局部超过 80% 就放大排查。先核对色标、网格大小和可摆面积 | 叠加模块染色、Pin 密度和拥塞图。确认是单元挤在一起，还是其他模块的连线路过 |
| ④ 全局 Utilization（UT） | 假设标准单元占地 45,000 µm²，可摆区域 100,000 µm²，则为 45%。它描述全局，还要留出 CTS 和 ECO 空间 | 统一 Macro、Blockage 和物理单元的统计口径，再看各轮变化。插入单元会占空间，删减或缩小单元也可能让 UT 回落 |

**记住这一句**：交接不是「看起来放满了」就行——四道 Gate 各有各的证据，缺一份就退回。
| ⑤ DRV 与长线 | 核对 max_transition、max_capacitance、max_fanout 的违例数和最差超限量，另查项目 maxLength 长线目标 | 先确认检查实际启用。对同一根网分别查驱动、线电容和接收脚。长线目标按项目的物理规则处理 |

**为什么 UT 才 45%，局部却能到 85%？** 上面这个模块里，有一小块可摆面积为 1,000 µm²，已经放了 850 µm² 的单元。这块只剩 150 µm²。远处的空位不能直接拿来给这里的时钟缓冲器用。回[第 16 课](/lesson/03-45-innovus-lesson14/#concept)看热点是否撞上狭窄通道。

**接口组要单独算。** 输入到寄存器叫 in2reg，寄存器到输出叫 reg2out，输入直通输出叫 in2out。若接口 WNS 为 −400 ps，先核对顶层分配的预算、参考时钟、输入输出延迟和端口位置。即使优化优先级低，也要说明这 400 ps 由谁处理。不能借用内部组的 −100 ps，更不能把 −400 ps 当作接口默认合格线。

#### 指标看完，再决定是否交接

例如内部 Setup 为 −80 ps，局部 85% 的区域有连续溢出，短路径 Hold 为 −10 ps。此时记录“内部 Setup 在试跑预算内，通道与短路径待核查”。项目允许时保留候选并行试跑，等复查完再决定能否正式交接。下面四个问题用于最后的评审。

| 问题 | 需要证明什么 | 主要证据 |
|---|---|---|
| 1. 合法吗？ | 标准单元处于合法 Row / Site，无未解释重叠、Off-grid 等问题 | 实例状态统计、checkPlace、checkDesign -place |
| 2. 可布吗？ | 密度和 Early Global Route 拥塞在项目预算内，热点有解释 | Density Map、H / V Overflow、Hotspot 报告 |
| 3. 时序结果可信吗？ | SDC / MMMC / 时钟覆盖正确，WNS / TNS / DRV 已按阶段目标评估 | timeDesign -preCTS、check_timing、Coverage、Constraint 报告 |
| 4. 能复现吗？ | 数据库、网表、DEF、约束和设置可追溯；新会话恢复成功 | ENC、Netlist、DEF、Manifest、Restore 验证 |

**注意** 这四项分别回答不同问题。checkPlace 通过不代表可布通；WNS 为正不代表约束覆盖完整；数据库保存成功也不代表它能在新会话中恢复。

:::term Ideal Clock | 理想时钟
分析时不沿实际时钟树逐段计算网络延迟。可以有显式设定的延迟和不确定度。理想时钟下也可能出现 Hold 违例。
:::

:::term Propagated Clock | 传播时钟
分析时沿时钟网络计算延迟，发射端和捕获端的到达时间可能不同。CTS 后要确认传播设置生效，并重查 Setup 与 Hold。
:::

:::term Gate Review | 关卡评审
阶段结束前的正式审核：逐项确认条件达标、记录未关闭的问题、对可接受的问题做书面豁免（waiver）。目的是**不让问题无声地滚到下一阶段**。
:::

### 二、CTS 前四道验收 Gate

**先看例子**　昨天有 800 个被检查的终点，今天只剩 500 个，WNS 却从 −30 ps 变成 ＋5 ps。先找少掉的 300 个终点。只有范围相同，才谈得上优化了多少。

:::fig stage3-l16-2.png | 图 18-4：CTS 前四道验收 Gate。每一道都需要报告证据。
:::

#### 2.1 Gate 1：Placement Legality

确认标准单元和固定对象的位置合法。重点检查 Unplaced、Overlap、Off-grid、Row / Site、Fence / Region、Pin Access 等问题。

#### 2.2 Gate 2：Routability

确认 Density Map 和 Early Global Route 的 H / V Overflow、热点区域符合项目预算。平均密度较低也可能因为宏间通道、Pin Access 或 PG Track 资源不足而无法布线。

:::fig plwrap-p3-pgopt.jpg | 图 18-5：Powerplan 联动优化。Placement 后期供电网络不只是「存在」，更要「好用」：检查 Ring 是否连续、Stripe 间距是否均匀、rail 连接是否完整、PG pin 接入是否顺畅；容易出问题的区域包括宏单元周边、通道狭窄区、高密度逻辑区、时钟门控附近和大电流单元聚集区；优化动作有调整 stripe pitch / width、增加局部补强、打通断点连接、优化宏周边通道、必要时重分布单元。验收看 IR Drop、EM Risk、Voltage Stability 与 Current Path，原则是先找热点再补资源、不只看平均值、兼顾布线资源、供电优化要和布局一起看。
:::

#### 2.3 Gate 3：Timing & DRV

按每个活动 Setup View 检查 WNS / TNS 和违反路径；同时检查 Max Transition、Max Capacitance、Max Fanout 等 DRV，并确认 Timing Coverage。

#### 2.4 Gate 4：Reproducible Handoff

保存完整数据库、优化后网表、DEF、约束视图、Placement / Optimization Mode、报告和 Open Item；在新的 Innovus 会话中恢复并复查。

**验收判定原则** 没有未解释的 Blocking 项；每个 Waiver 有范围、责任人、原因和批准；每个 NOT RUN 都明确写出它阻断了哪项结论。未运行不是 PASS。

### 三、Gate 1：Placement 最终合法性检查

#### 3.1 统计实例放置状态

先确认数据库中实例状态数量，特别是是否还存在 Unplaced 实例。

```tcl
# 统计 fixed / placed / unplaced 实例数量
# 从列表逐个取出元素并执行循环体。
foreach st {unplaced placed fixed} {
    # 从设计数据库读取匹配对象或属性，保存到 insts。
    set insts [dbGet -p top.insts.pStatus $st]
    # 按条件执行对应 Tcl 分支。
    if {$insts eq "0x0"} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: 0"
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: [llength $insts]"
    }
}
```

如果存在 Unplaced，不能只看总数。需要按 Cell Type 或 Hierarchy 分组，判断是缺少 Row / Site、Fence 太小、Hard Blockage 覆盖、还是某个单元库物理尺寸不匹配。

#### 3.2 运行 checkPlace

```tcl
# 检查放置合法性并输出报告
# 检查标准单元放置和位置合法性。
checkPlace reports/final/checkplace.rpt
```

checkPlace 检查已放置和固定单元的相关违规，并在 Violation Browser 中标记位置、输出报告。它本身是检查命令，不会自动修复单元位置。

#### 3.3 运行 Placement 级别设计检查

```tcl
# 检查 Placement 相关数据库问题
# 第 1 行　运行当前设计的指定检查并保存发现的问题。
# 第 2 行　将结果写入给定的文件。
checkDesign -place -noHtml \
    -outfile reports/final/checkdesign_place.rpt
```

将 checkPlace 与 checkDesign -place 一起阅读。若有违规，先定位类别和实例，再回到对应的 Floorplan / Placement 约束修复，之后重新运行整套受影响的检查。

#### 3.4 PG 连接复查

```tcl
# 示例：只检查项目实际使用的 VDD / VSS Special PG 网络
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　限定操作涉及的网络；给主命令传入 -allPGPinPort 这一配置项；给主命令传入 -error 这一配置项。
# 第 3 行　输出报告文件。
verifyConnectivity -type special \
    -net {VDD VSS} -allPGPinPort -error 1000 \
    -report reports/final/pg_connectivity.rpt
```

VDD / VSS 是示例网络名，必须替换成项目实际电源网络。若报告错误数达到 -error 上限，检查可能提前停止；达到上限不能当作完整通过，需要提高上限或缩小范围重新检查。

**检查范围说明** checkPlace 的几何 / Pin Access / Power Pin 检查、verifyConnectivity 的 PG 连通性检查、Power Grid 的 IR / EM Signoff 是三种不同结论，不能互相替代。

### 四、Gate 2：Density 与 Routing Congestion 最终检查

Placement 合法不等于后续一定可布线。CTS 和信号 Route 都需要金属轨道资源；局部热点可能导致时钟树或信号线无法通过。

#### 4.1 生成 Density Map

```tcl
# 生成 Placement Density Map / 报告
# 输出当前标准单元密度图的数值。
reportDensityMap > reports/final/density_map.txt
```

确认报告对应当前数据库和当前 run。检查热点是否集中在 Macro Channel、Core 边缘、IO 周围或高连接密度区域。

#### 4.2 运行 Early Global Route

```tcl
# 估算当前布局的布线资源需求
# 在当前试摆设计上估算布线资源与拥塞。
earlyGlobalRoute
# 输出水平 / 垂直 Overflow
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -overflow \
    > reports/final/congestion_overflow.rpt
# 输出最差热点（示例取前 5 个）
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -hotSpot -num_hotspot 5 \
    > reports/final/congestion_hotspot.rpt
```

Early Global Route 是拥塞估算，不是 Detailed Route，也不代表 DRC-clean。每次修改单元位置、Blockage 或拥塞参数后，都应重新运行估算。

#### 4.3 Overflow 如何判断？

| 指标 | 含义 | 验收时怎么用 |
|---|---|---|
| H Overflow | 水平方向估算布线需求超过可用容量 | 看整体数值及热点分布 |
| V Overflow | 垂直方向估算布线需求超过可用容量 | 结合层方向和拥塞区域判断 |
| Hotspot | 局部连续溢出区域 / 热点 | 确认是否位于宏间通道、Pin 区或关键路径附近 |
| Density Map | 标准单元局部占用情况 | 与 Congestion Map 对照，区分单元拥挤和 Track 瓶颈 |

#### 4.4 两份报告，哪一版更需要拦下来？

沿用[第 16 课](/lesson/03-45-innovus-lesson14/#practice)的读图方法。以下为同一模块、同一估算方式的两份独立练习数据，假设项目允许对轻微孤立风险做试布线复核。

| 版本 | 全块 H / V | 同一 SRAM 出口 | 交接决定 |
|---|---|---|---|
| A | 0.03% / 0.01% | 唯一出口连续三格 H 38/33，邻层被占 | 暂缓常规放行。补查通道或跨区总线，并行试布线 |
| B | 0.08% / 0.02% | 只有一格 H 34/33，邻窗有可用平行轨道 | 先验证绕行、引脚接入和时序。其他检查达标后按项目预算决定 |

**为什么 A 反而更急？** 全块比例小，仍可能堵住唯一出口。把每个未解决的窗口、条件、责任人和下一次复查阶段写进交接单。不要拿团队经验值替代项目验收标准。

#### 放行前对照同一版设计的五项结果

| 交付项 | 至少留下这些证据 | 暂不能放行的例子 |
|---|---|---|
| Density | 总体口径、网格、阈值、热点与邻区坐标 | 改过色标，却没有前后数值 |
| Congestion | 同层、同方向的需求、容量和 H/V 溢出 | 热点 H 降了，邻区 V 却超预算 |
| Module | 同层次标准单元、宏染色图及关键连接说明 | 只截了一张局部图，没查模块另一端 |
| MBIST | Post-DFT 控制器到存储器映射、例外及责任人 | 清单与实际成员不符，或者跨区线未评估 |
| Timing | 各必要视图的 WNS、TNS、违例端点和穿越热点的路径 | 只剩一张 Setup 截图，其他视图没有记录 |

**练习 · 数量对，成员也对吗？** 承接[第 7 课](/lesson/03-38-innovus-lesson7/#concept)，控制器 C0 的 MBIST_0 应含 u_dma/mem0 和 u_cpu/mem0。Post-DFT 导出却出现 u_dma/mem1。先核对重命名和网表版本，再看实际控制器连接。在本课实操里用 Tcl 比对名单。无存储器与未插入 DFT 分别记为“不适用”和“待确认”。

成员正确也要检查距离。若某块宏移动过，分别在功能视图查读写，在测试视图查控制与返回路径。若测试时钟或通路没有被分析，先补覆盖证据，不用功能组的正裕量替代测试结果。

### 五、Gate 3：Pre-CTS Timing、DRV 与 Coverage 验收

#### 5.1 运行 Pre-CTS Timing

```tcl
# 运行 Pre-CTS 时序分析
# 第 1 行　输出时钟树前的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
# 第 3 行　给主命令传入 -prefix 这一配置项。
timeDesign -preCTS \
    -outDir reports/final/timing \
    -prefix placement_final
```

重点检查每个活动 Setup Analysis View 和 Path Group 的 WNS、TNS、Violating Paths。不要只看全局汇总中的一个数字。

#### 拿第 17 课的报告做一次放行判断

回到[原始 Setup 汇总](/lesson/03-46-innovus-lesson15/#concept)。最差 −4 ps，比 −100 ps 好。能交给 CTS 了吗？**现在只能说这个视图的 WNS 达到了假设中的阶段预算，还缺少其他证据。**

若项目明确约定 Place 阶段最多允许欠 100 ps，就写成 `WNS ≥ −0.100 ns`。−80 ps 满足这一项，−120 ps 不满足。这个数字仅为阶段预算示例。100 ps 占 2 ns 周期的 5%，却占 0.5 ns 周期的 20%。所以跨项目使用同一个绝对门槛容易误判。

| 交接记录 | 这张截图能确认的内容 | 还要补什么 |
|---|---|---|
| 视图 | 只展示 func_slow_rcworst 的 Setup | 对照项目要求的活动视图清单，单独检查 Hold |
| 裕量 | WNS 和 TNS 均显示 −4 ps，违例计数 2 | 查 reg2reg 明细、高精度裕量、责任人及后续修复计划 |
| 覆盖 | in2out 为 N/A | 证明没有直通路径，或解释约束、分组和例外 |
| 电气与物理 | 本图没有这些检查值 | 分别附转换时间、电容、扇出、项目线长要求、摆放合法性和拥塞结果 |

**工程汇报练习**　“本轮这个 Setup 视图最差差 4 ps，报告显示两处违例，先查 reg2reg。假设沿用 −100 ps 的阶段预算，WNS 这一项达标。in2out 覆盖情况和其他视图还在核实，暂不下整体放行结论。” 正式签核时，任何仍存在的负裕量都需要按项目规则处理并记录。

#### 5.2 检查约束覆盖

```tcl
# 检查时序约束问题
# 第 1 行　检查时钟、约束和时序覆盖率。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
check_timing -verbose \
    > reports/final/check_timing.rpt
# 查看违反 / 未测试的分析覆盖情况
# 第 1 行　检查时序测试覆盖与未分析项目。
# 第 2 行　按给定字段排列报告内容。
report_analysis_coverage -verbose {violated untested} \
    -sort reason > reports/final/analysis_coverage.rpt
```

如果工具报告没有负 Slack，但主时钟未定义、端点未约束、某些 View 未激活或存在大量 Untested 检查，那么“Timing Clean”可能没有意义。

#### 5.3 检查 DRV 与关键路径

```tcl
# 输出多条最差时序路径
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_timing -max_paths 10 \
    > reports/final/worst_paths.rpt
# 输出所有约束违规（包含 DRV 类报告项，按本机支持选项核对）
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_constraint -all_violators \
    > reports/final/all_violators.rpt
```

检查 Max Transition、Max Capacitance、Max Fanout 等项目级 DRV。对关键路径要区分 Cell Delay 与 Net Delay，确认优化后 WNS / TNS 收敛，而不是只把问题从一条路径转移到另一条路径。

#### 5.4 Pre-CTS 时钟假设

:::fig stage3-l16-3.png | 图 18-6：Pre-CTS Ideal Clock 与 Post-CTS Propagated Clock 的概念对比。
:::

**理想时钟能保证 Hold 吗？** 想象两个寄存器同时听到铃声。后一个刚采到旧数据，输入还要稳住一会儿。前一个发出的新数据如果来得太快，仍可能把这段稳定时间挤掉。理想时钟只简化了铃声怎么传过来。

| 同沿 Hold 算例 | 时间 | 读法 |
|---|---|---|
| 两端时钟到达 | 都是 0 ps | 这次偏斜为零 |
| 新数据最早到达 | 20 + 10 = 30 ps | 最小 CK→Q 加最短数据路径延时 |
| 旧数据必须保持到 | 35 + 5 = 40 ps | 库 Hold 要求再加本次 Hold 不确定度 |
| Hold Slack | 30 − 40 = **−10 ps** | 新数据可能早到 10 ps |

Place 阶段先确认最小延时视图、时钟关系、I/O 的 min 约束和异常短路径。若没有跑对应视图，写“未检查”。若一批路径同时异常，先查共用时钟、约束和库角。不要按理想时钟结果批量堆延时单元。CTS 后确认时钟实际传播，再用项目要求的视图复查两类时序。这个同沿算例中没有周期项，单纯降频也消不掉这 10 ps。

回到[第 17 课时钟练习](/lesson/03-46-innovus-lesson15/#practice)，只推迟捕获时钟，观察两种裕量各自往哪边走。

#### 5.5 这版能不能先试跑到 Post-Route？

**并行试跑是为了拿到更多证据。** 先保留 Place 快照和报告。确认网表、约束、供电和布局基础检查可信，且项目允许，再用单独的实验目录跑 CTS 和 Route。同时分析当前违例。正式交接仍按下方清单逐项决定。

| 从笔记里看到的经验 | 实际该怎么判断 |
|---|---|
| WNS 好于 −0.2 ns | 即大于 −200 ps。−150 ps 满足这个观察条件，但仍然违例。若本项目预算是 −100 ps，它就不达标 |
| 违例计数少于约 2,000 | 先看分母和端点分布。1,000 / 2,000 是 50%，1,000 / 1,000,000 只有 0.1%。少量关键接口也能挡住交接 |
| 最差接近或低于 −1 ns | 先查时间单位、周期、生成时钟、模式、例外和 I/O 预算。若约束正确，继续拆开逻辑级数、长线、扇出和宏引脚绕行 |
| 1 ns 大约能走 2,000 µm | 这是特定项目的粗估。层、线宽、负载、缓冲、工艺角和 RC 都会改变延时。用同工艺同角的实际网段对照 |

**晚间只够开一轮实验时。** 先找异常最重且能验证的那一组。若出现大批跨时钟路径或测试视图丢失，先核对约束和覆盖。若确定 SRAM 读出路径绕远，在副本只调整朝向或位置中的一个。保留基线，第二天按相同模式、角、检查类型、端点和路径组复盘。不要同时换三种约束再猜是哪种生效。

| 阶段 | 练习中的同一条 mem2reg 路径 | 下一步查证 |
|---|---|---|
| Place | Setup −180 ps，估算互连 | 记录理想时钟假设、宏脚和接收寄存器 |
| Post-CTS | Setup −90 ps，改善 90 ps | 比较传播时钟、偏斜、数据路径和不确定度，也查 Hold |
| Post-Route | Setup −230 ps，比 CTS 差 140 ps | 查提取 RC、过孔与绕行，再排查新增最差端点、Open、Short 和 DRC |

这组数字只用于练习。若只看两个阶段的 WNS，最差端点可能已经换了。复盘时同时保存**同一路径的变化**和**全组新出现的违例**。额外记录各阶段实际耗时、排队时间和线程数，下一轮据此安排提交。`make postroute` 是项目构建目标示例，使用前先看本项目的 Makefile、依赖和输出目录。

#### ECF 版提前报了更多违例，应该退回普通版吗？

先分清两件事。**预估准不准**，比较每个版本同一条路径从 Place 到 Post-CTS 差了多少。**设计有没有改善**，比较两版正式 CTS 后的路径、整组统计和物理代价。下面另开一组教学实验，B 版允许工具优化数据路径，和[第 15 课固定数据延迟的算例](/lesson/03-44-innovus-lesson13/#concept)分开记录。

| 同一条路径，单位 ps | A 普通布局 | B 早期建树 |
|---|---|---|
| Place Setup Slack | +40 | −12 |
| 正式 CTS 后 Setup Slack | −40 | −18 |
| 两个阶段的绝对差 | 80 | 6 |
| 正式 CTS 后 Hold Slack | +24 | −3 |

**先做判断。** B 的 Setup 预测差距从 80 缩到 6 ps，建树后的 Setup 也改善了 22 ps。可它仍差 18 ps，而且 Hold 新增 3 ps 违例。可以把 B 留作继续排查的候选，不能说时序已通过，更不能只凭这条路径宣布整块设计受益。

**实操记录单**　用相同的布局前数据库、工具版本、视图和项目约束启动两版。每版保留以下三组证据。

1. **时钟与时序。** 保存 ECF 开关、Useful Skew 设置、Spec 来源、早期树日志以及有无延迟标注。记录固定起终点、有效边沿、数据路径和门控检查，同时比较各组 WNS、TNS 与违例端点数。遇到路径被改写或端点消失要单列说明。
2. **物理资源。** 用相同图例、网格和层范围叠看两版热点。对同一条宏间通道记录横向和纵向溢出、局部密度、时钟单元数、时钟线长与引脚可达性。新热点若恰在 ICG 下游，按[第 19 课](/lesson/03-48-innovus-lesson17/#concept)区分使能路径和时钟分支。
3. **正式结果。** 两版都跑到相同 CTS 检查点，按相同的 Post-CTS 约束比较。条件允许再追到 Post-Route，复核实际布通情况、DRC、提取后的 Setup/Hold、功耗、面积和全流程用时。没有测到的项写“未评估”。

**没有 ECF 证据时怎么办？** 核对启动界面、开关设置是否晚于布局调用、Spec 和接收点是否有效、是否只恢复了旧数据库或只跑了增量步骤。先查日志，再决定重跑哪一步。

### 六、优化收敛：不能只看 WNS

Cadence 建议在 Pre-CTS 优化过程中跟踪每个活动 Path Group 的 WNS / TNS 收敛、实例物理移动、Routing Congestion 和 DRV 修复收敛。

| 观察项目 | 为什么要看 | 异常信号 |
|---|---|---|
| WNS / TNS | 判断最差路径和整体违例趋势 | 某个 Path Group 长期不收敛 |
| Violating Paths | 观察违例路径数量变化 | WNS 改善但违例路径数量明显增加 |
| Physical Update | 观察实例最大 / 平均移动量 | 关键路径单元被大幅拉开 |
| Congestion | 观察布局优化是否损害可布线性 | Timing 改善但 Overflow / Hotspot 恶化 |
| DRV Fixing | 观察 Transition / Cap / Fanout 修复 | 优化结束仍有大量未解释 DRV |
| Area / Power | 观察 Buffer / Upsize 带来的代价 | 面积或功耗超出项目预算 |

#### 从多阶段表格里定位第一次明显退化

先沿列找路径组，再沿行找阶段。照片里的红框标出了 in2reg。下面保留这种读法，用一组清晰的教学数据重做练习，不推测照片里看不清的数字。

:::querylab stages
in2reg 的 Setup WNS 从 −48 ps 到 −186 ps，再到 −174 ps。第一次明显变差发生在 CTS 后。
:::

**第一遍看变化。** in2reg 在 CTS 后损失 138 ps，布线后回升 12 ps。即使最后一行仍然很差，优先比较 Place 和 CTS 两个数据库。再切换 reg2out，看看是不是所有接口都朝同一个方向变化。

**第二遍看口径。** 多个数挤在同一格，先核对脚本的表头和单位。只有明确按 WNS / TNS / 违规数输出，才能这样拆读。worst 行的最差视图可能换了，先固定同一个模式、角、路径组和检查类型再比较。

**第三遍看具体端点。** 同组最差端点可能已经换人。分别在两次运行里重报旧端点和新端点。对于 in2reg，先查输入端口的外部预算、参考时钟和捕获时钟是否已传播，再看端口到首级寄存器的距离、绕行与负载。回到[第 17 课](/lesson/03-46-innovus-lesson15/#practice)把端点反查到实例与路径。

**复盘示例**　“同一 Setup 视图里，in2reg 在 CTS 后下降 138 ps。我会先对照两个阶段的最差端点和时钟到达时间，再判断该调整接口附近的摆放，还是先核对时钟模型。” 单看两行 WNS，还不足以认定时钟树有问题。

:::fig stage3-l16-4.png | 图 18-7：Placement Final Review 报告字段示例。所有数值均为虚构教学数据，不能作为真实项目验收结果。
:::

### 七、Innovus 20.10 GUI：最终检查菜单定位

:::fig stage3-l16-5.png | 图 18-8：真实 Innovus 20.10 主界面，标注 Place / Clock / Timing / Verify 菜单及 All Colors 显示区域。原始会话显示 Not in Memory。
:::

#### 7.1 GUI 操作步骤

- 在新会话或当前会话中恢复[第 17 课](/lesson/03-46-innovus-lesson15/#l17)完成的 Placement 数据库，确认底部不再显示 Not in Memory。
- 点击 Place 菜单，查看当前版本提供的 Placement / Optimization 功能。
- 点击 Timing 菜单，查找 Report Timing / Debug Timing 相关功能。
- 点击 Verify 菜单，查看可用的 Placement / Connectivity 检查入口。
- 点击 Clock 菜单，确认后续 CTS 相关入口所在位置；本课不启动 CTS。
- 在右侧 All Colors 中展开 Instance、Row、Blockage、Power、Net、Route 和 Layer，检查对象显示。
- 对照 Tcl 报告，放大查看违反 Marker、Density Hotspot 和关键路径位置。

这张空会话截图只用来找菜单入口。载入摆放结果，打开检查报告，核对当前设计名和运行时间。

#### 7.2 实操 · 同一条路径分别出报告

恢复 A 和 B 版各自的布局结果，在各自会话运行下面的只读查询。例子假设功能视图里有一条由上升沿触发的 FF1 → FF2 路径。把层次名换成第 15 课记录的真实对象。门控检查要另选 EN 端点，并核对报告标题中的检查类型。

```tcl
# 从发射端时钟脚出发，配合接收端数据脚复现同一条路径
set src_ck [get_pins {FF1/CK}] ;# 找发射端的时钟脚，替换为设计中的实际引脚。
set dst_d [get_pins {FF2/D}] ;# 固定接收端，不能直接比较两份最差路径榜首。
if {[sizeof_collection $src_ck] != 1 || [sizeof_collection $dst_d] != 1} {error "请核对起终点"} ;# 查不到或多匹配时停止。
report_timing -from $src_ck -to $dst_d -path_type full_clock -check_type setup -max_paths 1 ;# 读取当前分析条件下的建立检查。
report_timing -from $src_ck -to $dst_d -path_type full_clock -check_type hold -max_paths 1 ;# 在有效的最小延迟视图下另查保持检查。
reportCongestion -overflow ;# 按 Legacy 项目当前可用的布线估计检查溢出。
```

若只看到理想时钟延迟，回查优化日志中的 ECF 标注、保存时点和当前分析模式。报告中没有逐级时钟网络，不代表本轮没有建过初步树。缺少布线估计时先按项目流程生成估计，不能把空报告登记为零。

**记录交接信息。** 下方“完整 Tcl”参考模板会读取变量 `run_clock_model`。先按日志核实本轮设置，再在同一会话中填写模型、开关和证据来源。不要把上一轮的值沿用到新数据库。

```tcl
# set run_clock_model {ECF on, preCTS useful skew off, Clock DAG checked in B.log} ;# 仅示范格式，改为本轮实查结果后再启用。
```

### 八、完整 Tcl：Placement Final Review 验收脚本

下面的脚本按“记录状态 → 合法性 → PG → 密度 / 拥塞 → 时序 / DRV → 保存交付”的顺序执行。请先创建 reports / checkpoints 目录，并在项目副本中执行。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - Placement Final Review
# 教学模板：替换 Net 名、目录和项目特定参数
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "placement_cts_handoff_01"
# 从设计数据库读取匹配对象或属性，保存到 top_name。
set top_name [dbGet top.name]
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 0. Create unique run directories
# 按条件执行对应 Tcl 分支。
if {[file exists $chk_dir]} {
    # 报告错误并终止当前 Tcl 流程。
    error "Checkpoint directory already exists: $chk_dir"
}
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/timing"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "RUN_ID = $run_id"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "TOP    = $top_name"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "INSTS  = [dbGet top.numInsts]"
# 1. Record placement status counts
# 从列表逐个取出元素并执行循环体。
foreach st {unplaced placed fixed} {
    # 从设计数据库读取匹配对象或属性，保存到 insts。
    set insts [dbGet -p top.insts.pStatus $st]
    # 按条件执行对应 Tcl 分支。
    if {$insts eq "0x0"} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: 0"
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "$st: [llength $insts]"
    }
}
# 2. Record non-default modes / analysis setup
# 查询放置流程的实际配置。
getPlaceMode -nonDefault
# 查询当前优化设置。
getOptMode -nonDefault
# 读回当前时序分析模式。
getAnalysisMode
# 3. Placement legality
# 检查标准单元放置和位置合法性。
checkPlace "$rpt_dir/checkplace.rpt"
# 第 1 行　运行当前设计的指定检查并保存发现的问题。
# 第 2 行　将结果写入给定的文件。
checkDesign -place -noHtml \
    -outfile "$rpt_dir/checkdesign_place.rpt"
# 4. PG connectivity - replace with actual PG net names
# 第 1 行　核对选定网范围内的电气连通性。
# 第 2 行　限定操作涉及的网络；给主命令传入 -allPGPinPort 这一配置项；给主命令传入 -error 这一配置项。
# 第 3 行　输出报告文件。
verifyConnectivity -type special \
    -net {VDD VSS} -allPGPinPort -error 1000 \
    -report "$rpt_dir/pg_connectivity.rpt"
# 5. Density and congestion estimate
# 输出当前标准单元密度图的数值。
reportDensityMap > "$rpt_dir/density_map.txt"
# 在当前试摆设计上估算布线资源与拥塞。
earlyGlobalRoute
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -overflow \
    > "$rpt_dir/congestion_overflow.rpt"
# 第 1 行　报告当前布线估计中的拥塞与溢出。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
reportCongestion -hotSpot -num_hotspot 5 \
    > "$rpt_dir/congestion_hotspot.rpt"
# 6. Pre-CTS timing and coverage
# 第 1 行　输出时钟树前的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
# 第 3 行　给主命令传入 -prefix 这一配置项。
timeDesign -preCTS \
    -outDir "$rpt_dir/timing" \
    -prefix placement_final
# 第 1 行　检查时钟、约束和时序覆盖率。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
check_timing -verbose \
    > "$rpt_dir/check_timing.rpt"
# 第 1 行　检查时序测试覆盖与未分析项目。
# 第 2 行　按给定字段排列报告内容。
report_analysis_coverage -verbose {violated untested} \
    -sort reason > "$rpt_dir/analysis_coverage.rpt"
# 第 1 行　按所选路径、视图和分析类型生成时序报告。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_timing -max_paths 10 \
    > "$rpt_dir/worst_paths.rpt"
# 第 1 行　按给定类型检查约束违例。
# 第 2 行　把上一条命令的标准输出写入此处列出的报告文件。
report_constraint -all_violators \
    > "$rpt_dir/all_violators.rpt"
# 7. Save handoff artifacts
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/accepted.enc"
# 导出当前设计版本的网表。
saveNetlist "$chk_dir/accepted.v"
# 按指定选项将设计的物理信息导出为 DEF。
defOut "$chk_dir/accepted.def"
# 8. Write a simple manifest
# 打开文件，将通道句柄保存到 mf。
set mf [open "$rpt_dir/manifest.txt" w]
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "run_id: $run_id"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "top: $top_name"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "instance_count: [dbGet top.numInsts]"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "timing_stage: Pre-CTS"
set clk_model "未核实，交接前补齐" ;# 无证据时保留缺项，不把 ECF 版自动登记成普通理想时钟。
if {[info exists run_clock_model]} {set clk_model $run_clock_model} ;# 由本次运行脚本提供已核实的时钟模型和开关状态。
puts $mf "clock_assumption: $clk_model" ;# 交接时与日志、Spec 和活动视图一起复核。
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "checkpoint: $chk_dir/accepted.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "netlist: $chk_dir/accepted.v"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "def: $chk_dir/accepted.def"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "reports: $rpt_dir"
# 打印所示变量、提示或查询结果，供练习时核对。
puts $mf "waivers_and_open_items: document separately"
# 关闭文件句柄并将缓冲写入文件。
close $mf
# 打印所示变量、提示或查询结果，供练习时核对。
puts "PLACEMENT REVIEW FILES WRITTEN: $run_id"
```

**脚本执行注意** VDD / VSS 仅为示例；不同项目可能有多个 Power Domain。report_analysis_coverage、report_constraint 等选项必须用本机 Innovus 20.10 help / man 核对。脚本运行成功只代表命令执行完毕，不代表四道 Gate 自动 PASS。

### 九、CTS Handoff：交给 CTS 的不只是一个 ENC

**跟做提示**　列出应有的模式和检查项，逐行填入报告名与结果。没有跑的标为 NOT RUN。若保持分析仍采用理想时钟，注明假设并列出建树后要重查的短路径。

:::fig plwrap-p5-handoff.jpg | 图 18-9：CTS 交接需要交什么。交接的本质是把「干净的物理设计输入」交给时钟树综合：设计数据（最新 netlist、DEF、floorplan / blockage 信息、电源网络状态）、时序与约束（SDC 完整一致、clock 定义准确、uncertainty 合理、I/O 约束明确、MMMC 场景齐全）、CTS 相关策略（skew target、latency 目标、buffer / inverter 可用库、NDR / route rule、clock gating 处理策略）、需要提前说明的风险（拥塞敏感区域、宏附近限制、特殊电源域、已知关键路径）。交接完成的标志：数据一致 → 约束确认 → 风险说明 → CTS 启动。交接越清楚，CTS 迭代越少。
:::

:::fig stage3-l16-6.png | 图 18-10：CTS Handoff Package：数据库、网表、DEF、约束、CTS Spec 和验收证据。
:::

| 交付内容 | 具体文件 / 信息 | 为什么需要 |
|---|---|---|
| 数据库 | accepted.enc 及其配套数据目录 | CTS 恢复的物理设计状态 |
| 优化后网表 | accepted.v | Placement / Pre-CTS 优化可能改变实例和连接 |
| DEF | accepted.def | 方便跨工具审阅位置和物理对象 |
| 约束与视图 | SDC、MMMC、Active Setup / Hold Views | 让 CTS 团队知道时序分析使用了什么约束 |
| CTS Specification | 时钟分组、目标、Buffer / Inverter / ICG Cell、NDR、Routing Layer、Shield 规则 | 为时钟树综合提供明确配置 |
| 模式与限制 | getPlaceMode、getOptMode、getAnalysisMode、dont_use 列表 | 保证结果可复现 |
| 验收报告 | checkPlace、PG Connectivity、Density、Congestion、Timing、DRV、Coverage | 说明当前状态和遗留问题 |
| Manifest / Open Items | Run ID、工具版本、Waiver、NOT RUN、责任人 | 追踪版本、边界和待办 |

#### 9.1 推荐交付目录

:::fig stage3-l16-7.png | 图 18-11：CTS Handoff 目录结构示意图。
:::

```text
placement_cts_handoff/
|-- checkpoints/
|   `-- accepted.enc
|-- netlist/
|   `-- accepted.v
|-- def/
|   `-- accepted.def
|-- constraints/
|   |-- design.sdc
|   `-- mmmc/
|-- cts/
|   |-- cts_spec.tcl
|   |-- clock_cells.txt
|   `-- clock_ndr_rules.txt
|-- reports/
|   |-- checkplace.rpt
|   |-- checkdesign_place.rpt
|   |-- pg_connectivity.rpt
|   |-- density_map.txt
|   |-- congestion_overflow.rpt
|   |-- congestion_hotspot.rpt
|   |-- timing/
|   |-- check_timing.rpt
|   |-- analysis_coverage.rpt
|   `-- all_violators.rpt
|-- modes/
|-- logs/
`-- README_handoff.md
```

#### 9.2 新会话恢复验证

- 启动一个新的 Innovus 20.10 会话，使用项目认可的 Restore 流程恢复 accepted.enc。
- 确认 Top Name、实例数量、数据库版本和关键输入路径与 Manifest 一致。
- 重新查询 Macro 的位置 / Orientation / Status，确认 Fixed Macro 没有意外移动。
- 重新运行 checkPlace 和关键 PG Connectivity 检查。
- 重新生成 Pre-CTS Timing Summary，并与交接报告比较。
- 确认报告时间戳晚于当前候选数据库，避免误用旧报告。

**重要** 文件存在不等于恢复成功。必须在新会话中恢复并复查。若恢复后的 WNS / TNS、实例数量或关键对象与交接报告不一致，应先查明原因，不要直接交给 CTS。

:::fig plwrap-p7-8q.jpg | 图 18-12：交接前必须回答的 8 个问题一页总结：布局是否完全 legal？拥塞热点是否可接受？密度是否均衡？Power Ring / Stripe 是否完整？IR / EM 风险是否已评估？DRC、filler、tap、tie 是否收尾完成？SDC、MMMC、库版本是否一致？CTS 目标与限制是否说清楚？8 项都通过可进入 CTS；有局部问题先做 targeted fix；有系统性问题回到 Placement / Powerplan 重新优化。核心思路：输入干净 CTS 才稳定，供电稳时钟树才好收敛，交接清楚团队协作才高效。
:::

#### 交接演练 · 谁来证明扫描链没有接错？

接手人拿到第 15 课的重排结果，发现网表是 A → C → B → D，随附链表还是 A → B → C → D。两版都是 4 节，入口和出口也一样。**只数寄存器抓不到这个问题。** 从全零开始移入 1、0，第二拍那一位在新链的 C，按旧表却会定位到 B。

| 核对项 | 放到交接包里的证据 |
|---|---|
| 设计身份 | 同一个 Run ID 的网表、快照、链定义来源和重排日志 |
| 结构完整 | 比较各链的入口、出口、长度、成员、固定段和实际顺序。解释每一处批准变更 |
| 功能与测试 | 功能等价结果或待办、扫描链追踪和测试规则检查、移位与捕获场景覆盖 |
| 下游动作 | 与 DFT 负责人确认新链映射、测试向量更新与验证计划，写清 Post-CTS 复查点 |

这份旧链表应退回重出，不能改文件名冒充同版。设计本来没有扫描链时，写明不适用的依据。项目要求这项检查但尚未执行时，标记 NOT RUN，写明阻断范围，按项目放行规则处理。

### 十、CTS 前 Gate Review 验收清单

:::fig plwrap-p4-gatelist.jpg | 图 18-13：Pre-CTS 验收清单六大面板。布局质量（合法化完成、密度分布合理、拥塞热点可接受、宏周边干净）、供电网络（PG 连接完整、Ring / Stripe 连续、重点区域 IR 风险已评估、无明显 EM 隐患）、时序状态（setup 结果可收敛、hold 无异常恶化、高扇出网络已修复、关键路径清晰）、物理违规（DRC 基本清零、tap / endcap / filler 完整、tie cell 使用规范）、约束与数据（SDC 更新一致、RC / library 版本正确、MMMC 场景齐全、netlist / DEF 对齐）、交接判断（能否直接进 CTS？是否还需回到 Placement 修补？问题是局部还是系统性？）。
:::

#### 提交前的最终评审

以下清单由项目、时序和 CTS 负责人共同确定通过条件。

- Module 和 MBIST 两张图对应同一版布局，功能层次、组成员、测试连线及异常跨区路径已核实。

- Placement 数据库来源明确，Run ID 和 Baseline 可追溯。
- Unplaced 实例为 0，或每个例外都有书面解释和批准。
- checkPlace / checkDesign -place 的未处理违规已关闭。
- Macro、Blockage、Region / Fence、PG 和 Floorplan 对象没有被意外破坏。
- PG Connectivity 检查覆盖了项目实际电源网络，报告没有达到错误数量上限而提前停止。
- Density Map、Early Global Route、H / V Overflow 和 Hotspot 已按项目预算评估。
- 每个活动 Setup View 的 WNS / TNS 和 Violating Paths 已审阅。
- Max Transition / Max Capacitance / Max Fanout 等 DRV 达到当前阶段要求，例外已记录。
- check_timing 和 Analysis Coverage 中的缺失约束、未测试检查和 Unconstrained Endpoints 已解释。
- Pre-CTS 时钟假设、ECF 与 Useful Skew 状态、时钟 Latency / Uncertainty 和 Analysis View 已写入 Manifest。
- ENC、Netlist、DEF、SDC、MMMC、CTS Spec、模式和报告已归档。
- 新会话恢复验证成功，报告与当前数据库一致。
- 每个 Waiver 有范围、责任人、原因和批准；每个 NOT RUN 都明确标记。

**验收结论怎么写** 可以写 READY FOR CTS（满足项目入口条件）、READY WITH APPROVED WAIVERS（有批准的限定例外）、NOT READY（仍有 Blocking 项）。不要把 Pre-CTS 时序验收写成 Timing Signoff。

### 十一、常见问题与排查

:::fig plwrap-p6-pitfalls.jpg | 图 18-14：从 Placement 收尾到 CTS 交接的六个常见坑与实战建议：只看时序不看拥塞（CTS 后布线更差）；Powerplan 平均值很好但局部热点严重（IR / EM 风险被低估）；高扇出网络拖到 CTS 再处理（时钟与数据路径相互干扰）；物理 filler / tap / tie 不完整（后续 DRC 与可靠性问题增多）；约束版本不一致（CTS 结果不可比、难复现）；交接只给文件不给风险说明（后续团队反复返工）。附问题预防关键时点与红 / 黄 / 绿风险等级速览。实战口诀：先看布局，再看供电；先清数据，再交 CTS。
:::

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| Unplaced 数量不为 0 | Row / Site 缺失、Hard Blockage、Fence / Region 容量不足 | 按 Cell Type / Hierarchy 分组定位，必要时回 Floorplan 修正 |
| checkPlace 有重叠 / Off-grid | 合法化未完成、Site / Row 不匹配、Cell Padding 过大 | 检查 LEF、Row、Blockage 和 Placement 约束后重新布局 |
| Density 正常但 Overflow 高 | 宏间通道、Pin Access、PG 或 Routing Layer 瓶颈 | 查看 Hotspot 和 Layer Breakdown，不能只降全局密度 |
| WNS 改善但 TNS 恶化 | 少数最差路径改善，但更多路径轻微变差 | 按 Path Group 对比 WNS / TNS / Violating Paths |
| WNS 为正但 Coverage 很差 | SDC 缺失、时钟未定义、View 未激活 | 修正约束并从 Placement / Optimization 重新运行 |
| Pre-CTS Hold 有大量负 Slack | 可能集中在共同约束、时钟关系或短数据路径 | 立即核对最小延时视图和异常路径，记录剩余风险，CTS 后复测 |
| 恢复后报告不一致 | 旧报告、旧数据库、模式或约束不一致 | 新目录重新生成完整证据集，核对时间戳和 Run ID |
| Macro 位置变化 | Macro 没有 Fixed，或运行了会移动 Macro 的流程 | 恢复 Floorplan / Powerplan 基线，确认 Macro 状态和 PG 网格 |

:::lab 上机练一遍
1. 恢复 Placement 候选数据库，记录 Top Name、实例数量和 Run ID。
2. 统计 fixed / placed / unplaced 实例数量，确认是否还有 Unplaced。
3. 运行 checkPlace 和 checkDesign -place，记录违规类型与数量。
4. 运行 verifyConnectivity，确认项目实际 VDD / VSS PG 网络连接。
5. 运行 reportDensityMap、earlyGlobalRoute、reportCongestion -overflow 和 -hotSpot。
6. 运行 timeDesign -preCTS，按每个活动 Setup View / Path Group 记录 WNS、TNS 和 Violating Paths。
7. 运行 check_timing、report_analysis_coverage 和 report_constraint，确认 Coverage / DRV。
8. 保存 accepted.enc、accepted.v、accepted.def、CTS Spec、约束和验收报告。
9. 在新会话恢复数据库，重新运行关键检查并对比报告。
10. 填写 CTS Gate Review，明确 PASS / WAIVER / NOT RUN / OPEN ITEM。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 把 −100 ps 当作所有项目的放行线
一条 −80 ps 的接口路径也可能用完了上层分配给模块的预算。先确认项目对该阶段、该视图和该路径组的要求。再看 WNS、TNS、违例计数、约束覆盖和前后趋势，记录剩余风险。不能因为路径组叫 in2out 就忽略它。
:::

:::pitfall 只看 unplaced 数量，不看 off-grid 和 pin access
**现象**：`checkPlace` 报「0 unplaced」，觉得布局完全合法。

**事实**：合法性有多个维度，unplaced 只是其中之一：

| 问题 | 后果 | 检查方式 |
|---|---|---|
| **Unplaced** | 单元没摆上去，功能缺失 | checkPlace 直接报 |
| **Overlap** | 单元重叠，物理上不可能 | checkPlace 报 |
| **Off-grid** | 不在 Row/Site 网格上，光刻出问题 | 需要单独看 |
| **Pin Access** | 引脚被堵住，后面布不出线 | 需要 Early Global Route 才暴露 |

**后果**：unplaced=0 就放行，到 route 阶段发现大量 pin access 失败和 DRC，那时已经无法通过挪单元解决。

**做法**：四类都查，尤其 pin access 要靠 EGR（Early Global Route）提前暴露。
:::

:::pitfall 交接只给数据库，不做新会话恢复验证
**现象**：`saveDesign` 存完就交，觉得交付完成。

**事实**：很多状态在内存里，没进数据库。对方新开会话 load 出来，可能与你看到的不一致。

**后果**：对方基于错误的起点做 CTS，做到一半发现设置不对，全部返工。

**做法**：交付前必须自己走一遍：退出 → 重开 → load 数据库 → 逐项核对（设计名、单元数、约束、模式、报告）。**这一步花 5 分钟，能省对方一天。**
:::

:::pitfall 把没查的项标成「通过」
**现象**：Gate Review 清单里有些项没跑（比如 MMMC 某个 corner），但为了赶进度直接打勾。

**事实**：Gate Review 的价值在于「诚实记录」。把 NOT RUN 标成 PASS，等于把一个未知风险伪装成已解决。

**后果**：这个 corner 的问题要到 signoff 阶段才暴露，而那时所有阶段的优化都是基于不完整的信息做的——可能需要全流程重跑。

**做法**：状态只有三种，如实标：**PASS（查过且过）/ WAIVER（查过不过但可接受，需说明理由）/ NOT RUN（没查）**。NOT RUN 是合法的状态，撒谎不是。
:::


:::quiz
一个视图没有报告，另一个视图通过了，交接时能写全部通过吗？|不能。缺少报告的视图仍待核实。补跑或说明为何不适用并取得确认，再更新交接结论。
ECF 把预测差距从 80 ps 缩到 6 ps，就能签收吗？|还不能。实例中正式 CTS 后 Setup 仍差 18 ps，Hold 又差了 3 ps，还要查其他路径、拥塞与代价。
同一组 WNS 在 CTS 后下降 138 ps，能证明同一条路径慢了 138 ps 吗？|不能。先固定视图并对比两个阶段的端点，分别跟踪原最差路径和新最差路径。
理想时钟下两端同时到达，新数据最早 30 ps 到，旧数据要保持 40 ps。Hold 结果如何？|30 − 40 = −10 ps。先核查约束和短路径，建树后复查。
预算为 WNS ≥ −100 ps，−80 ps 已经算签核通过吗？|只满足这次阶段预算，仍有 80 ps 负裕量。还要查其他组、视图和物理风险。
目标路径改善 120 ps，整组 WNS 只改善 10 ps，矛盾吗？|不矛盾。最差端点可能换了，分别比较同一路径和整组统计。
违例计数从 26 到 41，能否断言恰好新增 15 个端点？|不能。净增 15，仍可能同时有旧违例消失和新违例出现。要按同一统计口径核对端点集合。
QoR 里没有 Post-Route DRC 数据，能填 0 吗？|不能。标注未运行或未采集，布线后核对检查范围与原始报告。
比 −200 ps 好，同时违例数只有 4 个，能直接交接 CTS 吗？|还要核对项目预算、关键接口、模式覆盖和物理检查。并行试跑只为收集证据。
同一端点从 −180 ps 到 −90 ps，再到 −230 ps，如何汇报？|CTS 后改善 90 ps，布线后相对 CTS 恶化 140 ps，相对 Place 恶化 50 ps。继续核对时钟条件、提取 RC 和新违例端点。
MBIST 的成员数量与原计划相同，可以直接判为一致吗？|还须逐项核对实例映射、控制器和实际连接，再查跨区测试路径。
假设阶段预算是 WNS ≥ −100 ps，测得 −120 ps 和 −80 ps，哪个满足？|只有 −80 ps 满足这一项。还需核对其他门槛、视图和约束覆盖。
截图只有一份 Setup 汇总，能证明整个模块适合进入 CTS 吗？|证据不足。还需检查其余必需视图、Hold、覆盖率、DRV、合法性和拥塞等。
链首、链尾、长度都一样，可以沿用旧扫描链表吗？|还要逐段追踪实际顺序和成员，并按新网表核对测试位映射。
:::

:::check
- 能从同长度、不同顺序的两份链表中识别错误，并说清交接责任。
- 能说出 CTS 前的四道验收门，以及每道门查什么
- 能手算理想时钟下的 Hold 反例，说明 CTS 前记录什么、建树后如何复查
- 知道 WNS 在容忍范围内不等于可以放行，要配合 TNS / path group / 趋势
- 知道 unplaced=0 不等于布局合法，还有 off-grid 和 pin access
- 会跑 Early Global Route 提前暴露可布线性问题
- 能做新会话恢复验证，知道要核对哪些项
- 会用 PASS / WAIVER / NOT RUN 三种状态如实记录 Gate Review
:::
