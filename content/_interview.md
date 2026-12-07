---
id: _interview
title: 面试实战题库
en: Interview Bank
tags: [面试, 求职]
summary: 五轮真实 PR 后端面试的 65 道真题与参考答案：项目概况、电源与签核、低功耗与 UPF、时钟树与 H-tree、多工艺节点（28/40/12/7nm）、7nm 实现细节，按面试官追问逻辑组织，口语化可直接作答。
---

## 怎么用这份题库

> 这是五轮真实的 PR（物理设计）工程师面试记录，共 65 题。每题给出**参考答案**（口语化、按真实面试的节奏说）和**追问 / 加分点**（面试官大概率会往下挖的方向）。
> 建议的练法：先不看答案自己说一遍，再对照答案补齐漏掉的层次，最后把「追问 / 加分点」里的数字口径背熟 —— 面试官验证你是否真做过，靠的就是这些细节。

## 统一口径：先把项目的数字背熟

面试题大部分是开放题，但**所有答案都挂在同一套项目数字上**。先把下面这套口径背熟，后面每一题都往这套数字上靠，听起来才是"真做过的人"：

| 项目 | 口径 |
|---|---|
| 工艺 / 产品 | 40nm 车规 MCU SoC |
| 负责 block | 3 个：CPU 子系统约 1.1mm²（约 60 万 instance）、外设互联约 0.6mm²、模拟接口数字部分约 0.35mm² |
| 整颗 die | 约 25mm²（5×5） |
| 工具链 | Innovus 跑 PR，PT/Tempus 做签核，Calibre 做物理验证 |
| 流片 | 去年 10 月投片，今年年初样片回来，功能测试通过 |
| 时钟方案 | 主时钟 H-tree 手工主干 + 工具自动长叶，带 DFT（scan + MBIST + OCC） |
| 低功耗 | 模块内 power gating：常开域（AON）+ 可关断域，同一 0.9V 电压轨经 power switch 切断；跨域信号加 isolation；UPF 描述 + Innovus 实现 |
| 节点经历 | 28nm 消费类（前公司，全自动 CTS）→ 40nm 车规（现公司，3 block 主责）→ 12nm / 7nm 大 block 参与（ARM 集群、多电压域、手工 H-tree） |

## 第一轮 · 项目概况

:::interview 第一轮 · 项目概况
?你做了几个 block，每个 block 面积多少（原题 106） | 我前后完整跑了三个 block。最大的是 CPU 子系统，大概 1.1mm²，里面两个核加二级缓存，标准单元加 macro 综合利用率 65% 左右；第二个是外设互联 block，0.6mm² 上下，macro 少，主体是标准单元；最小的一个是模拟接口旁边的数字部分，0.35mm² 左右——它挨着模拟模块，guard ring 和隔离带会额外吃掉一圈面积。三个加起来 2mm² 出头。**这类题我会把"个数、单块面积、利用率"三个数一起报**，因为面积本身不重要，面试官想确认的是你对自己 die 的规模有没有真实的手感。 | 追问利用率为什么定 65%：答布线资源和时序收敛的平衡——车规 corner 多，留的 margin 大，不敢贴 70% 以上；再追问最小的 block 为什么利用率反而低：答邻居是模拟，隔离和 guard ring 的开销占比高。
:::

## 第一轮 · 电源与签核

:::interview 第一轮 · Special Net 与 Signoff
?Special Net 怎么处理的，具体怎么操作 | Special Net 就是 PG 网络，我按四步走。**第一步电源预算**：根据模块动态功耗估算电流，定 ring 和 stripe 的宽度、间距——车规的 EM 余量比消费类更保守，宽度都会放宽一档。**第二步搭骨架**：在 Innovus 里先 add_ring 打环，再 add_strip 拉横向纵向 stripe，然后 add_follow_pin 把标准单元的 rail 接上，macro 的电源用 macro ring 加 stripe 落到它的 power pin 上。**第三步验证**：跑 IR drop 和 EM 分析，我们的标准是静态压降不超过供电电压的 5%，EM 按车规寿命要求复核。**第四步收尾**：special route 完成后 verifyPower/checkNet 确认没有 open 和 short。一句话概括就是：先算电流再定宽度，先 ring 后 stripe 再 rail，最后 IR/EM 加 DRC 收口。 | 加分点：能报出自己项目的具体数字——stripe 用 M4/M5、主干双倍宽度加 NDR、IR 实测 3% 以内；追问"动态 IR 怎么看"：答给 vector 跑动态仿真加 VCD，看瞬时压降峰值。
?signoff 的标准是什么，具体怎么 signoff 的 | 我们 block 级 signoff 分四大块：**时序、物理、功耗、一致性**。时序是把设计放到签核 corner 上跑 PT 或 Tempus——车规温度范围宽，corner 组合比消费类多一倍，setup 全绿、hold 留够 margin、加上 OCV/POCV 修完才算过。物理是 Calibre 跑 DRC、LVS、antenna 全部干净。功耗是 IR drop 和 EM 达标，动态功耗不超预算。一致性是 netlist 跟 place 前逻辑等价（LEC）。**具体操作流程**：PR 收尾导出 netlist、GDS、SPEF → 签核工具跑全 corner 时序 → Calibre 物理验证 → IR/EM 签核 → 出一份 signoff report 交评审，评审过了才算 signoff 完成。车规还会加一层对应 AEC-Q100 温度等级的 corner 复核，以及 aging 对 EM 和 hold 的影响评估。 | 追问"hold 为什么车规要额外注意"：答 aging（BTI）会让 cell 变慢，clock path 和 data path 慢的比例不一样，hold margin 要额外留；追问 signoff corner 具体几个：答按本家项目报，比如 SS 低压低温、TT 常温、FF 高压高温再加 OCV 组合，能报出数量就够专业。
:::

## 第二轮 · 背景与项目真实性

