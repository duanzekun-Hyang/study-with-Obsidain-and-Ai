---
type: 章节
lesson: "22"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "22"
concepts:
  - "[[学习/linux运维/概念/防火墙 ufw 与云安全组双层放行]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/Docker 容器隔离本质与镜像分层]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
  - "[[学习/linux运维/概念/P02 HTTPS 反向代理上线闭环]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：区分阿里云安全组与本机 `ufw`（底层 `nftables`）双道防线，彻底吃透 **Docker `-p` 经 `PREROUTING(DNAT) → FORWARD` 绕过 UFW `INPUT` 链的内核真相**，并用 `tcpdump` 一锤定音区分安全组拦还是本机防火墙拦

> [!info] 本课在项目中的位置
> 里程碑 M4「Web 上线」（第 18～23 课）防火墙与抓包定责课！本机实测 `ufw` 处于 `active` 开启状态；弄懂这一课，既能防止在服务器上改规则锁死 SSH，又能彻底堵死模块五容器端口绕过防火墙裸奔公网的安全大洞。

## 完成标准
- [ ] 能画出/讲清数据包进网卡后的 Netfilter 双叉路径（宿主机进程走 `INPUT` 受 UFW 管，Docker `-p` 走 `PREROUTING→FORWARD` 绕过 `INPUT`）及 `127.0.0.1` 绑定防线
- [ ] 能用 `sudo tcpdump -i any -nn port 8443` 的三种抓包现象（0 包 / 有 SYN 无回包 / 有 SYN 回 RST）1 分钟精准定责
- [ ] 完成 `~/practice/22/` 只读核查（**不改变现有 UFW 规则**）并通过自动验收

## 读前问题
1. 你在服务器上确认 `sudo ufw status` 是 `active` 且默认拒绝入站（没有放行 9000 端口），随后随手跑了一条 `docker run -d -p 9000:9000 nginx:alpine`。为什么外部公网居然能直接连上 `9000` 端口？怎么一行改写彻底堵死？
   - 我的猜测：
2. 本机 `curl https://127.0.0.1:8443/` 返回 200，`ss -tlnp` 确认监听在 `0.0.0.0:8443`，但外网连不上。你跑 `sudo tcpdump -i any -nn port 8443` 同时从外网访问：① 如果一个包都抓不到是谁拦了？② 如果抓到了外网发来的 `Flags [S]` 但没有任何回包又是谁拦了？
   - 我的猜测：

## 讲义

### 一、双道防线与 Netfilter 双叉路径（Docker 绕过 UFW 真相）

**生活类比**：阿里云安全组是小区大门口的保安（**第 1 道门**，拦在流量进云服务器网卡之前）；本机 `ufw`（底层是内核 Netfilter / `nftables`）是你家防盗门（**第 2 道门**，守在内核 `INPUT` 链上）。
但 Docker 端口映射 `-p 9000:9000` 干了一件暗度陈仓的事：数据包刚进网卡、还没走到你家防盗门（`INPUT`）之前，Docker 就在玄关 **`PREROUTING` 链做了 DNAT 目标地址转换**，把包裹改写地址发往容器虚拟网卡，于是内核直接把它拐进了 **`FORWARD`（转发）链**放行——**连 `INPUT`（UFW）的门都没路过！**

```text
[公网客户端] --> [第1道门: 阿里云安全组] --> [宿主机网卡 PREROUTING (DNAT)]
                                                    |
                      +-----------------------------+-----------------------------+
                      v                                                           v
   [通道 A: 宿主机 Nginx 8443]                                   [通道 B: Docker -p 9000:9000 陷阱!]
   走 INPUT 链 -> 受 UFW 严格审查！                              DNAT 改址转进 FORWARD 链 -> 完全绕过 UFW!

★ 唯一稳妥防线：容器端口一律强绑 127.0.0.1:9000:9000（或仅走自定义内网不写 ports），对外只由宿主机 Nginx 统一收敛入口！
```

---

### 二、`tcpdump` 网卡抓包一锤定音判责法则

