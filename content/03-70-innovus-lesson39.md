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
