"use client";

import * as React from "react";
import { useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Cpu,
  Layers,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { RichTopic } from "@/lib/mock-data";
import { AudioBriefingPlayer } from "./audio-briefing";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

export function SituationBriefing({ topic }: { topic: RichTopic }) {
  const [selectedHistoryIndex, setSelectedHistoryIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const activeBriefing = topic.historical?.[selectedHistoryIndex] || {
    date: "Today",
    situationMd: topic.situationMd,
    keyTakeaways: topic.keyTakeaways,
    deltasCount: topic.deltas.length,
    eventsCount: topic.events.length,
  };

  const handleCopySummary = () => {
    const textToCopy = `# ${topic.displayName} — Situation Intelligence (${activeBriefing.date})\n\n${activeBriefing.situationMd}\n\nKey Takeaways:\n${(
      activeBriefing.keyTakeaways || []
    )
      .map((t) => `- ${t}`)
      .join("\n")}\n\nProvenance: ${topic.provenance.articlesAnalyzed} articles analyzed via ${topic.provenance.model}`;

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Historical Date Timeline Selector */}
      {topic.historical && topic.historical.length > 1 && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-white/[0.02] p-1 text-xs">
            <span className="flex items-center gap-1 px-2 text-[var(--muted)] font-medium">
              <Calendar className="size-3" />
              <span>Archive:</span>
            </span>
            {topic.historical.map((hist, idx) => (
              <button
                key={hist.date}
                type="button"
                onClick={() => setSelectedHistoryIndex(idx)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                  selectedHistoryIndex === idx
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--muted)] hover:bg-white/5 hover:text-white"
                }`}
              >
                {hist.date}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopySummary}
              className="h-8 gap-1.5 text-xs text-[var(--muted)] hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="size-3.5" />
                  <span className="hidden sm:inline">Share Summary</span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Main Narrative Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--card-border)] bg-gradient-to-b from-white/[0.03] to-white/[0.01] p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-2 rounded-full bg-[var(--accent)]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Executive Situation Overview
            </h3>
            {selectedHistoryIndex > 0 && (
              <Badge variant="outline" className="text-[10px]">
                Historical: {activeBriefing.date}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <Clock className="size-3" />
            <span>Updated {topic.provenance.lastUpdated}</span>
          </div>
        </div>

        <p className="mt-4 text-base leading-relaxed text-[var(--foreground)]/90">
          {activeBriefing.situationMd}
        </p>

        {/* Key Takeaways Callouts */}
        {activeBriefing.keyTakeaways && activeBriefing.keyTakeaways.length > 0 && (
          <div className="mt-6 rounded-xl border border-white/5 bg-white/[0.02] p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent)] mb-3">
              <Sparkles className="size-3.5" /> Key Intelligence Takeaways
            </h4>
            <ul className="space-y-2 text-sm text-[var(--foreground)]/85">
              {activeBriefing.keyTakeaways.map((takeaway, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-1 flex size-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                  <span className="leading-snug">{takeaway}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Provenance & Epistemic Transparency Badge */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-4 text-xs text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1">
              <Cpu className="size-3 text-[var(--accent)]" />
              <span>{topic.provenance.model}</span>
            </span>
            <span className="flex items-center gap-1">
              <Layers className="size-3 text-purple-400" />
              <span>{topic.provenance.articlesAnalyzed} articles synthesized across {topic.provenance.outletsScanned} outlets</span>
            </span>
            <span className="flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="size-3" />
              <span>{topic.provenance.factCheckScore}% cross-verified</span>
            </span>
          </div>
        </div>
      </div>

      {/* Audio Briefing Player */}
      {topic.audioBriefing && (
        <AudioBriefingPlayer
          durationSeconds={topic.audioBriefing.durationSeconds}
          transcript={topic.audioBriefing.transcript}
          topicName={topic.displayName}
        />
      )}
    </div>
  );
}
