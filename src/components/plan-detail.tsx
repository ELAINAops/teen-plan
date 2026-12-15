"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FinancePanel } from "@/components/finance-panel";
import { PlanKindIcon } from "@/components/icons";
import { PlanSettleActions } from "@/components/plan-settle-actions";
import { useStore } from "@/lib/local/store";
import { STATUS_LABELS } from "@/lib/constants";
import { todayISO } from "@/lib/dates";
import type { Task, TaskStage } from "@/lib/local/types";
import { planKindTheme } from "@/lib/plan-kinds";

function day(iso: string | null) {
  return iso ? iso.slice(0, 10).replace(/-/g, "/") : "";
}

const STAGES: { value: TaskStage; label: string }[] = [
  { value: "start", label: "开始" },
  { value: "ongoing", label: "持续" },
  { value: "finish", label: "收尾" },
];

function stageLabel(stage: TaskStage) {
  return STAGES.find((item) => item.value === stage)?.label ?? "开始";
}

function pad2(value: string) {
  return value.padStart(2, "0");
}

/** 校验并拼出 YYYY-MM-DD；不合法返回 null */
function buildDate(year: string, month: string, day: string): string | null {
  const y = year.trim();
  const m = month.trim();
  const d = day.trim();
  if (!/^\d{4}$/.test(y) || !/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(d)) return null;
  const yNum = Number(y);
  const mNum = Number(m);
  const dNum = Number(d);
  const date = new Date(Date.UTC(yNum, mNum - 1, dNum));
  if (
    date.getUTCFullYear() !== yNum ||
    date.getUTCMonth() !== mNum - 1 ||
    date.getUTCDate() !== dNum
  ) {
    return null;
  }
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) => {
    const ad = a.dueDate ?? "9999-12-31";
    const bd = b.dueDate ?? "9999-12-31";
    if (ad !== bd) return ad < bd ? -1 : 1;
    return a.createdAt < b.createdAt ? -1 : 1;
  });
}

