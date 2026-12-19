---
type: 概念
generated_index: true
project: "linux运维"
unit: "10"
aliases:
  - "rsync"
  - "-avz"
  - "--delete"
  - "--dry-run"
  - "末尾斜杠"
  - "增量同步"
definition: "`rsync` 仅传输改动字节；源路径末尾带 `/` 同步目录内容，不带 `/` 会连壳拷入；配 `--delete` 前必加 `-n` 空跑预演。"
chapters:
  - "[[学习/linux运维/章节/10-归档备份与同步]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# rsync 增量同步与末尾斜杠铁律

> [!abstract] 一句话定义
> `rsync` 仅传输改动字节；源路径末尾带 `/` 同步目录内容，不带 `/` 会连壳拷入；配 `--delete` 前必加 `-n` 空跑预演。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/10-归档备份与同步#二、增量同步神器 rsync 与最易翻车的末尾斜杠 / 铁律|10 · 二、增量同步神器 rsync 与最易翻车的末尾斜杠 …]]（提到 50 次）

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
