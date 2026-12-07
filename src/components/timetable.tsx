"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { WEEKDAYS, defaultPeriod, suggestPeriodTime, type Period } from "@/lib/periods";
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

type Props = {
  initialCourses: CourseRecord[];
  initialPeriods: Period[];
  initialCount: number;
  /** 学期第一周的周一（YYYY-MM-DD），没设置过是 null */
  initialTermStart: string | null;
};

/** 一节课的行高（px），空格子用 h-14，课程块按跨越节数 × 这个高度对齐网格 */
const ROW_HEIGHT = 56;

export function Timetable({ initialCourses, initialPeriods, initialCount, initialTermStart }: Props) {
  const [courses, setCourses] = useState<CourseRecord[]>(initialCourses);
  const [periods, setPeriods] = useState<Period[]>(initialPeriods);
  const [count, setCount] = useState(initialCount);
  const [periodDraft, setPeriodDraft] = useState<Period | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [autoImport, setAutoImport] = useState(false);
  // 当前查看的那一周（周一），客户端算，避免跨天时 hydration 不一致
  const [anchorMonday, setAnchorMonday] = useState<string | null>(null);
  const [termStart, setTermStart] = useState<string | null>(initialTermStart);
  const [termSaving, setTermSaving] = useState(false);
  const [termError, setTermError] = useState<string | null>(null);
  const [termDraft, setTermDraft] = useState("");
  // 周视图 / 日历视图
  const [mode, setMode] = useState<"week" | "calendar">("week");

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
    setAnchorMonday(initialTermStart ? mondayOfWeek(initialTermStart, weekOfDay(initialTermStart, today)) : mondayOf(today));
    setTermDraft((prev) => prev || mondayOf(today));
  }, [initialTermStart]);
  const router = useRouter();
  const [draft, setDraft] = useState<{
    weekday: number;
    period: number;
    course?: CourseRecord;
  } | null>(null);

  const week = termStart && anchorMonday ? weekOfDay(termStart, anchorMonday) : null;
  const labels = useMemo(() => (anchorMonday ? weekDayLabels(anchorMonday) : []), [anchorMonday]);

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

  function upsert(course: CourseRecord) {
    setCourses((prev) => {
      const next = prev.filter((item) => item.id !== course.id);
      next.push(course);
      return next;
    });
    setDraft(null);
  }

  function remove(id: string) {
    setCourses((prev) => prev.filter((item) => item.id !== id));
    setDraft(null);
  }

  /** 保存「学期第一周的周一」：之后「3-15 周」这类周次就能换算成具体日期 */
  async function saveTerm(value: string) {
    if (!value || termSaving) return;
    setTermSaving(true);
    setTermError(null);
    try {
      const response = await fetch("/api/term", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ startDate: value }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setTermError(body?.error?.message ?? "保存失败");
        return;
      }

      const startDate: string | null = body?.data?.startDate ?? null;
      setTermStart(startDate);
      if (startDate) {
        setAnchorMonday(mondayOfWeek(startDate, weekOfDay(startDate, todayISO())));
      }
    } catch {
      setTermError("保存失败，检查一下网络");
    } finally {
      setTermSaving(false);
    }
  }

  /** 导入完成后：把课表和后端重新对齐（导入可能顺带补足节次行数） */
  const reloadFromServer = useCallback(async () => {
    const [coursesResponse, periodsResponse] = await Promise.all([
      fetch("/api/courses"),
      fetch("/api/periods"),
    ]);
    const coursesBody = await coursesResponse.json().catch(() => null);
    if (Array.isArray(coursesBody?.data)) setCourses(coursesBody.data as CourseRecord[]);

    const periodsBody = await periodsResponse.json().catch(() => null);
    if (Array.isArray(periodsBody?.data?.periods)) setPeriods(periodsBody.data.periods as Period[]);
    if (typeof periodsBody?.data?.count === "number") setCount(periodsBody.data.count);

    router.refresh();
  }, [router]);

  return (
    <>
      {termStart === null ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-cyan-200 bg-white/80 px-3 py-2 text-xs text-cyan-900">
          <span className="font-semibold">先设置开学第一周的周一</span>
          <span className="text-cyan-700/70">设置后就能按周查看过去和未来的课表</span>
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
          {termError ? <span className="text-red-500">{termError}</span> : null}
        </div>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center rounded-full border border-cyan-200 bg-white/80 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("week")}
            className={`rounded-full px-3 py-1 transition ${
              mode === "week" ? "bg-cyan-700 text-white" : "text-cyan-800 hover:bg-cyan-50"
            }`}
          >
            周视图
          </button>
          <button
            type="button"
            onClick={() => setMode("calendar")}
            className={`rounded-full px-3 py-1 transition ${
              mode === "calendar" ? "bg-cyan-700 text-white" : "text-cyan-800 hover:bg-cyan-50"
            }`}
          >
            日历
          </button>
        </div>

        {mode === "week" && anchorMonday ? (
          <>
            <div className="flex items-center gap-1 rounded-full border border-cyan-200 bg-white/80 p-1">
              <button
                type="button"
                onClick={() => setAnchorMonday((prev) => (prev ? addDays(prev, -7) : prev))}
                aria-label="上一周"
                className="flex size-7 items-center justify-center rounded-full text-cyan-800 transition hover:bg-cyan-50"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => setAnchorMonday((prev) => (prev ? addDays(prev, 7) : prev))}
                aria-label="下一周"
                className="flex size-7 items-center justify-center rounded-full text-cyan-800 transition hover:bg-cyan-50"
              >
                ›
              </button>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-cyan-900">
                {week === null ? "全部课程" : week >= 1 ? `第 ${week} 周` : "开学前"}
                <span className="ml-2 text-[11px] font-normal text-cyan-700/70">{formatWeekRange(anchorMonday)}</span>
              </p>
              {hiddenCount > 0 ? (
                <p className="text-[11px] text-cyan-700/60">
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
            </div>

            <div className="ml-auto flex items-center gap-2">
              <input
                type="date"
                value={anchorMonday}
                onChange={(event) => {
                  if (event.target.value) setAnchorMonday(mondayOf(event.target.value));
                }}
                aria-label="按日期查看课表"
                className="rounded-full border border-cyan-200 bg-white/80 px-3 py-1.5 text-xs text-zinc-600 outline-none transition hover:border-cyan-300 focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => {
                  const today = todayISO();
                  setAnchorMonday(termStart ? mondayOfWeek(termStart, weekOfDay(termStart, today)) : mondayOf(today));
                }}
                className="rounded-full border border-cyan-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:border-cyan-300 hover:bg-white"
              >
                回到本周
              </button>
            </div>
          </>
        ) : null}

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          className="flex items-center gap-1.5 rounded-full border border-cyan-300 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-cyan-800 transition hover:border-cyan-400 hover:bg-white"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 16.5V19h14v-2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          从教务导入
        </button>
      </div>

      {mode === "week" ? (
        <div className="rounded-2xl bg-cyan-100/70 p-2.5 sm:p-3.5">
        <div className="overflow-x-auto rounded-xl border border-cyan-700 bg-white">
          {/* table-fixed + colgroup：节次列固定宽，其余 7 列平分剩余宽度 */}
          <table className="w-full min-w-[820px] table-fixed border-collapse text-sm">
            <colgroup>
              <col className="w-[88px]" />
              {WEEKDAYS.map((day) => (
                <col key={day.value} />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th className="sticky left-0 z-20 border-b border-l border-cyan-700 border-b-cyan-800 bg-cyan-100 px-2 py-3 text-xs font-semibold text-cyan-800 shadow-[1px_0_0_0_#0e7490]">
                  节次
                </th>
                {WEEKDAYS.map((day) => {
                  const todayColumn = labels[day.value - 1]?.isToday ?? false;
                  return (
                    <th
                      key={day.value}
                      className={`border-b px-2 py-3 text-center font-semibold ${
                        todayColumn
                          ? "border-t-2 border-t-cyan-700 border-l-2 border-l-cyan-700 border-r-2 border-r-cyan-700 border-b-[3px] border-b-cyan-700 bg-cyan-200"
                          : "border-l border-l-cyan-700 border-b-cyan-800 bg-cyan-100"
                      } ${day.weekend ? "text-cyan-800" : "text-cyan-900"}`}
                    >
                      <span className="block">{day.label}</span>
                      {labels[day.value - 1] ? (
                        <span
                          className={`mt-0.5 block text-[10px] font-normal tabular-nums ${
                            todayColumn ? "font-semibold text-cyan-800" : "text-cyan-600/75"
                          }`}
                        >
                          {labels[day.value - 1].label}
                        </span>
                      ) : null}
                      {todayColumn ? (
                        <span className="mt-1 inline-block rounded-full bg-cyan-700 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-white">
                          今天
                        </span>
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {periods.map((period) => (
                <tr key={period.index}>
                  <th className="sticky left-0 z-20 border-t border-l border-cyan-700 bg-cyan-50/60 p-0 text-center align-middle shadow-[1px_0_0_0_#0e7490]">
                    <button
                      type="button"
                      onClick={() => setPeriodDraft(period)}
                      title="点击修改这一节的上下课时间"
                      className="group flex h-full w-full flex-col items-center justify-center gap-0.5 px-1 py-1 transition hover:bg-cyan-50"
                    >
                      <span className="block text-xs font-semibold text-cyan-900 group-hover:text-cyan-600">
                        第 {period.index} 节
                      </span>
                      {period.start && period.end ? (
                        <>
                          <span className="block text-[10px] leading-tight tabular-nums text-cyan-600 group-hover:text-cyan-500">
                            {period.start}
                          </span>
                          <span className="block text-[10px] leading-tight tabular-nums text-cyan-600 group-hover:text-cyan-500">
                            {period.end}
                          </span>
                        </>
                      ) : (
                        <span className="block text-[10px] leading-tight text-cyan-500 group-hover:text-cyan-600">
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
                          className={`border-t border-t-cyan-700 p-0 align-top ${
                            todayColumn
                              ? "border-l-2 border-l-cyan-700 border-r-2 border-r-cyan-700 bg-cyan-50"
                              : "border-l border-l-cyan-700"
                          } ${
                            todayColumn && block.endPeriod === periods.length
                              ? "border-b-[3px] border-b-cyan-700"
                              : ""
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
                            style={{ height: span * ROW_HEIGHT }}
                            className={`block w-full overflow-hidden px-2 py-1.5 text-left transition ${palette.card}`}
                          >
                            <span className="block truncate text-xs font-semibold">
                              {block.name}
                            </span>
                            {block.room || block.teacher ? (
                              <span className={`mt-0.5 block truncate text-[10px] leading-snug ${palette.sub}`}>
                                {[block.room, block.teacher].filter(Boolean).join(" · ")}
                              </span>
                            ) : null}
                            {block.weeks ? (
                              <span className={`mt-0.5 block truncate text-[10px] leading-snug ${palette.faint}`}>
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
                        style={{ height: ROW_HEIGHT }}
                        className={`group cursor-pointer border-t border-t-cyan-700 p-0 align-middle transition [background-image:radial-gradient(#cfeef4_1px,transparent_1px)] [background-size:16px_16px] ${
                          todayColumn
                            ? `border-l-2 border-l-cyan-700 border-r-2 border-r-cyan-700 bg-cyan-100/80 ${
                                period.index === periods.length ? "border-b-[3px] border-b-cyan-700" : ""
                              }`
                            : `border-l border-l-cyan-700 ${day.weekend ? "bg-cyan-50/70" : "bg-white"}`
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
                <th className="sticky left-0 z-20 border-t border-l border-cyan-700 bg-cyan-50/60 p-0 text-center align-middle shadow-[1px_0_0_0_#0e7490]">
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    title="增加节次"
                    className="flex h-12 w-full items-center justify-center text-lg leading-none text-cyan-600 transition hover:bg-cyan-100 hover:text-cyan-700"
                  >
                    ＋
                  </button>
                </th>
                <td
                  colSpan={7}
                  className="h-12 border-t border-l border-cyan-700 bg-cyan-50/70 px-3 text-xs text-cyan-700/80"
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

      {importOpen ? (
        <ImportDialog autoStart={autoImport} onClose={() => { setImportOpen(false); setAutoImport(false); }} onImported={reloadFromServer} />
      ) : null}

      {draft ? (
        <CourseDialog
          weekday={draft.weekday}
          startPeriod={draft.period}
          course={draft.course}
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
          onSaved={(next) => {
            setPeriods((prev) =>
              prev.map((item) => (item.index === next.index ? next : item)),
            );
            setPeriodDraft(null);
          }}
          onReset={(next) => {
            setPeriods((prev) =>
              prev.map((item) => (item.index === next.index ? next : item)),
            );
            setPeriodDraft(null);
          }}
        />
      ) : null}

      {addOpen ? (
        <AddPeriodsDialog
          count={count}
          onClose={() => setAddOpen(false)}
          onExtended={(next) => {
            setPeriods((prev) => {
              const nextPeriods = [...prev];
              for (let index = nextPeriods.length + 1; index <= next; index += 1) {
                nextPeriods.push(defaultPeriod(index));
              }
              return nextPeriods;
            });
            setCount(next);
            setAddOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
