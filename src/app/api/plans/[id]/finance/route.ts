import { prisma } from "@/lib/prisma";
import { financeEntrySchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";

/** 记一笔收入 / 支出 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: planId } = await context.params;

  const parsed = await readJson(request, financeEntrySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
      select: { id: true },
    });
    if (!plan) return jsonError("这个计划不见了", 404);

    const entry = await prisma.financeEntry.create({
      data: { planId, ...parsed.data },
    });

    return jsonOk(entry, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
