---
type: 章节
lesson: "05"
status: 读前
project: "linux运维"
mode: "skill"
unit: "05"
quiz_score: "2/5"
next_review: "2026-12-14"
concepts:
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
  - "[[学习/linux运维/概念/StrictModes 与 .ssh 权限红线]]"
  - "[[学习/linux运维/概念/sshd_config 与第一匹配胜出]]"
  - "[[学习/linux运维/概念/SSH 安全加固与保旧会话]]"
  - "[[学习/linux运维/概念/SSH 客户端配置与 known_hosts]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/属主属组与 chown]]"
  - "[[学习/linux运维/概念/namei 逐级路径权限排查]]"
  - "[[学习/linux运维/概念/awk 字段处理]]"
---
❌ 任务3：sshd-baseline.txt 里 PermitRootLogin/PasswordAuthentication/PubkeyAuthentication/Port/HostKeyFingerprint 与本机实际一致，含一行你自己的风险说明

提示：记录要来自这台机器：PermitRootLogin、PasswordAuthentication、PubkeyAuthentication 从 /etc/ssh/sshd_config（和 sshd_config.d/ 片段）里读；Port 看实际监听（ss -tln），不一定是 sshd_config 里的一行；HostKeyFingerprint 用 ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub 取。另起一行写 # 风险：……（你自己的话，至少十来个字）。所属：[[学习/linux运维/路线图]] · 本课目标：生成 ed25519 密钥，配置 `authorized_keys` 和 `~/.ssh/config`，理解 `sshd_config` 关键项

> [!info] 本课在项目中的位置
> 里程碑 M1「上线与加固」（第 01～06 课）——本课产出：
> 1. 一份 SSH 登录面基线只读检查脚本 `项目/scripts/ssh-audit.sh`，部署到练习环境固定目录 `~/practice/project/scripts/`，运行输出存 `~/practice/05/ssh-audit.out`；
> 2. 一份登录证据：`~/practice/05/key-fingerprint.txt`（本机公钥与服务器 `authorized_keys` 的指纹核对）、`~/practice/05/ssh-client.txt`（`ssh -G ops` 与免密登录结果）、`~/practice/05/sshd-baseline.txt`（`PermitRootLogin` 等现状与风险），结论追加到 `项目/里程碑/M1-基线加固.md`。
> 这三样是 M1 里「账号、SSH、sudo、防火墙」四项中的「SSH」那一项证据，第 06 课 P01 会直接引用：P01 要先把它们当「改前基线」跑一遍，再关 root 登录和密码登录。

## 完成标准
- [x] 从 Windows 用密钥免密登录成功
- [x] `~/.ssh` 为 700，`authorized_keys` 为 600
- [x] 新密钥 `id_ed25519_practice` 的公钥在 `authorized_keys` 里；`~/practice/05/key-fingerprint.txt` 记录的两边指纹一致
- [x] Windows 的 `~/.ssh/config` 里有 `Host ops`（`HostName` / `User` / `IdentityFile` / `IdentitiesOnly yes`），`ssh -G ops` 能读出这四项
- [x] `~/practice/05/sshd-baseline.txt` 记录 `Port`、`PermitRootLogin`、`PasswordAuthentication`、`PubkeyAuthentication`、主机密钥指纹，且与本机实际一致
- [x] 本课项目产出：`项目/scripts/ssh-audit.sh` 已部署到 `~/practice/project/scripts/`，能运行并把输出保存到 `~/practice/05/ssh-audit.out`

## 读前问题
1. 用密钥登录时，私钥放在哪、公钥放在哪？服务器拿什么来验证「你就是你」？整个过程中私钥有没有被传到服务器上？这条链路比「输密码」安全在哪，又没有安全在哪？
   - 我的猜测：密钥登录时，私钥放在客户机上，公钥放在服务器上，服务器通过公钥以及客户机发来的验证信息来进行验证。整个过程中，私钥没有被传到服务器上。这条链路比输密码安全，因为密码有可能被破解；但不安全的地方在于，私钥可能会泄露。
1. 你把 `~/.ssh` 改成 777，或者 `authorized_keys` 的属主变成了另一个普通用户 `opsdeploy`——钥匙内容完全正确，登录却报 `Permission denied (publickey)`。sshd 为什么要因为「文件归谁、谁能写」而拒绝一把正确的钥匙？要改回来，为什么普通用户直接 `chown` 会失败、得用 `sudo chown`？
   - 我的猜测：因为权限改成 777，意味着普通用户或其他其他人也能让小咪进行登录，这是不安全的，所以要进行拒绝。在执行 chown 时要用 sudo，是因为 chown属于管理员权限，所以需要 sudo。
1. 本机的 `sshd_config` 里现在是 `PermitRootLogin yes` 和 `PasswordAuthentication yes`。这两项各意味着什么风险？如果今天就把它们改成 `no`，改完立刻重连会生效吗？为什么动手前必须先用新钥匙验证一次、并另外留一个已登录的会话？
   - 我的猜测：这两项危险意味着可以通过密码验证，也可以通过 root 权限进行验证，并将其改成 no，这样重连的话就会生效。动手之前要进行验证，确保我们修改的结果是正确的并且可以正常使用。同时，要保留一个已登录的对话，以保证如果我们出错的话，可以用已登录的对话进行修改，防止进不去机器。
1. 在 `~/.ssh/config` 里写 `Host ops` 之后，`ssh ops` 到底发生了什么？`ssh -G ops` 打印的是什么、为什么它能用来排障？配置文件和命令行参数冲突时谁说了算？
   - 我的猜测：ops 可以直接代替写入 IP 地址等操作进行封装，而且减少了登录时的操作，使其简化了.后面的问题我也不清楚
1. 第一次 `ssh` 连一台新机器时会问 `Are you sure you want to continue connecting?`，它在确认什么？如果同一个 IP 的主机密钥突然变了，可能是什么原因、应该怎么处理？
   - 我的猜测：不清楚

## 讲义

> [!tip] 本课代码块怎么读
> - 标「命令」的块：只放要执行的命令，整段复制到终端；`$`、`PS>` 这类提示符不属于命令。
> - 标「预期输出」的块：终端打印出来的结果，**不要复制执行**；里面的 `<…>` 是占位符。
> - 命令「成功时没有输出」会写明，别把「没反应」当成失败。
> - 这一节只讲机制；完整的动手步骤集中在「实操任务」，这里不提前抄一遍。

### 一、SSH 是一条加密的远程通道

**生活类比。** 以前的 telnet 像寄明信片：路上经过谁都能读；SSH 像从你的电脑到服务器之间拉了一条专用的密封管道，命令、密码、输出都装在管道里，外面只看得到一团密文。

**为什么需要它。** 没有 SSH，你只能到机房接显示器；云服务器从买到上线，全部操作都得远程完成。它替掉的是 telnet、rsh、rcp 这些把密码和命令**明文**放在网络上的老工具：同一个局域网里抓包就能看到。SSH 在同一条 TCP 连接上先协商出加密密钥，之后所有内容都在密文里跑，并且带完整性校验（被篡改会被发现）。

**它分三层，排障时按层找。**

| 层 | 管什么 | 出问题的典型表现 |
|---|---|---|
| 传输层（transport） | 协商加密算法、验证**服务器**身份（主机密钥）、加密 | `Connection refused`、`Connection timed out`、`Host key verification failed` |
| 用户认证层（user auth） | 验证**你**是谁：公钥、密码、键盘交互 | `Permission denied (publickey,password)` |
| 连接层（connection） | 在一条连接里开多个「通道」：shell、scp/sftp、端口转发 | 登录成功但 `scp`/转发失败 |

**因果链。** 一次连接按顺序发生：

```mermaid
flowchart LR
  A["TCP 连上"] --> B["传输层：协商加密 + 核对服务器主机密钥"]
  B --> C["用户认证层：验证你的公钥或密码"]
  C --> D["连接层：开 shell / scp / 端口转发"]
```

报错停在哪一步，就先查哪一层；不要一看到「连不上」就去换钥匙。

**主角命令：`ssh`。**

- ① 为什么存在：没有它，远程管理只能靠明文的 telnet，或者跑到机器跟前；云服务器根本没法用。
- ② 能做什么：登录远程 shell、只执行一条命令（`ssh 主机 命令`）、配合 `scp`/`sftp` 传文件、做端口转发或跳板。边界：它只负责建立一条经过认证的加密通道，能不能干活取决于对面的 shell 和权限。
- ③ 运维里拿它干嘛：日常登录、批量执行命令、把本地端口转到内网服务（P02/P03 排查时会用）、写自动化脚本。

**最小示意。** 只跑一条命令，不进入交互 shell：

命令：

```bash
ssh 用户名@主机 whoami
```

预期输出（这是打印结果，不要复制执行；`用户名` 换成你的账号）：

```
用户名
```

`ssh` 把 `whoami` 送到对面执行，把输出送回来，然后连接结束。这也是「远程执行一条命令」的最小形态。

> [!question]- ⏸ 停一下自测：`Connection refused` 和 `Permission denied (publickey)`，分别停在哪一层？
> `Connection refused` 还没进 SSH 协商：TCP 到了，但 22 端口没在听，或 sshd 没起。`Permission denied (publickey)` 已经过了传输层和主机密钥核对，停在用户认证层，先查钥匙和 `authorized_keys`，不要回头换网络。

### 二、钥匙登录：私钥只签名，不出门

**生活类比。** 你把一枚印章留在自己口袋，把印鉴样本留在银行。银行每次给你一张写着本次业务编号的纸条，你盖章后把纸条送回；银行拿样本比对，确认是你。印章（私钥）从头到尾没有离开你。

