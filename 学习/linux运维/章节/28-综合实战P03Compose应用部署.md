---
type: 章节
lesson: "28"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "28"
concepts:
  - "[[学习/linux运维/概念/P03 Compose 应用全栈部署]]"
  - "[[学习/linux运维/概念/Docker Compose 多容器编排与健康检查]]"
  - "[[学习/linux运维/概念/Docker 容器隔离本质与镜像分层]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/P02 HTTPS 反向代理上线闭环]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/sudo 与 sudoers 最小权限]]"
  - "[[学习/linux运维/概念/SHA-256 完整性指纹校验]]"
  - "[[学习/linux运维/概念/Nginx location 优先级与 proxy_pass 斜杠]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/用户组与 UID-GID]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：综合实战 P03（M5 收官 · 对齐简历项目一完整终版！）——前置释放 9000 端口，按 `V1(db+web) → V2(接入 frontend + cgroup v2 限额 + 对接宿主机 8443)` 渐进编排三层容器，贯通 **`8443(HTTPS) → p03-frontend(9001) → p03-web(9000) → p03-db(3306)`** 四跳真实查库链路并完成热备恢复闭环

> [!info] 本课在项目中的位置
> 里程碑 M5「容器化」（第 24～28 课）收官大作 P03！整合分层非 `root` `Dockerfile`、自定义网服务名 `db:3306` 通信、`127.0.0.1` 防绕过 UFW、纯 `cgroup v2` `512M/192M/64M` 限额、宿主机 `8443` 四跳全链路与 MariaDB 热备恢复，归档到 [[学习/linux运维/项目/里程碑/M5-容器化]]。

## 完成标准
- [ ] **前置互斥清场**：安全注释 `crontab` 中的 `health-check.sh` 并停止 `demo-app.service`，确认 `9000` 端口释放
- [ ] 三层容器全部 `running`（`p03-db` 为 `healthy`），`p03-db` 绝不映射宿主机 `3306`，前后端强绑 `127.0.0.1`
- [ ] `curl -fsS http://127.0.0.1:9001/api/db`（以及切换宿主机 8443 后 `curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/api/db`）返回 MariaDB 真实行记录，且热备恢复闭环通过自动验收

## 读前问题
1. 为什么在启动本课 P03 多容器之前，必须先注释第 17 课的 `crontab` 再停止 `demo-app.service`？如果只停 `demo-app.service` 不注释 `crontab`，1 分钟后会发生什么？
   - 我的猜测：
2. 在前端 Nginx 容器 `frontend/default.conf` 里写了 `location /api/ { proxy_pass http://web:9000/; }`。客户端访问 `https://127.0.0.1:8443/api/db` 时，请求依次经过哪 4 跳到达数据库？
   - 我的猜测：

## 讲义

### 一、四跳生产链路全景与 `V1 → V2` 渐进编排要点

```text
[客户端 curl --cacert]
       |  HTTPS 8443
       v
[宿主机 Nginx p02-https.conf]  (upstream -> 127.0.0.1:9001)
       |  HTTP 127.0.0.1:9001
       v
[容器 p03-frontend (nginx:alpine, 64M)]  (/ -> 静态页; /api/ -> proxy_pass http://web:9000/ 剥前缀)
       |  Docker 内网 backend_net
       v
[容器 p03-web (分层非 root Dockerfile, 192M)]  (pymysql 直连 host="db", port=3306)
       |  Docker 内网 backend_net（绝不映射宿主机 3306！）
       v
[容器 p03-db (mariadb:11-noble, 512M, Named Volume db_data)]
```

- **演进思路**：先跑通 V1（`db + web` 分层构建 + `condition: service_healthy`），再叠加 V2（接入 `frontend` + `512M/192M/64M` 限额 + 把宿主机 `8443` `upstream` 从 `9000` 平滑切到 `9001`）——每一步均可单独验证，定位问题不抓瞎！

> [!question]- ⏸ 停一下自测：完成 P03 上线后，想测试“销毁重建容器后 MariaDB 里的数据还在不在”，应该敲 `docker compose down && docker compose up -d` 还是 `docker compose down -v && docker compose up -d`？（先想再展开）
> 必须敲 **`docker compose down && docker compose up -d`（绝不加 `-v`！）**；加 `-v` 会把持久化命名卷 `db_data` 连根删除！

---

## 实操任务

