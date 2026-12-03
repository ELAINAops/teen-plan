"use client";

import { useEffect, useRef, useState } from "react";
import { weekdayLabel } from "@/lib/jwxt/parse-schedule";

type PreviewCourse = {
  name: string;
  weekday: number;
  startPeriod: number;
  endPeriod: number;
  weeks: string | null;
  room: string | null;
  teacher: string | null;
};

type Step = "form" | "preview";

type Props = {
  onClose: () => void;
  onImported: () => Promise<void> | void;
};

const ICON = (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8}>
    <path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Z" strokeLinejoin="round" />
    <path d="M4 12.5 12 16l8-3.5M4 17 12 20.5 20 17" strokeLinejoin="round" />
  </svg>
);

export function ImportDialog({ onClose, onImported }: Props) {
  const [step, setStep] = useState<Step>("form");
  const [baseUrl, setBaseUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewCourse[]>([]);
  const [existing, setExisting] = useState<{ weekday: number; startPeriod: number; endPeriod: number }[]>([]);
  const [sourceUrl, setSourceUrl] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const urlRef = useRef<HTMLInputElement>(null);

  // 和已有课表（或这批里前一门）时间重叠的课，导入时跳过
  const blocked = new Set<number>();
  preview.forEach((course, index) => {
    const clashes =
      existing.some(
        (item) =>
          item.weekday === course.weekday &&
          item.startPeriod <= course.endPeriod &&
          item.endPeriod >= course.startPeriod,
      ) ||
      preview.some(
        (other, otherIndex) =>
          otherIndex < index &&
          !blocked.has(otherIndex) &&
          other.weekday === course.weekday &&
          other.startPeriod <= course.endPeriod &&
          other.endPeriod >= course.startPeriod,
      );
    if (clashes) blocked.add(index);
  });
  const usable = preview.filter((_, index) => !blocked.has(index));
  const skippedCount = preview.length - usable.length;

  useEffect(() => {
    urlRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, saving, onClose]);

  async function handleFetch(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setError(null);

    if (!baseUrl.trim()) {
      setError("先填教务系统的网址，例如 https://jw.example.edu.cn");
      return;
    }
    if (!username.trim()) {
      setError("填一下学号");
      return;
    }
    if (!password) {
      setError("填一下教务系统密码");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/courses/import/jwxt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl.trim(), username: username.trim(), password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? "导入失败，再试一次");
        return;
      }
      const data = body?.data as { courses?: PreviewCourse[]; sourceUrl?: string; warnings?: string[] };
      const courses = data?.courses ?? [];
      if (!courses.length) {
        setError("登录成功，但没读到课程。可以确认一下学期是否已排课");
        return;
      }
      // 顺手读一下现有课表，用来在预览里标出会重叠的课
      const current = await fetch("/api/courses")
        .then((response) => response.json())
        .catch(() => null);
      setExisting(
        Array.isArray(current?.data)
          ? (current.data as { weekday: number; startPeriod: number; endPeriod: number }[])
          : [],
      );

      setPreview(courses);
      setSourceUrl(data?.sourceUrl ?? "");
      setWarnings(data?.warnings ?? []);
      setPassword("");
      setStep("preview");
    } catch {
      setError("请求没发出去，检查一下网络");
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (saving || !usable.length) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/courses/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ courses: usable }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? "写入失败，再试一次");
        return;
      }
      await onImported();
      onClose();
    } catch {
      setError("写入失败，检查一下网络");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-cyan-950/25 p-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-600 text-white shadow-sm">
            {ICON}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-zinc-900">
              {step === "form" ? "从教务导入" : "确认要导入的课程"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {step === "form"
                ? "登录学校教务系统，读取当前学期的课表。"
                : `从教务系统读到 ${preview.length} 门课，${
                    skippedCount ? `其中 ${skippedCount} 门和已有课重叠会跳过，` : ""
                  }确认后写进课表。`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600"
          >
            <svg viewBox="0 0 20 20" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {step === "form" ? (
          <form onSubmit={handleFetch} className="mt-6">
            <label className="block text-xs font-semibold text-zinc-600" htmlFor="jwxt-url">
              教务系统地址
            </label>
            <input
              id="jwxt-url"
              ref={urlRef}
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="jw.example.edu.cn 或完整登录页地址"
              autoComplete="off"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-cyan-300 focus:bg-white focus:ring-2 focus:ring-cyan-100"
            />

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-600" htmlFor="jwxt-user">
                  学号
                </label>
                <input
                  id="jwxt-user"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-cyan-300 focus:bg-white focus:ring-2 focus:ring-cyan-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600" htmlFor="jwxt-pass">
                  密码
                </label>
                <input
                  id="jwxt-pass"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-cyan-300 focus:bg-white focus:ring-2 focus:ring-cyan-100"
                />
              </div>
            </div>

            <ul className="mt-4 space-y-1.5 rounded-2xl bg-cyan-50/70 p-3 text-[11px] leading-relaxed text-cyan-900/80">
              <li>· 需要连着校园网或学校 VPN，教务系统在校外一般打不开。</li>
              <li>· 账号密码只用于这一次登录，不会存进数据库，也不会上传。</li>
              <li>· 如果学校登录要验证码，网页版暂时读不了，可以手动加课。</li>
            </ul>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {loading ? "正在登录并读取…" : "读取课表"}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5">
            {sourceUrl ? (
              <p className="mb-2 truncate text-[11px] text-zinc-400">来源：{sourceUrl}</p>
            ) : null}
            <ul className="max-h-72 space-y-1.5 overflow-y-auto rounded-2xl border border-zinc-100 bg-zinc-50/60 p-2">
              {preview.map((course, index) => (
                <li
                  key={`${course.name}-${course.weekday}-${course.startPeriod}-${index}`}
                  className={`rounded-xl px-3 py-2 shadow-sm ${
                    blocked.has(index) ? "bg-amber-50/80 ring-1 ring-amber-200" : "bg-white"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-zinc-800">{course.name}</span>
                    <span className="shrink-0 text-[11px] text-cyan-700">
                      {weekdayLabel(course.weekday)} · 第 {course.startPeriod}
                      {course.endPeriod > course.startPeriod ? `–${course.endPeriod}` : ""} 节
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                    {[course.weeks, course.teacher, course.room].filter(Boolean).join(" · ") || "没有更多信息"}
                    {blocked.has(index) ? " · 和已有课重叠，会跳过" : ""}
                  </p>
                </li>
              ))}
            </ul>

            {warnings.length ? (
              <p className="mt-2 text-[11px] text-amber-600">{warnings.join("；")}</p>
            ) : null}

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep("form");
                  setPreview([]);
                  setError(null);
                }}
                className="text-sm font-semibold text-zinc-500 transition hover:text-zinc-700"
              >
                重新填写
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={saving || !usable.length}
                className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {saving ? "正在写入…" : `导入 ${usable.length} 门课`}
              </button>
            </div>
          </div>
        )}

        {error ? <p className="mt-3 text-xs leading-relaxed text-red-500">{error}</p> : null}
      </div>
    </div>
  );
}
