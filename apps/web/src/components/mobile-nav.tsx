"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Newspaper,
  Heart,
  Compass,
  Scale,
  Search,
} from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { cn } from "@/lib/utils";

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
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--card-border)] bg-[var(--card)]/90 backdrop-blur-lg px-2 py-1.5 sm:hidden"
      aria-label="Mobile Navigation"
    >
      <div className="flex items-center justify-around">
        {/* Home / Topics */}
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center gap-0.5 py-1 px-3 text-[10px] font-medium transition-colors",
            pathname === "/" || pathname.startsWith("/topic")
              ? "text-[var(--accent)]"
              : "text-[var(--muted)] hover:text-white",
          )}
        >
          <Newspaper className="size-4" />
          <span>Intelligence</span>
        </Link>

        {/* Search */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex flex-col items-center gap-0.5 py-1 px-3 text-[10px] font-medium text-[var(--muted)] hover:text-white transition-colors"
        >
          <Search className="size-4" />
          <span>Search</span>
        </button>

        {/* Explore */}
        <button
          type="button"
          onClick={onOpenExplore}
          className="flex flex-col items-center gap-0.5 py-1 px-3 text-[10px] font-medium text-[var(--muted)] hover:text-white transition-colors"
        >
          <Compass className="size-4" />
          <span>Explore</span>
        </button>

        {/* Media Bias Map */}
        <Link
          href="/outlets"
          className={cn(
            "flex flex-col items-center gap-0.5 py-1 px-3 text-[10px] font-medium transition-colors",
            pathname === "/outlets" ? "text-[var(--accent)]" : "text-[var(--muted)] hover:text-white",
          )}
        >
          <Scale className="size-4" />
          <span>Bias Map</span>
        </Link>

        {/* Following */}
        <button
          type="button"
          onClick={onOpenFollowing}
          className="relative flex flex-col items-center gap-0.5 py-1 px-3 text-[10px] font-medium text-[var(--muted)] hover:text-white transition-colors"
        >
          <Heart className="size-4" />
          <span>Following</span>
          {followedSlugs.length > 0 && (
            <span className="absolute top-1 right-2 size-2 rounded-full bg-[var(--accent)]" />
          )}
        </button>
      </div>
    </nav>
  );
}
