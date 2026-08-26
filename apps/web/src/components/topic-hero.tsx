"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Check,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
} from "lucide-react";
import { useUserStore } from "@/lib/user-store";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

/** Pulsing live indicator + relative timestamp + manual refresh trigger. */
export function LiveIndicator({
  updatedAt,
  className,
  onRefresh,
}: {
  updatedAt: string;
  className?: string;
  onRefresh?: () => void;
}) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshClick = () => {
    setIsRefreshing(true);
    onRefresh?.();
    setTimeout(() => setIsRefreshing(false), 1200);
  };

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 text-xs text-[var(--muted)]",
        className,
      )}
    >
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
      </span>
      <Activity className="size-3.5" aria-hidden />
      <span>Updated {updatedAt}</span>
      {onRefresh && (
        <button
          type="button"
          onClick={handleRefreshClick}
          aria-label="Refresh intelligence model"
          className="rounded p-1 text-[var(--muted)] hover:bg-white/5 hover:text-white transition-colors ml-1"
          title="Refresh intelligence model"
        >
          <RefreshCw className={cn("size-3", isRefreshing && "animate-spin text-[var(--accent)]")} />
        </button>
      )}
    </div>
  );
}

export function TopicHero({
  title,
  icon,
  slug = "russia-ukraine-war",
  category = "Topic intelligence",
  description,
}: {
  title: string;
  icon: string;
  slug?: string;
  category?: string;
  description?: string;
}) {
  const { isFollowing, toggleFollow } = useUserStore();
  const following = isFollowing(slug);
  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--card-border)] bg-gradient-to-b from-white/[0.05] via-white/[0.02] to-transparent p-6 sm:p-10 shadow-2xl">
      {/* Background Aurora Blobs */}
      <div
        className="aurora-blob -top-24 right-0 size-72"
        style={{ background: "var(--accent)" }}
      />
      <div
        className="aurora-blob -bottom-32 left-10 size-64"
        style={{ background: "var(--right-color)", animationDelay: "-9s" }}
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent)]">
              {category}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
              <Sparkles className="size-2.5" /> Live Evolving Model
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
            <span aria-hidden className="mr-3">{icon}</span>
            <span className="text-gradient">{title}</span>
          </h1>

          {description && (
            <p className="mt-2 text-xs sm:text-sm text-[var(--muted)] max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {/* Action Controls: Follow / Unfollow & Share */}
        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
          <Button
            variant={following ? "secondary" : "default"}
            size="sm"
            onClick={() => toggleFollow(slug)}
            className="h-9 gap-1.5 px-4 font-medium transition-all"
          >
            {following ? (
              <>
                <Check className="size-4 text-emerald-400" />
                <span>Following</span>
              </>
            ) : (
              <>
                <Plus className="size-4" />
                <span>Follow Topic</span>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 gap-1.5 px-3 text-xs text-[var(--muted)] hover:text-white"
            title="Share topic link"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-emerald-400" />
                <span className="text-emerald-400">Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5" />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
