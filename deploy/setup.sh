#!/usr/bin/env bash
# 在服务器上跑一次：装 Node 22、Nginx、建用户、放 systemd 服务
# 用法：sudo bash deploy/setup.sh
set -euo pipefail

echo "==> 1/6 系统包"
apt-get update
apt-get install -y curl git nginx sqlite3 ufw

echo "==> 2/6 Node.js 22（NodeSource）"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1)" != "v22" ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v
npm -v

echo "==> 3/6 建运行用户"
id -u teenplan >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin teenplan

echo "==> 4/6 防火墙（放行 22/80/443）"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable || true

echo "==> 5/6 Nginx 站点"
cp "$(dirname "$0")/nginx.conf" /etc/nginx/sites-available/teen-plan.conf
ln -sf /etc/nginx/sites-available/teen-plan.conf /etc/nginx/sites-enabled/teen-plan.conf
nginx -t
systemctl reload nginx

echo "==> 6/6 systemd 服务"
cp "$(dirname "$0")/teen-plan.service" /etc/systemd/system/teen-plan.service
systemctl daemon-reload
systemctl enable teen-plan

echo "完成。接下来："
echo "  1) 把代码放到 /var/www/teen-plan（见 DEPLOY.md）"
echo "  2) sudo bash deploy/deploy.sh"
echo "  3) sudo certbot --nginx -d teen.elaina-word.cn"
