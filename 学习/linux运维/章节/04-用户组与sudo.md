---
type: 章节
lesson: "04"
status: 读前
project: "linux运维"
mode: "skill"
unit: "04"
quiz_score: "2.5/5"
next_review: "2026-12-13"
concepts:
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/用户组与 UID-GID]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/awk 字段处理]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/属主属组与 chown]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/journalctl 日志检索与容量防爆]]"
  - "[[学习/linux运维/概念/SSH 安全加固与保旧会话]]"
  - "[[学习/linux运维/概念/文件权限与 chmod]]"
  - "[[学习/linux运维/概念/Shell Shebang 与静态语法检查]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：创建运维账号，加入指定组，用 `/etc/sudoers.d/` 做最小权限授权

> [!info] 本课在项目中的位置
> 里程碑 M1「上线与加固」（第 01～06 课）——本课产出：
> 1. 一份账号与 sudo 基线只读检查脚本 `项目/scripts/account-audit.sh`，部署到练习环境固定目录 `~/practice/project/scripts/`，运行输出存 `~/practice/04/account-audit.out`；
> 2. 一份授权记录 `~/practice/04/sudo-policy.txt`（写清为什么、风险、怎么回滚），结论追加到 `项目/里程碑/M1-基线加固.md`。
> 这两样是 M1 里「账号、SSH、sudo、防火墙」四项中的「账号 + sudo」两项证据，第 06 课 P01 会直接引用。

## 完成标准
- [x] 运维账号 `opsdeploy` 存在，主组是 `ops`、附加组含 `adm`（`id -nG opsdeploy` 能看到这两个组）
- [x] `/etc/sudoers.d/opsdeploy` 片段通过 `visudo -c -f` 检查（需你手动执行，check 只验证你保存下来的输出）
- [x] 授权记录 `~/practice/04/sudo-policy.txt` 写清「为什么给这两条、风险是什么、怎么回滚」
- [x] 本课项目产出：`项目/scripts/account-audit.sh` 已部署到 `~/practice/project/scripts/`，能运行并把输出保存到 `~/practice/04/account-audit.out`

## 读前问题
1. 日常运维为什么不用 root 登录，而是「普通用户 + sudo」？sudo 自己也是一个普通程序，它凭什么能让普通用户执行只有 root 才能做的事？如果 sudo 的配置文件写错了，会发生什么？
   - 我的猜测：因为 root 登录的权限过大，容易造成不安全的事故。sudo 本身是一个普通程序，但是它能够保存哪些用户能够执行 root 权限的数据。如果sudo的配置文件写错了，感觉可能会导致出现入侵问题，比如冒充其他用户的身份，或者使用 root 权限搞破坏。
2. 你用 `sudo usermod -aG adm opsdeploy` 把账号加进了 `adm` 组，但 `opsdeploy` 在**加组之前**就已经登录的那个会话里，读 `adm` 组的日志仍然 Permission denied。为什么改的是 `/etc/group`，已经登录的会话却不认？要怎样才能生效？
   - 我的猜测：我的猜测是，在把账号加入 adm 组之后，要新开一个对话，之后只对后续的对话生效，对当前正在进行的对话不生效
3. 为什么把授权写到 `/etc/sudoers.d/` 下的一个单独文件，而不是直接改 `/etc/sudoers`？这个目录里的文件名有什么讲究（能不能叫 `opsdeploy.conf`）？写坏了的后果是什么，为什么改之前必须先校验？
   - 我的猜测：不直接修改的原因是，如果改错的话会导致自己和 root 都无法进入，所以要单独写到一个文件中。这样如果出现问题，可以进行删除撤销；后续如果需要撤回某个人的 sudo 权限，也可以删除或更改相应的文件。为什么不叫 opsdeploy.conf？我也不清楚，可能是文件名所代表的文件类型不一样。写坏了之后的后果可能是无法进入机器，所以修改之前需要先校验，校验完成之后才进行最终的执行。
4. 给 `opsdeploy` 授权「只能查看 Nginx 状态」，下面两种写法风险差很多：`opsdeploy ALL=(root) /usr/bin/systemctl` 和 `opsdeploy ALL=(root) /usr/bin/systemctl status nginx`。第二种为什么安全得多？第一种最坏能造成什么后果？
   - 我的猜测：第一种：给他授权了 systemctl 的权限，它可以利用这个命令去改很多核心的内容，最坏的后果是导致所有数据都被删除，无法修复。第二种：只是授权他能够用 root 的权限去查看 nginx 的状态。
1. `/etc/shadow` 的权限是 `640 root:shadow`，普通用户读不到。03 课刚练过权限：如果它被改成 644 或 666，分别会造成什么后果？这跟「密码哈希不能泄露」有什么关系？
   - 我的猜测：如果 shadow 目录的权限被改成 644 或 666，也就代表其他人也能够去读取里面的内容，密码哈希可能会被看到，居心不良的人可以通过密码哈希进行反向的破译密码

## 讲义

### 一、先看一个完整例子：给新同事开一个「只能看、不能改」的账号

场景：项目要加一个值班账号 `opsdeploy`。要求是——能登录服务器、能看日志（`adm` 组）、能查 Nginx 状态，**但不能重启服务、不能改配置、不能读 `/etc/shadow`**。

全部在服务器上做。先建组和账号：

```bash
mkdir -p ~/practice/04
sudo groupadd ops
sudo useradd --create-home --shell /bin/bash --gid ops opsdeploy
sudo usermod -aG adm opsdeploy
sudo chmod 750 /home/opsdeploy
```

看结果：

```bash
$ id opsdeploy
uid=1001(opsdeploy) gid=1003(ops) groups=1003(ops),4(adm)
$ getent passwd opsdeploy
opsdeploy:x:1001:1003::/home/opsdeploy:/bin/bash
$ sudo passwd -S opsdeploy
opsdeploy L 12/09/2026 0 99999 7 -1
```

三行输出分别说明：账号的 uid 是 1001、主组是 `ops`、附加组是 `adm`；家目录是 `/home/opsdeploy`、登录 shell 是 `/bin/bash`；密码状态是 `L`（locked，锁定），因为这个账号还没设密码。uid/gid 的具体数字以你的机器为准。

接着写 sudo 授权。**先写在你的家目录里，校验通过再装进系统**：

```bash
cat > ~/practice/04/sudoers-opsdeploy <<'EOF'
# 值班账号：只读查看，不许改
opsdeploy ALL=(root) NOPASSWD: /usr/bin/id, /usr/bin/systemctl status nginx
EOF
sudo visudo -c -f ~/practice/04/sudoers-opsdeploy
```

预期输出：

```
/home/duanzekun/practice/04/sudoers-opsdeploy: parsed OK
```

校验通过后装到固定位置，并再校验一次：

```bash
sudo install -m 0440 -o root -g root ~/practice/04/sudoers-opsdeploy /etc/sudoers.d/opsdeploy
sudo visudo -c -f /etc/sudoers.d/opsdeploy 2>&1 | tee ~/practice/04/visudo-check.txt
sudo -l -U opsdeploy 2>&1 | tee ~/practice/04/sudo-l.txt
```

