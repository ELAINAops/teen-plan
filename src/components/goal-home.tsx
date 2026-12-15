"use client";

import Link from "next/link";
import { useState } from "react";
import { Brand } from "./brand";
import { GoalDialog } from "./goal-dialog";
import { SectionIcon } from "./icons";
import { useStore } from "@/lib/local/store";

const SECTIONS = [
  { href: "/courses", label: "课程", icon: "courses" },
  { href: "/plans", label: "计划", icon: "plans" },
  { href: "/memory", label: "忆盒", icon: "memory" },
  { href: "/me", label: "我", icon: "me" },
] as const;

export function GoalHome() {
  const { goal, ready } = useStore();
  const text = goal.text;
  const [editing, setEditing] = useState(false);

  // 第一次打开（还没有目标）直接进引导；保存后 text 有值，弹窗自然关闭
  const needsOnboarding = ready && !text;

  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <header className="flex items-center gap-2 px-5 py-5 sm:px-10 sm:py-6">
        <Brand />
      </header>

      <section className="flex flex-1 items-stretch px-5 pb-4 sm:items-center sm:px-10 sm:pb-24">
        <div className="mx-auto flex w-full max-w-4xl flex-col">
          {text ? (
            <div key={text} className="goal-fade-up flex flex-1 flex-col">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-400">
                你现在最大的目标
              </p>

              {/* 大目标贴左、尽量大；修改按钮同行最右 */}
              <div className="mt-4 flex items-start justify-between gap-4 sm:mt-5 sm:gap-6">
                <h1 className="min-w-0 flex-1 text-left text-4xl font-black leading-[1.1] tracking-tight text-zinc-900 sm:text-6xl lg:text-7xl">
                  {text}
                </h1>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="mt-2 shrink-0 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-cyan-400 hover:text-cyan-600 sm:px-5 sm:py-2.5"
                >
                  修改目标
                </button>
              </div>

              {/* 四个入口：手机端竖直一列并铺满宽度，桌面端四列 */}
              <div className="mt-8 flex flex-1 flex-col gap-3 sm:mt-10 sm:flex-none sm:grid sm:grid-cols-4 sm:gap-4">
                {SECTIONS.map((section) => (
                  <Link
                    key={section.href}
                    href={section.href}
                    className="group flex min-h-[5.75rem] w-full flex-1 items-center justify-between gap-3 rounded-3xl border border-zinc-200 bg-white px-5 py-4 text-left text-lg font-semibold tracking-wide text-zinc-800 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-cyan-300 hover:bg-cyan-50/70 hover:text-cyan-700 hover:shadow-md active:translate-y-0 sm:min-h-24 sm:flex-none sm:rounded-2xl"
                  >
                    <span className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-cyan-50 text-cyan-700 ring-1 ring-cyan-100 transition group-hover:bg-cyan-100">
                        <SectionIcon name={section.icon} className="size-5" />
                      </span>
                      <span className="leading-none">{section.label}</span>
                    </span>
                    <span
                      aria-hidden
                      className="text-cyan-700/40 transition group-hover:translate-x-0.5 group-hover:text-cyan-700"
                    >
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-400">
              {ready ? "正在准备你的目标…" : "正在读本地数据…"}
            </p>
          )}
        </div>
      </section>

      <footer className="px-5 pb-6 text-xs text-zinc-400 sm:px-10 sm:pb-8">
        TEEN PLAN · 把今天做完的小事，攒成大目标
      </footer>

      {editing || needsOnboarding ? (
        <GoalDialog
          firstVisit={text === null}
          initialText={text ?? ""}
          onSaved={() => setEditing(false)}
          onClose={text === null ? undefined : () => setEditing(false)}
        />
      ) : null}
    </main>
  );
}
