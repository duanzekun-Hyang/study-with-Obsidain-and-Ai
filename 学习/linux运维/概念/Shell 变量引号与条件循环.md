---
type: 概念
generated_index: true
project: "linux运维"
unit: "12"
aliases:
  - "双引号变量"
  - "[[ ]]"
  - "(( ))"
  - "for 循环"
definition: "赋值等号无空格、引用必加双引号；字符串/文件判断用 `[[ ]]`，整数大小比较用 `(( ))` 防 `>` 被当重定向。"
chapters:
  - "[[学习/linux运维/章节/12-Shell变量条件与循环]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 0
mastery: "待巩固"
---
# Shell 变量引号与条件循环

> [!abstract] 一句话定义
> 赋值等号无空格、引用必加双引号；字符串/文件判断用 `[[ ]]`，整数大小比较用 `(( ))` 防 `>` 被当重定向。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/12-Shell变量条件与循环#一、脚本本质与 Shebang 首行铁律（!/usr/bin/env bash）|12 · 一、脚本本质与 Shebang 首行铁律（!/usr…]]（提到 3 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 Bash 中未加双引号的 `$VAR` 会被 Shell 按空格分词拆成多个参数，而 `[ ]` 里的 `>` 会被解释成输出重定向而非大于号，整数比较应使用 `(( ))`（2026-12-23 · 待巩固）

## 🃏 相关卡片（1）
- Ubuntu 上写 Bash 脚本为什么首行要用 `#!/usr/bin/env bash` 而不能随便写 `#!/bin/sh`？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
