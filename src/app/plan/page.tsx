import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { PlanPageBody } from "@/components/plan-page-body";

export const metadata: Metadata = { title: "计划详情 · TEEN PLAN" };

export default function PlanPage() {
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
          <PlanPageBody />
        </Suspense>
      </section>
    </main>
  );
}
