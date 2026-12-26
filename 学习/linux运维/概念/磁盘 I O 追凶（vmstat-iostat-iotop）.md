---
type: 概念
generated_index: true
project: "linux运维"
unit: "08"
aliases:
  - "磁盘 I/O 追凶（vmstat-iostat-iotop）"
  - "vmstat"
  - "iostat"
  - "iotop"
  - "%wa"
  - "%util"
  - "await"
  - "si/so"
definition: "`top` 发现 `%wa` 高后按三板斧下钻：`vmstat` 看 `b` 列与 `si/so` 换页，`iostat -xz` 锁定高 `%util`/`await` 慢盘，`iotop -bot` 揪出狂写进程 PID。"
chapters:
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
chapter_count: 1
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 2
card_count: 4
qa_count: 0
mastery: "待巩固"
---
# 磁盘 I O 追凶（vmstat-iostat-iotop）

> [!abstract] 一句话定义
> `top` 发现 `%wa` 高后按三板斧下钻：`vmstat` 看 `b` 列与 `si/so` 换页，`iostat -xz` 锁定高 `%util`/`await` 慢盘，`iotop -bot` 揪出狂写进程 PID。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（1）
- 🎯 **主讲**：[[学习/linux运维/章节/08-进程资源与信号#二、读懂 top 五行摘要与 load average 四维定界（面试重灾区）|08 · 二、读懂 top 五行摘要与 load averag…]]（提到 34 次）

## ❌ 错题与半对题（0）
- 暂无错题 🎉

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 2 / 共 2）
- 🔴 Linux 的 `load average` 同时统计等 CPU（`R`）和等不可中断磁盘 I/O（`D`）的进程，高 `%wa` 伴随高负载说明瓶颈在磁盘 I/O；排查须按 `vmstat 1 3`（查阻塞数 `b`）→ `iostat -xz 1 2`（查 `%util`/`await` 定位慢盘）→ `sudo iotop -bot -n 3`（定位读写 PID）依次推进（2026-12-18 · 待巩固）
- 🔴 内存 `available` 充裕时 Load 偏高说明存在大量等 CPU 或等磁盘 I/O 的进程，需分别独立执行 `nproc` 确认 CPU 核数与 `top`（或 `top -bn1`）排查高占用进程，不能将多条命令直接用空格拼接（2026-12-23 · 待巩固）

## 🃏 相关卡片（4）
- 2 核服务器 `top` 显示 Load `2.35`、`%us 12.5%`、`%wa 36.8%`，瓶颈在哪里？
- 服务器 `load average` 远超 CPU 核数但 `%Cpu(s)` 显示仍有大量 `id` 空闲且 `%wa` 很高，如何定位根因？
- `vmstat 1 5` 排查突发高负载时，为什么要忽略第 1 行输出？
- 内存 `available` 充裕时 Load 仍很高的原因，以及查看核数与高占用进程应使用什么命令？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
