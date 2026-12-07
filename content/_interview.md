---
id: _interview
title: 面试实战题库
en: Interview Bank
tags: [面试, 求职]
summary: 十四轮真实 PR 后端面试加立芯专场，共 218 道真题与参考答案：项目概况、ICC2 与脚本、电源与签核、低功耗与 UPF、时钟树与 H-tree、多工艺节点（28/40/12/7/4nm）、时序收敛与 IR drop、7nm 冲频、PV/PA/StarRC、求职与薪资，按面试官追问逻辑组织，口语化可直接作答。
---

## 怎么用这份题库

> 这是九轮真实的 PR（物理设计）工程师面试记录，共 98 题。每题给出**参考答案**（口语化、按真实面试的节奏说）和**追问 / 加分点**（面试官大概率会往下挖的方向）。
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
| ICC2 经历 | 32nm 一个项目完整跑过 ICC2 全流程（练手）；正式流片项目主力 Innovus，命令体系相通 |
| 频率口径 | 40nm 车规 CPU 160MHz；7nm cluster TT 2GHz / SSG 1.7~1.8G；最低信号绕线层 M2（M0/M1 归 PG 和 pin access） |
| 4nm AI 项目 | 三星 4nm AI 算力 SoC（外接甲方项目）：12 层金属，die 数百 mm² 级；团队 4 人（top 集成 / 模拟接口 / 甲方核心模块 tie-in / 我负责 bus 互联子 block）；主时钟 global skew 35ps、sink 约 2.8 万个 |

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

## 第六轮 · Floorplan 与 CTS 门槛（题 1~4）

> 这一轮是基础校验题——面试官在确认你对流程中每一步的"依据"和"判据"是不是真的理解，而不是只会点按钮。

:::interview 第六轮 · 流程依据与判据（题 1~4）
?1. 摆 floorplan 的依据是什么 | 我把依据分两类。**第一类是别人给的输入**：top 切下来的 outline 和边界约束、pin guide、UPF 定的电源域边界、低功耗团队给的 AO cell 区域需求、邻居 block 的接口位置——这些不是我自由发挥的。**第二类是我自己判断的**：利用率定档（布线资源和时序余量的平衡，车规留得宽）、macro 摆放（按数据流走向摆、时序上常交互的逻辑和 macro 靠近、macro 间距按拥塞预估留）、PG 结构（电流估算定宽度和密度）、以及 congestion 预估——place 之前就要拿 global route 预估看热区。**一句话：输入定框架，判断定细节，最后用 place 后的 QoR 验证 floorplan 好不好。** | 加分：报出自己项目的具体依据——比如 CPU 子系统 65% 利用率是怎么权衡出来的。
2. 有没有遇到 congestion 问题，怎么解决的 | 遇到过，处理套路前面说过：先看 congestion map 定位热区——水平还是垂直、哪一层、哪块区域；然后按优先级动手：PG 结构让资源（stripe 宽度间距复查）、cell padding 和 blockage 腾空间、macro 间距和朝向调整、最后是 congestion-driven placement。印象最深的一次是 7nm 项目里两个大 macro 之间的过道，跨域信号、AON 通道、普通绕线三股流量挤一条道——**单招解不掉，最后是"挪流量 + 挪资源"组合拳**：AON 通道绕外圈、一颗 macro 转朝向让 pin 背对通道、强制部分流量走高层，三轮清零。 | 详版案例见第五轮第 14 题，两处口径一致。
?3. 你认为什么情况下可以从 place 进入 CTS | 我的判据是"**结构性问题必须清完**"。具体五条：一是 **QoR 达标**——place 后的 setup 违例收敛在工具 opt 能处理的量级，没有 150ps 这种结构性大坑；二是 **congestion 可接受**——global route 预估的 overflow 低位且没有死区热区；三是 **macro 位置稳定**——不会再大挪，CTS 之后 clock tree 固化，再动 macro 树就废了；四是 **高扇出处理完**——fanout opt / register replicate 收尾；五是 **DFT 和低功耗的放置就位**——scan reorder 完成、AO cell 和 AON 通道确认。**核心逻辑一句话：place 阶段修的是"位置和结构"，CTS 之后时钟固化、修结构的成本翻倍——所以宁可 place 多跑一轮迭代，也不带着结构问题进 CTS。** | 加分：说出"place 迭代到 QoR 拐点"的概念——连续两轮 opt 收益不大就是进 CTS 的信号。
?4. overflow 是什么意思 | overflow 是 **global route 阶段的拥堵度量**：把 die 切成一个个小格子（gcell），每个格子里的绕线需求（要用多少条轨道）超过了这个格子实际可用的轨道容量，超出来的差值就是 overflow——**需求减容量**。它按方向分水平 overflow 和垂直 overflow，按区域汇总成 heat map。**两个关键认识**：一是 overflow 是**预估**，不是错误——global route 还没真绕线，overflow 大意味着到 detail route 时会 detour、挤到别的层甚至 DRC；二是 overflow 不是 0 才能往下走，**看的是收敛趋势**——迭代几轮 opt 后持续下降、剩余集中在可接受区域就行，死区热区（怎么 opt 都下不去的格子）才是真问题。 | 加分：overflow 和 congestion map 的关系——map 是空间分布，overflow 是数字；面试官常追问"overflow 不为零能 route 吗"：能，但要解释为什么收敛趋势健康。
:::

## 第七轮 · 时序收敛与低功耗深挖（题 1~20）

> 这一轮 20 题是全场技术浓度最高的：**setup/hold 互卡、useful skew 的落地细节、IR drop 的轨归属、memory 时序**。"互卡"指 setup 与 hold 相互制约——修一个坏另一个；第 7 题的"latch"按上下文理解为 **launch**（发射端触发器），答案按 launch/capture 展开。

:::interview 第七轮 · 自我介绍与项目（题 1~5）
1. 做一下自我介绍 | 面试官您好，我叫 XX，三年 PR 后端经验，主方向是数字后端物理实现。**经历三段**：入行在 28nm 消费类，跑通了全流程；现在在车规 MCU 项目，40nm，主责三个 block——最大的是 CPU 子系统 1.1mm²，带 power gating 和 DFT，去年 10 月流片，样片功能验证通过；另外参与过 12nm 和 7nm 的大 block——ARM 集群、多电压域、手工 H-tree。**技能上**，Innovus 全流程熟练，PT/Tempus 签核支持、Calibre 物理验证、低功耗实现（power gating 和 UPF 的配合）都有实操；脚本方面 QoR 汇总、corner 跑批、signoff 数据导出都自己维护。**特点**是从 floorplan 到 signoff 数据交付这条链能独立扛下来，遇到结构性问题喜欢拆到因果链最底层再修。请多指教。 | 自我介绍 60~90 秒：经历时间线 + 核心技能 + 一个记忆点，别流水账念简历。
2. 介绍一下项目的难点在哪里 | 我挑最有代表性的一条讲：**power gating 的实现闭环**。难点有三层：架构层——哪些域关、常开域怎么划，要和低功耗团队反复拉齐；实现层——switch 的密度和分级唤醒按 rush current 算，控制链的 ack 顺序错了 IR 尖峰会超标；验证层——唤醒瞬间的动态 IR、CLP 的 isolation 覆盖、带 UPF 的 gate-level 仿真，每一层都要过。**最终结果是**：40nm 车规 block 流片回来，休眠功耗达标、唤醒时序正确。讲这个案例的好处是它横跨 UPF、switch、isolation、IR、仿真五条线，面试官往哪个方向追我都接得住。 | 这题准备好一个"横跨多领域"的完整故事，比报一堆难点更有说服力。
?3. 你的 timing 互卡是相同时钟域互卡，还是低功耗 core 由低到高互卡 | 两种都遇到过，但**印象最深的是低压到高压的路径互卡**。背景：我们的 power gating 方案里，可关断域唤醒后跑在 0.9V，部分接口逻辑在常开域——**低压域出来的路径要过 level shifter 再进高压域**，这段路径两头都是紧的：setup 端 level shifter 加低压 cell 本来就慢，hold 端短路径修 hold 加的 delay 又不能压到高压域的关键路径上——**同一条边界通道上 setup 和 hold 相互卡**。相同域内的互卡也有：短路径和长路径共用触发器对，修 setup 的动作把 hold 修爆。 | 面试官问这题是在确认你有没有真做过多电压域——能讲出"低压 cell 慢 + level shifter 叠加"这个细节就露底了。
?4. 互卡的原因是什么，怎么解决的 | **原因拆开看**：一是**资源冲突**——setup 和 hold 的修复动作落在同一批 cell、同一段通道上，动这边伤那边；二是**clock path 共享**——公共 clock 段既影响 setup 又影响 hold，在它上面动 buffer 两边一起坏；三是**低功耗特有**——level shifter 的固定延迟低压侧本来就紧，AO cell 聚在边界又挤占绕线。**解法按优先级**：第一，**分而治之**——setup 修 data path、hold 优先修短路径本身，绝不简单粗暴全修 clock path；第二，**动 clock 只动独享段**——useful skew 只借给"借得动"的分支，公共段冻结；第三，**物理层配合**——AO cell 分散放置留通道，hold delay cell 靠 capture 端插，控制影响面；第四，每轮改动 setup/hold 两个方向、所有相关 corner 全量复查。 | 这题是工程判断力核心题，答"分而治之 + 双向复查"八个字就是骨架。
5. 多少频率 | 两个项目两个数：**40nm 车规的 CPU 子系统主频 160MHz**——MCU 场景，频率不高但 corner 宽、余量严；**7nm cluster 是 TT 2GHz、SSG 掉到 1.7~1.8G**——这个口径前面第四轮讲过，SSG 的 cell delay 恶化 10% 到 15%，频率等比例掉 200 到 300 兆。回答频率问题要主动带出"哪个 corner 的频率"，单说一个数是不完整的。 | 口径提示：频率数字在多轮面试里必须一致，这题答错前面所有频率相关回答都会被怀疑。
:::

:::interview 第七轮 · 时序收敛与 Useful Skew（题 6~9）
?6. setup 你有什么手段去冲比较高的频率 | 我按"从便宜到贵"的顺序排。**第一层是白捡的**：约束清理——多周期路径、false path 该给的给，别让工具白优化根本不用紧张的路径；**第二层是 cell 级**：VT swap（往 ULVT 换）、sizing、换驱动更强的 cell——每级挣十几皮秒；**第三层是结构级**：插 buffer 重构路径、logic restructure（把慢的布尔结构换快拓扑）、register replicate 拆高扇出；**第四层是 clock 借时间**：useful skew 让 capture 端晚到，白借 setup，这是收敛阶段性价比最高的；**第五层是架构级**：pipeline 重切——一条路径实在收敛不了，跟前端商量加一级寄存器把逻辑劈两拍，这是最贵的但也是最彻底的；**物理层配合**：关键路径走高层低 RC、macro 摆放让 mem2reg 更近。**冲频率的真相是组合拳**——每层吃一点，加起来才是 2GHz。 | 加分：主动说"先便宜后贵"这个顺序观，显示有成本意识。
7. 怎么确定 launch 和 capture 是否可调 | 判断一个 flop 能不能动它的 clock latency，我看四条。**第一查它参与的其它路径**：这个 flop 不管当 launch 还是 capture，它身上挂的所有时序路径都查一遍 worst slack——**每条都是正的，才有动的资格**；动 capture 往后借，它自己当 launch 的路径 setup 变紧，借的量必须小于它所有其它路径的最差余量。**第二看汇聚度**：高扇出的汇聚点 flop 牵一发动全身，动它影响几十条路径，慎重；**第三看 clock 结构**：在 clock gating、mux 下游的，动了下游全变，要整组评估；**第四留 margin**：能借的量取"其它路径最差 slack 减安全余量"，不是拉满。实操里先让工具提议（它知道全局），我再人工审查工具选中的 flop 有没有踩上面四条。 | 注意：面试官说的"latch"按上下文是 launch（发射端），答题时先自然复述成 launch/capture，别纠正面试官。
?8. 有使用 Innovus 自动 useful skew 吗 | 用了，两个层面。**CTS 阶段**：ccopt 里开 useful skew 模式——工具长树的时候就会往时序紧张的方向倾斜，不是完全零偏斜地长；**收敛阶段**：post-CTS 和 post-route 的 optDesign 允许工具动 clock——对违例路径做 skew borrow，我们项目 setup 违例里相当一部分是靠这一步消掉的。**管控上**不是放开不管：设了 skew 允许范围的上限、hold 方向同时盯、关键模块（时钟监控这类安全逻辑）划成不动区。所以准确的描述是：**自动 useful skew 常开，但带着围栏开**。 | 加分：围栏具体是什么——skew 上限、不动区列表、每轮的双向复查。
?9. 工具自动 useful skew 后你再 insert delay，工具会按照谁的值来算 | **按实现后的实际值算，没有"两套账"的问题**。原理要想清楚：useful skew 一旦经过 CTS/opt 落地，clock tree 就是物理事实——buffer 摆在那里、线绕在那里，工具后续算时序用的就是这个网表加寄生（SPEF）里的**真实 latency**，不存在"记住一个理想 borrow 值"再叠加的情况。**insert delay（hold 修复）的动作只落在数据路径上**——加的 delay cell 影响 data path 的 arrival，clock path 一根毫毛都不动，所以两边互不干扰，PT 和 Innovus 算出来的都是同一套实现值。**唯一要小心的例外**：如果 insert delay 的动作碰了 clock path（比如 clock path 上也要插 buffer），那等于改树，之前借的 skew 全要重新评估——所以我们的规矩是 hold 修复默认不碰 clock path，碰了就要整树重验。 | 这题考你对"时序是实现的属性而不是配置的属性"的理解，答出"只有一套实现值"就通了。
:::

