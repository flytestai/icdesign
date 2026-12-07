# 上机阶段脚本

为实际运行的节点建立同名 Tcl 文件，例如 `init.tcl`、`floorplan.tcl` 或 `pg_build.tcl`。驱动会提前完成导入或恢复。`$stage3_reports` 是本次报告目录，`$stage3_root` 是项目根路径。脚本应引用实际库单元、路由层、检查设置与项目预算。

导入后的 `init.tcl` 可以先从以下检查开始。确认日志、Top、对象数和实际视图后，再把最后一行加入上机脚本并在新会话保存。其他节点按实训表操作，每次保存均保留检查证据。

```tcl
puts "Top: [dbGet top.name]"
puts "Ports: [llength [dbGet top.terms.name]]"
checkDesign -netlist
check_timing -verbose
# set stage3_stage_accepted 1
```

最终交付脚本只能在授权项目环境生成实际版图、网表、寄生与报告。若无许可，使用桌面训练数据，按实际情况登记 `NOT RUN`。
