---
type: 章节
lesson: "20"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "20"
concepts:
  - "[[学习/linux运维/概念/Nginx location 优先级与 proxy_pass 斜杠]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/P02 HTTPS 反向代理上线闭环]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/业务级探活与连续失败熔断]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：吃透 Nginx Master-Worker + `epoll` 零掉线重载、`location` 四级匹配优先级、**`proxy_pass` 末尾斜杠 `/` 剥离铁律**、`upstream keepalive`（HTTP/1.1）与 `404/502/504` 三态速判

> [!info] 本课在项目中的位置
> 里程碑 M4「Web 上线」（第 18～23 课）核心网关课！在不碰宿主机 `80`（Apache2）与 `8080`（既有 `ops-lab`）的前提下，按 `V1 极简反代 → V2 长连接池与 /healthz` 两步在 `8081` 端口搭起反代到 `demo-app(9000)` 的练习站点。

## 完成标准
- [ ] 能脱口说出 `location` 四级匹配顺序与 **`proxy_pass` 端口后带 `/` vs 不带 `/` 的 URI 变化**
- [ ] 能解释为什么配置 `upstream keepalive 32;` 必须同时配 `proxy_http_version 1.1;` 和 `proxy_set_header Connection "";`，以及如何 10 秒区分 `404 / 502 / 504`
- [ ] 在 `8081` 上线反代站点并通过 `nginx -t`、平滑 `reload` 与自动验收（`80/8080` 纹丝不动）

## 读前问题
1. Nginx 配置了 `location /api/ { proxy_pass http://127.0.0.1:9000/; }`（注意末尾带斜杠 `/`），当用户请求 `/api/orders/1` 时，后端 `9000` 实际收到的路径是 `/api/orders/1` 还是 `/orders/1`？如果把末尾斜杠去掉呢？
   - 我的猜测：
2. 线上网页分别报 `404`、`502`、`504` 时，哪一个是“根本连不上后端”，哪一个是“连上了后端但等响应超时”，哪一个是“路径或斜杠剥离错”？
   - 我的猜测：
3. 为什么每次改完 Nginx 配置都要求先跑 `sudo nginx -t`，再用 `sudo systemctl reload nginx` 而不是 `restart`？
   - 我的猜测：

## 讲义

### 一、Nginx 高并发架构、`location` 四级优先级与 `proxy_pass` 斜杠铁律

**生活类比**：反向代理 Nginx 像公司大厅的总机前台——外部访客只管找前台（`8081/8443`），前台按路径把人精准领进对应的内部办公室（`127.0.0.1:9000`）。它用 `1 个 Master + N 个 Worker` 配合内核 **`epoll`** 事件驱动，几 MB 内存就能扛上万并发；执行 **`reload`**（发 `SIGHUP`）时，Master 拉起新 Worker 接新请求，老 Worker 发完存量连接再优雅退出，用户零掉线！

1. **`location` 四级裁决顺序（面试必刷）**：
   - ① **`=` 精确匹配**（命中即停）
   - ② **扫描前缀找最长项，若带 `^~` 则即停**（阻断正则）
   - ③ **按配置文件书写顺序测正则 `~` / `~*`**（首次命中即停）
   - ④ **回退使用第 ② 步暂存的最长普通前缀**
2. **`proxy_pass` 末尾斜杠铁律（实战翻车率第一！）**：假设命中 `location /api/`，请求 `/api/orders/1`：

| `proxy_pass` 写法 | 端口后有路径吗？ | 后端实际收到路径 |
| :--- | :--- | :--- |
| `proxy_pass http://127.0.0.1:9000;` | **无**（端口后直接分号） | `/api/orders/1`（原样透传） |
| `proxy_pass http://127.0.0.1:9000/;` | **有 `/`** | `/orders/1`（剥离 `/api/` 前缀！） |
| `proxy_pass http://127.0.0.1:9000/v1/;` | **有 `/v1/`** | `/v1/orders/1`（替换前缀） |

3. **`upstream keepalive` 黄金配对**：Nginx 反代上游默认走 HTTP/1.0 短连接，高并发会造海量 `TIME_WAIT`！在 `upstream` 写了 `keepalive 32;` 后，**必须在 `location` 内同步写 `proxy_http_version 1.1;` 和 `proxy_set_header Connection "";`** 才能真正复用长连接！
4. **`404 / 502 / 504` 三态速判**：
   - **`404`**：路径或 `proxy_pass` 斜杠写错；
   - **`502 Bad Gateway`**：连不上后端（后端挂了/端口没监听，立刻查 `ss -tlnp` + `error.log`）；
   - **`504 Gateway Timeout`**：连上了但后端慢查询/死锁超过了 `proxy_read_timeout`（绝不能无脑调大到 600s 拖死线程池！）。
