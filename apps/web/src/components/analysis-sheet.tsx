"use client";

import * as React from "react";
import { useState } from "react";
import { motion } from "framer-motion";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  TriangleAlert,
  X,
  Scale,
  MessageSquareText,
  ShieldCheck,
  Layers,
  BookOpen,
  Share2,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
} from "lucide-react";
import type { Analysis } from "@news/core";
import { BRAND_NAME } from "@/lib/brand";
import {
  computeArticleReliabilityScore,
  differenceStatement,
  framingLabel,
  LOW_CONFIDENCE_THRESHOLD,
} from "@news/core";
import type { ExtendedAnalysis } from "@/lib/mock-data";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
} from "@/components/ui/sheet";
import { ConfidenceGauge } from "@/components/count-up";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Baseline = { outletName: string; baselineScore: number | null };

const QUALITY_ICON = {
  pass: Check,
  caution: TriangleAlert,
  fail: X,
} as const;

const QUALITY_COLOR = {
  pass: "text-[var(--success)]",
  caution: "text-[var(--warning)]",
  fail: "text-[var(--danger)]",
} as const;

const PANEL_ICONS = {
  framing: Scale,
  language: MessageSquareText,
  quality: ShieldCheck,
  comparison: Layers,
  reader: BookOpen,
} as const;

/** Framing axis with spring-animated marker, baseline pin, and confidence gradient. */
function FramingAxis({
  score,
  baselineScore,
  confidence,
}: {
  score: number;
  baselineScore: number | null;
  confidence: number;
}) {
  const pctArticle = ((score + 100) / 2).toFixed(1);
  const pctBaseline = baselineScore === null ? null : ((baselineScore + 100) / 2).toFixed(1);
  const lowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <div className="space-y-2">
      <div
        className="relative h-2 w-full rounded-full bg-[var(--background)]"
        role="img"
        aria-label={`Political framing: ${framingLabel(score)}, ${confidence}% confidence`}
      >
        {/* Baseline marker pin */}
        {baselineScore !== null && pctBaseline !== null && (
          <div
            className="absolute top-1/2 z-0 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-[var(--card-border)]"
            style={{ left: `${pctBaseline}%` }}
            title={`Outlet baseline: ${framingLabel(baselineScore)}`}
          />
        )}

        {/* Article position bubble */}
        <motion.span
          className="absolute top-1/2 z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--card)] bg-[var(--foreground)] shadow-lg"
          initial={{ left: "50%", opacity: 0, scale: 0.5 }}
          animate={{
            left: `${pctArticle}%`,
            opacity: 0.45 + (confidence / 100) * 0.55,
            scale: 1,
          }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
        />
      </div>

      <div className="flex justify-between text-[10px] font-medium uppercase tracking-widest text-[var(--muted)]">
        <span>Left (-100)</span>
        <span>Center (0)</span>
        <span>Right (+100)</span>
      </div>

      {lowConfidence && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--warning)]">
          <TriangleAlert className="size-3.5" aria-hidden />
          Low confidence — insufficient signal for a firm position.
        </p>
      )}
    </div>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: keyof typeof PANEL_ICONS;
  children: React.ReactNode;
}) {
  const Icon = PANEL_ICONS[icon];
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="ledger-sheet rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 shadow-xs"
    >
      <h3 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-deep)]">
        <Icon className="size-3.5 text-[var(--accent)]" aria-hidden />
        {title}
      </h3>
      <div className="mt-3.5">{children}</div>
    </motion.section>
  );
}