:::interview 第二轮 · 背景与项目真实性（题 1~8）
1. 24 年入职的，半年之后换了一家公司，为什么 | 第一家公司是我入行的第一站，说实话收获很大——在那里我把 PR 全流程从头到尾跑通了两轮，工具和脚本基础都是那时候打的。换的原因主要两条：一是**项目节奏**，原来那个项目 tapeout 之后部门进入空窗期，排下来的新项目偏消费类小 block，而我想往车规和大 block 方向走；二是这家公司在做车规 MCU，项目密集、能碰到 DFT 和更完整的 signoff 流程，成长路径更清楚。另外离职的时候我把手头 block 完整交付到了签约核，交接文档和脚本都留给了团队，没有留烂摊子。**回答这类问题的要点是：给成长逻辑，不给抱怨，并证明自己走的时候是负责任的。** | 追问"新公司待得满意吗"：如实+正面，说明现在项目正在收尾、自己负责的部分是哪些。
2. 做完了吗，流片了吗，几月份流的 | block 我做到 signoff 完成、merge 到 top 交付出去了；top 层的集成和最后的 tapeout 是团队一起完成的。**去年 10 月投的片，今年年初样片回来，功能测试通过**，目前在做系统级验证。我会如实说清楚自己的参与边界——block 是我全责，top 集成我是参与，这样面试官往下追问 top 层细节时不会有对不上的地方。 | 面试官常拿时间线交叉验证：流片月份、样片回来时间、你在其中哪个节点加入，务必前后一致。
?关于车规芯片和其他芯片有什么不同 | 核心区别是**可靠性标准和温度范围**，落到 PR 日常工作上体感有四条。**第一，corner 多一倍**：车规要求 -40 到 125 度甚至 150 度，消费类大多 0 到 85，签核 corner 组合直接翻倍，时序收敛余量更紧。**第二，可靠性规则更保守**：EM 按十年以上寿命评估，IR 余量更小，还要考虑 aging（BTI/EM aging）对时序和电流的影响。**第三，流程要求严格**：质量体系按 IATF 16949 走，评审、ECO、signoff 都要留痕，脚本和数据有版本管理。**第四，DFT 权重更高**：车规对故障覆盖率要求高，scan 覆盖率、OCC、MBIST 都是标配。一句话总结：车规就是把消费类"能跑就行"的标准，换成"十年不能坏"的标准，PR 的体感就是 corner 翻倍、余量加倍、文档翻倍。 | 加分：能说出 AEC-Q100 等级、Grace Period、aging signoff 这些词并用在自己项目上。
?讲一下时钟树的分析，还有这两个指标 | 面试里常说的两个指标就是 **skew 和 insertion delay（latency）**。**Skew** 是同一时钟域里任意两个 sink 的到达时间差，我们项目的目标是控制在 30 到 50ps——skew 直接影响 setup 预算，正 skew 可以借给数据路径，负 skew 反过来吃 margin。**Latency** 是时钟源到 sink 的延时，重点看各分支是否均匀：latency 偏大且不均衡，在 OCV 下容易出 hold 问题，跨时钟域交互也麻烦。**分析怎么做**：CTS 之后用 report_clock_tree 看每级 delay 的直方图，确认各分支平衡；再对照 transition 和 duty cycle——clock net 的 transition 超标会影响波形，占空比失真影响双边沿采样。DRC 层面 clock 走线一般上 NDR（双倍宽度加屏蔽）抗耦合。 | 追问"skew 大了怎么修"：答 useful skew 或者对偏差分支补 buffer；追问"两个指标哪个更要紧"：答 setup 看正 skew、hold 看负 skew，latency 均匀比小更重要的。
?可以说一下 H-tree 实现的过程吗，比如变量的设置 | H-tree 是手工时钟主干（spine）的典型做法，适合大核心、sink 分布均匀的场景。**流程分四步**：第一步规划层级和深度——按 die 尺寸和 sink 分布定几级，我们这个核用的是两级 H 加一级叶子 buffer。第二步算每级的 buffer 尺寸和线宽，原则是每级 delay 均衡、驱动逐级递增，主干走线用 NDR（2W2S）抗耦合。第三步在 Innovus 里实现：用 ccopt 的 spine 结构或者 create_clock_tree_spec 把每级的 buffer 单元、线网、位置指定好，关键变量有**每级 buffer 的 cell 类型、各级 balance target、latency 目标、NDR rule**，还有 branch 的对称性——手工 H-tree 要保证旋转对称，这样 PVT 变化时各分支一起变、skew 不会拉开。第四步验证：report_clock_tree 看 skew 和 latency，再做 crosstalk 和 duty 检查。 | 追问"为什么不用纯工具自动长树"：答大核 clock 网络工具自动长 latency 和功耗都偏高，spine 结构可控、latency 更短；追问变量里最敏感的是哪个：答 buffer 驱动强度和 branch 对称性。
?带 DFT 吗，有没有 OCC 结构 | 带。block 里插了 scan chain 和 MBIST，因为内部有 PLL 和多个时钟域，**at-speed 测试需要 OCC（片上时钟控制器）**——测试模式下由 OCC 把功能时钟切到 ATE 时钟，做 shift 和 capture 两拍切换，capture 那拍用高速时钟打进去测真实速度的故障。**对 PR 的影响主要两点**：一是 OCC 和 MBIST 逻辑要跟着对应时钟域摆，CTS 的时候 test clock 也要一起 balance，不然 shift 模式的 hold 修不完；二是 scan chain 的 stitching 顺序影响布线，place 之后会跑 scan reorder，让 chain 链序贴近物理位置，减少绕线。 | 追问"OCC 对时序签核有什么额外要求"：答 shift 模式的 hold 也要签核，而且 test clock 频率下的 hold 更难，因为高速 capture 对 hold margin 要求高。
7. 项目多大 | 整颗 die 大概 25mm²，5×5 的一个车规 MCU，整体百万 instance 级。我负责其中三个 block，最大那个 60 万 instance 左右，加上参与 block 之间 top 层连线的 review 和约束对齐。**回答项目规模的要点是分层报**：先 die 整体，再自己负责的部分，别把整颗芯片说成自己做的，也别把自己缩小到看不见。 | 追问团队规模：答项目组几个人、自己负责哪几个 block、和 top 集成同事怎么配合。
8. 有复用吗，复用几次 | 有，两个层面的复用。**同一次 PR 内的复用**：block 里有几个结构完全一样的模块，比如多路的 SPI 控制器，第一份做完之后其余直接镜像 placement 和 routing，一份活干一次，其他复制。**跨项目的复用**：这次用到两颗上一代项目的 macro，直接当 hard macro 集成，我主要处理它们的 PG 连接、boundary 的 pin 对齐和时序接口。所以"复用几次"的口径是：块内镜像三份，跨项目复用两颗 macro。 | 加分：复用 macro 的坑——PG 网要重新接、boundary timing 要重新对、旧 macro 的 SPEF 环境变了要重新签核。
:::

## 第二轮 · 接口与交付（题 9~12）

:::interview 第二轮 · 接口与交付（题 9~12）
9. 需要交付什么数据给上层 | 标准交付是一套固定的东西：**final netlist**（ECO 之后的 verilog）、**GDS/OASIS 版图**、**LEF/DEF** 物理信息、**SPEF** 寄生参数、**时序签核报告**（setup/hold 报告加 waiver 清单）、**功耗数据**（IR/EM 报告，低功耗设计还有 UPF）、**DFT 数据**（ATPG pattern 和 test protocol）、**ETM**（抽取的时序模型，上层用来做 top 时序）、再加上 pin 位置表和约束文档。我们习惯打包成一份交付清单，每项带自查结论交给 top 集成的同事，缺一样 top 那边集成就会卡住。 | 追问"ETM 是什么、为什么要交"：答 extracted timing model，把 block 黑盒化成边界时序模型，top 做 STA 时不用展开内部几十万 instance。
10. 尺寸信息是你自己定的还是别人切给你的 | **block 的外形和面积是上层切的**：top 层 floorplan 阶段就把 die outline、每个 block 的位置、宽高比和边界约束定好了，我拿到的输入里就有 outline 和利用率目标。**block 内部的细节是我自己定的**：内部 utilization 具体多少、macro 摆哪、stripe 怎么铺，这些我根据布线资源和时序评估自己排，但形状不能出给定的 outline。另外有特殊需求要提前跟邻居拉齐——比如我那个最小的 block 靠模拟，guard ring 要预留的空间就是跟模拟同事商量好切给我的。 | 这题考的是协作边界意识：能分清"别人给的"和"自己定的"，答反了会显得没做过真项目。
?你需要摆 pin 吗，有多少 pin | 需要。上层会把 top 的 floorplan 约束下放成 pin guide，我在 block 边界按信号分组摆。**数量口径**：这个 block 大概 800 多个信号 pin，电源地再加几十个。**摆的原则**：时钟类 pin 靠时钟入口方向，减少 clock net 在 block 内的绕行；数据总线按对端 block 的方位分组摆，让 top 的走线顺；时序关键的 pin 避免 cross-track 和远距离绕行；模拟相关的 pin 靠角上并加隔离。实操是 place_pins 自动摆一轮，再手工调关键的几十个。 | 追问"pin 摆错了有什么后果"：答 top 拥塞、绕线 detour、跨 block 时序变差，返工成本很高，所以关键 pin 都是和 top 提前对齐的。
12. 你有看过脚本里面都有什么吗，relic 脚本 | 看过，而且日常维护和改。我把 PR 相关的脚本分四层理解：**第一层 flow 主脚本**——Makefile 或 Python 驱动的分阶段 pipeline，控制 init、floorplan、place、CTS、route 各步的先后和断点续跑；**第二层每阶段的 Tcl**——MMMC/view 定义、约束加载、各阶段的具体命令序列；**第三层检查与报表脚本**——跑完自动收 utilization、QoR、DRC 的结果生成汇总；**第四层 signoff 数据准备脚本**——导出 netlist/GDS/SPEF 给签核的那套。至于 relic 这类签核相关的内部脚本，我的理解是它负责把签核需要的数据和报告按固定格式收集输出，具体实现各家公司不一样，但套路都一样：输入是 PR 的产出，输出是签核工具能直接吃的格式。**我读脚本的目的是能改**——比如哪一步要加检查、哪个 corner 要补跑，我都是自己改自己验。 | 这题其实是考"你是黑盒用户还是能掌控流程的人"，加分回答是举一个自己改脚本省时间的真实例子。
:::

