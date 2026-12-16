#flashcards/linux运维

> [!tip] 正式复习卡片
> 按 Ctrl+Shift+S →「▶ 继续学习」或「⋯ 更多 → 🃏 刷卡片」复习。新卡片从 [[学习/linux运维/卡片/待审]] 审过后自动加到下面。
> 一行一张：问题和答案之间用两个英文冒号隔开。行尾的 `<!--SR:...-->` 是复习记录（下次日期、间隔、难度），不要删。

当前在 `/var/lib/app/data` 时，`cd ../log` 会去到哪个目录？::`/var/lib/app/log`：每个 `..` 退回上一级，`../` 退到 `/var/lib/app`，再进入 `log`，它不是 `/var/log`。 <!--SR:!2027-01-29,56,310-->
在 `/var/lib/app/data` 下执行 `cd ../log`，它去到哪个完整目录？::/var/lib/app/log（先写当前目录的完整路径，再逐个处理 `..`，最后写出目标的完整路径） <!--SR:!2027-01-29,56,310-->
`find` 按名字匹配文件，要用哪个选项？::`-name`，例如 `find /var/log -maxdepth 1 -name '*.log'` <!--SR:!2027-01-14,41,290-->
不给 `*.log` 加单引号，shell 会先做什么？::先在当前目录里把 `*.log` 替换成匹配的文件名（如 `a.log b.log`），`find` 收到的就不再是名字模式 <!--SR:!2027-01-03,30,270-->
执行 `rm -r` 之前，要先确认哪两件事？::用 `pwd` 确认当前位置，用 `ls -la` 查看要删的目录里有什么 <!--SR:!2027-01-19,46,290-->
在 `/home/duanzekun` 下执行 `cd old` 报 `No such file or directory`，报错原因是什么？::shell 查找的是 `/home/duanzekun/old`，而 `old` 实际在 `~/practice/old`，路径不对 <!--SR:!2027-01-28,60,310-->
目录结构里 `/etc`、`/var`、`/home` 各放什么？::`/etc` 放系统和服务的配置文件，`/var` 放会变化的数据（日志在 `/var/log`），`/home` 放普通用户的家目录 <!--SR:!2027-01-19,46,290-->
绝对路径和相对路径怎么区分？::以 `/` 开头的是绝对路径，从根目录算起，在哪里执行都一样；其他是相对路径，从当前所在目录算起 <!--SR:!2027-01-14,41,290-->
在 `/var/lib/app/data` 里执行 `cd ../log`，去到哪个完整路径？::`/var/lib/app/log`，要先把 `..` 换成上一级目录再写出完整路径 <!--SR:!2027-02-02,60,310-->
`find` 按名字查找为什么要写 `-name '*.conf'`，单引号起什么作用？::`-name` 指定按名字匹配；单引号阻止 shell 提前展开 `*`，让 `find` 自己做匹配 <!--SR:!2027-01-19,46,290-->
删除一个目录用什么命令？删除前为什么要先确认位置和内容？::`rm -r 目录名` 递归删除目录及其内容；`rm` 没有回收站也不再确认，删错了无法撤回，所以要先 `pwd` 和 `ls -al` <!--SR:!2027-01-17,44,290-->
`echo *.txt` 和 `echo '*.txt'` 分别输出什么，为什么不一样？::不加引号时 shell 先把 `*.txt` 展开成 `a.txt b.txt`；加单引号时 `echo` 收到字面字符串，输出 `*.txt` <!--SR:!2027-02-02,60,310-->
为什么 `grep ERROR app.log | > errors.txt` 运行后 errors.txt 是空的？::`|` 右边只有重定向没有命令，`>` 只打开文件不读管道，grep 的输出没人接收，文件被截断为 0 字节。 <!--SR:!2026-12-21,12,230-->
把 grep 的输出追加到文件末尾，正确写法是什么？::`grep ERROR app.log >> errors.txt`，`>>` 要接在命令后面，不能单独写在管道右边。 <!--SR:!2026-12-20,8,250-->
`grep -c ERROR app.log` 输出的是什么？::匹配到的行数，不是 ERROR 出现的次数；同一行出现两次也只算 1 行。 <!--SR:!2026-12-13,3,230-->
`grep -c` 和 `grep -n` 有什么区别？::`-c` 只输出匹配行数，`-n` 给每个匹配行加行号并输出整行。 <!--SR:!2026-12-13,3,250-->
`grep ERROR '*.log'` 为什么会报 No such file or directory？::引号阻止 shell 展开，`*.log` 落在文件参数位被当成文件名，目录里没有这个文件就报错。 <!--SR:!2027-01-04,25,270-->
`grep -E 'WARN|ERROR' app.log` 里单引号和 `-E` 各解决什么问题？::单引号防止 shell 把 `|` 当管道拆开，`-E` 打开扩展正则让 `|` 表示「或」。 <!--SR:!2026-12-19,15,290-->
把 errors.txt 里的 ERROR 全部替换后写入 errors_clean.txt 的命令是什么？::`sed 's/ERROR/[E]/g' errors.txt > errors_clean.txt`，`g` 表示每行全部替换，`>` 把结果写到新文件。 <!--SR:!2026-12-17,6,230-->
为什么 `awk '{print $3}' app.log | sort | uniq -c` 不能省掉 sort？::`uniq` 只合并相邻的相同行，`sort` 先把相同级别排到一起，否则会输出多个 1 ERROR。 <!--SR:!2026-12-19,15,290-->
`uniq -c` 输出的两列顺序是什么？::次数在前、内容在后，例如 `2 ERROR`。 <!--SR:!2026-12-13,3,190-->
第 01 课的三个要点是什么？::目录布局（FHS）、路径（绝对/相对、`pwd`/`..`/`~`）、文件与查找操作（`mkdir`/`cp`/`mv`/`rm` 加 `find`）。 <!--SR:!2026-12-16,5,230-->
`/usr` 放什么，能不能手工改？::放系统自带的程序和共享数据（`/usr/bin`、`/usr/share`），基本只读，不要手工改。 <!--SR:!2026-12-13,4,190-->
排障时配置、日志、数据分别先去哪个目录？::配置去 `/etc`，日志去 `/var/log`，数据去 `/var/lib`；`/home` 只放普通用户文件，没有 `/user` 目录。 <!--SR:!2026-12-13,3,230-->
在 `/home/duanzekun` 执行 `cd scratch`，shell 实际找的是哪个路径？::相对路径拼在当前目录后面，找的是 `/home/duanzekun/scratch`。 <!--SR:!2026-12-14,15,290-->
`find /srv/app/conf -maxdepth 1 '*.conf'` 为什么报 `paths must precede expression`？::正确写法：find /srv/app/conf -maxdepth 1 -name '*.conf'   `'*.conf'` 被当成路径（起点），不是通配符；`-maxdepth 1` 后已进入表达式，非 `-` 开头的参数被判成路径。 <!--SR:!2026-12-13,1,230-->
不加引号的 `*.conf` 展开后，`find` 实际收到哪些参数？::`nginx.conf php.conf`，整条变成 `find /srv/app/conf -maxdepth 1 nginx.conf php.conf`，这两个名字来自当前目录，照样报错、`wc -l` 为 0。 <!--SR:!2027-01-09,30,270-->
`echo *.conf` 和 `echo '*.conf'` 分别输出什么？::前者输出 `nginx.conf php.conf`（当前目录的文件名），后者原样输出 `*.conf`；`echo` 是 shell 内建命令。 <!--SR:!2026-12-15,11,270-->
在 `/home/duanzekun/practice/01` 要看清 `scratch/` 里包括隐藏文件的内容，用哪条命令？::`ls -la scratch/`，`-a` 显示隐藏文件、`-l` 显示详情；只写 `ls -a` 看到的是当前目录。 <!--SR:!2027-01-01,20,250-->
`grep ERROR '*.log'` 里 `*.log` 是模式还是文件？::是文件操作数，模式是 `ERROR`；加引号时它是字面文件名，grep 报 No such file or directory。 <!--SR:!2026-12-18,7,250-->
不加引号写 `grep ERROR *.log`，目录里有 `a.log`、`b.log` 时 grep 实际收到什么？::shell 先展开成 `grep ERROR a.log b.log`，两个文件名都成了文件操作数。 <!--SR:!2027-01-01,20,250-->
`awk '{print $2, $1}'` 里的单引号和逗号各起什么作用？::单引号防止 shell 展开 `$1`/`$2`，逗号让 awk 用分隔符输出两列；少逗号会拼成 `ERROR2`。 <!--SR:!2026-12-15,4,210-->
`awk '{print $3}' app.log | uniq -c` 为什么统计不对，完整管道怎么写？::`uniq` 只合并相邻重复行，要先排序：`awk '{print $3}' app.log | sort | uniq -c`。 <!--SR:!2026-12-19,15,290-->
新建普通文件的基准权限为什么是 666 而不是 777？::文件内容来源不可控，默认不给执行位，需要执行时再用 chmod +x 显式授权。 <!--SR:!2026-12-20,11,270-->
`stat` 的 `%a` 和 `%i` 分别输出什么？::`%a` 输出八进制权限，`%i` 输出 inode 号。 <!--SR:!2026-12-14,4,270-->
给 bash 脚本加 SUID（chmod 4755）后它会以 root 运行吗？::不会，内核忽略脚本上的 SUID 位，脚本仍以执行者身份运行。 <!--SR:!2026-12-13,3,250-->
粘滞位 `t` 限制的是什么？::只限制其他用户删除或重命名你的文件，删除权仍在文件属主、目录属主和 root 手里。 <!--SR:!2026-12-20,11,270-->
Nginx 以 www-data 读家目录文件报 403，应该改谁的权限？::给 www-data 补上路径上各级目录的 x 权限（如 setfacl -m u:www-data:x），而不是改自己所属的组。 <!--SR:!2026-12-14,5,230-->
umask 077 会把已存在的 a.txt 变成 600 吗？::不会，umask 只在创建时参与计算，已存在的文件要 chmod 改。 <!--SR:!2026-12-20,11,270-->
`chmod 640 root:shadow /etc/shadow` 错在哪？::chmod 只改权限位，属主和属组要用 chown，root:shadow 会被当成文件名。 <!--SR:!2026-12-14,5,230-->
`/etc/shadow` 权限过宽（644 或 777）有什么后果？::644 让任何本地用户读到哈希离线爆破，777 还可写、能替换内容注入哈希提权。 <!--SR:!2026-12-20,11,270-->
给目录设置粘滞位（1777）的完整命令是什么？::`chmod 1777 目录`；数字模式不能省，只写路径会报 missing operand。 <!--SR:!2026-12-13,4,270-->
文件属主被 root 拿走，普通用户怎样把它改回自己？::`sudo chown 用户名:组名 文件`；改属主要 root 权限，直接 chown 会报 Operation not permitted。 <!--SR:!2026-12-17,5,230-->
查另一个用户的 sudo 授权用哪条命令？::`sudo -l -U 用户名`（需要 root）；`sudo -l` 只列调用者自己的规则。 <!--SR:!2026-12-13,2,230-->
能不能把 `sudo /usr/bin/systemctl status nginx` 这一整条抄进 sudoers 片段？::不能，那是执行命令；规则要写「用户 主机=(Runas) 标签: 绝对路径命令」，不能带 `sudo` 前缀。 <!--SR:!2026-12-13,2,230-->
sudoers 里授权 `systemctl status nginx --no-pager` 时规则怎么写？::`opsdeploy ALL=(root) NOPASSWD: /usr/bin/systemctl status nginx --no-pager`，参数顺序与实际执行一致。 <!--SR:!2026-12-13,2,230-->
`visudo -c -f` 后面为什么必须带文件？::不带文件会报缺参数；sudo-rs 的 `-c` 默认只查 `/etc/sudoers`，要检查草稿或片段必须用 `-f` 指过去。 <!--SR:!2026-12-13,3,250-->
SSH 密码登录也走加密通道，为什么密钥登录依然比密码更安全？::密钥无法被暴力枚举或撞库，且可一设备一把，泄露时只需从 authorized_keys 删掉对应那一行即可逐把吊销。 <!--SR:!2026-12-14,3,250-->
sshd 的 StrictModes 拒绝过宽权限的 authorized_keys，防的是什么风险？::防的是白名单被他人写入篡改（追加攻击者公钥冒用身份），而非防公钥被读取，因此严禁家目录、~/.ssh 和 authorized_keys 对组/其他人可写。 <!--SR:!2026-12-14,2,230-->
如何让 sshd 打印合并裁决后的最终生效配置并忽略大小写筛选多个关键词？::执行 sudo sshd -T | grep -Ei '关键词1|关键词2'（大写 -T 输出最终生效值，小写 -t 只校验语法）。 <!--SR:!2026-12-14,2,230-->
在 ~/.ssh/config 里配置 IdentitiesOnly yes 是为了防止什么问题？::防止 ssh 挨个尝试默认目录和 ssh-agent 里的所有密钥，在轮到正确私钥前就触发服务端 MaxAuthTries 上限被断开连接。 <!--SR:!2026-12-14,2,230-->
为什么 /etc/ssh/sshd_config.d/ 里的 50-cloud-init.conf 会让 99-hardening.conf 中的同名配置失效？::因为 sshd_config.d/*.conf 按文件名字母序依次读取，且 sshd 对同一关键字遵循「第一个值胜出」原则，先读到的 50- 生效、后面的 99- 被忽略。 <!--SR:!2026-12-14,2,230-->
为什么放到 /etc/sudoers.d/monitor.conf 的授权规则既不生效也不报错？::sudo 加载 /etc/sudoers.d/ 时会静默跳过文件名包含 . 或以 ~ 结尾的文件，去掉后缀改名后需用 visudo -c -f 验语法并用 sudo -l -U 验证生效。 <!--SR:!2026-12-14,3,250-->
做服务器基线加固时，对机上既有运行的服务（如 80、8080）应遵循什么边界？::只做只读盘点与记录，不可随意停止或修改，防止破坏既有业务。 <!--SR:!2026-12-15,3,250-->
在 UsePAM yes 的服务器上，为何本机默认已是 no 仍要在 SSH 加固片段里显式写 KbdInteractiveAuthentication no？::既防止 PAM 通过键盘交互认证绕过密码禁用，又保证加固基线自包含、不依赖发行版或上游默认值。 <!--SR:!2026-12-15,3,250-->
重启 ssh.service 后旧窗口没断，如何正确验证 SSH 加固已生效？::保持旧会话不关作为回滚退路，另开新终端做双向实测，确认密钥登录成功且密码登录被拒。 <!--SR:!2026-12-15,3,250-->
一次性逐级查看从 `/` 到 `~/.ssh/authorized_keys` 整条路径权限和属主的命令是什么？::`namei -l ~/.ssh/authorized_keys`（`namei` 逐级解析路径，`-l` 显示每级权限与属主）。 <!--SR:!2026-12-17,1,230-->
第 07 课实操任务1（disk-inventory.txt 完整记录了磁盘、容量、inode、）易错点是什么？::以下字段缺失或仍保留了尖括号占位符： RootDevice RootFS RootUsePct  ||| [L07-任务1] 实操验收要求：disk-inventory.txt 完整记录了磁盘、容量、inode、Swap 与目录用量。上次报错提示：以下字段缺失或仍保留了尖括号占位符： RootDevice RootFS RootUsePct RootInodeUsePct HasDataDisk SwapType SwapSize PracticeTopDir。
第 07 课实操任务2（findmnt --verify 校验通过且 fstab-notes.t）易错点是什么？::findmnt-verify.out 未包含 0 parse errors / 0 errors ||| [L07-任务2] 实操验收要求：findmnt --verify 校验通过且 fstab-notes.txt 5 项解读准确。上次报错提示：findmnt-verify.out 未包含 0 parse errors / 0 errors（记得用 2>&1 把 stderr 一并写入）； SwapSource 应为 /swapfile；
第 07 课实操任务3（项目脚本 disk-audit.sh 已补全可执行且 disk-audi）易错点是什么？::脚本里仍有未完成的 TODO 标记，请补全并删除 TODO 注释； disk-audit.out ||| [L07-任务3] 实操验收要求：项目脚本 disk-audit.sh 已补全可执行且 disk-audit.out 巡检输出完整。上次报错提示：脚本里仍有未完成的 TODO 标记，请补全并删除 TODO 注释； disk-audit.out 缺少有效的 ROOT_DISK_USE=数字%； disk-audit.out 缺少有效的 ROOT_INODE_USE=数字%； disk-audit.out 缺少 SWAP_ACTIVE=yes； disk-audit.out 缺少 FSTAB_VERIFY=PASS； disk-audit.out 缺少「检查结束」汇总行；
为什么 `df -h` 看不到刚挂载的新空白云盘，应改用什么命令查看？::`df` 只统计已挂载的文件系统容量，未分区挂载的底层块设备必须用 `lsblk` 查看。
为什么 `/etc/fstab` 推荐用 `UUID=` 而非 `/dev/vdb1`，修改后重启前用什么命令校验？::`/dev/vdb1` 由内核按开机探测顺序动态分配可能漂移，而 `UUID` 稳定唯一，修改后须用 `findmnt --verify` 做只读校验。
查看 `/var/log` 下一级子目录体积并按从大到小排序的完整命令是什么？::`du -h -d 1 /var/log | sort -hr`（`du` 本身不排序且没有 `-r` 选项，须通过管道交给 `sort -hr`）。
`df` 显示磁盘已满但 `du` 统计总体积远小于已用空间，最常见的原因和释放方法是什么？::大文件已被删除但仍有进程持有文件句柄导致内核 `i_count` 未归零，用 `sudo lsof +L1` 定位并重启对应进程即可释放数据块。
