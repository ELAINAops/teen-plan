import { prisma } from "@/lib/prisma";
import { courseInputSchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { randomColorKey } from "@/lib/course-colors";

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

    const color = input.color ?? randomColorKey();
    const course = await prisma.course.create({ data: { ...input, color } });
    return jsonOk(course, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
