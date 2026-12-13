"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/local/store";
import { formatMoney } from "@/lib/money";

type Pending = { kind: "import"; text: string; name: string } | { kind: "reset" } | null;

function stamp() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
}

export function MePanel() {
  const { data, ready, backup } = useStore();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const finance = data.plans.filter((plan) => plan.kind === "finance");
    const expense = finance.reduce(
      (sum, plan) =>
        sum +
        plan.entries.filter((entry) => entry.kind === "expense").reduce((s, e) => s + e.amountCents, 0),
      0,
    );
    return {
      courses: data.courses.length,
      plans: data.plans.length,
      memories: data.memories.length,
      goal: data.goal?.text ?? null,
      termStart: data.settings.termStart,
      expense,
    };
  }, [data]);

  function exportBackup() {
    const json = backup.exportJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `teen-plan-backup-${stamp()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("备份已下载");
    setError(null);
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setMessage(null);
    try {
      const text = await file.text();
      setPending({ kind: "import", text, name: file.name });
    } catch {
      setError("这个文件读不了");
    }
  }

  async function confirmPending() {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (pending.kind === "import") {
        await backup.importJson(pending.text);
        setMessage("已用备份覆盖本机数据");
      } else {
        await backup.reset();
        setMessage("本机数据已清空");
      }
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      <header>
        <h1 className="text-2xl font-black tracking-tight text-cyan-950 sm:text-3xl">我</h1>
        <p className="mt-1 text-sm text-cyan-800/80">数据全在你自己设备上，没有账号、也不上传。</p>
      </header>

      <section className="mt-5 rounded-3xl border border-cyan-200 bg-white/85 p-5">
        <h2 className="text-sm font-bold text-cyan-950">本机数据</h2>
        {ready ? (
          <>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "课程", value: `${stats.courses} 门` },
                { label: "计划", value: `${stats.plans} 个` },
                { label: "忆盒", value: `${stats.memories} 条` },
                { label: "累计支出", value: formatMoney(stats.expense) },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-cyan-50/70 px-3 py-2">
                  <dt className="text-[11px] text-cyan-700/70">{item.label}</dt>
                  <dd className="mt-0.5 text-base font-black tabular-nums text-cyan-950">{item.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 line-clamp-1 text-xs text-cyan-800/70">
              目标：{stats.goal ? stats.goal : "还没写"} ｜ 学期第一周：{stats.termStart ?? "未设置"}
            </p>
          </>
        ) : (
          <p className="mt-3 text-xs text-cyan-700/60">正在读取…</p>
        )}
      </section>

      <section className="mt-4 rounded-3xl border border-cyan-200 bg-white/85 p-5">
        <h2 className="text-sm font-bold text-cyan-950">备份与迁移</h2>
        <p className="mt-1 text-xs leading-relaxed text-cyan-800/70">
          换手机、换浏览器，或者以后装成 APK 之前，先导出一份 JSON；在新设备上导入就能全部搬过去。
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportBackup}
            className="rounded-full bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-800"
          >
            导出备份（.json）
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-full border border-cyan-300 px-4 py-2 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-50"
          >
            导入备份
          </button>
          <button
            type="button"
            onClick={() => setPending({ kind: "reset" })}
            className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            清空本机数据
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(event) => {
            void pickFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {message ? <p className="mt-3 text-xs text-emerald-600">{message}</p> : null}
        {error ? <p className="mt-3 text-xs text-rose-500">{error}</p> : null}
      </section>

      <div className="mt-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-cyan-800 transition hover:bg-white"
        >
          ← 回到我的目标
        </Link>
      </div>

      {pending ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-cyan-950/30 p-6 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <p className="text-sm font-bold text-cyan-950">
              {pending.kind === "import" ? "用备份覆盖现在数据？" : "清空本机数据？"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {pending.kind === "import"
                ? `将导入「${pending.name}」里的课程、计划、忆盒与设置，现有数据会被替换（建议先导出一份）。`
                : "课程、计划、忆盒、目标都会被删掉，无法恢复（建议先导出一份）。"}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                disabled={busy}
                className="rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-60"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void confirmPending()}
                disabled={busy}
                className="rounded-full bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-cyan-800 disabled:opacity-60"
              >
                {busy ? "处理中…" : "确定"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
