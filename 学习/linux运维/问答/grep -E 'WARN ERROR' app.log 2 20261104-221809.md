---
type: 提问
mode: 通俗解释
source: "[[学习/linux运维/章节/02-文本处理grep-sed-awk|02-文本处理grep-sed-awk]]"
created: 2026-11-04 22:18
reviewed: true
project: "linux运维"
unit: "02"
concepts:
  - "[[学习/linux运维/概念/grep 文本过滤]]"
---
## 原文
> $ grep -E 'WARN|ERROR' app.log
> 2026-11-04 09:00:05 WARN disk usage 85%
> 2026-11-04 09:01:12 ERROR connection refused: db
> 2026-11-04 09:03:01 ERROR timeout after 30s

## 问题
请用通俗易懂的方式解释这段内容，可以用一个生活中的类比；最后用一句话概括要点。

## Claude 的回答
### 生活类比：从一摞作业本里挑出被红笔圈过的页

想象老师手里有一摞作业本，每一页都是一行日志。你要找出所有标了「警告」或「错误」的页，然后原样抄给老师看。

- `app.log` 是这一摞作业本。
- `grep` 是一个只看关键词的检查员：它一页一页翻，只留下符合条件的页。
- `'WARN|ERROR'` 是检查条件，意思是「标着 WARN，或者标着 ERROR」。`|` 在这里读作「或者」。
- 没有符合条件的页（比如 `INFO` 的两行）就直接跳过，不抄。

所以输出只有 3 行：1 行 WARN，2 行 ERROR。

### 三个要点

1. **为什么要加单引号？** 这里的 `|` 有两种含义。在单引号里，它是 grep 的「或者」。如果不加引号，shell 会先把它当成管道符，把命令拆成 `grep -E WARN` 和 `ERROR app.log` 两段，结果完全不对。规律是：给 grep、sed、awk 的模式加单引号。
2. **为什么要加 `-E`？** `-E`（extended regex，扩展正则）让 `|` 真正表示「或者」。默认的基本正则里，`|` 只是一个普通字符，会去找字面上带竖线的文字，结果就是什么都匹配不到。
3. **这条命令和管道的关系：** 它只做了筛选，没有修改文件，也不会改变 `app.log`。它的输出可以继续接给别的命令，例如 `grep -E 'WARN|ERROR' app.log | wc -l`，统计告警和错误的总行数。

### 一句话概括

`grep -E 'WARN|ERROR' app.log` 的意思是：把 app.log 里级别为 WARN 或 ERROR 的行筛出来，单引号保护 `|` 不被 shell 当成管道，`-E` 让 `|` 真正表示「或者」。
