---
type: 章节
lesson: "05"
status: 读前
---
所属：[[学习/linux运维/路线图]] · 本课目标：生成 ed25519 密钥，配置 `authorized_keys` 和 `~/.ssh/config`，理解 `sshd_config` 关键项

> [!info] 本课在项目中的位置
> 里程碑 M1「上线与加固」（第 01～06 课）——本课产出：
> 1. 一份 SSH 登录面基线只读检查脚本 `项目/scripts/ssh-audit.sh`，部署到练习环境固定目录 `~/practice/project/scripts/`，运行输出存 `~/practice/05/ssh-audit.out`；
> 2. 一份登录证据：`~/practice/05/key-fingerprint.txt`（本机公钥与服务器 `authorized_keys` 的指纹核对）、`~/practice/05/ssh-client.txt`（`ssh -G ops` 与免密登录结果）、`~/practice/05/sshd-baseline.txt`（`PermitRootLogin` 等现状与风险），结论追加到 `项目/里程碑/M1-基线加固.md`。
> 这三样是 M1 里「账号、SSH、sudo、防火墙」四项中的「SSH」那一项证据，第 06 课 P01 会直接引用：P01 要先把它们当「改前基线」跑一遍，再关 root 登录和密码登录。

## 完成标准
- [ ] 从 Windows 用密钥免密登录成功
- [ ] `~/.ssh` 为 700，`authorized_keys` 为 600
- [ ] 新密钥 `id_ed25519_practice` 的公钥在 `authorized_keys` 里；`~/practice/05/key-fingerprint.txt` 记录的两边指纹一致
- [ ] Windows 的 `~/.ssh/config` 里有 `Host ops`（`HostName` / `User` / `IdentityFile` / `IdentitiesOnly yes`），`ssh -G ops` 能读出这四项
- [ ] `~/practice/05/sshd-baseline.txt` 记录 `Port`、`PermitRootLogin`、`PasswordAuthentication`、`PubkeyAuthentication`、主机密钥指纹，且与本机实际一致
- [ ] 本课项目产出：`项目/scripts/ssh-audit.sh` 已部署到 `~/practice/project/scripts/`，能运行并把输出保存到 `~/practice/05/ssh-audit.out`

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

> [!tip] 本课代码块怎么读：命令和输出是两回事
> - 标着「命令」的块：只放要执行的命令，整段复制到终端。`$`、`PS>` 这类提示符不是命令的一部分；本课的命令块里不再带提示符。
> - 标着「预期输出」的块：终端打印出来的结果，**不要复制、不要当命令执行**。里面的 `<…>` 是占位符，表示「你这里会看到类似的值」。
> - 命令块里以 `#` 开头的是注释，解释命令在做什么；它不会被执行，也不会出现在输出里。文件内容块里的 `#` 则是文件本身的内容，要按原样写进去。
> - 一条命令对应一段输出；多条命令分开写，避免把 A 命令的输出看成 B 命令的结果。
> - 命令「成功时没有输出」也会写明，不要把「没反应」误当成失败。

### 一、先看一个完整例子：给第二台设备发一把新钥匙

场景：你已经能从 Windows 的 PowerShell 用 `ssh duanzekun@8.154.20.146` 登录服务器（准备.md 里就是这么配的）。现在换了一台新电脑（或者要给另一台设备开权限），要**再加一把钥匙**，并且不破坏原来那把。

整条流程分三段：**在本机生成钥匙对 → 把公钥送到服务器 → 用新钥匙登录并核对**。

**第 1 段：在本机（Windows PowerShell）生成钥匙对。** 命令：

```powershell
ssh-keygen -t ed25519 -C "practice@2026-12" -f $env:USERPROFILE\.ssh\id_ed25519_practice
```

> [!tip] 仅在 Windows PowerShell 执行一次（若误粘到服务器或遇到 Overwrite 提示，见文末「排障与扩展附录」）。

这条 `ssh-keygen` 命令的预期输出（不是上面警告框里清理命令的输出；指纹和随机图案每次不同）：

```
Generating public/private ed25519 key pair.
Enter passphrase for "C:\Users\duanzekun\.ssh\id_ed25519_practice" (empty for no passphrase):
Enter same passphrase again:
Your identification has been saved in C:\Users\duanzekun\.ssh\id_ed25519_practice
Your public key has been saved in C:\Users\duanzekun\.ssh\id_ed25519_practice.pub
The key fingerprint is:
SHA256:<43 位左右的指纹> practice@2026-12
The key's randomart image is:
+--[ED25519 256]--+
...
+----[SHA256]-----+
```



三行提示在说什么：

- `Enter passphrase`：给私钥加一个「口令」（passphrase，口令短语）。可以直接回车留空——本课为了练免密登录留空；生产环境建议加，再用 `ssh-agent` 免去每次输入。
- `Your identification`：私钥文件，**只在本机**。
- `Your public key`：公钥文件，可以给任何人看。

**第 2 段：把公钥送到服务器。** 先在服务器上建目录（后面的证据也放这里）。命令（成功时没有输出）：

```bash
ssh duanzekun@8.154.20.146 "mkdir -p ~/practice/05"
```

从 Windows 把 `.pub` 文件传过去。命令：

```powershell
scp $env:USERPROFILE\.ssh\id_ed25519_practice.pub duanzekun@8.154.20.146:~/practice/05/
```

预期输出（一行进度条；传输速度和时间会不同）：

```
id_ed25519_practice.pub                    100%   99     1.5KB/s   00:00
```

在服务器上把公钥追加进 `authorized_keys`（authorized keys，被授权的公钥），并收紧权限。命令（成功时没有输出）：

