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
