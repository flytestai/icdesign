---
id: 03-41-innovus-lesson10
no: 42
stage: 3
title: 第 10 课时｜Powerplan 进阶：PG Via 与 Special Route
en: Lesson 10: Powerplan Advanced
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课画完 Ring 和 Stripe，本课做连接。核心是 PG Via 与 Special Route：Via 数量怎么估算（I=P/V → Req≤ΔV/I → N≥Rvia/Req，并联越多单 Via 电流越小）、阵列设计八参数、五种实现方式（单个/stacked/staggered/via farm/cross-point reinforcement）、版图细节（Enclosure/Spacing/Cut Array/Metal Overlap/Keepout）、sroute 八步流程、多电压域与 AON 等复杂场景、五类验证（连通性/静态IR/动态IR/EM/DRC）、七种优化手段与设计 Checklist。
---

## 第 10 课时｜Powerplan 进阶：PG Via 与 Special Route {#l10}

:::goal 能解释 PG Via 为什么必须「打一片」而不是打一个（电流容量与电阻）；能说清 Via Array 与 Via Stack 的区别，以及什么时候需要 stack；能说出 sroute 要连哪几类目标（Follow Pin / Macro Pin / Ring / Stripe / Pad）；能解释 Standard Cell 的 Follow Pin 是怎么形成的、为什么它天然就和单元引脚对齐；能查 Macro 的 PG Pin 名称不一致时怎么映射；能用 verifyPowerVia / verifyConnectivity / verify_drc 三条命令分别检查不同的东西。
:::
:::scene 上一课把 Ring 和 Stripe 画出来了，但版图上它们**互不相通**——Ring 悬在四周、Stripe 穿过中间、单元下面还没有电。这一课做的是「接线」：用 Via 把上下层金属连起来，用 sroute 把电真正接到每一行单元和每个 macro 的引脚上。**画得再漂亮的 PG，不通电就是一堆装饰。**
:::

### 一、回顾：为什么 Ring / Stripe 之后还要做连接？

上一课已经创建了 Core Ring 和 Power Stripe。但 Ring / Stripe 只是电源网格中的金属结构。要让标准单元和 SRAM 真正获得电源，还需要通过 Via 和 Special Route 把不同金属层、标准单元电源轨和 Macro PG Pin 接起来。

| 对象 | 作用 | 本课要完成的连接 |
|---|---|---|
| Global Net Connection | 把实例 PG Pin 映射到 VDD / VSS 逻辑网络 | 确认标准单元和 Macro 的 PG Pin 都映射正确 |
| Power Ring / Stripe | 建立外围主干和 Core 内部供电网格 | 确认同网金属交叉点有合适 Via |
| PG Via / Via Stack | 连接不同金属层上的同一 PG 网络 | 检查相邻层和跨层 Via 是否完整 |
| Follow Pin | 标准单元 Row 内的 VDD / VSS 电源轨 | 将 Row 电源轨连接到 Stripe / Ring |
| Macro PG Pin | SRAM / ROM 等宏单元的电源引脚 | 将 Macro 的每个 PG Pin 连接到对应 PG 网格 |

**完整连接路径** Core Ring ↔ Power Stripe ↔ PG Via ↔ Follow Pin ↔ Standard Cell PG Pin；Macro 侧则是 Ring / Stripe ↔ PG Via / Special Wire ↔ Macro PG Pin。不同项目的实际层号和拓扑由 PDK、LEF 与电源规划决定。

:::fig pgv-overview.jpg | 图 10-1 本课全貌。左上「为什么要关注」四条（降低垂直阻抗/分散大电流/保障可靠性/落地实现关键）、右上「位置」立体图（PG Via 阵列、Special Route 连接、Macro 电源引脚、Power Ring/Stripe、Std Cell Rails）、左下「核心关注指标」四项、右下「本套将讲解」六块内容。
:::

**先说清楚这一课和上一课的分工**

```text
上一课（第 9 课）：画金属 —— Ring 和 Stripe 画在哪、多宽、多密
这一课（第 10 课）：做连接 —— 把画好的金属真正连起来，让电通得到
```

**这个区别很重要**：金属画好了不等于电通得到。**中间缺了 Via 和 Special Route，版图上看着有电源网，实际是断开的。**

**为什么必须专门关注这件事——四条理由**

| # | 理由 | 机制 |
|---|---|---|
| 1 | **降低垂直阻抗** | 跨层连接决定电源网的垂直通路能力，有效降低不同金属层之间的等效阻抗 |
| 2 | **分散大电流** | 通过 Via 阵列（多孔并联）分担电流，避免单点过流和电流瓶颈，提升载流能力 |
| 3 | **保障可靠性** | 降低 EM（电迁移）风险，减少局部发热、提升热点区域的供电稳定性与长期可靠性 |
| 4 | **落地实现关键** | Special Route 负责把 ring / stripe / macro pin / rail 真正连通，确保电源网络在全芯片范围内形成低阻、连续的通路 |

**第 4 条是本质**：前面画的都是「悬空的金属」，**只有做完 sroute，它们才成为一张网**。

**右上那张图，把五个对象的位置标得很清楚**

| 对象 | 位置 | 作用 |
|---|---|---|
| **PG Via 阵列** | 层与层之间 | 多层金属间的电源 Via 阵列，提供低阻、大电流的垂直连接 |
| **Special Route 连接** | 贯穿各层 | 按规则布线的电源金属（含过孔/转接），把 ring/stripe/macro pin/rail 可靠连通 |
| **Macro 电源引脚** | macro 边缘 | IP/宏单元的 VDD/VSS 引脚，通过 Special Route 接入 PDN |
| **Power Ring / Stripe** | 顶层与中层 | 芯片级或区域级的电源环/电源条，构成横向低阻电源骨干网络 |
| **Std Cell Rails** | 最底层 M1 | 标准单元电源轨（VDD/VSS），为单元提供就近、均匀的供电 |

**核心关注指标（四项，本课就是围绕这四项展开）**

| 指标 | 关注什么 |
|---|---|
| **Via 电阻 / 等效阻抗** | 单个 Via 的电阻及跨层连接的等效阻抗，影响 IR Drop 与全芯片供电均匀性 |
| **Via 电流密度** | 通过的单位面积电流（J = I/A），需满足工艺 EM 规范，避免电迁移失效 |
| **Via 数量与冗余** | 根据电流需求配置足够的 Via 数量，并设计合理冗余（如 N+1 / N+M），提升可靠性与容错能力 |
| **连接覆盖率** | ring / stripe / macro pin / rail 等关键电源节点的实际连通覆盖率，避免断连或局部高阻 |
| **DRC/DFM 合规性** | 满足工具与工艺的检查规则（如最小 Via 数量、间距、包围、stack 规则等），兼顾可制造性与良率 |

**这五项里，前三项是"电学"，后两项是"几何"**。电学不够 → IR 超标；几何不对 → DRC 报错或制造失败。**两头都要顾。**

:::term PG Via | 电源地过孔
连接上下两层金属的垂直通路，专用于电源网络。和信号 Via 的区别是：**电源 Via 要打一片（array），不是打一个**——单个 Via 的载流能力有限，电流大时会因 EM 烧断。
:::

:::term Via Array | 过孔阵列
在一片区域里密集排布多个 Via，并联增加载流能力、降低连接电阻。电源连接必须用 array，不能靠单个 Via。
:::

:::term Via Stack | 过孔堆叠
连续穿多层（如 M1→M2→M3→M4）的一串 Via。当需要从很低的层跨到很高的层时，用 stack 比在同层绕线更省面积，但要注意工艺是否允许直接堆叠（有些工艺要求错位）。
:::

### 二、PG Via、Via Array 与 Via Stack

Via 是连接相邻金属层的导电通孔结构，包含 Cut（通孔）以及上下金属层的 Enclosure（包围区域）。PG Via 用于连接同一电源网络在不同金属层上的形状，例如 VDD Stripe 与 VDD Ring。

:::fig pgv-basics.jpg | 图 10-2 PG Via 基础概念。左上「什么是 PG Via」四条（定义与范围/作用/与信号 Via 的区别/关键要素）、右上「典型电流路径」五级剖面（Bump→Top Metal Ring→Stripe/Mesh→PG Via 阵列→Macro Pin/StdCell Rail）、左中六种 Via 类型（单个/Stacked/Array/Rail 接入/Macro Pin 接入）、左下七个必懂术语、右下「设计目标」五条 + 多 Via 并联的分流示意图。
:::

**这张图最值得看的是右上那条电流路径**

```text
Pad / Bump（VDD/VSS 从封装进来）
  ↓
顶部金属环（Top Metal Ring）
  ↓
Stripe / Mesh（电源条/网格）
  ↓
PG Via 阵列（跨层导通）← 本课重点
  ↓
Macro Pin / Std-Cell Rail（终端供电）
```

**图里红蓝两条线要分清**：红色是 **VDD 电流路径**（从 bump 进来到单元），蓝色是 **VSS 电流路径**（从单元出去回封装）。**两者方向相反，但结构完全对称。**

**为什么强调"对称"** 因为 VSS 的阻抗和 VDD 一样重要。很多人只优化 VDD，结果地弹（ground bounce）很严重。

**六种 Via 形式（这是本课要分清的核心）**

| 类型 | 结构 | 用在哪 |
|---|---|---|
| **单个 Via** | 单个金属层间的垂直导通孔 | 提供跨层的电流通路 |
| **Stacked Via（Via Stack）** | 多个 Via 在垂直方向串联堆叠，实现从高层到低层的连续导通 | 跨多层时用 |
| **Via Array（阵列）** | 多个 Via 并联排列，用于增大总的导通截面积，提升载流能力 | 大电流、低阻 |
| **Rail 接入（供电轨）** | Via 从下层金属连接到宏/标准单元的电源轨（VDD/VSS Rail），将电源均匀分配到局部网络 | 接单元 |
| **Macro Pin 接入** | Via 直接连接到宏单元的电源引脚（Macro Pin / Power Pin），为大功耗 IP 提供充足、低阻的供电通路 | 接 macro |
| **Via Farm** | 大面积密排的 Via 阵列（后面详解） | 主干、高电流路径 |

**七个必懂术语**

| 术语 | 含义 |
|---|---|
| **VDD / VSS** | 芯片的电源（VDD）与地（VSS）网络，是 PDN 的两大供电网络，为所有电路提供工作电压和回流路径 |
| **PG Via** | 用于 VDD / VSS 的电源/地通孔，是 PDN 中的跨层导通单元 |
| **Via Stack** | 在垂直方向将多个 Via 串联堆叠，连接多个相邻或不相邻的金属层，形成连续的跨层通路 |
| **Via Array** | 多个 Via 按阵列形式并列放置，增大总截面积，提高载流能力，并降低等效电阻 |
| **Enclosure** | 金属对 Via 的包围（包边）规则，即 Via 边缘到金属边缘的最小包围距离，用于保证工艺与可靠性 |
| **EM（电迁移）** | 指在大电流作用下金属原子迁移，导致金属变窄、开路或失效的可靠性问题 |
| **Current Sharing（电流分担）** | 指多条并联通路（如 Via Array）共同分流总电流，使每个 Via 承担的电流降低，从而提升可靠性 |
| **Redundancy（冗余）** | 冗余设计，通过增加 Via 数量或多条并联路径，提供电流与可靠性的裕量，降低单点失效风险 |

**右下角那张「多 Via 并联分流」示意图，说清了本课最核心的物理原理**

```text
        ↓ Itotal（输入总电流）
   ┌────┬────┬────┬────┐
   │Via │Via │Via │Via │   ← 4 个 Via 并联
   └────┴────┴────┴────┘
        ↓ 每个只承担 Itotal/4
```

> **并联 Via 越多，单 Via 电流越小。**

**这句话为什么重要** 因为 **EM 看的是"单个 Via 的电流密度"，不是总电流。** 总电流 100mA 看起来不大，但如果只有一个 Via，它就要独自承担 100mA，可能直接烧断；分成 10 个 Via，每个只承担 10mA，完全安全。

**这也是为什么"Via 数量"是核心指标之一**——它直接决定每个 Via 的电流负担。

**设计目标五条**

| 目标 | 具体要求 |
|---|---|
| **低电阻** | 减小 PG Via 及其连接通路的等效电阻，降低 IR Drop（压降），保证供电电压稳定 |
| **大载流能力** | 提供足够的截面积与并联数量，满足芯片最大工作电流及峰值电流需求（含裕量） |
| **均匀电流分担** | 通过合理的 Via 数量、分布与布局，使阵列内各 Via 电流尽可能均匀，避免局部过热 |
| **低 EM 风险** | 控制单个 Via 的电流密度，低于工艺 EM 限值，并通过并联、合理尺寸与冗余提升可靠性 |
| **满足工具规则** | 符合 PDK / 工艺设计规则（DRC/DFM），如 Via 尺寸、最小间距、Enclosure、Stack 规则与最大电流密度等 |

