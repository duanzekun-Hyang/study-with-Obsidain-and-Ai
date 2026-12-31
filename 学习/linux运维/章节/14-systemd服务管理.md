---
type: 章节
lesson: "14"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "14"
concepts:
  - "[[学习/linux运维/概念/systemd 与 cgroup 进程托管]]"
  - "[[学习/linux运维/概念/systemd 配置优先级与 Drop-in 覆写]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/信号机制与 kill 优雅停服]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/进程状态与 top-ps 排查]]"
  - "[[学习/linux运维/概念/内存与 Page Cache 理解]]"
  - "[[学习/linux运维/概念/严格模式与退出码聚合]]"
  - "[[学习/linux运维/概念/Docker 容器隔离本质与镜像分层]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/journalctl 日志检索与容量防爆]]"
  - "[[学习/linux运维/概念/业务级探活与连续失败熔断]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：掌握 `systemd`（PID 1）与 `cgroup` 进程组托管原理、五种 `Type=`、三层配置优先级与 Drop-in、`limits.conf` 失效真相及 `SIGHUP` 陷阱，亲手托管一个 `127.0.0.1:9000` 练习服务

> [!info] 本课在项目中的位置
> 里程碑 M3「自动化巡检」（第 12～17 课）服务治理核心！从本课起，你不再用简陋的 `nohup ... &` 裸跑后台程序，而是用标准 `systemd` unit 文件托管自己的练习服务 `demo-app.service`（端口 `127.0.0.1:9000`，`MemoryMax=128M`），绝不触碰宿主机 80/8080/3306。

## 完成标准
- [ ] 能讲清 `systemd` 靠 `cgroup` 托管进程树的因果，以及五种 `Type=`（`simple/exec/forking/oneshot/notify`）的区别
- [ ] 能解释为什么改 `/etc/security/limits.conf` 对 `systemd` 服务无效，以及为什么不能给普通 Python HTTP 服务配 `ExecReload=/bin/kill -HUP`
- [ ] 亲手编写并通过 `systemd-analyze verify` 启用 `demo-app.service`（监听 `127.0.0.1:9000`），通过自动验收

## 读前问题
1. 传统后台跑程序喜欢用 `nohup python3 app.py &` 加 PID 文件，如果主进程挂了、或者派生出 5 个子进程，传统 PID 文件管得住吗？`systemd` 靠什么内核机制把主进程和全部子孙进程一网打尽？
   - 我的猜测：
2. 你在 `/etc/security/limits.conf` 里把打开文件数 `nofile` 改成了 `65535`，然后执行 `sudo systemctl restart nginx`，结果查 `/proc/<PID>/limits` 发现 Nginx 依然只有 `1024`。这是为什么？
   - 我的猜测：
3. `systemctl restart` 和 `systemctl reload` 有什么区别？如果你给一个普通的 `python3 -m http.server` 服务配了 `ExecReload=/bin/kill -HUP $MAINPID`，执行 `reload` 会发生什么？
   - 我的猜测：

## 前置回顾
> 本课前置课为 [[学习/linux运维/章节/13-函数参数与退出码]]（`LX-105.2-02` 退出码语义）与 [[学习/linux运维/章节/08-进程资源与信号]]（`LX-103.5-02` `SIGHUP`/`SIGTERM` 信号机制）。

## 讲义
### 本课目标与使用边界

本课服务于 M3「自动化巡检」：把自己的 HTTP 练习程序交给 systemd 托管，形成可检查的 Unit 配置与状态快照。服务名仍为 `demo-app.service`，仅监听 `127.0.0.1:9000`，内存上限仍为 `MemoryMax=128M`。

前置知识来自 [[学习/linux运维/章节/08-进程资源与信号]]、[[学习/linux运维/章节/13-函数参数与退出码]]：进程与 PID、信号的默认动作、命令退出码，以及已学过的文件权限、管道和重定向。本课只使用基础启动日志查询，不提前展开下一课的日志筛选和轮转。

知识分层：**高频必会**是 Unit 三段结构、启动与自启的区别、修改配置后的生效顺序；**机制理解**是启动链、target、cgroup、五种 `Type=`、PAM 限制与服务限制、重载协议；**查手册级**是发行版差异、完整配置搜索路径及复杂覆写规则。

以下演示命令的执行位置均为**练习服务器的 Bash 终端**。预期现象只是教材说明，不是本次已执行的结果。

<!-- KP: LX-101.2-01 -->
<!-- KP: LX-102.2-01 -->
<!-- KP: LX-101.3-01 -->
### 一、从开机交接到运行目标：先找到故障发生在哪一棒

**用途与直觉**：服务器开不了机和 HTTP 程序启动失败，发生在不同层次。把开机想成接力：前一棒先把下一棒需要的条件准备好，下一棒才能接手。不能因为 SSH 连不上，就直接认定是 SSH 配置错误。

**启动因果链**：固件 UEFI/BIOS 完成初步硬件初始化并选择启动入口 → 引导器 GRUB 2 读取菜单与启动参数，把内核和 initramfs 镜像装入内存 → 内核初始化 CPU、内存和驱动，并展开 initramfs → 早期用户空间准备访问真实根文件系统所需的驱动与存储条件 → 切换到真实根文件系统 `/` → 系统级 systemd 作为 PID 1 组织后续服务启动。

