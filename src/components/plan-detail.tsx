"use client";

import Link from "next/link";
import { FinancePanel } from "@/components/finance-panel";
import { PlanSettleActions } from "@/components/plan-settle-actions";
import { useStore } from "@/lib/local/store";
import { STATUS_LABELS } from "@/lib/constants";

function day(iso: string | null) {
  return iso ? iso.slice(0, 10).replace(/-/g, "/") : "";
}

export function PlanDetail({ planId }: { planId: string }) {
  const { plans, ready, data } = useStore();
  const plan = plans.get(planId);

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <div className="h-9 w-2/3 animate-pulse rounded-full bg-cyan-100" />
        <div className="mt-6 h-48 w-full animate-pulse rounded-3xl bg-cyan-50" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 className="text-2xl font-bold text-zinc-900">这个计划不见了</h1>
        <p className="mt-2 text-sm text-zinc-500">可能已经在别的设备上删掉了，或者链接不对。</p>
        <Link
          href="/plans"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
        >
          ← 回到计划
        </Link>
      </div>
    );
  }

  if (plan.kind === "finance") {
    return <FinancePanel planId={plan.id} title={plan.title} />;
  }

  const memory = data.memories.find((item) => item.planId === plan.id);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="text-3xl font-black tracking-tight text-zinc-900">{plan.title}</h1>
      <p className="mt-2 text-xs text-zinc-500">
        {plan.tasks.length} 个任务 · 创建于 {day(plan.createdAt)}
        {plan.status !== "active" ? ` · ${STATUS_LABELS[plan.status]}` : ""}
      </p>

      <div className="mt-6 rounded-3xl border-2 border-cyan-700 bg-white/85 p-6">
        <p className="text-sm text-zinc-500">{plan.description ?? "这个计划还没有写说明。"}</p>

        {plan.tasks.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {plan.tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                    task.done
                      ? "border-cyan-700 bg-cyan-700 text-white"
                      : "border-cyan-300 bg-white text-transparent"
                  }`}
                >
                  ✓
                </span>
                <span className={task.done ? "text-zinc-400 line-through" : "text-zinc-700"}>
                  {task.title}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 px-4 py-3 text-xs text-cyan-800/70">
            具体的任务清单之后会放在这里。
          </p>
        )}

        {plan.status !== "active" ? (
          <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800">
            <p className="font-semibold">
              {plan.outcome === "done" ? "这件事做完了" : "先放下了"}
              {plan.completedAt ? ` · ${day(plan.completedAt)}` : ""} · 已收进忆盒
            </p>
            {memory?.note ? <p className="mt-1 text-emerald-900/70">「{memory.note}」</p> : null}
            <Link href="/memory" className="mt-2 inline-block font-semibold underline underline-offset-2">
              去忆盒看看
            </Link>
          </div>
        ) : null}
      </div>

      <PlanSettleActions planId={plan.id} />

      <Link
        href="/plans"
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
      >
        ← 回到计划
      </Link>
    </div>
  );
}
