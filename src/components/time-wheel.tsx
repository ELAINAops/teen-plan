"use client";

import { useEffect, useRef } from "react";

const ITEM_HEIGHT = 32;

type Props = {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  label: string;
};

/**
 * 一列滚轮：鼠标滚轮 / 触摸拖动 / 直接点数字都能选。
 * 停下后自动吸附到最近的一项，并把当前值滚动到中间。
 */
export function TimeWheel({ values, value, onChange, label }: Props) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const ignoreScroll = useRef(false);
  const timer = useRef<number | null>(null);

  // 外部值变化时，把对应的数字滚到中间
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const index = Math.max(0, values.indexOf(value));
    const target = index * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - target) > 1) {
      ignoreScroll.current = true;
      el.scrollTo({ top: target, behavior: "smooth" });
      window.setTimeout(() => {
        ignoreScroll.current = false;
      }, 300);
    }
  }, [value, values]);

  function handleScroll() {
    if (ignoreScroll.current) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = listRef.current;
      if (!el) return;
      const index = Math.min(
        values.length - 1,
        Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)),
      );
      const next = values[index];
      if (next !== value) onChange(next);
    }, 120);
  }

  function select(next: number) {
    onChange(next);
  }

  return (
    <div
      className="relative isolate h-40 w-16 overflow-hidden rounded-xl border border-zinc-200 bg-white"
      aria-label={label}
      role="group"
    >
      <div className="pointer-events-none absolute inset-x-0 top-16 z-0 h-8 rounded-lg bg-zinc-100" />
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="relative z-10 h-40 snap-y snap-mandatory overflow-y-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div style={{ height: ITEM_HEIGHT * 2 }} />
        {values.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => select(item)}
            className={`flex h-8 w-full snap-center items-center justify-center text-sm tabular-nums transition ${
              item === value ? "font-semibold text-zinc-900" : "text-zinc-400 hover:text-zinc-600"
            }`}
          >
            {String(item).padStart(2, "0")}
          </button>
        ))}
        <div style={{ height: ITEM_HEIGHT * 2 }} />
      </div>
    </div>
  );
}
