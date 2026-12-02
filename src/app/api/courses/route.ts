import { prisma } from "@/lib/prisma";
import { courseInputSchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { COURSE_COLOR_KEYS } from "@/lib/course-colors";

export async function GET() {
  try {
    const courses = await prisma.course.findMany({
      orderBy: [{ weekday: "asc" }, { startPeriod: "asc" }],
    });
    return jsonOk(courses);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 挑一个当前用得最少的颜色，保证新课和已有课颜色不同 */
async function pickColor() {
  const grouped = await prisma.course.groupBy({
    by: ["color"],
    _count: { _all: true },
  });
  const counts = new Map(grouped.map((row) => [row.color, row._count._all]));
  return [...COURSE_COLOR_KEYS].sort(
    (a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0),
  )[0];
}

export async function POST(request: Request) {
  const parsed = await readJson(request, courseInputSchema);
  if (!parsed.ok) return parsed.response;

  const input = parsed.data;
  try {
    const overlap = await prisma.course.findFirst({
      where: {
        weekday: input.weekday,
        startPeriod: { lte: input.endPeriod },
        endPeriod: { gte: input.startPeriod },
      },
    });
    if (overlap) {
      return jsonError(`这个时间段已经有「${overlap.name}」了`, 409);
    }

    const color = input.color ?? (await pickColor());
    const course = await prisma.course.create({ data: { ...input, color } });
    return jsonOk(course, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
