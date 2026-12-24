---
type: 章节
lesson: "12"
status: 已测验
round: 1
project: linux运维
mode: skill
unit: "12"
concepts:
  - "[[学习/linux运维/概念/Shell Shebang 与静态语法检查]]"
  - "[[学习/linux运维/概念/Shell 变量引号与条件循环]]"
  - "[[学习/linux运维/概念/grep 文本过滤]]"
  - "[[学习/linux运维/概念/sed 流编辑器]]"
  - "[[学习/linux运维/概念/通配符与引号展开]]"
  - "[[学习/linux运维/概念/awk 字段处理]]"
  - "[[学习/linux运维/概念/严格模式与退出码聚合]]"
  - "[[学习/linux运维/概念/管道与重定向]]"
  - "[[学习/linux运维/概念/监听端口与 ss 盘点]]"
  - "[[学习/linux运维/概念/df 与 du 容量排查]]"
  - "[[学习/linux运维/概念/文件权限与 chmod]]"
  - "[[学习/linux运维/概念/Shell 巡检脚本与防折行]]"
quiz_score: 3/5
weak_count: 2
next_review: 2026-12-26
---
所属：[[学习/linux运维/路线图]] · 本课目标：掌握 `#!/usr/bin/env bash` 与 Ubuntu `dash` 差异、变量引用双引号铁律、`if [[ ]]` 条件判断与 `for` 循环，用 `bash -n` 做静态语法体检

> [!info] 本课在项目中的位置
> 里程碑 M3「自动化巡检」（第 12～17 课）开篇！从今天起，你不再靠手工敲十条命令体检，而是把重复动作写进防翻车的 Bash 脚本。本课在 `~/practice/12/` 打好变量、条件与循环底座，为第 17 课 `health-check.sh` 铺路，建档到 [[学习/linux运维/项目/里程碑/M3-自动化巡检]]。

## 完成标准
- [x] 能解释为什么 Ubuntu 上必须写 `#!/usr/bin/env bash` 而不能随便写 `#!/bin/sh`（`dash` 差异）
- [x] 能写出带变量双引号、`if [[ ]]` / `(( ))` 条件与 `for` 循环的巡检脚本，并通过 `bash -n` 校验
- [x] `~/practice/12/` 下的演练脚本与输出通过自动验收

## 读前问题
1. 我们在 `准备.md` 里探测过，Ubuntu 的 `/bin/sh` 实际指向 `/usr/bin/dash`。如果你的脚本里用了 `[[ ]]` 或 `set -o pipefail`，首行却写了 `#!/bin/sh`，运行会发生什么？
   - 我的猜测：  运行的时候会报错，因为dash不支持相应的语法
1. 运维脚本里有一个变量 `DIR="/home/duanzekun/my logs"`（路径带空格），如果不加双引号直接写 `ls $DIR`，Shell 会怎么拆它？
   - 我的猜测：会直接当做一个路径
3. 在 Bash 里比较两个整数大小（比如磁盘使用率 `85` 是否大于等于阈值 `80`），用 `[ "$usage" > 80 ]` 为什么会出大错（把 `>` 当成输出重定向甚至按字符串字典序比较）？正确写法是什么？
   - 我的猜测：不清楚

## 前置回顾
> 本课前置课为 [[学习/linux运维/章节/11-综合实战服务器体检手工版]]（`LX-PRJ-02`），同时复用 [[学习/linux运维/章节/02-文本处理grep-sed-awk]] 的管道与引号展开（`LX-103.4-01` / `LX-103.7-01`）。

## 讲义

<!-- KP: LX-105.2-01 -->
### 一、脚本本质与 Shebang 首行铁律（`#!/usr/bin/env bash`）

**生活类比**：脚本文件本身只是一张写满指令的纯文本便签；首行 `#!`（Shebang）就像便签最顶上的“指定翻译官”——告诉 Linux 内核“这张便签必须交给 `bash` 翻译官来读，不能交给精简版 `dash`”。

