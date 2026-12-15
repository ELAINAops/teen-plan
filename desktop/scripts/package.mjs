// 打包 Windows 桌面版：
// 1) 把项目根目录 out/ 复制到 desktop/renderer
// 2) 用 @electron/packager 生成 release/TEEN PLAN-win32-x64/TEEN PLAN.exe
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(here, "..");
const rootDir = path.resolve(desktopDir, "..");
const outDir = path.join(rootDir, "release");

function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: desktopDir });
  if (result.status !== 0) {
    console.error(`命令失败（退出码 ${result.status}）：node ${args.join(" ")}`);
    process.exit(result.status ?? 1);
  }
}

// 1. 准备 renderer
run([path.join(here, "prepare.mjs")]);

if (!fs.existsSync(path.join(desktopDir, "icon.ico"))) {
  console.error("缺少 desktop/icon.ico");
  process.exit(1);
}

const packagerBin = path.join(
  desktopDir,
  "node_modules",
  "@electron",
  "packager",
  "bin",
  "electron-packager.mjs",
);
if (!fs.existsSync(packagerBin)) {
  console.error("还未安装 @electron/packager，请先在 desktop 目录执行 npm install");
  process.exit(1);
}

// 2. 打包
run([
  packagerBin,
  ".",
  "TEEN PLAN",
  "--platform=win32",
  "--arch=x64",
  `--out=${outDir}`,
  "--overwrite",
  "--icon=icon.ico",
  "--asar",
  "--prune=true",
  "--ignore=^/scripts($|/)",
  "--ignore=^/release($|/)",
]);

const exe = path.join(outDir, "TEEN PLAN-win32-x64", "TEEN PLAN.exe");
if (!fs.existsSync(exe)) {
  console.error("没有找到打包产物：", exe);
  process.exit(1);
}
const size = fs.statSync(exe).size;
console.log(`\n打包完成：${exe}（exe ${(size / 1024 / 1024).toFixed(2)} MB）`);