:::interview 第七轮 · 低功耗与 IR drop（题 10~15）
?10. 低功耗设计有哪些内容，怎么实现的 | 我按"从综合前到签核"的顺序梳理一套完整的。**第一，clock gating**：综合阶段自动插 ICG 单元，省时钟树的翻转功耗，这是所有设计都有的。**第二，power gating**：就是讲过的那套——power switch（footer）切虚拟轨、常开域保唤醒逻辑、分级唤醒控 rush current，UPF 描述意图、Innovus power planning 落地。**第三，isolation**：关断域的输出在边界钳位，防止断电后的 X 传播进常开域。**第四，multi-voltage**：不同域跑不同电压，交界加 level shifter——我们是同轨 gating 为主，multi-voltage 在 12nm/7nm 项目里用。**第五，retention**：关断时保存关键状态——我们评估过面积代价没上，唤醒重新初始化。**实现链路**：UPF 定义意图 → 综合插 power-aware cell → Innovus 的 power planning 和 CTS（AON buffer 分组）→ 验证靠 CLP 一致性检查加带 UPF 的 gate-level 仿真加唤醒动态 IR。**每一环都是"意图、实现、验证"三件套**。 | 加分：每个技术点都带一句"我们项目用没用、为什么"，全背书式的回答反而假。
?11. Isolation cell 的方向是什么样的，为什么这样加 | **方向是单向的：只加在关断域的输出方向**——信号从可关断域出来进常开域，这一侧必须钳位；反过来，常开域的信号进关断域不需要 isolation，因为驱动方常开、信号永远有效。**为什么加在这一侧**：根本原因是**供电归属**——关断域断电之后，它的输出悬空，如果没有东西钳住，这个 X 会顺着进常开域把功能逻辑打坏；而 isolation cell 自己必须活着才能钳位，**所以它的电源必须来自常开域**，放置上也是在域边界的常开域一侧，紧挨着接收端。**钳位值的选法**：钳到 0 还是 1 看下游需要什么安全状态——我们的配置寄存器接口钳 0（复位态语义），使能类信号钳 0 防误触发。**验证**：CLP 查 isolation 覆盖有没有漏信号，带 UPF 的仿真看钳位行为对不对。 | 这题的得分点在"供电归属决定方向"这个因果链，能画出域边界的信号流向就满分。
?12. Power switch cell 有哪些类型 | 按串的位置分两大类。**Header（高侧开关）**：串在电源轨 VDD 上，用 PMOS 做——关断时把电源断开，虚拟轨输出低压；**Footer（低侧开关）**：串在地轨 VSS 上，用 NMOS 做——关断时把地断开。**两者的取舍**：header 直接断电源，关断更彻底，但 PMOS 的导通电阻做大要更多面积；footer 断地，NMOS 载流能力强、同样 IR 下面积更省，但关断域的电源一直接着，漏电路径要多考虑一点。**我们项目用 footer**——面积和 IR 的权衡更划算，业界两种都常见。**另一个维度的分类**是按唤醒策略：不分级的直开（rush current 大，只适合小域）和分级 daisy-chain（链式唤醒控 di/dt），我们的域都用分级链。还有第三类特殊结构是 always-on switch——部分轨永远通，给 retention 或 AON 供电用。 | 加分：能报出自己项目"为什么选 footer 不选 header"的具体权衡。
?13. IR drop 有什么问题 | IR drop 的本质是**供电网络有电阻，电流一过就压降**，它带来三个层面的问题。**第一是时序**：cell 的实际供电电压降了，速度就慢——局部 IR 大的区域等效于跑在低压 corner 上，**setup 在那里莫名恶化**，而且 IR 大的往往正是电流大、逻辑密的区域，雪上加霜；clock path 上如果两侧 IR 不均，skew 也会被拉偏。**第二是可靠性**：电流密度大的地方 EM 风险高，车规寿命要求下更要命。**第三是功能极限**：压降极端时 memory 和一些敏感电路直接失效。**对 PR 的具体影响**：动态 IR 尖峰（唤醒瞬间、功能高峰）必须单独分析；发现压降热点后的手段是加密压降区域的 mesh、把大电流挪一挪、或者对 switch 输出能力重新评估。 | 加分：把 IR 和时序勾连——"IR 大 5% 相当于局部跑在更差的 corner 上"，面试官就明白你懂原理不是背名词。
?14. IR drop 压降的地方添加的 PG mesh，你是添加 vddaon 还是 vhdd，为什么 | **哪条轨上的问题，就补哪条轨的 mesh**——先判断压降发生在哪一侧。**如果压降在关断域内**（virtual rail 上的压降）：加 **vhdd 的 mesh**——关断域的电流全部从 switch 输出经虚拟轨供给，压降大说明虚拟轨网格电阻偏大或 switch 供不上，加密 vhdd mesh 直接降低电流路径的电阻。**为什么不能用 vddaon 补**：因为两条轨中间隔着 power switch——**电流是从 vddaon 经开关单向流进 vhdd 的，轨与轨之间不能互借**，把 vddaon 加密，省下的是开关上游的压降，下游虚拟轨上的 IR 该差还是差，等于白加。**反过来**，如果压降发生在 AON 域内或者 switch 的输入侧，那才是 vddaon 的事。所以这题的答案不是背"加哪条"，而是**先定位电流路径，再沿着电流路径补电阻最小的那一环**。 | 这题是低功耗 PG 的经典陷阱题，答"先定位电流路径"比背"加 vhdd"高一个段位。
?15. 你们动态 IR drop 是用波形跑的还是翻转率跑的 | **两种都用，分阶段**。**早期粗估用翻转率**：给工具一份 activity file（各 net 的翻转率统计，综合或前一轮项目的数据），跑统计式的动态分析——快、不用等仿真数据，用来在 place 阶段就发现大热点，精度有限但够做方向判断。**签核用真实波形**：功能仿真产出的 VCD/FSDB 喂给 RedHawk 这类工具，按时钟节拍算真实电流——**这是签核口径**，精度高、能定位到具体时刻的尖峰。**第三种特殊场景是 power gating 唤醒**：用开关序列的波形跑唤醒瞬间——这是 rush current 最危险的时刻，功能波形里没有这个场景，要单独生成。**结论：翻转率看方向，波形做签核，唤醒单独补一场**——三场分析的用途不同，缺一不可。 | 加分：说清楚翻转率数据从哪来——没有真实仿真时就用工具默认加项目经验值，先跑一轮看趋势。
:::

:::interview 第七轮 · 布线约束与关键路径管理（题 16~20）
16. 最低绕线层是多少 | 口径：**最低信号绕线层是 M2**。M0 和 M1 被标准单元的 rail（PG）和 pin access 占满——M0 基本是 cell 内部的 rail 和局部连接，M1 主要用于 cell pin 的接入，工具只在极短的局部连接上偶尔用 M1。**主绕线从 M2 起步**，往上按用途分层：普通逻辑 M2 到 M4，时钟主干和关键路径往高层走（M4 到 M6），因为高层厚、宽、RC 好。**分层策略是 congestion 管理的核心**：低层留给短连接和 pin 打线，把高层的资源留给长线和关键路径，同时 PG 的 stripe 按层规划好别跟信号抢。 | 这题考的是你对"每一层都是资源"的理解——顺带把分层用途一起说了就是完整答案。
17. 你的项目做了多长时间 | 按项目口径报：**40nm 车规 block，我作为 owner 从 floorplan 到 signoff 数据交付全程约四到五个月**——中间包含 floorplan 和 placement 的多轮迭代、CTS、route、几轮 ECO 和全 corner 签核；整颗芯片从前端到 tapeout 一年以上，我只参与我的环节。**7nm 那个 block 我参与了半年多**，负责物理实现的一部分和 corner 支持。**报时间要和职责绑定**：光说"做了半年"没信息量，"一个 block 四个月从零到 signoff、中间几轮 ECO"才是面试官想听的颗粒度。 | 追问"四个月里各阶段占比"：floorplan 加 place 迭代约四成、CTS route 约三成、ECO 和签核约三成，能报出来就非常真实。
18. 利用率是多少 | 口径：**40nm 车规的 CPU 子系统 65%**——这个数是布线资源、时序余量、车规 corner 翻倍三个因素权衡出来的，不敢贴 70% 以上；**外设互联 0.6mm² 的块 70% 上下**——macro 少、逻辑规整，可以紧一点；**7nm 项目 55% 左右**——FinFET 的 density 规则和 congestion 压力让利用率进一步下调。**回答利用率不能只报一个数**：要带"为什么是这个数"——利用率的本质是在"面积成本"和"收敛难度"之间做买卖，每个项目的成交价不一样。 | 追问"利用率低了面积浪费怎么办"：答跟架构拉锯——留 margin 是为了一次收敛，返工一轮 tapeout 延期的代价远大于这一点面积。
?19. mem2reg 和 reg2mem 的时序是怎么做的 | memory 周边的路径是块里最难缠的一类，我分四步处理。**第一步是约束口径**：mem 的读出和写入时序用库里的 AC 特性（access time、setup/hold 对 clock 的 arc）签核——memory compiler 出的 lib 里都有，先把这些 arc 的口径和前端对齐。**第二步是物理布置**：reg 尽量靠近 mem 的数据 pin 摆——mem 的 access time 已经吃掉一大段预算，再长绕线就爆；mem 周边**提前留 buffer 通道**，因为 mem pin 的 transition 差，进出都要插 buffer 整形。**第三步是分类修**：mem2reg 的 hold 修在 mem 侧数据端（不影响别的路径）、setup 靠 buffer 链和高层走线；reg2mem 关心地址和控制信号的 setup，还有 write enable 的脉宽检查。**第四步是特殊模式**：MBIST 模式的时序单独看——测试时钟下 mem 路径也要过。**一句话：mem 路径的核心思想是"把绕线和 transition 的浪费在物理层提前消灭"。** | 加分：报一个真实数字——mem access time 占掉路径预算的一半，所以物理布置比逻辑优化更关键。
?20. reg2reg critical data timing 单独分组 | 对，关键路径我们一直是**单独分组管理**的。**做法三层**：**第一，PT 里建 path group**——把 reg2reg 的关键路径（数据主路径、高频集群内部）单独成一个 group，set_critical_range 圈住，和 IO 路径、clock path 的报告分开，谁违例一目了然。**第二，ECO 和 CCO 的优先级**：path group 是 ECO 资源分配的依据——critical group 里的违例优先修，useful skew 的借用也优先服务这一组，且只允许在组内评估影响面。**第三，流程协作**：critical path 有明确的 owner 制——每条最差的 path 指定跟进人，周会单独过 critical 报告，ECO 的效果按 group 统计。**这么做的本质**：critical 路径是稀缺资源的竞争者，混在大池子里会被非关键路径的修复动作稀释注意力——**分组就是把"最值钱的时间预算"单独看管起来**。 | 加分：报一个数字——critical group 里最差 path 从多少皮秒修到全绿用了几轮，跟前面的收敛曲线呼应。
:::

