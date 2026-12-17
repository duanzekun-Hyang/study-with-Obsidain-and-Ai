---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/02-文本处理grep-sed-awk|02-文本处理grep-sed-awk]]"
created: 2026-11-06 12:15
reviewed: true
project: "linux运维"
unit: "02"
concepts:
  - "[[学习/linux运维/概念/FHS 目录结构]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
---
## 原文
> grep -r ERROR /var/log

## 问题
解释

## DSH 的回答
### 一句话
`grep -r ERROR /var/log` 的意思是：**从 `/var/log` 这个目录开始，进入它下面的每一层子目录，逐个文件查找所有包含字符串 `ERROR` 的行，并把匹配的行打印到屏幕上**。这条命令只读取内容，不会修改任何文件。

### 逐段拆开

| 片段 | 含义 |
|---|---|
| `grep` | global regular expression print（全局正则表达式打印）。它逐行读入文本，把匹配模式的行输出。 |
| `-r` | recursive（递归）。表示不只查看 `/var/log` 这一层，而是进入其下的每个子目录，把里面的文件也一起搜索。 |
| `ERROR` | 要匹配的模式（pattern）。这里没有正则特殊符号，就是普通的五个字母，表示「这一行任意位置出现 `ERROR`」。 |
| `/var/log` | 搜索的起点，是绝对路径。系统日志基本都放在这里。 |

关键在于 `-r`：`/var/log` 是一个**目录**，如果写成 `grep ERROR /var/log`，grep 只会提示 `grep: /var/log: Is a directory`，然后什么都不搜索。只有加上 `-r`，它才会把目录当成「一棵要遍历的树」。

### 输出是什么样子
因为一次搜索了多个文件，grep 会在每个匹配行前面加上**文件名和冒号**，方便你知道它来自哪里：

```
/var/log/syslog:2026-11-04 09:01:12 ERROR connection refused: db
/var/log/auth.log:2026-11-04 09:03:01 ERROR timeout after 30s
```

冒号左边是文件路径，右边才是原来那一行的内容。如果只搜一个文件（比如 `grep ERROR app.log`），或者内容来自管道，就不会有这个前缀；`-h` 可以强制去掉前缀，`-H` 可以强制加上。

### 为什么会出现 `Permission denied`
`/var/log` 里有些文件只允许 root 或 `adm` 组的成员读取，比如 `auth.log`、`syslog` 的部分文件。普通用户执行这条命令时，读不了的文件会让 grep 往 **stderr（标准错误）** 打印：

```
grep: /var/log/xxx: Permission denied
```

但这**不会中断**搜索，能读的文件照样会被搜索完。所以屏幕上可能同时出现「一些匹配行」和「一些权限报错」，两者混在一起。这也是讲义第八节要加 `2>/dev/null` 的原因：把 stderr 丢掉，只保留匹配结果。顺带一提，grep 的退出码是：找到匹配行返回 0，一行都没找到返回 1，出现错误（比如参数写错）返回 2。所以「没找到」和「出错」是两回事。

### 几个容易忽略的细节
- **区分大小写**：`ERROR` 只匹配大写；`error`、`Error` 不匹配。要忽略大小写就加 `-i`。
- **是子串匹配**：`ERRORS`、`MYERROR` 里含 `ERROR` 也会被选中。要整词匹配加 `-w`。
- **二进制文件**：`/var/log` 下有 `wtmp`、`btmp`、`journal` 这类二进制文件，grep 遇到时只会打印 `Binary file /var/log/wtmp matches`，不打印行内容。加 `-I` 可以跳过它们（讲义统计时用的就是 `-I`）。
- **不跟随软链接**：`-r` 只跟随命令行上直接给出的符号链接，递归途中遇到的软链接会跳过；要全跟随得用 `-R`。
- **不自动解压**：`syslog.1.gz` 这种压缩的旧日志它搜不了，得用 `zgrep`。
- **模式加不加引号**：这里 `ERROR` 全是字母，不加引号也没问题；但养成 `'ERROR'` 的习惯更稳，因为一旦模式里出现 `*`、`?`、`$`、`[ ]`，shell 会抢在 grep 之前先展开它。

### 常用的几条变体
```bash
grep -rn ERROR /var/log                  # 顺带显示行号
grep -rI ERROR /var/log                  # 跳过二进制文件
grep -ri error /var/log                  # 忽略大小写
grep -rIh ERROR /var/log 2>/dev/null | wc -l   # 只数一共多少行（讲义第八节）
grep -r --include='*.log' ERROR /var/log # 只搜 .log 结尾的文件
```

最后一条的实际意义：`/var/log` 可能很大，`-r` 会把每个文件从头读到尾，日志多的时候会慢；用 `--include` 把范围缩小到某类文件，既快又少受二进制文件干扰。
