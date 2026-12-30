---
type: 补讲
mode: skill
status: 待补讲
---
来源：[[学习/linux运维/章节/09-软件包与软件源]]；本次仅补教学材料，不改原成绩和进度。
# 补讲：apt 与 dpkg 的分工、命令归属反查与生产升级边界

> 适用：第 09 课「软件包与软件源」。前置：已学 `apt update`、`apt-cache policy`、`dpkg -S`、`dpkg -L`、`dpkg-query`。本讲只补三个缺口，不重复已有任务。

**本讲目标**

- 说清 `apt` 与 `dpkg` 的分工，解释安装、卸载、清理的机制与安全边界。
- 能从命令名定位实际文件路径，再用 `dpkg -S` 反查归属包；用 `apt-cache policy` 判断版本与仓库来源。
- 解释 `apt update` 与 `apt upgrade` 的本质区别，说明每天自动执行 `apt upgrade -y` 的具体风险与替代思路。

> [!warning] 本补讲的执行边界
> 共享练习机沿用第 09 课的只读边界：不要执行 `apt update`、`apt install`、`apt remove`、`apt purge`、`apt autoremove`、`apt clean`、`apt upgrade` 或 `apt full-upgrade`。下文这些命令用于讲清机制与边界；需要动手验证时，在独立测试机或已授权环境先做快照，再执行。`apt --simulate`（`-s`，模拟）只预演，不改变已安装软件。

## 讲义

### 一、两层分工：`apt` 负责“找”，`dpkg` 负责“拆”和“记账”

**直觉图景**：把服务器想成一间正在添置设备的车间。`apt` 是采购总管：先去仓库取目录（软件源索引），按依赖清单配齐零件，验货（GPG 数字签名），再把箱子交给拆箱工。`dpkg` 是拆箱工兼台账管理员：只拆手头已有的 `.deb`，把文件放到 `/usr/bin`、`/etc`，并在本地台账 `/var/lib/dpkg/` 里记下“这个包装了哪些文件”。拆箱工不上网，也不懂仓库里还有什么。

> [!multi-column]
>
> > [!note] apt（Advanced Package Tool，高级包管理工具）
> > 面向软件源仓库：刷新索引、计算依赖、下载、验签，最后调用 `dpkg` 安装。
> > 会联网。`apt update` 只动索引；`apt install`、`apt upgrade` 才动已安装软件。
>
> > [!note] dpkg（Debian Package，Debian 包工具）
> > 面向本地 `.deb` 和本地包数据库 `/var/lib/dpkg/`。
> > 不联网，也不解决依赖；依赖不满足时会报错，并可能留下未配置状态。
> > 因为掌握文件清单，所以 `dpkg -S`、`dpkg -L` 能回答文件归属。

为什么需要两层？Linux 软件共享大量动态库，手工下载和配依赖很容易陷入“依赖地狱”，也难以统一验证来源。分层后，“去哪找、找哪些”交给 `apt`，“装到哪、装了什么”交给 `dpkg`：

1. **`apt update`**：按 `/etc/apt/sources.list.d/` 中的源配置访问仓库，下载包索引和签名信息，写入 `/var/lib/apt/lists/`。它不安装、不升级软件，但会联网并写本地索引。
2. **`apt install <包名>`**：读索引 → 计算依赖 → 下载 `.deb` 到 `/var/cache/apt/archives/` → 验签 → 调用 `dpkg` 解包并配置 → `dpkg` 更新本地数据库。
3. **`dpkg -i ./x.deb`**：跳过 `apt`，直接拆本地包；缺依赖会报错，留下“已解包、未配置”的半安装状态，通常要用 `apt --fix-broken install`（`--fix-broken` = 修复损坏的依赖关系，常写作 `-f`）来处理，但后者可能增删其他包。

安装、卸载、清理也遵循同一条因果链：

