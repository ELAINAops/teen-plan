import { prisma } from "@/lib/prisma";
import { goalInputSchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";

const GOAL_ID = "current";

/** 读取当前目标；没设置过时返回 data: null */
export async function GET() {
  try {
    const goal = await prisma.goal.findUnique({ where: { id: GOAL_ID } });
    return jsonOk(goal);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 设置 / 覆盖目标（单例 upsert） */
export async function PUT(request: Request) {
  const parsed = await readJson(request, goalInputSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const goal = await prisma.goal.upsert({
      where: { id: GOAL_ID },
      create: { id: GOAL_ID, text: parsed.data.text },
      update: { text: parsed.data.text },
    });
    return jsonOk(goal);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 清空目标（用于重新体验首次引导） */
export async function DELETE() {
  try {
    await prisma.goal.deleteMany({ where: { id: GOAL_ID } });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST() {
  return jsonError("请使用 PUT 保存目标", 405);
}
