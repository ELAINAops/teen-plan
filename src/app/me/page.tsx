import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { MePanel } from "@/components/me-panel";

export const metadata: Metadata = { title: "我 · TEEN PLAN" };

export default function MePage() {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="mx-auto w-full max-w-7xl px-3 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        <Brand />
      </div>
      <div className="flex-1">
        <MePanel />
      </div>
    </div>
  );
}
