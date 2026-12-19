---
type: 章节
lesson: "21"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "21"
concepts:
  - "[[学习/linux运维/概念/TLS 混合加密与 IP SAN 自签证书]]"
  - "[[学习/linux运维/概念/P02 HTTPS 反向代理上线闭环]]"
  - "[[学习/linux运维/概念/SSH 加密通道与密钥认证]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/文件权限与 chmod]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：理解 HTTPS/TLS 非对称+对称混合加密原理、现代客户端强制校验 **SAN（Subject Alternative Name）** 的边界，用 `openssl` 签发带 IP SAN 的自签证书并熟练核验有效期与 SAN 清单

> [!info] 本课在项目中的位置
> 里程碑 M4「Web 上线」（第 18～23 课）加密证书课！由于未做公网域名备案，本课为第 23 课 P02 签发合规的带本机公网 IP 与 `127.0.0.1` 的 SAN 证书（私钥严锁 `600`）。

## 完成标准
- [ ] 能讲清 TLS 握手为何必须“非对称加密协商密钥 + 对称加密传数据”，以及为什么老式只填 `CN` 的证书会被现代 `curl`/浏览器拒连
- [ ] 能用 `openssl req -x509 -nodes ... -addext "subjectAltName=..."` 签发证书，并用 `openssl x509` 查有效期与 SAN
- [ ] 完成 `~/practice/21/` 证书签发、私钥 `600` 权限与核验输出，通过自动验收

## 读前问题
1. 对称加密速度极快，非对称加密很慢但能安全身份认证。HTTPS（TLS）在真实通信时到底是用对称加密还是非对称加密？
   - 我的猜测：
2. 签发自签证书时为什么要加 `-nodes`（no DES）参数让私钥不设密码短语？如果不加，以后 `nginx reload` 会怎样？
   - 我的猜测：
3. 很多老博客签证书只写 `-subj "/CN=8.154.20.146"`，没有加 `subjectAltName`（SAN），在现代 Chrome、Go、Python 和新版 `curl` 下为什么会直接报错拒连？
   - 我的猜测：

## 讲义

### 一、TLS 混合加密与必加 IP SAN 边界

**生活类比**：两个从未见过面的人想在公开大厅传机密账本。直接把同一把钥匙大喊出来（纯对称加密）会被窃听；每次翻一页纸都用复杂保险箱锁一次（纯非对称加密）又慢得要命。于是 TLS 握手阶段先用**非对称加密 + CA 数字证书**核实对方身份并安全商量出一把一次性“对称会话密钥”，握手一结束，后续所有网页和图片全用**对称加密**全速狂飙！

- **为什么必加 SAN（RFC 5280 边界）？** 现代浏览器与客户端已正式废弃单独靠旧 `CN`（Common Name）核验主机名，强制要求访问的域名或 IP 必须登记在证书的 **`subjectAltName`（SAN，主体备用名称）** 扩展中！
- **生产换真证书思路（面试必问）**：自签证书只用于实验或纯内网；正式有域名后用 **Let's Encrypt + `certbot --nginx`**（`--nginx` 插件自动修改 Nginx 配置并注入证书与续期钩子）自动签发并靠 `systemd.timer` 到期前 30 天自动续期并 `reload nginx`，或在阿里云买/领免费 DV 证书挂在 SLB/Nginx 上。

**主角命令一：`openssl req`（签发）与 `openssl x509`（查证书内容）**
- `-x509`：直接生成自签证书；`-nodes`：私钥不加密口令（防每次 `nginx reload` 卡住等你手工输密码）；`-addext "subjectAltName=IP:8.154.20.146,IP:127.0.0.1"`：写入现代必校的 IP SAN 扩展；
- **私钥权限红线**：生成后必须立刻 `chmod 600` 锁死私钥！

> [!question]- ⏸ 停一下自测：测试自签 HTTPS 站点时，为什么推荐用 `curl --cacert /etc/nginx/ssl/p02.crt https://127.0.0.1:8443/` 而不是长期写死 `curl -k`？（先想再展开）
> `curl -k` 会彻底关闭一切证书校验（连中间人伪造的假证书都会放行）；而 `--cacert` 是显式告诉 `curl` 信任你这张自签根证书，依然会严格校验证书有效期和 IP SAN 是否匹配，是更安全的验证方式。

---

## 实操任务

> [!warning] 本课安全边界
> 证书签发到 **`/etc/nginx/ssl/p02.crt`** 与 **`/etc/nginx/ssl/p02.key`**（或先在 `~/practice/21/` 核验），**绝不把私钥文件内容贴进任何笔记或发给 AI！**

1. **任务 1：签发带 IP SAN 的自签证书并核验有效期与 SAN 扩展**
   - 建立 `~/practice/21` 与 `sudo mkdir -p /etc/nginx/ssl`；
   - 签发有效期 365 天的 RSA 2048 自签证书到 `/etc/nginx/ssl/p02.crt` 与 `/etc/nginx/ssl/p02.key`（`-addext "subjectAltName=IP:8.154.20.146,IP:127.0.0.1"`），并将私钥权限设为 `600`；
   - 运行 `openssl x509 -in /etc/nginx/ssl/p02.crt -noout -dates -ext subjectAltName > ~/practice/21/cert-info.txt`；
   - 记录私钥八进制权限：`sudo stat -c '%a' /etc/nginx/ssl/p02.key > ~/practice/21/key-perm.txt`。
   - 验收标准：`/etc/nginx/ssl/p02.crt` 存在、`cert-info.txt` 含 `notAfter` 与 `IP Address:127.0.0.1`、`key-perm.txt` 为 `600`。

> [!example]- 🔑 标准答案与逐行解析（建议先自己签发核验、报错后再展开）
> ```bash
> mkdir -p ~/practice/21
> sudo mkdir -p /etc/nginx/ssl
> PUBLIC_IP="$(curl -s --max-time 3 ifconfig.me || echo '8.154.20.146')"
> sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
>   -keyout /etc/nginx/ssl/p02.key \
>   -out /etc/nginx/ssl/p02.crt \
>   -subj "/CN=${PUBLIC_IP}" \
>   -addext "subjectAltName=IP:${PUBLIC_IP},IP:127.0.0.1"
> sudo chmod 600 /etc/nginx/ssl/p02.key
> openssl x509 -in /etc/nginx/ssl/p02.crt -noout -dates -ext subjectAltName | tee ~/practice/21/cert-info.txt
> sudo stat -c '%a' /etc/nginx/ssl/p02.key | tee ~/practice/21/key-perm.txt
> ```

### 自动验收
![[学习/linux运维/实操/21-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!warning]- 常见踩坑与排错记录
> 1. **证书签完后 `curl --cacert` 仍报 `IP address mismatch`**：说明 `-addext "subjectAltName=..."` 里漏写了你当前 `curl` 访问的那个 IP（比如漏了 `IP:127.0.0.1` 或漏了公网 IP），重新签发补齐即可。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
