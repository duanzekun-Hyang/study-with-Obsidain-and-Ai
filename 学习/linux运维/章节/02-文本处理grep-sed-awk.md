---
type: 章节
lesson: "02"
status: 读前
project: "linux运维"
mode: "skill"
unit: "02"
quiz_score: "2/4"
next_review: "2026-12-13"
concepts:
  - "[[学习/linux运维/概念/awk 字段处理]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/通配符与引号展开]]"
  - "[[学习/linux运维/概念/FHS 目录结构]]"
  - "[[学习/linux运维/概念/用户组与 UID-GID]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：用管道和重定向从日志里筛选、统计、替换文本

## 完成标准
- [x] `~/practice/02/app.log` 存在，每行格式是「日期 时间 级别 说明」，至少 8 行，ERROR 至少 2 行、WARN 至少 1 行
- [x] `~/practice/02/errors.txt` 只含 app.log 里的 ERROR 行，行数正确
- [x] `~/practice/02/errors_short.txt` 由 sed 生成：行数与 errors.txt 相同，不再含 `ERROR`；errors.txt 本身没有被改动
- [x] `~/practice/02/levels.txt` 由 awk 生成：每行「级别 次数」，ERROR 和 WARN 的次数与 app.log 一致
- [x] 用一条管道统计 `/var/log` 里某关键字的出现次数，结果写入 `~/practice/02/result.txt` 且数字正确（check 脚本核对）

## 读前问题
1. 在 `grep ERROR app.log` 后面加上什么选项，能让它只输出匹配的行数（一个数字）？`grep` 的名字是怎么来的，它的功能是什么？
   - 我的猜测：在后面加上 WC 选项，让它只输出匹配的函数。GREP 的名字是 Global Regular Expression 
1. 管道 `cmd1 | cmd2` 中，`cmd2` 读到的是 `cmd1` 的什么？它和 `cmd1 > 文件` 有什么不同？
   - 我的猜测：CMD2读到的是CMD1的输出，它和CMD1>文件的区别我也不太清楚
1. 在只有 `app.log` 的目录里，`grep ERROR *.log` 和 `grep ERROR '*.log'` 会有什么不同？（提示：想想 shell 什么时候替换 `*`，和上一课的 `find -name '*.conf'` 为什么要加单引号）
   - 我的猜测：`grep ERROR *.log`  会输出app.log  `grep ERROR '*.log'` 
1. `sed 's/旧/新/' 文件` 会不会修改这个文件？如果想直接改文件，sed 需要什么选项？它为什么要慎用？
   - 我的猜测：不知道   
1. `awk '{print $3}' app.log` 里的 `$3` 是什么意思？如果一行里有两个空格分隔的字段，它会怎么切？
   - 我的猜测：不知道

## 讲义

### 一、先看一个完整例子：一条管道统计 ERROR 行数

假设有一个练习日志 `app.log`（每行：日期、时间、级别、说明）。先把它建出来（在服务器终端里粘贴运行，这是练习用的文件，不在 `/var/log` 里）：

```bash
mkdir -p ~/practice/02/demo
cd ~/practice/02/demo
cat > app.log <<'EOF'
2026-11-04 09:00:01 INFO service started on port 8080
2026-11-04 09:00:05 WARN disk usage 85%
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:02:40 INFO GET /index.html 200
2026-11-04 09:03:01 ERROR timeout after 30s
EOF
```

- `cat`：concatenate（连接并输出文件内容）。这里用它的「写入」形式：`>` 把内容写进 `app.log`。
- `<<'EOF'` 是 heredoc（here document，嵌入文档）：从 `<<'EOF'` 到单独一行 `EOF` 之间的内容都作为输入。单引号 `'EOF'` 表示内容里的 `$`、`*` 等字符原样保留。

然后统计 ERROR 有几行：

```bash
$ grep ERROR app.log | wc -l
2
```

预期输出：`2`。这一行命令其实包含了本课的两个核心概念：

```mermaid
flowchart LR
  A["grep ERROR app.log<br/>筛出含 ERROR 的行"] -->|"stdout 通过管道 |"| B["wc -l<br/>数行数"]
  B -->|"stdout"| C["终端显示 2"]
```

- `|`（pipe，管道）：把左边命令的**标准输出**（stdout，standard output，正常的输出内容）接到右边命令的**标准输入**（stdin，standard input）。
- `grep`：global regular expression print（全局正则表达式打印）。它逐行读取，把匹配某个模式的行打印出来。
- `wc`：word count（字数统计）。`-l` 的 `l` 是 lines（行数），所以 `wc -l` 统计行数。
- 数字前面可能有空格（不同系统的 `wc` 输出格式略有差异），这不影响结果。

### 二、重定向：把输出写进文件

同一条命令，把结果存进文件：

```bash
$ grep ERROR app.log | wc -l > count.txt
$ cat count.txt
2
```