## 第二轮 · 时序与实现细节（题 13~18）

:::interview 第二轮 · 时序与实现细节（题 13~18）
?13. place 时序怎么样 | place 结束的时候 setup 大概是负 100 到 200ps 这个量级，hold 基本不用担心——CTS 之前时钟是 ideal 的，hold 天然是好的。这个阶段的违例来源很集中：**高扇出 net 没长树**（一个寄存器扇出几百上千）、**long net**（布局远导致的线 delay）、**macro 交互路径**（逻辑到 macro pin 跨半个 block）、还有 congestion 造成的预估偏差。我的动作是先看 timing report 把违例路径分类，属于高扇出的先让工具做 fanout opt，属于布局问题的调 placement 或加 cell padding，然后把状态报给团队——place 后的 QoR 就是我们判断"按这个 floorplan 能不能收敛"的第一个抓手。 | 加分：能报出自己项目的具体数字——place 后 WNS 多少、违例 path 数量多少，以及收敛路径是"每一步都在变好"。
?14. 负 150p 什么原因造成的 | 150ps 这个量级不是修修补补能解决的，一定是**结构性原因**。我会按嫌疑大小排查：**第一查 wire delay 占比**——把 path 拆开看 cell delay 和 net delay 的比例，net 占大头就是绕线问题，通常是 congestion 导致的 detour，或者两个模块物理距离摆远了；**第二查高扇出**——fanout 几百的 net 没长树，一段线拖到底；**第三查 macro 交互**——macro pin 在另一侧，信号横穿整个 block；**第四查 clock skew**——CTS 之后 clock path 的 skew 变化会直接吃掉 data path 预算，150ps 里可能有一部分其实是 skew 贡献的；**第五查 corner 和约束**——是不是只在某个 corner 才爆出来，约束是不是有 missing/false path 漏掉。一句话：先 breakdown 再归因，不猜。 | 加分：报 net/cell delay 比例的大概感觉——结构性问题往往 net delay 占 60% 以上。
?15. 怎么修复的 | 按"先吃大头、再精修"的顺序来。**结构性问题的结构性修法**：detour 严重就动 floorplan 或调整 macro 位置，这是收益最大的一步；高扇出让工具做 fanout opt 或 register replicate；macro 交互路径调 macro 摆放或在 pin 侧加 buffer。**路径级修法**：resize cell、VT swap（往 ULVT 换）、插 buffer、用 ccopt 的 useful skew 往违例路径借 skew。**流程上**：先让 place opt 和 post-CTS opt 把 80% 吃掉，剩下难啃的进 ECO 精修——每修一条都控制局部性，resize 和 buffer 都只动违例路径附近，避免修一条坏三条；ECO 之后局部 re-route，再全 corner STA 复查确认没有新违例。 | 追问"aging 对修复有什么影响"：答 hold 修复时 delay cell 的选择要考虑 aging 后余量，setup 的 margin 要按车规寿命折算。
?16. 解 congestion 怎么解的 | 先定位再动手。看 congestion report 和 global route 的热力图，**overflow 出现在哪个方向、哪一层、哪个区域**——横向拥塞还是纵向拥塞，对应的是不同层的资源。常见手段按优先级：**一是给布线让资源**——检查 stripe 和 rail 是不是把 M1/M2 吃太满，stripe 宽度和间距能不能调；**二是腾空间**——局部 cell padding 或加 placement blockage，整体利用率偏高的降 utilization；**三是动 macro**——macro 之间的过道太窄是经典热区，挪 macro 或调方向；**四是 congestion-driven placement**——Innovus 里有专门的优化选项，让工具在摆的时候就把拥塞当约束。我的习惯是 place 之后就看 global route 预估的 congestion map，提前处理，绝不等到 route 报错再救火。 | 加分：说明 congestion 和 timing 是一对矛盾，padding 修拥塞会让 setup 变差，要找平衡点。
17. 没有调过 clock 吗 | 调过，分三个层面。**CTS 参数层面**：调过树的参数——balance target、buffer 选型、NDR 设置，还有 test clock 和功能时钟一起 balance 的处理。**时钟结构层面**：CTS 之后的 clock ECO，比如对偏差大的分支补 buffer、leaf buffer 的 sizing，clock mux 和 gating 单元附近修 transition。**useful skew 层面**：时序违例集中在某几条 path 的时候，用 useful skew 往违例路径借 skew——这个是收敛阶段性价比最高的手段之一，但每次调完要确认没有把 hold 修出新问题。 | 追问"useful skew 会不会引入 hold 风险"：会，borrowed skew 对 hold 是反向的，所以每次动 clock 都要 setup/hold 两个方向一起复查。
18. 跑完 PR 或 ECO 你对哪一块比较熟悉，PR 过程中调整哪些内容，STA 有什么修复策略 | 我最熟的是**从 place 到 signoff opt 这一整段的迭代**。PR 过程中我常调的五类东西：floorplan 的 utilization 和 macro 位置、placement 的 congestion 与 timing 平衡、CTS 的 buffer 和 target skew、routing 的 NDR 和 shielding、以及后段的 ECO。**STA 修复策略按违例类型分**：setup 走 sizing、VT swap、buffer insertion、useful skew、实在不行重分配流水线；hold 加 delay cell——车规要特别注意 hold margin 加 aging；max transition 和 max cap 用 buffer 分段或换驱动解决；另外 waiver 管理也是 STA 收口的一部分，哪些是已知可豁免、哪些必须修，要有清楚的记录。**收尾动作固定**：ECO 后局部 re-route、全 corner STA 复查、确认没有新违例才算修完。 | 加分：报一个自己经手的完整迭代案例——从发现 150ps 违例到全 corner 收口用了几轮、每轮动了什么。
:::

## 第三轮 · 低功耗与 UPF 专题（题 1~17）

> 这一轮面试官明显在深挖**低功耗实现**和**时钟树的进阶理解**。低功耗的答案都挂在口径表里那条 power gating 的设定上：常开域 + 可关断域、同一 0.9V 电压轨、isolation 钳位、UPF 描述实现。