**是什么。** 这是一对数学上配对的密钥：用私钥做的签名，只有对应的公钥能验证通过；反过来，从公钥推不出私钥。`id_ed25519_practice` 是私钥，只在本机；`id_ed25519_practice.pub` 是公钥，一行文本，可以公开。ed25519 是目前 OpenSSH 的默认推荐算法，密钥短、签名快。

**认证时到底发生了什么。**

```mermaid
sequenceDiagram
  participant C as 客户端（你的 Windows）
  participant S as 服务器 sshd
  C->>S: 1. 我想用这把公钥登录（发送公钥内容）
  S->>S: 2. 在 authorized_keys 里找这把公钥，并检查权限
  S->>C: 3. 发一段本次会话的挑战数据
  C->>C: 4. 用私钥对挑战签名
  C->>S: 5. 只发送签名结果
  S->>S: 6. 用公钥验证签名
  S-->>C: 7. 通过 → 建立会话；失败 → Permission denied
```

> 划线提问：[[学习/linux运维/问答/认证时到底发生了什么。 mermaid sequenceDi 20261210-211631|❓]]

关键点：**私钥从头到尾没有离开你的电脑**。服务器只存公钥，它没有你的私钥，不能拿这把钥匙去登录别的机器；你的私钥一直躺在本地磁盘上，只把「签名」发出去。第 4 步的签名还绑定了本次会话的标识，别人录下这次的签名，换一条连接重放也没用。

**为什么这比密码安全，又没有安全到哪去。**

| 角度 | 密码 | 公钥 |
|---|---|---|
| 服务器上存什么 | 密码哈希（可被离线爆破） | 公钥（拿到也没法登录） |
| 能否被猜 | 能，公网 SSH 每天被爆破 | 不能猜，ed25519 的私钥空间大到无法枚举 |
| 泄露后怎么止损 | 改密码（所有人一起改） | 删掉 `authorized_keys` 里那一行，逐把吊销 |
| 传输 | 在加密通道里传，不是明文 | 私钥根本不传 |

注意第一行和第四行：**SSH 里的密码不是明文传输的**（那是 telnet 的问题）。密码登录真正的弱点是「可被猜、可被撞库、泄露后难定位、无法按设备吊销」——公网机器上 `PasswordAuthentication yes` 就是给爆破脚本开门。

**主角命令：`ssh-keygen`。**

- ① 为什么存在：密钥对不是随便两个文件，要按 OpenSSH 的格式生成、带正确的公钥编码和指纹；手写不可能。
- ② 能做什么：生成密钥（`-t` 类型、`-b` 位数、`-C` 注释、`-f` 文件名、`-N` 口令）、看指纹（`-l`）、查/删 `known_hosts`（`-F`/`-R`）、从私钥导出公钥（`-y`）。
- ③ 运维里拿它干嘛：入职发钥匙、核对指纹、换机器时确认「这把是不是同一把」、清理 `known_hosts`。

**最小示意：指纹是公钥的短名字。** 公钥太长，人和人核对时容易看错，所以 OpenSSH 把公钥数据做一次 SHA256，再 base64 编码，得到 `SHA256:xxxxxxxx` 这一串。两把公钥只要有一个字节不同，指纹就完全不同。

命令（`-l` 是 list fingerprint，`-f` 是指定文件）：

```bash
ssh-keygen -lf 公钥文件.pub
```

预期输出（每行一把钥匙，格式是「位数 指纹 注释 (类型)」）：

```
256 SHA256:<指纹> <注释> (ED25519)
```

核对「本机的公钥」和「服务器上那把」是不是同一把，比对比指纹，不要肉眼比对两百个字符的 base64。

**边界和坑。**

- 密钥 = 身份。谁拿到私钥文件，谁就是你。私钥权限要 600，不要提交到 Git、不要贴进聊天记录、不要复制到服务器上。
- 加了 passphrase 的私钥，每次用都要输口令；这时配合 `ssh-agent`（`ssh-add`）把解密后的钥匙放在内存里，才谈得上「免密」。
- 新钥匙默认用 ed25519；老教程的 RSA 写法能用，但不是首选，算法和默认值差异见附录。

> [!question]- ⏸ 停一下自测：私钥有没有被传到服务器上？服务器拿什么验证「签名就是你」？
> 没有。客户端只发送公钥和签名，服务器用 `authorized_keys` 里保存的公钥验证签名；私钥全程留在本机。私钥一旦泄露，止损办法是删掉服务器上对应那一行公钥，再换一把新钥匙。

### 三、服务器侧的门禁：钥匙对，为什么还是被拒

**生活类比。** 公司门禁的白名单贴在保安室墙上。保安不只检查你手里的工牌，还要检查「这张白名单有没有被无关的人改过」。如果名单谁都能往上加名字，那么工牌再真也没意义。

**`authorized_keys` 是什么。** 它是「允许哪些公钥以这个用户身份登录」的白名单，一行一把，格式是 `[选项] 类型 base64 [注释]`。默认位置由 `sshd_config` 的 `AuthorizedKeysFile` 决定（默认 `.ssh/authorized_keys .ssh/authorized_keys2`） [[学习/linux运维/问答/authorized_keys 是什么。 它是「允许哪些公钥 20261210-211004|❓]]。

**StrictModes 的因果链。** 想象 `authorized_keys` 对组可写：同组任何人（甚至被攻破的某个服务账号）往里面追加一行自己的公钥，就能以你的身份登录。所以 sshd 在**接受登录前**要做 `StrictModes`（严格模式，默认 `yes`）检查：

1. 家目录、`~/.ssh`、`authorized_keys` **不能被组或其他用户写**（家目录也不能）；
2. `authorized_keys` 的属主必须是**登录用户本人或 root**（sshd 以 root 读这个文件）；
3. 不满足就拒绝，并在日志里写 `bad ownership or modes`——注意它**不会**告诉你「钥匙是对的、只是权限不对」，客户端只看到笼统的 `Permission denied (publickey)`。

这就是第 2 个读前问题的答案：**sshd 信的不是「钥匙内容」，而是「这份白名单没有被别人动过」**。白名单能被别人写，等于你的身份能被别人借走。

**最小示意。** 用 `namei -l` 逐级看路径权限；哪一层对组/其他人可写，会直接显示在权限列里：

命令：

```bash
namei -l ~/.ssh/authorized_keys
```

预期输出（这是打印结果，不要复制执行；这是本机实测，`drwxr-x---`、`drwx------`、`-rw-------` 的组/其他人位都没有 `w`）：

```
f: /home/duanzekun/.ssh/authorized_keys
drwxr-xr-x root      root      /
drwxr-xr-x root      root      home
drwxr-x--- duanzekun duanzekun duanzekun
drwx------ duanzekun root      .ssh
-rw------- duanzekun root      authorized_keys
```

**边界和坑。**

- 硬性要求是「不能对组/其他人可写」；`600` 和 `700` 是比硬性要求更紧的**标准值**，本课按它验收。`644` 的 `authorized_keys` 通常也能登录（因为不可写），但没有任何理由放宽。
- 属主错了（比如被 `opsdeploy` 拥有），普通用户 `chown` 会报 `Operation not permitted`：改属主是特权操作，得 `sudo chown duanzekun:duanzekun ~/.ssh/authorized_keys`。这也是 03/04 课的老结论——`chmod` 改权限位、`chown` 改属主，后者要 root。
- 家目录是 `750` 没问题（组和其他人不可写）；`775` 就危险了（组可写）；`777` 必被拒。
- 本机 `~/.ssh` 的属组是 `root`（`duanzekun:root`），这没关系，因为组没有写权限。别看到 `root` 就以为错了。
- 排障时不要只盯 `authorized_keys`：`namei -l ~/.ssh/authorized_keys` 会逐级列出整条路径的权限（03 课学过），一眼看出是哪一层出了问题。
- 追加公钥要 `>>` 不是 `>`：`>` 会把别人的钥匙全冲掉。

> [!note] 这台阿里云机器还有第二个钥匙来源
> `sshd_config` 里有 `AuthorizedKeysCommand /usr/bin/ecs_config_instance_connect --uid %U`，这是阿里云给 Workbench / 实例连接用的：sshd 除了读 `authorized_keys`，还会执行这个程序，把它输出的公钥也当作合法钥匙。含义有两个：① 就算 `authorized_keys` 是空的，Workbench 也可能能登录，别把「文件里没钥匙」等同于「一定进不去」；② 反过来，你改坏了 `authorized_keys`，Workbench 仍可能是你的救命通道。第 06 课会用到这一点。

> [!question]- ⏸ 停一下自测：`authorized_keys` 内容完全正确，登录却报 `Permission denied (publickey)`，日志说 `bad ownership or modes`，先查什么？
> 先查整条路径的属主和写权限：家目录、`~/.ssh`、`authorized_keys`，用 `namei -l` 逐级看。只要有一层对组或其他人可写，或者 `authorized_keys` 的属主不是本人/root，sshd 就会拒绝；这时换钥匙没有用。

### 四、两本配置册：客户端即时生效，服务端要等换班

**生活类比。** 你手里有一本通讯录，门卫室有一本值班手册。你改自己的通讯录，下一次出门马上能用；门卫改手册，要等下一班交接才按新规执行。`known_hosts` 则是你在门上做的记号：下次回来先看「还是不是这家店」。 [[学习/linux运维/问答/生活类比。 你手里有一本通讯录，门卫室有一本值班手册。你改自 20261210-212922|❓]]

#### 4.1 客户端册子：`~/.ssh/config`

