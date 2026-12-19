---
type: 概念
generated_index: true
project: "linux运维"
unit: "07"
aliases:
  - "disk-audit"
  - "df -P"
  - "巡检脚本"
  - "set -euo"
  - "防折行"
definition: "编写运维巡检脚本时，用 `df -P`（POSIX 格式）防止长设备名折行导致 `awk` 取错列，并用清晰的退出码与结构化 `KEY=VALUE` 便于自动化验收。"
chapters:
  - "[[学习/linux运维/章节/07-磁盘分区与挂载]]"
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
  - "[[学习/linux运维/章节/12-Shell变量条件与循环]]"
  - "[[学习/linux运维/章节/13-函数参数与退出码]]"
chapter_count: 4
question_count: 2
wrong_count: 2
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 0
last_wrong: 2026-12-19
mastery: "待巩固"
---
# Shell 巡检脚本与防折行

> [!abstract] 一句话定义
> 编写运维巡检脚本时，用 `df -P`（POSIX 格式）防止长设备名折行导致 `awk` 取错列，并用清晰的退出码与结构化 `KEY=VALUE` 便于自动化验收。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（4）
- 🎯 **主讲**：[[学习/linux运维/章节/07-磁盘分区与挂载#实操任务|07 · 实操任务]]（提到 29 次）
- 🔗 也涉及：[[学习/linux运维/章节/08-进程资源与信号|08 · 进程资源与信号]]（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/12-Shell变量条件与循环#实操任务|12 · 实操任务]]（未学）（提到 4 次）
- 🔗 也涉及：[[学习/linux运维/章节/13-函数参数与退出码#一、防御性 Bash 三大核心机制：set -u、set -o pipefail 与慎用 set -e|13 · 一、防御性 Bash 三大核心机制：set -u、s…]]（未学）（提到 4 次）

## ❌ 错题与半对题（2）
> [!warning]- 09 读后 第4题 ⚠️ · 把握 3/5（2026-12-19）
> 记录页：[[学习/linux运维/题目/09-软件包与软件源 读后 20261219-1316 第4题|09 读后 第4题]]
> ![[学习/linux运维/测验/09-软件包与软件源 读后 20261219-1316#第 4 题]]

> [!warning]- 复习 2026-12-09 第4题 ⚠️ · 把握 3/5（2026-12-09）
> 记录页：[[学习/linux运维/题目/复习 20261204-1132 第4题|复习 2026-12-09 第4题]]
> ![[学习/linux运维/测验/复习 20261204-1132#第 4 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 [L07-任务3] 第 07 课实操任务3未通过（项目脚本 disk-audit.sh 已补全可执行且 disk-audit.out 巡检输出完整）：脚本里仍有未完成的 TODO 标记，请补全并删除 TODO 注释； disk-audit.out 缺少有效的 ROOT_DISK_USE=数字%； disk-audit.out 缺少有效的 ROOT_INODE_USE=数字%； disk-audit.out 缺少 SWAP_ACTIVE=yes； disk-audit.out 缺少 FSTAB_VERIFY=PASS； disk-audit.out 缺少「检查结束」汇总行；（2026-12-16 · 待巩固）

## 🃏 相关卡片（1）
- 在 Shell 巡检脚本里，为何用 `df -P /` 而不是 `df -h /` 配合 `awk` 提取根分区使用率？怎么写才能拿到纯数字？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
