import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { MemoryBrowser } from "@/components/memory-browser";

export const metadata: Metadata = { title: "忆盒 · TEEN PLAN" };

export default function MemoryPage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center px-5 py-5 sm:px-10 sm:py-6">
        <Brand />
      </header>

      <section className="flex flex-1 justify-center px-2 pb-3 sm:items-start sm:px-10 sm:pb-24">
        <div className="flex w-full max-w-3xl flex-col">
          <div className="flex flex-1 flex-col px-3 sm:px-0">
            <MemoryBrowser />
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
