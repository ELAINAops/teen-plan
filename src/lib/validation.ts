import { z } from "zod";
import { PLAN_CATEGORIES, PLAN_STATUSES } from "./constants";
import { COURSE_COLOR_KEYS } from "./course-colors";
import { toMinutes } from "./periods";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalDate = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((value, ctx) => {
    if (value === undefined) return undefined;
    if (value === null || value === "") return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({ code: "custom", message: "日期格式不正确" });
      return z.NEVER;
    }
    return date;
  });

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, "任务标题不能为空").max(120, "任务标题最多 120 字"),
  dueDate: optionalDate,
});

export const createPlanSchema = z.object({
  title: z.string().trim().min(1, "计划标题不能为空").max(80, "计划标题最多 80 字"),
  description: optionalText(500),
  /** plan = 普通任务计划；finance = 财务报表 */
  kind: z.enum(["plan", "finance"]).default("plan"),
  category: z.enum(PLAN_CATEGORIES).default("study"),
  targetDate: optionalDate,
  tasks: z.array(taskInputSchema).max(50, "一次最多创建 50 个任务").optional(),
});

export const updatePlanSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  description: optionalText(500),
  category: z.enum(PLAN_CATEGORIES).optional(),
  status: z.enum(PLAN_STATUSES).optional(),
  targetDate: optionalDate,
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1, "任务标题不能为空").max(120).optional(),
  done: z.boolean().optional(),
  dueDate: optionalDate,
});

export const listPlansQuerySchema = z.object({
  status: z.enum(PLAN_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
});

/** 首页「最大的目标」 */
export const goalInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "写一句你的目标吧")
    .max(140, "目标最多 140 个字"),
});

/** 课程表里的一节课 */
export const courseBaseSchema = z.object({
  name: z.string().trim().min(1, "请输入课程名称").max(40, "课程名称最多 40 字"),
  weekday: z.coerce.number().int().min(1, "请选择星期").max(7, "请选择星期"),
  startPeriod: z.coerce.number().int().min(1).max(24),
  endPeriod: z.coerce.number().int().min(1).max(24),
  weeks: optionalText(40),
  room: optionalText(40),
  teacher: optionalText(40),
  color: z.enum(COURSE_COLOR_KEYS).optional(),
});

export const courseInputSchema = courseBaseSchema.refine(
  (value) => value.endPeriod >= value.startPeriod,
  {
    message: "结束节次要大于等于起始节次",
    path: ["endPeriod"],
  },
);

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
export type CourseInput = z.infer<typeof courseInputSchema>;

/** 课程表第一列的节次时间，例如 { start: "08:30", end: "09:15" } */
const timeText = z
  .string()
  .trim()
  .regex(/^([01]?\d|2[0-4]):([0-5]\d)$/, "时间格式应为 HH:mm");

export const periodTimeSchema = z
  .object({ start: timeText, end: timeText })
  .transform((value) => ({
    startMin: toMinutes(value.start),
    endMin: toMinutes(value.end),
  }))
  .refine((value) => value.endMin > value.startMin, {
    message: "下课时间要晚于上课时间",
    path: ["end"],
  });
/** 调整一天有几节课，最少 12 最多 24 */
export const periodCountSchema = z.object({
  count: z.coerce.number().int().min(12, "最少 12 节").max(24, "最多 24 节"),
});
/** 财务报表的备注：允许 null 表示「清空」，空字符串也按清空处理 */
const financeNote = z
  .string()
  .trim()
  .max(40)
  .nullish()
  .transform((value) => (value && value.length > 0 ? value : null));

/** 财务报表里记一笔收入或支出，金额按「分」存 */
export const financeEntrySchema = z.object({
  kind: z.enum(["income", "expense"]),
  amountCents: z.coerce
    .number()
    .int()
    .positive("金额要大于 0")
    .max(100_000_000, "金额太大了"),
  note: financeNote,
  /** 这笔钱发生的日期（只精确到天，前端传 YYYY-MM-DD 中午的 UTC 时间） */
  occurredAt: z.coerce.date().optional(),
});

export type FinanceEntryInput = z.infer<typeof financeEntrySchema>;
