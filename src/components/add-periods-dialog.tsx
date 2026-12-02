"use client";

import { useState } from "react";
import { MAX_PERIODS } from "@/lib/periods";

type Props = {
  count: number;
  onClose: () => void;
  onExtended: (count: number) => void;
};

export function AddPeriodsDialog({ count, onClose, onExtended }: Props) {
  const [value, setValue] = useState(count + 1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const min = Math.min(count + 1, MAX_PERIODS);

  function stepBy(delta: number) {
    setValue((prev) => Math.min(MAX_PERIODS, Math.max(min, prev + delta)));
    setError(null);
  }

  async function handleSubmit() {
    const next = Number(value);
    if (!Number.isInteger(next) || next < min || next > MAX_PERIODS) {
      setError(`请填 ${min}–${MAX_PERIODS} 之间的整数`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/periods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: next }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message ?? "保存失败，请稍后再试");
      onExtended(body.data.count as number);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败，请稍后再试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/30 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">增加节次</h2>
            <p className="mt-1 text-xs text-zinc-400">
              现在一天 {count} 节，最多 {MAX_PERIODS} 节
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-xl p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600"
          >
            <svg viewBox="0 0 20 20" fill="none" className="size-4">
              <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="mt-6 text-sm text-zinc-500">你要增加到几节？</p>
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => stepBy(-1)}
            disabled={value <= min}
            className="grid size-10 place-items-center rounded-xl border border-zinc-200 text-lg text-zinc-500 transition hover:border-cyan-300 hover:text-cyan-600 disabled:opacity-40"
          >
            −
          </button>
          <input
            value={value}
            onChange={(event) => {
              setValue(Number(event.target.value.replace(/[^\d]/g, "")));
              setError(null);
            }}
            inputMode="numeric"
            className="w-24 rounded-xl border border-zinc-200 bg-white py-2.5 text-center text-2xl font-semibold tabular-nums text-zinc-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
          />
          <button
            type="button"
            onClick={() => stepBy(1)}
            disabled={value >= MAX_PERIODS}
            className="grid size-10 place-items-center rounded-xl border border-zinc-200 text-lg text-zinc-500 transition hover:border-cyan-300 hover:text-cyan-600 disabled:opacity-40"
          >
            ＋
          </button>
        </div>

        {error ? <p className="mt-3 text-center text-xs text-red-500">{error}</p> : null}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-700"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="rounded-xl bg-cyan-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-50"
          >
            {saving ? "保存中…" : `延长到 ${value} 节`}
          </button>
        </div>
      </div>
    </div>
  );
}
