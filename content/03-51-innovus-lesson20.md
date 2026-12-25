---
id: 03-51-innovus-lesson20
no: 54
stage: 3
title: 第 22 课时｜正式运行 CTS 与结果初步分析
en: Lesson 20: Running CTS and Initial Result Analysis
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 在正式建树前读取 ccopt_design 预检日志，对照驱动、布线、边沿、距离、平衡组与结论，建树后再验收实际结果。
---

## 第 22 课时｜正式运行 CTS 与结果初步分析 {#l22}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：首次 CTS。
- 交付：l22_cts.enc、Sink 覆盖、时钟树与最差路径。
- [读懂 CTS Log 与 Clock DAG 统计](/lesson/03-51-innovus-lesson20/#topic-14)
- [对比 Guided 和 Routed 线长](/lesson/03-51-innovus-lesson20/#topic-6) · [打开 CTD 看结构与延迟](/lesson/03-51-innovus-lesson20/#topic-10)
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**05 段第 67–107 行**　识别 -cts 模式，跟读传播时钟设置、选择时钟网、路由与固定动作。打开真实报告，对同一 View 读树、组、Sink 总数和最差路径；用前后日志核对是否发生源延迟变化。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-cts)
:::

:::scene 日志最后写着 All good，为什么还要查时钟树？
预检查告诉你建树条件是否满足。真正建完以后，还得确认该收到时钟的引脚都收到了，而且工具平衡的是预期那一组。把准备、执行和验收分开看。
:::

:::goal 对照建树前后的树名、接收点数量与实际时钟路径。
:::

### 一、CTS 正式运行闭环

> **一句话说清这一课**：Spec 写好了，这一课就是**把 CTS 真正跑起来并验收**：备份 → 选对执行模式 → 跑 `ccopt_design` → 看时钟树报告和 Skew Group → 用真实时钟重跑时序 → 用 Clock Tree Debugger 沿一只 CK 对结构和延迟。

打个比方：这就像管网施工的「开工 → 通水试压 → 验收」。跑完不算完，得看**每家水压够不够（Skew）**、**最远那户水压掉了多少（Insertion Delay）**、**真实通水后（Propagated Clock）时序还过不过**。


:::fig stage3-l20-1.png | 图 1：从 Pre-CTS Checkpoint 到 Post-CTS 验收的完整执行闭环。
:::

CTS 的任务是把 Ideal Clock 变成实际的时钟网络。它会在时钟源和时钟 Sink 之间插入 Clock Buffer / Inverter，构建分支，并对时钟网络进行详细布线。

| 步骤 | 操作 | 要得到的证据 |
|---|---|---|
| 1. 恢复数据库 | 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)配置完成的 Placement 候选数据库 | Top、Run ID、数据库状态正确 |
| 2. 前置检查 | 运行 CTS prerequisite / CTS config 检查 | 没有未解决的 Blocking Error |
| 3. 运行 CTS | 选择 ccopt_design 或 ccopt_design -cts | Log 正常完成，时钟树被建立 |
| 4. 详细布线 | CCOpt / CCOpt-CTS 自动调用 NanoRoute 对 Clock Net 详细布线 | 时钟网络布线结果 |
| 5. Propagated Clock | 工具切换到传播时钟并更新 Root Source Latency | 真实时钟延迟进入时序分析 |
| 6. 报告验收 | Timing、Tree、Skew Group、DRV 和 CTD 检查 | 可复核的 Post-CTS 证据 |

**先备份再执行** CTS 会改变数据库、插入 Buffer / Inverter、更新时钟网络并产生布线结果。任何正式运行前都应保存 Pre-CTS Checkpoint，确保失败后可以回到同一基线。

### 二、选择正确的 CTS 执行模式

**先看例子**　计划里有 128 个时钟脚，报告列出 120 个平衡目标。先列出少掉的 8 个，看看是否属于另一组、被门控截断，或按设计不参与平衡。不要看到差值就补 8 个点。

:::fig stage3-l20-2.png | 图 2：独立 CCOpt-CTS 与完整 CCOpt 的工作范围对比。
:::

| 比较项目 | ccopt_design -cts | ccopt_design |
|---|---|---|
| 主要用途 | 独立 CTS / Global Skew Balancing | 完整 Clock Concurrent Optimization |
| 建立时钟树 | 是 | 是 |
| 时钟详细布线 | 是 | 是 |
| 时钟传播模式切换 | 自动 | 自动 |
| 数据路径并发优化 | 不包含完整 CCOpt 数据路径优化 | 包含 |
| 后续 Setup 优化 | 通常需要 optDesign -postCTS | 通常不需要额外完整 Post-CTS Setup 优化 |
| Hold / DRV | 仍需检查并按结果处理 | 仍需检查并按结果处理 |

#### 2.1 方式 A：独立 CTS

```tcl
# 执行 CTS 和 Global Skew Balancing
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -cts
# 独立 CTS 后，通常还需要进行数据路径 Setup 优化
# 执行时钟树后优化，具体范围取决于当前模式。
optDesign -postCTS -outDir reports/postCTS_opt
```

该模式先建立并平衡时钟树，不执行完整的 Clock Concurrent Optimization。后续需要单独处理数据路径优化。

#### 2.2 方式 B：完整 CCOpt

```tcl
# CTS + Clock Concurrent Optimization
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
```

完整 CCOpt 同时优化 Clock Tree 和 Datapath。对于完整 CCOpt 流程，通常不需要再单独运行一次完整的 Post-CTS Setup 优化。

**不要混跑** 两种方式应根据项目 Flow 选择其一。不要在同一份已经完成 CTS 的数据库上，再把另一种命令当成第二次完整 CTS 运行。

Cadence Innovus User Guide 19.11 明确区分：ccopt_design -cts 是独立 CTS；不带 -cts 的 ccopt_design 执行 Clock Concurrent Optimization，并结合 Post-CTS 数据路径优化。

:::term Clustering | 聚类
按距离、负载、门控和约束等条件，把适合共用末级驱动的接收脚分簇。一个物理簇和一个 Skew Group 的成员可以不同。
:::

:::term Virtual Balancing | 虚拟平衡
在时钟图上先试算各处需要的延迟，评估各组能否同时满足平衡目标。虚拟延迟不等于已经插入对应的延迟单元。
:::

:::term Physical Implementation | 物理实现
把试算的延迟落实到可用的缓冲器、反相器及实际位置，进一步调整网络。是否已做最终时钟布线还要查执行模式和日志。
:::

### 三、读懂建树过程，先看工具在解决哪四个问题

**想象一只驱动器要给 128 个 CK 送时钟。** 左右各有一片寄存器，中间隔着 SRAM。把所有引脚连成一张网，距离和电容都可能太大。给两边各加驱动器之后，又要考虑哪边先到、能不能按计划走线。

| 你在日志里看到的工作 | 工具在解决什么问题 | 跑完查什么 |
|---|---|---|
| Clustering，节点聚类 | 哪些接收脚靠得近、允许共用末级驱动器？隔着宏的两个脚，直线距离近也可能绕得远 | 每簇的负载、位置与门控归属 |
| Fixing Overloading，修过载 | 如果某个驱动器带不动，能不能拆分负载、换尺寸或加一级缓冲？ | 违规引脚和网是否减少，上一级是否被拖慢 |
| Balancing Paths，平衡延迟 | 哪些接收脚要放在一起比较？哪些分支需要提早或推迟？ | 同一组的到达时间、偏斜、目标和代价 |
| Clock Net Routing，时钟布线 | 规划的通道能否落到合法轨道、过孔和引脚上？ | 实线、连通性、DRC 和更新 RC 后的时序 |

