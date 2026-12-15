// 把项目根目录的静态产物 out/ 复制到 desktop/renderer，供 Electron 打包使用
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(here, "..");
const rootDir = path.resolve(desktopDir, "..");
const outDir = path.join(rootDir, "out");
const targetDir = path.join(desktopDir, "renderer");

if (!fs.existsSync(path.join(outDir, "index.html"))) {
  console.error("找不到 out/index.html，请先在项目根目录执行 npm run build");
  process.exit(1);
}

fs.rmSync(targetDir, { recursive: true, force: true });
fs.cpSync(outDir, targetDir, { recursive: true });
console.log(`已复制静态站点：${outDir} -> ${targetDir}`);