| 符号 | 含义 | 例子 |
|---|---|---|
| `>` | 把 stdout 写进文件，**覆盖**原内容 | `echo a > f.txt` |
| `>>` | 把 stdout **追加**到文件末尾 | `echo b >> f.txt` |
| `2>` | 把 stderr（standard error，标准错误）写进文件 | `grep x /root/* 2> err.txt` |
| `2>/dev/null` | 把 stderr 丢进 `/dev/null`（空设备，写进去就消失） | 下面的 `/var/log` 例子 |

> [!warning] `>` 会清空文件
> `cmd > 文件` 在命令运行前就会把文件清空。想保留已有内容，用 `>>`。写 `result.txt` 时尤其注意：第一行用 `>`，后面的行用 `>>`。

### 三、grep：按内容筛选行

`app.log` 是上面的 5 行。下面每条命令都有预期输出：

```bash
$ grep ERROR app.log
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s

$ grep -n ERROR app.log
3:2026-11-04 09:01:12 ERROR connection refused: db
5:2026-11-04 09:03:01 ERROR timeout after 30s

$ grep -c ERROR app.log
2

$ grep -i error app.log
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s

$ grep -v INFO app.log
2026-11-04 09:00:05 WARN disk usage 85%
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s

$ grep -E 'WARN|ERROR' app.log
2026-11-04 09:00:05 WARN disk usage 85%
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s [[学习/linux运维/问答/grep -E 'WARN ERROR' app.log 2 20261104-221809|❓]]
```

每个选项的英文原词和作用：

| 选项   | 英文原词                                                                              | 作用                                          |
| ---- | --------------------------------------------------------------------------------- | ------------------------------------------- |
| `-n` | **n**umber（行号）                                                                    | 每行前面加行号                                     |
| `-c` | **c**ount（计数）                                                                     | 只输出匹配的行数                                    |
| `-i` | **i**gnore case（忽略大小写）                                                            | `error` 也能匹配 `ERROR`                        |
| `-v` | in**v**ert（反转）                                                                    | 输出**不**匹配的行                                 |
| `-E` | [[学习/linux运维/问答/e xtended regex（扩展正则） 20261105-212351\|**e**xtended regex（扩展正则）]] | 让 <code>&#124;</code>（或）、`+` 等在没有反斜杠时就是特殊符号 |
| `-r` | **r**ecursive（递归）                                                                 | 遍历目录里的所有文件                                  |
| `-h` | **h**ide filename（隐藏文件名）                                                          | 多个文件时不显示文件名                                 |
| `-I` | **I**gnore binary（忽略二进制文件）                                                        | 跳过二进制文件（如 systemd 的 journal 文件），不把它们算进结果    |

> [!note] 正则表达式（regular expression）和通配符（wildcard）不一样
> - 通配符是 shell 的功能：`*.log` 里的 `*` 表示「任意字符」，由 shell 在命令执行**之前**替换成文件名。
> - 正则是 grep、sed、awk 的功能：`ERROR.*` 里的 `.*` 表示「任意字符，任意多个」，由程序自己解释。
> - 常用正则符号：`.` 任意一个字符；`*` 前面那个字符重复 0 次或多次；`^` 行首；`$` 行尾；`[0-9]` 任意一个数字；`[ab]` 任意一个 a 或 b。

### 四、引号：谁来展开 `*`

这是一个容易出错的地方，也是上一课 `find -name` 中提到的问题。

```bash
$ echo *.log
app.log
$ echo '*.log'
*.log
```

- 不加引号：shell 先在当前目录里找 `*.log`，把它替换成 `app.log`，然后才执行 `echo`。`echo` 收到的已经是 `app.log`。
- 加单引号：shell 不替换，`echo` 收到的就是字面字符串 `*.log`。

规律：**写给 grep、find、sed 的模式（pattern）加单引号**，让它们自己处理；只有想让 shell 展开文件名时才不加引号。如果目录里还有 `other.log`，那么 `echo *.log` 会输出 `app.log other.log` 两个名字。

### 五、sed：按规则替换或筛选

sed：stream editor（流编辑器）。它逐行读入、按规则处理、输出到屏幕；**默认不修改原文件**。

```bash
$ sed 's/ERROR/[E]/' app.log
2026-11-04 09:00:01 INFO service started on port 8080
2026-11-04 09:00:05 WARN disk usage 85%
2026-11-04 09:01:12 [E] connection refused: db
2026-11-04 09:02:40 INFO GET /index.html 200
2026-11-04 09:03:01 [E] timeout after 30s

$ sed -n '/ERROR/p' app.log
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s

$ echo 'a-a-a' | sed 's/a/b/'
b-a-a
$ echo 'a-a-a' | sed 's/a/b/g'
b-b-b
```

