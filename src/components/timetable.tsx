"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  WEEKDAYS,
  buildPeriods,
  suggestPeriodTime,
  type Period,
  toMinutes,
} from "@/lib/periods";
import {
  addDays,
  formatWeekRange,
  mondayOf,
  mondayOfWeek,
  todayISO,
  weekDayLabels,
  weekOfDay,
} from "@/lib/dates";
import { parseWeeks, runsInWeek } from "@/lib/weeks";
import { CourseDialog, type CourseRecord } from "@/components/course-dialog";
import { colorOf } from "@/lib/course-colors";
import { PeriodDialog } from "@/components/period-dialog";
import { AddPeriodsDialog } from "@/components/add-periods-dialog";
import { ImportDialog } from "@/components/import-dialog";
import { CalendarView } from "@/components/calendar-view";
import { useStore } from "@/lib/local/store";

/** 一节课的行高（px），空格子用 h-14，课程块按跨越节数 × 这个高度对齐网格 */
// 行高用 CSS 变量 --row-h 控制：手机端 64px（更大），桌面端 56px

export function Timetable() {
  const { data, courses: courseStore, periods: periodStore, term } = useStore();
  const courses = courseStore.list;
  const count = data.settings.periodCount;
  const periods = useMemo(() => {
    const rows = Object.entries(data.settings.periodTimes).map(([index, time]) => ({
      index: Number(index),
      startMin: toMinutes(time.start),
      endMin: toMinutes(time.end),
    }));
    return buildPeriods(count, rows);
  }, [count, data.settings.periodTimes]);
  const termStart = data.settings.termStart;

  const [periodDraft, setPeriodDraft] = useState<Period | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [autoImport, setAutoImport] = useState(false);
  // 当前查看的那一周（周一），客户端算，避免跨天时 hydration 不一致
  const [anchorMonday, setAnchorMonday] = useState<string | null>(null);
  const [termSaving, setTermSaving] = useState(false);
  const [termError, setTermError] = useState<string | null>(null);
  const [termDraft, setTermDraft] = useState("");
  // 「本周是第几周」快捷输入：学生一般只记得周数，不记得学期第一天
  const [weekDraft, setWeekDraft] = useState("");
  const [weekError, setWeekError] = useState<string | null>(null);
  // 周视图 / 日历视图
  const [mode, setMode] = useState<"week" | "calendar">("week");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);


  // 点空白处收起右上角菜单
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  // 从教务系统登录成功后会被带回 /courses?import=1，这里自动打开导入弹窗并直接读取。
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("import") !== "1") return;
    // 只在挂载时读一次地址栏，属于一次性初始化
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImportOpen(true);
    setAutoImport(true);
    window.history.replaceState(null, "", "/courses");
  }, []);
  // 首屏定位到「今天所在的那一周」；设置了学期开始时间就定位到对应的教学周
  useEffect(() => {
    const today = todayISO();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnchorMonday(termStart ? mondayOfWeek(termStart, weekOfDay(termStart, today)) : mondayOf(today));
    setTermDraft((prev) => prev || termStart || "");
  }, [termStart]);

  const [draft, setDraft] = useState<{
    weekday: number;
    period: number;
    course?: CourseRecord;
    /** 从右上角 ＋ 打开的：星期可以自由选 */
    fromAdd?: boolean;
  } | null>(null);

  const week = termStart && anchorMonday ? weekOfDay(termStart, anchorMonday) : null;
  const labels = useMemo(() => (anchorMonday ? weekDayLabels(anchorMonday) : []), [anchorMonday]);
  // 手机端表格比屏幕宽（列更宽、字更大），打开时把今天的列滚到中间
  useEffect(() => {
    if (mode !== "week") return;
    const el = tableScrollRef.current;
    if (!el || window.innerWidth >= 640) return;
    const todayIndex = labels.findIndex((item) => item.isToday);
    if (todayIndex < 0) return;
    const periodWidth = 40;
    const dayWidth = (el.scrollWidth - periodWidth) / 7;
    const target = periodWidth + todayIndex * dayWidth + dayWidth / 2 - el.clientWidth / 2;
    el.scrollLeft = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, target));
  }, [mode, anchorMonday, labels]);

  // 按当前查看的周次过滤：只显示这一周真的会上的课
  const visibleCourses = useMemo(() => {
    if (week === null) return courses;
    return courses.filter((course) => runsInWeek(course.weeks, week));
  }, [courses, week]);

  const hiddenCount = courses.length - visibleCourses.length;
  // 被周次过滤掉的课：明确列出来，免得以为没导入
  const hiddenCourses = useMemo(
    () => (week === null ? [] : courses.filter((course) => !runsInWeek(course.weeks, week))),
    [courses, week],
  );

  /** 跳到某门课第一次上的那一周（比如「大学英语 1」是 3-6 周） */
  function jumpToCourseWeek(course: CourseRecord) {
    if (!termStart) return;
    const firstWeek = parseWeeks(course.weeks)?.ranges[0]?.start;
    if (!firstWeek || firstWeek < 1) return;
    setAnchorMonday(mondayOfWeek(termStart, firstWeek));
  }

  const { occupied, starts } = useMemo(() => {
    const occupied = new Map<string, CourseRecord>();
    const starts = new Map<string, CourseRecord>();
    for (const course of visibleCourses) {
      for (let p = course.startPeriod; p <= course.endPeriod; p += 1) {
        occupied.set(`${course.weekday}-${p}`, course);
      }
      starts.set(`${course.weekday}-${course.startPeriod}`, course);
    }
    return { occupied, starts };
  }, [visibleCourses]);

  /** 弹窗已经把数据写进本地 store，这里只需要关掉弹窗 */
  function upsert() {
    setDraft(null);
  }

  function remove() {
    setDraft(null);
  }

  /** 保存「学期第一周的周一」：之后「3-15 周」这类周次就能换算成具体日期 */
  async function saveTerm(value: string) {
    if (!value || termSaving) return;
    setTermSaving(true);
    setTermError(null);
    try {
      await term.set(value);
    } catch (error) {
      setTermError(error instanceof Error ? error.message : "保存失败");
    } finally {
      setTermSaving(false);
    }
  }

  /** 按「本周是第 N 周」反推学期第一周的周一 */
  async function saveTermByWeek(value: string) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 40) {
      setWeekError("填 1–40 之间的整数");
      return;
    }
    setWeekError(null);
    // 本周的周一往前推 (N-1) 周，就是第 1 周的周一
    await saveTerm(addDays(mondayOf(todayISO()), -(n - 1) * 7));
    setWeekDraft("");
  }

  /** 导入完成后：本地 store 已经更新，关掉弹窗即可 */
  function handleImported() {
    setImportOpen(false);
    setAutoImport(false);
  }

  const today = todayISO();  const todayWeekday = new Date(`${today}T12:00:00.000Z`).getUTCDay() || 7;
  const todayName = WEEKDAYS[todayWeekday - 1]?.label ?? "";
  const todayDateLabel = today.replaceAll("-", "/");
  const todayShort = today.slice(5).replace("-", "/");
  const isCurrentWeek = anchorMonday !== null && anchorMonday === mondayOf(today);

  /** ＋ 按钮：默认在「今天」找一个没课的节次，打开添加课程弹窗 */
  function openAddCourse() {
    const busy = new Set<number>();
    for (const course of visibleCourses) {
      if (course.weekday !== todayWeekday) continue;
      for (let index = course.startPeriod; index <= course.endPeriod; index += 1) busy.add(index);
    }
    const firstFree = periods.find((item) => !busy.has(item.index))?.index ?? 1;
    setDraft({ weekday: todayWeekday, period: firstFree, fromAdd: true });
  }

  return (
    <>
      {termStart === null ? (
        <div className="mb-3 rounded-2xl border border-cyan-200 bg-white/85 px-3 py-2 text-xs text-cyan-900">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">先设置学期第一周</span>
            <span className="text-cyan-700/70">从教务导入会自动识别；也可以在这里手动填</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-cyan-800/80">开学第一周的周一</span>
            <input
              type="date"
              value={termDraft}
              onChange={(event) => setTermDraft(event.target.value)}
              className="rounded-lg border border-cyan-200 px-2 py-1 text-xs text-zinc-700 outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => void saveTerm(termDraft)}
              disabled={termSaving || !termDraft}
              className="rounded-full bg-cyan-700 px-3 py-1 text-xs font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
            >
              {termSaving ? "保存中…" : "保存"}
            </button>
            <span className="text-cyan-700/40">或</span>
            <span className="text-cyan-800/80">本周是第</span>
            <input
              type="number"
              min={1}
              max={40}
              value={weekDraft}
              onChange={(event) => setWeekDraft(event.target.value)}
              placeholder="13"
              className="w-14 rounded-lg border border-cyan-200 px-2 py-1 text-center text-xs text-zinc-700 outline-none focus:border-cyan-400"
            />
            <span className="text-cyan-800/80">周</span>
            <button
              type="button"
              onClick={() => void saveTermByWeek(weekDraft)}
              disabled={termSaving || !weekDraft}
              className="rounded-full border border-cyan-300 px-3 py-1 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-50 disabled:opacity-60"
            >
              推算并保存
            </button>
          </div>
          {termError ? <p className="mt-1 text-red-500">{termError}</p> : null}
          {weekError ? <p className="mt-1 text-red-500">{weekError}</p> : null}
        </div>
      ) : null}

      <header className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {mode === "week" ? (
                <button
                  type="button"
                  onClick={() => setAnchorMonday((prev) => (prev ? addDays(prev, -7) : prev))}
                  aria-label="上一周"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-lg text-cyan-800 transition hover:bg-white/70"
                >
                  ‹
                </button>
              ) : null}
              <h1 className="truncate text-xl font-black tracking-tight text-cyan-950 sm:text-2xl">
                {mode === "calendar"
                  ? "日历"
                  : week === null
                    ? "全部课程"
                    : week >= 1
                      ? `第 ${week} 周`
                      : "开学前"}
                {mode === "week" ? (
                  <span className="ml-2 text-sm font-bold text-cyan-700 sm:text-base">{todayName}</span>
                ) : null}
              </h1>
              {mode === "week" ? (
                <button
                  type="button"
                  onClick={() => setAnchorMonday((prev) => (prev ? addDays(prev, 7) : prev))}
                  aria-label="下一周"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-lg text-cyan-800 transition hover:bg-white/70"
                >
                  ›
                </button>
              ) : null}
            </div>
            {mode === "week" ? (
              <p className="mt-0.5 pl-10 text-[11px] tabular-nums text-cyan-700/70 sm:text-xs">
                {anchorMonday ? (
                  <>
                    <span className="hidden sm:inline">{formatWeekRange(anchorMonday)} · </span>
                    {`今天 ${todayShort}`}
                  </>
                ) : (
                  todayDateLabel
                )}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <IconButton label="添加课程" onClick={openAddCourse}>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </IconButton>
            <IconButton label="导入课表" onClick={() => setImportOpen(true)}>
              <path d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M5 16.5V19h14v-2.5" strokeLinecap="round" strokeLinejoin="round" />
            </IconButton>

            <IconButton
              label="课程表设置"
              active={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
              <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
              <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
            </IconButton>
          </div>
        </div>

        {menuOpen ? (
          <div
            ref={menuRef}
            className="absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-cyan-200 bg-white p-3 text-left shadow-xl shadow-cyan-900/10"
          >
            <p className="text-[11px] font-semibold text-cyan-700/70">视图</p>
            <div className="mt-1 flex rounded-full bg-cyan-50 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode("week")}
                className={`flex-1 rounded-full px-3 py-1.5 transition ${
                  mode === "week" ? "bg-cyan-700 text-white" : "text-cyan-800 hover:bg-white"
                }`}
              >
                周视图
              </button>
              <button
                type="button"
                onClick={() => setMode("calendar")}
                className={`flex-1 rounded-full px-3 py-1.5 transition ${
                  mode === "calendar" ? "bg-cyan-700 text-white" : "text-cyan-800 hover:bg-white"
                }`}
              >
                日历
              </button>
            </div>

            {mode === "week" ? (
              <>
                <p className="mt-3 text-[11px] font-semibold text-cyan-700/70">跳到某一天</p>
                <input
                  type="date"
                  value={anchorMonday ?? ""}
                  onChange={(event) => {
                    if (event.target.value) setAnchorMonday(mondayOf(event.target.value));
                  }}
                  aria-label="按日期查看课表"
                  className="mt-1 w-full rounded-xl border border-cyan-200 px-3 py-1.5 text-xs text-zinc-700 outline-none focus:border-cyan-400"
                />

                <p className="mt-3 text-[11px] font-semibold text-cyan-700/70">
                  学期第一周的周一
                  {termStart ? (
                    <span className="ml-1 font-normal text-cyan-700/60">
                      （本周第 {weekOfDay(termStart, today)} 周）
                    </span>
                  ) : null}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="date"
                    value={termStart ?? termDraft}
                    onChange={(event) => setTermDraft(event.target.value)}
                    aria-label="学期第一周的周一"
                    className="min-w-0 flex-1 rounded-xl border border-cyan-200 px-3 py-1.5 text-xs text-zinc-700 outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => void saveTerm(termDraft)}
                    disabled={termSaving || !termDraft}
                    className="rounded-full bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
                  >
                    {termSaving ? "保存中…" : "保存"}
                  </button>
                </div>

                <p className="mt-3 text-[11px] font-semibold text-cyan-700/70">不知道开学日期？填本周周数</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="shrink-0 text-xs text-cyan-800/80">本周是第</span>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={weekDraft}
                    onChange={(event) => setWeekDraft(event.target.value)}
                    placeholder="13"
                    aria-label="本周是第几周"
                    className="w-16 rounded-xl border border-cyan-200 px-2 py-1.5 text-center text-xs text-zinc-700 outline-none focus:border-cyan-400"
                  />
                  <span className="shrink-0 text-xs text-cyan-800/80">周</span>
                  <button
                    type="button"
                    onClick={() => void saveTermByWeek(weekDraft)}
                    disabled={termSaving || !weekDraft}
                    className="ml-auto rounded-full border border-cyan-300 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-50 disabled:opacity-60"
                  >
                    推算并保存
                  </button>
                </div>
                {termError ? <p className="mt-1 text-[11px] text-red-500">{termError}</p> : null}
                {weekError ? <p className="mt-1 text-[11px] text-red-500">{weekError}</p> : null}
              </>
            ) : null}

            <button
              type="button"
              onClick={() => {
                setAnchorMonday(termStart ? mondayOfWeek(termStart, weekOfDay(termStart, today)) : mondayOf(today));
                setMenuOpen(false);
              }}
              className="mt-3 w-full rounded-full border border-cyan-200 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-50"
            >
              回到本周
            </button>
          </div>
        ) : null}
      </header>

      {mode === "week" && hiddenCount > 0 ? (
        <p className="mt-1.5 line-clamp-1 text-[11px] leading-relaxed text-cyan-700/60 sm:line-clamp-none">
          {week !== null && week < 1 ? (
            "开学前，这一周没有课"
          ) : (
            <>
              另有 {hiddenCount} 门课不在这一周：
              {hiddenCourses.slice(0, 4).map((course, index) => (
                <span key={course.id}>
                  {index > 0 ? "、" : ""}
                  <button
                    type="button"
                    onClick={() => jumpToCourseWeek(course)}
                    title={course.weeks ? `${course.name}（${course.weeks}）` : course.name}
                    className="underline decoration-dotted underline-offset-2 transition hover:text-cyan-800"
                  >
                    {course.name}
                  </button>
                  {course.weeks ? `（${course.weeks}）` : ""}
                </span>
              ))}
              {hiddenCourses.length > 4 ? ` 等 ${hiddenCourses.length} 门` : ""}
            </>
          )}
        </p>
      ) : null}

      {mode === "week" ? (
        <div className="mt-2 overflow-hidden rounded-2xl bg-white/85 ring-1 ring-cyan-200/70 sm:mt-3 sm:rounded-3xl">
          <div ref={tableScrollRef} className="overflow-x-auto">
            {/* table-fixed + colgroup：节次列固定宽，其余 7 列平分剩余宽度 */}
            <table className="w-full min-w-[500px] table-fixed border-collapse text-sm [--row-h:64px] sm:min-w-[760px] sm:[--row-h:56px]">
              <colgroup>
                <col className="w-[40px] sm:w-[72px]" />
                {WEEKDAYS.map((day) => (
                  <col key={day.value} />
                ))}
              </colgroup>

              <thead>
                <tr>
                  <th className="sticky left-0 z-20 border-b border-cyan-100 bg-white px-0.5 py-1.5 text-center align-middle sm:px-1 sm:py-2">
                    <span className="block text-[10px] font-medium text-cyan-600/70">
                      {anchorMonday ? `${Number(anchorMonday.slice(5, 7))}月` : ""}
                    </span>
                    <span className="block text-[10px] font-medium text-cyan-700/60">节次</span>
                  </th>
                  {WEEKDAYS.map((day) => {
                    const label = labels[day.value - 1];
                    const todayColumn = label?.isToday ?? false;
                    const dayNumber = label?.label.match(/(\d+)日/)?.[1] ?? "";
                    return (
                      <th
                        key={day.value}
                        className={
                          todayColumn
                            ? "border-t-2 border-t-cyan-700 border-r-2 border-r-cyan-700 border-b-2 border-b-cyan-700 border-l-2 border-l-cyan-700 bg-cyan-200/80 px-0.5 py-1.5 text-center align-middle sm:px-1 sm:py-2"
                            : "border-b border-l border-cyan-100 px-0.5 py-1.5 text-center align-middle sm:px-1 sm:py-2"
                        }
                      >
                        <span
                          className={`block text-[10px] font-medium sm:text-[11px] ${
                            day.weekend ? "text-cyan-600/70" : "text-cyan-700/80"
                          }`}
                        >
                          {day.label.replace("周", "")}
                        </span>
                        {label ? (
                          todayColumn ? (
                            <span className="mt-1 inline-flex min-w-7 items-center justify-center rounded-lg bg-cyan-900 px-1.5 py-0.5 text-xs font-bold tabular-nums text-white">
                              {dayNumber}
                            </span>
                          ) : (
                            <span className="mt-1 block text-xs font-semibold tabular-nums text-cyan-900">
                              {dayNumber}
                            </span>
                          )
                        ) : null}
                      </th>
                    );
                  })}
                </tr>
              </thead>

            <tbody>
              {periods.map((period) => (
                <tr key={period.index}>
                  <th className="sticky left-0 z-20 border-t border-cyan-100 bg-white p-0 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => setPeriodDraft(period)}
                      title="点击修改这一节的上下课时间"
                      className="group flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 py-1 transition hover:bg-cyan-50"
                    >
                      <span className="block text-xs font-bold leading-none text-cyan-900 group-hover:text-cyan-600 sm:text-sm">
                        {period.index}
                      </span>
                      {period.start && period.end ? (
                        <span className="mt-1 block text-[9px] leading-tight tabular-nums text-cyan-600/80 group-hover:text-cyan-500 sm:text-[10px]">
                          {period.start}
                          <br />
                          {period.end}
                        </span>
                      ) : (
                        <span className="mt-1 block text-[10px] leading-tight text-cyan-500 group-hover:text-cyan-600">
                          待设置
                        </span>
                      )}
                    </button>
                  </th>

                  {WEEKDAYS.map((day) => {
                    const key = `${day.value}-${period.index}`;
                    const block = starts.get(key);
                    const covered = occupied.get(key);
                    const todayColumn = labels[day.value - 1]?.isToday ?? false;

                    // 被上面的跨节次课程盖住的格子不再渲染
                    if (covered && !block) return null;

                    if (block) {
                      const span = block.endPeriod - block.startPeriod + 1;
                      const palette = colorOf(block.color);
                      return (
                        <td
                          key={key}
                          rowSpan={span}
                          className={`border-t border-cyan-100 p-1 align-top ${
                            todayColumn
                              ? `border-l-2 border-l-cyan-700 border-r-2 border-r-cyan-700 bg-cyan-100/70 ${
                                  block.endPeriod === periods.length ? "border-b-2 border-b-cyan-700" : ""
                                }`
                              : "border-l border-cyan-100"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                weekday: day.value,
                                period: block.startPeriod,
                                course: block,
                              })
                            }
                            style={{ height: `calc(var(--row-h) * ${span} - 8px)` }}
                            className={`flex w-full flex-col overflow-hidden rounded-lg px-1 py-1 text-left transition sm:rounded-xl sm:px-2 sm:py-1.5 ${palette.card} ${
                              todayColumn
                                ? "ring-2 ring-cyan-600 shadow-[0_8px_22px_rgba(8,145,178,0.28)]"
                                : ""
                            }`}
                          >
                            <span className="line-clamp-3 break-words text-[12px] font-semibold leading-[1.15] sm:line-clamp-none sm:text-[13px]">
                              {block.name}
                            </span>
                            {block.room ? (
                              <span className={`mt-0.5 line-clamp-2 break-words text-[10px] leading-[1.2] sm:mt-1 sm:line-clamp-none sm:text-[10px] ${palette.sub}`}>
                                @{block.room}
                              </span>
                            ) : null}
                            {block.teacher ? (
                              <span className={`hidden line-clamp-1 break-words text-[9px] leading-[1.2] sm:mt-1 sm:block sm:text-[10px] ${palette.sub}`}>
                                {block.teacher}
                              </span>
                            ) : null}
                            {block.weeks ? (
                              <span className={`mt-0.5 line-clamp-1 text-[10px] leading-[1.2] sm:mt-1 sm:line-clamp-none sm:text-[10px] ${palette.faint}`}>
                                {block.weeks}
                              </span>
                            ) : null}
                          </button>
                        </td>
                      );
                    }

                    return (
                      <td
                        key={key}
                        onClick={() => setDraft({ weekday: day.value, period: period.index })}
                        style={{ height: "var(--row-h)" }}
                        className={`group cursor-pointer border-t border-cyan-100 p-0 align-middle transition [background-image:radial-gradient(#e3f2f5_1px,transparent_1px)] [background-size:16px_16px] ${
                          todayColumn
                            ? `border-l-2 border-l-cyan-700 border-r-2 border-r-cyan-700 bg-cyan-100/70 ${
                                period.index === periods.length ? "border-b-2 border-b-cyan-700" : ""
                              }`
                            : `border-l border-cyan-100 ${day.weekend ? "bg-cyan-50/50" : "bg-white/60"}`
                        }`}
                      >
                        <div className="flex h-full w-full items-center justify-center">
                          <span className="grid size-full place-items-center opacity-0 transition group-hover:bg-cyan-200/60 group-hover:opacity-100">
                            <span className="text-lg leading-none text-cyan-500">+</span>
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* 最后一行下面的「加一节」行：第一列放加号 */}
              <tr>
                <th className="sticky left-0 z-20 border-t border-cyan-100 bg-white p-0 text-center align-middle">
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    title="增加节次"
                    className="flex h-11 w-full items-center justify-center text-lg leading-none text-cyan-600 transition hover:bg-cyan-50 hover:text-cyan-700"
                  >
                    ＋
                  </button>
                </th>
                <td
                  colSpan={7}
                  className="h-11 border-t border-l border-cyan-100 bg-cyan-50/40 px-3 text-[11px] text-cyan-700/70"
                >
                  点左边的 ＋ 增加节次（现在 {count} 节）
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        </div>
      ) : (
        <CalendarView courses={courses} termStart={termStart} />
      )}

      {mode === "week" && !isCurrentWeek ? (
        <button
          type="button"
          onClick={() => {
            setAnchorMonday(termStart ? mondayOfWeek(termStart, weekOfDay(termStart, today)) : mondayOf(today));
          }}
          className="fixed bottom-6 right-4 z-30 rounded-full bg-cyan-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-cyan-900/25 transition hover:bg-cyan-800 sm:right-6 sm:text-sm"
        >
          回到本周
        </button>
      ) : null}

      {importOpen ? (
        <ImportDialog autoStart={autoImport} onClose={() => { setImportOpen(false); setAutoImport(false); }} onImported={handleImported} />
      ) : null}

      {draft ? (
        <CourseDialog
          weekday={draft.weekday}
          startPeriod={draft.period}
          course={draft.course}
          weekdayEditable={draft.fromAdd}
          periods={periods}
          onClose={() => setDraft(null)}
          onSaved={upsert}
          onDeleted={remove}
        />
      ) : null}

      {periodDraft ? (
        <PeriodDialog
          period={periodDraft}
          suggest={suggestPeriodTime(periods)}
          onClose={() => setPeriodDraft(null)}
          onSaved={() => setPeriodDraft(null)}
          onReset={() => setPeriodDraft(null)}
        />
      ) : null}

      {addOpen ? (
        <AddPeriodsDialog
          count={count}
          onClose={() => setAddOpen(false)}
          onExtended={(next) => {
            void periodStore.setCount(next);
            setAddOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
/** 课程表右上角的圆形图标按钮 */
function IconButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex size-9 items-center justify-center rounded-full border transition ${
        active
          ? "border-cyan-700 bg-cyan-700 text-white"
          : "border-cyan-200 bg-white/80 text-cyan-800 hover:border-cyan-400 hover:bg-white"
      }`}
    >
      <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={2}>
        {children}
      </svg>
    </button>
  );
}