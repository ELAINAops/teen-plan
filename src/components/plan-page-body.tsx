"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PlanDetail } from "@/components/plan-detail";

export function PlanPageBody() {
  const params = useSearchParams();
  const id = params.get("id");

  if (!id) {
    return (
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 className="text-2xl font-bold text-zinc-900">没有指定计划</h1>
        <p className="mt-2 text-sm text-zinc-500">从计划列表里点一个计划进来吧。</p>
        <Link
          href="/plans"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
        >
          ← 回到计划
        </Link>
      </div>
    );
  }

  return <PlanDetail planId={id} />;
}