**注意第三条「均匀电流分担」**

它说的是**阵列内部各 Via 之间要均匀**，不只是阵列整体够大。如果电流全挤在阵列边缘的几个 Via 上（因为电流从那边进来），中间那些 Via 几乎不分担，**实际有效数量远小于设计数量**。

**这解释了后面为什么要"在电流汇聚点加密"**——不是简单堆数量，而是**在电流真正流过的位置加密**。

:::fig stage3-l10-1.png | 图 10-3 AI 生成的 PG Via / Via Array 概念图。颜色用于区分 VDD、VSS 和 Via，不代表实际工艺层颜色。
:::

| 名称 | 含义 | 典型用途 |
|---|---|---|
| Single Via | 单个 Cut 连接相邻金属层 | 低密度连接或 PDK 允许的连接位置 |
| Via Array | 多个 Cut 按阵列排列 | 降低连接电阻、提高电流承载能力与冗余度 |
| Via Stack | 跨越多个金属层的连续 Via 组合 | 连接较低层 Follow Pin 与较高层 Stripe / Ring |

#### 2.1 Via 设计需要考虑什么？

- Via Rule / Cut Layer：必须来自当前 PDK / LEF 中定义的合法 Via 或 Via Rule。
- Enclosure：上下金属对 Via Cut 的包围尺寸必须满足工艺规则。
- Cut Spacing：阵列中相邻 Via Cut 的间距必须满足 DRC。
- Via Array：多 Cut 通常有利于降低等效电阻、提高电流承载能力，但会占用更多金属与布线空间。
- 同网原则：只在同一电源网络的金属形状之间建立 Via；VDD 与 VSS 之间绝不能误加 Via。

**不要手工猜 Via 尺寸** Via 的 Cut Size、Enclosure、Spacing 和 Cut Class 由 PDK / LEF / Via Rule 决定。不要照抄其他工艺的 2×2 或 3×3 Via 参数作为签核规则。

**2.1.1 先进工艺的第三条路：Via Pillar（超级通孔柱）**

上面讲的三个概念（Single / Array / Stack）都是「通用情况」。到了**先进工艺（7nm 以下）**，传统做法会遇到瓶颈，于是发展出一种新结构。

**先说传统做法为什么不够用**

> **传统的逐层换位**：每层走一小段金属 → 打个 Via → 换到下一层，一层层往上/往下挪。

问题在于：

| 问题 | 说明 |
|---|---|
| **金属层数暴增** | 先进工艺有 10~16 层金属，逐层打 Via 的**电阻累积**巨大 |
| **Via 越来越小** | 小尺寸下 Via 自身的电阻和 EM 都成了瓶颈 |
| **每层规则更苛刻** | 每层的 Via 面积、间距规则都更严格，能放的地方越来越少 |
| **M1 极窄** | std cell 用的 M1/M2 电源轨非常窄，**供电最容易在这里崩** |

**具体表现：每一层都要「横移一小段」**

```text
传统逐层换位（侧视图）：

M8                 [via]
M7        [via]
M6   [via]
M5 [via]          ← 每层都要横向挪一点，才能找到合法位置
...
M1 [via]
```

每层横移的那一小段金属，**串联进额外的电阻**，而且是 EM 的「窄脖子」——电流挤在这一小段上，最容易迁移断裂。

**Via Pillar 怎么解决：一条竖直的柱子，一钻到底**

:::fig pp-viapillar-vs-traditional.png | 图 10-4 左：传统逐层换位，每层横移找位置。右：via pillar，所有层落在同一垂直线。对比看两边的 Via 轨迹——左边是斜的，右边是直的。
:::

> **从顶层粗金属，用一长串首尾对齐、连续叠放的 Via 直接「钻」到 std cell 附近的低层，中间不拐弯、不换位置，像一根竖直的金属柱一样把电送下去。**

| 对比维度 | 传统逐层换位 | **Via Pillar** |
|---|---|---|
| 落点 | 每层横移，位置不断变化 | **所有层同一落点（首尾对齐）** |
| 中间金属段 | 每层都要走一小段 | **不需要，Via 直接叠起来** |
| 串联电阻 | 累积大（每层都加） | **小（只有 Via 本身）** |
| EM 瓶颈 | 每层的横移段都是窄脖子 | **没有窄脖子** |
| 占用面积 | 分散在各层 | 集中在一根柱子上 |

**Via Pillar 的本质是「用大量并联的 Via 换掉串联的金属段」**

```text
电阻对比：
传统：R = R_via1 + R_金属段 + R_via2 + R_金属段 + ...   （串联累加）
Pillar：R = R_via_total  （大量并联）÷ N                （并联分流）
```

**Via 阵列为什么越往下越小**

实际工艺里，Via Pillar 允许（也常常必须）**从上往下逐层收缩**：

:::fig pp-via-array-shrink.png | 图 10-5 真实工艺里 Via Pillar 的逐层收缩。M8→M7 是 4×4 阵列，一路收到 M2→M1 只剩 1×2。因为上层金属宽、下层金属窄，Via 阵列必须跟着金属宽度收窄。
:::

| 层间 | Via 阵列 | 为什么 |
|---|---|---|
| M8→M7 | 4×4 | 顶层金属最宽，能放最多 Via |
| M7→M6 | 3×3 | 往下开始变窄 |
| M6→M5 | 3×3 | — |
| M5→M4 | 2×2 | — |
| M4→M3 | 2×2 | — |
| M3→M2 | 2×2 | — |
| **M2→M1** | **1×2** | M1 极窄，只能放两个 |

**为什么要收缩** 因为下层金属更窄，放不下那么多 Via。硬放会违反 Enclosure（金属对 Via 的包围）规则。**这就是为什么 Via Pillar 不是一根粗细均匀的柱子，而是一个「上粗下细」的锥形结构。**

**这个结构直接解决了 M1 的瓶颈**

回想刚才说的问题：「M1 极窄，局部 IR Drop 严重，供电最容易在这里崩」。

Via Pillar 的做法是：**从顶层一路用最大的 Via 阵列压下来，到 M1 之前一直保持尽可能大的并联量**，把电「灌」到最靠近 std cell 的地方。这样 M1 那一段要承担的电流就小了。

**什么时候该用 Via Pillar**

| 场景 | 建议 |
|---|---|
| 7nm 以下先进工艺 | **通常必须**，因为 M1 瓶颈严重 |
| 40nm 等成熟工艺 | 一般不需要，传统 Via Stack 够用 |
| 大电流区域（如 CPU core） | 优先考虑，降低局部 IR |
| 顶层到低层跨度很大的连接 | 优先考虑，避免逐层换位的电阻累积 |

**工具里的对应设置** 不同工具版本叫法不同（有的叫 `via pillar`，有的通过 stacked via 的 mode 配置），具体要看项目 flow 和 PDK 支持。**本课不深入到具体命令，知道这个概念和它的物理意义就够了**——真正写这块脚本的是 DFP 团队。

#### 2.1.2 Via 阵列怎么设计？参数、估算公式与工程经验

Via 数量不是"越多越好"，也不是"凭感觉给"。这一节讲**怎么算、怎么布**。

:::fig pgv-array-design.jpg | 图 10-6 Via 阵列设计。左上「关键参数」八项（cut size / rows×columns / pitch / enclosure / stack depth / keepout / 冗余数量 / 局部加密区）、右上「估算思路」四个公式、左下「设计作用与效果」四步演进（单个→2×2→4×4→堆叠 Via Farm，压降 1/4→1/16）、下中「过少/适中/过密」三档对比、右下五条工程经验。
:::

**关键参数八项（每一项都影响电阻或 DRC）**

| 参数 | 含义 | 影响 |
|---|---|---|
| **Via cut size** | 单个 Via 的开孔尺寸（如 0.10μm × 0.10μm） | 影响单 Via 电阻、承载电流能力与工艺规则 |
| **Rows × Columns** | Via 阵列的行数 × 列数（如 4×4） | 决定 Via 总数 N 及阵列覆盖面积 |
| **Pitch** | 相邻 Via 中心的间距（中心距） | 影响阵列密度、电流分布均匀性及 DRC 约束 |
| **Enclosure** | 金属对 Via 的包围（延伸）尺寸 | 满足工艺规则并保证 Via 与金属的良好连接 |
| **Via stack depth** | Via 的垂直堆叠层数（跨越的金属层数） | 影响垂直电阻与总传导能力 |
| **Keepout / Spacing** | Via 与其他 Via / 走线 / 器件的最小间距与禁布区域 | 用于避免短路、耦合与 DRC 违规 |
| **冗余数量** | 在需求基础上额外增加的 Via 数量，提供裕量 | 提升可靠性与抗风险能力（如 +10% ~ +30%） |
| **局部加密区域** | 根据电流热点（如大电流宏、主干交汇点等）设置更高 Via 密度的区域 | 实现局部强化的电源连接 |

**这四个估算公式（本课最实用的部分）**

```tcl
# (1) 总电流：功耗除以电压
I = P / V

# (2) 单个 Via（或单位截面）的电流密度
J = I / (N × A)        # N 是 Via 数量，A 是单 Via 有效导电面积

# (3) Via 阵列的等效电阻（近似）
Req ≈ Rvia / N         # Rvia 是单个 Via 的电阻

# (4) 电源在 Via 上的压降
ΔV ≈ I × R              # R 为所考虑路径的等效电阻（如 Via 阵列的 Req）
```

**这四个公式怎么串起来用**

```text
已知功耗 P、电压 V  →  (1) 算出总电流 I
已知电流 I、允许压降   →  (4) 反推需要多小的 Req
已知 Req 要求          →  (3) 算出需要多少个 Via（N = Rvia / Req）
已知 N 和单 Via 承载   →  (2) 校验电流密度是否低于 EM 限值
```

**举个完整例子**

```text
设：某宏单元功耗 200mW，电压 0.9V，单 Via 电阻 Rvia ≈ 5Ω
    允许该段压降 ΔV = 20mV

(1) I = 0.2W / 0.9V ≈ 222mA
(4) 要求 Req ≤ ΔV / I = 20mV / 222mA ≈ 0.09Ω
(3) N ≥ Rvia / Req = 5Ω / 0.09Ω ≈ 56 个
   → 至少需要 56 个 Via，考虑 20% 冗余 → 约 68 个
(2) 校验：若单 Via 允许电流 5mA，56×5mA = 280mA > 222mA ✓ 安全
```

**这个例子的价值**：它说明**Via 数量是可以算出来的**。算出来要 68 个，你只给 20 个就一定压降超标；给 500 个就浪费面积、还可能挤压布线。

**注意这是"概念性估算"** 图里明确说了：

> 上述公式为**概念性估算**，用于设计初期的数量评估与趋势判断，实际设计中还需结合工艺 PDK 规则、版图寄生提取与 EM/IR 分析结果进行校核。

**所以流程是：先用公式估个数 → 画出来 → 跑 EM/IR 验证 → 迭代。**

**左下四步演进，看清"并联"的收益**

| 阶段 | Via 数量 | 压降 | EM 风险 |
|---|---|---|---|
| 单个 Via | 1 | **ΔV 较大** | **EM 风险高** |
| 2×2 阵列 | 4 | **ΔV 约降为 1/4** | EM 风险显著降低 |
| 4×4 阵列 | 16 | **ΔV 约降为 1/16** | 电流更均匀，EM 余量更充足 |
| 堆叠 Via Farm（多层堆叠） | 更多 | 进一步降低通路电阻 | 提升垂直连接能力与整体可靠性 |

**为什么是 1/4 和 1/16** 因为 `Req ≈ Rvia / N`：
- 1 个 → Req = Rvia
- 4 个 → Req = Rvia/4（压降也降到 1/4）
- 16 个 → Req = Rvia/16

**这是线性关系，非常直观**：Via 数量翻倍，电阻减半。

**三档密度：过少 / 适中 / 过密**

| 档位 | 状态 | 后果 |
|---|---|---|
| **过少（Via 密度不足）** | 压降较大、电流密度高 | EM 风险上升、可靠性不足；不建议用于高电流区域 |
| **适中（推荐范围）** | 在压降、EM 可靠性、布线与资源之间取得较好平衡 | 通常作为优先选择（可结合冗余裕量） |
| **过密（Via 密度过高）** | 带来布线拥挤与资源竞争；更易触发 DRC（间距、密度、金属包围等） | 收益趋于饱和，且可能影响其他关键布线 |

