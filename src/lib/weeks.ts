/** 课表周次解析：把「1-16 周」「3-15 周 单周」这类文本换算成“这一周上不上”。 */

export type WeekRule = {
  ranges: { start: number; end: number }[];
  parity: "all" | "odd" | "even";
};

const DIGITS = /\d+/g;

/** 解析周次文本；返回 null 表示这门课每周都有 */
export function parseWeeks(text: string | null | undefined): WeekRule | null {
  if (!text) return null;
  const normalized = text
    .replace(/\s+/g, "")
    .replace(/[—–~～至]/g, "-")
    .replace(/第/g, "")
    .replace(/周|星期|礼拜/g, "");

  const numbers = normalized.match(DIGITS)?.map(Number) ?? [];
  if (!numbers.length) return null;

  const parity = normalized.includes("单")
    ? "odd"
    : normalized.includes("双")
      ? "even"
      : "all";

  const ranges: { start: number; end: number }[] = [];
  for (let i = 0; i < numbers.length; i += 2) {
    const start = numbers[i];
    const end = numbers[i + 1] ?? numbers[i];
    if (!Number.isFinite(start)) continue;
    ranges.push({ start: Math.min(start, end), end: Math.max(start, end) });
  }

  return ranges.length ? { ranges, parity } : null;
}

/** 这门课在第 week 周上不上 */
export function runsInWeek(weeks: string | null | undefined, week: number): boolean {
  const rule = parseWeeks(weeks);
  if (!rule) return true;
  const inside = rule.ranges.some((range) => week >= range.start && week <= range.end);
  if (!inside) return false;
  if (rule.parity === "odd") return week % 2 === 1;
  if (rule.parity === "even") return week % 2 === 0;
  return true;
}

/** 把周次文本压成一句人话，例如「第 1–16 周（单周）」 */
export function describeWeeks(text: string | null | undefined): string {
  if (!text) return "每周";
  const rule = parseWeeks(text);
  if (!rule) return text;
  const body = rule.ranges.map((range) => `第 ${range.start}–${range.end} 周`).join("、");
  if (rule.parity === "odd") return `${body}（单周）`;
  if (rule.parity === "even") return `${body}（双周）`;
  return body;
}
