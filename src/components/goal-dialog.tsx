"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/client";

type GoalDialogProps = {
  /** 已保存的目标，编辑时预填 */
  initialText?: string;
  /** 首次进入时的引导动画节奏更长；编辑时更短 */
  firstVisit: boolean;
  onSaved: (text: string) => void;
  /** 传了才显示「取消」，首次引导不可关闭 */
  onClose?: () => void;
};

export function GoalDialog({
  initialText = "",
  firstVisit,
  onSaved,
  onClose,
}: GoalDialogProps) {
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 动画到输入框出现后再聚焦，避免破坏出场节奏
  useEffect(() => {
    const timer = setTimeout(
      () => inputRef.current?.focus(),
      firstVisit ? 900 : 260,
    );
    return () => clearTimeout(timer);
  }, [firstVisit]);

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value) {
      setError("写一句你的目标吧");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await apiRequest("/api/goal", {
        method: "PUT",
        body: JSON.stringify({ text: value }),
      });
      setLeaving(true);
      setTimeout(() => onSaved(value), 300);
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败，请再试一次");
      setBusy(false);
    }
  }

  // 首次引导节奏：图标 0ms、标题 420ms、说明 560ms、表单 700ms
  const delay = (firstVisitMs: number) =>
    firstVisit ? firstVisitMs : Math.round(firstVisitMs / 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={firstVisit ? "设定你的目标" : "修改你的目标"}
      className={`goal-wash fixed inset-0 z-50 overflow-y-auto bg-[#f8f6ff]/90 backdrop-blur-md transition-[opacity,transform] duration-300 ${
        leaving ? "pointer-events-none scale-[0.98] opacity-0" : "opacity-100"
      }`}
    >
      <div className="relative flex min-h-full items-center justify-center px-6 py-16">
        <div
          aria-hidden
          className="goal-drift pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[38rem] rounded-full bg-[radial-gradient(circle_at_center,#e9e3ff_0%,rgba(233,227,255,0.5)_45%,transparent_70%)]"
        />

        <div className="w-full max-w-xl">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="absolute right-6 top-6 grid size-9 place-items-center rounded-full text-zinc-400 transition hover:bg-white hover:text-zinc-600"
            >
              ✕
            </button>
          ) : null}

          {/* 图标 + 扩散光环 */}
          <div className="relative mx-auto size-16">
            <span className="goal-ring absolute inset-0 z-0 rounded-2xl border border-violet-400/70" />
            <span
              className="goal-ring absolute inset-0 z-0 rounded-2xl border border-violet-300/70"
              style={{ animationDelay: "320ms" }}
            />
            <div className="goal-pop relative z-10 grid size-16 place-items-center rounded-2xl bg-violet-600 text-2xl text-white shadow-xl shadow-violet-600/30">
              ◆
            </div>
          </div>

          <h2
            className="goal-fade-up mt-9 text-center text-2xl font-black leading-snug tracking-tight text-zinc-900 sm:text-3xl"
            style={{ animationDelay: `${delay(430)}ms` }}
          >
            {firstVisit ? "先说说，你现在最大的目标是什么？" : "更新你的目标"}
          </h2>

          <p
            className="goal-fade-up mt-3 text-center text-sm leading-6 text-zinc-500"
            style={{ animationDelay: `${delay(580)}ms` }}
          >
            {firstVisit
              ? "不用想得太正式，一句话就够。以后打开首页，它会一直在那里。"
              : "新的目标会替换掉首页现在显示的那句话。"}
          </p>

          <form
            onSubmit={handleSubmit}
            className="goal-fade-up mt-10"
            style={{ animationDelay: `${delay(730)}ms` }}
          >
            <input
              ref={inputRef}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                if (error) setError(null);
              }}
              maxLength={140}
              placeholder="比如：期末数学考进全班前十"
              className="w-full rounded-2xl border border-zinc-200 bg-white px-5 py-4 text-lg text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
            />

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs tabular-nums text-zinc-400">
                {text.trim().length}/140
              </span>
              <div className="flex items-center gap-2">
                {onClose ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full px-4 py-2.5 text-sm font-semibold text-zinc-500 transition hover:bg-white hover:text-zinc-700"
                  >
                    取消
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "保存中…" : firstVisit ? "就用这个目标" : "保存"}
                </button>
              </div>
            </div>

            {error ? (
              <p className="mt-3 text-sm text-rose-500" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </div>
      </div>
    </div>
  );
}
