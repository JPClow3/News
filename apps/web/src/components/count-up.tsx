"use client";

import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useSpring,
} from "framer-motion";

/** Spring-driven count-up (ReactBits CountUp pattern). */
export function CountUp({
  to,
  suffix = "",
  duration = 1.2,
  className,
}: {
  to: number;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  // Start at the target so SSR output and any pre-inView change
  // emissions carry the real value, never a placeholder zero.
  const value = useMotionValue(to);
  const spring = useSpring(value, { duration: duration * 1000, bounce: 0 });
  const [display, setDisplay] = useState(to.toString());

  useEffect(() => {
    if (!inView) return;
    // Snap to zero without painting, then spring up to the target.
    value.jump(0);
    value.set(to);
  }, [inView, to, value]);

  useEffect(() => {
    const unsub = spring.on("change", (v) => setDisplay(Math.round(v).toString()));
    return () => unsub();
  }, [spring]);

  return (
    <span ref={ref} className={className}>
      {display}
      {suffix}
    </span>
  );
}

/**
 * Confidence gauge: an animated arc from the framing score with
 * a spring-animated needle position and confidence-scaled opacity.
 */
export function ConfidenceGauge({ confidence }: { confidence: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });

  return (
    <div ref={ref} className="flex items-center gap-2 text-sm">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--background)]">
        <motion.div
          className="h-full rounded-full bg-[var(--accent)]"
          initial={{ width: "0%" }}
          animate={inView ? { width: `${confidence}%` } : {}}
          transition={{ type: "spring", stiffness: 90, damping: 20 }}
        />
      </div>
      <span className="tabular-nums text-[var(--muted)]">{confidence}%</span>
    </div>
  );
}

export { animate };