> [!warning] 本课安全边界
> 1. **必须先注释 `health-check.sh` 定时任务并停掉 `demo-app.service`**，否则 1 分钟后会抢占 `9000` 端口；
> 2. `p03-db` 严禁写 `ports: ["3306:3306"]`（宿主机已有 `mysql` 占着 `3306`）；
> 3. 验收完成后如暂时不用，执行 `cd ~/practice/28 && docker compose down`（**不加 `-v`**）即可归还内存同时保住数据卷。

1. **任务 1：前置清场 + 编写分层 `Dockerfile`、前后端代码与 V2 `compose.yaml` 上线**
   - 创建 `~/practice/28/{backend,frontend,backup}`，放置 `backend/requirements.txt`、`backend/Dockerfile`（含 `USER nobody`）、`backend/app.py`（`pymysql` 连 `db:3306` 并在 `finally` 关闭连接防 `CLOSE_WAIT`）、`frontend/index.html`、`frontend/default.conf`、600 权限 `.env` 与 `compose.yaml`；
   - 执行 `cd ~/practice/28 && docker compose config --quiet && docker compose up -d --build`；
   - 验证三跳 `curl -fsS http://127.0.0.1:9001/api/db > ~/practice/28/api-9001.out`；
   - 将宿主机 `/etc/nginx/sites-available/p02-https.conf` 中的 `127.0.0.1:9000` 平滑切为 `127.0.0.1:9001`（`sudo nginx -t && sudo systemctl reload nginx`），验证四跳 `curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/api/db > ~/practice/28/api-8443.out`。

2. **任务 2：对运行中的 `p03-db` 执行热备、SHA-256 校验与隔离临时库恢复验证**
   - 导出热备到 `~/practice/28/backup/p03_appdb.sql`、验证 `sha256sum -c` 并在 `restore_test` 临时库导入查出 `p03_ok` 后删除临时库，将验收输出保存到 `~/practice/28/p03-backup-verify.out`。
   - 验收标准：`p03-db / p03-web / p03-frontend` 均已配置纯 `cgroup v2` 限额、`api-9001.out` 与 `api-8443.out` 均返回 `p03_ok`、`p03-backup-verify.out` 含 `OK` 与 `p03_ok`。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手搭积木、卡住后再展开）
