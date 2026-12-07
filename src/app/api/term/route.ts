import { prisma } from "@/lib/prisma";
import { handleRouteError, jsonError, jsonOk, readJson } from "@/lib/api";
import { z } from "zod";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const termSchema = z.object({
  startDate: z
    .string()
    .regex(ISO_DATE, "日期格式应为 YYYY-MM-DD")
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "这个日期不存在"),
});

function toDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toISODate(date: Date | null): string | null {
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

/** 学期信息：第一周的周一 */
export const GET = async () => {
  try {
    const setting = await prisma.timetableSetting.findUnique({ where: { id: "current" } });
    return jsonOk({ startDate: toISODate(setting?.termStart ?? null) });
  } catch (error) {
    return handleRouteError(error);
  }
};

/** 设置学期第一周的周一（传 null 表示清除） */
export const PUT = async (request: Request) => {
  try {
    const parsed = await readJson(request, termSchema.partial());
    if (!parsed.ok) return parsed.response;

    const startDate = parsed.data.startDate;
    const value = startDate ? toDate(startDate) : null;

    const setting = await prisma.timetableSetting.upsert({
      where: { id: "current" },
      create: { id: "current", periodCount: 12, termStart: value },
      update: { termStart: value },
    });

    return jsonOk({ startDate: toISODate(setting.termStart) });
  } catch (error) {
    return handleRouteError(error);
  }
};

export const POST = async () => jsonError("请用 PUT 提交学期信息", 405);
