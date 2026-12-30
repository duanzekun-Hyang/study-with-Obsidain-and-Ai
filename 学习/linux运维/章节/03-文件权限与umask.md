---
type: 章节
lesson: "03"
status: 读前
project: "linux运维"
mode: "skill"
unit: "03"
quiz_score: "2.5/5"
next_review: "2026-12-15"
concepts:
  - "[[学习/linux运维/概念/属主属组与 chown]]"
  - "[[学习/linux运维/概念/umask 默认权限掩码]]"
  - "[[学习/linux运维/概念/文件权限与 chmod]]"
  - "[[学习/linux运维/概念/特殊权限 SUID-SGID-粘滞位]]"
  - "[[学习/linux运维/概念/stat 与 inode 元数据]]"
  - "[[学习/linux运维/概念/namei 逐级路径权限排查]]"
  - "[[学习/linux运维/概念/用户组与 UID-GID]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/Shell Shebang 与静态语法检查]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：读懂 `ls -l`，掌握 chmod / chown / umask，理解 SUID、SGID、粘滞位

> [!info] 本课在项目中的位置
> 里程碑 M1「上线与加固」（第 01～06 课）——本课产出：一份关键文件权限基线检查脚本 `项目/scripts/perm-audit.sh`，部署到练习环境固定目录 `~/practice/project/scripts/` 并运行一次，输出存 `~/practice/03/perm-audit.out`。检查结论追加到 `项目/里程碑/M1-基线加固.md`。

## 完成标准
- [x] 指定目录和文件的权限、属主符合要求
- [x] 能解释 umask 022 下新建文件和目录的权限
- [x] 本课项目产出：`项目/scripts/perm-audit.sh` 已部署到 `~/practice/project/scripts/`，能运行并把输出保存到 `~/practice/03/perm-audit.out`

## 读前问题
1. `ls -l` 输出的第一列有 10 个字符，例如 `-rwxr-x---`。第 1 个字符和后面 9 个字符分别表示什么？后面的 9 个字符又分成哪三组、每组给谁？
   - 我的猜测：第一个字符代表这个文件的类型，比如说是目录文件、二进制文件或者普通文件。

后面的几个字符分为三组：
第一组：代表这个文件拥有者的权限，R 代表有读取权限，W 代表有写的权限，X 代表有执行的权限。
第二组：代表拥有者所在的用户组内，用户组拥有什么权限。
第三组：代表普通用户组有什么权限。
1. 想让文件 `deploy.sh` 只有属主能读、写、执行，同组只能读和执行，其他人什么都不能做，权限数字是多少？用数字写法的完整 `chmod` 命令怎么写？
   - 我的猜测：不知道
1. umask 是 022 时，新建普通文件和新建目录的默认权限分别是多少？为什么普通文件的起点是 666 而不是 777？
   - 我的猜测：不知道
1. 当前在 `/home/duanzekun/practice/03`，执行 `cd ../03/demo` 后 `pwd` 输出什么？如果要给这个目录里的 `deploy.sh` 设成 750，用绝对路径写出完整命令。
   - 我的猜测：cd `/home/duanzekun/practice/03/demo`  
1. `/tmp` 的权限是 `drwxrwxrwt`，最后的 `t` 是什么？它解决什么问题？SUID 和 SGID 又分别用在哪里、在 `ls -l` 里长什么样？
   - 我的猜测：buzhidao

## 讲义

### 一、先看一个完整例子：把 `deploy.sh` 从「不能执行」改成 750

你在服务器上写了一个部署脚本，直接运行却报错。跟着做一遍（全部在 `~/practice/03/` 下，可以放心改）：

```bash
mkdir -p ~/practice/03/demo
cd ~/practice/03/demo
printf '#!/usr/bin/env bash\necho "deploy ok"\n' > deploy.sh
ls -l deploy.sh
```

预期输出（大小、时间会随你的环境变，重点看第一列）：

```
-rw-r--r-- 1 duanzekun duanzekun 37 Nov 14 10:00 deploy.sh
```

> [!note] 如果你的 umask 不是 022
> 新建的 `deploy.sh` 可能显示 `-rw-------`（umask 077）或别的权限。先按你的实际输出看，不影响下面的操作；第五节会解释 umask 怎么决定这个默认值。

试着运行：

```bash
$ ./deploy.sh
bash: ./deploy.sh: Permission denied
```

原因：`-rw-r--r--` 里没有 `x`（execute，执行），所以 shell 不能把它当程序启动。

给它加上执行权限，并且只让属主可写：

```bash
chmod 750 deploy.sh
ls -l deploy.sh
./deploy.sh
```

预期输出：

```
-rwxr-x--- 1 duanzekun duanzekun 37 Nov 14 10:00 deploy.sh
deploy ok
```

`750` 这三个数字，分别对应「属主、属组、其他人」：

| 数字 | 二进制 | 权限 | 给谁 |
|---|---|---|---|
| 7 | 111 | `rwx` 读、写、执行 | 属主（user，`u`） |
| 5 | 101 | `r-x` 读、执行 | 属组（group，`g`） |
| 0 | 000 | `---` 什么都不能做 | 其他人（others，`o`） |

注意 `chmod` 是**改权限**，不改文件内容，也不改「谁拥有它」。

再演示一次「符号写法」，做同样的事，顺便看清每一步：

```bash
chmod 640 deploy.sh
ls -l deploy.sh        # -rw-r-----
chmod u+x deploy.sh
ls -l deploy.sh        # -rwxr-----
chmod g+rx deploy.sh
ls -l deploy.sh        # -rwxr-x---
```

最后一行又回到了 750。数字写法一次设定全部权限，符号写法适合「在现有权限上加减某一项」。

如果这个文件被别的用户拿走了，需要 `chown`（change owner，改属主）拿回来。**改属主一般要 root**，所以用 `sudo`：

```bash
sudo chown root:root deploy.sh
ls -l deploy.sh
sudo chown "$(id -un):$(id -gn)" deploy.sh
ls -l deploy.sh
```

预期看到属主先从 `duanzekun duanzekun` 变成 `root root`，再变回来。`$(id -un)` 是当前用户名，`$(id -gn)` 是当前用户的主组名；用它们比手写用户名更不容易错。

这一节已经把本课的主线走完了：**看懂权限 → 用 chmod 改 → 用 chown 改属主**。下面把每一步的规律拆开讲。

### 二、读懂 `ls -l` 的第一列

```bash
$ ls -l deploy.sh
-rwxr-x--- 1 duanzekun duanzekun 37 Nov 14 10:00 deploy.sh
```

```mermaid
flowchart LR
  A["-rwxr-x---"] --> B["第 1 位：类型<br/>- 普通文件 / d 目录 / l 符号链接"]
  A --> C["第 2～4 位：属主 u<br/>rwx = 7"]
  A --> D["第 5～7 位：属组 g<br/>r-x = 5"]
  A --> E["第 8～10 位：其他人 o<br/>--- = 0"]
```

| 位置       | 例子                    | 含义                                             |
| -------- | --------------------- | ---------------------------------------------- |
| 第 1 位    | `-`                   | 文件类型：`-` 普通文件、`d` 目录（directory）、`l` 符号链接（link） |
| 第 2～4 位  | `rwx`                 | 属主（user，`u`）的权限                                |
| 第 5～7 位  | `r-x`                 | 属组（group，`g`）的权限                               |
| 第 8～10 位 | `---`                 | 其他人（others，`o`）的权限                             |
| 第 2 列    | `1`                   | 硬链接数（先不用管）                                     |
| 第 3、4 列  | `duanzekun duanzekun` | 属主、属组                                          |
| 第 5 列    | `37`                  | 字节数                                            |
| 后面       | `Nov 14 10:00`        | 最后修改时间                                         |
| 最后       | `deploy.sh`           | 文件名                                            |

