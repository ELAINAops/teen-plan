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
  const compact = text.replace(/\s+/g, "").replace(/[—–~～至]/g, "-");
  const odd = compact.includes("单周") || /\(\s*单\s*\)/.test(compact) || compact.includes("单)");
  const even = compact.includes("双周") || /\(\s*双\s*\)/.test(compact) || compact.includes("双)");

  // 一门课可能分好几段：「3-6周,8-18周」「1-8周、10-16周」「1,3,5周」
  // 以「周」切开，取每段结尾的数字串，再拼起来。
  const groups: string[] = [];
  const parts = compact.split("周");
  for (let index = 0; index < parts.length - 1; index += 1) {
    const tail = parts[index].match(/[\d,\-、，]+$/)?.[0] ?? "";
    const cleaned = tail.replace(/^[,、，-]+/, "").replace(/[,、，]/g, "、");
    if (/\d/.test(cleaned)) groups.push(cleaned);
  }
  if (!groups.length) return null;

  const suffix = odd ? " 单周" : even ? " 双周" : "";
  return `${groups.join("、")}周${suffix}`;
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

/** 从教务页面里读出「当前第几周」：正方用隐藏域 dqzc，页头还会写「…学年第 1 学期第 14 周」 */
/** 教务页面是「周课表」还是「全部课表」：周课表只包含当前这一周的课，其它周次（单周/双周/前半学期）看不到 */
export function isSingleWeekPage(html: string): boolean {
  const weekTable = /<table[^>]*id=["']zkb["'][^>]*>/.test(html);
    // 全部课表表格必须紧跟在 #qbkb 容器里；别用贪婪的「后面某处有 <table」把 JS 模板误判进来
  const allTab = /id=["']qbkb["'][^>]*>\s*<table/i.test(html);
  const hasWeekTitle = /第\s*\d{1,2}\s*周/.test(html);
  // 只有周课表、没有全部课表表格、又带「第N周」标题 → 就是周课表
  return weekTable && !allTab && hasWeekTitle;
}
export function parseTermWeek(html: string): { week: number | null; label: string | null } {
  const hidden = /name=["']dqzc["'][^>]*value=["'](\d+)["']/i.exec(html) ?? /value=["'](\d+)["'][^>]*id=["']dqzc["']/i.exec(html);
  const week = hidden ? Number(hidden[1]) : null;

  const title = /(\d{4}\s*[-–—]\s*\d{4}\s*学年[^<]{0,20}?学期)[^<]{0,10}?第\s*(\d{1,2})\s*周/.exec(html);
  const label = title ? `${title[1].replace(/\s+/g, "")}第${title[2]}周` : null;
  const fallbackWeek = week ?? (title ? Number(title[2]) : null);

  return { week: fallbackWeek && fallbackWeek >= 1 && fallbackWeek <= 60 ? fallbackWeek : null, label };
}

export function parseSchedule(html: string): ParsedCourse[] {
  const tables = parseTables(html);
  const courses = new Map<string, ParsedCourse>();

  for (const table of tables) {
    parseGridTable(table, courses);
  }

  // 有些学校（尤其是慕课 / 自选课 / 实践环节）把课放在下面一张「课程列表」里：
  // 课程名称 | 教师 | 周次 | 节次 | 地点，没有周一到周日的表头，单独解析一遍。
  for (const table of tables) {
    parseListTable(table, courses);
  }

  return [...courses.values()].sort(
    (a, b) => a.weekday - b.weekday || a.startPeriod - b.startPeriod || a.name.localeCompare(b.name),
  );
}

function addCourse(courses: Map<string, ParsedCourse>, course: ParsedCourse) {
  const id = `${course.name}|${course.weekday}|${course.startPeriod}|${course.endPeriod}`;
  const existing = courses.get(id);
  if (existing) {
    if (course.weeks && existing.weeks && !existing.weeks.includes(course.weeks)) {
      existing.weeks = `${existing.weeks}、${course.weeks}`;
    } else if (course.weeks && !existing.weeks) {
      existing.weeks = course.weeks;
    }
    if (!existing.teacher && course.teacher) existing.teacher = course.teacher;
    if (!existing.room && course.room) existing.room = course.room;
    return;
  }
  courses.set(id, course);
}

function parseGridTable(table: Table, courses: Map<string, ParsedCourse>) {
  const header = findHeader(table);
  if (!header) return;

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
      const end = Math.min(Math.max(endPeriodFromRow, start + cell.rowspan - 1), 24);

      addCourse(courses, {
        ...parsed,
        weekday,
        startPeriod: start,
        endPeriod: end,
      });
    }
  }
}

const LIST_HEADERS = {
  name: /(课程名称|课程名|课程|教学班)/,
  weeks: /(周次|周数|上课周|起止周)/,
  time: /(节次|时间|上课时间|上课节次)/,
  day: /(星期|周几|上课日|上课星期)/,
  room: /(教室|地点|上课地点|场地)/,
  teacher: /(教师|老师|任课)/,
};

/** 「课程列表」式表格：没有星期表头，靠「节次/时间」列里的「周一第1-2节」定位。 */
function parseListTable(table: Table, courses: Map<string, ParsedCourse>) {
  type Columns = {
    name?: number;
    weeks?: number;
    time?: number;
    day?: number;
    room?: number;
    teacher?: number;
  };
  let headerRow = -1;
  let columns: Columns | null = null;

  for (let rowIndex = 0; rowIndex < Math.min(table.grid.length, 6); rowIndex += 1) {
    const row = table.grid[rowIndex] ?? [];
    const found: Columns = {};
    row.forEach((cell, col) => {
      if (!cell) return;
      const text = cell.text;
      if (found.name === undefined && LIST_HEADERS.name.test(text) && !LIST_HEADERS.time.test(text)) {
        found.name = col;
        return;
      }
      if (found.time === undefined && LIST_HEADERS.time.test(text)) {
        found.time = col;
        return;
      }
      if (found.day === undefined && LIST_HEADERS.day.test(text)) {
        found.day = col;
        return;
      }
      if (found.weeks === undefined && LIST_HEADERS.weeks.test(text)) {
        found.weeks = col;
        return;
      }
      if (found.room === undefined && LIST_HEADERS.room.test(text)) {
        found.room = col;
        return;
      }
      if (found.teacher === undefined && LIST_HEADERS.teacher.test(text)) {
        found.teacher = col;
      }
    });
    const score = Object.keys(found).length;
    if (score >= 2 && (found.time !== undefined || found.day !== undefined)) {
      headerRow = rowIndex;
      columns = found;
      break;
    }
  }

  if (!columns || headerRow < 0) return;

  for (let rowIndex = headerRow + 1; rowIndex < table.grid.length; rowIndex += 1) {
    const row = table.grid[rowIndex] ?? [];
    const cellAt = (index?: number) => (index === undefined ? null : row[index] ?? null);
    if (columns.name === undefined) continue;

    const nameCell = cellAt(columns.name);
    const name = (nameCell?.lines[0] ?? nameCell?.text ?? "").trim();
    if (!name || /^(合计|备注|说明|课程名称)/.test(name)) continue;

    const timeText = cellAt(columns.time)?.text ?? "";
    const dayText = cellAt(columns.day)?.text ?? "";
    const weeksText = cellAt(columns.weeks)?.text ?? "";
    const weeks = normalizeWeeks(weeksText) ?? (weeksText ? weeksText.replace(/\s+/g, "") : null);
    const room = cellAt(columns.room)?.text ?? null;
    const teacher = cellAt(columns.teacher)?.text ?? null;

    // 一行里可能写了多个上课时间：「周一第1-2节、周三第3-4节」
    const slots = timeText.split(/[，,、;；/]/).map((part) => part.trim()).filter(Boolean);
    const targets = slots.length ? slots : [timeText];

    let added = false;
    for (const slot of targets) {
      const weekday = weekdayOf(slot) ?? weekdayOf(dayText);
      const range = periodRangeOf(slot);
      if (!weekday || !range) continue;
      addCourse(courses, {
        name,
        weekday,
        startPeriod: range.start,
        endPeriod: range.end,
        weeks,
        room,
        teacher,
      });
      added = true;
    }

    // 只有星期列、节次写在别的列里时，退回整行文本推断
    if (!added) {
      const rowText = row.filter(Boolean).map((cell) => cell!.text).join(" ");
      const weekday = weekdayOf(rowText);
      const range = periodRangeOf(rowText);
      if (weekday && range) {
        addCourse(courses, {
          name,
          weekday,
          startPeriod: range.start,
          endPeriod: range.end,
          weeks,
          room,
          teacher,
        });
      }
    }
  }
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABEL[weekday - 1] ?? `周${weekday}`;
}
