---
type: 概念
generated_index: true
project: "linux运维"
unit: "09"
aliases:
  - "deb822"
  - "ubuntu.sources"
  - "sources.list"
  - "Signed-By"
  - "apt-key"
  - "GPG"
  - "URIs"
  - "Suites"
definition: "现代 Ubuntu（APT 3.1）废除全局 `apt-key`，改用 `/etc/apt/sources.list.d/*.sources`（`deb822` 格式）并通过 `Signed-By:` 将每个仓库与独立 GPG 公钥环绑定，防供应链污染。"
chapters:
  - "[[学习/linux运维/章节/09-软件包与软件源]]"
  - "[[学习/linux运维/章节/11-综合实战服务器体检手工版]]"
chapter_count: 2
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# 软件源与 deb822-Signed-By 安全隔离

> [!abstract] 一句话定义
> 现代 Ubuntu（APT 3.1）废除全局 `apt-key`，改用 `/etc/apt/sources.list.d/*.sources`（`deb822` 格式）并通过 `Signed-By:` 将每个仓库与独立 GPG 公钥环绑定，防供应链污染。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/09-软件包与软件源#二、Ubuntu 26.04（APT 3.1）核心变革：读懂 deb822 与 Signed-By 安全隔离|09 · 二、Ubuntu 26.04（APT 3.1）核心变…]]（提到 56 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#实操任务|11 · 实操任务]]（未学）（提到 9 次）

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
