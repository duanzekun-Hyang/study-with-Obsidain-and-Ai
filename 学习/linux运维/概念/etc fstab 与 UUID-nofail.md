---
type: 概念
generated_index: true
project: "linux运维"
unit: "07"
aliases:
  - "/etc/fstab 与 UUID-nofail"
  - "fstab"
  - "/etc/fstab"
  - "UUID"
  - "PARTUUID"
  - "nofail"
  - "findmnt --verify"
  - "mount -a"
definition: "`/etc/fstab` 定义开机自动挂载蓝图；务必使用稳定的 `UUID`/`PARTUUID` 而非易变的 `/dev/sdb1`，数据盘加 `nofail` 防开机卡死，改后必跑 `findmnt --verify` 与 `mount -a`。"
chapters:
  - "[[学习/linux运维/章节/07-磁盘分区与挂载]]"
  - "[[学习/linux运维/章节/11-综合实战服务器体检手工版]]"
chapter_count: 2
question_count: 1
wrong_count: 1
high_conf_wrong: 0
weak_open: 3
card_count: 4
qa_count: 0
last_wrong: 2026-12-16
mastery: "待巩固"
---
# etc fstab 与 UUID-nofail

> [!abstract] 一句话定义
> `/etc/fstab` 定义开机自动挂载蓝图；务必使用稳定的 `UUID`/`PARTUUID` 而非易变的 `/dev/sdb1`，数据盘加 `nofail` 防开机卡死，改后必跑 `findmnt --verify` 与 `mount -a`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（2）
- 🎯 **主讲**：[[学习/linux运维/章节/07-磁盘分区与挂载#三、开机自动挂载蓝图：/etc/fstab 与稳定标识（UUID / PARTUUID）|07 · 三、开机自动挂载蓝图：/etc/fstab 与稳定标…]]（提到 96 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#一、新接手服务器「5 分钟手工体检 SOP」框架|11 · 一、新接手服务器「5 分钟手工体检 SOP」框架]]（提到 3 次）

## ❌ 错题与半对题（1）
> [!warning]- 07 读后 第2题 ⚠️ · 把握 4/5（2026-12-16）
> 记录页：[[学习/linux运维/题目/07-磁盘分区与挂载 读后 20261216-2209 第2题|07 读后 第2题]]
> ![[学习/linux运维/测验/07-磁盘分区与挂载 读后 20261216-2209#第 2 题]]

## ✅ 答对的题（0）
- 暂无

## 🩹 薄弱点记录（待巩固 3 / 共 4）
- 🟢 [L07-任务2] 第 07 课实操任务2未通过（findmnt --verify 校验通过且 fstab-notes.txt 5 项解读准确）：findmnt-verify.out 未包含 0 parse errors / 0 errors（记得用 2>&1 把 stderr 一并写入）； SwapSource 应为 /swapfile；（2026-12-16 · 复验通过（交付））
- 🔴 `/dev/vdb1` 类设备名由内核按开机探测顺序动态分配、增删云盘时可能漂移，`/etc/fstab` 应优先用 `UUID=`/`PARTUUID=`，且修改后重启前须执行 `findmnt --verify` 只读校验（2026-12-16 · 待巩固）
- 🔴 块设备与分区概念混淆：块设备是按块读写的底层存储设备本身（整盘与分区均属块设备），分区是按 MBR/GPT 划出区域的操作；新盘须依次完成分区、建文件系统、挂载进目录树，并写入 `/etc/fstab` 才能开机持久化（2026-12-17 · 待巩固）
- 🔴 `/etc/fstab` 第 1 列是 `UUID=`/`PARTUUID=` 与设备名二选一（并非同时写、靠 UUID 兜底）；写错标识或设备名漂移且未加 `nofail` 时，开机挂载失败会掉进 Emergency Mode 导致 SSH 无法连接（2026-12-17 · 待巩固）

## 🃏 相关卡片（4）
- `lsblk` 默认输出大量 snap `loop` 虚拟设备干扰视线，如何过滤它们并同时列出文件系统、挂载点与 UUID/PARTUUID？
- 执行 `findmnt --verify > out.txt` 时为何常漏掉报错或警告？怎么把 stdout 和 stderr 一起落盘？
- `/etc/fstab` 中 Swap 行的第 1 列（设备源）和第 2 列（挂载点）分别是什么？为何容易填混？
- 为什么 `/etc/fstab` 推荐用 `UUID=` 而非 `/dev/vdb1`，修改后重启前用什么命令校验？

## ❓ 相关提问（0）
- 暂无
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