**为什么存在与内部因果机制**：
- **Ubuntu `/bin/sh -> dash` 陷阱**：为了加快开机速度，Ubuntu 把 `/bin/sh` 软链到了极简的 `dash`；`dash` **不支持** Bash 的 `[[ ]]`、`(( ))`、数组和 `set -o pipefail`！因此现代 Linux 运维脚本首行统一写 **`#!/usr/bin/env bash`**（通过 `env` 动态在 `PATH` 中定位 `bash`，跨 Ubuntu / Rocky / macOS 通用）。
- **主角命令一：`bash -n`（syntax check，静态语法体检）**
  - **它为什么存在**：线上脚本如果漏写了一个 `fi` 或少闭合一个引号，直接运行可能会先执行完前半段删除/修改动作才在半路崩溃！
  - **它能做什么**：`-n`（noexec）只解析语法树、**绝对不执行任何一行命令**；语法无误时**静默无输出且退出码为 `0`**，有错直接报出行号。
  - **运维里拿它干什么**：所有 Shell 脚本改完后、上线或放进 `cron` 前的强制安检动作。

命令（先生成一个临时演示脚本再验证 `bash -n` 静态语法检查，退出码为 0 且无输出即通过）：
```bash
mkdir -p ~/practice/12
printf '#!/usr/bin/env bash\necho "syntax ok"\n' > ~/practice/12/syntax-demo.sh
bash -n ~/practice/12/syntax-demo.sh
```

预期输出（这是打印结果，语法正确时**无任何输出**，属正常现象）：
```text
（无输出，执行 echo $? 返回 0）
```

> [!question]- ⏸ 停一下自测：你刚写好脚本，敲了 `chmod u+x a.sh` 并跑了 `bash -n a.sh`，屏幕一片空白什么都没打印，是不是脚本坏了没跑起来？（先想再展开）
> 不是！`bash -n` 是“只查语法不执行”的静态检查模式，屏幕无输出且 `echo $?` 为 `0` 正是语法 100% 通过的好消息；要真正运行脚本应执行 `./a.sh` 或 `bash a.sh`。

---

### 二、变量双引号、条件判断 `[[ ]] / (( ))` 与 `for` 循环

**核心避坑因果链**：
1. **变量赋值等号两边绝不能有空格**：`PORT=9000` 正确；写成 `PORT = 9000` 会让 Shell 以为你想运行一个名叫 `PORT` 的命令！
2. **变量引用一律套双引号 `"$VAR"`**：防止变量值含空格（如 `"my file.log"`）或为空时被 Shell 拆成多个参数引发语法报错或误删。
3. **两套判断各司其职**：
   - **字符串、文件与正则判断用 `[[ ... ]]`**（比老式 `[ ... ]` 更安全，不会因空变量报错）：`[[ -f "$FILE" ]]`（文件存在）、`[[ "$SVC" == "nginx" ]]`（字符串相等）；
   - **纯整数大小比较用双小括号 `(( ... ))`**（像 C/Python 一样直接写 `>=`、`>`、`==`，绝不会把 `>` 误当成文件重定向！）：`if (( usage >= 80 )); then ... fi`。
4. **`for` 循环批量巡检**：把要检查的多个服务名、目录或端口放进列表，一行代码统一处理，告别复制粘贴 10 遍重复命令。

命令（最小可运行条件 + 循环示范）：
```bash
for port in 22 80 8080; do
  if ss -tln | awk '{print $4}' | grep -qE ":${port}$"; then
    echo "PORT_${port}=OPEN"
  else
    echo "PORT_${port}=CLOSED"
  fi
done
```

预期输出（这是打印结果，不要复制执行）：
```text
PORT_22=OPEN
PORT_80=OPEN
PORT_8080=OPEN
```

> [!question]- ⏸ 停一下自测：为什么检查监听端口时，正则里要在端口号后面加一个 `$`（`:${port}$`），而不直接写 `grep ":80"`？（先想再展开）
> 如果只写 `grep ":80"`，当 80 端口其实没开、但 8080 或 8081 开着时，`grep ":80"` 会错误地匹配到 `:8080` 造成假阳性漏报！加上行尾锚点 `$` 后，`:80$` 只精准匹配真正的 80 端口。