:::interview 第三轮 · 背景与项目（题 1~5）
1. 什么契机让你转换做芯片后端 | 我研究生阶段做课题的时候就一直和"设计怎么变成芯片"这条链路打交道——前端写 RTL 的同学交出去之后，后面版本图、时序怎么收敛，这部分对我吸引力更大。真正入行是毕业进了后端组，第一个项目跟下来就确认了这条路：**后端是设计落地的最后一公里**，问题具体、反馈直接——congestion 热区在哪、违例多少皮秒、怎么修，都是看得见摸得着的东西，我享受这种把问题一层层拆开的过程。再加上这个方向的积累路径很清晰：工具熟练度、脚本能力、对物理效应的理解，三年五年都在往上叠，不是吃青春饭的活。 | 面试官问这题是想确认你是主动选择而不是被动分配——回答里要有一个"我选它"的理由和一个"我擅长它"的证据。
2. 你离职的原因是什么 | 和前面说的一致：第一家公司带我入行，项目跑完 tapeout 之后部门进入空窗期，排下来的方向偏消费类小 block；我想往车规和大 block 走，正好这家在做车规 MCU、项目密集、DFT 和 signoff 流程更完整，就过来了。**走的时候手头 block 交付到了签约核，文档脚本都交接了**。离职原因这种题我的原则是：只讲成长逻辑和客观节奏，不讲前东家的毛病——面试官真正想确认的是你离开得体面、到新公司也稳定。 | 追问"新公司待多久了、还会走吗"：如实答现在的项目正在收尾，没有再动的打算。
3. 你们公司的项目是自己的产品还是外接项目 | 自研产品。我们是自己的产品线——车规 MCU，从架构、前端、后端到验证都是内部团队，外采的部分只有 IP：CPU 核和几个接口控制器用的是授权 IP，模拟部分是自有积累。所以我们的后端节奏是跟着自己产品的迭代走的，不用对甲方交付节奏负责，但内部评审一样严格。**这题的答点在于说清楚"你所在环节的输入输出是谁定的"**——自研产品的好处是约束可以从架构一直追到源头，沟通链路短。 | 追问"外采 IP 给你什么格式的"：答 hard macro 是 LEF/GDS/lib 加集成指南，软核是我们自己综合自己布。
4. 你们模块内都是 Htree 做的吗 | 不是全部，是**混合结构**。CPU 核的时钟用 H-tree 手工主干——因为核内 sink 密集、对 latency 和平衡要求高，spine 结构可控且功耗更优；低速外设时钟、gating 之后的分支这些，用工具自动长树就够了，手工树反而浪费人力。所以准确的说法是：**关键时钟手工 spine + 其余自动 CTS**，两套之间在交接点对 latency 和 transition。 | 追问"怎么判断哪些时钟值得手工做"：答看频率和 sink 数量——高频大扇出的值得，低频小分支交给工具。
5. 你负责几个模块 | 三个 block：CPU 子系统 1.1mm²、外设互联 0.6mm²、模拟接口数字部分 0.35mm²，最大的那个 60 万 instance。这个口径和前面两轮面试说的一致——每轮面试都会问规模，数字必须前后对得上。 | 这题本身简单，关键是答完主动带出一句"其中 CPU 子系统带 power gating，低功耗实现我全程参与"，把话题引到你最熟的低功耗上。
:::

:::interview 第三轮 · 电源关断与 Switch（题 6~8）
?6. 你们整个模块是整个关断，还是模块内部可以关断？常开和关断域是同一个电压吗 | **模块内部可以关断，不是整个 block 一刀切**。内部分成两个域：一个是**常开域（always-on）**，放唤醒逻辑、寄存器配置接口、时钟控制这些关断后还得活着的东西，占面积大概 10%；另一个是**可关断域**，CPU 核和缓存都在里面，闲时整个切掉。**电压是同一个**——两个域都挂在 0.9V 这条轨上，区别是常开域直连电源轨，可关断域中间经过 power switch，睡的时候把开关断开就行。所以我们的低功耗方案是 **power gating，不是 multi-voltage**——没有第二条降压轨，也就没有 level shifter 的问题，但跨域信号有 isolation 钳位。 | 加分：能说清 power gating 和 multi-voltage 的区别——前者同压通断、后者不同压要 level shifter；再追问"为什么不做 retention"：答我们评估过，保存关键状态的 retention register 面积和设计成本不划算，唤醒后重新初始化几个微秒，应用场景接受。
?7. 你们 switch 开关是怎么规划的，是有人写好的还是你自己写的 | **switch 的规划是我做的**，分工上低功耗团队定 UPF 的架构——哪些域、什么策略、什么状态序列；**物理实现层的 switch 选型和网格规划是我的活**。具体三件事：**第一选 cell**，从库里选 power switch 单元，我们是 footer 结构（关地不通电），选型看导通电阻和面积；**第二定密度和分布**，switch 沿 standard cell row 分布，密度按唤醒瞬间的 rush current 算——全开的话 di/dt 太猛会拉出 IR 尖峰，所以要分级唤醒，switch 链的级数就是按这个定的；**第三定 virtual rail 结构**，switch 的输出汇到关断域自己的 stripe 上。Innovus 里跑 power planning 生成实际摆放和连接。 | 追问"rush current 怎么评估"：答按总电容和唤醒时间估 di/dt，配合 RedHawk 的动态分析看唤醒瞬间的 IR 峰值；追问"switch 分几级唤醒"：报自己项目的数，比如四级链式唤醒。
?8. switch 线的开关线是怎么连接的 | 开关的控制信号链是这样连的：power controller 在常开域里，发出 sleep 使能信号，**这根控制线作为普通信号走线（不是 special net），从常开域串到每一个 switch 的控制 pin**。关键点是它不是一根大扇出的线——为了控制唤醒瞬间的 rush current，控制信号按分级唤醒的顺序**串成一条链**，每一级 switch 打开之后产生 acknowledge，ack 汇回去，controller 确认这一级稳了再放下一级。所以控制线的连接要做到：**扇出按级分组、每级内部 buffer 平衡、ack 回收路径独立**。实现上 Innovus 的 power planning 会把 switch 的输入接常开轨、输出接 virtual rail、控制 pin 接到这条 sleep 链上，最后 LVS 验证连接正确、仿真跑唤醒序列确认时序。 | 加分：控制线在关断域断电期间必须由常开域驱动，所以 controller 和 buffer 都在 AON 域；追问"唤醒顺序错了会怎样"：答 rush current 超标、IR 尖峰，严重时误触发 power good 监控。
:::

:::interview 第三轮 · 时钟树进阶（题 9~11）
?9. Local skew 和 global skew 有什么区别 | 两个概念描述的对象不一样。**Global skew** 是整个时钟域里**最晚 sink 和最早 sink 之间**的到达时间差——它是描述全树的指标，CTS 报告里看的就是它，我们目标 30~50ps。**Local skew** 是**一条时序路径两端**的 skew——也就是这条路径的 launch 触发器和 capture 触发器之间的时钟到达差。STA 做时序分析时真正参与预算的是 local skew：同一条路径，capture 比 launch 晚到就是正 skew、帮 setup，早到就是负 skew、吃 setup 还威胁 hold。一句话：**global skew 管树的平衡，local skew 管每条路径的预算**，global 小不代表每条 local skew 都理想，所以收敛阶段看的是局部。 | 加分：能画一条路径说明 launch/capture 两个触发器怎么定 local skew；追问"报告里先看哪个"：答先 global 总览，收敛阶段逐条看 local。
?10. 你们做的时候有打开 useful skew 吗 | 打开了。CTS 的 ccopt 里 useful skew 是开着的，而且是**收敛阶段的主力手段之一**。原理很直接：时钟树既然是长出来的，就可以让某些分支故意晚到——某条 setup 违例的路径，把 capture 端的 sink 调晚一点，等于白借了一段时间，不用加 buffer 不用换 VT。我们项目里 post-CTS 和 route 后的 opt 都允许工具动 clock 做 useful skew，**约束是 hold 一起盯**——借出去的 skew 对这条路径的 hold 是反向的，所以每轮 opt 之后 setup 和 hold 两个方向都全量复查，只挑违例集中、周围余量充足的区域让工具放开借。 | 追问"useful skew 有上限吗"：答按 hold margin 和 OCV 摆动范围算可借上限，不会无限借。
?11. Skew 是越小越好吗 | **不是，skew 是预算不是噪音**。一味压到零有两个代价：一是浪费时序资源——正 skew 本来可以借给数据路径，全平衡等于把这份免费的时间扔了；二是树越长越密——skew 压得越紧，buffer 和绕线的开销越大，时钟树功耗和 latency 反而上去。正确的理解是分层：**global skew 控制在目标以内**（我们 30~50ps）保证全局健康；**local skew 为关键路径服务**——该借就借（useful skew），唯一硬约束是 hold 不能被借穿，还要留够 OCV 摆动余量。所以面试时如果有人说"skew 越小越好"，我会补充一句：skew 小不是目的，**时序收敛且 hold 安全才是目的，skew 是实现手段**。 | 这题是检验你对时钟树的理解深度，答"越小越好"基本会被认为只跑过默认脚本。
:::