```bash
cat ~/practice/05/id_ed25519_practice.pub >> ~/.ssh/authorized_keys
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

先看 `authorized_keys` 里现在有几把钥匙。命令（在服务器上执行）：

```bash
ssh-keygen -lf ~/.ssh/authorized_keys
```

预期输出（每行一把钥匙，指纹值以你的机器为准）：

```
256 SHA256:AJXZVR8kQ022IXusm6eGBWa6dUHfXHsJaw88I0qT8WQ Hyang8696@gmail.com (ED25519)
256 SHA256:<新钥匙的指纹> practice@2026-12 (ED25519)
```

再看权限。命令：

```bash
stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys
```

预期输出（第一行对应 `~/.ssh`，第二行对应 `authorized_keys`）：

```
700 duanzekun:root
600 duanzekun:root
```

两行指纹 = 两把钥匙：旧那把（注释 `Hyang8696@gmail.com`）和新那把（注释 `practice@2026-12`）。`~/.ssh` 的属组显示 `root` 不是问题——**组没有写权限**就行，关键看属主和写权限位（后面第四节解释 sshd 到底检查什么）。

顺带查一下有没有把同一把钥匙追加了两遍。命令：

```bash
sort ~/.ssh/authorized_keys | uniq -d
```

预期输出：什么都没有。只有存在重复行时，它才会打印那一行。

**第 3 段：只拿新钥匙登录，确认它自己就能用。** 命令：

```powershell
ssh -i $env:USERPROFILE\.ssh\id_ed25519_practice -o IdentitiesOnly=yes duanzekun@8.154.20.146 whoami
```

预期输出（只有一行，不提示密码）：

```
duanzekun
```

`-i` 指定用哪把私钥，`-o IdentitiesOnly=yes` 表示「只用 `-i` 指定的这把，别去试别的钥匙」，这样才能证明是**新钥匙**在起作用。没有报 `Permission denied`、也没有提示输密码，就说明公钥认证成功。

这个例子留下的四个问题，下面逐个拆开：

1. 私钥没上传，服务器凭什么确认「签名的就是你」？
2. 为什么文件权限不对，钥匙再对也登录不了？
3. 服务器上的 `sshd_config` 里那几个开关分别在管什么？
4. 为什么还要 `~/.ssh/config`，直接敲 IP 不行吗？

### 二、SSH 是什么：一条加密的远程通道

**是什么。** SSH = Secure Shell（安全外壳）。它替掉的是 telnet、rsh、rcp 这些老工具：那些工具把密码和命令**明文**放在网络上，同一个局域网里的人抓包就能看到。SSH 在同一条 TCP 连接上先协商出加密密钥，之后所有内容（密码、命令、输出）都在密文里跑，并且带完整性校验（被篡改会被发现）。

**它分三层**，排障时按层找：

| 层 | 管什么 | 出问题的典型表现 |
|---|---|---|
| 传输层（transport） | 协商加密算法、验证**服务器**身份（主机密钥）、加密 | `Connection refused`、`Connection timed out`、`Host key verification failed` |
| 用户认证层（user auth） | 验证**你**是谁：公钥、密码、键盘交互 | `Permission denied (publickey,password)` |
| 连接层（connection） | 在一条连接里开多个「通道」：shell、scp/sftp、端口转发 | 登录成功但 `scp`/转发失败 |

**为什么日常运维离不开它。** 没有 SSH，你只能到机房接显示器；有了它，一台云服务器从买到上线，全部操作都可以远程完成。本项目的验收（`验收方式: ssh`）、P01 的加固、P02 的站点部署，都跑在这条通道上——所以它也是**你的最后一条命脉**：把它改坏，你就进不去了。

> [!warning] 改 SSH 配置永远是「先留后路」的操作
> 动 `sshd_config`、动防火墙之前，先另开一个 Workbench 窗口并确认能登录，改完先用 `sshd -t` 查语法，再在新窗口里试登录。确认新方式可用之前，**不要关掉旧窗口**。

### 三、密钥对与公钥认证：私钥不出门

**一个完整的例子。** 你刚生成的那两个文件：

```
~/.ssh/id_ed25519_practice        ← 私钥（private key），只在本机，权限 600
~/.ssh/id_ed25519_practice.pub    ← 公钥（public key），一行文本，可以公开
```

公钥长这样（一整行，中间不换行）：

```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... practice@2026-12
   类型             base64 编码的公钥数据              注释
```

私钥长这样（开头结尾有标记，中间是 base64）：

```
-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAA...
-----END OPENSSH PRIVATE KEY-----
```

**是什么。** 这是一对数学上配对的密钥：用私钥做的签名，只有对应的公钥能验证通过；反过来，从公钥推不出私钥。ed25519 是目前 OpenSSH 的默认推荐算法（椭圆曲线，密钥短、签名快）。

**认证时到底发生了什么。** 关键点：**私钥从头到尾没有离开你的电脑**。

```mermaid
sequenceDiagram
  participant C as 客户端（你的 Windows）
  participant S as 服务器 sshd
  C->>S: 1. 我想用这把公钥登录（发送公钥内容）
  S->>S: 2. 在 authorized_keys / AuthorizedKeysCommand 里找这把公钥
  S->>S: 3. 检查 ~/.ssh 和 authorized_keys 的属主与权限（StrictModes）
  S->>C: 4. 找到一个随机挑战（challenge）
  C->>C: 5. 用私钥对挑战签名（需要私钥，但私钥不上网）
  C->>S: 6. 只发送签名结果
  S->>S: 7. 用公钥验证签名
  S-->>C: 8. 通过 → 建立会话；失败 → Permission denied
