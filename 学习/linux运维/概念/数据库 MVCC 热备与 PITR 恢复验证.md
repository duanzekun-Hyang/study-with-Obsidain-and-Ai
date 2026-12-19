---
type: 概念
generated_index: true
project: "linux运维"
unit: "26"
aliases:
  - "mariadb-dump"
  - "mysqldump"
  - "--single-transaction"
  - "mysqlbinlog"
  - "pg_dump"
  - "pg_restore"
definition: "利用 MVCC 快照不锁表导出；`mariadb-dump` 配 `binlog` 做时间点恢复，`pg_dump -Fc` 配 `pg_restore -j` 并行恢复，必做临时库演练。"
chapters:
  - "[[学习/linux运维/章节/26-数据库容器与备份]]"
  - "[[学习/linux运维/章节/31-面试题与项目表述]]"
chapter_count: 2
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# 数据库 MVCC 热备与 PITR 恢复验证

> [!abstract] 一句话定义
> 利用 MVCC 快照不锁表导出；`mariadb-dump` 配 `binlog` 做时间点恢复，`pg_dump -Fc` 配 `pg_restore -j` 并行恢复，必做临时库演练。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/26-数据库容器与备份#实操任务|26 · 实操任务]]（未学）（提到 19 次）
- 🔗 也涉及：[[学习/linux运维/章节/31-面试题与项目表述#实操任务|31 · 实操任务]]（未学）（提到 3 次）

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
