// 把 SQLite 数据库复制一份到 prisma/backups/，文件名叫 dev-YYYYMMDD-HHmmss.db。
// 用法：npm run db:backup
import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const source = join(root, "prisma", "dev.db");
const backupDir = join(root, "prisma", "backups");

const stamp = new Date()
  .toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" })
  .replace(/[-: ]/g, "")
  .replace(/(\d{8})(\d{6})/, "$1-$2");

mkdirSync(backupDir, { recursive: true });
const target = join(backupDir, `dev-${stamp}.db`);
copyFileSync(source, target);

// 只留最近 20 份，别把硬盘塞满
const files = readdirSync(backupDir)
  .filter((name) => name.endsWith(".db"))
  .map((name) => ({ name, time: statSync(join(backupDir, name)).mtimeMs }))
  .sort((a, b) => b.time - a.time);

for (const file of files.slice(20)) {
  unlinkSync(join(backupDir, file.name));
}

console.log(`备份完成：${target}`);
console.log(`共保留 ${Math.min(files.length, 20)} 份备份（prisma/backups/）`);