```

所以：服务器只存**公钥**，它没有能力冒充你；你的私钥一直躺在本地磁盘上，只把「签名」发出去。第 5 步的签名还绑定了本次会话的标识，别人录下这次的签名，换一条连接重放也没用。

**为什么这比密码安全，又没有安全到哪去。**

| 角度 | 密码 | 公钥 |
|---|---|---|
| 服务器上存什么 | 密码哈希（可被离线爆破） | 公钥（拿到也没法登录） |
| 能否被猜 | 能，公网 SSH 每天被爆破 | 不能猜，ed25519 的私钥空间大到无法枚举 |
| 泄露后怎么止损 | 改密码（所有人一起改） | 删掉 `authorized_keys` 里那一行，逐把吊销 |
| 传输 | 在加密通道里传，不是明文 | 私钥根本不传 |
| 服务器被拖库 | 哈希可能被破解，进而登录 | 拖到公钥也没用 |

注意第一行和第四行：**SSH 里的密码不是明文传输的**（那是 telnet 的问题）。密码登录真正的弱点是「可被猜、可被撞库、泄露后难定位、无法按设备吊销」——公网机器上 `PasswordAuthentication yes` 就是给爆破脚本开门。

**边界和坑。**

- 密钥 = 身份。谁拿到私钥文件，谁就是你。所以私钥权限要 600，不要提交到 Git、不要贴进聊天记录、不要复制到服务器上。
- 加了 passphrase 的私钥，每次用都要输口令；这时配合 `ssh-agent`（`ssh-add`）把解密后的钥匙放在内存里，才谈得上「免密」。
- `ssh-keygen` 不带参数时默认生成 ed25519（新版 OpenSSH 的行为）；老教程写 `-t rsa -b 2048`，能用但不是首选；`-t rsa` 至少 3072 位。
- `ssh-rsa`（用 SHA-1 的 RSA 签名算法）从 OpenSSH 8.8 起**默认禁用**，DSA 在 10.0 被移除。注意区分：RSA **密钥**本身还能用，会自动走 `rsa-sha2-512/256`；只有对端老到只支持 SHA-1 时才会连不上。

> [!note] 版本差异：你两端的版本不一样，但本课的命令都兼容
> 资料/教程常以某个 OpenSSH 版本为例。你这台机器：服务器是 `OpenSSH_10.2p1 Ubuntu-2ubuntu3.8`，Windows 客户端是 `OpenSSH_for_Windows_9.5p1`。两端都支持 ed25519，`ssh-keygen -t ed25519`、`scp`、`ssh -G`、`ssh -i` 的写法一致。差异主要在算法默认值：10.x 默认后量子 KEX、10.0 移除 DSA；而 SHA-1 的 `ssh-rsa` 签名更早在 8.8 就默认禁用了。这些都不影响本课。

**指纹（fingerprint）是什么。** 公钥太长，人和人核对时容易看错，所以 OpenSSH 把公钥数据做一次 SHA256，再 base64 编码，得到 `SHA256:xxxxxxxx` 这一串——这就是指纹。两把公钥只要有一个字节不同，指纹就完全不同。核对「本机的公钥」和「服务器上那把」是不是同一把，比对比指纹，不要肉眼比对两百个字符的 base64。

命令（用 `-l` 看指纹）：

```bash
ssh-keygen -lf ~/.ssh/authorized_keys
```

预期输出（每行一把钥匙，格式是「位数 指纹 注释 (类型)」）：

```
256 SHA256:<指纹> <注释> (ED25519)
```

`-l` 是 list/show fingerprint（显示指纹），`-f` 是指定文件。

### 四、服务器侧：`authorized_keys`、权限与 StrictModes

**一个完整的例子。** 假设有人把服务器上的 `~/.ssh` 改成了 `777`（或者把 `authorized_keys` 的属主改成了另一个普通用户 `opsdeploy`），钥匙内容本身没动。这时从 Windows 用**正确**的钥匙登录，客户端只会看到一句笼统的：

```
duanzekun@8.154.20.146: Permission denied (publickey).
```

原因要去服务器的认证日志里找（需要能看日志的权限），会有一行：

```
Authentication refused: bad ownership or modes for directory /home/duanzekun/.ssh
```

**是什么。** `~/.ssh/authorized_keys` 是「允许哪些公钥以这个用户身份登录」的白名单，一行一把，格式是 `[选项] 类型 base64 [注释]`。默认位置由 `sshd_config` 的 `AuthorizedKeysFile` 决定（默认 `.ssh/authorized_keys .ssh/authorized_keys2`）。

**为什么 sshd 要检查权限（机制）。** 想象 `authorized_keys` 对组可写：同组任何人（甚至被攻破的某个服务账号）往里面追加一行自己的公钥，就能以你的身份登录。所以 sshd 在**接受登录前**要做 `StrictModes`（严格模式，默认 `yes`）检查：

1. 家目录、`~/.ssh`、`authorized_keys` **不能被组或其他用户写**（家目录也不能）；
2. `authorized_keys` 的属主必须是**登录用户本人或 root**（sshd 以 root 读这个文件）；
3. 不满足就拒绝，并在日志里写 `bad ownership or modes`——注意它**不会**告诉你「钥匙是对的、只是权限不对」，客户端只看到笼统的 `Permission denied`。

这就是第 2 个读前问题的答案：**sshd 信的不是「钥匙内容」，而是「这份白名单没有被别人动过」**。白名单能被别人写，等于你的身份能被别人借走。

**边界和坑。**

- 硬性要求是「不能对组/其他人可写」；`600` 和 `700` 是比硬性要求更紧的**标准值**，本课按它验收。`644` 的 `authorized_keys` 通常也能登录（因为不可写），但没有任何理由放宽。
- 属主错了（比如被 `opsdeploy` 拥有），普通用户 `chown` 会报 `Operation not permitted`：改属主是特权操作，得 `sudo chown duanzekun:duanzekun ~/.ssh/authorized_keys`。这也是 03/04 课的老结论——`chmod` 改权限位、`chown` 改属主，后者要 root。
- 家目录是 `750` 没问题（组和其他人不可写）；`775` 就危险了（组可写）；`777` 必被拒。
- 本机 `~/.ssh` 的属组是 `root`（`duanzekun:root`），这没关系，因为组没有写权限。别看到 `root` 就以为错了。
- 排障时不要只盯 `authorized_keys`：`namei -l ~/.ssh/authorized_keys` 会逐级列出整条路径的权限（03 课学过），一眼看出是哪一层出了问题。
- 追加公钥要 `>>` 不是 `>`：`>` 会把别人的钥匙全冲掉。

> [!note] 你这台机器多了一条「第二钥匙来源」
> `sshd_config` 里有 `AuthorizedKeysCommand /usr/bin/ecs_config_instance_connect --uid %U`，这是阿里云给 Workbench / 实例连接用的：sshd 在查完 `authorized_keys` 之后，还会执行这个程序，把它输出的公钥也当作合法钥匙。含义有两个：① 就算 `authorized_keys` 是空的，Workbench 也可能能登录，别把「文件里没钥匙」等同于「一定进不去」；② 反过来，你改坏了 `authorized_keys`，Workbench 仍可能是你的救命通道。第 06 课会用到这一点。

### 五、客户端侧：`~/.ssh/config`、`ssh -G` 和 `known_hosts`

**一个完整的例子。** 每次敲 `ssh -i C:\Users\duanzekun\.ssh\id_ed25519_practice duanzekun@8.154.20.146` 太长。在 Windows 上建 `C:\Users\duanzekun\.ssh\config`。命令：

```powershell
notepad $env:USERPROFILE\.ssh\config
```

文件内容（这是要写进 `config` 的文字，**不是命令，不要粘进终端**）：

```
Host ops
    HostName 8.154.20.146
    User duanzekun
    IdentityFile ~/.ssh/id_ed25519_practice
    IdentitiesOnly yes
