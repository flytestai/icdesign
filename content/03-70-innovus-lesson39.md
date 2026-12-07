---
id: 03-70-innovus-lesson39
no: 45
stage: 3
title: 第 13 课时｜PowerPlan：读懂供电路径、参数并完成单域建网
en: PowerPlan 1: Read and Build a Single-domain Grid
hours: 1
tags: [Innovus, PowerPlan, Ring, Stripe, Special Route, PG Via]
summary: 从供电入口追到标准单元和 Macro，读懂现有脚本的宽度、间距、节距与过孔设置，并做一次参数对照。
---

## 第 13 课时｜PowerPlan：读懂供电路径、参数并完成单域建网 {#l13}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：从第 12 课快照恢复，复用项目 PG 脚本完成一套单域建网。只改变一个参数，比较局部结构与信号布线资源。
- 交付：`l13_pg_built.enc`、命令日志、从供电入口到一处标准单元行和一个 Macro 的路径证据、A/B 参数记录。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**03 段第 59–83 行**　逐段追踪 Metal1 Rail、Macro Ring 与横竖 Stripe。把 width、spacing、set-to-set 和 offset 标到两张图上，说明改一个参数怎样同时影响供电路径和信号布线资源。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-powerplan)
:::

### 一、先沿电流路径读脚本

项目中的 PG 脚本可能由电源专家、后端团队或项目负责人维护。作为数字后端工程师，本课要能确认脚本接对了哪些对象、参数改变会影响哪里，以及出现问题时先看哪一段。沿着 VDD 和 VSS 分别追踪，确认网名、金属层与接口。

| 路径段 | 图上怎么认 | 脚本或报告要核对 |
|---|---|---|
| 封装或上一级供电入口 | Pad、Bump 或块顶层端口 | 入口坐标、供电网与来源 |
| Ring 与 Stripe / Mesh | 环绕 Core 的供电结构，以及横纵方向穿越 Core 的条带 | 网名、层、方向、接点与各侧边界 |
| PG Via | 金属交叉处跨层连接 | 同一网、上下层、实际阵列和可容纳空间 |
| 标准单元 Rail | 沿着 Row 的 VDD/VSS 电轨 | Follow Pin、起点与宏截断处各段的电源去向 |
| Macro PG Pin | SRAM 等硬宏的专用供电端点 | 实例、引脚名、LEF PORT 形状和层、全局网映射 |

:::fig proj-image30.png | 真实 Innovus PG 局部视图。①查看供电金属的走向。②放大转角与交叉处。③用对象属性确认每段的网和层。
14,53
32,65
54,74
:::

### 二、每个参数调大调小会怎样

| 参数 | 增大或减小带来的变化 | 改完最先回归 |
|---|---|---|
| Width | 加宽通常降低同材同层线段电阻，占用更多信号空间；缩窄会释放空间并增加压降与 EM 风险 | DRC、热点通道、局部压降 |
| Spacing | 增大相邻导体间距较容易满足部分规则；同组宽度随之变大，可能靠近边界。缩小前先核对 PDK | 同组金属、宽线与邻网间距 |
| Pitch / Set-to-set Distance | 减小通常增加供电条带数，缩短局部供电路径；也会压缩信号通道。增大效果相反，需看边缘覆盖 | 条带数量、宏边、信号拥塞 |
| Offset | 平移条带的起始位置，可改善某个 Macro 的接入，也可能把条带推向密集 Pin 区 | 第一个与最后一个条带、宏端点和边角 |
| Via 阵列与堆叠 | 合法的并联 Via 可降低等效电阻、改善载流；越大越要查包围、Cut Spacing 与相邻层可用空间 | 缺失 Via、相关层及几何 DRC |
| Special Route 端点与换层范围 | 放开选项可能接到更多合法路径，也会改变走线层与形状；范围太窄可能使宏 Pin 无法接入 | 实际接到的 Rail、Macro PG Pin 与未连接端点 |

### 三、在 Innovus 里跟做一遍

本课使用项目批准的 PG 脚本作为默认入口。下方窗口展示工具的真实操作，用于核对脚本对应的设置。GUI 和脚本择一执行同一建网动作，以免重复生成。

