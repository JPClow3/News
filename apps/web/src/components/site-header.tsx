"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Compass,
  Heart,
  Newspaper,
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
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold tracking-tight text-base sm:text-lg group"
            >
              <div className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-tr from-[var(--accent)] to-purple-500 text-white shadow-md shadow-[var(--accent)]/20 transition-transform group-hover:scale-105">
                <Newspaper className="size-4" aria-hidden />
              </div>
              <span className="text-gradient">News</span>
              <span className="hidden sm:inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] uppercase tracking-wider">
                Intelligence
              </span>
            </Link>
          </div>

          {/* Center Search Bar Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex items-center gap-2 rounded-xl border border-[var(--card-border)] bg-black/40 px-3 py-1.5 text-xs text-[var(--muted)] hover:border-white/20 hover:text-white transition-all max-w-[220px] sm:max-w-[280px] w-full mx-2"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="truncate flex-1 text-left">Search intelligence...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-white/10 bg-white/5 px-1.5 py-0.2 text-[10px] font-mono">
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
              className="hidden sm:inline-flex gap-1.5 text-xs text-[var(--muted)] hover:text-white"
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
                  ? "bg-white/15 text-white"
                  : "text-[var(--muted)] hover:bg-white/5 hover:text-white",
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
              <Heart className="size-3.5 text-rose-400 fill-rose-400/30" />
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
                className="hidden sm:inline-flex h-8 p-2 text-[var(--muted)] hover:text-white"
                title="Saved articles"
              >
                <Bookmark className="size-4 text-emerald-400 fill-emerald-400/20" />
              </Button>
            )}

            {/* Settings */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              className="h-8 p-2 text-[var(--muted)] hover:text-white"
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