```

保存后，先确认文件真的存下来了。命令：

```powershell
Test-Path $env:USERPROFILE\.ssh\config
```

预期输出：`True`。`False` 说明没保存成功，或者记事本把文件名存成了 `config.txt`。

再跑验证命令——**只复制下面这一行**：

```powershell
ssh -G ops | Select-String '^(hostname|user|identityfile|identitiesonly) '
```

预期输出（这四行是**打印结果**，不是要执行的命令）：

```
user duanzekun
hostname 8.154.20.146
identitiesonly yes
identityfile ~/.ssh/id_ed25519_practice
```

再试登录。命令：

```powershell
ssh ops whoami
```

预期输出：

```
duanzekun
```

（`ssh -G` 的行顺序随版本和配置不同，按行核对内容，不要按顺序背。配置里写了 `IdentityFile` 时，`identityfile` 只列这一把。）

> [!warning] 别把「预期输出」和命令一起粘进 PowerShell
> 上面 `user duanzekun`、`hostname …` 这几行是 `ssh -G` 打印出来的结果，不是命令。一起粘进去，`Select-String` 会把 `user` 当成 `-Path` 的位置参数、`duanzekun` 当成多出来的第二个参数，报：
> ```
> Select-String : 找不到接受实际参数“duanzekun”的位置形式参数。
> ```
> 这不是 SSH 或配置文件的问题，配置本身没有被动过。命令末尾也不要留反引号：反引号是 PowerShell 的续行符，会把下一行接进同一条命令，提示符因此变成 `>>`。
> 已经进了 `>>` 状态时，按 `Ctrl+C` 取消，回到普通提示符，再只粘命令那一行。

**是什么。** `Host ops` 定义了一个别名：以后 `ssh ops` 就等于「用 `duanzekun@8.154.20.146`、只拿 `id_ed25519_practice` 这把钥匙登录」。`HostName` 真实地址、`User` 用户名、`IdentityFile` 私钥路径、`IdentitiesOnly` 只试指定的钥匙（`yes`）。

**为什么需要它（机制）。**

- 人记不住 IP、端口、每台机器用哪把钥匙；配置写一次，命令短、出错少。
- `~` 在 OpenSSH 的配置里表示用户家目录，Windows 上会展开成 `C:\Users\duanzekun`，所以同一个路径写法两端通用。
- 配置的优先级是：**命令行参数 > `~/.ssh/config` > `/etc/ssh/ssh_config` > 内置默认值**，多数指令取**第一个**出现的值（`ssh_config(5)` 原话）。但 `IdentityFile` 是**多值累加**选项：配置文件里的钥匙仍然保留，`ssh -i 别的钥匙 ops` 只是把它**排到最前面优先尝试**，不是覆盖或删掉配置里的钥匙；`IdentitiesOnly=yes` 时只尝试这些显式指定的身份文件（配置里的 + 命令行 `-i` 的）。 [[学习/linux运维/问答/配置的优先级是： 命令行参数 ~ .ssh config e 20261210-151858|❓]]
- 想确认「最终到底用了什么」，用 `ssh -G 主机`（G = dump configuration）。它**不连接**，只把解析后的配置打印出来——省得你猜是配置文件生效了、还是命令行覆盖了。

**边界和坑。**

- Windows 记事本保存时如果带了 BOM，ssh 会报 `Bad configuration option: \ufeffHost`。用记事本「另存为」时选 UTF-8（无 BOM），或者用 VS Code 保存；文件里不要有中文全角空格。
- 文件名就叫 `config`，不要存成 `config.txt`（记事本会偷偷加 `.txt`，用「所有文件」类型或给文件名加引号）。
- `Host` 后面写的是**别名**，`HostName` 才是真实地址；只写 `Host 8.154.20.146` 不会自动解析出用户。
- 多个 `Host` 块会按顺序**合并**：匹配到的块都生效，但每条指令仍取**第一个**出现的值。所以 `Host *` 要放在文件最后当默认值，否则它会抢在具体主机前面生效。
- `IdentitiesOnly yes` 很重要：不加它，ssh 会把默认位置的钥匙（`id_rsa`、`id_ecdsa`…）和 agent 里的钥匙挨个递给服务器试，服务器日志里会出现「这个用户在试很多把钥匙」，也容易触发 `MaxAuthTries`。

**`known_hosts`：你确认的是服务器，不是你。**

第一次连一台新机器，会看到：

```
The authenticity of host '8.154.20.146 (8.154.20.146)' can't be established.
ED25519 key fingerprint is SHA256:qCPToeP4efLG1qchCfidh5lRQE+JqZ2UiGDbXnN/lDo.
Are you sure you want to continue connecting (yes/no/[fingerprint])?
```

它在确认**服务器的主机密钥**（host key）。你输入 `yes` 后，这把主机密钥被记进 `~/.ssh/known_hosts`；以后每次连接都拿服务器的密钥和记录比对。这叫 TOFU（Trust On First Use，首次使用即信任）。

如果同一个 IP 的主机密钥变了，ssh 会拒绝连接并警告 `REMOTE HOST IDENTIFICATION HAS CHANGED!`。常见原因：服务器重装/重建、换了 IP、云厂商换了底层宿主机；也可能是中间人攻击。正确做法是先**通过另一条可信渠道**核对新指纹（比如阿里云控制台的 Workbench 里跑 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`），确认无误后再删旧记录。命令（`#` 后是注释）：

```bash
ssh-keygen -R 8.154.20.146        # 删掉这个主机的旧记录
ssh-keygen -F 8.154.20.146        # 查现有记录（有则打印）
```

> [!warning] 不要用「删掉 known_hosts 就完事」当常规操作
> 主机密钥变化时，直接删记录再连等于放弃了这层防护。先确认原因（重装？换机器？），再删。

### 六、服务端：`sshd_config` 的关键项，以及「什么时候生效」

**先看你这台机器的现状。** 下面是本次实际读到的值（`/etc/ssh/sshd_config`，行号以你的机器为准）。

命令：

```bash
grep -nE '^[[:space:]]*(Include|KbdInteractive|PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|AuthorizedKeysCommand|UsePAM)' /etc/ssh/sshd_config
```

预期输出（只列出匹配到的行，行号在前、内容在后）：

```
24:Include /etc/ssh/sshd_config.d/*.conf
84:KbdInteractiveAuthentication no
105:UsePAM yes
148:PermitRootLogin yes
149:PasswordAuthentication yes
151:AuthorizedKeysCommand /usr/bin/ecs_config_instance_connect --uid %U
152:AuthorizedKeysCommandUser nobody
```

| 项 | 你的值 | 含义 | 风险/说明 |
|---|---|---|---|
| `Include` | `sshd_config.d/*.conf` | 先把片段目录读进来 | 片段优先于主文件（见下） |
| `PermitRootLogin` | `yes` | root 可以用密码直接 SSH 登录 | 高危：root 是全权账号，公网爆破的首选目标 |
| `PasswordAuthentication` | `yes` | 允许密码登录 | 高危：可被持续爆破；应改成 `no` |
| `PubkeyAuthentication` | 未写 = `yes` | 允许公钥登录 | 关掉它就等于关掉钥匙登录 |
| `KbdInteractiveAuthentication` | `no` | 键盘交互（PAM 提问）关闭 | 若它是 `yes`，只关 `PasswordAuthentication` 仍可能用密码登录 |
| `UsePAM` | `yes` | 认证交给 PAM | 和上一项配合，决定密码路径 |

第 06 课要做的事，就是把 `PermitRootLogin` 改成 `prohibit-password`（或 `no`）、`PasswordAuthentication` 改成 `no`，**改之前先确保钥匙登录可用**。

**为什么 `PermitRootLogin yes` 危险。** 04 课讲过：root 没有刹车、不可审计、全有或全无。放到 SSH 上更糟——公网上的爆破脚本默认就会试 `root` 这个用户名；一旦密码被猜中，对方拿到的是没有 sudo 边界的全权 shell，日志里所有操作都记成 `root`，你连「是谁」都说不清。

**为什么 `KbdInteractiveAuthentication` 也要看。** Ubuntu 的 sshd 用 PAM 做认证。如果 `PasswordAuthentication no` 但 `KbdInteractiveAuthentication yes`，客户端仍可能通过 keyboard-interactive（键盘交互）让 PAM 弹密码提示——密码登录并没有真正关掉。你的机器上它已经是 `no`，这是好事；改配置时两项一起确认。

**配置什么时候生效（这一节和 04 课的「组列表」是同一个道理）。** sshd 是**启动时**把配置读进内存的，改磁盘上的文件不会让正在运行的进程改变行为；就像 `usermod -aG` 改了 `/etc/group`，已经登录的 shell 里的组列表也不会变。所以：

- 改认证类配置（`PasswordAuthentication`、`PermitRootLogin`）→ `sudo systemctl restart ssh.service` 后新连接才按新规则。
- 已经建立的连接不受影响（这也是「留一个旧会话」能救命的原因）。

先查语法。命令：

```bash
sudo sshd -t
```

预期输出：什么都没有，退出码 0。有输出（例如 `Missing argument`）就是语法错误，先别重启。