每次敲 `ssh -i C:\Users\你\.ssh\id_ed25519_practice 用户名@服务器IP` 太长。`Host ops` 定义了一个别名：以后 `ssh ops` 就等于「用指定用户、指定地址、只拿指定私钥登录」。配置文件里通常写这几项（这是文件内容，不是命令）：

```
Host ops
    HostName <服务器地址>
    User <用户名>
    IdentityFile ~/.ssh/id_ed25519_practice
    IdentitiesOnly yes
```

- `Host` 后面写的是**别名**，`HostName` 才是真实地址；只写 `Host 服务器IP` 不会自动解析出用户。
- `User` 是登录用户名，`IdentityFile` 是私钥路径，`IdentitiesOnly yes` 表示「只试配置里显式指定的钥匙」。
- `~` 在 OpenSSH 的配置里表示用户家目录，Windows 上会展开成 `C:\Users\你`，所以同一个路径写法两端通用。

**为什么需要它（机制）。** 人记不住 IP、端口、每台机器用哪把钥匙；配置写一次，命令短、出错少。配置的优先级是：**命令行参数 > `~/.ssh/config` > `/etc/ssh/ssh_config` > 内置默认值**，单值选项取**第一个**出现的值（`ssh_config(5)` 原话）。但 `IdentityFile` 是**多值累加**选项：配置文件里的钥匙仍然保留，`ssh -i 别的钥匙 ops` 只是把它**排到最前面优先尝试**，不是覆盖或删掉配置里的钥匙；`IdentitiesOnly=yes` 时只尝试这些显式指定的身份文件（配置里的 + 命令行 `-i` 的）。 [[学习/linux运维/问答/配置的优先级是： 命令行参数 ~ .ssh config e 20261210-151858|❓]]

- 多个 `Host` 块会按顺序**合并**：匹配到的块都生效，但每条指令仍取**第一个**出现的值。所以 `Host *` 要放在文件最后当默认值，否则它会抢在具体主机前面生效。
- `IdentitiesOnly yes` 很重要：不加它，ssh 会把默认位置的钥匙（`id_rsa`、`id_ecdsa`…）和 agent 里的钥匙挨个递给服务器试，服务器日志里会出现「这个用户在试很多把钥匙」，也容易触发 `MaxAuthTries`。

**怎么确认最终用了什么。** 用 `ssh -G 主机`（G = dump configuration）。它**不连接**，只把解析后的配置打印出来——省得你猜是配置文件生效了、还是命令行覆盖了。输出有几十行，按行找你要的几项即可。

命令：

```bash
ssh -G ops
```

预期输出（节选，实际有几十行；这是打印结果，不要复制执行）：

```
hostname <SERVER_IP>
user duanzekun
identityfile ~/.ssh/id_ed25519_practice
identitiesonly yes
```

#### 4.2 门牌记录：`known_hosts`

第一次连一台新机器，会看到（这是终端打印的提示，不要复制执行）：

```
The authenticity of host '<SERVER_IP> (<SERVER_IP>)' can't be established.
ED25519 key fingerprint is SHA256:<主机密钥指纹>.
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

它在确认**服务器的主机密钥**（host key）。你输入 `yes` 后，这把主机密钥被记进 `~/.ssh/known_hosts`；以后每次连接都拿服务器的密钥和记录比对。这叫 TOFU（Trust On First Use，首次使用即信任）。

如果同一个 IP 的主机密钥变了，ssh 会拒绝连接并警告 `REMOTE HOST IDENTIFICATION HAS CHANGED!`。常见原因：服务器重装/重建、换了 IP、云厂商换了底层宿主机；也可能是中间人攻击。正确做法是先**通过另一条可信渠道**核对新指纹（比如阿里云控制台的 Workbench 里跑 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`），确认无误后再删旧记录。

命令（`#` 后是注释）：

```bash
ssh-keygen -R <SERVER_IP>        # 删掉这个主机的旧记录
ssh-keygen -F <SERVER_IP>        # 查现有记录（有则打印）
```

> [!warning] 不要用「删掉 known_hosts 就完事」当常规操作
> 主机密钥变化时，直接删记录再连等于放弃了这层防护。先确认原因（重装？换机器？），再删。

#### 4.3 门卫手册：`sshd_config`

**先看这台机器的现状。** 本机 `/etc/ssh/sshd_config` 里现在是 `PermitRootLogin yes` 和 `PasswordAuthentication yes`；这两个值就是第 06 课要改的。几个关键项分别在管什么：

| 项 | 含义 | 风险/说明 |
|---|---|---|
| `PermitRootLogin` | root 能不能直接 SSH 登录 | `yes` 高危：root 是全权账号，公网爆破的首选目标 |
| `PasswordAuthentication` | 允不允许密码登录 | `yes` 高危：可被持续爆破；应改成 `no` |
| `PubkeyAuthentication` | 允不允许公钥登录 | 未写 = `yes`；关掉它就等于关掉钥匙登录 |
| `KbdInteractiveAuthentication` | 键盘交互（PAM 提问） | 若它是 `yes`，只关 `PasswordAuthentication` 仍可能用密码登录 |
| `UsePAM` | 认证交给 PAM | 和上一项配合，决定密码路径 |

**为什么 `PermitRootLogin yes` 危险。** 04 课讲过：root 没有刹车、不可审计、全有或全无。放到 SSH 上更糟——公网上的爆破脚本默认就会试 `root` 这个用户名；一旦密码被猜中，对方拿到的是没有 sudo 边界的全权 shell，日志里所有操作都记成 `root`，你连「是谁」都说不清。

**为什么 `KbdInteractiveAuthentication` 也要看。** Ubuntu 的 sshd 用 PAM 做认证。如果 `PasswordAuthentication no` 但 `KbdInteractiveAuthentication yes`，客户端仍可能通过 keyboard-interactive（键盘交互）让 PAM 弹密码提示——密码登录并没有真正关掉。本机它已经是 `no`，这是好事；改配置时两项一起确认。

**配置什么时候生效。** sshd 是**启动时**把配置读进内存的，改磁盘上的文件不会让正在运行的进程改变行为；就像 `usermod -aG` 改了 `/etc/group`，已经登录的 shell 里的组列表也不会变。所以：

- 改认证类配置（`PasswordAuthentication`、`PermitRootLogin`）→ `sudo systemctl restart ssh.service` 后新连接才按新规则。
- 已经建立的连接不受影响（这也是「留一个旧会话」能救命的原因）。

**改坏为什么会失联。** `ssh.service` 的启动命令是 `/usr/sbin/sshd -D`，并带一条 `ExecStartPre=/usr/sbin/sshd -t`：语法错时新进程起不来；而 `systemctl restart` 是「先停旧的、再起新的」，旧进程已经停了、新的起不来，SSH 就彻底断了。此时只能靠 Workbench（或阿里云 VNC）进去改回来。

所以顺序永远是：**另开一个 Workbench 窗口确认能登录 → 改文件 → `sudo sshd -t` 查语法 → 重启 → 先不关旧窗口，新开一个终端试登录**。改 `Port` 或 `ListenAddress` 还会涉及 socket 单元，细节见附录；第 06 课不改端口。

**配置的优先级：第一个值胜出，片段优先。** `sshd_config(5)` 写明「unless noted otherwise, for each keyword, the first obtained value will be used」，而 Ubuntu 把 `Include /etc/ssh/sshd_config.d/*.conf` 放在文件**顶部**，所以片段里的值会先被看到、覆盖主文件。这也是为什么推荐把改动写成片段，而不是改主文件。 [[学习/linux运维/问答/配置的优先级：第一个值胜出，片段优先。 sshd_confi 20261210-215545|❓]]

**查最终生效值。** `sshd -t` 只查语法，`sshd -T` 打印完整生效配置；两个都需要 root，因为要读主机私钥。普通用户执行会得到 `sshd: no hostkeys available -- exiting.`，这不是配置坏了，是权限不够。

命令：

```bash
sudo sshd -t
sudo sshd -T | grep -Ei '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication) '
```

预期输出：第一条什么都不打印（退出码 0）；第二条是四行生效值，顺序以你的机器为准：

```
port 22
permitrootlogin yes
passwordauthentication yes
pubkeyauthentication yes
```

> [!question]- ⏸ 停一下自测：改了 `sshd_config`，为什么当前已登录的会话不受影响？`ssh -G` 和 `sshd -T` 分别看哪一端？
> sshd 在启动时把配置读进内存，已经建立的连接继续按旧配置跑；只有新连接才按重启后的新规则。`ssh -G` 看客户端最终配置（不连接），`sshd -T` 看服务端最终生效值（需要 root）。

### 六、云主机与镜像克隆：cloud-init、machine-id 与 SSH host key（LX-102.6-01）

**生活类比**：云厂商提供的 Ubuntu 镜像就像批量的「精装毛坯房」——所有机器出厂时硬盘内容一模一样。但你买下这台阿里云 ECS 后，总得有自己的门牌号（主机名/IP）、自己的门锁钥匙（SSH 公钥）。**`cloud-init`** 就是新房交付时自动上门的「物业管家」，在机器首次开机时去云平台后台拉取你的专属订单，把个性化配置写进系统。

1. **`cloud-init` 的初始化机制**
   - **为什么存在**：云主机批量创建时不可能人工逐台配网络和公钥，必须由镜像内的初始化代理在开机阶段自动完成。
   - **核心因果链**：系统启动 → `cloud-init` 服务按阶段运行（本地网络初始化 → 联网拉取云平台元数据 Metadata 与用户脚本 User-Data）→ 自动配置网卡、主机名、默认账号与 `~/.ssh/authorized_keys`，同时生成 `/etc/ssh/sshd_config.d/50-cloud-init.conf` 等片段文件。
   - **排查与注意**：`cloud-init` 只在首次启动（instance-id 变化）时执行一次性初始化模块；如果改了 `50-cloud-init.conf` 同名的 SSH 配置却发现不生效，往往是因为 `sshd_config.d/` 按字母序读取且「第一个值胜出」。

