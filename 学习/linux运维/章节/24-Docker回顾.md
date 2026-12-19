---
type: 章节
lesson: "24"
status: 未开始
round: 1
project: "linux运维"
mode: "skill"
unit: "24"
concepts:
  - "[[学习/linux运维/概念/Docker 容器隔离本质与镜像分层]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/进程状态与 top-ps 排查]]"
  - "[[学习/linux运维/概念/Docker Compose 多容器编排与健康检查]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/sort 与 uniq 去重统计]]"
  - "[[学习/linux运维/概念/文件系统与挂载树]]"
---
所属：[[学习/linux运维/路线图]] · 本课目标：吃透容器 vs 虚拟机本质与三大 Linux 内核基石（`Namespace` / `Cgroups v2` / `OverlayFS`），亲手对比无卷容器销毁丢数据 vs `Named Volume` 持久化，以及非 root 容器安全边界

> [!info] 本课在项目中的位置
> 里程碑 M5「容器化」（第 24～28 课）开篇！先建立容器底层物理图像，再在后续 4 课用 Docker Compose 编排三层 Web+DB 应用与双库热备。建档到 [[学习/linux运维/项目/里程碑/M5-容器化]]。

## 完成标准
- [ ] 能用宿主机 `ps -ef` 证明“容器本质是共享内核的宿主机普通进程”，并说清 `Namespace / Cgroups v2 / OverlayFS (CoW)` 三大基石
- [ ] 能通过实验对比无卷容器删除后数据消失 vs `Named Volume` 跨容器持久化，并区分 `Named Volume` 与 `Bind Mount`
- [ ] 完成 `~/practice/24/` 实操并通过自动验收

## 读前问题
1. 在我们这台只有 `1.6Gi` 内存的阿里云服务器上，为什么开 3 个传统虚拟机立刻卡死，但同时跑前端、后端、数据库 3 个 Docker 容器却非常轻松？容器共享内核带来的安全边界是什么？
   - 我的猜测：
2. 没挂载数据卷时，你在容器里写了一个文件，然后删掉这个容器重跑一个同镜像的新容器，刚才那个文件还在吗？这和 `OverlayFS` 的 `lowerdir / upperdir` 有什么关系？
   - 我的猜测：

## 讲义

### 一、容器三大内核基石与非 `root` 安全红线

**生活类比**：传统虚拟机是给你单独盖一栋带独立水电煤的独栋别墅（独立 Guest OS 内核，吃 2G 内存、启动 1 分钟）；容器则是精装公寓——**所有容器共享宿主机同一套 Linux 7.0 内核**，内核只给每个进程配齐三件装备：
1. **`Namespace`（隔音眼罩）**：隔离 PID、NET、MNT、UTS、IPC、USER 六套视野——容器里以为自己是至高无上的 `PID 1`，但在宿主机 `ps -ef` 眼里它就是个普普通通的子进程！
2. **`Cgroups v2`（饮食手环）**：单一统一层级树限制 CPU/内存/IO（Ubuntu 26.04 已彻底移除 `cgroup v1`！）。
3. **`OverlayFS`（地板 + 一次性桌布）**：底层多层只读镜像（`lowerdir` 共享）+ 顶部薄薄一层专属可写层（`upperdir`，写时复制 CoW）。**删容器 = 掀掉一次性桌布，里面未挂卷的数据灰飞烟灭！**
- **安全边界**：正因共享宿主机内核，容器内默认 `root` 一旦遇内核提权漏洞存在逃逸风险，生产镜像必须配 **`USER nobody`** 非 root 运行。
- **`Named Volume` vs `Bind Mount` 选型**：数据库数据目录首选 **Named Volume**（由 Docker 统一托管权限和迁移，如 `db_data:/var/lib/mysql`）；配置文件/静态代码挂载常用 **Bind Mount**（加 `:ro` 只读，如 `./frontend/default.conf:/etc/nginx/conf.d/default.conf:ro`）。

> [!question]- ⏸ 停一下自测：如何只用 2 条命令，在宿主机上亲眼证明“容器内的 `sleep 120` 进程其实就是宿主机上的一个普通进程”？（先想再展开）
> `docker run -d --rm --name peek alpine sleep 120`，随后在宿主机直接敲 `ps -ef | grep '[s]leep 120'`，就能清晰看到该进程真实宿主机 PID！

---

## 实操任务

> [!warning] 本课安全边界
> 练习容器一律加 `--rm` 或及时清理，端口不冲突宿主机 `80/8080/3306`；若拉取 Docker Hub 镜像超时，可先核对 `/etc/docker/daemon.json` 镜像加速源。

1. **任务 1：宿主机透视容器进程 + 无卷丢数据 vs Named Volume 持久化对照**
   - 创建 `~/practice/24`；
   - 启动 `docker run -d --rm --name peek24 alpine sleep 60`，把 `ps -ef | grep '[s]leep 60'` 保存到 `~/practice/24/host-ps.out`，然后 `docker stop peek24`；
   - 无卷测试：`docker run --rm alpine sh -c 'echo lost > /test.txt'` 后重起容器验证读不到，记录 `EPHEMERAL_LOST=OK`；
   - 命名卷测试：创建 `lab24_vol`，写入 `persistent_ok` 后销毁原容器、起新容器读出并保存到 `~/practice/24/volume-test.out`，最后 `docker volume rm lab24_vol` 清理干净。
   - 验收标准：`host-ps.out` 含 `sleep 60`，`volume-test.out` 含 `EPHEMERAL_LOST=OK` 与 `persistent_ok`。

> [!example]- 🔑 标准答案与逐行解析（建议先自己动手、卡住后再展开）
> ```bash
> mkdir -p ~/practice/24
> docker run -d --rm --name peek24 alpine sleep 60
> ps -ef | grep '[s]leep 60' | tee ~/practice/24/host-ps.out
> docker stop peek24 >/dev/null
>
> docker run --rm alpine sh -c 'echo lost > /test.txt'
> (docker run --rm alpine cat /test.txt 2>/dev/null || echo "EPHEMERAL_LOST=OK") > ~/practice/24/volume-test.out
>
> docker volume create lab24_vol >/dev/null
> docker run --rm -v lab24_vol:/data alpine sh -c 'echo persistent_ok > /data/check.txt'
> docker run --rm -v lab24_vol:/data alpine cat /data/check.txt >> ~/practice/24/volume-test.out
> docker volume rm lab24_vol >/dev/null
> cat ~/practice/24/volume-test.out
> ```

### 自动验收
![[学习/linux运维/实操/24-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 排障与扩展附录

> [!note]- Docker 日志防爆盘 `/etc/docker/daemon.json`
> 默认 `json-file` 日志无大小限制，生产宿主机必配 `"log-opts": { "max-size": "50m", "max-file": "3" }` 防容器日志撑爆系统盘。

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%

## AI 反馈

## 测验记录
