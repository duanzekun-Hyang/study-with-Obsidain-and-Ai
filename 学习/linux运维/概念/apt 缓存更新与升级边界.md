---
type: 概念
generated_index: true
project: "linux运维"
unit: "09"
aliases:
  - "apt update"
  - "apt upgrade"
  - "apt-cache policy"
  - "索引缓存"
  - "候选版本"
definition: "`apt update` 仅刷新本地软件源索引清单、不改动线上已装软件；`apt-cache policy` 查版本与来源仓库；生产环境严禁盲目自动 `apt upgrade -y`。"
chapters:
  - "[[学习/linux运维/章节/09-软件包与软件源]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 0
mastery: "待巩固"
---
# apt 缓存更新与升级边界

> [!abstract] 一句话定义
> `apt update` 仅刷新本地软件源索引清单、不改动线上已装软件；`apt-cache policy` 查版本与来源仓库；生产环境严禁盲目自动 `apt upgrade -y`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/09-软件包与软件源#一、两层包管理架构：dpkg（拆箱工）vs apt（联网供应链总管）|09 · 一、两层包管理架构：dpkg（拆箱工）vs apt（…]]（提到 12 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 `apt install` 报 `404 Not Found` 说明网络连通但本地软件源索引缓存过期、旧包已下架；`apt update` 仅刷新本地包目录清单，不下载安装也不会改动或重启已运行服务（2026-12-19 · 待巩固）

## 🃏 相关卡片（1）
- apt install 报 404 Not Found 为什么先跑 apt update，这会重启正在运行的 nginx 吗？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
