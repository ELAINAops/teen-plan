import Link from "next/link";

/** 站点左上角的品牌标识：点一下回到大目标页 */
export function Brand() {
  return (
    <Link
      href="/"
      aria-label="TEEN PLAN，回到大目标页"
      className="group inline-flex items-center gap-2 rounded-xl outline-none transition focus-visible:ring-4 focus-visible:ring-cyan-200"
    >
      <span className="grid size-8 place-items-center rounded-lg bg-cyan-600 text-sm text-white shadow-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:bg-cyan-500 group-hover:shadow-md">
        ◆
      </span>
      <span className="text-sm font-bold tracking-tight text-zinc-900 transition-colors group-hover:text-cyan-600">
        TEEN PLAN
      </span>
    </Link>
  );
}
