---
id: 03-43-innovus-lesson12
no: 46
stage: 3
title: 第 14 课时｜PowerPlan：PG 连通、IR Drop / EM 判读与交接
en: PowerPlan 2: PG Verification, IR Drop, EM and Handoff
hours: 1
tags: [Innovus, PowerPlan, PG Verification, IR Drop, EM]
summary: 顺着端点映射、过孔、连通和几何定位结构故障，在同条件下判断 IR Drop 与 EM 风险并交接 Placement。
---

## 第 14 课时｜PowerPlan：PG 连通、IR Drop / EM 判读与交接 {#l14}

:::note 本课实训
- 主任务（建议实操 30–40 分钟）：从 `l13_pg_built.enc` 出发，检查 PG 结构，读一份电源分析报告，提出并验证一次局部修复。
- 交付：PG 检查结果、一个热点的前后对照、IR/EM 执行状态、可恢复的 `l14_fp_pg.enc`。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**03 段第 85–94 行**　比较 verify_drc、verifyConnectivity 与 checkPlace 的检查域。原稿未主动执行 SRoute 或 IR/EM 分析，抽查一只 Macro PG Pin 和一个 Rail 端点，将已执行项与待补证据分别登记。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-powerplan)
:::

### 一、先确认物理结构和连接

先核对 Top、快照、脚本版本、VDD/VSS 网名与预期要连到的端点。从同一份快照运行各项检查。下表是 Legacy 项目的常用入口，核对本机 `help` 并使用项目配置保存结果。

| 顺序 | Innovus 检查 | 报告怎么用 |
|---|---|---|
| 1 | `checkDesign -powerGround` | 找网映射错误和悬空端点，按 Macro PG Pin、标准单元电轨或上级供电引脚归类 |
| 2 | `verifyPowerVia -net {VDD VSS}` | 按 Net、坐标和层对检查缺 Via；有多层堆叠、宏多 PORT 时加查项目要求 |
| 3 | `verifyConnectivity -net {VDD VSS} -type special` | 检查特殊电源网的开路、短接及未接端点，沿 Pad/端口到负载逐段定位 |
| 4 | 项目几何检查，如 `verify_drc` | 查宽线、间距、Via 包围和边界碰撞；修复连通后再次运行 |

:::fig stage3-l12-1.png | 真实 Innovus 20.10 主界面。①通过 Power 查网络。②通过 Verify 打开项目检查。③用右侧层与网络显示在版图上复核坐标。
20,5
31,5
93,38
:::

:::fig innovus-doc-04.png | 真实 Innovus 工具栏。①在 Violation Browser 定位报告中的坐标，切换到涉及的电源网和两个金属层。
38,16
:::

如果某段 Ring 看起来穿过 Stripe，先查交点两侧属于哪个网，再核对连接 Via、层对和 Macro Pin；同网在不同层的形状相交后需要实际的跨层连接。若查到 VDD 与 VSS 短接，优先解决网映射或几何短路。PG 的 Open/Short 检查通过之后，仍要检查电阻和载流。

:::fig stage3-lab-aust-pg-result.png | AUST 实验手册中的真实 Innovus 版图。①沿 VSS Ring 找供电边界。②切到条带交点检查层对和 Via。③追踪 Row 方向的连接，再用报告确认实际连通。
21,13
55,28
30,54
:::

截图参照 [AUST VLSI II Lab · Power Planning Result](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=107)。

### 二、区分压降、EM 和几何违例

| 报告 | 问的问题 | 抽取哪些证据 |
|---|---|---|
| Static IR Drop | 在给定源点和稳态负载假设下，局部电压跌落多少 | 电源网、场景、最差 mV、坐标、负载、电阻路径 |
| Dynamic IR Drop | 切换活动与同时取流时，哪个时刻出现瞬态风险 | 激励、时间窗、波形与热点，同条件对照 |
| EM | 金属或 Via 的电流或电流密度是否超限 | 层/Via、坐标、超限比、温度与峰值/平均规则 |
| DRC | 线宽、间距、Via 阵列和包围是否符合几何规则 | Rule ID、几何位置和修改后回归记录 |

