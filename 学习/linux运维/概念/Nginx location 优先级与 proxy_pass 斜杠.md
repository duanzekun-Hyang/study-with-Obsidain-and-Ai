---
type: 概念
generated_index: true
project: "linux运维"
unit: "20"
aliases:
  - "location"
  - "proxy_pass"
  - "upstream keepalive"
  - "502"
  - "504"
  - "ln -sfn"
definition: "`=` 精确 > `^~` 前缀 > 正则 > 普通前缀；`proxy_pass` 端口后带 `/` 会剥离匹配前缀；`keepalive` 必配 HTTP/1.1 与空 `Connection`。"
chapters:
  - "[[学习/linux运维/章节/20-Nginx站点与反向代理]]"
  - "[[学习/linux运维/章节/23-综合实战P02Web站点HTTPS上线]]"
  - "[[学习/linux运维/章节/28-综合实战P03Compose应用部署]]"
chapter_count: 3
question_count: 2
wrong_count: 2
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
last_wrong: 2026-12-27
mastery: "待巩固"
---
# Nginx location 优先级与 proxy_pass 斜杠

> [!abstract] 一句话定义
> `=` 精确 > `^~` 前缀 > 正则 > 普通前缀；`proxy_pass` 端口后带 `/` 会剥离匹配前缀；`keepalive` 必配 HTTP/1.1 与空 `Connection`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（3）
- 🎯 **主讲**：[[学习/linux运维/章节/20-Nginx站点与反向代理#一、Nginx 高并发架构、location 四级优先级与 proxy_pass 斜杠铁律|20 · 一、Nginx 高并发架构、location 四级优…]]（未学）（提到 34 次）
- 🔗 也涉及：[[学习/linux运维/章节/23-综合实战P02Web站点HTTPS上线#实操任务|23 · 实操任务]]（未学）（提到 6 次）
- 🔗 也涉及：[[学习/linux运维/章节/28-综合实战P03Compose应用部署#实操任务|28 · 实操任务]]（未学）（提到 4 次）

## ❌ 错题与半对题（2）
> [!warning]- 复习 2026-12-27 第5题 ⚠️ · 把握 4/5（2026-12-27）
> 记录页：[[学习/linux运维/题目/知识点巩固 20261226-1644 第5题|复习 2026-12-27 第5题]]
> ![[学习/linux运维/测验/知识点巩固 20261226-1644#第 5 题]]

> [!warning]- 复习 2026-12-23 第1题 ⚠️ · 把握 4/5（2026-12-23）
> 记录页：[[学习/linux运维/题目/复习 20261223-1524 第1题|复习 2026-12-23 第1题]]
> ![[学习/linux运维/测验/复习 20261223-1524#第 1 题]]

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
