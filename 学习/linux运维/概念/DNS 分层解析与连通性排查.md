---
type: 概念
generated_index: true
project: "linux运维"
unit: "19"
aliases:
  - "DNS"
  - "dig"
  - "nslookup"
  - "/etc/hosts"
  - "nsswitch.conf"
  - "traceroute"
definition: "按 `hosts → DNS` 顺序解析；先用 `dig` 定位域名解析，再分层查连通性与端口，不盲信被禁的 `ping`。"
chapters:
  - "[[学习/linux运维/章节/19-DNS与连通性排查]]"
  - "[[学习/linux运维/章节/03-文件权限与umask]]"
chapter_count: 2
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# DNS 分层解析与连通性排查

> [!abstract] 一句话定义
> 按 `hosts → DNS` 顺序解析；先用 `dig` 定位域名解析，再分层查连通性与端口，不盲信被禁的 `ping`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/19-DNS与连通性排查#一、DNS 解析顺序与 dig / nslookup|19 · 一、DNS 解析顺序与 dig / nslookup]]（未学）（提到 33 次）
- 🔗 也涉及：[[学习/linux运维/章节/03-文件权限与umask#实操任务|03 · 实操任务]]（提到 3 次）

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
