import { z } from "zod";
import { PLAN_CATEGORIES, PLAN_STATUSES } from "./constants";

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

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
