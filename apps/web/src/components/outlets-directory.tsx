"use client";

import * as React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Scale,
  Search,
} from "lucide-react";
import { OUTLETS_DIRECTORY, type OutletProfile } from "@/lib/mock-data";
import { framingLabel } from "@news/core";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "All Outlets",
  "Wire Service",
  "Mainstream Press",
  "Broadcast",
  "Financial",
  "Digital Native",
] as const;

const SHORT_OUTLET_NAMES: Record<string, string> = {
  "Associated Press": "AP",
  "Financial Times": "FT",
  "The New York Times": "NYT",
  "The Guardian": "Guardian",
  "The Washington Post": "Post",
  "The Wall Street Journal": "WSJ",
  "Al Jazeera English": "Al Jazeera",
  "The Economist": "Economist",
  "National Review": "Nat Review",
};

export function OutletsDirectory() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All Outlets");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutlet, setSelectedOutlet] = useState<OutletProfile | null>(null);
  const spectrumRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pinOffsets, setPinOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [databaseOutlets, setDatabaseOutlets] = useState<Array<{ id: string; name: string; domain: string; baselineLean: number | null }>>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/catalog")
      .then((response) => response.ok ? response.json() as Promise<{ outlets?: Array<{ id: string; name: string; domain: string; baselineLean: number | null }> }> : null)
      .then((payload: { outlets?: Array<{ id: string; name: string; domain: string; baselineLean: number | null }> } | null) => {
        if (!cancelled) setDatabaseOutlets(payload?.outlets ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const outlets = useMemo(() => {
    const merged = new Map<string, OutletProfile>(OUTLETS_DIRECTORY.map((outlet) => [outlet.domain, outlet]));
    for (const outlet of databaseOutlets) {
      const known = merged.get(outlet.domain);
      merged.set(outlet.domain, known
        ? {
            ...known,
            id: outlet.id,
            name: outlet.name,
            domain: outlet.domain,
            baselineLean: outlet.baselineLean,
            calibrationStatus: outlet.baselineLean === null ? "not-calibrated" : "calibrated",
          }
        : {
            id: outlet.id,
            name: outlet.name,
            domain: outlet.domain,
            category: "Digital Native" as const,
            baselineLean: outlet.baselineLean,
            reliabilityScore: null,
            country: "Not available",
            ownership: "Not available",
            description: "Live outlet record. Editorial calibration has not been recorded yet.",
            calibrationStatus: outlet.baselineLean === null ? "not-calibrated" : "calibrated",
          });
    }
    return [...merged.values()];
  }, [databaseOutlets]);

  useLayoutEffect(() => {
    const spectrum = spectrumRef.current;
    if (!spectrum) return;

    const layoutPins = () => {
      const spectrumRect = spectrum.getBoundingClientRect();
      const measurements = outlets.map((outlet) => {
        const button = pinRefs.current[outlet.id];
        const lean = outlet.baselineLean ?? 0;
        const posX = Math.max(6, Math.min(94, ((lean + 100) / 200) * 86 + 7));
        const reliability = Math.max(40, Math.min(100, outlet.reliabilityScore ?? 75));
        const posY = Math.max(12, Math.min(88, 100 - ((reliability - 40) / 60) * 74 - 12));
        return {
          id: outlet.id,
          button,
          baseX: spectrumRect.left + (spectrumRect.width * posX) / 100,
          baseY: spectrumRect.top + (spectrumRect.height * posY) / 100,
          width: button?.offsetWidth ?? 0,
          height: button?.offsetHeight ?? 0,
        };
      });

      const nextOffsets = Object.fromEntries(
        measurements.map(({ id }) => [id, { x: 0, y: 0 }]),
      ) as Record<string, { x: number; y: number }>;

      const boundedOffset = (
        measurement: (typeof measurements)[number],
        candidate: { x: number; y: number },
      ) => {
        const minOffsetX = spectrumRect.left + 4 + measurement.width / 2 - measurement.baseX;
        const maxOffsetX = spectrumRect.right - 4 - measurement.width / 2 - measurement.baseX;
        const minOffsetY = spectrumRect.top + 4 + measurement.height / 2 - measurement.baseY;
        const maxOffsetY = spectrumRect.bottom - 4 - measurement.height / 2 - measurement.baseY;

        return {
          x: Math.max(minOffsetX, Math.min(candidate.x, maxOffsetX)),
          y: Math.max(minOffsetY, Math.min(candidate.y, maxOffsetY)),
        };
      };

      const rectFor = (
        measurement: (typeof measurements)[number],
        candidate: { x: number; y: number },
      ) => {
        const offset = boundedOffset(measurement, candidate);

        const left = measurement.baseX + offset.x - measurement.width / 2;
        const top = measurement.baseY + offset.y - measurement.height / 2;
        return {
          left,
          right: left + measurement.width,
          top,
          bottom: top + measurement.height,
        };
      };

      const xSlots = [0, -36, 36, -72, 72, -108, 108];
      const ySlots = [0, -28, 28, -56, 56, -84, 84];
      const candidates = ySlots.flatMap((y) => xSlots.map((x) => ({ x, y })));
      const placed: Array<ReturnType<typeof rectFor>> = [];

      // Preserve each pin's data coordinate as the first choice, then choose
      // the closest open slot for labels that would collide with earlier pins.
      for (const measurement of [...measurements].sort(
        (a, b) => a.baseY - b.baseY || a.baseX - b.baseX,
      )) {
        let bestCandidate = candidates[0];
        let bestScore = Number.POSITIVE_INFINITY;

        for (const candidate of candidates) {
          const rect = rectFor(measurement, candidate);
          const overlapScore = placed.reduce((score, other) => {
            const overlapX = Math.max(0, Math.min(rect.right, other.right) - Math.max(rect.left, other.left));
            const overlapY = Math.max(0, Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top));
            return score + overlapX * overlapY;
          }, 0);
          const distanceScore = Math.abs(candidate.x) + Math.abs(candidate.y) * 0.8;
          const score = overlapScore * 100 + distanceScore;

          if (score < bestScore) {
            bestScore = score;
            bestCandidate = candidate;
          }
        }

        nextOffsets[measurement.id] = boundedOffset(measurement, bestCandidate);
        placed.push(rectFor(measurement, bestCandidate));
      }

      setPinOffsets(nextOffsets);
    };

    layoutPins();
    const observer = new ResizeObserver(layoutPins);
    observer.observe(spectrum);
    return () => observer.disconnect();
  }, [outlets, selectedOutlet?.id]);

  const filteredOutlets = outlets.filter((o) => {
    if (selectedCategory !== "All Outlets" && o.category !== selectedCategory) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = o.name.toLowerCase().includes(q);
      const matchDomain = o.domain.toLowerCase().includes(q);
      const matchDesc = o.description.toLowerCase().includes(q);
      const matchCountry = o.country.toLowerCase().includes(q);
      if (!matchName && !matchDomain && !matchDesc && !matchCountry) return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Hero Intro */}
      <div className="ledger-sheet relative overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow)] sm:p-10">
        <div className="absolute inset-y-0 left-0 w-1 bg-[var(--accent)]" aria-hidden />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="ledger-stamp border border-[var(--accent-deep)]/25 bg-[var(--accent-soft)] text-[var(--accent-deep)]">
              Transparency &amp; Calibration
            </span>
            <span className="font-mono text-[10px] text-[var(--muted)] uppercase tracking-wider">
              ABOUT THE SOURCES
            </span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
            Media Bias &amp; Reliability Map
          </h1>
          <p className="mt-3 max-w-2xl text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
            Every score distinguishes between an outlet&apos;s baseline editorial lean and an individual article&apos;s framing. Explore how global publications are mapped across political axes and fact-checking reliability standards.
          </p>
        </div>
      </div>

      {/* Interactive 2D Spectrum Map Visualizer */}
      <div className="ledger-sheet rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow)]">
        <div className="mb-6 flex flex-col gap-3 border-b border-[var(--card-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
              <Scale className="size-4 text-[var(--accent)]" /> Global Media Spectrum
            </h2>
            <p className="mt-1 font-mono text-xs leading-relaxed text-[var(--muted)]">
              Horizontal: Political Lean (-100 Left to +100 Right) · Vertical: Factuality &amp; Sourcing Reliability
            </p>
          </div>
          <Badge variant="outline" className="w-fit shrink-0 font-mono text-xs">
            {outlets.length} Outlets in directory
          </Badge>
        </div>

        {/* 2D Coordinate Grid */}
        <p className="mb-3 text-xs leading-relaxed text-[var(--muted)] sm:hidden">Swipe across the map to explore. Select an outlet for details, or browse the directory below.</p>
        <div className="overflow-x-auto rounded-lg" role="region" aria-label="Interactive media map" tabIndex={0}>
        <div ref={spectrumRef} className="relative h-96 min-w-[640px] w-full overflow-hidden rounded-lg border border-[var(--card-border)] bg-[var(--background)] p-4">
          {/* Background Grid Lines */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-6 grid-rows-4 divide-x divide-y divide-[var(--card-border)] opacity-80" />

          {/* Center Vertical Axis (Center / Neutral) */}
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--border-strong)] opacity-60" />

          {/* Spectrum Quadrant Labels */}
          <div className="absolute left-3 top-2 z-20 max-w-[42%] rounded border border-[#b9d5e2] bg-[var(--background)]/90 px-1.5 py-0.5 text-left font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--left-color)] sm:max-w-none sm:whitespace-nowrap">
            Left / High Reliability
          </div>
          <div className="absolute right-3 top-2 z-20 max-w-[42%] rounded border border-[#efc7c0] bg-[var(--background)]/90 px-1.5 py-0.5 text-right font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--right-color)] sm:max-w-none sm:whitespace-nowrap">
            Right / High Reliability
          </div>
          <div className="absolute bottom-2 left-3 z-20 max-w-[42%] rounded border border-[#b9d5e2] bg-[var(--background)]/90 px-1.5 py-0.5 text-left font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--left-color)] sm:max-w-none sm:whitespace-nowrap">
            Left / Variable
          </div>
          <div className="absolute bottom-2 right-3 z-20 max-w-[42%] rounded border border-[#efc7c0] bg-[var(--background)]/90 px-1.5 py-0.5 text-right font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--right-color)] sm:max-w-none sm:whitespace-nowrap">
            Right / Variable
          </div>

          {/* Outlet Pins */}
          {outlets.map((outlet) => {
            const lean = outlet.baselineLean ?? 0;
            const posX = Math.max(6, Math.min(94, ((lean + 100) / 200) * 86 + 7));
            const reliability = Math.max(40, Math.min(100, outlet.reliabilityScore ?? 75));
            const posY = Math.max(12, Math.min(88, 100 - ((reliability - 40) / 60) * 74 - 12));

            const isSelected = selectedOutlet?.id === outlet.id;
            const offset = pinOffsets[outlet.id] ?? { x: 0, y: 0 };

            return (
              <button
                key={outlet.id}
                type="button"
                aria-label={`View ${outlet.name} details`}
                aria-pressed={isSelected}
                onClick={() => setSelectedOutlet(outlet)}
                ref={(node) => {
                  pinRefs.current[outlet.id] = node;
                }}
                className={cn(
                  "absolute z-10 min-h-9 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold shadow-xs transition-colors hover:z-20",
                  isSelected
                    ? "bg-[var(--accent-deep)] text-white ring-2 ring-[var(--accent)]"
                    : lean < -12
                      ? "border border-[#b9d5e2] bg-[#e3f0f5] text-[#285c78] hover:bg-[#d6e9ef]"
                      : lean > 12
                        ? "border border-[#efc7c0] bg-[#f9e6e1] text-[#92564d] hover:bg-[#f5d9d3]"
                        : "border border-[var(--border-strong)] bg-[var(--surface-center)] text-[var(--center-color)] hover:bg-[var(--surface-subtle)]",
                )}
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }}
                title={`${outlet.name} (Lean: ${outlet.baselineLean === null ? "not calibrated" : outlet.baselineLean}, Reliability: ${outlet.reliabilityScore !== null && outlet.reliabilityScore > 0 ? `${outlet.reliabilityScore}%` : "not rated"})`}
              >
                <span>{SHORT_OUTLET_NAMES[outlet.name] ?? outlet.name}</span>
              </button>
            );
          })}
        </div>
        </div>

        {/* Selected Outlet Quick View */}
        {selectedOutlet && (
          <div className="mt-4 rounded-lg border border-[#c7e3e8] bg-[var(--accent-soft)] p-4 text-xs transition-all">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="max-w-full truncate font-serif text-base font-bold text-[var(--foreground)]">{selectedOutlet.name}</span>
                <Badge variant="outline" className="font-mono text-[10px]">{selectedOutlet.category}</Badge>
                <span className="font-mono text-[11px] text-[var(--muted)]">· {selectedOutlet.country}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
                <span className="text-[var(--success)] font-semibold">
                  Reliability: <span>{selectedOutlet.reliabilityScore !== null && selectedOutlet.reliabilityScore > 0 ? `${selectedOutlet.reliabilityScore}%` : "Not rated"}</span>
                </span>
                <span className="text-[var(--foreground)] font-semibold">
                  Lean: <span>{selectedOutlet.baselineLean === null ? "Not calibrated" : `${framingLabel(selectedOutlet.baselineLean)} (${selectedOutlet.baselineLean > 0 ? `+${selectedOutlet.baselineLean}` : selectedOutlet.baselineLean})`}</span>
                </span>
              </div>
            </div>
            <p className="mt-2.5 leading-relaxed text-[var(--foreground)]/85">{selectedOutlet.description}</p>
          </div>
        )}
      </div>

      {/* Outlets Directory List */}
      <div className="space-y-4">
        {/* Search & Category Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--accent)]" />
            <input
              type="text"
              aria-label="Search media outlets"
              placeholder="Search outlets by name, country, or domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--card)] pl-9 pr-4 text-xs text-[var(--foreground)] placeholder-[var(--muted)] transition-all focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={selectedCategory === cat}
                className={`min-h-9 shrink-0 rounded-lg px-3 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-[var(--accent-deep)] text-white shadow-xs font-semibold"
                    : "border border-[var(--card-border)] bg-[var(--card)] text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Directory Grid */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOutlets.map((outlet) => {
            const lean = outlet.baselineLean ?? 0;
            return (
              <div
                key={outlet.id}
                id={outlet.id}
                className="ledger-sheet min-w-0 flex flex-col justify-between rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition-all hover:border-[var(--accent)] hover:bg-white"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="min-w-0 truncate font-serif text-base font-bold text-[var(--foreground)]">{outlet.name}</h4>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                        lean < -12
                          ? "border border-[#b9d5e2] bg-[var(--surface-left)] text-[var(--left-color)]"
                          : lean > 12
                            ? "border border-[#efc7c0] bg-[var(--surface-right)] text-[var(--right-color)]"
                            : "border border-[var(--border-strong)] bg-[var(--surface-center)] text-[var(--center-color)]",
                      )}
                    >
                      {outlet.baselineLean === null ? "Unrated" : framingLabel(outlet.baselineLean)}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-2 font-mono text-xs text-[var(--muted)]">
                    <span>{outlet.category}</span>
                    <span>·</span>
                    <span>{outlet.country}</span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[var(--foreground)]/80 line-clamp-3">
                    {outlet.description}
                  </p>
                </div>

                <div className="mt-4 border-t border-[var(--card-border)] pt-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--muted)]">
                    <span className="min-w-0 truncate">Ownership: {outlet.ownership}</span>
                    <span className="font-semibold text-[var(--success)]">{outlet.reliabilityScore !== null && outlet.reliabilityScore > 0 ? `${outlet.reliabilityScore}% reliable` : "Reliability not rated"}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
