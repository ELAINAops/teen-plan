"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { colorOf, randomColorKey } from "@/lib/course-colors";
import { isPlanKind } from "@/lib/plan-kinds";
import { MAX_PERIODS, MIN_PERIODS } from "@/lib/periods";
import {
  groupByMonth,
  summarize,
  type MemoryGroup,
  type MemoryPayload,
} from "@/lib/memory";
import { loadData, parseBackup, saveData, serialize } from "./storage";
import {
  emptyData,
  uid,
  type AppData,
  type Course,
  type FinanceEntry,
  type MemoryItem,
  type MemoryKind,
  type Mood,
  type Plan,
  type PlanKind,
  type PlanMode,
  type Task,
  type TaskStage,
} from "./types";

const TEXT_LIMIT = 40;

function nowISO() {
  return new Date().toISOString();
}

function clampText(value: unknown, limit = TEXT_LIMIT): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, limit) : null;
}

function cleanPeriod(value: unknown): number | null {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const rounded = Math.round(number);
  if (rounded < 1 || rounded > MAX_PERIODS) return null;
  return rounded;
}

function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.abs(value));
}

/** 严格的 YYYY-MM-DD 校验（2 月 30 日这类日期会被拒绝） */
function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export type CourseInput = {
  name: string;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  weeks?: string | null;
  room?: string | null;
  teacher?: string | null;
  color?: string;
};

export type FinanceInput = {
  kind: "income" | "expense";
  amountCents: number;
  note?: string | null;
  occurredAt?: string;
};

export type ImportResult = {
  created: number;
  replaced: number;
  skipped: number;
  dropped: number;
  count: number | null;
};

