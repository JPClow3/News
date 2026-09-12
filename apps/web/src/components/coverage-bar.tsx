"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Animated coverage bar: L/C/R segments grow from zero with a spring
 * when the bar enters the viewport. Colors match the political spectrum.
 */
export function CoverageBar({
  coverage,
  className,
  showLabels = false,
}: {
  coverage: { left: number; center: number; right: number } | null;
  className?: string;
  showLabels?: boolean;
}) {
  if (!coverage) {
    return <span className="text-xs text-[var(--muted)]">—</span>;
  }

  const segments = [
    { key: "left", pct: coverage.left, color: "var(--left-color)" },
    { key: "center", pct: coverage.center, color: "var(--center-color)" },
    { key: "right", pct: coverage.right, color: "var(--right-color)" },
  ] as const;

  return (
    <div
      className={cn("flex flex-col gap-1.5", className)}
      role="img"
      aria-label={`Coverage: ${coverage.left}% left, ${coverage.center}% center, ${coverage.right}% right`}
    >
      <div className="flex h-2 w-full overflow-hidden rounded-sm border border-[var(--card-border)] bg-[var(--background)] p-[0.5px]">
        {segments
          .filter((s) => s.pct > 0)
          .map((s, i) => (
            <motion.div
              key={s.key}
              style={{ backgroundColor: s.color }}
              initial={{ width: 0 }}
              whileInView={{ width: `${s.pct}%` }}
              viewport={{ once: true }}
              transition={{
                type: "spring",
                stiffness: 120,
                damping: 22,
                delay: i * 0.08,
              }}
              className="h-full first:rounded-l-xs last:rounded-r-xs"
            />
          ))}
      </div>
      {showLabels && (
        <div className="flex justify-between font-mono text-[10px] tracking-tight tabular-nums text-[var(--muted)]">
          <span className="text-[var(--left-color)] font-medium">L {coverage.left}%</span>
          <span className="text-[var(--center-color)] font-medium">C {coverage.center}%</span>
          <span className="text-[var(--right-color)] font-medium">R {coverage.right}%</span>
        </div>
      )}
    </div>
  );
}
