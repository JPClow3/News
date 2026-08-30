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

      <div className="overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--card)]">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--card-border)] bg-[var(--background)] px-5 py-3 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
          <span className="min-w-0">Major Development Clusters</span>
          <span className="shrink-0">Coverage Split</span>
        </div>

        <div className="divide-y divide-[var(--card-border)]">
          {events.map((event, i) => {
            const richEvent = event as RichEvent;
            const eventId = richEvent.id || `event-${i}`;
            const isExpanded = expandedId === eventId;
            const isFilterActive = selectedEventFilter === eventId;

            return (
              <div key={event.title} className="transition-colors hover:bg-[var(--accent-soft)]/35">
                {/* Header Row */}
                <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left select-none">
                  <button
                    type="button"
                    onClick={() => toggleExpand(eventId)}
                    aria-expanded={isExpanded}
                    className="col-span-2 flex min-w-0 items-center gap-3 text-left"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                      <Layers className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-start gap-2">
                      <span className="min-w-0 font-semibold text-sm leading-snug text-[var(--foreground)]">
                          {event.title}
                        </span>
                        {isFilterActive && (
                            <span className="rounded bg-[var(--accent-deep)] px-1.5 py-0.2 text-[10px] font-semibold text-white">
                            Active Filter
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted)]">
                        <span className="tabular-nums">
                          <CountUp to={event.sourceCount} /> outlets reporting
                        </span>
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <div className="hidden w-28 sm:block">
                      <CoverageBar coverage={event.coverage} showLabels={false} />
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExpand(eventId)}
                      aria-label={isExpanded ? "Collapse development details" : "Expand development details"}
                      aria-expanded={isExpanded}
                      className="inline-flex size-10 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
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
                      className="overflow-hidden border-t border-[var(--card-border)] bg-[var(--background)] px-5 pb-5 pt-2"
                    >
                      {/* Mobile Coverage Bar */}
                        <div className="mb-4 rounded-lg border border-[var(--card-border)] bg-[var(--card)] p-3 sm:hidden">
                        <p className="text-[11px] font-medium text-[var(--muted)] uppercase tracking-wider mb-1.5">
                          Coverage Split
                        </p>
                        <CoverageBar coverage={event.coverage} showLabels />
                      </div>

                      {/* Three-Lens Narrative Preview */}
                      {richEvent.lenses && (
                        <div className="grid gap-2.5 sm:grid-cols-3 text-xs mb-4">
                          <div className="rounded-xl border border-[#cfe0ea] bg-[#f2f7fa] p-3">
                            <span className="mb-1 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--left-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--left-color)]" />
                              Left Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85">
                              {richEvent.lenses.left}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#e0dad2] bg-[#faf8f4] p-3">
                            <span className="mb-1 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--center-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--center-color)]" />
                              Center Wire Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85">
                              {richEvent.lenses.center}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#efd3ce] bg-[#fff6f3] p-3">
                            <span className="mb-1 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--right-color)]">
                              <span className="size-1.5 rounded-full bg-[var(--right-color)]" />
                              Right Lens
                            </span>
                            <p className="line-clamp-3 leading-relaxed text-[var(--foreground)]/85">
                              {richEvent.lenses.right}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--card-border)] pt-2">
                        {richEvent.lenses && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInspectEvent(richEvent)}
                            className="h-8 gap-1.5 text-xs text-[var(--accent-deep)] hover:text-[var(--foreground)]"
                          >
                            <Maximize2 className="size-3.5" />
                            <span>Deep-Dive 3-Lens Analysis</span>
                          </Button>
                        )}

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