:::fig innovus-doc-06.png | 真实 Innovus Power 菜单。①点击 Power。②进入 Connect Global Nets 或查看 Power Planning。③确认当前设计后开始核对网映射。
33,18
47,36
48,52
:::

1. 恢复 `l12_floorplan.enc`，打开 Power → Connect Global Nets 对照电源清单。从一个标准单元和一个 Macro 各抽一只 PG Pin，确认两种库对象均接到约定的 VDD/VSS。锁定 PG 网名、库引脚、金属层方向、边界偏移和项目规则。
2. 用 Power → Power Planning → Add Ring 核对 net、Core 或 Macro Ring、层、Width、Spacing 和 Offset。执行后从 Core 一角开始绕四边，逐段确认同网连续且未碰 IO/宏边界。

:::fig stage3-lab-aust-ring.png | 真实 Add Rings 窗口。①核对电源网。②选择 Core 或 Block Ring。③填各边金属层、宽度、间距和偏移。④应用前核对规则。图中数值属于来源实验。
23,16
35,27
57,62
12,96
:::

3. 从同一菜单进入 Add Stripe，核对方向、层、Width、Spacing、Set-to-set Distance 及起始 Offset，执行后放大宏侧检查条带数量、覆盖和端点。一般先在待用区域量测，再选一个交叉点追踪同网 Via。

:::fig stage3-lab-aust-stripe.png | 真实 Add Stripes 窗口。①选层与方向。②设置条带组数量或间距设置。③核对从哪侧开始及起终偏移。④应用前检查条带是否覆盖目标区域。
49,23
36,32
42,84
13,96
:::

4. 打开 Route → Special Route，按项目规则连接标准单元 Rail 与 Macro PG Pin。记录选了哪些端点、允许换层范围、存在多少未连接端口。普通信号布线留给后续阶段。

:::fig stage3-lab-aust-sroute.png | 真实 SRoute 窗口。①确认 VDD/VSS。②选择 Block Pins、Follow Pins 等目标。③核对允许的金属层与换层选项。④执行并保留日志。
32,15
37,27
50,43
13,96
:::

窗口来自 [AUST VLSI II Lab · Power Mesh](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=100)，现场填值以 40nm 项目的 PDK 和版本为准。

### 四、做一次只动一个参数的检查

例题从同一 Floorplan 派生 A、B，只改同层条带的节距。A 的宏边有 2 个同网接入点，局部可用信号轨道 24 条；B 有 3 个同网接入点，可用轨道剩 18 条。若该窗口预计需要 20 条信号轨道，应保留 A 作为基线，另开副本测试 Offset 是否能改善宏接入。接入点多只是结构线索，是否改善压降要留到第 14 课验证。以上数值用于桌面训练。

