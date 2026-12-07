---
id: 03-01-innovus-plan
no: 31
stage: 3
title: 阶段三导读：40nm Innovus 项目实操路线
en: Stage 3 Guide: Innovus 40nm Project Lab
hours: 0
tags: [导读, 阶段三, Innovus, 学习路线]
summary: 41 个独立课时、统一练习项目、各阶段交接证据与进阶学习顺序。
---

## 阶段三主线：按课表顺序学 {#course-mainline}

九个模块共 41 个课时。第 03–12 课完成 Floorplan，第 13–14 课完成单电源域 PowerPlan，第 15–18 课完成 Placement 与 Pre-CTS 交接。每课开头列出实操任务、建议操作时间和提交证据。标题旁的「阅读估算」按正文长度计算，实操时间单列。

:::mainline

## 用同一个项目贯穿各阶段 {#practice}

实训包提供 `stage3_block` RTL、SDC 起点、Legacy Tcl 驱动、样本报告和可填写的交接表。真实上机需要实验环境的 Innovus 许可、综合网表、工艺库、MMMC 和各阶段脚本。桌面练习可直接使用同一 Top 的样本报告，练习定位和验收判断。

[下载阶段三统一项目实训包](/downloads/stage3-innovus-lab.zip)

第 09–12 课使用包内 `cases/floorplan-review-template.md`。四课共用一份记录，依次填写 Row/Pin、约束组、通道 A/B 和验收恢复证据。

第 17、22、24、38–40 课可用包内 `cases/project-review-cases.csv` 做回归判断。第 28 课的原始 Timing Debug 截图用于把报告与版图对应，并供第 31 课复盘。

| 验收课 | 保存点 | 操作与交接证据 |
|---|---|---|
| [02 导入](/lesson/03-33-innovus-lesson2/#l2) | `l02_init.enc` | 顶层、端口和活动视图，导入日志，新会话恢复 |
| [12 Floorplan](/lesson/03-42-innovus-lesson11/#l12) | `l12_floorplan.enc` | 宏、IO、Row、约束与可布性，Tcl 回放及同版 DEF 对照 |
| [13 单域建网](/lesson/03-70-innovus-lesson39/#l13) | `l13_pg_built.enc` | PG 脚本设置、供电路径、端点和参数对照 |
| [14 PowerPlan](/lesson/03-43-innovus-lesson12/#l14) | `l14_fp_pg.enc` | PG 结构与连通、IR/EM 运行状态和 Placement 交接 |
| [18 Placement](/lesson/03-47-innovus-lesson16/#l18) | `l18_pre_cts.enc` | 合法性、拥塞、活动 Setup/Hold View 和覆盖率 |
| [22 首次 CTS](/lesson/03-51-innovus-lesson20/#l22) | `l22_cts.enc` | CCOpt 模式、树与 Sink、同条件时序基线 |
| [32 CTS 综合交接](/lesson/03-61-innovus-lesson30/#l32) | `l32_clock_accept.enc` | 多视图验收表，第 33、34 课取副本做优化回归 |
| [38 Route 验收](/lesson/03-67-innovus-lesson36/#l38) | `l38_eco_base.enc` | 布线几何、连通、天线、提取、时序基线 |
| [39 OptRoute](/lesson/03-68-innovus-lesson37/#l39) | `l39_eco_accept.enc` | 按目标修复、重新提取与复验 |
| [40 DFM](/lesson/03-71-innovus-lesson40/#l40) | `l40_finish_candidate.enc` | 密度、填充、几何和寄生回归 |
| [41 同版交付](/lesson/03-72-innovus-lesson41/#l41) | `l41_handoff.enc` | 同版版图、网表、寄生、签核矩阵与校验和 |

复现问题时先记录 Top、Run ID、分析 View 和报告单位，提出根因，再只改一个主要因素。检查目标是否改善，也检查其他 View、连通和 DRC 是否退化。若依据不足，回到上一份已验收的快照。未执行的项目填 `NOT RUN`，豁免记录审批依据与责任人。

## 如何分配时间 {#supplement}

| 范围 | 课内主任务 | 课后或进阶 |
|---|---|---|
| 01–06 | 导入并验证同一 Top，算一套尺寸，分配 17 个管脚 | 调度、异形切角、更多批量查询 |
| 07–12 | 规划 Macro 和通道，审计 Row 与轨道，做层次约束和可布性比较，验收 Floorplan | 尝试替代通道或层次约束 |
| 13–14 | 读脚本、完成单域 PG、检查连通并判读 IR/EM | 实训包 `powerplan-reference.md` 收录供电预算、复杂 Via 与多域 UPF |
| 15–18 | 完成合法布局，定位一个拥塞点，读一条 Setup 和一条 Hold 路径，完成 Pre-CTS 验收 | 扫描重排、变异模型与共享路径悲观量 |
| 19–34 | 前检、建树、读报告、修一个故障、多场景验收 | 复杂多时钟、功耗优化、共享时钟树 ECO |
| 35–41 | 布通一版、保存基线、一次增量 ECO、同版交付评审 | 外部签核工具与 Deck 有许可时上机，其余先做报告判读 |

课堂先做每课开头的主任务。工具耗时超出课堂时，先交操作记录，课后补运行报告。

## 专项复习与故障练习 {#deep-labs}

| 想解决的问题 | 复习入口 | 做完的判断 |
|---|---|---|
| Macro 通道看起来足够，某一侧仍有拥塞 | [第 11 课](/lesson/03-41-innovus-lesson10/#l11)、[第 16 课](/lesson/03-45-innovus-lesson14/#l16) | 在同一坐标复查 Pin Access、不同层的有效容量与真实单元密度 |
| PG 连通但宏边缘出现压降热点 | [第 13 课](/lesson/03-70-innovus-lesson39/#l13)、[第 14 课](/lesson/03-43-innovus-lesson12/#l14) | 分开记录连通、Via、电流密度与压降，标明实际运行项 |
| 功能 Setup 改善，扫描 Hold 退化 | [第 23 课](/lesson/03-52-innovus-lesson21/#l23)、[第 33 课](/lesson/03-62-innovus-lesson31/#l33) | 用实训包三份 CSV 做同视图对照，判断应否回退 |
| Clock Tree 出现缺失 Sink 或共享分支异常 | [第 26 课](/lesson/03-55-innovus-lesson24/#l26)、[第 31 课](/lesson/03-60-innovus-lesson29/#l31)、[第 34 课](/lesson/03-63-innovus-lesson32/#l34) | 指出该改 Spec、做局部 ECO，还是恢复基线重跑 |
| 修复后报告版本不一致 | [第 39 课](/lesson/03-68-innovus-lesson37/#l39)、[第 41 课](/lesson/03-72-innovus-lesson41/#l41) | 说明哪些报告失效、哪些需要重跑，核验重新交付的文件 |

## 工具资料 {#plan}

本课程以实验室 Innovus 20.10 Legacy 流程为主要操作口径。命令用于教学，先核对安装版本、项目约束和库。实机图、教学示意与样本报告各自标明来源和用途。可对照 [Cadence CCOpt 培训](https://www.cadence.com/en_US/home/training/all-courses/86198.html)、[Berkeley Innovus 项目实验](https://www-inst.eecs.berkeley.edu/~eecs151/fa24/static/asic/lab4/docs/pg7-running-the-flow/) 和 [Cornell 后端实验](https://cornell-ece6745.github.io/ece6745-mkdocs/ece6745-lab7/)。
