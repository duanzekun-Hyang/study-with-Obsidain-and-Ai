---
type: 概念
generated_index: true
project: "linux运维"
unit: "15"
aliases:
  - "logrotate"
  - "postrotate"
  - "copytruncate"
  - "delaycompress"
  - "logrotate -d"
definition: "`create + postrotate` 换新 inode 零丢日志（首选）；`copytruncate` 保旧 inode 兜底老程序但有极微小丢日志窗；上线前必跑 `-d` 干跑。"
chapters:
  - "[[学习/linux运维/章节/15-journalctl与logrotate]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# logrotate 轮转策略（create vs copytruncate）

> [!abstract] 一句话定义
> `create + postrotate` 换新 inode 零丢日志（首选）；`copytruncate` 保旧 inode 兜底老程序但有极微小丢日志窗；上线前必跑 `-d` 干跑。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/15-journalctl与logrotate#实操任务|15 · 实操任务]]（未学）（提到 56 次）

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
