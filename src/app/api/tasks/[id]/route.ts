import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { updateTaskSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/tasks/:id —— 勾选完成、改标题或截止日期 */
export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const body = await readJson(request, updateTaskSchema);
  if (!body.ok) return body.response;

  if (Object.keys(body.data).length === 0) {
    return jsonError("没有需要更新的字段", 400);
  }

  try {
    const task = await prisma.task.update({
      where: { id },
      data: body.data,
    });
    return jsonOk(task);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** DELETE /api/tasks/:id */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  try {
    await prisma.task.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
