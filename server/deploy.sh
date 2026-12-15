#!/usr/bin/env bash
# 读博肉鸽 排行榜一键部署（Ubuntu 20.04 及以上）。可以重复运行。
# 用法：在服务器上，把 board.py、index.html 和本脚本放在同一个目录，执行
#   sudo bash deploy.sh
# 做的事：
#   1. 安装 Caddy（自动申请 HTTPS 证书）
#   2. 建一个不能登录的系统账号 phdboard，排行榜服务以它的身份运行
#   3. 排行榜服务只监听 127.0.0.1:6005，外面只能通过 Caddy 的 443 访问
#   4. https://<域名>/ 是游戏本体，https://<域名>/api/ 是排行榜接口
#   5. 每天备份数据库，保留 14 天
set -euo pipefail

IP="${BOARD_IP:-43.134.59.233}"
DOMAIN="${BOARD_DOMAIN:-${IP//./-}.sslip.io}"   # sslip.io 免费把这个名字解析到你的 IP，用来申请证书
HERE="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" = 0 ] || { echo "请用 sudo 运行"; exit 1; }
for f in board.py index.html; do [ -f "$HERE/$f" ] || { echo "缺少 $f"; exit 1; }; done

echo "== 1/5 安装依赖"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq python3 sqlite3 debian-keyring debian-archive-keyring apt-transport-https curl gnupg >/dev/null
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg --yes
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy >/dev/null
fi
apt-get install -y -qq unattended-upgrades >/dev/null || true

echo "== 2/5 服务账号和文件"
id phdboard >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin phdboard
install -d -o root -g root -m 755 /opt/phdboard /var/www/phd
install -d -o phdboard -g phdboard -m 750 /var/lib/phdboard /var/backups/phdboard
install -o root -g root -m 644 "$HERE/board.py" /opt/phdboard/board.py
install -o root -g root -m 644 "$HERE/index.html" /var/www/phd/index.html

echo "== 3/5 排行榜服务"
cat > /etc/systemd/system/phdboard.service <<'EOF'
[Unit]
Description=phd-rogue leaderboard
After=network.target

[Service]
User=phdboard
Group=phdboard
Environment=BOARD_DB=/var/lib/phdboard/board.db BOARD_HOST=127.0.0.1 BOARD_PORT=6005
ExecStart=/usr/bin/python3 /opt/phdboard/board.py
Restart=always
RestartSec=3
# 收紧权限：只能写自己的数据目录
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ReadWritePaths=/var/lib/phdboard
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
MemoryMax=256M
CPUQuota=50%
TasksMax=64

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now phdboard
systemctl restart phdboard

echo "== 4/5 Caddy（HTTPS）"
cat > /etc/caddy/Caddyfile <<EOF
http://${IP} {
	redir https://${DOMAIN}{uri} 302
}

${DOMAIN} {
	encode gzip
	header {
		-Server
		X-Content-Type-Options nosniff
		Referrer-Policy no-referrer
		Strict-Transport-Security "max-age=31536000"
	}
	handle /api/* {
		request_body {
			max_size 64KB
		}
		reverse_proxy 127.0.0.1:6005
	}
	handle {
		root * /var/www/phd
		header Cache-Control "no-cache"
		file_server
	}
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy

echo "== 5/5 每天备份"
cat > /etc/cron.daily/phdboard-backup <<'EOF'
#!/bin/sh
sqlite3 /var/lib/phdboard/board.db ".backup /var/backups/phdboard/board-$(date +%F).db" && chown phdboard:phdboard /var/backups/phdboard/*.db
find /var/backups/phdboard -name 'board-*.db' -mtime +14 -delete
EOF
chmod 755 /etc/cron.daily/phdboard-backup

sleep 2
echo
echo "本机接口检查：$(curl -s http://127.0.0.1:6005/api/health || echo 失败)"
echo "证书第一次申请要几十秒。完成后打开：https://${DOMAIN}/"
echo "排行榜接口：https://${DOMAIN}/api/board?type=cites"
echo "查看日志：sudo journalctl -u phdboard -u caddy -n 50"
