import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { taskInputSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/plans/:id/tasks */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  try {
    const plan = await prisma.plan.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!plan) return jsonError("计划不存在", 404);

    const tasks = await prisma.task.findMany({
      where: { planId: id },
      orderBy: { position: "asc" },
    });
    return jsonOk(tasks);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST /api/plans/:id/tasks —— 追加一个任务到计划末尾 */
export async function POST(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const body = await readJson(request, taskInputSchema);
  if (!body.ok) return body.response;

  try {
    const plan = await prisma.plan.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!plan) return jsonError("计划不存在", 404);

    const last = await prisma.task.findFirst({
      where: { planId: id },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const task = await prisma.task.create({
      data: {
        planId: id,
        title: body.data.title,
        dueDate: body.data.dueDate ?? null,
        position: (last?.position ?? -1) + 1,
      },
    });
    return jsonOk(task, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
