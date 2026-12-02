import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { GoalHome } from "@/components/goal-home";

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <GoalSection />
    </Suspense>
  );
}

/** 读库放在 Suspense 里：首屏先出骨架，目标到了立刻显示 */
async function GoalSection() {
  const goal = await prisma.goal.findUnique({ where: { id: "current" } });
  return <GoalHome initialText={goal?.text ?? null} />;
}

function HomeSkeleton() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white">
      <div className="size-14 animate-pulse rounded-2xl bg-violet-100" />
    </div>
  );
}
