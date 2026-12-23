---
type: 章节
lesson: "15"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "15"
concepts:
  - "[[学习/linux运维/概念/logrotate 轮转策略（create vs copytruncate）]]"
  - "[[学习/linux运维/概念/journalctl 日志检索与容量防爆]]"
  - "[[学习/linux运维/概念/stat 与 inode 元数据]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/systemd 与 cgroup 进程托管]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/信号机制与 kill 优雅停服]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：用 `journalctl -u / --since / -p` 精准检索服务日志；彻底吃透 `logrotate` 两种轮转策略（`create+postrotate` 换新 `inode` vs `copytruncate` 保旧 `inode`）并学会用 `-d` 预演

> [!info] 本课在项目中的位置
> 里程碑 M3「自动化巡检」（第 12～17 课）日志治理课！服务跑起来以后，如果不查日志就成了盲人，如果不配日志轮转，迟早有一天单个日志文件会把 40G 系统盘撑爆。本课为第 17 课巡检日志配好 `logrotate` 防爆盘护栏。

## 完成标准
- [ ] 能熟练组合 `journalctl -u`、`--since`、`-p err`、`-n`、`--no-pager` 查出指定服务最近 1 小时错误日志
- [ ] 能画/讲清 `mv app.log app.log.1` 后进程继续写旧 `inode` 的原因，以及 `create+postrotate` 与 `copytruncate` 的本质区别和取舍
- [ ] 完成 `~/practice/15/` 演练与 `logrotate -d` 预演验收

## 读前问题
1. 线上 `app.log` 已经长到 10GB 了，新手运维直接敲了 `mv app.log app.log.1 && touch app.log` 想切分日志。第二天一看，新 `app.log` 一直是 0 字节，而 `app.log.1` 还在继续疯长！结合第 03/07 课学过的 `inode`，这是为什么？
   - 我的猜测：
2. `logrotate` 的 `copytruncate` 策略不需要给程序发信号就能清空日志，听起来很省事，那为什么 Nginx 等现代生产服务依然优先用 `create + postrotate` 而不用 `copytruncate`？
   - 我的猜测：
3. `logrotate -d /etc/logrotate.d/xxx` 跑完屏幕打了一堆 `renaming ...` 字样，此时磁盘上的日志文件真的被切分了吗？
   - 我的猜测：

## 前置回顾
> 本课前置课为 [[学习/linux运维/章节/14-systemd服务管理]]（`LX-RHCSA-01` `systemd` 服务托管与 `SIGHUP` 信号）与 [[学习/linux运维/章节/07-磁盘分区与挂载]]（`LX-104.2-01` `inode` 概念）。

## 讲义

<!-- KP: LX-108.2-01 -->
### 一、`journalctl`：统一按服务、时间与严重级别精准捞日志

**生活类比与底层原理**：传统 `/var/log/` 下每个软件各写各的纯文本日记，排障时得在十几个文件里靠肉眼对时间；`systemd-journald` 的底层原理是结构化二进制索引日志库（中央黑匣子），把内核与所有 `systemd` 服务的 stdout/stderr 加上精确时间戳、PID、服务名和级别统一归档，支持毫秒级多维过滤。

**主角命令一：`journalctl`（Journal Control，systemd 日志检索器）**
- **常用黄金组合**：
  - `-u demo-app.service`（unit，只看指定服务）；
  - `--since "1 hour ago"`（按相对或绝对时间窗口过滤）；
  - `-p err`（priority，只看 error 及以上严重级别）；
  - `-n 30 --no-pager`（最后 30 行且直接打印不进翻页器，方便管道处理或复制）；
  - `-f`（follow，实时滚动追踪）。
- **容量防爆边界**：`/etc/systemd/journald.conf` 可设 `SystemMaxUse=200M`，临时瘦身用 `sudo journalctl --vacuum-size=100M`。
- **常见错误与避坑**：忘记加 `--no-pager` 在脚本里触发翻页卡死；查错服务名（忘记 `.service` 或拼错单位名）导致返回空结果误以为无报错。

