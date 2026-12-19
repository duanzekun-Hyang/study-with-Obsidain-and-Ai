---
type: 章节
lesson: "23"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "23"
concepts:
  - "[[学习/linux运维/概念/P02 HTTPS 反向代理上线闭环]]"
  - "[[学习/linux运维/概念/TLS 混合加密与 IP SAN 自签证书]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/Nginx location 优先级与 proxy_pass 斜杠]]"
  - "[[学习/linux运维/概念/FHS 目录结构]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/严格模式与退出码聚合]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：综合实战 P02（M4 收官）——将第 20 课的 `p02-http.conf` 演进为 **V3 生产终版 `p02-https.conf`**：实现 `8081 HTTP → 8443 HTTPS` `301` 永久跳转、挂载第 21 课 IP SAN 证书与 `http2 on;`（Nginx `1.28.3` 新语法），用 `curl --cacert` 完成真信任全链路验收且确保 `80/8080/3306` 零受影响

> [!info] 本课在项目中的位置
> 里程碑 M4「Web 上线」（第 18～23 课）收官综合实战 P02！直接对应简历**项目一「Nginx + HTTPS + 301 重定向统一安全网关」**，证据归档到 [[学习/linux运维/项目/里程碑/M4-Web上线]]。

## 完成标准
- [ ] `8081` 返回 `301 Moved Permanently` 且 `Location` 指向 `https://...:8443/`（用 `return 301` 而非正则 `rewrite`）
- [ ] `8443` 启用 `TLSv1.2/TLSv1.3` + `http2 on;`，不加 `--cacert` 的裸 `curl` 复现预期拒信，加 `curl --cacert /etc/nginx/ssl/p02.crt` 返回 `200`（首页与 `/healthz` 均通）
- [ ] 宿主机 `apache2(80)`、`nginx(8080/ops-lab)`、`mysql(3306)` 纹丝不动，通过自动验收

## 读前问题
1. 把 HTTP 8081 跳转到 HTTPS 8443 时，为什么推荐使用 `return 301 https://$host:8443$request_uri;` 而不是老式正则 `rewrite ^(.*)$ https://... permanent;`？
   - 我的猜测：
2. 本机 Nginx 是 `1.28.3`（Ubuntu 26.04），开启 HTTP/2 应该写成 `listen 8443 ssl; http2 on;`。如果以后你到一家公司维护老版 Nginx（`< 1.25.1`，如 Ubuntu 22.04），`nginx -t` 报 `unknown directive "http2"` 怎么改？
   - 我的猜测：

## 讲义

### 一、从 V2（HTTP 8081）演进到 V3（HTTPS 8443 + 301 重定向）的 3 个关键升级

1. **虚拟主机 1（`8081` 入口专职跳转）**：把第 20 课的 `8081` 改为极简 3 行 `server { listen 8081; server_name _; return 301 https://$host:8443$request_uri; }`，彻底消灭明文访问。
2. **虚拟主机 2（`8443` 统一 HTTPS 网关）**：
   - `listen 8443 ssl;` + 独立一行 `http2 on;`（Nginx `1.25.1+` 新规范，替代已废弃的 `listen 8443 ssl http2;`）；
   - 仅开放现代安全协议 `ssl_protocols TLSv1.2 TLSv1.3;`；
   - 透传 `X-Forwarded-Proto $scheme;` 让后端应用知道外部走的是 HTTPS；
   - 独立访问/错误日志 `/var/log/nginx/p02_access.log` 与 `/var/log/nginx/p02_error.log`，方便后续排障。
3. **正反双验证**：先故意用裸 `curl -sI https://127.0.0.1:8443/` 确认客户端拒绝不信任证书，再用 **`curl --cacert /etc/nginx/ssl/p02.crt`** 证明在指定信任根证书后，IP SAN 与 TLS 握手 100% 通过！

> [!question]- ⏸ 停一下自测：如果你把第 20 课的 `/etc/nginx/sites-enabled/p02-http.conf` 和本课的 `p02-https.conf` 同时留在 `sites-enabled/` 里（两个文件都写 `listen 8081;`），`nginx -t` 会报什么警告？正确替换动作是什么？（先想再展开）
> 会报 `conflicting server name "_" on 0.0.0.0:8081, ignored` 端口冲突警告！正确做法是先删掉旧软链接 `sudo rm -f /etc/nginx/sites-enabled/p02-http.conf`，再启用 `p02-https.conf` 并跑 `sudo nginx -t && sudo systemctl reload nginx`。

