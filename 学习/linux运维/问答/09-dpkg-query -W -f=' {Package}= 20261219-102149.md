---
type: 提问
project: "linux运维"
unit: "09"
mode: 自由提问
source: "[[学习/linux运维/章节/09-软件包与软件源|09-软件包与软件源]]"
created: 2026-12-19 10:21
reviewed: true
concepts:
  - "[[学习/linux运维/概念/awk 字段处理]]"
  - "[[学习/linux运维/概念/两层包管理架构（dpkg 与 apt）]]"
  - "[[学习/linux运维/概念/dpkg 归属反查与包清单]]"
---
## 原文
> `dpkg-query -W -f='${Package}=${Version}\n' 

## 问题
这个命令怎么使用，什么含义？

## Gemini (AGY) 的回答
### 一、命令含义逐段拆解

`dpkg-query -W -f='${Package}=${Version}\n'` 用于**从本地包数据库里，按自定义格式精确查询已安装软件包的信息**。

- **`dpkg-query`**：`dpkg` 家族专门负责“只读查询”的工具。它直接读取本机 `/var/lib/dpkg/status` 数据库，**不联网、不修改任何系统状态**，速度极快。
- **`-W`**（全称 `--show`）：表示“按格式展示软件包信息”。
  - 后面跟具体包名（如 `nginx openssh-server sudo-rs`），就只查这几个包；
  - 后面不跟包名，则列出本机所有已安装的包。
- **`-f='${Package}=${Version}\n'`**（全称 `--showformat=...`）：自定义输出模板：
  - `${Package}`：占位符，替换为软件包名；
  - `=`：普通字符，原样输出；
  - `${Version}`：占位符，替换为已安装的版本号；
  - `\n`：换行符，让每个包占一行。
- **为什么外层必须用单引号 `'`**：`bash` 会把双引号里的 `${...}` 当成环境变量解析（因为没有叫 `Package` 的环境变量，会被替换成空）。用单引号可以阻止 `bash` 提前展开，把原始模板原封不动交给 `dpkg-query`。

---

### 二、为什么不用 `dpkg -l`，而要用 `dpkg-query -W -f`？

- **`dpkg -l` 是给人看的**：输出带表头、状态标志（`ii`）、描述文字，而且列宽受终端窗口影响，长包名或长版本号容易被截断，写脚本时很难稳定提取字段。
- **`dpkg-query -W -f` 是给脚本和巡检用的**：想看什么字段就写什么占位符，分隔符自己定，输出干净、无表头、不截断（例如直接输出 `nginx=1.28.3-1ubuntu1`），非常适合重定向到文件或交给 `awk`、`grep` 处理。

---

### 三、常见用法示例

以下命令可在练习机终端直接运行（均为只读查询）：

1. **查询指定几个包的版本**（本课实操用法）：
   ```bash
   dpkg-query -W -f='${Package}=${Version}\n' nginx openssh-server sudo-rs
   ```

2. **同时查看包名、版本、CPU 架构和安装状态**（用 `\t` 制表符对齐）：
   ```bash
   dpkg-query -W -f='${Package}\t${Version}\t${Architecture}\t${Status}\n' nginx
   ```

3. **导出全机所有已安装包的 `包名=版本` 清单**（加 `head` 只看前 10 行）：
   ```bash
   dpkg-query -W -f='${Package}=${Version}\n' | head -n 10
   ```
