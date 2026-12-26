---
type: 概念
generated_index: true
project: "linux运维"
unit: "15"
aliases:
  - "journalctl"
  - "journald"
  - "--since"
  - "--vacuum-size"
  - "--no-pager"
definition: "集中按单元 `-u`、时间 `--since`、级别 `-p` 精准检索日志，用 `SystemMaxUse` / `--vacuum-size` 防止磁盘被日志打爆。"
chapters:
  - "[[学习/linux运维/章节/15-journalctl与logrotate]]"
  - "[[学习/linux运维/章节/04-用户组与sudo]]"
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
  - "[[学习/linux运维/章节/14-systemd服务管理]]"
  - "[[学习/linux运维/章节/29-分层排障方法]]"
  - "[[学习/linux运维/章节/32-综合实战P04盲排障]]"
chapter_count: 6
question_count: 2
wrong_count: 2
high_conf_wrong: 0
weak_open: 1
card_count: 1
qa_count: 0
last_wrong: 2026-12-26
mastery: "待巩固"
---
# journalctl 日志检索与容量防爆

> [!abstract] 一句话定义
> 集中按单元 `-u`、时间 `--since`、级别 `-p` 精准检索日志，用 `SystemMaxUse` / `--vacuum-size` 防止磁盘被日志打爆。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（6）
- 🎯 **主讲**：[[学习/linux运维/章节/15-journalctl与logrotate#一、journalctl：统一按服务、时间与严重级别精准捞日志|15 · 一、journalctl：统一按服务、时间与严重级别…]]（未学）（提到 22 次）
- 🔗 也涉及：[[学习/linux运维/章节/04-用户组与sudo#一、先看一个完整例子：给新同事开一个「只能看、不能改」的账号|04 · 一、先看一个完整例子：给新同事开一个「只能看、不能改…]]（提到 10 次）
- 🔗 也涉及：[[学习/linux运维/章节/05-SSH登录与密钥#排障与扩展附录|05 · 排障与扩展附录]]（提到 5 次）
- 🔗 也涉及：[[学习/linux运维/章节/14-systemd服务管理#零、前置全景：Linux 启动链、GRUB 2 与 systemd Target（3 分钟看懂 PID 1 从哪来）|14 · 零、前置全景：Linux 启动链、GRUB 2 与 …]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/29-分层排障方法#一、五层排障漏斗与 3 分钟 SLA 止损边界|29 · 一、五层排障漏斗与 3 分钟 SLA 止损边界]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/32-综合实战P04盲排障#实操任务|32 · 实操任务]]（未学）（提到 5 次）

## ❌ 错题与半对题（2）
> [!warning]- 复习 2026-12-26 第2题 ⚠️ · 把握 5/5（2026-12-26）
> 记录页：[[学习/linux运维/题目/复习 20261225-2234 第2题|复习 2026-12-26 第2题]]
> ![[学习/linux运维/测验/复习 20261225-2234#第 2 题]]

> [!warning]- 04 读后 第5题 ⚠️ · 把握 4/5（2026-12-10）
> 记录页：[[学习/linux运维/题目/04-用户组与sudo 读后 20261210-1012 第5题|04 读后 第5题]]
> ![[学习/linux运维/测验/04-用户组与sudo 读后 20261210-1012#第 5 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 1）
- 🔴 sudoers 命令位要写绝对路径，并补齐实际会用到的参数（如 `--no-pager`），参数序列要与执行时一致（2026-12-10 · 待巩固）

## 🃏 相关卡片（1）
- sudoers 里授权 `systemctl status nginx --no-pager` 时规则怎么写？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