2. **镜像克隆时的两个核心处理原则**
   当你把一台配置好的云主机做成自定义镜像、批量克隆出多台新机器时，有两样「身份证」绝不能原封不动带到新机器里：
   - **`/etc/machine-id`（系统唯一标识）**：
     - **作用**：systemd 与 D-Bus 用来唯一标识一台机器的 ID，DHCP 客户端分配 IP、journald 归档日志目录都会依赖它。
     - **克隆风险**：若不清理，克隆出来的多台机器拥有完全相同的 `machine-id`，会导致 DHCP 分配到冲突的 IP 或监控/日志系统把多台机器混为一谈。
     - **处理原则**：制作模板镜像前**清空文件内容**（截断为 0 字节，保留空文件而非直接 `rm` 删除，避免依赖该文件存在的服务启动报错），新机器首次开机时 `systemd` 会自动重新生成全新的 `machine-id`。
   - **SSH host key（`/etc/ssh/ssh_host_*_key*`）**：
     - **作用**：服务器端的身份私钥与公钥，用来向客户端证明「我就是那台机器」（客户端的 `~/.ssh/known_hosts` 记录的就是它的指纹）。
     - **克隆风险**：若克隆后共用同一套 host key，相当于多台服务器共用同一张身份证，不仅扩大了单点私钥泄露的影响面，也会让客户端无法区分不同主机。
     - **处理原则**：制作模板镜像前**删除 `/etc/ssh/ssh_host_*_key*`**，新机器首次启动时由 `cloud-init` 或 `sshd` 自动重新生成一套全新的主机密钥。

> [!question]- ⏸ 停一下自测：制作云主机模板镜像前，为什么 `/etc/machine-id` 要清空而不是直接删除，而 `/etc/ssh/ssh_host_*_key*` 却要删除？
> `/etc/machine-id` 被部分系统服务要求文件本身必须存在，清空（0 字节）既能触发 `systemd` 在下次开机时重新生成新 ID，又不会因文件缺失报错；而 `/etc/ssh/ssh_host_*_key*` 删除后，新机器首次启动时 `cloud-init` 或 `sshd` 会检测到缺失并自动重新生成全新密钥，避免多台克隆机共用同一套主机私钥。

## 实操任务

全部在服务器和你的 Windows PowerShell 上做。本课**不修改** `sshd_config`（那是第 06 课的事），只新增钥匙、写客户端配置、记录基线、部署检查脚本。

> [!warning] 动手前先留后路
> 先开好一个 Workbench 窗口并确认能登录。本课虽然不改 `sshd_config`，但你会动 `~/.ssh/authorized_keys`——保留一条能进的通道，出问题才有地方修。

> [!tip] 看到 `# TODO` 和 `____` 怎么用
> 这些地方要你自己补成可执行的命令：`____` 换成选项或参数，`# TODO` 整行替换成你的命令。只复制 `# TODO` 这一行不会执行任何操作。

1. 任务1：生成练习密钥、追加到 `authorized_keys`，核对两边指纹。

   **第 1 步：确认是否已经生成过（只读）。** 命令：

   ```powershell
   Test-Path $env:USERPROFILE\.ssh\id_ed25519_practice
   ```

   预期输出：`True` 或 `False`。`True` 表示已经生成过，直接跳到第 3 步，**不要重跑生成命令**——它会问 `Overwrite (y/n)?`，选 `y` 会换掉私钥，服务器上的旧公钥立刻作废（详见附录）。

   **第 2 步：生成密钥（只在 Windows PowerShell 跑）。** 命令：

   ```powershell
   ssh-keygen -t ed25519 -C "practice@2026-12" -f $env:USERPROFILE\.ssh\id_ed25519_practice
   ```

   口令直接回车两次留空。预期输出（指纹和随机图案每次不同，不用逐行核对）：

   ```
   Generating public/private ed25519 key pair.
   Enter passphrase for "C:\Users\duanzekun\.ssh\id_ed25519_practice" (empty for no passphrase):
   Enter same passphrase again:
   Your identification has been saved in C:\Users\duanzekun\.ssh\id_ed25519_practice
   Your public key has been saved in C:\Users\duanzekun\.ssh\id_ed25519_practice.pub
   The key fingerprint is:
   SHA256:<43 位左右的指纹> practice@2026-12
   ```

   > [!warning] 只在 PowerShell 里跑
   > 这条命令用了 `$env:USERPROFILE`，是 PowerShell 语法。粘到服务器 bash 里不会报错，但会生成一对名字很怪的钥匙；完整原因、影响和清理方法见文末附录。

   **第 3 步：查新公钥指纹（只读，自己拼命令）。** 目标：确认新公钥的指纹，后面要和服务器上的记录对上。提示：`ssh-keygen` 的 `-l` 显示指纹，`-f` 指定文件；文件是刚生成的 `.pub`。

   命令骨架（把 `____` 补成实际选项）：

   ```powershell
   ssh-keygen -lf $env:USERPROFILE\.ssh\id_ed25519_practice.pub
   ```

   预期输出（这是打印结果，不要复制执行）：

   ```
   256 SHA256:<新指纹> practice@2026-12 (ED25519)
   ```

   **第 4 步：把公钥送到服务器。** 在服务器上建目录。命令（成功时没有输出）：

   ```bash
   mkdir -p ~/practice/05
   ```

   回到 PowerShell 传公钥。命令：

   ```powershell
   scp $env:USERPROFILE\.ssh\id_ed25519_practice.pub duanzekun@<SERVER_IP>:~/practice/05/
   ```

   预期输出（一行进度条；速度和时间会不同）：

   ```
   id_ed25519_practice.pub                    100%   99     1.5KB/s   00:00
   ```

   **第 5 步：写 `authorized_keys` 之前，先预测并核对。**

   > [!question] 执行前先预测（先在心里回答，再往下做）
   > 1. 如果把 `cat … >> …` 写成 `cat … > …`，`authorized_keys` 里原来的钥匙会怎样？
   > 2. 追加后如果不收紧权限，sshd 会接受吗？为什么仍要改成 700/600？
   > 3. 新钥匙登录失败时，你还有哪条通道能进去改回来？

   核对现有钥匙和权限（只读，自己拼命令）：

   - 看 `authorized_keys` 里现有几把钥匙。提示：还是 `ssh-keygen` 的 `-l`/`-f`，文件换成 `~/.ssh/authorized_keys`。

     命令骨架：

     ```bash
     ssh-keygen -lf ~/.ssh/authorized_keys
     ```

     预期输出分两种情况。只有旧钥匙时是一行：

     ```
     256 SHA256:AJXZVR8kQ022IXusm6eGBWa6dUHfXHsJaw88I0qT8WQ Hyang8696@gmail.com (ED25519)
     ```

     如果之前已经追加过，会多一行注释为 `practice@2026-12` 的钥匙；看到它就说明**不要再重复追加**，第 6 步只做两条 `chmod`（跳过 `cat`）：

     ```
     256 SHA256:<新指纹> practice@2026-12 (ED25519)
     ```

   - 看权限和属主。提示：`stat -c` 的格式串用 `%a %U:%G`，对象是 `~/.ssh` 和 `~/.ssh/authorized_keys`。

     ```bash
     stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys
     ```

     预期输出（第一行 `~/.ssh`，第二行 `authorized_keys`）：

     ```
     700 duanzekun:root
     600 duanzekun:root
     ```

   - 查有没有重复行。提示：先 `sort` 排序，再交给 `uniq -d`。

     ```bash
     stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys | sort |uniq -d   
     ```

     预期输出：没有输出。只有存在重复行时才会打印。

   **第 6 步：追加公钥并收紧权限（高危，完整命令）。**

   > [!warning] 这一步会改白名单，按顺序执行
   > 1. 确认上一步能看到旧钥匙、权限是 700/600；
   > 2. 确认 `~/practice/05/id_ed25519_practice.pub` 已经传上来（`ls -l` 能看到）；
   > 3. 再执行下面的命令。`>>` 是追加，**不能写成 `>`**；`>` 会把整个文件清空，旧钥匙也一起没了。
   > 4. 如果上一步已经看到 `practice@2026-12`，跳过 `cat`，只执行两条 `chmod`。

   命令（`cat` 和两条 `chmod` 成功时都没有输出）：

   ```bash
   cat ~/practice/05/id_ed25519_practice.pub >> ~/.ssh/authorized_keys
   chmod 700 ~/.ssh
   chmod 600 ~/.ssh/authorized_keys
   ```

   执行完不要关掉旧窗口；先做完第 7 步的验证，再决定要不要动别的。

   **第 7 步：验证（只读，自己拼命令）。**

   - 指纹：命令骨架 `ssh-keygen -lf ~/.ssh/authorized_keys`。预期输出两行——旧钥匙 + `practice@2026-12`：

     ```
     256 SHA256:AJXZVR8kQ022IXusm6eGBWa6dUHfXHsJaw88I0qT8WQ Hyang8696@gmail.com (ED25519)
     256 SHA256:<新指纹> practice@2026-12 (ED25519)
     ```

   - 权限：用第 5 步的 `stat` 命令再跑一次，预期仍是 `700` / `600`，属主 `duanzekun`。
   - 重复：用第 5 步的 `sort | uniq -d` 再跑一次，预期没有输出。

   **第 8 步：只用新钥匙登录一次。** 命令：

   ```powershell
   ssh -i $env:USERPROFILE\.ssh\id_ed25519_practice -o IdentitiesOnly=yes duanzekun@<SERVER_IP> whoami
   ```

   预期输出（只有一行，不提示密码）：

   ```
   duanzekun
   ```

   `-i` 指定私钥，`-o IdentitiesOnly=yes` 表示只试这一把，这样才能证明是**新钥匙**在起作用。

   **第 9 步：保存指纹证据。** 在 PowerShell 里执行。这段只是把上面两次查询的输出拼成一个文件，再传到服务器；不会在屏幕上逐行打印，最后一条 `scp` 会显示进度条。里面的 `ssh-keygen -lf` 就是你第 3/7 步自己拼过的命令：

   ```powershell
   $out = "$env:USERPROFILE\key-fingerprint.txt"
   "# 本机：ssh-keygen -lf id_ed25519_practice.pub" | Out-File -Encoding ascii $out
   ssh-keygen -lf $env:USERPROFILE\.ssh\id_ed25519_practice.pub | Out-File -Append -Encoding ascii $out
   "# 服务器：ssh-keygen -lf ~/.ssh/authorized_keys" | Out-File -Append -Encoding ascii $out
   ssh duanzekun@<SERVER_IP> "ssh-keygen -lf ~/.ssh/authorized_keys" | Out-File -Append -Encoding ascii $out
   scp $out duanzekun@<SERVER_IP>:~/practice/05/key-fingerprint.txt
   ```

   验收标准：`~/.ssh` 为 `700`、`authorized_keys` 为 `600` 且属主是 `duanzekun`；`authorized_keys` 里至少两把 `ssh-ed25519`，其中一把注释是 `practice@2026-12`；`key-fingerprint.txt` 里出现的每个 `SHA256:` 指纹都能在 `ssh-keygen -lf ~/.ssh/authorized_keys` 的输出里找到；`ssh -i … whoami` 输出 `duanzekun`。