<!-- KP: LX-105.1-01 -->
### 三、Shell 启动文件与环境持久化（`/etc/profile`、`~/.bashrc`、`~/.profile`、`alias`）
- **为什么你在终端里敲命令好使，放进 `cron` 或脚本里却报 `command not found`？**
  - **登录 Shell**（SSH 刚登进去）会依次加载系统级 `/etc/profile` 与用户级 `~/.profile`（再由它加载 `~/.bashrc`），把完整的 `PATH` 和 `alias`（命令别名，如 `alias ll='ls -alF'`）读进内存；
  - **非交互 Shell**（如脚本执行、`cron` 定时任务）默认**不读取** `~/.bashrc` 和 `~/.profile`，`PATH` 往往极短（甚至只有 `/usr/bin:/bin`），且不展开 `alias`。
- **怎么正确持久化环境与防踩坑**：
  - 个人交互便利（别名 `alias`、提示符）写进 `~/.bashrc`，改完用 `source ~/.bashrc` 立即在当前会话生效；
  - 全局环境变量写进 `/etc/profile.d/*.sh`；而运维脚本里严禁依赖 `alias`，并在脚本顶部显式写清 `PATH` 或使用命令完整路径。

---

## 实操任务

> [!warning] 本课安全边界
> 全部脚本写在 `~/practice/12/` 下，只做只读端口与路径检查，不修改任何系统服务。

1. **任务 1：编写多端口与目录巡检脚本 `~/practice/12/loop-check.sh`**
   - 创建 `~/practice/12`，编写 `~/practice/12/loop-check.sh`（首行 `#!/usr/bin/env bash`）：
     1. 定义变量 `DISK_THRESHOLD=80`，用 `df -P / | awk 'NR==2 {gsub(/%/, "", $5); print $5}'` 拿到整数 `USAGE`，用 `(( USAGE >= DISK_THRESHOLD ))` 判断并输出 `DISK_STATUS=WARN` 或 `DISK_STATUS=OK`；
     2. 用 `for port in 22 80 8080 3306; do ... done` 遍历本机既有 4 个核心端口，按 `ss -tln` 检测结果输出 `PORT_22=OPEN` 等 4 行；
     3. 用 `for dir in /etc /var/log "$HOME/practice"; do ... done` 检查目录是否存在（`[[ -d "$dir" ]]`），输出 `DIR_OK=<目录>`。
   - 执行 `chmod u+x` 与 `bash -n` 静态校验，运行并将结果保存到 `~/practice/12/loop-check.out`。
   - 验收标准：脚本首行为 `#!/usr/bin/env bash`、有 `+x` 权限、`bash -n` 通过、含 `for` 与 `if`；`loop-check.out` 含 `DISK_STATUS=`、`PORT_22=OPEN`、`PORT_80=OPEN`、`PORT_8080=OPEN`、`PORT_3306=OPEN` 与 3 行 `DIR_OK=`。

> [!example]- 🔑 标准答案与逐行解析（建议先自己写脚本、卡住或验收报错后再展开）
> ```bash
> mkdir -p ~/practice/12
> cat > ~/practice/12/loop-check.sh <<'EOF'
> #!/usr/bin/env bash
> set -u
>
> DISK_THRESHOLD=80
> USAGE="$(df -P / | awk 'NR==2 {gsub(/%/, "", $5); print $5}')"
> if (( USAGE >= DISK_THRESHOLD )); then
>   echo "DISK_STATUS=WARN (${USAGE}%)"
> else
>   echo "DISK_STATUS=OK (${USAGE}%)"
> fi
>
> for port in 22 80 8080 3306; do
>   if ss -tln | awk '{print $4}' | grep -qE ":${port}$"; then
>     echo "PORT_${port}=OPEN"
>   else
>     echo "PORT_${port}=CLOSED"
>   fi
> done
>
> for dir in /etc /var/log "$HOME/practice"; do
>   if [[ -d "$dir" ]]; then
>     echo "DIR_OK=${dir}"
>   else
>     echo "DIR_MISSING=${dir}"
>   fi
> done
> EOF
> chmod u+x ~/practice/12/loop-check.sh
> bash -n ~/practice/12/loop-check.sh
> ~/practice/12/loop-check.sh | tee ~/practice/12/loop-check.out
> ```

### 自动验收
![[学习/linux运维/实操/12-验收结果]]

