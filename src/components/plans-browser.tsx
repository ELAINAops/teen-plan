"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PlanRow = {
  id: string;
  title: string;
  description: string | null;
  /** plan = 普通计划；finance = 财务报表 */
  kind: string;
  createdAt: string;
  tasks?: { id: string }[];
};

const PLAN_KINDS = [
  { value: "plan", label: "普通计划", hint: "任务清单" },
  { value: "finance", label: "财务计划", hint: "收入支出账本" },
] as const;

export function PlansBrowser() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"plan" | "finance">("plan");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlanRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/plans", { cache: "no-store" })
      .then((res) => res.json())
      .then((body) => {
        if (alive && Array.isArray(body?.data)) setPlans(body.data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  function closeCreate() {
    if (saving) return;
    setOpen(false);
    setTitle("");
    setKind("plan");
    setError(null);
  }

  async function createPlan(event: React.FormEvent) {
    event.preventDefault();
    const name = title.trim();
    if (!name || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name, kind }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message ?? "创建失败，稍后再试");
      setPlans((prev) => [body.data as PlanRow, ...prev]);
      setTitle("");
      setKind("plan");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建失败，稍后再试");
    } finally {
      setSaving(false);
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
      if (event.key === "Escape" && !saving) {
        setOpen(false);
        setTitle("");
        setKind("plan");
        setError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving]);

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/plans/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? "删除失败，稍后再试");
      }
      setPlans((prev) => prev.filter((plan) => plan.id !== deleteTarget.id));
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
      <div className="rounded-3xl border-2 border-cyan-700 bg-white/85 p-3 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3">
          {loading ? (
            <div className="h-24 w-full animate-pulse rounded-2xl bg-cyan-50" />
          ) : null}

          {!loading && plans.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-zinc-500">
              还没有计划，点下面的「+」新建一个。
            </p>
          ) : null}

          {plans.map((plan) => (
            <div
              key={plan.id}
              className="group relative flex h-24 w-full items-center justify-between gap-4 rounded-2xl border border-cyan-200 bg-white px-5 transition hover:border-cyan-400 hover:bg-cyan-50/50"
            >
              <Link
                href={`/plans/${plan.id}`}
                aria-label={`打开计划：${plan.title}`}
                className="absolute inset-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
              />

              <span className="pointer-events-none min-w-0">
                <span className="block truncate text-lg font-bold text-cyan-950">{plan.title}</span>
                {plan.description ? (
                  <span className="mt-1 block truncate text-[13px] text-zinc-500">
                    {plan.description}
                  </span>
                ) : null}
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
          ))}

          {/* 最后一个计划下面的「+」矩形：点开后给新计划起名 */}
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setError(null);
            }}
            className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-cyan-300 bg-cyan-50/40 text-sm font-semibold text-cyan-800 transition hover:border-cyan-500 hover:bg-cyan-50"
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
