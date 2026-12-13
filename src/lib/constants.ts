/** 计划分类 */
export const PLAN_CATEGORIES = ["study", "sport", "hobby", "life"] as const;
export type PlanCategory = (typeof PLAN_CATEGORIES)[number];

/** 计划状态 */
export const PLAN_STATUSES = ["active", "done", "archived"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const CATEGORY_LABELS: Record<PlanCategory, string> = {
  study: "学习",
  sport: "运动",
  hobby: "兴趣",
  life: "生活",
};

export const CATEGORY_EMOJI: Record<PlanCategory, string> = {
  study: "📚",
  sport: "🏀",
  hobby: "🎨",
  life: "🌱",
};

export const STATUS_LABELS: Record<PlanStatus, string> = {
  active: "进行中",
  done: "已完成",
  archived: "已归档",
};

/** 忆盒里的心情 */
export const MOODS = ["calm", "tired", "happy", "proud"] as const;
export type Mood = (typeof MOODS)[number];

export const MOOD_LABELS: Record<Mood, string> = {
  calm: "平静",
  tired: "有点累",
  happy: "挺开心",
  proud: "很值得",
};

/** 忆盒条目的来路：做完 / 先放下 / 自己写的一条 */
export const MEMORY_KINDS = ["done", "dropped", "free"] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

/** 带任务的计划，接口与页面共用 */
export type PlanWithTasks = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  status: string;
  targetDate: string | null;
  createdAt: string;
  updatedAt: string;
  tasks: {
    id: string;
    title: string;
    done: boolean;
    dueDate: string | null;
    position: number;
  }[];
};

/** 完成率 0-100，无任务时为 0 */
export function progressOf(plan: { tasks: { done: boolean }[] }): number {
  if (plan.tasks.length === 0) return 0;
  const done = plan.tasks.filter((t) => t.done).length;
  return Math.round((done / plan.tasks.length) * 100);
}
