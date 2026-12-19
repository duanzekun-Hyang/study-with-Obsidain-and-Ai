---
type: 概念
generated_index: true
project: "linux运维"
unit: "14"
aliases:
  - "Drop-in"
  - "systemctl edit"
  - "daemon-reload"
  - "LimitNOFILE"
  - "limits.conf"
definition: "优先级 `/etc > /run > /usr/lib`；改包自带服务用 `systemctl edit`，调句柄限额写 `LimitNOFILE=` 而非无效的 `limits.conf`，改后必跑 `daemon-reload`。"
chapters:
  - "[[学习/linux运维/章节/14-systemd服务管理]]"
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
  - "[[学习/linux运维/章节/32-综合实战P04盲排障]]"
chapter_count: 3
question_count: 0
wrong_count: 0
high_conf_wrong: 0
weak_open: 0
card_count: 0
qa_count: 0
mastery: "未考"
---
# systemd 配置优先级与 Drop-in 覆写

> [!abstract] 一句话定义
> 优先级 `/etc > /run > /usr/lib`；改包自带服务用 `systemctl edit`，调句柄限额写 `LimitNOFILE=` 而非无效的 `limits.conf`，改后必跑 `daemon-reload`。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（3）
- 🎯 **主讲**：[[学习/linux运维/章节/14-systemd服务管理#二、三层配置优先级、Drop-in 覆写、limits.conf 失效真相与 SIGHUP 陷阱|14 · 二、三层配置优先级、Drop-in 覆写、limit…]]（未学）（提到 17 次）
- 🔗 也涉及：[[学习/linux运维/章节/05-SSH登录与密钥#排障与扩展附录|05 · 排障与扩展附录]]（提到 3 次）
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