**"过密"也是错的，原因和 Stripe 一样**：收益饱和（N 翻倍但 Req 已经很小，改善不明显），而 DRC 风险和布线挤压是实打实的。

**五条工程经验（书本上没有的）**

| # | 经验 | 建议 |
|---|---|---|
| 1 | **高电流热点多打 Via** | 对大电流模块（如 CPU/GPU/SRAM/PLL 等）及其供电入口、关键电源路径，增加 Via 数量并预留裕量 |
| 2 | **宏 pin 周边 Via 成阵列** | 在宏的源/地 pin 周边以阵列方式布置 Via（如 2×N、N×N），确保均匀、低阻的电源连接，避免局部瓶颈 |
| 3 | **主干交汇点加密** | 在电源主干网络的分支、转角、汇合等交汇点处，增加 Via 密度或扩大阵列规模，降低局部压降 |
| 4 | **尽量使用高层粗金属配合 Via** | 优先利用高层的宽/厚金属（低电阻）作为电源主干，并通过足够的 Via 阵列与下层连接，形成低阻、连续的电源通路 |
| 5 | **兼顾 routing blockage 与 DFM** | 在增加 Via 数量的同时，评估对走线资源（routing blockage）的影响，并满足工艺与 DFM 规则（间距、密度、包围等），避免后续 DRC 与制造风险 |

**第 3 条「主干交汇点加密」值得单独说**

```text
    │
    ├──────  ← 交汇点：电流在这里汇聚/分流
    │
```

交汇点是**电流密度最高**的地方（多条路径的电流汇到一起），也是最容易 EM 失效的地方。**在这些位置加密 Via，性价比最高。**

#### 2.1.3 版图细节：Enclosure、Spacing、Cut Array 与高风险场景

:::fig pgv-impl-detail.jpg | 图 10-7 版图实现细节。左上「常见实现方式」六种（单个/stacked/staggered/via farm/cross-point reinforcement）、右上「版图细节示意」五张平面图（Enclosure 包围/Spacing 间距/Cut Array 阵列/Metal Overlap 金属重叠/Macro 边缘 Keepout）、左下「高风险场景」七类、右下「规划原则」六条 + 电流密度分布对比热图（左边集中红色，右边均匀绿色）。
:::

**六种实现方式（比前面的分类更细）**

| 方式 | 做法 | 特点 |
|---|---|---|
| **单个连接 via** | 最基本的 Via 连接形式，用于小电流或局部补充连接 | 面积小、灵活性高 |
| **stacked via** | 跨多层的 Via **直上直下堆叠**（Via Stack） | 在多层金属间建立低阻、连续的垂直通路 |
| **staggered via** | Via 跨层时**采用错位连接** | 分散局部电流密度，改善可靠性并降低电迁移（EM）风险 |
| **via farm** | 大面积的 Via 阵列（**多行多列**） | 用于高电流路径或 PG 主干间的层间连接，显著降低等效阻抗 |
| **cross-point reinforcement** | 在 **stripe 交点处增加 Via**（或 Via Farm）进行加强 | 降低交汇处的电阻与电流拥挤，提高供电连续性与均匀性 |

**"staggered"（错位）这个概念前面没讲过**

```text
直上直下（stacked）：        错位（staggered）：
  ┌───┐                      ┌─────┐
  │Via│ M4                   │ Via │ M4
  ├───┤                      └──┬──┘
  │Via│ M3                   ┌──┴──┐
  ├───┤                      │ Via │ M3
  │Via│ M2                   └──┬──┘
  └───┘                      ┌──┴──┐
                             │ Via │ M2
                             └─────┘
```

**为什么要错位** 因为直上直下的 Via Stack 会让**所有电流集中在一条垂直线上**，那条线上方的金属层承受的电流密度最高。错开之后，电流分散到不同位置，**局部电流密度下降，EM 风险降低**。

**代价**：错位占用更多面积，而且有些工艺不允许或要求特定错位方式。

**右上的五张版图细节图，逐张看**

| # | 细节 | 关键规则 |
|---|---|---|
| ① | **Enclosure（包围）** | 通过上下层金属对 Via 的包围（E），满足 PDK 要求，确保良好接触与可靠性 |
| ② | **Spacing（间距）** | 相邻 Via 之间需满足最小间距（S），避免制造缺陷与可靠性问题 |
| ③ | **Cut Array（阵列）** | 按 PDK 规定的结构与 Pitch 布局 Via，提升承载能力并满足 DRC/DFM |
| ④ | **Metal Overlap（金属重叠）** | 上下层金属需在 Via 区域保持足够的重叠（O），满足 PDK 的最小重叠尺寸要求 |
| ⑤ | **Macro 边缘 Via Keepout** | 在 Macro 边缘设置 Via Keepout（KO），保持与 Macro 的最小距离，避免应力、DRC 或干扰冲突 |

**Enclosure 和 Metal Overlap 有什么区别**

```text
Enclosure：Via 边缘到金属边缘的距离（金属"包住"Via）
Metal Overlap：上下两层金属之间在 Via 处的重叠范围

两者都要求 ≥ PDK 最小值，但检查的角度不同。
```

**工具 / PDK 规则（四条）**

- **严格遵守 PDK 的 Via 规格**（尺寸、Enclosure、Spacing、Array、Overlap 等）
- **在版图工具中使用标准 Via 单元 / 阵列生成**（如 Via 封装或自动打孔规则），并开启 DRC/DFM 进行物理验证

**为什么不能手工画 Via** 因为 PDK 里的 Via 定义包含了尺寸、包围、间距、阵列规则等一整套约束，手工画几乎必然漏掉某一项，导致 DRC 报错或隐性可靠性问题。

**左下的七类高风险场景（这是"体检表"）**

| 场景 | 问题 | 后果 |
|---|---|---|
| **via 数量不足** | 层间连接的 Via 数量过少 | 导致等效电阻偏高、压降增大，影响 IR Drop 与供电均匀性 |
| **单 via 承载过高** | 单个 Via 承载电流超过工艺的 EM/电流密度限制 | 容易引发电迁移与可靠性失效 |
| **跨层跳接过长** | PG Via 的跨层路径过长或中间层缺少连通 | 导致阻抗偏高，供电路径不连续 |
| **macro 边缘 via 稀疏** | Macro（IP）边缘的 Via 分布过于稀疏 | 造成边缘区域供电不足、局部压降偏大 |
| **受 blockage 影响断连** | 受布线阻挡（blockage / keepout / 不可布区）影响 | 导致 Via 无法按规则部署，出现局部断连或瓶颈 |
| **电源域边界误连** | 在多电源域设计中，Via 跨越域边界或连接到错误的电源网络 | 造成供电路由或隔离失效 |
| **（隐含）Via 行列对齐问题** | 阵列行列未按 PDK pitch 对齐 | DRC 报错、密度不均 |

**「电源域边界误连」是最危险的**——版图上很难发现（两条线看着没碰，但 Via 可能跨了边界），**会导致两个电压域短接**，严重时烧毁器件。**只能靠 LVS 和专门的电源域检查发现。**

**右下的电流密度分布热图，对比非常直观**

```text
左：分布不足（局部热点）        右：局部加强（分布更均匀）
    ┌─────────────┐                ┌─────────────┐
    │   ████      │  红=1.0       │  ▓▓▓▓▓▓▓    │  绿=0.4~0.5
    │  ██████     │  集中在中心    │ ▓▓▓▓▓▓▓▓▓   │  分布均匀
    │   ████      │                │  ▓▓▓▓▓▓▓    │
    └─────────────┘                └─────────────┘
```

**这张图的含义**：同样的总 Via 数量，**分布方式不同，效果完全不同**。集中在中心会导致中心电流密度爆表（红），四周却闲着（蓝）；均匀铺开则每个 Via 都出力，电流密度降到安全区（绿）。

**这印证了前面的"均匀电流分担"目标**——不是数量够就行，**分布也要对**。

**六条规划原则**

| # | 原则 | 说明 |
|---|---|---|
| 1 | **对称化布置** | 在结构与电流分布上尽量对称地布置 Via，减少供电偏斜与热点 |
| 2 | **加强电流汇聚点** | 在电流汇聚、分流或 stripe 交点等位置增加 Via（或 Via Farm） |
| 3 | **确保跨层连续性** | 保证各层之间的 Via 连接完整，形成低阻、可靠的垂直供电通路 |
| 4 | **避免违反 DRC/DFM** | 严格遵守 PDK 的 Via 规则（尺寸、间距、包围、重叠等），确保可制造性 |
| 5 | **预留信号布线资源** | 在满足供电需求的同时，合理控制 Via 密度，避免过度占用走线资源 |
| 6 | **采用冗余提升容错** | 在关键路径或高风险区域增加冗余 Via，提升抗 EM、抗热点与制造波动的能力 |

#### 2.2 Innovus 如何生成 PG Via？

Innovus 的 VIAGEN 特殊 Via 生成引擎会被 addRing、addStripe 和 sroute 等电源规划 / 特殊布线命令调用，并由 Via Generation Mode 控制生成行为。若需要非默认 Via 生成特性，应先查看并设置对应 Mode，再执行动作命令。

```tcl
# 查看当前 Special Route / Stripe Mode（记录项目实际设置）
getSrouteMode
getAddStripeMode
# 示例：限定 Add Stripe 自动生成 Stacked Via 的层范围
# 只有当项目确实需要 M5 到 M7 的 Via Stack，且 PDK 支持时才设置
setAddStripeMode \
    -stacked_via_bottom_layer M5 \
    -stacked_via_top_layer M7
```

以上 M5 / M7 仅为教学示例。实际 Via Stack 的底层、顶层和 Via Rule 必须按项目金属堆栈及 PG 规划决定。

#### 2.3 检查和补充 PG Via

```tcl
# 检查 VDD / VSS 同网金属交叉处是否缺少 Via
verifyPowerVia -net {VDD VSS} \
    -report ../reports/pg_via_check.rpt
# 如需检查指定层范围内的 Via Stack
verifyPowerVia -net {VDD VSS} -stackedVia \
    -layerRange {M1 M7} \
    -report ../reports/pg_via_stack_check.rpt
```

verifyPowerVia 用于检查同一 PG 网络在相邻金属层交叉处是否缺少 Via；-stackedVia 可用于检查 Via Stack。它是报告型检查命令，不会自动替你修复所有缺失连接。

```tcl
# 根据缺失 Via 报告，在指定网络与层之间补充 Via
# 仅在确认缺失位置、同网关系和 Via Rule 后使用
editPowerVia -add_vias 1 \
    -nets {VDD VSS} \
    -bottom_layer M5 \
    -top_layer M6
```

**重要区别** verifyPowerVia 负责发现缺失 Via；editPowerVia -add_vias 1 会修改数据库、补充 Via。修复后必须重新运行 verifyPowerVia、verifyConnectivity 和 DRC 检查。

:::term Via Farm | 通孔农场
大面积、多行多列的密排 Via 阵列。用于高电流路径或 PG 主干之间的层间连接，**显著降低等效阻抗**。相比普通 Via Array，Via Farm 尺寸更大、数量更多，通常铺满整个交汇区域。
:::

:::term Staggered Via | 错位通孔
跨层时 Via **错开位置**而不是直上直下堆叠。目的是**分散局部电流密度**，避免所有电流集中在一条垂直线上，从而降低 EM 风险。代价是占用更多面积，且部分工艺有特定要求。
:::

:::term AON Rail | 常开电源轨
Always-On（常开）电路的独立供电轨（如 VDD_AON）。即使其他域断电，AON 域也要持续供电（用于电源管理、唤醒逻辑、复位控制）。**sroute 时必须作为独立对象专门处理，不能和普通 VDD 混连。**
:::

:::term Test Coverage | 连通性覆盖率
PG 网络中被成功连通的节点占全部节点的比例。**签核要求 100%**——不能存在断连或悬空。这是判断"电是否真的通到每个单元"的最直接指标。
:::

:::term Via Redundancy | 通孔冗余
在电流需求算出的最少 Via 数量之外额外增加的百分比（工程经验值 ≥1.2×，即算出来要 100 个就给 120 个）。用于应对制造波动、电流分布不均和未来 ECO 增加负载。
:::