预期：

```
/etc/sudoers.d/opsdeploy: parsed OK
User opsdeploy may run the following commands on iZbp128c7gtbt4q4v14htmZ:
    (root) NOPASSWD: /usr/bin/id, /usr/bin/systemctl status nginx
```

最后验证「能用」和「不能滥用」：

```bash
$ sudo -u opsdeploy sudo -n /usr/bin/id
uid=0(root) gid=0(root) groups=0(root)
$ sudo -u opsdeploy sudo -n /usr/bin/cat /etc/shadow
Sorry, user opsdeploy is not allowed to execute '/usr/bin/cat /etc/shadow' as root on iZbp128c7gtbt4q4v14htmZ.
$ sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx --no-pager
Sorry, user opsdeploy is not allowed to execute '/usr/bin/systemctl status nginx --no-pager' as root on ...
```

第一条成功，说明 `NOPASSWD` 那条规则生效了；第二条被拒，说明 `cat` 没被授权；第三条**也被拒**，因为规则里写的是 `systemctl status nginx`，多一个 `--no-pager` 参数就不匹配了。去掉多余参数再试：

```bash
sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx
```

> [!note] 为什么授权里放了一条「看起来没用」的 `/usr/bin/id`
> 它是本课的安全探针：`id` 只打印身份、不改任何东西，用它验证「NOPASSWD 生效、命令确实以 root 身份运行」，比拿一条能改系统的命令去试安全得多（输出里的 `uid=0(root)` 就是证据）。真实授权里当然不会专门给 `id`，这是练习用的最小风险样本。

这一节留下了四个问题，下面逐个拆开：

1. `sudo` 凭什么能借到 root 身份？
2. 为什么授权要拆到 `/etc/sudoers.d/`，而不是直接改 `/etc/sudoers`？
3. 为什么多一个参数就拒绝？
4. 为什么账号「有组」了，权限还要等到下次登录才生效？

### 二、用户、组、UID、GID：系统眼里的「谁」

**是什么。** Linux 不认用户名，只认数字：用户是 UID（user ID），组是 GID（group ID）。用户名、组名只是给人看的标签，系统每次判断权限时比对的是数字。

三个文件分工：

| 文件 | 存什么 | 谁能读 | 典型权限 |
|---|---|---|---|
| `/etc/passwd` | 账号名、UID、GID、家目录、登录 shell | 所有人 | `644 root:root` |
| `/etc/shadow` | 密码哈希、密码有效期 | 只有 root 和 `shadow` 组 | `640 root:shadow` |
| `/etc/group` | 组名、GID、组里的附加成员 | 所有人 | `644 root:root` |

`/etc/passwd` 一行有 7 个冒号分隔的字段：

```
opsdeploy:x:1001:1003::/home/opsdeploy:/bin/bash
   ↑       ↑  ↑    ↑  ↑        ↑             ↑
 用户名  密码  UID  GID 说明  家目录       登录 shell
```

密码字段写 `x`，意思是「真正的哈希不在这里，去 `/etc/shadow` 找」。这样 `/etc/passwd` 可以人人可读，哈希却藏起来。

`/etc/group` 一行 4 个字段：

```
ops:x:1003:opsdeploy
 ↑  ↑   ↑        ↑
组名 占位 GID   附加成员（逗号分隔）
```

**为什么这么分。** 把哈希从 `passwd` 里拆出去，是 1980 年代就做的安全改造：登录程序只需要读 `passwd` 拿 UID 和 shell，验证密码的程序才需要读 `shadow`。这样即使某个程序能读 `passwd`（几乎所有程序都能），也拿不到可暴力破解的哈希。03 课记下的那条薄弱点「`/etc/shadow` 权限过宽的具体后果」，答案就在这里：644 会让**任何本地用户**读到哈希，拿去离线暴力破解；666 更糟，别人可以把自己的哈希写进 root 那行，然后 `su` 或登录就变成了 root。

**主组 vs 附加组。** 一个用户有且只有一个**主组**（primary group，`/etc/passwd` 第 4 个字段），可以有零到多个**附加组**（supplementary groups，记在 `/etc/group` 的成员字段里）。主组决定「你新建的文件默认属组是谁」；附加组决定「你还能享受哪些组的权限」。`opsdeploy` 的主组是 `ops`，附加组是 `adm`。

`adm` 组在你的服务器上不是摆设：`/var/log` 下很多日志文件属组就是 `adm`，所以把值班账号加进 `adm`，它就能看日志，但不需要 root。

**怎么查。** 三个命令：

```bash
id opsdeploy            # uid、主组、全部组，一行看完
getent passwd opsdeploy # 查账号：走 NSS，能看到 LDAP/sssd 里的账号，比 cat /etc/passwd 全
getent group adm        # 查组：这个组里都有谁
```

`getent`（get entries，取条目）比 `cat /etc/passwd` 好的地方：它调用系统的 NSS（Name Service Switch，名称服务切换）配置。以后公司用 LDAP 或 sssd 管账号，`/etc/passwd` 里没有那个人，但 `getent passwd 用户名` 能查到。

> [!note] 用户名的来源不止本地文件
> 你的练习机只用了本地文件（`/etc/nsswitch.conf` 里 `passwd: files systemd`），所以 `getent` 和 `cat /etc/passwd` 结果一样。生产环境常见 `sssd`、`winbind`，以 `getent` 为准。

### 三、为什么日常不用 root：三个理由

**理由一：root 没有刹车。** root 的权限检查几乎全部放行。`rm -rf /` 在普通用户手里会因权限不足删不动关键目录，在 root 手里就真的开始删。运维事故的大头不是「被黑客攻击」，而是「手滑 + root」。

**理由二：不可审计。** 如果三个人都用 root 登录，日志里所有操作都记成 `root`，出了事查不出是谁做的。用各自的账号 + `sudo`，日志里会记下「谁、在哪台机器、以谁的身份、执行了什么、成功还是失败」。

**理由三：最小权限。** 一个只负责看日志的账号，不该有改配置的能力。root 是「全有或全无」，`sudo` 可以做到「只给这两条命令」。

03 课留的那条薄弱点——「从 root 手里把文件拿回来要用 `sudo chown 用户:组 文件`，普通用户直接 `chown` 会报 Operation not permitted」——正是这三条理由合在一起的样子：改属主是特权操作（理由三），普通用户只能借 `sudo` 拿 root 身份做这一件事（理由一），失败时 `chown` 返回非 0，`&&` 后面的命令也就不会执行。

**`su` 和 `sudo` 的区别。** 这两个命令经常被混着说，其实解决的是不同问题：

| | `su`（substitute user，切换用户） | `sudo`（superuser do，以超级用户身份执行） |
|---|---|---|
| 要谁的密码 | **目标用户**的密码 | **你自己**的密码 |
| 拿到什么 | 一个完整的目标用户 shell | 按规则执行**指定命令** |
| 能否细粒度 | 不能，要么全给要么不给 | 能，按命令、参数、目标用户授权 |
| 审计 | 差（切换后都是目标用户） | 好（每次调用都记一条） |
| Ubuntu 默认 | root 密码是锁定的，`su -` 基本用不了 | 安装时创建的用户在 `sudo` 组里 |