## 第八轮 · Tcl 脚本与 Pin（题 1~4）

> 这一轮考的是**脚本手感和 dbGet 的熟练度**——后端面试里脚本题的答案要点是"给出可直接跑的命令 + 说清业务目的"，光背命令不算会。

:::interview 第八轮 · Tcl 脚本与 Pin（题 1~4）
1. 抓 clk 属性的 port | 两条路，看手头有什么数据。**有 SDC 的时候最准**——clock port 的权威定义来自 create_clock，直接反查：`foreach c [all_clocks] { lappend ports [get_ports -of_objects [get_attribute $c sources]] }`，抓出来的就是所有时钟源 port。**没有 SDC 或者要快速过滤的时候用 dbGet**——port 的 `isClock` 属性在 Innovus 里是现成的：`dbGet [dbGet top.terms.isClock == 1 -p].name`，一行抓出全部 clock port。再加一层保险的做法是命名规则兜底——`lsearch -glob [dbGet top.terms.name] *clk*`，有的项目 clock port 命名不齐，三种手段交叉着用最稳。**这个脚本的实际用途**是 clock 相关检查的第一步——抓到 port 才能查它们的 transition、fanout、和 entering 的 clock 结构。 | 加分：能当场说出 dbGet 的过滤写法（`dbGet xxx.attr == 值 -p` 这个模式）说明是天天用的手。
2. 抓取所有 reg 或者所有的 mem | **抓 flop**：Innovus 里 flop 有现成属性——`dbGet [dbGet top.insts.isFlop == 1 -p].name`；PT 里用 `get_cells -hierarchical -filter "is_sequential == true"`。**抓 mem**：mem 是 macro，两种口径——按属性 `dbGet [dbGet top.insts.isMemory == 1 -p].name`，或按 ref_name 模式匹配：`get_cells -hierarchical -filter "ref_name =~ *RAM* || ref_name =~ *MEM*"`——后者更常用，因为 memory compiler 产出的 cell 名字带 RAM/MEM/SRAM 后缀，模式匹配一眼能审计。**这两个脚本的日常用途**：统计 instance 构成（flop 多少、mem 多少）、给 mem 批量加 keepout、给 flop 分类跑 special 处理——都是 floorplan 和 ECO 阶段天天用的底料。 | 加分：提醒 ref_name 匹配要小心误伤——比如名字里带 MEM 的普通 cell，最好和库清单交叉验证。
3. 写脚本都抓取什么 | 我的脚本抓的都是**签核和 review 要用的数**，按用途分四类。**一类是 QoR**：WNS、TNS、违例 path 数、各 corner 的对比——每轮迭代自动汇总成一张表，不用手工翻报告。**二类是物理状态**：utilization、density 分布、DRC 数、congestion overflow、PG 的 IR 结果。**三类是 clock 数据**：各时钟的 skew、latency、sink 数量、transition 超标数——CTS 质量的量化。**四类是构成统计**：flop/mem/ICG/isolation cell 的数量和分布——低功耗检查和面积分析用。**我的原则是"报告自动出、人只做判断"**——所有要 review 的数字都进脚本，每天跑批自动更新，谁来问都是最新数。 | 加分：能说出脚本的输出形态——汇总成 CSV 或表格发团队群，这是真实的日常。
4. 摆 pin 吗 | 摆过，这个口径和前面第三轮一致：block 级的 pin 是我摆的——上层下放 pin guide，我在 block 边界摆，那个 40nm block 大概 800 多个信号 pin。**摆的原则**：时钟 pin 靠时钟入口方向、数据总线按对端位置分组、时序关键的 pin 避免 cross-track、模拟相关靠角上加隔离；先 place_pins 自动摆一轮，再手工调关键的几十个。4nm 那个 bus block 也一样做——数量更大，自动摆完重点手工调 clock 和跨域信号的 pin。 | 与第三轮题 11 口径完全一致——多轮面试问到同一题，答案的数字和原则必须对得上。
:::

## 第九轮 · 三星 4nm AI 算力项目深挖（题 1~5）

> 这一轮围绕一个**外接甲方项目**展开：三星 4nm AI 算力 SoC，12 层金属。项目框架的口径：团队 4 人——一人做 top 集成、一人做模拟接口数字、一人对接甲方核心模块（tie-in），我负责 bus 互联子 block。AI 算力芯片的特点是**数据通路密集、时钟网络庞大、电流大**，这一轮的答案都挂在这三条线上。

:::interview 第九轮 · 项目深挖（题 1~5）
1. 从项目开始详细介绍一下 | 我从头到尾捋一遍。**项目背景**：三星 4nm 的 AI 算力 SoC，外接甲方项目——甲方出架构和核心计算模块，我们做物理实现，12 层金属，die 是数百 mm² 级的大芯片。**团队配置**：我们 4 个人——一人负责 top 集成、一人做模拟接口数字部分、一人对接甲方核心模块的 tie-in（那块是甲方给的，我们做物理对接），**我负责 bus 互联子 block**——AI 模块之间的高速数据通路和总线矩阵，利用率 55% 到 60%，是整个项目里绕线最密集的块之一。**流程**：甲方交付 netlist 和约束 → 我们做 floorplan（top 切 outline）→ place 迭代 → 手工 H-tree 长主时钟 → route → signoff 支持，corner 跑批是全组一起扛的。**我这条线的产出**：block 从零到 signoff 数据交付，中间最费劲的是 congestion 和 clock，后面细说。 | 这题是让你铺背景，两三分钟讲完就停，把深挖的口留给面试官。
2. 你做这个项目中有没有一些重点难点，怎么解决的 | 两个最重。**难点一是 congestion**：bus block 的本质是"全是数据通路"——总线宽、并行度高，绕线需求天然比普通逻辑大，place 阶段 global route 预估的 overflow 一大片。**解法是提前干预**：floorplan 时就按数据流方向定 macro 和通道，stripe 让出一部分低层资源，place 里对高扇出总线做 restructure——把"大总线"拆成"多条窄流"分散到不同层，最后 overflow 收敛到趋势健康。**难点二是时钟**：AI 模块 flop 量巨大，clock 网络 sink 几万个，纯自动树 latency 和功耗都不可接受，**上了手工 H-tree**——两级 spine 加叶子自动 balance，这块下面会细讲。**辅助难点是 EM/IR**：AI 算力电流大，PG 网格比常规项目密一档，动态 IR 用真实波形签的。**一句话总结：4nm AI 项目的难点全是"量大"带来的——量大就要提前规划，不能等工具报错。** | 加分：难点的量词要具体——sink 几万、12 层金属、overflow 多少，这些数字是 AI 项目的身份证。
?3. 哪个时钟 skew 小于 40p，有多少 sink 点 | **主时钟——cluster 内部的 core clock，global skew 控制在 40ps 以内，我们做到 35ps 左右；sink 数量约 2.8 万个**。这个时钟是手工 H-tree 的主战场：两级 spine 加叶子自动 balance，为什么要死守 40ps——AI 模块频率高、路径短，skew 占路径预算的比例比低速设计大得多，skew 每 10ps 都是实打实的 setup 余量。**其它时钟的口径**：低速配置时钟的 skew 目标放宽到 60 到 80ps——工具自动树就能达标，没必要为它做手工树；跨时钟域之间的 skew 不做统一要求，按 CDC 约束处理。**这个数字的来源是签核报告**：CTS 报告的 global skew 加上 STA 在 OCV 下的复核，两个数都留档。 | 加分：区分"目标 40ps、做到 35ps"——留了余量的数字比正好卡线的数字可信。
4. 在 STA 中 skew 是多少 | 这个问题问到了两套数字的关系。**CTS 报告的 skew 是树的属性**——global skew 35ps，全树最晚减最早的差。**STA 里看的是路径属性**——每条时序路径的 clock skew 是这条路径两端 flop 的实际到达差，加上 OCV/CRPR 之后各不相同：**关键路径上 setup 方向的有效 skew 大概 20 到 50ps 波动**，有的路径是正 skew（帮 setup）、有的是负 skew（吃 margin）——因为手工树的各分支 latency 天然有差异，加上 PVT 修正，STA 口径下每个 sink 的 clock arrival 都不一样。**为什么两个数都重要**：CTS skew 是"这棵树做得好不好"的验收，STA 的 per-path skew 才是"这条路能不能收敛"的实况——签核时我们看的是后者，前者是质量保证。 | 这题考的是"树属性 vs 路径属性"的理解深度，答出 OCV 后 per-path skew 各不相同就到位。
?5. Htree 是怎么做的 | 4nm 这个块的 H-tree 按老流程走，但有两个新东西。**流程还是四步**：定拓扑——按 sink 分布定两级 spine 加一级叶子；定驱动和线——buffer 逐级加大，主干 NDR（双宽加屏蔽）；配平——旋转对称、分支 delay 按预算表控制；验证——report_clock_tree 加 OCV 下的 STA 复核。**sink 2.8 万个的量级下，叶子层完全靠工具**：spine 的每个叶子分支末梢接一片 sink 区，工具在片区内自动 balance，我们只管片区之间的均匀。**4nm 特有的两个处理**：一是 clock buffer 和绕线的 EM 余量按车规级别评估——AI 芯片常年在高负载下跑，时钟树的 EM 裕量不能按消费类给；二是 clock 的动态功耗大，spine 的深度和 buffer 强度做过功耗/latency 的权衡——多一级 spine latency 略涨，但每级驱动更省功耗。**最终交付的口径**：global skew 35ps、latency 在预算内、duty 和 transition 全部干净。 | 这题是前面第五轮 H-tree 系列的总纲题——答案的骨架一致，新东西只有"EM 按 7nm 车规级评估"和"功耗/latency 权衡"这两点。
:::

## 面试官视角的提醒

> 1. **数字是信任的货币**：面积、利用率、WNS、pin 数、skew 目标，答得出具体数字，面试官才信你真做过；答"大概""忘了"，再好的话术也白搭。
> 2. **结论先行，再展开**：每个回答第一句先给结论（几个 block、什么原因、怎么修的），然后按层展开，最后收一个口。想到哪说到哪是最大的减分项。
> 3. **边界要诚实**：block 是你做的就说 block，top 集成是参与就说参与。面试官交叉验证一两个细节，对不上整场就崩了。
> 4. **每道题都准备一个真实案例**：最后那道"你对哪块比较熟"，本质是让你讲一个完整的收敛故事——发现、归因、修法、验证，四个环节都齐才算好答案。
## 第十轮 · ICC2 与脚本初筛

