"use client";

import { useEffect, useState } from "react";
import { MOODS, MOOD_LABELS, type Mood } from "@/lib/constants";
import { useStore } from "@/lib/local/store";

type Mode = "done" | "dropped";

/**
 * 计划详情页底部的两个动作：完成 / 先放下。
 * 点下去会把这个计划收进忆盒（status、outcome、completedAt 一起写）。
 */
export function PlanSettleActions({ planId }: { planId: string }) {
  const { plans } = useStore();
  const plan = plans.get(planId);
  const [mode, setMode] = useState<Mode | null>(null);
  const [note, setNote] = useState("");
  const [mood, setMood] = useState<Mood | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) setMode(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, saving]);

  if (!plan || plan.kind === "finance" || plan.status !== "active") return null;

  function open(next: Mode) {
    setMode(next);
    setNote("");
    setMood(null);
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!mode || saving) return;
    setSaving(true);
    setError(null);
    try {
      await plans.settle(planId, {
        outcome: mode,
        note: note.trim() || undefined,
        mood: mood ?? undefined,
        dropNote: mode === "dropped" ? note.trim() || undefined : undefined,
      });
      setMode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "没存上，再试一次");
    } finally {
      setSaving(false);
    }
  }

  const done = mode === "done";

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => open("done")}
          className="rounded-full bg-cyan-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800"
        >
          完成这个计划
        </button>
        <button
          type="button"
          onClick={() => open("dropped")}
          className="rounded-full border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-600 transition hover:border-cyan-300 hover:text-cyan-700"
        >
          先放下
        </button>
        <span className="text-xs text-zinc-400">收进忆盒后还能补一句话</span>
      </div>

      {mode ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/30 p-4 backdrop-blur-sm sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget && !saving) setMode(null);
          }}
        >
          <form
            onSubmit={submit}
            className="w-full max-w-md rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-zinc-900">
              {done ? "这件事做完了" : "先把它放下"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {done
                ? "它会变成忆盒里的一条，记着今天是哪天。"
                : "不是失败，只是先不做了。忆盒里同样会留下一条。"}
            </p>

            <label htmlFor="settle-note" className="mt-4 block text-xs font-medium text-zinc-600">
              {done ? "想留一句话吗（可以不写）" : "为什么先放下？（可以不写）"}
            </label>
            <textarea
              id="settle-note"
              autoFocus
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={140}
              rows={3}
              placeholder={
                done
                  ? "比如：最后一套卷子写完，图书馆那天空得吓人。"
                  : "比如：十一月开始就没时间了，明年再来。"
              }
              className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
            />

            <div className="mt-3 flex flex-wrap gap-1.5">
              {MOODS.map((key) => {
                const active = mood === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMood(active ? null : key)}
                    className={
                      active
                        ? "rounded-full border border-cyan-700 bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-cyan-800"
                        : "rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-600 transition hover:border-cyan-300 hover:text-cyan-700"
                    }
                  >
                    {MOOD_LABELS[key]}
                  </button>
                );
              })}
            </div>

            {error ? <p className="mt-2 text-xs text-red-500">{error}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMode(null)}
                disabled={saving}
                className="rounded-full px-4 py-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-60"
              >
                再想想
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {saving ? "收进去…" : done ? "完成" : "放下"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