做 Early Rail 或 Voltus 时，可从 Power → Report → Power & Rail Result 加载结果。先选网和场景，再选 IR Drop 或 EM 叠层，读清色阶、单位与限值。为最差点保存截图和坐标，用相同的读数范围比较 A/B。早期模型的结果标明假设与版本，定量签核需要项目批准的活动、抽取、供电源与规则。没有电源分析许可或输入时可使用教学案例，并将项目分析记为 NOT RUN。

:::fig stage3-lab-cadence-rail-panel.png | Cadence Innovus 真实 Power Rail Plot 面板。①切换 Rail 或对应的 EM 类型。②在 Layers/Nets 选择要看的供电网与层。③核对色阶和图例再应用。截图展示面板位置，当前选中的是 Power。
46,5
94,27
40,67
:::

:::fig stage3-lab-cadence-rail-drop.png | Cadence 文档中的真实 IR Drop 图。①先核对分析的区域边界。②到图上的局部颜色变化处取坐标，再用同一图例和报告数字确认热点。
12,12
57,53
:::

可对照 [Cadence Innovus 19.11 用户指南 · Viewing Early Rail Analysis Results](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1150) 和 [Cadence · Voltus Training](https://www.cadence.com/en_US/home/training/all-courses/82169.html)。

### 三、从例题决定改哪里

实训包 `cases/diagnostics.csv` 给出了宏边的例题。扩展对照如下，数值均为教学数据。

| 检查 | 建网 A | 局部修复 B | 题设门槛 |
|---|---:|---:|---|
| PG Open | 0 | 0 | 0 |
| 同宏端点 Static IR Drop | 48 mV | 36 mV | ≤ 40 mV |
| 同 Via 的 EM 超限比 | 1.12 | 0.82 | ≤ 1.00 |
| 附近信号轨道 | 24 | 22 | ≥ 20 |

1. 回看源点、宏端 PG 端口、路径电阻和相邻可用金属。若两项热点都指向同一处窄连接，在副本里只做一个局部改动，例如经工艺批准的 Via 阵列调整。
2. 使用相同电源源点、负载、模型、温度和报告口径重跑，再核对连接、几何、宏边与信号轨道。若旧版本热点消退但出现新热点，记录新旧位置和根因再决定是否保留。
3. 把结果分别登记 PASS、FAIL 或 NOT RUN，保留运行日志。表中的示例只在该题设条件下支持保留 B。真实项目按约定的验收门槛和豁免流程处理。

### 四、把检查证据带进 Placement

由实训包的 `pg_accept` 节点保存 `l14_fp_pg.enc` 并做独立会话恢复。交接时附上 PG 网及层、Macro 端点、脚本版本、报告、信号受限区域和未关闭风险。尚未运行电源分析的项目标明复查责任及阶段，结构硬故障处理后再交接。第 15 课从同一快照出发，第 16 课回查 PG 占用和信号拥塞的关系。

[进入第 15 课 · 全局布局与合法化](/lesson/03-44-innovus-lesson13/#l15)

### 五、把短路与开路追到不同的对象

**短接演练**　在 Verify 与 Violation Browser 中选一条 VDD/VSS 同层短接报告。依次记录两个网名、层、坐标、是否刚加过 Ring/Stripe，以及图形相交还是错误的全局网映射。局部修正后，再查几何、Via 与连通。

**开路演练**　选一条 Macro PG 端点开路，从该端点追到最近的同网条带。图形相邻时重点找上下层 Via、Macro PORT 能否接入、Special Route 是否选择该类端点。保留复核截图和经过核对的网清单。桌面案例用第 14 课表格完成判断，实际分析标明执行状态。

| 需要移交的三个网络类别 | 本轮检查重点 |
|---|---|
| PG | Supply Net、Special Route、PG Via 和端点连通 |
| Clock | 第 22 课确认所属时钟树、时钟布线规则、Sink |
| Signal | 后续第 35–38 课检查资源、DRC、连通和时序 |

同一设计里三类网络可能共享金属资源。复查报告时先核对类别与命令范围，记录实际受检查的网和端点。
