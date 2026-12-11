# 把 TEEN PLAN 放到自己的服务器上

目标：`https://teen.elaina-word.cn` 打开就是这个网站，服务器重启后自动起来，不用每次先在本机开 dev server。

> 注意：现在的博客主机是 kangle + PHP 的**虚拟主机**，只能放静态/PHP 文件，跑不了 Node.js。
> 所以需要一台能跑 Node 的服务器（下面第 1 步），这个项目才能部署上去。
> 博客（www.elaina-word.cn）可以继续留在这台虚拟主机上不动，用**子域名**指向新服务器即可。

---

## 1. 买一台服务器

推荐配置（够用且便宜）：

| 项目 | 建议 |
| --- | --- |
| 类型 | 轻量应用服务器（腾讯云 / 阿里云 / 华为云都行） |
| 配置 | 2 核 2G 内存、40G 系统盘 |
| 系统 | Ubuntu 24.04 LTS（或 22.04） |
| 带宽 | 3–5 Mbps 足够 |
| 价格 | 新用户活动一般 60–150 元/年 |

> 国内服务器要求域名已备案才能用 80/443。`elaina-word.cn` 已经能访问，说明主域名备案过；
> 子域名通常随主域名一起用，但如果你换了接入商，需要在新的云厂商那里做一次「接入备案」。
> 不想折腾备案的话，买**香港/境外**轻量服务器也能用，只是国内访问稍慢。

买完记下：**公网 IP**、**root 密码**（或 SSH 密钥）。

## 2. DNS：给子域名加一条解析

在域名管理后台（买域名的地方）加：

| 类型 | 主机记录 | 记录值 |
| --- | --- | --- |
| A | `teen` | 服务器公网 IP |

生效后 `ping teen.elaina-word.cn` 应该能看到你的 IP。

## 3. 服务器初始化（一次性）

用 SSH 登录服务器（Windows 可用 `ssh root@你的IP`，或云厂商网页版终端）：

```bash
apt-get update && apt-get install -y git
git clone https://github.com/ELAINAops/teen-plan.git /var/www/teen-plan
cd /var/www/teen-plan
bash deploy/setup.sh
```

`deploy/setup.sh` 会装 Node 22、Nginx、建 `teenplan` 用户、放好站点配置和 systemd 服务。

## 4. 配置环境变量

```bash
cd /var/www/teen-plan
cp .env.example .env   # 如果仓库里没有，就手动新建
nano .env
```

内容至少要有：

```ini
DATABASE_URL="file:./prod.db"
```

（SQLite 文件会生成在 `/var/www/teen-plan/prisma/prod.db`。）

## 5. 首次部署

```bash
cd /var/www/teen-plan
bash deploy/deploy.sh
```

脚本会：装依赖 → `prisma migrate deploy` 建表 → 构建 → 启动服务。
看到 `"ok":true` 就说明本机 3000 端口通了。

## 6. 让 Nginx 转发 + 开 HTTPS

```bash
nginx -t && systemctl reload nginx
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d teen.elaina-word.cn
```

certbot 会自动申请证书、改 Nginx、配 80→443 跳转。之后访问
**https://teen.elaina-word.cn** 就能看到网站。

## 7. 把本机数据搬过去（可选但建议）

本机的课程、目标、计划都存在 `prisma/dev.db` 里。搬过去最简单的方式：

```bash
# 本机执行
scp "D:/文件/TEEN PALN项目/prisma/dev.db" root@你的IP:/var/www/teen-plan/prisma/prod.db
# 服务器上执行
chown teenplan:teenplan /var/www/teen-plan/prisma/prod.db
systemctl restart teen-plan
```

## 8. 以后怎么更新

本机改完代码，提交并推送：

```bash
git add -A && git commit -m "xxx" && git push
```

服务器上：

```bash
cd /var/www/teen-plan && bash deploy/deploy.sh
```

## 9. 日常运维

```bash
# 看日志
journalctl -u teen-plan -f

# 重启
systemctl restart teen-plan

# 数据库备份（保留最近 20 份到 prisma/backups/）
cd /var/www/teen-plan && npm run db:backup

# 每天凌晨 3 点自动备份
(crontab -l 2>/dev/null; echo "0 3 * * * cd /var/www/teen-plan && /usr/bin/npm run db:backup >> /var/log/teen-plan-backup.log 2>&1") | crontab -
```

## 常见问题

- **502 Bad Gateway**：应用没起来，`journalctl -u teen-plan -n 100` 看原因；常见是 `.env` 少了 `DATABASE_URL`。
- **构建内存不够**：2G 内存一般够；不够就加 1G swap：
  `fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`
- **改了代码但页面没变**：`deploy.sh` 最后会重启，若没生效确认 `git pull` 是否成功。
- **证书 90 天到期**：certbot 会装好自动续期定时任务，`certbot renew --dry-run` 可自测。
