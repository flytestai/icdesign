set init_top_cell stage3_block ;# 选择基础教学设计的顶层。
set init_verilog [file join $stage3_root inputs stage3_block_mapped.v] ;# 指向本机已映射网表。
set tech_lef [file join $stage3_root inputs tech.lef] ;# 先准备工艺层和规则。
set cell_lef [file join $stage3_root inputs cells.lef] ;# 这里放入标准单元物理库。
set init_lef_file [list $tech_lef $cell_lef] ;# 先工艺后单元，需要宏时再追加对应 LEF。
set init_mmmc_file [file join $stage3_root inputs views.tcl] ;# 填入本机 MMMC 配置。
set init_pwr_net VDD ;# 根据实际电源网名核对。
set init_gnd_net VSS ;# 根据实际地网名核对。
# set stage3_route_input [file join $stage3_root checkpoints approved_optcts.enc]  ;# 仅在批准采用 ECO 后启用。
# 恢复格式不同时，在本机定义接收一个快照路径参数的 stage3_restore 过程。