:::term Via Pillar | 超级通孔柱
先进工艺（7nm 以下）用来替代「逐层换位」的结构：从顶层金属用一长串首尾对齐的 Via 阵列直接叠到低层，中间不横移。本质是**用大量并联的 Via 换掉串联的金属段**，避免每层横移造成的电阻累积和 EM 窄脖子。实际工艺中常做成「上粗下细」的锥形（上层 4×4、下层 1×2）。
:::

:::term Enclosure | 包围
上下两层金属对 Via 的「包边」尺寸，必须满足工艺规则。Via Pillar 越往下阵列越小，就是因为下层金属变窄、放不下那么多 Via，硬放会违反 enclosure 规则。
:::

### 三、Special Route（sroute）：PG 网络特殊布线

Special Route 是 Innovus 用于建立电源 / 地网络物理连接的特殊布线功能。它会根据连接目标、现有 Ring / Stripe、LEF Pin 几何和 Via 规则，生成所需的特殊金属连接与 Via。

:::fig pgv-sroute-flow.jpg | 图 10-8 Special Route 全貌。左上「连接对象」七类（Pad/Bump、Power Ring、Stripe/Mesh、Macro Power Pin、Std Cell Rail、AON Rail、ESD/Pad Ring）、中上「实现流程」八步箭头链、右上「每一步关注点」八项、左下「Floorplan 示例」标注各类对象与 Special Route 连线（高亮）、底部「输出结果」六类交付物。
:::

**先认清七类连接对象（比你想象的多）**

| 对象 | 是什么 | 作用 |
|---|---|---|
| **Pad / Bump** | 芯片 I/O Pad 或封装 Bump | 作为 PG 的外部连接点，与内部电源网络通过 Special Route 可靠连通 |
| **Power Ring** | 芯片周边的电源环（Ring） | 提供低阻、闭合的 PG 主干通道 |
| **Stripe / Mesh** | 芯片内部的电源条带（Stripe）或网格（Mesh） | 用于大范围分配电源 |
| **Macro Power Pin** | 大模块（Macro）的 PG 引脚 | 需与相应 PG Network 相连 |
| **Std Cell Rail** | 标准单元电源轨（VDD/VSS） | 为标准单元阵列提供局部供电 |
| **AON Rail** | Always-On 电源轨 | 为 AON 区域提供持续供电，需与相应 PG 网络连接 |
| **ESD / Pad Ring** | ESD 保护结构或独立的 Pad Ring | 与主电源网络进行低阻连接，保证 ESD 与供电的完整性 |

**注意 AON Rail 这一项**——前面第 9 课讲过 Always-On 电源，这里它是**独立的连接对象**，sroute 必须专门处理它，不能和普通 VDD 混在一起。

**左下那张 Floorplan 示例图（带 Special Route 高亮）值得细看**

图里用不同颜色标出了：Pad/Bump（黄色块）、Power Ring（蓝色外圈）、Stripe/Mesh（蓝色内线）、Std Cell Rail（灰色细线）、Macro（紫色框）、AON Block（绿色块）、**Special Route 连线（橙色高亮）**。

**关键观察**：橙色连线**从 Ring 出发，穿过 Core，连到每个 macro 和 AON block**。这就是 Special Route 在做的事——**把悬空的各个电源结构真正接起来**。

**八步实现流程（这一节的核心）**

| # | 步骤 | 做什么 |
|---|---|---|
| 1 | **识别 PG nets** | 确定需要执行 Special Route 的 PG 网络（如 VDD、VSS、AON、电源域等） |
| 2 | **导入 floorplan / 宏 pin** | 读取 floorplan、模块位置及各 Macro 的 PG 引脚（power pin）信息 |
| 3 | **确定连接层级** | 规划各对象的连接关系（Pad↔Ring、Ring↔Stripe、Stripe↔Macro Pin、Stripe↔Rail） |
| 4 | **设置 sroute 策略** | 配置 sroute（Special Route）策略，包括连接对象、规则、Via 选项与优先级等 |
| 5 | **生成 ring/stripe/rail 连接** | 执行 Special Route，完成 Pad/Ring/Stripe/Macro Pin/Rail 之间的初始连接 |
| 6 | **补充 PG via** | 在关键连接处及层间转换处添加/优化 via 阵列，满足电流能力与 EM 要求 |
| 7 | **DRC / 连通性检查** | 进行 DRC 检查并验证 PG 网络连通性，确认无开路、短路及规则违例 |
| 8 | **迭代优化收敛** | 根据检查结果调整策略（如层次、间距、via 密度），迭代执行直至 DRC 与连通性收敛 |

**这八步里有三个关键认知**

**① 第 2 步「导入 floorplan / 宏 pin」不能省**

sroute 需要知道每个 macro 的 PG pin 在哪，才能规划连接路径。**如果 macro 的 LEF 里 pin 定义不对，或者 floorplan 没更新，sroute 会连错或连不上。**

**② 第 5 步「生成连接」和第 6 步「补充 via」是分开的**

先让 sroute 把金属线连起来（第 5 步），再检查哪里 Via 不够（第 6 步）。**顺序反了不行**——没有金属线，Via 也无处可打。

**③ 第 8 步「迭代」说明一次过不了**

实际项目里，sroute → 检查 → 调整 → 再 sroute 是常态。**第一次跑完就全绿的情况很少见**，因为电流需求和 DRC 约束经常冲突。

**右上八条关注点（每步的检查要点）**

| 步骤 | 关注点 |
|---|---|
| 1 | 明确需要连接的 PG 网络（如 VDD、VSS、AON、备用电源等）；结合电源结构与分区，确认各网络的作用范围 |
| 2 | 导入最新 floorplan、模块布局与位置信息；获取各 Macro 的 PG 引脚位置、数量及方向（top/bottom/side） |
| 3 | 规划各对象的连接关系（Pad↔Ring、Ring↔Stripe、Stripe↔Macro Pin、Stripe↔Rail）；选择合理的金属层（如 Mtop/Mn 等）并避免拥塞 |
| 4 | 配置 sroute 对象、连接规则与搜索范围；设置 via 类型（单/多层）与阵列参数（行列、间距）；合理设置优先级，兼顾电流能力与布线可行性 |
| 5 | 执行 sroute 生成各类连接路径；检查连接的覆盖范围与对象是否完整（Pad、Ring、Stripe、Macro Pin、Rail、AON/ESD 等） |
| 6 | 在高电流路径、层间切换及关键连接处补充 via 阵列；根据 EM/IR 要求检查 via 数量、尺寸与分布均匀性 |
| 7 | 运行 DRC，关注间距、包围、stack 规则等违例；进行 PG 网络连通性（open/short）验证，确保各 PG 域的完整供电路径 |
| 8 | 根据 DRC/连通性/EM/IR 结果调整策略与参数；优化层次、布线密度与 via 阵列，直至无违例、连通性满足且性能指标收敛 |

**底部「输出结果」六类交付物**

| 输出 | 内容 |
|---|---|
| **连接拓扑（Connected Topology）** | Pad/Ring/Stripe/Macro Pin/Rail 的完整连接关系图 |
| **布线对象（Route Objects）** | 生成的 Ring、Stripe、Rail 及其 Special Route 连接形态 |
| **Via 阵列（Via Arrays）** | 各连接处的 via 数量、行列与分布（含层间跳转） |
| **约束 / 脚本配置（Constraint / Script）** | 用于 Special Route 的关键约束与脚本（如 sroute 选项与参数设置） |
| **连通性报告（Connectivity Report）** | 各 PG 网络的连通性验证结果（pass/open 统计） |
| **DRC 报告（DRC Report）** | DRC 检查结果汇总（含违例类型、数量及修复建议） |

**为什么"约束/脚本"也算交付物** 和第 9 课一样——它记录了「为什么这么连」。三个月后有人问「这条 Special Route 为什么走这条路」，你能从脚本里查到依据。

| 连接目标 | 作用 | 典型对象 |
|---|---|---|
| corePin | 连接标准单元 Row 的 PG Pin，生成 Follow Pin / Core Wire | Standard Cell VDD / VSS Pin |
| blockPin | 连接 Block / Macro 的 PG Pin | SRAM / ROM / Hard Macro |
| padPin | 连接 Pad Cell 的 PG Pin | Full-chip IO / Power Pad |
| padRing | 连接 Pad Ring 相关电源结构 | Full-chip Pad Ring |
| floatingStripe | 连接浮动的 PG Stripe | 按项目电源网格需求使用 |

本课重点学习 corePin 和 blockPin。若当前设计是 Block-level 设计且没有 Pad Ring，不需要为了照抄示例而运行 padPin / padRing 连接。

#### 3.1 为什么建议分开执行 corePin 和 blockPin？

- Follow Pin 连接和 Macro PG Pin 连接的目标对象不同。
- 分开执行可以分别查看标准单元 Row 与 Macro PG Pin 的连接结果。
- 如果 Macro Pin 名称、LEF PORT 或 Via 层有问题，单独运行 blockPin 更容易定位。
- 命令返回的创建数量不能代替后续连通性检查。

### 三之一、复杂场景：Macro、边界与多电压域

前面讲的都是"一个 VDD、一片 Core"的简单情况。**真实设计里 sroute 最难的部分，是处理多域、跨域、Always-On 这些特殊场景。**

:::fig pgv-multivdd.jpg | 图 10-9 复杂场景下的 Special Route。左上「芯片平面规划示例」标出 VDD1/VDD2 双域、CPU Macro、SRAM Macro、Analog 区、ISO 隔离单元（红）、LS 电平转换（绿）、Domain Boundary 虚线；右上「宏单元连接」五种方式；左下「多电压域」八条要点；右下「特殊区域注意事项」六条（模拟隔离/时钟稳定供电/ESD/Pad Ring/电源门控/入口 decap）。
:::

**先看那张平面图，认出五个关键符号**

| 符号 | 含义 | 为什么在这里 |
|---|---|---|
| **VDD1（1.0V）区** | CPU Macro 用 1.0V | 高性能需要高电压 |
| **VDD2（0.8V）区** | SRAM Macro 用 0.8V | 低功耗或不同工艺要求 |
| **红色 ISO** | Isolation Cell（隔离单元） | 域边界，断电时钳住输出 |
| **绿色 LS** | Level Shifter（电平转换器） | 跨域信号转换 |
| **虚线 Domain Boundary** | 域边界 | 标出 VDD1 / VDD2 的分界 |
| **Analog 区** | 模拟区 | 独立电源 + 隔离 |

**这张图最关键的信息：虚线两侧是两个独立的 PG 网络**

```text
┌──────────────┬──────────────┐
│   VDD1 区    │   VDD2 区    │
│  (1.0V PG)   │  (0.8V PG)   │
│              │              │
└──────────────┴──────────────┘
        ↑ 这条虚线两侧的金属不能相连！
```

**sroute 在这里的工作**：分别为 VDD1 和 VDD2 建连接，**且必须保证两条 PG 网络不交叉、不误连**。

**多电压域的八条要点（sroute 视角）**

| # | 要点 | 对 sroute 的要求 |
|---|---|---|
| 1 | **独立的 PG 网络** | 不同电压域使用独立的 PG Net（如 VDD1/VSS、VDD2/VSS），各自规划 Ring/Stripe 与 Special Route |
| 2 | **电压域划分** | 在芯片平面上进行电压域（Power Domain）划分，明确各域的供电范围、宏单元归属与供电路径 |
| 3 | **域隔离边界** | 在不同电压域边界布置隔离单元（Isolation Cell），防止异常信号跨域传播，保证功能与低功耗安全 |
| 4 | **电平转换器** | 在跨电压域的关键信号路径上插入电平转换器（Level Shifter），确保不同电压域间的时序与电平兼容 |
| 5 | **AON 电源轨** | 为 Always-On（常开）电路提供独立的 AON 供电轨（如 VDD_AON），并通过专用的 Ring/Stripe 保证持续供电 |
| 6 | **避免误短接** | 严格区分不同域的 PG 网络与连线规则，避免不同电压轨的意外短接（short），确保 DRC/DFM 合规 |
| 7 | **Special Route 网络过滤** | 在 Special Route 规则中对可用的 PG Net 进行过滤与绑定，仅允许连接到目标域的电源网络，避免跨域误连 |
| 8 | **域感知的连接规则** | 根据域属性（全域、AON、PG-gated 等）设置连接优先级、金属层/宽度/间距及搭接点密度等规则，兼顾功耗、IR 与可靠性 |

**第 7 条「网络过滤」是防误连的第一道防线**

它说的是：**sroute 运行时，要明确告诉工具"这条网络只能连哪些目标"**。如果不设过滤，工具可能"好心"地把相邻的 VDD1 和 VDD2 连起来——**因为它俩物理上挨着，工具不知道你不能连**。

