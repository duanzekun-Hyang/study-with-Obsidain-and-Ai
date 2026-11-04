#flashcards/linux运维

> [!tip] 正式复习卡片
> 按 Ctrl+Shift+S →「▶ 继续学习」或「⋯ 更多 → 🃏 刷卡片」复习。新卡片从 [[学习/linux运维/卡片/待审]] 审过后自动加到下面。
> 一行一张：问题和答案之间用两个英文冒号隔开。行尾的 `<!--SR:...-->` 是复习记录（下次日期、间隔、难度），不要删。

当前在 `/var/lib/app/data` 时，`cd ../log` 会去到哪个目录？::`/var/lib/app/log`：每个 `..` 退回上一级，`../` 退到 `/var/lib/app`，再进入 `log`，它不是 `/var/log`。 <!--SR:!2026-11-07,4,270-->
在 `/var/lib/app/data` 下执行 `cd ../log`，它去到哪个完整目录？::/var/lib/app/log（先写当前目录的完整路径，再逐个处理 `..`，最后写出目标的完整路径） <!--SR:!2026-11-08,4,270-->
`find` 按名字匹配文件，要用哪个选项？::`-name`，例如 `find /var/log -maxdepth 1 -name '*.log'` <!--SR:!2026-11-08,4,270-->
不给 `*.log` 加单引号，shell 会先做什么？::先在当前目录里把 `*.log` 替换成匹配的文件名（如 `a.log b.log`），`find` 收到的就不再是名字模式 <!--SR:!2026-11-05,1,230-->
执行 `rm -r` 之前，要先确认哪两件事？::用 `pwd` 确认当前位置，用 `ls -la` 查看要删的目录里有什么 <!--SR:!2026-11-08,4,270-->
在 `/home/duanzekun` 下执行 `cd old` 报 `No such file or directory`，报错原因是什么？::shell 查找的是 `/home/duanzekun/old`，而 `old` 实际在 `~/practice/old`，路径不对 <!--SR:!2026-11-08,4,270-->
