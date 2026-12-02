"use client";

import { useState } from "react";
import type { Period } from "@/lib/periods";
import { toMinutes } from "@/lib/periods";
import { TimeWheel } from "@/components/time-wheel";

const HOURS = Array.from({ length: 24 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

type Props = {
  period: Period;
  /** 还没设置过的节次用这段建议时间做初值 */
  suggest: { start: string; end: string };
  onClose: () => void;
  onSaved: (period: Period) => void;
  onReset: (period: Period) => void;
};

function splitTime(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return { hour, minute };
}

export function PeriodDialog({ period, suggest, onClose, onSaved, onReset }: Props) {
  const filled = period.start !== null && period.end !== null;
  const start = splitTime(period.start ?? suggest.start);
  const end = splitTime(period.end ?? suggest.end);

  const [startHour, setStartHour] = useState(start.hour);
  const [startMinute, setStartMinute] = useState(start.minute);
  const [endHour, setEndHour] = useState(end.hour);
  const [endMinute, setEndMinute] = useState(end.minute);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const startText = `${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}`;
  const endText = `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`;

  async function handleSubmit() {
    if (toMinutes(endText) <= toMinutes(startText)) {
      setError("下课时间要晚于上课时间");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/periods/${period.index}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start: startText, end: endText }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "保存失败，请稍后再试");
      }
      onSaved(body.data as Period);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败，请稍后再试");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/periods/${period.index}`, { method: "DELETE" });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? "恢复失败，请稍后再试");
      }
      onReset(body.data as Period);
    } catch (err) {
      setError(err instanceof Error ? err.message : "恢复失败，请稍后再试");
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
      <div className="w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">第 {period.index} 节的时间</h2>
            <p className="mt-1 text-xs text-zinc-400">
              {filled ? "改完只影响课程表第一列显示，不影响已排的课" : "这一节还没有时间，选一个保存就行"}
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

        <div className="mt-6 flex items-center justify-center gap-2">
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs text-zinc-500">从</span>
            <div className="flex items-center gap-1">
              <TimeWheel values={HOURS} value={startHour} onChange={setStartHour} label="上课小时" />
              <span className="text-lg font-semibold text-zinc-300">:</span>
              <TimeWheel values={MINUTES} value={startMinute} onChange={setStartMinute} label="上课分钟" />
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-2">
            <span className="text-xs text-zinc-500">到</span>
            <div className="flex items-center gap-1">
              <TimeWheel values={HOURS} value={endHour} onChange={setEndHour} label="下课小时" />
              <span className="text-lg font-semibold text-zinc-300">:</span>
              <TimeWheel values={MINUTES} value={endMinute} onChange={setEndMinute} label="下课分钟" />
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-sm tabular-nums text-zinc-500">
          从 {startText} 到 {endText}
        </p>

        {error ? <p className="mt-3 text-center text-xs text-red-500">{error}</p> : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          {filled ? (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="text-sm font-semibold text-zinc-400 transition hover:text-zinc-600 disabled:opacity-50"
            >
              恢复默认
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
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
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
