---
type: 概念
generated_index: true
project: "linux运维"
unit: "18"
aliases:
  - "CIDR"
  - "子网掩码"
  - "默认网关"
  - "ARP"
  - "ip -br addr"
  - "ip route"
definition: "同网段走二层 ARP/MAC 直投，跨网段扔给默认网关按最长前缀匹配转发；云主机私网 IP 经 1:1 NAT 映射公网。"
chapters:
  - "[[学习/linux运维/章节/18-网络基础IP路由与端口]]"
  - "[[学习/linux运维/章节/29-分层排障方法]]"
chapter_count: 2
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# IP 路由、CIDR 与默认网关

> [!abstract] 一句话定义
> 同网段走二层 ARP/MAC 直投，跨网段扔给默认网关按最长前缀匹配转发；云主机私网 IP 经 1:1 NAT 映射公网。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/18-网络基础IP路由与端口#一、同网段交换 vs 跨网段路由与本机 ip 基线|18 · 一、同网段交换 vs 跨网段路由与本机 ip 基线]]（未学）（提到 18 次）
- 🔗 也涉及：[[学习/linux运维/章节/29-分层排障方法#实操任务|29 · 实操任务]]（未学）（提到 3 次）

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