命令（查看第 14 课 `demo-app.service` 最近 1 小时的运行日志）：
```bash
journalctl -u demo-app.service --since "1 hour ago" -n 20 --no-pager
```

预期输出（这是打印结果，不要复制执行）：
```text
Dec 16 12:00:01 iZbp128c7gtbt4q4v14htmZ systemd[1]: Started demo-app.service - Practice Demo HTTP App.
```

---

<!-- KP: LX-108.2-02 -->
### 二、`inode` 与 `logrotate` 双策略上下分步拆解（核心必考）

**为什么直接 `mv app.log app.log.1` 切不断日志？** 运行中的进程手里的文件描述符（`FD`）直接绑在旧文件的 **`inode`** 编号上，根本不认目录里的文件名！改名不改 `inode`，进程照写不误。

为了安全切分日志，`logrotate` 演化出两种截然不同的底层机制：

```text
【策略 A：create + postrotate（生产首选 · 换新 inode · 零丢日志）】
  步骤 1：mv app.log (旧 inode #100)  --->  改名为 app.log.1（仍是旧 inode #100，进程暂仍写它）
  步骤 2：create 新建空文件 app.log   --->  分配【新 inode #200】
  步骤 3：postrotate 发信号（如 nginx -s reopen）---> 进程松开旧 FD(#100)，重开 app.log【切入新 inode #200】！
  ★ 前提：程序必须支持响应信号重开日志句柄（如 Nginx / syslog）。

--------------------------------------------------------------------------------

【策略 B：copytruncate（遗留兜底 · 保旧 inode 不变 · 极微小丢日志窗）】
  步骤 1：cp app.log (旧 inode #100)  --->  拷贝完整副本存为 app.log.1（新 inode #201）
  步骤 2：truncate 原地清空 app.log   --->  原文件【依然保持旧 inode #100】，长度瞬间归零！
  步骤 3：无需发信号，老程序或脚本重定向继续往原 inode #100 写入。
  ★ 代价：步骤 1 拷完到步骤 2 清空之间那几毫秒内新写入的日志会永久丢失；且启用时 create 指令会被自动忽略。
```

**主角命令二：`logrotate -d`（debug 干跑预演）**
- 任何新写的 `logrotate` 配置上线前**必跑 `logrotate -d <配置文件>`** 检验语法与轮转计划；`-d` **绝不会真切磁盘文件**（真强制切一次才用 `-f`）。
- 常见指令速解：`daily`（每天轮转）、`rotate 14`（最多保留 14 份历史归档）、`compress`（压缩归档）、`delaycompress`（延迟一天再压，`.1` 保持纯文本方便查日志）、`missingok`（日志暂不存在也不报错）、`notifempty`（空文件不轮转）。

> [!question]- ⏸ 停一下自测：一段 `logrotate` 配置里写了 `daily`、`rotate 14`、`compress`、`delaycompress`、`missingok`、`notifempty`。其中 `delaycompress` 为什么在生产中非常实用？（先想再展开）
> `delaycompress` 表示“延迟一天压缩”——刚切出来的 `.1` 日志先保持纯文本不压 `.gz`，从 `.2` 起才压。既方便排障时直接 `grep` 昨天日志，又防止某些老程序收到重开信号慢半拍时往已被压缩的 `.1` 文件里写错乱。

---

## 实操任务

> [!warning] 本课安全边界
> 仅在 `~/practice/15/` 下编写独立练习日志与独立 `logrotate` 规则并用 `-d` 干跑预演，不修改系统自带的 `/etc/logrotate.d/nginx` 或 `/etc/logrotate.d/apache2`。