export function PlanDetail({ planId }: { planId: string }) {
  const { plans, ready, data } = useStore();
  const plan = plans.get(planId);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<TaskStage>("start");
  const [deadline, setDeadline] = useState({ year: "", month: "", day: "" });
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (deleteTarget) {
        if (!deleting) setDeleteTarget(null);
        return;
      }
      if (open && !saving) closeCreate();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saving, deleteTarget, deleting]);

  const tasks = useMemo(() => (plan ? sortTasks(plan.tasks) : []), [plan]);

  function resetTaskForm() {
    setTitle("");
    setStage("start");
    setDeadline({ year: "", month: "", day: "" });
    setError(null);
  }

  function closeCreate() {
    if (saving) return;
    setOpen(false);
    resetTaskForm();
  }

  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <div className="h-9 w-2/3 animate-pulse rounded-full bg-cyan-100" />
        <div className="mt-6 h-48 w-full animate-pulse rounded-3xl bg-cyan-50" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="mx-auto w-full max-w-2xl text-center">
        <h1 className="text-2xl font-bold text-zinc-900">这个计划不见了</h1>
        <p className="mt-2 text-sm text-zinc-500">可能已经在别的设备上删掉了，或者链接不对。</p>
        <Link
          href="/plans"
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
        >
          ← 回到计划
        </Link>
      </div>
    );
  }

  if (plan.kind === "finance") {
    return <FinancePanel planId={plan.id} title={plan.title} />;
  }

  const memory = data.memories.find((item) => item.planId === plan.id);
  const today = todayISO();

  async function createTask(event: React.FormEvent) {
    event.preventDefault();
    if (saving || !plan) return;
    const dueDate = buildDate(deadline.year, deadline.month, deadline.day);
    if (!dueDate) {
      setError("截止时间不对，检查一下年 / 月 / 日");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await plans.addTask(plan.id, { title, stage, dueDate });
      setOpen(false);
      resetTaskForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加失败，再试一次");
    } finally {
      setSaving(false);
    }
  }

  async function toggleTask(task: Task) {
    if (!plan) return;
    setActionError(null);
    try {
      await plans.toggleTask(plan.id, task.id, !task.done);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "操作失败");
    }
  }

  async function confirmDelete() {
    if (!plan || !deleteTarget || deleting) return;
    setDeleting(true);
    setActionError(null);
    try {
      await plans.removeTask(plan.id, deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  }

  async function quickAddTask(taskTitle: string) {
    if (!plan) return;
    setActionError(null);
    try {
      await plans.addTask(plan.id, {
        title: taskTitle,
        stage: "start",
        dueDate: plan.targetDate && plan.targetDate >= today ? plan.targetDate : today,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "添加失败");
    }
  }

  const theme = planKindTheme(plan.kind);
  const doneCount = tasks.filter((task) => task.done).length;
  const totalCount = tasks.length;
  const percent = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="relative overflow-hidden rounded-3xl border-2 border-cyan-700 bg-white/85 shadow-sm">
        <div className={`bg-gradient-to-br px-5 pt-5 pb-5 sm:px-6 sm:pt-6 ${theme.hero}`}>
          <div className="flex items-start gap-3.5 sm:gap-4">
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-2xl ring-1 sm:size-12 ${theme.tile}`}
            >
              <PlanKindIcon kind={plan.kind} className="size-5 sm:size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-none text-cyan-800/70">
                <span className={`rounded-full px-2 py-1 font-semibold ${theme.chip}`}>
                  {theme.label}
                </span>
                {plan.targetDate ? (
                  <span className="tabular-nums">截止 {day(plan.targetDate)}</span>
                ) : null}
                {plan.status !== "active" ? (
                  <span className="font-semibold">{STATUS_LABELS[plan.status]}</span>
                ) : null}
              </div>
              <h1 className="mt-2 break-words text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-3xl">
                {plan.title}
              </h1>
              <p className="mt-1.5 text-[11px] text-cyan-800/60">
                {totalCount} 个任务 · 创建于 {day(plan.createdAt)}
              </p>
            </div>
          </div>

          {totalCount > 0 ? (
            <div className="mt-4 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/70 ring-1 ring-cyan-100">
                <div
                  className={`h-full rounded-full transition-all ${theme.bar}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-cyan-800/70">
                {doneCount}/{totalCount}
              </span>
            </div>
          ) : null}
        </div>

        <div className="px-5 pt-5 pb-20 sm:px-6">
          <p className="text-sm text-zinc-500">{plan.description ?? "还没有写说明。"}</p>

          {tasks.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {tasks.map((task) => {
                const current = !task.done && task.dueDate !== null && task.dueDate >= today;
                return (
                  <li
                    key={task.id}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${
                      current
                        ? "border-cyan-600 bg-cyan-50/70 ring-2 ring-cyan-600 ring-offset-2 ring-offset-white/80 shadow-lg shadow-cyan-700/15"
                        : "border-cyan-100 bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={task.done ? `取消完成：${task.title}` : `标记完成：${task.title}`}
                      aria-pressed={task.done}
                      onClick={() => void toggleTask(task)}
                      className={`grid size-6 shrink-0 place-items-center rounded-lg border-2 transition ${
                        task.done
                          ? "border-cyan-700 bg-cyan-700 text-white"
                          : "border-cyan-600 bg-white text-transparent hover:border-cyan-700 hover:bg-cyan-50"
                      }`}
                    >
                      <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none">
                        <path
                          d="M3.5 8.5 6.5 11.5 12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-bold ${
                          task.done ? "text-zinc-400 line-through" : "text-cyan-950"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-2 text-[11px] text-cyan-700/70">
                        <span className="rounded-full bg-cyan-100 px-2 py-0.5 font-semibold text-cyan-800">
                          {stageLabel(task.stage)}
                        </span>
                        {task.dueDate ? (
                          <span className="tabular-nums">截止 {day(task.dueDate)}</span>
                        ) : null}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`删除具体计划：${task.title}`}
                      title="删除"
                      onClick={() => setDeleteTarget(task)}
                      className="grid size-8 shrink-0 place-items-center rounded-full text-cyan-700/60 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none">
                        <path
                          d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : theme.suggestions.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {theme.suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void quickAddTask(suggestion)}
                  className="rounded-full border border-dashed border-cyan-300 bg-white/70 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:border-cyan-500 hover:bg-cyan-50"
                >
                  ＋ {suggestion}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 px-4 py-3 text-xs text-cyan-800/70">
              还没有具体计划，点右下角的 ＋ 添加一个。
            </p>
          )}

          {actionError ? <p className="mt-3 text-xs text-red-500">{actionError}</p> : null}

          {plan.status !== "active" ? (
            <div className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800">
              <p className="font-semibold">
                {plan.outcome === "done" ? "这件事做完了" : "先放下了"}
                {plan.completedAt ? ` · ${day(plan.completedAt)}` : ""} · 已收进忆盒
              </p>
              {memory?.note ? <p className="mt-1 text-emerald-900/70">「{memory.note}」</p> : null}
              <Link
                href="/memory"
                className="mt-2 inline-block font-semibold underline underline-offset-2"
              >
                去忆盒看看
              </Link>
            </div>
          ) : null}

          <button
            type="button"
            aria-label="添加具体计划"
            onClick={() => setOpen(true)}
            className="absolute right-4 bottom-4 grid size-10 place-items-center rounded-full border-2 border-cyan-700 bg-white text-2xl leading-none font-light text-cyan-700 transition hover:bg-cyan-50"
          >
            +
          </button>
        </div>
      </div>

      <PlanSettleActions planId={plan.id} />

      <Link
        href="/plans"
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
      >
        ← 回到计划
      </Link>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/40 backdrop-blur-[2px] sm:items-center sm:p-4">
          <div className="absolute inset-0" aria-hidden onClick={closeCreate} />
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-dialog-title"
            onSubmit={(event) => void createTask(event)}
            className="relative z-10 flex max-h-[88vh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl border border-cyan-100 bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-6"
          >
            <div>
              <h2 id="task-dialog-title" className="text-lg font-bold text-zinc-900">
                添加具体计划
              </h2>
              <p className="mt-1 text-xs text-zinc-400">记下要做的事、处在哪个阶段、什么时候截止。</p>
            </div>

            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-zinc-600">
                具体计划名称
              </label>
              <input
                id="task-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="例如：完成数学错题本"
                maxLength={80}
                autoFocus
                className="mt-1.5 w-full rounded-xl border border-cyan-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-600">阶段选择</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {STAGES.map((option) => {
                  const active = stage === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStage(option.value)}
                      className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                        active
                          ? "border-cyan-600 bg-cyan-50 text-cyan-950 ring-2 ring-cyan-200"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-cyan-300 hover:bg-cyan-50/50"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-zinc-600">计划截止时间</p>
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
            </div>

            {error ? <p className="text-xs text-rose-600">{error}</p> : null}

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={closeCreate}
                disabled={saving}
                className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-500 transition hover:text-zinc-700 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-50"
              >
                {saving ? "保存中…" : "确定"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-cyan-950/40 p-4 backdrop-blur-[2px]">
          <div className="relative z-10 w-full max-w-xs rounded-3xl border border-cyan-100 bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-zinc-900">确定要删除这个具体计划吗？</h2>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              「{deleteTarget.title}」删掉之后就找不回来了。
            </p>
            <div className="mt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-700 ring-1 ring-zinc-300 transition hover:bg-zinc-50 disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="rounded-full bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-50"
              >
                {deleting ? "删除中…" : "确定"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
