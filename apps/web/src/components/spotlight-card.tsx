"use client";

import { cn } from "@/lib/utils";

/**
 * A quiet interactive card: the content stays readable and the hover state
 * is carried by the border and lift rather than a cursor-following glow.
 */
export function SpotlightCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] card-hover",
        className,
      )}
    >
      <div className="relative">{children}</div>
    </div>
  );
}
