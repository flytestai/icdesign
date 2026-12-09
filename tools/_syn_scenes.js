const SCENES = {
  overview:  {label:'综合在做什么', title:'Synthesis · 把行为翻译成门',      cap:'RTL 只是一段描述行为的文本，没有面积也没有延迟。综合在给定库与约束下把它映射成具体的门——这一步就定下了这颗芯片约七成的时序命运。', build:buildOverview},
  steps:     {label:'三步走',       title:'Elaborate → GTECH → map',        cap:'工具内部三段：展开结构、翻成通用门、映射到库单元。拖滑块逐段推进，看清每一步之后设计「长什么样」——报错该在哪一段查也就清楚了。', build:buildSteps},
  lib:       {label:'读库',         title:'.lib · 延迟是一张表，不是一个数', cap:'同一种门，输出负载从 1 fF 涨到 20 fF，延迟能差好几倍；换个 Vt 档又差 35%。综合的每个决策都建立在这张表上。', build:buildLib},
  constraint:{label:'SDC 约束',     title:'input_delay · 吃掉多少预算',      cap:'周期 2000 ps 里，Tcq 固定 100、setup 与 uncertainty 再占 150。剩下的才是组合逻辑能用的——input_delay 设小了，等于骗自己预算很宽。', build:buildConstraint},
  logic:     {label:'逻辑级数',     title:'级数 · 决定频率的那个数',          cap:'一级 FO4 约 25 ps，所以「几级逻辑」几乎就决定了能跑多快。拖滑块加到 30 级以上，看 1 GHz 什么时候守不住——这个数只能回 RTL 才有救。', build:buildLogic},
  opt:       {label:'优化手段',     title:'五种武器，各有各的代价',            cap:'逻辑重构免费、pin swap 免费，upsize 花面积、降 Vt 花漏电、插 buffer 还要多一级延迟。开开关看能砍多少 ps、付出什么。', build:buildOpt},
  tradeoff:  {label:'三角权衡',     title:'面积 / 时序 / 功耗',              cap:'工具的 effort 旋钮本质是在这个三角里选一个点。它没有「全都要」这个选项——你必须说清哪个是硬指标。', build:buildTradeoff},
  naming:    {label:'层次与命名',   title:'ungroup · 换自由度还是换可调试性',  cap:'层次边界会挡住跨模块优化。打平能合并逻辑，但网表就再也对不回 RTL 了。量产版本和调试版本，通常不是同一套设定。', build:buildNaming},
  qor:       {label:'综合后必查',   title:'五项不查，等于没做',              cap:'unconstrained 排第一，因为未约束的路径根本不进 WNS——你会看到一片绿，同时有三百条路径没被检查过。', build:buildQor},
  flow:      {label:'完整流程',     title:'六步，一次完整的综合',            cap:'环境、读设计、link、约束、compile、验收。顺序不能乱：约束必须在 compile 之前，否则它只是测量、不是优化目标。', build:buildFlow}
};