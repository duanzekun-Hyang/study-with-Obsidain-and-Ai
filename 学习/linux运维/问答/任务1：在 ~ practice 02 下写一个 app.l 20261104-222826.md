---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/02-文本处理grep-sed-awk|02-文本处理grep-sed-awk]]"
created: 2026-11-04 22:28
reviewed: true
project: "linux运维"
unit: "02"
concepts:
  - "[[学习/linux运维/概念/grep 文本过滤]]"
---
## 原文
> 任务1：在 `~/practice/02/` 下写一个 `app.log`，格式同讲义的例子（每行「日期 时间 级别 说明」），至少 8 行，其中 ERROR 至少 2 行、WARN 至少 1 行（可以自己编内容，不要求和讲义一模一样）。然后用 grep 把其中的 ERROR 行筛出来，写入 `~/practice/02/errors.txt`。
>    验收标准：`app.log` 满足上面的格式；`errors.txt` 的行数等于 `app.log` 中 ERROR 的行数，且每行都含 ERROR。

## 问题
提示

## Claude 的回答
### 第一层提示：先想清楚三件事

任务1 可以拆成三步，每步都对应讲义里的一个概念：

1. **造文件**：`app.log` 要有至少 8 行，每行是「日期 时间 级别 说明」。想想怎样把内容写进文件，而不是只显示在屏幕上。
2. **筛选**：grep（global regular expression print，全局正则表达式打印）可以把含某个词的行挑出来。它输出到屏幕上，要写进文件还需要什么符号？
3. **验证**：验收标准要求 `errors.txt` 的行数等于 `app.log` 中 ERROR 的行数。想一想用什么命令能分别数出这两个行数（提示：`wc -l` 是 word count，统计行数）。

先在服务器的终端里试着写下你的思路，或者直接把你打算输入的命令贴出来。我再根据你的尝试给下一层提示。
duanzekun@iZbp128c7gtbt4q4v14htmZ:~/practice/02$ grep ERROR app.log | > errors.txt
duanzekun@iZbp128c7gtbt4q4v14htmZ:~/practice/02$ cat errors.txt [[学习/linux运维/问答/第一层提示：先想清楚三件事 任务1 可以拆成三步，每步都对应 20261104-222954|❓]]