export function AnalysisSheet({
  articleTitle,
  baseline,
  analysis,
  open,
  onOpenChange,
}: {
  articleTitle: string;
  baseline: Baseline;
  analysis: (Analysis | ExtendedAnalysis) | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [activeTab, setActiveTab] = useState<"all" | "framing" | "language" | "quality" | "comparison" | "reader">("all");
  const [feedbackGiven, setFeedbackGiven] = useState<"helpful" | "unhelpful" | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  if (!analysis) return null;
  const extAnalysis = analysis as ExtendedAnalysis;
  const lowConfidence = analysis.framingConfidence < LOW_CONFIDENCE_THRESHOLD;

  const handleCopyCitation = async () => {
    const text = `Bias Analysis: "${articleTitle}" (${baseline.outletName})\nFraming: ${framingLabel(analysis.framingScore)} (${analysis.framingConfidence}% confidence)\nSource Quality: ${analysis.qualityChecklist.grade.toUpperCase()}\nAnalyzed via ${BRAND_NAME}.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
    setTimeout(() => { setCopied(false); setCopyError(false); }, 2500);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right">
        <SheetHeader className="border-b border-[var(--card-border)] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
              Multi-Dimensional Analysis
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyCitation}
                className="h-7 gap-1 rounded-md border-[var(--card-border)] px-2 font-mono text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                {copied ? <Check className="size-3 text-[var(--success)]" /> : <Share2 className="size-3" />}
                <span aria-live="polite">{copied ? "Copied" : copyError ? "Copy unavailable" : "Share"}</span>
              </Button>
            </div>
          </div>

          <Dialog.Title className="mt-2 break-words pr-6 font-serif text-xl font-bold leading-snug text-[var(--foreground)]">
            {articleTitle}
          </Dialog.Title>
          <Dialog.Description className="sr-only">Compare political framing, language, source quality and other reporting.</Dialog.Description>

          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 break-words font-mono text-xs text-[var(--muted)]">
            <span className="max-w-full font-semibold text-[var(--accent-deep)]">{baseline.outletName}</span>
            <span>·</span>
            <span>MODEL: {analysis.modelId}</span>
            <span>·</span>
            <span>PROMPT: {analysis.promptVersion}</span>
          </div>

          {/* Quick Filter Tabs */}
          <div className="mt-3.5 flex items-center gap-1 overflow-x-auto text-xs">
            <button
              aria-pressed={activeTab === "all"} onClick={() => setActiveTab("all")}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                activeTab === "all" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              All Panels
            </button>
            <button
              aria-pressed={activeTab === "framing"} onClick={() => setActiveTab("framing")}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                activeTab === "framing" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              Framing
            </button>
            <button
              aria-pressed={activeTab === "language"} onClick={() => setActiveTab("language")}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                activeTab === "language" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              Language
            </button>
            <button
              aria-pressed={activeTab === "quality"} onClick={() => setActiveTab("quality")}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                activeTab === "quality" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              Quality
            </button>
            <button
              aria-pressed={activeTab === "comparison"} onClick={() => setActiveTab("comparison")}
              className={cn(
                "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                activeTab === "comparison" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
              )}
            >
              Peer Comparison
            </button>
            {extAnalysis.readerContent && (
              <button
                aria-pressed={activeTab === "reader"} onClick={() => setActiveTab("reader")}
                className={cn(
                  "min-h-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-all whitespace-nowrap",
                  activeTab === "reader" ? "bg-[var(--accent-deep)] text-white shadow-xs" : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]",
                )}
              >
                Reader Mode
              </button>
            )}
          </div>
        </SheetHeader>

        <SheetBody>
          {/* Panel 1: Political Framing */}
          {(activeTab === "all" || activeTab === "framing") && (
            <Panel title="Panel 1: Political Framing" icon="framing">
              <FramingAxis
                score={analysis.framingScore}
                baselineScore={baseline.baselineScore}
                confidence={analysis.framingConfidence}
              />

              {!lowConfidence && (
                <div className="mt-3 flex items-center justify-between gap-4">
                  <span className="font-semibold text-sm">{framingLabel(analysis.framingScore)}</span>
                  <ConfidenceGauge confidence={analysis.framingConfidence} />
                </div>
              )}

              <dl className="mt-4 space-y-2 border-t border-[var(--card-border)] pt-4 text-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="shrink-0 text-[var(--muted)]">Publication baseline prior</dt>
                    <dd className="font-medium">
                      {baseline.baselineScore === null
                        ? "Not calibrated"
                        : `${framingLabel(baseline.baselineScore)} (${baseline.baselineScore > 0 ? `+${baseline.baselineScore}` : baseline.baselineScore})`}
                    </dd>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="shrink-0 text-[var(--muted)]">This article specific lean</dt>
                  <dd className="font-medium">{framingLabel(analysis.framingScore)} ({analysis.framingScore > 0 ? `+${analysis.framingScore}` : analysis.framingScore})</dd>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <dt className="shrink-0 text-[var(--muted)]">Baseline difference</dt>
                  <dd className="sm:text-right text-xs font-medium leading-snug text-[var(--success)]">
                    {baseline.baselineScore === null
                      ? "No calibrated outlet baseline is available."
                      : differenceStatement(
                          analysis.framingScore,
                          baseline.baselineScore,
                          baseline.outletName,
                        )}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-[var(--card-border)] pt-3 text-xs leading-relaxed text-[var(--foreground)]/85">
                <p className="font-medium text-[var(--muted)] uppercase tracking-wider text-[10px] mb-1">
                  Framing Rationale
                </p>
                <p>{analysis.framingProse}</p>
              </div>
            </Panel>
          )}

          {/* Panel 2: Language & Tone */}
          {(activeTab === "all" || activeTab === "language") && (
            <Panel title={`Panel 2: Language & Tone · ${analysis.languageFindings.overallLabel}`} icon="language">
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--accent)] font-bold">·</span>
                  <div>
                    <span className="font-medium capitalize text-[var(--foreground)]">
                      {analysis.languageFindings.emotionalLanguage.level} emotional language load
                    </span>
                    {analysis.languageFindings.emotionalLanguage.examples && analysis.languageFindings.emotionalLanguage.examples.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {analysis.languageFindings.emotionalLanguage.examples.map((ex, i) => (
                          <span key={i} className="rounded bg-[var(--background)] px-2 py-0.5 text-xs italic text-[var(--muted)]">
                            &ldquo;{ex}&rdquo;
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--accent)] font-bold">·</span>
                  <div>
                    <span className="text-[var(--foreground)]">{analysis.languageFindings.attributionStyle}</span>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--accent)] font-bold">·</span>
                  <div>
                    {analysis.languageFindings.loadedTerminology.length === 0 ? (
                      <span className="text-[var(--muted)]">No significant loaded terminology detected</span>
                    ) : (
                      <div className="space-y-2">
                        <span className="font-medium text-[var(--warning)]">Detected Loaded Terminology:</span>
                        {analysis.languageFindings.loadedTerminology.map((t, idx) => (
                          <div key={idx} className="rounded-xl border border-[#ead9bf] bg-[#fbf3e6] p-2.5 text-xs">
                            <div className="font-semibold text-[var(--warning)]">&ldquo;{t.phrase}&rdquo;</div>
                            <p className="mt-1 text-[var(--foreground)]/80">{t.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              </ul>
            </Panel>
          )}

          {/* Panel 3: Source Quality Checklist */}
          {(activeTab === "all" || activeTab === "quality") && (
            <Panel title="Panel 3: Source Quality & Verification" icon="quality">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <Badge
                  variant={
                    analysis.qualityChecklist.grade === "high"
                      ? "success"
                      : analysis.qualityChecklist.grade === "medium"
                        ? "warning"
                        : "danger"
                  }
                >
                  {analysis.qualityChecklist.grade.toUpperCase()} SOURCE QUALITY
                </Badge>
                {(() => {
                  const reliability =
                    extAnalysis.reliabilityScore ??
                    computeArticleReliabilityScore({
                      checklist: analysis.qualityChecklist,
                      languageFindings: analysis.languageFindings,
                    });
                  return (
                    <span className="text-xs font-mono text-[var(--muted)]">
                      Reliability Score: <span className="font-bold text-[var(--foreground)]">{reliability}/100</span>
                    </span>
                  );
                })()}
              </div>

              <ul className="space-y-2 text-sm">
                {analysis.qualityChecklist.items.map((item) => {
                  const Icon = QUALITY_ICON[item.status];
                  return (
                    <li key={item.id} className="flex items-start gap-2.5 rounded-lg bg-white/[0.01] p-2">
                      <Icon
                        className={cn("mt-0.5 size-4 shrink-0", QUALITY_COLOR[item.status])}
                        aria-hidden
                      />
                      <span className="leading-snug">{item.text}</span>
                    </li>
                  );
                })}
              </ul>

              {extAnalysis.keyQuotes && extAnalysis.keyQuotes.length > 0 && (
                <div className="mt-4 border-t border-[var(--card-border)] pt-3">
                  <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
                    Key Quoted Attributions
                  </h4>
                  <div className="space-y-2">
                    {extAnalysis.keyQuotes.map((q, idx) => (
                      <div key={idx} className="rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-3 text-xs">
                        <blockquote className="italic text-[var(--foreground)] leading-snug">
                          &ldquo;{q.text}&rdquo;
                        </blockquote>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--accent)]">
                          <span>— {q.source}</span>
                          <span className="text-[var(--muted)]">{q.context}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          )}

          {/* Panel 4: Peer Comparison */}
          {(activeTab === "all" || activeTab === "comparison") && analysis.comparisonProse && (
            <Panel title="Panel 4: Compared With Other Reporting" icon="comparison">
              <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
                {analysis.comparisonProse}
              </p>

              {extAnalysis.omissions && extAnalysis.omissions.length > 0 && (
                <div className="mt-4 rounded-xl border border-[var(--card-border)] bg-[var(--background)] p-3 text-xs">
                  <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--warning)]">
                    Noteworthy Narrative Divergences / Omissions
                  </h4>
                  <ul className="space-y-1 text-[var(--foreground)]/80">
                    {extAnalysis.omissions.map((om, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-[var(--warning)]">·</span>
                        <span>{om}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          )}

          {/* Reader View Mode */}
          {activeTab === "reader" && extAnalysis.readerContent && (
            <Panel title="Article Reader View" icon="reader">
              <div className="space-y-3 whitespace-pre-line text-sm leading-relaxed text-[var(--foreground)]/90 font-serif">
                {extAnalysis.readerContent}
              </div>
            </Panel>
          )}

          {/* User Feedback Loop Calibration */}
          <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--background)] p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[var(--muted)]">Was this analysis helpful to you?</span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant={feedbackGiven === "helpful" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFeedbackGiven("helpful")}
                  className="h-7 px-2.5 text-xs gap-1"
                >
                  <ThumbsUp className="size-3" />
                  <span>Helpful</span>
                </Button>
                <Button
                  variant={feedbackGiven === "unhelpful" ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => setFeedbackGiven("unhelpful")}
                  className="h-7 px-2.5 text-xs gap-1"
                >
                  <ThumbsDown className="size-3" />
                  <span>Not helpful</span>
                </Button>
              </div>
            </div>
            {feedbackGiven && (
              <p className="mt-2 flex items-center gap-1 text-[11px] text-[var(--success)]">
                <CheckCircle2 className="size-3" /> Your selection is noted for this view only. It is not sent or used to change ratings.
              </p>
            )}
          </div>

          <p className="pt-1 text-[11px] leading-relaxed text-[var(--muted)]">
            Automated analysis of framing, tone, and sourcing—not a verdict on absolute truth. Confidence, publication baselines, and evidence are shown transparently so you can judge for yourself.
          </p>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
