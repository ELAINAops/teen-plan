#!/usr/bin/env bash
# 每次更新代码后跑：拉代码 → 装依赖 → 迁移 → 构建 → 重启
# 用法：cd /var/www/teen-plan && sudo bash deploy/deploy.sh
set -euo pipefail

APP_DIR="/var/www/teen-plan"
cd "$APP_DIR"

echo "==> 1/5 拉最新代码"
if [ -d .git ]; then
  git pull --ff-only
else
  echo "（不是 git 仓库，跳过 pull）"
fi

echo "==> 2/5 依赖"
npm ci --omit=dev=false

echo "==> 3/5 数据库迁移"
npx prisma migrate deploy

echo "==> 4/5 构建"
npm run build

echo "==> 5/5 重启"
chown -R teenplan:teenplan "$APP_DIR"
systemctl restart teen-plan
sleep 2
systemctl --no-pager --lines=5 status teen-plan || true

echo "完成：http://127.0.0.1:3000/api/health"
curl -s http://127.0.0.1:3000/api/health || true
echo
