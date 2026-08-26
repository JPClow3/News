import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[var(--accent-soft)] text-[#93a9ff]",
        outline: "border-[var(--card-border)] text-[var(--muted)]",
        success: "border-transparent bg-emerald-400/10 text-emerald-300",
        warning: "border-transparent bg-amber-300/10 text-amber-300",
        danger: "border-transparent bg-rose-400/10 text-rose-300",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
