import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson, zodDetails } from "@/lib/api";
import { createPlanSchema, listPlansQuerySchema } from "@/lib/validation";

const planInclude = {
  tasks: { orderBy: { position: "asc" as const } },
};

/**
 * GET /api/plans?status=active&q=期末
 * 返回计划列表（含任务），按创建时间倒序。
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = listPlansQuerySchema.safeParse({
    status: searchParams.get("status") ?? undefined,
    q: searchParams.get("q") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError("查询参数不合法", 422, zodDetails(parsed.error));
  }

  const { status, q } = parsed.data;

  try {
    const plans = await prisma.plan.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q } },
                { description: { contains: q } },
              ],
            }
          : {}),
      },
      include: planInclude,
      orderBy: { createdAt: "desc" },
    });

    return jsonOk(plans);
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * POST /api/plans
 * body: { title, description?, category?, targetDate?, tasks?: [{ title, dueDate? }] }
 */
export async function POST(request: Request) {
  const body = await readJson(request, createPlanSchema);
  if (!body.ok) return body.response;

  const { tasks, ...plan } = body.data;

  try {
    const created = await prisma.plan.create({
      data: {
        ...plan,
        tasks: tasks?.length
          ? {
              create: tasks.map((task, index) => ({
                title: task.title,
                dueDate: task.dueDate ?? null,
                position: index,
              })),
            }
          : undefined,
      },
      include: planInclude,
    });

    return jsonOk(created, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