**第 8 条「域感知」是进阶做法**

不同域的需求不同：
- **全域（Always-On 的 VDD_AON）**：优先级最高，必须连，且要粗
- **可关断域（PG-gated）**：要经过 power switch
- **普通域**：常规处理

**sroute 可以按域设不同规则**，而不是一刀切。

**宏单元连接的五种方式（右上）**

| 方式 | 做法 | 适用 |
|---|---|---|
| **Macro Ring（宏单元电源环）** | 为宏单元提供独立的电源环（VDD/VSS），与芯片电源网可靠连接，降低阻抗并提升供电完整性 | 标准做法 |
| **专用连线至 Macro Pin** | 使用 Special Route 将电源条带（Stripe）以低阻、宽线连接到宏单元的电源引脚（Pins） | 大电流 macro |
| **顶层金属落接（Drop）** | 通过顶层金属（Mtop）或高层金属以多点落接（Via/Drop）将电源从全局网络引至宏单元环/引脚 | 跨层连接 |
| **边缘热点加固** | 针对宏单元边缘的高电流/热点区域，加宽金属、增加条带密度或增加落接点，降低局部 IR 和电流拥挤 | 高功耗 macro |
| **Pin 访问约束** | 遵循宏单元 pin 的供电访问规则（可用层、方向、最小间距、保留区 keep-out 等），确保可制造性 | 避免 DRC |

**这张小图（右上）画得很清楚，从内到外五个层次**

```text
Macro（宏本体）
  ↓ Macro Pin（引脚）
Stripe（从 stripe 引过来）
  ↓
Mtop（顶层金属）
  ↓ Drop（落接）
Macro Ring（绕一圈）
  ↓
Keep-out（保留区，不许占）
```

**「Pin 访问约束」是容易被忽略的一条**

macro 的 PG pin 不是"想怎么连就怎么连"——LEF 里定义了它的**可用层、允许方向、最小间距、周围保留区**。违反了就是 DRC 错误。**sroute 时会读这些约束，但你要确认 LEF 是对的。**

**特殊区域的六条注意事项（右下，sroute 视角）**

| 区域 | 注意事项 | 具体做法 |
|---|---|---|
| **模拟区域的噪声隔离** | 为模拟/混合信号（Analog）模块提供独立、低噪声的电源轨与屏蔽（Ring/Guard Ring），与数字域保持足够的间距与隔离 | 独立 AVDD/AVSS + Guard Ring |
| **时钟网络的稳定供电** | 为时钟树（CTS / Clock Network）提供稳定、低阻的电源，重点关注时钟驱动、缓冲器及关键时钟单元的供电完整性 | 单独加密 + 低阻抗 |
| **ESD / Pad Ring 连接** | ESD 结构（I/O 与 Pad Ring）的电源连接需低阻、可靠，保证大电流泄放路径，并与芯片主电源环（Ring）充分连接 | 低阻 + 充分连接 |
| **电源门控域 / Always-On 域** | 对电源门控域（Power-Gated）保证关断后的电源隔离与屏蔽控制；对 Always-On 域（AON）确保持续供电，不受门控影响 | 分开走线，AON 单独供电 |
| **域入口或宏边的 Decap** | 在电压域入口（边界域）或宏单元边缘合理布置去耦电容（Decap），抑制电源噪声与瞬态压降，提升局部供电稳定性 | 入口 + 边缘放 decap |
| **（隐含）跨域信号完整性** | 跨域的 LS/ISO 单元的电源接法要正确 | LS 两侧接各自域，ISO 接常开电源 |

**「域入口放 decap」这条很实用**

```text
外部供电 → 域入口 → 域内单元
            ↑
        在这里放 decap，就近储能
```

因为域入口是电流从"公共网络"进入"专用网络"的关口，电流变化最剧烈，**在这里放 decap 效果最好**。

**最后一条「LS/ISO 电源接法」是最容易出错的**

| 单元 | 电源怎么接 | 接错了会怎样 |
|---|---|---|
| **Level Shifter** | 输入侧接 A 域、输出侧接 B 域 | 只接一侧 → LVS 报单元电源未连接 |
| **Isolation Cell** | **必须接常开电源（AON）** | 接被断的域 → 断电时自己也没电，无法钳输出 |

**这个错误版图上看不出来**，只有 LVS 或功能仿真能发现。而且一旦漏了，**断电时的功能安全就没了**。

### 四、Follow Pin：标准单元 Row 的电源轨

Follow Pin 是沿标准单元 Row 形成的 VDD / VSS 电源轨。它通常位于标准单元 LEF 定义的 PG Pin 层，常见示例为 M1，但真实层号和形状必须以标准单元 LEF 为准。

:::fig stage3-l10-2.png | 图 10-10 Follow Pin 从高层 Stripe 经 Via Stack 连接到标准单元 Row 的教学示意图。
:::

#### 4.1 使用 sroute 创建 Follow Pin

```tcl
# 先查看当前 Special Route Mode，确保设置与项目流程一致
getSrouteMode
# 将 VDD / VSS Stripe / Ring 连接到标准单元 Row 的 PG Pin
sroute -connect corePin \
    -nets {VDD VSS} \
    -corePinTarget firstAfterRowEnd \
    -allowLayerChange 1 \
    -layerChangeRange {M1 M7}
```

参数说明：

| 参数 | 含义 |
|---|---|
| -connect corePin | 选择标准单元 Row 的 PG Pin 作为连接目标 |
| -nets {VDD VSS} | 指定要连接的电源 / 地网络 |
| -corePinTarget firstAfterRowEnd | 设置 Follow Pin 的目标位置策略 |
| -allowLayerChange 1 | 允许连接过程中切换金属层 |
| -layerChangeRange {M1 M7} | 限定可用于层切换的金属层范围 |

**层范围不是固定 M1–M7** 请根据实际 PG Stripe 层、Standard Cell PG Pin 层和 PDK Via Stack 规则调整 Layer Change Range。

### 五、Macro PG：连接 SRAM / ROM 电源引脚

SRAM、ROM 等 Hard Macro 通常有独立的 Power / Ground Pin。它们的 Pin 名称可能是 VDD / VSS，也可能是 VDDM / VSSM、VPWR / VGND 等。必须先查看 Macro LEF，确认 PG Pin 名称、PORT 几何、所在金属层和可能存在的多个 PG Port。

:::fig stage3-l10-3.png | 图 10-11 SRAM / ROM Macro PG Pin 接入 Ring / Stripe 的教学示意图。
:::

#### 5.1 如果 Macro PG Pin 名称不同，先建立映射

```tcl
# 示例：只有当 u_sram0 的 LEF 中确实存在 VDDM / VSSM 时才使用
globalNetConnect VDD -type pgpin -pin VDDM \
    -singleInstance u_sram0 -override
globalNetConnect VSS -type pgpin -pin VSSM \
    -singleInstance u_sram0 -override
# 检查 PG Pin 映射
checkDesign -powerGround -noHtml \
    -outfile ../reports/pg_macro_pin_map.rpt
```

如果 Macro 的 PG Pin 本来就叫 VDD / VSS，并且已经被全局规则覆盖，则不需要重复添加 VDDM / VSSM 的单实例规则。

#### 5.2 使用 sroute 连接 Macro PG Pin

```tcl
# 使用 LEF 中的 Macro PG Pin 几何连接到最近的合法 PG 目标
sroute -connect blockPin \
    -nets {VDD VSS} \
    -blockPin useLef \
    -blockPinTarget nearestTarget \
    -inst {u_sram0} \
    -allowLayerChange 1 \
    -layerChangeRange {M1 M7}
```

| 参数 | 含义 |
|---|---|
| -connect blockPin | 选择 Block / Macro PG Pin 作为连接目标 |
| -blockPin useLef | 使用 Macro LEF 中定义的 Pin 几何 |
| -blockPinTarget nearestTarget | 连接到最近的合法 PG 目标 |
| -inst {u_sram0} | 限制本次连接的 Macro 实例范围 |
| -layerChangeRange | 限定允许的金属层切换范围 |

**Macro 多 Port 检查** 部分 Macro 的一个 PG Pin 可能包含多个 PORT / 几何形状。验证时建议使用 verifyConnectivity 的 -allPGPinPort 选项，避免只检查部分 PG Port。

### 六、Innovus 20.10 GUI：执行 Special Route

#### 6.1 操作前提

执行前确认：设计数据库已载入、上一课创建的 Ring / Stripe 已存在、VDD / VSS PG Pin 映射已完成、Macro 位置已经固定。你之前提供的主界面原始截图底部显示 Not in Memory；如果当前仍是该状态，必须先载入设计数据库。

:::fig stage3-l10-4.png | 图 10-12 用户提供的 Innovus 20.10 真实主界面，红框标注顶部 Route 菜单入口。原始会话状态为 Not in Memory。
:::

#### 6.2 打开 Special Route

- 确认当前设计已载入，底部不再显示 Not in Memory。
- 点击顶部 Route 菜单。
- 在下拉菜单中选择 Special Route。
- 等待 SRoute 设置窗口打开。
- 先确认 Net(s) 为项目实际电源网络，例如 VDD、VSS。

说明：你提供的真实截图只显示主界面菜单，没有展开 Route 下拉菜单或 SRoute 对话框。因此下面的参数图是字段教学示意图，不冒充真实 20.10 对话框。

:::fig stage3-l10-5.png | 图 10-13 SRoute 参数字段教学示意图（非真实软件对话框）。
:::

#### 6.3 SRoute GUI 参数设置思路

| 字段 | Follow Pin 连接时 | Macro PG 连接时 |
|---|---|---|
| Net(s) | 选择 VDD / VSS | 选择 VDD / VSS |
| Connect Target | corePin / Follow Pins | blockPin / Block Pins |
| Layer Change Range | 覆盖标准单元 PG Pin 到 PG Stripe 的合法层范围 | 覆盖 Macro PG Pin 到 Ring / Stripe 的合法层范围 |
| Block Pin Target | 不适用 | nearestTarget 等项目允许的目标策略 |
| Block Pin Geometry | 不适用 | 使用 LEF Pin 几何 |

#### 6.4 GUI 操作建议

- 第一次先只选择 Follow Pins / corePin，执行标准单元 Row 电源轨连接。
- 检查 Follow Pin 生成结果后，再单独选择 Block Pins / blockPin，连接 SRAM / ROM。
- Layer Change Range 的上下限必须覆盖目标 PG Pin 和 Ring / Stripe 使用的金属层。
- Via Generation 设置应遵循项目 Via Rule / LEF，不要随意选择其他工艺的 Via 名称。
- 点击 Apply / OK 后，回到 Layout Window 放大检查连接位置，并保存数据库。

### 七、Tcl 完整实战：Follow Pin + Macro PG + 检查

下面把本课的主要命令按执行顺序串起来。先在测试数据库或已保存的 checkpoint 上执行，替换实例名、PG Pin 名称、金属层和报告路径。

```tcl
# ====================================================
# Innovus 20.10 Legacy Tcl - Powerplan Part 2
# 教学模板：请按真实 PDK / LEF / 项目约束修改
# ====================================================
# 0. 建议先保存执行前 checkpoint
saveDesign ../checkpoint/before_pg_sroute.enc
# 1. 标准单元 PG Pin 全局映射（若上一课已完成，可核对后不重复执行）
globalNetConnect VDD -type pgpin -pin VDD -all -verbose
globalNetConnect VSS -type pgpin -pin VSS -all -verbose
# 2. Macro PG Pin 名称不同的单实例映射示例
# 仅当 u_sram0 的 LEF PG Pin 名确实为 VDDM / VSSM 时使用
globalNetConnect VDD -type pgpin -pin VDDM \
    -singleInstance u_sram0 -override
globalNetConnect VSS -type pgpin -pin VSSM \
    -singleInstance u_sram0 -override
# 3. 检查 PG Pin 映射
checkDesign -powerGround -noHtml \
    -outfile ../reports/pg_pin_map.rpt
# 4. 查看当前 Special Route Mode
getSrouteMode
# 5. 连接标准单元 Row 的 Follow Pin
sroute -connect corePin \
    -nets {VDD VSS} \
    -corePinTarget firstAfterRowEnd \
    -allowLayerChange 1 \
    -layerChangeRange {M1 M7}
# 6. 连接 SRAM Macro PG Pin
sroute -connect blockPin \
    -nets {VDD VSS} \
    -blockPin useLef \
    -blockPinTarget nearestTarget \
    -inst {u_sram0} \
    -allowLayerChange 1 \
    -layerChangeRange {M1 M7}
# 7. 检查缺失 PG Via
verifyPowerVia -net {VDD VSS} \
    -report ../reports/pg_via.rpt
# 8. 检查 Via Stack（示例层范围）
verifyPowerVia -net {VDD VSS} -stackedVia \
    -layerRange {M1 M7} \
    -report ../reports/pg_via_stack.rpt
# 9. 检查 Special PG 网络连通性
verifyConnectivity -net {VDD VSS} \
    -type special -noAntenna -allPGPinPort \
    -report ../reports/pg_connectivity.rpt
# 10. 检查 Special Route DRC / Short
verify_drc -check_only special -limit 0 \
    -report ../reports/pg_special_drc.rpt
# 11. 保存完成后的设计数据库
saveDesign ../output/powerplan_part2_done.enc
```

