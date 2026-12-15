import type { PlanKind } from "@/lib/local/types";

/** 计划类别的展示主题：图标、配色、详情页横幅、空任务时的快捷建议 */
export type PlanKindTheme = {
  value: PlanKind;
  label: string;
  hint: string;
  /** 图标底板 */
  tile: string;
  /** 小标签 */
  chip: string;
  /** 列表卡片的 hover 边框/底色 */
  hover: string;
  /** 详情页顶部渐变 */
  hero: string;
  /** 进度条填充色 */
  bar: string;
  /** 还没有任务时给几条一键添加的建议 */
  suggestions: string[];
};

export const PLAN_KINDS: PlanKindTheme[] = [
  {
    value: "plan",
    label: "普通计划",
    hint: "任务清单",
    tile: "bg-cyan-50 text-cyan-700 ring-cyan-100",
    chip: "bg-cyan-50 text-cyan-700",
    hover: "hover:border-cyan-300 hover:bg-cyan-50/40",
    hero: "from-cyan-100/80 via-cyan-50/50 to-white",
    bar: "bg-cyan-600",
    suggestions: [],
  },
  {
    value: "study",
    label: "学习计划",
    hint: "目标与进度",
    tile: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    chip: "bg-indigo-50 text-indigo-600",
    hover: "hover:border-indigo-300 hover:bg-indigo-50/40",
    hero: "from-indigo-100/80 via-indigo-50/50 to-white",
    bar: "bg-indigo-500",
    suggestions: ["定下学习目标", "拆成每周任务", "整理错题笔记", "阶段自测"],
  },
  {
    value: "travel",
    label: "旅行计划",
    hint: "行程与准备",
    tile: "bg-amber-50 text-amber-600 ring-amber-100",
    chip: "bg-amber-50 text-amber-700",
    hover: "hover:border-amber-300 hover:bg-amber-50/50",
    hero: "from-amber-100/80 via-amber-50/50 to-white",
    bar: "bg-amber-500",
    suggestions: ["确定目的地", "查路线和天气", "订票订住处", "列行李清单"],
  },
  {
    value: "love",
    label: "情感计划",
    hint: "一起做的事",
    tile: "bg-rose-50 text-rose-600 ring-rose-100",
    chip: "bg-rose-50 text-rose-600",
    hover: "hover:border-rose-300 hover:bg-rose-50/40",
    hero: "from-rose-100/80 via-rose-50/50 to-white",
    bar: "bg-rose-500",
    suggestions: ["了解对方的喜好", "安排一次约会", "一起做件小事", "写下想说的话"],
  },
  {
    value: "finance",
    label: "财务计划",
    hint: "收支账本",
    tile: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    chip: "bg-emerald-50 text-emerald-700",
    hover: "hover:border-emerald-300 hover:bg-emerald-50/40",
    hero: "from-emerald-100/80 via-emerald-50/50 to-white",
    bar: "bg-emerald-500",
    suggestions: [],
  },
];

const BY_VALUE = new Map<string, PlanKindTheme>(PLAN_KINDS.map((item) => [item.value, item]));

export function isPlanKind(value: unknown): value is PlanKind {
  return typeof value === "string" && BY_VALUE.has(value);
}

export function planKindTheme(kind: string): PlanKindTheme {
  return BY_VALUE.get(kind) ?? PLAN_KINDS[0];
}