**主角命令一：`tcpdump`（网卡级抓包器）**
- 黄金参数：`sudo tcpdump -i any -nn -c 20 port 8443`（`-i any` 监听全网卡，`-nn` 纯数字 IP/端口不反解防卡顿，`-c 20` 抓满 20 包自动退出）。
- **三种抓包结果秒判锅在谁**：
  1. **0 个包** ➔ 包根本没到达云主机网卡，**100% 卡在阿里云安全组入方向或外网链路**！
  2. **抓到入站 `[S]`（SYN），无 `[S.]` 回包** ➔ 包进了网卡，**100% 被本机防火墙（`ufw`/`nftables`）静默丢弃**！
  3. **抓到 `[S]` 且本机秒回 `[R.]`（RST）** ➔ 防火墙放行了，但**服务没在 `0.0.0.0:8443` 监听**（挂了或错绑了 `127.0.0.1`）。

> [!question]- ⏸ 停一下自测：一台新云主机还没启用 `ufw`，如果你准备敲 `sudo ufw enable`，在这之前**绝对不能漏掉哪一条命令**，否则敲完瞬间就会把自己锁在 SSH 门外？（先想再展开）
> 必须先执行 **`sudo ufw allow 22/tcp`**（或防爆破的 `sudo ufw limit 22/tcp`），并且保持当前已登录 SSH 会话 A 不断开，另开会话 B 验证能登录再退出！

---

## 实操任务

> [!warning] 本课安全边界
> 本课仅做**只读核查与本地回环抓包演练**，**绝不执行 `ufw reset`、`ufw disable` 或改动现有 UFW 放行规则**！

1. **任务 1：只读盘点本机 UFW 状态并演练回环抓包**
   - 创建 `~/practice/22`；
   - 运行 `sudo ufw status verbose > ~/practice/22/ufw-status.txt`；
   - 测试本机 8081 回环抓包（后台抓 4 个包同时 `curl` 一次，5 秒内自动退出）：
     `sudo tcpdump -i lo -nn -c 4 port 8081 > ~/practice/22/tcpdump-lo.out 2>&1 & sleep 1; curl -fsS http://127.0.0.1:8081/healthz >/dev/null; wait`；
   - 填写核心机制核查表 `~/practice/22/fw-notes.txt`（严格 `键=值`）：
     ```text
     UfwChain=INPUT
     DockerBypassChain=PREROUTING->FORWARD
     SafeDockerBind=127.0.0.1:9000:9000
     ZeroPacketMeans=阿里云安全组或上游网络拦截
     SynNoReplyMeans=本机UFW或nftables防火墙拦截
     ```
   - 验收标准：`ufw-status.txt`（含 `Status: active`）、`tcpdump-lo.out`（含 `8081`）与 `fw-notes.txt` 5 项全部准确。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手、卡住后再展开）
> ```bash
> mkdir -p ~/practice/22
> sudo ufw status verbose | tee ~/practice/22/ufw-status.txt
> sudo tcpdump -i lo -nn -c 4 port 8081 > ~/practice/22/tcpdump-lo.out 2>&1 &
> sleep 1
> curl -fsS http://127.0.0.1:8081/healthz >/dev/null
> wait
> cat ~/practice/22/tcpdump-lo.out
>
> cat > ~/practice/22/fw-notes.txt <<'EOF'
> UfwChain=INPUT
> DockerBypassChain=PREROUTING->FORWARD
> SafeDockerBind=127.0.0.1:9000:9000
> ZeroPacketMeans=阿里云安全组或上游网络拦截
> SynNoReplyMeans=本机UFW或nftables防火墙拦截
> EOF
> ```

### 自动验收
![[学习/linux运维/实操/22-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- 为什么不要用 `"iptables": false` 来解决 Docker 绕过 UFW？
> 暴力关闭 Docker 的 iptables 规则会导致容器失去 SNAT/MASQUERADE 源地址转换能力，所有容器都无法访问外网拉包或调外部接口；把内部容器强绑 `127.0.0.1` 才是零副作用的业界标准做法。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
