---
type: 章节
lesson: "16"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "16"
concepts:
  - "[[学习/linux运维/概念/cron 短板与 flock 内核排他锁]]"
  - "[[学习/linux运维/概念/systemd.timer 定时调度与补跑]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/systemd 与 cgroup 进程托管]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/awk 字段处理]]"
  - "[[学习/linux运维/概念/特殊权限 SUID-SGID-粘滞位]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：掌握 `crontab` 五字段语法、`cron` 四大生产短板、`flock -n` 内核排他锁防重入（锁放 `~/practice/` 避开 `/tmp tmpfs`），以及 `systemd.timer`（`Persistent=true` 与 `systemd-analyze calendar` 校验）

> [!info] 本课在项目中的位置
> 里程碑 M3「自动化巡检」（第 12～17 课）定时调度课！没有可靠定时调度，脚本只能靠人熬夜手敲；而直接裸写 `cron` 又极易遇到路径找不到、`%` 截断和任务追尾撞车。本课为第 17 课的每分钟巡检装上 `flock -n` 安全锁与 `systemd.timer` 现代备选方案。

## 完成标准
- [ ] 能脱口说出 `crontab` 五个时间字段（`分 时 日 月 周`）并解释 `cron` 的四大短板（`PATH`、`%`、不补跑、无防重入）
- [ ] 能用 `flock -n` 防止定时脚本并发撞车，并解释为什么**绝不能靠 `rm -f` 删除锁文件来解锁**
- [ ] 能用 `systemd-analyze calendar` 校验 `OnCalendar` 表达式，并完成 `~/practice/16/` 实操与自动验收

## 读前问题
1. 你在 `crontab -e` 里写了一行 `0 3 * * * tar -czf /backup/app_$(date +%F).tar.gz /opt/app`，结果每天凌晨 3 点都报错失败，手动在终端敲却完全正常。你猜是哪个字符在 `crontab` 里有特殊含义？
   - 我的猜测：
2. 你配了一个每分钟跑一次的同步脚本，某天网络慢导致第 1 分钟的任务跑了 5 分钟没结束，于是 `cron` 陆续又拉起了 4 个一模一样的副本互相抢锁把机器拖死。怎么在命令外层套一把“内核级排他锁”防止追尾撞车？
   - 我的猜测：
3. 凌晨 03:00 的备份任务因为服务器 02:55～03:10 维护关机错过了，`cron` 会在 03:10 开机后补跑吗？`systemd.timer` 的哪个参数可以解决这个问题？
   - 我的猜测：

## 前置回顾
> 本课前置课为 [[学习/linux运维/章节/15-journalctl与logrotate]]（`LX-108.2-01` `journalctl` 检索）与 [[学习/linux运维/章节/12-Shell变量条件与循环]]（`LX-105.1-01` 非交互 Shell 极窄 `PATH` 差异）。

## 讲义

<!-- KP: LX-107.2-01 -->
### 一、`cron` 四大生产短板与 `flock -n` 内核排他锁

**生活类比与底层原理**：`cron` 的调度原理是由常驻守护进程 `crond` 每分钟轮询一次各用户的 `crontab` 时间表，像一个一根筋的机械闹钟——每到整点只管往屋里推人干活，**不管屋里上一批人干完没**！
- **短板 1 · `PATH` 极窄**：默认只有 `/usr/bin:/bin`，很多命令必须写绝对路径（如 `/usr/bin/flock`）；
- **短板 2 · `%` 号陷阱**：在 `crontab` 行里未转义的 `%` 会被当成换行符截断（必须写成 `\%` 或封进独立 `.sh` 脚本里）；
- **短板 3 · 关机不补跑**：维护停机错过的时间点直接作废；
- **短板 4 · 无防重入保护**：上次没跑完下次继续叠罗汉，拖死 CPU/磁盘！

**主角命令一：`flock`（File Lock，内核级文件排他锁）**
- **内部因果**：`flock -n <锁文件> <命令>`（`-n` = nonblock 非阻塞）向内核申请给锁文件的 **`inode`** 加排他锁；如果上一轮脚本还没跑完、锁还被占着，本轮直接优雅退出不撞车。
- **绝命红线（千万别踩）**：**严禁在脚本末尾 `rm -f xxx.lock` 去删锁文件！** 进程一旦结束（哪怕被 `kill -9` 强杀），内核会自动回收打开文件描述符并瞬间释放锁；反之如果你手贱把锁文件删了，新进程会新建一张新 `inode` 的同名文件并成功加锁，导致新旧两个进程同时裸奔，锁彻底失效！
- **本机约束**：本机 `/tmp` 是 `804M tmpfs`，所有锁文件统一放在磁盘目录 **`~/practice/`** 下。

命令（先准备 `~/practice/16` 目录，再 3 行亲眼验证 `flock -n` 拦截并发重入）：
```bash
mkdir -p ~/practice/16
flock -n ~/practice/16/test.lock sleep 3 &
sleep 0.2
flock -n ~/practice/16/test.lock echo "抢锁成功" || echo "FLOCK_BLOCKED=OK"
wait
```

预期输出（这是打印结果，不要复制执行）：
```text
FLOCK_BLOCKED=OK
```

---

### 二、现代替代品：`systemd.timer` 与 `systemd-analyze calendar` 校验

- **`systemd.timer` 的三大优势**：① 配合 `Persistent=true`，关机错过的周期开机立刻补跑一次；② 原生绑定同名 `Type=oneshot` `.service`，同一服务未跑完绝不重入；③ 全部输出直接归入 `journalctl -u` 统一检索。
- **主角命令二：`systemd-analyze calendar`（日历表达式静态校验器）**
  - 上线前必用 `systemd-analyze calendar '*-*-* *:0/5:00'` 验证表达式是否合法，并亲眼看清下一次精确触发时间！
