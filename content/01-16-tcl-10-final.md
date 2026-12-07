---
id: 01-16-tcl-10-final
no: 16
stage: 1
title: TCL 第 10 讲 · 综合实战与知识点清单
en: Tcl 10 - Final Project & Checklist
hours: 1
minutes: 60
tags: [Tcl, 综合实战, EDA, 结课]
summary: EDA 风格综合脚本（列表+proc+foreach+命令替换串起全部知识点）、知识点全覆盖清单（31 条对照表）、后续学习路线。
---

## 10.1 EDA 风格综合脚本（文档场景） {#final}

把变量、列表、循环、函数、命令替换**全部用上**——模拟版图工具里批量处理内存单元：

:::goal 读懂并跑通 EDA 综合脚本，能说清每一行用了哪个知识点；对照知识点清单查漏补缺。
:::

```tcl
;# 1. 定义数据（列表 + 嵌套）
# 第 1 行　为 mem_list 保存这组样例元素或设置。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 4 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 5 行　为上一行的 Tcl 列表或多行参数提供这一项。
set mem_list {
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_4
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_3
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_2
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_1
}

;# 2. 定义函数（proc + 参数 + return）
# 定义可复用的 Tcl 过程与形参。
proc report {mem idx total} {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "进度：$idx / $total —— 正在处理：$mem"
    # 返回当前过程的结果并结束该过程。
    return 0
}

;# 3. 循环处理（foreach + llength + 命令替换）
# 读取或整理列表、对象或文本，将结果保存到 total。
set total [llength $mem_list]
# 将本行指定的值保存到变量 idx。
set idx 0
# 从列表逐个取出元素并执行循环体。
foreach mem $mem_list {
    # 按给定步长更新整数计数变量。
    incr idx
    # 打印该过程定义的报告或接收其参数后输出结果。
    report $mem $idx $total
    change_selection [get_cells $mem]   ;# 选中当前内存单元
    move_objects -delta {-50 0}         ;# 向左移动50个单位
}

;# 4. 结果统计
# 打印所示变量、提示或查询结果，供练习时核对。
puts "全部 $total 个单元处理完毕"
```

:::tclrun
;# 1. 定义数据（列表 + 嵌套）
# 第 1 行　为 mem_list 保存这组样例元素或设置。
# 第 2 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 3 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 4 行　为上一行的 Tcl 列表或多行参数提供这一项。
# 第 5 行　为上一行的 Tcl 列表或多行参数提供这一项。
set mem_list {
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_4
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_3
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_2
    I_CONTEXT_MEM/I_CONTEXT_RAM_0_1
}

;# 2. 定义函数（proc + 参数 + return）
# 定义可复用的 Tcl 过程与形参。
proc report {mem idx total} {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "进度：$idx / $total —— 正在处理：$mem"
    # 返回当前过程的结果并结束该过程。
    return 0
}

;# 3. 循环处理（foreach + llength + 命令替换）
# 读取或整理列表、对象或文本，将结果保存到 total。
set total [llength $mem_list]
# 将本行指定的值保存到变量 idx。
set idx 0
# 从列表逐个取出元素并执行循环体。
foreach mem $mem_list {
    # 按给定步长更新整数计数变量。
    incr idx
    # 打印该过程定义的报告或接收其参数后输出结果。
    report $mem $idx $total
    # 将目标对象加入图形选择集。
    change_selection [get_cells $mem]
    # 将选中对象移动给定的位移量。
    move_objects -delta {-50 0}
}

;# 4. 结果统计
# 打印所示变量、提示或查询结果，供练习时核对。
puts "全部 $total 个单元处理完毕"
:::

逐行拆解用到的知识点：

| 代码 | 用到的知识点 | 出处 |
|---|---|---|
| `set mem_list {...}` 多行 | `{}` 定义列表（可跨行） | 第 5 讲 |
| `proc report {mem idx total}` | 带参函数 + return | 第 9 讲 |
| `[llength $mem_list]` | 命令替换 + 列表长度 | 第 3 / 6 讲 |
| `foreach mem $mem_list` | 遍历列表 | 第 8 讲 |
| `incr idx` | 整数自增 | 第 3 讲 |
| `report $mem $idx $total` | 直接调用函数 | 第 9 讲 |
| `[get_cells $mem]` | 命令替换嵌套（EDA 命令） | 第 2 / 3 讲 |
| `puts "全部 $total 个..."` | 双引号内变量替换 | 第 2 讲 |

