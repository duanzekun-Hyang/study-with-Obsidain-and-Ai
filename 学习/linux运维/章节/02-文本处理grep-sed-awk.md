---
type: 章节
lesson: "02"
status: 读前
---
所属：[[学习/linux运维/路线图]] · 本课目标：用管道和重定向从日志里筛选、统计、替换文本

## 完成标准
- [ ] `~/practice/02/app.log` 存在，每行格式是「日期 时间 级别 说明」，至少 8 行，ERROR 至少 2 行、WARN 至少 1 行
- [ ] `~/practice/02/errors.txt` 只含 app.log 里的 ERROR 行，行数正确
- [ ] `~/practice/02/errors_short.txt` 由 sed 生成：行数与 errors.txt 相同，不再含 `ERROR`；errors.txt 本身没有被改动
- [ ] `~/practice/02/levels.txt` 由 awk 生成：每行「级别 次数」，ERROR 和 WARN 的次数与 app.log 一致
- [ ] 用一条管道统计 `/var/log` 里某关键字的出现次数，结果写入 `~/practice/02/result.txt` 且数字正确（check 脚本核对）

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

- `'{print $3}'`：对每一行，打印第 3 列。
- `'$3=="ERROR"'`：只有条件成立的行才会输出（没有 `{}` 时，默认动作是打印整行）。
- `-F:`：Field separator（字段分隔符），这里改成冒号，所以 `/etc/passwd`（每行用 `:` 分隔）的第 1 列是用户名。`head -3`：只看前 3 行。

> [!note] Ubuntu 上的 awk
> Ubuntu 默认的 awk 通常是 mawk（一个轻量实现）。想确认当前用的是哪个程序，可以运行 `readlink -f "$(command -v awk)"`。本课只用到最基础的功能，两种实现结果一致。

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

## 测验记录

## 参考资料
- GNU grep 手册（选项与正则）：https://www.gnu.org/software/grep/manual/grep.html
- GNU sed 手册（s 命令、-n、-i、g 标记）：https://www.gnu.org/software/sed/manual/sed.html
- GNU Awk 手册（字段、模式与动作）：https://www.gnu.org/software/gawk/manual/gawk.html
- GNU Bash 手册 · 重定向：https://www.gnu.org/software/bash/manual/html_node/Redirections.html
- GNU Bash 手册 · 管道：https://www.gnu.org/software/bash/manual/html_node/Pipelines.html
- Ubuntu Server 文档：https://ubuntu.com/server/docs
