# 部署 / 打包说明

现在的 TEEN PLAN 是**纯前端**：没有服务端、没有数据库进程，`npm run build` 会在 `out/` 生成一堆静态文件，
所有数据（目标、课程、计划、财务报表、忆盒）都保存在**当前浏览器**的 IndexedDB 里（localStorage 兜底）。

所以它有两种落地方式，彼此不冲突：

1. **部署成网站**：把 `out/` 丢给任意静态托管（自己的 Nginx、Netlify、Vercel、Cloudflare Pages、GitHub Pages 都行）。
2. **封装成 APK**：同样用 `out/` 作为离线资源打进 WebView，不需要服务器，断网也能用。

> ⚠️ 数据只在这台设备上：清空浏览器数据 / 换手机 = 数据没了。这一点和以前 SQLite 版本不同，
> 给别人用之前建议先做「导出 / 导入 JSON」的入口（数据层已经留了 `serialize()`）。

---

## 一、部署成网站

### 本机构建 + 预览

```bash
npm install
npm run build      # 产物在 out/
npm run preview    # 用本地静态服务器（127.0.0.1:3100）预览 out/
```

`out/` 里都是 `index.html` 这样的静态页，路由是 `/`、`/courses`、`/plans`、`/plan`、`/memory`、`/me`。

### 放到服务器（Nginx 示例）

```nginx
server {
  listen 80;
  server_name teen.example.com;
  root /var/www/teen-plan/out;
  index index.html;

  # 页面路由（/courses、/plans …）都落到目录下的 index.html
  location / {
    try_files $uri $uri/ $uri/index.html /index.html;
  }

  location /_next/static/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

把 `out/` 传到 `/var/www/teen-plan/out`，`nginx -t && systemctl reload nginx` 即可；
想要 HTTPS 就再跑一次 `certbot --nginx -d teen.example.com`。

### 免费托管

| 平台 | 做法 |
| --- | --- |
| Netlify / Cloudflare Pages | 构建命令 `npm run build`，发布目录 `out` |
| Vercel | 直接导入仓库，框架选 Next.js（它是静态导出，不需要函数） |
| GitHub Pages | 把 `out/` 推到 `gh-pages` 分支（注意子路径要配 `basePath`） |

---

## 二、封装成 APK（离线）

思路：APK 里就是一个全屏 WebView，加载打包进去的 `out/` 静态文件。IndexedDB 在 WebView 里同样可用，
所以数据存在手机本地，断网也能用。

### 用 Capacitor（推荐）

```bash
npm install -D @capacitor/cli @capacitor/core @capacitor/android
npx cap init "TEEN PLAN" cn.elaina.teenplan --web-dir=out

npm run build
npx cap add android
npx cap sync android
npx cap open android      # 用 Android Studio 打开，Build APK
```

几个必须注意的点：

1. **路由是目录形式**（`/courses/index.html`）。WebView 里直接 `file://` 加载时，`/courses` 这种路径要映射到
   `courses/index.html`；Capacitor 默认的 `server.androidScheme = "https"` + 本地资源拦截通常已经处理，
   如果遇到 404，把 `next.config.ts` 改成 `output: "export"` + `trailingSlash: true`（本项目已开 export，
   需要的话再加 `trailingSlash: true`）。
2. **安全区**：手机有刘海/手势条，需要在 `globals.css` 的 `body` 上补
   `padding-top: env(safe-area-inset-top)` / `padding-bottom: env(safe-area-inset-bottom)`，
   否则「TEEN PLAN」会被状态栏压住。
3. **返回键**：安卓物理返回要映射成 `history.back()`，否则会直接退出应用。
4. **状态栏颜色**：用 `@capacitor/status-bar` 把背景设成 `#d6f7fb`、文字设成深青，才和网站配色一致。
5. **权限**：本项目不需要任何危险权限（不联网也能跑完所有功能）。

### 用 Android Studio 自己写 WebView

把 `out/` 放进 `app/src/main/assets/www/`，`WebView.loadUrl("file:///android_asset/www/index.html")`，
再补上 `WebSettings` 的 `domStorageEnabled = true`（IndexedDB 需要）即可。

---

## 三、数据迁移（旧 SQLite → 新纯前端）

旧版本的数据在 `prisma/dev.db`（仓库里还留着，`prisma/backups/` 也有备份）。如果要把旧数据搬进浏览器：

1. 用 Prisma Studio 或 sqlite 打开 `dev.db`，导出 `Plan / Task / Course / FinanceEntry / MemoryItem / Goal / TimetableSetting`；
2. 按 `src/lib/local/types.ts` 的字段拼成一份 `AppData` JSON；
3. 在浏览器控制台执行：

```js
const data = { /* 上面的 JSON */ };
localStorage.setItem("teen-plan:app", JSON.stringify({ data, savedAt: new Date().toISOString() }));
location.reload(); // 下次载入时会自动从 localStorage 搬进 IndexedDB
```

> 这一步以后可以做成页面上的「导入旧数据」按钮，需要的话再加。
