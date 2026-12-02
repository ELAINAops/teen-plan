import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/section-placeholder";

export const metadata: Metadata = { title: "忆盒 · TEEN PLAN" };

export default function MemoryPage() {
  return (
    <SectionPlaceholder
      emoji="🎁"
      title="忆盒"
      note="这里会存你走过的路：完成的事、拍下的照片、想记住的一句话。"
    />
  );
}
