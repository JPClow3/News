"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";

/**
 * Staggered entrance list (ReactBits AnimatedList pattern):
 * children reveal one-by-one with spring physics when scrolled into view.
 */
export function AnimatedList({
  children,
  className,
  delay = 90,
  initialDelay = 120,
}: {
  children: React.ReactNode[];
  className?: string;
  delay?: number;
  initialDelay?: number;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (revealed >= React.Children.count(children)) {
      // Already fully revealed (e.g. re-render) — nothing to do.
      return;
    }
    const timer = setTimeout(
      () => setRevealed((n) => Math.min(n + 1, React.Children.count(children))),
      revealed === 0 ? initialDelay : delay,
    );
    return () => clearTimeout(timer);
  }, [inView, revealed, children, delay, initialDelay]);

  return (
    <ul ref={ref} className={className}>
      {React.Children.map(children, (child, i) => (
        <motion.li
          key={i}
          initial={false}
          animate={
            i < revealed
              ? { opacity: 1, y: 0, scale: 1 }
              : { opacity: 0, y: 16, scale: 0.98 }
          }
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
        >
          {child}
        </motion.li>
      ))}
    </ul>
  );
}
