---
type: 概念
generated_index: true
project: "linux运维"
unit: "14"
aliases:
  - "systemd"
  - "cgroup"
  - "MemoryMax"
  - "Type=exec"
  - "Type=oneshot"
  - "PID 1"
definition: "`systemd` 把服务主进程与子孙进程关进同一 `cgroup` 统一限额与停止；常驻服务推荐 `Type=exec`，一次性任务必选 `Type=oneshot`。"
chapters:
  - "[[学习/linux运维/章节/14-systemd服务管理]]"
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
  - "[[学习/linux运维/章节/11-综合实战服务器体检手工版]]"
  - "[[学习/linux运维/章节/15-journalctl与logrotate]]"
  - "[[学习/linux运维/章节/16-cron与systemd-timer]]"
  - "[[学习/linux运维/章节/27-容器资源与日志排查]]"
  - "[[学习/linux运维/章节/28-综合实战P03Compose应用部署]]"
  - "[[学习/linux运维/章节/31-面试题与项目表述]]"
  - "[[学习/linux运维/章节/32-综合实战P04盲排障]]"
chapter_count: 9
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# systemd 与 cgroup 进程托管

> [!abstract] 一句话定义
> `systemd` 把服务主进程与子孙进程关进同一 `cgroup` 统一限额与停止；常驻服务推荐 `Type=exec`，一次性任务必选 `Type=oneshot`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（9）
- 🎯 **主讲**：[[学习/linux运维/章节/14-systemd服务管理#实操任务|14 · 实操任务]]（未学）（提到 53 次）
- 🔗 也涉及：[[学习/linux运维/章节/05-SSH登录与密钥#六、云主机与镜像克隆：cloud-init、machine-id 与 SSH host key（LX-102.6-01）|05 · 六、云主机与镜像克隆：cloud-init、mach…]]（提到 7 次）
- 🔗 也涉及：[[学习/linux运维/章节/11-综合实战服务器体检手工版#三、时区、编码本地化与系统时间同步（timedatectl / locale / NTP）|11 · 三、时区、编码本地化与系统时间同步（timedate…]]（提到 4 次）
- 🔗 也涉及：[[学习/linux运维/章节/15-journalctl与logrotate#一、journalctl：统一按服务、时间与严重级别精准捞日志|15 · 一、journalctl：统一按服务、时间与严重级别…]]（未学）（提到 9 次）
- 🔗 也涉及：[[学习/linux运维/章节/16-cron与systemd-timer#二、现代替代品：systemd.timer 与 systemd-analyze calendar 校验|16 · 二、现代替代品：systemd.timer 与 sy…]]（未学）（提到 18 次）
- 🔗 也涉及：[[学习/linux运维/章节/27-容器资源与日志排查#实操任务|27 · 实操任务]]（未学）（提到 10 次）
- 🔗 也涉及：[[学习/linux运维/章节/28-综合实战P03Compose应用部署|28 · 综合实战P03Compose应用部署]]（未学）（提到 3 次）
- 🔗 也涉及：[[学习/linux运维/章节/31-面试题与项目表述#实操任务|31 · 实操任务]]（未学）（提到 5 次）
- 🔗 也涉及：[[学习/linux运维/章节/32-综合实战P04盲排障#实操任务|32 · 实操任务]]（未学）（提到 4 次）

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
