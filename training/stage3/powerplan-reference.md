# PowerPlan 进阶参考

## 供电预算估算

先记录电源网的目标电压、电流场景、金属片阻和允许压降。稳态平均电流的起点可用 `I = P / V`，路径的粗略阻抗预算可写成 `R = ΔV / I`。例如 20 mV 的压降预算用于 0.5 A 负载时，对应 40 mΩ 的有效路径阻抗。此值用于判断数量级，实际电流与压降按不同源点、并联路径、工作场景和签核模型求得。按项目输入将预算分给封装、芯片金属、Via 与本地供电段，并复查信号布线占用。

## 复杂 Macro 接入与 Via

同名 PG Pin 可能包含多个 PORT。核对 LEF 中的 Pin 形状与层，再判断哪些端口必须接入。较长的 Via Stack 可在层间因金属宽度或包围规则缩小，逐层检查落孔、开路、Cut Spacing 与电流密度。使用实际模型评估并联 Via 的电流分配，并保留 DRC、PG 连通与 Rail 分析证据。

## 多电源域与 UPF

先从项目的功耗状态表检查 Always-on 与可关断域、域电压、供电集合和实例归属。跨域路径是否需要 Level Shifter、Isolation 或 Retention，由跨域电压、关断状态、接口方向和策略决定。核对边界单元的供电端点及位置、开关控制和域边界约束，由项目功耗意图和适用版本的 IEEE 1801 定义驱动。带低功耗意图的完整实践与后续阶段的低功耗课程衔接。

参考 [Cadence Innovus 用户指南 · Power Planning and Routing](https://qn1-next.xuetangonline.com/17315629791804.pdf#page=441) 与 [Cadence Voltus 培训](https://www.cadence.com/en_US/home/training/all-courses/82169.html)。