Ubuntu 故意不给 root 设密码，就是想让你走 `sudo` 这条路。所以本课的重点不是「怎么变成 root」，而是「怎么**不用变成 root** 也能把活干完」。

### 四、sudo 的机制：它凭什么能借到 root 身份

先看一个事实：

```bash
$ ls -l /usr/bin/sudo
lrwxrwxrwx 1 root root 22 ... /usr/bin/sudo -> /etc/alternatives/sudo
$ ls -l /etc/alternatives/sudo
lrwxrwxrwx 1 root root 23 ... /etc/alternatives/sudo -> /usr/lib/cargo/bin/sudo
$ ls -l /usr/lib/cargo/bin/sudo
-rwsr-xr-x 1 root root 1090848 ... /usr/lib/cargo/bin/sudo
```

前两个是 alternatives 系统的软链（Ubuntu 装了两个 sudo，用 `update-alternatives` 切换），真正要看的权限位在最后一层。注意 `-rwsr-xr-x` 里的 **`s`**：它不是普通的 `x`，而是 SUID（set user ID）。03 课讲过：带 SUID 的程序一启动，内核就把它的**有效用户 ID（EUID）** 设成文件属主——这里是 root。所以 `sudo` 一开始运行就已经是 root 身份了。

那为什么不是谁都能拿它干坏事？因为 `sudo` 拿到 root 身份后的第一件事，是**读规则、做判断**：

```mermaid
flowchart TD
  A["你执行 sudo 命令"] --> B["内核启动 sudo<br/>发现 SUID，EUID 设为 root"]
  B --> C["读取 /etc/sudoers<br/>再读 /etc/sudoers.d/ 下的片段"]
  C --> D{"用户名 + 主机 + 目标用户 + 命令<br/>匹配某条规则？"}
  D -- 不匹配 --> E["拒绝<br/>写日志"]
  D -- 匹配 --> F{"这条规则带 NOPASSWD？"}
  F -- 带 --> H["跳过密码校验"]
  F -- 不带 --> G["用 PAM 校验<br/>你自己的密码"]
  G -- 失败 --> E
  G -- 成功 --> H
  H --> I["切换到目标用户（默认 root）<br/>只执行这一条命令"]
  I --> J["命令结束，身份收回<br/>写日志"]
```

关键点有三条：

1. **sudo 是「先有权限，再按规则决定用不用」**。它的安全性不来自「普通用户没权限」，而来自「它自己严格按 sudoers 判断」。
2. **验证的是你的密码，不是 root 的密码**。这是它和 `su` 最大的区别，也是为什么 Ubuntu 不用给 root 设密码。
3. **sudoers 是唯一的安全边界**。规则写宽了，等于把 root 送人；规则写错了，sudo 直接不能用（这是下一节的重点）。

还有两个机制值得知道：

- **密码缓存（timestamp）**：验证一次后，默认一段时间内再 `sudo` 不用重复输密码。经典 sudo 默认 5 分钟、按终端分别记录；Ubuntu 26.04 的 sudo-rs 把记录放在 `/run/sudo-rs/`，默认时长可能不同（本机的 `sudo -V` 只打印版本号，不列出默认值，所以以 `man sudoers` 里的 `timestamp_timeout` 为准，本课不依赖这个数字）。`sudo -k` 可以立刻清掉缓存。
- **日志**：每次成功和失败都会记录。查最近 10 分钟的 sudo 记录：

```bash
journalctl --since "10 min ago" | grep -i sudo
```

如果机器上装了 rsyslog，也可以看 `/var/log/auth.log`。日志里会有 `USER=... ; COMMAND=...` 这样的字段——这就是「可审计」的落地形态。

### 五、sudoers 一行怎么读：最小权限的写法

sudoers 的一行（一个 User_Spec）长这样：

```
用户列表  主机列表 = (目标用户:目标组) 标签: 命令列表
opsdeploy ALL     = (root)            NOPASSWD: /usr/bin/id, /usr/bin/systemctl status nginx
```

| 部分 | 含义 | 本课的值 |
|---|---|---|
| `opsdeploy` | 谁（可以是用户、`%组`、`#uid`） | 只给这一个账号 |
| `ALL` | 在哪台主机上有效（sudo 只用本机，实际都写 `ALL`） | `ALL` |
| `(root)` | 以谁的身份执行（Runas） | 只允许以 root 身份 |
| `NOPASSWD:` | 执行时免密码（风险见下） | 有 |
| 命令 | 必须是**绝对路径**；带参数时参数也要匹配 | 两条只读命令 |

**为什么命令必须写绝对路径。** `sudo` 不查你的 `PATH`，否则你可以在自己的目录放一个同名 `systemctl` 骗过它。

**为什么多一个参数就拒绝。** `sudoers` 里带参数的命令，是「路径 + 参数序列完全匹配」才放行。规则写 `/usr/bin/systemctl status nginx`，那么：

- `sudo /usr/bin/systemctl status nginx` ✅
- `sudo /usr/bin/systemctl status nginx --no-pager` ❌（多一个参数）
- `sudo /usr/bin/systemctl restart nginx` ❌（参数不同）

这不是缺陷，是安全设计：如果参数可以随便加，`systemctl status nginx` 的授权就可能被扩展成 `systemctl restart nginx`。反过来，如果你需要 `--no-pager`，就把它原样写进规则：

```
opsdeploy ALL=(root) NOPASSWD: /usr/bin/systemctl status nginx --no-pager
```

**`ALL` 和「裸命令」为什么危险。** 看这两条：

```
# 危险：等于给了完整 root
opsdeploy ALL=(ALL:ALL) ALL
# 危险：不给参数 = 这个程序的所有功能都放行
opsdeploy ALL=(root) /usr/bin/systemctl
```

第一条不用解释。第二条的坑更隐蔽：`systemctl` 不只是 `status`，它还能 `start`、`stop`、`enable`，还能 `link` 一个你写的 unit 文件再启动它——那就等于任意代码以 root 运行。**授权命令时，要授权「这个程序的一个具体用法」，不是「这个程序」。**

**`NOPASSWD` 的风险。** 免密码意味着：谁拿到这个账号（或它的密钥），谁就能直接执行这条命令。只读命令用 `NOPASSWD` 通常可以接受；涉及写入、重启、删除的命令，尽量不要 `NOPASSWD`。本课为了让 `opsdeploy`（密码锁定）也能被测试，才用了 `NOPASSWD`，并在授权记录里写明这个取舍。

### 六、为什么放 `/etc/sudoers.d/`：include 目录的规则和坑

`/etc/sudoers` 文件末尾通常有一行：

```
#includedir /etc/sudoers.d
```

