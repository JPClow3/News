"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, Calendar, Check, Clock, Info, Share2 } from "lucide-react";
import type { MockArticle, RichTopic } from "@/lib/mock-data";
import { AudioBriefingPlayer } from "./audio-briefing";
import { ChangeSummary } from "./change-summary";
import { Button } from "./ui/button";

function briefingTitle(topic: RichTopic, historyIndex: number) {
  if (topic.provenance.briefingStatus === "evidence") {
    return "The latest reports, linked for quick review.";
  }
  if (topic.provenance.briefingStatus === "pending") {
    return "A briefing will appear after the first analysis run.";
  }
  if (topic.slug === "russia-ukraine-war") {
    return historyIndex === 0
      ? "A tense night, with air defence holding."
      : "The picture is moving, but no breakthrough is confirmed.";
  }

  const firstTakeaway = topic.keyTakeaways?.[0];
  if (firstTakeaway && firstTakeaway.length <= 92) return firstTakeaway;
  return "The latest developments, put in context.";
}

function briefingExcerpt(situation: string) {
  const maskedLinks = situation.replace(/\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)/g, (link) => " ".repeat(link.length));
  const sentences = [...maskedLinks.matchAll(/[^.!?]+[.!?]+/g)].slice(0, 2);
  const lastSentence = sentences.at(-1);
  if (!lastSentence || lastSentence.index === undefined) return situation;
  return situation.slice(0, lastSentence.index + lastSentence[0].length).trim();
}

function renderBriefingExcerpt(situation: string): ReactNode {
  const excerpt = briefingExcerpt(situation);
  const parts: ReactNode[] = [];
  const linkPattern = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  let linkIndex = 0;
  while ((match = linkPattern.exec(excerpt)) !== null) {
    if (match.index > cursor) parts.push(excerpt.slice(cursor, match.index));
    parts.push(
      <a
        key={`briefing-citation-${linkIndex}`}
        href={match[2]}
        target="_blank"
        rel="noreferrer noopener"
        className="font-medium text-[var(--accent-deep)] underline decoration-[var(--accent)]/45 underline-offset-2 hover:text-[var(--foreground)]"
      >
        {match[1]}
      </a>,
    );
    cursor = match.index + match[0].length;
    linkIndex += 1;
  }
  if (cursor < excerpt.length) parts.push(excerpt.slice(cursor));
  return parts.length > 0 ? parts : excerpt;
}

