import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk } from "@/lib/api";
import { courseInputSchema } from "@/lib/validation";
import { randomColorKey, colorOf } from "@/lib/course-colors";
import { MAX_PERIODS, MIN_PERIODS } from "@/lib/periods";
import { z } from "zod";

const importSchema = z.object({
  courses: z.array(courseInputSchema).min(1, "没有可导入的课程").max(120, "一次最多导入 120 门课"),
});

const TEXT_LIMIT = 40;

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, TEXT_LIMIT) : null;
}

function cleanPeriod(value: unknown): number | null {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const rounded = Math.round(number);
  if (rounded < 1 || rounded > MAX_PERIODS) return null;
  return rounded;
}

type IncomingCourse = {
  name?: unknown;
  weekday?: unknown;
  startPeriod?: unknown;
  endPeriod?: unknown;
  weeks?: unknown;
  room?: unknown;
  teacher?: unknown;
  color?: unknown;
};

/**
 * 教务系统导出的课表五花八门：教室名超长、节次写成 0 或 30、星期缺失……
 * 这里先裁一遍，能救的救回来，实在不行的丢掉并在结果里告诉前端丢了几门。
 */
function sanitize(raw: unknown[]): { courses: Record<string, unknown>[]; dropped: number } {
  const courses: Record<string, unknown>[] = [];
  let dropped = 0;

  for (const item of raw) {
    const course = (item ?? {}) as IncomingCourse;
    const name = cleanText(course.name);
    const weekday = cleanPeriod(course.weekday);
    const start = cleanPeriod(course.startPeriod);
    const end = cleanPeriod(course.endPeriod);

    if (!name || !weekday || weekday > 7 || !start || !end) {
      dropped += 1;
      continue;
    }

    const input: Record<string, unknown> = {
      name,
      weekday,
      startPeriod: Math.min(start, end),
      endPeriod: Math.max(start, end),
    };

    // optionalText 只接受字符串或 undefined，空值不要写成 null
    const weeks = cleanText(course.weeks);
    const room = cleanText(course.room);
    const teacher = cleanText(course.teacher);
    if (weeks) input.weeks = weeks;
    if (room) input.room = room;
    if (teacher) input.teacher = teacher;

    if (typeof course.color === "string") {
      input.color = colorOf(course.color).key;
    }

    courses.push(input);
  }

  return { courses, dropped };
}

export const POST = async (request: Request) => {
  try {
    const body = await request.json().catch(() => null);
    const raw = Array.isArray((body as { courses?: unknown })?.courses)
      ? ((body as { courses: unknown[] }).courses ?? [])
      : [];

    if (!raw.length) return jsonError("没有收到要导入的课程", 422);

    const { courses, dropped } = sanitize(raw);
    const parsed = importSchema.safeParse({ courses });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const where = first?.path?.join(".") ?? "";
      const message = first ? `${where ? `${where}：` : ""}${first.message}` : "参数校验失败";
      return jsonError(`导入的课程数据有问题（${message}）`, 422);
    }

    const existing = await prisma.course.findMany();
    const seen = new Set<string>();
    const conflictIds = new Set<string>();
    const slotColor = new Map<string, string>();
    const toCreate: {
      name: string;
      weekday: number;
      startPeriod: number;
      endPeriod: number;
      weeks: string | null;
      room: string | null;
      teacher: string | null;
      color: string;
    }[] = [];
    let skipped = 0;
    let maxPeriod = MIN_PERIODS;

    for (const course of parsed.data.courses) {
      // 同一份课表里重复出现的同一条（同名同位置）只留一条
      const key = `${course.name}|${course.weekday}|${course.startPeriod}|${course.endPeriod}`;
      if (seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);

      // 导入的课优先：和它时间重叠的旧课会被删掉（导入表里空着的格子不碰）
      const conflicts = existing.filter(
        (item) =>
          item.weekday === course.weekday &&
          item.startPeriod <= course.endPeriod &&
          item.endPeriod >= course.startPeriod,
      );
      for (const item of conflicts) {
        conflictIds.add(item.id);
        const slot = `${item.weekday}-${item.startPeriod}`;
        if (!slotColor.has(slot)) slotColor.set(slot, item.color);
      }

      const slot = `${course.weekday}-${course.startPeriod}`;
      toCreate.push({
        name: course.name,
        weekday: course.weekday,
        startPeriod: course.startPeriod,
        endPeriod: course.endPeriod,
        weeks: course.weeks ?? null,
        room: course.room ?? null,
        teacher: course.teacher ?? null,
        // 同一格原来有课就沿用它的颜色，视觉上不会突然换色
        color: slotColor.get(slot) ?? randomColorKey(),
      });
      maxPeriod = Math.max(maxPeriod, course.endPeriod);
    }

    const replaced = conflictIds.size;

    if (!toCreate.length) {
      return jsonOk({ created: 0, replaced, skipped, dropped, count: null });
    }

    const created = await prisma.$transaction([
      prisma.course.deleteMany({ where: { id: { in: [...conflictIds] } } }),
      ...toCreate.map((course) => prisma.course.create({ data: course })),
    ]);

    // 导入的课如果排到了当前课表行数之外，自动把行数补足，避免导入后看不见
    let count: number | null = null;
    const setting = await prisma.timetableSetting.findUnique({ where: { id: "current" } });
    const current = setting?.periodCount ?? MIN_PERIODS;
    if (maxPeriod > current) {
      count = Math.min(maxPeriod, MAX_PERIODS);
      await prisma.timetableSetting.upsert({
        where: { id: "current" },
        create: { id: "current", periodCount: count },
        update: { periodCount: count },
      });
    }

    const createdCourses = created.slice(1) as { id: string }[];

    return jsonOk({ created: createdCourses.length, replaced, skipped, dropped, count });
  } catch (error) {
    return handleRouteError(error);
  }
};

export const GET = async () => jsonError("请用 POST 提交要导入的课程", 405);