2. 任务2：写 Windows 的 `~/.ssh/config` 别名，用 `ssh -G` 验证并保存证据。

   建文件（不存在就新建）。命令：

   ```powershell
   notepad $env:USERPROFILE\.ssh\config
   ```

   写入下面的内容（这是文件内容，不是命令；缩进用 4 个空格，不要用全角空格）：

   ```
   Host ops
       HostName <SERVER_IP>
       User duanzekun
       IdentityFile ~/.ssh/id_ed25519_practice
       IdentitiesOnly yes
   ```

   保存后先确认文件真的叫 `config`。命令：

   ```powershell
   Test-Path $env:USERPROFILE\.ssh\config
   ```

   预期输出：`True`。`False` 说明没保存成功，或者记事本存成了 `config.txt`；先解决这个，再往下做。

   **验证（只读，自己拼命令）。** 目标：不连接服务器，只打印 `ops` 解析后的配置，并留下 `hostname`、`user`、`identityfile`、`identitiesonly` 四行。提示：`ssh` 的 `-G` 是 dump configuration（打印配置，不连接）；`Select-String` 的模式用 `^(hostname|user|identityfile|identitiesonly) `。

   命令骨架：

   ```powershell
   ssh -G ops | Select-String '^(hostname|user|identityfile|identitiesonly) '
   ```

   预期输出（四行；顺序以你的机器为准，这是打印结果，不要复制执行）：

   ```
   user duanzekun
   hostname <SERVER_IP>
   identitiesonly yes
   identityfile ~/.ssh/id_ed25519_practice
   ```

   再试登录。命令：

   ```powershell
   ssh ops whoami
   ```

   预期输出（只有一行）：

   ```
   duanzekun
   ```

   保存证据（在 PowerShell 里；这段把上面 `ssh -G` 和 `ssh ops whoami` 的结果写进文件，再传到服务器）：

   ```powershell
   $out = "$env:USERPROFILE\ssh-client.txt"
   ssh -G ops | Select-String '^(hostname|user|identityfile|identitiesonly) ' | ForEach-Object { $_.Line } | Out-File -Encoding ascii $out
   "# ssh ops whoami" | Out-File -Append -Encoding ascii $out
   ssh ops whoami | Out-File -Append -Encoding ascii $out
   scp $out duanzekun@<SERVER_IP>:~/practice/05/ssh-client.txt
   ```

   验收标准：`ssh ops whoami` 直接输出 `duanzekun`，不提示密码；`ssh -G ops` 里 `hostname` 是服务器 IP、`user` 是 `duanzekun`、`identityfile` 指向 `id_ed25519_practice`、`identitiesonly` 是 `yes`；`~/practice/05/ssh-client.txt` 里有这四行加 `whoami` 的结果。

   > [!note] 提示符变成 `>>` 或报「找不到接受实际参数」
   > 说明预期输出被一起粘进了同一条命令。按 `Ctrl+C` 取消，回到普通提示符，只粘「命令」块里的内容；完整解释见文末附录。

3. 任务3：记录 SSHD 基线（当前值与风险），为第 06 课留「改前」证据。

   先读现状（只读，自己拼四条命令）。

   1) 从 `/etc/ssh/sshd_config` 找 `Port`、`ListenAddress`、`PermitRootLogin`、`PasswordAuthentication`、`PubkeyAuthentication`、`KbdInteractiveAuthentication`、`AuthorizedKeysCommand`。提示：`grep -nE`，模式用 `^[[:space:]]*(...)`。

      ```bash
      grep -nE '^[[:space:]]*(Port|ListenAddress|PasswordAuthentication|PubkeyAut
hentication|KbdInteractiveAuthentication|AuthorizedKeysCommand)' /etc/ssh/sshd_config
      ```

      预期输出：能看到 `PermitRootLogin yes`、`PasswordAuthentication yes`、`KbdInteractiveAuthentication no`、`AuthorizedKeysCommand … ecs_config_instance_connect` 等行；行号以你的机器为准。

   2) 看 `/etc/ssh/sshd_config.d/` 里有没有片段。提示：`ls -l`。

      ```bash
      ls -l /etc/ssh/sshd_config.d/
      ```

      预期输出：目录为空时只有 `total 0`；有片段时会列出文件名。

   3) 看 22 端口有没有在监听。提示：`ss -tln`，再过滤 `:22 `。

      ```bash
      ss -tln | grep ':22'
      ```

      预期输出：两行，分别包含 `0.0.0.0:22` 和 `[::]:22`。

   4) 看服务器主机密钥指纹。提示：`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`。

      ```bash
     ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
      ```

      预期输出：一行，形如 `256 SHA256:<指纹> root@<主机名> (ED25519)`。

   > [!question] 写记录前先预测
   > `Port` 和 `PubkeyAuthentication` 在 `sshd_config` 里可能根本搜不到，为什么记录里还要写 `Port=22`、`PubkeyAuthentication=yes`？

   然后写记录。**值后面不要跟文字**，说明单独写成 `#` 开头的行。下面这一整段是**一条创建文件的命令**：从 `cat >` 开始、到 `EOF` 结束；中间 `Port=`、`PermitRootLogin=` 这些是**写进文件的内容**，不是要在终端里逐条执行的命令：

   ```bash
   cat > ~/practice/05/sshd-baseline.txt <<'EOF'
   # SSHD 基线：第 06 课改之前的状态
   Port=22
   PermitRootLogin=yes
   PasswordAuthentication=yes
   PubkeyAuthentication=yes
   HostKeyFingerprint=<256 SHA256:qCPToeP4efLG1qchCfidh5lRQE+JqZ2UiGDbXnN/lDo root@iZbp128c7gtbt4q4v14htmZ (ED25519)>
   # 风险：<允许 root 用户以密码的形式登录，就存在 root 权限通过密码破解被其他人使用的风险。
Passwordauthentication=yes，也就是说允许密码登录，但是密码是有被爆破的风险的。>
   EOF
   ```

   把 `<…>` 两处（**连同尖括号 `<` `>` 一起**）换掉再执行：`HostKeyFingerprint=` 后面只填第 4 条命令输出的**第二列**（即 `SHA256:` 开头那一串，不要前面的 `256` 和后面的 `root@… (ED25519)`）；`# 风险：` 用你自己的话写在一行里。写完用 `cat ~/practice/05/sshd-baseline.txt` 检查一遍。

   > [!note] 为什么 `Port=22`、`PubkeyAuthentication=yes` 在配置里搜不到
   > 它们是**默认值**：`sshd_config` 里没写 `Port`，`sshd` 默认 22，而实际监听由 `ssh.socket` 的 `ListenStream` 决定；`PubkeyAuthentication` 默认就是 `yes`。记录里写的是「生效值」，不是「文件里有几行」——这正是 `sshd -T` 存在的意义。

   验收标准：`sshd-baseline.txt` 里 `Port=22`、`PermitRootLogin=yes`、`PasswordAuthentication=yes`、`PubkeyAuthentication=yes` 与本机实际一致；`HostKeyFingerprint=` 等于 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` 输出的指纹；有一行以 `# 风险：` 开头、内容是你说的话。