:::interview 第三轮 · 时序收敛与 STA（题 12~15）
?12. 进入 PT 阶段你们的 timing 是什么量级的 | 分两个时间点说。**route 完刚进 PT 的时候**，setup WNS 大概负 20 到 50ps 这个量级——Innovus 内部的 signoff opt 已经把大头吃掉了，剩下的都是硬骨头；hold 那时候可能还有些零星违例，靠 signoff opt 收。**ECO 几轮之后**，setup 全绿并且留了 margin，hold 余量 20 到 30ps 以上，这才交评审。对照前面的口径：place 后负 100 到 200ps，route 后进 PT 负 20 到 50，ECO 收到全绿——**每一步的量级要能像这样报出一条收敛曲线**，面试官就是在听这条曲线判断你是不是真跑过。 | 追问"PT 和工具内部时序为什么有差"：答寄生提取精度、OCV 模型口径不同，所以留 margin 就是给这个差值。
?13. 你们修复 timing 的流程和方式 | 我们的流程是 **PT 定位、Innovus 实现**的双工具闭环。第一步 PT 全 corner 跑完，把违例按类型和区域分类：setup 集中在哪几个模块、hold 在哪些短路径、transition/cap 超标多少条。第二步生成 ECO 指令：setup 用 resize、VT swap、插 buffer、useful skew；hold 加 delay cell——车规项目 hold margin 要把 aging 算进去；transition 和 cap 用 buffer 分段。第三步回 Innovus 执行 ECO，**局部 re-route**，只动违例路径附近，控制影响面。第四步再进 PT 全 corner 复查，确认旧违例修掉、没有新违例，循环这个闭环直到收口。**方式上的原则**：先吃大头再精修、每轮 ECO 控制局部性、waiver 有记录可追溯。 | 加分：报一个完整迭代——几轮 ECO、每轮修掉多少、margin 留多少收的口。
14. 有没有遇到 setup 和 hold 打架的情况 | 遇到过，最典型的是**短路径和长路径共用同一对触发器**：把长路径的 setup 修好（换快 cell 或加 buffer），同一对触发器之间的短路径 hold 就爆了；反过来修 hold，setup 又紧了。**我的处理原则是分而治之**：第一，尽量不动公共的 clock path——在 clock path 上又删 buffer 又加 buffer，两边一起坏；第二，setup 修 data path、hold 优先修短路径本身，hold 的 delay cell 插在这条短路径的数据端，别插到别的关键路径要借的 cell 上；第三，用不同 corner 交叉确认——setup 最差 corner 和 hold 最差 corner 不是同一个，修的时候两边 corner 都跑，别只看单 corner 修好。实在打不动就上 useful skew，让 clock 帮一边让路。 | 这题考工程判断力，答"分开修、控制影响面、双 corner 交叉验证"三个点就够专业。
?15. 修 hold 插 buffer 是插在靠前的位置好还是靠后的位置好 | **一般靠后，插在靠近 capture 端的路径末端**。原因就一条：**影响面**。一个触发器的扇出往往不止一条路径，buffer 插在路径靠前的位置（靠近 launch 端），这条网上的**所有下游路径都会被拖慢**——本来 setup 有余量的路径可能被你插坏了；而插在靠近 capture 的末端，delay 只作用于这一条短路径，别的路径不受牵连。还有一个现实原因：靠前的位置通常是高扇出分支点， congestion 也更挤。当然有例外——**末端摆不下（congestion）或者要一条 delay 补多条短路径时，会选在共同分支上插**，插完把共享这条分支的路径全量复查一遍。一句话：默认靠后修局部，不得已靠前时先算影响面。 | 这题是标准八股但有陷阱——只答"靠后"不答原因和例外，深度就不够。
:::

:::interview 第三轮 · UPF 与低功耗验证（题 16~17）
?16. 你知道 UPF 都做了哪些内容吗 | UPF 是低功耗意图的描述文件，我们的 UPF 里主要这几块内容：**第一，电源域定义**——create_power_domain 把 AON、可关断域、IO 划出来；**第二，电源网络连接**——supply net/supply port 的声明和连接关系，哪条轨供哪个域；**第三，power switch 定义**——create_power_switch 描述开关的输入轨、输出的 virtual rail、控制信号和 acknowledge；**第四，isolation 策略**——set_isolation 指定跨域信号在关断期间钳到什么电平、用哪类 isolation cell；**第五，状态序列和仿真语义**——上电、唤醒、关断的顺序和 handshake。**我的参与边界**：UPF 架构是低功耗团队定的，但实现相关的内容——switch 和 isolation 的物理实现、它们和 PR 的配合——是我负责，所以我读 UPF 的目的是确认实现和意图一致。 | 加分：能说出自己项目里 isolation clamp 的电平（钳到 0 还是 1）以及为什么。
?17. 怎么验证低电压域没有问题 | 分四个层面验证，一层都不能少。**第一，功能与 X 传播**：带 UPF 做 gate-level 仿真，跑完整的开关机序列——重点看关断域的信号进常开域时 isolation 有没有钳住、唤醒之后复位和初始化行为对不对、有没有 X 传播到功能逻辑。**第二，UPF 一致性与形式检查**：用 formal 低功耗检查确认 UPF 描述和 netlist 实现一致——每个跨域信号都覆盖了 isolation、switch 连接没有悬空。**第三，物理与电学**：LVS/DRC 确认 switch 网格连接正确；RedHawk 跑**唤醒瞬间的动态 IR**——rush current 是 power gating 最危险的时刻；isolation cell 的供电来自常开域、关断期间不能失电，也要查。**第四，时序**：开关相关的 acknowledge、sleep 信号链的时序，以及关断域上电后的 reset 释放顺序。一句话总结：**功能仿真看行为、formal 看覆盖、物理分析看电流、时序看握手**。 | 加分：报一个真实教训或细节——比如某根跨域信号漏了 isolation 是哪个检查抓出来的。
:::

## 第四轮 · 职责边界与频率口径（题 1~7）

> 这一轮面试官在验证你的**职责广度**和**频率/ corner 的数字手感**。涉及多节点经历，注意与前面几轮的口径衔接：28nm 消费类在前公司，40nm 车规在现公司，12nm/7nm 是参与。