- `s/旧/新/`：substitute（替换）。`s` 后面用 `/` 分隔：旧内容、新内容。
- 末尾的 `g`：global（全局）。没有 `g` 时，每行只替换**第一处**匹配，所以第二个 `a-a-a` 的例子只改了第一个 `a`。
- `-n`：quiet（安静，不自动输出每一行）。
- `/ERROR/p`：`/ERROR/` 表示「只处理含 ERROR 的行」，`p` 是 print（打印）。

> [!warning] `sed -i` 会直接修改原文件
> `sed -i`（in-place，原地修改）会把结果写回原文件，**不可撤回**。练习时只对 `~/practice/02/` 下自己生成的副本使用，并且先不加 `-i` 看输出，确认无误后再决定。**不要对 `/var/log` 里的任何文件做任何修改。**

### 六、awk：按列处理

awk 的名字来自它的三位作者 Aho、Weinberger、Kernighan 的姓氏首字母。它默认把每行按空白（空格或制表符）切成「字段」（field）：`$1` 是第 1 列，`$2` 是第 2 列，`$NF` 是最后一列，`$0` 是整行。

#### 6.1 先记住完整结构：`awk '模式 {动作}' 文件`

awk 命令的主干是三段：

```bash
awk '模式 {动作}' 文件
```

它也遵守「命令 + 选项 + 参数」的通用骨架：`awk [选项] '程序' 文件`。`-F` 是选项，`'模式 {动作}'` 是 awk 程序（参数），文件名也是参数。

```mermaid
flowchart LR
  A["awk<br/>程序名"] --> B["'模式 {动作}'<br/>awk 程序，写在英文单引号里"]
  B --> C["模式 pattern<br/>哪些行要处理"]
  B --> D["动作 action<br/>对这些行做什么"]
  A --> E["文件<br/>读哪个文件；不写就读管道输入"]
```

| 段 | 写在哪 | 作用 | 能不能省 |
|---|---|---|---|
| `awk` | 命令开头 | 启动 awk 程序 | 不能省 |
| `'模式 {动作}'` | 一对英文单引号里 | 先判断模式，成立才执行动作 | 模式能省（每行都执行）；动作也能省（默认打印整行） |
| `文件` | 单引号外面 | 要读的文件名 | 能省，但这时要用管道喂数据，否则会停在键盘等输入 |

读法：awk 对「文件」的每一行，先看「模式」是否成立，成立就执行「动作」。

> [!warning] 引号必须是英文单引号
> 程序要用英文 `'...'` 包住，不能用中文 `‘...’`、`“...”`，也不能用英文双引号 `"..."`。双引号里 shell 会先展开 `$3`（交互式终端里通常是空），命令实际变成 `awk '{print }'` 之类，只会输出空行。

**模式（pattern）**：决定哪些行进入动作。

| 模式写法 | 含义 | 例子 |
|---|---|---|
| 不写 | 每一行都处理 | `awk '{print $3}' app.log` |
| `/正则/` | 行里含匹配内容才处理 | `awk '/ERROR/ {print $3}' app.log` |
| 表达式 | 表达式为真才处理 | `awk '$3=="ERROR" {print $1, $2}' app.log` |
| `BEGIN` | 还没读文件时执行一次 | `awk 'BEGIN {print "级别 次数"}'` |
| `END` | 所有行读完后执行一次 | `awk 'END {print NR}' app.log` |
| `模式1,模式2` | 从匹配模式1的行到匹配模式2的行（进阶，了解即可） | `awk '/09:00/,/09:02/' app.log` |

**动作（action）**：写在 `{ }` 里，决定怎么处理。

| 动作 | 作用 | 例子 |
|---|---|---|
| `print` | 打印；多个值用逗号隔开，输出时用一个空格连接并换行 | `{print $1, $3}` |
| `printf` | 按格式打印，不自动换行 | `{printf "%s %s\n", $1, $3}` |
| 赋值、计数 | 改变量或数组 | `{c[$3]++}` |
| `if` 判断 | 在动作里再分情况 | `{if ($3=="ERROR") print $0}` |

- `BEGIN`、`END` 本身是模式，后面也要跟 `{ }`；它们不是动作。
- 一个 `{ }` 里可以写多条语句，用 `;` 隔开，例如 `{n++; print $3}`。
- 一个 awk 程序可以写多组「模式 {动作}」，awk 对每一行按顺序判断：

```bash
$ awk '$3=="ERROR" {print "错误:", $0} $3=="WARN" {print "警告:", $0}' app.log
警告: 2026-11-04 09:00:05 WARN disk usage 85%
错误: 2026-11-04 09:01:12 ERROR connection refused: db
错误: 2026-11-04 09:03:01 ERROR timeout after 30s
```

**最要记住的两个默认**：
- 只写动作 `{print $3}`：模式留空 = 每一行都成立，所以每一行都打印第 3 列。
- 只写模式 `$3=="ERROR"`：动作留空 = 默认动作是 `{print $0}`，所以匹配的行原样打印。

#### 6.2 四个模板，覆盖大多数场景

