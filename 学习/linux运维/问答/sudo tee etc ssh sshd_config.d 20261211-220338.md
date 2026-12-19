---
type: 提问
mode: 自由提问
source: "[[学习/linux运维/章节/06-综合实战P01服务器基线加固|06-综合实战P01服务器基线加固]]"
created: 2026-12-11 22:03
reviewed: true
project: "linux运维"
unit: "06"
concepts:
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
  - "[[学习/linux运维/概念/sshd_config 与第一匹配胜出]]"
  - "[[学习/linux运维/概念/SSH 安全加固与保旧会话]]"
---
## 原文
> sudo tee /etc/ssh/sshd_config.d/10-hardening.conf >/dev/null <<'EOF'
> # P01 SSH baseline hardening
> PermitRootLogin no
> PasswordAuthentication no
> PubkeyAuthentication yes
> KbdInteractiveAuthentication no
> EOF
> ```

## 问题
为什么这里不用cat去输入文本，而是用tee？

## Gemini (AGY) 的回答
最核心的原因是：**`>` 重定向是由当前普通用户的 shell 执行的，`sudo` 管不到它**。

### 1. 为什么 `sudo cat > ...` 会失败

如果你写成：

```bash
sudo cat > /etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
...
EOF
```

shell 执行这条命令的顺序是：
1. **当前普通用户（如 `duanzekun`）的 shell** 先解析 `>`，尝试以普通用户身份去打开并写入 `/etc/ssh/sshd_config.d/10-hardening.conf`。
2. `/etc/ssh/sshd_config.d/` 属于 `root`，普通用户没有写权限，于是还没轮到 `sudo cat` 启动，shell 就直接报错 `Permission denied`。

也就是说，`sudo` 只提权了 `cat`，并没有提权 `>`。

### 2. 为什么 `sudo tee` 可以

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf >/dev/null <<'EOF'
...
EOF
```

- `tee` 是通过**命令行参数**接收目标文件路径的，打开并写入文件的是 `tee` 进程本身。
- `sudo` 把 `tee` 提权成了 `root`，所以 `tee` 有权限直接创建和写入 `/etc/` 下的文件。
- 末尾加 `>/dev/null` 是因为 `tee` 默认会把输入内容**同时写进文件并打印到屏幕**；这里不需要再在屏幕上回显一遍，就把标准输出丢给 `/dev/null`（`/dev/null` 所有用户都可写，所以普通用户的 shell 执行 `>/dev/null` 不会报权限错）。

### 3. 如果非要用 `cat` 怎么写

必须把 `>` 包进提权后的子 shell 里，例如：

```bash
sudo bash -c "cat > /etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
...
EOF"
```

这样会多一层引号嵌套，遇到变量或特殊字符很容易转义出错；而 `sudo tee ... >/dev/null <<'EOF'` 结构更干净、不易出错，因此 Linux 运维里向需要 `root` 权限的路径写入多行配置时，通常都用 `sudo tee`。
