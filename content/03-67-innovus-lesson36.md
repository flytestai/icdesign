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

:::goal 能在布线数据库中定位一处违例，保存带同版报告的可恢复快照，并交给 ECO 工程师复现。
:::

:::scene 布线工程师发现宏角有一处 Via 间距违例。下一位同事需要复现相同位置，再判断能否局部调整。你要交给他同版的数据库、报告、规则和坐标。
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

### 一、恢复布线结果，锁定验收口径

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

把第 11、16 课的宏通道坐标和报告拿来比对。若多个紧邻窗口在同一层同时出现违例，回查通道的真实容量和 PG 占用。若仅宏角一处存在规则冲突、周边有候选接入点，则把这一处交给第 39 课做局部修复。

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

[进入第 39 课，用同一个基线做一次 ECO](/lesson/03-68-innovus-lesson37/#l39)
