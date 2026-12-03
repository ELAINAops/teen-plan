/**
 * 课程色板：每门课从这 11 种里挑一种，保证不会是纯白/纯黑底。
 * 主题色是浅青（界面本身大面积 cyan），所以这里刻意不放 cyan / sky / teal，
 * 免得课程块和背景糊在一起。
 * 类名必须是完整字符串（Tailwind 只能识别源码里出现过的类名），不要拼接。
 */
export const COURSE_COLORS = [
  {
    key: "violet",
    label: "紫",
    card: "bg-violet-100 text-violet-900 hover:bg-violet-200",
    sub: "text-violet-700",
    faint: "text-violet-500",
    swatch: "bg-violet-300",
  },
  {
    key: "indigo",
    label: "靛蓝",
    card: "bg-indigo-100 text-indigo-900 hover:bg-indigo-200",
    sub: "text-indigo-700",
    faint: "text-indigo-600",
    swatch: "bg-indigo-300",
  },
  {
    key: "blue",
    label: "蓝",
    card: "bg-blue-100 text-blue-900 hover:bg-blue-200",
    sub: "text-blue-700",
    faint: "text-blue-600",
    swatch: "bg-blue-300",
  },
  {
    key: "rose",
    label: "玫红",
    card: "bg-rose-100 text-rose-900 hover:bg-rose-200",
    sub: "text-rose-700",
    faint: "text-rose-500",
    swatch: "bg-rose-300",
  },
  {
    key: "pink",
    label: "粉",
    card: "bg-pink-100 text-pink-900 hover:bg-pink-200",
    sub: "text-pink-700",
    faint: "text-pink-600",
    swatch: "bg-pink-300",
  },
  {
    key: "fuchsia",
    label: "品红",
    card: "bg-fuchsia-100 text-fuchsia-900 hover:bg-fuchsia-200",
    sub: "text-fuchsia-700",
    faint: "text-fuchsia-600",
    swatch: "bg-fuchsia-300",
  },
  {
    key: "orange",
    label: "橙",
    card: "bg-orange-100 text-orange-900 hover:bg-orange-200",
    sub: "text-orange-700",
    faint: "text-orange-600",
    swatch: "bg-orange-300",
  },
  {
    key: "amber",
    label: "琥珀",
    card: "bg-amber-100 text-amber-900 hover:bg-amber-200",
    sub: "text-amber-700",
    faint: "text-amber-600",
    swatch: "bg-amber-300",
  },
  {
    key: "lime",
    label: "黄绿",
    card: "bg-lime-100 text-lime-900 hover:bg-lime-200",
    sub: "text-lime-700",
    faint: "text-lime-600",
    swatch: "bg-lime-300",
  },
  {
    key: "green",
    label: "绿",
    card: "bg-green-100 text-green-900 hover:bg-green-200",
    sub: "text-green-700",
    faint: "text-green-600",
    swatch: "bg-green-300",
  },
  {
    key: "emerald",
    label: "翠绿",
    card: "bg-emerald-100 text-emerald-900 hover:bg-emerald-200",
    sub: "text-emerald-700",
    faint: "text-emerald-600",
    swatch: "bg-emerald-300",
  },
] as const;

export type CourseColorKey = (typeof COURSE_COLORS)[number]["key"];

export const COURSE_COLOR_KEYS = COURSE_COLORS.map((color) => color.key) as [
  CourseColorKey,
  ...CourseColorKey[],
];

/**
 * 旧版本用过的颜色，数据库里可能还存着；渲染时映射到最接近的新色。
 * 注意：数据库里的值应该用 `prisma db execute` 跑一遍归一化，这里只是兜底。
 */
const LEGACY_COLORS: Record<string, CourseColorKey> = {
  // 深色实色版本（白字黑描边那一版）
  red: "rose",
  yellow: "amber",
  purple: "violet",
  // 更早的调色板
  cyan: "blue",
  sky: "indigo",
  teal: "green",
  stone: "orange",
};

export function colorOf(key: string | null | undefined) {
  const normalized = key ? (LEGACY_COLORS[key] ?? key) : "";
  return (
    COURSE_COLORS.find((color) => color.key === normalized) ?? COURSE_COLORS[0]
  );
}

/** 没选颜色时用：纯随机，不参考其他课（用户想选同色也随他）。 */
export function randomColorKey(): CourseColorKey {
  const index = Math.floor(Math.random() * COURSE_COLORS.length);
  return COURSE_COLORS[index].key;
}
