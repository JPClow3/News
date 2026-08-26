"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Analysis } from "@news/core";
import {
  differenceStatement,
  framingLabel,
  LOW_CONFIDENCE_THRESHOLD,
} from "@news/core";

type Baseline = { outletName: string; baselineScore: number };

const QUALITY_ICON: Record<string, string> = {
  pass: "✓",
  caution: "△",
  fail: "✗",
};

const QUALITY_COLOR: Record<string, string> = {
  pass: "text-emerald-400",
  caution: "text-amber-300",
  fail: "text-rose-400",
};

function FramingMeter({
  score,
  confidence,
}: {
  score: number;
  confidence: number;
}) {
  // Map −100…+100 to 0…100% position on the axis.
  const pct = ((score + 100) / 2).toFixed(1);
  const lowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <div>
      <div
        className="relative h-1.5 w-full rounded-full bg-gradient-to-r from-[var(--left-color)] via-[var(--center-color)] to-[var(--right-color)]"
        role="img"
        aria-label={`Political framing: ${framingLabel(score)}, ${confidence}% confidence`}
      >
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--background)] bg-white shadow"
          style={{ left: `${pct}%`, opacity: 0.45 + (confidence / 100) * 0.55 }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] uppercase tracking-widest text-[var(--muted)]">
        <span>Left</span>
        <span>Right</span>
      </div>
      {lowConfidence && (
        <p className="mt-2 text-xs text-amber-300">
          Low confidence — insufficient signal for a firm position.
        </p>
      )}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--card-border)] bg-white/[0.02] p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function AnalysisDialog({
  articleTitle,
  baseline,
  analysis,
  open,
  onOpenChange,
}: {
  articleTitle: string;
  baseline: Baseline;
  analysis: Analysis | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!analysis) return null;
  const lowConfidence = analysis.framingConfidence < LOW_CONFIDENCE_THRESHOLD;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[min(92vw,680px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 focus:outline-none">
          <Dialog.Title className="text-lg font-semibold">{articleTitle}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-[var(--muted)]">
            Multi-dimensional framing analysis · model {analysis.modelId} · prompt{" "}
            {analysis.promptVersion}
          </Dialog.Description>

          <div className="mt-6 space-y-4">
            <Panel title="Political framing">
              <FramingMeter score={analysis.framingScore} confidence={analysis.framingConfidence} />
              {!lowConfidence && (
                <p className="mt-3 text-sm">
                  <span className="font-medium">{framingLabel(analysis.framingScore)}</span>
                  {" · "}
                  <span className="text-[var(--muted)]">{analysis.framingConfidence}% confidence</span>
                </p>
              )}
              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Publication baseline</dt>
                  <dd>{framingLabel(baseline.baselineScore)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">This article</dt>
                  <dd>{framingLabel(analysis.framingScore)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--muted)]">Difference</dt>
                  <dd className="text-right">
                    {differenceStatement(
                      analysis.framingScore,
                      baseline.baselineScore,
                      baseline.outletName,
                    )}
                  </dd>
                </div>
              </dl>
            </Panel>

            <Panel title="Language">
              <p className="text-sm font-medium">{analysis.languageFindings.overallLabel}</p>
              <ul className="mt-2 space-y-1 text-sm text-[var(--foreground)]/85">
                <li>· {analysis.languageFindings.emotionalLanguage.level} emotional language</li>
                <li>· {analysis.languageFindings.attributionStyle}</li>
                {analysis.languageFindings.loadedTerminology.length === 0 ? (
                  <li>· No significant loaded terminology detected</li>
                ) : (
                  analysis.languageFindings.loadedTerminology.map((t) => (
                    <li key={t.phrase}>
                      · &ldquo;{t.phrase}&rdquo; — {t.reason}
                    </li>
                  ))
                )}
              </ul>
            </Panel>

            <Panel title={`Source quality · ${analysis.qualityChecklist.grade}`}>
              <ul className="space-y-1.5 text-sm">
                {analysis.qualityChecklist.items.map((item) => (
                  <li key={item.id} className="flex gap-2.5">
                    <span className={QUALITY_COLOR[item.status]}>
                      {QUALITY_ICON[item.status]}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Framing analysis">
              <p className="text-sm leading-relaxed">{analysis.framingProse}</p>
            </Panel>

            {analysis.comparisonProse && (
              <Panel title="Compared with other reporting">
                <p className="text-sm leading-relaxed">{analysis.comparisonProse}</p>
              </Panel>
            )}

            <p className="pt-1 text-xs text-[var(--muted)]">
              Automated analysis of framing, not truth. Confidence and baselines are shown so you can judge for yourself.
            </p>
          </div>

          <Dialog.Close asChild>
            <button
              className="absolute right-4 top-4 rounded-md p-1.5 text-[var(--muted)] hover:bg-white/5"
              aria-label="Close"
            >
              ✕
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function useAnalysisDialog() {
  const [open, setOpen] = useState(false);
  return { open, setOpen };
}
