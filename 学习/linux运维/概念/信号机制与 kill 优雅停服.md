---
type: 概念
generated_index: true
project: "linux运维"
unit: "08"
aliases:
  - "kill"
  - "信号"
  - "SIGTERM"
  - "SIGKILL"
  - "SIGHUP"
  - "kill -15"
  - "kill -9"
definition: "停服首选 `SIGTERM(15)` 让进程清理句柄与落盘后再退出；仅在进程彻底卡死时才用无法捕获的 `SIGKILL(9)`，而 D 状态进程连 `-9` 也无法立即杀死。"
chapters:
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
  - "[[学习/linux运维/章节/14-systemd服务管理]]"
  - "[[学习/linux运维/章节/15-journalctl与logrotate]]"
  - "[[学习/linux运维/章节/27-容器资源与日志排查]]"
  - "[[学习/linux运维/章节/30-常见故障演练]]"
  - "[[学习/linux运维/章节/32-综合实战P04盲排障]]"
chapter_count: 6
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# 信号机制与 kill 优雅停服

> [!abstract] 一句话定义
> 停服首选 `SIGTERM(15)` 让进程清理句柄与落盘后再退出；仅在进程彻底卡死时才用无法捕获的 `SIGKILL(9)`，而 D 状态进程连 `-9` 也无法立即杀死。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（6）
- 🎯 **主讲**：[[学习/linux运维/章节/08-进程资源与信号#三、进程五态、信号机制与 kill -9 的两大免疫死角|08 · 三、进程五态、信号机制与 kill -9 的两大免疫…]]（提到 47 次）
- 🔗 也涉及：[[学习/linux运维/章节/14-systemd服务管理#二、三层配置优先级、Drop-in 覆写、limits.conf 失效真相与 SIGHUP 陷阱|14 · 二、三层配置优先级、Drop-in 覆写、limit…]]（未学）（提到 8 次）
- 🔗 也涉及：[[学习/linux运维/章节/15-journalctl与logrotate#二、inode 与 logrotate 双策略上下分步拆解（核心必考）|15 · 二、inode 与 logrotate 双策略上下分…]]（未学）（提到 4 次）
- 🔗 也涉及：[[学习/linux运维/章节/27-容器资源与日志排查#排障与扩展附录|27 · 排障与扩展附录]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/30-常见故障演练#实操任务|30 · 实操任务]]（未学）（提到 10 次）
- 🔗 也涉及：[[学习/linux运维/章节/32-综合实战P04盲排障#实操任务|32 · 实操任务]]（未学）（提到 8 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 0 / 共 0）
- 暂无

## 🃏 相关卡片（0）
- 暂无（可在章节里划线 →「🃏 提炼成卡片」）

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
