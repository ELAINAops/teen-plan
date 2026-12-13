/**
 * 一天的课表节次。
 * DEFAULT_PERIODS 是 12 节的默认时间；用户可以：
 *  1. 点第一列自定义某一节的上下课时间（存 PeriodTime 表）；
 *  2. 点表格最后一行的 ＋ 增加节次（总节数存 TimetableSetting 表）。
 * 新加出来的节次默认没有时间，显示「待设置」，点开滚轮设置即可。
 */

export type Period = { index: number; start: string | null; end: string | null };

/** 默认时间（用户没改过时用它） */
export const DEFAULT_PERIODS: readonly { index: number; start: string; end: string }[] = [
  { index: 1, start: "08:30", end: "09:15" },
  { index: 2, start: "09:20", end: "10:05" },
  { index: 3, start: "10:25", end: "11:15" },
  { index: 4, start: "11:20", end: "12:00" },
  { index: 5, start: "13:30", end: "14:15" },
  { index: 6, start: "14:20", end: "15:05" },
  { index: 7, start: "15:20", end: "16:05" },
  { index: 8, start: "16:10", end: "16:50" },
  { index: 9, start: "18:30", end: "19:15" },
  { index: 10, start: "19:20", end: "20:05" },
  { index: 11, start: "20:10", end: "20:55" },
  { index: 12, start: "21:00", end: "21:45" },
];

/** 兼容旧代码里的 PERIODS 引用 */
export const PERIODS = DEFAULT_PERIODS;

export const PERIOD_COUNT = DEFAULT_PERIODS.length;
/** 课程表最少 12 节、最多 24 节 */
export const MIN_PERIODS = 12;
export const MAX_PERIODS = 24;

/** 第 index 节的默认时间；超过 12 节的新节次默认「待设置」 */
export function defaultPeriod(index: number): Period {
  const preset = DEFAULT_PERIODS[index - 1];
  if (preset) return { ...preset };
  return { index, start: null, end: null };
}

/** 按总数拼出完整的节次列表：本地数据里有自定义的用自定义，没有的用默认值 */
export function buildPeriods(
  count: number,
  rows: { index: number; startMin: number; endMin: number }[],
): Period[] {
  const map = new Map(rows.map((row) => [row.index, row]));
  return Array.from({ length: count }, (_, i) => {
    const index = i + 1;
    const row = map.get(index);
    if (row) return { index, start: toTime(row.startMin), end: toTime(row.endMin) };
    return defaultPeriod(index);
  });
}

/**
 * 给「待设置」的节次一个建议时间：紧接在上一节下课之后，45 分钟一节。
 * 如果已经排到 23:59 以后，就退回到当天能放下的一段时间。
 */
export function suggestPeriodTime(periods: Period[]) {
  const last = [...periods].reverse().find((period) => period.end);
  const base = last?.end ? toMinutes(last.end) : 8 * 60;
  const start = Math.min(base + 5, 24 * 60 - 50);
  return { start: toTime(start), end: toTime(start + 45) };
}

export const WEEKDAYS = [
  { value: 1, label: "周一", weekend: false },
  { value: 2, label: "周二", weekend: false },
  { value: 3, label: "周三", weekend: false },
  { value: 4, label: "周四", weekend: false },
  { value: 5, label: "周五", weekend: false },
  { value: 6, label: "周六", weekend: true },
  { value: 7, label: "周日", weekend: true },
] as const;

/** "08:30" -> 510（距离零点的分钟数） */
export function toMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

/** 510 -> "08:30"；支持 24:00，所以是 h*60+min。 */
export function toTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** 兼容旧调用：按默认 12 节合并 */
export function mergePeriods(rows: { index: number; startMin: number; endMin: number }[]) {
  return buildPeriods(DEFAULT_PERIODS.length, rows);
}
