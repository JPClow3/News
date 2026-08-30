"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import {
  Activity,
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
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-40" />
        <span className="relative inline-flex size-2 rounded-full bg-[var(--success)]" />
      </span>
      <Activity className="size-3.5 text-[var(--accent)]" aria-hidden />
      <span>Updated {updatedAt}</span>
      {onRefresh && (
        <button
          type="button"
          onClick={handleRefreshClick}
          aria-label="Refresh briefing"
          className="ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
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
}: {
  title: string;
  slug?: string;
  category?: string;
  description?: string;
  imageSrc?: string;
  updatedAt?: string;
  dataWindow?: string;
  briefingStatus?: "generated" | "pending";
  onRefresh?: () => void;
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
    <div className="relative overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow)]">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
      >
        <div className="flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:p-10">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="border-l-2 border-[var(--accent)] pl-2 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-deep)]">
                {category}
              </span>
              <span className={cn(
                "inline-flex items-center gap-1 text-[10px] font-medium",
                briefingStatus === "pending" ? "text-[var(--warning)]" : "text-[var(--success)]",
              )}>
                <span className={cn(
                  "size-1.5 rounded-full",
                  briefingStatus === "pending" ? "bg-[var(--warning)]" : "bg-[var(--success)]",
                )} />
                {briefingStatus === "pending" ? "Briefing pending" : "Live briefing"}
              </span>
            </div>

            <h1 className="mt-3 max-w-xl text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
              <span className="text-gradient">{title}</span>
            </h1>

            {description && (
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
                {description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
              <LiveIndicator updatedAt={updatedAt} onRefresh={onRefresh} />
              <span className="hidden h-4 w-px bg-[var(--card-border)] sm:block" aria-hidden />
              <span className="text-[var(--muted)]">
                Data window: <span className="font-medium text-[var(--foreground)]">{dataWindow}</span>
              </span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Button
              variant={following ? "secondary" : "default"}
              size="sm"
              onClick={() => toggleFollow(slug)}
              className="h-9 gap-1.5 px-4 font-medium transition-all"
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
              className="h-9 gap-1.5 px-3 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              title="Share topic link"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-[var(--success)]" />
                  <span className="text-[var(--success)]">Link copied</span>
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

        <div className="relative min-h-[220px] overflow-hidden border-t border-[var(--card-border)] bg-[#dfe7e7] lg:min-h-[300px] lg:border-l lg:border-t-0">
          <Image
            src={imageSrc}
            alt="Atmospheric dawn cityscape used as editorial context for this briefing"
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 55vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-slate-950/10" aria-hidden />
          <span className="absolute bottom-4 left-4 rounded-full border border-white/30 bg-slate-950/35 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            Editorial context
          </span>
        </div>
      </motion.div>
    </div>
  );
}
