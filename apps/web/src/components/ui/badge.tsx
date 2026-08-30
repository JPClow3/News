import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#c7e3e8] bg-[var(--accent-soft)] text-[var(--accent-deep)]",
        outline: "border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--foreground)]/75",
        success: "border-[#cfe3d4] bg-[var(--surface-success)] text-[var(--success)]",
        warning: "border-[#ead9bf] bg-[var(--surface-warning)] text-[var(--warning)]",
        danger: "border-[#efd0cc] bg-[var(--surface-danger)] text-[var(--danger)]",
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
