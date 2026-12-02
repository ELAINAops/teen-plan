import { prisma } from "@/lib/prisma";
import { buildPeriods, MIN_PERIODS } from "@/lib/periods";
import { periodCountSchema } from "@/lib/validation";
import { handleRouteError, jsonOk, readJson } from "@/lib/api";

/** 读出课程表设置（单例，没有就按 12 节算） */
async function readSetting() {
  const setting = await prisma.timetableSetting.findUnique({ where: { id: "current" } });
  const count = setting?.periodCount ?? MIN_PERIODS;
  const rows = await prisma.periodTime.findMany();
  return { count, periods: buildPeriods(count, rows) };
}

export async function GET() {
  try {
    return jsonOk(await readSetting());
  } catch (error) {
    return handleRouteError(error);
  }
}

/** 调整一天有几节课：body { count } */
export async function PATCH(request: Request) {
  const parsed = await readJson(request, periodCountSchema);
  if (!parsed.ok) return parsed.response;

  try {
    await prisma.timetableSetting.upsert({
      where: { id: "current" },
      update: { periodCount: parsed.data.count },
      create: { id: "current", periodCount: parsed.data.count },
    });
    return jsonOk(await readSetting());
  } catch (error) {
    return handleRouteError(error);
  }
}
