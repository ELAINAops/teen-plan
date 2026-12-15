"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MOOD_LABELS, MOODS, type Mood } from "@/lib/constants";
import { dayLabel } from "@/lib/memory";
import { fileToPhotoDataUrl } from "@/lib/photo";
import { useStore } from "@/lib/local/store";
import type { MemoryItem } from "@/lib/local/types";

/** 一条回忆：一行清单，点开可以补一句话 */
function MemoryRow({
  item,
  expanded,
  onToggle,
}: {
  item: MemoryItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { memory, plans } = useStore();
  const [note, setNote] = useState(item.note ?? "");
  const [mood, setMood] = useState<Mood | null>((item.mood as Mood) ?? null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const date = new Date(item.occurredAt);
  const dropped = item.kind === "dropped";
  const free = item.kind === "free";
  const pct = item.progressTotal > 0 ? `${item.progressDone}/${item.progressTotal}` : null;
  const planAlive = item.planId ? Boolean(plans.get(item.planId)) : false;

  async function save() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await memory.update(item.id, { note: note.trim() || null, mood });
    } catch (err) {
      setError(err instanceof Error ? err.message : "没保存上，再试一次");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (removing) return;
    if (!window.confirm("把这条从盒子里拿出来吗？拿出来就找不回来了。")) return;
    setRemoving(true);
    setError(null);
    try {
      await memory.remove(item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "没删掉，再试一次");
      setRemoving(false);
    }
  }

  return (
    <div className="border-b border-zinc-100 last:border-b-0">
      <div className="flex items-start">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-xl px-3 py-4 text-left transition hover:bg-cyan-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700 sm:py-3.5"
        >
          <span
            aria-hidden
            className={
              dropped
                ? "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-zinc-400 text-[9px] text-zinc-400"
                : free
                  ? "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] border-cyan-600/50 bg-white text-[9px] text-cyan-700"
                  : "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-cyan-700 text-[9px] leading-none text-white"
            }
          >
            {dropped ? "·" : free ? "" : "✓"}
          </span>

          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-bold text-cyan-950 sm:text-[15px]">
              {item.titleSnapshot}
            </span>
            {item.note ? (
              <span className="mt-1 block truncate text-xs text-zinc-500">{item.note}</span>
            ) : (
              <span className="mt-1 block truncate text-xs text-zinc-400">
                {dropped ? "先放下了" : free ? "自己写的" : "做完啦"} · 点开可以留一句话
              </span>
            )}
            {item.photo ? (
              <span className="mt-2 block">
                {/* 本地 data URL，不需要 next/image 优化 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.photo}
                  alt=""
                  className="h-16 w-16 rounded-xl border border-cyan-100 object-cover"
                />
              </span>
            ) : null}
          </span>

          <span className="shrink-0 text-right text-[11px] leading-relaxed text-zinc-400">
            <span className="block font-semibold text-zinc-500">{dayLabel(date)}</span>
            {pct ? <span className="block">{pct}</span> : null}
          </span>
        </button>

        <button
          type="button"
          onClick={remove}
          disabled={removing}
          aria-label={`删除这条回忆：${item.titleSnapshot}`}
          title="删除这条回忆"
          className="mt-4 grid size-8 shrink-0 place-items-center rounded-full text-cyan-700/60 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 disabled:opacity-50 sm:mt-3.5"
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
            <path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" />
            <path d="M10 11v6M14 11v6" />
          </svg>
        </button>
      </div>

      {error && !expanded ? <p className="px-3 pb-3 pl-10 text-xs text-red-500">{error}</p> : null}

      {expanded ? (
        <div className="px-3 pb-4 pl-10">
          {item.photo ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={item.photo}
              alt=""
              className="mb-3 max-h-72 w-full max-w-md rounded-2xl border border-cyan-100 object-cover"
            />
          ) : null}
          <label
            htmlFor={`note-${item.id}`}
            className="block text-[11px] font-semibold tracking-wide text-zinc-400"
          >
            那时候想说的话
          </label>
          <textarea
            id={`note-${item.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={140}
            rows={3}
            placeholder={
              dropped ? "为什么先放下了？还想接着做吗？" : "那天发生了什么，随手写一句就行。"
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

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="rounded-full bg-cyan-700 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
            >
              {saving ? "保存中…" : "存下来"}
            </button>
            {item.planId && planAlive ? (
              <Link
                href={`/plan?id=${item.planId}`}
                className="rounded-full border border-cyan-200 bg-white px-4 py-1.5 text-xs font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50"
              >
                去看看这个计划
              </Link>
            ) : (
              <span className="rounded-full border border-dashed border-zinc-200 px-4 py-1.5 text-xs text-zinc-400">
                {item.planId ? "计划已删除" : "这条不挂计划"}
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MemoryBrowser() {
  const { memory, ready } = useStore();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [title, setTitle] = useState("");
  const [composeNote, setComposeNote] = useState("");
  const [composePhoto, setComposePhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload = memory.payload(year);
  const groups = payload.groups;
  const summary = payload.summary;
  const loading = !ready;
  const empty = !loading && groups.length === 0;
  const years = payload.years;

  async function createMemory(event: React.FormEvent) {
    event.preventDefault();
    const name = title.trim();
    if (!name || saving || photoBusy) return;
    setSaving(true);
    setError(null);
    try {
      await memory.create({
        title: name,
        note: composeNote.trim() || undefined,
        photo: composePhoto,
      });
      setCompose(false);
      setTitle("");
      setComposeNote("");
      setComposePhoto(null);
      setYear(now.getFullYear());
    } catch (err) {
      setError(err instanceof Error ? err.message : "没写进去，再试一次");
    } finally {
      setSaving(false);
    }
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPhotoBusy(true);
    try {
      setComposePhoto(await fileToPhotoDataUrl(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "这张图片处理不了");
    } finally {
      setPhotoBusy(false);
    }
  }

  function closeCompose() {
    if (saving) return;
    setCompose(false);
    setComposePhoto(null);
    setError(null);
  }

  return (
    <>
      <div className="flex flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">忆盒</h1>
        {years.length > 1 ? (
          <label className="text-xs text-zinc-500">
            <span className="sr-only">选择年份</span>
            <select
              value={year}
              onChange={(event) => {
                const next = Number(event.target.value);
                setExpandedId(null);
                setYear(next);
              }}
              className="rounded-full border border-cyan-200 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-700 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
            >
              {years.map((option) => (
                <option key={option} value={option}>
                  {option} 年
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <p className="mt-2 text-sm text-zinc-600">
        做完的事、先放下的事，都在这儿。计划删了，这条还留着。
      </p>

      {!empty ? (
        <p className="mt-4 text-xs text-zinc-500">
          今年 <b className="font-bold text-cyan-800">{summary.done}</b> 件做完 ·{" "}
          <b className="font-bold text-cyan-800">{summary.dropped}</b> 件先放下
          {summary.total > summary.done + summary.dropped
            ? ` · ${summary.total - summary.done - summary.dropped} 条自己写的`
            : ""}
        </p>
      ) : null}

      <div className="mt-4 flex flex-1 flex-col">
        {loading ? (
          <div className="flex flex-1 flex-col rounded-3xl border-2 border-cyan-700 bg-white/85 p-4">
            <div className="space-y-3">
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-12 animate-pulse rounded-xl bg-cyan-50" />
              ))}
            </div>
          </div>
        ) : empty ? (
          <div className="flex flex-1 flex-col justify-center rounded-2xl border-2 border-cyan-700 bg-gradient-to-b from-white/95 to-cyan-50/60 px-4 py-12 text-center shadow-sm sm:rounded-3xl sm:px-6 sm:py-14">
            <div className="mx-auto grid size-16 place-items-center rounded-3xl border border-cyan-100 bg-white text-2xl shadow-sm">
              <span aria-hidden>🎁</span>
            </div>
            <p className="mt-5 text-base font-bold text-zinc-900">盒子里还是空的</p>
            <p className="mt-2 text-sm text-zinc-500">
              在计划页把一件事做完，或者先放下，它就会自己落进来。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/plans"
                className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-5 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition hover:border-cyan-400 hover:bg-cyan-50"
              >
                去计划页看看 →
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCompose(true);
                  setError(null);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-cyan-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-800"
              >
                ＋ 写一条回忆
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col rounded-2xl border-2 border-cyan-700 bg-gradient-to-b from-white/95 to-cyan-50/60 p-1.5 shadow-sm sm:rounded-3xl sm:p-3">
            {groups.map((group) => (
              <div key={group.key}>
                <p className="flex items-center gap-2 px-3 pb-1.5 pt-3 text-[11px] font-bold tracking-[0.14em] text-cyan-700/55">
                  <span aria-hidden className="size-1.5 rounded-full bg-cyan-600/60" />
                  {group.label}
                </p>
                {group.items.map((item) => (
                  <MemoryRow
                    key={`${item.id}:${item.note ?? ""}:${item.mood ?? ""}`}
                    item={item}
                    expanded={expandedId === item.id}
                    onToggle={() =>
                      setExpandedId((current) => (current === item.id ? null : item.id))
                    }
                  />
                ))}
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                setCompose(true);
                setError(null);
              }}
              className="mt-auto flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-cyan-300 bg-cyan-50/40 py-4 text-sm font-semibold text-cyan-800 transition hover:border-cyan-500 hover:bg-cyan-50"
            >
              <span
                aria-hidden
                className="grid size-6 place-items-center rounded-full bg-cyan-700 text-sm leading-none text-white"
              >
                ＋
              </span>
              写一条不挂计划的回忆
            </button>
          </div>
        )}
      </div>
      </div>

      {compose ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/30 p-4 backdrop-blur-sm sm:items-center"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCompose();
          }}
        >
          <form
            onSubmit={createMemory}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-cyan-100 bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-zinc-900">写一条回忆</h2>
            <p className="mt-1 text-xs text-zinc-500">不挂在任何计划上，只属于你自己。</p>

            <label htmlFor="memory-title" className="mt-4 block text-xs font-medium text-zinc-600">
              是什么事
            </label>
            <input
              id="memory-title"
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              placeholder="比如：第一次自己坐火车"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
            />

            <label htmlFor="memory-note" className="mt-3 block text-xs font-medium text-zinc-600">
              想记下来的那句话（可以不写）
            </label>
            <textarea
              id="memory-note"
              value={composeNote}
              onChange={(event) => setComposeNote(event.target.value)}
              maxLength={140}
              rows={3}
              className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"
            />

            <div className="mt-3">
              <p className="text-xs font-medium text-zinc-600">照片（可以不传）</p>
              {composePhoto ? (
                <div className="relative mt-1.5 inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={composePhoto}
                    alt="选好的照片"
                    className="h-28 w-28 rounded-2xl border border-cyan-100 object-cover"
                  />
                  <button
                    type="button"
                    aria-label="移除照片"
                    onClick={() => {
                      setComposePhoto(null);
                      if (photoInputRef.current) photoInputRef.current.value = "";
                    }}
                    className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-white text-sm font-bold text-rose-500 shadow ring-1 ring-rose-100 transition hover:bg-rose-50"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoBusy}
                  className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-300 bg-cyan-50/40 px-3 py-3 text-sm font-semibold text-cyan-800 transition hover:border-cyan-500 hover:bg-cyan-50 disabled:opacity-60"
                >
                  {photoBusy ? "正在处理照片…" : "＋ 上传照片"}
                </button>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  void pickPhoto(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              {composePhoto ? (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoBusy}
                  className="mt-1.5 text-xs font-semibold text-cyan-700 underline underline-offset-2 disabled:opacity-60"
                >
                  {photoBusy ? "正在处理照片…" : "换一张"}
                </button>
              ) : null}
            </div>

            {error ? <p className="mt-2 text-xs text-red-500">{error}</p> : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCompose}
                disabled={saving}
                className="rounded-full px-4 py-2 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-60"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving || photoBusy || !title.trim()}
                className="rounded-full bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {saving ? "放进去…" : "放进盒子"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