- **安装**：`apt install <包名>`（`install` = 安装）。这是可能改变系统的命令：除目标包外，它还可能为依赖新装包、升级已有包，甚至提示移除冲突包。确认前必须读它列出的新增、升级、移除清单；若出现关键服务或基础库，先停下。
- **卸载**：`apt remove <包名>`（`remove` = 移除）删除程序文件，但保留 `/etc` 下的配置文件；`apt purge <包名>`（`purge` = 清除）连配置文件一起删除。两者都可能连带移除依赖它的包，必须看清单。`purge` 也不等于删除 `/var/lib` 或业务目录里的数据。
- **清理依赖**：`apt autoremove`（`auto` + `remove`，自动移除）删除“当初作为依赖自动安装、现在已无人需要”的包。它只看依赖关系，不懂业务习惯，执行前要读清单。
- **清理下载缓存**：`apt clean`（`clean` = 清空）清空 `/var/cache/apt/archives` 里的 `.deb` 缓存；`apt autoclean`（`autoclean`）只清过期缓存。这一步不卸载已安装软件，只是以后重装或回滚时可能要重新下载。

> [!warning] 卸载与清理的安全边界
> 远程服务器上不要卸载 `openssh-server`、`sudo`、`systemd`、`libc6` 等基础包，可能直接失去登录能力或让系统不可用。任何真实变更先用 `apt --simulate <子命令> <包名>`（`-s`、`--simulate` 均表示模拟）预演，确认清单里没有意料之外的包；再做快照或备份、选择维护窗口并准备回滚。`apt clean` 虽不卸载软件，也属于写缓存操作，不在共享练习机执行。

在练习服务器的普通用户 shell 中做只读预演（不改系统）：

```bash
apt --simulate remove nginx
```

它会列出预计移除的包清单，但不真正执行。

> [!question]- ⏸ 停一下自测：`dpkg -i ./demo.deb` 缺依赖时报错，并停在未配置状态；而 `apt install ./demo.deb` 在仓库能提供依赖时，能把依赖一起装上。为什么会有这种差别？生产机为什么不宜随手用 `dpkg -i`？
> 核对：`dpkg` 只拆本地包并登记，不读仓库也不解依赖；`apt` 先读软件源索引、计算并下载依赖，再把每个 `.deb` 交给 `dpkg` 安装。`dpkg -i` 留下的半安装状态通常要用 `apt --fix-broken install` 来处理，而该命令可能增删包，因此生产机应先确认包来源可信，并按变更流程在授权环境使用。

### 二、从“任意命令”到归属包：先定位路径，再查 `dpkg -S`

**直觉图景**：`dpkg -S` 像拿着“文件路径”去台账里翻“这件物品属于哪个箱子”。它不认 `PATH`，也不认别名；只给命令名 `ss`，相当于只说“我要找那把螺丝刀”，台账管理员得先知道它放在哪个柜子、叫什么绝对路径。

反查分三步：

1. **看 shell 会执行什么**：在 Bash 中用 `type -a <名字>`（`-a` = all，列出别名、函数、内建命令和 `PATH` 中的所有匹配）；要面向脚本的路径结果，用 `command -v <名字>`（`-v` 让 shell 打印定位结果，而不是执行命令）。`command` 是 shell 内建命令；`which` 是外部命令，在不同系统或别名环境下行为可能不一致，脚本里优先用 `command -v`。
2. **跟随符号链接**：若定位结果是符号链接（例如 `alternatives` 机制在不同实现间切换命令），用 `readlink -f <路径>`（`-f` = follow，递归跟随符号链接）查看最终指向的真实文件。链接本身和最终目标可能属于不同包，两个路径都值得核对。
3. **查本地包数据库**：`dpkg -S <绝对路径>`（`-S` = search）输出 `<包名>: <路径>`。它只读本地已安装包的文件清单，所以已安装的二进制或脚本能查；查不到通常意味着：文件来自源码编译或手工复制、命令当前未安装，或者你给的并不是包记录里的路径。

执行位置：练习服务器普通用户 shell，只读查询。

```bash
command -v ss
```

预期输出（示例；这是打印结果，不要复制执行）：

```text
/usr/bin/ss
```

执行位置：练习服务器普通用户 shell，只读查询。

