# 在已载入数据库并配置好项目 DRC、天线、RC 和 MMMC 的 Legacy Innovus 会话中使用。
# 定义归档过程。第 38 课和第 39 课用同一套检查，只有输出目录和设计版本不同。
proc stage3_collect_route_evidence {report_dir} {
    # 检查目录是否已经用于其他版本，防止两个 Run ID 的报告混在一起。
    if {[file exists $report_dir]} {
        # 发现目录已存在时停止，由操作者为本次运行选择另一个目录。
        error "Report directory already exists: $report_dir"
    }
    # 创建本次运行独有的证据目录，后续命令在此保存报告和日志。
    file mkdir $report_dir
    # 记录已载入的顶层，便于和交接表及恢复后的数据库核对。
    puts "Stage 3 route review: [dbGet top.name] -> $report_dir"
    # 使用当前项目的 DRC 设置检查几何，并将规则、对象与坐标写入报告。
    verify_drc -report [file join $report_dir drc.rpt]
    # 检查常规与特殊布线连通，分别核对信号和 PG 的 Open、Short 和未接端点。
    verifyConnectivity -type all -report [file join $report_dir connectivity.rpt]
    # 按当前项目的天线规则检查布线，把控制台输出留作运行证据。
    redirect -tee [file join $report_dir antenna.log] {verifyProcessAntenna}
    # 对当前数据库重新提取寄生，并保留日志以复核提取设置及是否完整结束。
    redirect -tee [file join $report_dir extract.log] {extractRC}
    # 归档活动 Setup 视图的 Post-Route 时序，用于对比 WNS、TNS、违例和覆盖范围。
    timeDesign -postRoute -outDir [file join $report_dir setup]
    # 使用同一数据库单独输出 Hold 结果，捕捉快速角和短路径的退化。
    timeDesign -postRoute -hold -outDir [file join $report_dir hold]
}
