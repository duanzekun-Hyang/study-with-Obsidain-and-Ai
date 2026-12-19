---
type: 章节
lesson: "25"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "25"
concepts:
  - "[[学习/linux运维/概念/Docker Compose 多容器编排与健康检查]]"
  - "[[学习/linux运维/概念/Docker 容器隔离本质与镜像分层]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：编写规范分层非 `root` `Dockerfile`（依赖前置复用缓存，严禁在容器启动 `command` 里运行时 `pip install`），掌握 Docker Compose 插件版（本机实测 `v5.5.0`，无需顶层 `version:`）、`.env` 密钥分离与 `depends_on + healthcheck` 就绪编排

> [!info] 本课在项目中的位置
> 里程碑 M5「容器化」（第 24～28 课）编排核心课！本课先按 V1 骨架（规范 `Dockerfile` + `compose.yaml` + `.env`）打通构建缓存与健康依赖，为第 28 课 P03 三层上线打下 100% 工业级底座。

## 完成标准
- [ ] 能讲清 `Dockerfile` 为什么必须先 `COPY requirements.txt` 再 `RUN pip install` 最后 `COPY app.py`，以及 `USER nobody` 的安全意义
- [ ] 能讲清为什么不能只写 `depends_on: [db]` 而必须配 `healthcheck` + `condition: service_healthy`，以及为何容器间直连写服务名 `db` 而非容器 IP
- [ ] 完成 `~/practice/25/` 分层镜像构建、`docker compose config --quiet` 与健康检查验收

## 读前问题
1. 为什么在 `compose.yaml` 的 `command:` 里写 `pip install pymysql && python3 app.py` 是严重反模式？正确的 `Dockerfile` 分层顺序应该怎么排？
   - 我的猜测：
2. 你在 `compose.yaml` 里给 `web` 配了 `depends_on: [db]`，结果每次 `docker compose up -d` 时 `web` 还是报 `Connection refused` 崩溃。进程启动了，为什么数据库还连不上？
   - 我的猜测：
3. `docker compose down` 和 `docker compose down -v` 只差了一个 `-v`，在生产升级数据库容器时，多敲一个 `-v` 会酿成什么惨案？
   - 我的猜测：

## 讲义

### 一、规范分层非 `root` `Dockerfile` 与 Compose 健康就绪编排

1. **`Dockerfile` 缓存链铁律**：Docker 镜像每一行指令冻结成一层只读快照；**某一层文件一旦变化，它后面的所有层缓存全部失效重跑！** 依赖清单 `requirements.txt` 几个月不改，业务代码 `app.py` 天天改——先 `COPY requirements.txt .` → `RUN pip install --no-cache-dir ...` → 最后 `COPY app.py .` → `USER nobody` 降权运行，改代码重构建只需 0.5 秒复用缓存，容器启动 0 秒离线直跑！
2. **Compose 现代规范与健康就绪**：
   - 本机 Docker Compose 插件版（`docker compose`，实测 `v5.5.0`）沿用现代 v2 规范，顶层**无需写过时的 `version:` 字段**；
   - 敏感密码放 600 权限的 `.env` 文件（写入 `.gitignore` 绝不进 Git）；
   - **`depends_on` + `healthcheck`**：进程创建 ≠ InnoDB 初始化完成接客，必须配 `condition: service_healthy` 等数据库健康探针通过后再拉 `web`；
   - **容器间通信用服务名 `db:3306`**：自定义桥接网自带内嵌 DNS，容器重建后 IP 会漂移，绝不能硬编码容器 IP！
   - **生死红线**：`docker compose down` 保留命名数据卷；**`docker compose down -v` 会把命名数据卷连根删库**，生产严禁随手敲 `-v`！

> [!question]- ⏸ 停一下自测：在 `Dockerfile` 里安装依赖时加上 `--no-cache-dir`（如 `pip install --no-cache-dir -r requirements.txt`）有什么工程好处？（先想再展开）
> 不把 `pip` 下载的 `.whl` 缓存包留在只读镜像层里，直接给镜像瘦身几十 MB，加快拉取和部署速度。