| 想要什么 | 模式 | 动作 | 完整命令 |
|---|---|---|---|
| 每行取第 3 列 | 留空 | `{print $3}` | `awk '{print $3}' app.log` |
| 只留 ERROR 行，原样输出 | `$3=="ERROR"` | 留空 | `awk '$3=="ERROR"' app.log` |
| 只留 ERROR 行，只要前两列 | `$3=="ERROR"` | `{print $1, $2}` | `awk '$3=="ERROR" {print $1, $2}' app.log` |
| 统计第 3 列每个值出现几次 | 留空 + `END` | `{c[$3]++}` + `END` 里输出 | 见下面第 4 条 |

```bash
# 1. 取列：每行打印第 3 列
awk '{print $3}' app.log

# 2. 筛行：第 3 列等于 ERROR 的行，原样打印
awk '$3=="ERROR"' app.log

# 3. 筛行 + 取列：只要 ERROR 行的第 1、2 列
awk '$3=="ERROR" {print $1, $2}' app.log

# 4. 计数：第 3 列每个值出现几次；END 在所有行读完后统一输出
awk '{c[$3]++} END {for (k in c) print k, c[k]}' app.log
```

#### 6.3 套到本课的例子

下面三条命令，正好是上面几种组合：

```bash
$ awk '{print $3}' app.log
INFO
WARN
ERROR
INFO
ERROR

$ awk '$3=="ERROR"' app.log
2026-11-04 09:01:12 ERROR connection refused: db
2026-11-04 09:03:01 ERROR timeout after 30s

$ awk -F: '{print $1}' /etc/passwd | head -3
root
daemon
bin
```

- `'{print $3}'`：模式留空（每行都算成立），动作是打印第 3 列。
- `'$3=="ERROR"'`：只有模式、没有动作；条件成立的行才输出，默认动作是打印整行 `$0`。
- `-F:`：Field separator（字段分隔符），这里改成冒号，所以 `/etc/passwd`（每行用 `:` 分隔）的第 1 列是用户名。它是 awk 的选项，写在程序前面。`head -3`：只看前 3 行。

> [!note] Ubuntu 上的 awk
> Ubuntu 默认的 awk 通常是 mawk（一个轻量实现）。想确认当前用的是哪个程序，可以运行 `readlink -f "$(command -v awk)"`。本课只用到最基础的功能，两种实现结果一致。

#### 6.4 写 awk 命令时的四步检查

1. **先摆好三段**：`awk`、`'模式 {动作}'`、`文件`。文件放在最后，不要写到 `awk` 和程序中间。
2. **问要不要筛行**：要筛就写模式（`$3=="ERROR"` 或 `/ERROR/`）；不筛就让模式空着。
3. **问要输出什么**：要打印就写 `{print ...}`；只统计就写 `{c[$3]++}`，把输出放到 `END { ... }`。
4. **检查引号和等号**：程序整体用英文单引号；字符串用英文双引号；比较用 `==`，赋值才是 `=`。

#### 6.5 常见错法对照

| 错误写法 | 会怎样 | 正确写法 |
|---|---|---|
| `awk 'p $3' app.log` | `p` 是未定义变量，`p $3` 被当成一个表达式（模式），通常为真，结果**打印整行**，不是第 3 列 | `awk '{print $3}' app.log` |
| `awk 'print $3' app.log` | `print` 没放进 `{ }`，awk 把它当模式，报错 | `awk '{print $3}' app.log` |
| `awk "{print $3}" app.log` | shell 先展开 `$3`（通常是空），输出空行 | `awk '{print $3}' app.log` |
| `awk '$3="ERROR"' app.log` | 一个 `=` 是赋值，条件永远成立，还会改掉第 3 列 | `awk '$3=="ERROR"' app.log` |
| `awk '$3=="ERROR" print $1' app.log` | 动作没加 `{ }`，语法错误 | `awk '$3=="ERROR" {print $1}' app.log` |
| `awk '{print $3}'` | 没给文件，停在键盘等输入 | 末尾补文件名，或前面接管道 |
| `awk 'END print NR'` | `END` 后面没跟 `{ }`，语法错误 | `awk 'END {print NR}' app.log` |

> [!note] `-F` 放在哪里
> `-F:` 是 awk 的选项，写在程序**前面**最稳妥：`awk -F: '{print $1}' /etc/passwd`。写到程序后面，不同 awk 实现的处理可能不一样，换一台机器就可能报错。

#### 6.6 用样例文件验证一遍（只读）

在 `~/practice/02/demo` 里（第一节建过 `app.log`）运行：

```bash
$ awk '{print NR": "$3}' app.log
1: INFO
2: WARN
3: ERROR
4: INFO
5: ERROR

$ awk '$3=="ERROR" {print NR, $1, $2}' app.log
3 2026-11-04 09:01:12
5 2026-11-04 09:03:01

$ awk 'BEGIN {print "== 开始 =="} {c[$3]++} END {print "== 结束 =="; for (k in c) print k, c[k]}' app.log
== 开始 ==
== 结束 ==
INFO 2
ERROR 2
WARN 1
```

