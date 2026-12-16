set stage3_root [file dirname [file normalize [info script]]]
set stage3_nodes [dict create \
    init {{} l02_init} \
    floorplan {l02_init l12_floorplan} \
    pg_build {l12_floorplan l13_pg_built} \
    pg_accept {l13_pg_built l14_fp_pg} \
    place_legal {l14_fp_pg l15_place_legal} \
    place_cong {l15_place_legal l16_cong_candidate} \
    place_timing {l16_cong_candidate l17_timing_candidate} \
    pre_cts {l17_timing_candidate l18_pre_cts} \
    cts {l18_pre_cts l22_cts} \
    cts_accept {l22_cts l32_clock_accept} \
    route_base {l32_clock_accept l38_eco_base} \
    eco {l38_eco_base l39_eco_accept} \
    finish {l39_eco_accept l40_finish_candidate} \
    handoff {l40_finish_candidate l41_handoff}]

if {![info exists ::env(STAGE3_STEP)]} {
    puts "Set STAGE3_STEP to one of: [dict keys $stage3_nodes]"
    return
}
set stage3_step $::env(STAGE3_STEP)
if {![dict exists $stage3_nodes $stage3_step]} {
    error "Unknown STAGE3_STEP: $stage3_step"
}
foreach command {saveDesign dbGet} {
    if {![llength [info commands $command]]} {
        error "Run this stage in the licensed Innovus Legacy environment"
    }
}

set config [file join $stage3_root project.local.tcl]
if {![file isfile $config]} {error "Copy project.example.tcl to project.local.tcl and complete it"}
source $config
lassign [dict get $stage3_nodes $stage3_step] incoming outgoing
set checkpoint_dir [file join $stage3_root checkpoints]
set checkpoint [file join $checkpoint_dir "$outgoing.enc"]
set stage3_reports [file join $stage3_root reports $stage3_step]
foreach path [list $checkpoint "$checkpoint.dat"] {
    if {[file exists $path]} {error "Output already exists: $path. Use a fresh exercise copy."}
}
set stage3_hook [file join $stage3_root steps "$stage3_step.tcl"]
if {![file isfile $stage3_hook]} {
    set stage3_hook [file join $stage3_root inputs "$stage3_step.local.tcl"] ;# 没有随包节点时查找本机授权脚本。
    if {![file isfile $stage3_hook]} {error "Missing $stage3_hook. See steps/README.md."} ;# 缺脚本时停止。
}
file mkdir $checkpoint_dir $stage3_reports

if {$stage3_step eq "init"} {
    foreach input [concat $init_verilog $init_lef_file [list $init_mmmc_file]] {
        if {![file isfile $input]} {error "Missing project input: $input"}
    }
    init_design
} else {
    set restore_file [file join $checkpoint_dir "$incoming.enc"]
    if {$stage3_step eq "route_base" && [info exists stage3_route_input]} { ;# 只允许布线节点选择已批准的优化版本。
        set restore_file [file normalize $stage3_route_input] ;# 读取操作者批准的入口。
    }
    puts "Restore input: $restore_file" ;# 记录来源，交接时对照 Run ID。
    if {![file exists $restore_file]} {error "Missing accepted input checkpoint: $restore_file"}
    if {[llength [info commands stage3_restore]]} {
        stage3_restore $restore_file
    } else {
        if {![file isfile $restore_file]} {error "Provide stage3_restore for this checkpoint format"}
        source $restore_file
    }
}
if {[dbGet top.name] ne $init_top_cell} {error "Unexpected design Top after initialization or restore"}

set stage3_stage_accepted 0
source $stage3_hook
if {$stage3_stage_accepted != 1} {error "Review stage evidence before accepting the checkpoint"}
saveDesign $checkpoint
puts "Accepted training checkpoint: $checkpoint"
