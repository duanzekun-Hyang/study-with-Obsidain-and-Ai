# M4 Web 上线记录（P02）

> 里程碑 M4「Web 上线」（第 18～23 课）：四层网络排障、Nginx 反向代理、IP SAN 自签 HTTPS 8443 网关与 UFW/Docker 防火墙定责。

## 产出记录

| 课 | 日期 | 产出 | 放在哪 | 状态 |
|---|---|---|---|---|
| 18 | 2026-12-16 | 本机网卡/路由/端口与 TCP 状态基线盘点 | 服务器 `~/practice/18/` | 预生成就位（`实操/18-check.sh`） |
| 19 | 2026-12-16 | DNS 解析顺序、四层 `nc` 与 HTTP 握手探测记录 | 服务器 `~/practice/19/` | 预生成就位（`实操/19-check.sh`） |
| 20 | 2026-12-16 | 8081 HTTP 反代站点 `p02-http.conf`（V2 长连接池 + `/healthz`） | `/etc/nginx/sites-available/p02-http.conf`、`~/practice/20/` | 预生成就位（`实操/20-check.sh`） |
| 21 | 2026-12-16 | 带 IP SAN 的自签证书 `p02.crt` / `p02.key (600)` | `/etc/nginx/ssl/`、`~/practice/21/` | 预生成就位（`实操/21-check.sh`） |
| 22 | 2026-12-16 | 本机 UFW 基线、回环 `tcpdump` 抓包与 Docker 绕过 UFW 笔记 | 服务器 `~/practice/22/` | 预生成就位（`实操/22-check.sh`） |
| 23 | 2026-12-16 | M4 收官 P02：V3 终版 `p02-https.conf`（8081 `301` → 8443 HTTPS + `http2 on;`） | `/etc/nginx/sites-available/p02-https.conf`、`~/practice/23/` | 预生成就位（`实操/23-check.sh`） |