---

## 实操任务

> [!warning] 本课安全边界
> - 先确保第 14 课 `demo-app.service` 正在监听 `127.0.0.1:9000`，且第 21 课 `/etc/nginx/ssl/p02.crt` 与 `p02.key` 已就绪；
> - 绝不改动 `sites-enabled/ops-lab`（8080）与 `apache2`（80）。如需公网浏览器测试 8443，才去阿里云安全组和本机 `ufw` 放行 `8443/tcp`。

1. **任务 1：上线 V3 生产终版 `/etc/nginx/sites-available/p02-https.conf` 并完成全链路验证**
   - 创建 `~/practice/23`；
   - 移除第 20 课旧软链接 `/etc/nginx/sites-enabled/p02-http.conf`（防 `8081` 冲突）；
   - 写入 `/etc/nginx/sites-available/p02-https.conf` 并软链到 `sites-enabled/`，执行 `sudo nginx -t && sudo systemctl reload nginx`；
   - 保存 3 份验收证据到 `~/practice/23/`：
     1. `curl -sI http://127.0.0.1:8081/ | grep -iE 'HTTP/|Location:' > ~/practice/23/redirect-301.out`
     2. `curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/ > ~/practice/23/https-root.out`
     3. `curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/healthz > ~/practice/23/https-healthz.out`
   - 验收标准：`8443` 与 `8081` 均在监听、`redirect-301.out` 含 `301` 与 `https://`、`https-root.out` 含 `Demo App 9000 OK`、`https-healthz.out` 含 `gateway ok`、既有 `80/8080/3306` 均存活。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手、卡住后再展开）
> ```bash
> mkdir -p ~/practice/23
> sudo systemctl start demo-app.service
> sudo rm -f /etc/nginx/sites-enabled/p02-http.conf
>
> sudo tee /etc/nginx/sites-available/p02-https.conf >/dev/null <<'EOF'
> upstream demo_backend {
>     server 127.0.0.1:9000 weight=2 max_fails=3 fail_timeout=30s;
>     keepalive 32;
> }
>
> server {
>     listen 8081;
>     server_name _;
>     return 301 https://$host:8443$request_uri;
> }
>
> server {
>     listen 8443 ssl;
>     http2 on;
>     server_name _;
>
>     ssl_certificate     /etc/nginx/ssl/p02.crt;
>     ssl_certificate_key /etc/nginx/ssl/p02.key;
>     ssl_protocols       TLSv1.2 TLSv1.3;
>
>     access_log /var/log/nginx/p02_access.log;
>     error_log  /var/log/nginx/p02_error.log;
>
>     location / {
>         proxy_pass http://demo_backend;
>         proxy_http_version 1.1;
>         proxy_set_header Connection "";
>         proxy_set_header Host $host;
>         proxy_set_header X-Real-IP $remote_addr;
>         proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
>         proxy_set_header X-Forwarded-Proto $scheme;
>         proxy_connect_timeout 5s;
>         proxy_read_timeout 60s;
>     }
>
>     location = /healthz {
>         default_type text/plain;
>         return 200 "gateway ok\n";
>     }
> }
> EOF
>
> sudo ln -sfn /etc/nginx/sites-available/p02-https.conf /etc/nginx/sites-enabled/p02-https.conf
> sudo nginx -t && sudo systemctl reload nginx
>
> curl -sI http://127.0.0.1:8081/ | grep -iE 'HTTP/|Location:' | tee ~/practice/23/redirect-301.out
> curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/ | tee ~/practice/23/https-root.out
> curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/healthz | tee ~/practice/23/https-healthz.out
> ```

### 自动验收
![[学习/linux运维/实操/23-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- 阿里云 SLB 后端还原真实访客 IP 必考配置
> 若前面挂了阿里云负载均衡 SLB/ALB，Nginx 日志 `$remote_addr` 会变成阿里云内网 IP（`100.64.0.0/10`）；在 `http`/`server` 块加 `set_real_ip_from 100.64.0.0/10;` 与 `real_ip_header X-Forwarded-For;` 即可还原真实公网 IP。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