:::fig stage3-l20-3.png | 图 3　按实现过程看聚类、虚拟平衡、物理实现。上表按工程任务拆解，同一次实现中可以反复修过载和调偏斜。
:::

**为什么课本分三段，日志却有十几行？** 聚类先形成分支，虚拟平衡先估算各支路需要的延迟，再由物理实现把目标落实到可用单元、位置和走线。插入一个 Buffer 后，上一级的负载、下游的到达时间都会变，工具可能回头再次修复。日志中同一个动作出现多次很正常。

**估算做得好，真实布线就一定更差吗？** PreRoute CTS 在这里指最终时钟布线前、仍使用估算互连的状态。估算可能偏快，也可能偏慢。真实路由器要安排轨道、处理过孔包围、线端间距和拥塞，还可能拆掉重走。这个过程常常耗时，是否最耗时要比较本次日志中各段的实际用时。对照[线长偏差实验](/lesson/03-51-innovus-lesson20/#topic-6)看一条总长缩短、最长支路却变长的网。

### 四、运行前：加载 Post-CTS 约束并确认时序模式

下面沿用经典 CCOpt 项目，在调用前准备目标约束并检查所需的理想时钟分析模式。即使有 ECF 初步树和引脚延迟，也不能据此断定已启用最终传播时钟。

#### ECF 交接 · 初步树已经有 Buffer，为什么还要做 CTS？

初步树解决“布局时要给时钟留多少空间、哪些路径可能变差”。正式 CTS 还要落实分支结构、缓冲级数、平衡、布线和电气检查。以经典 ECF → `ccopt_design` 为例，正式建树时可以移除初步时钟单元并重新构建。**要追踪的是目标和结果，不要求新树继续使用原先的实例名。**

1. **恢复后先核对。** 检查与[第 18 课交接记录](/lesson/03-47-innovus-lesson16/#concept)对应的 Run ID、模式、Spec、时钟源、Skew Group 和引脚延迟。若从独立会话恢复，抽几个已记录的 Sink，对照日志确认目标仍在。
2. **审查旧脚本。** 在布局与正式建树之间，如果看到 `delete_ccopt_clock_tree_spec`、`reset_ccopt_config` 或 `reset_cts_config`，先查它会清掉什么。不能把普通流程中“删掉再建”的片段原样套进 ECF。若确需重定义时钟，应依照本版本支持的流程重新建立并验证相关目标。
3. **只走工程选定的一条正式建树流程。** 完整 CCOpt 与仅做 CTS 的命令范围不同。早期启用了 Useful Skew 也不能说明 `ccopt_design -cts` 自动包含全部并发优化。使用新版 PODV2 流程时，先核对工程要求的 `clock_opt_design` 入口，避免串跑两套流程。
4. **建树后确认。** 用本课下方的树、Skew Group 与时序报告复核传播时钟。回看同一条 reg2reg 和同一条 reg2ICG 路径，检查实际到达、Setup、Hold 和拥塞。早期虚拟平衡量不能再手工叠加到传播时钟上。

**增量布局也要保留上下文。** [Innovus 23.10 用户指南第 795～796 页](https://www.scribd.com/document/1053937677/795-796)说明，在对应的 ECF 流程中，增量布局可以复用已有早期树并调整虚拟延迟。中途删除 Spec 可能丢失已有 Useful Skew 信息。若第一次运行就没有有效树，不能指望只跑增量自动补齐。

#### 4.1 为什么需要 Post-CTS SDC？

Pre-CTS 与 Post-CTS 的时序预算不同。CTS 完成后，真实 Clock Skew 已经进入时序分析，因此时钟不确定性通常需要按项目规则调整为只建模 Jitter 等尚未由真实时钟树体现的因素。

#### 4.2 Post-CTS SDC 加载示例

```tcl
# 示例：加载用于 Post-CTS 的功能 / 扫描约束
# SDC 文件中不要提前把 Clock 切换成 propagated
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode -name func \
    -sdc_files func_postcts_no_prop_clock.sdc
# 第 1 行　更新目标模式使用的 SDC 文件清单。
# 第 2 行　指定约束模式所使用的 SDC 文件。
update_constraint_mode -name scan \
    -sdc_files scan_postcts_no_prop_clock.sdc
# 激活 Setup / Hold Analysis Views
# 第 1 行　分别指定启用的 Setup 和 Hold 分析视图。
# 第 2 行　指定 Setup 分析或视图。
# 第 3 行　指定 Hold 分析或视图。
set_analysis_view \
    -setup {func_max_setup scan_max_setup} \
    -hold  {func_min_hold scan_min_hold}
```

上面的 mode 和 view 名称只是示例，必须替换成项目真实 MMMC 名称。

#### 4.3 Post-CTS 时序分析配置

- 确认所有必要 Setup / Hold Analysis View 已激活。
- 确认 CPPR 已按项目要求启用。
- 确认 OCV / AOCV Timing Derate 已加载。
- 确认 Post-CTS Clock Uncertainty 已按项目规则更新。
- 确认 RC Scaling Factor 和 Clock Net RC 估算设置正确。
- 确认时钟在调用 CCOpt 前仍处于 Ideal Clock 模式。

**非常重要** CCOpt / CCOpt-CTS 会自动把时钟切换到 Propagated Clock，并更新 Clock Root Source Latency。不要在 ccopt_design 之后再盲目执行 update_io_latency；Cadence 文档明确指出这样做不会得到有效结果。

### 五、运行前最后检查：数据库备份与 Prerequisite

**跟做提示**　把建树前的库单元、布线规则、转换目标和分组抄成表。保存输入副本后再运行建树。完成后在同一视图抽一个 CK，沿报告找回对应根节点。

#### 5.1 保存 Pre-CTS Checkpoint

```tcl
# 先创建项目认可的备份目录
# 保存当前已完成 Placement 和 CCOpt 配置的数据库
# 保存数据库快照与恢复所需的配套数据。
saveDesign checkpoints/preCTS_before_ccopt.enc
```

保存后确认数据库文件及配套文件完整，记录 Run ID、Top Name、SDC / MMMC 版本和配置脚本版本。

#### 5.2 先预检，再从日志找六类信息

**预检回答的是“能否按当前配置开始建树”。** 工具可以为部分参数推导默认值，但它不知道你的 IP 内部延迟、测试模式意图和项目功耗预算。先确认工程已载入正确的库、活动视图、时钟与本轮 Spec。使用 ECF 的工程要先核对已有配置，避免盲目清空重建。

```tcl
ccopt_design -check_prerequisites ;# 在 Innovus Legacy 中验证配置、库和设计，不执行正式建树。
set ctsLog [getLogFileName] ;# 获取当前会话日志文件名，保留 Tcl 变量以便下一步操作。
puts [file normalize $ctsLog] ;# 打印完整路径，确认读的是这一轮日志。
# exec gvim -R $ctsLog & ;# 图形环境装有 gVim 时可取消注释，以只读方式在后台打开日志。
```

**第一步，找到本轮的起点。** 在 Vim 或 gVim 普通模式按 `G` 到文件末尾，输入 `?Validating CTS configuration` 回车向前搜索。若先命中含 `done` 的末行，按 `n` 继续往前找开始行。确认上方最近的命令是本次预检，再往下读到对应的 `Validating CTS configuration done`。文件还在刷新时用 `:e!` 重读只读日志。

**第二步，从下面六处各摘一条证据。** 这些是搜索线索，版本、运行模式和输出详细程度会改变标题。若本轮提前失败，未输出的项目写“未检查”。找不到标题时，回到执行命令处查它之后的说明、Warning 和 Error。

| 顺序和搜索线索 | 记录什么 | 看到异常先查哪里 |
|---|---|---|
| ① Buffers / Inverters / Clock gates | 有效候选名称、类型、数量，哪些被过滤 | 名字是否命中，当前角有无库模型，电源域、单元高度及禁用清单 |
| ② Top / Trunk / Leaf Routing info | 三类网络实际绑定的 Route Type、首选层和 NDR | Top 是否启用，规则是否只创建却没绑定，金属层是否可用 |
| ③ Slew time target | 每类线的目标、时间单位和适用角 | 全局、局部覆盖、SDC 提取值或自动目标 |
| ④ Fastest wire driving cells and distance | 驱动单元、参考距离、负载与布线条件 | 比较时保持层、RC 和角一致，距离估计不能当成所有线的硬上限 |
| ⑤ Clock tree configuration for skew group | 组名、源点、接收点、偏斜和插入延迟目标 | 模式是否生效，生成时钟是否漏掉，特殊脚有没有截断下游 |
| ⑥ All good 或本轮检查结论 | 完整结束状态、首条错误、尚未解释的警告 | 上次运行也可能有成功字样。定位本轮输出并看命令是否真正完成 |

**接着核对第 21 课的练习。** 在本次预检的 Routing info 中，主干应对应 trunk_net，优先 M5～M6。叶段应对应 leaf_net，优先 M2～M4。两者都引用 2W2S_CTS。若日志只列出部分字段，回到[绑定与读回](/lesson/03-50-innovus-lesson19/#topic-4)补齐。若使用进阶模板，则按那一版配置核对。

:::querylab precheck
三份模拟记录。基线 Leaf 为 100 ps，第二轮只收紧到 80 ps，第三轮没有可用的常规驱动。模拟记录用于练习读法，实际数据取自本机日志。
:::

**第三步，做一次只改一个条件的对比。** 从同一份检查点和相同视图分别启动 A、B。记录版本、Run ID、六项原值、变化原因和是否可以继续。B 仅改第 21 课的 Leaf 目标。若日志仍显示 100 ps，先查设置位置、命令执行顺序与覆盖范围。若常规驱动候选为空，返回第 20 课的过滤报告。即便两轮都显示 All good，仍需正式建树后比较最差 Slew、Skew、Setup、Hold、面积与功耗。[Innovus 19.11 预检用途](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=493)

#### 5.3 可选：检查 CTS 设计定义

```tcl
# 部分 Legacy Flow 支持该 CTS 专项检查
# 具体选项以 Innovus 20.10 本机 man check_design 为准
# 执行指定阶段的设计检查。
check_design -type cts -out_file reports/cts_design_check.rpt
```

| 检查类别 | 典型问题 |
|---|---|
| Design Configuration | 数据库未加载、关键实例锁定、最大 Source-to-Sink Net Length 设置异常 |
| Clock Tree Configuration | 时钟树定义不完整、Transition Target 过低 |
| Driver Library | 候选 Buffer 太弱或在某些 View 中不可用 |
| Timing Configuration | Post-CTS View、CPPR、OCV 或 Uncertainty 设置不正确 |
| Routing Configuration | NDR / Route Type / Layer / Shield 资源冲突 |

**遇到 Error 不要硬跑** 先处理前置检查输出的第一条根因，再重新运行 prerequisite 检查。不要通过忽略错误或降低检查标准来强行启动 CTS。

### 六、运行 CTS，核对真实布线与 Guided / Routed 线长

确认 Pre-CTS Checkpoint 和前置检查通过后，按照项目选择的模式运行。

#### 6.1 独立 CTS 模式

```tcl
# 只选择项目 Flow 明确要求独立 CTS 时执行
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design -cts
```

#### 6.2 完整 CCOpt 模式

```tcl
# 只选择项目 Flow 明确要求完整 CCOpt 时执行
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
```

#### 6.3 时钟树建好了，还要再布一次线吗？

**先看日志，再决定要不要动数据库。** 有了时钟缓冲器和连接关系，只能说明树的结构已经形成。能不能用实际金属去算延迟，还要确认最终布线有没有执行、线是否连通，以及 RC 是否已按项目流程更新。

| 当前情况 | 下一步 |
|---|---|
| 正常完成完整建树并已做最终时钟布线 | 直接看线长对比和检查报告，跳过补布命令 |
| 实验刻意停在估算阶段，CCOpt 的树和布线引导数据仍在 | 保留当前检查点，按下面的恢复步骤补做时钟布线 |
| 中断、报错或不确定恢复了哪份数据库 | 核对运行脚本、日志和实线状态，必要时回到已知检查点 |

**把两件事分开。** 下面第一条查询配置，不能单凭它推断上一次到底跑到哪一步。传统命令的属性名中有 `during`。若本机没有该属性，先查版本帮助，不要尝试删掉中间的单词。

```tcl
# 先看当前设置：最终实现阶段是不是只用估算走线
get_ccopt_property use_estimated_routes_during_final_implementation ;# 查看当前最终实现是否只用估算走线
```

下面两行仅适用于第二种情况。确认当前会话已经跑过 `ccopt_design`，且项目允许继续使用保存的引导信息。

```tcl
# 关掉「只用估算走线」，再让 CCOpt 真正把时钟网布出来（会改数据库）
set_ccopt_property use_estimated_routes_during_final_implementation false ;# 取消最终实现只用估算走线的设置，本行不产生金属
route_ccopt_clock_tree_nets ;# 按 CCOpt 已有引导完成时钟网布线，会改变当前数据库
```

这一步针对时钟树网络，数据网的全芯片布线留到 Route 阶段。leon 工程里选中时钟网再走 `globalDetailRoute -select` 的做法属于另外的脚本安排。先认清工程走哪条流程，不要把两套命令连着执行。

#### 6.4 Global 和 Detail 分别在解决什么？

:::fig cts-routing-pass.svg | 同一个起点和终点，左图先选经过哪些区域，右图才确定金属轨道、换层位置和引脚接入。高清教学示意。
:::

:::figset 展开课堂原图 · 对照 N1、N2、N3
cts-lab-global.png | ① 左边找经过的网格。② 右边顺着同名网络看具体引脚与连接位置。课堂引图出自《VLSI Physical Design: From Graph Partitioning to Timing Closure》。|24,44 76,47
:::

**Global Routing** 先在较粗的网格上分配通道，比较哪里有容量、哪里需要绕开。**Detailed Routing** 再落到具体线段、轨道、过孔和引脚，处理间距及接入冲突。详细布线可能改变整段走法，远不止修一下接头。

**Guided 和 Routed 是另一组比较。** 前者是工具用于引导布线的预估走法，后者是这一轮路由器实际走出来的结果。Global / Detail 说的是工作步骤，Guided / Routed 比的是两份长度。两组名词不能一一替换。

#### 6.5 看懂一条总长缩短、最远端反而绕远的网

日志里搜索 `Top 10 notable deviations` 或 `Guided`。若本版没有这张表，先确认日志详细程度和是否真正执行了路由。上传截图能读清的五行列在下表，网名取末段，线长单位为 µm。

| 网名 | 最长路径 Guided → Routed | 路径变化 | 总长 Guided → Routed | 总长变化 |
|---|---|---|---|---|
| CTS_823 | 20.088 → 32.390 | +61.245% | 36.822 → 43.795 | +18.935% |
| CTS_177 | 21.277 → 32.220 | +51.428% | 35.735 → 36.835 | +3.078% |
| CTS_1195 | 20.170 → 30.505 | +51.239% | 42.403 → 42.370 | −0.077% |
| CTS_1137 | 26.190 → 38.510 | +47.041% | 41.352 → 48.985 | +18.457% |
| CTS_342 | 22.285 → 32.020 | +43.684% | 49.898 → 56.055 | +12.340% |

**先盯 CTS_1195。** 总长把共享线段只算一次。最长路径考察从驱动端走到最远接收端的距离。多条分支改成共用一段线，整张网可能省了材料，可去某一个终点却得绕远。两次最远的接收脚甚至可能不同。

**自己算。** 变化率 =（实际长度 − 引导长度）÷ 引导长度 × 100%。引导长度为零时只比较绝对差。用表里显示值计算，最长路径多了 10.335 µm，约增 51.24%。日志使用更高精度的内部值，末位可能有差别。

:::fig cts-route-delta.svg | 查看 CTS_1195 的两项变化。两组条形共用一个刻度，长度按课堂日志重绘。下方可以换网复算。
:::

:::figset 展开课堂原图 · 从日志回到版图
cts-lab-log.png | ① 查最长路径和总长两列。② 定位 CTS_1195。|32,17 20,44
cts-lab-wire.png | ① 从下方沿黄线向上找分支。② 在拐角查是否绕行。③ 到上端核实接收脚。此图用于练习追线，不能据图认定网名。|65,87 54,46 28,8
:::

**如何排查。** 用日志中的完整层级网名在 GUI 选中该网。确认驱动脚和接收脚，沿最长支路查绕宏、过孔、优选层与 NDR。按项目流程更新寄生参数，再对比同一视图、同一接收脚的 Net Delay、Slew、到达时间和关联路径的 Setup / Hold。线长变化 51% 不代表延迟也变化 51%。

课堂上用增加 100%（长度翻倍）提醒自己优先排查。短线翻倍可能只多了几微米，关键分支即使只增加 20% 也可能吃光余量。按绝对增量、时序余量和电气违例一起排序。

[核对传统命令的使用条件，见 19.10 命令参考第 555 页](https://studylib.net/doc/26271566/innovustcr)

#### 6.6 日志验收

从[本轮 CTS 日志检索表](/lesson/03-51-innovus-lesson20/#topic-14)挑出聚类、修过载、平衡和布线的记录。若没有生成合法驱动、存在 Route Type 或 Shielding 错误，先追第一条失败原因。

保留 Innovus Log。对于完整 CCOpt，Log 中可能有多个阶段的 Slack Summary 和 Worst Chain 报告。若有多个 Worst Chain，Cadence 建议重点检查最后一次 Skew Adjustment 后、重新 Clustering 前的报告，以判断 Useful Skew 是否受到约束限制。

**不要在运行中随意中断** CTS 运行过程中会修改数据库并产生布线数据。如果中断或失败，先保存日志和错误信息，再恢复 Pre-CTS Checkpoint 重新执行，不要把状态不明的半成品当成正式 CTS 数据库。

#### 第一次读树报告，只追一条分支

在实训包 `cases/project-review-cases.csv` 中筛选 `missing_sinks`。先在时钟树报告找到 func_clk，按相同模式对比预期和实际 Sink 数。再打开 Skew Group 报告查缺失对象是否在别的组。最后在完整时钟路径或 Clock Tree Debugger 追到缺失分支的上游门控。看不到目标脚时先查覆盖，暂缓修改延迟。

| 本次检查 | 新手应留下的证据 |
|---|---|
| 树的身份 | 名称、源点、运行模式、配置版本 |
| 终点 | 预期、实际、差集清单，不能只给总数 |
| 时序 | 同一条路径的发射和捕获时间、边沿、裕量 |

第 28 课进一步定位异常终点和分布长尾，第 31 课独立排除故障，第 32 课完成无提示复现。

### 七、CTS 完成后：Clock Tree 报告

:::fig stage3-l20-4.png | 图 4：Clock Tree 报告字段示意图。图中数字均为虚构教学数据，不是 Innovus 实际运行结果。
:::

#### 7.1 同一份快照看两份报告

```tcl
# 建好报告目录，再一次性输出时钟树和偏斜组报告
file mkdir reports/postCTS ;# 确保本轮的输出目录存在
report_ccopt_clock_trees -file reports/postCTS/clock_trees.rpt ;# 查物理结构、驱动规模和电气违例
report_ccopt_skew_groups -file reports/postCTS/skew_groups.rpt ;# 查哪些脚一起平衡、到达时间和偏斜
```

先核对树上的驱动和接收脚，再看平衡组里有哪些有效成员。遇到一只脚属于多个组，跟着[第 27 课的 MUX 例子](/lesson/03-56-innovus-lesson25/#topic-10)分模式追一次。

#### 7.2 重点检查哪些字段？

| 检查项 | 说明 | 异常时关注 |
|---|---|---|
| Clock Tree Count | 实际建立了多少棵 Clock Tree | 是否缺少主时钟或 Generated Clock |
| Sink Count | 被纳入时钟树的 Sink 数量 | 是否有漏掉的 FF / Macro Clock Pin |
| Buffer / Inverter Count | 实际插入的时钟单元数量 | 是否异常偏多、偏少或驱动能力不足 |
| Tree Level | 时钟树层级 | 是否出现不合理的深层分支 |
| Clock Tree Area | 时钟单元面积 | 是否超过面积预算 |
| Insertion Delay | Clock Root 到 Sink 的传播延迟 | 最大值是否过大 |

**报告口径** report_ccopt_* 报告用于观察 CCOpt 时钟树 / Skew Group 结果；timeDesign 报告用于共同 Timing Engine 下的时序判断。二者的模型和用途不同，不要把某一份报告单独当作最终 Signoff。

### 八、Skew Group：如何判断时钟是否平衡

:::fig stage3-l20-5.png | 图 5：同一 Skew Group 中不同 Sink 的时钟到达时间示例。所有数值均为虚构教学数据。
:::

Skew Group 是需要一起平衡的时钟源 / Sink 集合。不同 Skew Group 之间不一定需要相互平衡。

#### 8.1 本图的计算示例

假设同一个 Skew Group 中四个 Sink 的到达时间为：

| Sink | Clock Arrival |
|---|---|
| FF_A | 0.72 ns |
| FF_B | 0.75 ns |
| FF_C | 0.79 ns |
| FF_D | 0.83 ns |

按本课示例定义：

Skew = Max Arrival − Min Arrival = 0.83 − 0.72 = 0.11 ns

#### 8.2 真实报告中要注意

- 确认 Skew Group 名称和所属 Clock / Mode。
- 确认最大、最小 Insertion Delay。
- 确认报告使用的 Delay Corner。
- 确认报告的 Skew 正负号定义和统计口径。
- 检查是否有 Ignore Pin / Stop Pin 导致 Sink 数量与预期不同。
- 即使 Setup Slack 已经关闭，也要检查最大 Insertion Delay 和 Clock Tree Area。

**不要只追求零 Skew** 真实设计要看项目的 Skew / Insertion Delay 预算，并结合 Setup、Hold、Clock Gate 和 OCV 分析。Skew 越小不一定代表整体时序、面积和功耗一定越好。

### 九、Post-CTS Timing：真实时钟下重新分析

:::fig stage3-l20-6.png | 图 6：Pre-CTS Ideal Clock 与 Post-CTS Propagated Clock 的概念对比。
:::

#### 9.1 运行 Post-CTS Setup Timing

```tcl
# 在所有必要 Setup Views 下进行 Post-CTS 时序分析
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir reports/postCTS_timing
```

#### 9.2 运行 Post-CTS Hold Timing

```tcl
# 在必要 Hold Views 下检查 Hold
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir reports/postCTS_hold
```

#### 9.3 如何比较 Pre-CTS 和 Post-CTS？

| 项目 | Pre-CTS | Post-CTS |
|---|---|---|
| Clock Model | 理想时钟，可带 ECF 标注 | 传播时钟 |
| Clock Arrival | 理想假设、指定 Latency 或早期树估计 | 真实 Clock Buffer + Wire Delay |
| Clock Skew | 可估计偏斜，仍需正式建树复核 | 体现实际时钟到达差异 |
| Setup / Hold | 阶段性预估 | 基于实际时钟网络重新评估 |

CTS 后时序结果可能与 Pre-CTS 有差异。若负 Slack 突然明显变差，优先检查：

- 违例端点是否为 Clock Gating Cell。
- 实际 Skew 是否在项目规格范围内。
- 时钟是否已经正确切换为 Propagated Clock。
- Post-CTS Clock Uncertainty 是否只保留项目要求的 Jitter 等成分。
- 是否启用了正确的 CPPR / OCV / AOCV。
- 是否有错误的 Source Latency 或跨时钟约束。

#### 跟做 · 在报告里找 Last Common Point，核算 CPPR

[第 17 课的时钟树](/lesson/03-46-innovus-lesson15/#concept)上，两条时钟到 U1/Z 才分开。现在用报告找这个位置。先在已建树的工程中确认传播时钟、分析视图、检查类型和时间单位。下面的 FF1、FF2 是练习名，截图另有一条锁存器路径，两者不能混用。

**第一步 · 让 Innovus 把公共点打印出来。** 注意拼写是 `cppr_point`。先用本机帮助核实版本和 UI 支持情况。下面是查看一份完整报告的最短写法。

```tcl
# 先看 report_timing 支持哪些选项，再看公共点 CPPR
report_timing -help ;# 核实本版支持的 debug 选项和完整时钟路径格式。
report_timing -debug cppr_point -path_type full_clock ;# 在报告中查看公共点，同时展开两侧时钟路径。
```

`-debug cppr_point` 控制公共点信息的显示。`-path_type full_clock` 展开发射和捕获两条时钟路径，方便逐行复核。**多打印一行不会改变时钟树，也不会替你打开 CPPR 分析。** 参见 [Cadence 报告表头说明中的 Common point 示例](https://www.scribd.com/document/983634410/Explanation-of-Various-Terms-Reported-in-the-Header-Section-of-Report-timing-Output-2)。

**第二步 · 把同一对寄存器固定下来。** 全局最差的 Setup 和 Hold 很可能来自两条不同的路径。先从真实报告换入发射时钟脚和捕获数据脚，再核对两次报告的有效边沿与中间逻辑。示例假设同一对触发器有有效检查，Setup、Hold 分别使用项目对应的有效视图。

```tcl
# 取一条路径的发射时钟脚和捕获数据脚，再展开完整时钟路径
set launch_ck [get_pins {FF1/CK}] ;# 取发射触发器时钟脚，用实际库名替换 CK。
set capture_d [get_pins {FF2/D}] ;# 时序路径的目标是捕获数据脚，报告中另查对应的 FF2/CK。
if {[sizeof_collection $launch_ck] != 1} {error "核对发射时钟脚"} ;# 防止空集合或误选多只寄存器。
if {[sizeof_collection $capture_d] != 1} {error "核对捕获数据脚"} ;# 确认目标唯一再出报告。
report_timing -from $launch_ck -to $capture_d -check_type setup -debug cppr_point -path_type full_clock -net -max_paths 1 ;# 查看这一对的建立检查与公共点。
report_timing -from $launch_ck -to $capture_d -check_type hold -debug cppr_point -path_type full_clock -net -max_paths 1 ;# 对照保持检查，另记视图、边沿与实际修正。
```

**第三步 · 对齐时钟路径。** 在两段 Clock Path 中从上往下对照完整层次名、引脚和转换方向。下面是教学示例，不是对截图遮挡内容的猜测。

| 沿时钟传播顺序 | Launch 到 FF1/CK | Capture 到 FF2/CK | 怎么判断 |
|---|---|---|---|
| ① 时钟源 | CLK | CLK | 先对齐参考边沿 |
| ② 公共缓冲器 | U0/Z | U0/Z | 仍然共用 |
| ③ 最后公共点 | U1/Z | U1/Z | 记录完整引脚名，再和 Common point 行对照 |
| ④ 分支 | UL/Z | UC/Z | 即使型号相同，已经是不同实例 |
| ⑤ 接收时钟的脚 | FF1/CK | FF2/CK | 分别记录两侧到达时间 |

#### 读原图 · Common point、借时和 0.000 怎么看？

:::fig stage3-last-common-latch.png | 原始报告，点击可放大。① 公共点名称已遮挡。② 此次借时。③ CPPR 修正。④ 最终裕量。下方可切换高清排版逐项核对。
53,33
51,52.5
51,62.5
51,82.5
:::

:::querylab latch
按原图显示精度，30.351 + 2.174 + 0.000 + 0.010 − 0.350 = 32.185。报告的 Required Time 和 Arrival Time 均为 32.184，Slack Time 显示 0.000。手算与报告末位差 0.001。
:::

1. **先看标题和边沿。** `MET Latch Borrowed Time Check` 表示这条锁存器借时检查在报告中通过。两行 `trailing edge` 表明这里标出的是下降沿。`Analysis View: setup` 中 setup 是视图名称。橙条挡住了 Common point 的值，凭这张图无法认出具体引脚。
2. **再看借时。** 锁存器在透明窗口内允许输入变化传到输出。这里的 `Time Borrowed = 2.174` 表示本次借用的时间，后一级可能因此少了可用时间，要接着查下一级路径。它和 CPPR 的来源不同。
3. **找到修正量。** `CPPR Adjustment = +0.010` 已经参与本报告的要求时间计算。原图未显示时间单位。只有确认单位为 ns 时，0.010 才等于 10 ps。它既不表示公共段总延迟，也不表示两端的 Skew。
4. **最后看结果。** 报告给出 Required Time 和 Arrival Time 都是 32.184。按显示值相减为 0.000，与 Slack Time 一致。这道借时检查没有显示出正余量，不能由此推断后一级通过或整个设计已收敛。

**自己拿计算器按一遍，会多出 0.001。** 按截图每行显示的三位小数，30.351 + 2.174 + 0.000 + 0.010 − 0.350 = **32.185**。与报告中的 **32.184** 差一个末位。各行独立取舍小数就可能出现这样的差别，单凭截图无法确认具体原因。保留报告原值，回到同一视图用更高显示精度的原始报告核对，检查是否还有未展开的项。不要把 Slack 改成 +0.001，也不要再加一次 0.010。

#### 换到 PrimeTime，怎样查同一个位置？

有些 PT 报告格式会直接列出公共点。不要假定每个版本的默认 `report_timing` 都有固定名称的 Last Common Point 行。先读完整时钟路径。需要专门核实公共节点以及 CRPR（Clock Reconvergence Pessimism Removal）时，可用 `report_crpr`。在这个触发器例子里，两端都传时钟脚。

```tcl
# PrimeTime 里展开最大延时路径和时钟来源，再看建立检查的公共节点
report_timing -from [get_pins {FF1/CK}] -to [get_pins {FF2/D}] -path_type full_clock_expanded -delay_type max -max_paths 1 ;# PT 中展开最大延时路径和时钟来源。
report_crpr -from [get_pins {FF1/CK}] -to [get_pins {FF2/CK}] -setup ;# PT 专项报告使用发射和捕获时钟脚，查看建立检查的公共节点。
```

若同一脚可由多个时钟驱动，按本机帮助进一步指定实际时钟和边沿。参考 [PrimeTime User Guide 的 report_crpr 用例](https://picture.iczhiku.com/resource/eetop/SykdfdRlrLPEQBBX.pdf#page=299)。跨工具比较时先对齐时钟、边沿、场景、寄生参数及分析设置。

**三个常见现象，分开处理。**

| 现象 | 优先检查 |
|---|---|
| 找不到 Common point 行 | 先看本机帮助、报告选项和完整时钟路径是否展开。字段没打印不代表没有公共段 |
| Common point 显示 NA | 核实是否有可比较的时钟源、传播路径及有效公共节点，确认是否为预期检查 |
| 有公共点，修正却为 0 | 查该段早晚差、边沿、CPPR 配置、分析模型和显示精度。不能仅凭零值判定时钟树异常 |

**交付练习**　写下 View、检查类型、发射与捕获边沿、最后公共引脚、修正量及单位、最终 Slack。只用这张图时，公共引脚填“已遮挡”，时间单位填“待核实”。到[第 28 课](/lesson/03-57-innovus-lesson26/#concept)再判断移动哪个缓冲器可能改变两端的相对时间。

#### 9.4 Post-CTS 优化命令

```tcl
# 如果选择的是独立 ccopt_design -cts 模式
# 可根据 Setup 违例执行 Post-CTS 优化
# 执行时钟树后优化，具体范围取决于当前模式。
optDesign -postCTS -outDir reports/postCTS_setup_opt
# 如果有需要修复的 Hold 违例
# 第 1 行　执行时钟树后的 Hold 优化。
# 第 2 行　把结果归档到指定报告目录。
optDesign -postCTS -hold \
    -outDir reports/postCTS_hold_opt
```

如果选择完整 ccopt_design，通常不需要再运行一次完整的 Post-CTS Setup 优化；但仍要检查 Hold / DRV，并按项目 Flow 决定是否执行 Hold 修复。

**Hold 修复提醒** 如果 Hold 违例很多，通常可以在详细信号布线前修复；如果数量很少，项目也可能选择在布线后处理。具体按项目签核策略决定。

### 十、Clock Tree Debugger，沿同一只 CK 对照结构和延迟

先回到[第 21 课的实例染色](/lesson/03-50-innovus-lesson19/#topic-10)，挑一只已经知道完整名字的接收脚。版图告诉你它在哪里，CTD（Clock Tree Debugger）能让你沿着连接回查它上面有哪些驱动器。

#### 第一次先看层级，第二次再看时间

:::fig cts-ctd-compare.svg | 同一棵小树，两种纵轴。A 和 B 都经过两级驱动，B 的到达时间却晚了 80 ps。数值为教学示例。
:::

在有图形界面的 Innovus 中，从 Clock 菜单进入 CCOpt Clock Tree Debugger。以下为传统界面的两种打开方式，按目的选择。若当前工程使用 Common UI，按本机帮助核对 `gui_ctd_open` 选项。

```tcl
# 打开 Clock Tree Debugger：先按等步长看层级，再按延迟看时间
ctd_win -unit_delay ;# 以等步长展开层级，先检查谁接着谁
```

**Unit Delay 看结构。** 先确认树定义和连接存在。建树前若一根网还带着大量接收脚，估算延迟可能把图拉得很长。改用单位步长，容易看出门控之后有哪些分支。纵轴的 1、2 在这里不能直接读作 1 ns、2 ns。笔记里的 `-unit` 是简写，示例采用完整选项。

```tcl
# 再切回按延迟查看，核对窗口模式、时间单位和分析角
ctd_win ;# 默认按延迟查看，先核对窗口模式、时间单位和分析角
```

**Latency 看到达时间。** 建树后，确保使用当前数据库和已更新的时序结果。选最晚到的一只 CK，找与同组正常分支开始拉开差距的位置。若延迟主要增加在单元上，查输入转换和输出负载。若主要增加在线上，回到版图查走线和过孔。

:::figset 展开课堂原图 · 对比两种纵轴
cts-lab-unit.png | ① 从根往下追。② 看同一层的分叉。③ 到底部找接收脚。|60,9 45,53 72,94
cts-lab-time.png | ① 读纵轴。② 找延伸更远的分支。③ 选择末端回到版图。|5,28 49,55 47,91
:::

#### 在两个窗口间定位同一条支路

| 想做什么 | 课堂操作 | 做完核对什么 |
|---|---|---|
| 找单个驱动器 | 左键单击单元 | Layout 中选中的实例完整名 |
| 比较一组对象 | 左键框选，或按住 Ctrl 逐个复选 | 选中数量和各自所属分支 |
| 放大后找回全图 | 右键框选局部，按 F 恢复全图 | 树根和最末端是否都可见 |
| 查看对象细节 | 右键单击对象打开菜单 | 引脚、单元类型和连接对象 |
| 查一段走线 | 左键点击连线，再切回 Layout | 同名网络、源脚和接收脚是否对应 |

快捷键和鼠标绑定以本机版本为准。若选中后版图没反应，检查是否为同一个会话、是否开启交叉选择、对象类型是否被过滤。上一课若隐藏了 Net，追线前把它重新显示出来。颜色含义请看当前窗口图例。

**交付一个能复查的结论。** 写下树名、完整 CK 名、分析视图、分支级数、到达时间和最慢的一段。用同一视图的树报告和时序报告复核。看到两条分支一样深，只能说明层级相近。接着练习[第 29 课的接收点差集检查](/lesson/03-58-innovus-lesson27/#topic-4)。

### 十一、CTS 结果异常：从第一条错误开始排查

:::fig stage3-l20-8.png | 图 8：CTS 结果异常的逐级排查流程。
:::

| 异常现象 | 常见原因 | 处理方向 |
|---|---|---|
| CTS 命令未正常结束 | 前置检查失败、数据库状态异常、配置错误 | 先看 Log 第一条 Error，恢复 Pre-CTS Checkpoint |
| Clock Tree 数量不对 | SDC / Generated Clock / Clock Tree Spec 不完整 | 核对主时钟、派生时钟、活动 Mode |
| Sink 数量异常 | Sink Type、时钟追踪路径或 Clock Gate 配置错误 | 核对 FF / Macro Clock Pin / Stop / Ignore / Exclude |
| Buffer 全部被过滤 | Liberty / LEF 不匹配、驱动太弱、Power Context 不对 | 检查 Cell Filtering Reasons 和活动 Library Views |
| Transition / Cap 违规 | Buffer 驱动不足、目标太紧、负载或线长太大 | 检查 Driver、NDR、Fanout、拥塞和目标 |
| Insertion Delay 过大 | Buffer 层级过深、长线、宏间通道受限 | 用 CTD 找最大路径，结合 Floorplan 定位 |
| Skew 超出预算 | Skew Group 不合理、Route / Cell 配置不匹配 | 检查 Skew Group Source / Sink 和目标 |
| Post-CTS WNS 突然变差 | 真实 Skew、Clock Gate、Uncertainty 或 CPPR 设置问题 | 按 Path Group / Endpoint / Clock Path 逐项检查 |

**重跑原则** 修复配置后，恢复同一份 Pre-CTS Checkpoint，从同一输入状态重新运行。不要把已经失败或半完成的 CTS 数据库当成下一轮的可靠起点。

### 十二、完整 Tcl：CTS 正式执行与报告模板

下面模板把本课的执行流程串起来。请根据项目选择独立 CTS 或完整 CCOpt，二选一。所有目录应事先建立，命令选项需在 Innovus 20.10 本机帮助中确认。

```tcl
# =========================================================
# Innovus 20.10 Legacy Tcl - CTS Run and Initial Reports
# 教学模板：请替换 Run ID / View / Directory / Project Config
# =========================================================
# 将本行指定的值保存到变量 run_id。
set run_id "cts_run_01"
# 将本行指定的值保存到变量 rpt_dir。
set rpt_dir "reports/$run_id"
# 将本行指定的值保存到变量 chk_dir。
set chk_dir "checkpoints/$run_id"
# 创建此步骤要写入的目录。
file mkdir $rpt_dir
# 创建此步骤要写入的目录。
file mkdir $chk_dir
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/postCTS"
# 创建此步骤要写入的目录。
file mkdir "$rpt_dir/clock"
# 1. Save a clean Pre-CTS checkpoint
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/preCTS_before_ccopt.enc"
# 2. Confirm active analysis views / modes
# 读回当前时序分析模式。
getAnalysisMode
# 3. Run prerequisite check only
# 只执行配置、库与设计预检，不建树。
ccopt_design -check_prerequisites
# 4. Select ONE execution mode only.
# Option A: standalone CTS, followed by separate postCTS optimization
# ccopt_design -cts
# Option B: full Clock Concurrent Optimization
# 执行选定模式的 CCOpt 时钟实现流程。
ccopt_design
# 5. Generate clock tree / skew group reports
# 第 1 行　报告所选时钟树的实例、Sink 或时序统计。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_clock_trees \
    -file "$rpt_dir/clock/clock_trees.rpt"
# 第 1 行　输出各平衡组的成员、目标和偏斜指标。
# 第 2 行　指定输入或输出文件，请结合主命令判断。
report_ccopt_skew_groups \
    -file "$rpt_dir/clock/skew_groups.rpt"
# 6. Run propagated-clock Post-CTS timing analysis
# 第 1 行　输出时钟树后的默认类型时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -expandedViews \
    -outDir "$rpt_dir/postCTS"
# 7. Run Post-CTS Hold analysis
# 第 1 行　输出时钟树后的 Hold 时序检查，并核对使用的 View。
# 第 2 行　把结果归档到指定报告目录。
timeDesign -postCTS -hold \
    -outDir "$rpt_dir/postCTS_hold"
# 8. Optional: open Clock Tree Debugger in GUI
# gui_ctd_open
# 9. Save Post-CTS database
# 保存数据库快照与恢复所需的配套数据。
saveDesign "$chk_dir/postCTS_after_ccopt.enc"
# 打印所示变量、提示或查询结果，供练习时核对。
puts "CTS RUN FINISHED: $run_id"
```

**如果选择独立 CTS** 将脚本中的 ccopt_design 改为 ccopt_design -cts。之后根据报告和项目 Flow 运行 optDesign -postCTS，再检查 Setup / Hold。不要同时执行两个 CTS 模式。

不要执行 update_io_latency CCOpt / CCOpt-CTS 会自动更新 Source Latency。运行后再额外执行 update_io_latency 可能产生无效时序结果。

:::lab 上机练一遍
1. 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)的 Placement / CCOpt 配置数据库，确认 Top Name、Run ID 和 Innovus 版本。
2. 保存 checkpoints/preCTS_before_ccopt.enc。
3. 确认 Post-CTS SDC 已加载，但时钟仍处于 Ideal Clock 模式。
4. 确认 Setup / Hold Views、CPPR、OCV / AOCV 和 Post-CTS Uncertainty 正确。
5. 保存预检日志，按驱动、布线、边沿、距离、平衡组、结论六项记录基线与候选差异。
6. 根据项目 Flow 选择 ccopt_design -cts 或 ccopt_design，只执行一种。
7. 检查 CTS Log 是否正常结束，记录 Buffer / Inverter 插入和主要 Warning。
8. 生成 report_ccopt_clock_trees 和 report_ccopt_skew_groups。
9. 运行 timeDesign -postCTS -expandedViews。
10. 运行 timeDesign -postCTS -hold。
11. 打开 CCOpt Clock Tree Debugger，检查一条最大 Insertion Delay 路径。
12. 对比 Pre-CTS / Post-CTS WNS、TNS、Hold、Skew、Insertion Delay 和 Clock Tree Area。
13. 保存 Post-CTS 数据库、报告、Log 和关键路径截图。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::

:::pitfall 直接在当前数据库上跑 CTS，没有备份
**现象**：前置检查都过了，直接 `ccopt_design`。跑完发现 skew 很差，想回到之前的状态重新配参数——发现回不去了。

**事实**：CTS 会**大量修改数据库**：插入成千上万个 buffer、改变连接、占用版图资源。这些修改是很难逆向的。

**后果**：没备份就只能从 placement 的 checkpoint 重新开始，前面 place 之后的优化（如果有）全白做。

**正确做法**：
```tcl
# 跑 CTS 之前先存一版，这是硬性要求
# 保存数据库快照与恢复所需的配套数据。
saveDesign data/pre_cts_backup.enc
```
而且**每次试不同参数都应该从同一个 pre-CTS checkpoint 开始**，不能在上一次失败的结果上继续调。
:::

:::pitfall 用 `ccopt_design -cts` 后以为 CTS 就完成了
**现象**：跑了 `ccopt_design -cts`，看到「完成」，就去报时序了。

**事实**：两个命令做的事不同：

| 命令 | 做什么 | 后续 |
|---|---|---|
| `ccopt_design -cts` | 只建时钟树 | 需要另外跑 `optDesign -postCTS` 优化 |
| `ccopt_design`（无参数） | 建树 + 内建优化 | 相对完整，但也要检查 |

**后果**：用 `-cts` 只建树没优化，报告里 DRV 和时序都很差，误以为 CTS 失败了，其实是少了优化步骤。

**判断方法**：看 flow 里是怎么调的，以及跑完的报告里有没有做 setup/hold 优化记录。
:::

:::pitfall 只看「CTS 完成」不看 buffer 数量和树深度
**现象**：命令跑完没报错，直接往下走。

**事实**：「跑完了」和「跑得好」是两件事。要检查一组关键指标：

| 指标 | 异常表现 | 说明什么 |
|---|---|---|
| **Clock buffer 数量** | 异常多（几万个） | 约束太严或聚类没做好 |
| **Tree level** | 特别深（20+ 级） | 负载分布不好，或目标设得太苛刻 |
| **Clock area** | 占芯片面积比例过高 | 同上 |
| **Insertion delay** | 比预期长很多 | 树太长，或走了低层金属 |
| **Skew** | 收不到目标 | 平衡失败，要看是哪个 group |

**后果**：不检查就往下走，这些问题会在 OptCTS 和 route 阶段放大，届时更难修。

**做法**：跑完立刻看这五个数，和上一版或经验值对比。
:::

:::pitfall CTS 失败后在上一次的坏结果上继续调参数
**现象**：第一版 skew 很差，改了个参数又跑一遍，还是差；再改再跑。

**事实**：第二次跑是在**已经被改过的数据库**上进行的，起点已经不干净。而且第二次的聚类结果可能和第一次完全不同，你无法判断是参数起作用还是随机差异。

**后果**：调了十几次都找不到规律，最后不知道哪个参数真正有效。

**正确做法**：**每次都从同一个 pre-CTS checkpoint 重新开始**，只改一个变量，这样才能定位到真正起作用的参数。
:::


:::quiz
平衡后 Slew 违例已清零，布完线还要查吗？|需要。最终线段、过孔和 RC 可能改变。先对照同一视图中出问题的脚，再看最差支路和整组偏斜。
CTS_1195 总长几乎不变，能排除线路绕远吗？|最长路径从 20.170 增到 30.505 µm。先找到实际最远接收脚，再查该支路的 RC 和时序。
建树结束后都要补跑 route_ccopt_clock_tree_nets 吗？|已完成真实时钟布线时跳过。只有工程确实跳过最终布线且引导数据仍有效时才考虑补跑。
工具正常退出，最重要的一组寄存器没出现在报告里，下一步做什么？|先确认报告范围、活动模式和时钟定义，再沿缺失寄存器向上追查门控和停止点。目标覆盖没有解释清楚前，暂缓调偏斜。
为什么日志出现 All good 仍不能宣布 CTS 完成？|先确认这是当前轮次。预检只验证配置、库和设计，正式建树之后才有实际树结构、时序和电气验收结果。
经典 ECF 流程进 CTS 前为什么不直接重置 CCOpt？|重置可能清掉引脚插入延迟等早期优化结果。先查当前规范、有效角和关键引脚，按版本支持的流程承接。
Innovus 看公共点要写 copy_point 还是 cppr_point？|写 report_timing -debug cppr_point -path_type full_clock。先核对本机帮助，显示公共点和启用分析是两回事。
原图的 2.174 和 0.010 哪个是公共路径修正？|0.010 是 CPPR Adjustment，2.174 是 Time Borrowed。原图没有显示时间单位。
手算得到 32.185，能把截图的 Slack 改成 +0.001 吗？|不能。原始报告的要求时间和到达时间都显示 32.184，Slack 显示 0.000。应核对更高精度的报告。
用 PT 的 report_crpr 检查这对触发器时，捕获端给 D 还是 CK？|本例的专项检查用 FF2/CK。普通数据时序报告的终点才是 FF2/D。
发射侧 UL 和捕获侧 UC 都是 CLKBUF，它们构成公共时钟段吗？|同型号不足以判定共用。要核对完整实例、引脚、连线、边沿和工具判定的公共点。
:::

:::check
- 能说清 `-cts` 与完整流程的区别，知道各自后续要做什么
- 能在一次运行中找到聚类、修过载、平衡、实布的证据，并对比驱动数量变化
- 知道跑 CTS 前必须备份，且每次重跑都从同一 checkpoint 开始
- 能列出跑完必须检查的五个指标，并说出异常说明什么
- 理解为什么失败后不能在上一次的坏结果上继续调
- 会看 Skew Group 报告判断是哪个组没平衡好
- 能在 CTD 用层级找分支，用延迟找慢点，并在版图定位同一个 CK
- 能判断是否需要补布，分别比较最长路径和整网总长
:::

### 附录 A：真实 Innovus 20.10 GUI 菜单定位

本图使用 Innovus 20.10 主界面截图，仅增加 Clock / Route / Timing 菜单标注。原始截图底部显示 Not in Memory，因此只能用于识别菜单位置，不能作为已载入设计或已完成 CTS 的证据。

:::fig stage3-l20-9.png | 图 A-1：真实 Innovus 20.10 主界面，Clock / Route / Timing 菜单位置标注。
:::

#### GUI 操作步骤

- 启动 Innovus 20.10。
- 恢复[第 21 课](/lesson/03-50-innovus-lesson19/#l21)配置完成的 Placement 候选数据库，确认底部不再显示 Not in Memory。
- 点击顶部 Clock 菜单，查看 CCOpt / Clock Tree Debugger 入口。
- 点击 Route 菜单，熟悉后续 Clock Routing / NanoRoute 入口。
- 点击 Timing 菜单，确认 Post-CTS Timing Report 和 MMMC Browser 入口。
- 本课先通过 Tcl 运行 CTS 和报告命令；只有 CTS 完成后，Clock Tree Debugger 才能显示真实时钟树。
### 读懂 CTS Log，从聚类到 Clock DAG 统计

#### 读 CTS Log　先定位一次运行，再挑一项指标追到底

在 Vim 打开本轮日志，输入 `/ccopt_design` 并回车。用 `n` 找下一处，`N` 回上一处。先确认命中的是这次真正执行的命令，核对时间、运行参数和设计名。如果同一个日志包含多轮运行，只比较这一轮的起止行。

1. 搜 `Validating CTS configuration`，检查单元、布线和目标值。`All good` 只表示这一轮预检接受了当前配置。预检可能重复出现。
2. 搜 `Synthesizing clock tree`，先找建树开始。用较短的词干可以同时找到复数和结束行。下面列的是课堂日志常见检索词，各版本的用词、顺序和出现次数可能不同。
3. 搜 `Clock DAG stats at end of CTS`，读附近的统计。再向下确认建树结束标记、最终布线状态、整条命令的返回情况和未解决错误。例如 `Synthesizing clock trees done` 标志建树段结束。一个子步骤的 `done` 只代表该步骤结束。

| 日志检索词 | 这一段在做什么 | 建议对比 |
|---|---|---|
| Merging duplicate siblings | 检查同一上游下可合并的重复分支，可能涉及门控克隆的合并 | ICG 数量、使能来源、合并后的负载 |
| Clustering | 把适合一起驱动的接收脚分簇 | 末级驱动数、每簇负载 |
| Fixing clock tree slew time and max cap violations | 处理边沿过慢或电容超限 | 最差 Slew、超限脚数与驱动尺寸 |
| Reducing insertion delay | 尝试缩短时钟传播时间 | 最晚到达的分支是否改变 |
| Reducing clock tree power | 尝试减少时钟开销，例如调整驱动尺寸 | 电容、功耗估计与新增违例 |
| Approximately balancing step | 先粗调需要一起平衡的支路 | 同组最早、最晚到达时间 |
| Fixing clock tree overload | 修复结构变化后带来的过载 | 是否同一根网反复出问题 |
| Improving clock skew | 继续缩小目标组内的到达差 | 偏斜、关键路径余量 |
| Improving insertion delay | 在当前树形下继续调整延迟 | 插入延迟、上一级负载和面积 |
| Starting clock placement refinement | 微调时钟单元位置 | 合法性、绕行、局部密度 |

**读懂 DAG 概要。** DAG 是有向无环图。沿时钟传播方向走，多个入口可以经 MUX 汇到同一段网络。找到统计位置后，按下面三行抄值。字段可能分散在前后几张表里，缺失项写“未报告”。

| 记录对象 | 从日志或配套报告抄什么 |
|---|---|
| 用掉多少资源 | Buffer、INV、ICG 的数量和面积，估算线长分布，单元引脚与线网的电容分布 |
| 电气质量 | 物理违例总数、最差 Slew、对应引脚、约束值和实际值，追到 Transition 违例明细 |
| 平衡与执行 | 各 Skew Group 的 Delay、Skew、活动接收点数，阶段用时、估算或实布状态 |

**练习　多插了 24 个驱动器，值得吗？** 以下是同一棵树、同一视图的教学数据。先遮住最后一列，判断还需要什么证据。

| 检查点 | 驱动器数 | Slew 违例脚数 | 同组偏斜 | 累计用时 |
|---|---|---|---|---|
| 聚类后 | 96 | 18 | 95 ps | 2 分钟 |
| 修过载后 | 120 | 0 | 110 ps | 3 分钟 |
| 平衡后，仍为估算线 | 126 | 0 | 38 ps | 5 分钟 |
| 实布并更新 RC 后 | 126 | 2 | 54 ps | 13 分钟 |

第一轮多了 24 个驱动器，消除了当时的 18 个慢边沿，但偏斜反而增大 15 ps。平衡后降到 38 ps。最后一段用时 13 − 5 ＝ 8 分钟，包含布线和 RC 更新。驱动器数没变，慢边沿却重新出现。先查两个引脚对应的网和实线 RC，再看驱动、面积和功耗能否接受。单凭数量无法判断方案优劣。

[按五种违例展开报告，继续查这两个脚](/lesson/03-57-innovus-lesson26/#topic-6)

:::fig stage3-project-postcts-report-console.png | 《04 innovus项目》原始 Innovus 命令窗口。①查看 timeDesign 的选项。②区分 Post-CTS、Post-Route 和 Pre-CTS。③要报 Hold 时，核对相应的选项。
36,22
71,51
68,36
:::

**故障题**　题设功能时钟初始期望 256 个 Sink，首次报告只有 248 个。即使日志显示运行结束，仍要定位缺失 8 个的共同层次。先查输入时钟、生成时钟、例外和 Sink 类型，确认后生成新快照及报告。到 [第 28 课](/lesson/03-57-innovus-lesson26/#l28)继续定位一条已建成的路径。
