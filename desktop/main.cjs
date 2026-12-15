// TEEN PLAN 桌面版外壳：把 ../out 静态产物放进自定义协议 teenplan://app/
// 用自定义协议（而不是 file://）是为了让数据停留在稳定的源里，IndexedDB / localStorage 每次启动都能读到同一份。
const { app, BrowserWindow, Menu, protocol, shell } = require("electron");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");

const APP_ORIGIN = "teenplan://app";
const RENDERER_DIR = path.join(__dirname, "renderer");

// 测试或需要隔离数据目录时可用：TEENPLAN_USER_DATA=<目录>
if (process.env.TEENPLAN_USER_DATA) {
  app.setPath("userData", process.env.TEENPLAN_USER_DATA);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
};

// 必须在 app ready 之前注册：standard + secure 让 teenplan://app 像一个正常站点（支持 IndexedDB / fetch 等）
protocol.registerSchemesAsPrivileged([
  {
    scheme: "teenplan",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function resolveRendererFile(pathname) {
  let rel = pathname.replace(/^\/+/, "");
  if (rel === "") rel = "index.html";
  rel = rel.replace(/\/+$/, "");
  const base = path.resolve(RENDERER_DIR);
  const candidates = [rel, `${rel}.html`, path.join(rel, "index.html")];
  for (const candidate of candidates) {
    const full = path.resolve(base, candidate);
    if (full !== base && !full.startsWith(base + path.sep)) continue;
    try {
      if (fs.statSync(full).isFile()) return full;
    } catch {
      // 继续尝试下一个候选路径
    }
  }
  return null;
}

function registerProtocol() {
  protocol.handle("teenplan", async (request) => {
    let pathname = "/";
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response("Bad request", { status: 400 });
    }
    const file = resolveRendererFile(pathname);
    if (!file) {
      const notFound = path.join(RENDERER_DIR, "404.html");
      if (fs.existsSync(notFound)) {
        return new Response(await fsp.readFile(notFound), {
          status: 404,
          headers: { "Content-Type": MIME[".html"] },
        });
      }
      return new Response("Not found", { status: 404 });
    }
    const data = await fsp.readFile(file);
    return new Response(data, {
      headers: {
        "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": "no-cache",
      },
    });
  });
}

function buildMenu() {
  const template = [
    {
      label: "TEEN PLAN",
      submenu: [
        { role: "reload", label: "刷新" },
        { role: "forceReload", label: "强制刷新" },
        { role: "toggleDevTools", label: "开发者工具" },
        { type: "separator" },
        { role: "togglefullscreen", label: "全屏" },
        { type: "separator" },
        { role: "quit", label: "退出" },
      ],
    },
    {
      label: "编辑",
      submenu: [
        { role: "undo", label: "撤销" },
        { role: "redo", label: "重做" },
        { type: "separator" },
        { role: "cut", label: "剪切" },
        { role: "copy", label: "复制" },
        { role: "paste", label: "粘贴" },
        { role: "selectAll", label: "全选" },
      ],
    },
    {
      label: "窗口",
      submenu: [{ role: "minimize", label: "最小化" }, { role: "close", label: "关闭" }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const capturePath = process.env.TEENPLAN_CAPTURE || "";
  const win = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: !capturePath,
    title: "TEEN PLAN",
    backgroundColor: "#c9f3f9",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once("ready-to-show", () => {
    if (!capturePath) win.show();
  });

  // 站内跳转留在 teenplan:// 里；外部链接交给系统浏览器
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(APP_ORIGIN)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    }
  });

  const route = process.env.TEENPLAN_ROUTE || "/";
  const target = `${APP_ORIGIN}${route.startsWith("/") ? route : `/${route}`}`;

  if (capturePath) {
    win.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        try {
          // 测试用：读写一个 localStorage 探针，配合 TEENPLAN_USER_DATA 可验证重启后数据仍在
          if (process.env.TEENPLAN_PROBE) {
            const before = await win.webContents.executeJavaScript("localStorage.getItem('__teenplan_probe')");
            const now = Date.now();
            await win.webContents.executeJavaScript(`localStorage.setItem('__teenplan_probe', '${now}')`);
            console.log("PROBE", JSON.stringify({ before, now }));
            fs.appendFileSync(`${capturePath}.probe.txt`, `${JSON.stringify({ before, now })}\n`);
          }
          // 等页面从骨架切到真实内容、且启动动画结束，最多等 12 秒
          let sawSplash = false;
          for (let i = 0; i < 60; i += 1) {
            const state = await win.webContents.executeJavaScript(
              "({ loading: document.body.innerText.includes('正在准备') || document.body.innerText.includes('加载中'), splash: !!document.querySelector('[data-splash]') })",
            );
            if (state.splash) sawSplash = true;
            if (!state.loading && !state.splash) break;
            await new Promise((resolve) => setTimeout(resolve, 200));
          }
          const image = await win.webContents.capturePage();
          fs.writeFileSync(capturePath, image.toPNG());
          const info = await win.webContents.executeJavaScript(
            "({ title: document.title, path: location.pathname, text: document.body.innerText.length, preview: document.body.innerText.slice(0, 80) })",
          );
          console.log("CAPTURE_OK", JSON.stringify({ path: capturePath, size: image.getSize(), sawSplash, ...info }));
        } catch (error) {
          console.error("CAPTURE_FAILED", error);
          process.exitCode = 1;
        } finally {
          app.quit();
        }
      }, 800);
    });
  }

  void win.loadURL(target);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const windows = BrowserWindow.getAllWindows();
    const win = windows[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.elainaword.teenplan");
    registerProtocol();
    buildMenu();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
