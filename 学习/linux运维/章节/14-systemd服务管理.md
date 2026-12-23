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

<!-- KP: LX-101.2-01 -->
<!-- KP: LX-102.2-01 -->
<!-- KP: LX-101.3-01 -->
### 零、前置全景：Linux 启动链、GRUB 2 与 `systemd` Target（3 分钟看懂 PID 1 从哪来）
- **Linux 启动全流程（`LX-101.2-01`）**：按下电源后按 **UEFI/BIOS → 引导器 GRUB 2 → 加载 Linux 内核（Kernel）与临时内存根文件系统 `initramfs` → 挂载真实根分区 `/` → 启动 1 号进程 `systemd`（PID 1）** 依次交棒。排查开机异常或内核级报错（如 OOM、磁盘 I/O 错）时，用 `dmesg -T` 看内核环缓冲区日志，用 `journalctl -b` 看本次开机以来的系统日志。
  - **Ubuntu 26.04 差异**：Ubuntu 26.04 由 `dracut` 替代传统 `initramfs-tools` 生成 `initramfs` 镜像。
- **GRUB 2 引导配置（`LX-102.2-01`）**：管理员不直接改 `/boot/grub/grub.cfg`，而是改 `/etc/default/grub`（如内核启动参数 `GRUB_CMDLINE_LINUX`），再执行 `sudo update-grub` 重新生成配置（RHEL 系对应 `grub2-mkconfig`）。
- **`systemd` Target 与安全关机/重启（`LX-101.3-01`）**：现代 Linux 用 **target** 取代老式 SysVinit 运行级别——无图形服务器默认是 `multi-user.target`（相当于旧 runlevel 3），桌面是 `graphical.target`，紧急排障是 `rescue.target`。查看默认目标用 `systemctl get-default`，切换用 `systemctl set-default` / `systemctl isolate`；安全关机/重启优先用 `sudo shutdown -h now`（`-h` = halt 停止系统并关机，`now` 立即执行）或 `sudo reboot`（会先优雅通知服务停止并刷盘）。

<!-- KP: LX-RHCSA-01 -->
### 一、`systemd`（PID 1）与 `cgroup` 进程牢笼 + 五种 `Type=`

**生活类比**：传统 SysV init 像只记了包工头手机号（PID 文件）的甲方——包工头跑路了，工地上剩下的小工（孤儿子进程）还在偷吃电，你根本停不干净。而 **`systemd`（系统 1 号大管家）** 为每个服务建了一间透明玻璃房（Linux 内核 **`cgroup` 控制组**），主进程和它生出来的全部子进程统统关在同一个 `cgroup` 里，统计 CPU/内存（如 `MemoryMax=128M`——注意它是**硬上限**，超过触发回收或 OOM，不是预留内存！）和停止服务时一个都逃不掉！

**五种 `Type=` 怎么选（核心问题：systemd 怎么知道你的程序真正启动好了？）**：
- `simple`（默认）：一拉起 `ExecStart` 就立刻算 `active`，哪怕二进制路径拼错也要等下一毫秒才报错；
- `exec`（现代前台常驻推荐）：等内核真正 `execve()` 成功启动程序本体后再标 `active`，比 `simple` 更早发现路径/权限错（`203/EXEC`）；
- `forking`：老式守护进程（如传统 Nginx）自己后台化、父进程退出子进程留驻，通常需配 `PIDFile=`；
- **`oneshot`**：跑完即退的一次性脚本（如巡检、初始化，配合 `systemd.timer` 必选！）；
- `notify`：程序自己调 `sd_notify()` 主动向 systemd 汇报“我初始化完毕可以接客了”（如现代 MariaDB/PostgreSQL）。

---

### 二、三层配置优先级、Drop-in 覆写、`limits.conf` 失效真相与 `SIGHUP` 陷阱

1. **三层配置目录优先级**：`/etc/systemd/system/`（管理员手写，**最高**） > `/run/systemd/system/`（运行时） > `/usr/lib/systemd/system/`（软件包自带，**严禁直接改**，一 `apt upgrade` 就会被覆盖！）。修改包自带服务统一用 **`sudo systemctl edit <服务名>`** 生成 Drop-in 局部覆写片段。
2. **为什么 `/etc/security/limits.conf` 对 `systemd` 服务无效？** `limits.conf` 归 **PAM（可插拔认证模块）** 管，只对通过 SSH/终端交互登录的会话生效；`systemd` 后台服务由 PID 1 直接拉起，根本不走 PAM！调大服务句柄上限必须在 Drop-in 里写 **`LimitNOFILE=65535`**，重启后用 `cat /proc/<PID>/limits` 核验。
3. **`SIGHUP` 重载陷阱**：`systemctl reload` 只有在程序代码里**显式注册了 `SIGHUP` 信号处理器**（如 Nginx/sshd）时才会热重载；普通 `python3 -m http.server`（`-m` 表示把指定标准库模块当脚本运行，这里快速起一个仅用于练习的 HTTP 服务）未捕获 `SIGHUP`，Linux 对未捕获 `SIGHUP` 的默认动作是**直接终止进程**，所以乱配 `ExecReload=/bin/kill -HUP` 一重载服务就当场死亡！
4. **单元校验与探活必备命令（衔接下方实操）**：
   - **`systemd-analyze verify <unit文件>`**：在启用前静态检查单元文件语法、字段拼写与可执行文件路径是否存在，避免重启踩坑；
   - **`systemctl enable --now / is-active / show -p`**：`enable --now` 同时设置开机自启并立即启动；`is-active` 返回当前状态并给出退出码；`show -p` 仅打印指定属性键值（如 `MainPID,MemoryMax,ActiveState`）；
   - **`curl -fsS http://127.0.0.1:9000/`**：命令行 HTTP 探活工具（`-f` HTTP 4xx/5xx 也返回非 0 退出码，`-s` 静默隐藏进度条，`-S` 失败时仍打印报错原因）。