---

## 实操任务

> [!warning] 本课安全边界
> 练习项目建在 `~/practice/25/`，不占用宿主机 `80/8080/3306/9000` 端口；验收完可执行 `docker compose down` 释放内存。

1. **任务 1：编写 6 行规范分层非 `root` `Dockerfile` 与带 `healthcheck` 的 `compose.yaml`**
   - 创建 `~/practice/25/backend`，编写 `requirements.txt`（空或含注释即可，或写 `pymysql>=1.1.0`）、极简 `app.py`（监听 8000 返回 `ok`）与标准 6 行 `Dockerfile`（含 `COPY requirements.txt .`、`RUN pip install --no-cache-dir ...`、`COPY app.py .`、`USER nobody`）；
   - 编写 600 权限的 `~/practice/25/.env` 与 `~/practice/25/compose.yaml`（`build: ./backend`，配置 `healthcheck`、`ports: ["127.0.0.1:9125:8000"]`，绝不绑 `0.0.0.0`）；
   - 运行 `cd ~/practice/25 && docker compose config --quiet && docker compose up -d --build`，等待变为 `(healthy)` 后把 `docker compose ps` 保存到 `~/practice/25/compose-ps.out`，验证 `curl -fsS http://127.0.0.1:9125/ > ~/practice/25/curl-25.out`，随后 `docker compose down` 干净释放内存。
   - 验收标准：`Dockerfile` 含 `USER nobody` 且依赖前置、`.env` 权限 `600`、`compose.yaml` 含 `healthcheck` 与 `127.0.0.1:9125:8000`、`curl-25.out` 含 `ok`。

> [!example]- 🔑 标准答案与逐行解析（建议先自己编写、卡住后再展开）
> ```bash
> mkdir -p ~/practice/25/backend
> printf 'pymysql>=1.1.0\n' > ~/practice/25/backend/requirements.txt
> cat > ~/practice/25/backend/app.py <<'EOF'
> from http.server import BaseHTTPRequestHandler, HTTPServer
> class H(BaseHTTPRequestHandler):
>     def do_GET(self):
>         self.send_response(200); self.end_headers(); self.wfile.write(b"compose_v1_ok\n")
> HTTPServer(("0.0.0.0", 8000), H).serve_forever()
> EOF
>
> cat > ~/practice/25/backend/Dockerfile <<'EOF'
> FROM python:3.12-slim
> WORKDIR /app
> COPY requirements.txt .
> RUN pip install --no-cache-dir -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt
> COPY app.py .
> USER nobody
> CMD ["python3", "app.py"]
> EOF
>
> printf 'APP_ENV=lab25\n' > ~/practice/25/.env
> chmod 600 ~/practice/25/.env
>
> cat > ~/practice/25/compose.yaml <<'EOF'
> services:
>   web:
>     build: ./backend
>     container_name: lab25-web
>     env_file: .env
>     ports:
>       - "127.0.0.1:9125:8000"
>     healthcheck:
>       test: ["CMD", "python3", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/')"]
>       interval: 5s
>       timeout: 3s
>       retries: 5
>     deploy:
>       resources:
>         limits:
>           memory: 128M
> EOF
>
> cd ~/practice/25
> docker compose config --quiet && docker compose up -d --build
> sleep 8
> docker compose ps | tee ~/practice/25/compose-ps.out
> curl -fsS http://127.0.0.1:9125/ | tee ~/practice/25/curl-25.out
> docker compose down
> ```

### 自动验收
![[学习/linux运维/实操/25-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- `Dockerfile` 高频指令辨析
> `COPY`（纯本地拷贝，优先）vs `ADD`（会自动解压/拉 URL，语义不透明）；`ARG`（仅构建期有效）vs `ENV`（运行期环境变量）。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