- `NR`：number of records，当前行号；`NF`：number of fields，这一行有几列。
- 最后一段的 `INFO / ERROR / WARN` 顺序不保证，`for (k in c)` 的遍历顺序由 awk 决定；要固定顺序就在末尾接 `| sort`。
- 如果 `app.log` 不在了，回到第一节的 `cat > app.log <<'EOF'` 重新建一次。

### 七、统计计数：sort 和 uniq

「每个级别出现几次」是运维里很常见的统计：

```bash
$ awk '{print $3}' app.log | sort | uniq -c
      2 ERROR
      2 INFO
      1 WARN
```

- `sort`：排序。`uniq` 只能去掉**相邻**的重复行，所以必须先 `sort`。
- `uniq -c`：unique + count，统计每种行出现的次数，次数写在行首。
- 数字前面的空格数随系统而变，不影响判断。

**要「级别 次数」的顺序**：`uniq -c` 输出的是「**次数 级别**」（次数在前）。再跟一个 awk 调换两列：

```bash
$ awk '{print $3}' app.log | sort | uniq -c | awk '{print $2, $1}'
ERROR 2
INFO 2
WARN 1
```

`{print $2, $1}` 和 `{print $3}` 是同一类写法，只是换了列号。

**进阶（可选）：用 awk 数组一次统计**

awk 的数组用「键 → 值」存计数，`END` 在所有行处理完后执行：

```bash
$ awk '{c[$3]++} END {for (k in c) print k, c[k]}' app.log
INFO 2
ERROR 2
WARN 1
```

- `c[$3]++`：把第 3 列当数组下标，每见一次加 1；
- `END { ... }`：所有行读完后执行一次；
- `for (k in c)`：遍历数组的键（顺序不保证，要固定顺序就再 `| sort`）。

这就是 6.1 讲的「模式 {动作}」：`{c[$3]++}` 是动作（模式留空，每行都算），`END { ... }` 是「模式 + 动作」。

这一步超出本课要求，看不懂可以跳过；面试和实际巡检里两种写法都常见。

### 八、读 /var/log 时的权限问题

```bash
$ [[学习/linux运维/问答/grep -r ERROR var log 20261106-121539|grep -r ERROR /var/log]]
grep: /var/log/xxx: Permission denied
```

`/var/log` 下有些文件只有 root 或 adm 组能读。普通用户遇到时，grep 会在 stderr（标准错误）里打印 `Permission denied`，但仍然会处理能读的文件。统计时：

```bash
grep -rIh ERROR /var/log 2>/dev/null | wc -l
```

> 划线提问：[[学习/linux运维/问答/grep -rIh ERROR var log 2 dev 20261106-140836|❓]]

- `2>/dev/null`：把权限错误信息丢掉，只让 stdout（统计结果）通过管道。
- `-I`：跳过二进制文件，避免 `Binary file ... matches` 这样的提示被算进行数。
- 这条统计**只算你当前用户能读到的文件**。数字和 root 用户统计的会不同，这是正常的。
- 日志每时每刻都在增加，两次统计数字可能不同。验收时允许小幅误差。

> [!warning] 只读，不修改
> 本课对 `/var/log` 只做 `grep` 这种只读查看。不要 `>` 写进 `/var/log` 里的任何文件，也不要用 `sudo` 去改它。

### 九、一条管道的完整思路（做实操前先想一遍）

```mermaid
flowchart TD
  A["要的结果是什么？<br/>一个数字 / 一组行 / 一个统计表"] --> B["第一步：筛选<br/>grep 选出需要的行"]
  B --> C["第二步：处理列或替换<br/>awk 取列 / sed 替换"]
  C --> D["第三步：汇总<br/>wc -l 计数 / sort | uniq -c 统计"]
  D --> E["结果：屏幕显示，或用 > 、>> 写进文件"]
```

## 实操任务
全部在服务器上做，在 `~/practice/02/` 下完成。每一步只读取或新建练习文件，不修改 `/var/log`。

1. 任务1：在 `~/practice/02/` 下写一个 `app.log`，格式同讲义的例子（每行「日期 时间 级别 说明」），至少 8 行，其中 ERROR 至少 2 行、WARN 至少 1 行（可以自己编内容，不要求和讲义一模一样）。然后用 grep 把其中的 ERROR 行筛出来，写入 `~/practice/02/errors.txt`。
   验收标准：`app.log` 满足上面的格式；`errors.txt` 的行数等于 `app.log` 中 ERROR 的行数，且每行都含 ERROR。 [[学习/linux运维/问答/任务1：在 ~ practice 02 下写一个 app.l 20261104-222826|❓]]

