---
type: 概念
generated_index: true
project: "linux运维"
unit: "08"
aliases:
  - "磁盘 I/O 追凶（vmstat-iostat-iotop）"
  - "vmstat"
  - "iostat"
  - "iotop"
  - "%wa"
  - "%util"
  - "await"
  - "si/so"
definition: "`top` 发现 `%wa` 高后按三板斧下钻：`vmstat` 看 `b` 列与 `si/so` 换页，`iostat -xz` 锁定高 `%util`/`await` 慢盘，`iotop -bot` 揪出狂写进程 PID。"
chapters:
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# 磁盘 I O 追凶（vmstat-iostat-iotop）

> [!abstract] 一句话定义
> `top` 发现 `%wa` 高后按三板斧下钻：`vmstat` 看 `b` 列与 `si/so` 换页，`iostat -xz` 锁定高 `%util`/`await` 慢盘，`iotop -bot` 揪出狂写进程 PID。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/08-进程资源与信号#二、读懂 top 五行摘要与 load average 四维定界（面试重灾区）|08 · 二、读懂 top 五行摘要与 load averag…]]（提到 34 次）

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