意思是「这个文件读完后，把 `/etc/sudoers.d/` 下的每个文件也读一遍」。注意 `#` 在这里**不是注释**，是 sudo 的指令语法——这一行正是很多人误删的（有的版本写成 `@includedir`，作用一样）。

**为什么拆文件。** 三个好处：① 一台机器上不同来源的授权互不干扰（装软件包时它只加自己的片段）；② 回滚只需要删一个文件；③ 一个文件写坏时，容易定位是哪个文件出错。生产上几乎不会直接往 `/etc/sudoers` 里加业务授权。

**文件名规则（坑最多）。** sudo 读 `sudoers.d` 时会**跳过名字里带 `.` 或以 `~` 结尾的文件**，因为编辑器的备份文件（`sudoers~`）和包管理器留下的 `xxx.conf` 不该被当成规则。所以：

- `opsdeploy` ✅
- `opsdeploy.conf` ❌ 会被静默跳过（不报错、不生效，最难查）
- `opsdeploy~` ❌ 同上

**权限规则。** 片段必须是 root 所有，且组和其他人不能写（`0440 root:root` 是标准做法）。权限不对时 sudo 会报错并拒绝加载。用 `install -m 0440 -o root -g root` 一次把属主和权限设对，比 `cp` 再 `chown` 再 `chmod` 少两步、少两个出错机会。

**最危险的坑：写坏了会锁死 sudo。** `sudo` 每次启动都解析 sudoers；只要有一个文件语法错误，**所有** sudo 调用都会失败，包括你想用 `sudo` 去修它的那次。这时候只能靠：阿里云控制台的 Workbench（如果它给的是 root shell）、或者 VNC、或者另一条已经开着的 root 会话。

所以正确顺序永远是：

1. 在**自己家目录**写草稿；
2. `visudo -c -f 草稿文件` 校验通过；
3. `sudo install` 装到 `/etc/sudoers.d/`；
4. 再 `sudo visudo -c -f /etc/sudoers.d/文件名` 校验一次；
5. 保留一个已经登录的会话（Workbench 另开一个窗口），再测试新规则。

顺带说明：`visudo -c -f 片段` 只验证**这个文件**的语法，不等于验证整份策略。经典 visudo 手册明确写着「单独检查一个 include 文件是不够的」，因为策略要整体求值。所以装好片段后一定要用 `sudo -l -U 用户` 实测一次，确认真能匹配。

`visudo`（vi sudo）是专门编辑 sudoers 的工具：它保存前会检查语法，不合法就不让保存。要改已有文件用它：

```bash
sudo visudo -f /etc/sudoers.d/opsdeploy
```

> [!note] 版本差异：Ubuntu 26.04 的 sudo 是 sudo-rs
> 你的服务器是 Ubuntu 26.04，默认 `sudo` 是 Rust 重写的 **sudo-rs**（经典 C 版也装着，命令名是 `sudo.ws` / `visudo.ws`）。sudoers 语法基本兼容，本课用到的写法都能跑，但有几处要按你的环境记：
> - **`visudo -c` 的检查范围不同**：在 sudo-rs 上，`visudo -c` 只检查 `/etc/sudoers` 本身，不会顺带检查 `/etc/sudoers.d/` 下的片段（经典 `visudo.ws -c` 会两个都查；见参考资料里的实测文章）。所以校验片段必须显式指定文件：`sudo visudo -c -f /etc/sudoers.d/opsdeploy`。**永远不要只看 `visudo -c` 输出 `parsed OK` 就以为片段没问题。**
> - **密码提示不同**：sudo-rs 提示 `[sudo: authenticate] Password:`，而且默认用星号回显；经典 sudo 是 `[sudo] password for 用户:`，不回显。
> - **密码缓存位置不同**：sudo-rs 用 `/run/sudo-rs/`，经典 sudo 用 `/var/lib/sudo/`；`sudo -k` 只清当前实现的缓存。
> - **通配符受限**：sudo-rs 只支持最后一个参数位置的通配符。比如 `/bin/rm *.txt` 这种中间通配在 sudo-rs 上不按经典 sudo 的语义工作。本课干脆不用通配符，只写完整命令。
> - 经典 sudo 的一些 `Defaults` 项（如 `requiretty`）sudo-rs 不支持，遇到会报错而不是忽略。看到 sudo 报「不支持的选项」，先查 `sudo --version` 是哪个实现；支持哪些配置项以 `man sudoers-rs` 为准（在你这台机器上，`man sudoers` 打开的就是 sudoers-rs 手册）。

### 七、组、账号的生效边界：什么时候才算「真的生效」

**加了组，为什么当前终端看不到？** 内核判断权限时，看的是**进程自己保存的组列表**，不是实时去查 `/etc/group`。这个列表在登录（或 `su`、`sudo -i`）那一刻从 `/etc/group` 读出来，之后就不变了。所以：

- `usermod -aG adm opsdeploy` 改的是磁盘上的 `/etc/group`；
- `opsdeploy` 下一次**新登录**时，登录程序才会把 `adm` 放进它的组列表；
- 已经开着的那个 shell，组列表还是旧的，`id` 里看不到 `adm`，访问 `adm` 的文件照样 Permission denied。

验证方法：用 `sudo -u opsdeploy bash -lc 'id -nG'` 起一个**新会话**看，而不是在旧会话里看。想让当前 shell 立刻拿到新组，可以用 `newgrp adm`（新开一个带该组的子 shell），但日常正确做法就是「退出重新登录」。

**`usermod -aG` 里的 `-a` 不能省。** `-G` 是「把附加组设成这个列表」，`-a` 是 append（追加）。少了 `-a`，`usermod -G adm opsdeploy` 会把 `opsdeploy` 原来的附加组**全部替换**成 `adm`——这是运维里很常见的「越改越没权限」事故。记住组合：`-aG`。

**密码锁定 ≠ 账号禁用。** `passwd -S` 里的 `L` 表示密码字段被锁（`!` 开头），不能靠密码登录；但账号本身还能被 `sudo -u`、`su`（root 调用）、cron 的 `USER=` 等方式使用。真要禁用账号，用 `sudo usermod -L -e 1 用户名`（锁定 + 设过期日）或 `sudo userdel`。反过来，新账号没设密码时就是 `L` 状态，这在本课是**故意的**：第 05 课改用密钥登录，不需要密码。

**删账号要连带处理三样。** `sudo userdel -r opsdeploy` 会删账号、家目录和邮件；但 `/etc/sudoers.d/opsdeploy` 这个片段**不会**被删，`ops` 组也还在。回滚清单必须是：

> [!warning] 下面三条会删数据
> `userdel -r` 连同家目录一起删，先确认里面没有要保留的文件（本课账号是练习用的，家目录里只有 `/etc/skel` 复制来的空壳）。只在你自己建的练习账号上执行，别对真实账号练手。

```bash
sudo rm -f /etc/sudoers.d/opsdeploy
sudo userdel -r opsdeploy
sudo groupdel ops
```

顺序有讲究：先删授权，再删账号。反过来的话，中间那一小段时间里账号没了、授权还在，规则指向一个不存在的用户（虽然不生效，但留着是隐患）。

