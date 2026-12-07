---
id: 01-14-tcl-08-loops
no: 14
stage: 1
title: TCL 第 8 讲 · 流程控制（下）：三种循环 while / foreach / for
en: Tcl 8 - Loops
hours: 1
minutes: 55
tags: [Tcl, while, foreach, for, break, source]
summary: while 三要素与死循环、while{1}+break、列表倒序复制与倒序遍历单元格（EDA）、foreach 遍历首选与 EDA 移动对象、for 计数循环、三种循环怎么选、source 加载脚本、文档原题偶数减奇数。
---

## 循环 1：while 循环（条件满足时执行） {#while}

:::goal 背下 while 三要素；会用 while{1}+break；能写列表倒序复制；会 foreach 遍历（含 {k v} 双变量）；会用 for 计数；知道三种循环怎么选；会算偶数减奇数。
:::

适合**不知道要跑几次**、或有明确终止条件的场景——不知道跑几次才是 while 相对 for 突出的地方，循环时用条件加 `break` 结束。

:::note while 就三个要素：初始化 → 判断 → 更新，缺了"更新"就是死循环。
:::

:::fig tcl-02 | while 循环三要素流程图（课件原图）
:::

```tcl
set i 0                    ;# 1. 初始化
while {$i < 5} {           ;# 2. 条件（花括号必须跟在这一行末尾）
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "i = $i"
    incr i                 ;# 3. 更新——忘了这行就是死循环
}
```

:::tclrun
# 将本行指定的值保存到变量 i。
set i 0
# 在指定条件成立时重复执行循环体。
while {$i < 5} {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "i = $i"
    # 按给定步长更新整数计数变量。
    incr i
}
:::

### 示例 1：列表倒序复制（文档示例） {#reverse}

:::tclrun
set source_list {100 200 300 400 500} ;# 原列表
set target_list ""                    ;# 目标列表（存储倒序结果）
set i [expr {[llength $source_list] - 1}]  ;# 初始索引=列表长度-1（最后一个元素）
# 在指定条件成立时重复执行循环体。
while {$i >= 0} {
    lappend target_list [lindex $source_list $i]  ;# 取当前索引元素追加到目标列表
    incr i -1                           ;# 索引递减1（向前遍历）
}
puts "原列表：$source_list"     ;# 输出：原列表：100 200 300 400 500
puts "倒序列表：$target_list"   ;# 输出：倒序列表：500 400 300 200 100
:::

### 示例 2：遍历列表执行操作（EDA 场景：倒序处理单元格） {#cells}

课件原文的正序遍历写法（while + lindex + incr i）：

:::fig tcl-03 | while 正序遍历 cell_list（课件截图）
:::

```tcl
;# 方法2：倒序遍历（更简洁，无需额外 i 变量）
# 计算表达式，将结果保存到 cell_count。
set cell_count [expr [llength $cell_list] - 1]
# 在指定条件成立时重复执行循环体。
while {$cell_count >= 0} {
    # 读取或整理列表、对象或文本，将结果保存到 current_cell。
    set current_cell [lindex $cell_list $cell_count]
    puts "倒序处理单元格：$current_cell"   ;# puts 放循环里，因为在循环外没列表接收
    # 按给定步长更新整数计数变量。
    incr cell_count -1
}
```

**无限循环写法**：`while {1}`——一直循环（配合 `break` 退出）。练习台里跑了死循环也别怕，解释器有 20 万次保护会自动停。

第 7 讲的猜拳游戏，用 `while {1} + continue/break` 升级成"无限对局版"——输入非法重新来，赢一局就结束：

:::fig tcl-04 | while{1} + break/continue 猜拳完整版（课件截图）
:::

```tcl
# 在指定条件成立时重复执行循环体。
while {1} {
    # 为 choices 保存这组样例元素或设置。
    set choices {shitou jianDao bu}
    # 计算表达式，将结果保存到 com_num。
    set com_num [expr {int(rand() * [llength $choices])}]
    # 读取或整理列表、对象或文本，将结果保存到 com_ck。
    set com_ck [lindex $choices $com_num]
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "please enter yout choices shitou(0) jianDao(1) bu(2):"
    # 读取输入通道的一行并保存结果。
    gets stdin ply_ch
    # 读取或整理列表、对象或文本，将结果保存到 ply_ck。
    set ply_ck [lindex $choices $ply_ch]
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "computer: $com_ck"
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "you: $ply_ck"
    # 按条件执行对应 Tcl 分支。
    if {$ply_ch < 0 || $ply_ch > 2} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "please enter 1 or 2 or 3"
        # 跳过当前迭代，继续下一个对象。
        continue
    }
    # 按条件执行对应 Tcl 分支。
    if {$com_num == $ply_ch} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "Draw!"
    } elseif {($ply_ch == 0 && $com_num == 1) || ($ply_ch == 1 && $com_num == 2) || ($ply_ch == 2 && $com_num == 0)} {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "You win!"
        # 结束最内层循环。
        break
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "You lose!"
    }
}
```

在练习台里试玩（先在"输入"行写几行 0/1/2 再点运行；输入非法会提示后继续，输入用完自动结束）：

