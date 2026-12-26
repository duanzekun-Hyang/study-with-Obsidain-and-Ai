---
type: 概念
generated_index: true
project: "linux运维"
unit: "01"
aliases:
  - "find"
  - "-maxdepth"
  - "-mtime"
  - "-exec"
  - "-print0"
  - "xargs"
definition: "按目录树实时遍历查找文件，支持按名称、类型、时间、权限过滤，并通过 `-exec` 或 `-print0 \\"
chapters:
  - "[[学习/linux运维/章节/01-目录结构与基础命令]]"
  - "[[学习/linux运维/章节/03-文件权限与umask]]"
chapter_count: 2
question_count: 3
wrong_count: 3
high_conf_wrong: 0
weak_open: 4
card_count: 6
qa_count: 1
last_wrong: 2026-12-09
mastery: "待巩固"
---
# find 文件查找

> [!abstract] 一句话定义
> 按目录树实时遍历查找文件，支持按名称、类型、时间、权限过滤，并通过 `-exec` 或 `-print0 \

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/01-目录结构与基础命令#四、查看与查找：ls 的常用选项和 find|01 · 四、查看与查找：ls 的常用选项和 find]]（提到 15 次）
- 🔗 也涉及：[[学习/linux运维/章节/03-文件权限与umask#3.3 递归：-R 要格外小心|03 · 3.3 递归：-R 要格外小心]]（提到 8 次）

## ❌ 错题与半对题（3）
> [!warning]- 复习 2026-12-09 第2题 ⚠️ · 把握 3/5（2026-12-09）
> 记录页：[[学习/linux运维/题目/复习 20261204-1132 第2题|复习 2026-12-09 第2题]]
> ![[学习/linux运维/测验/复习 20261204-1132#第 2 题]]

> [!warning]- 复习 2026-11-14 第4题 ⚠️ · 把握 3/5（2026-11-14）
> 记录页：[[学习/linux运维/题目/复习 20261113-2039 第4题|复习 2026-11-14 第4题]]
> ![[学习/linux运维/测验/复习 20261113-2039#第 4 题]]

> [!warning]- 复习 2026-11-06 第2题 ⚠️ · 把握 1/5（2026-11-06）
> 记录页：[[学习/linux运维/题目/复习 20261106-1542 第2题|复习 2026-11-06 第2题]]
> ![[学习/linux运维/测验/复习 20261106-1542#第 2 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 4 / 共 6）
- 🔴 `find` 按名字匹配缺少 `-name` 选项：第 2 题把 `'*.log'` 当成了起点路径（2026-11-03 · 待巩固）
- 🟢 不加引号时 shell 先展开通配符 `*.log` 的机制没说清：第 2 题只说了「文件名」，没有说 shell 先替换、`find` 收到的参数已变（2026-11-03 · 已巩固）
- 🟢 `find -name` 的单引号原因没有说清：不加引号时 shell 先展开 `*.conf`，`find` 收到的参数已经变了（2026-11-04 · 已巩固）
- 🔴 复述第 01 课三要点时漏了「路径」：应为目录布局（FHS）、路径（绝对/相对、`pwd`/`..`/`~`）、文件与查找操作（`mkdir`/`cp`/`mv`/`rm` 加 `find`）（2026-11-06 · 待巩固）
- 🔴 `find` 报错时 `'*.conf'` 被当成路径（起点），不是通配符：`-maxdepth 1` 后已进入表达式，不以 `-` 开头的参数会触发 `paths must precede expression`（2026-11-06 · 待巩固）
- 🔴 没写出不加引号时 `find` 实际收到的参数：展开成 `find /srv/app/conf -maxdepth 1 nginx.conf php.conf`，照样报错、计数为 0；通配符匹配的是当前目录，不是 `/srv/app/conf`（2026-11-06 · 待巩固）

## 🃏 相关卡片（6）
- `find` 按名字匹配文件，要用哪个选项？
- 不给 `*.log` 加单引号，shell 会先做什么？
- `find` 按名字查找为什么要写 `-name '*.conf'`，单引号起什么作用？
- `find /srv/app/conf -maxdepth 1 '*.conf'` 为什么报 `paths must precede expression`？
- 不加引号的 `*.conf` 展开后，`find` 实际收到哪些参数？
- 为什么 find /var/log -name '*.log' | rm 不能删除找到的日志文件，而必须改成 find /var/log -name '*.lo

## ❓ 相关提问（1）
- [[学习/linux运维/问答/find ~ practice 03 site -type 20261114-203318|find ~ practice 03 site -type …]]
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
