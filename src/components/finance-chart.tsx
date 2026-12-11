"use client";

import { formatMoney } from "@/lib/money";

type Entry = {
  kind: "income" | "expense";
  amountCents: number;
  occurredAt: string;
};

type Point = { day: string; value: number };

/** 按天累计出余额曲线：每一笔收入 +、支出 −，没有记录的日子沿用前一天的值 */
function buildSeries(entries: Entry[]): Point[] {
  if (entries.length === 0) return [];

  const deltaByDay = new Map<string, number>();
  for (const entry of entries) {
    const day = entry.occurredAt.slice(0, 10);
    const delta = entry.kind === "income" ? entry.amountCents : -entry.amountCents;
    deltaByDay.set(day, (deltaByDay.get(day) ?? 0) + delta);
  }

  const days = [...deltaByDay.keys()].sort();
  const first = days[0];
  const last = days[days.length - 1];

  const points: Point[] = [];
  let running = 0;
  const cursor = new Date(`${first}T12:00:00.000Z`);
  const end = new Date(`${last}T12:00:00.000Z`);

  // 最多画 3 年，防止数据异常时死循环
  for (let guard = 0; cursor <= end && guard < 1100; guard += 1) {
    const day = cursor.toISOString().slice(0, 10);
    running += deltaByDay.get(day) ?? 0;
    points.push({ day, value: running });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return points;
}

/** 把「分」写成坐标轴上的短标签 */
function formatTick(cents: number) {
  const yuan = Math.round(cents / 100);
  const abs = Math.abs(yuan);
  const sign = yuan < 0 ? "-" : "";
  if (abs >= 10000) return `${sign}¥${(abs / 10000).toFixed(abs % 10000 === 0 ? 0 : 1)}万`;
  return `${sign}¥${abs.toLocaleString("en-US")}`;
}

function formatDayLabel(day: string) {
  return day.slice(5).replace("-", "/");
}

/** 选一个好看的刻度步长（1 / 2 / 2.5 / 5 × 10ⁿ） */
function niceStep(span: number, targetTicks = 4) {
  if (!Number.isFinite(span) || span <= 0) return 100;
  const rough = span / targetTicks;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const normalized = rough / power;
  const candidate = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return candidate * power;
}

export function FinanceChart({ entries }: { entries: Entry[] }) {
  const points = buildSeries(entries);

  return (
    <section className="mt-5 rounded-3xl border border-cyan-200 bg-white/85 p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-cyan-950">余额变化</h2>
        <span className="text-[11px] text-cyan-700/60">横轴：日期 · 纵轴：金额</span>
      </div>

      {points.length < 2 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-cyan-200 bg-cyan-50/40 px-4 py-6 text-center text-xs text-cyan-800/70">
          {points.length === 0
            ? "记几笔之后，这里会画出余额随时间的变化。"
            : "再记一笔（可以换个日期），就能连成折线了。"}
        </p>
      ) : (
        <Chart points={points} />
      )}
    </section>
  );
}

function Chart({ points }: { points: Point[] }) {
  const width = 720;
  const height = 280;
  const margin = { top: 22, right: 18, bottom: 30, left: 76 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const values = points.map((point) => point.value);
  const dataMin = Math.min(0, ...values);
  const dataMax = Math.max(0, ...values);

  const step = niceStep(dataMax - dataMin || 100);
  const min = Math.floor(dataMin / step) * step;
  const max = Math.ceil(dataMax / step) * step || step;
  const ticks: number[] = [];
  for (let value = min; value <= max + step / 2 && ticks.length < 8; value += step) {
    ticks.push(value);
  }

  const x = (index: number) =>
    margin.left + (points.length === 1 ? innerWidth / 2 : (index / (points.length - 1)) * innerWidth);
  const y = (value: number) =>
    margin.top + innerHeight - ((value - min) / (max - min || 1)) * innerHeight;

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`)
    .join(" ");
  const baseline = y(Math.min(Math.max(0, min), max));
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${baseline.toFixed(1)} L${x(0).toFixed(1)} ${baseline.toFixed(1)} Z`;

  const labelCount = Math.min(5, points.length);
  const labelIndexes = [...new Set(
    Array.from({ length: labelCount }, (_, index) =>
      Math.round((index * (points.length - 1)) / (labelCount - 1)),
    ),
  )];

  const last = points[points.length - 1];

  return (
    <div className="mt-3 overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="余额随时间变化的折线图"
        className="w-full min-w-[560px]"
      >
      <defs>
        <linearGradient id="finance-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0e7490" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#0e7490" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke={tick === 0 ? "#bfe3ea" : "#e8f5f8"}
            strokeWidth={tick === 0 ? 1.4 : 1}
          />
          <text x={margin.left - 10} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#5f8f99">
            {formatTick(tick)}
          </text>
        </g>
      ))}

      <path d={area} fill="url(#finance-area)" />
      <path
        d={line}
        fill="none"
        stroke="#0e7490"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {labelIndexes.map((index) => (
        <text
          key={index}
          x={x(index)}
          y={height - 8}
          textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
          fontSize="11"
          fill="#5f8f99"
        >
          {formatDayLabel(points[index].day)}
        </text>
      ))}

      {points.map((point, index) => (
        <circle key={point.day} cx={x(index)} cy={y(point.value)} r="2.6" fill="#0e7490">
          <title>{`${point.day} · ${formatMoney(point.value)}`}</title>
        </circle>
      ))}

      <circle cx={x(points.length - 1)} cy={y(last.value)} r="9" fill="#0e7490" fillOpacity="0.14" />
      <circle cx={x(points.length - 1)} cy={y(last.value)} r="4" fill="#0e7490" />


      </svg>
    </div>
  );
}
