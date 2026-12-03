import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { courseInputSchema } from "@/lib/validation";
import { randomColorKey } from "@/lib/course-colors";
import { MAX_PERIODS, MIN_PERIODS } from "@/lib/periods";
import { z } from "zod";

const importSchema = z.object({
  courses: z.array(courseInputSchema).min(1, "没有可导入的课程").max(120, "一次最多导入 120 门课"),
});

export const POST = async (request: Request) => {
  try {
    const parsed = await readJson(request, importSchema);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const existing = await prisma.course.findMany();
    const occupied = existing.map((course) => ({
      name: course.name,
      weekday: course.weekday,
      startPeriod: course.startPeriod,
      endPeriod: course.endPeriod,
    }));
    const taken = new Set(existing.map((course) => `${course.name}|${course.weekday}|${course.startPeriod}|${course.endPeriod}`));

    const toCreate: { name: string; weekday: number; startPeriod: number; endPeriod: number; weeks: string | null; room: string | null; teacher: string | null; color: string }[] = [];
    let skipped = 0;
    let overlapped = 0;
    let maxPeriod = MIN_PERIODS;

    const overlaps = (candidate: { weekday: number; startPeriod: number; endPeriod: number }) =>
      occupied.some(
        (item) =>
          item.weekday === candidate.weekday &&
          item.startPeriod <= candidate.endPeriod &&
          item.endPeriod >= candidate.startPeriod,
      );

    for (const course of body.courses) {
      const key = `${course.name}|${course.weekday}|${course.startPeriod}|${course.endPeriod}`;
      if (taken.has(key)) {
        skipped += 1;
        continue;
      }
      // 和已有课程（或这次已接受的课程）时间重叠就跳过，避免课表错位
      if (overlaps(course)) {
        overlapped += 1;
        continue;
      }
      taken.add(key);
      occupied.push({ name: course.name, weekday: course.weekday, startPeriod: course.startPeriod, endPeriod: course.endPeriod });
      const color = randomColorKey();
      toCreate.push({
        name: course.name,
        weekday: course.weekday,
        startPeriod: course.startPeriod,
        endPeriod: course.endPeriod,
        weeks: course.weeks ?? null,
        room: course.room ?? null,
        teacher: course.teacher ?? null,
        color,
      });
      maxPeriod = Math.max(maxPeriod, course.endPeriod);
    }

    if (!toCreate.length) {
      return jsonOk({ created: 0, skipped, overlapped, count: null });
    }

    const created = await prisma.$transaction(
      toCreate.map((course) => prisma.course.create({ data: course })),
    );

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

    return jsonOk({ created: created.length, skipped, overlapped, count });
  } catch (error) {
    return handleRouteError(error);
  }
};

export const GET = async () => jsonError("请用 POST 提交要导入的课程", 405);
