---
type: 概念
generated_index: true
project: "linux运维"
unit: "03"
aliases:
  - "stat"
  - "inode"
  - "索引节点"
  - "硬链接"
  - "软链接"
  - "符号链接"
  - "ln -s"
definition: "文件元数据（权限、大小、时间戳、数据块指针）存在 inode 中，文件名只是目录项到 inode 的映射；硬链接共享同一 inode，软链接是指向路径的独立文件。"
chapters:
  - "[[学习/linux运维/章节/03-文件权限与umask]]"
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
  - "[[学习/linux运维/章节/07-磁盘分区与挂载]]"
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
  - "[[学习/linux运维/章节/11-综合实战服务器体检手工版]]"
  - "[[学习/linux运维/章节/15-journalctl与logrotate]]"
  - "[[学习/linux运维/章节/27-容器资源与日志排查]]"
  - "[[学习/linux运维/章节/29-分层排障方法]]"
chapter_count: 8
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 3
card_count: 1
qa_count: 3
last_wrong: 2026-12-02
mastery: "待巩固"
---
# stat 与 inode 元数据

> [!abstract] 一句话定义
> 文件元数据（权限、大小、时间戳、数据块指针）存在 inode 中，文件名只是目录项到 inode 的映射；硬链接共享同一 inode，软链接是指向路径的独立文件。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（8）
- 🎯 **主讲**：[[学习/linux运维/章节/03-文件权限与umask#实操任务|03 · 实操任务]]（提到 31 次）
- 🔗 也涉及：[[学习/linux运维/章节/05-SSH登录与密钥#实操任务|05 · 实操任务]]（提到 4 次）
- 🔗 也涉及：[[学习/linux运维/章节/07-磁盘分区与挂载#二、容量排查双刃剑：df、du 与 inode 耗尽|07 · 二、容量排查双刃剑：df、du 与 inode 耗尽]]（提到 16 次）
- 🔗 也涉及：[[学习/linux运维/章节/08-进程资源与信号#三、进程五态、信号机制与 kill -9 的两大免疫死角|08 · 三、进程五态、信号机制与 kill -9 的两大免疫…]]（提到 11 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#一、新接手服务器「5 分钟手工体检 SOP」框架|11 · 一、新接手服务器「5 分钟手工体检 SOP」框架]]（未学）（提到 7 次）
- 🔗 也涉及：[[学习/linux运维/章节/15-journalctl与logrotate#二、inode 与 logrotate 双策略上下分步拆解（核心必考）|15 · 二、inode 与 logrotate 双策略上下分…]]（未学）（提到 15 次）
- 🔗 也涉及：[[学习/linux运维/章节/27-容器资源与日志排查#实操任务|27 · 实操任务]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/29-分层排障方法#实操任务|29 · 实操任务]]（未学）（提到 4 次）

## ❌ 错题与半对题（1）
> [!warning]- 03 读后 第2题 ⚠️ · 把握 3/5（2026-12-02）
> 记录页：[[学习/linux运维/题目/03-文件权限与umask 读后 20261202-1325 第2题|03 读后 第2题]]
> ![[学习/linux运维/测验/03-文件权限与umask 读后 20261202-1325#第 2 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 3 / 共 3）
- 🔴 `stat` 的 `%a` 是八进制权限、`%i` 是 inode 号；`namei` 只逐级列路径权限，不输出 inode（2026-12-02 · 待巩固）
- 🔴 [L07-任务1] 第 07 课实操任务1未通过（disk-inventory.txt 完整记录了磁盘、容量、inode、Swap 与目录用量）：以下字段缺失或仍保留了尖括号占位符： RootDevice RootFS RootUsePct RootInodeUsePct HasDataDisk SwapType SwapSize PracticeTopDir。（2026-12-16 · 待巩固）
- 🔴 磁盘有剩余容量却报 `No space left on device` 多为 inode 耗尽（用 `df -hi` 确认）；而 `df` 爆满但 `du` 远小于已用空间，多因已删除的大文件仍被进程占用句柄（内核 `i_count` 未归零），须重启对应进程释放数据块（2026-12-16 · 待巩固）

## 🃏 相关卡片（1）
- `stat` 的 `%a` 和 `%i` 分别输出什么？

## ❓ 相关提问（3）
- [[学习/linux运维/问答/stat -c ' a U G n' ~ practice 20261114-204418|stat -c ' a U G n' ~ practice …]]
- [[学习/linux运维/问答/stat -c ' a U G n' 文件 20261130-111145|stat -c ' a U G n' 文件 20261130…]]
- [[学习/linux运维/问答/没有 chmod ，改权限就得自己写程序去改磁盘上的 ino 20261130-172738|没有 chmod ，改权限就得自己写程序去改磁盘上的 ino…]]
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