```bash
dpkg -S /usr/bin/ss
```

预期输出（示例；这是打印结果，不要复制执行）：

```text
iproute2: /usr/bin/ss
```

`apt-cache policy <包名>` 解决另一个问题：同名包可能来自不同仓库、版本也不同。`apt-cache` 用于查询 APT 本地缓存，`policy` 显示版本策略与来源。它只读本地索引，不联网、不改系统，因此能回答“apt 现在认为该装哪个版本、来自哪个仓库”，但不能证明镜像此刻实时提供什么。

执行位置：练习服务器普通用户 shell，只读查询。

```bash
apt-cache policy nginx
```

预期输出（示例；这是打印结果，不要复制执行；你机器上的版本号与仓库地址以实际输出为准）：

```text
nginx:
  Installed: 1.28.3-1ubuntu1
  Candidate: 1.28.3-1ubuntu1
  Version table:
 *** 1.28.3-1ubuntu1 500
        500 http://mirrors.cloud.aliyuncs.com/ubuntu resolute/main amd64 Packages
```

读法：

- `Installed`：当前已安装版本；`(none)` 表示未安装。
- `Candidate`：按当前索引与策略，`apt install` 或 `apt upgrade` 会选中的版本；`(none)` 表示没有可用候选。
- `Version table`：各个可用版本；`***` 标记已安装版本；数字 `500` 是优先级（常见默认值，数字越大越优先；更细的 pin 规则属于查手册级）；仓库行依次给出仓库地址、发行版通道、组件、架构和 `Packages` 索引文件。

还要分清三种情况：

- **已安装的外部命令**：`type -a` 或 `command -v` 得到路径，必要时 `readlink -f` 跟随符号链接，再 `dpkg -S`。
- **shell 内建、别名或函数**：`type -a` 会显示它不是文件路径（例如内建命令），通常没有对应安装包；`dpkg -S` 不适用。
- **命令尚未安装**：本地 `dpkg` 数据库没有记录。若要找仓库中哪个包提供该文件，可用 `apt-file search <绝对路径>`（`apt-file` = 在仓库的 Contents 文件清单索引中按文件反查包）。它依赖 `apt-file` 工具、已生成或更新的 Contents 索引，以及仓库提供相关元数据；这些都不是默认就绪的，本次不自动安装或刷新。若文件来自源码编译或手工复制，仓库索引也未必能回答。

> [!question]- ⏸ 停一下自测：你要反查 `nginx` 命令属于哪个包。为什么不能只拿命令名当文件路径？请写出从命令名到包名的只读步骤，并说明命令是 shell 内建或未安装时分别会怎样。
> 核对：`dpkg -S` 查的是已安装包记录中的文件路径，不查 `PATH`、别名或仓库。先 `type -a nginx` 看所有同名项，再 `command -v nginx` 得到 shell 实际执行的路径（如 `/usr/sbin/nginx`）；若是符号链接，用 `readlink -f` 跟随到真实目标，然后 `dpkg -S /usr/sbin/nginx`。内建命令或别名通常没有对应包文件，`dpkg -S` 不适用；未安装则本地无记录，只能在 `apt-file` 与 Contents 索引可用时用 `apt-file search /usr/sbin/nginx` 查仓库归属。

### 三、`apt update` 与 `apt upgrade`：一个动“目录”，一个动“机器”

**直觉图景**：`apt update` 是去仓库门口换一份最新的商品目录；`apt upgrade` 是按这份目录，把车间里已有的设备逐个换成新版本。换目录不会自动换设备，但目录更新后再执行升级，就会选到新版本；而升级也不只是“改目录”，它会下载、安装，还可能触发服务重启。

> [!multi-column]
>
> > [!note] apt update
> > - 拉取并写入软件源索引与签名，位于 `/var/lib/apt/lists/`。
> > - 不修改任何已安装软件，但会联网并写本地索引。
> > - 会提示“有多少包可升级”，但不会替你升级。
>
> > [!note] apt upgrade
> > - 按当前本地索引，升级已安装且可升级的包。
> > - 下载 `.deb` 并交给 `dpkg` 安装；可能因依赖新装包，包的维护脚本也可能重启服务。
> > - 不会移除已安装包；需要改动依赖结构才能升级的包会保留旧版（`kept back`）。`apt full-upgrade`（完整升级）才可能为了完成升级而移除或替换包。

