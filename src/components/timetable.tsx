"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { WEEKDAYS, defaultPeriod, suggestPeriodTime, type Period } from "@/lib/periods";
import { CourseDialog, type CourseRecord } from "@/components/course-dialog";
import { colorOf } from "@/lib/course-colors";
import { PeriodDialog } from "@/components/period-dialog";
import { AddPeriodsDialog } from "@/components/add-periods-dialog";
import { ImportDialog } from "@/components/import-dialog";

type Props = {
  initialCourses: CourseRecord[];
  initialPeriods: Period[];
  initialCount: number;
};

/** 一节课的行高（px），空格子用 h-14，课程块按跨越节数 × 这个高度对齐网格 */
const ROW_HEIGHT = 56;

export function Timetable({ initialCourses, initialPeriods, initialCount }: Props) {
  const [courses, setCourses] = useState<CourseRecord[]>(initialCourses);
  const [periods, setPeriods] = useState<Period[]>(initialPeriods);
  const [count, setCount] = useState(initialCount);
  const [periodDraft, setPeriodDraft] = useState<Period | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [autoImport, setAutoImport] = useState(false);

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
  const router = useRouter();
  const [draft, setDraft] = useState<{
    weekday: number;
    period: number;
    course?: CourseRecord;
  } | null>(null);

  const { occupied, starts } = useMemo(() => {
    const occupied = new Map<string, CourseRecord>();
    const starts = new Map<string, CourseRecord>();
    for (const course of courses) {
      for (let p = course.startPeriod; p <= course.endPeriod; p += 1) {
        occupied.set(`${course.weekday}-${p}`, course);
      }
      starts.set(`${course.weekday}-${course.startPeriod}`, course);
    }
    return { occupied, starts };
  }, [courses]);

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
      <div className="mb-3 flex items-center justify-end">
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
                {WEEKDAYS.map((day) => (
                  <th
                    key={day.value}
                    className={`border-b border-l border-cyan-700 border-b-cyan-800 bg-cyan-100 px-2 py-3 text-center font-semibold ${
                      day.weekend ? "text-cyan-800" : "text-cyan-900"
                    }`}
                  >
                    {day.label}
                  </th>
                ))}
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

                    // 被上面的跨节次课程盖住的格子不再渲染
                    if (covered && !block) return null;

                    if (block) {
                      const span = block.endPeriod - block.startPeriod + 1;
                      const palette = colorOf(block.color);
                      return (
                        <td
                          key={key}
                          rowSpan={span}
                          className="border-t border-l border-cyan-700 p-0 align-top"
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
                        className={`group cursor-pointer border-t border-l border-cyan-700 p-0 align-middle transition [background-image:radial-gradient(#cfeef4_1px,transparent_1px)] [background-size:16px_16px] ${
                          day.weekend ? "bg-cyan-50/70" : "bg-white"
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