4. 任务4：把 SSH 基线检查脚本部署到项目固定目录并运行。

   在 Obsidian 里打开 [[学习/linux运维/项目/scripts/ssh-audit.sh]]，点进正文 `Ctrl+A` 全选、`Ctrl+C` 复制。回到服务器。命令（`mkdir` 成功时没有输出；`cat >` 会等你粘贴，直到按 `Ctrl+D`）：

   ```bash
   mkdir -p ~/practice/project/scripts
   cat > ~/practice/project/scripts/ssh-audit.sh
   ```

   粘贴后**单独按一次 `Ctrl+D`** 结束输入。先确认真的粘进去了。命令：

   ```bash
   wc -l ~/practice/project/scripts/ssh-audit.sh
   head -n 1 ~/practice/project/scripts/ssh-audit.sh
   tail -n 1 ~/practice/project/scripts/ssh-audit.sh
   ```

   预期输出（三行，按顺序对应上面三条命令）：

   - 第一行：一个数字，应在 150 左右；少于 100 多半是粘贴被截断；
   - 第二行：`#!/usr/bin/env bash`；
   - 第三行：`fi`。

   三项都对再运行。命令（前两条成功时都没有输出，第三条才会打印检查结果）：

   ```bash
   chmod 755 ~/practice/project/scripts/ssh-audit.sh
   bash -n ~/practice/project/scripts/ssh-audit.sh
   bash ~/practice/project/scripts/ssh-audit.sh | tee ~/practice/05/ssh-audit.out
   ```

   预期输出（第三条命令的打印结果，指纹、行号、告警项以你的机器为准；这是打印结果，不要复制执行）：

   ```
   == SSH 登录面基线检查：2026-12-10 11:00:00 ==
   主机：iZbp128c7gtbt4q4v14htmZ   执行用户：duanzekun   系统：Linux
   
   INFO 执行身份               duanzekun (uid 1001)，家目录 /home/duanzekun
   OK   家目录权限            /home/duanzekun 750（组/其他人不可写）
   OK   ~/.ssh 权限              700 duanzekun:root（标准值）
   OK   authorized_keys 权限     600 duanzekun:root（标准值）
   OK   授权公钥数量         2 把：ssh-ed25519×2
   WARN PermitRootLogin            yes：root 可以用密码直接登录，暴力破解的目标
   WARN PasswordAuthentication     yes：允许密码登录，可被暴力破解；改 no 之前先确认密钥能登录
   OK   22 端口监听            0.0.0.0:22 [::]:22
   
   == 检查结束：共检查 11 项，2 项需要人工确认 ==
   退出码 1：有 2 项需要人工确认，按上面的 WARN 逐项核对。
   ```

   > [!note] 退出码 1 不是脚本写错了
   > 有 `WARN` 就返回 1，这是「有项要人工确认」的信号。本课这两条 WARN 是**预期的**，第 06 课加固后会变成 0。`bash -n` 不打印任何东西也是正常的：它只查语法、不运行。

   验收标准：脚本在 `~/practice/project/scripts/ssh-audit.sh`，`bash -n` 无报错；`~/practice/05/ssh-audit.out` 里至少有 6 行以 `OK`/`WARN`/`INFO` 开头，包含 `authorized_keys`、`PermitRootLogin`，最后有「检查结束」汇总行。把两条 WARN 贴进「我的实操记录」，不要为了消掉它们去改系统（那是第 06 课、验证过密钥之后的事）。

### 自动验收
做完实操任务后：在 Obsidian 里按 Ctrl+Shift+S →「🧪 验收」（按「学习设置.md」的验收方式运行；粘贴方式跑完后再选「📥 粘贴验收结果」）。结果会出现在下面：