因此，“`apt update` 不下载软件包”只对“不下载 `.deb`”成立：它仍会下载索引和签名。两条命令的先后也重要：不先 `update`，`upgrade` 用的就是旧索引；只 `update` 不 `upgrade`，只是知道有更新，机器没变。

**`-y` 改变了什么**：`apt upgrade` 正常情况下会列出将升级的包、将新装的包、被保留的包等清单，并询问 `Do you want to continue? [Y/n]`。`-y` / `--yes` 自动回答 yes，跳过的是“人看清单、评估业务影响、决定是否现在升级”的环节。它不是 `--force-yes`，不会关闭 GPG 签名校验，也不是无人值守升级方案。配置文件冲突、服务重启、内核或共享库更新后的生效问题，不会因为加了 `-y` 而消失。

把它放进每天 root 的 cron，风险具体在：

1. **没有变更评审**：你不知道当天会升级哪些包，是否会动到 `nginx`、`openssh-server`、`systemd`、内核或基础库；`-y` 直接跳过了确认环节。
2. **业务中断**：升级包的维护脚本可能重启服务；新版本配置或依赖不兼容时，业务可能起不来。生产升级需要维护窗口、变更通知、摘流量或灰度，而不是每天 03:00 无计划地升级。
3. **缺少回滚与验证**：磁盘满、网络断、仓库故障、依赖冲突都可能让升级停在中途；没有快照、备份和回滚方案，凌晨出问题无人发现。升级后还要验证服务；内核或共享库更新往往需要重启相关服务或系统才真正生效。不重启则补丁未生效，自动重启又可能造成中断。
4. **多日变更堆积，难以定位**：每天自动执行，几天后出问题很难判断是哪一次升级引入的；日志还可能已经轮转。
5. **锁与无人值守环境**：cron 的 `PATH`、权限、日志环境与交互 shell 不同，失败可能无人知道；它和人工 `apt` 或其他定时任务并发时会争抢 dpkg/apt 锁，导致任务失败或互相卡住。

合理方向不是“给它加 `-y`”，而是：在维护窗口先 `apt update`，用 `apt list --upgradable`（`list` = 列出，“可升级的”）和 `apt --simulate upgrade`（`-s` = 模拟，只预演不安装）看清变更，做快照或备份，再人工确认升级。需要自动安全更新时，使用 `unattended-upgrades`（`unattended` = 无人值守）限定接收安全源更新，配置白名单或排除项、日志或邮件告警、维护窗口和重启策略，并在测试环境先验证。共享练习机只做只读查看，不实际升级。

执行位置：练习服务器普通用户 shell，只读查看当前索引中的可升级项。

```bash
apt list --upgradable
```

执行位置：练习服务器普通用户 shell，只读模拟升级会执行哪些操作。

```bash
apt --simulate upgrade
```

这两条命令都基于当前本地索引；索引过旧时结果可能滞后。刷新索引的 `apt update` 会联网并写索引，不在共享练习机执行。

> [!question]- ⏸ 停一下自测：生产机每天 03:00 由 root 的 cron 执行 `apt upgrade -y`。这里的 `-y` 究竟跳过了什么？请结合这条定时任务说明至少两个生产风险，并写出更合理的自动更新方向。
> 核对：`-y`（`--yes`）自动回答 apt 的继续确认，跳过的是人工审阅“将升级或新装哪些包、是否涉及关键服务、内核或基础库”的环节；它不会关闭签名校验。风险包括：包维护脚本重启服务导致业务中断、配置或依赖不兼容、无维护窗口与快照回滚、多日变更叠加难定位、内核或库升级后未重启导致补丁未生效、cron 与人工 apt 争锁或失败无人发现。自动更新应改用 `unattended-upgrades` 限定安全源，配置白名单、维护窗口、快照、日志告警和重启策略，而不是裸 `apt upgrade -y`。

