---
type: 章节
lesson: "19"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "19"
concepts:
  - "[[学习/linux运维/概念/DNS 分层解析与连通性排查]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/TLS 混合加密与 IP SAN 自签证书]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：掌握 Linux DNS 解析顺序（`/etc/nsswitch.conf` → `/etc/hosts` → DNS）、`dig/nslookup/nc/curl -v/mtr` 四层到应用层排查组合，并彻底破除云网络两大排障错觉

> [!info] 本课在项目中的位置
> 里程碑 M4「Web 上线」（第 18～23 课）连通性排障课！学会精准定位“域名解析失败”“端口连不上”“中间链路丢包假象”，为上线 8443 HTTPS 站点备齐探针工具箱。

## 完成标准
- [ ] 能用 `/etc/nsswitch.conf`、`dig @223.5.5.5`、`nslookup` 定位域名解析问题
- [ ] 能用 `nc -zv -w 3` 测四层端口、用 `curl -v` 看完整 HTTP/TLS 握手头，并能讲破“云主机 `ping` 不通≠端口不通”和“`mtr` 中间跳丢包假象”
- [ ] 完成 `~/practice/19/` 实操与自动验收

## 读前问题
1. 你在 `/etc/hosts` 里加了一行 `127.0.0.1 demo.local`，同时公网 DNS 里也有一条 `demo.local` 的记录。Linux 默认听谁的？哪个配置文件决定了先后顺序？
   - 我的猜测：
2. 同事反馈“我 `ping` 你的阿里云服务器 100% 丢包，是不是服务器断网死机了？”你能仅凭 `ping` 不通就断定 8443 网站打不开吗？应该换什么命令测？
   - 我的猜测：
3. 跑 `mtr` 路由追踪时，发现第 4 跳骨干网节点丢包率高达 `65%`，但第 5 跳一直到最后一跳目标服务器丢包率都是 `0.0%`。网络到底有没有故障？
   - 我的猜测：

## 讲义

### 一、DNS 解析顺序与 `dig / nslookup`

**生活类比**：找一个朋友的电话号码，先翻自己手机通讯录（`/etc/hosts`），翻不到再打 114 查号台（上游 DNS 服务器）。决定“先翻通讯录还是先打 114”的规则写在 **`/etc/nsswitch.conf`** 的 `hosts:` 行里（通常 `files` 在 `dns` 前面，所以 **`/etc/hosts` 优先于 DNS**）。

**主角命令一：`dig`（Domain Information Groper）与 `nslookup`**
- `dig @223.5.5.5 example.com +short`：跳过本机缓存直接问阿里公共 DNS `223.5.5.5`，瞬间分清是“公网域名解析挂了”还是“本机 `/etc/resolv.conf` DNS 配错了”。

---

### 二、云网络两大经典排障错觉与 `nc / curl -v / mtr`

1. **错觉 1：`ping` 不通 = 业务端口不通！**
   - `ping` 走的是三层 **ICMP** 协议；而 SSH/HTTP/HTTPS 走的是四层 **TCP** 协议。阿里云安全组默认常禁 ICMP，导致 `ping` 100% 丢包但 TCP 端口完全畅通！**测端口一律用 `nc -zv -w 3 <IP> <端口>`**（`-z` 只握手不发数据，`-v` 显示详情，`-w 3` 3 秒超时）或 `curl -v`。
2. **错觉 2：`mtr` 中间跳丢包 60% = 链路故障！**
   - 运营商骨干路由器会把“回复 ICMP 超时报文”设为极低优先级并限速；**只要最后一跳目标 IP 丢包率为 `0.0%` 且延迟稳定，中间跳的丢包纯粹是假丢包**，真实业务转发毫无异常！

> [!question]- ⏸ 停一下自测：执行 `curl -sv http://127.0.0.1:8080/ >/dev/null` 时，`>` 开头的行和 `<` 开头的行分别代表什么方向的数据？（先想再展开）
> `*` 是连接/TLS 握手状态，`>` 是客户端发出去的 HTTP 请求头，`<` 是服务端返回回来的 HTTP 响应状态码与响应头。

---

## 实操任务

> [!warning] 本课安全边界
> 全程**只读探测**，不修改 `/etc/hosts` 与 `/etc/resolv.conf`。

1. **任务 1：验证 DNS 顺序、四层端口探测与 HTTP 详细握手**
   - 创建 `~/practice/19`；
   - 运行 `grep '^hosts:' /etc/nsswitch.conf > ~/practice/19/nsswitch.out`；
   - 运行 `dig @223.5.5.5 aliyun.com +short > ~/practice/19/dig.out`（若无外网则写明原因）；
   - 运行 `nc -zv -w 3 127.0.0.1 8080 > ~/practice/19/nc-8080.out 2>&1`（注意 `nc -v` 输出在 `stderr`，必加 `2>&1`！）；
   - 运行 `curl -sI http://127.0.0.1:8080/ > ~/practice/19/curl-8080.out`；
   - 写入两错觉总结 `~/practice/19/dns-net-notes.txt`（格式 `键=值`）：
     ```text
     HostsBeforeDns=yes
     PingFailMeansPortDown=no
     TcpPortProbeCmd=nc -zv -w 3
     MtrMidHopLossIsFake=yes
     ```
   - 验收标准：4 份 `.out` 非空且 `dns-net-notes.txt` 4 项判断完全正确。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手、卡住后再展开）
> ```bash
> mkdir -p ~/practice/19
> grep '^hosts:' /etc/nsswitch.conf > ~/practice/19/nsswitch.out
> dig @223.5.5.5 aliyun.com +short > ~/practice/19/dig.out
> nc -zv -w 3 127.0.0.1 8080 > ~/practice/19/nc-8080.out 2>&1
> curl -sI http://127.0.0.1:8080/ > ~/practice/19/curl-8080.out
> cat > ~/practice/19/dns-net-notes.txt <<'EOF'
> HostsBeforeDns=yes
> PingFailMeansPortDown=no
> TcpPortProbeCmd=nc -zv -w 3
> MtrMidHopLossIsFake=yes
> EOF
> cat ~/practice/19/nc-8080.out ~/practice/19/dns-net-notes.txt
> ```

### 自动验收
![[学习/linux运维/实操/19-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- 排障四层递增顺序速查
> `本机网卡 IP/路由 (ip addr/route)` → `本机端口 (ss -tlnp)` → `四层端口连通 (nc -zv)` → `域名解析 (dig @223.5.5.5)` → `应用层响应头 (curl -v)`。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
