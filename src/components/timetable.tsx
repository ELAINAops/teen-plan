"use client";

import { useMemo, useState } from "react";
import { PERIODS, WEEKDAYS } from "@/lib/periods";
import { CourseDialog, type CourseRecord } from "@/components/course-dialog";

type Props = { initialCourses: CourseRecord[] };

export function Timetable({ initialCourses }: Props) {
  const [courses, setCourses] = useState<CourseRecord[]>(initialCourses);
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

  return (
    <>
      <div className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-24 border-b border-l border-zinc-200 bg-zinc-50 px-2 py-3 text-xs font-medium text-zinc-400 shadow-[1px_0_0_0_#e4e4e7]">
                节次
              </th>
              {WEEKDAYS.map((day) => (
                <th
                  key={day.value}
                  className={`border-b border-l border-zinc-200 px-2 py-3 text-center font-semibold ${
                    day.weekend ? "bg-zinc-50/80 text-zinc-500" : "bg-zinc-50/80 text-zinc-700"
                  }`}
                >
                  {day.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((period) => (
              <tr key={period.index}>
                <th className="sticky left-0 z-10 border-t border-l border-zinc-100 bg-white px-2 py-1 text-center align-middle shadow-[1px_0_0_0_#f4f4f5]">
                  <span className="block text-xs font-semibold text-zinc-600">
                    第 {period.index} 节
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-tight text-zinc-400">
                    {period.start}
                  </span>
                  <span className="block text-[10px] leading-tight text-zinc-400">
                    {period.end}
                  </span>
                </th>
                {WEEKDAYS.map((day) => {
                  const key = `${day.value}-${period.index}`;
                  const block = starts.get(key);
                  const covered = occupied.get(key);

                  if (covered && !block) return null;

                  if (block) {
                    return (
                      <td
                        key={key}
                        rowSpan={block.endPeriod - block.startPeriod + 1}
                        className="border-t border-l border-zinc-100 p-0 align-top"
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
                          className="group m-1 block h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)] overflow-hidden rounded-xl border border-violet-200 bg-violet-50 px-2.5 py-2 text-left transition hover:border-violet-300 hover:bg-violet-100"
                        >
                          <span className="block truncate text-xs font-semibold text-violet-900">
                            {block.name}
                          </span>
                          {block.room || block.teacher ? (
                            <span className="mt-0.5 block truncate text-[10px] text-violet-600">
                              {[block.room, block.teacher].filter(Boolean).join(" · ")}
                            </span>
                          ) : null}
                          {block.weeks ? (
                            <span className="mt-0.5 block truncate text-[10px] text-violet-400">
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
                      className={`group h-14 cursor-pointer border-t border-l border-zinc-100 p-0 align-middle transition ${
                        day.weekend ? "bg-zinc-50/30" : ""
                      }`}
                    >
                      <div className="flex h-full w-full items-center justify-center">
                        <span className="grid size-full place-items-center opacity-0 transition group-hover:bg-violet-50 group-hover:opacity-100">
                          <span className="text-lg leading-none text-violet-300">+</span>
                        </span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {draft ? (
        <CourseDialog
          weekday={draft.weekday}
          startPeriod={draft.period}
          course={draft.course}
          onClose={() => setDraft(null)}
          onSaved={upsert}
          onDeleted={remove}
        />
      ) : null}
    </>
  );
}
