// 本地预览 out/ 静态产物：node scripts/serve-out.mjs [port]
// 不依赖任何第三方包；/courses 这类没有扩展名的路径会回退到 courses/index.html。
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(process.cwd(), "out");
const port = Number(process.argv[2] ?? process.env.PORT ?? 3100);

if (!existsSync(root)) {
  console.error("找不到 out/，先运行 npm run build");
  process.exit(1);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0] ?? "/");
  const safe = normalize(clean).replace(/^(\.\.[/\\])+/, "");
  const target = join(root, safe);

  if (!target.startsWith(root)) return null;
  if (existsSync(target) && statSync(target).isFile()) return target;
  if (existsSync(target) && statSync(target).isDirectory()) {
    const index = join(target, "index.html");
    if (existsSync(index)) return index;
  }
  const withHtml = `${target}.html`;
  if (existsSync(withHtml)) return withHtml;
  return null;
}

createServer((request, response) => {
  const file = resolveFile(request.url ?? "/") ?? join(root, "index.html");
  const type = MIME[extname(file).toLowerCase()] ?? "application/octet-stream";

  response.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": file.includes("_next/static") ? "public, max-age=31536000, immutable" : "no-cache",
  });
  createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => {
  console.log(`TEEN PLAN 静态预览： http://127.0.0.1:${port}`);
});
