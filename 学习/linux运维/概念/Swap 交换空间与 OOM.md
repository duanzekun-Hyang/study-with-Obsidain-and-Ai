---
type: 概念
generated_index: true
project: "linux运维"
unit: "07"
aliases:
  - "swap"
  - "swapon"
  - "mkswap"
  - "swapfile"
  - "swappiness"
  - "OOM"
  - "交换空间"
definition: "内存吃紧时内核把冷匿名页换出到磁盘 Swap 作为应急缓冲，延缓 OOM Killer 强杀进程；云盘配置 swapfile 需 `chmod 600` 并写入 fstab。"
chapters:
  - "[[学习/linux运维/章节/07-磁盘分区与挂载]]"
  - "[[学习/linux运维/章节/08-进程资源与信号]]"
  - "[[学习/linux运维/章节/11-综合实战服务器体检手工版]]"
  - "[[学习/linux运维/章节/27-容器资源与日志排查]]"
chapter_count: 4
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 1
card_count: 2
qa_count: 0
last_wrong: 2026-12-16
mastery: "待巩固"
---
# Swap 交换空间与 OOM

> [!abstract] 一句话定义
> 内存吃紧时内核把冷匿名页换出到磁盘 Swap 作为应急缓冲，延缓 OOM Killer 强杀进程；云盘配置 swapfile 需 `chmod 600` 并写入 fstab。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（4）
- 🎯 **主讲**：[[学习/linux运维/章节/07-磁盘分区与挂载#四、Swap 交换空间：小内存云服务器的「应急缓冲区」|07 · 四、Swap 交换空间：小内存云服务器的「应急缓冲区…]]（提到 53 次）
- 🔗 也涉及：[[学习/linux运维/章节/08-进程资源与信号#一、内存哲学：free -h 与 Page Cache（为什么 free 只剩 12Mi 根本不用慌）|08 · 一、内存哲学：free -h 与 Page Cach…]]（提到 19 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#一、新接手服务器「5 分钟手工体检 SOP」框架|11 · 一、新接手服务器「5 分钟手工体检 SOP」框架]]（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/27-容器资源与日志排查#实操任务|27 · 实操任务]]（未学）（提到 5 次）

## ❌ 错题与半对题（1）
> [!warning]- 07 读后 第5题 ⚠️ · 把握 5/5（2026-12-16）
> 记录页：[[学习/linux运维/题目/07-磁盘分区与挂载 读后 20261216-2209 第5题|07 读后 第5题]]
> ![[学习/linux运维/测验/07-磁盘分区与挂载 读后 20261216-2209#第 5 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 1 / 共 2）
- 🟢 [L07-任务1] 第 07 课实操任务1未通过（disk-inventory.txt 完整记录了磁盘、容量、inode、Swap 与目录用量）：以下字段缺失或仍保留了尖括号占位符： RootDevice RootFS RootUsePct RootInodeUsePct HasDataDisk SwapType SwapSize PracticeTopDir。（2026-12-16 · 复验通过（交付））
- 🔴 Swap 的作用是把暂时不用的冷内存页换出到磁盘、腾出物理内存以防 OOM Killer 杀进程，并非靠局部性提速；因磁盘远慢于内存，不能把 Swap 当物理内存跑重型服务，否则活跃页频繁换入换出（抖动）会卡死系统（2026-12-16 · 待巩固）

## 🃏 相关卡片（2）
- `/etc/fstab` 中 Swap 行的第 1 列（设备源）和第 2 列（挂载点）分别是什么？为何容易填混？
- 为什么小内存服务器配了 Swap 仍不能把它当物理内存同时跑多个重型服务？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
