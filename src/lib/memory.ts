import type { MemoryItem } from "./local/types";

export type MemoryGroup = {
  /** 2026-12 */
  key: string;
  /** 2026 年 12 月 */
  label: string;
  items: MemoryItem[];
};

export type MemoryPayload = {
  year: number;
  /** 有记录的年份，倒序 */
  years: number[];
  summary: { done: number; dropped: number; total: number };
  groups: MemoryGroup[];
};

/** 2026-12 */
export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** 2026 年 12 月 */
export function monthLabel(date: Date): string {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

/** 12/08 */
export function dayLabel(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
}

/** 按月份分组，新的在前；同一个月里也按时间倒序 */
export function groupByMonth(items: MemoryItem[]): MemoryGroup[] {
  const groups = new Map<string, MemoryGroup>();

  for (const item of items) {
    const date = new Date(item.occurredAt);
    const key = monthKey(date);
    const group = groups.get(key);
    if (group) {
      group.items.push(item);
    } else {
      groups.set(key, { key, label: monthLabel(date), items: [item] });
    }
  }

  return [...groups.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([, group]) => ({
      ...group,
      items: group.items.sort((a, b) => +new Date(b.occurredAt) - +new Date(a.occurredAt)),
    }));
}

/** 做完 / 放下的数量，手写的那条不计入 */
export function summarize(items: MemoryItem[]) {
  let done = 0;
  let dropped = 0;
  for (const item of items) {
    if (item.kind === "done") done += 1;
    else if (item.kind === "dropped") dropped += 1;
  }
  return { done, dropped, total: items.length };
}
