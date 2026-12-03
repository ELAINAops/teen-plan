/**
 * 从教务系统的课表页 HTML 里解析出课程。
 *
 * 目标是「常见格式能用」而不是覆盖所有学校：
 * - 表头里有 周一…周日 / 星期一…星期日
 * - 行首是「第 N 节」或「N」，或者按行号推断节次
 * - 单元格里是课程名 + 周次 + 教师 + 地点（用 <br> 分行最常见）
 */

import { parseTables, type Table, type TableCell } from "./html";

export type ParsedCourse = {
  name: string;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  weeks: string | null;
  room: string | null;
  teacher: string | null;
};

const WEEKDAY_LABEL = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

const WEEKDAY_PATTERN = /(?:星期|周|礼拜)\s*([一二三四五六日天1-7])/;
const PERIOD_PATTERN = /第?\s*(\d{1,2})\s*(?:[-–~]\s*(\d{1,2}))?\s*节/;
const WEEK_PATTERN = /(\d{1,2})\s*(?:[-–~]\s*(\d{1,2}))?\s*周/;
const ROOM_HINTS = /(楼|室|教室|机房|实验|校区|馆|场|房|座位|东|西|南|北|区)/;
/** 「教一101」「B204」「实验楼302」这类带数字的地点 */
const ROOM_LIKE = /^[A-Za-z\u4e00-\u9fa5]{0,4}[-－]?\d{1,4}([-－]\d{1,3})?$|(楼|室|馆|场|房|区|号).*\d|\d.*(楼|室|馆|场|房|区|号)/;
const IGNORE_CELL = /^(上午|下午|中午|晚上|早晨|课间|休息|备注|时间)$/;

function weekdayOf(text: string): number | null {
  const match = text.match(WEEKDAY_PATTERN);
  if (!match) return null;
  const token = match[1];
  const digits: Record<string, number> = { "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7 };
  if (digits[token]) return digits[token];
  const index = "一二三四五六日天".indexOf(token);
  if (index < 0) return null;
  return index === 6 ? 7 : index + 1;
}

function periodRangeOf(text: string): { start: number; end: number } | null {
  const match = text.match(PERIOD_PATTERN);
  if (match) {
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start >= 1 && start <= 24 && end >= start && end <= 24) return { start, end };
  }
  const plain = text.match(/^(\d{1,2})$/);
  if (plain) {
    const value = Number(plain[1]);
    if (value >= 1 && value <= 24) return { start: value, end: value };
  }
  return null;
}

function normalizeWeeks(text: string): string | null {
  const compact = text.replace(/\s+/g, "");
  const match = compact.match(/(\d{1,2}(?:\s*[-–~,，、]\s*\d{1,2})*)\s*周/);
  if (!match) return null;
  const odd = compact.includes("单周") || /\(\s*单\s*\)/.test(compact) || compact.includes("单)");
  const even = compact.includes("双周") || /\(\s*双\s*\)/.test(compact) || compact.includes("双)");
  const suffix = odd ? " 单周" : even ? " 双周" : "";
  return `${match[1].replace(/[–~]/g, "-")}周${suffix}`;
}

