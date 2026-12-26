---
type: 概念
generated_index: true
project: "linux运维"
unit: "05"
aliases:
  - "StrictModes"
  - ".ssh"
  - "~/.ssh"
  - "authorized_keys 权限"
definition: "OpenSSH 默认开启 `StrictModes`，若家目录、`~/.ssh`（需 700）或 `authorized_keys`（需 600）对组/他人可写，服务端会静默拒绝密钥认证。"
chapters:
  - "[[学习/linux运维/章节/05-SSH登录与密钥]]"
  - "[[学习/linux运维/章节/03-文件权限与umask]]"
  - "[[学习/linux运维/章节/10-归档备份与同步]]"
chapter_count: 3
question_count: 4
wrong_count: 3
high_conf_wrong: 1
weak_open: 1
card_count: 3
qa_count: 2
last_wrong: 2026-12-12
mastery: "待巩固"
---
# StrictModes 与 .ssh 权限红线

> [!abstract] 一句话定义
> OpenSSH 默认开启 `StrictModes`，若家目录、`~/.ssh`（需 700）或 `authorized_keys`（需 600）对组/他人可写，服务端会静默拒绝密钥认证。

<!-- AUTO-INDEX:BEGIN 以下由「🗂️ 重建学习索引」自动生成，重建时会被覆盖，请勿手改 -->
## 📚 哪些章节讲到它（3）
- 🎯 **主讲**：[[学习/linux运维/章节/05-SSH登录与密钥#实操任务|05 · 实操任务]]（提到 112 次）
- 🔗 也涉及：[[学习/linux运维/章节/03-文件权限与umask#3.1 数字写法：一次说清三组权限|03 · 3.1 数字写法：一次说清三组权限]]（提到 4 次）
- 🔗 也涉及：[[学习/linux运维/章节/10-归档备份与同步#排障与扩展附录|10 · 排障与扩展附录]]（提到 4 次）

## ❌ 错题与半对题（3）
> [!failure]- 复习 2026-12-12 第2题 ❌ · 把握 4/5 · 高把握错误（2026-12-12）
> 记录页：[[学习/linux运维/题目/复习 20261212-1635 第2题|复习 2026-12-12 第2题]]
> ![[学习/linux运维/测验/复习 20261212-1635#第 2 题]]

> [!warning]- 05 读后 第2题 ⚠️ · 把握 3/5（2026-12-11）
> 记录页：[[学习/linux运维/题目/05-SSH登录与密钥 读后 20261211-1419 第2题|05 读后 第2题]]
> ![[学习/linux运维/测验/05-SSH登录与密钥 读后 20261211-1419#第 2 题]]

> [!warning]- 05 读后 第4题 ⚠️ · 把握 2/5（2026-12-11）
> 记录页：[[学习/linux运维/题目/05-SSH登录与密钥 读后 20261211-1419 第4题|05 读后 第4题]]
> ![[学习/linux运维/测验/05-SSH登录与密钥 读后 20261211-1419#第 4 题]]

## ✅ 答对的题（1）
- [[学习/linux运维/题目/复习 20261225-2234 第5题|复习 2026-12-26 第5题]] ✅（2026-12-26）

## 🩹 薄弱点记录（待巩固 1 / 共 2）
- 🟢 `sshd` 的 `StrictModes` 防的是登录白名单被篡改（而非公钥被读取），要求家目录、`~/.ssh` 与 `authorized_keys` 均不得对组或其他人可写且属主为本人或 `root`（2026-12-11 · 已巩固）
- 🔴 `~/.ssh/config` 加 `IdentitiesOnly yes` 可防止挨个尝试所有密钥触发 `MaxAuthTries` 被拒，排查最终解析结果用不建连的 `ssh -G <别名>`（2026-12-11 · 待巩固）

## 🃏 相关卡片（3）
- sshd 的 StrictModes 拒绝过宽权限的 authorized_keys，防的是什么风险？
- 在 ~/.ssh/config 里配置 IdentitiesOnly yes 是为了防止什么问题？
- 一次性逐级查看从 `/` 到 `~/.ssh/authorized_keys` 整条路径权限和属主的命令是什么？

## ❓ 相关提问（2）
- [[学习/linux运维/问答/配置的优先级是： 命令行参数 ~ .ssh config e 20261210-151858|配置的优先级是： 命令行参数 ~ .ssh config e…]]
- [[学习/linux运维/问答/authorized_keys 是什么。 它是「允许哪些公钥 20261210-211004|authorized_keys 是什么。 它是「允许哪些公钥…]]
<!-- AUTO-INDEX:END -->
## 我的理解
（用自己的话写 1～3 句：它是什么、为什么存在、最容易混淆的点。重建索引不会覆盖这里。）
