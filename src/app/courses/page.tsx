import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { Timetable } from "@/components/timetable";

export const metadata = { title: "课程" };

export default function CoursesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-14">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
            课程表
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            点任意格子添加一门课，再点已排好的课可以修改或删除。
          </p>
        </div>
        <Link
          href="/"
          className="shrink-0 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-600 transition hover:border-violet-300 hover:text-violet-700"
        >
          ← 回到我的目标
        </Link>
      </div>

      <div className="mt-8">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-zinc-100" />}>
          <CourseBoard />
        </Suspense>
      </div>
    </main>
  );
}

async function CourseBoard() {
  await connection();
  const courses = await prisma.course.findMany({
    orderBy: [{ weekday: "asc" }, { startPeriod: "asc" }],
  });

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
      }))}
    />
  );
}