:::interview 第四轮 · 职责与频率（题 1~7）
1. 除了 PR 的工作你还做了什么 | 我做的比纯 PR 宽一点，主要是四块。**第一是低功耗实现**——power gating 的 switch 规划、isolation 的落地、跟低功耗团队对 UPF，这部分刚才聊了不少。**第二是 DFT 的配合**——scan reorder、OCC 和 test clock 的 balance、at-speed 相关的时序支持。**第三是脚本和 flow**——团队里的 QoR 自动汇总、signoff 数据导出脚本是我维护的，跑批和报告都是脚本化。**第四是 signoff 支持**——PT 报告的答疑、waiver 的整理和管理。所以我不是只跑工具的人，从 floorplan 到 signoff 数据交付这条链上的事我都接。 | 这题考的是"你是单点执行者还是流程负责人"，按真实分工答，别把别人的活揽过来。
2. 为什么做这一块 | 跟我最开始转后端的契机是连着的：我喜欢把一个具体问题拆开揉碎的过程——150 皮秒违例到底差在哪、congestion 的热区为什么在那、switch 怎么分级唤醒，这些都是有明确因果链的问题，拆完有获得感。而且这块的积累是**复利式**的：工具熟练度、对工艺效应的理解、脚本能力、signoff 的经验，每一年都在往上叠，做得越久越值钱。所以不是"被分配到后端"，是我主动选的、也是我擅长的。 | 这题和"转行契机"是一对，口径要一致——都落在"主动选择 + 擅长证据"上。
3. 讲一下具体的项目经历 | 我的经历分三段。**第一段在 28nm 消费类**：入行前公司，做的是中等规模的 AP 子块，把全流程跑通了两轮，那时候以工具默认 flow 为主。**第二段是 40nm 车规 MCU**，就是现在：三个 block 主责——CPU 子系统 1.1mm²、外设互联 0.6mm²、模拟接口数字 0.35mm²，带 power gating 和 DFT，去年 10 月流片，样片回来了。**第三段是参与 12nm 和 7nm 的大 block**：ARM 集群、多电压域、手工 H-tree，我在里面负责物理实现的一部分和 corner 跑批支持。三段经历正好覆盖了"自动 CTS 到手工树"、"单电压到 power gating"、"成熟工艺到 FinFET"这三条主线。 | 面试官让你讲项目，是给你舞台——按时间线讲，每段一句话定位，然后停，让他挑感兴趣的往深挖，别一口气讲十分钟。
?4. TT corner 下是 2G，SSG 下是多少？（面试官提示：差 200~300 兆） | SSG 下大概 1.7G 到 1.8G。**逻辑是这样的**：SSG 是最慢的签核 corner——慢 PMOS 慢 NMOS 加低压低温，cell delay 比 TT 恶化 10% 到 15%，所以能跑的频率也按这个比例掉——2G 的 10% 到 15% 就是 200 到 300 兆，正好对上。**签核口径上**：TT 我们看典型条件下的功能频点，SSG 决定这颗芯片的最低保证频率——车规要保证最差片最差温度下还能跑，所以 datasheet 上的频率下限是 SSG 说的算。反过来 FF corner 决定 hold 的最差情况，频率上限主要由 setup 在 SSG 收敛决定。 | 加分：主动说出"频率差和 cell delay 恶化比例一致"这个因果——面试官提示数字就是等你把这个关系讲出来。
5. 哪个功能模块，是干什么用的 | 三个 block 的功能定位都不一样。**CPU 子系统**：跑主程序和实时任务，两个核加二级缓存，是整颗芯片的主控；它带 power gating，闲时整个关掉。**外设互联 block**：SPI、I2C、UART 这些总线接口和总线矩阵，负责 CPU 和外设之间的数据搬运，纯逻辑、macro 少，但寄存器和路径数量多。**模拟接口数字部分**：ADC/DAC 的数据通道和配置接口，紧挨着模拟模块，重点在隔离和 guard ring。**面试时讲模块要"功能 + 规模 + 难点"一起讲**——比如 CPU 子系统的难点是 power gating 的实现，模拟接口的难点是隔离，这样面试官知道你不光知道它是什么、还知道它难在哪。 | 追问"你最难的是哪个"：按真实感受答并给理由，答 CPU 子系统可以自然引回 power gating 的实现细节。
?6. 有用 PPNN cell 吗 | 这个缩写各家叫法不一样，我先跟您对一下口径——您指的是不是库里那种特殊 flavor 的 cell，比如带 deep n well 或 guard ring 的变体？**如果按这个理解**：纯逻辑 block 我们不用，标准 rows 加多 VT 混用（HVT/RVT/ULVT）就够；**用特殊 cell 的是模拟接口那个 block**——挨着模拟的部分用了 DNW（深 N 阱）的 cell 和带 guard ring 的结构，把数字噪声和模拟隔开。**如果您指的是别的**，比如某种 rail 结构特殊的 cell，麻烦您再说明一下，我按具体的东西来答。 | 这题的真正考点是"遇到不认识的缩写怎么应对"：当场确认口径再答，比不懂硬编专业十倍——真实面试里这是加分行为，不是扣分。
?7. CTS 做短，为什么要做短 | 时钟树做短（latency 压低）有四条硬理由。**第一是 variation**：clock net 越长、buffer 越多，OCV/POCV 的累积偏差越大——树的 delay 长，同样的 variation 比例算下来绝对值就大，hold 和 setup 的不确定性都被放大；做短等于把 variation 的基数压小。**第二是功耗**：时钟树是全芯片翻转率最高的网络，buffer 少一级、线短一截，时钟功耗直接降，大核里时钟树能占动态功耗三成以上。**第三是 duty 和 transition**：长链上的占空比失真和沿变缓是累积的，做短波形质量好。**第四是抗耦合**：长 clock 绕线被 aggressor 打的概率高，短了 SI 风险小。所以 H-tree/spine 这类手工树的本质就是"用可控的结构把 latency 做短做均衡"，而不是让工具层层叠 buffer。 | 加分：把"做短"和"手工树"串起来——面试官问这题八成是往 H-tree 方向引。
:::

## 第五轮 · 多工艺节点与 H-tree 深挖（题 1~20）

> 这一轮 20 题火力集中在**H-tree 的实现细节**、**多电压域**和 **7nm 的工艺特性**，明显是想验证"你是真做过先进工艺还是只跑过脚本"。答案里的节点口径：28nm 消费类（前公司）、40nm 车规（现公司）、12nm/7nm 参与。

:::interview 第五轮 · H-tree 的归属与实现（题 1~7）
1. H-tree 是你做的还是 flow 里做的 | 分两层：**手工 spine 部分是我做的**——拓扑层级、每级的 buffer 选型、NDR rule、位置规划都是我定，在 Innovus 里用 ccopt 的 spine 结构落地，主干绕线手工指定；**叶子层是 flow 自动长的**——spine 到各个 sink 的最后一级交给工具 balance，我只给它 target 和 buffer 池。全自动化做不出我们要的 latency 和平衡精度，全手工又没有效率，所以是"手工定骨架、自动填叶子"的混合流程。 | 追问"手工到什么颗粒度"：答每级的 buffer cell、位置、走线层和 rule，叶子层的自动参数也是我配的。
2. 你们 28nm 的都上 Htree 了吗 | 没有。28nm 那些消费类 block 频率不高、sink 数量也有限，**全自动 CTS 就够用了**——工具默认流程长出来的树 skew 和 latency 都在目标内，没必要手工做树。上手工 H-tree 的判断标准我一直用两条：**频率高**（GHz 级）、**sink 密集且分布均匀**（大核、集群）。28nm 项目里只有一颗 CPU cluster 用过简化版 spine，其余都是自动树。手工树是有成本的——人力、维护、每次 ECO 都要小心——不值得就不上。 | 这题考的是工程判断而不是炫技：能说清"什么时候不用"比"什么时候用"更显得真做过。
3. 你的 block 是什么，是 ARM 的 CPU 吗 | 分项目说：**40nm 车规**项目我负责的 CPU 子系统是 MCU 核，两个核加二级缓存，跑实时控制任务；**12nm/7nm** 那些大 block 是 ARM 集群——A 系列的多核加共享 L3，频率 GHz 级，那才是手工 H-tree 的主战场。所以被问"是 ARM 的 CPU 吗"，我的回答是：参与过的先进工艺大 block 是 ARM 集群，自己主责的 40nm 是 MCU 核——两层都真做过，只是角色不同。 | 口径提示：前两轮面试说的"两个核"是 40nm MCU，这里补 ARM 集群是 12nm/7nm 的经历，不冲突。
?4. 你 12nm 和 7nm 的都是单点做 Htree 吗 | 是单 root 的结构——时钟从**一个入口单点进入 block**，然后两级 spine 分发下去。这么做的好处是 latency 可控、树的对称性最好做；代价是 root 是单点，root buffer 挂了全树失效，所以**安全相关的 block 会做 clock 冗余**——双 root 或者 root 后第一级做冗余备份，监控电路比较两路。我们 12nm 项目是单 root 两级 spine；7nm 那个 block 因为是安全岛设计，第一级做了冗余。单点还是冗余，本质是可靠性预算和成本的取舍。 | 加分：冗余结构的实现成本——两套树要 balance 到一致，监控比较器会吃一点 latency。
?5. 你的 Htree 具体是怎么做的，怎么满足时序要求的 | 我按步骤讲。**第一步定拓扑**：按 die 尺寸和 sink 分布定层级，两级 H 加一级叶子，主干沿模块中轴对称展开。**第二步定每级的驱动和线**：buffer 驱动强度逐级递增，主干走线用 NDR——双倍宽度加两侧屏蔽（2W2S），抗耦合也压电阻。**第三步配平**：每个分支的 delay 按级配平，靠 buffer 尺寸和分支长度控制，旋转对称保证 PVT 变化时各分支一起漂、skew 不拉开。**第四步验证闭环**：report_clock_tree 看 skew/latency，抽取寄生后跑 OCV 下的时序——clock uncertainty 用真实提取的 tree 数据而不是拍脑袋的数；SI 和 duty 也单独查。**满足时序的关键**其实就三条：结构对称（variation 一起漂）、NDR 压 variation 和耦合、latency 短（把 uncertainty 基数压小）。 | 这题是 H-tree 系列的核心题，四步+三条关键原因，结构讲清楚就是高分答案。
6. Htree 是顶层切给你的还是你自己做的 | 分两种合作模式，我都经历过。**一种是 top 只给接口**：clock entry 的位置、进 block 的 latency 预算、leaf 的 latency 目标，树在 block 内完全由我做——40nm 和 12nm 项目是这样。**另一种是 top 把一级 spine 都做好了切下来**：top 层的全局 clock spine 分发到各 block 的 root，我拿到的是已经平衡好的一级分支，我的工作变成 block 内的二级树和叶子 balance——7nm 项目是这样，因为 top 的全局时钟架构由 clock 架构师统一管。**不管哪种模式，边界都是用数字对齐的**：交接点的 latency、transition、skew 要书面确认，不然 block 内做得再好也白搭。 | 这题考协作边界意识：能说清"谁做什么、交接点对什么数字"就够。
7. 在 block 里面 Htree 是怎么长的 | 生长过程我拆开讲：**root buffer 在时钟入口附近**，第一级 H 主干从入口向模块中轴走——用 NDR、双倍宽度，走到中点分叉；**分叉点插一级 buffer**，驱动往下翻倍；第二级 H 沿两个半区再分，**每个叶子分支的末端是一组 leaf buffer cluster**，靠近各自负责的 sink 区域；最后从 cluster 到每个 sink 是工具 balance 的短分支。**"长"的关键控制点**有三个：每级的 delay 要配平（大驱动配长线、小驱动配短线）、分支的物理对称（对称轴两侧镜像）、leaf cluster 的分布要和 sink 密度匹配——sink 稀的地方 cluster 间距放大。整棵树的深度和每级 delay 在开工前就有预算表，长完对照验证。 | 加分：预算表这个细节——开工前每级 delay、每级 buffer 数量有预估，长完对照，偏差大就重调拓扑。
:::

