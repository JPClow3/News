import { cn } from "@/lib/utils";

const SEGMENT_STYLES: Record<string, string> = {
  left: "bg-[var(--left-color)]",
  center: "bg-[var(--center-color)]",
  right: "bg-[var(--right-color)]",
};

export function CoverageSplitBar({
  coverage,
  className,
}: {
  coverage: { left: number; center: number; right: number } | null;
  className?: string;
}) {
  if (!coverage) return <span className="text-xs text-[var(--muted)]">—</span>;

  const segments = [
    { key: "left", pct: coverage.left },
    { key: "center", pct: coverage.center },
    { key: "right", pct: coverage.right },
  ];

  return (
    <div
      className={cn("flex h-2 w-full overflow-hidden rounded-full bg-[var(--background)]", className)}
      aria-label={`Coverage: ${coverage.left}% left, ${coverage.center}% center, ${coverage.right}% right`}
    >
      {segments
        .filter((s) => s.pct > 0)
        .map((s) => (
          <div key={s.key} className={SEGMENT_STYLES[s.key]} style={{ width: `${s.pct}%` }} />
        ))}
    </div>
  );
}

export function CoverageSplitText({
  coverage,
}: {
  coverage: { left: number; center: number; right: number } | null;
}) {
  if (!coverage) return null;
  return (
    <span className="text-xs text-[var(--muted)]">
      L {coverage.left}% · C {coverage.center}% · R {coverage.right}%
    </span>
  );
}