:::interview 第十轮 · ICC2 与脚本初筛（题 1~9）
人在上海吗 | 在的，我现在就在上海这边，通勤和到岗都方便，不存在异地调动的麻烦。 | 追问到岗时间：答看交接节奏，顺利的话一个月内可以到岗。
知道你是外包吗 | 知道的。我之前就是外包驻场的模式，对这套工作方式很适应：需求跟甲方对齐、流程按甲方的来、报告按甲方的模板交，这些我都配合过，不会有落差。 | 追问在意不在意：答不在意。外包平台能接触到一线大项目，我更看重项目本身和技术积累；如果贵司有转正机会那当然更好。
icc2 和 innovus 哪个更熟悉 | 主力肯定是 Innovus。40nm 车规的三个 block 都是我用 Innovus 从 floorplan 一路跑到 route 的，最熟。ICC2 用 32nm 的一个项目完整练过一遍全流程，命令体系和 Innovus 是同一个思路，就是名字和界面的组织不一样——比如 ICC2 的 create_placement、route_auto 对应 Innovus 的 place_design、route_design，对着记很快。真让我顶 ICC2 的活，一两天就能上手干活。 | 追问两者底层差别：答 ICC2 是统一数据模型 NDM，flat 和 hierarchical 在一个库里，取代了过去 Milkyway + ICT 的组合； Innovus 是 MMMMC 的引擎。对使用者来说操作习惯差别不大，主要是 flow 脚本的写法和部分优化命令的粒度不同。
你用 icc2 做过几个项目 | 一个完整跑下来的项目，32nm 的，从 floorplan、place、CTS、route 一直到交付 signoff 数据。之后正式流片项目主力都是 Innovus，但方法学是相通的：floorplan 怎么摆、congestion 怎么解、hold 怎么收，换工具只是换命令名。 | 追问在 ICC2 里具体做过什么：答 initialize_floorplan、macro 摆放、place 时序收敛、cts、route 后 DRC 清理，都亲手跑过。
icc2 中做 route 什么命令，做 floorplan 用什么命令，做 cts 用什么命令 | floorplan 是 initialize_floorplan，把 die、row 初始化出来，macro 摆放配 create_placement 之前的约束；CTS 是 clock_opt；route 是 route_auto，也可以按阶段 route_auto -stage 分步跑。跟 Innovus 的 floorplan、ccopt_design、route_design 一一对应着记就行。 | 追问 route_batch 和 route_auto 的区别：答 route_batch 是纯布线不做优化，route_auto 带时序驱动的优化，正式跑都走 route_auto。
icc2 中删除 buffer 用什么命令 | 最直接的就是 remove_buffer，可以指定 cell 删，也支持批量：先 get_cells 按参考单元把 buff 和 inv 过滤出来，再交给 remove_buffer。route 之后删要走 ECO 流程，配 route_eco 修线。 | 追问删完连线会不会断：答不会，remove_buffer 会自动把输入端 net 和输出端 net 接回去，不需要手工 disconnect 再 connect，这也是它比手工 disconnect_net 方便的地方。
比如我有 A 点到 B 点，有 buffer 和 inverter，有什么快速的删除方法，怎么写脚本 | 思路是顺着 net 爬，把这条路径上的 buff 和 inv 一网打尽再统一删。Tcl 大概是这样：先用 get_nets 拿到 A、B 之间的 net，再用 get_cells -of_objects 抓出这条 net 上的所有 cell；foreach 遍历，用 ref_name 匹配 BUF 和 INV 两种单元，匹配上的直接 remove_buffer。如果中间隔了好几级，就写个循环从 A 点的 driver 一级一级往 B 点爬，爬到 B 就停。删完 report_timing 看一下这条 path 有没有时序回退，不行就留 buffer 只降驱动强度。 | 追问万一删完 setup 变差：答删 buffer 本身是修 hold 或清冗余的手段，setup 回退就不删，改成 resize 换驱动，删和换要配合着用。
对寄存器不要做 tree | 这类寄存器在 CTS 里设成排除 sink。Innovus 里用 set_ccopt_property 把它们标成 exclude，或者放到单独的 clock group 里不做 balance。典型场景就是 CDC 同步器的前两级 FF——本来就是准稳态采样的，不要求跟主时钟同相，做 tree 反而白白占掉 skew 余量还拖累 latency。 | 追问排除之后这些 sink 的时钟怎么给：答工具会给它们插默认的中继 buffer，或者干脆直接从时钟根引；我们项目里明确挂 exclude，让主干 tree 不背这批负载，报告里单独确认这批 sink 的 latency 不会失控。
Calibre 设置多台机器的命令 | Calibre 走集群就是加 -hier 配合 -hosts 或者 -lsf。比如 calibre -hier -64 -hosts "host1 host2 host3" runset.lvs 这样指定机器列表；如果是 LSF 集群就是 -lsf 加队列参数，让 bsub 去调度。我们项目里集群是 IT 配好的，我主要在 runset 里确认 -hier 开了、线程数给足，大 die 拆块并行跑，最后结果自动合并。 | 追问 -hier 的作用：答层次化检查，先把每个层次内部的违例算完，再合并边界，否则整颗 die 单机串行要跑几十个小时。
:::

## 第十一轮 · 技术一面（OCV / 低功耗 / 时钟）

:::interview 第十一轮 · 技术一面（题 1~15）
自我介绍 | 面试官您好，我叫某某，转行做数字后端四年多。18 年毕业先做了两年软件测试，19 年转 IC 后端，从 28nm 消费类项目入行，现在在现公司主责 40nm 车规 MCU 的三个 block，CPU 子系统、外设互联和模拟接口数字部分，用 Innovus 跑 PR，PT/Tempus 做签核，Calibre 做物理验证，去年十月投片、今年年初样片功能测试通过。之前还参与过 12nm 和 7nm 的 ARM 集群项目，对多电压域和手工 H-tree 都有实操。 | 追问亮点是什么：答强调车规项目从 floorplan 到 signoff 全流程独立负责，以及低功耗模块的 UPF 实现。
aocv、ocv、pocv 的概念你了解吗 | 了解。OCV 是把整个工艺偏差压成同一组 derate，setup 往慢里打、hold 往快里打，整条路径一刀切；AOCV 更细一点，按路径的深度和距离查表，路径越长工具累积的 variation 反而越小，derate 可以收窄，时序余量能释放一些；POCV 最细，用 sigma 把每个单元的延迟建成概率分布，按良率算时序，需要库带 LVF 数据。我们 40nm 项目用基础 OCV，7nm 项目 flow 里开了 AOCV。 | 追问为什么节点越先进越要 AOCV/POCV：答先进节点局部失配占比变大，全局 derate 一刀切会过度悲观，签核余量都吃在悲观里，频率就上不去。
低功耗有了解吗 | 了解，而且实际做过。我负责的 40nm 车规模块里就有模块内 power gating：常开域和可关断域共用 0.9V 电压轨，靠 power switch 切断；跨域信号按 UPF 规则加 isolation；整个低功耗意图用 UPF 描述，Innovus 落地实现。流程上从 UPF 写法、switch 规划、isolation 插入到低功耗验证都是自己做的。 | 追问常见低功耗手段：答按优先级说——clock gating 收动态功耗最有效，然后是电压域和多电压，再往下是 power gating 省 leaks，最后才是接近阈值的极限手段。
UPF 的多域低功耗有了解吗 | 您说的应该是 UPF。了解，我们模块就是多域的：UPF 里定义 power domain 和 supply net，AON 域常开，可关断域挂 switch；domain 之间的信号按规则插 isolation cell，掉电域里需要保状态的寄存器加 retention。UPF 是意图描述，Innovus 读进来做物理实现，vclp 做意图检查。 | 追问 UPF 和实现不一致会怎样：答插错域、漏 isolation，芯片会出 X 态传播，所以要跑 vclp 这类形式化检查兜底。
敞开域和掉电域，信号从哪个域到哪个域必现加 isolation | 从掉电域进常开域是必须加的——掉电域断电后输出是浮空和 X 态，直接灌进常开域会把下游逻辑打乱，所以 off-to-on 必须加 isolation，钳到确定电平。反方向 on-to-off 理论上可以不加，但如果开域噪声会影响关断域里 retention 的状态，或者两个域电压不同，就还要考虑 level shifter；双向交互就 isolation 加 retention 一起上。 | 追问 isolation 控制信号是谁给的：答 power controller，掉电序列里先拉 isolation enable、再断 switch，上电顺序反过来。
floorplan 中 memory 比较多的话你们怎么处理的 | memory 多的时候 floorplan 是成排成组摆的：同方向的 macro 靠在一起，中间留出足够的布线通道，pin 全部朝向通道和标准单元区，不朝 macro 对 macro 的缝里塞；边界上做 shared boundary 共享 halo 减少面积浪费；先跑一次 place 看 congestion map 确认通道够不够，不够就回去调 macro 间距。另外一个经验是 macro 和 die 边之间留出 power mesh 的空间，别把 IR 的路堵死。 | 追问 memory 太多摆不下怎么办：答考虑 macro 分层堆叠、或者跟前端商量换 pin 方向、砍 bank 数量，实在不行申请 die 加大。
place 时候 congestion 比较大，你们怎么处理的 | 先看 congestion map 定性：是全局利用率太高还是局部 macro 缝里堵。全局高就降 utilization、调 density 盒子；局部堵就在 macro 周围加 placement blockage 引流，或者把 pin 太密的方向错开；还有一招是把 congestion driven 的 effort 拉满，让工具优先保布通。解完再跑一次 place 确认 overflow 清零才进 CTS。 | 追问 overflow 一直解不掉怎么办：答那就得回 floorplan 动 macro 了，place 阶段硬磨 overflow 是最亏的，通道不够调工具没用。
innovus 中做 clock-tree 的时候给某个寄存器设置一个 insert delay 的作用是什么，设一个正值代表什么意思，负值代表什么意思 | insert delay 是给指定 sink 设一个插入延迟目标，让工具在这条支路上多插或者少插延迟，把这一路时钟"按"到目标值上。正值就是让这个寄存器的时钟来得更晚一些，工具会往这条支路加延迟；负值就是让它来得更早，工具会在这条支路上减延迟，比如用更短路径或者把旁边支路拉长。典型用法是配合 setup/hold 修边角：某条数据路径差一点点 setup，就把 capture 端的 clock 往后推一点。 | 追问跟 useful skew 的关系：答 insert delay 是手动指定目标的手段，useful skew 是工具自动按时序需求算 skew，两个一起开的时候工具会尊重手工设置的值作为约束。
Useful skew 了解吗 | 了解，而且实际用过。传统的 zero skew 是让所有 sink 时钟同时到，useful skew 是故意让工具做不均匀的 skew：setup 紧的路径把 capture 端时钟推晚、launch 端提前，白赚 setup 余量；hold 紧的路径反过来。Innovus 里就是 ccopt 打开 useful skew，工具按全路径的时序需求自动分配。代价是 skew 变成了时序的一部分，后面 ECO 动了 tree 就要重算，所以签核阶段 tree 要冻结。 | 追问 useful skew 有什么风险：答时钟树各支路延迟差变大，对 OCV 和 crosstalk 更敏感，签核时 clock path 的分析要跟实现时的假设一致。
Stop pin，float pin，ignore pin，through pin 的概念知道吗 | 都知道，这是 CTS 里定义时钟树拓扑的几类点。stop pin 是树的根，clock 从这里接入往下长，比如手工 H-tree 的末端就是 stop pin；float pin 是带权重的 sink，权重决定它被 balance 的力度，适合延迟已经有特殊要求的点；ignore pin 完全不参与 balance，工具当它不存在，比如测试时钟或者假 sink；through pin 是路径穿过但不做 balance 的点，比如 macro 里穿过时钟的路径。 | 追问你们项目里怎么用的：答 H-tree 主干末端设 stop pin，DFT 相关的时钟点设 ignore，普通寄存器全部按默认 balance。
irdrop 跑过吗，用的什么工具，是 redhawk 吗 | 跑过，就是 RedHawk。静态和动态都跑：静态看平均电流下的压降分布，动态带波形或者翻转率看瞬时压降。流程是我出 PR 后的 GDS、PG 连接关系和功耗数据，RedHawk 算 ir map 和 em 报告，我负责按报告改 PG 结构再迭代。 | 追问静态动态区别：答静态用平均功耗，看供电网络的直流压降，决定 mesh 密度够不够；动态看时钟翻转瞬间的电流尖峰，决定要不要加 decap、调 clock latency 防同翻。
irdrop 里面有个 timing win 信息文件 SAP，你们这个文件是什么得到的？有没有配置过文件内容 | SAP 是 RedHawk 吃的时序窗口文件，里面是每个 instance 的翻转时间窗和翻转率，动态分析靠它算瞬时电流。这个文件我们是从 signoff 工具导出来的——PT/Tempus 跑完签核 corner 之后，按 RedHawk 要求的格式 dump 每个 instance 的 timing window 和 activity，flow 里有现成的脚本做转换。文件内容我们配过：窗口粒度、默认翻转率的兜底值、高活动区域的标注，这些直接决定动态 IR 报出来的位置准不准。 | 追问翻转率给错会怎样：答动态 IR 失真，要么虚高要么漏报，所以我们拿仿真活动的 VCD 去校准过一遍。
PT 跑过吗，pt 的 eco 做过吗，通过 pt 修 timing | 都做过。PT 是签核主力，PR 内部收敛之后把网表和 SPEF 导进 PT 做签核分析；修 timing 就是标准的 ECO 闭环——PT 报出违规路径，用脚本按违规类型生成 ECO：hold 插 delay buffer、setup 做 resize 或者插 buffer，ECO 改动回传给 Innovus 做 route_eco 把线接上，再回 PT 复验，循环到清零。 | 追问 ECO 怎么保证改动最小：答只动违规 path 上的 cell，ECO 前后都跑 freeze silicon 检查，防止改动污染已经干净的路径。
PV 的话也跑过的是吧 | 跑过的，Calibre 全套：DRC、LVS、Antenna，都是我交付 GDS 之前自己先跑一遍把错清干净，再交给 top 层做 flat 合并检查。base DRC 大部分是 PR 阶段就该防住的， PV 阶段主要清的是 via 规则、density 这类尾巴。 | 追问 LVS 短路怎么查：答看 LVS 报告的 short 清单，多数是 pin 连接或者 PG 短接，回到版图定位到具体 net 修。
你有什么需要问我的吗 | 会问三个：一是这个岗位接的项目大概什么工艺、什么产品，PR 团队现在几个人、我进来负责哪一块；二是工具链和 flow 是自研还是商用为主，ECO 和 signoff 的分工怎么切；三是团队的成长路径，是不是有机会往低功耗或者签核方向多接触。 | 追问为什么问这些：答既确认岗位跟自己的积累匹配，也表现对团队协作和成长的真实关心，面试官一般都愿意聊。
:::

