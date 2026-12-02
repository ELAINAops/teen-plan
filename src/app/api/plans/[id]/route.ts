import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { updatePlanSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

const planInclude = {
  tasks: { orderBy: { position: "asc" as const } },
};

/** GET /api/plans/:id */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  try {
    const plan = await prisma.plan.findUnique({
      where: { id },
      include: planInclude,
    });
    if (!plan) return jsonError("计划不存在", 404);
    return jsonOk(plan);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** PATCH /api/plans/:id —— 支持部分更新 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const body = await readJson(request, updatePlanSchema);
  if (!body.ok) return body.response;

  if (Object.keys(body.data).length === 0) {
    return jsonError("没有需要更新的字段", 400);
  }

  try {
    const updated = await prisma.plan.update({
      where: { id },
      data: body.data,
      include: planInclude,
    });
    return jsonOk(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/plans/:id —— 级联删除其下任务 */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  try {
    await prisma.plan.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
