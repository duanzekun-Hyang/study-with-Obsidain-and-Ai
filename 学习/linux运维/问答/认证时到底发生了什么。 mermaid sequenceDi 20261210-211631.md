---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/05-SSH登录与密钥|05-SSH登录与密钥]]"
created: 2026-12-10 21:16
reviewed: true
project: "linux运维"
unit: "05"
concepts:
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
  - "[[学习/linux运维/概念/namei 逐级路径权限排查]]"
---
## 原文
> **认证时到底发生了什么。**
> 
> ```mermaid
> sequenceDiagram
>   participant C as 客户端（你的 Windows）
>   participant S as 服务器 sshd
>   C->>S: 1. 我想用这把公钥登录（发送公钥内容）
>   S->>S: 2. 在 authorized_keys 里找这把公钥，并检查权限
>   S->>C: 3. 发一段本次会话的挑战数据
>   C->>C: 4. 用私钥对挑战签名
>   C->>S: 5. 只发送签名结果
>   S->>S: 6. 用公钥验证签名
>   S-->>C: 7. 通过 → 建立会话；失败 → Permission denied
> ```

## 问题
我想知道其中的各个环节，当相应环节出错时，会对应哪一层问题？是传输层错误、用户认证层错误，还是哪一层的错误？

## DSH 的回答
**先给结论：这张图里的 1–6 步，全部在“用户认证层”内部，没有一步属于传输层。** 传输层（协商算法、核对主机密钥、建加密通道）在第 1 步之前就结束了；它出问题时，你根本走不到这张图。真正跨层的位置只有两处：第 1 步**之前**（TCP + 传输层），和第 7 步“通过 → 建立会话”（从用户认证层交棒给连接层）。

所以排障时更有用的问法不是“这是哪一层”，而是“**停在第几步、发生在哪一端**”。层只说明协议走到哪一段，不说明根因在哪台机器——第 2 步失败，协议位置是用户认证层，根因却在服务器的文件权限上。

### 逐步对照

| 步 | 典型失败原因 | 客户端（PowerShell）看到 | 服务端日志（bash，sudo） | 协议层 / 根因位置 |
|---|---|---|---|---|
| 1 递公钥 | 客户端根本没把钥匙递出去：`-i` 路径写错、私钥不可读或权限过宽被拒、agent 没起、`IdentitiesOnly` 把钥匙筛掉、一次递了太多钥匙 | `Permission denied (publickey)`；`-vvv` 里没有 `Offering public key` 这一行 | 一般没有记录；递太多钥匙时会看到 `Too many authentication failures` | 用户认证层 / **本机** |
| 2 查白名单 | 钥匙不在**这个用户**的 `authorized_keys`（最常见：装给了 duanzekun 却用 root 登录）、`AuthorizedKeysFile` 指错、StrictModes 判定家目录或 `~/.ssh` 或 `authorized_keys` 可被组/其他人写、属主不对 | 仍是 `Permission denied (publickey)` | `Authentication refused: bad ownership or modes for ...`、`Failed publickey for duanzekun ...` | 用户认证层 / **服务器文件** |
| 3 发挑战 | 认证没法继续：连接被安全组/防火墙掐断、fail2ban 拦截、sshd 资源不足、`MaxStartups` 限流 | `Connection closed by ...`、`Connection reset`、卡住不动 | `Connection closed by authenticating user ... [preauth]` | 协议上是用户认证层，**根因多在网络/防火墙** |
| 4 客户端签名 | 私钥有口令但要不到输入（脚本/cron）、口令输错、私钥损坏、钥匙类型客户端不认 | `Enter passphrase for key`、`Load key ... incorrect passphrase` | 看不到签名，只有 `Connection closed ... [preauth]` | 用户认证层 / **本机** |
| 5 发签名 | 签名发出去了但路上断了：网络抖动、NAT/防火墙会话超时、电脑睡眠 | `Connection reset by peer`、`Timeout, server ... not responding` | `Timeout before authentication`、`Connection closed ... [preauth]` | 协议上是用户认证层，**根因在网络** |
| 6 验签 | 私钥和 `authorized_keys` 里那把不是一对（同名注释最容易骗人，就是附录里 `Overwrite` 选 `y` 的坑）、公钥行被截断、行首选项（`from=`、`command=`）不满足 | `Permission denied (publickey)` | `Failed publickey for duanzekun from ... ssh2: ED25519 SHA256:<指纹>` | 用户认证层 / **两边钥匙** |
| 7 建会话 | 认证已过、会话起不来：登录 shell 不存在或 nologin、账号过期/被锁（PAM）、家目录不可写、scp/sftp 的 `subsystem` 没配 | `Last login` 之后立刻 `Connection to ... closed`；或 scp 报 `subsystem request failed` | `Accepted publickey for ...` 之后紧接着断开 | **连接层**（认证已通过） |

第 6 步那行日志里的指纹特别有用：它直接告诉你“客户端到底递了哪把钥匙”，拿去和 `ssh-keygen -lf` 一对，就能确定是不是新旧钥匙不匹配。

### 在第 1 步之前就失败的，才是传输层

- **TCP 层**：`Connection refused`、`Connection timed out`、`No route to host`——22 没监听、安全组没放行、机器没起来。（讲义表格把它们列在传输层那行，严格说它们停在更前面的 TCP，连 SSH 都没开始；你自己的“停一下自测”其实就是这个意思。）
- **传输层**：`Host key verification failed` / `REMOTE HOST IDENTIFICATION HAS CHANGED!`（主机密钥变了）、`Unable to negotiate ... no matching ... method found`（加密算法谈不拢）、`Protocol major versions differ`、连错端口（比如 80）时的 `kex_exchange_identification: Connection closed by remote host`。

共同点：这些错误出现时，客户端**连“我想用哪把钥匙”都还没说出口**，所以别去换钥匙。

### 为什么客户端永远只说一句 `Permission denied (publickey)`

因为 1–6 步失败时服务器**故意**不区分“查无此钥匙”“权限不对”“签名不对”。一旦区分，攻击者就能拿报错当探针，试出哪个用户名存在、哪把钥匙被信任。所以客户端那句话只能告诉你“停在认证层”，定位到具体哪一步必须看两端。

一个分水岭：`-vvv` 里出现 `Authenticated to ... using "publickey"`，说明 1–6 全过了，问题在第 7 步及之后的连接层；没出现就还在认证层。

### 两端各跑什么

客户端，Windows PowerShell（别粘到服务器上，就是附录踩坑第 1 条）：

```powershell
ssh -vvv ops
```

服务器，bash：

```bash
sudo journalctl -u ssh --since "10 min ago" | tail -n 30
namei -l ~/.ssh/authorized_keys
sudo sshd -T | grep -Ei 'pubkey|authorizedkeys'
```

第一条看服务器为什么拒；第二条逐级看权限，专治第 2 步；第三条看服务端最终生效的认证开关，排除“配置根本没生效”。

> [!note] 这张图有一处简化
> 真实协议里第 3 步不是服务器临时发一段随机数：服务器回的是 `PK_OK`（“这把公钥我认可，你来签吧”），而签名要绑定的“挑战”是 kex 阶段就定下的会话标识 `session_id`。所以第 4 步的签名天然绑定了本次会话，重放无效。这处简化不影响按步排障，但你要知道“挑战”不是现发的。