### 八、命令三问

**`sudo`（本课主角）**

- ① 为什么存在：没有它，普通用户要么干不了 root 的活，要么只能共享 root 密码（不可审计、无法最小权限）。
- ② 能做什么：按 sudoers 规则，以指定用户（默认 root）执行一条命令；能列规则（`-l`）、免密（`-n`）、切换目标用户（`-u`）、开登录 shell（`-i`）。边界：**只做规则允许的事**，规则外一律拒绝。
- ③ 运维里拿它干嘛：日常所有需要特权的操作（`systemctl`、`apt`、改配置、看 `/etc/shadow`），以及给同事开最小权限。

常用写法：

```bash
sudo systemctl status nginx          # 以 root 执行一条命令
sudo -u opsdeploy id                 # 以 opsdeploy 身份执行（不切换 shell）
sudo -u opsdeploy bash -lc 'id -nG'  # 以 opsdeploy 开一个登录 shell 执行，模拟「新登录」
sudo -l                              # 看我自己能 sudo 什么
sudo -l -U opsdeploy                 # 看别人能 sudo 什么（需要 root）
sudo -k                              # 清掉密码缓存
```

**`useradd` / `usermod` / `groupadd`**

- ① 为什么存在：账号和组的信息分散在 `/etc/passwd`、`/etc/shadow`、`/etc/group`、`/etc/gshadow` 四个文件里，手改要同时改对四处（还有家目录、`/etc/skel` 模板、邮件目录）。工具把这些步骤打包，并加锁防止并发写坏。
- ② 能做什么：`useradd` 建账号（`--create-home` 建家目录、`--shell` 指定 shell、`--gid` 指定主组）；`usermod` 改账号（`-aG` 追加组、`-L` 锁定、`-s` 改 shell）；`groupadd` 建组。边界：`useradd` **不会**设密码，建完就是锁定状态；它也不像 `adduser` 那样交互提问。Ubuntu 官方文档推荐日常用 `adduser`（更友好，会自动建家目录和同名组），但脚本和自动化里 `useradd` 更可控——本课用 `useradd`。
- ③ 运维里拿它干嘛：入职开账号、调岗改组、离职禁用/删除。

**`id` / `getent`**

- ① 为什么存在：权限出问题时，第一件事是确认「我是谁、有哪些组」。没有 `id`，只能去翻三个文件自己拼。
- ② 能做什么：`id 用户` 输出 uid、主组、全部组；`id -nG 用户` 只输出组名；`getent` 按 NSS 查任意数据库（`passwd`、`group`、`hosts`…）。边界：`id` 只看本地能解析到的账号。
- ③ 运维里拿它干嘛：排 Permission denied 的第一步（`id` → 看文件属主 → 看路径权限）；确认账号有没有进对组。

**`passwd`（这里只用 `-S`）**

- ① 为什么存在：改密码、看密码状态。没有它，`/etc/shadow` 要手改（极易写坏）。
- ② 能做什么：`sudo passwd 用户` 设密码；`sudo passwd -S 用户` 看状态（`P` 有密码、`L` 锁定、`NP` 空密码）。边界：普通用户只能改自己的密码。
- ③ 运维里拿它干嘛：新账号设初始密码、确认账号是不是被锁、临时禁用。

**`visudo`**

- ① 为什么存在：sudoers 语法错误会锁死 sudo，而手改文件没有任何保护。`visudo` 在保存前校验，语法不对不许存。
- ② 能做什么：`sudo visudo` 编辑 `/etc/sudoers`；`-f 文件` 编辑/检查指定文件；`-c` 只检查不编辑。边界：sudo-rs 的 `-c` 只查 `/etc/sudoers`，查片段要 `-c -f`。
- ③ 运维里拿它干嘛：所有 sudo 授权改动都走它，改完必查。

### 九、把本课落到项目里：账号与 sudo 基线检查

03 课的 `perm-audit.sh` 检查的是文件权限；本课补上「账号面」的检查。`account-audit.sh` 做的是只读巡检：

- 目标账号是否存在、uid/主组/shell 是什么；
- 它在哪些组里，**有没有误进 `sudo` 组**（进了就等于全权 root）；
- 家目录权限有没有对其他用户开放；
- `/etc/sudoers.d/` 下有没有它的片段，`/etc/sudoers` 本身的权限对不对；
- 系统里有多少个「能登录 shell」的账号（多余的登录入口就是多余的风险面）。

运行后每行以 `OK`、`WARN` 或 `INFO` 开头，最后汇总「共检查几项、几项要人工确认」，退出码 0/1 分别表示「全部符合」和「有项要确认」。这和 03 课脚本的风格一致，第 17 课会把这类检查合并进健康检查脚本。

脚本放在项目固定目录 `~/practice/project/scripts/`，和 `perm-audit.sh` 并排。第 06 课做 P01 加固时，先跑这两个脚本留一份「改前基线」，改完再跑一份对比——这就是「加固前后有证据」的写法。

### 十、命令速查

| 想做什么 | 命令 | 说明 |
|---|---|---|
| 看账号 | `id 用户` | uid、主组、全部组 |
| 只看组名 | `id -nG 用户` | 排查组权限第一步 |
| 查账号/组 | `getent passwd 用户`、`getent group 组` | 走 NSS，比 cat 文件全 |
| 建组 | `sudo groupadd ops` | 组已存在会报错 |
| 建账号 | `sudo useradd --create-home --shell /bin/bash --gid ops 用户` | 建完是锁定密码状态 |
| 追加组 | `sudo usermod -aG adm 用户` | **`-a` 不能省** |
| 看密码状态 | `sudo passwd -S 用户` | `P` 有密码 / `L` 锁定 / `NP` 空 |
| 锁定账号 | `sudo usermod -L -e 1 用户` | 锁定并设过期日 |
| 校验 sudoers | `sudo visudo -c -f /etc/sudoers.d/文件` | 必须带 `-f` 指定片段 |
| 看自己的 sudo 权限 | `sudo -l` | 按 `listpw` 可能要输密码 |
| 看别人的 sudo 权限 | `sudo -l -U 用户` | 需要 root |
| 以某人身份跑 | `sudo -u 用户 命令` | 不切换 shell |
| 清密码缓存 | `sudo -k` | 下次重新验证 |

### 参考资料
- Ubuntu Server 文档 · 用户管理（含 sudo-rs 说明、家目录默认 0750）：https://ubuntu.com/server/docs/how-to/security/user-management/
- Ubuntu Server 文档 · sudo-rs 与经典 sudo 的差异：https://ubuntu.com/server/docs/reference/other-tools/sudo-rs/
- `sudoers(5)` 手册（sudo 官方，语法权威）：https://www.sudo.ws/docs/man/sudoers.man/
- `visudo(8)` 手册（sudo 官方）：https://www.sudo.ws/docs/man/visudo.man/
- sudo-rs 项目主页（差异说明、Ubuntu 26.04 说明）：https://github.com/trifectatechfoundation/sudo-rs
- sudo-rs `visudo(8)` 手册：https://manpages.debian.org/testing/sudo-rs/visudo-rs.8.en.html
- Ubuntu 26.04 上 sudo-rs 的实测差异：https://linuxconfig.org/understanding-sudo-rs-on-ubuntu-26-04
- 本机手册：`man sudoers`（在你的机器上实际打开的是 sudoers-rs）、`man useradd`、`man passwd`、`man group`

