import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonOk } from "@/lib/api";

/** 健康检查：服务是否在线 + 数据库是否可读写 */
export async function GET() {
  // Cache Components 下显式声明「请求时执行」，避免构建期预渲染
  await connection();
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({
      ok: true,
      service: "teen-plan",
      database: "up",
      latencyMs: Date.now() - startedAt,
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[health] database check failed:", error);
    return Response.json(
      {
        data: {
          ok: false,
          service: "teen-plan",
          database: "down",
          latencyMs: Date.now() - startedAt,
          time: new Date().toISOString(),
        },
      },
      { status: 503 },
    );
  }
}