`Kernel` 是内核；`initramfs` 是 initial RAM filesystem，即初始内存文件系统。它解决的矛盾是：真实根文件系统还没有就绪，而找到它可能已经需要驱动和用户空间工具。它是启动时的临时工作环境，不是把整块系统盘永久复制到内存。早期用户空间本身也可能运行 systemd，因此“到真实根才首次出现 systemd”只是过度简化。[启动过程依据](https://www.freedesktop.org/software/systemd/man/latest/bootup.html)

**GRUB 配置为什么要生成**：像用原始材料生成发布文件，管理员配置入口 `/etc/default/grub` 保存默认选项，`/etc/grub.d/` 下的脚本参与生成，最终供 GRUB 读取的是 `/boot/grub/grub.cfg`。例如 `GRUB_CMDLINE_LINUX` 表示传给 Linux 内核的命令行参数。Ubuntu 的 `update-grub` 会调用配置生成工具，重新生成 `grub.cfg`；直接修改生成文件，后续生成时改动可能丢失。[Ubuntu update-grub 手册](https://manpages.ubuntu.com/manpages/resolute/man8/update-grub.8.html)

本课理解上述文件关系，不修改引导参数、不生成配置、不重建 initramfs，也不通过重启验证。引导配置错误可能影响下一次启动，不能当普通文本练习。

**日志的最小可观察示范**：`dmesg` 显示内核消息环形缓冲区，适合查看驱动、存储 I/O、内核 OOM 等线索；`-T` 把时间显示为便于阅读的日期时间。它不是所有应用日志，也不能保证保留开机以来的全部消息；休眠恢复后的时间换算也可能不准确。[dmesg 手册](https://man7.org/linux/man-pages/man1/dmesg.1.html)

命令，执行位置：练习服务器 Bash；只读。

```bash
dmesg -T
```

预期现象：出现带时间的内核消息，具体内容随机器变化。若提示权限不足，不代表内核没有日志；不要为此修改内核权限设置。

`journalctl` 中 journal 指系统日志，ctl 表示 control；`-b` 是 boot，限定当前这次启动。它查询 journal 中当前账号有权读取的记录，范围可以包括内核和服务消息，但不会自动收集所有应用自行写入的日志文件。[journalctl 手册](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html)

命令，执行位置：练习服务器 Bash；只读。

```bash
journalctl -b
```

预期现象：按时间显示本次启动的可见日志，进入分页器时按 `q` 退出。受权限或日志保存方式影响，看到的内容可能不完整；系统尚未启动到可登录阶段时，应依靠云控制台或恢复入口观察故障。

**target 是一组运行条件，不是一个业务进程**。像选择“营业模式”，`multi-user.target` 组织多用户、通常无图形界面的系统环境，`graphical.target` 在此基础上加入图形环境，`rescue.target` 提供受限的维护环境。它们通过依赖关系组织 Unit，不能机械当成只能逐级走的数字档位。[systemd 特殊单元说明](https://www.freedesktop.org/software/systemd/man/latest/systemd.special.html)

`systemctl` 是本课主角命令：没有它提供的管理接口，仅对 PID 发信号难以同时表达依赖、启停和自启策略；它以 Unit 名及管理动作为输入，输出管理状态或提交操作；本项目用它管理独立练习服务。`get-default` 查询默认启动目标。

命令，执行位置：练习服务器 Bash；只读。

```bash
systemctl get-default
```

预期现象：打印默认 target 名称；服务器常见 `multi-user.target`，但以实际输出为准。

必须区分两个动作：`set-default` 设置以后正常启动采用的默认 target，不立即切换当前环境；`isolate` 立即启动目标及其依赖，并停止不属于该目标依赖集合且允许被隔离停止的其他 Unit，不只是改一个名称。隔离到 `rescue.target` 可能停止网络与 SSH，不能在只有远程终端时试验。[systemctl 操作语义](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html)

安全关机与重启也由管理器协调：通知服务停止、等待退出并处理文件系统后再完成关机或重启，仍可能存在超时和业务中断。`shutdown -h now` 在本课 systemd 环境中请求立即关机：小写 `-h` 与 halt（停止系统）相关，在这里默认执行 poweroff（关机断电），不要将它理解为仅停止内核而保留供电；`now` 是时间参数，表示立即。`shutdown -r +5` 表示五分钟后重启，小写 `-r` 是 reboot，`+5` 表示从现在起五分钟；`shutdown -c` 取消待执行的关机安排，小写 `-c` 是 cancel；`reboot` 请求重启。它们会影响整台共享服务器，本课只辨析，不实际执行。[shutdown 手册](https://www.freedesktop.org/software/systemd/man/latest/shutdown.html)

> [!question]- ⏸ 停一下自测：管理员只想让服务器以后默认进入 multi-user.target，同时保持当前服务与 SSH 会话不变，应选择 set-default 还是 isolate，为什么？
> 核对：【得分点】① 选择 `set-default`；② 它改变后续启动的默认目标，不立即隔离当前运行环境，`isolate` 则会立即调整运行中的 Unit 集合。

<!-- KP: LX-RHCSA-01 -->
### 二、托管的两个问题：进程归谁管，启动到哪一步才算完成

**用途与直觉**：PID 文件像只登记负责人姓名，cgroup 像登记整个班组。负责人退出或进程派生子进程后，仅靠一个 PID 很容易漏掉仍在运行的成员。

systemd 是 system daemon，即系统守护管理器；`cgroup` 是 control group，即控制组。systemd 为服务组织控制组，进程派生的子进程通常继承组成员关系，因此可以按组统计资源、施加限制和清理进程，而不是只追踪一张 PID 纸条。[资源控制机制](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html)

默认 `KillMode=control-group` 下，停止服务会处理控制组中的剩余进程：通常先发送 `SIGTERM`，允许程序清理；超时仍未退出时再按配置升级处理。控制组不是权限隔离的保险箱，特权进程迁移、特殊配置以及不可中断睡眠等情况都会影响结果，不能承诺“任何进程立即杀光”。[服务停止机制](https://www.freedesktop.org/software/systemd/man/latest/systemd.kill.html)

`MemoryMax=128M` 为服务控制组设置内存硬上限，`M` 在这里按 1024 的幂换算，所以是 `134217728` 字节。它限制组内相关进程的合计用量，不是给每个进程分别分配 128M，也不是预留内存。达到上限后会尝试回收；无法控制在限额内时可能发生组内 OOM。本课读取配置，不制造内存耗尽。

**启动完成也需要约定**：像区分“已派人出发”“已进店”“已经可以接单”，`Type=` 决定 systemd 把哪一步视为启动完成。本课讲五种常用类型，并非 systemd 只有这五种。

- `simple`，简单型：创建服务进程后即可继续启动后续 Unit，不等待程序本体执行成功。常见配置中省略 `Type=` 时采用它；启动命令返回成功仍可能紧接着出现执行失败。
- `exec`，执行型：等待执行程序本体的 `execve()` 成功后再视为启动完成，更及时发现路径、权限等执行阶段错误；仍不等待程序完成初始化或监听端口。本课的前台 Python 服务使用它。
- `forking`，派生型：用于会自行后台化的传统程序，等待启动父进程退出，再跟踪留下的守护进程；通常配 `PIDFile=` 帮助识别主进程。它不是“程序只要有子进程就要选”的类型。
- `oneshot`，一次型：等待启动命令执行完毕，适合完成工作就退出的任务。默认完成后可回到 `inactive`；配 `RemainAfterExit=yes` 可保留 `active (exited)` 状态，这不代表仍有工作进程。定时启动的一次性任务常用它，但 timer 并不强制只能配它。
- `notify`，通知型：程序完成初始化后主动发送 `READY=1` 通知，再视为启动完成；程序必须实现相应通知协议，不能只改类型就获得就绪检测。[五种类型的定义与边界](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)

**最小观察**：下列属性查询不启动服务。`show` 输出管理器中的属性，`-p` 是 property，限定属性名；`MainPID` 是主进程 PID，`ControlGroup` 是服务控制组路径，`ActiveState` 是管理状态。服务尚未创建或运行时，可能出现未找到、`inactive` 或 PID 为 `0`。

命令，执行位置：练习服务器 Bash；在完成任务 1 后用于观察。

```bash
systemctl show -p MainPID,ControlGroup,ActiveState demo-app.service
```

预期现象：已运行时主进程 PID 通常为正整数，并显示控制组路径和 `ActiveState=active`；具体 PID 不固定。这个结果仍不能单独证明 HTTP 首页正确。

> [!question]- ⏸ 停一下自测：demo-app.service 使用 Type=exec，启动后显示 active，但程序稍后才开始监听 9000；active 能否证明 HTTP 请求已可成功，为什么？
> 核对：【得分点】① 不能；② `exec` 只等待程序本体执行成功，不等待端口绑定或业务初始化，HTTP 是否可用还需要实际请求验证。

### 三、读懂 Unit：把启动合同写成三段

**用途与直觉**：Unit 是管理器能理解的一份“工作合同”，`.service` 后缀说明它描述服务。合同分成“和谁协作”“如何干活”“怎样加入开机计划”三部分，比把一长串后台命令藏在终端历史里更容易复查。

下面是结构示意，**这是配置片段，不是命令，也不是本课完整配置**；完整配置只放在实操任务中。

```ini
[Unit]
Description=Practice service

[Service]
Type=exec

[Install]
WantedBy=multi-user.target
```

`[Unit]` 写通用描述与依赖关系。`Description=` 是可读说明；`After=network.target` 表示当两个 Unit 都被调度时，本服务排在该 target 之后，不负责拉起它，也不保证网络已可访问。本课仅绑定本机回环地址，不依赖外网初始化。

`[Service]` 写运行方式：

- `User=` 指定进程使用的账号身份；管理员安装 Unit，不等于程序必须以 root 运行。
- `WorkingDirectory=` 指定工作目录。目录不存在或服务账号无法逐级进入时，可能在执行程序前就失败；本课 HTTP 服务会从这里提供文件。
- `ExecStart=` 指定启动程序及参数。默认不经过交互式 Shell，不自动理解 `&`、管道和 `>` 等 Shell 操作符；本课让 Python 保持前台运行，由 systemd 负责后台托管。
- `Restart=on-failure` 在符合失败条件时尝试重启；`RestartSec=3` 表示重试前等待 3 秒。手动停止不会因此立即拉起，反复失败还可能触发启动频率限制，不能用无限重启代替排错。
- `MemoryMax=128M` 是控制组资源限制，含义见上一节。

本课程序为 `/usr/bin/python3 -m http.server 9000 --bind 127.0.0.1`：`-m` 是 module，把 `http.server` 模块当程序运行；`9000` 是端口；`--bind` 指定绑定地址。`127.0.0.1` 是本机回环地址，所以只供服务器本机访问，不能在 Windows 浏览器里把自己的 `127.0.0.1` 当成服务器地址。它是练习文件服务器，不用于生产部署，也不要把私钥等敏感文件放进站点目录。

`[Install]` 描述启用时怎样建立关联。`WantedBy=multi-user.target` 使 `enable` 可以在该 target 的依赖目录中建立链接，让服务以后随目标启动；仅写入这一行不会立即启动。`After=` 管先后顺序，`WantedBy=` 在启用时建立拉入关系，两者不能互相替代。[Unit 结构与依赖说明](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html)

**最小观察**：`systemctl cat` 中的 `cat` 是连接并显示文件内容，用来查看 Unit 主文件及 Drop-in 来源；它显示磁盘上的文件，不能替代下一节的运行属性核对。

命令，执行位置：练习服务器 Bash；在完成任务 1 后使用，只读。

```bash
systemctl cat demo-app.service
```

预期现象：显示来源路径及配置内容；若出现额外覆写片段，应一起阅读，不能只看自己写的主文件。

> [!question]- ⏸ 停一下自测：demo-app.service 已写入 WantedBy=multi-user.target，但管理员只执行了 start；它是否已经获得开机自启关联，为什么？
> 核对：【得分点】① 没有仅凭 `start` 获得自启关联；② `start` 启动当前服务，`enable` 才按 `[Install]` 建立关联，二者是不同维度。

### 四、配置生效与服务验证：分清文件、管理器和业务三个层次

**用途与直觉**：磁盘配置像纸质规章，管理器持有的是已读入的版本，运行中的程序又有自己的状态。修改纸张，不会自动让所有层次同步改变。

**第一层：配置来源。** 对本课涉及的普通系统服务主文件，同名文件通常按 `/etc/systemd/system/` 管理员配置 > `/run/systemd/system/` 运行时配置 > `/usr/lib/systemd/system/` 软件包配置选择。这里是常用路径的教学简化，并非完整搜索路径。不要直接修改软件包提供的文件，否则升级可能覆盖改动。

局部修改使用 Drop-in，即补充覆写片段。`systemctl edit` 会为指定服务编辑类似 `/etc/systemd/system/demo-app.service.d/override.conf` 的文件；只覆盖需要调整的项，保留主文件其余内容。例如句柄限制的最小配置如下，**这是文件片段，不是命令，本课无需实际添加**：

```ini
[Service]
LimitNOFILE=65535
```

同名 Drop-in 按目录优先级选择，不同文件名的片段通常按字典序合并；因此不能把“`/etc` 优先”误解成“它的任何一行永远压过所有其他文件”。标量可被后续赋值覆盖，列表类设置可能累加，具体规则见附录。[配置加载与合并依据](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html)

**第二层：谁启动进程，谁给它初始限制。** `/etc/security/limits.conf` 通常由 PAM 的 `pam_limits` 会话模块读取，不是全系统所有进程自动订阅的配置。常规系统级服务由 PID 1 启动，不经过交互登录会话的这条配置路径，因此修改登录会话限制不会自动改变服务限制。服务可用 `LimitNOFILE=` 指定打开文件描述符上限；重启后再读当前主进程的 `/proc/<PID>/limits`，才能确认进程实际拿到的值。PAM 也能用于某些非交互会话，不能概括成“只对 SSH 登录有效”。[PAM 限制机制](https://man7.org/linux/man-pages/man8/pam_limits.8.html) · [systemd 执行环境与限制](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)

**第三层：操作对象不同，生效方式就不同。**

> [!multi-column]
> > [!note] 管理器重读 Unit
> > `daemon-reload` 让 systemd 重读 Unit、重新计算依赖；daemon 是守护进程，reload 是重新加载。它不会仅因重读就重启现有业务进程。
>
> > [!note] 业务重载或重启
> > `reload` 请求服务按已实现的协议重读业务配置；`restart` 停止后重新启动，会造成服务中断。两者都不能替代 Unit 改动后的 `daemon-reload`。

修改本课 Unit 文件的常规顺序是：**静态校验 → daemon-reload → 对本课练习服务启动或重启 → 检查运行属性、监听地址和 HTTP 响应**。首次安装用 `enable --now`，其中 enable 建立自启关联，`--now` 表示同时立即执行相应启停动作；已有进程需要应用启动参数等变更时使用 `restart`。

`systemd-analyze verify` 是另一条主角命令：它解决“文件写错后直接启动”的问题；输入 Unit 文件路径，输出字段、依赖和可执行文件等静态诊断；本课用它在安装启用前拦截错误。analyze 是分析，verify 是核验。**静态通过不保证端口空闲、运行期权限正确或 HTTP 可用**。[verify 的检查范围](https://www.freedesktop.org/software/systemd/man/latest/systemd-analyze.html)

**reload 不是 SIGHUP 的别名。** 管理器可以执行 Unit 中的 `ExecReload=`，也可以采用服务支持的通知协议；真正能否重载取决于程序实现。部分守护进程约定收到 `SIGHUP` 就重读配置，但信号本身不负责读配置。普通、未额外安装信号处理器的 `python3 -m http.server` 没有该重载约定，未捕获的 `SIGHUP` 默认终止进程，因此本课不添加 `ExecReload=/bin/kill -HUP $MAINPID`。即使配置了自动重启，重新拉起也不是热重载。[服务重载接口](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)

最后把检查分成三件事：`is-active` 看管理状态；`ss -tln` 看 TCP 监听地址，`-t` 是 TCP、`-l` 是 listening、`-n` 用数字显示；`curl` 发出实际 HTTP 请求。`curl -fsS` 中 `-f` 让 HTTP 4xx/5xx 通常按失败处理，`-s` 隐藏进度，`-S` 在静默模式下仍显示错误；本课再用 `--max-time 3` 把整个请求限制在三秒以内，避免无限等待。HTTP 200 仍需核对正文，才能排除请求到了错误页面。

**实操前的工具定位。** 像先确认工具箱里有没有所需工具，Bash 内建命令 `command` 可查询命令将如何被找到；本课只使用查询形式，不用它启动服务。语法为 `command -v 名称 [名称…]`：小写 `-v` 请求显示命令的解析结果，其后必须给出至少一个待查询的命令名；多个名称用空格分开。外部程序通常显示路径，内建命令或函数可能只显示名称，因此它不是“所有结果一定都是磁盘路径”的保证，也不证明工具版本和运行权限均满足要求。

命令，执行位置：练习服务器 Bash；只读的最小示范。

```bash
command -v systemctl
```

预期现象：已安装且能被当前 Shell 找到时，通常打印 `systemctl` 的路径；找不到时通常没有该名称的输出并返回非零退出码。实操中对多个工具查询时，要逐项确认都有对应结果，不只看最后一次退出码。Unit 使用的是写明的绝对路径，还需单独确认该路径可执行。

**常见错误与修正方向。** 把 `enable` 当成当前已启动，会遗漏即时启动；只做 `daemon-reload` 就期待启动参数改变，会继续运行旧进程；在 `ExecStart=` 后加 `&` 或重定向符号，会误把 Shell 语法交给程序；把前台 Python 服务设为 `forking` 或不支持通知却设为 `notify`，会让实际行为与启动完成约定不匹配。遇到这些情况，先根据 Unit 结构和操作语义修正本课配置，再静态校验并按生效顺序处理；具体错误状态和排障命令集中在文末折叠附录，不以反复重启掩盖原因。

> [!question]- ⏸ 停一下自测：管理员修改了 demo-app.service 的 ExecStart 并通过静态校验，为什么只执行 daemon-reload 还不足以让已经运行的程序采用新启动参数？
> 核对：【得分点】① `daemon-reload` 更新管理器读取的 Unit 定义，不替换现有进程；② 还要对本课练习服务执行 `restart`，再核对运行状态与 HTTP 响应。

## 实操任务
### 实操范围与执行前检查

以下是供学习者操作的任务说明，本次内容更新不会连接服务器、执行任务或生成通过结论。保留任务 1、任务 2，以及 `~/practice/14/unit-status.txt` 的原有验收接口。

> [!warning] 安全范围
> 只创建本课独立服务 `demo-app.service`，仅使用 `127.0.0.1:9000` 和 `MemoryMax=128M`。不停止、重启或改动宿主机已有业务服务，不改引导器、默认 target、SSH、防火墙，也不执行关机或重启。下面所有命令均在练习服务器 Bash 执行。

《准备》记录的练习账号对应本课原配置中的 `duanzekun`，但历史记录不等于当前环境。操作前先核对身份与家目录。

命令，执行位置：练习服务器 Bash；只读。

```bash
id -un
```

预期现象：本课既有配置要求账号为 `duanzekun`。若不同，先停止，不要继续把文件写进另一个账号的目录。

命令，执行位置：练习服务器 Bash；只读。

```bash
printf '%s\n' "$HOME"
```

预期现象：与 Unit 中工作目录对应，本课应为 `/home/duanzekun`。不一致时不要直接复制既有配置。

命令，执行位置：练习服务器 Bash；只读。

```bash
command -v systemctl systemd-analyze python3 curl ss
```

预期现象：各命令都有路径；另外确认 Unit 所用的 `/usr/bin/python3` 可执行。缺少工具时暂停，不把安装操作混入本课练习。

命令，执行位置：练习服务器 Bash；只读。

```bash
test -x /usr/bin/python3
```

预期现象：成功时没有输出；紧接着查看 `$?` 应为 `0`，非 `0` 时停止。

命令，执行位置：练习服务器 Bash；只读。

```bash
systemctl cat demo-app.service
```

预期现象：首次练习可能提示未找到，此时允许继续新建；若已经显示主文件或 Drop-in，先停止新建流程，保留并查清现有内容，不能直接覆盖。

命令，执行位置：练习服务器 Bash；只读。

```bash
ss -tln
```

预期现象：检查是否已经存在监听 9000 的地址，包括 `127.0.0.1:9000`、`0.0.0.0:9000` 和 `[::]:9000`。若被占用，暂停查明归属，不停止占用者，也不擅自换验收端口。

### 任务 1：编写并启用独立练习服务

**先独立完成安全的文件准备。** 创建 `~/practice/14/webroot`，将首页内容 `<h1>Demo App 9000 OK</h1>` 写入其中的 `index.html`。下面是待补全模板，不要原样执行；只需补出两行已学命令。

```text
# TODO：创建 ~/practice/14/webroot，父目录不存在时一并创建
# TODO：将指定首页内容和换行写入 webroot/index.html
```

预期产物：目录及首页文件存在，内容与要求一致；这些命令通常成功时没有输出。若目标文件已存在，先查看，避免覆盖自己保留的内容。

> [!warning] 写入与启动前预测
> 若把 `/usr/bin/python3` 错写成不存在的路径，失败发生在程序本体执行阶段还是 HTTP 请求阶段？若不写 `--bind 127.0.0.1`，监听范围可能怎样变化？先作预测，再对照完整配置；不要通过故意改坏运行服务来验证。

**安装完整 Unit。** 只有在前面的身份、路径、端口和同名服务检查满足条件时，才进行新建。`tee` 接收标准输入并写文件；`sudo` 只给写入系统目录的动作提权，服务本身仍按 `User=` 运行。`<<'EOF'` 到 `EOF` 是交给 `tee` 的文件内容，带引号的分隔符防止 Shell 展开其中变量；`>/dev/null` 只隐藏 `tee` 回显，不隐藏错误。

命令，执行位置：练习服务器 Bash；以下是一个完整命令块，包含要写入的配置。

```bash
sudo tee /etc/systemd/system/demo-app.service >/dev/null <<'EOF'
[Unit]
Description=Practice Demo HTTP App (127.0.0.1:9000)
After=network.target

[Service]
Type=exec
User=duanzekun
WorkingDirectory=/home/duanzekun/practice/14/webroot
ExecStart=/usr/bin/python3 -m http.server 9000 --bind 127.0.0.1
Restart=on-failure
RestartSec=3
MemoryMax=128M

[Install]
WantedBy=multi-user.target
EOF
```

预期现象：成功通常没有输出；出现权限或写入错误就停止，不继续启用。

**先校验，再启用。** 每步成功后才执行下一步。静态检查有诊断时先阅读并解决；即使退出码为 `0`，也不应忽略与本课配置有关的警告。

命令，执行位置：练习服务器 Bash；静态检查。

```bash
sudo systemd-analyze verify /etc/systemd/system/demo-app.service
```

预期现象：配置及相关依赖无问题时通常没有输出，退出码为 `0`；这不是运行期成功证明。

命令，执行位置：练习服务器 Bash；重读 Unit。

```bash
sudo systemctl daemon-reload
```

预期现象：成功通常没有输出，此时尚未仅因重读而启动服务。

命令，执行位置：练习服务器 Bash；仅启用并启动本课服务。

```bash
sudo systemctl enable --now demo-app.service
```

预期现象：首次启用可能打印建立符号链接的信息，启动失败则显示错误。它不保证 HTTP 已可访问。

**独立拼装三层观察命令。** 分别检查管理状态、TCP 监听和 HTTP 正文，不要用其中一项替代其余两项。

待补全模板，不是可直接执行的命令：

```text
systemctl TODO demo-app.service
ss TODO
curl TODO http://127.0.0.1:9000/
```

完成条件：管理状态为 `active`；看到 `127.0.0.1:9000`，且没有把该练习服务暴露到所有地址；HTTP 返回的首页包含 `Demo App 9000 OK`。这些是待观察条件，不是预填结果。若失败，保留错误信息，按文末附录定位，不去重启其他服务。

> [!example]- 🔑 标准答案与逐行解析
> 先尝试完成目录和查询模板；需要时再展开。在 Obsidian 阅读视图中使用代码块复制按钮，避免带入引用符号。下列命令均在练习服务器 Bash 执行。
>
> 命令：创建目录。
> ```bash
> mkdir -p ~/practice/14/webroot
> ```
> `-p` 在需要时创建父目录，成功通常没有输出。
>
> 命令：写入首页，目标文件不存在或已确认允许覆盖时执行。
> ```bash
> printf '<h1>Demo App 9000 OK</h1>\n' > ~/practice/14/webroot/index.html
> ```
> `>` 将内容写入文件并覆盖旧内容，`\n` 输出换行；成功没有终端输出。
>
> 系统目录写入、静态校验和启用步骤使用任务正文中的完整规程，不另复制第二套。
>
> 命令：查看管理状态。
> ```bash
> systemctl is-active demo-app.service
> ```
> 预期输出为 `active`，该命令此时退出码为 `0`。这只回答管理状态。
>
> 命令：查看监听。
> ```bash
> ss -tln
> ```
> 预期现象：找到 `127.0.0.1:9000`；端口存在还不能说明首页正确。
>
> 命令：请求首页。
> ```bash
> curl -fsS --max-time 3 http://127.0.0.1:9000/
> ```
> 预期输出，以下是打印结果，不要复制执行：
> ```html
> <h1>Demo App 9000 OK</h1>
> ```
> 非零退出码或正文不符时，任务尚未达到条件，不能仅凭 `active` 判完成。

### 任务 2：核对限制并保存可复查快照

目标仍是生成 `~/practice/14/unit-status.txt`，保留 `MainPID`、`MemoryMax`、`ActiveState` 和进程实际的 `Max open files` 行。`MemoryMax` 是控制组内存限制；`Max open files` 是进程文件描述符限制，两者不是同一种机制。

先独立补全以下两处，**这是待补全模板，不要直接执行**：

```text
systemctl show -p TODO demo-app.service > ~/practice/14/unit-status.txt
MPID=$(systemctl show -p MainPID --value demo-app.service)
# 确认 MPID 是正整数且对应 /proc 目录存在，再补下一行
# TODO：从 /proc/${MPID}/limits 筛出 Max open files，追加到 unit-status.txt
```

`--value` 只输出属性值，不带 `MainPID=` 前缀；`$(...)` 把命令输出保存进变量。服务未运行时 `MainPID` 可能为 `0`，不能继续照读 `/proc/0/limits`。进程也可能在查询之间退出，若文件突然不存在，应重新检查服务状态，而不是编造 PID 或手填限制值。

完成条件：快照包含 `ActiveState=active`、`MemoryMax=134217728` 和实际读取的 `Max open files` 行。不要把句柄上限预填成 `1024` 或 `65535`；本课未要求修改 `LimitNOFILE=`，实际值以当前进程为准。读到内存配置值只能证明配置属性，不等于已经用压力实验验证过 OOM 行为。

**项目交付归档也属于任务 2。** 将实际 Unit 文件和快照保存到服务器项目证据目录 `~/practice/project/evidence/14/`，保留原始验收文件。再由学习者把对应内容归档到本库 `项目/证据/14/`，并在 [[学习/linux运维/项目/里程碑/M3-自动化巡检]] 第 14 课产出记录中补充实际路径与观察；尚未成功的项目如实保留为待处理，不预写“通过”。服务器目录与 Windows 上的 Obsidian 库不会自动互相同步。

> [!example]- 🔑 标准答案与逐行解析
> 下列命令均在练习服务器 Bash 执行；折叠块请从阅读视图代码块复制按钮复制。
>
> 命令：保存属性。
> ```bash
> systemctl show -p MainPID,MemoryMax,ActiveState demo-app.service > ~/practice/14/unit-status.txt
> ```
> 成功时没有终端输出，因为输出已重定向到文件；属性行顺序不作为判断依据。
>
> 命令：保存当前主进程 PID。
> ```bash
> MPID=$(systemctl show -p MainPID --value demo-app.service)
> ```
> 成功时没有输出，变量仅保存在当前 Shell。若换了终端，需要重新获取。
>
> 命令：先检查 PID，再追加当前进程限制。
> ```bash
> if [[ "$MPID" =~ ^[1-9][0-9]*$ ]] && [[ -r "/proc/${MPID}/limits" ]]; then
>     grep 'Max open files' "/proc/${MPID}/limits" >> ~/practice/14/unit-status.txt
> else
>     printf '%s\n' '未取得可读取的运行中主进程；停止记录并检查服务状态。' >&2
> fi
> ```
> 此处 `[[ ]]` 是 Bash 条件语法，正则要求正整数，`-r` 检查文件可读；`>>` 追加而不覆盖前面的属性。正常追加时没有输出，异常分支打印提示。检查与读取之间仍可能发生进程退出；出现读取错误时不要把快照当作完成。
>
> 命令：查看实际文件。
> ```bash
> cat ~/practice/14/unit-status.txt
> ```
> 预期现象：显示三个属性和一行实际进程限制；PID、软限制与硬限制数值均以输出为准。
>
> 命令：创建服务器项目证据目录。
> ```bash
> mkdir -p ~/practice/project/evidence/14
> ```
> 成功通常没有输出。
>
> 命令：保存本次 Unit 副本。
> ```bash
> cp -i /etc/systemd/system/demo-app.service ~/practice/project/evidence/14/demo-app.service
> ```
> `-i` 是 interactive，遇到同名文件先询问；先保留需要的历史证据，再决定是否覆盖。正常新建副本没有输出。
>
> 命令：保存本次状态副本。
> ```bash
> cp -i ~/practice/14/unit-status.txt ~/practice/project/evidence/14/unit-status.txt
> ```
> 含义同上。归档的是自己的真实输出，不是教材预期文本；本库归档与里程碑记录由学习者按实际结果补充。

### 退出练习或启动失败时的恢复后路

只想撤销本次新建服务的运行与自启时，使用下面命令。**这会停止练习 HTTP 服务，不适用于其他服务**；确认无需继续保留运行状态后再执行。

命令，执行位置：练习服务器 Bash。

```bash
sudo systemctl disable --now demo-app.service
```

预期现象：停服并移除其自启关联，可能打印移除链接的信息；Unit、首页和证据文件仍保留。再查看 `is-active`，预期不再为 `active`。若本课新建 Unit 尚未被成功加载，撤销命令可能提示未找到，应结合实际状态处理，不删除无关文件。

对于已经安装但内容写错的本课 Unit，修正后重新按“静态校验 → daemon-reload → restart 本课服务 → 三层观察”的顺序处理，不靠整机重启碰运气。本文仅保留既有验收入口说明：完成操作后可使用 Ctrl+Shift+S →「🧪 验收」；本次不启动验收、不改写结果或掌握状态。

### 自动验收
![[学习/linux运维/实操/14-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 下一步衔接
把服务交给 `systemd` 托管之后，下一课 [[学习/linux运维/章节/15-journalctl与logrotate]] 将教你如何用 `journalctl` 捞取服务日志，并用 `logrotate` 防止日志把磁盘撑爆。

## 排障与扩展附录
> [!note]- 版本与启动链边界：按实际安装裁决
> Ubuntu 26.04 官方发布说明将 Dracut 列为默认 initramfs 基础设施，同时说明 `initramfs-tools` 仍受支持。因此可以讲发行版默认变化，但不能仅凭版本号认定某台升级或云镜像机器必然使用哪个生成器；本次没有对服务器作这项实测，也不安排切换或重建。[Ubuntu 26.04 发布说明](https://documentation.ubuntu.com/release-notes/26.04/summary-for-lts-users/)
>
> UEFI 不强制使用 GRUB，部分平台可以使用其他引导器或直接加载内核。本课目标中的链路是常见 GRUB 启动模型，不是所有 Linux 的唯一启动路径。GRUB 的部分目录命名和生成命令也随发行版变化；Ubuntu 的 `update-grub` 不应直接套用到其他发行版。
>
> 参考的 systemd 在线手册为滚动最新版，不等于练习机的已安装版本。若需要定位版本，可在练习服务器 Bash 用下列只读命令：
> ```bash
> systemctl --version
> ```
> 预期现象：打印已安装版本和构建特性，不要求与在线手册页头相同；具体功能以本机手册和静态诊断为准。本课不依赖在线手册中新增加的高级功能。

> [!note]- Drop-in 合并：先看来源，再判断最终值
> `systemctl edit demo-app.service` 用于编辑局部覆写，通常保存到 `/etc/systemd/system/demo-app.service.d/override.conf`；正常保存后该命令会重载管理器配置，但不会仅因此重启业务。手工编辑文件时仍需显式 `daemon-reload`。
>
> 主文件按搜索路径选择，Drop-in 再与主文件合并。相同文件名的片段由高优先级目录胜出，不同文件名按排序参与合并；标量、列表和特殊字段的处理不同。不要把某项没有变化直接归因于“systemd 没读到文件”。
>
> 特别是替换 `ExecStart=` 时，通常先用空赋值清除旧启动命令，再写新值。以下只是文件片段，不是命令，也不是要求修改本课服务：
> ```ini
> [Service]
> ExecStart=
> ExecStart=/absolute/path/to/program
> ```
> 先用 `systemctl cat` 查看文件来源，再用 `systemctl show -p 属性名 服务名` 查看管理器属性；文件已修改、管理器已读入、现有进程已重新启动是三个不同事实。[Unit 合并规则](https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html)

> [!note]- 辅助命令三问与速查
> **启动诊断**：`dmesg` 为观察内核消息而存在，输入查询选项、输出环形缓冲区消息，运维中用于定位驱动和内核异常；`journalctl` 为查询集中日志而存在，输入启动等过滤条件、输出有权读取的日志，本课只使用 `-b`。权限不足不等于没有故障或没有日志。
>
> **HTTP 请求**：`curl` 名称关联 URL 数据传输，用于在终端发请求，输入 URL 和选项、输出响应及错误信息，本课用于确认真实 HTTP 路径。`-fsS --max-time 3` 结合失败退出码、清晰错误与时间上限；一次请求成功不证明长期可用、外网可达或生产安全。
>
> **文件写入**：`tee` 为同时写标准输出和文件而存在，输入标准输入数据、写出内容，本课配合 `sudo` 安装 Unit；它不是文本编辑器，不会替你检查内容。带引号的 heredoc 边界用于保护原文，复制时必须包含完整起止行。
>
> **会话通知**：`wall` 是 write all，可向登录用户的终端广播维护通知；它不能替代工单通知，也不能保证所有用户都看到。`shutdown` 可带广播消息安排关机或重启，但本课不实际演练整机操作。
>
> 下表是已讲接口的速查，含占位符的内容不是可直接复制的命令。
>
> | 接口 | 含义与边界 |
> | --- | --- |
> | `systemctl start <svc>` | 启动当前服务，不创建自启关联 |
> | `systemctl stop <svc>` | 停止当前服务，不移除自启关联 |
> | `systemctl enable --now <svc>` | 建立自启关联并立即启动；不是业务探活 |
> | `systemctl disable --now <svc>` | 移除自启关联并立即停止 |
> | `systemctl restart <svc>` | 停止后再启动；会中断服务 |
> | `systemctl reload <svc>` | 使用服务实际支持的业务重载接口 |
> | `systemctl daemon-reload` | 重读 Unit 与依赖，不自动替换运行进程 |
> | `systemctl is-active --quiet <svc>` | `--quiet` 不打印状态；对本课单个服务以退出码判断管理状态 |
> | `systemctl is-enabled <svc>` | 查看启用状态，不证明服务当前正在运行 |
> | `systemctl show -p MainPID --value <svc>` | 仅输出主进程 PID 值，可能为 `0` |
> | `systemctl get-default` | 查询默认启动 target |
> | `systemctl set-default <target>` | 设置后续默认启动目标，不立即隔离 |
> | `systemctl isolate <target>` | 立即调整运行集合，可能中断 SSH；本课不执行 |

> [!warning]- 排障与扩展附录：按失败层次定位，不先改宿主机
> **第一步先保留现场。** `status` 提供摘要，`--no-pager` 不进入分页器，`-l` 是 full，尽量完整显示行。命令，执行位置：练习服务器 Bash；只读。
> ```bash
> systemctl status --no-pager -l demo-app.service
> ```
> 预期现象：显示加载来源、活动状态、主进程及可见诊断。服务失败时命令可能返回非零；这是状态信息，不代表查询工具坏了。贴回输出前先脱敏。
>
> **执行阶段失败**：`203/EXEC` 表示执行程序本体的步骤失败，常见原因包括程序不存在或不可执行；不是所有错误都对应它。不存在或无法进入工作目录可能出现 `200/CHDIR`，账号设置失败可能出现 `217/USER`。它们提示排查层次，不要求机械背诵所有数字。[执行错误状态说明](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)
>
> **端口占用**：若程序报告 `Address already in use`，用已讲的监听查询确认占用情况；不要杀掉未知 PID，不改 80、8080、3306 等已有服务，也不要为绕过验收擅自换端口。
>
> **active 但 HTTP 不符**：核对绑定地址、`WorkingDirectory`、首页内容及请求正文。`ExecStart` 成功执行不证明请求到的是正确服务，HTTP 状态成功也不证明正文满足要求。
>
> **不断重启**：`RestartSec=3` 只是延迟重试，不能修复配置。先停本课服务再排查；修复根因后，若仍提示启动频率限制，可用 `systemctl reset-failed` 清除失败与频率计数，再尝试启动，不能反复清计数掩盖故障。命令，执行位置：练习服务器 Bash；仅在修复根因后针对本课服务使用。
> ```bash
> sudo systemctl reset-failed demo-app.service
> ```
> 预期现象：通常没有输出；它本身不启动服务。
>
> **重载陷阱**：没有实现 reload 接口的程序，不应为通过某个操作而硬加 `kill -HUP`。普通 Python HTTP 服务收到未处理的 `SIGHUP` 会退出；某些信号对 `Restart=on-failure` 还可能被视作干净终止，因此更不能假设它一定会自动恢复。
>
> **限制快照**：`MemoryMax=134217728` 来自服务资源配置，`Max open files` 来自实际进程；文件里有这两行，不等于压力测试成功或用户已经掌握。PID 变化后应重新取当前 PID，不沿用旧值。
>
> **现有验收的边界**：[[学习/linux运维/实操/14-验收结果]] 是原有结果入口。检查脚本关注文件、状态、监听、HTTP 与快照字段；不能把它的标题或通过数扩大解释为已验证所有 `Type=`、完整 Drop-in 规则、OOM 行为或开机自启后的真实重启结果。本次未运行该脚本。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录

## 本课回执（学完后勾选）
> 下面是本课按标准必须讲到的知识点。讲清楚了就勾选，没讲清楚就在后面写“没讲清：……”。
- [ ] LX-101.2-01 Linux 启动全流程（UEFI/GRUB → Kernel → initramfs → systemd）与启动日志（`dmesg`、`journalctl -b`）（讲清）
- [ ] LX-101.3-01 systemd target（运行级别替代）与安全关机/重启（`systemctl isolate/set-default`、`shutdown`、`reboot`）（讲清）
- [ ] LX-102.2-01 GRUB 2 引导配置结构（`/etc/default/grub`、`update-grub`）（讲清）
- [ ] LX-RHCSA-01 systemd 服务单元管理（`systemctl`、Unit 结构、`Type=`、Drop-in 覆写、`reload` vs `restart`、`systemd-analyze verify`）（详讲）
