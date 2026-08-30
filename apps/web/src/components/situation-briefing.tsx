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
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-1 text-xs">
            <span className="flex items-center gap-1 px-2 font-medium text-[var(--muted)]">
              <Calendar className="size-3" aria-hidden />
              Archive
            </span>
            {topic.historical.map((history, index) => (
              <button
                key={history.date}
                type="button"
                onClick={() => setSelectedHistoryIndex(index)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  selectedHistoryIndex === index
                    ? "bg-[var(--accent-deep)] text-white"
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
            className="h-8 gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {copied ? (
              <>
                <Check className="size-3.5 text-[var(--success)]" />
                <span className="text-[var(--success)]">Copied</span>
              </>
            ) : copyError ? (
              <>
                <AlertCircle className="size-3.5 text-[var(--danger)]" />
                <span className="text-[var(--danger)]">Copy unavailable</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5" />
                <span>Share summary</span>
              </>
            )}
          </Button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-5 shadow-[var(--shadow)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-[var(--accent)]" aria-hidden />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
              Today&apos;s situation
            </h2>
            {selectedHistoryIndex > 0 && (
              <span className="rounded-full border border-[var(--card-border)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                {activeBriefing.date}
              </span>
            )}
          </div>
          <span className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <Clock className="size-3" aria-hidden />
            Updated {topic.provenance.lastUpdated}
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_230px] lg:gap-8">
          <div className="min-w-0">
            <h3 className="max-w-3xl font-serif text-2xl font-semibold leading-tight tracking-[-0.035em] text-[var(--foreground)] sm:text-[2rem]">
              {briefingTitle(topic, selectedHistoryIndex)}
            </h3>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--foreground)]/85">
              {renderBriefingExcerpt(activeBriefing.situationMd)}
            </p>
          </div>

          <div className="border-t border-[var(--card-border)] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <p className="inline-flex items-center gap-1.5 rounded-md border border-[#ead9bf] bg-[var(--surface-warning)] px-2.5 py-1 text-xs font-semibold text-[var(--warning)]">
              {topic.provenance.confidenceLabel ?? "Confidence: moderate"}
              <Info className="size-3" aria-hidden />
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
              Built from {topic.provenance.reportsAvailable ?? topic.provenance.articlesAnalyzed} reports across {topic.provenance.outletsScanned} outlets. The picture is still developing.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--card-border)] pt-4 text-xs">
          <button
            type="button"
            onClick={() => setShowWhy((visible) => !visible)}
            aria-expanded={showWhy}
            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/35 underline-offset-4 hover:text-[var(--foreground)]"
          >
            Why this changed
            <Info className="size-3" aria-hidden />
          </button>
          <a
            href="#article-reports"
            className="font-semibold text-[var(--accent-deep)] underline decoration-[var(--accent)]/35 underline-offset-4 hover:text-[var(--foreground)]"
          >
            See supporting reports
          </a>
        </div>

        {showWhy && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#c7e3e8] bg-[var(--accent-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--accent-deep)]"
          >
            This briefing weighs the newest event clusters and directional changes against the previous update. Confidence stays moderate while reports are still arriving and the underlying claims are being independently checked.
          </div>
        )}

        <div className="mt-6">
          <ChangeSummary deltas={topic.deltas} articles={articles} />
        </div>
      </div>

      {topic.audioBriefing && (
        <AudioBriefingPlayer
          durationSeconds={topic.audioBriefing.durationSeconds}
          transcript={topic.audioBriefing.transcript}
          topicName={topic.displayName}
          autoPlay={autoPlayAudio}
        />
      )}
    </div>
  );
}
