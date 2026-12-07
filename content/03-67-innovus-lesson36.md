---
id: 03-67-innovus-lesson36
no: 70
stage: 3
title: 第 38 课时｜布线验收与 ECO 前基线
en: Lesson 38: Routing Acceptance and Pre-ECO Baseline
hours: 1
tags: [Innovus, 40nm, 项目实操]
summary: 汇总布线、寄生与时序基线，保存可恢复的 ECO 输入，区分当前验收与最终签核。
---

## 第 38 课时｜布线验收与 ECO 前基线 {#l38}

:::note 本课实训
- 主任务（建议实操 25–35 分钟）：Route 验收。
- 交付：l38_eco_base.enc、五类基线与下一步任务。
- 跟做范围：此处完成工程预检，最终放行见第 41 课。
- [统一项目与各阶段验收](/lesson/03-01-innovus-plan/#practice)
:::

:::goal 能从布线数据库形成可恢复的 ECO 基线，记录几何、连通、天线、寄生和时序证据，判断接下来要改哪里。
:::

:::scene 布线结束后，先保存同一版本的版图与报告。后续 ECO 改动和最终收尾都要能回到这份输入，以便判断每一次修改产生的影响。
:::

### 一、先确认检查对象

从第 37 课通过初步回归的 Post-Route 数据库启动新会话。记录 Top、Run ID、工具版本、MMMC 的 Mode 与 Corner、RC 技术文件、活动 Setup / Hold View，以及是否已有物理单元或填充。实例、网表、寄生和报告应能追溯到相同的设计版本。

:::fig stage3-l36-8.png | Innovus 20.10 主界面实拍。① Route；② Verify；③ All Colors。截图展示菜单入口。实际检查要先载入工程数据库。
35.5,4
44,4
91,15
:::

### 二、建立五项基线

| 要核对的事 | 记录 | 结果如何使用 |
|---|---|---|
| 几何 DRC | 类型、层、规则、网络、坐标 | 针对 Short、Spacing、Via 等定位；区分项目已有豁免和新增项 |
| 连通性 | Open、Short、网络、图形位置 | 标出影响的信号网或 PG 网；独立外部 LVS 留给最终版 |
| 天线 | 网络、层、报告规则和超限值 | 复查第 37 课的修复，记录需交给后续工序的项 |
| RC 与时序 | 提取版本、Setup/Hold 各 View 的 WNS/TNS 和违例路径数、最差路径、DRV | 第 39 课以相同口径比较修前修后 |
| 制造准备度 | 物理单元、填充与密度报告状态 | 记录已按项目流程完成的事项和待第 40 课处理的事项 |

:::fig stage3-l36-6.png | 布线与收尾各类检查的教学示意。阅读时分别对应几何、连通、制造规则及外部签核。
:::

如当前执行环境缺报告或许可，填 `NOT RUN` 并注明原因和责任人。`WAIVER` 需要按项目流程批准。Innovus 连通检查与独立 LVS 的输入、依据和结论各自记录。

### 三、保存并恢复 ECO 基线

在自己的训练目录中保存独立快照。下面以支持这些 Legacy 命令的项目环境为例，检查选项以当前版本与项目脚本为准。

```tcl
file mkdir checkpoints
file mkdir reports/l38
saveDesign checkpoints/l38_eco_base.enc
verify_drc
verifyConnectivity
verifyProcessAntenna
timeDesign -postRoute -outDir reports/l38/setup
timeDesign -postRoute -hold -outDir reports/l38/hold
```

把几何、连通、天线输出与这次会话日志一起保留。新会话恢复时以 `saveDesign` 生成的恢复入口或项目的 restore 脚本为准。恢复后回读 Top、关键网络数量与活动视图，确认可重现选中的一条路径或 marker。

### 四、定义交给下一工序的边界

第 39 课从 `l38_eco_base.enc` 的副本做最小改动。只有通过修复后的连通、几何和同条件时序检查，才进入第 40 课的 DFM 与填充检查。若项目流程在第 38 课之前已经做过某类填充，记录已完成的策略，并由项目流程决定 ECO 后局部清理与补填方式。第 41 课再核对最终版 GDS/OASIS、网表、寄生、签核报告和校验和。

:::lab 从一条具体问题建立 ECO 基线
1. 选一条负 Slack 路径或一处 DRC marker，记录分析视图或规则、网络、坐标和 Run ID。
2. 保存 `l38_eco_base.enc`，归档同版检查报告；从新会话恢复并重现选择的问题。
3. 填写「建议动一处、目标改善、潜在副作用、复验项」四列，供第 39 课执行。
:::

:::check
- 能用一份记录串起数据库、RC、活动视图和报告。
- 能恢复原样基线并重现一个问题，说明该问题的检查来源。
- 能判断哪些项目允许继续、哪些需要处理，并把未执行项显式标出。
:::
