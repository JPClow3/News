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
        const posX = ((lean + 100) / 200) * 88 + 6;
        const reliability = outlet.reliabilityScore ?? 60;
        const posY = 100 - ((reliability - 60) / 40) * 75 - 12;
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
      const q = searchQuery.toLowerCase();
      const matchName = o.name.toLowerCase().includes(q);
      const matchDomain = o.domain.toLowerCase().includes(q);
      const matchDesc = o.description.toLowerCase().includes(q);
      if (!matchName && !matchDomain && !matchDesc) return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Hero Intro */}
      <div className="relative overflow-hidden rounded-[28px] border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow)] sm:p-10">
        <div className="absolute inset-y-0 left-0 w-1 bg-[var(--accent)]" aria-hidden />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="border-l-2 border-[var(--accent)] pl-2 text-[10px] font-semibold uppercase tracking-widest text-[var(--accent-deep)]">
              Transparency & Calibration
            </span>
          </div>
          <h1 className="text-gradient mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Media Bias & Reliability Map
          </h1>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
            Every score in this app distinguishes between an outlet&apos;s baseline editorial lean and an individual article&apos;s framing. Explore how global publications are mapped across political axes and fact-checking reliability standards.
          </p>
        </div>
      </div>

      {/* Interactive 2D Spectrum Map Visualizer */}
      <div className="rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-6 shadow-[var(--shadow)]">
        <div className="mb-6 flex flex-col gap-3 border-b border-[var(--card-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--foreground)] flex items-center gap-2">
              <Scale className="size-4 text-[var(--accent)]" /> Global Media Spectrum
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">
              Horizontal: Political Lean (-100 Left to +100 Right) · Vertical: Factuality & Sourcing Reliability
            </p>
          </div>
          <Badge variant="outline" className="w-fit shrink-0 text-xs">
            {outlets.length} Outlets in directory
          </Badge>
        </div>

        {/* 2D Coordinate Grid */}
        <div ref={spectrumRef} className="relative h-80 w-full overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--background)] p-4 sm:h-84">
          {/* Background Grid Lines */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-6 grid-rows-4 divide-x divide-y divide-[var(--card-border)] opacity-80" />

          {/* Center Vertical Axis (Center / Neutral) */}
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--card-border)]" />

          {/* Spectrum Quadrant Labels */}
          <div className="absolute left-3 top-2 z-20 max-w-[42%] rounded-sm bg-[var(--background)]/75 px-1 text-left text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--left-color)] sm:max-w-none sm:whitespace-nowrap">
            Left / High Reliability
          </div>
          <div className="absolute right-3 top-2 z-20 max-w-[42%] rounded-sm bg-[var(--background)]/75 px-1 text-right text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--right-color)] sm:max-w-none sm:whitespace-nowrap">
            Right / High Reliability
          </div>
          <div className="absolute bottom-2 left-3 z-20 max-w-[42%] rounded-sm bg-[var(--background)]/75 px-1 text-left text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--left-color)] sm:max-w-none sm:whitespace-nowrap">
            Left / Variable
          </div>
          <div className="absolute bottom-2 right-3 z-20 max-w-[42%] rounded-sm bg-[var(--background)]/75 px-1 text-right text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-[var(--right-color)] sm:max-w-none sm:whitespace-nowrap">
            Right / Variable
          </div>

          {/* Outlet Pins */}
          {outlets.map((outlet) => {
            // Map lean -100..+100 to 5%..95% X
            const lean = outlet.baselineLean ?? 0;
            const posX = ((lean + 100) / 200) * 88 + 6;
            // Map reliability 60..100 to 80%..15% Y (higher reliability = higher up)
            const reliability = outlet.reliabilityScore ?? 60;
            const posY = 100 - ((reliability - 60) / 40) * 75 - 12;

            const isSelected = selectedOutlet?.id === outlet.id;
            const offset = pinOffsets[outlet.id] ?? { x: 0, y: 0 };

            return (
              <button
                key={outlet.id}
                type="button"
                onClick={() => setSelectedOutlet(outlet)}
                ref={(node) => {
                  pinRefs.current[outlet.id] = node;
                }}
                className={cn(
                  "absolute z-10 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-md transition-all hover:z-20",
                  isSelected
                    ? "bg-[var(--accent-deep)] text-white ring-4 ring-[var(--accent)]/25"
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
                <span className="hidden sm:inline">{outlet.name}</span>
                <span className="block max-w-[5.5rem] truncate sm:hidden">{SHORT_OUTLET_NAMES[outlet.name] ?? outlet.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Outlet Quick View */}
        {selectedOutlet && (
          <div className="mt-4 rounded-2xl border border-[#c7e3e8] bg-[var(--accent-soft)] p-4 text-xs transition-all">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="max-w-full truncate text-sm font-bold text-[var(--foreground)]">{selectedOutlet.name}</span>
                <Badge variant="outline">{selectedOutlet.category}</Badge>
                <span className="text-[var(--muted)]">· {selectedOutlet.country}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-[var(--success)]">
                  Reliability: <span className="font-bold">{selectedOutlet.reliabilityScore !== null && selectedOutlet.reliabilityScore > 0 ? `${selectedOutlet.reliabilityScore}%` : "Not rated"}</span>
                </span>
                <span className="font-mono text-[var(--foreground)]">
                  Lean: <span className="font-bold">{selectedOutlet.baselineLean === null ? "Not calibrated" : `${framingLabel(selectedOutlet.baselineLean)} (${selectedOutlet.baselineLean > 0 ? `+${selectedOutlet.baselineLean}` : selectedOutlet.baselineLean})`}</span>
                </span>
              </div>
            </div>
            <p className="mt-2 text-[var(--foreground)]/85 leading-relaxed">{selectedOutlet.description}</p>
          </div>
        )}
      </div>

      {/* Outlets Directory List */}
      <div className="space-y-4">
        {/* Search & Category Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              placeholder="Search outlets by name, country, or domain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-md border border-[var(--border-strong)] bg-[var(--card)] pl-9 pr-4 text-xs text-[var(--foreground)] placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={selectedCategory === cat}
                className={`min-h-9 shrink-0 rounded-md px-3 py-1 font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-[var(--accent-deep)] text-white shadow-sm"
                    : "text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--foreground)]"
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
              className="min-w-0 flex flex-col justify-between rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-5 transition-all hover:border-[#b8d7df] hover:bg-white"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="min-w-0 truncate text-sm font-semibold text-[var(--foreground)]">{outlet.name}</h4>
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.2 text-[10px] font-semibold",
                      lean < -12
                        ? "bg-[var(--surface-left)] text-[var(--left-color)]"
                        : lean > 12
                          ? "bg-[var(--surface-right)] text-[var(--right-color)]"
                          : "bg-[var(--surface-center)] text-[var(--center-color)]",
                    )}
                  >
                    {outlet.baselineLean === null ? "Unrated" : framingLabel(outlet.baselineLean)}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>{outlet.category}</span>
                  <span>·</span>
                  <span>{outlet.country}</span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[var(--foreground)]/80 line-clamp-3">
                  {outlet.description}
                </p>
              </div>

              <div className="mt-4 border-t border-[var(--card-border)] pt-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]">
                  <span className="min-w-0 truncate">Ownership: {outlet.ownership}</span>
                  <span className="font-medium text-[var(--success)]">{outlet.reliabilityScore !== null && outlet.reliabilityScore > 0 ? `${outlet.reliabilityScore}% reliable` : "Reliability not rated"}</span>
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
