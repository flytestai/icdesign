set init_top_cell stage3_block
set init_verilog [file join $stage3_root inputs stage3_block_mapped.v]
set init_lef_file [list \
    [file join $stage3_root inputs tech.lef] \
    [file join $stage3_root inputs cells.lef]]
set init_mmmc_file [file join $stage3_root inputs views.tcl]
set init_pwr_net VDD
set init_gnd_net VSS

# If your version uses a different restore mechanism, define:
# proc stage3_restore {checkpoint} { ... }
