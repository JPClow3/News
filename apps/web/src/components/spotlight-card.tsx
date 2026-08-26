"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * SpotlightCard (ReactBits pattern): a pointer-following radial glow
 * rendered on the card border and surface via CSS custom properties.
 */
export function SpotlightCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: -400, y: -400 });

  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setPos({ x: -400, y: -400 })}
      className={cn(
        "group relative overflow-hidden rounded-xl border border-[var(--card-border)] bg-white/[0.02] card-hover",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(320px circle at ${pos.x}px ${pos.y}px, rgba(91,124,250,0.10), transparent 65%)`,
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}
