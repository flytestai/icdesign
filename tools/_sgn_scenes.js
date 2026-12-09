const SCENES = {
  signoff: {label:'signoff 清单', title:'Signoff · 八项全绿才放行',      cap:'每一项都对应一次真实的翻车。有一项红着就不能 tapeout——而最贵的错误往往不是某一项没过，是版本对不上。', build:buildSignoff},
  drc:     {label:'DRC 间距',     title:'DRC · 几何红线',               cap:'两条 M2 靠得太近就会短路。拖动间距看违例出现与消失——真违例要修，假违例要分类 waive，别一锅端。', build:buildDrc},
  lvs:     {label:'LVS 比对',     title:'LVS · 版图 vs 网表',            cap:'左边是从版图提取的电路，右边是原理图。中间那条红线是 fill 压到信号线上造成的 short——LVS 只比拓扑，不比形状。', build:buildLvs},
  antenna: {label:'天线效应',     title:'Antenna · 刻蚀时的充电',        cap:'长金属在刻蚀时收集电荷，只连到栅、没有泄放路径就会打穿栅氧。插一个反向 diode 把电荷泄到衬底就解决了。', build:buildAntenna},
  fill:    {label:'Metal Fill',   title:'Density · 给 CMP 铺路',         cap:'密度不均会被「过磨」和「欠磨」。往稀疏区塞无连接的 dummy 金属把密度拉平——代价是寄生电容变大，必须重跑 STA。', build:buildFill},
  eco:     {label:'ECO 代价',     title:'ECO · 改一版差一个数量级',      cap:'只改金属是 1×，动 base layer 是 4×，改功能等于重做。这就是为什么设计阶段要预先撒 spare cell。', build:buildEco},
  gds:     {label:'GDS 层次',     title:'Hierarchy · 引用不是复制',      cap:'GDS 用 cell 引用组织：定义一次、实例化多次。打平之后体积暴涨十几倍，而且再也没法局部重跑。', build:buildGds},
  funnel:  {label:'收敛漏斗',     title:'Convergence · 42,000 → 0',      cap:'DRC 从四万多条收敛到零，靠的不是一条条硬修，而是「聚类 → 分真假 → 批量修 → 迭代」。', build:buildFunnel}
};
