import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/section-placeholder";

export const metadata: Metadata = { title: "课程 · TEEN PLAN" };

export default function CoursesPage() {
  return (
    <SectionPlaceholder
      emoji="📚"
      title="课程"
      note="这里会放你要学的课程：拆成能按天完成的小节，学完一节勾掉一节。"
    />
  );
}
