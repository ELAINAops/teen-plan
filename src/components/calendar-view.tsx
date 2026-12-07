"use client";

import { useMemo, useState } from "react";
import { WEEKDAYS } from "@/lib/periods";
import { colorOf } from "@/lib/course-colors";
import { runsInWeek } from "@/lib/weeks";
import { formatMonthDay, todayISO, weekOfDay } from "@/lib/dates";
import type { CourseRecord } from "@/components/course-dialog";

type Props = {
  courses: CourseRecord[];
  /** 学期第一周的周一（YYYY-MM-DD），没设置过是 null */
  termStart: string | null;
};

type Cell = {
  iso: string;
  day: number;
  inMonth: boolean;
  weekday: number;
  week: number | null;
  courses: CourseRecord[];
};

const CELL_HEIGHT = 104;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

/** 日历视图：按日期看课表，过去和未来的课都能翻到 */
export function CalendarView({ courses, termStart }: Props) {
  const [month, setMonth] = useState(() => {
    // 首屏用「今天」所在月；客户端渲染，避免服务端时区差异
    return monthKey(todayISO());
  });
  const [selected, setSelected] = useState<string | null>(null);

  const grid = useMemo(() => {
    const [year, rawMonth] = month.split("-").map(Number);
    const firstOfMonth = new Date(Date.UTC(year, rawMonth - 1, 1));
    const firstWeekday = firstOfMonth.getUTCDay() || 7; // 1=周一 … 7=周日
    const start = new Date(firstOfMonth.getTime() - (firstWeekday - 1) * 86_400_000);

    const cells: Cell[] = [];
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start.getTime() + index * 86_400_000);
      const iso = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
      const weekday = index % 7 + 1;
      const week = termStart ? weekOfDay(termStart, iso) : null;
      const dayCourses =
        week !== null && week < 1
          ? []
          : courses
              .filter(
                (course) =>
                  course.weekday === weekday && (week === null || runsInWeek(course.weeks, week)),
              )
              .sort((a, b) => a.startPeriod - b.startPeriod);

      cells.push({
        iso,
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() + 1 === rawMonth,
        weekday,
        week,
        courses: dayCourses,
      });
    }
    return cells;
  }, [courses, month, termStart]);

  const today = todayISO();
  const activeIso = selected ?? (month === monthKey(today) ? today : grid.find((cell) => cell.inMonth)?.iso ?? today);
  const activeCell = grid.find((cell) => cell.iso === activeIso) ?? null;

  function shiftMonth(delta: number) {
    const [year, rawMonth] = month.split("-").map(Number);
    const date = new Date(Date.UTC(year, rawMonth - 1 + delta, 1));
    setMonth(`${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`);
    setSelected(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-1 rounded-full border border-cyan-200 bg-white/80 p-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="上个月"
            className="flex size-7 items-center justify-center rounded-full text-cyan-800 transition hover:bg-cyan-50"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="下个月"
            className="flex size-7 items-center justify-center rounded-full text-cyan-800 transition hover:bg-cyan-50"
          >
            ›
          </button>
        </div>

        <p className="text-sm font-semibold text-cyan-900">
          {Number(month.slice(0, 4))} 年 {Number(month.slice(5, 7))} 月
          <span className="ml-2 text-[11px] font-normal text-cyan-700/70">
            {termStart ? "点日期看当天课表" : "设置开学日期后可按周过滤"}
          </span>
        </p>

        <button
          type="button"
          onClick={() => {
            setMonth(monthKey(todayISO()));
            setSelected(null);
          }}
          className="ml-auto rounded-full border border-cyan-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:border-cyan-300 hover:bg-white"
        >
          回到今天
        </button>
      </div>

      <div className="rounded-2xl bg-cyan-100/70 p-2.5 sm:p-3.5">
        <div className="overflow-hidden rounded-xl border border-cyan-700 bg-white">
          <div className="grid grid-cols-7 border-b border-cyan-700 bg-cyan-100">
            {WEEKDAYS.map((day) => (
              <div
                key={day.value}
                className={`px-2 py-2 text-center text-xs font-semibold ${
                  day.weekend ? "text-cyan-800" : "text-cyan-900"
                }`}
              >
                {day.label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {grid.map((cell) => {
              const isToday = cell.iso === today;
              const isActive = cell.iso === activeIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelected(cell.iso)}
                  style={{ height: CELL_HEIGHT }}
                  className={`flex flex-col gap-1 border-b border-l border-cyan-700 px-1.5 py-1.5 text-left align-top transition first:border-l-0 ${
                    cell.inMonth ? "bg-white hover:bg-cyan-50" : "bg-cyan-50/40 text-zinc-400 hover:bg-cyan-50"
                  } ${isActive ? "ring-2 ring-inset ring-cyan-500" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday ? "bg-cyan-700 text-white" : cell.inMonth ? "text-zinc-700" : "text-zinc-400"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {cell.week !== null ? (
                      <span className="hidden text-[10px] text-cyan-700/50 sm:inline">
                        {cell.week >= 1 ? `${cell.week}周` : ""}
                      </span>
                    ) : null}
                  </div>

                  {/* 宽屏显示课程名，窄屏只显示色点，避免七列挤成一片 */}
                  <div className="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-hidden sm:flex">
                    {cell.courses.slice(0, 2).map((course) => {
                      const palette = colorOf(course.color);
                      return (
                        <span
                          key={course.id}
                          className={`truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${palette.card}`}
                        >
                          {course.name}
                        </span>
                      );
                    })}
                    {cell.courses.length > 2 ? (
                      <span className="text-[10px] text-cyan-700/60">+{cell.courses.length - 2}</span>
                    ) : null}
                  </div>

                  <div className="mt-0.5 flex flex-wrap gap-0.5 sm:hidden">
                    {cell.courses.slice(0, 4).map((course) => (
                      <span
                        key={course.id}
                        className={`size-1.5 rounded-full ${colorOf(course.color).swatch}`}
                      />
                    ))}
                    {cell.courses.length > 4 ? (
                      <span className="text-[9px] leading-none text-cyan-700/60">
                        +{cell.courses.length - 4}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-cyan-200 bg-white/90 p-4">
        {activeCell ? (
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-semibold text-zinc-900">
                {formatMonthDay(activeCell.iso)} · {WEEKDAYS[activeCell.weekday - 1]?.label}
              </h2>
              <span className="text-xs text-cyan-700/70">
                {activeCell.week === null
                  ? "未设置学期开始日期"
                  : activeCell.week >= 1
                    ? `第 ${activeCell.week} 周`
                    : "开学前"}
              </span>
              {activeCell.iso === today ? (
                <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-semibold text-cyan-800">
                  今天
                </span>
              ) : null}
            </div>

            {activeCell.courses.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                {activeCell.week !== null && activeCell.week < 1 ? "这天还没开学。" : "这天没有课。"}
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {activeCell.courses.map((course) => {
                  const palette = colorOf(course.color);
                  return (
                    <li
                      key={course.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-cyan-100 bg-white px-3 py-2"
                    >
                      <span className={`size-2.5 shrink-0 rounded-full ${palette.swatch}`} />
                      <span className="text-sm font-semibold text-zinc-900">{course.name}</span>
                      <span className="text-xs text-zinc-500">
                        第 {course.startPeriod}
                        {course.endPeriod > course.startPeriod ? `–${course.endPeriod}` : ""} 节
                      </span>
                      {course.room ? <span className="text-xs text-zinc-500">{course.room}</span> : null}
                      {course.teacher ? <span className="text-xs text-zinc-500">{course.teacher}</span> : null}
                      {course.weeks ? (
                        <span className="ml-auto text-[11px] text-cyan-700/70">{course.weeks}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="mt-3 text-[11px] text-zinc-400">
              想改课的话，切到「周视图」点对应课程块，或者直接点格子新增。
            </p>
          </>
        ) : (
          <p className="text-sm text-zinc-500">选一个日期看看那天的课。</p>
        )}
      </div>
    </div>
  );
}
