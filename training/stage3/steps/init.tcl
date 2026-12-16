# Legacy Innovus 导入后只读检查，日志和分析视图由操作者复核。
puts "Top: [dbGet top.name]" ;# 对照输入清单中的顶层。
puts "Ports: [llength [dbGet -e top.terms.name]]" ;# 按数据库实际端口计数，区分总线位与电源脚。
checkDesign -netlist ;# 查看未解析引用等网表问题。
check_timing -verbose ;# 阅读时钟与约束覆盖告警。
# set stage3_stage_accepted 1  ;# 通过人工审核后，在上机副本启用此行并重新运行。
