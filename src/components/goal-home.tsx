"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoalDialog } from "./goal-dialog";

export function GoalHome({ initialText }: { initialText: string | null }) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [editing, setEditing] = useState(initialText === null);

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[42rem] bg-[radial-gradient(65%_60%_at_50%_0%,#efeaff_0%,rgba(239,234,255,0.4)_45%,transparent_75%)]"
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
        <div className="mx-auto w-full max-w-3xl">
          {text ? (
            <div key={text} className="goal-fade-up">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-400">
                你现在最大的目标
              </p>
              <h1 className="mt-6 text-4xl font-black leading-[1.15] tracking-tight text-zinc-900 sm:text-6xl">
                {text}
              </h1>
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="rounded-full border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-violet-400 hover:text-violet-600"
                >
                  修改目标
                </button>
                <span className="text-xs text-zinc-400">
                  每次打开首页，它都会出现在这里
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-400">正在准备你的目标…</p>
          )}
        </div>
      </section>

      <footer className="px-6 pb-8 text-xs text-zinc-400 sm:px-10">
        TEEN PLAN · 把今天做完的小事，攒成大目标
      </footer>

      {editing ? (
        <GoalDialog
          firstVisit={text === null}
          initialText={text ?? ""}
          onSaved={(next) => {
            setText(next);
            setEditing(false);
            router.refresh();
          }}
          onClose={text === null ? undefined : () => setEditing(false)}
        />
      ) : null}
    </main>
  );
}
