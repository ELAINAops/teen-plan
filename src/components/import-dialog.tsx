"use client";

import { useEffect, useRef, useState } from "react";
import { isSingleWeekPage, parseSchedule, parseTermWeek, weekdayLabel } from "@/lib/jwxt/parse-schedule";
import { addDays, mondayOf, todayISO } from "@/lib/dates";
import { useStore } from "@/lib/local/store";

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
  /** 从教务系统登录回来时自动打开（地址栏带 ?import=1） */
  autoStart?: boolean;
};

const LOGIN_URL = "https://jw.qlu.edu.cn/";

const ICON = (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8}>
    <path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Z" strokeLinejoin="round" />
    <path d="M4 12.5 12 16l8-3.5M4 17 12 20.5 20 17" strokeLinejoin="round" />
  </svg>
);

export function ImportDialog({ onClose, onImported }: Props) {
  const { courses: coursesStore, term } = useStore();
  const [step, setStep] = useState<Step>("form");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewCourse[]>([]);
  const [existing, setExisting] = useState<{ weekday: number; startPeriod: number; endPeriod: number }[]>([]);
  const [sourceUrl, setSourceUrl] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [raw, setRaw] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [fileName, setFileName] = useState("");
  // 从教务页面里读到的「当前第几周」：导入后据此自动推算学期第一周
  const [termWeek, setTermWeek] = useState<number | null>(null);
  const [termLabel, setTermLabel] = useState<string | null>(null);
  // 文件保存日期（粘贴时用今天），用来把「第 N 周」换算成具体日期
  const [savedAt, setSavedAt] = useState(todayISO());
  const fileRef = useRef<HTMLInputElement>(null);

  // 导入优先：和已有课时间重叠的格子会被这次导入覆盖；导入表里空着的格子保持原样
  const overwrites = new Set<number>();
  preview.forEach((course, index) => {
    const clashes = existing.some(
      (item) =>
        item.weekday === course.weekday &&
        item.startPeriod <= course.endPeriod &&
        item.endPeriod >= course.startPeriod,
    );
    if (clashes) overwrites.add(index);
  });
  const usable = preview;
  const overwriteCount = overwrites.size;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  async function applyPreview(
    courses: PreviewCourse[],
    source: string,
    extraWarnings: string[] = [],
    termInfo?: { week: number | null; label: string | null },
    savedOn?: string,
  ) {
    if (!courses.length) {
      setError("没读到课程。确认一下保存的是课表页，而且这个学期已经排了课。");
      return;
    }
    setExisting(
      coursesStore.list.map((item) => ({
        weekday: item.weekday,
        startPeriod: item.startPeriod,
        endPeriod: item.endPeriod,
      })),
    );
    setPreview(courses);
    setSourceUrl(source);
    setWarnings(extraWarnings);
    setTermWeek(termInfo?.week ?? null);
    setTermLabel(termInfo?.label ?? null);
    setSavedAt(savedOn ?? todayISO());
    setError(null);
    setStep("preview");
  }

  function toPreviewCourses(html: string) {
    return parseSchedule(html).map((course) => ({
      name: course.name,
      weekday: course.weekday,
      startPeriod: course.startPeriod,
      endPeriod: course.endPeriod,
      weeks: course.weeks,
      room: course.room,
      teacher: course.teacher,
    }));
  }

  /** 周课表只含当前第 N 周要上的课，不在本周的课（单周/双周/其它周次）根本不在页面里 */
  function weekWarnings(html: string): string[] {
    if (!isSingleWeekPage(html)) return [];
    const { week } = parseTermWeek(html);
    return [
      `这是教务的「周课表」${week ? `（第 ${week} 周）` : ""}，只包含这一周要上的课：不在本周的课（单周 / 双周 / 其它周次）不会出现在这里。` +
        "要一次导入整学期的全部课程，请回教务点「全部课表」再保存一次。",
    ];
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const html = await file.text();
      const savedOn = new Date(file.lastModified).toISOString().slice(0, 10);
      await applyPreview(toPreviewCourses(html), file.name, weekWarnings(html), parseTermWeek(html), savedOn);
    } catch {
      setError("这个文件读不了，换一个保存下来的 .html 试试");
    }
  }

  async function handlePaste() {
    setError(null);
    if (!raw.trim()) {
      setError("先粘贴课表网页的源码");
      return;
    }
    try {
      await applyPreview(toPreviewCourses(raw), "粘贴的网页", weekWarnings(raw), parseTermWeek(raw), todayISO());
    } catch {
      setError("这段内容解析不了，确认复制的是课表页面的完整源码");
    }
  }

  async function handleImport() {
    if (saving || !usable.length) return;
    setSaving(true);
    setError(null);
    try {
      await coursesStore.importMany(usable);
      // 教务页面自己带着「当前第 N 周」，按保存日期反推出学期第一周，用户不用再手填
      if (termWeek && termWeek >= 1) {
        const firstMonday = addDays(mondayOf(savedAt), -(termWeek - 1) * 7);
        await term.set(firstMonday);
      }
      await onImported();
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "写入失败，再试一次");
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
                ? "在你自己的浏览器里登录教务系统，把课表页保存下来，再选这个文件。"
                : `读到 ${preview.length} 门课，${
                    overwriteCount ? `其中 ${overwriteCount} 门会覆盖原有的课，` : ""
                  }导入表里空着的格子保持原样。`}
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
          <div className="mt-5">
            <a
              href={LOGIN_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-200 bg-cyan-50/70 px-4 py-3 text-sm font-semibold text-cyan-800 transition hover:border-cyan-300 hover:bg-cyan-100/70"
            >
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8}>
                  <path d="M14 4h6v6M20 4l-9 9" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" strokeLinecap="round" />
                </svg>
                打开教务系统
              </span>
              <span className="text-[11px] font-normal text-cyan-700/70">新标签页登录</span>
            </a>

            <ol className="mt-4 space-y-1 text-[11px] leading-relaxed text-zinc-500">
              <li>1. 在新标签页里用学号密码登录（学校现在统一走身份认证，验证码也在那边填）。</li>
              <li>2. 进「课表查询」，先点<strong>「全部课表」</strong>选项卡（不要用默认的「周课表」——它只有本周的课，其它周次的课不在里面），再按 Ctrl+S 存成网页（.html），或者 Ctrl+U 看源码后全选复制。</li>
              <li>3. 回到这里选文件（或粘贴源码），确认预览后导入。</li>
            </ol>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="rounded-full bg-cyan-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800"
              >
                选择保存的网页文件
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100"
              >
                取消
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            {fileName ? <p className="mt-2 text-right text-[11px] text-zinc-400">已选择：{fileName}</p> : null}

            <div className="mt-4 border-t border-zinc-100 pt-3">
              <button
                type="button"
                onClick={() => setShowRaw((value) => !value)}
                className="text-[11px] font-semibold text-zinc-400 transition hover:text-zinc-600"
              >
                {showRaw ? "收起" : "或者直接粘贴网页源码"}
              </button>
              {showRaw ? (
                <div className="mt-2">
                  <textarea
                    value={raw}
                    onChange={(event) => setRaw(event.target.value)}
                    rows={4}
                    spellCheck={false}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-zinc-700 outline-none transition focus:border-cyan-300 focus:bg-white focus:ring-2 focus:ring-cyan-100"
                    placeholder="<html>…"
                  />
                  <button
                    type="button"
                    onClick={handlePaste}
                    className="mt-2 rounded-full border border-zinc-200 px-3 py-1.5 text-[11px] font-semibold text-zinc-600 transition hover:border-cyan-300 hover:text-cyan-700"
                  >
                    解析这段源码
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="mt-5">
            {sourceUrl ? <p className="mb-2 truncate text-[11px] text-zinc-400">来源：{sourceUrl}</p> : null}
            {termWeek ? (
              <p className="mb-2 rounded-xl border border-cyan-200 bg-cyan-50/70 px-3 py-2 text-[11px] leading-relaxed text-cyan-800">
                教务页面显示当前是<strong>第 {termWeek} 周</strong>
                {termLabel ? `（${termLabel}）` : ""}，导入后会自动把学期第一周设为{" "}
                <strong className="tabular-nums">
                  {addDays(mondayOf(savedAt), -(termWeek - 1) * 7).replaceAll("-", "/")}
                </strong>
                ，不用再手填。
              </p>
            ) : (
              <p className="mb-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-700">
                没在这个页面里找到「当前第几周」。导入后可以在右上角 ⋯ 里补一下学期第一周，或者填「本周是第几周」。
              </p>
            )}
            <ul className="max-h-72 space-y-1.5 overflow-y-auto rounded-2xl border border-zinc-100 bg-zinc-50/60 p-2">
              {preview.map((course, index) => (
                <li
                  key={`${course.name}-${course.weekday}-${course.startPeriod}-${index}`}
                  className={`rounded-xl px-3 py-2 shadow-sm ${
                    overwrites.has(index) ? "bg-amber-50/80 ring-1 ring-amber-200" : "bg-white"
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
                    {overwrites.has(index) ? " · 会覆盖原有的课" : ""}
                  </p>
                </li>
              ))}
            </ul>

            {warnings.length ? (
              <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                {warnings.map((warning) => (
                  <p key={warning}>⚠️ {warning}</p>
                ))}
              </div>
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
                重新选择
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