![[学习/linux运维/实操/05-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%
```bash
WARN PermitRootLogin            yes：root 可以用密码直接登录，暴力破解的目标
WARN PasswordAuthentication     yes：允许密码登录，可被暴力破解；改 no 之前先确认密钥能登录
```
## 排障与扩展附录

> [!note]- 版本差异与命令速查（第一遍先不用展开，动手或查阅时按需点开）
> **版本差异。** 服务器是 `OpenSSH_10.2p1 Ubuntu-2ubuntu3.8`，Windows 客户端是 `OpenSSH_for_Windows_9.5p1`。两端都支持 ed25519，本课的 `ssh-keygen -t ed25519`、`scp`、`ssh -G`、`ssh -i` 写法一致；差异主要在算法默认值：
> - OpenSSH 10.x 默认使用后量子 KEX；10.0 移除了 DSA。
> - OpenSSH 8.8 起，用 SHA-1 的 `ssh-rsa` **签名算法**默认禁用。注意区分：RSA **密钥**本身还能用，会自动走 `rsa-sha2-512/256`；只有对端老到只支持 SHA-1 时才会连不上。
> - 老教程里的 `ssh-keygen -t rsa -b 2048` 仍然能生成钥匙，但 2048 位不是首选；如果必须用 RSA，至少 3072 位。新钥匙优先 ed25519。
> - Ubuntu 26.04 使用 socket 激活：`ssh.socket` 和 `ssh.service` 同时 active，监听端口由 socket 单元持有。`sshd-socket-generator` 会解析 `sshd_config`，在端口/监听地址不是默认值时生成 `ssh.socket` 的 drop-in。所以改 `Port` 或 `ListenAddress` 时，光重启 `ssh.service` 不够，要执行：
> ```bash
> sudo systemctl daemon-reload
> sudo systemctl restart ssh.socket
> ```
> 只重启 `ssh.service` 时，端口仍是旧值——照老教程做会以为「改了没用」。本机实测 `Listen=0.0.0.0:22 (Stream)` 与 `Listen=[::]:22 (Stream)`；原始说明见 `/usr/share/doc/openssh-server/README.Debian.gz` 的「Socket-based activation with systemd」一节。第 06 课不改端口，但你要知道这个边界。
> - `sshd_config.d/` 里的片段必须是 root 所有、组/其他人不可写（用 `sudo install -m 0644 -o root -g root` 或 `sudo tee`）；文件名建议 `数字-名字.conf`，改名会影响读取顺序。写坏一个片段，sshd 同样起不来。
> - Windows 自带的 OpenSSH 没有 `ssh-copy-id`（它是 shell 脚本），所以本课在 Windows 上用 `scp` + `cat >>` 手动做；在 Linux 上可以直接用。
>
> **辅助命令三问。**
> - `scp`：① 为什么存在：要在两台机器之间安全传文件，而 `ftp`/`rcp` 是明文。② 能做什么：基于 SSH 通道复制文件/目录（`-r` 递归）；新版默认走 SFTP 协议，老教程里的通配符写法可能不适用。③ 运维里拿它干嘛：传配置、取日志、发公钥。本课用它把 `.pub` 送上服务器。
> - `ssh-copy-id`：① 为什么存在：手动「建目录 + 追加 + chmod」三步容易漏，尤其漏 `chmod` 就会 `bad ownership or modes`。② 能做什么：把本机公钥追加到目标机的 `authorized_keys`，并设好权限；`-i` 指定公钥文件。③ 运维里拿它干嘛：Linux 跳板机之间批量发钥匙。
> - `sshd -t` / `sshd -T`：① 为什么存在：`sshd_config` 写错会让 sshd 起不来（进而失联），必须在重启前先检查；`-T` 还能把「最终生效值」打出来。② 能做什么：`-t` 只做语法检查（无输出 = 通过）；`-T` 打印完整生效配置。边界：都要 root，因为要读主机私钥。③ 运维里拿它干嘛：每次改 SSH 配置后的必做动作。
> - `ssh -G`：① 为什么存在：配置文件、`Include`、命令行参数叠加后，人很难判断最终用了什么。② 能做什么：不连接，直接把解析后的配置按行打印。③ 运维里拿它干嘛：确认 `IdentityFile`、`User`、`Port` 到底是谁生效；写自动化前先验证。
>
> **命令速查。**
>
> | 想做什么 | 命令 | 说明 |
> |---|---|---|
> | 生成 ed25519 密钥 | `ssh-keygen -t ed25519 -C "注释" -f ~/.ssh/名字` | `-C` 注释、`-f` 文件名 |
> | 看公钥指纹 | `ssh-keygen -lf 文件.pub` | 也可一次看 `authorized_keys` 里所有钥匙 |
> | 只导出公钥 | `ssh-keygen -y -f 私钥` | 私钥还在，公钥丢了时用 |
> | 追加公钥 | `cat 公钥.pub >> ~/.ssh/authorized_keys` | 必须是 `>>` |
> | 收紧权限 | `chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys` | 属主不对用 `sudo chown` |
> | 查重复钥匙 | <code>sort ~/.ssh/authorized_keys &#124; uniq -d</code> | 无输出 = 没重复 |
> | 用指定钥匙登录 | `ssh -i 私钥 -o IdentitiesOnly=yes 用户@主机 whoami` | 证明是这把钥匙生效 |
> | 看客户端最终配置 | `ssh -G 别名` | 不连接 |
> | 查/删 known_hosts 记录 | `ssh-keygen -F 主机` / `ssh-keygen -R 主机` | 确认原因后再删 |
> | 查 sshd 语法 | `sudo sshd -t` | 无输出 = 通过 |
> | 查 sshd 最终配置 | <code>sudo sshd -T &#124; grep -Ei 'passwordauth&#124;permitroot'</code> | 需要 root |
> | 重启 sshd | `sudo systemctl restart ssh.service` | 改端口还要 `daemon-reload` + `restart ssh.socket` |
> | 看认证日志 | `sudo journalctl -u ssh --since "10 min ago"` | 或 `sudo tail /var/log/auth.log` |
> | 逐级看路径权限 | `namei -l ~/.ssh/authorized_keys` | 一眼看出哪一层不对 |
> | 看 22 端口 | `ss -tln` | 配合云安全组一起看 |

> [!warning]- 常见踩坑与排错记录（遇到报错时展开；后续给 AI 留言的排错复盘也归档于此）
> **1. 误把 Windows PowerShell 命令粘到服务器终端**
> 它是 PowerShell 语法：`$env:USERPROFILE` 是 PowerShell 的环境变量写法（`env` = environment，环境变量），由 PowerShell 展开成 `C:\Users\duanzekun`。Linux 的 bash（或 sh）里通常没有 `env` 这个变量，`$env` 会展开成空串，反斜杠又被 shell 当成转义符吃掉，`-f` 实际收到的是相对路径 `:USERPROFILE.sshid_ed25519_practice`——`ssh-keygen` 会在**当前目录**（一般是 `/home/duanzekun`）新建一对名字很怪的钥匙，而不是写进 `~/.ssh/`。
> 它不会碰 `~/.ssh/authorized_keys`，也不会改 `sshd_config`，所以不影响登录。它的注释同样是 `practice@2026-12`，和 Windows 那把同名，区分要看指纹、不要看注释。但如果生成时直接回车，这把私钥没有口令、又留在服务器家目录里，属于要清理的卫生问题。确认这两个文件确实是误生成的之后，再执行清理命令（删除不可逆，**只在服务器上跑，不要在 Windows 上跑**）：
> ```bash
> ls -l ~/:USERPROFILE*
> rm ~/:USERPROFILE.sshid_ed25519_practice ~/:USERPROFILE.sshid_ed25519_practice.pub
> ```
>
> **2. 把「预期输出」和命令一起粘进 PowerShell**
> `user duanzekun`、`hostname …` 这几行是 `ssh -G` 打印出来的结果，不是命令。一起粘进去，`Select-String` 会把 `user` 当成 `-Path` 的位置参数、`duanzekun` 当成多出来的第二个参数，报：
> ```
> Select-String : 找不到接受实际参数“duanzekun”的位置形式参数。
> ```
> 这不是 SSH 或配置文件的问题，配置本身没有被动过。命令末尾也不要留反引号：反引号是 PowerShell 的续行符，会把下一行接进同一条命令，提示符因此变成 `>>`。已经进了 `>>` 状态时，按 `Ctrl+C` 取消，回到普通提示符，再只粘命令那一行。
>
> **3. `ssh-keygen` 只跑一次：文件已存在时会问 `Overwrite (y/n)?`**
> 如果 `C:\Users\duanzekun\.ssh\id_ed25519_practice` 已经在了（比如同一天里按讲义重跑一次），它不会静默跳过，而是先问：
> ```
> C:\Users\duanzekun\.ssh\id_ed25519_practice already exists.
> Overwrite (y/n)?
> ```
> 这里必须回答 `n`。回答 `y` 会用新私钥覆盖旧的，而服务器 `authorized_keys` 里还是旧公钥——两把对不上，下一次登录就是 `Permission denied`，旧私钥也找不回来。生成前先查一次：
> ```powershell
> Test-Path $env:USERPROFILE\.ssh\id_ed25519_practice
> ```
> `True` 就跳过生成、直接拿现有这把继续第 3 步。
>
> **4. 登录失败从外到内**
>
> | 报错 | 停在哪一层 | 先查什么 |
> |---|---|---|
> | `Connection timed out` | TCP/网络 | IP 对不对、安全组 22 有没有放行、服务器在不在 |
> | `Connection refused` | TCP/端口 | 22 有没有在监听（`ss -tln`）、sshd 起没起 |
> | `Host key verification failed` | 传输层/主机密钥 | 核对新指纹，再 `ssh-keygen -R` |
> | `Permission denied (publickey)` | 用户认证层 | 钥匙对不对、权限对不对、sshd 允不允许 |
> | `Permission denied (password)` | 用户认证层 | 密码错，或 `PasswordAuthentication` 已关 |
> | `Too many authentication failures` | 用户认证层 | 一次递了太多钥匙；用 `IdentitiesOnly yes` 或 `-i` |
> | `bad ownership or modes` | 服务器侧权限 | 家目录、`~/.ssh`、`authorized_keys` 的属主和写权限 |
>
> 常用命令（逐条执行；`#` 后是注释，不是输出）：
> ```bash
> ssh -vvv ops                       # 客户端视角：协商、递了哪把钥匙、服务器怎么回
> journalctl -u ssh --since "10 min ago"    # 需要 adm 或 systemd-journal 组
> sudo tail -n 50 /var/log/auth.log         # 装 rsyslog 的机器上
> sudo sshd -T | grep -Ei 'passwordauth|pubkey|permitroot'
> namei -l ~/.ssh/authorized_keys           # 逐级列路径权限
> ```
> 这台机器上，普通用户 `duanzekun` **看不到** `journalctl -u ssh` 的系统日志（不在 `adm` / `systemd-journal` 组），`/var/log/auth.log` 也只有 `adm` 组可读。这是权限设计的正常结果，不是故障；要看日志就 `sudo`，或者按需把自己加进 `adm`（04 课讲过组的生效边界）。
>
> **5. 认证失败的日志长什么样**
> 典型一行：`sshd[1234]: Authentication refused: bad ownership or modes for directory /home/duanzekun/.ssh`。看到 `bad ownership or modes` 就直奔权限，不要再去换钥匙。
>
> **6. `sshd -t` / `sshd -T` 的两个常见误会**
> - 普通用户执行会得到 `sshd: no hostkeys available -- exiting.`：这不是配置坏了，是权限不够（要读主机私钥），加 `sudo`。
> - `sshd -t` 成功时什么都不打印，退出码 0；不要因为「没反应」以为它没跑。
>
> **7. Obsidian 复制多行命令到 PowerShell 右键粘贴变成倒序（且 `Ctrl+Shift+V` 无反应）**
> - 现象：点 Obsidian 代码块右上角复制按钮，在 PowerShell 里**鼠标右键粘贴**后，6 行命令严格变成**倒序**（第 6 行 `scp` 跑到最上面、第 1 行 `$out = ...` 落到最下面），导致 `scp` 报 `usage`、4 条 `Out-File` 报 `FilePath 是空值`；改按 `Ctrl+Shift+V` 没有任何反应。
> - 根因（不是误操作，也不是 SSH/笔记故障，而是本机终端组合的已知缺陷）：
>   1. **为什么右键粘贴变倒序**：Obsidian 复制出来的多行文本使用 Unix 风格换行符 `LF`（`\n`），而非 Windows 的 `CRLF`（`\r\n`）。本机使用的是 Windows 10 传统控制台 `conhost.exe` + PowerShell 5.1 + `PSReadLine 2.0.0`（未装 Windows Terminal）。传统控制台**鼠标右键粘贴**会逐字符模拟按键送进 PSReadLine，而 `PSReadLine 2.0.0` 会把裸 `LF`（`\n`）解析成 `Ctrl+Enter`（`InsertLineAbove`，在当前行**上方**插一行），导致每一行都叠到上一行上面，整段变成严格倒序。
>   2. **为什么 `Ctrl+Shift+V` 无反应**：本机传统 `conhost.exe` 默认未开启「使用 Ctrl+Shift+C/V 作为复制/粘贴」（注册表 `HKCU:\Console\InterceptCopyPaste` 为空），且 `PSReadLine 2.0.0` 默认只绑定了 **`Ctrl+V`** 和 **`Shift+Insert`** 作为粘贴键，没有绑定 `Ctrl+Shift+V`。
> - 影响：不会损坏本机或服务器上的任何文件（`scp` 和 `Out-File` 在参数校验阶段就中止了）。
> - 解决：
>   - **立刻可用（推荐）**：在 PowerShell 里改用 **`Ctrl+V`**（或 `Shift+Insert`）粘贴，**不要用鼠标右键粘贴多行命令**。`Ctrl+V` 由 PSReadLine 直接整块读取剪贴板，不会触发倒序，且粘完不会自动执行，先确认第一行是 `$out = ...` 再按回车。
>   - **长期治本（可选）**：到 Microsoft Store 安装微软官方的 **Windows Terminal**（现代终端，原生支持 `Ctrl+Shift+V` 和正常右键多行粘贴），彻底避开传统 `conhost.exe` 的粘贴缺陷。

### 参考资料

- Ubuntu Server 文档 · OpenSSH server（`sshd_config.d` 覆盖规则、`sshd -t`、ed25519 建议）：https://ubuntu.com/server/docs/how-to/security/openssh-server/
- `sshd_config(5)` 手册（第一个值胜出、`StrictModes`、`PermitRootLogin`、`AuthorizedKeysCommand` 的先后）：https://man.openbsd.org/sshd_config
- `ssh_config(5)` 手册（配置优先级、`Host`、`IdentitiesOnly`、`StrictHostKeyChecking`）：https://man.openbsd.org/ssh_config
- `ssh-keygen(1)` 手册（`-t` / `-C` / `-f` / `-l` / `-F` / `-R` / `-y`）：https://man.openbsd.org/ssh-keygen
- OpenSSH 10.0 发布说明（移除 DSA、默认后量子 KEX）：https://www.openssh.org/txt/release-10.0
- OpenSSH 8.8 发布说明（RSA/SHA-1 的 `ssh-rsa` 签名默认禁用）：https://www.openssh.org/txt/release-8.8
- 本机手册：`man sshd_config`、`man ssh_config`、`man ssh-keygen`、`man sshd`（其中 `AUTHORIZED_KEYS FILE FORMAT` 一节讲公钥行格式和选项）、`man systemd.socket`
- 本机文档：`zcat /usr/share/doc/openssh-server/README.Debian.gz | sed -n '/Socket-based activation/,/Terminating/p'`（socket 激活与生成器）

## 我的总结
%% 学之前先在每个读前问题下写一句「我的猜测」。学完合上讲义，自己写 5 行左右。写完按 Ctrl+Shift+S →「总结写好了」。 %%
我在这一章主要是学习了 SSH 的配置。

SSH 分为三个阶段：传输层、用户认证层和连接层上。我们需要根据错误提示，来排查 SSH 连接失败的原因。

在建立 SSH 连接的过程中，会生成公钥和密钥：
1. 私钥：要放在自己的电脑里，不能发给任何人。
2. 公钥：要传到我们要连接的服务器上。

公钥传给服务器之后，我们要保证服务器上存储密钥文件夹的权限问题。例如，目录权限要设置成只有用户属组和 root 能够有权限修改，其他人不要有权限。同样的，对于 .ssh 文件夹和 authorized_keys 文件，如果让其他用户组或其他人能够读取或修改，就可能导致他们冒用我们的身份进行登录。

另外，我在查看各类权限配置时发现，比如 PermitRootLogin 和 PasswordAuthentication 都是 yes，也就是说 root 和其他用户都可以通过密码登录。

但是密码登录是有风险的，因为密码存在被暴力破解的可能。所以 root 用户尽量还是不要用密码去登录，因为 root 的权限非常大。
## AI 反馈

> [!important] 最该改的 3 条
> 1. **`StrictModes` 权限方向写反了**：总结写成「只有用户属组和 root 能修改」且担心别人「读取」公钥 → 实际 `StrictModes` 严禁**组（group）和其他人（other）有写权限**，属主只能是**登录用户本人或 root**；公钥本身可公开，真正导致冒用身份的风险是白名单被**修改**（追加他人公钥）。
> 2. **公私钥生成时机与术语混淆**：总结写成「在建立 SSH 连接的过程中，会生成公钥和密钥」→ 实际登录用的是**公钥和私钥**，且是**提前**在本机用 `ssh-keygen` 生成好、把公钥事先写入 `authorized_keys` 的，不是每次建立连接时才生成。
> 3. **加固目标范围写窄了**：总结只说「root 尽量不要用密码登录」→ 实际基线加固不仅要禁止 root 直接 SSH 登录（`PermitRootLogin no`），还要**全面关闭密码登录**（`PasswordAuthentication no`，并确认 `KbdInteractiveAuthentication no`），日常统一走「普通用户 + 密钥 + `sudo`」。

> [!note]- 详细反馈
> ### 🔮 猜测对照
> - **第 1 题（密钥位置与安全性）**：猜对了「私钥在本机不上传、公钥在服务器、密码可被破解、私钥会泄露」。需要补清两点：① 验证靠的是客户端用私钥对本次会话挑战**签名**、服务器用公钥**验签**；② SSH 里的密码本身是加密传输的（不是明文），密码的弱点在于可被暴力猜解/撞库，且泄露后无法按设备逐把吊销。
> - **第 2 题（权限 777 / 属主错为何被拒、`sudo chown`）**：猜对了权限过宽不安全会被拒、改属主需要管理员权限。需要补清：不只是 777，只要家目录、`~/.ssh`、`authorized_keys` 任一层对**组或其他人可写**，或属主不是本人/root，`StrictModes` 就会直接拒签且客户端只看到 `Permission denied (publickey)`。
> - **第 3 题（`PermitRootLogin`/`PasswordAuthentication` 与生效时机）**：猜对了改前要验证新钥匙、留旧会话防失联。**你原来以为**「改完立刻重连就会生效」，**其实是**不会——`sshd` 在启动时把配置读进内存，必须先 `sudo sshd -t` 查语法、再 `sudo systemctl restart ssh.service`，之后的新连接才会按新规则执行（已建立的旧会话不受影响）。
> - **第 4 题（`~/.ssh/config`、`ssh -G`、优先级）**：猜对了 `Host ops` 能封装 IP 简化登录。原来不清楚的部分：`ssh -G ops` 不连接服务器、直接打印最终解析配置用于排障；优先级是「命令行 > `~/.ssh/config` > `/etc/ssh/ssh_config` > 默认值」，单值先到先得，`IdentityFile` 则多值累加。
> - **第 5 题（`known_hosts` 与主机密钥变化）**：原来不清楚。首次连接在确认服务器主机密钥（TOFU）；同一 IP 主机密钥变化时不能直接删记录，应先通过可信渠道（如 Workbench 查 `/etc/ssh/ssh_host_ed25519_key.pub` 指纹）核对原因，确认无误后再用 `ssh-keygen -R` 清理旧记录。
>
> ### ✅ 抓住的要点
> - 记住了 SSH 分三层（传输层、用户认证层、连接层），并建立了「按报错阶段定位排障」的意识。
> - 明确了私钥留本机不外传、公钥传服务器的基本分工。
> - 结合本机检查结果指出了 `PermitRootLogin=yes` 和 `PasswordAuthentication=yes` 的暴力破解风险。
>
> ### ❌ 理解错误
> - **把「组不可写」写成了「属组可修改」，并混淆了读与写的风险**：总结说「目录权限要设置成只有用户属组和 root 能够有权限修改……如果让其他用户组或其他人能够读取或修改，就可能导致他们冒用我们的身份进行登录」。讲义第三节明确写着：`StrictModes` 要求「家目录、`~/.ssh`、`authorized_keys` **不能被组或其他用户写**」「属主必须是**登录用户本人或 root**」。公钥本身可以公开，别人读到公钥推不出私钥；真正能冒用身份的是**写权限**（往 `authorized_keys` 里塞入自己的公钥）。
> - **混淆了密钥对生成时机与称呼**：总结说「在建立 SSH 连接的过程中，会生成公钥和密钥」。讲义第二节讲的是「公钥和私钥」，它们是用 `ssh-keygen` 事先生成好的；建立连接时只做传输层会话加密协商与用户认证层的挑战-签名验证，不会重新生成登录公私钥对。
> - **加固范围不完整**：总结说「root 用户尽量还是不要用密码去登录」。讲义 4.3 与 M1 验收标准要求的是 `PermitRootLogin no`（直接禁用 root SSH 登录）且 `PasswordAuthentication no`（普通用户也不走密码），而不是只限制 root 不用密码。
>
> ### ⚠️ 遗漏的重要内容（按重要性排序）
> 1. **密钥认证的挑战-签名机制**：未说明登录时客户端如何用私钥对会话挑战签名、服务端用公钥验签（私钥不离本机、签名绑定会话防重放）。
> 2. **客户端配置 `~/.ssh/config` 与 `ssh -G`**：未总结 `Host` 别名、`IdentitiesOnly yes`（防乱递钥匙触发 `MaxAuthTries`）、配置四层优先级与 `Host *` 放最后，以及用 `ssh -G` 不连接排查配置。
> 3. **`sshd_config` 的生效机制、优先级与安全修改流程**：未总结 `sshd` 启动时读入内存（改后须 `sudo sshd -t` + `systemctl restart ssh.service` 才对新连接生效、旧会话不受影响），以及「第一个值胜出、`sshd_config.d/` 片段优先于主文件」的规则。
> 4. **主机密钥与 `known_hosts`（TOFU）**：未总结首次连接的指纹确认与主机密钥变化时的可信渠道核对流程（`ssh-keygen -lf` 核对 + `ssh-keygen -R` 删旧记录）。
> 5. **关密码登录的联动项与备用通道**：未提 `KbdInteractiveAuthentication` 必须为 `no` 才能彻底关掉 PAM 密码路径，以及改配置前保留 Workbench / 已登录旧会话作为后路。
>
> ### 🛠 实操检查
> - 对照 [[学习/linux运维/实操/05-验收结果]]，本课 **4 / 4 全部通过**，6 条「完成标准」均已达标并为你勾选为 `- [x]`。
> - 「我的实操记录」已按任务 4 要求贴入两条预期的 `WARN` 输出。
> - 两项顺手确认（不影响通过）：① 确认 [[学习/linux运维/项目/里程碑/M1-基线加固]] 已补录第 05 课证据；② 之前误在服务器家目录生成的 `:USERPROFILE.sshid_ed25519_practice*` 若还未清理，可按文末附录第 1 条核对后删除。
>
> ### 🔗 和你划线提问相关的点
> - [[学习/linux运维/问答/authorized_keys 是什么。 它是「允许哪些公钥 20261210-211004]]：`AuthorizedKeysFile` 是路径配置项，`authorized_keys` 才是白名单文件本身，由 sshd 查权限并验签。
> - [[学习/linux运维/问答/认证时到底发生了什么。 mermaid sequenceDi 20261210-211631]]：公私钥认证 1～6 步全在用户认证层内部，客户端只报笼统的 `Permission denied (publickey)` 是为了防探针，精确定位要看 `ssh -vvv` 和服务端日志。
> - [[学习/linux运维/问答/生活类比。 你手里有一本通讯录，门卫室有一本值班手册。你改自 20261210-212922]]：`~/.ssh/config`（下一次连接即时生效）、`sshd_config`（重启后对新连接生效）、`known_hosts`（单方面主机指纹记录）三者分工不同。
> - [[学习/linux运维/问答/配置的优先级是： 命令行参数 ~ .ssh config e 20261210-151858]]：客户端配置按四层从高到低「先到先得」（单值选项），但 `IdentityFile` 是多值累加，`-i` 只是插队排到最前。
> - [[学习/linux运维/问答/配置的优先级：第一个值胜出，片段优先。 sshd_confi 20261210-215545]]：`sshd_config` 也是「第一个值胜出」，Ubuntu 把 `Include /etc/ssh/sshd_config.d/*.conf` 放在顶部，片段按字母序先读到的胜出，最终结果用 `sudo sshd -T` 确认。

## 测验记录
- 2026-12-11 读后测验：[[学习/linux运维/测验/05-SSH登录与密钥 读后 20261211-1419]]（2/5）
- 2026-12-12 复习（D+1）：[[学习/linux运维/测验/复习 20261212-1635]] 1/2
- 2026-12-26 复习（D+3）：[[学习/linux运维/测验/复习 20261225-2234]] 4.5/6
