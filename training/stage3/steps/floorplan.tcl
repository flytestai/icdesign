# 外部脚本负责实际建图、摆宏、管脚与约束，当前节点只做回放后的核查。
set fp_script [file join $stage3_root inputs floorplan.local.tcl] ;# 在本机输入目录定位已经审核的工程脚本。
if {![file isfile $fp_script]} {error "Missing $fp_script"} ;# 文件缺失时停止，不能验收空布局。
source $fp_script ;# 只加载本项目受信任的脚本，在工作副本完成第 3 至 12 课的操作。
puts "Die: [dbGet top.fPlan.box]" ;# 核对设计边界。
puts "Core: [dbGet top.fPlan.coreBox]" ;# 核对核心边界和尺寸。
checkFPlan ;# 先用本机帮助核实命令，检查布局规划。
defOut [file join $stage3_reports l12_floorplan.def] -floorplan -netlist ;# 导出同会话的教学对照文件。
# set stage3_stage_accepted 1  ;# 核对报告、宏位置、行与通道证据后，在副本启用。