### 我的实操记录
%% 遇到的报错、自己的发现贴在这里（用代码块）。 %%

## 下一步衔接
写完带变量与循环的脚本后，下一课 [[学习/linux运维/章节/13-函数参数与退出码]] 将给脚本装上 `set -uo pipefail`、函数封装与退出码聚合，防止线上脚本静默翻车。

## 排障与扩展附录

> [!note]- Bash 条件判断高频操作符速查
> | 场景 | 推荐写法 | 含义 |
> | :--- | :--- | :--- |
> | 文件/目录存在 | `[[ -f "$f" ]]` / `[[ -d "$d" ]]` | 普通文件存在 / 目录存在 |
> | 文件非空 / 可执行 | `[[ -s "$f" ]]` / `[[ -x "$f" ]]` | 体积 > 0 字节 / 有执行权限 |
> | 字符串非空 / 相等 | `[[ -n "$s" ]]` / `[[ "$a" == "$b" ]]` | 长度 > 0 / 字符串完全相等 |
> | 整数比较 | `(( a >= b ))` / `(( a == 0 ))` | 算术比较，绝不与重定向 `>` 混淆 |

## 阅读过程记录

> umask 是进程属性
- 💡 umask作用于当前的shell进程中，只要当前shell进程没有关闭，它就始终起作用，与所在的目录和文件无关（[[学习/linux运维/轮次/M1-第2轮]] · 12-24 21:32）

## 我的总结
%% 学完合上讲义，用自己的话写 5 行左右。写完按 Ctrl+Shift+S →「📝 总结写好了」。 %%
在这一章节中，我主要学习了以下内容：

1. 脚本环境与 Shebang 配置：
明白了脚本需要用相应的 shell 去执行，所以要在第一行指定相应的 shell（现在普遍使用 bash shell）。必须在第一行的 Shebang 处注明，否则如果用 sh 去执行脚本的话，就会出现报错。

2. 脚本执行与路径问题：
脚本执行时有时会设置别名，但在实际执行过程中不会访问家目录，因此有些别名不会被翻译。解决方法是可以使用 shell 进行记录，并在编写相应的命令时使用绝对路径写明。

3. 语法判断符号：
正则判断使用两个中括号 [[]]；算术判断使用两个圆括号 (())。

4. 脚本执行流程：
写好一个脚本之后，记得先给它加上执行权限，然后进行语法检查，再用最小的权限进行执行，最后查看它的输出结果。
## AI 反馈

> [!important] 最该改的 3 条
> 1. **混淆了“直接执行看 Shebang”与“手动 `sh` 执行”**：总结说「必须在 Shebang 注明，否则用 `sh` 执行会报错」→ 实际上，直接 `./script.sh` 时内核才看首行 `#!`（所以首行写 `#!/bin/sh` 会交给 `dash` 报错）；而手动敲 `sh script.sh` 会直接用 `dash` 跑并忽略 `#!`，就算首行写了 `bash` 一样会报错。
> 2. **遗漏了变量引用双引号与 `for` 循环**：本课核心是变量、条件与循环，但总结漏掉了**赋值等号两边不能有空格**、**引用变量一律套双引号 `"$VAR"`**，以及用 **`for` 循环批量巡检**多端口/多目录。
> 3. **非交互 Shell 失效原因与对策表述不准**：不是「不访问家目录、用 shell 记录」→ 准确机制是脚本和 `cron` 等**非交互 Shell 默认不加载 `~/.bashrc` 与 `~/.profile`**，导致 `alias` 不展开且 `PATH` 极短；脚本里应**严禁依赖 `alias`**，并显式写清 `PATH` 或使用命令绝对路径。

