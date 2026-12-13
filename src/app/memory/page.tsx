import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { MemoryBrowser } from "@/components/memory-browser";

export const metadata: Metadata = { title: "忆盒 · TEEN PLAN" };

export default function MemoryPage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center px-6 py-6 sm:px-10">
        <Brand />
      </header>

      <section className="flex flex-1 items-start justify-center px-6 pb-24 sm:px-10">
        <div className="w-full max-w-3xl">
          <MemoryBrowser />

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition hover:border-cyan-400 hover:bg-cyan-50 hover:text-cyan-800"
          >
            ← 回到我的目标
          </Link>
        </div>
      </section>
    </main>
  );
}