`r`、`w`、`x` 对**文件**和**目录**的意思不一样，这是本课最容易混的一点：

| 权限              | 对文件                     | 对目录                   |
| --------------- | ----------------------- | --------------------- |
| `r`（read，读）     | 读取文件内容（`cat`、`less`）    | 列出目录里有哪些名字（`ls`）      |
| `w`（write，写）    | 修改文件内容                  | 在目录里新建、删除、重命名文件       |
| `x`（execute，执行） | 把文件当程序运行（`./deploy.sh`） | 进入目录、按路径访问里面的文件（`cd`） |

两个重要推论：

1. **能不能删一个文件，看的是它所在目录的 `w`，不是文件自己的 `w`**。目录可写，你就能删掉里面只读的文件（粘滞位会再加一层限制，见第六节）。
2. **目录没有 `x`，即使有 `r` 也进不去**：`ls` 能看到名字，但 `cd` 和按路径打开文件都会被拒绝。

查看目录本身（而不是里面的内容）要用 `ls -ld`：

```bash
$ ls -ld ~/practice/03/demo
drwxr-xr-x 2 duanzekun duanzekun 4096 Nov 14 10:00 /home/duanzekun/practice/03/demo
```

`-d` 是 directory，表示「只看这个目录本身」；不加 `-d` 会列出目录里面的东西。

### 三、chmod：改权限

`chmod` 是 **ch**ange **mod**e（改变模式位）的缩写。它有两种写法。

#### 3.1 数字写法：一次说清三组权限

每一位是 0～7，由 `r=4`、`w=2`、`x=1` 相加得到：

| 数字 | 组成 | 权限 |
|---|---|---|
| 7 | 4+2+1 | `rwx` |
| 6 | 4+2 | `rw-` |
| 5 | 4+1 | `r-x` |
| 4 | 4 | `r--` |
| 3 | 2+1 | `-wx` |
| 2 | 2 | `-w-` |
| 1 | 1 | `--x` |
| 0 | 0 | `---` |

常见组合：

| 命令 | 结果 | 典型用途 |
|---|---|---|
| `chmod 644 文件` | `rw-r--r--` | 普通配置、文本文件：所有人可读，只有属主可写 |
| `chmod 600 文件` | `rw-------` | 私钥、密码文件：只有属主能碰 |
| `chmod 755 目录` | `rwxr-xr-x` | 站点目录、程序目录：所有人可进、可读，只有属主可写 |
| `chmod 750 文件` | `rwxr-x---` | 部署脚本：属主全权，同组可读可执行，其他人无权 |
| `chmod 640 文件` | `rw-r-----` | 含敏感信息的配置：同组可读，其他人无权 |
| `chmod 700 目录` | `rwx------` | 家目录、`~/.ssh`：只有属主能进 |
| `chmod 2770 目录` | `rwxrws---` | 团队共享目录：同组可写，新建文件继承目录的组（SGID） |
| `chmod 1777 目录` | `rwxrwxrwt` | 公共投递目录：谁都能写，但只能删自己的文件（粘滞位） |

验证时用 `stat -c '%a %n'`（`%a` 是权限的八进制，`%n` 是文件名），比肉眼看 `ls -l` 更准：

```bash
$ stat -c '%a %n' deploy.sh
750 deploy.sh
```

#### 3.2 符号写法：在现有权限上加减

格式是 `chmod [ugoa][+-=][rwx] 文件`：

| 字母 | 含义 |
|---|---|
| `u` | user，属主 |
| `g` | group，属组 |
| `o` | others，其他人 |
| `a` | all，所有人（`u`+`g`+`o`） |
| `+` | 增加权限 |
| `-` | 去掉权限 |
| `=` | 设定成指定权限，没写出的部分全部清掉 |

```bash
chmod u+x deploy.sh      # 属主加执行
chmod g-w deploy.sh      # 属组去掉写
chmod o= deploy.sh       # 其他人权限清空
chmod a+r deploy.sh      # 所有人加读
chmod u=rwx,g=rx,o= deploy.sh   # 等价于 chmod 750
```

> [!note]- `chmod +x` 不带 `u`/`g`/`o` 时
> 它等价于 `a`（所有人），但会被 umask 影响：umask 里为 1 的位不会被加上。日常最稳妥的是写清楚 `u+x` 或 `a+x`，不要依赖默认行为。

#### 3.3 递归：`-R` 要格外小心

`-R` 是 recursive（递归），会把目录和里面**所有**东西一起改：

```bash
chmod -R 750 ~/practice/03/site
```

这条命令会把目录和里面的普通文件都设成 750，结果是**文本文件也带上了执行位**。更常见的做法是分开设：

```bash
find ~/practice/03/site -type d -exec chmod 750 {} \;
find ~/practice/03/site -type f -exec chmod 640 {} \;
```

> 划线提问：[[学习/linux运维/问答/find ~ practice 03 site -type 20261114-203318|❓]]

> [!warning] 不要对 `/`、`/etc`、家目录整体执行 `chmod -R`
> `sudo chmod -R 777 /` 或 `chmod -R 700 ~` 可能让 SSH 密钥、`/etc/shadow`、系统命令的权限全部错掉，轻则服务起不来，重则再也登录不上服务器。练习只改 `~/practice/03/` 下自己建的文件；系统文件只在第 06 课按加固清单逐项处理。
>
> 也不要用 `chmod 777` 去「解决」Permission denied。777 等于让任何登录用户都能改你的文件，是把问题藏起来，不是修好。

### 四、chown / chgrp：改属主和属组

- `chown`：**ch**ange **own**er，改属主。
- `chgrp`：**ch**ange **gr**ou**p**，改属组。

```bash
sudo chown root:root deploy.sh          # 属主和属组都改成 root
sudo chown duanzekun deploy.sh          # 只改属主
sudo chown :duanzekun deploy.sh          # 只改属组，等价于 chgrp duanzekun
sudo chown -R duanzekun:duanzekun ~/practice/03/site   # 递归改
```

查看结果：

```bash
$ stat -c '%a %U:%G %n' ~/practice/03/demo/deploy.sh
750 duanzekun:duanzekun /home/duanzekun/practice/03/demo/deploy.sh
```

> 划线提问：[[学习/linux运维/问答/stat -c ' a U G n' ~ practice 20261114-204418|❓]]

`%U` 是属主名，`%G` 是属组名，`%a` 是权限。

普通用户只能把属主改成自己（等于没改），把文件「送」给别人必须用 root。日常最常用的是 `sudo chown -R 用户:组 目录`，把整个站点或应用目录交还给运行它的账号。

> [!warning] `chown -R` 同样会跟错路径
> 执行前先 `pwd` 和 `ls -ld 目标` 确认路径，不要用 `~`、`/` 这类范围过大的目标。改错后恢复要靠记录（`stat` 先存一份）或快照。

### 五、umask：新建文件的默认权限从哪来

`umask` 是 **u**ser **mask**（用户权限掩码）。它不改变已有文件，只决定**新建**文件和目录默认带什么权限。

先看现状：

```bash
$ umask
0022
$ umask -S
u=rwx,g=rx,o=rx
```

`0022` 有 4 位：第一位是特殊权限位（本课先当 0），后三位是 `022`。`umask -S` 用符号形式显示同样的意思：拿走属组的 `w`、其他人的 `w`。

新建文件和目录时，系统先取一个「基准权限」，再用 umask 把对应的位**清掉**：