## 实操任务

全部在服务器上做。任务 1 会真的建账号、改 `/etc/sudoers.d/`——这是本课唯一会改系统的地方；任务 2、3 只写你自己的家目录。

> [!warning] 动手前先留一条后路
> 改 sudoers 期间，**另外开一个 Workbench 窗口**并保持登录。万一新片段把 sudo 弄坏，你还能从另一个会话进去删文件。别在只有一个会话时改 sudoers。

1. 任务1：建运维账号、设最小 sudo 授权，并验证「能用 / 不能滥用」。

   依次执行（输出里 uid/gid 数字会不同，以你的为准）：

   ```bash
   mkdir -p ~/practice/04
   sudo groupadd ops
   sudo useradd --create-home --shell /bin/bash --gid ops opsdeploy
   sudo usermod -aG adm opsdeploy
   sudo chmod 750 /home/opsdeploy
   id opsdeploy
   getent passwd opsdeploy
   getent group ops
   sudo passwd -S opsdeploy
   ```

   然后写授权草稿并校验：

   ```bash
   cat > ~/practice/04/sudoers-opsdeploy <<'EOF'
   # 值班账号：只读查看，不许改
   opsdeploy ALL=(root) NOPASSWD: /usr/bin/id, /usr/bin/systemctl status nginx
   EOF
   sudo visudo -c -f ~/practice/04/sudoers-opsdeploy
   ```

   校验通过（`parsed OK`）再装进系统，并保存两份证据：

   ```bash
   sudo install -m 0440 -o root -g root ~/practice/04/sudoers-opsdeploy /etc/sudoers.d/opsdeploy
   sudo visudo -c -f /etc/sudoers.d/opsdeploy 2>&1 | tee ~/practice/04/visudo-check.txt
   sudo -l -U opsdeploy 2>&1 | tee ~/practice/04/sudo-l.txt
   ls -l /etc/sudoers.d/
   ```

   最后做几个测试，把结果记到「我的实操记录」：

   ```bash
   sudo -u opsdeploy bash -lc 'id -nG'
   sudo -u opsdeploy sudo -n /usr/bin/id
   sudo -u opsdeploy sudo -n /usr/bin/cat /etc/shadow
   sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx --no-pager
   sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx
   ```

   第一条模拟「opsdeploy 新登录」，应输出 `ops adm`——这和第 2 个读前问题对应：组列表是登录时定下来的，所以要用新会话看。

   > [!note] `sudo -u opsdeploy sudo ...` 为什么套两层
   > 外层 `sudo -u opsdeploy` 是你（`duanzekun`）借 `opsdeploy` 的身份，要输**你的**密码；内层才是 `opsdeploy` 按自己的 sudoers 规则执行。这样不用给 `opsdeploy` 设密码，也能测出它到底被允许做什么。`-n` 表示「绝不问密码」，用来确认 `NOPASSWD` 是否真的生效。

   验收标准：`id opsdeploy` 的 `groups=` 里同时有 `ops` 和 `adm`，且**没有** `sudo`；`/etc/sudoers.d/opsdeploy` 存在且 `stat -c '%a %U:%G'` 是 `440 root:root`；`visudo-check.txt` 含 `parsed OK`；`sudo-l.txt` 显示 `(root) NOPASSWD:` 且只有那两条命令；`sudo -n /usr/bin/id` 输出 `uid=0(root)`；`cat /etc/shadow` 和带 `--no-pager` 的 `systemctl` 都被拒绝。

2. 任务2：写授权记录，写清「为什么、风险、怎么回滚」。

   在服务器上建 `~/practice/04/sudo-policy.txt`，前几行严格按下面格式（等号两边不留空格），`why` / `risk` / `rollback` 三行用**你自己的话**写，不要空着：

   ```bash
   cat > ~/practice/04/sudo-policy.txt <<'EOF'
   user=opsdeploy
   group=primary:ops supplementary:adm
   allow=/usr/bin/id
   allow=/usr/bin/systemctl status nginx
   why=这是一个运维的账号，我们只需要给他相应需要的权限即可。如果给sudo权限，会导致他的权限过大，可能产生安全性问题。
   risk=如果这两条被滥用的话，最坏的情况也不会产生什么后果，因为它只是读取相应的信息，并不会做任何改变；NOPASSWD它放大了不需要使用密码的话，也可以进行用户切换。所以当用户离职的时候，我们除了禁止使用密码登录之外,也要注意其他能够使用他账户的方式
   rollback=先删 /etc/sudoers.d/opsdeploy，再 userdel，再 groupdel
   EOF
   ```

   > [!note] 任务2 最容易踩的坑：行首多了 3 个空格
   > 这个代码块在编号列表里。如果在**源码模式**（Ctrl+E）里选中复制，行首可能带上 3 个空格。空格是文件内容的一部分：`user=opsdeploy` 前面多 3 个空格，人眼看着差不多，但按整行匹配的检查（`grep -x`）就认不出来——记录明明写对了，验收却报格式不对。2026-12-10 那次失败就是这个原因（6 行行首各多 3 个空格），不是内容写错。
   > 写完先自检：`grep -n '^[[:space:]]' ~/practice/04/sudo-policy.txt` 应该没有输出；有输出就执行 `sed -i 's/^[[:space:]]*//' ~/practice/04/sudo-policy.txt` 去掉行首空白，再 `cat` 看一遍。
   > 验收脚本现在会先去掉行首行尾空白再比对，不会因此再判失败；但 shell 变量赋值、systemd unit、fstab 字段这些场景对行首空格和字段位置很敏感，这个检查习惯要留着。

   把三行中文换成你自己的判断后再执行（`cat >` 会覆盖，改了重跑即可）。写完 `cat ~/practice/04/sudo-policy.txt` 检查一遍。

   验收标准：`user=opsdeploy`、`group=` 行同时含 `ops` 和 `adm`、两条 `allow=` 与 sudoers 片段完全一致；`why`、`risk`、`rollback` 三行都有你自己的说明（不是模板原文）；`rollback` 里写到了「先删 `/etc/sudoers.d/opsdeploy`，再 `userdel`，再 `groupdel`」。

