---
type: 概念
generated_index: true
project: "linux运维"
unit: "09"
aliases:
  - "dnf"
  - "yum"
  - "rpm"
  - "rpm -qf"
  - "yum.repos.d"
  - "RHEL"
  - "Rocky"
definition: "Debian/Ubuntu 与 RHEL/Rocky 对应关系：`apt install` ↔ `dnf install`、`dpkg -S` ↔ `rpm -qf`、`/etc/apt/sources.list.d/` ↔ `/etc/yum.repos.d/*.repo`。"
chapters:
  - "[[学习/linux运维/章节/09-软件包与软件源]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 1
qa_count: 0
mastery: "未考"
---
# 跨发行版包管理映射（apt-dpkg 与 dnf-rpm）

> [!abstract] 一句话定义
> Debian/Ubuntu 与 RHEL/Rocky 对应关系：`apt install` ↔ `dnf install`、`dpkg -S` ↔ `rpm -qf`、`/etc/apt/sources.list.d/` ↔ `/etc/yum.repos.d/*.repo`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/09-软件包与软件源#跨发行版迁移：先分清安装器与本地包数据库|09 · 跨发行版迁移：先分清安装器与本地包数据库]]（提到 39 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 0 / 共 0）
- 暂无

## 🃏 相关卡片（1）
- 如何反查 `/usr/bin/ss` 属于哪个安装包（分别写出 Ubuntu 与 RHEL 系命令）？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