```mermaid
flowchart LR
  A["新建普通文件<br/>基准 666（rw-rw-rw-）"] --> C["减去/清掉 umask 里的位"]
  B["新建目录<br/>基准 777（rwxrwxrwx）"] --> C
  C --> D["umask 022<br/>文件 644 / 目录 755"]
  C --> E["umask 077<br/>文件 600 / 目录 700"]
```

实测：

```bash
mkdir -p ~/practice/03/umask
cd ~/practice/03/umask
umask 022
touch umask022-file.txt
mkdir umask022-dir
umask 077
touch umask077-file.txt
mkdir umask077-dir
stat -c '%a %n' umask022-file.txt umask022-dir umask077-file.txt umask077-dir
umask 022
```

预期输出：

```
644 umask022-file.txt
755 umask022-dir
600 umask077-file.txt
700 umask077-dir
```

规律：

| umask | 新建文件 | 新建目录 |
|---|---|---|
| 022 | 644 | 755 |
| 077 | 600 | 700 |
| 002 | 664 | 775 |
| 027 | 640 | 750 |

为什么文件基准是 666 而不是 777？因为**新建的文件默认不给执行位**。执行位要你显式加（`chmod u+x`），这样下载来的文本、配置不会被误当成程序执行。

> [!note] 不是简单相减
> 更准确的说法是「基准权限 **按位与** umask 的**反码**」：`权限 = 基准 & ~umask`。
> 多数常见 umask 看起来像减法，但例如 `umask 011`：文件仍是 `666`（文件基准里本来就没有 `x` 位，清 `x` 没影响），目录是 `766`。所以记住「清掉 umask 里为 1 的位」，比背减法可靠。

几个容易忽略的点：

- `umask` 只影响**当前 shell 及它启动的子进程**。在终端里 `umask 077` 后新开的文件是 600，但**已经存在的文件不变**；关掉终端重开，通常会回到登录时的默认值。
- Ubuntu 的默认 022 来自登录配置（`/etc/login.defs` 的 `UMASK`、`/etc/profile` 等）。可以只读查看：

  ```bash
  grep -n -i umask /etc/login.defs /etc/profile
  ```

  预期能看到 `UMASK 022` 或 `umask 022` 这样的行（不同版本行号不同）。
- 想让**某个目录里新建的文件**固定属于某个组，用 SGID（下一节），不是靠 umask。

### 六、特殊权限：SUID、SGID、粘滞位

普通权限前面还有一位「特殊权限位」，数字 4、2、1：

| 数字  | 名称   | 英文原词         | 加在什么上         | 效果                                              |
| --- | ---- | ------------ | ------------- | ----------------------------------------------- |
| 4   | SUID | set user ID  | 可执行文件         | 运行时以**文件属主**的身份执行                               |
| 2   | SGID | set group ID | 目录（最常用）、可执行文件 | 目录里新建的文件继承目录的**属组**（子目录也继承 SGID）；可执行文件上则以属组身份运行 |
| 1   | 粘滞位  | sticky bit   | 目录            | 只有文件属主、目录属主或 root 能删除/重命名里面的文件                  |

写法：`chmod 4755 文件`、`chmod 2770 目录`、`chmod 1777 目录`，或者 `u+s`、`g+s`、`o+t` [[学习/linux运维/问答/u+s 、 g+s 、 o+t 20261119-192720|❓]] [[学习/linux运维/问答/o+t 20261119-192143|❓]]。

#### 6.1 SUID

```bash
$ ls -l /usr/bin/passwd
-rwsr-xr-x 1 root root 68208 ... /usr/bin/passwd
```

属主那一组的 `x` 位置变成了小写 `s`，表示 SUID。`passwd` 需要写 `/etc/shadow`，普通用户没有这个权限，所以它靠 SUID 以 root 身份运行（程序内部再做限制）。
 [[学习/linux运维/问答/属主那一组的 x 位置变成了小写 s ，表示 SUID。 p 20261114-215338|❓]]

- 小写 `s`：SUID 已设，且属主有 `x`。
- 大写 `S`：SUID 已设，但属主**没有** `x`——这种文件通常有问题。

##### 为什么非要有 SUID：三个条件互相打架

把「用户改自己的密码」拆成三条必须同时成立的要求：

| 要求 | 为什么 |
|---|---|
| 普通用户不能写 `/etc/shadow` | 它是 `640 root:shadow`，写权限只给 root；否则谁都能改别人的密码 |
| 只有 root 能写 | 密码哈希就是全系统的身份凭证，必须由 root 统一保管 |
| 操作必须由普通用户自己发起 | 改密码前要先验证旧密码；让 root 代办等于把别人的密码交出去，既不合规也不现实 |

三条单看都对，合起来就死锁：**唯一的写入口在 root 手里，唯一合法的发起人却是普通用户。** 矛盾就在这里。

SUID 没有打破其中任何一条，而是在中间开一个受控的代办窗口：`/usr/bin/passwd` 归 root 所有、普通用户只能执行不能改；执行的那一瞬间，内核把进程的**有效用户 ID（EUID）** 临时换成文件属主 root，进程于是能写 `/etc/shadow`；程序自己再用**真实用户 ID（RUID）** 确认「真正启动我的是谁」，只允许改这个人的密码。进程一退出，EUID 消失，你的 shell 仍是原来的普通用户。

```mermaid
flowchart LR
  A["你执行 /usr/bin/passwd<br/>RUID = 你"] --> B["内核看到属主位是 s<br/>把 EUID 设成 root"]
  B --> C["进程能写 /etc/shadow"]
  C --> D["passwd 用 RUID 认出是你<br/>只改你这一条"]
  D --> E["进程退出<br/>EUID 消失"]
```

自己确认一下：`stat -c '%A %a %n' /usr/bin/passwd` 会显示 `-rwsr-xr-x 4755`，而 `/etc/shadow` 的 `640` 就是被保护的那道门。

所以 SUID 借出的是一次运行时的身份，不是文件所有权，更不是一个 root shell。这也正是它危险的地方：「以 root 运行」的这段代码由谁写、检查得严不严，决定了整台机器的安全；它只该出现在 `passwd`、`su`、`mount` 这类发行版维护的系统程序上。

查找系统里带 SUID 的程序（只读）：

```bash
find /usr/bin /usr/sbin -maxdepth 1 -type f -perm -4000
```

预期会列出 `passwd`、`su`、`mount`、`umount` 等，具体行数随系统而变。

##### 为什么脚本上的 SUID 会被忽略

上一段说「内核看到 `s` 就把 EUID 设成 root」，这里藏着前提：**那一步只有在内核自己把这个文件变成进程时才会发生**，也就是内核认识的二进制格式（ELF）。脚本不是这种格式，走的是另一条链路：

1. 你执行 `./deploy.sh`，内核 `exec` 时只读文件开头，看到 `#!`（shebang），它并不解析脚本正文；
2. 内核按 shebang 里的解释器路径，真正 exec 的是 `/bin/bash`——一个普通、没有 SUID 的二进制；
3. 于是 bash 以**你自己的身份**启动，再以这个身份去读 `deploy.sh`。脚本文件上的那个 `s`，从头到尾没有参与任何一步。

所以不是「Linux 平白无故不认这个位」，而是 SUID 生效的那一步（内核把文件变成进程、按属主设 EUID）对脚本根本不会发生。

那「让解释器也尊重脚本的 SUID」行不行？Linux 早期**支持过**，后来主动禁掉了：内核先打开脚本读 shebang、再让解释器打开同一个文件，两步之间攻击者可以把脚本换成另一个文件，让以 root 身份运行的 bash 执行任意内容——一个经典的替换竞态（TOCTOU）。堵这个洞的代价比功能本身还大，于是改成一刀切：**脚本上的 SUID 一律忽略**。

