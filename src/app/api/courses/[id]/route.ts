import { prisma } from "@/lib/prisma";
import { courseBaseSchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    const course = await prisma.course.findUnique({ where: { id } });
    if (!course) return jsonError("课程不存在", 404);
    return jsonOk(course);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const parsed = await readJson(request, courseBaseSchema.partial());
  if (!parsed.ok) return parsed.response;

  const input = parsed.data;
  try {
    const current = await prisma.course.findUnique({ where: { id } });
    if (!current) return jsonError("课程不存在", 404);

    const weekday = input.weekday ?? current.weekday;
    const startPeriod = input.startPeriod ?? current.startPeriod;
    const endPeriod = input.endPeriod ?? current.endPeriod;
    if (endPeriod < startPeriod) {
      return jsonError("结束节次要大于等于起始节次", 422);
    }

    const overlap = await prisma.course.findFirst({
      where: {
        id: { not: id },
        weekday,
        startPeriod: { lte: endPeriod },
        endPeriod: { gte: startPeriod },
      },
    });
    if (overlap) {
      return jsonError(`这个时间段已经有「${overlap.name}」了`, 409);
    }

    const course = await prisma.course.update({
      where: { id },
      data: input,
    });
    return jsonOk(course);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    await prisma.course.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