export function SituationBriefing({
  topic,
  articles = [],
  autoPlayAudio = false,
}: {
  topic: RichTopic;
  articles?: MockArticle[];
  autoPlayAudio?: boolean;
}) {
  const [selectedHistoryIndex, setSelectedHistoryIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [showWhy, setShowWhy] = useState(false);

  const activeBriefing = topic.historical?.[selectedHistoryIndex] || {
    date: "Today",
    situationMd: topic.situationMd,
    keyTakeaways: topic.keyTakeaways,
    deltasCount: topic.deltas.length,
    eventsCount: topic.events.length,
  };

  const handleCopySummary = async () => {
    const textToCopy = `# ${topic.displayName} — Situation Briefing (${activeBriefing.date})\n\n${activeBriefing.situationMd}\n\nKey Takeaways:\n${(
      activeBriefing.keyTakeaways || []
    )
      .map((takeaway) => `- ${takeaway}`)
      .join("\n")}\n\nProvenance: ${topic.provenance.articlesAnalyzed} articles analyzed via ${topic.provenance.model}`;

    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(textToCopy);
      setCopyError(false);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
    window.setTimeout(() => {
      setCopied(false);
      setCopyError(false);
    }, 2000);
  };

  return (
    <div className="space-y-4">
      {topic.historical && topic.historical.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-1 text-xs">
            <span className="flex items-center gap-1.5 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <Calendar className="size-3 text-[var(--accent)]" aria-hidden />
              Archive
            </span>
            {topic.historical.map((history, index) => (
              <button
                key={history.date}
                type="button"
                onClick={() => setSelectedHistoryIndex(index)}
                aria-pressed={selectedHistoryIndex === index}
                className={`min-h-10 shrink-0 rounded-md px-2.5 py-1 text-xs transition-all ${
                  selectedHistoryIndex === index
                    ? "bg-[var(--accent-deep)] text-white font-semibold shadow-xs"
                    : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                }`}
              >
                {history.date}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopySummary}
            className="h-8 gap-1.5 rounded-lg border-[var(--card-border)] text-xs text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--foreground)]"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-[var(--success)]" />
                <span className="text-[var(--success)] font-medium">Copied</span>
              </>
            ) : copyError ? (
              <>
                <AlertCircle className="size-3.5 text-[var(--danger)]" />
                <span className="text-[var(--danger)] font-medium">Copy unavailable</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5" />
                <span className="font-medium">Share summary</span>
              </>
            )}
          </Button>
        </div>
      )}

      <div className="ledger-sheet relative overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow)] sm:p-8">
        {/* Ledger Section Folio Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--card-border)]/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-[var(--accent)]" aria-hidden />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
              Today&apos;s situation
            </h2>
            {selectedHistoryIndex > 0 && (
              <span className="ledger-stamp border border-[var(--card-border)] bg-[var(--background)] text-[var(--muted)]">
                {activeBriefing.date}
              </span>
            )}
          </div>
          <span className="flex items-center gap-1.5 font-mono text-xs text-[var(--muted)]">
            <Clock className="size-3 text-[var(--accent)]" aria-hidden />
            Updated {topic.provenance.lastUpdated}
          </span>
        </div>

        {/* Lead Editorial & Telemetry Marginalia Grid */}
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_220px] xl:gap-6">
          <div className="min-w-0">
            <h3 className="max-w-3xl font-serif text-2xl font-bold leading-snug tracking-[-0.03em] text-[var(--foreground)] sm:text-[2.1rem]">
              {briefingTitle(topic, selectedHistoryIndex)}
            </h3>
            <div className="mt-4 max-w-3xl text-sm leading-[1.8] text-[var(--foreground)]/90">
              {renderBriefingExcerpt(activeBriefing.situationMd)}
            </div>
          </div>

          {/* Telemetry Marginalia Sidebar */}
          <div className="flex flex-col justify-between rounded-lg border border-[var(--card-border)] bg-[var(--background)]/70 p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                  EVIDENCE SIGNAL
                </span>
                <Info className="size-3 text-[var(--accent)]" aria-hidden />
              </div>

              <div className="mt-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#ead9bf] bg-[var(--surface-warning)] px-2 py-1 font-mono text-[11px] font-bold text-[var(--warning)] uppercase">
                  {topic.provenance.confidenceLabel ?? "Confidence: moderate"}
                </span>
              </div>

              <p className="mt-3 font-mono text-[11px] leading-relaxed text-[var(--muted)]">
                Synthesized from <span className="font-semibold text-[var(--foreground)]">{topic.provenance.reportsAvailable ?? topic.provenance.articlesAnalyzed} reports</span> across <span className="font-semibold text-[var(--foreground)]">{topic.provenance.outletsScanned} outlets</span>.
              </p>
            </div>

            <div className="mt-4 border-t border-[var(--card-border)] pt-3 font-mono text-[10px] text-[var(--muted)]">
              <span>MODEL: {topic.provenance.model}</span>
            </div>
          </div>
        </div>

        {/* Evidence Link Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--card-border)] pt-4 text-xs">
          <button
            type="button"
            onClick={() => setShowWhy((visible) => !visible)}
            aria-expanded={showWhy}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/40 underline-offset-4 transition-colors hover:text-[var(--foreground)]"
          >
            <span>Why this changed</span>
            <Info className="size-3" aria-hidden />
          </button>
          <a
            href="#article-reports"
            className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/40 underline-offset-4 transition-colors hover:text-[var(--foreground)]"
          >
            See supporting reports
          </a>
        </div>

        {showWhy && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-[#c7e3e8] bg-[var(--accent-soft)] p-4 text-xs leading-relaxed text-[var(--accent-deep)]"
          >
            <span className="font-mono font-bold uppercase tracking-wider block mb-1">
              EDITORIAL PROVENANCE &amp; REASONING:
            </span>
            Compare the changes below with their supporting reports. Confidence reflects the available analysis; it is not a guarantee that every claim is correct. Where analysis is pending, open the original reporting for context.
          </div>
        )}

        {/* Change Summary (Ledger Delta Registry) */}
        <div className="mt-6">
          <ChangeSummary deltas={topic.deltas} articles={articles} />
        </div>
      </div>

      {topic.audioBriefing && (
        <AudioBriefingPlayer
          durationSeconds={topic.audioBriefing.durationSeconds}
          transcript={topic.audioBriefing.transcript}
          audioUrl={topic.audioBriefing.audioUrl}
          topicName={topic.displayName}
          autoPlay={autoPlayAudio}
        />
      )}
    </div>
  );
}