2. 任务2：用 sed 把 `errors.txt` 里的 `ERROR` 替换成 `[E]`，结果写入 `~/practice/02/errors_short.txt`。`errors.txt` 本身保持不变。
   验收标准：`errors_short.txt` 与 `errors.txt` 行数相同，且不含 `ERROR`。

3. 任务3：用 awk 统计 `app.log` 中每个级别的次数，写入 `~/practice/02/levels.txt`。每行格式「级别 空格 次数」，至少包含 ERROR 和 WARN 两行。
   提示：参考第七节的 `sort | uniq -c`；它输出的是「次数 级别」，要转成「级别 次数」再写文件。想挑战可以试第七节末尾的 awk 数组写法。
   验收标准：ERROR 和 WARN 的次数与 `app.log` 的实际统计一致 [[学习/linux运维/问答/任务3：用 awk 统计 app.log 中每个级别的次数， 20261106-161028|❓]]。 [[学习/linux运维/问答/任务3：用 awk 统计 app.log 中每个级别的次数， 20261106-114936|❓]] [[学习/linux运维/问答/. 任务3：用 awk 统计 app.log 中每个级别的次 20261106-154431|❓]]

4. 任务4：选一个关键字（例如一个服务名、一个常见的英文单词，自己决定），用**一条管道**统计它在 `/var/log` 中出现的行数（加 `2>/dev/null` 和 `-I`，参见讲义第八节）。结果写入 `~/practice/02/result.txt`，格式如下：
   ```
   keyword=你选的关键字
   数字
   ```
   验收标准：第 1 行是 `keyword=` 开头、等号后面有关键字；第 2 行是大于 0 的数字，与你的统计结果相近（允许小幅误差，因为日志在变化）。 [[学习/linux运维/问答/4. 任务4：选一个关键字（例如一个服务名、一个常见的英文单 20261106-154454|❓]]

### 自动验收
做完实操任务后：在 Obsidian 里按 Ctrl+Shift+S →「🧪 复制验收命令」，在服务器终端粘贴运行，把输出复制回来，再按 Ctrl+Shift+S →「📥 粘贴验收结果」。结果会出现在下面：

