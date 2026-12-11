"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FinanceChart } from "@/components/finance-chart";
import { formatMoney, parseYuanToCents } from "@/lib/money";
import { isPresetNote, noteGroupsFor } from "@/lib/finance-notes";

export type FinanceEntryView = {
  id: string;
  kind: "income" | "expense";
  amountCents: number;
  note: string | null;
  occurredAt: string;
};

type Props = {
  planId: string;
  title: string;
  initialEntries: FinanceEntryView[];
};

type DateParts = { year: string; month: string; day: string };

type Draft = {
  id: string | null;
  kind: "income" | "expense";
  amount: string;
  date: DateParts;
  note: string;
  /** 备注选了「自定义」时显示输入框 */
  customNote: boolean;
};

/** 今天（按上海时间）的年 / 月 / 日 */
function todayParts(): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/** 把「年 / 月 / 日」拼成只精确到天的时间，统一存中午 UTC，避免时区挪一天 */
function partsToIso(parts: DateParts): string | null {
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString();
}

/** 2026-12-09T12:00:00.000Z → 2026/12/09 */
function formatDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, "/");
}

function isoToParts(iso: string): DateParts {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return { year, month, day };
}

export function FinancePanel({ planId, title, initialEntries }: Props) {
  const [entries, setEntries] = useState<FinanceEntryView[]>(initialEntries);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const activeNoteRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  const incomeCents = entries
    .filter((entry) => entry.kind === "income")
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const expenseCents = entries
    .filter((entry) => entry.kind === "expense")
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const remainingCents = incomeCents - expenseCents;

  const sortedEntries = [...entries].sort((a, b) =>
    b.occurredAt.localeCompare(a.occurredAt),
  );

  useEffect(() => {
    if (!noteOpen) return;
    const timer = window.setTimeout(() => {
      activeNoteRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [noteOpen]);

  useEffect(() => {
    if (!draft) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (noteOpen) setNoteOpen(false);
      else if (confirmDelete) setConfirmDelete(false);
      else setDraft(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draft, confirmDelete, noteOpen]);

  function openCreate() {
    setDraft({ id: null, kind: "income", amount: "", date: todayParts(), note: "", customNote: false });
    setConfirmDelete(false);
    setError(null);
  }

  function openEdit(entry: FinanceEntryView) {
    const noteText = entry.note ?? "";
    setDraft({
      id: entry.id,
      kind: entry.kind,
      amount: (entry.amountCents / 100).toFixed(2),
      date: isoToParts(entry.occurredAt),
      note: noteText,
      customNote: noteText.length > 0 && !isPresetNote(noteText),
    });
    setConfirmDelete(false);
    setError(null);
  }

  function setDatePart(part: keyof DateParts, value: string) {
    if (!draft) return;
    const digits = value.replace(/\D/g, "");
    const max = part === "year" ? 4 : 2;
    setDraft({ ...draft, date: { ...draft.date, [part]: digits.slice(0, max) } });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;

    const amountCents = parseYuanToCents(draft.amount);
    if (amountCents === null) {
      setError("请输入大于 0 的金额，最多两位小数");
      return;
    }

    const occurredAt = partsToIso(draft.date);
    if (!occurredAt) {
      setError("日期不对，检查一下年 / 月 / 日");
      return;
    }

    setSaving(true);
    setError(null);
    const editing = Boolean(draft.id);
    fetch(
      editing
        ? `/api/plans/${planId}/finance/${draft.id}`
        : `/api/plans/${planId}/finance`,
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: draft.kind,
          amountCents,
          occurredAt,
          note: draft.note.trim() || null,
        }),
      },
    )
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          setError(body?.error?.message ?? "没记上，再试一次");
          return;
        }
        const saved = body.data as FinanceEntryView;
        setEntries((prev) =>
          editing
            ? prev.map((entry) => (entry.id === saved.id ? saved : entry))
            : [saved, ...prev],
        );
        setDraft(null);
      })
      .catch(() => setError("网络出问题了，再试一次"))
      .finally(() => setSaving(false));
  }

  async function removeEntry() {
    if (!draft?.id) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/plans/${planId}/finance/${draft.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setError("没删掉，再试一次");
        return;
      }
      setEntries((prev) => prev.filter((entry) => entry.id !== draft.id));
      setConfirmDelete(false);
      setDraft(null);
    } catch {
      setError("网络出问题了，再试一次");
    } finally {
      setDeleting(false);
    }
  }

  const dateFields: { key: keyof DateParts; label: string; width: string }[] = [
    { key: "year", label: "年", width: "w-20" },
    { key: "month", label: "月", width: "w-14" },
    { key: "day", label: "日", width: "w-14" },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="sr-only">{title}</h1>

      {/* 顶部汇总：剩余钱财 | 总收入 | 总支出 */}
      <section
        aria-label="财务概览"
        className="rounded-3xl border-2 border-cyan-700 bg-white/85 px-4 py-6 shadow-sm sm:px-6"
      >
        <dl className="flex items-center justify-center gap-x-2.5 gap-y-3 text-center sm:gap-x-8">
          <div className="min-w-0 flex-1 sm:flex-none sm:min-w-28">
            <dt className="text-xs font-medium text-cyan-700/80">剩余钱财</dt>
            <dd
              className={`mt-1 whitespace-nowrap text-xl font-black tabular-nums sm:text-2xl ${
                remainingCents < 0 ? "text-rose-600" : "text-cyan-950"
              }`}
            >
              {formatMoney(remainingCents)}
            </dd>
          </div>

          <span aria-hidden className="select-none text-lg font-light text-cyan-500/70 sm:text-xl">
            |
          </span>

          <div className="min-w-0 flex-1 sm:flex-none sm:min-w-28">
            <dt className="text-xs font-medium text-cyan-700/80">总收入</dt>
            <dd className="mt-1 whitespace-nowrap text-xl font-black tabular-nums text-emerald-700 sm:text-2xl">
              {formatMoney(incomeCents)}
            </dd>
          </div>

          <span aria-hidden className="select-none text-lg font-light text-cyan-500/70 sm:text-xl">
            |
          </span>

          <div className="min-w-0 flex-1 sm:flex-none sm:min-w-28">
            <dt className="text-xs font-medium text-cyan-700/80">总支出</dt>
            <dd className="mt-1 whitespace-nowrap text-xl font-black tabular-nums text-rose-600 sm:text-2xl">
              {formatMoney(expenseCents)}
            </dd>
          </div>
        </dl>
      </section>

      {/* 收支明细：右上角 ＋ 记一笔；点任意一笔可以改 */}
      <section className="mt-5 rounded-3xl border border-cyan-200 bg-white/85 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-cyan-950">收支明细</h2>
          <button
            type="button"
            onClick={openCreate}
            aria-label="记一笔"
            className="grid size-8 place-items-center rounded-full bg-cyan-700 text-lg font-bold leading-none text-white transition hover:bg-cyan-800 focus-visible:ring-4 focus-visible:ring-cyan-200 focus-visible:outline-none"
          >
            +
          </button>
        </div>

        {sortedEntries.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 px-4 py-3 text-xs text-cyan-800/70">
            还没有记录，点右上角的 ＋ 记一笔。
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-cyan-100">
            {sortedEntries.map((entry) => {
              const income = entry.kind === "income";
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => openEdit(entry)}
                    aria-label={`修改这笔：${income ? "收入" : "支出"} ${formatMoney(entry.amountCents)}`}
                    className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-cyan-50/70"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          income
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {income ? "收入" : "支出"}
                      </span>
                      {entry.note ? (
                        <span className="truncate text-xs text-cyan-700/60">{entry.note}</span>
                      ) : null}
                    </span>
                    <span className="flex shrink-0 items-baseline gap-3">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          income ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {income ? "+" : "-"}
                        {formatMoney(entry.amountCents)}
                      </span>
                      <span className="text-xs tabular-nums text-cyan-700/60">
                        {formatDate(entry.occurredAt)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <FinanceChart entries={entries} />

      {draft ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={draft.id ? "修改这一笔" : "记一笔"}
          className="fixed inset-0 z-50 grid place-items-center bg-cyan-950/30 px-6 backdrop-blur-sm"
          onClick={() => setDraft(null)}
        >
          <form
            onSubmit={submit}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div
                role="group"
                aria-label="收入或支出"
                className="flex shrink-0 rounded-2xl bg-cyan-50 p-1"
              >
                {(["income", "expense"] as const).map((kind) => {
                  const active = draft.kind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDraft({ ...draft, kind, note: "", customNote: false })}
                      className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition sm:px-3.5 ${
                        active
                          ? kind === "income"
                            ? "bg-emerald-600 text-white shadow-sm"
                            : "bg-rose-600 text-white shadow-sm"
                          : "text-cyan-800/75 hover:bg-white/70"
                      }`}
                    >
                      {kind === "income" ? "收入" : "支出"}
                    </button>
                  );
                })}
              </div>

              <input
                autoFocus
                inputMode="decimal"
                value={draft.amount}
                onChange={(event) => setDraft({ ...draft, amount: event.target.value })}
                placeholder="请输入金额"
                aria-label="金额"
                className="min-w-0 flex-1 rounded-2xl border border-cyan-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-cyan-500"
              />
            </div>

            {/* 日期：三个小矩形（年 / 月 / 日）+ 日历按钮 */}
            <div className="mt-3 flex items-center gap-2">
              {dateFields.map((field) => (
                <div key={field.key} className="relative">
                  <input
                    inputMode="numeric"
                    value={draft.date[field.key]}
                    onChange={(event) => setDatePart(field.key, event.target.value)}
                    aria-label={field.label}
                    className={`${field.width} rounded-2xl border border-cyan-200 bg-white py-2.5 pr-6 pl-3 text-sm tabular-nums text-zinc-900 outline-none focus:border-cyan-500`}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] text-cyan-700/50">
                    {field.label}
                  </span>
                </div>
              ))}

              <button
                type="button"
                aria-label="用日历选日期"
                onClick={() => {
                  const picker = pickerRef.current as
                    | (HTMLInputElement & { showPicker?: () => void })
                    | null;
                  if (!picker) return;
                  picker.value = `${draft.date.year.padStart(4, "0")}-${draft.date.month.padStart(2, "0")}-${draft.date.day.padStart(2, "0")}`;
                  if (typeof picker.showPicker === "function") picker.showPicker();
                  else picker.click();
                }}
                className="ml-auto grid size-9 shrink-0 place-items-center rounded-xl border border-cyan-200 bg-white text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
                  <rect x="3" y="4.5" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M3 8h14M7 3v3M13 3v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>

              <input
                ref={pickerRef}
                type="date"
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                  if (!event.target.value) return;
                  setDraft({ ...draft, date: isoToParts(event.target.value) });
                }}
                className="pointer-events-none absolute size-0 opacity-0"
              />
            </div>

            {/* 备注：点开自绘面板，收入和支出各有一套选项 */}
            <button
              type="button"
              aria-label="备注"
              aria-haspopup="dialog"
              onClick={() => setNoteOpen(true)}
              className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-cyan-200 bg-white px-3 py-2.5 text-left text-sm outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
            >
              <span
                className={
                  draft.customNote || draft.note ? "truncate text-zinc-900" : "truncate text-zinc-400"
                }
              >
                {draft.customNote ? draft.note || "自定义备注…" : draft.note || "选择备注（可不选）"}
              </span>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4 shrink-0 text-cyan-600">
                <path d="m6 8 4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {draft.customNote ? (
              <input
                autoFocus
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
                maxLength={40}
                aria-label="自定义备注"
                placeholder="写点什么，比如「和同学吃饭」"
                className="mt-2 w-full rounded-2xl border border-cyan-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-cyan-500"
              />
            ) : null}

            {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}

            <div className="mt-6 flex items-center justify-between gap-3">
              {draft.id ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="删除这笔记录"
                  className="grid size-9 place-items-center rounded-full border border-rose-100 bg-rose-50 text-rose-500 transition hover:border-rose-200 hover:bg-rose-100"
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
                    <path d="M4 5.5h12M8 5.5V4h4v1.5M6 5.5l.7 9.5h6.6l.7-9.5M8.5 8v5M11.5 8v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : (
                <span />
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="rounded-full border border-zinc-200 bg-white px-5 py-2 text-sm font-semibold text-zinc-900 transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
                >
                  {saving ? "保存中…" : "确定"}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {noteOpen && draft ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="选择备注"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-cyan-950/40 backdrop-blur-sm sm:items-center"
          onClick={() => setNoteOpen(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[82vh] w-full flex-col rounded-t-3xl border border-cyan-100 bg-white shadow-2xl sm:max-w-sm sm:rounded-3xl"
          >
            <span aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-cyan-200 sm:hidden" />
            <div className="flex items-center justify-between px-5 pt-3 pb-2 sm:pt-4">
              <div>
                <p className="text-sm font-bold text-cyan-950">选择备注</p>
                <p className="mt-0.5 text-[11px] text-cyan-700/60">
                  {draft.kind === "income" ? "收入" : "支出"} · 选一个，或自己写
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                aria-label="关闭备注选项"
                className="grid size-8 place-items-center rounded-full text-cyan-700/60 transition hover:bg-cyan-50 hover:text-cyan-800"
              >
                ✕
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setDraft({ ...draft, note: "", customNote: false });
                  setNoteOpen(false);
                }}
                ref={!draft.note && !draft.customNote ? activeNoteRef : undefined}
                className={`mt-1 flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition sm:py-2.5 ${
                  !draft.note && !draft.customNote
                    ? "bg-cyan-700 text-white"
                    : "text-cyan-900 hover:bg-cyan-50"
                }`}
              >
                不选备注
                {!draft.note && !draft.customNote ? <CheckMark /> : null}
              </button>

              {noteGroupsFor(draft.kind).map((group) => (
                <section key={group.group || "flat"}>
                  {group.group ? (
                    <p className="sticky top-0 z-[1] mt-3 bg-white/95 px-3 py-1 text-[11px] font-semibold tracking-wide text-cyan-700/55 backdrop-blur">
                      {group.group}
                    </p>
                  ) : null}
                  {group.items.map((item) => {
                    const active = !draft.customNote && draft.note === item;
                    return (
                      <button
                        key={item}
                        ref={active ? activeNoteRef : undefined}
                        type="button"
                        onClick={() => {
                          setDraft({ ...draft, note: item, customNote: false });
                          setNoteOpen(false);
                        }}
                        className={`mt-1 flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition sm:py-2.5 ${
                          active ? "bg-cyan-700 text-white" : "text-cyan-900 hover:bg-cyan-50"
                        }`}
                      >
                        {item}
                        {active ? <CheckMark /> : null}
                      </button>
                    );
                  })}
                </section>
              ))}

              <button
                type="button"
                onClick={() => {
                  setDraft({ ...draft, note: "", customNote: true });
                  setNoteOpen(false);
                }}
                className={`mt-3 flex w-full items-center justify-between rounded-xl border border-dashed px-3 py-3 text-left text-sm transition sm:py-2.5 ${
                  draft.customNote
                    ? "border-cyan-500 bg-cyan-50 text-cyan-900"
                    : "border-cyan-200 text-cyan-800 hover:bg-cyan-50"
                }`}
              >
                自定义备注…
                <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
                  <path d="M4 15.5 15.5 4M9 4h6.5v6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmDelete && draft?.id ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="删除这笔记录"
          className="fixed inset-0 z-[60] grid place-items-center bg-cyan-950/40 px-6 backdrop-blur-sm"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xs rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <p className="text-sm font-semibold text-zinc-900">你确定要删除这笔记录吗？</p>
            <p className="mt-1 text-xs text-zinc-500">删掉之后就找不回来了。</p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-full border border-zinc-200 bg-white px-5 py-2 text-sm font-semibold text-zinc-900 transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={removeEntry}
                disabled={deleting}
                className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {deleting ? "删除中…" : "确定"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <Link
        href="/plans"
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
      >
        ← 回到计划
      </Link>
    </div>
  );
}

function CheckMark() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-4">
      <path d="m4.5 10.5 3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
