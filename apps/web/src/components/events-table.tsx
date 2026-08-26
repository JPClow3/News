"use client";

import * as React from "react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  Layers,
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
        <div className="flex items-center justify-between rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">
          <span className="flex items-center gap-1.5 font-medium">
            <Filter className="size-3" /> Filtering articles by selected event
          </span>
          <button
            type="button"
            onClick={() => onFilterByEvent?.(null)}
            className="font-semibold underline hover:text-white"
          >
            Clear Filter
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--card-border)] bg-white/[0.01]">
        <div className="border-b border-[var(--card-border)] bg-white/[0.03] px-5 py-3 text-xs font-medium uppercase tracking-wider text-[var(--muted)] flex items-center justify-between">
          <span>Major Development Clusters</span>
          <span>Coverage Split</span>
        </div>

        <div className="divide-y divide-[var(--card-border)]">
          {events.map((event, i) => {
            const richEvent = event as RichEvent;
            const eventId = richEvent.id || `event-${i}`;
            const isExpanded = expandedId === eventId;
            const isFilterActive = selectedEventFilter === eventId;

            return (
              <div key={event.title} className="transition-colors hover:bg-white/[0.02]">
                {/* Header Row */}
                <div
                  onClick={() => toggleExpand(eventId)}
                  className="flex cursor-pointer items-center justify-between gap-4 p-4 text-left select-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[var(--accent)]">
                      <Layers className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm leading-snug text-[var(--foreground)]">
                          {event.title}
                        </span>
                        {isFilterActive && (
                          <span className="rounded bg-[var(--accent)] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                            Active Filter
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted)]">
                        <span className="tabular-nums">
                          <CountUp to={event.sourceCount} /> outlets reporting
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden sm:block w-36">
                      <CoverageBar coverage={event.coverage} showLabels={false} />
                    </div>
                    <button
                      type="button"
                      aria-label={isExpanded ? "Collapse development details" : "Expand development details"}
                      className="rounded-lg p-1 text-[var(--muted)] hover:bg-white/5 hover:text-white"
                    >
                      {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Accordion Body */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden bg-black/20 px-5 pb-5 pt-2"
                    >
                      {/* Mobile Coverage Bar */}
                      <div className="sm:hidden mb-4 rounded-lg bg-white/[0.02] p-3 border border-white/5">
                        <p className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider mb-1.5">
                          Coverage Split
                        </p>
                        <CoverageBar coverage={event.coverage} showLabels />
                      </div>

                      {/* Three-Lens Narrative Preview */}
                      {richEvent.lenses && (
                        <div className="grid gap-2.5 sm:grid-cols-3 text-xs mb-4">
                          <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.04] p-3">
                            <span className="font-semibold uppercase tracking-wider text-[var(--left-color)] flex items-center gap-1.5 mb-1">
                              <span className="size-1.5 rounded-full bg-[var(--left-color)]" />
                              Left Lens
                            </span>
                            <p className="line-clamp-3 text-[var(--foreground)]/85 leading-relaxed">
                              {richEvent.lenses.left}
                            </p>
                          </div>

                          <div className="rounded-xl border border-slate-500/20 bg-slate-500/[0.04] p-3">
                            <span className="font-semibold uppercase tracking-wider text-[var(--center-color)] flex items-center gap-1.5 mb-1">
                              <span className="size-1.5 rounded-full bg-[var(--center-color)]" />
                              Center Wire Lens
                            </span>
                            <p className="line-clamp-3 text-[var(--foreground)]/85 leading-relaxed">
                              {richEvent.lenses.center}
                            </p>
                          </div>

                          <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.04] p-3">
                            <span className="font-semibold uppercase tracking-wider text-[var(--right-color)] flex items-center gap-1.5 mb-1">
                              <span className="size-1.5 rounded-full bg-[var(--right-color)]" />
                              Right Lens
                            </span>
                            <p className="line-clamp-3 text-[var(--foreground)]/85 leading-relaxed">
                              {richEvent.lenses.right}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const fullEvent = richEvent.lenses
                              ? richEvent
                              : {
                                  id: eventId,
                                  title: event.title,
                                  summary: "Clustered reporting from multiple wire and broadcast outlets.",
                                  sourceCount: event.sourceCount,
                                  coverage: event.coverage,
                                  lenses: {
                                    left: "Focus on social and diplomatic dimensions.",
                                    center: "Focus on verified operational metrics.",
                                    right: "Focus on strategic and economic dimensions.",
                                  },
                                  articleIds: [],
                                  lastUpdated: "Recently",
                                };
                            setInspectEvent(fullEvent);
                          }}
                          className="h-8 gap-1.5 text-xs text-[var(--accent)] hover:text-white"
                        >
                          <Maximize2 className="size-3.5" />
                          <span>Deep-Dive 3-Lens Analysis</span>
                        </Button>

                        {onFilterByEvent && (
                          <Button
                            variant={isFilterActive ? "default" : "outline"}
                            size="sm"
                            onClick={() => onFilterByEvent(isFilterActive ? null : eventId)}
                            className="h-8 gap-1.5 text-xs"
                          >
                            <Filter className="size-3" />
                            <span>{isFilterActive ? "Remove Filter" : "Filter Stream to Event"}</span>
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