配套记一条：SUID 只在**内核直接加载的二进制程序**上生效；脚本无效（`chmod 4755 deploy.sh` 后执行仍是你的身份）；挂载文件系统时加 `nosuid`（第 07 课）连二进制上的 SUID 也会失效。

> [!warning] 不要给自己写的程序或脚本加 SUID
> Linux 会**忽略**脚本（`#!/bin/bash` 开头）上的 SUID 位，加了也没用；给自己编译的程序加 SUID，等于给系统留了一个提权后门。SUID 只应出现在发行版维护的少数系统程序上。

#### 6.2 SGID

用在目录上最实用。团队共享目录设成 `2770`：

```bash
mkdir -p ~/practice/03/team
chmod 2770 ~/practice/03/team
ls -ld ~/practice/03/team
```

预期：

```
drwxrws--- 2 duanzekun duanzekun 4096 Nov 14 10:00 /home/duanzekun/practice/03/team
```

属组那一组的 `x` 位置变成了 `s`。效果：以后在这个目录里新建的文件，[[学习/linux运维/问答/属组自动跟着目录走 20261201-214211|属组自动跟着目录走]]，不用每次 `chgrp`。想让同组的人都能读写，目录设 `2770`，再配合 umask `002`（新文件 664）比较顺。

#### 6.3 粘滞位

```bash
$ ls -ld /tmp
drwxrwxrwt 12 root root 4096 Nov 14 10:00 /tmp
```

最后一位是 `t`：任何人都能在 `/tmp` 里建文件（`rwx` 对其他人开放），但**只能删自己建的文件**，不能删别人的。没有 `t` 的话，一个公共可写目录里的文件会被任何人删掉。

自己建一个投递目录：

```bash
mkdir -p ~/practice/03/site/share/inbox
chmod 1777 ~/practice/03/site/share/inbox
ls -ld ~/practice/03/site/share/inbox
```

预期：`drwxrwxrwt ... inbox`。

> [!note] 粘滞位只限制「删除和重命名」
> 它不限制读取或修改文件内容。要限制内容访问，还是得靠文件自己的 `r`/`w` 和目录的 `x`。

### 七、遇到 Permission denied 怎么查

不要一上来就 `chmod 777`。按顺序看三件事：

1. **我是谁**：

   ```bash
   id
   ```

   预期输出里有 `uid=...`、`gid=...`、`groups=...`。确认自己是不是属主、在不在属组里。

2. **文件本身的权限和属主**：  

   ```bash
   ls -l 文件
   stat -c '%a %U:%G %n' 文件
   ```

> 划线提问：[[学习/linux运维/问答/stat -c ' a U G n' 文件 20261130-111145|❓]]

3. **路径上每一层目录的 `x`**（最容易被忽略）：

   ```bash
   namei -l ~/practice/03/site/share/report.txt
   ```

> 划线提问：[[学习/linux运维/问答/namei -l ~ practice 03 site sh 20261130-111852|❓]]

   预期会逐层列出每一级目录的权限，大致像这样（家目录那一行可能是 `drwxr-x---` 或 `drwxr-xr-x`，以实际为准）：

   ```
   f: /home/duanzekun/practice/03/site/share/report.txt
   drwxr-xr-x root       root       /
   drwxr-xr-x root       root       home
   drwxr-x--- duanzekun  duanzekun  duanzekun
   drwxr-xr-x duanzekun  duanzekun  practice
   drwxr-xr-x duanzekun  duanzekun  03
   drwxr-xr-x duanzekun  duanzekun  site
   drwxrws--- duanzekun  duanzekun  share
   -rw-r----- duanzekun  duanzekun  report.txt
   ```

   只要有一层目录对「你」没有 `x`，后面的文件权限再宽也进不去。这也是为什么家目录常设 `750`：别人连门都进不来。

可以现场验证「父目录缺 x」的效果（`nobody` 是系统自带的低权限账号，只读演示，不改任何东西）：

```bash
mkdir -p ~/practice/03/private
echo secret > ~/practice/03/private/secret.txt
chmod 600 ~/practice/03/private/secret.txt
chmod 700 ~/practice/03/private
sudo -u nobody cat ~/practice/03/private/secret.txt
```

预期最后一条报 `Permission denied`：`secret.txt` 即使是 600，`private` 目录对其他人没有 `x`，`nobody` 也进不去。

> [!warning] 读 `/etc/shadow` 报 Permission denied 是正常的
> 它的权限是 `640 root:shadow`，普通用户本来就不该读。不要为了「能看」去改它的权限。

### 八、把本课用到项目里：权限基线检查

运维接手一台服务器，第一件事之一就是看关键文件和目录的权限有没有被改松。本课的项目产物 `项目/scripts/perm-audit.sh` 就是做这件事的：它只读 `stat`，把 5 个关键目标的实际权限和「应该是什么」对比，输出 `OK` 或 `WARN`。

完整脚本在 [[学习/linux运维/项目/scripts/perm-audit.sh]]，不用手打。它检查的目标是：

| 目标 | 期望权限 | 期望属主:属组 | 为什么 |
|---|---|---|---|
| `/etc/passwd` | 644 | root:root | 所有人可读，只有 root 能改 |
| `/etc/shadow` | 640 | root:shadow | 密码哈希，只给 root 和 shadow 组读 |
| `/etc/group` | 644 | root:root | 组信息，所有人可读 |
| `/etc/hosts` | 644 | root:root | 本机主机名解析，所有人可读、只有 root 可写；被改松可能被塞进错误的解析记录 |
| `/tmp` | 1777 | root:root | 公共临时目录，带粘滞位 |

脚本的核心逻辑就三件事：读实际权限、读实际属主、和期望值比较。先看懂再部署：

```bash
mode=$(stat -c '%a' "$path")
owner=$(stat -c '%U:%G' "$path")
if [ "$mode" = "$want_mode" ] && [ "$owner" = "$want_owner" ]; then
  printf 'OK   %-28s %s %s\n' "$path" "$mode" "$owner"
else
  printf 'WARN %-28s %s %s（期望 %s %s）\n' "$path" "$mode" "$owner" "$want_mode" "$want_owner"
fi
```

- `$(...)`：命令替换，把命令的输出取出来放进变量。
- `%-28s`：左对齐、至少 28 个字符宽，让输出列对齐。
- `[ ... ] && [ ... ]`：两个条件都成立才走 `if` 的第一支。

运行后如果出现 `WARN`，**先不要改系统文件**：把输出贴到问答里，第 06 课会按加固清单逐项处理。基线检查的价值是「发现不一致」，不是「看到 WARN 就 chmod」。

### 九、命令三问：它们为什么存在

前面几节讲的是「是什么、怎么用」。这一节换个角度，把本课几条命令放回它们诞生的场景里：每条命令都不是凭空多出来的，它一定在解决一个具体问题。下面统一用三个问题过一遍：

1. **为什么存在**：没有它，什么事做不了？
2. **能做什么**：它读什么、改什么、输出什么，边界在哪？
3. **运维里拿它干嘛**：什么场景下会真的敲它？

> [!tip] 这也是以后每课的开场方式
> 从第 04 课起，讲义每引入一条新命令，都会先回答这三问，再讲语法和选项；选项表只列这个场景真正会用到的。先有场景，再记参数，比背一张选项表牢。

#### 9.1 chmod：权限总得有个改的入口