3. 任务3：把账号基线检查脚本部署到项目固定目录并运行。

   在 Obsidian 里打开 [[学习/linux运维/项目/scripts/account-audit.sh]]，点进正文 `Ctrl+A` 全选、`Ctrl+C` 复制。回到服务器：

   ```bash
   mkdir -p ~/practice/project/scripts
   cat > ~/practice/project/scripts/account-audit.sh
   ```

   粘贴后**单独按一次 `Ctrl+D`** 结束输入。先验证真的粘进去了：

   ```bash
   wc -l ~/practice/project/scripts/account-audit.sh   # 应为 60 行以上；0 行 = 空文件
   head -n 1 ~/practice/project/scripts/account-audit.sh  # 应显示 #!/usr/bin/env bash
   tail -n 1 ~/practice/project/scripts/account-audit.sh  # 应显示 fi
   ```

   三项都对再运行：

   ```bash
   chmod 755 ~/practice/project/scripts/account-audit.sh
   bash -n ~/practice/project/scripts/account-audit.sh
   bash ~/practice/project/scripts/account-audit.sh | tee ~/practice/04/account-audit.out
   ```

   预期能看到类似这样的输出（uid 数字、组列表以你的机器为准）：

   ```
   == 账号与 sudo 基线检查：2026-12-09 10:00:00 ==
   主机：iZbp128c7gtbt4q4v14htmZ   执行用户：duanzekun   系统：Linux

   OK   账号 opsdeploy                 存在 uid=1001 主组=ops shell=/bin/bash
   OK   账号所属组                    ops adm
   OK   sudo 全权                     opsdeploy 不在 sudo 组（最小权限）
   ...
   == 检查结束：共检查 9 项，0 项需要人工确认 ==
   退出码 0：账号与 sudo 基线符合预期。
   ```

   > [!warning] `bash -n` 不打印任何东西是正常的
   > 它只查语法、不运行脚本。真正出结果的是最后那条带 `| tee` 的命令。如果连标题都没打印，多半是空文件或粘贴被截断，回到 `cat >` 重来。

   验收标准：脚本在 `~/practice/project/scripts/account-audit.sh`，`bash -n` 无报错；`~/practice/04/account-audit.out` 里至少有 6 行以 `OK`/`WARN`/`INFO` 开头，出现 `opsdeploy` 和 `/etc/sudoers.d`，最后有「检查结束」汇总行。出现 `WARN` 时把那一行贴进「我的实操记录」，不要为了消掉 WARN 去改系统。

### 自动验收
做完实操任务后：在 Obsidian 里按 Ctrl+Shift+S →「🧪 验收」（按「学习设置.md」的验收方式运行；粘贴方式跑完后再选「📥 粘贴验收结果」）。结果会出现在下面：