> [!note]- 详细反馈
> - 🔮 **猜测对照**
>   - 读前第 1 题（`#!/bin/sh` 跑 `[[ ]]` 会怎样）：**猜对了**！Ubuntu 的 `/bin/sh` 指向 `dash`，不支持 `[[ ]]` 和 `set -o pipefail`，运行会报语法错误。
>   - 读前第 2 题（`DIR` 带空格不加引号直接 `ls $DIR`）：**猜错了**。你原来以为会直接当成一个路径；实际上 Shell 会按空格把 `$DIR` 拆成 `/home/duanzekun/my` 和 `logs` 两个参数传给 `ls`，导致找不到路径报错。
>   - 读前第 3 题（`[ "$usage" > 80 ]` 为什么出错及正确写法）：读前写了「不清楚」。读后需记住：`>` 在 `[ ]` 里会被当成输出重定向，整数大小比较应使用双小括号 `(( usage >= 80 ))`。
> - ✅ **抓住的要点**
>   - 明确了脚本首行必须用 Shebang 指定 `bash`（`#!/usr/bin/env bash`），避免落入 Ubuntu 默认 `dash` 的语法坑。
>   - 记住了 `(( ))` 用于算术比较、`[[ ]]` 用于条件判断，以及写完脚本后「加执行权限 → 静态语法检查 → 运行看输出」的完整流程。
>   - 意识到了非交互执行环境不展开 `alias`，写脚本应尽量用完整命令/绝对路径。
> - ❌ **理解错误**
>   - **Shebang 与 `sh` 命令的关系**：讲义第一节指出，Ubuntu 把 `/bin/sh` 软链到 `dash`，首行写 `#!/usr/bin/env bash` 是为了让内核在直接执行脚本时调用 `bash`；如果你用 `sh script.sh` 启动，会强制使用 `dash`，首行 `#!` 不会起作用。
>   - **启动文件加载机制**：讲义第三节指出，非交互 Shell（脚本、`cron`）默认不读取 `~/.bashrc` 和 `~/.profile`，所以 `alias` 不展开、`PATH` 极短；解决方式是在 `~/.bashrc` 配交互别名（`source ~/.bashrc` 生效），在 `/etc/profile.d/*.sh` 配全局环境变量，而在运维脚本里不用 `alias` 并显式指定 `PATH` 或绝对路径。
>   - **`[[ ]]` 的适用范围**：讲义第二节指出，`[[ ... ]]` 用于**字符串、文件属性与正则判断**（如 `[[ -d "$dir" ]]`、`[[ "$a" == "$b" ]]`），不只是正则判断。
> - ⚠️ **遗漏的重要内容**
>   1. **变量赋值与引用双引号铁律**：`PORT=9000` 等号两边绝不能有空格；引用变量时一律套双引号 `"$VAR"`，防止含空格或空值拆参翻车。
>   2. **`for` 循环批量巡检**：使用 `for port in 22 80 8080 3306; do ... done` 统一处理多个端口或目录，避免重复复制命令。
>   3. **`bash -n` 的静默特性**：`bash -n` 只解析语法、**绝不执行任何命令**，语法正确时**无输出且退出码为 `0`**。
>   4. **`(( ))` 避开的坑**：说明 `[ "$usage" > 80 ]` 会把 `>` 当成输出重定向，所以整数比较必须用 `(( ))`。
>   5. **非交互 Shell 的 `PATH` 差异**：脚本/`cron` 里不仅 `alias` 失效，`PATH` 也往往极短（如只有 `/usr/bin:/bin`）。
> - 🛠 **实操检查**
>   - 对照 [[学习/linux运维/实操/12-验收结果]]（2026-12-23 20:55:08）：**1 / 1 全部通过**（`loop-check.sh` 首行 shebang、权限、`bash -n` 及 `loop-check.out` 全部达标），已将笔记顶部的 3 项「完成标准」全部勾选为 `- [x]`。
>   - 「我的实操记录」目前为空，如有踩坑或新发现可补充几行记录。
> - 🔗 **和我划线提问相关的点**
>   - 本课暂无未审阅的划线提问记录。

## 测验记录
- 2026-12-23 读后测验：[[学习/linux运维/测验/12-Shell变量条件与循环 读后 20261223-2100]]（3/5）

## 本课回执（学完后勾选）
> 下面是本课按标准必须讲到的知识点。讲清楚了就勾选，没讲清楚就在后面写“没讲清：……”。
- [ ] LX-105.1-01 Shell 启动文件与环境持久化（`/etc/profile`、`~/.bashrc`、`~/.profile`、`alias`）（讲清）
- [ ] LX-105.2-01 Bash 脚本基础：Shebang、变量引用、条件判断（`[[ ]]`/`(( ))`）与循环（`for`/`while`）（详讲）