**为什么存在**：Unix 是多用户系统，同一个文件对属主、同组、其他人要给不同待遇。这组 `rwx` 位存在 inode 里，内核每次打开文件都查它；但内核只负责「查」，不负责「改」。没有 `chmod`，改权限就得自己写程序去改磁盘上的 inode，既不安全也不现实。 [[学习/linux运维/问答/没有 chmod ，改权限就得自己写程序去改磁盘上的 ino 20261130-172738|❓]]

**能做什么**：按属主、属组、其他人三组，改读、写、执行位，以及 SUID、SGID、粘滞位。数字写法一次设全，符号写法在现有权限上加减。

**运维里拿它干嘛**：

- 新部署的脚本没有执行位，`./deploy.sh` 报 `Permission denied` → `chmod 750 deploy.sh`。
- 私钥、`.env`、备份文件改成 `600`，只让属主读。
- 站点目录 `755`、日志目录 `750`、公共投递目录 `1777`，把「谁能进、谁能改」一次定清楚。
- 团队共享目录 `2770`，配合 SGID 让新建文件自动继承属组。
- 排障时验证假设：改成正确权限，看问题是否消失；验证完按记录改回去，而不是长期 `777`。

#### 9.2 chown / chgrp：权限之外，还有「这是谁的」

**为什么存在**：`chmod` 回答「谁能做什么」，`chown` 回答「这东西是谁的」。两个问题必须分开。如果普通用户既能改权限又能随便改属主，他就能把文件「送」给别人、把磁盘用量算到别人头上，甚至把自己的文件伪装成 root 的。所以内核规定：改属主一般只有 root 能做，普通用户只能改自己文件的权限。

**能做什么**：改文件的属主和属组。`chown 用户:组` 一次改两个，`chgrp` 只改组，`-R` 递归。

**运维里拿它干嘛**：

- 服务以哪个账号运行，它要写的目录就得归谁。例如 Nginx 以 `www-data` 运行，上传目录、缓存目录要 `sudo chown -R www-data:www-data /var/www/站点/上传目录`。
- 用 root 手动跑过一次脚本，生成的日志、缓存变成 root 所有，服务再跑就写不进去 → 把属主改回服务账号。
- 迁移或解压数据后，文件的数字 UID 在新机器上对不上账号 → 按新机器的用户重新 `chown`。
- 交接目录时把属主从离职同事改成接手人（通常由 root 做）。

> [!warning] 递归前先确认路径
> `chown -R` 和 `chmod -R` 一样，路径写错会波及整棵树。执行前 `pwd`、`ls -ld 目标` 各看一次，不要用 `~`、`/` 这类范围过大的目标。

#### 9.3 umask：让「新建」的默认值本身就安全

**为什么存在**：文件在**创建的那一瞬间**就带着权限。如果先按系统默认建出来、再 `chmod`，中间有一小段时间权限是宽的；更麻烦的是，你不可能记得给每个新文件都补一次 `chmod`。`umask` 把默认值提前定好：创建时内核用「基准权限 & ~umask」，不需要第二次操作。

它还有一个 `chmod` 做不到的优点：**会被子进程继承**。在 shell 里 `umask 077`，这个 shell 启动的脚本、程序、服务都按 077 建文件。所以它是「给一类进程定安全默认值」的手段，不是给单个文件打补丁。

**能做什么**：设置当前 shell（及其子进程）新建文件和目录时要清掉哪些权限位；只影响之后新建的对象，不改已有文件。

**运维里拿它干嘛**：

- 备份、导密钥、生成证书的脚本开头写 `umask 077`，避免中间产物被同机其他用户读到。
- 写 systemd 服务时用 `UMask=0077`，让服务自己产生的文件默认只有服务账号能读。
- 团队共享目录用 `umask 002` 配合 SGID，新建文件同组可写，其他人仍然进不来。
- 排障时先 `umask` 看一眼：用户说「新建的文件别人读不了」，很可能他的 shell 是 077 而不是 022。

#### 9.4 stat：给脚本看的 `ls -l`

**为什么存在**：`ls -l` 是给人看的：`rwxr-x---` 一眼能懂，但脚本要比较「是不是 750」时，得把符号翻译回数字，容易出错。`stat` 直接给出八进制权限、属主、属组、inode、时间戳，格式稳定，适合放进 `if` 里比较——本课的 `perm-audit.sh` 就是靠它做基线检查。

**能做什么**：读取文件或目录的元数据，用 `-c` 指定输出格式（`%a` 权限、`%U:%G` 属主属组、`%n` 文件名、`%y` 修改时间）。

**运维里拿它干嘛**：

- 巡检脚本里对比关键文件的权限和属主，和基线不一致就报警。
- 改完权限后确认真的生效，尤其是递归改了一大片时。
- 排障看时间戳：`%y` 修改时间，判断文件最近一次被改是什么时候。
- 审计时记录 inode 和元数据，作为后续比对的依据。

#### 9.5 namei：Permission denied 时，把整条路径摊开

**为什么存在**：访问一个文件要经过路径上每一级目录，每一级都要有 `x`。`ls -l 文件` 只看最后一级，于是会出现「文件明明是 644，为什么还是进不去」——问题在父目录。`namei` 就是为这个盲区存在的：它把路径上每一级目录的权限、属主一次列出来。

**能做什么**：逐级解析路径，显示每一级的类型、权限、属主属组。

**运维里拿它干嘛**：

- 网站 403 排查：Nginx 用户对站点目录某一级没有 `x`，文件权限再对也读不到。
- 用户登录后进不了自己家目录：检查 `/home` 和家目录本身的 `x`。
- 挂载点、软链接多的路径，确认到底在哪一级被挡住。
- 配合 `id` 使用：先看「我是谁、在哪些组」，再看「每一级给不给我权限」。

#### 9.6 回头看 6.1：passwd 的三问

用同一套问题看 SUID 的例子，会更顺：

| 问题 | 答案 |
|---|---|
| 为什么存在 | 用户要改自己的密码，但密码文件只有 root 能写，操作又必须由用户自己发起 |
| 能做什么 | 校验旧密码，把新密码的哈希写进 `/etc/shadow` 里自己那一行 |
| 运维里拿它干嘛 | 新员工开通账号后设初始密码；用户忘记密码时由管理员重置（`sudo passwd 用户`）；批量建号时配合 `chpasswd` |

注意最后一行：管理员重置别人的密码时，是 root 直接运行 `passwd 用户名`，走的是 root 的权限，不需要 SUID 帮忙；SUID 服务的是「用户自己改自己」这一种场景。这也是判断「什么时候需要 SUID」的方法：**发起人和有权写的人不是同一个，又必须由发起人启动程序**，才需要这样一个受控的代办窗口。

#### 9.7 这几条命令在你接下来几课里的出场

| 命令 | 在本项目里的下一次出场 |
|---|---|
| chmod | 第 05 课把 `~/.ssh` 设成 700、`authorized_keys` 设成 600；第 06 课按加固清单逐项核对 |
| chown | 第 06 课把应用目录交给运行账号；M4 部署站点时会再遇到「服务账号写不进目录」 |
| umask | 第 10 课写备份脚本时用 `umask 077`，让备份文件一生成就是 600 |
| stat | 第 11、17 课的巡检脚本拿它和基线比对；本课 `perm-audit.sh` 已经在用 |
| namei | 第 20 课排查 Nginx 403、第 29～30 课分层排障时，用它确认是哪一级目录挡住了 |

### 十、命令速查