- **二选一铁律**：同一项巡检任务，`cron` 和 `systemd.timer` 同一时刻**只启用一套**，严禁双开导致双倍执行！
<!-- KP: LX-107.2-02 -->
- **点到（一次性任务 `at`）**：如果只想在未来某个时间点跑**一次**（不循环），Linux 提供 `at` / `atq`（查队列） / `atrm`（删任务），Ubuntu 默认未预装 `at` 包，生产以 `cron`/`systemd.timer` 为主（本课仅了解用途，不出闭卷题）。

> [!question]- ⏸ 停一下自测：`crontab` 里的 `*/5 * * * *` 和 `systemd.timer` 里的 `OnCalendar=*-*-* *:0/5:00` 表达的都是“每 5 分钟执行一次”。如果让你给一份凌晨 3 点的数据库备份选调度器，为什么 `systemd.timer` 加 `Persistent=true` 更让人放心？（先想再展开）
> 如果凌晨 3 点恰好遇到宿主机热迁移或重启维护错过了时间点，`cron` 会直接跳过当天的备份；而 `systemd.timer` 加上 `Persistent=true` 后，开机检测到上次周期未执行会立刻补跑一次（且只补一次，不会疯狂补跑几十次）。

---

## 实操任务

> [!warning] 本课安全边界
> 练习定时任务仅向 `~/practice/16/heartbeat.log` 追加时间戳，锁文件放 `~/practice/16/heartbeat.lock`（绝不放 `/tmp`）；验收完毕后记得注释或清理练习 `crontab` 保持整洁。

1. **任务 1：验证 `flock -n` 防撞车与 `systemd-analyze calendar` 表达式**
   - 创建 `~/practice/16`；
   - 运行上面的 `flock -n` 并发拦截实验，将输出保存到 `~/practice/16/flock-test.out`（应含 `FLOCK_BLOCKED=OK`）；
   - 运行 `systemd-analyze calendar '*-*-* *:0/5:00' > ~/practice/16/timer-cal.out`（验证 `Normalized form` 与 `Next elapse`）。

2. **任务 2：配置一条带 `flock -n` 排他锁的每分钟心跳 `crontab` 任务**
   - 编写极简脚本 `~/practice/16/heartbeat.sh`（内容追加当前时间到 `~/practice/16/heartbeat.log`，`chmod u+x`）；
   - 通过安全非交互方式向当前用户 `crontab` 追加一条每分钟执行的记录（套 `/usr/bin/flock -n /home/duanzekun/practice/16/heartbeat.lock`）；
   - 等待 65 秒确认 `~/practice/16/heartbeat.log` 至少出现 1 条自动写入的时间戳，并把 `crontab -l` 保存到 `~/practice/16/crontab-snapshot.txt`。
   - 验收标准：`flock-test.out`、`timer-cal.out`、`crontab-snapshot.txt`（含 `flock -n` 与 `heartbeat.sh`）及非空 `heartbeat.log` 均通过校验。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手、卡住后再展开）
> **任务 1 标准答案**：
> ```bash
> mkdir -p ~/practice/16
> flock -n ~/practice/16/test.lock sleep 3 &
> sleep 0.2
> (flock -n ~/practice/16/test.lock echo "抢锁成功" || echo "FLOCK_BLOCKED=OK") > ~/practice/16/flock-test.out
> wait
> systemd-analyze calendar '*-*-* *:0/5:00' > ~/practice/16/timer-cal.out
> cat ~/practice/16/flock-test.out ~/practice/16/timer-cal.out
> ```
>
> **任务 2 标准答案**（注意用 `crontab -l 2>/dev/null | grep -v heartbeat.sh` 先去重再追加，幂等不重复！）：
> ```bash
> cat > ~/practice/16/heartbeat.sh <<'EOF'
> #!/usr/bin/env bash
> printf '[%s] heartbeat ok\n' "$(date '+%F %T')" >> "$HOME/practice/16/heartbeat.log"
> EOF
> chmod u+x ~/practice/16/heartbeat.sh
>
> (crontab -l 2>/dev/null | grep -v 'practice/16/heartbeat.sh'; echo "* * * * * /usr/bin/flock -n ${HOME}/practice/16/heartbeat.lock ${HOME}/practice/16/heartbeat.sh >> ${HOME}/practice/16/cron.err 2>&1") | crontab -
> crontab -l > ~/practice/16/crontab-snapshot.txt
> sleep 65
> cat ~/practice/16/heartbeat.log
> ```
> **验收通过后清理练习心跳任务**（防止一直写日志）：
> ```bash
> crontab -l 2>/dev/null | grep -v 'practice/16/heartbeat.sh' | crontab -
> ```

### 自动验收
![[学习/linux运维/实操/16-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 下一步衔接
定时调度与防重入锁就位后，下一课 [[学习/linux运维/章节/17-综合实战服务健康检查脚本]] 将把 M3 全部模块拼装成生产级自愈脚本 `health-check.sh`。

## 排障与扩展附录

> [!note]- `crontab` 五字段速查
> `分(0-59)  时(0-23)  日(1-31)  月(1-12)  周(0-7,0和7均为周日)`
> - `*/5 * * * *`：每 5 分钟；`0 3 * * *`：每天凌晨 03:00；`30 2 * * 0`：每周日 02:30。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录

## 本课回执（学完后勾选）
> 下面是本课按标准必须讲到的知识点。讲清楚了就勾选，没讲清楚就在后面写“没讲清：……”。
- [ ] LX-107.2-01 定时任务调度（`cron`/`crontab`、`flock -n` 防重入与 `systemd.timer`）（详讲）
- [ ] LX-107.2-02 一次性定时任务 `at` / `atq` / `atrm`（点到）
