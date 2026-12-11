import { prisma } from "@/lib/prisma";
import { financeEntrySchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";

/** 修改已有的一笔收入 / 支出 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; entryId: string }> },
) {
  const { id: planId, entryId } = await context.params;

  const parsed = await readJson(request, financeEntrySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const existing = await prisma.financeEntry.findFirst({
      where: { id: entryId, planId },
      select: { id: true },
    });
    if (!existing) return jsonError("这笔记录不见了", 404);

    const entry = await prisma.financeEntry.update({
      where: { id: entryId },
      data: parsed.data,
    });

    return jsonOk(entry);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 删除一笔收入 / 支出 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; entryId: string }> },
) {
  const { id: planId, entryId } = await context.params;

  try {
    const result = await prisma.financeEntry.deleteMany({
      where: { id: entryId, planId },
    });
    if (result.count === 0) return jsonError("这笔记录不见了", 404);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
