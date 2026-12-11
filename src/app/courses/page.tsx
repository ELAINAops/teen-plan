import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPeriods, MIN_PERIODS } from "@/lib/periods";
import { Brand } from "@/components/brand";
import { Timetable } from "@/components/timetable";

export const metadata = { title: "课程" };

export default function CoursesPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-3 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <Brand />

      <div className="mt-4 sm:mt-6">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white/60" />}>
          <CourseBoard />
        </Suspense>
      </div>
    </main>
  );
}

async function CourseBoard() {
  await connection();
  const [courses, periodRows, setting] = await Promise.all([
    prisma.course.findMany({
      orderBy: [{ weekday: "asc" }, { startPeriod: "asc" }],
    }),
    prisma.periodTime.findMany(),
    prisma.timetableSetting.findUnique({ where: { id: "current" } }),
  ]);
  const count = setting?.periodCount ?? MIN_PERIODS;
  const periods = buildPeriods(count, periodRows);

  return (
    <Timetable
      initialCourses={courses.map((course) => ({
        id: course.id,
        name: course.name,
        weekday: course.weekday,
        startPeriod: course.startPeriod,
        endPeriod: course.endPeriod,
        weeks: course.weeks,
        room: course.room,
        teacher: course.teacher,
        color: course.color,
      }))}
      initialPeriods={periods}
      initialCount={count}
      initialTermStart={setting?.termStart ? setting.termStart.toISOString().slice(0, 10) : null}
    />
  );
}
