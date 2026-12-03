---
id: 03-41-innovus-lesson10
no: 42
stage: 3
title: 第 10 课时｜Powerplan 进阶：PG Via 与 Special Route
en: Lesson 10: Powerplan Advanced
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 上一课已经创建了 Core Ring 和 Power Stripe。但 Ring / Stripe 只是电源网格中的金属结构。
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

:::fig stage3-l10-1.png | 图 1：AI 生成的 PG Via / Via Array 概念图。颜色用于区分 VDD、VSS 和 Via，不代表实际工艺层颜色。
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

### 三、Special Route（sroute）：PG 网络特殊布线

Special Route 是 Innovus 用于建立电源 / 地网络物理连接的特殊布线功能。它会根据连接目标、现有 Ring / Stripe、LEF Pin 几何和 Via 规则，生成所需的特殊金属连接与 Via。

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

### 四、Follow Pin：标准单元 Row 的电源轨

Follow Pin 是沿标准单元 Row 形成的 VDD / VSS 电源轨。它通常位于标准单元 LEF 定义的 PG Pin 层，常见示例为 M1，但真实层号和形状必须以标准单元 LEF 为准。

:::fig stage3-l10-2.png | 图 2：Follow Pin 从高层 Stripe 经 Via Stack 连接到标准单元 Row 的教学示意图。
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

:::fig stage3-l10-3.png | 图 3：SRAM / ROM Macro PG Pin 接入 Ring / Stripe 的教学示意图。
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

:::fig stage3-l10-4.png | 图 4：用户提供的 Innovus 20.10 真实主界面，红框标注顶部 Route 菜单入口。原始会话状态为 Not in Memory。
:::

#### 6.2 打开 Special Route

- 确认当前设计已载入，底部不再显示 Not in Memory。
- 点击顶部 Route 菜单。
- 在下拉菜单中选择 Special Route。
- 等待 SRoute 设置窗口打开。
- 先确认 Net(s) 为项目实际电源网络，例如 VDD、VSS。

说明：你提供的真实截图只显示主界面菜单，没有展开 Route 下拉菜单或 SRoute 对话框。因此下面的参数图是字段教学示意图，不冒充真实 20.10 对话框。

:::fig stage3-l10-5.png | 图 5：SRoute 参数字段教学示意图（非真实软件对话框）。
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

:::fig stage3-l10-6.png | 图 6：PG 网络检查顺序示意图。每项检查负责不同问题，不能相互替代。
:::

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
:::
