/** 纯前端数据层的类型定义：所有内容都存在浏览器本地，结构按「一个 JSON」设计。 */

export type Course = {
  id: string;
  name: string;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  weeks: string | null;
  room: string | null;
  teacher: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
};

export type TaskStage = "start" | "ongoing" | "finish";

export type Task = {
  id: string;
  title: string;
  stage: TaskStage;
  done: boolean;
  /** 计划截止时间（YYYY-MM-DD）；列表按它从近到远排 */
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type FinanceEntry = {
  id: string;
  kind: "income" | "expense";
  amountCents: number;
  note: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
};

export type PlanKind = "plan" | "study" | "travel" | "love" | "finance";
/** 普通计划再分两种：习惯计划（默认，没有截止日期/勾选框）与目的计划（有截止日期，可打勾完成） */
export type PlanMode = "habit" | "goal";
export type PlanStatus = "active" | "done" | "archived";
export type PlanOutcome = "done" | "dropped";

export type Plan = {
  id: string;
  title: string;
  description: string | null;
  kind: PlanKind;
  mode: PlanMode;
  category: string;
  status: PlanStatus;
  outcome: PlanOutcome | null;
  dropNote: string | null;
  completedAt: string | null;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
  tasks: Task[];
  entries: FinanceEntry[];
};

import type { MemoryKind, Mood } from "@/lib/constants";

export type { MemoryKind, Mood };

export type MemoryItem = {
  id: string;
  planId: string | null;
  kind: MemoryKind;
  titleSnapshot: string;
  progressDone: number;
  progressTotal: number;
  note: string | null;
  mood: Mood | null;
  /** 回忆照片（压缩后的 JPEG data URL）；没有就是 null */
  photo: string | null;
  occurredAt: string;
};

/** 课表设置：节数、每节课的时间、学期第一周的周一 */
export type TimetableSettings = {
  periodCount: number;
  /** key 是第几节（字符串），值是这一节的上下课时间 */
  periodTimes: Record<string, { start: string; end: string }>;
  termStart: string | null;
};

export type Goal = { text: string; updatedAt: string };

export type AppData = {
  version: 1;
  goal: Goal | null;
  settings: TimetableSettings;
  courses: Course[];
  plans: Plan[];
  memories: MemoryItem[];
  updatedAt: string;
};

export function emptyData(): AppData {
  const now = new Date().toISOString();
  return {
    version: 1,
    goal: null,
    settings: { periodCount: 12, periodTimes: {}, termStart: null },
    courses: [],
    plans: [],
    memories: [],
    updatedAt: now,
  };
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
