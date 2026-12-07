/** 课程表里用到的日期计算：统一用「YYYY-MM-DD」字符串，内部按 UTC 算，避免时区偏移。 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type DayLabel = { label: string; iso: string; isToday: boolean };

function pad(value: number): string {
  return `${value}`.padStart(2, "0");
}

/** 上海时间的“今天”，返回 YYYY-MM-DD */
export function todayISO(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "01";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

/** YYYY-MM-DD → UTC 毫秒（当天 00:00） */
export function isoToTime(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

/** UTC 毫秒 → YYYY-MM-DD */
export function timeToISO(time: number): string {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** 某天所在那一周的周一 */
export function mondayOf(iso: string): string {
  const time = isoToTime(iso);
  const weekday = new Date(time).getUTCDay() || 7; // 1 = 周一 … 7 = 周日
  return timeToISO(time - (weekday - 1) * DAY_MS);
}

export function addDays(iso: string, days: number): string {
  return timeToISO(isoToTime(iso) + days * DAY_MS);
}

/** 两个日期相差几天（to - from） */
export function diffDays(from: string, to: string): number {
  return Math.round((isoToTime(to) - isoToTime(from)) / DAY_MS);
}

/** 「12月7日」 */
export function formatMonthDay(iso: string): string {
  const date = new Date(isoToTime(iso));
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

/** 「12月7日 – 12月13日」 */
export function formatWeekRange(mondayISO: string): string {
  return `${formatMonthDay(mondayISO)} – ${formatMonthDay(addDays(mondayISO, 6))}`;
}

/** 一周七天（周一到周日）的日期标签 */
export function weekDayLabels(mondayISO: string): DayLabel[] {
  const today = todayISO();
  return Array.from({ length: 7 }, (_, index) => {
    const iso = addDays(mondayISO, index);
    return { iso, label: formatMonthDay(iso), isToday: iso === today };
  });
}

/** 第 N 周（以 termStart 所在周为第 1 周）的周一 */
export function mondayOfWeek(termStartISO: string, week: number): string {
  return addDays(mondayOf(termStartISO), (week - 1) * 7);
}

/** 某天是第几周（可能 <= 0，表示学期还没开始） */
export function weekOfDay(termStartISO: string, iso: string): number {
  return Math.floor(diffDays(mondayOf(termStartISO), mondayOf(iso)) / 7) + 1;
}
