"use client";

import * as React from "react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Filter,
} from "lucide-react";
import type { TopicOverview } from "@news/core";
import type { RichEvent, MockArticle } from "@/lib/mock-data";
import { CountUp } from "./count-up";
import { CoverageBar } from "./coverage-bar";
import { EventLensModal } from "./event-lens-modal";
import { Button } from "./ui/button";

export function EventsTable({
  events,
  articles = [],
  onSelectArticle,
  onFilterByEvent,
  selectedEventFilter,
}: {
  events: (TopicOverview["events"][number] | RichEvent)[];
  articles?: MockArticle[];
  onSelectArticle?: (article: MockArticle) => void;
  onFilterByEvent?: (eventId: string | null) => void;
  selectedEventFilter?: string | null;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [inspectEvent, setInspectEvent] = useState<RichEvent | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-3">
      {selectedEventFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c7e3e8] bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-deep)]">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <Filter className="size-3" /> Filtering articles by selected event
          </span>
          <button
            type="button"
            onClick={() => onFilterByEvent?.(null)}
            className="shrink-0 font-semibold underline hover:text-[var(--foreground)]"
          >
            Clear Filter
          </button>
        </div>
      )}

      <div className="ledger-sheet overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--card-border)] bg-[var(--background)]/80 px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
          <span className="min-w-0">Developments</span>
          <span className="shrink-0">Coverage Split</span>
        </div>

        <div className="divide-y divide-[var(--card-border)]">
          {events.length === 0 && <p className="p-5 text-sm leading-relaxed text-[var(--muted)]">No developments have been recorded yet. Check back when reporting is available.</p>}
          {events.map((event, i) => {
            const richEvent = event as RichEvent;
            const eventId = richEvent.id || `event-${i}`;
            const isExpanded = expandedId === eventId;
            const isFilterActive = selectedEventFilter === eventId;
            const devCode = (i + 1).toString().padStart(2, "0");

            return (
              <div key={event.title} className="transition-colors hover:bg-[var(--accent-soft)]/25">
                {/* Header Row */}
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left select-none sm:p-5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(eventId)}
                    aria-expanded={isExpanded}
                    className="col-span-2 flex min-w-0 items-start gap-3 text-left"
                  >
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--background)] font-mono text-[10px] font-bold text-[var(--accent-deep)]">
                      {devCode}
                    </span>
                    <span className="min-w-0">
                      <span className="flex min-w-0 flex-wrap items-start gap-2">
                        <span className="min-w-0 font-serif text-sm font-bold leading-snug text-[var(--foreground)]">
                          {event.title}
                        </span>
                        {isFilterActive && (
                          <span className="ledger-stamp border border-[var(--accent-deep)] bg-[var(--accent-deep)] text-white">
                            Active Filter
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex items-center gap-2 font-mono text-xs text-[var(--muted)]">
                        <span className="tabular-nums">
                          <CountUp to={event.sourceCount} /> outlets reporting
                        </span>
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(eventId)}
                      aria-label={isExpanded ? "Collapse development details" : "Expand development details"}
                      aria-expanded={isExpanded}
                      className="inline-flex size-10 items-center justify-center rounded-lg border border-transparent text-[var(--muted)] transition-colors hover:border-[var(--card-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                    >
                      {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                  </div>
                  <div className="col-span-3 pl-11">
                    <CoverageBar coverage={event.coverage} showLabels={false} />
                  </div>
                </div>

                {/* Expanded Accordion Body */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-[var(--card-border)] bg-[var(--background)]/60 px-5 pb-5 pt-3"
                    >
                      {/* Mobile Coverage Bar */}
                      <div className="mb-4 rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-3 sm:hidden">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                          Coverage Split
                        </p>
                        <CoverageBar coverage={event.coverage} showLabels />
                      </div>

                      {/* Three-Lens Narrative Preview */}
                      {richEvent.lenses && (
                        <div className="mb-4 grid gap-3 text-xs xl:grid-cols-1">
                          <div className="rounded-lg border-l-2 border-l-[var(--left-color)] border border-[var(--card-border)] bg-[#f4f8fa] p-3">
                            <span className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--left-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--left-color)]" />
                              Left Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85 font-sans">
                              {richEvent.lenses.left}
                            </p>
                          </div>

                          <div className="rounded-lg border-l-2 border-l-[var(--center-color)] border border-[var(--card-border)] bg-[#faf8f4] p-3">
                            <span className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--center-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--center-color)]" />
                              Center Wire Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85 font-sans">
                              {richEvent.lenses.center}
                            </p>
                          </div>

                          <div className="rounded-lg border-l-2 border-l-[var(--right-color)] border border-[var(--card-border)] bg-[#fff7f5] p-3">
                            <span className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--right-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--right-color)]" />
                              Right Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85 font-sans">
                              {richEvent.lenses.right}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)]/70 pt-2.5">
                        {richEvent.lenses && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInspectEvent(richEvent)}
                            className="min-h-10 h-auto gap-1.5 rounded-lg text-xs text-[var(--accent-deep)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                          >
                            <Maximize2 className="size-3.5" />
                            <span className="font-mono text-[11px]">Compare perspectives</span>
                          </Button>
                        )}

                        {onFilterByEvent && (
                          <Button
                            variant={isFilterActive ? "default" : "outline"}
                            size="sm"
                            onClick={() => onFilterByEvent(isFilterActive ? null : eventId)}
                            className="min-h-10 h-auto gap-1.5 rounded-lg text-xs font-medium"
                          >
                            <Filter className="size-3" />
                            <span>{isFilterActive ? "Show all reports" : "Show related reports"}</span>
                          </Button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deep Dive Event Lens Modal */}
      <EventLensModal
        event={inspectEvent}
        articles={articles}
        open={Boolean(inspectEvent)}
        onOpenChange={(open) => !open && setInspectEvent(null)}
        onSelectArticle={onSelectArticle}
        onFilterByEvent={onFilterByEvent}
      />
    </div>
  );
}
