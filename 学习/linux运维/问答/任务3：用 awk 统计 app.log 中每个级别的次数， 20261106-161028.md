---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/02-文本处理grep-sed-awk|02-文本处理grep-sed-awk]]"
created: 2026-11-06 16:10
reviewed: true
project: "linux运维"
unit: "02"
concepts:
  - "[[学习/linux运维/概念/awk 字段处理]]"
---
## 原文
> 任务3：用 awk 统计 `app.log` 中每个级别的次数，写入 `~/practice/02/levels.txt`。每行格式「级别 空格 次数」，至少包含 ERROR 和 WARN 两行。
>    验收标准：ERROR 和 WARN 的次数与 `app.log` 的实际统计一致

## 问题
答案

## DSH 的回答
答案是一条 awk 命令：

```bash
awk '{c[$3]++} END {for (k in c) print k, c[k]}' ~/practice/02/app.log > ~/practice/02/levels.txt
```

在 `~/practice/02/` 目录里执行时，把 `~/practice/02/app.log` 简写成 `app.log` 也可以；写绝对路径是为了不依赖当前所在目录。

### 命令逐段拆开

| 片段 | 作用 |
|---|---|
| `awk '程序' 文件` | 对文件的每一行执行单引号里的程序 |
| `{c[$3]++}` | 没有条件，每行都执行一次：把第 3 列（级别）当作数组下标，对应的值加 1 |
| `END { ... }` | 特殊模式，全部行读完后只执行一次，用来统一输出 |
| `for (k in c)` | 遍历数组的所有下标，`k` 依次取到 `INFO`、`WARN`、`ERROR` 这些级别名 |
| `print k, c[k]` | 逗号分隔的多个参数默认用一个空格连接，所以输出正好是「级别 空格 次数」 |
| `> ~/practice/02/levels.txt` | 这个 `>` 在单引号外面，是 bash 的重定向，不是 awk 语法；文件已存在会被清空重写 |

关键点在 `c[$3]++`：awk 的数组下标可以是字符串，所以不需要预先知道有哪些级别，读到哪个级别就在数组里开一个对应的位置。这和讲义第七节 `sort | uniq -c` 的思路一样，只是 awk 把「记住每类出现几次」这件事放在内存里自己做完了。

### 用讲义里的样例对照

讲义第六节那 5 行样例（INFO、WARN、ERROR、INFO、ERROR）跑出来是这样：

```text
ERROR 2
INFO 2
WARN 1
```

行序可能和这里不同，因为 `for (k in c)` 的遍历顺序不保证；验收只比对次数，顺序不影响通过。

### 写完后的核对（只读）

```bash
cat ~/practice/02/levels.txt
awk '$3=="ERROR"' ~/practice/02/app.log | wc -l
awk '$3=="WARN"' ~/practice/02/app.log | wc -l
```

后两条命令得到的数字，要和 `levels.txt` 里 ERROR、WARN 两行**第二列**的数字相同。

### 四个常见错法

1. **顺序反了**：写成 `print c[k], k` 会输出 `2 ERROR`。任务要求是「级别 次数」。
2. **没写循环**：只写 `END {print k, c[k]}` 只会输出一行，而且 `k` 在 END 里没有值。
3. **用了 `>>`**：重复执行会往文件末尾叠加，行数翻倍；改回 `>`。
4. **列取错**：写成 `$2` 就是按时间统计了。先运行 `awk '{print $3}' ~/practice/02/app.log` 确认第 3 列确实是级别。

另外，如果 `levels.txt` 里多出一行开头是空格、级别名为空的（类似 ` 1`），说明 `app.log` 里有空行，空字符串也被 `c[$3]++` 计了一次；可以把程序改成 `NF {c[$3]++}`，只对非空行计数。

### 想按字母顺序排

```bash
awk '{c[$3]++} END {for (k in c) print k, c[k]}' ~/practice/02/app.log | sort > ~/practice/02/levels.txt
```

`sort` 接在 awk 后面，重定向必须放在整条管道的最后，不能写在 awk 和 `|` 之间。

### 交叉验证

用讲义第七节的管道反着换算一遍，两边的数字应该一致：

```bash
awk '{print $3}' ~/practice/02/app.log | sort | uniq -c | awk '{print $2, $1}'
```

`uniq -c` 的输出是「次数 级别」，最后那个 awk 把两列交换，就变成「级别 次数」了。这条只用来核对数字，不写文件。

你的终端当前是 bash，上面的命令可以直接粘贴运行，不需要先输入 `bash`。
