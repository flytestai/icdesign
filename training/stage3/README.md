# 阶段三统一项目实训包

## 先完成一次离线练习

解压后在包根目录运行 `python lesson.py 11`。课号可选 1–41，使用 Python 3 和标准库。先选择一项决策，再口述四个追问，按回车对照解释。`cases/extensions.csv` 给出双宏、门控、扫描和分频的教学观察记录。每个课号对应独立题设，第 20 课的覆盖练习与第 22 课首次建树案例规模不同。

建议先完成 9–12 课的同窗记录，再做 17、22、24、33、38、39 课的报告对比。最后查看总表。所有这些文件均为教学材料，不能替代授权网表或真实项目结果。



练习设计为 `stage3_block`。其 17 个信号管脚与第 05 课一致。`rtl/stage3_block.v` 和 `inputs/top.sdc` 是可检查的起始输入。`cases/` 内是同一设计的教学模拟记录，用于演练读报告、筛选修复和审核交付。所有样本都有明确的设计版本与分析条件。

## 桌面练习

1. 解压后在目录中运行 `python review.py summary`，查看交接节点的状态与 `NOT RUN` 项。样本有待处理事项，命令退出码为 2。
2. 运行 `python review.py compare cases/post_cts_before.csv cases/post_cts_candidate.csv`。比较每个 View，决定候选版是否可放行，并指出被总览 WNS 掩盖的场景。
3. 运行 `python review.py compare cases/post_cts_before.csv cases/post_cts_repaired.csv`，复查修正版。再把第 23、24、33、34 课的改动对象、回归结果与回退条件写进 `cases/handoff-template.csv` 的副本。
4. 从模拟交付矩阵识别 `NOT RUN` 和版本不一致的风险。只有取得授权组件、按项目规范运行并附上真实证据，才能用实际结果替换模拟值。

`cases/diagnostics.csv` 还可用于各阶段的桌面练习。第 08、11 课比较同层资源下的通道宽度，第 14 课解释 PG 连通通过后为何仍可能出现压降，第 16 课比较同一 GCell 和层容量条件下的溢出，第 39–41 课检查 ECO 连通与 Fill 后 Setup。表内门槛是练习题的给定条件。每题写下应变更的一个因素、回归项和需要保留的证据。供电预算、多域 UPF 和复杂 Via 检查可查 [PowerPlan 进阶参考](powerplan-reference.md)。

第 09–12 课可使用 [Floorplan 实训记录模板](cases/floorplan-review-template.md)，依次提交 Row 与 Pin 审计、层次约束试摆、同窗口拥塞对照、恢复与交接。每一课填写同一项目的版本和证据路径。

[项目回归练习数据](cases/project-review-cases.csv) 覆盖第 17、22、24、38–40 课。按 `case_id` 汇总相关记录，区分同一候选的分析视图与观察窗口。先判断目标是否改善，再逐项核对其他规则和需要回退的风险。表中数值和门槛均为教学样本。第 41 课使用网页上的同版签核事故题，解释哪些报告需要重跑。

第 38–39 课使用 [布线与 ECO 交接记录](cases/route-eco-review-template.md)。上机时可在配置好的 Legacy Innovus 会话中加载 [同口径报告脚本](route-review.tcl)，分别从布线基线与 ECO 候选归档 DRC、连通、天线、RC 提取和两类时序。桌面练习可用 `review.py compare` 依次将 [基线](cases/route_eco_base.csv) 和 [第一次试修](cases/route_eco_trial.csv)、[第二次试修](cases/route_eco_retry.csv) 比较，再将结果和 `macro_corner_via` 的几何与连通记录合并评审。

## leon 参考项目的逐行注释

`leon/` 中的十份 `.tcl.txt` 对应公共设置和导入、Floorplan、PowerPlan、Pre-CTS、CTS、Post-CTS、Route、OptRoute、ChipFinish 九段。每个编号对应该脚本段的一行。网站阶段三导读提供模块拆解和输入输出表，每课附对应行号与读码任务。