| 想做什么 | 命令 | 说明 |
|---|---|---|
| 看权限 | `ls -l 文件`、`ls -ld 目录` | `-d` 只看目录本身 |
| 精确看权限 | `stat -c '%a %U:%G %n' 文件` | 八进制 + 属主 + 属组 |
| 设权限 | `chmod 750 文件` | 数字写法 |
| 加减权限 | `chmod u+x 文件` | 符号写法 |
| 改属主/属组 | `sudo chown 用户:组 文件` | 一般要 root |
| 只改属组 | `sudo chgrp 组 文件` | 等价于 `chown :组` |
| 看 umask | `umask`、`umask -S` | 八进制 / 符号 |
| 临时改 umask | `umask 077` | 只影响当前 shell 之后新建的文件 |
| 查路径每层权限 | `namei -l 路径` | 排 Permission denied 的利器 |
| 查 SUID 程序 | `find /usr/bin /usr/sbin -maxdepth 1 -type f -perm -4000` | 只读 |

### 参考资料
- Ubuntu 26.04 `chmod(1)` 手册（uutils 版）：https://manpages.ubuntu.com/manpages/resolute/man1/chmod.1.html
- Ubuntu 26.04 `chown(1)` 手册：https://manpages.ubuntu.com/manpages/resolute/man1/chown.1.html
- Ubuntu 26.04 `umask(1)`（POSIX）：https://manpages.ubuntu.com/manpages/resolute/man1/umask.1posix.html
- GNU Coreutils 手册 · File permissions：https://www.gnu.org/software/coreutils/manual/html_node/File-permissions.html
- GNU Coreutils 手册 · Numeric Modes（4/2/1 特殊位）：https://www.gnu.org/software/coreutils/manual/html_node/Numeric-Modes.html
- GNU Coreutils 手册 · Umask and Protection：https://www.gnu.org/software/coreutils/manual/html_node/Umask-and-Protection.html
- Linux `inode(7)`（SGID 继承、粘滞位语义）：https://man7.org/linux/man-pages/man7/inode.7.html
- Ubuntu Server 文档：https://ubuntu.com/server/docs

> [!note] 版本差异
> 本课不使用参考书（2026-11-14 决定不上传那两本），讲义按你的 Ubuntu 26.04 环境和官方手册编写。和其他发行版的资料对照时注意：
> - 一些 CentOS / RHEL 资料用 `ls -Z` 看 SELinux 上下文、用 `chcon` 改上下文；你的 Ubuntu 26.04 用 AppArmor，默认 `ls -l` 没有这一列，本课也用不到 SELinux 命令。
> - Ubuntu 26.04 的 coreutils 由 rust-coreutils（uutils）提供，`chmod`、`chown`、`stat` 的参数与 GNU 版基本一致，本课用到的写法都能直接跑；细节有疑问以 `man chmod` 的本地输出为准。
> - 那些资料里的软件包管理和防火墙命令（如 `yum`、`firewalld`）本课不涉及，等第 09、22 课再对照。

## 实操任务
全部在服务器上做。前两个任务只改 `~/practice/03/` 下自己建的文件；第三个任务运行只读检查脚本，不改系统文件。

1. 任务1：建一套受限的站点目录并设好权限。
   依次执行：

   ```bash
   mkdir -p ~/practice/03/site/bin ~/practice/03/site/logs ~/practice/03/site/share/inbox
   touch ~/practice/03/site/bin/deploy.sh ~/practice/03/site/share/report.txt
   chmod 755 ~/practice/03/site
   chmod 750 ~/practice/03/site/bin ~/practice/03/site/logs
   chmod 750 ~/practice/03/site/bin/deploy.sh
   chmod 640 ~/practice/03/site/share/report.txt
   chmod 2770 ~/practice/03/site/share
   chmod 1777 ~/practice/03/site/share/inbox
   stat -c '%a %U:%G %n' ~/practice/03/site ~/practice/03/site/bin ~/practice/03/site/logs ~/practice/03/site/bin/deploy.sh ~/practice/03/site/share ~/practice/03/site/share/inbox ~/practice/03/site/share/report.txt
   ```

   再做一次属主练习：把 `site/share/report.txt` 临时交给 root，看 `ls -l` 的变化，再交还给自己：

   ```bash
   sudo chown root:root ~/practice/03/site/share/report.txt
   ls -l ~/practice/03/site/share/report.txt
   sudo chown "$(id -un):$(id -gn)" ~/practice/03/site/share/report.txt
   stat -c '%U:%G' ~/practice/03/site/share/report.txt
   ```

   验收标准：`stat` 的 7 行依次是 `755`、`750`、`750`、`750`、`2770`、`1777`、`640`（有的 `stat` 实现只显示后三位 `770`、`777`，以 `ls -ld` 里的 `s` 和 `t` 为准）；属主和属组都是你自己的用户名；最后一条 `stat` 输出 `你的用户名:你的主组名`。

2. 任务2：验证 umask 的作用，并写下你自己的解释。
   依次执行：

   ```bash
   mkdir -p ~/practice/03/umask
   cd ~/practice/03/umask
   umask 022
   touch umask022-file.txt
   mkdir umask022-dir
   umask 077
   touch umask077-file.txt
   mkdir umask077-dir
   stat -c '%a %n' umask022-file.txt umask022-dir umask077-file.txt umask077-dir
   umask 022
   ```

   然后建立记录文件，前两行照抄下面的格式，第三行用**你自己的话**解释「为什么文件是 644、目录是 755」，解释里要同时出现 `umask`、`666`、`777` 这三个词：

   ```bash
   printf '%s\n' 'umask=022 file=644 dir=755' 'umask=077 file=600 dir=700' > ~/practice/03/umask-record.txt
   echo '说明：把你自己的解释写在这里' >> ~/practice/03/umask-record.txt
   ```

   把第二行 `说明：` 后面的文字换成你自己的解释再执行。`>>` 是追加，不会覆盖前两行。

   验收标准：`stat` 输出依次为 `644`、`755`、`600`、`700`；`~/practice/03/umask-record.txt` 的前两行格式正确，并且有一句同时提到 `umask`、`666`、`777` 的解释。