:::interview 第五轮 · 多电压域与 7nm 实现（题 8~14）
?8. 你们是多电压域的，Htree 不需要特殊处理吗 | 需要，而且有三条特殊处理。**第一是 buffer 的归属**：clock buffer 不能跨电压域供电——跨域的那段 clock 路径上，域内那截 buffer 必须用所在域的电源，低压域里的 clock buffer 慢，**低压域那段的 delay 要单独算**，不能拿常压的数硬套。**第二是 AON clock buffer**：关断域睡着的时候如果还有时钟要活（比如唤醒逻辑的时钟），这段树要用常开电源的 clock buffer——专门的一类 AON cell，我们在 AON 域和跨关断域的时钟路径上用的都是它。**第三是分组 balance**：CTS 的时候按电压域分组 balance，跨域路径的交接点 latency 由边界 buffer 对齐——高压到低压的方向要注意低压侧的驱动变弱。另外跨域 clock 走线不经过 power switch 的 virtual rail，这点在 PG 规划时就避开了。 | 这题是多电压域 + 时钟树的交叉题，答出"buffer 归属 + AON clock buffer + 分组 balance"三点就完整。
?9. 多电压域实现过程中，floorplan 阶段有没有你自己的难点，怎么解决的 | 有三个印象深的坑。**第一是 AO（isolation/level shifter）cell 的摆放**：它们必须待在常开域里，但信号在关断域边界——一开始 AO 聚在边界线上把布线通道堵死了。**解法**是跟低功耗团队商量把 AO 的放置从"贴边"改成"边界带状区预留通道"，AO 在带内分散，通道给绕线留出来。**第二是 AON 通道**：关断域中间有必须常开的信号线穿过（时钟、复位、唤醒），这些线上的 buffer 全得是 AON cell，而且要提前在 floorplan 里留 AON 走线通道——后期补非常痛苦。**第三是 voltage area 的物理边界**：两个域的 well 要拉开间距，边界一圈的 placement blockage 和 guard 结构会吃掉一圈面积，利用率估算要把这块提前扣掉。**总结一句：多电压域的 floorplan 是 UPF 和物理一起定的——先拿 UPF 把域和 AO 策略对齐，再画边界，别先画了再改。** | 加分：报一个真实的返工案例——比如 AO 摆放返过一次工，后来固化成 flow 里的检查项。
?10. 你们有 power switch cell 吗，power switch 怎么连的、线怎么串的 | 有。7nm 和 40nm 项目都用了，结构一样：**footer 型 switch**——串在地路径上，关断时把虚拟地断开。**连接方式三层**：电源侧，switch 的输入接常开的电源轨（real rail），输出汇到关断域自己的 virtual rail，virtual rail 再接关断域的 stripe；**控制侧**，sleep 使能从常开域的 power controller 出来，按分级唤醒的顺序**串成一条链**——每一级 switch 打开产生 acknowledge，ack 汇回 controller，确认这一级稳了再放下一级，这样唤醒瞬间的 rush current 才不会超标；**信号侧**，关断域对外信号全过 isolation cell。switch 的密度和分布按 rush current 和 IR 目标算，Innovus 的 power planning 生成摆放和连接，最后 LVS 验证。 | 这题和第三轮的 switch 题是同一套口径，数字要前后一致：footer、分级唤醒、ack 链。
11. 你有对比过车规实现里比较棘手的问题吗，需要你来处理的 | 有三个最棘手。**第一是 aging 进 hold 签核**：BTI 让 cell 随时间变慢，clock 和 data path 慢的比例不同，hold margin 要按寿命折算——我们用库的 aging 模型单独跑一轮 hold check，margin 比消费类多留一截。**第二是 corner 翻倍后的跑批压力**：车规 corner 组合是消费类的两倍，跑一轮全签核的机器时间翻倍，我把 corner 跑批脚本改成并行分发加断点续跑，把一轮时间压下来一半。**第三是安全机制对时序的干扰**：clock 监控、冗余比较器这些安全逻辑插进来，本身就在关键时钟路径上，balance 和 ECO 都要绕着它们小心处理。 | 这题要"棘手点 + 我怎么处理"成对出现，只报问题不报解法等于没答。
12. 你碰到这些问题当时怎么解的 | 逐个说解法。**Aging**：拉着库团队要了 aging 模型，签核脚本里加了一轮"aged corner"的 hold 分析，margin 的数值有模型支撑而不是拍脑袋；跟 leader 对齐后写进了签核标准。**跑批压力**：写了个简单的分发脚本——corner 列表拆给多台机器并行，单机失败自动重跑并只补失败项，一轮全签核从原来的跑一宿压到半天内。**安全逻辑的时序**：把监控和冗余比较器当成"准关键路径"提前纳入 CTS 的 balance 范围，不在收尾阶段才发现它们 skew 拉开；ECO 的时候这些路径标成高优先级不动。**我的习惯是把每个坑变成 flow 里的一条检查项**，坑只踩一次。 | 加分：三个解法都是"工具+流程"双管齐下，最后一句"坑只踩一次"是很好的收口。
13. 你说的是 SI 比较严重吗 | 对，我刚才提到时钟树做短的理由之一就是 SI。展开讲：先进工艺下线更细、间距更密，耦合电容占比高，**clock 作为全芯片翻转最快的网络，既是最容易被打的 victim，也是最强的 aggressor**——它一翻转，旁边的数据线全被它影响。所以我们的处理：clock 主干全线 NDR（双宽加屏蔽），时钟附近的敏感数据线加 spacing 或 shield，关键长线做 crosstalk 分析——先估 delta delay，超标的修：加 spacing、改层、或换路径。7nm 比 12nm 更明显，高层的线间距大一些反而好，底层最挤的地方最危险。 | 加分：SI 修复的三板斧——spacing、shield、re-route，按成本从低到高试。
14. 有没有遇到过 congestion 比较难解的 | 有一个印象最深的案例：7nm 那个 block 里，**两个大 macro 之间的过道**要同时容纳跨域信号、AON 通道和普通逻辑绕线——三股流量挤一个窄道，global route 的 overflow 一直压不下去。单靠 padding 不够，我的解法是组合拳：**第一**把 AON 通道从这条过道里挪出去，绕外圈走——多绕一点但资源分离了；**第二**macro 之间的距离让了一轨，同时把两颗 macro 的 pin 侧对调了一颗——pin 面对着通道的 macro 挪到背对；**第三**对这条过道里必须穿过的信号做了 layer assignment 约束，强制部分流量走高层。三轮下来 overflow 清零。**教训是：congestion 难解时单招没用，要"改流量分配 + 挪资源"两条腿一起走。** | 加分：能讲出"挪 macro 朝向"这种具体动作，面试官立刻知道你真调过。
:::

