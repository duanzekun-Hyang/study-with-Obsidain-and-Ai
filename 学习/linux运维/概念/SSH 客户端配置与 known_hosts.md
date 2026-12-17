---
type: 概念
generated_index: true
project: "linux运维"
unit: "05"
aliases:
  - "~/.ssh/config"
  - "known_hosts"
  - "主机指纹"
  - "中间人"
  - "ProxyJump"
definition: "`~/.ssh/config` 统一管理主机别名/端口/私钥；`known_hosts` 记录首次连接确认的服务器公钥指纹，用于防范中间人劫持。"
chapters:
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
chapter_count: 1
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 1
last_wrong: 2026-12-11
mastery: "待巩固"
---
# SSH 客户端配置与 known_hosts

> [!abstract] 一句话定义
> `~/.ssh/config` 统一管理主机别名/端口/私钥；`known_hosts` 记录首次连接确认的服务器公钥指纹，用于防范中间人劫持。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/05-SSH登录与密钥#4.2 门牌记录：known_hosts|05 · 4.2 门牌记录：known_hosts]]（提到 12 次）

## ❌ 错题与半对题（1）
> [!warning]- 05 读后 第4题 ⚠️ · 把握 2/5（2026-12-11）
> 记录页：[[学习/linux运维/题目/05-SSH登录与密钥 读后 20261211-1419 第4题|05 读后 第4题]]
> ![[学习/linux运维/测验/05-SSH登录与密钥 读后 20261211-1419#第 4 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 `~/.ssh/config` 加 `IdentitiesOnly yes` 可防止挨个尝试所有密钥触发 `MaxAuthTries` 被拒，排查最终解析结果用不建连的 `ssh -G <别名>`（2026-12-11 · 待巩固）

## 🃏 相关卡片（1）
- 在 ~/.ssh/config 里配置 IdentitiesOnly yes 是为了防止什么问题？

## ❓ 相关提问（1）
- [[学习/linux运维/问答/生活类比。 你手里有一本通讯录，门卫室有一本值班手册。你改自 20261210-212922|生活类比。 你手里有一本通讯录，门卫室有一本值班手册。你改自…]]
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
