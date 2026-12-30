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
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 1
card_count: 2
qa_count: 0
last_wrong: 2026-12-19
mastery: "待巩固"
---
# 软件源与 deb822-Signed-By 安全隔离

> [!abstract] 一句话定义
> 现代 Ubuntu（APT 3.1）废除全局 `apt-key`，改用 `/etc/apt/sources.list.d/*.sources`（`deb822` 格式）并通过 `Signed-By:` 将每个仓库与独立 GPG 公钥环绑定，防供应链污染。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/09-软件包与软件源#二、Ubuntu 26.04（APT 3.1）核心变革：读懂 deb822 与 Signed-By 安全隔离|09 · 二、Ubuntu 26.04（APT 3.1）核心变…]]（提到 55 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#实操任务|11 · 实操任务]]（提到 9 次）

## ❌ 错题与半对题（1）
> [!failure]- 09 读后 第2题 ❌ · 把握 3/5（2026-12-19）
> 记录页：[[学习/linux运维/题目/09-软件包与软件源 读后 20261219-1316 第2题|09 读后 第2题]]
> ![[学习/linux运维/测验/09-软件包与软件源 读后 20261219-1316#第 2 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 2）
- 🟢 [L09-任务1] 第 09 课实操任务1未通过（deb822 软件源与核心包盘点准确）：缺失或未填 SourceFile; 缺失或未填 SourceFormat; 缺失或未填 SuiteCodename; 缺失或未填 PrimaryURI; 缺失或未填 SsOwnerPkg; 缺失或未填 RhelEquivalentCmd; 缺失或未填 WhySignedBy; SourceFormat 应为 deb822; SsOwnerPkg 应为 iproute2;（2026-12-19 · 复验通过（交付））
- 🔴 deb822 格式中 `URIs:` 填软件源地址、`Signed-By:` 绑定专属 GPG 公钥；`Signed-By:` 通过逐源公钥隔离取代全局信任的 `apt-key`，防止单一源私钥泄露危及全系统（2026-12-19 · 待巩固）

## 🃏 相关卡片（2）
- Ubuntu 26.04（APT 3.1）为什么废除 `apt-key` 改用 `deb822` 格式里的 `Signed-By`？
- Ubuntu deb822 软件源格式中 URIs: 与 Signed-By: 分别填什么，Signed-By: 解决了 apt-key 的什么隐患？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