再查最终生效值。命令：

```bash
sudo sshd -T | grep -Ei '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication) '
```

预期输出（四行，顺序以你的机器为准）：

```
port 22
permitrootlogin yes
passwordauthentication yes
pubkeyauthentication yes
```

注意：`sshd -t` / `sshd -T` **需要 root**，因为要读主机私钥。普通用户执行会得到：

```
sshd: no hostkeys available -- exiting.
```

这不是配置坏了，是权限不够——别被它吓到。

**为什么改坏会失联（机制）。** `ssh.service` 的启动命令是 `/usr/sbin/sshd -D`，并带一条 `ExecStartPre=/usr/sbin/sshd -t`：语法错时新进程起不来；而 `systemctl restart` 是「先停旧的、再起新的」，旧进程已经停了、新的起不来，SSH 就彻底断了。此时只能靠 Workbench（或阿里云 VNC）进去改回来。

> [!warning] 改 `sshd_config` 的顺序
> 1. 另开一个 Workbench 窗口并确认能登录（备用通道）；
> 2. 改文件（推荐在 `/etc/ssh/sshd_config.d/` 放片段，不动主文件）；
> 3. `sudo sshd -t` 查语法；
> 4. `sudo systemctl restart ssh.service`；
> 5. **先不关旧窗口**，新开一个终端试登录；
> 6. 成功后再关旧窗口。失败就从旧窗口回滚。

**Ubuntu 26.04 的另一个变化：`ssh.socket`。** 你的机器上 `ssh.socket` 和 `ssh.service` 都是 `enabled` 且 `active`，监听端口由 socket 单元持有。

命令：

```bash
systemctl show ssh.socket -p Listen
```

预期输出（两行，分别对应 IPv4 和 IPv6）：

```
Listen=0.0.0.0:22 (Stream)
Listen=[::]:22 (Stream)
```

Debian/Ubuntu 的 `sshd-socket-generator` 会解析 `sshd_config`，在端口/监听地址不是默认值时生成 `ssh.socket` 的 drop-in。所以改 `Port` 或 `ListenAddress` 时，光重启 `ssh.service` 不够。命令：

```bash
sudo systemctl daemon-reload
sudo systemctl restart ssh.socket
```

> [!note] 版本差异：很多教程没讲 socket 激活
> 常见教程写「改 `Port` 后 `systemctl restart ssh` 就生效」。在 Ubuntu 26.04 上，端口由 `ssh.socket` 的 `ListenStream` 决定，生成器只在 `daemon-reload` 时重新解析配置。只重启 `ssh.service` 时，端口仍是旧值——照教程做会以为「改了没用」。本机实测：`ssh.socket` 与 `ssh.service` 同时 active，`Listen` 为 `0.0.0.0:22` 与 `[::]:22`。原始说明见本机 `/usr/share/doc/openssh-server/README.Debian.gz` 的「Socket-based activation with systemd」一节。第 06 课不改端口，但你要知道这个边界。

**配置的优先级：第一个值胜出，片段优先。** `sshd_config(5)` 写明「unless noted otherwise, for each keyword, the first obtained value will be used」，而 Ubuntu 把 `Include /etc/ssh/sshd_config.d/*.conf` 放在文件**顶部**，所以片段里的值会先被看到、覆盖主文件。这也是为什么推荐把改动写成片段。命令：

```bash
sudoedit /etc/ssh/sshd_config.d/99-practice.conf
```

文件里写（第 06 课才需要真的取消注释）：

```
# 练习用：第 06 课再启用
# PasswordAuthentication no
```

> [!warning] 片段文件名和权限
> `sshd_config.d/` 里的文件必须是 root 所有、组和其他人不可写（`sudo install -m 0644 -o root -g root` 或 `sudo tee` 都可以）；文件名建议用 `数字-名字.conf`，改名会影响读取顺序。写坏一个片段，sshd 同样起不来。

### 七、登录失败怎么排：从外到内

```mermaid
flowchart TD
  A["ssh 连不上"] --> B{"报什么错"}
  B -- "Connection timed out" --> C["网络层：IP 对不对、安全组 22 有没有放行、服务器在不在"]
  B -- "Connection refused" --> D["端口层：22 有没有在监听（ss -tln）、sshd 起没起"]
  B -- "Host key verification failed" --> E["主机密钥变了：核对新指纹，再 ssh-keygen -R"]
  B -- "Permission denied (publickey)" --> F["认证层：钥匙对不对、权限对不对、sshd 允不允许"]
  F --> G["客户端：ssh -vvv 看它递了哪把钥匙、服务器收不收"]
  G --> H["服务器：看 /var/log/auth.log 或 journalctl -u ssh"]
  H --> I["权限：namei -l ~/.ssh/authorized_keys 逐级看"]
  H --> J["配置：sudo sshd -T 看最终生效值"]
```

常用命令（逐条执行；`#` 后是注释，不是输出）：

```bash
ssh -vvv ops                       # 客户端视角：协商、递了哪把钥匙、服务器怎么回
journalctl -u ssh --since "10 min ago"    # 需要 adm 或 systemd-journal 组
sudo tail -n 50 /var/log/auth.log         # 装 rsyslog 的机器上
sudo sshd -T | grep -Ei 'passwordauth|pubkey|permitroot'
namei -l ~/.ssh/authorized_keys           # 逐级列路径权限
```

你这台机器上，普通用户 `duanzekun` **看不到** `journalctl -u ssh` 的系统日志（不在 `adm` / `systemd-journal` 组），`/var/log/auth.log` 也只有 `adm` 组可读。这是权限设计的正常结果，不是故障；要看日志就 `sudo`，或者按需把自己加进 `adm`（04 课讲过组的生效边界）。

> [!note] 认证失败的日志长什么样
> 典型一行：`sshd[1234]: Authentication refused: bad ownership or modes for directory /home/duanzekun/.ssh`。看到 `bad ownership or modes` 就直奔权限，不要再去换钥匙。

### 八、命令三问

**`ssh`（本课主角）**

- ① 为什么存在：没有它，远程管理只能靠 telnet（明文）或跑到机器跟前；云服务器根本没法用。
- ② 能做什么：登录远程 shell、执行单条命令（`ssh 主机 命令`）、传文件（配合 `scp`/`sftp`）、做端口转发/跳板。边界：它只负责「建立一条经过认证的加密通道」，能不能干活取决于对面的 shell 和权限。
- ③ 运维里拿它干嘛：日常登录、批量执行命令、把本地端口转到内网服务（P02/P03 排查时会用）、写自动化脚本。

常用形式（都是命令；`#` 后是注释）：

```bash
ssh ops                              # 用 ~/.ssh/config 里的别名登录
ssh ops whoami                       # 不登录交互 shell，只跑一条命令
ssh -i ~/.ssh/id_ed25519_practice -o IdentitiesOnly=yes user@host whoami
ssh -vvv ops                         # 排障
ssh -G ops                           # 看最终生效的客户端配置，不连接
```

**`ssh-keygen`**