> [!question]- ⏸ 停一下自测：每次修改完 `/etc/systemd/system/demo-app.service` 单元文件后，为什么直接敲 `sudo systemctl restart demo-app` 会弹出黄色警告甚至新配置不生效？中间必须先敲哪条命令？（先想再展开）
> 必须先敲 **`sudo systemctl daemon-reload`**！因为 `systemd` 把单元配置缓存在内存里，改完磁盘文件不通知它重读配置，它依然按旧配置运行。

---

## 实操任务

> [!warning] 本课安全边界（含高危操作前预测）
> - 我们将新建完全独立的练习服务 `demo-app.service`（仅监听 **`127.0.0.1:9000`**，内存上限 `MemoryMax=128M`），**绝不触碰宿主机 80 (`apache2`)、8080 (`nginx`)、3306 (`mysql`)**！
> - **执行前预测**：本单元设置了 `User=duanzekun`、`ExecStart=/usr/bin/python3 -m http.server 9000 --bind 127.0.0.1`，如果我把 `python3` 错写成 `/usr/bin/python3_bad`，`systemctl status` 会报什么经典退出码？（提示：`203/EXEC`）

1. **任务 1：创建练习站点目录并编写 `/etc/systemd/system/demo-app.service`**
   - 创建 `~/practice/14/webroot` 并写入首页 `<h1>Demo App 9000 OK</h1>` 到 `~/practice/14/webroot/index.html`。
   - 用 `sudo tee /etc/systemd/system/demo-app.service` 写入单元配置（设置 `Type=exec`、`User=duanzekun`、`WorkingDirectory=/home/duanzekun/practice/14/webroot`、`ExecStart=/usr/bin/python3 -m http.server 9000 --bind 127.0.0.1`、`Restart=on-failure`、`RestartSec=3`、`MemoryMax=128M`）。
   - 执行静态校验 `sudo systemd-analyze verify /etc/systemd/system/demo-app.service`（无报错即可），然后执行 `sudo systemctl daemon-reload && sudo systemctl enable --now demo-app.service`。
   - 验收标准：`systemctl is-active demo-app.service` 输出 `active`，`ss -tln` 可见 `127.0.0.1:9000`，`curl -fsS http://127.0.0.1:9000/` 返回 `Demo App 9000 OK`。

2. **任务 2：验证 `cgroup` 内存限额并保存状态快照**
   - 用 `systemctl show -p MainPID,MemoryMax,ActiveState demo-app.service` 把生效参数保存到 `~/practice/14/unit-status.txt`；
   - 核对 `/proc/<MAINPID>/limits` 里的 `Max open files` 追加到 `~/practice/14/unit-status.txt`。
   - 验收标准：`~/practice/14/unit-status.txt` 存在且包含 `ActiveState=active`、`MemoryMax=134217728`（即 `128M` 字节）与 `Max open files`。

> [!example]- 🔑 标准答案与逐行解析（建议先按要求编写、卡住或报错后再展开）
> **任务 1 标准答案**：
> ```bash
> mkdir -p ~/practice/14/webroot
> printf '<h1>Demo App 9000 OK</h1>\n' > ~/practice/14/webroot/index.html
>
> sudo tee /etc/systemd/system/demo-app.service >/dev/null <<'EOF'
> [Unit]
> Description=Practice Demo HTTP App (127.0.0.1:9000)
> After=network.target
>
> [Service]
> Type=exec
> User=duanzekun
> WorkingDirectory=/home/duanzekun/practice/14/webroot
> ExecStart=/usr/bin/python3 -m http.server 9000 --bind 127.0.0.1
> Restart=on-failure
> RestartSec=3
> MemoryMax=128M
>
> [Install]
> WantedBy=multi-user.target
> EOF
>
> sudo systemd-analyze verify /etc/systemd/system/demo-app.service
> sudo systemctl daemon-reload
> sudo systemctl enable --now demo-app.service
> systemctl is-active demo-app.service
> curl -fsS http://127.0.0.1:9000/
> ```
>
> **任务 2 标准答案**：
> ```bash
> systemctl show -p MainPID,MemoryMax,ActiveState demo-app.service > ~/practice/14/unit-status.txt
> MPID=$(systemctl show -p MainPID --value demo-app.service)
> grep 'Max open files' "/proc/${MPID}/limits" >> ~/practice/14/unit-status.txt
> cat ~/practice/14/unit-status.txt
> ```

### 自动验收
![[学习/linux运维/实操/14-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 下一步衔接
把服务交给 `systemd` 托管之后，下一课 [[学习/linux运维/章节/15-journalctl与logrotate]] 将教你如何用 `journalctl` 捞取服务日志，并用 `logrotate` 防止日志把磁盘撑爆。

## 排障与扩展附录

> [!note]- `systemctl` 常用运维命令速查
> | 命令 | 作用 |
> | :--- | :--- |
> | `sudo systemctl daemon-reload` | 修改 `.service` 文件后必跑，通知 systemd 重读配置 |
> | `sudo systemctl enable --now <svc>` | 设置开机自启并立即启动 |
> | `systemctl is-active --quiet <svc>` | 脚本专用静默探活（返回退出码 `0` 表示运行中） |
> | `sudo systemctl edit <svc>` | 创建 Drop-in 局部覆写（如加 `LimitNOFILE=65535`） |
> | `sudo systemd-analyze verify <unit>` | 静态语法与路径体检 |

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