3. 任务3：把权限基线检查脚本部署到固定目录并运行。

   在 Obsidian 里打开 [[学习/linux运维/项目/scripts/perm-audit.sh]]，点进正文按 `Ctrl+A` 全选、`Ctrl+C` 复制。回到服务器终端，先建目录、让 `cat` 等着接收内容：

   ```bash
   mkdir -p ~/practice/project/scripts ~/practice/03
   cat > ~/practice/project/scripts/perm-audit.sh
   ```

   在 Workbench 里**右键粘贴**（或按 `Ctrl+Shift+V`），让整段脚本落进去；粘完**单独按一次 `Ctrl+D`** 结束输入。

   > [!warning] 粘贴后先验证，再运行
   > `cat` 不会检查你粘了什么，粘空了也会「成功」。先用下面三条只读命令确认文件真的写进去了：
   >
   > ```bash
   > wc -l ~/practice/project/scripts/perm-audit.sh      # 完整脚本 50 行以上；显示 0 = 空文件，只有几行 = 没粘全
   > head -n 1 ~/practice/project/scripts/perm-audit.sh  # 应显示 #!/usr/bin/env bash
   > tail -n 1 ~/practice/project/scripts/perm-audit.sh  # 应显示 fi
   > ```
   >
   > `wc` 是 word count（数行数、字数），`-l` 是 lines（行）；`head` 取开头、`tail` 取末尾，`-n 1` 表示只取 1 行。三条都只读，不改文件。

   三项都对，再执行：

   ```bash
   chmod 755 ~/practice/project/scripts/perm-audit.sh
   bash -n ~/practice/project/scripts/perm-audit.sh
   bash ~/practice/project/scripts/perm-audit.sh | tee ~/practice/03/perm-audit.out
   ```

   运行后应看到标题、主机/用户、5 行 `OK`/`WARN`、结尾的「检查结束」和退出码说明，例如：

   ```
   == 权限基线检查：2026-11-30 11:40:00 ==
   主机：iZbp128c7gtbt4q4v14htmZ   执行用户：duanzekun

   OK   /etc/passwd                  644 root:root
   OK   /etc/shadow                  640 root:shadow
   OK   /etc/group                   644 root:root
   OK   /etc/hosts                   644 root:root
   OK   /tmp                         1777 root:root

   == 检查结束：共检查 5 项，0 项需要人工确认 ==
   退出码 0：全部符合基线。
   ```

   > [!warning] `bash -n` 什么都不打印是正常的
   > 它只检查语法，不运行脚本。看到它「一下就结束、没有结果」，**不代表脚本坏了，也不代表检查做完了**；真正出结果的是最后那条带 `| tee` 的命令。

   > [!warning] 如果连「== 权限基线检查 ==」都没有打印
   > 说明文件是空的或粘贴被截断了：`bash` 拿到空文件不会报错，会直接结束，看起来就像「运行完就自行结束了」，而且 `bash -n` 也照样通过。回到 `cat >` 重新粘贴，再用上面的 `wc -l` 验一次。
   > 另外，别把整段脚本直接粘到命令提示符下执行——脚本末尾有 `exit`，会把当前终端会话一起结束。
   >
   > **粘错的典型样子**：如果 `wc -l` 只有 6 行左右、`head -n 1` 显示 `# 粘贴 → 单独按 Ctrl+D`，说明粘进去的是讲义里**下面那段验证命令**，不是脚本本身。2026-11-30 服务器上的 `~/practice/project/scripts/perm-audit.sh` 就是这个状态（6 行、181 字节）。脚本要从 [[学习/linux运维/项目/scripts/perm-audit.sh]] 的正文整段复制（以 `#!/usr/bin/env bash` 开头、以 `fi` 结尾），不要从讲义的代码块里选。

   验收标准：脚本位于 `~/practice/project/scripts/perm-audit.sh`，`bash -n` 无报错；运行输出至少 5 行，每行以 `OK` 或 `WARN` 开头，覆盖 `/etc/passwd`、`/etc/shadow`、`/etc/group`、`/etc/hosts`、`/tmp` 五个目标；输出已保存到 `~/practice/03/perm-audit.out`。如果出现 `WARN`，把那一行和实际 `ls -l` 结果记到「我的实操记录」，**不要改系统文件**。最后在 [[学习/linux运维/项目/里程碑/M1-基线加固]] 的 03 行把状态改成「已验收」，并写一句「OK 几项 / WARN 几项」。

### 自动验收
做完实操任务后：在 Obsidian 里按 Ctrl+Shift+S →「🧪 验收」（按「学习设置.md」的验收方式运行；粘贴方式跑完后再选「📥 粘贴验收结果」）。结果会出现在下面：

