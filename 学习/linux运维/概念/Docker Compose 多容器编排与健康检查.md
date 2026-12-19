---
type: 概念
generated_index: true
project: "linux运维"
unit: "25"
aliases:
  - "Compose"
  - "docker compose"
  - "depends_on"
  - "healthcheck"
  - "持久化卷"
  - "named volume"
definition: "用声明式 YAML 编排多服务网络与命名卷；配合 `healthcheck` + `condition: service_healthy` 确保数据库真正就绪后再启应用。"
chapters:
  - "[[学习/linux运维/章节/25-DockerCompose编排]]"
  - "[[学习/linux运维/章节/24-Docker回顾]]"
  - "[[学习/linux运维/章节/28-综合实战P03Compose应用部署]]"
chapter_count: 3
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
last_wrong: 2026-12-16
mastery: "待巩固"
---
# Docker Compose 多容器编排与健康检查

> [!abstract] 一句话定义
> 用声明式 YAML 编排多服务网络与命名卷；配合 `healthcheck` + `condition: service_healthy` 确保数据库真正就绪后再启应用。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（3）
- 🎯 **主讲**：[[学习/linux运维/章节/25-DockerCompose编排#实操任务|25 · 实操任务]]（未学）（提到 45 次）
- 🔗 也涉及：[[学习/linux运维/章节/24-Docker回顾|24 · Docker回顾]]（未学）（提到 6 次）
- 🔗 也涉及：[[学习/linux运维/章节/28-综合实战P03Compose应用部署#实操任务|28 · 实操任务]]（未学）（提到 33 次）

## ❌ 错题与半对题（1）
> [!warning]- 07 读后 第5题 ⚠️ · 把握 5/5（2026-12-16）
> 记录页：[[学习/linux运维/题目/07-磁盘分区与挂载 读后 20261216-2209 第5题|07 读后 第5题]]
> ![[学习/linux运维/测验/07-磁盘分区与挂载 读后 20261216-2209#第 5 题]]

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
