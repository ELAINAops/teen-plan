import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/section-placeholder";

export const metadata: Metadata = { title: "我 · TEEN PLAN" };

export default function MePage() {
  return (
    <SectionPlaceholder
      emoji="🙂"
      title="我"
      note="这里是你的地盘：目标、坚持的天数、想对自己说的话。"
    />
  );
}