![[学习/linux运维/实操/03-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 我的总结
%% 学之前先在每个读前问题下写一句「我的猜测」。学完合上讲义，自己写 5 行左右。写完按 Ctrl+Shift+S →「总结写好了」。 %%
这堂课主要学习了文件权限相关的内容，主要涉及目录和文件的权限、各自权限的特点，以及它们是以什么形式显示的。

比如，我们使用 ls -ld 命令来显示一个文件的权限。权限的显示规则如下：
第一位：显示文件是以什么类型存在的。
前 3 位：文件的属主权限。
中间 3 位：文件的分组权限。
后 3 位：其他人对该文件的权限。

在新建文件和目录时，默认权限分别是 666 和 777。我们可以使用 umask 命令对其权限进行操作，让后续在当前目录下生成的文件或目录都带有 umask 处理之后的权限码，这样方便我们确定后续生成的文件能够拥有哪些权限。

此外，我们还可以使用 chmod 命令来改变权限，以及使用 chown 和 chgrp 命令来进行操作。

学习这些内容主要是为了在运维中实际使用。后续我们还学习了使用脚本以及使用 stat 命令来
1. stat 命令：
用于固定数据的输出。比如使用 %i 来显示 8 进制权限、拥有者、所在分组以及名称等。

2. namei 命令：
可以对一整串目录进行权限查询。当我们遇到进不去某个文件或目录时，可以用它来查看权限卡在哪一层。

3. 特殊权限位（SUID、SGID 和 粘字位）：
(a) SUID：解决普通用户改密码需要 root 权限的问题。当我们加上 4 这个权限位时，属主那一栏原来的 x 会变成 s，这样我们就可以进行更改用户密码的操作。
(b) SGID：关于属组权限，加上 2 之后，后续我们在该商业目录下创建相应文件，都会自动划分到目录所属于的分组内，方便同一个组的用户进行操作。(c) Sticky Bit（粘字位）：当我们在一些共享的文件内进行操作时，我们可以对其进行读写，但不能对其进行重命名或删除。这样能保证我们自己创建的文件不会被别人删除。
## AI 反馈

> [!important] 最该改的 3 条
> - 把 666 / 777 当成新建文件和目录的默认权限 → 它们只是**基准值**，umask 022 下实际新建出来是文件 644、目录 755；umask 只影响当前 shell 及子进程之后新建的对象，不按目录生效。
> - 把 `stat` 的 `%i` 当成八进制权限 → `%i` 是 **inode 号**，八进制权限是 `%a`（属主 `%U`、属组 `%G`、路径 `%n`）；`stat` 也不是固定输出，而是按 `-c` 的模板读元数据。
> - 把粘滞位说成「共享文件里能读写、但不能重命名或删除」→ 粘滞位加在**目录**上，只限制「删除、重命名」别人的文件，不授予也不限制读写；能删别人文件的只有文件属主、目录属主和 root。

> [!note]- 详细反馈
> **🔮 猜测对照**
> - 第 1 题：第 1 位是文件类型，猜对了；但「二进制文件」不是一种类型，二进制程序仍然算普通文件 `-`。三组「属主 / 属组 / 其他人」也对了，第三组不是「普通用户组」，而是**既不是属主、也不在属组里的其他人**。符号是小写 `rwx`，不是大写。
> - 第 2 题：当时写「不知道」。现在要能答出 `750` 和 `chmod 750 deploy.sh`：7=rwx、5=r-x、0=---。你的总结里还没把这一组数字写出来。
> - 第 3 题：当时写「不知道」。现在你写的是「默认权限 666 和 777」——**这里正好是错的**：666/777 是基准，umask 022 之后才是 644/755。
> - 第 4 题：`pwd` 猜对了，是 `/home/duanzekun/practice/03/demo`；但后半问「用绝对路径设成 750」没写，应是 `chmod 750 /home/duanzekun/practice/03/demo/deploy.sh`。
> - 第 5 题：当时写「buzhidao」。现在能说出 SUID、SGID、粘滞位各自解决什么问题，方向对了，但细节有几处要修（见下）。
>
> **✅ 抓住的要点**
> - `ls -l` 第一列 10 个字符的拆法：1 位类型 + 3 组 rwx，分别给属主、属组、其他人。
> - `chmod` 改权限，`chown` / `chgrp` 改属主和属组，两件事分开了。
> - `namei` 能沿路径逐层看权限，意识到「进不去」可能卡在中间某一层。
> - 特殊位的大方向对：SUID 服务「普通用户改密码」，SGID 让新文件跟着目录的组走，粘滞位保护公共目录里自己的文件。
> - 能把课上的东西落到运维场景（脚本、`stat`、`namei`），不是在背命令。
>
> **❌ 理解错误**
> - 「在新建文件和目录时，默认权限分别是 666 和 777。」——666/777 是**基准权限**，不是最终默认值。新建时内核做的是 `基准 & ~umask`：umask 022 → 文件 `666 & ~022 = 644`，目录 `777 & ~022 = 755`。
> - 「让后续在当前目录下生成的文件或目录都带有 umask 处理之后的权限码」——umask **不按目录生效**，它只属于当前 shell（及它启动的子进程）。换一个终端、换一个目录，只要那个 shell 的 umask 不同，结果就不同；对已经存在的文件也没有影响。
> - 「stat 命令：用于固定数据的输出。比如使用 %i 来显示 8 进制权限」——`%i` 是 **inode 号**；八进制权限是 `%a`。`stat` 也不是「固定输出」，而是用 `-c` 指定模板，读 inode 里的元数据。
> - 「前 3 位：文件的属主权限」——第 1 位是类型，属主是**第 2～4 位**；说「前 3 位」会把类型位也算进去。
> - 「比如，我们使用 ls -ld 命令来显示一个文件的权限」——`-d` 是「只看目录本身」，看普通文件用 `ls -l` 就够；`-d` 不是显示权限的开关。
> - 「加上 4 这个权限位……这样我们就可以进行更改用户密码的操作」——SUID 不是「你可以改密码」，也不是给你 root 权限；它让**这个程序运行时**的 EUID 临时变成文件属主 root，程序内部再用 RUID 限制「只能改你自己的密码」，退出即失效。而且 Linux 会忽略脚本上的 SUID，`chmod 4755 deploy.sh` 不会让它以 root 运行。
> - 「当我们在一些共享的文件内进行操作时，我们可以对其进行读写，但不能对其进行重命名或删除」——粘滞位加在**目录**上，不是文件；它不授予读/写，只限制「删除、重命名」。能删或改名的只有文件属主、目录属主、root；别人能不能读你的文件，仍看文件自己的 r/w 和目录的 x。
>
> **⚠️ 遗漏的重要内容**
> 1. **目录的 r/w/x 与文件不同**：目录的 `x` 是「能进入、能按路径访问」；`w` 是「能在里面新建、删除、重命名」；只有 `r` 没有 `x` 时，`ls` 看得到名字却进不去。这是本课最容易混、也最常考的一点，总结里只写了「各自权限的特点」，没有展开。
> 2. **umask 的两个边界**：只影响之后新建的对象（已有文件不变）；只影响当前 shell 及子进程（不是全局、不是按目录）。
> 3. **Permission denied 的三步排查**：`id` 看我是谁 → `stat` / `ls -l` 看文件和属主 → `namei -l` 看路径上每一级目录的 `x`。你提到了 `namei`，但没有把顺序和「父目录缺 x」这个根因写出来。
> 4. **数字写法与符号写法**：`750` 的 7/5/0 怎么来，`chmod u+x`、`g+rx` 怎么在现有权限上加减；总结里只说了「可以用 chmod」，没有留下可复用的写法。
> 5. **特殊位的显示与前提**：SUID/SGID 的 `s` 与 `S`、粘滞位的 `t` 与 `T` 的区别；SUID 只对二进制程序有效、脚本无效；`chmod 777` 不是 Permission denied 的解法。
>
> **🛠 实操检查**
> - 验收结果：2026-12-01 22:24:44，**4 / 4 通过**（[[学习/linux运维/实操/03-验收结果]]），任务 1、2、3 的检查项全部 ✅。
> - 任务 1：`site` 树 7 项权限与属主符合要求（含 `share` 的 SGID 2770、`share/inbox` 的粘滞位 1777）→ 达标。
> - 任务 2：`umask/` 下 4 个对象 644/755/600/700 正确，`umask-record.txt` 两行格式正确、解释里含 666/777 → 验收通过。但总结把 666/777 说成「默认权限」，这条「能解释 umask 022 下新建文件和目录的权限」还不算真正达标，先别勾；把总结里那句话改成「基准 666/777，022 后是 644/755」再勾。
> - 任务 3：`perm-audit.sh` 已在 `~/practice/project/scripts/`，`bash -n` 通过，输出覆盖 5 个目标，`perm-audit.out` 已保存 → 达标。
> - 还差两件收尾：①「我的实操记录」还是空的，把 `perm-audit.out` 的 5 行 OK/WARN 和实际 `ls -l` 贴进去；② [[学习/linux运维/项目/里程碑/M1-基线加固]] 的 03 行还写着「待验收」，下面还留着 2026-11-30 的 0/4 旧结论，按任务 3 的要求改成「已验收」并写「OK 几项 / WARN 几项」。
>
> **🔗 和我划线提问相关的点**
> - [[学习/linux运维/问答/find ~ practice 03 site -type 20261114-203318]]：`chmod -R 750` 会把执行位糊到文本文件上；目录 750、文件 640 要分两趟用 `find -type d` / `-type f`。
> - [[学习/linux运维/问答/stat -c ' a U G n' ~ practice 20261114-204418]]：`-c` 后面是模板，`%a` / `%U` / `%G` / `%n` 是占位符，正是你 `%i` 写错的那一组。
> - [[学习/linux运维/问答/stat -c ' a U G n' 文件 20261130-111145]]：`%a` 是八进制权限（会带 4755/2770/1777 这些特殊位），`%i` 是 inode；`%a` 与 `%A` 的区别也在这条里。
> - [[学习/linux运维/问答/属主那一组的 x 位置变成了小写 s ，表示 SUID。 p 20261114-215338]]：SUID 借的是运行时 EUID，不是文件所有权，也不是 root shell；`s` 与 `S` 的区别见这条。
> - [[学习/linux运维/问答/u+s 、 g+s 、 o+t 20261119-192720]]：4/2/1 是三个独立位，`u/g/o` 只是显示位置；`u+t`、`o+s` 这类错配会静默无效。
> - [[学习/linux运维/问答/o+t 20261119-192143]]：粘滞位只限制删除和重命名，不限制读内容；`/tmp` 的 `drwxrwxrwt` 是标准例子。
> - [[学习/linux运维/问答/namei -l ~ practice 03 site sh 20261130-111852]]：`namei -l` 逐级列出路径，卡住的位置就是缺 `x` 的那一层。
> - [[学习/linux运维/问答/没有 chmod ，改权限就得自己写程序去改磁盘上的 ino 20261130-172738]]：`chmod` 命令谁都能运行，但只有属主和 root 能改成功；`chown` 才是基本只有 root 能做。总结里没区分这两个门槛。
> - [[学习/linux运维/问答/属组自动跟着目录走 20261201-214211]]：SGID 让新建文件的属组跟目录走，但属主仍是创建者、权限大小仍由 umask 决定；受益的人得真的在那个组里。

## 测验记录

- 2026-12-02 读后测验：[[学习/linux运维/测验/03-文件权限与umask 读后 20261202-1325]]（2.5/5）
- 2026-12-09 复习（D+1）：[[学习/linux运维/测验/复习 20261204-1132]] 1.5/3（本课第 3、5、8 题）
- 2026-12-11 复习（D+3）：[[学习/linux运维/测验/复习 20261211-1500]] 1.5/4
- 2026-12-23 复习计划：[[学习/linux运维/测验/复习 20261223-1524]] 提前结束，本课未获判分，原排期已恢复。
- 2026-12-26 复习（D+7）：[[学习/linux运维/测验/复习 20261225-2234]] 4.5/6
- 2026-12-30 复习（D+30）：[[学习/linux运维/测验/复习 20261230-2023#第 1 题|复习 20261230-2023 · 第 1 题]] 1/1