## 第十二轮 · 7nm 项目面（v3 与冲频）

:::interview 第十二轮 · 7nm 项目面（题 1~18）
你负责的 cpu，sub 还是其他的 | 我负责的是 cluster 里面的子 block，属于 CPU 子系统这一侧——具体的执行单元加局部互连的数字部分，不碰最顶层 top 的集成。上下接口都是 hard macro 交接：我交付 timing 封装好的 block，top 负责把几个 cluster 和外设拼起来。 | 追问 block 多大：答面积百分位在 cluster 里算中等，instance 数量级几十万。
做的是 v3 的 core 吗 | 对，ARM v3 架构的 core，cluster 是 4 核复用加共享缓存那一套，每个 core 的物理实现是复制的，主要差异在局部电源域和频率余量上。 | 追问复用时要不要每核重跑：答物理实现复用同一套数据，但每个核实例化位置的寄生环境不同，signoff 还是按整 cluster flat 分析。
为什么 7nm arm v3 架构的芯片跑不到 2G，我们 12nm 的 V3 都可以跑到 2G，v3 是 arm 最新的架构，你因为你们的 scenarios 选择的太慢，还是 multiple，CS 这些导致太慢 | 这个我们当时专门对过数：TT corner 下 cluster 是收在 2GHz 的，SSG 下掉到 1.7~1.8G，差的两三百兆主要是 corner 余量吃掉的，不是架构跑不动。SSG 慢 corner 下 OCV derate、电压降到最低，关键路径的延迟天生比 TT 差百分之十几，这是工艺物理规律。scenarios 我们没有配错——setup 走 SSG 主 corner，dmsa 并行把所有 scenario 都跑了，MMMC 的 mode/corner 组合也对过表。所以结论是签核 corner 决定了标称频率，TT 能冲 2G、SSG 保证 1.7~1.8G，这是正常落点。 | 追问能不能通过降 derate 把 SSG 拉上 2G：答不能随便降，derate 是签核良率承诺；真要提频只能压关键路径，比如换 ulvt、加 useful skew，而不是放松签核标准。
Arm 的时钟比较简单，一个 fun 一个主 Conner | 对，公版 ARM 的时钟结构本身不复杂：功能时钟一个根，MMMC 上功能 mode 挂主 corner 做分析。我们项目的实际情况是 fun clock 之外还有 scan clock——带 DFT 的话 OCC 会插出 test clock，两棵树分开管：fun 树按 2G 的 skew 目标严格 balance，scan 树要求宽得多，分开设分组就不会互相拖累。 | 追问 scan clock 要不要跟 fun 做 balance：答不做，scan 只要求自己树内 skew 小，跟功能时钟之间是异步关系，签核时按 false path 处理。
那你们超大芯片没有上 Htree 吗 | 上了的。这种规模的 cluster 用工具从时钟根直接长叶子是不现实的——latency 会深到失控，所以主干是手工做的 H-tree：从时钟根用对称结构铺到每个 cluster 入口，入口作为 stop pin，叶子层再交给工具自动长。这样主干的 latency 和 skew 是手工保证的，工具只需要管叶子那一层的小范围 balance。 | 追问 H-tree 主干用什么层绕：答用最高几层金属做对称结构，阻值低、不受下层 congestion 影响，还专门给 clock 主干开了 NDR 双倍宽度加间距。
那你在做 CTS 这块的时候你的策略是什么 | 分层做。第一层手工：H-tree 主干自己铺，对称性手工保证，末端定 stop pin。第二层工具：ccopt 接管叶子层，sink 按 latency 分组，skew 目标主干层 30ps 以内、叶子层 40ps 以内。第三层收尾：cts 完成后查 global skew 报告和 latency 分布，超标的 sink 用 insert delay 或者手工挪中继 buffer 调平，最后把 tree 冻结，后面 ECO 只做叶子级微调不动主干。 | 追问为什么要冻结 tree：答主干一动，所有签核时序全部作废重来，ECO 阶段 tree 只能微调叶子。
你现在不是有多个 clock 吗，一个 fun clock 一个 scan clock，就是你写的一个 soc clock 和 scan clock，你这两个 clock tree 的策略是什么 | 两棵树完全分开做。fun clock 是主树，手工 H-tree 加叶子 balance，skew 卡 40ps；scan clock 是 DFT 插进去的，结构简单、负载也是全寄存器，但它的 skew 要求宽得多，而且只在 test mode 走，所以单独一棵树，分组独立 balance，不做两棵树之间的时序交互分析，fun 和 scan 之间按异步处理。OCC 控制两个时钟的切换，切换点周围的逻辑在 test mode 下单独签核。 | 追问两棵树会不会互相干扰：答物理上共用部分中继单元区域，布线上尽量分开层次，crosstalk 分析里把 scan 模式单独列一个 scenario。
7nm 你有碰到过难的 DRC 吗，base DRC 遇到吗 | 遇到过。7nm 的 base DRC 规则比成熟工艺细得多，印象深的几类：一个是 via 排布规则，不同层的 via 阵列有最小数量和间距组合要求，工具自动插的 via 经常踩线；一个是 min area 和 min step，短小的 stub 线经常报；还有 density，M1 以下局部密度窗检查很严。做法是 route 阶段就把 DRC 检查开着增量跑，别攒到最后，尾巴会小很多。 | 追问最难清的一个：答一条 macro pin 区域附近的 spacing 违例，是 pin access 和 spacing 规则打架，最后靠调 pin access 点的布线层组合解掉。
7nm 和 12nm 宽长比是有特别要求的，你们是怎么规避的 | 7nm 的标准单元行高是工艺库定死的，H300 和 H240 两种行高，cell 只能落在固定 site 上，所以布图的时候所有可布线区都按行高对齐来规划，macro 摆放要检查旋转 90 度之后跟行的兼容性。宽长比的问题主要出在 macro 和单元区的衔接：macro 高度跟 cell 行高不成倍数的时候边界会出死区，我们规避的办法是 macro 按行高的倍数对齐、检查每个 boundary 的 gap，让 filler 和 decap 能填进去。 | 追问不对齐会怎样：答边界出窄条，filler 插不进去，直接报 coverage 和 endcap 规则违例，返工成本很高。
你 timing 收敛使用 pt 修的还是 Tempus 修的 | 签核收敛用 PT 和 Tempus 都有：项目主力是 PT 做签核分析和 ECO 迭代，Tempus 做交叉验证和 MMMM 场景的补漏。PR 内部阶段就是 Innovus 自己的引擎先收敛，收敛完导出去走签核工具。修的时候 PT 报违规、出 ECO，Innovus route_eco 接线，循环闭环。 | 追问两工具结果差多少：答正常在小几十 ps 内一致，差异主要来自寄生提取和 OCV 实现的细节，我们要求签核以 PT 为准。
你 hold signoff 哪些 corner 吗，setup signoff 哪些 corner | setup 走慢 corner：SSG 低电压、低温为主，再配一个高温慢压的组合防温度反转；hold 走快 corner：FF 高电压，高温低温都要看，快 corner 温度反转也要防。我们项目 setup 主签 SSG 0.72V 低温，hold 主签 FF 0.88V 高温加低温两个，scan hold 单独在 test mode 下跑。每个 scenario 都是 mode 加 corner 的组合，dmsa 并行把所有组合跑全。 | 追问为什么要防温度反转：答先进节点温度升高延迟反而变短的现象存在，只签低温 setup 会漏掉高温的真违例。
手修吗？还是 dmsa 修，哪些 scenarios | ECO 是 dmsa 跑的：所有 scenario 并行分析，工具按 corner 优先级统一给 ECO 建议，避免修好一个 corner 坏另一个。手修只处理两类：跨 corner 打架的路径需要人工权衡，还有 ECO 之后少量死角用手工 insert delay 精修。scenarios 是全覆盖的：功能 mode 挂 setup/hold 各自的 corner，scan mode 单独一组，低功耗的电源切换 mode 也单独列。 | 追问 dmsa 和传统分布式区别：答 dmsa 是一个引擎统一调度多 scenario 的分析和优化，跨 scenario 的一致性由它保证，比手动分脚本跑不容易打架。
Irdrop 用的是什么跑的 | RedHawk。静态和动态都跑，动态用的是带 timing window 的分析——从 signoff 工具导 window 和翻转率进去，抓时钟翻转瞬间的压降尖峰。报告出来之后我按热点改 PG：补 mesh 密度、加 decap、把高活动 block 的 switch 数量调上去。 | 追问为什么不只用静态：答静态看平均，动态才是芯片真实工作时的最坏情况，同翻造成的瞬间压降是掉频的直接元凶。
IR drop 的 sign off 标准是什么 | 我们项目卡的是静态压降不超过供电电压的 3%，动态峰值不超过 5%，em 按工艺库给的电流密度限值，每个 via 和 wire 都要过。这个标准是车规需求拉严的，消费类一般静态 5% 动态 10% 也能接受。报出来超标的区域，先查是 mesh 不够还是 switch 能力不足，分别处理。 | 追问超标但不在时钟路径上要不要管：答也要管，压降会转化为局部单元变慢，签核时序的假设就被打破了，而且 em 是随时间累积的可靠性问题。
Arm 公版的 floorplan 的摆放 | 公版 cluster 的 floorplan 是按数据通路摆的：4 个 core 排成阵列，共享缓存贴着 core 阵列的访存一侧，数据流向决定朝向——缓存的数据口对着 core，配置和中断的口朝 cluster 边界的互联方向。电源开关和电平转换集中在域边界一条带里，方便 UPF 实现。 pin 全部朝向跟 top 的互联方向，避免 top 绕进来。 | 追问为什么要数据流向摆：答关键路径大多在 core 到缓存的数据通路上，摆得顺布线就短，冲频的空间就大。
你上层 CPU 复用你几个次，（几核） | 4 核。cluster 内是 4 个同构 core 加共享缓存，物理实现同一套数据复用 4 份，差异是每个核在 cluster 里的位置不同带来的局部寄生差异，签核的时候按 flat 全 cluster 一起跑。 | 追问复用后每核频率一样吗：答目标频率一样，但离 cluster 入口最远的核时序最紧，余量分配上会往它倾斜。
v3 这个 core 他冲频率的难点在哪里 | 三个难点。第一是数据通路长：core 到共享缓存的访问路径又长又密，是全 cluster 最紧的一批；第二是先进节点寄生狠，7nm 下线电阻占比高，长线必须提前插中继，插多少全靠准；第三是 corner 余量，SSG 下 derate 一压，TT 下的余量直接吃掉一成多。对应的打法就是：数据通路上的 macro 和单元摆得顺、关键路径换 ulvt、clock 上 useful skew 把最紧的 path 拉出来。 | 追问为什么不全用 ulvt：答漏电功耗吃不消，只换关键路径上的单元，非关键的用 svt/hvt 压功耗。
那你能一两个印象深刻的，难冲高频，怎么解决 | 说一个：cluster 到共享缓存的一组数据路径，place 收完还差 80ps 左右，dmsa 报了二十几条。第一轮把路径上单元全部升到 ulvt，收回了小一半；第二轮查物理，发现这组线绕远了一段 macro 边界，把 pin 方向调了、通路理直，又收回一截；最后剩下的十几条用 useful skew 精修，capture 端时钟推晚 30ps，全部收干净。三个手段按"换库、理路、调钟"的顺序用，这是冲频的标准套路。 | 追问 useful skew 用完 tree 会不会被 stamp：答会，所以 these skew 改动要跟 CTS 结果一致，签核时 clock tree 是冻结的，ECO 只在叶子微调。
:::

