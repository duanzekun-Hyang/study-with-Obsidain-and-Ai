---
type: 概念
generated_index: true
project: "linux运维"
unit: "09"
aliases:
  - "dpkg -S"
  - "dpkg -L"
  - "dpkg-query"
  - "归属包"
  - "iproute2"
definition: "用 `dpkg -S <绝对路径>` 反查某个命令/文件属于哪个软件包，用 `dpkg -L <包>` 列出该包释放的全部文件，用 `dpkg-query` 批量盘点已装版本。"
chapters:
  - "[[学习/linux运维/章节/09-软件包与软件源]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 1
mastery: "待巩固"
---
# dpkg 归属反查与包清单

> [!abstract] 一句话定义
> 用 `dpkg -S <绝对路径>` 反查某个命令/文件属于哪个软件包，用 `dpkg -L <包>` 列出该包释放的全部文件，用 `dpkg-query` 批量盘点已装版本。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/09-软件包与软件源#实操任务|09 · 实操任务]]（提到 24 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 2）
- 🟢 [L09-任务1] 第 09 课实操任务1未通过（deb822 软件源与核心包盘点准确）：缺失或未填 SourceFile; 缺失或未填 SourceFormat; 缺失或未填 SuiteCodename; 缺失或未填 PrimaryURI; 缺失或未填 SsOwnerPkg; 缺失或未填 RhelEquivalentCmd; 缺失或未填 WhySignedBy; SourceFormat 应为 deb822; SsOwnerPkg 应为 iproute2;（2026-12-19 · 复验通过（交付））
- 🔴 Bash 在双引号内仍会展开 `$` 变量（如 `${Package}`），只有单引号是强引用；当参数模板需原样交给 `dpkg-query` 等工具自己解析时，外层必须用单引号（2026-12-19 · 待巩固）

## 🃏 相关卡片（1）
- 为什么 dpkg-query -W -f='${Package}=${Version}\n' 的格式模板外层必须用单引号而非双引号？

## ❓ 相关提问（1）
- [[学习/linux运维/问答/09-dpkg-query -W -f=' {Package}= 20261219-102149|09-dpkg-query -W -f=' {Package…]]
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