参考脚本使用 `leon` 和 45nm 参考库。以下上机准备对应包内的 `stage3_block`；在授权 Innovus 环境中练习时，请根据实际设计核对网表、库、约束、目录和保存点。注释稿保留原命令供课程比对。

## 上机准备

本机需有 Cadence Innovus 20.10 Legacy UI 或经实验室验证的兼容版本、有效许可和被授权使用的标准单元库。先通过实验室综合流程读取 RTL 和 SDC，生成顶层 `stage3_block` 的映射网表。SDC 的 `4.000`、`0.400` 等是以 ns 为基础的教学起点，通过工具单位报告确认后再使用。

复制 `project.example.tcl` 为 `project.local.tcl`，填写网表、Tech LEF、单元 LEF、实际 PG 名称及 MMMC 定义文件。MMMC 需关联真实 `.lib`、SDC、RC Corner 和有效的 Setup/Hold View。环境、工艺参数、PG、放置、CTS、布线、DFM 和签核脚本由实验室提供或学员按相应课程写入 `steps/`，使用相同输入与单位。包内 RTL 是单电源域基础版。SRAM/ROM、ICG、UPF、多域等进阶例子由实验室版本提供相应网表、LEF、Liberty 与授权模型，或用样本完成报告练习。

## 上机运行与交接

从包目录执行 `tclsh flow.tcl` 可查看用法。启动 Innovus 前设置 `STAGE3_STEP`，例如在 Linux 中运行 `STAGE3_STEP=init innovus -files flow.tcl`。各节点建议用新会话运行，阶段脚本存放在 `steps/`，按以下顺序进行。每步先核对前一阶段的数据库和报告，再放行给后续阶段。

| 节点 | 课时 | 需要交的证据 |
|---|---|---|
| `init` | 02 | `l02_init.enc`、Top、端口、活动视图、导入日志与恢复验证 |
| `floorplan` | 12 | `l12_floorplan.enc`、同版 DEF、宏与 IO、Row 审计、规划预检 |
| `pg_build` | 13 | `l13_pg_built.enc`、单域供电路径与参数对照 |
| `pg_accept` | 14 | `l14_fp_pg.enc`、PG 连通、IR/EM 运行状态和恢复证据 |
| `place_legal` | 15 | `l15_place_legal.enc`、合法化与固定对象记录 |
| `place_cong` | 16 | `l16_cong_candidate.enc`、拥塞 A/B 与合法性回归 |
| `place_timing` | 17 | `l17_timing_candidate.enc`、Setup/Hold 路径和同视图回归 |
| `pre_cts` | 18 | `l18_pre_cts.enc`、Placement 合法、Pre-CTS 时序与覆盖率 |
| `cts` | 22 | `l22_cts.enc`、CCOpt 模式、Sink/Skew 及同口径 Setup/Hold |
| `cts_accept` | 32 | `l32_clock_accept.enc`、多视图验收；第 33、34 课可用副本进行对照 |
| `route_base` | 38 | `l38_eco_base.enc`、布线几何与连通、天线、RC 和时序 |
| `eco` | 39 | `l39_eco_accept.enc`、ECO 记录、重新提取和回归 |
| `finish` | 40 | `l40_finish_candidate.enc`、Fill、DFM 与复检 |
| `handoff` | 41 | `l41_handoff.enc`、最终同版文件、签核报告与校验和 |

脚本要求每个外部阶段文件运行后把 `stage3_stage_accepted` 设为 `1`，表示操作者已经审核了该阶段的证据。主驱动只按依赖恢复与保存数据库。它不代替各阶段的工艺脚本或正式签核。运行失败会保留日志；若数据库保存到一半，先确认输出与工具版本，再在一个新的工作副本中重跑。

旧版实训的 `l14_fp_pg.enc` 快照若有同版连通与环境记录，可在核对后从 `place_legal` 节点继续。
