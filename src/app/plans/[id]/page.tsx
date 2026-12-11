import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { Brand } from "@/components/brand";
import { FinancePanel } from "@/components/finance-panel";

export const metadata: Metadata = { title: "计划详情 · TEEN PLAN" };

/** 财务报表页：顶部汇总 + 收支明细（明细里可以记一笔） */
async function FinanceDetail({
  plan,
}: {
  plan: { id: string; title: string; description: string | null };
}) {
  await connection();

  const entries = await prisma.financeEntry.findMany({
    where: { planId: plan.id },
    orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
  });

  return (
    <FinancePanel
      planId={plan.id}
      title={plan.title}
      initialEntries={entries.map((entry) => ({
        id: entry.id,
        kind: entry.kind as "income" | "expense",
        amountCents: entry.amountCents,
        note: entry.note,
        occurredAt: entry.occurredAt.toISOString(),
      }))}
    />
  );
}

async function TaskPlanDetail({
  plan,
}: {
  plan: {
    title: string;
    description: string | null;
    createdAt: Date;
    tasks: { id: string }[];
  };
}) {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="text-3xl font-black tracking-tight text-zinc-900">{plan.title}</h1>
      <p className="mt-2 text-xs text-zinc-500">
        {plan.tasks.length} 个任务 · 创建于 {plan.createdAt.toISOString().slice(0, 10)}
      </p>

      <div className="mt-6 rounded-3xl border-2 border-cyan-700 bg-white/85 p-6">
        <p className="text-sm text-zinc-500">
          {plan.description ?? "这个计划还没有写说明。"}
        </p>
        <p className="mt-4 rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 px-4 py-3 text-xs text-cyan-800/70">
          具体的任务清单之后会放在这里。
        </p>
      </div>

      <Link
        href="/plans"
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
      >
        ← 回到计划
      </Link>
    </div>
  );
}

async function PlanDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const plan = await prisma.plan.findUnique({
    where: { id },
    include: { tasks: { orderBy: { position: "asc" } } },
  });

  if (!plan) {
    return (
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 className="text-2xl font-bold text-zinc-900">这个计划不见了</h1>
        <p className="mt-2 text-sm text-zinc-500">可能已经被删除。</p>
        <Link
          href="/plans"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
        >
          ← 回到计划
        </Link>
      </div>
    );
  }

  if (plan.kind === "finance") return <FinanceDetail plan={plan} />;

  return <TaskPlanDetail plan={plan} />;
}

export default function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center px-6 py-6 sm:px-10">
        <Brand />
      </header>

      <section className="flex flex-1 items-start justify-center px-6 pb-24 sm:px-10">
        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-2xl">
              <div className="h-9 w-2/3 animate-pulse rounded-full bg-cyan-100" />
              <div className="mt-6 h-48 w-full animate-pulse rounded-3xl bg-cyan-50" />
            </div>
          }
        >
          <PlanDetail params={params} />
        </Suspense>
      </section>
    </main>
  );
}