![[学习/linux运维/实操/02-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%
在这次实操过程中，我学会使用了 grep、sed 和 awk 三个命令，并明白了它们之间的不同和特点，以及应该在什么情况下去使用它们：

1. grep：根据给定的内容进行相应的查找，并返回相应的行。
2. sed：可以将需要的内容显示出来，或者加上相应的参数进行写回。
3. awk：可以将内容进行划分，然后根据划分之后的结果进行相应的处理。

明白这些之后，我后续在实际的使用过程中可以选择更加准确的命令。
## 我的总结
%% 学之前先在每个读前问题下写一句「我的猜测」。学完合上讲义，自己写 5 行左右。写完按 Ctrl+Shift+S →「总结写好了」。 %%
总结在这章的学习中，我总共学会了 3 个命令的使用。这 3 个命令各有特点，一定要明白每个命令的特点，才能更好地去使用它们：

1. grep：根据你所给的内容，到相应的数据中进行查找并返回结果。返回的结果有各种各样，可以根据自己的需要进行设定。
2. sed：可以将文本内容根据自己的需要打印出来，或者将相应的内容进行替换，也可以将替换后的内容写回原文件。
3. awk：可以将内容按空格或者按你需要的形式进行划分，划分之后，再对相应的数据进行进一步的处理。

在实际的使用过程中，比如我们想查找“errors”，可以先进行划分，再统计相应“errors”的数量等等，这对实际的操作有比较重要的指导意义。
## AI 反馈

> [!important] 最该改的 3 条
> 1. 「WC 选项」不存在 → 只输出匹配行数用 `grep -c`；`wc -l` 是另一条命令，要用管道接在 grep 后面。
> 2. `grep ERROR app.log | > errors.txt` 把管道和重定向混在一起 → `|` 右边必须是命令，`>` 是重定向且会先清空文件；应写成 `grep ERROR app.log > errors.txt`。
> 3. 总结里「先进行划分，再统计 errors 的数量」顺序反了 → 先 `grep` 筛出含关键字的行，再 `wc -l` 统计；grep 区分大小写，`errors` 匹配不到 `ERROR`，要加 `-i`。

> [!note]- 详细反馈
> **🔮 猜测对照**
> - 读前问题 1：`GREP` 的名字你写到 `Global Regular Expression`，方向对，但少了最后一个词 **Print**，全称是 global regular expression print（全局正则表达式打印）。功能说「查找并返回结果」也对，但 grep 是**按行**返回整行，不是返回「函数」。
> - 读前问题 1：你写「加上 WC 选项」，这是本课最明显的一个错：`-c` 才是 grep 的计数选项；`wc` 是另一条命令，`wc -l` 要靠 `|` 接。讲义第三节写的是「`-c`（count，计数）：只输出匹配的行数」，第一节写的是「`grep ERROR app.log | wc -l`」。
> - 读前问题 2：`cmd2` 读到 `cmd1` 的输出 ✅，这半句是对的；但你没写出它和 `cmd1 > 文件` 的区别，后来实操里就出现了 `grep ERROR app.log | > errors.txt`。正确区别是：`|` 把左边命令的 **stdout** 接到右边命令的 **stdin**，右边必须是命令；`>` 把 stdout 写进文件，而且**在命令运行前就清空文件**。`| >` 中间没有命令，`errors.txt` 会被清空。
> - 读前问题 3：`grep ERROR *.log` 会落到 `app.log` ✅；但加引号那一半没写。`grep ERROR '*.log'` 里 shell 不展开，grep 把 `*.log` 当成**模式**，而这条命令又没有文件参数，于是它改从标准输入读——在终端里看起来像「卡住」，要按 Ctrl+D 才结束，它不会去搜 `app.log`。
> - 读前问题 4：你写「不知道」。正确答案：`sed 's/旧/新/' 文件` **默认不修改文件**，只把结果输出到屏幕；要直接改文件必须加 `-i`（in-place，原地修改），改完不可撤回，所以讲义要求先不加 `-i` 看一遍。
> - 读前问题 5：你写「不知道」。`$3` 是第 3 个字段；awk 默认按**连续的空白**切分，字段之间有两个空格也不会切出空字段，`$3` 仍是第 3 列；如果一行只有两个字段，`$3` 才是空。
>
> **✅ 抓住的要点**
> - 三个命令的定位大方向对：grep 负责筛选行，sed 负责替换/打印，awk 负责按列处理。
> - 管道的前半句对：`cmd2` 读到的确实是 `cmd1` 的 stdout。
> - `grep ERROR *.log` 中 shell 会先把 `*.log` 展开，这个方向抓住了。
> - 你知道 sed 可以把替换结果写回文件（只是没记住 `-i`），也知道 awk 能按空白或自定义分隔符切分。
> - 实操 4/4 全部通过：`app.log`、`errors.txt`、`errors_short.txt`、`levels.txt`、`result.txt` 都符合验收标准；`levels.txt` 没有把「级别 次数」写反，`result.txt` 也正好两行。
> - 划线提问里主动追问 `-E`、`-r`、`2>/dev/null`，说明你不满足于照抄命令，在补「为什么」。
>
> **❌ 理解错误**
> - 「加上 WC 选项」：grep 没有 WC 选项。讲义原文「`-c`（count，计数）：只输出匹配的行数」；`wc` 是 word count 命令，`wc -l` 统计行数，和 grep 是两个程序。
> - 「只输出匹配的函数」：grep 处理的是**行**，输出的是匹配的行数，不是函数。
> - 「`GREP` 的名字是 Global Regular Expression」：不完整，讲义原文是「global regular expression print（全局正则表达式打印）」。
> - 把 `|` 和 `>` 混用：你实际写过 `grep ERROR app.log | > errors.txt`。讲义原文「`|`（pipe，管道）：把左边命令的**标准输出**接到右边命令的**标准输入**」「`>` 把 stdout 写进文件，**覆盖**原内容」，而且「`cmd > 文件` 在命令运行前就会把文件清空」。`|` 右边跟 `>` 等于没有命令，文件会先被清空。
> - 总结对 grep 的描述「返回的结果有各种各样，可以根据自己的需要进行设定」太笼统：grep 默认输出**匹配的整行**；`-n` 加行号、`-c` 只给数量、`-v` 反向选择、`-i` 忽略大小写，改变的是筛选和显示方式，不是「结果各种各样」。
> - 总结里「比如我们想查找 errors，可以先进行划分，再统计相应 errors 的数量」：顺序反了。查找含某关键字的行数，先 `grep` 筛行，再 `wc -l`；awk 划分字段适合「按第 3 列统计」这类任务，不是所有查找的第一步。另外 grep 默认区分大小写，`errors` 不会匹配 `ERROR`，要加 `-i`。
>
> **⚠️ 遗漏的重要内容（按重要性）**
> 1. **管道与重定向的区别**：`|`、`>`、`>>`、`2>`、`2>/dev/null` 各接什么；`>` 会先清空文件，`>>` 才追加；`|` 只传 stdout，stderr 不跟着走（讲义第一、二节）。
> 2. **sed 的默认行为和 `-i`**：默认只输出到屏幕、不改原文件；`-i` 原地修改且不可撤回；不加 `g` 时每行只替换第一处；只打印匹配行要 `-n` + `/模式/p`（讲义第五节）。
> 3. **awk 的字段**：`$1`、`$3`、`$NF`、`$0` 各指什么；默认按连续空白切分；`-F` 改分隔符；`$3=="ERROR"` 是条件（讲义第六节）。
> 4. **引号、通配符和正则的区别**：`*.log` 由 shell 展开，`'*.log'` 原样交给 grep；grep 的 `.*` 是正则，和通配符的 `*` 不是一回事；模式建议加单引号（讲义第三、四节）。
> 5. **统计与 `/var/log` 权限**：`grep -c`、`wc -l`、`sort | uniq -c`（`uniq` 只能去相邻重复，必须先 `sort`）、awk 数组；普通用户读不到部分日志，`2>/dev/null` 只是让屏幕干净、不影响 `wc -l`，`-I` 才会影响计数（讲义第七、八节）。
>
> **🛠 实操检查**
> - 验收结果：2026-11-06 16:28，**通过 4 / 4**，没有未通过的项。
> - 任务 1 ✅：`app.log` 行数、ERROR/WARN 数量达标；`errors.txt` 只含 ERROR 行，行数与 `app.log` 一致。
> - 任务 2 ✅：`errors_short.txt` 与 `errors.txt` 行数相同，且不含 `ERROR`；`errors.txt` 未被改动。
> - 任务 3 ✅：`levels.txt` 是「级别 次数」，ERROR、WARN 的次数与 `app.log` 一致。
> - 任务 4 ✅：`result.txt` 第 1 行是 `keyword=...`，第 2 行数字与 `/var/log` 的统计相近（日志在增长，允许小幅误差）。
> - 对应的 5 条「完成标准」已在上方勾选为 `- [x]`。
> - 提醒：验收脚本只看结果，不看你用的方法。任务 1 那次 `| >` 的错误是你在问答里自己改对的；「我的实操记录」目前只写了三个命令的理解，没有贴实际命令和输出，下次可以补一两行关键命令，方便复习。
>
> **🔗 和划线提问相关的点**
> - [[学习/linux运维/问答/grep -E 'WARN ERROR' app.log 2 20261104-221809]]、[[学习/linux运维/问答/e xtended regex（扩展正则） 20261105-212351]]：`-E` 让 `|` 表示「或」；模式不加单引号时，`|` 会先被 shell 当成管道。
> - [[学习/linux运维/问答/任务1：在 ~ practice 02 下写一个 app.l 20261104-222826]]、[[学习/linux运维/问答/第一层提示：先想清楚三件事 任务1 可以拆成三步，每步都对应 20261104-222954]]：`grep ERROR app.log | > errors.txt` 的问题就出在「`|` 右边必须是命令」，对照上面的理解错误第 4 条。
> - [[学习/linux运维/问答/grep -r ERROR var log 20261106-121539]]：`-r` 递归目录；顺便区分 `-r` 与 `-R`、`-h` 与 `-H`。
> - [[学习/linux运维/问答/grep -rIh ERROR var log 2 dev 20261106-140836]]：stdout 和 stderr 是两条通道，`2>` 的 `2` 指 stderr；`wc -l` 数的是经过管道的 stdout。
> - [[学习/linux运维/问答/4. 任务4：选一个关键字（例如一个服务名、一个常见的英文单 20261106-154454]]：`>` 建文件、`>>` 追加；`2>/dev/null` 不改变计数，`-I` 才影响计数。
> - [[学习/linux运维/问答/任务3：用 awk 统计 app.log 中每个级别的次数， 20261106-114936]]、[[学习/linux运维/问答/任务3：用 awk 统计 app.log 中每个级别的次数， 20261106-161028]]：awk 数组 `c[$3]++` 和 `END` 统计；`for (k in c)` 顺序不保证。
> - [[学习/linux运维/问答/. 任务3：用 awk 统计 app.log 中每个级别的次 20261106-154431]]：这篇目前还是「⏳ AI 正在回答」，没有形成答案，复习时以 161028 那篇为准。

## 测验记录
- 2026-11-06 读后测验：[[学习/linux运维/测验/02-文本处理grep-sed-awk 读后 20261106-1643]]（2/4）

## 参考资料
- GNU grep 手册（选项与正则）：https://www.gnu.org/software/grep/manual/grep.html
- GNU sed 手册（s 命令、-n、-i、g 标记）：https://www.gnu.org/software/sed/manual/sed.html
- GNU Awk 手册（字段、模式与动作）：https://www.gnu.org/software/gawk/manual/gawk.html
- GNU Bash 手册 · 重定向：https://www.gnu.org/software/bash/manual/html_node/Redirections.html
- GNU Bash 手册 · 管道：https://www.gnu.org/software/bash/manual/html_node/Pipelines.html
- Ubuntu Server 文档：https://ubuntu.com/server/docs
- 2026-11-14 复习（D+1）：[[学习/linux运维/测验/复习 20261113-2039]] 1.5/3（本课第 1、3、5 题）
- 2026-12-09 复习（D+3）：[[学习/linux运维/测验/复习 20261204-1132]] 1.5/3（本课第 1、4、7 题）
- 2026-12-23 复习（D+30）：[[学习/linux运维/测验/复习 20261223-1524]] 0.5/1（本课第 1 题）
- 2026-12-26 复习（D+7）：[[学习/linux运维/测验/复习 20261225-2234]] 4.5/6