## 10.2 知识点全覆盖清单（文档 → 课程对照） {#checklist}

对照文档章节逐条检查，全部打勾 = 文档知识点无一遗漏：

| 文档章节 | 知识点 | 课程位置 |
|---|---|---|
| 开篇 | innovus 打不开 / .bashrc 配置 / source / win / exit | 第 1 讲 1.1 |
| 开篇 | puts 输出 | 第 1 讲 1.2 |
| 一、1 | 变量命名规则 / set 语法 / 三种类型变量 / puts 多变量 | 第 2 讲 2.1 |
| 一、1 | "名字绑值"心智模型 | 第 2 讲 2.1 |
| 一、1 | {} "" [] 三种替换原理 | 第 2 讲 2.2 |
| 一、1 | set 不支持多变量 → 字典 dict get | 第 2 讲 2.5 |
| 一、2 | 特殊变量名 ${} 调用 | 第 2 讲 2.4 |
| 一、3(1) | append 追加（两种方法 + 对比拼接） | 第 3 讲 3.1 |
| 一、3(2) | incr 递增递减（默认1 / 正负步长 / 仅整数） | 第 3 讲 3.2 |
| 一、3(3) | expr 计算 / 整数除法 / 浮点除法 | 第 3 讲 3.3 |
| 二、1 | 数组定义 set arr(key) / 键可为字符串 / 访问 | 第 4 讲 4.2 |
| 二、1 | array set 批量赋值 / array get / 参数限制 / 嵌套写法 / dict get | 第 4 讲 4.3 |
| 二、1 | 数组增加/修改（同键覆盖） | 第 4 讲 4.4 |
| 二、2 | unset 删元素 / 删整个数组 / 两种报错 | 第 4 讲 4.5 |
| 二、3 | array names / foreach 遍历 / foreach {k v} + array get / 练习 fruit | 第 4 讲 4.6 |
| 三、1 | {} 定义列表（多行 / 含空格元素加引号） | 第 5 讲 5.2 |
| 三、1 | list 命令定义（单行 / 嵌套） | 第 5 讲 5.3 |
| 三、2 | concat / lindex / llength / lappend / lreplace / lsearch / lsort / split / join 与源数据规则 | 第 6 讲总表 |
| 三、3 | 嵌套列表访问（双层 lindex 与多级连写） | 第 6 讲末 |
| 四、1 | if-elseif-else 语法 / 比较与逻辑运算符 / 四大铁律 | 第 7 讲 7.1-7.2 |
| 四、1 | gets stdin 输入 / rand() 随机数 / 猜数字 / 成绩等级 | 第 7 讲 7.3-7.4 |
| 四、2 | while 三要素 / 死循环 / while {1} / break / 倒序复制 / 倒序遍历 | 第 8 讲 8.1 |
| 四、3 | foreach 语法 / EDA 移动对象示例 / 列表求和及原理 | 第 8 讲 8.2 |
| 四、4 | for 语法 / 1-100偶数减奇数练习 | 第 8 讲 8.3 |
| 四、4 | source 文件 | 第 8 讲 8.5 |
| 五、1 | 无参函数 / 调用规则 | 第 9 讲 9.1 |
| 五、2 | 带参函数 / return 语义 / [ ] 接收返回值 | 第 9 讲 9.2 |
| 五、3 | 默认参数 / args 混合写法 | 第 9 讲 9.3-9.4 |
| 五、4 | args 可变参数规则（放最后 / 打包成列表） | 第 9 讲 9.4 |
| 五、5 | global 全局变量 / 局部变量 | 第 9 讲 9.5 |
| 五、6 | max 综合示例 / proc 核心语法总结 | 第 9 讲 9.6-9.7 |

## 10.3 从这里继续走 {#next}

学完本课程，你就具备读/写 EDA 工具（Innovus、DC、PT）TCL 脚本的**核心语法**了。

下一步建议：

1. **直接上手真实项目脚本**——遇到不认识的命令查工具手册（`man` 命令）。
2. **语法层面你已经是"全科医生"**——剩下的是熟练度和工程习惯。
3. 继续本站课程：阶段二的数字 IC 后端概念 → Innovus / ICC2 实操，那里大量用到本课程语法。

:::check
- EDA 综合脚本逐行能说清用了哪个知识点
- 知识点清单 31 条全部打勾
:::
