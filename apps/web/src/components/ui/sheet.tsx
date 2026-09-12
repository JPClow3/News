"use client";

import * as React from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;

function SheetOverlay({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      className={cn(
        "fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out",
        className,
      )}
      {...props}
    />
  );
}

function SheetContent({
  className,
  children,
  side = "right",
  ...props
}: React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> & {
  side?: "right" | "bottom";
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetOverlay />
      <SheetPrimitive.Content
        className={cn(
        "fixed z-50 flex flex-col gap-4 border-[var(--card-border)] bg-[var(--card)] shadow-2xl focus:outline-none",
          side === "right" &&
            "inset-y-0 right-0 h-full w-[min(94vw,520px)] border-l border-[var(--card-border)]",
          side === "bottom" &&
            "inset-x-0 bottom-0 max-h-[88vh] rounded-t-2xl border-t border-[var(--card-border)]",
          "data-[state=open]:duration-300 data-[state=closed]:duration-200",
          className,
        )}
        style={
          side === "right"
            ? {
                animation: "sheet-slide-in 320ms cubic-bezier(0.22,1,0.36,1)",
              }
            : undefined
        }
        {...props}
      >
        {children}
        <SheetPrimitive.Close
          className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
          aria-label="Close"
        >
          <X className="size-4" />
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex max-h-[48dvh] shrink-0 flex-col gap-1.5 overflow-y-auto p-5 pb-2 sm:p-6", className)} {...props} />;
}

function SheetBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-8 sm:px-6", className)}
      {...props}
    />
  );
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetBody };
