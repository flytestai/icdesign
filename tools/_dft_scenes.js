const SCENES = {
  overview: {label:'芯片上的链',   title:'Scan Chain · 全芯片视角',      cap:'6 条 scan chain 把 9,600 个触发器串起来。灰色是普通逻辑——它本身不可观测，只能通过链上的触发器被看到。', build:buildOverview},
  fault:    {label:'故障模型',     title:'Fault · stuck-at',            cap:'把 n2 短接到地，它就永远输出 0。给一条「应该输出 1」的 pattern，输出端读到的却是 0——这条 stuck-at 故障被检出了。', build:buildFault},
  chain:    {label:'mux-D 结构',   title:'Scan Cell · 一个 mux 的代价', cap:'每个触发器前加一个 2:1 mux：SE=0 走功能路径，SE=1 走扫描路径。关掉 SE 看功能路径是怎么被接回来的。', build:buildChain},
  shift:    {label:'Shift 移位',   title:'Shift · 一位一位推进去',      cap:'点「走一个 shift 周期」，看激励位怎么从 scan-in 逐级右移。推满整条链需要 N 拍，N 就是链长——这是测试时间的主要来源。', build:buildShift},
  atpg:     {label:'覆盖率曲线',   title:'ATPG · 长尾的代价',           cap:'覆盖率是一条长尾曲线：前几批 pattern 就拿到大部分覆盖，最后几个百分点要花掉一半以上的 pattern 数。', build:buildAtpg},
  compress: {label:'测试压缩',     title:'Compression · 16 链压到 4 根', cap:'片上 XOR 网络把 16 条内部链压成 4 根输出，测试数据量降 96%。代价是不能直接定位是哪条链出错，只能靠后续诊断。', build:buildCompress},
  mbist:    {label:'MBIST',        title:'Memory BIST · 自己测自己',    cap:'存储器阵列串不进 scan chain，只能靠片上 BIST 生成地址、写数据、读回比对。点「跑一遍 March C-」看扫描过程。', build:buildMbist},
  jtag:     {label:'Boundary Scan', title:'JTAG · 板级互连测试',        cap:'每个 IO 旁边一个 boundary cell，串成一圈。芯片焊到板上之后，靠 TCK/TMS/TDI/TDO 四根线就能测引脚之间的互连。', build:buildJtag},
  cost:     {label:'测试的代价',   title:'Test Mode · 代价清单',        cap:'功能模式的三个指标当作 1×：shift 时翻转率 2.6×、峰值电流 2.1×、IR drop 1.9×。「功能达标、测试烧片」就是这么来的。', build:buildCost},
  drc:      {label:'DFT DRC',      title:'DRC · 跨时钟域',              cap:'一条链跨了 clkA / clkB，中间没有 lockup latch——shift 时前级刚翻转、后级同一个沿就采到，链会错位。插上 latch 就修好了。', build:buildDrc}
};