- ① 为什么存在：密钥对不是随便两个文件，要按 OpenSSH 的格式生成、带正确的公钥编码和指纹；手写不可能。
- ② 能做什么：生成密钥（`-t` 类型、`-b` 位数、`-C` 注释、`-f` 文件名、`-N` 口令）、看指纹（`-l`）、查/删 known_hosts（`-F`/`-R`）、从私钥导出公钥（`-y`）。
- ③ 运维里拿它干嘛：入职发钥匙、核对指纹、换机器时确认「这把是不是同一把」、清理 `known_hosts`。

**`ssh-copy-id`**

- ① 为什么存在：手动「建目录 + 追加 + chmod」三步容易漏，尤其漏 `chmod` 就会 `bad ownership or modes`。它把这三步打包。
- ② 能做什么：把本机公钥追加到目标机的 `authorized_keys`，并设好权限；`-i` 指定公钥文件。边界：**Windows 自带的 OpenSSH 没有这个命令**（它是 shell 脚本），所以本课在 Windows 上用 `scp` + `cat >>` 手动做，在 Linux 上可以直接用。
- ③ 运维里拿它干嘛：Linux 跳板机之间批量发钥匙。

**`scp`**

- ① 为什么存在：需要在两台机器之间安全传文件，而 `ftp`/`rcp` 是明文。
- ② 能做什么：基于 SSH 通道复制文件/目录（`-r` 递归）。边界：新版默认走 SFTP 协议，老教程里的通配符写法可能不适用。
- ③ 运维里拿它干嘛：传配置、取日志、发公钥。本课用它把 `.pub` 送上服务器。

**`sshd -t` / `sshd -T`**

- ① 为什么存在：`sshd_config` 写错会让 sshd 起不来（进而失联），必须在重启前先检查；`-T` 还能把「最终生效值」打出来，避免被片段和默认值绕晕。
- ② 能做什么：`-t` 只做语法检查（无输出 = 通过）；`-T` 打印完整生效配置。边界：都要 root，因为要读主机私钥。
- ③ 运维里拿它干嘛：每次改 SSH 配置后的必做动作。

**`ssh -G`**（是 `ssh` 的选项，不是独立命令）

- ① 为什么存在：配置文件、`Include`、命令行参数叠加后，人很难判断最终用了什么；猜错方向会浪费很多时间。
- ② 能做什么：不连接，直接把解析后的配置按行打印。
- ③ 运维里拿它干嘛：确认 `IdentityFile`、`User`、`Port` 到底是谁生效；写自动化前先验证。

### 九、把本课落到项目里：SSH 基线检查脚本

03 课的 `perm-audit.sh` 看文件权限，04 课的 `account-audit.sh` 看账号和 sudo，本课补上「登录面」：`ssh-audit.sh` 做一次只读巡检，回答「谁能用什么方式进这台机器」：

- 家目录、`~/.ssh`、`authorized_keys` 的权限和属主（StrictModes 会不会拦）；
- `authorized_keys` 里有几把钥匙、什么类型，有没有老式 `ssh-rsa`；
- 服务器主机密钥的指纹（客户端第一次连接时看到的就是它）；
- `PermitRootLogin`、`PasswordAuthentication`、`PubkeyAuthentication` 的最终值（解析 `sshd_config.d/` 片段 + 主文件，第一个值胜出）；
- 22 是否在监听；
- 认证日志当前用户能不能看（不能看只提示，不算失败）。

输出风格和 03/04 课一致：每行 `OK` / `WARN` / `INFO`，最后一行汇总，退出码 0/1。在本机实测的结果是 **11 项、2 项 WARN**（`PermitRootLogin yes`、`PasswordAuthentication yes`）——这两条正是第 06 课要改的，所以第 06 课可以拿「改前 2 个 WARN、改后 0 个 WARN」当加固证据。

脚本放在 `~/practice/project/scripts/`，和 `perm-audit.sh`、`account-audit.sh` 并排。第 06 课做 P01 时，先跑这三个脚本留一份「改前基线」，改完再跑一份对比。

### 十、命令速查

| 想做什么 | 命令 | 说明 |
|---|---|---|
| 生成 ed25519 密钥 | `ssh-keygen -t ed25519 -C "注释" -f ~/.ssh/名字` | `-C` 注释、`-f` 文件名 |
| 看公钥指纹 | `ssh-keygen -lf 文件.pub` | 也可一次看 `authorized_keys` 里所有钥匙 |
| 只导出公钥 | `ssh-keygen -y -f 私钥` | 私钥还在，公钥丢了时用 |
| 追加公钥 | `cat 公钥.pub >> ~/.ssh/authorized_keys` | 必须是 `>>` |
| 收紧权限 | `chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys` | 属主不对用 `sudo chown` |
| 查重复钥匙 | <code>sort ~/.ssh/authorized_keys &#124; uniq -d</code> | 无输出 = 没重复 |
| 用指定钥匙登录 | `ssh -i 私钥 -o IdentitiesOnly=yes 用户@主机 whoami` | 证明是这把钥匙生效 |
| 看客户端最终配置 | `ssh -G 别名` | 不连接 |
| 查/删 known_hosts 记录 | `ssh-keygen -F 主机` / `ssh-keygen -R 主机` | 确认原因后再删 |
| 查 sshd 语法 | `sudo sshd -t` | 无输出 = 通过 |
| 查 sshd 最终配置 | <code>sudo sshd -T &#124; grep -Ei 'passwordauth&#124;permitroot'</code> | 需要 root |
| 重启 sshd | `sudo systemctl restart ssh.service` | 改端口还要 `daemon-reload` + `restart ssh.socket` |
| 看认证日志 | `sudo journalctl -u ssh --since "10 min ago"` | 或 `sudo tail /var/log/auth.log` |

### 参考资料

- Ubuntu Server 文档 · OpenSSH server（`sshd_config.d` 覆盖规则、`sshd -t`、ed25519 建议）：https://ubuntu.com/server/docs/how-to/security/openssh-server/
- `sshd_config(5)` 手册（第一个值胜出、`StrictModes`、`PermitRootLogin`、`AuthorizedKeysCommand` 的先后）：https://man.openbsd.org/sshd_config
- `ssh_config(5)` 手册（配置优先级、`Host`、`IdentitiesOnly`、`StrictHostKeyChecking`）：https://man.openbsd.org/ssh_config
- `ssh-keygen(1)` 手册（`-t` / `-C` / `-f` / `-l` / `-F` / `-R` / `-y`）：https://man.openbsd.org/ssh-keygen
- OpenSSH 10.0 发布说明（移除 DSA、默认后量子 KEX）：https://www.openssh.org/txt/release-10.0
- OpenSSH 8.8 发布说明（RSA/SHA-1 的 `ssh-rsa` 签名默认禁用）：https://www.openssh.org/txt/release-8.8
- 本机手册：`man sshd_config`、`man ssh_config`、`man ssh-keygen`、`man sshd`（其中 `AUTHORIZED_KEYS FILE FORMAT` 一节讲公钥行格式和选项）、`man systemd.socket`
- 本机文档：`zcat /usr/share/doc/openssh-server/README.Debian.gz | sed -n '/Socket-based activation/,/Terminating/p'`（socket 激活与生成器）

