"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/local/store";
import type { Plan } from "@/lib/local/types";

const PLAN_KINDS = [
  { value: "plan", label: "普通计划", hint: "任务清单" },
  { value: "finance", label: "财务计划", hint: "收入支出账本" },
] as const;

const PLAN_MODES = [
  { value: "habit", label: "习惯计划", hint: "每天/每周坚持，没有截止日期" },
  { value: "goal", label: "目的计划", hint: "有截止日期，做完可以打勾" },
] as const;

function pad2(value: string) {
  return value.padStart(2, "0");
}

function isGoalPlan(plan: Plan) {
  return plan.kind === "plan" && plan.mode === "goal";
}

export function PlansBrowser() {
  const { plans: plansStore, ready } = useStore();
  const plans = plansStore.list;
  const loading = !ready;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"plan" | "finance">("plan");
  const [mode, setMode] = useState<"habit" | "goal">("habit");
  const [deadline, setDeadline] = useState({ year: "", month: "", day: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Plan | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function resetCreate() {
    setTitle("");
    setKind("plan");
    setMode("habit");
    setDeadline({ year: "", month: "", day: "" });
    setError(null);
  }

  function closeCreate() {
    if (saving) return;
    setOpen(false);
    resetCreate();
  }

  async function createPlan(event: React.FormEvent) {
    event.preventDefault();
    const name = title.trim();
    if (!name || saving) return;
    setSaving(true);
    setError(null);
    try {
      let targetDate: string | null = null;
      if (kind === "plan" && mode === "goal") {
        const y = deadline.year.trim();
        const m = deadline.month.trim();
        const d = deadline.day.trim();
        if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(d)) {
          setError("截止日期不对，检查一下年 / 月 / 日");
          return;
        }
        const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
        if (
          date.getUTCFullYear() !== Number(y) ||
          date.getUTCMonth() !== Number(m) - 1 ||
          date.getUTCDate() !== Number(d)
        ) {
          setError("截止日期不对，检查一下年 / 月 / 日");
          return;
        }
        targetDate = `${y}-${pad2(m)}-${pad2(d)}`;
      }
      await plansStore.create({
        title: name,
        kind,
        mode: kind === "plan" ? mode : "habit",
        targetDate,
      });
      setOpen(false);
      resetCreate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建失败，稍后再试");
    } finally {
      setSaving(false);
    }
  }

  async function toggleDone(plan: Plan, next: boolean) {
    setListError(null);
    try {
      await plansStore.toggleDone(plan.id, next);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "操作失败，再试一次");
    }
  }

  useEffect(() => {
    if (!deleteTarget) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !deleting) setDeleteTarget(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) closeCreate();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saving]);

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await plansStore.remove(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "删除失败，稍后再试");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {/* 浏览矩形：每个计划一张等高等宽的圆角矩形，纵向排列 */}
      <div className="flex flex-1 flex-col rounded-2xl border-2 border-cyan-700 bg-white/85 p-2 shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-1 flex-col gap-2.5 sm:gap-3">
          {loading ? (
            <div className="h-24 w-full animate-pulse rounded-2xl bg-cyan-50" />
          ) : null}

          {!loading && plans.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-zinc-500">
              还没有计划，点下面的「+」新建一个。
            </p>
          ) : null}

          {listError ? <p className="px-2 text-xs text-red-500">{listError}</p> : null}

          {plans.map((plan) => {
            const goal = isGoalPlan(plan);
            const done = plan.status === "done";
            return (
            <div
              key={plan.id}
              className="group relative flex min-h-28 w-full items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-white px-4 py-4 transition hover:border-cyan-400 hover:bg-cyan-50/50 sm:h-24 sm:min-h-0 sm:gap-4 sm:px-5 sm:py-0"
            >
              <Link
                href={`/plan?id=${plan.id}`}
                aria-label={`打开计划：${plan.title}`}
                className="absolute inset-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
              />

              <span className="pointer-events-none flex min-w-0 items-start gap-2.5">
                {goal ? (
                  <button
                    type="button"
                    aria-label={done ? `取消完成：${plan.title}` : `标记完成：${plan.title}`}
                    aria-pressed={done}
                    title={done ? "取消完成" : "标记为完成"}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void toggleDone(plan, !done);
                    }}
                    className={`pointer-events-auto relative z-10 mt-1 grid size-5 shrink-0 place-items-center rounded-[6px] border-2 transition ${
                      done
                        ? "border-cyan-700 bg-cyan-700 text-white"
                        : "border-cyan-600 bg-white hover:border-cyan-700 hover:bg-cyan-50"
                    }`}
                  >
                    {done ? (
                      <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="none">
                        <path
                          d="M3.5 8.5 6.5 11.5 12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </button>
                ) : null}

                <span className="min-w-0">
                  <span
                    className={`block truncate text-lg font-bold ${
                      done ? "text-zinc-400 line-through" : "text-cyan-950"
                    }`}
                  >
                    {plan.title}
                  </span>
                  {goal && plan.targetDate ? (
                    <span className="mt-0.5 block text-xs tabular-nums text-cyan-700/70">
                      截止 {plan.targetDate.slice(0, 10).replaceAll("-", "/")}
                    </span>
                  ) : null}
                  {plan.description ? (
                    <span className="mt-1 line-clamp-2 text-[13px] text-zinc-500 sm:truncate">
                      {plan.description}
                    </span>
                  ) : null}
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-2 text-xs text-cyan-700/70">
                {plan.kind === "finance" ? (
                  <span className="pointer-events-none rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold text-cyan-700">
                    财务报表
                  </span>
                ) : null}

                {plan.tasks?.length ? (
                  <span className="pointer-events-none">{plan.tasks.length} 个任务</span>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setDeleteTarget(plan);
                    setDeleteError(null);
                  }}
                  aria-label={`删除计划：${plan.title}`}
                  title="删除计划"
                  className="relative z-10 grid size-8 place-items-center rounded-full text-cyan-700/70 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4"
                  >
                    <path d="M4 7h16" />
                    <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
                    <path d="M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>

                <span aria-hidden className="pointer-events-none text-cyan-700 transition group-hover:translate-x-0.5">
                  →
                </span>
              </span>
            </div>
            );
          })}

          {/* 最后一个计划下面的「+」矩形：点开后给新计划起名 */}
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setError(null);
            }}
            className="mt-auto flex h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-cyan-300 bg-cyan-50/40 text-sm font-semibold text-cyan-800 transition hover:border-cyan-500 hover:bg-cyan-50"
          >
            <span
              aria-hidden
              className="grid size-8 place-items-center rounded-full bg-cyan-700 text-lg leading-none text-white"
            >
              +
            </span>
            新建计划
          </button>
        </div>
      </div>

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/30 p-4 backdrop-blur-sm sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-plan-title"
            className="w-full max-w-sm rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <h2 id="delete-plan-title" className="text-base font-bold text-zinc-900">
              确定要删除这个计划吗？
            </h2>
            <p className="mt-1 truncate text-xs text-zinc-500">
              「{deleteTarget.title}」删掉之后就找不回来了。
            </p>

            {deleteError ? <p className="mt-2 text-xs text-red-500">{deleteError}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 disabled:opacity-60"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="rounded-xl bg-cyan-400 px-4 py-2 text-sm font-semibold text-cyan-950 transition hover:bg-cyan-300 disabled:opacity-60"
              >
                {deleting ? "删除中…" : "确定"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/30 p-4 backdrop-blur-sm sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCreate();
          }}
        >
          <form
            onSubmit={createPlan}
            className="w-full max-w-md rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-zinc-900">新建计划</h2>
            <p className="mt-1 text-xs text-zinc-500">先起个名字，进去以后再加任务。</p>

            <label htmlFor="plan-title" className="mt-4 block text-xs font-medium text-zinc-600">
              计划名称
            </label>
            <input
              id="plan-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={40}
              placeholder="比如：暑假存 2000 块"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
            />

            {kind === "plan" ? (
              <>
                <p className="mt-4 text-xs font-medium text-zinc-600">计划类型</p>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {PLAN_MODES.map((option) => {
                    const active = mode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMode(option.value)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? "border-cyan-600 bg-cyan-50 ring-2 ring-cyan-200"
                            : "border-zinc-200 bg-white hover:border-cyan-300 hover:bg-cyan-50/50"
                        }`}
                      >
                        <span className="block text-sm font-semibold text-cyan-950">{option.label}</span>
                        <span className="mt-0.5 block text-[11px] text-cyan-700/60">{option.hint}</span>
                      </button>
                    );
                  })}
                </div>

                {mode === "goal" ? (
                  <>
                    <label htmlFor="plan-deadline-year" className="mt-4 block text-xs font-medium text-zinc-600">
                      截止日期
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      {(
                        [
                          { key: "year", label: "年", width: "w-24", placeholder: "2026" },
                          { key: "month", label: "月", width: "w-20", placeholder: "MM" },
                          { key: "day", label: "日", width: "w-20", placeholder: "DD" },
                        ] as const
                      ).map((field) => (
                        <div key={field.key} className="relative">
                          <input
                            id={field.key === "year" ? "plan-deadline-year" : undefined}
                            inputMode="numeric"
                            value={deadline[field.key]}
                            placeholder={field.placeholder}
                            onChange={(event) => {
                              const digits = event.target.value.replace(/\D/g, "");
                              setDeadline({ ...deadline, [field.key]: digits });
                            }}
                            maxLength={field.key === "year" ? 4 : 2}
                            aria-label={field.label}
                            className={`${field.width} rounded-xl border border-cyan-200 bg-white py-2 pr-7 pl-3 text-sm tabular-nums text-zinc-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200`}
                          />
                          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-cyan-700/50">
                            {field.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </>
            ) : null}

            <p className="mt-4 text-xs font-medium text-zinc-600">计划类别</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {PLAN_KINDS.map((option) => {
                const active = kind === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(option.value)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? "border-cyan-600 bg-cyan-50 ring-2 ring-cyan-200"
                        : "border-zinc-200 bg-white hover:border-cyan-300 hover:bg-cyan-50/50"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-cyan-950">{option.label}</span>
                    <span className="mt-0.5 block text-[11px] text-cyan-700/60">{option.hint}</span>
                  </button>
                );
              })}
            </div>

            {error ? <p className="mt-2 text-xs text-red-500">{error}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCreate}
                disabled={saving}
                className="rounded-full px-4 py-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-60"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="rounded-full bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {saving ? "创建中…" : "创建"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
