import { emptyData, type AppData } from "./types";

const DB_NAME = "teen-plan";
const DB_VERSION = 1;
const STORE = "state";
const KEY = "app";
const FALLBACK_KEY = "teen-plan:app";

type Stored = { data: AppData; savedAt: string };

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function readFallback(): AppData | null {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    return parsed?.data ?? null;
  } catch {
    return null;
  }
}

function writeFallback(data: AppData) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify({ data, savedAt: new Date().toISOString() }));
  } catch {
    // 存不下（比如隐私模式）就算了，内存里的数据还在
  }
}

/** 补齐缺字段，兼容以后加字段 */
function normalize(data: Partial<AppData> | null | undefined): AppData {
  const base = emptyData();
  if (!data) return base;
  return {
    ...base,
    ...data,
    goal: data.goal ?? null,
    settings: {
      ...base.settings,
      ...(data.settings ?? {}),
      periodTimes: { ...(data.settings?.periodTimes ?? {}) },
    },
    courses: Array.isArray(data.courses) ? data.courses : [],
    plans: Array.isArray(data.plans)
      ? data.plans.map((plan) => ({
          ...plan,
          mode: plan.mode === "goal" ? "goal" : "habit",
          tasks: (Array.isArray(plan.tasks) ? plan.tasks : []).map((task) => ({
            ...task,
            stage: task.stage === "ongoing" || task.stage === "finish" ? task.stage : "start",
            dueDate:
              typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(task.dueDate)
                ? task.dueDate.slice(0, 10)
                : null,
          })),
          entries: Array.isArray(plan.entries) ? plan.entries : [],
        }))
      : [],
    memories: Array.isArray(data.memories)
      ? data.memories.map((memory) => ({
          ...memory,
          photo: typeof memory.photo === "string" && memory.photo.length > 0 ? memory.photo : null,
        }))
      : [],
  };
}

export async function loadData(): Promise<AppData> {
  const db = await openDb();
  if (!db) return normalize(readFallback());

  const fromDb = await new Promise<AppData | null>((resolve) => {
    try {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve((request.result as Stored | undefined)?.data ?? null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  if (fromDb) return normalize(fromDb);

  // 第一次用 IndexedDB，但以前可能存过 localStorage：搬过去
  const legacy = readFallback();
  if (legacy) {
    await saveData(legacy);
    return normalize(legacy);
  }
  return normalize(null);
}

export async function saveData(data: AppData): Promise<void> {
  const db = await openDb();
  if (!db) {
    writeFallback(data);
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ data, savedAt: new Date().toISOString() } satisfies Stored, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  // IndexedDB 写失败时兜底（两种都能存住）
  writeFallback(data);
}

/** 导出成一个 JSON 文件的内容；也用于「清空重来」前的手动备份 */
export function serialize(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export async function resetAll(): Promise<AppData> {
  const next = emptyData();
  await saveData(next);
  return next;
}

/** 解析用户选的备份文件：既接受 AppData 本体，也接受 { data, savedAt } 包装 */
export function parseBackup(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("这个文件不是 JSON，可能选错了");
  }
  if (!parsed || typeof parsed !== "object") throw new Error("这个文件不像是 TEEN PLAN 的备份");

  const wrapper = parsed as { data?: unknown };
  const raw = (wrapper.data ?? parsed) as Partial<AppData>;
  if (typeof raw !== "object" || raw === null) throw new Error("这个文件不像是 TEEN PLAN 的备份");
  if (!("courses" in raw) && !("plans" in raw) && !("goal" in raw)) {
    throw new Error("这个文件里没有 TEEN PLAN 的数据");
  }

  return normalize(raw);
}

export async function writeData(data: AppData): Promise<void> {
  await saveData(data);
}