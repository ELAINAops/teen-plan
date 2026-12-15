import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { PlansBrowser } from "@/components/plans-browser";

export const metadata: Metadata = { title: "计划 · TEEN PLAN" };

export default function PlansPage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center px-5 py-5 sm:px-10 sm:py-6">
        <Brand />
      </header>

      <section className="flex flex-1 justify-center px-2 pb-3 sm:items-start sm:px-10 sm:pb-24">
        <div className="flex w-full max-w-3xl flex-col">
          <div className="px-3 sm:px-0">
            <h1 className="text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">计划</h1>
            <p className="mt-2 text-sm text-zinc-600">每个计划都是独立的一页，点开就能看。</p>
          </div>

          <div className="mt-4 flex flex-1 flex-col sm:mt-6">
            <PlansBrowser />
          </div>

          <div className="px-3 pb-2 sm:px-0">
            <Link
              href="/"
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-3 text-sm font-semibold text-cyan-700 shadow-sm transition hover:border-cyan-400 hover:bg-cyan-50 hover:text-cyan-800 sm:mt-6 sm:py-2.5"
            >
              ← 回到我的目标
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