1. **任务 1：用 `journalctl` 检索 `demo-app.service` 日志并留档**
   - 创建 `~/practice/15`；
   - 执行 `journalctl -u demo-app.service --since "1 hour ago" -n 20 --no-pager > ~/practice/15/demo-journal.out`；
   - 查看系统自带的 `/etc/logrotate.d/nginx` 确认它采用的是策略 A（`create` + `postrotate`），并把策略对比结论写入 `~/practice/15/logrotate-notes.txt`（格式 `键=值`，无 `< >`）：
     ```text
     NginxStrategy=create+postrotate
     InodeChangedInStrategyA=yes
     InodeChangedInStrategyB=no
     CopytruncateRisk=<一句话说明 copytruncate 的丢日志窗口>
     DebugFlagDryRun=yes
     ```

2. **任务 2：编写独立 `~/practice/15/demo-health.logrotate` 并跑 `logrotate -d` 预演**
   - 创建一个模拟日志文件 `printf '[2026-12-16] OK\n' > ~/practice/15/demo-health.log`；
   - 编写 `~/practice/15/demo-health.logrotate`（包含 `daily`、`rotate 14`、`compress`、`delaycompress`、`missingok`、`notifempty`、`copytruncate`）；
   - 运行 `logrotate -d ~/practice/15/demo-health.logrotate > ~/practice/15/logrotate-dryrun.out 2>&1`（注意 `-d` 的预演信息打在 `stderr`，必加 `2>&1`！）。
   - 验收标准：`demo-health.logrotate`、`logrotate-dryrun.out`（含 `reading config file` 且无 `error:`）、`logrotate-notes.txt` 与 `demo-journal.out` 均完整通过。

> [!example]- 🔑 标准答案与逐行解析（建议先自己编写测试、卡住后再展开）
> **任务 1 标准答案**：
> ```bash
> mkdir -p ~/practice/15
> journalctl -u demo-app.service --since "1 hour ago" -n 20 --no-pager > ~/practice/15/demo-journal.out
> cat > ~/practice/15/logrotate-notes.txt <<'EOF'
> NginxStrategy=create+postrotate
> InodeChangedInStrategyA=yes
> InodeChangedInStrategyB=no
> CopytruncateRisk=拷贝完成后到原地截断清空之前的几毫秒窗口内新写入的日志会永久丢失
> DebugFlagDryRun=yes
> EOF
> ```
>
> **任务 2 标准答案**：
> ```bash
> printf '[2026-12-16] OK\n' > ~/practice/15/demo-health.log
> cat > ~/practice/15/demo-health.logrotate <<EOF
> ${HOME}/practice/15/demo-health.log {
>     daily
>     rotate 14
>     compress
>     delaycompress
>     missingok
>     notifempty
>     copytruncate
> }
> EOF
> logrotate -d ~/practice/15/demo-health.logrotate > ~/practice/15/logrotate-dryrun.out 2>&1
> head -n 15 ~/practice/15/logrotate-dryrun.out
> ```

### 自动验收
![[学习/linux运维/实操/15-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 下一步衔接
学会捞日志与防日志爆盘后，下一课 [[学习/linux运维/章节/16-cron与systemd-timer]] 将带你把巡检与清理任务交给 `cron + flock` 或 `systemd.timer` 自动定时跑起来。

## 排障与扩展附录

> [!warning]- 常见踩坑与排错记录
> 1. **`logrotate -d` 输出落盘为空**：因为 `logrotate -d` 的调试信息全部输出到标准错误 `stderr`，只写 `>` 抓不到，必须写 `> 文件 2>&1`！
> 2. **把 `logrotate` 规则放到 `/etc/logrotate.d/` 时**：文件属主必须是 `root:root` 且权限 `644`，否则系统每日定时任务会因权限不安全拒绝加载。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录

## 本课回执（学完后勾选）
> 下面是本课按标准必须讲到的知识点。讲清楚了就勾选，没讲清楚就在后面写“没讲清：……”。
- [ ] LX-108.2-01 systemd 日志查询（`journalctl -u/--since/-p`、`systemd-journald`）（详讲）
- [ ] LX-108.2-02 日志轮转机制（`logrotate` 的 `create+postrotate` vs `copytruncate` 与 inode 变化）（详讲）
