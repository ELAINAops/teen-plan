import { prisma } from "@/lib/prisma";
import { buildPeriods, defaultPeriod, MAX_PERIODS } from "@/lib/periods";
import { periodTimeSchema } from "@/lib/validation";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";

type Params = { params: Promise<{ index: string }> };

function parseIndex(raw: string) {
  const index = Number(raw);
  if (!Number.isInteger(index) || index < 1 || index > MAX_PERIODS) {
    return null;
  }
  return index;
}

/** 保存某一节的自定义上下课时间 */
export async function PATCH(request: Request, { params }: Params) {
  const { index: raw } = await params;
  const index = parseIndex(raw);
  if (!index) return jsonError("节次不存在", 404);

  const parsed = await readJson(request, periodTimeSchema);
  if (!parsed.ok) return parsed.response;

  try {
    await prisma.periodTime.upsert({
      where: { index },
      update: parsed.data,
      create: { index, ...parsed.data },
    });
    const [rows, setting] = await Promise.all([
      prisma.periodTime.findMany(),
      prisma.timetableSetting.findUnique({ where: { id: "current" } }),
    ]);
    return jsonOk(buildPeriods(setting?.periodCount ?? 12, rows)[index - 1]);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 恢复某一节的默认时间 */
export async function DELETE(_request: Request, { params }: Params) {
  const { index: raw } = await params;
  const index = parseIndex(raw);
  if (!index) return jsonError("节次不存在", 404);

  try {
    await prisma.periodTime.deleteMany({ where: { index } });
    return jsonOk(defaultPeriod(index));
  } catch (error) {
    return handleRouteError(error);
  }
}
