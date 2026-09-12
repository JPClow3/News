"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import {
  Activity,
  AlertCircle,
  Check,
  Plus,
  RefreshCw,
  Share2,
} from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

/** Pulsing live indicator + relative timestamp + manual refresh trigger. */
export function LiveIndicator({
  updatedAt,
  className,
  onRefresh,
  isRefreshing = false,
}: {
  updatedAt: string;
  className?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-busy={isRefreshing}
      className={cn(
        "inline-flex items-center gap-2 text-xs text-[var(--muted)]",
        className,
      )}
    >
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-40" />
        <span className="relative inline-flex size-2 rounded-full bg-[var(--success)]" />
      </span>
      <Activity className="size-3.5 text-[var(--accent)]" aria-hidden />
      <span>{isRefreshing ? "Refreshing briefing…" : `Updated ${updatedAt}`}</span>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label={isRefreshing ? "Refreshing briefing" : "Refresh briefing"}
          disabled={isRefreshing}
          // Keep a one-pixel cushion for browsers that report fractional
          // layout values around the 36px touch-target threshold.
          className="ml-1 inline-flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
          title="Refresh briefing"
        >
          <RefreshCw className={cn("size-3", isRefreshing && "animate-spin text-[var(--accent)]")} />
        </button>
      )}
    </div>
  );
}

export function TopicHero({
  title,
  slug = "russia-ukraine-war",
  category = "Topic briefing",
  description,
  imageSrc = "/news-visuals/topic-dawn-city.png",
  updatedAt = "14 minutes ago",
  dataWindow = "last 24 hours",
  briefingStatus = "generated",
  onRefresh,
  isRefreshing = false,
}: {
  title: string;
  slug?: string;
  category?: string;
  description?: string;
  imageSrc?: string;
  updatedAt?: string;
  dataWindow?: string;
  briefingStatus?: "generated" | "evidence" | "pending";
  onRefresh?: () => void;
  isRefreshing?: boolean;
}) {
  const { isFollowing, toggleFollow } = useUserStore();
  const following = isFollowing(slug);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState(false);

  const handleShare = async () => {
    if (typeof window !== "undefined") {
      try {
        if (!navigator.clipboard) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(window.location.href);
        setShareError(false);
        setCopied(true);
      } catch {
        setCopied(false);
        setShareError(true);
      }
      window.setTimeout(() => {
        setCopied(false);
        setShareError(false);
      }, 2000);
    }
  };

  return (
    <div className="ledger-sheet relative overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow)]">
      {/* Top Folio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--card-border)] bg-[var(--background)]/60 px-5 py-2 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
            {category}
          </span>
          <span className="hidden text-[var(--card-border)] sm:inline">/</span>
          <span className={cn(
            "inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
            briefingStatus === "pending" || briefingStatus === "evidence"
              ? "text-[var(--warning)]"
              : "text-[var(--success)]",
          )}>
            <span className={cn(
              "size-1.5 rounded-full",
              briefingStatus === "pending" || briefingStatus === "evidence"
                ? "bg-[var(--warning)]"
                : "bg-[var(--success)] animate-pulse",
            )} />
            {briefingStatus === "pending"
              ? "Briefing pending"
              : briefingStatus === "evidence"
                ? "Evidence digest"
                : "Live briefing"}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted)]">
          <span className="hidden md:inline">
            WINDOW: <span className="font-semibold text-[var(--foreground)]">{dataWindow}</span>
          </span>
          <span className="hidden text-[var(--card-border)] md:inline">|</span>
          <LiveIndicator updatedAt={updatedAt} onRefresh={onRefresh} isRefreshing={isRefreshing} />
        </div>
      </div>

      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
      >
        <div className="flex min-w-0 flex-col justify-between p-5 sm:p-8 lg:p-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-mono tracking-widest text-[var(--muted)] uppercase">
              <span>THE STORY SO FAR</span>
            </div>

            <h1 className="max-w-xl break-words font-serif text-[clamp(2.2rem,5vw,3.25rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--foreground)]">
              {title}
            </h1>

            {description && (
              <div className="mt-4 border-l-2 border-[var(--accent)]/50 pl-4">
                <p className="max-w-xl text-sm leading-relaxed text-[var(--foreground)]/85">
                  {description}
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs md:hidden">
              <span className="text-[var(--muted)]">
                Data window: <span className="font-medium text-[var(--foreground)]">{dataWindow}</span>
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--card-border)]/70 pt-4 sm:mt-8 sm:pt-5">
            <Button
              variant={following ? "secondary" : "default"}
              size="sm"
              onClick={() => toggleFollow(slug)}
              aria-pressed={following}
              className="min-h-10 gap-2 rounded-lg px-4 font-medium transition-all shadow-sm"
            >
              {following ? (
                <>
                  <Check className="size-4 text-[var(--success)]" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <Plus className="size-4" />
                  <span>Follow topic</span>
                </>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="min-h-10 gap-1.5 rounded-lg border-[var(--card-border)] px-3 text-xs text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--foreground)]"
              title="Share topic link"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-[var(--success)]" />
                  <span className="text-[var(--success)]">Link copied</span>
                </>
              ) : shareError ? (
                <>
                  <AlertCircle className="size-3.5 text-[var(--danger)]" />
                  <span className="text-[var(--danger)]">Copy unavailable</span>
                </>
              ) : (
                <>
                  <Share2 className="size-3.5" />
                  <span>Share</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Archival Photographic Plate Container */}
        <div className="relative flex flex-col justify-between border-t border-[var(--card-border)] bg-[var(--surface-subtle)] p-3 lg:border-l lg:border-t-0 sm:p-4">
          <div className="relative min-h-[140px] w-full flex-1 overflow-hidden rounded-lg border border-[var(--card-border)] bg-[#dfe7e7] sm:min-h-[220px] lg:min-h-[280px]">
            <Image
              src={imageSrc}
              alt="Atmospheric dawn cityscape used as editorial context for this briefing"
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 45vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-slate-950/15" aria-hidden />
            <span className="absolute bottom-3 left-3 rounded border border-white/40 bg-slate-950/60 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-sm">
              Editorial context
            </span>
          </div>
          <div className="mt-2 px-1 text-xs leading-relaxed text-[var(--muted)]">
            Illustrative image · Not a photograph of current events
          </div>
        </div>
      </motion.div>
    </div>
  );
}
