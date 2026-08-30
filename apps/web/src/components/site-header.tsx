"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Compass,
  Heart,
  Scale,
  Search,
  Settings,
} from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";
import { CommandMenu } from "./command-menu";
import { FollowingModal } from "./following-modal";
import { ExploreModal } from "./explore-modal";
import { SavedArticlesModal } from "./saved-articles-modal";
import { SettingsDialog } from "./settings-dialog";
import { MobileNav } from "./mobile-nav";
import { PwaInstallPrompt } from "./pwa-install-prompt";
import { BrandLockup, BrandMark } from "./brand-lockup";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const { followedSlugs, savedArticleIds } = useUserStore();

  const [commandOpen, setCommandOpen] = useState(false);
  const [followingOpen, setFollowingOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <header className="glass sticky top-0 z-40">
        <div className="mx-auto grid h-16 max-w-[1400px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 sm:px-6">
          {/* Logo */}
          <Link
              href="/"
              className="group flex shrink-0 items-center gap-2 rounded-md py-1 pr-1 font-bold tracking-tight text-base sm:text-lg"
              aria-label="Signal Ledger home"
            >
              <span className="transition-transform group-hover:scale-[1.03] sm:hidden"><BrandMark className="size-8" /></span>
              <span className="hidden transition-transform group-hover:scale-[1.03] sm:inline-flex md:hidden"><BrandMark className="size-8" /></span>
              <span className="hidden transition-transform group-hover:scale-[1.03] md:inline-flex"><BrandLockup /></span>
          </Link>

          {/* Center Search Bar Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="mx-auto flex h-9 min-w-0 w-full max-w-[300px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--card)] px-3 text-xs text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--foreground)]"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="flex-1 truncate text-left">Search the ledger…</span>
            <kbd className="hidden items-center gap-0.5 rounded border border-[var(--card-border)] bg-[var(--background)] px-1.5 py-0.2 font-mono text-[10px] lg:inline-flex">
              ⌘K
            </kbd>
          </button>

          {/* Nav Actions */}
          <nav className="flex shrink-0 items-center gap-1 text-sm">
            {/* Explore topics */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExploreOpen(true)}
              aria-label="Explore"
              className="hidden gap-1.5 px-2 text-xs text-[var(--muted)] hover:text-[var(--foreground)] sm:inline-flex"
              title="Explore topics"
            >
              <Compass className="size-3.5" />
              <span className="hidden lg:inline">Explore</span>
            </Button>

            {/* Media Bias Map */}
            <Link
              href="/outlets"
              aria-label="Bias Map"
              className={cn(
                "hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors sm:inline-flex lg:px-3",
                pathname === "/outlets"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                  : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              <Scale className="size-3.5" />
              <span className="hidden lg:inline">Bias Map</span>
            </Link>

            {/* Following Pill */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFollowingOpen(true)}
              aria-label="Following"
              className="hidden gap-1.5 px-2 text-xs sm:inline-flex lg:px-3"
              title="Following topics"
            >
              <Heart className="size-3.5 fill-[#f4deda] text-[var(--right-color)]" />
              <span className="hidden lg:inline">Following</span>
              <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.2 text-[10px] font-bold text-[var(--accent)] tabular-nums">
                {followedSlugs.length}
              </span>
            </Button>

            {/* Saved Articles */}
            {savedArticleIds.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSavedOpen(true)}
                aria-label="Saved articles"
                className="hidden h-8 p-2 text-[var(--muted)] hover:text-[var(--foreground)] sm:inline-flex"
                title="Saved articles"
              >
                <Bookmark className="size-4 fill-[#e2f0e5] text-[var(--success)]" />
              </Button>
            )}

            {/* Settings */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              className="h-8 p-2 text-[var(--muted)] hover:text-[var(--foreground)]"
              title="Preferences & Settings"
            >
              <Settings className="size-4" />
            </Button>
          </nav>
        </div>
      </header>

      {/* Global Modals & Dialogs */}
      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSaved={() => setSavedOpen(true)}
        onOpenExplore={() => setExploreOpen(true)}
      />

      <FollowingModal
        open={followingOpen}
        onOpenChange={setFollowingOpen}
        onOpenExplore={() => setExploreOpen(true)}
      />

      <ExploreModal
        open={exploreOpen}
        onOpenChange={setExploreOpen}
      />

      <SavedArticlesModal
        open={savedOpen}
        onOpenChange={setSavedOpen}
      />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />

      <MobileNav
        onOpenSearch={() => setCommandOpen(true)}
        onOpenFollowing={() => setFollowingOpen(true)}
        onOpenExplore={() => setExploreOpen(true)}
        onOpenSaved={() => setSavedOpen(true)}
      />

      <PwaInstallPrompt />
    </>
  );
}