## 第十三轮 · 背景与薪资面

:::interview 第十三轮 · 背景与薪资面（题 1~20）
你的学历怎么回事 | 本科，非微电子专业。毕业之后工作里发现自己对底层的东西更感兴趣，就下了决心转芯片，报了脱产培训系统学数字设计和后端流程，之后靠项目一步步把经验补起来。学历上不占优势，但后端这个岗位看重的还是实际跑项目的能力，我的项目经历和流片结果可以说明问题。 | 追问会不会学不动先进工艺：答相反，转行的学习曲线已经证明过一次，先进工艺的新规则我能很快吃透。
学的什么专业 | 新闻传播方向的文科专业，跟芯片完全不搭边。转行是从软件测试切入的——测试工作让我熟悉了代码和工具环境，之后系统培训数字后端，再从项目里成长起来。 | 追问文科背景做技术吃亏吗：答底子确实要自己补，但写文档、讲清思路是文科训练给的长处，跟甲方对齐需求时很占便宜。
第一份工作是 18 年做的是吧 | 对，18 年毕业入的第一家公司，做软件测试，干了两年左右，19 年转到 IC 方向。 | 追问两年测试经验有没有用：答有用，自动化思维和脚本能力直接迁移到了后端的 Tcl 工具链上。
润和是外包公司是吧，之前做的是软件测试吗 | 对，润和是外包，我在里面驻场做软件测试，测的是通信类产品的系统软件，主要做功能测试加自动化脚本。 | 追问为什么离开：答转行做芯片，目标明确就趁早换赛道。
测试什么软件和使用什么语言 | 测的是通信设备的系统软件和后台服务，语言上写测试脚本用 Python 和 Java，做过一段自动化框架的维护。 | 追问脚本能力现在还有用吗：答非常有用，后端日常大量 Tcl 脚本自动查数据、批量处理报告，写脚本是我的强项之一。
芯片微电子方面有了解吗 | 转行之前确实不了解，零基础。入行靠两步：培训把数字电路、时序、工艺这些基础补了一遍，之后进项目跟着流程实操——概念是从真项目里长出来的，不是背出来的。现在工艺、器件层面的大概念都能对上，再深的器件物理就坦诚说不是我的专业纵深。 | 追问数字电路基础够不够：答后端岗位吃的是时序和实现经验，数字基础在培训加四年项目里已经补齐了。
培训了多久 | 四个多月脱产，从数字基础、Verilog 一路到 PR 全流程，结业后进的第一家公司继续在做 28nm 项目里实战打磨。 | 追问培训完能直接干活吗：答培训给的是骨架，真正会干活是 28nm 项目里做了大半年之后。
主要用了哪些 EDA 工具 | PR 主力 Innovus，ICC2 完整跑过一个 32nm 项目；签核 PT 和 Tempus 都用过；物理验证 Calibre；功耗和 IR 是 RedHawk；低功耗意图检查用过 vclp。脚本环境是 Tcl 加一点 Python 处理报告。 | 追问最熟哪套：答 Innovus + PT 这条主线，是从 floorplan 到 tapeout 全部亲手跑通的。
说说你的 12nm 的项目 | 12nm 那个是多电压域的大 block，我负责其中一个模块的 place 到 route：floorplan 拿到的是 top 切好的边界，我的活是 macro 摆放优化、place 收敛、CTS 配合 top 的时钟接入、route 清 DRC，最后交 hard macro。这个项目让我第一次完整接触多电压域实现——isolation 和 level shifter 的摆放、跨域时序的处理都在里面练过。 | 追问 12nm 跟 28nm 比最大的变化：答规则数量上一个量级，congestion 和 IR 的敏感度都上来了，flow 里的检查点多了一倍不止。
修 setup 和修 hold 都有哪些方法 | 修 setup 从便宜到贵排：先 resize 换驱动、换 LVT，再看物理——缩短路径、调 macro 或 pin 位置让线走直，再不行用 useful skew 把 capture 端推迟，最后才是架构级的 path 重构，那种就得跟前端商量了。修 hold 相对机械：在 capture 端附近插 delay buffer，插的位置靠近 capture 端防 min pulse 问题和 clock skew 波动，批量修用工具的 hold fix 引擎，剩下死角手工补。 | 追问 setup hold 打架怎么办：答换 corner 看是不是同一条 path 两头都紧，通常发生在跨 corner 组合上，靠 useful skew 和驱动强度的精细调整解，实在打架就要动数据路径本身。
lvt，hvt 有什么优缺点 | LVT 阈值低、速度快，代价是漏电大；HVT 反过来，慢但省电；SVT 居中。用法是按路径分配：关键路径换 LVT 冲频，非关键路径堆 HVT 把漏电压回来，SVT 做默认。我们项目里 clock tree 上的单元统一用一种 VT，保证 skew 在温度电压变化下不散。 | 追问换 VT 对时序签核的影响：答换 VT 是 ECO 常规手段，签核时单元的 VT 版本就是签核对象，ECO 改完必须重新过签核 corner。
讲一下你 7nm 的项目 | 7nm 是 ARM 集群项目，多电压域，我负责 cluster 里一个子 block 的完整实现：从 floorplan 边界接收、macro 优化、place、CTS 到 route 和 DRC 清理。时钟是手工 H-tree 主干加工具长叶，TT corner 冲 2GHz、SSG 保证 1.7~1.8G。低功耗上 cluster 内有电源域划分，跟 UPF 实现配合。这个项目最大的收获是先进节点的规则密度和签核体系——AOCV、dmsa 多场景、动态 IR 都是在这个项目里实跑起来的。 | 追问 7nm 项目交付了什么：答 DRC 干净的 hard macro 加 timing 封装数据，交给 top 做 cluster 集成。
你们模块的利用率是多少，几层金属 | block 利用率在 70~75% 这个档位，留的余量给 congestion 和 IR。金属是 10 层，最底下的 M0、M1 归 PG 和 pin access，信号绕线实际从 M2 用到 M7 上层，M8 以上留给时钟主干和 PG。 | 追问利用率还能再压吗：答压到 80% 以上 congestion 就开始报复性反弹，7nm 这个节点 75% 基本是甜点位。
7nm 和 12nm 有什么区别 | 几个维度：规则密度翻倍还多，DRC 从几十条变几百条；寄生上 7nm 线电阻占比更高，长线必须早插中继；签核上 7nm 必须 AOCV 级别的分析，OCV 一刀切余量给不出来；可靠性上 EM 更敏感，电流密度限值更紧；功耗上 7nm 单位面积晶体管多，动态功耗密度也高，IR 更难控。体感上最大的差别是"每一步的检查都变多、余量都变薄"。 | 追问 flow 上最直观的变化：答 dmsa 这种多场景并行引擎从可选变必需，单线程跑 scenario 组合已经跑不动了。
eco 做过吗 | 做过，timing ECO 和功能 ECO 都有。timing ECO 是主战场：签核工具报违规、生成 ECO、Innovus route_eco 接线、回签核复验，这个循环每颗芯片都要跑好几轮。功能 ECO 参与过改逻辑的小改动，走 spare cell 或者 metal-only 的路子。 | 追问 ECO 最怕什么：答怕改动扩散——动一处连带一堆干净的路径翻车，所以 ECO 粒度要小、每轮复验要全。
DMSA 都会用是吧 | 会，dmsa 是我们现在多 scenario 分析的标配：mode 加 corner 的所有组合在一个引擎里统一调度，并行分析、统一出 ECO，跨 corner 不会打架。从 setup、hold 到 scan 和低功耗 mode 的组合都在 dmsa 里管。 | 追问 dmsa 资源需求大不大：答大，要配机器池，但换来的是 overnight 就能把全部场景跑完，人工只看汇总报告。
现在想来上海工作吗 | 想的。我一直在上海工作生活，家庭也在这边，这次换工作就是想在上海本地找一个能长期做的平台。 | 追问通勤能接受多远：答市区范围都没问题，郊区给班车或者地铁方便也行。
深圳工作两年了是吧 | 这两年是在深圳的项目上驻场，编制和家都在上海，项目节奏过了之后回上海发展是既定安排。 | 追问驻场经历有没有影响：答技术上没影响，反而多接触了不同团队的 flow 风格。
之前软件是在上海是吧 | 对，第一份软件测试的工作在上海，后来转芯片也一直在上海的项目里，中间深圳那段是外派驻场。 | 追问为什么去深圳：答当时的项目机会在那边，考虑到项目含金量就去了。
薪资期望是多少 | 我的期望是综合现在水平的合理涨幅来谈——具体数字希望结合贵司的薪酬结构和这个岗位的级别一起看，我这边弹性是有的，更看重的是项目本身和长期空间。如果一定要给区间，以我四年多的经验和全流程独立负责的能力，希望不低于同岗位中位数。 | 追问具体数字：答报一个当前薪酬加两成的口径，留谈判空间，同时强调能接受结构化沟通。
:::

## 第十四轮 · 技术深挖（memory / PV / PA / STARC）

