---
type: 概念
generated_index: true
project: "linux运维"
unit: "16"
aliases:
  - "systemd.timer"
  - "OnCalendar"
  - "Persistent=true"
  - "systemd-analyze calendar"
definition: "配合 `Persistent=true` 关机错过周期开机自动补跑一次，且天然防重入、日志归 `journalctl`；上线前用 `systemd-analyze calendar` 校验。"
chapters:
  - "[[学习/linux运维/章节/16-cron与systemd-timer]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# systemd.timer 定时调度与补跑

> [!abstract] 一句话定义
> 配合 `Persistent=true` 关机错过周期开机自动补跑一次，且天然防重入、日志归 `journalctl`；上线前用 `systemd-analyze calendar` 校验。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/16-cron与systemd-timer#二、现代替代品：systemd.timer 与 systemd-analyze calendar 校验|16 · 二、现代替代品：systemd.timer 与 sy…]]（未学）（提到 20 次）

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