![[学习/linux运维/实操/04-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%
```bash
duanzekun@iZbp128c7gtbt4q4v14htmZ:/home$ sudo -u opsdeploy bash -lc 'id -nG'                                                                                                                 ops adm 
```
```bash
duanzekun@iZbp128c7gtbt4q4v14htmZ:/home$    sudo -u opsdeploy sudo -n /usr/bin/id                                                                                                            uid=0(root) gid=0(root) groups=0(root),983(docker)  
```
```bash
duanzekun@iZbp128c7gtbt4q4v14htmZ:/home$ sudo -u opsdeploy sudo -n /usr/bin/cat /etc/shadow                                                                                                  sudo: I'm sorry opsdeploy. I'm afraid I can't do that    
```
```bash
duanzekun@iZbp128c7gtbt4q4v14htmZ:/home$ sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx --no-pager                                                                                sudo: I'm sorry opsdeploy. I'm afraid I can't do that  
```
```bash
duanzekun@iZbp128c7gtbt4q4v14htmZ:/home$ sudo -u opsdeploy sudo -n /usr/bin/systemctl status nginx                                                                                           ● nginx.service - A high performance web server and a reverse proxy server                                                                                                                        Loaded: loaded (/usr/lib/systemd/system/nginx.service; enabled; preset: enabled)                                                                                                             Active: active (running) since Tue 2026-12-08 06:52:06 CST; 1 day 14h ago                                                                                                                Invocation: 1dffe2289ff64703a13c0dbdf6a88594                                                                                                                                                       Docs: man:nginx(8)                                                                                                                                                                       Main PID: 268347 (nginx)                                                                                                                                                                        Tasks: 3 (limit: 608)                                                                                                                                                                       Memory: 1.4M (peak: 3.2M, swap: 1.8M, swap peak: 1.8M)                                                                                                                                          CPU: 32ms                                                                                                                                                                                 CGroup: /system.slice/nginx.service                                                                                                                                                                  ├─268347 "nginx: master process /usr/sbin/nginx -g daemon on; master_process on;"                                                                                                            ├─268348 "nginx: worker process"                                                                                                                                                             └─268349 "nginx: worker process"                                                                                                                                                                                                                                                                                                                                             Dec 08 06:52:06 iZbp128c7gtbt4q4v14htmZ systemd[1]: Starting nginx.service - A high performance web server and a reverse proxy server...                                                     Dec 08 06:52:06 iZbp128c7gtbt4q4v14htmZ systemd[1]: Started nginx.service - A high performance web server and a reverse proxy server. 
```

## 我的总结
%% 学之前先在每个读前问题下写一句「我的猜测」。学完合上讲义，自己写 5 行左右。写完按 Ctrl+Shift+S →「总结写好了」。 %%
这节课我主要学习了两个方面的内容：

1. 创建运维账号与权限管理：
在创建运维账号并授予权限时，要注意它的安全边界，执行最小权限原则。比如，如果一个运维账号只是用来查看服务器的运行状态，那就只需要给它 sudo 查看状态的命令即可，不能过多地授予其他权限，否则会引起安全风险。

2. sudoers 文件设置注意事项：
(a) 格式要求：不能以点（.）和波浪号（~）结尾，否则不会识别配置文件。
(b) 设置原则：尽量单独设置，以免发生错误时导致 sudo 整体无法使用。
(c) 验证流程：设置完之后，要使用检查命令去检查一遍语法是否合规。语法合规之后，先跑测试；测试全部跑通之后，才关掉现有的会话。
## AI 反馈

> [!important] 最该改的 3 条
> 1. **sudo 提权的机制整段没写**：你只写了「给最小权限」，没说 sudo 凭什么从普通用户变成 root。应该是：`sudo` 这个文件带 SUID（`-rwsr-xr-x`），内核启动它时把 **EUID 设成 root**，它「先有 root，再按 sudoers 决定这条命令放不放行」，验证的是你自己的密码而不是 root 的。
> 2. **sudoers.d 文件名规则记错了**：不是「以点结尾」才不识别，而是**名字里任何位置带 `.`** 都会被 sudo 静默跳过；`opsdeploy.conf` 中间有点，照样不生效，而且不报错，这才是最难查的地方。
> 3. **「拆成单独文件就不会让 sudo 整体坏掉」理解反了**：`/etc/sudoers` 会读 `sudoers.d/` 里的每一个文件，**任何一个片段语法错，所有 sudo 调用都会失败**。拆分的价值是隔离、回滚只删一个文件、出错好定位，不是「防锁死」；语法错的常见后果是 sudo 全挂，而「冒充身份/越权」来自规则写得太宽。

> [!note]- 详细反馈
> **🔮 猜测对照**
> - 猜对：问题 2「要新开会话才生效」；问题 3「拆文件便于删除撤销、写坏会锁死、改前必须先校验」；问题 4「第二种只能查看状态」；问题 5「644 会让哈希泄露、能被离线破解」；问题 1 的前半「root 权限过大容易出事故」。
> - 你原来以为 `sudo` 是「保存了哪些用户能执行 root 权限的数据」，其实是：`sudo` 自己带 SUID，启动时被内核设成 root（EUID=0），之后每次按 sudoers 规则现查现判。
> - 你原来以为「sudo 配置写错会被人冒充身份、用 root 搞破坏」，其实是：**语法写错**的典型结果是 sudo 全部不可用、连你自己也修不了；「冒充/越权」来自规则写得太宽（`ALL`、裸命令、给写操作配 `NOPASSWD`），这是两回事。
> - 你原来以为 `.conf` 是「文件类型不一样」，其实是：sudo 主动跳过名字里带 `.` 的文件（编辑器的备份、包管理器留下的 `.conf` 都不该被当成规则），静默跳过、不报错。
> - 你原来以为第一种写法最坏是「所有数据被删」，更本质的是「任意代码以 root 运行」：`systemctl` 能 `start`/`stop`/`enable`，还能 `link` 一个自己写的 unit 再启动；删数据只是其中一种后果。
> - 你原来以为 666 只是「可能被看到」，其实是：666 是**可写**，别人能把自己的密码哈希写进 root 那一行，然后 `su` 或登录就成了 root；644 才是「只读、可离线暴力破解」。
>
> **✅ 抓住的要点**
> - 最小权限的方向对：只读账号只给只读命令，不给「整个程序」。
> - sudoers 用单独文件、写坏会锁死、改前先校验、测试通过再收掉备用会话——流程骨架是对的。
> - 授权记录 why/risk/rollback 三行齐全，回滚顺序「先删片段、再 userdel、再 groupdel」正确。
> - 实操 3/3 全过，证据链完整（`visudo-check.txt`、`sudo-l.txt`、`account-audit.out`）。
>
> **❌ 理解错误**
> - 「不能以点（.）和波浪号（~）结尾」→ 规则是「名字里**任何位置**有 `.`」或「以 `~` 结尾」都会被跳过。`opsdeploy.conf` 不是「以点结尾」，但同样被跳过；`opsdeploy.v2` 也一样。讲义六原话：「sudo 读 sudoers.d 时会跳过名字里带 `.` 或以 `~` 结尾的文件」。
> - 「尽量单独设置，以免发生错误时导致 sudo 整体无法使用」→ 单独设置**不能**避免这件事。讲义六原话：「只要有一个文件语法错误，**所有** sudo 调用都会失败，包括你想用 sudo 去修它的那次」。拆分的三个好处是：不同来源互不干扰、回滚只删一个文件、出错好定位。
> - 授权记录 risk 行「NOPASSWD 它放大了不需要使用密码的话，也可以进行用户切换」→ 不对。`NOPASSWD` 只跳过密码校验，不改变 Runas 范围；你的规则是 `(root)` 且命令固定，`opsdeploy` 不能借它切到别的用户（`sudo -u` 要另行授权）。真正的风险是：拿到这个账号或它密钥的人，可以免密以 root 跑这两条命令。
> - 「不会识别配置文件」→ 更准确是「**静默**跳过」：不报错、不提示，规则就是不生效，所以最难查。
>
> **⚠️ 遗漏的重要内容**
> 1. 组变更的生效边界：内核看的是**进程登录时保存的组列表**，不是实时查 `/etc/group`；`usermod -aG` 只改磁盘，旧 shell 里 `id` 看不到、访问 `adm` 的文件照样被拒。要新会话（重新登录，或 `sudo -u opsdeploy bash -lc 'id -nG'`）才生效。你猜对了结论，但总结里没写机制。
> 2. 命令是「路径 + 参数序列完全匹配」：规则写 `systemctl status nginx`，多一个 `--no-pager` 或换成 `restart` 都拒绝。这是最小权限能落地的前提。
> 3. 为什么不用 root 的三条理由只写了「权限过大」：还有**不可审计**（都记成 root，查不出是谁）和**最小权限**（root 全有或全无，sudo 能只给两条命令）。
> 4. `NOPASSWD` 的风险边界：只读命令可以接受；写、重启、删除类命令不要免密。授权记录里提到了风险，但总结没提炼成规则。
> 5. `usermod -aG` 的 `-a` 不能省：少了 `-a`，`usermod -G` 会把原有附加组**全部替换**成新列表，是「越改越没权限」的常见事故。
>
> **🛠 实操检查**
> - 验收 3/3 全过，四项「完成标准」都已勾选。
> - 任务1：组 `ops adm`、不在 `sudo` 组；片段 `440 root:root`；`visudo-check.txt` 有 `parsed OK`；`sudo-l.txt` 只有两条且带 `NOPASSWD`；`sudo -n /usr/bin/id` 输出 `uid=0(root)`，`cat /etc/shadow` 和带 `--no-pager` 的 `systemctl` 都被拒。补充：`id` 输出比讲义多了 `983(docker)`，那是 root 自己在 `docker` 组里，不影响「EUID=0」这个结论；拒绝文案是 sudo-rs 的 `sudo: I'm sorry opsdeploy...`，和讲义里经典 sudo 的 `Sorry, user ...` 不同，语义一样。
> - 任务2：格式、两条 allow、why/risk/rollback 都过了；risk 行有一处概念错误（见上面 ❌ 第 3 条），验收只查「有没有写」、不查内容对错，改不改由你决定。
> - 任务3：脚本在 `~/practice/project/scripts/`，`bash -n` 通过，输出有 6 行以上 `OK/WARN/INFO` 和汇总行，`account-audit.out` 已保存。
> - 库里的 `项目/scripts/account-audit.sh` 和 `项目/里程碑/M1-基线加固.md` 不在服务器上，验收脚本查不到，请自己确认已保存（验收结果最后一行也提示了）。
>
> **🔗 和我划线提问相关的点**
> - [[学习/linux运维/问答/⚠️ 你抓住了「SUID 借的是属主身份」这个原理，但这题真 20261202-155454]]：那条提问把「sudo 的授权模型」列为第 04 课才讲的前置知识，本课讲完了。现在可以补上第 6 块：sudo 是「按人、按命令授权，可审计、可收窄」；它和你给 `deploy.sh` 加 SUID 是两种模型——前者靠受控的规则表，后者靠文件属主，所以脚本的 SUID 会被内核忽略，而 sudo 的 SUID 正是它能工作的前提。

## 测验记录

- 2026-12-10 读后测验：[[学习/linux运维/测验/04-用户组与sudo 读后 20261210-1012]]（2.5/5）
- 2026-12-11 复习（D+1）：[[学习/linux运维/测验/复习 20261211-1500]] 1.5/4
- 2026-12-17 复习（D+7）：[[学习/linux运维/测验/复习 20261217-1605]] 0/2
- 2026-12-26 复习（D+3）：[[学习/linux运维/测验/复习 20261225-2234]] 4.5/6