**不要盲目重复执行 sroute** Special Route 会修改数据库。默认情况下，已有连接可能会保留；如果重复执行，可能造成重复连接或难以判断的结果。正式重跑前先保存 checkpoint、检查现有特殊线，并按项目流程决定是否清理指定对象。不要随意添加 -deleteExistingRoutes。

### 八、PG 网络检查：每个命令检查什么？

:::fig pgv-verify.jpg | 图 10-14 PG Via / Special Route 的验证体系。左上「验证类型」五行表（连通性/静态IR/动态IR/EM/DRC-DFM 各自的目的与输入输出）、右上「热点示例」两张真实热图（IR Drop 热点 Worst Drop 92mV > 规格 80mV；EM 热点 J=1.28×Jmax，位置在 Via 簇后颈缩段）、左下「分析流程」七步、右下「常见根因」七条 + 「签核关注点」六项。
:::

:::fig stage3-l10-6.png | 图 10-15 PG 网络检查顺序示意图。每项检查负责不同问题，不能相互替代。
:::

**五类验证，各自查什么（左上表）**

| 验证类型 | 目的 | 输入 | 输出 |
|---|---|---|---|
| **连通性检查** | 检查 PG 网络的连通性与完整性，避免断连 / 悬空 | DEF/LEF、PG nets、power intent（UPF/CPF） | 断连/悬空报告（Disconnect Report） |
| **静态 IR Drop** | 在静态/平均功耗下评估电源压降，确认压降是否满足规范 | DEF/LEF、PG nets、power intent、平均功耗（或功耗统计）、PVT | 最差压降（Worst Drop）、IR Drop 报告（含分布/统计） |
| **动态 IR Drop** | 在时序相关的瞬态负载下评估动态压降，捕获开关引起的瞬时压降热点 | DEF/LEF、PG nets、power intent、活动（Activity）/矢量（SAIF/VCD）、PVT | 最差压降（Worst Drop）、动态 IR 报告（含波形/热点） |
| **EM** | 评估 PG Via / Route 的电流密度与可靠性，防止电迁移失效 | DEF/LEF、PG nets、功耗（电流（平均或动态）、工艺 EM 规则、PVT | EM 比值（EM Ratio，如 J/Jmax）、EM 热点报告 |
| **DRC/DFM** | 检查与 PG Via / Special Route 相关的版图规则与制造可行性 | DEF/LEF、PG nets、工艺 DRC/DFM 规则集 | DRC 报告（违规类型/数量） |

**注意输入里都有「power intent（UPF/CPF）」**

这是多电压域设计的电源意图描述文件。**没有它，工具不知道哪些域该断电、哪些该常开**，IR/EM 分析就做不准。

**右上两张真实热图，价值很高**

这两张是**真实工具输出的热图**，比示意图更有说服力：

| 图 | 标注内容 | 怎么读 |
|---|---|---|
| **IR Drop 热点** | "Worst Drop: 92 mV (> 规格 80 mV)"、"位置: Macro_B 附近"、"PG 网络: VDD" | 看颜色（红=压降大）+ 看标注的具体数值和位置 |
| **EM 热点** | "J: 1.28 × Jmax"、"EM Ratio: 1.28 (> 1.0)"、"位置: Via 簇后颈缩段"、"PG 网络: VDD" | 看红色亮点 + 看 EM Ratio 是否 >1 |

**特别注意 EM 那张的标注："Via 簇后颈缩段"**

```text
Via 阵列（电流集中穿过）
  ↓
"颈缩段"（necking）← 电流从宽处到窄处的过渡
  ↓
这里电流密度最高 → EM 最容易发生
```

**这个位置是最典型的 EM 失效点**：Via 那里很宽（很多并联），但出来的金属线是窄的，电流在"收窄"的地方挤在一起。**修法是在颈缩段加宽金属，或者增加更多并联路径。**

**这两张图也说明了为什么"只看平均值"会漏问题**——平均值 0.5 的地方可能藏着 1.28 的局部尖峰。

**七步分析流程（左下）**

| # | 步骤 | 做什么 |
|---|---|---|
| 1 | **提取网络** | 从版图提取 PG 网络与拓扑 |
| 2 | **导入功耗 / 矢量** | 导入功耗（静态/动态）与活动量（如 SAIF / VCD） |
| 3 | **运行分析** | 执行 IR Drop / EM / 连通性 / DRC 等验证 |
| 4 | **定位热点** | 输出热点（压降、电流密度、违例）并可视化 |
| 5 | **回溯原因** | 分析热点的具体成因（via、route、拓扑等） |
| 6 | **优化** | 调整 via 数量、route 宽度、stripe 间距、规则与放置 |
| 7 | **复验** | 重新运行验证，确认问题收敛并满足规范 |

**和第 9 课一样，第 5 步「回溯原因」不能跳过**

先知道是 "Via 不够" 还是 "线太窄" 还是 "回流路径太长"，再改。**改了不对症等于白改。**

**七类常见根因**

| # | 根因 | 机制 |
|---|---|---|
| 1 | **via 不足** | 关键层位置 via 数量偏少，导致电阻升高或电流拥挤 |
| 2 | **route 过窄** | 布线宽度不足，等效电阻大，造成局部压降或 EM 超限 |
| 3 | **stripe 稀疏** | 电源条带密度不足，电源传输路径长、压降大 |
| 4 | **macro 边缘拥塞** | macro 周边 PG 资源受挤压，via/route 难以满足需求 |
| 5 | **回流路径差** | 回流路径绕远或不完整，导致局部电流集中 |
| 6 | **多域误连 / 断连** | 多电源域（如 VDD/VSS）之间误连或连接不完整 |
| 7 | **blockage 导致绕行** | 受 blockage 约束，被迫绕行，增加路径电阻并引发热点 |

**这七条里第 7 条最容易被忽略**：blockage 不只是"挡住摆放"，**它还会迫使电源线绕行**，绕远就增加电阻，就产生压降。所以 **fp 阶段打的 blockage，在 PG 阶段会有代价**。

**签核六项关注点**

| # | 关注点 | 判据 |
|---|---|---|
| 1 | **Worst IR Drop** | 全芯片/关键域的最差压降，是否满足规格（如 ≤ 5% VDD） |
| 2 | **EM Ratio** | PG Via/Route 的最大 EM 比值（J/Jmax），是否 ≤ 1.0（留有裕量） |
| 3 | **connectivity coverage** | PG 网络的连通性覆盖率（如 100%），不可存在断连/悬空 |
| 4 | **via redundancy margin** | 关键位置的 via 冗余量（如 ≥ 1.2× 需求），提升可靠性 |
| 5 | **corners / PVT** | 覆盖所有签核角（SS/TT/FF）与 PVT 组合的最差情况 |
| 6 | **temperature** | 按签核温度（如 25℃/85℃/125℃）评估，确认 IR/EM 可靠性 |
| 7 | **mode coverage** | 覆盖关键工作模式（如工作/待机/高负载/瞬态切换等）的验证 |

**第 4 项「via redundancy margin ≥ 1.2×」是个很实用的量化指标**

它说的是：**算出来需要 100 个 Via，实际要给 120 个**。为什么？因为：
- 制造有波动，实际打出来可能偏小
- 电流分布不完全均匀，某些 Via 承担更多
- 留余量应对未来 ECO 增加负载

**这就是"冗余"的具体含义，不是模糊的"多打一点"，而是 ≥1.2 倍。**

| 检查命令 | 主要检查内容 | 不能替代什么 |
|---|---|---|
| checkDesign -powerGround | PG Pin 是否 Floating、是否连错电源 / 地网络 | 不能代替金属连通性与 DRC 检查 |
| verifyPowerVia | 同网金属交叉处是否缺少 Via / Via Stack | 不能代替 PG Pin 端到端连通性检查 |
| verifyConnectivity -type special | Special Wire / Via 是否存在 Open、未连接 PG Pin 等问题 | 不能证明电源网宽度足够或 IR / EM 合格 |
| verify_drc -check_only special | Special Route 的 Short、Spacing、Cut 等规则问题 | 不能代替完整 Signoff DRC |

#### 8.1 如何判断检查结果？

- PG Pin 映射：预期连接的 PG Pin 数量应与设计实例 / Pin 清单相符；若规则连接数为 0，优先检查 Pin 名称和实例范围。
- Via 检查：同网交叉位置不应有未解决的 Missing Via；若报告有缺失，定位到具体 Net / Layer Pair 后再修复。
- Connectivity：VDD / VSS 不应存在未解释的 Open 或未连接 Macro PG Port。
- DRC：VDD 与 VSS 之间、PG 与信号网之间不能有 Short；Spacing / Cut 违规也必须处理。
- 资源检查：电源网格占用的金属轨道会减少信号布线资源；后续应结合 Track Utilization / Congestion 和 IR / EM 预算评估。

**非常重要：连通不等于供电质量合格** verifyConnectivity 报告干净，只说明检查范围内连接关系满足要求；它不能证明 Ring / Stripe 足够宽、Via 数量足够、IR Drop 和 EM 满足签核要求。电源完整性分析仍需要功耗、电流、工艺规则和 Voltus / Signoff 流程支持。

### 八之一、优化手段与设计 Checklist

验证发现超标怎么办？这一节是"药方"。

:::fig pgv-optimize.jpg | 图 10-16 优化策略与检查清单。左上「常用优化手段」七种（加宽主干/减小 Stripe 间距/增加 Via 阵列/热点局部强化/增加冗余连接/优化回流路径/强化宏边缘供电）、右上「常见问题」六行表（问题/主要原因/典型现象）、左下「排查思路」六步、右下「设计 Checklist」七条 + 最佳实践三条。
:::

**七种优化手段**

| # | 手段 | 具体做法 |
|---|---|---|
| 1 | **加宽 Special-Route 主干** | 增大主干（trunk）宽度，降低电阻与压降，提升供电能力与余量 |
| 2 | **减小 Stripe 到 Pin 距离** | 缩短电路路径，降低压降与局部拥塞，提升供电均匀性 |
| 3 | **增加 Via 阵列** | 在关键连接位置采用多层、多 Via 阵列，降低垂直阻抗，提升电流承载能力 |
| 4 | **热点局部强化** | 对 IR/EM 热点区域加密金属、加宽布线或增加 Via，针对性提升供电能力 |
| 5 | **增加冗余连接** | 对关键电源网络增加并行路径或备用连接，提升可靠性与抗风险能力 |
| 6 | **优化回流路径** | 保证回流路径短、连续、低阻，减少回路面积与噪声耦合 |
| 7 | **强化宏边缘供电** | 在 macro 周边增加 stripe / ring / via，提升边缘供电强度，避免宏边缘掉压 |

**第 2 条「减小 Stripe 到 Pin 距离」容易被忽略**

它的意思是：**让 Stripe 尽量靠近 macro 的 pin**，而不是离得老远再用一段细线连过去。因为那段"细线"是额外的电阻。

```text
❌ 差：Stripe ——————(细线)—————— Pin
✅ 好：Stripe ——— Pin（就近）
```

**这个优化不需要加任何东西，只是挪一下 Stripe 位置，成本极低，效果明显。**

**常见问题六行表**