:::interview 第十四轮 · 技术深挖（题 1~40）
你学的是新闻学为什么做软件测试 | 对，新闻学文科出身。毕业时正好看中了测试岗位对专业限制小、又能进技术行业，就先做了软件测试落地。测试做了两年，发现自己真正想做的是更底层的东西，赶上 IC 行业的转行通道，就系统培训后转了数字后端。 | 追问转行后悔吗：答不后悔，后端的技术纵深和行业确定性都比测试强，转得越早成本越低。
你了解我们的公司吗 | 做过功课的。贵司主业是某某方向的设计服务加自研产品，团队规模和项目节点数在国内属于头部梯队，我看中的一点是能接触到不同工艺节点的量产项目，这对后端工程师是最值钱的成长环境。 | 追问知道我们做什么产品吗：答按公开信息说主营方向，并坦诚具体产品细节以面试官介绍为准。
7nm 是先做的还是后做的 | 后做的。时间线是 28nm 消费类入行，40nm 车规是现在的主线，12nm 在中间参与过，7nm 是最近的先进节点项目。 | 追问为什么节点路线这么跳：答跟项目机会走，每个节点学到的东西不同——28nm 练基本功，12nm 接触多电压，7nm 建立先进节点的完整体系。
7nm 做了几个模块 | cluster 里的子 block 为主，完整实现了一个，另外配合分析过两个相邻模块的跨域问题。 | 追问最大的做了多大：答 instance 数量级在几十万，面积是 cluster 里中等偏上的一个。
你做的最大的是多少，是平方，instance 是多少 | 最大的是 40nm 车规的 CPU 子系统 block，1.1mm² 左右，标准单元加 macro 综合下来 60 万 instance 上下。7nm 的子 block 单看面积小一些，但 instance 密度高一个量级。 | 追问这两个数说明什么：答面试官想确认我对 die 规模有真实手感，数字要一口气报得出来。
做 tree 的方式是什么 | 分层混合。主干手工做 H-tree，从时钟根对称铺到各个 cluster 入口，末端定 stop pin；叶子层交给工具按分组自动 balance。手工管全局的 latency 和对称性，工具管局部的 skew，两层各干各的。 | 追问为什么不全部手工：答叶子层 sink 数以万计，手工不现实；也不全部自动，主干全靠工具的话 latency 失控。
是 Htree 吗 | 主干是，叶子不是。叶子层是工具自动长的普通平衡树，只有主干这一层是严格的 H 型对称结构。 | 追问 H-tree 的好处：答对称结构保证到达各 cluster 入口的延迟天然一致，主干 skew 接近零，把 balance 的难度留给小范围叶子层。
Clock tree 的 port 点是自己定义的还是顶层给的，在什么位置 | 时钟的入口 port 是顶层给的——时钟根从 die 上的 PLL 或者时钟生成模块出来，位置和层次都由 top 定义；我接手之后在自己 block 里定义主干的拓扑和 stop pin 的位置，这些是实现侧自己的决策，但要跟 top 对齐 latency 和接口边界。 | 追问入口位置不合理怎么办：答跟 top 协商，比如时钟根到 block 中心太偏会拉大全局 latency，调整入口或者接受 latency 预算。
做 tree 挪 tree 是怎么挪的 | 两种场景：CTS 之前调拓扑，动的是主干和中继的位置——手工阶段直接改 H-tree 的布局，工具阶段改分组和 latency 目标；CTS 之后修 skew，动的是叶子层的中继 buffer——按 skew 报告找到超标支路，挪或者换中继单元，用 insert delay 精修。 | 追问挪完要检查什么：答 skew 报告加 latency 分布，还要确认挪动没有踩进 congestion 高危区。
什么命令调整 tree | Innovus 里日常用的是 ccopt 系列和手工命令组合：set_ccopt_property 调 sink 属性和分组，insert_delay 给指定 sink 加延迟，ecoPlace 和 ecoRoute 调中继单元的位置和连线，报数据用 report_clock_tree_skew 和 report_timing。 | 追问手工挪 cell 之后要不要重新 route：答要，ecoRoute 只接被改动的 net，局部重绕，不动全局。
在做 7nm 的时候有遇到什么难点吗 | 三类。物理上：规则密度高，macro 边界的 pin access 和 DRC 问题比成熟节点难缠得多；时序上：线电阻占比大，长 path 必须提前规划中继，否则 place 收不住；体系上：签核场景多，dmsa、AOCV 这些先进节点的标配都是在这个项目里建立起来的。最耗时间的是 congestion 和 DRC 的反复，最后靠把检查前置到 place 阶段增量跑解决。 | 追问最大的收获：答建立了一套先进节点的方法学，再换节点就是参数级的适应。
pv 有遇到问题吗 | 有，主要集中在两类：一类是 via 相关的规则，工具自动插的 via 阵列不满足组合要求，route 阶段就要增量清；一类是 density 窗口违例，局部金属密度过密或过疏，靠补 filler 和调绕线分布解决。LVS 出过一次 pin 连接的短，定位到是接口 pin 的命名冲突，改约束后干净。 | 追问 PV 阶段发现的问题说明什么：答说明前面阶段的增量检查没做到位，PV 应该只收尾巴。
PA 有单独跑过吗 | PA 就是物理验证角度的 antenna 检查，跑过的。Calibre 里带 antenna 规则，route 之后增量跑，发现违例就插 antenna diode 或者调整跳层，把栅氧承受的电荷比压回规则内。 | 追问 antenna 什么时候高发：答长线高层走线又直接打在 gate 上的时候，尤其顶层金属绕长距离进寄存器的场景。
用 redhawk 跑过吗，有遇到 ir，em 问题吗 | 跑过，静态动态都跑。IR 遇到过局部热点：高活动区域离供电入口远，压降超标，解法是补 mesh 密度、加宽供电、热点区域加 decap。em 遇到过时钟主干上的电流密度超限，主干用 NDR 加宽加间距之后清掉。 | 追问 IR 和 em 修法上最大的不同：答 IR 靠"多给电"——mesh、switch、decap；em 靠"分流"——加宽、加并联孔、改路径。
怎么解 ir，em 的问题 | IR 分三步：先看热点位置定性——离电源远是网络问题，同翻剧烈是活动问题；网络问题补 mesh 和 switch，活动问题加 decap、错开时钟相位、必要时调 clock latency；改完重跑动态验证闭环。em 按 report 里的电流密度分类：超一点加宽 wire 换大孔，超得多改供电拓扑分流，时钟类 em 大多用 NDR 前置解决。 | 追问 decap 有代价吗：答占面积加漏电，所以只加在热点上，不全铺。
挪过 cell 吗 | 大量挪过。place 收尾阶段的 congestion 微调、hold 修复时给 delay buffer 腾位置、ECO 插入的 cell 落位，都是挪 cell 的场景。Innovus 里 ecoPlace 做局部挪动，挪完 ecoRoute 补线，前后都要跑增量检查。 | 追问乱挪有什么风险：答会把干净的时序挪坏，也会制造新的 DRC，所以每次挪动范围要小、检查要跟上。
有遇到 antenna | 遇到过。高发位置是顶层长绕线的 clock 和 reset 网络，route 之后 Calibre 的 antenna 检查报出来，常规解法是插 diode，或者改跳层方案把长线的电荷积累路径切断。 | 追问 diode 插哪里：答插在长线靠近被保护 gate 的位置，占的面积小，但要防 diode 本身引入的连接规则问题。
你这个 7nm 的网络时效好修吗 | 您说的应该是时序。总体比成熟节点难修：一是 setup 余量薄，derate 一压就看得出谁在裸泳；二是 hold 修起来更机械但也更敏感，先进单元延迟小，插一个 buffer 影响范围反而更大。好修的部分是工具自动化程度高，dmsa 加 ECO 引擎把大部分机械活包了，人主要处理 cross-corner 打架的死角。 | 追问最费时间的环节：答跨 corner 打架的少量路径，每一处都要人工权衡。
你的 dmsa 有哪些 conner | mode 加 corner 的完整组合：功能 mode 挂 setup 的 SSG 慢 corner 和温度反转组合，hold 挂 FF 快 corner 两个温度；scan mode 单独一组挂 test 相关 corner；低功耗的电源切换 mode 也单独列。所有 scenario 在 dmsa 里并行跑，统一出报告和 ECO。 | 追问 scenario 数量多少：答几十个量级，dmsa 的价值就是把这种规模自动化掉。
有 dft 吗，有 scan hi scan no | 有 DFT。scan 结构是标准的 mux-scan，scan hi 和 scan no 对应 shift 和 capture 的时钟控制——OCC 插进去之后 test clock 和 fun clock 的切换由它管，scan hi 让链进 shift 模式，scan no 回 capture。物理实现上要给 OCC 控制信号做好 tree 和约束，test mode 的时序单独签核。 | 追问物理实现要为 DFT 做什么：答 scan 链的 reorder、test clock 的 tree、OCC 周围的 isolation，还有 scan hold 的签核场景。
PA 你们看的是哪个 conner | PA 如果指 power analysis，我们看的是所有功能 mode 的动态功耗场景，重点 corner 是高活动加高温的组合——电流最大、IR 最恶劣。静态 PA 用平均功耗跑全部供电场景，动态 PA 重点跑典型工作和最大活动两组波形。 | 追问 PA 结果影响什么：答影响 switch 数量、mesh 密度和 decap 的分配，也把功耗数据喂给 IR 分析。
PA 只看一个 conner，一般 ffg | 静态电流的角度看 FFG 方向确实是最恶劣的——快工艺角漏电最大，所以静态 PA 主看 FFG 高温；但动态 PA 不能只看一个 corner，动态电流由活动主导，典型工作场景在 TT 下也要跑，不然同翻热点会漏。我们的做法是静态 FFG 主签，动态 TT 加 FFG 双跑。 | 追问为什么动态要 TT：答活动模式和时钟频率在 TT 下最接近真实工作状态，热点分布最准。
低功耗和你之前做的有什么不同点 | 之前 28nm 的低功耗就是 clock gating 加多 VT，进到 40nm 车规模块才上了完整的 power gating：UPF 描述电源域、switch 切断、isolation 防护、retention 保状态，是一条完整的低功耗实现链。7nm 项目里又接触了多电压域加电平转换的组合。层次上是从"省动态"走到了"省静态加关断"。 | 追问哪种手段收益最大：答分场景，clock gating 收动态最立竿见影，power gating 对待机功耗是数量级的差别。
开关模块怎么实现的 | 标准的 power gating：可关断域的供电轨经过 power switch 阵列接到虚拟电源轨，switch 的使能由 power controller 控制上掉电序列。实现里最关键的是 switch 阵列的尺寸——按域内峰值电流算出需要的导通电阻，留出 IR 余量，然后均匀铺开保证虚拟轨压降均衡；配合 isolation 和 retention 完成整个域的开关闭环。 | 追问 switch 铺不均会怎样：答虚拟轨局部压降大，域内时序和 IR 双输，所以阵列的位置和数量是低功耗实现的命门。
模块不大为什么还做低功耗 | 因为场景对口：这个模块是待机时可关断的，车规芯片整机的静态功耗预算很紧，模块再小，常开也是纯浪费。power gating 的成本——switch 面积加控制逻辑——在模块级是可接受的，收益是待机时这一块漏电直接归零。低功耗不是大小问题，是使用场景问题。 | 追问小模块做 gating 的风险：答开关次数多的话冲电流和状态恢复的开销要算清，我们靠分域和序列设计控制。
有关注过 power mesh 有什么不一样的吗 | 关注过，工艺越先进 mesh 的设计空间越挤：7nm 的 M0、M1 基本被标准单元内部和 pin access 占掉，mesh 要从 M2 起步，层数多但每层可用厚度变了，密度的配比要重新算；IR 敏感度也高，同样 5% 的预算在 7nm 下允许的压降绝对值更小，mesh 只能更密。我在 7nm 项目里 mesh 是从下往上按"标准单元轨、细 mesh、粗 mesh"三层配的。 | 追问 mesh 太密的代价：答绕线资源被吃掉，congestion 上升，所以 mesh 密度和布线资源要联调。
你有跑过 vclp 吗 | 跑过，低功耗意图检查。UPF 写完、实现做完，都要跑 vclp 验证电源意图的一致性：isolation 有没有漏插、retention 覆盖对不对、域和域的连接是不是符合 UPF 声明。实现前后各跑一轮，改动了低功耗结构再补跑。 | 追问 vclp 报出来的问题典型是什么：答漏 isolation、控制信号接错域、retention 覆盖不全，都是实现阶段容易出的疏漏。
PV 修过吗，修改什么难的 drc | 修过。印象最深的是 macro pin 区域附近的 spacing 组合违例，pin access 和 spacing 规则打架，绕线的层组合换了好几轮才干净；还有一条 density 的窗违例，局部补 filler 补不满，最后调了旁边通道的绕线分布才过。base DRC 的大头应该在 route 阶段清完，PV 阶段留的应该是尾巴。 | 追问 PV 阶段的 DRC 责任算谁的：答实现工程师的，PV 是最后一道闸，不能把问题堆到这里。
我们跑 starc 需要哪些文件 | 您说的是 StarRC 寄生提取吧。需要的输入是：版图 GDS 或 nandtree 数据、工艺的 ITF/规则文件、版图和网表对应的端口 map 文件，再加 netlist 让它对电路连接。提取出来的就是各 corner 的 SPEF，喂给 PT/Tempus 做签核。我们交付签核数据前，StarRC 跑出来的 SPEF 版本一定要跟网表对齐。 | 追问 SPEF 对不上会怎样：答签核工具加载报错或者时序结果失真，交付前用版本号和日期双重核对。
你这个项目有什么难点吗 | 按项目说：40nm 车规的难点是 corner 多、余量薄，时序收得辛苦但体系成熟；7nm 的难点是规则密度和签核体系，每个环节的检查都翻倍；低功耗模块的难点是 switch 和 isolation 的实现精度。共同点都是"余量薄、检查严、返工贵"，我的经验就是把检查前置，问题在最早的阶段消化。 | 追问你自己成长最快的地方：答从会跑工具到能判断"该在哪一步做什么检查"的方法学。
memory 用的什么工具 | memory 本体是 memory compiler 生成的，跟前端和库团队对接拿 macro；物理实现侧处理 memory 的工具就是 Innovus——摆放、PG、pin access 都是 PR 里做的，macro 的时序模型和功耗模型由库方交付。 | 追问 memory 出问题找谁：答分情况，物理相关我们自己修，模型或 macro 本身的问题提 ECR 给库团队。
place 和 route 在哪里做的 | 都是我自己在本机加公司服务器上做的，place 到 route 全程 Innovus，本地跑交互式调整、服务器跑批量收敛。 | 追问交互式和批量怎么配合：答批量出结果，交互式处理死角，最后以批量的 clean 结果为准。
全流程跑通了吗 | 跑通了。7nm 子 block 从 floorplan 到 PV 全流程干净交付，40nm 车规三个 block 更是流片回来的——样片功能测试通过，这是最有说服力的"跑通"。 | 追问流片回来说明什么：答说明实现、签核、验证整条链的质量都在线，一处大意都会在硅上现形。
innovus 在 7nm 下怎么确定 memory 的位置，思路是什么，怎么确定这样摆就可以了 | 思路是"通道优先"。第一步把 macro 按数据流向分组成排，朝向统一、pin 面向标准单元区；第二步预估通道宽度——按 macro 高度、引出 pin 数和估算的绕线需求定通道大小，宁可先放宽；第三步跑一次试验 place 看 congestion map 和 macro 边界的 overflow，位置不对的 macro 逐个调整迭代；判断标准就是三条：congestion 全局绿色、macro 边界没有死区、关键访存路径的估计长度最短。 | 追问怎么确定"就可以了"：答 place 实跑的 congestion map 加时序预估双指标，地图绿了、预估路径进预算就定案。
哪些检查，哪些规则要满足 | macro 摆完要过这几关：placement 合法性（对行、无 overlap、halo 守恒）、电源可达性（macro 的 PG 环能接上 mesh）、pin 可接入性（pin access 预估不挤）、密度和通道（congestion 预估达标）、还有时序上 macro 边界路径的预估。规则层面是 DRC 的 pre-check 加 UPF 的域约束。 | 追问哪一条最容易漏：答 PG 可达性，macro 摆得再漂亮接不上电也是白干，所以摆放前先规划 PG 走向。
7nm 是几层，能用作绕行的是几层 | 10 层金属。M0 归标准单元内部轨，M1 主要做 pin access 和短连接，信号绕线实际从 M2 起步，M2 到 M7 是主力绕线层，M8 以上留给时钟主干、总线和 PG。 | 追问为什么高层不做普通信号：答高层厚、阻值低，留给长线和时钟收益最大，普通信号占着是浪费。
绕线遇到过什么问题 | 主要是 congestion 引起的一串：pin access 挤、macro 边界绕不出来、长线绕远。解法上分两头——源头减负：调整 macro 位置和 pin 方向、控制 utilization；工具侧加压：congestion effort 拉满、对关键 net 开 NDR 和指定层。最后一个经验是绕线层的分配要提前规划，别让低层被 PG 和短连接占满。 | 追问什么问题最费时间：答 macro pin 的 access 问题，牵一发动全身，常常要回 place 阶段联调。
你做 clock tree 用的是 invert 还是 | 用的是 buffer 为主、inv 对做延迟单元的组合。主干和主要支路用 buffer——驱动能力强、latency 可控；需要精细调 skew 的地方用 inv 对，两个 inv 串起来极性不变还提供小粒度延迟。tree 里避免单 inv，极性会翻。 | 追问 cell 类型统一吗：答统一，clock buffer 全用同一 VT 同一驱动系列，保证温度电压变化下各支路的漂移一致。
不要在 pin 上做 balance，怎么设置 | 把这些 pin 设成 exclude 或者 ignore：Innovus 里 set_ccopt_property 把 sink 标 exclude pin，工具就不在这条支路上做 balance，时钟直接经中继到达。适合 CDC 同步器、测试专用寄存器这类不需要同相的 sink。 | 追问 exclude 和 ignore 的差别：答 exclude 是"不做 balance 但要可达"，ignore 是"工具直接无视"，按需求选。
starc 的流程什么样的，吃什么文件，吐什么文件 | StarRC 的流程就是寄生参数提取：吃版图数据（GDS 或 nandtree）、工艺的 ITF 规则文件和端口 map，先把版图的几何信息转成导电图形，再按工艺规则解出电阻电容，最后按 net 汇总成寄生网络。输出是各 corner 的 SPEF——按签核需要的模式提取多套，直连的、耦合的都在里面，交给 PT/Tempus 做签核时序。 | 追问提取精度档位怎么选：答签核用全精度带耦合的提取，PR 阶段用工具内置的快速模型就行，精度和 runtime 折中。
:::

