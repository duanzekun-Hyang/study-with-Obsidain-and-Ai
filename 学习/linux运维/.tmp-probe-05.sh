echo "== groups =="
id -nG
echo "== journal ssh =="
journalctl -u ssh --no-pager -n 3 2>&1 | tail -5
echo "== auth.log =="
ls -l /var/log/auth.log 2>&1
ls -l /var/log/btmp 2>&1
echo "== last/lastb =="
command -v last lastb 2>&1
echo "== sshd_config.d perms =="
ls -ld /etc/ssh/sshd_config.d
echo "== aliyun cmd =="
ls -l /usr/bin/ecs_config_instance_connect 2>&1
echo "== sshd-auth binary =="
ls -l /usr/lib/openssh/ 2>/dev/null | head
echo "== ssh -Q key =="
ssh -Q key 2>&1 | head -20
echo "== ssh -Q sig =="
ssh -Q sig 2>&1 | head -10
echo "== ~/.ssh perms mode =="
stat -c '%a %U:%G' ~/.ssh ~/.ssh/authorized_keys
echo "== who =="
who 2>&1 | head -5
echo "== socket unit file =="
systemctl cat ssh.socket 2>&1 | head -30