## 实操任务

全部在服务器和你的 Windows PowerShell 上做。本课**不修改** `sshd_config`（那是第 06 课的事），只新增钥匙、写客户端配置、记录基线、部署检查脚本。

> [!warning] 动手前
> 先开好一个 Workbench 窗口并确认能登录。本课虽然不改 `sshd_config`，但你会动 `~/.ssh/authorized_keys`——保留一条能进的通道，出问题才有地方修。

1. 任务1：生成练习密钥、追加到 `authorized_keys`，核对两边指纹。

   在 Windows PowerShell 里生成（口令可以直接回车留空）。命令：

   ```powershell
   ssh-keygen -t ed25519 -C "practice@2026-12" -f $env:USERPROFILE\.ssh\id_ed25519_practice
   ```

   > [!warning] 先看提示符：是 `PS C:\...>` 还是 `duanzekun@iZbp...:~$`
   > 上面这条是 PowerShell 命令，只能在 Windows 上跑。粘到服务器 bash 里不会报错，但 `$env` 为空，钥匙会生成到 `:USERPROFILE.sshid_ed25519_practice` 这种相对路径里（讲义第一节有完整解释）。服务器上只需要执行下面的 `mkdir` / `cat` / `chmod`。

   生成过程的预期输出见讲义第一节（`Generating public/private…` 那一大段），不用逐行核对。生成完再查这把新钥匙的指纹。命令：

   ```powershell
   ssh-keygen -lf $env:USERPROFILE\.ssh\id_ed25519_practice.pub
   ```

   预期输出（形如）：

   ```
   256 SHA256:<新指纹> practice@2026-12 (ED25519)
   ```

   > [!note] 已经生成过就不要再跑第一条
   > 先执行 `Test-Path $env:USERPROFILE\.ssh\id_ed25519_practice`；输出 `True` 说明已经生成过，直接做第二条 `ssh-keygen -lf`，不要重跑生成命令——它会提示 `Overwrite (y/n)?`，选 `y` 会换掉私钥、服务器上的旧公钥立刻作废。

   在服务器上建目录。命令（成功时没有输出）：

   ```bash
   mkdir -p ~/practice/05
   ```

   回到 PowerShell 传公钥。命令：

   ```powershell
   scp $env:USERPROFILE\.ssh\id_ed25519_practice.pub duanzekun@8.154.20.146:~/practice/05/
   ```

   预期输出（一行进度条；速度和时间会不同）：

   ```
   id_ed25519_practice.pub                    100%   99     1.5KB/s   00:00
   ```

   在服务器上追加公钥并收紧权限。命令（`cat` 和两条 `chmod` 成功时都没有输出）：

   ```bash
   cat ~/practice/05/id_ed25519_practice.pub >> ~/.ssh/authorized_keys
   chmod 700 ~/.ssh
   chmod 600 ~/.ssh/authorized_keys
   ```

   查钥匙数量。命令：

   ```bash
   ssh-keygen -lf ~/.ssh/authorized_keys
   ```

   预期输出（两行：旧钥匙 + `practice@2026-12`）：

   ```
   256 SHA256:<旧钥匙的指纹> Hyang8696@gmail.com (ED25519)
   256 SHA256:<新钥匙的指纹> practice@2026-12 (ED25519)
   ```

   查权限。命令：

   ```bash
   stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys
   ```

   预期输出（`700` 对应 `~/.ssh`，`600` 对应 `authorized_keys`）：

   ```
   700 duanzekun:root
   600 duanzekun:root
   ```

   查有没有重复追加。命令：

   ```bash
   sort ~/.ssh/authorized_keys | uniq -d
   ```

   预期输出：没有输出。

   然后用**只带新钥匙**的方式登录一次，确认是它自己生效。命令：

   ```powershell
   ssh -i $env:USERPROFILE\.ssh\id_ed25519_practice -o IdentitiesOnly=yes duanzekun@8.154.20.146 whoami
   ```

   预期输出（只有一行，不提示密码）：

   ```
   duanzekun
   ```

   最后把两边的指纹写成证据文件（在 PowerShell 里一次收集完，不用手抄）。命令（这段脚本执行时不会在屏幕上打印内容，文件生成成功即可；最后一条 `scp` 会显示进度条）：

   ```powershell
   $out = "$env:USERPROFILE\key-fingerprint.txt"
   "# 本机：ssh-keygen -lf id_ed25519_practice.pub" | Out-File -Encoding ascii $out
   ssh-keygen -lf $env:USERPROFILE\.ssh\id_ed25519_practice.pub | Out-File -Append -Encoding ascii $out
   "# 服务器：ssh-keygen -lf ~/.ssh/authorized_keys" | Out-File -Append -Encoding ascii $out
   ssh duanzekun@8.154.20.146 "ssh-keygen -lf ~/.ssh/authorized_keys" | Out-File -Append -Encoding ascii $out
   scp $out duanzekun@8.154.20.146:~/practice/05/key-fingerprint.txt
   ```

   验收标准：`~/.ssh` 为 `700`、`authorized_keys` 为 `600` 且属主是 `duanzekun`；`authorized_keys` 里至少两把 `ssh-ed25519`，其中一把注释是 `practice@2026-12`；`key-fingerprint.txt` 里出现的每个 `SHA256:` 指纹都能在 `ssh-keygen -lf ~/.ssh/authorized_keys` 的输出里找到；`ssh -i … whoami` 输出 `duanzekun`。

