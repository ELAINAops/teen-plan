import { Prisma } from "@prisma/client";
import type { ZodError, ZodType } from "zod";

/** 统一成功响应 */
export function jsonOk<T>(data: T, status = 200) {
  return Response.json({ data }, { status });
}

/** 统一失败响应 */
export function jsonError(
  message: string,
  status = 400,
  details?: unknown,
) {
  return Response.json({ error: { message, details } }, { status });
}

export function zodDetails(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join(".") || "(root)",
    message: issue.message,
  }));
}

/** 解析并校验请求体；失败时返回 { ok:false, response } */
export async function readJson<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: jsonError("请求体必须是合法的 JSON", 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError("参数校验失败", 422, zodDetails(parsed.error)),
    };
  }
  return { ok: true, data: parsed.data };
}

/** 统一处理路由里抛出的异常（含 Prisma 已知错误） */
export function handleRouteError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return jsonError("资源不存在", 404);
    }
    if (error.code === "P2002") {
      return jsonError("数据冲突：已存在相同记录", 409);
    }
  }
  console.error("[api] unhandled error:", error);
  return jsonError("服务器内部错误", 500);
}