## 立芯专场

:::interview 立芯专场（题 1~18）
io port buffer 有没有加 | 加了。IO 到 core 的长路径上按时序需要插了中继 buffer，特别是时钟和高扇出的控制信号；端口侧还加了驱动匹配——IO cell 的驱动输出到第一级的距离都评估过，超预算的都补了 buffer。 | 追问不加会怎样：答长线 RC 直接把 slew 拖烂，下游所有时序雪崩，所以 IO 附近的 buffer 规划是 place 之前就要定的。
总共有多少层，PG、CTS、route 绕线走哪些层 | 总共 10 层金属。PG 的主干走 M8 以上加顶层，标准单元电源轨在 M0/M1；CTS 主干用 M9/M10 高层保证低阻对称，叶子层下到 M4~M6；信号 route 从 M2 到 M7。各层的分工在 flow 里用绕线约束锁死，防止互相抢资源。 | 追问为什么这样分层：答电阻低的高层给电流大、时序敏感的 PG 和时钟，普通信号走中低层，物尽其用。
Cell 类型 PPNN | 用了。PPNN 是 power gating 相关的双开关单元组合，在我们的低功耗域里用于 switch 阵列的实现——按域内电流预算算数量，均匀铺在域边界内侧，保证虚拟电源轨的压降均匀。 | 追问 PPNN 跟普通 switch 差别：答不同驱动能力的开关组合可以按位置混配，热点的开关密度更高，比单一型号铺得更省面积。
Cell density、overflow 你每个阶段都是多少 | place 收尾时 cell density 控制在目标利用率附近，全局 70~75%，density 盒子内不破 80%；overflow 的口径是 place 结束 overflow 清零、CTS 后保持零、route 后 DRC clean 才算过。每阶段的数字都进周报，超红线就地返工不往下走。 | 追问为什么卡这么严：答 overflow 带着走会滚雪球，route 阶段解不掉就只能回 place，越早清成本越低。
像你 place，你跑 pr 你跑一轮那个 runtime 用了多长时间 | 一轮完整 place 到 route 的批量跑，block 这个规模在服务器集群上一晚上加白天一个 daytime 量级——place 两三个小时、CTS 一两个小时、route 四五个小时，加上各阶段的检查。交互式迭代另算。 | 追问怎么压缩 runtime：答分层收敛——place 分轮跑、route 按 net 优先级，再加上 dmsa 类的并行，把人工等结果的时间压到最短。
1 个 scenario，加几个 setup 几个 hold scenario | 基础功能 scenario 是 setup 和 hold 各挂各自的主 corner：setup 一个 SSG 慢角为主加温度反转组合，hold 一个 FF 快角为主，再按 mode 拆——功能、scan、低功耗切换各成组。总共几十个 scenario，全部进 dmsa 并行。 | 追问 scenario 太多怎么管理：答配置表统一管，mode 和 corner 的组合先评审再加，防止重复和漏配。
有时候我们会做一些 config 一些设置，包括 clock tree 上面一些这种 buffer 加入，你这个大概设的是 clock buffer 用的什么样子 | clock buffer 我们用的是中高驱动的专用 clock buffer 系列，统一 VT，主干用最大驱动、叶子按负载分两到三档驱动。设置上锁死 cell 白名单，工具只准从白名单里挑，保证 tree 的电气特性一致。 | 追问为什么锁白名单：答混入数据通路的普通 buffer 会让 tree 各支路的温度特性不一致，skew 在 corner 下发散。
用了哪些 vt 哪些驱动 | 数据通路是 SVT 打底、关键路径换 LVT、非关键堆 HVT 的三档结构；驱动按负载定，小负载用小驱动省功耗和面积。clock tree 单独一套：统一 VT 加统一 buffer 系列，驱动按层级分配。 | 追问换 vt 的策略谁定：答工具自动换为主，人只管关键路径的手工升级，全盘 VT 分布有报告跟踪。
clock cell 到底用的 lvt 还是 ulvt，Clock tree 用的是同一种 vt 吧，是什么 vt | clock tree 全部统一用同一种 VT，我们项目里用的是 LVT 级别的 clock buffer——既要快，又要保证全 tree 特性一致。ulvt 只在数据通路的关键路径上用，不进 clock tree。同一种 VT 是底线，混 VT 的 tree 在 corner 下 skew 会漂。 | 追问为什么不用 ulvt 做 clock：答漏电代价大，而且 clock tree 对一致性比绝对速度更敏感，统一 LVT 是平衡点。
Datapath 优化的话可以用 ulvt 是吧，但是 clock tree 的话为了功耗，选择了 lvt 统一的是吧？ | 对，就是这个分工。数据通路的 setup 关键路径放开用 ulvt 换速度，工具按违例自动升级；clock tree 为了功耗和一致性统一 LVT——clock 走的是全 chip 最长的树，每个 buffer 都在漏，用 ulvt 全树漏电翻倍不划算，而且 skew 一致性的优先级高于单点速度。 | 追问 ulvt 用多了有什么后果：答漏电上去直接顶到功耗预算，报告里 VT 分布超标就要回滚一部分。
你用 buffer 做 tree，还是用 inv | buffer 做主干和主要支路，inv 对做延迟微调。buffer 驱动强、latency 线性可控，适合撑大负载；inv 对的好处是极性不变还能提供小步进的延迟，用来精修 skew。纯 inv 级联的树在小模块里也有人用，但大 tree 还是 buffer 骨架更稳。 | 追问 inv 对比单 inv 好在哪：答两级反相极性还原，时钟相位不被翻转，还能等效出一个受控的延迟单元。
带 sld 定吗？ | 定的。带扫描链的寄存器在 CTS 分组里单独处理：scan 相关的 clock port 按 test 需求设延迟和分组，跟功能 clock 的 balance 分开，scan 模式的时序单独签核，不影响功能 tree 的结构。 | 追问 sld 对 tree 的影响：答主要是增加了 sink 数量和分组复杂度，管理好分组就能隔离影响。
每个阶段跑完你看哪些相关的报告？看哪些指标？Place cts route | place 看：congestion map 全绿、setup 预估余量为正、cell density 在预算内、overflow 清零。CTS 看：global skew 达标、各 sink latency 分布收敛、insert delay 生效、clock DRC 干净。route 看：DRC 清零、setup/hold 全 corner 过、antenna 和 em 初检干净。每个阶段卡指标，不过不进下一阶段。 | 追问指标卡谁定：答 flow 里有基线，项目按频率和工艺调整，我的责任是守住本 block 的红线。
PT 来跑 timing check，eco 修复是用哪个 eco 工具去修的 | PT 负责签核分析，ECO 的物理实现回到 Innovus 做——PT 出违规清单和 ECO 建议，脚本转成 Innovus 的 ECO 命令，ecoPlace 加 ecoRoute 落位接线，改完的数据再回 PT 复验。ECO 执行工具就是 Innovus。 | 追问为什么不在 PT 里直接改：答 PT 是分析工具，改网表要回物理工具落地，route 和 DRC 只有 PR 工具能保证。
Timing ECO 这个过程，你是大概什么修的顺序 | 按"先 hold 后 setup、先便宜后贵"的顺序：第一轮清 hold——工具批量插 delay buffer，hold 干净了 setup 的优化空间才稳定；第二轮修 setup——resize 换 VT 优先，然后插 buffer 理路径；第三轮收死角——手工 insert delay 精修跨 corner 打架的路径。每轮之间都复验，防止后一步把前一步修坏。 | 追问为什么 hold 先修：答 hold 修的动作是加延迟，会碰 setup，所以先 hold 固定下来再动 setup。
用那个 redHawk 去 check IR，你们项目收的 IR 标准是什么 | RedHawk 静态加动态都跑，收敛标准是静态压降不超过 3%、动态峰值不超过 5%，em 按工艺库电流密度限值每个 wire 和 via 都要过。报告里的热点区域逐个归因——网络密度还是活动问题——分别用补 mesh、加 decap、调 switch 处理，直到 map 全绿。 | 追问 IR 不过最常见的原因：答热点区域离供电入口太远加局部活动过高，两者叠加最恶劣。
DRC 有修吗 | 修的。route 阶段就开着增量 DRC 清理，PV 阶段收尾的是 via 组合、min area、density 这类尾巴。最终 GDS 交付前 Calibre DRC 必须全绿，这是硬门槛。 | 追问最难修的：答 macro pin 附近的 spacing 组合，层组合换好几轮，必要时回 place 联调。
项目的周期大概多久，pr 跑了多久，eco 跑了多久 | block 级的 PR 从 floorplan 交付到 hard macro 交付，正常两三个月一个循环：floorplan 加 place 一个多月，CTS 到 route 一个月，剩下的是 signoff 闭环。ECO 阶段占最后一个月里的大头——签核违规清零加物理验证收尾。 | 追问延期一般延在哪：答前期 floorplan 的决策返工和后期的跨 corner 死角，两头最费时间，中间的机械执行反而稳。
:::
