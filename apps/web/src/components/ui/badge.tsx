import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#c7e3e8] bg-[var(--accent-soft)] text-[var(--accent-deep)]",
        outline: "border-[var(--card-border)] bg-white/50 text-[var(--muted)]",
        success: "border-[#cfe3d4] bg-[#edf5ee] text-[var(--success)]",
        warning: "border-[#ead9bf] bg-[#fbf3e6] text-[var(--warning)]",
        danger: "border-[#efd0cc] bg-[#fbefed] text-[var(--danger)]",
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
