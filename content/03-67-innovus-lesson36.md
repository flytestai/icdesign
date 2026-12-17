---
id: 03-67-innovus-lesson36
no: 70
stage: 3
title: 第 38 课时｜布线验收与 ECO 前基线
en: Lesson 38: Routing Acceptance and Pre-ECO Baseline
hours: 1
tags: [Innovus, 40nm, Route, DRC, 项目实操]
summary: 用真实 Innovus 界面定位一处布线违例，归档可恢复的 ECO 基线与同版报告，给下一课留下一条可复现的任务。
---

## 第 38 课时｜布线验收与 ECO 前基线 {#l38}

:::note 本课实训
- 主任务（建议实操 35 分钟）：从第 37 课的布线数据库出发，找到一条宏角 Via 间距违例，归档报告并用新会话复现。
- 交付：`l38_eco_base.enc`、同版 DRC/连通/天线/提取及时序报告、一张带坐标的截图，以及第 39 课可直接使用的 ECO 记录。
- 上机使用项目授权的 Innovus 20.10 Legacy 环境。桌面练习使用 `stage3_block` 的教学报告和交接表。真实界面截图标有原始来源、版本或工程名。
- [下载统一项目实训包](/downloads/stage3-innovus-lab.zip) · [阶段三交接顺序](/lesson/03-01-innovus-plan/#practice)
:::

:::note leon 项目脚本
**07 段第 75–98 行**　对照 `saveDesign`、`verify_drc`、`verifyConnectivity`、删除 Route Blockage 和 `checkPlace` 的先后。原稿的保存发生在删除预留之前。如果在内存里删掉预留再检查，交给 ECO 的快照和该检查所看的数据库可能不一致。本课先确认最终约束状态，再收集同版报告和快照，并另记天线及寄生提取的实际运行状态。

[打开本课对应的逐行注释](/lesson/03-01-innovus-plan/#leon-route)
:::

:::scene 昨天标出的布线错误，今天打开数据库为什么找不到了？
报告里的标记是一次检查留下的定位信息。要重现它，至少要知道用的是哪版版图、哪条规则、哪层金属和哪个坐标范围。编号可能随重跑改变。
:::

:::goal 在新会话复现一个标记，留下下一课能继续修的记录。
:::

:::term Checkpoint | 数据库快照
可以在下一次 Innovus 会话恢复的工程状态。归档时保留恢复入口、配套数据和对应 Run ID。
:::

:::term DRC Marker | 几何违例标记
工具在版图上显示的规则违例位置。用规则名、涉事对象和坐标将标记与几何检查报告对应起来。
:::

:::term Bounding Box | 外接矩形
用最小和最大坐标围住目标图形的矩形。定位时以报告给出的边界和单位为准，放大之后继续确认实际形状。
:::

先理解今天为什么保留一份带问题的库。第 37 课得到的是当前实现，工程师需要从这个版本复现并修复一条具体违例。只有输入和检查条件固定，才能判断第 39 课的改动是否真正有效。

| 记录 | 能证明什么 | 不能证明什么 |
|---|---|---|
| 规则与 BBox | 复核哪一处几何 | 整条网已连通 |
| 连通报告 | 端点是否被正确连接 | 过孔间距或天线满足要求 |
| 同版 RC 和时序 | 当前路径在该场景的裕量 | 修改后的路径仍有同样裕量 |

把问题写成一句能交接的话，例如“在 CH-01 出口，按本次规则集重新检查这对过孔，确认间距标记能在新会话重现”。把规则名、层、坐标与 Run ID 填入记录表。缺少其中任何定位信息，就先补证据。

### 一、恢复布线结果，锁定验收口径

**先看例子**　昨天编号 17 是通道入口的金属间距问题。今天重跑后，编号 17 变成别处的过孔问题。先按规则、层、坐标和相关网络去找昨天那一处，再判断它是否消失。

从[第 37 课](/lesson/03-66-innovus-lesson35/#l37)完成 Post-Route 初检的快照启动一个新会话。使用项目的恢复脚本或 File → Restore Design。恢复后核对窗口标题中的工程名和还原入口，并记下实际 Run ID、工具版本和物理填充状态。归档之前定好以下口径。

| 核对项 | 要抄下来的信息 | 交给第 39 课的原因 |
|---|---|---|
| 数据库身份 | Top、快照路径、Run ID、Innovus 版本、最后一次物理更改 | 确认每份报告与这份版图同版 |
| 检查范围 | 规则文件或模式、检查窗口与层、报告数量上限 | 比较同一个窗口；全芯片复验还要核对规则和报告是否被截断 |
| 时序条件 | SDC/MMMC 版本、Setup/Hold 活动 View、RC Corner、SI 模式、时钟传播和单位 | 修前修后使用相同分析条件，并分别取不同视图的结果 |
| 制造状态 | Filler、Metal Fill 与密度报告是否已产生 | 填充会改变几何和寄生；此处登记状态供第 40 课复验 |

:::fig stage3-lab-aust-routed-markers.png | 图 38-1　AUST 实验中已载入布线结果的 Innovus 21.18。①核对标题栏中的设计。②点击 Violation Browser 图标。③在右侧检查 Violation 和相应图层的可见性。
30,3
85,17
90,36
:::

### 二、从报告定位同一个 Marker

**跟做提示**　用恢复后的数据库重新执行同范围检查。定位标记后截取周围两条线和层名，记下边界框、规则及运行版本。若找不到，先比对检查范围和报告时间。

1. 先执行项目的几何检查，再打开 **Tools → Violation Browser**。在左侧展开几何类别，找到与报告对应的规则。实验图中是 Metal Short。本课上机练习选的是一条 Via 间距违例。
2. 在右侧选中一条记录，启用 **Auto Zoom**。看 **Description** 和报告里的 Rule ID、BBox、层、对象与实际/要求间距。若列表横向截断，滚动查看另一对象及位置。先确定记录指进同一个窗口，再判断是否涉及同一网的两个 Cut 或不同网的两个 Via。
3. 切回版图，只保留涉及的 Cut 层及上下两层金属可见。点选一段线或一个 Via，核对网名、层、坐标和对象属性。保存一张看得到报告定位关系的截图，并记录目标网和邻网。图中的两段金属看起来连在一起时，仍要用连通报告确认。

:::fig stage3-lab-aust-violation-browser.png | 图 38-2　AUST 的真实 Violation Browser。①展开 Geometry 下的规则树。②在 Violation 列表选一条。③读取 Description/BBox。④启用 Auto Zoom 回到版图。图中展示 Metal Short。
17,31
70,39
26,56
12,76
:::

:::fig stage3-lab-aust-wire-attributes.png | 图 38-3　AUST 真实 Attribute Editor。①回到版图选择局部线段。②核对 Net Name 与 Bounding Box。③核对 Routing Layer 和 Wire Status。图中是来源工程的 Y[3]。
44,43
61,34
61,54
:::

截图来自 [AUST VLSI II Lab，PDF 第 117、125 页](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=125)。Violation Browser 中记录与版图可双向定位，详情字段会随检查类别和版本变化。参见 [Cadence Innovus 19.11 用户指南，第 1231–1233 页](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1231)。

### 三、归档五类证据，再验证快照能恢复

从实训包根目录加载 `route-review.tcl`。先按本机帮助和项目指南确认 DRC、天线、提取设置、活动视图已准备好。脚本把各类报告放在同一个 Run ID 下，遇到重名目录会停止。用独立练习目录保存快照，包含 `saveDesign` 生成的恢复入口和全部配套数据。

```tcl
# 在实训包目录的 Legacy Innovus 会话中运行，先载入第 37 课数据库并核对项目检查设置。
source route-review.tcl ;# 加载第 38、39 课共用的证据归档过程，此行只定义过程。
stage3_collect_route_evidence reports/l38_route_base ;# 对当前布线数据库运行检查、重新提取 RC，并归档 Setup/Hold。
file mkdir checkpoints ;# 为本次练习的可恢复数据库准备独立目录。
saveDesign checkpoints/l38_eco_base.enc ;# 保存与 l38_route_base 报告对应的快照并保留配套数据。
```

| 产物 | 检查动作 | 验收时看哪一项 |
|---|---|---|
| `drc.rpt` | `verify_drc` | 检查范围完整，能说清目标规则、网、层和坐标 |
| `connectivity.rpt` | `verifyConnectivity -type all` | 分别核对信号和 PG，定位 Open、Short 或未接端点 |
| `antenna.log` | `verifyProcessAntenna` | 核对执行状态与适用规则，保留目标网对应记录 |
| `extract.log` | `extractRC` | 对照实际配置和运行状态，确认报告使用当前版图的寄生 |
| `setup/`、`hold/` | 两次 `timeDesign -postRoute` | 同时记录 WNS、TNS、违例数和路径覆盖；按 View 核对时钟和输入 |

:::fig stage3-lab-aust-postroute-hold.png | 图 38-4　AUST 的真实 Innovus Post-Route Hold 输出。①确认活动 Hold View。②看 WNS、TNS 和单位。③最后看 All Paths。图中 All Paths 为 0，需要确认该设计实际应该覆盖哪些路径。
23,27
44,60
48,77
:::

截图来自 [AUST Post-Route Hold 实验，PDF 第 118 页](https://aust.edu/lab_manuals/EEE/EEE%204232_VLSI-II.pdf#page=118)。工具已执行但报告缺失时先查日志。缺少许可或配置时登记 `NOT RUN`、原因和补验责任人。项目验收继续核对真实覆盖和获准豁免；外部 LVS 与最终签核见第 41 课。

开一个新 Innovus 会话恢复基线。用归档 Marker 数据或相同 DRC 设置重现目标违例，拍下同一窗口，核对层、对象、BBox 和活动 View。几何检查可能在会话里累积局部 Marker 更新。截完图要把同次运行的报告一起归档，复验使用相同范围。参见 [Cadence Innovus 19.11 用户指南，Viewing Violations](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=1231)。

:::pitfall 把另一次运行的报告当成本次基线
布局和报告的日期接近，但报告中没有当前 Marker 或提取日志引用旧数据库。记录物理改动及 Run ID，再从当前版本重新采集。检查采集日志和新会话恢复结果都指向同一份布局。
:::

### 四、在同一个 CH-01 宏角决定移交什么

取出[第 16 课的观察框](/lesson/03-45-innovus-lesson14/#practice)和第 35 课的跨区网清单，按物理坐标和网名定位。现在可以用真实线段和过孔回答当时的问题。先看目标窗口，再向外看一圈，防止绕行把问题带到邻区。

| 试布线后的证据 | 怎样判断 |
|---|---|
| 原来 H 缺 5，现已连通，邻区没有新增违规，相关路径也满足预算 | 原预测的风险在本版得到缓解，保留线段截图和检查范围 |
| 没有 Open，但总线沿宏绕远，关键路径明显变慢 | 查同一视图、同一端点的提取后线延迟、过孔和串扰。比较方案时固定 RC 与分析设置 |
| 多个相邻窗口反复出现开路或密集短路 | 回查连续通道、PG 占用和跨区总线，评估回到 Floorplan 的代价 |
| 仅一处过孔间距违规，周围仍有合法候选位置 | 留下目标网、邻网、层和规则，交给第 39 课做局部 ECO |

早期模型和布线后提取模型不同，直接相减不能把所有时序变化归到拥塞。以下实训样本独立计数。

| 本课桌面案例 | 作为基线登记 |
|---|---|
| 对象 | `CH-01-OUT` 宏角，`net_bus[3]`，一处 Via Spacing Marker |
| 当前几何与连通 | 目标窗口 Marker 为 1，信号 Open 为 0 |
| 当前时序 | `func_slow` Setup WNS +14 ps；`func_fast` Hold WNS +8 ps；另核对扫描视图 |
| 移交问题 | 先在独立副本试一处换层点，比较目标 Marker、邻网以及同条件 Setup/Hold |

上表是实训包 `macro_corner_via` 的教学样本。它提供报告判断的数据，实机 BBox、Rule ID、层名、实际间距和截图写入 `cases/route-eco-review-template.md`。交接状态记为「基线可恢复，目标待修」，留住供下一课复验的真实物理证据。

:::lab 第 38 课交付
提交可恢复的基线、五类证据和一条待修记录。记录需包含目标网、邻网、规则、两层坐标、快照名与分析条件。桌面练习可填写样本中的已知信息并列出现场还要补采的字段。
:::

:::quiz
两次报告都只剩一处错误，能说完全没有进展吗？|要比较具体位置和规则。旧错误可能已修复，同时出现一处新错误。分别记录消除和新增的项目。
记录了宏角位置，下一位同事还需要哪些字段？|规则名、涉及网与层、BBox、快照与报告的 Run ID，以及使用的检查范围。
几何报告出现 Via 间距违例，连通检查为零 Open，两者有矛盾吗？|两类检查回答不同问题。电气路径可能连接完整，但两个 Cut 之间仍违反几何间距规则。
同一份 Hold 报告显示零违例和零路径，该先确认什么？|应核对该 View 的时钟、约束和预期路径数量，确认覆盖范围。
恢复同一个快照却看不到上次的 Marker，怎么排查？|确认报告版本、规则、窗口、层和过滤条件。加载归档标记或以同一设置重跑检查，核对坐标和对象。
:::

:::check
- 能从违例列表定位同一处版图，并区分几何间距与电气开路。
- 能用同一个 Run ID 追到数据库、RC、DRC、连通、天线与 Setup/Hold。
- 能恢复基线并重现一条报告记录，说明哪一步可以交给 ECO。
:::