> **步骤 0：前置互斥清场**：
> ```bash
> crontab -l 2>/dev/null | sed 's/^\([^#].*health-check\.sh\)/# \1/' | crontab -
> sudo systemctl stop demo-app.service 2>/dev/null || true
> ss -tln | grep ':9000\b' || echo "9000 端口已释放"
> ```
>
> **步骤 1：准备分层后端、前端与 V2 `compose.yaml`**：
> ```bash
> mkdir -p ~/practice/28/{backend,frontend,backup}
> printf 'pymysql>=1.1.0\n' > ~/practice/28/backend/requirements.txt
>
> cat > ~/practice/28/backend/Dockerfile <<'EOF'
> FROM python:3.12-slim
> WORKDIR /app
> COPY requirements.txt .
> RUN pip install --no-cache-dir -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt
> COPY app.py .
> USER nobody
> CMD ["python3", "app.py"]
> EOF
>
> cat > ~/practice/28/backend/app.py <<'EOF'
> import json, os
> from http.server import BaseHTTPRequestHandler, HTTPServer
> import pymysql
>
> def query_db():
>     conn = pymysql.connect(
>         host="db", port=3306, user="root",
>         password=os.environ["DB_ROOT_PASSWORD"],
>         database=os.environ.get("DB_NAME", "appdb"),
>         connect_timeout=3,
>     )
>     try:
>         with conn.cursor() as cur:
>             cur.execute("CREATE TABLE IF NOT EXISTS ops_check (id INT PRIMARY KEY, note VARCHAR(64))")
>             cur.execute("REPLACE INTO ops_check VALUES (1, 'p03_ok')")
>             conn.commit()
>             cur.execute("SELECT id, note FROM ops_check")
>             return [{"id": r[0], "note": r[1]} for r in cur.fetchall()]
>     finally:
>         conn.close()
>
> class Handler(BaseHTTPRequestHandler):
>     def do_GET(self):
>         try:
>             body = json.dumps({"status": "ok", "path": self.path, "rows": query_db()}).encode("utf-8")
>             self.send_response(200)
>         except Exception as exc:
>             body = json.dumps({"status": "error", "detail": str(exc)}).encode("utf-8")
>             self.send_response(500)
>         self.send_header("Content-Type", "application/json")
>         self.end_headers()
>         self.wfile.write(body)
>
> HTTPServer(("0.0.0.0", 9000), Handler).serve_forever()
> EOF
>
> printf '<h1>P03 Frontend OK</h1>\n' > ~/practice/28/frontend/index.html
> cat > ~/practice/28/frontend/default.conf <<'EOF'
> server {
>     listen 80;
>     location / { root /usr/share/nginx/html; index index.html; }
>     location /api/ { proxy_pass http://web:9000/; proxy_set_header Host $host; }
> }
> EOF
>
> printf 'DB_ROOT_PASSWORD=StrongP03Pass2026!\nDB_NAME=appdb\n' > ~/practice/28/.env
> chmod 600 ~/practice/28/.env
>
> cat > ~/practice/28/compose.yaml <<'EOF'
> services:
>   db:
>     image: mariadb:11-noble
>     container_name: p03-db
>     restart: unless-stopped
>     environment:
>       MARIADB_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
>       MARIADB_DATABASE: ${DB_NAME:-appdb}
>     volumes:
>       - db_data:/var/lib/mysql
>     networks: [backend_net]
>     healthcheck:
>       test: ["CMD", "healthcheck.sh", "--connect", "--innodb_initialized"]
>       interval: 10s
>       timeout: 5s
>       retries: 5
>       start_period: 20s
>     deploy:
>       resources:
>         limits: { memory: 512M, cpus: "0.80" }
>   web:
>     build: ./backend
>     container_name: p03-web
>     restart: unless-stopped
>     environment:
>       DB_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
>       DB_NAME: ${DB_NAME:-appdb}
>     depends_on:
>       db: { condition: service_healthy }
>     ports: ["127.0.0.1:9000:9000"]
>     networks: [backend_net]
>     deploy:
>       resources:
>         limits: { memory: 192M, cpus: "0.50" }
>   frontend:
>     image: nginx:alpine
>     container_name: p03-frontend
>     restart: unless-stopped
>     depends_on: [web]
>     volumes:
>       - ./frontend/index.html:/usr/share/nginx/html/index.html:ro
>       - ./frontend/default.conf:/etc/nginx/conf.d/default.conf:ro
>     ports: ["127.0.0.1:9001:80"]
>     networks: [backend_net]
>     deploy:
>       resources:
>         limits: { memory: 64M, cpus: "0.25" }
> networks:
>   backend_net:
> volumes:
>   db_data:
> EOF
>
> cd ~/practice/28
> docker compose config --quiet && docker compose up -d --build
> for i in {1..15}; do curl -fsS http://127.0.0.1:9001/api/db > ~/practice/28/api-9001.out && break || sleep 3; done
>
> # 切换宿主机 8443 upstream 指向 9001 贯通四跳链路
> sudo sed -i.bak 's/127\.0\.0\.1:9000/127.0.0.1:9001/' /etc/nginx/sites-available/p02-https.conf
> sudo nginx -t && sudo systemctl reload nginx
> curl --cacert /etc/nginx/ssl/p02.crt -fsS https://127.0.0.1:8443/api/db | tee ~/practice/28/api-8443.out
> ```
>
> **步骤 2：P03 数据库热备、校验与隔离临时库恢复**：
> ```bash
> cd ~/practice/28 && set -a && source ~/practice/28/.env && set +a
> docker exec p03-db mariadb-dump -uroot -p"${DB_ROOT_PASSWORD}" --single-transaction --routines --triggers "${DB_NAME}" > ~/practice/28/backup/p03_appdb.sql
> test -s ~/practice/28/backup/p03_appdb.sql && sha256sum ~/practice/28/backup/p03_appdb.sql > ~/practice/28/backup/p03_appdb.sha256
> sha256sum -c ~/practice/28/backup/p03_appdb.sha256 > ~/practice/28/p03-backup-verify.out
> docker exec -i p03-db mariadb -uroot -p"${DB_ROOT_PASSWORD}" -e "CREATE DATABASE IF NOT EXISTS restore_test;"
> docker exec -i p03-db mariadb -uroot -p"${DB_ROOT_PASSWORD}" restore_test < ~/practice/28/backup/p03_appdb.sql
> docker exec -i p03-db mariadb -uroot -p"${DB_ROOT_PASSWORD}" restore_test -e "SELECT * FROM ops_check;" >> ~/practice/28/p03-backup-verify.out
> docker exec -i p03-db mariadb -uroot -p"${DB_ROOT_PASSWORD}" -e "DROP DATABASE restore_test;"
> cat ~/practice/28/p03-backup-verify.out
> ```

### 自动验收
![[学习/linux运维/实操/28-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- 停机释放内存提醒
> 完成 P03 验收后，如准备进入模块六排障演练，可执行 `cd ~/practice/28 && docker compose down`（**切记不加 `-v`**）优雅释放 768M 内存预算。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