### 不计分自测

> [!question]- ⏸ 停一下自测：不改动已安装软件的前提下，怎样确认 `ss` 命令来自哪个包、`nginx` 的候选版本来自哪个仓库？再说出每日 cron 跑 `apt upgrade -y` 不能替代受控升级的一个核心理由。
> 核对：先 `command -v ss` 得到 `/usr/bin/ss`（若是符号链接再用 `readlink -f` 跟随），再 `dpkg -S /usr/bin/ss` 得到归属包 `iproute2`；`apt-cache policy nginx` 查看 `Installed`、`Candidate` 与 `Version table` 中的仓库行，但它读的是本地索引，不能证明镜像实时状态。受控升级需要维护窗口、变更评审、快照回滚和升级后验证；`-y` 跳过人工确认，丢掉了“先看清单再决定”的环节，因此不能靠每日 cron 裸跑替代。

## 附录：速查、边界与参考

> [!note]- 按需展开：apt/dpkg 速查与版本边界
> - **`apt` 与 `apt-get`**：`apt` 面向交互，输出格式可能随版本变化；脚本里更常用 `apt-get` 和 `dpkg-query` 的稳定格式。这不是说 `apt` 不能手动使用，而是自动化要选择更稳定的接口。
> - **`apt upgrade` 与 `apt full-upgrade`**：前者不移除已安装包，不能升级的包会保留旧版；后者（旧称 `apt-get dist-upgrade`）为了完成升级可能移除或替换包，风险更高，必须单独评估。
> - **`apt remove` 与 `apt purge`**：`remove` 保留 `/etc` 下的配置文件，`purge` 连配置一起删除；两者都可能连带移除依赖它的包，而且 `purge` 不等于删除业务数据。
> - **`apt clean` 与 `apt autoclean`**：`clean` 清空 `/var/cache/apt/archives` 里的 `.deb` 缓存，`autoclean` 只清过期缓存；它们都不卸载软件。
> - **`dpkg -i`**：本地拆包，不解析依赖；`apt install ./x.deb` 在依赖可从已配置仓库满足时会处理依赖，但仍应先确认包来源可信。
> - **`dpkg -S` 查不到**：它只查已安装包的文件清单；路径来自源码编译、手工复制或未安装包时查不到。仓库文件归属可用 `apt-file search`，但依赖 `apt-file` 工具与 Contents 索引，不是所有第三方仓库都提供，本次不自动安装或刷新。注意大小写：`dpkg -S` 是 search，`dpkg -L` 是 listfiles。
> - **锁冲突**：同一时间只应有一个 apt/dpkg 写操作；并发会争抢 `/var/lib/dpkg/lock-frontend`、`/var/lib/apt/lists/lock` 等锁。不要用删除锁文件的方式“解决”，先确认是否有进程仍在运行。
> - **版本边界**：本补讲以当前练习机 Ubuntu 26.04（APT 3.1）为基准；`apt upgrade` 和 `-y` 对配置冲突等细节会随 APT/dpkg 版本和包维护脚本变化。执行前可用 `apt --version`、`man apt-get`、`man dpkg` 核对本机行为。
> - **参考**：[apt(8)](https://manpages.debian.org/bookworm/apt/apt.8.en.html)、[apt-get(8)](https://manpages.debian.org/bookworm/apt/apt-get.8.en.html)、[dpkg(1)](https://manpages.debian.org/bookworm/dpkg/dpkg.1.en.html)、[apt-file(1)](https://manpages.debian.org/bookworm/apt-file/apt-file.1.en.html)、[unattended-upgrade(8)](https://manpages.debian.org/bookworm/unattended-upgrades/unattended-upgrade.8.en.html)；Ubuntu 服务器文档：[Package management](https://ubuntu.com/server/docs/package-management)。
## 完成与后续
读完并完成自测后，按 Ctrl+Shift+S →「确认补讲完成」。确认后才从当天安排 3 天后的逐目标独立检验。