type StoreValue = {
  data: AppData;
  ready: boolean;
  error: string | null;
  goal: {
    text: string | null;
    set: (text: string) => Promise<void>;
  };
  courses: {
    list: Course[];
    create: (input: CourseInput) => Promise<Course>;
    update: (id: string, patch: Partial<CourseInput>) => Promise<Course>;
    remove: (id: string) => Promise<void>;
    importMany: (input: CourseInput[]) => Promise<ImportResult>;
  };
  periods: {
    setTime: (index: number, start: string, end: string) => Promise<void>;
    clear: (index: number) => Promise<void>;
    setCount: (count: number) => Promise<void>;
  };
  term: {
    start: string | null;
    set: (date: string | null) => Promise<void>;
  };
  plans: {
    list: Plan[];
    get: (id: string) => Plan | undefined;
    create: (input: { title: string; kind?: PlanKind; mode?: PlanMode; targetDate?: string | null }) => Promise<Plan>;
    remove: (id: string) => Promise<void>;
    toggleDone: (id: string, done: boolean) => Promise<void>;
    /** 普通计划里的「具体计划」 */
    addTask: (planId: string, input: { title: string; stage: TaskStage; dueDate: string }) => Promise<Task>;
    toggleTask: (planId: string, taskId: string, done: boolean) => Promise<void>;
    removeTask: (planId: string, taskId: string) => Promise<void>;
    settle: (
      id: string,
      input: { outcome: "done" | "dropped"; note?: string; mood?: Mood | null; dropNote?: string },
    ) => Promise<{ plan: Plan; memory: MemoryItem }>;
  };
  finance: {
    add: (planId: string, input: FinanceInput) => Promise<FinanceEntry>;
    update: (planId: string, entryId: string, patch: Partial<FinanceInput>) => Promise<FinanceEntry>;
    remove: (planId: string, entryId: string) => Promise<void>;
  };
  backup: {
    /** 当前数据的 JSON 文本（含 version / updatedAt） */
    exportJson: () => string;
    /** 用备份覆盖本机数据 */
    importJson: (text: string) => Promise<void>;
    /** 清空本机数据 */
    reset: () => Promise<void>;
    /** 最近一次写入时间 */
    savedAt: string | null;
  };
  memory: {
    list: MemoryItem[];
    payload: (year: number) => MemoryPayload;
    create: (input: { title: string; note?: string; photo?: string | null; mood?: Mood | null }) => Promise<MemoryItem>;
    update: (id: string, input: { note?: string | null; mood?: Mood | null }) => Promise<MemoryItem>;
    remove: (id: string) => Promise<void>;
  };
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => emptyData());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef<AppData>(data);

  useEffect(() => {
    let alive = true;
    loadData()
      .then((loaded) => {
        if (!alive) return;
        dataRef.current = loaded;
        setData(loaded);
      })
      .catch(() => {
        if (alive) setError("本地数据读取失败，先用空白数据");
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const commit = useCallback((build: (current: AppData) => AppData) => {
    const next = build(dataRef.current);
    next.updatedAt = nowISO();
    dataRef.current = next;
    setData(next);
    void saveData(next);
    return next;
  }, []);

  const value = useMemo<StoreValue>(() => {
    const goal = {
      text: data.goal?.text ?? null,
      set: async (text: string) => {
        const clean = text.trim().slice(0, 140);
        if (!clean) throw new Error("写一句你的目标吧");
        commit((current) => ({ ...current, goal: { text: clean, updatedAt: nowISO() } }));
      },
    };

    const listCourses = [...data.courses].sort(
      (a, b) => a.weekday - b.weekday || a.startPeriod - b.startPeriod,
    );

    const courses = {
      list: listCourses,
      create: async (input: CourseInput) => {
        const name = clampText(input.name, 40);
        const weekday = cleanPeriod(input.weekday);
        const start = cleanPeriod(input.startPeriod);
        const end = cleanPeriod(input.endPeriod);
        if (!name) throw new Error("课程名称不能为空");
        if (!weekday || weekday > 7) throw new Error("星期不对");
        if (!start || !end) throw new Error("节次不对");

        const from = Math.min(start, end);
        const to = Math.max(start, end);

        const overlap = dataRef.current.courses.find(
          (item) =>
            item.weekday === weekday && item.startPeriod <= to && item.endPeriod >= from,
        );
        if (overlap) throw new Error(`这个时间段已经有「${overlap.name}」了`);

        const course: Course = {
          id: uid(),
          name,
          weekday,
          startPeriod: from,
          endPeriod: to,
          weeks: clampText(input.weeks, 40),
          room: clampText(input.room, 60),
          teacher: clampText(input.teacher, 40),
          color: input.color ? colorOf(input.color).key : randomColorKey(),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        commit((current) => ({ ...current, courses: [...current.courses, course] }));
        return course;
      },
      update: async (id: string, patch: Partial<CourseInput>) => {
        const existing = dataRef.current.courses.find((item) => item.id === id);
        if (!existing) throw new Error("课程不见了");

        const name = clampText(patch.name ?? existing.name, 40);
        const weekday = cleanPeriod(patch.weekday ?? existing.weekday);
        const start = cleanPeriod(patch.startPeriod ?? existing.startPeriod);
        const end = cleanPeriod(patch.endPeriod ?? existing.endPeriod);
        if (!name) throw new Error("课程名称不能为空");
        if (!weekday || weekday > 7) throw new Error("星期不对");
        if (!start || !end) throw new Error("节次不对");

        const from = Math.min(start, end);
        const to = Math.max(start, end);

        const overlap = dataRef.current.courses.find(
          (item) =>
            item.id !== id &&
            item.weekday === weekday &&
            item.startPeriod <= to &&
            item.endPeriod >= from,
        );
        if (overlap) throw new Error(`这个时间段已经有「${overlap.name}」了`);

        const next: Course = {
          ...existing,
          name,
          weekday,
          startPeriod: from,
          endPeriod: to,
          weeks: patch.weeks !== undefined ? clampText(patch.weeks, 40) : existing.weeks,
          room: patch.room !== undefined ? clampText(patch.room, 60) : existing.room,
          teacher: patch.teacher !== undefined ? clampText(patch.teacher, 40) : existing.teacher,
          color: patch.color ? colorOf(patch.color).key : existing.color,
          updatedAt: nowISO(),
        };

        commit((current) => ({
          ...current,
          courses: current.courses.map((item) => (item.id === id ? next : item)),
        }));
        return next;
      },
      remove: async (id: string) => {
        commit((current) => ({
          ...current,
          courses: current.courses.filter((item) => item.id !== id),
        }));
      },
      importMany: async (input: CourseInput[]): Promise<ImportResult> => {
        const cleaned: {
          name: string;
          weekday: number;
          startPeriod: number;
          endPeriod: number;
          weeks: string | null;
          room: string | null;
          teacher: string | null;
          color?: string;
        }[] = [];
        let dropped = 0;

        for (const item of input) {
          const name = clampText(item.name, 40);
          const weekday = cleanPeriod(item.weekday);
          const start = cleanPeriod(item.startPeriod);
          const end = cleanPeriod(item.endPeriod);
          if (!name || !weekday || weekday > 7 || !start || !end) {
            dropped += 1;
            continue;
          }
          cleaned.push({
            name,
            weekday,
            startPeriod: Math.min(start, end),
            endPeriod: Math.max(start, end),
            weeks: clampText(item.weeks, 40),
            room: clampText(item.room, 60),
            teacher: clampText(item.teacher, 40),
            color: item.color ? colorOf(item.color).key : undefined,
          });
        }

        if (!cleaned.length) throw new Error("没有可导入的课程");

        const existing = dataRef.current.courses;
        const seen = new Set<string>();
        const conflictIds = new Set<string>();
        const slotColor = new Map<string, string>();
        const toCreate: Course[] = [];
        let skipped = 0;
        let maxPeriod = MIN_PERIODS;

        for (const item of cleaned) {
          const key = `${item.name}|${item.weekday}|${item.startPeriod}|${item.endPeriod}`;
          if (seen.has(key)) {
            skipped += 1;
            continue;
          }
          seen.add(key);

          for (const old of existing) {
            if (
              old.weekday === item.weekday &&
              old.startPeriod <= item.endPeriod &&
              old.endPeriod >= item.startPeriod
            ) {
              conflictIds.add(old.id);
              const slot = `${old.weekday}-${old.startPeriod}`;
              if (!slotColor.has(slot)) slotColor.set(slot, old.color);
            }
          }

          const slot = `${item.weekday}-${item.startPeriod}`;
          toCreate.push({
            id: uid(),
            name: item.name,
            weekday: item.weekday,
            startPeriod: item.startPeriod,
            endPeriod: item.endPeriod,
            weeks: item.weeks,
            room: item.room,
            teacher: item.teacher,
            color: item.color ?? slotColor.get(slot) ?? randomColorKey(),
            createdAt: nowISO(),
            updatedAt: nowISO(),
          });
          maxPeriod = Math.max(maxPeriod, item.endPeriod);
        }

        const replaced = conflictIds.size;
        const currentCount = dataRef.current.settings.periodCount;
        const count = maxPeriod > currentCount ? Math.min(maxPeriod, MAX_PERIODS) : null;

        commit((current) => ({
          ...current,
          courses: [
            ...current.courses.filter((item) => !conflictIds.has(item.id)),
            ...toCreate,
          ],
          settings: { ...current.settings, periodCount: count ?? current.settings.periodCount },
        }));

        return { created: toCreate.length, replaced, skipped, dropped, count };
      },
    };

    const periods = {
      setTime: async (index: number, start: string, end: string) => {
        commit((current) => {
          const periodTimes = { ...current.settings.periodTimes };
          periodTimes[String(index)] = { start, end };
          return { ...current, settings: { ...current.settings, periodTimes } };
        });
      },
      clear: async (index: number) => {
        commit((current) => {
          const periodTimes = { ...current.settings.periodTimes };
          delete periodTimes[String(index)];
          return { ...current, settings: { ...current.settings, periodTimes } };
        });
      },
      setCount: async (count: number) => {
        const next = Math.max(MIN_PERIODS, Math.min(MAX_PERIODS, Math.round(count)));
        commit((current) => ({ ...current, settings: { ...current.settings, periodCount: next } }));
      },
    };

    const term = {
      start: data.settings.termStart,
      set: async (date: string | null) => {
        commit((current) => ({ ...current, settings: { ...current.settings, termStart: date } }));
      },
    };

    // 排序：习惯计划（默认，含财务报表）在前；目的计划在后，按截止日期从近到远（没有日期的排最后）
    const planList = [...data.plans].sort((a, b) => {
      const aGoal = a.kind !== "finance" && a.mode === "goal" ? 1 : 0;
      const bGoal = b.kind !== "finance" && b.mode === "goal" ? 1 : 0;
      if (aGoal !== bGoal) return aGoal - bGoal;
      if (aGoal === 1) {
        const ad = a.targetDate?.slice(0, 10) ?? "9999-12-31";
        const bd = b.targetDate?.slice(0, 10) ?? "9999-12-31";
        if (ad !== bd) return ad < bd ? -1 : 1;
      }
      return a.createdAt < b.createdAt ? 1 : -1;
    });

    const plans = {
      list: planList,
      get: (id: string) => planList.find((plan) => plan.id === id),
      create: async (input: { title: string; kind?: PlanKind; mode?: PlanMode; targetDate?: string | null }) => {
        const title = input.title.trim().slice(0, 80);
        if (!title) throw new Error("给计划起个名字吧");
        const kind: PlanKind = isPlanKind(input.kind) ? input.kind : "plan";
        const mode: PlanMode = kind !== "finance" && input.mode === "goal" ? "goal" : "habit";
        let targetDate: string | null = null;
        if (mode === "goal") {
          const date = input.targetDate?.slice(0, 10) ?? "";
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("目的计划要填截止日期（年 / 月 / 日）");
          targetDate = date;
        }
        const plan: Plan = {
          id: uid(),
          title,
          description: null,
          kind,
          mode,
          category: "life",
          status: "active",
          outcome: null,
          dropNote: null,
          completedAt: null,
          targetDate,
          createdAt: nowISO(),
          updatedAt: nowISO(),
          tasks: [],
          entries: [],
        };
        commit((current) => ({ ...current, plans: [plan, ...current.plans] }));
        return plan;
      },
      remove: async (id: string) => {
        commit((current) => {
          const plans = current.plans.filter((plan) => plan.id !== id);
          const memories = current.memories.map((memory) =>
            memory.planId === id ? { ...memory, planId: null } : memory,
          );
          return { ...current, plans, memories };
        });
      },
      // 列表里的小勾选框：打勾 = 完成并写一条「做完」进忆盒；取消勾 = 回到进行中，同时撤掉那条「做完」
      toggleDone: async (id: string, done: boolean) => {
        const plan = dataRef.current.plans.find((item) => item.id === id);
        if (!plan) throw new Error("计划不存在");
        if (plan.kind === "finance" || plan.mode !== "goal") throw new Error("只有目的计划可以打勾");
        const at = nowISO();

        if (done) {
          const doneTasks = plan.tasks.filter((task) => task.done).length;
          const memory: MemoryItem = {
            id: uid(),
            planId: plan.id,
            kind: "done",
            titleSnapshot: plan.title,
            progressDone: doneTasks,
            progressTotal: plan.tasks.length,
            note: null,
            mood: null,
            photo: null,
            occurredAt: at,
          };
          commit((current) => ({
            ...current,
            plans: current.plans.map((item) =>
              item.id === id
                ? { ...item, status: "done", outcome: "done", completedAt: at, dropNote: null, updatedAt: at }
                : item,
            ),
            memories: [
              memory,
              ...current.memories.filter(
                (item) => !(item.planId === id && (item.kind === "done" || item.kind === "dropped")),
              ),
            ],
          }));
        } else {
          commit((current) => ({
            ...current,
            plans: current.plans.map((item) =>
              item.id === id
                ? { ...item, status: "active", outcome: null, completedAt: null, updatedAt: at }
                : item,
            ),
            memories: current.memories.filter((item) => !(item.planId === id && item.kind === "done")),
          }));
        }
      },
      addTask: async (planId: string, input: { title: string; stage: TaskStage; dueDate: string }) => {
        const plan = dataRef.current.plans.find((item) => item.id === planId);
        if (!plan) throw new Error("计划不存在");
        if (plan.kind === "finance") throw new Error("财务计划不用添加具体计划");
        const title = clampText(input.title, 80);
        if (!title) throw new Error("给具体计划起个名字吧");
        const stage: TaskStage =
          input.stage === "ongoing" || input.stage === "finish" ? input.stage : "start";
        if (!isDateOnly(input.dueDate)) throw new Error("截止时间要按年 / 月 / 日填好");
        const at = nowISO();
        const task: Task = {
          id: uid(),
          title,
          stage,
          done: false,
          dueDate: input.dueDate,
          position: plan.tasks.length,
          createdAt: at,
          updatedAt: at,
        };
        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId ? { ...item, tasks: [...item.tasks, task], updatedAt: at } : item,
          ),
        }));
        return task;
      },
      toggleTask: async (planId: string, taskId: string, done: boolean) => {
        const plan = dataRef.current.plans.find((item) => item.id === planId);
        if (!plan) throw new Error("计划不存在");
        if (!plan.tasks.some((task) => task.id === taskId)) throw new Error("具体计划不存在");
        const at = nowISO();
        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId
              ? {
                  ...item,
                  updatedAt: at,
                  tasks: item.tasks.map((task) =>
                    task.id === taskId ? { ...task, done, updatedAt: at } : task,
                  ),
                }
              : item,
          ),
        }));
      },
      removeTask: async (planId: string, taskId: string) => {
        const plan = dataRef.current.plans.find((item) => item.id === planId);
        if (!plan) throw new Error("计划不存在");
        const at = nowISO();
        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId
              ? { ...item, updatedAt: at, tasks: item.tasks.filter((task) => task.id !== taskId) }
              : item,
          ),
        }));
      },
      settle: async (
        id: string,
        input: { outcome: "done" | "dropped"; note?: string; mood?: Mood | null; dropNote?: string },
      ) => {
        const plan = dataRef.current.plans.find((item) => item.id === id);
        if (!plan) throw new Error("计划不存在");
        if (plan.kind === "finance") throw new Error("财务报表不用收进忆盒");
        if (plan.status !== "active") throw new Error("这个计划已经收进忆盒了");

        const done = plan.tasks.filter((task) => task.done).length;
        const at = nowISO();
        const memory: MemoryItem = {
          id: uid(),
          planId: plan.id,
          kind: input.outcome,
          titleSnapshot: plan.title,
          progressDone: done,
          progressTotal: plan.tasks.length,
          note: input.note?.trim() ? input.note.trim().slice(0, 140) : null,
          mood: input.mood ?? null,
          photo: null,
          occurredAt: at,
        };

        const updated: Plan = {
          ...plan,
          status: input.outcome === "done" ? "done" : "archived",
          outcome: input.outcome,
          completedAt: input.outcome === "done" ? at : null,
          dropNote: input.dropNote?.trim() ? input.dropNote.trim().slice(0, 140) : null,
          updatedAt: at,
        };

        commit((current) => ({
          ...current,
          plans: current.plans.map((item) => (item.id === id ? updated : item)),
          memories: [memory, ...current.memories],
        }));

        return { plan: updated, memory };
      },
    };

    const finance = {
      add: async (planId: string, input: FinanceInput) => {
        const plan = dataRef.current.plans.find((item) => item.id === planId);
        if (!plan) throw new Error("计划不见了");
        if (plan.kind !== "finance") throw new Error("这个计划不是财务报表");

        const amountCents = toCents(input.amountCents);
        if (!amountCents) throw new Error("金额要大于 0");

        const entry: FinanceEntry = {
          id: uid(),
          kind: input.kind === "income" ? "income" : "expense",
          amountCents,
          note: clampText(input.note, 40),
          occurredAt: input.occurredAt ?? nowISO(),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        };

        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId ? { ...item, entries: [entry, ...item.entries] } : item,
          ),
        }));
        return entry;
      },
      update: async (planId: string, entryId: string, patch: Partial<FinanceInput>) => {
        const plan = dataRef.current.plans.find((item) => item.id === planId);
        const existing = plan?.entries.find((entry) => entry.id === entryId);
        if (!plan || !existing) throw new Error("这笔记录不见了");

        const amountCents =
          patch.amountCents === undefined ? existing.amountCents : toCents(patch.amountCents);
        if (!amountCents) throw new Error("金额要大于 0");

        const next: FinanceEntry = {
          ...existing,
          kind: patch.kind ?? existing.kind,
          amountCents,
          note: patch.note !== undefined ? clampText(patch.note, 40) : existing.note,
          occurredAt: patch.occurredAt ?? existing.occurredAt,
          updatedAt: nowISO(),
        };

        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId
              ? { ...item, entries: item.entries.map((entry) => (entry.id === entryId ? next : entry)) }
              : item,
          ),
        }));
        return next;
      },
      remove: async (planId: string, entryId: string) => {
        commit((current) => ({
          ...current,
          plans: current.plans.map((item) =>
            item.id === planId
              ? { ...item, entries: item.entries.filter((entry) => entry.id !== entryId) }
              : item,
          ),
        }));
      },
    };

    const memory = {
      list: [...data.memories].sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1)),
      payload: (year: number): MemoryPayload => {
        const all = dataRef.current.memories;
        const items = all.filter((item) => new Date(item.occurredAt).getFullYear() === year);
        const years = [...new Set(all.map((item) => new Date(item.occurredAt).getFullYear()))].sort(
          (a, b) => b - a,
        );
        const groups: MemoryGroup[] = groupByMonth(items);
        return {
          year,
          years: years.includes(year) ? years : [...years, year].sort((a, b) => b - a),
          summary: summarize(items),
          groups,
        };
      },
      create: async (input: { title: string; note?: string; photo?: string | null; mood?: Mood | null }) => {
        const title = input.title.trim().slice(0, 80);
        if (!title) throw new Error("写一句这是什么");
        const item: MemoryItem = {
          id: uid(),
          planId: null,
          kind: "free" as MemoryKind,
          titleSnapshot: title,
          progressDone: 0,
          progressTotal: 0,
          note: input.note?.trim() ? input.note.trim().slice(0, 140) : null,
          mood: input.mood ?? null,
          photo: typeof input.photo === "string" && input.photo.length > 0 ? input.photo : null,
          occurredAt: nowISO(),
        };
        commit((current) => ({ ...current, memories: [item, ...current.memories] }));
        return item;
      },
      update: async (id: string, input: { note?: string | null; mood?: Mood | null }) => {
        const existing = dataRef.current.memories.find((item) => item.id === id);
        if (!existing) throw new Error("这条回忆不见了");
        const next: MemoryItem = {
          ...existing,
          note: input.note === undefined ? existing.note : input.note?.trim() ? input.note.trim().slice(0, 140) : null,
          mood: input.mood === undefined ? existing.mood : input.mood,
        };
        commit((current) => ({
          ...current,
          memories: current.memories.map((item) => (item.id === id ? next : item)),
        }));
        return next;
      },
      remove: async (id: string) => {
        commit((current) => ({
          ...current,
          memories: current.memories.filter((item) => item.id !== id),
        }));
      },
    };

    const backup = {
      exportJson: () => serialize(dataRef.current),
      importJson: async (text: string) => {
        const next = parseBackup(text);
        dataRef.current = next;
        setData(next);
        await saveData(next);
      },
      reset: async () => {
        const next = emptyData();
        next.updatedAt = nowISO();
        dataRef.current = next;
        setData(next);
        await saveData(next);
      },
      savedAt: data.updatedAt,
    };

    return { data, ready, error, goal, courses, periods, term, plans, finance, memory, backup };
  }, [data, ready, error, commit]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore 必须在 StoreProvider 里用");
  return value;
}
