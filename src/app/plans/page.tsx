import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/section-placeholder";

export const metadata: Metadata = { title: "计划 · TEEN PLAN" };

export default function PlansPage() {
  return (
    <SectionPlaceholder
      emoji="🗓️"
      title="计划"
      note="这里会放下你的计划：把大目标拆成今天、这周、这个月要做的事。"
    />
  );
}
