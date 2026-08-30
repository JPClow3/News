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
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="group flex items-center gap-2 rounded-lg py-1 pr-2 font-bold tracking-tight text-base sm:text-lg"
              aria-label="Signal Ledger home"
            >
              <span className="transition-transform group-hover:scale-[1.03] sm:hidden"><BrandMark className="size-8" /></span>
              <span className="hidden transition-transform group-hover:scale-[1.03] sm:inline-flex"><BrandLockup /></span>
            </Link>
          </div>

          {/* Center Search Bar Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="mx-2 flex w-full max-w-[220px] items-center gap-2 rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-3 py-1.5 text-xs text-[var(--muted)] transition-all hover:border-[#b8d7df] hover:text-[var(--foreground)] sm:max-w-[280px]"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="truncate flex-1 text-left">Search stories...</span>
            <kbd className="hidden items-center gap-0.5 rounded border border-[var(--card-border)] bg-[var(--background)] px-1.5 py-0.2 font-mono text-[10px] sm:inline-flex">
              ⌘K
            </kbd>
          </button>

          {/* Nav Actions */}
          <nav className="flex items-center gap-1.5 text-sm">
            {/* Explore topics */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExploreOpen(true)}
              className="hidden gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--foreground)] sm:inline-flex"
            >
              <Compass className="size-3.5" />
              <span>Explore</span>
            </Button>

            {/* Media Bias Map */}
            <Link
              href="/outlets"
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                pathname === "/outlets"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                  : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              <Scale className="size-3.5" />
              <span>Bias Map</span>
            </Link>

            {/* Following Pill */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFollowingOpen(true)}
              className="hidden sm:inline-flex gap-1.5 text-xs h-8"
            >
              <Heart className="size-3.5 fill-[#f4deda] text-[var(--right-color)]" />
              <span>Following</span>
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
