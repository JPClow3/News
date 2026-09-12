"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Heart,
  Compass,
  Scale,
  Search,
} from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-lockup";

export function MobileNav({
  onOpenSearch,
  onOpenFollowing,
  onOpenExplore,
}: {
  onOpenSearch: () => void;
  onOpenFollowing: () => void;
  onOpenExplore: () => void;
  onOpenSaved?: () => void;
}) {
  const pathname = usePathname();
  const { followedSlugs } = useUserStore();

  return (
    <nav
      className="mobile-nav-safe-area fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-strong)] bg-[var(--card)]/98 px-2 py-1.5 shadow-[0_-4px_20px_rgba(34,52,74,0.08)] backdrop-blur-md sm:hidden"
      aria-label="Mobile Navigation"
    >
      <div className="mx-auto flex max-w-md items-stretch justify-between gap-1">
        {/* Home / Topics */}
        <Link
          href="/"
          className={cn(
            "relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 font-sans text-[10px] font-semibold transition-colors",
            pathname === "/" || pathname.startsWith("/topic")
              ? "bg-[var(--accent-soft)] text-[var(--accent-deep)] shadow-xs"
              : "text-[var(--muted)] hover:text-[var(--foreground)]",
          )}
        >
          <BrandMark className="size-[17px]" />
          <span>Briefings</span>
        </Link>

        {/* Search */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 font-sans text-[10px] font-semibold text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
        >
          <Search className="size-4" />
          <span>Search</span>
        </button>

        {/* Explore */}
        <button
          type="button"
          onClick={onOpenExplore}
          className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 font-sans text-[10px] font-semibold text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
        >
          <Compass className="size-4" />
          <span>Explore</span>
        </button>

        {/* Media Bias Map */}
        <Link
          href="/outlets"
          className={cn(
            "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 font-sans text-[10px] font-semibold transition-colors",
            pathname === "/outlets"
              ? "bg-[var(--accent-soft)] text-[var(--accent-deep)] shadow-xs"
              : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
          )}
        >
          <Scale className="size-4" />
          <span>Bias Map</span>
        </Link>

        {/* Following */}
        <button
          type="button"
          onClick={onOpenFollowing}
          className="relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 font-sans text-[10px] font-semibold text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
        >
          <Heart className="size-4" />
          <span>Following</span>
          {followedSlugs.length > 0 && (
            <span className="absolute top-1.5 right-2.5 size-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--card)]" />
          )}
        </button>
      </div>
    </nav>
  );
}
