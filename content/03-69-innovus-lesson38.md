---
id: 03-69-innovus-lesson38
no: 41
stage: 3
title: 第 9 课时｜Floorplan：Row、Site、布线轨道与物理单元
en: Floorplan: Rows, Sites, Tracks and Physical Cells
hours: 1
tags: [Innovus, Floorplan, Row, Site, Track, DEF]
summary: 用同一个 SRAM 宏角分清摆放格、制造网格和走线轨道，算出一段 Row 的实际端点，并核对可放位置和 Pin 接入。
---

## 第 9 课时｜Floorplan：Row、Site、布线轨道与物理单元 {#l9}

:::note 本课实训
- 主任务（建议实操 30–35 分钟）：检查 SRAM 宏角一段短 Row 和一只 Pin。先算尺寸，再在 Innovus 里核对。
- 交付：一张 Row/Pin 记录，写出实际端点、连续可用 Site 数、Pin 所在层和候选轨道。
- 第 9–12 课共用「东侧输出组和 SRAM 通道」案例。截图是真实软件界面，课内数字是教学数据。实机练习请填写自己的对象和坐标。
- [下载实训记录表所在的实训包](/downloads/stage3-innovus-lab.zip) · [各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::goal 能判断一只单元为什么摆不进去，并指出一只 Pin 的接入还要查哪一层和哪条轨道。
:::

:::scene 打开第 8 课的 Floorplan，宏角看起来还有一块空地。摆放工具却放不下一只 5-Site 宽的单元。旁边的 Pin 也只有很窄的接入空间。先把这两个问题各自量出来。
:::

### 一、先分清三种网格

| 你要回答的问题 | 看什么 | 从哪里读 |
|---|---|---|
| 单元能摆在哪里？ | Row 是一排摆放位置，Site 是其中的基本摆放格 | DEF 的 ROW、库 LEF 的 SITE 和单元方向 |
| 几何坐标能否按工艺精度表示？ | 制造网格规定图形可使用的坐标粒度 | Tech LEF 的 MANUFACTURINGGRID 和数据库单位 |
| 这层金属能沿哪里走？ | Routing Track 给出某层的轨道位置 | DEF 的 TRACKS，工具图层与位置查询 |

:::term Row / Site | 摆放行与基本摆放格
先看同一行能连续使用几格，再看尺寸、朝向与库规定。两个分开的 3-Site 空档各自只能容纳 3 格宽度。
:::

:::term Routing Track | 布线轨道
特定金属层上的候选走线路径。Pin 图形覆盖轨道后，还要查间距、Via 和相邻层。
:::

:::term DBU | 数据库单位
DEF 用整数写坐标。若每微米有 1000 DBU，坐标 10000 就表示 10 µm。
:::

### 二、用三个数字定位短行

下面是教学 DEF 片段。第 1 行确定换算单位，第 2 行是普通横向 Row，第 3 行给出 M3 轨道。

```def
# 本段是教学片段，1 µm = 1000 DBU。
UNITS DISTANCE MICRONS 1000 ;
# 行从 X=10000 开始，沿 X 重复 6 次，每次前进 180 DBU。
ROW ROW_42 CoreSite 10000 21060 FS DO 6 BY 1 STEP 180 0 ;
# 按不同的 Y 坐标枚举 M3 水平轨道的位置。
TRACKS Y 110 DO 300 STEP 180 LAYER M3 ;
```

| 要算的值 | 算法 | 结果 |
|---|---|---:|
| Row 左边起点 | `10000 ÷ 1000` | 10.000 µm |
| 最后一格的起点 | `(10000 + 5 × 180) ÷ 1000` | 10.900 µm |
| Row 最右端 | `10.900 + 0.180`，此题库 Site 宽为 0.180 µm | 11.080 µm |

最后一格的起点还要加上这一格的实际宽度。若两端各占 1 格，剩 4 格。这段 Row 放不下 5-Site 单元，即使全局报表里还有不少空余。`FS` 是这条行记录的方向。相邻行是否适用要看库的方向、对称性与电源脚。

再看一只 M3 Pin。教学图形的 Y 范围为 21.120–21.220 µm。用轨道公式 `(110 + 117 × 180) ÷ 1000` 算得 21.170 µm，落在图形范围内。这给出一个**候选**轨道。第 11 课还要查 Via 包围、邻层和绕出方向。 [Si2 LEF/DEF 规范](https://si2.org/lef-def-downloads/)

### 三、在 Innovus 里依次核对三处

**步骤 1 · 找短行。** 恢复第 8 课的快照，在右侧显示面板打开 Row。先点一条连续的普通行，再放大宏角，量短行的起点和右端。记录 `Row 名、Site、方向、连续可用格数`。使用现有行段时，已经剪掉的部分已经体现在长度里。

:::fig innovus-doc-11.png | 真实 Innovus 版图。①在右侧找到 Row 显示。②放大 Core 内的平行行。③沿宏边找实际行段的终点。
89,53
62,62
28,47
:::

**步骤 2 · 查 Pin 和轨道。** 先在版图选目标对象，从属性读实际层与形状，再只显示这一层轨道，记录经过 Pin 的候选位置。查的是顶层 IO 时可用 Pin Editor 对照层与 Snap。查宏端口时从已选宏的库 Pin 图形和当前宏朝向回读位置。

:::fig innovus-doc-10.png | 真实 Innovus 网格视图。①找到显示控制。②放大目标窗口，切到实际金属层核对可见轨道。
89,46
50,54
:::

:::fig innovus-l05-pin-editor-real.png | 真实 Innovus Pin Editor，用于核对顶层 IO。①选择目标端口。②核对信号层与边界。③查看 Snap，对改动后的实际位置重新检查。
18,52
81,18
64,76
:::

**步骤 3 · 核对占用格子的单元。** 选中行端或宏附近的一只单元，读 Master（库单元名）、方向和坐标。已插入端帽或 Tap 时查看它占用的格子。暂未插入的项目按工艺要求写明负责阶段。

:::fig innovus-doc-34.png | 真实 Innovus 单元属性视图。①选中目标实例。②回读 Master、坐标与朝向，再查对应的物理库规则。
19,38
77,47
:::

| 物理单元 | 一句话用途 | 本课要确认 |
|---|---|---|
| EndCap | 处理行端的工艺结构 | 项目指定的 Master、行端覆盖、插入时点 |
| Well Tap | 提供井或衬底的连接 | 批准的 Master、最大间距和宏角空档 |
| Tie High / Low | 给常量负载提供固定逻辑值 | 常量网、适用扇出、项目插入阶段 |
| Filler / Decap | 分别处理行间空隙、补充局部去耦 | 分开记录用途、插入计划和占用空间 |

### 四、Tcl 只做一件事，复算 Row 右端

下面在普通 Tcl 8.6 就能执行。先手算，再逐行读。上机时把四个输入换成当前 DEF 和 LEF 查到的值。

```tcl
# 在 Tcl 8.6 中复算教学 DEF 的 ROW_42，不需要加载数据库。
set dbu 1000 ;# 每微米包含 1000 个 DBU。
set origin 10000 ;# 从 DEF 取第一个 Site 的 X 起点，单位 DBU。
set count 6 ;# 从 DO 字段取横向重复数。
set step 180 ;# 从 STEP 字段取相邻 Site 起点的 X 间距。
set width 180 ;# 从 LEF 读 Site 宽度并换成 DBU。
set last [expr {$origin + ($count - 1) * $step}] ;# 从第一格走 5 个间距得到第六格起点。
set right [expr {$last + $width}] ;# 在最后一格起点上加实际宽度。
puts [format "last=%.3f um right=%.3f um" [expr {double($last) / $dbu}] [expr {double($right) / $dbu}]] ;# 统一换算成微米再打印。
```

期望值为 `last=10.900 um right=11.080 um`。对不上时，依次查 DBU、行起点、Site 宽度和 GUI 是否选到了实际 Row。

:::fold 进阶 · 多行、剪行与 leon 物理单元脚本
- 两行高的单元要看相邻行可用区间的交集，再看 Site 类型、合法方向和电源 Rail。两行有余量但错开，交集也可能过窄。
- STEP 大于 Site 宽度时，公式仍能算最后边界。可用空间中可能存在间隙，连续长度要按实际格子查。
- Halo、Blockage 和剪行可能覆盖同一段。先看数据库已经剪掉了什么，再统计仍在行内但禁止摆放的位置，避免同一处扣两遍。
- `leon` 参考脚本里实例前缀、实际 Master 与库定义应一起检查。若名字像 WELLTAP，Master 却是 DECAP8，要在库和 PDK 查到井接触用途才可采用。清理旧结果时先核对删除命令实际匹配的对象。
- [打开 leon Floorplan 逐行注释](/lesson/03-01-innovus-plan/#leon-floorplan)
:::

:::fold 进阶 Tcl · 从导出的 DEF 批量读普通横向 Row
把上面的 DEF 片段保存为 `l09_floorplan.def`。下面只匹配各自独占一行、`BY 1 STEP … 0` 且指定 Site 的记录。异形行、多种 Site 与断行分别按实际几何审计。

```tcl
# 从当前目录读取教学 DEF，或把文件和 Site 参数改成自己的项目值。
set channel [open l09_floorplan.def r] ;# 只读打开 DEF。
try { ;# 保证读取失败时也会关闭通道。
    set data [read $channel] ;# 读取文本供后面查单位与 ROW 记录。
} finally { ;# 正常结束和异常都会进入此分支。
    close $channel ;# 释放已打开的文件。
}
if {![regexp -line {^[ \t]*UNITS DISTANCE MICRONS ([0-9]+)[ \t]*;} $data -> dbu] || $dbu <= 0} { ;# 一次核对单位行及其合法性。
    error "Missing or invalid DEF units" ;# 无法换算时给出明确错误。
}
set rowPattern {^[ \t]*ROW (\S+) CoreSite (-?\d+) (-?\d+) (\S+) DO (\d+) BY 1 STEP (\d+) 0[ \t]*;} ;# 只匹配本题 CoreSite 的规则横向行。
set widthDbu 180 ;# 取库里这个 Site 的实际宽度。
set hits 0 ;# 统计成功匹配的有效行。
foreach line [split $data "\n"] { ;# 逐条扫描各自独占一行的 ROW。
    if {![regexp $rowPattern $line -> name x y orient count step]} {continue} ;# 跳过其他语句和未覆盖的格式。
    if {$count < 1 || $step < 1} {continue} ;# 排除无效的行数或节距。
    set right [expr {double($x + ($count - 1) * $step + $widthDbu) / $dbu}] ;# 合并起点、节距和宽度并换算成微米。
    puts [format "%s %s y=%.3f um right=%.3f um" $name $orient [expr {double($y) / $dbu}] $right] ;# 打印供标尺复核的行名、方向和坐标。
    incr hits ;# 记下一条已核算的横向行。
}
puts "matched horizontal rows: $hits" ;# 若为零，先查 Site 名、格式和实际导出文件。
```

对教学片段应读到 `ROW_42 FS y=21.060 um right=11.080 um`，匹配数为 1。
:::

:::pitfall 把最后一个 Site 的起点抄成行右端
本例会把 11.080 µm 写成 10.900 µm，差整整一个 Site。选中实际 Row，用起点、节距、重复数和库宽度重新计算。
:::

:::lab 交给第 10 课一张表
填一段普通 Row、一段宏角短 Row，以及一只目标 Pin。对短行给出「可连续用几格，5-Site 单元能不能放」。对 Pin 给出层、候选轨道和仍需查的 Via 条件。
:::

:::quiz
横向 6 格的 Row 从 10.000 µm 起步，步距与格宽均为 0.180 µm，右端在哪？|第六格起点是 10.900 µm，加一格后最右到 11.080 µm。
两个分开的 3-Site 空档能放一只 5-Site 单元吗？|不能。要在同一合法行段找到至少 5 个连续 Site。
制造网格检查通过，就说明 Pin 可以接出吗？|还要核对目标层轨道、Pin 形状、Via 和邻层的接入条件。
如果脚本用 DECAP8 当 Well Tap，应该先查哪项？|核对实际库 Master 和 PDK 批准的用途与布置间距。
:::

:::check
- 能分别解释摆放格、制造网格与轨道。
- 能手算最后格起点和真实右端，能用 GUI 交叉核对。
- 能记录短行和 Pin 的未解决问题，供下一课使用。
:::

[进入第 10 课 · 挑一块区域放好东侧输出组](/lesson/03-40-innovus-lesson9/#l10)

### 五、Site 家族的完整知识：从一行 Row 看懂整个放置网格

前面的章节教了怎么用三个数字定位短行。这一节把 Site 和 Row 的知识补成完整体系——这两个对象是 Placement、CTS、Route 一切合法性判断的几何基础，面试里「Row 是怎么来的」也是高频题。

#### 5.1 Site 的五个属性

Site 在 LEF 里定义，是标准单元放置的最小网格单位。每个 Site 有五个属性必须能脱口而出：

| 属性 | 典型值（40nm 项目） | 作用 |
|---|---|---|
| SITE 名称 | tsmc40 SC（对应库文件名） | LEF 里 `SITE` 声明，所有标准单元按它对齐 |
| Site Width | 0.19~0.2 μm | 横向最小步进；单元宽度必须是它的整数倍 |
| Site Height | 1.8~2.4 μm（= Row 高） | 纵向步进；倍高单元占 N 行时高度是它的整数倍 |
| 对称性 | SYMMETRY X Y MX R90 等 | 决定允许的翻转方向（R0 / MX 交替行的来源） |
| CLASS | CORE | 区分 CORE / IO / BUMP 等不同 Site 用途 |

**为什么单元宽度必须是 Site Width 的整数倍？** 因为合法化时工具只能把单元「吸附」到 Site 网格上。一个宽度不是整数倍的单元永远无法合法放置，综合库一般都保证这一点；但如果你手写 ECO 脚本从别的库抓单元进来，这就是 off-row 的头号来源。

#### 5.2 Row 的方向与交替

相邻 Row 的方向通常交替：R0（正常）、MX（上下翻转）。这不是随意设置——标准单元的电源轨画在单元的上下边界（VDD 一条、VSS 一条），只有相邻行互为镜像，边界上的电源轨才能「VDD 对 VDD、VSS 对 VSS」对齐，Rail 才能一条直线穿过去。

| Row 方向 | 含义 | 电源轨对齐效果 |
|---|---|---|
| R0 | 单元方向正常 | 行底边接 VSS、顶边接 VDD（以库定义为准） |
| MX | 垂直镜像 | 行底边接 VDD、顶边接 VSS——与相邻 R0 行正好互补 |
| R180 / MY | 旋转或水平镜像 | 40nm 项目标准流程不使用，见到先查 LEF |

**动手验证**：在 Innovus 里 `getDb` 层面查询（或 GUI 里点一行 Row 看属性），确认第一行是 R0 还是 MX，再数一下相邻两行的方向是否交替。如果全是同方向，Rail 结构必然接不上，这是 Floorplan 检查的必查项。

#### 5.3 倍高单元（Double-height Cell）

低功耗和高速库常有高度为 2×、3× Row 高的单元（如 LVT 的大驱动、某些 Hold 单元）。倍高单元跨越多行，带来三条硬规则：

1. **必须从偶数行（或固定奇偶对齐）开始**。跨 2 行的单元只能落在「R0+MX」或「MX+R0」的特定组合上，否则上下边电源轨对不上。工具的合法化会自动处理，但手工 ECO 挪动时要留意。
2. **跨越的行必须连续可用**。如果其中一行被 Macro 或 Blockage 剪断，倍高单元就放不进去——剪 Row 时（`cutRow`）要先查设计里有没有倍高单元横跨此处。
3. **Well Tap 覆盖**。阱接触（tap）要求按倍高单元整体计算，插入 tap 时要确认覆盖住整个高度，否则 latch-up 防护失效。

:::term Well Tap | 阱接触单元
插在 Row 里定期出现、把 N 阱/P 阱接到电源轨的物理单元。它的作用是把晶体管的阱电位「钉」在电源上，防止 CMOS 的闩锁效应（latch-up）。40nm 项目要求每个 Row 内 tap 间距不超过工艺规则的上限（常见 15~30 μm 一颗），由 `addWellTap` 按间距自动铺满。tap 位置在 CTS 之后就不该再动——它会顶掉别的单元位置，把合法化结果搅乱。
:::

#### 5.4 Row 剪切的完整场景

第 2~4 节教了怎么「定位短行」，这里把「为什么要剪 Row」补全。剪 Row（`cutRow` / GUI 的 Cut Row）的场景有四类：

| 场景 | 谁来剪 | 注意点 |
|---|---|---|
| Macro 占位区 | 工具按 Macro footprint + Halo 自动剪 | Halo 大小决定剪掉的范围，别手工补剪 |
| Region / Fence 排斥区 | 工具按约束剪 | 约束删除后 Row 不会自动恢复，要重建 |
| IO 区域穿越 Core | Floorplan 手工剪 | 40nm 项目 die 内无 IO 穿越时可跳过 |
| PG 结构避让 | 一般不剪 Row | Rail 是贴着 Row 长的，剪 Row 会让 Rail 断开 |

**纪律**：剪 Row 只应该由工具按约束做，手工剪只在明确知道后果时使用。每剪一次都要重新核对「Row 总长度」与「单元总面积」的比值（可放置率）——这是第 12 课交接检查的输入之一。

### 六、布线轨道（Track）的体系知识

#### 6.1 Track 是什么、谁定义的

Track 是每层金属上的布线中心线网格，由 LEF 里的 `LAYER ... SPACING / PITCH` 加 tech lef 的 `TRACKS` 声明定义。Innovus 里 `getTracks`、GUI 的 Track 显示开关都能看到。Track 决定了：

- **信号线只能沿 Track 走**（含半格偏移的 off-track 情形由工具受限使用）；
- **pin 最好落在 Track 交叉点上**——第 11 课的 Pin Access 直接依赖这一点；
- **通道容量 = (区域宽度 ÷ pitch) 取整**，拥塞预估就是拿它当分母。

#### 6.2 每层的 Track 参数表怎么读

读一张 40nm 项目的 Track 表，先看三列：

| 列 | 怎么读 | 常见值 |
|---|---|---|
| Layer | 金属层名 | M1 ~ M10 |
| Direction | 该层首选方向（H / V） | 相邻层必须交替 |
| Pitch | 相邻 Track 的间距 | 越先进 pitch 越小；40nm M2~M6 在 0.2 μm 量级 |
| Offset | Track 网格的起点偏移 | 与 Row 高、Site 对齐相关，改它会连锁影响 pin 落点 |

**方向交替**是铁律：M2 水平、M3 垂直、M4 水平……这样相邻层的过孔才能垂直换层。如果你看到两层同方向，多半是 LEF/tech 文件装错了版本，必须停下来核对，不然后面 Route 会大面积 short。

#### 6.3 Track 与宏 Pin 的错位问题

宏（SRAM）的 PG Pin 和信号 Pin 是库方定义的，坐标未必落在我们的 Track 网格上。错位带来的后果：

- Pin Access 变差：连线要绕半格才能接上，通道利用率下降；
- 严重时个别宏 Pin 永远接不通，DRC 报 open。

**处理顺序**：先确认宏的 LEF 版本与项目一致 → 检查 Track offset 是否可以微调（`create_track` 加一层补充网格，不动原有网格）→ 最后才考虑单独为这颗宏开特殊布线规则。不要一上来就改全局 Track——它会牵动整个设计的 pin 落点。

#### 6.4 NTS（Non-preferred Track）

布线允许走非首选方向（例如在水平层走垂直线），叫 non-preferred direction routing。它能救急（绕开拥塞），但会：

- 增加同层交叉的 congestion 压力；
- 让 DRC 检查的复杂度上升（工艺对 45°/非首选线的规则更严）；
- 部分签核提取对 non-preferred 走线的模型精度较差。

40nm 项目的纪律：实现阶段允许工具按模式用 NTS，但signoff前要用 `setNanoRouteMode -routeWithEcoRoute false` 一类的模式设置复查报告，确认没有大面积 NTS 残留。把「NTS 使用率」作为交接清单的一项。

### 七、物理单元家族：filler、decap、tap、endcap 的分工

Floorplan 与 Placement 阶段会在 Row 里预留/插入四类「不做逻辑」的物理单元，面试和实际项目都爱考它们的分工与插入时机：

| 单元 | 作用 | 插入时机 | 40nm 项目做法 |
|---|---|---|---|
| Filler（填充单元） | 补齐 Row 连续性、满足 N阱/P阱连续与 dummy poly 规则 | Placement 合法化之后、route 前 | `addFiller` 按库优先级顺序插入 |
| Decap（去耦电容单元） | 增加局部电荷储备、抑制动态 IR 尖峰 | 与 filler 同期或之后 | 高活动区域优先铺 decap 型 filler |
| Well Tap（阱接触） | 防 latch-up，钉住阱电位 | Floorplan 完成后立刻插 | `addWellTap -cell ... -inRowOnly`，间距按工艺规则 |
| Endcap / Boundary（边界单元） | 封住 Row 两端、宏边界，保证阱与电源轨连续 | Row 建好后、place 前 | `addEndCaps` 全 Core 铺，宏边界的叫 macro boundary |

**顺序纪律**：tap 和 endcap 先行（它们占位置，是「永久居民」），filler 和 decap 最后（它们是「补缝材料」）。顺序反了会出现 tap 被顶走、阱不连续的隐患。CTS 之前必须完成 tap/endcap；filler 可以等到 route 收尾再补一次（被 ECO 顶掉的缝）。

:::pitfall 把 filler 当成「占位的小垃圾」随手删
**现象**：为了给 ECO 腾位置，`deleteFiller` 一把梭把大片 filler 全删了。

**事实**：filler 不只是填缝——它承担阱连续、dummy poly 密度、局部 decap 三个物理职责。大片删除会让该区域阱密度检查（density check）直接报错，decap 损失还会抬升局部动态 IR。

**做法**：ECO 只删目标位置附近的 filler；ECO 完成、ECO route 收尾后立即重新 `addFiller` 补齐，并重跑一次物理检查再保存数据库。
:::

### 八、与 40nm 项目对齐的自检清单

把本课知识收进一张可执行的清单，第 12 课交接时会直接引用：

| 检查项 | 合格标准 | 检查命令/入口 |
|---|---|---|
| Row 方向交替 | 相邻行 R0/MX 交替，无全同行 | GUI 显示 Row，抽查相邻两行 |
| Rail 对齐 | 每行上下边界电源轨与相邻行互补 | 放大任意两行交界处 |
| Tap 覆盖 | 全 Core 覆盖、间距合规、倍高单元区域完整 | addWellTap 日志 + 抽查 |
| Endcap 封边 | 所有 Row 两端与宏边界有 boundary 单元 | 显示 Std-Cell 层抽查 |
| Track 方向交替 | 相邻金属层 H/V 交替 | getTracks 输出或 Track 显示 |
| 宏 Pin 落 Track | 抽查 3 颗宏的信号 Pin 落点 | 点 Pin 看坐标 vs Track |
| 可放置率 | Row 总长 × Row 高 ≥ 单元总面积 ÷ 目标利用率 | 用本课 Tcl 脚本复算 |

:::lab 上机练一遍
1. 恢复第 9 课起点快照，用 GUI 打开 Row、Site、Track 三层显示。
2. 抽查任意两行相邻 Row 的方向，确认 R0/MX 交替，截图记录。
3. 查询 Site 的 Width/Height/SYMMETRY，与库 LEF 里的 SITE 声明对照。
4. 运行 `getTracks` 输出 M2~M6 的方向与 pitch，手工抄成一张表。
5. 检查 Well Tap 与 Endcap 的覆盖：任选三行，沿行走一遍确认 tap 间距与两端 endcap。
6. 选一颗宏，放大其信号 Pin，确认至少 80% 的 Pin 落在 Track 网格上，记录落点偏差。
7. 用第 4 节的 Tcl 复算 Row 右端，并顺手算出「可放置率」，记入交接表。
8. 把以上七项证据（截图/命令输出）按验收模板归档，命名 `l9_grid_evidence`。

验收标准：清单 8 项全部有证据；任何一项不达标，回到对应小节修完再归档。
:::

:::pitfall 只看 Row 长度不看 Track，就断定通道够用
**现象**：宏之间留了 2 μm 通道，按 Site 宽度一算能塞十几行单元，觉得肯定够。

**事实**：通道里要跑的是**布线轨道**不是单元。2 μm ÷ M4 pitch（约 0.2 μm）= 10 条 Track，再扣掉 PG 占用的轨道、宏 Pin 引出的轨道，真正可用的信号轨道可能只剩 6 条。

**后果**：place 收敛时工具会硬往这条通道塞线，overflow 出现在 macro 边界，route 阶段绕不过去，被迫回 floorplan 重摆宏——返工成本远高于在 floorplan 阶段多算一步。

**做法**：估算通道容量永远用 Track pitch 计算，并预留 PG 与 pin access 的份额；关键通道在 floorplan 阶段就用 trial route 试探一遍（第 11 课展开）。
:::

:::pitfall 倍高单元和普通单元混放时，忘了检查跨行对齐
**现象**：库里有 2× 高度的单元，place 后 checkPlace 报 off-row，怎么合法化都清不掉。

**事实**：倍高单元要求跨行组合固定（R0+MX 或 MX+R0），如果它落点处的第一行是「错误奇偶」，永远不会合法。

**做法**：确认库的倍高单元跨行要求 → 检查 Row 起始行的奇偶方向 → 必要时在受影响 Row 区间重建 Row（保证从正确奇偶开始），而不是反复 place。
:::

:::check
- 能说出 Site 的五个属性，并解释单元宽度为什么必须是 Site Width 整数倍
- 能解释 Row 方向为什么要 R0/MX 交替，和电源轨的对齐关系
- 能说出倍高单元的三条硬规则，以及 off-row 反复清不掉时的排查入口
- 能用 Track pitch 估算通道容量，并知道要预留 PG 与 pin access 份额
- 能区分 filler / decap / tap / endcap 四类物理单元的作用与插入时机
- 能说出 NTS 路由的收益与代价，知道交接时要检查 NTS 使用率
- 会跑「八、自检清单」的七项检查并归档证据
:::