:::tclrun
# 在指定条件成立时重复执行循环体。
while {1} {
    # 为 choices 保存这组样例元素或设置。
    set choices {shitou jianDao bu}
    # 计算表达式，将结果保存到 com_num。
    set com_num [expr {int(rand() * [llength $choices])}]
    # 读取或整理列表、对象或文本，将结果保存到 com_ck。
    set com_ck [lindex $choices $com_num]
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "please enter yout choices shitou(0) jianDao(1) bu(2):"
    # 读取输入通道的一行并保存结果。
    gets stdin ply_ch
    # 按条件执行对应 Tcl 分支。
    if {[string length $ply_ch] == 0} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "没有更多输入了，游戏结束"
        # 结束最内层循环。
        break
    }
    # 按条件执行对应 Tcl 分支。
    if {$ply_ch < 0 || $ply_ch > 2} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "please enter 0 or 1 or 2"
        # 跳过当前迭代，继续下一个对象。
        continue
    }
    # 读取或整理列表、对象或文本，将结果保存到 ply_ck。
    set ply_ck [lindex $choices $ply_ch]
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "computer: $com_ck"
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "you: $ply_ck"
    # 按条件执行对应 Tcl 分支。
    if {$com_num == $ply_ch} {
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "Draw!"
    } elseif {($ply_ch == 0 && $com_num == 1) || ($ply_ch == 1 && $com_num == 2) || ($ply_ch == 2 && $com_num == 0)} {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "You win!"
        # 结束最内层循环。
        break
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        # 打印所示变量、提示或查询结果，供练习时核对。
        puts "You lose!"
    }
}
:::

## 循环 2：foreach 循环（遍历列表元素）——首选 {#foreach}

直接遍历列表中的每个元素，无需手动控制索引，语法简洁，是列表遍历的首选（类似 C 和 Python 中 for 循环的 for-in 写法）。

**语法**：`foreach 变量名 列表 { 代码块 }`（变量名会依次赋值为列表的每个元素）

### 示例 1：移动对象（文档示例，EDA 真实场景） {#move}

```tcl
;# 定义内存单元列表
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
;# 遍历每个内存单元，执行选中和移动操作
# 从列表逐个取出元素并执行循环体。
foreach mem $mem_list {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "正在处理：$mem"
    change_selection [get_cells $mem]     ;# 选中当前内存单元
    move_objects -delta {-50 0}           ;# 向左移动50个单位
}
```

这就是后端工程师每天写的 TCL：`get_cells`、`change_selection`、`move_objects` 都是工具提供的命令，TCL 负责把流程串起来。练习台内置了这些 EDA 命令桩，可以直接跑：

:::tclrun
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
# 从列表逐个取出元素并执行循环体。
foreach mem $mem_list {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "正在处理：$mem"
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "  change_selection [get_cells $mem]"
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "  move_objects -delta {-50 0}"
}
:::

### 示例 2：计算列表元素总和 {#sum}

:::tclrun
# 为 num_list 保存这组样例元素或设置。
set num_list {1 2 3 4 5}
# 将本行指定的值保存到变量 sum。
set sum 0
# 从列表逐个取出元素并执行循环体。
foreach num $num_list {
    set sum [expr $sum + $num]   ;# expr 用于数值计算
}
puts "列表元素总和：$sum"   ;# 输出：列表元素总和：15
:::

原理：第一次：0+1；第二次：0+1+2……第五次：0+1+2+3+4+5。

:::tip PYTHON 类比
`foreach num $num_list { ... }` ≈ `for num in num_list:`
:::

## 循环 3：for 循环（知道次数时用） {#for}

**语法**：`for {起始} {循环条件} {自增/自减} { 循环体 }`

:::tclrun
# 用初始化、条件和步进控制循环。
for {set i 0} {$i < 5} {incr i} {
    # 打印所示变量、提示或查询结果，供练习时核对。
    puts "i = $i"
}
:::

:::tip PYTHON 类比
`for i in range(5):`。四段各司其职：起始只跑一次，条件每轮判断，步进每轮结束执行。
:::

**三种循环怎么选（速查表）**：

| 循环 | 用在什么时候 | Python 对应 |
|---|---|---|
| while | 不知道跑几次、靠条件结束 | `while cond:` |
| foreach | 遍历列表/集合元素 | `for x in lst:` |
| for | 知道次数、按索引走 | `for i in range(n):` |

## source：加载并执行脚本文件 {#source}

`source 文件`——把另一个 TCL 脚本文件的内容载入执行（第 1 讲配置环境时已经在用）。练习场不支持 source，把脚本内容直接粘贴即可。

## 动手练 {#lab}

:::lab 文档原题：偶数减奇数
用 for 循环计算 1-100 所有**偶数减奇数**的值。提示：`expr {$i % 2}` 判断奇偶（% 是取余），偶数加、奇数减。
:::

:::tclrun
;# 参考实现（先自己写，写完再跑这个对照）
# 将本行指定的值保存到变量 result。
set result 0
# 用初始化、条件和步进控制循环。
for {set i 1} {$i <= 100} {incr i} {
    # 按条件执行对应 Tcl 分支。
    if {[expr {$i % 2}] == 0} {
        set result [expr {$result + $i}]   ;# 偶数加
    } else {
        # 结束当前 Tcl 代码体或多行构造。
        set result [expr {$result - $i}]   ;# 奇数减
    }
}
# 打印所示变量、提示或查询结果，供练习时核对。
puts "1-100偶数减奇数的值：$result"
:::


:::check
- 能背 while 三要素并解释死循环成因
- 倒序复制列表不看原文能写
- 三种循环各写一个例子并说清选择依据
- 偶数减奇数跑出 50
:::
