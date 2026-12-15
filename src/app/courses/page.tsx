import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { Timetable } from "@/components/timetable";

export const metadata: Metadata = { title: "课程" };

export default function CoursesPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-2 pb-20 pt-3 sm:px-6 sm:pb-24 sm:pt-6 lg:px-8">
      <div className="px-1 sm:px-0">
        <Brand />
      </div>

      <div className="mt-2 sm:mt-6">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-white/60" />}>
          <Timetable />
        </Suspense>
      </div>
    </main>
  );
}
