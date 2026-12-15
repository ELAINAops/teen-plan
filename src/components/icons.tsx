import type { PlanKind } from "@/lib/local/types";

type IconProps = { className?: string };

function Svg({ className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ?? "size-5"}
    >
      {children}
    </svg>
  );
}

/** 计划类别图标 */
export function PlanKindIcon({ kind, className }: IconProps & { kind: PlanKind | string }) {
  switch (kind) {
    case "study":
      return (
        <Svg className={className}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
          <path d="M8 7.5h7M8 11.5h5" />
        </Svg>
      );
    case "travel":
      return (
        <Svg className={className}>
          <path d="M21 3 3 10.5l7 2.6L12.6 21z" />
          <path d="M10 13.1 21 3" />
        </Svg>
      );
    case "love":
      return (
        <Svg className={className}>
          <path d="M12 20.5S4 15.8 4 9.7A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.7c0 6.1-8 10.8-8 10.8z" />
        </Svg>
      );
    case "finance":
      return (
        <Svg className={className}>
          <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3" />
          <path d="M3 7.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7.5a2 2 0 0 0-2-2H5.5A2.5 2.5 0 0 1 3 7.5z" />
          <path d="M16.5 14h1.5" />
        </Svg>
      );
    default:
      return (
        <Svg className={className}>
          <path d="M8 6h12M8 12h12M8 18h8" />
          <path d="m3.5 6 1.2 1.2L7 4.8M3.5 12l1.2 1.2L7 10.8M3.5 18l1.2 1.2L7 16.8" />
        </Svg>
      );
  }
}

/** 首页四个入口的图标 */
export function SectionIcon({ name, className }: IconProps & { name: "courses" | "plans" | "memory" | "me" }) {
  switch (name) {
    case "courses":
      return (
        <Svg className={className}>
          <rect x="3" y="5" width="18" height="15" rx="2.5" />
          <path d="M3 9.5h18M8 3v4M16 3v4" />
        </Svg>
      );
    case "plans":
      return (
        <Svg className={className}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 12h.01" />
        </Svg>
      );
    case "memory":
      return (
        <Svg className={className}>
          <path d="M4 8h16v12H4z" />
          <path d="M3 4.5h18V8H3zM12 8v12M9.5 12h5" />
        </Svg>
      );
    default:
      return (
        <Svg className={className}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </Svg>
      );
  }
}