:::interview 第五轮 · 低功耗检查与 7nm 专项（题 15~20）
15. 你们要跑 CLP 或者 CVLP 吗 | 跑。CLP（Cadence 的 low-power check）是我们的标准检查项——UPF 和 netlist 的一致性验证，签核前必过。它抓的问题很具体：**跨域信号漏了 isolation**、switch 的连接和 UPF 描述对不上、常开域和关断域的电源连接错误、retention/isolation cell 的控制信号没接对。CVLP（低功耗 formality 类的一致性检查）在逻辑等价性确认时一起跑，确认低功耗结构插入后逻辑没被破坏。**我的参与方式**：CLP 报告里物理实现相关的违例（连接类、放置类）由我修，策略类的（要不要加 clamp）跟低功耗团队一起定。流程上 CLP 是 ECO 后每轮必跑的回归项，不是最后才跑一次。 | 加分：报一个 CLP 抓出来的真实问题——比如某根跨域信号漏 clamp，是静态检查抓的而不是仿真。
16. 有没有摆过 floorplan 吗 | 摆过，而且是全流程。**block 内的 floorplan 完全是我做的**：outline 内的 utilization 定档、macro 摆放（包括和时序/拥塞的多轮迭代）、PG 结构、pin 的对齐，都是我的活；这个口径和前面说的一致——top 切外形给我，里面我自己排。**top 层我参与过初版迭代**：12nm/7nm 项目做 top floorplan 评审的时候，我以 block owner 的身份提反馈——比如我的 block 边界哪里需要留通道、AO cell 的区域怎么划。所以准确说法是：block 级全责，top 级参与。 | 加分：floorplan 多轮迭代的判断依据——第一版看利用率，第二版看 global route 的 congestion 预估，第三版看 place 后的 QoR。
?17. 7nm floorplan 有什么特别的要求 | 和成熟工艺比，7nm 的 floorplan 要多考虑四件事。**第一是 density 规则**：FinFET 有器件密度上限和最小间距的要求，placement 和 PG 规划都要在规则内做，local density check 是新增的检查项。**第二是 cell row 的规格**：row 高度、tap/keeper 的密度要求是库定死的，floorplan 时 row 结构和 NDR track 要按库规范排。**第三是 congestion 前置**：7nm 走线资源相对紧张，M0 到 M2 大量被 PG 和短连线吃掉，**拥塞问题在 floorplan 阶段就要预估**——Stripe 占多少层、macro 间距留多少，不能像成熟工艺那样 place 后再修。**第四是 IR/EM 敏感**：电压余量小（0.7V 上下），电流密度规则严，PG 网格要比 40nm 密得多，动态 IR 在 floorplan 阶段就要预分析。一句话：**7nm 的 floorplan 是"算出来的"，不是"画出来的"**。 | 加分：能对比 40nm 和 7nm 各一个数字——比如 utilization 从 65% 降到 55% 这个量级的变化和原因。
?18. 7nm 的 stdcell 是 H300 还是 H240 | 两种都有，**按区域混用**。H240 是矮行，密度高——用在面积敏感、时序不紧的大片逻辑区，这是主体；H300 行高更大，能放更强的驱动和更复杂的 cell——用在时序关键区和高扇出的汇聚点。我们的做法是**分区域定 row**：把 block 按时序压力分区，关键区划成 H300 的 row 区，其余 H240；两种 row 的交界要按库规则过渡（tap 和 rail 的衔接有专门 cell）。**选型的依据**是"密度换时序"——H240 省 15% 左右的面积，但同样的功能 cell 驱动弱一档，关键路径上省面积会直接付时序代价。 | 这题是先进工艺的常识题，答"分区域混用 + 密度换时序的逻辑"就到位；只答一种反而说明没细看过 floorplan。
19. PG 有特殊处理吗 | 有，7nm 的 PG 比 40nm 严格一档。**网格更密**：电压余量小，IR 预算紧，stripe 层数和密度都比成熟工艺上一档，M0/M1 的 rail 结构也是库规范定死的。**EM 规则更严**：电流密度上限收紧，尤其车规温度下，EM 分析要按高温 corner 复核——PG 每段线的电流都要过规则。**动态 IR 必须做**：静态 IR 过了不代表动态没事，唤醒瞬间和功能高峰的 IR 尖峰要单独仿真。**宏块单独处理**：大 macro 的 PG 网格自己搭，和标准单元轨的衔接、macro pin 的 IR 都单独验证。另外 7nm 的 PG 和 density 规则纠缠——stripe 也要过 local density 检查，加宽了反而会违规。 | 加分：动态 IR 的两种场景——功能高峰（VCD 驱动）和 power gating 唤醒瞬间，两个都要看。
20. 7nm 有碰到过 base DRC 的错吗 | 碰到过，印象深的有三类。**第一类是 min area / end-of-line**：短线的最小面积和端点规则，绕线工具偶尔漏，route 后的 pre-DRC 抓出来重新修。**第二类是 spacing/enclosure**：via 的 enclosure 和相邻间距——cell 和 cell 靠太近、或者 PG stripe 和 signal 线挤的时候报，解法是 placement 上拉开或改层。**第三类最麻烦——cell 内部的 DRC**：库 cell 在特殊上下文里（比如两个不同 row 高度的交界、特殊 tap 组合）会触发出错，这不是我的布线能修的，**要提给库团队或者查 foundry 的 errata**——我们碰到过一个 row 交界处的组合问题，确认是库的已知问题，按 foundry 给的 workaround 处理。**我的流程习惯**：route 后先跑工具内置的 DRC 预检（incremental），别等 Calibre 全量跑完才暴露；base DRC 的错分清"我能修的"和"要报给上游的"两类，别在错的层面死磕。 | 加分：分清"placement/route 能修的 DRC"和"库/规则层面要上报的 DRC"，这个边界意识很加分。
:::

## 面试官视角的提醒

> 1. **数字是信任的货币**：面积、利用率、WNS、pin 数、skew 目标，答得出具体数字，面试官才信你真做过；答"大概""忘了"，再好的话术也白搭。
> 2. **结论先行，再展开**：每个回答第一句先给结论（几个 block、什么原因、怎么修的），然后按层展开，最后收一个口。想到哪说到哪是最大的减分项。
> 3. **边界要诚实**：block 是你做的就说 block，top 集成是参与就说参与。面试官交叉验证一两个细节，对不上整场就崩了。
> 4. **每道题都准备一个真实案例**：最后那道"你对哪块比较熟"，本质是让你讲一个完整的收敛故事——发现、归因、修法、验证，四个环节都齐才算好答案。
