import Link from "next/link";

export function SectionPlaceholder({
  emoji,
  title,
  note,
}: {
  emoji: string;
  title: string;
  note: string;
}) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(60%_60%_at_50%_0%,#efeaff_0%,rgba(239,234,255,0.35)_45%,transparent_75%)]"
      />

      <header className="flex items-center gap-2 px-6 py-6 sm:px-10">
        <span className="grid size-8 place-items-center rounded-lg bg-violet-600 text-sm text-white">
          ◆
        </span>
        <span className="text-sm font-bold tracking-tight text-zinc-900">
          TEEN PLAN
        </span>
      </header>

      <section className="flex flex-1 items-center px-6 pb-24 sm:px-10">
        <div className="mx-auto w-full max-w-2xl text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-3xl border border-zinc-200 bg-white text-2xl shadow-sm">
            <span aria-hidden>{emoji}</span>
          </div>
          <h1 className="mt-6 text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-500">{note}</p>
          <Link
            href="/"
            className="mt-8 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-violet-400 hover:text-violet-600"
          >
            ← 回到我的目标
          </Link>
        </div>
      </section>
    </main>
  );
}
