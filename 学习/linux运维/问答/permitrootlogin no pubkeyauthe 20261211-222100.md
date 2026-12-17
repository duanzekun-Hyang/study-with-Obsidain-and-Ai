---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/06-综合实战P01服务器基线加固|06-综合实战P01服务器基线加固]]"
created: 2026-12-11 22:21
reviewed: true
project: "linux运维"
unit: "06"
concepts:
  - "[[学习/linux运维/概念/SSH 安全加固与保旧会话]]"
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
---
## 原文
> permitrootlogin no
> pubkeyauthentication yes
> passwordauthentication no
> kbdinteractiveauthentication no

## 问题
为什么我在电脑上完成了这些之后，新开了一个会话框，以duanzekun的身份ssh登录，输入 su root 命令，通过输入密码切换为了 root

## Gemini (AGY) 的回答
这是**完全正常的现象**，因为 `sshd` 配置管的是**远程大门**，而 `su root` 是进门之后的**本地切换身份**，两者的管辖范围完全不同。

### 核心原因：两道不同的门

可以把服务器想象成一栋办公楼：

- **`sshd` 配置（`PermitRootLogin no` / `PasswordAuthentication no`）= 大楼正门门禁**
  - 它只管**通过网络连入 22 端口**这一步。
  - `PermitRootLogin no`（禁止 root 登录）拦的是从外部直接执行 `ssh root@服务器IP`。
  - `PasswordAuthentication no`（禁止密码认证）拦的是通过 SSH 输密码进门——你必须刷私钥（`PubkeyAuthentication yes`）才能进来。
- **`su root`（Switch User，切换用户）= 进楼之后的内部换证**
  - 当你用 `duanzekun` + 密钥通过了 SSH 大门后，你**已经在服务器本地的 shell 里了**。
  - 此时运行 `su root`，校验的是 Linux 本地 `/etc/shadow` 里保存的 `root` 密码（由本地认证模块 PAM 处理），整个过程**不再经过 `sshd`**，所以 `sshd` 的规则管不到它。

```text
外部电脑 ──[SSH 22端口：受 sshd_config 限制]──▶ 进入服务器（duanzekun）
                                                    │
                                    [本地 su root：查 /etc/shadow，不受 sshd 限制]
                                                    ▼
                                               切换为 root
```

### 这算不算加固没生效？

**算生效了，而且这就是 P01 基线加固想要的效果：**

1. **公网攻击面已经封死**：外部扫描器既不能直接 `ssh root@IP` 爆破，也不能用密码暴力猜解 `duanzekun`。拿不到你的私钥，攻击者连大门都进不来，自然也接触不到里面的 `su root`。
2. **如果真的想禁用 `su root` 输密码**：那属于「本地账号密码管理」的范畴（例如锁定 `/etc/shadow` 里 `root` 的密码），而不是 `sshd` 的职责。Ubuntu 本地原生安装默认就是锁定 root 密码的，阿里云等云服务器镜像有时会给 root 设密码（方便控制台救援登录），因此你还能 `su root` 成功。

> [!tip] 运维习惯提示
> 实际生产环境里，进服务器后通常推荐用 `sudo` 临时提权（记审计日志、可按命令精细授权，见 [[学习/linux运维/章节/04-用户组与sudo]]），而不是 `su root` 切到永久 root 环境操作。当前练习阶段**不需要**去锁 root 密码，保持现状即可。