2. 任务2：写 Windows 的 `~/.ssh/config` 别名，用 `ssh -G` 验证并保存证据。

   建文件（不存在就新建）：

   ```powershell
   notepad $env:USERPROFILE\.ssh\config
   ```

   保存后先自查。命令：

   ```powershell
   Test-Path $env:USERPROFILE\.ssh\config
   ```

   预期输出：`True`。

   > [!warning] 文件还没建好时先别跑 `ssh -G`
   > `False` 说明没保存成功，或者记事本存成了 `config.txt`。这时 `ssh -G ops` 不会报错，但打印的是内置默认值：`hostname ops`，`identityfile` 是一串 `id_rsa` / `id_ecdsa`…，看起来像「配置没生效」。

   写进去的内容（这是文件内容，不是命令；注意缩进用 4 个空格，不要用全角空格）：

   ```
   Host ops
       HostName 8.154.20.146
       User duanzekun
       IdentityFile ~/.ssh/id_ed25519_practice
       IdentitiesOnly yes
   ```

   先验证配置。命令：

   ```powershell
   ssh -G ops | Select-String '^(hostname|user|identityfile|identitiesonly) '
   ```

   预期输出（四行；顺序以你的机器为准）：

   ```
   user duanzekun
   hostname 8.154.20.146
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

   > [!warning] 提示符变成 `>>`，或报「找不到接受实际参数」
   > 说明预期输出被一起粘进了同一条命令（行尾的反引号是 PowerShell 的续行符，会把下一行接进来）。按 `Ctrl+C` 取消，回到普通提示符，只粘「命令」块里的内容。完整解释见讲义第五节的警告框。

   保存证据（在 PowerShell 里）：

   ```powershell
   $out = "$env:USERPROFILE\ssh-client.txt"
   ssh -G ops | Select-String '^(hostname|user|identityfile|identitiesonly) ' | ForEach-Object { $_.Line } | Out-File -Encoding ascii $out
   "# ssh ops whoami" | Out-File -Append -Encoding ascii $out
   ssh ops whoami | Out-File -Append -Encoding ascii $out
   scp $out duanzekun@8.154.20.146:~/practice/05/ssh-client.txt
   ```

   验收标准：`ssh ops whoami` 直接输出 `duanzekun`，不提示密码；`ssh -G ops` 里 `hostname` 是服务器 IP、`user` 是 `duanzekun`、`identityfile` 指向 `id_ed25519_practice`、`identitiesonly` 是 `yes`；`~/practice/05/ssh-client.txt` 里有这四行加 `whoami` 的结果。

3. 任务3：记录 SSHD 基线（当前值与风险），为第 06 课留「改前」证据。

   先读现状。命令（四条，按顺序执行）：

   ```bash
   grep -nE '^[[:space:]]*(Port|ListenAddress|PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|KbdInteractiveAuthentication|AuthorizedKeysCommand)' /etc/ssh/sshd_config
   ls -l /etc/ssh/sshd_config.d/ 2>/dev/null
   ss -tln | grep ':22 '
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
   ```

   预期输出（按上面四条命令的顺序逐条对照，行号和具体内容以你的机器为准）：

   1. `grep`：四行左右，能看到 `PermitRootLogin yes`、`PasswordAuthentication yes`、`KbdInteractiveAuthentication no`、`AuthorizedKeysCommand … ecs_config_instance_connect`。
   2. `ls`：目录为空时只有一行 `total 0`；有片段文件时会列出文件名。
   3. `ss`：两行，分别包含 `0.0.0.0:22` 和 `[::]:22`。
   4. `ssh-keygen -lf`：一行，形如 `256 SHA256:<主机密钥指纹> root@<主机名> (ED25519)`。

   然后写记录。**值后面不要跟文字**，说明单独写成 `#` 开头的行。下面这一整段是**一条创建文件的命令**：从 `cat >` 开始、到 `EOF` 结束；中间 `Port=`、`PermitRootLogin=` 这些是**写进文件的内容**，不是要在终端里逐条执行的命令：

   ```bash
   cat > ~/practice/05/sshd-baseline.txt <<'EOF'
   # SSHD 基线：第 06 课改之前的状态
   Port=22
   PermitRootLogin=yes
   PasswordAuthentication=yes
   PubkeyAuthentication=yes
   HostKeyFingerprint=<把 ssh-keygen -lf 输出里的 SHA256:... 抄到这里>
   # 风险：<用你自己的话写一两句，至少十来个字>
   EOF
   ```

   把 `<…>` 两处换掉再执行（`HostKeyFingerprint` 必须是上面 `ssh-keygen -lf` 打出来的那串）。写完 `cat ~/practice/05/sshd-baseline.txt` 检查一遍。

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

   预期输出（第三条命令的打印结果，指纹、行号、告警项以你的机器为准）：

   ```
   == SSH 登录面基线检查：2026-12-10 11:00:00 ==
   主机：iZbp128c7gtbt4q4v14htmZ   执行用户：duanzekun   系统：Linux

   INFO 执行身份               duanzekun (uid 1001)，家目录 /home/duanzekun
   OK   家目录权限            /home/duanzekun 750（组/其他人不可写）
   OK   ~/.ssh 权限              700 duanzekun:root（标准值）
   OK   authorized_keys 权限     600 duanzekun:root（标准值）
   OK   authorized_keys 属主     duanzekun:root（本人或 root，sshd 接受）
   OK   授权公钥数量         2 把：ssh-ed25519×2
   OK   公钥类型               没有 ssh-rsa 类型的老钥匙
   OK   主机密钥指纹         SHA256:qCPToeP4efLG1qchCfidh5lRQE+JqZ2UiGDbXnN/lDo (ED25519)
   WARN PermitRootLogin            yes：root 可以用密码直接登录，暴力破解的目标
   WARN PasswordAuthentication     yes：允许密码登录，可被暴力破解；改 no 之前先确认密钥能登录
   OK   PubkeyAuthentication       yes（密钥登录开启）
   OK   22 端口监听            0.0.0.0:22 [::]:22
   INFO 认证日志               当前用户看不到 sshd 日志；需要 adm/systemd-journal 组或 sudo 才能查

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

## 排障与扩展附录

> [!warning]- 常见踩坑与历史排错记录（点击展开）
> **误把 Windows PowerShell 命令粘到服务器终端**
> 它是 PowerShell 语法：`$env:USERPROFILE` 是 PowerShell 的环境变量写法（`env` = environment，环境变量），由 PowerShell 展开成 `C:\Users\duanzekun`。Linux 的 bash（或 sh）里通常没有 `env` 这个变量，`$env` 会展开成空串，反斜杠又被 shell 当成转义符吃掉，`-f` 实际收到的是相对路径 `:USERPROFILE.sshid_ed25519_practice`——`ssh-keygen` 会在**当前目录**（一般是 `/home/duanzekun`）新建一对名字很怪的钥匙，而不是写进 `~/.ssh/`。
> 它不会碰 `~/.ssh/authorized_keys`，也不会改 `sshd_config`，所以不影响登录。它的注释同样是 `practice@2026-12`，和 Windows 那把同名，区分要看指纹、不要看注释。但如果生成时直接回车，这把私钥没有口令、又留在服务器家目录里，属于要清理的卫生问题。确认这两个文件确实是误生成的之后，再执行清理命令（删除不可逆，**只在服务器上跑，不要在 Windows 上跑**）：
> ```bash
> ls -l ~/:USERPROFILE*
> rm ~/:USERPROFILE.sshid_ed25519_practice ~/:USERPROFILE.sshid_ed25519_practice.pub
> ```
>
> **`ssh-keygen` 只跑一次：文件已存在时会问 `Overwrite (y/n)?`**
> 如果 `C:\Users\duanzekun\.ssh\id_ed25519_practice` 已经在了（比如同一天里按讲义重跑一次），它不会静默跳过，而是先问：
> ```
> C:\Users\duanzekun\.ssh\id_ed25519_practice already exists.
> Overwrite (y/n)?
> ```
> 这里必须回答 `n`。回答 `y` 会用新私钥覆盖旧的，而服务器 `authorized_keys` 里还是旧公钥——两把对不上，下一次登录就是 `Permission denied`，旧私钥也找不回来。
> 生成前先查一次，`True` 就跳过生成、直接拿现有这把继续第 2 段：
> ```powershell
> Test-Path $env:USERPROFILE\.ssh\id_ed25519_practice
> ```

## 我的总结
%% 学之前先在每个读前问题下写一句「我的猜测」。学完合上讲义，自己写 5 行左右。写完按 Ctrl+Shift+S →「总结写好了」。 %%

## AI 反馈

## 测验记录
