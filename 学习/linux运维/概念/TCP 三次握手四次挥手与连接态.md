---
type: 概念
generated_index: true
project: "linux运维"
unit: "18"
aliases:
  - "三次握手"
  - "四次挥手"
  - "TIME_WAIT"
  - "CLOSE_WAIT"
  - "2MSL"
definition: "`TIME_WAIT` 是主动关闭方的正常保护（靠 `keepalive` 复用缓解）；`CLOSE_WAIT` 是被动方代码漏 `close()` 的严重泄露。"
chapters:
  - "[[学习/linux运维/章节/18-网络基础IP路由与端口]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# TCP 三次握手四次挥手与连接态

> [!abstract] 一句话定义
> `TIME_WAIT` 是主动关闭方的正常保护（靠 `keepalive` 复用缓解）；`CLOSE_WAIT` 是被动方代码漏 `close()` 的严重泄露。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/18-网络基础IP路由与端口#二、TCP 三次握手、四次挥手与 TIME_WAIT vs CLOSE_WAIT|18 · 二、TCP 三次握手、四次挥手与 TIME_WAIT…]]（未学）（提到 18 次）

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