/** 把单元格里的一行行文字拆成 课程名 / 周次 / 教师 / 地点。 */
function parseCellLines(lines: string[]): Omit<ParsedCourse, "weekday" | "startPeriod" | "endPeriod"> | null {
  const cleaned = lines
    .map((line) => line.replace(/^[◆◇●○·•*\-–—\s]+/, "").trim())
    .filter((line) => line && !IGNORE_CELL.test(line));
  if (!cleaned.length) return null;

  let name = "";
  let weeks: string | null = null;
  const teachers: string[] = [];
  const rooms: string[] = [];

  for (const line of cleaned) {
    const week = normalizeWeeks(line);
    if (week && !weeks) {
      weeks = week;
      // 「高等数学(1-16周)」这种把课名和周次写在一行的
      const before = line.split(/[（(]/)[0].trim();
      if (!name && before && before.length <= 30 && !WEEK_PATTERN.test(before)) name = before;
      continue;
    }
    if (WEEK_PATTERN.test(line) && !weeks) {
      weeks = normalizeWeeks(line) ?? line.replace(/\s+/g, "");
      continue;
    }
    if (!name) {
      name = line;
      continue;
    }
    if (ROOM_HINTS.test(line) || ROOM_LIKE.test(line)) {
      rooms.push(line);
      continue;
    }
    if (/老师|教师|教授|讲师|助教/.test(line)) {
      teachers.push(line.replace(/[（(].*?[)）]/g, "").trim());
      continue;
    }
    // 前面的短行当老师，老师已经有了就当地点
    if (!teachers.length && line.replace(/\s/g, "").length <= 8) teachers.push(line);
    else rooms.push(line);
  }

  if (!name) name = cleaned[0];
  if (!name) return null;

  return {
    name: name.replace(/\s*[（(]\s*\d{1,2}\s*[-–~]\s*\d{1,2}\s*周\s*[)）]\s*$/, "").trim(),
    weeks,
    teacher: teachers[0] ?? null,
    room: rooms[0] ?? null,
  };
}

function findHeader(table: Table): { rowIndex: number; columns: Map<number, number> } | null {
  for (let rowIndex = 0; rowIndex < Math.min(table.grid.length, 8); rowIndex += 1) {
    const row = table.grid[rowIndex] ?? [];
    const columns = new Map<number, number>();
    row.forEach((cell, col) => {
      if (!cell) return;
      const weekday = weekdayOf(cell.text);
      if (weekday) columns.set(col, weekday);
    });
    if (columns.size >= 5) return { rowIndex, columns };
  }
  return null;
}

function cellKey(cell: TableCell): string {
  return `${cell.row}:${cell.col}`;
}

export function parseSchedule(html: string): ParsedCourse[] {
  const tables = parseTables(html);
  const courses = new Map<string, ParsedCourse>();

  for (const table of tables) {
    const header = findHeader(table);
    if (!header) continue;

    const seen = new Set<string>();
    let inferredPeriod = 0;

    for (let rowIndex = header.rowIndex + 1; rowIndex < table.grid.length; rowIndex += 1) {
      const row = table.grid[rowIndex] ?? [];
      const first = row.find((cell) => cell);
      const range = first ? periodRangeOf(first.text) : null;
      if (range) inferredPeriod = range.start;
      const startPeriod = range?.start ?? Math.min(inferredPeriod + 1, 24);
      const endPeriodFromRow = range?.end ?? startPeriod;
      if (!range) inferredPeriod = startPeriod;

      for (const [col, weekday] of header.columns) {
        const cell = row[col];
        if (!cell || cell === first) continue;
        if (cell.row !== rowIndex) continue; // 只处理从本行开始、且不是别行跨下来的格
        const key = cellKey(cell);
        if (seen.has(key)) continue;
        seen.add(key);

        const parsed = parseCellLines(cell.lines);
        if (!parsed) continue;
        if (/^(星期|周|节次|时间|课程表)/.test(parsed.name)) continue;

        const start = startPeriod;
        const end = Math.min(
          Math.max(endPeriodFromRow, start + cell.rowspan - 1),
          24,
        );
        const id = `${parsed.name}|${weekday}|${start}|${end}`;
        const existing = courses.get(id);
        if (existing) {
          if (parsed.weeks && existing.weeks && !existing.weeks.includes(parsed.weeks)) {
            existing.weeks = `${existing.weeks}、${parsed.weeks}`;
          }
          continue;
        }

        courses.set(id, {
          ...parsed,
          weekday,
          startPeriod: start,
          endPeriod: end,
        });
      }
    }
  }

  return [...courses.values()].sort(
    (a, b) => a.weekday - b.weekday || a.startPeriod - b.startPeriod || a.name.localeCompare(b.name),
  );
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABEL[weekday - 1] ?? `周${weekday}`;
}