| 问题 | 主要原因 | 典型现象 |
|---|---|---|
| **IR Drop 大** | 供电线路电阻大（宽度不足、路径长、via 不足）；热点供电不足 | 热点电压低、IR 报告超标；功耗/时序异常或降频等潜在风险 |
| **EM 超限** | 电流密度过大（宽度不足、via 数量少、电流集中） | EM 报告超标、金属老化风险、可靠性下降 |
| **断连 / 漏连** | 连接策略或版图布线配置错误、层次/区域遗漏、生成/合并过程异常 | 电源网络不连通、部分宏/单元无供电、DRC/绕线报错 |
| **噪声敏感** | 回流路径不完整、供电阻抗高、关键模块周边去耦不足 | 地弹/电源噪声增大、敏感电路性能劣化、误触发或抖动 |
| **拥塞严重** | 金属资源不足、Special Route 过宽/过密、与信号并发布线 | 布线溢出、DRC 拥塞报错、收敛困难、周边信号绕线增加 |
| **多电压域误连** | 电源域/网络定义错误、边界隔离不足、规则与约束配置不一致 | 不同电压域短接或混连、电源检查/签核报错、功能风险 |
| **宏边缘掉压** | 宏周边供电配置不足、条带/环形连接不连续、Via 数量不足 | 宏边缘 IR 偏高、宏性能下降、时序/功能不稳定 |

**注意「IR Drop 大」和「宏边缘掉压」是两条不同的行**

后者是前者的**特例**——但单独列出来是因为**修法不同**：
- 普通 IR 大 → 全局优化（加宽主干、加密 stripe）
- 宏边缘掉压 → 局部优化（macro 周边加 ring/via）

**六步排查思路**

| # | 步骤 | 查什么 |
|---|---|---|
| 1 | **先看热点** | 先查看 IR/EM/噪声等报告的热点位置，确认问题范围与严重度（最大值、分布与裕量） |
| 2 | **查功耗与路径** | 核对对应模块/区域的功耗与供电路径，评估电流大小、主要供电源与回流路径是否合理 |
| 3 | **查层/宽度/间距** | 检查相关层的布线宽度、间距与连续性，确认是否满足电流承载与工艺规范（含裕量与规则约束） |
| 4 | **查 via** | 检查关键连接处的 Via 数量、阵列布局与层间连通，评估垂直阻抗与电流分布是否充足、均匀 |
| 5 | **查宏与阻挡** | 确认 macro 的供电覆盖、边缘强化与 pin 连接，检查是否存在阻挡（keepout/大型 macro/halo）导致供电不连续或绕行过长 |
| 6 | **重新验证** | 完成优化后重新运行 IR/EM/DRC/DFM 等验证，确认问题收敛，并检查时序、拥塞与可制造性的影响 |

**设计 Checklist（七条，逐条打勾）**

```text
□ 供电入口足够    —— 每个电源域具备足够的供电入口（宽度/数量），满足总电流与峰值余量需求
□ ring/stripe/trunk 连续 —— PG ring/stripe/trunk 在全芯片范围内连续、闭合，无断点、无明显瓶颈
□ macro pin 全覆盖 —— 所有 macro 的 PG pin 均被有效连接与覆盖，宏边缘有足够的供电强化（stripe/via 等）
□ 关键节点 via 充分 —— 跨层/关键节点的 Via 数量、阵列分布与位置合理，满足电流承载与可靠性（IR/EM）要求
□ DRC/DFM 满足    —— 版图满足 DRC/DFM 规则（宽度、间距、密度、via 规则等），具备可制造性与良好良率
□ 多模式签核覆盖   —— 完成多电源域、多工作模式（典型/最坏/动态）下的 IR/EM/电源检查，覆盖关键工况与场景
□ 文档留存        —— 保留关键配置、约束、优化记录与验证报告，便于追溯、审阅与复用
```

**三条最佳实践**

| # | 实践 | 说明 |
|---|---|---|
| 1 | **关键路径优先** | 围绕 IR/EM 热点与大电流模块，优先加宽、加密 Via 与强化连接 |
| 2 | **全局与局部结合** | 全局保证供电主干连续可靠，局部针对热点与宏边缘精细优化 |
| 3 | **验证闭环** | 优化后通过 IR/EM/DRC/DFM 等多维度签核确认收敛，避免反复返工 |

**最后那句总结值得记住**

> **PG Via 与 Special Route 的核心是在低阻、可靠、可实现之间取得平衡。**

**为什么是"平衡"** 和第 9 课逻辑一致：

```text
想更低阻 → 加宽加密度 → 占金属 → 信号绕不通 → 拥塞严重（可实现性下降）
想更可靠 → 多打冗余 Via → 占面积 → DRC 风险上升
想好实现 → 少打少画     → 阻抗高 → IR 超标（可靠性下降）
```

**三者永远在拉扯，做得好不是"指标最优"，而是"都在可接受范围内且有余量"。**

### 九、常见问题与排查

| 现象 | 可能原因 | 处理方向 |
|---|---|---|
| checkDesign -powerGround 报 PG Pin Floating | globalNetConnect 规则漏写、Pin 名不匹配 | 核对标准单元 / Macro LEF Pin 名，必要时增加单实例映射 |
| Follow Pin 没有生成 | 没有选择 corePin，或 PG Pin 映射未完成 | 先检查 globalNetConnect，再单独运行 sroute -connect corePin |
| SRAM PG Pin 未连接 | 没有执行 blockPin，或 Macro Pin / PORT 层信息不匹配 | 检查 Macro LEF，使用 -blockPin useLef 与正确实例名 |
| verifyPowerVia 报 Missing Via | 同网金属交叉处未生成 Via，或 Via Stack 范围不完整 | 检查 Via Generation Mode / Via Rule，按报告补充 Via 后重查 |
| verifyConnectivity 报 Open | 某个 Stripe、Follow Pin 或 Macro PG Port 未接入主网 | 从 Violation Marker 定位断点，检查目标层、Via 和 Pin 形状 |
| verify_drc 报 Short / Spacing | Via Enclosure、Cut Spacing 或金属宽间距不满足 PDK | 按 PDK / LEF / DRC 规则调整，不要用错误 Via 强行连接 |
| sroute 生成了连接但数量异常 | 目标范围、实例范围或 Layer Change Range 设置不合理 | 分别运行 corePin 与 blockPin，比较日志和连接数量 |

:::lab 上机练一遍
1. 运行 checkDesign -powerGround，记录 VDD / VSS PG Pin 映射情况。
2. 使用 sroute -connect corePin 为标准单元 Row 创建 Follow Pin。
3. 查看 SRAM 的 LEF，记录其真实 PG Pin 名称、PORT 和金属层。
4. 使用 sroute -connect blockPin 将 u_sram0 的 Macro PG Pin 接入 Ring / Stripe。
5. 运行 verifyPowerVia，查看是否有 Missing Via，并记录缺失的 Net / Layer Pair。
6. 运行 verifyConnectivity -net {VDD VSS} -type special -noAntenna -allPGPinPort。
7. 运行 verify_drc -check_only special，检查 Special Route 是否存在 Short / Spacing / Cut 违规。
8. 保存设计数据库、报告文件和最终布局截图，整理成 PG 连接检查记录。

验收标准：上面的每一步都能不看课独立完成，卡住时先回看对应小节。
:::
#### 知识检测

| 题号 | 问题 | 参考答案要点 |
|---|---|---|
| 1 | PG Via 的作用是什么？ | 连接相邻金属层上的同一电源网络 |
| 2 | Via Array 与 Via Stack 的区别是什么？ | Via Array 是同一层间多 Cut 阵列；Via Stack 是跨多个金属层的连续 Via 组合 |
| 3 | sroute -connect corePin 主要连接什么？ | 标准单元 Row 的 PG Pin，形成 Follow Pin / Core Wire |
| 4 | sroute -connect blockPin 主要连接什么？ | SRAM / ROM 等 Block / Macro 的 PG Pin |
| 5 | 为什么 Macro PG Pin 名称要查 LEF？ | 不同 Macro 的电源 Pin 名称和 PORT 几何可能不同 |
| 6 | verifyPowerVia 和 verifyConnectivity 有什么区别？ | 前者检查缺失 PG Via；后者检查 Special PG 网络连通性 |
| 7 | 连通性报告干净是否代表 IR / EM 合格？ | 不代表，还需要电源完整性与 Signoff 分析 |

:::pitfall 以为 Via 随便打几个就行
**现象**：Ring 和 Stripe 画完，在交叉点随手打几个 Via，觉得"连上了就行"。

**事实**：Via 的数量直接决定压降和 EM 风险。`Req ≈ Rvia / N`——数量不足等效电阻就大，压降超标；单个 Via 电流过大就会 EM 烧断。

**后果**：IR Drop 超标（电压送不到）、EM 失效（芯片用几个月批量损坏）。而且这些问题**版图上完全看不出来**。

**正确做法**：按公式估算（I=P/V → Req≤ΔV/I → N≥Rvia/Req），再加 1.2 倍冗余，最后跑 IR/EM 验证确认。

**记住**：**Via 数量是算出来的，不是随手给的。**
:::

:::pitfall 多电压域设计中，Via 跨越了域边界
**现象**：为了"连通性好看"，让 Via 或 Special Route 穿过两个电压域的交界处。

**事实**：VDD1 和 VDD2 是两个必须隔离的独立网络。**Via 跨过去就等于把两个电压源短接了。**

**后果**：轻则功能异常（该断电的域没断），重则过压烧毁器件。**这个错误版图上很难看出来**——两条线看着没碰，但 Via 可能叠在一起了。

**正确做法**：
- sroute 时用「网络过滤」明确限定每条网络只能连哪些目标
- 交付前跑 LVS 和专门的电源域检查
- 目视检查域边界附近有没有跨域的 Via

**记住**：**域边界是墙，Via 不能穿墙。**
:::

:::pitfall 电源 Via 只打了一个
**现象**：画 PG 时沿用信号走线的习惯，两层金属之间放了一个 Via 就算连上了。

**事实**：单个 Via 的载流能力很小（几十 μA 到几百 μA 量级，随工艺变），而电源线要过的电流是**安培级**。一个 Via 会被电流烧断——这就是 EM 失效最典型的形态。

**正确做法**：电源连接一律用 **Via Array**（一片密集排列的 Via），数量按电流和单个 Via 的载流能力算。工具通常有自动打 array 的参数，不要手动放单个。

**判断方法**：跑 `verifyPowerVia`，它会报出哪些电源连接 Via 数量不足。
:::

:::pitfall Macro 的 PG Pin 名字和设计里的不一样，直接跑 sroute 连不上
**现象**：`sroute` 跑完，macros 的电源没接上，verifyConnectivity 报一堆 floating。

**事实**：SRAM 的电源引脚可能叫 `VDD` / `VSS`，也可能叫 `VDDM` / `VSSM`、`VDDPE` / `VSSE`、`PWR` / `GND`——**每个 IP 厂商的命名都不一样**。而你的全局网络叫 VDD/VSS，名字对不上，工具就不知道要把它们视为同一个网络。

**做法**：先查这个 macro 的 LEF 里 PG pin 实际叫什么（`dbGet` 或看 LEF），然后建立映射：

```tcl
globalNetConnect VDD -type pgpin -pin VDDM -inst * -override
globalNetConnect VSS -type pgpin -pin VSSM -inst * -override
```

**记住**：**每个不同命名的 macro 都要单独做一次映射**，漏一个就有一片不供电。
:::

:::pitfall 用 verify_drc 代替 verifyConnectivity
**现象**：跑完 verify_drc 全绿，以为电源没问题。

**事实**：两条命令查的**完全不是一回事**。

| 命令 | 查什么 | 查不出什么 |
|---|---|---|
| `verify_drc` | 几何规则：间距、宽度、包围 | **连没连上** |
| `verifyConnectivity` | 网络连通性：有没有 open/floating | 几何是否违规 |
| `verifyPowerVia` | 电源 Via 数量是否足够 | 其他 |

**后果**：PG 打得很规整（DRC 全绿），但某段悬空没接上——verify_drc 完全不会报，因为几何上没毛病。

**正确顺序**：先 `verifyConnectivity`（通不通）→ 再 `verify_drc`（画得好不好）→ 最后 `verifyPowerVia`（Via 够不够）。
:::