5. **站点启用标准做法（`ln -sfn` 软链接）**：Debian/Ubuntu 下站点配置统一写在 `/etc/nginx/sites-available/`，启用时用 **`sudo ln -sfn <源文件绝对路径> /etc/nginx/sites-enabled/<文件名>`**（`-s` 符号软链接，`-f` 已存在时强制覆盖，`-n` 把已存在的目录软链当普通文件避免套娃）。

> [!question]- ⏸ 停一下自测：你配置了 `location = /healthz { return 200 "gateway ok\n"; }` 和 `location / { proxy_pass http://demo_backend; }`。访问 `/healthz` 时会不会被转给后端 `9000`？（先想再展开）
> 不会！`=` 是第 ① 级精确匹配，优先级最高且命中即停，由 Nginx 直接秒回 `200 gateway ok`，即使后端 `9000` 挂了，网关自身的 `/healthz` 探活依然正常。

---

## 实操任务

> [!warning] 本课安全边界
> 本机 `/etc/nginx/sites-enabled/` 下已有 `ops-lab` 监听 `127.0.0.1:8080`，`apache2` 监听 `80`；本课只新增独立配置 **`/etc/nginx/sites-available/p02-http.conf`**（监听 **`8081`**），绝不触碰 `ops-lab` 与 `apache2`！先确保第 14 课的 `demo-app.service` 正在 `127.0.0.1:9000` 运行。

1. **任务 1：按 `V1 极简反代 → V2 长连接池 + /healthz` 渐进配置 `8081` 反向代理站点**
   - 创建 `~/practice/20`；
   - 编写 `/etc/nginx/sites-available/p02-http.conf`（V2 终版包含 `upstream demo_backend` + `keepalive 32;`、`server { listen 8081; ... }`、`location /` 配 `proxy_http_version 1.1;` 与 `Connection ""`、`location = /healthz` 返回 `200 "gateway ok\n"`）；
   - 用 `sudo ln -sfn /etc/nginx/sites-available/p02-http.conf /etc/nginx/sites-enabled/p02-http.conf` 启用，执行 `sudo nginx -t && sudo systemctl reload nginx`；
   - 验证访问并留档：`curl -fsS http://127.0.0.1:8081/ > ~/practice/20/proxy-root.out` 与 `curl -fsS http://127.0.0.1:8081/healthz > ~/practice/20/proxy-healthz.out`；
   - 将 `proxy_pass` 斜杠与状态码理解写入 `~/practice/20/nginx-notes.txt`（`NoSlashUri=/api/orders/1`、`WithSlashUri=/orders/1`、`KeepaliveHttpVer=1.1`、`Code502Cause=...`、`Code504Cause=...`）。
   - 验收标准：`8081` 在监听、`proxy-root.out` 含 `Demo App 9000 OK`、`proxy-healthz.out` 含 `gateway ok`、`80` 与 `8080` 原服务未受影响、`nginx-notes.txt` 5 项准确。

> [!example]- 🔑 标准答案与逐行解析（建议先自己写配置、卡住或 `nginx -t` 报错后再展开）
> ```bash
> mkdir -p ~/practice/20
> sudo systemctl start demo-app.service
>
> sudo tee /etc/nginx/sites-available/p02-http.conf >/dev/null <<'EOF'
> upstream demo_backend {
>     server 127.0.0.1:9000 max_fails=3 fail_timeout=30s;
>     keepalive 32;
> }
>
> server {
>     listen 8081;
>     server_name _;
>
>     location / {
>         proxy_pass http://demo_backend;
>         proxy_http_version 1.1;
>         proxy_set_header Connection "";
>         proxy_set_header Host $host;
>         proxy_set_header X-Real-IP $remote_addr;
>         proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
>     }
>
>     location = /healthz {
>         default_type text/plain;
>         return 200 "gateway ok\n";
>     }
> }
> EOF
>
> sudo ln -sfn /etc/nginx/sites-available/p02-http.conf /etc/nginx/sites-enabled/p02-http.conf
> sudo nginx -t && sudo systemctl reload nginx
> curl -fsS http://127.0.0.1:8081/ | tee ~/practice/20/proxy-root.out
> curl -fsS http://127.0.0.1:8081/healthz | tee ~/practice/20/proxy-healthz.out
>
> cat > ~/practice/20/nginx-notes.txt <<'EOF'
> NoSlashUri=/api/orders/1
> WithSlashUri=/orders/1
> KeepaliveHttpVer=1.1
> Code502Cause=网关连不上后端进程或后端端口未监听
> Code504Cause=网关已连上后端但后端慢接口超时超过proxy_read_timeout
> EOF
> ```

### 自动验收
![[学习/linux运维/实操/20-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- 跨发行版 Nginx 配置路径差异
> Ubuntu/Debian 系习惯放 `/etc/nginx/sites-available/` 再软链到 `sites-enabled/`；RHEL/Rocky 系官方包默认直接放 `/etc/nginx/conf.d/*.conf`。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
