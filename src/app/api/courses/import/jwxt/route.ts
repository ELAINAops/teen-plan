import { NextResponse } from "next/server";
import { importFromJwxt, JwxtError } from "@/lib/jwxt";
import { jsonError } from "@/lib/api";

export const POST = async (request: Request) => {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("请求格式不对", 400);
  }

  const body = payload as { baseUrl?: string; username?: string; password?: string };
  if (typeof body?.baseUrl !== "string" || typeof body?.username !== "string" || typeof body?.password !== "string") {
    return jsonError("请填完整的教务地址、学号和密码", 422);
  }

  try {
    const result = await importFromJwxt({
      baseUrl: body.baseUrl,
      username: body.username,
      password: body.password,
    });
    return NextResponse.json({
      data: {
        courses: result.courses,
        sourceUrl: result.scheduleUrl,
        warnings: result.warnings,
        loginUrl: result.loginUrl,
      },
    });
  } catch (error) {
    if (error instanceof JwxtError) return jsonError(error.message, 422);
    const message = error instanceof Error ? error.message : "导入失败";
    return jsonError(message === "fetch failed" ? "连不上教务系统，确认校园网或地址" : message, 502);
  }
};

export const GET = async () => jsonError("请用 POST 提交教务系统信息", 405);