:::quiz
电源 Via 为什么必须打成 array，不能只放一个？| 单个 Via 载流能力只有几十到几百 μA，而电源线要过安培级电流。一个 Via 会因 EM 被烧断。必须用密集的 Via Array 并联，数量按电流和单 Via 载流能力算。
Via Array 和 Via Stack 有什么区别？| Array 是同一层间密集排布多个 Via，为了并联增加载流能力和降低电阻；Stack 是连续穿多层的串联 Via，为了从低层跨到高层时省面积。两者解决的问题不同。
Macro 的 PG Pin 名字和设计里的 VDD/VSS 对不上怎么办？| 用 globalNetConnect 建立映射，例如 `globalNetConnect VDD -type pgpin -pin VDDM -inst * -override`。每个不同命名的 macro 都要单独映射一次，漏一个就不供电。
sroute 需要连哪几类目标？| Follow Pin（标准单元）、Macro Pin（macro 电源引脚）、Ring、Stripe、以及 Pad 连接。要让这些原本分离的结构真正连成一整张网。
Standard Cell 的 Follow Pin 是怎么形成的？为什么它能天然和单元引脚对齐？| Follow Pin 是沿每一行单元横向延伸的电源轨。它天然对齐是因为单元在库里就是按行高和固定引脚位置设计的——库里的 VDD/VSS 引脚高度固定，所以每一行的轨都能精确对上。
verify_drc 全绿是否说明电源网络没问题？为什么？| 不是。verify_drc 只查几何规则（间距、宽度、包围），查不出「有没有连上」。PG 打得很规整但某段悬空，DRC 完全不会报。必须另外跑 verifyConnectivity 查连通性。
三条验证命令的正确执行顺序是什么？| 先 verifyConnectivity（确认通不通）→ 再 verify_drc（确认几何对不对）→ 最后 verifyPowerVia（确认 Via 数量够不够）。先确认接对了，再确认画好了，最后确认电流能力够。
:::

:::check
- 能解释电源 Via 为什么必须是阵列而非单个（载流与 EM）
- 能区分 Via Array 与 Via Stack 各自解决什么问题
- 能说出 sroute 要连接的五类目标
- 能解释 Follow Pin 为什么天然与单元引脚对齐
- 遇到 macro PG pin 命名不一致时，会用 globalNetConnect 做映射
- 能说出 verify_drc / verifyConnectivity / verifyPowerVia 三者查的不同东西
- 知道验证顺序是「先连通、再几何、最后 Via 数量」
:::

### 十一、本课总结与下一课

- 理解 PG Via、Via Array 和 Via Stack 的区别及工艺约束。
- 掌握 sroute 的 corePin 与 blockPin 两种主要连接目标。
- 能够为标准单元 Row 建立 Follow Pin 电源轨。
- 能够根据 Macro LEF PG Pin 名称和几何完成 SRAM / ROM 电源连接。
- 掌握 checkDesign -powerGround、verifyPowerVia、verifyConnectivity 和 verify_drc 的检查分工。
- 知道 PG 连通性通过不代表 IR Drop / EM 已经签核通过。

下一课：Floorplan 第 9 / 10 课时 Powerplan 收尾与电源网络优化：电源网格检查、IR Drop / EM 基础分析、PG 资源占用与结果整理。完成后进入 Placement / Setup & Hold 阶段。

### 参考资料与版本说明

1. Cadence Innovus User Guide, Product Version 19.11（July 2019），Design Planning Capabilities—Power Planning and Routing，第 343–350 页：sroute 的连接目标、VIAGEN、Follow Pin、Power Via 和 LEF Via / Via Rule 说明。

2. Cadence Innovus User Guide, Product Version 19.11，Verification Capabilities—Verifying Connectivity，第 1193–1195 页：verifyConnectivity 对 Opens、Unconnected Pins、Loops 和 Special Wire Geometry 的检查说明。

3. Cadence 官方培训视频：Routing Power and Creating Power Rails with SRoute；Demo: How to Create Power Rails (followpins) with SRoute。用于补充 Special Route 与 Follow Pin 的用途。

4. Innovus Power Planning Qualification，PG Pin Mapping、sroute、verifyPowerVia、verifyConnectivity、verify_drc 的检查顺序与报告解读。

5. 用户提供的 Innovus 20.10 主界面截图，用于标注 Route 菜单入口。由于原始截图处于 Not in Memory 状态，本课没有伪造真实 SRoute 参数窗口或已完成 PG 版图。

说明：用户实际软件为 Innovus 20.10。本课命令示例采用 Legacy Tcl 风格，详细公开命令说明参考 Innovus 19.11 User Guide 和 Cadence 官方培训资料。执行前应在本机用 help / man 核对 20.10 的具体选项。VDD / VSS、M1–M7、Via Rule、PG Pin 名称和实例名均为教学示例，必须替换成项目真实值。
:::interview 面试题 · PG Via 与 Special Route
?电源 Via 为什么必须打成阵列，不能只放一个？| 单个 Via 载流能力只有几十到几百 μA，而电源线要过安培级电流。一个 Via 会因 EM 被烧断。必须用密集阵列并联，数量按电流和单 Via 载流能力算。| 追问：怎么算数量？答：支路电流 ÷ 单 Via 允许电流 × 安全余量，单 Via 允许电流查 PDK 的 EM 表。
Via Array 和 Via Stack 有什么区别？| Array 是同一层间密集排布多个 Via，为了并联增加载流能力和降电阻；Stack 是连续穿多层的串联 Via，为了从低层跨到高层时省面积。解决的问题不同。| 追问：Stack 有什么限制？答：有些工艺不允许直接堆叠，要求错位，要查 DRC 规则。
Macro 的 PG Pin 名字和设计的 VDD/VSS 对不上怎么办？| 用 globalNetConnect 建立映射，如 globalNetConnect VDD -type pgpin -pin VDDM -inst * -override。每个不同命名的 macro 都要单独映射一次，漏一个就有一片不供电。| 追问：怎么发现漏了？答：verifyConnectivity 会报 floating，或看 IR Drop 图有异常低电压区。
sroute 要连哪几类目标？顺序为什么不能和信号布线混？| 连 Follow Pin、Macro Pin、Ring、Stripe、Pad 五类。电源优先级最高、线宽最宽，必须先占位置；信号先布了电源就挤不进去。顺序是 sroute → globalRoute → detailRoute。| 追问：顺序反了会怎样？答：只能拆掉信号线重布，前面几小时算力白费。
verify_drc 全绿是否说明电源网络没问题？| 不是。verify_drc 只查几何规则（间距、宽度、包围），查不出「有没有连上」。PG 打得很规整但某段悬空，DRC 完全不会报。| 追问：三条验证命令分别查什么？答：verifyConnectivity 查连通、verify_drc 查几何、verifyPowerVia 查 Via 数量。
?Via Pillar 和 Via Stack 有什么区别？为什么要发明 Via Pillar？| Stack 是逐层换位：每层走一小段金属再打 Via，一层层挪，位置每层都变；Pillar 是一柱到底：所有层 Via 阵列落在同一落点，中间不横移。发明 Pillar 是因为先进工艺层数多（10~16 层），逐层换位的横移段串联额外电阻，而且是 EM 的窄脖子。| 追问：Pillar 的本质是什么？答：用大量并联的 Via 换掉串联的金属段——电阻从「累加」变成「并联分流」。
为什么 Via Pillar 的 Via 阵列要「上粗下细」逐层收缩？| 因为上层金属宽、下层金属窄。阵列大小受限于金属宽度和 Enclosure 规则（金属对 Via 的包边）。硬放会违反 enclosure 规则。所以 M8→M7 可以是 4×4，到 M2→M1 只剩 1×2。| 追问：这个结构解决了什么问题？答：把电尽可能大地灌到最靠近 std cell 的地方，缓解 M1 极窄造成的局部 IR Drop。
传统逐层换位在先进工艺里具体遇到什么问题？| 四个：金属层数暴增到 10~16 层，逐层 Via 电阻累积巨大；Via 越来越小，自身电阻和 EM 成瓶颈；每层的 Via 面积和间距规则更苛刻；M1 极窄，局部 IR Drop 严重，供电最易在此崩。| 追问：哪一层是瓶颈？答：M1/M2 电源轨，因为它最细而 std cell 又要从它取电。
Via Array 和单个 Via 的本质区别是什么？| Array 是多个 Cut 并联，降低等效电阻、提高载流能力和冗余度。单 Via 载流能力只有几十到几百 μA，而电源线要过安培级电流，单个必烧断。| 追问：Array 有什么代价？答：占用更多金属和布线空间，且必须满足 cut spacing 和 enclosure 规则。
怎么验证 PG Via 没漏打？| 用 verifyPowerVia 检查 VDD/VSS 同网金属交叉处是否缺 Via。因为 Stripe 在高层、Rail 在 M1，交叉点必须打 Via 才能连通，漏了的话 Stripe 有电但 Rail 没电，那片单元照样饿着。| 追问：漏打 Via 和 open 有什么不同？答：都表现为不连通，但漏 Via 是「该连没连」，verifyConnectivity 会报 floating，verifyPowerVia 能指出具体位置。
?Via 数量怎么估？给个完整算例。| 四步：①I=P/V 算总电流；②按允许压降反推 Req=ΔV/I；③N≥Rvia/Req 算出数量；④用 J=I/(N×A) 校验单个 Via 电流密度。例：200mW/0.9V → I≈222mA，允许20mV压降 → Req≤0.09Ω，单Via 5Ω → N≥56个，考虑20%冗余约68个。| 追问：算完能直接用吗？答：不能，这是概念性估算，要画出来跑 EM/IR 验证再迭代。
为什么 Via 越多压降越小？具体关系是什么？| 因为多个 Via 并联，等效电阻 Req ≈ Rvia/N。1个是 Rvia，4个是 Rvia/4（压降降到1/4），16个是 Rvia/16。是线性关系——Via 数量翻倍，电阻减半、压降减半。| 追问：那是不是越多越好？答：不是，收益会饱和，而 DRC 风险和布线挤压是实打实的，过密会触发间距/密度违例。
Via Array（阵列）和 Via Stack（堆叠）有什么区别？| Array 是同一层间多个 Via 并联，为了增大截面积、降低电阻、提升载流能力；Stack 是垂直方向连续穿多层，为了从低层跨到高层。两者解决不同问题：Array 解决"电流不够"，Stack 解决"层跨度大"。| 追问：还有 staggered 是什么？答：跨层时错位而不是直上直下，为了分散局部电流密度降低 EM 风险。
为什么有些工艺要求 Via 错位（staggered）而不是直上直下？| 因为直上直下的 Via Stack 会让所有电流集中在一条垂直线上，那一列金属承受的电流密度最高，最容易 EM。错开之后电流分散到不同位置，局部电流密度下降。| 追问：代价是什么？答：占用更多面积，且部分工艺有特定的错位方式要求。
Special Route 的八个步骤是什么？| ①识别 PG nets ②导入 floorplan/宏 pin ③确定连接层级 ④设置 sroute 策略 ⑤生成 ring/stripe/rail 连接 ⑥补充 PG via ⑦DRC/连通性检查 ⑧迭代优化收敛。| 追问：第⑤步和第⑥步为什么分开？答：先让 sroute 把金属线连起来，再检查哪里 Via 不够。顺序反了不行——没有金属线 Via 无处可打。
多电压域设计中，sroute 最关键的风险是什么？| 域间误连——VDD1 和 VDD2 两个独立网络被意外短接。版图上很难发现，轻则功能异常，重则过压烧毁。防范要靠：sroute 时设网络过滤（限定每条网络只能连哪些目标）、LVS 检查、以及目视检查域边界附近有没有跨域 Via。| 追问：Isolation Cell 的电源有什么特殊要求？答：必须接常开电源 AON，不能接被断的那个域，否则断电时它自己也没电无法钳输出。
IR Drop 热图和 EM 热图看什么不一样？| IR Drop 看大面积的红色区域（整片供电不足），说明架构不够，要加 Stripe/Mesh；EM 看小的红色亮点（局部电流过于集中），说明局部过窄，要加宽或加 Via。一个是大片红，一个是亮点红，修法完全不同。| 追问：EM 最容易出现在哪里？答：Via 簇之后的"颈缩段"——电流从宽的 Via 阵列进入窄金属线的地方。
什么是 via redundancy，为什么工程上要求 1.2 倍？| 在算出最少需求之外额外增加的 Via 数量比例。1.2 倍意味着算出来要 100 个就给 120 个。原因是：制造有波动实际可能偏小、电流分布不完全均匀某些 Via 承担更多、要为未来 ECO 增加负载留余量。| 追问：所有位置都要 1.2 倍吗？答：关键路径和高风险区域必须，非关键位置可以按 1.0 倍。
为什么说 PG Via 与 Special Route 的核心是"平衡"？| 三方面互相制约：想更低阻就加宽加密，但占金属导致信号绕不通（可实现性下降）；想更可靠就多打冗余 Via，但占面积增加 DRC 风险；想好实现就少打少画，但阻抗高 IR 超标。做得好不是指标最优，而是都在可接受范围内且有余量。| 追问：这个平衡体现在哪个指标上？答：Via 数量和密度的选择——不足则 IR/EM 超标，过密则 DRC 违例和布线拥塞。
:::
