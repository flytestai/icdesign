# 阶段三统一项目实训包

练习设计为 `stage3_block`。其 17 个信号管脚与第 05 课一致。`rtl/stage3_block.v` 和 `inputs/top.sdc` 是可检查的起始输入。`cases/` 内是同一设计的教学模拟记录，用于演练读报告、筛选修复和审核交付。所有样本都有明确的设计版本与分析条件。

## 桌面练习

1. 解压后在目录中运行 `python review.py summary`，查看六次交接的状态与 `NOT RUN` 项。样本有待处理事项，命令退出码为 2。
2. 运行 `python review.py compare cases/post_cts_before.csv cases/post_cts_candidate.csv`。比较每个 View，决定候选版是否可放行，并指出被总览 WNS 掩盖的场景。
3. 运行 `python review.py compare cases/post_cts_before.csv cases/post_cts_repaired.csv`，复查修正版。再把第 23、24、33、34 课的改动对象、回归结果与回退条件写进 `cases/handoff-template.csv` 的副本。
4. 从模拟交付矩阵识别 `NOT RUN` 和版本不一致的风险。只有取得授权组件、按项目规范运行并附上真实证据，才能用实际结果替换模拟值。

`cases/diagnostics.csv` 还可用于各阶段的桌面练习。第 08 课比较同层资源下的通道宽度，第 12 课说明为什么 PG 连通通过仍有压降问题，第 16 课比较同一 GCell 和层容量条件下的溢出，第 39–41 课分别检查 ECO 连通与 Fill 后 Setup 退化。表内门槛是练习题的给定条件。每题写下应变更的一个因素、回归项和需要保留的证据。

## 上机准备

本机需有 Cadence Innovus 20.10 Legacy UI 或经实验室验证的兼容版本、有效许可和被授权使用的标准单元库。先通过实验室综合流程读取 RTL 和 SDC，生成顶层 `stage3_block` 的映射网表。SDC 的 `4.000`、`0.400` 等是以 ns 为基础的教学起点，通过工具单位报告确认后再使用。

复制 `project.example.tcl` 为 `project.local.tcl`，填写网表、Tech LEF、单元 LEF、实际 PG 名称及 MMMC 定义文件。MMMC 需关联真实 `.lib`、SDC、RC Corner 和有效的 Setup/Hold View。环境、工艺参数、PG、放置、CTS、布线、DFM 和签核脚本由实验室提供或学员按相应课程写入 `steps/`，使用相同输入与单位。包内 RTL 是单电源域基础版。SRAM/ROM、ICG、UPF、多域等进阶例子由实验室版本提供相应网表、LEF、Liberty 与授权模型，或用样本完成报告练习。

## 上机运行与交接

从包目录执行 `tclsh flow.tcl` 可查看用法。启动 Innovus 前设置 `STAGE3_STEP`，例如在 Linux 中运行 `STAGE3_STEP=init innovus -files flow.tcl`。各节点建议用新会话运行，阶段脚本存放在 `steps/`，按以下顺序进行。每步先核对前一阶段的数据库和报告，再放行给后续阶段。

| 节点 | 课时 | 需要交的证据 |
|---|---|---|
| `init` | 02 | `l02_init.enc`、Top、端口、活动视图、导入日志与恢复验证 |
| `fp_pg` | 14 | `l14_fp_pg.enc`、IO 与 Macro、PG 连通和布局规划记录 |
| `pre_cts` | 18 | `l18_pre_cts.enc`、Placement 合法、Pre-CTS 时序与覆盖率 |
| `cts` | 22 | `l22_cts.enc`、CCOpt 模式、Sink/Skew 及同口径 Setup/Hold |
| `cts_accept` | 32 | `l32_clock_accept.enc`、多视图验收；第 33、34 课可用副本进行对照 |
| `route_base` | 38 | `l38_eco_base.enc`、布线几何与连通、天线、RC 和时序 |
| `eco` | 39 | `l39_eco_accept.enc`、ECO 记录、重新提取和回归 |
| `finish` | 40 | `l40_finish_candidate.enc`、Fill、DFM 与复检 |
| `handoff` | 41 | `l41_handoff.enc`、最终同版文件、签核报告与校验和 |

脚本要求每个外部阶段文件运行后把 `stage3_stage_accepted` 设为 `1`，表示操作者已经审核了该阶段的证据。主驱动只按依赖恢复与保存数据库。它不代替各阶段的工艺脚本或正式签核。运行失败会保留日志；若数据库保存到一半，先确认输出与工具版本，再在一个新的工作副本中重跑。
