"use client";

import { useEffect, useRef, useState } from "react";
import { WEEKDAYS, type Period } from "@/lib/periods";
import { COURSE_COLORS, colorOf, randomColorKey } from "@/lib/course-colors";

export type CourseRecord = {
  id: string;
  name: string;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  weeks: string | null;
  room: string | null;
  teacher: string | null;
  color: string;
};

type Props = {
  weekday: number;
  startPeriod: number;
  course?: CourseRecord;
  /** 从右上角 ＋ 打开的：星期也能改 */
  weekdayEditable?: boolean;
  periods: Period[];
  onClose: () => void;
  onSaved: (course: CourseRecord) => void;
  onDeleted: (id: string) => void;
};

export function CourseDialog({
  weekday,
  startPeriod,
  course,
  weekdayEditable = false,
  periods,
  onClose,
  onSaved,
  onDeleted,
}: Props) {
  const [name, setName] = useState(course?.name ?? "");
  const [weeks, setWeeks] = useState(course?.weeks ?? "");
  const [room, setRoom] = useState(course?.room ?? "");
  const [teacher, setTeacher] = useState(course?.teacher ?? "");
  const [weekdayValue, setWeekdayValue] = useState(course?.weekday ?? weekday);
  const [from, setFrom] = useState(course?.startPeriod ?? startPeriod);
  const [to, setTo] = useState(course?.endPeriod ?? startPeriod);
  // 用户不挑颜色时随机给一个；挑了就用用户挑的，不做任何限制
  const [color, setColor] = useState(() =>
    course ? colorOf(course.color).key : randomColorKey(),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("请输入课程名称");
      return;
    }
    if (to < from) {
      setError("结束节次要大于等于起始节次");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        weekday: weekdayValue,
        startPeriod: from,
        endPeriod: to,
        weeks: weeks.trim() || undefined,
        room: room.trim() || undefined,
        teacher: teacher.trim() || undefined,
        color,
      };
      const response = await fetch(
        course ? `/api/courses/${course.id}` : "/api/courses",
        {
          method: course ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? "保存失败，请重试");
        return;
      }
      onSaved(body.data as CourseRecord);
    } catch {
      setError("网络异常，请重试");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!course) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/courses/${course.id}`, {
        method: "DELETE",
      });
      if (response.ok || response.status === 404) onDeleted(course.id);
      else setError("删除失败，请重试");
    } catch {
      setError("网络异常，请重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/25 p-4 backdrop-blur-sm sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              {course ? "编辑课程" : "添加课程"}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {WEEKDAYS.find((day) => day.value === weekdayValue)?.label ?? ""} ·{" "}
              {from === to ? `第 ${from} 节` : `第 ${from}–${to} 节`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600"
            aria-label="关闭"
          >
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="课程名称">
            <input
              ref={nameRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="请输入课程名称"
              maxLength={40}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
            />
          </Field>

          <Field label="周数">
            <input
              value={weeks}
              onChange={(event) => setWeeks(event.target.value)}
              placeholder="未填周数，例如 1-16 周"
              maxLength={40}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
            />
          </Field>

          <Field label={weekdayEditable ? "位置（星期 · 节次）" : "节数"}>
            <div className="flex flex-col gap-2">
              {weekdayEditable ? (
                <select
                  value={weekdayValue}
                  onChange={(event) => setWeekdayValue(Number(event.target.value))}
                  aria-label="星期"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
                >
                  {WEEKDAYS.map((day) => (
                    <option key={day.value} value={day.value}>
                      {day.label}
                    </option>
                  ))}
                </select>
              ) : null}
              <div className="flex items-center gap-3">
              <select
                value={from}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setFrom(next);
                  if (next > to) setTo(next);
                }}
                className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              >
                {periods.map((period) => (
                  <option key={period.index} value={period.index}>
                    第 {period.index} 节 {period.start ?? "待设置"}
                  </option>
                ))}
              </select>
              <span className="text-xs text-zinc-400">到</span>
              <select
                value={to}
                onChange={(event) => setTo(Number(event.target.value))}
                className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
              >
                {periods.map((period) => (
                  <option key={period.index} value={period.index}>
                    第 {period.index} 节 {period.end ?? "待设置"}
                  </option>
                ))}
              </select>
              </div>
            </div>
          </Field>

          <Field label="教室">
            <input
              value={room}
              onChange={(event) => setRoom(event.target.value)}
              placeholder="请输入教室"
              maxLength={40}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
            />
          </Field>

          <Field label="老师">
            <input
              value={teacher}
              onChange={(event) => setTeacher(event.target.value)}
              placeholder="请输入老师"
              maxLength={40}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-300 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100"
            />
          </Field>

          <Field label="颜色">
            <div className="flex items-center gap-1.5">
              {COURSE_COLORS.map((option) => {
                const active = option.key === color;
                return (
                  <button
                    key={option.key}
                    type="button"
                    title={option.label}
                    aria-label={option.label}
                    aria-pressed={active}
                    onClick={() => setColor(option.key)}
                    className={`size-5 rounded-full ${option.swatch} transition ${
                      active
                        ? "ring-2 ring-zinc-900 ring-offset-2"
                        : "ring-1 ring-black/5 hover:scale-110"
                    }`}
                  />
                );
              })}
            </div>
          </Field>
        </div>

        {error ? <p className="mt-3 text-xs text-red-500">{error}</p> : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          {course ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="text-sm font-semibold text-red-500 transition hover:text-red-600 disabled:opacity-50"
            >
              删除课程
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-800 disabled:opacity-60"
            >
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-zinc-500">
        {label}
      </span>
      {children}
    </label>
  );
}
