import Link from "next/link";
import { Brand } from "@/components/brand";

export function SectionPlaceholder({
  emoji,
  title,
  note,
  backHref = "/",
  backLabel = "← 回到我的目标",
}: {
  emoji: string;
  title: string;
  note: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center gap-2 px-6 py-6 sm:px-10">
        <Brand />
      </header>

      <section className="flex flex-1 items-center px-6 pb-24 sm:px-10">
        <div className="mx-auto w-full max-w-2xl text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-3xl border border-cyan-100 bg-white text-2xl shadow-sm">
            <span aria-hidden>{emoji}</span>
          </div>
          <h1 className="mt-6 text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-500">{note}</p>
          <Link
            href={backHref}
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition hover:border-cyan-400 hover:bg-cyan-50 hover:text-cyan-800"
          >
            {backLabel}
          </Link>
        </div>
      </section>
    </main>
  );
}