将项目初版、脚本版本、参数对照和待检端点一起保存。实训包用 `pg_build` 节点产出 `l13_pg_built.enc`，交给[第 14 课](/lesson/03-43-innovus-lesson12/#l14)。多电源域与 UPF、预算推导和复杂 Via 规则收在实训包的 `powerplan-reference.md`。可结合 [Cornell 后端实训 · Power Planning](https://cornell-ece6745.github.io/ece6745-mkdocs/ece6745-lab7/)。

### 五、按职责拆读公司的 PG 脚本

拿到项目脚本先找到五段：输入与网名、恢复 Floorplan、建网核心、保存版本、输出日志与报告。建立一张工作表，每段记实际文件、调用位置、读入的对象和要生成的证据。

| 脚本线索 | 快速判断 |
|---|---|
| VDD/VSS 网映射 | 对照标准单元库与 Macro 的 PG Pin 名，分别找一处真实对象 |
| Ring/Stripe/SRoute | 选一侧 Ring 和一个 Stripe 交点，检查金属层、方向、偏移和端点 |
| 输出数据库与报告 | 把脚本版本、日志和数据库用同一 Run ID 关联，交给第 14 课 |

用 Word 给出的脚本结构做一次读码，指出「哪一段改条带参数、哪一段能确认宏引脚是否匹配」。命令与参数以本机项目版本为准。

### 六、供电结构的四种档位：怎么给 40nm 项目选

第一节教了「沿电流路径读脚本」。开工前还要回答一个更上游的问题：这个 block 该建什么档位的供电结构。档位选错，后面全是返工。

| 档位 | 结构 | 适用场景 | 40nm 项目用法 |
|---|---|---|---|
| 单环 | Core 周一圈 | 极小 block（< 0.2mm²）、低电流 | 不用——0.35mm² 的模拟接口块都不够 |
| 环 + 单向条带 | 环加一组横 Stripe | 电流密度低的中块 | 备用档，仅在 Stripe 走廊受限时 |
| 环 + 横竖网格 | 环加横竖 Stripe 交叉成网 | 标准块（0.3~1.5mm²） | **主力档**：三个 block 全用此档 |
| Power Mesh | 高层厚金属全网格 + 密集 Via | 大 die、大电流（> 数 A） | 4nm AI 项目等大 die 用；40nm 不需要 |

**判断依据就一个：电流。** 拿综合后的功耗报告估算 block 平均电流（功耗 ÷ 电压），对照工艺的金属电流密度限值，反推需要多少条 Stripe、每条多宽。0.6mm² 的外设互联块平均电流若在 0.3A 量级，标准环加网格绰绰有余；若将来频率拉高、电流翻倍，就升级 Mesh 档。这套推导写进参数表，第 14 课判读 IR 时要拿它对照。

#### 6.1 为什么高层金属留给 Mesh

高层金属厚、宽、电阻低（同截面电阻比低层低一个量级），把主干电流交给高层、局部电流交给低层，是供电网络的基本分工：

- **M8/M10**：Stripe 主干（横竖交叉），承担从供电入口到 block 各处的输运；
- **M4~M6**：中层补充 Stripe，缩短局部路径；
- **M1 Rail**：贴 Row 的 Follow Pin，负责「最后一米」把电送进每个单元；
- **Via 阵列**：层与层之间的接头，电阻大头，数量决定质量。

Mesh 档与网格档的本质区别就是高层占比：Mesh 用厚金属铺满、Via 密集，把整条供电路径的等效电阻压到最低。

### 七、GlobalNetConnect：把「网」变成「电」

#### 7.1 为什么建网之前必须先映射

`addRing`/`addStripe`/`sroute` 建的是**金属形状**；「形状带电」靠的是 globalNetConnect 把库单元的 PG Pin 映射到全局网。顺序反了会得到「有形状没电」的空网——检查时形状都在，verifyPowerConnector 却报大量未连接。

```tcl
# 四条标准映射（40nm 项目模板，网名以项目为准）
globalNetConnect VDD -type pgpin -pin VDD -inst * -override
globalNetConnect VSS -type pgpin -pin VSS -inst * -override
globalNetConnect VDD -type tiehi -inst *
globalNetConnect VSS -type tielo -inst *

# 映射完成后先检查再建网
globalNetConnectStatus -verbose
```

| 映射类型 | 作用 | 漏掉的后果 |
|---|---|---|
| pgpin | 单元电源 Pin 接全局网 | 单元没电，rail 连了也白连 |
| tiehi / tielo | tie 单元接 VDD/VSS | tie cell 悬空，前仿真检查报 tie 问题 |

#### 7.2 宏的 PG Pin 映射

SRAM 等宏的 PG Pin 名与标准单元不同（如 VDDCE、VDDPE、VSSE 各司其职——core 电、外设电、地各一条），必须逐网映射：

```tcl
# SRAM 三网示例（名字以该宏 LEF 为准，先读 LEF 再写脚本）
globalNetConnect VDD  -type pgpin -pin VDDPE  -inst u_cpu/inst_ram* -override
globalNetConnect VDD  -type pgpin -pin VDDCE  -inst u_cpu/inst_ram* -override
globalNetConnect VSS  -type pgpin -pin VSSE   -inst u_cpu/inst_ram* -override
```

**纪律**：宏 PG Pin 名永远以该宏的 LEF 为准，不从别的项目抄。第 5 节读脚本时「PG Pin 映射」一段的核对对象就是这里的映射与 LEF 的一致性。映射漏一个网，第 14 课的 verifyPowerConnector 会把它揪出来——但在 floorplan 阶段就查出来，返工只是重跑一段脚本。

### 八、参数推导：宽度与条距怎么算出来

第二节给了「调大调小会怎样」的定性表，这里给出定量推导——面试里「Stripe 宽度怎么定」就是考这一节。

#### 8.1 宽度：电流密度反推

金属的载流上限由 EM 规则决定：`I_max = J_max × W × T`（电流密度 × 宽度 × 厚度）。推导路径：

1. 拿 block 平均电流 I_avg 与峰值电流 I_peak（功耗报告有）；
2. 按 Stripe 数 N 分摊：每条承担 I_peak ÷ N；
3. 反解最小宽度 W_min = I_per ÷ (J_max × T)，取工艺手册的下一档标准宽度。

**桌面例题**：0.6mm² 块 I_peak = 0.4A，竖向 Stripe 计划 6 条，M8 的 J_max = 2 mA/μm（40nm 典型值，以 PDK 为准），厚度 1.2 μm → 每条承担 67mA → W_min = 67 ÷ (2 × 1.2) ≈ 28 μm？——显然不对，说明电流估算错了：0.4A 峰值是瞬态，Stripe 主干承担的是平均分量加上同步系数，实际按 I_avg = 0.15A 分摊是 25mA/条 → W_min ≈ 10 μm，取 PDK 下一档 12 μm。**这个例题的真正教训：电流口径（平均/瞬态/同步系数）不搞清楚，推导会差几倍。** 口径与功耗团队对齐，是参数表的必填项。

#### 8.2 条距：IR 目标反推

条距（set-to-set）决定「从最近的 Stripe 到最远的单元」的供电路径长度，路径越长、Rail 段电阻越大、压降越大。工程做法：

- 先按经验档起步（40nm 项目 M8 Stripe 条距 60~100 μm）；
- 第 14 课跑静态 IR，热点超标的区域**加密条距而不是加宽**（加密改善路径长度，加宽只改善条带自身电阻）；
- 每次加密都要重查信号通道容量（第 11 课的四步法）——Stripe 加密与拥塞是跷跷板。

#### 8.3 对称性：为什么条带要对称铺

供电结构对称有两个好处：电流分布均匀（不会某角过载）、DRC 与 Via 规则好满足。非对称布局（比如 Stripe 全往一边挤）通常是 offset 参数没对齐 Core 中心。检查对称性最快的方法：把 Stripe 清单按坐标排序，看两端到 Core 边的距离是否相等——不等就调 offset，而不是接受「差不多」。

### 九、Rail 与宏 PG 的连接顺序

sroute（Special Route）不是一键全连，顺序错了会产生大量悬空段：

1. **先 Rail**（Follow Pin）：沿 Row 的 M1 电轨连到 Stripe/Ring 的落点。Rail 是最细的、离单元最近的，先把它们接稳；
2. **再宏 Ring**：为宏的 PG Pin 画环（或半环），把宏各侧 Pin 汇到环上；
3. **再宏 Pin 接入**（sroute 的 macro pin 连接）：从宏 Ring/Pin 连到 Stripe；
4. **最后 Via 阵列**：generateVias 在层交叉处成阵。Via 的数量与摆放规则在第 14 课详查。

**顺序颠倒的典型症状**：先接宏 Pin 后建 Rail，工具找不到 Rail 落点，把宏 Pin 直接拉到 Stripe 上跨了好几层——Via 阵列堆叠、EM 风险集中。出现这种「跨层孤桥」就说明顺序反了，删掉重来。

### 十、单域建网的完整操作链

把第一节到第九节收成一条可执行的操作链（GUI 与脚本等价）：

| 步骤 | 动作 | 产出证据 |
|---|---|---|
| 1 | 恢复 `l12_floorplan.enc`，跑 globalNetConnect 四条映射 + 宏映射 | 映射状态报告 |
| 2 | 核对网名/层/方向/边界（第一节路径表） | 路径核对表 |
| 3 | Add Ring（Core 环，M9/M10） | 环四边连续截图 |
| 4 | Add Stripe（竖 M9、横 M8，按第八节推导参数） | 条带清单 + 对称性检查 |
| 5 | SRoute：先 Rail、再宏、最后接入 | 未连接端口清单（应为 0） |
| 6 | generateVias | Via 阵列统计 |
| 7 | 保存 `l13_pg_built.enc` + A/B 参数记录 | 交接给第 14 课 |

:::lab 上机练一遍
1. 恢复第 13 课起点快照，跑 7.1 的四条映射与宏映射，`globalNetConnectStatus` 零悬空。
2. 按 8.1 的推导路径，用功耗报告算出本项目 Stripe 最小宽度，与脚本实际值对照，误差原因写进参数表。
3. 按第十节操作链建一套完整单域网格，每步留证据。
4. 故意把映射漏掉一条（如 tielo），观察 verifyPowerConnector 的报错形态，然后把修复过程记录下来——这是第 14 课判读的「疫苗」。
5. 做一次对称性检查：Stripe 清单按坐标排序，核对两端距离；不对称就调 offset 重跑。
6. 完整操作链跑通后保存 `l13_pg_built.enc`，连同参数表、路径核对表、A/B 记录交第 14 课。

验收标准：操作链七步证据齐全；映射零悬空；推导值与脚本值差异有解释。
:::

:::pitfall 建网先于映射，「有形状没电」
**现象**：急着 addRing/addStripe，跑完才想起 globalNetConnect 没做，回头补跑。

**事实**：globalNetConnect 建立的是「库 Pin → 全局网」的逻辑映射；sroute 等连接动作按映射决定接谁。顺序颠倒后，先建的形状不带电，verifyPowerConnector 报大面积未连接，rail 看着连好了其实是空壳。

**做法**：把「映射 → 检查 → 建网」写进操作链第一步，顺序永不调整；每次恢复快照重开工作，第一件事就是确认映射状态报告存在且干净。
:::

:::pitfall Stripe 宽度拍脑袋：照抄别的项目的数字
**现象**：别的 40nm 项目 Stripe 用 8 μm，直接抄过来。

**事实**：宽度由这个 block 的电流和 Stripe 数量决定，跟工艺档、频率、功耗预算强相关。别的项目 0.2mm² 低功耗块抄来的 8 μm，放到 1.1mm² 的 CPU 子系统块上根本不够载流。

**后果**：静态 IR 一跑，Stripe 本体压降超标，加密条距也救不回来（问题在条带自身电阻不在路径长度），只能加宽重跑——一次返工一整天。

**做法**：宽度永远从「电流 ÷ 条数 ÷ 电流密度」推导出来；推导过程写进参数表，让下一任能看懂每个数字怎么来的。
:::

:::pitfall Rail 没连完就开始接宏，跨层孤桥埋 EM 雷
**现象**：sroute 一口气全选（Rail、宏 Pin、stripe 全勾），跑完看着「都连上了」。

**事实**：全选时工具按内部顺序处理，宏 Pin 可能在 Rail 就绪前被接到高层 Stripe，形成跨层孤桥——电流本该「Stripe → Rail → 单元」走水平路径，现在垂直硬拉好几层。

**后果**：孤桥处 Via 集中、EM 电流密度超标；第 14 课 EM 报告在这个位置反复亮红灯。

**做法**：sroute 分三步走（Rail → 宏环 → 接入），每步完成后查一次未连接清单再进下一步；发现孤桥立即删除该段重连。
:::

:::check
- 能按电流给 block 选供电档位，并解释为什么高层金属留给 Mesh 主干
- 能背出 globalNetConnect 四条映射的类型与漏接后果，理解「先映射后建网」的铁律
- 能读出宏 PG Pin 的多网分工（VDDPE/VDDCE/VSSE），从 LEF 核对映射
- 能用「电流 ÷ 条数 ÷ 电流密度」推导 Stripe 宽度，并说清电流口径的重要性
- 能解释条距与 IR 的关系、加密与加宽的不同适用场景
- 能按 Rail → 宏环 → 接入的顺序跑 sroute，识别并修复跨层孤桥
:::
