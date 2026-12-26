---
type: 概念
generated_index: true
project: "linux运维"
unit: "16"
aliases:
  - "cron"
  - "crontab"
  - "flock"
  - "flock -n"
  - "排他锁"
  - "防重入"
definition: "`cron` 无防重入保护且关机不补跑；用 `flock -n` 加内核 inode 锁防脚本叠罗汉，严禁末尾 `rm -f` 删除锁文件。"
chapters:
  - "[[学习/linux运维/章节/16-cron与systemd-timer]]"
  - "[[学习/linux运维/章节/12-Shell变量条件与循环]]"
  - "[[学习/linux运维/章节/17-综合实战服务健康检查脚本]]"
  - "[[学习/linux运维/章节/31-面试题与项目表述]]"
chapter_count: 4
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 0
last_wrong: 2026-12-23
mastery: "待巩固"
---
# cron 短板与 flock 内核排他锁

> [!abstract] 一句话定义
> `cron` 无防重入保护且关机不补跑；用 `flock -n` 加内核 inode 锁防脚本叠罗汉，严禁末尾 `rm -f` 删除锁文件。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（4）
- 🎯 **主讲**：[[学习/linux运维/章节/16-cron与systemd-timer#实操任务|16 · 实操任务]]（未学）（提到 75 次）
- 🔗 也涉及：[[学习/linux运维/章节/12-Shell变量条件与循环#三、Shell 启动文件与环境持久化（/etc/profile、~/.bashrc、~/.profile、alias）|12 · 三、Shell 启动文件与环境持久化（/etc/pr…]]（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/17-综合实战服务健康检查脚本#实操任务|17 · 实操任务]]（未学）（提到 26 次）
- 🔗 也涉及：[[学习/linux运维/章节/31-面试题与项目表述#实操任务|31 · 实操任务]]（未学）（提到 5 次）

## ❌ 错题与半对题（1）
> [!warning]- 12 读后 第5题 ⚠️ · 把握 4/5（2026-12-23）
> 记录页：[[学习/linux运维/题目/12-Shell变量条件与循环 读后 20261223-2100 第5题|12 读后 第5题]]
> ![[学习/linux运维/测验/12-Shell变量条件与循环 读后 20261223-2100#第 5 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 非交互式 Shell（脚本与 `cron`）默认不加载 `~/.bashrc` 且不展开 `alias`，运维脚本严禁 `source ~/.bashrc` 或依赖 `alias`，应改用真实命令并在脚本顶部显式声明 `PATH` 或使用绝对路径（2026-12-23 · 待巩固）

## 🃏 相关卡片（1）
- 为什么在交互终端好使的 `alias` 放进脚本或 `cron` 会报 `command not found`，在脚本中 `source ~/.bashrc` 为什么也不可靠？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
